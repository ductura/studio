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
  // Sličica koja kasni (spor uređaj) ne otima fokus korisniku koji je dotad otišao na gumb; inače i dalje ide na naslov.
  await page.evaluate("window.pravaSlicica=requestAnimationFrame;window.cekaju=[];window.requestAnimationFrame=f=>cekaju.push(f);window.pusti=()=>{for(const f of cekaju.splice(0))f(performance.now())}");
  await page.evaluate("studios()"); await page.evaluate("document.querySelector('#contents button').focus()");
  const cilj = await aktivni(page); await page.evaluate("pusti()");
  assert.notEqual(cilj, 'modalName'); assert.equal(await aktivni(page), cilj, 'zakašnjela sličica otima fokus');
  await page.evaluate("connectMenu()"); await page.evaluate("pusti()"); assert.equal(await aktivni(page), 'modalName');
  await page.evaluate("window.requestAnimationFrame=pravaSlicica");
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
// P-033: platno na 390 px preko cijelog zaslona, kanvas barem 95 % širine; P-034: vodoravno barem 60 % visine.
{
  const { ctx, page } = await nova({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await page.goto(file); await page.waitForTimeout(1000);
  await page.evaluate('boardOpen(true)'); await page.waitForTimeout(1200);
  await page.screenshot({ path: join(out, 'p033_platno_390.png') });
  const m = await page.evaluate("(()=>{const c=document.querySelector('.boardStage canvas').getBoundingClientRect(),d=document.getElementById('dialog').getBoundingClientRect();return {cw:c.width,w:innerWidth,dl:d.left,dw:d.width,dh:d.height,h:innerHeight}})()");
  assert.ok(m.cw >= m.w * .95, 'kanvas platna uži od 95 %: ' + JSON.stringify(m));
  assert.equal(Math.round(m.dw), m.w); assert.equal(Math.round(m.dh), m.h);
  await page.evaluate('close();startPro10("math")'); await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, 'p033_studio_390.png') });
  const s2 = await page.evaluate("(()=>{const d=document.getElementById('dialog').getBoundingClientRect();return [d.width,d.height,innerWidth,innerHeight]})()");
  assert.equal(Math.round(s2[0]), s2[2]);
  await ctx.close();
  const l = await nova({ width: 844, height: 390 }, { hasTouch: true, isMobile: true });
  await l.page.goto(file + '?primjer=kuca'); await l.page.waitForTimeout(1200);
  await l.page.getByRole('button', { name: /Tekst i skice/ }).click().catch(() => {}); await l.page.waitForTimeout(500);
  if (await l.page.locator('#dialog[open]').count()) await l.page.keyboard.press('Escape');
  await l.page.getByRole('button', { name: 'Skica', exact: true }).first().click().catch(() => {}); await l.page.waitForTimeout(500);
  const v = await l.page.evaluate("(()=>{const r=document.getElementById('surface').getBoundingClientRect();return [r.height,innerHeight]})()");
  await l.page.screenshot({ path: join(out, 'p034_vodoravno.png') });
  assert.ok(v[0] >= v[1] * .6, 'površina za crtanje ' + v[0] + ' od ' + v[1]);
  await l.page.click('#traka13'); await l.page.waitForTimeout(300);
  assert.ok(await l.page.evaluate("document.getElementById('player').getBoundingClientRect().height>40"), 'traka se ne prikazuje dodirom');
  await l.page.screenshot({ path: join(out, 'p034_traka.png') });
  console.log('P-033/034 ok', v);
  await l.ctx.close();
}
// P-032: tipkovnica u dijalogu (lažni visualViewport).
{
  const { ctx, page } = await nova({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await page.addInitScript(`(()=>{const t=new EventTarget();const vv=Object.assign(t,{height:innerHeight,offsetTop:0,width:innerWidth,scale:1,offsetLeft:0});Object.defineProperty(window,'visualViewport',{value:vv,configurable:true});window.__vv=vv;})()`);
  await page.goto(file); await page.waitForTimeout(1000);
  await page.evaluate("promptBox13=null;startPro10('code')").catch(() => {}); await page.waitForTimeout(800);
  await page.evaluate("close();modal('Ispit');const i=document.createElement('input');i.type='text';i.id='poljeTest';document.getElementById('contents').append(i);i.focus();"); await page.waitForTimeout(100);
  await page.evaluate("__vv.height=470;__vv.dispatchEvent(new Event('resize'))"); await page.waitForTimeout(200);
  const k = await page.evaluate("(()=>{const d=document.getElementById('dialog').getBoundingClientRect(),i=document.getElementById('poljeTest').getBoundingClientRect();return {db:d.bottom,it:i.top,ib:i.bottom,on:document.documentElement.classList.contains('kbd13')}})()");
  assert.ok(k.on && k.db <= 470 + 1 && k.ib <= 470, 'dijalog ili polje ispod tipkovnice ' + JSON.stringify(k));
  await page.evaluate("document.getElementById('poljeTest').blur()"); await page.waitForTimeout(150);
  assert.equal(await page.evaluate("document.documentElement.classList.contains('kbd13')"), false);
  assert.match(await page.evaluate("document.querySelector('meta[name=viewport]').content"), /interactive-widget=resizes-content/);
  console.log('P-032 ok');
  await ctx.close();
}
// P-035: dodir s dva prsta poništava, s tri ponavlja (olovka je viđena, prst pomiče).
{
  const { ctx, page } = await nova({ width: 1180, height: 820 }, { hasTouch: true });
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Tekst i skice/ }).click().catch(() => {}); await page.waitForTimeout(600);
  if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Skica', exact: true }).first().click().catch(() => {}); await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page);
  const box = await page.locator('#surface').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const pen = (type, x, y, force) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force });
  await page.evaluate("setInstrument('free')").catch(() => {});
  const n00 = await page.evaluate('doc.strokes.length');
  for (let k = 0; k < 2; k++) {
    await pen('mousePressed', cx - 100, cy + k * 40, .4);
    for (let i = 1; i <= 12; i++) await pen('mouseMoved', cx - 100 + i * 12, cy + k * 40 + Math.sin(i) * 10, .5);
    await pen('mouseReleased', cx + 50, cy + k * 40, 0);
  }
  await page.waitForTimeout(1000);
  const n0 = await page.evaluate('doc.strokes.length');
  assert.equal(n0, n00 + 2, 'potezi olovkom nisu nastali');
  const dodir = async (n) => {
    const tp = Array.from({ length: n }, (_, i) => ({ x: cx + i * 60, y: cy - 150, id: i + 1 }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp });
    await page.waitForTimeout(60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(250);
  };
  await dodir(2);
  assert.equal(await page.evaluate('doc.strokes.length'), n0 - 1, 'dva prsta ne poništavaju');
  await dodir(3);
  assert.equal(await page.evaluate('doc.strokes.length'), n0, 'tri prsta ne ponavljaju');
  await page.evaluate("Geste13.postavi(false)"); await dodir(2);
  assert.equal(await page.evaluate('doc.strokes.length'), n0, 'isključene geste i dalje poništavaju');
  await page.evaluate("Geste13.postavi(true)");
  console.log('P-035 ok');
  await ctx.close();
}
await browser.close();
if (greske.length) { console.error(greske); process.exit(1); }
