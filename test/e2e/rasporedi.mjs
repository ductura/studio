// P-031: vodoravno prelijevanje na popisu širina, obje orijentacije (iPad Split View 320 do 700 px uključen).
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/rasporedi.mjs
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
export const SIRINE = [320, 375, 380, 390, 507, 694, 735, 768, 820, 981, 1024, 1180, 1440];
const PRELIJEV = `(()=>{
 const W=innerWidth,out=[];
 if(document.scrollingElement.scrollWidth>W+1)out.push('dokument '+document.scrollingElement.scrollWidth);
 for(const e of document.querySelectorAll('body *')){
  const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;
  const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||e.closest('.srOnly13,[hidden]'))continue;
  if(r.right>W+1||r.left<-1){
   let skriven=false;for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p);if(/(auto|scroll|hidden|clip)/.test(o.overflowX)){skriven=true;break;}}
   if(!skriven)out.push((e.id||e.className||e.tagName)+' '+Math.round(r.left)+'..'+Math.round(r.right));
  }
 }
 return [...new Set(out)].slice(0,6);})()`;
const ekrani = [
  ['pocetna', async () => {}],
  ['studiji', (p) => p.evaluate('studios()')],
  ['platno', (p) => p.evaluate('boardOpen(true)')],
  ['matematika', (p) => p.evaluate('startPro10("math")')],
];
let kvarova = 0;
for (const sirina of SIRINE) for (const [ime, vp] of [['uspravno', { width: sirina, height: Math.max(560, Math.round(sirina * 1.9)) }], ['vodoravno', { width: sirina, height: Math.min(500, Math.round(sirina * .55) + 140) }]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: sirina < 1024, isMobile: sirina < 1024 });
  const page = await ctx.newPage();
  for (const [e, f] of ekrani) {
    await page.goto(file); await page.waitForTimeout(700);
    await f(page); await page.waitForTimeout(600);
    const r = await page.evaluate(PRELIJEV);
    if (r.length) { kvarova++; console.log(sirina, ime, e, r.join(' | ')); }
  }
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Tekst i skice/ }).click().catch(() => {}); await page.waitForTimeout(400);
  if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
  const r = await page.evaluate(PRELIJEV);
  if (r.length) { kvarova++; console.log(sirina, ime, 'editor', r.join(' | ')); }
  await ctx.close();
}
await browser.close();
console.log('prelijevanja:', kvarova);
process.exit(kvarova ? 1 : 0);
