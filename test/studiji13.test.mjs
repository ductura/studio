// Studiji: oblikovanje jednadžbi i CSV za hrvatski Excel (P-064, P-069).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { Format13 } from '../src/js/podaci/format13.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f, extra = {}) => {
  const ctx = { module: { exports: {} }, ...extra };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', f), 'utf8'), ctx);
  return ctx.module.exports;
};
const F = Format13;

test('jednadžba: a=1, b=0, c=-2 daje "y = x² − 2"', () => {
  assert.equal(F.equation(0, 1, 0, -2), 'y = x² − 2');
});

test('jednadžba: 20 slučajeva bez 1x, 0x i "+ -"', () => {
  const cases = [
    [0, 1, 0, -2, 'y = x² − 2'], [0, 0.5, -1, -2, 'y = 0,5x² − x − 2'], [0, -1, 1, 0, 'y = −x² + x'],
    [0, 0, 0, 0, 'y = 0'], [0, 2, 3, 4, 'y = 2x² + 3x + 4'], [0, -2, -3, -4, 'y = −2x² − 3x − 4'],
    [0, 0, 3, 0, 'y = 3x'], [0, 0, 0, 5, 'y = 5'], [0, 0, -1, 0, 'y = −x'], [0, 1, 1, 1, 'y = x² + x + 1'],
    [0, 0.004, 0, 1, 'y = 1'], [0, 10, -10, 10, 'y = 10x² − 10x + 10'],
    [1, 2, -3, 0, 'y = 2x − 3'], [1, 1, 0, 0, 'y = x'], [1, 0, 4, 0, 'y = 4'], [1, -1, 0.5, 0, 'y = −x + 0,5'],
    [2, 1, 2, 0, 'y = sin(2x)'], [2, -2, 1, 1.5, 'y = −2 sin(x) + 1,5'], [2, 1, 0, 0, 'y = 0'], [2, 3, -1, -1, 'y = 3 sin(−x) − 1'],
  ];
  assert.equal(cases.length, 20);
  for (const [fn, a, b, c, want] of cases) {
    const got = F.equation(fn, a, b, c);
    if (fn === 2 && a === 3) { assert.match(got, /^y = 3 sin\(−x\) − 1$/); continue; }
    assert.equal(got, want, JSON.stringify([fn, a, b, c]));
    assert.ok(!/\b1x|\b0x|\+ −|\+ -/.test(got));
  }
});

test('LaTeX izvoz jednadžbe', () => {
  assert.equal(F.latex(0, 1, 0, -2), 'y = x^{2} - 2');
  assert.equal(F.latex(0, 0.5, 0, 0, 'f(x)'), 'f(x) = 0.5x^{2}');
});

test('nove vrste funkcija: zapis (eksponencijalna, logaritamska, kosinus)', () => {
  const cases = [
    [4, 2, 0.5, 1, 'y = 2e^(0,5x) + 1'], [4, 1, -1, 0, 'y = e^(−x)'], [4, -1, 1, 0, 'y = −e^(x)'],
    [4, 3, 0, 2, 'y = 5'], [4, 0, 2, 2, 'y = 2'],
    [5, 1, 0, 0, 'y = ln(x)'], [5, 2, 2, 0, 'y = 2 ln(x + 2)'], [5, -1, -2, 1.5, 'y = −ln(x − 2) + 1,5'], [5, 0, 1, 3, 'y = 3'],
    [6, 1, 1, 0, 'y = cos(x)'], [6, -2, 0.5, 1, 'y = −2 cos(0,5x) + 1'], [6, 0, 1, 0, 'y = 0'],
  ];
  for (const [fn, a, b, c, want] of cases) assert.equal(F.equation(fn, a, b, c), want, JSON.stringify([fn, a, b, c]));
});

test('nove vrste funkcija: vrijednosti i područje definicije', () => {
  const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + ' != ' + y);
  close(F.value(4, 2, 0.5, 1, 2), 2 * Math.E + 1);
  close(F.value(5, 2, 2, 0, 1), 2 * Math.log(3));
  close(F.value(6, 2, 1, 1, Math.PI), -1);
  assert.ok(Number.isNaN(F.value(5, 1, 2, 0, -2)), 'logaritam: x = -b nije definiran');
  assert.ok(Number.isNaN(F.value(5, 1, 2, 0, -5)), 'logaritam: izvan područja');
  assert.ok(Number.isNaN(F.value(4, 10, 10, 0, 1000)), 'preljev je nedefiniran, ne beskonačan');
  assert.equal(F.domain(5, 2), 'x > −2');
  assert.equal(F.domain(5, -2), 'x > 2');
  assert.equal(F.domain(0, 2), '');
});

test('stare vrste funkcija: vrijednosti kao prije P-064', () => {
  for (const x of [-10, -2.5, 0, 0.3, 7]) {
    assert.equal(F.value(0, 1.5, -2, 3, x), 1.5 * x * x + -2 * x + 3);
    assert.equal(F.value(1, 1.5, -2, 3, x), 1.5 * x + -2);
    assert.equal(F.value(2, 1.5, -2, 3, x), 1.5 * Math.sin(-2 * x) + 3);
  }
  assert.ok(Number.isNaN(F.value(3, 1, 1, 1, 0)));
});

test('LaTeX izvoz: nove vrste funkcija', () => {
  assert.equal(F.latex(4, 2, 0.5, 1, 'f(x)'), 'f(x) = 2e^{0.5x} + 1');
  assert.equal(F.latex(4, 1, -1, 0), 'y = e^{-x}');
  assert.equal(F.latex(5, -1, -2, 1.5, 'f(x)'), 'f(x) = -\\ln(x - 2) + 1.5');
  assert.equal(F.latex(6, 2, 1, 0), 'y = 2 \\cos(x)');
  assert.equal(F.latex(2, 2, 1, 1.5), 'y = 2 \\sin(x) + 1.5');
});

test('CSV: BOM, točka-zarez, decimalni zarez, CRLF', () => {
  const out = F.csv(['Mjesec', 'Iznos'], [[1, 1234.5], [2, -0.004], [3, 'a;b'], [4, '=SUM(A1)']]);
  assert.ok(out.startsWith('\ufeffMjesec;Iznos\r\n'));
  const lines = out.slice(1).split('\r\n');
  assert.equal(lines[1], '1;1234,5');
  assert.equal(lines[2], '2;0');
  assert.equal(lines[3], '3;"a;b"');
  assert.equal(lines[4], "4;'=SUM(A1)");
  assert.ok(lines.every((l, i) => i >= 5 || !l.includes('.')));
});

test('ekonomija izvozi CSV samo jednom (fields10.js) s razdjelnikom ; i do 36 razdoblja se prihvaća', () => {
  const src = readFileSync(join(root, 'src', 'js', 'fields10.js'), 'utf8');
  assert.match(src, /arr\(s\.rows,36/);
  assert.doesNotMatch(src, /join\(','\)/);
  const labs = readFileSync(join(root, 'src', 'js', 'labs.js'), 'utf8');
  assert.match(src, /Format13\.csv/);
  assert.equal((src.match(/Plan-radionice\.csv/g) || []).length, 1);
  assert.doesNotMatch(labs, /Format13\.csv|Scenariji\.csv/);
});

test('arhitektura: obilazak ne prolazi kroz zid, a kroz vrata prolazi (P-059)', () => {
  const eng = load('engineering10.js', { registerStudio10() {} });
  const s = eng.arch.initial();
  Object.assign(s, { inside: true, x: 0, y: -2360, z: 1550 });
  // Prema stražnjem zidu: zaustavlja se ispred zida (y < 2760 - 250).
  let p = { ...s };
  for (let i = 0; i < 40; i++) { [p.x, p.y] = eng.walk(p, p.x, p.y + 340); }
  assert.ok(p.y < 2760 && p.y > 2000, 'y=' + p.y);
  // Prema desnom zidu
  p = { ...s };
  for (let i = 0; i < 40; i++) { [p.x, p.y] = eng.walk(p, p.x + 340, p.y); }
  assert.ok(p.x < 3960 && p.x > 3300, 'x=' + p.x);
  // Kroz vrata u prednjem zidu (x u [-560, 540]) prema van
  p = { ...s };
  for (let i = 0; i < 12; i++) { [p.x, p.y] = eng.walk(p, p.x, p.y - 340); }
  assert.ok(p.y < -3000, 'kroz vrata y=' + p.y);
  // Pored vrata (x=2000) kroz prednji zid ne
  p = { ...s, x: 2000 };
  for (let i = 0; i < 12; i++) { [p.x, p.y] = eng.walk(p, p.x, p.y - 340); }
  assert.ok(p.y > -2760 + 200, 'kroz zid y=' + p.y);
  // Klizanje uz zid: kosi pomak ne zaglavljuje
  p = { ...s, y: 2400 };
  [p.x, p.y] = eng.walk(p, p.x + 340, p.y + 340);
  assert.ok(p.x === 340 && p.y === 2400);
  // Iznad krova nema sudara
  p = { ...s, z: 5000, y: 2700 };
  assert.deepEqual([...eng.walk(p, 0, 3300)], [0, 3300]);
  // Stari zapis unutar zida ostaje pomičan
  p = { ...s, y: 2850 };
  assert.deepEqual([...eng.walk(p, 0, 2900)], [0, 2900]);
});

test('likovna: plava i žuta daju zelenkast ton (pigment), svjetlo ostaje RGB (P-060)', () => {
  const mix = F.mixPigment('#0000ff', '#ffff00', 50);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(mix.slice(i, i + 2), 16));
  assert.ok(g > r + 40 && g > b + 40, mix);
  assert.equal(F.mixPigment('#e55842', '#e55842', 37), '#e55842');
  assert.equal(F.mixPigment('#fff1bf', '#e55842', 0), '#fff1bf');
  assert.equal(F.mixLight('#000000', '#ffffff', 50), '#808080');
  assert.equal(F.mixLight('#102030', '#102030', 0), '#102030');
});

test('elektrotehnika: dva izvora daju struje kao referentni proračun, SPICE netlista (P-061)', () => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  // Referenca: V1=10 V (lijevo), V2=4 V (desno), R1=100 Ω, R2=200 Ω, R3=300 Ω (sredina).
  // Čvor A spojen V1+ preko R1, čvor B V2+ preko R2, A i B preko R3? Jednostavnije: dva izvora u petlji s R1,R2:
  // struja u petlji I = (10-4)/(100+200)=0,02 A; napon na R1 = 2 V.
  const p = (type, n) => ({ type, x: 100, y: 100, r: 0, n });
  const s = {
    parts: [p('V', 10), p('R', 100), p('R', 200), p('V', 4)], selected: 0,
    // pinovi: V1 (0 minus,1 plus), R1 (2,3), R2 (4,5), V2 (6 minus, 7 plus)
    // V1+ -> R1; R1 -> R2; R2 -> V2+; V2- -> V1- (masa)
    wires: [[1, 2], [3, 4], [5, 7], [6, 0]],
  };
  const r = sig.solve(s);
  assert.equal(r.short, false);
  assert.ok(Math.abs(r.currents[0] - 0.02) < 1e-9, 'I1=' + r.currents[0]);
  assert.ok(Math.abs(r.currents[3] + 0.02) < 1e-9, 'I2=' + r.currents[3]);
  assert.ok(Math.abs(r.readings[1].u - 2) < 1e-9 && Math.abs(r.readings[2].u - 4) < 1e-9);
  // Dvije grane na zajedničku masu: V1=10 s R1=100, V2=5 s R2=50 -> 0,1 A svaka
  const t = { parts: [p('V', 10), p('R', 100), p('V', 5), p('R', 50)], selected: 0,
    wires: [[1, 2], [3, 0], [4, 0], [5, 6], [7, 0]] };
  const q = sig.solve(t);
  assert.ok(Math.abs(q.currents[0] - 0.1) < 1e-9 && Math.abs(q.currents[2] - 0.1) < 1e-9, JSON.stringify(q.currents));
  // Protuslovni izvori paralelno (10 V i 5 V na istim čvorovima): kratki spoj/proturječje
  const bad = { parts: [p('V', 10), p('V', 5)], selected: 0, wires: [[0, 2], [1, 3]] };
  assert.equal(sig.solve(bad).short, true);
  // Jedan izvor kao prije: dijelilo napona
  const one = { parts: [p('V', 9), p('R', 100), p('R', 200)], selected: 0, wires: [[1, 2], [3, 4], [5, 0]] };
  const o = sig.solve(one);
  assert.ok(Math.abs(o.currents[0] - 0.03) < 1e-9 && Math.abs(o.volts[3] - 6) < 1e-9);
  assert.ok(sig.validDC(s) && sig.validDC(one));
  const net = sig.netlist(s);
  assert.match(net, /^V1 N\d 0 DC 10$/m);
  assert.match(net, /\.op\n\.end\n$/);
  assert.equal((net.match(/^V\d/gm) || []).length, 2);
});

test('elektrotehnika: strujni izvor, kondenzator (prekid) i zavojnica (kratki spoj) u DC-u (P-061)', (t) => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  const p = (type, n) => ({ type, x: 100, y: 100, r: 0, n });
  // V1=10 V preko R1=100 u čvor A; u A: R2=400 prema masi, strujni izvor 10 mA prema A, kondenzator A-masa,
  // zavojnica u nizu s R3=50 prema masi. Referenca: Va (1/100+1/400+1/50) = 10/100 + 0,01 -> Va = 44/13 V.
  const s = {
    parts: [p('V', 10), p('R', 100), p('R', 400), p('A', 0.01), p('C', 1e-6), p('H', 1e-3), p('R', 50)], selected: 0,
    wires: [[1, 2], [3, 4], [5, 0], [6, 0], [7, 3], [8, 3], [9, 0], [10, 3], [11, 12], [13, 0]],
  };
  const va = 44 / 13, r = sig.solve(s);
  assert.ok(sig.validDC(s));
  assert.equal(r.short, false);
  assert.ok(Math.abs(r.volts[3] - va) < 1e-9, 'Va=' + r.volts[3]);
  assert.ok(Math.abs(r.currents[0] - (10 - va) / 100) < 1e-9, 'I1=' + r.currents[0]);
  assert.ok(Math.abs(r.currents[3] - 0.01) < 1e-12, 'strujni izvor daje zadanu struju');
  assert.ok(Math.abs(r.currents[5] - va / 50) < 1e-9, 'struja zavojnice=' + r.currents[5]);
  assert.equal(r.readings[4].amp, 0, 'kondenzator ne vodi istosmjernu struju');
  assert.ok(Math.abs(r.readings[4].u - va) < 1e-9, 'napon kondenzatora');
  assert.ok(Math.abs(r.readings[5].u) < 1e-9 && Math.abs(r.readings[6].u - va) < 1e-9, 'zavojnica nema pad napona');
  // Kondenzator u nizu s otpornikom prekida granu: struja izvora je nula, otpornik nema pad napona
  const open = { parts: [p('V', 5), p('C', 1e-6), p('R', 100)], selected: 0, wires: [[1, 2], [3, 4], [5, 0]] };
  const o = sig.solve(open);
  assert.equal(o.short, false);
  assert.equal(o.current, 0);
  assert.ok(Math.abs(o.readings[2].u) < 1e-12);
  // Zavojnica paralelno s izvorom je kratki spoj, zavojnica koja premošćuje otpornik ga isključuje
  assert.equal(sig.solve({ parts: [p('V', 5), p('H', 1e-3)], selected: 0, wires: [[0, 2], [1, 3]] }).short, true);
  const by = { parts: [p('V', 6), p('R', 100), p('R', 200), p('H', 1e-3)], selected: 0, wires: [[1, 2], [3, 4], [5, 0], [4, 7], [5, 6]] };
  const b = sig.solve(by);
  assert.ok(Math.abs(b.currents[0] - 0.06) < 1e-9, 'I=' + b.currents[0]);
  // Granice vrijednosti novih elemenata
  assert.ok(!sig.validDC({ ...s, parts: [...s.parts.slice(0, 4), p('C', 0), ...s.parts.slice(5)] }));
  assert.ok(!sig.validDC({ ...s, parts: [...s.parts.slice(0, 3), p('A', 11), ...s.parts.slice(4)] }));
  // SPICE: I n+ n- teče od n+ kroz izvor, C i L su stvarni elementi
  const net = sig.netlist(s);
  assert.match(net, /^I1 \S+ \S+ DC 0\.01$/m);
  assert.match(net, /^C1 \S+ \S+ 0\.000001$/m);
  assert.match(net, /^L1 \S+ \S+ 0\.001$/m);
  // C program daje iste napone i struje (ako postoji prevoditelj)
  if (spawnSync('cc', ['--version']).status !== 0) return t.skip('nema C prevoditelja');
  const dir = mkdtempSync(join(tmpdir(), 'krug-'));
  try {
    writeFileSync(join(dir, 'k.c'), sig.cProgram(s));
    const build = spawnSync('cc', ['-Wall', '-Werror', '-o', join(dir, 'k'), join(dir, 'k.c'), '-lm'], { encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr);
    const out = spawnSync(join(dir, 'k'), { encoding: 'utf8' }).stdout;
    const got = Object.fromEntries([...out.matchAll(/^(\S+) = (\S+) [VA]$/gm)].map((m) => [m[1], Number(m[2])]));
    assert.ok(Math.abs(got['U(N2)'] - va) < 1e-5, out);
    assert.ok(Math.abs(got['I(V1)'] - r.currents[0]) < 1e-5, out);
    assert.ok(Math.abs(got['I(V2)'] - r.currents[5]) < 1e-5, out);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('glazba: poravnanje na mrežu i uvoz MIDI-ja (P-062)', () => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  const q = sig.quantize([[0.07, 3, 0.9, 0], [1.46, 5, 0.1, 1], [2.26, 7, 1.6, 2]], 0.5);
  assert.deepEqual(JSON.parse(JSON.stringify(q)), [[0, 3, 1, 0], [1.5, 5, 0.5, 1], [2.5, 7, 1.5, 2]]);
  assert.equal(sig.quantize([[1.3, 0, 1, 0]], 0)[0][0], 1.3);
  // Povratni put: nastali MIDI se uvozi s istim bilješkama i tempom
  const m = sig.keyboard.initial();
  const back = sig.parseMidi(sig.toMidi(m));
  assert.equal(back.bpm, m.bpm);
  const want = m.notes.map(([t, p]) => [t, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const got = back.notes.map(([t, p]) => [t, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepEqual(got, want);
  assert.ok(sig.keyboard.valid({ bpm: back.bpm, instrument: 0, notes: back.notes }));
  assert.throws(() => sig.parseMidi(new Uint8Array(30)));
  // šest instrumenata je valjano, sedmi nije
  assert.ok(sig.keyboard.valid({ bpm: 90, instrument: 5, notes: [[0, 3, 1, 5]] }));
  assert.ok(!sig.keyboard.valid({ bpm: 90, instrument: 6, notes: [] }));
});

test('glazba: MIDI čuva svih šest podržanih instrumenata (P-062)', () => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  // Ista visina u različitim kanalima mora zadržati boju instrumenta.
  const notes = Array.from({ length: 6 }, (_, i) => [i < 3 ? 0 : 1, 0, 0.5, i]);
  const back = sig.parseMidi(sig.toMidi({ bpm: 120, notes }));
  assert.deepEqual(JSON.parse(JSON.stringify(back.notes)), notes);
  // Program vrijedi od početka note; nepoznati program vraća se na klavir.
  const track = [
    0, 0xc0, 24, 0, 0x90, 60, 84,
    48, 0xc0, 127, 48, 0x80, 60, 0,
    0, 0x90, 64, 84, 96, 0x80, 64, 0, 0, 0xff, 0x2f, 0,
  ];
  const head = [...Buffer.from('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, 0, 96];
  const body = [...Buffer.from('MTrk'), 0, 0, 0, track.length, ...track];
  assert.deepEqual(JSON.parse(JSON.stringify(sig.parseMidi(Uint8Array.from([...head, ...body])).notes)),
    [[0, 0, 1, 4], [1, 4, 1, 0]]);
});

test('glazba: MIDI format 1 dijeli program kanala među stazama prema vremenu (P-062)', () => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  const end = [0, 0xff, 0x2f, 0];
  const track = (events) => [...Buffer.from('MTrk'), 0, 0, 0, events.length + end.length, ...events, ...end];
  const header = [...Buffer.from('MThd'), 0, 0, 0, 6, 0, 1, 0, 3, 0, 96];
  const notes = track([0, 0x90, 60, 84, 0, 0x91, 62, 84, 96, 0x80, 60, 0, 0, 0x81, 62, 0,
    0, 0x90, 64, 84, 96, 0x80, 64, 0, 0, 0x90, 67, 84, 96, 0x80, 67, 0]);
  const first = track([0, 0xc0, 24, 96, 0xc0, 73]);
  const last = track([48, 0xc0, 33, 96, 0xc0, 127]);
  const result = sig.parseMidi(Uint8Array.from([...header, ...first, ...notes, ...last]));
  assert.deepEqual(JSON.parse(JSON.stringify(result.notes)), [[0, 0, 1, 4], [0, 2, 1, 0], [1, 4, 1, 1], [2, 7, 1, 0]]);
  const swapped = sig.parseMidi(Uint8Array.from([...header, ...notes, ...first, ...last]));
  assert.deepEqual(JSON.parse(JSON.stringify(swapped.notes)), [[0, 0, 1, 0], [0, 2, 1, 0], [1, 4, 1, 5], [2, 7, 1, 0]]);
  // The legacy parser accepts format 2 as independent tracks; keep its local program behavior.
  const independent = sig.parseMidi(Uint8Array.from([...header.slice(0, 9), 2, ...header.slice(10), ...first, ...notes, ...last]));
  assert.deepEqual(JSON.parse(JSON.stringify(independent.notes)), [[0, 0, 1, 0], [0, 2, 1, 0], [1, 4, 1, 0], [2, 7, 1, 0]]);
});
test('glazba: format 1, tempo, running status i VLQ u uvozu MIDI-ja; kompenzacija kašnjenja (P-062)', () => {
  const sig = load('signals10.js', { registerStudio10() {}, Studiji: { exporter() {}, program() {} } });
  const chunk = (tag, body) => [...Buffer.from(tag), 0, 0, 0, body.length, ...body];
  const head = [...Buffer.from('MThd'), 0, 0, 0, 6, 0, 1, 0, 2, 0, 96];
  const tempoTrack = chunk('MTrk', [0, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 0xff, 0x2f, 0]); // 60 BPM
  // C4 uključen, running status za E4, isključivanje s nultom brzinom (running status), pa nota nakon VLQ razmaka od 2 doba (3. doba)
  const notes = chunk('MTrk', [0, 0x90, 60, 100, 0, 64, 100, 0x60, 60, 0, 0, 64, 0, 0x81, 0x40, 0x43, 100, 0x81, 0x40, 0x43, 0, 0, 0xff, 0x2f, 0]);
  const m = sig.parseMidi(Uint8Array.from([...head, ...tempoTrack, ...notes]));
  assert.equal(m.bpm, 60);
  assert.deepEqual(JSON.parse(JSON.stringify(m.notes.map(([t, p, d]) => [t, p, d]))), [[0, 0, 1], [0, 4, 1], [3, 7, 2]]);
  assert.throws(() => sig.parseMidi(Uint8Array.from([...Buffer.from('RIFF'), ...new Array(40).fill(0)])));
  // kašnjenje 100 ms pri 120 BPM = 0,2 dobe unatrag, ali nikad prije početka
  assert.ok(Math.abs(sig.compensate(2, 0.1, 120, 0) - 3.8) < 1e-9);
  assert.equal(sig.compensate(0.05, 0.1, 120, 0), 0);
  assert.equal(sig.compensate(1, 0, 120, 8), 10);
});

test('grafički dizajn: formati papira i SVG u mjerilu (P-063)', () => {
  const va = load('visualarts10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const s = va.graphic.initial();
  assert.ok(va.graphic.valid(s));
  delete s.format; // stari zapis bez formata ostaje valjan
  assert.ok(va.graphic.valid(s));
  assert.ok(!va.graphic.valid({ ...s, format: 7 }));
  const a4 = va.board(1);
  assert.ok(Math.abs(a4.w / a4.h - 210 / 297) < 0.01 && a4.h === 360 && a4.x > 100);
  assert.equal(va.board(0).w, 600);
  const page = s.pages[0];
  const old = va.draw(page, null, -1, 0);
  assert.match(old, /^<svg [^>]*width="1200" height="720" viewBox="0 0 600 360"/);
  const svg = va.draw(page, null, -1, 1, '');
  assert.match(svg, /width="210mm" height="297mm"/);
  assert.match(va.draw(page, null, -1, 4, ''), /width="420mm" height="297mm"/);
  assert.match(va.draw(page, null, -1, 6, ''), /width="1920" height="1080"/);
  // novi fontovi su dopušteni, nepoznati nisu
  const t = structuredClone(s); t.pages[0].items[3].font = 4;
  assert.ok(va.graphic.valid(t));
  t.pages[0].items[3].font = 5;
  assert.ok(!va.graphic.valid(t));
});

test('grafički dizajn: formati papira, mjere i omjeri (P-063)', () => {
  const va = load('visualarts10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  assert.equal(va.formats.length, 7);
  for (let i = 0; i < va.formats.length; i++) {
    const b = va.board(i), [, rw, rh] = va.formats[i];
    assert.ok(b.w <= 600 && b.h <= 360 && (b.w === 600 || b.h === 360), 'papir popunjava platno: ' + i);
    assert.ok(Math.abs(b.w / b.h - rw / rh) < 0.01, 'omjer: ' + i);
    assert.ok(Math.abs(b.x * 2 + b.w - 600) < 0.02 && Math.abs(b.y * 2 + b.h - 360) < 0.02, 'središnje: ' + i);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(va.board(0))), { x: 0, y: 0, w: 600, h: 360 });
  assert.deepEqual(JSON.parse(JSON.stringify(va.board(5))), { x: 120, y: 0, w: 360, h: 360 });
  assert.deepEqual(JSON.parse(JSON.stringify(va.board(99))), { x: 0, y: 0, w: 600, h: 360 }); // nepoznat format = zadani
  // A3 i A4 imaju isti omjer, ali A3 je veći list: SVG nosi stvarnu mjeru
  assert.match(va.draw({ bg: '#fff', items: [] }, null, -1, 3, ''), /width="297mm" height="420mm"/);
});

test('grafički dizajn: ispis u mjerilu, @page ima veličinu papira (P-063)', () => {
  const va = load('visualarts10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  assert.match(va.printCss(1), /@page\{size:210mm 297mm;margin:0\}svg\{width:210mm;height:297mm;max-width:none/);
  assert.match(va.printCss(2), /@page\{size:297mm 210mm/);
  assert.match(va.printCss(3), /@page\{size:297mm 420mm/);
  assert.match(va.printCss(4), /@page\{size:420mm 297mm/);
  assert.match(va.printCss(5), /@page\{size:210mm 210mm/);
  assert.match(va.printCss(6), /@page\{size:297mm 167mm/);
  assert.match(va.printCss(0), /@page\{size:landscape;margin:0\}/); // stari zapisi: kao prije
  assert.ok(!/height:\d+mm/.test(va.printCss(0)));
  assert.ok(!/—/.test(va.printCss(1)));
});

test('grafički dizajn: SVG ugrađuje korišteni font kao base64, ne vanjski URL (P-063)', async () => {
  const fake = Buffer.from('wOF2-test-font');
  const rule = (family, url) => ({ type: 5, cssText: '@font-face { font-family: ' + family + '; src: url("' + url + '") format("woff2"); font-weight: 700; }', style: { getPropertyValue: (k) => ({ 'font-family': family, 'font-weight': '700' })[k] } });
  const fetched = [];
  const va = load('visualarts10.js', {
    registerStudio10() {}, Studiji: { exporter() {} },
    CSSRule: { FONT_FACE_RULE: 5 }, btoa: (t) => Buffer.from(t, 'binary').toString('base64'),
    URL, fetch: async (u) => { fetched.push(String(u)); return { arrayBuffer: async () => fake.buffer.slice(fake.byteOffset, fake.byteOffset + fake.length) }; },
    document: { baseURI: 'http://x/', styleSheets: [{ href: 'http://x/css/fonts.css', cssRules: [rule('DM', '../fonts/dm-sans-700.woff2'), rule('Literata', 'data:font/woff2;base64,AAAA')] }] },
  });
  const item = (font) => ({ type: 4, x: 0, y: 0, w: 100, h: 20, fill: '#000', text: 'Ritam', font, angle: 0 });
  const dm = { bg: '#fff', items: [item(3)] };
  const css = await va.embedCss([dm]);
  assert.ok(css.includes('url(data:font/woff2;base64,' + fake.toString('base64') + ')'));
  assert.ok(!css.includes('../fonts'), 'nema relativnog URL-a');
  assert.deepEqual(fetched, ['http://x/fonts/dm-sans-700.woff2']);
  const svg = va.draw(dm, null, -1, 0, css);
  assert.match(svg, /<defs><style>@font-face[^<]*DM[^<]*base64,/);
  assert.match(svg, /font-family="DM, sans-serif"/);
  assert.ok(!/https?:|\.\.\//.test(svg.replace('xmlns="http://www.w3.org/2000/svg"', '')), 'SVG nema vanjskih poveznica');
  // font koji je već data: URI (samostalna datoteka) se ne dohvaća ponovno; nekorišten font se ne ugrađuje
  assert.ok((await va.embedCss([{ bg: '#fff', items: [item(4)] }])).includes('base64,AAAA'));
  assert.equal(await va.embedCss([{ bg: '#fff', items: [item(0), item(1)] }]), ''); // sistemski fontovi: ništa za ugraditi
  assert.equal(fetched.length, 1);
  // bez ugrađivanja (prikaz u aplikaciji) SVG nema <style>
  assert.ok(!va.draw(dm, null, -1, 0, '').includes('<style>'));
});

test('programiranje: pregled ne reže retke (P-065)', () => {
  const f = load('fields10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const body = Array.from({ length: 200 }, (_, i) => String(i % 10).repeat(120)).join('\n');
  const rows = f.codeRows(body);
  assert.equal(rows.length, 200 * 3);
  for (let i = 0; i < 200; i++) {
    const joined = rows.filter((r) => r.i === i).map((r) => r.text).join('');
    assert.equal(joined, String(i % 10).repeat(120));
  }
  assert.equal(rows.filter((r) => r.cont).length, 400);
  // kratki retci: isti broj redaka kao prije, bez nastavaka
  const short = f.codeRows('a\n\tb\n');
  assert.equal(short.length, 3);
  assert.equal(short[1].text, '    b');
  assert.ok(short.every((r) => !r.cont));
});

test('modni dizajn: krojni arak u mjerilu 1:1, kontrolni kvadrat 10 cm (P-067)', () => {
  const f = load('fields10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const piece = { name: 'Lan', d: 199, sleeve: 68, hem: 94, waist: 47, theme: 1, print: 1, neck: 0 };
  const out = f.garmentOutline(piece);
  const pat = f.pattern(piece);
  // razlika dvaju točaka na arku = 4 mm po jedinici skice
  const dx = pat.pts[7][0] - pat.pts[6][0], dy = pat.pts[7][1] - pat.pts[2][1];
  assert.ok(Math.abs(dx - (out[7][0] - out[6][0]) * 4) < 0.2);
  assert.ok(Math.abs(dy - (out[7][1] - out[2][1]) * 4) < 0.2);
  const svg = f.patternSvg(pat, 'Lan');
  assert.match(svg, new RegExp(`width="${pat.W}mm" height="${pat.H}mm" viewBox="0 0 ${pat.W} ${pat.H}"`));
  assert.match(svg, /<rect x="15" y="\d+" width="100" height="100"/);
  const pages = f.patternPages(pat, 'Lan');
  assert.equal(pages.pages.length, pages.cols * pages.rows);
  for (const p of pages.pages) {
    assert.match(p.svg, /width="210mm" height="297mm" viewBox="-?\d+ -?\d+ 210 297"/);
    assert.match(p.svg, /width="100" height="100"/);
  }
  // pokrivenost: stranice zajedno obuhvaćaju cijeli arak
  assert.ok(pages.cols * 190 >= pat.W && pages.rows * 277 >= pat.H);
  assert.doesNotMatch(svg, /—|–/);
});

test('medicina: provjera znanja broji točne odgovore, više oznaka, vlastita slika (P-068)', () => {
  const f = load('fields10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const names = ['Lubanja', 'Rebra', 'Kralježnica', 'Zdjelica', 'Bedrena kost', 'Podlaktica', 'Ključna kost', 'Lopatica', 'Nadlaktična kost', 'Goljenična kost'];
  const points = names.map((name, i) => ({ name, x: 100 + i, y: 100 }));
  const answers = ['lubanja', ' REBRA ', 'kralješnica', 'zdjelica', 'bedrena  kost', 'Podlaktica', 'kljucna kost', '', 'nadlakticna kost', 'goljenicna kost'];
  // netočni: 'kralješnica', ''
  assert.equal(f.quizScore(points, answers), 8);
  assert.equal(f.quizScore(points, []), 0);
  assert.equal(f.quizScore(points, names), 10);
  // točka na kraju odgovora nije pogreška; sama točka nije odgovor
  assert.equal(f.quizScore(points, names.map((n) => n + '.')), 10);
  assert.equal(f.quizScore(points, ['Lubanja .', '.']), 1);
  assert.equal(f.quizScore(points, ['Lubanja. ']), 1, 'razmak iza točke s tipkovnice na telefonu');
  assert.ok(f.validBg(undefined));
  assert.ok(f.validBg('data:image/jpeg;base64,/9j/4AAQ'));
  assert.ok(!f.validBg('data:text/html;base64,AAAA'));
  assert.ok(!f.validBg('data:image/jpeg;base64,' + 'A'.repeat(70001)));
});

test('matematika: okviri formule i vrijednosti ne pokrivaju krivulju ni jedan drugoga', () => {
  let math;
  load('fields10.js', { registerStudio10(key, api) { if (key === 'math') math = api; }, Studiji: { exporter() {} }, Format13 });
  const paint = (state) => {
    const boxes = [], outlined = [], texts = [];
    const own = { measureText: (t) => ({ width: t.length * 9 }), fillRect: (x, y, w, h) => { if (h === 36) boxes.push([x, y, w, h]); }, strokeText: (t) => outlined.push(t), fillText: (t) => { if (/^f\(/.test(t)) texts.push(t); } };
    math.paint(new Proxy(own, { get: (t, k) => t[k] ?? (() => {}), set: () => true }), { ...math.initial(), ...state });
    assert.equal(texts.length, 2, 'formula i vrijednost su ispisane');
    assert.equal(boxes.length + outlined.length, 2, 'svaki natpis ima okvir ili obris');
    return { boxes, outlined };
  };
  const cases = [];
  for (const fn of [0, 1, 2, 4, 5, 6]) for (const a of [-3, -0.4, 0.45, 2]) for (const b of [-2, -0.8, 1.5]) for (const c of [-6, -1, 5]) cases.push({ fn, a, b, c, x: 2 });
  let framed = 0;
  for (const s of cases) {
    const { boxes } = paint(s);
    framed += boxes.length;
    for (const [x, y, w, h] of boxes) for (let i = 0; i <= 600; i++) {
      const v = 180 - 30 * F.value(s.fn, s.a, s.b, s.c, (i - 300) / 30);
      assert.ok(!(i >= x && i <= x + w && v >= y && v <= y + h), `krivulja je pokrivena: ${JSON.stringify(s)} na ${i}`);
    }
    if (boxes.length === 2) assert.ok(boxes[0][1] !== boxes[1][1] || boxes[0][0] + boxes[0][2] <= boxes[1][0] || boxes[1][0] + boxes[1][2] <= boxes[0][0], 'okviri se ne preklapaju');
  }
  assert.ok(framed > cases.length, 'većina natpisa ima slobodan kut');
  assert.equal(paint({ fn: 2, a: 6, b: 6, c: 0 }).boxes.length, 0, 'gusta sinusoida: bez okvira, samo obris');
});

test('matematika: žive nultočke, domena i jedan par LaTeX tipki nakon promjena grafa', () => {
  let math, graph, info;
  const inputs = {}, actions = [];
  const el = (tag, text) => ({
    textContent: text,
    setAttribute(name, value) {
      if (name === 'aria-live') info = this;
      if (value === 'Graf') graph = this;
      if (tag === 'input') inputs[value] = this;
    },
  });
  load('fields10.js', {
    registerStudio10(key, api) { if (key === 'math') math = api; },
    Studiji: { exporter() {} }, Format13, el, btn: name => actions.push(name),
  });
  const state = { ...math.initial(), a: -1, b: 0, c: 4 };
  const dispose = math.mount({
    state, canvas: { style: {} }, panel: { replaceChildren() { info = null; } },
    tools: {}, commit() {}, paint() {},
  });
  const set = (k, n) => {
    const input = inputs['Koeficijent ' + k];
    input.value = n;
    input.oninput();
  };
  const choose = fn => { graph.value = fn; graph.onchange(); };
  assert.equal(info.textContent, 'Nultočke · −2 i 2');
  set('c', -1);
  assert.equal(info.textContent, 'Nema realnih nultočaka.');
  set('a', 0.1); set('b', 0.6); set('c', 0.9);
  assert.equal(info.textContent, 'Dvostruka nultočka · −3');
  set('a', 0);
  assert.equal(info.textContent, 'Nultočka · −1,5');
  choose(1);
  assert.equal(info.textContent, 'Nema realnih nultočaka.');
  set('b', 0);
  assert.equal(info.textContent, 'Svaki realan broj je nultočka.');
  set('a', 0.1); set('b', -5);
  assert.equal(info.textContent, 'Nultočka · 50');
  choose(5);
  set('b', 2);
  assert.equal(info.textContent, 'Definirano za ' + F.domain(5, 2) + '.');
  choose(3);
  assert.equal(info, null);
  assert.deepEqual(actions.filter(x => /LaTeX|\.tex/.test(x)), ['Kopiraj LaTeX', 'Spremi .tex']);
  dispose();
});

function crosses(P) {
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  for (let i = 0; i + 1 < P.length; i++) for (let j = i + 2; j + 1 < P.length; j++) {
    const [a, b, c, d] = [P[i], P[i + 1], P[j], P[j + 1]];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

test('modni dizajn: obris kroja ne siječe sam sebe ni uz jednu kombinaciju klizača', () => {
  const f = load('fields10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const lengths = [146, 265];
  for (let d = 148; d < 265; d += 3) lengths.push(d);
  const bad = [];
  for (const d of lengths) for (const hem of [54, 70, 81, 94, 104]) for (let sleeve = 10; sleeve <= 135; sleeve++) for (const waist of [36, 55]) for (const neck of [0, 1, 2]) {
    const p = { d, hem, sleeve, waist, neck };
    if (crosses(f.garmentOutline(p))) bad.push(p);
  }
  assert.deepEqual(bad.slice(0, 3), []);
});

test('modni dizajn: rub se ograničava postupno i studentu se to kaže', () => {
  const f = load('fields10.js', { registerStudio10() {}, Studiji: { exporter() {} } });
  const p = { d: 146, hem: 104, sleeve: 129, waist: 36, neck: 0 };
  const hem = (q) => -Math.min(...[f.garmentOutline(q)[6][0]]);
  assert.ok(hem(p) < 104);
  assert.equal(p.hem, 104, 'upisana vrijednost se ne mijenja');
  assert.match(f.hemNote(p), new RegExp('ograničena na ' + hem(p) + '\\b'));
  // svaki korak duljine mijenja nacrtani rub najviše malo
  for (let d = 146; d < 265; d++) assert.ok(Math.abs(hem({ ...p, d: d + 1 }) - hem({ ...p, d })) <= 2);
  for (const [d, sleeve, w] of [[199, 68, 94], [255, 110, 70], [225, 38, 102]]) {
    const q = { d, sleeve, hem: w, waist: 47, neck: 0 };
    assert.equal(hem(q), w);
    assert.equal(f.hemNote(q), '');
  }
});
