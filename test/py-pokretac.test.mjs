// Pokretanje koda u studiju Programiranje: statičke provjere, čitanje poruka radnika i spremljeni ispis.
// Izolaciju i izvršavanje u pravom pregledniku provjerava test/e2e/pokretanje.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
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
  for (const out of [null, 1, {}, { f: 'a', p: 'x' }, { f: 'a', p: [['o', 'x'.repeat(200001)]] }]) assert.equal(v({ ...staro, out }), false);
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

test('dodaci u buildu: datoteka s krivim otiskom ili veličinom ruši preuzimanje', async () => {
  const { preuzmi, spremne } = await import('../scripts/dodaci.mjs');
  if (spremne().length) return; // već preuzeto i provjereno; otisak provjerava spremne()
  await assert.rejects(preuzmi(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })), /ne podudara/);
});
