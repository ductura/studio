#!/usr/bin/env node
// Traka poruka (ljuska/dijalog.js): u svakom studiju jedna odbijena radnja. Traka mora biti u zaslonu, ne smije
// prekrivati nijednu kontrolu (ni nakon promjene fokusa, tabiranja i pomicanja), a dodir na njoj ostaje na njoj.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/poruke.mjs [širina] [mapa za snimke]
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
// Naredba koja sprema izmjenu; kad je povijest rada puna, studio je mora odbiti i to reći.
const STUDIOS = {
  math: 'Dodaj funkciju', code: 'Nova datoteka', cinema: 'Dupliciraj', fashion: 'Nova varijanta', anatomy: 'Dodaj oznaku',
  economy: 'Dodaj mjesec', stats: null, tech: 'Dodaj prsten', arch: 'Dodaj kat', art: 'Dodaj', circuit: '+ Izvor',
  beams: 'Dodaj čvor', music: null, graphic: 'Dodaj',
};
let failed = 0;
for (const [name, width, height] of [['320', 320, 640], ['390', 390, 844], ['844', 844, 390], ['768', 768, 1024], ['1280', 1280, 800], ['1920', 1920, 1080]]) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const touch = width < 1000;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForFunction(() => typeof startPro10 === 'function'); await page.waitForTimeout(800);
  // Vidljivi dio dijaloga i traka ne smiju se preklapati; nad cijelom trakom gornji je element traka sama.
  const seen = () => page.evaluate(() => {
    const bar = document.getElementById('traka14'), dialog = document.getElementById('dialog'), r = bar.getBoundingClientRect(), d = dialog.getBoundingClientRect();
    const covered = [];
    for (const e of dialog.querySelectorAll('button,input,select,textarea,summary,a[href],canvas,[role=application]')) {
      if (bar.contains(e)) continue;
      const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue;
      // Ono što je dijalog odrezao pomicanjem ne vidi se i ne može se dotaknuti.
      const top = Math.max(q.top, d.top), bottom = Math.min(q.bottom, d.bottom), left = Math.max(q.left, d.left), right = Math.min(q.right, d.right);
      if (bottom > top && right > left && Math.min(bottom, r.bottom) - top > .5 && bottom - Math.max(top, r.top) > .5 && Math.min(right, r.right) - Math.max(left, r.left) > .5) covered.push((e.getAttribute('aria-label') || e.textContent || e.tagName).slice(0, 30));
    }
    let through = 0;
    for (let x = r.left + 3; x < r.right - 2; x += (r.width - 6) / 6) for (let y = r.top + 3; y < r.bottom - 2; y += Math.max(4, (r.height - 6) / 3)) if (!bar.contains(document.elementFromPoint(x, y))) through++;
    const f = document.activeElement;
    let hidden = false;
    if (f && document.getElementById('contents').contains(f)) { const q = f.getBoundingClientRect(); hidden = q.height > 0 && q.height < d.height && (q.bottom > d.bottom + 1 && q.top < r.bottom && q.bottom > r.top); }
    return { inside: r.height > 0 && r.top >= -.5 && r.bottom <= innerHeight + .5 && r.left >= -.5 && r.right <= innerWidth + .5, height: r.height / innerHeight, covered, through, hidden };
  });
  // Fokus koji je korisnik sam pomaknuo izvan vidljivog dijela nije mana; provjerava se nakon promjene fokusa.
  const clean = async (where, focus = true) => {
    const v = await seen();
    assert.deepEqual([v.inside, v.covered, v.through, focus && v.hidden], [true, [], 0, false], where);
    assert.ok(v.height <= .5, where + ': traka zauzima ' + Math.round(v.height * 100) + ' % visine');
  };
  const check = async (where, pattern) => {
    assert.match(await page.locator('#traka14').textContent(), pattern, where + ': poruka');
    await clean(where);
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); await clean(where + ': tabiranje ' + i); }
    for (const to of [0, 1e6, 120]) { await page.evaluate((to) => { document.getElementById('dialog').scrollTop = to; }, to); await clean(where + ': pomak ' + to, false); }
  };
  for (const [key, button] of Object.entries(STUDIOS)) {
    try {
      await page.evaluate(() => { if (document.getElementById('dialog').open) close(); });
      await page.evaluate((k) => startPro10(k), key); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600);
      assert.equal(await page.locator('#dialog [role=status].proAlert10').count(), 1, key + ': jedno živo područje');
      const fill = () => page.evaluate(() => { window.__kept = doc.strokes.length; doc.strokes.length = 49500; });
      const empty = () => page.evaluate(() => { doc.strokes.length = window.__kept; });
      let act;
      // Polja za čvor i štap stoje u sklopljenom dijelu ploče.
      if (key === 'beams') await page.evaluate(() => { for (const d of document.querySelectorAll('#contents details')) d.open = true; });
      // Statistika ima vlastitu odbijenu radnju: slovo u brojčanoj ćeliji.
      if (key === 'stats') { await page.locator('#contents').getByRole('button', { name: 'Podaci', exact: true }).first().click(); act = async () => { const f = page.locator('#contents').getByLabel('San (sati), redak 1', { exact: true }); await f.fill('abc'); await f.blur(); }; }
      else if (key === 'music') act = async () => { await page.locator('#contents').getByRole('button', { name: 'Očisti', exact: true }).first().click(); };
      else act = async () => { await page.locator('#contents').getByRole('button', { name: button, exact: true }).first().click(); };
      await fill(); try { await act(); await page.waitForTimeout(150); } finally { await empty(); }
      await check(key, key === 'stats' ? /nije broj/ : /Nije spremljeno|već je čvor/);
      if (process.argv[3] && ['math', 'economy'].includes(key)) await page.screenshot({ path: join(process.argv[3], `poruka_${name}_${key}.png`) });
    } catch (e) { failed++; console.error('PAD', name, key, e.message.slice(0, 400)); await page.screenshot({ path: join(out, `poruke_${name}_${key}.png`) }).catch(() => {}); }
  }
  try {
    // Obavijest dok je dijalog otvoren ide u traku, zatvara se gumbom, a pročitana se ne ponavlja na stranici.
    await page.evaluate(() => { if (document.getElementById('dialog').open) close(); }); await page.evaluate(() => startPro10('economy')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600);
    await page.evaluate(() => toast('Probna obavijest.')); await check('obavijest', /Probna/);
    const close44 = await page.getByRole('button', { name: 'Zatvori poruku' }).boundingBox(); assert.ok(close44.width >= 44 && close44.height >= 44);
    await page.getByRole('button', { name: 'Zatvori poruku' }).click(); assert.equal((await page.locator('#traka14').boundingBox())?.height || 0, 0);
    await page.evaluate(() => toast('Pročitana obavijest.', true)); await page.waitForTimeout(500); await page.evaluate(() => close()); await page.waitForTimeout(100);
    assert.equal(await page.locator('#toast').isVisible(), false, 'pročitana se ne ponavlja');
    // Potvrda odlazi sa sljedećom radnjom, odbijanje ostaje.
    await page.evaluate(() => startPro10('economy')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600);
    await page.evaluate(() => toast('Potvrda koja prolazi.', true)); await page.waitForTimeout(600); await page.locator('#contents .proForm10 input[type=number]').first().click(); await page.waitForTimeout(100);
    assert.equal((await page.locator('#traka14').boundingBox())?.height || 0, 0, 'potvrda je otišla');
    await page.evaluate(() => toast('Datoteka nije uvezena.')); await page.waitForTimeout(600); await page.locator('#contents .proForm10 input[type=number]').first().click(); await page.waitForTimeout(100);
    assert.match(await page.locator('#traka14').textContent(), /nije uvezena/);
    await page.evaluate(() => close()); await page.waitForTimeout(100);
    // Izrečena u trenutku zatvaranja prelazi na stranicu.
    await page.evaluate(() => startPro10('economy')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600); await page.evaluate(() => { toast('Spremljeno pri zatvaranju.'); close(); }); await page.waitForTimeout(100);
    assert.match(await page.locator('#toast').textContent(), /pri zatvaranju/); assert.equal(await page.locator('#toast').isVisible(), true);
    // Dok olovka crta na platnu, traka čeka da se olovka digne.
    await page.evaluate(() => startPro10('math')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600);
    const at = await page.locator('#contents .proView10 canvas').boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await page.mouse.down();
    await page.evaluate(() => toast('Tijekom crtanja.'));
    assert.equal((await page.locator('#traka14').boundingBox())?.height || 0, 0, 'traka ne prekida crtanje');
    await page.mouse.up(); await page.waitForTimeout(100); await clean('nakon crtanja');
    assert.deepEqual(errors, []);
    console.log('gotovo', name);
  } catch (e) { failed++; console.error('PAD', name, e.message.slice(0, 400), errors); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
