// Podaci iz Statistike ne smiju u izvoz bez izbora: zamjena stanja u svakom dijelu rada i provjera zatvorenog oblika.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { ctx, exports } = loadModules();
const { Pro10 } = exports.pro10, { closed, validClosed } = exports.statistika, S = exports.statizvjestaj, plain = (v) => JSON.parse(JSON.stringify(v));
// Platno koje samo mjeri tekst; slika se u ovom obliku pamti kao popis elemenata.
const pen = new Proxy({ measureText: (t) => ({ width: t.length * 7 }) }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
ctx.document = { createElement: () => ({ getContext: () => pen, toDataURL: () => 'data:image/png;base64,AAAA' }) };
const MARK = 73219.5, open = (id = 'anova') => {
  const s = S.initial();
  s.vars.push({ name: 'Tajna varijabla', level: 2, labels: [[MARK, 'Oznaka-Kvarner']], miss: [], x: s.vars[0].x.map((_, i) => MARK + i) });
  return S.fit(s, id);
};
const leaks = (v) => /73219|Kvarner|Tajna|"vars"/.test(JSON.stringify(v));

test('svaki studio s podacima zna dati prikaz bez njih', () => {
  const list = exports.studiji.list.filter((s) => s.data).map((s) => s.id);
  assert.deepEqual(plain(list), ['stats', 'calc']);
  for (const id of list) assert.equal(typeof Pro10.get(id).closed, 'function');
});

test('zatvoreni prikaz svake analize i oba pogleda valjan je, bez podataka i ostaje isti nakon JSON-a', () => {
  for (const t of S.TESTS) for (const view of [0, 1]) {
    const s = open(t.id); s.view = view;
    const c = plain(closed(s));
    assert.ok(Pro10.valid('stats', c), t.id); assert.ok(!leaks(c), t.id); assert.ok(c.ops.length > 5 && c.said.length, t.id);
    assert.equal(closed(c), c, 'već zatvoreno');
  }
  const wrong = S.initial(); wrong.y = []; assert.equal(closed(wrong).said.length, 1, 'poruka umjesto nalaza');
});

test('u najvećoj tablici slika stane u zatvoreni oblik', () => {
  const x = Array.from({ length: 1000 }, (_, i) => i * 1.01), v = (name, f) => ({ name, level: 2, labels: [], miss: [], x: x.map(f) });
  const s = { ...S.initial(), vars: [v('a', (q) => q), v('b', (q) => (q * 7) % 501)], y: [0, 1], g: -1, x: [] };
  S.fit(s, 'corr'); const c = closed(s); assert.equal(c.ops.filter((q) => q[0] === 'dot').length, 1000);
  const at = c.ops.filter((q) => q[0] === 'dot').map((q) => q[1]); assert.deepEqual(plain(at), plain([...at].sort((a, b) => a - b)), 'redoslijed točaka nije redoslijed ljudi');
});

test('tuđi zatvoreni zapis se provjerava', () => {
  const good = plain(closed(open())), bad = (f) => { const c = structuredClone(good); f(c); assert.equal(Pro10.valid('stats', c), false, String(f)); };
  assert.equal(validClosed(good), true);
  bad((c) => { c.closed = 2; }); bad((c) => { c.vars = [1]; }); bad((c) => { c.ops.push(['eval', 'x']); }); bad((c) => { c.ops.push(['toString']); }); bad((c) => { c.ops.push(['clip', 0, 0, 1, 1]); });
  bad((c) => { c.ops.push(['free']); }); bad((c) => { c.ops.push(['bar', 0, 0, 1, 1, 'url(#x)']); }); bad((c) => { c.ops.push(['dot', 0, 0, -1, '#000000', '#000000']); });
  bad((c) => { c.ops.push(['bar', 0, 0, null, 1, '#000000']); }); bad((c) => { c.said = [5]; }); bad((c) => { c.ops = Array(9000).fill(['free']); });
});

test('withoutData mijenja svaki korak, platno i ugniježđene zapise, a izvornik ne dira', async () => {
  const media = (s) => ({ kind: 'pro10', mode: 'stats', state: s, label: 'Korak', op: 'change' });
  const d = { name: 'Anketa', strokes: [{ at: 1, media: media(open()), p: [[0, 0, 0, 1]] }, { at: 2, p: [[1, 1, 0, 1]] }, { at: 3, media: media(open('corr')) }],
    board: [{ id: 'a', op: 'add', item: { kind: 'studio', src: 'staro', pro: { mode: 'stats', state: open() } } }], retakes: [{ steps: [{ at: 4, media: media(open()) }] }] };
  const before = JSON.stringify(d), c = await Pro10.withoutData(d);
  assert.equal(JSON.stringify(d), before); assert.ok(leaks(d)); assert.ok(!leaks(c)); assert.equal(Pro10.hasData(d), true); assert.equal(Pro10.hasData(c), false);
  assert.equal(c.strokes.length, 3); assert.equal(c.strokes[0].media.label, 'Korak'); assert.notEqual(c.board[0].item.src, 'staro');
  assert.deepEqual(plain(c.strokes[1]), d.strokes[1]);
});

test('stanje koje se ne može zatvoriti zaustavlja izvoz', async () => {
  await assert.rejects(Pro10.withoutData({ kind: 'pro10', mode: 'stats', state: { vars: 'x' } }));
});

test('Tablica bez podataka: ostaje samo tekst sa slike', () => {
  const T = exports.tablica, U = exports.tabluredi, s = U.blank();
  s.sheets[0].cells = { A1: 'Prihod', B1: ['=B2/2', 1], A2: 'Skriveno-Velebit', B2: 48217.2519, B3: 3, C3: '=SUM(B1:B3)' }; s.styles.push({ n: '0', b: 1, u: 1 });
  s.sheets[0].hide = [1]; s.sheets.push({ name: 'Biokovo', cells: { A1: 5 } }); s.names = { tajna: 'Biokovo!A1' }; s.active = 0;
  const c = plain(T.closed(s)); assert.ok(Pro10.valid('calc', c)); assert.equal(T.closed(c), c);
  assert.deepEqual(c.pic.c.map((q) => q[2]), ['Prihod', '24109', '3', '72329,8779'].map((t, i) => (i === 3 ? c.pic.c[3][2] : t))); assert.deepEqual(c.styles, [{}, { b: 1 }]);
  assert.ok(!/Velebit|Biokovo|tajna|48217|SUM|B2|"n"/.test(JSON.stringify(c)), JSON.stringify(c)); assert.match(T.describe(c), /Podaci nisu uključeni/);
  assert.equal(T.hiddenRows(s), '„List1”: 2'); assert.equal(T.hiddenRows(s, 1), ''); s.sheets[0].hide = [5]; assert.equal(T.hiddenRows(s), '', 'prazan skriveni redak nije podatak');
  const bad = (f) => { const q = structuredClone(c); f(q); assert.equal(Pro10.valid('calc', q), false, String(f)); };
  bad((q) => { q.closed = 2; }); bad((q) => { q.sheets = []; }); bad((q) => { q.pic = null; }); bad((q) => { q.styles[1].f = 'url(#x)'; }); bad((q) => { q.pic.c[0][4] = 9; }); bad((q) => { delete q.late; });
});
