// PWA: manifest, ikone i popis datoteka service workera usklađen s index.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildStandalone, stampServiceWorker, BUNDLES } from '../scripts/build.mjs';
import { readSrc } from './pomocno/izvori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => join(root, 'src', p);
const read = readSrc;
const html = read('index.html');
const manifest = JSON.parse(read('manifest.webmanifest'));

function loadSw() {
  const module = { exports: {} };
  vm.runInNewContext(read('sw.js'), { module });
  return module.exports;
}
const clean = (p) => p.replace(/[?#].*$/, '');
const referenced = () => [
  ...[...html.matchAll(/<link rel="(?:stylesheet|manifest|apple-touch-icon)" href="([^"]+)"/g)].map((m) => m[1]),
  ...[...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => m[1]),
  // P-017: skupine koje se učitavaju na zahtjev moraju biti u SHELL (rad bez mreže)
  ...Object.values(JSON.parse(html.match(/id="skupine17">([^<]*)</)[1])).flat(),
].map(clean);

function pngSize(file) {
  const b = readFileSync(file);
  assert.equal(b.toString('latin1', 1, 4), 'PNG', `${file} nije PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('svaka datoteka iz index.html nalazi se u popisu service workera', () => {
  const { SHELL } = loadSw();
  const refs = referenced();
  assert.ok(refs.length > 60, 'index.html bi trebao imati sve module');
  for (const f of refs) assert.ok(SHELL.includes(f), `${f} nije u SHELL (src/sw.js)`);
  for (const icon of manifest.icons) assert.ok(SHELL.includes(icon.src), `${icon.src} nije u SHELL`);
  assert.ok(SHELL.includes('index.html') && SHELL.includes('./'));
});

test('popis service workera sadrži samo postojeće datoteke, bez ponavljanja', () => {
  const { SHELL, VERSION } = loadSw();
  assert.equal(VERSION, 'dev');
  assert.equal(new Set(SHELL).size, SHELL.length);
  for (const f of SHELL) if (f !== './') assert.ok(BUNDLES[f] ? existsSync(src(BUNDLES[f])) : existsSync(src(f)), `nema datoteke ${f}`);
  const extra = SHELL.filter((f) => !['./', 'index.html'].includes(f) && !f.startsWith('icons/') && !f.startsWith('fonts/') && !referenced().includes(f));
  assert.equal(extra.join(', '), '', 'u SHELL su datoteke koje index.html ne koristi');
});

test('pwa12.js je zadnja skripta u index.html', () => {
  const scripts = [...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map((m) => clean(m[1]));
  assert.equal(scripts.at(-1), 'js/pwa12.js');
});

test('manifest ima potrebna polja', () => {
  assert.equal(manifest.name, 'Ductura Studio');
  assert.equal(manifest.short_name, 'Studio');
  assert.equal(manifest.lang, 'hr');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#101112');
  assert.equal(manifest.background_color, '#101112');
  const purposes = manifest.icons.map((i) => `${i.sizes}:${i.purpose}`);
  for (const p of ['192x192:any', '512x512:any', '512x512:maskable']) assert.ok(purposes.includes(p), `manifest nema ikonu ${p}`);
});

test('ikone postoje i imaju točne dimenzije', () => {
  for (const icon of manifest.icons) {
    const [w, h] = pngSize(src(icon.src));
    assert.equal(`${w}x${h}`, icon.sizes, icon.src);
    assert.equal(icon.type, 'image/png');
  }
  assert.deepEqual(pngSize(src('icons/apple-touch-icon.png')), [180, 180]);
});

test('index.html povezuje manifest i ikonu za iOS', () => {
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style"/);
});

test('samostalni HTML nema manifest ni apple-touch-icon, ali ima pwa12', () => {
  const out = buildStandalone(html, read);
  assert.ok(!out.includes('rel="manifest"'));
  assert.ok(!out.includes('rel="apple-touch-icon"'));
  assert.ok(out.includes('const Pwa12='));
});

test('build upisuje verziju predmemorije prema sadržaju ljuske', () => {
  const sw = read('sw.js');
  const a = stampServiceWorker(sw, readSrc);
  assert.match(a, /const VERSION = '[0-9a-f]{12}';/);
  assert.equal(a, stampServiceWorker(sw, readSrc));
  const b = stampServiceWorker(sw, (p) => (p === 'js/pwa12.js' ? Buffer.from('promjena') : readSrc(p)));
  assert.notEqual(a, b);
});

test('tekstovi PWA dijela nemaju duge crtice', () => {
  for (const f of ['js/pwa12.js', 'sw.js', 'manifest.webmanifest']) assert.ok(!/[\u2013\u2014]/.test(read(f)), f);
});

test('P-053: index.html nema udvostručenih id-ova', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual([...new Set(dup)], []);
});
