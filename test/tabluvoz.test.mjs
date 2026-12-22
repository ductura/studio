// Studio Tablica: uvezena knjiga s filtrom čiji uvjet Studio ne prenosi (popis vrijednosti), pa list ima filtrirane retke bez filtra,
// i nasumične izmjene nad praznom, oglednom i uvezenom knjigom: svaka mora ostaviti knjigu koja se može spremiti. Podaci su izmišljeni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const J = exports.tabljezgra, U = exports.tabluredi, X = exports.tablxlsx, S = exports.tablica, zip = exports.paket12.zip;
const plain = (x) => JSON.parse(JSON.stringify(x)), box = (a) => plain(J.box(J.readRef(a))), raw = (s, a) => U.raw(s, 0, ...J.parseAddr(a));
const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships';
const rels = (list) => `<Relationships xmlns="${P}">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
const text = (a, t) => `<c r="${a}" t="inlineStr"><is><t>${t}</t></is></c>`;
// Popis vrijednosti (kvačice u Excelu): skriveni su retci 3, 5 i 6.
async function imported(conditions = '<filters><filter val="Zadar"/><filter val="Pula"/></filters>') {
  const towns = ['Zadar', 'Split', 'Pula', 'Split', 'Rijeka', 'Zadar'], rows = towns.map((t, i) => `<row r="${i + 2}"${[3, 5, 6].includes(i + 2) ? ' hidden="1"' : ''}>${text('A' + (i + 2), t)}<c r="B${i + 2}"><v>${i + 1}</v></c><c r="C${i + 2}"><f>B${i + 2}*2</f></c></row>`).join('');
  const parts = {
    '_rels/.rels': rels([['rId1', 'officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="Podaci" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml']]),
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${M}"><sheetData><row r="1">${text('A1', 'Grad')}${text('B1', 'Iznos')}<c r="E1"><f>SUBTOTAL(9,B2:B7)</f></c></row>${rows}</sheetData><autoFilter ref="A1:C7"><filterColumn colId="0">${conditions}</filterColumn></autoFilter></worksheet>`,
  };
  const got = await X.read(zip(Object.entries(parts).map(([name, t]) => ({ name, bytes: new TextEncoder().encode(t) }))));
  return U.fromBook(got.book);
}

test('uvezeni list s filtriranim retcima bez filtra ostaje valjan nakon umetanja i uklanjanja', async () => {
  const make = async () => { const s = await imported(); assert.deepEqual(plain([s.sheets[0].hide, s.sheets[0].fh, s.sheets[0].flt ?? null]), [[2, 4, 5], [2, 4, 5], null]); assert.ok(U.valid(s)); return s; };
  for (const [name, change, hide] of [['redak iznad', (s) => U.lines(s, 0, 0, 1, 1), [3, 5, 6]], ['retci između', (s) => U.lines(s, 0, 0, 3, 2), [2, 6, 7]], ['uklonjen iznad', (s) => U.lines(s, 0, 0, 0, -1), [1, 3, 4]],
    ['uklonjen između', (s) => U.lines(s, 0, 0, 3, -1), [2, 3, 4]], ['vidljivi uklonjeni', (s) => U.removeRows(s, 0, 1, 6), [1, 2, 3]], ['uklonjeni skriveni', (s) => U.lines(s, 0, 0, 1, -8), []],
    ['stupac umetnut', (s) => U.lines(s, 0, 1, 0, 1), [2, 4, 5]], ['stupac uklonjen', (s) => U.lines(s, 0, 1, 0, -1), [2, 4, 5]]]) {
    const s = await make(); change(s); assert.ok(U.valid(s), name); assert.deepEqual(plain([s.sheets[0].hide ?? [], s.sheets[0].fh ?? []]), [hide, hide], name);
  }
});

test('„Zbroji” uz filtrirane retke bez filtra piše 109, a izvoz .xlsx kaže da će biti skriveni kao rukom', async () => {
  const s = await imported(); assert.equal(U.sumFormula(s, 0, box('B2:B7')), '=SUBTOTAL(109;B2:B7)');
  const list = S.hiddenRows(s); assert.match(S.hiddenNote(s, list, false), /skriveni kao rukom.*SUBTOTAL 1 do 11/);
  assert.doesNotMatch(S.hiddenNote(s, list, true), /rukom/);
  const kept = await imported('<filters><filter val="Zadar"/></filters>'); assert.ok(kept.sheets[0].flt); assert.doesNotMatch(S.hiddenNote(kept, S.hiddenRows(kept), false), /rukom/);
  assert.equal(U.sumFormula(kept, 0, box('B2:B7')), '=SUBTOTAL(9;B2:B7)');
});

test('traka stanja uz skrivene retke ne zbraja ćelije sa SUBTOTAL, kao ni „Zbroji”', () => {
  const s = U.blank(); s.sheets[0].cells = { A1: 1, A2: 2, A3: '=SUBTOTAL(9,A1:A2)', A4: 4, A5: '=SUBTOTAL(9,A4)+1' };
  const get = (si, r, c) => new J.Model(s).get(si, r, c), sel = () => plain(U.selected(s, 0, box('A1:A5'), get));
  assert.deepEqual(sel(), { n: 5, k: 5, sum: 15, bad: false, hidden: false, nested: false });
  s.sheets[0].hide = [1]; assert.deepEqual(sel(), { n: 3, k: 3, sum: 10, bad: false, hidden: true, nested: true });
  const t = structuredClone(s); U.type(t, 0, 6, 0, U.sumFormula(s, 0, box('A1:A5'))); assert.equal(new J.Model(t).get(0, 6, 0), 10);
});

test('nasumične izmjene nad praznom, oglednom i uvezenom knjigom ostavljaju valjanu knjigu', async () => {
  const filled = () => { const s = U.blank(); for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) U.put(s, 0, r, c, r ? (c === 3 ? '=SUM(A' + (r + 1) + ':C' + (r + 1) + ')' : (r * 7 + c) % 5) : 'n' + c); return s; };
  const starts = [U.blank, filled, () => S.sample(2), () => imported(), () => imported('<filters><filter val="Zadar"/></filters>'), () => imported('<customFilters><customFilter operator="greaterThan" val="1"/><customFilter operator="lessThan" val="5"/></customFilters>')];
  let seed = 11, done = 0; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 120; round++) {
    const s = await starts[round % starts.length](), log = [];
    for (let step = 0; step < 25; step++) {
      const si = rnd(s.sheets.length), r = rnd(14), c = rnd(5), r2 = r + rnd(5), c2 = c + rnd(3), a = [r, c, r2, c2], get = (...p) => new J.Model(s).get(...p);
      const ops = { insertRows: () => U.lines(s, si, 0, r, 1 + rnd(3)), dropRows: () => U.lines(s, si, 0, r, -1 - rnd(5)), insertCols: () => U.lines(s, si, 1, c, 1 + rnd(2)), dropCols: () => U.lines(s, si, 1, c, -1 - rnd(3)),
        removeRows: () => U.removeRows(s, si, r, r2), hideRows: () => U.hideRows(s, si, r, r2), showRows: () => U.showRows(s, si), unfilter: () => U.unfilter(s, si), filter: () => U.filter(s, si, U.table(s, si, [r, c, r, c], get), c, rnd(2) ? '=' : '<>', String(rnd(5)), get),
        sort: () => U.sort(s, si, U.table(s, si, [r, c, r, c], get), c, !!rnd(2), get), clear: () => U.clear(s, si, a), fill: () => U.fill(s, si, [r, c, r, c2], a), paste: () => U.paste(s, si, [r2, c2, r2, c2], U.copy(s, si, a)),
        move: () => U.move(s, si, a, rnd(s.sheets.length), rnd(14), rnd(5)), merge: () => U.merge(s, si, a, !!rnd(2)), sheet: () => (s.sheets.length < 3 ? U.addSheet(s, si) : U.removeSheet(s, si)) };
      const name = Object.keys(ops)[rnd(Object.keys(ops).length)]; log.push(`${name} ${si} ${a}`);
      try { ops[name](); U.tidy(s); done++; } catch (e) { if (!['TableLimit', 'RangeError'].includes(e.constructor.name) && e.name !== 'RangeError') throw new Error(log.join('; '), { cause: e }); }
      assert.ok(U.valid(s), `runda ${round}: ${log.join('; ')}\n${JSON.stringify(s.sheets.map(({ cells, ...q }) => q))}`);
    }
  }
  assert.ok(done > 1500, String(done));
});
