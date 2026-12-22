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
  assert.deepEqual(plain(S.hidden('tech', first('tech'))), []); assert.deepEqual(plain(S.hidden('arch', first('arch'))), []); assert.equal(S.hidden('beams', first('beams')).length, 1);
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
