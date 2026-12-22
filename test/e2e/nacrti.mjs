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
} finally {
  await browser.close();
  server.stop();
}
console.log('Nacrti OK: tekst na platnu i obrazac projekta');
