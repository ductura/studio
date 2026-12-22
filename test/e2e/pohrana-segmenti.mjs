#!/usr/bin/env node
// Sažimanje segmenata nakon ponovnog otvaranja: rad se ne smije izgubiti iz popisa, a rad koji je ranija inačica
// već oštetila mora se vratiti cijeli. Pokretanje: npm run build && PREGLEDNIK=firefox node test/e2e/pohrana-segmenti.mjs
import assert from 'node:assert/strict';
import { launch, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch(); let failed = 0;
const mirno = (page) => page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 10000 });
// Zatvaranje dijaloga vraća povijest; ponovno učitavanje usred toga preglednik prekine.
const ponovno = async (page) => { await page.waitForFunction(() => Ux13.povijest().pending === 0 && (dialog.open || Ux13.povijest().real === 0)); await page.reload(); await waitStorage(page); };
const otvori = (page, naziv) => page.evaluate((n) => { useDoc([...docs.values()].find((d) => d.name === n), 'ink'); setInstrument('free'); if (dialog.open) close(); }, naziv);
// Stanje rada u memoriji i u bazi; karantena se čisti u zasebnoj transakciji nakon otvaranja.
const stanje = (page, naziv) => page.evaluate(async (n) => {
  const radovi = [...docs.values()].filter((d) => d.name === n), t = db.transaction(['strokes13', 'quarantine13']);
  const s = t.objectStore('strokes13').getAll(), k = t.objectStore('quarantine13').getAll();
  await new Promise((r) => { t.oncomplete = r; });
  return { radova: radovi.length, potezi: JSON.stringify(radovi[0]?.strokes), broj: radovi[0]?.strokes.length, failed: storage11.failed, karantena: k.result.map((x) => x.name), segmenti: s.result.filter((g) => g.id === radovi[0]?.id).map((g) => [g.start, g.count]) };
}, naziv);
const uredno = (s) => { let kraj = 0; for (const [a, n] of s.segmenti) { assert.equal(a, kraj, 'segmenti ' + JSON.stringify(s.segmenti)); kraj += n; } assert.equal(kraj, s.broj); };

async function slucaj(naziv, fn) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  try { await page.goto(server.url + 'index.html?prikaz=plan'); await waitStorage(page); await fn(page); console.log('ok  ', PREGLEDNIK, naziv); }
  catch (e) { failed++; console.error('FAIL', PREGLEDNIK, naziv + ':', e.message); }
  await ctx.close();
}

await slucaj('stvarni potezi: 33, ponovno otvaranje, 31, ponovno otvaranje, 5, ponovno otvaranje', async (page) => {
  // Rad se prvi put sprema tek s prvim potezom: tako nastaje mali prvi segment, uvjet za staru grešku.
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Skica'; useDoc(d, 'ink'); setInstrument('free'); if (dialog.open) close(); });
  let ukupno = 0;
  for (const niz of [33, 31, 5]) {
    if (ukupno) await otvori(page, 'Skica');
    await page.waitForTimeout(400);
    const box = await page.locator('#surface').boundingBox();
    for (let i = 0; i < niz; i++, ukupno++) {
      const x = box.x + box.width * .3 + (ukupno % 10) * 20, y = box.y + box.height * .3 + Math.floor(ukupno / 10) * 20;
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 6, y + 5, { steps: 2 }); await page.mouse.move(x + 12, y + 9); await page.mouse.up();
      await mirno(page);
    }
    const prije = await stanje(page, 'Skica'); assert.equal(prije.broj, ukupno, 'nacrtani potezi');
    await ponovno(page);
    const s = await stanje(page, 'Skica');
    assert.deepEqual([s.radova, s.failed, s.karantena], [1, 0, []], `nakon ${ukupno} poteza`);
    assert.equal(s.potezi, prije.potezi); uredno(s);
  }
});

await slucaj('baza koju je oštetila ranija inačica vraća cijeli rad, a stvarno oštećen zapis ostaje u karanteni', async (page) => {
  const { id, potezi } = await page.evaluate(async () => {
    const potez = (n) => ({ sheet: 1, tool: 'pen', c: 0, w: 3, at: 1.7e12 + n, input: 'pen', p: [[n, 1, 0, 1], [n + 9, 9, 8, 1]] }), svi = Array.from({ length: 64 }, (_, i) => potez(i));
    const spremi = async (d) => { storeDoc(d); while (pending.size) await new Promise((r) => setTimeout(r, 10)); };
    const cekaj = (t) => new Promise((r, no) => { t.oncomplete = r; t.onabort = no; });
    const d = newDoc(false); d.name = 'Oštećen';
    d.strokes.push(svi[0]); await spremi(d); d.strokes.push(...svi.slice(1, 33)); await spremi(d);
    let t = db.transaction('strokes13'); const q = t.objectStore('strokes13').get([d.id, 1]); await cekaj(t);
    d.strokes.length = 0; await spremi(d); d.strokes.push(...svi); await spremi(d);
    const lom = newDoc(false); lom.name = 'Nepovratno'; lom.strokes.push(...svi.slice(0, 5)); await spremi(lom);
    // Točno kako je ostavljala ranija inačica: sažeti segment 0..64 i zaostali 1..33, a zapis je već bio i u karanteni.
    t = db.transaction(['pages', 'strokes13', 'quarantine13'], 'readwrite');
    t.objectStore('strokes13').put(q.result); t.objectStore('strokes13').delete([lom.id, 0]);
    const glava = t.objectStore('pages').get(d.id), segs = t.objectStore('strokes13').getAll(Pohrana13.range(d.id));
    segs.onsuccess = () => t.objectStore('quarantine13').put({ id: d.id, at: 1.7e12, reason: 'Oštećen lokalni zapis Studija.', name: d.name, raw: glava.result, segs: segs.result });
    await cekaj(t);
    if (JSON.stringify(segs.result.map((g) => [g.start, g.count])) !== '[[0,64],[1,32]]') throw Error('priprema: ' + JSON.stringify(segs.result.map((g) => [g.start, g.count])));
    return { id: d.id, potezi: JSON.stringify(svi) };
  });
  for (let i = 0; i < 2; i++) { // bez spremanja se rad mora vratiti pri svakom otvaranju
    await ponovno(page);
    await page.waitForFunction(() => new Promise((r) => { const q = db.transaction('quarantine13').objectStore('quarantine13').getAll(); q.onsuccess = () => r(q.result.length === 1); }));
    const s = await stanje(page, 'Oštećen');
    assert.deepEqual([s.radova, s.failed, s.karantena], [1, 1, ['Nepovratno']]);
    assert.equal(s.potezi, potezi);
  }
  // Popis nečitljivih: izvoz stvarno oštećenog radi, a vraćeni rad se odavde ne može obrisati ni ako je zapis zaostao.
  const popis = await page.evaluate(async (vracen) => {
    const t = db.transaction('quarantine13', 'readwrite'); t.objectStore('quarantine13').put({ id: vracen, at: 1, reason: 'x', name: 'Oštećen', raw: {}, segs: [] });
    await new Promise((r) => { t.oncomplete = r; });
    await Bilj13.quarantine();
    return [...document.querySelectorAll('#contents .name8')].map((n) => n.textContent);
  }, id);
  assert.deepEqual(popis, ['Nepovratno']);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi sirovi zapis' }).click()]);
  assert.match(dl.suggestedFilename(), /^sirovi-zapis-/);
  // Prvo spremanje čisti ostatak.
  await otvori(page, 'Oštećen');
  await page.evaluate(() => { doc.strokes.push({ ...doc.strokes[0], at: 1.7e12 + 99 }); storeDoc(doc); }); await mirno(page);
  const prije = await stanje(page, 'Oštećen'); assert.equal(prije.broj, 65); uredno(prije);
  await ponovno(page);
  const s = await stanje(page, 'Oštećen'); assert.equal(s.potezi, prije.potezi); assert.equal(s.radova, 1);
});

await browser.close(); server.stop();
if (failed) process.exit(1);
console.log('pohrana-segmenti: svi slučajevi prošli');
