#!/usr/bin/env node
// "Moj postupak" u studiju Statika nosača: vlastiti račun za nosač na slici, shema bez reakcija, presude, zapis i bilježnica.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/postupak-statika.mjs (PREGLEDNIK=webkit ili firefox za drugi motor)
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './preglednik.mjs';
import { waitStorage } from './podaci-pomocno.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const browser = await launch(), errors = [], firefox = process.env.PREGLEDNIK === 'firefox';
for (const [width, height, hasTouch] of [[1280, 800, false], [390, 844, true], [320, 640, true], [667, 280, true], [844, 390, true]]) {
  if (process.env.DIO && !process.env.DIO.split(',').includes(String(width))) continue; // DIO=390,320: samo te širine
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch, ...(firefox || !hasTouch ? {} : { isMobile: true }) })).newPage();
  page.on('pageerror', (e) => errors.push(width + ': ' + e.stack));
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForFunction(() => typeof startPro10 === 'function');
  const requests = []; page.on('request', (q) => { if (/^https?:/.test(q.url())) requests.push(q.url()); });
  await page.evaluate(() => startPro10('beams'));
  const press = (l) => (hasTouch ? l.tap() : l.click());
  const button = (name) => page.locator('#contents').getByRole('button', { name, exact: true }), line = (n) => page.getByRole('textbox', { name: 'Redak ' + n, exact: true });
  const verdicts = page.locator('.mat14verdict'), status = page.locator('.mat14work [role=status]');
  const says = async (l, re) => { for (let i = 0; i < 100; i++) { if (re.test(await l.innerText())) return; await page.waitForTimeout(50); } assert.match(await l.innerText(), re); };
  const state = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'beams').at(-1).media.state);
  const fits = async (what) => assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth <= d.clientWidth; }), `${width}: vodoravni pomak, ${what}`);
  const shot = async (name, l) => { if (!process.env.SNIMKE) return; await l.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.screenshot({ path: join(process.env.SNIMKE, `statika-${width}-${name}.png`) }); };

  // prosta greda iz primjera: otvaranje kartice skriva reakcije na shemi
  await page.getByLabel('Primjer', { exact: true }).selectOption({ label: 'Prosta greda' });
  await press(button('Moj postupak')); await line(1).waitFor();
  assert.deepEqual(await state().then((s) => [s.show, s.blind]), [0, true]);
  assert.equal(await button('Reakcije').getAttribute('aria-pressed'), 'false');
  await fits('prazan postupak'); await shot('prazno', line(1));

  // primjer s pogreškom: jednadžba momenata nije točna, a kasniji reci kažu o čemu ovise
  await page.getByLabel('Primjer s pogreškom').selectOption({ label: 'Reakcije proste grede' });
  await line(7).waitFor(); await press(button('Provjeri postupak'));
  await says(status, /Prvi redak koji nije točan je 2\. redak/);
  await says(page.locator('.mat14work'), /F = 12 kN dolje na 2 m od A/); // udaljenost sile ne piše na slici
  // prvi pogrešan redak je vidljiv, a ne ispod slike
  const seen = await page.evaluate(() => { const li = document.querySelectorAll('.mat14lines li')[1], r = li.querySelector('input').getBoundingClientRect(), top = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return li.contains(top); });
  assert.ok(seen, 'pogrešan redak nije prekriven');
  await says(verdicts.nth(0), /Točno/); await says(verdicts.nth(1), /Nije točno/);
  await says(verdicts.nth(3), /Ovisi o ranijoj pogrešci.*B_y iz 3\. retka.*Ispravi najprije 2\. redak/s);
  assert.doesNotMatch(await page.locator('.mat14lines').innerText(), /34|38/, 'točne reakcije se ne otkrivaju');
  await shot('presude', verdicts.nth(1));
  await press(button('Uputa, redak 2')); await press(button('Pravilo, redak 2'));
  await fits('presude'); await shot('ovisnost', verdicts.nth(3));
  // čitljivost na tamnoj i svijetloj podlozi: svaki tekst u postupku ima omjer barem 4,5 : 1
  for (const light of [false, true]) {
    const was = await page.evaluate((on) => { const q = document.body.classList.contains('light'); document.body.classList.toggle('light', on); return q; }, light); await page.waitForTimeout(350);
    const faint = await page.evaluate(() => {
      const rgb = (c) => (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number), lum = (c) => c.slice(0, 3).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const back = (e) => { const layers = []; for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor), a = c[3] ?? 1; if (a) layers.push([c, a]); if (a === 1) break; } return layers.reverse().reduce((b, [c, a]) => b.map((v, i) => v * (1 - a) + c[i] * a), [0, 0, 0]); };
      return [...document.querySelectorAll('.mat14work :is(h3,p,span,strong,button,select,input,summary,label)')].filter((e) => e.offsetWidth && !e.disabled && (e.value || [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))).map((e) => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(back(e)); return [(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), (e.value || e.textContent).slice(0, 30)]; }).filter((q) => q[0] < 4.5);
    });
    assert.deepEqual(faint, [], `${width}: kontrast, ${light ? 'svijetla' : 'tamna'} podloga`); if (light) await shot('svijetlo', verdicts.nth(3));
    await page.evaluate((on) => document.body.classList.toggle('light', on), was);
  }

  // ispravak prvog pogrešnog retka i svega iza njega
  for (const [i, t] of ['ΣF_x = 0: A_x = 0', 'ΣM_A = 0: 6·B_y − 60·3 − 12·2 = 0', 'B_y = 204/6 = 34 kN', 'ΣF_y = 0: A_y + 34 − 60 − 12 = 0', 'A_y = 38 kN', 'V(x) = 38 − 10x za 0 ≤ x ≤ 2', 'M(2) = 38·2 − 10·2·1 = 56 kNm'].entries()) await line(i + 1).fill(t);
  assert.match(await status.innerText(), /ponovno/); assert.equal(await verdicts.nth(3).innerText(), '');
  await press(button('Provjeri postupak')); await says(status, /Svi koraci slijede/);
  await line(7).press('Enter'); await page.keyboard.type('σ_max = 5 MPa'); await page.keyboard.press('Control+Enter');
  await says(verdicts.nth(7), /Nije točno.*veći/s);

  // dodir crteža ne zatvara postupak i ne briše presude; reakcije se mogu pokazati i ponovno sakriti
  const view = page.locator('.proView10 canvas').first(); await view.scrollIntoViewIfNeeded(); const b = await view.boundingBox();
  if (hasTouch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await says(verdicts.nth(7), /Nije točno/);
  for (const hidden of [false, true]) { await press(button('Reakcije')); await page.waitForFunction((h) => doc.strokes.filter((s) => s.media?.mode === 'beams').at(-1).media.state.blind === h, hidden); }
  await says(verdicts.nth(7), /Nije točno/);

  // tipke za znakove i ciljevi za prst
  await line(8).fill('W = 557'); await press(button('cm³')); await page.waitForFunction(() => document.querySelectorAll('.mat14row input')[7].value === 'W = 557 cm³');
  await page.waitForFunction(() => doc.strokes.filter((q) => q.media?.mode === 'beams').at(-1).media.state.steps[7] === 'W = 557 cm³'); // i znak s tipke se sprema
  const low = await page.evaluate((min) => [...document.querySelectorAll('.mat14work :is(button,select,summary,input)')].filter((q) => q.offsetHeight < min).map((q) => q.textContent || q.getAttribute('aria-label')), hasTouch ? 40 : 24);
  assert.deepEqual(low, []);

  // zapis: samo reci, bez presuda; postupak u tekstu bilježnice; povratak na karticu
  await line(8).press('Control+Enter'); await says(status, /Svi koraci slijede/);
  const s = await state();
  assert.equal(s.steps.length, 8); assert.ok(!JSON.stringify(s).includes('Točno'));
  assert.ok(await page.evaluate((q) => Pro10.valid('beams', q), s));
  await press(button('Postupak u bilježnicu'));
  await page.waitForFunction(() => /moj postupak/.test(editor.textContent));
  assert.deepEqual(await page.evaluate(() => [...[...editor.querySelectorAll('ol')].at(-1).children].map((q) => q.textContent)), s.steps);
  await press(button('Elementi')); await page.getByLabel('Primjer', { exact: true }).waitFor(); await press(button('Moj postupak')); await line(8).waitFor();
  assert.equal(await line(8).inputValue(), 'W = 557 cm³');
  await fits('na kraju'); await shot('kraj', button('Postupak u bilježnicu'));
  assert.deepEqual(requests, [], 'nema mrežnih zahtjeva');
  console.log(`${width}x${height}: prolazi`);
  // poništavanje vraća prošli redak, a spremljen rad nakon ponovnog učitavanja otvara se na postupku
  await line(8).fill('W = 558 cm³'); await line(8).press('Tab'); await page.waitForFunction(() => doc.strokes.filter((q) => q.media?.mode === 'beams').at(-1).media.state.steps[7] === 'W = 558 cm³');
  await press(page.getByRole('button', { name: 'Poništi promjenu' })); await page.waitForFunction(() => document.querySelectorAll('.mat14row input')[7]?.value === 'W = 557 cm³');
  const name = await page.evaluate(() => doc.name); await page.waitForTimeout(1200);
  await page.reload(); await waitStorage(page);
  await page.evaluate((n) => { const d = [...docs.values()].find((q) => q.name === n); openPro10('beams', d); }, name);
  await line(8).waitFor(); assert.equal(await line(8).inputValue(), 'W = 557 cm³');
  assert.deepEqual(await state().then((q) => [q.show, q.blind]), [0, true]);

  // paket za Ducturu: reci postupka kao tekst, nacrt bez reakcija kao slika sa stanjem studija
  if (width === 390) {
    await page.evaluate(() => izvoz12(doc)); await page.locator('.izList12 input').first().waitFor();
    for (const q of await page.locator('.izList12 input').all()) await q.check();
    const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spremi paket' }).click()]);
    const pack = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return { ok: r.ok, text: JSON.stringify(r.blocks), kinds: r.blocks.map((q) => q.kind).sort() }; }, [...readFileSync(await saved.path())]);
    // ispis (PDF): popis redaka; nacrti iz studija ne ulaze u ispis bilješke ni u jednom studiju
    const print = await page.evaluate(() => { close(); Ux13.buildPrint(); const h = document.getElementById('print13'); return [h.textContent.includes('W = 557 cm³')]; });
    assert.deepEqual(print, [true]);
    assert.ok(pack.ok); assert.deepEqual(pack.kinds, ['image', 'text']); assert.ok(pack.text.includes('W = 557 cm³') && pack.text.includes('"blind":true')); assert.ok(!pack.text.includes('Nije točno'));
  }

  // pretraga na početnoj nudi prazan postupak
  await page.evaluate(() => home11('all')); await page.getByLabel('Pretraži projekte').fill('pogriješio');
  await press(page.getByRole('button', { name: 'Gdje sam pogriješio? Statika', exact: true })); await line(1).waitFor();
  assert.equal(await line(1).inputValue(), ''); assert.deepEqual(await state().then((q) => [q.show, q.blind]), [0, true]);
  await fits('iz pretrage'); await shot('trazi', line(1));

  // gumb za provjeru miruje kad polje izgubi žarište, a jedan dodir je dovoljan
  await press(line(1)); await page.keyboard.type('A_x = 0'); await page.waitForTimeout(500);
  await button('Provjeri postupak').evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  await page.evaluate(() => { window.moved = []; for (const t of ['pointerdown', 'click']) document.addEventListener(t, () => moved.push(document.querySelector('.mat14main').getBoundingClientRect().y), true); });
  await press(button('Provjeri postupak')); await says(verdicts.nth(0), /Točno/);
  const at = await page.evaluate(() => moved); assert.ok(at.length === 2 && Math.abs(at[0] - at[1]) < 1, `${width}: gumb miruje, ${at}`);
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('postupak u statici: sve prolazi');
