#!/usr/bin/env node
// Trake s alatima na uskim zaslonima: svaki studio, prikazi Skica i Oboje te uređivač studija, na pet širina.
// Pada kad je gumb odrezan a ne može se doći do njega pomicanjem, kad se gumbi preklapaju i kad natpis izlazi iz gumba.
// Zatim provjerava da se do oba kraja trake studija i trake pera i boja dolazi prstom i tipkovnicom te da oznaka pokazuje ima li još alata.
// Mobitel na boku (pet veličina, i s adresnom trakom Safarija): svaki gumb mora se moći dodirnuti, a rad mora imati barem
// tri četvrtine visine; uz to ladica, traka s obavijesti, tipkovnica i okretanje uređaja s otvorenim crtežom.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/trake.mjs [izgrađena-datoteka.html] [--lezece]
// PREGLEDNIK=webkit pokreće samo dio za mobitel na boku (uspravni dio treba CDP); Firefox nema isMobile.
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, PREGLEDNIK } from './preglednik.mjs';
import { KONTRAST } from './kontrast.mjs';
import { napraviPdf } from '../pomocno/pdf.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2).filter((a) => a !== '--lezece');
const file = pathToFileURL(resolve(args[0] || join(root, 'dist', 'ductura-studio.html'))).href;
const browser = await launch();
// Kad preglednik ili stranica padne, Playwright javi samo da je cilj zatvoren: ispiši što je palo i gdje je test bio.
let stage = 'pokretanje', closing = false;
browser.on('disconnected', () => { if (!closing) console.error(`PAD preglednika (${PREGLEDNIK}) kod: ${stage}`); });
const chromium = PREGLEDNIK === 'chromium';
const STUDIOS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'music', 'graphic', 'diagrams','forms', 'calc'];
const SIZES = !chromium || process.argv.includes('--lezece') ? [] : [[320, 700], [360, 740], [390, 844], [768, 1024], [1024, 768]];
const LANDSCAPE = chromium ? [[667, 280], [740, 330], [844, 300], [844, 390], [932, 430]] : [[667, 280], [844, 300], [844, 390]];

// Vraća popis problema među vidljivim gumbima unutar `scope`.
const check = (scope) => {
  const EPS = 1, found = [];
  const name = (b) => (b.getAttribute('aria-label') || b.textContent.trim() || b.id || b.className).slice(0, 32);
  const px = (...v) => v.map((x) => Math.round(x)).join('..');
  const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert]');
  const fixed = (e) => getComputedStyle(e).position === 'fixed'; // takav element roditelji ne režu
  // Vidljivi dio gumba: ono što roditelji koji režu ili se pomiču ostavljaju na zaslonu.
  const seen = (b) => {
    const r = b.getBoundingClientRect(), v = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let p = b.parentElement, c = b; p && p !== document.body && !fixed(c); c = p, p = p.parentElement) {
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
    for (let p = b.parentElement, c = b; p && p !== document.documentElement && !bad && !fixed(c); c = p, p = p.parentElement) {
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
const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
// Privremeni WebKit ne sprema Blob u IndexedDB, pa studio jednom po stranici opravdano upozori da nema kontrolne kopije.
// Zatvara se samo to upozorenje, i to gumbom kao kod studenta; svaka druga poruka ostaje i ulazi u mjerenje
// (gumb usput zatvara i kratku potvrdu ako je u istom trenutku otvorena).
const settle = async (page) => {
  await frames(page);
  if (PREGLEDNIK === 'webkit' && await page.evaluate(() => {
    const said = document.getElementById('trakaPoruka').textContent === 'Nema nove kontrolne kopije. Izvezi rad na svoj uređaj.';
    if (said) document.getElementById('trakaZatvori').click(); return said;
  })) await frames(page);
};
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

// ---- mobitel na boku ----
// Gumb se dovede u vidljivi dio svoje trake; na njegovoj sredini mora biti on sam, a ne nešto preko njega.
const reachable = ({ scope, min }) => {
  const found = [], ids = [];
  for (const b of document.querySelectorAll(scope + ' button')) {
    if (!b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || b.closest('[inert]')) continue;
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = b.getBoundingClientRect(), name = b.id || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 32);
    // offsetWidth: bez smanjenja koje gumb ima dok je pritisnut
    if (b.offsetWidth < min || b.offsetHeight < min) found.push(`cilj ${b.offsetWidth}x${b.offsetHeight}: "${name}"`);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(b.contains(hit) || hit.closest('label')?.contains(b))) found.push(`nedohvatljiv: "${name}" na ${Math.round(r.left)},${Math.round(r.top)} pokriva ${hit ? '#' + (hit.closest('[id]')?.id || hit.tagName) : 'rub zaslona'}`);
    else ids.push(b.id);
  }
  return { found, ids };
};
// Omjer kontrasta gumba prema prvoj neprozirnoj podlozi iza njega (WCAG); isključeni gumbi se ne mjere.
const contrast = (scope) => {
  const rgba = (v) => { const n = v.match(/[\d.]+/g).map(Number); return [...n.slice(0, 3), n[3] ?? 1]; };
  const lum = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const back = (e) => { const c = rgba(getComputedStyle(e).backgroundColor); return c[3] === 1 || !e.parentElement ? c.slice(0, 3) : over(c, back(e.parentElement)); };
  const found = [];
  for (const b of document.querySelectorAll(`${scope} :is(button,#words)`)) {
    if (b.disabled || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const bg = back(b), [x, y] = [lum(over(rgba(getComputedStyle(b).color), bg)), lum(bg)].sort((p, q) => q - p), ratio = (x + 0.05) / (y + 0.05);
    if (ratio < 4.5) found.push(`kontrast ${ratio.toFixed(2)}: "${b.id || b.textContent.trim()}"`);
  }
  return found;
};
// Udio visine zaslona koji ima rad (platno ili tekst) i je li nešto preko njega.
const workArea = (selector) => {
  const e = document.querySelector(selector), r = e.getBoundingClientRect(), top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom), over = new Set();
  for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
    const y = r.top + r.height * j / 20, hit = y < innerHeight && document.elementFromPoint(r.left + r.width * i / 20, y);
    if (hit && !e.contains(hit) && !(document.body.classList.contains('focus') && hit.closest('#focus'))) over.add('#' + (hit.closest('[id]')?.id || hit.tagName));
  }
  const said = document.getElementById('traka14')?.innerText.trim();
  if (over.size && said) over.add('poruka „' + said + '”');
  return { share: (bottom - top) / innerHeight, whole: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, over: [...over] };
};
const VIEWS = { ink: ['#drawing'], text: ['#scrollText'], both: ['#drawing', '#scrollText'] };
const SHARED = ['homeKey11', 'library', 'modeText', 'modeInk', 'modeBoth', 'private', 'export', 'new', 'traka13', 'board7', 'studios', 'zvuk', 'back', 'play', 'next', 'journeySmall', 'speed', 'loop'];
const SKETCH = ['undo', 'redo', 'pen', 'marker', 'eraser', 'width', 'settings', 'focus', 'paletteBtn13', 'sketchMenu', 'newSheet', 'insertSheet'];
const WRITING = ['blockStyle', 'colorMenu', 'quote', 'insertMenu', 'embed', 'undoText', 'redoText', 'findHere', 'transfer'];
const NEEDED = { ink: [...SHARED, ...SKETCH], text: [...SHARED, ...WRITING], both: [...SHARED, ...SKETCH, ...WRITING] };
const shares = {};

async function phone(width, height, init) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${width}x${height} pogreška stranice: ${e.message}`));
  page.on('crash', () => console.error(`PAD stranice ${width}x${height} (${PREGLEDNIK}) kod: ${stage}`));
  stage = `${width}x${height}`;
  // iPhone s urezom: sigurni umeci lijevo, desno i dolje (samo Chromium ih može oponašati).
  if (chromium && Math.max(width, height) >= 844 && width > height) await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, bottom: 21, top: 0 } });
  await page.goto(file);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading');
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
const openStudio = async (page, key) => {
  await page.evaluate((k) => { if (dialog.open) close(); return chooseStudy(k, true); }, key);
  await page.waitForFunction((k) => document.getElementById('app').dataset.studio === k && !!document.querySelector('#special button'), key);
};
const work = async (page, label, name, selector, least, tag = '') => {
  await settle(page);
  const r = await page.evaluate(workArea, selector);
  const key = `${name}${tag} ${selector}`; (shares[page.viewportSize().width + 'x' + page.viewportSize().height] ??= {})[key] = Math.min(shares[page.viewportSize().width + 'x' + page.viewportSize().height][key] ?? 1, r.share);
  if (r.share < least) problems.push(`${label}: ${selector} ima ${Math.round(r.share * 100)} % visine, traži se ${least * 100} %`);
  if (!r.whole) problems.push(`${label}: ${selector} ne stane cijeli na zaslon`);
  if (r.over.length) problems.push(`${label}: rad prekriva ${r.over.join(', ')}`);
};
const buttons = async (page, label, scope, min) => {
  stage = label;
  await settle(page);
  const r = await page.evaluate(check, scope), t = await page.evaluate(reachable, { scope, min });
  views++;
  for (const f of [...r.found, ...t.found]) problems.push(`${label}: ${f}`);
  return t.ids;
};

for (const [width, height] of LANDSCAPE) {
  const { ctx, page } = await phone(width, height), size = `${width}x${height}`, min = height > 370 ? 44 : 40;
  for (const key of STUDIOS) {
    await openStudio(page, key);
    for (const [view, parts] of Object.entries(VIEWS)) {
      await page.evaluate((v) => changeView(v), view);
      const label = `${size} ${key} ${view}`, seen = new Set(await buttons(page, label, '#app', min));
      for (const part of parts) await work(page, label, view, part, 0.75);
      if (key !== 'tech') continue;
      // Boje: dodir na odabranu otvara sve, dodir na drugu bira je i zatvara redak.
      if (view !== 'text') {
        const count = () => page.evaluate(() => [...document.querySelectorAll('#colors .swatch')].filter((b) => b.checkVisibility()).length);
        await page.tap('#colors .swatch[aria-pressed=true]');
        await buttons(page, label + ' boje', '#colors', min);
        const open = await count();
        await page.tap('#colors .swatch:nth-child(3)');
        const state = [open, await count(), await page.evaluate(() => options.colors.pen)].join();
        if (state !== '5,1,2') problems.push(`${label}: izbor boje (otvoreno, zatvoreno, odabrana) ${state}`);
        await page.evaluate(() => { options.colors.pen = 0; applyTools(); });
      }
      if (chromium && view === 'ink') await reachDown(page, label, 'special');
      await page.tap('#traka13');
      for (const id of await buttons(page, label + ' ladica', `:is(#player,#statusLine,#sketchBar,#view,header${view === 'both' ? ',#writingFoot' : ''})`, min)) seen.add(id);
      if (view !== 'text') for (const id of (await page.evaluate(reachable, { scope: '#toptools', min })).ids) seen.add(id);
      const missing = NEEDED[view].filter((id) => !seen.has(id));
      if (missing.length) problems.push(`${label}: nije dostupno ${missing.join(', ')}`);
      await page.tap('#traka13');
    }
    await page.evaluate((k) => { changeView('ink'); return startPro10(k); }, key);
    await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas'));
    // Prethodni uređivač ostao je pomaknut do dna: novi se svejedno mora otvoriti na vrhu (Safari pamti pomak zatvorenog dijaloga).
    await settle(page);
    const from = await page.evaluate(() => dialog.scrollTop);
    if (from) problems.push(`${size} ${key} uređivač: otvara se pomaknut za ${Math.round(from)} px`);
    await buttons(page, `${size} ${key} uređivač`, '#dialog', min);
    // Stručni obrasci otvaraju se odabirom predloška, a slika (platno studija) je na kartici Veze: gumbi se provjeravaju na sva tri koraka.
    if (key === 'forms') {
      await page.tap('#dialog [aria-label="Primjer: Studija slučaja"]');
      await buttons(page, `${size} ${key} obrazac`, '#dialog', min);
      await page.tap('#dialog .obrTabs [data-tab=map]');
      await page.evaluate(() => { dialog.scrollTop = 0; });
      await buttons(page, `${size} ${key} veze`, '#dialog', min);
    }
    // Slika drugih studija ostaje na zaslonu dok se alati pomiču; mreža Tablice pomiče se s njima, pa se mjeri na vrhu, gdje se uređivač otvara.
    if (key === 'calc') await page.evaluate(() => { dialog.scrollTop = 0; });
    await work(page, `${size} ${key} uređivač`, 'uređivač', key === 'calc' ? '.tablGrid' : '.proView10', 0.7); // u Tablici se radi u mreži, a slika je skrivena
    await page.evaluate(() => { dialog.scrollTop = dialog.scrollHeight; close(); });
  }
  // Studio otvoren s početnog zaslona ima i gumb Natrag, koji ne smije prekriti ostale naredbe.
  await page.evaluate(async () => { home11(); await Studiji.open('tech'); });
  await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas')); await settle(page);
  if (!await page.evaluate(() => document.querySelector('#dialog .back13').checkVisibility())) problems.push(`${size} uređivač s početnog zaslona: nema gumba Natrag`);
  await buttons(page, `${size} uređivač s početnog zaslona`, '#dialog', min);
  await page.evaluate(() => close());
  // Snimanje zvuka (P-089) kreće iz ladice. Traka je prvi redak zaslona i skraćuje rad, a ne prekriva ni njega ni zaglavlje.
  await openStudio(page, 'tech');
  await page.evaluate(() => {
    const track = { stop() { this.readyState = 'ended'; }, readyState: 'live' };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [track] }) } });
    window.MediaRecorder = class { static isTypeSupported() { return true; } state = 'inactive'; mimeType = 'audio/webm'; start() { this.state = 'recording'; } requestData() {} stop() { this.state = 'inactive'; setTimeout(() => this.onstop()); } };
  });
  await page.tap('#traka13'); await page.tap('#zvuk');
  await page.getByRole('button', { name: 'Počni snimati' }).tap(); await page.getByRole('button', { name: 'Imam dopuštenje, počni snimati' }).tap();
  await page.waitForFunction(() => document.querySelector('#zvukTraka')?.dataset.phase === 'snima' && !dialog.open);
  if (await page.evaluate(() => document.body.classList.contains('ladica13'))) await page.tap('#traka13');
  const strip = async (label) => {
    await settle(page);
    const r = await page.evaluate(() => {
      const b = document.getElementById('zvukTraka').getBoundingClientRect(), all = [...document.querySelectorAll('#zvukTraka, #zvukTraka button')], under = dialog.open ? null : document.querySelector('#app>header').getBoundingClientRect();
      const hidden = all.filter((e) => { const q = e.getBoundingClientRect(), hit = document.elementFromPoint(q.left + (e.id ? 4 : q.width / 2), q.top + q.height / 2); return !e.contains(hit); });
      return { top: b.top, bottom: b.bottom, hidden: hidden.map((e) => e.id || e.textContent), header: under && under.top };
    });
    if (r.top < -1 || r.bottom > height || r.hidden.length) problems.push(`${label}: traka snimanja nije vidljiva ${JSON.stringify(r)}`);
    if (r.header !== null && r.header < r.bottom - 1) problems.push(`${label}: traka snimanja prekriva zaglavlje`);
  };
  for (const [view, parts] of Object.entries(VIEWS)) {
    const label = `${size} snimanje ${view}`;
    await page.evaluate((v) => changeView(v), view);
    await buttons(page, label, '#app', min); await strip(label);
    for (const part of parts) await work(page, label, `snimanje ${view}`, part, 0.6);
    await page.screenshot({ path: join(out, `trake-snimanje-${size}-${view}.png`) });
    await page.tap('#traka13');
    await buttons(page, label + ' ladica', `:is(#player,#statusLine,#sketchBar,#view,header,#zvukTraka${view === 'both' ? ',#writingFoot' : ''})`, min); await strip(label + ' ladica');
    if (view === 'ink') await page.screenshot({ path: join(out, `trake-snimanje-${size}-ladica.png`) });
    await page.tap('#traka13');
  }
  await page.evaluate(() => { changeView('ink'); return startPro10('tech'); });
  await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas'));
  await buttons(page, `${size} snimanje uređivač`, '#dialog', min); await strip(`${size} snimanje uređivač`);
  await work(page, `${size} snimanje uređivač`, 'snimanje uređivač', '.proView10', 0.5);
  await page.screenshot({ path: join(out, `trake-snimanje-${size}-uredivac.png`) });
  for (const [name, show] of [['Platno', () => boardOpen()], ['početna', () => home11()]]) {
    await page.evaluate(show); await page.waitForTimeout(300); await strip(`${size} snimanje ${name}`);
    const cut = await page.evaluate(() => { const b = dialog.querySelector('#contents').getBoundingClientRect(); return b.bottom - dialog.getBoundingClientRect().bottom; });
    if (cut > 1) problems.push(`${size} snimanje ${name}: dno prozora odrezano za ${Math.round(cut)} px`);
    await page.screenshot({ path: join(out, `trake-snimanje-${size}-${name === 'Platno' ? 'platno' : 'pocetna'}.png`) });
  }
  await page.evaluate(() => close());
  await page.locator('#zvukTraka').getByRole('button', { name: 'Zaustavi' }).tap();
  await page.waitForFunction(() => !document.getElementById('zvukTraka'));
  // Slušanje: player zamjenjuje traku reprodukcije u jednom retku. Snimka bez zvuka daje i najdužu poruku pogreške.
  await page.evaluate(() => { changeView('ink'); const at = Date.now() - 60000; doc.strokes.forEach((s, i) => { s.at = at + 1000 * (i + 1); }); Zvuk13.listen({ id: 'nema', note: doc.id, at, parts: [{ n: 0, start: at, sure: at + 60000, end: at + 60000, bytes: 1, count: 1, mime: 'audio/webm' }] }); });
  await page.tap('.zvukPlay'); await page.waitForFunction(() => !!document.querySelector('#zvukPlayer small').textContent);
  await buttons(page, `${size} slušanje`, '#app', min); await work(page, `${size} slušanje`, 'slušanje', '#drawing', 0.6);
  await page.screenshot({ path: join(out, `trake-slusanje-${size}.png`) });
  await page.tap('#traka13'); await buttons(page, `${size} slušanje ladica`, ':is(#zvukPlayer,#statusLine,#sketchBar,header)', min); await page.tap('#traka13');
  await page.evaluate(() => Zvuk13.stopListening());
  // Popis studija: na otvorenom prozoru mora se vidjeti barem dio kartica.
  await page.evaluate(() => studios()); await page.waitForSelector('#dialog[open] .studioCard'); await settle(page);
  const card = await page.evaluate(() => { const r = document.querySelector('.studioCard').getBoundingClientRect(); return Math.round(Math.min(r.bottom, dialog.getBoundingClientRect().bottom) - r.top); });
  if (card < 60) problems.push(`${size} popis studija: vidi se samo ${card} px prve kartice`);
  await buttons(page, `${size} popis studija`, '#dialog', min);
  await page.evaluate(() => { close(); useDoc(newDoc(false), 'ink'); options.light = true; applyTools(); });
  await settle(page);
  // Dodir papira uz otvoren redak boja samo ga zatvara; sljedeći crta.
  const paper = await page.locator('#surface').boundingBox(), dot = () => page.touchscreen.tap(paper.x + paper.width * 0.7, paper.y + paper.height / 2), count = () => page.evaluate(() => doc.strokes.length);
  await page.tap('#colors .swatch[aria-pressed=true]'); await dot();
  if (await page.evaluate(() => document.querySelector('#colors').classList.contains('open')) || await count()) problems.push(`${size}: dodir papira uz otvorene boje (potezi ${await count()})`);
  await dot(); await page.waitForTimeout(100);
  if (await count() !== 1) problems.push(`${size}: dodir papira nakon zatvaranja boja ne crta`);
  // Natpisi i ikone moraju se vidjeti na svijetlom i tamnom papiru, u svakom prikazu, sa zatvorenom i otvorenom ladicom.
  for (const light of [true, false]) for (const view of Object.keys(VIEWS)) {
    await page.evaluate(([l, v]) => { options.light = l; changeView(v); applyTools(); }, [light, view]);
    for (const drawer of ['', ' s ladicom']) {
      if (drawer) await page.tap('#traka13');
      await settle(page);
      problems.push(...(await page.evaluate(contrast, '#app')).map((x) => `${size} ${view}${drawer}, ${light ? 'svijetli' : 'tamni'} papir: ${x}`));
    }
    await page.tap('#traka13');
  }
  // Bogati tekst (P-088): u tablici je i gumb za tablicu, a ploče stupca moraju stati na zaslon u oba prikaza i na oba papira.
  await page.evaluate(() => {
    const d = newDoc(false); d.body = '<table><tbody><tr><th>Uzorak</th><th>pH</th></tr><tr><td>kiša</td><td>5,6</td></tr></tbody></table>' + ['definition', 'exam', 'example', 'note', 'question'].map((b) => `<div data-box="${b}"><p>Tekst <span data-ink="red">crveno</span> <mark data-mark="yellow">žuto</mark></p></div>`).join('');
    d.edits = [Draft.delta('', d.body, Date.now())]; useDoc(d, 'text');
  });
  for (const light of [true, false]) for (const view of ['text', 'both']) {
    await page.evaluate(([l, v]) => { options.light = l; changeView(v); applyTools(); const r = document.createRange(); r.setStart(editor.querySelector('td').firstChild, 1); editor.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }, [light, view]);
    await page.waitForFunction(() => !document.getElementById('tableMenu').hidden); await settle(page);
    const label = `${size} ${view} bogati tekst, ${light ? 'svijetli' : 'tamni'} papir`;
    await buttons(page, label, '#format', min); await work(page, label, view, '#scrollText', 0.75);
    for (const [key, panel, n] of [['colorMenu', 'colors14', 12], ['insertMenu', 'insert14', 1], ['tableMenu', 'table14', 8]]) {
      await page.tap('#' + key); await settle(page);
      const at = await page.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(), f = document.getElementById('format').getBoundingClientRect(); return r.width > 0 && r.left >= f.right - 1 && r.right <= innerWidth + 1 && r.top >= f.top - 1 && r.bottom <= innerHeight + 1; }, panel);
      if (!at) problems.push(`${label}: ploča ${panel} ne stane na zaslon`);
      if ((await buttons(page, `${label} ${panel}`, '#' + panel, min)).length !== n) problems.push(`${label}: ploča ${panel} nema svih ${n} naredbi`);
      problems.push(...(await page.evaluate(contrast, '#' + panel)).map((x) => `${label} ${panel}: ${x}`));
      await page.tap('#' + key);
    }
    problems.push(...(await page.evaluate(contrast, '#app')).map((x) => `${label}: ${x}`), ...(await page.evaluate(KONTRAST)).map((x) => `${label}: kontrast ${x}`));
    const wide = await page.evaluate(() => { const b = document.getElementById('scrollText'); return b.scrollWidth - b.clientWidth; });
    if (wide > 1) problems.push(`${label}: tekst je širi od lista za ${wide} px`);
  }
  await page.evaluate(() => { options.light = false; applyTools(); });
  // Prikaz bez ometanja: cijeli zaslon bez Fullscreen API-ja (iPhone ga nema), s vidljivim izlazom.
  await page.tap('#focus'); await work(page, `${size} bez ometanja`, 'bez ometanja', '#surface', 0.9);
  await page.tap('#focus');
  if (await page.evaluate(() => document.body.classList.contains('focus'))) problems.push(`${size}: iz prikaza bez ometanja nema izlaza`);
  // Obavijest skraćuje rad umjesto da ga prekrije, a zatvara se jednim dodirom.
  await page.evaluate(() => { localStorage.setItem(session + '.start13', String(Date.now() - 9 * 864e5)); Bilj13.remind(); });
  if (!await page.locator('#podsjetnik13').count()) problems.push(`${size}: podsjetnik se nije prikazao`);
  else {
    await buttons(page, `${size} obavijest`, '#app', min); await buttons(page, `${size} obavijest`, '#podsjetnik13', min);
    await work(page, `${size} obavijest`, 'obavijest', '#drawing', 0.6);
    await page.tap('#podsjetnik13 button:last-child');
    if (await page.locator('#podsjetnik13').count()) problems.push(`${size}: obavijest se ne zatvara`);
  }
  await ctx.close();
}

// Okretanje uređaja: isto mjesto i povećanje crteža, ista povijest, isti otvoreni dijalog.
{
  const { ctx, page } = await phone(390, 844), turn = async (w, h) => { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); await settle(page); };
  await openStudio(page, 'tech');
  const box = await page.locator('#surface').boundingBox();
  await page.evaluate(() => setInstrument('free'));
  await page.mouse.move(box.x + 60, box.y + 60); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 90, { steps: 5 }); await page.mouse.up();
  const strokes = await page.evaluate(() => { sheetView.k = 2; sheetView.x = 40; sheetView.y = -30; resize(); return doc.strokes.length; });
  // Točka papira u sredini platna i povećanje.
  const place = () => page.evaluate(() => { const r = surface.getBoundingClientRect(), k = viewScale(); return { k: sheetView.k, x: (r.width / 2 - originX()) / k, y: (r.height / 2 - originY()) / k, n: doc.strokes.length, undo: !undo.disabled }; });
  const before = await place();
  for (const [w, h] of [[844, 390], [844, 300], [390, 844]]) {
    await turn(w, h);
    const now = await place();
    if (now.k !== before.k || Math.abs(now.x - before.x) > 1 || Math.abs(now.y - before.y) > 1) problems.push(`okretanje ${w}x${h}: mjesto na crtežu ${JSON.stringify(now)}, prije ${JSON.stringify(before)}`);
    if (now.n !== strokes || !now.undo) problems.push(`okretanje ${w}x${h}: izgubljena povijest`);
  }
  await turn(844, 390); await page.tap('#undo');
  if (await page.evaluate(() => doc.strokes.length) !== strokes - 1) problems.push('okretanje: Poništi ne uklanja zadnji potez');
  await turn(390, 844);
  await page.evaluate(() => startPro10('tech')); await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas'));
  await page.evaluate(() => { window.held = document.querySelector('.proView10 canvas'); });
  await turn(844, 390); await work(page, 'okretanje uređivač', 'uređivač', '.proView10', 0.7);
  if (!await page.evaluate(() => dialog.open && dialog.dataset.page === 'pro10' && window.held.isConnected)) problems.push('okretanje: uređivač se zatvorio ili ponovno otvorio');
  await ctx.close();
}

// Stranica PDF-a (P-081) je zaseban sloj ispod platna: na boku se otvara po širini, jedan je dodir čini cijelom, piše se po njoj i prati platno pri okretanju.
if (chromium) for (const [width, height] of LANDSCAPE) {
  const { ctx, page } = await phone(width, height), size = `${width}x${height} PDF`, min = height > 370 ? 44 : 40;
  await page.evaluate(() => { if (dialog.open) close(); fileMenu(); });
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /PDF predavanja/ }).click()]);
  await picker.setFiles({ name: 'Predavanje.pdf', mimeType: 'application/pdf', buffer: napraviPdf({ stranica: 3 }) });
  const go = page.locator('#dialog').getByRole('button', { name: /^Uvezi \d+ stranic/ });
  await go.waitFor(); await buttons(page, `${size} uvoz`, '#dialog', min); await go.click();
  await page.waitForFunction(() => !dialog.open && Stranice.ima(doc) && document.querySelector('#stranica img')?.naturalWidth > 0, null, { timeout: 60000 });
  // Slika stranice mora ležati točno ondje gdje je platno crta.
  const sheet = async (label, whole) => {
    await settle(page);
    const r = await page.evaluate(() => {
      const a = document.querySelector('#stranica div').getBoundingClientRect(), c = surface.getBoundingClientRect(), m = doc.strokes[0].media, k = viewScale();
      return { off: Math.max(Math.abs(a.left - (c.left + originX() - m.w * k / 2)), Math.abs(a.top - (c.top + originY() - m.h * k / 2)), Math.abs(a.height - m.h * k)), whole: a.top >= c.top - 1 && a.bottom <= c.bottom + 1 && a.left >= c.left - 1 && a.right <= c.right + 1, wide: Math.abs(a.width - Math.min(c.width - 12, 860)) < 1.5 && Math.abs(a.top - c.top - 6) < 1.5 };
    });
    if (r.off > 1) problems.push(`${label}: slika stranice odmaknuta je od platna ${Math.round(r.off)} px`);
    if (whole === false && !r.wide) problems.push(`${label}: stranica nije po širini od vrha`);
    if (whole && !r.whole) problems.push(`${label}: stranica nije cijela na platnu`);
  };
  for (const view of ['ink', 'both']) {
    await page.evaluate((v) => changeView(v), view);
    await buttons(page, `${size} ${view}`, '#app', min); await work(page, `${size} ${view}`, `PDF ${view}`, '#drawing', 0.75); await sheet(`${size} ${view}`, false);
    await page.locator('.listanje').getByRole('button', { name: 'Cijela stranica' }).tap(); await sheet(`${size} ${view} cijela`, true);
    await page.locator('.listanje').getByRole('button', { name: 'Po širini' }).tap(); await sheet(`${size} ${view} natrag`, false);
  }
  await page.evaluate(() => changeView('ink')); await settle(page);
  const box = await page.locator('#surface').boundingBox(), n = await page.evaluate(() => doc.strokes.length);
  await page.mouse.move(box.x + box.width / 2 - 20, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 10, { steps: 5 }); await page.mouse.up();
  if (await page.evaluate(() => doc.strokes.length) !== n + 1) problems.push(`${size}: potez po stranici nije zapisan`);
  await page.tap('#traka13'); await sheet(`${size} ladica`); await page.tap('#traka13');
  await page.setViewportSize({ width: height, height: width }); await page.waitForTimeout(150); await sheet(`${size} uspravno`);
  await ctx.close();
}

// Tipkovnica: redak s kursorom ostaje vidljiv. iPhone javlja manji visualViewport, Android smanji cijeli raspored.
for (const system of ['iPhone', 'Android']) {
  const { ctx, page } = await phone(844, 330, system === 'iPhone' ? () => { const v = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: v }); window.__vv = v; } : null);
  await openStudio(page, 'arch');
  await page.evaluate(() => { changeView('text'); for (let i = 0; i < 6; i++) editor.append(Object.assign(document.createElement('p'), { textContent: 'Redak ' + i })); editor.focus(); getSelection().setPosition(editor.lastChild.firstChild, 3); });
  if (system === 'iPhone') await page.evaluate(() => { __vv.height = 130; __vv.dispatchEvent(new Event('resize')); });
  else await page.setViewportSize({ width: 844, height: 130 });
  await page.waitForTimeout(200); await settle(page);
  const r = await page.evaluate(() => { const c = editor.lastChild.getBoundingClientRect(), b = document.getElementById('scrollText').getBoundingClientRect(); return { caret: [c.top, c.bottom], text: [b.top, b.bottom] }; });
  if (r.caret[0] < Math.max(0, r.text[0]) - 1 || r.caret[1] > Math.min(130, r.text[1]) + 1) problems.push(`${system}: kursor nije vidljiv uz tipkovnicu ${JSON.stringify(r)}`);
  if (r.text[1] - r.text[0] < 100) problems.push(`${system}: uz tipkovnicu tekstu ostaje ${Math.round(r.text[1] - r.text[0])} px`);
  await ctx.close();
}

// Okomita traka: prstom do dna i natrag, uz oznaku ima li još alata.
async function reachDown(page, label, id) {
  const state = () => page.evaluate((id) => {
    const t = document.getElementById(id), a = t.getBoundingClientRect(), all = [...t.querySelectorAll('button')], inside = (b) => { const r = b.getBoundingClientRect(); return r.top >= a.top - 1 && r.bottom <= a.bottom + 1; };
    return { tall: t.scrollHeight > t.clientHeight + 1, first: inside(all[0]), last: inside(all.at(-1)), more: t.dataset.more || '', x: a.left + a.width / 2, top: a.top, bottom: a.bottom };
  }, id);
  await page.evaluate((id) => { document.getElementById(id).scrollTop = 0; }, id); await settle(page);
  let r = await state();
  if (!r.tall) { if (!r.first || !r.last || r.more) problems.push(`${label}: traka se ne pomiče, a nije cijela vidljiva`); return; }
  if (r.more !== 'end') problems.push(`${label}: na vrhu trake nema oznake da ima još alata`);
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (from, to) => {
    const at = (y) => [{ x: r.x, y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + (to - from) * i / 8) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150); r = await state();
  };
  for (let i = 0; i < 4 && !r.last; i++) await swipe(r.bottom - 15, r.top + 15);
  if (!r.last || r.more !== 'start') problems.push(`${label}: prstom se ne dolazi do dna trake (oznaka "${r.more}")`);
  for (let i = 0; i < 4 && !r.first; i++) await swipe(r.top + 15, r.bottom - 15);
  if (!r.first || r.more !== 'end') problems.push(`${label}: prstom se ne dolazi do vrha trake (oznaka "${r.more}")`);
  await cdp.detach();
}

for (const [size, v] of Object.entries(shares)) console.log(size, Object.entries(v).map(([k, n]) => `${k} ${Math.round(n * 100)} %`).join(', '));
closing = true;
await browser.close();
for (const p of problems) console.error('FAIL', p);
console.log(`${views} prikaza, problema: ${problems.length}`);
process.exit(problems.length ? 1 : 0);
