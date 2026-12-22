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
  const s = { sheets: [{ name: 'L', cells: { A1: 1, A2: 2, A3: 4, A4: '=SUBTOTAL(9,A1:A3)', A5: '=SUBTOTAL(9,A1:A4)', A6: '=SUM(A1:A3)' }, hide: [1] }] }, m = new J.Model(s);
  assert.deepEqual([3, 4, 5].map((r) => m.get(0, r, 0)), [5, 5, 7]); m.sheets[0].hidden = new Set(); m.set([]); assert.equal(m.get(0, 3, 0), 7);
  // Povrat uloženog iznosa: 100 -> 1000 za godinu je 900 %; provjera uvrštavanjem, NPV mora biti nula
  assert.ok(Math.abs(new J.Model({ sheets: [{ name: 'L', cells: { A1: -100, A2: 1000, A3: '=IRR(A1:A2)' } }] }).get(0, 2, 0) - 9) < 1e-9);
  for (const f of ['=PMT(0.05,0,100)', '=RATE(10,100,1000)', '=NPER(0.1,-1,1000)', '=DDB(100,10,5,9)', '=FACT(171)', '=EFFECT(0,4)']) assert.equal(calc(f), '#NUM!', f);
});
