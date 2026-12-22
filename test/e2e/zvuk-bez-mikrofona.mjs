#!/usr/bin/env node
// Zvuk uz bilješke (P-089) u pregledniku bez mikrofona: Playwrightov WebKit nema ni MediaRecorder ni ulaz za zvuk, pa se provjerava sve
// ostalo: komadi u bazi, spašavanje nakon pada, slušanje i skok u gotovom MP4-u, izvoz, brisanje i poruka da se ne može snimati.
// Zvuk je sintetički ton. Snimanje u Safariju provjerava se ručno (docs/PROVJERA-UREDAJI.md).
// Pokretanje: npm run build && PREGLEDNIK=webkit node test/e2e/zvuk-bez-mikrofona.mjs (radi i u Chromiumu i Firefoxu)
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { obavijestMotora, out, root, serve, waitStorage } from './podaci-pomocno.mjs';
import { srusi } from './zvuk-pomocno.mjs';
import { launch } from './preglednik.mjs';

mkdirSync(out, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), 'zvuk-bez-')), profile = join(temp, 'profil');
const mp4 = [...readFileSync(join(root, 'test', 'fixtures', 'zvuk', 'ton-3221ms.mp4'))];
const server = await serve(), errors = [];
let ctx, page;
async function open() {
  ctx = await launch(profile, { viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  // Isto stanje u svakom motoru: preglednik bez snimača i mikrofona.
  await ctx.addInitScript(() => { delete window.MediaRecorder; });
  page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  await page.goto(server.url + 'index.html?prikaz=plan');
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11'));
  await waitStorage(page);
}
const ok = (name) => console.log('ok  ', name);
const button = (name) => page.getByRole('button', { name, exact: true });

try {
  await open();
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Predavanje iz statistike'; storeDoc(d); useDoc(d, 'text'); if (dialog.open) close(); });
  await page.locator('#zvuk').click();
  await page.getByText('Ovaj preglednik ne može snimati zvuk.').waitFor();
  assert.equal(await button('Počni snimati').count(), 0);
  await page.evaluate(() => close());
  ok('poruka kad se ne može snimati');

  // Komadi stižu kao pri snimanju; pad dolazi prije kraja snimke, i prije nego je oznaka o zvuku stigla u localStorage. Dva dijela: oba imaju svoj početak po satu.
  await page.evaluate(async (bytes) => {
    const all = new Uint8Array(bytes), step = Math.ceil(all.length / 3), at = 1.76e12;
    await ZvukSpremnik.saveRec({ id: 'r1', note: doc.id, name: doc.name, at, state: 'snima' });
    for (const n of [0, 1]) for (let i = 0; i < 3; i++) {
      const data = all.slice(i * step, (i + 1) * step).buffer, start = at + n * 60000, end = start + Math.round(3221 * (i + 1) / 3);
      await ZvukSpremnik.addChunk({ rec: 'r1', n, start, sure: end, end, bytes: Math.min(all.length, (i + 1) * step), count: i + 1, mime: 'audio/mp4' }, i, data);
    }
    while (pending.size) await new Promise((x) => setTimeout(x, 50));
  }, mp4);
  await page.waitForTimeout(500);
  await srusi(profile); await ctx.close().catch(() => {}); await open();
  await page.locator('#zvukTraka > [aria-hidden]').getByText('Snimanje je bilo prekinuto. Spašeno je 00:06').waitFor();
  const [r] = await page.evaluate(() => ZvukSpremnik.list());
  assert.deepEqual([r.state, r.parts.length, r.bytes], ['prekinuta', 2, mp4.length * 2]);
  assert.deepEqual(await page.evaluate(async () => [...await ZvukSpremnik.bytes('r1', 1)]), mp4, 'spašeni bajtovi su isti');
  await page.locator('#zvukTraka').getByRole('button', { name: 'Otvori' }).click();
  await page.getByText('prekinuta, spašena').waitFor();
  ok('komadi u bazi i spašavanje nakon pada');

  // Slušanje: skok na mjesto u prvom i u drugom dijelu, zatim sviranje od tog mjesta.
  await page.evaluate(() => { const N = window.Audio; window.Audio = function (...a) { return (window.__audio = new N(...a)); }; });
  await button('Slušaj').click();
  const state = () => page.evaluate(() => ({ ...Zvuk13.listening.svirac.state, at: window.__audio.currentTime, paused: window.__audio.paused }));
  await button('Slušaj snimku').click();
  await page.waitForFunction(() => Zvuk13.listening.svirac.state.position > 300);
  await button('Pauziraj snimku').click();
  assert.ok(Math.abs((await state()).total - 6442) < 150, 'trajanje ' + (await state()).total);
  for (const [to, inside] of [[2000, 2], [500, .5], [4721, 1.5]]) {
    await page.evaluate((t) => Zvuk13.listening.svirac.seek(t), to);
    const s = await state();
    assert.ok(Math.abs(s.at - inside) < .15 && Math.abs(s.position - to) < 150 && !s.error, `skok na ${to}: ${JSON.stringify(s)}`);
  }
  await button('Slušaj snimku').click();
  await page.waitForFunction(() => window.__audio.currentTime > 1.9);
  await button('Zatvori slušanje').click();
  ok('slušanje i skok u gotovom MP4-u');

  await page.locator('#zvuk').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), button('Izvezi 1. dio').click()]);
  assert.match(dl.suggestedFilename(), /^Predavanje iz statistike - zvuk \d{4}-\d\d-\d\d \(1\)\.m4a$/);
  const seconds = await page.evaluate(async (a) => (await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(new Uint8Array(a).buffer)).duration, [...readFileSync(await dl.path())]);
  assert.ok(Math.abs(seconds - 3.221) < .1, 'izvezeno trajanje ' + seconds);
  ok('izvoz');

  await button('Obriši zvuk').click(); await button('Obriši').click();
  await page.waitForFunction(async () => !(await ZvukSpremnik.list()).length);
  assert.equal(await page.evaluate(() => docs.has(doc.id) && doc.name), 'Predavanje iz statistike');
  ok('brisanje zvuka ostavlja bilješku');

  // Komadi bez retka snimke (ostatak brisanja u drugoj kartici): novi se ne može upisati, a stari se čiste pri pokretanju.
  const ostalo = await page.evaluate(async () => {
    const part = { rec: 'nema', n: 0, start: 1, sure: 2, end: 2, bytes: 1, count: 1, mime: 'audio/mp4' };
    const gone = await ZvukSpremnik.addChunk(part, 0, new ArrayBuffer(1)).then(() => false, (e) => !!e.gone);
    await ZvukSpremnik.saveRec({ id: 'ostaje', note: 'x', name: '', at: 1, state: 'gotova' }); await ZvukSpremnik.addChunk({ ...part, rec: 'ostaje' }, 0, new ArrayBuffer(1));
    const db = await new Promise((r) => { const q = indexedDB.open(ZvukSpremnik.NAME); q.onsuccess = () => r(q.result); });
    const tx = db.transaction(['dijelovi', 'komadi'], 'readwrite'); tx.objectStore('dijelovi').put(part); tx.objectStore('komadi').put({ rec: 'nema', part: 0, n: 0, data: new ArrayBuffer(1) });
    await new Promise((r) => { tx.oncomplete = r; });
    await ZvukSpremnik.recover();
    const keys = await Promise.all(['dijelovi', 'komadi'].map((s) => new Promise((r) => { const q = db.transaction(s).objectStore(s).getAllKeys(); q.onsuccess = () => r(q.result.map((k) => k[0])); })));
    db.close(); return [gone, ...keys];
  });
  assert.deepEqual(ostalo, [true, ['ostaje'], ['ostaje']]);
  ok('ostaci bez snimke se čiste');

  // Dok jedna kartica spašava, druga ne smije početi snimati: njezinu bi novu snimku spašavanje proglasilo prekinutom.
  const brava = await page.evaluate(async () => {
    const held = async () => (await navigator.locks.query()).held.filter((l) => /zvuk/i.test(l.name)).length, real = ZvukSpremnik.recover, during = [];
    ZvukSpremnik.recover = async () => { during.push(await held()); const r = await real(); during.push(await held()); return r; };
    const before = await held(); await Zvuk13.recover(); ZvukSpremnik.recover = real;
    await new Promise((r) => setTimeout(r, 50));
    return [before, ...during, await held()];
  });
  assert.deepEqual(brava, [0, 1, 1, 0]);
  ok('spašavanje drži bravu snimanja');
  assert.deepEqual(errors, []);
} catch (e) {
  await page?.screenshot({ path: join(out, 'zvuk-bez-pad.png') }).catch(() => {});
  console.error(errors); throw e;
} finally { await ctx?.close().catch(() => {}); server.stop(); rmSync(temp, { recursive: true, force: true }); }
console.log('zvuk bez mikrofona: sve prošlo');
