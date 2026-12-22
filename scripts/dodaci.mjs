#!/usr/bin/env node
// Dodaci za izvršavanje koda (docs/IZVRSAVANJE.md): preuzima datoteke s adresa izdanja u node_modules/.cache/dodaci
// i prihvaća ih samo ako se veličina i SHA-256 podudaraju s popisom u src/js/py-dodaci.js. Datoteke ne idu u git.
// build.mjs ih zatim kopira u dist/app/dodaci. Bez mreže build radi bez dodataka; u CI-ju je to pogreška.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { buildSync } from 'esbuild';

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
    if (dio.every(([, p, f]) => ispravna(p, f))) izlaz.push(...dio.map(([a, p]) => [a, p]));
  }
  return izlaz;
}
// Pyodide se isporučuje kao ES modul, a zaštićeni radnik je obična skripta bez importa. Zato se dvije izvorne datoteke
// spoje u jednu, a svaki dinamički import (grane za Node) pretvori u pogrešku. Rezultat ima vlastiti otisak u popisu:
// nova inačica esbuilda koja ga promijeni ruši build, pa se otisak mijenja svjesno.
const NPM = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
const PYTHON = [
  { ime: 'pyodide.mjs', bajtova: 17758, sha256: '1bb8cc14f9405aaa7cd4e00c12edd0a8539de9cc026618d6ee5a9663f367dc70', izvor: NPM + 'pyodide.mjs' },
  { ime: 'pyodide.asm.mjs', bajtova: 1250259, sha256: '22514b8be6980e28a02c8b1d6387ce8dfe666fc4edf8d547cff5dce29ff4d972', izvor: NPM + 'pyodide.asm.mjs' },
];
const ispravna = (p, f) => existsSync(p) && sha(readFileSync(p)) === f.sha256;
function provjereno(b, f, odakle) {
  if (b.length !== f.bajtova || sha(b) !== f.sha256) throw new Error(`${odakle}: sadržaj se ne podudara s otiskom (${b.length} B, ${sha(b)})`);
  return b;
}
async function jedna(f, dohvati) {
  const p = join(spremiste, f.sha256);
  if (!ispravna(p, f)) {
    const r = await dohvati(f.izvor);
    if (!r.ok) throw new Error(`${f.izvor}: ${r.status}`);
    writeFileSync(p, provjereno(Buffer.from(await r.arrayBuffer()), f, f.izvor));
    console.log(`${f.ime}  ${f.bajtova} B`);
  }
  return p;
}
async function python(dohvati) {
  const mapa = mkdtempSync(join(tmpdir(), 'dodaci-'));
  try {
    for (const f of PYTHON) writeFileSync(join(mapa, f.ime), readFileSync(await jedna(f, dohvati)));
    const r = buildSync({
      stdin: { resolveDir: mapa, contents: "import { loadPyodide } from './pyodide.mjs';import stvori from './pyodide.asm.mjs';globalThis.pokreniPyodide=(o)=>loadPyodide({...o,createPyodideModule:stvori});" },
      bundle: true, write: false, format: 'iife', platform: 'browser', external: ['node:*', 'ws'], minify: true, charset: 'utf8',
      legalComments: 'none', supported: { 'dynamic-import': false }, define: { 'import.meta.url': '"https://ductura.invalid/"' }, logLevel: 'error',
    });
    return Buffer.from(r.outputFiles[0].contents);
  } finally { rmSync(mapa, { recursive: true, force: true }); }
}
export async function preuzmi(dohvati = fetch) {
  mkdirSync(spremiste, { recursive: true });
  for (const f of Object.values(popis()).flatMap((d) => [...d.datoteke])) {
    if (f.izvor) await jedna(f, dohvati);
    else if (!ispravna(join(spremiste, f.sha256), f)) writeFileSync(join(spremiste, f.sha256), provjereno(await python(dohvati), f, f.ime));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await preuzmi(); } catch (e) {
    console.error('Dodaci nisu preuzeti: ' + e.message);
    if (process.env.CI) process.exit(1);
  }
}
