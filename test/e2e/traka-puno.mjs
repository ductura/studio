#!/usr/bin/env node
// The "not saved on this device" strip stays while the device is full, so it must not cover any control.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/traka-puno.mjs
import assert from 'node:assert/strict';
import { serve, launch } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch();
try {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {
    const touch = width < 1000;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const page = await context.newPage();
    await page.goto(server.url);
    await page.waitForFunction(() => storage11.status === 'ok');
    await page.evaluate(async () => { close(); Kuke.useDoc(newDoc(false), 'both'); storeDoc(); await new Promise((r) => setTimeout(r, 200)); memory.add(doc.id); Kartice13.refresh(); });
    for (const view of ['ink', 'text', 'both']) {
      const covered = await page.evaluate(async (view) => {
        changeView(view); await new Promise((r) => setTimeout(r, 300));
        return [...document.querySelectorAll('button, input, select')].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width && !b.closest('.traka13') && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.traka13');
        }).map((b) => b.id || b.getAttribute('aria-label') || b.textContent.trim());
      }, view);
      assert.equal(await page.locator('#nespremljeno13').isVisible(), true);
      assert.deepEqual(covered, [], `${width}x${height} ${view}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
console.log('Traka o punom uređaju OK: ne prekriva nijednu radnju');
