// P-048 Platno K14: `visibleText` (položaj pokazivača reprodukcije) daje isto što je dao raniji regex za uklanjanje oznaka.
// Očekivani nizovi su izračunati jednom iz starog izraza i zapisani kao literali.
import test from 'node:test';
import assert from 'node:assert/strict';
import { visibleText } from '../src/js/biljeznica/duljina.js';

const SLUCAJEVI = [
  ['prazan niz', '', ''],
  ['običan tekst', 'običan tekst', 'običan tekst'],
  ['oznake', '<p>Dobar <b>dan</b></p>', 'Dobar dan'],
  ['nedovršena oznaka na kraju', 'tekst <b', 'tekst '],
  ['samo znak <', '<p>unos<', 'unos'],
  ['prazna oznaka', 'a<>b', 'ab'],
  ['entiteti kao jedan znak', '<p>a &amp; b &lt;c&gt; &#8203;</p>', 'a x b xcx x'],
  ['entitet razdvojen oznakom', '&am<b>p;', 'x'],
  ['hrvatski tekst', '<p>Šđčćž ŠĐČĆŽ</p>', 'Šđčćž ŠĐČĆŽ'],
  ['atribut s točkom', '<p data-fig="1">x</p>', 'x'],
  ['nedovršeni entitet', '&amp', '&amp'],
];
test('visibleText: oznake, nedovršena oznaka, entiteti, hrvatski tekst', () => {
  for (const [naziv, ulaz, izlaz] of SLUCAJEVI) assert.equal(visibleText(ulaz), izlaz, naziv);
  assert.equal(visibleText('<p>Šđčćž ŠĐČĆŽ</p>').length, 11);
  assert.equal(visibleText('<p>a &amp; b &lt;c&gt; &#8203;</p>').length, 11);
});
