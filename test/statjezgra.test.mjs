// Studio Statistika: jezgra (src/js/statjezgra.js) prema neovisnim izvorima.
// test/fixtures/statistika/referenca.json računaju scipy, statsmodels, pingouin i scikit-posthocs (skripta referenca.py u istoj mapi,
// inačice su u polju `tools`); regresija se provjerava i na certificiranim vrijednostima NIST StRD (Norris, Longley).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const ctx = vm.createContext({ TextDecoder, module: { exports: {} } });
vm.runInContext(readFileSync(new URL('../src/js/statjezgra.js', import.meta.url), 'utf8'), ctx);
const S = ctx.module.exports;
const R = createRequire(import.meta.url)('./fixtures/statistika/referenca.json');
const X = R.samples, groups = [X.a, X.b, X.c];
const plain = (v) => JSON.parse(JSON.stringify(v));

// Relativno odstupanje (za vrijednosti blizu nule apsolutno).
function near(got, want, tol = 1e-9, what = '') {
  if (Array.isArray(want)) { assert.equal(got.length, want.length, what); want.forEach((w, i) => near(got[i], w, tol, `${what}[${i}]`)); return; }
  assert.ok(Number.isFinite(got), `${what}: ${got} nije broj`);
  assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${what}: ${got} umjesto ${want}`);
}
const rel = (got, want, tol, what) => assert.ok(Math.abs(got / want - 1) <= tol, `${what}: ${got} umjesto ${want}`);
const code = (c, f) => assert.throws(f, (e) => e.name === 'StatError' && e.code === c, c);

test('razdiobe: normalna, hi-kvadrat, F, t, necentralna t i studentizirani raspon (scipy)', () => {
  const d = R.dist;
  for (const [x, v] of d.norm) rel(S.normCdf(x), v, 1e-12, 'Φ ' + x);
  for (const [p, v] of d.ppf) near(S.normPpf(p), v, 1e-10, 'Φ⁻¹ ' + p);
  for (const [x, k, v] of d.chi) rel(S.chiSf(x, k), v, 1e-9, `χ² ${x} ${k}`);
  for (const [f, a, b, v] of d.f) rel(S.fSf(f, a, b), v, 1e-9, `F ${f} ${a} ${b}`);
  for (const [p, a, b, v] of d.fppf) near(S.fPpf(p, a, b), v, 1e-9, `F⁻¹ ${p}`);
  for (const [t, k, v] of d.t) rel(S.tTwo(t, k), v, 1e-9, `t ${t} ${k}`);
  for (const [p, k, v] of d.tppf) near(S.tPpf(p, k), v, 1e-9, `t⁻¹ ${p} ${k}`);
  for (const [t, k, n, v] of d.nct) near(S.nctCdf(t, k, n), v, 1e-9, `nct ${t} ${k} ${n}`);
  for (const [q, k, v, p] of d.tukey) near(S.tukeySf(q, k, v), p, 1e-9, `q ${q} ${k} ${v}`);
  for (const [p, k, v, q] of d.tukeyppf) near(S.tukeyPpf(p, k, v), q, 1e-7, `q⁻¹ ${p} ${k} ${v}`);
});

test('opisna statistika, kvartili, asimetrija i spljoštenost (scipy, numpy)', () => {
  for (const [k, want] of Object.entries(R.describe)) {
    const got = S.describe(X[k]);
    for (const [name, v] of Object.entries(want)) near(got[name], v, 1e-10, `${k}.${name}`);
  }
  const one = S.describe([5]);
  assert.equal(one.mean, 5); assert.equal(one.sd, null); assert.equal(one.ci, null);
  const same = S.describe([0.1, 0.1, 0.1]);
  assert.equal(same.sd, 0, 'jednake vrijednosti nemaju prividni rasap'); assert.equal(same.skew, null);
  assert.equal(S.describe([1, 2]).skew, null); assert.equal(S.describe([1, 2, 4]).kurt, null);
  code('n', () => S.describe([]));
});

test('frekvencije i kutijasti dijagram', () => {
  assert.deepEqual(plain(S.frequencies([2, 1, 2, 5])), [{ value: 1, n: 1, share: .25, cum: .25 }, { value: 2, n: 2, share: .5, cum: .75 }, { value: 5, n: 1, share: .25, cum: 1 }]);
  // Ručno: kvartili 2 i 4, granice -1 i 7, pa je 20 izvan njih.
  assert.deepEqual(plain(S.box([1, 2, 3, 4, 20])), { q1: 2, q3: 4, median: 3, lo: 1, hi: 4, out: [20] });
});

test('Shapiro-Wilk za n od 3 do 900 (scipy)', () => {
  for (const [k, [w, p]] of Object.entries(R.shapiro)) {
    const got = S.shapiro(X[k]);
    near(got.w, w, 1e-6, k + ' W'); near(got.p, p, 1e-5, k + ' p');
  }
  code('n', () => S.shapiro([1, 2])); code('konstanta', () => S.shapiro([3, 3, 3, 3]));
});

test('Levene (Brown i Forsythe) i t testovi s veličinom učinka i intervalima (scipy, pingouin)', () => {
  const l = S.levene(groups); near([l.f, l.p], R.levene, 1e-10, 'Levene');
  const same = (got, want, what) => { for (const k of ['t', 'df', 'p', 'ci']) near(plain(got[k]), want[k], 1e-9, what + ' ' + k); };
  const t = S.tTwoGroups(X.a, X.b);
  same(t.student, R.t2.student, 'Student'); same(t.welch, R.t2.welch, 'Welch');
  near(t.d, R.t2.d, 1e-10, 'd'); near(plain(t.dCi), R.t2.dCi, 1e-7, 'd CI');
  // Hedgesova korekcija: točna J(df) približno je 1 - 3/(4df - 1) (Hedges 1981).
  near(t.g / t.d, 1 - 3 / (4 * 39 - 1), 1e-4, 'J');
  const one = S.tOne(X.a, 50); same(one, { ...R.t1, ci: R.t1.ci.map((v) => v - 50) }, 't1'); near(one.d, R.t1.d); near(plain(one.dCi), R.t1.dCi, 1e-7, 't1 d CI');
  const p = S.tPaired(R.pair.x, R.pair.y); same(p, R.tp, 'upareni'); near(p.d, R.tp.d); near(plain(p.dCi), R.tp.dCi, 1e-7, 'dz CI');
  code('n', () => S.tTwoGroups([1], [2, 3])); code('konstanta', () => S.tTwoGroups([1, 1], [1, 1])); code('konstanta', () => S.tPaired([1, 2, 3], [2, 3, 4]));
  code('par', () => S.tPaired([1, 2], [1, 2, 3])); code('konstanta', () => S.levene([[1, 2], [5, 6]]));
  // Jedna skupina bez rasapa: Welchov test i dalje postoji.
  assert.ok(Number.isFinite(S.tTwoGroups([2, 2, 2], [3, 4, 6]).welch.p));
});

test('ANOVA, Welchova ANOVA, Tukey-Kramer i Games-Howell (scipy, statsmodels, pingouin)', () => {
  const a = S.anova(groups), w = R.anova;
  for (const k of ['f', 'p', 'between', 'within', 'eta2']) near(a[k], w[k], 1e-9, k);
  assert.equal(a.omega2, 0, 'negativna procjena omega kvadrata prikazuje se kao 0'); assert.ok(w.omega2 < 0);
  near([a.welch.f, a.welch.df2, a.welch.p], w.welch, 1e-9, 'Welch');
  S.posthoc(groups).forEach((q, i) => near([q.diff, q.p, ...q.ci], R.tukey[i], 1e-7, 'Tukey ' + i));
  S.posthoc(groups, false).forEach((q, i) => { near([q.diff, q.p, ...q.ci], R.games[i], 1e-6, 'Games-Howell ' + i); near(q.p, R.gamesP[i], 1e-8, 'pingouin ' + i); });
  // Dvije skupine: F = t², a Tukeyjev p jednak je p t testa.
  const two = S.anova([X.a, X.b]), t = S.tTwoGroups(X.a, X.b).student;
  near(two.f, t.t ** 2); near(two.p, t.p); near(S.posthoc([X.a, X.b])[0].p, t.p, 1e-8);
  code('grupe', () => S.anova([X.a])); code('n', () => S.anova([X.a, [1]])); code('konstanta', () => S.anova([[1, 1], [2, 2]]));
  assert.equal(S.anova([[1, 1], [2, 3], [4, 6]]).welch, null); code('konstanta', () => S.posthoc([[1, 1], [2, 3], [4, 6]], false));
});

test('Mann-Whitney, Wilcoxon i Kruskal-Wallis s Dunnovim testom (scipy, pingouin, scikit-posthocs)', () => {
  const T = X.ties, m = S.mannWhitney(R.mw.x, R.mw.y);
  assert.equal(m.exact, true); near([m.u1, m.p], R.mw.exact, 1e-10, 'U'); near(m.r, R.mw.rbc, 1e-10, 'r');
  const mt = S.mannWhitney(T.slice(0, 14), T.slice(14));
  assert.equal(mt.exact, false); near([mt.u1, mt.p], R.mw.ties, 1e-10, 'U s vezanim rangovima');
  const w = S.wilcoxon(R.pair.x, R.pair.y); assert.equal(w.exact, true); near([w.w, w.p], R.wx.exact, 1e-10, 'W'); near(w.r, R.wx.rbc, 1e-10, 'W r');
  const wt = S.wilcoxon(T.slice(0, 15), T.slice(15)); near([wt.w, wt.p], R.wx.ties, 1e-10, 'W s vezanim rangovima'); assert.ok(wt.zeros > 0);
  // 0,3 - 0,1 i 0,4 - 0,2 iste su razlike iako se u zapisu računala razlikuju: rangovi moraju biti vezani.
  assert.equal(S.wilcoxon([.3, .4, 1], [.1, .2, .5]).exact, false);
  const kg = [T.slice(0, 9), T.slice(9, 20), T.slice(20)], k = S.kruskal(groups), kt = S.kruskal(kg);
  near([k.h, k.p], R.kw.plain, 1e-10, 'H'); near([kt.h, kt.p], R.kw.ties, 1e-10, 'H s vezanim rangovima');
  near(k.dunn.map((q) => q.raw), R.kw.raw, 1e-9, 'Dunn'); near(kt.dunn.map((q) => q.p), R.kw.dunn, 1e-9, 'Dunn i Holm');
  code('konstanta', () => S.mannWhitney([1, 1], [1, 1])); code('konstanta', () => S.wilcoxon([1, 2], [1, 2])); code('konstanta', () => S.kruskal([[2], [2, 2]]));
  code('n', () => S.mannWhitney([], [1])); code('grupe', () => S.kruskal([[1, 2]]));
  // Najveći mogući točan račun: 25 i 25 potpuno odvojenih vrijednosti, p = 2 / C(50, 25).
  const far = S.mannWhitney(Array.from({ length: 25 }, (_, i) => i), Array.from({ length: 25 }, (_, i) => 100 + i));
  rel(far.p, 2 / 126410606437752, 1e-9, 'C(50, 25)'); assert.equal(far.r, -1);
});

test('hi-kvadrat s očekivanim frekvencijama, Yates, Fisher i omjer izgleda (scipy, statsmodels)', () => {
  const c = R.chi, a = S.chiSquare(c.t23), b = S.chiSquare(c.t22);
  near([a.chi, a.p], c.chi, 1e-10, 'χ²'); near(plain(a.expected), c.expected, 1e-12, 'očekivane'); near(a.v, c.v, 1e-10, 'V'); near(plain(a.residuals), c.residuals, 1e-10, 'reziduali');
  assert.equal(a.low, 0); assert.equal(a.cells, 6); assert.equal(a.yates, undefined);
  near([b.chi, b.p], c.two, 1e-10, '2x2'); near([b.yates.chi, b.yates.p], c.yates, 1e-10, 'Yates'); near(b.fisher, c.fisher, 1e-10, 'Fisher'); near([b.odds.value, ...b.odds.ci], c.odds, 1e-9, 'OR');
  assert.equal(S.chiSquare([[5, 0], [2, 4]]).odds, null); assert.equal(S.chiSquare([[1, 2], [3, 1]]).low, 4);
  code('grupe', () => S.chiSquare([[1, 2]])); code('grupe', () => S.chiSquare([[1, 0], [2, 0]]));
});

test('Pearson i Spearman (scipy)', () => {
  const { u, v } = R.reg, T = X.ties, r = S.pearson(u, v), s = S.spearman(u, v), q = S.spearman(T.slice(0, 15), T.slice(15));
  near([r.r, r.p, ...r.ci], R.pearson, 1e-9, 'r'); near([s.r, s.p], R.spearman, 1e-9, 'ρ'); near([q.r, q.p], R.spearmanTies, 1e-9, 'ρ s vezanim rangovima');
  assert.equal(s.ci, null); assert.equal(S.pearson([1, 2, 3], [1, 5, 4]).ci, null);
  const one = S.pearson([1, 2, 3, 4], [2, 4, 6, 8]); assert.equal(one.r, 1); assert.equal(one.p, 0); assert.equal(one.t, null);
  code('n', () => S.pearson([1, 2], [1, 2])); code('konstanta', () => S.pearson([1, 1, 1], [1, 2, 3]));
});

test('linearna regresija: statsmodels te NIST StRD Norris i Longley', () => {
  for (const [name, xs] of [['simple', [R.reg.u]], ['multiple', [R.reg.u, R.reg.v, R.reg.z]]]) {
    const w = R.reg[name], m = S.regression(R.reg.y, xs), all = [m.intercept, ...m.slopes], bp = S.breuschPagan(m, xs);
    for (const k of ['b', 'se', 't', 'p', 'ci']) near(all.map((c) => plain(c[k])), w[k], 1e-8, `${name} ${k}`);
    near([m.r2, m.adj, m.f, m.p, m.s, m.dw], [w.r2, w.adj, w.f, w.pf, w.s, w.dw], 1e-9, name);
    near(m.slopes.map((c) => c.beta), w.beta, 1e-9, 'β'); near(m.slopes.map((c) => c.vif), w.vif, 1e-9, 'VIF'); near([bp.lm, bp.p], w.bp, 1e-8, 'Breusch-Pagan');
  }
  // https://www.itl.nist.gov/div898/strd/lls/data/Longley.shtml (certificirane vrijednosti)
  const y = [60323, 61122, 60171, 61187, 63221, 63639, 64989, 63761, 66019, 67857, 68169, 66513, 68655, 69564, 69331, 70551];
  const xs = [[83, 88.5, 88.2, 89.5, 96.2, 98.1, 99, 100, 101.2, 104.6, 108.4, 110.8, 112.6, 114.2, 115.7, 116.9], [234289, 259426, 258054, 284599, 328975, 346999, 365385, 363112, 397469, 419180, 442769, 444546, 482704, 502601, 518173, 554894], [2356, 2325, 3682, 3351, 2099, 1932, 1870, 3578, 2904, 2822, 2936, 4681, 3813, 3931, 4806, 4007], [1590, 1456, 1616, 1650, 3099, 3594, 3547, 3350, 3048, 2857, 2798, 2637, 2552, 2514, 2572, 2827], [107608, 108632, 109773, 110929, 112075, 113270, 115094, 116219, 117388, 118734, 120445, 121950, 123366, 125368, 127852, 130081], Array.from({ length: 16 }, (_, i) => 1947 + i)];
  const l = S.regression(y, xs);
  const b = [-3482258.63459582, 15.0618722713733, -0.0358191792925910, -2.02022980381683, -1.03322686717359, -0.0511041056535807, 1829.15146461355];
  const se = [890420.383607373, 84.9149257747669, 0.0334910077722432, 0.488399681651699, 0.214274163161675, 0.226073200069370, 455.478499142212];
  [l.intercept, ...l.slopes].forEach((c, i) => { rel(c.b, b[i], 1e-7, 'Longley b' + i); rel(c.se, se[i], 1e-7, 'Longley se' + i); });
  rel(l.s, 304.854073561965, 1e-8, 'Longley s'); rel(l.r2, 0.995479004577296, 1e-10, 'Longley R²'); rel(l.f, 330.285339234588, 1e-7, 'Longley F');
  // https://www.itl.nist.gov/div898/strd/lls/data/Norris.shtml
  const nx = [.2, 337.4, 118.2, 884.6, 10.1, 226.5, 666.3, 996.3, 448.6, 777, 558.2, .4, .6, 775.5, 666.9, 338, 447.5, 11.6, 556, 228.1, 995.8, 887.6, 120.2, .3, .3, 556.8, 339.1, 887.2, 999, 779, 11.1, 118.3, 229.2, 669.1, 448.9, .5];
  const ny = [.1, 338.8, 118.1, 888, 9.2, 228.1, 668.5, 998.5, 449.1, 778.9, 559.2, .3, .1, 778.1, 668.8, 339.3, 448.9, 10.8, 557.7, 228.3, 998, 888.8, 119.6, .3, .6, 557.6, 339.3, 888, 998.5, 778.9, 10.2, 117.6, 228.9, 668.4, 449.2, .2];
  const n = S.regression(ny, [nx]);
  rel(n.intercept.b, -0.262323073774029, 1e-9, 'Norris b0'); rel(n.slopes[0].b, 1.00211681802045, 1e-12, 'Norris b1'); rel(n.intercept.se, 0.232818234301152, 1e-9, 'Norris se0'); rel(n.slopes[0].se, 0.000429796848199937, 1e-9, 'Norris se1'); rel(n.s, 0.884796396144373, 1e-9, 'Norris s');
  code('kolinearno', () => S.regression([1, 2, 3, 5, 4], [[1, 2, 3, 4, 5], [2, 4, 6, 8, 10]])); code('n', () => S.regression([1, 2], [[1, 2]])); code('konstanta', () => S.regression([1, 2, 3, 4], [[1, 1, 1, 1]])); code('konstanta', () => S.regression([2, 4, 6, 8], [[1, 2, 3, 4]]));
});

test('Cronbachov alfa, stavke i Feldtov interval (pingouin, scipy)', () => {
  const w = R.alpha, a = S.cronbach(w.items);
  near(a.alpha, w.alpha, 1e-10, 'α'); near(plain(a.ci), w.ci, 1e-9, 'α CI'); near(a.standard, w.standard, 1e-10, 'standardizirani α');
  near(a.items.map((i) => i.r), w.r, 1e-10, 'r stavke'); near(a.items.map((i) => i.without), w.without, 1e-10, 'α bez stavke');
  const flat = S.cronbach([[1, 2, 3, 4], [2, 2, 2, 2], [1, 3, 3, 5]]); assert.equal(flat.items[1].r, null); assert.equal(flat.standard, null);
  assert.equal(S.cronbach([[1, 2, 3], [1, 3, 3]]).items[0].without, null, 'od dvije stavke ne ostaje ljestvica');
  code('grupe', () => S.cronbach([[1, 2, 3]])); code('konstanta', () => S.cronbach([[1, 1, 1], [2, 2, 2]]));
});

test('podaci: nedostajuće vrijednosti i potpuni redci', () => {
  const v = (x, miss = []) => ({ name: 'x', level: 2, labels: [], miss, x });
  assert.deepEqual(plain(S.column(v([1, 99, null, 3], [99]))), [1, null, null, 3]);
  assert.deepEqual(plain(S.complete([v([1, 2, null, 4]), v([5, 99, 7, 8], [99])])), { columns: [[1, 4], [5, 8]], rows: [0, 3], dropped: 2 });
});

test('uvoz: razdjelnici, decimalni zarez, navodnici, nedostajuće vrijednosti i oznake', () => {
  const t = S.parseTable('\ufeffSkupina;Rezultat;Spol\r\nA;1,5;1\r\nB;NA;2\r\n"A";1.234,5;1\r\n');
  assert.equal(t.sep, ';'); assert.equal(t.header, true);
  assert.deepEqual(plain(t.vars), [{ name: 'Skupina', level: 0, labels: [[1, 'A'], [2, 'B']], miss: [], x: [1, 2, 1] }, { name: 'Rezultat', level: 2, labels: [], miss: [], x: [1.5, null, 1234.5] }, { name: 'Spol', level: 0, labels: [], miss: [], x: [1, 2, 1] }]);
  const tab = S.parseTable('1,5\t2\n2,5\t3\n\n3\t4'); assert.equal(tab.header, false); assert.deepEqual(plain(tab.vars.map((v) => [v.name, v.x])), [['Varijabla 1', [1.5, 2.5, 3]], ['Varijabla 2', [2, 3, 4]]]);
  assert.deepEqual(plain(S.parseTable('a,b\n1.5,"2"\n-3,4e1').vars.map((v) => v.x)), [[1.5, -3], [2, 40]]);
  assert.deepEqual(plain(S.parseTable('Visina\n1,75\n1,80').vars[0].x), [1.75, 1.8], 'jedan stupac s decimalnim zarezom');
  assert.deepEqual(plain(S.parseTable('a;b\n"x;\n""y""";1\nz;2').vars[0].labels), [[1, 'x;\n"y"'], [2, 'z']]);
  assert.deepEqual(plain(S.parseTable('x;x\n1;2').vars.map((v) => v.name)), ['x', 'x 2']);
  assert.deepEqual(plain(S.parseTable('x;y\n1;2', { header: false }).vars.map((v) => v.x.length)), [2, 2]);
  assert.equal(S.number('−2,5'), -2.5); assert.equal(S.number('12 500,5'), 12500.5); assert.equal(S.number('45 %'), 45); assert.equal(S.number('1,234.5', false), 1234.5); assert.equal(S.number('1e999'), null); assert.equal(S.number('0x10'), null);
});

test('uvoz: razina mjerenja, stupci s imenima, pogrešne ćelije i granice', () => {
  const rows = Array.from({ length: 30 }, (_, i) => [`Osoba ${i}`, 1 + i % 5, 20 + i, i === 3 ? 'puno' : i / 2, i % 3 ? 'da' : 'ne'].join(';'));
  const t = S.parseTable(['Ime;Stav;Dob;Sati;Zna', ...rows].join('\n'));
  assert.deepEqual(plain(t.vars.map((v) => [v.name, v.level])), [['Stav', 1], ['Dob', 2], ['Sati', 2], ['Zna', 0]]);
  assert.equal(t.vars[2].x[3], null); assert.equal(t.notes.length, 2); assert.match(t.notes[0], /„Ime”.*30/); assert.match(t.notes[1], /„Sati”.*puno/);
  assert.throws(() => S.parseTable(''), /Nema podataka/); assert.throws(() => S.parseTable('a;b\n;'), /Ispod naziva/); assert.throws(() => S.parseTable('a\n' + '1\n'.repeat(1001)), /1001 redaka/);
  assert.throws(() => S.parseTable((Array(20).fill('1').join(';') + '\n').repeat(600)), /12000 ćelija/); assert.throws(() => S.parseTable(Array(61).fill('1').join(';')), /61 varijabli/);
});

test('dekodiranje datoteke: UTF-8, windows-1250 i UTF-16', () => {
  assert.equal(S.decode(new TextEncoder().encode('Čaša')), 'Čaša');
  assert.equal(S.decode(Uint8Array.from([0xC8, 0x61, 0x9A, 0x61])), 'Čaša');
  assert.equal(S.decode(Uint8Array.from([255, 254, 0x0C, 1, 97, 0])).replace('\ufeff', ''), 'Ča');
});

test('ANOVA za ponovljena mjerenja: F, Greenhouse-Geisser, Huynh-Feldt, Mauchly i parovi (statsmodels, pingouin)', () => {
  const w = R.rm, r = S.rmAnova(w.cols);
  near([r.f, r.p, r.between, r.error], [w.f, w.p, ...w.ss], 1e-9, 'F');
  near([r.gg, r.hf, r.pGG], [w.gg, w.hf, w.pGG], 1e-9, 'epsilon'); near(r.pGG, w.pGGpingouin, 1e-9);
  near([r.mauchly.w, r.mauchly.chi, r.mauchly.df, r.mauchly.p], w.mauchly, 1e-9, 'Mauchly');
  near([r.eta2p, r.eta2g], [w.np2, w.ng2], 1e-9, 'η²');
  near(plain(S.rmPairs(w.cols).map((q) => [q.t, q.p])), w.pairs, 1e-9, 'parovi');
  // Dva mjerenja: F je kvadrat t iz uparenog testa, a sferičnost se ne provjerava.
  const two = S.rmAnova([R.pair.x, R.pair.y]);
  near([two.f, two.p], [R.tp.t ** 2, R.tp.p], 1e-9); assert.equal(two.mauchly, null); assert.equal(two.gg, 1);
  assert.equal(S.rmAnova([[1, 2, 4], [2, 5, 3], [4, 4, 9], [5, 9, 8]]).mauchly, null, 'premalo osoba za Mauchlyja');
  code('konstanta', () => S.rmAnova([[1, 2, 3], [2, 3, 4], [5, 6, 7]])); code('n', () => S.rmAnova([[1], [2], [3]])); code('par', () => S.rmAnova([[1, 2], [2, 3, 4]]));
});

test('Friedman s vezanim rangovima, Kendallov W i parovi s Holmom (scipy, pingouin, statsmodels)', () => {
  const w = R.friedman, r = S.friedman(w.cols);
  near([r.q, r.p], w.q, 1e-9, 'Q'); near(r.w, w.w, 1e-9, 'W'); near(plain(r.pairs.map((q) => q.p)), w.pairs, 1e-9, 'parovi');
  code('konstanta', () => S.friedman([[1, 2], [1, 2], [1, 2]]));
  assert.equal(S.friedman([[1, 2, 3], [1, 2, 3], [2, 4, 5]]).pairs[0].p, 1, 'par bez ijedne razlike');
});

test('McNemar: točan p, hi-kvadrat s korekcijom i omjer izgleda (statsmodels)', () => {
  for (const [b, c, p, chi, pChi, ...odds] of R.mcnemar) {
    const r = S.mcnemar(b, c);
    near([r.p, r.chi, r.pChi], [p, chi, pChi], 1e-9, `${b}/${c}`);
    // Referentni omjer je iz iterativne uvjetne logističke regresije, pa ima manje točnih znamenki.
    if (odds.length) near([r.odds.value, ...r.odds.ci], odds, 1e-4, `omjer ${b}/${c}`); else assert.equal(r.odds, null);
  }
  code('konstanta', () => S.mcnemar(0, 0));
});

// "1.234" može biti tisuću ili decimalni broj; skupina koja počinje nulom nikad nije tisućica.
test('brojevi s točkom i zarezom: tablica čitanja za oba zapisa', () => {
  const both = [['0.125', 0.125, 0.125], ['0.500', 0.5, 0.5], ['-0.250', -0.25, -0.25], ['0,125', 0.125, 0.125], ['−0,250', -0.25, -0.25], ['1.234.567', 1234567, 1234567], ['12.5', 12.5, 12.5], ['007', 7, 7]];
  for (const [t, hr, en] of both) { assert.equal(S.number(t), hr, t); assert.equal(S.number(t, false), en, t + ' (zarez dijeli)'); }
  // Dvosmisleno: zadano je decimalna točka, a tisuće na zahtjev.
  for (const t of ['1.234', '2.718', '-1.500', '999.000']) {
    assert.ok(S.ambiguous(t), t);
    assert.equal(S.number(t), Number(t), t); assert.equal(S.number(t, false), Number(t), t); assert.equal(S.number(t, 'thousands'), Number(t.replace('.', '')), t);
  }
  for (const t of ['0.125', '0,125', '1234.567', '12.5', '1.234,5']) assert.ok(!S.ambiguous(t), t);
  assert.ok(S.ambiguous('1,234'), 'isto pravilo za zarez');
  assert.equal(S.number('1.234,5'), 1234.5); assert.equal(S.number('1,234', false), 1234); assert.equal(S.number('1,234'), 1.234);
});

test('uvoz: čitanje točke odlučuje stupac, zatim tablica, a inače se javlja', () => {
  const read = (text, opt) => { const t = S.parseTable(text, opt); return { x: plain(t.vars.map((v) => v.x)), doubt: plain(t.ambiguous.map((a) => [a.name, a.how])), notes: plain(t.notes) }; };
  // Bez ijednog traga: decimalna točka, uz javljanje; izbor mijenja cijeli stupac.
  assert.deepEqual(read('x\n1.234\n2.718'), { x: [[1.234, 2.718]], doubt: [['x', 'decimal']], notes: [] });
  assert.deepEqual(read('x\n1.234\n2.718', { point: { 0: 'thousands' } }).x, [[1234, 2718]]);
  // Stupac odlučuje sam.
  assert.deepEqual(read('x\n1.234\n0.5'), { x: [[1.234, 0.5]], doubt: [], notes: [] });
  assert.deepEqual(read('x\n1.234\n1.234,5'), { x: [[1234, 1234.5]], doubt: [], notes: [] });
  assert.deepEqual(read('x\n1.250\n1.234.567'), { x: [[1250, 1234567]], doubt: [], notes: [] });
  // Decimalni zarez u istom stupcu odlučuje, pa se ne javlja (#178).
  assert.deepEqual(read('x\n1.250\n12,5'), { x: [[1250, 12.5]], doubt: [], notes: [] });
  // Stupac prije tablice, zatim tablica.
  assert.deepEqual(read('a;b\n0.125;1,5\n0.250;2,5'), { x: [[0.125, 0.25], [1.5, 2.5]], doubt: [], notes: [] });
  // Drugi stupac odlučuje, ali se javlja.
  assert.deepEqual(read('a;b\n1.250;0.5\n2.400;0.7'), { x: [[1.25, 2.4], [0.5, 0.7]], doubt: [['a', 'decimal']], notes: [] });
  assert.deepEqual(read('a;b\n1.250;1.234,5\n2.400;2,5'), { x: [[1250, 2400], [1234.5, 2.5]], doubt: [['a', 'comma']], notes: [] });
  const mixed = read('x\n1.250\n0.5\n1.234,5');
  assert.deepEqual([mixed.x, mixed.doubt], [[[1.25, 0.5, 1234.5]], [['x', 'decimal']]]); assert.match(mixed.notes[0], /decimalne točke i decimalne zareze/);
});

// Jedno pravilo (#178): čitanje koje odlučuje isti stupac je tiho; sve što odlučuje drugi stupac ili zadana vrijednost se javlja.
const tableOf = (text, opt) => { const t = S.parseTable(text, opt); return { x: plain(t.vars.map((v) => v.x)), doubt: plain(t.ambiguous.map((a) => a.name)) }; };

test('#178: zarezom odvojen CSV s "1,234" nije dokaz za susjedni stupac', () => {
  assert.deepEqual(tableOf('income,rt\n"1,234",1.250\n"2,500",2.400\n"3,100",1.125'), { x: [[1234, 2500, 3100], [1.25, 2.4, 1.125]], doubt: ['income', 'rt'] });
});

test('#178: oznake i adrese s više točaka nisu dokaz za susjeda', () => {
  for (const id of [['123.456.789', '223.456.789'], ['192.168.100.200', '192.168.100.201']]) assert.deepEqual(tableOf(`id;rt\n${id[0]};1.250\n${id[1]};2.400`).x[1], [1.25, 2.4], id[0]);
});

test('#178: "1,234" se ne čita tiho kad ga stupac ne odlučuje', () => {
  assert.deepEqual(tableOf('a\tb\n1,250\t0,125\n2,400\t0,5'), { x: [[1.25, 2.4], [0.125, 0.5]], doubt: ['a'] });
  // Pregled #178: točka u drugom stupcu ne čini zarez tisućicom (osim u datoteci odvojenoj zarezom), ali se javlja.
  assert.deepEqual(tableOf('a;b\n1,250;0.125\n2,400;0.5'), { x: [[1.25, 2.4], [0.125, 0.5]], doubt: ['a'] });
  assert.deepEqual(tableOf('x\n1,250\n0,5'), { x: [[1.25, 0.5]], doubt: [] }, 'isti stupac: tiho');
  assert.deepEqual(tableOf('x\t y\n"1,250"\t1\n12.5\t2').x[0], [1250, 12.5], 'točka u istom stupcu čini zarez tisućicom');
  assert.equal(S.number('1,250', 'thousands'), 1250); assert.equal(S.number('1.250', 'comma'), 1250); assert.equal(S.number('1.250', 'point'), 1.25); assert.equal(S.number('1,250'), 1.25);
});

test('#178: izbor za stupac javlja se i kad nadjačava siguran dokaz', () => {
  assert.deepEqual(tableOf('x\n1.250\n0.5', { point: { 0: 'thousands' } }), { x: [[1250, 0.5]], doubt: ['x'] });
});

test('razina mjerenja izvodi se iz vrijednosti', () => {
  assert.deepEqual([S.levelOf([1, 2, 1]), S.levelOf([1, 2, 3, 1, 2, 3]), S.levelOf([1.5, 2, 3])], [0, 1, 2]);
});

test('CSV izvoz: vlastiti podaci vraćaju se jednaki, a mali p i male veličine ne postaju 0', async () => {
  const { Format13: F } = await import('../src/js/podaci/format13.js');
  let seed = 3; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const column = () => Array.from({ length: 40 }, () => (rnd() - 0.5) * 10 ** Math.floor(rnd() * 312 - 300));
  const columns = [column(), column(), [2e-9, 3e-9, 2.5e-9, -1.234, 1.234, 1e-300, 999999999999, 0, -0.125, 1000].concat(Array(30).fill(1.5))];
  const text = F.csv(['a', 'b', 'c'], columns[0].map((_, i) => columns.map((c) => c[i])), null);
  assert.deepEqual(plain(S.parseTable(text).vars.map((v) => v.x)), columns);
  assert.equal(S.parseTable(F.csv(['x'], [[1e300], [1], [2], [3], [4], [5]], null)).vars[0].x[0], null, 'preko granice od 1e12 odbija se kao i dosad');
  assert.equal(F.csv(['p', 'm'], [[2.0627382342017505e-12, 6.033336412829e-9]], -10), '\ufeffp;m\r\n2,062738234e-12;6,033336413e-9\r\n');
  assert.equal(F.csv(['x'], [[-14.696938456699]], -10), '\ufeffx\r\n-14,69693846\r\n');
});

// #178, upis u ćeliju: ono što aplikacija prikaže čita se natrag kao ista vrijednost, a "1,234" nije nikad tiho tisuću.
const states = [];
for (const choice of [null, 'decimal', 'thousands']) for (const proven of [null, 'point', 'comma']) for (const hint of [null, 'comma']) for (const mixed of [false, true]) states.push({ choice, proven, hint, mixed });

test('#178: svaka prikazana vrijednost čita se natrag kao ista, u svakom stanju stupca', () => {
  let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const values = [0, 1, -1.234, 1.234, 1.25, 20.578, 999.999, 1000, 1234, 0.125, 1e-7, 123456.789, 999999999999];
  for (let i = 0; i < 400; i++) values.push(Math.round((rnd() - 0.5) * 10 ** (1 + Math.floor(rnd() * 6))) / 10 ** Math.floor(rnd() * 5) || 0);
  for (const m of states) for (const v of values) {
    const text = S.cellShow(v, m), read = S.cellRead(text, m);
    assert.equal(read.value, v, `${text} u ${JSON.stringify(m)}`);
  }
});

test('#178: upisani "1,234" tisuću je samo uz izbor, a siguran dokaz i izbor jedna ćelija ne mijenja', () => {
  for (const m of states) {
    const r = S.cellRead('1,235', m);
    assert.equal(r.value, m.choice === 'thousands' ? 1235 : 1.235, JSON.stringify(m));
    assert.equal(r.open, !(!m.choice && !m.mixed && m.proven === 'comma'), 'tiho samo kad je isti stupac siguran');
    for (const text of ['0.5', '0,5', '1.234,5', '1,234.5', '7', 'abc']) {
      const next = S.cellRead(text, m).state;
      assert.equal(next.choice, m.choice, text);
      if (m.proven) assert.equal(next.proven, m.proven, text);
    }
  }
  const type = (texts) => texts.reduce((a, t) => { const r = S.cellRead(t, a.state); return { state: r.state, values: [...a.values, r.value], conflict: a.conflict || r.conflict }; }, { state: {}, values: [], conflict: false });
  assert.deepEqual(type(['0.5', '1,234']).values, [0.5, 1.234]);
  const thousands = type(['2.400,5', '0.5', '3.200']);
  assert.deepEqual([thousands.values, thousands.conflict], [[2400.5, 0.5, 3200], true]);
  assert.deepEqual(type(['0.875', '1,5']).conflict, false, 'zarez koji aplikacija sama prikazuje nije sukob');
  const chosen = { choice: 'thousands' }, after = S.cellRead('1.5', chosen).state;
  assert.equal(S.cellRead('2.500', after).value, 2500);
  // Lijepljeni blok prvo daje dokaz, pa se čita; sukob unutar bloka ne daje siguran dokaz.
  assert.equal(S.cellRead('2.400', S.cellProve({}, ['2.400', '1,5'])).value, 2400);
  const both = S.cellProve({}, ['0.5', '0,5']);
  assert.deepEqual([both.proven ?? null, both.mixed], [null, true]);
});

test('#178: hrvatska tablica s "3,361" i točkom u drugom stupcu čita zarez kao decimalni i to javlja', () => {
  assert.deepEqual(tableOf('a\tb\n3,361\t0.5\n2,100\t12.5'), { x: [[3.361, 2.1], [0.5, 12.5]], doubt: ['a'] });
  assert.deepEqual(tableOf('a;b\n3,361;20.578\n3,5;1.000'), { x: [[3.361, 3.5], [20578, 1000]], doubt: ['b'] });
});

// #178, četvrti krug: jedan upisani "2,7" je samo naznaka, a dok u stupcu stoji javljeno čitanje istog znaka, novo ga slijedi.
test('#178: upisani decimalni zarez nije dokaz, a javljeno čitanje vrijedi i za sljedeći upis', () => {
  const hinted = S.cellRead('2,7', {}).state;
  assert.deepEqual([hinted.proven ?? null, hinted.hint], [null, 'comma']);
  assert.equal(S.cellRead('1.850', hinted).open, true, 'naznaka se javlja');
  const standing = { ...hinted, noted: { '.': 'decimal' } };
  assert.deepEqual([S.cellRead('1.850', standing).value, S.cellRead('1.850', standing).open], [1.85, true]);
  // Javljeno čitanje ima prednost i pred kasnijim dokazom, a izbor studenta pred svime.
  assert.equal(S.cellRead('1.850', { proven: 'comma', noted: { '.': 'decimal' } }).value, 1.85);
  assert.deepEqual([S.cellRead('1,300', { noted: { ',': 'thousands' } }).value, S.cellRead('1,300', { noted: { ',': 'thousands' } }).open], [1300, true]);
  assert.equal(S.cellRead('1.850', { choice: 'thousands', noted: { '.': 'decimal' } }).value, 1850);
  // Uvezeni ili zalijepljeni stupac i "1.234,5" i dalje su dokaz.
  assert.equal(S.cellProve({}, ['2,7', '3,5']).proven, 'comma');
  assert.equal(S.cellRead('1.234,5', {}).state.proven, 'comma');
  for (const m of states) for (const noted of [{ '.': 'decimal' }, { '.': 'thousands', ',': 'thousands' }, { ',': 'decimal' }]) for (const v of [1.234, 1234, -20.578, 0.5]) {
    assert.equal(S.cellRead(S.cellShow(v, { ...m, noted }), { ...m, noted }).value, v, JSON.stringify([m, noted, v]));
  }
});
