#!/usr/bin/env node
// Text in a dialog with its own "Save" survives Back, background and reload, and is offered when the dialog is opened again.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/nacrti.mjs
import assert from 'node:assert/strict';
import { serve, launch } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch();
const ready = (page) => page.waitForFunction(() => !window.__old && typeof storage11 !== 'undefined' && storage11.status === 'ok');
const reload = async (page) => { await page.evaluate(() => { window.__old = 1; setTimeout(() => location.reload(), 0); }); await ready(page); };
const DIALOGS = {
  'board text': {
    open: async (page) => { await page.evaluate(() => { close(); boardOpen(); }); await page.locator('.boardTop button', { hasText: 'Tekst' }).click(); },
    field: (page) => page.locator('.boardPanel textarea'),
    save: (page) => page.locator('.boardPanel button', { hasText: 'Spremi' }).click(),
    saved: (page) => page.evaluate(() => (doc.board || []).some((e) => e.item?.text === 'Dugi tekst koji nije spremljen')),
  },
  'project form': {
    open: (page) => page.evaluate(() => { close(); editProject11(doc); }),
    field: (page) => page.getByLabel('Naziv projekta'),
    save: (page) => page.getByRole('button', { name: 'Spremi promjene' }).click(),
    saved: (page) => page.evaluate(() => doc.name === 'Dugi tekst koji nije spremljen'),
  },
};
const WAYS = { back: (page) => page.goBack(), x: (page) => page.locator('#close').click(), reload };
try {
  for (const [name, d] of Object.entries(DIALOGS)) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.url);
    await ready(page);
    await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); storeDoc(); });
    await page.waitForTimeout(300);
    const id = await page.evaluate(() => doc.id);
    for (const [way, leave] of Object.entries(WAYS)) {
      await d.open(page);
      await d.field(page).fill('Dugi tekst koji nije spremljen');
      await leave(page);
      await page.waitForTimeout(400);
      await page.evaluate((id) => { close(); if (doc.id !== id) useDoc(docs.get(id), 'both'); }, id);
      await d.open(page);
      assert.equal(await d.field(page).inputValue(), 'Dugi tekst koji nije spremljen', name + ' · ' + way);
      await page.locator('.nacrt13 button', { hasText: 'Odbaci' }).click();
      await page.evaluate(() => close());
      await d.open(page);
      assert.equal(await page.locator('.nacrt13').count(), 0, name + ' · discarded');
    }
    await d.field(page).fill('Dugi tekst koji nije spremljen');
    await d.save(page);
    await page.waitForTimeout(300);
    assert.equal(await d.saved(page), true, name + ' · saved');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.nacrt.'))), [], name + ' · no draft after saving');
    assert.deepEqual(errors, [], name);
    await context.close();
  }
  // Mentorship and defence: a new defence, an answer to a comment, and a comment not yet added in the viewer.
  const EDITORS = {
    'defense phase text': {
      start: async () => {},
      open: async (page) => { await page.evaluate(async () => { close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); await compose8(doc); }); },
      first: (page) => page.getByRole('button', { name: 'Prazna tekstualna faza' }).click(),
      field: (page) => page.getByLabel('Opis faze'),
      done: (page) => page.getByRole('button', { name: 'Spremi i pregledaj' }).click(),
      saved: (page) => page.evaluate(() => doc.editions?.at(-1)?.slides[0].text === 'Dugi tekst koji nije spremljen'),
    },
    'mentor answer': {
      start: (page) => page.evaluate(async () => {
        await Ucitavanje.zaDokument({ editions: [], strokes: [] });
        const v = { id: 'proba', title: 'Proba', slides: [{ label: 'Faza', text: 'Izmišljeni tekst faze', png: '' }], comments: [] };
        doc.editions = [v]; Mentor9.sync(doc, v, 'created', Date.now() - 2000);
        v.comments.push({ id: 'k1', slide: 0, text: 'Izmišljeni komentar.', x: null, y: null, done: false }); Mentor9.sync(doc, v, 'imported', Date.now() - 1000);
        storeDoc();
      }),
      open: async (page) => { await page.evaluate(async () => { close(); await Ucitavanje.zaDokument(doc); showMentor9(doc); }); await page.getByRole('button', { name: /^Odgovori/ }).first().click(); },
      field: (page) => page.getByLabel('Odgovor na komentar'),
      done: (page) => page.getByRole('button', { name: 'Spremi odgovor' }).click(),
      saved: (page) => page.evaluate(() => doc.mentoring.some((e) => e.text === 'Dugi tekst koji nije spremljen')),
    },
    'viewer comment': {
      start: (page) => page.evaluate(async () => { await Ucitavanje.zaDokument({ editions: [], strokes: [] }); doc.editions = [{ id: 'proba', title: 'Proba', slides: [{ label: 'Faza', text: 'Tekst', png: '' }], comments: [] }]; storeDoc(); }),
      open: async (page) => { await page.evaluate(async () => { close(); await Ucitavanje.zaDokument(doc); present8(doc.editions[0], doc); }); await page.getByRole('button', { name: 'Komentiraj' }).click(); },
      field: (page) => page.getByLabel('Tekst komentara'),
      // The viewer covers the dialog's own close button and has its own.
      close: (page) => page.getByRole('button', { name: 'Zatvori prikaz' }).first().click(),
      done: (page) => page.getByRole('button', { name: 'Dodaj komentar' }).click(),
      saved: (page) => page.evaluate(() => doc.editions[0].comments.some((c) => c.text === 'Dugi tekst koji nije spremljen')),
    },
  };
  for (const [name, d] of Object.entries(EDITORS)) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.url);
    await ready(page);
    await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); storeDoc(); });
    await d.start(page);
    await page.waitForTimeout(500);
    const id = await page.evaluate(() => doc.id);
    for (const [way, leave] of Object.entries(WAYS)) {
      await d.open(page);
      if (d.first && !(await d.field(page).count())) await d.first(page);
      await d.field(page).fill('Dugi tekst koji nije spremljen');
      await (way === 'x' && d.close ? d.close : leave)(page);
      await page.waitForTimeout(400);
      await page.evaluate((id) => { close(); if (doc.id !== id) useDoc(docs.get(id), 'both'); }, id);
      await d.open(page);
      assert.equal(await d.field(page).inputValue(), 'Dugi tekst koji nije spremljen', name + ' · ' + way);
    }
    await d.done(page);
    await page.waitForTimeout(400);
    assert.equal(await d.saved(page), true, name + ' · saved');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.nacrt.'))), [], name + ' · no draft after saving');
    assert.deepEqual(errors, [], name);
    console.log('ok', name);
    await context.close();
  }
  { // Where a draft must not go, and when it must disappear.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const open = async () => {
      const page = await context.newPage(), errors = [];
      page.setDefaultTimeout(8000); page.errors = errors;
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(server.url); await ready(page);
      await page.evaluate(() => close());
      return page;
    };
    const drafts = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.nacrt.')));
    const page = await open();
    const type = async (name) => {
      await page.evaluate((name) => { close(); const d = newDoc(false); d.name = name; Kuke.useDoc(d, 'both'); storeDoc(); }, name);
      await page.waitForTimeout(300);
      await DIALOGS['board text'].open(page);
      await DIALOGS['board text'].field(page).fill('TAJNI NACRT ' + name);
      return page.evaluate(() => doc.id);
    };
    const first = await type('prva');
    assert.equal((await drafts(page)).length, 1);
    const exported = await page.evaluate(async () => {
      const { files } = await Bilj13.build();
      return [JSON.stringify(payload(doc)), ...files.map((f) => new TextDecoder().decode(f))].join(' ');
    });
    assert.ok(exported.includes('prva') && !exported.includes('TAJNI NACRT'), 'a draft is in no copy or backup');

    // Deleted for good: its draft goes with it.
    await page.evaluate(async (id) => { close(); const d = docs.get(id); useDoc(sample); d.trashed = Date.now(); storeDoc(d, false); await new Promise((r) => setTimeout(r, 400)); await Bilj13.remove(d); }, first);
    assert.deepEqual(await drafts(page), [], 'purged note leaves no draft');

    // Swept at start: a note that is gone without a purge, and a draft older than 30 days.
    const second = await type('druga');
    await page.evaluate((id) => {
      localStorage.setItem('ductura.skice.v1.nacrt.nema-te.Tekst', JSON.stringify({ v: 'x', at: Date.now() }));
      localStorage.setItem('ductura.skice.v1.nacrt.' + id + '.Staro', JSON.stringify({ v: 'x', at: Date.now() - 31 * 864e5 }));
    }, second);
    await reload(page);
    await page.waitForTimeout(800);
    assert.deepEqual(await drafts(page), ['ductura.skice.v1.nacrt.' + second + '.Tekst na platnu'], 'orphan and old drafts are swept');

    // Another tab holds the note: the draft is offered, not applied.
    await page.evaluate((id) => { close(); useDoc(docs.get(id), 'both'); editProject11(doc); }, second);
    await page.getByLabel('Naziv projekta').fill('nacrt naziva');
    await page.evaluate(() => { close(); useDoc(sample); });
    const holder = await open();
    await holder.evaluate((id) => useDoc(docs.get(id), 'both'), second);
    await holder.waitForTimeout(400);
    await page.evaluate((id) => editProject11(docs.get(id)), second);
    await page.locator('.nacrt13 button', { hasText: 'Vrati unos' }).waitFor();
    assert.equal(await page.getByLabel('Naziv projekta').inputValue(), 'druga', 'not applied by itself');
    await holder.close();

    // A draft typed over a value that has changed since is dropped, not offered and never saved over the newer one.
    await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); doc.name = 'Prvi naziv'; storeDoc(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => editProject11(doc));
    await page.getByLabel('Naziv projekta').fill('Stari nacrt naziva');
    await page.evaluate(() => { close(); editItem(doc); });
    await page.getByLabel('Naziv bilješke').fill('Noviji naziv');
    await page.getByRole('button', { name: 'Spremi naziv' }).click();
    await page.evaluate(() => { close(); editProject11(doc); });
    assert.equal(await page.getByLabel('Naziv projekta').inputValue(), 'Noviji naziv');
    assert.equal(await page.locator('.nacrt13').count(), 0);
    // The same for the text of an object on the canvas.
    await page.evaluate(() => { close(); boardOpen(); });
    await page.locator('.boardTop button', { hasText: 'Tekst' }).click();
    await page.locator('.boardPanel textarea').fill('Prvi tekst');
    await page.locator('.boardPanel button', { hasText: 'Spremi' }).click();
    await page.waitForTimeout(400);
    const edit = async () => { await page.evaluate(() => { const [id] = [...Board.visible(doc.board).keys()]; boardOpen(false, false, id); }); await page.locator('.editBar').getByRole('button', { name: 'Uredi tekst' }).click(); };
    await edit();
    await page.locator('.boardPanel textarea').fill('Stari nacrt teksta');
    await page.evaluate(() => { close(); const [id, item] = [...Board.visible(doc.board)][0]; doc.board.push({ id, op: 'edit', at: Date.now(), item: { ...item, text: 'Noviji tekst' } }); storeDoc(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => boardOpen());
    await edit();
    assert.equal(await page.locator('.boardPanel textarea').inputValue(), 'Noviji tekst');
    assert.equal(await page.locator('.nacrt13').count(), 0);
    await page.evaluate(() => close());

    // A full or blocked localStorage does not get in the way of typing.
    await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); storeDoc(); Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await DIALOGS['board text'].open(page);
    await DIALOGS['board text'].field(page).pressSequentially('radi i dalje');
    assert.equal(await DIALOGS['board text'].field(page).inputValue(), 'radi i dalje');
    await DIALOGS['board text'].save(page);
    assert.deepEqual(page.errors, []);

    // All data erased.
    await page.evaluate(() => Privatnost12.wipe());
    assert.deepEqual(await drafts(page), [], 'erasing everything erases drafts');
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
console.log('Nacrti OK: tekst na platnu, obrazac projekta i čišćenje');
