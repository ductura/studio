#!/usr/bin/env node
// Crtež uz AI alat (P-091) iz sučelja: upit, zalijepljeni odgovor, pogreška i ispravak, pregled, umetanje, poništavanje,
// pomak, izmjena, ponovno učitavanje, oznaka podrijetla i paket. Mobitel, uski mobitel, vodoravni mobitel i računalo.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/crtezi.mjs [izgrađena-datoteka.html]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { valjani, omotani, gustiKrug } from '../fixtures/ai/odgovori.mjs';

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
// Položaj, ne klik: Playwright pri kliku sam pomiče traku, a prst ne. Vraća gumbe koji nisu cijeli u svojem okviru ili su premali.
const reach = (page, bar, host = bar) => page.evaluate(([bar, host]) => {
  const h = document.querySelector(host).getBoundingClientRect(), out = [];
  for (const b of document.querySelectorAll(bar + ' button')) {
    const r = b.getBoundingClientRect(), name = b.getAttribute('aria-label') || b.textContent; if (!r.width) continue;
    if (r.left < Math.max(0, h.left) - .5 || r.right > Math.min(innerWidth, h.right) + .5 || r.top < h.top - .5 || r.bottom > Math.min(innerHeight, h.bottom) + .5) out.push(name + ' izvan');
    if (r.width < 39.5 || r.height < 39.5) out.push(name + ' premalen ' + Math.round(r.width) + 'x' + Math.round(r.height));
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (top && !b.contains(top)) out.push(name + ' prekriven');
  }
  return out;
}, [bar, host]);
const apart = (page, a, b) => page.evaluate(([a, b]) => { const [p, q] = [a, b].map((s) => document.querySelector(s).getBoundingClientRect()); return p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top; }, [a, b]);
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
const SIZES = [[320, 640], [390, 844], [740, 330], [667, 280], [1280, 800]].filter(([w, h]) => !process.env.VELICINA || process.env.VELICINA === `${w}x${h}`);
for (const [width, height] of SIZES) {
  const touch = width < 800, at = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage(), net = [];
  page.on('pageerror', (e) => { throw e; });
  page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) net.push(r.url()); });
  // Ne kroz addInitScript: na file:// Chromium tada pri ponovnom učitavanju katkad izgubi cijeli localStorage (i na praznoj stranici bez Studija).
  await page.goto(file); await page.evaluate(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}')); await page.reload(); await ready(page);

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
  const missing = page.locator('#aiBezNaziva'); assert.match(await missing.innerText(), /Upiši naziv alata/);
  await settle(page);
  assert.ok(await missing.evaluate((m) => { const r = m.getBoundingClientRect(), d = dialog.getBoundingClientRect(); return r.height > 0 && r.top >= d.top && r.bottom <= Math.min(innerHeight, d.bottom); }), at + ' poruka o nazivu alata je na zaslonu');
  assert.equal(await page.getByLabel('Naziv alata koji si koristio').getAttribute('aria-describedby'), 'aiBezNaziva');
  // Zalijepljeni odgovor preživi Natrag i ponovno učitavanje.
  await page.getByLabel('Naziv alata koji si koristio').fill('Alat'); await page.getByLabel('Odgovor AI alata').fill('zalijepljeno, još nije provjereno');
  await page.locator('#back13').click(); await page.reload(); await ready(page); await fromBoard(page, touch);
  assert.equal(await page.getByLabel('Odgovor AI alata').inputValue(), 'zalijepljeno, još nije provjereno'); assert.equal(await page.getByLabel('Naziv alata koji si koristio').inputValue(), 'Alat');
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

  // Umetanje koje ne uspije ostavi poruku i odgovor, a platno ne dira.
  await fill(page, 'dijagram-toka', valjani['dijagram-toka']);
  await page.evaluate(() => { window.pravi = Board.check; Board.check = () => { throw Error('namjerno'); }; });
  const prije = await page.evaluate(() => doc.board?.length || 0), zalijepljeno = await page.getByLabel('Odgovor AI alata').inputValue();
  await page.getByRole('button', { name: 'Umetni na platno' }).click();
  assert.match(await say(page).innerText(), /ne može umetnuti na platno.*Ništa nije umetnuto.*ostao u polju/s);
  assert.equal(await page.getByLabel('Odgovor AI alata').inputValue(), zalijepljeno);
  assert.equal(await page.evaluate(() => doc.board?.length || 0), prije);
  await page.evaluate(() => { Board.check = window.pravi; });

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
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('studio13.aicrtez')).answer), undefined, 'umetnut odgovor se više ne čuva');
  // Oznaka ispod crteža nije ispod trake za zumiranje. Podaci se čitaju s platna: sve točke natpisa moraju biti izvan trake.
  const caption = await page.evaluate(() => {
    const cv = document.querySelector('.boardStage canvas'), seen = [], old = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas === cv && /^navedeno/.test(t)) { const m = this.getTransform(), k = cv.clientWidth / cv.width, w = this.measureText(t).width / 2, a = cv.getBoundingClientRect(); seen.push([a.left + (m.a * (x - w) + m.e) * k, a.top + (m.d * (y - 8) + m.f) * k, a.left + (m.a * (x + w) + m.e) * k, a.top + (m.d * (y + 8) + m.f) * k]); } return old.apply(this, arguments); };
    [...document.querySelectorAll('.zoomBar button')][1].click(); CanvasRenderingContext2D.prototype.fillText = old;
    const z = document.querySelector('.zoomBar').getBoundingClientRect(); return seen.map(([x, y, u, v]) => u <= z.left || v <= z.top);
  });
  assert.ok(caption.length && caption.every(Boolean), at + ' oznaka ispod trake za zumiranje');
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
  // Sve radnje nad elementom vidljive su bez pomicanja trake, a oznaka podrijetla je ne dira.
  await settle(page); await page.screenshot({ path: join(out, `crtezi-odabir-${at}.png`) });
  assert.deepEqual(await reach(page, '.editBar'), [], at + ' traka objekta'); assert.deepEqual(await reach(page, '.zoomBar'), [], at + ' zumiranje');
  assert.ok(await apart(page, '.editBar', '.aiKey'), at + ' oznaka i traka se preklapaju');
  // Dug natpis: raspored se prilagodi, ništa se ne preklapa i crtež ostaje na zaslonu; jedno Poništi vraća staro.
  const boxes = () => page.evaluate(() => { const q = [...Board.visible(doc.board).values()].filter((p) => p.box), n = []; for (const [i, a] of q.entries()) for (const b of q.slice(i + 1)) if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1) n.push(a.text + ' i ' + b.text); return n; });
  const state = () => page.evaluate(() => JSON.stringify([...Board.visible(doc.board)].map(([id, p]) => [id, p.text, Math.round(p.x), Math.round(p.y), Math.round(p.h)]).sort()));
  const original = await state();
  await page.locator('.editBar').getByRole('button', { name: 'Uredi tekst' }).click();
  await settle(page); assert.deepEqual(await reach(page, '.boardPanel', '.boardStage'), [], at + ' Uredi tekst');
  await page.locator('.boardPanel textarea').fill('Potvrda prijave '.repeat(12).trim()); await page.locator('.boardPanel').getByRole('button', { name: 'Spremi' }).click();
  await page.waitForFunction(() => [...Board.visible(doc.board).values()].some((p) => p.text?.length > 150), null, { timeout: 5000 });
  await settle(page); await page.screenshot({ path: join(out, `crtezi-dugo-${at}.png`) }); assert.deepEqual(await boxes(), [], at + ' okviri nakon izmjene');
  await page.locator('.boardTop').getByRole('button', { name: 'Poništi' }).click(); assert.equal(await state(), original, 'jedno Poništi vraća raspored');
  // Uklonjen element odnosi svoje veze; jedno Poništi vraća sve.
  await page.evaluate((id) => boardOpen(false, false, id), target.id); await page.locator('.editBar').waitFor();
  await page.locator('.editBar').getByRole('button', { name: 'Ukloni objekt' }).click();
  assert.deepEqual(await page.evaluate((id) => { const v = Board.visible(doc.board); return [v.has(id), [...v.values()].filter((p) => p.link && (!v.has(p.link.from) || !v.has(p.link.to))).length]; }, target.id), [false, 0], 'bez visećih veza');
  await page.locator('.boardTop').getByRole('button', { name: 'Poništi' }).click(); assert.equal(await state(), original, 'jedno Poništi vraća element i veze');
  await page.evaluate((id) => boardOpen(false, false, id), target.id); await page.locator('.editBar').waitFor();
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

  // Pregled projekta otvoren iz drugog dijaloga ima Natrag; ono ne prekriva ni jednu radnju.
  await page.evaluate(() => { close(); home11('all'); }); await page.evaluate(() => project11(doc)); await page.locator('.pathOpt11').waitFor(); await settle(page);
  await page.screenshot({ path: join(out, `crtezi-projekt-${at}.png`) });
  assert.equal(await page.locator('#back13').isVisible(), true); assert.deepEqual((await reach(page, '.hPath11', '#dialog')).filter((t) => !/premalen/.test(t)), [], at + ' Pregled projekta');

  // Puna kopija: prije izvoza piše da su upiti u njoj, a nakon uvoza (i šifrirane) podrijetlo je cijelo.
  for (const open of ['plainCopy8(doc,()=>{})', 'lockedCopy8(doc)', 'peer10()', 'consent7(doc)', 'share11(doc)', 'integrity7()', 'deviceMenu()', 'Bilj13.exportAll()']) {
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
  // Gusta električna shema: stvarne širine natpisa u pregledu i u studiju. Nijedan natpis preko simbola, drugog natpisa ni ruba.
  await page.evaluate(() => { close(); useDoc(newDoc(false), 'ink'); return boardOpen(); });
  await page.evaluate(() => aiCrtez()); await page.locator('.aiView').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Električna shema', exact: true }).click();
  await page.getByLabel('Što crtež treba prikazati').fill('Izmišljeni gusti krug'); await page.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat');
  await page.getByLabel('Odgovor AI alata').fill(gustiKrug); await page.getByRole('button', { name: 'Provjeri i prikaži' }).click();
  await page.locator('.aiShot canvas').waitFor({ timeout: 30000 });
  await page.locator('.aiShot').scrollIntoViewIfNeeded(); await settle(page); await page.screenshot({ path: join(out, `crtezi-krug-${at}.png`) });
  await page.getByRole('button', { name: /Otvori u studiju/ }).click(); await page.locator('.proView10 canvas').waitFor(); await settle(page);
  await page.screenshot({ path: join(out, `crtezi-krug-studio-${at}.png`) });
  const labels = await page.evaluate(() => {
    const state = doc.strokes.findLast((q) => q.media?.kind === 'pro10').media.state, seen = [], old = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y, max) {
      if (/^500 14px/.test(this.font) && y > 36 && y < 318) {
        const natural = this.measureText(t).width, w = Math.min(natural, max ?? natural), x0 = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x;
        seen.push({ t, box: [x0, y - 7, x0 + w, y + 7], squeezed: natural > (max ?? natural) + .5 });
      }
      return old.apply(this, arguments);
    };
    const c = document.createElement('canvas'); c.width = 600; c.height = 360; Pro10.paint(c.getContext('2d'), 'circuit', state);
    CanvasRenderingContext2D.prototype.fillText = old;
    const symbol = (p) => p.r % 2 ? [p.x - 21, p.y - 42, p.x + 21, p.y + 42] : [p.x - 42, p.y - 21, p.x + 42, p.y + 21];
    const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], bad = [];
    for (const [i, a] of seen.entries()) {
      if (a.squeezed) bad.push(a.t + ' stisnut');
      if (a.box[0] < 0 || a.box[2] > 600 || a.box[1] < 36 || a.box[3] > 318) bad.push(a.t + ' izlazi');
      if (state.parts.some((p) => over(a.box, symbol(p)))) bad.push(a.t + ' preko simbola');
      for (const b of seen.slice(i + 1)) if (over(a.box, b.box)) bad.push(a.t + ' preko ' + b.t);
    }
    return { bad, count: seen.length, parts: state.parts.length };
  });
  assert.ok(labels.count >= labels.parts, at + ' svaki element ima natpis'); assert.deepEqual(labels.bad, [], at + ' natpisi sheme');
  assert.deepEqual(net, [], 'nema mrežnih poziva');
  console.log(at, 'u redu');
  await ctx.close();
}
await browser.close();
