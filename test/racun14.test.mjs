// Studio Matematika, stanje i slika (racun14.js): zapis u bilježnici, pretvaranje prve inačice, alati i platno.
// Očekivane vrijednosti su udžbenički identiteti ili ih daje Format13 (prva inačica); stroj provjerava matematika14.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';

const { ctx, exports } = loadModules();
const R = exports.racun14, I = exports.izraz14;
const plain = (o) => JSON.parse(JSON.stringify(o));
const calc = (fns, o = {}) => { const r = { ...R.initial(), par: [], ...o, fns: fns.map((s) => typeof s === 'string' ? R.row(s) : { ...R.row(''), ...s }) }; R.syncParameters(r); return r; };
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} umjesto ${b}`);
const math = run(ctx, "Pro10.get('math')");

// Platno koje pamti točke i natpise; NaN u crtanju je pogreška.
function sheet() {
  const texts = [], points = [];
  const own = { font: '', measureText: (t) => ({ width: String(t).length * 8 }), fillText: (t, ...a) => { texts.push(String(t)); a.forEach((v) => assert.ok(!Number.isNaN(v), t)); } };
  for (const k of ['moveTo', 'lineTo']) own[k] = (x, y) => { assert.ok(Number.isFinite(x) && Number.isFinite(y), `${k}(${x}, ${y})`); points.push([x, y]); };
  return { texts, points, c: new Proxy(own, { get: (t, k) => t[k] ?? (() => {}), set: () => true }) };
}
const paint = (r) => { const s = sheet(); R.paint(s.c, r); return s; };

test('novi zapis je valjan i nakon spremanja, a pokvaren se odbija', () => {
  const s = plain(math.initial());
  assert.ok(math.valid(s));
  const bad = (f) => { const c = plain(s); f(c.racun); assert.equal(math.valid(c), false, String(f)); };
  bad((r) => { r.view = [1, 1, 0, 2]; }); bad((r) => { r.view[0] = null; }); bad((r) => { r.fns = []; }); bad((r) => { r.fns[0].s = 5; }); bad((r) => { r.fns[0].s = 'x'.repeat(401); }); bad((r) => { r.sel = 7; });
  bad((r) => { r.par[0].v = NaN; }); bad((r) => { r.par[0].n = 'ab'; }); bad((r) => { r.tool = 9; }); bad((r) => { r.mat.A[1] = ['1']; }); bad((r) => { r.mat.op = -1; }); bad((r) => { r.ink = [{ color: 0, pts: [] }]; }); bad((r) => { delete r.mat; });
  assert.equal(math.valid({ ...s, x: 11 }), false);
});

test('zapis prve inačice i dalje je valjan i crta se starim putem', () => {
  const old = { a: 1, b: 0, c: -2, fn: 0, ink: [], x: 2 };
  assert.ok(math.valid(old));
  assert.equal(math.describe(old), null, 'opis ostaje u pristup13');
  const s = sheet(); math.paint(s.c, old);
  assert.ok(s.texts.includes('f(x) = x² − 2'));
  assert.equal(s.points.filter(([x, y], i, a) => i && x === a[i - 1][0] + 1).length >= 600, true, 'krivulja ima 601 točku kao prije');
});

test('pretvaranje prve inačice: iste vrijednosti funkcije, isti x i rukopis na istom mjestu', () => {
  const value = run(ctx, 'Format13').value;
  for (const fn of [0, 1, 2, 4, 5, 6]) {
    const s = { a: 1.5, b: -2, c: 3, fn, x: 4, ink: [{ mode: 0, color: 2, pts: [[300, 180], [330, 150]] }] }, r = R.convert(s);
    assert.ok(math.valid({ ...s, racun: plain(r) }));
    const q = R.rows(r)[0], f = I.compile(q.raw);
    for (const x of [-7.3, -1, 0, .4, 2.5, 9]) { const y = value(fn, 1.5, -2, 3, x), z = f({ ...R.values(r), x }); if (Number.isNaN(y)) assert.ok(Number.isNaN(z)); else near(z, y, 1e-9 * Math.max(1, Math.abs(y))); }
    assert.equal(r.x, 4); assert.deepEqual(plain(r.ink), [{ color: 2, pts: [[0, 0], [1, 1]] }]);
  }
  const grid = R.convert({ a: 1, b: 1, c: 1, fn: 3, x: 0, ink: [{ mode: 2, color: 0, pts: [[300, 180], [360, 180]] }, { mode: 3, color: 0, pts: [[300, 180], [360, 120]] }] });
  assert.equal(R.rows(grid)[0].kind, 'empty');
  for (const [x, y] of grid.ink[0].pts) near(Math.hypot(x, y), 2);
  assert.deepEqual(plain(grid.ink[1].pts), [[0, 0], [2, 0], [2, 2], [0, 0]]);
});

test('retci: vrste zapisa, pozivi drugih funkcija, klizači i poruke', () => {
  const r = calc(['y = a x^2', "f'(x) + k", 'x^2 + y^2 = 9', { k: 1, s: 'cos t', y: 'sin t' }, { k: 2, s: '1 + cos φ' }, '2x+*3']);
  assert.deepEqual(plain(R.rows(r).map((q) => q.kind)), ['fn', 'fn', 'imp', 'par', 'pol', 'bad']);
  assert.deepEqual(plain(r.par.map((p) => p.n).sort()), ['a', 'k']);
  const e = R.rows(r)[5]; assert.ok(e.error); assert.equal(e.at, 3, 'mjesto pogreške');
  r.par.find((p) => p.n === 'a').v = 3; r.fns[5].s = '';
  near(I.compile(R.rows(r)[1].raw)({ ...R.values(r), x: 2, k: 1 }), 13);
  r.fns[1].s = 'x'; R.syncParameters(r); assert.deepEqual(plain(r.par.map((p) => [p.n, p.v])), [['a', 3]], 'klizač nestaje sa slovom, ostali čuvaju vrijednost');
  assert.equal(R.rows(calc(['ako(x<0; x+2; x<=3; (x-1)^2; 4)']))[0].kind, 'fn', 'znak <= nije jednadžba');
  for (const [, s, k = 0, y = '', t0 = '0', t1 = '1'] of exports.matematika14.EXAMPLES) assert.notEqual(R.rows(calc([{ s, k, y, t0, t1 }]))[0].kind, 'bad', s);
  assert.match(R.rows(calc(['x + y']))[0].error, /jednadžbi/);
  assert.match(R.rows(calc(['g(x)+1', 'f(x)']))[0].error, /./, 'kružno pozivanje nije moguće');
});

test('tangenta i normala: obična, vodoravna, okomita i nederivabilna točka', () => {
  const at = (s, x) => R.point(calc([s], { x }));
  const p = at('x^2', 3); assert.equal(I.plain(p.tangent), '6x − 9'); assert.equal(I.plain(p.normal), '−x/6 + 19/2');
  const top = at('4 - x^2', 0); assert.equal(I.plain(top.tangent), '4'); assert.ok(top.normalX && !top.normal);
  assert.ok(at('cbrt(x)', 0).vertical); assert.match(at('|x|', 0).note, /nije derivabilna/); assert.match(at('ln x', -1).note, /nije definirana/);
  assert.equal(I.plain(at('ako(x<0; x+2; x<=3; (x-1)^2; 4)', 2).tangent), '2x − 3', 'po dijelovima: vrijedi samo grana u kojoj je točka');
  const n = at('e^x', 0); assert.equal(I.plain(n.tangent), 'x + 1');
});

test('tangenta je oblika y = kx + l, a dugi točni zapis zamjenjuju decimalni brojevi', () => {
  const at = (s, x) => R.point(calc([s], { x })), k = 1 / (2 * Math.cos(2) ** 2), t = at('tg(x)/2', 2);
  assert.equal(I.plain(t.tangent), `${String(+k.toPrecision(6)).replace('.', ',')}x − ${String(+(2 * k - Math.tan(2) / 2).toPrecision(6)).replace('.', ',')}`); assert.ok(t.rounded);
  assert.equal(I.plain(at('x^3/3', 1).tangent), 'x − 2/3'); assert.equal(at('x^2', 3).rounded, false);
  assert.equal(I.plain(at('x', 5).tangent), 'x'); assert.equal(I.plain(at('5', 1).tangent), '5');
});

// Isti zapis g mora dati novu sliku i novo ispitivanje čim se promijeni ono što poziva. Svjež račun je onaj iz novog konteksta.
test('promjena funkcije f odmah mijenja sve što je poziva', () => {
  const fresh = loadModules().exports.racun14, shape = (Q, r) => { const c = sheet(), q = Q.tour(r); Q.paint(c.c, r); return plain({ p: c.points, t: c.texts, q: q.error || { z: q.zeros, e: q.extrema, m: q.monotone, l: q.lines, w: q.warnings } }); };
  const rows = ["f'(x)", 'f(x-1)', 'y^2 = f(x)', { k: 1, s: 't', y: 'f(t)', t0: '-3', t1: '3' }, { k: 2, s: 'f(t)', t0: '0', t1: '2π' }];
  for (const g of rows) for (const tool of [0, 1, 5]) {
    const o = { sel: 1, tool, x: 1 }, r = calc(['tg(x)/2', g], o), before = shape(R, r);
    r.fns[0].s = 'x^2-1'; R.syncParameters(r);
    const after = shape(R, r); assert.notDeepEqual(after, before, 'slika se promijenila'); assert.deepEqual(after, shape(fresh, plain(r)));
    const p = calc(['k sin(x)', g], o); shape(R, p); p.par.find((q) => q.n === 'k').v = 3; R.setMoving(true); R.paint(sheet().c, p); R.setMoving(false);
    assert.deepEqual(shape(R, p), shape(fresh, plain(p)), 'klizač unutar f');
  }
  const h = calc(['x', 'f(x)^2', 'g(x)+1'], { sel: 2, tool: 1 }); shape(R, h); h.fns[0].s = 'x-2'; assert.deepEqual(shape(R, h), shape(fresh, plain(h)), 'posredni poziv');
});

test('integral, površina između krivulja, Taylor, limes i sjecišta', () => {
  const a = R.integral(calc(['x^2'], { tool: 2, a: '0', b: '3' })); near(a.v, 9); assert.equal(I.plain(a.exact), '9'); assert.equal(I.plain(a.F), 'x³/3');
  const b = R.integral(calc(['x', 'x^2'], { tool: 2, a: '0', b: '1', with: 1 })); near(b.v, 1 / 6); near(b.area, 1 / 6);
  const c = R.integral(calc(['sin x'], { a: '0', b: '2π' })); near(c.v, 0); near(c.area, 4);
  assert.match(R.integral(calc(['1/x'], { a: '-1', b: '1' })).error, /nepravi integral/);
  assert.equal(R.integral(calc(['e^(-x^2)'], { a: '0', b: '1' })).F, null, 'nema elementarne primitivne funkcije');
  assert.equal(I.plain(R.taylor(calc(['cos x'], { x0: '0', n: 4 })).raw), '1 − x²/2 + x⁴/24');
  near(R.limits(calc(['sin(x)/x'], { lim: '0' })).both.v, 1); assert.equal(R.limits(calc(['|x|/x'], { lim: '0' })).both, undefined);
  near(R.limits(calc(['(1+1/x)^x'], { lim: '+∞' })).one.v, Math.E, 1e-6);
  const k = R.crossings(calc(['x^2', 'x + 2'])); assert.deepEqual(plain(k.points.map((p) => +p.x.toFixed(9))), [-1, 2]);
  assert.match(R.crossings(calc(['x'])).error, /dvije funkcije/);
  assert.match(R.point(calc(['x^2 + y^2 = 1'])).error, /y = f\(x\)/);
});

test('primitivna funkcija: derivacija vraća polaznu funkciju, a bez pravila nema odgovora', () => {
  for (const s of ['x^2-3x+2', 'x e^x', 'x^2 sin x', 'ln x', 'x/(x^2+1)', '1/(x^2-4)', '1/(x^2+2x+5)', '√(4-x^2)', '1/√(x^2+1)', 'sin²x', 'sin²x cos x', 'tg x', 'e^x sin(2x)', 'arctg x', '(x^3+1)/(x-2)', '2^x', '(2x+1)^5']) {
    const f = I.parse(s), F = I.antiderivative(f); assert.ok(F, s);
    const g = I.compile(F), h = I.compile(f);
    for (const x of [.31, .77, 1.4]) near((g({ x: x + 1e-5 }) - g({ x: x - 1e-5 })) / 2e-5, h({ x }), 1e-6 * Math.max(1, Math.abs(h({ x }))));
  }
  for (const s of ['e^(-x^2)', 'sin(x)/x', '1/ln x', 'x^x']) assert.equal(I.antiderivative(I.parse(s)), null, s);
});

test('matrice: ishod s koracima, sustavi i razumljive poruke', () => {
  const m = (o) => R.compute({ ...R.matrix(), ...o });
  const s = m({}); assert.equal(s.kind, 'one'); assert.equal(s.steps.length > 3, true);
  assert.equal(m({ op: 6, A: [['1', '2'], ['3', '4']] }).value, '−2');
  assert.match(m({ op: 7, A: [['1', '2'], ['2', '4']] }).lines[0], /nema inverznu/);
  assert.match(m({ A: [['1', '2'], ['2', '4']], b: ['1', '3'] }).lines[0], /nema rješenja: redak 2/);
  assert.match(m({ A: [['1', '2'], ['2', '4']], b: ['1', '2'] }).lines[0], /Beskonačno mnogo rješenja \(1 parametar\)/);
  assert.match(m({ op: 0, A: [['1']] }).error, /istog oblika/); assert.match(m({ A: [['a']] , b: ['1'] }).error, /Matrica A\. Redak 1, stupac 1/);
});

test('crtanje: svaki alat i svaka vrsta zapisa bez NaN, skok i pol se ne spajaju', () => {
  const list = ['(x^2-1)/(x-2)', 'x^2+y^2=16', 'ako(x<0; -1; 1)', 'ln x', { k: 1, s: 't - sin t', y: '1 - cos t' }, { k: 2, s: '1/cos t' }];
  for (let tool = 0; tool < 7; tool++) for (const sel of [0, 2, 3]) paint(calc(list, { tool, sel, pi: tool % 2 === 1 }));
  for (let op = 0; op < 11; op++) for (const step of [0, 200]) paint({ ...R.initial(), tab: 1, mat: { ...R.matrix(), op, step } });
  paint({ ...R.initial(), tab: 1, mat: { ...R.matrix(), A: [['?']] } });
  const steps = []; const c = sheet(); let last = null;
  const own = new Proxy(c.c, { get: (t, k) => k === 'moveTo' ? (x, y) => { last = [x, y]; } : k === 'lineTo' ? (x, y) => { steps.push([last, [x, y]]); last = [x, y]; } : t[k] });
  R.paint(own, calc(['1/x'], { names: false, tool: 6 }));
  assert.equal(steps.filter(([p, q]) => p[0] < 299.9 && q[0] > 300.1 && p[1] !== q[1]).length, 0, 'grane 1/x nisu spojene');
});

test('LaTeX i tekstualni opis odgovaraju onome što je na slici', () => {
  assert.deepEqual(plain(R.latex(calc(['x^2/2'], { x: 1, tool: 0 }))), ['f(x) = \\frac{x^{2}}{2}', "f'(x) = x", 't\\colon\\ y = x - \\frac{1}{2}', 'n\\colon\\ y = -x + \\frac{3}{2}']);
  assert.match(R.latex(calc(['x^2'], { tool: 2, a: '0', b: '1' })).at(-1), /^\\int_\{0\}\^\{1\} f\(x\)\\,dx = \\frac\{1\}\{3\} \\approx 0\.33333/);
  const d = R.describe(calc(['1/x'])); assert.match(d.title, /f\(x\) = 1\/x/); assert.equal(d.rows.length, 9); assert.equal(d.rows[4][1], 'nije definirano');
  assert.equal(R.describe(calc([''])).title, 'Prazna koordinatna mreža.');
  assert.match(R.describe({ ...R.initial(), tab: 1 }).title, /Jedinstveno rješenje/);
});

test('Moj postupak: sprema se samo upisano, stari zapisi vrijede, slika i opis nemaju presuda', () => {
  const old = R.initial();
  assert.equal(old.steps, undefined);
  assert.ok(R.valid(old), 'zapis bez postupka vrijedi kao prije');
  assert.ok(!R.valid({ ...old, tab: 2 }), 'treći dio traži postupak');
  const r = { ...R.initial(), tab: 2, steps: { kind: 1, task: 'x^2 = 6x', given: '', lines: ['x = 6', ''] } };
  assert.ok(R.valid(r) && R.valid({ ...r, tab: 0 }));
  for (const bad of [{ kind: 8 }, { kind: 1.5 }, { task: 'x'.repeat(401) }, { given: 5 }, { lines: [] }, { lines: Array(41).fill('x') }, { lines: [null] }]) assert.ok(!R.valid({ ...r, steps: { ...r.steps, ...bad } }), JSON.stringify(bad).slice(0, 40));
  assert.deepEqual(plain(R.describe(r)), { title: 'Postupak za zadatak: x^2 = 6x.', head: ['Redak', 'Zapis'], rows: [['1', 'x = 6']] });
  assert.equal(R.latex(r).length, 0);
  const c = sheet(); R.paint(c.c, r);
  const texts = c.texts.map((t) => (typeof t === 'string' ? t : t.t ?? t[0]));
  assert.ok(texts.includes('x = 6'));
  assert.ok(!/slijedi/i.test(texts.join(' ')));
  assert.equal(exports.koraci14.LINES, 40); assert.equal(exports.koraci14.CHARS, 400); assert.equal(exports.koraci14.KINDS.length, 8);
});

test('Moj postupak: primjeri s pogreškom doista imaju pogrešku, a svaka vrsta ima uputu', () => {
  const P = exports.postupak14, K = exports.koraci14;
  for (const [name, kind, task, lines] of P.EXAMPLES) assert.notEqual(K.check({ kind, task, lines }).first, null, name);
  for (const [kind] of K.KINDS) { assert.equal(P.HELP[kind].length, 2); assert.equal(K.check({ kind, task: P.HELP[kind][0], lines: [''] }).task, null, kind); }
});

test('vrijednost u polu nije broj, a velika stvarna vrijednost ostaje', () => {
  const at = (f, x) => R.point(calc([f], { x })), H = Math.PI / 2;
  for (const [f, x] of [['tg x', H], ['tg x', -5 * H], ['1/cos x', H], ['sec x', 3 * H], ['ctg x', Math.PI], ['csc x', 2 * Math.PI], ['1/(x^2-2)', Math.SQRT2], ['(x^2-2)^(-2)', Math.SQRT2], ['3 + 1/(x^2-3)', Math.sqrt(3)], ['x/(5x^2-1)', Math.sqrt(.2)]]) {
    const o = at(f, x); assert.ok(Number.isNaN(o.y), `${f} u ${x}: ${o.y}`); assert.match(o.note, /nije definirana/);
  }
  for (const [f, x, y] of [['tg x', 1.5707963, 1 / (H - 1.5707963)], ['tg x', 1.57079632679, 1 / (H - 1.57079632679)], ['1/(x^2-2)', 1.4142135623731, 1 / (1.4142135623731 ** 2 - 2)], ['1/x', 1e-20, 1e20], ['1/x^2', 1e-8, 1e16], ['1/(3x-1)', .333333333333333, 1 / (3 * .333333333333333 - 1)],
    ['e^x', 50, Math.exp(50)], ['x^9', 1e3, 1e27], ['10^12 x', 3, 3e12], ['1/(x-1)', 1 + 2 ** -40, 2 ** 40]]) near(at(f, x).y / y, 1, 1e-4); // π/2 je u zapisu poznat na 6e-17
  const r = calc(['1/(x^2-2)'], { lim: 'sqrt(2)', from: 'sqrt(2)', to: '3', by: '1' });
  assert.ok(Number.isNaN(R.limits(r).y)); assert.ok(Number.isNaN(R.table({ ...calc(['tg x']), from: 'π/2', to: '2', by: '1' }).rows[0][1]));
});

test('tablica: korak koji prolazi kroz 0 daje točno 0, pa 1/x ondje nije definirana', () => {
  const t = R.table({ ...calc(['1/x']), from: '-0,3', to: '0,3', by: '0,1' });
  assert.equal(t.rows[3][0], 0); assert.ok(Number.isNaN(t.rows[3][1]), String(t.rows[3][1]));
});
