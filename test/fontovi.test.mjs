// P-018: fontovi su WOFF2 podskupovi; fonts.css je mali, a samostalni HTML ih umeće.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStandalone } from '../scripts/build.mjs';
import { readSrc } from './pomocno/izvori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = readSrc;

test('fonts.css ispod 70 KB i bez base64 TTF-a', () => {
  const css = read('css/fonts.css');
  assert.ok(Buffer.byteLength(css) < 70 * 1024);
  assert.ok(!/base64|font\/ttf/.test(css));
});

test('svaki font iz fonts.css je WOFF2 datoteka', () => {
  const files = [...read('css/fonts.css').matchAll(/url\(\.\.\/(fonts\/[^)]+)\)/g)].map((m) => m[1]);
  assert.equal(files.length, 4);
  for (const f of files) {
    const b = readFileSync(join(root, 'src', f));
    assert.equal(b.toString('latin1', 0, 4), 'wOF2', f);
    assert.ok(statSync(join(root, 'src', f)).size < 40 * 1024, `${f} je prevelik`);
  }
});

test('samostalni HTML umeće fontove kao base64 WOFF2', () => {
  const out = buildStandalone(read('index.html'), read);
  assert.equal((out.match(/url\(data:font\/woff2;base64,/g) || []).length, 4);
  assert.ok(!out.includes('../fonts/'));
});
