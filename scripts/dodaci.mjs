#!/usr/bin/env node
// Dodaci za izvršavanje koda (docs/IZVRSAVANJE.md): preuzima datoteke s adresa izdanja u node_modules/.cache/dodaci
// i prihvaća ih samo ako se veličina i SHA-256 podudaraju s popisom u src/js/py-dodaci.js. Datoteke ne idu u git.
// build.mjs ih zatim kopira u dist/app/dodaci. Bez mreže build radi bez dodataka; u CI-ju je to pogreška.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const spremiste = join(root, 'node_modules', '.cache', 'dodaci');
const sha = (b) => createHash('sha256').update(b).digest('hex');

// Klasična skripta aplikacije je jedini popis: isti otisci vrijede za build i za provjeru na uređaju.
export function popis() {
  const m = { exports: {} };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'py-dodaci.js'), 'utf8'), { module: m });
  return m.exports.POPIS;
}
// Datoteke koje su već preuzete i ispravne: [putanja u dist/app, putanja u spremištu].
export function spremne() {
  const izlaz = [];
  for (const [kljuc, d] of Object.entries(popis())) {
    const dio = d.datoteke.map((f) => [`dodaci/${kljuc}/${d.inacica}/${f.ime}`, join(spremiste, f.sha256), f]);
    if (dio.every(([, p, f]) => existsSync(p) && sha(readFileSync(p)) === f.sha256)) izlaz.push(...dio.map(([a, p]) => [a, p]));
  }
  return izlaz;
}
export async function preuzmi(dohvati = fetch) {
  mkdirSync(spremiste, { recursive: true });
  for (const d of Object.values(popis())) {
    for (const f of d.datoteke) {
      const p = join(spremiste, f.sha256);
      if (existsSync(p) && sha(readFileSync(p)) === f.sha256) continue;
      const r = await dohvati(f.izvor);
      if (!r.ok) throw new Error(`${f.izvor}: ${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length !== f.bajtova || sha(b) !== f.sha256) throw new Error(`${f.izvor}: sadržaj se ne podudara s otiskom u src/js/py-dodaci.js`);
      writeFileSync(p, b);
      console.log(`${f.ime}  ${b.length} B`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await preuzmi(); } catch (e) {
    console.error('Dodaci nisu preuzeti: ' + e.message);
    if (process.env.CI) process.exit(1);
  }
}
