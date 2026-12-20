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
const IDS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'tech', 'arch', 'art', 'circuit', 'music', 'graphic'];

test('registar se učitava u Nodeu i ima 12 studija', () => {
  assert.deepEqual(plain(skipped), {});
  assert.deepEqual(plain(S.ids()), IDS);
  assert.equal(new Set(S.ids()).size, 12);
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

test('skupine studija dijele svih 12 studija bez ponavljanja', () => {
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
  assert.deepEqual(plain(M.fields), ['circuit', 'music', 'graphic', 'math', 'code', 'cinema', 'fashion', 'anatomy', 'economy']);
  assert.deepEqual(plain(L.kinds), ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy']);
  for (const k of L.kinds) {
    const m = M.defaults(k);
    assert.equal(m.kind, k);
    assert.doesNotThrow(() => M.validate(m), k);
  }
  // Krug, glazba i grafika nemaju dijalog: zapis se i dalje valjano čita, a otvara se u Pro10.
  for (const k of ['circuit', 'music', 'graphic']) {
    assert.equal(S.create(k), 'pro10');
    assert.equal(S.migrated(k), true);
    assert.equal(M.defaults(k).kind, 'model', k + ' više nema svoj zadani zapis dijaloga');
  }
  assert.equal(S.create('economy'), 'pro10');
  assert.equal(S.migrated('economy'), false);
  assert.equal(S.desk('model').out, 'OBJ');
  assert.equal(S.desk('music').out, 'MIDI');
  assert.equal(S.desk('economy').out, 'CSV');
});

test('Labs.demo i dalje koristi naslove i tekstove iz registra', () => {
  const L = X.labs;
  const d = { edits: [], strokes: [], body: '', name: '' };
  const out = L.demo(d, 'cinema');
  assert.equal(out.studio, 'cinema');
  assert.equal(out.name, 'Preko otoka');
  assert.ok(out.body.includes('Opći plan uvodi otok u ranu zoru.'));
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
  X.labs.output(legacy);
  assert.deepEqual(files.map((f) => f[1]), ['Plan-radionice.csv', 'Plan-radionice.csv']);
  assert.equal(S.exportLegacy('math', { kind: 'math' }), false);
  assert.equal(run(ctx, "typeof Labs.fields"), 'undefined');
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
  const real = run(ctx, 'Pro10.paint');
  run(ctx, 'Pro10.paint=function(c,k,s){globalThis.__crtano.push([k,s]);}');
  ctx.__crtano = painted;
  try {
    const cv = new Proxy({ canvas: {} }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
    for (const m of [legacyCircuit(), legacyMusic(), legacyGraphic()]) { X.media.draw(cv, m); X.media.draw(cv, m); }
    assert.deepEqual(painted.map(([k]) => k), ['circuit', 'circuit', 'music', 'music', 'graphic', 'graphic']);
    assert.equal(painted[0][1], painted[1][1], 'pretvoreno stanje se pamti po zapisu');
    assert.equal(X.pro10.Pro10.valid('graphic', painted[4][1]), true);
  } finally { ctx.__paint = real; run(ctx, 'delete globalThis.__crtano'); }
});

test('izvoz: stari zapis i okvir Pro10 idu istim izvoznikom (MIDI, SVG, C)', () => {
  const files = [];
  ctx.download = (blob, name) => files.push(name);
  assert.equal(S.exportLabel(legacyMusic()), 'MIDI');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'graphic', state: S.initial('graphic') }), 'SVG');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'circuit', state: S.initial('circuit') }), 'Primjer u C-u');
  assert.equal(S.exportLabel({ kind: 'pro10', mode: 'economy', state: S.initial('economy') }), undefined);
  assert.equal(S.exportLabel({ kind: 'math' }), undefined);
  for (const m of [legacyMusic(), legacyCircuit(), legacyGraphic(), { kind: 'pro10', mode: 'music', state: S.initial('music'), label: 'x', op: 'start' }]) assert.equal(S.exportRecord(m), true);
  assert.deepEqual(files, ['Izvedba.mid', 'Krug.c', 'Stranica-1.svg', 'Izvedba.mid']);
  assert.equal(S.exportRecord({ kind: 'economy', units: 1, price: 1, cost: 1, fixed: 1 }), false);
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
