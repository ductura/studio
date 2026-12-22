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
      // Olovka pritisne gumb u ploči; gumb mora preživjeti pritisak (bez toga pravi preglednik ne šalje klik).
      press: async (name) => { assert.ok(await page.locator('#dialog').getByRole('button', { name, exact: true }).first().evaluate((b) => { b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 31, pointerType: 'pen', button: 0, bubbles: true })); if (!b.isConnected) return false; b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 31, pointerType: 'pen', button: 0, bubbles: true })); b.click(); return true; }), 'gumb je ostao pod olovkom: ' + name); await page.waitForTimeout(60); },
      // Druga ruka ili tipkovnica: klik bez olovke.
      click: async (name) => { await page.locator('#dialog').getByRole('button', { name, exact: true }).first().evaluate((b) => b.click()); await page.waitForTimeout(60); },
      picture: (selector = '.proView10 canvas') => page.locator(selector).first().evaluate((c) => c.toDataURL()),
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
  await h.later(); assert.match(await h.page.locator('.stkHint').innerText(), /prst samo pomiče prikaz/, 'uputa vrijedi i nakon olovke');
  const c = await spot(0); await h.stroke(44, 'touch', at(...c), at(c[0], c[1] - 70));
  assert.deepEqual(await nodes(), after, 'prst nakon olovke pomiče prikaz, a ne čvor');
  // U dijagramu nema crtanja, pa dodir prstom očitava vrijednost kao i prije olovke.
  await h.press('M'); await h.later(); const p = await spot(0), q = await spot(1), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], was = await h.picture();
  assert.match(await h.page.locator('.stkHint').innerText(), /očita/, 'uputa dijagrama');
  await h.stroke(46, 'touch', at(...mid), at(...mid)); await h.page.waitForTimeout(100);
  assert.notEqual(await h.picture(), was, 'prst nakon olovke očitava dijagram');
});

await run('statika-gumb', async (h) => {
  await h.studio('beams');
  await h.page.locator('#contents').getByRole('button', { name: 'Shema', exact: true }).first().click(); await h.page.waitForTimeout(200);
  const spot = (i) => h.page.evaluate((k) => { const s = doc.strokes.filter((q) => q.media?.kind === 'pro10').at(-1).media.state; return NosaciPlatno.toCanvas(s, s.nodes[k].x, s.nodes[k].y); }, i);
  const size = async () => { const s = await h.state(); return [s.nodes.length, s.members.length, s.loads.length]; };
  // Alat koji mijenja ploču na dodir: dlan ispod olovke ne smije ništa obrisati ni dodati.
  const whole = await size(), a = await spot(0);
  await h.press('Obriši'); await h.later(); await h.forget();
  await h.down(41, 'touch', at(...a)); await h.press('Odaberi'); await h.up(41, 'touch', at(...a));
  assert.deepEqual(await size(), whole, 'dlan ne briše');
  await h.forget(); await h.click('Oslonac'); const support = (await h.state()).nodes[0].s; await h.stroke(42, 'touch', at(...a), at(...a));
  assert.notEqual((await h.state()).nodes[0].s, support, 'prst bez olovke mijenja oslonac'); await h.click('Odaberi');
  for (const how of ['press', 'click']) {
    await h.forget(); const b = await spot(0); assert.deepEqual(await size(), whole);
    await h.down(41, 'touch', at(...b)); await h.move(41, 'touch', at(b[0], b[1] - 70)); await h[how]('Očisti ploču');
    assert.deepEqual(await size(), [0, 0, 0], 'ploča je očišćena');
    await h.move(41, 'touch', at(b[0], b[1] - 40)); await h.down(31, 'pen', at(300, 320)); await h.up(31, 'pen', at(300, 320)); await h.up(41, 'touch', at(b[0], b[1]));
    await h.press('N'); assert.deepEqual(await size(), [0, 0, 0], 'stari čvorovi se ne vraćaju: ' + how);
    if (how === 'press') { await h.click('Shema'); while ((await size())[0] === 0) await h.page.evaluate(() => { [...document.querySelectorAll('#dialog button')].find((b) => /^Poništi/.test(b.getAttribute('aria-label') || b.textContent)).click(); }); await h.click('Shema'); await h.click('Odaberi'); }
  }
});

await run('film-gumb', async (h) => {
  await h.studio('cinema');
  const ink = async () => { const s = await h.state(); return s.shots[s.i].ink.map((q) => q.pts[0]); };
  const n = (await ink()).length;
  await h.stroke(1, 'touch', at(100, 100), at(150, 100)); await h.stroke(2, 'touch', at(100, 200), at(150, 200));
  // Dlan ostavi točku, olovka ukloni zadnji potez pa crta: prvi potez mora ostati.
  await h.down(41, 'touch', at(450, 300)); await h.press('Ukloni potez');
  assert.equal((await ink()).length, n + 1, 'uklonjen je potez, a ne točka dlana'); assert.deepEqual((await ink()).at(-1), [100, 100]);
  await h.stroke(31, 'pen', at(300, 50), at(350, 50)); await h.up(41, 'touch', at(450, 300));
  assert.deepEqual((await ink()).slice(n), [[100, 100], [300, 50]], 'stvarni potez ostaje');
  // Isto kad gumb pritisne prst: dodir je uklonjen s ploče, a potez olovke ne briše ništa.
  await h.forget(); await h.down(42, 'touch', at(450, 300)); await h.click('Ukloni potez'); await h.stroke(31, 'pen', at(320, 80), at(360, 80));
  assert.deepEqual((await ink()).slice(n), [[100, 100], [300, 50], [320, 80]], 'potezi ostaju');
  await h.later(); await h.stroke(44, 'touch', at(300, 200), at(350, 220));
  assert.match(await h.page.locator('.proAlert10').innerText(), /prst/, 'studio kaže zašto prst ne crta');
  await h.stroke(31, 'pen', at(300, 90), at(350, 90)); assert.equal(await h.page.locator('.proAlert10').innerText(), '', 'poruka nestaje kad olovka crta');
});

await run('anatomija-gumb', async (h) => {
  await h.studio('anatomy');
  const before = await h.state(), last = before.points.at(-1), n = before.points.length;
  await h.stroke(5, 'touch', at(last.x, last.y), at(last.x + 3, last.y));
  for (const how of ['press', 'click']) {
    await h.forget(); const s = await h.state(), p = s.points[s.i], k = s.points.length;
    await h.down(41, 'touch', at(p.x, p.y)); await h[how]('Ukloni oznaku');
    assert.equal((await h.state()).points.length, k - 1);
    await h.stroke(31, 'pen', at(560, 20), at(570, 30)); await h.up(41, 'touch', at(p.x, p.y));
    const t = await h.state(); assert.equal(t.points.length, k - 1); assert.ok(t.i >= 0 && t.i < t.points.length, 'odabir postoji'); assert.deepEqual([t.points[t.i].x, t.points[t.i].y], [570, 30], 'olovka pomiče odabranu oznaku');
  }
  assert.equal((await h.state()).points.length, n - 2);
  await h.later(); await h.stroke(44, 'touch', at(300, 300), at(310, 300)); const t = await h.state();
  assert.deepEqual([t.points[t.i].x, t.points[t.i].y], [310, 300], 'uputa kaže dodirni, pa prst radi i nakon olovke');
});

await run('grafika-klizac', async (h) => {
  await h.studio('graphic');
  const item = async () => { const s = await h.state(); return s.pages[0].items.at(-1); };
  const t = await item();
  await h.down(41, 'touch', at(t.x, t.y));
  await h.page.locator('#dialog input[aria-label="Širina"]').first().evaluate((i) => { i.value = 100; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); });
  await h.stroke(31, 'pen', at(t.x, t.y), at(t.x + 40, t.y)); await h.up(41, 'touch', at(t.x, t.y));
  assert.equal((await item()).w, 100, 'širina s klizača ostaje'); near((await item()).x, t.x + 40, 'olovka pomiče objekt', 12);
});

await run('circuit', async (h) => {
  await h.studio('circuit');
  const parts = async () => (await h.state()).parts;
  const before = await parts(), a = before[0], b = before[1];
  await h.palmFirst(at(a.x, a.y), at(a.x + 40, a.y + 40), at(b.x, b.y), at(b.x - 40, b.y + 40));
  const after = await parts();
  assert.deepEqual([after[0].x, after[0].y], [a.x, a.y], 'element pod dlanom ostaje'); assert.notDeepEqual([after[1].x, after[1].y], [b.x, b.y], 'olovka pomiče element');
  // Uputa kaže da se element pomiče prstom, a ploča nema prikaz koji bi prst umjesto toga pomicao.
  await h.stroke(43, 'touch', at(a.x, a.y), at(a.x + 40, a.y + 40));
  assert.deepEqual(await parts(), after, 'dlan odmah nakon olovke ne pomiče element');
  await h.later(); await h.stroke(44, 'touch', at(a.x, a.y), at(a.x + 40, a.y + 40));
  assert.deepEqual([(await parts())[0].x, (await parts())[0].y], [a.x + 40, a.y + 40], 'prst nakon olovke pomiče element');
});

await run('strujni-gumb', async (h) => {
  await h.studio('circuit');
  const before = await h.state(), a = before.parts[0], b = before.parts[1];
  // Dlan na elementu, olovka na gumbu: pomak dlana se vraća, promjena s gumba ostaje.
  await h.down(41, 'touch', at(b.x, b.y)); await h.move(41, 'touch', at(b.x + 20, b.y + 20)); await h.press('Zakreni 90°');
  let s = await h.state(); assert.deepEqual([s.parts[1].x, s.parts[1].y, s.parts[1].r], [b.x, b.y, (b.r + 1) % 4], 'zakretanje bez pomaka dlana');
  await h.stroke(31, 'pen', at(a.x, a.y), at(a.x + 10, a.y)); await h.up(41, 'touch', at(b.x, b.y));
  s = await h.state(); assert.equal(s.parts[1].r, (b.r + 1) % 4, 'zakretanje ostaje'); assert.equal(s.parts[1].x, b.x, 'element ostaje');
  // Dlan na priključku ne započinje vodič olovci.
  const o = s.parts.find((q) => q.r % 2 === 0), port = [o.x + 36, o.y], hint = () => h.page.locator('.proRight10 small').first().innerText();
  await h.later(); await h.down(42, 'touch', at(...port)); assert.match(await hint(), /drugi priključak/);
  await h.down(31, 'pen', at(300, 330)); await h.up(31, 'pen', at(300, 330)); assert.match(await hint(), /Pomakni element/, 'dlan ne ostavlja započet vodič');
});

await run('matematika', async (h) => {
  await h.studio('math');
  const racun = async () => (await h.state()).racun;
  const before = await racun();
  await h.palmFirst(at(450, 300), at(400, 270), at(100, 100), at(220, 130));
  const after = await racun();
  assert.equal(after.ink.length, before.ink.length + 1, 'rukopis olovke'); assert.deepEqual(after.view, before.view, 'dlan ne mijenja prikaz');
  // Dlan koji dodiruje na dva mjesta, a ne miče se, također ustupa mjesto.
  await h.later(); await h.down(47, 'touch', at(450, 300)); await h.down(48, 'touch', at(480, 320)); await h.stroke(31, 'pen', at(100, 60), at(220, 60)); await h.up(47, 'touch', at(450, 300)); await h.up(48, 'touch', at(480, 320));
  const two = await racun(); assert.equal(two.ink.length, before.ink.length + 2, 'olovka piše uz dlan s dva dodira'); assert.deepEqual(two.view, before.view);
  await h.later();
  await h.down(51, 'touch', at(250, 180)); await h.down(52, 'touch', at(350, 180)); await h.move(52, 'touch', at(450, 180)); await h.up(51, 'touch', at(250, 180)); await h.up(52, 'touch', at(450, 180));
  await h.page.waitForTimeout(900);
  assert.notDeepEqual((await racun()).view, after.view, 'dva prsta i dalje uvećavaju');
  // Namjerno uvećavanje ostaje i kad olovka dodirne platno prije nego što se prsti dignu.
  const zoomed = (await racun()).view;
  await h.down(51, 'touch', at(250, 180)); await h.down(52, 'touch', at(350, 180)); await h.move(52, 'touch', at(450, 180));
  await h.down(31, 'pen', at(100, 100)); await h.up(31, 'pen', at(100, 100)); await h.up(51, 'touch', at(250, 180)); await h.up(52, 'touch', at(450, 180));
  await h.page.waitForTimeout(900); const kept = (await racun()).view;
  assert.ok(kept[1] - kept[0] < (zoomed[1] - zoomed[0]) * 0.8, 'olovka ne poništava uvećanje');
  // Dva pomaka jedan za drugim: odgođeno spremanje prvoga ne prekida drugi.
  await h.forget(); await h.stroke(53, 'touch', at(200, 200), at(240, 200)); await h.down(54, 'touch', at(200, 200)); await h.move(54, 'touch', at(220, 200)); await h.page.waitForTimeout(800); const half = (await racun()).view;
  await h.move(54, 'touch', at(300, 200)); await h.up(54, 'touch', at(300, 200)); await h.page.waitForTimeout(900);
  assert.notDeepEqual((await racun()).view, half, 'drugi pomak se nastavlja');
});

await run('dijagram', async (h) => {
  await h.page.evaluate(() => startPro10('diagrams'));
  await h.use(h.page.locator('.dgmBoard>svg'));
  const view = () => h.page.locator('.dgmBoard>svg>g').first().getAttribute('transform');
  // Sredina znaka osobe, u dijelovima širine i visine plohe.
  const spot = (name) => h.page.evaluate((t) => {
    const s = doc.strokes.filter((q) => q.media?.kind === 'pro10').at(-1)?.media.state || Dijagrami.initial(), id = s.nodes.find((n) => n.t === t).id, q = DijagramiPlatno.sheet(s).hits.find((x) => x.id === id);
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.dgmBoard g')).transform), r = document.querySelector('.dgmBoard svg').getBoundingClientRect();
    return { id, at: [(m.e + m.a * (q.x + q.w / 2)) / r.width, (m.f + m.a * (q.y + 22)) / r.height] };
  }, name);
  const picked = () => h.page.locator('.dgmPick').inputValue().then(Number);
  const person = await spot('Ivana'), was = await view();
  // Dlan povuče prikaz, a olovka dodirne osobu: prikaz se vraća, bez uvećanja, i olovka odabire.
  await h.palmFirst([0.08, 0.9], [0.2, 0.8], person.at, person.at);
  assert.equal(await view(), was, 'dlan ne pomiče ni ne uvećava prikaz'); assert.equal(await picked(), person.id, 'olovka odabire osobu');
  // Dlan leži, olovka povlači odabranu osobu, dlan se pomiče i diže.
  await h.later(); await h.forget(); const p = await spot('Ivana');
  await h.palmFirst([0.08, 0.9], [0.2, 0.8], p.at, [p.at[0] + 0.08, p.at[1]]);
  assert.equal(await view(), was, 'prikaz miruje dok olovka povlači'); assert.ok((await h.state()).off[person.id]?.[0] > 0, 'olovka pomiče osobu');
  // Dlan s dva dodira: ni uz njega nema uvećanja.
  await h.later(); const moved = await h.state(), still = await view();
  await h.down(47, 'touch', [0.06, 0.9]); await h.down(48, 'touch', [0.12, 0.94]); await h.stroke(31, 'pen', [0.9, 0.05], [0.9, 0.05]); await h.move(48, 'touch', [0.3, 0.7]); await h.up(48, 'touch', [0.3, 0.7]); await h.up(47, 'touch', [0.06, 0.9]);
  assert.equal(await view(), still, 'dlan s dva dodira ne uvećava'); assert.deepEqual(await h.state(), moved);
  // Dva prsta i dalje uvećavaju, i nakon olovke.
  await h.later(); await h.down(51, 'touch', [0.4, 0.5]); await h.down(52, 'touch', [0.6, 0.5]); await h.move(52, 'touch', [0.8, 0.5]); await h.up(51, 'touch', [0.4, 0.5]); await h.up(52, 'touch', [0.8, 0.5]);
  assert.notEqual(await view(), still, 'dva prsta uvećavaju');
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
  // Pomak dlana se vraća, a slika se odmah ponovno crta: ostaje samo okret olovkom.
  const start = await h.picture();
  await h.down(41, 'touch', [0.7, 0.7]); await h.move(41, 'touch', [0.9, 0.8]); assert.notEqual(await h.picture(), start, 'dlan je okrenuo pogled');
  await h.down(31, 'pen', [0.3, 0.4]); assert.equal(await h.picture(), start, 'pogled je vraćen i nacrtan'); await h.up(31, 'pen', [0.3, 0.4]); await h.up(41, 'touch', [0.9, 0.8]);
  assert.equal(await yaw(), before, 'okret dlanom nije spremljen');
  await h.stroke(31, 'pen', [0.3, 0.4], [0.45, 0.4]); const alone = await yaw(); assert.notEqual(alone, before, 'olovka okreće pogled');
  await h.stroke(31, 'pen', [0.45, 0.4], [0.3, 0.4]); near(await yaw(), before, 'natrag', 0.01);
  await h.later(); await h.palmFirst([0.7, 0.7], [0.9, 0.8], [0.3, 0.4], [0.45, 0.4]);
  near(await yaw(), alone, 'okret je samo od olovke', 0.01);
});

await run('model', async (h) => {
  await h.page.evaluate(() => openDesk());
  await h.use(h.page.locator('#dialog canvas.orbit').first());
  const picture = () => h.picture('#dialog canvas.orbit');
  const was = await picture();
  await h.down(41, 'touch', [0.7, 0.7]); await h.move(41, 'touch', [0.9, 0.8]); assert.notEqual(await picture(), was, 'dlan je okrenuo model');
  await h.down(31, 'pen', [0.3, 0.4]); assert.equal(await picture(), was, 'model je vraćen i nacrtan');
  await h.move(31, 'pen', [0.5, 0.45]); await h.up(31, 'pen', [0.5, 0.45]); await h.up(41, 'touch', [0.9, 0.8]);
  assert.notEqual(await picture(), was, 'olovka okreće model');
});

await browser.close();
server?.stop();
if (failed) { console.error(`dlan: palo ${failed}`); process.exit(1); }
console.log('dlan: svi prošli');
