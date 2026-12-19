// Samostalni HTML izgrađen iz src/: build radi, deterministički je i ne ostavlja vanjske poveznice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStandalone } from '../scripts/build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, 'src', p), 'utf8');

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
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-eval|https?:/);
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
  const blocks = [...out.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length > 40);
  for (const [, body] of blocks) assert.ok(csp.includes(sha(body)), 'nedostaje hash umetnute skripte');
});
