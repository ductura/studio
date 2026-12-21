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
// Platno K6 i K7: most prema klasičnim skriptama postavlja imena na window (js/main.js, js/studio.js i js/notebook.js).
const { MOST } = await import('../../src/js/podaci/most.js');
const { IMENA: KUKE } = await import('../../src/js/ljuska/kuke.js');
const { MOST_PLATNO } = await import('../../src/js/platno/most.js');
const { MOST_BILJEZNICA } = await import('../../src/js/biljeznica/most.js');
const PAKETI = { ...MOST_PLATNO, ...MOST_BILJEZNICA };
const MOST_IMENA = [...new Set([...Object.keys(MOST), ...KUKE, ...Object.keys(PAKETI), 'Platno'])];
// Poznati sudar: `close` je već svojstvo window (izvorni window.close()); aplikacija ga zamjenjuje kao i prije, svojstvo je zamjenjivo.
const POZNATI_SUDARI = ['close'];
const pages = ['', '?primjer=kuca', '?primjer=tijek', '?primjer=stablo', '?primjer=privatnost'];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = 0;
{
  // 1. U čistom prozoru nijedno ime mosta nije nepromjenjivo svojstvo window (inače defineProperty/pisanje ne bi uspjelo),
  //    a već postojeća su točno poznati sudari.
  const ctx = await browser.newContext();
  const prazna = await ctx.newPage();
  await prazna.goto('about:blank');
  const stanje = await prazna.evaluate((imena) => imena.map((n) => [n, Object.getOwnPropertyDescriptor(window, n)]).filter(([, d]) => d).map(([n, d]) => [n, d.configurable]), MOST_IMENA);
  const nepromjenjiva = stanje.filter(([, c]) => !c).map(([n]) => n);
  const postojeca = stanje.map(([n]) => n).sort();
  if (nepromjenjiva.length || postojeca.join() !== POZNATI_SUDARI.join()) { failed++; console.error('most: nepromjenjiva svojstva window', nepromjenjiva, 'postojeća', postojeca); } else console.log('most: nijedno ime nije nepromjenjivo svojstvo window (poznati sudari:', postojeca.join(', ') + ')');
  await prazna.close();
  // 2. U aplikaciji je svako ime svojstvo window koje se može zamijeniti i ne vidi se u petljama; `let` imena nemaju settera.
  const page = await ctx.newPage();
  await page.goto(file);
  await page.waitForTimeout(1000);
  // js/main.js postavlja svoja imena običnim pridruživanjem (enumerable); imena iz js/studio.js, js/notebook.js i kuka nisu enumerable.
  const problemi = await page.evaluate(([imena, cita, skrivena]) => {
    const out = [];
    for (const n of imena) {
      const d = Object.getOwnPropertyDescriptor(window, n);
      if (!d) { out.push(n + ': nema svojstva'); continue; }
      if (!d.configurable || (skrivena.includes(n) && d.enumerable)) out.push(n + ': configurable/enumerable');
      if (cita.includes(n) && (typeof d.get !== 'function' || d.set)) out.push(n + ': let treba getter bez settera');
    }
    for (const n of cita) { try { (function () { 'use strict'; window[n] = 1; })(); out.push(n + ': pisanje nije bacilo'); } catch (e) { if (!(e instanceof TypeError)) out.push(n + ': ' + e.name); } }
    return out;
  }, [MOST_IMENA, Object.keys(PAKETI).filter((n) => PAKETI[n] === 'cita' || PAKETI[n] === 'stanje'), ['Platno', ...Object.keys(PAKETI), ...KUKE]]);
  if (problemi.length) { failed++; console.error('most: ', problemi); } else console.log('most: sva imena su zamjenjiva svojstva window, let imena bez settera');
  await ctx.close();
}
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
