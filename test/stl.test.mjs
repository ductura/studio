// STL (src/js/stl.js): binarni izvoz u milimetrima i uvoz nepouzdanih datoteka. Obujmi su izračunati formulom tijela, a iste
// datoteke dodatno je pročitao trimesh 5.2.6 (zatvorenost, smjer ploha, obujam; docs/POBOLJSANJA.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X, ctx } = loadModules();
const S = X.stl, M = X.mesh, D = X.design, E = X.engineering10;
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} umjesto ${b}`);
const polygons = (m) => { const q = M.create({ kind: 'model', turn: 0, tilt: 0, wire: false, ...m }); return q.faces.map((f) => f.map((i) => q.vertices[i])); };
const shape = (g, a, b) => ({ g, tool: 'pen', w: g === 'room' ? 5.5 : 6, p: D.geometry(g, a, b, 1) });
// Čitač neovisan o Stl.read: trokuti s normalom i obujam po teoremu o divergenciji.
function parse(buffer) {
  const v = Buffer.from(buffer), n = v.readUInt32LE(80), t = [];
  assert.equal(v.length, 84 + 50 * n); assert.notEqual(v.toString('latin1', 0, 5), 'solid');
  for (let i = 0; i < n; i++) t.push(Array.from({ length: 4 }, (_, k) => [0, 1, 2].map((j) => v.readFloatLE(84 + 50 * i + 12 * k + 4 * j))));
  const det = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  return { t, volume: t.reduce((s, [, a, b, c]) => s + det(a, b, c) / 6, 0) };
}
// Ulaz iz vm konteksta aplikacije, kao u pregledniku (isti ArrayBuffer).
const read = (b) => { const u = vm.runInContext('n=>new Uint8Array(n)', ctx)(b.length); u.set(b); return S.read(u.buffer); };
const message = (b, re) => assert.throws(() => read(b), (e) => { assert.match(e.userMessage, re); return true; });
const box = () => Buffer.from(S.write(polygons(M.fromDrawing([shape('rect', [0, 0], [160, 80])], false))).buffer);
const ascii = (b) => 'solid kocka\n' + parse(b).t.map(([n, ...v]) => `facet normal ${n.join(' ')}\n outer loop\n${v.map((p) => '  vertex ' + p.map((x) => x.toExponential(6)).join(' ')).join('\n')}\n endloop\nendfacet`).join('\n') + '\nendsolid kocka\n';

test('izvoz crteža: zatvoreno tijelo, milimetri i vanjske normale bez obzira na smjer poteza', () => {
  for (const x of [160, -160]) {
    const r = S.write(polygons(M.fromDrawing([shape('rect', [0, 0], [x, 80])], false)));
    assert.equal(r.closed, true); assert.deepEqual([...r.size], [40, 20, 10]);
    near(parse(r.buffer).volume, 40 * 20 * 10);
  }
  const cylinder = S.write(polygons(M.fromDrawing([shape('circle', [0, 0], [40, 0])], false)));
  near(parse(cylinder.buffer).volume, 0.5 * 64 * 100 * Math.sin(2 * Math.PI / 64) * 10); // pravilni 64-kut, r = 10 mm, visina 10 mm
});

test('izvoz zidova u mjerilu 1 : 50 i svih ugrađenih modela', () => {
  const room = S.write(polygons(M.fromDrawing([shape('room', [0, 0], [320, 240])], true)), { scale: 50 });
  near(parse(room.buffer).volume, 68.75 * 14000 * 2700 / 50 ** 3); // debljina x opseg x visina
  assert.equal(room.closed, true);
  for (const m of [{ shape: 'gear', teeth: 14, size: 50, depth: 18 }, { shape: 'vase', size: 57, depth: 170 }, { shape: 'plate', depth: 7, bore: 30, side: 8 }]) assert.equal(S.write(polygons(m)).closed, true, m.shape);
  for (const cut of [false, true]) assert.equal(S.write(E.machine({ ...E.tech.initial(), cut }).map((f) => f[0])).closed, true);
  assert.equal(S.write(E.flat(E.arch.initial(), true).map((f) => f[0]), { scale: 100 }).open, 0);
});

test('udubljena ploha: L profil ima točan obujam, a otvoren model daje upozorenje', () => {
  const L = [[0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30]], at = (z) => L.map(([x, y]) => [x, y, z]);
  const sides = L.map((p, i) => { const q = L[(i + 1) % 6]; return [[...p, 0], [...q, 0], [...q, 5], [...p, 5]]; });
  const whole = S.write([at(0).reverse(), at(5), ...sides]);
  near(parse(whole.buffer).volume, (30 * 10 + 10 * 20) * 5); assert.equal(S.warning(whole), '');
  const open = S.write([at(5), ...sides]);
  assert.equal(open.open, 6); assert.match(S.warning(open), /nije zatvoren \(otvorenih bridova: 6\)/);
});

test('uvoz: binarni i tekstualni zapis daju istu mrežu, i kad binarna datoteka počinje s "solid"', () => {
  const b = box(), trick = Buffer.from(b); trick.write('solid facet', 0, 'latin1');
  for (const data of [b, trick, Buffer.from(ascii(b)), Buffer.from(ascii(b).replaceAll('\n', '\r\n').toUpperCase())]) {
    const r = read(data);
    assert.equal(r.mesh.vertices.length, 8); assert.equal(r.mesh.faces.length, 12); assert.equal(r.closed, true); assert.deepEqual([...r.size], [40, 20, 10]);
  }
  const less = Buffer.from(b.subarray(0, b.length - 50)); less.writeUInt32LE(11, 80);
  assert.equal(read(less).open, 3);
});

test('uvoz: oštećene i prevelike datoteke daju jasnu poruku', () => {
  const b = box(), text = ascii(b);
  message(Buffer.alloc(0), /prazna/); message(Buffer.alloc(40), /prekratka/); message(Buffer.alloc(84), /nijedan trokut/);
  message(b.subarray(0, b.length - 20), /zapisano je 12 trokuta, a podataka ima za 11/);
  const nan = Buffer.from(b); nan.writeFloatLE(NaN, 96); message(nan, /trokut 1 ima neispravnu koordinatu/);
  const flat = Buffer.alloc(134); flat.writeUInt32LE(1, 80); message(flat, /površinom/);
  message(Buffer.from(text.slice(0, text.length / 2 + 60)), /nije dovršen/); message(Buffer.from(text.slice(0, text.indexOf('endsolid'))), /endsolid/);
  message(Buffer.from(text.replace(/vertex \S+/, 'vertex nan')), /11 od 12/);
  const many = Buffer.alloc(84 + 50 * 32001); many.writeUInt32LE(32001, 80); message(many, /32\.001 trokuta, a granica je 32\.000/);
  assert.throws(() => S.read({ byteLength: 12e6 + 1 }), (e) => /najviše 12 MB/.test(e.userMessage));
});

test('uvoz: zlonamjeran tekst ne blokira čitač', () => {
  const start = Date.now();
  for (const t of ['solid x\n' + 'facet normal 0 0 1 outer loop vertex a b c '.repeat(250000), 'solid facet normal' + ' '.repeat(11e6) + 'x endfacet', 'solid facet normal 0 0 1 outer loop' + ' vertex 1 2 3'.repeat(800000) + ' endfacet endsolid']) message(Buffer.from(t), /oštećena/);
  assert.ok(Date.now() - start < 5000, 'trajalo ' + (Date.now() - start) + ' ms');
});

test('OBJ uvezenog modela: naopako okrenut se ispravlja, a upozorenja su ista kao za STL', () => {
  const vertices = [[0, 0, 0], [10, 0, 0], [10, 20, 0], [0, 20, 0], [0, 0, 30], [10, 0, 30], [10, 20, 30], [0, 20, 30]];
  const out = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const flip = (f) => [...f].reverse();
  const plain = (faces) => JSON.parse(JSON.stringify(faces));
  const inward = S.forObj({ vertices, faces: out.map(flip) });
  assert.deepEqual(plain(inward.mesh.faces), out);
  assert.equal(inward.warning, '');
  assert.deepEqual(plain(S.forObj({ vertices, faces: out }).mesh.faces), out);
  const mixed = out.map((f, i) => (i ? f : flip(f)));
  const one = S.forObj({ vertices, faces: mixed });
  assert.deepEqual(plain(one.mesh.faces), mixed, 'miješani smjer ostaje kakav je');
  assert.match(one.warning, /okrenut je prema unutra/);
  assert.match(S.forObj({ vertices, faces: out.slice(1) }).warning, /nije zatvoren \(otvorenih bridova: 4\)/);
});

test('uvezen model: tijela se okreću svako za sebe, šupljina ostaje, a nejasno se ne mijenja nego javlja', () => {
  const cube = (at, size, inward = false) => {
    const v = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((p) => p.map((x, j) => at[j] + x * size));
    const f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    return { v, f: inward ? f.map((q) => [...q].reverse()) : f };
  };
  const join = (...parts) => parts.reduce((m, p) => ({ vertices: [...m.vertices, ...p.v], faces: [...m.faces, ...p.f.map((q) => q.map((i) => i + m.vertices.length))] }), { vertices: [], faces: [] });
  // Obujam svakog tijela (po osam vrhova), iz ploha OBJ izvoza.
  const volumes = (mesh) => {
    const out = [];
    mesh.faces.forEach((face) => {
      const k = Math.floor(face[0] / 8), [a, ...rest] = face.map((i) => mesh.vertices[i]);
      for (let i = 0; i + 1 < rest.length; i++) { const b = rest[i], c = rest[i + 1]; out[k] = (out[k] || 0) + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
    });
    return out.map((x) => Math.round(x));
  };
  const run = (...parts) => { const r = S.forObj(join(...parts)); return [volumes(r.mesh), /ne može se pouzdano/.test(r.warning)]; };
  assert.deepEqual(run(cube([0, 0, 0], 10, true), cube([20, 0, 0], 4)), [[1000, 64], false]);
  assert.deepEqual(run(cube([0, 0, 0], 10, true), cube([20, 0, 0], 4, true)), [[1000, 64], false]);
  assert.deepEqual(run(cube([0, 0, 0], 10), cube([3, 3, 3], 4, true)), [[1000, -64], false], 'ispravna šupljina');
  assert.deepEqual(run(cube([0, 0, 0], 10, true), cube([3, 3, 3], 4)), [[1000, -64], false], 'cijeli šuplji model naopako');
  assert.deepEqual(run(cube([0, 0, 0], 10), cube([3, 3, 3], 4)), [[1000, 64], true], 'tijelo u tijelu istog smjera: ostaje');
  assert.deepEqual(run(cube([0, 0, 0], 10, true), cube([3, 3, 3], 4, true)), [[1000, -64], false], 'naopak vanjski uz već ispravnu šupljinu');
  assert.deepEqual(run(cube([0, 0, 0], 10), cube([3, 3, 3], 4, true), cube([4, 4, 4], 1)), [[1000, -64, 1], false]);
  // STL: isto pravilo.
  const stl = join(cube([0, 0, 0], 10, true), cube([20, 0, 0], 4));
  const written = S.write(stl.faces.map((f) => f.map((i) => stl.vertices[i])), { whole: true });
  near(parse(written.buffer).volume, 1064);
});
