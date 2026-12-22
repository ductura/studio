#!/usr/bin/env node
// "Moj postupak" u studiju Statika nosača: vlastiti račun za nosač na slici, shema bez reakcija, presude, zapis i bilježnica.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/postupak-statika.mjs (PREGLEDNIK=webkit ili firefox za drugi motor)
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './preglednik.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const browser = await launch(), errors = [], firefox = process.env.PREGLEDNIK === 'firefox';
for (const [width, height, hasTouch] of [[1280, 800, false], [390, 844, true], [320, 640, true], [667, 280, true], [844, 390, true]]) {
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
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('postupak u statici: sve prolazi');
