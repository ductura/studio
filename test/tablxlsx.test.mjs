// Studio Tablica: čitanje i pisanje .xlsx i CSV-a (src/js/tablxlsx.js). knjiga.xlsx je složio openpyxl, a izračunao i spremio LibreOffice
// (test/fixtures/tablica/knjiga.py); ista skripta s putanjom provjerava datoteku iz studija. Knjige u obliku koji piše Excel složene su ovdje ručno
// prema standardu ECMA-376. Svi podaci su izmišljeni.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const T = X.tablxlsx, J = X.tabljezgra, zip = X.paket12.zip, plain = (v) => JSON.parse(JSON.stringify(v));
const bytes = (s) => new TextEncoder().encode(s);
const file = new Uint8Array(readFileSync(new URL('./fixtures/tablica/knjiga.xlsx', import.meta.url)));
const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships';
const rels = (list) => `<Relationships xmlns="${P}">${list.map(([id, type, target, more = '']) => `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"${more}/>`).join('')}</Relationships>`;
// Radna knjiga s jednim listom; `extra` dodaje ili zamjenjuje dijelove.
const parts = (sheet, extra = {}) => ({
  '_rels/.rels': rels([['rId1', 'officeDocument', 'xl/workbook.xml']]),
  'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="Podaci" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml'], ['rId2', 'styles', 'styles.xml'], ['rId3', 'sharedStrings', '/xl/sharedStrings.xml']]),
  'xl/worksheets/sheet1.xml': `<?xml version="1.0"?><worksheet xmlns="${M}">${sheet}</worksheet>`, ...extra,
});
const pack = (p) => zip(Object.entries(p).map(([name, t]) => ({ name, bytes: typeof t === 'string' ? bytes(t) : t })));
const fails = async (b, re) => assert.rejects(() => T.read(b), (e) => { assert.equal(e.name, 'TableFileError', e.stack); assert.match(e.message, re); return true; });

test('radna knjiga iz LibreOfficea: vrijednosti, formule, izgled i popis onoga što nije preneseno', async () => {
  const { book, lost } = await T.read(file), s = book.sheets[0], raw = (a) => J.rawOf(s.cells[a]), look = (a) => plain(book.styles[s.cells[a][1]]);
  assert.deepEqual(plain(book.sheets.map((q) => q.name)), ['Prodaja 2026', 'Pregled']); assert.equal(raw('B4'), 'Olovka & gumica'); assert.equal(raw('B7'), 'Fascikl <A4>'); assert.equal(raw('A3'), 46027); assert.equal(raw('E8'), '=SUM(E3:E7)');
  assert.equal(book.sheets[1].cells.A2, '00123'); assert.deepEqual(look('A2'), { b: 1, c: '#ffffff', f: '#1f4e78', a: 'c', w: 1 }); assert.deepEqual(look('E8').e, 'tb');
  assert.deepEqual(plain([s.merge, s.hide, s.fr, s.w[1], s.h[0]]), [['A1:E1'], [5], [2, 0], 173, 40]); assert.deepEqual(plain(book.names), { PDV: '0.25' });
  const m = new J.Model(book); assert.equal(m.get(0, 7, 4), 113.75); assert.equal(m.get(0, 8, 4), 28.4375); assert.equal(m.get(0, 11, 4).code, '#DIV/0!'); assert.equal(m.get(1, 0, 1), 49.95);
  assert.equal(X.tablformat.show(46027, look('A3').n).text, '05.01.2026.'); assert.equal(X.tablformat.show(1234.5, look('E3').n).text, '1.234,50 €');
  assert.equal(lost.join('\n'), '1 formula koristi nešto što ovdje ne postoji, pa je upisan samo zadnji rezultat (Pregled!A3).\nKomentari nisu preneseni.\nVrste i veličine slova nisu prenesene.');
  // crtež na drugom listu sadrži samo stupčasti grafikon, i on je prenesen
  assert.deepEqual(plain(book.sheets.map((q) => q.charts ?? [])), [[], [{ k: 'col', t: '', x: '', y: '', l: '', s: [{ n: "'Prodaja 2026'!E2", v: "'Prodaja 2026'!E3:E7" }] }]]);
});

test('spremljena radna knjiga ponovno se otvara jednaka, s istim rezultatima', async () => {
  const { book } = await T.read(file), again = await T.read(T.writeXlsx(book));
  assert.deepEqual(plain(again.book), plain(book)); assert.equal(again.lost.length, 0, again.lost.join());
  const own = { sheets: [{ name: "Ana's & <1>", cells: { A1: "'=nije formula", A2: "''navod", A3: '  razmaci  ', A4: 'dva\nretka', A5: true, A6: -1.5e-7, A7: '=IFNA(XLOOKUP(2,B1:B2,B1:B2),STDEV.S(B1:B3))', A8: '=SUM(LEN(A3:A4))', A9: '=1/0', B1: 1, B2: 2, B3: 4, B4: [null, 1], C1: '=C1' }, hide: [2], w: { 1: 100 } }, { name: 'B', cells: { A1: "='Ana''s & <1>'!B3&\"č\"" } }], styles: [{}, { f: '#ffee00', b: 1, e: 'tblr', a: 'r', n: '0.0%' }], names: { stopa: "'Ana''s & <1>'!$B$1" } };
  const back = await T.read(T.writeXlsx(own, { active: 1 })); assert.deepEqual(plain(back.book), own); assert.equal(back.lost.length, 0, back.lost.join());
  const text = new TextDecoder().decode(T.writeXlsx(own)); assert.match(text, /_xlfn\.XLOOKUP/); assert.match(text, /_xlfn\.STDEV\.S/); assert.match(text, /<f t="array" ref="A8">/); assert.match(text, /fullCalcOnLoad="1"/); assert.doesNotMatch(text, /creator|Author/i);
});

test('oblik iz Excela: dijeljene formule, tablice, tekst u dijelovima, datumi od 1904., stari zapisi', async () => {
  const sheet = `<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Iznos</t></is></c></row>
   <row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="1"><v>10</v></c><c r="C2"><f t="shared" ref="C2:C4" si="0">B2*$B$2</f><v>100</v></c></row>
   <row r="3"><c r="A3"><v>5</v></c><c r="B3"><v>20</v></c><c r="C3"><f t="shared" si="0"/><v>200</v></c></row>
   <row><c><v>7</v></c><c><v>30</v></c><c><f t="shared" si="0"/><v>300</v></c></row>
   <row r="5"><c r="A5"><f>SUM(Promet[Iznos])</f><v>60</v></c><c r="B5" t="str"><f>_xlfn.IFNA(Promet[[#Headers],[Iznos]],"")</f><v>Iznos</v></c><c r="C5"><f>_xlfn._xlws.FILTER(A2:A4,A2:A4&gt;1)</f><v>5</v></c><c r="D5"><f>B3+B4</f><v>51</v></c><c r="E5" t="str"><f>A1&amp;"x"</f><v>Naslovx</v></c><c r="F5" t="e"><v>#N/A</v></c><c r="G5" t="b"><v>1</v></c></row></sheetData><conditionalFormatting/><hyperlinks><hyperlink ref="A1"/></hyperlinks>`;
  const p = parts(sheet, {
    'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><workbookPr date1904="1"/><sheets><sheet name="Podaci" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/sharedStrings.xml': `<sst xmlns="${M}"><si><r><t>Nas</t></r><r><rPr><b/></rPr><t>lov</t></r><rPh sb="0" eb="1"><t>krivo</t></rPh></si><si><t>a &#x10D; &lt;b&gt;</t></si></sst>`,
    'xl/styles.xml': `<styleSheet xmlns="${M}"><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
    'xl/worksheets/_rels/sheet1.xml.rels': rels([['rId1', 'table', '../tables/table1.xml'], ['rId2', 'hyperlink', 'https://example.org/', ' TargetMode="External"']]),
    'xl/tables/table1.xml': `<table xmlns="${M}" name="Promet" displayName="Promet" ref="A1:B4"><tableColumns><tableColumn name="Naslov"/><tableColumn name="Iznos"/></tableColumns></table>`, 'xl/vbaProject.bin': 'nije pokrenuto',
  });
  const { book, lost } = await T.read(pack(p)), c = book.sheets[0].cells;
  assert.deepEqual([c.A1, c.A2, c.C3, c.A4, c.C4, c.C5, c.E5, c.F5, c.G5], ['Naslov', 'a č <b>', '=B3*$B$2', 7, '=B4*$B$2', 5, '=A1&"x"', '=#N/A', true]); assert.deepEqual(plain(c.B2), [1472, 1]);
  assert.equal(c.A5, '=SUM(Podaci!$B$2:$B$4)'); assert.equal(c.B5, '=IFNA(Podaci!$B$1,"")'); const all = lost.join('\n');
  // Pomak datuma iz sustava 1904. mijenja formule koje zbrajaju datum, pa C2 do C4 i A5 imaju drukčiji rezultat, a D5 je i u datoteci kriv.
  for (const re of [/^Makronaredbe nisu prenesene/m, /^1 formula koristi nešto.*Podaci!C5/m, /^5 formula ovdje daje drukčiji rezultat/m, /Uvjetno oblikovanje/, /Poveznice/, /1904/]) assert.match(all, re);
});

test('nepouzdane datoteke: jasne poruke, bez pada i bez neograničenog raspakiravanja', async () => {
  await fails(bytes('PK'), /oštećena/); await fails(Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0), /stari format/); await fails(file.slice(0, 5000), /oštećena/); await fails(new Uint8Array(15e6 + 1).fill(80, 0, 1).fill(75, 1, 2), /veća od 15 MB/);
  await fails(pack({ 'word/document.xml': '<a/>' }), /oštećena/);
  await fails(pack(parts('<sheetData/>', { 'xl/workbook.xml': '<!DOCTYPE x [<!ENTITY a "b">]><workbook><sheets/></workbook>' })), /sigurnosnih/);
  await fails(pack(parts('', { 'xl/workbook.xml': '<workbook><sheets/></workbook>' })), /nema lista/); await fails(pack(parts('<sheetData><row r="1" <c>')), /oštećena/);
  await fails(pack(parts('<sheetData><row r="99999"><c r="A99999"><v>1</v></c></row></sheetData>')), /10000 redaka/);
  await fails(pack(parts('<sheetData>' + Array.from({ length: 201 }, (_, i) => `<row r="${i + 1}">${'<c><v>1</v></c>'.repeat(100)}</row>`).join('') + '</sheetData>')), /više od 20000/);
  await fails(pack(parts('<sheetData>' + Array.from({ length: 700 }, (_, i) => `<row r="${i + 1}"><c t="str"><v>${'x'.repeat(1900)}</v></c></row>`).join('') + '</sheetData>')), /previše teksta/);
  await fails(zip(Array.from({ length: 3001 }, (_, i) => ({ name: 'a' + i, bytes: bytes('') }))), /previše dijelova/);
  await fails(pack(parts('<a>'.repeat(1e5))), /oštećena/);
  // Zip s krivo prijavljenom veličinom: 60 MB nula sažeto u nekoliko desetaka kB, a zaglavlje tvrdi 100 bajtova.
  const packed = new Uint8Array(deflateRawSync(new Uint8Array(6e7))), z = pack(parts('', { 'xl/workbook.xml': packed })), v = new DataView(z.buffer); let n = 0;
  for (let i = 0; i < z.length - 46; i++) if (v.getUint32(i, true) === 0x02014b50 && new TextDecoder().decode(z.subarray(i + 46, i + 46 + v.getUint16(i + 28, true))) === 'xl/workbook.xml') { v.setUint16(i + 10, 8, true); v.setUint32(i + 24, 100, true); n = i; }
  assert.ok(n); await fails(z, /oštećena/); v.setUint32(n + 24, 6e7, true); await fails(z, /prevelika/); v.setUint16(n + 8, 1, true); await fails(z, /lozinkom/);
  // Prekinuta ili izmijenjena datoteka daje poruku, nikad drugu vrstu pogreške.
  for (let i = 50; i < file.length; i += 611) await assert.rejects(() => T.read(file.slice(0, i)), (e) => e.name === 'TableFileError', String(i));
  for (let i = 0; i < file.length; i += 397) { const b = file.slice(); b[i] ^= 255; try { await T.read(b); } catch (e) { assert.equal(e.name, 'TableFileError', i + ' ' + e.stack); } }
  // Dug tekst bez kraja oznake i tisuće navodnika ne smiju usporiti čitanje.
  const t = performance.now(); await fails(pack(parts('<a ' + 'b="'.repeat(200000))), /oštećena/); await fails(pack(parts('<a ' + "x='1' ".repeat(200000))), /oštećena/); assert.ok(performance.now() - t < 5000);
});

test('CSV i zalijepljen tekst: hrvatski i engleski zapis, navodnici, formule samo gdje su očekivane', async () => {
  const grid = (t, o) => plain(T.readText(t, o).map((r) => r.map((q) => (q.n ? [q.raw, q.n] : q.raw))));
  assert.deepEqual(grid('Ime;Iznos;Datum\nAna;1.234,50;5.1.2026.\n"a;b";;12%'), [['Ime', 'Iznos', 'Datum'], ['Ana', [1234.5, '#,##0.00'], [46027, 'd.m.yyyy.']], ['a;b', null, [0.12, '0%']]]);
  assert.deepEqual(grid('a,b\n1.5,2\n-3.25,1e3'), [['a', 'b'], [1.5, 2], [-3.25, 1000]]); assert.deepEqual(grid('1.5\t=A1*2\n00123\t'), [[1.5, '=A1*2'], ['00123', null]]); assert.deepEqual(grid('1,5\t2'), [[1.5, 2]]);
  assert.deepEqual(grid('=1+1;2', { formulas: false }), [["'=1+1", 2]], 'formula iz CSV-a ostaje tekst');
  const cp = Uint8Array.from([...'Ime;Grad\r\n', 0x8a, ...'ime;Zagreb'].map((q) => (typeof q === 'string' ? q.charCodeAt(0) : q))); assert.equal((await T.read(cp)).book.sheets[0].cells.A2, 'Šime');
  const { book } = await T.read(file), csv = T.writeCsv(book, 0); assert.match(csv, /^\ufeffIzmišljena prodaja papirnice\r\nDatum;Artikl;Količina;Cijena;Iznos\r\n05\.01\.2026\.;Bilježnica;12;1,35;16,2\r\n/); assert.match(csv, /\r\n;;;Ukupno;113,75\r\n/);
  assert.match(T.writeCsv({ sheets: [{ name: 'a', cells: { A1: "'=1+1", B1: -2 } }], styles: [{}] }, 0), /'=1\+1;-2/, 'tekst nalik formuli u drugom programu ostaje tekst'); 
  const dated = { sheets: [{ name: 'a', cells: { A1: [46000, 1] } }], styles: [{}, { n: '"=cmd;" d.m.yyyy.' }] };
  assert.equal(T.writeCsv(dated, 0), '\ufeff"\'=cmd; 9.12.2025."\r\n', 'tekst iz formata datuma ne postaje formula ni novi stupac');
  await fails(bytes(''), /prazna/); await fails(bytes('a\0b'), /tekstualna/);
  const t = performance.now(); await T.read(bytes(' '.repeat(3e6) + 'x;1')); assert.ok(performance.now() - t < 3000);
});

test('zlonamjerne datoteke završavaju brzo i s podacima unutar granica lista', async () => {
  const row = (c) => `<sheetData><row r="1">${c}</row></sheetData>`, one = '<c r="A1"><v>1</v></c>', wb = (sheet, names = ['L'], more = '', extra = {}) => pack(parts(sheet, { 'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId1"/>`).join('')}</sheets>${more}</workbook>`, ...extra }));
  // Vraća knjigu ili poruku; svaka datoteka ima isti rok.
  const go = async (name, b) => { const t = performance.now(); let out; try { out = await T.read(b); } catch (e) { assert.equal(e.name, 'TableFileError', name + ' ' + e.stack); out = e.message; } const ms = performance.now() - t; assert.ok(ms < 12000, name + ' ' + ms.toFixed(0) + ' ms'); return out; };
  const first = (r) => r.book.sheets[0], sheet = async (name, b) => plain(first(await go(name, b))), f = (list) => '<sheetData>' + list.map((q, i) => `<row r="${i + 1}"><c r="A${i + 1}">${q}<v>1</v></c></row>`).join('') + '</sheetData>';
  assert.deepEqual(Object.keys((await sheet('stupci', wb(`<cols><col min="-10000000000" max="3" width="9" customWidth="1"/><col min="5" max="1e99" width="x" customWidth="1"/>${'<col min="1" max="99999" width="9"/>'.repeat(3e4)}</cols>` + row(one)))).w).length, 256);
  const long = 'A'.repeat(31); assert.deepEqual(plain((await go('nazivi', wb(row(one), [long, long, long, 'a/b', 'a:b', 'A?B']))).book.sheets.map((s) => s.name)), [long, 'A'.repeat(28) + ' 2', 'A'.repeat(28) + ' 3', 'a b', 'a b 2', 'A B 3']);
  assert.equal((await sheet('dugi naziv', wb(row(`<c r="A1"><f>${'a'.repeat(300000)}+B[</f><v>1</v></c>`)))).cells.A1, 1);
  const shared = await go('dijeljena', wb('<sheetData>' + Array.from({ length: 5000 }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}"><f t="shared" si="0"${i ? '/>' : '>' + '1+'.repeat(500000) + '1</f>'}<v>1</v></c></row>`).join('') + '</sheetData>')); assert.equal(first(shared).cells.A5000, 1); assert.match(shared.lost[0], /^5000 formula koristi/);
  assert.match(await go('dijeljena do granice', wb('<sheetData>' + Array.from({ length: 9000 }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}"><f t="shared" si="0"${i ? '/>' : '>' + '$B$1+'.repeat(390) + '1</f>'}<v>1</v></c></row>`).join('') + '</sheetData>')), /previše teksta/);
  for (const q of ['a'.repeat(1990) + '[', 'a['.repeat(990), "'a".repeat(990), 'a[[x]' + '[x]'.repeat(600), '('.repeat(1900), '"a""'.repeat(490), 'B1:'.repeat(600), "''!".repeat(600)]) await go('formula ' + q.slice(0, 9), wb(f(Array(620).fill('<f>' + q + '</f>'))));
  const geo = await sheet('raspored', wb('<sheetViews><sheetView><pane state="frozen" xSplit="-5" ySplit="1e300"/></sheetView></sheetViews><sheetData><row r="1" ht="1e300" customHeight="1">' + one + '</row><row r="9000000000" hidden="1" ht="20" customHeight="1"/><row r="-4" hidden="1"/><row r="10001" hidden="1"/><row r="3" hidden="true"/><row r="3" hidden="1"/></sheetData><mergeCells><mergeCell ref="A1:XFD1048576"/><mergeCell ref="A1:B2"/><mergeCell ref="C5"/></mergeCells>'));
  assert.deepEqual([geo.hide, geo.h, geo.merge, geo.fr], [[2], { 0: 400 }, ['A1:IV10000'], [20, 0]]); assert.deepEqual((await sheet('spojene', wb(row(one) + '<mergeCells><mergeCell ref="B2:A1"/><mergeCell ref="B2:C3"/><mergeCell ref="D9:E9"/><mergeCell ref="IW1:IX1"/></mergeCells>'))).merge, ['A1:B2', 'D9:E9']);
  assert.equal((await sheet('entiteti', wb(row('<c r="A1" t="inlineStr"><is><t>&constructor;&#x110000;&#0;&lt;img&gt;</t></is></c>')))).cells.A1, '&constructor;<img>'); assert.equal((await sheet('beskonačno', wb(row('<c r="A1"><v>1e999</v></c>')))).cells.A1, '1e999');
  const styled = await go('stilovi', wb(row('<c r="A1" s="0"><v>1</v></c>'), ['L'], '', { 'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml'], ['rId2', 'styles', 'styles.xml'], ['rId4', 'theme', 'theme.xml']]), 'xl/theme.xml': '<a><clrScheme><a><sysClr lastClr="red;x:url(//e.org)"/></a><b><srgbClr val="&quot;/&gt;"/></b></clrScheme></a>', 'xl/styles.xml': '<styleSheet><fonts><font><color theme="0" tint="-1e400"/><constructor/></font></fonts><fills><fill><patternFill patternType="solid"><fgColor rgb="FF102030" tint="1e400"/></patternFill></fill></fills><cellXfs><xf fontId="0" fillId="0"><alignment horizontal="constructor"/></xf></cellXfs></styleSheet>' }));
  assert.deepEqual(plain(styled.book.styles), [{}, { f: '#ffffff' }]);
  for (const [name, x] of [['atribut', '<cols a="' + 'x" b="'.repeat(200000)], ['ime oznake', '<' + 'a'.repeat(2e6)], ['razmaci', '<a ' + ' '.repeat(2e6)], ['oznake', row('<x/>'.repeat(2e6))], ['bez kraja', '<'.repeat(1e6)], ['komentar', '<!--'.repeat(3e5)]]) assert.equal(typeof await go(name, wb(x)), 'string', name);
  await go('nazivi raspona', wb(row(one), ['L'], '<definedNames>' + Array.from({ length: 20000 }, (_, i) => `<definedName name="n_${i}">n_${i + 1}+n_${i + 1}</definedName>`).join('') + '<definedName name="__proto__">1</definedName></definedNames>'));
  await go('jedno te isto na 20 listova', wb(f(Array(999).fill('<f>SUM(A1:IV9999)</f>')), Array.from({ length: 20 }, (_, i) => 'L' + i)));
  for (const [name, t] of [['novi redci', '\n'.repeat(5e6)], ['redci', 'a\n'.repeat(2e6)], ['stupci', ';'.repeat(5e6)], ['navodnici', '"'.repeat(5e6)], ['razmaci', ' '.repeat(2e6) + ';' + ' '.repeat(2e6) + 'x'], ['formula', '=' + 'a'.repeat(4e6)], ['minusi', ('-'.repeat(70) + ';').repeat(6e4)]]) await go('CSV ' + name, bytes(t));
  const t = performance.now(); T.readText('=' + '1+'.repeat(1e6) + '\t2'); assert.ok(performance.now() - t < 3000);
});

test('formula koju Studio ne zna izračunati ide u datoteku kao tekst, a ne kao formula', async () => {
  const typed = ['=WEBSERVICE("https://example.com/")', '=SUM(1,NEPOZNATA(2))', '=-NEPOZNATA()%', "=cmd|'/c calc'!A1", '=1+'];
  const cells = Object.fromEntries(typed.map((f, i) => ['A' + (i + 1), f]));
  cells.B1 = '=SUM(1,2)';
  const made = T.writeXlsx({ sheets: [{ name: 'List1', cells }], styles: [{}], names: { los: 'WEBSERVICE("https://example.com/")', dobar: 'List1!$B$1' } });
  const text = new TextDecoder().decode(made);
  assert.deepEqual([...text.matchAll(/<f[^>]*>([^<]*)<\/f>/g)].map((m) => m[1]), ['SUM(1,2)']);
  assert.doesNotMatch(text, /name="los"/); assert.match(text, /name="dobar"/);
  const { book } = await T.read(made);
  typed.forEach((f, i) => assert.equal(book.sheets[0].cells['A' + (i + 1)], "'" + f));
});
