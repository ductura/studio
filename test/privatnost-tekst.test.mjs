import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('P-084: izjava o prijenosu jednaka je u dokumentu i aplikaciji', () => {
  const box = {};
  const paragraphs = [];
  const module = { exports: {} };
  const show = new Function('module', 'modal', 'el', 'btn', read('../src/js/sigurnost12.js') + '\nreturn privatnost12;');
  show(module, () => box, (tag, text, parent) => {
    if (tag === 'p' && parent === box) paragraphs.push(text);
    return {};
  }, () => {})();
  assert.deepEqual(paragraphs, module.exports.dataFlow);
  assert.equal(paragraphs.length, 4);
  assert.ok(read('../docs/PRIVATNOST.md').includes(paragraphs.join('\n\n')));
});
