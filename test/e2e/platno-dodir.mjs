#!/usr/bin/env node
// Platno na dodir: jedan dodir objekta samo ga odabere. Traka i oznaka koje se pritom pojave ne smiju primiti isti dodir ni
// zakloniti objekt, a odabrani objekt se zatim može povući. Sve vrste AI crteža i obični tekst, uski i niski zasloni.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/platno-dodir.mjs   (PREGLEDNIK=webkit isto u WebKitu)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, PREGLEDNIK } from './preglednik.mjs';
import { valjani } from '../fixtures/ai/odgovori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const file = pathToFileURL(resolve(process.argv[2] || join(root, 'dist', 'ductura-studio.html'))).href;
const NAMES = { 'dijagram-toka': 'Dijagram toka', organigram: 'Organigram', 'mentalna-mapa': 'Mentalna mapa', 'vremenska-crta': 'Vremenska crta' };
const browser = await launch(), bad = [];
const ready = (page) => page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading', null, { timeout: 20000 });
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

for (const [width, height] of [[320, 640], [390, 844], [667, 280], [844, 390]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, ...(PREGLEDNIK === 'firefox' ? {} : { isMobile: true }), reducedMotion: 'reduce' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => { throw e; });
  await page.goto(file); await page.evaluate(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}')); await page.reload(); await ready(page);
  const cdp = PREGLEDNIK === 'chromium' ? await ctx.newCDPSession(page) : null;
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // Playwright u WebKitu i Firefoxu ima samo kratak dodir; povlačenje je ondje mišem, kroz iste pokazivačke događaje.
  const tap = async (x, y, hold) => { if (!hold || !cdp) return page.touchscreen.tap(x, y); await touch('touchStart', x, y); await page.waitForTimeout(hold); await touch('touchEnd'); };
  const drag = async (x, y, dx, dy, check) => {
    if (cdp) await touch('touchStart', x, y); else { await page.mouse.move(x, y); await page.mouse.down(); }
    for (let i = 1; i <= 6; i++) { if (cdp) await touch('touchMove', x + dx * i / 6, y + dy * i / 6); else await page.mouse.move(x + dx * i / 6, y + dy * i / 6); await settle(page); }
    await check(); if (cdp) await touch('touchEnd'); else await page.mouse.up(); await settle(page);
  };
  // Položaj objekta na zaslonu iz matrice kojom je platno zadnji put nacrtano.
  const state = (id) => page.evaluate((id) => {
    const p = Board.visible(doc.board).get(id), cv = document.querySelector('.boardStage canvas'), a = cv.getBoundingClientRect(), m = window.pogled, k = cv.clientWidth / cv.width;
    const x = a.left + (m.a * p.x + m.e) * k, y = a.top + (m.d * p.y + m.f) * k, u = p.w * p.k * m.a * k / 2, v = p.h * p.k * m.d * k / 2;
    const over = [...document.querySelectorAll('.editBar,.aiKey,.zoomBar')].filter((n) => { const r = n.getBoundingClientRect(); return r.width && r.left < x + u && r.right > x - u && r.top < y + v && r.bottom > y - v; }).map((n) => n.className);
    const bar = document.querySelector('.editBar'), whole = bar.querySelector('[aria-label="Pomiči cijeli AI crtež"]');
    return { x, y, u, v, z: m.a * k, wx: p.x, wy: p.y, over, in: y - v >= a.top - 1 && y + v <= a.bottom + 1, stage: [a.top, a.bottom], bar: !bar.hidden, whole: whole.getAttribute('aria-pressed') === 'true',
      n: Board.visible(doc.board).size, log: doc.board.length, zoom: document.querySelectorAll('.zoomBar button')[1].textContent, panel: document.querySelectorAll('.boardPanel').length, view: [m.a, m.e, m.f].join() };
  }, id);
  const open = async () => { await page.evaluate(() => boardOpen()); await page.waitForFunction(() => dialog.dataset.page === 'board' && window.pogled); await settle(page); };
  await page.evaluate(() => Ucitavanje.treba('platno')); await page.evaluate(() => boardOpen());
  await page.evaluate(() => { const old = drawBoard; window.drawBoard = function (c, ...a) { if (c.canvas.closest('.boardStage')) window.pogled = c.getTransform(); return old(c, ...a); }; });

  for (const kind of [...Object.keys(NAMES), 'tekst']) {
    const at = `${width}x${height} ${kind}`;
    await page.evaluate(() => { close(); useDoc(newDoc(false), 'both'); });
    if (kind === 'tekst') await page.evaluate(() => {
      const item = (text, y) => ({ kind: 'text', x: 0, y, w: 190, h: 42, k: 1, r: 0, text, color: '#f3ede2' });
      doc.board = [['gore', 'Izmišljeni naslov', 0], ['dolje', 'Izmišljeni zaključak', 420]].map(([id, t, y]) => ({ id, op: 'add', at: Date.now(), item: item(t, y) }));
    });
    else {
      await page.evaluate(() => aiCrtez()); await page.locator('.aiView').waitFor({ state: 'attached' });
      await page.getByRole('button', { name: NAMES[kind], exact: true }).click();
      await page.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat'); await page.getByLabel('Odgovor AI alata').fill(valjani[kind]);
      await page.getByRole('button', { name: 'Provjeri i prikaži' }).click(); await page.getByRole('button', { name: 'Umetni na platno' }).click();
      await page.waitForFunction(() => dialog.dataset.page === 'board' && doc.board?.length);
    }
    const ids = await page.evaluate(() => { const v = [...Board.visible(doc.board)].filter(([, p]) => p.kind === 'text'), box = v.find(([, p]) => p.box), title = v.find(([, p]) => !p.box); return [box, title].filter(Boolean).map(([id, p]) => [id, p.text]); });
    assert.ok(ids.length, at + ' nema objekta');
    for (const [id, text] of ids) {
      for (const [side, hold] of [[-1, 0], [0, 110], [1, 0]]) {
        await open();
        const a = await state(id), what = `${at} „${text}” ${{ '-1': 'lijevo', 0: 'sredina', 1: 'desno' }[side]}`;
        const x = a.x + side * Math.max(0, a.u - 5), y = a.y;
        if (!await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.matches('.boardStage>canvas'), [x, y])) { bad.push(what + ': objekt je zaklonjen i prije odabira'); continue; }
        await tap(x, y, hold); await page.waitForTimeout(80); await settle(page);
        const b = await state(id).catch(() => null);
        if (!b) { bad.push(what + ': dodir je uklonio objekt'); await page.locator('.boardTop').getByRole('button', { name: 'Poništi' }).click(); continue; }
        for (const k of ['log', 'n', 'zoom', 'panel', 'whole']) if (a[k] !== b[k]) bad.push(`${what}: ${k} ${a[k]} > ${b[k]}`);
        if (!b.bar) bad.push(what + ': traka se nije pojavila');
        if (b.over.length || !b.in) bad.push(`${what}: objekt zaklanja ${b.over.join(' i ') || 'rub'} (${[b.y - b.v, b.y + b.v, ...b.stage].map(Math.round)})`);
        if (side) continue;
        // Odabrani objekt prati prst, a platno za to vrijeme miruje. Sljedeći dodir gumba na traci radi.
        await page.screenshot({ path: join(out, `platno-${width}x${height}-${kind}-${text === ids[0][1] ? 1 : 2}.png`) });
        await drag(b.x, b.y, 24, 18, async () => { const c = await state(id); if (c.view !== b.view) bad.push(what + ': platno se pomaknulo tijekom povlačenja'); });
        const c = await state(id);
        if (Math.abs((c.wx - b.wx) * b.z - 24) > 2 || Math.abs((c.wy - b.wy) * b.z - 18) > 2 || c.log !== b.log + 1) bad.push(`${what}: povlačenje nije pomaknulo objekt (${[(c.wx - b.wx) * b.z, (c.wy - b.wy) * b.z].map(Math.round)}, koraka ${c.log - b.log})`);
        if (c.over.length) bad.push(`${what}: nakon povlačenja objekt zaklanja ${c.over}`);
        const copy = page.locator('.editBar').getByRole('button', { name: 'Kopiraj objekt' });
        if (!await copy.isVisible()) { bad.push(what + ': nema trake nakon povlačenja'); continue; }
        const r = await copy.boundingBox(); await tap(r.x + r.width / 2, r.y + r.height / 2, hold); await settle(page);
        if ((await state(id)).n !== c.n + 1) bad.push(what + ': dodir gumba na traci nije kopirao objekt');
        // Tipkovnica pokreće gumb i bez pokazivača.
        await page.locator('.editBar').getByRole('button', { name: 'Ukloni objekt' }).focus(); await page.keyboard.press('Enter'); await settle(page);
        if ((await state(id)).n !== c.n) bad.push(what + ': Enter na gumbu nije uklonio kopiju');
        await page.evaluate((n) => { doc.board.length = n; }, a.log);
      }
    }
  }
  await ctx.close(); console.log(`gotovo ${width}x${height}, ukupno nalaza ${bad.length}`);
}
await browser.close();
assert.deepEqual(bad, []);
console.log('ok platno na dodir, ' + PREGLEDNIK);
