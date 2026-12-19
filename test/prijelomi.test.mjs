// P-031: codemod scripts/prijelomi.mjs (preslikavanje @media upita na kanonske prijelome).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obradi, preslikajUpite, nekanonskiRazlozi, popisUpitaIzCssa } from '../scripts/prijelomi.mjs';

const q = (s) => preslikajUpite(s).tekst;

test('P-031: max-width upiti idu na najbliži kanonski prijelom', () => {
  assert.equal(q('(max-width:710px)'), '(max-width:735px)');
  assert.equal(q('(max-width:740px)'), '(max-width:735px)');
  assert.equal(q('(max-width:360px)'), '(max-width:380px)');
  assert.equal(q('(max-width:380px)'), '(max-width:380px)');
  assert.equal(q('(max-width:500px)'), '(max-width:380px)');
  assert.equal(q('(max-width:870px)'), '(max-width:850px)');
  assert.equal(q('(max-width:940px)'), '(max-width:1050px)');
  assert.equal(q('(max-width:1190px)'), '(max-width:1280px)');
});

test('P-031: min-width je komplement max-width (735 / 736)', () => {
  assert.equal(q('(min-width:711px)'), '(min-width:736px)');
  assert.equal(q('(min-width:741px)'), '(min-width:736px)');
  assert.equal(q('(min-width:851px)'), '(min-width:851px)');
  assert.equal(q('(min-width:1051px) and (max-width:1200px)'), '(min-width:1051px) and (max-width:1280px)');
});

test('P-031: visine, orijentacija i zarezi', () => {
  assert.equal(q('(max-height:560px) and (orientation:landscape)'), '(max-height:500px) and (orientation:landscape)');
  assert.equal(q('(max-height:360px) and (orientation:landscape)'), '(max-height:370px) and (orientation:landscape)');
  assert.equal(q('(min-width:1051px) and (min-height:802px)'), '(min-width:1051px) and (min-height:801px)');
  assert.equal(q('(max-height:705px) and (orientation:portrait)'), '(max-height:700px) and (orientation:portrait)');
  assert.equal(q('(min-width:960px) and (min-height:816px)'), '(min-width:1051px) and (min-height:801px)');
  assert.equal(q('(max-width:900px),(max-height:580px)'), '(max-width:850px),(max-height:500px)');
  // dvaput isti upit u popisu se skuplja
  assert.equal(q('(max-width:735px),(max-width:710px)'), '(max-width:735px)');
});

test('P-031: upiti koji nisu mjere ostaju netaknuti', () => {
  for (const s of ['(hover:hover)', '(pointer:coarse)', '(prefers-reduced-motion:reduce)', 'print']) assert.equal(q(s), s);
});

test('P-031: prazan raspon i nepoznata sintaksa javljaju se kao greška, ne kao tiha izmjena', () => {
  assert.equal(preslikajUpite('(min-width:1051px) and (max-width:1060px)').greske.length, 1);
  assert.equal(preslikajUpite('(width<=700px)').greske.length, 1);
  assert.equal(preslikajUpite('(max-width:40em)').greske.length, 1);
});

test('P-031: nekanonskiRazlozi', () => {
  assert.deepEqual(nekanonskiRazlozi('(max-width:735px) and (min-width:381px)'), []);
  assert.deepEqual(nekanonskiRazlozi('(max-width:710px)'), ['max-width:710px']);
  assert.equal(nekanonskiRazlozi('(min-width:711px)').length, 1);
  assert.equal(nekanonskiRazlozi('(max-width:40em)').length, 1);
});

test('P-031: obrada je idempotentna i spaja susjedne iste blokove', () => {
  const ulaz = `a{color:red}\n@media(max-width:710px){.x{top:1px}}\n@media (max-width:735px){.y{top:2px}}\n@media(max-width:735px){.z{top:3px}}\nb{background:url(data:image/png;base64,AAA;BBB)}\n/* @media(max-width:710px){} */\n`;
  const r = obradi(ulaz);
  assert.equal((r.css.match(/@media/gi) ?? []).length, 2); // jedan spojeni blok + komentar
  assert.match(r.css, /@media\(max-width:735px\)\{\.x\{top:1px\}\.y\{top:2px\}\.z\{top:3px\}\}/);
  assert.match(r.css, /url\(data:image\/png;base64,AAA;BBB\)/);
  assert.equal(obradi(r.css).css, r.css);
  assert.deepEqual(r.greske, []);
});

test('P-031: blokove s različitim upitom ili s nečim između ne spaja', () => {
  const ulaz = '@media(max-width:735px){.a{x:1}}\n.b{y:1}\n@media(max-width:735px){.c{x:2}}\n@media(max-width:380px){.d{x:3}}';
  assert.equal(obradi(ulaz).css, ulaz);
  const kom = '@media(max-width:735px){.a{x:1}}\n/* odvojeno */\n@media(max-width:735px){.c{x:2}}';
  assert.equal(obradi(kom).css, kom);
});

test('P-031: ugniježđeni @media (@supports) se obrađuje, vlastiti zarez u stringu ne smeta', () => {
  const r = obradi('@supports(display:grid){@media(max-width:700px){.a[title="a{b;c"]{x:1}}}');
  assert.equal(r.css, '@supports(display:grid){@media(max-width:735px){.a[title="a{b;c"]{x:1}}}');
});

test('P-031: popis upita normalizira razmake', () => {
  assert.deepEqual(popisUpitaIzCssa('@media (max-width: 735px) and (orientation:portrait){a{x:1}}'), ['(max-width:735px) and (orientation:portrait)']);
});
