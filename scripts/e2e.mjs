// Testovi u pregledniku podijeljeni na dijelove koje CI vrti istodobno: node scripts/e2e.mjs 2/3 (bez broja: svi).
// S --preglednik <dio> izvodi jedan dio iz PREGLEDNICI u motoru iz varijable PREGLEDNIK (webkit ili firefox).
// Popis je i dalje samo naredba test:e2e u package.json, pa novi test ne treba upisivati i ovdje.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const commands = (script) => script.split('&&').map((c) => c.trim()).filter((c) => c && c !== 'npm run build');

// Trajanje u sekundama, izmjereno u CI-ju 22. 12. 2026.; služi samo za ravnomjernu podjelu. Nepoznat test računa se kao 30 s.
const SECONDS = { regresija: 135, trake: 115, povijest: 72, pdf: 56, zvuk: 59, ucitavanje: 64, preglednici: 60, 'zvuk-veza': 45, 'zvuk-tekst': 32, tipkovnica: 48, pristup: 51, ui13: 45, film: 40, ux13: 47, smoke: 30, privatnost: 30, python: 180, crtezi: 64, pokretanje: 50, 'prijenos-connect': 2, 'izvoz-obrana': 2, kemija: 150,
  // Izmjereno lokalno, ne u CI-ju (i kemija).
  'pohrana-segmenti': 15, 'kartice-utrka': 11, 'pohrana-utrka': 8, 'python-safari': 10,
  // Procjena, nije izmjereno.
  dijagrami: 90, obrasci: 45 };
export const seconds = (command) => SECONDS[command.match(/([\w-]+)\.mjs/)?.[1]] ?? 30;

// Dok se Python u WebKitu ne nudi (PYTHON_U_WEBKITU u py-dodaci.js), njegov test ondje ne blokira PR: vrti ga noćni tijek
// e2e-sporo.yml, gdje se pad vidi. Kad sklopka postane true, test se sam vraća u PR CI i noćni ga posao preskače.
export const PYTHON_U_WEBKITU = /const PYTHON_U_WEBKITU=true\b/.test(readFileSync(new URL('../src/js/py-dodaci.js', import.meta.url), 'utf8'));
const PYTHON = 'node test/e2e/python.mjs';
export const NOCNI_WEBKIT = PYTHON_U_WEBKITU ? [] : [PYTHON];

// Testovi koji se u CI-ju vrte i u WebKitu i u Firefoxu. Svaki dio je zaseban posao za svaki motor; novi dio treba upisati i u matricu
// `dio` posla `preglednici` u .github/workflows/ci.yml. `samo` ograničava naredbu na jedan motor.
export const PREGLEDNICI = {
  osnovno: [
    'node test/e2e/preglednici.mjs',
    'node test/e2e/smoke.mjs',
    'node test/e2e/izvoz-privatnost.mjs',
    'node test/e2e/ucitavanje.mjs',
    // Više sjemena nego u Chromiumu: rušenje WebKita na traverseTo pogađalo je oko jedno od deset.
    'node test/e2e/povijest.mjs 20',
    // Red transakcija i brava ovisi o motoru.
    'node test/e2e/pohrana-utrka.mjs',
    'node test/e2e/pohrana-segmenti.mjs',
    'node test/e2e/kartice-utrka.mjs',
    // Mobitel na boku; Firefox nema isMobile pa taj dio vrti samo WebKit.
    { samo: 'webkit', naredba: 'node test/e2e/trake.mjs --lezece' },
    { samo: 'webkit', naredba: 'node test/e2e/safari-traka.mjs' },
    // Dodir na Platnu: WebKit je motor iPhonea.
    { samo: 'webkit', naredba: 'node test/e2e/platno-dodir.mjs' },
    // Kemija na telefonu: prvi dodir na gumb nakon izmjene polja propadao je u Safariju (P-094).
    { samo: 'webkit', naredba: 'node test/e2e/kemija.mjs 390' },
    // Zvuk (P-089): Firefox ima lažni mikrofon pa snima, a WebKit na Linuxu nema snimača pa se provjerava sve osim snimanja.
    { samo: 'firefox', naredba: 'node test/e2e/zvuk.mjs' },
    { samo: 'webkit', naredba: 'node test/e2e/zvuk-bez-mikrofona.mjs' },
  ],
  // Izolacija učenikova koda ovisi o pregledniku, pa se dokazuje u svakom motoru.
  kod: ['node test/e2e/pokretanje.mjs', PYTHON_U_WEBKITU ? PYTHON : { samo: 'firefox', naredba: PYTHON }, 'node test/e2e/python-safari.mjs'],
  // Provjera postupka radi u Web Workeru i mora davati iste presude u svakom motoru.
  postupak: ['node test/e2e/postupak.mjs', 'node test/e2e/postupak-statika.mjs'],
};
export const forBrowser = (part, engine) => PREGLEDNICI[part].filter((t) => !t.samo || t.samo === engine).map((t) => t.naredba ?? t);

// Najdulji test ide u trenutačno najkraći dio; unutar dijela ostaje redoslijed iz popisa.
export function split(list, n) {
  const parts = Array.from({ length: n }, () => ({ time: 0, items: [] }));
  for (const c of [...list].sort((a, b) => seconds(b) - seconds(a) || list.indexOf(a) - list.indexOf(b))) {
    const part = parts.reduce((a, b) => (b.time < a.time ? b : a));
    part.items.push(c); part.time += seconds(c);
  }
  return parts.map((p) => p.items.sort((a, b) => list.indexOf(a) - list.indexOf(b)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && process.argv[2] === '--nocni-webkit') {
  if (!NOCNI_WEBKIT.length) console.log('Python je u WebKitu u PR CI-ju; noćno nema što vrtjeti.');
  for (const command of NOCNI_WEBKIT) {
    const [bin, ...args] = command.split(/\s+/);
    if (spawnSync(bin, args, { stdio: 'inherit', env: { ...process.env, PREGLEDNIK: 'webkit' } }).status !== 0) process.exitCode = 1;
  }
} else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const engine = process.env.PREGLEDNIK, part = process.argv[2] === '--preglednik' ? process.argv[3] : null;
  if (process.argv[2] === '--preglednik' && (!Object.hasOwn(PREGLEDNICI, part ?? '') || !['webkit', 'firefox', 'chromium'].includes(engine))) { console.error(`Upotreba: PREGLEDNIK=webkit|firefox node scripts/e2e.mjs --preglednik ${Object.keys(PREGLEDNICI).join('|')}`); process.exit(2); }
  const m = /^(\d+)\/(\d+)$/.exec(part ? '1/1' : process.argv[2] ?? '1/1'), [i, n] = m ? [Number(m[1]), Number(m[2])] : [0, 0];
  if (!(i >= 1 && i <= n)) { console.error('Upotreba: node scripts/e2e.mjs [dio/ukupno], npr. 2/3'); process.exit(2); }
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')), failed = [], times = [];
  for (const command of part ? forBrowser(part, engine) : split(commands(scripts['test:e2e']), n)[i - 1]) {
    console.log('\n=== ' + command);
    const [bin, ...args] = command.split(/\s+/), start = Date.now(), { status } = spawnSync(bin, args, { stdio: 'inherit' });
    times.push(`${Math.round((Date.now() - start) / 1000)} s  ${status === 0 ? 'prošlo' : 'PALO  '}  ${command}`);
    // Nastavlja se i nakon pada, da se u jednom prolazu vide svi; posao na kraju svejedno pada.
    if (status !== 0) failed.push(command);
  }
  console.log('\n' + times.join('\n'));
  if (failed.length) { console.error(`\nPalo: ${failed.length}\n${failed.join('\n')}`); process.exit(1); }
}
