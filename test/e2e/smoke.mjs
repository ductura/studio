#!/usr/bin/env node
// Dimni test u pravom pregledniku: otvara samostalni HTML i glavne prikaze na
// mobilnoj i stolnoj veličini, bilježi pogreške i sprema snimke u test/e2e/out/.
// Pokretanje: npm run build && node test/e2e/smoke.mjs
// Traži Playwright (npx playwright install chromium) ili CHROME=/put/do/chrome.
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  console.error('Nema paketa playwright. Instaliraj ga: npm i -D playwright'); process.exit(2);
}
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const pages = ['', '?primjer=kuca', '?primjer=tijek', '?primjer=stablo', '?primjer=privatnost'];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = 0;
for (const [name, viewport] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport, hasTouch: name === 'mob' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const q of pages) {
    await page.goto(file + q);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(out, `${name}${q.replace('?primjer=', '_') || '_pocetna'}.png`) });
  }
  if (errors.length) { failed++; console.error(name, errors); } else console.log(name, 'bez pogrešaka');
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
