#!/usr/bin/env node
// Crtež uz AI alat, dio 2 (P-091): električna shema i nosač od zalijepljenog odgovora do studija, platna, ponovnog učitavanja i paketa.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/crtezi-studiji.mjs [izgrađena-datoteka.html]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { krugovi, nosaci } from '../fixtures/ai/odgovori.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const file = pathToFileURL(resolve(process.argv[2] || join(root, 'dist', 'ductura-studio.html'))).href;
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const ready = (page) => page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading', null, { timeout: 20000 });
async function fits(page, what) {
  const bad = await page.evaluate(() => {
    const host = document.getElementById('dialog'), rows = [];
    if (host.scrollWidth > host.clientWidth + 1) rows.push('dijalog ' + host.scrollWidth + ' > ' + host.clientWidth);
    for (const b of document.querySelectorAll('.aicrtez button, .aicrtez canvas, .proInfo10 button, .proAi')) {
      const r = b.getBoundingClientRect(); if (!r.width) continue;
      if (r.left < -1 || r.right > innerWidth + 1) rows.push((b.textContent || b.tagName).trim().slice(0, 40) + ' izlazi');
      if (b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 1) rows.push(b.textContent.trim() + ' je odrezan');
    }
    return rows;
  });
  assert.deepEqual(bad, [], what);
}
// Zip koji piše WordFile: bez sažimanja, pa se dijelovi čitaju izravno.
function unzip(b) {
  const out = {};
  for (let i = 0; b.readUInt32LE(i) === 0x04034b50;) { const size = b.readUInt32LE(i + 18), name = b.readUInt16LE(i + 26), start = i + 30 + name + b.readUInt16LE(i + 28); out[b.toString('utf8', i + 30, i + 30 + name)] = b.subarray(start, start + size); i = start + size; }
  return out;
}
const CASES = [
  { kind: 'Električna shema', mode: 'circuit', studio: 'Elektrotehnika', answer: krugovi.mjesovito, results: /V1: 12 V, 51,72 mA/, title: 'Izmišljeni krug',
    broken: krugovi.serija.replace(/"do": "0"(?![\s\S]*"do": "0")/, '"do": "D"'), why: /samo jedan priključak/ },
  { kind: 'Shema nosača', mode: 'beams', studio: 'Statika nosača', answer: nosaci.prosta, results: /Reakcija u A: okomito 38 kN/, title: 'Izmišljeni nosač',
    broken: nosaci.prosta.replace('"nepomicni"', '"pomicni"'), why: /labilna/ },
];
const SIZES = [[320, 640], [390, 844], [740, 330], [1280, 800]].filter(([w, h]) => !process.env.VELICINA || process.env.VELICINA === `${w}x${h}`);
for (const [width, height] of SIZES) {
  const touch = width < 800, at = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), net = [];
  page.on('pageerror', (e) => { throw e; });
  page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) net.push(r.url()); });
  // Ne kroz addInitScript: na file:// Chromium tada pri ponovnom učitavanju katkad izgubi cijeli localStorage.
  await page.goto(file); await page.evaluate(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}')); await page.reload(); await ready(page);
  const press = async (b) => { if (touch) await b.tap(); else { await b.focus(); await page.keyboard.press('Enter'); } };
  for (const [step, c] of CASES.entries()) {
    const what = `${at} ${c.mode}`;
    await page.evaluate(() => { close(); aiCrtez(); });
    await page.locator('.aiView').waitFor({ state: 'attached' });
    await press(page.getByRole('button', { name: c.kind, exact: true }));
    await page.getByLabel('Što crtež treba prikazati').fill('Izmišljeni zadatak za ' + c.mode);
    assert.match(await page.getByLabel('Upit koji je složio Studio').inputValue(), /Izmišljeni zadatak/);
    // Bez naziva alata stoji poruka uz polje, a zalijepljeni odgovor i vrsta prežive ponovno učitavanje.
    if (!step) {
      await page.getByLabel('Naziv alata koji si koristio').fill(''); await page.getByLabel('Odgovor AI alata').fill(c.answer);
      await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
      assert.match(await page.locator('#aiBezNaziva').innerText(), /Upiši naziv alata/, what);
      await page.reload(); await ready(page); await page.evaluate(() => { close(); aiCrtez(); });
      assert.equal(await page.getByLabel('Odgovor AI alata').inputValue(), c.answer, what + ' odgovor je sačuvan');
      assert.equal(await page.getByRole('button', { name: c.kind, exact: true }).getAttribute('aria-pressed'), 'true');
    }
    await page.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat');

    // Sklop koji studio ne može izračunati: poruka i ispravak, bez umetanja.
    await page.getByLabel('Odgovor AI alata').fill(c.broken); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
    await page.locator('.aiView .aiError').waitFor({ timeout: 20000 });
    assert.match(await page.locator('.aiView').innerText(), c.why, what);
    assert.match(await page.getByLabel('Ispravak koji možeš poslati istom alatu').inputValue(), c.why);
    assert.equal(await page.getByRole('button', { name: 'Otvori u studiju ' + c.studio }).count(), 0);

    // Granica studija: kaže se što nije podržano i ne nudi se ispravak. Kosi štap bez smjera opterećenja traži polje.
    const refused = async (raw, want, name) => {
      await page.getByLabel('Odgovor AI alata').fill(raw); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
      await page.locator('.aiView .aiError').waitFor({ timeout: 20000 });
      assert.match(await page.locator('.aiView').innerText(), want, what);
      await settle(page); await fits(page, what + ' ' + name); await page.locator('.aiView').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-${name}-${at}.png`) });
    };
    const fix = page.getByLabel('Ispravak koji možeš poslati istom alatu');
    if (c.mode === 'circuit') {
      await refused(krugovi.serija.replace(/"iznos": *\d+/, '"iznos": 230'), /Studio ovo ne podržava[\s\S]*od 0\.1 do 48[\s\S]*alat je krivo pročitao vrijednost\. Shemu možeš nacrtati ručno na platnu/, 'granica');
      assert.equal(await fix.count(), 0); assert.equal(await page.getByRole('button', { name: 'Kopiraj ispravak' }).count(), 0);
    } else {
      const slope = (po) => JSON.stringify({ ductura: 'crtez-1', vrsta: 'shema-nosaca', cvorovi: [{ id: 'A', x: 0, y: 0, oslonac: 'nepomicni' }, { id: 'B', x: 4, y: 3, oslonac: 'pomicni' }],
        stapovi: [{ od: 'A', do: 'B' }], opterecenja: [{ vrsta: 'kontinuirano', od: 'A', do: 'B', iznos: 10, ...(po ? { po } : {}) }] });
      await refused(slope(), /kos, a nedostaje polje "po"/, 'bez-polja');
      assert.equal(await fix.count(), 1);
      await page.getByLabel('Odgovor AI alata').fill(slope('tlocrtu')); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
      await page.locator('.aiShot canvas').waitFor({ timeout: 30000 });
      const row = page.locator('.aiView li', { hasText: 'po metru tlocrta' }); await row.scrollIntoViewIfNeeded();
      assert.match(await page.locator('.aiView').innerText(), /Reakcija u A: okomito 20 kN/);
      await settle(page); await fits(page, what + ' polje'); await page.screenshot({ path: join(out, `crtezi-polje-${at}.png`) });
    }

    await page.getByLabel('Odgovor AI alata').fill(c.answer); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
    await page.locator('.aiShot canvas').waitFor({ timeout: 30000 });
    assert.match(await page.locator('.aiView').innerText(), c.results, what);
    assert.equal(await page.locator('.aiView .aiError').count(), 0, what + ' uredna shema');
    await settle(page); await fits(page, what + ' pregled');
    await page.locator('.aiShot').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-pregled-${c.mode}-${at}.png`) });
    if (width === 1280) (await import('node:fs')).writeFileSync(join(out, `crtezi-${c.mode}.png`), Buffer.from((await page.evaluate(() => document.querySelector('.aiShot canvas').toDataURL('image/png'))).split(',')[1], 'base64'));

    // Kad studio ne primi shemu, opis i odgovor ostaju.
    if (!step) {
      await page.evaluate(() => { globalThis.validWas = Papers.valid; Papers.valid = () => false; });
      await press(page.getByRole('button', { name: 'Otvori u studiju ' + c.studio }));
      await page.evaluate(() => { Papers.valid = globalThis.validWas; close(); aiCrtez(); });
      assert.equal(await page.getByLabel('Odgovor AI alata').inputValue(), c.answer, what + ' odgovor nije obrisan');
      assert.match(await page.getByLabel('Što crtež treba prikazati').inputValue(), /Izmišljeni zadatak/);
      await page.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat'); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
      await page.locator('.aiShot canvas').waitFor({ timeout: 30000 });
    }

    // Otvara se u postojećem studiju; oznaka i upit vide se uz crtež.
    await press(page.getByRole('button', { name: 'Otvori u studiju ' + c.studio }));
    const tag = page.locator('.proAiKey'); await tag.waitFor({ timeout: 10000 });
    await press(tag); assert.match(await page.locator('.proAi').innerText(), /Alat: Izmišljeni alat/);
    await page.locator('.proAi summary').click(); assert.match(await page.locator('.proAi pre').innerText(), /Izmišljeni zadatak/);
    await settle(page); await fits(page, what + ' studio'); await page.screenshot({ path: join(out, `crtezi-studio-${c.mode}-${at}.png`) }); await press(tag);

    // Izmjena, poništavanje i ponavljanje zadržavaju oznaku; upit je zapisan jednom.
    if (c.mode === 'circuit') { const edited = page.locator('.proForm10 input[type=number]:visible').first(); await edited.scrollIntoViewIfNeeded(); await edited.fill('7'); await edited.press('Tab'); }
    else await press(page.locator('.proTools10').getByRole('button', { name: 'M', exact: true }));
    const frames = () => page.evaluate((m) => doc.strokes.filter((s) => s.media?.mode === m).map((s) => ({ op: s.media.op, ai: s.media.ai })), c.mode);
    await page.waitForFunction((m) => doc.strokes.filter((s) => s.media?.mode === m).length > 1, c.mode, { timeout: 5000 });
    await press(page.locator('.proTop10').getByRole('button', { name: 'Poništi promjenu' })); await press(page.locator('.proTop10').getByRole('button', { name: 'Ponovi promjenu' }));
    const list = await frames();
    assert.ok(list.some((f) => f.op === 'undo') && list.some((f) => f.op === 'redo'), what);
    assert.ok(list.every((f) => f.ai?.[0].tool === 'Izmišljeni alat')); assert.equal(list.filter((f) => f.ai[0].prompt).length, 1); assert.ok(list[0].ai[0].prompt);

    // Na platno, pa ponovno učitavanje: oznaka i upit ostaju.
    await press(page.locator('.proTop10').getByRole('button', { name: 'Na platno' }));
    await page.waitForFunction((n) => dialog.dataset.page === 'board' && Board.origins(Board.visible(doc.board)).length === n, step + 1, { timeout: 15000 });
    assert.match(await page.evaluate(() => Board.withPrompt(doc.board, Board.visible(doc.board)).at(-1).prompt), new RegExp('Izmišljeni zadatak za ' + c.mode));
  }
  await page.evaluate(() => { doc.name = 'Izmišljeni rad'; storeDoc(doc); });
  await page.waitForTimeout(900); await page.reload(); await ready(page);
  const kept = await page.evaluate(() => {
    useDoc([...docs.values()].find((q) => q.name === 'Izmišljeni rad'), 'ink');
    return doc.strokes.filter((s) => s.media?.ai).map((s) => Board.fill(doc, s.media.ai)[0].prompt.length > 100);
  });
  assert.ok(kept.length >= 8 && kept.every(Boolean), at + ' nakon ponovnog učitavanja');

  // Word: tekst rada i slika svake sheme, s oznakom u samoj slici, ispod granice od 2 MB.
  await page.evaluate(() => { doc.body = '<p>Izmišljeni tekst uz sheme.</p>'; doc.edits = [Draft.delta('', doc.body, Date.now(), 'type')]; storeDoc(doc); useDoc(doc, 'ink'); transfer([]); });
  const picks = page.locator('.exportDrawings input[type=checkbox]');
  await picks.first().waitFor(); assert.equal(await picks.count(), CASES.length, at + ' dvije skice za Word');
  for (let i = 0; i < CASES.length; i++) await picks.nth(i).check();
  const [docx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi DOCX' }).click()]);
  assert.match(docx.suggestedFilename(), /\.docx$/);
  const parts = unzip(readFileSync(await docx.path()));
  assert.match(parts['word/document.xml'].toString(), /Izmišljeni tekst uz sheme\./);
  assert.equal(parts['word/document.xml'].toString().split('<w:drawing>').length - 1, CASES.length);
  for (let i = 0; i < CASES.length; i++) {
    const png = parts[`word/media/skica${i + 1}.png`]; assert.ok(png, at + ' slika u Wordu');
    // Slika u datoteci je ona lista: ista kao skica s oznakom, a različita od skice bez nje.
    const same = await page.evaluate(([i, data]) => {
      const n = Papers.ids(doc)[i], list = Papers.strokes(doc, n), url = (rows) => sketchCanvas(rows, 1, 1500).toDataURL('image/png').split(',')[1];
      return [url(list) === data, url(list.map((s) => ({ ...s, media: { ...s.media, ai: undefined } }))) === data, list.at(-1).media.ai[0].tool];
    }, [i, png.toString('base64')]);
    assert.deepEqual(same, [true, false, 'Izmišljeni alat'], at + ' slika ' + (i + 1));
  }
  await page.evaluate(() => close());

  // Šifrirana kopija: izvoz kroz sučelje, uvoz u praznom pregledniku, ista shema, oznaka, upit i studiji koji je otvaraju.
  const snapshot = () => [...Papers.ids(doc).map((n) => Papers.strokes(doc, n)).map((list) => list.map((q) => q.media && { mode: q.media.mode, op: q.media.op, state: q.media.state, ai: q.media.ai })),
    Board.withPrompt(doc.board, Board.visible(doc.board)).map((o) => [o.tool, o.prompt])];
  const before = JSON.stringify(await page.evaluate(snapshot));
  await page.evaluate(() => lockedCopy8(doc));
  const show = page.getByRole('button', { name: 'Prikaži kod' }); await show.waitFor();
  await page.waitForFunction(() => ![...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Izvezi šifriranu kopiju').disabled, null, { timeout: 30000 });
  await show.click(); const code = await page.locator('.secret8').textContent();
  const [copy] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi šifriranu kopiju' }).click()]);
  const path = join(out, `crtezi-${at}.dkopija`); await copy.saveAs(path);
  assert.ok(!readFileSync(path).includes('Izmišljeni'), 'kopija je šifrirana');
  const other = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const next = await other.newPage(); next.on('pageerror', (e) => { throw e; });
  next.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) net.push(r.url()); });
  await next.goto(file); await next.evaluate(() => localStorage.setItem('ductura.studio.ux13', '{"start":true}')); await next.reload(); await ready(next);
  await next.evaluate(() => receive7());
  await next.getByLabel('Šifrirana datoteka').setInputFiles(path); await next.getByLabel('Kod prijenosa').fill(code);
  await next.getByRole('button', { name: 'Otvori na ovom uređaju' }).click();
  const take = next.getByRole('button', { name: 'Uvezi na uređaj' }); await take.waitFor({ timeout: 30000 }); await take.click();
  await next.waitForFunction(() => doc.board?.length && doc.strokes.length, null, { timeout: 20000 });
  assert.equal(JSON.stringify(await next.evaluate(snapshot)), before, at + ' isto nakon uvoza');
  for (const c of CASES) {
    await next.evaluate((m) => { close(); const n = Papers.ids(doc).find((k) => Papers.strokes(doc, k).some((q) => q.media?.mode === m)); paperID = n; return openPro10(m, doc); }, c.mode);
    await next.locator('.proAiKey').waitFor({ timeout: 15000 }); await next.locator('.proAiKey').click();
    assert.match(await next.locator('.proAi').innerText(), /Alat: Izmišljeni alat/);
    await next.locator('.proAi summary').click(); assert.match(await next.locator('.proAi pre').innerText(), new RegExp('Izmišljeni zadatak za ' + c.mode), at + ' upit nakon uvoza');
    await settle(next); await next.screenshot({ path: join(out, `crtezi-uvoz-${c.mode}-${at}.png`) });
  }
  await other.close();

  // Paket: prikaz iz studija nosi oznaku u nazivu i upit u podacima, a student to vidi prije spremanja.
  await page.evaluate(() => izvoz12(doc));
  const row = page.locator('.izRow12', { hasText: 'Studio · list' }).first(); await row.waitFor(); await row.locator('input').check();
  assert.match(await page.locator('.izAi12').innerText(), /Uz crtež ide i upit za AI alat/);
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spremi paket' }).click()]);
  const pack = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return { ok: r.ok, blocks: r.blocks?.map((q) => ({ title: q.title, ai: q.data.ai })) }; }, [...readFileSync(await saved.path())]);
  assert.equal(pack.ok, true); assert.match(pack.blocks[0].title, /navedeno: iz AI alata \(Izmišljeni alat\)/); assert.match(pack.blocks[0].ai[0].prompt, /Izmišljeni zadatak/);
  assert.deepEqual(net, [], 'nema mrežnih poziva');
  console.log(at, 'u redu');
  await ctx.close();
}
await browser.close();
