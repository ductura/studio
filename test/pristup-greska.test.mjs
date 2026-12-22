// Opis platna (pristup13.js) ne ostaje prazan ni kad ga studio ne uspije složiti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/js/pristup13.js', import.meta.url), 'utf8');

test('opis platna: nakon greške ostaje ime studija', () => {
  const P = vm.runInNewContext(source.slice(source.indexOf('var Pristup13='), source.indexOf('\n})();') + 7) + '\nPristup13', {
    Pro10: { get: () => ({ describe: () => { throw new Error('x'); } }) },
    fields: { beams: { title: 'Statika nosača' } },
    document: { createElement: () => ({ setAttribute() {}, textContent: '', isConnected: true }) },
  });
  const canvas = { isConnected: true, setAttribute() {}, after() {} };
  P.opisi(canvas, 'beams', {});
  assert.equal(canvas.__opis13.textContent, 'Statika nosača.');
});
