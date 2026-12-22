// P-089: dovršavanje snimljenih datoteka. Uzorci su sinusni ton od 440 Hz (ništa stvarno snimljeno), izrađeni ffmpegom 6 u oblicima
// kakve daje MediaRecorder: MP4 u fragmentima i WebM "uživo", oba bez trajanja u zaglavlju:
//   ffmpeg -f lavfi -i "sine=frequency=440:duration=3.2:sample_rate=48000" -ac 1 -c:a aac -b:a 24k -movflags +frag_keyframe+empty_moov+default_base_moof -frag_duration 1000000 ton-3221ms.mp4
//   ffmpeg -f lavfi -i "sine=frequency=440:duration=3.2:sample_rate=48000" -ac 1 -c:a libopus -b:a 16k -f webm -live 1 -cluster_time_limit 1000 ton-3221ms.webm
// Referenca za trajanje je ffprobe nad izlazom: 3,221333 s (MP4: 151 AAC okvir po 1024 uzorka na 48 kHz) i 3,221 s (WebM).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const file = (n) => new Uint8Array(readFileSync(new URL('../src/js/' + n, import.meta.url)));
const module = { exports: {} };
vm.runInNewContext(new TextDecoder().decode(file('zvukkontejner.js')), { module, DataView, Uint8Array });
const K = module.exports;
const uzorak = (n) => new Uint8Array(readFileSync(new URL('./fixtures/zvuk/' + n, import.meta.url)));
const ima = (b, s) => Buffer.from(b.buffer, b.byteOffset, b.length).includes(s);

test('MP4 iz fragmenata postaje običan MP4 s trajanjem', () => {
  const izvor = uzorak('ton-3221ms.mp4'), r = K.dovrsi(izvor);
  assert.ok(ima(izvor, 'moof') && ima(izvor, 'mvex'));
  assert.equal(r.mime, 'audio/mp4');
  assert.ok(Math.abs(r.ms - 3221.333) < .01, String(r.ms));
  assert.ok(!ima(r.bytes, 'moof') && !ima(r.bytes, 'mvex'));
  // moov ispred mdat: skok radi i dok se datoteka čita od početka
  const b = Buffer.from(r.bytes);
  assert.ok(b.indexOf('moov') < b.indexOf('mdat'));
  const mvhd = b.indexOf('mvhd') + 4;
  assert.ok(Math.abs(b.readUInt32BE(mvhd + 16) / b.readUInt32BE(mvhd + 12) - 3.221333) < .001, 'trajanje u mvhd');
  assert.ok(Math.abs(K.dovrsi(r.bytes).ms - r.ms) < .01, 'dovršena datoteka ostaje ista');
  assert.equal(K.dovrsi(r.bytes).bytes.length, r.bytes.length);
});

// Početak onoga što je MediaRecorder u Chromiumu 143 snimio s lažnog mikrofona (pištanje): zaglavlja su 64-bitna, zvuk je Opus.
// Referenca: ffprobe nad izvornikom javlja 2,061 s.
test('MP4 iz Chromea sa 64-bitnim zaglavljima', () => {
  const r = K.dovrsi(uzorak('chrome-2061ms.mp4')), b = Buffer.from(r.bytes);
  assert.equal(r.ms, 2061);
  assert.ok(!ima(r.bytes, 'moof'));
  for (const [n, ts, d] of [['mvhd', 12, 16], ['mdhd', 12, 16]]) { const i = b.indexOf(n) + 4; assert.equal(b[i], 0); assert.equal(b.readUInt32BE(i + d) / b.readUInt32BE(i + ts), 2.061, n); }
  assert.equal(K.dovrsi(r.bytes).ms, 2061);
});

test('WebM uživo dobiva trajanje i kazalo', () => {
  const r = K.dovrsi(uzorak('ton-3221ms.webm'));
  assert.equal(r.mime, 'audio/webm');
  assert.ok(Math.abs(r.ms - 3221) <= 1, String(r.ms));
  assert.ok(ima(r.bytes, Buffer.from([0x1c, 0x53, 0xbb, 0x6b])), 'Cues');
  assert.equal(K.dovrsi(r.bytes).ms, r.ms);
});

test('datoteka prekinuta na bilo kojem bajtu: trajanje ne raste preko sačuvanog, a poslije zaglavlja nikad ne nestane', () => {
  for (const [n, zaglavlje] of [['ton-3221ms.mp4', 2600], ['ton-3221ms.webm', 1000]]) {
    const izvor = uzorak(n);
    let prije = 0;
    for (let k = 0; k <= izvor.length; k += 37) {
      const dio = izvor.subarray(0, k), r = K.dovrsi(dio);
      if (r.ms === null) { assert.equal(r.bytes, dio); assert.equal(prije, 0, `${n}: trajanje nestalo na ${k}`); assert.ok(k < zaglavlje + 2000, `${n}: ${k}`); continue; }
      assert.ok(r.ms >= prije - .01 && r.ms <= 3222, `${n} ${k}: ${r.ms}`);
      prije = r.ms;
    }
    assert.ok(prije > 3000);
  }
});

test('nepoznat ili oštećen sadržaj vraća se nepromijenjen, bez trajanja', () => {
  for (const b of [new Uint8Array(0), new Uint8Array(500), Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 255, 1, 2]), new TextEncoder().encode('....ftypxxxxmoov')]) {
    const r = K.dovrsi(b);
    assert.equal(r.ms, null); assert.equal(r.bytes, b);
  }
});
