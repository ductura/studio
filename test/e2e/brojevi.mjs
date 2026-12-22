#!/usr/bin/env node
// Brojčana polja u Statici, Električnom krugu i Planu radionice, pravim tipkama, uz preglednik na engleskom i na hrvatskom:
// "0,5" mora biti 0,5 (type=number je na engleskom davao 5), nečitljiv unos ostaje u polju, a spremljena vrijednost ista.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/brojevi.mjs
import { launch, file, out, PREGLEDNIK } from './podaci-pomocno.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

mkdirSync(out, { recursive: true });

let failed = 0;
for (const [locale, viewport] of [['en-US', { width: 1280, height: 800 }], ['hr-HR', { width: 390, height: 844 }]]) {
  // type=number followed the language of the browser itself, not only of the page, so each language gets its own browser.
  // LANGUAGE sets that language; the context `locale` sets navigator.language.
  const browser = await launch(null, PREGLEDNIK === 'chromium'
    ? { args: ['--no-sandbox', '--lang=' + locale], env: { ...process.env, LANGUAGE: locale.replace('-', '_'), LANG: locale.replace('-', '_') + '.UTF-8' } } : {});
  const chromium = PREGLEDNIK === 'chromium';
  const ctx = await browser.newContext({ locale, viewport, hasTouch: viewport.width < 500 });
  const open = async (key) => {
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(file);
    await page.waitForFunction(() => typeof startPro10 === 'function' && !document.body.classList.contains('boot11'));
    await page.waitForTimeout(600);
    await page.evaluate((k) => startPro10(k), key);
    await page.waitForSelector('#contents .proForm10');
    await page.waitForTimeout(400);
    const field = (label) => page.locator('#contents').getByLabel(label, { exact: true }).first();
    // The number of saved steps and one value of the last one.
    const saved = (read) => page.evaluate(([key, read]) => {
      const rows = doc.strokes.filter((s) => s.media?.kind === 'pro10' && s.media.mode === key);
      return [rows.length, rows.length ? new Function('s', 'return ' + read)(rows.at(-1).media.state) : null];
    }, [key, read]);
    const type = async (label, text) => {
      await field(label).click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete');
      if (text) await page.keyboard.type(text);
      await page.keyboard.press('Tab'); await page.waitForTimeout(80);
    };
    // The message of one field, or null. A refused field keeps its own while others are edited.
    const message = async (label) => { const id = await field(label).getAttribute('aria-describedby'); return id && page.locator('#' + id).textContent(); };
    // Accepted: one new step, the value, a comma in the field, no message.
    const takes = async (label, text, read, value) => {
      const [steps] = await saved(read);
      await type(label, text);
      assert.deepEqual(await saved(read), [steps + 1, value], `${key} ${label} "${text}"`);
      assert.equal(await field(label).inputValue(), String(value).replace('.', ','));
      assert.equal(await message(label), null);
    };
    // Refused: nothing saved, the text stays, a message says why.
    const refuses = async (label, text, read, expected) => {
      const before = await saved(read);
      await type(label, text);
      assert.deepEqual(await saved(read), before, `${key} ${label} "${text}" se ne smije spremiti`);
      assert.equal(await field(label).inputValue(), text);
      assert.equal(await field(label).getAttribute('aria-invalid'), 'true');
      assert.match(await message(label), expected);
    };
    // A picture of the field and what stands around it, for the owner.
    const shot = async (name, label) => {
      await field(label).evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: join(out, `brojevi_${name}_${viewport.width}x${viewport.height}.png`) });
    };
    const close = async () => { assert.deepEqual(errors, []); await page.close(); };
    return { page, field, saved, type, takes, refuses, shot, close };
  };
  const scenarios = {
    // The browser really speaks that language: a native number field, put where the replaced ones were, reads the comma
    // only in Croatian.
    async 'jezik preglednika'() {
      const h = await open('economy');
      assert.equal(await h.page.evaluate(() => navigator.language), locale);
      if (chromium) {
        await h.page.evaluate(() => { const i = document.createElement('input'); i.type = 'number'; i.step = 'any'; i.id = 'sonda'; document.querySelector('#contents .proForm10').prepend(i); });
        const probe = h.page.locator('#sonda');
        await probe.click(); await h.page.keyboard.type('0,5');
        assert.equal(await probe.evaluate((e) => e.valueAsNumber), locale === 'hr-HR' ? 0.5 : 5);
      }
      await h.close();
    },
    async Statika() {
      const h = await open('beams');
      await h.field('Element').selectOption({ index: 2 });// Čvor B
      const x = 's.nodes[1].x', y = 's.nodes[1].y';
      await h.takes('y (m)', '0,5', y, 0.5);
      await h.takes('y (m)', '-2,5', y, -2.5);
      await h.shot('statika_zarez', 'y (m)');
      await h.takes('y (m)', '0.25', y, 0.25);
      await h.refuses('y (m)', '', y, /Upiši broj/);
      await h.refuses('y (m)', 'abc', y, /Upiši broj/);
      await h.shot('statika_odbijeno', 'y (m)');
      await h.refuses('y (m)', '1.234', y, /Upiši 1,234\./);// 1234 m is out of range, so it is not offered
      await h.refuses('y (m)', '900', y, /Dopušteno je od/);
      assert.equal(await h.field('y (m)').getAttribute('inputmode'), 'text', 'tipkovnica s minusom');
      assert.ok((await h.saved(x))[1] > 0);
      // A coordinate that cannot be read does not add a node at an earlier one.
      await h.page.locator('.stkMore summary').click();
      const count = 's.nodes.length', before = await h.saved(count);
      await h.type('x novog čvora (m)', 'abc');
      await h.page.locator('#contents').getByRole('button', { name: 'Dodaj čvor', exact: true }).click();
      assert.deepEqual(await h.saved(count), before);
      await h.close();
    },
    async 'Električni krug'() {
      const h = await open('circuit');
      const r = 's.parts[2].n';// the selected resistor, from 1 ohm
      await h.takes('Otpor u Ω', '2,5', r, 2.5);
      await h.shot('krug_zarez', 'Otpor u Ω');
      await h.takes('Otpor u Ω', '4.5', r, 4.5);
      await h.refuses('Otpor u Ω', '0,5', r, /Dopušteno je od 1 do/);
      await h.shot('krug_odbijeno', 'Otpor u Ω');
      await h.refuses('Otpor u Ω', '-2,5', r, /Dopušteno/);
      await h.refuses('Otpor u Ω', '', r, /Upiši broj/);
      await h.refuses('Otpor u Ω', 'abc', r, /Upiši broj/);
      // Typed again the same: no `change` comes from the browser, the mark is there all the same.
      await h.refuses('Otpor u Ω', 'abc', r, /Upiši broj/);
      assert.equal(await h.field('Otpor u Ω').getAttribute('inputmode'), 'decimal');
      await h.page.locator('#contents').getByRole('button', { name: /^Analiza: DC/ }).click();
      await h.takes('Frekvencija u Hz', '0,5', 's.ac.f', 0.5);
      await h.takes('Frekvencija u Hz', '0.25', 's.ac.f', 0.25);
      await h.page.locator('#contents').getByRole('button', { name: /^Prijelazna pojava/ }).click();
      await h.takes('Trajanje u s', '0,5', 's.tran.t', 0.5);
      // A negative value: the phase of the source.
      const c = h.page.locator('.proView10 canvas').first(), b = await c.boundingBox();
      await c.click({ position: { x: 72 / 600 * b.width, y: 186 / 360 * b.height } });
      await h.takes('Faza u °', '-2,5', 's.parts[0].ph', -2.5);
      await h.takes('Napon u V', '0,5', 's.parts[0].n', 0.5);
      // Arrows step by 1, as they did in a number field.
      await h.field('Napon u V').focus(); await h.page.keyboard.press('ArrowUp');
      assert.equal((await h.saved('s.parts[0].n'))[1], 1.5);
      await h.close();
    },
    async 'Plan radionice'() {
      const h = await open('economy');
      const start = 's.start', price = 's.rows[0][1]', sold = 's.rows[0][0]';
      await h.takes('Početno stanje', '0,5', start, 0.5);
      await h.takes('Početno stanje', '0.25', start, 0.25);
      await h.shot('plan_zarez', 'Početno stanje');
      await h.refuses('Početno stanje', '-2,5', start, /Dopušteno je od 0 do 999999/);
      await h.shot('plan_odbijeno', 'Početno stanje');
      await h.refuses('Početno stanje', '', start, /Upiši broj/);
      await h.refuses('Početno stanje', 'abc', start, /Upiši broj/);
      await h.refuses('Početno stanje', '1,005', start, /2 decimale/);
      await h.takes('1. mjesec · Cijena', '0,5', price, 0.5);
      await h.refuses('1. mjesec · Cijena', '0.125', price, /2 decimale/);
      await h.refuses('1. mjesec · Kom.', '2,5', sold, /cijeli broj/);
      assert.equal(await h.field('1. mjesec · Kom.').getAttribute('inputmode'), 'numeric');
      // The value typed on the way to a refused one is not saved later by another edit.
      await h.type('Početno stanje', '7');
      await h.type('Početno stanje', '12,345');
      await h.takes('1. mjesec · Cijena', '3', price, 3);
      assert.equal((await h.saved(start))[1], 7);
      // Arrows step, one saved step per press. From the refused "2,5" the first goes to 3, as in a number field.
      const [steps] = await h.saved(sold);
      await h.field('1. mjesec · Kom.').focus();
      await h.page.keyboard.press('ArrowUp'); await h.page.keyboard.press('ArrowUp'); await h.page.keyboard.press('ArrowDown');
      assert.deepEqual(await h.saved(sold), [steps + 3, 3]);
      // One undo takes back one edit.
      await h.page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first().click();
      assert.equal((await h.saved(sold))[1], 4);
      await h.close();
    },
    // The music studio only prints numbers: beats while recording and the length in seconds, with a comma.
    async Glazba() {
      const h = await open('music');
      const info = h.page.locator('#contents .sigRead10');
      const button = (name) => h.page.locator('#contents').getByRole('button', { name, exact: true });
      await button('Snimi').click();
      await h.page.keyboard.down('a'); await h.page.waitForTimeout(300);
      assert.match(await info.textContent(), /^Snimanje · \d+,\d doba$/);
      await h.page.keyboard.up('a');
      await button('Završi snimanje').click();
      assert.match(await info.textContent(), /Trajanje · \d+,\d s$/);
      await h.close();
    },
    // A refused value stops what would take the earlier one out of the studio, also when the button is pressed straight
    // from the field, without Tab. Closing is never stopped.
    async 'Odbijena vrijednost ne izlazi'() {
      const dialogOpen = (h) => h.page.locator('#dialog').evaluate((d) => d.open);
      const guard = async (key, label, bad, read, names) => {
        const h = await open(key);
        let downloads = 0; h.page.on('download', () => { downloads++; });
        await h.type(label, '7');
        const before = await h.saved(read);
        for (const name of names) {
          await h.field(label).click(); await h.page.keyboard.press('Control+A'); await h.page.keyboard.type(bad);
          const button = h.page.locator('#dialog').getByRole('button', { name, exact: true }).first();
          await button.click();
          // The message under a field can move a button below it away from the first press.
          if (await h.page.locator('.proAlert10').textContent() !== 'Ispravi označeno polje.') await button.click();
          await h.page.waitForTimeout(150);
          assert.equal(await h.page.locator('.proAlert10').textContent(), 'Ispravi označeno polje.', `${key} ${name}`);
          assert.equal(await dialogOpen(h), true, `${key} ${name}: studio ostaje otvoren`);
          assert.equal(await h.field(label).evaluate((e) => e === document.activeElement), true, `${key} ${name}: fokus na polju`);
          assert.deepEqual(await h.saved(read), before, `${key} ${name}`);
          assert.equal(downloads, 0, `${key} ${name}: ništa se ne izvozi`);
        }
        return h;
      };
      const circuit = await guard('circuit', 'Otpor u Ω', '0,5', 's.parts[2].n', ['U bilježnicu', 'Na platno', 'SPICE', 'Primjer u C-u']);
      // Once put right, the same button goes through.
      await circuit.type('Otpor u Ω', '8');
      await circuit.page.locator('#dialog').getByRole('button', { name: 'U bilježnicu', exact: true }).click();
      await circuit.page.waitForFunction(() => !document.querySelector('#dialog').open);
      await circuit.close();
      const plan = await guard('economy', 'Početno stanje', '-2', 's.start', ['Izvezi CSV', 'U bilježnicu']);
      await plan.field('Početno stanje').click(); await plan.page.keyboard.press('Control+A'); await plan.page.keyboard.type('-3');
      await plan.page.locator('#dialog').getByRole('button', { name: 'Studiji', exact: true }).first().click();
      await plan.page.waitForFunction(() => !document.querySelector('.proForm10') || !document.querySelector('#dialog').open);
      await plan.close();
      const music = await open('music');
      let midi = 0; music.page.on('download', () => { midi++; });
      await music.page.locator('#contents').getByRole('button', { name: 'Snimi', exact: true }).click();
      await music.page.keyboard.press('a');
      await music.page.locator('#contents').getByRole('button', { name: 'Završi snimanje', exact: true }).click();
      await music.field('Tempo u BPM').click(); await music.page.keyboard.press('Control+A'); await music.page.keyboard.type('999');
      const out = music.page.locator('#contents').getByRole('button', { name: 'Izvezi MIDI', exact: true });
      await out.click(); await out.click(); await music.page.waitForTimeout(150);
      assert.equal(await music.page.locator('.proAlert10').textContent(), 'Ispravi označeno polje.');
      assert.equal(midi, 0);
      await music.close();
    },
    // The end of a slanted member is shown rounded up: typed as shown it is the end, not out of range.
    async 'Kraj kose grede'() {
      const h = await open('beams');
      await h.field('Element').selectOption({ index: 2 });// Čvor B
      await h.type('y (m)', '1');
      const load = await h.page.evaluate(() => [...document.querySelectorAll('#contents [aria-label="Element"] option')].map((o) => o.textContent).find((t) => t.startsWith('Opterećenje')));
      await h.field('Element').selectOption({ label: load });
      const end = 'Do, mjereno od A (m)', d2 = 's.loads.find((l) => l.k === "q").d2';
      const full = (await h.saved(d2))[1], shown = await h.field(end).inputValue();
      assert.ok(Number(shown.replace(',', '.')) > full, `polje pokazuje zaokruženo naviše: ${shown} prema ${full}`);
      await h.type(end, '3');
      await h.type(end, shown);
      assert.equal((await h.saved(d2))[1], full);
      assert.deepEqual(await h.page.locator('#contents .brojGreska').allTextContents(), []);
      await h.close();
    },
    // What is not part of the work does not hold it back, and a refused field is brought into reach.
    async 'Lokalna polja i dohvatljivost'() {
      const leave = async (h) => {
        await h.page.locator('#dialog').getByRole('button', { name: 'U bilježnicu', exact: true }).click();
        await h.page.waitForFunction(() => !document.querySelector('#dialog').open);
      };
      const beams = await open('beams');
      await beams.page.locator('.stkMore summary').click();
      await beams.type('x novog čvora (m)', 'abc');
      await beams.page.locator('.stkMore summary').click();
      await leave(beams);
      await beams.close();
      const lag = await open('music');
      await lag.type('Kašnjenje zvuka u ms', '999');
      await leave(lag);
      await lag.close();
      // A field inside a closed section is shown before it is focused.
      const any = await open('economy');
      assert.deepEqual(await any.page.evaluate(() => {
        const box = document.querySelector('#contents .proForm10'), d = document.createElement('details');
        box.prepend(d); d.append(document.createElement('summary'), document.createElement('input'));
        const f = d.querySelector('input'); Broj13.field(f, { value: 1, change: () => true });
        d.open = true; f.focus(); f.value = 'abc'; f.blur(); d.open = false;
        return [Broj13.refused(box, () => {}), d.open, document.activeElement === f];
      }), [true, true, true]);
      await any.close();
      // The tempo is disabled while the music plays: leaving stops it, so that the field can be put right.
      const h = await open('music');
      const button = (name) => h.page.locator('#dialog').getByRole('button', { name, exact: true });
      await button('Snimi').click();
      await h.page.keyboard.down('a'); await h.page.waitForTimeout(4000); await h.page.keyboard.up('a');
      await button('Završi snimanje').click();
      await h.field('Tempo u BPM').click(); await h.page.keyboard.press('Control+A'); await h.page.keyboard.type('999');
      await button('Sviraj').click();
      assert.equal(await h.field('Tempo u BPM').isDisabled(), true, 'reprodukcija traje');
      await button('U bilježnicu').click();
      assert.equal(await h.page.locator('.proAlert10').textContent(), 'Ispravi označeno polje.');
      assert.equal(await h.field('Tempo u BPM').evaluate((e) => e === document.activeElement), true);
      assert.equal(await button('Sviraj').count(), 1, 'reprodukcija je zaustavljena');
      await h.close();
    },
  };
  for (const [name, run] of Object.entries(scenarios)) {
    try { await run(); console.log('ok', locale, name); }
    catch (e) { failed++; console.error('PAD', locale, name, e.message.split('\n').slice(0, 8).join('\n')); }
    for (const p of ctx.pages()) await p.close();
  }
  await browser.close();
}
if (failed) process.exit(1);
