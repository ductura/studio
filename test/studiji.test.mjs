// P-049: jedan registar studija (Studiji) i uskladivost starih zapisa.
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';
import { Format13 } from '../src/js/podaci/format13.js';

const { ctx, exports: X, skipped } = loadModules();
// Format13 je ES modul (P-048); u aplikaciji ga na globalThis stavlja most iz js/main.js.
ctx.Format13 = Format13;
const plain = (v) => JSON.parse(JSON.stringify(v));
const S = X.studiji;
const IDS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'diagrams','forms', 'calc', 'tech', 'arch', 'art', 'circuit', 'beams', 'chem', 'music', 'graphic'];

test('registar se učitava u Nodeu i ima 18 studija', () => {
  assert.deepEqual(plain(skipped), {});
  assert.deepEqual(plain(S.ids()), IDS);
  assert.equal(new Set(S.ids()).size, 18);
});

test('svaki studij ima naslov, ikonu, sažetak, primjer i točno jedan modul Pro10', () => {
  const pro = X.pro10.Pro10;
  assert.deepEqual([...pro.keys()].sort(), [...IDS].sort());
  for (const s of S.list) {
    for (const k of ['title', 'summary', 'copy', 'sample', 'fresh', 'name']) assert.ok(s[k] && typeof s[k] === 'string', s.id + '.' + k);
    assert.equal(s.icon, s.id);
    assert.equal(S.valid(s.id, S.initial(s.id)), true, s.id + ' početno stanje');
    assert.ok(['pro10', 'ink'].includes(s.create), s.id);
    assert.ok(!/[–—]/.test(JSON.stringify(s)), s.id + ' ima dugu crticu');
  }
});

test('skupine studija dijele svih 18 studija bez ponavljanja', () => {
  const all = S.groups.flatMap(([, ids]) => ids);
  assert.deepEqual(plain([...all].sort()), [...IDS].sort());
});

test('fields() daje isti oblik koji aplikacija koristi (naslov, ikona, alati)', () => {
  const f = S.fields();
  assert.equal(f.arch.title, 'Arhitektura');
  assert.deepEqual(plain(f.art.tools), ['ink', 'graphite', 'wash', 'gouache']);
  assert.deepEqual(plain(f.math.tools), []);
  assert.equal(S.name('anatomy'), 'Medicina');
  assert.equal(S.name('tech'), 'Strojarstvo');
  assert.equal(f.anatomy.title, 'Anatomija');
});

test('stari oblik zapisa: Media.fields i Labs.kinds i dalje pokrivaju sve zapise', () => {
  const M = X.media, L = X.labs;
  assert.deepEqual(plain(M.fields), ['circuit', 'music', 'graphic', 'math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'diagrams','forms', 'calc', 'beams', 'chem']);
  assert.deepEqual(plain(L.kinds), ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy']);
  for (const k of L.kinds) {
    const m = M.defaults(k);
    assert.equal(m.kind, k);
    assert.doesNotThrow(() => M.validate(m), k);
  }
  // Nijedan studio nema dijalog: zapis se i dalje valjano čita, a otvara se u Pro10.
  for (const k of M.fields) {
    assert.equal(S.create(k), 'pro10');
    // Statika, Statistika, Kemija, Stručni obrasci, Dijagrami i Tablica nikad nisu imali stari zapis, pa nema ni pretvorbe.
    assert.equal(S.migrated(k), !['beams', 'stats', 'diagrams', 'forms', 'calc', 'chem'].includes(k), k);
  }
  for (const k of ['circuit', 'music', 'graphic']) assert.equal(M.defaults(k).kind, 'model', k + ' više nema svoj zadani zapis dijaloga');
  assert.equal(S.desk('model').out, 'OBJ');
  assert.equal(S.desk('music').out, 'MIDI');
  assert.equal(S.desk('economy').out, 'CSV');
  // Labs više nema dijalog ni crtanje: ostaju samo podaci starog zapisa i IPYNB.
  assert.deepEqual(Object.keys(L).sort(), ['initial', 'ipynb', 'kinds', 'validate']);
});

test('primjeri šest studija iz Labsa su okviri Pro10 (valjani, tri faze, tekst iz registra)', () => {
  const pro = X.pro10.Pro10;
  for (const k of X.labs.kinds) {
    const d = { edits: [], strokes: [], body: '', name: '' };
    const out = X.desk.specialExample(d, k);
    assert.equal(out.studio, k);
    assert.equal(out.name, S.get(k).sample);
    for (const t of S.get(k).texts) assert.ok(out.body.includes(t), k + ': ' + t);
    assert.equal(out.strokes.length, 3, k);
    out.strokes.forEach((st, i) => {
      assert.equal(st.media.kind, 'pro10', k);
      assert.equal(st.media.mode, k);
      assert.equal(st.media.op, i ? 'change' : 'start');
      assert.equal(pro.valid(k, st.media.state), true, k + ' faza ' + i);
      assert.doesNotThrow(() => X.media.validate(st.media), k);
    });
    assert.notDeepEqual(plain(out.strokes[0].media.state), plain(out.strokes[2].media.state), k + ': faze se razlikuju');
  }
});

test('ekonomija ima jedan izvoz CSV: stari zapis se pretvara u stanje trenutnog studija', () => {
  const pro = X.pro10.Pro10;
  const legacy = { kind: 'economy', units: 42, price: 35, cost: 12, fixed: 630 };
  const state = S.convert('economy', legacy);
  assert.equal(pro.valid('economy', state), true);
  assert.deepEqual(plain(state.rows), [[32, 35, 12, 630], [42, 35, 12, 630], [53, 35, 12, 630]]);
  assert.equal(S.hasExporter('economy'), true);
  const files = [];
  ctx.download = (blob, name) => files.push([blob, name]);
  assert.equal(S.exportLegacy('economy', legacy), true);
  assert.equal(S.exportRecord(legacy), true);
  assert.deepEqual(files.map((f) => f[1]), ['Plan-radionice.csv', 'Plan-radionice.csv']);
  assert.equal(S.exportLegacy('nepoznato', { kind: 'nepoznato' }), false);
  assert.equal(run(ctx, "typeof Labs.fields"), 'undefined');
  assert.equal(run(ctx, "typeof Labs.output"), 'undefined');
});

// ---- P-049: stari zapisi kruga, glazbe i grafike -> stanje Pro10 ----------------------------------------------
const legacyCircuit = (o = {}) => ({ kind: 'circuit', volts: 12, a: 100, b: 300, parallel: false, x1: 10, x2: -5, ...o });
const legacyMusic = (o = {}) => ({ kind: 'music', bpm: 120, voice: 1, chord: 2, seq: [[0, 1], [-1, 2], [4, 0.5], [7, 4]], ...o });
const legacyGraphic = (o = {}) => ({ kind: 'graphic', heading: 'PLIMA', sub: 'FESTIVAL GRAFIKE', date: '12 do 16 / SPLIT', theme: 1, font: 0, align: 1, size: 74, shape: 2, ...o });

test('pretvorba: svaki sintetički stari zapis valjan je i kao stari zapis i kao stanje Pro10', () => {
  const M = X.media, pro = X.pro10.Pro10;
  for (const m of [legacyCircuit(), legacyCircuit({ parallel: true }), legacyMusic(), legacyGraphic(), legacyGraphic({ shape: 3, align: 0 }), legacyGraphic({ shape: 1, align: 2 }), legacyGraphic({ shape: 0 })]) {
    assert.doesNotThrow(() => M.validate(m), m.kind);
    const state = S.convert(m.kind, m);
    assert.equal(pro.valid(m.kind, state), true, m.kind + ' ' + JSON.stringify(m).slice(0, 60));
    assert.deepEqual(plain(state), plain(S.convert(m.kind, structuredClone(m))), 'čista funkcija: isti ulaz, isti izlaz');
  }
});

test('pretvorba kruga: serijski i paralelni spoj daju istu struju kao stari izračun', () => {
  const sig = X.signals10;
  for (const m of [legacyCircuit(), legacyCircuit({ parallel: true }), legacyCircuit({ volts: 5, a: 47, b: 1000, parallel: true, x1: 0, x2: 0 })]) {
    const ohm = m.parallel ? m.a * m.b / (m.a + m.b) : m.a + m.b;
    const state = S.convert('circuit', m), r = sig.solve(state);
    assert.equal(r.short, false);
    assert.ok(Math.abs(r.current - m.volts / ohm) < 1e-9, `struja ${r.current} umjesto ${m.volts / ohm}`);
    assert.deepEqual(plain(state.parts.map((p) => p.type + p.n)), ['V' + m.volts, 'R' + m.a, 'R' + m.b]);
  }
  // pomak otpornika uzduž vodiča postaje položaj na ploči
  const moved = S.convert('circuit', legacyCircuit({ x1: 40, x2: -40 }));
  assert.equal(moved.parts[1].x, 246);
  assert.equal(moved.parts[2].y, 146);
});

test('pretvorba kruga: vrijednosti izvan novih granica stežu se na granice, nevaljani brojevi na zadano', () => {
  const state = S.convert('circuit', legacyCircuit({ volts: 100, a: 1e7, b: 0.01, x1: 500 }));
  assert.equal(state.parts[0].n, 48);
  assert.equal(state.parts[1].n, 1e6);
  assert.equal(state.parts[2].n, 1);
  assert.equal(X.pro10.Pro10.valid('circuit', state), true);
  assert.equal(X.pro10.Pro10.valid('circuit', S.convert('circuit', { kind: 'circuit', volts: 'x', a: null, b: NaN, parallel: 3 })), true);
});

test('pretvorba glazbe: stupnjevi ljestvice, pauze, pratnja i boja tona', () => {
  const state = S.convert('music', legacyMusic());
  assert.equal(state.bpm, 120);
  assert.equal(state.instrument, 1);
  // C4 s trozvukom (C, E, G); pauza od dvije dobe; E4 u osminu; C5 četiri dobe
  assert.deepEqual(plain(state.notes), [
    [0, 0, 1, 1], [0, 4, 1, 1], [0, 7, 1, 1],
    [3, 7, 0.5, 1], [3, 11, 0.5, 1], [3, 14, 0.5, 1],
    [3.5, 12, 4, 1], [3.5, 16, 4, 1], [3.5, 19, 4, 1]
  ]);
  assert.equal(X.pro10.Pro10.valid('music', state), true);
  assert.deepEqual(plain(S.convert('music', legacyMusic({ voice: 0, chord: 0, seq: [[2, 1]] }))), { bpm: 120, instrument: 0, notes: [[0, 4, 1, 0]] });
  assert.equal(S.convert('music', legacyMusic({ voice: 2, chord: 0, seq: [] })).instrument, 3, 'pila postaje sintetizator');
  assert.deepEqual(plain(S.convert('music', legacyMusic({ seq: [] })).notes), []);
});

test('pretvorba glazbe: najveći zapis (256 nota s trozvukom, 4 dobe) stane u granice studija', () => {
  const seq = Array.from({ length: 256 }, (_, i) => [i % 13, 4]);
  const state = S.convert('music', legacyMusic({ seq }));
  assert.equal(state.notes.length, 768);
  assert.equal(X.pro10.Pro10.valid('music', state), true);
  // i najviši stupanj s trozvukom ostaje unutar dvije oktave
  assert.ok(state.notes.every((n) => n[1] >= 0 && n[1] <= 24));
});

test('pretvorba grafike: tekst, boje, motiv i poravnanje postaju objekti jedne stranice', () => {
  const state = S.convert('graphic', legacyGraphic());
  assert.equal(state.pages.length, 1);
  const page = state.pages[0];
  assert.equal(page.bg, '#182342');
  const text = page.items.filter((v) => v.type === 4);
  assert.deepEqual(plain(text.map((v) => v.text)), ['FESTIVAL GRAFIKE', 'PLIMA', '12 do 16 / SPLIT']);
  const heading = text[1];
  assert.equal(heading.x, 171, 'sredina: središte stupca naslova');
  assert.equal(heading.font, 1, 'serifno pismo je Georgia (indeks 1 u studiju)');
  assert.equal(heading.fill, '#f3e7d0');
  assert.equal(page.items.filter((v) => v.type === 1).length, 9, 'krugovi: devet koncentričnih');
  assert.equal(S.convert('graphic', legacyGraphic({ shape: 0 })).pages[0].items.filter((v) => v.type === 1).length, 18);
  assert.equal(S.convert('graphic', legacyGraphic({ shape: 3 })).pages[0].items.filter((v) => v.type === 5).length, 3);
  const left = S.convert('graphic', legacyGraphic({ align: 0 })).pages[0].items.find((v) => v.text === 'PLIMA');
  assert.ok(Math.abs(left.x - left.w / 2 - 27) < 0.2, 'lijevo: tekst počinje na 27');
  const right = S.convert('graphic', legacyGraphic({ align: 2 })).pages[0].items.find((v) => v.text === 'PLIMA');
  assert.ok(Math.abs(right.x + right.w / 2 - 310) < 0.2, 'desno: tekst završava na 310');
  assert.equal(S.convert('graphic', legacyGraphic({ sub: '' })).pages[0].items.filter((v) => v.type === 4).length, 2, 'prazan red se ne pretvara u objekt');
  assert.equal(state.sel, -1);
  assert.equal(state.format, 0);
});

test('stari zapis se crta kroz studio: Media.draw pretvara i poziva Pro10.paint, jednom po zapisu', () => {
  const painted = [];
  ctx.__pravi = run(ctx, 'Pro10.paint');
  run(ctx, 'Pro10.paint=function(c,k,s){globalThis.__crtano.push([k,s]);}');
  ctx.__crtano = painted;
  try {
    const cv = new Proxy({ canvas: {} }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
    for (const m of [legacyCircuit(), legacyMusic(), legacyGraphic()]) { X.media.draw(cv, m); X.media.draw(cv, m); }
    assert.deepEqual(painted.map(([k]) => k), ['circuit', 'circuit', 'music', 'music', 'graphic', 'graphic']);
    assert.equal(painted[0][1], painted[1][1], 'pretvoreno stanje se pamti po zapisu');
    assert.equal(X.pro10.Pro10.valid('graphic', painted[4][1]), true);
  } finally { run(ctx, 'Pro10.paint=globalThis.__pravi;delete globalThis.__pravi;delete globalThis.__crtano'); }
});

test('izvoz: stari zapis i okvir Pro10 idu istim izvoznikom (MIDI, SVG, C)', () => {
  const files = [];
  ctx.download = (blob, name) => files.push(name);
  assert.equal(S.exportLabel(legacyMusic()), 'MIDI');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'graphic', state: S.initial('graphic') }), 'SVG');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'circuit', state: S.initial('circuit') }), 'Primjer u C-u');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'economy', state: S.initial('economy') }), undefined, 'okvir Pro10 ekonomije ima vlastite gumbe u studiju');
  assert.equal(S.exportLabel({ kind: 'math', fn: 0, a: 1, b: 0, c: 0 }), 'PNG');
  assert.equal(S.exportLabel({ kind: 'model' }), undefined);
  for (const m of [legacyMusic(), legacyCircuit(), legacyGraphic(), { kind: 'pro10', mode: 'music', state: S.initial('music'), label: 'x', op: 'start' }]) assert.equal(S.exportRecord(m), true);
  assert.deepEqual(files, ['Izvedba.mid', 'Krug.c', 'Stranica-1.svg', 'Izvedba.mid']);
  assert.equal(S.exportRecord({ kind: 'model' }), false);
});

test('izvoz kruga: C program (gcc, ako postoji) daje iste napone i struju kao studio', (t) => {
  const have = spawnSync('cc', ['--version']);
  if (have.error || have.status !== 0) return t.skip('nema C prevoditelja');
  const sig = X.signals10;
  const dir = mkdtempSync(join(tmpdir(), 'krug-'));
  const states = [S.convert('circuit', legacyCircuit()), S.convert('circuit', legacyCircuit({ parallel: true })), S.initial('circuit')];
  for (const [i, state] of states.entries()) {
    const src = join(dir, 'k' + i + '.c'), bin = join(dir, 'k' + i);
    writeFileSync(src, sig.cProgram(state));
    const build = spawnSync('cc', ['-Wall', '-Werror', '-o', bin, src, '-lm'], { encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr);
    const out = spawnSync(bin, { encoding: 'utf8' }).stdout;
    const res = sig.solve(state);
    const got = Object.fromEntries([...out.matchAll(/^(\S+) = (\S+) [VA]$/gm)].map((m) => [m[1], Number(m[2])]));
    assert.ok(Math.abs(got['I(V1)'] - res.currents[0]) < 1e-5, `I ${got['I(V1)']} / ${res.currents[0]}: ${out}`);
    assert.ok(Object.keys(got).length >= 2, out);
  }
  rmSync(dir, { recursive: true, force: true });
});

// ---- P-049: C program starog zapisa kruga dolazi iz registra (Studiji.programText), ne iz Media.code -------------
test('program kruga: stari zapis i okvir Pro10 daju isti C kao izvoznik studija, Media.code više ne postoji', async () => {
  const sig = X.signals10;
  for (const m of [legacyCircuit(), legacyCircuit({ parallel: true, x1: 30 })]) {
    const want = sig.cProgram(S.convert('circuit', m));
    assert.equal(await S.programText('circuit', m), want);
    assert.equal(await S.programText('circuit', { kind: 'pro10', mode: 'circuit', state: S.convert('circuit', m) }), want);
    assert.match(want, /int main\(void\)/);
  }
  assert.equal(await S.programText('circuit', { kind: 'pro10', mode: 'circuit', state: S.initial('circuit') }), sig.cProgram(S.initial('circuit')));
  assert.equal(X.media.code, undefined);
});

test('program kruga: predaja i paket uzimaju C iz registra, a skupina signali se učitava na zahtjev', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../src/js/', import.meta.url);
  for (const f of ['connect.js', 'izvoz12.js']) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/Media\.code/.test(src), f + ' ne smije zvati Media.code');
    assert.match(src, /Studiji\.program(Text|Now)\('circuit'/, f);
  }
  // Skupina još nije učitana: programText je učitava (Ucitavanje.studio), pa tek onda piše.
  const vm = await import('node:vm');
  const c = vm.createContext({ Blob, download() {}, Math, JSON, Number, String, Object, Array, Error, Promise, structuredClone });
  vm.runInContext(fs.readFileSync(new URL('studiji.js', dir), 'utf8').replace("typeof module!=='undefined'", 'false') + ';globalThis.S=Studiji;', c);
  let loads = 0;
  c.Ucitavanje = { studio: async (id) => { loads++; assert.equal(id, 'circuit'); c.S.program('circuit', (st) => 'C:' + st.parts.length); } };
  const m = legacyCircuit();
  assert.equal(await c.S.programText('circuit', m), 'C:3');
  assert.equal(await c.S.programText('circuit', m), 'C:3');
  assert.equal(loads, 1);
});

// ---- P-049, treći korak: stari zapisi šest studija iz Labsa -> stanje Pro10 --------------------------------------
const legacyMath = (o = {}) => ({ kind: 'math', fn: 0, a: 1.5, b: -2, c: 3, ...o });
const legacyCode = (o = {}) => ({ kind: 'code', idx: 1, files: [{ name: 'prvi.py', body: 'print(1)\n' }, { name: 'drugi.py', body: 'def f(x):\n    return x * 2\n' }], ...o });
const legacyCinema = (o = {}) => ({ kind: 'cinema', idx: 1, shots: [{ name: 'Uvod', zoom: 100, time: 3, sky: 0 }, { name: 'Brod', zoom: 230, time: 2.4, sky: 2 }], ...o });
const legacyFashion = (o = {}) => ({ kind: 'fashion', sleeve: 75, hem: 108, long: 247, pattern: 1, theme: 1, ...o });
const legacyAnatomy = (o = {}) => ({ kind: 'anatomy', idx: 1, labels: [['Glava', 300, 48], ['Koljeno', 325, 252]], ...o });
const legacyEconomy = (o = {}) => ({ kind: 'economy', units: 42, price: 35, cost: 12, fixed: 630, ...o });
const labsSamples = () => [
  legacyMath(), legacyMath({ fn: 1 }), legacyMath({ fn: 2, a: -10, b: 10, c: -10 }), legacyMath({ fn: 3, a: 4, b: -3 }),
  legacyCode(), legacyCinema(), legacyFashion(), legacyFashion({ pattern: 3, theme: 3, hem: 143, long: 276, sleeve: 140 }),
  legacyAnatomy(), legacyEconomy(), legacyEconomy({ units: 999999, price: 999999, cost: 0, fixed: 0 }), legacyEconomy({ units: 0, price: 0, cost: 0, fixed: 0 })
];

test('pretvorba (Labs): svaki sintetički stari zapis je valjan kao zapis i kao stanje Pro10, čista funkcija', () => {
  const M = X.media, pro = X.pro10.Pro10;
  for (const m of labsSamples()) {
    assert.doesNotThrow(() => M.validate(m), m.kind);
    const before = JSON.stringify(m);
    const state = S.convert(m.kind, m);
    assert.equal(pro.valid(m.kind, state), true, m.kind + ' ' + before.slice(0, 70));
    assert.equal(JSON.stringify(m), before, 'ulaz se ne mijenja');
    assert.deepEqual(plain(state), plain(S.convert(m.kind, structuredClone(m))));
  }
  // zadani zapisi dijaloga također
  for (const k of X.labs.kinds) assert.equal(pro.valid(k, S.convert(k, X.labs.initial(k))), true, k);
});

test('pretvorba matematike: koeficijenti i vrsta grafa ostaju, pravokutni trokut postaje potez trokuta na istim točkama', () => {
  const s = S.convert('math', legacyMath());
  assert.deepEqual(plain({ a: s.a, b: s.b, c: s.c, fn: s.fn, ink: s.ink }), { a: 1.5, b: -2, c: 3, fn: 0, ink: [] });
  assert.equal(S.convert('math', legacyMath({ fn: 2 })).fn, 2);
  const t = S.convert('math', legacyMath({ fn: 3, a: 4, b: -3 }));
  assert.equal(t.fn, 3, 'samo mreža');
  assert.deepEqual(plain(t.ink), [{ mode: 3, color: 1, pts: [[300, 180], [396, 225]] }], 'katete a i b: 24 i 15 točaka po jedinici');
  assert.deepEqual(plain(S.convert('math', { kind: 'math', fn: 'x', a: NaN, b: null, c: 99 })), { a: 1, b: 0, c: 10, fn: 0, ink: [], x: 2 }, 'nevaljano ide na zadano, izvan granica se steže');
});

test('pretvorba programiranja: sve datoteke i otvorena datoteka ostaju, redak kursora je 0', () => {
  const s = S.convert('code', legacyCode());
  assert.equal(s.i, 1);
  assert.deepEqual(plain(s.files), [{ name: 'prvi.py', body: 'print(1)\n', line: 0 }, { name: 'drugi.py', body: 'def f(x):\n    return x * 2\n', line: 0 }]);
  assert.equal(S.convert('code', legacyCode({ files: [], idx: 0 })).files.length, 1, 'prazan popis ne daje nevaljano stanje');
  const long = S.convert('code', legacyCode({ files: Array.from({ length: 12 }, (_, i) => ({ name: 'd' + i + '.py', body: 'x'.repeat(50000) })), idx: 11 }));
  assert.equal(long.files.length, 12);
  assert.equal(long.files[11].body.length, 50000);
  assert.equal(X.pro10.Pro10.valid('code', long), true);
});

test('pretvorba filma: trajanje se zaokružuje, zum se steže na 190 %, kretnja je približavanje', () => {
  const s = S.convert('cinema', legacyCinema());
  assert.equal(s.i, 1);
  assert.deepEqual(plain(s.shots), [
    { name: 'Uvod', sec: 3, zoom: 100, sky: 0, motion: 1, blank: false, ink: [] },
    { name: 'Brod', sec: 2, zoom: 190, sky: 2, motion: 1, blank: false, ink: [] }
  ]);
  const many = S.convert('cinema', legacyCinema({ shots: Array.from({ length: 16 }, (_, i) => ({ name: 'K'.repeat(60), zoom: 100 + i, time: 20, sky: i % 3 })), idx: 15 }));
  assert.equal(many.shots.length, 16);
  assert.equal(many.shots[0].name.length, 55, 'naziv se skraćuje na granicu studija');
  assert.equal(X.pro10.Pro10.valid('cinema', many), true);
});

test('pretvorba mode: tri varijante (A, B, C), srednja je zapis, boje po imenu, stezanje na granice studija', () => {
  const s = S.convert('fashion', legacyFashion());
  assert.equal(s.i, 1);
  assert.deepEqual(plain(s.pieces.map((p) => p.name)), ['Varijanta A', 'Varijanta B', 'Varijanta C']);
  const mid = s.pieces[1];
  // srednji kroj: točno vrijednosti zapisa; terakota je tema 1 u starom i tema 0 u studiju
  assert.deepEqual(plain({ d: mid.d, hem: mid.hem, sleeve: mid.sleeve, theme: mid.theme, print: mid.print }), { d: 247, hem: 104, sleeve: 75, theme: 0, print: 1 });
  assert.equal(s.pieces[0].d, 232, 'vanjske varijante su 15 kraće');
  assert.equal(s.pieces[2].hem, 90, 'a 18 uže u rubu (108 - 18, a srednji je stegnut na 104)');
  assert.deepEqual(plain(s.pieces.map((p) => p.theme)), [1, 0, 2], 'boje: petrolej, terakota (zapis), indigo');
  const wide = S.convert('fashion', legacyFashion({ hem: 143, long: 276, sleeve: 140, pattern: 2 }));
  assert.equal(wide.pieces[1].hem, 104, 'rub je u studiju najviše 104');
  assert.equal(wide.pieces[1].d, 265);
  assert.equal(wide.pieces[1].sleeve, 135);
  assert.equal(wide.pieces[1].print, 2, 'vodoravne pruge postaju karirano');
  for (const [pattern, print] of [[0, 0], [1, 1], [3, 2]]) assert.equal(S.convert('fashion', legacyFashion({ pattern })).pieces[1].print, print);
  for (const [theme, expected] of [[0, 1], [1, 0], [2, 2], [3, 4]]) assert.equal(S.convert('fashion', legacyFashion({ theme })).pieces[1].theme, expected);
});

test('pretvorba anatomije: oznake i položaji ostaju, sloj je kostur', () => {
  const s = S.convert('anatomy', legacyAnatomy());
  assert.deepEqual(plain(s), { i: 1, layer: 0, hide: false, points: [{ name: 'Glava', x: 300, y: 48 }, { name: 'Koljeno', x: 325, y: 252 }] });
  const long = S.convert('anatomy', legacyAnatomy({ idx: 0, labels: [['Č'.repeat(42), 0, 360.4]] }));
  assert.equal(long.points[0].name.length, 38, 'naziv do 42 znaka skraćuje se na 38');
  assert.equal(long.points[0].y, 360);
  assert.equal(X.pro10.Pro10.valid('anatomy', long), true);
  const sixteen = S.convert('anatomy', legacyAnatomy({ idx: 15, labels: Array.from({ length: 16 }, (_, i) => ['T' + i, i * 30, i * 20]) }));
  assert.equal(sixteen.points.length, 16, 'svih 16 oznaka stane (studio ih dopušta 18)');
});

test('pretvorba ekonomije: tri scenarija postaju tri mjeseca, količina se ograničava na 999999', () => {
  const big = S.convert('economy', legacyEconomy({ units: 999999 }));
  assert.deepEqual(plain(big.rows.map((r) => r[0])), [749999, 999999, 999999]);
  assert.equal(X.pro10.Pro10.valid('economy', big), true);
  const s = S.convert('economy', legacyEconomy({ units: 10, price: 2.5, cost: 1.25, fixed: 7 }));
  assert.deepEqual(plain(s.rows), [[8, 2.5, 1.25, 7], [10, 2.5, 1.25, 7], [13, 2.5, 1.25, 7]]);
  assert.equal(s.start, 0);
});

test('stari zapisi šest studija crtaju se kroz studio: Media.draw pretvara i poziva Pro10.paint, jednom po zapisu', () => {
  const painted = [];
  ctx.__pravi = run(ctx, 'Pro10.paint');
  run(ctx, 'Pro10.paint=function(c,k,s){globalThis.__crtano.push([k,s]);}');
  ctx.__crtano = painted;
  try {
    const cv = new Proxy({ canvas: {} }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
    const six = [legacyMath(), legacyCode(), legacyCinema(), legacyFashion(), legacyAnatomy(), legacyEconomy()];
    for (const m of six) { X.media.draw(cv, m); X.media.draw(cv, m); }
    assert.deepEqual(painted.map(([k]) => k), six.flatMap((m) => [m.kind, m.kind]));
    assert.equal(painted[0][1], painted[1][1], 'pretvoreno stanje se pamti po zapisu');
    six.forEach((m, i) => assert.equal(X.pro10.Pro10.valid(m.kind, painted[2 * i][1]), true, m.kind));
  } finally { run(ctx, 'Pro10.paint=globalThis.__pravi;delete globalThis.__pravi;delete globalThis.__crtano'); }
});

test('izvoz starih zapisa šest studija: ništa što se prije moglo izvesti ne nestaje', async () => {
  const files = [], texts = [];
  ctx.download = (blob, name) => { files.push(name); texts.push(blob); };
  const pictures = [];
  ctx.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? (x) => ({ width: x.length * 8 }) : () => {}), set: () => true }), toBlob(cb) { pictures.push(this.width + 'x' + this.height); cb(new Blob(['png'])); } }) };
  try {
    const expected = { math: ['PNG', 'Studio.png'], code: ['IPYNB', 'Ductura.ipynb'], cinema: ['PNG', 'Studio.png'], fashion: ['PNG', 'Studio.png'], anatomy: ['PNG', 'Studio.png'], economy: ['CSV', 'Plan-radionice.csv'] };
    const records = { math: legacyMath(), code: legacyCode(), cinema: legacyCinema(), fashion: legacyFashion(), anatomy: legacyAnatomy(), economy: legacyEconomy() };
    for (const [k, [label, file]] of Object.entries(expected)) {
      assert.equal(S.exportLabel(records[k]), label, k);
      files.length = 0;
      assert.equal(S.exportRecord(records[k]), true, k);
      assert.deepEqual(files, [file], k);
    }
    assert.deepEqual(pictures, Array(4).fill('1200x720'));
    // IPYNB sadrži sve datoteke starog zapisa
    S.exportRecord(legacyCode());
    const nb = JSON.parse(await texts.at(-1).text());
    assert.deepEqual(plain(nb.cells.filter((c) => c.cell_type === 'code').map((c) => c.source)), ['print(1)\n', 'def f(x):\n    return x * 2\n']);
    // CSV ekonomije ima tri mjeseca scenarija
    S.exportRecord(legacyEconomy());
    const csv = await texts.at(-1).text();
    assert.equal(csv.trim().split('\r\n').length, 4, 'zaglavlje i tri retka');
  } finally { delete ctx.document; }
});
