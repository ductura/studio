#!/usr/bin/env node
// Podaci u pregledniku (Studio 13): dnevnik poteza, migracije, više kartica, kvota, zatvaranje,
// nečitljivi zapisi, brisanje, kopija cijele bilježnice, uvoz u Workeru, premotavanje, podsjetnik.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/podaci.mjs [filtar]
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { launch, serve, synth, waitStorage, hashOf, wait, out, file, baseline, root } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const only = process.argv[2];
const browser = await launch();
const server = await serve(5391);
const results = [], measures = {};
const errors = [];

async function open(ctx, url = server.url) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(url + ' ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(url + ' ' + m.text()); });
  await page.goto(url);
  await waitStorage(page);
  await page.evaluate(() => { if (dialog.open) close(); });
  return page;
}
const newCtx = (extra = {}) => browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, bypassCSP: true, ...extra });
async function scenario(name, fn) {
  if (only && !name.includes(only)) return;
  const t = Date.now();
  try { await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error('vremensko ograničenje scenarija (150 s)')), 150000))]); results.push([name, 'prošlo', Date.now() - t]); console.log('prošlo ', name); }
  catch (e) { results.push([name, 'palo: ' + e.message.split('\n')[0], Date.now() - t]); console.log('PALO   ', name, '\n', e.stack); }
}
const sleep = wait;

// 1. Dnevnik poteza i kompaktne točke (P-009, P-020)
await scenario('P-009/P-020 spremanje poteza i zapis točaka', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const r = await page.evaluate(async ({ synth, hashOf }) => {
    const mk = eval(synth), h = eval(hashOf);
    const d = mk(4668); useDoc(d); storeDoc(d);
    await new Promise((r) => setTimeout(r, 2500));
    const times = [], ow = Pohrana13.write;
    Pohrana13.write = function () { const a = performance.now(); const o = ow.apply(this, arguments); times.push(performance.now() - a); return o; };
    const longtasks = [];
    new PerformanceObserver((l) => longtasks.push(...l.getEntries().map((e) => e.duration))).observe({ entryTypes: ['longtask'] });
    for (let k = 0; k < 45; k++) {
      const s = JSON.parse(JSON.stringify(d.strokes[k * 3])); s.at += 5e7 + k;
      d.strokes.push(s); plan(); storeDoc(d);
      await new Promise((r) => setTimeout(r, 120));
    }
    await new Promise((r) => setTimeout(r, 500));
    Pohrana13.write = ow;
    // Staro ponašanje: cijeli zapis jednim put-om.
    const t0 = performance.now(); const rec = Compact11.pack({ ...d, revision8: 'x', id: 'staro-mjerenje' });
    const tx = db.transaction('pages', 'readwrite'); tx.objectStore('pages').put(rec); const legacyMs = performance.now() - t0;
    await new Promise((r) => (tx.oncomplete = r));
    const del = db.transaction('pages', 'readwrite'); del.objectStore('pages').delete('staro-mjerenje'); await new Promise((r) => (del.oncomplete = r));
    // Veličina zapisa.
    const q = db.transaction(['pages', 'strokes13']);
    const segs = q.objectStore('strokes13').getAll(Pohrana13.range(d.id)), head = q.objectStore('pages').get(d.id);
    await new Promise((r) => (q.oncomplete = r));
    let bytes = new Blob([JSON.stringify(head.result)]).size, extra = 0;
    for (const g of segs.result) { const n = new Blob([JSON.stringify(g, (k, v) => { if (v instanceof Uint8Array) { extra += v.byteLength; return 0; } return v; })]).size; bytes += n; }
    bytes += extra;
    const jsonBytes = new Blob([JSON.stringify(Compact11.pack({ ...d }))]).size;
    times.sort((a, b) => a - b);
    return { id: d.id, hash: await h(d), n: d.strokes.length, median: times[times.length >> 1], p95: times[Math.floor(times.length * .95)], max: times.at(-1),
      legacyMs, segments: segs.result.length, bytes, jsonBytes, longtasks, memory: [...memory] };
  }, { synth, hashOf });
  measures.spremanje = r;
  assert.equal(r.memory.length, 0);
  assert.ok(r.median < 16, 'medijan zapisa potega ' + r.median);
  assert.ok(r.jsonBytes / r.bytes >= 4, 'zapis nije 4 puta manji: ' + r.jsonBytes + ' / ' + r.bytes);
  assert.ok(r.segments < 60, 'segmenti se ne sažimaju: ' + r.segments);
  await page.reload(); await waitStorage(page);
  const back = await page.evaluate(async ({ hashOf, id }) => { const d = docs.get(id); return { n: d.strokes.length, hash: await eval(hashOf)(d), schema: d.schemaVersion }; }, { hashOf, id: r.id });
  assert.equal(back.n, r.n); assert.equal(back.hash, r.hash, 'otisak nakon ponovnog učitavanja'); assert.equal(back.schema, 12);
  await ctx.close();
});

await scenario('P-009 prisilno zatvaranje usred crtanja gubi najviše zadnji potez', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Zatvaranje'; useDoc(d); window.__id = d.id; });
  const box = await page.locator('#surface').boundingBox();
  for (let k = 0; k < 6; k++) {
    await page.mouse.move(box.x + 100, box.y + 100 + k * 30); await page.mouse.down();
    for (let i = 1; i < 12; i++) await page.mouse.move(box.x + 100 + i * 15, box.y + 100 + k * 30 + (i % 3) * 4);
    if (k < 5) { await page.mouse.up(); await sleep(150); }
  }
  const id = await page.evaluate(() => window.__id);
  await page.close({ runBeforeUnload: false });
  const page2 = await open(ctx);
  const n = await page2.evaluate((id) => docs.get(id)?.strokes.length ?? -1, id);
  assert.ok(n >= 5, 'sačuvano poteza: ' + n);
  await ctx.close();
});

// 2. Migracije i nečitljivi zapisi (P-008, P-013)
await scenario('P-008/P-013 migracija pravih V11 zapisa i karantena', async () => {
  const ctx0 = await newCtx(); const old = await ctx0.newPage();
  await old.goto(baseline); await old.waitForTimeout(1500);
  const made = await old.evaluate(async ({ synth }) => {
    const mk = eval(synth), made = [];
    for (const build of [() => flightExample(newDoc(false)), () => notebookDemo(newDoc(false), sample), () => mk(300, 'Sintetički V11')]) {
      const d = build(); docs.set(d.id, d); storeDoc(d, false);
    }
    await new Promise((r) => setTimeout(r, 1500));
    const rows = await new Promise((res) => { const q = db.transaction('pages').objectStore('pages').getAll(); q.onsuccess = () => res(q.result); });
    for (const raw of rows) { const d = Compact11.unpack(raw); made.push({ raw, hash: await digest(JSON.stringify(Papers.pack(d))), events: d.strokes.length + d.edits.length + (d.board?.length || 0) }); }
    return made;
  }, { synth });
  await ctx0.close();
  assert.ok(made.length >= 3, 'V11 zapisa: ' + made.length);
  assert.ok(made.every((m) => m.raw.schemaVersion === undefined && !m.raw._log13));
  const ctx = await newCtx(); const page = await open(ctx);
  await page.evaluate(async (rows) => {
    const tx = db.transaction('pages', 'readwrite');
    for (const r of rows) tx.objectStore('pages').put(r);
    tx.objectStore('pages').put({ id: 'kvar-1', name: 5, strokes: 'x' });
    tx.objectStore('pages').put({ id: 'kvar-2', name: 'Loš studio', body: '', edits: [], strokes: [], studio: 'nepoznato' });
    await new Promise((r) => (tx.oncomplete = r));
  }, made.map((m) => m.raw));
  await page.reload(); await waitStorage(page); await sleep(800);
  const check = () => page.evaluate(async ({ hashOf, ids }) => {
    const h = eval(hashOf), res = {};
    for (const id of ids) { const d = docs.get(id); res[id] = d && { hash: await h(d), events: d.strokes.length + d.edits.length + (d.board?.length || 0), schema: d.schemaVersion, rev: d.revision8 }; }
    const q = db.transaction(['quarantine13', 'backup13', 'pages']);
    const quarantine = q.objectStore('quarantine13').getAll(), backups = q.objectStore('backup13').getAll(), stored = q.objectStore('pages').getAll();
    await new Promise((r) => (q.oncomplete = r));
    return { res, quarantine: quarantine.result.map((x) => [x.id, x.reason]), backups: backups.result.length, stored: stored.result.map((x) => [x.id, x.schemaVersion, !!x._log13]) };
  }, { hashOf, ids: made.map((m) => m.raw.id) });
  const a = await check();
  for (const m of made) {
    assert.equal(a.res[m.raw.id].hash, m.hash, 'otisak ' + m.raw.name);
    assert.equal(a.res[m.raw.id].events, m.events, 'broj događaja ' + m.raw.name);
    assert.equal(a.res[m.raw.id].schema, 12);
  }
  assert.equal(a.backups, 0, 'kopija izvora mora nestati nakon potvrde');
  assert.deepEqual(a.quarantine.map((x) => x[0]).sort(), ['kvar-1', 'kvar-2']);
  assert.ok(a.stored.filter((x) => made.some((m) => m.raw.id === x[0])).every((x) => x[1] === 12));
  // Ponovno pokretanje ne mijenja ništa (idempotentno).
  await page.reload(); await waitStorage(page); await sleep(600);
  const b = await check();
  for (const m of made) { assert.equal(b.res[m.raw.id].hash, m.hash); assert.equal(b.res[m.raw.id].rev, a.res[m.raw.id].rev, 'revizija se ne smije mijenjati'); }
  assert.equal(b.backups, 0);
  // Nečitljivi zapisi se vide u Oporavku i mogu se izvesti; ostali radovi se otvaraju.
  const exported = await page.evaluate(async () => {
    await Bilj13.quarantine(); await new Promise((r) => setTimeout(r, 300));
    const rows = [...document.querySelectorAll('#contents .name8')].map((n) => n.textContent);
    const q = await new Promise((res) => { const r = db.transaction('quarantine13').objectStore('quarantine13').getAll(); r.onsuccess = () => res(r.result); });
    const parsed = JSON.parse(Bilj13.rawJson(q.find((x) => x.id === 'kvar-2')));
    return { rows, id: parsed.id, format: parsed.format, storage: storage11.failed };
  });
  assert.equal(exported.rows.length, 2); assert.equal(exported.id, 'kvar-2'); assert.equal(exported.format, 'ductura-sirovi-zapis');
  assert.ok(exported.storage >= 2);
  await page.screenshot({ path: join(out, 'podaci_karantena.png') });
  await ctx.close();
});

// 3. Dvije kartice (P-010), na http i na file://
for (const [label, url] of [['PWA', () => server.url], ['samostalni HTML', () => file]]) {
  await scenario('P-010 dvije kartice, ' + label, async () => {
    const ctx = await newCtx(); const a = await open(ctx, url());
    const id = await a.evaluate(() => { const d = newDoc(false); d.name = 'Dvije kartice'; useDoc(d); const s = { sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [30, 30, 90, 1]] }; d.strokes.push(s); plan(); storeDoc(d); return d.id; });
    await sleep(1200);
    const b = await open(ctx, url());
    await b.evaluate((id) => { useDoc(docs.get(id)); }, id); await sleep(600);
    const mode = await b.evaluate(() => Kartice13.mode);
    assert.ok(await b.locator('#kartica13').isVisible(), 'druga kartica prikazuje "otvoreno drugdje" (' + mode + ')');
    assert.ok(!(await a.locator('#kartica13').isVisible()));
    // Pisanje u drugoj kartici ne radi.
    const box = await b.locator('#surface').boundingBox();
    await b.mouse.move(box.x + 100, box.y + 100); await b.mouse.down(); await b.mouse.move(box.x + 200, box.y + 160); await b.mouse.up();
    assert.equal(await b.evaluate(() => doc.strokes.length), 1);
    await b.screenshot({ path: join(out, 'podaci_dvije_kartice_' + (label === 'PWA' ? 'pwa' : 'html') + '.png') });
    // Preuzimanje uređivanja.
    await b.locator('#kartica13 button').click(); await sleep(700);
    assert.ok(!(await b.locator('#kartica13').isVisible()), 'nakon preuzimanja nema trake');
    assert.ok(await a.locator('#kartica13').isVisible(), 'prva kartica postaje samo za čitanje');
    await b.mouse.move(box.x + 120, box.y + 300); await b.mouse.down(); await b.mouse.move(box.x + 260, box.y + 340); await b.mouse.up();
    const t0 = Date.now(); let seen = 0;
    while (Date.now() - t0 < 1500) { seen = await a.evaluate((id) => docs.get(id).strokes.length, id); if (seen === 2) break; await sleep(100); }
    assert.equal(seen, 2, 'izmjena je vidljiva u drugoj kartici (' + (Date.now() - t0) + ' ms)');
    await sleep(800);
    const names = await b.evaluate(() => [...docs.values()].map((d) => d.name));
    assert.deepEqual(names.filter((n) => /druga kartica/.test(n)), [], 'nema nove varijante');
    await ctx.close();
  });
}

// Druga kartica preuzme rad dok prvoj zapisivanje ne uspijeva: nespremljeno se i dalje vidi i može izvesti.
for (const [label, url] of [['PWA', () => server.url], ['samostalni HTML', () => file]]) {
  await scenario('P-010/P-011 dvije kartice, neuspjelo zapisivanje, ' + label, async () => {
    const ctx = await newCtx({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    const a = await open(ctx, url());
    const add = (page, n) => page.evaluate((n) => { for (let i = 0; i < n; i++) doc.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [30 + i, 30, 90, 1]] }); storeDoc(doc); }, n);
    const id = await a.evaluate(() => { const d = newDoc(false); d.name = 'Nespremljeno u dvije kartice'; useDoc(d); return d.id; });
    await add(a, 1); await sleep(1200);
    const b = await open(ctx, url());
    await a.evaluate(() => { IDBObjectStore.prototype.put = function () { throw new DOMException('puno', 'QuotaExceededError'); }; });
    await add(a, 3); await sleep(900);
    await a.evaluate(() => { if (dialog.open) close(); });
    await b.evaluate((id) => useDoc(docs.get(id)), id); await sleep(600);
    await b.locator('#kartica13 button').tap(); await sleep(1200);
    await a.bringToFront(); await a.evaluate(() => { if (dialog.open) close(); }); await sleep(300);
    assert.ok(await a.locator('#kartica13').isVisible(), 'prva kartica je samo za čitanje');
    assert.ok(await a.locator('#nespremljeno13').isVisible(), 'oznaka nespremljenog ostaje vidljiva');
    assert.equal(await a.evaluate(() => doc.strokes.length), 4);
    await a.screenshot({ path: join(out, 'podaci_dvije_kartice_nespremljeno.png') });
    await a.locator('#nespremljeno13 button', { hasText: 'Izvezi kopiju' }).tap({ timeout: 4000 });
    await a.waitForFunction(() => dialog.open, null, { timeout: 5000 });
    await ctx.close();
  });
}

// 4. Kvota (P-011)
await scenario('P-011 puna pohrana: poruka, rad u memoriji, izvoz, nastavak nakon oslobađanja', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const cdp = await ctx.newCDPSession(page);
  const origin = new URL(server.url).origin;
  await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 400_000 });
  const first = await page.evaluate(async ({ synth }) => {
    const mk = eval(synth); const d = mk(2500); d.name = 'Kvota'; useDoc(d); storeDoc(d); window.__q = d;
    for (let i = 0; i < 40 && !memory.has(d.id); i++) await new Promise((r) => setTimeout(r, 200));
    return { failed: memory.has(d.id), id: d.id };
  }, { synth });
  assert.ok(first.failed, 'rad je ostao u memoriji');
  await sleep(500);
  const dlg = await page.evaluate(() => ({ open: dialog.open, page: dialog.dataset.page, title: $('modalName').textContent, strip: !document.getElementById('nespremljeno13').hidden }));
  assert.equal(dlg.page, 'prostor13'); assert.match(dlg.title, /Nema dovoljno prostora/); assert.ok(dlg.strip);
  await page.screenshot({ path: join(out, 'podaci_kvota.png') });
  const pages = await page.evaluate(() => [...document.querySelectorAll('#contents button')].map((b) => b.textContent));
  assert.ok(pages.includes('Izvezi kopiju ovog rada'));
  await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 500_000_000 });
  await page.evaluate(() => { close(); Bilj13.retry(); });
  for (let i = 0; i < 30; i++) { if (!(await page.evaluate(() => memory.size))) break; await sleep(200); }
  assert.equal(await page.evaluate(() => memory.size), 0, 'nakon oslobađanja sprema se bez ponovnog pokretanja');
  await page.reload(); await waitStorage(page);
  assert.equal(await page.evaluate((id) => docs.get(id)?.strokes.length, first.id), 2500);
  await ctx.close();
});

// 5. Zatvaranje kartice (P-012)
await scenario('P-012 beforeunload samo kad ima nespremljenog', async () => {
  const ctx = await newCtx();
  let page = await open(ctx); let dialogs = 0;
  page.on('dialog', async (d) => { if (d.type() === 'beforeunload') dialogs++; await d.dismiss().catch(() => {}); });
  await page.evaluate(() => { const d = newDoc(false); useDoc(d); d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [9, 9, 80, 1]] }); plan(); storeDoc(d); });
  await sleep(800);
  assert.equal(await page.evaluate(() => Kartice13.unsaved()), false);
  await page.close({ runBeforeUnload: true });
  assert.equal(dialogs, 0, 'sve spremljeno: bez pitanja');
  page = await open(ctx); dialogs = 0;
  page.on('dialog', async (d) => { if (d.type() === 'beforeunload') dialogs++; await d.accept().catch(() => {}); });
  await page.evaluate(() => { db.close(); Platno.db = null; const d = newDoc(false); useDoc(d); d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [9, 9, 80, 1]] }); plan(); storeDoc(d); });
  await sleep(500);
  assert.equal(await page.evaluate(() => Kartice13.unsaved()), true);
  assert.ok(await page.locator('#nespremljeno13').isVisible(), 'trajna oznaka nespremljenog');
  await page.close({ runBeforeUnload: true }); await sleep(300);
  assert.equal(dialogs, 1, 'nespremljeno: traži potvrdu');
  await ctx.close();
});

// 6. Brisanje projekta i kopija (P-015)
await scenario('P-015 prekid brisanja ne ostavlja kopije bez projekta', async () => {
  const ctx = await newCtx(); let page = await open(ctx);
  const mkTrash = (name) => page.evaluate(async (name) => {
    const d = newDoc(false); d.name = name; useDoc(d);
    d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [9, 9, 80, 1]] }); plan(); storeDoc(d);
    await new Promise((r) => setTimeout(r, 600));
    await Recovery11.snapshot(d); d.trashed = Date.now(); storeDoc(d, false); await new Promise((r) => setTimeout(r, 600));
    return d.id;
  }, name);
  const orphans = () => page.evaluate(async () => { const rows = await Recovery11.catalog(); return rows.filter((r) => !docs.has(r.project)).length; });
  const copies = (id) => page.evaluate(async (id) => (await Recovery11.catalog()).filter((r) => r.project === id).length, id);
  // Prekid nakon oznake.
  const a = await mkTrash('Prekid 1');
  assert.ok(await copies(a) >= 1);
  assert.equal(await page.evaluate(async (id) => { Bilj13.hooks.prekid = 'nakon-oznake'; return Bilj13.remove(docs.get(id)); }, a), 'prekinuto');
  await page.reload(); await waitStorage(page); await sleep(1500);
  assert.ok(await page.evaluate((id) => docs.has(id), a), 'rad je još u košu');
  assert.ok(await copies(a) >= 1, 'kopije su sačuvane');
  assert.equal(await orphans(), 0);
  // Prekid nakon brisanja rada.
  const b = await mkTrash('Prekid 2');
  assert.equal(await page.evaluate(async (id) => { Bilj13.hooks.prekid = 'nakon-brisanja'; return Bilj13.remove(docs.get(id)); }, b), 'prekinuto');
  await page.reload(); await waitStorage(page); await sleep(1500);
  assert.ok(!(await page.evaluate((id) => docs.has(id), b)));
  assert.equal(await copies(b), 0, 'nakon ponovnog pokretanja nema kopija bez projekta');
  assert.equal(await orphans(), 0);
  // Cijeli put, i segmenti poteza nestaju.
  const c = await mkTrash('Cijelo');
  assert.equal(await page.evaluate(async (id) => { Bilj13.hooks.prekid = ''; return Bilj13.remove(docs.get(id)); }, c), 'ok');
  assert.equal(await copies(c), 0);
  const left = await page.evaluate(async (id) => new Promise((res) => { const q = db.transaction('strokes13').objectStore('strokes13').getAll(Pohrana13.range(id)); q.onsuccess = () => res(q.result.length); }), c);
  assert.equal(left, 0);
  await ctx.close();
});

// 7. Kopija cijele bilježnice (P-070, P-014) i uvoz u Workeru (P-021)
await scenario('P-070/P-014 izvoz i uvoz 20 radova bez udvostručenja', async () => {
  const src = await newCtx(); const a = await open(src, file);
  const made = await a.evaluate(async ({ synth, hashOf }) => {
    const mk = eval(synth), h = eval(hashOf), rows = [];
    for (let i = 0; i < 20; i++) {
      const d = mk(5 + i * 3, 'Rad ' + (i + 1));
      if (i % 4 === 0) { d.body = '<p>Tekst rada ' + i + '</p>'; d.edits = [Draft.delta('', d.body, 1.7e12 + i, 'type')]; }
      if (i === 7) d.trashed = Date.now(); if (i === 3) d.pinned = true; if (i % 5 === 0) d.folder11 = 'Mapa A';
      docs.set(d.id, d); storeDoc(d, false);
    }
    await new Promise((r) => setTimeout(r, 2500));
    for (const d of docs.values()) rows.push([await h(d), d.strokes.length + d.edits.length]);
    return rows.sort();
  }, { synth, hashOf });
  assert.equal(made.length, 20);
  await a.evaluate(() => Bilj13.exportAll());
  await a.waitForFunction(() => [...document.querySelectorAll('#contents button')].some((b) => /^Izvezi/.test(b.textContent) && !b.disabled), null, { timeout: 30000 });
  await a.locator('#contents button', { hasText: 'Prikaži kod' }).click();
  const pin = (await a.locator('.secret8').textContent()).replace(/[\s-]/g, '');
  assert.match(pin, /^[23456789A-HJ-NP-Z]{20}$/);
  const [dl] = await Promise.all([a.waitForEvent('download'), a.locator('#contents button', { hasText: /^Izvezi/ }).first().click()]);
  const path = join(out, 'biljeznica.dkopija'); await dl.saveAs(path);
  assert.match(dl.suggestedFilename(), /\.dkopija$/);
  await a.screenshot({ path: join(out, 'podaci_izvoz.png') });
  assert.equal(await a.evaluate(() => !!localStorage.getItem(session + '.kopija13')), true, 'izvoz briše podsjetnik');
  await src.close();

  const dst = await newCtx(); const b = await open(dst);
  await sleep(2200);
  // Pitanje je na početnom zaslonu, nikad preko rada (dijalog je ovdje zatvoren, pa se vidi platno).
  assert.equal(await b.locator('#prijenos13').isVisible(), false, 'pitanje o prijenosu ne prekriva rad');
  await b.evaluate(() => home11());
  assert.ok(await b.locator('#dialog[data-page=home11] #prijenos13').isVisible(), 'prvo pokretanje PWA na početnom zaslonu pita imaš li radove u samostalnoj datoteci');
  await b.screenshot({ path: join(out, 'podaci_prijenos_pitanje.png') });
  await b.locator('#prijenos13 button', { hasText: 'Prenesi radove' }).click();
  assert.match(await b.locator('#contents').textContent(), /1\. U samostalnoj datoteci[\s\S]*2\. Prenesi datoteku[\s\S]*3\. U instaliranoj aplikaciji/);
  await b.screenshot({ path: join(out, 'podaci_prijenos_koraci.png') });
  const importOnce = async () => {
    await b.evaluate(() => Bilj13.importDialog());
    await b.locator('#contents input[type=file]').setInputFiles(path);
    await b.locator('#contents input[type=password]').fill(pin);
    if (process.env.DEBUG13) console.log(await b.evaluate(() => [...document.querySelectorAll('#contents input')].map((i) => [i.type, i.value.length, i.files?.length])), pin);
    await b.locator('#contents button', { hasText: 'Otvori i pregledaj' }).click();
    try { await b.waitForFunction(() => [...document.querySelectorAll('#contents button')].some((x) => x.textContent === 'Uvezi'), null, { timeout: 30000 }); }
    catch (e) { throw new Error('pregled uvoza nije stigao: ' + (await b.locator('#contents').textContent())); }
    return b.locator('#contents small').first().textContent();
  };
  const preview = await importOnce();
  assert.match(preview, /Novo: 20/);
  await b.screenshot({ path: join(out, 'podaci_uvoz_pregled.png') });
  await b.locator('#contents button', { hasText: /^Uvezi$/ }).click();
  await b.waitForFunction(() => !dialog.open || document.getElementById('toast') && !document.getElementById('toast').hidden, null, { timeout: 30000 });
  await sleep(2500);
  const got = await b.evaluate(async (hashOf) => { const h = eval(hashOf), rows = []; for (const d of docs.values()) rows.push([await h(d), d.strokes.length + d.edits.length]); return { rows: rows.sort(), pinned: [...docs.values()].filter((d) => d.pinned).length, trashed: [...docs.values()].filter((d) => d.trashed).length }; }, hashOf);
  assert.deepEqual(got.rows, made, 'isti radovi, otisci i broj događaja');
  assert.equal(got.pinned, 1); assert.equal(got.trashed, 1);
  await b.reload(); await waitStorage(b);
  const again = await importOnce();
  assert.match(again, /Već na uređaju: 20/); assert.match(again, /Novo: 0/);
  assert.equal(await b.evaluate(() => docs.size), 20, 'ponovni uvoz ne stvara duplikate');
  await dst.close();
});

for (const [label, url] of [['PWA', () => server.url], ['samostalni HTML', () => file]]) {
  await scenario('P-021 velik uvoz ne blokira glavnu nit, ' + label, async () => {
    const ctx = await newCtx(); const page = await open(ctx, url());
    await page.evaluate(({ synth }) => { const d = eval(synth)(25500, 'Velik rad'); window.__velik = d; }, { synth });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => backup(window.__velik))]);
    const path = join(out, 'velik.json'); await dl.saveAs(path);
    const mb = statSync(path).size / 1e6; measures['velik_' + label] = { mb };
    assert.ok(mb > 25, 'datoteka ' + mb + ' MB');
    await page.evaluate(() => { window.__velik = null; window.__long = []; new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); });
    const start = Date.now();
    await page.evaluate(() => { window.__ui = []; let last = performance.now(); window.__tick = setInterval(() => { const n = performance.now(); window.__ui.push(n - last); last = n; }, 16); });
    await page.setInputFiles('#upload', path);
    await page.waitForFunction(() => [...document.querySelectorAll('#contents button')].some((b) => /^Uvezi/.test(b.textContent)), null, { timeout: 120000 });
    const r = await page.evaluate(() => { clearInterval(window.__tick); return { long: window.__long, maxGap: Math.max(...window.__ui) }; });
    measures['velik_' + label] = { mb, ms: Date.now() - start, longtasks: r.long, maxGap: Math.round(r.maxGap) };
    // Cilj je 100 ms; granica testa je 150 ms jer paralelni procesi na istom računalu (GC, drugi preglednici) dodaju šum.
    assert.ok(Math.max(0, ...r.long) < 150, 'najdulji zadatak ' + Math.max(0, ...r.long) + ' ms');
    await page.screenshot({ path: join(out, 'podaci_velik_uvoz_' + (label === 'PWA' ? 'pwa' : 'html') + '.png') });
    await ctx.close();
  });
}

// 8. Premotavanje (P-019)
await scenario('P-019 premotavanje s kontrolnim snimkama', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  await page.evaluate(({ synth }) => { const d = eval(synth)(4668, 'Premotavanje'); window.__d = d; useDoc(d); storeDoc(d); }, { synth });
  const settle = () => page.waitForFunction(() => { const parts = bySheet.get(screenSheet()) || []; const t = review ? position : timeline.end; let n = 0; while (n < parts.length && parts[n].end <= t) n++; return completed === n; }, null, { timeout: 20000 });
  await settle(); await sleep(500);
  const marks = await page.evaluate(() => ({ n: Snimke13.count, step: Snimke13.step }));
  assert.ok(marks.n >= 3, 'snimke postoje: ' + JSON.stringify(marks));
  const r = await page.evaluate(async () => {
    const long = []; new PerformanceObserver((l) => long.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
    const waitDone = async () => { for (let i = 0; i < 400; i++) { const parts = bySheet.get(screenSheet()) || []; const t = review ? position : timeline.end; let n = 0; while (n < parts.length && parts[n].end <= t) n++; if (completed === n) return; await new Promise((r) => setTimeout(r, 16)); } };
    const sync = [];
    const run = async (t) => { const a = performance.now(); seekTo(t); sync.push(Math.round(performance.now() - a)); await waitDone(); };
    for (const t of [timeline.end / 2, 0, timeline.end, timeline.end * .3, timeline.end * .9, 1000, timeline.end]) await run(t);
    await run(timeline.end / 2);
    const px = () => { const c = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data; let h = 2166136261; for (let i = 0; i < c.length; i += 7) h = Math.imul(h ^ c[i], 16777619); return h >>> 0; };
    await new Promise((r) => setTimeout(r, 200)); const longSeek = [...long];
    const withMarks = px();
    // Isto stanje crtano od početka.
    const a = performance.now(); Snimke13.drop(); render(true); await waitDone(); const full = Math.round(performance.now() - a);
    const scratch = px();
    // Staro ponašanje: sinkrono crtanje svih poteza do sredine.
    const parts = bySheet.get(screenSheet()); const b = performance.now(); clear(ctx); for (const p of parts) if (p.end <= timeline.end / 2) Ink.paint(ctx, p.s, colors()); const oldMs = Math.round(performance.now() - b);
    return { long: longSeek, sync, withMarks, scratch, full, oldMs };
  });
  measures.premotavanje = r;
  assert.equal(r.withMarks, r.scratch, 'slika podudarna crtanju od početka');
  assert.ok(r.long.every((x) => x < 200), 'dugi zadaci: ' + r.long); // sinkroni dio pomaka (ispod) je mjerodavan; dugi zadaci su podložni šumu zbog paralelnih procesa
  assert.ok(Math.max(...r.sync) < 50, 'sinkroni dio pomaka: ' + r.sync);
  await ctx.close();
});

// 9. Podsjetnik (P-016)
await scenario('P-016 podsjetnik na kopiju jednom tjedno', async () => {
  const ctx = await newCtx(); let page = await open(ctx);
  await page.evaluate(() => { const d = newDoc(false); useDoc(d); d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [9, 9, 80, 1]] }); plan(); storeDoc(d); });
  await sleep(1000);
  const old = Date.now() - 8 * 864e5;
  const set = (k, v) => page.evaluate(([k, v]) => localStorage.setItem(session + '.' + k, String(v)), [k, v]);
  const reload = async () => { await page.reload(); await waitStorage(page); await page.evaluate(() => { if (dialog.open) close(); }); await sleep(2200); };
  await set('start13', old); await reload();
  assert.ok(await page.locator('#podsjetnik13').isVisible(), 'nakon 7 dana bez kopije');
  await page.screenshot({ path: join(out, 'podaci_podsjetnik.png') });
  await page.locator('#podsjetnik13 button', { hasText: 'Kasnije' }).click();
  await reload();
  assert.ok(!(await page.locator('#podsjetnik13').count()), 'ne ponavlja se isti tjedan');
  await set('podsjetnik13', old); await reload();
  assert.ok(await page.locator('#podsjetnik13').isVisible(), 'ponovno nakon tjedan dana');
  await page.evaluate(() => download(new Blob(['{}']), 'x.json'));
  assert.ok(!(await page.locator('#podsjetnik13').count()), 'nestaje nakon izvoza');
  await set('start13', old); await set('podsjetnik13', 0); await reload();
  assert.ok(!(await page.locator('#podsjetnik13').count()), 'svježa kopija: nema podsjetnika');
  await ctx.close();
});

await browser.close(); server.stop();
console.log('\nMjerenja:', JSON.stringify(measures, null, 1));
console.log('\nPogreške u konzoli:', errors.length ? errors : 'nema');
const failed = results.filter((r) => !r[1].startsWith('prošlo'));
console.log(`\n${results.length - failed.length}/${results.length} scenarija prošlo`);
process.exit(failed.length || errors.length ? 1 : 0);
