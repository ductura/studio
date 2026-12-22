#!/usr/bin/env node
// Odbijena izmjena (pro10.js): studio ne smije raditi dalje kao da je spremljeno. Trajna oznaka „Nije spremljeno”,
// tekst se može kopirati, kod pune povijesti postoji nastavak u novoj bilješci, a izvornik ostaje cijeli.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/odbijeno.mjs [širina] [mapa za snimke]
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = 0;
for (const [name, width, height] of [['390', 390, 844], ['844', 844, 390], ['1280', 1280, 800]]) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000 });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ready = async () => { await page.waitForFunction(() => typeof openPro10 === 'function' && !document.body.classList.contains('boot11')); await page.waitForTimeout(800); };
  const press = (label) => page.locator('#contents').getByRole('button', { name: label, exact: true }).first().click();
  const bar = page.locator('#contents .proUnsaved14');
  const full = () => page.evaluate(() => { window.__kept = doc.strokes.length; doc.strokes.length = 49500; });
  const free = () => page.evaluate(() => { doc.strokes.length = window.__kept; });
  const saved = () => page.evaluate(() => doc.strokes.filter((s) => s?.media?.kind === 'pro10').at(-1).media.state);
  const inView = async (where) => {
    const r = await bar.evaluate((n) => { const q = n.getBoundingClientRect(); return [q.top >= 0 && q.bottom <= innerHeight + .5 && q.left >= 0 && q.right <= innerWidth + .5, q.height]; });
    assert.equal(r[0], true, where + ': oznaka je na zaslonu'); assert.ok(r[1] < height * 0.7, where + ': oznaka ne prekriva zaslon');
  };
  const step = async (t, fn) => { try { await fn(); } catch (e) { e.message = t + ': ' + e.message; throw e; } };
  try {
    await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href); await ready();
    await page.evaluate(() => startPro10('economy')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(700);
    const rows = (await saved()).rows.length, original = await page.evaluate(() => doc.id);

    await step('puna povijest', async () => {
      assert.equal(await bar.isVisible(), false);
      await full(); await press('Dodaj mjesec'); await page.waitForTimeout(150);
      assert.match(await bar.textContent(), /Nije spremljeno/); assert.match(await bar.textContent(), /novoj bilješci/);
      assert.equal(await bar.locator('[role=status]').count(), 1); await inView('puna povijest');
      assert.equal(await page.getByRole('button', { name: 'Poništi promjenu' }).isDisabled(), true, 'poništavanje ne briše nespremljeno');
      // Kasnija poruka studija je ne sklanja.
      await page.evaluate(() => toast('Gotovo.')); await page.waitForTimeout(100);
      assert.match(await bar.textContent(), /Nije spremljeno/);
      if (process.argv[3]) await page.screenshot({ path: join(process.argv[3], `odbijeno_${name}.png`) });
    });

    await step('zatvaranje i ponovno otvaranje studija', async () => {
      // Umjetno puna povijest ima praznine, pa se vraća prije zatvaranja.
      await free(); await page.evaluate(() => close()); await page.waitForTimeout(300);
      assert.match(await page.locator('#toast').textContent(), /nisu spremljene/);
      await page.evaluate(() => openPro10('economy', doc)); await page.waitForTimeout(700);
      assert.match(await bar.textContent(), /Nije spremljeno/, 'nespremljeno stanje se vraća');
      assert.equal((await saved()).rows.length, rows);
    });

    await step('nastavak u novoj bilješci', async () => {
      const before = await page.evaluate(() => doc.strokes.length);
      await press('Nastavi u novoj bilješci'); await page.waitForTimeout(900);
      const now = await page.evaluate(() => ({ id: doc.id, parent: doc.lineage11?.parent, steps: doc.strokes.length }));
      assert.notEqual(now.id, original); assert.equal(now.parent, original); assert.equal(now.steps, 1);
      assert.equal((await saved()).rows.length, rows + 1, 'sadašnje stanje je u novoj bilješci'); assert.equal(await bar.isVisible(), false);
      await page.reload(); await ready();
      const both = await page.evaluate(([a, b]) => [a, b].map((id) => { const d = [...docs].map((q) => Array.isArray(q) ? q[1] : q).find((q) => q.id === id); return d ? [d.strokes.length, d.strokes.at(-1).media.state.rows.length] : null; }), [original, now.id]);
      assert.deepEqual(both, [[before, rows], [1, rows + 1]], 'izvornik je netaknut');
    });

    await step('upisani tekst se ne gubi i može se kopirati', async () => {
      await page.evaluate(() => { if (document.getElementById('dialog').open) close(); startPro10('code'); });
      await page.waitForSelector('#contents textarea'); await page.waitForTimeout(700);
      const area = page.locator('#contents textarea').first(), was = await area.inputValue();
      await full(); await area.fill('print("nespremljeni redak")'); await page.waitForTimeout(1200);
      assert.match(await bar.textContent(), /Nije spremljeno/);
      await bar.locator('summary').click(); assert.match(await bar.locator('textarea').inputValue(), /nespremljeni redak/);
      await bar.getByRole('button', { name: 'Vrati na spremljeno' }).click(); await page.waitForTimeout(400); await free();
      assert.equal(await area.inputValue().catch(async () => page.locator('#contents textarea').first().inputValue()), was);
      assert.equal(await bar.isVisible(), false);
    });

    await step('spremljena izmjena uklanja oznaku', async () => {
      await full(); await press('Nova datoteka'); await free(); await page.waitForTimeout(100); assert.equal(await bar.isVisible(), true);
      await press('Nova datoteka'); await page.waitForTimeout(500); assert.equal(await bar.isVisible(), false);
      assert.equal((await saved()).files.length, 4);
    });

    await step('upozorenje blizu granice samo jednom', async () => {
      const near = async () => {
        await page.evaluate(() => { window.__kept = doc.strokes.length; doc.strokes.length = 45000; document.querySelector('.proAlert10').textContent = ''; });
        await press('Nova datoteka'); await page.waitForTimeout(100);
        const said = await page.locator('#contents .proAlert10').textContent();
        await page.evaluate(() => doc.strokes.splice(window.__kept, 45000 - window.__kept)); return said;
      };
      assert.match(await near(), /Približavaš se granici/); assert.doesNotMatch(await near(), /Približavaš se granici/);
    });
    assert.deepEqual(errors, []); console.log('ok', name);
  } catch (e) { failed++; console.error('PAD', name, e.message.slice(0, 600), errors.slice(0, 3)); await page.screenshot({ path: join(out, `odbijeno_${name}.png`) }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
