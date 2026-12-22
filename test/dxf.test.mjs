// Izvoz crteža u DXF (src/js/dxf.js). Očekivane mjere su izračunate ručno iz pravila mreže: tehničko crtanje 4 jedinice = 1 mm,
// arhitektura 80 jedinica = 1 m; os Y u DXF-u ide prema gore. Isti sadržaj dodatno su otvorili ezdxf 1.4.5 i LibreCAD 2.2 (docs/POBOLJSANJA.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const D = X.design, N = X.dxf;
const shape = (g, a, b, units = 'tech', extra = {}) => ({ g, units, tool: 'pen', c: 0, w: 2, at: 1, p: D.geometry(g, a, b, 300), ...extra });
const free = (points, extra = {}) => ({ tool: 'pen', c: 2, w: 3, at: 1, p: points.map(([x, y], i) => [x, y, i * 10, 1]), ...extra });

// Čitač parova (kod, vrijednost), neovisan o pisaču: sekcije, entiteti i tablice.
function parse(text) {
  const rows = text.split('\r\n');
  assert.equal(rows.pop(), '', 'datoteka završava prijelomom retka');
  assert.equal(rows.length % 2, 0, 'parovi kod i vrijednost');
  const pairs = [];
  for (let i = 0; i < rows.length; i += 2) { assert.match(rows[i], /^\d+$/); pairs.push([+rows[i], rows[i + 1]]); }
  const items = []; let section = '';
  for (let i = 0; i < pairs.length; i++) {
    const [code, value] = pairs[i];
    if (code === 0) { if (value === 'SECTION') section = pairs[i + 1][1]; items.push({ type: value, section, tags: [] }); } else items.at(-1).tags.push([code, value]);
  }
  for (const e of items) { e.get = (c) => e.tags.find((t) => t[0] === c)?.[1]; e.all = (c) => e.tags.filter((t) => t[0] === c).map((t) => t[1]); e.num = (c) => Number(e.get(c)); }
  return { pairs, items, of: (type, s = 'ENTITIES') => items.filter((e) => e.section === s && e.type === type) };
}
const points = (e) => e.all(10).map((x, i) => [Number(x), Number(e.all(20)[i])]);

test('tehnički crtež: pravi entiteti, sloj i stvarni milimetri', () => {
  const d = parse(N.write([shape('line', [-160, 40], [160, 40]), shape('rect', [-160, -80], [160, 80]), shape('circle', [20, 0], [60, 0]), shape('axis', [-200, 0], [200, 0])], 'tech').text);
  const [line, axis] = d.of('LINE');
  assert.deepEqual([10, 20, 11, 21].map(line.num), [-40, -10, 40, -10]);
  assert.equal(line.get(8), 'KONTURE'); assert.equal(axis.get(8), 'OSI');
  const [rect] = d.of('LWPOLYLINE');
  assert.deepEqual(points(rect), [[-40, 20], [40, 20], [40, -20], [-40, -20]]);
  assert.equal(rect.num(70), 1, 'zatvorena polilinija'); assert.equal(rect.num(90), 4);
  const [circle] = d.of('CIRCLE');
  assert.deepEqual([10, 20, 40].map(circle.num), [5, 0, 10]);
  assert.equal(d.pairs[d.pairs.findIndex((p) => p[1] === '$INSUNITS') + 1][1], '4', 'jedinica je milimetar');
});

test('kota je pravi DIMENSION s blokom, izmjerenom duljinom i natpisom kao na platnu', () => {
  const s = [shape('measure', [0, 0], [-120, -90]), shape('measure', [0, 100], [0, 233])];
  const d = parse(N.write(s, 'tech').text), dims = d.of('DIMENSION');
  assert.deepEqual(dims.map((e) => e.num(42)), [37.5, 33.25]);
  assert.deepEqual([13, 23, 14, 24].map(dims[0].num), [0, 0, -30, 22.5]);
  const blocks = d.of('BLOCK', 'BLOCKS').map((b) => b.get(2));
  for (const e of dims) assert.ok(blocks.includes(e.get(2)), 'blok kote postoji');
  const labels = d.of('TEXT', 'BLOCKS').map((t) => t.get(1));
  assert.deepEqual(labels, s.map((x) => D.details(x)));
  assert.deepEqual(labels, ['37,5 mm', '33,25 mm']);
  for (const t of d.of('TEXT', 'BLOCKS')) assert.ok(Math.abs(t.num(50)) <= 90, 'natpis se čita s lijeva ili odozdo');
});

test('arhitektura: stvarna veličina, debljina zida, vrata kao krilo i luk, natpisi prate mjerilo', () => {
  const s = [shape('wall', [0, 0], [280, 0], 'arch', { w: 6 }), shape('room', [0, 0], [320, 240], 'arch', { w: 5.5 }), shape('door', [80, 240], [152, 240], 'arch'), shape('measure', [0, 280], [320, 280], 'arch')];
  const d = parse(N.write(s, 'arch', 100).text);
  const [wall, room] = d.of('LWPOLYLINE');
  assert.deepEqual(points(wall), [[0, 0], [3500, 0]]); assert.equal(wall.num(43), 75); assert.equal(wall.get(8), 'ZIDOVI');
  assert.deepEqual(points(room), [[0, 0], [4000, 0], [4000, -3000], [0, -3000]]); assert.equal(room.num(70), 1);
  const area = d.of('TEXT')[0];
  assert.equal(area.get(1), '12 m²'); assert.equal(area.num(40), 350, '3,5 mm na papiru u mjerilu 1 : 100'); assert.deepEqual([area.num(11), area.num(21)], [2000, -1500]);
  const [leaf] = d.of('LINE'), [arc] = d.of('ARC');
  assert.deepEqual([10, 20, 11, 21].map(leaf.num), [1000, -3000, 1900, -3000]);
  assert.deepEqual([10, 20, 40, 50, 51].map(arc.num), [1000, -3000, 900, 270, 0]);
  assert.equal(d.of('DIMENSION')[0].num(42), 4000); assert.equal(d.of('TEXT', 'BLOCKS')[0].get(1), '4 m');
  assert.equal(parse(N.write(s, 'arch', 50).text).of('TEXT')[0].num(40), 175, 'mjerilo mijenja natpis, ne nacrt');
});

test('rukopis: sve točke kao polilinija, točkica kao kružnica, medij se preskače', () => {
  const d = parse(N.write([free([[0, 0], [10, 5], [10, 5], [20, -7]]), free([[40, 40]]), { ...free([[0, 0], [9, 9]]), media: { kind: 'model' } }], 'tech').text);
  assert.equal(d.of('LWPOLYLINE').length, 1);
  assert.deepEqual(points(d.of('LWPOLYLINE')[0]), [[0, 0], [2.5, -1.25], [5, 1.75]]);
  assert.equal(d.of('LWPOLYLINE')[0].get(8), 'RUKOPIS'); assert.equal(d.of('CIRCLE').length, 1);
});

test('naslov čuva hrvatska slova i ne može unijeti DXF kod', () => {
  const read = (name) => parse(N.write([shape('line', [0, 0], [4, 0])], 'tech', 50, name).text).of('TEXT')[0].get(1);
  assert.equal(read('Čahura šipke, đak ŽĆ'), 'Čahura šipke, đak ŽĆ · mm');
  assert.equal(read('a\r\n0\r\nEOF'), 'a 0 EOF · mm');
  assert.equal(read('%%c \\U+0041 ^J'), '% %c /U+0041 ^ J · mm');
});

test('oznake su jedinstvene, vlasnici postoje, brisane crte i nepotpun lik ne lažu', () => {
  const strokes = [shape('measure', [0, 0], [40, 0]), shape('circle', [0, 0], [40, 0]), free([[0, 0], [5, 5]])];
  const d = parse(N.write(strokes, 'tech', 50, 'Ime').text);
  const ids = d.items.flatMap((e) => e.section === 'HEADER' ? [] : [e.type === 'DIMSTYLE' ? e.get(105) : e.get(5)]).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of d.items) if (e.get(330) && e.get(330) !== '0') assert.ok(ids.includes(e.get(330)), 'vlasnik ' + e.get(330));
  const layers = d.of('LAYER', 'TABLES').map((l) => l.get(2));
  for (const e of d.items) if (['ENTITIES', 'BLOCKS'].includes(e.section) && e.get(8)) assert.ok(layers.includes(e.get(8)));
  assert.throws(() => N.write([{ ...free([[0, 0], [1, 1]]), tool: 'eraser' }], 'tech'), /eraser/);
  const half = shape('circle', [0, 0], [40, 0]); half.p = half.p.slice(0, 40);
  assert.equal(parse(N.write([half], 'tech').text).of('CIRCLE').length, 0, 'pola kružnice nije kružnica');
});
