import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { commands, seconds, split } from '../scripts/e2e.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const script = JSON.parse(read('package.json')).scripts['test:e2e'], list = commands(script);

test('svaki test u pregledniku izvodi se u točno jednom dijelu', () => {
  assert.equal(list.length, script.split('&&').length - 1, 'samo je build izostavljen');
  assert.ok(list.every((c) => /^node test\/e2e\/[\w-]+\.mjs( [\w-]+)*$/.test(c)), list.join('\n'));
  for (const n of [1, 2, 3, 4]) assert.deepEqual(split(list, n).flat().sort(), [...list].sort());
});

test('nijedan dio nije osjetno dulji od ostalih', () => {
  const times = split(list, 3).map((p) => p.reduce((s, c) => s + seconds(c), 0));
  assert.ok(Math.max(...times) - Math.min(...times) <= 60, times.join(', '));
});

test('CI pokreće sve dijelove i čeka ih', () => {
  const ci = read('.github/workflows/ci.yml');
  const parts = JSON.parse(/dio: (\[[^\]]*\])/.exec(ci)[1]), n = Number(/scripts\/e2e\.mjs \$\{\{ matrix\.dio \}\}\/(\d+)/.exec(ci)[1]);
  assert.deepEqual(parts, Array.from({ length: n }, (_, i) => i + 1));
  assert.match(ci, /needs: \[[^\]]*\be2e\b[^\]]*\]/);
});
