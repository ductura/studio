// Okvir za migracije (P-008) na pravim zapisima Studija 11 (test/fixtures/v11-zapisi.json,
// izrađeni iz baseline/Ductura-Studio-v11.html skriptom test/e2e/izradi-v11-zapise.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { Migracije13 } from '../src/js/podaci/migracije13.js';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const digest = async (s) => createHash('sha256').update(s).digest('hex');
function load(name, extra = {}) {
  const ctx = { module: { exports: {} }, ...extra };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', name), 'utf8'), ctx);
  return ctx.module.exports;
}
const Papers = load('papers.js');
// Migracije13 čita Papers i digest kao globalna imena klasičnih skripti (studio.js, papers.js).
globalThis.Papers = Papers; globalThis.digest = digest;
const M = Migracije13;
const fixtures = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'v11-zapisi.json'), 'utf8'));
const json = (v) => JSON.stringify(v);

test('fixture sadrži prave zapise V11 (bez oznake verzije)', () => {
  assert.ok(fixtures.length >= 3);
  for (const f of fixtures) { assert.equal(f.raw.schemaVersion, undefined); assert.equal(M.version(f.raw), 11); assert.ok(M.needs(f.raw)); }
});

test('svi zapisi V11 prolaze migraciju s istim brojem događaja i otiskom', async () => {
  for (const { raw, hash, events } of fixtures) {
    const prije = await M.fingerprint(raw);
    assert.equal(prije.hash, hash, 'otisak izračunat u V11 jednak je izračunatom ovdje: ' + raw.name);
    const r = M.run(raw);
    assert.equal(r.from, 11); assert.equal(r.to, 12); assert.equal(r.doc.schemaVersion, 12);
    const poslije = await M.fingerprint(r.doc);
    assert.equal(poslije.events, events, raw.name); assert.equal(poslije.hash, hash, raw.name);
    assert.ok(M.same(prije, poslije));
    assert.equal(json(r.doc.strokes), json(raw.strokes), 'potezi bajt po bajt');
    assert.equal(json(r.doc.edits), json(raw.edits));
  }
});

test('ulazni zapis ostaje netaknut, a ponovno pokretanje ne mijenja ništa', () => {
  for (const { raw } of fixtures) {
    const kopija = json(raw);
    const a = M.run(raw);
    assert.equal(json(raw), kopija, 'izvorni zapis se ne mijenja');
    const b = M.run(a.doc);
    assert.deepEqual([...b.applied], []);
    assert.equal(json(b.doc), json(a.doc), 'idempotentno');
    assert.equal(M.needs(a.doc), false);
  }
});

test('korak koji ne uspije ostavlja zapis u starom obliku', () => {
  const { raw } = fixtures[0], kopija = json(raw);
  const koraci = [{ from: 11, to: 12, name: 'pokvaren', run() { throw new Error('x'); } }];
  assert.throws(() => M.run(raw, koraci), /migracija/);
  assert.equal(json(raw), kopija);
  assert.throws(() => M.run(raw, []), /migracija/, 'nedostaje korak');
});

test('niz koraka ide redom, a zapis iz novije verzije se odbija', () => {
  const dnevnik = [];
  const koraci = [
    { from: 11, to: 12, name: 'a', run(d) { dnevnik.push('a'); d.novo = 1; return d; } },
    { from: 12, to: 13, name: 'b', run(d) { dnevnik.push('b'); d.novo += 1; return d; } },
  ];
  const r = M.run(fixtures[0].raw, koraci, 13);
  assert.deepEqual(dnevnik, ['a', 'b']); assert.equal(r.doc.novo, 2); assert.equal(r.doc.schemaVersion, 13);
  assert.throws(() => M.run({ ...fixtures[0].raw, schemaVersion: 99 }), /novije/);
});

test('oštećen zapis ne ruši okvir: korak koji pukne daje kontroliranu pogrešku', () => {
  const korak = [{ from: 11, to: 12, name: 'p', run(d) { d.strokes.map((x) => x.p.length); return d; } }];
  assert.throws(() => M.run({ id: 'x', name: 'x', strokes: [null] }, korak), /migracija/);
});
