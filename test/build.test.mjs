// Samostalni HTML izgrađen iz src/: build radi, deterministički je i ne ostavlja vanjske poveznice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { buildStandalone } from '../scripts/build.mjs';
import { readSrc } from './pomocno/izvori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = readSrc;

test('build ne ostavlja vanjske skripte ni stilove', () => {
  const out = buildStandalone(read('index.html'), read);
  assert.ok(!/<script[^>]* src=/.test(out));
  assert.ok(!/<link rel="stylesheet"/.test(out));
  assert.match(out, /<html lang="hr" data-portable>/);
});

test('build je deterministički', () => {
  assert.equal(buildStandalone(read('index.html'), read), buildStandalone(read('index.html'), read));
});


// P-002: Content-Security-Policy u oba izlaza.
import { createHash } from 'node:crypto';
const cspOf = (h) => h.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)?.[1];
const sha = (t) => `'sha256-${createHash('sha256').update(t, 'utf8').digest('base64')}'`;

test('P-002: PWA index.html ima strogu CSP bez mreže i bez unsafe-eval', () => {
  const csp = cspOf(read('index.html'));
  assert.ok(csp, 'nema meta CSP');
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /connect-src 'self'/);
  // Odluka vlasnika 21. 12. 2026. (docs/IZVRSAVANJE.md): jedino proširenje je 'wasm-unsafe-eval'; eval ostaje zabranjen.
  assert.match(csp, /script-src 'self' 'wasm-unsafe-eval'(;|$)/);
  assert.doesNotMatch(csp, /'unsafe-eval'|https?:/);
  // 'unsafe-inline' samo za stilove (okviri srcdoc nasljeđuju CSP), nikad za skripte
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(csp.match(/script-src [^;]*/)[0], /unsafe-inline/);
  assert.match(read('index.html'), /<meta name="referrer" content="no-referrer">/);
});

test('P-002: samostalni HTML ima CSP s hashem svake umetnute skripte', () => {
  const out = buildStandalone(read('index.html'), read);
  const csp = cspOf(out);
  assert.ok(csp);
  assert.doesNotMatch(csp, /unsafe-eval|'self'|https?:/);
  assert.doesNotMatch(csp.match(/script-src [^;]*/)[0], /unsafe-inline/);
  assert.match(csp, /style-src 'unsafe-inline'/);
  // uključuje i skupine koje se učitavaju na zahtjev (P-017): ugrađene kao text/plain, hash u CSP-u
  const blocks = [...out.matchAll(/<script(?: type="text\/plain" data-skripta="[^"]*")?>([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length > 40);
  for (const [, body] of blocks) assert.ok(csp.includes(sha(body)), 'nedostaje hash umetnute skripte');
});

// P-055: sažimanje i otisci datoteka.
import { minify, stampAssets, build } from '../scripts/build.mjs';
import { readFileSync as rf } from 'node:fs';

test('sažimanje čuva globalna imena i hrvatske znakove', () => {
  const out = minify('x.js', "'use strict';\nconst Moj=(()=>{const unutarnje=1;return {a:unutarnje};})();\nfunction globalnaFunkcija(){return 'čćđšž';}\n");
  assert.match(out, /Moj=/); assert.match(out, /function globalnaFunkcija/); assert.ok(out.includes('čćđšž'));
  assert.ok(out.length < 110);
  assert.match(minify('x.css', '.a {  color : red ; }\n'), /^\.a\{color:red\}/);
  assert.equal(minify('x.txt', 'ostaje  isto'), 'ostaje  isto');
});

test('stampAssets mijenja samo otisak datoteke koja se promijenila', () => {
  const html = '<link rel="stylesheet" href="css/a.css?v=12"><script src="js/b.js?v=12"></script>';
  const a = stampAssets(html, (p) => ({ 'css/a.css': 'a'.repeat(64), 'js/b.js': 'b'.repeat(64) }[p]));
  assert.equal(a, '<link rel="stylesheet" href="css/a.css?v=aaaaaaaaaa"><script src="js/b.js?v=bbbbbbbbbb"></script>');
  const b = stampAssets(html, (p) => ({ 'css/a.css': 'c'.repeat(64), 'js/b.js': 'b'.repeat(64) }[p]));
  assert.ok(b.includes('css/a.css?v=cccccccccc') && b.includes('js/b.js?v=bbbbbbbbbb'));
});

test('dva builda daju iste bajtove, nesažeti način je veći i također deterministički', () => {
  const read = (f) => rf(join(root, 'dist', f));
  const snap = () => ({ html: read('ductura-studio.html'), sw: read('app/sw.js'), otisci: read('app/otisci.json'), idx: read('app/index.html') });
  build({ debug: false }); const a = snap();
  build({ debug: false }); const b = snap();
  for (const k of Object.keys(a)) assert.ok(a[k].equals(b[k]), k);
  build({ debug: true }); const d = snap(); build({ debug: true }); const e = snap();
  assert.ok(d.html.length > a.html.length);
  for (const k of Object.keys(d)) assert.ok(d[k].equals(e[k]), 'debug ' + k);
  const otisci = JSON.parse(a.otisci);
  assert.equal(otisci.debug, false); assert.ok(Object.keys(otisci.files).length > 60);
  assert.match(a.sw.toString(), /const VERSION = '[0-9a-f]{12}'/);
  assert.ok(!/\?v=12"/.test(a.idx.toString()));
  // Izvorni moduli (ulazi paketa) ne idu u dist/app; paketi su na mjestu klasičnih skripti.
  for (const m of ['js/main.mjs', 'js/podaci', 'js/ljuska', 'js/platno.mjs', 'js/platno']) assert.ok(!existsSync(join(root, 'dist', 'app', m)), m);
  assert.ok(existsSync(join(root, 'dist', 'app', 'js', 'studio.js')));
  build({ debug: false });
});
