// Nalazi neovisne provjere crteža uz AI alat (P-091): smjer opterećenja na kosom štapu, granice studija nasuprot pogreškama zapisa,
// petlje bez otpora, ispis ulaznih vrijednosti i trajanje čitanja. Očekivane vrijednosti izračunate su ručno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules, run } from './pomocno/moduli.mjs';
import { krugovi } from './fixtures/ai/odgovori.mjs';

const { ctx, exports } = loadModules();
const Zapis = exports.crtezzapis, Studio = exports.crtezstudio, Pro10 = run(ctx, 'Pro10');
const Krug = Pro10.get('circuit'), Greda = Pro10.get('beams'), Nosaci = run(ctx, 'Nosaci'), PRESETS = run(ctx, 'NosaciPostupak.PRESETS');
const E = 'elektricna-shema', B = 'shema-nosaca';
const krug = (...elementi) => JSON.stringify({ ductura: 'crtez-1', vrsta: E, elementi: elementi.map(([id, vrsta, iznos, od, na]) => ({ id, vrsta, ...(vrsta === 'sklopka' ? { stanje: iznos } : { iznos }), od, do: na })) });
const nosac = (cvorovi, stapovi, opterecenja) => JSON.stringify({ ductura: 'crtez-1', vrsta: B, cvorovi, stapovi, opterecenja });
async function answer(raw, kind) {
  const r = Zapis.read(raw, kind); if (!r.ok) return r;
  return kind === E ? Studio.circuit(r.drawing, Krug, { budget: 0 }) : Studio.beam(r.drawing, Greda, { solve: Nosaci.solve, PRESETS });
}
const slope = (po, b = [4, 3]) => nosac([{ id: 'A', x: 0, y: 0, oslonac: 'nepomicni' }, { id: 'B', x: b[0], y: b[1], oslonac: 'pomicni' }], [{ od: 'A', do: 'B' }],
  [{ vrsta: 'kontinuirano', od: 'A', do: 'B', iznos: 10, ...(po ? { po } : {}) }]);

test('kosi štap: opterećenje mora reći po čemu je zadano, a reakcije se razlikuju', async () => {
  const bare = await answer(slope(), B);
  assert.equal(bare.ok, false); assert.equal(bare.limit, undefined); assert.match(bare.errors.join(' '), /kos, a nedostaje polje "po"/);
  for (const [po, each, words] of [['tlocrtu', 20, 'po metru tlocrta'], ['duljini', 25, 'po metru duljine štapa']]) {
    const r = await answer(slope(po), B);
    assert.ok(!r.errors, String(r.errors));
    for (const letter of ['A', 'B']) assert.ok(r.results.includes(`Reakcija u ${letter}: okomito ${each} kN`), r.results.join('; '));
    assert.ok(r.list.some((t) => t === `Kontinuirano na AB: 10 kN/m prema dolje, ${words}`), r.list.join('; '));
  }
  // Na vodoravnom su štapu oba značenja ista, pa polje nije potrebno ni ispisano.
  const flat = await answer(slope(null, [4, 0]), B);
  assert.ok(flat.list.includes('Kontinuirano na AB: 10 kN/m prema dolje'), String(flat.errors || flat.list));
  assert.match((await answer(slope('tlocrtu', [0, 3]), B)).errors.join(' '), /okomit, pa opterećenje po metru tlocrta/);
  assert.match(Zapis.prompt(B, 'x'), /„po”: „duljini”.*„tlocrtu”/);
});

test('granica studija nije pogreška zapisa: uz nju nema ispravka', async () => {
  const x = [{ id: 'A', x: 0, y: 0, oslonac: 'nepomicni' }, { id: 'B', x: 4, y: 0, oslonac: 'nepomicni' }, { id: 'C', x: 0, y: 3 }, { id: 'D', x: 4, y: 3 }];
  const bars = ['AC', 'BD', 'CD', 'AD', 'BC'].map(([od, na]) => ({ od, do: na }));
  const limits = [
    [E, krug(['V1', 'izvor', 230, 'A', '0'], ['R1', 'otpornik', 100, 'A', '0']), /je „230”/],
    [E, krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', 0.5, 'A', '0']), /dopušteno je od 1/],
    [E, krug(['R1', 'otpornik', 100, 'A', '0'], ['R2', 'otpornik', 100, 'A', '0']), /nema naponski izvor/],
    [B, nosac(x, bars, []), /križaju se/],
  ];
  for (const [kind, raw, want] of limits) {
    const r = await answer(raw, kind);
    assert.equal(r.limit, true, raw); assert.deepEqual([...r.fix], []); assert.match(r.errors.join(' '), want); assert.doesNotMatch(r.errors.join(' '), /Stavi čvor|Premjesti|podijeli oba/);
  }
  assert.deepEqual([...(await answer(limits[0][1], E)).value], ['Element 1']);
  assert.equal((await answer(limits[2][1], E)).value, undefined);
  // Studio se za ručno crtanje nudi samo kad takvu shemu može složiti.
  assert.deepEqual(await Promise.all(limits.map(async ([kind, raw]) => !!(await answer(raw, kind)).studio)), [false, false, false, true]);
  for (const [kind, raw] of [[E, krug(['V1', 'izvor', '9 V', 'A', '0'], ['R1', 'otpornik', 100, 'A', '0'])], [E, krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', -5, 'A', '0'])],
    [E, krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', 100, 'A', 'B'])]]) {
    const r = await answer(raw, kind);
    assert.ok(r.errors, raw); assert.equal(r.limit, undefined, raw); assert.equal(r.outside, undefined, raw);
  }
  // Uz miješane pogreške ispravak nosi samo pogreške zapisa.
  const mixed = await answer(krug(['V1', 'izvor', 230, 'A', '0'], ['R1', 'otpornik', '100 Ω', 'A', '0']), E);
  assert.equal(mixed.limit, undefined); assert.equal(mixed.outside, true); assert.equal(mixed.errors.length, 2);
  assert.equal(mixed.fix.length, 1); assert.match(mixed.fix[0], /100 Ω/);
  const crossed = await answer(nosac(x, bars.map((m, i) => i ? m : { ...m, presjek: 'HEB 999' }), []), B);
  assert.equal(crossed.fix.length, 1); assert.match(crossed.fix[0], /HEB 999/); assert.equal(crossed.outside, true);
  // Upit navodi iste raspone koje čitač provjerava.
  const prompt = Zapis.prompt(E, 'x');
  for (const [, [type, min, max]] of Object.entries(Zapis.PARTS)) if (type !== 'S') for (const v of [min, max]) assert.ok(prompt.includes(v.toFixed(9).replace(/\.?0+$/, '')), type + ' ' + v);
  for (const kind of [E, B]) { assert.match(Zapis.prompt(kind, 'x'), /ne mijenjaj vrijednosti iz opisa/); assert.match(Zapis.correction(kind, ['x']), /Ne mijenjaj vrijednosti iz opisa/); }
});

test('pogrešno napisan naziv nije granica: poznat se čita, nepoznat dobiva ispravak', async () => {
  const source = ['V1', 'izvor', 9, 'A', '0'];
  for (const vrsta of ['žaruljica', 'Žaruljica', 'otpornik ', 'Otpornik']) {
    const r = await answer(krug(source, ['X1', vrsta, 100, 'A', '0']), E);
    assert.ok(!r.errors, vrsta + ' ' + r.errors);
  }
  assert.ok(!(await answer(krug(source, ['R1', 'otpornik', 100, 'A', 'B'], ['I1', 'strujni izvor', 0.01, 'B', '0']), E)).errors);
  const beam = (presjek, smjer) => nosac([{ id: 'A', x: 0, y: 0, oslonac: 'Nepomični' }, { id: 'B', x: 4, y: 0, oslonac: 'pomični' }], [{ od: 'A', do: 'B', presjek }], [{ vrsta: 'Sila', cvor: 'B', iznos: 5, smjer }]);
  assert.ok(!(await answer(beam('IPE300', 'Dolje '), B)).errors);
  for (const [kind, raw] of [[E, krug(source, ['X1', 'resistor', 100, 'A', '0'])], [E, krug(source, ['D1', 'dioda', 1, 'A', '0'])], [B, beam('IPE 300', '-dolje')], [B, beam('IPE 300', 'down')], [B, beam('IPE 300', 270)], [B, beam('IPE 999', 'dolje')]]) {
    const r = await answer(raw, kind);
    assert.equal(r.limit, undefined, raw); assert.equal(r.outside, undefined, raw); assert.equal(r.unknown, true, raw); assert.equal(r.fix.length, r.errors.length);
  }
});

test('drugi nedvosmisleni nazivi čitaju se, a vodeća ili završna crtica se ne ispušta', async () => {
  for (const [given, key, list] of [['naponski izvor', 'izvor', ['izvor']], ['Žarulja', 'zaruljica', ['zaruljica']], ['otpor', 'otpornik', ['otpornik']], ['prema dolje', 'dolje', ['dolje']],
    ['Prema gore', 'gore', ['gore']], ['prema lijevo', 'lijevo', ['lijevo']], ['prema desno', 'desno', ['desno']], ['strujni - izvor', 'strujni-izvor', ['strujni-izvor']]]) assert.equal(Zapis.match(given, list), key, given);
  for (const given of ['-gore', 'gore-', '_gore', '- gore', 'constructor', '__proto__']) assert.equal(Zapis.match(given, ['dolje', 'gore']), undefined, given);
  const r = await answer(krug(['V1', 'naponski izvor', 9, 'A', '0'], ['R1', 'otpor', 100, 'A', 'B'], ['L1', 'žarulja', 100, 'B', '0']), E);
  assert.ok(!r.errors, String(r.errors));
});

test('negativan izvor: poruka traži zamjenu priključaka, a zamijenjeni priključci daju isti smjer', async () => {
  for (const [kind, value] of [['izvor', -9], ['strujni-izvor', '-0.01']]) {
    const r = await answer(krug(['V1', 'izvor', 9, 'A', '0'], ['X1', kind, value, 'A', '0'], ['R1', 'otpornik', 100, 'A', '0']), E);
    assert.match(r.errors[0], /Zamijeni „od” i „do” i upiši pozitivan iznos\./); assert.equal(r.limit, undefined);
  }
  assert.doesNotMatch((await answer(krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', -5, 'A', '0']), E)).errors[0], /Zamijeni/);
  // „od” je plus (i za strujni izvor struja izlazi u „od”), pa zamjena priključaka mijenja samo predznak iznosa.
  assert.match(Zapis.prompt(E, 'x'), /„od” plus, a „do” minus; struja strujnog izvora izlazi u čvor „od”/);
});

test('uz miješane pogreške rečenica o rasponu imenuje redak, a upit ne piše „ne dodaji”', async () => {
  const mixed = await answer(krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', 0.5, 'A', '0'], ['R2', 'otpornik', '1 k', 'A', '0']), E);
  assert.deepEqual([...mixed.value], ['Element 2']);
  const ui = readFileSync(new URL('../src/js/crtezai.js', import.meta.url), 'utf8');
  assert.match(ui, /value&&!limit\?value\.join\(', '\)\+': ako':'Ako'/);
  assert.match(ui, /Ako u popisu dopuštenih nema onoga što zadatak traži/);
  for (const kind of [E, B]) assert.doesNotMatch(Zapis.prompt(kind, 'x'), /dodaji/);
});

test('petlju zatvorenu sklopkom Studio ne zove kratkim spojem i imenuje izvor ili zavojnicu', async () => {
  const on = ['S1', 'sklopka', 'zatvorena'];
  for (const [raw, name] of [
    [krug(['V1', 'izvor', 9, 'A', '0'], ['V2', 'izvor', 9, 'B', '0'], [...on, 'A', 'B'], ['R1', 'otpornik', 100, 'B', '0']), 'V2'],
    [krug(['V1', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', 100, 'A', 'B'], ['L1', 'zavojnica', 1, 'B', '0'], ['L2', 'zavojnica', 1, 'C', '0'], [...on, 'B', 'C']), 'L2'],
  ]) {
    const r = await answer(raw, E);
    assert.equal(r.limit, true, String(r.errors)); assert.ok(r.errors[0].startsWith(`Element „${name}” je u petlji`), r.errors[0]); assert.match(r.errors[0], /To nije kratki spoj/);
  }
  const clash = await answer(krug(['V1', 'izvor', 9, 'A', '0'], ['V2', 'izvor', 5, 'B', '0'], [...on, 'A', 'B'], ['R1', 'otpornik', 100, 'B', '0']), E);
  assert.equal(clash.limit, undefined); assert.match(clash.errors[0], /kratki spoj ili izvore/);
});

test('poruke i upit ne tvrde ono što ne znaju', () => {
  const prompt = Zapis.prompt(B, 'x');
  assert.match(prompt, /križaju bez spoja, ne dodaj čvor/); assert.doesNotMatch(prompt, /ne smiju križati/);
  for (const kind of [E, B]) assert.match(Zapis.correction(kind, ['x']), /Oslonce, zglobove i spojeve mijenjaj samo ako se razlikuju od opisa\. Ako je u opisu upravo tako, vrati isti zapis\./);
  const ui = readFileSync(new URL('../src/js/crtezai.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/js/crtezstudio.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /ne pogreška alata|Studio ne računa štapove/);
  assert.match(ui, /Ako nije, alat je krivo pročitao /);
});

test('petlja bez otpora nije kratki spoj: poruka kaže da se ne zna samo podjela struje', async () => {
  const load = ['R1', 'otpornik', 100, 'A', 'B'], source = ['V1', 'izvor', 9, 'A', '0'];
  for (const raw of [krug(source, load, ['H1', 'zavojnica', 1, 'B', '0'], ['H2', 'zavojnica', 2, 'B', '0']), krug(source, ['V2', 'izvor', 9, 'A', '0'], ['R1', 'otpornik', 100, 'A', '0'])]) {
    const r = await answer(raw, E);
    assert.equal(r.limit, true, raw); assert.match(r.errors[0], /To nije kratki spoj/); assert.doesNotMatch(r.errors[0], /proturječe/);
  }
  for (const raw of [krug(source, ['V2', 'izvor', 5, 'A', '0'], ['R1', 'otpornik', 100, 'A', '0']), krug(source, ['R1', 'otpornik', 100, 'A', '0'], ['H1', 'zavojnica', 1, 'A', '0'])]) {
    const r = await answer(raw, E);
    assert.equal(r.limit, undefined, raw); assert.match(r.errors[0], /kratki spoj ili izvore/);
  }
});

test('kratko spojen strujni izvor daje istu struju u sva tri prikaza', () => {
  const { solve, solveAC, solveTransient } = exports.signals10;
  const parts = [{ type: 'V', x: 64, y: 84, r: 0, n: 9 }, { type: 'R', x: 182, y: 84, r: 0, n: 100 }, { type: 'A', x: 300, y: 84, r: 0, n: 0.02 }, { type: 'S', x: 418, y: 84, r: 0, n: 1 }];
  const s = { parts, wires: [[0, 2], [1, 3], [4, 6], [5, 7], [4, 0]], selected: 2 };
  assert.equal(solve(s).readings[2].amp, 0.02); assert.equal(solveAC(s, 50).readings[2].amp, 0.02);
  const t = solveTransient(s, { steps: 4 });
  assert.equal(t.error, null); assert.equal(t.readings[2].i.at(-1), 0.02);
});

test('popis piše zadane vrijednosti bez zaokruživanja, a ostatak računa ne kao rezultat', async () => {
  const r = await answer(krug(['V1', 'izvor', 10, 'A', '0'], ['R1', 'otpornik', 12345.6, 'A', 'B'], ['R2', 'otpornik', 12345.6, 'B', '0'], ['R3', 'otpornik', 12345.6, 'A', 'C'], ['R4', 'otpornik', 12345.6, 'C', '0'], ['R5', 'otpornik', 1, 'B', 'C']), E);
  assert.ok(r.list.some((t) => t.includes('12,3456 kΩ')), r.list.join('; '));
  assert.ok(r.results.includes('R5: 0 V, 0 A'), r.results.join('; '));
  const g = await answer(nosac([{ id: 'A', x: -0, y: 0, oslonac: 'nepomicni' }, { id: 'B', x: 4.12345, y: 0, oslonac: 'pomicni' }], [{ od: 'A', do: 'B' }], [{ vrsta: 'moment', cvor: 'B', iznos: 0 }]), B);
  assert.ok(g.list.some((t) => t.includes('x 4,12345 m')), g.list.join('; '));
  assert.doesNotMatch([...g.list, ...g.results].join(' '), /[−-]0(?![,\d])/);
});

test('neprijateljski niz nezatvorenih navodnika čita se brzo, a odgovor iza proze i dalje prolazi', () => {
  for (const raw of ['{„'.repeat(20000), '{"'.repeat(20000), '{„a”:“'.repeat(6600), '{ „'.repeat(13000)]) {
    const start = performance.now(), r = Zapis.read(raw, E);
    assert.equal(r.ok, false); assert.ok(performance.now() - start < 400, raw.slice(0, 8) + ' ' + Math.round(performance.now() - start) + ' ms');
  }
  assert.equal(Zapis.read('Zapis {ovako}: {„ evo ga.\n' + krugovi.serija, E).ok, true);
});

test('slike sheme izvan studija dobivaju podrijetlo spremljenog zapisa', () => {
  const read = (name) => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');
  assert.match(read('tree11.js'), /canvas10\(last\.mode,last\.state,1150,last\.ai\)/);
  assert.match(read('home11.js'), /canvas10\(m\.mode,m\.state,wide\?960:600,m\.ai\)/);
  assert.match(read('izvoz12.js'), /redrawn\(m\.mode,shown\.state,ai\)/);
  assert.match(read('izvoz12.js'), /canvas10\(mode,state,1200,ai\)/);
  // „Na platno” i nastavak u novoj bilješci nose podrijetlo lista.
  assert.match(read('pro10.js'), /toBoard10\(d,key,structuredClone\(latest\(\)\),boardId,report,told\)/);
  assert.match(read('pro10.js'), /if\(told\)first\.media\.ai=structuredClone\(told\)/);
});
