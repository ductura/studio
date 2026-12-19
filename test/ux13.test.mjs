// UX (P-036 do P-080): nazivi u sučelju, rječnik, manifest, datoteke modula.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const jsFiles = readdirSync(join(root, 'src/js')).map((f) => 'src/js/' + f);
const sources = [...jsFiles, 'src/index.html', 'src/manifest.webmanifest'];
// Samo tekst izvan komentara u retku (grubo: retke koji počinju s // preskačemo).
const lines = (file) => read(file).split('\n').map((t, i) => [i + 1, t]).filter(([, t]) => !/^\s*\/\//.test(t));

function scan(re, allow = () => false) {
  const hits = [];
  for (const f of sources) for (const [n, t] of lines(f)) if (re.test(t) && !allow(t, f)) hits.push(`${f}:${n}`);
  return hits;
}

test('P-036: u sučelju nema internih naziva verzija ni riječi prototip', () => {
  assert.deepEqual(scan(/Studio 1\d/), []);
  assert.deepEqual(scan(/'V(7|8|9|1[0-2])'/), []);
  assert.deepEqual(scan(/[Pp]rototip/), []);
  assert.deepEqual(scan(/Plan razvoja/), []);
});

test('P-037: pojmovnik postoji i zabranjene inačice naziva se ne koriste', () => {
  assert.ok(existsSync(join(root, 'docs/RJECNIK.md')));
  const forbidden = [
    /Novi rad/, /Prazna bilješka/, /Nova bilježnica/, /Moja bilježnica/, /Uvezi bilješku/, /Otvori kopiju/,
    /Privatna kopija/, /privatnu kopiju/, /privatne kopije/, /Privatnu kopiju/,
    /Preuzmi (?!aplikaciju|praznu bilježnicu)/, /Nova kopija/,
  ];
  for (const re of forbidden) assert.deepEqual(scan(re), [], String(re));
});

test('P-072: manifest ima file_handlers, launch_handler i share_target', () => {
  const m = JSON.parse(read('src/manifest.webmanifest'));
  const ext = m.file_handlers.flatMap((h) => Object.values(h.accept).flat());
  assert.ok(ext.includes('.ductura') && ext.includes('.dkopija'));
  assert.ok(m.launch_handler.client_mode.length > 0);
  assert.equal(m.share_target.method, 'POST');
  assert.equal(m.share_target.enctype, 'multipart/form-data');
  assert.ok(m.share_target.params.files[0].accept.includes('image/png'));
  const sw = read('src/sw.js');
  assert.ok(sw.includes("'dijeli'"), 'service worker obrađuje share_target');
});
