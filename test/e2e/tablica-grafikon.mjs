#!/usr/bin/env node
// Studio Tablica: grafikon iz odabira, vrste i nizovi, točne vrijednosti dodirom, slika u tekstu, PNG, .xlsx, sortiranje i filtar, poništavanje
// i ponovno otvaranje. Otvara se s početnog zaslona (gumb Natrag), stvarnim dodirima na 320, 390, 667 i 844 px te mišem na 1280 px,
// na tamnom i svijetlom papiru. Svaki vidljivi gumb mora se moći dosegnuti i biti visok barem 40 px (klizač koraka zajednički je svim studijima i ovdje se ne mjeri).
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/tablica-grafikon.mjs [širina]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, file, out, waitStorage, obavijestMotora, PREGLEDNIK } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch(), only = process.argv[2];
let failed = 0;
for (const [width, height] of [[1280, 800], [390, 844], [320, 640], [667, 280], [844, 390]].filter(([w]) => !only || w === +only)) {
  const touch = width < 900, errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, ...(touch && PREGLEDNIK !== 'firefox' ? { isMobile: true } : {}), acceptDownloads: true });
  const page = await ctx.newPage(), light = width === 390 || width === 844;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  const dialog = page.locator('#dialog'), press = async (l) => { await l.scrollIntoViewIfNeeded(); await (touch ? l.tap() : l.click()); }, button = (n) => dialog.getByRole('button', { name: n, exact: true });
  const state = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state)), alert = page.locator('#traka14'), box = page.locator('.tablName');
  const go = async (a) => { await box.fill(a); await box.press('Enter'); }, card = page.locator('.tablChart'), read = card.locator('.tablRead').first();
  const open = async (part) => { const d = page.locator('.tablFold', { has: page.locator('summary', { hasText: new RegExp('^' + part + '$') }) }); if (!await d.evaluate((e) => e.open)) await press(d.locator('summary')); };
  // Svaki vidljivi gumb i polje: dovoljno velik, unutar zaslona i ničim prekriven kad se do njega dođe.
  const reach = async (where) => {
    const bad = await page.evaluate((touch) => {
      const d = document.getElementById('dialog'), top = d.scrollTop, list = [];
      if (d.scrollWidth - d.clientWidth > 1) list.push('sadržaj je širi od zaslona');
      for (const e of d.querySelectorAll('button,select,input:not([type=file],[type=range]),summary')) {
        if (!e.checkVisibility() || e.disabled) continue; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, n = (e.getAttribute('aria-label') || e.textContent || e.type).slice(0, 30);
        if ((touch || e.closest('.tabl,.tablFold')) && (h < 40 || w < 40)) list.push(`${n}: ${w}x${h}`); if (r.left < -1 || r.right > innerWidth + 1) list.push(n + ': izvan zaslona');
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (hit && hit !== e && !e.contains(hit) && !hit.contains(e)) list.push(n + ': prekriva ga ' + (hit.className || hit.tagName));
      }
      d.scrollTop = top; return list;
    }, touch); // zaglavlje svih studija na računalu ima gumbe od 38 px
    assert.deepEqual(bad, [], where);
  };
  try {
    await page.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
    await page.goto(file); await waitStorage(page);
    await page.evaluate(async (l) => { options.light = l; applyTools(); home11(); await Studiji.open('calc'); }, light); await page.locator('.tablGrid').waitFor();
    assert.equal(await dialog.locator('.back13').isVisible(), true); await open('Datoteka'); await press(button('Primjer'));

    // grafikon iz jedne ćelije: tablica oko nje, bez zbroja; vrste, naslov, osi
    await go('B8'); await press(button('Grafikon')); await card.waitFor(); let s = await state();
    assert.deepEqual([s.sheets[0].charts.length, s.sheets[0].charts[0].l, s.sheets[0].charts[0].s.map((q) => q.v)], [1, 'A7:A11', ['B7:B11', 'C7:C11', 'D7:D11', 'E7:E11']]);
    // i ostaje na zaslonu nakon što se fokus smiri (pristup13 polje s fokusom dovodi u vidljivi dio nakon 320 ms)
    await page.waitForTimeout(700); const top = await card.boundingBox(); assert.ok(top.y < height && top.y > -5, 'novi grafikon je na zaslonu: ' + top.y);
    await press(button('Ukloni niz 1')); await dialog.getByLabel('Naslov', { exact: true }).fill('Prihod, trošak i dobit'); await dialog.getByLabel('Naslov', { exact: true }).press('Enter'); await dialog.getByLabel('Naziv okomite osi').fill('Iznos (€)'); await dialog.getByLabel('Naziv okomite osi').press('Tab');
    s = await state(); assert.deepEqual([s.sheets[0].charts[0].t, s.sheets[0].charts[0].y, s.sheets[0].charts[0].s.length], ['Prihod, trošak i dobit', 'Iznos (€)', 3]);
    await reach('Uređivanje grafikona'); await card.scrollIntoViewIfNeeded(); await card.evaluate((e) => e.scrollIntoView()); await page.waitForTimeout(150); await page.screenshot({ path: join(out, `tablica-grafikon-${width}.png`) });
    // točna vrijednost dodirom na stupac, neispravan raspon ostaje kakav je bio
    const canvas = card.locator('canvas'), touchAt = async (x, y) => { await canvas.evaluate((e) => e.scrollIntoView({ block: 'center' })); const b = await canvas.boundingBox(); await (touch ? page.touchscreen.tap(b.x + b.width * x, b.y + b.height * y) : page.mouse.click(b.x + b.width * x, b.y + b.height * y)); };
    await touchAt(0.55, 0.6); assert.equal(await read.textContent(), 'srpanj: Prihod 11.556,00 €; Trošak 4.173,00 €; Dobit 7.383,00 €');
    const range = dialog.getByLabel('Niz 1, vrijednosti'); await range.fill('B1:C9'); await range.press('Enter'); assert.match(await alert.textContent(), /jednom stupcu ili retku/); assert.equal(await range.inputValue(), 'C7:C11');
    // promjena ćelije mijenja grafikon; vrste i pravac
    await go('B9'); await page.keyboard.type('10000'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('.tablChart canvas').getAttribute('aria-label').includes('srpanj 18.000'));
    for (const k of ['bar', 'line', 'stack', 'pie', 'dot']) { await dialog.getByLabel('Vrsta grafikona').selectOption(k); await reach(k); assert.equal((await state()).sheets[0].charts[0].k, k); }
    const x = dialog.getByLabel('Vrijednosti x (raspon)'); await x.fill('B7:B11'); await x.press('Enter'); await press(button('Pravac kroz točke')); await page.waitForFunction(() => /y = 1,8x, R² = 1/.test(document.querySelector('.tablChart canvas').getAttribute('aria-label')));
    await dialog.getByLabel('Vrsta grafikona').selectOption('line'); await press(button('Zatvori uređivanje'));

    // PNG, slika u tekstu, .xlsx i ponovno čitanje
    const download = async (l) => { const [d] = await Promise.all([page.waitForEvent('download'), press(l)]); return [d.suggestedFilename(), readFileSync(await d.path())]; };
    const [png, bytes] = await download(button('PNG')); assert.equal(png, 'Prihod, trošak i dobit.png'); assert.equal(bytes.readUInt32BE(16), 2400);
    await press(button('Dodaj u tekst')); await page.waitForFunction(() => /na kraju teksta/.test(['trakaPoruka', 'trakaPotvrda'].map((i) => document.getElementById(i).textContent).join(' ').trim())); assert.equal(await page.evaluate(() => editor.querySelectorAll('[data-fig]').length), 1); assert.equal((await state()).sheets[0].charts[0].f, 1);
    await press(button('Dodaj u tekst')); assert.equal(await page.evaluate(() => editor.querySelectorAll('[data-fig]').length), 1);
    const [, book] = await download(button('Izvezi .xlsx')); const back = await page.evaluate((b) => TablXlsx.read(new Uint8Array(b)).then((q) => q.book.sheets[0].charts.map((g) => [g.k, g.t, g.l, g.s.length])), [...book]); assert.deepEqual(back, [['line', 'Prihod, trošak i dobit', 'B7:B11', 3]]);

    // sortiranje i filtar; poništavanje vraća tablicu
    await go('B7'); await open('Sortiraj i filtriraj'); await reach('Sortiraj i filtriraj'); await press(button('Od većeg prema manjem (Ž do A)')); s = await state();
    assert.deepEqual([7, 8, 11, 12].map((r) => [s.sheets[0].cells['A' + r]].flat()[0]), ['srpanj', 'kolovoz', 'svibanj', 'Ukupno']); assert.match(await alert.textContent(), /Sortirano A6:F11 po stupcu B/);
    await dialog.getByLabel('Prikaži retke gdje je').selectOption('>'); await dialog.getByLabel('Vrijednost', { exact: true }).fill('3.000'); await press(button('Filtriraj')); assert.match(await alert.textContent(), /Vidi se 3 od 5/); assert.deepEqual((await state()).sheets[0].hide, [9, 10]); await reach('Filtar');
    await press(button('Ukloni filtar')); assert.equal((await state()).sheets[0].hide, undefined); await press(dialog.getByRole('button', { name: 'Poništi promjenu' })); assert.deepEqual((await state()).sheets[0].hide, [9, 10]);

    // bez podataka ostaje samo slika grafikona
    const shut = await page.evaluate(async () => { const v = structuredClone(doc.strokes.at(-1)); const w = await Pro10.withoutData(v); return JSON.stringify((w.media || w).state); }); assert.match(shut, /"closed":1/); assert.ok(shut.includes('"g":') && !/B7|SUM|Ukupno|svibanj/.test(shut), shut.slice(0, 400));
    // povratak u bilježnicu, ponovno otvaranje, uklanjanje
    await press(button('U bilježnicu')); await page.waitForTimeout(300); await page.evaluate(() => changeView('text')); await page.waitForTimeout(400); await page.screenshot({ path: join(out, `tablica-tekst-${width}.png`) });
    const [id, last] = await page.evaluate(() => [doc.id, JSON.stringify(doc.strokes.at(-1).media.state)]); await page.waitForTimeout(900); await page.reload(); await waitStorage(page); assert.equal(await page.evaluate((i) => JSON.stringify(docs.get(i).strokes.at(-1).media.state), id), last);
    await page.evaluate((i) => { useDoc(docs.get(i), 'ink'); return startPro10('calc'); }, id); await page.locator('.tablGrid').waitFor(); if (await card.count()) { await press(button('Ukloni')); assert.equal(await card.count(), 0); }
    assert.deepEqual(errors, []); console.log(`${width}x${height}: u redu`);
  } catch (e) { failed++; console.error(`${width}x${height}:`, e.stack || e, errors); await page.screenshot({ path: join(out, `tablica-pad-${width}.png`) }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
if (failed) process.exit(1);
