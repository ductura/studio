#!/usr/bin/env node
// P-032: virtualna tipkovnica u svim dijalozima. Playwright ne otvara pravu tipkovnicu, pa se visualViewport zamjenjuje
// lažnim (EventTarget s visinom) koji se smanjuje kao na iOS-u (innerHeight ostaje), a drugi način oponaša Chrome na Androidu
// s interactive-widget=resizes-content (smanjuje se i prozor). Za svako polje: dijalog stane u vidljivi dio, polje je vidljivo
// iznad tipkovnice, a nakon zatvaranja tipkovnice dijalog se vraća na staru veličinu.
// Pokretanje: npm run build && CHROME=/put/do/chrome node test/e2e/tipkovnica.mjs
import { launch, serve, file } from './podaci-pomocno.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const server = await serve();
const targets = [['samostalni', file], ['dist/app', server.url + 'index.html']];
const FAKE = `(()=>{const t=new EventTarget();const vv=Object.assign(t,{height:innerHeight,offsetTop:0,width:innerWidth,scale:1,offsetLeft:0});Object.defineProperty(window,'visualViewport',{value:vv,configurable:true});window.__vv=vv;})()`;
// [naziv, otvaranje dijaloga (funkcija u stranici), CSS odabir polja, indeks (-1 je zadnje)]
const POLJA = [
  ['pretraga projekata', () => home11('all'), '.search11 input', 0],
  ['naziv rada', () => editProject11(doc), '#contents input[placeholder="Naziv rada"]', 0],
  ['mapa', () => editProject11(doc), '#contents input[placeholder="Postojeća ili nova mapa"]', 0],
  ['oznake', () => editProject11(doc), '#contents input[placeholder^="Odvoji zarezom"]', 0],
  ['mapa (dir11)', () => dir11(), '#contents input[type=text]', 0],
  ['broj u studiju (zadnje polje)', () => startPro10('economy'), '#contents input[type=number]', -1],
  ['broj u studiju (prvo polje)', () => startPro10('economy'), '#contents input[type=number]', 0],
  ['kod prijenosa', () => receive7(), '#contents input[type=password]', 0],
  ['paleta naredbi', () => Ux13.openPalette(), '#palette13 input', 0],
];
const rects = (page, sel, at) => page.evaluate(([sel, at]) => {
  const f = [...document.querySelectorAll(sel)].at(at);
  const d = f.closest('dialog').getBoundingClientRect(), r = f.getBoundingClientRect(), v = window.visualViewport;
  return { dTop: d.top, dBottom: d.bottom, fTop: r.top, fBottom: r.bottom, vvh: v.height, kbd: document.documentElement.classList.contains('kbd13'), inner: innerHeight };
}, [sel, at]);
const focusField = (page, sel, at) => page.evaluate(([sel, at]) => { [...document.querySelectorAll(sel)].at(at).focus(); }, [sel, at]);
const waitField = (page, sel) => page.waitForFunction((s) => !!document.querySelector(s), sel, { timeout: 8000 });
let failed = 0;

for (const [name, url] of targets) {
  for (const [mode, vp] of [['ios 390x844', { width: 390, height: 844 }], ['ios vodoravno 844x390', { width: 844, height: 390 }]]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(FAKE);
    await page.goto(url + '?prikaz=plan');
    await page.waitForFunction(() => typeof Ux13 !== 'undefined' && typeof Ucitavanje !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
    await page.waitForTimeout(600);
    for (const [label, open, sel, at] of POLJA) {
      try {
        await page.evaluate(() => { if (dialog.open) close(); const p = document.getElementById('palette13'); if (p?.open) p.close(); });
        await page.waitForTimeout(80);
        await page.evaluate(open);
        await waitField(page, sel);
        await focusField(page, sel, at);
        const before = await rects(page, sel, at);
        const kbd = Math.round(before.inner * .45); // tipkovnica zauzima oko 45 % visine
        await page.evaluate((h) => { __vv.height = innerHeight - h; __vv.dispatchEvent(new Event('resize')); }, kbd);
        await page.waitForTimeout(450);
        const k = await rects(page, sel, at);
        const vvh = before.inner - kbd;
        assert.ok(k.kbd, `${label}: klasa kbd13 nije postavljena ${JSON.stringify(k)}`);
        assert.ok(k.dBottom <= vvh + 1 && k.dTop >= -1, `${label}: dijalog ne stane u vidljivi dio ${JSON.stringify(k)}`);
        assert.ok(k.fBottom <= vvh + 1 && k.fTop >= k.dTop - 1 && k.fTop >= -1, `${label}: polje nije vidljivo iznad tipkovnice ${JSON.stringify(k)}`);
        // tipkovnica se zatvara: dijalog se vraća na staru veličinu
        await page.evaluate(() => { document.activeElement.blur(); __vv.height = innerHeight; __vv.dispatchEvent(new Event('resize')); });
        await page.waitForTimeout(250);
        const after = await rects(page, sel, at);
        assert.ok(!after.kbd, `${label}: kbd13 ostaje nakon zatvaranja tipkovnice`);
        assert.ok(Math.abs(after.dBottom - before.dBottom) < 2 && Math.abs(after.dTop - before.dTop) < 2, `${label}: dijalog se nije vratio ${JSON.stringify([before, after])}`);
      } catch (e) {
        failed++;
        console.error(`FAIL ${name} ${mode} ${label}:`, e.message.split('\n')[0].slice(0, 400));
      }
    }
    if (vp.width > vp.height) {
      // Kasni pomak nakon što se smanje i unutarnji i vidljivi viewport.
      const [, open, sel, at] = POLJA[5];
      await page.evaluate(() => { if (dialog.open) close(); const p = document.getElementById('palette13'); if (p?.open) p.close(); });
      await page.evaluate(open);
      await waitField(page, sel);
      await focusField(page, sel, at);
      await page.evaluate(() => { __vv.height = 190; __vv.dispatchEvent(new Event('resize')); });
      assert.equal((await rects(page, sel, at)).kbd, true, `${name}: tipkovnica se nije otvorila prije pomaka`);

      await page.setViewportSize({ width: 844, height: 340 });
      await page.evaluate(() => {
        Object.assign(__vv, { height: 230, offsetTop: 120 });
        __vv.dispatchEvent(new Event('scroll'));
      });
      const pomak = await rects(page, sel, at);
      assert.equal(pomak.kbd, true, `${name}: prilagodba dijaloga nestala je pri kasnom pomaku ${JSON.stringify(pomak)}`);
      await page.waitForFunction(([selector, index]) => {
        const f = [...document.querySelectorAll(selector)].at(index);
        const d = f.closest('dialog').getBoundingClientRect(), r = f.getBoundingClientRect();
        const top = visualViewport.offsetTop, bottom = top + visualViewport.height;
        return f === document.activeElement && d.top >= top - 1 && d.bottom <= bottom + 1
          && r.top >= Math.max(top, d.top) - 1 && r.bottom <= Math.min(bottom, d.bottom) + 1;
      }, [sel, at], { timeout: 3000 });

      await page.evaluate(() => { document.activeElement.blur(); Object.assign(__vv, { height: innerHeight, offsetTop: 0 }); __vv.dispatchEvent(new Event('resize')); });
      assert.equal((await rects(page, sel, at)).kbd, false, `${name}: prilagodba dijaloga ostala je nakon zatvaranja tipkovnice`);

      // Jednak pomak bez prethodno prepoznate tipkovnice nije dokaz otvaranja.
      await focusField(page, sel, at);
      await page.evaluate(() => { Object.assign(__vv, { height: 230, offsetTop: 120 }); __vv.dispatchEvent(new Event('scroll')); });
      await page.waitForTimeout(350);
      assert.equal((await rects(page, sel, at)).kbd, false, `${name}: sam pomak pogrešno je prepoznat kao tipkovnica`);
      // Povećani prikaz s istim pomakom ne smije produljiti prilagodbu.
      await page.evaluate(() => { Object.assign(__vv, { height: 190, offsetTop: 0 }); __vv.dispatchEvent(new Event('resize')); });
      assert.equal((await rects(page, sel, at)).kbd, true);
      await page.evaluate(() => { Object.assign(__vv, { height: 230, offsetTop: 120, scale: 1.2 }); __vv.dispatchEvent(new Event('scroll')); });
      assert.equal((await rects(page, sel, at)).kbd, false, `${name}: zum ne smije produljiti prilagodbu dijaloga`);
      console.log(`ok   ${name} kasni pomak tipkovnice`);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log(`ok   ${name} ${mode}`);
  }
  // Chrome na Androidu (resizes-content): raspored se smanjuje sam; polje u dugom dijalogu ostaje vidljivo
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript(FAKE);
  await page.goto(url + '?prikaz=plan');
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
  await page.waitForTimeout(600);
  for (const [label, open, sel, at] of POLJA) {
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => { __vv.height = innerHeight; if (dialog.open) close(); const p = document.getElementById('palette13'); if (p?.open) p.close(); });
      await page.waitForTimeout(80);
      await page.evaluate(open);
      await waitField(page, sel);
      await focusField(page, sel, at);
      await page.setViewportSize({ width: 390, height: 470 });
      await page.evaluate(() => { __vv.height = innerHeight; __vv.dispatchEvent(new Event('resize')); });
      await page.waitForTimeout(450);
      const k = await rects(page, sel, at);
      assert.ok(k.dBottom <= 470 + 1 && k.dTop >= -1, `${label}: dijalog izlazi iz smanjenog prozora ${JSON.stringify(k)}`);
      assert.ok(k.fBottom <= 470 + 1 && k.fTop >= -1, `${label}: polje nije vidljivo ${JSON.stringify(k)}`);
      assert.equal(k.kbd, false, `${label}: resizes-content ne treba kbd13`);
    } catch (e) {
      failed++;
      console.error(`FAIL ${name} resizes-content ${label}:`, e.message.split('\n')[0].slice(0, 400));
    }
  }
  console.log(`ok   ${name} resizes-content`);
  await ctx.close();
}
server.stop(); await browser.close();
if (failed) process.exit(1);
console.log('tipkovnica: polja u svim dijalozima ostaju vidljiva');
