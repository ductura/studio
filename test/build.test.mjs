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

