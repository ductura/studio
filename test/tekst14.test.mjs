// P-088: boje, marker i okviri u tekstu bilješke. Čisti dijelovi (rječnik, zapis, Word, boje); DOM pokriva test/e2e/tekst.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModules, run } from './pomocno/moduli.mjs';
import { parseCss } from './pomocno/css.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const css = (f) => parseCss(readFileSync(join(root, 'src/css', f), 'utf8'), f).filter((r) => r.selectors);
const { ctx, exports: X } = loadModules();
const { Draft, Pohrana13, Compact11 } = run(ctx, '({Draft,Pohrana13,Compact11})');

test('Draft.safe: imena boja i okvira samo s popisa, bez ijednog drugog atributa', () => {
  for (const s of ['<p><span data-ink="red">a</span></p>', '<p><mark data-mark="yellow">a</mark></p>', '<div data-box="exam"><p>a</p></div>',
    '<p><span data-ink="blue"><mark data-mark="pink"><b>a</b></mark></span></p>', '<p>a</p><span data-fig="7" contenteditable="false">&#8203;</span>']) assert.equal(Draft.safe(s), s);
  for (const s of ['<span data-ink="cyan">a</span>', '<span data-ink="toString">a</span>', '<span style="color:red">a</span>', '<span data-ink="red" onclick="x">a</span>', '<span>a</span>', '<mark>a</mark>',
    '<mark data-mark="red">a</mark>', '<div data-box="definition" style="x"><p>a</p></div>', '<div data-box="">a</div>', "<span data-ink='red'>a</span>", '<SPAN data-ink="red">a</SPAN>',
    '<<span data-ink="red">b>', '<img<span data-fig="1" contenteditable="false">&#8203;</span> src=x>', '<b <b>>']) assert.throws(() => Draft.safe(s), /markup/, s);
});

test('Draft.version: 13 samo kad tekst ili njegova povijest ima boju, marker ili okvir', () => {
  const body = '<p>obično data-ink=&quot;red</p>';
  assert.equal(Draft.version({ body, edits: [{ add: body }] }), 12);
  assert.equal(Draft.version({ body: '<p><span data-ink="red">a</span></p>', edits: [], schemaVersion: 12 }), 13);
  assert.equal(Draft.version({ body, edits: [{ add: 'ink="red">' }] }), 13, 'boja je u povijesti novog uvoza');
  assert.equal(Draft.version({ body, edits: [], schemaVersion: 13 }), 13, 'jednom zapisana oznaka ostaje');
  assert.equal(Draft.version({ body, edits: [], schemaVersion: 99 }), Draft.VERSION, 'uvoz ne može zadati broj koji ova inačica poslije ne bi otvorila');
});

test('tablica: rječnik, inačica 14, tekst za pretragu i Word', async () => {
  const t = '<table><tbody><tr><th>Uzorak</th><th>pH</th></tr><tr><td>A</td><td><br></td></tr></tbody></table>';
  assert.equal(Draft.safe(t), t);
  for (const s of ['<table border="1"><tbody></tbody></table>', '<td colspan="2">a</td>', '<thead></thead>', '<tr style="x">']) assert.throws(() => Draft.safe(s), /markup/, s);
  assert.equal(Draft.version({ body: t, edits: [], schemaVersion: 13 }), 14);
  assert.equal(Draft.version({ body: '<p>a</p>', edits: [{ add: 'table><tbody><tr>' }] }), 14, 'obrisana tablica ostaje u povijesti');
  assert.equal(Draft.version({ body: '<p>a</p>', edits: [], schemaVersion: 13 }), 13);
  assert.equal(X.versions.bodyText(t), 'Uzorak pH A');
  // jedan prolaz: ukloniti jednu oznaku ne smije složiti drugu, a zapisani &lt; ostaje tekst
  for (const [html, plain] of [['<p>a</p><p>b</p>', 'a b'], ['a<b>b</b>c', 'abc'], ['&lt;b&gt; &amp;lt; 1 &lt; 2', '<b> &lt; 1 < 2'], ['<table><tbody><tr><td>x</td><td>y</td></tr></tbody></table>', 'x y'], ['a&#8203;b', 'a b'], ['1 < 2', '1 < 2'], ['', ''], ['<b<p>>x', '>x']]) assert.equal(X.versions.bodyText(html), plain, html);
  const c = (text, head = false) => ({ head, runs: text ? [{ text, b: false, i: false, u: false }] : [] });
  const b = { style: 'table', rows: [[c('Uzorak', true), c('pH', true)], [c('A\nB'), c('')]], runs: [] };
  assert.equal(Draft.plain(b), 'Uzorak\tpH\nA B\t');
  assert.equal(JSON.stringify(Draft.titled([b]).map((x) => [x.style, x.runs[0].text])), '[["p","Uzorak | pH"],["p","A B | "]]');
  const xml = Buffer.from(await X.word.create([b]).arrayBuffer()).toString();
  assert.match(xml, /<w:tblGrid><w:gridCol w:w="4500"\/><w:gridCol w:w="4500"\/><\/w:tblGrid><w:tr><w:trPr><w:tblHeader\/>/);
  assert.match(xml, />A<\/w:t><w:br\/><w:t xml:space="preserve">B</);
  assert.match(xml, /<\/w:tbl><w:p>/, 'iza tablice mora biti odlomak');
});

test('formule i popisi za označavanje: rječnik, inačica 15, tekst za druge prikaze i Word', async () => {
  const f = '<p>Brzina <span data-math="">v = v_0 + a t</span></p>', l = '<ul data-check=""><li>prvo</li><li data-done="">drugo</li></ul>';
  assert.equal(Draft.safe(f + l), f + l);
  for (const s of ['<span data-math="x">a</span>', '<span data-math>a</span>', '<ul data-check="1">', '<ol data-check="">', '<li data-done="no">', '<math></math>', '<span data-math="" onclick="x">a</span>']) assert.throws(() => Draft.safe(s), /markup/, s);
  for (const body of [f, l]) assert.equal(Draft.version({ body, edits: [], schemaVersion: 14 }), 15);
  assert.equal(Draft.version({ body: '<p>a</p>', edits: [{ add: 'math="">x</span>' }] }), 15, 'obrisana formula ostaje u povijesti');
  // popis pretvoren u popis za označavanje pa vraćen: u povijesti ostaje samo atribut, bez „>” oznake
  const obican = '<ul><li>a</li></ul>', edits = [Draft.delta('', obican, 1), Draft.delta(obican, '<ul data-check=""><li>a</li></ul>', 2), Draft.delta('<ul data-check=""><li>a</li></ul>', obican, 3)];
  assert.equal(edits[1].add, ' data-check=""'); assert.equal(Draft.version({ body: obican, edits }), 15);
  assert.equal(Draft.version({ body: obican, edits: [Draft.delta('', obican, 1)] }), 12, 'običan popis ostaje stara inačica');
  assert.equal(Draft.math('a < b'), '<span data-math="">a &lt; b</span>');
  assert.equal(X.versions.bodyText(f + l), 'Brzina v = v_0 + a t prvo ☑ drugo');
  assert.equal(Draft.words('☐ prvo ☑ drugo'), 2, 'znakovi kućica nisu riječi');
  const word = async (b) => Buffer.from(await X.word.create([b]).arrayBuffer()).toString();
  const item = await word({ style: 'li', check: 'done', runs: [{ text: '☑ ' }, { text: 'drugo' }] });
  assert.match(item, /☑ <\/w:t>/); assert.ok(!item.includes('<w:numPr>'), 'znak zamjenjuje grafičku oznaku');
  assert.match(await word({ style: 'p', runs: [{ text: 'a?/', math: true }] }), /a\?\//, 'nečitljiv zapis ostaje tekst');
  // Modul se u aplikaciji učitava na zahtjev; ovdje je već u kontekstu.
  run(ctx, 'globalThis.Formula14=Formula14');
  const eq = await word({ style: 'p', runs: [{ text: 'v = s/t', math: true }] });
  assert.match(eq, /<m:oMath xmlns:m="http:\/\/schemas.openxmlformats.org\/officeDocument\/2006\/math">.*<m:f><m:num>.*s<\/m:t>.*<m:den>.*t<\/m:t>.*<\/m:oMath><\/w:p>/s);
});

test('Formula14: zapis iz bilješke, čitanje naglas i razumljive pogreške', () => {
  const F = X.formula14, cases = {
    'E = mc^2': 'E = m c²', 'v = v_0 + a t': 'v = v_0 + a t', 'F_1 = 3,5 "kN"': 'F_1 = 3,5 kN', 'x_1,2 = (-b ± √(b^2 - 4a c))/(2a)': 'x_1,2 = (−b ± √(b² − 4a c))/(2a)',
    'a ± b/c = ±5': 'a ± b/c = ±5', 'P(A) = 1/6': 'P(A) = 1/6', 'E(X) = μ': 'E(X) = μ', 'v(t) = v_0 e^(-k t)': 'v(t) = v_0 e^(−k t)', '2 H_2 + O_2 -> 2 H_2 O': '2H_2 + O_2 → 2H_2 O',
    'NaOH + "HCl" -> NaCl + H_2 O': 'NaOH + HCl → NaCl + H_2 O', 'E_p = mgh': 'E_p = m g h', 'gustoća = masa/obujam': 'gustoća = masa/obujam', "f'(x) = 2x; y' <= 3": "f'(x) = 2x; y' ≤ 3", 'x → ∞': 'x → ∞', 'sin(30°) = 1/2': 'sin(30°) = 1/2', 'p = 101 325 "Pa"': 'p = 101 325 Pa',
  };
  for (const [s, say] of Object.entries(cases)) { assert.equal(F.say(s), say, s); assert.match(F.omml(s), /^<m:oMath /, s); }
  for (const [s, m] of [['', /Upiši formulu/], ['a/', /nedovršen/], ['(a', /zagrada/], ['a'.repeat(401), /predugačka/], ['<img src=x>', /./], ['x_1 + (y_2', /zagrada/]]) { assert.throws(() => F.say(s), (e) => m.test(e.message) && !/[ξζηι]/.test(e.message), s); assert.equal(F.omml(s), ''); }
  assert.ok(!/<(?!\/?[mw]:)/.test(F.omml('a <= "<b>x</b>"')), 'tekst iz zapisa nikad nije oznaka');
});

test('Rich.stored: ispražnjena boja i marker ne ostaju u zapisu', () => {
  const R = X.rich13;
  assert.equal(R.stored('<p>a<span data-ink="red">\u200b</span></p>'), '<p>a</p>');
  assert.equal(R.stored('<p>a<mark data-mark="pink"><b>\u200b</b></mark></p>'), '<p>a</p>');
  assert.equal(R.stored('<p><span data-ink="red">x</span></p>'), '<p><span data-ink="red">x</span></p>');
});

// Zapis u bazi: starija inačica prihvaća samo _log13.v === 1 pa zapis s novim rječnikom odbija u assemble i ostavlja ga netaknutim.
test('Pohrana13: bilješka s bojama nosi oznaku novije inačice, obična ostaje bajt po bajt kao prije', () => {
  const store = () => { const rows = new Map(); return { rows, put: (v) => rows.set(JSON.stringify(v.id) + (v.start ?? ''), structuredClone(v)), delete() {}, get() {} }; };
  const write = (extra) => {
    const pages = store(), segs = store(), d = { id: 'a', name: 'N', strokes: [], body: '<p>a</p>', edits: [], ...extra };
    run(ctx, 'globalThis.IDBKeyRange={bound:()=>0}');
    Pohrana13.write({ objectStore: (n) => (n === 'pages' ? pages : segs) }, d, { ...d }, Compact11.pack, {});
    return [...pages.rows.values()][0];
  };
  const old = write({ schemaVersion: 12 }), rich = write({ schemaVersion: 13 });
  assert.equal(JSON.stringify(old._log13), '{"v":1,"n":0}');
  assert.equal(rich._log13.v, 13);
  assert.equal(Pohrana13.assemble(rich, [], Compact11.unpack).body, '<p>a</p>');
  assert.throws(() => Pohrana13.assemble(rich, [], Compact11.unpack, 12), /novije/);
  // rad likovnog studija sprema se cijeli, bez segmenata
  const art = write({ schemaVersion: 13, studio: 'art' });
  assert.equal(JSON.stringify(art._log13), '{"v":13,"whole":true}');
  const back = Pohrana13.assemble(art, [], Compact11.unpack);
  assert.equal(back.studio, 'art'); assert.ok(!('_log13' in back));
  assert.ok(!('_log13' in write({ schemaVersion: 12, studio: 'art' })));
});

test('Devices8: kopija s bojama ima zaglavlje verzije 2 i otvara se, verzija prati rječnik', async () => {
  const D = X.devices, rich = { body: '<p><span data-ink="red">a</span></p>', edits: [] };
  assert.equal(D.versionOf({ body: '<p>a</p>', edits: [] }), 1);
  assert.equal(D.versionOf(rich), 2);
  const code = D.passcode(), f = new Uint8Array(await (await D.wrap(new TextEncoder().encode('{}'), code, { iterations: 100000, version: D.versionOf(rich) })).arrayBuffer());
  assert.equal(f[8], 2); assert.equal(D.inspect(f), 'DUCTURA8');
  assert.equal(new TextDecoder().decode(await D.unwrap(f, code)), '{}');
  f[8] = Draft.VERSION - 10; assert.equal(D.inspect(f), 'novija', 'TOP8 u devices.js mora pratiti Draft.VERSION');
});

const tokens = css('tokens.css');
const theme = (sel) => Object.fromEntries(tokens.filter((r) => r.selectors.includes(sel)).flatMap((r) => r.declarations).map((d) => [d.prop, d.value]));
const DARK = theme(':root'), LIGHT = theme('.light .prose');

test('boje: isti popis u Draftu i u CSS-u, heksadecimalna vrijednost za Word jednaka svijetloj', () => {
  const names = (o, pre) => Object.keys(o).filter((k) => k.startsWith(`--${pre}-`)).map((k) => k.slice(pre.length + 3)).sort();
  for (const [pre, list] of [['ink', Draft.INKS], ['mark', Draft.MARKERS], ['box', Draft.BOXES]]) {
    for (const o of [DARK, LIGHT]) assert.deepEqual(names(o, pre), Object.keys(list).sort(), pre);
    for (const [k, v] of Object.entries(list)) assert.equal(LIGHT[`--${pre}-${k}`], '#' + v[1].toLowerCase(), `${pre} ${k}`);
  }
  const rules = css('notebook.css');
  for (const [k, [label]] of Object.entries(Draft.BOXES)) assert.ok(rules.some((r) => r.selectors.some((s) => s.endsWith(`[data-box=${k}]::before`)) && r.declarations.some((d) => d.value === `"${label}"`)), label);
  for (const pre of ['ink', 'mark', 'box']) for (const k of names(DARK, pre)) assert.ok(rules.some((r) => r.selectors.includes(`[data-${pre}=${k}]`)), `${pre} ${k} nema pravilo`);
});

test('okviri i presude nemaju obojenu lijevu crtu: stanje nose riječ i znak', () => {
  for (const [f, part] of [['notebook.css', '[data-box'], ['studios.css', '.mat14verdict']]) {
    const own = css(f).filter((r) => r.selectors.some((s) => s.includes(part)));
    assert.ok(own.length > 2, f);
    for (const r of own) for (const d of r.declarations) assert.doesNotMatch(d.prop, /^border-(left|inline-start|color)/, `${f}: ${r.selectors} ${d.prop}`);
  }
});

test('boje: svaka boja teksta na svakoj podlozi ima kontrast barem 4,5 : 1 (WCAG 2.1, relativna svjetlina)', () => {
  const lum = (h) => { const f = (i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  assert.equal(ratio('#ffffff', '#000000').toFixed(0), '21'); assert.equal(ratio('#767676', '#ffffff').toFixed(2), '4.54'); // poznate vrijednosti
  for (const [o, text, papers] of [[DARK, '#f3f1ea', ['#151617']], [LIGHT, '#222326', ['#fbfaf6', '#ffffff']]]) {
    const of = (...pre) => Object.entries(o).filter(([k]) => pre.some((p) => k.startsWith(`--${p}-`))).map(([, v]) => v);
    for (const ink of [text, ...of('ink')]) for (const back of [...papers, ...of('mark', 'box')]) assert.ok(ratio(ink, back) >= 4.5, `${ink} na ${back}: ${ratio(ink, back).toFixed(2)}`);
  }
});

test('Word: boja, sjenčanje, okvir s naslovom i mjesto crteža', async () => {
  const r = (text, more) => ({ text, b: false, i: false, u: false, ...more });
  const png = new Uint8Array([137, 80, 78, 71]);
  const blob = X.word.create([{ style: 'p', runs: [r('Uvod')] }, { style: 'p', box: 'definition', boxStart: true, runs: [r('Granica', { c: 'red', h: 'yellow', u: true })] },
    { style: 'li', box: 'definition', runs: [r('stavka')] }, { style: 'p', runs: [r('Kraj')] }], [{ width: 10, height: 10, index: 3, png }]);
  const all = Buffer.from(await blob.arrayBuffer()).toString('utf8'), xml = all.slice(all.indexOf('<w:body>'), all.indexOf('</w:body>'));
  assert.match(xml, /<w:color w:val="A8261C"\/><w:u w:val="single"\/><w:shd w:val="clear" w:color="auto" w:fill="FFE98A"\/>/);
  assert.equal(xml.match(/>Definicija</g).length, 1);
  assert.equal(xml.match(/<w:pBdr>/g).length, 3, 'naslov, odlomak i stavka');
  for (const m of xml.matchAll(/<w:pBdr>(.*?)<\/w:pBdr>/g)) assert.deepEqual([...m[1].matchAll(/<w:(\w+) [^>]*w:sz="(\d+)"[^>]*w:color="(\w+)"/g)].map((q) => q.slice(1).join()), ['top', 'left', 'bottom', 'right'].map((k) => k + ',4,8C8C8C'), 'tanak rub sa svih strana, bez obojene lijeve crte');
  assert.deepEqual(['Uvod', 'Definicija', 'Granica', 'stavka', '<w:drawing>', 'Kraj'].map((t) => xml.indexOf(t)), ['Uvod', 'Definicija', 'Granica', 'stavka', '<w:drawing>', 'Kraj'].map((t) => xml.indexOf(t)).sort((a, b) => a - b));
  assert.doesNotMatch(Buffer.from(await X.word.create([{ style: 'p', runs: [r('a')] }]).arrayBuffer()).toString(), /w:shd|w:pBdr|w:color/);
});

test('Okviri: puni obrub, ikona i naslov, bez obojene lijeve crte (RJECNIK, pravila sučelja)', () => {
  const rules = css('notebook.css').filter((r) => r.selectors.some((s) => s.includes('[data-box')));
  const text = JSON.stringify(rules);
  assert.doesNotMatch(text, /border-left|border-inline-start/);
  const frame = readFileSync(join(root, 'src/css/notebook.css'), 'utf8');
  for (const kind of Object.keys(Draft.BOXES)) assert.match(frame, new RegExp('\\[data-box=' + kind + '\\]\\{[^}]*--mark14:url\\("data:image/svg\\+xml'), kind + ' nema ikonu');
  assert.match(frame, /\[data-box\]::after\{[^}]*mask:var\(--mark14\)/);
});

test('inačica raste i kad je oznaka samo u povijesti: dodana i maknuta između dva spremanja', () => {
  const obojeno = '<p><span data-ink="red">a</span></p>', s = '<table><tbody><tr><td>1</td></tr></tbody></table>';
  const d = { body: '<p>a</p>', edits: [Draft.delta('', '<p>a</p>', 1)], schemaVersion: 12 };
  assert.equal(Draft.version(d), 12);
  d.edits.push(Draft.delta('<p>a</p>', obojeno, 2, 'format'), Draft.delta(obojeno, '<p>a</p>', 3, 'undo'));
  assert.equal(Draft.version(d), 13);
  d.edits.length = 1; assert.equal(Draft.version(d), 12, 'skraćena povijest čita se ponovno');
  d.edits.push(Draft.delta('<p>a</p>', '<p>a</p>' + s, 4, 'format'), Draft.delta('<p>a</p>' + s, '<p>a</p>', 5, 'undo'));
  assert.equal(Draft.version(d), 14);
  assert.equal(Draft.version(structuredClone(d)), 14);
});
