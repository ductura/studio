// Studio Statika nosača: stanje, primjeri, izmjene konstrukcije i izvoz (bez preglednika; dodir i tipkovnicu provjerava test/e2e/statika.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModules } from './pomocno/moduli.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { exports: X } = loadModules();
const N = X.nosaci, UI = X.nosaciui, D = X.nosaciplatno, pro = X.pro10.Pro10;
const plain = (v) => JSON.parse(JSON.stringify(v));
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} umjesto ${b}`);

test('početno stanje i svaki primjer su valjani, rješivi i ostaju valjani nakon zapisa u JSON', () => {
  assert.equal(UI.EXAMPLES.length, 8);
  for (const [name, make] of UI.EXAMPLES) {
    const s = plain(UI.build(make()));
    assert.equal(pro.valid('beams', s), true, name);
    assert.equal(N.solve(s).ok, true, name);
    assert.ok(!/[–—]/.test(name));
    assert.ok(pro.get('beams').describe(s).includes('Reakcije'), name);
  }
  const degree = Object.fromEntries(UI.EXAMPLES.map(([name, make]) => [name, N.solve(UI.build(make())).degree]));
  assert.deepEqual(degree, { 'Greda s prepustom': 0, 'Prosta greda': 0, 'Konzola s trokutnim opterećenjem': 0, 'Gerberov nosač': 0, 'Kontinuirani nosač, dva polja': 1, 'Upeti okvir s vjetrom': 3, 'Trozglobni okvir': 0, 'Krovna rešetka': 0 });
  for (const s of pro.get('beams').example()) assert.equal(pro.valid('beams', plain(s)), true);
});

test('naziv rada mijenja se samo dok je to naziv primjera ili prazne ploče', () => {
  for (const t of ['Greda s prepustom', 'Krovna rešetka (2)', 'Novi nosač']) assert.equal(UI.ours(t), true, t);
  for (const t of ['Moj zadatak', 'Prosta greda 2', 'Prosta greda, kolokvij', '']) assert.equal(UI.ours(t), false, t);
});

test('oštećeno stanje se odbija', () => {
  const bad = (fn) => { const s = plain(UI.initial()); fn(s); return pro.valid('beams', s); };
  assert.equal(bad(() => {}), true);
  for (const fn of [(s) => { delete s.view; }, (s) => { s.view.w = 0; }, (s) => { s.grid = 0.3; }, (s) => { s.show = 7; }, (s) => { s.section.parts = []; }, (s) => { s.section.i = 9; }, (s) => { s.section.M = null; }, (s) => { s.members[0].b = 99; }, (s) => { s.nodes[0].x = '1'; }, (s) => { s.loads[0].d2 = 60; }]) assert.equal(bad(fn), false, String(fn));
  for (const v of [null, 1, {}, []]) assert.equal(pro.valid('beams', v), false);
});

test('pomak čvora čuva udio duljine za opterećenja na štapu', () => {
  const s = plain(UI.build(UI.EXAMPLES[1][1]()));
  s.nodes[1].x = 9;
  UI.rescale(s, [6]);
  assert.deepEqual([s.loads[0].d1, s.loads[0].d2, s.loads[1].d], [0, 9, 3]);
  assert.equal(N.valid(s), true);
});

test('čvor koji leži na štapu spaja se s njim i ne mijenja rezultat', () => {
  const s = plain(UI.build(UI.EXAMPLES[1][1]()));
  const before = N.solve(s);
  s.nodes.push({ x: 4, y: 0, s: 0, g: 0, h: false });
  UI.weld(s);
  assert.equal(s.members.length, 2);
  assert.equal(s.nodes.length, 3);
  const after = N.solve(s);
  assert.equal(after.ok, true);
  near(after.reactions[0].y, before.reactions[0].y);
  near(Math.max(...after.members.map((m) => N.extremes(m, 'M').max.v)), N.extremes(before.members[0], 'M').max.v);
});

test('brisanje čvora i štapa ostavlja ispravne indekse', () => {
  for (const [name, make] of UI.EXAMPLES) for (let i = 0; i < make().nodes.length; i++) {
    const s = plain(UI.build(make()));
    UI.dropNode(s, i);
    assert.equal(N.valid(s), true, name + ' čvor ' + i);
    const t = plain(UI.build(make()));
    if (i < t.members.length) { UI.dropMember(t, i); assert.equal(N.valid(t), true, name + ' štap ' + i); }
  }
});

test('gotovi presjeci: ploština i momenti tromosti prema izrazima bh³/12, πd⁴/64, bh³/36', () => {
  const sec = (k) => X.nosacipostupak.section(UI.SHAPES[k]());
  near(sec('Pravokutnik').Iy, 120 * 200 ** 3 / 12); near(sec('Pravokutnik').Iz, 200 * 120 ** 3 / 12);
  near(sec('Sandučasti').Iy, (120 * 200 ** 3 - 100 * 180 ** 3) / 12);
  near(sec('Krug').Iy, Math.PI * 100 ** 4 / 64); near(sec('Cijev').Iy, Math.PI * (114 ** 4 - 102 ** 4) / 64);
  near(sec('I presjek').Iy, (100 * 200 ** 3 - 94 * 180 ** 3) / 12); near(sec('Trokut').Iy, 120 * 150 ** 3 / 36);
  near(sec('T presjek').z, (30 * 160 * 80 + 150 * 30 * 175) / (30 * 160 + 150 * 30));
  assert.ok(Math.abs(sec('L presjek').Iyz) > 1, 'L presjek ima devijacijski moment');
  for (const k of Object.keys(UI.SHAPES)) assert.ok(sec(k), k);
});

test('CSV ima reakcije i štapove s decimalnim zarezom, a labilna konstrukcija ga nema', () => {
  const s = UI.build(UI.EXAMPLES[1][1]()), t = UI.csv(s);
  assert.ok(t.startsWith('\ufeffReakcija;Iznos;Jedinica\r\n'));
  assert.ok(t.includes('Ay;38;kN') && t.includes('By;34;kN') && t.includes('AB;0;38;-34;57,8;0;'), t);
  s.nodes[0].s = 0;
  assert.equal(UI.csv(s), null);
  assert.match(pro.get('beams').describe(s), /^Statika nosača\. /);
  assert.doesNotMatch(pro.get('beams').describe(s), /kN/);
});

test('crtež se iscrtava za svaki primjer, prikaz i neispravno stanje', () => {
  const said = [];
  const c = new Proxy({ measureText: (t) => ({ width: t.length * 7 }), fillText: (t, x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y), t); said.push(t); } }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  const text = (s) => { said.length = 0; D.paint(c, s); return said.join('\n'); };
  for (const [, make] of UI.EXAMPLES) for (let show = 0; show < 7; show++) assert.ok(text(UI.build(make(), show)).includes('Za učenje, nije dokaz nosivosti'));
  assert.ok(text(UI.build(UI.EXAMPLES[0][1](), 3)).includes('najveće |M| = 40,04 kNm'));
  const truss = UI.build(UI.EXAMPLES[7][1](), 5);
  assert.ok(/vlak/.test(text(truss)) && /tlak/.test(said.join()) && /nulti štap/.test(said.join()));
  const loose = UI.build(UI.EXAMPLES[1][1](), 3); loose.nodes[0].s = 3;
  assert.ok(text(loose).includes('Labilna konstrukcija'));
  assert.ok(!/57,8/.test(said.join()), 'labilna konstrukcija nema dijagrama');
  assert.ok(text(UI.build({ nodes: [], members: [], loads: [] })).includes('Prazna ploča'));
});

test('prijedlog studija prema kolegiju razlikuje statiku od elektrotehnike', () => {
  const src = readFileSync(join(root, 'src', 'js', 'hub.js'), 'utf8').match(/function suggest7[\s\S]*?\n}/)[0];
  const suggest = new Function('Versions', `${src}; return suggest7;`)(X.versions);
  for (const t of ['Otpornost materijala', 'Građevinska statika', 'Nauka o čvrstoći materijala', 'Rešetkasti nosači']) assert.equal(suggest(t), 'beams', t);
  for (const t of ['Elektrostatika', 'Otpornički krug']) assert.equal(suggest(t), 'circuit', t);
});
