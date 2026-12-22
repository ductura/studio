// Računski dio studija matematike: izraz14 (unos, derivacija, Taylor), analiza14 (nultočke, ekstremi, limesi, integral)
// i matrice14 (točni razlomci). Referentne brojke su iz SymPyja i mpmatha: test/pomocno/matematika14.py ih ispisuje u
// test/fixtures/matematika14.json, a studio ih ovdje mora ponoviti. Vrijednosti upisane rukom su udžbenički identiteti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const I = exports.izraz14, A = exports.analiza14, M = exports.matrice14;
const ref = JSON.parse(readFileSync(new URL('./fixtures/matematika14.json', import.meta.url), 'utf8'));
const plain = (o) => JSON.parse(JSON.stringify(o));
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} umjesto ${b}`);
const value = (s, o = {}) => I.compile(I.parse(s))(o);
const d = (s) => I.plain(I.derivative(I.parse(s)).raw);
const error = (s, o) => { try { I.parse(s, o); } catch (e) { assert.ok(e instanceof I.MathError, `${s}: ${e.stack}`); return e; } assert.fail(`${s}: nema poruke`); };

test('unos: decimalni zarez i točka, množenje bez znaka, prednost operacija', () => {
  const cases = [['0,5x', 3, 1.5], ['0.5x', 3, 1.5], ['2x^2-3x+1', 2, 3], ['-x^2', 3, -9], ['2^-x', 2, .25], ['2^3^2', 0, 512], ['3(x+1)(x-1)', 2, 9], ['x(x+1)', 2, 6],
    ['1/2x', 4, 2], ['6:2', 0, 3], ['x²+x³', 2, 12], ['5−x·2', 1, 3], ['2**3', 0, 8], ['X^2', 3, 9], ['|x-5|', 2, 3], ['2|x|x', -2, -8], ['√(x)+√4', 9, 5], ['-(-x)', 4, 4], ['[x+1](2)', 1, 4]];
  for (const [s, x, y] of cases) close(value(s, { x }), y, 1e-14, s);
});

test('unos: funkcije s hrvatskim i engleskim nazivima, bez zagrade i s potencijom', () => {
  const s = Math.sin, c = Math.cos;
  const cases = [['sin 2x', s(1.4)], ['sin x cos x', s(.7) * c(.7)], ['sin^2 x', s(.7) ** 2], ['sin²(x)', s(.7) ** 2], ['sin(x)^2', s(.7) ** 2], ['tg x', Math.tan(.7)], ['tan x', Math.tan(.7)], ['ctg x', c(.7) / s(.7)],
    ['arctg x', Math.atan(.7)], ['arcsin(x)', Math.asin(.7)], ['sh x+ch x', Math.exp(.7)], ['ln x', Math.log(.7)], ['log x', Math.log10(.7)], ['log(2; 8)', 3], ['log(2, 8)', 3], ['log2(8)', 3], ['e^x', Math.exp(.7)],
    ['exp(x)', Math.exp(.7)], ['2πx', 2 * Math.PI * .7], ['2pi x', 2 * Math.PI * .7], ['sin(30°)', .5], ['cbrt(-8)', -2], ['root(3; -27)', -3], ['max(1; 2; x)', 2], ['min(x; 3)', .7], ['sgn(-x)', -1], ['floor(2,7)+ceil(2,1)', 5],
    ['√2x', Math.SQRT2 * .7], ['³√8 x', 1.4], ['x⁻²', 1 / .49], ['ako(x<0; -1; x<1; 5; 9)', 5], ['ako(0<=x<0,5; 1; 2)', 2], ['SIN(x)', s(.7)], ['xsin(x)', .7 * s(.7)]];
  for (const [t, y] of cases) close(value(t, { x: .7 }), y, 1e-14, t);
  close(value('A sin(b x+c)', { A: 3, b: 2, c: 1, x: .7 }), 3 * s(2.4), 1e-14, 'slobodni parametri');
  assert.deepEqual([...I.symbols(I.parse('a sin(bx+c)+π e^x'))].sort(), ['a', 'b', 'c', 'x']);
});

test('unos: pozivi drugih funkcija i njihovih derivacija', () => {
  const funcs = { f: I.parse('x^3'), g: I.parse('ln x') };
  assert.equal(I.compile(I.parse('f(x-1)+2', { funcs }))({ x: 3 }), 10);
  assert.equal(I.compile(I.parse("f'(x)", { funcs }))({ x: 2 }), 12);
  assert.equal(I.compile(I.parse("f''(2x)", { funcs }))({ x: 1 }), 12);
  assert.equal(I.plain(I.derivative(I.parse('f(x^2)', { funcs })).raw), '6x⁵');
  // derivacija postoji samo gdje i funkcija: ln'(x) = 1/x nije graf za x < 0
  assert.ok(Number.isNaN(I.compile(I.parse("g'(x)", { funcs }))({ x: -2 })));
});

test('broj e uz broj: samo zapis poput 1e-3 je dvosmislen', () => {
  const e = Math.E;
  for (const [s, v] of [['2e', 2 * e], ['2e^x', 2 * e ** 3], ['e^x', e ** 3], ['2e^-3', 2 * e ** -3], ['2e-x', 2 * e - 3], ['2e + 1', 2 * e + 1], ['1·e − 3', e - 3], ['1·e-3', e - 3], ['1e - 3', e - 3], ['1·10^(-3)', .001], ['2,5·10^4', 25000], ['2·e·3', 6 * e], ['x e-3', 3 * e - 3], ['2ex', 6 * e]]) close(value(s, { x: 3 }), v, 1e-14, s);
});

test('pogrešan unos daje hrvatsku poruku i mjesto pogreške', () => {
  const cases = [['', /Upiši izraz/], ['(x+1', /Nedostaje zatvorena zagrada/, 0], ['x+1)', /Višak zatvorene zagrade/, 3], ['x+', /nedovršen/], ['x2', /x\^2/, 1], ['3 4', /nedostaje znak/, 2], ['sim(x)', /Ne poznajem naziv „sim”/, 0],
    ['sin', /nedostaje argument/, 0], ['max(1,2)', /Zarez između znamenki je decimalni/], ['f(x)', /f još nije zadana/], ['sin^-1(x)', /arcsin/], ['x $ 2', /Znak „\$” ne razumijem/, 2], ['\\frac{1}{x}', /LaTeX/], ['x*/2', /Ovdje ne može stajati „\/”/, 2],
    ['()', /Zagrada je prazna/], ['x=2', /Znak =/, 1], ['x<2', /ako\(/, 1], ['|x', /drugi znak \|/, 0], ['x,', /Zarez/], ['x'.repeat(401), /predug/], ['('.repeat(100) + 'x', /previše|presložen/], ['ako(x;1)', /uvjet/],
    ['1e-3', /Zapis „1e-3” nije jednoznačan. Za potenciju broja 10 piši 1·10\^\(-3\), a za broj e piši 1·e − 3\./, 0], ['x + 2,5E+4', /2,5·10\^4, a za broj e piši 2,5·e \+ 4/, 4], ['2e3', /2·10\^3, a za broj e piši 2·e·3/, 0], ['1e−3', /1·10\^\(-3\)/, 0]];
  for (const [s, re, at] of cases) {
    const e = error(s);
    assert.match(e.message, re, s);
    if (at !== undefined) assert.equal(e.at, at, `mjesto pogreške u „${s}”`);
    assert.doesNotMatch(e.message, /—|undefined|NaN/);
  }
});

test('ispis: LaTeX i običan zapis', () => {
  const cases = [['(x^2-1)/(x+1)', '\\frac{x^{2} - 1}{x + 1}', '(x² − 1)/(x + 1)'], ['0,5x^2', '0.5x^{2}', '0,5x²'], ['sqrt(x+1)', '\\sqrt{x + 1}', '√(x + 1)'], ['sin^2 x', '\\sin^{2}(x)', 'sin²(x)'], ['tg(x)', '\\operatorname{tg}(x)', 'tg(x)'],
    ['e^(-x)', 'e^{-x}', 'e^(−x)'], ['2pi x', '2\\pi\\,x', '2π x'], ['(x+1)^2', '(x + 1)^{2}', '(x + 1)²'], ['1/(2x)', '\\frac{1}{2x}', '1/(2x)'], ['x-(x-1)', 'x - (x - 1)', 'x − (x − 1)'], ['log(2;x)', '\\log_{2}(x)', 'log₂(x)'], ['cbrt(x)', '\\sqrt[3]{x}', '³√x'], ['|x|', '\\left|x\\right|', '|x|'], ['((ln x)^3)^2', '\\left(\\ln^{3}(x)\\right)^{2}', '(ln³(x))²'], ['x*(3/x)', 'x \\cdot \\frac{3}{x}', 'x · 3/x']];
  for (const [s, tex, text] of cases) { const r = I.parse(s); assert.equal(I.latex(r), tex); assert.equal(I.plain(r), text); }
});

test('ispis vraća isti izraz: ponovno upisan običan zapis ima iste vrijednosti', () => {
  for (const [s, rows] of ref.derivatives) {
    const again = I.plain(I.parse(s)).replace('₂(', '2(');
    for (const [x] of rows) close(value(again, { x }), value(s, { x }), 1e-12, `${s} -> ${again} u ${x}`);
  }
});

test('derivacije: pojednostavljeni oblici iz udžbenika', () => {
  const cases = { 'x^3-3x': '3x² − 3', '(x^2-1)/(x-1)': '1', 'x/(x^2+1)': '(1 − x²)/(x² + 1)²', 'x e^x': 'e^x (x + 1)', 'x ln x': 'ln(x) + 1', 'ln|x|': '1/x', 'tg x': '1/cos²(x)', 'arctg x': '1/(x² + 1)', 'sin^2 x+cos^2 x': '0',
    'sqrt(1-x^2)': '−x/√(1 − x²)', 'ln(x+sqrt(x^2+1))': '1/√(x² + 1)', '(x-1)/(x+1)': '2/(x + 1)²', 'x^x': 'x^x (ln(x) + 1)', 'log x': '1/(x ln(10))', '5': '0', 'a x^2+b': '2a x' };
  for (const [s, y] of Object.entries(cases)) assert.equal(d(s), y, s);
});

test('derivacije (prva i druga) u 125 točaka jednake su SymPyju', () => {
  assert.ok(ref.derivatives.length >= 25);
  for (const [s, rows] of ref.derivatives) {
    const r = I.parse(s), f = [r, I.derivative(r).raw, I.derivative(r, 'x', 2).raw].map((q) => I.compile(q));
    for (const [x, ...y] of rows) y.forEach((v, k) => close(f[k]({ x }), v, 1e-9, `${s}, ${k}. derivacija u ${x}`));
  }
});

test('Taylorov polinom: koeficijenti kao u SymPyju, točni razlomci gdje postoje', () => {
  for (const [s, a, n, coef] of ref.taylor) {
    const t = I.taylor(I.parse(s), I.parse(a), n);
    coef.forEach((v, k) => { close(t.coef[k], v, 1e-10, `${s} oko ${a}, koeficijent ${k}`); if (t.exact) close(I.compile(t.exact[k])({}), v, 1e-10, `${s}: točan oblik ${k}`); });
  }
  const text = (s, a, n) => I.plain(I.taylor(I.parse(s), I.parse(a), n).raw);
  assert.equal(text('sin x', '0', 7), 'x − x³/6 + x⁵/120 − x⁷/5040');
  assert.equal(text('ln x', '1', 3), '(x − 1) − (x − 1)²/2 + (x − 1)³/3');
  assert.equal(text('e^x', '0', 4), '1 + x + x²/2 + x³/6 + x⁴/24');
  for (const [s, a] of [['ln x', '0'], ['|x|', '0'], ['1/x', '0'], ['sqrt(x)', '0'], ['ln x', '-1'], ['floor(x)', '2']]) assert.throws(() => I.taylor(I.parse(s), I.parse(a), 3), (e) => e instanceof I.MathError, `${s} u ${a}`);
});

test('limesi kao u SymPyju; bez pouzdanog rezultata nema brojke', () => {
  const side = { inf: Infinity, '-inf': -Infinity };
  for (const [s, a, dir, v] of ref.limits) {
    const q = A.limit(I.parse(s), {}, side[a] ?? a, dir === '+' ? 1 : -1);
    if (side[v]) assert.equal(q.inf, Math.sign(side[v]), `${s} u ${a}${dir}: ${JSON.stringify(q)}`);
    else { assert.notEqual(q.v, undefined, `${s} u ${a}: ${JSON.stringify(q)}`); close(q.v, v, 1e-8, `${s} u ${a}${dir}`); }
  }
  for (const [s, a] of [['sin(1/x)', 0], ['sin x', Infinity], ['cos(x)^2', -Infinity], ['1/ln x', Infinity], ['(-1)^floor(1/x)', 0]]) assert.equal(A.limit(I.parse(s), {}, a, 1).unknown, true, `${s} nema (pouzdanog) limesa`);
  assert.equal(A.limit(I.parse('ln x'), {}, 0, -1).none, true, 'lijevo od 0 logaritam nije definiran');
});

test('nultočke, ekstremi i točke infleksije na [-10, 10] kao u SymPyju', () => {
  for (const [s, zeros, extrema, inflections] of ref.study) {
    const q = A.study(I.parse(s), {}, -10, 10);
    const same = (a, b, what) => { assert.equal(a.length, b.length, `${s}, ${what}: ${a} umjesto ${b}`); a.forEach((v, i) => close(v, b[i], 1e-9, `${s}, ${what}`)); };
    same(q.zeros, zeros, 'nultočke');
    same(q.extrema.map((e) => e.x), extrema.map((e) => e[0]), 'ekstremi');
    same(q.extrema.map((e) => e.y), extrema.map((e) => e[1]), 'vrijednosti ekstrema');
    assert.deepEqual([...q.extrema.map((e) => e.kind)], extrema.map((e) => e[2]), s);
    same(q.inflections.map((e) => e.x), inflections, 'infleksije');
  }
});

test('prekidi: pol, rupa, skok i rub domene razlikuju se i ne proglašavaju nultočkom', () => {
  const kinds = (s) => A.study(I.parse(s), {}, -10, 10).breaks.filter((q) => q.kind !== 'smooth').map((q) => [q.kind, +q.x.toFixed(9), q.y === undefined || Number.isNaN(q.y) ? null : +q.y.toFixed(9)]);
  const r2 = 1.414213562;
  const cases = [['1/x', [['pole', 0, null]]], ['1/(x^2-2x+1)', [['pole', 1, null]]], ['(x^2-1)/(x-1)', [['hole', 1, 2]]], ['sin(x)/x', [['hole', 0, 1]]], ['(x^3-2x)/(x^2-2)', [['hole', -r2, -r2], ['hole', r2, r2]]], ['ln x', [['pole', 0, null]]],
    ['x ln x', [['edge', 0, 0]]], ['sqrt(x^2-2)', [['edge', -r2, 0], ['edge', r2, 0]]], ['|x|/x', [['jump', 0, null]]], ['sgn x', [['jump', 0, 0]]], ['ako(x<1; x; x+2)', [['jump', 1, 3]]], ['sin(1/x)', [['wild', 0, null]]], ['x^2-4', []], ['|x-1|', []]];
  for (const [s, y] of cases) assert.deepEqual(plain(kinds(s)), y, s);
  const st = (s) => A.study(I.parse(s), {}, -10, 10);
  assert.deepEqual([...st('1/x').zeros], []); // promjena predznaka kroz pol
  assert.deepEqual([...st('(x^2-1)/(x-1)').zeros], [-1]);
  assert.equal(st('x ln x').zeros.length, 1, 'u x = 0 funkcija nije definirana');
  assert.equal(st('sqrt(x^2-2)').zeros.length, 2);
  assert.deepEqual(plain(st('max(0;x)').zeroSpans), [[-10, 0]]);
  assert.equal(st('(tg(2x))^x').zeros.filter((x) => x < 0).length, 0, 'nula s negativnim eksponentom nije nultočka');
  assert.equal(st('sin(2x)-2 sin x cos x').extrema.length, 0, 'šum zaokruživanja nije ekstrem');
  assert.equal(st('tg x').breaks.length, 6);
  assert.deepEqual([...st('|x^2-4|').extrema.map((e) => e.kind)], ['min', 'max', 'min']);
  assert.match(st('1/sin(3^x)').warnings.join(' '), /Suzi prikaz/, 'prebrza funkcija: popis se ne predstavlja kao potpun');
  assert.match(st('sin(1/x)').warnings.join(' '), /nepotpuni/);
});

test('nultočke: gusto poredane, dvostruke i s parametrima', () => {
  const z = (s, v = {}) => [...A.study(I.parse(s), v, -10, 10).zeros];
  assert.deepEqual(z('(x-1/3)^2'), [1 / 3]);
  assert.deepEqual(z('x^2-20x+100'), [10]);
  const pair = z('(x-1,2)(x-1,2003)'); assert.equal(pair.length, 2); close(pair[0], 1.2, 1e-12, 'prva'); close(pair[1], 1.2003, 1e-12, 'druga');
  const sines = z('sin(20x)'); assert.equal(sines.length, 127); sines.forEach((x, i) => close(x, (i - 63) * Math.PI / 20, 1e-12, 'kπ/20'));
  assert.deepEqual(z('a x^2+b x+c', { a: 2, b: -6, c: 4 }), [1, 2]);
});

test('asimptote i parnost', () => {
  const as = (s) => plain(A.asymptotes(A.study(I.parse(s), {}, -10, 10)));
  assert.deepEqual(as('(x^2+1)/(x-1)'), [{ x: 1 }, { k: 1, l: 1, side: 1 }, { k: 1, l: 1, side: -1 }]);
  assert.deepEqual(as('(2x+1)/(x-3)'), [{ x: 3 }, { k: 0, l: 2, side: 1 }, { k: 0, l: 2, side: -1 }]);
  assert.deepEqual(as('x^2'), []); assert.deepEqual(as('sin x'), []); assert.deepEqual(as('ln x'), [{ x: 0 }]);
  const p = (s) => A.parity(I.parse(s), {});
  assert.equal(p('x^2 cos x'), 'parna'); assert.equal(p('x^3-sin x'), 'neparna'); assert.equal(p('x^2+x'), ''); assert.equal(p('ln x'), '');
});

test('određeni integral jednak je mpmathu, a navedena pogreška nije premala', () => {
  for (const [s, a, b, v] of ref.integrals) {
    const q = A.integral(I.parse(s), {}, a, b);
    assert.ok(Math.abs(q.v - v) <= Math.max(q.err, 1e-15) * 4, `${s}: ${q.v} ± ${q.err} umjesto ${v}`);
    assert.ok(q.err < 1e-9, `${s}: pogreška ${q.err}`);
    close(A.integral(I.parse(s), {}, b, a).v, -v, 1e-9, `${s}: zamijenjene granice`);
  }
  close(A.integral(I.parse('x^3'), {}, -1, 1).area, .5, 1e-12, 'površina nije isto što i integral');
  assert.match(A.integral(I.parse('1/x'), {}, -1, 1).error, /nepravi integral/);
  assert.match(A.integral(I.parse('1/x^2'), {}, 0, 1).error, /nepravi integral/);
  assert.match(A.integral(I.parse('sqrt(x)'), {}, -1, 1).error, /nije definirana/);
});

test('crtanje: krivulja se ne spaja preko pola, skoka ni rupe domene', () => {
  const view = { w: 600, h: 360, y0: -6, y1: 6 };
  const runs = (s, a = -10, b = 10) => { const g = A.bind(I.parse(s)); return A.trace(g, A.breaks(g, a, b), a, b, view); };
  assert.equal(runs('1/x').length, 2); assert.equal(runs('tg x').length, 7); assert.equal(runs('x^2').length, 1); assert.equal(runs('floor(x)', -2.5, 2.5).length, 6);
  const [r] = runs('sqrt(x-1)'); assert.equal(runs('sqrt(x-1)').length, 1); assert.deepEqual([...r[0]], [1, 0], 'krivulja počinje točno na rubu domene');
  assert.equal(runs('sqrt(x^2-4)').length, 2);
  for (const [s, x] of [['1/x', 0], ['1/(x-2)^2', 2]]) for (const run of runs(s)) assert.ok(run.every((p) => p[0] >= x - 1e-9) || run.every((p) => p[0] <= x + 1e-9), s);
  const circle = A.contour((x, y) => x * x + y * y - 9, { x0: -10, x1: 10, y0: -6, y1: 6 });
  assert.ok(circle.length > 60); for (const p of circle.flat()) close(Math.hypot(...p), 3, 1e-3, 'kružnica');
  assert.equal(A.contour((x, y) => 1 / (x - y / 3 - .01), { x0: -10, x1: 10, y0: -6, y1: 6 }).length, 0, 'prolaz kroz beskonačnost nije krivulja');
});

test('brojevi: hrvatski zapis i prepoznati točni oblici', () => {
  assert.deepEqual([1 / 3, -0, 1234567, 1e-7, -2.5, 3e12, 1e-14].map((v) => A.number(v)), ['0,333333', '0', '1234567', '1 · 10⁻⁷', '−2,5', '3 · 10¹²', '0']);
  assert.deepEqual([1 / 3, Math.SQRT2, -Math.PI / 2, Math.sqrt(3) / 2, 3, .12345678, Math.E, 2 * Math.sqrt(5) / 5].map(A.closed), ['1/3', '√2', '−π/2', '√3/2', '', '', '', '2√5/5']);
});

const T = (R) => plain(R.map((r) => r.map((a) => M.text(a).replace('−', '-'))));
test('matrice: zbroj, umnožak, determinanta, inverz i rang jednaki su SymPyju (do 5 × 5)', () => {
  assert.equal(ref.matrices.square.length, 10);
  for (const q of ref.matrices.square) {
    const a = M.parse(q.A), b = M.parse(q.B), n = q.A.length;
    assert.deepEqual(T(M.sum(a, b)), q.sum); assert.deepEqual(T(M.product(a, b)), q.product);
    assert.equal(M.text(M.determinant(a).value).replace('−', '-'), q.det);
    assert.equal(M.rank(a).value, q.rank);
    const inv = M.inverse(a).value;
    if (q.inverse) { assert.deepEqual(T(inv), q.inverse); assert.deepEqual(T(M.product(a, inv)), T(M.power(a, 0)), `A·A⁻¹ = I za n = ${n}`); } else assert.equal(inv, null);
  }
});

test('eliminacija: svaki zapisani korak stvarno vodi iz prethodne matrice u sljedeću', () => {
  for (const q of ref.matrices.systems) {
    let prev = M.parse(q.A).map((r, i) => [...r, M.number(q.b[i])]);
    const s = M.solve(M.parse(q.A), q.b.map(M.number));
    for (const step of s.steps) {
      const m = prev.map((r) => [...r]), r = step.row;
      if (step.kind === 'swap') [m[r], m[step.other]] = [m[step.other], m[r]];
      else if (step.kind === 'scale') m[r] = M.scale(step.by, [m[r]])[0];
      else { const src = +'₁₂₃₄₅'.indexOf(step.text.at(-1)); m[r] = M.sum([m[r]], M.scale(step.by, [m[src]]), -1)[0]; }
      assert.deepEqual(T(step.M), T(m), step.text); prev = step.M;
    }
  }
  assert.deepEqual([...M.determinant(M.parse([['0', '1'], ['2', '3']])).steps.map((s) => s.text)], ['R₁ ↔ R₂']);
  assert.deepEqual([...M.inverse(M.parse([['2', '1'], ['1', '1']])).steps.map((s) => s.text)], ['R₁ → (1/2) · R₁', 'R₂ → R₂ − R₁', 'R₂ → 2 · R₂', 'R₁ → R₁ − (1/2)R₂']);
});

test('linearni sustavi: jedno, nijedno i beskonačno rješenja kao u SymPyju', () => {
  const kinds = new Set();
  for (const q of ref.matrices.systems) {
    const A0 = M.parse(q.A), b = q.b.map(M.number), s = M.solve(A0, b);
    assert.equal(s.kind, q.kind); kinds.add(s.kind);
    if (s.kind === 'none') { assert.equal(s.rankAb, s.rankA + 1); continue; }
    assert.deepEqual(T(s.M), q.rref);
    const col = (v) => v.map((x) => [x]);
    assert.deepEqual(T(M.product(A0, col(s.x))), T(col(b)), 'partikularno rješenje');
    for (const v of s.basis) assert.ok(M.product(A0, col(v)).every((r) => r[0].n === 0n), 'rješenje homogenog sustava');
    assert.equal(s.basis.length, q.A[0].length - s.rankA);
  }
  assert.deepEqual([...kinds].sort(), ['many', 'none', 'one']);
  const s = M.solve(M.parse([['1', '2', '-1']]), [M.number('3')]);
  assert.deepEqual([...M.solutionLines(s)], ['x₁ = 3 − 2t₁ + t₂', 'x₂ = t₁', 'x₃ = t₂']);
  assert.deepEqual([...M.solutionLines(s, true)], ['x_{1} = 3 - 2t_{1} + t_{2}', 'x_{2} = t_{1}', 'x_{3} = t_{2}']);
});

test('matrice: unos i poruke', () => {
  assert.deepEqual(['3', '-2/5', '0,25', '−1.5', '4/8', '+7', '1/-2'].map((s) => M.text(M.number(s))), ['3', '−2/5', '1/4', '−3/2', '1/2', '7', '−1/2']);
  for (const [s, re] of [['', /Prazno polje/], ['a', /nije broj/], ['1/0', /Nazivnik/], ['1,2,3', /nije broj/]]) assert.throws(() => M.number(s), re);
  assert.throws(() => M.parse([['1', '2'], ['x', '1']]), /Redak 2, stupac 1/);
  const a = M.parse([['1', '2', '3'], ['4', '5', '6']]), b = M.parse([['1', '2'], ['3', '4']]);
  assert.throws(() => M.sum(a, b), /istog oblika/); assert.throws(() => M.product(a, b), /broj stupaca/); assert.throws(() => M.determinant(a), /kvadratna/); assert.throws(() => M.inverse(a), /kvadratna/);
  assert.equal(M.latex(b), '\\begin{pmatrix}1 & 2 \\\\ 3 & 4\\end{pmatrix}');
  assert.equal(M.latex(M.parse([['1/2', '3']]), 1), '\\left(\\begin{array}{c|c}\\frac{1}{2} & 3\\end{array}\\right)');
});
