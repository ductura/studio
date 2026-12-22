import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Nacrt PR-a dobiva samo brzu provjeru, a preglednici idu kad izađe iz nacrta i na mainu (.github/workflows/ci.yml).
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const job = (name) => new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [\\w-]+:\\n|$)`).exec(ci)[1];
const UVJET = "    if: ${{ github.event_name != 'pull_request' || !github.event.pull_request.draft }}\n";
const BEZ_NACRTA = ['e2e', 'preglednici'];

test('preglednici se preskaču samo na nacrtu, a brza provjera nikad', () => {
  for (const name of BEZ_NACRTA) assert.ok(job(name).includes(UVJET), name);
  for (const name of ['secret-scan', 'test']) assert.doesNotMatch(job(name), /^ {4}if:/m, name);
});

test('izlazak iz nacrta i povratak u nacrt pokreću novi CI, a grane nemaju drugi pokret na push', () => {
  const on = ci.slice(ci.indexOf('\non:\n'), ci.indexOf('\npermissions:'));
  assert.match(on, /^ {2}push: \{ branches: \[main\] \}$/m);
  assert.deepEqual(/types: \[([^\]]*)\]/.exec(on)[1].split(', ').sort(), ['converted_to_draft', 'opened', 'ready_for_review', 'reopened', 'synchronize']);
});

test('novi pokret istog PR-a otkazuje stari, a pokreti na mainu se ne otkazuju', () => {
  assert.match(ci, /^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.sha \}\}\n {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}\n/m);
});

test('ci-ok na nacrtu nije zelen: preskočeni preglednici mu nisu dopušteni', () => {
  const ok = job('ci-ok');
  // Preskočen ci-ok GitHub broji kao prolaz, pa se mora vrtjeti uvijek, a popis dopuštenih preskakanja mora ostati točno ovaj.
  assert.deepEqual(ok.match(/^ {4}if:.*$/gm), ['    if: ${{ always() }}']);
  assert.deepEqual(ok.match(/^ {6}allow-skipped:.*(\n {7,}.*)*$/gm), ["      allow-skipped: ${{ github.event_name != 'pull_request' && 'dependency-review' || '' }}"]);
  assert.deepEqual(ok.match(/^ {6}results:.*$/gm), ['      results: ${{ toJSON(needs) }}']);
  assert.match(ok, /^ {4}needs: \[secret-scan, dependency-review, test, e2e, preglednici\]$/m);
  for (const name of BEZ_NACRTA) assert.doesNotMatch(job(name), /continue-on-error/, name);
});
