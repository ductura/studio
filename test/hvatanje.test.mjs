// P-058: hvatanje na krajeve, kutove pravokutnika, središta kružnica i sjecišta pravaca (čista geometrija iz profiles.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'src', 'js', 'profiles.js'), 'utf8');
// Izvlači samo čisti blok Hvatanje: ostatak datoteke traži preglednik.
const a = src.indexOf('const Hvatanje=');
const b = src.indexOf('// end of Hvatanje');
assert.ok(a > 0 && b > a, 'blok Hvatanje postoji');
const ctx = { module: { exports: {} } };
vm.runInNewContext(src.slice(a, b) + 'module.exports=Hvatanje;', ctx);
const H = ctx.module.exports;
const plain = (x) => JSON.parse(JSON.stringify(x));
const P = (x, y) => [x, y, 0, 1];
const line = (g, a, b) => ({ tool: 'pen', g, p: [P(...a), P(...b)] });
const rect = (x, y, u, v) => ({ tool: 'pen', g: 'rect', p: [P(x, y), P(u, y), P(u, v), P(x, v), P(x, y)] });
// Kružnica kao u Design.geometry: središte (cx,cy), polumjer r, 129 točaka od kuta 0.
const circle = (cx, cy, r) => ({ tool: 'pen', g: 'circle', p: Array.from({ length: 129 }, (_, i) => P(cx + r * Math.cos(Math.PI * i / 64), cy + r * Math.sin(Math.PI * i / 64))) });

test('krajnje točke pravca i mjere', () => {
  assert.deepEqual(plain(H.keyPoints(line('line', [0, 0], [40, 20]))).map(({ x, y }) => [x, y]), [[0, 0], [40, 20]]);
  assert.equal(H.keyPoints(line('measure', [5, 5], [9, 9])).length, 2);
});

test('kutovi pravokutnika: četiri, bez ponovljene zadnje točke', () => {
  const k = plain(H.keyPoints(rect(0, 0, 60, 40))).map(({ x, y }) => [x, y]);
  assert.deepEqual(k, [[0, 0], [60, 0], [60, 40], [0, 40]]);
});

test('kružnica: središte i četiri točke na obodu', () => {
  const k = plain(H.keyPoints(circle(100, 50, 30)));
  const c = k.find((q) => q.kind === 'centre');
  assert.ok(Math.hypot(c.x - 100, c.y - 50) < 1e-9);
  assert.equal(k.length, 5);
  assert.ok(k.filter((q) => q.kind === 'end').every((q) => Math.abs(Math.hypot(q.x - 100, q.y - 50) - 30) < 1e-9));
});

test('slobodna crta, gumica i nevaljani zapisi nemaju točaka', () => {
  assert.deepEqual(plain(H.keyPoints({ tool: 'pen', p: [P(0, 0), P(5, 5)] })), []);
  assert.deepEqual(plain(H.keyPoints({ tool: 'eraser', g: 'line', p: [P(0, 0), P(5, 5)] })), []);
  assert.deepEqual(plain(H.keyPoints({ tool: 'pen', g: 'line', p: [P(0, 0), [NaN, 1]] })), []);
  assert.deepEqual(plain(H.keyPoints({ tool: 'pen', g: 'circle', p: [P(0, 0)] })), []);
  assert.deepEqual(plain(H.segments({ tool: 'pen', g: 'circle', p: [] })), []);
});

test('sjecište dviju dužina: križanje, paralele, razdvojene i dodir produžetka', () => {
  assert.deepEqual([...H.intersect([0, 0], [10, 10], [0, 10], [10, 0])], [5, 5]);
  assert.equal(H.intersect([0, 0], [10, 0], [0, 5], [10, 5]), null, 'paralelne');
  assert.equal(H.intersect([0, 0], [4, 4], [0, 10], [10, 0]), null, 'sjecište izvan prve dužine');
  assert.equal(H.intersect([0, 0], [10, 10], [20, 0], [30, 10]), null);
  assert.equal(H.intersect([0, 0], [10, 0], [20, 0], [30, 0]), null, 'kolinearne');
});

test('kandidati: krajevi i sjecišta pravaca i stranica pravokutnika', () => {
  const strokes = [line('line', [0, 0], [100, 100]), line('line', [0, 100], [100, 0]), rect(40, 0, 80, 20)];
  const c = plain(H.candidates(strokes));
  const cross = c.filter((q) => q.kind === 'cross').map(({ x, y }) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  assert.ok(cross.some(([x, y]) => x === 50 && y === 50), 'sjecište dviju dijagonala');
  // pravac y=100-x siječe donju stranicu pravokutnika (y=20) u x=80, a dijagonala y=x u (20,20) leži izvan x 40..80
  assert.ok(cross.some(([x, y]) => x === 80 && y === 20));
  assert.ok(!cross.some(([x, y]) => x === 20 && y === 20));
  assert.equal(c.filter((q) => q.kind !== 'cross').length, 2 + 2 + 4);
});

test('najbliža točka unutar polumjera; izvan polumjera nema pogotka', () => {
  const pts = [{ x: 0, y: 0, kind: 'end' }, { x: 10, y: 0, kind: 'end' }];
  assert.equal(H.nearest(pts, 6, 0, 5).x, 10, 'bliža od dviju');
  assert.equal(H.nearest(pts, 5, 9, 5), null);
  assert.equal(H.nearest(pts, 3, 4, 5).x, 0, 'granica polumjera se ubraja');
  assert.equal(H.nearest([], 0, 0, 5), null);
});

test('polumjer: prst veći od olovke, olovka veća od miša', () => {
  assert.ok(H.radius('touch') > H.radius('pen') && H.radius('pen') > H.radius('mouse'));
  assert.equal(H.radius('mouse'), 10);
});

test('ograničenje broja dužina: samo prvih limit dužina se međusobno presijeca', () => {
  const x = (i) => line('line', [0, i], [100, 100 - i]);
  const many = [x(0), x(10), x(20), x(30)];
  assert.equal(H.candidates(many).filter((q) => q.kind === 'cross').length, 6);
  assert.equal(H.candidates(many, 2).filter((q) => q.kind === 'cross').length, 1);
});
