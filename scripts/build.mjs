#!/usr/bin/env node
// Gradi Ductura Studio iz src/:
//   dist/app/                 instalirana web-aplikacija (PWA), datoteke kako su u src/
//   dist/ductura-studio.html  samostalni HTML: svi CSS i JS umetnuti, radi bez poslužitelja
// Sažimanje JS-a i CSS-a radi esbuild (razvojna ovisnost); nesažeti način za otklanjanje grešaka:
//   npm run build:debug  (ili BUILD_DEBUG=1)
// Svaka datoteka PWA-a dobiva otisak (sha256): ?v=<otisak> u index.html i dist/app/otisci.json.
// Drugi prolaz daje iste bajtove.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { transformSync, buildSync } from 'esbuild';
import { spremne } from './dodaci.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

// P-017: skupine skripti koje se učitavaju pri prvom otvaranju. Popis je JSON u index.html (#skupine17):
// PWA dobiva otiske datoteka (?v=), a samostalni HTML ugrađuje sadržaj kao tekst koji se ne izvršava
// (<script type="text/plain" data-skripta="js/x.js">); loader ga izvršava na zahtjev, a CSP ima hash svakog bloka.
const LAZY_LIST = /(<script type="application\/json" id="skupine17">)([\s\S]*?)(<\/script>)/;
export const lazyGroups = (html) => { const m = html.match(LAZY_LIST); return m ? JSON.parse(m[2]) : {}; };
export const lazyFiles = (html) => [...new Set(Object.values(lazyGroups(html)).flat().map((p) => p.replace(/\?.*$/, '')))];
export function stampLazy(html, hashOf) {
  return html.replace(LAZY_LIST, (_m, open, json, close) => open + json.replace(/"(js\/[^"?]+)\?v=[^"]*"/g, (_x, p) => `"${p}?v=${hashOf(p).slice(0, 10)}"`) + close);
}
export function embedLazy(html, read) {
  const blocks = lazyFiles(html).map((p) => {
    const code = read(p);
    if (/<\/script|<!--/i.test(code)) throw new Error(`${p} sadrži niz koji bi prekinuo ugrađeni blok skripte`);
    return `<script type="text/plain" data-skripta="${p}">${code}</script>`;
  });
  return html.replace(LAZY_LIST, (m) => `${m}\n${blocks.join('\n')}`);
}

export function buildStandalone(html, read, readBin = (p) => readFileSync(join(src, p))) {
  // Licence ugrađenih fontova (DM Sans, Literata) idu uz fonts.css.
  const ofl = ['fonts/OFL.txt', 'fonts/OFL-Literata.txt'].map((p) => read(p).trim()).join('\n\n');
  let out = html.replace(/<html lang="hr">/, '<html lang="hr" data-portable>');
  // PWA veze nemaju smisla u samostalnoj datoteci.
  out = out.replace(/<link rel="manifest"[^>]*>\n?/g, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/g, '');
  out = out.replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g, (_, path) => {
    // Fontovi su u PWA-u zasebne datoteke; u samostalnom HTML-u idu kao base64 WOFF2.
    const css = read(path).replace(/url\(["']?(\.\.\/fonts\/[^)"']+\.woff2)["']?\)/g, (_u, rel) => `url(data:font/woff2;base64,${readBin(join(dirname(path), rel).split('\\').join('/')).toString('base64')})`);
    const lead = path === 'css/fonts.css' ? `<!--\n${ofl}\n-->\n` : '';
    return `${lead}<style>${css}</style>`;
  });
  out = out.replace(/<script( defer)? src="([^"?]+)(?:\?[^"]*)?"><\/script>/g, (_, _d, path) => `<script>${read(path)}</script>`);
  if (/<(link rel="stylesheet"|script[^>]* src=)/.test(out)) throw new Error('Ostala je vanjska poveznica u samostalnom HTML-u');
  return withHashedCsp(embedLazy(out, read));
}

// CSP samostalnog HTML-a: umjesto 'self' sha256 svakog umetnutog <script> bloka (skripte su strogo
// ograničene). Stilovi ostaju 'unsafe-inline' (samo style-src): okviri srcdoc (pregled "Što vidi nastavnik")
// nasljeđuju CSP aplikacije i njihovi umetnuti <style> blokovi ne bi radili uz hashove; uz default-src 'none'
// i img-src bez mreže stil ne može izvući podatke.
const cspSha = (t) => `'sha256-${createHash('sha256').update(t, 'utf8').digest('base64')}'`;
export function withHashedCsp(html) {
  const scripts = [...html.matchAll(/<script(?: type="text\/plain" data-skripta="[^"]*")?>([\s\S]*?)<\/script>/g)].map((m) => cspSha(m[1]));
  if (!scripts.length) throw new Error('Samostalni HTML nema umetnutih skripti');
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;
  const m = html.match(csp);
  if (!m) throw new Error('index.html nema meta Content-Security-Policy');
  const policy = m[1]
    .replace(/script-src [^;]*/, `script-src ${[...new Set(scripts)].join(' ')}`)
    .replace(/style-src [^;]*/, "style-src 'unsafe-inline'")
    .replace(/(img-src|font-src) 'self' /g, '$1 ')
    .replace(/(connect-src|manifest-src) 'self'/g, "$1 'none'")
    // Uvoz velikih datoteka radi u Workeru iz Blob URL-a (P-021), i u samostalnom HTML-u.
    .replace(/worker-src [^;]*/, 'worker-src blob:');
  return html.replace(csp, `<meta http-equiv="Content-Security-Policy" content="${policy}">`);
}

// Predmemorija service workera dobiva ime po sadržaju ljuske, pa svaka izmjena
// datoteke iz popisa SHELL u src/sw.js znači novu predmemoriju kod korisnika.
export function stampServiceWorker(sw, read) {
  const list = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  if (!list) throw new Error('U sw.js nema popisa SHELL');
  const files = [...list[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((p) => p !== './');
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0').update(read(f)).update('\0');
  hash.update(sw);
  const version = hash.digest('hex').slice(0, 12);
  const out = sw.replace("const VERSION = 'dev';", `const VERSION = '${version}';`);
  if (out === sw) throw new Error('U sw.js nema oznake VERSION');
  return out;
}

// Sažimanje jedne datoteke. Skripte su globalne (bez modula), pa se imena na vrhu ne smiju mijenjati:
// esbuild u načinu transform ne preimenuje globalna imena. Hrvatski znakovi ostaju kao UTF-8.
export function minify(path, text) {
  const loader = path.endsWith('.js') ? 'js' : path.endsWith('.css') ? 'css' : null;
  if (!loader) return text;
  return transformSync(text, { loader, minify: true, charset: 'utf8', legalComments: 'none', logLevel: 'silent' }).code;
}

// ES moduli (P-048): ulaz src/js/main.mjs sklapa se esbuildom u jednu klasičnu (IIFE) skriptu js/main.js,
// koja u index.html stoji na mjestu prve skripte i izvršava se sinkrono, pa klasične skripte vide
// module kao globale. Isti tekst ide u dist/app i, umetnut, u samostalni HTML (CSP otisak se računa u buildu).
// Izvorne datoteke modula (src/js/main.mjs, podaci/, ljuska/, platno.mjs, platno/, biljeznica.mjs, biljeznica/) ne idu u dist/app: nijedna stranica ih ne učitava.
// Paketi js/studio.js (Platno K6) i js/notebook.js (K7) ostaju na istom mjestu u nizu skripti i pod istim nazivom (index.html, sw.js i otisci se ne mijenjaju).
// js/pdfjs.js (P-081) je biblioteka pdf.js u odgođenoj skupini: sklapa je bundlePdf.
export const BUNDLES = { 'js/main.js': 'js/main.mjs', 'js/studio.js': 'js/platno.mjs', 'js/notebook.js': 'js/biljeznica.mjs', 'js/pdfjs.js': 'js/pdf.mjs' };
export const MODULE_SOURCES = ['js/pdf.mjs', 'js/main.mjs', 'js/podaci', 'js/ljuska', 'js/platno.mjs', 'js/platno', 'js/biljeznica.mjs', 'js/biljeznica'];
export function bundle(entry, { debug = false, sourcemap = false } = {}) {
  if (entry === BUNDLES['js/pdfjs.js']) return bundlePdf();
  const r = buildSync({
    entryPoints: [join(src, entry)], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'esnext',
    minify: !debug, charset: 'utf8', legalComments: 'none', logLevel: 'silent', sourcemap: sourcemap ? 'inline' : false, banner: { js: "'use strict';" },
  });
  return r.outputFiles[0].text;
}
// pdf.js u jednoj klasičnoj skripti: Worker je tekst unutar nje (stranica ga pokreće iz Blob URL-a pa vrijedi njezin CSP, i u PWA-u
// i u samostalnom HTML-u). JBIG2 i JPEG 2000 (skenirane stranice) rade JS inačicama umjesto wasma, da PDF kao nepouzdan ulaz ne ovisi o njemu;
// biblioteka ih inače dohvaća dinamičkim importom, pa ih zamjena niže uključuje u paket.
const PDFJS = join(root, 'node_modules', 'pdfjs-dist');
const PDF_LICENCES = ['LICENSE', 'wasm/LICENSE_PDFJS_OPENJPEG', 'wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_PDFJS_JBIG2', 'wasm/LICENSE_JBIG2', 'standard_fonts/LICENSE_FOXIT'];
let pdfBundle = null;
function bundlePdf() {
  if (pdfBundle) return pdfBundle;
  const worker = readFileSync(join(PDFJS, 'legacy/build/pdf.worker.mjs'), 'utf8');
  const dynamic = /await import\(\s*\/\*webpackIgnore: true\*\/\s*\/\*@vite-ignore\*\/\s*`\$\{WasmImage\.#wasmUrl\}\$\{this\._noWasmFilename\}`\)/g;
  if (worker.match(dynamic)?.length !== 1) throw new Error('pdf.js: očekivani dinamički import nije pronađen (promijenjena inačica?)');
  const options = { bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: true, charset: 'utf8', legalComments: 'none', logLevel: 'error', logOverride: { 'empty-import-meta': 'silent' } };
  const radnik = buildSync({ ...options, stdin: { resolveDir: PDFJS, contents: `import * as bezJbig2 from './wasm/jbig2_nowasm_fallback.js';
import * as bezOpenjpeg from './wasm/openjpeg_nowasm_fallback.js';
const BEZ_WASMA = { 'jbig2_nowasm_fallback.js': bezJbig2, 'openjpeg_nowasm_fallback.js': bezOpenjpeg };
${worker.replace(dynamic, 'BEZ_WASMA[this._noWasmFilename]')}` } }).outputFiles[0].text;
  const licences = PDF_LICENCES.map((p) => readFileSync(join(PDFJS, p), 'utf8').replace(/\/\*|\*\//g, '').trim()).join('\n\n----\n\n');
  const version = JSON.parse(readFileSync(join(PDFJS, 'package.json'), 'utf8')).version;
  pdfBundle = buildSync({
    ...options, entryPoints: [join(src, 'js/pdf.mjs')], loader: { '.pfb': 'base64' }, define: { PDF_RADNIK: JSON.stringify(radnik) },
    banner: { js: `/*! pdf.js ${version} (https://github.com/mozilla/pdf.js), OpenJPEG, JBIG2 (PDFium) i fontovi Foxit (PDFium)\n\n${licences}\n*/\n'use strict';` },
  }).outputFiles[0].text;
  return pdfBundle;
}
// Tekst datoteke iz src/ kakav je u izgrađenom izlazu: paketi iz modula ili izvorna datoteka.
export const sourceText = (p, { debug = false } = {}) => (BUNDLES[p] ? bundle(BUNDLES[p], { debug }) : readFileSync(join(src, p), 'utf8'));

const sha = (data) => createHash('sha256').update(data).digest('hex');

// Otisak svake datoteke ide u ?v= u index.html (promijeni se samo kad se ta datoteka promijeni).
export function stampAssets(html, hashOf) {
  return html.replace(/((?:href|src)="(?:css|js)\/[^"?]+)\?v=[^"]*"/g, (_m, head) => `${head}?v=${hashOf(head.replace(/^(?:href|src)="/, '')).slice(0, 10)}"`);
}

export function build({ debug = process.env.BUILD_DEBUG === '1' } = {}) {
  const raw = (p) => readFileSync(join(src, p));
  const text = (p) => (BUNDLES[p] ? bundle(BUNDLES[p], { debug }) : debug ? raw(p).toString('utf8') : minify(p, raw(p).toString('utf8')));
  const html = raw('index.html').toString('utf8');
  if (existsSync(dist)) rmSync(dist, { recursive: true });
  mkdirSync(dist, { recursive: true });
  const app = join(dist, 'app');
  cpSync(src, app, { recursive: true });
  for (const m of MODULE_SOURCES) rmSync(join(app, m), { recursive: true });
  // Sažete (ili izvorne) inačice JS-a i CSS-a, i iste bajtove u samostalnom HTML-u.
  const built = new Map();
  const assets = [...html.matchAll(/(?:href|src)="((?:css|js)\/[^"?]+)/g)].map((m) => m[1]).concat(lazyFiles(html));
  for (const path of assets) {
    const content = text(path);
    built.set(path, content);
    writeFileSync(join(app, path), content);
  }
  // Dodaci (SQL) nisu u ljusci ni u samostalnom HTML-u; bez njih build prolazi, a aplikacija javlja da ih nema.
  const dodaci = spremne();
  if (dodaci.length) { mkdirSync(join(app, 'dodaci')); cpSync(join(root, 'THIRD-PARTY-NOTICES.md'), join(app, 'dodaci', 'LICENCE.md')); }
  for (const [u, iz] of dodaci) { mkdirSync(dirname(join(app, u)), { recursive: true }); cpSync(iz, join(app, u)); }
  const hashes = new Map();
  const hashOf = (p) => {
    if (!hashes.has(p)) hashes.set(p, sha(built.has(p) ? built.get(p) : raw(p)));
    return hashes.get(p);
  };
  const stamped = stampLazy(stampAssets(html, hashOf), hashOf);
  writeFileSync(join(app, 'index.html'), stamped);
  const swSource = raw('sw.js').toString('utf8');
  const sw = stampServiceWorker(swSource, (p) => readFileSync(join(app, p)));
  writeFileSync(join(app, 'sw.js'), sw);
  const files = {};
  for (const f of [...built.keys(), 'index.html'].sort()) files[f] = sha(readFileSync(join(app, f)));
  writeFileSync(join(app, 'otisci.json'), JSON.stringify({ version: sw.match(/const VERSION = '([0-9a-f]+)'/)[1], debug, files }, null, 1) + '\n');
  const standalone = buildStandalone(html, (p) => (built.has(p) ? built.get(p) : raw(p).toString('utf8')), (p) => raw(p));
  writeFileSync(join(dist, 'ductura-studio.html'), standalone);
  return { bytes: Buffer.byteLength(standalone), debug, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { bytes, debug } = build({ debug: process.argv.includes('--debug') || process.env.BUILD_DEBUG === '1' });
  console.log(`dist/ductura-studio.html  ${bytes} B${debug ? ' (nesažeto)' : ''}`);
  console.log('dist/app/                 PWA');
}
