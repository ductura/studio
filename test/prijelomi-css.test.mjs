// P-031: u src/css smiju biti samo kanonski prijelomi (scripts/prijelomi.mjs, docs/PRIJELOMI.md).
// Ako padne: pokreni `node scripts/prijelomi.mjs` i provjeri izgled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('P-031: node scripts/prijelomi.mjs --provjera nad src/css (nema nekanonskih @media upita)', () => {
  let izlaz = '';
  try {
    izlaz = execFileSync(process.execPath, ['scripts/prijelomi.mjs', '--provjera'], { cwd: root, encoding: 'utf8' });
  } catch (e) {
    assert.fail(`Nekanonski @media upiti u src/css:\n${e.stdout}`);
  }
  assert.match(izlaz, /Svi upiti su kanonski/);
});
