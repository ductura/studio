#!/usr/bin/env node
// UX u pregledniku: navigacija Više, sakrivanje alata za fakultet, povratak u dijalogu.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/ux13.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out'); mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const results = [];
const check = async (name, fn) => { try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name, e.message.split('\n')[0]]); } };
async function fresh(viewport = { width: 1440, height: 900 }, q = '') {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + q); await page.waitForTimeout(1200);
  return { ctx, page, errors };
}
const tab = (page, name) => page.locator('#contents .hubTab', { hasText: new RegExp('^' + name + '$') });

await check('P-038: navigacija ima 4 glavne stavke, ostalo pod Više; postavka skriva alate za fakultet', async () => {
  const { ctx, page, errors } = await fresh(undefined, '?prikaz=studiji');
  await page.evaluate(() => studios());
  const main = await page.locator('#contents nav.hubNav > button').allTextContents();
  assert.deepEqual(main, ['Projekti', 'Studiji', 'Platno', 'Više']);
  await tab(page, 'Više').click();
  assert.ok(await tab(page, 'Obrana').isVisible());
  await page.evaluate(() => Ux13.set('fakultet', false));
  await page.evaluate(() => { Ux13.applyFaculty(); studios(); });
  await page.locator('#contents .hubTab', { hasText: /^Više$/ }).click();
  assert.equal(await tab(page, 'Obrana').count(), 0);
  assert.equal(await tab(page, 'Predlošci').count(), 0);
  assert.ok(await tab(page, 'Portfelj').isVisible());
  assert.deepEqual(errors, []); await ctx.close();
});

await check('P-040: gumb Natrag i tipka Natrag preglednika vraćaju korak, Escape zatvara dijalog', async () => {
  const { ctx, page } = await fresh(undefined, '?prikaz=studiji');
  await page.evaluate(() => connectMenu());
  await page.evaluate(() => deviceMenu());
  assert.equal(await page.locator('#modalName').textContent(), await page.evaluate(() => { return $('modalName').textContent; }));
  const title3 = await page.locator('#modalName').textContent();
  assert.ok(await page.locator('#back13').isVisible());
  await page.goBack(); await page.waitForTimeout(300);
  const title2 = await page.locator('#modalName').textContent();
  assert.notEqual(title2, title3);
  assert.equal(await page.evaluate(() => dialog.open), true);
  await page.locator('#back13').click(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => dialog.open), true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => dialog.open), false);
  assert.equal(await page.evaluate(() => Ux13.depth()), 0);
  await ctx.close();
});

await browser.close();
for (const r of results) console.log(r.join(' · '));
process.exit(results.some((r) => r[0] === 'FAIL') ? 1 : 0);
