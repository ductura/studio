// Vrsta poruke zadaje se na mjestu poziva (ljuska/dijalog.js): sve neoznačeno smatra se odbijanjem i ostaje na zaslonu.
// Ovaj test popisuje pozive koji zvuče kao potvrda, a nisu tako označeni (drugi argument true).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/js/', import.meta.url));
const files = readdirSync(root, { recursive: true }).filter((f) => /\.m?js$/.test(f) && !/pdfjs/.test(f));
// Argumenti svakog poziva toast(...) i report(...).
function calls(src) {
  const out = [];
  for (const m of src.matchAll(/(?<![A-Za-z0-9_.$])(?<!function )(toast|report)\(/g)) {
    let i = m.index + m[0].length, depth = 1, quote = '';
    const from = i;
    for (; depth && i < src.length; i++) {
      const c = src[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; }
      else if (c === '\'' || c === '"' || c === '`') quote = c;
      else if (c === '(') depth++; else if (c === ')') depth--;
    }
    out.push(src.slice(from, i - 1));
  }
  return out;
}
const CONFIRMS = /kopiran[ao]?\b|izvezen|spremljen[ao]?\b|uvezen[ao]?\b|dodani\b|sačuvan|je na platnu|u portfelju|je spremna|obrisan\b|uključeno|isključeno|vraćeno|na kraju teksta|prati tvoje|zalijepljeno/i;
const REFUSES = /(^|[\s(„'])(nije|nisu|nema|ne|odaberi|provjeri|najprije)([\s.,:;”)']|$)/i;

// Namjerno ostaje na zaslonu: dio zalijepljenog nije upisan.
const KEPT = /Za cijelu tablicu/;
test('potvrda bez oznake: svaka je poziv s drugim argumentom', () => {
  const unmarked = files.flatMap((f) => calls(readFileSync(root + f, 'utf8'))
    .filter((a) => CONFIRMS.test(a) && !REFUSES.test(a) && !KEPT.test(a) && !/,\s*(true|!clash)$/.test(a))
    .map((a) => f + ': ' + a.slice(0, 80)));
  assert.deepEqual(unmarked, []);
});

test('poznata odbijanja nisu označena kao potvrde', () => {
  const marked = files.flatMap((f) => calls(readFileSync(root + f, 'utf8')).filter((a) => /,\s*true$/.test(a)));
  const wrong = marked.filter((a) => /Ukloni neki|mjesta za|granica|slobodna mjesta|više od|Dopušteno|Upiši|Izvezi komentare|Završi crtanje|Postavi pokazivač|redaka i|Druga je kartica/.test(a));
  assert.deepEqual(wrong, []);
});
