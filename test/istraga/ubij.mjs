// Temporary: kills the page's process while a student is typing or running code and checks what survives a reload.
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as pw from 'playwright';

const root = resolve(import.meta.dirname, '..', '..'), ime = process.env.PREGLEDNIK || 'chromium', rounds = Number(process.env.ROUNDS || 3);
const port = await new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => r(p)); }); });
const server = spawn('node', [join(root, 'scripts', 'serve.mjs'), '--dist'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const url = `http://127.0.0.1:${port}/index.html`;
// Chromium gets --no-sandbox and the installed Chrome, as elsewhere in the tests.
const options = ime === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {};
const webPids = () => execSync('ps -eo pid=,comm=', { encoding: 'utf8' }).split('\n').map((l) => l.trim().split(/\s+/)).filter((p) => /WebProces/.test(p[1] || '')).map((p) => Number(p[0]));
const open = async (page) => { await page.goto(url); await page.waitForFunction(() => typeof Ux13 !== 'undefined' && storage11.status !== 'loading' && !document.body.classList.contains('boot11'), null, { timeout: 30000 }); };
const kill = async (ctx, page) => {
  const gone = new Promise((r) => page.once('crash', r));
  if (ime === 'chromium') (await ctx.newCDPSession(page)).send('Page.crash').catch(() => {});
  else for (const pid of webPids()) { try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ } }
  await Promise.race([gone, new Promise((r) => setTimeout(r, 5000))]);
};
const results = [];
// after: what happens between the last key and the kill.
const scenarios = [
  ['typed, killed at once', false, 0], ['typed, killed after 100 ms', false, 100], ['typed, killed after 400 ms', false, 400], ['typed, killed after 3 s', false, 3000],
  ['Run, killed at once', true, 0], ['Run, killed after 50 ms', true, 50], ['Run, killed after 300 ms', true, 300], ['Run, killed after 3 s (mid-run)', true, 3000],
];
for (let round = 1; round <= rounds; round++) {
  for (const [name, run, wait] of scenarios) {
    const dir = mkdtempSync(join(tmpdir(), 'ubij-'));
    const ctx = await pw[ime].launchPersistentContext(dir, { ...options, viewport: { width: 390, height: 844 }, hasTouch: true });
    let page = ctx.pages()[0] || await ctx.newPage();
    await open(page);
    await page.evaluate(() => chooseStudy('code'));
    const kod = page.getByLabel('Izvorni kod'); await kod.waitFor();
    const gumb = page.locator('.proForm10').getByRole('button', { name: 'Preuzmi dodatak Python (13,4 MB)', exact: true });
    await gumb.click(); await page.locator('.proForm10').getByRole('button', { name: /^Preuzmi dodatak s paketima/ }).waitFor({ timeout: 60000 });
    const run1 = page.locator('.proForm10').getByRole('button', { name: 'Pokreni', exact: true });
    // A finished run first, so that there is older output to lose or keep.
    await kod.fill('print("stari ispis")\n'); await run1.click();
    await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent), null, { timeout: 120000 });
    await page.waitForTimeout(800);
    // The student's edit: real key events.
    await kod.fill(''); await page.waitForTimeout(800); await kod.click();
    const marker = `# oznaka ${round}-${wait}-${run ? 'r' : 't'}`, text = `print("novi")\nwhile True:\n    pass\n${marker}`;
    await page.keyboard.insertText(text.slice(0, -1)); await page.keyboard.type(text.slice(-1));
    if (run) await run1.click();
    if (wait) await page.waitForTimeout(wait);
    await kill(ctx, page);
    await page.close().catch(() => {});
    page = await ctx.newPage(); await open(page);
    const got = await page.evaluate(() => {
      const all = [...docs.values()].flatMap((d) => { const s = d.strokes.filter((x) => x.media?.mode === 'code').at(-1)?.media.state; return s ? [{ body: s.files[s.i].body, out: s.out ? s.out.p.map((x) => x[1]).join(' ') : null }] : []; });
      return { all, status: storage11.status, failed: storage11.failed || 0 };
    });
    const last = got.all.at(-1), code = !last ? 'NO WORK' : last.body === text ? 'kept' : last.body === text.slice(0, -1) ? 'last key lost' : last.body.includes('stari ispis') ? 'EDIT LOST (old code)' : `OTHER ${JSON.stringify(last.body.slice(-60))}`;
    results.push([name, code, last?.out ?? 'no output', got.status, got.failed]);
    console.log(`${ime} round ${round} | ${name} | code: ${code} | saved output: ${last?.out ?? 'none'} | storage ${got.status} failed ${got.failed}`);
    await ctx.close(); rmSync(dir, { recursive: true, force: true });
  }
}
server.kill();
const t = new Map(); for (const [n, c, o] of results) { const k = `${n} | code ${c} | output ${o}`; t.set(k, (t.get(k) || 0) + 1); }
console.log('SUMMARY ' + ime); for (const [k, n] of t) console.log(`SUMMARY ${n}x ${k}`);
