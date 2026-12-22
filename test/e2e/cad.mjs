#!/usr/bin/env node
// Izvoz crteža za CAD iz sučelja: crtanje pokazivačem, izbornik izvoza i datoteka DXF, na mobitelu (390 px) i računalu (1280 px).
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/cad.mjs [izgrađena-datoteka.html]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const file = pathToFileURL(resolve(process.argv[2] || join(root, 'dist', 'ductura-studio.html'))).href;
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

async function open(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(file);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading', null, { timeout: 20000 });
  return page;
}
async function studio(page, mode) {
  await page.evaluate((m) => { if (dialog.open) close(); return chooseStudy(m); }, mode);
  await page.waitForFunction((m) => doc.studio === m && doc !== sample, mode, { timeout: 20000 });
  await page.evaluate(() => { if (dialog.open) close(); changeView('ink'); });
  await settle(page);
}
async function draw(page, tool, a, b) {
  await page.evaluate((t) => setInstrument(t), tool);
  const at = ([x, y]) => page.evaluate(([x, y]) => { const r = surface.getBoundingClientRect(), k = viewScale(); return [r.left + originX() + x * k, r.top + originY() + y * k]; }, [x, y]);
  const [p, q] = [await at(a), await at(b)], n = await page.evaluate(() => doc.strokes.length);
  await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, { steps: 3 }); await page.mouse.move(...q, { steps: 3 }); await page.mouse.up();
  await page.waitForFunction((n) => doc.strokes.length === n + 1, n, { timeout: 5000 });
}
// Izbornik izvoza iz trake, gumb mora biti cijeli u vidnom polju nakon pomaka dijaloga.
async function exportAs(page, name, shot) {
  await page.locator('#export').click();
  const choice = page.locator('#contents').getByRole('button', { name });
  await choice.waitFor(); await choice.scrollIntoViewIfNeeded(); await settle(page);
  const box = await choice.boundingBox(), view = page.viewportSize();
  assert.ok(box.x >= 0 && box.x + box.width <= view.width + 1 && box.y >= 0 && box.y + box.height <= view.height + 1, 'gumb za izvoz je na zaslonu');
  assert.ok(box.height >= 44, 'dodirna površina');
  await page.screenshot({ path: join(out, shot + '.png') });
  const [saved] = await Promise.all([page.waitForEvent('download'), choice.click()]);
  return { name: saved.suggestedFilename(), bytes: readFileSync(await saved.path()) };
}

for (const [width, height] of [[390, 844], [1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800, acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  const page = await open(ctx);

  await studio(page, 'tech');
  await draw(page, 'line', [-100, -60], [100, -60]);
  await draw(page, 'rect', [-100, -40], [60, 60]);
  await draw(page, 'circle', [-20, 0], [20, 0]);
  await draw(page, 'measure', [-100, 100], [60, 100]);
  await page.evaluate(() => { doc.name = 'Nosač, šipka i đon'; });
  const tech = await exportAs(page, /Nacrt za CAD/, `cad-izvoz-tech-${width}`);
  assert.equal(tech.name, 'Nacrt-1.dxf');
  const dxf = tech.bytes.toString('utf8');
  for (const type of ['LINE', 'LWPOLYLINE', 'CIRCLE', 'DIMENSION', 'TEXT']) assert.ok(dxf.includes(`\r\n0\r\n${type}\r\n`), type);
  assert.ok(dxf.includes('Nosač, šipka i đon'), 'hrvatska slova');
  assert.match(dxf, /\r\nAcDbCircle\r\n10\r\n-5\.0\r\n20\r\n0\.0\r\n30\r\n0\.0\r\n40\r\n10\.0\r\n/, 'kružnica Ø 20 mm sa središtem 5 mm lijevo');
  assert.match(dxf, /\r\n42\r\n40\.0\r\n/, 'kota 40 mm');
  writeFileSync(join(out, `cad-tech-${width}.dxf`), tech.bytes);
  writeFileSync(join(out, `cad-tech-${width}.json`), await page.evaluate(() => JSON.stringify(doc.strokes)));

  await studio(page, 'arch');
  await draw(page, 'room', [-120, -80], [120, 80]);
  await draw(page, 'wall', [0, -80], [0, 80]);
  await draw(page, 'door', [-80, 80], [-20, 80]);
  await draw(page, 'measure', [-120, 120], [120, 120]);
  const arch = await exportAs(page, /Nacrt za CAD/, `cad-izvoz-arch-${width}`);
  assert.match(arch.bytes.toString('utf8'), /\r\n42\r\n3000\.0\r\n/, 'kota 3 m je 3000 mm');
  writeFileSync(join(out, `cad-arch-${width}.dxf`), arch.bytes);
  writeFileSync(join(out, `cad-arch-${width}.json`), await page.evaluate(() => JSON.stringify(doc.strokes)));
  await ctx.close();
}
await browser.close();
console.log('cad: izvoz crteža prošao na 390 i 1280 px');
