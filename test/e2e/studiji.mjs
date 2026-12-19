#!/usr/bin/env node
// Snimke studija prije/poslije: slika svakog studija iz zapisa stanja.
//   node test/e2e/studiji.mjs dump  <dist.html> <izlaz-mapa>   sprema stanja i PNG-ove
//   node test/e2e/studiji.mjs paint <dist.html> <mapa-s-stanjima> <izlaz-mapa>  crta ista (stara) stanja novim kodom
//   node test/e2e/studiji.mjs diff  <mapa-a> <mapa-b>          popis studija čija se slika razlikuje
// CHROME=/usr/bin/google-chrome za vlastiti preglednik.
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [cmd, a, b, c] = process.argv.slice(2);
if (cmd === 'diff') {
  let n = 0;
  for (const f of readdirSync(a).filter((x) => x.endsWith('.png'))) {
    const same = readFileSync(join(a, f)).equals(readFileSync(join(b, f)));
    if (!same) { n++; console.log('RAZLIKA', f); }
  }
  console.log(n ? n + ' studija se razlikuje' : 'sve slike jednake');
  process.exit(0);
}
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(pathToFileURL(a).href);
await page.waitForTimeout(1200);
const dir = cmd === 'dump' ? b : c;
mkdirSync(dir, { recursive: true });
const states = cmd === 'paint' ? JSON.parse(readFileSync(join(b, 'stanja.json'), 'utf8')) : null;
const result = await page.evaluate(async (states) => {
  if (typeof Ucitavanje !== 'undefined') await Ucitavanje.treba('studiji'); // P-017: studiji se učitavaju pri prvom otvaranju (stariji izgradnji ih nemaju)
  const out = {};
  const shot = (fn) => { const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 720; const g = cv.getContext('2d'); g.scale(2, 2); fn(g); return cv.toDataURL('image/png'); };
  const keys = states ? Object.keys(states) : [
    ...Pro10.keys().map((k) => 'pro:' + k),
    ...['circuit', 'music', 'graphic', 'model', ...Labs.kinds].map((k) => 'media:' + k)];
  for (const k of keys) {
    const [type, key] = k.split(':');
    let st = states ? states[k] : (type === 'pro' ? Pro10.get(key).initial() : Media.defaults(key));
    try {
      out[k] = { state: st, png: type === 'pro' ? shot((g) => Pro10.paint(g, key, st)) : shot((g) => { g.translate(300, 180); Media.draw(g, st); }) };
    } catch (e) { out[k] = { state: st, error: String(e) }; }
  }
  return out;
}, states);
const saved = {};
for (const [k, v] of Object.entries(result)) {
  saved[k] = v.state;
  if (v.error) { console.error(k, v.error); continue; }
  writeFileSync(join(dir, k.replace(':', '_') + '.png'), Buffer.from(v.png.split(',')[1], 'base64'));
}
if (cmd === 'dump') writeFileSync(join(dir, 'stanja.json'), JSON.stringify(saved));
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log(cmd, Object.keys(saved).length, 'studija');
