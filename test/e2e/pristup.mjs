#!/usr/bin/env node
// V13 pristupačnost u pregledniku (P-024 do P-035). Pokretanje:
// npm run build && CHROME=/usr/bin/google-chrome node test/e2e/pristup.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out'); mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const greske = [];
async function nova(vp, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => greske.push(String(e)));
  return { ctx, page };
}
const unutra = (page) => page.evaluate("document.getElementById('dialog').contains(document.activeElement)");
const aktivni = (page) => page.evaluate("(document.activeElement.id||document.activeElement.getAttribute('aria-label')||document.activeElement.tagName)");

// P-024: fokus pri zamjeni sadržaja i vraćanje na pokretač; Escape zatvara.
{
  const { ctx, page } = await nova({ width: 1280, height: 800 });
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  const t = page.getByRole('button', { name: /Tekst i skice/ });
  if (await t.count()) { await t.click(); await page.waitForTimeout(600); }
  if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const gumb = page.locator('#view');
  await page.evaluate("document.querySelector('[aria-label=\"Papir i unos\"]').focus()");
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  assert.equal(await page.locator('#dialog[open]').count(), 1, 'dijalog se nije otvorio');
  assert.equal(await aktivni(page), 'modalName', 'fokus pri otvaranju ide na naslov');
  // zamjena sadržaja
  await page.evaluate("studios()"); await page.waitForTimeout(300);
  assert.ok(await unutra(page), 'nakon zamjene sadržaja fokus je izvan dijaloga');
  assert.equal(await aktivni(page), 'modalName');
  await page.evaluate("connectMenu&&connectMenu()"); await page.waitForTimeout(300);
  assert.ok(await unutra(page));
  assert.equal(await page.getAttribute('#modalName', 'aria-live'), 'polite');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  assert.equal(await page.locator('#dialog[open]').count(), 0, 'Escape ne zatvara');
  assert.equal(await aktivni(page), 'settings', 'fokus se ne vraća na pokretač');
  // P-025: prsten
  await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  const o = await page.evaluate("(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle+' '+s.outlineWidth})()");
  assert.match(o, /solid 2px/, 'nema prstena fokusa: ' + o);
  console.log('P-024/025 ok');
  await ctx.close();
}
await browser.close();
if (greske.length) { console.error(greske); process.exit(1); }
