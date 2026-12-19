#!/usr/bin/env node
// P-023: broji vidljive kontrole ispod 44 x 44 px (dodirni uređaj, pointer: coarse).
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/dodir.mjs
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
export const MJERA = `(() => {
  const out = [];
  const sel = 'button,a[href],input:not([type=hidden]),select,textarea,[role=button],[tabindex]:not([tabindex="-1"]),summary';
  for (const e of document.querySelectorAll(sel)) {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    if (e.closest('[hidden],[inert]')) continue;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
    if (e.matches('input[type=checkbox],input[type=radio]') && e.closest('label')) { const lr = e.closest('label').getBoundingClientRect(); if (lr.width >= 44 && lr.height >= 44) continue; }
    // pokrivena drugim elementom (npr. iza dijaloga)
    const m = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    if (!m || !(e === m || e.contains(m) || m.contains(e))) continue;
    // dodirno područje uključuje ::before proširenje: mjeri se kutija elementa uz pseudo
    let w = r.width, h = r.height;
    if (w < 43.5 || h < 43.5) out.push((e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) || e.id || e.tagName) + ' ' + Math.round(w) + 'x' + Math.round(h));
  }
  return out;
})()`;
const rez = {};
for (const [ime, vp] of [['390x844', { width: 390, height: 844 }], ['820x1180', { width: 820, height: 1180 }]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(file); await page.waitForTimeout(1200);
  await page.screenshot({ path: join(root, 'test', 'e2e', 'out', `dodir_pocetna_${ime}.png`) });
  rez[ime + ' pocetna'] = await page.evaluate(MJERA);
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  const t = page.getByRole('button', { name: /Tekst i skice/ });
  if (await t.count()) { await t.click(); await page.waitForTimeout(700); }
  if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
  await page.screenshot({ path: join(root, 'test', 'e2e', 'out', `dodir_editor_${ime}.png`) });
  rez[ime + ' editor'] = await page.evaluate(MJERA);
  await page.evaluate('studios()'); await page.waitForTimeout(800);
  await page.screenshot({ path: join(root, 'test', 'e2e', 'out', `dodir_studiji_${ime}.png`) });
  rez[ime + ' studiji'] = await page.evaluate(MJERA);
  await ctx.close();
}
await browser.close();
let ukupno = 0;
for (const [k, v] of Object.entries(rez)) { console.log(k, v.length, process.env.DETALJ ? v.join(' | ') : ''); ukupno += v.length; }
console.log('ukupno ispod 44 px:', ukupno);
process.exit(process.env.STROGO && ukupno ? 1 : 0);
