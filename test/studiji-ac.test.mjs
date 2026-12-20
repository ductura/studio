// Studio Krug: AC ustaljeno stanje (P-061, preostalo): fazori prema ručno izračunatim vrijednostima.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = () => {
  const ctx = { module: { exports: {} }, registerStudio10() {}, Studiji: { exporter() {}, program() {} } };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'signals10.js'), 'utf8'), ctx);
  return ctx.module.exports;
};
const sig = load();
const p = (type, n, extra = {}) => ({ type, x: 100, y: 100, r: 0, n, ...extra });
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
// Izvor, pa elementi u nizu; zadnji vraća na minus izvora.
const series = (...parts) => ({
  parts, selected: 0,
  wires: parts.map((_, i) => [2 * i + 1, i === parts.length - 1 ? 0 : 2 * i + 2]),
});

test('RC niski propust na 1/(2πRC): -3 dB i -45°', () => {
  const R = 1000, C = 1e-7, fc = 1 / (2 * Math.PI * R * C);
  const s = series(p('V', 1), p('R', R), p('C', C));
  const r = sig.solveAC(s, fc).readings[2];
  near(20 * Math.log10(r.u), -3.0103, 1e-3, 'dB');
  near(r.phU, -45, 1e-6, 'faza');
  near(sig.solveAC(s, fc).readings[1].amp, 1 / (R * Math.SQRT2), 1e-9, 'struja');
  assert.ok(sig.solveAC(s, fc / 100).readings[2].u > 0.9999 * 0.99995);
  near(sig.solveAC(s, fc * 100).readings[2].phU, -90 + Math.atan(0.01) * 180 / Math.PI, 1e-6, 'visoko f');
});

test('serijski RLC: na rezonanciji struja V/R u fazi, napon na C je Q puta veći', () => {
  const R = 10, L = 1e-3, C = 1e-6, f0 = 1 / (2 * Math.PI * Math.sqrt(L * C)), Q = Math.sqrt(L / C) / R;
  const s = series(p('V', 2), p('R', R), p('H', L), p('C', C));
  const o = sig.solveAC(s, f0);
  near(o.readings[1].amp, 2 / R, 1e-9, '|I|');
  near(o.readings[1].phI, 0, 1e-6, 'faza struje');
  near(o.readings[1].u, 2, 1e-9, 'napon na R');
  near(o.readings[3].u, 2 * Q, 1e-9, 'napon na C');
  near(o.readings[3].phU, -90, 1e-6, 'faza napona na C');
  near(o.readings[2].u, 2 * Q, 1e-9, 'napon na L');
  // ispod rezonancije krug je kapacitivan: struja prethodi naponu
  assert.ok(sig.solveAC(s, f0 / 2).readings[1].phI > 0);
  assert.ok(sig.solveAC(s, f0 * 2).readings[1].phI < 0);
});

test('faza izvora pomiče sve fazore, strujni izvor paralelno s R i C', () => {
  const R = 1000, C = 1e-6, f = 200;
  // V1 napaja svoj otpornik; strujni izvor (pin 5 plus) tjera struju u čvor X = pinovi 5, 6, 8; R i C vode na masu
  const s = {
    parts: [p('V', 1), p('R', 50), p('A', 1e-3, { ph: 30 }), p('R', R), p('C', C)], selected: 0,
    wires: [[1, 2], [3, 0], [4, 0], [5, 6], [5, 8], [7, 0], [9, 0]],
  };
  const o = sig.solveAC(s, f), w = 2 * Math.PI * f;
  const g = [1 / R, w * C], d = g[0] ** 2 + g[1] ** 2, mag = 1e-3 / Math.sqrt(d);
  near(o.readings[3].u, mag, 1e-9, '|U|');
  near(o.readings[3].phU, 30 - Math.atan2(g[1], g[0]) * 180 / Math.PI, 1e-6, 'faza');
});

test('stari zapis bez ac: validDC prihvaća, netlist bez .ac; s ac ima .ac', () => {
  const s = series(p('V', 5), p('R', 100));
  assert.equal(sig.validDC(s), true);
  assert.equal(sig.validDC({ ...s, ac: { f: 1000 } }), true);
  assert.equal(sig.validDC({ ...s, ac: { f: 0 } }), false);
  assert.equal(sig.validDC({ ...s, ac: null }), false);
  assert.equal(sig.validDC({ ...s, parts: [s.parts[0], p('R', 100, { ph: 400 })] }), false);
  assert.ok(!sig.netlist(s).includes('.ac'));
  const text = sig.netlist({ ...s, ac: { f: 1000 }, parts: [p('V', 5, { ph: 45 }), s.parts[1]] });
  assert.match(text, /^V1 \S+ \S+ DC 5 AC 5 45$/m);
  assert.match(text, /^\.ac dec 20 1 1000000$/m);
  assert.equal(sig.solve(s).short, false);
  assert.equal(sig.solve({ ...s, ac: { f: 50 } }).current, sig.solve(s).current);
});

test('frekvencijski odziv: opada -20 dB po dekadi iznad granične, kratki spoj je fail', () => {
  const s = series(p('V', 1), p('R', 1000), p('C', 1e-7));
  const [lo, hi] = sig.sweepRange(1591.549);
  near(lo, 1.591549, 1e-6, 'lo');
  const data = sig.sweepAC(s, 2, 1e4, 1e5, 2), db = data.map(d => 20 * Math.log10(d.mag));
  near(db[0] - db[1], 20, 0.2, 'nagib');
  assert.equal(sig.sweepRange(1e9)[1], 1e9);
  assert.equal(sig.solveAC({ parts: [p('V', 1)], selected: 0, wires: [[0, 1]] }, 50).short, true);
  assert.equal(hi, 1591549);
});
