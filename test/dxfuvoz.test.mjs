// Uvoz DXF-a (src/js/dxfuvoz.js). Datoteku test/fixtures/uvoz-ezdxf.dxf napisao je ezdxf 1.4.5 (r12writer), a ne Studio;
// očekivane koordinate su mjere zadane tom programu, preračunate na mrežu (4 jedinice = 1 mm, os Y prema dolje).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X, ctx } = loadModules();
const U = X.dxfuvoz, N = X.dxf, D = X.design;
const read = (data) => { const b = Buffer.from(data), u = vm.runInContext('n=>new Uint8Array(n)', ctx)(b.length); u.set(b); return U.read(u.buffer); };
const file = (entities, header = '') => `0\nSECTION\n2\nHEADER\n${header}0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities.map((e) => e.join('\n')).join('\n')}\n0\nENDSEC\n0\nEOF\n`;
const message = (data, re) => assert.throws(() => read(data), (e) => { assert.match(e.userMessage || String(e), re); return true; });
const near = (a, b, eps = 1e-3) => { assert.equal(a.length, b.length); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < eps, `${a} umjesto ${b}`)); };
const xy = (p) => [p[0], p[1]];
// Položaj u mm, os Y prema gore, neovisno o tome kamo je nacrt smješten na papiru.
const mm = (s, first, k = 4) => s.p.map((p) => [(p[0] - first[0]) / k, (first[1] - p[1]) / k]);

test('datoteka iz ezdxf-a: crta, kružnica, luk, pravokutnik i natpis u točnoj veličini, ostalo prebrojeno', () => {
  const r = read(readFileSync(fileURLToPath(new URL('./fixtures/uvoz-ezdxf.dxf', import.meta.url)))), s = U.strokes(r, 'tech', 1000);
  X.ink.validate({ name: '', strokes: s });
  assert.equal(r.mode, 'tech'); assert.deepEqual(JSON.parse(JSON.stringify(r.skipped)), [['SOLID', 1], ['POINT', 1]]);
  const line = s.find((q) => q.g === 'line'), o = line.p[0];
  near(mm(line, o)[1], [120, 0]);
  const circle = s.find((q) => q.g === 'circle'), c = mm(circle, o);
  near([(c[0][0] + c[64][0]) / 2, (c[0][1] + c[64][1]) / 2, Math.hypot(c[0][0] - c[64][0], c[0][1] - c[64][1])], [60, 30, 25]);
  assert.equal(D.details(circle), 'Ø 25 mm');
  assert.equal(D.details(s.find((q) => q.g === 'rect')), '80 × 50 mm');
  const arc = mm(s.find((q) => !q.g), o);
  near(arc[0], [40 * Math.cos(Math.PI / 6), 20]); near(arc.at(-1), [-20, 40 * Math.sin(Math.PI * 2 / 3)]);
  for (const p of arc) near([Math.hypot(...p)], [40]);
  const text = s.filter((q) => !q.g).slice(1).flatMap((q) => mm(q, o));
  near([Math.min(...text.map((p) => p[0])), Math.min(...text.map((p) => p[1])), Math.max(...text.map((p) => p[1]))], [5, -10, -5]); // visina slova 5 mm na osnovnoj crti y = -10
  assert.ok(s.every((q) => q.input === 'import'), 'uvoz se ne prikazuje kao crtanje');
});

test('vlastiti izvoz vraća iste likove i položaje', () => {
  const shape = (g, a, b, units, w = 2) => ({ g, units, tool: 'pen', c: 0, w, at: 1, p: D.geometry(g, a, b, 60) });
  const tech = [shape('line', [-160, 40], [160, 40], 'tech'), shape('rect', [-160, -80], [160, 80], 'tech'), shape('circle', [20, 0], [60, 0], 'tech'), shape('axis', [-200, 0], [200, 0], 'tech'), shape('measure', [-160, 100], [160, 100], 'tech')];
  const arch = [shape('room', [-160, -120], [160, 120], 'arch', 5.5), shape('wall', [0, -120], [0, 120], 'arch', 6), shape('measure', [-160, 160], [160, 160], 'arch')];
  for (const [mode, list] of [['tech', tech], ['arch', arch]]) {
    const back = U.strokes(read(N.write(list, mode, 50).text), mode);
    assert.deepEqual([...back.map((s) => s.g)], list.map((s) => s.g));
    const dx = back[0].p[0][0] - list[0].p[0][0], dy = back[0].p[0][1] - list[0].p[0][1];
    back.forEach((s, i) => { near([s.p[0][0] - dx, s.p[0][1] - dy], xy(list[i].p[0])); near([s.p.at(-1)[0] - dx, s.p.at(-1)[1] - dy], xy(list[i].p.at(-1))); assert.equal(D.details(s), D.details(list[i])); });
  }
});

test('jedinica iz zaglavlja, izbočena polilinija, linearna kota i kodna stranica', () => {
  const r = read(file([['0', 'LINE', '10', '0', '20', '0', '11', '5', '21', '0'], ['0', 'LWPOLYLINE', '90', '2', '70', '0', '10', '0', '20', '0', '42', '1', '10', '0', '20', '2']], '9\n$INSUNITS\n70\n6\n'));
  assert.equal(r.unit, 'metri'); assert.equal(r.mode, 'arch'); assert.equal(D.details(U.strokes(r, 'arch')[0]), '5 m  ·  0°');
  const half = r.shapes[1].p.map((p) => [...p]);
  near(half[half.length / 2 - .5], [1000, 1000]); // tangens četvrtine kuta 1 = polukružnica; s točke (0,0) na (0,2) prolazi desno
  const dim = read(file([['0', 'DIMENSION', '70', '32', '50', '0', '10', '30', '20', '20', '13', '0', '23', '0', '14', '30', '24', '7']])).shapes[0];
  near([...dim.a, ...dim.b], [0, 20, 30, 20]);
  const old = Buffer.concat([Buffer.from('0\nSECTION\n2\nHEADER\n9\n$DWGCODEPAGE\n3\nANSI_1250\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nTEXT\n10\n0\n20\n0\n40\n3\n1\n'), Buffer.from([0x9a, 0xe8]), Buffer.from('\\U+017E%%c\n0\nENDSEC\n0\nEOF\n')]); // š i č u windows-1250
  const t = read(old); assert.equal(t.missing, 0);
  assert.equal(t.shapes.length, U.letters('ščžØ').lines.length);
});

test('oštećene, prevelike i strane datoteke daju jasnu poruku', () => {
  const line = ['0', 'LINE', '10', '0', '20', '0', '11', '5', '21', '0'];
  message('', /prazna/); message('AutoCAD Binary DXF\r\n\x1a\0', /binarni DXF/); message('bilo što', /nije DXF/);
  message(file([line]).replace('0\nEOF\n', ''), /nepotpuna/); message(file([line]).replace('11\n5', '11\nabc'), /neispravan broj u entitetu LINE/);
  message(file([line]).replace('11\n5\n', ''), /nedostaje mjera/); message(file([line]).replace('11\n5', 'x1\n5'), /neispravan zapis u retku/);
  message(file([['0', 'SPLINE', '70', '8']]), /nađeno: SPLINE/); message(file([['0', 'LWPOLYLINE', '10', '1', '10', '2', '20', '3']]), /točka polilinije/);
  message(file(Array.from({ length: 6001 }, () => line)), /granica je 6\.000/);
  message(file([['0', 'LWPOLYLINE', ...Array(6001).fill(['10', '1', '20', '2']).flat()]]), /previše elemenata/);
  assert.match(U.report(read(file([['0', 'TEXT', '10', '0', '20', '0', '40', '1', '1', 'W'.repeat(501)]])))[1], /kraj natpisa duljeg od 500 znakova 1/);
  message(file([line.with(7, '9e8')]), /širi od 4 km/);
  assert.equal(read(file([line, ['0', 'CIRCLE', '67', '1', '10', '0', '20', '0', '40', '1'], ['0', 'CIRCLE', '230', '-1', '10', '0', '20', '0', '40', '1']])).skipped.length, 2);
});
