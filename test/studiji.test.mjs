// P-049: jedan registar studija (Studiji) i uskladivost starih zapisa.
import { test } from 'node:test';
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
    assert.ok(['pro10', 'desk', 'ink'].includes(s.create), s.id);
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
  for (const k of M.fields) {
    const m = M.defaults(k);
    assert.equal(m.kind, k);
    assert.doesNotThrow(() => M.validate(m), k);
  }
  assert.equal(S.create('music'), 'desk');
  assert.equal(S.create('economy'), 'pro10');
  assert.equal(S.desk('model').out, 'OBJ');
  assert.equal(S.desk('music').task, 'Notni zapis');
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
