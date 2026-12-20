import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const module = { exports: {} };
vm.runInNewContext(readFileSync(new URL('../src/js/replay11.js', import.meta.url), 'utf8'), { module });
const replay = module.exports;

test('izbornik objekata uključuje uklonjene objekte i odvaja istoimene tekstove', () => {
  const item = { kind: 'text', text: ' Prvi\n  nacrt ' };
  const doc = { board: [
    { at: 1, op: 'add', id: 'a', item },
    { at: 2, op: 'add', id: 'b', item },
    { at: 3, op: 'move', id: 'a' },
    { at: 4, op: 'drop', id: 'a' },
  ], edits: [{ at: 2, kind: 'edit' }] };
  const { rows } = replay.trace(doc);
  const original = JSON.stringify(rows);
  const index = replay.objectIndex(rows);
  assert.deepEqual(JSON.parse(JSON.stringify(index)), [
    { key: 'object:a', name: '1. Tekst · Prvi nacrt', steps: 3, removed: true },
    { key: 'object:b', name: '2. Tekst · Prvi nacrt', steps: 1, removed: false },
  ]);
  assert.equal(JSON.stringify(rows), original);
  assert.equal(replay.timeline(replay.objectHistory(rows, index[0].key)).rows.at(-1).v.op, 'drop');
});

test('poništavanje i ponavljanje uklanjanja slijede redoslijed platna i kad se sat vrati unatrag', () => {
  const item = { kind: 'text', formula: true, text: 'x²' };
  const board = [
    { at: 1, id: 'x', op: 'add', item },
    { at: 9, id: 'x', op: 'drop' },
    { at: 6, id: 'x', op: 'add', history: 'undo', item },
  ];
  const entry = () => replay.objectIndex(replay.trace({ board }).rows)[0];
  assert.equal(entry().removed, false);
  assert.match(entry().name, /Formula/);
  board.push({ at: 7, id: 'x', op: 'drop', history: 'redo' });
  assert.equal(entry().removed, true);
  assert.equal(entry().steps, 4);
  const rows = replay.trace({ board }).rows;
  assert.deepEqual(Array.from(replay.objectHistory(rows, entry().key), r => r.i), [0, 1, 2, 3]);
  assert.deepEqual(Array.from(rows, r => r.i), [0, 2, 3, 1]);
});
