// P-007 i P-041: šifrirana kopija je zadana, nešifrirani JSON traži potvrdu; otključavanje razlikuje vrste pogrešaka.
// Sve datoteke su sintetičke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModules } from './pomocno/moduli.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, 'src/js', p), 'utf8');
const D = loadModules().exports.devices;
const data = new TextEncoder().encode('{"sintetika":true}');
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());
const reason = async (p) => { try { await p; } catch (e) { return e.message; } return null; };

test('P-041: pogrešan kod daje AES-GCM grešku, a ne grešku oblika', async () => {
  const pin = D.passcode();
  const f = await bytes(await D.wrap(data, pin, { iterations: 100000 }));
  assert.equal(D.inspect(f), 'DUCTURA8');
  const e = await reason(D.unwrap(f, D.passcode()));
  assert.ok(e !== null && !['format', 'kratka', 'novija', 'oštećena', 'size'].includes(e));
  assert.match(D.explain(new Error(e), 'DUCTURA8'), /^Kod ne otvara ovu kopiju/);
  assert.deepEqual(new Uint8Array(await D.unwrap(f, pin)), data);
});

test('P-041: datoteka koja nije kopija Ductura (tekst, JSON, paket, prazna)', async () => {
  const cases = {
    nepoznata: new TextEncoder().encode('Ovo je obična tekstualna datoteka, dovoljno duga za zaglavlje.'),
    json: new TextEncoder().encode('{"format":"ductura-note-3","data":{}}'),
    paket: new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0]),
  };
  for (const [found, b] of Object.entries(cases)) {
    assert.equal(D.inspect(b), found);
    assert.equal(await reason(D.unwrap(b, D.passcode())), 'format');
  }
  assert.match(D.explain(new Error('format'), 'nepoznata'), /nije šifrirana kopija/);
  assert.match(D.explain(new Error('format'), 'json'), /Uvezi kopiju/);
  assert.match(D.explain(new Error('format'), 'paket'), /paket za Ducturu/);
  assert.equal(D.inspect(new Uint8Array(0)), 'kratka');
});

test('P-041: oštećena, prekinuta i novija datoteka', async () => {
  const pin = D.passcode();
  const f = await bytes(await D.wrap(data, pin, { iterations: 100000 }));
  // prekinuta: kraća od zaglavlja i autentikacijske oznake
  for (const n of [3, 8, 20, 41, 57]) {
    assert.equal(D.inspect(f.slice(0, n)), 'kratka', String(n));
    assert.equal(await reason(D.unwrap(f.slice(0, n), pin)), 'kratka');
  }
  // zaglavlje: nemoguć broj iteracija i nepoznat KDF
  const iter = f.slice(); new DataView(iter.buffer).setUint32(10, 5);
  assert.equal(await reason(D.unwrap(iter, pin)), 'oštećena');
  const kdf = f.slice(); kdf[9] = 0;
  assert.equal(await reason(D.unwrap(kdf, pin)), 'oštećena');
  // novija verzija zaglavlja ili oznake
  const ver = f.slice(); ver[8] = 4;
  assert.equal(await reason(D.unwrap(ver, pin)), 'novija');
  const magic = f.slice(); magic[7] = 0x39;
  assert.equal(D.inspect(magic), 'novija');
  assert.equal(await reason(D.unwrap(magic, pin)), 'novija');
  // prevelika
  assert.equal(await reason(D.unwrap(new Uint8Array(48000061), pin)), 'size');
  for (const m of ['novija', 'kratka', 'oštećena', 'size']) {
    const t = D.explain(new Error(m), m === 'size' ? 'DUCTURA8' : m);
    assert.ok(t.length > 20 && !/—|–/.test(t), m);
  }
  // izmijenjen bajt šifrata je neraspoznatljiv od pogrešnog koda (namjerno)
  const flipped = f.slice(); flipped[flipped.length - 1] ^= 1;
  const e = await reason(D.unwrap(flipped, pin));
  assert.match(D.explain(new Error(e), 'DUCTURA8'), /^Kod ne otvara ovu kopiju/);
});

test('P-041: stari DUCTURA7 se otvara i prepoznaje', async () => {
  const old = await bytes(await D.wrap(data, '123456789012', { legacy: true }));
  assert.equal(D.inspect(old), 'DUCTURA7');
  assert.deepEqual(new Uint8Array(await D.unwrap(old, '123456789012')), data);
  assert.equal(D.inspect(old.slice(0, 30)), 'kratka');
  assert.match(read('connect.js'), /Otvorena je stara kopija \(DUCTURA7\)/);
});

test('P-041: prikaz pogreške ne ovisi o ključu (vrsta se utvrđuje prije izvođenja ključa)', () => {
  const src = read('connect.js');
  assert.ok(src.indexOf('Devices8.inspect(raw)') < src.indexOf('await decrypt7(raw,pass)'));
  assert.doesNotMatch(src, /Provjeri kod i datoteku te koristi sigurnu stranicu/);
});

test('P-007: šifrirana kopija je zadana, nešifrirani JSON ide samo kroz potvrdu', () => {
  const nb = read('biljeznica/biljeznica.js'), shelf = read('shelf.js'), conn = read('connect.js');
  assert.match(nb, /function plainCopy8\(d,back,run\)/);
  assert.match(nb, /checkbox/);
  assert.match(nb, /go\.disabled=true/);
  // izbornici ne pozivaju backup izravno za nešifrirani izvoz
  assert.match(nb, /opt\('lock','Šifrirana kopija \(\.dkopija\)'[^\n]*undefined,true\)/);
  assert.match(nb, /plainCopy8\(doc,Kuke\.exportNote\)/);
  assert.match(shelf, /plainCopy8\(d\)/);
  assert.doesNotMatch(shelf, /close\(\);backup\(d\)/);
  assert.match(conn, /plainCopy8\(d,deviceMenu\)/);
  assert.doesNotMatch(conn, /btn\('Izvezi nešifriranu kopiju[^\n]*backup\(d\)/);
  assert.ok(nb.indexOf("'Šifrirana kopija (.dkopija)'") < nb.indexOf("'Nešifrirana kopija (.json)'"));
  // Potvrda navodi što datoteka sadrži.
  assert.match(nb, /obrisao[^\n]*nacrti[^\n]*privatni komentari/);
});
