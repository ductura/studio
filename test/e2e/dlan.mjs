#!/usr/bin/env node
// Olovka i dlan na platnima studija (iPad): dlan spušten prije olovke ne smije zauzeti platno ni ostati u radu, a nakon olovke
// prst ne crta. Vrijedi isto pravilo kao na glavnom platnu (Ink.input). Događaji su sintetički; pravi iPad provjerava se ručno.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/dlan.mjs [platno]
import assert from 'node:assert/strict';
import { launch, file, waitStorage, obavijestMotora, serve, PREGLEDNIK } from './podaci-pomocno.mjs';

const browser = await launch(), server = PREGLEDNIK === 'chromium' ? null : await serve();
const only = process.argv[2];
let failed = 0;

async function run(name, body) {
  if (only && only !== name) return;
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  try {
    // Izmišljeni pokazivač se ne može uhvatiti; studiji to inače rade odmah na pritisak.
    await page.addInitScript(() => { Element.prototype.setPointerCapture = () => {}; try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
    await page.goto(server ? server.url + 'index.html' : file);
    await waitStorage(page);
    let canvas;
    // fx i fy su dijelovi širine i visine platna.
    const send = (type, id, kind, fx, fy) => canvas.evaluate((c, [t, i, k, x, y]) => { const r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: k, isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, pressure: k === 'pen' && t !== 'pointerup' ? 0.5 : 0, clientX: r.left + x * r.width, clientY: r.top + y * r.height, bubbles: true, cancelable: true })); }, [type, id, kind, fx, fy]);
    const h = {
      page,
      use: async (locator) => { canvas = locator; await canvas.waitFor(); await page.waitForTimeout(300); },
      studio: async (key) => { await page.evaluate((k) => startPro10(k), key); await h.use(page.locator('.proView10 canvas').first()); },
      down: (id, kind, p) => send('pointerdown', id, kind, ...p),
      move: (id, kind, p) => send('pointermove', id, kind, ...p),
      up: (id, kind, p) => send('pointerup', id, kind, ...p),
      stroke: async (id, kind, from, to) => { await send('pointerdown', id, kind, ...from); await send('pointermove', id, kind, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2); await send('pointermove', id, kind, ...to); await send('pointerup', id, kind, ...to); await page.waitForTimeout(60); },
      // Dlan se spusti i pomakne, olovka povuče potez, dlan se pomakne i digne.
      palmFirst: async (palm, palmTo, from, to) => { await send('pointerdown', 41, 'touch', ...palm); await send('pointermove', 41, 'touch', ...palmTo); await h.stroke(31, 'pen', from, to); await send('pointermove', 41, 'touch', ...palm); await send('pointerup', 41, 'touch', ...palm); await page.waitForTimeout(80); },
      forget: () => page.evaluate(() => { Ink.input.penSeen = false; Ink.input.lastPen = -Infinity; Ink.input.down.clear(); }),
      // Olovka je viđena, ali više nije na platnu ni nedavno.
      later: () => page.waitForTimeout(650),
      state: () => page.evaluate(() => structuredClone(doc.strokes.filter((s) => s.media?.kind === 'pro10').at(-1).media.state)),
    };
    await body(h);
    assert.deepEqual(errors, []);
    console.log(`dlan ${name}: u redu`);
  } catch (e) { failed++; console.error(`dlan ${name}: PAD ${String(e.message || e).slice(0, 600)}`); }
  await ctx.close();
}
const at = (x, y) => [x / 600, y / 360];
const near = (a, b, what, tolerance = 4) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} umjesto ${b}`);

await run('art', async (h) => {
  await h.studio('art');
  const layer = async () => { const s = await h.state(); return s.layers[s.idx].ink; };
  const n = (await layer()).length;
  await h.palmFirst(at(450, 300), at(470, 310), at(100, 100), at(200, 100));
  let ink = await layer();
  assert.equal(ink.length, n + 1, 'jedan potez'); near(ink.at(-1).p[0][0], 100, 'potez olovke'); near(ink.at(-1).p[0][1], 100, 'potez olovke');
  await h.later(); await h.stroke(44, 'touch', at(300, 200), at(350, 220));
  assert.equal((await layer()).length, n + 1, 'prst nakon olovke ne crta');
  await h.forget(); await h.stroke(45, 'touch', at(300, 200), at(350, 220));
  assert.equal((await layer()).length, n + 2, 'bez olovke prst crta');
});

await run('graphic', async (h) => {
  await h.studio('graphic');
  const items = async () => { const s = await h.state(); return s.pages[s.i ?? 0].items; };
  const before = await items(), top = before.at(-1), p = at(top.x, top.y), to = at(top.x - 40, top.y - 20);
  await h.palmFirst(p, at(top.x + 60, top.y + 40), p, to);
  const after = (await items()).at(-1);
  near(after.x, top.x - 40, 'objekt prati olovku (x)', 12); near(after.y, top.y - 20, 'objekt prati olovku (y)', 12);
  await h.later(); await h.stroke(44, 'touch', at(after.x, after.y), at(after.x + 60, after.y + 40));
  assert.deepEqual((await items()).at(-1), after, 'prst nakon olovke ne pomiče objekt');
});

await run('cinema', async (h) => {
  await h.studio('cinema');
  const ink = async () => { const s = await h.state(); return s.shots[s.i].ink; };
  const n = (await ink()).length;
  await h.palmFirst(at(450, 300), at(470, 310), at(100, 100), at(200, 120));
  const list = await ink();
  assert.equal(list.length, n + 1, 'jedan potez'); near(list.at(-1).pts[0][0], 100, 'potez olovke'); near(list.at(-1).pts[0][1], 100, 'potez olovke');
  await h.later(); await h.stroke(44, 'touch', at(300, 200), at(350, 220));
  assert.equal((await ink()).length, n + 1, 'prst nakon olovke ne crta');
});

await run('anatomy', async (h) => {
  await h.studio('anatomy');
  const points = async () => (await h.state()).points;
  const before = await points(), a = before[0], b = before[1];
  await h.palmFirst(at(a.x, a.y), at(a.x + 40, a.y + 30), at(b.x, b.y), at(b.x - 50, b.y + 10));
  const after = await points();
  near(after[1].x, b.x - 50, 'olovka pomiče svoju točku'); near(after[0].x, a.x, 'točka pod dlanom ostaje'); near(after[0].y, a.y, 'točka pod dlanom ostaje');
});

await run('beams', async (h) => {
  await h.studio('beams');
  // Čvorovi se povlače u prikazu sheme.
  await h.page.locator('#contents').getByRole('button', { name: 'Shema', exact: true }).first().click(); await h.page.waitForTimeout(200);
  const spot = (i) => h.page.evaluate((k) => { const s = doc.strokes.filter((q) => q.media?.kind === 'pro10').at(-1).media.state; return NosaciPlatno.toCanvas(s, s.nodes[k].x, s.nodes[k].y); }, i);
  const nodes = async () => (await h.state()).nodes;
  const start = await nodes(), d = await spot(0);
  await h.stroke(45, 'touch', at(...d), at(d[0], d[1] - 70));
  const before = await nodes(), a = await spot(0), b = await spot(1);
  assert.notDeepEqual(before[0], start[0], 'bez olovke prst pomiče čvor');
  await h.palmFirst(at(...a), at(a[0], a[1] - 70), at(...b), at(b[0], b[1] - 70));
  const after = await nodes();
  assert.deepEqual(after[0], before[0], 'čvor pod dlanom ostaje'); assert.notDeepEqual(after[1], before[1], 'olovka pomiče čvor');
  await h.later(); const c = await spot(0); await h.stroke(44, 'touch', at(...c), at(c[0], c[1] - 70));
  assert.deepEqual(await nodes(), after, 'prst nakon olovke pomiče prikaz, a ne čvor');
});

await run('circuit', async (h) => {
  await h.studio('circuit');
  const parts = async () => (await h.state()).parts;
  const before = await parts(), a = before[0], b = before[1];
  await h.palmFirst(at(a.x, a.y), at(a.x + 40, a.y + 40), at(b.x, b.y), at(b.x - 40, b.y + 40));
  const after = await parts();
  assert.deepEqual([after[0].x, after[0].y], [a.x, a.y], 'element pod dlanom ostaje'); assert.notDeepEqual([after[1].x, after[1].y], [b.x, b.y], 'olovka pomiče element');
  await h.later(); await h.stroke(44, 'touch', at(a.x, a.y), at(a.x + 40, a.y + 40));
  assert.deepEqual(await parts(), after, 'prst nakon olovke ne pomiče element');
});

await run('matematika', async (h) => {
  await h.studio('math');
  const racun = async () => (await h.state()).racun;
  const before = await racun();
  await h.palmFirst(at(450, 300), at(400, 270), at(100, 100), at(220, 130));
  const after = await racun();
  assert.equal(after.ink.length, before.ink.length + 1, 'rukopis olovke'); assert.deepEqual(after.view, before.view, 'dlan ne mijenja prikaz');
  await h.later();
  await h.down(51, 'touch', at(250, 180)); await h.down(52, 'touch', at(350, 180)); await h.move(52, 'touch', at(450, 180)); await h.up(51, 'touch', at(250, 180)); await h.up(52, 'touch', at(450, 180));
  await h.page.waitForTimeout(900);
  assert.notDeepEqual((await racun()).view, after.view, 'dva prsta i dalje uvećavaju');
});

await run('platno', async (h) => {
  await h.page.evaluate(() => { useDoc(newDoc(false), 'ink'); boardOpen(); });
  await h.use(h.page.locator('#dialog canvas').first());
  await h.page.locator('#dialog').getByRole('button', { name: 'Olovka', exact: true }).first().click();
  await h.page.waitForTimeout(300);
  const marks = () => h.page.evaluate(() => (doc.board || []).filter((e) => e.op === 'add').length);
  const picture = () => h.page.locator('#dialog canvas').first().evaluate((c) => c.toDataURL());
  await h.stroke(43, 'touch', [0.2, 0.8], [0.3, 0.82]);
  assert.equal(await marks(), 1, 'bez olovke prst crta');
  await h.page.locator('#dialog').getByRole('button', { name: 'Olovka', exact: true }).first().click();
  const n = await marks();
  await h.palmFirst([0.7, 0.7], [0.72, 0.73], [0.2, 0.2], [0.4, 0.25]);
  assert.equal(await marks(), n + 1, 'jedan potez olovkom');
  await h.later(); await h.stroke(44, 'touch', [0.5, 0.5], [0.6, 0.55]);
  assert.equal(await marks(), n + 1, 'prst nakon olovke ne crta');
  const was = await picture();
  await h.down(51, 'touch', [0.4, 0.5]); await h.down(52, 'touch', [0.6, 0.5]); await h.move(52, 'touch', [0.8, 0.5]); await h.up(51, 'touch', [0.4, 0.5]); await h.up(52, 'touch', [0.8, 0.5]);
  await h.page.waitForTimeout(200);
  assert.notEqual(await picture(), was, 'dva prsta i dalje uvećavaju');
});

await run('dorada', async (h) => {
  await h.page.evaluate(() => { example10(); });
  await h.page.waitForFunction(() => typeof Revise10 !== 'undefined' && document.querySelector('.revPic10 canvas'));
  // Ogledna dorada se ne sprema, pa se njezini koraci čitaju iz onoga što se crta.
  await h.page.evaluate(() => { const frame = Revise10.frame; Revise10.frame = (o, r, ...rest) => { window.dorada = r; return frame(o, r, ...rest); }; });
  await h.use(h.page.locator('.revPic10 canvas').first());
  await h.page.waitForTimeout(600);
  await h.palmFirst([0.8, 0.8], [0.82, 0.82], [0.2, 0.2], [0.4, 0.2]);
  const last = () => h.page.evaluate(() => window.dorada?.steps.at(-1));
  const s = await last();
  near(s.p[0][0], 0.2, 'zadnji potez je od olovke', 0.02);
  const count = await h.page.evaluate(() => window.dorada.steps.length);
  await h.later(); await h.stroke(44, 'touch', [0.5, 0.5], [0.6, 0.55]);
  assert.equal(await h.page.evaluate(() => window.dorada.steps.length), count, 'prst nakon olovke ne crta');
});

await run('stroj', async (h) => {
  await h.studio('tech');
  const yaw = async () => (await h.state()).yaw;
  const before = await yaw();
  await h.palmFirst([0.7, 0.7], [0.7, 0.7], [0.3, 0.4], [0.45, 0.4]);
  assert.notEqual(await yaw(), before, 'olovka okreće pogled');
});

await run('model', async (h) => {
  await h.page.evaluate(() => openDesk());
  await h.use(h.page.locator('#dialog canvas.orbit').first());
  const picture = () => h.page.locator('#dialog canvas.orbit').first().evaluate((c) => c.toDataURL());
  const was = await picture();
  await h.palmFirst([0.7, 0.7], [0.7, 0.7], [0.3, 0.4], [0.5, 0.45]);
  assert.notEqual(await picture(), was, 'olovka okreće model');
});

await browser.close();
server?.stop();
if (failed) { console.error(`dlan: palo ${failed}`); process.exit(1); }
console.log('dlan: svi prošli');
