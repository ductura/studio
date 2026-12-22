// P-081: stranice PDF-a: model poteza, zapis po segmentima, slika stranice (indeksirani PNG) i pisač PDF-a.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync, crc32 } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';
import { sourceText } from '../scripts/build.mjs';
import { Papers } from '../src/js/podaci/papers.js';
import { Pohrana13 } from '../src/js/podaci/pohrana13.js';

const M = loadModules().exports;
const { media: Media, pdfuvoz: Pdf17 } = M;
const SLIKA = 'data:image/png;base64,iVBORw0KGgo=';
const strana = (n, at = n) => structuredClone(Media.stampPage({ kind: 'image', src: SLIKA, page: n, w: 595.2, h: 842, u: 1 }, at, n));
const potez = (n, at) => ({ sheet: n, tool: 'pen', w: 3, c: 1, input: 'pen', at, p: [[0, 0, 0, 1], [5, 5, 40, 1]] });

test('stranica PDF-a: provjera zapisa', () => {
  const ok = { kind: 'image', src: SLIKA, page: 3, w: 595, h: 842, u: 1 };
  Media.validate(ok); Media.validate({ ...ok, src: 'data:image/jpeg;base64,/9j/' });
  for (const bad of [{ page: 0 }, { page: 1.5 }, { w: 0 }, { h: 2001 }, { u: 0 }, { src: 'https://zlo.example/x.png' }, { src: 'data:image/svg+xml;base64,AAAA' }]) assert.throws(() => Media.validate({ ...ok, ...bad }));
  assert.throws(() => Media.validate({ kind: 'image', src: 'data:image/jpeg;base64,/9j/' }), 'obična slika ostaje PNG');
  assert.equal(Media.page(strana(1)), true); assert.equal(Media.page(Media.stamp({ kind: 'image', src: SLIKA }, 1)), false);
});

test('poništavanje nikad ne uklanja stranicu', () => {
  const d = { strokes: [strana(1), strana(2), potez(2, 10)] };
  assert.equal(Papers.pull(d, 2).tool, 'pen');
  assert.equal(Papers.pull(d, 2), undefined); assert.equal(Papers.pull(d, 1), undefined); assert.equal(d.strokes.length, 2);
});

// Lažne pohrane s brojanjem zapisa: ključ [id, početak].
function lazni() {
  globalThis.IDBKeyRange ??= { bound: (a, b) => ({ a, b }) };
  const segs = new Map(), log = []; let head = null;
  const tx = { objectStore: (n) => n === 'pages' ? { put(v) { head = v; } } : {
    put(v) { segs.set(v.start, v); log.push(v.start); },
    delete(k) { if (Array.isArray(k)) segs.delete(k[1]); else for (const s of [...segs.keys()]) if (s >= k.a[1] && s <= k.b[1]) segs.delete(s); } } };
  const zapisi = (d) => { log.length = 0; const r = Pohrana13.write(tx, d, d, (x) => x); r.commit(); return [r.mode, log.slice()]; };
  return { zapisi, citaj: () => Pohrana13.assemble(structuredClone(head), structuredClone([...segs.values()]), (x) => x) };
}
test('zapis: stranica je zaseban segment, potez i poništavanje ne prepisuju slike', () => {
  const p = lazni(), d = { id: 'a', strokes: [strana(1), strana(2), strana(3)] };
  assert.equal(Pohrana13.eligible(d), true);
  assert.deepEqual(p.zapisi(d), ['full', [0, 1, 2]]);
  d.strokes.push(potez(1, 10)); assert.deepEqual(p.zapisi(d), ['append', [3]]);
  d.strokes.push(potez(3, 11)); assert.deepEqual(p.zapisi(d), ['append', [4]]);
  d.strokes.pop(); assert.deepEqual(p.zapisi(d), ['full', [3]], 'nakon poništavanja piše se samo tinta');
  assert.deepEqual(p.citaj().strokes, d.strokes);
  // Isto nakon ponovnog čitanja iz baze.
  const e = p.citaj(); e.strokes.push(potez(2, 12)); assert.deepEqual(p.zapisi(e), ['append', [4]]);
  e.strokes.splice(3, 1); assert.deepEqual(p.zapisi(e), ['full', [3]]); assert.deepEqual(p.citaj().strokes, e.strokes);
  e.strokes.splice(1, 1); assert.deepEqual(p.zapisi(e), ['full', [1, 2]], 'uklonjena stranica pomiče ostatak'); assert.deepEqual(p.citaj().strokes, e.strokes);
});

function piksel(w, h, f) { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([...f(i % w, Math.floor(i / w)), 255], i * 4); return { data, width: w, height: h }; }
async function dekodiraj(blob) {
  const b = Buffer.from(await blob.arrayBuffer()), dio = {}; assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i), ime = b.toString('latin1', i + 4, i + 8); assert.equal(b.readUInt32BE(i + 8 + n), crc32(b.subarray(i + 4, i + 8 + n)), 'CRC ' + ime); dio[ime] = b.subarray(i + 8, i + 8 + n); i += 12 + n; }
  const w = dio.IHDR.readUInt32BE(0), h = dio.IHDR.readUInt32BE(4), bit = dio.IHDR[8], raw = inflateSync(dio.IDAT), red = Math.ceil(w * bit / 8) + 1;
  assert.equal(raw.length, red * h);
  return (x, y) => { const o = y * red + 1, k = bit === 8 ? raw[o + x] : x & 1 ? raw[o + (x >> 1)] & 15 : raw[o + (x >> 1)] >> 4; return [...dio.PLTE.subarray(k * 3, k * 3 + 3)]; };
}
test('slika stranice: indeksirani PNG čuva boju podloge, a fotografije i prijelazi ne idu u paletu', async () => {
  const boja = (x, y) => x < 3 ? [237, 242, 250] : y % 2 ? [0, 0, 0] : [250, 200, 10];
  const mala = Pdf17.paleta(piksel(7, 5, boja)), px = await dekodiraj(await Pdf17.indeksiraniPng(mala));
  for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) assert.deepEqual(px(x, y), boja(x, y));
  const mnogo = (x, y) => [x * 17, y * 17, 0], v = await dekodiraj(await Pdf17.indeksiraniPng(Pdf17.paleta(piksel(16, 15, mnogo))));
  assert.deepEqual([v(15, 14), v(3, 9)], [[255, 238, 0], [51, 153, 0]]);
  assert.equal(Pdf17.paleta(piksel(64, 64, (x, y) => [x * 4, y * 4, (x * y) % 256])), null, 'više od 256 boja');
  assert.equal(Pdf17.paleta(piksel(256, 4, (x) => [x, x, x])), null, 'prijelaz bi imao pruge');
});

test('pisač PDF-a: xref pokazuje na objekte, veličina je u točkama', async () => {
  const jpeg = Uint8Array.of(255, 216, 255, 217), b = Buffer.from(await Pdf17.datoteka([{ jpeg, px: [10, 20], pt: [595.276, 841.89] }, { jpeg, px: [5, 5], pt: [100, 50] }]).arrayBuffer()), s = b.toString('latin1');
  const start = Number(s.match(/startxref\n(\d+)/)[1]); assert.ok(s.startsWith('xref\n0 9\n', start));
  [...s.slice(start).matchAll(/(\d{10}) 00000 n /g)].forEach((m, i) => assert.ok(s.startsWith(`${i + 1} 0 obj\n`, Number(m[1])), 'objekt ' + (i + 1)));
  assert.match(s, /\/Count 2 \/Kids \[3 0 R 6 0 R\]/); assert.match(s, /MediaBox \[0 0 595\.28 841\.89\]/);
});

test('okvir izvoza: stranica, a rukopis preko ruba ga širi', () => {
  const a = strana(1), rub = { ...potez(1, 2), p: [[400, 0, 0, 1], [410, 0, 9, 1]] };
  assert.deepEqual([...Pdf17.okvir([a, potez(1, 2)], a.media)], [-297.6, -421, 595.2, 842]);
  assert.equal(Pdf17.okvir([a, rub], a.media)[2], 297.6 + 411.5);
});

test('Pdf17.broj: hrvatska množina', () => {
  assert.deepEqual([1, 2, 5, 11, 12, 21, 22, 100].map(Pdf17.broj), ['1 stranica', '2 stranice', '5 stranica', '11 stranica', '12 stranica', '21 stranica', '22 stranice', '100 stranica']);
});

test('paket pdf.js: bez evala i dinamičkog dohvata, bez wasma, sigurne postavke, CSP bez novih dopuštenja', () => {
  const ulaz = readFileSync(new URL('../src/js/pdf.mjs', import.meta.url), 'utf8'), paket = sourceText('js/pdfjs.js');
  for (const x of ['useWasm: false', 'enableXfa: false', 'useWorkerFetch: false', 'standardFontDataUrl: null']) assert.ok(ulaz.includes(x), x);
  assert.ok(!/\beval\(|new Function\(/.test(paket)); assert.ok(!/<\/script|<!--/i.test(paket));
  const csp = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8').match(/Content-Security-Policy" content="([^"]*)"/)[1];
  // 'wasm-unsafe-eval' postoji zbog izvršavanja koda (docs/IZVRSAVANJE.md); PDF ga ne koristi (useWasm: false).
  assert.ok(!csp.includes("'unsafe-eval'")); assert.match(csp, /script-src 'self' 'wasm-unsafe-eval';/); assert.match(csp, /worker-src 'self' blob:/);
});
