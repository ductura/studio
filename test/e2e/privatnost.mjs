#!/usr/bin/env node
// P-074, P-084, P-085: stranica Privatnost, O aplikaciji i brisanje svih podataka.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/privatnost.mjs
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const port = process.env.PORT || '5293';
const server = spawn('node', [join(root, 'scripts', 'serve.mjs'), '--dist'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
let failed = false;
try {
  for (const [name, viewport] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1440, height: 900 }]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: name === 'mob' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const base = `http://127.0.0.1:${port}/index.html`;
    await page.goto(base + '?primjer=kuca');
    await page.waitForTimeout(1500);
    // napravi podatke u svim pohranama
    await page.evaluate(`(async()=>{chooseStudy('tech');await new Promise(r=>setTimeout(r,800));localStorage.setItem('req7.test','{}');})()`);
    await page.waitForTimeout(1500);
    const before = await page.evaluate(async () => ({ dbs: (await indexedDB.databases()).length, keys: localStorage.length, caches: (await caches.keys()).length }));
    assert.ok(before.dbs >= 1 && before.keys >= 1, 'nema podataka prije brisanja ' + JSON.stringify(before));
    // stranice
    await page.evaluate('privatnost12()');
    await page.waitForTimeout(300);
    const text = await page.locator('#dialog').innerText();
    for (const w of ['ductura.skice.v1', 'Paket za Ducturu', 'Šifrirana kopija', 'ni telemetrije', 'datoteke aplikacije', 'nakon ručnog uparivanja']) assert.ok(text.includes(w), 'Privatnost ne sadrži: ' + w);
    await page.screenshot({ path: join(out, `privatnost_${name}.png`) });
    await page.getByRole('button', { name: 'O aplikaciji' }).click();
    await page.waitForTimeout(300);
    const about = await page.locator('#dialog').innerText();
    for (const w of ['12.0.0-dev', 'DM Sans', 'Literata', 'Open Font License', 'odluka vlasnika']) assert.ok(about.includes(w), 'O aplikaciji ne sadrži: ' + w);
    await page.screenshot({ path: join(out, `oaplikaciji_${name}.png`) });
    // brisanje traži dvostruku potvrdu
    await page.getByRole('button', { name: 'Privatnost' }).click();
    await page.getByRole('button', { name: 'Obriši sve podatke na ovom uređaju' }).click();
    const go = page.getByRole('button', { name: 'Obriši sve', exact: true });
    assert.equal(await go.isDisabled(), true);
    await page.locator('#dialog input[type=checkbox]').check();
    assert.equal(await go.isDisabled(), true, 'samo kvačica ne smije otključati brisanje');
    await page.getByLabel('Potvrda brisanja').fill('obriši');
    await page.screenshot({ path: join(out, `brisanje_${name}.png`) });
    assert.equal(await go.isDisabled(), false);
    await Promise.all([page.waitForNavigation({ timeout: 15000 }), go.click()]);
    await page.waitForTimeout(2500);
    const after = await page.evaluate(async () => {
      const dbs = await indexedDB.databases();
      let rows = 0;
      for (const d of dbs) {
        if (d.name.endsWith('.recovery.v11')) continue;
        rows += await new Promise((res) => { const r = indexedDB.open(d.name); r.onsuccess = () => { const db = r.result; const n = [...db.objectStoreNames].includes('pages') ? db.transaction('pages').objectStore('pages').count() : null; if (!n) { db.close(); res(0); return; } n.onsuccess = () => { const all = db.transaction('pages').objectStore('pages').getAll(); all.onsuccess = () => { db.close(); res(n.result); }; }; }; r.onerror = () => res(-1); });
      }
      return { rows, req: localStorage.getItem('req7.test'), caches: (await caches.keys()).length };
    });
    console.log(name, 'prije', JSON.stringify(before), 'poslije', JSON.stringify(after));
    assert.equal(after.req, null);
    assert.equal(after.rows, 0, 'u bazi su ostali radovi');
    // predmemoriju service worker iznova napravi nakon ponovnog učitavanja; brisanje provjeravamo izravno
    const w = await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 1500)); const r = await Privatnost12.wipe(); return { r, left: (await caches.keys()).length }; });
    assert.ok(w.r.caches >= 1 && w.left === 0, 'predmemorija nije obrisana ' + JSON.stringify(w));
    await page.screenshot({ path: join(out, `nakon_brisanja_${name}.png`) });
    if (errors.length) { failed = true; console.error(name, errors); } else console.log(name, 'bez pogrešaka');
    await ctx.close();
  }
} finally { await browser.close(); server.kill(); }
process.exit(failed ? 1 : 0);
