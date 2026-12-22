#!/usr/bin/env node
// Vidljivi brojevi imaju decimalni zarez: opis debljine na bilježnici i napredak izvoza filma.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/zarez.mjs
import assert from 'node:assert/strict';
import { launch, file } from './podaci-pomocno.mjs';

const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(file);
await page.waitForTimeout(1200);
await page.evaluate("startPro10('math')");
await page.waitForTimeout(600);
const widthTitle = await page.locator('#width').getAttribute('title');
assert.match(widthTitle, /\d,\d px$/, 'debljina poteza: ' + widthTitle);

await page.evaluate("startPro10('cinema')");
await page.waitForTimeout(600);
const button = page.getByRole('button', { name: 'Izvezi WebM' });
await page.evaluate(() => {
  window.__progress = [];
  new MutationObserver(() => document.querySelectorAll('button').forEach((b) => { if (b.textContent.startsWith('Snimam')) window.__progress.push(b.textContent); }))
    .observe(document.body, { subtree: true, childList: true, characterData: true });
});
await button.click();
await page.waitForFunction(() => window.__progress.length > 3);
const progress = await page.evaluate(() => window.__progress[3]);
assert.match(progress, /^Snimam \d+,\d \/ \d+ s$/, progress);
await browser.close();
assert.deepEqual(errors, []);
console.log('zarez: u redu');
