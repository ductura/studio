// Što zapis studija nosi, a slika ne pokazuje (Studiji.hidden): svaki dio je imenovan, rez ga stvarno uklanja, a studio i dalje otvara zapis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { ctx, exports } = loadModules();
const { Pro10 } = exports.pro10, S = exports.studiji, M = 'TajnaOznaka';
const plain = (v) => JSON.parse(JSON.stringify(v)), has = (v) => JSON.stringify(v).includes(M);
ctx.Path2D = class {};
ctx.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => k === 'measureText' ? (t) => ({ width: t.length * 7 }) : () => ({ addColorStop() {} }), set: () => true }), toDataURL: () => 'data:image/png;base64,AAAA' }) };
const first = (id) => plain(Pro10.get(id).initial());
// Stanje s oznakom na mjestu koje se ne vidi, tekst koji to javlja i može li se izostaviti.
const cases = {
  graphic: [(s) => { s.pages.push(structuredClone(s.pages[0])); s.pages.at(-1).items.push({ type: 4, x: 9, y: 9, w: 9, h: 9, fill: '#000000', text: M, font: 0, angle: 0 }); }, /^Još \d stranic/, true],
  anatomy: [(s) => { s.hide = true; s.points[0].name = M; }, /^Nazivi skrivenih oznaka: „TajnaOznaka”/, true],
  art: [(s) => { s.layers[1].visible = false; s.layers[1].name = M; s.idx = 3; }, /^1 skriveni sloj$/, true],
  cinema: [(s) => { s.shots[2].name = M; s.i = 0; }, /^Još 2 kadra: .*TajnaOznaka/, true],
  fashion: [(s) => { s.pieces.push({ ...s.pieces[0], name: 'D' }, { ...s.pieces[0], name: M }); s.i = 1; }, /^Još 2 modela: .*TajnaOznaka/, true],
  code: [(s) => { s.files[1].body = M; }, /^Još 1 datoteka koja nije otvorena/, true],
  math: [(s) => { s.racun.mat.A[0][0] = M; }, /^Upisi na kartici „Matrice i sustavi”$/, true],
  beams: [(s) => { s.members[0].n = M; }, /^Nazivi i svojstva presjeka štapova: „TajnaOznaka”/, false],
  economy: [() => {}, /^Upisani iznosi/, false],
  tech: [(s) => { s.mask = 6; }, /^Skriveni dijelovi sklopa: „Osovina”/, false],
  arch: [(s) => { s.levels.push(structuredClone(s.levels[0])); s.single = true; }, /^Još 1 etaža/, true],
};
for (const [id, [change, words, cut]] of Object.entries(cases)) test('skriveni dio: ' + id, () => {
  const s = first(id); change(s); assert.ok(Pro10.valid(id, s), 'polazno stanje');
  const item = S.hidden(id, s).find((q) => words.test(q.text)); assert.ok(item, JSON.stringify(plain(S.hidden(id, s))));
  assert.doesNotMatch(item.text, /—/); assert.equal(typeof item.cut === 'function', cut);
  if (!cut) return;
  const c = structuredClone(s); for (const q of S.hidden(id, s)) q.cut?.(c);
  assert.ok(Pro10.valid(id, c), 'studio otvara zapis'); assert.equal(has(c), false);
  assert.ok(!S.hidden(id, c).some((q) => q.cut), 'poslije reza nema što izostaviti');
});
test('kemija: drugi prikazi idu uz sliku i mogu se izostaviti', () => {
  const s = first('chem'); assert.deepEqual(plain(S.hidden('chem', s)), []);
  assert.match(S.hidden('chem', { ...s, view: { ...s.view, x: s.view.x + 100 } }).map((q) => q.text).join('|'), /Atomi izvan vidljivog dijela/);
  s.eq.text = M + ' -> H2O'; s.lab.vals = { krutina: { f: M, c: 1, V: 1, w: 100 } }; s.lab.t.V = 30;
  const texts = (state) => S.hidden('chem', state).map((q) => q.text).join('|');
  assert.match(texts(s), /„Jednadžba”: „TajnaOznaka.*„Otopine”.*titracije/); assert.doesNotMatch(texts(s), /Molekula/);
  for (const show of [0, 1, 2, 3]) {
    const state = structuredClone(s); state.show = show; assert.ok(Pro10.valid('chem', state), 'prikaz ' + show);
    const c = structuredClone(state); for (const q of S.hidden('chem', state)) q.cut?.(c);
    assert.ok(Pro10.valid('chem', c), 'studio otvara zapis ' + show); assert.ok(!S.hidden('chem', c).some((q) => q.cut), texts(c));
    assert.equal(c.mol.atoms.length > 0, show === 0); assert.equal(c.eq.text !== '', show === 1); assert.equal('krutina' in c.lab.vals, show === 2);
  }
  // Na prikazu „Otopine” ostaje samo odabrani račun, a popis računa prati kemotopina.js.
  for (const [k, calc] of exports.kemotopina.CALCS.entries()) { const state = first('chem'); state.show = 2; state.lab.k = k; state.mol = { atoms: [], bonds: [] }; state.lab.vals = { [calc.id]: Object.fromEntries(calc.fields.map((f) => [f[0], f[3] === 'preset' ? 1 : f[2]])) }; assert.deepEqual(plain(S.hidden('chem', state)), [], calc.id); }
});
test('kemija: neriješena jednadžba se imenuje, u oba načina unosa', () => {
  const texts = (f) => { const s = first('chem'); s.show = 1; s.mol = { atoms: [], bonds: [] }; f(s.eq, s); assert.ok(Pro10.valid('chem', s)); const list = S.hidden('chem', s); return { text: list.map((q) => q.text).join('|'), cut: list.filter((q) => q.cut) }; };
  assert.equal(texts(() => {}).text, '');
  for (const f of [(e) => { e.text = `Fe + O2 -> FeCl3 + Cu${M}`; }, (e) => { e.text = M; }, (e) => { e.mode = 1; e.text = ''; e.a = `${M} -> Fe`; e.b = 'Cu -> Cu^2+'; }]) {
    const q = texts(f); assert.match(q.text, /Upisana jednadžba, koju slika ne ispisuje: „.*TajnaOznaka/); assert.equal(q.cut.length, 0);
  }
  assert.doesNotMatch(texts((e) => { e.mode = 1; e.text = ''; e.a = 'Fe^2+ -> Fe^3+'; e.b = 'Cu^2+ -> Cu'; e.given = []; e.m = 0; }).text, /jednadžba/);
});
test('kemija: vrijednosti koje prikazana slika ne ispisuje javljaju se jednim retkom, bez reza', () => {
  const line = /Upisane vrijednosti koje slika ne ispisuje/, { CALCS } = exports.kemotopina;
  const texts = (f) => { const s = first('chem'); s.mol = { atoms: [], bonds: [] }; f(s); assert.ok(Pro10.valid('chem', s)); return S.hidden('chem', s).map((q) => q.text).join('|'); };
  const calc = (id, o) => (s) => { const k = CALCS.findIndex((c) => c.id === id); s.show = 2; s.lab.k = k; s.lab.vals = { [id]: { ...Object.fromEntries(CALCS[k].fields.map((f) => [f[0], f[3] === 'preset' ? 1 : f[2]])), ...o } }; };
  const eq = (f) => (s) => { s.show = 1; f(s.eq); };
  for (const f of [calc('slaba', { p2: 8 }), calc('slaba', { n: 1, p3: 11 }), calc('slaba', { n: 1, p2: 8 }), calc('slaba', { n: 2, p3: 11 }), calc('krutina', { f: 'Xx', c: 0.2 }), calc('pufer', { m: 3 }), calc('razrjedivanje', { V1: 7 }),
    eq((e) => { e.given[1] = { u: 0, v: 5, c: 0.1 }; }), eq((e) => { e.given[0].c = 0.3; }), eq((e) => { e.given = []; }), eq((e) => { e.text = 'H2 -> O2'; e.m = 4; }),
    (s) => { s.title = M; }, (s) => { s.show = 3; s.lab.t = { ...s.lab.t, t: 0, pk: [3] }; }]) assert.match(texts(f), line, String(f));
  for (const f of [calc('pufer', { t: 1, m: 3 }), calc('krutina', { c: 0.2 }), calc('razrjedivanje', { c1: 6 }), eq((e) => { e.given[0] = { u: 5, v: 20, c: 0.3 }; }),
    (s) => { s.title = 'Kofein'; }, (s) => { s.show = 3; s.lab.t = { ...s.lab.t, V: 30 }; }]) assert.doesNotMatch(texts(f), line, String(f));
  // Izvagana masa: dok slika ispisuje iskorištenje, ne javlja se; kad ga nema (nula množine, nepoznata molarna masa), javlja se.
  const weighed = (given, extra = {}) => eq((e) => Object.assign(e, { text: 'H2 + O2 -> H2O', given, p: 0, m: 4, ...extra }));
  assert.doesNotMatch(texts(weighed([{ u: 3, v: 1, c: 0.1 }])), line);
  for (const f of [weighed([{ u: 3, v: 0, c: 0.1 }]), weighed([]), weighed([{ u: 3, v: 1, c: 0.1 }], { text: 'Uu + O2 -> UuO2' })]) assert.match(texts(f), line);
  // Popis naziva koje studio daje bilješci prati kemui.js.
  const { MOLECULES, EQUATIONS } = exports.kemui;
  for (const [name] of [...MOLECULES, ...EQUATIONS, ['Nova molekula']]) assert.doesNotMatch(texts((s) => { s.title = name; }), line, name);
});
test('dijagrami: dio velikog dijagrama nosi i ostale, a godine koje se ne crtaju mogu se izostaviti', () => {
  assert.deepEqual(plain(S.hidden('diagrams', first('diagrams'))), []);
  const s = first('diagrams'); s.part = [0, 0, 2, 1]; s.nodes[0].t = M;
  let [item] = S.hidden('diagrams', s); assert.match(item.text, /^Cijeli dijagram, i elementi izvan ovog dijela: „TajnaOznaka”/); assert.equal(item.cut, undefined);
  const g = first('diagrams'), n = g.nodes.find((q) => !q.x); n.d = '1999'; assert.ok(Pro10.valid('diagrams', g));
  [item] = S.hidden('diagrams', g); assert.match(item.text, /^Upisane godine koje slika ne pokazuje$/);
  item.cut(g); assert.ok(Pro10.valid('diagrams', g)); assert.equal(n.d, ''); assert.deepEqual(plain(S.hidden('diagrams', g)), []);
});
test('ostali skriveni dijelovi: druga kartica, isključeni izraz, podloga i presjek', () => {
  const say = (id, f) => { const s = first(id); f(s); assert.ok(Pro10.valid(id, s)); const c = structuredClone(s); for (const q of S.hidden(id, s)) q.cut?.(c); assert.ok(Pro10.valid(id, c)); return [plain(S.hidden(id, s)).map((q) => q.text).join('|'), c]; };
  let [t, c] = say('math', (s) => { s.racun.tab = 1; s.racun.fns[0].s = M; s.racun.mat.B[0][0] = M; }); assert.match(t, /kartici „Graf”.*slika ne koristi/); assert.equal(has(c), false);
  [t, c] = say('math', (s) => { s.racun.fns[1].on = false; s.racun.fns[1].s = 'x^3'; s.racun.lim = M; }); assert.match(t, /slika ne koristi.*Izrazi koji nisu ispisani na slici: „x\^3”/); assert.equal(has(c), false);
  [t, c] = say('anatomy', (s) => { s.bg = 'data:image/jpeg;base64,' + M; }); assert.match(t, /Vlastita slika/); assert.equal(has(c), false);
  [t, c] = say('beams', (s) => { s.show = 6; s.members[0].n = M; }); assert.match(t, /samo presjek/); assert.equal(has(c), false);
  [t] = say('beams', (s) => { s.section.M = 77; }); assert.match(t, /Presjek i njegove sile/);
  [t, c] = say('art', (s) => { for (const l of s.layers) { l.visible = false; l.name = M; } }); assert.equal(c.layers.length, 1); assert.equal(has(c), false);
});
test('početno stanje matematike, statike, sheme i note ne prijavljuje izmišljene skrivene upise', () => {
  assert.deepEqual(plain(S.hidden('math', first('math'))), []); assert.deepEqual(plain(S.hidden('circuit', first('circuit'))), []); assert.deepEqual(plain(S.hidden('music', first('music'))), []);
  for (const id of ['tech', 'arch']) assert.deepEqual(plain(S.hidden(id, first(id)).map((q) => q.text)), ['Cijeli 3D model, i strane koje se na slici ne vide']); // Početni primjer otvara dijagram momenta, na kojem opterećenja nisu nacrtana.
  assert.equal(first('beams').show, 3); assert.deepEqual(plain(S.hidden('beams', first('beams')).map((q) => q.text.split(/[:,]/)[0])), ['Nazivi i svojstva presjeka štapova', 'Upisana opterećenja']);
});
test('stari zapis koda i filma samo se opisuje', () => {
  const q = S.hiddenIn({ kind: 'code', idx: 0, files: [{ name: 'a.py', body: '' }, { name: M, body: '' }] }); assert.match(q[0].text, /TajnaOznaka/); assert.equal(q[0].cut, undefined);
  assert.equal(S.hiddenIn({ kind: 'art' }).length, 0); assert.equal(S.hiddenIn(undefined).length, 0);
});
test('withoutHidden reže svaki korak i platno, a izvornik ne dira', async () => {
  const s = first('graphic'); cases.graphic[0](s); const m = { kind: 'pro10', mode: 'graphic', state: s };
  const d = { strokes: [{ at: 1, media: m }], board: [{ item: { src: 'staro', pro: { mode: 'graphic', state: s } } }] }, c = await Pro10.withoutHidden(d);
  assert.equal(has(d), true); assert.equal(has(c), false); assert.notEqual(c.board[0].item.src, 'staro'); assert.equal(c.strokes[0].media.state.pages.length, 1);
});
const texts = (id, f) => { const s = first(id); f(s); assert.ok(Pro10.valid(id, s), 'polazno stanje'); return S.hidden(id, s).map((q) => q.text).join('|'); };
test('kod: prijelom dugog retka broji se kao na slici, a ispis se javlja i uz praznu datoteku', () => {
  const { codeRows } = exports.fields10, code = /Cijeli kod otvorene datoteke/;
  const open = (body, out) => texts('code', (s) => { s.files[0].body = body; s.i = 0; if (out) s.out = out; });
  for (const body of ['x'.repeat(56 * 11), 'x'.repeat(56 * 11 + 1), Array(11).fill('a').join('\n'), Array(12).fill('a').join('\n'), '\t'.repeat(160), Array(6).fill('y'.repeat(57)).join('\n')])
    assert.equal(code.test(open(body)), codeRows(body).length > 11, JSON.stringify(body.slice(0, 20)));
  const out = { f: 'radionica.py', ok: true, p: [['o', '1']] };
  assert.match(open('', out), /Cijeli ispis/); assert.doesNotMatch(open('', out), code);
  assert.doesNotMatch(open(Array(5).fill('a').join('\n'), out), code); assert.match(open(Array(6).fill('a').join('\n'), out), code);
  assert.match(open('a', { ...out, p: [['s', 'data:image/png;base64,AAAA', '']] }), code, 'grafikon prekriva kod');
  const s = first('code'); s.out = out; assert.equal(S.hidden('code', s).filter((q) => q.out).length, 1);
});
test('gumica: javlja se samo kad briše nakon poteza', () => {
  const stroke = (tool) => ({ color: '#112233', w: 6, tool, p: [[10, 10, 0.5]] }), erased = /ispod gumice/;
  assert.doesNotMatch(texts('art', (s) => { s.layers[0].ink = [stroke(2), stroke(0)]; }), erased);
  assert.match(texts('art', (s) => { s.layers[0].ink = [stroke(0), stroke(2)]; }), erased);
});
test('nosači: opterećenja na prikazima bez njih', () => {
  const loads = /opterećenja/i;
  for (let show = 1; show <= 5; show++) assert.match(texts('beams', (s) => { s.show = show; }), loads, String(show));
  assert.doesNotMatch(texts('beams', (s) => { s.show = 0; }), loads);
  assert.doesNotMatch(texts('beams', (s) => { s.show = 2; s.loads = []; }), loads);
});
test('matematika: rukopis izvan pogleda i promijenjeni parametri grafa na kartici matrica', () => {
  const ink = (x) => (s) => { s.racun.ink = [{ color: 0, pts: [[0, 0], [x, 0]] }]; }, far = /Rukopis koji izlazi/;
  assert.doesNotMatch(texts('math', ink(1)), far); assert.match(texts('math', ink(1000)), far);
  assert.match(texts('math', (s) => { s.racun.tab = 1; s.racun.par[0].v = 3; }), /kartici „Graf”/);
  assert.doesNotMatch(texts('math', (s) => { s.racun.tab = 1; }), /kartici „Graf”/);
});
test('matematika: postupak s kartice „Moj postupak” javlja se s drugih kartica, a s nje se javljaju druge', () => {
  const steps = (o) => ({ kind: 1, task: '', given: '', lines: [''], ...o }), card = /kartici „Moj postupak”/;
  const cut = (f) => { const s = first('math'); f(s.racun); assert.ok(Pro10.valid('math', s), 'polazno stanje'); const c = structuredClone(s); for (const q of S.hidden('math', s)) q.cut?.(c); assert.ok(Pro10.valid('math', c), 'studio otvara zapis'); return c; };
  for (const tab of [0, 1]) for (const o of [{ task: M }, { given: M }, { lines: ['', M] }]) {
    const f = (r) => { r.tab = tab; r.steps = steps(o); };
    assert.match(texts('math', (s) => f(s.racun)), card); assert.equal(has(cut(f)), false);
  }
  assert.doesNotMatch(texts('math', (s) => { s.racun.steps = steps({}); }), card, 'prazan postupak');
  const all = (r) => { r.tab = 2; r.steps = steps({ task: '2x=4', given: M, lines: ['x=2'] }); r.fns[0].s = M; r.mat.A[0][0] = M; };
  assert.match(texts('math', (s) => all(s.racun)), /kartici „Graf”.*kartici „Matrice i sustavi”.*Uvjeti upisani uz postupak/);
  assert.doesNotMatch(texts('math', (s) => all(s.racun)), card); const c = cut(all);
  assert.equal(has(c), false); assert.deepEqual([c.racun.tab, c.racun.steps.task, c.racun.steps.lines], [2, '2x=4', ['x=2']], 'ono što slika pokazuje ostaje');
  assert.match(texts('math', (s) => { s.racun.tab = 2; s.racun.steps = steps({ lines: Array(40).fill('x=2') }); }), /možda ne stanu/);
  assert.equal(texts('math', (s) => { s.racun.tab = 2; s.racun.steps = steps({ task: '2x=4', lines: ['x=2'] }); }), '');
});
test('grafički dizajn: izvan papira i potpuno prekriveno', () => {
  const item = (o) => ({ type: 2, x: 300, y: 180, w: 40, h: 40, fill: '#000000', text: '', font: 0, angle: 0, ...o });
  const page = (items, format = 0) => (s) => { s.pages = [{ bg: '#ffffff', items }]; s.page = 0; s.sel = -1; s.format = format; };
  assert.equal(texts('graphic', page([item({})])), '');
  assert.match(texts('graphic', page([item({ x: 5 })])), /izvan formata/);
  assert.match(texts('graphic', page([item({ x: 100 })], 1)), /izvan formata/);
  assert.match(texts('graphic', page([item({}), item({ w: 80, h: 80 })])), /prekriveni/);
  assert.match(texts('graphic', page([item({ w: 20, h: 20 }), item({ type: 1, w: 80, h: 80 })])), /prekriveni/);
  assert.equal(texts('graphic', page([item({ w: 80, h: 80 }), item({})])), '');
  const { board } = exports.visualarts10;
  for (let f = 0; f < 7; f++) { const b = board(f); assert.equal(texts('graphic', page([item({ x: b.x + b.w / 2, w: b.w, h: b.h })], f)), '', 'format ' + f); assert.match(texts('graphic', page([item({ x: b.x + b.w / 2, w: b.w + 4, h: b.h })], f)), /izvan/); }
});
test('statistika, stari zapis ekonomije i 3D model: ono što ide u paket se javlja', () => {
  assert.match(texts('stats', () => {}), /nalaza/);
  assert.match(S.hiddenIn({ kind: 'economy', units: 42, price: 35, cost: 12, fixed: 630 })[0].text, /Upisani iznosi/);
  assert.match(S.hiddenIn({ kind: 'model', shape: 'gear' })[0].text, /3D model/);
});
test('rez modnog dizajna čuva brojeve modela na slici', () => {
  const s = first('fashion'); for (const n of ['D', 'E', 'F']) s.pieces.push({ ...s.pieces[0], name: n }); s.pieces.push({ ...s.pieces[0], name: M }); s.i = 3;
  const c = structuredClone(s); for (const q of S.hidden('fashion', s)) q.cut?.(c);
  assert.ok(Pro10.valid('fashion', c)); assert.equal(c.i, 3, 'broj odabranog modela'); assert.equal(c.pieces.length, s.pieces.length);
  assert.deepEqual(plain(c.pieces.slice(2, 5)), plain(s.pieces.slice(2, 5))); assert.equal(has(c), false); assert.ok(!S.hidden('fashion', c).some((q) => q.cut));
});
test('izrazi koje slika ne ispisuje javljaju se i kad se ne mogu izračunati', () => {
  assert.match(texts('math', (s) => { s.racun.fns[0].s = M + ' = 5 +'; }), /upisani izrazi/i);
  assert.match(texts('math', (s) => { s.racun.fns[0].s = 'x+'.repeat(29) + 'x'; }), /upisani izrazi/i);
});
test('3D studiji: cijeli model ide uz sliku', () => {
  for (const id of ['arch', 'tech']) assert.match(texts(id, () => {}), /Cijeli 3D model/);
});
test('jedva vidljivi sloj, boja podloge, rukopis pod trakom filma i čvor izvan pogleda', () => {
  const stroke = { color: '#112233', w: 6, tool: 0, p: [[10, 10, 0.5]] };
  assert.match(texts('art', (s) => { s.layers[3].alpha = 1; s.layers[3].ink = [stroke]; }), /jedva vidljiv/i);
  assert.match(texts('graphic', (s) => { const v = s.pages[0].items.find((q) => q.type === 4); v.fill = s.pages[0].bg; }), /u boji podloge/);
  const ink = (y) => (s) => { s.shots[s.i].ink = [{ mode: 0, color: 0, pts: [[10, y], [40, y]] }]; };
  assert.match(texts('cinema', ink(330)), /ispod trake s naslovom/); assert.doesNotMatch(texts('cinema', ink(100)), /ispod trake s naslovom/);
  assert.match(texts('beams', (s) => { s.view.x += 1000; }), /izvan vidljivog dijela crteža/); assert.doesNotMatch(texts('beams', () => {}), /izvan vidljivog dijela crteža/);
});
test('nosači: upozorenje ne tvrdi da opterećenja sigurno nisu nacrtana', () => {
  assert.match(texts('beams', (s) => { s.show = 2; }), /opterećenja, koja na ovom prikazu možda nisu nacrtana/);
});
test('zapis koji se ne da provjeriti ne ruši izvoz, nego to kaže', () => {
  const q = S.hiddenIn({ kind: 'pro10', mode: 'math', state: { racun: {} } }); assert.match(q[0].text, /nije se mogao provjeriti/); assert.equal(q[0].cut, undefined);
});

test('Tablica: drugi listovi, skriveni redci, formule i ćelije izvan slike imenuju se, samo uz uključene podatke', () => {
  const s = first('calc'); s.sheets[0].cells = { A1: 'Grad', A2: M, A3: '=1+1' }; s.sheets[0].hide = [1]; s.sheets.push({ name: 'Biokovo', cells: { A1: 5 } }); assert.ok(Pro10.valid('calc', s));
  const items = plain(S.hidden('calc', s));
  assert.deepEqual(items.map((q) => q.text), ['Još 1 list: „Biokovo”', '1 skriveni redak s podacima', 'Formule iza prikazanih vrijednosti', 'Točne vrijednosti i cijeli tekst, i gdje ih slika zaokružuje ili reže']);
  assert.ok(items.every((q) => q.data === true && q.cut === undefined), 'samo se imenuje: bez podataka tablica ionako izlazi kao slika');
  const long = first('calc'); for (let r = 1; r <= 60; r++) long.sheets[0].cells['A' + r] = r; long.sheets[0].cells.Z1 = 1;
  assert.deepEqual(plain(S.hidden('calc', long).map((q) => q.text)), ['Ćelije koje na sliku ne stanu', 'Točne vrijednosti i cijeli tekst, i gdje ih slika zaokružuje ili reže']);
  long.sheets[0].charts = [{ k: 'col', t: '', x: '', y: '', l: '', s: [{ n: '', v: 'A1:A5' }], f: 1 }]; assert.ok(Pro10.valid('calc', long));
  assert.deepEqual(plain(S.hidden('calc', long).map((q) => q.text)), ['Cijela tablica (na slici je samo grafikon)', 'Točne vrijednosti i cijeli tekst, i gdje ih slika zaokružuje ili reže']);
  assert.deepEqual(plain(S.hidden('calc', first('calc'))), [], 'prazna tablica');
  assert.deepEqual(plain(S.hidden('calc', { closed: 1, demo: false, late: false, pic: {}, styles: [{}] })), [], 'bez podataka nema ničega skrivenog');
});

test('popis ranijih koraka: bez ponavljanja, skraćen, a napomena o podacima samo uz stavke s podacima', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ text: 'Stavka ' + (i % 20) }));
  assert.equal(Pro10.words(many, false, 3), 'Stavka 0; Stavka 1; Stavka 2 i još 17');
  const names = [{ text: 'Nazivi: „A”', cut: true }, { text: 'Nazivi: „B” i još 2', cut: true }, { text: 'Nalaz' }];
  assert.equal(Pro10.words(names, true), 'Ide uz sliku: Nalaz. Izostavljeno: Nazivi.');
  assert.equal(Pro10.words([{ text: 'Formule', data: true }, { text: 'Stari nazivi', cut: true }], true), 'Ide uz sliku: Formule (ide i dalje; izostavlja se samo bez podataka). Izostavljeno: Stari nazivi.');
});
