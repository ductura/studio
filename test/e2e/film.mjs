#!/usr/bin/env node
// Izvoz animatika u WebM (P-066): sekvenca od tri kadra daje WebM jednakog trajanja.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/film.mjs
import { mkdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, acceptDownloads: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
await page.waitForTimeout(1200);
await page.evaluate("startPro10('cinema')");
await page.waitForTimeout(800);
const total = await page.evaluate("Pro10.get('cinema').initial().shots.reduce((t,q)=>t+q.sec,0)");
const button = page.getByRole('button', { name: 'Izvezi WebM' });
assert.ok(await button.count(), 'nema gumba za izvoz');
const t0 = Date.now();
const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), button.click()]);
const file = join(out, 'film.webm');
await download.saveAs(file);
const took = (Date.now() - t0) / 1000;
const size = statSync(file).size;
console.log('WebM', size, 'B, trajanje izvoza', took.toFixed(1), 's, film', total, 's');
assert.ok(size > 5000, 'premala datoteka');
assert.ok(took >= total && took < total + 6, 'trajanje izvoza ne odgovara filmu');
try {
  // MediaRecorder ne upisuje trajanje u zaglavlje, pa se čita zadnja vremenska oznaka slike.
  const times = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file]).toString().trim().split('\n').map(parseFloat).filter(Number.isFinite);
  const d = Math.max(...times);
  console.log('ffprobe trajanje', d);
  assert.ok(Math.abs(d - total) < 1.5);
} catch (e) { if (e.code !== 'ENOENT') throw e; console.log('ffprobe nije dostupan'); }
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
