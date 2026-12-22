#!/usr/bin/env node
// Text typed in a studio and left at once, without leaving the field first, must be stored.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/neposredno.mjs
import assert from 'node:assert/strict';
import { serve, launch } from './podaci-pomocno.mjs';

const CASES = [
  { studio: 'circuit', field: 'Otpor u Ω', value: '4700', holds: (s) => s.parts.some((p) => p.n === 4700) },
  { studio: 'math', field: 'Izraz f', value: 'x^2-7', holds: (s) => JSON.stringify(s).includes('x^2-7') },
  { studio: 'code', field: 'Izvorni kod', value: 'print("kraj")', holds: (s) => JSON.stringify(s).includes('print(\\"kraj\\")') },
  { studio: 'economy', field: '1. mjesec · Cijena', value: '987', holds: (s) => JSON.stringify(s).includes('987') },
];
const WAYS = {
  back: (page) => page.goBack(),
  hidden: (page) => page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }),
  pagehide: (page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))),
  reload: async (page) => {
    await page.evaluate(() => { window.__old = 1; setTimeout(() => location.reload(), 0); });
    await page.waitForFunction(() => !window.__old && typeof storage11 !== 'undefined' && storage11.status === 'ok');
  },
  x: (page) => page.locator('#close').click(),
  escape: (page) => page.keyboard.press('Escape'),
};
const stored = (page) => page.evaluate(() => new Promise((ok) => {
  const q = db.transaction('pages').objectStore('pages').getAll();
  q.onsuccess = () => ok(q.result.flatMap((r) => Compact11.unpack(r).strokes.filter((s) => s.media?.kind === 'pro10').map((s) => s.media.state)).at(-1));
}));

const server = await serve(), browser = await launch();
const lost = [];
try {
  for (const c of CASES) for (const [way, leave] of Object.entries(WAYS)) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => d.accept());
    await page.goto(server.url);
    await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
    await page.evaluate(async (key) => {
      close(); await Ucitavanje.studio(key); Kuke.useDoc(newDoc(false), 'both');
      studios(); await new Promise((r) => setTimeout(r, 300)); await openPro10(key, doc);
    }, c.studio);
    await page.waitForTimeout(500);
    const field = page.locator('#contents').getByLabel(c.field, { exact: true }).first();
    await field.focus();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(c.value);
    await leave(page);
    await page.waitForTimeout(800);
    const state = await stored(page);
    if (!state || !c.holds(state)) lost.push(c.studio + ' · ' + way);
    assert.deepEqual(errors, [], c.studio + ' · ' + way);
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
assert.deepEqual(lost, [], 'typed text that was not stored');
console.log(`Neposredno OK: ${CASES.length} studija, ${Object.keys(WAYS).length} načina izlaska`);
