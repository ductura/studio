// Brojčana polja studija (js/broj13.js): zarez i točka, minus, nejasne tisućice, granice i koraci.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const module = { exports: {} };
new Function('module', readFileSync(new URL('../src/js/broj13.js', import.meta.url), 'utf8'))(module);
const Broj13 = module.exports;

test('zarez i točka čitaju se jednako, uz minus i zapis s eksponentom', () => {
  for (const [t, v] of [['0,5', 0.5], ['0.5', 0.5], ['-2,5', -2.5], ['\u22122,5', -2.5], ['0,25', 0.25], [',5', 0.5], ['12,', 12], [' 7 ', 7], ['+3', 3], ['1e-6', 1e-6], ['0.125', 0.125], ['1,234', 1.234], ['1234', 1234]])
    assert.deepEqual(Broj13.read(t), { value: v }, t);
});
test('prazno, nečitljivo i nejasno nisu broj', () => {
  assert.deepEqual(Broj13.read(' '), { error: 'empty' });
  for (const t of ['abc', '1,2,3', '1.2.3', '12a', '-', ',', '1 000', '1.234,5', 'Infinity', '0x10', '1e999'])
    assert.equal(Broj13.read(t).error, 'format', t);
  for (const t of ['1.234', '-12.500', '1.000.000']) assert.equal(Broj13.read(t).error, 'ambiguous', t);
});
test('broj se prikazuje sa zarezom', () => {
  assert.equal(Broj13.show(-2.5), '-2,5');
  assert.equal(Broj13.show(1e-9), '1e-9');
});
test('nude se samo zapisi koje polje prima, granice su čitljive, a primljena vrijednost leži na koraku', () => {
  assert.equal(Broj13.check('12.345', { min: 0, max: 999999, step: 0.01 }).message, 'Nejasan zapis. Upiši 12345.');
  assert.equal(Broj13.check('1.500', { min: 0, max: 999999, step: 1 }).message, 'Nejasan zapis. Upiši 1500.');
  assert.equal(Broj13.check('1.500', { min: 0, max: 100 }).message, 'Nejasan zapis. Upiši 1,500.');
  assert.equal(Broj13.check('12.345', { min: 0, max: 10, step: 0.01 }).message, 'Dopušteno je od 0 do 10.');
  assert.equal(Broj13.check('7', { min: 0, max: 6.0827625302982185 }).message, 'Dopušteno je od 0 do 6,0827.');
  assert.equal(Broj13.check('2', { min: 1e-9, max: 1 }).message, 'Dopušteno je od 0,000000001 do 1.');
  assert.equal(Broj13.check('0', { min: 0.1, max: 48 }).message, 'Dopušteno je od 0,1 do 48.');
  assert.deepEqual(Broj13.check('2,0000001', { step: 1 }), { value: 2 });
  assert.deepEqual(Broj13.check('0,2900000001', { step: 0.01 }), { value: 0.29 });
});
test('vrijednost za dlaku preko granice je granica, a sitne granice i dalje vrijede', () => {
  const L = 2.1999999999999997, kosa = Math.sqrt(37);
  assert.deepEqual(Broj13.check('2,2', { min: 0, max: L }), { value: L });
  assert.deepEqual(Broj13.check('6,082763', { min: 0, max: kosa }), { value: kosa });
  assert.match(Broj13.check('6,0828', { min: 0, max: kosa }).message, /^Dopušteno/);
  assert.match(Broj13.check('9e-10', { min: 1e-9, max: 1 }).message, /^Dopušteno/);
  assert.deepEqual(Broj13.check('1e-9', { min: 1e-9, max: 1 }), { value: 1e-9 });
  assert.match(Broj13.check('-0,0000001', { min: 0, max: 1 }).message, /^Dopušteno/);
});
test('granice i korak daju kratku poruku', () => {
  assert.deepEqual(Broj13.check('0,5', { min: 0.1, max: 48 }), { value: 0.5 });
  assert.equal(Broj13.check('-2,5', { min: 0.1, max: 48 }).message, 'Dopušteno je od 0,1 do 48.');
  assert.equal(Broj13.check('600', { min: -500, max: 500 }).message, 'Dopušteno je od \u2212500 do 500.');
  assert.equal(Broj13.check('2,5', { step: 1 }).message, 'Upiši cijeli broj.');
  assert.deepEqual(Broj13.check('999999,99', { step: 0.01 }), { value: 999999.99 });
  assert.equal(Broj13.check('1,005', { step: 0.01 }).message, 'Dopuštene su najviše 2 decimale.');
  assert.equal(Broj13.check('', {}).message, 'Upiši broj, na primjer 2,5.');
  assert.equal(Broj13.check('1.234', {}).message, 'Nejasan zapis. Upiši 1234 ili 1,234.');
  assert.equal(Broj13.check('1.000.000', {}).message, 'Nejasan zapis. Upiši 1000000.');
});
