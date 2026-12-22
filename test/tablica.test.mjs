// Studio Tablica: računska jezgra (src/js/tabljezgra.js) i zapisi brojeva (src/js/tablformat.js).
// Rezultate formula i funkcije TEXT u test/fixtures/tablica/referenca.json izračunao je LibreOffice 24.2 (skripta referenca.py u istoj mapi).
// Gdje se LibreOffice i Excel razlikuju, vrijedi Excel, a razlog i izvor su u polju "excel" datoteke slucajevi.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const J = X.tabljezgra, F = X.tablformat;
const C = createRequire(import.meta.url)('./fixtures/tablica/slucajevi.json'), R = createRequire(import.meta.url)('./fixtures/tablica/referenca.json');
const plain = (v) => (J.isErr(v) ? v.code : v);
const book = (cells, more = {}) => new J.Model({ sheets: [{ name: 'List1', cells }, ...(more.sheets || [])], names: more.names }, more.at);
const val = (m, a, si = 0) => plain(m.get(si, ...J.parseAddr(a)));
const calc = (f, cells = {}) => val(book({ ...cells, Z50: f }), 'Z50');
const refuses = (text, re) => assert.throws(() => J.toFile(text), (e) => e instanceof J.FormulaError && re.test(e.message), text);

test('formule daju iste rezultate kao LibreOffice (odstupanja od Excela su navedena)', () => {
  assert.equal(R.formulas.length, C.formulas.length, 'referencu treba ponovno izračunati: python3 test/fixtures/tablica/referenca.py');
  const m = new J.Model({ sheets: [...Object.entries(C.sheets).map(([name, cells]) => ({ name, cells })), { name: 'Rezultat', cells: Object.fromEntries(C.formulas.map((f, i) => ['A' + (i + 1), '=' + f])) }] });
  const si = m.sheets.length - 1;
  C.formulas.forEach((f, i) => {
    const got = plain(m.get(si, i, 0)), want = C.excel[f] ? C.excel[f][0] : R.formulas[i];
    if (typeof want === 'number' && typeof got === 'number') assert.ok(Math.abs(got - want) <= 1e-9 * Math.max(1e-3, Math.abs(want)), `${f}: ${got}, očekivano ${want}`);
    else assert.equal(got, want, f);
    assert.equal(!!m.node(si, i, 0).arr, C.array.includes(f), 'oznaka računanja po elementima: ' + f);
  });
});

test('zapisi brojeva i datuma jednaki su funkciji TEXT iz LibreOfficea, uz decimalni zarez', () => {
  C.formats.forEach(([v, code], i) => {
    const date = F.isDate(code), want = v === 60 ? '29.02.1900' : date ? R.formats[i] : R.formats[i].replace(/[.,]/g, (q) => (q === '.' ? ',' : '.')).trim();// 60: Excel ima nepostojeći 29. 2. 1900.
    assert.equal(F.show(v, code).text, want, v + ' ' + code);
  });
});

test('opći zapis stane u ćeliju, a hrvatski nazivi mjeseci i dana su u pravom padežu', () => {
  const g = (v) => F.show(v).text;
  assert.deepEqual([1 / 3, 100 / 3, 1234.5, 0.1 + 0.2, 1e11, 0.00001234, -5, 123456789.123, 0].map(g), ['0,333333333', '33,33333333', '1234,5', '0,3', '1E+11', '1,234E-05', '-5', '123456789,1', '0']);
  assert.equal(F.show(46100, 'd. mmmm yyyy.').text, '19. ožujka 2026.'); assert.equal(F.show(46100, 'mmmm yyyy').text, 'ožujak 2026');
  assert.equal(F.show(46100, 'dddd').text, 'četvrtak'); assert.equal(F.show(-5, 'd.m.yyyy.').text, '########');
  assert.equal(F.show(-5, '0;[Red]0').color !== '', true); assert.equal(F.show(3, '0" kom"').text, '3 kom'); assert.equal(F.show('abc', '0.00').text, 'abc');
  assert.equal(F.show(12.5, '#,##0.00\\ [$€-41A]').text, '12,50 €');
  for (const [a, b] of [['0,00', '0.00'], ['#.##0,00', '#,##0.00'], ['#,##0.00', '#,##0.00'], ['0.00', '0.00'], ['#.##0', '#,##0'], ['#,##0', '#,##0'], ['dd.mm.gggg', 'dd.mm.gggg']]) assert.equal(F.textCode(a), b, a);
});

test('ekran prima hrvatski zapis formula, a sprema oblik iz .xlsx', () => {
  const both = [['=SUM(A1:A3;1,5)', '=SUM(A1:A3,1.5)'], ['=IF(A1>=2,5;"da; ne";"1,5")', '=IF(A1>=2.5,"da; ne","1,5")'], ["='Moj list'!$A$1*2", "='Moj list'!$A$1*2"], ['=-A1%', '=-A1%'], ['=TRUE', '=TRUE']];
  for (const [ui, file] of both) { assert.equal(J.toFile(ui), file); assert.equal(J.toUi(file), ui); }
  // Formule prepisane iz engleskih uputa i mala slova
  assert.equal(J.toFile('=round(a1,2)'), '=ROUND(A1,2)'); assert.equal(J.toFile('=IF(A1>5,10,20.5)'), '=IF(A1>5,10,20.5)'); assert.equal(J.toFile('=A1*1.5'), '=A1*1.5'); assert.equal(J.toFile('=SUM(A1:A2'), '=SUM(A1:A2)');
  assert.equal(J.toFile('=IF(A1≥2;“da”;"ne")'), '=IF(A1>=2,"da","ne")');
  // Zarez koji bi mogao biti i decimalni i razdjelnik se ne pogađa
  refuses('=IF(A1>5,10,20)', /točkom sa zarezom/); refuses('=ROUND(5,2)', /ROUND traži 2 argumenta, a ima ih 1/); refuses('=SUM(1;*2)', /ne očekujem „\*”/); refuses('=1+', /nije dovršena/); refuses('=SUM(A1))', /ne očekujem „\)”/);
  refuses('="a', /navodnik/); refuses('=A1~B1', /Znak „~”/); refuses('=' + '('.repeat(100) + '1', /ugniježđenih/); refuses('=' + '-'.repeat(100) + '1', /presložena/); refuses('=' + '1+'.repeat(1500) + '1', /preduga/);
  assert.equal(calc('=NEPOSTOJI(1)'), '#NAME?'); assert.equal(calc('=nesto'), '#NAME?'); assert.equal(J.usesUnknown(J.parse('=1+NEPOSTOJI(1)')), true); assert.equal(J.usesUnknown(J.parse('=SUM(A1)')), false);
});

test('unos u ćeliju: brojevi, postotak, iznos, datum, vrijeme, tekst i šifre s vodećom nulom', () => {
  const r = (t) => { const q = F.read(t); return q.n ? [q.raw, q.n] : q.raw; };
  assert.deepEqual(['12', '1,5', '1.5', '-3,25', '1.234', '1.234,50', '1 234', '1e3', '0.125'].map(r), [12, 1.5, 1.5, -3.25, [1234, '#,##0'], [1234.5, '#,##0.00'], [1234, '#,##0'], 1000, 0.125]);
  assert.deepEqual(['12,5%', '5%', '10 €', '€ 3,5'].map(r), [[0.125, '0.00%'], [0.05, '0%'], [10, '#,##0.00\\ "€"'], [3.5, '#,##0.00\\ "€"']]);
  assert.deepEqual(['19.3.2026.', '19. 3. 2026.', '2026-03-19', '8:30', '19.3.2026. 18:00', '29.2.2025.', '31.4.2026.', '25:10'].map(r), [[46100, 'd.m.yyyy.'], [46100, 'd.m.yyyy.'], [46100, 'd.m.yyyy.'], [8.5 / 24, 'h:mm'], [46100.75, 'd.m.yyyy. h:mm'], '29.2.2025.', '31.4.2026.', '25:10']);
  assert.deepEqual(['0036512345', '12345678901234567', "'5", "'=a", 'true', '', '  '].map(r), ['0036512345', '12345678901234567', '5', "'=a", true, null, null]);
  // Uređivanje pa potvrda bez izmjene ne mijenja sadržaj
  for (const [raw, code] of [[1.5, ''], ['5', ''], ["'=a", ''], ['=SUM(A1,2)', ''], [46100.75, 'd.m.yyyy. h:mm'], [0.354166666666667, 'h:mm'], [0.125, '0.00%'], [true, ''], ['0036', ''], [1e-7, ''], [-2.5e20, '']]) {
    const back = F.read(F.edit(raw, code)).raw; if (typeof raw === 'number') assert.ok(Math.abs(back - raw) <= Math.abs(raw) * 1e-10, raw); else assert.deepEqual(back, raw);
  }
});

test('ovisnosti: promjena ponovno računa samo ono što o njoj ovisi, i dolazi do istog kao računanje ispočetka', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const cells = {}, at = (r, c) => J.addr(r, c);
  for (let i = 0; i < 300; i++) { const r = rnd(20), c = rnd(8); cells[at(r, c)] = rnd(3) ? rnd(50) : `=SUM(${at(rnd(20), rnd(8))}:${at(rnd(20), rnd(8))})/${1 + rnd(3)}`; }
  const m = book({ ...cells });
  for (let k = 0; k < 200; k++) {
    const r = rnd(20), c = rnd(8), raw = [null, rnd(90), `=${at(rnd(20), rnd(8))}+1`, `=MAX(${at(rnd(20), 0)}:${at(rnd(20), 7)})`][rnd(4)];
    m.set([[0, r, c, raw]]); if (raw === null) delete cells[at(r, c)]; else cells[at(r, c)] = raw;
    if (k % 20 === 0) { const fresh = book({ ...cells }); for (const a of Object.keys(cells)) assert.deepEqual(val(m, a), val(fresh, a), `korak ${k}, ${a} ${cells[a]}`); }
  }
  const runs = [], q = book({ A1: 1, B1: '=A1+1', C1: '=B1*2', D1: '=5+5' }), run = q.run.bind(q); q.run = (n) => { runs.push(J.addr(n.r, n.c)); run(n); };
  q.set([[0, 0, 0, 10]]); assert.deepEqual(runs, ['B1', 'C1']); assert.equal(val(q, 'C1'), 22);
});

test('kružna referenca označava samo ćelije u krugu; dugi lanci i velike tablice prolaze', () => {
  const m = book({ A1: '=B1', B1: '=C1+1', C1: '=A1', D1: '=IFERROR(A1,"krug")', E1: '=E1', F1: 5, G1: '=SUM(G1:G3)' });
  assert.deepEqual(['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].map((a) => val(m, a)), ['#CIKLUS!', '#CIKLUS!', '#CIKLUS!', 'krug', '#CIKLUS!', 5, '#CIKLUS!']);
  m.set([[0, 0, 2, 4]]); assert.deepEqual(['A1', 'B1', 'C1', 'D1'].map((a) => val(m, a)), [5, 5, 4, 5], 'prekinut krug opet se računa');
  const chain = { A1: 1 }; for (let i = 2; i <= 10000; i++) chain['A' + i] = `=A${i - 1}+1`;
  const long = book(chain); assert.equal(val(long, 'A10000'), 10000); long.set([[0, 0, 0, 5]]); assert.equal(val(long, 'A10000'), 10004);
});

test('kopiranje, umetanje, brisanje, premještanje i preimenovanje prate reference', () => {
  assert.equal(J.shift('=A1+$A1+A$1+$A$1+SUM(B2:B4)', 1, 1), '=B2+$A2+B$1+$A$1+SUM(C3:C5)'); assert.equal(J.shift('=A1', -1, 0), '=#REF!'); assert.equal(J.shift('=SUM(A:A)+SUM(1:1)', 1, 1), '=SUM(B:B)+SUM(2:2)'); assert.equal(J.shift('="A1"&List2!B1', 1, 0), '="A1"&List2!B2');
  const ins = (f, at, n, axis = 0) => J.adjust(f, 'List1', 'List1', axis, at, n);
  assert.equal(ins('=A1+A5+SUM(A2:A5)', 2, 1), '=A1+A6+SUM(A2:A6)'); assert.equal(ins('=$A$5', 0, 2), '=$A$7'); assert.equal(ins('=List2!A5', 0, 2), '=List2!A5'); assert.equal(ins('=SUM(A:A)', 0, 1), '=SUM(A:A)'); assert.equal(ins('=SUM(A:C)', 1, 1, 1), '=SUM(A:D)');
  assert.equal(ins('=A3+SUM(A2:A5)', 2, -1), '=#REF!+SUM(A2:A4)'); assert.equal(ins('=SUM(A2:A3)', 1, -2), '=SUM(#REF!)'); assert.equal(ins('=SUM(A2:A9)', 0, -4), '=SUM(A1:A5)'); assert.equal(ins('=SUM(A2:A5)', 3, -6), '=SUM(A2:A3)');
  assert.equal(J.follow('=A1+SUM(A1:A2)+B9', 'List1', 'List1', [0, 0, 1, 0], 4, 1, 'List1'), '=B5+SUM(B5:B6)+B9'); assert.equal(J.follow('=List1!A1', 'List2', 'List1', [0, 0, 1, 0], 0, 0, 'List2'), '=A1');
  assert.equal(J.renameSheet('=List1!A1+List2!A1', 'list1', 'Moj list'), "='Moj list'!A1+List2!A1"); assert.equal(J.quoteSheet("O'Brien"), "'O''Brien'"); assert.equal(J.quoteSheet('A1'), "'A1'");
});

test('više listova, nazivi raspona, lista kojeg nema i rezultat s više vrijednosti', () => {
  const more = { sheets: [{ name: 'Drugi', cells: { A1: 4, A2: 6 } }], names: { Stopa: 'Drugi!$A$1', Sve: 'Drugi!$A$1:$A$2' } };
  const m = book({ A1: '=stopa*2', A2: '=SUM(Sve)', A3: '=drugi!A2', A4: '=Treci!A1', A5: '=Drugi!A1:A2', A6: '=A1:A3*2' }, more);
  assert.deepEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((a) => val(m, a)), [8, 10, 6, '#REF!', '#VALUE!', '#VALUE!']);
  m.set([[1, 0, 0, 5]]); assert.equal(val(m, 'A1'), 10); assert.equal(val(m, 'A2'), 11);
  assert.equal(plain(m.evaluate('=SUM(Drugi!A1:A2)+1')), 12);
});

test('jezgra ne izvršava tekst kao kod', () => {
  for (const f of ['tabljezgra', 'tablformat']) assert.ok(!/\beval\b\s*\(|new Function|\bFunction\s*\(|import\s*\(/.test(readFileSync(new URL(`../src/js/${f}.js`, import.meta.url), 'utf8')), f);
  for (const t of ['=constructor(1)', '=__proto__', '=toString(1)', '=this']) assert.equal(calc(J.toFile(t)), '#NAME?', t);
});
