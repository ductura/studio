// P-091: zatvoreni zapis crteža iz AI alata, raspored, umetanje na platno i podrijetlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules, run } from './pomocno/moduli.mjs';
import { valjani, omotani, neispravni } from './fixtures/ai/odgovori.mjs';

const { ctx, exports } = loadModules();
const Zapis = exports.crtezzapis, Raspored = exports.crtezraspored, Ai = exports.crtezai, Board = run(ctx, 'Board');
const plain = (x) => JSON.parse(JSON.stringify(x));
// Procjena širine: široka slova i serifni font, namjerno malo šire od stvarnog.
const measure = (t, size) => [...t].reduce((s, c) => s + (/[mwMWŠŽ]/.test(c) ? .86 : /[ijltf.,: ]/.test(c) ? .32 : /[A-ZČĆĐ]/.test(c) ? .72 : .54), 0) * size;
let serial = 0;
const uid = () => 'n' + (serial++);
const layout = (drawing) => Raspored.items(drawing, measure, uid);
const readOk = (raw, kind) => { const r = Zapis.read(raw, kind); assert.ok(r.ok, JSON.stringify(r.errors)); return r.drawing; };

const boxOf = (p) => [p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2];
const overlap = (a, b, gap = 0) => a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap;
const segments = (p) => p.points.slice(1).map((q, i) => [p.x + p.points[i][0], p.y + p.points[i][1], p.x + q[0], p.y + q[1]]);
// Siječe li dužina unutrašnjost pravokutnika (Liang-Barsky, pravokutnik smanjen za 1).
function cuts([x1, y1, x2, y2], [a, b, c, d]) {
  let lo = 0, hi = 1;
  for (const [p, q] of [[x1 - x2, x1 - a - 1], [x2 - x1, c - 1 - x1], [y1 - y2, y1 - b - 1], [y2 - y1, d - 1 - y1]]) {
    if (p === 0) { if (q < 0) return false; } else if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p);
  }
  return hi - lo > 1e-6;
}
const labelBox = (p) => { const w = measure(p.label, 17) + 10; return [p.x + p.at[0] - w / 2, p.y + p.at[1] - 12, p.x + p.at[0] + w / 2, p.y + p.at[1] + 12]; };

function neat(rows, name) {
  const boxes = rows.filter((r) => r.item.kind === 'text'), lines = rows.filter((r) => r.item.kind === 'line'), labels = lines.filter((r) => r.item.label);
  for (const [i, a] of boxes.entries()) {
    const p = a.item, inner = p.box === 'diamond' ? p.w * .62 : p.w - (p.box === 'slant' ? 44 : 16);
    for (const t of p.lines) assert.ok(measure(t, 20) <= inner + .5, `${name}: tekst izlazi iz okvira „${t}”`);
    assert.ok(p.lines.length * 26 <= p.h + .5, `${name}: tekst je viši od okvira`);
    if (p.box === 'diamond') assert.ok(Math.max(...p.lines.map((t) => measure(t, 20))) / p.w + p.lines.length * 26 / p.h <= 1.001, `${name}: tekst izlazi iz romba`);
    for (const b of boxes.slice(i + 1)) assert.ok(!overlap(boxOf(p), boxOf(b.item), 6), `${name}: preklapaju se „${p.text}” i „${b.item.text}”`);
  }
  for (const l of lines) for (const s of segments(l.item)) for (const b of boxes) {
    if (l.item.link && [l.item.link.from, l.item.link.to].includes(b.id)) continue;
    if (!l.item.link) continue; // os vremenske crte namjerno prolazi iza oznaka vremena
    assert.ok(!cuts(s, boxOf(b.item)), `${name}: veza prolazi kroz „${b.item.text}”`);
  }
  for (const [i, l] of labels.entries()) {
    const box = labelBox(l.item);
    for (const b of boxes) assert.ok(!overlap(box, boxOf(b.item)), `${name}: natpis „${l.item.label}” prelazi preko „${b.item.text}”`);
    for (const q of labels.slice(i + 1)) assert.ok(!overlap(box, labelBox(q.item)), `${name}: natpisi se preklapaju`);
    for (const q of lines) if (q !== l) for (const s of segments(q.item)) assert.ok(!cuts(s, box), `${name}: tuđa veza prolazi kroz natpis „${l.item.label}”`);
  }
}

// U dijagramu toka dvije veze smiju se križati, ali ne smiju ležati jedna na drugoj.
function apart(rows, name) {
  const all = rows.filter((r) => r.item.kind === 'line').map((r) => segments(r.item));
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) for (const p of a) for (const q of b) for (const k of [0, 1]) {
    const straight = (s) => Math.abs(s[k] - s[k + 2]) < .1, o = 1 - k;
    if (!straight(p) || !straight(q) || Math.abs(p[k] - q[k]) > 3) continue;
    const shared = Math.min(Math.max(p[o], p[o + 2]), Math.max(q[o], q[o + 2])) - Math.max(Math.min(p[o], p[o + 2]), Math.min(q[o], q[o + 2]));
    assert.ok(shared < 1, `${name}: dvije veze leže jedna na drugoj (${shared.toFixed(1)})`);
  }
}

test('zapis: ispravni odgovori za sve četiri vrste', () => {
  for (const [kind, raw] of Object.entries(valjani)) {
    const d = readOk(raw, kind);
    assert.equal(d.kind, kind);
    assert.ok(d.nodes.length >= 5);
    assert.deepEqual(Object.keys(plain(d)).sort(), ['edges', 'kind', 'nodes', 'title']);
  }
});

test('zapis: dodaci alata za razgovor ne mijenjaju značenje', () => {
  const want = plain(readOk(valjani['dijagram-toka'], 'dijagram-toka'));
  for (const [name, raw] of Object.entries(omotani)) assert.deepEqual(plain(readOk(raw, 'dijagram-toka')), want, name);
});

test('zapis: neispravni odgovori daju razumljivu poruku i upit za ispravak', () => {
  for (const [name, raw, kind, want] of neispravni) {
    const r = Zapis.read(raw, kind);
    assert.equal(r.ok, false, name);
    assert.match(r.errors.join(' '), want, name);
    assert.ok(r.errors.length <= Zapis.MAX.errors + 1, name);
    assert.ok(!/undefined|\[object|Error|SyntaxError/.test(r.errors.join(' ')), `${name}: ${r.errors}`);
    assert.ok(Zapis.correction(kind, r.errors).length < 4000, name);
  }
});

test('zapis: naš upit sam nije prihvatljiv odgovor, a kopirani razgovor s upitom ipak se čita', () => {
  for (const [kind, raw] of Object.entries(valjani)) {
    const p = Zapis.prompt(kind, 'izmišljeni opis');
    assert.equal(Zapis.read(p, kind).ok, false);
    assert.ok(p.endsWith('izmišljeni opis'));
    assert.ok(!/—/.test(p));
    readOk(p + '\n\n' + raw, kind);
  }
});

test('zapis: svaka vrsta JSON vrijednosti u svakom polju daje odgovor, nikad iznimku', () => {
  const values = ['null', 'true', 'false', '0', '-1', '1.5', '1e400', '""', '"x"', '{}', '{"id":"e1"}', '{"toString":1,"valueOf":2}', '[]', '[{}]', '[[null]]', '["e1"]', '{"__proto__":{"a":1}}'];
  let count = 0;
  for (const [kind, raw] of Object.entries(valjani)) {
    // Zamjena jedne vrijednosti u izvornom tekstu, na svakom mjestu u zapisu.
    const walk = (node, path) => {
      if (path.length) for (const value of values) {
        const copy = JSON.parse(raw); let at = copy;
        for (const k of path.slice(0, -1)) at = at[k];
        at[path.at(-1)] = '@@';
        const text = JSON.stringify(copy).replace('"@@"', value), r = Zapis.read(text, kind);
        count++;
        if (r.ok) layout(r.drawing);
        else {
          assert.ok(r.errors.length && r.errors.every((e) => typeof e === 'string' && e && !/undefined|\[object/.test(e)), `${path} = ${value}: ${r.errors}`);
          assert.ok(Zapis.correction(kind, r.errors).length > 50);
        }
      }
      if (node && typeof node === 'object') for (const k of Object.keys(node)) walk(node[k], [...path, k]);
    };
    walk(JSON.parse(raw), []);
  }
  assert.ok(count > 2000, 'provjereno ' + count);
});

test('zapis: nazivi iz prototipa su obične oznake i ne mijenjaju prototip', () => {
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    const d = readOk(JSON.stringify({ ductura: 'crtez-1', vrsta: 'organigram', elementi: [{ id, tekst: 'A', nadredeni: null }, { id: 'b', tekst: 'B', nadredeni: id }] }), 'organigram');
    neat(layout(d), id);
  }
  assert.equal(run(ctx, '({}).a'), undefined);
});

test('raspored: najveći dopušteni crtež, i s kružnim vezama, gotov je unutar sekunde', () => {
  const text = 'najopćenitije karakteristike elektromagnetskog polja '.repeat(2).slice(0, 90);
  const nodes = Array.from({ length: 40 }, (_, i) => ({ id: 'e' + i, text, shape: Zapis.SHAPES[i % 5] }));
  const make = (f) => { const seen = new Set(), out = []; for (let k = 0; out.length < 70 && k < 5000; k++) { const [a, b] = f(k); if (a !== b && !seen.has(a + '>' + b)) { seen.add(a + '>' + b); out.push({ from: 'e' + a, to: 'e' + b, text: 'ponovna provjera uvjeta' }); } } return out; };
  const cases = { preskoci: make((k) => k < 39 ? [k, k + 1] : [k * 7 % 20, 20 + k * 11 % 20]), krug: make((k) => k < 40 ? [k, (k + 1) % 40] : [k * 7 % 40, k * 13 % 40]) };
  for (const [name, edges] of Object.entries(cases)) {
    // Najbolje od tri mjerenja, da opterećeno računalo ne sruši test.
    const best = Math.min(...[0, 1, 2].map(() => { const t = performance.now(); layout({ kind: 'dijagram-toka', title: 'T', nodes, edges }); return performance.now() - t; }));
    assert.ok(best < 1000, `${name}: ${Math.round(best)} ms`);
  }
});

test('zapis: slučajni unos nikad ne ruši čitač', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const base = valjani['dijagram-toka'];
  for (let i = 0; i < 1500; i++) {
    let s = base;
    for (let k = 0; k < 1 + rnd(4); k++) { const at = rnd(s.length); s = s.slice(0, at) + ['', '{', '}', '"', '”', ',', '\\', '[', '\u202e', '<b>', '0'][rnd(11)] + s.slice(at + rnd(6)); }
    const r = Zapis.read(s, 'dijagram-toka');
    if (r.ok) neat(layout(r.drawing), 'slučajno ' + i); else assert.ok(r.errors[0]);
  }
});

test('raspored: ogledni crteži su uredni i Platno ih prihvaća', () => {
  for (const [kind, raw] of Object.entries(valjani)) {
    const rows = layout(readOk(raw, kind));
    neat(rows, kind);
    if (kind === 'dijagram-toka') apart(rows, kind);
    Board.check(Ai.events(rows, { id: 'g', tool: 'Izmišljeni alat', at: 5, prompt: 'upit', title: 'x' }, 10, 20, 'b', 5));
  }
});

test('raspored: slučajne strukture do gornje granice ostaju uredne, i s dugim riječima', () => {
  let seed = 42; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const words = ['proces', 'provjera', 'najopćenitijekarakteristikeelektromagnetskogpolja', 'i', 'odluka povjerenstva', 'ŠŽMW', 'prijestolonasljednikovica', 'rok'];
  const text = () => Array.from({ length: 1 + rnd(4) }, () => words[rnd(words.length)]).join(' ').slice(0, 90);
  for (let round = 0; round < 120; round++) {
    const n = 2 + rnd(39), nodes = Array.from({ length: n }, (_, i) => ({ id: 'e' + i, text: text(), shape: Zapis.SHAPES[rnd(5)] }));
    const seen = new Set(), edges = [];
    for (let i = 1; i < n && edges.length < 70; i++) for (let k = 0; k < 1 + rnd(2); k++) {
      const a = rnd(5) ? Math.max(0, i - 1 - rnd(4)) : rnd(n), b = i, key = a + '>' + b;
      if (a !== b && !seen.has(key)) { seen.add(key); edges.push({ from: 'e' + a, to: 'e' + b, text: rnd(3) ? '' : ['da', 'ne', 'ponovna provjera uvjeta'][rnd(3)] }); }
    }
    const flow = layout({ kind: 'dijagram-toka', title: 'T', nodes, edges });
    neat(flow, 'tok ' + round); apart(flow, 'tok ' + round);
    const tree = nodes.map((q, i) => ({ id: q.id, text: q.text, parent: i ? 'e' + rnd(rnd(3) ? Math.min(i, 5) : i) : null }));
    neat(layout({ kind: 'organigram', title: '', nodes: tree, edges: [] }), 'organigram ' + round);
    neat(layout({ kind: 'mentalna-mapa', title: '', nodes: tree, edges: [] }), 'mapa ' + round);
    neat(layout({ kind: 'vremenska-crta', title: 'T', nodes: nodes.slice(0, 24).map((q) => ({ ...q, time: 'studeni 1918.' })), edges: [] }), 'crta ' + round);
  }
});

const ai = { id: 'crtez', tool: 'Izmišljeni alat', at: 1000, prompt: 'Složeni upit', title: 'Prijava ispita' };
const inserted = () => Ai.events(layout(readOk(valjani['dijagram-toka'], 'dijagram-toka')), ai, 0, 0, 'skup', 1000);

test('podrijetlo: na svakom elementu, upit jednom, a preživljava izmjenu, kopiju i uklanjanje prvog elementa', () => {
  const log = inserted();
  assert.ok(log.every((e) => e.item.ai.tool === ai.tool && e.batch === 'skup'));
  assert.equal(log.filter((e) => e.item.ai.prompt).length, 1);
  const [first, second] = log;
  log.push({ id: first.id, op: 'drop', at: 1100 });
  log.push({ id: 'kopija', op: 'add', at: 1200, item: { ...second.item, x: 900 } });
  Board.check(log);
  const live = Board.visible(log), got = plain(Board.withPrompt(log, live));
  assert.deepEqual(got, [{ id: 'crtez', tool: ai.tool, at: 1000, prompt: 'Složeni upit' }]);
  assert.match(Board.notes(live)[0].text, /^navedeno: iz AI alata · Izmišljeni alat · /);
  const b = Board.bounds(live), n = Board.notes(live)[0];
  assert.ok(b.y + b.h / 2 >= n.y + n.h / 2 - .01, 'okvir platna obuhvaća oznaku');
  for (const e of log) if (e.op === 'add') log.push({ id: e.id, op: 'drop', at: 1300 });
  assert.equal(Board.notes(Board.visible(log)).length, 0);
  assert.equal(Board.promptOf(log, 'crtez'), 'Složeni upit', 'povijest i dalje sadrži umetanje');
});

test('podrijetlo: neispravan zapis se odbija, a stari zapisi ostaju isti', () => {
  const log = inserted();
  const spoil = (fn) => { const copy = structuredClone(plain(log)); fn(copy[0]); assert.throws(() => Board.check(copy)); };
  spoil((e) => { e.item.ai.tool = ''; }); spoil((e) => { e.item.ai.prompt = 'a'.repeat(12001); }); spoil((e) => { e.item.ai.score = 90; });
  spoil((e) => { e.batch = 5; }); spoil((e) => { e.item.link = { from: 'a' }; }); spoil((e) => { e.item.box = 'x'; });
  const old = [{ id: 'a', op: 'add', at: 1, item: { kind: 'text', x: 0, y: 0, w: 90, h: 40, r: 0, k: 1, text: 'staro' } }];
  Board.check(old);
  assert.deepEqual(plain(Board.bounds(Board.visible(old))), { x: 0, y: 0, w: 90, h: 40 });
});

test('veze: prate pomaknute elemente i ne mijenjaju dnevnik', () => {
  const log = inserted(), line = log.find((e) => e.item.link), { from, to } = line.item.link, before = JSON.stringify(log);
  const at = (id) => log.find((e) => e.id === id).item;
  const move = (id, dx, dy) => ({ id, op: 'move', at: 2000, item: { x: at(id).x + dx, y: at(id).y + dy, r: 0, k: 1 } });
  const both = Board.visible([...log, move(from, 50, 30), move(to, 50, 30)]).get(line.id);
  assert.ok(Math.abs(both.x - line.item.x - 50) < .01 && Math.abs(both.y - line.item.y - 30) < .01);
  assert.equal(both.points.length, line.item.points.length);
  const one = Board.visible([...log, move(to, 400, 0)]).get(line.id), end = one.points.at(-1), p = at(to);
  const x = one.x + end[0], y = one.y + end[1], u = Math.abs(x - p.x - 400) / (p.w / 2), v = Math.abs(y - p.y) / (p.h / 2);
  assert.ok(Math.abs((p.box === 'diamond' ? u + v : Math.max(u, v)) - 1) < .01, 'kraj veze je na rubu elementa');
  const again = Board.linked(Board.visible([...log, move(to, 400, 0)]));
  assert.deepEqual(plain(again.get(line.id)), plain(one), 'ponovni izračun ne mijenja vezu');
  assert.equal(JSON.stringify(log), before);
});

test('podrijetlo preživljava zapis dokumenta i sažimanje, a skica od platna nosi izjavu', () => {
  const Papers = run(ctx, 'Papers'), Compact11 = run(ctx, 'Compact11'), src = 'data:image/png;base64,AAAA';
  const board = plain(inserted());
  board.push({ id: 'slika', op: 'add', at: 1500, item: { kind: 'studio', src, x: 0, y: 0, w: 60, h: 36, r: 0, k: 1, ai } });
  const media = { kind: 'image', src, ai: [ai] };
  const d = { name: 'Izmišljeno', strokes: [{ sheet: 1, tool: 'pen', w: 1, c: 1, input: 'board', at: 1600, media, p: [[-300, -180, 0, 1], [300, 180, 0, 1]] }], body: '', edits: [], board };
  const stored = plain(Compact11.pack(Papers.pack(d))), back = plain(Compact11.unpack(stored));
  assert.deepEqual(back, plain(Papers.pack(d)));
  Papers.validate(run(ctx, 'structuredClone')(back));
  run(ctx, 'Media').validate(media);
  assert.throws(() => run(ctx, 'Media').validate({ ...media, ai: [] }));
  assert.throws(() => run(ctx, 'Media').validate({ ...media, ai: [{ ...ai, tool: 5 }] }));
  assert.equal(Board.prompts(d), 1, 'isti crtež na platnu i u skici je jedan upit');
  assert.equal(Board.prompts({ strokes: [], board: [...inserted(), { id: 'x', op: 'remove', at: 1700 }] }), 1);
  assert.equal(Board.prompts({ strokes: [] }), 0);
  const merged = plain(Board.mergeOrigin([ai, { ...ai, id: 'b', tool: 'Drugi', prompt: 'P2' }], 'novi'));
  assert.equal(merged.tool, 'Izmišljeni alat, Drugi');
  assert.match(merged.prompt, /Složeni upit[\s\S]*P2/);
});

test('poništavanje: povijest platna vraća cijelu skupinu istim redom', () => {
  const log = inserted(), { undos } = Board.history(log);
  assert.equal(undos.length, log.length);
  assert.ok(undos.every((u) => u.entry.batch === 'skup'));
  const undone = [...log, ...undos.toReversed().map((u) => ({ ...u.back, at: 1500, history: 'undo' }))];
  Board.check(undone);
  assert.equal(Board.visible(undone).size, 0);
  const { redos } = Board.history(undone);
  assert.equal(redos.length, log.length);
  assert.ok(redos.every((u) => u.entry.item.ai.tool === ai.tool), 'ponavljanje vraća oznaku');
});

test('podrijetlo i upit ostaju kad se iz istog rada izostave podaci iz Statistike', async () => {
  const Pro10 = run(ctx, 'Pro10'), stats = exports.statizvjestaj.initial();
  const pen = new Proxy({ measureText: (t) => ({ width: t.length * 7 }) }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  ctx.document = { createElement: () => ({ getContext: () => pen, toDataURL: () => 'data:image/png;base64,AAAA' }) };
  const ai = { id: 'crt', tool: 'Izmišljeni alat', at: 1700000000000 };
  const d = { board: [{ op: 'add', id: 'a', at: 1, item: { kind: 'text', text: 'Korak', x: 1, y: 1, ai: { ...ai, prompt: 'Upit za dijagram' } } },
    { op: 'add', id: 'b', at: 2, item: { kind: 'text', text: 'Drugi', x: 2, y: 2, ai } }],
  strokes: [{ media: { kind: 'pro10', mode: 'stats', state: stats } }] };
  const out = plain(await Pro10.withoutData(d));
  assert.ok(Pro10.hasData(d)); assert.ok(!Pro10.hasData(out)); assert.doesNotMatch(JSON.stringify(out), /"vars"/);
  assert.deepEqual(out.board, plain(d.board)); assert.equal(Board.prompts(out), Board.prompts(d)); assert.equal(Board.prompts(out), 1);
});

const png = 'data:image/png;base64,AAAA', opened = (o) => plain(run(ctx, 'JSON').parse(JSON.stringify(o)));
// izvoz12.js se ne izvozi za Node, pa se skripta izvodi u istom kontekstu.
const exporter = () => { run(ctx, `typeof __izvoz === 'undefined' && (globalThis.__izvoz = (() => { ${readFileSync(new URL('../src/js/izvoz12.js', import.meta.url), 'utf8')}\nreturn Izvoz12; })())`); return run(ctx, '__izvoz'); };
const sheetImage = (own, at = 10) => ({ sheet: 1, tool: 'pen', w: 1, c: 1, at, media: { kind: 'image', src: png, ...(own ? { ai: own } : {}) }, p: [[-300, -180, 0, 1], [300, 180, 0, 1]] });
const ink = (tool, at) => ({ sheet: 1, tool, w: 3, c: 1, at, p: [[0, 0, 0, 1], [9, 9, 5, 1]] });

test('podrijetlo lista: potez, gumica ili nova slika povrh AI crteža ne uklanjaju izjavu ni upit iz paketa', async () => {
  const own = [{ id: 'a', tool: 'Prvi alat', at: 1, prompt: 'Upit A' }], other = [{ id: 'b', tool: 'Drugi alat', at: 2 }];
  const Izvoz12 = exporter();
  for (const [name, top, tools] of [['olovka', [ink('pen', 20)], ['Prvi alat']], ['gumica', [ink('eraser', 20)], ['Prvi alat']], ['slika', [sheetImage(null, 20)], ['Prvi alat']],
    ['drugi AI crtež i potez', [sheetImage(other, 20), ink('pen', 30)], ['Prvi alat', 'Drugi alat']]]) {
    const strokes = [sheetImage(own), ...top];
    assert.deepEqual(plain(Board.sheetOrigins(strokes)).map((o) => o.tool), tools, name);
    const rows = Izvoz12.collect({ name: 'Izmišljeno', body: '', edits: [], strokes });
    assert.equal(rows.length, 1); assert.match(rows[0].label, /navedeno: iz AI alata/, name);
    assert.deepEqual(plain(rows[0].ai).map((o) => o.tool), tools, name); assert.equal(rows[0].ai[0].prompt, 'Upit A');
  }
  assert.deepEqual(plain(Board.sheetOrigins([ink('pen', 1), sheetImage(null)])), []);
  const many = Array.from({ length: 55 }, (_, i) => ({ id: 'o' + i, tool: 'T' + i, at: 1, prompt: 'p' + i })), fit = Board.fit(many);
  assert.equal(fit.length, 40); run(ctx, 'Media').validate({ kind: 'image', src: png, ai: fit });
  assert.match(fit.at(-1).prompt, /p39[\s\S]*p54/, 'višak se spaja, ne gubi');
});

test('puna kopija najavljuje i upite u poništenim potezima i preradama', () => {
  const own = [{ id: 'a', tool: 'T', at: 1, prompt: 'P' }];
  assert.equal(Board.prompts({ strokes: [], audit: [{ kind: 'undo', at: 1, s: sheetImage(own) }] }), 1);
  assert.equal(Board.prompts({ strokes: [], retakes: [{ steps: [{ op: 'stroke', media: { kind: 'image', ai: own } }] }] }), 1);
});

test('podrijetlo: tisuće crteža obrađuju se u jednom prolazu dnevnika', () => {
  let reads = 0; const n = 1500;
  const board = Array.from({ length: n }, (_, i) => { const item = { kind: 'text', x: i, y: 0, w: 100, h: 40, r: 0, k: 1, text: 't', color: '#fff', ai: { id: 'o' + i, tool: 'T', at: 1, ...(i % 2 ? { prompt: 'P' + i } : {}) } };
    return Object.defineProperty({ id: 'i' + i, op: 'add', at: 1 }, 'item', { enumerable: true, get: () => { reads++; return item; } }); });
  const rows = exporter().collect({ name: 'x', body: '', edits: [], strokes: [], board });
  assert.equal(rows.length, n + 1); assert.equal(rows[2].ai[0].prompt, 'P1');
  assert.ok(reads < 30 * n, 'čitanja dnevnika: ' + reads);
});

test('podrijetlo: uvezeni naziv alata čisti se kao i upisani', () => {
  const clean = (tool, more = {}) => { const e = opened({ id: 'a', op: 'add', at: 1, item: { kind: 'text', x: 0, y: 0, w: 90, h: 40, r: 0, k: 1, text: 't', ai: { id: 'q', tool, at: 1, ...more } } }); Board.check([e]); return e.item.ai; };
  for (const bad of ['   ', '\u200b\u200d', '\u202e', '\u2060\ufeff', '\u3164', '\u00ad', '...']) { assert.equal(clean(bad).tool, 'alat bez čitljivog naziva', JSON.stringify(bad)); assert.equal(Zapis.tool(bad), ''); }
  assert.equal(clean('\u202eChat\u200bGPT\n').tool, 'Chat GPT'); assert.equal(clean('\u202eChat\u200bGPT\n').tool, Zapis.tool('\u202eChat\u200bGPT\n'));
  assert.equal(clean('Izmišljeni alat 2').tool, 'Izmišljeni alat 2');
  assert.equal(clean('T', { title: '\u202eNaslov' }).title, 'Naslov'); assert.equal('title' in clean('T', { title: '\u200b' }), false);
  const media = { kind: 'image', src: png, ai: [{ id: 'q', tool: '\u202e \u2066', at: 1 }] }; run(ctx, 'Media').validate(media);
  assert.equal(media.ai[0].tool, 'alat bez čitljivog naziva');
});

test('čitač podnosi komentare, „početak” i velika slova, a jednostruke navodnike objasni', () => {
  const flow = valjani['dijagram-toka'], plainFlow = readOk(flow, 'dijagram-toka');
  assert.equal(flow[0], '{');
  const commented = ('{ // zapis {nije ovdje}\n /* "ductura": "x" */' + flow.slice(1)).replace(/,/, ', /* zarez, } */').replace(/\}\s*$/, '} // kraj');
  assert.deepEqual(readOk(commented, 'dijagram-toka'), plainFlow);
  assert.deepEqual(readOk(flow.replace('"pocetak"', '"Početak"').replace('"odluka"', '"ODLUKA"'), 'dijagram-toka'), plainFlow);
  assert.match(Zapis.read(flow.replace('"odluka"', '"Oblak"'), 'dijagram-toka').errors[0], /ima oblik „Oblak”/);
  assert.equal(readOk(flow.replace('"Kraj"', '"a // b /* c */"'), 'dijagram-toka').nodes.some((n) => n.text === 'a // b /* c */'), true, 'komentar u tekstu ostaje tekst');
  for (const raw of [flow.replaceAll('"', "'"), 'Evo {zapisa}: ' + flow.replaceAll('"', "'"), flow.replace('"dijagram-toka"', "'dijagram-toka'")]) assert.match(Zapis.read(raw, 'dijagram-toka').errors[0], /jednostrukim navodnicima/);
  assert.match(Zapis.read('{ /* ' + flow.slice(1), 'dijagram-toka').errors[0], /prekinut/);
  const start = performance.now();
  for (const bad of ['{/*'.repeat(13000), '{//'.repeat(13000), '{' + '/**/'.repeat(9900), '{ '.repeat(19000), "{'".repeat(19000)]) assert.equal(Zapis.read(bad, 'dijagram-toka').ok, false);
  assert.ok(performance.now() - start < 2000, 'čitanje je linearno');
});

// Primijeni izmjenu natpisa kako to radi platno.
const DUGO = 'Prijestolonasljednikovičin najneprilagođeniji postupak ponovne provjere uvjeta za izlazak na izmišljeni ispit prije isteka roka, uz pisano obrazloženje i potvrdu';
const change = (log, id, next) => { const at = log.at(-1).at + 1; return [...log, ...plain(Raspored.edit(Board.visible(log), id, next, measure)).map((e) => ({ ...e, at, batch: 'i' + at }))]; };
const shown = (log) => [...Board.visible(log)].map(([id, item]) => ({ id, item }));
test('izmjena u dug natpis: nijedan okvir ni veza ne prelaze preko susjeda, i nakon ručnog pomaka', () => {
  for (const kind of Object.keys(valjani)) {
    const first = plain(Ai.events(layout(readOk(valjani[kind], kind)), ai, 40, -25, 'skup', 1000));
    for (const { id, item } of shown(first).filter((r) => r.item.box)) {
      const log = change(first, id, { text: DUGO }), rows = shown(log); Board.check(log);
      neat(rows, kind + ' „' + item.text + '”'); assert.equal(rows.length, first.length); assert.ok(rows.every((r) => r.item.ai?.id === ai.id));
      const again = change(log, id, { text: item.text }); neat(shown(again), kind + ' natrag');
      // Student je pomaknuo element: njegov raspored ostaje, a okviri se i dalje ne preklapaju.
      const other = shown(first).find((r) => r.item.box && r.id !== id), moved = [...first, { id: other.id, op: 'move', at: 1001, item: { x: other.item.x - 4000, y: other.item.y, k: 1, r: 0 } }];
      const boxes = shown(change(moved, id, { text: DUGO })).filter((r) => r.item.box);
      for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(!overlap(boxOf(a.item), boxOf(b.item)), `${kind}: „${a.item.text}” i „${b.item.text}”`);
    }
  }
  const flow = plain(Ai.events(layout(readOk(valjani['dijagram-toka'], 'dijagram-toka')), ai, 0, 0, 'skup', 1000)), link = shown(flow).find((r) => r.item.label);
  const long = change(flow, link.id, { label: 'natpis veze koji je znatno dulji od prvog i treba mjesta' }); neat(shown(long), 'natpis veze');
  assert.match(Board.visible(long).get(link.id).label, /znatno dulji/);
});

test('dodir pogađa okvir na kojem je prst, a ne vezu u blizini', () => {
  const box = (y) => ({ kind: 'text', x: 0, y, w: 60, h: 20, k: 1, r: 0, text: 'a', box: {} });
  const link = { kind: 'line', x: 0, y: 30, w: 1, h: 40, k: 1, r: 0, link: { from: 'a', to: 'b' }, points: [[0, -20, 1, 0], [0, 20, 1, 0]] };
  const items = new Map([['a', box(0)], ['b', box(60)], ['veza', link]]);
  assert.equal(Board.hit(items, 0, 0, 20), 'a'); assert.equal(Board.hit(items, 0, 60, 20), 'b');
  assert.equal(Board.hit(items, 0, 30, 20), 'veza'); assert.equal(Board.hit(items, 8, 30, 10), 'veza'); assert.equal(Board.hit(items, 200, 30, 10), '');
});

test('naslov od 100 emojija prolazi i čitanje i platno, a 101 ne prolazi nigdje', () => {
  const zapis = (n) => { const z = JSON.parse(valjani['dijagram-toka']); z.naslov = '\u{1F4D8}'.repeat(n); return JSON.stringify(z); };
  const dodaj = (title) => Ai.events(layout(readOk(valjani['dijagram-toka'], 'dijagram-toka')), { id: 'n', tool: 'T', at: 1, prompt: 'x', title }, 0, 0, 'g', 1);
  for (const n of [60, 100]) { const d = readOk(zapis(n), 'dijagram-toka'); assert.equal([...d.title].length, n); assert.doesNotThrow(() => Board.check(dodaj(d.title))); }
  assert.equal(Zapis.read(zapis(101), 'dijagram-toka').ok, false);
  assert.throws(() => Board.check(dodaj('\u{1F4D8}'.repeat(101)))); assert.throws(() => Board.check(dodaj('a'.repeat(101))));
});
