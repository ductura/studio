#!/usr/bin/env node
// Vizualna regresija: snimke zaslona na četiri širine i usporedba piksel po piksel.
//   npm run build
//   node test/e2e/snimci.mjs --snimi <mapa>                  snima sve prikaze u mapu
//   node test/e2e/snimci.mjs --usporedi <mapaA> <mapaB>      izvještaj po slici; izlaz 1 iznad praga
// Mogućnosti: --prag <postotak> (zadano 0.1), --tolerancija <0-255 po kanalu> (zadano 3, upija šum zamućenja),
//             --samo <dio imena> (npr. studio-math ili 1024), CHROME=/put/do/chrome.
// Sat, slučajni brojevi, animacije i treperenje kursora su zamrznuti pa dva snimanja iste izvedbe daju 0 razlike.
// Zamrzavanje vrijedi od prvog crtanja (init skripta), a stanje uvoda "Prvi koraci" snimač postavlja izričito
// (ux13 postavka start): samo prizor prvi-koraci ga dobiva, svi ostali ga imaju već označenog kao viđenog.
// Snimka se uzima tek kad su fontovi učitani i kad se raspored dva okvira za redom nije promijenio; preglednik se
// pokreće bez GPU kompozicije (vidi launchArgs).
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args[i + 1]; };
const WIDTHS = [320, 768, 1024, 1366];
const STUDIOS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'chem', 'music', 'graphic', 'diagrams','forms', 'calc'];
const threshold = Number(opt('--prag', '0.1'));
const tolerance = Number(opt('--tolerancija', '3'));
const only = opt('--samo', '');

// ---- usporedba -------------------------------------------------------------
function decodePng(buf) {
  let pos = 8, w = 0, h = 0, depth = 0, type = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; if (data[12]) throw new Error('PNG s preplitanjem nije podržan'); }
    else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || (type !== 2 && type !== 6)) throw new Error('očekivan 8-bitni RGB/RGBA PNG');
  const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[dst + x - bpp] : 0, b = y ? px[dst - stride + x] : 0, c = x >= bpp && y ? px[dst - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}
function diffPng(fa, fb) {
  const A = decodePng(readFileSync(fa)), B = decodePng(readFileSync(fb));
  if (A.w !== B.w || A.h !== B.h) return { total: Math.max(A.w * A.h, B.w * B.h), diff: Math.max(A.w * A.h, B.w * B.h), note: `različita veličina ${A.w}x${A.h} i ${B.w}x${B.h}` };
  let diff = 0;
  for (let i = 0; i < A.w * A.h; i++) {
    for (let k = 0; k < 3; k++) if (Math.abs(A.px[i * A.bpp + k] - B.px[i * B.bpp + k]) > tolerance) { diff++; break; }
  }
  return { total: A.w * A.h, diff };
}
if (args.includes('--usporedi')) {
  const [a, b] = args.slice(args.indexOf('--usporedi') + 1);
  if (!a || !b || !existsSync(a) || !existsSync(b)) { console.error('Upotreba: --usporedi <mapaA> <mapaB>'); process.exit(2); }
  const list = (d) => readdirSync(d).filter((f) => f.endsWith('.png') && f.includes(only)).sort();
  const la = list(a), lb = new Set(list(b));
  let bad = 0, worst = 0;
  for (const f of la) {
    if (!lb.has(f)) { console.log('NEMA U B  ', f); bad++; continue; }
    lb.delete(f);
    const r = diffPng(join(a, f), join(b, f)), pct = r.total ? (100 * r.diff) / r.total : 0;
    worst = Math.max(worst, pct);
    const over = pct > threshold;
    if (over) bad++;
    if (over || r.diff) console.log(`${over ? 'RAZLIKA   ' : 'mala razl.'} ${f}: ${r.diff} px (${pct.toFixed(3)} %)${r.note ? ' ' + r.note : ''}`);
  }
  for (const f of lb) { console.log('NEMA U A  ', f); bad++; }
  console.log(`${la.length} slika, najveća razlika ${worst.toFixed(3)} % (prag ${threshold} %): ${bad ? bad + ' izvan praga' : 'sve u redu'}`);
  process.exit(bad ? 1 : 0);
}
if (!args.includes('--snimi')) { console.error('Upotreba: --snimi <mapa> | --usporedi <mapaA> <mapaB>'); process.exit(2); }

// ---- snimanje --------------------------------------------------------------
const outDir = resolve(opt('--snimi'));
mkdirSync(outDir, { recursive: true });
let chromium;
try { ({ chromium } = await import('playwright')); } catch { console.error('Nema paketa playwright. Instaliraj ga: npm ci'); process.exit(2); }
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
// Zastavice: bez GPU kompozicije i djelomičnog rastera. Inače se polupikselni položaj zaglavlja (y = 11,5) crta u
// dva do tri različita oblika (isti raspored, 2 do 70 piksela razlike u bilježnici), ovisno o tome kad kompozitor osvježi pločice.
const launchArgs = ['--disable-gpu-compositing', '--disable-partial-raster', '--disable-lcd-text'];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox', ...launchArgs] } : { args: launchArgs });

const FREEZE_CSS = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
const FREEZE_JS = `(()=>{
  const T=Date.UTC(2026,0,15,10,0,0),R=Date;
  const F=function(...a){return a.length?new R(...a):new R(T)};F.prototype=R.prototype;F.now=()=>T;F.UTC=R.UTC;F.parse=R.parse;window.Date=F;
  // Stil mora postojati prije prvog crtanja; u init skripti dokument još nema korijenski element.
  const css=${JSON.stringify(FREEZE_CSS)},add=()=>{const st=document.createElement('style');st.textContent=css;(document.head||document.documentElement).appendChild(st);};
  if(document.documentElement)add();else new MutationObserver((m,o)=>{if(document.documentElement){o.disconnect();add();}}).observe(document,{childList:true});
  let s=12345;Math.random=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
})()`;

// Postavka uvoda: ux13 sprema JSON pod ključ ductura.studio.ux13; start=true znači da je uvod već viđen.
const seenIntro = "try{const k='ductura.studio.ux13',o=JSON.parse(localStorage.getItem(k)||'{}');o.start=true;localStorage.setItem(k,JSON.stringify(o))}catch{}";
// Čeka fontove i stabilan raspored (isti pravokutnici svih elemenata u dva uzastopna okvira), pa tek onda snima.
const settle = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  const sig = () => { let h = ''; for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); h += r.x + ',' + r.y + ',' + r.width + ',' + r.height + ';'; } return h; };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  let prev = '', same = 0;
  for (let i = 0; i < 120 && same < 3; i++) { await frame(); const cur = sig(); same = cur === prev ? same + 1 : 0; prev = cur; }
});

// Svaki prikaz: ime i funkcija koja ga otvara u svježoj stranici.
const wait = (page, ms = 500) => page.waitForTimeout(ms);
const studioCard = async (page, key) => {
  await page.evaluate('studios()'); await wait(page, 200);
  await page.locator(`.studioCard[data-mode=${key}] .startStudy`).click(); await wait(page, 700);
};
const closeDialog = async (page) => { await page.evaluate('dialog.open&&close()'); await wait(page, 300); };
const SCENES = [
  ['pocetna', async (page) => { await page.evaluate('home11()'); await wait(page); }],
  ['prvi-koraci', async (page) => { await page.waitForFunction(() => !!document.querySelector('dialog[open][data-page="start13"]'), null, { timeout: 15000 }); }],
  ['biljeznica', async (page) => { await closeDialog(page); }],
  ['biljeznica-primjer', async (page) => { await page.goto(file + '?primjer=kuca'); await wait(page, 1200); await closeDialog(page); }],
  ['platno', async (page) => { await closeDialog(page); await page.locator('#board7').click({ timeout: 5000 }); await wait(page, 900); }],
  ...STUDIOS.map((k) => ['studio-' + k, (page) => studioCard(page, k)]),
  ['dijalog-postavke', async (page) => { await closeDialog(page); await page.locator('#settings').click({ timeout: 5000 }); await wait(page, 300); }],
  ['dijalog-izvoz', async (page) => { await closeDialog(page); await page.locator('#export').click({ timeout: 5000 }); await wait(page, 300); }],
  ['dijalog-privatnost', async (page) => { await page.evaluate('privatnost12()'); await wait(page, 300); }],
];

let failed = 0, count = 0;
for (const width of WIDTHS) {
  const height = width <= 480 ? 800 : width <= 768 ? 1024 : 800;
  for (const [name, run] of SCENES) {
    const id = `${name}-${width}`;
    if (only && !id.includes(only)) continue;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce', bypassCSP: true, locale: 'hr-HR', timezoneId: 'UTC' });
    await ctx.addInitScript(FREEZE_JS);
    if (name !== 'prvi-koraci') await ctx.addInitScript(seenIntro);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(file);
      await page.waitForFunction("typeof storage11!=='undefined'&&storage11.status!=='loading'", null, { timeout: 15000 });
      await page.addStyleTag({ content: FREEZE_CSS });
      await wait(page, 600);
      await run(page);
      await page.addStyleTag({ content: FREEZE_CSS });
      await settle(page);
      const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' });
      writeFileSync(join(outDir, id + '.png'), shot);
      count++;
    } catch (e) { failed++; console.error(`FAIL ${id}: ${String(e.message).split('\n')[0]}`); }
    if (errors.length) console.error(`pogreške u ${id}:`, errors);
    await ctx.close();
  }
}
await browser.close();
console.log(`snimljeno ${count} slika u ${outDir}${failed ? `, ${failed} nije uspjelo` : ''}`);
process.exit(failed ? 1 : 0);
