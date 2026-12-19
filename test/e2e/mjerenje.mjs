#!/usr/bin/env node
// P-017: mjerenje pokretanja. DOMContentLoaded, nestanak zaslona "Ductura" (body.boot11) i veličina
// početnog JS-a, na računalu i uz četverostruko usporen CPU, za razvojni poslužitelj, dist/app i samostalni HTML.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/mjerenje.mjs [broj-ponavljanja]
import { spawn } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// DUCTURA_ROOT: drugi izvor (npr. radno stablo prije izmjene) za usporedbu; zadano ovaj repo.
const root = process.env.DUCTURA_ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = await import('playwright');
const runs = Number(process.argv[2] || 7);
const servers = [];
const serve = async (port, dist) => {
  servers.push(spawn('node', [join(root, 'scripts', 'serve.mjs'), ...(dist ? ['--dist'] : [])], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }));
  await new Promise((r) => setTimeout(r, 700));
};
const p0 = Number(process.env.PORT || 5381);
await serve(p0, false);
await serve(p0 + 1, true);
const targets = [
  ['dev (src)', `http://127.0.0.1:${p0}/index.html`],
  ['dist/app', `http://127.0.0.1:${p0 + 1}/index.html`],
  ['samostalni file://', pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href],
];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const min = (a) => Math.min(...a);
const rows = [];
try {
  for (const [name, url] of targets) {
    for (const rate of [1, 4]) {
      const dcl = [], splash = [], js = [], cpuDcl = [], cpuSplash = [];
      for (let i = 0; i < runs; i++) {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        const page = await ctx.newPage();
        const cdp = await ctx.newCDPSession(page);
        if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await cdp.send('Performance.enable');
        let bytes = 0;
        page.on('response', async (r) => { if (/\.js(\?|$)/.test(r.url())) { try { bytes += (await r.body()).length; } catch { /* ignorirano */ } } });
        await page.addInitScript(() => {
          window.__splash = 0;
          const watch = () => {
            if (!document.body) return requestAnimationFrame(watch);
            new MutationObserver((_m, o) => { if (!document.body.classList.contains('boot11')) { window.__splash = performance.now(); o.disconnect(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
          };
          watch();
        });
        // CPU vrijeme glavne niti (ThreadTime) ne ovisi o tome koliko se računalo dijeli s drugim procesima;
        // uz usporavanje CPU-a raste razmjerno, pa je pouzdanije od trajanja na zidnom satu.
        const cpuMs = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])).ThreadTime * 1000;
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        cpuDcl.push(await cpuMs());
        await page.waitForFunction(() => window.__splash > 0, null, { timeout: 30000 });
        cpuSplash.push(await cpuMs());
        const m = await page.evaluate(() => {
          const n = performance.getEntriesByType('navigation')[0];
          return { dcl: n.domContentLoadedEventEnd, splash: window.__splash, inline: [...document.scripts].filter((s) => !s.src && s.type !== 'text/plain' && s.type !== 'application/json').reduce((a, s) => a + s.textContent.length, 0) };
        });
        dcl.push(m.dcl); splash.push(m.splash); js.push(bytes || m.inline);
        await ctx.close();
      }
      rows.push({ cilj: name, cpu: rate + 'x', 'DCL med': Math.round(median(dcl)), 'DCL min': Math.round(min(dcl)), 'splash med': Math.round(median(splash)), 'splash min': Math.round(min(splash)), 'CPU do DCL': Math.round(median(cpuDcl)), 'CPU do splash': Math.round(median(cpuSplash)), 'JS KB': Math.round(median(js) / 1024) });
    }
  }
} finally {
  await browser.close();
  for (const s of servers) s.kill();
}
console.table(rows);
