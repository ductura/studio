#!/usr/bin/env node
// Two tabs, one note: whatever a tab shows as done must still be there after a reload, or the student must have been told.
// Run: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kartice-citanje.mjs [case]
import { serve, launch } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch();
const state = (page) => page.evaluate(() => [...docs.values()].filter((d) => !d.demo11).map((d) => JSON.stringify({ name: d.name, studio: d.strokes.filter((s) => s.media).length, ink: d.strokes.filter((s) => !s.media).length, board: d.board?.length || 0, pages: (d.pages || []).length, trashed: !!d.trashed })).sort());
const told = (page) => page.evaluate(() => /drugoj kartici/.test((document.getElementById('dialog').open ? document.getElementById('dialog').innerText : '') + (document.getElementById('toast')?.textContent || '')));

async function open(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('dialog', (d) => d.accept());
  await page.goto(server.url);
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
  await page.waitForTimeout(400);
  await page.evaluate(() => { close(); changeView('both'); });
  return page;
}
async function stroke(page) {
  const box = await page.locator('#surface').boundingBox();
  await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down();
  await page.mouse.move(box.x + 180, box.y + 130, { steps: 5 }); await page.mouse.up();
}
const add = (page) => page.locator('.proTools10 button', { hasText: '+ Otpornik' }).click();
const actions = {
  studio: async (b) => { await b.evaluate(() => openPro10('circuit', doc)); await add(b); await b.waitForTimeout(600); await b.locator('#close').click(); },
  board: async (b) => {
    await b.locator('#board7').click();
    await b.locator('.boardTop button', { hasText: 'Tekst' }).click();
    await b.locator('.boardPanel textarea').fill('Bilješka s platna');
    await b.locator('.boardPanel button', { hasText: /Spremi|Dodaj|Umetni/ }).first().click();
  },
  rename: async (b) => { await b.evaluate(() => editItem(doc)); await b.getByLabel('Naziv bilješke').fill('Novo ime'); await b.getByRole('button', { name: 'Spremi naziv' }).click(); },
  sheet: (b) => b.locator('#newSheet').click(),
  trash: async (b) => { await b.evaluate(() => editItem(doc)); await b.getByRole('button', { name: /Premjesti u koš/ }).click(); },
};

// Each case gets tab A with a saved note and returns the tab whose work is checked.
const cases = {};
for (const [name, act] of Object.entries(actions)) {
  cases['read-only tab: ' + name] = async (a, context) => { const b = await open(context); await act(b); return { page: b }; };
}
cases['read-only tab: purge a note the other tab is editing'] = async (a, context) => {
  const b = await open(context);
  await actions.trash(b);
  await b.evaluate(() => inTrash([...docs.values()].find((d) => d.trashed)));
  await b.getByRole('button', { name: 'Trajno izbriši' }).click();
  await b.getByRole('button', { name: 'Trajno izbriši' }).click();
  await b.waitForTimeout(600);
  await stroke(a); await a.waitForTimeout(500);
  // The writer's note must survive whole; what the other tab shows does not matter here.
  return { page: a };
};
for (const [name, act] of Object.entries({ studio: actions.studio, rename: actions.rename, sheet: actions.sheet })) {
  cases['"Uređuj ovdje" after work in the read-only tab: ' + name] = async (a, context) => {
    const b = await open(context);
    await act(b);
    const shown = await state(b);
    await b.evaluate(() => close());
    await b.locator('#kartica13 button').click();
    await b.waitForTimeout(600);
    return { page: b, shown };
  };
}
cases['the lock is taken while a studio is open'] = async (a, context) => {
  await a.evaluate(() => openPro10('circuit', doc)); await add(a); await a.waitForTimeout(800);
  const b = await open(context);
  await b.locator('#kartica13 button').click(); await b.waitForTimeout(600);
  await add(a).catch(() => {}); await add(a).catch(() => {}); await a.waitForTimeout(900);
  return { page: a };
};
cases['the lock is taken before the studio has saved'] = async (a, context) => {
  const b = await open(context);
  await b.evaluate(() => close());
  await a.evaluate(() => openPro10('circuit', doc));
  await add(a);
  await b.locator('#kartica13 button').click(); await b.waitForTimeout(800);
  return { page: a };
};

const only = process.argv[2];
let failed = 0;
for (const [name, run] of Object.entries(cases)) {
  if (only && !name.includes(only)) continue;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}'));
  try {
    const a = await open(context);
    await a.evaluate(() => Kuke.useDoc(newDoc(false), 'both'));
    await stroke(a); await a.waitForTimeout(500);
    const result = await run(a, context);
    const shown = result.shown || await state(result.page), warned = await told(result.page);
    await result.page.reload();
    await result.page.waitForFunction(() => storage11.status === 'ok');
    await result.page.waitForTimeout(400);
    const kept = await state(result.page);
    const ok = warned || JSON.stringify(shown) === JSON.stringify(kept);
    if (!ok) failed++;
    console.log(ok ? 'ok  ' : 'LOST', name, ok ? (warned ? '(told)' : '') : `\n     shown ${shown}\n     kept  ${kept}`);
  } catch (e) {
    // A blocked control is a fix too, but a person has to look: say what did not work.
    failed++;
    console.log('STEP', name, e.message.split('\n')[0]);
  } finally {
    await context.close();
  }
}
await browser.close();
server.stop();
console.log(failed ? `${failed} case(s) failed` : 'all cases passed');
process.exit(failed ? 1 : 0);
