#!/usr/bin/env node
// Lokalni poslužitelj za src/ (ili dist/app uz --dist). Samo za razvoj: sluša na 127.0.0.1.
// Uz src/ ES module (src/js/main.mjs) sklapa u hodu pri svakom zahtjevu za js/main.js (esbuild, nesažeto, s izvornom mapom);
// ostale datoteke idu nesklopljene, pa je osvježavanje stranice dovoljno. Uz --dist poslužuje se gotov izlaz builda.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUNDLES, bundle } from './build.mjs';

const fromDist = process.argv.includes('--dist');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', fromDist ? 'dist/app' : 'src');
const port = Number(process.env.PORT || 5180);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const rel = path.replace(/^\//, '');
    const body = !fromDist && BUNDLES[rel] ? Buffer.from(bundle(BUNDLES[rel], { debug: true, sourcemap: true })) : await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('nema'); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/  (${root})`));
