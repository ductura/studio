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

    await page.getByLabel('Odgovor AI alata').fill(c.answer); await press(page.getByRole('button', { name: 'Provjeri i prikaži' }));
    await page.locator('.aiShot canvas').waitFor({ timeout: 30000 });
    assert.match(await page.locator('.aiView').innerText(), c.results, what);
    assert.equal(await page.locator('.aiView .aiError').count(), 0, what + ' uredna shema');
    await settle(page); await fits(page, what + ' pregled');
    await page.locator('.aiShot').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `crtezi-pregled-${c.mode}-${at}.png`) });
    if (width === 1280) (await import('node:fs')).writeFileSync(join(out, `crtezi-${c.mode}.png`), Buffer.from((await page.evaluate(() => document.querySelector('.aiShot canvas').toDataURL('image/png'))).split(',')[1], 'base64'));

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
