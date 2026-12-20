#!/usr/bin/env node
// Provjera olovke u pregledniku: potez mišem, olovkom (CDP pointerType pen s tlakom),
// odbacivanje dlana, pomicanje prstom nakon olovke, reprodukcija. Snimke u test/e2e/out/.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/olovka.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const cdp = await ctx.newCDPSession(page);
const shot = (n) => page.screenshot({ path: join(out, `olovka_${n}.png`) });
const count = () => page.evaluate('doc.strokes.length');

await page.goto(file + '?primjer=kuca');
await page.waitForTimeout(1200);
await page.getByRole('button', { name: /Tekst i skice/ }).click();
await page.waitForTimeout(800);
if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Skica', exact: true }).first().click().catch(() => {});
await page.waitForTimeout(500);
const box = await page.locator('#surface').boundingBox();
assert.ok(box && box.width > 200, 'površina za crtanje nije vidljiva');
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await shot('1_editor');

// 1. Miš
let n0 = await count();
await page.mouse.move(cx - 200, cy + 120); await page.mouse.down();
for (let i = 1; i <= 20; i++) await page.mouse.move(cx - 200 + i * 8, cy + 120 + Math.sin(i / 3) * 20);
await page.mouse.up();
assert.equal(await count(), n0 + 1, 'potez mišem nije nastao');

// Arhitektonski projekt crta zidove; za rukopis prebaci na slobodnu olovku.
console.log('alat u projektu:', await page.evaluate('doc.studio+" / "+instrument'));
await page.evaluate("setInstrument('free')");

// 1b. Prije prve olovke drugi prst pretvara započeti potez u navigaciju.
const dodir = (type, ...xs) => cdp.send('Input.dispatchTouchEvent', {
  type, touchPoints: xs.map((dx, i) => ({ x: cx + dx, y: cy, id: i + 1 })),
});
n0 = await count();
await dodir('touchStart', -80);
await dodir('touchMove', -50);
await dodir('touchStart', -50, 50);
await dodir('touchMove', -100, 100);
await page.waitForFunction('sheetView.k > 1.8');
await dodir('touchMove', -50, 50);
await dodir('touchEnd');
assert.equal(await count(), n0, 'povećavanje je ostavilo trag');
assert.ok(Math.abs(await page.evaluate('sheetView.k') - 1) < 0.05, 'smanjivanje nije vratilo mjerilo');
await dodir('touchStart', -60);
await dodir('touchMove', 60);
await dodir('touchEnd');
assert.equal(await count(), n0 + 1, 'jedan prst nakon povećavanja mora opet crtati');

// 2. Olovka s rastućim tlakom
const pen = (type, x, y, force, extra = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force, ...extra });
n0 = await count();
await pen('mousePressed', cx - 200, cy - 60, 0.05);
for (let i = 1; i <= 30; i++) await pen('mouseMoved', cx - 200 + i * 12, cy - 60 + Math.sin(i / 4) * 30, Math.min(1, 0.05 + i / 30));
await pen('mouseReleased', cx + 160, cy - 60, 0);
assert.equal(await count(), n0 + 1, 'potez olovkom nije nastao');
console.log(await page.evaluate('JSON.stringify({g:doc.strokes.at(-1).g,tool:doc.strokes.at(-1).tool,brush:doc.strokes.at(-1).brush,studio:doc.studio,n:doc.strokes.at(-1).p.length})'));
const widths = await page.evaluate('doc.strokes.at(-1).p.map(p=>p[3])');
const input = await page.evaluate('doc.strokes.at(-1).input');
console.log('olovka:', input, 'širine', Math.min(...widths), '...', Math.max(...widths));
assert.equal(input, 'pen');
assert.ok(Math.max(...widths) - Math.min(...widths) > 0.6, 'širina se ne mijenja s tlakom');
assert.ok(await page.evaluate('doc.strokes.at(-1).p.every(p=>p.length===4)'), 'zapis točke mora ostati [x,y,ms,širina]');

// 2b. Nagib olovke
n0 = await count();
await pen('mousePressed', cx - 200, cy + 40, 0.5, { tiltX: 60 });
for (let i = 1; i <= 10; i++) await pen('mouseMoved', cx - 200 + i * 15, cy + 40, 0.5, { tiltX: 60 });
await pen('mouseReleased', cx - 50, cy + 40, 0, { tiltX: 60 });
const tilted = await page.evaluate('doc.strokes.at(-1).p.at(-1)[3]');
console.log('nagnuta olovka, širina pri tlaku 0,5:', tilted);
assert.ok(tilted > 0.93, 'nagib ne širi potez');

// 3. Dlan dok olovka piše: dodir ne smije nastati kao potez
n0 = await count();
await pen('mousePressed', cx + 100, cy + 100, 0.4);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 100, y: cy + 150, id: 7 }] });
for (let i = 1; i <= 10; i++) {
  await pen('mouseMoved', cx + 100 + i * 10, cy + 100 + i * 3, 0.4);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 100 + i * 6, y: cy + 150, id: 7 }] });
}
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await pen('mouseReleased', cx + 200, cy + 130, 0);
assert.equal(await count(), n0 + 1, 'dlan je nacrtao potez ili olovka nije');
assert.equal(await page.evaluate('doc.strokes.at(-1).input'), 'pen');
await shot('2_potezi');

// 4. Prst nakon olovke pomiče skicu, ne crta
await page.waitForTimeout(700);
n0 = await count();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 8 }] });
for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + i * 8, y: cy + i * 4, id: 8 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await page.waitForTimeout(100);
const view = await page.evaluate('({...sheetView})');
console.log('pomak prstom:', view);
assert.equal(await count(), n0, 'prst nakon olovke ne smije crtati');
assert.ok(view.x > 40 && view.y > 20, 'prst nije pomaknuo skicu');
// Dva prsta: povećanje
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 50, y: cy, id: 1 }, { x: cx + 50, y: cy, id: 2 }] });
for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 50 - i * 10, y: cy, id: 1 }, { x: cx + 50 + i * 10, y: cy, id: 2 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await page.waitForTimeout(100);
const zoomed = await page.evaluate('sheetView.k');
console.log('povećanje s dva prsta:', zoomed);
assert.ok(zoomed > 1.4, 'dva prsta nisu povećala prikaz');
assert.equal(await count(), n0);
await shot('3_pomak');
// Dvostruki dodir vraća prikaz
for (let k = 0; k < 2; k++) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(80);
}
await page.waitForTimeout(100);
assert.equal(await page.evaluate('sheetView.k'), 1, 'dvostruki dodir nije vratio prikaz');

// 5. Reprodukcija vlastite skice
assert.ok(await page.evaluate('Ink.validate(doc)'), 'zapis nakon crtanja ne prolazi Ink.validate');
await page.locator('#play').click();
await page.waitForTimeout(2500);
await shot('4_reprodukcija');
assert.ok(await page.evaluate('timeline.end>0'));

// 5b. Beskonačno platno: olovka crta, prst nakon olovke ne crta
await page.evaluate('pause()');
await page.evaluate('boardOpen()');
await page.waitForTimeout(800);
await page.locator('.boardTop button', { hasText: 'Olovka' }).click();
const bb = await page.locator('.boardStage>canvas').boundingBox();
const bx = bb.x + bb.width / 2, by = bb.y + bb.height / 2;
const items = () => page.evaluate('(doc.board||[]).length');
let b0 = await items();
await pen('mousePressed', bx - 100, by, 0.1);
for (let i = 1; i <= 20; i++) await pen('mouseMoved', bx - 100 + i * 10, by + Math.sin(i / 3) * 25, Math.min(1, 0.1 + i / 20));
await pen('mouseReleased', bx + 100, by, 0);
await page.waitForTimeout(150);
assert.equal(await items(), b0 + 1, 'olovka na platnu nije dodala crtu');
const line = await page.evaluate('doc.board.at(-1).item.points.map(p=>p[2])');
assert.ok(Math.max(...line) - Math.min(...line) > 0.4, 'tlak na platnu ne mijenja širinu');
await page.locator('.boardTop button', { hasText: 'Olovka' }).click().catch(() => {});
await page.waitForTimeout(700);
b0 = await items();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bx, y: by + 80, id: 3 }] });
for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bx + i * 10, y: by + 80, id: 3 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await page.waitForTimeout(150);
assert.equal(await items(), b0, 'prst nakon olovke ne smije crtati na platnu');
await shot('4b_platno');
await page.keyboard.press('Escape');

// 6. Ogledni tijek: reprodukcija do kraja bez pogrešaka
// Spremanje poteza mora završiti prije odlaska sa stranice: inače beforeunload (kartice13.js)
// s pravom traži potvrdu, Playwright je odbije i navigacija završi s ERR_ABORTED.
await page.waitForFunction(() => pending.size === 0 && memory.size === 0, null, { timeout: 10000 });
// Escape pokreće vraćanje povijesti (Povijest13); novu navigaciju tek kad se smiri, inače je preglednik prekine (ERR_ABORTED).
await page.waitForFunction(() => !document.getElementById('dialog').open && Ux13.povijest().pending === 0 && Ux13.povijest().real === 0, null, { timeout: 10000 });
await page.goto(file + '?primjer=tijek');
await page.waitForTimeout(1500);
if (await page.locator('#dialog[open]').count()) await page.keyboard.press('Escape');
await page.evaluate('play()');
await page.waitForTimeout(2000);
await shot('5_tijek');
await page.evaluate('pause();seekTo(timeline.end)');
await page.waitForTimeout(300);
await shot('5b_tijek_kraj');

// 7. Mobitel bez olovke: prst crta
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const mp = await m.newPage();
mp.on('pageerror', (e) => errors.push('mob ' + String(e)));
await mp.goto(file);
await mp.waitForTimeout(1200);
if (await mp.locator('#dialog[open]').count()) { await mp.keyboard.press('Escape'); await mp.waitForTimeout(300); }
const mc = await m.newCDPSession(mp);
const sb = await mp.locator('#surface').boundingBox();
if (sb && sb.height > 100) {
  const x = sb.x + sb.width / 2, y = sb.y + sb.height / 2;
  const before = await mp.evaluate('doc===sample?0:doc.strokes.length');
  await mc.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 60, y, id: 1 }] });
  for (let i = 1; i <= 12; i++) await mc.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 60 + i * 10, y: y + i * 2, id: 1 }] });
  await mc.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mp.waitForTimeout(200);
  const after = await mp.evaluate('doc===sample?0:doc.strokes.length');
  console.log('mobitel, potezi prstom:', before, '->', after);
  assert.equal(after, before + 1, 'na mobitelu bez olovke prst mora crtati');
  await mp.screenshot({ path: join(out, 'olovka_6_mobitel.png') });
} else console.log('mobitel: površina nije vidljiva na početnom prikazu, preskačem');

await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('olovka: sve provjere prošle');
