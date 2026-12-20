// Učitava globalne skripte iz src/js u zajednički vm kontekst (kao preglednik, redom iz index.html),
// ali samo one koje se izvoze za Node. Vraća njihove module.exports po nazivu datoteke.
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import { bundle } from '../../scripts/build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const indexHtml = readFileSync(join(root, 'src', 'index.html'), 'utf8');
// Skripte iz index.html redom, zatim skupine koje se učitavaju na zahtjev (P-017, popis #skupine17), kao nakon otvaranja svih.
export const EAGER = [...indexHtml.matchAll(/<script[^>]* src="js\/([^"?]+)\.js/g)].map((m) => m[1]);
export const LAZY = Object.values(JSON.parse(indexHtml.match(/id="skupine17">([^<]*)</)[1])).flat().map((p) => p.replace(/^js\//, '').replace(/\.js.*$/, ''));
export const ORDER = [...EAGER, ...LAZY];
// Klasične skripte koje se izvoze za Node (module.exports). Sklopljeni ES moduli (js/main.js) nemaju datoteku u src/ i testiraju se uvozom.
const classic = ORDER.filter((n) => existsSync(join(root, 'src', 'js', n + '.js')));

export function loadModules() {
  const ctx = vm.createContext({
    console, structuredClone, TextEncoder, TextDecoder, URL, Blob, setTimeout, clearTimeout,
    crypto: webcrypto, atob, btoa, Date, Math, JSON, Promise, Intl,
    CompressionStream, DecompressionStream, Response, ReadableStream, performance,
  });
  // Paket ES modula je prva skripta (kao u index.html), pa klasične skripte vide Papers, Draft... kao globale.
  vm.runInContext(bundle('js/main.mjs', { debug: true }), ctx, { filename: 'main.js' });
  const exports = {};
  const skipped = {};
  for (const name of classic) {
    const code = readFileSync(join(root, 'src', 'js', name + '.js'), 'utf8');
    if (!/module\.exports/.test(code)) continue;
    ctx.module = { exports: {} };
    try {
      vm.runInContext(code, ctx, { filename: name + '.js' });
      exports[name] = ctx.module.exports;
    } catch (e) { skipped[name] = e.message; }
  }
  return { ctx, exports, skipped };
}
export const run = (ctx, code) => vm.runInContext(code, ctx);
