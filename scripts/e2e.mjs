// Testovi u pregledniku podijeljeni na dijelove koje CI vrti istodobno: node scripts/e2e.mjs 2/3 (bez broja: svi).
// Popis je i dalje samo naredba test:e2e u package.json, pa novi test ne treba upisivati i ovdje.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const commands = (script) => script.split('&&').map((c) => c.trim()).filter((c) => c && c !== 'npm run build');

// Trajanje u sekundama, izmjereno 22. 12. 2026. u CI-ju, a za trake, preglednici, crtezi, tekst i zvuk* lokalno na spojenom kodu; služi samo za ravnomjernu podjelu. Nepoznat test računa se kao 30 s.
const SECONDS = { regresija: 135, trake: 135, povijest: 72, pdf: 56, zvuk: 59, ucitavanje: 55, 'zvuk-tekst': 54, preglednici: 84, tipkovnica: 48, 'zvuk-veza': 46, ui13: 45, film: 40, tekst: 39, ux13: 38, crtezi: 32, smoke: 30, privatnost: 30, python: 180 };
export const seconds = (command) => SECONDS[command.match(/([\w-]+)\.mjs/)?.[1]] ?? 30;

// Najdulji test ide u trenutačno najkraći dio; unutar dijela ostaje redoslijed iz popisa.
export function split(list, n) {
  const parts = Array.from({ length: n }, () => ({ time: 0, items: [] }));
  for (const c of [...list].sort((a, b) => seconds(b) - seconds(a) || list.indexOf(a) - list.indexOf(b))) {
    const part = parts.reduce((a, b) => (b.time < a.time ? b : a));
    part.items.push(c); part.time += seconds(c);
  }
  return parts.map((p) => p.items.sort((a, b) => list.indexOf(a) - list.indexOf(b)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const m = /^(\d+)\/(\d+)$/.exec(process.argv[2] ?? '1/1'), [i, n] = m ? [Number(m[1]), Number(m[2])] : [0, 0];
  if (!(i >= 1 && i <= n)) { console.error('Upotreba: node scripts/e2e.mjs [dio/ukupno], npr. 2/3'); process.exit(2); }
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')), failed = [], times = [];
  for (const command of split(commands(scripts['test:e2e']), n)[i - 1]) {
    console.log('\n=== ' + command);
    const [bin, ...args] = command.split(/\s+/), start = Date.now(), { status } = spawnSync(bin, args, { stdio: 'inherit' });
    times.push(`${Math.round((Date.now() - start) / 1000)} s  ${status === 0 ? 'prošlo' : 'PALO  '}  ${command}`);
    // Nastavlja se i nakon pada, da se u jednom prolazu vide svi; posao na kraju svejedno pada.
    if (status !== 0) failed.push(command);
  }
  console.log('\n' + times.join('\n'));
  if (failed.length) { console.error(`\nPalo: ${failed.length}\n${failed.join('\n')}`); process.exit(1); }
}
