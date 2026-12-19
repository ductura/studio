// P-056: lokalni zapis pogrešaka, s granicom i bez sadržaja rada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const ctx = { module: { exports: {} } };
vm.runInNewContext(readFileSync(new URL('../src/js/pogreske13.js', import.meta.url), 'utf8'), ctx);
const P = ctx.module.exports;
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('prsten čuva zadnjih 50 pogrešaka', () => {
  const ls = mem();
  for (let i = 0; i < 70; i++) P.record(P.entry('pogreška', 'greška ' + i, 'a.js', i + 1, 1, ''), ls);
  const list = P.read(ls);
  assert.equal(list.length, 50);
  assert.equal(list[0].message, 'greška 20');
  assert.equal(list[49].message, 'greška 69');
});

test('ista pogreška zaredom se broji, ne ponavlja', () => {
  const ls = mem();
  for (let i = 0; i < 5; i++) P.record(P.entry('pogreška', 'x', 'a.js', 3, 1, ''), ls);
  const list = P.read(ls);
  assert.equal(list.length, 1);
  assert.equal(list[0].n, 5);
});

test('izvještaj sadrži namjernu pogrešku, ali ne adrese s upitima ni predugi tekst', () => {
  const ls = mem();
  P.record(P.fromError({ message: 'Namjerna pogreška', filename: 'https://x.hr/js/studio.js?v=12&radni=tajna', lineno: 7, colno: 2, error: { stack: 'Error\n    at f (https://x.hr/js/studio.js?v=12:7:2)' } }), ls);
  P.record(P.fromRejection({ reason: new Error('a'.repeat(5000)) }), ls);
  const r = P.report({ now: 0, agent: 'UA' }, ls);
  assert.match(r, /Namjerna pogreška/);
  assert.match(r, /studio\.js:7:2/);
  assert.ok(!r.includes('tajna') && !r.includes('https://'));
  assert.ok(r.length < 3000);
  assert.match(r, /ne sadrži tekst ni poteze/);
});

test('pokvaren ili pun spremnik ne ruši zapisivanje', () => {
  const bad = { getItem: () => '{nije json', setItem() { throw new Error('puno'); }, removeItem() {} };
  assert.equal(P.read(bad).length, 0);
  assert.equal(P.record(P.entry('pogreška', 'x'), bad), false);
  assert.match(P.report({}, mem()), /Nema zabilježenih pogrešaka/);
});

test('clear briše zapis', () => {
  const ls = mem(); P.record(P.entry('pogreška', 'x'), ls); P.clear(ls);
  assert.equal(P.read(ls).length, 0);
});
