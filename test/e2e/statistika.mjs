#!/usr/bin/env node
// Studio Statistika u pregledniku, od uvoza do bilježnice: zalijepljeni CSV s decimalnim zarezom, uređivanje ćelija tipkovnicom,
// lijepljenje bloka, oznake i vrijednosti koje nedostaju, analiza (brojevi iz scipyja), vodič, poništavanje, reprodukcija,
// izvoz PNG i CSV, nalaz u bilježnici i ponovno otvaranje. Na 1280, 390 i 320 px provjerava i da ništa ne izlazi iz zaslona.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/statistika.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, file, out, root, waitStorage } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const R = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'statistika', 'referenca.json'), 'utf8'));
const hr = (x, d = 2) => x.toFixed(d).replace('.', ',').replace('-', '−');
const csv = ['Skupina;Rezultat', ...R.samples.a.map((x) => 'Kontrola;' + x), ...R.samples.b.map((x) => 'Vježba;' + x)].join('\n').replace(/\./g, ',');
const browser = await launch();
let failed = 0;
for (const [width, height] of [[1280, 800], [390, 844], [320, 640]]) {
  const errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const name = (n) => page.locator('#dialog').getByRole('button', { name: n, exact: true });
  const state = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state));
  const steps = () => page.evaluate(() => doc.strokes.length);
  const said = () => page.locator('.statSaid').innerText();
  const pick = (label, text) => page.locator('#dialog').getByLabel(label, { exact: true }).selectOption({ label: text });
  const fits = async (where) => assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth - d.clientWidth; }) <= 1, `${where}: sadržaj izlazi iz zaslona na ${width} px`);
  try {
    await page.goto(file + '?prikaz=plan');
    await waitStorage(page);
    await page.evaluate(() => startPro10('stats'));
    await page.waitForSelector('.statSaid');
    assert.match(await said(), /^Prosjeci varijable „Završni test” statistički se značajno razlikuju .*F\(2, 33\) = 25,49; p < 0,001/);
    assert.equal(await page.locator('.statDemo').count(), 1, 'ogledni podaci su označeni kao izmišljeni');
    await fits('Analiza');

    // promjena analize bira varijable po razini mjerenja, a povratak vraća prethodni izbor
    const chosen = (label) => page.locator('#dialog').getByLabel(label, { exact: true }).evaluate((e) => e.selectedOptions[0]?.textContent);
    await pick('Analiza', 'Hi-kvadrat test nezavisnosti');
    assert.deepEqual([await chosen('Varijabla u redcima'), await chosen('Varijabla u stupcima')], ['Prolaz', 'Skupina']);
    await pick('Analiza', 'McNemarov test (upareni podaci)');
    assert.deepEqual([await chosen('Prvo mjerenje'), await chosen('Drugo mjerenje')], ['Plan učenja prije', 'Plan učenja poslije']);
    assert.match(await said(), /N = 36; p = 0,039/); await fits('McNemar');
    await pick('Analiza', 'ANOVA za ponovljena mjerenja');
    assert.deepEqual((await state()).y, [3, 4, 10]);
    await page.getByLabel('Sferičnost').uncheck();
    assert.match(await said(), /Greenhouse-Geisserova korekcija/); await fits('ANOVA za ponovljena mjerenja');
    await pick('Analiza', 'Friedmanov test');
    assert.match(await said(), /Friedmanov test/);
    await pick('Analiza', 'Jednosmjerna ANOVA');

    // uvoz
    await name('Podaci').click();
    await name('Uvezi ili zalijepi').click();
    await page.locator('.statPaste').fill(csv);
    await page.waitForFunction(() => /41 redak, 2 varijable/.test(document.querySelector('.statPreview').textContent));
    await fits('Uvoz');
    await name('Zamijeni podatke').click();
    let s = await state();
    assert.deepEqual(s.vars.map((v) => [v.name, v.level, v.x.length]), [['Skupina', 0, 41], ['Rezultat', 2, 41]]);
    assert.deepEqual(s.vars[1].x, [...R.samples.a, ...R.samples.b]);
    assert.equal(s.demo, false);

    // ćelija i tipkovnica: Enter sprema i ide redak niže; tekst u brojčanoj varijabli se odbija
    const cell = (i, j) => page.locator(`.statGrid [data-at="${i}/${j}"]`);
    const first = await cell(0, 1).inputValue(), before = await steps();
    await cell(0, 1).fill('51,5'); await cell(0, 1).press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.at), '1/1');
    assert.equal((await state()).vars[1].x[0], 51.5);
    await cell(0, 1).fill('puno'); await cell(0, 1).press('ArrowDown');
    assert.equal(await cell(0, 1).inputValue(), '51,5');
    assert.match(await page.locator('.proAlert10').textContent(), /nije broj/);
    assert.equal(await steps(), before + 1, 'odbijen unos ne stvara korak');
    await page.getByRole('button', { name: 'Poništi promjenu' }).click();
    assert.equal(await cell(0, 1).inputValue(), first, 'poništavanje vraća ćeliju');
    // blok zalijepljen u ćeliju
    await cell(1, 0).evaluate((e) => { const t = new DataTransfer(); t.setData('text/plain', 'Vježba\t1,5\nKontrola\t2,5\n'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); });
    s = await state();
    assert.deepEqual(s.vars[1].x.slice(1, 3), [1.5, 2.5]);
    assert.equal(s.vars[0].x[1], s.vars[0].labels.find((p) => p[1] === 'Vježba')[0]);
    await page.getByRole('button', { name: 'Poništi promjenu' }).click();
    await fits('Podaci');

    // analiza uvezenih podataka: isti brojevi kao u scipyju
    await name('Analiza').click();
    await pick('Analiza', 't test za nezavisne skupine');
    const w = R.t2;
    assert.ok((await said()).includes(`t(39) = ${hr(w.student.t)}; p = ${hr(w.student.p, 3)}; d = ${hr(w.d)}`), await said());
    await page.getByLabel('Jednake varijance').uncheck();
    assert.ok((await said()).includes(`t(${hr(w.welch.df)}) = ${hr(w.welch.t)}; p = ${hr(w.welch.p, 3)}`), await said());
    assert.equal(await page.locator('.statDemo').count(), 0);
    assert.ok(!/dokazan|dokazuje/i.test(await page.locator('#contents').innerText()));

    // vrijednost koja znači „bez odgovora”
    await name('Podaci').click();
    await page.locator('.statName').nth(1).click();
    const code = String(R.samples.a[0]).replace('.', ',');
    const miss = page.getByLabel(/bez odgovora/); await miss.fill(code); await miss.press('Tab');
    assert.deepEqual((await state()).vars[1].miss, [R.samples.a[0]]);
    await page.getByRole('button', { name: 'Poništi promjenu' }).click();

    // vodič do testa
    await name('Koji test?').click();
    await fits('Koji test?');
    for (let i = 0; i < 9 && await page.locator('.statAnswers').count(); i++) await page.locator('.statAnswers button').first().click();
    assert.equal(await name('Otvori ovu analizu').count(), 1);
    await name('Otvori ovu analizu').click();
    await page.waitForSelector('.statSaid, .statBox');

    // izvoz
    await pick('Analiza', 't test za nezavisne skupine');
    const download = async (n) => { const [d] = await Promise.all([page.waitForEvent('download'), name(n).click()]); return readFileSync(await d.path()); };
    const png = await download('Izvezi PNG');
    assert.equal(png.readUInt32BE(16), 2400);
    const text = (await download('Izvezi tablice (CSV)')).toString('utf8');
    assert.match(text, /;/);
    const welchRow = text.split(/\r?\n/).find((l) => l.startsWith('Welch;'));
    assert.ok(welchRow && Math.abs(Number(welchRow.split(';')[3].replace(',', '.')) - w.welch.p) < 5e-9, 'p u CSV-u odgovara referenci na barem osam decimala: ' + text.slice(0, 900));

    // reprodukcija: raniji korak se prikazuje na slici, i kad je otvorena kartica Podaci
    await name('Podaci').click();
    await page.getByLabel('Korak rada').evaluate((e) => { e.value = '0'; e.dispatchEvent(new Event('input')); });
    assert.equal(await page.locator('.proView10 canvas').isVisible(), true);
    await name('Nastavi uređivanje').click();
    await page.waitForSelector('.statTabs');
    assert.equal(await page.locator('.statTabs').count(), 1);
    await name('Analiza').click();

    // nalaz i slika u bilježnici; drugi put samo nalaz
    const sentence = await said();
    await name('Dodaj u tekst').click(); await name('Dodaj u tekst').click();
    await name('U bilježnicu').click();
    const note = await page.evaluate(() => ({ html: doc.body, figures: document.querySelectorAll('#editor [data-fig]').length, text: document.getElementById('editor').textContent }));
    assert.equal(note.figures, 1); assert.equal(note.text.split(sentence).length, 3, note.text); assert.match(note.html, /<em>t<\/em>/);
    const id = await page.evaluate(() => doc.id);
    await page.waitForTimeout(900);
    await page.reload(); await waitStorage(page);
    const again = await page.evaluate((i) => { const d = docs.get(i); return { n: d?.strokes.length, body: d?.body }; }, id);
    assert.ok(again.n > 5); assert.equal(again.body, note.html);

    // ogledni rad: tri koraka
    await page.evaluate(() => chooseStudy('stats', true));
    await page.waitForFunction(() => doc.studio === 'stats' && doc.strokes.length === 3 && doc.name.includes('Učenje'), null, { timeout: 10000 });
    assert.deepEqual(errors, []);
    await page.screenshot({ path: join(out, `statistika_${width}.png`) });
    console.log('ok', width);
  } catch (e) { failed++; console.error('PAD', width, e, errors); await page.screenshot({ path: join(out, `statistika_pad_${width}.png`) }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
console.log(failed ? 'statistika: ' + failed + ' pada' : 'statistika: od uvoza do bilježnice, tri širine');
process.exit(failed ? 1 : 0);
