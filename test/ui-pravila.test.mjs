// Pravila sučelja: bez obojenog lijevog ruba, bez ukrasne srednje točke i bez dugih crtica u vidljivim tekstovima.
// Iznimke su stvarne linije crteža i sadržaja te množenje u formulama; svaka je ovdje obrazložena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsSources } from './pomocno/izvori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const css = readdirSync(join(root, 'src', 'css')).filter((f) => f.endsWith('.css')).map((f) => 'src/css/' + f);

// Lijevi rub koji ostaje: [dio selektora, razlog].
const BORDERS = [
  ['#paper #special', 'razdjelnik ploče'],
  ['#writing #writingFoot', 'razdjelnik ploče'],
  ['#print13 blockquote', 'neutralni citat u ispisu'],
  ['#replayText .cursor', 'pokazivač reprodukcije'],
  ['.mat14grid .mat14bar', 'crta u matrici'],
  ['.mat14cases', 'zagrada sustava jednadžbi'],
];

test('nema novih lijevih rubova ni crta ulijevo nacrtanih sjenom', () => {
  const bad = [];
  for (const f of css) {
    for (const [, selector, body] of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(^|;)\s*border-(left|inline-start)(-width|-color|-style)?\s*:|box-shadow\s*:\s*inset\s+-?[1-9]\d*px\s+0(px)?\s+(?!0)/.test(body)) continue;
      if (!BORDERS.some(([part]) => selector.includes(part))) bad.push(`${f}: ${selector.trim()}`);
    }
  }
  assert.deepEqual(bad, []);
});

// Datoteke u kojima je srednja točka znak množenja (ili, u word.js, oznaka popisa u Wordu).
const MATH = ['analiza14', 'matrice14', 'racun14', 'nosacipostupak', 'nosaciui', 'izraz14', 'matematika14', 'word'];
const DOT = /[\u00b7\u2219\u22c5]|&middot;|\u2022(?!\u2022)/u;
// Pojedinačni redci drugdje: [datoteka, dio retka, razlog].
const LINES = [
  ['dxfuvoz', "'·':'2 1415'", 'oblik znaka u DXF fontu'],
  ['statizvjestaj', 'm.slopes', 'množenje u jednadžbi regresije'],
  ['bilj13', '••••', 'skriveni kod'],
  ['devices', '•••••', 'skriveni kod'],
];
const sources = () => [...jsSources(), ...css, 'src/index.html', 'src/manifest.webmanifest'];
const code = (f) => read(f).split('\n').map((t, i) => [i + 1, t]).filter(([, t]) => !/^\s*(\/\/|\*|\/\*)/.test(t)).map(([i, t]) => [i, t.replace(/\s\/\/\s.*$/, '')]);
const name = (f) => f.split(/[\\/]/).pop().replace(/\.\w+$/, '');

test('nema ukrasnih srednjih točaka u vidljivim tekstovima', () => {
  const bad = [];
  for (const f of sources()) {
    if (MATH.includes(name(f))) continue;
    for (const [n, t] of code(f)) if (DOT.test(t) && !LINES.some(([file, part]) => file === name(f) && t.includes(part))) bad.push(`${f}:${n}`);
  }
  assert.deepEqual(bad, []);
});

test('nema dugih crtica u vidljivim tekstovima', () => {
  // Te datoteke čitaju crticu iz unosa (brojevi i formule), ne ispisuju je.
  const PARSERS = ['dxfuvoz', 'izraz14', 'matrice14', 'racun14', 'statjezgra', 'tabljezgra'];
  const bad = [];
  for (const f of sources()) {
    if (PARSERS.includes(name(f))) continue;
    for (const [n, t] of code(f)) if (/[\u2013\u2014\u2015]|&[mn]dash;/.test(t)) bad.push(`${f}:${n}`);
  }
  assert.deepEqual(bad, []);
});
