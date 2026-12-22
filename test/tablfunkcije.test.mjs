// Studio Tablica: knjižnica funkcija (src/js/tablfunkcije.js). Većinu funkcija uspoređuje s LibreOfficeom test/tablica.test.mjs (slucajevi.json);
// ovdje je ono što LibreOffice 24.2 nema (XLOOKUP, XMATCH), što ovisi o trenutku ili sjemenu, i potpunost popisa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const J = X.tabljezgra, U = X.tablfunkcije;
const C = createRequire(import.meta.url)('./fixtures/tablica/slucajevi.json');
const plain = (v) => (J.isErr(v) ? v.code : v);
const model = (extra, at) => new J.Model({ sheets: [...Object.entries(C.sheets).map(([name, cells]) => ({ name, cells })), { name: 'T', cells: extra }] }, at);
const calc = (f, at) => { const m = model({ A1: f }, at); return plain(m.get(m.sheets.length - 1, 0, 0)); };

test('svaka funkcija ima provjeru: u usporedbi s LibreOfficeom ili ovdje', () => {
  const used = new Set(C.formulas.flatMap((f) => J.lex(f).filter((q) => q.t === 'fn').map((q) => q.v)));
  // Stariji nazivi istih funkcija: vežu se na istu izvedbu, pa ih provjerava noviji naziv.
  const run = new Map(U.names().map((n) => [n, J.FN.get(n).run])), tested = new Set([...used].map((n) => run.get(n)));
  const here = ['XLOOKUP', 'XMATCH', 'RAND', 'RANDBETWEEN', 'TODAY', 'NOW', 'DATEVALUE', 'TIMEVALUE', 'CEILING.MATH', 'FLOOR.MATH', 'SINH', 'COSH', 'TANH', 'ATAN', 'ISNONTEXT', 'CLEAN', 'UNICHAR', 'UNICODE', 'TRUE', 'FALSE'];
  assert.equal(U.names().filter((n) => !tested.has(run.get(n)) && !here.includes(n)).join(), '');
  assert.ok(U.names().length >= 190, String(U.names().length));
  for (const n of C.xlfn) assert.ok(U.PREFIXED.has(n), n); assert.equal(U.PREFIXED.has('SUMIFS'), false);
});

test('XLOOKUP i XMATCH: točno, najbliže manje i veće, zamjenski znakovi, od kraja, cijeli redak', () => {
  // Isti traženi redak daju VLOOKUP i MATCH, koji su uspoređeni s LibreOfficeom.
  assert.equal(calc('=XLOOKUP("Split",Podaci!A2:A7,Podaci!C2:C7)=VLOOKUP("Split",Podaci!A2:D7,3,FALSE)'), true);
  assert.equal(calc('=XLOOKUP(70,Novac!D1:D5,Novac!E1:E5,,-1)=VLOOKUP(70,Novac!D1:E5,2)'), true);
  assert.equal(calc('=XLOOKUP(70,Novac!D1:D5,Novac!E1:E5,"nema",1)'), 'vrlo dobar'); assert.equal(calc('=XLOOKUP(70,Novac!D1:D5,Novac!E1:E5)'), '#N/A'); assert.equal(calc('=XLOOKUP(70,Novac!D1:D5,Novac!E1:E5,"nema")'), 'nema');
  assert.equal(calc('=XLOOKUP("Split",Podaci!A2:A7,Podaci!B2:B7,,0,-1)'), 'torba', 'zadnji pogodak'); assert.equal(calc('=XLOOKUP("Os*",Podaci!A2:A7,Podaci!C2:C7,,2)'), 3); assert.equal(calc('=XLOOKUP("veljača",Novac!G1:I1,Novac!G2:I2)'), 200);
  assert.equal(calc('=SUM(XLOOKUP("Split",Podaci!A2:A7,Podaci!C2:D7))'), 7.4); assert.equal(calc('=XLOOKUP("Split",Podaci!A2:A7,Podaci!C2:D7)'), '#VALUE!', 'više vrijednosti ne stane u ćeliju');
  assert.equal(calc('=XMATCH("Rijeka",Podaci!A2:A7)=MATCH("Rijeka",Podaci!A2:A7,0)'), true); assert.equal(calc('=XMATCH(4,Podaci!C2:C7,1)'), 2); assert.equal(calc('=XLOOKUP("x",Podaci!A2:A7,Podaci!C2:C4)'), '#N/A'); assert.equal(calc('=XLOOKUP("Split",Podaci!A2:A7,Podaci!C2:C4)'), '#VALUE!');
});

test('današnji dan i slučajni brojevi ovise samo o zadanom trenutku i sjemenu', () => {
  assert.equal(calc('=TODAY()', { now: 46100.75 }), 46100); assert.equal(calc('=NOW()', { now: 46100.75 }), 46100.75);
  const a = calc('=RAND()', { seed: 5 }); assert.ok(a >= 0 && a < 1); assert.equal(calc('=RAND()', { seed: 5 }), a); assert.notEqual(calc('=RAND()', { seed: 6 }), a); assert.equal(calc('=RAND()=RAND()'), false);
  const cells = {}; for (let i = 1; i <= 3000; i++) cells['A' + i] = '=RANDBETWEEN(1,6)';
  const m = model(cells, { seed: 11 }), n = Array(7).fill(0); for (let i = 0; i < 3000; i++) n[m.get(m.sheets.length - 1, i, 0)]++;
  assert.equal(n[0], 0); assert.ok(n.slice(1).reduce((s, q) => s + (q - 500) ** 2 / 500, 0) < 20.52, 'hi-kvadrat, 5 stupnjeva slobode, p = 0,001: ' + n);
});

test('rubni slučajevi: hrvatski datumi i brojevi u tekstu, skriveni redci, velika kamata, dodatne funkcije', () => {
  assert.equal(calc('=DATEVALUE("19.3.2026.")'), 46100); assert.equal(calc('=TIMEVALUE("18:00")'), 0.75); assert.equal(calc('="1,5"+1'), 2.5); assert.equal(calc('=VALUE("12,5%")'), 0.125); assert.equal(calc('=YEAR("19.3.2026.")'), 2026);
  assert.equal(calc('=TEXT(1234.5,"#.##0,00")&"|"&TEXT(1234.5,"#,##0.00")&"|"&TEXT(46100,"dd.mm.yyyy.")'), '1.234,50|1.234,50|19.03.2026.'); assert.equal(calc('=1/3&""'), '0,333333333333333'); assert.equal(calc('=COUNTIF(Podaci!D2:D7,">1,2")'), 4);
  // Primjeri iz Microsoftova opisa funkcija CEILING.MATH i FLOOR.MATH
  assert.deepEqual(['=CEILING.MATH(24.3,5)', '=CEILING.MATH(-8.1,2)', '=CEILING.MATH(-5.5,2,-1)', '=FLOOR.MATH(24.3,5)', '=FLOOR.MATH(-8.1,2)', '=FLOOR.MATH(-5.5,2,-1)'].map((f) => calc(f)), [25, -8, -6, 20, -10, -4]);
  assert.equal(calc('=UNICHAR(8364)&UNICODE("€")'), '€8364'); assert.equal(calc('=CLEAN("a"&CHAR(10)&"b")'), 'ab'); assert.equal(calc('=ISNONTEXT(1)'), true); assert.ok(Math.abs(calc('=COSH(1)^2-SINH(1)^2+TANH(0)+ATAN(1)*4-PI()') - 1) < 1e-12); assert.equal(calc('=AND(TRUE(),NOT(FALSE()))'), true);
  const s = { sheets: [{ name: 'L', cells: { A1: 1, A2: 2, A3: 4, A4: '=SUBTOTAL(9,A1:A3)', A5: '=SUBTOTAL(9,A1:A4)', A6: '=SUM(A1:A3)' }, hide: [1], fh: [1] }] }, m = new J.Model(s);
  assert.deepEqual([3, 4, 5].map((r) => m.get(0, r, 0)), [5, 5, 7]); m.sheets[0].hidden = new Set(); m.sheets[0].filtered = new Set(); m.set([]); assert.equal(m.get(0, 3, 0), 7);
  // Redak skriven rukom: 9 ga broji, 109 ne.
  const h = new J.Model({ sheets: [{ name: 'L', cells: { A1: 1, A2: 2, A3: 4, B1: '=SUBTOTAL(9,A1:A3)', B2: '=SUBTOTAL(109,A1:A3)' }, hide: [1] }] }); assert.deepEqual([h.get(0, 0, 1), h.get(0, 1, 1)], [7, 5]);
  // Povrat uloženog iznosa: 100 -> 1000 za godinu je 900 %; provjera uvrštavanjem, NPV mora biti nula
  assert.ok(Math.abs(new J.Model({ sheets: [{ name: 'L', cells: { A1: -100, A2: 1000, A3: '=IRR(A1:A2)' } }] }).get(0, 2, 0) - 9) < 1e-9);
  for (const f of ['=PMT(0.05,0,100)', '=RATE(10,100,1000)', '=NPER(0.1,-1,1000)', '=DDB(100,10,5,9)', '=FACT(171)', '=EFFECT(0,4)']) assert.equal(calc(f), '#NUM!', f);
});

const NUMBERS = [0, 1, -1, 0.5, 2, 12, 1e3, 99999, 1e6, 1e9, 1e12, 1e15, 1e100, 1e308, -1e9, -1e308, 1e-9, 1e-300, 2958465];
const OTHER = ['TRUE', '"x"', '""', 'REPT("a*",16000)', 'REPT(" ",32000)', '"*a*a*a*a*b"', 'D1:D400', 'E1:E400', 'D1:E1', 'Z9', '1/0', ''];

test('nijedna funkcija s krajnjim argumentima ne traje dugo i ne vraća NaN, beskonačno ili predug tekst', () => {
  const cells = {}; for (let i = 1; i <= 400; i++) { cells['D' + i] = i % 7 ? i * 1.5 : -i; cells['E' + i] = 40000 + i; }
  const m = new J.Model({ sheets: [{ name: 'L', cells }] }, { now: 46100 }); let seed = 7, slow = [], count = 0; const pick = (list) => list[(seed = (seed * 48271) % 2147483647) % list.length];
  const run = (n, args) => {
    const f = '=' + n + '(' + args.join(',') + ')', t = performance.now(); m.set([[0, 0, 0, f]]); const v = m.get(0, 0, 0), ms = performance.now() - t; count++;
    if (ms > 400) slow.push(f + ' ' + ms.toFixed(0) + ' ms');
    assert.ok(typeof v !== 'number' || Number.isFinite(v), f + ' = ' + v); assert.ok(typeof v !== 'string' || v.length <= 32767, f); assert.ok(J.isErr(v) || ['number', 'string', 'boolean'].includes(typeof v), f + ' = ' + typeof v);
  };
  for (const n of U.names()) {
    const d = J.FN.get(n), least = d.min, most = Math.min(d.max === 255 || d.max === 254 ? least + 2 : d.max, 7);
    for (const v of NUMBERS) for (const k of new Set([least, most])) if (k) run(n, Array(k).fill(v));
    for (let i = 0; i < 80; i++) { const k = least + Math.floor((most - least + 1) * (i % 4) / 4); if (k) run(n, Array.from({ length: k }, () => pick(i % 3 ? NUMBERS : [...NUMBERS, ...OTHER]))); }
  }
  assert.ok(count > 15000, String(count)); assert.ok(slow.length <= 2, 'sporo: ' + slow.slice(0, 20).join('\n')); // dva sporija mjerenja dopušta zbog opterećenog računala
  for (const f of ['=COMBIN(1e15,5e14)', '=PERMUT(1e12,1e11)', '=EDATE(1,1e12)']) assert.equal(calc(f), '#NUM!', f);
  // Zatvoreni oblik umjesto petlje: zajam kojem se glavnica praktički ne vraća, i otpis kroz milijardu razdoblja.
  assert.ok(Math.abs(calc('=CUMIPMT(0.01,1e9,1000,1,1e9,0)') + 9999999000) < 1); assert.equal(calc('=CUMPRINC(0.01,1e9,1000,1,1e9,0)'), -1000); assert.equal(calc('=DB(1,1,1e9,1e9)'), 0); assert.ok(calc('=DDB(1,0,1e9,1e9)') < 3e-10);
  assert.equal(calc('=1E+308*10'), '#NUM!'); assert.equal(calc('=-(1E+308*10)'), '#NUM!'); assert.equal(new J.Model({ sheets: [{ name: 'L', cells: { A1: Infinity, A2: '=1e999' } }] }).get(0, 0, 0).code, '#NUM!');
});

test('cijela tablica ima gornju granicu izračuna: ćelije preko nje pišu #PREVIŠE!, ostatak se izračuna', () => {
  const book = (f, n, own = {}) => { const cells = { ...own }; for (let i = 0; i < n; i++) cells[J.addr(i % 9000, 3 + Math.floor(i / 9000))] = f(i % 9000 + 1); return { sheets: [{ name: 'L', cells }], names: {} }; };
  const column = {}; for (let i = 1; i <= 9000; i++) column['A' + i] = i;
  for (const [f, n, own] of [[() => '=SUM(A$1:A$9000)', 10900, column], [() => '=MEDIAN(A$1:A$9000)', 10900, column], [() => '=F.INV.RT(0.01,1000000,900000)', 19000], [() => '=BINOM.DIST(1990000,4000000,0.5,TRUE)', 19000], [() => '=RATE(10,100,2000)', 19000], [() => '=LEN(SUBSTITUTE(REPT("a",32767),"a","b"))', 19000], [() => '=TEXT(0.123,"# ???/???")', 19000]]) {
    const t = performance.now(), m = new J.Model(book(f, n, own)), ms = performance.now() - t, all = [...m.sheets[0].cells.values()].filter((q) => q.ast), over = all.filter((q) => q.v === J.ERR.BUSY).length;
    assert.ok(ms < 12000, f() + ' ' + ms); assert.ok(over > 0 && over < all.length, f() + ' ' + over); assert.ok(all.every((q) => J.isErr(q.v) || Number.isFinite(q.v) || typeof q.v === 'string'));
    m.set(all.slice(5).map((q) => [0, q.r, q.c, null])); assert.notEqual(m.get(0, 0, 3), J.ERR.BUSY, 'nakon brisanja viška opet radi');
  }
  // Uobičajen zadatak, 2000 redaka s tri skupe formule, ne dolazi ni blizu granice.
  const c = {}; for (let i = 1; i <= 2000; i++) Object.assign(c, { ['A' + i]: i % 50, ['B' + i]: i, ['C' + i]: `=SUMIF(A$1:A$2000,A${i},B$1:B$2000)`, ['D' + i]: `=SUM(B$1:B${i})`, ['E' + i]: `=VLOOKUP(B${i},B$1:C$2000,1,FALSE)` });
  const m = new J.Model({ sheets: [{ name: 'L', cells: c }] }); assert.ok([...m.sheets[0].cells.values()].every((q) => typeof q.v === 'number')); assert.equal(m.get(0, 1999, 3), 2001000);
  // Ovisnost unatrag preko dugih raspona i nazivi koji se granaju ili upućuju sami na sebe
  const back = { A3000: 1 }; for (let i = 1; i < 3000; i++) back['A' + i] = `=MAX(A${i + 1}:A$3000)`; assert.equal(new J.Model({ sheets: [{ name: 'L', cells: back }] }).get(0, 0, 0), 1);
  const names = { x: 'x+1' }; for (let i = 0; i < 30; i++) names['naz_' + i] = `naz_${i + 1}+naz_${i + 1}`; const q = new J.Model({ sheets: [{ name: 'L', cells: { A1: '=naz_0', A2: '=x' } }], names }); assert.ok(J.isErr(q.get(0, 0, 0)) && J.isErr(q.get(0, 1, 0)));
});

test('prazan tekst nije sadržaj, a formula koja daje prazan tekst jest (kao u Excelu); zamjenski znakovi', () => {
  const m = new J.Model({ sheets: [{ name: 'L', cells: { A1: '', A2: '=""', A3: 'a', B1: '=COUNTA(A1:A3)', B2: '=COUNTBLANK(A1:A3)', B3: '=ISBLANK(A1)' } }] }); assert.deepEqual([m.get(0, 0, 1), m.get(0, 1, 1), m.get(0, 2, 1)], [2, 2, true]);
  const t = U.criterion, ok = (c, v) => t(c)(v);
  assert.deepEqual([ok('a*b', 'aXXb'), ok('a*b', 'ab'), ok('a*b', 'aba'), ok('*', ''), ok('a?c', 'abc'), ok('a?c', 'ac'), ok('*?b', 'b'), ok('*?b', 'ab'), ok('a~*', 'a*'), ok('a~*', 'ab'), ok('ŠI*', 'šibenik'), ok('*an*an*', 'banana'), ok('*an*an*an*', 'banana'), ok('a*a', 'a'), ok('<>a*', 'b')], [true, true, false, true, true, false, false, true, true, false, true, true, false, false, true]);
});
