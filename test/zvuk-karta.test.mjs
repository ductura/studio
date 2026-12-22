// P-089: veza bilješke i zvuka. Izmjene nastaju istom funkcijom Draft.delta kao u aplikaciji; očekivana vremena slijede iz opisa radnji.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Draft } from '../src/js/podaci/draft.js';

const module = { exports: {} };
vm.runInNewContext(readFileSync(new URL('../src/js/zvukkarta.js', import.meta.url), 'utf8'), { module });
const K = module.exports;
const obicno = (x) => JSON.parse(JSON.stringify(x));

// Piše niz stanja teksta: [vrijeme, html, vrsta]
function pisi(koraci) {
  const t = K.trace(); let body = '';
  for (const [at, html, kind = 'insertText'] of koraci) { t.push(Draft.delta(body, html, at, kind)); body = html; }
  assert.equal(t.html, body);
  const { text, at } = t.read();
  return Object.fromEntries(K.words(text, at).map((w) => [text.slice(w.from, w.to), w.at]));
}
// Vidljivi tekst: skuplja znakove između oznaka umjesto brisanja oznaka, pa u ishodu nema znaka <.
const vidljivo = (html) => Array.from(html.matchAll(/<[^>]*>|([^<]+)/g), (m) => m[1] ?? '').join('');
const tipkaj = (od, prije, tekst, poslije, korak = 100) => [...tekst].map((_, i) => [od + i * korak, prije + tekst.slice(0, i + 1) + poslije]);

test('riječ nosi vrijeme kad je napisana', () => {
  const w = pisi([...tipkaj(1000, '<p>', 'medijan ', '</p>'), ...tipkaj(9000, '<p>medijan ', 'mod', '</p>')]);
  assert.deepEqual(w, { medijan: 1000, mod: 9000 });
});

test('oblikovanje, naslov i novi odlomak nakon predavanja ne mijenjaju vrijeme', () => {
  const start = tipkaj(1000, '<p>', 'jedan dva tri', '</p>');
  assert.deepEqual(pisi([...start, [50000, '<p>jedan <b>dva</b> tri</p>', 'format']]), { jedan: 1000, dva: 1600, tri: 2000 });
  assert.deepEqual(pisi([...start, [50000, '<h1>jedan dva tri</h1>', 'format']]), { jedan: 1000, dva: 1600, tri: 2000 });
  assert.deepEqual(pisi([...start, [50000, '<blockquote>jedan dva tri</blockquote>', 'format']]), { jedan: 1000, dva: 1600, tri: 2000 });
  assert.deepEqual(pisi([...start, [50000, '<h1>jedan dva tri</h1>', 'format'], [51000, '<h2>jedan dva tri</h2>', 'format'], [52000, '<p><i><b>jedan dva tri</b></i></p>', 'format']]), { jedan: 1000, dva: 1600, tri: 2000 });
  const t = K.trace(); let b = '';
  for (const [at, h] of [...start, [50000, '<p>jedan </p><p>dva tri</p>'], [51000, '<p>jedan dva tri</p>'], [52000, '<ul><li>jedan dva tri</li></ul>']]) { t.push(Draft.delta(b, h, at)); b = h; }
  assert.equal(t.read().at.filter((x) => x >= 50000).length, 0);
});

test('dopisano poslije ima svoje vrijeme, a ispravak slova ne seli riječ', () => {
  const start = tipkaj(1000, '<p>', 'jedam dva', '</p>');
  assert.deepEqual(pisi([...start, [50000, '<p>jedan dva</p>'], [60000, '<p>jedan novo dva</p>']]), { jedan: 1000, novo: 60000, dva: 1600 });
});

test('poništi i ponovi vraćaju izvorno vrijeme, i kad je brisano znak po znak', () => {
  const pun = '<p>jedan dva</p>', start = tipkaj(1000, '<p>', 'jedan dva', '</p>');
  const brisanje = [3, 2, 1, 0].slice(1).map((n, i) => [30000 + i * 100, `<p>jedan ${'dva'.slice(0, n)}</p>`, 'deleteContentBackward']);
  assert.deepEqual(pisi([...start, ...brisanje, [40000, pun, 'undo']]), { jedan: 1000, dva: 1600 });
  assert.deepEqual(pisi([...start, [40000, '<p>jedan </p>', 'undo'], [41000, '<p></p>', 'undo'], [42000, '<p>jedan </p>', 'redo'], [43000, pun, 'redo']]), { jedan: 1000, dva: 1600 });
  assert.deepEqual(pisi([...start, [40000, '<p><b>jedan</b> dva</p>', 'format'], [41000, pun, 'undo']]), { jedan: 1000, dva: 1600 });
});

test('poništi do stanja kojeg u zapisu nema: vrijeme je nepoznato, ne vrijeme poništavanja', () => {
  assert.deepEqual(pisi([...tipkaj(1000, '<p>', 'jedan', '</p>'), [40000, '<p>jedan nepoznato</p>', 'undo']]), { jedan: 1000, nepoznato: null });
});

test('izrezani tekst zalijepljen drugdje zadržava vrijeme; novi zalijepljeni nosi vrijeme lijepljenja; uvoz i primjer nemaju vremena', () => {
  const start = tipkaj(1000, '<p>', 'jedan dva tri', '</p>');
  assert.deepEqual(pisi([...start, [50000, '<p>jedan tri</p>', 'deleteByCut'], [51000, '<p>jedan tri dva</p>', 'paste']]), { jedan: 1000, tri: 2000, dva: 1600 });
  assert.equal(pisi([...start, [50000, '<p>jedan dva tri izvana</p>', 'paste']]).izvana, 50000);
  for (const kind of ['import', 'example']) assert.equal(pisi([[5000, '<p>uvezeno</p>', kind]]).uvezeno, null);
});

test('znakovi &, < i > broje se kao jedan, mjesto skice se ne broji', () => {
  const t = K.trace(); t.push(Draft.delta('', '<p>a &amp; b &lt;c</p>' + Draft.figure(2) + '<p>d</p>', 7));
  assert.equal(t.read().text, 'a & b <cd'); assert.equal(t.read().at.length, 9);
});

const dio = (start, sure, end = sure, extra = {}) => ({ start, sure, end, bytes: 1, ...extra });
test('trenutak: stanka, više snimki i rubovi', () => {
  const recs = [{ id: 'a', parts: [dio(1000, 11000), dio(71000, 81000)] }, { id: 'b', parts: [dio(200000, 210000)] }];
  assert.deepEqual(obicno([1000, 6000, 75000, 200001].map((x) => K.moment(recs, x))), [{ rec: 'a', part: 0, t: 0 }, { rec: 'a', part: 0, t: 5000 }, { rec: 'a', part: 1, t: 4000 }, { rec: 'b', part: 0, t: 1 }]);
  for (const x of [999, 11001, 40000, 81001, 150000, 210001, null, NaN]) assert.equal(K.moment(recs, x), null, String(x));
});

test('trenutak: iza zadnjeg pouzdanog komada samo ako je zvuka koliko i vremena; dva odgovora nisu odgovor', () => {
  const recs = (ms) => [{ id: 'a', parts: [dio(1000, 5000, 61000, { ms })] }];
  assert.equal(K.moment(recs(undefined), 30000), null);
  assert.equal(K.moment(recs(9000), 30000), null);
  assert.deepEqual(obicno(K.moment(recs(59500), 30000)), { rec: 'a', part: 0, t: 29000 });
  assert.equal(K.moment([{ id: 'a', parts: [dio(1000, 9000), dio(5000, 12000)] }], 6000), null, 'sat vraćen unatrag');
  assert.equal(K.wall(dio(1000, 5000, 61000), 4000), 5000); assert.equal(K.wall(dio(1000, 5000, 61000), 4001), null);
});

const potez = (at, p, extra = {}) => ({ tool: 'pen', w: 4, at, sheet: 1, p, ...extra });
test('potez: vrijeme dodirnute točke, vrh ispred dna, obrisano se ne nudi', () => {
  const crta = potez(1000, [[0, 0, 0, 1], [100, 0, 10000, 1]]), preko = potez(90000, [[50, -50, 0, 1], [50, 50, 1000, 1]]);
  assert.equal(K.stroke([crta], 30, 3, 10).at, 4000);
  assert.equal(K.stroke([crta], 30, 40, 10), null);
  assert.equal(K.stroke([crta, preko], 50, 0, 10).at, 90500);
  const gumica = { tool: 'eraser', w: 20, at: 95000, p: [[30, -20, 0, 1], [30, 20, 9, 1]] };
  assert.equal(K.stroke([crta, gumica], 30, 0, 10), null);
  assert.equal(K.stroke([crta, gumica], 80, 0, 10).at, 9000);
  assert.equal(K.stroke([gumica, crta], 30, 0, 10).at, 4000, 'crta nacrtana nakon brisanja');
  assert.equal(K.stroke([{ ...crta, media: { kind: 'music' } }], 30, 0, 10), null);
});

test('bilješke redom: spajaju se uzastopne, bez onih izvan snimke', () => {
  const recs = [{ id: 'a', parts: [dio(0, 100000)] }];
  const w = [{ from: 0, to: 5, at: 1000 }, { from: 6, to: 9, at: 3000 }, { from: 10, to: 14, at: 30000 }, { from: 15, to: 19, at: null }, { from: 20, to: 24, at: 500000 }];
  const r = obicno(K.notes(w, [potez(31000, [[0, 0, 0, 1], [1, 1, 900, 1]]), potez(33000, [[0, 0, 0, 1]], { sheet: 2 })], recs));
  assert.deepEqual(r.map((n) => [n.kind, n.t, n.from, n.to, n.sheet]), [['text', 1000, 0, 9, undefined], ['text', 30000, 10, 14, undefined], ['ink', 31000, undefined, undefined, 1], ['ink', 33000, undefined, undefined, 2]].map((x) => x.map((y) => y === undefined ? undefined : y)));
});

test('nasumične izmjene: tekst prati Draft.apply, a vrijeme znaka nikad nije novije od zadnje izmjene ni prije prve', () => {
  let seed = 11; const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  const t = K.trace(); let body = '';
  for (let i = 1; i <= 800; i++) {
    const rijeci = [...vidljivo(body)]; const p = rnd(rijeci.length + 1);
    const tekst = rnd(4) ? rijeci.slice(0, p).join('') + 'abc '[rnd(4)] + rijeci.slice(p).join('') : rijeci.slice(0, p).join('') + rijeci.slice(p + 1 + rnd(3)).join('');
    const tag = ['p', 'h1', 'blockquote'][rnd(3)], next = `<${tag}>${tekst}</${tag}>`;
    const e = Draft.delta(body, next, i, ['insertText', 'format', 'undo', 'paste', 'deleteByCut'][rnd(5)]); t.push(e); body = Draft.apply(body, e);
  }
  assert.equal(t.html, body);
  const r = t.read(); assert.equal(r.text, vidljivo(body)); assert.ok(r.at.every((x) => Number.isNaN(x) || x >= 1 && x <= 800));
});

// P-088: bogati tekst. Boja, okvir i tablica dodaju oznake, a riječ zadržava vrijeme.
const tablica = (rows) => '<table><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
// Ćelija po ćelija upisana svakih 1000 ms; vraća korake i zadnje stanje.
function upisi(rows) {
  const now = rows.map((r) => r.map(() => '<br>')), koraci = [[500, tablica(now), 'format']]; let at = 0;
  rows.forEach((r, y) => r.forEach((c, x) => { at += 1000; now[y][x] = c; koraci.push([at, tablica(now)]); }));
  return koraci;
}
const celije = (koraci) => {
  const t = K.trace(); let body = '';
  for (const [at, html, kind = 'insertText'] of koraci) { t.push(Draft.delta(body, html, at, kind)); body = html; }
  assert.equal(t.html, body);
  // vrijeme prvog znaka svake neprazne ćelije
  const { at } = t.read(), out = []; let i = 0;
  for (const m of body.matchAll(/<td>(.*?)<\/td>/g)) { const n = vidljivo(m[1]).length; if (n) out.push(Number.isFinite(at[i]) ? at[i] : null); i += n; }
  return out;
};
test('boja, marker i okvir ne mijenjaju vrijeme, ni nakon izrezivanja', () => {
  const start = tipkaj(1000, '<p>', 'jedan dva tri', '</p>'), want = { jedan: 1000, dva: 1600, tri: 2000 };
  const boja = [50000, '<p>jedan <span data-ink="red"><mark data-mark="yellow">dva</mark></span> tri</p>', 'format'];
  const okvir = [51000, '<div data-box="definition">' + boja[1] + '</div>', 'format'];
  assert.deepEqual(pisi([...start, boja, okvir]), want);
  assert.deepEqual(pisi([...start, boja, okvir, [52000, boja[1], 'undo'], [53000, okvir[1], 'redo']]), want);
  assert.deepEqual(pisi([...start, boja, okvir, [52000, '<div data-box="definition"><p>jedan  tri</p></div>', 'deleteByCut'], [53000, '<div data-box="definition"><p>jedan  tri</p></div><p><span data-ink="red"><mark data-mark="yellow">dva </mark></span></p>'.replace('dva ', ' dva'), 'paste']]), want);
});
test('tablica: brisanje i dodavanje redaka i stupaca ne seli vrijeme na drugu ćeliju', () => {
  const start = upisi([['10', '11', '12'], ['20', '21', '22'], ['30', '31', '32']]);
  assert.deepEqual(celije(start), [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000]);
  const bezStupca = [60000, tablica([['10', '12'], ['20', '22'], ['30', '32']]), 'format'], bezRetka = [61000, tablica([['10', '12'], ['30', '32']]), 'format'];
  assert.deepEqual(celije([...start, bezStupca]), [1000, 3000, 4000, 6000, 7000, 9000]);
  assert.deepEqual(celije([...start, bezStupca, bezRetka]), [1000, 3000, 7000, 9000]);
  assert.deepEqual(celije([...start, bezStupca, bezRetka, [62000, bezStupca[1], 'undo'], [63000, start.at(-1)[1], 'undo']]), [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000]);
  assert.deepEqual(celije([...start, [60000, tablica([['10', '<br>', '11', '12'], ['20', '<br>', '21', '22'], ['30', '<br>', '31', '32']]), 'format']]), [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000]);
});
test('tablica: dva ista stupca ne otkrivaju koji je obrisan, pa vremena nema', () => {
  assert.deepEqual(celije([...upisi([['5', '5', '6'], ['7', '7', '8']]), [60000, tablica([['5', '6'], ['7', '8']]), 'format']]), [null, 3000, null, 6000]);
});
test('tablica: zalijepljen stupac ne mijenja vrijeme ćelija između, ni kad tablica naraste', () => {
  const start = upisi([['alfa', '<br>'], ['beta', '<br>'], ['gama', '<br>']]).filter(([, h], i, a) => !i || h !== a[i - 1][1]);
  const at = Object.fromEntries(['alfa', 'beta', 'gama'].map((w) => [w, start.find(([, h]) => h.includes(w))[0]]));
  const nakon = [90000, tablica([['alfa', 'x1'], ['beta', 'x2'], ['gama', 'x3']]), 'paste'];
  assert.deepEqual(celije([...start, nakon]), [at.alfa, 90000, at.beta, 90000, at.gama, 90000]);
  assert.deepEqual(celije([...start, nakon, [91000, start.at(-1)[1], 'undo']]), [at.alfa, at.beta, at.gama]);
  assert.deepEqual(celije([...start, [90000, tablica([['alfa', '<br>', '<br>'], ['beta', 'x1', 'y1'], ['gama', 'x2', 'y2'], ['<br>', 'x3', 'y3']]), 'paste']]), [at.alfa, at.beta, 90000, 90000, at.gama, 90000, 90000, 90000, 90000]);
  const puno = upisi([['a1', 'b1'], ['a2', 'b2']]);
  assert.deepEqual(celije([...puno, [90000, tablica([['a1', 'novo'], ['a2', 'b2']]), 'paste']]), [1000, 90000, 3000, 4000]);
});
test('tablica: izrezane ćelije zalijepljene kao nov stupac nemaju vrijeme lijepljenja', () => {
  const start = [...tipkaj(1000, '<p>', 'xx', '</p>' + tablica([['a', '<br>'], ['b', '<br>']])), [40000, '<p><br></p>' + tablica([['a', '<br>'], ['b', '<br>']]), 'deleteByCut'], [50000, '<p><br></p>' + tablica([['a', 'xx'], ['b', 'novo']]), 'paste']];
  assert.deepEqual(celije(start).slice(1), [null, 1000, 50000]);
});
test('riječ napisana preko druge ima svoje vrijeme, ispravak slova ostavlja staro, a pola-pola nema vremena', () => {
  const petak = tipkaj(1000, '<p>', 'petak', '</p>');
  assert.deepEqual(pisi([...petak, [90000, '<p>p</p>'], ...tipkaj(90100, '<p>p', 'onedjeljak', '</p>')]), { ponedjeljak: 90100 });
  assert.deepEqual(pisi([...petak, [90000, '<p>ponedjeljak</p>', 'paste']]), { ponedjeljak: 90000 });
  assert.deepEqual(pisi([...petak, [90000, '<p>pelak</p>']]), { pelak: 1000 });
  assert.deepEqual(pisi([...tipkaj(1000, '<p>', 'medjian', '</p>'), [90000, '<p>medan</p>'], [90200, '<p>median</p>']]), { median: 1000 });
  assert.deepEqual(pisi([...tipkaj(1000, '<p>', 'ne', '</p>'), [90000, '<p>na</p>']]), { na: null });
});
test('zalijepljena vrijednost koja dijeli znakove sa starom ima vrijeme lijepljenja, a ostale riječi i ćelije zadržavaju svoje', () => {
  const tab = upisi([['1200', 'alfa'], ['3400', 'beta']]), stari = celije(tab);
  assert.deepEqual(celije([...tab, [90000, tablica([['1250', 'alfa'], ['3400', 'beta']]), 'paste']]), [90000, ...stari.slice(1)], 'jedna ćelija');
  assert.deepEqual(celije([...tab, [90000, tablica([['1250', 'alfa'], ['3450', 'beta']]), 'paste']]), [90000, stari[1], 90000, stari[3]], 'više ćelija');
  const start = tipkaj(1000, '<p>', 'cijena 1200 kn', '</p>');
  assert.deepEqual(pisi([...start, [90000, '<p>cijena 1250 kn</p>', 'paste']]), { cijena: 1000, 1250: 90000, kn: 2200 });
  assert.deepEqual(pisi([...start, [90000, '<p>cijena 1250 kn</p>', 'paste'], [91000, '<p>cijena 1200 kn</p>', 'undo']]), { cijena: 1000, 1200: 1700, kn: 2200 }, 'poništeno lijepljenje vraća staro vrijeme');
  assert.deepEqual(pisi([...start, [90000, '<p>cijena 1250 kn</p>']]), { cijena: 1000, 1250: 1700, kn: 2200 }, 'ispravak znamenke tipkanjem ne seli riječ');
  assert.deepEqual(pisi([...start, [90000, '<p>cijena, novo 1200 kn</p>', 'paste']]), { 'cijena,': 1000, novo: 90000, 1200: 1700, kn: 2200 }, 'zalijepljeno iza riječi');
});
test('poništi pa ponovi lijepljenje: riječ opet ima vrijeme lijepljenja, i nakon više krugova', () => {
  for (const [prije, poslije] of [['1200', '1250'], ['120', '1250'], ['1250', '120'], ['predavanje', 'predavaonica']]) {
    const start = tipkaj(1000, '<p>', prije, ' kn</p>'), a = `<p>${prije} kn</p>`, b = `<p>${poslije} kn</p>`;
    const krug = [...start, [90000, b, 'paste'], [91000, a, 'undo'], [92000, b, 'redo'], [93000, a, 'undo'], [94000, b, 'redo'], [95000, a, 'undo']];
    for (let n = 1; n <= 6; n++) assert.equal(pisi(krug.slice(0, start.length + n))[n % 2 ? poslije : prije], n % 2 ? (poslije === '120' ? 1000 : 90000) : 1000, `${prije} → ${poslije}, ${n}`);
  }
});
