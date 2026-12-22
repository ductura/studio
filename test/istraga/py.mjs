// Temporary investigation driver: repeats the input() scenario of test/e2e/python.mjs (or the whole file) and reports
// crashes and the memory of the web process.
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';

const variant = process.env.VARIANT || 'input', minutes = Number(process.env.MINUTES || 15), maxRuns = Number(process.env.MAXRUNS || 1000);
let s = readFileSync('test/e2e/python.mjs', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a); s = s.replace(a, () => b); };
rep("page.on('crash', () => console.error(`PAD stranice (${ime}) kod: ${korak}`));",
  "page.on('crash', () => console.error(`PAD stranice (${ime}) kod: ${korak} | ${korak2}`));");
rep("let browser, korak = 'pokretanje'", "let korak2 = '-'; const biljeg = (x) => { korak2 = x; console.error(`@@ ${Date.now()} ${x}`); };\nlet browser, korak = 'pokretanje'");
if (variant === 'input') {
  rep("['desk', { width: 1280, height: 800 }]]", "]");
  rep("    await gumb('Preuzmi dodatak Python (13,4 MB)').click();\n", "    biljeg('download'); await gumb('Preuzmi dodatak Python (13,4 MB)').click();\n");
  rep("    await gumb('Pokreni').click();\n    for (const v", "    biljeg('run'); await gumb('Pokreni').click();\n    for (const v");
  rep("      await kraj(/^Program čeka unos/); await page.locator", "      biljeg('wait for input ' + v); await kraj(/^Program čeka unos/); biljeg('answer ' + v); await page.locator");
  rep("    await kraj(); assert.match(await ispis.innerText(), /Broj ocjena: 3\\nProsjek: 4\\.00/);\n",
    "    biljeg('last run'); await kraj(); assert.match(await ispis.innerText(), /Broj ocjena: 3\\nProsjek: 4\\.00/);\n    console.log('ok python', oznaka); await ctx.close(); await zatvori(); continue;\n");
}
writeFileSync('test/e2e/_py.mjs', s);

const sample = () => execSync('ps -eo pid=,rss=,vsz=,comm=', { encoding: 'utf8' }).split('\n').map((l) => l.trim().split(/\s+/))
  .filter((p) => /WebProces/.test(p[3] || '')).map(([pid, rss, vsz]) => ({ pid, mb: Math.round(rss / 1024), gb: Math.round(vsz / 1048576) }));
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { return String(e.stdout || '') + String(e.stderr || e.message); } };
const find = (n) => sh(`find "$HOME/.cache/ms-playwright" -name '${n}' -type f | head -1`).trim();
const dmesg = () => sh('sudo dmesg 2>/dev/null | grep -E "traps:|segfault|oom|Out of memory|Killed process"').split('\n').filter(Boolean);

console.log('ENV', Object.entries(process.env).filter(([k]) => /^(WEBKIT_|JSC_)/.test(k)).map((x) => x.join('=')).join(' ') || '(none)');
if (process.env.STRINGS) console.log('OPTIONS', sh(`ls "$HOME"/.cache/ms-playwright/webkit-*/*/lib | grep -i -E "javascript|webkit" | tr '\\n' ' '; grep -rhaoE 'use(BBQJIT|OMGJIT|DFGJIT|FTLJIT|JIT|WasmFastMemory|WasmFaultSignalHandler)\\b' "$HOME"/.cache/ms-playwright/webkit-*/minibrowser-wpe/lib 2>/dev/null | sort | uniq -c | tr '\\n' ' '`));
const end = Date.now() + minutes * 60000, stageCount = new Map();
let runs = 0, crashes = 0, other = 0, cores = 0, seen = dmesg().length;
while (runs < maxRuns && Date.now() < end) {
  runs++;
  const t0 = Date.now(), samples = [], log = [], marks = [];
  const child = spawn('timeout', ['-k', '10', '600', 'node', 'test/e2e/_py.mjs'], { env: process.env });
  const take = (d) => { for (const line of String(d).split('\n')) { if (!line) continue; const m = line.match(/^@@ (\d+) (.*)/); if (m) marks.push([+m[1], m[2]]); else { log.push(line.slice(0, 300)); if (log.length > 120) log.shift(); } } };
  child.stdout.on('data', take); child.stderr.on('data', take);
  const timer = setInterval(() => { try { samples.push({ t: Date.now(), p: sample() }); } catch { /* ps */ } }, 200);
  const code = await new Promise((r) => child.on('close', r));
  clearInterval(timer);
  const peak = Math.max(0, ...samples.flatMap((x) => x.p.map((p) => p.mb))), vsz = Math.max(0, ...samples.flatMap((x) => x.p.map((p) => p.gb)));
  const text = log.join('\n'), crash = text.match(/PAD (?:stranice|preglednika)[^\n]*/)?.[0] || (/has been closed|Target crashed/.test(text) ? 'closed without PAD' : '');
  if (crash) crashes++; else if (code !== 0) other++;
  if (crash) stageCount.set(crash, (stageCount.get(crash) || 0) + 1);
  console.log(`RUN ${runs} exit=${code} crash=${!!crash} secs=${Math.round((Date.now() - t0) / 1000)} peakWebMB=${peak} vszGB=${vsz} ${crash}`);
  const d = dmesg(); if (d.length > seen) console.log('  DMESG ' + d.slice(seen).join('\n  DMESG ')); seen = d.length;
  if (code !== 0) {
    console.log('--- tail\n' + log.slice(-30).join('\n'));
    console.log('--- last samples\n' + samples.slice(-10).map((x) => `${x.t - t0} ${x.p.map((p) => `${p.pid}:${p.mb}MB`).join(' ')}`).join('\n'));
    console.log('--- marks ' + marks.slice(-4).map(([t, m]) => `${t - t0} ${m}`).join(' | '));
  }
  for (const core of existsSync('/tmp/cores') ? readdirSync('/tmp/cores') : []) {
    if (cores++ < 6) {
      execSync(`mv "/tmp/cores/${core}" /tmp/cores/c`);
      console.log('--- core', core);
      const exe = sh(`gdb -batch -nx -c /tmp/cores/c 2>&1 | grep "generated by"`).match(/generated by `([^ ']+)/)?.[1];
      const root = String(exe).replace(/\/(bin|libexec)\/.*|\/[^/]*$/, '');
      console.log('EXE', exe, root);
      console.log(sh(`gdb -batch -nx -ex "set solib-search-path ${root}/lib:${root}/sys/lib" -ex "file '${exe}'" -ex "core-file /tmp/cores/c" -ex "p \\$_siginfo.si_signo" -ex "p \\$_siginfo._sifields._sigfault.si_addr" -ex "bt 24" -ex "x/6i \\$pc" -ex "info registers rax rdi rsi" -ex "info symbol \\$pc" 2>&1 | grep -v "^\\[New LWP" | tail -55`));
    }
    rmSync(`/tmp/cores/${core}`, { force: true }); rmSync('/tmp/cores/c', { force: true });
  }
}
console.log(`SUMMARY ${variant}: runs=${runs} crashes=${crashes} otherFailures=${other}`);
for (const [k, n] of stageCount) console.log(`SUMMARY ${n}x ${k}`);
