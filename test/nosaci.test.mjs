// Studio Statika nosača: proračun prema zatvorenim izrazima iz tablica, prema drugom programu (PyNiteFEA 3.3.0,
// sectionproperties 3.10.2) i prema uvjetima ravnoteže i kompatibilnosti na slučajnim konstrukcijama.
// Izrazi za grede: S. Timoshenko, Strength of Materials, Part I; J. M. Gere, B. J. Goodno, Mechanics of Materials, dodatak
// "Deflections and Slopes of Beams"; upete grede, kontinuirani nosač i okvir: R. C. Hibbeler, Structural Analysis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (file, globals = {}) => {
  const module = { exports: {} };
  new Function('module', ...Object.keys(globals), readFileSync(join(root, 'src', 'js', file), 'utf8'))(module, ...Object.values(globals));
  return module.exports;
};
const N = load('nosaci.js'), P = load('nosacipostupak.js', { Nosaci: N });
const sec = { E: 210, A: 28.48, I: 1943 }, EI = 210 * 1943 * 0.01, EA = 210 * 28.48 * 100;
const n = (x, y, s = 0, more = {}) => ({ x, y, s, ...more });
const bar = (a, b, more = {}) => ({ a, b, ...sec, ...more });
const q = (i, d1, d2, q1, q2 = q1, dir = 0) => ({ k: 'q', i, d1, d2, q1, q2, dir });
const F = (i, d, v, g = -90) => ({ k: 'F', at: 'm', i, d, v, g });
const Fn = (i, v, g = -90) => ({ k: 'F', at: 'n', i, v, g });
const near = (a, b, tol = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} umjesto ${b}`);
const solve = (nodes, members, loads) => { const r = N.solve({ nodes, members, loads }); assert.equal(r.ok, true, r.message); return r; };
const react = (r, i) => r.reactions.find((x) => x.i === i);

test('prosta greda: jednoliko opterećenje, sila, moment i trokut', () => {
  const L = 6, w = 10;
  let r = solve([n(0, 0, 2), n(L, 0, 3)], [bar(0, 1)], [q(0, 0, L, w)]);
  assert.equal(r.degree, 0);
  near(react(r, 0).y, w * L / 2); near(react(r, 1).y, w * L / 2);
  let m = N.extremes(r.members[0], 'M').max;
  near(m.v, w * L * L / 8); near(m.x, L / 2);
  near(N.extremes(r.members[0], 'w').min.v, -5 * w * L ** 4 / (384 * EI));
  near(r.displacements[0][2], -w * L ** 3 / (24 * EI));
  // sila P na a: M = Pab/L, progib pod silom P a² b² / (3 L EI)
  const a = 2, b = 4;
  r = solve([n(0, 0, 2), n(L, 0, 3)], [bar(0, 1)], [F(0, a, 12)]);
  near(N.extremes(r.members[0], 'M').max.v, 12 * a * b / L);
  near(N.at(r.members[0], 'w', a), -12 * a * a * b * b / (3 * L * EI));
  near(N.at(r.members[0], 'V', a, true), 12 * b / L); near(N.at(r.members[0], 'V', a), -12 * a / L);
  // moment M0 (suprotno od kazaljke) na a: reakcije M0/L, skok u dijagramu M
  r = solve([n(0, 0, 2), n(L, 0, 3)], [bar(0, 1)], [{ k: 'M', at: 'm', i: 0, d: a, v: 18 }]);
  near(react(r, 0).y, 18 / L); near(react(r, 1).y, -18 / L);
  near(N.at(r.members[0], 'M', a, true), 18 * a / L); near(N.at(r.members[0], 'M', a), -18 * b / L);
  // trokut 0 do q0: R = q0L/6 i q0L/3, Mmax = q0L²/(9√3) na L/√3
  r = solve([n(0, 0, 2), n(L, 0, 3)], [bar(0, 1)], [q(0, 0, L, 0, w)]);
  near(react(r, 0).y, w * L / 6); near(react(r, 1).y, w * L / 3);
  m = N.extremes(r.members[0], 'M').max;
  near(m.v, w * L * L / (9 * Math.sqrt(3))); near(m.x, L / Math.sqrt(3));
});

test('konzola: progib i nagib slobodnog kraja', () => {
  const L = 3;
  let r = solve([n(0, 0, 1), n(L, 0)], [bar(0, 1)], [Fn(1, 5)]);
  near(react(r, 0).m, 5 * L); near(N.at(r.members[0], 'M', 0), -5 * L);
  near(r.displacements[1][1], -5 * L ** 3 / (3 * EI)); near(r.displacements[1][2], -5 * L ** 2 / (2 * EI));
  r = solve([n(0, 0, 1), n(L, 0)], [bar(0, 1)], [q(0, 0, L, 7)]);
  near(r.displacements[1][1], -7 * L ** 4 / (8 * EI)); near(react(r, 0).m, 7 * L * L / 2);
  // trokut s najvećom vrijednošću u uklještenju: progib q0 L⁴ / (30 EI)
  r = solve([n(0, 0, 1), n(L, 0)], [bar(0, 1)], [q(0, 0, L, 7, 0)]);
  near(r.displacements[1][1], -7 * L ** 4 / (30 * EI));
});

test('obostrano upeta i poduprta konzola', () => {
  const L = 8, w = 12;
  let r = solve([n(0, 0, 1), n(L, 0, 1)], [bar(0, 1)], [q(0, 0, L, w)]);
  assert.equal(r.degree, 3);
  near(N.at(r.members[0], 'M', 0), -w * L * L / 12); near(N.extremes(r.members[0], 'M').max.v, w * L * L / 24);
  near(N.extremes(r.members[0], 'w').min.v, -w * L ** 4 / (384 * EI));
  // sila na a: MA = P a b² / L², MB = P a² b / L²
  r = solve([n(0, 0, 1), n(L, 0, 1)], [bar(0, 1)], [F(0, 3, 20)]);
  near(react(r, 0).m, 20 * 3 * 25 / 64); near(react(r, 1).m, -20 * 9 * 5 / 64);
  // trokut 0 do q0: q0 L²/30 i q0 L²/20
  r = solve([n(0, 0, 1), n(L, 0, 1)], [bar(0, 1)], [q(0, 0, L, 0, w)]);
  near(react(r, 0).m, w * L * L / 30); near(react(r, 1).m, -w * L * L / 20);
  // lijevo upeto, desno pomično: RB = 3qL/8, MA = qL²/8, Mmax = 9qL²/128
  r = solve([n(0, 0, 1), n(L, 0, 3)], [bar(0, 1)], [q(0, 0, L, w)]);
  assert.equal(r.degree, 1);
  near(react(r, 1).y, 3 * w * L / 8); near(react(r, 0).m, w * L * L / 8);
  near(N.extremes(r.members[0], 'M').max.v, 9 * w * L * L / 128);
});

test('kontinuirani nosač preko dva polja: 3/8, 10/8, 3/8 i moment nad ležajem', () => {
  const L = 5, w = 9;
  const r = solve([n(0, 0, 2), n(L, 0, 3), n(2 * L, 0, 3)], [bar(0, 1), bar(1, 2)], [q(0, 0, L, w), q(1, 0, L, w)]);
  assert.equal(r.degree, 1);
  near(react(r, 0).y, 3 * w * L / 8); near(react(r, 1).y, 10 * w * L / 8); near(react(r, 2).y, 3 * w * L / 8);
  near(N.at(r.members[1], 'M', 0), -w * L * L / 8); near(N.extremes(r.members[0], 'M').max.v, 9 * w * L * L / 128);
});

test('zglobno oslonjeni portal: horizontalna reakcija H = wL²/(4h(2k+3))', () => {
  // Kleinlogel, Rigid Frame Formulas, okvir s dva zgloba: k = (Igreda/Istup)·(h/L). Uzdužna krutost povećana da je formula točna.
  const h = 4, L = 6, w = 10, stiff = { A: 1e6 }, k = 2 * h / L, H = w * L * L / (4 * h * (2 * k + 3));
  const r = solve([n(0, 0, 2), n(0, h), n(L, h), n(L, 0, 2)], [bar(0, 1, stiff), bar(1, 2, { ...stiff, I: 2 * sec.I }), bar(2, 3, stiff)], [q(1, 0, L, w)]);
  assert.equal(r.degree, 1);
  near(react(r, 0).x, H, 1e-4); near(react(r, 3).x, -H, 1e-4); near(react(r, 0).y, w * L / 2);
  near(N.at(r.members[1], 'M', 0), -H * h, 1e-4); near(N.extremes(r.members[1], 'M').max.v, w * L * L / 8 - H * h, 1e-4);
  near(N.at(r.members[0], 'N', 1), -w * L / 2);
});

test('rešetka: predznaci sila, nulti štap i izduljenje', () => {
  const h = { h: true }, S = Math.SQRT2;
  // trokut raspona 4 i visine 2, sila 10 u vrhu: kosi −10/(2 sin 45°), donji pojas +5
  const s = { nodes: [n(0, 0, 2, h), n(4, 0, 3, h), n(2, 2, 0, h), n(2, 0, 0, h)], members: [bar(0, 3), bar(3, 1), bar(0, 2), bar(1, 2), bar(3, 2)], loads: [Fn(2, 10)] };
  const r = N.solve(s);
  assert.equal(r.ok, true); assert.equal(r.degree, 0); assert.equal(r.truss, true);
  [5, 5, -5 * S, -5 * S, 0].forEach((v, i) => { near(N.at(r.members[i], 'N', 0), v); near(N.extremes(r.members[i], 'M').max.v, 0); });
  near(r.displacements[1][0], 5 * 4 / EA);
  const j = P.joints(s, r);
  assert.equal(j.complete, true);
  assert.ok(j.steps.some((x) => /S_DC = 0 kN \(nulti štap\)/.test(x.result)));
  assert.ok(j.steps.some((x) => /S_AC = −7,071 kN \(tlak\)/.test(x.result)));
});

test('nepravilni okvir s kosim štapovima, zglobom i djelomičnim opterećenjem prema PyNiteFEA 3.3.0', () => {
  const r = solve([n(0, 0, 1), n(0, 4), n(5, 6), n(9, 4), n(9, 0, 2), n(5, 0, 1)],
    [bar(0, 1), bar(1, 2), bar(2, 3, { hb: true }), bar(4, 3), bar(5, 2)],
    [q(0, 0, 4, 3, 6, 3), q(1, 0, Math.hypot(5, 2), 8), q(2, 1, 3, 4, 10, 1), F(3, 1.5, 15, 180), Fn(2, 12, 0), { k: 'M', at: 'n', i: 1, v: 7 }]);
  assert.equal(r.degree, 4);
  [[0, -14.10908, 19.394985, 22.66142], [4, 9.375, 7.420508, 0], [5, -4.00493, 28.787806, 11.862234]].forEach(([i, x, y, m]) => { const a = react(r, i); near(a.x, x); near(a.y, y); near(a.m, m); });
  [[1, 16.95819, -0.129715, -4.355817], [2, 16.994519, -0.288802, 0.22433], [3, 17.044301, -0.049629, -7.42031]].forEach(([i, ...d]) => d.forEach((v, k) => near(r.displacements[i][k] * 1000, v, 2e-6)));
  // PyNite ima suprotan predznak za M i N
  [[0, -10.17734, -1.44326, 2.79082], [1, 10.34172, 12.44562, 1.08661], [2, -0.55219, 6.52097, 4.60801], [3, -9.375, -11.25, -5.625], [4, -5.85484, 0.15256, 6.15995]].forEach(([i, ...m]) => m.forEach((v, k) => near(N.at(r.members[i], 'M', r.members[i].L * (k + 1) / 4), v, 1e-5, 'M' + i)));
  near(N.at(r.members[1], 'N', 0), -10.81575, 1e-5); near(N.at(r.members[1], 'V', r.members[1].L), -23.43726, 1e-5);
});

test('kosi pomični ležaj: reakcija je okomita na ravninu pomicanja', () => {
  // Greda raspona 4, sila 10 u sredini, ležaj pod 30°: R cos 30° · 4 = 10 · 2
  const r = solve([n(0, 0, 2), n(4, 0, 3, { g: 30 })], [bar(0, 1)], [F(0, 2, 10)]);
  const R = 5 / Math.cos(Math.PI / 6);
  near(react(r, 1).r, R); near(react(r, 1).x, -R / 2); near(react(r, 0).x, R / 2);
  near(r.displacements[1][1], r.displacements[1][0] * Math.tan(Math.PI / 6));
});

test('snijeg po tlocrtu i opterećenje okomito na kosi štap', () => {
  const line = [n(0, 0, 2), n(4, 3, 3)];
  let r = solve(line, [bar(0, 1)], [q(0, 0, 5, 6, 6, 2)]);
  near(react(r, 0).y + react(r, 1).y, 24); near(N.extremes(r.members[0], 'M').max.v, 6 * 16 / 8);
  r = solve(line, [bar(0, 1)], [q(0, 0, 5, 6, 6, 1)]);
  near(N.extremes(r.members[0], 'M').max.v, 6 * 25 / 8); near(react(r, 0).x, -6 * 3); near(react(r, 0).y + react(r, 1).y, 6 * 4);
});

test('labilna konstrukcija nikad ne dobije brojeve, nego opis i oblik pomaka', () => {
  const beam = [bar(0, 1)], h = { h: true };
  const cases = {
    'dva pomična ležaja': [[n(0, 0, 3), n(4, 0, 3)], beam],
    'bez oslonaca': [[n(0, 0), n(4, 0)], beam],
    'samo nepomični ležaj': [[n(0, 0, 2), n(4, 0)], beam],
    'zglob u polju proste grede': [[n(0, 0, 2), n(2, 0, 0, h), n(4, 0, 3)], [bar(0, 1), bar(1, 2)]],
    'tri zgloba u pravcu': [[n(0, 0, 2), n(2, 0, 0, h), n(4, 0, 2)], [bar(0, 1), bar(1, 2)]],
    'reakcije u jednoj točki': [[n(0, 0, 3), n(4, 0, 3), n(2, 2, 3, { g: 0 })], [bar(0, 2), bar(1, 2)]],
    'zglobni četverokut': [[n(0, 0, 2, h), n(0, 3, 0, h), n(4, 3, 0, h), n(4, 0, 2, h)], [bar(0, 1), bar(1, 2), bar(2, 3)]],
    'dva odvojena dijela': [[n(0, 0, 1), n(2, 0), n(5, 0, 3), n(7, 0)], [bar(0, 1), bar(2, 3)]],
  };
  for (const [name, [nodes, members]] of Object.entries(cases)) {
    const r = N.solve({ nodes, members, loads: [Fn(1, 5)] });
    assert.equal(r.ok, false, name); assert.equal(r.error, 'mechanism', name);
    assert.ok(r.degree < 0, name); assert.equal(r.reactions, undefined, name); assert.equal(r.members, undefined, name);
    // Oblik pomaka ne mijenja duljinu štapova i poštuje oslonce.
    assert.ok(r.mode.some((v) => Math.hypot(v[0], v[1]) > 0.99), name);
    for (const m of members) {
      const A = nodes[m.a], B = nodes[m.b], u = r.mode[m.a], v = r.mode[m.b];
      near((B.x - A.x) * (v[0] - u[0]) + (B.y - A.y) * (v[1] - u[1]), 0, 1e-9, name);
    }
    nodes.forEach((x, i) => { if (x.s === 2) near(Math.hypot(r.mode[i][0], r.mode[i][1]), 0, 1e-9, name); });
  }
  assert.equal(N.solve({ nodes: [], members: [], loads: [] }).error, 'empty');
  assert.equal(N.solve({ nodes: [n(0, 0, 1), n(2, 0, 0, h), n(4, 0, 1)], members: [bar(0, 1), bar(1, 2)], loads: [{ k: 'M', at: 'n', i: 1, v: 3 }] }).error, 'hingeMoment');
  assert.equal(N.solve({ nodes: [n(0, 0, 1), n(2, 0), n(4, 0)], members: [bar(0, 1)], loads: [Fn(2, 1)] }).error, 'loose');
});

test('valid odbija neispravne podatke', () => {
  const good = { nodes: [n(0, 0, 2), n(4, 0, 3)], members: [bar(0, 1)], loads: [q(0, 0, 4, 2)] };
  assert.equal(N.valid(good), true);
  const bad = (f) => { const s = structuredClone(good); f(s); assert.equal(N.valid(s), false, String(f)); assert.equal(N.solve(s).error, 'model'); };
  bad((s) => { s.nodes[0].x = NaN; }); bad((s) => { s.nodes[0].s = 4; }); bad((s) => { s.members[0].b = 0; }); bad((s) => { s.members[0].b = 7; });
  bad((s) => { s.nodes[1].x = 0; }); bad((s) => { s.members.push(bar(1, 0)); }); bad((s) => { s.members[0].E = 0; }); bad((s) => { s.loads[0].d2 = 5; });
  bad((s) => { s.loads[0].d1 = 4; }); bad((s) => { s.loads[0] = F(0, 9, 1); }); bad((s) => { s.loads[0].i = 1; }); bad((s) => { s.nodes = Array.from({ length: 41 }, (_, i) => n(i, 0)); });
  for (const x of [null, undefined, 5, 'x', [], {}]) assert.equal(N.valid(x), false);
});

// ---- slučajne konstrukcije --------------------------------------------------
function generator(seed) {
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), pick = (a) => a[Math.floor(rnd() * a.length)];
  return () => {
    const nodes = [], used = new Set(), count = 2 + Math.floor(rnd() * 6);
    while (nodes.length < count) { const x = Math.floor(rnd() * 9), y = Math.floor(rnd() * 5); if (!used.has(x + ',' + y)) { used.add(x + ',' + y); nodes.push(n(x, y, rnd() < 0.45 ? 1 + Math.floor(rnd() * 3) : 0, { g: pick([0, 0, 90, 30, -45]), h: rnd() < 0.2 })); } }
    const members = [], pairs = new Set();
    const link = (a, b) => { const k = Math.min(a, b) + '-' + Math.max(a, b); if (a !== b && !pairs.has(k)) { pairs.add(k); members.push({ a, b, E: pick([10, 30, 210]), A: 10 + rnd() * 200, I: 100 + rnd() * 9000, ha: rnd() < 0.12, hb: rnd() < 0.12 }); } };
    for (let i = 1; i < count; i++) link(Math.floor(rnd() * i), i);
    for (let i = 0; i < 2; i++) if (rnd() < 0.5) link(Math.floor(rnd() * count), Math.floor(rnd() * count));
    const s = { nodes, members, loads: [] };
    for (let i = 0; i < 4; i++) {
      const k = Math.floor(rnd() * members.length), L = N.length(s, members[k]), kind = rnd();
      if (kind < 0.4) { const d1 = rnd() < 0.5 ? 0 : L * rnd() * 0.5; s.loads.push(q(k, d1, d1 + (L - d1) * (0.3 + 0.7 * rnd()), rnd() * 20 - 5, rnd() * 20 - 5, Math.floor(rnd() * 4))); }
      else if (kind < 0.65) s.loads.push(F(k, L * rnd(), rnd() * 30, Math.round(rnd() * 360 - 180)));
      else if (kind < 0.8) s.loads.push({ k: 'M', at: 'm', i: k, d: L * rnd(), v: rnd() * 30 - 15 });
      else s.loads.push(Fn(Math.floor(rnd() * count), rnd() * 30, Math.round(rnd() * 360 - 180)));
    }
    return s;
  };
}

test('slučajne konstrukcije: ravnoteža, kompatibilnost, zglobovi, dijeljenje štapa i ispisani postupak', () => {
  const next = generator(20261221);
  const seen = { solved: 0, determinate: 0, mechanism: 0, written: 0 };
  for (let t = 0; t < 1500; t++) {
    const s = next(), r = N.solve(s);
    if (!r.ok) { assert.equal(r.error, 'mechanism', JSON.stringify(s)); seen.mechanism++;
      // Oblik pomaka dokazuje labilnost: nijedan štap se ne produljuje, a neotpušteni krajevi prate okret štapa.
      for (const m of s.members) {
        const A = s.nodes[m.a], B = s.nodes[m.b], u = r.mode[m.a], v = r.mode[m.b], L = N.length(s, m), dx = B.x - A.x, dy = B.y - A.y;
        near(dx * (v[0] - u[0]) + dy * (v[1] - u[1]), 0, 1e-7);
        const turn = (dx * (v[1] - u[1]) - dy * (v[0] - u[0])) / (L * L);
        if (!A.h && !m.ha) near(u[2], turn, 1e-7);
        if (!B.h && !m.hb) near(v[2], turn, 1e-7);
      }
      continue;
    }
    seen.solved++;
    const tol = 1e-6 * r.scale * 10, zero = (v, what) => assert.ok(Math.abs(v) < tol, `${what} ${v} (${t})`);
    // Globalna ravnoteža reakcija i rezultanti (rezultante računa drugi modul).
    let X = 0, Y = 0, M = 0;
    for (const a of r.reactions) { const p = s.nodes[a.i]; X += a.x; Y += a.y; M += a.m + p.x * a.y - p.y * a.x; }
    for (const l of P.resultants(s)) { X += l.fx; Y += l.fy; M += l.m + l.x * l.fy - l.y * l.fx; }
    zero(X, 'ΣFx'); zero(Y, 'ΣFy'); zero(M, 'ΣM');
    r.members.forEach((m) => {
      const L = m.L, [A, B] = [r.displacements[m.a], r.displacements[m.b]], local = (d) => [d[0] * m.c + d[1] * m.s, d[1] * m.c - d[0] * m.s];
      // Dijagrami integrirani od početka moraju završiti silama i pomacima drugog kraja.
      zero(N.at(m, 'N', L) - m.p[3], 'N'); zero(N.at(m, 'V', L) + m.p[4], 'V'); zero(N.at(m, 'M', L) - m.p[5], 'M');
      if (m.ra) zero(N.at(m, 'M', 0, true), 'zglob');
      if (m.rb) zero(N.at(m, 'M', L), 'zglob');
      const size = Math.max(1e-6, ...r.displacements.flat().map(Math.abs));
      [[0, A], [L, B]].forEach(([x, d]) => { const [u, w] = local(d); near(N.at(m, 'u', x) / size, u / size, 1e-6); near(N.at(m, 'w', x) / size, w / size, 1e-6); });
      if (!m.rb) near(N.at(m, 'th', L) / size, B[2] / size, 1e-6);
      if (!m.ra) near(N.at(m, 'th', 0) / size, A[2] / size, 1e-6);
    });
    // Podijeljeni štap daje iste vrijednosti.
    const k = t % s.members.length, d = r.members[k].L * 0.37, cut = N.solve(N.split(s, k, d));
    assert.equal(cut.degree, r.degree); zero(N.at(cut.members[k], 'M', cut.members[k].L) - N.at(r.members[k], 'M', d, true), 'podjela');
    zero(N.at(cut.members.at(-1), 'M', cut.members.at(-1).L) - N.at(r.members[k], 'M', r.members[k].L), 'podjela');
    if (r.degree) continue;
    seen.determinate++;
    // Statički određeno: ne ovisi o krutosti, a reakcije iz ispisanog postupka jednake su reakcijama iz metode pomaka.
    const other = N.solve({ ...s, members: s.members.map((m) => ({ ...m, E: 70, A: 50, I: 5000 })) });
    other.reactions.forEach((a, i) => { zero(a.x - r.reactions[i].x, 'krutost'); zero(a.y - r.reactions[i].y, 'krutost'); zero(a.m - r.reactions[i].m, 'krutost'); });
    const w = P.reactions(s, r);
    for (const a of r.reactions) {
      const own = w.values.filter((u) => u.i === a.i && u.v !== undefined);
      for (const u of own) zero(u.v - (u.f ? a.x * u.d[0] + a.y * u.d[1] : a.m), 'postupak ' + u.name);
    }
    if (w.complete) { seen.written++; assert.ok(w.check === null || w.check.endsWith('✓')); }
    assert.ok(P.working(s, r).every((x) => x.title && x.steps.every((y) => y.eq.every((e) => !/NaN|undefined|Infinity|\?/.test(e)))));
  }
  assert.ok(seen.solved > 400 && seen.determinate > 100 && seen.mechanism > 300, JSON.stringify(seen));
  assert.ok(seen.written > seen.determinate * 0.95, JSON.stringify(seen));
});

test('slučajne rešetke: metoda čvorova daje iste sile kao metoda pomaka', () => {
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let t = 0; t < 60; t++) {
    // Jednostavna rešetka: svaki novi čvor vežu dva štapa.
    const h = { h: true }, nodes = [n(0, 0, 2, h), n(3, 0, 3, h), n(1.5, 2 + rnd(), 0, h)], members = [bar(0, 1), bar(1, 2), bar(0, 2)];
    for (let i = 3; i < 9; i++) { const a = nodes[i - 1], b = nodes[i - 2]; nodes.push(n(a.x + (a.x - b.x) * 0.3 + 1.7 + rnd(), i % 2 ? -rnd() : 2 + rnd(), 0, h)); members.push(bar(i - 1, i), bar(i - 2, i)); }
    const s = { nodes, members, loads: [Fn(8, 10 * rnd(), -80), Fn(5, 20 * rnd(), 200), Fn(2, 5, -90)] }, r = N.solve(s);
    assert.equal(r.ok, true); assert.equal(r.degree, 0);
    const j = P.joints(s, r);
    assert.equal(j.complete, true);
    r.members.forEach((m, k) => near(j.values.get(k) / r.scale, N.at(m, 'N', 0) / r.scale, 1e-7));
  }
});

test('Gerberov nosač i trozglobni okvir: ispisane jednadžbe s brojevima', () => {
  // Gerber: uklješteno A, zglob B na 4 m, ležaj C na 6 m, sila 10 kN na 5 m. C_y = 10·1/2 = 5; A_y = 5; M_A = 5·4 = 20.
  let s = { nodes: [n(0, 0, 1), n(4, 0, 0, { h: true }), n(6, 0, 3)], members: [bar(0, 1), bar(1, 2)], loads: [F(1, 1, 10)] };
  let w = P.reactions(s, N.solve(s));
  assert.deepEqual(w.steps.map((x) => x.eq[0] + '  ' + x.result), [
    'ΣF_x = 0:  A_x = 0  A_x = 0 kN',
    'ΣM_B (desni dio) = 0:  C_y · 2 − 10 · 1 = 0  C_y = 5 kN',
    'ΣM_A = 0:  M_A + 5 · 6 − 10 · 5 = 0  M_A = 20 kNm',
    'ΣM_C = 0:  −A_y · 6 + 20 + 10 · 1 = 0  A_y = 5 kN',
  ]);
  assert.equal(w.complete, true);
  // Trozglobni okvir raspona 8 i visine 4, q = 6 na gredi: Ay = By = 24, H = qL²/(8h) = 12.
  s = { nodes: [n(0, 0, 2), n(0, 4), n(4, 4, 0, { h: true }), n(8, 4), n(8, 0, 2)], members: [bar(0, 1), bar(1, 2), bar(2, 3), bar(3, 4)], loads: [q(1, 0, 4, 6), q(2, 0, 4, 6)] };
  w = P.reactions(s, N.solve(s));
  const v = Object.fromEntries(w.values.map((u) => [u.name, u.v]));
  near(v.A_y, 24); near(v.E_y, 24); near(v.A_x, 12); near(v.E_x, -12);
  assert.ok(w.steps.every((x) => x.eq.length === 1), 'oslonci u istoj visini rješavaju se jednom po jednom nepoznanicom');
});

test('neodređena konstrukcija: postupak navodi metodu pomaka, a ne jednadžbe ravnoteže', () => {
  const s = { nodes: [n(0, 0, 1), n(6, 0, 1)], members: [bar(0, 1)], loads: [q(0, 0, 6, 10)] }, w = P.working(s, N.solve(s));
  assert.ok(w.some((x) => /metodom pomaka/.test(x.note || '')) && !w.some((x) => /Reakcije iz/.test(x.title)));
  assert.match(w[0].steps[0].result, /3 × statički neodređena/);
});

// ---- presjeci ------------------------------------------------------------------
test('presjeci: pravokutnik, krug, cijev, trokut, L i sastavljeni presjek', () => {
  let r = P.section([{ t: 0, x: 0, y: 0, b: 120, h: 200 }]);
  near(r.A, 24000); near(r.Iy, 120 * 200 ** 3 / 12); near(r.Wt, 120 * 200 ** 2 / 6); near(r.Iz, 200 * 120 ** 3 / 12);
  r = P.section([{ t: 1, x: 5, y: 9, b: 80, h: 80 }, { t: 1, x: 5, y: 9, b: 60, h: 60, neg: true }]);
  near(r.Iy, Math.PI * (80 ** 4 - 60 ** 4) / 64); near(r.y, 5); near(r.z, 9); near(r.Wb, r.Iy / 40);
  r = P.section([{ t: 2, x: 0, y: 0, b: 90, h: 60, e: 0 }]);
  near(r.z, 20); near(r.Iy, 90 * 60 ** 3 / 36); near(r.Wt, 90 * 60 ** 2 / 24); near(Math.abs(r.Iyz), 90 ** 2 * 60 ** 2 / 72); assert.ok(r.Iyz < 0);
  // L 100x60x10 s oštrim bridovima, sectionproperties 3.10.2
  r = P.section([{ t: 0, x: 0, y: 0, b: 10, h: 100 }, { t: 0, x: 10, y: 0, b: 50, h: 10 }]);
  [[r.A, 1500], [r.y, 15], [r.z, 35], [r.Iy, 1512500], [r.Iz, 412500], [r.Iyz, -450000], [r.I1, 1673133.52], [r.I2, 251866.48], [r.Wt, 23269.2308], [r.Wb, 43214.2857]].forEach(([a, b]) => near(a, b));
  // Glavna os: 180° − 160,355° = 19,645° od osi y
  near(r.angle, 19.644703, 1e-6);
  // Pravokutnik s otvorom i nesimetričnim trokutom na vrhu, sectionproperties 3.10.2
  r = P.section([{ t: 0, x: 0, y: 0, b: 120, h: 80 }, { t: 2, x: 0, y: 80, b: 120, h: 60, e: 100 }, { t: 0, x: 20, y: 20, b: 40, h: 30, neg: true }]);
  [[r.A, 12000], [r.y, 66], [r.z, 58.5], [r.Iy, 14573000], [r.Iz, 13568000], [r.Iyz, 1908000], [r.I1, 16043561.137], [r.I2, 12097438.863], [r.Wt, 178809.816], [r.Wb, 249111.111]].forEach(([a, b]) => near(a, b));
  assert.equal(P.section([{ t: 0, x: 0, y: 0, b: 10, h: 10, neg: true }]), null);
  assert.equal(P.section([]), null);
});

test('naprezanje pri savijanju: M/W, ekscentrični tlak i nesimetrični presjek', () => {
  // b/h = 120/200, M = 8 kNm: 8e6/(120·200²/6) = 10 MPa, dolje vlak
  let r = P.section([{ t: 0, x: 0, y: 0, b: 120, h: 200 }]), t = P.stress(r, 8);
  near(t.max, 10); near(t.min, -10); near(t.at(60, 0), 10); near(t.at(60, 200), -10);
  t = P.stress(r, 8, -48); near(t.max, 8); near(t.min, -12);
  // L profil: rezultante naprezanja nad ploštinom moraju dati M oko y, nulu oko z i nultu silu
  r = P.section([{ t: 0, x: 0, y: 0, b: 10, h: 100 }, { t: 0, x: 10, y: 0, b: 50, h: 10 }]); t = P.stress(r, 2);
  let A = 0, My = 0, Mz = 0;
  for (let y = 0.5; y < 60; y++) for (let z = 0.5; z < 100; z++) if (y < 10 || z < 10) { const v = t.at(y, z); A += v; My -= v * (z - r.z); Mz += v * (y - r.y); }
  near(A, 0, 1e-6); near(My / 2e6, 1, 1e-3); near(Mz / 2e6, 0, 1e-3);
});

test('tablični profili odgovaraju mjerama iz EN 10365', () => {
  // [h, b, tw, tf, r] u mm; ploština i moment tromosti s pravokutnicima i četiri zaobljenja
  const dims = { 'IPE 100': [100, 55, 4.1, 5.7, 7], 'IPE 160': [160, 82, 5, 7.4, 9], 'IPE 200': [200, 100, 5.6, 8.5, 12], 'IPE 240': [240, 120, 6.2, 9.8, 15], 'IPE 300': [300, 150, 7.1, 10.7, 15], 'IPE 400': [400, 180, 8.6, 13.5, 21], 'HEA 160': [152, 160, 6, 9, 15], 'HEA 200': [190, 200, 6.5, 10, 18], 'HEA 300': [290, 300, 8.5, 14, 27], 'HEB 200': [200, 200, 9, 15, 18], 'HEB 300': [300, 300, 11, 19, 27] };
  for (const [name, [h, b, tw, tf, r]] of Object.entries(dims)) {
    const p = P.PRESETS.find((x) => x.n === name), web = h - 2 * tf, a = r * r * (1 - Math.PI / 4);
    const c = r * (10 - 3 * Math.PI) / (12 - 3 * Math.PI), own = r ** 4 * 0.00755; // zaobljenje: težište od kuta i vlastiti moment tromosti
    const A = 2 * b * tf + web * tw + 4 * a, I = (b * h ** 3 - (b - tw) * web ** 3) / 12 + 4 * (own + a * (web / 2 - c) ** 2);
    near(p.A, A / 100, 0.004, name + ' A'); near(p.I, I / 1e4, 0.004, name + ' I');
  }
});
