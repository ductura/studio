// Studio Statistika: izbor analiza, provjera stanja, nalaz, upozorenja i vodič (src/js/statizvjestaj.js).
// Brojevi u nalazima uspoređuju se s vrijednostima iz scipyja i statsmodelsa (test/fixtures/statistika/referenca.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const A = X.statizvjestaj, S = X.studiji, Pro10 = X.pro10.Pro10;
const R = createRequire(import.meta.url)('./fixtures/statistika/referenca.json');
const plain = (v) => JSON.parse(JSON.stringify(v));
const v = (name, x, level = 2, labels = [], miss = []) => ({ name, level, labels, miss, x });
const state = (vars, t, more = {}) => {
  const n = Math.max(...vars.map((q) => q.x.length));
  const s = A.fit({ ...A.initial(), vars: vars.map((q) => ({ ...q, x: [...q.x, ...Array(n - q.x.length).fill(null)] })), demo: false, y: [], g: -1, ...more, o: { ...A.initial().o, ...more.o } }, t);
  Object.assign(s, more, { o: { ...s.o, ...more.o } });
  assert.equal(A.valid(s), true, t + ' stanje');
  return s;
};
const said = (r) => r.sentence.map(A.plain).join(' ');
const grouped = (...g) => [v('Rezultat', g.flat()), v('Skupina', g.flatMap((x, i) => x.map(() => i + 1)), 0, g.map((_, i) => [i + 1, 'ABC'[i]]))];
const hr = (x, d = 2) => x.toFixed(d).replace('.', ',').replace(/^-(?=.*[1-9])/, '−');

test('svaka analiza na početnim podacima daje valjano stanje, nalaz, tablicu i graf', () => {
  for (const t of A.TESTS) {
    const s = A.fit(A.initial(), t.id), r = A.run(s);
    assert.equal(A.valid(s), true, t.id); assert.equal(r.error, undefined, t.id + ': ' + r.error);
    assert.ok(r.sentence.length && r.tables.length && r.chart.kind && r.brief !== undefined, t.id);
    const all = JSON.stringify(r);
    assert.ok(!/NaN|undefined|Infinity/.test(all), t.id); assert.ok(!/[–—]/.test(all), t.id + ' ima dugu crticu'); assert.ok(!/dokazan|dokazuje/i.test(all), t.id);
    for (const q of r.tables) for (const row of q.rows) assert.equal(row.length, q.head.length, t.id + ' ' + q.title);
  }
});

test('nalaz navodi iste brojeve kao scipy: t test, Welch, ANOVA, hi-kvadrat, korelacija i regresija', () => {
  const { a, b, c } = R.samples, two = grouped(a, b), w = R.t2;
  assert.match(said(A.run(state(two, 't2'))), new RegExp(`t\\(39\\) = ${hr(w.student.t)}; p = ${hr(w.student.p, 3)}; d = ${hr(w.d)}; 95 % CI \\[${hr(w.dCi[0])}; ${hr(w.dCi[1])}\\]\\.$`));
  assert.match(said(A.run(state(two, 't2', { o: { equal: false } }))), new RegExp(`t\\(${hr(w.welch.df)}\\) = ${hr(w.welch.t)}; p = ${hr(w.welch.p, 3)}.*Welch`));
  assert.match(said(A.run(state(two, 't2', { dot: true }))), /t\(39\) = −0\.90, p = \.374, d = −0\.28, 95 % CI \[−0\.90, 0\.34\]/, 'APA zapis s točkom, bez vodeće nule za p');
  assert.match(said(A.run(state(grouped(a, b, c), 'anova'))), new RegExp(`F\\(2, 53\\) = ${hr(R.anova.f)}; p = ${hr(R.anova.p, 3)}; η² = ${hr(R.anova.eta2)}`));
  const cross = R.chi.t23, x = cross.flatMap((r, i) => r.flatMap((n, j) => Array(n).fill([i + 1, j + 1])));
  assert.match(said(A.run(state([v('Red', x.map((q) => q[0]), 0), v('Stupac', x.map((q) => q[1]), 0)], 'chi', { y: [0], g: 1 }))), new RegExp(`χ²\\(2, N = 54\\) = ${hr(R.chi.chi[0])}; p = ${hr(R.chi.chi[1], 3)}; V = ${hr(R.chi.v)}`));
  const uv = [v('u', R.reg.u), v('v', R.reg.v), v('z', R.reg.z), v('y', R.reg.y)];
  assert.match(said(A.run(state(uv, 'corr', { y: [0, 1] }))), new RegExp(`r\\(32\\) = ${hr(R.pearson[0])}`));
  assert.match(said(A.run(state(uv, 'reg', { y: [3], x: [0, 1, 2] }))), new RegExp(`F\\(3, 30\\) = ${hr(R.reg.multiple.f)}; p < 0,001; R² = ${hr(R.reg.multiple.r2)}`));
});

test('ponovljena mjerenja: ANOVA s korekcijom, Friedman i McNemar navode brojeve iz statsmodelsa, pingouina i scipyja', () => {
  const m = R.rm, cols = m.cols.map((x, i) => v('Test ' + (i + 1), x)), y = [0, 1, 2, 3];
  assert.match(said(A.run(state(cols, 'rm', { y }))), new RegExp(`F\\(3, 33\\) = ${hr(m.f)}; p = ${hr(m.p, 3)}; parcijalna η² = ${hr(m.np2)}`));
  assert.match(said(A.run(state(cols, 'rm', { y, o: { equal: false } }))), new RegExp(`F\\(${hr(3 * m.gg)}; ${hr(33 * m.gg)}\\) = ${hr(m.f)}; p = ${hr(m.pGG, 3)}.*Greenhouse-Geisserova`));
  const f = R.friedman, r = A.run(state(f.cols.map((x, i) => v('Ocjena ' + (i + 1), x, 1)), 'fr', { y: [0, 1, 2] }));
  assert.match(said(r), new RegExp(`χ²\\(2\\) = ${hr(f.q[0])}; p < 0,001; W = ${hr(f.w)}`)); assert.match(said(r), /„Ocjena 1” i „Ocjena 2” \(p = 0,005\)/);
  // Šifre kategorija smiju se razlikovati među varijablama: uspoređuju se natpisi.
  const [b, c, p] = R.mcnemar[0], pairs = [...Array(20).fill([1, 1]), ...Array(b).fill([1, 2]), ...Array(c).fill([2, 1]), ...Array(9).fill([2, 2])];
  const before = v('Prije', pairs.map((q) => q[0]), 0, [[1, 'Da'], [2, 'Ne']]), after = v('Poslije', pairs.map((q) => 3 - q[1]), 0, [[2, 'Da'], [1, 'Ne']]);
  const mn = A.run(state([before, after], 'mn', { y: [0, 1] }));
  assert.match(said(mn), new RegExp(`„Da” statistički se značajno promijenio .*\\(72,7 %\\).*\\(52,3 %\\).*N = 44; p = ${hr(p, 3)}; omjer izgleda = 4,00`));
  assert.deepEqual(plain(mn.tables[0].rows.slice(0, 2).map((q) => q.slice(1, 3).map((k) => k.v))), [[20, b], [c, 9]]);
  assert.match(A.run(state([before, v('Skupina', pairs.map((_, i) => i % 2), 0, [[0, 'A'], [1, 'B']])], 'mn', { y: [0, 1] })).error, /iste dvije kategorije/);
  assert.match(A.run(state([before, { ...before, name: 'Isto' }], 'mn', { y: [0, 1] })).error, /Nitko nije promijenio/);
});

test('promjena analize bira varijable po razini mjerenja i čuva izbor koji joj odgovara', () => {
  const pick = (s) => [s.y.map((i) => s.vars[i].name), s.g < 0 ? null : s.vars[s.g].name], from = (y, ...ids) => { const s = { ...A.initial(), y }; for (const id of ids) A.fit(s, id); return plain(pick(s)); };
  assert.deepEqual(from([4], 'chi'), [['Prolaz'], 'Skupina']);
  assert.deepEqual(from([4], 'corr', 'chi'), [['Prolaz'], 'Skupina'], 'San (sati) ima malo različitih vrijednosti, ali nije kategorija');
  assert.deepEqual(from([6], 'chi')[0], ['Motivacija 1'], 'ordinalni izbor odgovara tablici frekvencija');
  assert.deepEqual(from([2], 'kw'), [['Učenje (sati)'], 'Skupina']); assert.deepEqual(from([5], 'freq')[0], ['Prolaz']);
  assert.deepEqual(from([4], 'rm')[0], ['Početni test', 'Završni test', 'Odgođeni test']); assert.deepEqual(from([4], 'mn')[0], ['Plan učenja prije', 'Plan učenja poslije']);
  // Bez ijedne kategorije nudi se ono što postoji, a brojčana varijabla odabrana unutar analize ostaje.
  const few = A.fit({ ...A.initial(), vars: [v('a', [1, 2, 1, 2]), v('b', [1, 1, 2, 2])], y: [0], g: -1 }, 'chi'); assert.deepEqual(plain([few.y, few.g]), [[0], 1]);
  const own = A.fit(A.initial(), 'chi'); own.y = [1]; A.fit(own); assert.deepEqual(plain(own.y), [1]);
});

test('značajnost: rečenica prati p, a neznačajan nalaz ne tvrdi da razlike nema', () => {
  const no = A.run(state(grouped(R.samples.a, R.samples.b), 't2'));
  assert.match(said(no), /ne razlikuju se statistički značajno/); assert.ok(no.notes.some((n) => /nije dokaz/.test(n.text)));
  const yes = A.run(state(grouped([1, 2, 3, 4, 5], [11, 12, 13, 15, 14]), 't2'));
  assert.match(said(yes), /statistički se značajno razlikuju/); assert.ok(!yes.notes.some((n) => /nije dokaz/.test(n.text)));
});

test('upozorenja: male očekivane frekvencije, vrlo male skupine, nejednake varijance, više od dvije skupine, obrnuta čestica', () => {
  const warn = (r) => r.notes.filter((n) => n.kind === 'warn').map((n) => n.text).join(' | ');
  const t = R.chi.t22.flatMap((r, i) => r.flatMap((n, j) => Array(n).fill([i, j])));
  const small = A.run(state([v('A', t.map((q) => q[0]), 0), v('B', t.map((q) => q[1]), 0)], 'chi', { y: [0], g: 1 }));
  assert.match(warn(small), /Očekivane frekvencije su male: 1 od 4/); assert.match(said(small), new RegExp(`Fisherov točan test, N = 24; p = ${hr(R.chi.fisher, 3)}`));
  assert.match(warn(A.run(state(grouped([1, 2, 4], [3, 5, 9]), 't2'))), /Vrlo malo podataka \(najmanje 3\)/);
  assert.match(warn(A.run(state(grouped([10, 10.1, 9.9, 10, 10.2, 9.8, 10, 10.1], [1, 25, 3, 40, 12, 18, 2, 33]), 't2'))), /Varijance skupina izgledaju nejednako/);
  assert.match(warn(A.run(state(grouped([1, 2, 3], [2, 3, 5], [4, 6, 9]), 't2'))), /samo dvije od 3 skupina/);
  const items = R.alpha.items.map((x, i) => v('č' + (i + 1), i ? x : x.map((q) => 6 - q), 1));
  assert.match(warn(A.run(state(items, 'alpha', { y: [0, 1, 2, 3, 4] }))), /Negativna veza.*č1/);
  const back = A.derive(state(items, 'alpha'), 'reverse', [0], [1, 5]); assert.deepEqual(plain(back.x), R.alpha.items[0]);
});

test('kad se test ne može izračunati, korisnik dobiva razlog, a ne prazan ili kriv broj', () => {
  const err = (r, re) => assert.match(r.error, re);
  err(A.run(state(grouped([5, 5, 5], [5, 5, 5]), 't2')), /raspršenje/); err(A.run(state(grouped([1, 2, 3]), 't2', { g: 1 })), /samo jednu skupinu/); err(A.run(state(grouped([1], [2]), 't2')), /Premalo/);
  err(A.run(state([v('x', [1, 2, 3])], 't2')), /dijeli podatke/); err(A.run(state([v('x', [null, null])], 'desc')), /nijednu vrijednost/); err(A.run(state([v('x', [1, 2, 3])], 'corr')), /najmanje dvije/);
  err(A.run(state([v('a', [1, 2, 3, 4, 5, 6]), v('b', [2, 4, 6, 8, 10, 12]), v('y', [1, 3, 2, 5, 4, 7])], 'reg', { y: [2], x: [0, 1] })), /preklapaju/);
});

test('nedostajuće vrijednosti: oznaka 99 ne ulazi u izračun, a izostavljeni slučajevi su navedeni', () => {
  const r = A.run(state([v('x', [1, 2, 99, 4, 5], 2, [], [99]), v('y', [2, 1, 5, null, 6])], 'corr', { y: [0, 1] }));
  assert.equal(r.tables[0].rows[0][1].v, 3); assert.ok(r.notes.some((n) => /2 slučaja bez potpunih/.test(n.text)));
});

test('nominalni prediktor postaje skup usporedbi s prvom kategorijom', () => {
  // Dvije kategorije: koeficijent je razlika prosjeka, a p jednak p Studentova t testa.
  const s = state(grouped(R.samples.a, R.samples.b), 'reg', { y: [0], x: [1] }), row = A.run(s).tables[0].rows[1];
  assert.equal(row[0], 'Skupina: B'); assert.ok(Math.abs(row[5].v - R.t2.student.p) < 1e-10);
});

test('stanje: valid odbija neispravne zapise, a granice veličine vrijede', () => {
  const bad = (f) => { const s = plain(A.initial()); f(s); assert.equal(A.valid(s), false, f.toString()); };
  assert.equal(A.valid(plain(A.initial())), true);
  for (const f of [(s) => { s.vars = []; }, (s) => s.vars[0].x.pop(), (s) => { s.vars[0].x[0] = '1'; }, (s) => { s.vars[0].x[0] = NaN; }, (s) => { s.vars[1].name = s.vars[0].name; }, (s) => { s.vars[0].name = ' '; }, (s) => { s.test = 'x'; }, (s) => { s.y = [99]; }, (s) => { s.y = [1, 1]; }, (s) => { s.g = 40; }, (s) => { s.o.pair = [1, 1]; }, (s) => { s.view = 2; }, (s) => { s.vars[0].labels.push([1, 'x']); }, (s) => { s.vars[0].level = 3; }, (s) => { delete s.demo; }]) bad(f);
  const big = (rows, vars) => ({ ...plain(A.initial()), vars: Array.from({ length: vars }, (_, i) => v('v' + i, Array(rows).fill(1))), y: [0], g: -1 });
  assert.equal(A.valid(big(1000, 10)), true); assert.equal(A.valid(big(1000, 11)), false); assert.equal(A.valid(big(1001, 1)), false);
});

test('nove varijable: prosjek, zbroj, z i logaritam; osoba bez odgovora ostaje bez vrijednosti', () => {
  const s = state([v('a', [1, 2, null, 4]), v('b', [3, 4, 5, 8])], 'desc');
  assert.deepEqual(plain(A.derive(s, 'mean', [0, 1]).x), [2, 3, null, 6]); assert.deepEqual(plain(A.derive(s, 'sum', [0, 1]).x), [4, 6, null, 12]);
  const z = A.derive(s, 'z', [1]).x; assert.ok(Math.abs(z.reduce((p, q) => p + q, 0)) < 1e-9);
  assert.throws(() => A.derive(state([v('a', [0, 1])], 'desc'), 'ln', [0]), /pozitivne/); assert.throws(() => A.derive(s, 'reverse', [1], [1, 5]), /obuhvatiti/);
});

test('vodič: svaki put završava analizom koja postoji ili otvorenom napomenom da je nema', () => {
  let ends = 0;
  const walk = (n) => { if (n.a) { assert.ok(n.q.endsWith('?')); n.a.forEach(([t, next]) => { assert.ok(t); walk(next); }); return; } ends++; assert.ok(n.why); if (n.test) assert.ok(A.test(n.test), n.test); else assert.match(n.why, /nema/); };
  walk(A.GUIDE); assert.ok(ends >= 18); assert.ok(!/ponovljen|Friedman|McNemar/.test(JSON.stringify(plain(A.GUIDE)).match(/"test":null.*?nema/g).join()));
});

test('modul studija: primjer, opis za čitač zaslona i izvoz CSV s decimalnim zarezom', async () => {
  const api = Pro10.get('stats'), three = api.example();
  assert.deepEqual(plain(three.map((s) => s.test)), ['desc', 'anova', 'reg']); for (const s of three) assert.equal(Pro10.valid('stats', s), true);
  assert.match(api.describe(A.initial()), /^Jednosmjerna ANOVA\. Prosjeci/);
  assert.equal(S.hasExporter('stats'), true);
  const rows = A.csvRows(A.run(A.initial()));
  assert.ok(rows.some((r) => r[0] === 'Između skupina' && Math.abs(r[4] - 25.49457928236692) < 1e-9), 'F iz scipyja za ogledne podatke');
});
