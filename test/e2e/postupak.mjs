#!/usr/bin/env node
// "Moj postupak" u studiju Matematika: unos redaka, presude, upute po razinama, tipkovnica i dodir, bez mreže.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/postupak.mjs (PREGLEDNIK=webkit ili firefox za drugi motor)
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './preglednik.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const browser = await launch();
const errors = [];
for (const [width, height, hasTouch] of [[1280, 900, false], [390, 844, true], [320, 640, true], [740, 330, true]]) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch })).newPage();
  page.on('pageerror', (e) => errors.push(width + ': ' + e.stack));
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForFunction(() => typeof startPro10 === 'function');
  const requests = []; page.on('request', (q) => { if (/^https?:/.test(q.url())) requests.push(q.url()); });
  await page.evaluate(() => startPro10('math'));
  const press = (l) => (hasTouch ? l.tap() : l.click());
  const button = (name) => page.getByRole('button', { name, exact: true }), line = (n) => page.getByRole('textbox', { name: 'Redak ' + n, exact: true });
  const verdicts = page.locator('.mat14verdict'), status = page.locator('.mat14work [role=status]');
  // klik nakon dodira u WebKitu stiže malo kasnije, pa se tekst čeka
  const says = async (l, re) => { for (let i = 0; i < 100; i++) { if (re.test(await l.innerText())) return; await page.waitForTimeout(50); } assert.match(await l.innerText(), re); };
  const saved = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'math').at(-1).media.state.racun);
  const tight = async (what) => assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth <= d.clientWidth; }), `${width}: vodoravni pomak, ${what}`);
  await press(button('Moj postupak'));
  await page.getByRole('textbox', { name: 'Zadatak' }).waitFor();

  // unos tipkovnicom: Enter otvara novi redak, Ctrl+Enter provjerava
  await page.getByRole('textbox', { name: 'Zadatak' }).fill('x^2 = 6x');
  await line(1).fill('x^2 - 6x = 0'); await line(1).press('Enter');
  assert.ok(await line(2).evaluate((e) => e === document.activeElement), 'žarište je u novom retku');
  await page.keyboard.type('x = 6'); await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => /2\. redak/.test(document.querySelector('.mat14work [role=status]').innerText));
  assert.match(await verdicts.nth(0).innerText(), /Slijedi/);
  assert.match(await verdicts.nth(1).innerText(), /Ne slijedi/);
  assert.doesNotMatch(await verdicts.nth(1).innerText(), /x = 0/, 'rješenje se ne otkriva bez traženja');
  await tight('presude');
  // na položenom mobitelu reci imaju cijelu širinu, bez prazne lijeve polovice
  if (height < 500) assert.ok(await page.locator('.mat14work').evaluate((e) => e.getBoundingClientRect().width) > width * .9, 'reci preko cijele širine');

  // upute se otvaraju jedna po jedna
  await press(button('Uputa, redak 2'));
  await says(verdicts.nth(1), /sva rješenja/);
  await press(button('Protuprimjer (otkriva rješenje), redak 2'));
  await says(verdicts.nth(1), /x = 0/);

  // promjena retka briše staru presudu, a ispravljen postupak prolazi
  await line(2).fill('x = 0 ili x = 6');
  assert.equal(await verdicts.nth(1).innerText(), '');
  assert.match(await status.innerText(), /ponovno/);
  await press(button('Provjeri postupak'));
  await page.waitForFunction(() => /Svi koraci slijede/.test(document.querySelector('.mat14work [role=status]').innerText));
  assert.match(await verdicts.nth(1).innerText(), /Provjereno/, 'piše na čemu presuda počiva');

  // redak koji se ne može pročitati nije pogrešan
  await line(1).fill('x^2 - 6x = = 0'); await press(button('Provjeri postupak'));
  await page.waitForFunction(() => /Ne može se provjeriti/.test(document.querySelector('.mat14verdict').innerText));

  // uvjet se traži uz sam redak i ondje se može upisati
  await page.getByLabel('Vrsta zadatka').selectOption({ label: 'Pojednostavljenje izraza' });
  await page.getByRole('textbox', { name: 'Zadatak' }).fill('√(x^2)'); await line(1).fill('x'); await line(2).fill('');
  await press(button('Provjeri postupak'));
  const near = page.getByRole('textbox', { name: 'Uvjeti, uz redak 1', exact: true });
  await near.waitFor(); await near.fill('x > 0'); await near.press('Enter');
  await page.waitForFunction(() => /Svi koraci slijede/.test(document.querySelector('.mat14work [role=status]').innerText));
  assert.equal((await saved()).steps.given, 'x > 0');

  // tipke s matematičkim znakovima, ciljevi za prst (offsetHeight: pritisnuta tipka se nakratko smanji; 40 px na najnižim zaslonima, access.css) i brisanje praznog retka
  await line(2).fill('x'); await press(button('±')); await page.waitForFunction(() => document.querySelectorAll('.mat14row input')[1].value === 'x±');
  const small = await page.evaluate(() => [...document.querySelectorAll('.mat14work button')].filter((b) => b.offsetWidth < 24 || b.offsetHeight < 24).map((b) => b.textContent));
  assert.deepEqual(small, []);
  if (hasTouch) assert.deepEqual(await page.evaluate((min) => [...document.querySelectorAll('.mat14work button')].filter((b) => b.offsetHeight < min).map((b) => b.textContent), height <= 370 ? 40 : 44), []);
  await line(2).fill(''); await line(2).press('Backspace'); assert.equal(await line(2).count(), 0);

  // provjera radi u radniku: dugačka provjera ne zaustavlja stranicu, a izmjena retka je odbacuje
  if (width === 390) {
    await page.getByLabel('Vrsta zadatka').selectOption({ label: 'Jednadžba ili nejednadžba' });
    await page.getByRole('textbox', { name: 'Zadatak' }).fill('√(x + 4) = x'); await line(1).fill('x = 13/10+√(17)/2');
    const used = await page.evaluate(async () => {
      const real = Koraci14.check; let here = 0, gap = 0, last = performance.now(), on = true; Koraci14.check = (...a) => { here++; return real(...a); };
      (function beat() { const t = performance.now(); gap = Math.max(gap, t - last); last = t; if (on) setTimeout(beat, 0); })();
      [...document.querySelectorAll('.mat14work button')].find((b) => b.textContent === 'Provjeri postupak').click();
      while (!/1\. redak/.test(document.querySelector('.mat14work [role=status]').innerText)) await new Promise((r) => setTimeout(r, 5));
      on = false; Koraci14.check = real; return { here, gap };
    });
    assert.equal(used.here, 0, 'provjera nije na glavnoj niti');
    console.log(`najdulji zastoj stranice tijekom provjere: ${Math.round(used.gap)} ms`);
    await page.evaluate(() => { [...document.querySelectorAll('.mat14work button')].find((b) => b.textContent === 'Provjeri postupak').click(); const f = document.querySelector('.mat14row input'); f.value = 'x = 4'; f.oninput(); });
    await page.waitForTimeout(1500);
    assert.match(await status.innerText(), /promijenjen/, 'stara provjera ne upisuje presudu'); assert.equal(await verdicts.nth(0).innerText(), '');
  }

  // primjer; sprema se samo upisano, bez presude; ponovno otvaranje čuva postupak
  await page.getByLabel('Primjer s pogreškom').selectOption({ label: 'Određeni integral' });
  await press(button('Provjeri postupak'));
  await page.waitForFunction(() => /2\. redak/.test(document.querySelector('.mat14work [role=status]').innerText));
  await press(button('Uputa, redak 2')); await press(button('Pravilo, redak 2'));
  await says(verdicts.nth(1), /Minus ispred zagrade/);
  assert.match(await verdicts.nth(2).innerText(), /raniji redak/);
  await tight('primjer');
  if (process.env.SNIMKE) for (const [i, sel] of ['.mat14tabs', '.mat14lines', '.proView10'].entries()) { await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.screenshot({ path: join(process.env.SNIMKE, `postupak-${width}-${i + 1}.png`) }); }
  const r = await saved();
  assert.deepEqual(Object.keys(r.steps).sort(), ['given', 'kind', 'lines', 'task']);
  assert.ok(await page.evaluate(() => Racun14.valid(doc.strokes.filter((s) => s.media?.mode === 'math').at(-1).media.state.racun)));
  await press(button('Graf')); await page.getByRole('textbox', { name: 'Izraz f', exact: true }).waitFor();
  await press(button('Moj postupak')); await line(3).waitFor(); assert.equal(await line(3).inputValue(), '14/3');
  assert.deepEqual(requests, [], 'nema mrežnih zahtjeva');
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('postupak: sve prolazi');
