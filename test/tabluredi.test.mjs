// Studio Tablica: izmjene radne knjige (unos, ispunjavanje, kopiranje, premještanje, redci, stupci, listovi) i izračun izvan stranice.
// Očekivane vrijednosti su pravila proračunskih tablica: Excel za Microsoft 365, upute „Fill data automatically in worksheet cells”,
// „Switch between relative, absolute, and mixed references” i „Move or copy cells”; brojevi su ručni računi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const J = exports.tabljezgra, U = exports.tabluredi, R = exports.tablracun, S = exports.tablica;
const plain = (x) => JSON.parse(JSON.stringify(x));
const book = (cells, more = {}) => { const s = U.blank(); s.sheets[0].cells = cells; return Object.assign(s, more); };
const at = (a) => J.parseAddr(a), raw = (s, a, i = 0) => U.raw(s, i, ...at(a)), col = (s, c, n, i = 0) => Array.from({ length: n }, (_, r) => U.raw(s, i, r, c));
const area = (a) => J.box(J.readRef(a)), value = (s, a, i = 0) => new J.Model(s).get(i, ...at(a));
const same = (s, a, v) => assert.equal(raw(s, a), v, a);

test('unos: broj, postotak, iznos, datum i formula dobivaju vrijednost i zapis', () => {
  const s = U.blank(), type = (a, t) => U.type(s, 0, ...at(a), t);
  type('A1', '1,5'); type('A2', '12%'); type('A3', '3,20 €'); type('A4', '1.2.2026.'); type('A5', '=SUM(A1:A2)'); type('A6', "'007"); type('A7', '=A4+1'); type('A8', '=A3*2');
  assert.deepEqual([raw(s, 'A1'), raw(s, 'A2'), raw(s, 'A3'), raw(s, 'A4'), raw(s, 'A5'), raw(s, 'A6')], [1.5, 0.12, 3.2, 46054, '=SUM(A1:A2)', '007']);
  assert.equal(U.look(s, 0, 1, 0).n, '0%'); assert.match(U.look(s, 0, 3, 0).n, /d\.m\.yyyy/); assert.match(U.look(s, 0, 6, 0).n, /yyyy/); assert.equal(U.look(s, 0, 7, 0).n, undefined);
  type('A1', ''); assert.equal('A1' in s.sheets[0].cells, false); assert.ok(U.valid(U.tidy(s)));
  assert.throws(() => type('A1', '=1+'), (e) => e.name === 'FormulaError');
  assert.throws(() => U.put(s, 0, 10000, 0, 1), U.TableLimit); assert.throws(() => type('A1', 'x'.repeat(2001)), U.TableLimit);
});

test('ispunjavanje: nizovi brojeva, datuma, mjeseci i oznaka, formule s relativnim i stalnim adresama', () => {
  const go = (cells, src, dst, styles) => { const s = book(cells, styles ? { styles } : {}); U.fill(s, 0, area(src), area(dst)); return s; }, down = (cells, src = 'A1:A' + Object.keys(cells).length, n = 7) => col(go(cells, src, 'A1:A' + n), 0, n);
  assert.deepEqual(down({ A1: 1, A2: 2 }), [1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(down({ A1: 5 }), Array(7).fill(5)); assert.deepEqual(down({ A1: 0.1, A2: 0.2 }), [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
  assert.deepEqual(down({ A1: 'siječanj' }, 'A1', 3), ['siječanj', 'veljača', 'ožujak']); assert.deepEqual(down({ A1: 'Studeni', A2: 'Prosinac' }, 'A1:A2', 4), ['Studeni', 'Prosinac', 'Siječanj', 'Veljača']); assert.deepEqual(down({ A1: 'PET' }, 'A1', 3), ['PET', 'SUB', 'NED']);
  assert.deepEqual(down({ A1: 'Skupina 9' }, 'A1', 3), ['Skupina 9', 'Skupina 10', 'Skupina 11']); assert.deepEqual(down({ A1: 'S08' }, 'A1', 3), ['S08', 'S09', 'S10']); assert.deepEqual(down({ A1: 'da', A2: 'ne' }, 'A1:A2', 5), ['da', 'ne', 'da', 'ne', 'da']);
  const dates = [{}, { n: 'd.m.yyyy.' }], day = (y, m, d) => J.fromYmd(y, m, d);
  assert.deepEqual(col(go({ A1: [day(2026, 1, 31), 1] }, 'A1', 'A1:A3', dates), 0, 3), [day(2026, 1, 31), day(2026, 2, 1), day(2026, 2, 2)]);
  assert.deepEqual(col(go({ A1: [day(2026, 1, 31), 1], A2: [day(2026, 2, 28), 1] }, 'A1:A2', 'A1:A3', dates), 0, 3)[2], day(2026, 3, 28), 'razmak u danima kad dan nije isti');
  assert.deepEqual(col(go({ A1: [day(2026, 1, 15), 1], A2: [day(2026, 2, 15), 1] }, 'A1:A2', 'A1:A4', dates), 0, 4).slice(2), [day(2026, 3, 15), day(2026, 4, 15)]);
  let s = go({ A1: 2, A2: 3, B1: '=A1*$D$1', C1: '=B$1+$A1' }, 'B1:C1', 'B1:C3'); assert.deepEqual([raw(s, 'B2'), raw(s, 'B3'), raw(s, 'C3')], ['=A2*$D$1', '=A3*$D$1', '=B$1+$A3']);
  s = go({ B3: 10, B4: 12 }, 'B3:B4', 'B1:B4'); assert.deepEqual(col(s, 1, 4), [6, 8, 10, 12]); s = go({ A1: 1, B1: 3 }, 'A1:B1', 'A1:E1'); assert.deepEqual([raw(s, 'D1'), raw(s, 'E1')], [7, 9]);
});

test('kopiranje i premještanje: adrese, izgled, ponavljanje bloka, vrijednosti', () => {
  let s = book({ A1: 1, A2: 2, B1: ['=A1+1', 1], B2: '=A2+$A$1' }, { styles: [{}, { b: 1 }] }); const block = U.copy(s, 0, area('B1:B2'));
  let q = U.paste(s, 0, area('C1:C4'), block); assert.deepEqual(plain(q.box), [0, 2, 3, 2]); assert.deepEqual([raw(s, 'C1'), raw(s, 'C2'), raw(s, 'C3')], ['=B1+1', '=B2+$A$1', '=B3+1']); assert.equal(U.look(s, 0, 2, 2).b, 1);
  for (const c of block.cells) c[4] = 7; U.paste(s, 0, area('E1'), block, 'values'); same(s, 'E1', 7); assert.equal(U.look(s, 0, 0, 4).b, undefined);
  U.paste(s, 0, area('A1'), block, 'look'); same(s, 'A1', 1); assert.equal(U.look(s, 0, 0, 0).b, 1);
  // Izrezano i zalijepljeno: formule koje čitaju premještene ćelije prate ih, a sadržaj bloka se ne mijenja.
  s = book({ A1: 4, A2: 5, C1: '=SUM(A1:A2)', C2: '=A1', D1: '=D2' }); U.addSheet(s); U.put(s, 1, 0, 0, '=List1!A2'); U.move(s, 0, area('A1:A2'), 0, 9, 3);
  assert.deepEqual([raw(s, 'D10'), raw(s, 'C1'), raw(s, 'C2'), raw(s, 'A1', 1), raw(s, 'A1')], [4, '=SUM(D10:D11)', '=D10', '=List1!D11', null]);
  U.move(s, 0, area('C1'), 1, 3, 3); assert.equal(raw(s, 'D4', 1), '=SUM(List1!D10:D11)'); assert.equal(value(s, 'D4', 1), 9);
  assert.throws(() => U.move(s, 0, area('D10:D11'), 0, 9999, 0), U.TableLimit);
});

test('redci i stupci: umetanje i uklanjanje pomiču adrese, širine, skrivene retke i spojene ćelije', () => {
  const s = book({ A1: 1, A2: 2, A3: 3, B5: '=SUM(A1:A3)', C1: '=A3', D1: '=A2' }, {}), q = s.sheets[0]; Object.assign(q, { w: { 2: 120 }, h: { 2: 40 }, hide: [3], merge: ['A6:B7'], fr: [2, 0] });
  U.lines(s, 0, 0, 1, 2); assert.deepEqual([raw(s, 'B7'), raw(s, 'C1'), raw(s, 'D1')], ['=SUM(A1:A5)', '=A5', '=A4']); assert.deepEqual(plain([q.h, q.hide, q.merge, q.fr]), [{ 4: 40 }, [5], ['A8:B9'], [4, 0]]);
  U.lines(s, 0, 0, 1, -3); assert.deepEqual([raw(s, 'B4'), raw(s, 'C1'), raw(s, 'D1')], ['=SUM(A1:A2)', '=A2', '=#REF!']); U.lines(s, 0, 1, 0, 1); assert.equal(raw(s, 'C4'), '=SUM(B1:B2)'); assert.deepEqual(plain(q.w), { 3: 120 }); assert.ok(U.valid(U.tidy(s)));
  const full = book({ A10000: 1 }); assert.throws(() => U.lines(full, 0, 0, 0, 1), U.TableLimit);
});

test('listovi: naziv mijenja i formule, uklonjen list daje #REF!, kopija i granice', () => {
  const s = book({ A1: 3 }); const i = U.addSheet(s); U.put(s, i, 0, 0, '=List1!A1*2'); U.rename(s, 0, 'Moji podaci'); assert.equal(raw(s, 'A1', 1), "='Moji podaci'!A1*2"); assert.equal(value(s, 'A1', 1), 6);
  assert.throws(() => U.rename(s, 0, 'list2'), U.TableLimit); assert.throws(() => U.rename(s, 0, 'a/b'), U.TableLimit); U.addSheet(s, 0); assert.deepEqual(plain(s.sheets.map((q) => q.name)), ['Moji podaci', 'Moji podaci 2', 'List2']);
  U.removeSheet(s, 0); assert.equal(raw(s, 'A1', 1), '=#REF!*2'); while (s.sheets.length < 20) U.addSheet(s); assert.throws(() => U.addSheet(s), U.TableLimit); assert.ok(U.valid(U.tidy(s)));
});

test('izgled, rubovi i spajanje; granica broja ćelija ne ostavlja napola upisan blok', () => {
  const s = book({ A1: 1, B1: 'x' }); U.restyle(s, 0, area('A1:B2'), { b: 1, n: '0%' }); assert.deepEqual(plain(U.look(s, 0, 1, 1)), { n: '0%', b: 1 }); U.restyle(s, 0, area('A1:B2'), { b: 0, n: 0 }); assert.deepEqual(plain(s.sheets[0].cells), { A1: 1, B1: 'x' });
  U.borders(s, 0, area('A1:B2'), 'out'); assert.equal(U.look(s, 0, 0, 0).e, 'tl'); assert.equal(U.look(s, 0, 1, 1).e, 'br'); U.merge(s, 0, area('A1:B1'), true); same(s, 'B1', null); assert.deepEqual(plain(s.sheets[0].merge), ['A1:B1']); U.merge(s, 0, area('A1'), false); assert.equal(s.sheets[0].merge, undefined);
  const big = book(Object.fromEntries(Array.from({ length: 9990 }, (_, i) => [['A' + (i + 1), 1], ['B' + (i + 1), 2]]).flat())), before = JSON.stringify(big); assert.throws(() => U.pasteText(big, 0, 0, 2, Array.from({ length: 50 }, () => [{ raw: 1 }])), U.TableLimit); assert.equal(JSON.stringify(big), before);
  U.cleanStyles(s); assert.ok(U.valid(s));
});

test('stanje: neispravni zapisi se odbijaju, primjer je označen kao izmišljen', () => {
  const ok = S.sample(); assert.ok(U.valid(ok) && ok.demo && U.valid(S.sample(0)) && U.valid(S.sample(1))); assert.match(raw(ok, 'A1'), /izmišljeni/);
  for (const f of [(s) => { s.sheets[0].cells.A0 = 1; }, (s) => { s.sheets[0].cells.ZZ1 = 1; }, (s) => { s.sheets[0].cells.A1 = [1, 99]; }, (s) => { s.sheets[0].cells.A1 = { a: 1 }; }, (s) => { s.styles[1] = { c: 'red;x' }; }, (s) => { s.active = 5; }, (s) => { s.sheets.push(s.sheets[0]); }, (s) => { s.sheets[0].merge = ['A1']; }, (s) => { s.names = { 'a b': 'A1' }; }, (s) => { s.x = 1; }]) { const s = S.sample(); f(s); assert.equal(U.valid(s), false, String(f)); }
  // 22.225 kuglica po 1,15 € dobiti: ručni račun.
  assert.equal(value(ok, 'B12'), 22225); assert.equal(J.round(value(ok, 'E12'), 6), 25558.75); assert.equal(value(ok, 'C14'), 'kolovoz'); assert.equal(value(ok, 'F12'), 1); assert.match(S.describe(ok), /raspon A1:F14/); assert.ok(S.pictureOf(ok).c.length > 30);
});

test('izračun izvan stranice daje iste vrijednosti kao model, i nakon izmjene, poništavanja i zaustavljanja', async () => {
  const c = new R.Racun(), s = S.sample(), all = (w) => { const m = new J.Model(w); w.sheets.forEach((q, i) => { for (const a of Object.keys(q.cells)) assert.equal(String(c.get(i, ...at(a))), String(m.get(i, ...at(a))), a); }); };
  await c.sync(s); all(s); const old = structuredClone(s); U.type(s, 0, 7, 1, '100'); U.type(s, 0, 14, 0, '=1/0'); U.type(s, 0, 15, 0, '=A16'); await c.sync(s); all(s); assert.equal(c.get(0, ...at('B12')), 22225 - 3890 + 100); assert.equal(c.get(0, 14, 0), J.ERR.DIV); assert.equal(c.get(0, 15, 0), J.ERR.CIRC);
  await c.sync(old); all(old); assert.equal(c.get(0, 14, 0), null); U.addSheet(old); await c.sync(old); all(old);
  // samo jedna ćelija: nova, promijenjena, obrisana i vraćena daje isto što i cijeli pregled
  for (const [r, col, text] of [[40, 1, '7'], [40, 2, '=B41*2'], [40, 1, '9'], [40, 1, ''], [7, 1, '55'], [40, 1, '3']]) { U.type(old, 0, r, col, text); await c.sync(old, [0, r, col]); all(old); }
  assert.equal(c.get(0, 40, 2), 6); await c.sync(old); all(old);
  U.type(old, 0, 7, 1, '1'); c.sync(old); assert.equal(c.busy, true); c.stop(); assert.equal(c.stopped, true); await c.again(old); assert.equal(c.stopped, false); all(old);
  const file = await c.read(new TextEncoder().encode('a;b\n1;2')); assert.equal(file.book.sheets[0].cells.B2, 2); await assert.rejects(c.read(new Uint8Array([80, 75, 3, 4])), R.FileError); assert.equal(R.crc32(new TextEncoder().encode('123456789')), 0xcbf43926); c.close();
});
