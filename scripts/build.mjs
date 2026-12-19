#!/usr/bin/env node
// Gradi Ductura Studio iz src/:
//   dist/app/                 instalirana web-aplikacija (PWA), datoteke kako su u src/
//   dist/ductura-studio.html  samostalni HTML: svi CSS i JS umetnuti, radi bez poslužitelja
// Bez ovisnosti. Drugi prolaz daje iste bajtove.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

export function buildStandalone(html, read, readBin = (p) => readFileSync(join(src, p))) {
  // Licence ugrađenih fontova (DM Sans, Literata) idu uz fonts.css.
  const ofl = ['fonts/OFL.txt', 'fonts/OFL-Literata.txt'].map((p) => read(p).trim()).join('\n\n');
  let out = html.replace(/<html lang="hr">/, '<html lang="hr" data-portable>');
  // PWA veze nemaju smisla u samostalnoj datoteci.
  out = out.replace(/<link rel="manifest"[^>]*>\n?/g, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/g, '');
  out = out.replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g, (_, path) => {
    // Fontovi su u PWA-u zasebne datoteke; u samostalnom HTML-u idu kao base64 WOFF2.
    const css = read(path).replace(/url\((\.\.\/fonts\/[^)]+\.woff2)\)/g, (_u, rel) => `url(data:font/woff2;base64,${readBin(join(dirname(path), rel).split('\\').join('/')).toString('base64')})`);
    const lead = path === 'css/fonts.css' ? `<!--\n${ofl}\n-->\n` : '';
    return `${lead}<style>${css}</style>`;
  });
  out = out.replace(/<script( defer)? src="([^"?]+)(?:\?[^"]*)?"><\/script>/g, (_, _d, path) => `<script>${read(path)}</script>`);
  if (/<(link rel="stylesheet"|script[^>]* src=)/.test(out)) throw new Error('Ostala je vanjska poveznica u samostalnom HTML-u');
  return out;
}

// Predmemorija service workera dobiva ime po sadržaju ljuske, pa svaka izmjena
// datoteke iz popisa SHELL u src/sw.js znači novu predmemoriju kod korisnika.
export function stampServiceWorker(sw, read) {
  const list = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  if (!list) throw new Error('U sw.js nema popisa SHELL');
  const files = [...list[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((p) => p !== './');
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0').update(read(f)).update('\0');
  hash.update(sw);
  const version = hash.digest('hex').slice(0, 12);
  const out = sw.replace("const VERSION = 'dev';", `const VERSION = '${version}';`);
  if (out === sw) throw new Error('U sw.js nema oznake VERSION');
  return out;
}

export function build() {
  const read = (p) => readFileSync(join(src, p), 'utf8');
  const html = read('index.html');
  if (existsSync(dist)) rmSync(dist, { recursive: true });
  mkdirSync(dist, { recursive: true });
  cpSync(src, join(dist, 'app'), { recursive: true });
  writeFileSync(join(dist, 'app', 'sw.js'), stampServiceWorker(read('sw.js'), (p) => readFileSync(join(src, p))));
  const standalone = buildStandalone(html, read);
  writeFileSync(join(dist, 'ductura-studio.html'), standalone);
  return { bytes: Buffer.byteLength(standalone) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { bytes } = build();
  console.log(`dist/ductura-studio.html  ${bytes} B`);
  console.log('dist/app/                 PWA');
}
