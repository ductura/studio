#!/usr/bin/env node
// P-002: nijedna povreda Content-Security-Policyja na zaslonima, u svih studija i oglednim primjerima.
// Provjerava samostalni HTML (file://) i dist/app preko poslužitelja (PORT, zadano 5291).
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/csp.mjs
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
mkdirSync(join(root, 'test', 'e2e', 'out'), { recursive: true });
const { chromium } = await import('playwright');
const port = process.env.PORT || '5291';
const server = spawn('node', [join(root, 'scripts', 'serve.mjs'), '--dist'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const all = [['samostalni', pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href], ['dist/app', `http://127.0.0.1:${port}/index.html`]];
const targets = process.env.ONLY ? all.filter(([n]) => n.includes(process.env.ONLY)) : all;
const studiji = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'chem', 'music', 'graphic', 'diagrams','forms', 'calc'];
let failed = 0;
try {
  for (const [name, base] of targets) {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 500 });
      const page = await ctx.newPage();
      const found = [];
      await page.exposeFunction('__csp', (m) => found.push(m));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (e) => window.__csp(`${e.violatedDirective} ${e.blockedURI} ${(e.sample || '').slice(0, 60)} @${(e.sourceFile || '').slice(-30)}:${e.lineNumber}`));
      });
      page.on('pageerror', (e) => found.push('pageerror ' + e));
      page.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) found.push('console ' + m.text().slice(0, 200)); });
      const wait = (ms = 500) => page.waitForTimeout(ms);
      const step = async (label, code) => { try { await page.evaluate(code); } catch (e) { found.push(`korak ${label}: ${String(e).slice(0, 120)}`); } await wait(); };
      for (const q of ['', '?primjer=kuca', '?primjer=tijek', '?primjer=stablo', '?primjer=privatnost']) { await page.goto(base + q); await wait(1200); }
      await page.goto(base); await wait(1200);
      for (const k of studiji) {
        await step('studio ' + k, `startPro10('${k}')`);
        await step('novi rad ' + k, `chooseStudy('${k}')`);
        await step('ogledni ' + k, `chooseStudy('${k}',true)`);
      }
      await page.goto(base + '?primjer=kuca'); await wait(1200);
      // izbornici i dijalozi
      for (const fn of ['studios()', 'home11()', 'fileMenu()', 'boardOpen(true)', 'defenseMenu8()', 'mentorIntro9()', 'portfolio()', 'roadmap10()', 'example10()', 'deviceMenu()', 'bridge10()', 'receive7()', 'recovery11(doc)', 'lockedCopy8(doc)']) {
        await step(fn, `typeof ${fn.split('(')[0]}==='function'&&(${fn})`);
        await page.keyboard.press('Escape').catch(() => {});
      }
      // pregled odabira (iframe sa skriptom)
      await step('curate10', 'curate10([doc])');
      await page.locator('#dialog input[type=checkbox]').first().check({ timeout: 2000 }).catch(() => found.push('curate: nema odabira'));
      await page.getByRole('button', { name: /Pregledaj izbor/ }).click({ timeout: 2000 }).catch(() => {});
      await wait(800);
      if (!(await page.locator('#dialog .curateView10 section').count())) found.push('curate: pregled nije prikazan');
      await page.keyboard.press('Escape');
      await step('share11', 'share11(doc)');
      await page.getByRole('button', { name: /Završni rezultat/ }).click({ timeout: 2000 }).catch(() => {});
      await wait(1200);
      if (!(await page.locator('#dialog iframe').count())) found.push('share11: pregled nije prikazan');
      await page.screenshot({ path: join(root, 'test', 'e2e', 'out', `csp_${name.replace('/', '_')}_${viewport.width}.png`) });
      const uniq = [...new Set(found)];
      if (uniq.length) { failed++; console.error(name, viewport.width, uniq.length, 'povreda', uniq.filter((u) => !u.startsWith('console Applying') && !u.startsWith('console Executing')).slice(0, 25)); } else console.log(name, viewport.width, 'bez povreda CSP-a');
      // vanjska mreža mora biti blokirana
      const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => 'prošlo', () => 'blokirano'));
      assert.equal(blocked, 'blokirano', 'fetch prema vanjskoj adresi mora biti blokiran');
      await ctx.close();
    }
  }
} finally { await browser.close(); server.kill(); }
process.exit(failed ? 1 : 0);
