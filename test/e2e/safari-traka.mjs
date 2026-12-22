#!/usr/bin/env node
// Safarijeva traka na iPhoneu položenom vodoravno: dokument se pomiče samo ondje, a aplikacija stoji na mjestu.
// Nijedan Playwrightov preglednik nema traku koja se skriva. Ovdje se ona oponaša: visina prozora mijenja se 330 <-> 390
// uz pomaknut dokument, a visina trake (#mjera14) zadaje se stilom. Da se traka stvarno skrije, potvrđuje se na uređaju
// (docs/PROVJERA-UREDAJI.md). Povlačenje prstom izvodi samo Chromium.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/safari-traka.mjs (ili PREGLEDNIK=webkit)
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, PREGLEDNIK } from './preglednik.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const OTHERS = {
  Android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  iPad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  'Chrome na iPhoneu': IPHONE.replace('Version/18.5', 'CriOS/140.0.0.0'),
};
const browser = await launch(), problems = [];
const ok = (value, text) => { if (!value) problems.push(text); };
async function open(width, height, userAgent = IPHONE, init = () => {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, userAgent, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push('pogreška stranice: ' + e.message));
  await page.goto(file); await page.waitForFunction(() => typeof newDoc === 'function' && dialog.open);
  await page.evaluate(() => { close(); useDoc(newDoc(false), 'ink'); });
  await page.waitForTimeout(200);
  return page;
}
const state = (page) => page.evaluate(() => {
  const a = document.getElementById('app').getBoundingClientRect(), s = document.scrollingElement;
  return { on: document.documentElement.classList.contains('pomak14'), top: a.top, height: a.height, y: s.scrollTop, room: s.scrollHeight - s.clientHeight, inner: innerHeight, hint: !document.getElementById('uputa14')?.hidden && !!document.getElementById('uputa14') };
});
// Promjena veličine je obrađena tek nakon iscrtavanja, a WebKit na opterećenom računalu iscrta tek svakih pola sekunde.
const frames = (page) => page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); });
// Traka: visina prozora i stil elementa koji je mjeri.
const bar = async (page, px, width = 844) => {
  await page.evaluate((px) => { (document.getElementById('test14') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'test14' }))).textContent = `#mjera14{height:${px}px!important}`; }, px);
  await page.setViewportSize({ width, height: 390 - px }); await page.waitForTimeout(200); await frames(page);
};
const pen = (page, type, x, y, { on = '#surface', id = 7, kind = 'pen' } = {}) => page.evaluate(([type, x, y, on, id, kind]) => document.querySelector(on).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: kind, isPrimary: id === 7, bubbles: true, cancelable: true, clientX: x, clientY: y, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })), [type, x, y, on, id, kind]);
// Rub tinte na zaslonu, izmjeren na samom platnu.
const ink = (page) => page.evaluate(() => {
  const c = document.getElementById('surface'), r = c.getBoundingClientRect(), k = c.width / r.width, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 120) { const n = (i - 3) / 4, x = n % c.width, y = Math.floor(n / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return [r.left + x0 / k, r.top + y0 / k, r.left + x1 / k, r.top + y1 / k];
});
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 4);
const newNote = (page) => page.evaluate(() => useDoc(newDoc(false), 'ink'));

{
  const page = await open(844, 330);
  await page.evaluate(() => { surface.setPointerCapture = () => {}; });
  let s = await state(page);
  ok(s.on && s.room > 300 && s.top === 0 && s.height === 330, 'vodoravno: dokument se ne može pomaknuti ' + JSON.stringify(s));
  ok(!s.hint, 'uputa se vidi i bez trake');
  // Uputa: u traci ispod rada, s gumbom od barem 40 px (toliko su svi gumbi do visine 370 px); nestaje čim traka nestane i više se ne vraća.
  await bar(page, 60); s = await state(page);
  ok(s.hint, 'uputa se ne prikazuje dok je traka vidljiva');
  const place = await page.evaluate(() => ({ hint: document.getElementById('uputa14').getBoundingClientRect().top, work: document.getElementById('workspace').getBoundingClientRect().bottom, button: document.querySelector('#uputa14 button').offsetHeight, text: document.querySelector('#uputa14 span').scrollWidth <= innerWidth }));
  ok(place.hint >= place.work - 1 && place.button >= 40 && place.text, 'uputa prekriva rad: ' + JSON.stringify(place));
  if (process.env.SLIKE) await page.screenshot({ path: join(process.env.SLIKE, `traka-${PREGLEDNIK}-uputa.png`) });
  await page.evaluate(() => scrollTo(0, 90)); await bar(page, 0); s = await state(page);
  ok(!s.hint && s.y === 90 && s.top === 0 && s.height === 390, 'nakon skrivanja trake: ' + JSON.stringify(s));
  if (process.env.SLIKE) await page.screenshot({ path: join(process.env.SLIKE, `traka-${PREGLEDNIK}-cijeli.png`) });
  await bar(page, 60); ok(!(await state(page)).hint, 'uputa se vratila');
  // Točnost crtanja uz pomaknut dokument, pri obje visine i uz povećan papir.
  for (const [px, zoom] of [[60, 1], [0, 1], [0, 2]]) {
    await bar(page, px); await newNote(page);
    await pen(page, 'pointerdown', 300, 120); await pen(page, 'pointermove', 420, 180); await pen(page, 'pointermove', 540, 240); await pen(page, 'pointerup', 540, 240);
    await page.waitForTimeout(150);
    if (zoom === 1) { const at = await ink(page); ok(near(at, [300, 120, 540, 240]), `crtež nije pod olovkom pri visini ${390 - px}: ${at.map(Math.round)}`); }
  }
  // Traka se pojavi, pa nestane usred poteza: jedan potez, bez skoka, a visina se uskladi tek kad se olovka digne.
  for (const [from, to] of [[0, 60], [60, 0]]) {
    await bar(page, from); await newNote(page);
    await pen(page, 'pointerdown', 300, 100); await pen(page, 'pointermove', 400, 150);
    await bar(page, to);
    ok((await state(page)).height === 390 - from, 'visina se promijenila usred poteza');
    await pen(page, 'pointermove', 500, 200); await pen(page, 'pointermove', 560, 230); await pen(page, 'pointerup', 560, 230);
    // Papir se nakon poteza ponovno centrira, pa se mjeri veličina: skok ili prekid usred poteza bi je promijenio.
    await page.waitForTimeout(200); const at = await ink(page), strokes = await page.evaluate(() => doc.strokes.length);
    ok(strokes === 1 && near([at[2] - at[0], at[3] - at[1]], [260, 130]), `potez prekinut promjenom ${390 - from} -> ${390 - to}: ${strokes} poteza, ${at.map(Math.round)}`);
    ok((await state(page)).height === 390 - to, 'visina se nakon poteza nije uskladila');
  }
  // Dijalozi: otvaraju se cijeli na zaslonu, pomak dokumenta ostaje, a Natrag kroz povijest ga ne vraća.
  await bar(page, 0); await page.evaluate(() => scrollTo(0, 90));
  for (const go of ['home11', 'studios', 'boardOpen']) {
    await page.evaluate((go) => window[go](), go); await page.waitForTimeout(500);
    const d = await page.evaluate(() => { const r = dialog.getBoundingClientRect(); return { open: dialog.open, top: r.top, bottom: r.bottom, inner: innerHeight, y: scrollY }; });
    ok(d.open && d.top >= 0 && d.bottom <= d.inner + 1 && d.y === 90, `${go}: ${JSON.stringify(d)}`);
    await page.evaluate(() => close()); await page.waitForTimeout(200);
    ok((await state(page)).y === 90, `${go}: zatvaranje je pomaknulo dokument`);
  }
  // Okretanje uspravno vraća običan raspored, a natrag vodoravno opet uključuje pomak.
  await page.setViewportSize({ width: 390, height: 700 }); await page.waitForTimeout(300); s = await state(page);
  ok(!s.on && s.y === 0 && s.room === 0 && s.height === 700, 'uspravno: ' + JSON.stringify(s));
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300); s = await state(page);
  ok(s.on && s.top === 0 && s.height === 390, 'natrag vodoravno: ' + JSON.stringify(s));
  await page.context().close();
}
{
  // Povlačenje prstom: zaglavlje i stupci alata pomiču dokument, papir crta, a tekst ostaje na mjestu.
  if (PREGLEDNIK === 'chromium') {
    const page = await open(844, 330);
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x, y, by = -120) => { await page.evaluate(() => scrollTo(0, 100)); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + by * i / 12 }] }); await page.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(150); return (await state(page)).y; };
    await bar(page, 60); await newNote(page);
    const at = (q) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q);
    ok(await swipe(...await at('#app header'), -120) > 150, 'povlačenje po zaglavlju ne pomiče dokument');
    ok(await swipe(...await at('#toptools')) > 150, 'povlačenje po lijevom stupcu ne pomiče dokument');
    ok(await swipe(...await at('#surface')) === 100 && await page.evaluate(() => doc.strokes.length) === 1, 'povlačenje po papiru pomiče dokument ili ne crta');
    await page.evaluate(() => changeView('text')); await page.waitForTimeout(200);
    for (const by of [-120, 120]) ok(await swipe(...await at('#scrollText'), by) === 100, 'povlačenje po praznom tekstu pomiče dokument ' + by);
    await page.evaluate(() => { for (let i = 0; i < 40; i++) editor.append(Object.assign(document.createElement('p'), { textContent: 'Redak ' + i })); });
    ok(await swipe(...await at('#scrollText')) === 100 && await page.evaluate(() => scrollText.scrollTop) > 50, 'dugačak tekst se ne pomiče sam');
    await page.context().close();
  }
}
// Prvi put, dok se uputa još prikazuje: traka i uputa nestaju ili se pojave usred poteza olovkom ili gumicom, a uz to se
// digne drugi prst. Potez mora zadržati sve točke na istom pravcu; tek kad završi, mijenjaju se uputa i visina.
const line = [[300, 100], [400, 150], [500, 200], [560, 230]];
async function across(page, from, to, options = {}) {
  await bar(page, from);
  const size = () => page.evaluate((q) => { const c = document.querySelector(q); return [c.clientWidth, c.clientHeight].join('x'); }, options.on || '#surface');
  const before = await size(), hint = (await state(page)).hint;
  await pen(page, 'pointerdown', ...line[0], options); await pen(page, 'pointermove', ...line[1], options);
  await bar(page, to);
  await pen(page, 'pointerdown', 700, 120, { ...options, id: 8, kind: 'touch' }); await pen(page, 'pointerup', 700, 120, { ...options, id: 8, kind: 'touch' });
  await page.waitForTimeout(80);
  const during = await size(), kept = (await state(page)).hint === hint;
  for (const p of line.slice(2)) await pen(page, 'pointermove', ...p, options);
  await pen(page, options.end || 'pointerup', ...line[3], options); await page.waitForTimeout(200);
  const free = await page.evaluate(() => document.body.style.length === 0 || !document.body.style.getPropertyValue('--visina14'));
  return { same: before === during && kept, free, sizes: `${before} -> ${during}, uputa ${kept ? 'ista' : 'promijenjena'}` };
}
const straight = (p) => p.length >= 4 && p.every((q) => Math.abs((q[1] - p[0][1]) - (q[0] - p[0][0]) / 2) < 0.02 * Math.abs(p.at(-1)[0] - p[0][0])) && p.at(-1)[0] - p[0][0] > 0;
for (const tool of ['pen', 'eraser']) for (const [from, to] of [[60, 0], [0, 60]]) {
  const page = await open(844, 330), label = `${tool}, prvi put ${390 - from} -> ${390 - to}`;
  await page.evaluate((tool) => { surface.setPointerCapture = () => {}; document.getElementById(tool).click(); }, tool);
  const r = await across(page, from, to), strokes = await page.evaluate(() => doc.strokes.map((s) => ({ tool: s.tool, p: s.p.map((q) => [q[0], q[1]]) })));
  ok(r.same, `${label}: platno se promijenilo usred poteza (${r.sizes})`); ok(r.free, `${label}: visina je ostala zaključana`);
  ok(strokes.length === 1 && strokes[0].tool === tool && straight(strokes[0].p), `${label}: ${JSON.stringify(strokes)}`);
  const s = await state(page); ok(s.height === 390 - to && s.hint === (to === 60), `${label}: nakon poteza ${JSON.stringify(s)}`);
  // Potez bez događaja pointerup (izgubljen pokazivač) također otpušta visinu.
  if (tool === 'pen') { const lost = await across(page, to, from, { end: 'lostpointercapture' }); ok(lost.free, `${label}: izgubljen pokazivač ostavlja visinu zaključanom`); }
  await page.context().close();
}
// Platno i uređivač studija: ista promjena usred crtanja ne mijenja njihovu površinu.
for (const [from, to] of [[60, 0], [0, 60]]) {
  const page = await open(844, 330), on = '.boardStage>canvas', label = `Platno ${390 - from} -> ${390 - to}`;
  await page.evaluate(() => boardOpen()); await page.waitForSelector(on); await page.waitForTimeout(400);
  await page.evaluate((on) => { document.querySelector(on).setPointerCapture = () => {}; [...document.querySelectorAll('#dialog button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === 'Olovka').click(); }, on);
  const r = await across(page, from, to, { on }), drawn = await page.evaluate(() => (doc.board || []).map((q) => q.item?.points || q.item?.p || q));
  ok(r.same && r.free, `${label}: površina ${r.sizes}, otpuštena ${r.free}`);
  const p = JSON.stringify(drawn); ok(drawn.length === 1 && straight(drawn[0]), `${label}: ${p.slice(0, 300)}`);
  await page.evaluate(() => { close(); startPro10('arch'); }); await page.waitForSelector('.proView10 canvas'); await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelector('.proView10 canvas').setPointerCapture = () => {}; });
  const studio = await across(page, from, to, { on: '.proView10 canvas' });
  ok(studio.same && studio.free, `studio ${390 - from} -> ${390 - to}: površina ${studio.sizes}, otpuštena ${studio.free}`);
  await page.context().close();
}
// Uputa uz druge obavijesti: obavijesti o stanju stoje zajedno, ostale jedna po jedna, uputa zadnja; ništa se ne preklapa.
{
  const page = await open(844, 330); await bar(page, 60);
  const add = (id) => page.evaluate((id) => { document.getElementById(id)?.remove(); document.body.append(Object.assign(document.createElement('div'), { id, className: 'traka13', textContent: 'Obavijest' })); }, id);
  const drop = (id) => page.evaluate((id) => document.getElementById(id).remove(), id);
  const rowsAre = async (want, step) => {
    await page.waitForTimeout(100);
    const rows = await page.evaluate(() => [...document.querySelectorAll('body>.traka13:not([hidden])')].filter((e) => e.offsetHeight).map((e) => ({ id: e.id, top: Math.round(e.getBoundingClientRect().top), bottom: Math.round(e.getBoundingClientRect().bottom) }))), work = await page.evaluate(() => Math.round(document.getElementById('workspace').getBoundingClientRect().bottom));
    rows.sort((a, b) => a.top - b.top);
    ok(rows.map((r) => r.id).join() === want.join() && work <= rows[0]?.top && rows.every((r, i) => r.bottom <= (rows[i + 1]?.top ?? 330)), `uputa uz obavijesti (${step}): ${JSON.stringify(rows)}, rad do ${work}`);
  };
  await rowsAre(['uputa14'], 'sama');
  await add('update13'); await rowsAre(['update13'], 'uz novu verziju');
  await add('podsjetnik13'); await rowsAre(['podsjetnik13'], 'uz dvije');
  await add('nespremljeno13'); await rowsAre(['nespremljeno13'], 'uz nespremljeno');
  await add('kartica13'); await rowsAre(['kartica13', 'nespremljeno13'], 'dva retka');
  await drop('kartica13'); await drop('nespremljeno13'); await rowsAre(['podsjetnik13'], 'nakon stanja');
  await drop('podsjetnik13'); await rowsAre(['update13'], 'nakon podsjetnika');
  await drop('update13'); await rowsAre(['uputa14'], 'nakon svih');
  await page.context().close();
}
// Tipkovnica uz pomaknut dokument: iPhone smanji samo visualViewport.
{
  const page = await open(844, 390, IPHONE, () => { const v = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, pageTop: 0, scale: 1 }); window.__vv = v; Object.defineProperty(window, 'visualViewport', { value: v }); });
  await page.evaluate(() => { scrollTo(0, 90); changeView('text'); editor.focus(); __vv.height = 170; __vv.dispatchEvent(new Event('resize')); }); await page.waitForTimeout(200);
  let s = await state(page); ok(s.height === 170 && s.top === 0, 'tipkovnica: ' + JSON.stringify(s));
  await page.evaluate(() => { editor.blur(); __vv.height = innerHeight; __vv.dispatchEvent(new Event('resize')); }); await page.waitForTimeout(200);
  s = await state(page); ok(s.height === 390 && s.top === 0, 'nakon tipkovnice: ' + JSON.stringify(s));
  await page.context().close();
}
// Drugdje se ništa ne mijenja: ni klasa, ni pomak, ni dodatni elementi.
const plain = async (name, page) => { const s = await state(page); ok(!s.on && s.room === 0 && !s.hint && await page.evaluate(() => getComputedStyle(document.getElementById('app')).position === 'static' && getComputedStyle(document.body).overflowY === 'hidden'), `${name}: ${JSON.stringify(s)}`); await page.context().close(); };
for (const [name, ua] of Object.entries(OTHERS)) await plain(name, await open(844, 390, ua));
await plain('iPhone uspravno', await open(390, 664));
await plain('instalirana aplikacija', await open(844, 390, IPHONE, () => Object.defineProperty(navigator, 'standalone', { value: true })));
await browser.close();
for (const p of problems) console.error('FAIL', p);
console.log(`Safarijeva traka (${PREGLEDNIK}): problema: ${problems.length}`);
process.exit(problems.length ? 1 : 0);
