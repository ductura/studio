#!/usr/bin/env node
// Poruke studija (ljuska/dijalog.js): u svakom studiju jedna odbijena radnja, a poruka mora biti u vidljivom dijelu
// zaslona, na vrhu, izvan polja koje se uređuje, i ne smije pomaknuti raspored ni uhvatiti dodir.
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
  // Poruka je u zaslonu, nije prozirna, ne hvata dodir i ne prekriva polje s fokusom.
  const seen = (sel) => page.evaluate((sel) => {
    const n = document.querySelector(sel), r = n.getBoundingClientRect(), cs = getComputedStyle(n), a = document.activeElement;
    const f = a && a !== document.body && a.matches('input,textarea,select') ? a.getBoundingClientRect() : null;
    return {
      text: n.textContent, inside: r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + .5 && r.right <= innerWidth + .5,
      opaque: +cs.opacity > .9 && cs.visibility === 'visible' && cs.display !== 'none', through: cs.pointerEvents === 'none',
      clear: !f || Math.min(r.right, f.right) <= Math.max(r.left, f.left) || Math.min(r.bottom, f.bottom) <= Math.max(r.top, f.top),
    };
  }, sel);
  const check = async (where, sel, pattern) => {
    const s = await seen(sel);
    assert.match(s.text, pattern, where + ': poruka');
    assert.deepEqual([s.inside, s.opaque, s.through, s.clear], [true, true, true, true], where + ': u zaslonu, vidljiva, propušta dodir, ne prekriva polje');
  };
  const layout = () => page.evaluate(() => [...document.querySelectorAll('#contents .proView10, #contents .proTools10, #contents .proForm10, #contents .proReplay10')].map((e) => { const r = e.getBoundingClientRect(); return [e.offsetTop, e.offsetLeft, Math.round(r.width), Math.round(r.height)].join(); }).join(' '));
  for (const [key, button] of Object.entries(STUDIOS)) {
    try {
      await page.evaluate(() => { if (document.getElementById('dialog').open) close(); });
      await page.evaluate((k) => startPro10(k), key); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(600);
      assert.equal(await page.locator('#contents [role=status].proAlert10').count(), 1, key + ': jedno živo područje');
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
      // Puna povijest je trajno stanje s vlastitom oznakom (odbijeno.mjs); ostale odbijene radnje su poruke.
      if (await page.locator('#contents .proUnsaved14').isVisible()) {
        const r = await page.locator('#contents .proUnsaved14').evaluate((n) => { const q = n.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight + .5 && q.left >= 0 && q.right <= innerWidth + .5; });
        assert.equal(r, true, key + ': oznaka je u zaslonu'); assert.match(await page.locator('#contents .proUnsaved14').textContent(), /Nije spremljeno/);
        await page.evaluate(() => toast('Probna poruka o odbijenoj radnji.')); await check(key, '#toastD', /Probna/);
        await page.locator('#contents .proUnsaved14').getByRole('button', { name: 'Vrati na spremljeno' }).click();
        if (process.argv[3] && ['math', 'economy'].includes(key)) await page.screenshot({ path: join(process.argv[3], `poruka_${name}_${key}.png`) });
        continue;
      }
      await check(key, '#contents .proAlert10', key === 'stats' ? /nije broj/ : /već je čvor/);
      // Ista stranica s porukom i bez nje: ništa se ne pomiče.
      const shown = await layout(); await page.locator('#contents .proAlert10').evaluate((n) => { n.dataset.text = n.textContent; n.textContent = ''; });
      assert.equal(await layout(), shown, key + ': poruka ne pomiče raspored'); await page.locator('#contents .proAlert10').evaluate((n) => { n.textContent = n.dataset.text; });
      if (process.argv[3] && ['math', 'economy'].includes(key)) await page.screenshot({ path: join(process.argv[3], `poruka_${name}_${key}.png`) });
    } catch (e) { failed++; console.error('PAD', name, key, e.message.slice(0, 400)); await page.screenshot({ path: join(out, `poruke_${name}_${key}.png`) }).catch(() => {}); }
  }
  try {
    // Obavijest dok je dijalog otvoren ide u dijalog; zatvaranjem prelazi na stranicu.
    await page.evaluate(() => toast('Probna obavijest.')); await check('obavijest u dijalogu', '#toastD', /Probna/);
    await page.evaluate(() => close()); await page.waitForTimeout(100);
    assert.equal(await page.locator('#toast').isVisible(), true, 'obavijest ostaje vidljiva nakon zatvaranja');
    assert.deepEqual(errors, []);
    console.log('gotovo', name);
  } catch (e) { failed++; console.error('PAD', name, e.message.slice(0, 400), errors); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
