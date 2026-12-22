#!/usr/bin/env node
// Trake s alatima na uskim zaslonima: svaki studio, prikazi Skica i Oboje te uređivač studija, na pet širina.
// Pada kad je gumb odrezan a ne može se doći do njega pomicanjem, kad se gumbi preklapaju i kad natpis izlazi iz gumba.
// Zatim provjerava da se do oba kraja trake studija i trake pera i boja dolazi prstom i tipkovnicom te da oznaka pokazuje ima li još alata.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/trake.mjs [izgrađena-datoteka.html]
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const file = pathToFileURL(resolve(process.argv[2] || join(root, 'dist', 'ductura-studio.html'))).href;
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const STUDIOS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'music', 'graphic'];
const SIZES = [[320, 700], [360, 740], [390, 844], [768, 1024], [1024, 768]];

// Vraća popis problema među vidljivim gumbima unutar `scope`.
const check = (scope) => {
  const EPS = 1, found = [];
  const name = (b) => (b.getAttribute('aria-label') || b.textContent.trim() || b.id || b.className).slice(0, 32);
  const px = (...v) => v.map((x) => Math.round(x)).join('..');
  const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert]');
  // Vidljivi dio gumba: ono što roditelji koji režu ili se pomiču ostavljaju na zaslonu.
  const seen = (b) => {
    const r = b.getBoundingClientRect(), v = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let p = b.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX === 'visible') continue;
      const a = p.getBoundingClientRect();
      v.left = Math.max(v.left, a.left); v.right = Math.min(v.right, a.right); v.top = Math.max(v.top, a.top); v.bottom = Math.min(v.bottom, a.bottom);
    }
    return v;
  };
  const buttons = [...document.querySelectorAll(scope + ' button')].filter((b) => shown(b) && b.getBoundingClientRect().width >= 1);
  for (const b of buttons) {
    const r = b.getBoundingClientRect();
    // Odrezan: roditelj koji reže ili rub zaslona. Roditelj koji se pomiče dopušten je samo ako mu je gumb u dohvatu pomaka.
    let left = r.left, right = r.right, bad = '';
    for (let p = b.parentElement; p && p !== document.documentElement && !bad; p = p.parentElement) {
      const how = getComputedStyle(p).overflowX;
      if (how === 'visible' || p === document.body) continue;
      const a = p.getBoundingClientRect(), x0 = a.left + p.clientLeft, x1 = x0 + p.clientWidth;
      if ((how === 'auto' || how === 'scroll') && p.scrollWidth > p.clientWidth) {
        if (left - x0 + p.scrollLeft < -EPS || right - x0 + p.scrollLeft > p.scrollWidth + EPS) bad = 'izvan dohvata pomaka u #' + (p.id || p.className);
        left = Math.max(left, x0); right = Math.min(right, x1);
        if (right <= left) { left = x0; right = x1; }
      } else if (left < x0 - EPS || right > x1 + EPS) bad = 'odrezan u #' + (p.id || p.className);
    }
    if (!bad && (left < -EPS || right > innerWidth + EPS)) bad = 'odrezan rubom zaslona';
    if (bad) found.push(`${bad}: "${name(b)}" ${px(r.left, r.right)}`);
    // Natpis: stvarni pravokutnici teksta. Namjerno skraćen tekst (text-overflow: ellipsis) nije izlaz iz gumba.
    const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const e = t.parentElement, cs = getComputedStyle(e);
      if (!t.data.trim() || !shown(e) || cs.textOverflow === 'ellipsis' || e.closest('.srOnly13')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const q = range.getBoundingClientRect();
      if (q.width && (q.left < r.left - EPS || q.right > r.right + EPS || q.top < r.top - EPS || q.bottom > r.bottom + EPS)) found.push(`natpis izlazi iz gumba: "${t.data.trim().slice(0, 32)}" ${px(q.left, q.right)} u ${px(r.left, r.right)}`);
    }
  }
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
    const a = buttons[i], b = buttons[j];
    if (a.contains(b) || b.contains(a)) continue;
    const p = seen(a), q = seen(b);
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > EPS && h > EPS) found.push(`preklapanje ${Math.round(w)}x${Math.round(h)}: "${name(a)}" i "${name(b)}"`);
  }
  return { found, count: buttons.length };
};

const problems = [];
let views = 0;
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
for (const [width, height] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${width} pogreška stranice: ${e.message}`));
  await page.goto(file);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading');
  await page.evaluate(() => document.fonts.ready);
  const measure = async (label, scope) => {
    await settle(page);
    const r = await page.evaluate(check, scope);
    views++;
    if (!r.count) problems.push(`${label}: nema vidljivih gumba`);
    for (const f of r.found) problems.push(`${label}: ${f}`);
  };
  for (const key of STUDIOS) {
    await page.evaluate((k) => { if (dialog.open) close(); return chooseStudy(k, true); }, key);
    await page.waitForFunction((k) => document.getElementById('app').dataset.studio === k && !!document.querySelector('#special button'), key);
    await measure(`${width} ${key} skica`, '#app');
    if (['tech', 'arch', 'art'].includes(key)) await reach(page, `${width} ${key} traka studija`, 'special');
    if (key === 'tech') await reach(page, `${width} traka pera i boja`, 'tools');
    await page.evaluate(() => changeView('both'));
    await measure(`${width} ${key} oboje`, '#app');
    await page.evaluate((k) => startPro10(k), key);
    await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas'));
    await measure(`${width} ${key} uređivač`, '#dialog');
    await page.evaluate(() => close());
  }
  await ctx.close();
}

// Traka: prstom do kraja i natrag, pa tipkovnicom do zadnjeg i prvog gumba.
async function reach(page, label, id) {
  const state = () => page.evaluate((id) => {
    const t = document.getElementById(id), a = t.getBoundingClientRect(), all = [...t.querySelectorAll('button')];
    const inside = (b) => { const r = b.getBoundingClientRect(); return r.left >= Math.max(0, a.left) - 1 && r.right <= Math.min(innerWidth, a.right) + 1; };
    const scrolls = ['auto', 'scroll'].includes(getComputedStyle(t).overflowX);
    return { wide: scrolls && t.scrollWidth > t.clientWidth + 1, first: inside(all[0]), last: inside(all.at(-1)), more: t.dataset.more || '', y: a.top + a.height / 2 };
  }, id);
  const s = await state();
  if (!s.wide) { if (!s.first || !s.last) problems.push(`${label}: traka se ne pomiče, a kraj nije vidljiv`); if (s.more) problems.push(`${label}: oznaka nastavka bez pomaka`); return; }
  if (s.more !== 'end') problems.push(`${label}: na početku nema oznake da ima još alata`);
  const cdp = await page.context().newCDPSession(page), w = page.viewportSize().width;
  const swipe = async (from, to) => {
    const at = (x) => [{ x, y: s.y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + (to - from) * i / 8) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
  };
  // Povlači se samo dok ima pomaka: povlačenje preko ruba preglednik tumači kao gestu Natrag.
  let r = s;
  for (let i = 0; i < 4 && !r.last; i++) { await swipe(w - 30, 30); r = await state(); }
  if (!r.last || r.more !== 'start') problems.push(`${label}: prstom se ne dolazi do kraja trake (oznaka "${r.more}")`);
  for (let i = 0; i < 4 && !r.first; i++) { await swipe(30, w - 30); r = await state(); }
  if (!r.first || r.more !== 'end') problems.push(`${label}: prstom se ne dolazi do početka trake (oznaka "${r.more}")`);
  const n = await page.evaluate((id) => { const all = document.querySelectorAll('#' + id + ' button'); all[0].focus(); return all.length; }, id);
  for (let i = 1; i < n; i++) await page.keyboard.press('Tab');
  await settle(page); r = await state();
  if (!r.last) problems.push(`${label}: tipkovnicom se ne dolazi do zadnjeg gumba`);
  for (let i = 1; i < n; i++) await page.keyboard.press('Shift+Tab');
  await settle(page); r = await state();
  if (!r.first) problems.push(`${label}: tipkovnicom se ne dolazi do prvog gumba`);
  await cdp.detach();
}

await browser.close();
for (const p of problems) console.error('FAIL', p);
console.log(`${views} prikaza, problema: ${problems.length}`);
process.exit(problems.length ? 1 : 0);
