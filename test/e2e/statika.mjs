#!/usr/bin/env node
// Statika nosača u pravom pregledniku: crtanje grede dodirom ili mišem, isti zadatak samo tipkovnicom, labilna konstrukcija,
// poništavanje, presjek, izvoz i rezultati u tekstu. Tri širine; brojke se uspoređuju s wL²/8 i wL/2.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/statika.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = 0;
for (const [name, viewport] of [['320', { width: 320, height: 640 }], ['390', { width: 390, height: 844 }], ['1280', { width: 1280, height: 850 }]]) {
  const touch = viewport.width < 500;
  const ctx = await browser.newContext({ viewport, hasTouch: touch, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
    await page.waitForFunction(() => typeof startPro10 === 'function');
    await page.waitForTimeout(800);
    await page.evaluate(() => startPro10('beams'));
    await page.waitForSelector('.stkTabs');
    const button = (t) => page.locator('#contents').getByRole('button', { name: t, exact: true }).first();
    const canvas = page.locator('.proView10 canvas').first();
    // Prazna ploča ima lijevi donji kut u (−1, −2) i širinu 12 m, dakle 50 točaka kanvasa po metru.
    const at = async (x, y) => {
      await canvas.scrollIntoViewIfNeeded();
      const b = await canvas.boundingBox(), k = b.width / 600;
      return [b.x + (x + 1) * 50 * k, b.y + (334 - (y + 2) * 50) * k];
    };
    const tap = async (x, y) => { const p = await at(x, y); if (touch) await page.touchscreen.tap(...p); else await page.mouse.click(...p); await page.waitForTimeout(80); };
    const field = (t) => page.locator('#contents').getByLabel(t, { exact: true });
    const cell = async (row, i) => (await page.locator('.stkTable tr', { has: page.locator('th[scope=row]', { hasText: row }) }).first().locator('td').nth(i).textContent()).trim();
    const results = async () => { await button('Rezultati').click(); return [await cell('Ay', 0), await cell('By', 0), await cell('AB', 3)]; };

    // 0. Naziv rada prati primjer, ali naziv koji je upisao student ostaje. Tablica okvira stane u ploču, na 320 px piše da se pomiče.
    const title = async () => { const [shown, saved] = await page.evaluate(() => [document.querySelector('.proName10 strong').textContent, doc.name]); assert.equal(shown, saved); return saved; };
    assert.equal(await title(), 'Greda s prepustom');
    await field('Primjer').selectOption({ label: 'Upeti okvir s vjetrom' });
    assert.equal(await title(), 'Upeti okvir s vjetrom');
    await button('Rezultati').click();
    const wide = await page.locator('.stkTable').evaluateAll((all) => all.some((t) => t.scrollWidth > t.clientWidth + 1));
    assert.equal(await page.locator('.stkMoreCols').count(), wide ? 1 : 0);
    if (viewport.width > 320) assert.equal(wide, false, 'zadnji stupac je odrezan');
    await page.locator('.stkTable').nth(1).scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `statika_${name}_okvir.png`) });
    await page.evaluate(() => { doc.name = 'Moj zadatak 3'; });
    await button('Elementi').click(); await field('Primjer').selectOption({ label: 'Prosta greda' });
    assert.equal(await page.evaluate(() => doc.name), 'Moj zadatak 3');
    await page.evaluate(() => { doc.name = 'Prosta greda (2)'; });

    // 1. Greda od 6 m prstom ili mišem, q = 5 kN/m: A = B = 15 kN, M = 22,5 kNm.
    await button('Očisti ploču').click(); await button('Uklopi cijelu konstrukciju').click();
    assert.equal(await title(), 'Novi nosač');
    await button('Štap').click(); await tap(0, 0); await tap(6, 0); await tap(6, 0);
    await button('Rezultati').click();
    assert.match(await page.locator('.stkBad').textContent(), /Labilna konstrukcija/, 'greda bez oslonaca');
    assert.equal(await page.locator('.stkTable').count(), 0, 'labilna konstrukcija nema brojeva');
    await button('Oslonac').click(); await tap(0, 0); await tap(6, 0); await tap(6, 0);
    await button('Opterećenje').click(); await tap(3, 0);
    assert.deepEqual(await results(), ['15', '15', '22,5']);
    await page.screenshot({ path: join(out, `statika_${name}_greda.png`) });

    // 2. Poništi i ponovi: bez opterećenja pa opet s njim.
    await page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first().click();
    assert.equal((await results())[0], '0');
    await page.getByRole('button', { name: 'Ponovi promjenu', exact: true }).first().click();
    assert.equal((await results())[0], '15');

    // 3. Povlačenje čvora B na 8 m: opterećenje i dalje pokriva cijelu gredu, M = 5 · 64 / 8 = 40 kNm.
    await button('Shema').click(); await button('Odaberi').click();
    const [a, b] = [await at(6, 0), await at(8, 0)];
    if (touch) {
      const cdp = await ctx.newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      await send('touchStart', a); for (let i = 1; i <= 8; i++) await send('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1]]); await send('touchEnd');
    } else { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 8 }); await page.mouse.up(); }
    await page.waitForTimeout(100);
    assert.deepEqual(await results(), ['20', '20', '40']);

    // 4. Isti zadatak samo tipkovnicom: dva čvora, štap, oslonci i opterećenje poljima.
    await button('Očisti ploču').focus(); await page.keyboard.press('Enter');
    await button('Elementi').focus(); await page.keyboard.press('Enter');
    const type = async (label, v) => { await field(label).focus(); await page.keyboard.press('Control+A'); await page.keyboard.type(String(v)); await page.keyboard.press('Tab'); };
    const press = async (t) => { await button(t).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(60); };
    const more = async () => { if (!await page.locator('.stkMore').evaluate((d) => d.open)) { await page.locator('.stkMore summary').focus(); await page.keyboard.press('Enter'); } };
    await more(); await press('Dodaj čvor'); await field('Oslonac').selectOption('2');
    await more(); await type('x novog čvora (m)', 4); await press('Dodaj čvor'); await field('Oslonac').selectOption('3');
    await more(); await press('Dodaj štap');
    await field('Element').selectOption({ label: 'Štap AB' }); await press('+ Opterećenje q');
    await type('q na početku (kN/m)', 10); await type('q na kraju (kN/m)', 10);
    assert.deepEqual(await results(), ['20', '20', '20']);

    // 5. Postupak s uvrštenim brojevima i napomena.
    await button('Postupak').click();
    const work = await page.locator('.proRight10').textContent();
    assert.match(work, /ΣMA = 0/); assert.match(work, /nisu dokaz nosivosti/);

    // 6. Presjek: pravokutnik 120/200, M s nosača 20 kNm, σ = M/W = 25 MPa.
    await button('Presjek').click(); await field('Gotov oblik').selectOption({ label: 'Pravokutnik' });
    await button('Uzmi najveći M s nosača').click();
    assert.match(await page.locator('.proRight10').textContent(), /= 25 MPa/);
    await page.screenshot({ path: join(out, `statika_${name}_presjek.png`) });

    // 7. Izvoz i tekst u bilježnici.
    await button('Rezultati').click();
    const [csv] = await Promise.all([page.waitForEvent('download'), button('Izvezi CSV').click()]);
    assert.match(readFileSync(await csv.path(), 'utf8'), /Ay;20;kN/);
    const [png] = await Promise.all([page.waitForEvent('download'), button('Izvezi PNG').click()]);
    assert.equal(readFileSync(await png.path()).readUInt32BE(16), 2400);
    await button('Tablica u bilježnicu').click();
    await page.waitForFunction(() => document.getElementById('editor').textContent.includes('Statika nosača: rezultati'));
    const note = await page.evaluate(() => ({ html: document.getElementById('editor').innerHTML, safe: Draft.safe(doc.body) === doc.body, ok: !!Papers.validate(JSON.parse(JSON.stringify(doc))) }));
    assert.match(note.html, /Ay = 20 kN/); assert.match(note.html, /data-fig/); assert.ok(note.safe, 'tekst prolazi čišćenje'); assert.ok(note.ok, 'zapis je valjan');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'vodoravni pomak stranice');
    assert.deepEqual(errors, []);
    console.log(`statika ${name}: ok`);
  } catch (e) { failed++; console.error(`statika ${name}: PAD`, e, errors); await page.screenshot({ path: join(out, `statika_${name}_pad.png`) }); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
