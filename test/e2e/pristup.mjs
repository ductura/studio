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
// P-026: platno samo tipkovnicom: dodaj tekst, pomakni, obriši.
{
  const { ctx, page } = await nova({ width: 1280, height: 800 });
  await page.goto(file); await page.waitForTimeout(1000);
  await page.evaluate('boardOpen(true)'); await page.waitForTimeout(1200);
  await page.evaluate("document.querySelector('.boardStage canvas').focus()");
  const log = () => page.evaluate('doc.board.length');
  const n0 = await log();
  await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  const sr = await page.evaluate("document.querySelector('.boardStage [role=status]').textContent");
  assert.match(sr, /objekt 1 od/, 'Tab ne bira objekt: ' + sr);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
  assert.equal(await log(), n0 + 1, 'strelica ne pomiče objekt');
  const last = await page.evaluate("doc.board.at(-1).op");
  assert.equal(last, 'move');
  await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  assert.equal(await page.evaluate("doc.board.at(-1).op"), 'drop', 'Delete ne briše');
  console.log('P-026 platno ok');
  await ctx.close();
}
// P-026: studiji imaju tekstualni ekvivalent (ekonomija kao tablica).
{
  const { ctx, page } = await nova({ width: 1280, height: 800 });
  await page.goto(file); await page.waitForTimeout(1000);
  await page.evaluate("startPro10('economy')"); await page.waitForTimeout(800);
  const rows = await page.evaluate("document.querySelectorAll('#dialog canvas[aria-describedby] + .srOnly13 table tbody tr').length");
  assert.ok(rows >= 6, 'nema tablice ekonomije: ' + rows);
  const rol = await page.evaluate("document.querySelector('#dialog canvas[aria-describedby]').getAttribute('role')");
  assert.equal(rol, 'img');
  await page.evaluate("close();startPro10('math')"); await page.waitForTimeout(800);
  assert.ok(await page.evaluate("!!document.querySelector('#dialog canvas[aria-describedby] + .srOnly13 table')"), 'nema tablice grafa');
  console.log('P-026 studiji ok');
  await ctx.close();
}
// P-027: aria-valuetext i popis događaja reprodukcije.
{
  const { ctx, page } = await nova({ width: 1280, height: 800 });
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  const t = page.getByRole('button', { name: /Tekst i skice/ });
  if (await t.count()) { await t.click(); await page.waitForTimeout(600); }
  if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
  const n = await page.evaluate("document.querySelectorAll('#popisDogadaja13 li').length");
  assert.ok(n > 0, 'popis događaja je prazan');
  await page.evaluate("pause();seekTo(Math.round(timeline.end/2))"); await page.waitForTimeout(200);
  const vt = await page.getAttribute('#seek', 'aria-valuetext');
  assert.match(vt, /^\d\d:\d\d.*(potez olovkom|tekst|gumica|studio).*od \d\d:\d\d/, 'valuetext: ' + vt);
  assert.equal(await page.evaluate("document.querySelectorAll('#popisDogadaja13 [aria-current]').length"), 1);
  console.log('P-027 ok:', vt);
  await ctx.close();
}
// P-028: uz reduce nema CSS animacija ni samopokretnih pregleda (rAF u mirovanju).
{
  const { ctx, page } = await nova({ width: 1280, height: 800 }, { reducedMotion: 'reduce' });
  await page.addInitScript("window.__raf=0;const o=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{window.__raf++;return o(f);}");
  for (const [ime, prije] of [['pocetna', ''], ['studiji', 'studios()'], ['editor', '']]) {
    await page.goto(file + (ime === 'editor' ? '?primjer=kuca' : '')); await page.waitForTimeout(1200);
    if (prije) { await page.evaluate(prije); await page.waitForTimeout(1200); }
    const a = await page.evaluate('document.getAnimations().filter(x=>x.playState==="running"&&x.effect.getComputedTiming().iterations===Infinity).length');
    assert.equal(a, 0, ime + ': beskonačne CSS animacije');
    await page.evaluate('window.__raf=0'); await page.waitForTimeout(1000);
    const r = await page.evaluate('window.__raf');
    assert.ok(r <= 2, ime + ': samopokretni pregled, rAF u sekundi ' + r);
  }
  console.log('P-028 ok');
  await ctx.close();
}
await browser.close();
if (greske.length) { console.error(greske); process.exit(1); }
