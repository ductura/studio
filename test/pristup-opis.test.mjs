// Tekstualni opis platna (pristup13.js): hrvatske rečenice, bez ključeva i sirovih vrijednosti stanja.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadModules } from './pomocno/moduli.mjs';

const { Pro10 } = loadModules().exports.pro10; // stvarni studiji, pa opis čita isti rub kao crtež

// Samo prvi omot datoteke: ostatak pri učitavanju dira DOM.
const source = readFileSync(new URL('../src/js/pristup13.js', import.meta.url), 'utf8');
const P = vm.runInNewContext(source.slice(source.indexOf('var Pristup13='), source.indexOf('\n})();') + 7) + '\nPristup13', { Pro10 });
const raw = /\b(yaw|pitch|zoom|true|false|da cut|single|inside|selected|mask|tolH|idx|vp|sel|cols|step|bpm|points|parts|wires|notes|layers|levels|shots|files|pieces|hide|kind|shape|seq)\b/;
const say = (key, state) => {
  const t = P.sazetak(key, state);
  assert.doesNotMatch(t, raw, key + ': ' + t);
  return t;
};

test('stan: opis na hrvatskom', () => {
  const s = { yaw: 32, pitch: 35, zoom: 1, levels: [{ seats: [{}, {}, {}] }], level: 0, gap: 850, single: false, inside: false, x: 0, y: -2360, z: 1550 };
  assert.equal(say('arch', s), 'Arhitektura: prizemlje, pogled izvana, namještaja 3.');
  assert.equal(say('arch', { ...s, levels: [{ seats: [] }, { seats: [{}] }], level: 1, single: true, inside: true }), 'Arhitektura: etaža 1. kat (od ukupno 2), pogled iznutra, namještaja 1.');
});

test('sklop: mjere i vidljivi dijelovi', () => {
  const s = { yaw: 323, pitch: 24, zoom: 1, bore: 36, length: 53, outer: 68, spread: 25, hole: 20, shaft: -12, tolH: 10, tolS: 8, cut: true, mask: 5 };
  assert.equal(say('tech', s), 'Tehničko crtanje: presjek sklopa, provrt 36 mm, duljina 53 mm, vanjski promjer 68 mm, razmak dijelova 25 mm. Vidljivo: Osovina, Prsten.');
});

test('ostali studiji: rečenice, a skriveni nazivi iz anatomije ostaju skriveni', () => {
  assert.equal(say('code', { i: 1, files: [{ name: 'a.py' }, { name: 'b.py' }] }), 'Programiranje: datoteke a.py, b.py. Otvorena je b.py.');
  assert.equal(say('cinema', { i: 0, shots: [{ name: 'Svjetionik', sec: 2 }, { name: 'Brod', sec: 4 }] }), 'Film i animacija: kadrovi Svjetionik (2 s), Brod (4 s). Odabran je Svjetionik.');
  assert.equal(say('fashion', { i: 0, pieces: [{ name: 'Val', d: 255, sleeve: 110, hem: 70, waist: 47, print: 2, neck: 1 }] }),
    'Modni dizajn: modela 1. Odabran je Val: duljina 255, rukav 110, struk 47, širina ruba 70, tkanina karirana, ovratnik V izrez.');
  const points = [{ name: 'Lubanja' }, { name: 'Rebra' }];
  assert.equal(say('anatomy', { i: 1, layer: 0, hide: false, points }), 'Anatomija: kostur, oznake Lubanja, Rebra. Odabrana je Rebra.');
  assert.doesNotMatch(say('anatomy', { i: 1, layer: 1, hide: true, points }), /Lubanja|Rebra/);
  assert.equal(say('art', { idx: 0, texture: 2, grid: 0, layers: [{ name: 'Nebo', visible: true }, { name: 'Riva', visible: false }] }),
    'Likovni atelje: slojevi Nebo, Riva (skriven). Odabran je Nebo. Podloga lan, bez vodilica.');
  assert.equal(say('circuit', { selected: 0, wires: [[1, 2]], parts: [{ type: 'V', n: 9 }, { type: 'S', n: 1 }, { type: 'C', n: 1e-6 }] }),
    'Elektrotehnika: Izvor 9 V, Sklopka zatvorena, Kondenzator 0,000001 F. Vodiča: 1.');
  assert.equal(say('music', { bpm: 98, instrument: 1, notes: [[], []] }), 'Glazba: tempo 98, instrument Flauta, nota 2.');
  assert.equal(say('graphic', { page: 0, sel: 0, grid: false, pages: [{ items: [{ text: 'Ritam' }, { text: '' }] }, { items: [] }] }),
    'Grafički dizajn: stranica 1 od 2, objekata 2. Tekst: Ritam.');
});

test('stari zapisi i nepoznate vrste ne ispisuju ključeve', () => {
  assert.equal(say('music', { kind: 'music', bpm: 96, seq: [[0, 1]] }), 'Glazba: tempo 96, nota 1.');
  assert.equal(say('circuit', { kind: 'circuit', volts: 4.5, a: 100, b: 220, parallel: true }), 'Elektrotehnika: izvor 4,5 V, otpornici 100 Ω i 220 Ω, spojeni paralelno.');
  assert.equal(say('graphic', { kind: 'graphic', heading: 'Ritam', sub: 'Jesen', date: '' }), 'Grafički dizajn: tekst Ritam, Jesen.');
  assert.equal(say('model', { kind: 'model', shape: 'gear', size: 50, depth: 18, turn: -32 }), '3D model: zupčanik.');
  assert.equal(say('nesto', { kind: 'nesto', yaw: 3 }, 'x'), 'nesto.');
});

test('modni dizajn: čita se nacrtana širina ruba i kaže da je ograničena', () => {
  assert.match(say('fashion', { i: 0, pieces: [{ name: 'Val', d: 146, sleeve: 135, hem: 104, waist: 47, print: 0, neck: 0 }] }), /širina ruba 76 \(ograničena, upisano 104\)/);
});
