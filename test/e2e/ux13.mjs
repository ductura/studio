#!/usr/bin/env node
// UX u pregledniku: navigacija Više, sakrivanje alata za fakultet, povratak u dijalogu.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/ux13.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { serve } from './podaci-pomocno.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out'); mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const results = [];
const check = async (name, fn) => { try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0,6).join(' | ')]); } };
async function fresh(viewport = { width: 1440, height: 900 }, q = '') {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + q); await page.waitForTimeout(1200);
  return { ctx, page, errors };
}
const tab = (page, name) => page.locator('#contents .hubTab', { hasText: new RegExp('^' + name + '$') });

await check('P-038: navigacija ima 4 glavne stavke, ostalo pod Više; postavka skriva alate za fakultet', async () => {
  const { ctx, page, errors } = await fresh(undefined, '?prikaz=studiji');
  await page.evaluate(() => studios());
  const main = await page.locator('#contents nav.hubNav > button').allTextContents();
  assert.deepEqual(main, ['Projekti', 'Studiji', 'Platno', 'Više']);
  await tab(page, 'Više').click();
  assert.ok(await tab(page, 'Obrana').isVisible());
  await page.evaluate(() => Ux13.set('fakultet', false));
  await page.evaluate(() => { Ux13.applyFaculty(); studios(); });
  await page.locator('#contents .hubTab', { hasText: /^Više$/ }).click();
  assert.equal(await tab(page, 'Obrana').count(), 0);
  assert.equal(await tab(page, 'Predlošci').count(), 0);
  assert.ok(await tab(page, 'Portfelj').isVisible());
  assert.deepEqual(errors, []); await ctx.close();
});

await check('P-040: gumb Natrag i tipka Natrag preglednika vraćaju korak, Escape zatvara dijalog', async () => {
  const { ctx, page } = await fresh(undefined, '?prikaz=studiji');
  await page.evaluate(() => connectMenu());
  await page.evaluate(() => deviceMenu());
  assert.equal(await page.locator('#modalName').textContent(), await page.evaluate(() => { return $('modalName').textContent; }));
  const title3 = await page.locator('#modalName').textContent();
  assert.ok(await page.locator('#back13').isVisible());
  await page.goBack(); await page.waitForTimeout(300);
  const title2 = await page.locator('#modalName').textContent();
  assert.notEqual(title2, title3);
  assert.equal(await page.evaluate(() => dialog.open), true);
  await page.locator('#back13').click(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => dialog.open), true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => dialog.open), false);
  assert.equal(await page.evaluate(() => Ux13.depth()), 0);
  await ctx.close();
});

// Skripta s uvodom učitava se nakon početnog zaslona: dodir u tom razmaku ne smije završiti pod uvodom.
await check('P-039: dodir prije učitavanja ux13.js: uvod ne prekriva otvoreni zaslon', async () => {
  const server = await serve();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  try {
    const page = await ctx.newPage(); let release; const held = new Promise((r) => { release = r; });
    await page.route(/\/js\/ux13\.js/, async (route) => { await held; await route.continue(); });
    const loaded = page.goto(server.url);
    await page.locator('#dialog button', { hasText: 'Pregled projekta' }).first().click();
    release(); await loaded; await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => dialog.dataset.page), 'project11', 'uvod je prekrio otvoreni zaslon');
  } finally { await ctx.close(); server.stop(); }
});

await check('P-039/P-042: prvi koraci u 3 dodira do crtanja, ne otvaraju se drugi put, prazno stanje', async () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const { ctx, page, errors } = await fresh(vp);
    const tag = vp.width < 600 ? 'mob' : 'desk';
    assert.equal(await page.locator('#modalName').textContent(), 'Prvi koraci');
    await page.screenshot({ path: join(out, `ux13_koraci1_${tag}.png`) });
    let taps = 0;
    await page.locator('#contents button', { hasText: /^Dalje$/ }).click(); taps++;
    await page.locator('#contents button', { hasText: /^Dalje$/ }).click(); taps++;
    await page.screenshot({ path: join(out, `ux13_koraci2_${tag}.png`) });
    await page.locator('#contents button', { hasText: /^Nova bilješka$/ }).click(); taps++;
    assert.ok(taps <= 3);
    assert.equal(await page.evaluate(() => dialog.open), false);
    const box = await page.locator('#surface').boundingBox();
    await page.mouse.move(box.x + 60, box.y + 80); await page.mouse.down();
    await page.mouse.move(box.x + 160, box.y + 120, { steps: 6 }); await page.mouse.up();
    assert.ok(await page.evaluate(() => doc.strokes.length) >= 1);
    await page.reload(); await page.waitForTimeout(1200);
    assert.notEqual(await page.evaluate(() => $('modalName').textContent), 'Prvi koraci');
    assert.deepEqual(errors, []); await ctx.close();
  }
  const { ctx, page } = await fresh();
  await page.evaluate(() => { Ux13.set('start', true); localStorage.clear(); });
  await page.evaluate(() => { Ux13.set('start', true); home11('all'); });
  await page.waitForTimeout(400);
  assert.ok(await page.locator('.empty13').isVisible());
  assert.equal(await page.locator('.empty13 button').count(), 2);
  assert.ok((await page.locator('#contents .cardsLabel11 h3').first().textContent()).includes('Primjeri'));
  await page.screenshot({ path: join(out, 'ux13_prazno_desk.png') });
  await ctx.close();
});

await check('P-043: provjera pravopisa u editoru', async () => {
  const { ctx, page } = await fresh(undefined, '?prikaz=studiji');
  assert.equal(await page.evaluate(() => $('editor').spellcheck), true);
  assert.equal(await page.evaluate(() => $('editor').lang), 'hr');
  await page.evaluate(() => { Ux13.set('pravopis', false); Ux13.applySpell(); });
  assert.equal(await page.evaluate(() => $('editor').spellcheck), false);
  await ctx.close();
});

await check('P-044: paleta naredbi otvara tri radnje', async () => {
  const { ctx, page, errors } = await fresh(undefined, '?prikaz=studiji');
  const run = async (q, title) => {
    await page.evaluate(() => { if (dialog.open) dialog.close(); });
    await page.keyboard.press('Control+k');
    assert.equal(await page.evaluate(() => document.getElementById('palette13').open), true);
    await page.keyboard.type(q); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#modalName').textContent(), title);
  };
  await run('studij', 'Ductura Studio');
  await run('precac', 'Prečaci na tipkovnici');
  await run('verzij', 'O aplikaciji');
  assert.deepEqual(errors, []); await ctx.close();
});

await check('P-080: prečaci P, M, E, [ ] i ?', async () => {
  const { ctx, page } = await fresh(undefined, '?primjer=biljeska');
  await page.waitForTimeout(500);
  await page.keyboard.press('m'); assert.equal(await page.evaluate(() => tool), 'marker');
  await page.keyboard.press('e'); assert.equal(await page.evaluate(() => tool), 'eraser');
  await page.keyboard.press('p'); assert.equal(await page.evaluate(() => tool), 'pen');
  const w = await page.evaluate(() => options.widths.pen);
  await page.keyboard.press(']'); assert.ok(await page.evaluate(() => options.widths.pen) > w);
  await page.keyboard.press('?'); assert.equal(await page.locator('#modalName').textContent(), 'Prečaci na tipkovnici');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { changeView('both'); editor.focus(); }); await page.keyboard.press('m');
  assert.equal(await page.evaluate(() => tool), 'pen');
  await ctx.close();
});

await check('P-079: ispis bilješke s dvije skice', async () => {
  const { ctx, page } = await fresh({ width: 900, height: 1000 }, '?primjer=biljeska');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const d = newDoc(false); useDoc(d, 'both');
    const mk = (sheet) => ({ sheet, tool: 'pen', c: 0, w: 3, at: Date.now() + sheet, input: 'mouse', p: [[10, 10, 0], [120, 80, 5], [200, 30, 9]] });
    d.strokes.push(mk(1), mk(2));
    editor.innerHTML = '<p>Uvodni odlomak bilješke.</p>' + Draft.figure(1) + '<p>Drugi odlomak.</p>' + Draft.figure(2);
    recordText('test');
  });
  await page.evaluate(() => Ux13.buildPrint());
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('#print13 img').count(), 2);
  assert.equal(await page.locator('header').isVisible(), false);
  assert.equal(await page.locator('#print13').isVisible(), true);
  await page.screenshot({ path: join(out, 'ux13_ispis.png') });
  await page.pdf({ path: join(out, 'ux13_ispis.pdf') });
  await ctx.close();
});

await check('P-073: izvoz nudi Podijeli i Spremi gdje canShare postoji, inače preuzimanje', async () => {
  const { ctx, page, errors } = await fresh(undefined, '?primjer=biljeska');
  await page.evaluate(() => {
    window.__shared = null; window.__saved = [];
    navigator.canShare = (d) => !!d.files; navigator.share = async (d) => { window.__shared = d; };
    Ux13.share.force = true;
  });
  await page.evaluate(() => download(new Blob(['x'], { type: 'image/png' }), 'Skica-1.png'));
  assert.ok(await page.locator('#share13').isVisible());
  await page.locator('#share13 button', { hasText: 'Podijeli' }).click();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__shared.files[0].name), 'Skica-1.png');
  assert.equal(await page.evaluate(() => document.getElementById('share13').open), false);
  // bez canShare: izravno preuzimanje
  await page.evaluate(() => { navigator.canShare = () => false; });
  const dl = page.waitForEvent('download', { timeout: 3000 });
  await page.evaluate(() => download(new Blob(['y']), 'b.csv'));
  assert.equal((await dl).suggestedFilename(), 'b.csv');
  assert.deepEqual(errors, []); await ctx.close();
});

await check('P-071: nova verzija ne osvježava stranicu bez potvrde; osvježava se tek na Osvježi', async () => {
  const { createServer } = await import('node:http');
  const { cpSync, rmSync, readFileSync, appendFileSync, existsSync } = await import('node:fs');
  const { extname } = await import('node:path');
  const dir = '/tmp/ux13-app';
  rmSync(dir, { recursive: true, force: true }); cpSync(join(root, 'dist', 'app'), dir, { recursive: true });
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname; const f = join(dir, p === '/' ? 'index.html' : p);
    if (!f.startsWith(dir) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/?prikaz=studiji`;
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await ctx.newPage();
  try {
    await page.goto(url); await page.waitForTimeout(1500);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForTimeout(1200);
    await page.evaluate(() => { window.__marker = 1; });
    appendFileSync(join(dir, 'sw.js'), '\n// nova verzija\n');
    const msg = await page.evaluate(() => Pwa12.checkUpdate());
    assert.equal(msg, 'Dostupna je nova verzija.');
    assert.equal(await page.locator('#update13').count(), 0, 'obavijest ne smije preko otvorenog dijaloga');
    await page.evaluate(() => dialog.close()); await page.waitForTimeout(200);
    assert.ok(await page.locator('#update13').isVisible());
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__marker), 1, 'stranica se osvježila bez potvrde');
    // Crtanje u tijeku: pravi potez mišem (od Platna K6 `draft` je privatan u paketu js/studio.js, pa se ne može dodijeliti izvana).
    // Prvi potez pretvara primjer u bilješku i mijenja raspored (ResizeObserver prekida potez u tijeku), pa se drugi počinje tek nakon toga.
    const box = await page.locator('#surface').boundingBox();
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 10, { steps: 3 }); await page.mouse.up();
    await page.waitForTimeout(500);
    await page.mouse.move(cx, cy + 60); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 70, { steps: 3 });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => !!draft), true, 'potez nije u tijeku');
    await page.locator('#update13 button', { hasText: 'Osvježi' }).evaluate((b) => b.click());
    assert.match(await page.locator('#update13 small').textContent(), /crtanje/);
    assert.equal(await page.evaluate(() => window.__marker), 1);
    await page.mouse.up();
    assert.equal(await page.evaluate(() => !!draft), false);
    await Promise.all([page.waitForNavigation({ timeout: 8000 }), page.locator('#update13 button', { hasText: 'Osvježi' }).click()]);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__marker), undefined);
  } finally { await ctx.close(); server.close(); rmSync(dir, { recursive: true, force: true }); }
});

await check('P-072: otvaranje datoteka i primanje dijeljenja (share_target)', async () => {
  const { createServer } = await import('node:http');
  const { readFileSync, existsSync } = await import('node:fs');
  const { extname } = await import('node:path');
  const dir = join(root, 'dist', 'app');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname; const f = join(dir, p === '/' ? 'index.html' : p);
    if (!f.startsWith(dir) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(base + '?prikaz=studiji'); await page.waitForTimeout(1200);
    await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForTimeout(1000);
    // dijeljena slika dolazi kroz POST na /dijeli
    await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 20, 20);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const fd = new FormData(); fd.append('datoteke', new File([blob], 'galerija.png', { type: 'image/png' }));
      const res = await fetch('dijeli', { method: 'POST', body: fd, redirect: 'manual' });
      window.__postStatus = res.type;
    });
    await page.evaluate(() => Ux13.takeShared(true)); await page.waitForTimeout(800);
    assert.equal(await page.locator('#modalName').textContent(), 'Provjeri uvoz');
    assert.equal(await page.locator('#contents .externalTitle').textContent(), 'galerija.png');
    // šifrirana kopija: zaglavlje DUCTURA7 otvara unos koda s već odabranom datotekom
    await page.evaluate(async () => {
      const bytes = new Uint8Array(60); bytes.set(new TextEncoder().encode('DUCTURA7'));
      await Ux13.openFile(new File([bytes], 'Ductura-2026.dkopija'));
    });
    assert.equal(await page.locator('#modalName').textContent(), 'Otvori šifrirani prijenos');
    assert.equal(await page.evaluate(() => document.querySelector('#contents input[type=file]').files[0].name), 'Ductura-2026.dkopija');
    // ZIP paket: poruka, bez pogreške
    await page.evaluate(async () => { dialog.close(); await Ux13.openFile(new File([new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0])], 'rad.ductura')); });
    assert.match(await page.locator('#toast').textContent(), /paket za glavnu Ducturu/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); server.close(); }
});

await check('P-075/P-076: pretraga sadržaja (kod, platno) i oznake uz mape', async () => {
  const { ctx, page, errors } = await fresh({ width: 1200, height: 800 });
  await page.evaluate(() => Ux13.set('start', true));
  await page.evaluate(async () => {
    chooseStudy('code', true); await new Promise((r) => setTimeout(r, 300));
    doc.name = 'Programiranje 1'; doc.tags13 = ['ispit']; storeDoc(doc);
    const a = newDoc(false); a.name = 'Seminar'; a.tags13 = ['ispit', 'projekt']; a.board = [{ kind: 'text', x: 0, y: 0, w: 300, h: 40, r: 0, k: 1, text: 'Zvjezdarnica na platnu', color: '#fff' }];
    storeDoc(a);
    const b = newDoc(false); b.name = 'Dnevnik'; b.tags13 = ['projekt']; storeDoc(b);
  });
  await page.evaluate(() => { close(); home11('all'); });
  await page.waitForTimeout(500);
  const search = page.locator('.search11 input');
  await search.fill('def prosjek'); await page.waitForTimeout(300);
  assert.equal(await page.locator('.homeCard11').count(), 1);
  assert.match(await page.locator('.snippet13').textContent(), /Kod · mjerenja\.py/);
  assert.equal(await page.locator('.snippet13 mark').textContent(), 'def prosjek');
  await search.fill('zvjezdarnica'); await page.waitForTimeout(300);
  assert.equal(await page.locator('.homeCard11').count(), 1);
  assert.match(await page.locator('.homeCard11').first().textContent(), /Seminar/);
  assert.match(await page.locator('.snippet13').textContent(), /Platno/);
  await search.fill('def prosjek'); await page.waitForTimeout(300);
  // since P-049 the code studio saves {kind:'pro10',mode:'code',state:{i,files}}, so the jump sets state.i
  await page.locator('.homeCard11 .openCard11').first().click(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => latestItem(docs.get([...docs.values()].find((d) => d.name === 'Programiranje 1').id), 1)?.state?.i), 1);
  // oznake: projekt s dvije oznake pojavljuje se pod obje
  await page.evaluate(() => { home11('all'); });
  await page.waitForTimeout(300);
  const tags = await page.locator('.homeSide11 .sideLink11', { hasText: /^(ispit|projekt)$/ }).allTextContents();
  assert.deepEqual(tags.sort(), ['ispit', 'projekt']);
  await page.screenshot({ path: join(out, 'ux13_oznake_desk.png') });
  await page.locator('.homeSide11 .sideLink11', { hasText: /^ispit$/ }).click(); await page.waitForTimeout(300);
  const ispit = await page.locator('.homeCard11 strong').allTextContents();
  await page.locator('.homeSide11 .sideLink11', { hasText: /^projekt$/ }).click(); await page.waitForTimeout(300);
  const projekt = await page.locator('.homeCard11 strong').allTextContents();
  assert.deepEqual(ispit.sort(), ['Programiranje 1', 'Seminar']);
  assert.deepEqual(projekt.sort(), ['Dnevnik', 'Seminar']);
  // oznake preživljavaju izvoz kopije
  assert.deepEqual(await page.evaluate(() => Papers.pack([...docs.values()].find((d) => d.name === 'Seminar')).tags13), ['ispit', 'projekt']);
  assert.deepEqual(errors, []); await ctx.close();
});

await browser.close();
for (const r of results) console.log(r.join(' · '));
process.exit(results.some((r) => r[0] === 'FAIL') ? 1 : 0);
