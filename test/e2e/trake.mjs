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
import { check, contrast, reachable, settle } from './raspored.mjs';
import { napraviPdf } from '../pomocno/pdf.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2).filter((a) => a !== '--lezece');
const file = pathToFileURL(resolve(args[0] || join(root, 'dist', 'ductura-studio.html'))).href;
const browser = await launch();
const chromium = PREGLEDNIK === 'chromium';
const STUDIOS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'music', 'graphic'];
const SIZES = !chromium || process.argv.includes('--lezece') ? [] : [[320, 700], [360, 740], [390, 844], [768, 1024], [1024, 768]];
const LANDSCAPE = chromium ? [[667, 280], [740, 330], [844, 300], [844, 390], [932, 430]] : [[667, 280], [844, 300], [844, 390]];

const problems = [];
let views = 0;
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
// Udio visine zaslona koji ima rad (platno ili tekst) i je li nešto preko njega.
const workArea = (selector) => {
  const e = document.querySelector(selector), r = e.getBoundingClientRect(), top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom), over = new Set();
  for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
    const y = r.top + r.height * j / 20, hit = y < innerHeight && document.elementFromPoint(r.left + r.width * i / 20, y);
    if (hit && !e.contains(hit) && !(document.body.classList.contains('focus') && hit.closest('#focus'))) over.add('#' + (hit.closest('[id]')?.id || hit.tagName));
  }
  return { share: (bottom - top) / innerHeight, whole: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, over: [...over] };
};
const VIEWS = { ink: ['#drawing'], text: ['#scrollText'], both: ['#drawing', '#scrollText'] };
const SHARED = ['homeKey11', 'library', 'modeText', 'modeInk', 'modeBoth', 'private', 'export', 'new', 'traka13', 'board7', 'studios', 'back', 'play', 'next', 'journeySmall', 'speed', 'loop'];
const SKETCH = ['undo', 'redo', 'pen', 'marker', 'eraser', 'width', 'settings', 'focus', 'paletteBtn13', 'sketchMenu', 'newSheet', 'insertSheet'];
const WRITING = ['blockStyle', 'quote', 'embed', 'undoText', 'redoText', 'findHere', 'transfer'];
const NEEDED = { ink: [...SHARED, ...SKETCH], text: [...SHARED, ...WRITING], both: [...SHARED, ...SKETCH, ...WRITING] };
const shares = {};

async function phone(width, height, init) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${width}x${height} pogreška stranice: ${e.message}`));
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
      // Stupci alata završavaju iznad ladice: do svakog alata i dalje se dođe pomicanjem.
      for (const id of await buttons(page, label + ' stupci uz ladicu', ':is(#toptools,#special,#writingTools)', min)) seen.add(id);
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
    await work(page, `${size} ${key} uređivač`, 'uređivač', '.proView10', 0.7);
    await page.evaluate(() => { dialog.scrollTop = dialog.scrollHeight; close(); });
  }
  // Studio otvoren s početnog zaslona ima i gumb Natrag, koji ne smije prekriti ostale naredbe.
  await page.evaluate(async () => { home11(); await Studiji.open('tech'); });
  await page.waitForFunction(() => !!document.querySelector('#dialog[open][data-page=pro10] canvas')); await settle(page);
  if (!await page.evaluate(() => document.querySelector('#dialog .back13').checkVisibility())) problems.push(`${size} uređivač s početnog zaslona: nema gumba Natrag`);
  await buttons(page, `${size} uređivač s početnog zaslona`, '#dialog', min);
  await page.evaluate(() => close());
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

// Stranica PDF-a (P-081) je zaseban sloj ispod platna: na boku je cijela uz alate, piše se po njoj i prati platno pri okretanju.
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
      return { off: Math.max(Math.abs(a.left - (c.left + originX() - m.w * k / 2)), Math.abs(a.top - (c.top + originY() - m.h * k / 2)), Math.abs(a.height - m.h * k)), whole: a.top >= c.top - 1 && a.bottom <= c.bottom + 1 && a.left >= c.left - 1 && a.right <= c.right + 1 };
    });
    if (r.off > 1) problems.push(`${label}: slika stranice odmaknuta je od platna ${Math.round(r.off)} px`);
    if (whole && !r.whole) problems.push(`${label}: stranica nije cijela na platnu`);
  };
  for (const view of ['ink', 'both']) {
    await page.evaluate((v) => changeView(v), view);
    await buttons(page, `${size} ${view}`, '#app', min); await work(page, `${size} ${view}`, `PDF ${view}`, '#drawing', 0.75); await sheet(`${size} ${view}`, true);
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
// Okretanje dok se piše (Android): tipkovnica je otvorena odmah, bez ranije visine u tom položaju.
{
  const { ctx, page } = await phone(390, 800);
  await openStudio(page, 'arch');
  await page.evaluate(() => { changeView('text'); for (let i = 0; i < 12; i++) editor.append(Object.assign(document.createElement('p'), { textContent: 'Redak ' + i })); editor.focus(); getSelection().setPosition(editor.lastChild.firstChild, 3); });
  for (const [width, height] of [[390, 480], [844, 180]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(200); await settle(page); }
  const r = await page.evaluate(() => { const c = editor.lastChild.getBoundingClientRect(), b = document.getElementById('scrollText').getBoundingClientRect(); return { caret: [c.top, c.bottom], text: [b.top, b.bottom], header: document.querySelector('#app header').checkVisibility() }; });
  if (r.header || r.caret[0] < r.text[0] - 1 || r.caret[1] > r.text[1] + 1) problems.push(`okretanje uz tipkovnicu: ${JSON.stringify(r)}`);
  await page.setViewportSize({ width: 844, height: 340 }); await page.waitForTimeout(200);
  if (!await page.evaluate(() => document.querySelector('#app header').checkVisibility())) problems.push('okretanje uz tipkovnicu: zaglavlje se ne vraća kad se tipkovnica zatvori');
  await ctx.close();
}

// ---- obavijesti ----
// Dvije obavijesti o stanju (rad otvoren drugdje, nespremljeno) stoje zajedno; ostale čekaju i dolaze jedna po jedna.
// Koraci: što se vidi i što se zatim zatvori ili riješi.
const STEPS = [[['kartica13', 'nespremljeno13'], 'kartica13'], [['nespremljeno13'], 'nespremljeno13'], [['podsjetnik13'], 'podsjetnik13'], [['update13'], 'update13']];
const TEXTS = {
  kartica13: ['Ovaj je rad otvoren u drugoj kartici. Ovdje ga možeš samo čitati.', 'Uređuj ovdje'],
  nespremljeno13: ['Nespremljeno na uređaju: 1 rad. Izvezi kopiju prije zatvaranja kartice.', 'Izvezi kopiju'],
  podsjetnik13: ['Rad nije kopiran izvan uređaja već tjedan dana. Šifrirana kopija bilježnice čuva te od gubitka uređaja.', 'Izvezi kopiju', 'Kasnije'],
  update13: ['Dostupna je nova verzija, osvježi.', 'Osvježi', 'Kasnije'],
};
const addNotices = (page, ids = Object.keys(TEXTS)) => page.evaluate((rows) => {
  for (const [id, [text, ...keys]] of rows) {
    // Vlastiti element istog imena: aplikacija svoje trake sama skriva i prikazuje prema stanju, a ovdje se provjerava raspored.
    document.getElementById(id)?.remove();
    const n = Object.assign(document.createElement('div'), { id, className: 'traka13' }); document.body.append(n);
    n.innerHTML = `<span>${text}</span>` + keys.map((k) => `<button type="button">${k}</button>`).join('');
    if (id === 'update13' || id === 'podsjetnik13') for (const b of n.querySelectorAll('button')) b.onclick = () => n.remove();
  }
}, ids.map((id) => [id, TEXTS[id]]));
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('body>.traka13')].filter((e) => e.checkVisibility()).map((e) => e.id));
const height = (page, selector) => page.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().height), selector);
const dismiss = async (page, id) => {
  if (id === 'kartica13' || id === 'nespremljeno13') return page.evaluate((i) => { document.getElementById(i).hidden = true; }, id);
  await page.tap(`#${id} button:last-of-type`, { timeout: 4000 }).catch(() => { problems.push(`${id}: obavijest se ne može zatvoriti dodirom`); return page.evaluate((i) => document.getElementById(i)?.remove(), id); });
};
// Na redu su točno `want`; dvije stoje jedna iznad druge („otvoreno drugdje” gore), a svaki gumb prima dodir.
const stacked = async (page, label, want, min) => {
  await settle(page);
  const now = await shown(page);
  if (now.join() !== want.join()) problems.push(`${label}: vidljive su obavijesti „${now.join(', ')}”, a na redu je ${want.join(', ')}`);
  const boxes = await page.evaluate((ids) => ids.map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((r) => r?.height).map((r) => [Math.round(r.top), Math.round(r.bottom), innerHeight]), want);
  if (boxes.length !== want.length || boxes.some(([top, bottom, h]) => top < 0 || bottom > h) || boxes.length === 2 && boxes[0][1] > boxes[1][0]) problems.push(`${label}: obavijesti se preklapaju ili ne stanu ${JSON.stringify(boxes)}`);
  for (const id of want) if (now.includes(id)) await buttons(page, `${label} ${id}`, `#${id}`, min);
};

// Uspravno: uz obavijest platno i tekst ostaju upotrebljivi, a svaka obavijest dođe na red.
for (const [width, height_] of [[320, 568], [390, 664], [390, 844], [768, 1024]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} obavijesti`;
  await page.evaluate(() => { if (dialog.open) close(); });
  // „Oboje” na 320x568 ni bez obavijesti nema puno mjesta (119 px platna), pa mu je donja granica niža.
  const views_ = [['ink', '#drawing', 200], ['text', '#scrollText', 100], ['both', '#drawing', 80]], before = {};
  for (const [view, part] of views_) { await page.evaluate((v) => changeView(v), view); await settle(page); before[view] = await height(page, part); }
  await addNotices(page);
  for (const [want, gone] of STEPS) {
    await stacked(page, `${size} ${want.join('+')}`, want, 36);
    // Dvije obavijesti o stanju zauzimaju dvostruko: platnu i tekstu tada ostaje barem pola.
    for (const [view, part, least] of views_) {
      await page.evaluate((v) => changeView(v), view); await settle(page);
      const left = await height(page, part), need = Math.min(before[view], least) / (want.length === 2 ? 2 : 1);
      if (left < need) problems.push(`${size} ${want.join('+')}: ${part} u prikazu ${view} ima ${left} px (bez obavijesti ${before[view]} px)`);
      if (want.length === 1) await buttons(page, `${size} ${want[0]} ${view}`, '#app', 40);
    }
    await dismiss(page, gone);
  }
  await settle(page);
  for (const [view, part] of views_) {
    await page.evaluate((v) => changeView(v), view); await settle(page);
    if (await height(page, part) !== before[view]) problems.push(`${size}: nakon obavijesti ${part} nije iste visine`);
  }
  if (!await page.evaluate(() => document.getElementById('player').checkVisibility())) problems.push(`${size}: traka reprodukcije se ne vraća`);
  await ctx.close();
}

// Traka reprodukcije ne skriva se dok se reproducira ili pregledava, ni zbog „otvoreno drugdje”.
for (const [width, height_] of [[320, 568], [390, 664]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} reprodukcija uz obavijest`;
  await page.evaluate(() => { if (dialog.open) close(); useDoc(newDoc(false), 'ink'); });
  const box = await page.locator('#surface').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 30); await page.mouse.down(); await page.waitForTimeout(400); await page.mouse.move(box.x + 120, box.y + 60, { steps: 8 }); await page.waitForTimeout(3000); await page.mouse.up();
  const player = () => page.evaluate(() => document.getElementById('player').checkVisibility());
  const drop = () => page.evaluate(() => document.querySelectorAll('body>.traka13').forEach((e) => e.remove()));
  const want = async (step, visible) => { await settle(page); if (await player() !== visible) problems.push(`${size}: ${step}, traka reprodukcije ${visible ? 'je skrivena' : 'se vidi'}`); };
  await addNotices(page, ['kartica13']); await want('uz „otvoreno drugdje”', true);
  await addNotices(page, ['kartica13', 'podsjetnik13']); await want('uz „otvoreno drugdje” i podsjetnik koji čeka', true);
  await drop();
  for (const id of ['nespremljeno13', 'update13']) {
    await page.tap('#play'); await addNotices(page, [id]); await want(`dok se reproducira (${id})`, true);
    await page.tap('#play'); await want(`uz zaustavljeni pregled (${id})`, true);
    await page.tap('#resume'); await want(`nakon povratka na pisanje (${id})`, false);
    await drop(); await want(`bez obavijesti`, true);
  }
  await ctx.close();
}

// Mobitel na boku: dvije obavijesti o stanju u dva retka, rad iznad njih.
for (const [width, height_] of [[667, 280], [844, 390], [932, 430]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} dvije obavijesti`, min = height_ > 370 ? 44 : 40;
  await page.evaluate(() => { if (dialog.open) close(); });
  await addNotices(page);
  for (const view of Object.keys(VIEWS)) {
    await page.evaluate((v) => changeView(v), view);
    await stacked(page, `${size} ${view}`, ['kartica13', 'nespremljeno13'], min);
    await buttons(page, `${size} ${view}`, '#app', min);
    for (const part of VIEWS[view]) await work(page, `${size} ${view}`, 'dvije obavijesti', part, 0.4);
  }
  await ctx.close();
}

// Uspravno uz tipkovnicu (iPhone i iPad javljaju samo manji visualViewport): obavijest ne smije gurnuti rad pod tipkovnicu.
for (const [width, height_, visible] of [[320, 640, 310], [390, 664, 364], [390, 844, 514], [768, 1024, 664], [1024, 1366, 960]]) {
  const { ctx, page } = await phone(width, height_, () => { const v = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: v }); window.__vv = v; }), size = `${width}x${height_} tipkovnica uz obavijest`;
  await page.evaluate(() => { if (dialog.open) close(); changeView('text'); for (let i = 0; i < 40; i++) editor.append(Object.assign(document.createElement('p'), { textContent: 'Redak ' + i })); });
  await addNotices(page);
  for (const view of ['text', 'both']) {
    await page.evaluate(([v, h]) => { changeView(v); editor.focus(); getSelection().setPosition(editor.lastChild.firstChild, 3); __vv.height = h; __vv.dispatchEvent(new Event('resize')); }, [view, visible]);
    await page.waitForTimeout(200); await settle(page);
    const r = await page.evaluate(() => { const q = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return { app: q(app), caret: q(editor.lastChild), text: q(document.getElementById('scrollText')), foot: q(document.getElementById('writingFoot')) }; });
    if (r.app[1] > visible + 1 || r.foot[1] > visible + 1 || r.caret[1] > Math.min(visible, r.text[1]) + 1 || r.caret[0] < r.text[0] - 1) problems.push(`${size} ${view}: vidljivo je ${visible} px, a ${JSON.stringify(r)}`);
    await page.evaluate((h) => { editor.blur(); __vv.height = h; __vv.dispatchEvent(new Event('resize')); }, height_);
    await page.waitForTimeout(100);
  }
  await ctx.close();
}

// Dodirni zaslon na boku širi od 1050 px: otvorena ladica ne smije prekriti obavijest, ni obavijest ladicu.
for (const [width, height_] of [[1100, 480], [1366, 500]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} ladica uz obavijest`;
  await page.evaluate(() => { if (dialog.open) close(); });
  await addNotices(page);
  for (const [want, gone] of STEPS) {
    const id = want.join('+');
    await stacked(page, `${size} ${id}`, want, 36);
    for (const view of ['ink', 'both']) {
      await page.evaluate((v) => changeView(v), view);
      await page.tap('#traka13'); await settle(page);
      const covered = await page.evaluate((ids) => [...ids.map((i) => `#${i}`), '#player', '#statusLine', '#sketchBar'].flatMap((scope) => [...document.querySelectorAll(scope + ' button')].filter((b) => b.checkVisibility()).map((b) => {
        const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return b.contains(e) ? '' : `${scope} „${b.getAttribute('aria-label') || b.textContent}” prekriva #${e?.closest('[id]')?.id}`;
      }).filter(Boolean)), want);
      for (const c of covered) problems.push(`${size} ${id} ${view}: ${c}`);
      await page.tap('#traka13');
    }
    await dismiss(page, gone);
  }
  // „Otvoreno drugdje” stoji gore: obavijest koja čeka ne smije podići ladicu.
  await addNotices(page, ['kartica13', 'podsjetnik13']);
  await page.tap('#traka13'); await settle(page);
  const gap = await page.evaluate(() => Math.round(innerHeight - document.getElementById('player').getBoundingClientRect().bottom));
  if (gap) problems.push(`${size}: ladica lebdi ${gap} px iznad ruba uz obavijest koja čeka`);
  await ctx.close();
}

// Platno: traka odabranog objekta skriva se samo kad je otvorena ploča alata stvarno prekriva.
for (const [width, height_, overlapping] of [[320, 640, true], [390, 844, false], [768, 1024, false], [1440, 900, false]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} platno`;
  await page.evaluate(() => { if (dialog.open) close(); return boardOpen(); });
  const key = (name) => page.locator('#dialog').getByRole('button', { name, exact: true });
  await key('Tekst').tap(); await page.locator('.boardPanel textarea').fill('Ravnoteža momenata'); await key('Spremi').tap();
  const state = () => page.evaluate(() => {
    const a = document.querySelector('.boardPanel')?.getBoundingClientRect(), e = document.querySelector('.editBar'), b = e.getBoundingClientRect();
    return { over: !!a && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, seen: e.checkVisibility({ visibilityProperty: true }) };
  });
  await settle(page);
  if (!(await state()).seen) problems.push(`${size}: nema trake odabranog objekta`);
  await key('Izvezi').tap(); await settle(page);
  const open = await state();
  if (open.over !== overlapping || open.seen === open.over) problems.push(`${size}: uz otvorenu ploču preklapanje ${open.over}, traka objekta vidljiva ${open.seen}`);
  await key('Zatvori alat').tap(); await settle(page);
  if (!(await state()).seen) problems.push(`${size}: traka objekta se ne vraća nakon zatvaranja ploče`);
  await ctx.close();
}

// Stranica projekta: Natrag ima svoj redak, pa redak putanje ne ostavlja mjesto pokraj njega.
for (const [width, height_] of [[390, 844], [1280, 800]]) {
  const { ctx, page } = await phone(width, height_), size = `${width}x${height_} stranica projekta`;
  await page.locator('#dialog button', { hasText: 'Pregled projekta' }).first().click();
  await page.waitForSelector('#dialog[data-page=project11] .hPath11'); await settle(page);
  const r = await page.evaluate(() => ({ back: document.querySelector('#dialog .back13').checkVisibility(), pad: getComputedStyle(document.querySelector('.hPath11')).paddingRight }));
  if (!r.back || r.pad !== '49px') problems.push(`${size}: Natrag ${r.back}, desni razmak retka putanje ${r.pad}`);
  await buttons(page, size, '#dialog', 37);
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
await browser.close();
for (const p of problems) console.error('FAIL', p);
console.log(`${views} prikaza, problema: ${problems.length}`);
process.exit(problems.length ? 1 : 0);
