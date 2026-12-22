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
  const press = (label) => page.locator('#dialog').getByRole('button', { name: label, exact: true }).first().click();
  const bar = page.locator('#dialog .proUnsaved14');
  // Umjetno puna povijest ima praznine: najprije neka se izvrše odgođeni poslovi koji bi po njoj prošli.
  const full = async () => { await page.waitForTimeout(900); await page.evaluate(() => { window.__kept = doc.strokes.length; doc.strokes.length = 49500; }); };
  const free = () => page.evaluate(() => { doc.strokes.length = window.__kept; });
  const saved = () => page.evaluate(() => doc.strokes.filter((s) => s?.media?.kind === 'pro10').at(-1).media.state);
  const inView = async (where) => {
    // Cijela traka je na zaslonu; dugo stanje se u njoj pomiče.
    const r = await page.locator('#traka14').evaluate((n) => { const q = n.getBoundingClientRect(); return [q.top >= 0 && q.bottom <= innerHeight + .5 && q.left >= 0 && q.right <= innerWidth + .5, q.height]; });
    assert.equal(r[0], true, where + ': oznaka je na zaslonu'); assert.ok(r[1] <= height * 0.34, where + ': oznaka ne prekriva zaslon');
  };
  const step = async (t, fn) => { try { await fn(); } catch (e) { e.message = t + ': ' + e.message; throw e; } };
  try {
    await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href); await ready();
    await page.evaluate(() => startPro10('economy')); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(700);
    const rows = (await saved()).rows.length, original = await page.evaluate(() => doc.id);

    await step('puna povijest', async () => {
      assert.equal(await bar.locator('[role=status]').textContent().catch(() => ''), '');
      // Živo područje postoji (i u stablu pristupačnosti) prije nego što dobije tekst.
      await press('Dodaj mjesec'); await page.waitForTimeout(500);
      assert.equal(await page.locator('#dialog .proUnsaved14 [role=status]').evaluate((n) => { for (let q = n; q && q.id !== 'dialog'; q = q.parentElement) if (q.hidden || getComputedStyle(q).display === 'none' || getComputedStyle(q).visibility === 'hidden') return false; return true; }), true);
      await page.getByRole('button', { name: 'Poništi promjenu' }).click(); await page.waitForTimeout(500);
      await full(); await press('Dodaj mjesec'); await page.waitForTimeout(150);
      assert.match(await bar.textContent(), /Nije spremljeno/); assert.match(await bar.textContent(), /novoj bilješci/);
      assert.equal(await bar.locator('[role=status]').count(), 1); await inView('puna povijest');
      assert.equal(await page.getByRole('button', { name: 'Poništi promjenu' }).isDisabled(), true, 'poništavanje ne briše nespremljeno');
      // Kasnija poruka studija je ne sklanja.
      await page.evaluate(() => toast('Gotovo.')); await page.waitForTimeout(100);
      assert.match(await bar.textContent(), /Nije spremljeno/);
      // Trajno stanje ne leži preko ničega: nijedna vidljiva kontrola dijaloga nije ispod trake.
      for (const to of [0, 1e6]) {
        const covered = await page.evaluate((to) => {
          const dialog = document.getElementById('dialog'), traka = document.getElementById('traka14'); dialog.scrollTop = to;
          const r = traka.getBoundingClientRect(), d = dialog.getBoundingClientRect();
          return [...dialog.querySelectorAll('button,input,select,textarea,summary,canvas')].filter((e) => {
            const q = e.getBoundingClientRect(); if (traka.contains(e) || !q.width || !q.height) return false;
            return Math.min(q.bottom, d.bottom, r.bottom) - Math.max(q.top, d.top, r.top) > .5 && Math.min(q.right, r.right) - Math.max(q.left, r.left) > .5;
          }).length;
        }, to);
        assert.equal(covered, 0, 'traka ne prekriva kontrole, pomak ' + to);
      }
      if (process.argv[3]) await page.screenshot({ path: join(process.argv[3], `odbijeno_${name}.png`) });
    });

    await step('tabiranje kroz obrazac uz stalnu oznaku', async () => {
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        const under = await page.evaluate(() => { const f = document.activeElement, t = document.getElementById('traka14'); if (!f || t.contains(f) || !document.getElementById('contents').contains(f)) return 0; const q = f.getBoundingClientRect(), d = document.getElementById('dialog').getBoundingClientRect(), r = t.getBoundingClientRect(); const seen = Math.min(q.bottom, d.bottom, innerHeight) - Math.max(q.top, d.top, 0); return q.height && (seen < q.height * 0.5 || Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > q.height * 0.5 && seen < q.height) ? Math.round(q.top) : 0; });
        assert.equal(under, 0, 'polje s fokusom nije pod trakom (korak ' + i + ')');
      }
    });

    await step('zatvaranje i ponovno otvaranje studija', async () => {
      // Umjetno puna povijest ima praznine, pa se vraća prije zatvaranja.
      await free(); await page.evaluate(() => close()); await page.waitForTimeout(300);
      assert.match(await page.locator('#toast').textContent(), /nisu spremljene/);
      // Prozori koji rad daju dalje kažu da u njemu nema te izmjene.
      for (const open of ['izvoz12(doc)', 'transfer()', 'Bilj13.exportAll()']) {
        await page.evaluate(open); await page.waitForTimeout(500);
        assert.match(await page.locator('#contents').textContent(), /nije spremljena/, open); await page.evaluate(() => close()); await page.waitForTimeout(200);
      }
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
      // Prvi dodir samo pita i kaže koliko odlazi; "Zadrži" ostavlja sve.
      await bar.getByRole('button', { name: 'Vrati na spremljeno' }).click(); await page.waitForTimeout(200);
      assert.match(await bar.textContent(), /Odbacit će se nespremljene izmjene \(\d+\)/); assert.match(await area.inputValue(), /nespremljeni redak/);
      await bar.getByRole('button', { name: 'Zadrži' }).click(); assert.match(await area.inputValue(), /nespremljeni redak/);
      await bar.getByRole('button', { name: 'Vrati na spremljeno' }).click(); await bar.getByRole('button', { name: 'Odbaci nespremljeno' }).click(); await page.waitForTimeout(400); await free();
      assert.equal(await area.inputValue().catch(async () => page.locator('#contents textarea').first().inputValue()), was);
      assert.equal(await bar.isVisible(), false);
    });

    await step('vraćanje na spremljeno iz pregleda ranijeg koraka', async () => {
      await press('Nova datoteka'); await page.waitForTimeout(600); await full(); await press('Nova datoteka'); await free();
      await page.locator('#contents input[aria-label="Korak rada"]').fill('0'); await page.waitForTimeout(300);
      assert.equal(await page.locator('#contents .proRead10').isVisible(), true);
      await bar.getByRole('button', { name: 'Vrati na spremljeno' }).click(); await bar.getByRole('button', { name: 'Odbaci nespremljeno' }).click(); await page.waitForTimeout(500);
      assert.equal(await page.locator('#contents .proRead10').isVisible(), false, 'natrag na uređivanje');
      assert.equal(await bar.isVisible(), false);
    });

    await step('spremljena izmjena uklanja oznaku', async () => {
      await full(); await press('Nova datoteka'); await free(); await page.waitForTimeout(100); assert.equal(await bar.isVisible(), true);
      await press('Nova datoteka'); await page.waitForTimeout(500); assert.equal(await bar.isVisible(), false);
      assert.equal((await saved()).files.length, 5);
    });

    await step('upozorenje blizu granice stoji uz svaku izmjenu; potvrda ga ne zamjenjuje', async () => {
      const near = async () => {
        await page.waitForTimeout(900);
        await page.evaluate(() => { window.__kept = doc.strokes.length; doc.strokes.length = 45000; });
        await press('Nova datoteka'); await page.waitForTimeout(150);
        const said = await page.locator('#trakaPoruka').textContent();
        await page.evaluate(() => doc.strokes.splice(window.__kept, 45000 - window.__kept)); return said;
      };
      assert.match(await near(), /Približavaš se granici/); assert.match(await near(), /Približavaš se granici/);
      await page.evaluate(() => toast('Spremljeno.', true));
      assert.match(await page.locator('#trakaPoruka').textContent(), /Približavaš se granici/); assert.match(await page.locator('#trakaPotvrda').textContent(), /Spremljeno/);
      await page.getByRole('button', { name: 'Zatvori poruku' }).click();
      assert.equal(await page.locator('#trakaPoruka').textContent() + await page.locator('#trakaPotvrda').textContent(), '');
    });

    assert.deepEqual(errors, []); console.log('ok', name);
  } catch (e) { failed++; console.error('PAD', name, e.message.slice(0, 600), errors.slice(0, 3)); await page.screenshot({ path: join(out, `odbijeno_${name}.png`) }).catch(() => {}); }
  await ctx.close();
}
// Tipkovnica na zaslonu (lažni visualViewport, 390 x 844, 336 px zauzeto): gumb s fokusom nije pod slikom studija.
if (!process.argv[2] || process.argv[2] === '390') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await page.addInitScript("(()=>{const t=new EventTarget();const vv=Object.assign(t,{height:innerHeight,offsetTop:0,width:innerWidth,scale:1,offsetLeft:0});Object.defineProperty(window,'visualViewport',{value:vv,configurable:true});window.__vv=vv;})()");
  try {
    await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href); await page.waitForFunction(() => typeof startPro10 === 'function'); await page.waitForTimeout(900);
    for (const key of ['math', 'beams']) {
      await page.evaluate((k) => { if (document.getElementById('dialog').open) close(); startPro10(k); }, key); await page.waitForSelector('#contents .proView10 canvas'); await page.waitForTimeout(700);
      await page.evaluate(() => { __vv.height = 508; __vv.dispatchEvent(new Event('resize')); toast('Ova izmjena nije moguća. Provjeri položaj i vrijednost, pa pokušaj ponovno s drugim brojem.'); }); await page.waitForTimeout(300);
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab'); await page.waitForTimeout(40);
        const hidden = await page.evaluate(() => { const f = document.activeElement; if (!f || !f.matches('button,select') || !document.getElementById('contents').contains(f)) return ''; const q = f.getBoundingClientRect(), top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return top && (top === f || f.contains(top)) ? '' : (f.getAttribute('aria-label') || f.textContent).slice(0, 30) + ' pod ' + top?.tagName + ' ' + JSON.stringify([dialog.className, Math.round(q.top), Math.round(q.bottom), getComputedStyle(document.querySelector('.proView10')).position, Math.round(document.querySelector('.proView10').getBoundingClientRect().top), Math.round(document.querySelector('.proView10').getBoundingClientRect().bottom), dialog.scrollTop, Math.round(dialog.getBoundingClientRect().bottom)]); });
        assert.equal(hidden, '', key + ': korak ' + i);
      }
      await page.evaluate(() => { __vv.height = innerHeight; __vv.dispatchEvent(new Event('resize')); });
    }
    console.log('ok tipkovnica');
  } catch (e) { failed++; console.error('PAD tipkovnica', e.message.slice(0, 400)); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
