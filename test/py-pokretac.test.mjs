// Pokretanje koda u studiju Programiranje: statičke provjere, čitanje poruka radnika i spremljeni ispis.
// Izolaciju i izvršavanje u pravom pregledniku provjerava test/e2e/pokretanje.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: M, ctx } = loadModules();
const P = M['py-pokretac'], S = M['py-sucelje'];
const plain = (x) => JSON.parse(JSON.stringify(x));

test('import() i import.meta se odbijaju u svakom zapisu, svojstvo i riječ u tekstu prolaze', () => {
  for (const k of ["import('/x')", 'a;\nimport ("x")', 'import/*a*/("x")', 'import//a\u2028("x")', 'import<!--a\n("x")', 'import\n-->\n("x")', 'import.meta', 'import.source("x")', '$import("x")']) assert.ok(P.zabranjeno(k), k);
  assert.ok(P.zabranjeno('// import(x)'), 'i u komentaru'); assert.match(P.objasni('SyntaxError: import() nije dostupan'), /tekstu ili komentaru/);
  assert.equal(P.zabranjeno("let a;\n\nimport('/x')"), 3, 'redak');
  for (const k of ['const importi=1', 'o.import=1', 'console.log("import podataka")', 'import x from "y"']) assert.equal(P.zabranjeno(k), 0, k);
});

test('popis dopuštenog nema ničega za pohranu, mrežu ni nove kontekste', () => {
  for (const n of ['indexedDB', 'caches', 'fetch', 'importScripts', 'XMLHttpRequest', 'WebSocket', 'Worker', 'navigator', 'location', 'postMessage', 'BroadcastChannel', 'Blob', 'URL', 'Response', 'FontFace', 'ShadowRealm', 'Function.prototype.constructor']) assert.ok(!P.DOPUSTENO.includes(n), n);
});

test('zastiti: uklanja s cijelog lanca prototipova i prijavljuje ono što se ne da ukloniti', () => {
  const c = vm.createContext({ indexedDB: 1, fetch: () => 1 });
  vm.runInContext("Object.defineProperty(globalThis,'tvrdo',{value:{},configurable:false});Object.defineProperty(globalThis,'BROJ',{value:0,configurable:false})", c);
  const ostalo = vm.runInContext(`(${P.zastiti})(${JSON.stringify(P.DOPUSTENO)})`, c);
  assert.deepEqual(plain(ostalo), ['tvrdo'], 'pokretač tada odbija pokrenuti kod');
  assert.equal(vm.runInContext('typeof indexedDB+typeof fetch', c), 'undefinedundefined');
});

test('poruka: nepouzdana poruka radnika svodi se na poznat oblik', () => {
  for (const m of [null, 1, 'x', {}, { t: 'nesto' }, { t: 'tablica', s: 1, r: [] }]) assert.equal(P.poruka(m), null);
  assert.deepEqual(plain(P.poruka({ t: 'ispis', v: '<img>', s: { toString: 'x' }, vise: 1 })), { t: 'ispis', v: 'o', s: '' });
  assert.deepEqual(plain(P.poruka({ t: 'tablica', s: ['a', 2], r: [['1'], 5, ['1', '2', '3']], n: -1 })), { t: 'tablica', s: ['a', ''], r: [['1', ''], ['1', '2']], n: 3 });
  assert.equal(P.poruka({ t: 'greska', s: 'x'.repeat(9999), l: 1.5 }).s.length, 2000);
  assert.equal(P.poruka({ t: 'greska', s: '', l: 1.5 }).l, 0);
});

test('objašnjenja pokrivaju poruke Chromea, Safarija i Firefoxa', () => {
  const isti = (re, ...p) => p.forEach((s) => assert.match(P.objasni(s), re, s));
  isti(/"b" nije definirano/, 'ReferenceError: b is not defined', "ReferenceError: Can't find variable: b");
  isti(/const ne može/, 'TypeError: Assignment to constant variable.', 'TypeError: Attempted to assign to readonly property.', "TypeError: invalid assignment to const 'x'");
  isti(/ne postoji/, "TypeError: Cannot read properties of undefined (reading 'x')", "TypeError: undefined is not an object (evaluating 'o.x')", 'TypeError: o is undefined');
  isti(/bez kraja/, 'RangeError: Maximum call stack size exceeded.', 'InternalError: too much recursion');
  isti(/zatvorena zagrada/, 'SyntaxError: Unexpected end of input', 'SyntaxError: Unexpected end of script', 'SyntaxError: missing } after function body');
  assert.equal(P.objasni('Error: vlastita poruka'), '');
});

test('stanje code: staro bez ispisa vrijedi, s ispisom vrijedi, prevelik ili krivi ispis se odbija', () => {
  const v = (s) => vm.runInContext('Pro10', ctx).valid('code', s);
  const staro = { i: 0, files: [{ name: 'a.js', body: 'x', line: 0 }] };
  assert.equal(v(staro), true);
  assert.equal(v({ ...staro, out: { f: 'a.js', ok: 1, p: [['o', '1'], ['t', ['a'], [['1']], 1]] } }), true);
  assert.equal(v({ ...staro, out: { f: 'a.js', ok: 1, p: [['novo', { x: 1 }]] } }), true, 'nepoznati dio iz novije inačice ne sprječava otvaranje');
  for (const out of [null, 1, {}, { f: 'a', p: 'x' }, { f: 'a', p: [['o', 'x'.repeat(500001)]] }]) assert.equal(v({ ...staro, out }), false);
});

test('sazmi: ograničen ispis, pogreška ostaje, tablica skraćena uz pravi broj redaka', () => {
  const o = S.sazmi('a.js', false, [['o', 'x'.repeat(9000)], ['u', 'y'], ['e', 'Redak 3: Error']]);
  assert.ok(JSON.stringify(o).length < 6500); assert.equal(o.ok, 0);
  assert.deepEqual(plain(o.p.at(-1)), ['e', 'Redak 3: Error']);
  assert.match(o.p.at(-2)[1], /skraćen/);
  const t = S.sazmi('a.js', true, [['t', ['#'], Array.from({ length: 200 }, (_, i) => [String(i)]), 4000]]);
  assert.equal(t.p[0][2].length, 30); assert.equal(t.p[0][3], 4000);
  assert.equal(S.valjan(t), true); assert.equal(S.valjan(undefined), true);
  assert.deepEqual(plain(S.redci(t)[0]), ['h', '#']);
  assert.deepEqual(plain(S.dijelovi({ p: [['o', 1], 'x', ['t', ['a'], [[1]]], ['g', 'x'], ['e', 'da']] })), [['e', 'da']]);
});

// Očekivano iz Pythonova modula csv (Python 3) nad istim tekstom; vrste i pretvorba brojeva su pravilo ovog uvoza.
test('CSV u tablicu: navodnici, razdjelnici, decimalni zarez, vodeća nula i prazno polje', () => {
  const t = plain(P.csv('\uFEFFa;b;c\r\n"x;1";"re""k";3,5\r\n"dva\nreda";007;4\r\n;;\r\n', 'moja tablica 1.csv'));
  assert.equal(t.ime, 'moja_tablica_1');
  assert.deepEqual(t.stupci, ['a', 'b', 'c']); assert.deepEqual(t.vrste, ['TEXT', 'TEXT', 'REAL']);
  assert.deepEqual(t.redci, [['x;1', 're"k', 3.5], ['dva\nreda', '007', 4], [null, null, null]]);
  const z = plain(P.csv('n,m,M\n1,"2,5",0.5\n-3,x,1e3', 'z.csv'));
  assert.deepEqual(z.stupci, ['n', 'm', 'M_2']); assert.deepEqual(z.vrste, ['INTEGER', 'TEXT', 'REAL']);
  assert.deepEqual(z.redci, [[1, '2,5', 0.5], [-3, 'x', 1000]]);
  assert.deepEqual(plain(P.csv('oib\n12345678901234567890', 'o.csv')).vrste, ['REAL'], 'preko 15 znamenki nije cijeli broj');
  assert.throws(() => P.csv('a,b\n1,2,3', 'k.csv'), /k\.csv, 2\. zapis ima više polja/);
  assert.throws(() => P.csv('a\n"x', 'k.csv'), /završni navodnik/);
});

test('kotač bez datoteke: ostalo ostaje isto, RECORD i sažetak izmjena odgovaraju sadržaju', async () => {
  const { bezDatoteka } = await import('../scripts/dodaci.mjs'), { deflateRawSync, inflateRawSync, crc32 } = await import('node:zlib');
  // Mali izmišljeni kotač, sa sažetim zapisima.
  const zip = (d) => {
    const a = [], c = []; let o = 0;
    for (const [ime, t] of Object.entries(d)) {
      const n = Buffer.from(ime), s = Buffer.from(t), z = deflateRawSync(s), l = Buffer.alloc(30), k = Buffer.alloc(46);
      l.writeUInt32LE(0x04034b50); k.writeUInt32LE(0x02014b50);
      for (const [b, p] of [[l, 8], [k, 10]]) { b.writeUInt16LE(8, p); b.writeUInt32LE(crc32(s), p + 6); b.writeUInt32LE(z.length, p + 10); b.writeUInt32LE(s.length, p + 14); b.writeUInt16LE(n.length, p + 18); }
      k.writeUInt32LE(o, 42); a.push(l, n, z); c.push(k, n); o += 30 + n.length + z.length;
    }
    const e = Buffer.alloc(22), k = Buffer.concat(c), n = Object.keys(d).length; e.writeUInt32LE(0x06054b50); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(k.length, 12); e.writeUInt32LE(o, 16);
    return Buffer.concat([...a, k, e]);
  };
  const citaj = (b) => {
    const izlaz = {}; let p = b.readUInt32LE(b.length - 6);
    for (let i = b.readUInt16LE(b.length - 12); i--;) {
      const n = b.readUInt16LE(p + 28), o = b.readUInt32LE(p + 42), od = o + 30 + b.readUInt16LE(o + 26), d = b.subarray(od, od + b.readUInt32LE(p + 20)), s = b.readUInt16LE(p + 10) ? inflateRawSync(d) : d;
      assert.equal(crc32(s), b.readUInt32LE(p + 16)); assert.equal(s.length, b.readUInt32LE(p + 24)); izlaz[b.toString('utf8', p + 46, p + 46 + n)] = s.toString(); p += 46 + n;
    }
    return izlaz;
  };
  const red = (ime, t) => `${ime},sha256=${createHash('sha256').update(t).digest('base64url')},${Buffer.byteLength(t)}\n`, R = 'x-1.dist-info/RECORD';
  const ulaz = zip({ 'x/a.py': 'a = 1\n', 'x/f.ttf': 'font', [R]: red('x/a.py', 'a = 1\n') + red('x/f.ttf', 'font') + R + ',,\n' });
  const novi = citaj(bezDatoteka(ulaz, ['x/f.ttf'])), N = 'x-1.dist-info/IZMJENE.txt';
  assert.deepEqual(Object.keys(novi), ['x/a.py', N, R]); assert.equal(novi['x/a.py'], 'a = 1\n'); assert.match(novi[N], /removed x\/f\.ttf/);
  assert.equal(novi[R], red('x/a.py', 'a = 1\n') + red(N, novi[N]) + R + ',,\n');
  // Cijela mapa: ostaje datoteka čije ime samo počinje isto.
  const u = citaj(bezDatoteka(zip({ 'x/d/1': 'a', 'x/d/e/2': 'b', 'x/d1': 'c', [R]: red('x/d/1', 'a') + red('x/d/e/2', 'b') + red('x/d1', 'c') + R + ',,\n' }), ['x/d/']));
  assert.deepEqual(Object.keys(u), ['x/d1', N, R]); assert.equal(u[R], red('x/d1', 'c') + red(N, u[N]) + R + ',,\n'); assert.throws(() => bezDatoteka(ulaz, ['x/z/']), /nema datoteke/);
  // Gotov popis fontova matplotliba ne smije pokazivati na uklonjenu datoteku.
  const F = 'matplotlib/fontlist.json', T = 'matplotlib/mpl-data/fonts/ttf/a.ttf', popis = (...n) => JSON.stringify({ ttflist: n.map((x) => ({ fname: `fonts/ttf/${x}.ttf` })), afmlist: [] });
  const s = citaj(bezDatoteka(zip({ [T]: 'font', [F]: popis('a', 'b'), [R]: red(T, 'font') + red(F, popis('a', 'b')) + R + ',,\n' }), [T]));
  assert.deepEqual(JSON.parse(s[F]), JSON.parse(popis('b'))); assert.match(s[N], /entries of these files from matplotlib\/fontlist\.json/); assert.equal(s[R], red(F, s[F]) + red(N, s[N]) + R + ',,\n');
  assert.throws(() => bezDatoteka(ulaz, ['x/nema']), /nema datoteke/);
  const m = M['py-dodaci'].POPIS.paketi.datoteke.find((f) => f.ime.startsWith('matplotlib-'));
  assert.deepEqual(plain(m.bez), ['matplotlib/mpl-data/fonts/ttf/Humor-Sans.ttf', 'matplotlib/mpl-data/sample_data/']); assert.notEqual(m.sha256, m.izvorno.sha256);
});

test('dodaci: svaki ima otisak, veličinu i izvor s inačicom; veličina na gumbu je zbroj', () => {
  const D = M['py-dodaci'];
  for (const [k, d] of Object.entries(D.POPIS)) {
    assert.match(k, /^[a-z]+$/, 'bez crtice: predmemorije dodataka brišu se po prefiksu');
    for (const f of d.datoteke) {
      assert.match(f.sha256, /^[0-9a-f]{64}$/); assert.ok(Number.isInteger(f.bajtova) && f.bajtova > 0);
      assert.ok(f.izvor.startsWith('https://cdn.jsdelivr.net/') && f.izvor.includes(d.inacica), f.izvor);
    }
  }
  assert.equal(D.bajtova('sql'), 63692 + 688280); assert.equal(D.velicina('sql'), '0,75 MB');
});

test('Pyodide je na uređaju nepromijenjen, a import nestaje tek u tekstu radnika', async () => {
  const Y = M['py-python'], jezgra = 'async function _m(o={}){if(o.node){await import("node:fs")}return [import.meta.url,o.x]}export default _m;\n';
  const ucitaj = 'async function dt(o){return o.uvoz?import("a"):o.createPyodideModule(o)}export{dt as loadPyodide,U as version};\n//# sourceMappingURL=a.map\n';
  const s = Y.skripta(ucitaj, jezgra), g = {}; vm.runInNewContext(s, g);
  assert.doesNotMatch(s, /import\s*[(.]/);
  assert.deepEqual(plain(await g.pokreniPyodide({ x: 5 })), ['https://ductura.invalid/', 5]);
  await assert.rejects(g.pokreniPyodide({ node: 1 })); await assert.rejects(g.pokreniPyodide({ uvoz: 1 }));
  assert.throws(() => Y.skripta('x', jezgra), /očekivani oblik/); assert.throws(() => Y.skripta(ucitaj, 'x'), /očekivani oblik/);
});

test('dodaci: stara inačica briše se samo ako je nijedna kartica ne koristi', async () => {
  const D = M['py-dodaci'], ime = 'ductura-dodatak-python-', nova = ime + D.POPIS.python.inacica, brave = new Set([ime + '1.0']);
  const kes = new Set([ime + '1.0', ime + '2.0', nova, 'ductura-dodatak-paketi-1.0', 'ductura-ljuska-1']), stari = {};
  const okolina = { caches: { keys: async () => [...kes], has: async (n) => kes.has(n), delete: async (n) => kes.delete(n), open: async () => ({ match: async () => ({}) }) },
    navigator: { locks: { request: async (n, o, f) => (o.ifAvailable ? f(brave.has(n) ? null : {}) : (brave.add(n), f({}))) } }, crypto: { subtle: {} }, URL,
    location: { protocol: 'https:' }, document: { baseURI: 'https://x.invalid/', documentElement: { dataset: {} } } };
  for (const k of Object.keys(okolina)) { stari[k] = Object.getOwnPropertyDescriptor(ctx, k); Object.defineProperty(ctx, k, { value: okolina[k], configurable: true, writable: true }); }
  try {
    assert.equal(await D.preuzeto('python'), true);
    assert.deepEqual([...kes], [ime + '1.0', nova, 'ductura-dodatak-paketi-1.0', 'ductura-ljuska-1']); assert.ok(brave.has(nova), 'vlastita inačica je zauzeta');
    ctx.navigator = {}; kes.add(ime + '3.0'); await D.preuzeto('python'); assert.ok(kes.has(ime + '3.0'), 'bez Web Locksa se ne briše');
  } finally { for (const k of Object.keys(okolina)) if (stari[k]) Object.defineProperty(ctx, k, stari[k]); else delete ctx[k]; }
});

test('dodaci: dvije kartice s različitim inačicama ne brišu dodatak jedna drugoj', async () => {
  const izvor = readFileSync(new URL('../src/js/py-dodaci.js', import.meta.url), 'utf8'), kes = new Map(), brave = new Map(), tijelo = (v) => Buffer.from('dodatak ' + v);
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const caches = { keys: async () => [...kes.keys()], has: async (n) => kes.has(n), delete: async (n) => kes.delete(n),
    open: async (n) => { if (!kes.has(n)) kes.set(n, new Map()); const c = kes.get(n); return { match: async (u) => c.has(u) ? new Response(c.get(u)) : undefined, put: async (u, r) => { c.set(u, Buffer.from(await r.arrayBuffer())); } }; } };
  // Dijeljene brave: ifAvailable dobije bravu samo ako je nijedna kartica ne drži.
  const navigator = { locks: { request: async (n, o, f) => { if (o.ifAvailable) return f(brave.get(n) ? null : {}); brave.set(n, (brave.get(n) || 0) + 1); return f({}); } } };
  const kartica = (v) => {
    const m = { exports: {} }, b = tijelo(v);
    vm.runInNewContext(izvor, { module: m, caches, navigator, crypto: webcrypto, URL, Response, Blob, Uint8Array, location: { protocol: 'https:', origin: 'https://x.invalid' }, document: { baseURI: 'https://x.invalid/', documentElement: { dataset: {} } },
      fetch: async (u) => { assert.ok(String(u).includes('/' + v + '/')); return new Response(b); } });
    Object.assign(m.exports.POPIS.sql, { inacica: v, datoteke: [{ ime: 'a.js', bajtova: b.length, sha256: sha(b) }] }); return m.exports;
  };
  const stara = kartica('1.0'), nova = kartica('2.0'), ime = (v) => 'ductura-dodatak-sql-' + v, procitaj = async (D) => Buffer.from((await D.citaj('sql'))['a.js']).toString();
  await stara.preuzeto('sql'); await stara.preuzmi('sql'); assert.equal(await nova.preuzeto('sql'), false); await nova.preuzmi('sql');
  assert.deepEqual([...kes.keys()], [ime('1.0'), ime('2.0')], 'preuzimanje čuva inačicu druge kartice');
  assert.equal(await procitaj(stara), 'dodatak 1.0'); assert.equal(await procitaj(nova), 'dodatak 2.0');
  // Oštećenje jedne inačice ne dira drugu.
  for (const u of kes.get(ime('1.0')).keys()) kes.get(ime('1.0')).set(u, Buffer.from('x'));
  await assert.rejects(stara.citaj('sql'), /oštećen/); assert.deepEqual([...kes.keys()], [ime('2.0')]); assert.equal(await procitaj(nova), 'dodatak 2.0');
  // Ukloni dodatak briše sve inačice.
  await stara.preuzmi('sql'); await nova.ukloni('sql'); assert.deepEqual([...kes.keys()], []);
});

test('dodaci u buildu: datoteka s krivim otiskom ili veličinom ruši preuzimanje', async () => {
  const { preuzmi, spremne } = await import('../scripts/dodaci.mjs');
  if (spremne().length) return; // već preuzeto i provjereno; otisak provjerava spremne()
  await assert.rejects(preuzmi(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })), /ne podudara/);
});

test('Jupyter bilježnica: ćelije u jednu datoteku i natrag, spremljeni ispisi se ne preuzimaju', () => {
  const Y = M['py-python'];
  const nb = { nbformat: 4, nbformat_minor: 5, metadata: { language_info: { name: 'python' } }, cells: [
    { cell_type: 'markdown', source: ['# Naslov\n', 'tekst'] },
    { cell_type: 'code', source: '%matplotlib inline\n!pip install x\nx = 5 % 2\nx', outputs: [{ output_type: 'display_data', data: { 'text/html': '<img src=x>' } }] },
    { cell_type: 'code', source: ['%%bash\n', 'ls'] }, { cell_type: 'code', source: '' }] };
  const f = plain(Y.izBiljeznice(JSON.stringify(nb), 'Vježba 1.ipynb'));
  assert.equal(f.name, 'Vježba 1.py');
  assert.equal(f.body, '# %% [markdown]\n# # Naslov\n# tekst\n\n# %%\n# %matplotlib inline\n# !pip install x\nx = 5 % 2\nx\n\n# %%\n# %%bash\n# ls\n');
  const natrag = JSON.parse(vm.runInContext('Labs', ctx).ipynb([f])).cells;
  assert.deepEqual(natrag.map((c) => [c.cell_type, c.source]).slice(0, 3), [['markdown', '## Vježba 1.py'], ['markdown', '# Naslov\ntekst'], ['code', '# %matplotlib inline\n# !pip install x\nx = 5 % 2\nx']]);
  assert.throws(() => Y.izBiljeznice('{', 'a.ipynb'), /nije Jupyter/); assert.throws(() => Y.izBiljeznice('{"nbformat":3}', 'a.ipynb'), /formata 4/);
  assert.equal(Y.izBiljeznice('{"nbformat":4,"cells":[null,{"cell_type":"code","source":null}]}', 'a.ipynb').body, '\n', 'neispravne ćelije se preskaču');
});

test('paketi: u memoriju idu samo oni koje kod uvozi, zajedno s ovisnostima', () => {
  const Y = M['py-python'], imena = M['py-dodaci'].POPIS.paketi.datoteke.map((f) => f.ime);
  assert.deepEqual(plain(Y.paketi('import math\n# import numpy\nx = "numpy"')), []);
  assert.deepEqual(plain(Y.paketi('import math, numpy as np')), ['numpy']);
  assert.ok(!Y.paketi('from pandas import read_csv').includes('matplotlib') && Y.paketi('import pandas as pd\npd.Series([1]).plot()').includes('matplotlib'));
  for (const p of Y.paketi('import matplotlib.pyplot as plt, pandas')) assert.equal(imena.filter((i) => i.startsWith(p + '-')).length, 1, p);
  assert.equal(Y.paketi('import matplotlib, pandas').length, imena.length, 'nema suvišnih datoteka u dodatku');
});

test('slika iz radnika: samo PNG razumnih dimenzija; prevelika se ne sprema u bilježnicu', () => {
  const png = (w, h) => { const b = Buffer.alloc(60); Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]).copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return 'data:image/png;base64,' + b.toString('base64'); };
  assert.ok(P.slikaValja(png(640, 480)));
  for (const u of [png(60000, 60000), png(0, 5), 'data:image/svg+xml;base64,AAAA', 'https://example.com/a.png', png(9, 9) + '" onerror="', null]) assert.equal(P.slikaValja(u), false);
  assert.equal(P.poruka({ t: 'slika', u: 'javascript:1', s: '' }), null);
  const m = png(640, 480), o = S.sazmi('a.py', true, [['s', m, 'A'], ['s', m + 'A'.repeat(130000), 'B'], ['s', m, 'C'], ['s', m, 'D'], ['s', m, 'E']]);
  assert.deepEqual(plain(o.p.map((x) => x[0])), ['s', 'o', 's', 's', 'o']); assert.ok(S.valjan(o)); assert.equal(S.slike(o).length, 3);
});

test('objašnjenja za Python: najčešće pogreške imaju svoje, a poruka programa ih ne zbunjuje', () => {
  for (const [s, r] of [["NameError: name 'prosjk' is not defined. Did you mean: 'prosjek'?", /"prosjk"/], ["SyntaxError: '(' was never closed", /zagrada/], ["SyntaxError: expected ':'", /dvotočka/],
    ["IndentationError: expected an indented block after 'if' statement on line 1", /uvučen/], ["ModuleNotFoundError: No module named 'pandas'", /dodatku/], ["ModuleNotFoundError: No module named 'tkinter'", /matplotlib/],
    ["ValueError: invalid literal for int() with base 10: 'a'", /pretvoriti/], ['KeyError: 1', /ključa/], ["TypeError: can only concatenate str (not \"int\") to str", /različitih/]]) assert.match(P.objasni('Python: ' + s), r, s);
  assert.equal(P.objasni('Python: MojaGreska: import return string'), '');
});

test('Jupyter bilježnica: golema ili puna praznih redaka odbija se odmah, a jezik je samo s popisa', () => {
  const Y = M['py-python'], nb = (source, language = 'python') => JSON.stringify({ nbformat: 4, metadata: { language_info: { name: language } }, cells: [{ cell_type: 'code', source }] });
  const start = performance.now();
  assert.throws(() => Y.izBiljeznice(nb('\n'.repeat(3e6) + 'x'), 'a.ipynb'), /više od 50 000/);
  assert.throws(() => Y.izBiljeznice(nb('x'.repeat(50001)), 'a.ipynb'), /više od 50 000/);
  assert.equal(Y.izBiljeznice(nb('x' + '\n'.repeat(3e6)), 'a.ipynb').body, '# %%\nx\n', 'prazni redci na kraju se ne broje');
  assert.ok(performance.now() - start < 3000);
  for (const l of ['constructor', '__proto__', 'toString', 'nepoznat']) assert.equal(Y.izBiljeznice(nb('x', l), 'a.ipynb').name, 'a.py', l);
  assert.equal(Y.izBiljeznice(nb('x', 'SQL'), 'a.ipynb').name, 'a.sql');
});

test('mjera: tekst, tablice i slike dijele granicu redaka i znakova, a skraćivanje se javi jednom', () => {
  const run = (poruke) => { const d = [], f = P.mjera(P.MAX, (x) => d.push(x)); for (const x of poruke) f(x); return d; };
  const zbroj = (d) => d.filter((x) => x.t === 'tablica').reduce((n, x) => [n[0] + x.r.length, n[1] + x.r.flat().join('').length], [0, 0]);
  const siroka = { t: 'tablica', s: Array(32).fill('c'), r: Array(200).fill(Array(32).fill('x'.repeat(50))), n: 200 };
  let d = run(Array(300).fill(siroka)); const [r, z] = zbroj(d);
  assert.ok(r <= 5000 && z <= 202000, `${r} redaka, ${z} znakova`); assert.equal(d.filter((x) => x.t === 'skraceno').length, 1); assert.equal(d.at(-1).t, 'skraceno');
  d = run(Array(300).fill({ t: 'tablica', s: ['a'], r: Array(200).fill(['']), n: 200 })); assert.ok(zbroj(d)[0] <= 5000 && zbroj(d)[0] > 4000, 'prazne ćelije: ' + zbroj(d)[0]);
  d = run([siroka, ...Array(6000).fill({ t: 'ispis', v: 'o', s: 'red' })]); assert.ok(d.filter((x) => x.t === 'ispis').length < 5000, 'tablica i tekst troše isto');
  assert.ok(run(Array(500).fill({ t: 'slika', u: 'x', s: '' })).length <= 41);
  const mala = { t: 'tablica', s: ['a'], r: [['1'], ['2']], n: 2 }; assert.deepEqual(plain(run([mala])), [mala], 'mala tablica prolazi nepromijenjena');
  assert.equal(run([{ t: 'skraceno' }, { t: 'skraceno' }]).length, 1);
});

// Pravilo čitanja kao u Statistici (#178): isti stupac odlučuje tiho, inače se kaže; ništa se ne pogađa bez riječi.
test('CSV s ";": "1.000,5" je broj, a dvojbeno i tekstualno se kaže', () => {
  const read = (text) => plain(P.csv(text, 'd.csv'));
  let t = read('a;b\n1.000,5;1.000\n2,5;2.000');
  assert.deepEqual([t.vrste, t.redci], [['REAL', 'REAL'], [[1000.5, 1], [2.5, 2]]]);
  assert.match(t.napomene.join(' '), /„b”.*„1\.000” pročitana je kao 1 \(decimalna točka\)/);
  assert.doesNotMatch(t.napomene.join(' '), /„a”/);
  t = read('a\n1.000\n0,5\n1.234.567');
  assert.deepEqual([t.vrste, t.redci, t.napomene], [['REAL'], [[1000], [0.5], [1234567]], []], 'zarez u istom stupcu: tiho');
  t = read('a\n1.000\n1.234.567');
  assert.deepEqual([t.vrste, t.redci, t.napomene], [['INTEGER'], [[1000], [1234567]], []]);
  t = read('a;b\n1,250;1\n2,400;2');
  assert.deepEqual(t.redci.map((r) => r[0]), [1.25, 2.4]); assert.match(t.napomene[0], /decimalni zarez/);
  t = read('a\n1,250\n1,234.5');
  assert.deepEqual([t.redci, t.napomene], [[[1250], [1234.5]], []]);
  t = read('a\n1,5\n2,5\nnema');
  assert.deepEqual(t.vrste, ['TEXT']); assert.match(t.napomene[0], /Stupac „a”.*kao tekst.*„nema”/);
  assert.deepEqual(read('ime;pbr\nAna;007\nIvo;008').napomene, [], 'šifre i imena bez napomene');
  t = plain(P.csv('a,b\n"1.000,5",x\n"2,5",y', 'z.csv'));
  assert.deepEqual(t.vrste, ['TEXT', 'TEXT']); assert.match(t.napomene.join(' '), /„a”.*kao tekst/);
});
