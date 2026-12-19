import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/css/pristup13.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../src/js/pristup13.js', import.meta.url), 'utf8');
test('P-023: dodirni ciljevi 44 px samo na dodirnim uređajima', () => {
  assert.match(css, /--hit:44px/);
  assert.match(css, /@media \(pointer:coarse\)\{[\s\S]*min-height:var\(--hit\)!important/);
});
