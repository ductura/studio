#!/usr/bin/env node
// Galerija skica s mnogo listova: kartice su tu odmah, a slike se crtaju postupno, one na zaslonu najprije.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/galerija.mjs
import assert from 'node:assert/strict';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
for (const [width, height] of [[390, 844], [1280, 800]]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  const start = await page.evaluate(() => {
    if (dialog.open) close();
    const d = newDoc(false);
    for (let n = 1; n <= 30; n++) d.strokes.push({ sheet: n, tool: 'pen', c: 0, w: 4, at: n * 100, input: 'pen', p: [[-200, -100 + n * 5, 0, 1], [200, 100, 50, 1]] });
    useDoc(d, 'ink'); openSheets();
    return [document.querySelectorAll('.gallery .sketchItem').length, document.querySelectorAll('.gallery canvas').length];
  });
  assert.deepEqual(start, [30, 0], 'kartice odmah, slike poslije');
  const drawn = () => page.evaluate(() => [...document.querySelectorAll('.gallery .drawPreview')].map((b) => !!b.querySelector('canvas')));
  await page.waitForFunction(() => document.querySelector('.gallery .drawPreview canvas'));
  await page.waitForTimeout(800);
  const first = await drawn();
  assert.ok(first[0] && !first[29], width + ': na zaslonu nacrtano, daleko dolje još ne: ' + first.filter(Boolean).length);
  assert.equal(await page.evaluate(() => document.querySelector('.gallery canvas').toDataURL() === sketchCanvas(Papers.strokes(doc, 1), 0, 500).toDataURL()), true, 'ista slika kao prije');
  await page.locator('.gallery .sketchItem').nth(29).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll('.gallery .drawPreview')[29].querySelector('canvas'));
  // Zatvaranje zaustavlja crtanje, a ponovno otvaranje radi iznova.
  await page.evaluate(() => { close(); openSheets(); close(); openSheets(); });
  await page.waitForFunction(() => document.querySelector('.gallery .drawPreview canvas'));
  assert.deepEqual(errors, []);
  console.log('ok', width, height, 'odmah nacrtanih na zaslonu i oko njega:', first.filter(Boolean).length, 'od 30');
  await page.context().close();
}
await browser.close();
