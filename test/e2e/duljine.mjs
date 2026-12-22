#!/usr/bin/env node
// No field with a length limit cuts text without saying how much it did not take.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/duljine.mjs
import assert from 'node:assert/strict';
import { serve, launch } from './podaci-pomocno.mjs';

const studio = (key) => async (page) => page.evaluate(async (key) => { close(); await Ucitavanje.studio(key); await openPro10(key, doc); }, key);
// [name, limit, how to open, the field]
const FIELDS = [
  ['rename', 60, (p) => p.evaluate(() => { close(); editItem(doc); }), (p) => p.getByLabel('Naziv bilješke')],
  ['variant name', 60, async (p) => { await p.evaluate(() => { close(); editItem(doc); }); await p.getByRole('button', { name: /Napravi kopiju/ }).click(); }, (p) => p.getByLabel('Naziv varijante')],
  ['new folder', 80, (p) => p.evaluate(() => { close(); dir11(); }), (p) => p.getByLabel('Naziv mape')],
  ['project name', 60, (p) => p.evaluate(() => { close(); editProject11(doc); }), (p) => p.getByLabel('Naziv projekta')],
  ['project course', 90, (p) => p.evaluate(() => { close(); editProject11(doc); }), (p) => p.getByLabel('Kolegij')],
  ['board text', 1000, async (p) => { await p.evaluate(() => { close(); boardOpen(); }); await p.locator('.boardTop button', { hasText: 'Tekst' }).click(); }, (p) => p.locator('.boardPanel textarea')],
  ['code editor', 50000, studio('code'), (p) => p.getByLabel('Izvorni kod')],
  ['code file name', null, studio('code'), (p) => p.getByLabel('Naziv datoteke')],
  ['function', null, studio('math'), (p) => p.getByLabel('Izraz f', { exact: true })],
  ['shot name', null, studio('cinema'), (p) => p.getByLabel('Naziv kadra')],
  ['defense title', 100, async (p) => { await p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); compose8(doc); }); }, (p) => p.getByLabel('Naslov prikaza')],
  ['defense phase name', 80, async (p) => { await p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); compose8(doc); }); await p.getByRole('button', { name: 'Prazna tekstualna faza' }).click(); }, (p) => p.getByLabel('Naslov faze')],
  ['defense phase text', 20000, async (p) => { await p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); compose8(doc); }); await p.getByRole('button', { name: 'Prazna tekstualna faza' }).click(); }, (p) => p.getByLabel('Opis faze')],
  ['revision answer', 2200, (p) => p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); example10(); }), (p) => p.locator('#revAnswer10')],
  ['mentor answer', 2200, async (p) => { await p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); demoMentor9(); }); await p.getByRole('button', { name: /^Odgovori/ }).first().click(); }, (p) => p.getByLabel('Odgovor na komentar')],
  ['viewer comment', 1400, async (p) => { await p.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); present8({ id: 'v1', title: 'Proba', slides: [{ label: 'Faza', text: 'Tekst', png: '' }], comments: [] }, newDoc(false), true); }); await p.getByRole('button', { name: 'Komentiraj' }).click(); }, (p) => p.getByLabel('Tekst komentara')],
];

const server = await serve(), browser = await launch();
const OVER = 37, failures = [];
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(server.url);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
  await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); storeDoc(); });
  return { context, page };
}
async function paste(page, field) {
  const max = await field.evaluate((f) => f.maxLength);
  const text = 'a'.repeat(max + OVER);
  await page.evaluate((t) => navigator.clipboard.writeText(t), text);
  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+V');
  const told = page.locator('.duljina13');
  await told.waitFor();
  assert.match(await told.innerText(), new RegExp('Nije primljeno ' + OVER + ' znakova.*' + max.toLocaleString('hr-HR').replace('.', '\\.') + '.*međuspremniku'));
  assert.equal(await told.isVisible(), true);
  assert.equal((await field.inputValue()).length, max, 'the field took what it could');
  assert.equal((await page.evaluate(() => navigator.clipboard.readText())).length, max + OVER, 'the clipboard keeps it all');
  return max;
}
try {
  for (const [name, limit, open, field] of FIELDS) {
    const { context, page } = await fresh();
    try {
      await open(page);
      const max = await paste(page, field(page).first());
      if (limit) assert.equal(max, limit);
      assert.deepEqual(page.errors, []);
      console.log('ok  ', name, max);
    } catch (e) {
      failures.push(name);
      console.log('FAIL', name, e.message.split('\n')[0].slice(0, 160));
    }
    await context.close();
  }

  { // Typing past the limit, a composing keyboard, and a paste that fits.
    const { context, page } = await fresh();
    await page.evaluate(() => { close(); dir11(); });
    const field = page.getByLabel('Naziv mape');
    await field.fill('x'.repeat(78));
    await field.press('End');
    await page.keyboard.type('abcde');
    assert.match(await page.locator('.duljina13').innerText(), /Nije primljeno 3 znaka: polje prima najviše 80\./);
    await field.fill('');
    const cdp = await context.newCDPSession(page);
    await field.fill('x'.repeat(78));
    await field.press('End');
    await cdp.send('Input.imeSetComposition', { text: 'slovo', selectionStart: 5, selectionEnd: 5 });
    await cdp.send('Input.insertText', { text: 'slovo' });
    assert.match(await page.locator('.duljina13').innerText(), /znak/, 'composed word over the limit is told');
    await field.fill('');
    await page.evaluate(() => navigator.clipboard.writeText('kratko'));
    await field.focus();
    await page.keyboard.press('Control+V');
    assert.equal(await page.locator('.duljina13').count(), 0, 'nothing is said when everything fits');
    await context.close();
  }

  { // Texts the application itself shortens: said, with the original left as it was.
    const { context, page } = await fresh();
    const out = await page.evaluate(async () => {
      close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] });
      const long = 'a'.repeat(19000), v = { id: 'proba', title: 'Proba', slides: [{ label: 'Faza', text: long, png: '' }], comments: [] };
      doc.editions = [v]; Mentor9.sync(doc, v, 'created', Date.now() - 2000);
      v.comments.push({ id: 'k1', slide: 0, text: 'Komentar.', x: null, y: null, done: false }); Mentor9.sync(doc, v, 'imported', Date.now() - 1000);
      const q = doc.mentoring.at(-1), w = { id: 'druga', title: 'Druga', slides: [{ label: 'Faza', text: long, png: '' }], comments: [] };
      doc.editions.push(w); Mentor9.sync(doc, w, 'created', Date.now() - 500); Mentor9.link(doc, q.id, w, 0, 'b'.repeat(2000));
      storeDoc(); reviewMentor9(doc, q);
      return { said: [...document.querySelectorAll('.mChecklist9 small')].map((n) => n.textContent), kept: doc.editions[1].slides[0].text.length };
    });
    assert.equal(out.kept, 19000);
    assert.equal(out.said.length, 1);
    assert.match(out.said[0], /prvih 20\.000 od 21\.002 znakova/);
    await page.evaluate(async () => {
      close(); await Ucitavanje.studio('code');
      const d = newDoc(false); Kuke.useDoc(d, 'both');
      d.strokes.push(Media.stamp({ kind: 'code', idx: 0, files: [{ name: 'main.py', body: 'x'.repeat(60000) }] }, Date.now(), 1)); storeDoc(d);
      await openPro10('code', d);
    });
    await page.waitForTimeout(500);
    assert.match(await page.locator('.proAlert10').innerText(), /60\.000 znakova, preuzeto je prvih 50\.000.*Izvorni zapis ostaje/);
    assert.equal(await page.evaluate(() => doc.strokes[0].media.files[0].body.length), 60000, 'the old record is left as it was');
    assert.deepEqual(page.errors, []);
    console.log('ok   texts the application shortens');
    await context.close();
  }

  { // The exported review file, opened by a mentor without the application, says it too.
    const { context, page } = await fresh();
    const html = await page.evaluate(async () => { await Ucitavanje.zaDokument({ editions: [], strokes: [] }); return Defense8.html({ id: 'v1', title: 'Proba', slides: [{ label: 'Faza', text: 'Tekst', png: '' }], comments: [] }, viewDefense); });
    const file = await context.newPage();
    file.setDefaultTimeout(8000);
    const errors = [];
    file.on('pageerror', (e) => errors.push(e.message));
    await file.route('**/obrana', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    await file.goto(server.url + 'obrana');
    await file.getByRole('button', { name: 'Komentiraj' }).click();
    await paste(file, file.getByLabel('Tekst komentara'));
    assert.deepEqual(errors, []);
    console.log('ok   exported review file');
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
assert.deepEqual(failures, []);
console.log(`Duljine OK: ${FIELDS.length} polja i izvezena obrana`);
