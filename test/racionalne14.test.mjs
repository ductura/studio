// Nultočke uz polove, rupe i skokove. Točni odgovori za slučajne racionalne funkcije su iz SymPyja:
// test/pomocno/racionalne14.py ih ispisuje u test/fixtures/racionalne14.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { izraz14: I, analiza14: A } = loadModules().exports;
const P = Math.PI, HOME = [-10, 10];
const study = (s, [a, b] = HOME) => A.study(I.parse(s), {}, a, b);
const near = (got, want, tol) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) <= tol * Math.max(1, Math.abs(want[i])));

test('nultočke: pol i rupa nisu nultočke, a prave se ne gube', () => {
  const cases = [
    // pol koji u binarnom zapisu nije točan
    ['1/(3x-1)', []], ['(x+1)/(5x-3)', [-1]], ['(x^2-1)/(3x-1)', [-1, 1]], ['(x^2-4)/(2x-1)', [-2, 2]], ['1/x', []], ['(3x-1)^(-2)', []], ['(3x-1)^(-0,5)', []],
    ['1/(3x-1) - 1/(5x-3)', [1]], ['sqrt(3x-1)/(3x-1)', []], ['|3x-1|/(3x-1)', []], ['1/ln(3x)', []], ['(x+1)/(5x-3) - 2', [7 / 9]],
    ['1/cos x', [], [-2 * P, 2 * P]], ['1/sin x', [], [-2 * P, 2 * P]], ['tg(x) - 1', [-7, -3, 1, 5].map((k) => k * P / 4), [-2 * P, 2 * P]], ['tg x', [-2, -1, 0, 1, 2].map((k) => k * P), [-2 * P, 2 * P]],
    // rupa nije u domeni, ni kad je limes u njoj 0
    ['(x^2-1)/(x-1)', [-1]], ['(9x^2-1)/(3x-1)', [-1 / 3]], ['(9x^2-6x+1)/(3x-1)', []], ['(3x-1)^2/(3x-1)', []], ['(x-1/3)^4/(x-1/3)^2', []], ['log(3x-1)/(3x-2)', []], ['(9x^3-24x^2-539x-1210)/(15x^4+85x^3+185x^2+425x+550)', [10]],
    // nultočka između pola i susjedne točke mreže
    ['(x-0,005)/x', [.005]], ['(x-0,0000001)/x', [1e-7]], ['1/x + 1000', [-.001]], ['(x-0,334)/(3x-1)', [.334]], ['(3x-1,00001)/(3x-1)', [1.00001 / 3]], ['(2x^3-4x^2-5x+4)/(3x^2+5x-4)', [-1.2564880255520656, .5989528218678731, 2.657535203684193]],
    // višestruke, iracionalne, na rubu domene i u šiljku
    ['(3x-1)^2', [1 / 3]], ['(3x-1)^3', [1 / 3]], ['27x^3-27x^2+9x-1', [1 / 3]], ['(x^2-2)/(3x-1)', [-Math.SQRT2, Math.SQRT2]], ['10^-20 (x^2-2)', [-Math.SQRT2, Math.SQRT2]],
    ['sqrt(3x-1)', [1 / 3]], ['cbrt(3x-1)', [1 / 3]], ['|3x-1|', [1 / 3]], ['ln(3x-1)', [2 / 3]], ['ln|3x-1|', [0, 2 / 3]], ['10^-10 + sqrt x', []],
    ['ako(x<2; x-1/3; 1/(3x-1))', [1 / 3]], ['ako(x<1/3; 1/(3x-1); x-2)', [2]], ['ako(x<0; -x; x-1)', [1]], ['e^x - 2', [Math.LN2], [-1000, 1000]],
    ['(x-1,2)(x-1,2003)', [1.2, 1.2003]], ['x^3-12x^2+48x-64', [4]], ['(x^3-12x^2+48x-64)/(3x-1)', [4]],
    // vrlo mala vrijednost nije nula
    ['e^(1/x)', [], [-.1, .1]], ['e^(-x^2)', [], [-100, 100]], ['x e^(-x)', [0], [-10, 1000]], ['1/(1+e^x)', [], [-1000, 1000]],
  ];
  for (const [s, want, view] of cases) {
    const q = study(s, view);
    assert.ok(near([...q.zeros], want, 1e-8), `${s}: ${[...q.zeros]} umjesto ${want}`);
    assert.equal(q.zeroSpans.length, 0, `${s}: interval nultočaka`);
  }
  for (const [s, l, r] of [['max(0; 1/(3x-1))', -10, 1 / 3], ['max(0; x)/x', -10, 0], ['ako(x<0; 0; x)', -10, 0]]) assert.ok(near([...study(s).zeroSpans.flat()], [l, r], 1e-8), s);
});

test('nultočke uz pol: šum razlike velikih brojeva nije nultočka', () => {
  for (const [s, view, want] of [['10000 + tg x - tg x', HOME, []], ['1000x + tg x - tg x', [-20, 20], [0]], ['1000x^2 + 1000 + tg x - tg x', [-20, 20], []], ['5 + 1/(3x-1) - 1/(3x-1)', HOME, []]]) assert.ok(near([...study(s, view).zeros], want, 1e-9), `${s}: ${[...study(s, view).zeros]}`);
});

test('nultočke visoke potencije ne gube se podljevom', () => {
  for (const [s, view, x] of [...[24, 30, 40, 50].map((n) => [`(x-0,65)^${n}`, HOME, .65]), ['(x-1/3)^24', [-1, 1], 1 / 3], ['(x-10/3)^50', [-100, 100], 10 / 3], ['(100x-751)^2/(100000x-751001)', HOME, 7.51]]) {
    const q = study(s, view); assert.deepEqual([...q.zeros], [x], s); assert.ok([...q.extrema].some((p) => p.x === x), s); assert.equal(q.warnings.length, 0, s);
  }
});

test('razlomak se navodi kao točan samo kad je dokazan', () => {
  const quartic = '279841x^4+5110140x^3+34993350x^2+106501500x+121550625'; // (23x+105)^4
  let q = study(quartic); assert.deepEqual([...q.zeros], [-105 / 23]); assert.equal(q.rough.size, 0); assert.equal(q.extrema[0].x, -105 / 23);
  q = study('31250x^5+844375x^4+9126000x^3+49316850x^2+133253910x+144020511', [-100, 100]); assert.deepEqual([...q.zeros], [-5.42, -5.4]); assert.ok(!q.zeros.some((x) => q.rough.has(x)));
  // nultočka se od 7/3 razlikuje za 1e-13: decimalni broj, ne razlomak
  q = study('3x-7,0000000000003'); assert.equal(q.zeros.length, 1); assert.ok(q.rough.has(q.zeros[0]));
  // (401x+1000)^4: nazivnik je izvan popisa, pa je vrijednost približna
  q = study('25856961601x^4+257924804000x^3+964806000000x^2+1604000000000x+1000000000000'); assert.equal(q.zeros.length, 1); assert.ok(Math.abs(q.zeros[0] + 1000 / 401) < 1e-3 && q.rough.has(q.zeros[0]));
  for (const s of ['3x-1', 'x^2-4', 'sin x', 'ln x', 'x e^x', 'sqrt(3x-1)', '|3x-1|', 'cbrt(3x-1)', 'arctg(2x-1)', 'e^(x-1)-1', '(x+1)/(5x-3)', 'x^x-1']) assert.equal(study(s).rough.size, 0, s);
});

test('nultočke: nesiguran rezultat se navodi kao nesiguran', () => {
  const q = study('e^(-x)-e^(-2x)', [-1, 1000]); // iznad x = 745 oba su člana premala za double
  assert.deepEqual([...q.zeros], [0]); assert.equal(q.zeroSpans.length, 0);
  assert.match(q.warnings.join(' '), /ne mogu razlikovati nultočku/);
  // dvostruke nultočke 53/12 i 30/7 razvijenog polinoma 8. stupnja ne nalazi, ali to kaže
  assert.match(study('10754021376x^8-317883750912x^7+3984799287168x^6-27256637497824x^5+108062046749520x^4-236891058019200x^3+213765229872000x^2+107466497280000x-260475199200000').warnings.join(' '), /ne mogu razlikovati nultočku/);
  assert.match(study('1/(1+e^x)', [-1000, 1000]).warnings.join(' '), /Derivacija je na dijelu prikaza/);
  for (const s of ['1/(3x-1)', '(9x^2-6x+1)/(3x-1)', 'x^x', 'tg x', 'e^x-2']) assert.equal(study(s).warnings.length, 0, s);
  const m = study('e^(-x^2)', [-100, 100]); assert.deepEqual([m.monotone, m.bend].map((l) => [...l].map((p) => p.s)), [[1, -1], [1, -1, 1]]);
});

test('dokaz razlomka: malo kandidata, i to samo za polinome i racionalne funkcije', () => {
  const real = { exact: I.exact, compile: I.compile, scale: I.scale }; let proofs = 0, runs = 0;
  const count = (make) => (...a) => { const f = make(...a); return (v) => { runs++; return f(v); }; };
  I.exact = (e) => { proofs++; return real.exact(e); }; I.compile = count(real.compile); I.scale = count(real.scale);
  // broje se dokazi i računanja, ne vrijeme; nabrajanje svih razlomaka oko x tražilo je oko 4 milijuna računanja
  const cost = (s, w) => { proofs = runs = 0; study(s, [-w, w]); return [proofs, runs]; };
  try {
    for (const [s, w, most] of [['max(sin x; cos x; tan x)', 200, 6e5], ['min(sin x; tan x)', 200, 6e5], ['max(sin x; cos x; tan x)', 1000, 2e6]]) {
      const [p, r] = cost(s, w); assert.ok(r > 1000 && r < most, `${s} na ±${w}: ${r} računanja`); assert.ok(p <= 20, `${s} na ±${w}: ${p} dokaza`);
    }
    for (const s of ['31250x^5+844375x^4+9126000x^3+49316850x^2+133253910x+144020511', '279841x^4+5110140x^3+34993350x^2+106501500x+121550625']) {
      const [p, r] = cost(s, 100); assert.ok(p <= 100 && r < 6e5, `${s}: ${p} dokaza, ${r} računanja`);
    }
  } finally { Object.assign(I, real); }
});

test('bliske nultočke: tri nultočke unutar tisućinke, a jednostavni slučajevi bez upozorenja', () => {
  const q = study('1000x^3-35999x^2+431976x-1727856', [-100, 100]); // (x-12)^2 (1000x-11999)
  assert.deepEqual([...q.zeros], [11.999, 12]);
  for (const s of ['(x-1)^2', '(x-1)^3', 'x^3-12x^2+48x-64', '(x-1)^2(x+2)', '(x^2-1)/(3x-1)', 'x^4-x^2']) assert.equal(study(s).warnings.length, 0, s);
});

// Zadano se provjerava 120 raznolikih funkcija (dvije od svakih devet). Sve: RACIONALNE=sve node --test test/racionalne14.test.mjs
const ALL = process.env.RACIONALNE === 'sve';
test(`${ALL ? 540 : 120} racionalnih funkcija: nultočke, polovi, rupe, ekstremi i infleksije kao u SymPyju`, () => {
  const rows = JSON.parse(readFileSync(new URL('./fixtures/racionalne14.json', import.meta.url), 'utf8')).filter((_, i) => ALL || i % 9 === 4 || i % 9 === 8), wrong = [];
  assert.equal(rows.length, ALL ? 540 : 120);
  let warned = 0;
  for (const [s, a, b, ...want] of rows) {
    const q = study(s, [a, b]), at = (k) => [...q.breaks].filter((o) => o.kind === k).map((o) => o.x), pt = (l) => [...l].map((p) => p.x);
    // a pole that cannot be established is announced; everything else must still hold
    const wild = q.breaks.some((o) => o.kind === 'wild'); if (wild) { warned++; assert.ok(q.warnings.length, s); }
    for (const [i, name, got] of [[0, 'nultočke', [...q.zeros]], [1, 'polovi', at('pole')], [2, 'rupe', at('hole')], [3, 'ekstremi', pt(q.extrema)], [4, 'infleksije', pt(q.inflections)]]) {
      if (wild && i) continue;
      if (!near(got, want[i], 1e-6)) wrong.push(`${s} na [${a}, ${b}], ${name}: ${got} umjesto ${want[i]}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(warned < rows.length / 6, `${warned} funkcija bez utvrđenog pola`);
});

test('kose i vodoravne asimptote: nagib koji nije konačan decimalni broj, obje strane, točan odsječak', () => {
  const lines = (s) => [...A.asymptotes({ breaks: [], g: A.bind(I.parse(s)) })].filter((l) => l.x === undefined).map((l) => [l.side, l.k, l.l]);
  const both = (k, l) => [[1, k, l], [-1, k, l]];
  for (const [s, k, l] of [['(x^2+5x-5)/(-3x-5)', -1 / 3, -10 / 9], ['(2x^3-4x^2-5x+4)/(3x^2+5x-4)', 2 / 3, -22 / 9], ['(-5x^3+4x^2-4x)/(3x^2-3x+2)', -5 / 3, -1 / 3], ['x^2/(3x-1)', 1 / 3, 1 / 9],
    ['(π x^2+x)/(x-2)', Math.PI, 1 + 2 * Math.PI], ['sqrt(x^2+1)/(3x)+x/7', 1 / 7, null], ['x·|x|/(3x-1)·sgn x', 1 / 3, 1 / 9]]) {
    const got = lines(s), want = l === null ? [[1, k, 1 / 3], [-1, k, -1 / 3]] : both(k, l);
    assert.ok(near(got.flat(), want.flat(), 1e-10), `${s}: ${JSON.stringify(got)}`);
    if (l !== null && k !== Math.PI) assert.deepEqual(got, want, s); // točan razlomak, pa se tako i ispisuje
  }
  // 400 slučajnih: P/Q sa stupnjevima n + d i n; k = p0/q0, l = (p1 - k q1)/q0
  let seed = 7; const int = (lo, hi) => { seed = (seed * 48271) % 2147483647; return lo + seed % (hi - lo + 1); }, lead = () => int(1, 9) * (int(0, 1) ? 1 : -1);
  const poly = (c) => c.map((a, i) => `${a < 0 ? '-' : '+'}${Math.abs(a)}x^${c.length - 1 - i}`).join('').replace(/^\+/, ''), wrong = [];
  for (let i = 0; i < 400; i++) {
    const n = int(1, 3), d = [1, 1, 1, 0, 2][i % 5], q = [lead(), ...Array.from({ length: n }, () => int(-9, 9))], p = [lead(), ...Array.from({ length: n + d }, () => int(-9, 9))];
    const k = p[0] / q[0], want = d === 2 ? [] : d ? both(k, (p[1] * q[0] - p[0] * q[1]) / q[0] ** 2) : both(0, k), s = `(${poly(p)})/(${poly(q)})`;
    const got = lines(s); if (!near(got.flat(), want.flat(), 1e-9)) wrong.push(`${s}: ${JSON.stringify(got)} umjesto ${JSON.stringify(want)}`);
  }
  assert.deepEqual(wrong, []);
});

const slanted = (s) => A.asymptotes(study(s)).filter((l) => l.x === undefined);
test('asimptote racionalne funkcije su točne s obje strane', () => {
  const signed = (t) => (t.neg ? '-' : '') + t.text;
  const both = (s, k, l) => assert.equal(JSON.stringify([...slanted(s)].map((q) => [q.side, signed(q.kt), signed(q.lt)])), JSON.stringify([[1, k, l], [-1, k, l]]), s);
  for (let k = 1; k <= 40; k++) both(`(${k}x^3+x^2)/(x^2+1)`, String(k), '1'); // limes 2f(x) - f(2x) pada od k = 17
  both('60x-6,5/(x-11)', '60', '0');
  both('-7x+1/2-4/(x-100000)', '-7', '1/2'); // daleki pol je limes pomicao na 0,50004
  both('(100x^3+1)/(x^2-100)', '100', '0');
  both('x/3+1/(x-1)', '1/3', '0');
  both('x+1000000+1/x', '1', '1000000');
  both('x+0,125+1/(x^2+1)', '1', '1/8');
  both('(x^2-1)/(x-1)', '1', '1');
  both('2x+x^-1', '2', '0');
  both('(2x+1)/(x-3)', '0', '2');
  for (const s of ['x^3/(x+1)', 'x^2']) assert.equal(slanted(s).length, 0, s);
});
test('asimptote ostalih funkcija nalaze se iz limesa', () => {
  const near1 = (s, want) => { const got = slanted(s); assert.equal(got.length, want.length, s); got.forEach((q, i) => { assert.ok(Math.abs(q.k - want[i][0]) < 1e-8 && Math.abs(q.l - want[i][1]) < 1e-8 && q.side === want[i][2], s + JSON.stringify(q)); }); };
  near1('sqrt(x^2+1)', [[1, 0, 1], [-1, 0, -1]]);
  near1('sqrt(x^2+1)/3', [[1 / 3, 0, 1], [-1 / 3, 0, -1]]);
  near1('x+e^(-x)', [[1, 0, 1]]);
});

test('derivacija nema asimptotu na strani na kojoj funkcija nije definirana', () => {
  const lines = (f) => [...A.asymptotes(A.study(I.parse("f'(x)", { funcs: { f: I.parse(f) } }), {}, -10, 10))].filter((l) => l.x === undefined);
  for (const f of ['ln x', 'x^2/2+ln x', 'x^2/2+ln(x-3)', 'x+ln(x)']) assert.deepEqual([...lines(f)].map((l) => l.side), [1], f);
  assert.equal(lines('x^3/(x^2+1)').length, 2, 'racionalna funkcija zadržava obje strane');
});
