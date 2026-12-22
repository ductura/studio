// Temporary investigation driver: repeats a variant of test/e2e/trake.mjs and reports crashes and memory.
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';

const variant = process.env.VARIANT, minutes = Number(process.env.MINUTES || 15), maxRuns = Number(process.env.MAXRUNS || 40);
let s = readFileSync('test/e2e/trake.mjs', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a); s = s.replace(a, () => b); };
rep("  stage = label;\n", "  stage = label;\n  console.error(`@@ ${Date.now()} ${label}`);\n");
rep("  stage = `${width}x${height}`;\n", "  stage = `${width}x${height}`;\n  console.error(`@@ ${Date.now()} ${stage} new page`);\n");
if (variant === 'fresh') {
  rep("  const { ctx, page } = await phone(width, height), size = `${width}x${height}`, min = height > 370 ? 44 : 40;\n  for (const key of STUDIOS) {\n",
    "  let { ctx, page } = await phone(width, height); const size = `${width}x${height}`, min = height > 370 ? 44 : 40;\n  for (const key of STUDIOS) {\n    await ctx.close(); ({ ctx, page } = await phone(width, height));\n");
}
const one = "const LANDSCAPE = chromium ? [[667, 280], [740, 330], [844, 300], [844, 390], [932, 430]] : [[667, 280], [844, 300], [844, 390]];";
if (variant === 'cinema') {
  rep(one, 'const LANDSCAPE = [[844, 390]];');
  rep("for (const key of STUDIOS) {\n    await openStudio(page, key);\n    for (const [view", "for (const key of Array(42).fill('cinema')) {\n    await openStudio(page, key);\n    for (const [view");
}
if (variant === 'only844') rep(one, 'const LANDSCAPE = [[844, 390]];');
writeFileSync('test/e2e/_istraga.mjs', s);

const sample = () => execSync('ps -eo pid=,rss=,comm=', { encoding: 'utf8' }).split('\n').map((l) => l.trim().split(/\s+/))
  .filter((p) => /WebProc|NetworkProc|GPUProc|pw_run|MiniBrowser/.test(p[2] || '')).map(([pid, rss, comm]) => ({ pid, mb: Math.round(rss / 1024), comm }));
const cores = () => (existsSync('/tmp/cores') ? readdirSync('/tmp/cores') : []);
const find = (name) => execSync(`find "$HOME/.cache/ms-playwright" -name ${name} -type f | head -1`, { encoding: 'utf8' }).trim();
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) { return String(e.stdout || '') + String(e.stderr || e.message); } };

console.log('ENV', Object.entries(process.env).filter(([k]) => /^WEBKIT_/.test(k)).map((x) => x.join('=')).join(' ') || '(no WEBKIT_ variables)');
if (process.env.STRINGS) console.log(sh(`strings "$(find "$HOME/.cache/ms-playwright" -name 'libWPEWebKit-2.0.so.1*' -type f | head -1)" | grep -E '^WEBKIT_[A-Z0-9_]+$' | sort -u | tr '\\n' ' '`));
const end = Date.now() + minutes * 60000;
let runs = 0, crashes = 0, other = 0;
while (runs < maxRuns && Date.now() < end) {
  runs++;
  const t0 = Date.now(), samples = [], log = [], stages = [];
  const child = spawn('timeout', ['-k', '10', '420', 'node', 'test/e2e/_istraga.mjs', '--lezece'], { env: { ...process.env, DEBUG: 'pw:browser,pw:api' } });
  const take = (d) => { for (const line of String(d).split('\n')) { if (!line) continue; const m = line.match(/^@@ (\d+) (.*)/); if (m) stages.push([+m[1], m[2]]); log.push(line.slice(0, 300)); if (log.length > 400) log.shift(); if (/PAD |crash|SIG|Gigacage|bmalloc|Segmentation|Aborted|ASSERT|WebProcess|GStreamer-CRITICAL|memory/i.test(line) && !/pw:api/.test(line)) console.log('  stderr:', line.slice(0, 300)); } };
  child.stdout.on('data', take); child.stderr.on('data', take);
  const timer = setInterval(() => { try { samples.push({ t: Date.now(), p: sample() }); } catch { /* ps */ } }, 300);
  const code = await new Promise((r) => child.on('close', r));
  clearInterval(timer);
  const web = (x) => x.p.filter((p) => /WebProc/.test(p.comm));
  const peak = Math.max(0, ...samples.flatMap((x) => web(x).map((p) => p.mb)));
  // peak RSS of one web process within each stage, grouped by stage without the view suffix
  const by = new Map(); let i = 0;
  for (const x of samples) { while (i + 1 < stages.length && stages[i + 1][0] <= x.t) i++; const k = (stages[i]?.[1] || '?'); by.set(k, Math.max(by.get(k) || 0, 0, ...web(x).map((p) => p.mb))); }
  const text = log.join('\n'), crashed = /PAD (stranice|preglednika)|has been closed|Target crashed/.test(text);
  if (crashed) crashes++; else if (code !== 0) other++;
  console.log(`RUN ${variant} ${runs} exit=${code} crash=${crashed} secs=${Math.round((Date.now() - t0) / 1000)} peakWebMB=${peak} last="${stages.at(-1)?.[1]}"`);
  if (runs <= 2 || crashed) console.log('STAGES ' + [...by].map(([k, v]) => `${k}=${v}`).join(' | '));
  if (code !== 0) {
    console.log('--- tail\n' + log.slice(-60).join('\n'));
    console.log('--- last samples\n' + samples.slice(-12).map((x) => `${x.t - t0} ${x.p.map((p) => `${p.comm}:${p.pid}:${p.mb}`).join(' ')}`).join('\n'));
    console.log('--- free\n' + sh('free -m') + '--- dmesg\n' + sh('sudo dmesg -T | grep -i -E "oom|killed|segfault|trap|WebProc|WPE|general protection" | tail -20'));
  }
  for (const core of cores()) {
    const exe = find('WPEWebProcess');
    const libs = sh('find "$HOME/.cache/ms-playwright" -type d \\( -name lib -o -name sys \\) | grep wpe | paste -sd:').trim();
    console.log(sh(`gdb -batch -nx -ex "set solib-search-path ${libs}" -ex "bt 30" -ex "x/6i $pc" -ex "info registers rdi rsi rdx rcx r8" -ex "x/s $rdi" -ex "x/s $rsi" -ex "x/s $rdx" ${exe} /tmp/cores/${core} 2>&1 | grep -v "^\\[New LWP" | head -60`));
    rmSync(`/tmp/cores/${core}`, { force: true });
  }
}
console.log(`SUMMARY ${variant}: runs=${runs} crashes=${crashes} otherFailures=${other}`);
