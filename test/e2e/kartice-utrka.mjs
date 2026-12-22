#!/usr/bin/env node
// Brza izmjena radova u istoj kartici: rad koji nije otvoren drugdje ne smije ostati samo za čitanje, a izmjena se mora spremiti.
// Pokretanje: npm run build && PREGLEDNIK=firefox node test/e2e/kartice-utrka.mjs
import assert from 'node:assert/strict';
import { launch, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch(); let failed = 0;
for (const [naziv, mirno] of [['dok se prvi zahtjev još čeka', false], ['nakon što je rad već zauzet', true]]) {
  const ctx = await browser.newContext(), page = await ctx.newPage(), url = server.url + 'index.html?prikaz=plan';
  try {
    await page.goto(url); await waitStorage(page);
    await page.evaluate(() => { for (const n of ['A', 'B']) { const d = newDoc(false); d.name = 'Rad ' + n; storeDoc(d); window[n + '13'] = d; } });
    await page.waitForFunction(() => !pending.size);
    if (mirno) { await page.evaluate(() => useDoc(window.A13)); await page.waitForFunction(() => Kartice13.held.has(window.A13.id)); await page.evaluate(() => { useDoc(window.B13); useDoc(window.A13); }); }
    else await page.evaluate(() => { useDoc(window.A13); useDoc(window.B13); useDoc(window.A13); });
    await page.waitForTimeout(600);
    const stanje = await page.evaluate(async () => ({ citanje: Kartice13.readOnly(doc), traka: !document.getElementById('kartica13').hidden, zauzeto: Kartice13.held.has(doc.id), brave: (await navigator.locks.query()).held.map((x) => x.name === 'ductura-studio:' + doc.id) }));
    assert.deepEqual(stanje, { citanje: false, traka: false, zauzeto: true, brave: [true] });
    await page.evaluate(() => { doc.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: 1.7e12, input: 'pen', p: [[1, 1, 0, 1], [9, 9, 8, 1]] }); storeDoc(doc); });
    await page.waitForFunction(() => !pending.size && !memory.size); await page.reload(); await waitStorage(page);
    assert.equal(await page.evaluate(() => [...docs.values()].find((d) => d.name === 'Rad A').strokes.length), 1, 'izmjena je spremljena');
    // Zaštita ostaje: druga kartica isti rad smije samo čitati dok ga prva drži.
    await page.evaluate(() => useDoc([...docs.values()].find((d) => d.name === 'Rad A'))); await page.waitForFunction(() => Kartice13.held.has(doc.id));
    const druga = await ctx.newPage(); await druga.goto(url); await waitStorage(druga);
    await druga.evaluate(() => useDoc([...docs.values()].find((d) => d.name === 'Rad A'))); await druga.waitForFunction(() => Kartice13.readOnly(doc), null, { timeout: 5000 });
    console.log('ok  ', PREGLEDNIK, naziv);
  } catch (e) { failed++; console.error('FAIL', PREGLEDNIK, naziv + ':', e.message); }
  await ctx.close();
}
// Druga kartica preuzme bravu baš dok je ova otpušta: preglednik tada zahtjev odbije s AbortError, iako rad ovdje više nije otvoren.
// Trenutak je zadan omotom oko zahtjeva. Rad ne smije ostati označen kao tuđi, ni kad je oznaka već zaostala.
{
  const ctx = await browser.newContext(), page = await ctx.newPage(), naziv = 'preuzimanje u trenutku otpuštanja';
  try {
    await page.goto(server.url + 'index.html?prikaz=plan'); await waitStorage(page);
    await page.evaluate(() => {
      const pravi = navigator.locks.request.bind(navigator.locks); window.kasni13 = true;
      navigator.locks.request = (...a) => { const odbij = window.kasni13; return pravi(...a).then((v) => { if (odbij) throw new DOMException('preuzeto', 'AbortError'); return v; }); };
      for (const n of ['A', 'B']) { const d = newDoc(false); d.name = 'Rad ' + n; storeDoc(d); window[n + '13'] = d; }
    });
    await page.waitForFunction(() => !pending.size);
    await page.evaluate(() => useDoc(window.A13)); await page.waitForFunction(() => Kartice13.held.has(window.A13.id));
    await page.evaluate(() => { window.kasni13 = false; useDoc(window.B13); }); await page.waitForFunction(() => Kartice13.held.has(window.B13.id)); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => [...Kartice13.lost]), [], 'zatvoren rad nije izgubljen');
    await page.evaluate(() => { Kartice13.lost.add(window.A13.id); useDoc(window.A13); }); await page.waitForFunction(() => Kartice13.held.has(window.A13.id)); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => [Kartice13.readOnly(doc), document.getElementById('kartica13').hidden]), [false, true], 'zauzet rad se može uređivati');
    console.log('ok  ', PREGLEDNIK, naziv);
  } catch (e) { failed++; console.error('FAIL', PREGLEDNIK, naziv + ':', e.message); }
  await ctx.close();
}
await browser.close(); server.stop();
if (failed) process.exit(1);
console.log('kartice-utrka: svi slučajevi prošli');
