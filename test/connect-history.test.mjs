import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mod = {};
new Function('module', readFileSync(new URL('../src/js/bridge10.js', import.meta.url), 'utf8'))(mod);
test('Connect povezuje promjene istog naziva i preskače ponovljene otiske', () => {
  const entries = [['A',1],['a',2],['A',1],['B',3],['A',2],['A',2],['A',1]]
    .map(([name,sha256]) => ({ name, sha256 }));
  assert.deepEqual(mod.exports.neighbors(entries), {
    prev: [-1,-1,-1,-1,2,2,5],
    next: [4,-1,4,-1,6,6,-1],
  });
});
