// Samostalni HTML izgrađen iz src/ mora sadržavati isti kôd kao polazni Studio 11.
// Kad se kôd namjerno promijeni, test usporedbe s polaznom verzijom ažurira se ili uklanja
// u istom PR-u, a provjera da build radi i ne ostavlja vanjske poveznice ostaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStandalone } from '../scripts/build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, 'src', p), 'utf8');
const blocks = (html) => [...html.matchAll(/<(script|style)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);

test('build ne ostavlja vanjske skripte ni stilove', () => {
  const out = buildStandalone(read('index.html'), read);
  assert.ok(!/<script[^>]* src=/.test(out));
  assert.ok(!/<link rel="stylesheet"/.test(out));
  assert.match(out, /<html lang="hr" data-portable>/);
});

test('build je deterministički', () => {
  assert.equal(buildStandalone(read('index.html'), read), buildStandalone(read('index.html'), read));
});

test('polazište V12: build sadrži točno kôd Studija 11 (zaključavanje polazišta)', () => {
  // Ovaj test vrijedi samo za polazni commit. PR koji namjerno mijenja kôd Studija
  // uklanja ga i oslanja se na test/e2e/smoke.mjs i vlastite testove.
  const base = readFileSync(join(root, 'baseline', 'Ductura-Studio-v11.html'), 'utf8');
  const built = buildStandalone(read('index.html'), read);
  const flat = (html) => blocks(html).join('').replace(/\s+/g, '');
  assert.equal(flat(built), flat(base));
});
