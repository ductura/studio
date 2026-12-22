// Analiza teksta: prijepis, kodovi, izmjena teksta, brojevi i slaganje. Brojeve računa test/fixtures/kodiranje/referenca.py
// (statsmodels i prebrojavanje po znakovima). Svi razgovori i imena su izmišljeni.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules(), K = exports.kodiranje, UI = exports.kodiranjeui, { Pro10 } = exports.pro10;
const REF = JSON.parse(readFileSync(new URL('./fixtures/kodiranje/referenca.json', import.meta.url), 'utf8'));
const plain = (v) => JSON.parse(JSON.stringify(v)), near = (a, b, t) => assert.ok(Math.abs(a - b) < 1e-9, `${t}: ${a} nije ${b}`);
const work = (text = 'Ana: Volim svoj posao u školi.\nIvo: Zašto ga voliš?\nAna: Zbog djece, a posao je blizu.') => {
  const s = K.blank(), d = K.addDoc(s, '', text, K.speakers(text, true)); return { s, d, code: (n, up) => K.addCode(s, n, up).id };
};
const mark = (s, d, c, q, from = 0) => { const a = d.text.indexOf(q, from); assert.ok(a >= 0, q); K.addMark(s, d.id, c, a, a + q.length); };
const shown = (s) => plain(s.marks.map((m) => K.doc(s, m.d).text.slice(m.a, m.b)));

test('prijepis: odlomci, govornici, vrijeme i riječ s dvotočkom koja nije govornik', () => {
  const t = '\ufeffIspitivačica: Kako si?\r\n\r\nLana: Dobro.\n  Radim puno.\n[00:01:20] Lana: Kažem mu: idi.\nNapomena: smijeh\n12:30 smo stali.';
  assert.deepEqual(plain(K.speakers(t)), ['Ispitivačica', 'Lana']); assert.deepEqual(plain(K.speakers(t, true)), ['Ispitivačica', 'Lana', 'Napomena'], 'ime viđeno jednom nudi se, ali nije uključeno');
  const p = plain(K.parse(t, ['Ispitivačica', 'Lana']));
  assert.equal(p.text, 'Kako si?\nDobro.\nRadim puno.\n[00:01:20] Kažem mu: idi.\nNapomena: smijeh\n12:30 smo stali.');
  assert.deepEqual(p.who, [0, 1, 1, 1, 1, 1]);
  assert.throws(() => K.parse('Lana:\n \n', ['Lana']), K.Problem);
  const { s, d } = work(); assert.equal(d.name, 'Intervju 1'); assert.ok(K.valid(s));
  assert.deepEqual(plain(K.parse(K.written(d), d.speakers.map((q) => q.n))), { text: d.text, who: plain(d.who) }, 'zapis za uređivanje vraća isti tekst');
});

test('ulomci: rubovi na riječima, preklapanje kodova i spajanje istog koda', () => {
  const { s, d, code } = work(), a = code('Posao'), b = code('Djeca');
  K.addMark(s, d.id, a, 5, 16); assert.deepEqual(shown(s), ['svoj posao'], 'praznine na rubu ne pripadaju ulomku');
  mark(s, d, b, 'posao u školi'); assert.equal(s.marks.length, 2);
  mark(s, d, a, 'posao u školi'); assert.deepEqual(plain(s.marks.filter((m) => m.c === a)).length, 1); assert.ok(shown(s).includes('svoj posao u školi'));
  s.by = 1; mark(s, d, a, 'posao'); assert.equal(s.marks.length, 3, 'drugi koder ima svoje ulomke');
  assert.throws(() => K.addMark(s, d.id, a, 5, 5), K.Problem);
  const t = d.text; assert.deepEqual(plain(K.word(t, 7)), [6, 10]);
  let q = [6, 10]; q = K.nudge(t, q, true, 1); assert.equal(t.slice(...q), 'svoj posao'); q = K.nudge(t, q, false, -1); assert.equal(t.slice(...q), 'Volim svoj posao');
  q = K.nudge(t, q, false, -1); assert.equal(t.slice(...q), 'Volim svoj posao'); q = K.nudge(t, [6, 10], true, -1); assert.equal(t.slice(...q), 'svoj', 'odabir ne može postati prazan');
});

test('izmjena teksta: kodovi ostaju na svojim riječima', () => {
  const at = (from, to, q) => {
    const s = K.blank(), d = K.addDoc(s, '', from, []), c = K.addCode(s, 'x').id; for (const v of [].concat(q)) mark(s, d, c, v);
    const p = K.parse(to, []), r = K.setText(s, d, p.text, p.who); assert.ok(K.valid(s)); return [shown(s), r.lost, r.check];
  };
  const base = 'Radim u knjižari već dvije godine.\nStanarina je velika.\nVolim svoj posao.';
  assert.deepEqual(at(base, 'Uvod.\n' + base, 'svoj posao'), [['svoj posao'], 0, 0]);
  assert.deepEqual(at(base, base.replace('Radim', 'Ja uglavnom radim').replace('Volim', 'Jako volim'), ['knjižari', 'svoj posao']), [['knjižari', 'svoj posao'], 0, 0], 'dvije izmjene odjednom');
  assert.deepEqual(at(base, base.replace('je velika', 'je jako velika'), 'Stanarina je velika'), [['Stanarina je jako velika'], 0, 1], 'umetnuto unutar ulomka');
  assert.deepEqual(at(base, base.replace('svoj posao', 'svoj novi posao danas'), 'posao'), [['posao'], 0, 0], 'umetnuto uz rub ostaje izvan ulomka');
  assert.deepEqual(at(base, base.replace('knjižari', 'knjizari'), 'knjižari'), [['knjizari'], 0, 1], 'ispravljena riječ zadržava kod');
  assert.deepEqual(at(base, base.replace('Stanarina je velika.\n', ''), ['Stanarina je velika', 'svoj posao']), [['svoj posao'], 1, 0]);
  assert.deepEqual(at(base, 'Volim svoj posao.\nRadim u knjižari već dvije godine.\nStanarina je velika.', ['knjižari već', 'Stanarina', 'svoj posao'])[0].sort(), ['Stanarina', 'knjižari već', 'svoj posao'].sort(), 'premješten odlomak');
  assert.deepEqual(at(base, base.replace('godine.\nStanarina', 'godine. Stanarina'), 'Stanarina je velika'), [['Stanarina je velika'], 0, 0], 'spojeni odlomci');
  assert.deepEqual(at('aaa bbb aaa', 'bbb aaa', 'bbb'), [['bbb'], 0, 0]);
});

test('izmjena teksta: slučajne izmjene ne pomiču riječi koje su ostale', () => {
  let seed = 11; const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let round = 0; round < 150; round++) {
    // Svaka riječ je jedinstvena, pa se zna gdje je završila.
    const w = Array.from({ length: 60 }, (_, i) => 'riječ' + i), lines = (list) => list.map((t, i) => t + (i % 9 === 8 ? '.\n' : ' ')).join('').trim();
    const s = K.blank(), d = K.addDoc(s, '', lines(w), []), c = K.addCode(s, 'x').id, want = [];
    for (let i = 0; i < 60; i += 7) { mark(s, d, c, w[i] + (w[i].length < 7 ? ' ' : '')); want.push(w[i]); }
    const next = [...w], gone = new Set();
    for (let k = 0; k < 6; k++) { const i = rnd(next.length); if (rnd(2)) gone.add(next.splice(i, 1)[0]); else next.splice(i, 0, 'novo' + round + k); }
    const p = K.parse(lines(next), []); K.setText(s, d, p.text, p.who);
    // Riječ koju je na istom mjestu zamijenila nova zadržava kod na novoj.
    assert.deepEqual(shown(s).filter((t) => !/^novo/.test(t)), want.filter((t) => !gone.has(t)), 'krug ' + round);
  }
});

test('promjene dvaju tekstova uvijek daju novi tekst', () => {
  const apply = (from, to) => { let out = '', at = 0; for (const [a, b, c, d] of K.changes(from, to)) { assert.ok(a >= at && b >= a && d >= c); out += from.slice(at, a) + to.slice(c, d); at = b; } return out + from.slice(at); };
  let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, make = () => Array.from({ length: rnd(40) + 1 }, () => ['da', 'ne', 'možda', 'tu', '.', '\n'][rnd(6)]).join(' ').replace(/ ?\n ?/g, '\n');
  for (let i = 0; i < 400; i++) { const a = make(), b = make(); assert.equal(apply(a, b), b, JSON.stringify([a, b])); }
});

test('knjiga kodova: hijerarhija, preimenovanje, spajanje, razdvajanje i uklanjanje', () => {
  const { s, d, code } = work(), a = code('Posao'), b = code('Razlozi', a), c = code('Djeca', b), e = code('Okolina');
  assert.deepEqual(plain(K.tree(s).map((q) => [q.no, q.c.name, q.depth])), [['1', 'Posao', 0], ['1.1', 'Razlozi', 1], ['1.1.1', 'Djeca', 2], ['2', 'Okolina', 0]]);
  assert.deepEqual(plain(K.parents(s, a).map((q) => q.c.name)), [], 'grana od tri razine ne može pod drugi kod'); assert.deepEqual(plain(K.parents(s, c).map((q) => q.c.name)), ['Posao', 'Razlozi', 'Okolina']);
  assert.throws(() => K.addCode(s, 'posao'), /već postoji/); assert.throws(() => K.rename(s, a, 'Djeca'), /Spoji/); K.rename(s, a, ' Rad '); assert.equal(K.code(s, a).name, 'Rad');
  mark(s, d, a, 'svoj posao'); mark(s, d, c, 'posao u školi'); mark(s, d, e, 'blizu'); s.marks[0].memo = 'prva'; s.marks[1].memo = 'druga'; K.code(s, c).def = 'O djeci.';
  assert.deepEqual(plain([K.passages(s, K.below(s, a)).length, K.passages(s, new Set([a])).length]), [2, 1]);
  const t = structuredClone(s); K.merge(t, a, c); assert.ok(K.valid(t)); assert.deepEqual(plain(K.tree(t).map((q) => q.no + ' ' + q.c.name)), ['1 Djeca', '1.1 Razlozi', '2 Okolina'], 'spajanje u vlastiti podkod');
  assert.equal(t.marks[0].memo, 'prva\ndruga'); assert.equal(shown(t)[0], 'svoj posao u školi');
  const u = structuredClone(s); K.merge(u, c, e); assert.equal(K.code(u, e).def, 'O djeci.'); assert.equal(K.mine(u).filter((m) => m.c === e).length, 2); assert.ok(K.valid(u));
  const v = structuredClone(s), n = K.addCode(v, 'Mjesto').id; K.move(v, [v.marks.findIndex((m) => m.c === e)], n); assert.equal(v.marks.filter((m) => m.c === n).length, 1); assert.throws(() => K.move(v, [], n), K.Problem);
  K.dropCode(v, b); assert.equal(K.code(v, c).up, a); assert.ok(K.valid(v));
  // Duboka grana pri spajanju ostaje u tri razine.
  const z = work(), p1 = z.code('A'), p2 = z.code('B', p1); z.code('C', p2); const q1 = z.code('D'), q2 = z.code('E', q1), q3 = z.code('F', q2); K.merge(z.s, p1, q3); assert.ok(K.valid(z.s));
});

test('matrica, preklapanje i slaganje odgovaraju neovisnom računu', () => {
  for (const r of REF.cases) {
    const s = K.blank();
    for (const d of r.docs) { const x = K.addDoc(s, '', d.text, []); x.speakers = [{ n: 'Pita', q: true }, { n: 'Govori', q: false }]; x.who = [...d.who]; x.key = K.key(x.text, x.who); }
    const ids = Array.from({ length: r.codes }, (_, i) => K.addCode(s, 'Kod ' + i).id);
    s.marks = r.marks.map(([d, c, a, b, by]) => ({ d: s.docs[d].id, c: ids[c], a, b, by })); K.join(s); assert.ok(K.valid(s));
    assert.deepEqual(plain(K.matrix(s).rows.map((q) => q.n)), r.matrix); assert.deepEqual(plain(K.together(s).n), r.pairs);
    for (const [unit, skip, name] of [[0, false, 'para'], [0, true, 'para_skip'], [1, false, 'char'], [1, true, 'char_skip']]) {
      const g = K.agree(s, unit, skip), w = r.agree[name]; assert.equal(g.units, w.units); assert.equal(g.rows.length, w.rows.length);
      g.rows.forEach((q, i) => { assert.deepEqual([q.both, q.one, q.two, q.none], w.rows[i].counts); near(q.po, w.rows[i].po, 'po'); near(q.k, w.rows[i].kappa, 'kapa'); });
      near(g.po, w.po, 'prosječno slaganje'); near(g.k, w.kappa, 'zajednička kapa');
    }
  }
});

test('kapa: udžbenički primjer i neodređen slučaj', () => {
  // 50 prijava: 20 oba da, 5 samo prvi, 10 samo drugi, 15 oba ne; po = 0,7, pe = 0,5, kapa = 0,4 (primjer iz članka „Cohen's kappa”, Wikipedia).
  const k = K.kappa(20, 5, 10, 15); near(k.po, .7, 'po'); near(k.pe, .5, 'pe'); near(k.k, .4, 'kapa');
  assert.equal(K.kappa(9, 0, 0, 0).k, null); assert.equal(K.kappa(0, 0, 0, 0).k, null); near(K.kappa(0, 5, 5, 0).k, -1, 'potpuno neslaganje');
  const { s, d, code } = work(); mark(s, d, code('A'), 'posao'); assert.equal(K.agree(s).rows.length, 0, 'bez drugog kodera nema usporedbe');
});

test('zbroj podkodova isto mjesto broji jednom', () => {
  const { s, d, code } = work(), a = code('A'), b = code('B', a), c = code('C', a); mark(s, d, b, 'posao'); mark(s, d, c, 'posao'); mark(s, d, c, 'djece');
  assert.deepEqual(plain(K.matrix(s, true).rows.map((q) => q.sum)), [2, 1, 2]); assert.deepEqual(plain(K.matrix(s, false).rows.map((q) => q.sum)), [0, 1, 2]); assert.equal(K.matrix(s, true).sum, 3);
});

test('pseudonimi: padeži, granice riječi i kodovi na istim riječima', () => {
  const t = 'Ana: Došla sam iz Splita kod Ane Anić.\nIvo: Anu znaš? Banana, anatomija i ANA.\nAna: Njezin šef Marko zna Anu.', { s, d, code } = work(t), c = code('Ana i drugi');
  mark(s, d, c, 'kod Ane'); mark(s, d, c, 'Anu znaš'); mark(s, d, c, 'šef Marko'); s.memo = 'Anina priča'; K.code(s, c).def = 'Što Ana kaže';
  assert.deepEqual(plain(K.forms(s, 'Ana')).map((q) => q[0]).sort(), ['ANA', 'Ana', 'Ane', 'Anina', 'Anić', 'Anu']);
  assert.deepEqual(plain(K.forms(s, 'Nema')), []);
  const n = K.replace(s, [['Ana', 'Višnja'], ['Ane', 'Višnje'], ['Anu', 'Višnju'], ['Anić', 'P.'], ['ANA', 'VIŠNJA'], ['Anina', 'Višnjina'], ['Marko', 'Ana']]);
  assert.ok(n >= 9); assert.ok(K.valid(s)); assert.equal(d.text, 'Došla sam iz Splita kod Višnje P..\nVišnju znaš? Banana, anatomija i VIŠNJA.\nNjezin šef Ana zna Višnju.', 'zamjene se ne ulančavaju');
  assert.deepEqual(shown(s), ['kod Višnje', 'Višnju znaš', 'šef Ana']); assert.equal(d.speakers[0].n, 'Višnja'); assert.equal(s.memo, 'Višnjina priča'); assert.equal(K.code(s, c).name, 'Višnja i drugi');
  assert.throws(() => K.replace(s, [['Višnja', ' ']]), K.Problem);
});

test('citat ispitanika izvan prijepisa prepoznaje se i izostavlja', () => {
  const { s, d, code } = work(), a = code('Volim svoj posao u'), b = code('Posao u školi'); mark(s, d, a, 'posao'); mark(s, d, b, 'posao u školi');
  assert.equal(K.hide(s, 'Npr. „volim svoj  posao u školi” kaže.'), 'Npr. „' + K.CUT + '” kaže.'); assert.equal(K.hide(s, 'Moj posao u školi'), 'Moj posao u školi');
  K.flag(s); assert.equal(K.code(s, a).quote, 1); assert.equal(K.code(s, b).quote, undefined); assert.ok(K.valid(s));
  assert.ok(!JSON.stringify(K.closed(s)).includes('Volim svoj')); assert.ok(JSON.stringify(K.closed(s)).includes('Posao u školi'));
});

test('spremljeni korak nema prijepis koji je već u ranijem, a vraća se cijel', () => {
  const s = UI.initial(), first = K.lean(s, []), t = structuredClone(s); assert.ok(first.docs.every((d) => d.text)); t.marks.pop();
  const second = K.lean(t, [first]); assert.ok(second.docs.every((d) => d.text === undefined)); assert.ok(K.valid(second)); assert.deepEqual(plain(K.whole(second, [first, second])), plain(t));
  assert.ok(JSON.stringify(second).length < JSON.stringify(first).length - 1500); assert.ok(K.valid(K.whole(second, [])), 'bez teksta i dalje valjan');
  assert.deepEqual(plain(K.closed(second)), plain(K.closed(t)), 'slika i nalaz ne trebaju prijepis');
});

test('raniji koraci za druge: samo ono što kaže i zadnji', () => {
  const { s, d, code } = work('Marko Tajni: Radim u Splitu.\nMarko Tajni: Volim more.'), c = code('Markov posao'); mark(s, d, c, 'Radim'); s.marks[0].memo = 'Marko'; d.memo = 'Markov brat'; d.name = 'Marko'; s.memo = 'Marko zvao'; K.code(s, c).def = 'Marko kaže';
  const last = structuredClone(s); K.replace(last, [['Marko', 'Osoba 1'], ['Tajni', 'X'], ['Splitu', 'gradu'], ['Markov', 'Njegov']]); last.docs[0].name = 'Intervju 1';
  const q = K.settle(s, [last]); assert.ok(K.valid(q)); assert.ok(!/Mark|Tajni|Split/.test(JSON.stringify(q))); assert.equal(q.docs[0].text, undefined); assert.equal(q.codes[0].name, 'Njegov posao'); assert.equal(K.settle(last, [last]), last);
});

test('jedan raniji korak izvezen zasebno (paket) ne vraća tekst koji je zamijenjen', () => {
  const { s, d, code } = work('Marko: Radim u luci.\nMarko: Marko sam.'), c = code('Posao'); mark(s, d, c, 'Radim');
  const first = K.lean(s, []), mid = structuredClone(s); mid.light = true; const last = structuredClone(s); K.replace(last, [['Marko', 'Osoba 1']]);
  const now = K.lean(last, [first]), all = [first, K.lean(mid, [first]), now];
  for (const q of all.slice(0, 2)) assert.ok(!/Marko|luci/.test(JSON.stringify(K.settle(K.whole(q, all), [now]))));
});

test('tuđi i oštećeni zapis se provjerava', () => {
  const good = plain(UI.initial()), bad = (f, base = good) => { const c = structuredClone(base); f(c); assert.equal(Pro10.valid('coding', c), false, String(f)); };
  assert.ok(Pro10.valid('coding', good)); for (const s of UI.example()) assert.ok(Pro10.valid('coding', plain(s)));
  for (const v of [null, 1, {}, []]) assert.equal(Pro10.valid('coding', v), false);
  bad((c) => { c.docs[0].text += 'x'; }); bad((c) => { delete c.docs[0].who; }); bad((c) => { c.docs[0].who.pop(); }); bad((c) => { c.marks[0].b = 1e6; }); bad((c) => { c.marks[0].c = 999; }); bad((c) => { c.marks[0].by = 2; });
  bad((c) => { c.codes[0].up = c.codes[1].id; }); bad((c) => { c.codes[0].up = c.codes[0].id; }); bad((c) => { c.codes[0].col = 8; }); bad((c) => { c.extra = 1; }); bad((c) => { c.next = 1; }); bad((c) => { c.docs[1].id = c.docs[0].id; });
  const shut = plain(K.closed(good)); assert.ok(Pro10.valid('coding', shut)); bad((c) => { c.docs = []; }, shut); bad((c) => { c.cells[0].pop(); }, shut); bad((c) => { c.cells[0][0] = 'x'; }, shut); bad((c) => { c.said = [1]; }, shut);
});

test('tablice za izvoz: bez izbora nema riječi, imena ni naziva prijepisa', () => {
  const s = UI.initial(); s.docs[0].name = 'Razgovor s Lanom'; s.codes[0].def = 'Lana kaže: Stanarina je poskupjela i roditelji više nisu mogli.'; s.codes[1].memo = 'tko god: Plaća je mala, ali pokrije hranu';
  const shut = JSON.stringify(plain(UI.sheets(s, false, true)).cited) + JSON.stringify(plain((({ book, matrix, pairs, agree, docs }) => ({ book, matrix, pairs, agree, docs }))(UI.sheets(s, false, true))));
  assert.ok(!/Razgovor s|poskupjela|Plaća je mala|Marin|Dora/.test(shut), shut.match(/.{30}(Razgovor s|poskupjela|Plaća|Marin|Dora).{30}/)?.[0]);
  const open = JSON.stringify(plain(UI.sheets(s, true, true).cited)); assert.ok(/poskupjela/.test(open) && /Marin/.test(open) && /Povezati s rasporedom/.test(open));
  assert.equal(UI.sheets(s, false, false).cited.rows.length, 20);
});

test('boje: bijeli broj na oznaci i crta na podlozi imaju dovoljan kontrast', () => {
  const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const c of UI.SWATCH) assert.ok(ratio('#ffffff', c) >= 4.5, c + ' ' + ratio('#ffffff', c)); for (const c of UI.LINE) assert.ok(ratio('#151618', c) >= 4.5, c);
});

test('preimenovan govornik ostaje govornik kad se tekst uredi', () => {
  for (const name of ['Ispitanik #1', 'Ana, studentica', '„Ana”', 'Ivo: brat']) {
    const { s, d } = work(), before = plain([d.text, d.who]);
    K.renameSpeaker(d, 0, name);
    const p = K.parse(K.written(d), d.speakers.map((q) => q.n));
    assert.deepEqual(plain([p.text, p.who]), before, name); assert.ok(K.valid(s), name);
  }
  const { d } = work();
  assert.throws(() => K.renameSpeaker(d, 0, d.speakers[1].n), /već postoji/);
  assert.throws(() => K.renameSpeaker(d, 0, '  '), /ime govornika/);
});

test('ulomak koji počinje i završava riječju ne uzme susjednu interpunkciju', () => {
  const { s, d, code } = work('Ana: jedan dva tri četiri'); mark(s, d, code('k'), 'dva tri');
  K.setText(s, d, 'jedan, dvaa tri, četiri', [0]);
  assert.deepEqual(shown(s), ['dvaa tri']); assert.ok(K.valid(s));
});

test('citat ostaje citat i kad njegov razgovor bude uklonjen', () => {
  const { s, d, code } = work('Ana: Nikad nisam platila kaznu za brod.'), quote = 'Nikad nisam platila kaznu', id = code(quote);
  K.code(s, id).def = 'Kaže: ' + quote + '.'; K.flag(s); const earlier = structuredClone(s);
  K.dropDoc(s, d.id); K.flag(s);
  assert.equal(K.label(K.code(s, id)), 'Kod iz riječi ispitanika', 'naziv koda ne smije u sliku');
  assert.ok(!JSON.stringify(plain(K.model(s))).includes('kaznu'));
  assert.ok(!JSON.stringify(plain(UI.sheets(s, false, true, [earlier]).book)).includes('kaznu'), 'definicija u datoteci bez podataka');
  K.rename(s, id, 'Kazna'); K.flag(s); assert.equal(K.label(K.code(s, id)), 'Kazna');
});

test('uređeni tekst prepoznaje novog govornika, a neoznačeni natpis ostaje tekst', () => {
  const t = 'Ispitivač: Kako je?\nAna: Dobro.\nNapomena: smijeh', s = K.blank(), d = K.addDoc(s, '', t, ['Ispitivač', 'Ana'], ['Ispitivač']), id = K.addCode(s, 'k').id;
  mark(s, d, id, 'Dobro');
  const same = K.edit(s, d, K.written(d));
  assert.deepEqual(plain(same.added), []); assert.deepEqual(plain(d.speakers.map((p) => p.n)), ['Ispitivač', 'Ana'], 'natpis koji je student odznačio ne postaje govornik');
  const got = K.edit(s, d, K.written(d) + '\nMarko: Ja isto.\nVoditelj: Hvala.\nMarko: Bok.\nJednom: samo jednom.');
  assert.deepEqual(plain(got.added), ['Marko', 'Voditelj']);
  assert.deepEqual(plain(d.speakers.map((p) => [p.n, p.q])), [['Ispitivač', true], ['Ana', false], ['Marko', false], ['Voditelj', true]]);
  assert.deepEqual(plain(d.who), [0, 1, 1, 2, 3, 2, 2]);
  assert.match(d.text, /Jednom: samo jednom\.$/); assert.deepEqual(shown(s), ['Dobro']); assert.ok(K.valid(s));
});

test('novi govornik koji je običan tekst s dvotočkom može se odbiti prije spremanja', () => {
  const s = K.blank(), d = K.addDoc(s, '', 'Ana: Dobro.\nPrvo: novac.', ['Ana']);
  const raw = K.written(d) + '\nAna: Imam dva razloga.\nDrugo: mir.\nDrugo: san.\nMarko: Bok.\nMarko: Hej.';
  assert.deepEqual(plain(K.newSpeakers(d, raw)), ['Drugo', 'Marko'], '„Prvo:” je već bio tekst');
  const got = K.edit(s, d, raw, new Set(['Drugo']));
  assert.deepEqual(plain(got.added), ['Marko']); assert.match(d.text, /Drugo: mir\.\nDrugo: san\./); assert.ok(K.valid(s));
});

test('granice se provjeravaju prije izmjene: ukupna duljina kroz uređivanje i bilješka kroz zamjenu imena', () => {
  const s = K.blank(), big = 'riječ '.repeat(48000).trim(); for (let i = 0; i < 4; i++) K.addDoc(s, '', big, []);
  const d = K.addDoc(s, '', 'kratko '.repeat(6000), []), before = JSON.stringify(s);
  assert.throws(() => K.edit(s, d, 'kratko '.repeat(12000)), /milijuna/); assert.equal(JSON.stringify(s), before);
  const t = K.blank(); K.addDoc(t, '', 'Ana i Iva', []); t.memo = 'Ana '.repeat(1000).trim(); const was = JSON.stringify(t);
  assert.throws(() => K.replace(t, [['Ana', 'Sudionica 1']]), /dulj/); assert.equal(JSON.stringify(t), was);
});

test('citat iz uklonjenog razgovora ostaje citat i u novom nazivu koda', () => {
  const { s, d, code } = work('Ana: Nikad nisam platila kaznu na vrijeme.\nAna: Kraj.'), a = code('Nikad nisam platila kaznu'); mark(s, d, a, 'kaznu');
  const first = K.lean(s, []); K.dropDoc(s, d.id);
  K.rename(s, a, 'Nikad nisam platila kaznu (strah)'); const b = K.addCode(s, 'Nisam platila kaznu na vrijeme'); K.flag(s, [first]);
  assert.equal(K.code(s, a).quote, 1); assert.equal(b.quote, 1);
});

test('citat se prepoznaje i uz drukčiji zapis slova i meke crtice', () => {
  const { s } = work('Ana: Čuvam đačku knjižicu još uvijek.\nAna: Kraj.');
  assert.equal(K.hide(s, 'Čuvam đačku knjižicu još uvijek'.normalize('NFD')), K.CUT); assert.equal(K.hide(s, 'Ču\u00advam đač\u00adku knji\u00adžicu još'), K.CUT);
  assert.equal(K.hide(s, 'Moj kod'.normalize('NFD')), 'Moj kod'.normalize('NFD'));
});

test('velika izmjena ne rasteže ulomke: nađu se po svojim riječima ili se prijave uklonjenima', () => {
  const n = 800, line = (i) => 'riječ' + i + ' je tu i ovdje govorim o poslu broj ' + i + ' sasvim otvoreno ' + 'i još ponešto '.repeat(8), text = Array.from({ length: n }, (_, i) => line(i)).join('\n');
  const coded = (s, d, c) => { for (let i = 0; i < 134; i++) mark(s, d, c, 'poslu broj ' + i * 5 + ' sasvim'); };
  for (const [name, change] of [['vrijeme uz svaki odlomak', (t) => t.split('\n').map((q, i) => '[00:' + (10 + i % 50) + ':00] ' + q).join('\n')],
    ['zamijenjena riječ svuda', (t) => t.replaceAll(' i ', ' te ')],
    ['vrijeme i jedan odlomak više', (t) => 'Uvod.\n' + t.split('\n').map((q, i) => '(' + i + ') ' + q).join('\n')]]) {
    const s = K.blank(), d = K.addDoc(s, '', text, []), c = K.addCode(s, 'Posao').id; coded(s, d, c);
    const x = K.edit(s, d, change(d.text));
    assert.ok(s.marks.every((m) => /^poslu broj \d+ sasvim$/.test(d.text.slice(m.a, m.b))), name); assert.equal(s.marks.length + x.lost, 134, name); assert.equal(x.lost, 0, name);
  }
  const s = K.blank(), d = K.addDoc(s, '', text, []), c = K.addCode(s, 'Posao').id; coded(s, d, c);
  const x = K.edit(s, d, Array.from({ length: n }, (_, i) => 'sasvim drugi sadržaj ' + i * 7).join('\n'));
  assert.equal(s.marks.length, 0); assert.equal(x.lost, 134); assert.deepEqual(plain(x.gone), [['Posao', 134]]);
});

test('proširenje preko susjednog ulomka čuva obje bilješke', () => {
  const { s, d, code } = work(), a = code('Posao'); mark(s, d, a, 'Volim'); mark(s, d, a, 'posao'); s.marks[0].memo = 'prva'; s.marks[1].memo = 'druga';
  K.resize(s, s.marks[0], 0, d.text.indexOf('posao') + 5);
  assert.deepEqual(shown(s), ['Volim svoj posao']); assert.equal(s.marks[0].memo, 'prva\ndruga');
});

test('dva govornika ne mogu dobiti isti pseudonim', () => {
  const { s } = work(), was = JSON.stringify(s);
  assert.throws(() => K.replace(s, [['Ana', 'Sudionik'], ['Ivo', 'Sudionik']]), /govornika/); assert.equal(JSON.stringify(s), was);
});

test('obične riječi s dvotočkom i jedno usamljeno slovo nisu unaprijed govornici', () => {
  const t = 'Prvo: ovo.\nCitat: ono.\nNapomena: tri.\nPrvo: a.\nCitat: b.\nNapomena: c.\nI: d.\nO: e.\nP: f.';
  assert.deepEqual(plain(K.speakers(t)), []); assert.equal(K.speakers(t, true).length, 6);
  assert.deepEqual(plain(K.speakers('I: a\nO: b\nI: c\nO: d')), ['I', 'O']); assert.deepEqual(plain(K.speakers('Ispitivač: a\nS1: b')), ['Ispitivač', 'S1']);
});

test('zapis s ispremiješanim ili preklopljenim ulomcima istog koda se odbija', () => {
  const { s, d, code } = work(), a = code('Posao'); mark(s, d, a, 'Volim'); mark(s, d, a, 'posao'); assert.ok(K.valid(s));
  const t = structuredClone(s); t.marks.reverse(); assert.ok(!K.valid(t));
  const u = structuredClone(s); u.marks[0].b = u.marks[1].a + 2; assert.ok(!K.valid(u));
});

test('raniji koraci dvaju listova ne miješaju nazive', () => {
  const one = work('Ana: Prvi razgovor o školi.\nAna: Kraj.'), two = work('Iva: Drugi razgovor o poslu.\nIva: Kraj.');
  one.code('Škola'); two.code('Posao');
  const early = structuredClone(one.s); one.s.codes[0].name = 'Nastava'; K.addCode(one.s, 'Novo');
  const out = K.settle(K.lean(early, []), [one.s, two.s]);
  assert.equal(out.codes[0].name, 'Nastava'); assert.equal(out.docs[0].name, one.s.docs[0].name);
  const other = structuredClone(two.s); other.codes[0].name = 'Radno mjesto';
  assert.equal(K.settle(K.lean(structuredClone(two.s), []), [one.s, other]).codes[0].name, 'Radno mjesto');
});

test('opis slike za čitač zaslona ima naslov, zaglavlje i retke', () => {
  const s = UI.initial(), d = Pro10.get('coding').describe(s), m = K.model(s);
  assert.ok(d.title.startsWith(m.title)); assert.deepEqual(plain(d.head), ['Kod', ...plain(m.cols)]); assert.equal(d.rows.length, m.rows.length);
  assert.ok(d.rows.every((r) => r.length === d.head.length && r.every((v) => typeof v === 'string')));
});

test('tipkovnica bira riječ po riječ u odlomku, a Shift širi odabir', () => {
  const t = 'Uvod.\nVolim svoj posao u školi.', a = 6, b = t.length, pick = (sel, step, more) => plain(K.pick(t, a, b, sel, step, more)), said = (q) => t.slice(q.a, q.b);
  let q = pick(null, 1); assert.equal(said(q), 'Volim'); q = pick(q, 1); assert.equal(said(q), 'svoj'); q = pick(q, 1, true); assert.equal(said(q), 'svoj posao');
  q = pick(q, -1, true); assert.equal(said(q), 'svoj'); q = pick(q, -1); assert.equal(said(q), 'Volim'); assert.equal(said(pick(q, -1)), 'Volim');
  assert.equal(said(pick(null, -1)), 'školi'); assert.equal(said(pick({ a: 0, b: 4 }, 1)), 'Volim', 'odabir iz drugog odlomka ne prenosi se');
});

test('granica povijesti najavljuje se davno prije nego što se dosegne', () => {
  assert.equal(K.space(5e6, 3000), ''); assert.equal(K.space(0, 50000), '');
  const half = K.space(21.5e6, 30000); assert.match(half, /21,5 od 42 MB/); assert.match(half, /najviše oko 680 izmjena/);
  assert.match(K.space(2e6, 270000), /oko 140 izmjena/, 'veliki rad upozorava i kad je još malo zauzeto');
  assert.match(K.space(41.9e6, 250000), /oko 0 izmjena/);
});

test('uz uključene podatke citat iz uklonjenog razgovora ne izlazi ni u nazivu, definiciji ni bilješkama', () => {
  const { s, d } = work('Ana: Nikad nisam platila kaznu na vrijeme.\nAna: Kraj.'), e = K.addDoc(s, 'Drugi', 'Iva: Posao mi je blizu kuće.', ['Iva']);
  const c = K.addCode(s, 'Nikad nisam platila kaznu'); c.def = 'Kaže: nikad nisam platila kaznu na vrijeme. I: posao mi je blizu.'; c.memo = s.memo = 'nikad nisam platila kaznu';
  mark(s, e, c.id, 'blizu'); e.memo = 'Usporedi: nikad nisam platila kaznu'; const first = K.lean(s, []); K.dropDoc(s, d.id); K.flag(s, [first]);
  const out = K.share(K.lean(s, [first]), [first], [s]);
  assert.doesNotMatch(JSON.stringify(out), /platila/); assert.match(out.codes[0].def, /posao mi je blizu/, 'riječi iz razgovora koji je ostao ostaju'); assert.ok(K.valid(out)); assert.equal(out.codes[0].quote, 1);
  assert.equal(K.gone([first], [s])('posao mi je blizu kuće'), 'posao mi je blizu kuće'); assert.equal(K.gone([first], [s])(c.name), K.CUT);
});

test('spajanje kodova se odbija umjesto da skrati definiciju ili bilješku', () => {
  const { s, d, code } = work(), a = code('Prvi'), b = code('Drugi'); K.code(s, a).def = 'x'.repeat(900); K.code(s, b).def = 'y'.repeat(900);
  const was = JSON.stringify(s); assert.throws(() => K.merge(s, a, b), /1500/); assert.equal(JSON.stringify(s), was);
  K.code(s, a).def = ''; mark(s, d, a, 'Volim'); mark(s, d, b, 'Volim svoj'); s.marks[0].memo = 'x'.repeat(2500); s.marks[1].memo = 'y'.repeat(2500);
  const then = JSON.stringify(s); assert.throws(() => K.merge(s, a, b), /4000/); assert.equal(JSON.stringify(s), then);
  assert.throws(() => K.move(s, [0], s.marks[1].c), /4000/); assert.equal(JSON.stringify(s), then);
});

test('preostale izmjene: množina i „najviše”', () => {
  const at = (left) => K.space(42e6 - left * 1000, 1000);
  assert.match(at(4), /stane još najviše oko 4 izmjene\./); assert.match(at(1), /oko 1 izmjena\./); assert.match(at(12), /oko 12 izmjena\./); assert.match(at(0), /oko 0 izmjena\./);
});

test('uređivanje i zamjena imena koji bi prerezali bilješke spojenih ulomaka odbijaju se prije ikakve izmjene', () => {
  const s = K.blank(), d = K.addDoc(s, 'Prvi', 'Ana: Jučer je Ana Marić došla.', ['Ana']), c = K.addCode(s, 'Kod').id;
  for (const [w, note] of [['Ana Marić', 'x'], ['Marić', 'y']]) { const i = d.text.indexOf(w); K.addMark(s, d.id, c, i, i + (w === 'Marić' ? w.length : 3)); s.marks.find((m) => d.text.slice(m.a, m.b) === (w === 'Marić' ? w : 'Ana')).memo = note.repeat(2500); }
  assert.equal(s.marks.length, 2);
  const before = JSON.stringify(s);
  assert.throws(() => K.replace(s, [['Ana Marić', 'Osoba 1']]), /dulje od 4000/); assert.equal(JSON.stringify(s), before);
  assert.throws(() => K.edit(s, s.docs[0], 'Ana: Jučer je netko došla.\nPetra: Da.\nPetra: Ne.'), /dulje od 4000/); assert.equal(JSON.stringify(s), before);
});
