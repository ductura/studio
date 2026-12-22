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
    studios();
  }, key);
  // The studios list is built lazily; opening a studio before it is there would be replaced by it.
  await page.waitForFunction(() => dialog.open && dialog.dataset.page === 'studios' && document.getElementById('contents').childElementCount > 0);
  await page.evaluate((key) => openPro10(key, doc), key);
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

// Switching to another tab and back, as Chrome does it: the focused field gets its own change event while the window has
// no focus, then the page is hidden. Focus stays where it was.
const away = (page) => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
  document.hasFocus = () => false;
  const field = document.activeElement;
  field.dispatchEvent(new Event('change', { bubbles: true }));
  // After its own change event Chrome fires no second one on blur, until something more is typed.
  const spent = (e) => { if (e.isTrusted && e.target === field) e.stopImmediatePropagation(); };
  window.addEventListener('change', spent, true);
  field.addEventListener('input', () => window.removeEventListener('change', spent, true), { once: true });
  document.dispatchEvent(new Event('visibilitychange'));
});
// Nobody is back from another tab at once: the page stays hidden for longer than the studio waits before it looks.
const back = async (page) => {
  await page.waitForTimeout(400);
  await page.evaluate(() => { delete document.hidden; delete document.hasFocus; document.dispatchEvent(new Event('visibilitychange')); });
};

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
    await away(page); await back(page); await WAYS.pagehide(page); await field.blur(); await page.locator('#close').click();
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
  // Half typed, away and back, typed to the end: the result is what was typed, and the field was left alone meanwhile.
  for (const q of [
    { key: 'circuit', label: 'Otpor u Ω', first: '47', rest: '00', holds: (s) => s.parts.some((p) => p.n === 4700) },
    { key: 'stats', label: 'San (sati), redak 1', first: '3,', rest: '5', before: 'Podaci', holds: (s) => /[\[,]3\.5[,\]]/.test(JSON.stringify(s)) },
    { key: 'economy', label: '1. mjesec · Cijena', first: '9', rest: '87', holds: (s) => s.rows[0][1] === 987 },
  ]) {
    const { context, page } = await studio(q.key, 'x');
    if (q.before) await page.getByRole('button', { name: q.before, exact: true }).click();
    const field = page.locator('#contents').getByLabel(q.label, { exact: true }).first();
    await field.focus(); await page.keyboard.press('Control+A'); await page.keyboard.type(q.first);
    await away(page); await page.waitForTimeout(200); await back(page);
    assert.equal(await field.evaluate((f) => document.activeElement === f && f.value), q.first, q.key + ' · the field is as it was left');
    await page.keyboard.type(q.rest); await page.keyboard.press('Tab');
    await page.waitForTimeout(800);
    assert.ok(q.holds(await stored(page)), q.key + ' · finished after returning');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // Away and back, then out of the field or the studio without typing more: the value is still applied.
    for (const leave of ['tab', 'close']) {
      const { context, page, field } = await studio('circuit', 'Otpor u Ω');
      await type(page, field, '4700'); await away(page); await back(page);
      if (leave === 'tab') await page.keyboard.press('Tab'); else await page.evaluate(() => close());
      await page.waitForTimeout(800);
      assert.ok(CASES[0].holds(await stored(page)), 'applied on ' + leave + ' after returning');
      await context.close();
    }
  }
  { // In the background the value is stored, and the screen stays as it was: same field, same text, same result.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    await type(page, field, '4700');
    const shown = () => page.evaluate(() => [document.querySelector('.proForm10').innerText, document.activeElement?.value, document.activeElement?.tagName]);
    const before = await shown();
    await field.evaluate((f) => { window.__field = f; });
    await away(page); await page.waitForTimeout(600);
    assert.ok(CASES[0].holds(await stored(page)), 'stored while hidden');
    assert.deepEqual(await shown(), before, 'nothing moved on the screen');
    assert.equal(await field.evaluate((f) => f === window.__field && document.activeElement === f), true, 'the very same field');
    await back(page); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    assert.notEqual((await shown())[0], before[0], 'Enter applies after returning: the result on screen follows');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // Half typed to a number that would change the structure: the structure is not changed behind the student's back.
    const { context, page } = await studio('beams', 'x');
    await page.getByLabel('Primjer', { exact: true }).selectOption({ label: 'Gerberov nosač' });
    await page.waitForTimeout(400);
    await page.getByLabel('Element', { exact: true }).selectOption({ label: 'Čvor B' });
    const field = page.locator('#contents').getByLabel('x (m)', { exact: true }).first();
    const count = async () => (await stored(page)).nodes.length;
    const nodes = await count();
    await type(page, field, '2'); await away(page); await page.waitForTimeout(400); await back(page);
    assert.equal(await field.evaluate((f) => document.activeElement === f && f.value), '2');
    await page.keyboard.type('5'); await page.keyboard.press('Tab'); await page.waitForTimeout(800);
    assert.equal(await count(), nodes, 'no node was lost');
    assert.ok((await stored(page)).nodes.some((n) => n.x === 25), 'x is 25');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // The page stays visible but loses focus (two windows): the result follows, as on leaving the field.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    await type(page, field, '4700');
    await page.evaluate(() => { document.hasFocus = () => false; document.activeElement.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(800);
    assert.ok(CASES[0].holds(await stored(page)), 'applied in a visible window without focus');
    assert.equal(await page.evaluate(() => document.activeElement?.value), '4700', 'focus stays on the field');
    await context.close();
  }
  { // Return and press a button: the value applies and so does the button.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    await type(page, field, '4700'); await away(page); await back(page);
    const turns = async () => (await stored(page)).parts.find((p) => p.n === 4700)?.r;
    await page.waitForTimeout(300);
    const before = await turns();
    await page.getByRole('button', { name: /Zakreni/ }).click(); await page.waitForTimeout(800);
    assert.notEqual(await turns(), before, 'the rotation applies too');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  // Returned, then the field is left without a pointer click: the value applies as on blur, and the next step keeps it.
  const leaves = {
    Tab: (page) => page.keyboard.press('Tab'),
    'Shift+Tab': (page) => page.keyboard.press('Shift+Tab'),
    'moved focus': (page) => page.evaluate(() => document.querySelector('.proForm10 button').focus()),
    'press released outside the button': async (page) => {
      const b = await page.getByRole('button', { name: /Zakreni/ }).boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
      await page.mouse.move(2, 2); await page.mouse.up();
    },
  };
  for (const [how, leave] of Object.entries(leaves)) {
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    const text = () => page.evaluate(() => document.querySelector('.proForm10').innerText);
    await type(page, field, '1000'); await away(page); await back(page);
    const old = await text();
    await leave(page); await page.waitForTimeout(500);
    assert.ok((await stored(page)).parts.some((p) => p.n === 1000), how + ' · stored');
    assert.notEqual(await text(), old, how + ' · the result on screen follows');
    await page.getByRole('button', { name: /Zakreni/ }).click(); await page.waitForTimeout(800);
    assert.ok((await stored(page)).parts.some((p) => p.n === 1000), how + ' · the next step keeps it');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // Safety net: a button outside the form records a step while a value still waits.
    const { context, page, field } = await studio('circuit', 'Otpor u Ω');
    await type(page, field, '1000'); await away(page); await back(page);
    await page.locator('.proTop10').getByRole('button', { name: 'Na platno' }).click();
    await page.waitForTimeout(1200);
    assert.ok((await stored(page)).parts.some((p) => p.n === 1000), 'kept by the step to the canvas');
    assert.deepEqual(page.errors, []);
    await context.close();
  }
  { // A refused value goes back to the good one when the field is left after returning.
    const { context, page, field } = await studio('music', 'Tempo u BPM');
    const good = await field.inputValue();
    await type(page, field, '1'); await away(page); await back(page);
    await page.keyboard.press('Tab'); await page.waitForTimeout(500);
    assert.equal(await page.getByLabel('Tempo u BPM', { exact: true }).inputValue(), good, 'refused tempo is put back');
    await context.close();
  }
  { // Going to the background while an animation runs adds no step.
    const { context, page } = await studio('math', 'x');
    const run = page.getByRole('button', { name: /^Pokreni klizač/ }).first();
    await run.scrollIntoViewIfNeeded(); await run.click();
    await page.waitForTimeout(300);
    assert.equal(await run.getAttribute('aria-pressed'), 'true', 'the animation is running');
    const before = (await frames(page)).length;
    for (let i = 0; i < 3; i++) { await away(page); await page.waitForTimeout(200); await back(page); }
    await page.waitForTimeout(500);
    assert.equal((await frames(page)).length, before, 'no step from going to the background');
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
