#!/usr/bin/env node
// Sučelje studija iz vala 13 u pravom pregledniku: otvara studije, koristi nove kontrole i sprema snimke.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/ui13.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = 0;
for (const [name, viewport] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport, hasTouch: name === 'mob', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForTimeout(1200);
  const open = async (key, mutate = '') => {
    await page.evaluate(`startPro10('${key}')`);
    await page.waitForTimeout(700);
    if (mutate) { await page.evaluate(mutate); await page.waitForTimeout(300); }
  };
  const shot = (n) => page.screenshot({ path: join(out, `ui13_${name}_${n}.png`) });
  const has = async (text) => assert.ok(await page.getByRole('button', { name: text }).first().count() || await page.getByText(text).first().count(), 'nema: ' + text);

  await open('math'); await has('Kopiraj LaTeX'); await shot('math');
  await open('economy'); await has('Izvezi CSV');
  await page.evaluate("document.querySelector('canvas')&&0");
  await shot('economy');
  await open('code', "document.querySelector('textarea.f10code').value=Array.from({length:60},(_,i)=>'x'.repeat(100)+i).join('\\n');document.querySelector('textarea.f10code').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.ok(await page.locator('input[aria-label="Pomak pregleda"]').count(), 'nema pomaka pregleda');
  await shot('code');
  await open('cinema'); await has('Izvezi WebM'); await shot('cinema');
  await open('fashion'); await has('Krojni arak (SVG, mm)'); await has('Ispis na A4 listove'); await shot('fashion');
  await open('anatomy'); await has('Dodaj oznaku');
  await page.locator('select[aria-label="Prikaz"]').selectOption('2'); await page.waitForTimeout(300);
  const png = Buffer.from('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', 'base64');
  writeFileSync(join(out, 'moja.png'), png);
  await page.locator('input[type=file][accept="image/*"]').setInputFiles(join(out, 'moja.png'));
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate("typeof doc!=='undefined'&&JSON.stringify(doc.strokes.at(-1)?.media?.state||{}).includes('data:image/jpeg')"), 'slika nije u stanju');
  await shot('anatomy_slika');
  await page.getByRole('button', { name: 'Sakrij nazive' }).click().catch(() => {});
  await page.waitForTimeout(300);
  await shot('anatomy_kviz');
  await open('graphic'); assert.ok(await page.locator('select[aria-label="Format papira"]').count()); 
  await page.locator('select[aria-label="Format papira"]').selectOption('1'); await page.waitForTimeout(300); await shot('graphic_a4');
  await open('art'); await has('PNG po slojevima'); assert.ok(await page.locator('select[aria-label="Miješanje boja"]').count()); await shot('art');
  await open('circuit'); await has('SPICE'); await has('+ Izvor'); await page.getByRole('button', { name: '+ Izvor' }).click(); await page.waitForTimeout(300); await shot('circuit');
  await open('music'); await has('Uvezi MIDI'); await has('Poravnaj sve note'); assert.ok(await page.getByText('Metronom').count());
  const end = [0, 0xff, 0x2f, 0];
  const track = events => [...Buffer.from('MTrk'), 0, 0, 0, events.length + end.length, ...events, ...end];
  const midi = Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 1, 0, 2, 0, 96,
    ...track([0, 0xc0, 24, 96, 0xc0, 73]),
    ...track([0, 0x90, 60, 84, 96, 0x80, 60, 0, 0, 0x90, 64, 84, 96, 0x80, 64, 0])]);
  await page.getByRole('button', { name: 'Očisti', exact: true }).click();
  await page.waitForFunction(() => doc.strokes.at(-1)?.media?.state?.notes?.length === 0);
  await page.locator('input[type=file][accept=".mid,.midi,audio/midi"]').setInputFiles({
    name: 'dva-instrumenta.mid', mimeType: 'audio/midi', buffer: midi
  });
  await page.waitForFunction(() => doc.strokes.at(-1)?.media?.state?.notes?.length === 2);
  assert.deepEqual(await page.evaluate(() => doc.strokes.at(-1).media.state.notes), [[0, 0, 1, 4], [1, 4, 1, 1]]);
  await shot('music');
  await open('arch', "doc.strokes.at(-1)&&0"); await shot('arch');
  if (errors.length) { failed++; console.error(name, errors); } else console.log(name, 'bez pogrešaka');
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
