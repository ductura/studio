import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { commands, seconds, split, forBrowser, PREGLEDNICI } from '../scripts/e2e.mjs';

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
  const parts = JSON.parse(/dio: (\[\d[^\]]*\])/.exec(ci)[1]), n = Number(/scripts\/e2e\.mjs \$\{\{ matrix\.dio \}\}\/(\d+)/.exec(ci)[1]);
  assert.deepEqual(parts, Array.from({ length: n }, (_, i) => i + 1));
  assert.match(ci, /needs: \[[^\]]*\be2e\b[^\]]*\]/);
});

test('WebKit i Firefox: svaki dio ima svoj posao, nijedan test nije izostavljen', () => {
  const ci = read('.github/workflows/ci.yml'), job = /\n {2}preglednici:\n([\s\S]*?)(?=\n {2}[\w-]+:\n)/.exec(ci)[1];
  assert.match(job, /preglednik: \[webkit, firefox\]/); assert.match(job, /fail-fast: false/);
  assert.deepEqual(/dio: \[([^\]]*)\]/.exec(job)[1].split(', '), Object.keys(PREGLEDNICI));
  assert.match(job, /node scripts\/e2e\.mjs --preglednik \$\{\{ matrix\.dio \}\}/);
  const both = ['preglednici.mjs', 'smoke.mjs', 'izvoz-privatnost.mjs', 'ucitavanje.mjs', 'povijest.mjs 20', 'pohrana-utrka.mjs', 'pohrana-segmenti.mjs', 'kartice-utrka.mjs', 'pokretanje.mjs', 'python.mjs', 'python-safari.mjs', 'postupak.mjs'].map((t) => 'node test/e2e/' + t);
  const run = (engine) => Object.keys(PREGLEDNICI).flatMap((p) => forBrowser(p, engine));
  assert.deepEqual([...both, 'node test/e2e/zvuk.mjs'].filter((t) => !run('firefox').includes(t)), []);
  assert.deepEqual([...both, 'node test/e2e/trake.mjs --lezece', 'node test/e2e/safari-traka.mjs', 'node test/e2e/platno-dodir.mjs', 'node test/e2e/zvuk-bez-mikrofona.mjs'].filter((t) => !run('webkit').includes(t)), []);
  for (const t of run('webkit')) assert.ok(readFileSync(new URL('../' + t.split(' ')[1], import.meta.url)).length, t);
});

test('ci-ok čeka svaki posao, pa i svaki koji pokreće preglednik', () => {
  const ci = read('.github/workflows/ci.yml'), body = ci.slice(ci.indexOf('\njobs:\n') + 7), names = [...body.matchAll(/^ {2}([\w-]+):$/gm)].map((m) => m[1]);
  const needs = /needs: \[([^\]]*)\]/.exec(body.slice(body.indexOf('\n  ci-ok:')))[1].split(', ');
  const browsers = names.filter((n, i) => /test\/e2e|scripts\/e2e\.mjs/.test(body.slice(body.indexOf(`\n  ${n}:`), names[i + 1] ? body.indexOf(`\n  ${names[i + 1]}:`) : undefined)));
  assert.deepEqual(browsers, ['e2e', 'preglednici']);
  assert.deepEqual(names.filter((n) => n !== 'ci-ok').sort(), [...needs].sort());
});
