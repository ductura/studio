import { launch } from './test/e2e/preglednik.mjs';
import { resolve } from 'node:path';
const [, , f, tag] = process.argv, b = await launch();
for (const [width, height] of [[667, 280], [844, 390]]) {
  const p = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })).newPage();
  await p.goto('file://' + resolve(f)); await p.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading');
  const open = async (k, step) => {
    await p.evaluate((k) => { if (dialog.open) close(); return startPro10(k); }, k); await p.waitForTimeout(700);
    console.log(tag, width, k, step, JSON.stringify(await p.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s), q = e.getBoundingClientRect(); return s + ' ' + [q.left, q.top, q.right, q.bottom].map(Math.round) + ' ' + getComputedStyle(e).position; };
      return { scrollTop: dialog.scrollTop, max: dialog.scrollHeight - dialog.clientHeight, focus: document.activeElement?.id || document.activeElement?.className, rects: ['.dialogHead', '.proTop10', '.proView10', '.proRight10'].map(r) };
    })));
    if (width === 667) console.log(`SLIKA ${tag}-${k}-${step} ` + (await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64'));
  };
  await open('tech', 'prvi-put');
  await p.evaluate(() => { dialog.scrollTop = 99999; }); await p.waitForTimeout(100);
  await open('tech', 'nakon-pomaka');
  await p.evaluate(() => { dialog.scrollTop = 99999; }); await p.waitForTimeout(100);
  await open('arch', 'drugi-studio');
}
await b.close();
