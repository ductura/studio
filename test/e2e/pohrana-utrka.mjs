#!/usr/bin/env node
// Potez dodan dok se prethodno spremanje još upisuje: nakon ponovnog otvaranja rad mora biti isti, a ne u karanteni.
// Trenutak je zadan (izmjena odmah nakon zapisa glave, prije kraja transakcije), pa ishod ne ovisi o brzini uređaja.
// Pokretanje: npm run build && PREGLEDNIK=firefox node test/e2e/pohrana-utrka.mjs
import assert from 'node:assert/strict';
import { launch, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';

const server = await serve(), browser = await launch(); let failed = 0;
const potez = (n) => ({ sheet: 1, tool: 'pen', c: 0, w: 3, at: 1.7e12 + n, input: 'pen', p: [[n, 1, 0, 1], [n + 9, 9, 8, 1]] });
// start: potezi prije; radnja: što korisnik učini, usred: što učini dok se ta radnja sprema.
const SLUCAJEVI = [
  ['ponovi odmah nakon poništi', [1, 2], (d) => d.getElementById('undo').click(), (d) => d.getElementById('redo').click(), [1, 2]],
  ['prvi potez dok se sprema novi rad', [], () => storeDoc(doc), (d, p) => { doc.strokes.push(p(1)); storeDoc(doc); }, [1]],
  ['poništi pa novi potez dok se sprema dodani', [1], (d, p) => { doc.strokes.push(p(2)); storeDoc(doc); }, (d, p) => { doc.strokes.pop(); doc.strokes.push(p(3)); storeDoc(doc); }, [1, 3]],
];
for (const [naziv, start, radnja, usred, ocekivano] of SLUCAJEVI) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  try {
    await page.goto(server.url + 'index.html?prikaz=plan'); await waitStorage(page);
    await page.evaluate((s) => { const d = newDoc(false); d.name = 'Probni rad'; d.strokes.push(...s); useDoc(d, 'ink'); if (dialog.open) close(); if (s.length) storeDoc(d); }, start.map(potez));
    const mirno = () => page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 10000 });
    await mirno();
    await page.evaluate(`(() => {
      const p = ${potez}, put = IDBObjectStore.prototype.put, usred = ${usred}; let jednom = true;
      IDBObjectStore.prototype.put = function (...a) { const r = put.apply(this, a); if (this.name === 'pages' && jednom) { jednom = false; r.addEventListener('success', () => { window.usred13 = true; usred(document, p); }); } return r; };
      (${radnja})(document, p);
    })()`);
    await page.waitForFunction(() => window.usred13); await mirno();
    const ids = () => page.evaluate(() => { const d = [...docs.values()].find((x) => x.name === 'Probni rad'); return { potezi: d ? d.strokes.map((s) => s.p[0][0]) : 'rada nema', karantena: storage11.failed }; });
    assert.deepEqual((await ids()).potezi, ocekivano, 'u memoriji');
    await page.reload(); await waitStorage(page);
    assert.deepEqual(await ids(), { potezi: ocekivano, karantena: 0 }, 'nakon ponovnog otvaranja');
    console.log('ok  ', PREGLEDNIK, naziv);
  } catch (e) { failed++; console.error('FAIL', PREGLEDNIK, naziv + ':', e.message); }
  await ctx.close();
}
await browser.close(); server.stop();
if (failed) process.exit(1);
console.log('pohrana-utrka: svi slučajevi prošli');
