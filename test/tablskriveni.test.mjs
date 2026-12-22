// Studio Tablica: redci skriveni filtrom ili rukom, područje oko ćelije, nazivi stupaca i redci sa zbrojevima. Podaci su izmišljeni.
// Očekivanja su pravila proračunskih tablica (Excel za Microsoft 365): SUBTOTAL 1 do 11 izostavlja samo filtrirane retke, 101 do 111 sve skrivene.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const J = exports.tabljezgra, U = exports.tabluredi, G = exports.tablgraf, X = exports.tablxlsx;
const plain = (x) => JSON.parse(JSON.stringify(x)), box = (a) => plain(J.box(J.readRef(a))), at = (a) => J.parseAddr(a);
const book = (cells, more = {}) => { const s = U.blank(); s.sheets[0].cells = cells; Object.assign(s.sheets[0], more); return s; };
const reader = (s) => { const m = new J.Model(s); return (...p) => m.get(...p); };
const raw = (s, a) => U.raw(s, 0, ...at(a)), col = (s, c, n) => Array.from({ length: n }, (_, r) => U.raw(s, 0, r, c));
// Grad, Iznos: retci 3 i 5 su Split.
const cities = () => ({ A1: 'Grad', B1: 'Iznos', A2: 'Zagreb', B2: 1, A3: 'Split', B3: 2, A4: 'Zagreb', B4: 3, A5: 'Split', B5: 4, A6: 'Zagreb', B6: 5 });
const zagreb = (cells = cities(), more) => { const s = book(cells, more), g = reader(s); U.filter(s, 0, U.table(s, 0, box('A1'), g), 0, '=', 'Zagreb', g); return s; };
const split = (s) => ['A3', 'B3', 'A5', 'B5'].map((a) => raw(s, a));
const untouched = ['Split', 2, 'Split', 4];

test('brisanje, izgled, rubovi i ispunjavanje ne diraju skrivene retke', () => {
  let s = zagreb(); U.clear(s, 0, box('A2:B6')); assert.deepEqual(split(s), untouched); assert.deepEqual([raw(s, 'A2'), raw(s, 'B6')], [null, null]);
  s = zagreb(); U.restyle(s, 0, box('A2:B6'), { b: 1 }); assert.deepEqual([U.look(s, 0, ...at('A3')).b, U.look(s, 0, ...at('A4')).b], [undefined, 1]);
  U.borders(s, 0, box('A2:B3'), 'out'); assert.deepEqual([U.look(s, 0, ...at('A3')).e, U.look(s, 0, ...at('A2')).e], [undefined, 'tbl']);
  s = zagreb(); U.fill(s, 0, box('B2'), box('B2:B6'), true); assert.deepEqual(split(s), untouched); assert.deepEqual([raw(s, 'B4'), raw(s, 'B6')], [1, 1]);
  s = zagreb({ ...cities(), C2: '=B2*10' }); U.fill(s, 0, box('C2'), box('C2:C6')); assert.deepEqual(col(s, 2, 6), [null, '=B2*10', null, '=B4*10', null, '=B6*10']);
  s = zagreb({ ...cities(), C2: 1, C4: 2 }); U.fill(s, 0, box('C2:C4'), box('C2:C6')); assert.deepEqual([raw(s, 'C5'), raw(s, 'C6')], [null, 3], 'niz se nastavlja po vidljivim retcima');
});

test('lijepljenje preskače skrivene retke, a premještanje i spajanje preko njih se odbija', () => {
  let s = zagreb({ ...cities(), E1: 'x' }); U.paste(s, 0, box('B2:B6'), U.copy(s, 0, box('E1'))); assert.deepEqual(split(s), untouched); assert.deepEqual([raw(s, 'B2'), raw(s, 'B4'), raw(s, 'B6')], ['x', 'x', 'x']);
  s = zagreb(); const got = U.pasteText(s, 0, 1, 1, [[{ raw: 10 }], [{ raw: 20 }], [{ raw: 30 }]]); assert.deepEqual(split(s), untouched); assert.deepEqual([raw(s, 'B2'), raw(s, 'B4'), raw(s, 'B6')], [10, 20, 30]); assert.deepEqual(plain(got.box), box('B2:B6'));
  assert.throws(() => U.move(s, 0, box('A2:B4'), 0, 9, 0), /skrivene retke/); assert.throws(() => U.move(s, 0, box('D1:D3'), 0, 1, 3), /skrivene retke/);
  assert.throws(() => U.merge(s, 0, box('A2:A4'), true), /skrivene retke/); assert.deepEqual(split(s), untouched);
});

test('uklanjanje redaka uklanja samo vidljive i javlja koliko ih je', () => {
  const s = zagreb({ ...cities(), E1: '=SUM(B2:B6)' }); assert.deepEqual(plain(U.removeRows(s, 0, 1, 3)), { gone: 2, kept: 1 });
  assert.deepEqual(col(s, 0, 5), ['Grad', 'Split', 'Split', 'Zagreb', null]); assert.equal(raw(s, 'E1'), '=SUM(B2:B4)'); assert.deepEqual(plain(s.sheets[0].hide), [1, 2]); assert.ok(U.valid(s));
});

test('kopiranje uzima samo vidljive retke, a formule se pomiču prema retku iz kojeg su', () => {
  const s = zagreb({ ...cities(), C2: '=B2', C4: '=B4', C6: '=B6' }), block = U.copy(s, 0, box('A2:C6'));
  assert.equal(block.h, 3); assert.equal(block.skipped, 2); assert.deepEqual(plain(block.rows), [1, 3, 5]); assert.ok(!block.cells.some((q) => q[2] === 'Split'));
  U.paste(s, 0, box('E10'), block); assert.deepEqual([raw(s, 'G10'), raw(s, 'G11'), raw(s, 'G12')], ['=F10', '=F11', '=F12']);
});

test('tekst ćelije u međuspremniku zapisan je kao u CSV-u, a broj ostaje broj', () => {
  for (const t of ['=1+1', '+x', '-x', '@x']) assert.equal(U.clipText(t, {}), "'" + t);
  assert.equal(U.clipText('obično', {}), 'obično'); assert.equal(U.clipText(-5, {}), '-5');
});

test('SUBTOTAL 1 do 11 izostavlja samo filtrirane retke, 101 do 111 sve skrivene', () => {
  const s = zagreb({ ...cities(), D1: '=SUBTOTAL(9,B2:B6)', D2: '=SUBTOTAL(109,B2:B6)' }), sum = () => [reader(s)(0, 0, 3), reader(s)(0, 1, 3)];
  assert.deepEqual(sum(), [9, 9]); U.hideRows(s, 0, 5, 5); assert.deepEqual(sum(), [9, 4]); assert.ok(U.valid(s));
  U.unfilter(s, 0); assert.deepEqual(plain(s.sheets[0].hide), [5]); assert.deepEqual(sum(), [15, 10]);
});

test('filtar i uklanjanje filtra ne otkrivaju retke skrivene rukom', () => {
  const s = book(cities(), { hide: [1] }), g = reader(s), go = (v) => U.filter(s, 0, U.table(s, 0, box('A1'), g), 0, '=', v, g);
  assert.equal(go('Zagreb'), 2, 'broje se samo vidljivi'); assert.deepEqual(plain(s.sheets[0].hide), [1, 2, 4]); go('Split'); assert.deepEqual(plain(s.sheets[0].hide), [1, 3, 5]);
  U.unfilter(s, 0); assert.deepEqual(plain(s.sheets[0].hide), [1]); assert.equal(s.sheets[0].flt, undefined); assert.ok(U.valid(s));
  go('Split'); U.hideRows(s, 0, 1, 2); U.unfilter(s, 0); assert.deepEqual(plain(s.sheets[0].hide), [1, 2]); U.showRows(s, 0); assert.equal(s.sheets[0].hide, undefined); assert.ok(U.valid(s));
});

test('stariji zapis s filtrom ostaje valjan: skriveni redci tablice računaju se kao filtrirani', () => {
  const old = book({ ...cities(), D1: '=SUBTOTAL(9,B2:B6)' }, { hide: [2, 4, 8], flt: { a: 'A1:B6', c: 0, o: '=', v: 'Zagreb' } });
  assert.ok(U.valid(old)); assert.deepEqual(plain(J.filteredRows(old.sheets[0])), [2, 4]); assert.equal(reader(old)(0, 0, 3), 9);
  U.lines(old, 0, 0, 0, 1); assert.deepEqual(plain(J.filteredRows(old.sheets[0])), [3, 5]); U.unfilter(old, 0); assert.deepEqual(plain(old.sheets[0].hide), [9]); assert.ok(U.valid(old));
  for (const bad of [{ fh: [1] }, { hide: [1], fh: [2] }, { hide: [1, 2], fm: [1] }]) assert.equal(U.valid(book(cities(), bad)), false, JSON.stringify(bad));
});

test('uvoz .xlsx s filtrom razlikuje filtrirane retke od skrivenih rukom', async () => {
  const s = zagreb({ ...cities(), D1: '=SUBTOTAL(9,B2:B6)' }); U.hideRows(s, 0, 9, 9);
  const back = (await X.read(X.writeXlsx(s, {}))).book.sheets[0]; assert.deepEqual(plain([back.hide, back.fh]), [[2, 4, 9], [2, 4]]);
});

test('stupac filtra prati umetanje i uklanjanje stupaca', () => {
  const cells = { A1: 'Ime', B1: 'Grad', C1: 'Bod', A2: 'a', B2: 'Zagreb', C2: 1, A3: 'b', B3: 'Split', C3: 2 }, make = () => { const s = book({ ...cells }), g = reader(s); U.filter(s, 0, U.table(s, 0, box('A1'), g), 1, '=', 'Zagreb', g); return s; };
  let s = make(); U.lines(s, 0, 1, 1, 1); assert.deepEqual(plain([s.sheets[0].flt.a, s.sheets[0].flt.c]), ['A1:D3', 2]);
  s = make(); U.lines(s, 0, 1, 0, -1); assert.deepEqual(plain([s.sheets[0].flt.a, s.sheets[0].flt.c]), ['A1:B3', 0]); assert.deepEqual(plain(s.sheets[0].hide), [2]);
  s = make(); U.lines(s, 0, 1, 1, -1); assert.equal(s.sheets[0].flt, undefined); assert.equal(s.sheets[0].hide, undefined); assert.ok(U.valid(s));
});

test('redci dodani ispod filtrirane tablice ulaze u ponovno filtriranje, a zbroj ispod nje ne', () => {
  const s = zagreb({ ...cities(), B7: '=SUM(B2:B6)' }); assert.equal(s.sheets[0].flt.a, 'A1:B6'); assert.deepEqual(plain(U.filterArea(s, 0)), box('A1:B6'));
  const t = zagreb(); U.put(t, 0, 6, 0, 'Split'); U.put(t, 0, 6, 1, 6); U.put(t, 0, 7, 0, 'Zagreb'); U.put(t, 0, 8, 1, '=SUM(B2:B8)'); assert.deepEqual(plain(U.filterArea(t, 0)), box('A1:B8'));
});

test('tablica oko jedne ćelije i grafikon iz nje obuhvaćaju sve retke u linearnom vremenu', () => {
  const cells = {}; for (let r = 1; r <= 9900; r++) { cells['A' + r] = 'r' + r; cells['B' + r] = r; }
  const s = book(cells), get = (si, r, c) => J.rawOf(s.sheets[si].cells[J.addr(r, c)]), from = performance.now();
  assert.deepEqual(plain(U.table(s, 0, box('A5000'), get).box), box('A1:B9900'));
  assert.equal(G.make(s, 0, box('A5000'), get).s[0].v, 'B2:B9900');
  const took = performance.now() - from; assert.ok(took < 1500, took + ' ms');
  assert.deepEqual(plain(J.region({ B2: 1, C2: 1, C3: 1, E3: 1 }, box('B2'))), box('B2:C3'));
});

test('nazivi stupaca koji su godine i svi zadnji redci sa zbrojevima ostaju na mjestu', () => {
  const s = book({ A1: 'Grad', B1: 2023, C1: 2024, A2: 'Zadar', B2: 2, C2: 3, A3: 'Osijek', B3: 9, C3: 1, A4: 'Ukupno', B4: '=SUM(B2:B3)', C4: '=SUM(C2:C3)', A5: 'Prosjek', B5: '=AVERAGE(B2:B3)', A6: 'Najviše', B6: '=MAX(B2:B3)', A7: 'Najmanje', B7: '=MIN(B2:B3)', A8: 'Broj', B8: '=COUNT(B2:B3)' }), g = reader(s), t = U.table(s, 0, box('A2'), g);
  assert.deepEqual(plain(t), { box: box('A1:C3'), head: true, foot: true }); U.sort(s, 0, t, 1, true, g); assert.deepEqual(col(s, 0, 4), ['Grad', 'Osijek', 'Zadar', 'Ukupno']); assert.equal(raw(s, 'B5'), '=AVERAGE(B2:B3)');
  const own = book({ A1: 'Ime', B1: 'Zbroj', A2: 'b', B2: '=SUM(C2:D2)', A3: 'a', B3: '=SUM(C3:D3)' }); assert.deepEqual(plain(U.table(own, 0, box('A2'), reader(own))), { box: box('A1:B3'), head: true, foot: false });
});

test('„prvi redak su nazivi” vrijedi i kad ih Studio ne prepozna', () => {
  const s = book({ A1: 10, B1: 20, A2: 3, B2: 4, A3: 1, B3: 2 }), g = reader(s);
  assert.equal(U.table(s, 0, box('A1'), g).head, false); assert.equal(U.table(s, 0, box('A1'), g, true).head, true);
});

test('nazivi se prepoznaju i dok se drugi redak još računa', () => {
  const s = book({ A1: 'Ime', B1: 'Bod', A2: '=C9', B2: '=1+1', A3: 'b', B3: 2 });
  assert.equal(U.table(s, 0, box('A1'), (si, r, c) => (r === 1 ? undefined : J.rawOf(s.sheets[si].cells[J.addr(r, c)]))).head, true);
});

test('uvezeni grafikon raspršenja s različitim x rasponima javlja se kao neprenesen', () => {
  const s = book({ A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6, D1: 7, D2: 8 }), g = { k: 'dot', t: '', x: '', y: '', l: 'A1:A2', s: [{ n: '', v: 'B1:B2' }, { n: '', v: 'D1:D2' }], r: 1 };
  const xml = G.write(s, 0, g, reader(s), (t) => String(t)), scan = (text) => (h) => X.scan(text, h), read = (text) => G.read(scan(text), 'List1');
  assert.equal(read(xml).l, 'A1:A2');
  let n = 0; assert.equal(read(xml.replace(/\$A\$1:\$A\$2/g, (m) => (n++ ? '$C$1:$C$2' : m))), null, 'drugi niz ima svoj x');
  const trend = /<c:trendline>.*?<\/c:trendline>/.exec(xml)[0], moved = xml.replace(trend, '').replace(/(<c:idx val="1"\/>.*?)(<c:xVal>)/, '$1' + trend + '$2');
  assert.equal(read(moved), null, 'pravac na drugom nizu');
});

test('učenik može reći i da je prvi redak podatak, i kad ga Studio prepozna kao nazive', () => {
  const s = book({ A1: 'Grad', B1: 2023, C1: 2024, A2: 'Zadar', B2: 2, C2: 3, A3: 'Osijek', B3: 9, C3: 1 }), g = reader(s);
  assert.equal(U.table(s, 0, box('A2'), g).head, true); assert.equal(U.table(s, 0, box('A2'), g, null).head, true);
  const t = U.table(s, 0, box('A2'), g, false); assert.equal(t.head, false); U.sort(s, 0, t, 1, false, g); assert.deepEqual(col(s, 0, 3), ['Zadar', 'Osijek', 'Grad']);
  assert.throws(() => U.filter(s, 0, U.table(s, 0, box('A2'), reader(s), false), 0, '=', 'Grad', reader(s)), /nazive stupaca/);
});

test('„Zbroji” preko skrivenih redaka piše SUBTOTAL koji daje isti zbroj kao traka stanja', () => {
  const s = zagreb(), sum = (ref) => U.sumFormula(s, 0, box(ref)), calc = (f) => { const t = structuredClone(s); U.type(t, 0, 20, 4, f); return reader(t)(0, 20, 4); };
  assert.equal(sum('B2:B6'), '=SUBTOTAL(9;B2:B6)'); assert.equal(calc(sum('B2:B6')), 9);
  assert.equal(sum('B2:B2'), '=SUM(B2)'); assert.equal(sum('A1:B1'), '=SUM(A1:B1)');
  // Uz redak skriven rukom samo 109 daje zbroj vidljivih.
  U.hideRows(s, 0, 5, 5); assert.equal(sum('B2:B6'), '=SUBTOTAL(109;B2:B6)'); assert.equal(calc(sum('B2:B6')), 4);
  U.unfilter(s, 0); assert.equal(sum('B2:B6'), '=SUBTOTAL(109;B2:B6)'); U.showRows(s, 0); assert.equal(sum('B2:B6'), '=SUM(B2:B6)');
});

test('uklanjanje mnogo razbacanih redaka daje isto što i uklanjanje jednog po jednog, i to brzo', () => {
  // Formule koje čitaju pojedine retke, raspone preko uklonjenih, cijeli stupac, drugi list i nazive.
  const make = () => {
    const s = U.blank(), cells = s.sheets[0].cells;
    for (let r = 1; r <= 40; r++) { cells['A' + r] = r; cells['B' + r] = '=A' + r + '*2+A' + (r % 7 + 1); cells['C' + r] = '=SUM(A' + Math.max(1, r - 3) + ':A' + r + ')+SUM($A$2:$A$3)+SUM(A:A)+SUM(4:5)'; }
    Object.assign(s.sheets[0], { hide: [1, 2, 6, 9, 11, 12, 13, 20, 38], h: { 3: 40, 9: 50 }, merge: ['D2:D8', 'D12:E14'], fr: [5, 1] });
    s.sheets.push({ name: 'Drugi', cells: { A1: '=SUM(List1!A2:A30)', A2: '=List1!A4', A3: '=List1!A2', A4: '=Zbroj', A5: '=A2' } }); s.names = { Zbroj: 'SUM(List1!A3:A9)' }; return U.tidy(s);
  };
  const fast = make(), slow = make(), off = new Set(slow.sheets[0].hide);
  U.removeRows(fast, 0, 1, 34); for (let r = 34; r >= 1; r--) if (!off.has(r)) U.lines(slow, 0, 0, r, -1);
  assert.deepEqual(plain(fast), plain(slow));
  // 20.000 popunjenih ćelija, svaki drugi redak skriven.
  const s = U.blank(), hide = [];
  for (let r = 1; r <= 10000; r++) { s.sheets[0].cells['A' + r] = r; s.sheets[0].cells['B' + r] = '=A' + r + '*2'; if (r % 2 === 0) hide.push(r - 1); }
  s.sheets[0].hide = hide; const from = performance.now(), got = U.removeRows(s, 0, 0, 9999), took = performance.now() - from;
  assert.deepEqual(plain(got), { gone: 5000, kept: 5000 }); assert.equal(raw(s, 'B2'), '=A2*2'); assert.equal(raw(s, 'A2'), 4); assert.ok(took < 3000, took + ' ms');
});
