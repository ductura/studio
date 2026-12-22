// Studio Tablica: grafikoni, sortiranje i filtar (stanje, slika bez podataka, .xlsx).
// Pravac, R² i SUBTOTAL uz filtar uspoređeni su s LibreOfficeom 24.2.7 (SLOPE, INTERCEPT, RSQ; ponovni izračun zapisane datoteke);
// zapisane grafikone otvara i openpyxl 3 (BarChart, LineChart, PieChart, ScatterChart). Podaci su izmišljeni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';

const { exports, ctx } = loadModules();
const J = exports.tabljezgra, U = exports.tabluredi, G = exports.tablgraf, X = exports.tablxlsx, S = exports.tablica;
const plain = (x) => JSON.parse(JSON.stringify(x)), box = (a) => J.box(J.readRef(a)), at = (a) => J.parseAddr(a);
const reader = (s) => { const m = new J.Model(s); return (...p) => m.get(...p); };
const book = (cells) => { const s = U.blank(); s.sheets[0].cells = cells; return s; };
// Platno bez slike: bilježi samo tekstove koji su nacrtani.
const pen = () => { const texts = []; return { texts, measureText: (t) => ({ width: t.length * 6.5 }), fillText: (t) => texts.push(t), ...Object.fromEntries(['fillRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'rect', 'roundRect', 'arc', 'closePath', 'setLineDash'].map((k) => [k, () => {}])) }; };
const sample = () => { const s = S.sample(2); return { s, get: reader(s) }; };

test('grafikon iz jedne ćelije uzima tablicu oko nje bez naslova, zbroja i udjela', () => {
  const { s, get } = sample(), g = G.make(s, 0, box('B8'), get);
  assert.deepEqual(plain(g), { k: 'col', t: '', x: 'Mjesec', y: '', l: 'A7:A11', s: [{ n: 'B6', v: 'B7:B11' }, { n: 'C6', v: 'C7:C11' }, { n: 'D6', v: 'D7:D11' }, { n: 'E6', v: 'E7:E11' }] });
  assert.deepEqual(plain(G.make(s, 0, box('F6:F11'), get).s), [{ n: 'F6', v: 'F7:F11' }]);
  assert.equal(G.make(s, 0, box('A7:A11'), get), null); assert.equal(G.make(s, 0, box('H20'), get), null);
});

test('godine u prvom stupcu su oznake, a obični brojevi niz; podaci u jednom retku rade', () => {
  const s = book({ A1: 'Godina', B1: 'Upisi', A2: 2021, B2: 40, A3: 2022, B3: 55, A4: 2023, B4: 48 }), g = G.make(s, 0, box('A1:B4'), reader(s));
  assert.deepEqual([g.l, g.s.length, g.s[0].v], ['A2:A4', 1, 'B2:B4']);
  const t = book({ A1: 3, B1: 5, A2: 4, B2: 9, A3: 8, B3: 1 }); assert.deepEqual([G.make(t, 0, box('A1:B3'), reader(t)).s.length, G.make(t, 0, box('A1:B3'), reader(t), 'dot').l], [2, 'A1:A3']);
  const r = book({ A1: 'Upisi', B1: 4, C1: 6, D1: 5 }); assert.deepEqual(plain(G.make(r, 0, box('A1:D1'), reader(r)).s), [{ n: 'A1', v: 'B1:D1' }]);
});

test('vrijednosti: skriveni redci se ne crtaju, tekst se broji, prazno ostaje praznina', () => {
  const s = book({ A1: 'a', B1: 1, A2: 'b', B2: 'nema', A3: 'c', A4: 'd', B4: 4, A5: 'e', B5: 5 }); s.sheets[0].hide = [3];
  const d = G.data(s, 0, { k: 'line', t: '', x: '', y: '', l: 'A1:A5', s: [{ n: '', v: 'B1:B5' }] }, reader(s));
  assert.deepEqual(plain(d.p.l), ['a', 'b', 'c', 'e']); assert.deepEqual(plain(d.p.s[0]), { n: 'Niz 1', v: [1, null, null, 5] }); assert.equal(d.bad, 1); assert.equal(d.show(0, 3), '5');
});

test('pravac najmanjih kvadrata i R² kao u LibreOfficeu', () => {
  const s = book({ A1: 1, B1: 2.1, A2: 2, B2: 3.9, A3: 3, B3: 6.2, A4: 4, B4: 7.8, A5: 5, B5: 10.1 });
  const d = G.data(s, 0, { k: 'dot', t: '', x: '', y: '', l: 'A1:A5', s: [{ n: '', v: 'B1:B5' }], r: 1 }, reader(s));
  // LibreOffice: SLOPE 1,99; INTERCEPT 0,0500000000000016; RSQ 0,997305328900977
  assert.equal(d.p.tr[4], 'y = 1,99x + 0,05, R² = 0,9973'); assert.ok(Math.abs(d.p.tr[1] - 2.04) < 1e-9 && Math.abs(d.p.tr[3] - 10) < 1e-9);
});

test('kružni grafikon: postotci, spajanje malih dijelova i odbijanje negativnih', () => {
  const s = book(Object.fromEntries([5, 4, 3, 2, 1, 1, 1, 3].flatMap((v, i) => [['A' + (i + 1), 'd' + i], ['B' + (i + 1), v]]))), g = { k: 'pie', t: '', x: '', y: '', l: 'A1:A8', s: [{ n: '', v: 'B1:B8' }] };
  const p = G.data(s, 0, g, reader(s)).p; assert.deepEqual(plain(p.l), ['d0', 'd1', 'd2', 'd3', 'd4', 'Ostalo (3)']); assert.deepEqual(plain(p.s[0].v), [5, 4, 3, 2, 1, 5]); assert.equal(p.d[0], '25 %');
  s.sheets[0].cells.B2 = -4; assert.match(G.data(s, 0, g, reader(s)).p.e, /negativne/);
});

test('rasponi grafikona prate redke, stupce, nazive i premještanje', () => {
  const { s, get } = sample(); U.addChart(s, 0, G.make(s, 0, box('A6:C11'), get)); const g = () => plain(s.sheets[0].charts[0]);
  U.lines(s, 0, 0, 8, 2); assert.equal(g().s[0].v, 'B7:B13'); U.lines(s, 0, 1, 0, 1); assert.deepEqual([g().l, g().s[1].n], ['B7:B13', 'D6']);
  U.lines(s, 0, 1, 2, -1); assert.equal(g().s.length, 1); U.rename(s, 0, 'Novi list'); assert.ok(U.valid(s));
  const other = U.addSheet(s); U.move(s, 0, box('B6:C13'), other, 0, 0); assert.deepEqual([g().l, g().s[0].v], [s.sheets[1].name + '!A2:A8', s.sheets[1].name + '!B2:B8']);
  U.rename(s, 1, 'Podaci 2'); assert.equal(g().l, "'Podaci 2'!A2:A8"); U.removeSheet(s, 1); assert.equal(s.sheets[0].charts, undefined); assert.ok(U.valid(s));
});

test('u bilježnici može biti samo jedan grafikon, a kopija lista ga ne udvostručuje', () => {
  const { s, get } = sample(); for (let i = 0; i < 2; i++) U.addChart(s, 0, G.make(s, 0, box('A6:C11'), get)); U.setFace(s, 0, 1); assert.deepEqual(plain(U.face(s)), [0, 1]);
  U.addSheet(s, 0); assert.equal(s.sheets.flatMap((q) => q.charts).filter((g) => g.f).length, 1); assert.ok(U.valid(s)); assert.match(S.describe(s), /^Grafikon \(stupčasti\)/);
  U.dropChart(s, 0, 1); assert.equal(U.face(s), null); for (let i = 0; i < 9; i++) U.addChart(s, 0, G.make(s, 0, box('A6:C11'), get)); assert.throws(() => U.addChart(s, 0, G.make(s, 0, box('A6:C11'), get)), /najviše 10/);
});

test('stanje s neispravnim grafikonom ili filtrom se odbija', () => {
  const { s, get } = sample(), g = G.make(s, 0, box('A6:C11'), get), bad = (charts, flt) => { const t = structuredClone(s); if (charts) t.sheets[0].charts = charts; if (flt) t.sheets[0].flt = flt; return U.valid(t); };
  assert.ok(bad([g])); for (const o of [{ k: 'x' }, { l: '=1+1' }, { s: [] }, { t: 'a\n' }, { z: 1 }, { s: Array(7).fill(g.s[0]) }, { f: 2 }]) assert.ok(!bad([{ ...g, ...o }]), JSON.stringify(o));
  assert.ok(!bad([])); assert.ok(bad(null, { a: 'A6:F11', c: 1, o: '>', v: 3 })); for (const f of [{ a: 'A6', c: 0, o: '>', v: 3 }, { a: 'A6:F11', c: 6, o: '>', v: 3 }, { a: 'A6:F11', c: 0, o: 'x', v: 3 }]) assert.ok(!bad(null, f));
});

test('slika bez podataka: samo ono što je nacrtano, zaokružene vrijednosti, bez skrivenog', () => {
  const s = book({ A1: 'Ime koje je jako dugačko i ne stane nikako u širinu jednog stupca', B1: 1234.56789, A2: 'b', B2: 987.654321, A3: 'TAJNA', B3: 777.7777 }); s.sheets[0].hide = [2]; s.sheets.push({ name: 'Drugi', cells: { A1: 'SKRIVENO' } });
  for (const [k] of G.KINDS) {
    const g = { k, t: 'Naslov', x: 'Os x', y: 'Os y', l: k === 'dot' ? '' : 'A1:A3', s: [{ n: '', v: 'B1:B3' }, { n: '', v: 'B1:B3' }] }, p = G.data(s, 0, g, reader(s)).p, c = pen(), q = G.closed(p, G.draw(c, p, 600, 360).seen), t = JSON.stringify(q);
    assert.ok(G.validPicture(plain(q)), k); assert.ok(!/TAJNA|SKRIVENO|56789|654321|777|B1/.test(t), k + t);
    for (const w of [q.t, q.x, q.y, ...q.l, ...(q.d || [])].filter(Boolean)) assert.ok(c.texts.includes(w), k + ': ' + w);
  }
});

test('.xlsx: grafikoni se vraćaju isti, a dio s nepoznatom vrstom samo se prijavi', async () => {
  const { s, get } = sample(), base = G.make(s, 0, box('A6:E11'), get);
  for (const [k] of G.KINDS) U.addChart(s, 0, { ...base, k, t: 'Naslov <' + k + '> & "x"', x: k === 'pie' ? '' : 'Os x', y: k === 'pie' ? '' : 'Os y', s: k === 'pie' ? base.s.slice(0, 1) : base.s, ...(k === 'dot' ? { l: 'B7:B11', r: 1 } : {}) });
  s.sheets[0].name = "Prodaja '26"; const bytes = X.writeXlsx(s, { at: '2026-12-22T00:00:00Z' }), { book: b, lost } = await X.read(bytes);
  assert.deepEqual(plain(b.sheets[0].charts), plain(s.sheets[0].charts)); assert.ok(!lost.some((t) => /rafikon/.test(t))); assert.ok(U.valid(U.fromBook(b)));
  const scan = (xml) => (h) => { for (const m of xml.matchAll(/<(\/?)([\w:]+)([^>]*?)(\/?)>|([^<]+)/g)) { if (m[5]) { h.text(m[5]); continue; } const n = m[2].replace(/.*:/, ''); if (m[1]) h.close(n); else { h.open(n, Object.fromEntries([...m[3].matchAll(/([\w:]+)="([^"]*)"/g)].map((q) => [q[1], q[2]]))); if (m[4]) h.close(n); } } };
  assert.equal(G.read(scan('<c:chartSpace><c:chart><c:plotArea><c:radarChart><c:ser><c:val><c:numRef><c:f>A!B1:B2</c:f></c:numRef></c:val></c:ser></c:radarChart></c:plotArea></c:chart></c:chartSpace>'), 'A'), null);
  assert.equal(G.read(scan('<c:chart><c:plotArea><c:barChart/><c:lineChart/></c:plotArea></c:chart>'), 'A'), null);
});

test('sortiranje: redoslijed vrsta, hrvatska abeceda, prazno na kraju, formule istog retka', () => {
  const s = book({ A1: 'Ime', B1: 'Bod', C1: 'Dvostruko', A2: 'Žana', B2: 3, C2: '=B2*2', A3: 'čedo', B3: 9, C3: '=B3*2', A4: 'Cvita', C4: '=B4*2', A5: 'Đuro', B5: 5, C5: '=B5*$B$2', A6: 'dora', B6: 5, C6: '=B6+B5' });
  const go = (c, down) => { const g = reader(s), t = U.table(s, 0, box('B3'), g); assert.ok(t.head); return U.sort(s, 0, t, c, down, g); }, col = (c) => [1, 2, 3, 4, 5].map((r) => U.raw(s, 0, r, c));
  assert.equal(go(0, false), 1); assert.deepEqual(col(0), ['Cvita', 'čedo', 'dora', 'Đuro', 'Žana']); assert.deepEqual(col(2), ['=B2*2', '=B3*2', '=B4+B3', '=B5*$B$2', '=B6*2']);
  go(1, true); assert.deepEqual(col(1), [9, 5, 5, 3, null]); assert.deepEqual(col(0).slice(1, 3), ['dora', 'Đuro']); go(1, false); assert.deepEqual(col(1), [3, 5, 5, 9, null]);
});

test('sortiranje ostavlja naslov, nazive i zadnji redak sa zbrojem, a spojene i skrivene odbija', () => {
  const { s, get } = sample(), t = U.table(s, 0, box('B8'), get); assert.deepEqual(plain(t), { box: [5, 0, 10, 5], head: true, foot: true }); assert.equal(U.sort(s, 0, t, 1, true, get), 0);
  assert.deepEqual(['A7', 'A8', 'A11', 'A12', 'C7'].map((a) => U.raw(s, 0, ...at(a))), ['kolovoz', 'srpanj', 'svibanj', 'Ukupno', '=B7*$C$3']); assert.equal(reader(s)(0, 11, 4), 25558.75);
  s.sheets[0].hide = [7]; assert.throws(() => U.sort(s, 0, t, 1, true, get), /prikaži sve/); delete s.sheets[0].hide; U.merge(s, 0, box('A8:B8'), true); assert.throws(() => U.sort(s, 0, t, 1, true, get), /spojenim/);
});

test('filtar: uvjeti, SUBTOTAL, novi uvjet zamjenjuje stari i zapis u .xlsx', async () => {
  const { s, get } = sample(), t = () => U.table(s, 0, box('B8'), get); U.put(s, 0, 15, 1, '=SUBTOTAL(9,B7:B11)');
  assert.equal(U.filter(s, 0, t(), 1, '>', '3.000', get), 3); assert.deepEqual(plain(s.sheets[0].hide), [6, 10]); assert.equal(reader(s)(0, 15, 1), 17325); assert.ok(U.valid(s));
  const back = await X.read(X.writeXlsx(s, { at: '2026-12-22T00:00:00Z' })); assert.deepEqual(plain(back.book.sheets[0].flt), { a: 'A6:F11', c: 1, o: '>', v: 3000 }); assert.deepEqual(plain(back.book.sheets[0].hide), [6, 10]); assert.ok(!back.lost.some((q) => /filtra/.test(q)));
  assert.equal(U.filter(s, 0, t(), 0, '*', 'PANJ', get), 2); assert.deepEqual(plain(s.sheets[0].hide), [6, 9, 10]); assert.deepEqual(plain((await X.read(X.writeXlsx(s, {}))).book.sheets[0].flt), { a: 'A6:F11', c: 0, o: '*', v: 'PANJ' });
  assert.equal(U.filter(s, 0, t(), 0, '=', 'Rujan', get), 1); assert.throws(() => U.filter(s, 0, t(), 0, '=', 'siječanj', get), /Nijedan/); assert.throws(() => U.filter(s, 0, t(), 0, '>', 'abc', get), /broj ili datum/);
  U.lines(s, 0, 0, 0, 1); assert.equal(s.sheets[0].flt.a, 'A7:F12'); U.lines(s, 0, 0, 6, -6); assert.equal(s.sheets[0].flt, undefined); assert.ok(U.valid(s));
});

test('.xlsx: slika uz grafikon i vrsta koje ovdje nema prijavljuju se, a naslov iz ćelije ostaje vezan uz nju', async () => {
  const { s, get } = sample(), one = { ...G.make(s, 0, box('A6:B11'), get), x: '' }; U.addChart(s, 0, one); U.addChart(s, 0, { ...one, k: 'line' });
// dijelovi zapisane datoteke nisu sažeti, pa se čitaju iz lokalnih zaglavlja
  const all = Buffer.from(X.writeXlsx(s, {})), parts = []; for (let i = 0; all.readUInt32LE(i) === 0x04034b50;) { const n = all.readUInt16LE(i + 26), size = all.readUInt32LE(i + 18), at = i + 30 + n; parts.push({ name: all.toString('utf8', i + 30, at), bytes: new Uint8Array(all.subarray(at, at + size)) }); i = at + size; }
  const edit = (name, fn) => { const q = parts.find((w) => w.name === name); q.bytes = new TextEncoder().encode(fn(new TextDecoder().decode(q.bytes))); }, read = () => { ctx.parts = parts; return X.read(run(ctx, 'DucturaPaket.zip(parts)')); };
  const same = await read(); assert.deepEqual(plain(same.book.sheets[0].charts), plain(s.sheets[0].charts)); assert.ok(!same.lost.some((t) => /rafikon|Slike/.test(t)));
  edit('xl/charts/chart1.xml', (t) => t.replace('$B$6</c:f>', '$C$6</c:f>')); assert.equal((await read()).book.sheets[0].charts[0].t, 'Kuglice', 'naslov iz druge ćelije ostaje kao tekst');
  edit('xl/charts/chart2.xml', (t) => t.replaceAll('lineChart', 'radarChart')); edit('xl/drawings/drawing1.xml', (t) => t.replace('</xdr:wsDr>', '<xdr:oneCellAnchor><xdr:pic/></xdr:oneCellAnchor></xdr:wsDr>'));
  const { book: b, lost } = await read(); assert.equal(b.sheets[0].charts.length, 1); assert.ok(lost.includes('Slike i oblici nisu preneseni.')); assert.ok(lost.includes('1 grafikon nije prenesen jer je vrste koje ovdje nema.'));
});

test('os ima konačan broj oznaka i kad se vrijednosti razlikuju samo u zadnjoj binarnoj znamenci', () => {
  for (const [lo, hi] of [[0.3, 0.1 + 0.2], [1, 1 + 2 ** -52], [1e13, 1e13 + 1], [7, 7]]) {
    const t = JSON.parse(run(ctx, `JSON.stringify(TablGraf.ticks(${lo},${hi},4))`));
    assert.ok(t.length >= 2 && t.length <= 20 && t[0] < lo && t.at(-1) > hi, `${lo} ${hi}: ${t}`);
  }
});
