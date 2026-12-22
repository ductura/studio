// Studio Krug: prijelazna pojava (P-061) prema zatvorenim izrazima, zeru početnih uvjeta i DC rješenju.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { module: { exports: {} }, registerStudio10() {}, Studiji: { exporter() {}, program() {} } };
vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'signals10.js'), 'utf8'), ctx);
const sig = ctx.module.exports;
const p = (type, n, extra = {}) => ({ type, x: 100, y: 100, r: 0, n, ...extra });
const series = (...parts) => ({
  parts, selected: 0,
  wires: parts.map((_, i) => [2 * i + 1, i === parts.length - 1 ? 0 : 2 * i + 2]),
});
// Najveće odstupanje od f(t) preko koraka t > 0 (uzorak u t = 0 je početno stanje; struja otpora i napon zavojnice
// na skoku izvora imaju prekid), u jedinicama `scale`.
const maxErr = (r, series_, f, scale) => Math.max(...r.t.slice(1).map((t, k) => Math.abs(series_[k + 1] - f(t)) / scale));

test('RC punjenje: u_C = V(1 - e^(-t/RC)), struja V/R e^(-t/RC), tolerancija 0,2 % od V', () => {
  const V = 5, R = 1000, C = 1e-6, tau = R * C, s = series(p('V', V), p('R', R), p('C', C));
  const r = sig.solveTransient(s, { tEnd: 5 * tau, steps: 500 });
  assert.equal(r.error, null);
  assert.ok(maxErr(r, r.readings[2].u, t => V * (1 - Math.exp(-t / tau)), V) < 2e-3);
  assert.ok(maxErr(r, r.readings[1].i, t => V / R * Math.exp(-t / tau), V / R) < 2e-3);
  assert.equal(r.readings[2].u[0], 0);
});

test('RL porast struje: i = V/R (1 - e^(-tR/L)), napon na zavojnici V e^(-tR/L)', () => {
  const V = 6, R = 50, L = 0.02, tau = L / R, s = series(p('V', V), p('R', R), p('H', L));
  const r = sig.solveTransient(s, { tEnd: 6 * tau, steps: 600 });
  assert.ok(maxErr(r, r.readings[2].i, t => V / R * (1 - Math.exp(-t / tau)), V / R) < 2e-3);
  assert.ok(maxErr(r, r.readings[2].u, t => V * Math.exp(-t / tau), V) < 2e-3);
  assert.ok(Math.abs(r.readings[0].i[600] - V / R) < 5e-3 * V / R, 'struja izvora');
});

test('serijski RLC: podkriticno prigusenje, napon na C prema zatvorenom izrazu (tolerancija 0,5 % od V)', () => {
  const V = 1, R = 20, L = 1e-3, C = 1e-6, a = R / (2 * L), w0 = 1 / Math.sqrt(L * C), wd = Math.sqrt(w0 * w0 - a * a);
  assert.ok(a < w0);
  const s = series(p('V', V), p('R', R), p('H', L), p('C', C));
  const r = sig.solveTransient(s, { tEnd: 5e-4, steps: 1000 });
  const f = t => V * (1 - Math.exp(-a * t) * (Math.cos(wd * t) + a / wd * Math.sin(wd * t)));
  assert.ok(maxErr(r, r.readings[3].u, f, V) < 5e-3);
  assert.ok(Math.max(...r.readings[3].u) > 1.3 * V, 'preskok (oko 35 %)');
});

test('serijski RLC: nadkriticno prigusenje, napon na C prema zatvorenom izrazu', () => {
  const V = 3, R = 200, L = 1e-3, C = 1e-6, a = R / (2 * L), w0 = 1 / Math.sqrt(L * C), d = Math.sqrt(a * a - w0 * w0);
  assert.ok(a > w0);
  const s = series(p('V', V), p('R', R), p('H', L), p('C', C));
  const r = sig.solveTransient(s, { tEnd: 3e-3, steps: 1500 });
  const s1 = -a + d, s2 = -a - d;
  const f = t => V * (1 - (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s2 - s1));
  assert.ok(maxErr(r, r.readings[3].u, f, V) < 5e-3);
  assert.ok(Math.max(...r.readings[3].u) <= V * 1.001, 'bez preskoka');
});

test('zavrsna vrijednost stabilnog kruga jednaka je DC rjesenju (dva izvora, strujni izvor, C, H)', () => {
  const s = {
    parts: [p('V', 9), p('R', 100), p('C', 1e-6), p('A', 0.02), p('R', 470), p('H', 1e-3), p('R', 220)],
    // V+ - R1 - (C || A) - R2 - H - R3 - V-; A tjera struju iz plus priključka u čvor
    wires: [[1, 2], [3, 4], [3, 6], [5, 7], [7, 9], [9, 10], [11, 0], [4, 5], [3, 12], [6, 13], [8, 13]],
    selected: 0,
  };
  const dcr = sig.solve(s), r = sig.solveTransient(s, { tEnd: 0.05, steps: 2000 });
  assert.equal(r.error, null);
  s.parts.forEach((o, i) => {
    const last = r.readings[i], k = last.u.length - 1;
    if (dcr.readings[i].u !== null) assert.ok(Math.abs(Math.abs(last.u[k]) - dcr.readings[i].u) < 1e-3 * (1 + dcr.readings[i].u), 'napon ' + i);
    if (o.type === 'R') assert.ok(Math.abs(Math.abs(last.i[k]) - dcr.readings[i].amp) < 1e-4, 'struja ' + i);
  });
});

test('singularni krugovi i nedopusteni parametri daju poruku, a ne izuzetak', () => {
  const twin = { parts: [p('V', 5), p('V', 3), p('R', 10)], wires: [[1, 3], [0, 2], [1, 4], [5, 0]], selected: 0 };
  assert.match(sig.solveTransient(twin, { tEnd: 1e-3 }).error, /jedinstveno/);
  const ramp = sig.solveTransient(series(p('V', 5), p('H', 1e-3)), { tEnd: 1e-3, steps: 100 });
  assert.ok(Math.abs(ramp.readings[1].i[100] - 5) < 1e-9, 'zavojnica izravno na izvoru: struja raste kao V t / L');
  const short = { parts: [p('V', 5), p('R', 10)], wires: [[0, 1]], selected: 0 };
  assert.match(sig.solveTransient(short, {}).error, /Kratki/);
  const ok = series(p('V', 5), p('R', 10));
  assert.ok(sig.solveTransient(ok, { tEnd: 0 }).error);
  assert.ok(sig.solveTransient(ok, { tEnd: 1, steps: 1e6 }).error);
  assert.equal(sig.solveTransient(ok, { tEnd: 1, steps: 2000 }).t.length, 2001);
});

test('zapis: tran je izboran, validacija i SPICE .tran; stari zapisi bez promjene', () => {
  const s = series(p('V', 5), p('R', 100), p('C', 1e-6));
  assert.ok(sig.validDC(s));
  const before = sig.netlist(s);
  assert.ok(!before.includes('.tran'));
  s.tran = { t: 0.01 };
  assert.ok(sig.validDC(s));
  assert.match(sig.netlist(s), /\.tran 0\.00005 0\.01 UIC\n\.end\n$/);
  assert.equal(sig.netlist(s).replace(/\.tran.*\n/, ''), before);
  for (const bad of [{ t: 0 }, { t: 1000 }, { t: 'a' }, null]) assert.ok(!sig.validDC({ ...s, tran: bad }));
});

test('vrh se ne gubi ni kad je trajanje mnogo dulje od pojave, a predugo i prekratko trajanje se javlja', () => {
  const rlc = series(p('V', 10), p('R', 1), p('H', 1e-3), p('C', 1e-6)), z = 0.5 * Math.sqrt(1e-6 / 1e-3), top = 10 * (1 + Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)));
  for (const tEnd of [1e-2, 1, 100]) assert.ok(Math.abs(sig.solveTransient(rlc, { tEnd }).readings[3].peak.uMax - top) < 0.05, 'vrh uz trajanje ' + tEnd);
  assert.match(sig.solveTransient(rlc, { tEnd: 1 }).notes.join(' '), /gotovo završena/);
  const rc = series(p('V', 10), p('R', 1000), p('C', 1e-6));
  assert.match(sig.solveTransient(rc, { tEnd: 1e-3 }).notes.join(' '), /još nije završila.*5,1 ms/);
  assert.equal(sig.solveTransient(rc, { tEnd: 1e-2 }).notes.length, 0);
});

test('kondenzator u RC krugu nikad ne prelazi izvor, ni u krutom krugu', () => {
  for (const [R, C, tEnd] of [[100, 1e-8, 0.01], [3, 7.92e-5, 0.541], [1, 1e-9, 100]]) {
    const c = sig.solveTransient(series(p('V', 10), p('R', R), p('C', C)), { tEnd }).readings[2];
    assert.ok(c.peak.uMax <= 10 + 1e-9 && c.peak.uMax > 9.999 && Math.max(...c.u) <= 10 + 1e-9, `${R} ${C} ${tEnd}: ${c.peak.uMax}`);
  }
});

test('titranje bez otpora ne guši se ni nakon mnogo perioda, a kondenzatori u nizu dijele napon', () => {
  const lc = sig.solveTransient(series(p('V', 10), p('H', 1e-3), p('C', 1e-6)), { tEnd: 100 }).readings[2];
  assert.ok(Math.abs(lc.peak.uMax - 20) < 0.01 && Math.max(...lc.uHi.slice(-20)) > 19.9, 'vrhovi i na kraju');
  const div = sig.solveTransient(series(p('V', 12), p('R', 100), p('C', 1e-6), p('C', 2e-6)), { tEnd: 0.01 }).readings;
  assert.ok(Math.abs(Math.abs(div[2].u.at(-1)) - 8) < 1e-6 && Math.abs(Math.abs(div[3].u.at(-1)) - 4) < 1e-6);
});

// Pregled #180: otvorena sklopka uz zavojnicu, brzi titraj na dugom grafu, savjet o trajanju i struje ovisnih kondenzatora.
const par = (first, ...branch) => ({ // izvor, pa sve grane paralelno njemu
  parts: [first, ...branch], selected: 0,
  wires: branch.flatMap((_, i) => [[1, 2 * i + 2], [0, 2 * i + 3]]),
});

test('otvorena sklopka u nizu sa zavojnicom: sve je nula i konačno', () => {
  for (const [L, R1, R2, tEnd] of [[0.01, 10, 22, 1e-6], [1000, 1, 1e6, 100], [1e-9, 1e6, 1, 1e-6], [1, 100, 100, 1]]) {
    const r = sig.solveTransient(series(p('V', 9), p('R', R1), p('H', L), p('R', R2), p('S', 0)), { tEnd });
    assert.equal(r.error, null);
    r.readings.forEach((o, i) => {
      assert.ok([...o.u, ...o.uLo, ...o.uHi].every(Number.isFinite), 'napon ' + i);
      if (i < 4) assert.ok(o.i.every((x) => Math.abs(x) < 1e-12) && Math.abs(o.peak.iMax) < 1e-12, 'struja ' + i);
    });
    assert.ok(Math.abs(r.readings[4].u.at(-1) ** 2 - 81) < 1e-6, 'sav napon je na sklopki');
  }
});

test('brzi titraj na dugom grafu crta se kao raspon, a ne kao spor lažni titraj', () => {
  for (const [R, L, C, tEnd] of [[1, 1e-3, 1e-9, 1e-2], [0, 1e-2, 1e-8, 0.1], [0, 1e-3, 1.1e-6, 1], [0, 1e-3, 1.1e-6, 10]]) {
    const r = sig.solveTransient(series(p('V', 10), ...(R ? [p('R', R)] : []), p('H', L), p('C', C)), { tEnd });
    const c = r.readings.at(-1);
    assert.match(r.notes.join(' '), /titra brže nego što graf može crtati/, `${L} ${C} ${tEnd}`);
    // Na početku grafa amplituda je puna, pa svaki uzorak mora pokazati gotovo cijeli raspon.
    for (let k = 1; k <= 3; k++) assert.ok(c.uHi[k] - c.uLo[k] > (R ? 2 : 19), `${L} ${C} ${tEnd} uzorak ${k}: ${c.uLo[k]} do ${c.uHi[k]}`);
  }
});

test('savjet o trajanju nije lažan', () => {
  const notes = (s, tEnd) => sig.solveTransient(s, { tEnd }).notes.join(' ');
  assert.match(notes(series(p('V', 10), p('H', 1e-3), p('C', 1e-6)), 1e-3), /ne smiruje/);
  assert.doesNotMatch(notes(series(p('V', 10), p('H', 1e-3), p('C', 1e-6)), 1e-3), /oko \d/);
  assert.match(notes(series(p('V', 5), p('H', 1)), 1), /stalno rast/);
  assert.doesNotMatch(notes(series(p('V', 5), p('H', 1)), 1), /oko \d/);
  const slow = notes(series(p('V', 10), p('R', 1e4), p('C', 1)), 1);
  assert.match(slow, /dulje od najduljeg trajanja/); assert.doesNotMatch(slow, /upiši dulje/);
  assert.doesNotMatch(notes(series(p('V', 10), p('R', 1), p('C', 1e-9)), 1e-6), /Upiši kraće/);
});

test('kondenzator izravno na izvoru: struje su točne, a idealni udar se imenuje', () => {
  const s = par(p('V', 9), p('C', 1e-3), p('R', 100));
  for (const tEnd of [1e-6, 1e-5, 1]) {
    const r = sig.solveTransient(s, { tEnd });
    assert.ok(Math.abs(r.readings[2].i.at(-1) - 0.09) < 1e-9 || Math.abs(r.readings[2].i.at(-1) + 0.09) < 1e-9);
    assert.ok(Math.abs(r.readings[0].i.at(-1) - 0.09) < 1e-9, `izvor ${r.readings[0].i.at(-1)}`);
    assert.ok(Math.abs(r.readings[1].i.at(-1)) < 1e-9);
    assert.match(r.notes.join(' '), /neograničen/);
  }
  // Usporedni kondenzatori iza otpora: isti odziv kao jedan od 3,2 uF.
  const two = { parts: [p('V', 10), p('R', 100), p('C', 1e-6), p('C', 2.2e-6)], selected: 0, wires: [[1, 2], [3, 4], [3, 6], [5, 0], [7, 0]] };
  const r = sig.solveTransient(two, { tEnd: 2e-3 });
  assert.ok(maxErr(r, r.readings[2].u.map(Math.abs), (t) => 10 * (1 - Math.exp(-t / 3.2e-4)), 10) < 1e-9);
});

test('spor RC i RL nisu "stalni rast": rast se tvrdi samo kad ustaljenog stanja nema', () => {
  const notes = (s, tEnd) => sig.solveTransient(s, { tEnd }).notes.join(' ');
  for (const [parts, tEnd] of [[[p('R', 1000), p('C', 1)], 1e-3], [[p('R', 1e6), p('C', 1e-3)], 1e-3], [[p('R', 1), p('C', 1)], 1e-6], [[p('R', 1), p('H', 1000)], 1e-4]]) {
    const t = notes(series(p('V', 5), ...parts), tEnd);
    assert.doesNotMatch(t, /stalno rast/, t); assert.match(t, /još nije završila/);
  }
  assert.match(notes(series(p('V', 5), p('H', 1000)), 1e-4), /stalno rast/, 'zavojnica izravno na izvoru');
  const fed = { parts: [p('V', 5), p('R', 10), p('C', 1), p('A', 0.001)], selected: 0, wires: [[1, 2], [3, 0], [4, 6], [5, 7], [7, 0]] };
  assert.match(notes(fed, 1), /stalno rast/, 'kondenzator koji puni strujni izvor');
});

test('uz otpor se ne tvrdi da titraj nema što prigušiti', () => {
  const none = /nema što prigušiti/, nearly = /praktički ne smiruje/;
  const tank = { parts: [p('V', 5), p('H', 1e-9), p('C', 1), p('R', 1e6)], selected: 0, wires: [[1, 2], [3, 4], [3, 6], [5, 7], [7, 0]] };
  const rungs = { parts: [p('V', 5), p('R', 1)], selected: 0, wires: [] };
  let node = 3;
  for (let k = 0; k < 13; k++) {
    const h = rungs.parts.push(p('H', 1000)) - 1, c = rungs.parts.push(p('C', 1e-9)) - 1;
    rungs.wires.push([node, 2 * h], [2 * h + 1, 2 * c], [2 * c + 1, 0]); node = 2 * h + 1;
  }
  rungs.wires.push([1, 2]);
  for (const [s, tEnd] of [[tank, 1e-3], [rungs, 1e-2]]) {
    const t = sig.solveTransient(s, { tEnd }).notes.join(' ');
    assert.doesNotMatch(t, none, t); assert.match(t, nearly, t);
  }
  assert.match(sig.solveTransient(series(p('V', 10), p('H', 1e-3), p('C', 1e-6)), { tEnd: 1e-3 }).notes.join(' '), none);
});

test('predloženo trajanje je dovoljno: na njemu se ne traži opet dulje', () => {
  const slow = sig.solveTransient(series(p('V', 5), p('R', 1000), p('C', 1)), { tEnd: 1e-6 }).notes.join(' ');
  assert.doesNotMatch(slow, /oko [\d,]+ (?:s|ms|µs)/, slow); assert.match(slow, /100 s/, slow); // τ = 1000 s
  const s = {
    parts: [p('V', 0.2846359674709677), p('S', 0), p('H', 3.6022070683251316e-7), p('R', 1000), p('R', 100), p('C', 0.059150063065436714), p('H', 7.842796861506954e-8), p('A', 2.6967307839847745)],
    selected: 0, wires: [[1, 6], [2, 4], [2, 7], [2, 9], [2, 13], [3, 5], [3, 11], [3, 12], [0, 8], [0, 10], [0, 14]],
  };
  assert.match(sig.solveTransient(s, { tEnd: 0.015241119897651765 }).notes.join(' '), /oko 40 s/);
  assert.doesNotMatch(sig.solveTransient(s, { tEnd: 40 }).notes.join(' '), /još nije završila/);
});
