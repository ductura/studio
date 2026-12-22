#!/usr/bin/env node
// P-081: PDF predavanja kao listovi za pisanje. PWA (dist/app) i samostalni HTML, pod CSP-om stranice.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/pdf.mjs [filtar]
import { mkdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { launch, waitStorage, wait, out, file, root } from './podaci-pomocno.mjs';
import { napraviPdf, zlonamjerni, JPX, JBIG2, ZAKLJUCAN } from '../pomocno/pdf.mjs';

mkdirSync(out, { recursive: true });
const only = process.argv[2], port = process.env.PORT || '5493', url = `http://127.0.0.1:${port}/`;
const server = spawn('node', [join(root, 'scripts', 'serve.mjs'), '--dist'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await wait(700);
const browser = await launch(), errors = [];
let failed = 0;
async function open(ctx, target = url) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || /Content Security/.test(m.text())) errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(data|blob|file):/.test(r.url()) && !r.url().startsWith(url)) errors.push('zahtjev van aplikacije ' + r.url()); });
  await page.addInitScript(() => addEventListener('securitypolicyviolation', (e) => console.error('CSP', e.violatedDirective, e.blockedURI)));
  await page.goto(target); await waitStorage(page);
  await page.evaluate(() => { if (dialog.open) close(); });
  return page;
}
const context = (w = 1280, h = 800, extra = {}) => browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, acceptDownloads: true, ...extra });
async function choose(page, buffer, name = 'Predavanje 4.pdf') {
  await page.evaluate(() => fileMenu());
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /PDF predavanja/ }).click()]);
  await picker.setFiles({ name, mimeType: 'application/pdf', buffer });
}
async function importPdf(page, buffer, name) {
  await choose(page, buffer, name);
  await page.locator('#dialog').getByRole('button', { name: /^Uvezi \d+ stranic/ }).click();
  await page.waitForFunction(() => !dialog.open && Stranice.ima(doc), null, { timeout: 60000 });
  await settled(page);
}
const settled = (page) => page.waitForFunction(() => { const i = document.querySelector('#stranica img'); return i?.complete && i.naturalWidth > 0 && !pending.size && Media.image(doc.strokes.at(0).media); }, null, { timeout: 15000 });
async function pen(page, type, dy = 0) {
  const box = await page.locator('#surface').boundingBox(), cdp = await page.context().newCDPSession(page);
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2 + dy, at = (i) => ({ x: cx - 60 + i * 8, y: cy + Math.sin(i / 2) * 12 });
  if (type === 'touch') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
    for (let i = 1; i < 16; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    const send = (t, i, buttons) => cdp.send('Input.dispatchMouseEvent', { type: t, ...at(i), button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.6 });
    await send('mousePressed', 0, 1); for (let i = 1; i < 16; i++) await send('mouseMoved', i, 1); await send('mouseReleased', 15, 0);
  }
  await wait(120);
}
const alert = (page) => page.locator('#dialog small[role=status]').first();
async function scenario(name, fn) {
  if (only && !name.includes(only)) return;
  errors.length = 0;
  try { await fn(); assert.deepEqual(errors, [], 'greške u konzoli'); console.log('prošlo ', name); }
  catch (e) { failed++; console.log('PALO   ', name, '\n', e.stack, errors); }
}

await scenario('20 stranica: pisanje prstom i olovkom, gumica, poništavanje, ponovno otvaranje, bez mreže', async () => {
  const ctx = await context(), page = await open(ctx);
  assert.equal(await page.evaluate(() => typeof PdfJs17), 'undefined', 'čitač se učitava tek uz PDF');
  // PWA mora imati čitač u predmemoriji i prije prvog PDF-a.
  await page.waitForFunction(async () => (await caches.keys()).length > 0 && !!(await navigator.serviceWorker.ready).active, null, { timeout: 20000 });
  await ctx.setOffline(true);
  await page.reload(); await waitStorage(page); await page.evaluate(() => { if (dialog.open) close(); });
  await importPdf(page, napraviPdf({ stranica: 20 }));
  assert.deepEqual(await page.evaluate(() => [Papers.ids(doc).length, doc.strokes.length, doc.name, document.body.classList.contains('light')]), [20, 20, 'Predavanje 4', true]);
  await pen(page, 'touch'); assert.equal(await page.evaluate(() => doc.strokes.length), 21, 'potez prstom');
  await page.evaluate(() => showSheet(20)); await settled(page);
  assert.equal(await page.locator('#stranica img').getAttribute('alt'), 'Stranica 20 iz PDF-a');
  await pen(page, 'pen'); assert.deepEqual(await page.evaluate(() => [doc.strokes.length, Papers.key(doc.strokes.at(-1)), doc.strokes.at(-1).input]), [22, 20, 'pen']);
  // Zapis: stranice su zasebni segmenti; potez i poništavanje ih ne prepisuju.
  await page.waitForFunction(() => !pending.size); await wait(300);
  const writes = await page.evaluate(async () => {
    const puts = [], put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (v, k) { if (this.name === 'strokes13') puts.push(JSON.stringify(v).length); return put.call(this, v, k); };
    document.getElementById('undo').click(); await new Promise((r) => setTimeout(r, 900));
    document.getElementById('redo').click(); await new Promise((r) => setTimeout(r, 900));
    IDBObjectStore.prototype.put = put; return puts;
  });
  assert.ok(writes.length && writes.every((n) => n < 60000), 'zapis segmenata: ' + writes);
  assert.equal(await page.evaluate(() => doc.strokes.length), 22);
  // Gumica preko stranice briše tintu, a sliku ne; list bez vlastitih poteza nema što poništiti.
  const before = await page.evaluate(() => { const c = sketchCanvas(Papers.strokes(doc, 5), 1, 600); return c.toDataURL(); });
  await page.evaluate(() => { showSheet(5); Platno.tool = 'eraser'; applyTools(); });
  assert.equal(await page.evaluate(() => document.getElementById('undo').disabled), true);
  await pen(page, 'pen');
  assert.equal(await page.evaluate(() => sketchCanvas(Papers.strokes(doc, 5), 1, 600).toDataURL()), before, 'gumica je dirala stranicu');
  await page.evaluate(() => { Platno.tool = 'pen'; applyTools(); });
  await page.waitForFunction(() => !pending.size); await wait(300);
  const hash = () => page.evaluate(async () => digest(JSON.stringify(Papers.pack(doc))));
  const id = await page.evaluate(() => doc.id), h = await hash();
  await page.reload(); await waitStorage(page);
  await page.evaluate((id) => { if (dialog.open) close(); useDoc(docs.get(id), 'ink'); }, id); await settled(page);
  assert.equal(await hash(), h, 'rad nakon ponovnog otvaranja');
  await ctx.close();
});

await scenario('kopije: šifrirana, oporavak i paket .ductura; izvoz PDF-a s rukopisom', async () => {
  const ctx = await context(), page = await open(ctx);
  await importPdf(page, napraviPdf({ stranica: 20, w: 960, h: 540 }));
  await pen(page, 'pen'); await page.waitForFunction(() => !pending.size);
  const r = await page.evaluate(async () => {
    const want = JSON.stringify(doc.strokes), pin = Devices8.passcode(), out = {};
    await Ucitavanje.treba('veza', 'oporavak', 'izvoz');
    const blob = await Devices8.wrap(await (await sealedNote(doc)).arrayBuffer(), pin);
    const back = JSON.parse(new TextDecoder().decode(await Devices8.unwrap(await blob.arrayBuffer(), pin)));
    out.locked = JSON.stringify(back.data.strokes) === want; out.lockedSize = blob.size;
    // Tri kontrolne kopije dijele jedan skup slika.
    for (let i = 0; i < 3; i++) { doc.name = 'Predavanje ' + i; await Recovery11.snapshot(doc); }
    const rows = (await Recovery11.catalog()).filter((x) => x.project === doc.id);
    out.rows = rows.length; out.shared = new Set(rows.map((x) => x.slike)).size; out.small = rows.every((x) => x.size < 60000); out.pics = rows[0].slikeSize;
    out.restored = JSON.stringify((await Recovery11.read(rows.at(-1).key)).d.strokes) === want;
    const keys = () => new Promise((r) => { const q = indexedDB.open(session + '.recovery.v11'); q.onsuccess = () => { const k = q.result.transaction('data').objectStore('data').getAllKeys(); k.onsuccess = () => { q.result.close(); r(k.result.length); }; }; });
    out.keys = await keys(); for (const x of rows) await Recovery11.discard(x.key); out.after = await keys();
    const list = Izvoz12.collect(doc); out.labels = [list.length, list[0].label, list[1].label, list[0].kind];
    const bytes = await Izvoz12.build(doc, list, true), read = await DucturaPaket.readPackage(bytes);
    out.pack = [read.ok, read.blocks.length, bytes.length < 48e6];
    return out;
  });
  assert.equal(r.locked, true); assert.ok(r.lockedSize < 48e6);
  assert.deepEqual([r.shared, r.small, r.restored, r.keys, r.after], [1, true, true, r.rows + 1, 0], JSON.stringify(r));
  assert.deepEqual(r.labels, [20, 'PDF · stranica 1 s bilješkama', 'PDF · stranica 2', 'image']);
  assert.deepEqual(r.pack, [true, 20, true]);
  // Ime se čita iz kuke: preglednik bez hrvatskog locala preuzetu datoteku sa „š” javlja kao „download”.
  await page.evaluate(() => { Kuke.omotaj('download', (o) => function (b, n) { window.imePreuzimanja = n; return o.apply(this, arguments); }); Kuke.exportNote(); });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /PDF s bilješkama/ }).click()]);
  assert.equal(await page.evaluate(() => window.imePreuzimanja), 'Predavanje 2 s bilješkama.pdf');
  const bytes = readFileSync(await dl.path());
  await dl.saveAs(join(out, 'pdf_izvoz.pdf'));
  // Izvezeni PDF čita isti čitač: broj stranica, veličina u točkama i tinta na prvoj stranici koje na uvezenoj nema.
  const again = await page.evaluate(async (b64) => {
    const pdf = await PdfJs17.otvori(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), a = await pdf.stranica(1, 1200), b = await pdf.stranica(2, 1200);
    const dark = (c) => { const d = c.getContext('2d').getImageData(c.width * .42, c.height * .44, c.width * .16, c.height * .12).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 90 && d[i + 1] < 90) n++; return n; };
    const r = [pdf.broj, Math.round(a.w), Math.round(a.h), dark(a.canvas) - dark(b.canvas)]; pdf.zatvori(); return r;
  }, bytes.toString('base64'));
  assert.deepEqual(again.slice(0, 3), [20, 960, 540]); assert.ok(again[3] > 60, 'rukopis u PDF-u: ' + again[3]);
  await ctx.close();
});

// WebKit zahtjeve nad različitim spremištima dovršava drugim redom od Chromiuma. Ovdje getAll nad popisom kopija namjerno kasni,
// a čitanje rezultata prije kraja baca kao u pregledniku, pa svaka pretpostavka o redoslijedu ruši test i u Chromiumu.
await scenario('kontrolne kopije: popis koji stigne nakon ostalih zahtjeva', async () => {
  const ctx = await context(), page = await open(ctx);
  await page.evaluate(() => {
    const getAll = IDBObjectStore.prototype.getAll, add = IDBObjectStore.prototype.add, upisane = new WeakSet(), citanja = [];
    // Blob se upisuje tek kad nijedno čitanje ne čeka; WebKit inače ostavi transakciju otvorenom kad Blob odbije.
    // Nakon upisa Bloba u istoj transakciji nema više čitanja; WebKit je inače ostavi otvorenom kad Blob odbije.
    for (const ime of ['getAllKeys', 'getKey', 'get']) { const f = IDBObjectStore.prototype[ime]; IDBObjectStore.prototype[ime] = function (...a) { if (upisane.has(this.transaction)) throw Error('čitanje nakon upisa Bloba'); const q = f.apply(this, a); if (this.name === 'data') citanja.push(q); return q; }; }
    IDBObjectStore.prototype.add = function (...a) { if (a[0] instanceof Blob) { if (citanja.some((q) => q.readyState !== 'done')) throw Error('upis prije kraja čitanja'); upisane.add(this.transaction); } return add.apply(this, a); };
    IDBObjectStore.prototype.getAll = function (...a) {
      if (this.name !== 'list') return getAll.apply(this, a);
      const q = getAll.apply(this, a), late = { onsuccess: null, get result() { if (!late.done) throw new DOMException('The request has not finished.', 'InvalidStateError'); return q.result; } };
      const wait = (n) => { if (!n) { late.done = true; late.onsuccess?.(); return; } this.get('nema').onsuccess = () => wait(n - 1); };
      q.onsuccess = () => wait(20);
      return late;
    };
  });
  const kopije = () => page.evaluate(async () => { const r = []; for (let i = 0; i < 3; i++) { doc.name = 'Kopija ' + i; r.push(await Recovery11.snapshot(doc).catch((e) => String(e))); } return [r, (await Recovery11.catalog()).filter((x) => x.project === doc.id && x.manual).length]; });
  await page.evaluate(() => { useDoc(newDoc(false), 'ink'); doc.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 2, at: 1, input: 'pen', p: [[0, 0, 0, 1], [9, 9, 9, 1]] }); });
  assert.deepEqual(await kopije(), [[true, true, true], 3], 'obična bilješka');
  await importPdf(page, napraviPdf({ stranica: 2 }));
  assert.deepEqual(await kopije(), [[true, true, true], 3], 'PDF');
  assert.ok(await page.evaluate(async () => { const c = (await Recovery11.catalog()).filter((x) => x.project === doc.id); return (await Recovery11.read(c[0].key)).d.strokes.every((s) => s.media.src.startsWith('data:image/')); }), 'kopija vraća slike stranica');
  await ctx.close();
});

await scenario('nepouzdane datoteke: oštećen, tuđi, zaključan, zlonamjerni, preširok, prevelik i predug PDF', async () => {
  const ctx = await context(), page = await open(ctx), one = napraviPdf({ stranica: 1 });
  const bad = async (buffer, re, name) => { await choose(page, buffer, name); await page.waitForFunction((s) => new RegExp(s).test(document.querySelector('#dialog small[role=status]')?.textContent), re.source, { timeout: 20000 }); await page.getByRole('button', { name: 'Odustani' }).click(); };
  const n = await page.evaluate(() => docs.size);
  await bad(one.subarray(0, 300), /oštećen/); await bad(Buffer.from('%PDF-1.7\n' + 'x'.repeat(4000)), /oštećen/); await bad(Buffer.from('nije pdf'), /nije PDF/);
  await bad(Buffer.concat([one, Buffer.alloc(50e6)]), /veći od 50 MB/);
  await choose(page, Buffer.from(ZAKLJUCAN, 'base64'));
  const pass = page.getByLabel('Lozinka PDF-a');
  await pass.fill('kriva'); await pass.press('Enter');
  await page.getByText('Lozinka nije točna').waitFor(); await pass.fill('tajna1'); await pass.press('Enter');
  await page.getByRole('button', { name: 'Uvezi 1 stranica' }).waitFor(); await page.getByRole('button', { name: 'Odustani' }).click();
  await choose(page, napraviPdf({ stranica: 120, w: 200, h: 200 }));
  await page.getByRole('button', { name: 'Uvezi 100 stranica' }).waitFor();
  await page.getByLabel('Do stranice').fill('120'); assert.equal(await page.locator('#dialog button.primary').isDisabled(), true);
  await page.getByLabel('Od stranice').fill('118'); await page.getByRole('button', { name: 'Uvezi 3 stranice' }).click();
  await page.waitForFunction(() => !dialog.open && Stranice.ima(doc)); assert.deepEqual(await page.evaluate(() => doc.strokes.map((s) => s.media.page)), [118, 119, 120]);
  await choose(page, napraviPdf({ w: 90000, h: 90000 })); await page.getByRole('button', { name: /^Uvezi 1/ }).click();
  await page.getByText('Nijedna odabrana stranica ne može se prikazati').waitFor(); await page.getByRole('button', { name: 'Odustani' }).click();
  await importPdf(page, zlonamjerni(), '<img src=x onerror=PDFZLO=1>.pdf');
  assert.deepEqual(await page.evaluate(() => [window.PDFZLO, document.querySelectorAll('a[href*="zlo"]').length, JSON.stringify(doc).includes('zlo.example')]), [undefined, 0, false]);
  assert.equal(await page.evaluate(() => docs.size), n + 2, 'neuspjeli uvoz ne stvara bilješku');
  for (const [name, b64] of Object.entries({ JPX, JBIG2 })) {
    await importPdf(page, Buffer.from(b64, 'base64'), name + '.pdf');
    const [l, d] = await page.evaluate(() => { const c = sketchCanvas(doc.strokes, 1, 400), g = c.getContext('2d'); return [g.getImageData(120, 200, 1, 1).data[1], g.getImageData(300, 200, 1, 1).data[1]]; });
    assert.ok(Math.min(l, d) < 60 && Math.max(l, d) > 240, name + ' ' + l + ' ' + d);
  }
  await ctx.close();
});

// Stranica se otvara po širini i lista se uvećana: dva prsta, kotačić, tipkovnica i traka na papiru.
const pogled = (page) => page.evaluate(() => { const r = document.querySelector('#stranica div').getBoundingClientRect(), b = surface.getBoundingClientRect(); return { list: paperID, k: viewScale(), w: r.width, lijevo: r.left - b.left, vrh: r.top - b.top, dno: r.bottom - b.top, W: b.width, H: b.height }; });
async function dvaPrsta(page, dx, dy, sirenje = 0) {
  const b = await page.locator('#surface').boundingBox(), cdp = await page.context().newCDPSession(page), x = b.x + b.width / 2, y = b.y + b.height / 2;
  const pts = (t) => [-1, 1].map((s, id) => ({ x: x + s * (40 + sirenje * t) + dx * (t - 0.5), y: y + dy * (t - 0.5), id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(0) });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(i / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(200);
}
// Traka za listanje na svim traženim veličinama: pravi dodir, bez preklapanja s ijednim drugim gumbom, na svijetlom i tamnom papiru.
await scenario('listanje dodirom na 320, 390, 667, 844 i 1280 px', async () => {
  for (const [w, h] of [[320, 640], [390, 844], [667, 280], [844, 390], [1280, 800]]) for (const light of [true, false]) {
    const ctx = await context(w, h, { isMobile: w < 1000 }), page = await open(ctx), oznaka = `${w}x${h} ${light ? 'svijetli' : 'tamni'}: `;
    await page.evaluate((v) => { options.light = v; applyTools(); }, light);
    await importPdf(page, napraviPdf({ stranica: 3 }));
    await page.getByRole('button', { name: 'Ne, hvala' }).tap({ timeout: 3000 }).catch(() => {});
    const lose = await page.evaluate(() => {
      const bar = document.querySelector('.listanje').getBoundingClientRect(), out = [];
      const vidi = (b, r) => b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      if (bar.left < 0 || bar.top < 0 || bar.right > innerWidth || bar.bottom > innerHeight) out.push('izvan zaslona');
      for (const b of document.querySelectorAll('button')) {
        const r = b.getBoundingClientRect(), own = !!b.closest('.listanje'); if (!b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !r.width) continue;
        if (own ? r.width < 40 || r.height < 40 || !vidi(b, r) : r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top) out.push((own ? 'nedostupan ' : 'preklop ') + (b.title || b.textContent));
      }
      return out;
    });
    await page.screenshot({ path: join(out, `pdf_listanje_${w}_${light ? 'svijetli' : 'tamni'}.png`) });
    assert.deepEqual(lose, [], oznaka + 'traka');
    await page.getByRole('button', { name: 'Sljedeća stranica' }).tap(); await wait(150); assert.equal((await pogled(page)).list, 2, oznaka + 'sljedeća');
    await page.getByRole('button', { name: 'Prethodna stranica' }).tap(); await wait(150); assert.equal((await pogled(page)).list, 1, oznaka + 'prethodna');
    await page.getByRole('button', { name: 'Cijela stranica' }).tap(); await wait(150); let v = await pogled(page); assert.ok(v.vrh >= 0 && v.dno <= v.H, oznaka + 'cijela ' + JSON.stringify(v));
    await page.getByRole('button', { name: 'Po širini' }).tap(); await wait(150); v = await pogled(page); assert.ok(Math.abs(v.w - Math.min(v.W - 12, 860)) < 1, oznaka + 'po širini ' + JSON.stringify(v));
    await ctx.close();
  }
});
await scenario('stranica po širini, listanje i zum na 390, 740 i 1280 px', async () => {
  for (const [w, h] of [[390, 844], [740, 330], [1280, 800]]) {
    const ctx = await context(w, h, { isMobile: w < 1000 }), page = await open(ctx), oznaka = `${w}x${h}: `;
    const sirina = await page.evaluate(() => { useDoc(newDoc(false), 'ink'); return [sheetView.k, document.querySelector('.listanje')]; });
    assert.deepEqual(sirina, [1, null], oznaka + 'obična skica ostaje kakva je bila');
    await importPdf(page, napraviPdf({ stranica: 4 }));
    await page.getByRole('button', { name: 'Ne, hvala' }).click({ timeout: 8000 }).catch(() => {});
    let v = await pogled(page);
    assert.ok(Math.abs(v.w - Math.min(v.W - 12, 860)) < 1 && Math.abs(v.vrh - 6) < 1, oznaka + 'po širini od vrha ' + JSON.stringify(v));
    await page.screenshot({ path: join(out, `pdf_sirina_${w}.png`) });
    // Listanje je na papiru u svakom rasporedu, bez otvaranja ladice, i nijedan gumb nije prekriven.
    assert.match(await page.locator('#toast').textContent(), /listaj strelicama na papiru/);
    const skriveni = await page.evaluate(() => [...document.querySelectorAll('.listanje button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40 || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).map((b) => b.title));
    assert.deepEqual(skriveni, [], oznaka + 'traka za listanje je dohvatljiva');
    // Prst i olovka pišu ondje gdje dotaknu, i na pomaknutoj stranici.
    await dvaPrsta(page, 0, -Math.min(120, v.H * 0.5)); const p = await pogled(page);
    assert.ok(p.vrh < v.vrh - 20 && Math.abs(p.k - v.k) < 1e-6 && p.list === 1, oznaka + 'pomak s dva prsta ' + JSON.stringify(p));
    for (const [i, type] of ['touch', 'pen'].entries()) {
      await pen(page, type);
      const e = await page.evaluate(() => { const s = doc.strokes.at(-1).p[0]; return [doc.strokes.length, originX() + s[0] * viewScale() - surface.clientWidth / 2, originY() + s[1] * viewScale() - surface.clientHeight / 2]; });
      assert.ok(e[0] === 5 + i && Math.abs(e[1] + 60) < 1.5 && Math.abs(e[2]) < 1.5, oznaka + type + ' ' + e);
    }
    assert.ok(Math.abs((await pogled(page)).vrh - p.vrh) < 1, oznaka + 'pisanje ne pomiče stranicu');
    // Kotačić ide do dna i ne dalje; tipkovnica zatim otvara sljedeću stranicu od vrha.
    const sredina = await page.locator('#surface').boundingBox(); await page.mouse.move(sredina.x + sredina.width / 2, sredina.y + sredina.height / 2);
    if (w > 1000) { await page.mouse.wheel(0, 9000); await wait(200); } else for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown'), await page.evaluate(() => 0);
    if (w < 1000) for (let i = 0; i < 40 && (await pogled(page)).dno > (await pogled(page)).H - 59; i++) await page.keyboard.press('ArrowDown');
    await wait(100); v = await pogled(page); assert.ok(Math.abs(v.dno - (v.H - 60)) < 1.5 && v.list === 1, oznaka + 'dno ' + JSON.stringify(v));
    assert.equal(await page.evaluate(() => review), false, oznaka + 'strelice na stranici ne pokreću reprodukciju');
    await page.keyboard.press('PageDown'); await wait(150); v = await pogled(page); assert.ok(v.list === 2 && Math.abs(v.vrh - 6) < 1, oznaka + 'Page Down ' + JSON.stringify(v));
    await page.keyboard.press('PageUp'); await wait(150); v = await pogled(page); assert.ok(v.list === 1 && Math.abs(v.dno - (v.H - 60)) < 1.5, oznaka + 'Page Up na dno prethodne ' + JSON.stringify(v));
    // Zum korisnika ostaje na sljedećoj stranici i nakon promjene veličine platna.
    await dvaPrsta(page, 0, 0, 40); const z = await pogled(page); assert.ok(z.k > v.k * 1.5, oznaka + 'zum ' + z.k);
    await page.getByRole('button', { name: 'Sljedeća stranica' }).click(); await wait(150); v = await pogled(page);
    assert.ok(v.list === 2 && Math.abs(v.k - z.k) < 1e-6 && Math.abs(v.vrh - 6) < 1 && Math.abs(v.lijevo - z.lijevo) < 1, oznaka + 'zum na sljedećoj ' + JSON.stringify([z, v]));
    await page.evaluate(() => resize()); assert.ok(Math.abs((await pogled(page)).k - z.k) < 1e-6, oznaka + 'zum nakon promjene veličine');
    await page.screenshot({ path: join(out, `pdf_uvecano_${w}.png`) });
    // Jedan dodir: cijela stranica, pa opet po širini.
    await page.getByRole('button', { name: 'Cijela stranica' }).click(); v = await pogled(page); assert.ok(v.vrh >= 0 && v.dno <= v.H, oznaka + 'cijela ' + JSON.stringify(v));
    await page.getByRole('button', { name: 'Sljedeća stranica' }).click(); await wait(150); v = await pogled(page); assert.ok(v.list === 3 && v.dno <= v.H, oznaka + 'cijela ostaje');
    await page.getByRole('button', { name: 'Po širini' }).click(); v = await pogled(page); assert.ok(Math.abs(v.w - Math.min(v.W - 12, 860)) < 1, oznaka + 'opet po širini');
    // Povlačenje preko ruba okreće list; kratko ne.
    await dvaPrsta(page, 0, 60); assert.equal((await pogled(page)).list, 3, oznaka + 'kratko povlačenje');
    await dvaPrsta(page, -Math.min(240, w * 0.6), 0); v = await pogled(page); assert.ok(v.list === 4 && Math.abs(v.vrh - 6) < 1, oznaka + 'povlačenje u stranu ' + JSON.stringify(v));
    assert.ok(await page.getByRole('button', { name: 'Sljedeća stranica' }).isDisabled(), oznaka + 'zadnja stranica');
    // Reprodukcija prikazuje cijele stranice, a uređivanje vraća pogled.
    await page.evaluate(() => showSheet(1)); const prije = await pogled(page);
    await page.evaluate(() => { pause(); seekTo(0); seekTo(timeline.end); toEdit(); }); await wait(100); v = await pogled(page);
    assert.ok(Math.abs(v.k - prije.k) < 1e-6, oznaka + 'nakon reprodukcije ' + JSON.stringify([prije, v]));
    await ctx.close();
  }
});

await scenario('samostalni HTML i izgled na 390 i 1280 px', async () => {
  for (const [w, h] of [[390, 844], [320, 640], [1280, 800]]) {
    const ctx = await context(w, h, { deviceScaleFactor: 2 }), page = await open(ctx, w === 1280 ? url : file), shot = (n) => page.screenshot({ path: join(out, `pdf_${n}_${w}.png`) });
    await choose(page, napraviPdf({ stranica: 20 }));
    await page.locator('#dialog .importView canvas').waitFor(); await shot('uvoz');
    assert.ok(await page.evaluate(() => dialog.scrollWidth <= dialog.clientWidth + 1), 'vodoravni pomak dijaloga na ' + w);
    await page.locator('#dialog').getByRole('button', { name: /^Uvezi 20/ }).click();
    await page.waitForFunction(() => !dialog.open && Stranice.ima(doc), null, { timeout: 60000 }); await settled(page);
    await pen(page, 'touch', -60); await wait(3500); await shot('list');
    if (w === 390) {
      // Zum s dva prsta: stranica i rukopis ostaju poravnati.
      const cdp = await ctx.newCDPSession(page), pts = (d) => [{ x: w / 2 - d, y: 330, id: 1 }, { x: w / 2 + d, y: 330, id: 2 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(50) });
      for (let d = 60; d <= 130; d += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(500); await shot('zum');
      const z = await page.evaluate(() => { const r = document.querySelector('#stranica div').getBoundingClientRect(), b = surface.getBoundingClientRect(), m = Stranice.naListu(doc, 1); const g = document.getElementById('newSheet').getBoundingClientRect(); if (document.elementFromPoint(g.x + 5, g.y + 5)?.closest('#newSheet') === null) throw Error('stranica prekriva traku skica'); return [sheetView.k, r.width - m.w * viewScale(), (r.left + r.right) / 2 - b.left - originX(), (r.top + r.bottom) / 2 - b.top - originY()]; });
      assert.ok(z[0] > 2.4 && z.slice(1).every((v) => Math.abs(v) < 1), 'zum ' + z);
    }
    await page.evaluate(() => openSheets()); await wait(700); await shot('skice'); await page.evaluate(() => close());
    await page.evaluate(() => Kuke.exportNote()); await wait(400); await shot('izvoz');
    await ctx.close();
  }
});

await browser.close(); server.kill();
console.log(failed ? `Palo: ${failed}` : 'Sve prošlo.');
process.exit(failed ? 1 : 0);
