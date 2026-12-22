#!/usr/bin/env node
// Crtež uz AI alat (P-091) iz sučelja: upit, zalijepljeni odgovor, pogreška i ispravak, pregled, umetanje, poništavanje,
// pomak, izmjena, ponovno učitavanje, oznaka podrijetla i paket. Mobitel, uski mobitel, vodoravni mobitel i računalo.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/crtezi.mjs [izgrađena-datoteka.html]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { valjani, omotani } from '../fixtures/ai/odgovori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const file = pathToFileURL(resolve(process.argv[2] || join(root, 'dist', 'ductura-studio.html'))).href;
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const ready = (page) => page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading', null, { timeout: 20000 });
const NAMES = { 'dijagram-toka': 'Dijagram toka', organigram: 'Organigram', 'mentalna-mapa': 'Mentalna mapa', 'vremenska-crta': 'Vremenska crta' };

async function fits(page, what) {
  const bad = await page.evaluate(() => {
    const host = document.getElementById('dialog'), rows = [];
    if (host.scrollWidth > host.clientWidth + 1) rows.push('dijalog ' + host.scrollWidth + ' > ' + host.clientWidth);
    for (const b of document.querySelectorAll('#contents button, #contents textarea, #contents input[type=text]')) {
      const r = b.getBoundingClientRect(); if (!r.width) continue;
      if (b.closest('.boardTop,.editBar,.boardPlay')) continue; // trake koje se namjerno pomiču vodoravno
      if (r.left < -1 || r.right > innerWidth + 1) rows.push((b.textContent || b.tagName).trim() + ' izlazi');
      if (b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 1) rows.push(b.textContent.trim() + ' je odrezan');
    }
    return rows;
  });
  assert.deepEqual(bad, [], what);
}
const say = (page) => page.locator('.aiView');
async function fill(page, kind, answer, tool = 'Izmišljeni alat') {
  await page.getByRole('button', { name: NAMES[kind], exact: true }).click();
  await page.getByLabel('Što crtež treba prikazati').fill('Izmišljeni opis za ' + NAMES[kind]);
  await page.getByLabel('Naziv alata koji si koristio').fill(tool);
  await page.getByLabel('Odgovor AI alata').fill(answer);
  await page.getByRole('button', { name: 'Provjeri i prikaži' }).click();
}
async function fromBoard(page, tap) {
  await page.evaluate(() => boardOpen());
  const add = page.locator('.boardTop').getByRole('button', { name: 'Dodaj' });
  if (tap) await add.tap(); else { await add.focus(); await page.keyboard.press('Enter'); }
  const entry = page.locator('.boardPanel').getByRole('button', { name: 'Crtež uz AI alat' });
  if (tap) await entry.tap(); else { await entry.focus(); await page.keyboard.press('Enter'); }
  await page.locator('.aiView').waitFor({ state: 'attached' });
}

// VELICINA=390x844 pokreće samo jednu veličinu zaslona.
const SIZES = [[320, 640], [390, 844], [740, 330], [1280, 800]].filter(([w, h]) => !process.env.VELICINA || process.env.VELICINA === `${w}x${h}`);
for (const [width, height] of SIZES) {
  const touch = width < 800, at = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  const page = await ctx.newPage(), net = [];
  page.on('pageerror', (e) => { throw e; });
  page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) net.push(r.url()); });
  await page.goto(file); await ready(page);

  await fromBoard(page, touch);
  await settle(page); await fits(page, at + ' dijalog');
  assert.match(await page.locator('#contents').innerText(), /dobiva pružatelj tog alata/);
  assert.equal(await page.getByRole('button', { name: 'Kopiraj upit' }).isDisabled(), true, 'bez opisa nema upita');
  await page.screenshot({ path: join(out, `crtezi-dijalog-${at}.png`) });

  // Upit se kopira na klik i nosi studentov opis.
  await page.getByLabel('Što crtež treba prikazati').fill('Postupak prijave izmišljenog ispita');
  const prompt = await page.getByLabel('Upit koji je složio Studio').inputValue();
  assert.match(prompt, /Postupak prijave izmišljenog ispita$/);
  await page.getByRole('button', { name: 'Kopiraj upit' }).click();
  await page.waitForFunction(() => /Upit je kopiran|Tekst je označen/.test(document.getElementById('contents').innerText), null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()).catch(() => prompt), prompt);

  // Nepotpun unos i neispravan odgovor: razumljiva poruka i ispravak, ništa nije umetnuto.
  await page.getByRole('button', { name: 'Provjeri i prikaži' }).click();
  assert.match(await say(page).innerText(), /Upiši naziv alata/);
  await fill(page, 'dijagram-toka', valjani['dijagram-toka'].replace('"Kraj"', '"<img src=x onerror=alert(1)>"'));
  assert.match(await say(page).innerText(), /Element 6 sadrži HTML oznaku/);
  assert.equal(await say(page).locator('img').count(), 0);
  assert.match(await page.getByLabel('Ispravak koji možeš poslati istom alatu').inputValue(), /Element 6 sadrži HTML oznaku/);
  assert.equal(await page.getByRole('button', { name: 'Umetni na platno' }).count(), 0);
  await settle(page); await fits(page, at + ' pogreška');
  await say(page).scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-pogreska-${at}.png`) });

  // Objekt umjesto oznake i neočekivana iznimka: dodir uvijek dobije odgovor.
  await fill(page, 'dijagram-toka', valjani['dijagram-toka'].replace('"od": "e1"', '"od": {"id": "e1"}'));
  assert.match(await say(page).innerText(), /Veza 1: "od" mora biti "id" elementa/);
  await page.evaluate(() => { window.pravi = CrtezRaspored.items; CrtezRaspored.items = () => { throw Error('namjerno'); }; });
  await fill(page, 'dijagram-toka', valjani['dijagram-toka']);
  assert.match(await say(page).innerText(), /nije uspio obraditi.*Ništa nije umetnuto/s);
  assert.equal(await page.getByRole('button', { name: 'Umetni na platno' }).count(), 0);
  await page.evaluate(() => { CrtezRaspored.items = window.pravi; });

  // Tekst u popisu elemenata je tekst, i s oznakama manje i veće.
  await fill(page, 'dijagram-toka', omotani['rečenica prije i poslije'].replace('Odaberi ispitni rok', 'a < b & c > d'));
  assert.match(await say(page).textContent(), /Korak: a < b & c > d/);
  assert.match(await say(page).textContent(), /Veza: Početak prijave prema Jesu li ispunjeni/);
  await settle(page); await fits(page, at + ' pregled');
  await say(page).scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-pregled-${at}.png`) });
  const insert = page.getByRole('button', { name: 'Umetni na platno' });
  if (touch) await insert.tap(); else { await insert.focus(); await page.keyboard.press('Enter'); }
  await page.waitForFunction(() => dialog.dataset.page === 'board' && doc.board?.length === 13, null, { timeout: 10000 });
  await settle(page); await fits(page, at + ' platno');
  await page.screenshot({ path: join(out, `crtezi-platno-${at}.png`) });

  // Jedno poništavanje uklanja cijeli crtež, jedno ponavljanje ga vraća s oznakom.
  await page.locator('.boardTop').getByRole('button', { name: 'Poništi' }).click();
  assert.equal(await page.evaluate(() => Board.visible(doc.board).size), 0);
  assert.equal(await page.locator('.aiKey').isHidden(), true);
  await page.locator('.boardTop').getByRole('button', { name: 'Ponovi' }).click();
  assert.equal(await page.evaluate(() => [...Board.visible(doc.board).values()].filter((p) => p.ai).length), 13);

  // Element je običan objekt: pomak pokazivačem, veza ga prati, tekst se ispravlja.
  const target = await page.evaluate(() => {
    const [id, p] = [...Board.visible(doc.board)].find(([, q]) => q.text === 'Potvrda prijave');
    boardOpen(false, false, id); return { id, x: p.x, y: p.y };
  });
  await page.waitForFunction(() => document.querySelector('.editBar') && !document.querySelector('.editBar').hidden, null, { timeout: 5000 });
  await page.locator('.boardStage canvas').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(({ id, x }) => Board.visible(doc.board).get(id).x > x, target, { timeout: 5000 });
  assert.ok(await page.evaluate((id) => [...Board.visible(doc.board).values()].filter((p) => p.link && [p.link.from, p.link.to].includes(id)).every((p) => { const q = Board.visible(doc.board).get(id); return Math.abs((p.link.from === id ? p.link.a : p.link.b)[0] - q.x) < .01; }), target.id), 'veza prati element');
  await page.locator('.editBar').getByRole('button', { name: 'Uredi tekst' }).click();
  await page.locator('.boardPanel textarea').fill('Potvrda o uspješnoj prijavi ispita s datumom i vremenom');
  await page.locator('.boardPanel').getByRole('button', { name: 'Spremi' }).click();
  await page.waitForFunction((id) => /uspješnoj/.test(Board.visible(doc.board).get(id).text), target.id, { timeout: 5000 });
  assert.ok(await page.evaluate((id) => { const p = Board.visible(doc.board).get(id); return p.lines.length > 1 && p.ai.tool === 'Izmišljeni alat'; }, target.id), 'prijelom i oznaka nakon ispravka');

  // Cijeli crtež zajedno.
  await page.locator('.editBar').getByRole('button', { name: 'Pomiči cijeli AI crtež' }).click();
  const before = await page.evaluate(() => [...Board.visible(doc.board)].map(([id, p]) => [id, p.x, p.y])), events = await page.evaluate(() => doc.board.length);
  await page.locator('.boardStage canvas').first().focus(); await page.keyboard.press('ArrowDown');
  await page.waitForFunction((n) => doc.board.length > n, events, { timeout: 5000 });
  const shift = await page.evaluate((b) => b.map(([id, x, y]) => { const p = Board.visible(doc.board).get(id); return [Math.round(p.x - x), Math.round(p.y - y)].join(); }), before);
  assert.equal(new Set(shift).size, 1, 'svi elementi pomaknuti jednako: ' + shift.join(' '));
  assert.notEqual(shift[0], '0,0');

  // Podrijetlo se vidi uz crtež i nakon ponovnog učitavanja.
  await page.evaluate(() => { doc.name = 'Izmišljeni rad'; storeDoc(doc); });
  await page.waitForTimeout(700);
  await page.reload(); await ready(page);
  await page.evaluate(() => { const d = [...docs.values()].find((q) => q.name === 'Izmišljeni rad'); useDoc(d); return boardOpen(); });
  await page.locator('.aiKey').click();
  const panel = page.locator('.boardPanel');
  assert.match(await panel.innerText(), /navedeno: iz AI alata/);
  assert.match(await panel.innerText(), /Izmišljeni alat/);
  await panel.locator('summary').click();
  assert.match(await panel.locator('pre').innerText(), /Postupak prijave izmišljenog ispita|Izmišljeni opis/);
  await settle(page); await fits(page, at + ' podrijetlo');
  await page.screenshot({ path: join(out, `crtezi-podrijetlo-${at}.png`) });

  // Paket: prije spremanja se vidi da upit ide s crtežom; natpisi se ne nude kao tekst za rad.
  await page.evaluate(() => izvoz12(doc));
  await page.locator('.izList12').waitFor();
  assert.equal(await page.locator('.izRow12', { hasText: 'Bilješka s platna' }).count(), 0);
  assert.equal(await page.locator('.izAi12').isHidden(), true);
  await page.locator('.izRow12', { hasText: 'Crtež · „Prijava ispita”' }).locator('input').check();
  assert.match(await page.locator('.izAi12').innerText(), /Uz crtež ide i upit za AI alat/);
  await page.locator('.izAi12 summary').click();
  assert.match(await page.locator('.izAi12 pre').innerText(), /Izmišljeni opis|Postupak prijave/);
  await settle(page); await fits(page, at + ' izvoz');
  await page.locator('.izAi12').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-izvoz-${at}.png`) });
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spremi paket' }).click()]);
  const bytes = [...readFileSync(await saved.path())];
  const pack = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return { ok: r.ok, errors: r.errors, blocks: r.blocks?.map((q) => ({ kind: q.kind, title: q.title, data: q.data, assets: q.assets.length })) }; }, bytes);
  assert.equal(pack.ok, true, JSON.stringify(pack.errors));
  assert.equal(pack.blocks.length, 1);
  assert.equal(pack.blocks[0].kind, 'image');
  assert.equal(pack.blocks[0].title, 'Prijava ispita · navedeno: iz AI alata (Izmišljeni alat)');
  assert.equal(pack.blocks[0].data.ai[0].tool, 'Izmišljeni alat');
  assert.match(pack.blocks[0].data.ai[0].prompt, /crtez-1/);

  // Puna kopija: prije izvoza piše da su upiti u njoj, a nakon uvoza (i šifrirane) podrijetlo je cijelo.
  for (const open of ['plainCopy8(doc,()=>{})', 'lockedCopy8(doc)', 'peer10()', 'consent7(doc)', 'share11(doc)', 'integrity7()', 'Bilj13.exportAll()']) {
    await page.evaluate((code) => { close(); (0, eval)(code); }, open);
    if (open.startsWith('share11')) await page.getByText('Potpuna reprodukcija').first().click();
    await page.waitForFunction(() => /[Uu]pit(?:e|i|ima) za AI alat/.test(dialog.innerText), null, { timeout: 10000 }).catch(() => assert.fail(`${at}: ${open} ne spominje upite`));
    await fits(page, `${at} ${open}`);
  }
  const trip = await page.evaluate(async () => {
    const origin = (d) => Board.withPrompt(d.board, Board.visible(d.board)), want = JSON.stringify(origin(doc));
    const plain = await sealedNote(doc), text = await plain.text(), pin = Devices8.passcode();
    const locked = await Devices8.unwrap(await (await Devices8.wrap(await plain.arrayBuffer(), pin)).arrayBuffer(), pin);
    const read = (t) => { const d = JSON.parse(t).data; Papers.validate(d); return JSON.stringify(origin(d)); };
    const clear = locked instanceof Blob ? await locked.text() : typeof locked === 'string' ? locked : new TextDecoder().decode(locked);
    const seen = await Share11.render(Share11.current(doc).map((r) => ({ ...r, chosen: true })));
    return { plain: read(text) === want, locked: read(clear) === want, prompt: /crtez-1/.test(want), result: /crtez-1/.test(seen) };
  });
  assert.deepEqual(trip, { plain: true, locked: true, prompt: true, result: false });
  await page.evaluate(() => { close(); boardOpen(); });
  await page.waitForFunction(() => dialog.dataset.page === 'board', null, { timeout: 5000 });

  // Ostale vrste: umetanje pokraj postojećeg crteža, bez preklapanja.
  for (const kind of ['organigram', 'mentalna-mapa', 'vremenska-crta']) {
    await page.evaluate(() => aiCrtez());
    await page.locator('.aiView').waitFor({ state: 'attached' });
    await fill(page, kind, valjani[kind]);
    const shot = await page.evaluate(() => document.querySelector('.aiShot canvas').toDataURL('image/png'));
    if (width === 1280) (await import('node:fs')).writeFileSync(join(out, `crtezi-${kind}.png`), Buffer.from(shot.split(',')[1], 'base64'));
    const n = await page.evaluate(() => doc.board.length);
    await page.getByRole('button', { name: 'Umetni na platno' }).click();
    await page.waitForFunction((k) => dialog.dataset.page === 'board' && doc.board.length > k, n, { timeout: 10000 });
  }
  const groups = await page.evaluate(() => Board.origins(Board.visible(doc.board)).map((g) => { const b = Board.bounds(g.items); return [b.x - b.w / 2, b.x + b.w / 2]; }));
  assert.equal(groups.length, 4);
  for (let i = 1; i < 4; i++) assert.ok(groups[i][0] > groups[i - 1][1], 'crteži se ne preklapaju');
  if (width === 1280) {
    const all = await page.evaluate(() => boardShot(doc.board, 2400).toDataURL('image/png'));
    (await import('node:fs')).writeFileSync(join(out, 'crtezi-sve.png'), Buffer.from(all.split(',')[1], 'base64'));
  }
  // Platno u skicu, pa potez, gumica i nova slika povrh nje, pa natrag na platno drugog rada: izjava i upit ostaju, i natpis na slici.
  await page.evaluate(() => { const d = [...docs.values()].find((q) => q.name === 'Izmišljeni rad'); close(); useDoc(d, 'ink'); return boardOpen(); });
  await page.locator('.boardTop').getByRole('button', { name: 'Izvezi' }).click();
  await page.getByRole('button', { name: 'Umetni kao novu skicu' }).click();
  await page.waitForFunction(() => doc.strokes.at(-1)?.media?.ai?.length === 4, null, { timeout: 10000 });
  await settle(page);
  const pad = await page.locator('#surface').boundingBox();
  await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2); await page.mouse.down();
  await page.mouse.move(pad.x + pad.width / 2 + 40, pad.y + pad.height / 2 + 20, { steps: 5 }); await page.mouse.up();
  await page.waitForFunction(() => doc.strokes.at(-1) && !doc.strokes.at(-1).media, null, { timeout: 5000 });
  for (const cover of ['potez', 'gumica', 'slika']) {
    const got = await page.evaluate(async (cover) => {
      const source = [...docs.values()].find((q) => q.name === 'Izmišljeni rad'), pen = source.strokes.at(-1), n = Papers.key(pen);
      if (cover === 'gumica') source.strokes.push({ ...structuredClone(pen), tool: 'eraser', w: 900, at: Date.now() });
      if (cover === 'slika') { const c = document.createElement('canvas'); c.width = 60; c.height = 36; source.strokes.push(Media.stamp({ kind: 'image', src: c.toDataURL() }, Date.now(), n)); await Media.load(source); }
      const list = Papers.strokes(source, n), shot = sketchCanvas(list, 0, 1100), bare = sketchCanvas(list.map((s) => s.media ? { ...s, media: { ...s.media, ai: undefined } } : s), 0, 1100);
      await Ucitavanje.treba('izvoz');
      const row = Izvoz12.collect(source).find((r) => r.ai && !r.group.startsWith('Platno')), built = await row.build(false);
      close(); const e = newDoc(false); e.name = 'Drugi ' + cover; useDoc(e, 'ink'); await boardOpen();
      return { strip: shot.height - bare.height, block: built.data.ai.map((o) => [o.tool, !!o.prompt]), title: built.title };
    }, cover);
    assert.ok(got.strip >= 18, cover + ': natpis ispod slike'); assert.equal(got.block.length, 4); assert.ok(got.block.every(([t, p]) => t === 'Izmišljeni alat' && p)); assert.match(got.title, /navedeno: iz AI alata/);
    await page.locator('.boardTop').getByRole('button', { name: 'Dodaj' }).click();
    await page.locator('.source7', { hasText: 'Izmišljeni rad · ' + (await page.evaluate(() => Papers.key([...docs.values()].find((q) => q.name === 'Izmišljeni rad').strokes.at(-1)))) }).click();
    await page.waitForFunction(() => doc.board?.length === 1, null, { timeout: 5000 });
    const placed = await page.evaluate(() => [doc.board[0].item.ai?.tool, /crtez-1/.test(doc.board[0].item.ai?.prompt), document.querySelector('.aiKey').hidden, Board.prompts(doc)]);
    assert.deepEqual(placed, ['Izmišljeni alat', true, false, 1], at + ' ' + cover);
  }
  assert.deepEqual(net, [], 'nema mrežnih poziva');
  console.log(at, 'u redu');
  await ctx.close();
}
await browser.close();
