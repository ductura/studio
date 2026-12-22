// P-017: odgođeno učitavanje skupina skripti. Provjerava popis skupina, zamjene za imena koja ljuska zove,
// preuzimanje podataka (koje skupine treba prije provjere zapisa) i ugradnju u samostalni HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import * as espree from 'espree';
import * as eslintScope from 'eslint-scope';
import { buildStandalone, lazyGroups, lazyFiles, stampLazy, embedLazy, build, sourceText, BUNDLES } from '../scripts/build.mjs';
import { loadModules, EAGER, LAZY } from './pomocno/moduli.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => join(root, 'src', p);
const read = (p) => readFileSync(src(p), 'utf8');
const html = read('index.html');
const groups = lazyGroups(html);
const Ucitavanje = loadModules().exports.ucitavanje;
const cleanName = (p) => p.replace(/[?#].*$/, '');

// Globalna imena iz src/js: deklaracija po datoteci i neriješene reference po datoteci.
function analyse() {
  const declared = new Map(), refs = new Map();
  const names = readdirSync(src('js')).filter((n) => n.endsWith('.js'));
  for (const f of names) {
    const ast = espree.parse(read('js/' + f), { ecmaVersion: 'latest', sourceType: 'script', range: true, loc: true });
    const g = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' }).globalScope;
    for (const v of g.variables) if (v.defs.length) declared.set(v.name, f.replace(/\.js$/, ''));
    refs.set(f.replace(/\.js$/, ''), new Set(g.through.map((r) => r.identifier.name)));
  }
  return { declared, refs };
}

test('skupine: datoteke postoje, nisu u index.html kao skripte i nemaju ponavljanja', () => {
  const files = Object.values(groups).flat().map(cleanName);
  assert.ok(files.length >= 10, 'očekuje se barem deset datoteka u skupinama');
  assert.equal(new Set(files).size, files.length, 'datoteka je u dvije skupine');
  for (const f of files) assert.ok(existsSync(src(BUNDLES[f] ?? f)), `nema datoteke ${f}`);
  const scripts = [...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => cleanName(m[1]));
  for (const f of files) assert.ok(!scripts.includes(f), `${f} je i u skupini i u index.html`);
  assert.equal(scripts[0], 'js/main.js', 'js/main.js je prva skripta');
  assert.equal(scripts[1], 'js/ucitavanje.js', 'loader je odmah iza js/main.js (zamjene se definiraju prije ostalih)');
  assert.ok(html.indexOf('id="skupine17"') < html.indexOf('js/ucitavanje.js'), 'popis skupina ide prije loadera');
  for (const [dep, list] of Object.entries(Ucitavanje.OVISNOSTI)) for (const n of [dep, ...list]) assert.ok(groups[n], `ovisnost na nepoznatu skupinu ${n}`);
  for (const [k, g] of Object.entries(Ucitavanje.STUDIJI)) assert.ok(groups[g], `studio ${k} upućuje na nepoznatu skupinu`);
});

test('svako globalno ime iz skupine koje ljuska koristi ima zamjenu ili je izričito dopušteno', () => {
  const { declared, refs } = analyse();
  const lazy = new Set(LAZY), eager = new Set(EAGER);
  // Konstante (objekti) ljuska smije čitati samo nakon što je skupina sigurno učitana:
  //  Defense8, Mentor9, Revise10: provjera zapisa (Papers.validate) i reprodukcija, nakon Ucitavanje.zaDokument;
  //  Mentor9: izrada oglednog projekta (home11.house11) nakon Ucitavanje.treba('studiji','obrana');
  //  Curate10: izvoz12.geometry čeka Ucitavanje.treba('pregled').
  //  study, modelFor (primjeri): ogledni rad crtaju boardOpen(true) i chooseStudy/studios tek nakon Ucitavanje.treba('primjeri');
  //  Labs (labs): media.js ga čita iza provjere typeof, a skupine koje ga trebaju (polja, veza, izvoz) ga povlače kao ovisnost.
  //  KemFormula, KemOtopina (kemija): studiji.js ih čita iza provjere typeof kad popisuje što zapis kemije skriva; bez skupine
  //  javlja više, a ne manje (test/skriveno.test.mjs).
  const dopusteno = new Set(['Defense8', 'Mentor9', 'Revise10', 'Curate10', 'study', 'modelFor', 'Labs', 'KemFormula', 'KemOtopina']);
  const missing = [];
  for (const f of eager) {
    for (const name of refs.get(f) || []) {
      const home = declared.get(name);
      if (!home || !lazy.has(home)) continue;
      if (Ucitavanje.GLOBALI[name] || dopusteno.has(name)) continue;
      missing.push(`${f} -> ${home}: ${name}`);
    }
  }
  assert.deepEqual(missing, [], 'ljuska zove ime iz odgođene skripte bez zamjene u GLOBALI (src/js/ucitavanje.js)');
  // zamjene upućuju na ime koje stvarno deklarira skripta te skupine
  for (const [name, [skupina]] of Object.entries(Ucitavanje.GLOBALI)) {
    const home = declared.get(name);
    assert.ok(home, `${name} nije deklarirano ni u jednoj skripti`);
    assert.ok(groups[skupina]?.map(cleanName).includes('js/' + home + '.js'), `${name} je u ${home}.js, a zamjena kaže skupina ${skupina}`);
  }
});

test('studiji: ključevi iz loadera odgovaraju onome što skripte skupina registriraju u Pro10', () => {
  // loadModules izvršava sve skripte koje se izvoze za Node (i odgođene), pa su svi studiji registrirani
  const { ctx } = loadModules();
  const registered = vm.runInContext('Pro10.keys()', ctx);
  assert.deepEqual([...registered].sort(), Object.keys(Ucitavanje.STUDIJI).sort());
});

test('potrebe: zapis traži samo skupine koje koristi', () => {
  const p = (d) => [...Ucitavanje.potrebe(d)].sort();
  assert.deepEqual(p({ name: 'x', strokes: [{ p: [] }] }), []);
  assert.deepEqual(p(null), []);
  assert.deepEqual(p({ studio: 'tech', strokes: [] }), ['tehnicki']);
  assert.deepEqual(p({ studio: 'ink', strokes: [{ media: { kind: 'pro10', mode: 'music' } }, { media: { kind: 'pro10', mode: 'code' } }, { media: { kind: 'circuit' } }] }), ['polja', 'signali']);
  // stari zapis bez dijaloga crta se kroz studio (P-049), pa traži njegovu skupinu i bez oznake studija u radu
  assert.deepEqual(p({ studio: 'ink', strokes: [{ media: { kind: 'graphic' } }, { media: { kind: 'circuit' } }] }), ['likovni', 'signali']);
  // isto za šest studija iz Labsa: stari zapis traži skupinu 'polja' jer se crta kroz studio
  assert.deepEqual(p({ studio: 'ink', strokes: [{ media: { kind: 'math' } }, { media: { kind: 'economy' } }, { media: { kind: 'model' } }, { media: { kind: 'constructor' } }] }), ['polja']);
  assert.deepEqual(p({ strokes: [], audit: [{ s: { media: { kind: 'pro10', mode: 'art' } } }] }), ['likovni']);
  assert.deepEqual(p({ strokes: [], board: [{ kind: 'studio', pro: { mode: 'arch' } }, { kind: 'text' }] }), ['tehnicki']);
  assert.deepEqual(p({ strokes: [], editions: [] }), ['obrana']);
  assert.deepEqual(p({ strokes: [], mentoring: {}, retakes: [] }), ['obrana']);
  assert.deepEqual(p({ strokes: [{ media: { kind: 'pro10', mode: 'nepoznato' } }], studio: 'nepoznato' }), []);
});

// Lažni preglednik: <script> element koji izvršava tekst (ugrađen sadržaj) kao što bi učinio preglednik.
function fakeBrowser({ payloads, manifest, toasts = [] }) {
  const sandbox = { console, setTimeout, clearTimeout, Promise, JSON, toast: (m) => toasts.push(m) };
  const ctx = vm.createContext(sandbox);
  const nodes = Object.entries(payloads).map(([putanja, kod]) => ({ dataset: { skripta: putanja }, textContent: kod }));
  const executed = [];
  sandbox.document = {
    getElementById: (id) => (id === 'skupine17' ? { textContent: JSON.stringify(manifest) } : null),
    querySelectorAll: () => nodes,
    createElement: () => ({
      set textContent(kod) { this.kod = kod; },
      get textContent() { return this.kod; },
      remove() {},
    }),
    head: { append(s) { executed.push(s.kod); vm.runInContext(s.kod, ctx); } },
    documentElement: {},
  };
  return { ctx, executed, toasts };
}

test('zamjena učita skupinu iz ugrađenog sadržaja, izvrši skripte redom i proslijedi poziv pravoj funkciji', async () => {
  const manifest = { obrana: ['js/a.js?v=1', 'js/b.js?v=1'], primjeri: [] };
  const { ctx, executed } = fakeBrowser({
    manifest,
    payloads: {
      'js/a.js': "'use strict';\nconst Defense8={ok:true};\nlet stopDefense8=null;",
      'js/b.js': "'use strict';\nfunction defenseMenu8(x){return 'pravi:'+x+Defense8.ok;}",
    },
  });
  vm.runInContext(read('js/ucitavanje.js').replace(/^'use strict';/, '') + ';globalThis.Ucitavanje=Ucitavanje;', ctx);
  assert.equal(typeof vm.runInContext('defenseMenu8', ctx), 'function', 'zamjena je odmah dostupna');
  assert.equal(vm.runInContext('stopDefense8', ctx), null, 'stanje ima zamjenu null');
  assert.equal(vm.runInContext('Ucitavanje.spremno("obrana")', ctx), false);
  const result = await vm.runInContext("defenseMenu8('x')", ctx);
  assert.equal(result, 'pravi:xtrue');
  assert.equal(executed.length, 2, 'svaka skripta izvršena jednom');
  assert.equal(vm.runInContext('Ucitavanje.spremno("obrana")', ctx), true);
  // druge zamjene ne učitavaju ponovno; nakon učitavanja ime je prava funkcija
  assert.equal(await vm.runInContext("defenseMenu8('y')", ctx), 'pravi:ytrue');
  assert.equal(executed.length, 2);
  // let iz skupine zasjenjuje zamjenu na globalnoj razini
  assert.equal(vm.runInContext('stopDefense8', ctx), null);
});

test('zamjena "prazno" ne učitava skupinu, a studiji i ovisnosti se učitavaju zajedno', async () => {
  const manifest = { veza: ['js/c.js'], pregled: ['js/d.js'], labs: [], tehnicki: ['js/t.js'], likovni: [], signali: [], polja: [] };
  const { ctx, executed } = fakeBrowser({ manifest, payloads: { 'js/c.js': 'globalThis.VEZA=1;', 'js/d.js': 'globalThis.PREGLED=1;', 'js/t.js': 'globalThis.TEH=1;' } });
  vm.runInContext(read('js/ucitavanje.js').replace(/^'use strict';/, '') + ';globalThis.Ucitavanje=Ucitavanje;', ctx);
  assert.equal(vm.runInContext("stopConnect()", ctx), undefined);
  assert.equal(vm.runInContext("syncStatus11()", ctx), '');
  assert.equal(executed.length, 0, 'nema učitavanja zbog zaustavljanja stanja koje ne postoji');
  await vm.runInContext("Ucitavanje.treba('veza')", ctx);
  assert.deepEqual(executed, ['globalThis.VEZA=1;', 'globalThis.PREGLED=1;'].sort((a, b) => executed.indexOf(a) - executed.indexOf(b)));
  assert.equal(vm.runInContext('PREGLED', ctx), 1, 'veza povlači pregled (share11 zove Curate10)');
  assert.equal(vm.runInContext("Ucitavanje.neucitan('arch')", ctx), true);
  assert.equal(vm.runInContext("Ucitavanje.neucitan('ink')", ctx), false);
  await vm.runInContext("Ucitavanje.studio('arch')", ctx);
  assert.equal(vm.runInContext("Ucitavanje.neucitan('arch')", ctx), false);
  assert.equal(vm.runInContext("Ucitavanje.neucitan('music')", ctx), true, 'zaseban studio iz druge skupine ostaje neučitan');
});

test('neuspjelo učitavanje ne ostavlja skupinu označenu učitanom i javlja se korisniku', async () => {
  const toasts = [];
  const { ctx } = fakeBrowser({ manifest: { obrana: ['js/nema.js'] }, payloads: {}, toasts });
  ctx.document.head.append = () => {}; // <script src> se nikad ne završi (onload ne stiže)
  // simulirana pogreška preuzimanja: element dobije onerror
  ctx.document.createElement = () => ({ set textContent(v) {}, remove() {}, set src(v) { setTimeout(() => this.onerror(), 0); } });
  ctx.document.head.append = (s) => { s.src = 'x'; };
  vm.runInContext(read('js/ucitavanje.js').replace(/^'use strict';/, '') + ';globalThis.Ucitavanje=Ucitavanje;', ctx);
  await assert.rejects(vm.runInContext("Ucitavanje.treba('obrana')", ctx));
  assert.equal(vm.runInContext('Ucitavanje.spremno("obrana")', ctx), false);
  await assert.rejects(vm.runInContext('defenseMenu8()', ctx));
  assert.ok(toasts.some((t) => /nije mogao učitati/.test(t)), 'korisnik dobiva poruku');
});

test('samostalni HTML: skupine su ugrađene kao tekst koji se ne izvršava, svaka s hashem u CSP-u', () => {
  const out = buildStandalone(html, sourceText);
  assert.ok(!/<script[^>]* src=/.test(out));
  const csp = out.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1];
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp.match(/script-src [^;]*/)[0], /unsafe-inline|blob:|'self'/);
  const payloads = [...out.matchAll(/<script type="text\/plain" data-skripta="([^"]+)">([\s\S]*?)<\/script>/g)];
  assert.deepEqual(payloads.map((m) => m[1]).sort(), lazyFiles(html).sort());
  for (const [, , body] of payloads) {
    const hash = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
    assert.ok(csp.includes(hash), 'nedostaje hash ugrađene skupine');
  }
  // izvršne skripte u samostalnom HTML-u ne sadrže kôd skupina (ne parsiraju se pri pokretanju)
  const executable = [...out.replace(/<script type="text\/plain"[^>]*>[\s\S]*?<\/script>/g, '').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  assert.ok(!executable.includes('function defenseMenu8'));
  assert.ok(!executable.includes('registerStudio10(\'tech\''));
});

test('PWA: skupine dobivaju otiske datoteka u popisu, a stampLazy mijenja samo ?v=', () => {
  const stamped = stampLazy(html, (p) => createHash('sha256').update(p).digest('hex'));
  const g = lazyGroups(stamped);
  for (const [name, list] of Object.entries(g)) {
    assert.equal(list.length, groups[name].length);
    for (const p of list) assert.match(p, /^js\/[a-z0-9-]+\.js\?v=[0-9a-f]{10}$/);
  }
  assert.equal(stamped.replace(/id="skupine17">[^<]*/, ''), html.replace(/id="skupine17">[^<]*/, ''));
  assert.throws(() => embedLazy(html, () => 'x</script>y'), /prekinuo/);
});

test('build: dist/app sadrži sažete datoteke skupina s otiscima u otisci.json', () => {
  const { files } = build({ debug: false });
  const idx = readFileSync(join(root, 'dist', 'app', 'index.html'), 'utf8');
  const o = JSON.parse(readFileSync(join(root, 'dist', 'app', 'otisci.json'), 'utf8'));
  for (const f of lazyFiles(html)) {
    assert.ok(o.files[f], `${f} nema otisak`);
    assert.ok(existsSync(join(root, 'dist', 'app', f)));
    const built = readFileSync(join(root, 'dist', 'app', f), 'utf8');
    if (BUNDLES[f]) assert.equal(built, sourceText(f), `${f} nije paket iz bundle()`);// paket (pdf.js) sažima već bundle()
    else assert.ok(built.length < read(f).length, `${f} nije sažet`);
  }
  assert.ok(files);
  for (const list of Object.values(lazyGroups(idx))) for (const p of list) assert.match(p, /\?v=[0-9a-f]{10}$/);
});

test('Studiji.exportLegacy: izvoznik još nije registriran, skupina se učita pa izvoz teče', async () => {
  // samo registar, bez skupina: izvoznici se registriraju tek kad se skupina učita
  const ctx = vm.createContext({ setTimeout, Promise });
  const Studiji = vm.runInContext(read('js/studiji.js') + '\n;Studiji', ctx);
  const m = { units: 100, price: 5, cost: 2, fixed: 10 };
  // bez loadera i bez izvoznika izvoz se ne obavlja
  assert.equal(Studiji.exportLegacy('economy', m), false);
  // s loaderom: skupina 'polja' registrira izvoznik, izvoz dobiva stanje iz zapisa
  let got = null, loaded = 0;
  ctx.Ucitavanje = { neucitan: (k) => k === 'economy', studio: async () => { loaded++; Studiji.exporter('economy', (s) => { got = s; }); } };
  try {
    assert.equal(Studiji.exportLegacy('economy', m), true);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(loaded, 1);
    assert.equal(got.rows.length, 3);
    assert.equal(Studiji.exportLegacy('economy', m), true, 'registriran izvoznik radi odmah');
    assert.equal(loaded, 1);
  } finally { delete ctx.Ucitavanje; }
});

test('ovisnost se izvršava prije skupine koja je traži (obrana crta primjere, kod i izvoz trebaju Labs)', async () => {
  const manifest = { izraz: [], obrana: ['js/o.js'], primjeri: ['js/p.js'], izvoz: ['js/i.js'], labs: ['js/l.js'], polja: ['js/f.js'], veza: [], pregled: [] };
  const { ctx, executed } = fakeBrowser({ manifest, payloads: { 'js/o.js': 'globalThis.RED=(globalThis.RED||"")+"o";', 'js/p.js': 'globalThis.RED=(globalThis.RED||"")+"p";', 'js/i.js': 'globalThis.RED=(globalThis.RED||"")+"i";', 'js/l.js': 'globalThis.RED=(globalThis.RED||"")+"l";', 'js/f.js': 'globalThis.RED=(globalThis.RED||"")+"f";' } });
  vm.runInContext(read('js/ucitavanje.js').replace(/^'use strict';/, '') + ';globalThis.Ucitavanje=Ucitavanje;', ctx);
  await vm.runInContext("Ucitavanje.treba('obrana','izvoz','polja')", ctx);
  assert.equal(vm.runInContext('RED', ctx), 'polif', 'primjeri prije obrane, labs prije izvoza i polja');
  assert.equal(executed.length, 5);
  assert.equal(vm.runInContext("Ucitavanje.spremno('polja')", ctx), true);
});

test('objekt iz skupine (Recovery11): metode su zamjene koje učitaju skupinu i zovu pravu metodu', async () => {
  const manifest = { oporavak: ['js/r.js'] };
  const { ctx, executed } = fakeBrowser({ manifest, payloads: { 'js/r.js': "'use strict';\nconst Recovery11={mark:(id)=>Promise.resolve('pravi:'+id),saved:()=>'spremljeno'};" } });
  vm.runInContext(read('js/ucitavanje.js').replace(/^'use strict';/, '') + ';globalThis.Ucitavanje=Ucitavanje;', ctx);
  assert.equal(vm.runInContext("typeof Recovery11.mark", ctx), 'function', 'zamjena je odmah dostupna');
  assert.equal(executed.length, 0, 'tipovi i zamjene ne učitavaju skupinu');
  assert.equal(await vm.runInContext("Recovery11.mark('a')", ctx), 'pravi:a');
  assert.equal(executed.length, 1);
  assert.equal(await vm.runInContext("Recovery11.saved()", ctx), 'spremljeno');
  assert.equal(executed.length, 1, 'skupina se učita jednom');
  assert.equal(vm.runInContext('Ucitavanje.spremno("oporavak")', ctx), true);
});

test('pohrana zove samo metode Oporavka koje zamjena ima', () => {
  const methods = new Set(Ucitavanje.GLOBALI.Recovery11[2]);
  const used = new Set();
  for (const f of readdirSync(src('js')).filter((n) => n.endsWith('.js') && n !== 'recovery11.js').map((n) => n.replace(/\.js$/, ''))) for (const m of read(`js/${f}.js`).matchAll(/Recovery11\.([a-zA-Z]+)/g)) used.add(m[1]);
  for (const m of used) assert.ok(methods.has(m), `Recovery11.${m} nema zamjenu u GLOBALI`);
});
