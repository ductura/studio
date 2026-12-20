import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load(name) {
  const ctx = { module: { exports: {} } };
  vm.runInNewContext(readFileSync(new URL(`../src/js/${name}.js`, import.meta.url), 'utf8'), ctx);
  return ctx.module.exports;
}
const { Tree11 } = load('tree11');
const Board = load('board');

test('Stablo čuva neposredni izvor, a zamjena A ne gubi treću varijantu', () => {
  const a = { id: 'a' };
  const b = { id: 'b', family: 'a', lineage11: { parent: 'a' } };
  const c = { id: 'c', family: 'a', lineage11: { parent: 'b' } };
  const graph = Tree11.outline([c, a, b]);
  assert.equal(graph[graph.find(row => row.d === c).parent].d, b);
  assert.equal(Tree11.outline([c])[0].parent, -1);
  const selected = [a, b, c];
  Tree11.choose(selected, 0, c);
  assert.deepEqual(selected, [c, b, a]);
});

test('Usporedba broji vidljive objekte, ne broj poteza ni redoslijed polja', () => {
  const add = (id, item) => ({ id, op: 'add', item });
  const log = [add('a', { x: 1 }), add('b', { state: { points: [1, 2], y: 1 } }), add('c', { x: 3 })];
  const base = Board.visible(log);
  const current = Board.visible([...log,
    { op: 'move', id: 'a', item: { x: 4 } },
    { op: 'move', id: 'a', item: { x: 1 } },
    add('b', { state: { y: 1, points: [1, 2] } }),
    { op: 'drop', id: 'c' }, add('d', { x: 3 }), add('e', { x: 5 })
  ]);
  assert.deepEqual({ ...Tree11.boardDelta(base, current) }, { added: 2, changed: 0, removed: 1 });
  current.get('b').state.points.reverse();
  assert.deepEqual({ ...Tree11.boardDelta(current, base) }, { added: 1, changed: 1, removed: 2 });
  assert.deepEqual({ ...Tree11.boardDelta(base, new Map()) }, { added: 0, changed: 0, removed: 3 });
});
