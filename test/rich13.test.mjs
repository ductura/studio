// P-054: oblikovanje teksta bez document.execCommand (Selection/Range). Ponašanje u pregledniku
// pokriva tok "oblikovanje teksta bez execCommand" u test/e2e/regresija.mjs; ovdje su čisti dijelovi i ožičenje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModules } from './pomocno/moduli.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const { exports: X } = loadModules();

test('Rich.stored: skida nevidljive znakove i ispražnjene oznake, ostalo ne dira', () => {
  const R = X.rich13;
  assert.ok(R, 'rich13 se izvozi za Node');
  assert.equal(R.stored('<p>a\u200bb</p>'), '<p>ab</p>');
  assert.equal(R.stored('<p>ab<b>\u200b</b></p>'), '<p>ab</p>');
  assert.equal(R.stored('<p><b><i>\u200b</i></b>x</p>'), '<p>x</p>');
  assert.equal(R.stored('<p><b>x</b></p>'), '<p><b>x</b></p>');
  assert.equal(R.stored('<p>&#8203;</p>'), '<p>&#8203;</p>', 'oznaka skice je entitet i ostaje');
  assert.equal(R.stored('<ul><li><br></li></ul>'), '<ul><li><br></li></ul>');
});

test('P-054: rich13.js je u index.html i sw.js prije korisnika, a pozivi execCommand su izolirani', () => {
  const html = read('src/index.html'), sw = read('src/sw.js');
  const at = (s, f) => s.indexOf(f);
  for (const user of ['sheets-ui', 'notebook']) {
    assert.ok(at(html, 'js/rich13.js') > 0 && at(html, 'js/rich13.js') < at(html, `js/${user}.js`), user);
    assert.ok(at(sw, "'js/rich13.js'") > 0 && at(sw, "'js/rich13.js'") < at(sw, `'js/${user}.js'`), user);
  }
  for (const f of ['src/js/biljeznica/biljeznica.js', 'src/js/sheets-ui.js', 'src/js/ux13.js']) {
    assert.doesNotMatch(read(f), /execCommand|queryCommand/, f);
  }
  const rich = read('src/js/rich13.js');
  assert.equal((rich.match(/execCommand/g) || []).length, 2, 'u pomoćnoj datoteci samo zamjena za kopiranje (komentar i poziv)');
  assert.doesNotMatch(rich, /[\u2013\u2014]|<[^>]*\son\w+=/);
});
