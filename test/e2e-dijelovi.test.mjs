import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { commands, seconds, split, forBrowser, PREGLEDNICI, NOCNI_WEBKIT, PYTHON_U_WEBKITU } from '../scripts/e2e.mjs';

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
  const both = ['preglednici.mjs', 'smoke.mjs', 'izvoz-privatnost.mjs', 'ucitavanje.mjs', 'povijest.mjs 20', 'pohrana-utrka.mjs', 'pohrana-segmenti.mjs', 'kartice-utrka.mjs', 'samo-citanje.mjs', 'pokretanje.mjs', 'python-safari.mjs', 'postupak.mjs', 'postupak-statika.mjs'].map((t) => 'node test/e2e/' + t);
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

test('python.mjs u WebKitu vrti se na točno jednom mjestu, a u PR CI se vraća sa sklopkom', () => {
  const python = 'node test/e2e/python.mjs', pr = Object.keys(PREGLEDNICI).flatMap((p) => forBrowser(p, 'webkit'));
  const nocni = read('.github/workflows/e2e-sporo.yml');
  assert.equal(pr.filter((t) => t === python).length + NOCNI_WEBKIT.filter((t) => t === python).length, 1);
  const sklopka = read('src/js/py-dodaci.js').match(/PYTHON_U_WEBKITU=[^;]*;/g); assert.equal(sklopka.length, 1, 'jedna sklopka, bez kopije u komentaru');
  assert.equal(PYTHON_U_WEBKITU, /const PYTHON_U_WEBKITU=true\b/.test(read('src/js/py-dodaci.js')));
  assert.match(read('src/js/py-dodaci.js'), /const PYTHON_U_WEBKITU=(true|false);/, 'sklopku čita scripts/e2e.mjs');
  assert.equal(pr.includes(python), PYTHON_U_WEBKITU);
  assert.match(nocni, /^ {4}- cron:/m);
  // Posao se doista vrti: nije isključen ni ublažen, a koraci su redom instalacija, build i test.
  const posao = /^ {2}python-webkit:\n((?: {4}.*\n|\n)*)/m.exec(nocni + '\n')[1];
  assert.doesNotMatch(posao, /^\s*(- )?(if|continue-on-error):/m);
  assert.deepEqual(posao.match(/^ {6}- run: .*$/gm).map((r) => r.trim()), ['- run: npm ci', '- run: scripts/paketi.sh npx --no-install playwright install-deps webkit', '- run: npx --no-install playwright install webkit', '- run: npm run build', '- run: node scripts/e2e.mjs --nocni-webkit']);
  assert.match(read('scripts/e2e.mjs'), /^ {4}if \(spawnSync\(bin, args, \{ stdio: 'inherit', env: \{ \.\.\.process\.env, PREGLEDNIK: 'webkit' \} \}\)\.status !== 0\) process\.exitCode = 1;$/m, 'pad noćnog testa ruši posao');
  assert.doesNotMatch(read('.github/workflows/ci.yml'), /--nocni-webkit/);
  assert.ok(Object.keys(PREGLEDNICI).flatMap((p) => forBrowser(p, 'firefox')).includes(python));
});

