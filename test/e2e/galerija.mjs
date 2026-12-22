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
// Brzo listanje kroz mnogo listova, pogreška u jednoj sličici i preglednik bez IntersectionObservera.
const many = async (count, init) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errors = [];
  page.setDefaultTimeout(30000); page.on('pageerror', (e) => errors.push(String(e)));
  if (init) await page.addInitScript(init);
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  await page.evaluate((count) => {
    if (dialog.open) close();
    const d = newDoc(false);
    for (let n = 1; n <= count; n++) d.strokes.push({ sheet: n, tool: 'pen', c: 0, w: 4, at: n * 100, input: 'pen', p: [[-200, -100, 0, 1], [200, 100, 50, 1]] });
    useDoc(d, 'ink');
  }, count);
  return { page, errors };
};
{
  const { page, errors } = await many(120);
  // Svaka sličica traje 60 ms, pa red čekanja po redoslijedu dolaska ne bi stigao do kraja na vrijeme.
  await page.evaluate(async () => {
    const real = Ink.compose; window.drawn = 0;
    Ink.compose = (...a) => { drawn++; const t = performance.now(); while (performance.now() - t < 60); return real(...a); };
    openSheets();
    const g = document.querySelector('.gallery');
    for (let i = 1; i <= 30; i++) { g.scrollTop = g.scrollHeight * i / 30; await new Promise((r) => setTimeout(r, 40)); }
  });
  const began = Date.now();
  await page.waitForFunction(() => { const g = document.querySelector('.gallery').getBoundingClientRect(); return [...document.querySelectorAll('.gallery .drawPreview')].filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > g.top && r.top < g.bottom; }).every((b) => b.querySelector('canvas')); });
  const waited = Date.now() - began, total = await page.evaluate(() => drawn);
  assert.ok(waited < 1500 && total < 60, 'vidljive najprije: ' + waited + ' ms, nacrtano ' + total);
  assert.deepEqual(errors, []); console.log('ok brzo listanje: vidljive za', waited, 'ms, nacrtano', total, 'od 120');
  await page.context().close();
}
{
  const { page, errors } = await many(30);
  await page.evaluate(() => { const real = Ink.compose; Ink.compose = (c, s, ...a) => { if (s[0].sheet === 2) throw Error('pokvarena skica'); return real(c, s, ...a); }; openSheets(); });
  await page.waitForFunction(() => { const b = document.querySelectorAll('.gallery .drawPreview'); return b[0].querySelector('canvas') && b[3].querySelector('canvas'); });
  assert.equal(await page.evaluate(() => { const b = document.querySelectorAll('.gallery .drawPreview')[1]; return !b.querySelector('canvas') && !!b.querySelector('svg'); }), true, 'pokvarena sličica ima znak umjesto praznine');
  assert.deepEqual(errors, []); console.log('ok pogreška u jednoj sličici ne zaustavlja ostale');
  await page.context().close();
}
{
  const { page, errors } = await many(30, () => { delete window.IntersectionObserver; });
  assert.equal(await page.evaluate(() => { openSheets(); return document.querySelectorAll('.gallery canvas').length; }), 30, 'bez promatrača crtaju se sve');
  assert.deepEqual(errors, []); console.log('ok bez IntersectionObservera');
  await page.context().close();
}
await browser.close();
