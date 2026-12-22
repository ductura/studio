#!/usr/bin/env node
// Text typed in a studio and left at once, without leaving the field first, must be stored.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/neposredno.mjs
import assert from 'node:assert/strict';
import { serve, launch } from './podaci-pomocno.mjs';

const CASES = [
  { studio: 'circuit', field: 'Otpor u Ω', value: '4700', holds: (s) => s.parts.some((p) => p.n === 4700) },
  { studio: 'math', field: 'Izraz f', value: 'x^2-7', holds: (s) => JSON.stringify(s).includes('x^2-7') },
  { studio: 'code', field: 'Izvorni kod', value: 'print("kraj")', holds: (s) => JSON.stringify(s).includes('print(\\"kraj\\")') },
  { studio: 'economy', field: '1. mjesec · Cijena', value: '987', holds: (s) => JSON.stringify(s).includes('987') },
];
const WAYS = {
  back: (page) => page.goBack(),
  hidden: (page) => page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }),
  pagehide: (page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))),
  reload: (page) => page.evaluate(() => { setTimeout(() => location.reload(), 0); }),
  x: (page) => page.locator('#close').click(),
  escape: (page) => page.keyboard.press('Escape'),
};
const stored = (page) => page.evaluate(() => new Promise((ok) => {
  const q = db.transaction('pages').objectStore('pages').getAll();
  q.onsuccess = () => ok(q.result.flatMap((r) => Compact11.unpack(r).strokes.filter((s) => s.media?.kind === 'pro10').map((s) => s.media.state)).at(-1));
}));

const frames = (page) => page.evaluate(() => new Promise((ok) => {
  const q = db.transaction('pages').objectStore('pages').getAll();
  q.onsuccess = () => ok(q.result.flatMap((r) => Compact11.unpack(r).strokes.filter((s) => s.media?.kind === 'pro10').map((s) => s.media.state)));
}));

const server = await serve(), browser = await launch();
async function open(context) {
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  // "Leave the page?": the student stays, so the write that was started can finish. Leaving anyway is not covered:
  // commit8 reads before it writes, and a page that is going away may never get to the write.
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.goto(server.url);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
  page.errors = errors;
  return page;
}
async function studio(key, label) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
  const page = await open(context);
  await page.evaluate(async (key) => {
    close(); await Ucitavanje.studio(key); Kuke.useDoc(newDoc(false), 'both');
    studios(); await new Promise((r) => setTimeout(r, 300)); await openPro10(key, doc);
  }, key);
  await page.waitForTimeout(500);
  const field = page.locator('#contents').getByLabel(label, { exact: true }).first();
  return { context, page, field };
}
async function type(page, field, value) {
  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type(value);
}
// What a phone does: the app goes to the background and is then killed without any further event.
async function kill(context, page) {
  const cdp = await context.newCDPSession(page);
  cdp.send('Page.crash').catch(() => {});
  await new Promise((r) => setTimeout(r, 300));
  return open(context);
}

const lost = [];
try {
  for (const c of CASES) for (const [way, leave] of Object.entries(WAYS)) {
    const { context, page, field } = await studio(c.studio, c.field);
    await type(page, field, c.value);
    await leave(page);
    await page.waitForTimeout(800);
    const state = await stored(page);
    if (!state || !c.holds(state)) lost.push(c.studio + ' · ' + way);
    assert.deepEqual(page.errors, [], c.studio + ' · ' + way);
    await context.close();
  }
  for (const c of CASES) {
    const { context, page, field } = await studio(c.studio, c.field);
    await type(page, field, c.value);
    await WAYS.hidden(page);
    await page.waitForTimeout(500);
    const next = await kill(context, page), state = await stored(next);
    if (!state || !c.holds(state)) lost.push(c.studio + ' · background, then killed');
    await context.close();
  }
  assert.deepEqual(lost, [], 'typed text that was not stored');

  { // One change is one step, however many ways of leaving fire after it.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    const before = (await frames(page)).length;
    await type(page, field, '4700');
    await WAYS.hidden(page); await WAYS.pagehide(page); await field.blur(); await page.locator('#close').click();
    await page.waitForTimeout(800);
    assert.equal((await frames(page)).length, before + 1, 'one step for one change');
    await context.close();
  }
  for (const bad of ['', '-', '0']) { // A half-typed or out-of-range number never replaces a good one.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    const good = await stored(page);
    await field.focus(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
    if (bad) await page.keyboard.type(bad);
    await WAYS.back(page);
    await page.waitForTimeout(800);
    assert.deepEqual(await stored(page), good, 'invalid value "' + bad + '"');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // Typing on without a pause is stored while it goes on.
    const { context, page, field } = await studio('code', 'Izvorni kod');
    await field.focus(); await page.keyboard.press('Control+A');
    await page.keyboard.type('POCETAK ' + 'x'.repeat(60), { delay: 60 });
    const next = await kill(context, page);
    assert.match(JSON.stringify(await stored(next)), /POCETAK/, 'continuous typing, then a crash');
    await context.close();
  }
  { // A word still being composed by a phone keyboard is kept once.
    const { context, page, field } = await studio('code', 'Izvorni kod');
    await type(page, field, 'prije ');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'SLOG', selectionStart: 4, selectionEnd: 4 });
    await WAYS.hidden(page);
    await page.waitForTimeout(800);
    assert.equal(JSON.stringify(await stored(page)).split('SLOG').length, 2, 'composed word stored once');
    await context.close();
  }
  for (const way of ['hidden', 'reload', 'back', 'x']) { // The answer in a revision has its own delayed save.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
    const page = await open(context);
    await page.evaluate(async () => {
      close(); await Ucitavanje.zaDokument({ editions: [], strokes: [] }); Kuke.useDoc(newDoc(false), 'both');
      const v = { id: 'proba', title: 'Proba', slides: [{ label: 'Faza', text: 'Izmišljeni tekst', png: '' }], comments: [] };
      doc.editions = [v]; Mentor9.sync(doc, v, 'created', Date.now() - 2000);
      v.comments.push({ id: 'k1', slide: 0, text: 'Izmišljeni komentar.', x: null, y: null, done: false }); Mentor9.sync(doc, v, 'imported', Date.now() - 1000);
      storeDoc(); await openRetake10(doc, doc.mentoring.at(-1));
    });
    await page.locator('#revAnswer10').focus();
    await page.keyboard.type('odgovor KRAJ');
    await WAYS[way](page);
    // Shorter than the save delay when the app goes to the background.
    await page.waitForTimeout(way === 'hidden' ? 100 : 700);
    const answers = await page.evaluate(() => new Promise((ok) => { const q = db.transaction('pages').objectStore('pages').getAll(); q.onsuccess = () => ok(JSON.stringify(q.result.map((r) => Compact11.unpack(r).retakes || []))); }));
    assert.match(answers, /odgovor KRAJ/, 'revision answer · ' + way);
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // Another tab takes the work over while a field still has focus: the value goes with it.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    const other = await open(context);
    await page.bringToFront();
    await type(page, field, '4700');
    await other.evaluate(() => { close(); });
    await other.locator('#kartica13 button').click();
    await other.waitForTimeout(1200);
    assert.ok(CASES[0].holds(await stored(other)), 'value typed before the other tab took over');
    assert.deepEqual([...page.errors, ...other.errors], []);
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
console.log(`Neposredno OK: ${CASES.length} studija, ${Object.keys(WAYS).length + 1} načina izlaska i rubni slučajevi`);
