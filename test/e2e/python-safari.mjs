#!/usr/bin/env node
// Python u WebKitu se ne nudi (docs/IZVRSAVANJE.md, „Python i Safari”): piše zašto, ništa se ne preuzima ni ne pokreće,
// a JavaScript radi. U Chromiumu i Firefoxu poruke nema i dodatak se nudi. Na kraju se iPad koji se predstavlja kao Mac
// oponaša u bilo kojem motoru.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/python-safari.mjs   (PREGLEDNIK=webkit ili firefox)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, out, PREGLEDNIK, serve } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch(), server = await serve();
const PORUKA = 'Pokretanje Pythona još nije dostupno u Safariju';
const IPAD = () => {
  Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' });
  Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15' });
};

async function provjeri(naziv, viewport, ponudjen, init) {
  const ctx = await browser.newContext({ viewport });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), greske = [], dodaci = [];
  page.on('pageerror', (e) => greske.push(String(e)));
  ctx.on('request', (r) => { if (r.url().includes('/dodaci/')) dodaci.push(r.url()); });
  await page.goto(server.url + 'index.html');
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && storage11.status !== 'loading' && !document.body.classList.contains('boot11'), null, { timeout: 30000 });
  await page.evaluate(() => chooseStudy('code'));
  const gumb = (n) => page.locator('.proForm10').getByRole('button', { name: n, exact: true });
  const kod = page.getByLabel('Izvorni kod'), poruka = page.getByText(PORUKA);
  await kod.waitFor();
  const dodatak = page.locator('.pyDodatak').getByRole('button', { name: /^Preuzmi dodatak Python/ });
  const ime = page.getByLabel('Naziv datoteke', { exact: true });
  await ime.fill('zadatak.py');
  await page.evaluate(() => { const P = window.Worker; window.brojRadnika = 0; window.Worker = class extends P { constructor(...a) { super(...a); window.brojRadnika++; } }; });
  await kod.fill('print("moj kod")\n');
  if (ponudjen) {
    await dodatak.waitFor();
    assert.equal(await poruka.count(), 0, naziv);
  } else {
    await poruka.waitFor();
    assert.equal(await page.locator('.pyDodatak button').count(), 0, naziv);
    assert.ok(await gumb('Pokreni').isDisabled(), naziv);
    await kod.press('Control+Enter'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.brojRadnika), 0, naziv);
  }
  if (!ponudjen) await poruka.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, `python-safari_${PREGLEDNIK}_${naziv.replace(/\W+/g, '-')}.png`) });
  // Datoteka ostaje uređiva i spremljena.
  await page.waitForTimeout(800); // studio sprema 350 ms nakon zadnje izmjene
  await page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 15000 });
  await page.reload();
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && storage11.status !== 'loading' && !document.body.classList.contains('boot11'), null, { timeout: 30000 });
  const spremljeno = await page.evaluate(() => [...docs.values()].flatMap((d) => d.strokes.filter((s) => s.media?.mode === 'code').slice(-1)).map((s) => s.media.state.files[s.media.state.i]).map((f) => [f.name, f.body]));
  assert.deepEqual(spremljeno, [['zadatak.py', 'print("moj kod")\n']], naziv);
  // JavaScript radi svugdje.
  await page.evaluate(() => startPro10('code', [...docs.values()].find((d) => d.strokes.some((s) => s.media?.mode === 'code'))));
  await kod.waitFor(); await ime.fill('zadatak.js'); await kod.fill('console.log(6*7)');
  await gumb('Pokreni').click();
  await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent), null, { timeout: 30000 });
  assert.equal((await page.locator('.pyIspis').innerText()).trim(), '42', naziv);
  assert.equal(await poruka.count(), 0, naziv);
  assert.deepEqual(dodaci, [], naziv);
  assert.deepEqual(greske, [], naziv);
  console.log('ok python-safari', naziv);
  await ctx.close();
}

try {
  const webkit = PREGLEDNIK === 'webkit';
  for (const [naziv, viewport] of [['mobitel', { width: 390, height: 844 }], ['racunalo', { width: 1280, height: 800 }]]) await provjeri(naziv, viewport, !webkit);
  await provjeri('iPad kao Mac', { width: 1024, height: 768 }, false, IPAD);
} finally { await browser.close(); server.stop(); }
