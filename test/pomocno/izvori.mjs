// Popis izvornih JS datoteka aplikacije (klasične skripte i ES moduli u podcrtežima), relativno od korijena repoa.
import { readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sourceText } from '../../scripts/build.mjs';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function jsSources(dir = 'src/js') {
  const out = [];
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) out.push(...jsSources(p));
    else if (/\.m?js$/.test(e.name)) out.push(p);
  }
  return out.sort();
}

// Tekst datoteke iz src/ kakav ulazi u izgrađeni izlaz: js/main.js je paket ES modula (nema datoteke u src/).
export const readSrc = (p) => sourceText(p);
