// Crteži uz AI alat, dio 2 (P-091): električna shema i nosač u postojećim studijima.
// Očekivane vrijednosti izračunate su ručno iz Ohmova i Kirchhoffovih zakona te uvjeta ravnoteže, ne iz studija.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';
import { krugovi, nosaci, neispravneSheme, neispravniProracuni } from './fixtures/ai/odgovori.mjs';

const { ctx, exports } = loadModules();
const Zapis = exports.crtezzapis, Studio = exports.crtezstudio, Board = run(ctx, 'Board'), Pro10 = run(ctx, 'Pro10');
const Krug = Pro10.get('circuit'), Greda = Pro10.get('beams'), Nosaci = run(ctx, 'Nosaci'), PRESETS = run(ctx, 'NosaciPostupak.PRESETS');
const plain = (v) => JSON.parse(JSON.stringify(v));
const readOk = (raw, kind) => { const r = Zapis.read(raw, kind); assert.ok(r.ok, JSON.stringify(r.errors)); return r.drawing; };
const circuit = (raw) => Studio.circuit(readOk(raw, 'elektricna-shema'), Krug, { budget: 60000 });
const beam = (raw) => Studio.beam(readOk(raw, 'shema-nosaca'), Greda, { solve: Nosaci.solve, PRESETS });
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} umjesto ${b}`);

test('krug: struje odgovaraju ručnom proračunu, a shema je uredna', async () => {
  // Paralelno 220 i 330 je 132 Ω.
  const Rp = 220 * 330 / 550;
  // Most, metoda čvorova: G·U = I za čvorove B i C, uz A = 10 V.
  const b11 = 1 / 100 + 1 / 200 + 1 / 500, c22 = 1 / 300 + 1 / 400 + 1 / 500, m = -1 / 500, i1 = 10 / 100, i2 = 10 / 300;
  const det = b11 * c22 - m * m, UB = (i1 * c22 - m * i2) / det, UC = (b11 * i2 - m * i1) / det;
  // Dva izvora: jedan čvor, U = (12/100 + 6/100) / (1/100 + 1/100 + 1/50).
  const U = (0.12 + 0.06) / 0.04;
  const want = {
    serija: { V: 9 / 300, R: [9 / 300, 9 / 300] },
    mjesovito: { V: 12 / (100 + Rp), R: [12 / (100 + Rp), 12 * Rp / (100 + Rp) / 220, 12 * Rp / (100 + Rp) / 330] },
    most: { V: (10 - UB) / 100 + (10 - UC) / 300, R: [(10 - UB) / 100, UB / 200, (10 - UC) / 300, UC / 400, Math.abs(UB - UC) / 500] },
    dvaIzvora: { V: (12 - U) / 100, R: [(12 - U) / 100, (6 - U) / 100, U / 50] },
    sklopka: { V: 9 / 220, R: [], L: 9 / 220 },
    strujni: { V: 5 / 100, R: [5 / 100, 0.02] },
  };
  for (const [name, w] of Object.entries(want)) {
    const r = await circuit(krugovi[name]);
    assert.ok(!r.errors, name + ': ' + r.errors); assert.equal(r.clean, true, name + ' je uredan');
    assert.ok(Krug.valid(r.state));
    const res = Krug.solve(r.state), of = (t) => r.state.parts.flatMap((p, i) => p.type === t ? [Math.abs(res.readings[i].amp)] : []);
    near(of('V')[0], w.V, name + ' izvor'); w.R.forEach((v, i) => near(of('R')[i], v, `${name} R${i + 1}`)); if (w.L) near(of('L')[0], w.L, name + ' L1');
  }
});

test('krug: svaki priključak spojen je samo sa svojim čvorom, a isti odgovor daje istu shemu', async () => {
  for (const raw of Object.values(krugovi)) {
    const d = readOk(raw, 'elektricna-shema'), { state } = await circuit(raw);
    const root = state.parts.flatMap((_, i) => [2 * i, 2 * i + 1]), find = (k) => root[k] === k ? k : find(root[k]);
    for (const [a, b] of state.wires) root[find(a)] = find(b);
    const sorted = [...d.parts].sort((a, b) => (b.type === 'V') - (a.type === 'V')), node = new Map();
    sorted.forEach((p, i) => Studio.pins(p, i).forEach(([k, n]) => { if (!node.has(n)) node.set(n, find(k)); assert.equal(node.get(n), find(k), 'priključci čvora ' + n); }));
    assert.equal(new Set(node.values()).size, node.size, 'različiti čvorovi ostaju odvojeni');
    assert.deepEqual(plain((await circuit(raw)).state), plain(state));
  }
});

test('nosač: reakcije odgovaraju uvjetima ravnoteže', () => {
  const at = (name) => { const r = beam(nosaci[name]); assert.ok(!r.errors, name + ': ' + r.errors); return { r, res: Nosaci.solve(r.state) }; };
  const of = (res, i) => res.reactions.find((q) => q.i === i);
  // Raspon 6 m, 10 kN/m i 12 kN na 2 m: A = 30 + 12·4/6 = 38, B = 34.
  let { r, res } = at('prosta'); near(of(res, 0).y, 38, 'A'); near(of(res, 2).y, 34, 'B');
  assert.ok(r.list.some((t) => /u odgovoru „F”/.test(t)), 'naziv iz odgovora stoji uz oznaku studija');
  assert.ok(r.results.some((t) => t === 'Reakcija u A: okomito 38 kN'), r.results.join('; '));
  // Konzola, trokut od 9 kN/m u uklještenju do 0: rezultanta 13,5 kN na 1 m, moment 13,5 kNm. Štap je zadan obrnuto.
  ({ r, res } = at('konzola')); near(of(res, 0).y, 13.5, 'konzola'); near(Math.abs(of(res, 0).m), 13.5, 'moment'); assert.equal(r.state.members[0].n, 'IPE 200');
  // Gerberov nosač: G-C nosi 12 u C i 12 u zglobu; A = -12·1,5/5 = -3,6, B = 15,6.
  ({ res } = at('gerber')); near(of(res, 4).y, 12, 'C'); near(of(res, 0).y, -3.6, 'A'); near(of(res, 1).y, 15.6, 'B');
  // Moment 8 kNm suprotno od kazaljke na rasponu 4 m: par sila 2 kN, A gore, B dolje.
  ({ res } = at('moment')); near(of(res, 0).y, 2, 'A'); near(of(res, 1).y, -2, 'B');
});

test('sheme: neispravni odgovori i neizračunljivi sklopovi daju razumljivu poruku', async () => {
  for (const [name, kind, raw, want] of neispravneSheme) { const r = Zapis.read(raw, kind); assert.equal(r.ok, false, name); assert.match(r.errors.join('\n'), want, name); }
  for (const [name, kind, raw, want] of neispravniProracuni) { const r = await (kind === 'elektricna-shema' ? circuit(raw) : beam(raw)); assert.ok(r.errors, name); assert.match(r.errors.join('\n'), want, name); assert.ok(Zapis.correction(kind, r.errors).length > 60); }
});

test('sheme: svaka vrsta JSON vrijednosti u svakom polju daje odgovor, nikad iznimku', async () => {
  const values = ['null', 'true', '0', '-1', '1e400', '""', '"x"', '{}', '{"id":"A"}', '[]', '[{}]', '"__proto__"', '"constructor"'];
  let count = 0;
  for (const [kind, raw] of [['elektricna-shema', krugovi.mjesovito], ['elektricna-shema', krugovi.sklopka], ['shema-nosaca', nosaci.gerber], ['shema-nosaca', nosaci.konzola]]) {
    const walk = async (node, path) => {
      if (path.length) for (const value of values) {
        const copy = JSON.parse(raw); let at = copy; for (const k of path.slice(0, -1)) at = at[k]; at[path.at(-1)] = '@@';
        const r = Zapis.read(JSON.stringify(copy).replace('"@@"', value), kind); count++;
        const errors = r.ok ? (kind === 'elektricna-shema' ? Studio.wrong(r.drawing) : Studio.beam(r.drawing, Greda, { solve: Nosaci.solve, PRESETS }).errors || []) : r.errors;
        assert.ok(r.ok || errors.length); for (const e of errors) assert.ok(typeof e === 'string' && e && !/undefined|NaN|\[object/.test(e), `${path} = ${value}: ${e}`);
      }
      if (node && typeof node === 'object') for (const k of Object.keys(node)) await walk(node[k], [...path, k]);
    };
    await walk(JSON.parse(raw), []);
  }
  assert.ok(count > 1500, String(count));
});

test('neprijateljski odgovori: oznake i kôd se odbijaju, a nazivi iz prototipa ostaju običan tekst', async () => {
  const E = 'elektricna-shema', B = 'shema-nosaca', k = JSON.parse(krugovi.serija), n = JSON.parse(nosaci.prosta);
  const put = (o, fn) => { const q = structuredClone(o); fn(q); return JSON.stringify(q); };
  const refused = [
    [E, put(k, (q) => { q.naslov = '<script>alert(1)</script>'; })], [E, put(k, (q) => { q.naslov = 'javascript:alert(1)'; })],
    [E, put(k, (q) => { q.elementi[1].id = '<img src=x>'; })], [E, put(k, (q) => { q.elementi[1].do = '<b>'; })],
    [E, put(k, (q) => { q.elementi[1].vrsta = 'toString'; })], [E, krugovi.serija.replace('"naslov"', '"__proto__": {"a": 1}, "naslov"')],
    [E, put(k, (q) => { q.elementi[1].jedinica = 'mV'; })], [E, put(k, (q) => { q.elementi[1].iznos = '1 k'; })],
    [E, put(k, (q) => { q.elementi[1].iznos = '0x10'; })], [E, put(k, (q) => { q.elementi[1].iznos = 'Infinity'; })],
    [E, krugovi.serija.replace('"iznos": 100', '"iznos": 1e400')], [E, krugovi.serija.replace('"iznos": 100', '"iznos": NaN')],
    [E, 'x'.repeat(5e6)], [E, '{'.repeat(39999)], [E, '{"ductura":' + '['.repeat(30000)], [E, '{"a'.repeat(10000)],
    [B, put(n, (q) => { q.cvorovi[0].id = '<svg/onload=1>'; })], [B, put(n, (q) => { q.cvorovi[1].x = 2000; })],
    [B, put(n, (q) => { q.stapovi[0].presjek = '<img src=x>'; })], [B, put(n, (q) => { q.stapovi[0].presjek = 'I'.repeat(30000); })],
    [B, put(n, (q) => { q.opterecenja[2].iznos = '12 kN'; })], [B, put(n, (q) => { q.opterecenja[2].smjer = 270; })],
  ];
  for (const [kind, raw] of refused) {
    const r = Zapis.read(raw, kind);
    assert.equal(r.ok, false, raw.slice(0, 80)); assert.ok(r.errors.every((t) => typeof t === 'string' && t.length < 600), raw.slice(0, 80));
  }
  // Naziv čvora ili elementa smije biti i „__proto__”: ostaje tekst, a u stanje studija ne ulazi.
  const made = await circuit(put(k, (q) => { q.elementi[1].id = 'constructor'; q.elementi[1].do = q.elementi[2].od = '__proto__'; }));
  assert.ok(!made.errors, String(made.errors)); near(Math.abs(Krug.solve(made.state).readings[0].amp), 9 / 300, 'struja');
  assert.deepEqual(Object.keys(plain(made.state)).sort(), ['parts', 'selected', 'wires']);
  for (const p of made.state.parts) { assert.deepEqual(Object.keys(p).sort(), ['n', 'r', 'type', 'x', 'y']); assert.ok([p.n, p.r, p.x, p.y].every(Number.isFinite)); }
  const girder = beam(put(n, (q) => { q.cvorovi[0].id = q.stapovi[0].od = q.opterecenja[0].od = '__proto__'; }));
  assert.ok(!girder.errors, String(girder.errors)); assert.ok(!JSON.stringify(girder.state).includes('__proto__'));
  assert.equal(run(ctx, '({}).type'), undefined);
});

test('krug: dio bez puta za istosmjernu struju ne spominje sklopku koje nema', async () => {
  // Grana iza dva kondenzatora nema put za istosmjernu struju, a sklopke u krugu nema.
  const r = await circuit(JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', elementi: [{ id: 'V1', vrsta: 'izvor', iznos: 9, od: 'A', do: '0' }, { id: 'R1', vrsta: 'otpornik', iznos: 10, od: 'A', do: '0' }, { id: 'C1', vrsta: 'kondenzator', iznos: 1e-6, od: 'A', do: 'B' }, { id: 'R2', vrsta: 'otpornik', iznos: 20, od: 'B', do: 'C' }, { id: 'C2', vrsta: 'kondenzator', iznos: 1e-6, od: 'C', do: '0' }] }));
  assert.ok(!r.errors, String(r.errors));
  assert.ok(r.results.some((t) => /^R2: napon se ne može odrediti/.test(t)), r.results.join('; ')); assert.doesNotMatch(r.results.join(), /sklopk/);
});

test('granice vrijednosti iste su kao u studiju Elektrotehnika', () => {
  for (const [name, [type, min, max]] of Object.entries(Zapis.PARTS)) {
    if (type === 'S') continue;
    const ok = (n) => Krug.valid({ parts: [{ type: 'V', x: 72, y: 186, r: 0, n: type === 'V' ? n : 9 }, ...(type === 'V' ? [] : [{ type, x: 180, y: 74, r: 0, n }])], wires: [], selected: 0 });
    assert.ok(ok(min) && ok(max), name); assert.ok(!ok(min * 0.99) && !ok(max * 1.01), name + ' izvan granica');
  }
});

test('slaganje se može prekinuti, a premalo vremena daje poštenu oznaku', async () => {
  // Pet čvorova, svaki spojen sa svakim: takva shema ne može biti bez križanja, pa posao traje dovoljno dugo za prekid.
  const pairs = ['AB', 'BC', 'CD', 'D0', 'AC', 'BD', 'AD', 'B0', 'C0'], raw = JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', elementi: [{ id: 'V1', vrsta: 'izvor', iznos: 9, od: 'A', do: '0' }, ...pairs.map(([a, b], i) => ({ id: 'R' + (i + 1), vrsta: 'otpornik', iznos: 10 + i, od: a, do: b }))] });
  const d = readOk(raw, 'elektricna-shema');
  assert.equal(await Studio.circuit(d, Krug, { pause: async () => false, budget: 60000 }), null);
  const r = await Studio.circuit(d, Krug, { budget: 0 });
  assert.ok(!r.errors, String(r.errors)); assert.equal(r.clean, false); assert.ok(Krug.valid(r.state));
});

test('podrijetlo: na svakom koraku studija, upit samo na prvom, a zapis i sažimanje ga čuvaju', async () => {
  const { state } = await circuit(krugovi.serija), Papers = run(ctx, 'Papers'), Compact11 = run(ctx, 'Compact11');
  const ai = { id: 'g', tool: 'Izmišljeni alat', at: 1700000000000, prompt: 'Složeni upit', title: 'Krug' }, light = { id: 'g', tool: ai.tool, at: ai.at };
  const rows = [Pro10.record('circuit', state, 'Umetnuto uz AI alat', 1, 'start'), Pro10.record('circuit', state, 'Izmjena', 1)];
  rows[0].media.ai = [ai]; rows[1].media.ai = [light];
  const d = { name: 'Izmišljeno', strokes: rows, body: '', edits: [] };
  const back = plain(Compact11.unpack(plain(Compact11.pack(Papers.pack(d)))));
  assert.deepEqual(back, plain(Papers.pack(d))); Papers.validate(run(ctx, 'structuredClone')(back));
  assert.deepEqual(plain(Board.fill(d, rows[1].media.ai)), [ai]); assert.equal(Board.prompts(d), 1); assert.equal(Board.fill(d, undefined), null);
  // Slika lista (paket, Word, platno) i varijanta od kasnijeg koraka nose isti upit i naslov.
  assert.deepEqual(plain(Board.sheetOrigins(rows)), [ai]);
  const branch = Pro10.fork(d, rows[1]);
  assert.deepEqual(plain(Board.fill(branch, branch.strokes[1].media.ai)), [ai]);
  // Potez ili gumica povrh sheme ne uklanjaju izjavu lista, ni upit zapisan na prvom koraku.
  const drawn = [...rows, { sheet: 1, tool: 'eraser', w: 9, c: 1, p: [[0, 0, 0, 1]] }];
  assert.deepEqual(plain(Board.fill(d, Board.sheetOrigins(drawn))), [ai]);
});

test('podrijetlo: tekstni izvozi studija nose oznaku, a naziv alata ne može zatvoriti komentar ni ćeliju', async () => {
  const Studiji = run(ctx, 'Studiji'), saved = [];
  ctx.__spremi = (b, name) => saved.push([name, b]); run(ctx, 'globalThis.download=(b,n)=>__spremi(b,n)');
  const ai = [{ id: 'g', tool: 'Alat */ int x; "=1"', at: 1700000000000 }];
  const made = await circuit(krugovi.serija), girder = beam(nosaci.prosta);
  for (const [mode, id, state] of [['circuit', 'circuit', made.state], ['circuit', 'circuit-spice', made.state], ['beams', 'beams', girder.state]]) {
    const bare = structuredClone(plain(state)), before = saved.length;
    Studiji.exportState(id, bare); const clean = await saved[before][1].text(); assert.doesNotMatch(clean, /iz AI alata/, id);
    Pro10.sign(state, ai); Studiji.exportState(id, state); const text = await saved[before + 1][1].text();
    assert.match(text, /navedeno: iz AI alata/, id); assert.equal(text.replace(/^.*navedeno: iz AI alata.*\r?\n/m, '').trim(), clean.trim(), id + ': ostalo je isto');
    assert.doesNotMatch(text.match(/^.*navedeno.*$/m)[0].replace(/^\/\* | \*\/$|^\* /g, ''), /[*/;"]/, id);
    assert.ok(Pro10.valid(mode, state));
  }
});

test('krug: strujni izvor bez zatvorenog puta vraća poruku, a ne shemu koja ga preskače', async () => {
  const part = (id, vrsta, od, to, more) => ({ id, vrsta, od, do: to, ...more });
  const base = [part('V1', 'izvor', 'A', '0', { iznos: 9 }), part('R1', 'otpornik', 'A', '0', { iznos: 100 })];
  const amp = (id, od, to, iznos) => part(id, 'strujni-izvor', od, to, { iznos });
  const raw = (rows) => JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', elementi: [...base, ...rows] });
  for (const rows of [
    [amp('I1', 'B', '0', 0.01), part('S1', 'sklopka', 'B', 'A', { stanje: 'otvorena' })],
    [amp('I1', 'B', '0', 0.01), part('C1', 'kondenzator', 'B', 'A', { iznos: 1e-6 })],
    [amp('I1', 'B', '0', 0.01), amp('I2', 'B', '0', 0.02)],
  ]) assert.match((await circuit(raw(rows))).errors.join(' '), /„I1” nema zatvoren put/);
  const closed = await circuit(raw([amp('I1', 'B', '0', 0.01), part('S1', 'sklopka', 'B', 'A', { stanje: 'zatvorena' })]));
  assert.ok(!closed.errors, String(closed.errors));
});

test('sheme: oznake, poveznice, polja prototipa, predug unos i krive jedinice odbijaju se porukom', () => {
  const change = (raw, fn) => { const v = JSON.parse(raw); fn(v); return JSON.stringify(v); };
  for (const [kind, raw] of [['elektricna-shema', krugovi.serija], ['shema-nosaca', nosaci.prosta]]) {
    const list = kind === 'elektricna-shema' ? 'elementi' : 'cvorovi';
    const refused = (text, want) => { const r = Zapis.read(text, kind); assert.equal(r.ok, false, text.slice(0, 80)); assert.match(r.errors.join(' '), want); assert.ok(r.errors.length <= 7); };
    refused(change(raw, (v) => { v.naslov = '<img src=x onerror=alert(1)>'; }), /HTML oznaku/);
    refused(change(raw, (v) => { v.naslov = '<script>alert(1)</script>'; }), /HTML oznaku/);
    refused(change(raw, (v) => { v.naslov = 'javascript:alert(1)'; }), /poveznicu/);
    for (const key of ['__proto__', 'constructor', 'prototype', 'toString']) {
      refused(`{"${key}": {"ok": true},` + raw.slice(raw.indexOf('{') + 1), /nije dio zapisa/);
      refused(raw.replace(new RegExp(`("${list}"\\s*:\\s*\\[\\s*\\{)`), `$1"${key}": 1,`), /nije dio zapisa/);
    }
    assert.equal({}.ok, undefined);
    refused(raw + ' '.repeat(Zapis.MAX.input), /predug/);
    refused(change(raw, (v) => { v[list] = Array(1000).fill(v[list][0]); }), /predug|treba ih biti/);
  }
  const bad = (kind, raw, fn, want) => assert.match(Zapis.read(change(raw, fn), kind).errors.join(' '), want);
  for (const value of ['10 kΩ', '4,7', '1e3', 'Infinity', 'NaN']) bad('elektricna-shema', krugovi.serija, (v) => { v.elementi[1].iznos = value; }, /broj bez jedinice/);
  bad('elektricna-shema', krugovi.serija, (v) => { v.elementi[1].jedinica = 'kΩ'; }, /nije dio zapisa/);
  bad('shema-nosaca', nosaci.prosta, (v) => { v.cvorovi[1].x = '2 m'; }, /broj bez jedinice/);
  bad('shema-nosaca', nosaci.prosta, (v) => { v.stapovi[0].do = 'nema'; }, /takvog čvora nema/);
});

test('sheme: naslov crteža ne gubi se na kasnijim koracima kad je shema i na platnu', () => {
  const first = { id: 'g', tool: 'Alat', at: 1, prompt: 'upit', title: 'Izmišljeni nosač' }, later = { id: 'g', tool: 'Alat', at: 1 };
  const strokes = [{ media: { ai: [first] } }, { media: { ai: [later] } }];
  for (const board of [[], [{ item: { ai: { ...later, prompt: 'upit' } } }]]) {
    assert.deepEqual(plain(Board.fill({ strokes, board }, [later])), [first], 'platno: ' + board.length);
  }
});
