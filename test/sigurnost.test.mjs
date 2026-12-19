// Sigurnost: šifrirana kopija (.dkopija, DUCTURA8 i stari DUCTURA7), prepoznavanje vrste datoteke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function load(file) {
  const module = { exports: {} };
  new Function('module', readFileSync(join(root, 'src/js', file), 'utf8'))(module);
  return module.exports;
}
const D = load('devices.js');
const P = load('paket12.js');
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());
const plain = new TextEncoder().encode('{"format":"ductura-note-3","tajna":"pas"}');
const dec = (b) => new TextDecoder().decode(b);

test('P-005: kod ima 20 znakova iz abecede bez sličnih znakova', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const c = D.passcode();
    assert.match(c, /^[2-9A-HJKLMNP-Z]{20}$/);
    assert.equal(D.validCode(c), true);
    seen.add(c);
  }
  assert.equal(seen.size, 200);
  assert.match(D.group('ABCDEFGHJKLMNPQRSTUV'), /^\w{5}-\w{5}-\w{5}-\w{5}$/);
  assert.equal(D.normalize(' abcde-fghjk lmnpq-rstuv '), 'ABCDEFGHJKLMNPQRSTUV');
});

test('P-005: novi oblik se otvara, pogrešan kod i izmjena zaglavlja se odbijaju', async () => {
  const code = D.passcode();
  const file = await bytes(await D.wrap(plain, code));
  assert.equal(dec(file.subarray(0, 8)), 'DUCTURA8');
  assert.equal(dec(new Uint8Array(await D.unwrap(file, code))), dec(plain));
  await assert.rejects(D.unwrap(file, D.passcode()));
  // svaki bajt zaglavlja je vezan uz šifrat (AAD), osim magije koja određuje oblik
  for (const i of [8, 9, 10, 13, 14, 20, 30, 41]) {
    const bad = file.slice();
    bad[i] ^= 1;
    await assert.rejects(D.unwrap(bad, code), `bajt ${i}`);
  }
  const cut = file.slice(0, file.length - 1);
  await assert.rejects(D.unwrap(cut, code));
});

test('P-005: nova kopija ne prima stari kod od 12 znamenki', async () => {
  await assert.rejects(D.wrap(plain, '123456789012'));
});

test('P-001: stara kopija DUCTURA7 sa 12 znamenki i dalje se otvara', async () => {
  const file = await bytes(await D.wrap(plain, '123456789012', { legacy: true }));
  assert.equal(dec(file.subarray(0, 8)), 'DUCTURA7');
  assert.equal(file.length, 36 + plain.length + 16);
  assert.equal(dec(new Uint8Array(await D.unwrap(file, '123456789012'))), dec(plain));
  await assert.rejects(D.unwrap(file, '123456789013'));
});

test('P-001: vrsta datoteke po magičnim bajtovima, ne po ekstenziji', async () => {
  const code = D.passcode();
  assert.equal(D.kind(await bytes(await D.wrap(plain, code))), 'kopija');
  assert.equal(D.kind(await bytes(await D.wrap(plain, '123456789012', { legacy: true }))), 'kopija');
  assert.equal(D.kind(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0])), 'paket');
  assert.equal(D.kind(new TextEncoder().encode('{"format":"ductura-note-3"}')), 'drugo');
  assert.equal(D.kind(new Uint8Array(3)), 'drugo');
  assert.equal(D.EXT, '.dkopija');
});

test('P-001: izvorni kod ne sprema šifriranu kopiju kao .ductura', () => {
  const read = (f) => readFileSync(join(root, 'src/js', f), 'utf8');
  assert.match(read('devices.js'), /\.dkopija'/);
  assert.doesNotMatch(read('devices.js'), /'\.ductura'/);
  assert.doesNotMatch(read('sync11.js'), /Biljeska\.ductura/);
  assert.match(read('izvoz12.js'), /'\.ductura'/); // paket za Ducturu ostaje .ductura
  assert.ok(P.FORMAT);
});
