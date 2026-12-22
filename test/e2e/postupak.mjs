#!/usr/bin/env node
// "Gdje sam pogriješio?" (Moj postupak) u studiju Matematika: unos redaka, presude, upute po razinama, tipkovnica i dodir, bez mreže.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/postupak.mjs (PREGLEDNIK=webkit ili firefox za drugi motor)
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch, PREGLEDNIK } from './preglednik.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const browser = await launch();
const errors = [];
// DIO=1,390 pokreće samo prvi (1) ili drugi (2) dio i, po želji, samo zadane širine; bez njega ide sve
const part = (process.env.DIO || '').split(',').filter(Boolean).map(Number), wanted = (n, w) => !part.length || part[0] === n && (part.length < 2 || part.includes(w, 1));
for (const [width, height, hasTouch] of [[1280, 900, false], [390, 844, true], [320, 640, true], [740, 330, true]]) {
  if (!wanted(1, width)) continue;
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
  assert.equal(await verdicts.nth(1).evaluate((e) => { const s = getComputedStyle(e); return new Set(['Top', 'Right', 'Bottom', 'Left'].map((k) => s[`border${k}Width`] + s[`border${k}Color`])).size; }), 1, 'rub presude je jednak sa svih strana');
  // riječ između dvije jednadžbe ima razmak s obje strane, mjereno na zaslonu
  const gaps = await page.locator('.mat14lines .mat14formula').nth(1).evaluate((e) => { const w = e.querySelector('mtext'), r = document.createRange(); r.setStart(w.firstChild, 1); r.setEnd(w.firstChild, 4); const m = r.getBoundingClientRect(), a = w.previousElementSibling.getBoundingClientRect(), b = w.nextElementSibling.getBoundingClientRect(); return [r.toString(), m.left - a.right, b.left - m.right]; });
  assert.equal(gaps[0], 'ili'); assert.ok(gaps[1] > 2 && gaps[2] > 2, `${width}: razmak oko „ili”: ${gaps}`);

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
// put studenta na mobitelu, od početne stranice: pretraga nalazi alat, prvi dodir na „Provjeri postupak” radi i kad je polje još u žarištu
// (gumb se pri izlasku iz polja ne smije pomaknuti), svi su znakovi na zaslonu, a ništa se ne ponavlja i nije odrezano
const phone = PREGLEDNIK === 'firefox' ? {} : { isMobile: true };
for (const [width, height, touch] of [[320, 640, true], [390, 844, true], [667, 280, true], [844, 390, true], [1280, 800, false]]) {
  if (!wanted(2, width)) continue;
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, ...(touch ? phone : {}) })).newPage();
  page.on('pageerror', (e) => errors.push(width + ': ' + e.stack));
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForFunction(() => typeof home11 === 'function' && typeof startPro10 === 'function');
  const press = (l) => (touch ? l.tap() : l.click()), line = (n) => page.getByRole('textbox', { name: 'Redak ' + n, exact: true }), task = page.getByRole('textbox', { name: 'Zadatak' });
  const result = () => page.waitForFunction(() => { const t = document.querySelector('.mat14work [role=status]').innerText; return t && !/Provjeravam|ponovno/.test(t); });
  await page.evaluate(() => home11());
  const find = page.getByLabel('Pretraži projekte'), tool = page.getByRole('button', { name: 'Gdje sam pogriješio?', exact: true });
  for (const word of ['pogriješio', 'postupak', 'provjera']) { await find.fill(word); await tool.waitFor(); }
  await find.fill('vektor'); assert.equal(await tool.count(), 0);
  await find.fill('pogriješio'); await press(tool); await task.waitFor();
  assert.ok(await page.getByRole('heading', { name: 'Gdje sam pogriješio?' }).isVisible(), 'naziv je na zaslonu');

  // polje se nakon žarišta dovodi u vidljivi dio (pristup13.js, 320 ms), pa se čeka da se stranica smiri; gumb se nakon toga ne smije pomaknuti
  const calm = () => page.evaluate(async () => { const d = document.getElementById('dialog'); let last = -1, n = 0; for (let i = 0; i < 200 && n < 14; i++) { n = d.scrollTop === last ? n + 1 : 0; last = d.scrollTop; await new Promise((r) => setTimeout(r, 30)); } });
  await press(task); await page.keyboard.type('5x - 3 = 2x + 9'); await calm(); await press(line(1)); await page.keyboard.type('5x + 2x = 9 + 3');
  const main = page.locator('.mat14main'), top = () => main.evaluate((e) => e.getBoundingClientRect().y);
  for (const more of [false, true]) {
    if (more) { await calm(); await press(line(1)); await calm(); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.type('7x = 12'); await page.keyboard.press('Enter'); await page.keyboard.type('x = 12/7'); }
    for (const block of ['center', 'end']) {
      await line(1).evaluate((e) => e.focus()); await page.keyboard.press('End'); await page.keyboard.type(' '); await calm();
      await main.evaluate((e, b) => e.scrollIntoView({ block: b }), block); await calm();
      const y = await top(); await page.evaluate(() => { document.activeElement.blur(); document.body.offsetHeight; }); await page.waitForTimeout(60);
      assert.ok(Math.abs((await top()) - y) < 1, `${width}: gumb se pri izlasku iz polja pomaknuo za ${(await top()) - y}`);
      await line(1).evaluate((e) => e.focus({ preventScroll: true })); await page.keyboard.type(' '); await calm(); await main.evaluate((e, b) => e.scrollIntoView({ block: b }), block); await calm();
      assert.ok(await line(1).evaluate((e) => e === document.activeElement), 'polje je još u žarištu');
      await page.evaluate(() => { window.moved = []; for (const t of ['pointerdown', 'pointerup', 'click']) document.addEventListener(t, () => moved.push(document.querySelector('.mat14main').getBoundingClientRect().y), true); });
      // jedan dodir na mjesto na kojem gumb jest, bez ponavljanja i pomicanja koje radi Playwright
      const r = await main.boundingBox(); await (touch ? page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2) : page.mouse.click(r.x + r.width / 2, r.y + r.height / 2));
      await result(); assert.match(await page.locator('.mat14work [role=status]').innerText(), /Prvi redak koji ne slijedi je 1\. redak/, `${width}: prvi dodir`);
      const at = await page.evaluate(() => moved.slice(0, 3)); assert.ok(at.length === 3 && Math.max(...at) - Math.min(...at) < 1, `${width}: gumb miruje od dodira do klika, ${at}`);
    }
  }
  // brz dodir odmah nakon žarišta: odgođeni pomak na polje ne stiže između dodira i klika
  if (touch) {
    await calm(); await page.evaluate(() => { document.activeElement.blur(); document.querySelector('.mat14row input').focus({ preventScroll: true }); document.querySelector('.mat14main').scrollIntoView({ block: 'center' }); });
    await main.dispatchEvent('pointerdown'); const y = await top(); await page.waitForTimeout(500);
    assert.ok(Math.abs((await top()) - y) < 1, `${width}: stranica se pomaknula pod prstom`); await main.dispatchEvent('pointercancel');
  }
  assert.equal(await page.evaluate(() => doc.name), 'Moj postupak', 'spremljeni rad ima naziv');

  // interval s tipkovnice i znakovi
  await task.fill('2x > 6'); await line(1).fill('x > 3'); await line(2).fill('x ∈ <3, ∞>'); await line(3).fill('x ∈ '); await press(page.getByRole('button', { name: '⟨ ⟩', exact: true }));
  await page.keyboard.type('3; '); await press(page.getByRole('button', { name: '∞', exact: true })); assert.equal(await line(3).inputValue(), 'x ∈ ⟨3; ∞⟩');
  await press(main); await result();
  assert.match(await page.locator('.mat14work [role=status]').innerText(), /Svi koraci slijede/);
  assert.doesNotMatch(await page.locator('.mat14lines').innerText(), /Slijedi\W+Slijedi/, 'riječ se ne ponavlja');
  const seen = await page.evaluate((min) => {
    const w = document.documentElement.clientWidth, keys = [...document.querySelectorAll('.mat14work .mat14keys button')];
    const s = [...document.querySelectorAll('.mat14work select')].map((e) => { const c = document.createElement('canvas').getContext('2d'), q = getComputedStyle(e); c.font = q.font; return Math.max(...[...e.options].map((o) => c.measureText(o.text).width)) + parseFloat(q.paddingLeft) + parseFloat(q.paddingRight) - e.clientWidth; });
    return { keys: keys.length, off: keys.filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > w || b.offsetWidth < min || b.offsetHeight < min; }).map((b) => b.textContent), cut: s.filter((d) => d > 0), wide: document.getElementById('dialog').scrollWidth - document.getElementById('dialog').clientWidth };
  }, touch ? 40 : 32); // mišem i niže tipke
  assert.deepEqual(seen, { keys: 20, off: [], cut: [], wide: 0 }, `${width}: znakovi i popisi`);
  if (process.env.SNIMKE) for (const [i, sel] of ['.mat14work h3', '.mat14lines', '.mat14keys'].entries()) { await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.screenshot({ path: join(process.env.SNIMKE, `upis-${width}-${i}.png`) }); }
  if (process.env.SNIMKE) { await page.evaluate(() => home11()); await find.fill('provjera'); await page.screenshot({ path: join(process.env.SNIMKE, `trazi-${width}.png`) }); }
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('postupak: sve prolazi');
