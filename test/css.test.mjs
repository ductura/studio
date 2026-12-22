// P-050: CSS bez zapletenih slojeva. Datoteke su poredane kao u index.html (kaskada ide tim redom).
// 1) isto svojstvo istog selektora (uz isti media upit) ne smije biti definirano u dva pravila,
// 2) !important samo na popisu opravdanih iznimki, 3) ponovljene boje samo kao tokeni iz tokens.css.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss, compact } from './pomocno/css.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cssDir = join(root, 'src', 'css');
const html = readFileSync(join(root, 'src', 'index.html'), 'utf8');
const files = [...html.matchAll(/<link rel="stylesheet" href="css\/([^"?]+)/g)].map((m) => m[1]);
const parsed = files.map((f) => parseCss(readFileSync(join(cssDir, f), 'utf8'), f));
const rules = parsed.flat().filter((r) => r.selectors);

test('P-050: svaka CSS datoteka je povezana u index.html i obratno', () => {
  const onDisk = readdirSync(cssDir).filter((f) => f.endsWith('.css')).sort();
  assert.deepEqual([...files].sort(), onDisk);
  assert.equal(files[0], 'fonts.css');
  assert.equal(files[1], 'tokens.css');
});

// Prvo pravilo je rezervna vrijednost za preglednike bez dvh jedinica; novija je u kasnijem pravilu.
const FALLBACK_PAIRS = new Set([
  '|#contents .listbox|max-height',
  '|#contents .showExample|height',
  '@media(max-width:735px)|#dialog[data-page=studios] .studioCards|max-height',
  '|.range8 img|height',
  '@media(max-height:500px) and (min-width:736px)|.mStage9|height',
]);

test('P-050: nijedno svojstvo istog selektora nije definirano u dva pravila', () => {
  const seen = new Map();
  for (const r of rules) {
    for (const d of r.declarations) {
      for (const s of r.selectors) {
        const key = `${compact(r.media).replace(/ /g, '')}|${compact(s)}|${d.prop}`;
        const alt = `${compact(r.media)}|${compact(s)}|${d.prop}`;
        if (!seen.has(key)) seen.set(key, { rules: new Set(), alt });
        seen.get(key).rules.add(r);
      }
    }
  }
  const dup = [...seen].filter(([, v]) => v.rules.size > 1 && !FALLBACK_PAIRS.has(v.alt)).map(([, v]) => v.alt);
  assert.deepEqual(dup, [], `Duplicirane deklaracije:\n${dup.join('\n')}`);
});

// Opravdane iznimke: pristupačnost, ispis, korisnikove postavke sustava i atribut hidden.
// Svaka je u izvoru označena komentarom s razlogom.
const IMPORTANT_OK = new Set([
  '|[hidden]|display',
  '@media(max-width:735px)|#app[data-studio]:not([data-studio=""]) #count|visibility',
  '|#contents .revSide10 .go10|min-height',
  '|#contents .revSide10 .go10|font-size',
  '@media (pointer:coarse)|button,[role=button],summary,select,input[type=button],input[type=submit]|min-width',
  '@media (pointer:coarse)|button,[role=button],summary,input[type=button],input[type=submit]|min-height',
  '@media (pointer:coarse)|input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]),select,textarea|min-height',
  '|:focus-visible|outline',
  '|#modalName:focus,#modalName:focus-visible|outline',
  '|.boardStage>canvas:focus-visible|outline-offset',
  '|#dialog:focus-visible|outline',
  '|.srOnly13|position',
  '|html.kbd13 dialog[open]|max-height',
  '@media (orientation:landscape) and (max-height:500px) and (pointer:coarse)|body:not(.ladica13) :is(footer#player,#sketchBar,#statusLine)|display',
]);
const IMPORTANT_MEDIA_OK = [/^@media \(prefers-reduced-motion:reduce\)$/, /^@media print$/];

test('P-050: !important samo na popisu opravdanih iznimki', () => {
  const bad = [];
  for (const r of rules) {
    for (const d of r.declarations) {
      if (!d.important) continue;
      const key = `${compact(r.media)}|${r.selectors.map(compact).join(',')}|${d.prop}`;
      if (IMPORTANT_OK.has(key) || IMPORTANT_MEDIA_OK.some((re) => re.test(compact(r.media)))) continue;
      bad.push(`${r.file}: ${key}`);
    }
  }
  assert.deepEqual(bad, [], `Novi !important:\n${bad.join('\n')}`);
});

test('P-050: heksadecimalna boja koja se ponavlja mora biti token iz tokens.css', () => {
  const count = new Map();
  for (const r of rules) {
    if (r.file === 'tokens.css' || r.selectors.some((s) => s.includes('::backdrop'))) continue;
    for (const d of r.declarations) {
      for (const m of d.value.matchAll(/#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{4}\b|#[0-9a-f]{3}\b/gi)) {
        let h = m[0].toLowerCase().slice(1);
        if (h.length <= 4) h = [...h].map((c) => c + c).join('');
        count.set(h, (count.get(h) || 0) + 1);
      }
    }
  }
  const repeated = [...count].filter(([, n]) => n > 1).map(([h, n]) => `#${h} x${n}`);
  assert.deepEqual(repeated, [], `Ponovljene boje izvan tokens.css: ${repeated.join(', ')}`);
});
