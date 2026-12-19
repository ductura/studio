// Zajednička pomoć za e2e testove podataka: poslužitelj, preglednik, sintetički rad.
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const out = join(root, 'test', 'e2e', 'out');
export const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
export const baseline = pathToFileURL(join(root, 'baseline', 'Ductura-Studio-v11.html')).href;
export async function launch() {
  const { chromium } = await import('playwright');
  return chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
}
export async function serve(port) {
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
  const base = join(root, 'dist', 'app');
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = join(base, path === '/' ? 'index.html' : path);
    try { const body = await readFile(f); res.writeHead(200, { 'content-type': types[f.slice(f.lastIndexOf('.'))] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body); }
    catch { res.writeHead(404).end('nema'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, stop: () => server.close() };
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Izvršava se u stranici: sintetički rad s n poteza po 47 točaka (kao rad s 4.668 poteza i 218.301 točkom).
export const synth = `(n, name) => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r2 = (x) => Math.round(x * 100) / 100;
  const d = newDoc(false); d.name = name || 'Sintetički rad';
  for (let i = 0; i < n; i++) {
    const p = []; let vx = 0, vy = 0, x = rnd() * 600 - 300, y = rnd() * 360 - 180, t = 0;
    for (let j = 0; j < 47; j++) { vx = vx * .9 + rnd() * .8 - .4; vy = vy * .9 + rnd() * .8 - .4; x += vx; y += vy; t += Math.round(rnd() * 16); p.push([r2(x), r2(y), t, r2(.4 + rnd())]); }
    d.strokes.push({ sheet: 1, tool: 'pen', c: i % 3, w: 3.3, at: 1.7e12 + i * 900, input: 'pen', p });
  }
  return d;
}`;
export async function waitStorage(page) {
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok', null, { timeout: 15000 });
  await page.waitForTimeout(300);
}
export const hashOf = `async (d) => digest(JSON.stringify(Papers.pack(d)))`;
