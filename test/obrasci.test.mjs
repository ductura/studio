// Studio Stručni obrasci (P-092): stanje, veze, provjera potpunosti, izračuni i dokumenti, bez preglednika.
// Dodir, ispis i bilješku provjerava test/e2e/obrasci.mjs. Svi ljudi i slučajevi su izmišljeni.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
const O = X.obrasci, T = X.obrascipredlosci, I = X.obrasciizlaz, UI = X.obrasciui, pro = X.pro10.Pro10;
// Čitač nesažete arhive: dovoljno je pročitati lokalna zaglavlja redom.
function unzip(bytes) {
  const b = Buffer.from(bytes), out = new Map();
  for (let i = 0; b.readUInt32LE(i) === 0x04034b50;) { const n = b.readUInt32LE(i + 18), l = b.readUInt16LE(i + 26), at = i + 30 + l + b.readUInt16LE(i + 28); out.set(b.toString('utf8', i + 30, i + 30 + l), b.subarray(at, at + n)); i = at + n; }
  return out;
}
const plain = (v) => JSON.parse(JSON.stringify(v));
const IDS = ['law', 'care', 'lesson', 'support'];
const example = (id) => O.templates.get(id).example();
const texts = (s) => plain(O.missing(s)).map((m) => [m.id ? O.code(s, m.part, m.id) : m.part, m.text]);
const docs = (s) => O.get(s).docs.map((d) => [d, I.blocks(s, d)]);

test('četiri predloška: prazan obrazac i primjer su valjani i ostaju valjani nakon zapisa', () => {
  assert.deepEqual([...O.templates.keys()], IDS);
  assert.equal(pro.valid('forms', plain(O.initial())), true);
  for (const id of IDS) {
    assert.equal(pro.valid('forms', plain(O.initial(id))), true, id);
    const s = plain(example(id));
    assert.equal(pro.valid('forms', s), true, id);
    assert.equal(s.demo, true, id + ': primjer je označen kao izmišljen');
    assert.ok(!/[–—]/.test(JSON.stringify(s)), id);
  }
  for (const s of pro.get('forms').example()) assert.equal(pro.valid('forms', plain(s)), true);
});

test('oštećeno stanje se odbija', () => {
  const bad = (fn) => { const s = plain(example('law')); fn(s); return pro.valid('forms', s); };
  assert.equal(bad(() => {}), true);
  for (const fn of [
    (s) => { s.t = 'x'; }, (s) => { s.t = ''; }, (s) => { s.extra = 1; }, (s) => { s.light = 1; }, (s) => { delete s.demo; }, (s) => { s.next = 1; },
    (s) => { s.head.nepoznato = 'a'; }, (s) => { s.head.title = ''; }, (s) => { s.head.title = 'a\nb'; }, (s) => { s.head.title = 'a'.repeat(O.LIMITS.line + 1); }, (s) => { s.head.date = '2026-02-30'; }, (s) => { s.head.title = 'a\u0001b'; },
    (s) => { s.rows.task = []; }, (s) => { s.rows.facts[0].f.status = 'x'; }, (s) => { s.rows.facts[1].id = s.rows.facts[0].id; }, (s) => { s.rows.facts.shift(); },
    (s) => { s.rows.apps[0].l.norms = s.rows.norms.map((r) => r.id); }, (s) => { s.rows.apps[0].l.facts = []; }, (s) => { s.rows.apps[0].l.concl = [1]; }, (s) => { s.rows.facts[0].l = null; },
    (s) => { s.rows.facts = Array.from({ length: 41 }, (_, i) => ({ id: i + 100, f: {}, l: {} })); s.next = 999; },
  ]) assert.equal(bad(fn), false, String(fn));
  for (const v of [null, 1, {}, []]) assert.equal(pro.valid('forms', v), false);
});

test('upis se pročisti, a nevaljan broj ili datum ostaje prazan', () => {
  const o = {}, put = (kind, v) => O.put(o, { k: 'x', kind, opts: [['a', 'A']] }, v);
  assert.equal(put('line', 'jedan\r\ndva\u0001'), 'jedan dva ');
  assert.equal(put('text', ' \n '), ''); assert.equal('x' in o, false);
  assert.equal(put('num', '045'), '45'); delete o.x; assert.equal(put('num', 'abc'), '');
  assert.equal(put('date', '2026-02-30'), ''); assert.equal(put('date', '2028-02-29'), '2028-02-29');
  delete o.x; assert.equal(put('pick', 'b'), '');
});

test('ništa upisano ne nestaje šutke: predug tekst i nevaljan broj se odbijaju, a staro ostaje', () => {
  const line = { k: 'x', kind: 'line' }, text = { k: 't', kind: 'text' }, num = { k: 'n', kind: 'num' }, o = {};
  assert.ok(O.LIMITS.text >= 20000, 'anamneza od nekoliko kartica stane');
  O.put(o, text, 'a'.repeat(7204)); assert.equal(o.t.length, 7204);
  O.put(o, text, 'b'.repeat(O.LIMITS.text + 5)); assert.equal(o.t, 'a'.repeat(7204));
  O.put(o, line, 'kratko'); O.put(o, line, 'c'.repeat(O.LIMITS.line + 1)); assert.equal(o.x, 'kratko');
  assert.match(O.refused(text, 'b'.repeat(O.LIMITS.text + 5)), /5 znakova/);
  assert.match(O.refused(line, 'c'.repeat(O.LIMITS.line + 1)), /1 znak\b/);
  O.put(o, num, '45');
  for (const v of ['7,5', '1h30', '10-15', '45 min', 'abc', '1000', '-5']) { O.put(o, num, v); assert.equal(o.n, '45', v); assert.ok(O.refused(num, v).includes(v), v); }
  O.put(o, num, ' 045 '); assert.equal(o.n, '45');
  for (const [f, v] of [[num, '90'], [text, 'x'], [num, ''], [line, '  ']]) assert.equal(O.refused(f, v), '');
});

test('granica cijelog obrasca: upis preko nje se odbija s porukom o veličini i obrazac ostaje valjan', () => {
  const s = O.initial('law'), f = O.part(O.get(s), 'facts').fields[0]; let r, kept = 0;
  for (;;) { r = O.add(s, 'facts'); if (!r || !O.put(r.f, f, 'a'.repeat(O.LIMITS.text), s)) break; kept++; }
  assert.ok(kept >= 10); assert.equal(O.valid(plain(s)), true);
  assert.match(O.refused(f, 'a'.repeat(O.LIMITS.text), r?.f || {}, s), /Obrazac.*najveću veličinu.*nije (dodano|prihvaćeno)/);
  while (O.add(s, 'questions')); assert.equal(O.valid(plain(s)), true);
});

test('uvezeni brojač na rubu sigurnih brojeva se odbija', () => {
  const s = plain(O.initial('law')); s.next = Number.MAX_SAFE_INTEGER;
  assert.equal(O.valid(s), false);
});

// Svako polje dobije vlastitu vrijednost, pa se traži u dokumentima; za izbor i broj se gleda mijenja li dokument.
const printed = (s) => O.get(s).docs.map((d) => I.plain(I.blocks(s, d))).join('\n');
function filledForm(t, links) {
  const s = O.initial(t.id), cells = []; let n = 0;
  const fill = (o, part, f) => {
    n++;
    o[f.k] = f.kind === 'date' ? `${2030 + n}-03-07` : f.kind === 'num' ? String(100 + n) : f.kind === 'pick' ? f.opts[n % f.opts.length][0] : `Zz${n}q`;
    cells.push({ o, k: f.k, kind: f.kind, name: part.id + '.' + f.k });
  };
  for (const p of t.parts) {
    if (!p.code) for (const f of p.fields) fill(s.head, p, f);
    else for (let i = 0; i < 2; i++) { const r = O.add(s, p.id); for (const f of p.fields) fill(r.f, p, f); }
  }
  // none: ništa nije povezano; all: svaki prvi s prvim, drugi s drugim; inače samo veze iz jednog dijela.
  for (const p of t.parts) for (const l of p.links || []) if (links === 'all' || links === p.id + '>' + l.to) s.rows[p.id].forEach((r, i) => { r.l[l.to] = [s.rows[l.to][i].id]; });
  return { s, cells };
}
test('svako ispunjeno polje svakog predloška ispisuje se u dokumentu, povezano ili ne', () => {
  for (const t of O.templates.values()) {
    for (const links of ['none', 'all', ...t.parts.flatMap((p) => (p.links || []).map((l) => p.id + '>' + l.to))]) {
      const { s, cells } = filledForm(t, links);
      assert.equal(pro.valid('forms', plain(s)), true, t.id + ' ' + links);
      const all = printed(s), lost = cells.filter((c) => {
        // Minute se u tablici zbrajaju (od do), pa se i za broj gleda mijenja li dokument.
        if (c.kind === 'pick' || c.kind === 'num') { const v = c.o[c.k]; delete c.o[c.k]; const changed = printed(s) !== all; c.o[c.k] = v; return !changed; }
        return !all.includes(c.kind === 'date' ? O.date(c.o[c.k]) : c.o[c.k]);
      });
      assert.deepEqual([...new Set(lost.map((c) => c.name))], [], t.id + ' ' + links);
    }
  }
});

test('nacrti tužbe i odgovora imaju neobavezne retke za OIB i troškove; primjer ne navodi članke', () => {
  const s = example('law'), [, suit, reply] = O.get(s).docs, out = (d) => I.plain(I.blocks(s, d));
  assert.match(out(suit), /OIB: 00000000000/); assert.match(out(suit), /Troškovi postupka/i); assert.match(out(suit), /izmišljen/);
  // ISO 7064, MOD 11,10: OIB iz primjera ne smije proći provjeru.
  const oib = (v) => { let p = 10; for (const d of v.slice(0, 10)) p = ((((+d + p) % 10) || 10) * 2) % 11; return (11 - p) % 10 === +v[10]; };
  const used = s.rows.parties.map((r) => r.f.oib).filter(Boolean); assert.ok(used.length);
  for (const v of used) assert.equal(oib(v.match(/\d{11}/)[0]), false, v);
  const bare = example('law'); for (const r of bare.rows.parties) delete r.f.oib; delete bare.head.cost;
  for (const d of [suit, reply]) assert.doesNotMatch(I.plain(I.blocks(bare, d)), /OIB|Troškovi/i);
  assert.ok(!O.missing(bare).some((m) => /OIB|troš/i.test(m.text)));
});

test('prijedlog studija uz tekst zadatka: pravo ne hvata pravac, pravokutnik, pravilo ni pravopis', () => {
  const code = readFileSync(new URL('../src/js/hub.js', import.meta.url), 'utf8');
  const rx = new RegExp(/forms:\/(.+?)\/,tech:/.exec(code)[1]);
  const fold = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  for (const t of ['pravac', 'pravci i kutovi', 'pravokutnik', 'pravilo lijeve ruke', 'pravopis', 'pravilan mnogokut', 'nacrtaj pravokutni trokut', 'uspravno', 'pravi kut']) assert.equal(rx.test(fold(t)), false, t);
  for (const t of ['pravo', 'iz građanskog prava', 'na Pravnom fakultetu', 'pravni fakultet', 'pravosuđe', 'nacrt tužbe', 'sestrinstvo', 'plan zdravstvene njege', 'priprema za sat', 'socijalni rad']) assert.equal(rx.test(fold(t)), true, t);
});

test('uklanjanje stavke briše i veze na nju; jednostruka veza se zamjenjuje; oznake prate redoslijed', () => {
  const s = example('law'), [a, b] = s.rows.facts, n = s.rows.norms[1];
  O.link(s, 'apps', s.rows.apps[0].id, 'norms', n.id, true);
  assert.deepEqual(plain(s.rows.apps[0].l.norms), [n.id]);
  assert.equal(O.code(s, 'facts', b.id), 'Č2'); O.move(s, 'facts', b.id, -1); assert.equal(O.code(s, 'facts', b.id), 'Č1');
  assert.equal(O.move(s, 'facts', b.id, -1), false);
  O.remove(s, 'facts', a.id);
  assert.ok(!JSON.stringify(s.rows.apps).includes('"facts":[' + a.id)); assert.equal(O.valid(plain(s)), true);
  for (const id of s.rows.facts.map((r) => r.id)) O.remove(s, 'facts', id);
  assert.equal(O.valid(plain(s)), true);
  for (let i = 0; i < O.LIMITS.rows; i++) assert.ok(O.add(s, 'facts'));
  assert.equal(O.add(s, 'facts'), null); assert.equal(O.valid(plain(s)), true);
});

test('pravo: provjera nalazi baš ono što u primjeru nedostaje, a zaključak pokazuje svoje činjenice', () => {
  const s = example('law');
  assert.deepEqual(texts(s), [
    ['Č5', 'Sporna činjenica nema dokaz.'], ['Č5', 'Ne koristi se ni u jednoj primjeni.'], ['PR3', 'Nema činjenice koja je potkrepljuje.'],
    ['reply', 'Nije upisan broj predmeta.'], ['reply', 'Nema pravnih navoda tuženika.'], ['Z2', 'Primjene na koje se oslanja nemaju nijednu činjenicu.']]);
  const t = O.get(s).trace(s);
  assert.deepEqual(plain(t.rows), [['Z1', 'Č1, Č2, Č3 (sporna), Č4', 'PR1, PR2', 'N1', 'P1'], ['Z2', 'nema', 'PR3', 'N2', 'P2']]);
  assert.match(t.note, /Č5/);
  // Povezivanje uklanja oba nalaza o Z2 i PR3.
  O.link(s, 'apps', s.rows.apps[2].id, 'facts', s.rows.facts[4].id, true);
  assert.deepEqual(texts(s).map((q) => q[0]), ['Č5', 'reply', 'reply']);
});

test('pravo: tužba i odgovor traže se tek kad su započeti', () => {
  const s = O.initial('law'), parts = () => new Set(O.missing(s).map((m) => m.part));
  for (const p of ['court', 'claims', 'suit', 'reply']) assert.equal(parts().has(p), false, p);
  s.head.stand = 'Osporava.'; assert.ok(parts().has('reply') && parts().has('court')); assert.equal(parts().has('suit'), false);
  const r = O.add(s, 'claims'); assert.ok(parts().has('suit')); assert.deepEqual(texts(s).filter((q) => q[0] === 'TZ1'), [['TZ1', 'Stavka je prazna.']]);
  O.remove(s, 'claims', r.id); assert.equal(parts().has('suit'), false);
});

test('tužba reda činjenice po datumu, a odgovor dijeli sporno od nespornoga', () => {
  const s = example('law'), [, suit] = docs(s)[1], [, reply] = docs(s)[2], at = (list, t) => list.findIndex((b) => (b.t || '').includes(t));
  assert.ok(at(suit, '1. Dana 2. 3. 2026.') > 0 && at(suit, '1. Dana 2. 3. 2026.') < at(suit, '2. Dana 10. 3. 2026.') && at(suit, '3. Dana 12. 3. 2026.') < at(suit, '4. Kvar'));
  const yes = at(reply, 'ne osporava'), no = at(reply, 'koje tuženik osporava');
  assert.ok(yes < at(reply, 'pisanom porukom') && at(reply, 'pisanom porukom') < no && no < at(reply, 'Kvar matične'));
  for (const list of [suit, reply]) assert.match(list.at(-1).t, /nije pravni savjet/);
  // Predložak sam ne navodi nijedan članak zakona.
  for (const t of O.templates.values()) assert.ok(!/\bčl(an(ak|ka|ku))?\.? ?\d/i.test(JSON.stringify([t, t.example()])), t.id);
});

test('njega: svaka dijagnoza vodi do podataka, ciljeva, postupaka i vrednovanja', () => {
  const s = example('care');
  assert.deepEqual(texts(s), [['PP4', 'Nije povezan ni s jednom dijagnozom.'], ['D3', 'Nema cilja.'], ['C2', 'Nije vrednovan.']]);
  assert.deepEqual(plain(O.get(s).trace(s).rows), [['D1', 'PP1', 'C1', 'I1, I2', 'V1'], ['D2', 'PP1, PP2', 'C2', 'I2, I3', 'nema'], ['D3', 'PP2, PP3', 'nema', 'I4', 'nema']]);
  // Postupak bez dijagnoze ne nestaje iz dokumenta.
  s.rows.acts[3].l = {}; assert.ok(I.plain(docs(s)[0][1]).includes('Bez veze s dijagnozom\n• I4. Pregledati kožu'));
  for (const [n, t] of [['1', '1 godina'], ['22', '22 godine'], ['78', '78 godina'], ['12', '12 godina']]) { s.head.age = n; assert.ok(I.plain(docs(s)[0][1]).includes('Dob: ' + t + '\n'), t); }
});

test('priprema za sat: zbroj, razlika, dijelovi i minute po aktivnosti', () => {
  const s = example('lesson'), q = plain(T.schedule(s));
  assert.deepEqual([q.total, q.plan, q.left], [42, 45, 3]);
  assert.deepEqual(q.phases, [['Uvodni dio', 7], ['Središnji dio', 30], ['Završni dio', 5]]);
  assert.deepEqual(q.list.map((r) => [r.from, r.to]), [[0, 7], [7, 22], [22, 37], [37, 42]]);
  assert.match(T.timing(s), /3 min nije raspoređeno/);
  s.rows.acts[3].f.min = '8'; assert.match(T.timing(s), /koliko traje i sat/); assert.ok(!texts(s).some((r) => r[0] === 'acts'));
  s.rows.acts[3].f.min = '10'; assert.match(T.timing(s), /2 min je previše/);
  delete s.head.minutes; assert.equal(T.schedule(s).left, null); assert.equal(T.timing(s), 'Zbroj aktivnosti je 47 min.');
  assert.deepEqual(plain(O.get(s).trace(s).rows), [['I1', 'A2, A3', '30 min', 'V2'], ['I2', 'A1, A4', '17 min', 'V1'], ['I3', 'nema', '0 min', 'nema']]);
});

test('plan intervencije: snaga ne traži cilj, a kasni rok koraka se navodi', () => {
  const s = example('support');
  assert.deepEqual(texts(s), [['P4', 'Nije povezan ni s jednim ciljem.'], ['C2', 'Nema nijednog pokazatelja.'], ['K3', 'Rok koraka je poslije roka cilja C2 (15. 6. 2026.).']]);
  s.rows.goals[0].l.finds = [s.rows.finds[0].id]; assert.ok(!texts(s).some((q) => q[0] === 'P3'), 'snaga');
  s.rows.steps[2].f.due = '2026-06-15'; assert.ok(!texts(s).some((q) => q[0] === 'K3'));
});

test('dokumenti: prazna mjesta su označena, primjer nosi napomenu, a oblici imaju isti tekst', () => {
  for (const id of IDS) for (const s of [example(id), O.initial(id)]) for (const [d, list] of docs(s)) {
    const all = I.plain(list); assert.ok(!/[\u0001\u0002]|undefined|null|NaN/.test(all), id + d.id); assert.ok(!/[–—]/.test(all));
    assert.equal(all.includes('Izmišljeni primjer'), s.demo); assert.equal(list.findIndex((b) => b.k === 'h' && b.n === 1) >= 0, true);
    assert.equal(I.gaps(list), (JSON.stringify(list).match(/\\u0001/g) || []).length);
    for (const b of list) if (b.k === 'table') { assert.equal(b.w.length, b.head ? b.head.length : 2); for (const r of b.rows) assert.equal(r.length, b.w.length, id + d.id); }
    for (const q of I.paragraphs(list)) assert.ok(/^(h1|h2|h3|p|li|blockquote)$/.test(q.style) && q.text.trim());
  }
  // Prazan obrazac nema napomenu o izmišljenim osobama samo kod pripreme za sat.
  assert.deepEqual(IDS.map((id) => O.initial(id).demo), [true, true, false, true]);
});

test('Word: ispravan ZIP, zaglavlja tablica, stilovi naslova i zaštićen tekst', async () => {
  const s = example('law'); s.rows.facts[0].f.text = 'A < B & "C" ]]> \ud83d\ude00 \ud800 kraj';
  const zip = unzip(await I.word(I.blocks(s, O.get(s).docs[0])).arrayBuffer()), read = (n) => new TextDecoder().decode(zip.get(n));
  assert.deepEqual([...zip.keys()].sort(), ['[Content_Types].xml', '_rels/.rels', 'word/_rels/document.xml.rels', 'word/document.xml', 'word/footer1.xml', 'word/numbering.xml', 'word/styles.xml']);
  const x = read('word/document.xml');
  assert.ok(x.includes('A &lt; B &amp; "C" ]]&gt; \ud83d\ude00  kraj')); assert.equal((x.match(/<w:tbl>/g) || []).length, 8); assert.equal((x.match(/<w:tblHeader\/>/g) || []).length, 4);
  // Otvorene i zatvorene oznake se podudaraju.
  const stack = []; for (const m of x.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) { if (m[3]) continue; if (m[1]) assert.equal(stack.pop(), m[2]); else stack.push(m[2]); } assert.deepEqual(stack, []);
  const styles = read('word/styles.xml'); for (const m of x.matchAll(/w:(?:pStyle|tblStyle) w:val="(\w+)"/g)) assert.ok(styles.includes('w:styleId="' + m[1] + '"'), m[1]);
  assert.ok(x.includes('<w:highlight w:val="yellow"/>'));
});

test('paket za Ducturu dobiva samo započete dokumente, a slika opis kao tablicu', () => {
  assert.deepEqual(plain(UI.texts(O.initial())), []); assert.deepEqual(plain(UI.texts(O.initial('law'))), []);
  const s = example('law'); assert.deepEqual(plain(UI.texts(s)).map((t) => t.title), ['Studija slučaja', 'Nacrt tužbe', 'Nacrt odgovora na tužbu']);
  for (const k of ['stand', 'ask']) delete s.head[k]; assert.equal(UI.texts(s).length, 2);
  for (const id of IDS) { const d = UI.describe(example(id)); assert.ok(d.rows.length && d.rows.every((r) => r.length === d.head.length)); }
  assert.ok(UI.describe(O.initial()).title.includes('priprema za sat'));
});

test('slika veza: stavke stanu na list i na telefonu, a lanac ide samo naprijed i natrag', () => {
  for (const id of IDS) for (const font of [13, 24]) {
    const s = example(id), big = example(id); for (const p of O.get(big).parts) if (p.code) while (O.add(big, p.id));
    for (const q of [s, big]) for (const b of UI.layout(q, font).boxes) assert.ok(b.x >= 0 && b.x + b.w <= 600.01 && b.y >= 0 && b.y + b.h <= 360.01 && b.h >= font, id + font);
  }
  const s = example('law'), z = s.rows.concl[1], on = [...UI.chain(s, z.id)].map((id) => { const p = Object.keys(s.rows).find((k) => s.rows[k].some((r) => r.id === id)); return O.code(s, p, id); }).sort();
  assert.deepEqual(on, ['N2', 'P2', 'PR3', 'TZ1', 'Z2']);
});

test('prije slanja drugome student saznaje da ide sav sadržaj obrasca, i kad je na platnu ili u starijem koraku', () => {
  const s = plain(example('care')), blank = plain(O.initial());
  assert.match(plain(pro.notices({ strokes: [{ media: { kind: 'pro10', mode: 'forms', state: s } }] }))[0], /ranijih koraka/);
  const media = (state) => ({ kind: 'pro10', mode: 'forms', state });
  assert.deepEqual(plain(pro.notices({ strokes: [{ media: media(blank) }] })), []);
  for (const work of [{ strokes: [{ media: media(s) }, { media: media(blank) }] }, { board: [{ item: { pro: { mode: 'forms', state: s } } }] }]) {
    const said = plain(pro.notices(work));
    assert.equal(said.length, 1);
    assert.match(said[0], /sve što je upisano.*izmišljeni ili anonimizirani/);
  }
  assert.deepEqual(plain(pro.notices({ strokes: [{ media: { kind: 'pro10', mode: 'stats', state: {} } }] })), []);
});

test('nemoguć datum dobiva poruku, a ne nestaje bez riječi', () => {
  const day = O.templates.get('law').parts.flatMap((p) => p.fields).find((f) => f.kind === 'date'), o = { [day.k]: '2026-05-04' };
  for (const v of ['12026-05-04', '2026-02-30']) assert.match(O.refused(day, v, o), /datum/, v);
  assert.equal(O.put(o, day, '12026-05-04'), '2026-05-04');
  assert.equal(O.refused(day, '2028-02-29', o), '');
  assert.equal(O.refused(day, '', o), '');
});

test('tužba samo sa sudom, sporom ili vrijednosti ulazi u tekst za paket', () => {
  for (const k of ['court', 'about', 'value']) {
    const s = plain(O.initial('law'));
    s.head[k] = 'TajniPodatak';
    const got = plain(UI.texts(s));
    assert.ok(got.some((d) => d.title === 'Nacrt tužbe' && d.paragraphs.map((p) => p.text).join(' ').includes('TajniPodatak')), k);
    assert.ok(!got.some((d) => d.title === 'Nacrt odgovora na tužbu'), k);
    assert.ok(!texts(s).some(([, t]) => t === 'Nema tužbenog zahtjeva.'), 'provjera potpunosti se ne mijenja');
  }
});

test('skriveno: izbor uklanja polja kojih nema na slici, a slika i zapis ostaju valjani (svi predlošci)', () => {
  const S = X.studiji;
  for (const id of IDS) {
    const s = plain(example(id)), cut = structuredClone(s);
    for (const q of S.hidden('forms', cut)) q.cut?.(cut);
    assert.equal(pro.valid('forms', cut), true, id);
    const map = (v) => plain(UI.layout(v, 13).boxes.map((b) => [b.id, b.x, b.y, b.w, b.h, O.label(v, b.p, b.r, 120), O.get(v).mark?.(v, b.p, b.r) || '']));
    assert.deepEqual(map(cut), map(s), id);
    assert.deepEqual(plain(cut.head), {});
    for (const [part, list] of Object.entries(cut.rows)) for (const r of list) assert.deepEqual(r.l, s.rows[part].find((q) => q.id === r.id).l);
  }
  const law = plain(example('law'));
  assert.match(JSON.stringify(law), /00000000000/);
  for (const q of S.hidden('forms', law)) q.cut?.(law);
  assert.doesNotMatch(JSON.stringify(law), /00000000000|Ogledna ulica|Općinski sud|Ana Primjer/);
  assert.ok(law.rows.parties.length && law.rows.parties.every((r) => !Object.keys(r.f).length), 'stranke se ne crtaju, pa odlaze cijele');
  assert.deepEqual(plain(S.hidden('forms', plain(O.initial()))), []);
});

test('skriveno: stranka samo s imenom i stavka samo s datumom broje se kao sadržaj koji se može izostaviti', () => {
  for (const [id, part, key, value] of [['law', 'parties', 'name', 'Osoba A'], ['law', 'facts', 'date', '2026-05-04'], ['law', 'norms', 'checked', '2026-05-04'], ['care', 'evals', 'date', '2026-05-04'], ['support', 'steps', 'due', '2026-05-04']]) {
    const s = plain(O.initial(id));
    O.add(s, part);
    s.rows[part][0].f[key] = value;
    assert.equal(pro.valid('forms', s), true, part);
    const cuts = X.studiji.hidden('forms', s).filter((q) => q.cut);
    assert.equal(cuts.length, 1, part + ' ' + key);
    cuts[0].cut(s);
    assert.deepEqual(plain(s.rows[part][0].f), {}, part);
    assert.equal(pro.valid('forms', s), true, part);
  }
});

test('odgovor na tužbu nosi upisanu vrijednost spora, i kad je započet samo mjestom ili datumom', () => {
  for (const [k, v] of [['rplace', 'Izmišljeni Grad'], ['rdate', '2026-05-04']]) {
    const s = plain(O.initial('law'));
    s.head.value = '420 eura';
    s.head[k] = v;
    const got = plain(UI.texts(s)).find((d) => d.title === 'Nacrt odgovora na tužbu');
    assert.ok(got?.paragraphs.some((p) => p.text.includes('420 eura')), k);
  }
});
