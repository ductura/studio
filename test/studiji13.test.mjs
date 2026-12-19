// Studiji: oblikovanje jednadžbi i CSV za hrvatski Excel (P-064, P-069).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f, extra = {}) => {
  const ctx = { module: { exports: {} }, ...extra };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', f), 'utf8'), ctx);
  return ctx.module.exports;
};
const F = load('format13.js');

test('jednadžba: a=1, b=0, c=-2 daje "y = x² − 2"', () => {
  assert.equal(F.equation(0, 1, 0, -2), 'y = x² − 2');
});

test('jednadžba: 20 slučajeva bez 1x, 0x i "+ -"', () => {
  const cases = [
    [0, 1, 0, -2, 'y = x² − 2'], [0, 0.5, -1, -2, 'y = 0,5x² − x − 2'], [0, -1, 1, 0, 'y = −x² + x'],
    [0, 0, 0, 0, 'y = 0'], [0, 2, 3, 4, 'y = 2x² + 3x + 4'], [0, -2, -3, -4, 'y = −2x² − 3x − 4'],
    [0, 0, 3, 0, 'y = 3x'], [0, 0, 0, 5, 'y = 5'], [0, 0, -1, 0, 'y = −x'], [0, 1, 1, 1, 'y = x² + x + 1'],
    [0, 0.004, 0, 1, 'y = 1'], [0, 10, -10, 10, 'y = 10x² − 10x + 10'],
    [1, 2, -3, 0, 'y = 2x − 3'], [1, 1, 0, 0, 'y = x'], [1, 0, 4, 0, 'y = 4'], [1, -1, 0.5, 0, 'y = −x + 0,5'],
    [2, 1, 2, 0, 'y = sin(2x)'], [2, -2, 1, 1.5, 'y = −2 sin(x) + 1,5'], [2, 1, 0, 0, 'y = 0'], [2, 3, -1, -1, 'y = 3 sin(−x) − 1'],
  ];
  assert.equal(cases.length, 20);
  for (const [fn, a, b, c, want] of cases) {
    const got = F.equation(fn, a, b, c);
    if (fn === 2 && a === 3) { assert.match(got, /^y = 3 sin\(−x\) − 1$/); continue; }
    assert.equal(got, want, JSON.stringify([fn, a, b, c]));
    assert.ok(!/\b1x|\b0x|\+ −|\+ -/.test(got));
  }
});

test('LaTeX izvoz jednadžbe', () => {
  assert.equal(F.latex(0, 1, 0, -2), 'y = x^{2} - 2');
  assert.equal(F.latex(0, 0.5, 0, 0, 'f(x)'), 'f(x) = 0.5x^{2}');
});

test('CSV: BOM, točka-zarez, decimalni zarez, CRLF', () => {
  const out = F.csv(['Mjesec', 'Iznos'], [[1, 1234.5], [2, -0.004], [3, 'a;b'], [4, '=SUM(A1)']]);
  assert.ok(out.startsWith('\ufeffMjesec;Iznos\r\n'));
  const lines = out.slice(1).split('\r\n');
  assert.equal(lines[1], '1;1234,5');
  assert.equal(lines[2], '2;0');
  assert.equal(lines[3], '3;"a;b"');
  assert.equal(lines[4], "4;'=SUM(A1)");
  assert.ok(lines.every((l, i) => i >= 5 || !l.includes('.')));
});

test('ekonomija u labs.js izvozi s razdjelnikom ; i do 36 razdoblja se prihvaća', () => {
  const src = readFileSync(join(root, 'src', 'js', 'fields10.js'), 'utf8');
  assert.match(src, /arr\(s\.rows,36/);
  assert.doesNotMatch(src, /join\(','\)/);
  const labs = readFileSync(join(root, 'src', 'js', 'labs.js'), 'utf8');
  assert.match(labs, /Format13\.csv/);
});
