// Čitači slika primaju i JPEG, uz iste stroge provjere kao za PNG. Ništa ne piše drukčije.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const require = createRequire(import.meta.url);
const Board = exports.board, Media = exports.media, Share11 = exports.share11;
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const PNG = 'data:image/png;base64,' + b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = 'data:image/jpeg;base64,' + b64([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 2, 3]);
const bad = {
  'PNG pod oznakom JPEG': 'data:image/jpeg;base64,' + PNG.split(',')[1],
  'HTML pod oznakom JPEG': 'data:image/jpeg;base64,' + b64(Buffer.from('<script>1</script>')),
  gif: 'data:image/gif;base64,R0lGODlh', svg: 'data:image/svg+xml;base64,PHN2Zz4=', webp: 'data:image/webp;base64,UklGRg==',
  'navodnik u nizu': JPEG + '" onerror="x', 'razmak': JPEG + ' ', 'bez base64': 'data:image/jpeg,/9j/abc', 'vanjska adresa': 'https://example.invalid/a.jpg',
};
const board = (src) => [{ id: 'a', op: 'add', at: 1, item: { src, kind: 'image', x: 0, y: 0, r: 0, k: 1, w: 10, h: 10 } }];
const record = (src) => ({ kind: 'image', src });

test('platno i zapis slike primaju PNG i JPEG, a ništa drugo', () => {
  for (const src of [PNG, JPEG]) { assert.doesNotThrow(() => Board.check(board(src))); assert.doesNotThrow(() => Media.validate(record(src))); }
  for (const [name, src] of Object.entries(bad)) { assert.throws(() => Board.check(board(src)), name); assert.throws(() => Media.validate(record(src)), name); }
  assert.throws(() => Board.check(board('data:image/jpeg;base64,/9j/' + 'A'.repeat(16000000))), 'prevelika');
});
test('prikaz za nastavnika prima sliku JPEG, a ne lažnu', () => {
  assert.match(Share11.presentation([{ kind: 'image', data: JPEG }]), /<img src="data:image\/jpeg;base64,\/9j\//);
  for (const [name, src] of Object.entries(bad)) assert.throws(() => Share11.presentation([{ kind: 'image', data: src }]), name);
});
test('paket: prilog JPEG mora imati potpis JPEG, pri slaganju i pri čitanju', async () => {
  const module = { exports: {} };
  const { readFileSync } = require('node:fs');
  new Function('module', readFileSync(new URL('../src/js/paket12.js', import.meta.url), 'utf8'))(module);
  const P = module.exports, block = (bytes) => ({ kind: 'image', title: 'Slika', data: {}, fromVariant: 'var_' + 'a'.repeat(32), assets: [{ name: 'slika.jpg', type: 'image/jpeg', bytes }] });
  const good = await P.createPackage({ blocks: [block(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]))], studioVersion: 'x' });
  assert.equal((await P.readPackage(good)).ok, true);
  await assert.rejects(P.createPackage({ blocks: [block(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))], studioVersion: 'x' }), /prilog/);
});
