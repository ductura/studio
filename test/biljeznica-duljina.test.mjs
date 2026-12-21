// P-048 Platno K14: znakovni prolaz `visibleText` daje isto što i stari regex za označavanje oznaka (položaj pokazivača).
import test from 'node:test';
import assert from 'node:assert/strict';
import { visibleText } from '../src/js/biljeznica/duljina.js';

const staro = (s) => s.replace(/<[^>]*>?/g, '').replace(/&(?:amp|lt|gt|#8203);/g, 'x');
const primjeri = [
  '', 'običan tekst', '<p>Dobar <b>dan</b></p>', '<p>Šđčćž ŠĐČĆŽ</p>', '<p>a &amp; b &lt;c&gt; &#8203;</p>', 'tekst <b', 'tekst <', '<p>unos<', '<p>a</p><p>b<i',
  '< >x', 'a<>b', '<<>>', 'a>b', '<p data-fig="1">x</p>', '&am<b>p;', '&amp', '<p>Čaj &amp; kava</p><p>dru',
];
test('visibleText: isti rezultat kao stari regex na oznakama, nedovršenim oznakama, entitetima i hrvatskom tekstu', () => {
  for (const p of primjeri) assert.equal(visibleText(p), staro(p), JSON.stringify(p));
  assert.equal(visibleText('<p>ČĆ &amp;</p>').length, 4);
});
test('visibleText: isti rezultat na nasumičnim nizovima i svakom prefiksu', () => {
  const znakovi = ['<', '>', '&', ';', 'a', 'č', ' ', 'amp', 'lt', 'gt', '#8203', '<p>', '</p>', '<b', '"'];
  let seed = 11; const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    let s = ''; for (let j = rnd(25); j > 0; j--) s += znakovi[rnd(znakovi.length)];
    for (let e = 0; e <= s.length; e++) assert.equal(visibleText(s.slice(0, e)), staro(s.slice(0, e)), JSON.stringify(s.slice(0, e)));
  }
});
