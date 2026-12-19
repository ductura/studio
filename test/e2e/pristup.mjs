#!/usr/bin/env node
// V13 pristupačnost u pregledniku (P-024 do P-035). Pokretanje:
// npm run build && CHROME=/usr/bin/google-chrome node test/e2e/pristup.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { KONTRAST } from './kontrast.mjs';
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
// P-029 i P-030: najmanji tekst 12 px i kontrast teksta (4,5:1, velik 3:1).
{
  const MALO = `(()=>{const o={};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||e.closest('script,style,.srOnly13'))continue;const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden')continue;const f=parseFloat(cs.fontSize);if(f>=1&&f<12)o[(e.className||e.tagName)+' '+f]=1;}return Object.keys(o);})()`;
  for (const [ime, vp, mob] of [['mob', { width: 390, height: 844 }, true], ['desk', { width: 1280, height: 800 }, false]]) {
    const { ctx, page } = await nova(vp, mob ? { hasTouch: true, isMobile: true } : {});
    await page.goto(file); await page.waitForTimeout(1000);
    // provjera samog mjerila: svjesno loš kontrast mora biti pronađen
    await page.evaluate("document.body.insertAdjacentHTML('beforeend','<p id=lose style=\"position:fixed;top:0;color:#222;background:#111\">test</p>')");
    assert.ok((await page.evaluate(KONTRAST)).some((x) => x.includes('test')), 'mjerilo kontrasta ne radi');
    await page.evaluate("document.getElementById('lose').remove()");
    const ekrani = [['pocetna', ''], ['studiji', 'studios()'], ['math', 'close();startPro10("math")'], ['reprodukcija', 'close();useDoc(sampleDoc?sampleDoc():doc);']];
    for (const [e, js] of ekrani.slice(0, 3)) {
      if (js) { await page.evaluate(js); await page.waitForTimeout(700); }
      assert.deepEqual(await page.evaluate(MALO), [], `${ime} ${e}: tekst ispod 12 px`);
      assert.deepEqual(await page.evaluate(KONTRAST), [], `${ime} ${e}: kontrast`);
    }
    await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /Tekst i skice/ }).click().catch(() => {}); await page.waitForTimeout(500);
    if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
    assert.deepEqual(await page.evaluate(MALO), [], `${ime} editor: tekst ispod 12 px`);
    assert.deepEqual(await page.evaluate(KONTRAST), [], `${ime} editor: kontrast`);
    await ctx.close();
  }
  console.log('P-029/030 ok');
}
await browser.close();
if (greske.length) { console.error(greske); process.exit(1); }
