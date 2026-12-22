#!/usr/bin/env node
// P-040 (popravak): aplikacija nikad ne izlazi iz vlastitih zapisa povijesti.
// Deterministički (sjeme) niz otvaranja, ugniježđenih dijaloga, Escapea, gumba Natrag, ponovnog otvaranja prije kraja
// vraćanja i izbornika iz odgođenih skupina; nakon svakog niza dokument mora biti isti (oznaka na window, adresa,
// nijedna novi dokument), a bilanca zapisa nula kad su dijalozi zatvoreni.
// Pokretanje: npm run build && CHROME=/put/do/chrome node test/e2e/povijest.mjs [broj sjemena]
import assert from 'node:assert/strict';
import { launch, serve, file } from './podaci-pomocno.mjs';

const seeds = Number(process.argv[2]) || 10;
const browser = await launch();
const server = await serve();
const targets = [['samostalni', file], ['dist/app', server.url + 'index.html']];
let failed = 0;
const OPS = ['open', 'nest', 'escape', 'escapeOpen', 'goBack', 'closeBtn', 'lazy', 'lazyBack', 'userBack'];

for (const [name, url] of targets) {
  const prije = failed;
  for (let seed = 1; seed <= seeds; seed++) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const navs = [], errors = [], log = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('domcontentloaded', (pg) => navs.push(pg.url())); // samo novi dokument, ne pushState ni popstate
    try {
      // Povijest13 guta iznimke preglednika (npr. ograničenje broja pushState); ovdje se bilježe za ispis pri padu.
      await page.addInitScript(() => {
        window.__iznimke = []; window.__push = 0;
        const push = History.prototype.pushState;
        History.prototype.pushState = function (...a) { try { window.__push++; return push.apply(this, a); } catch (e) { window.__iznimke.push('pushState ' + window.__push + ' ' + e); throw e; } };
        if (window.navigation?.traverseTo) { const t = Navigation.prototype.traverseTo; Navigation.prototype.traverseTo = function (...a) { const r = t.apply(this, a); r.committed?.catch((e) => window.__iznimke.push('traverseTo ' + e)); return r; }; }
      });
      await page.goto('about:blank');
      await page.goto(url + '?prikaz=plan');
      await page.waitForFunction(() => typeof Ux13 !== 'undefined' && typeof Ucitavanje !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
      await page.evaluate(() => { window.__oznaka = 1; });
      const start = await page.evaluate(() => ({ href: location.href, len: history.length }));
      const navsBefore = navs.length;
      let s = seed * 2654435761 % 4294967296; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
      for (let i = 0; i < 40; i++) {
        const op = OPS[Math.floor(rnd() * OPS.length)]; log.push(op);
        const pick = Math.floor(rnd() * 5);
        const open = () => page.evaluate((k) => { [home11, studios, portfolio, templates, settingsMenu][k](); }, pick);
        if (op === 'open') await open();
        else if (op === 'nest') { await open(); await open(); }
        else if (op === 'escape') await page.keyboard.press('Escape');
        else if (op === 'escapeOpen') { await page.keyboard.press('Escape'); await open(); }
        else if (op === 'goBack') await page.evaluate(() => Ux13.goBack());
        else if (op === 'closeBtn') await page.evaluate(() => close());
        else if (op === 'lazy') await page.evaluate(() => { connectMenu(); });
        else if (op === 'lazyBack') await page.evaluate(() => { connectMenu(); deviceMenu(); Ux13.goBack(); Ux13.goBack(); });
        else if (op === 'userBack') await page.evaluate(() => { if (Ux13.povijest().real > 0 && !Ux13.povijest().pending) history.back(); });
        if (rnd() < .5) await page.waitForTimeout(Math.floor(rnd() * 25));
        assert.equal(navs.length, navsBefore, `${name} sjeme ${seed}: novi dokument nakon ${log.join(',')}`);
      }
      // zatvori sve i pričekaj da se povijest smiri
      await page.evaluate(() => { if (dialog.open) close(); });
      await page.waitForFunction(() => Ux13.povijest().pending === 0 && Ux13.povijest().real === 0 && !dialog.open, null, { timeout: 8000 });
      const end = await page.evaluate(() => ({ oznaka: window.__oznaka, href: location.href, state: history.state, depth: Ux13.depth(), stack: Ux13.stack() }));
      assert.deepEqual(errors, [], `${name} sjeme ${seed}: pogreške`);
      assert.equal(end.oznaka, 1, `${name} sjeme ${seed}: dokument je zamijenjen (${log.join(',')})`);
      assert.equal(end.href, start.href);
      assert.equal(end.state, null, 'na temelju nema oznake zapisa');
      assert.equal(end.depth, 0); assert.equal(end.stack, 0);
      assert.equal(navs.length, navsBefore, `${name} sjeme ${seed}: novi dokument`);
      // zadnja provjera: Natrag preglednika s temeljnog zapisa izlazi iz aplikacije (to je očekivano), ali jedan korak, ne više
      await page.evaluate(() => home11('all'));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => Ux13.povijest().real === 0 && Ux13.povijest().pending === 0, null, { timeout: 8000 });
      assert.equal(await page.evaluate(() => window.__oznaka), 1);
    } catch (e) {
      failed++;
      console.error(`FAIL ${name} sjeme ${seed}:`, e.message.split('\n')[0]);
      console.error('      niz:', log.join(','));
      console.error('     ', await page.evaluate(() => JSON.stringify({ ...Ux13.povijest(), stanje: history.state, zapisa: history.length, dijalog: dialog.open, navigacija: !!window.navigation, push: window.__push, iznimke: window.__iznimke.slice(0, 6) })).catch(String));
    }
    await ctx.close();
  }
  if (failed > prije) console.error(`FAIL ${name}: palo ${failed - prije} od ${seeds} sjemena`); else console.log(`ok   ${name}: ${seeds} sjemena`);
}
// Spor preglednik (opterećen uređaj): vlastiti go() se izvrši tek nakon 2,5 s. Zakašnjeli popstate nije korisnikov Natrag, pa
// novootvoreni dijalog mora ostati otvoren, a ponovljeni go() ne smije izvesti stranicu iz aplikacije.
for (const [name, url] of targets) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      if (window.navigation) Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }); // i Chromium ide putem go()
      const go = History.prototype.go;
      History.prototype.go = function (n) { setTimeout(() => go.call(this, n), 2500); };
    });
    await page.goto('about:blank');
    await page.goto(url + '?prikaz=plan');
    await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
    await page.evaluate(() => { window.__oznaka = 1; if (dialog.open) close(); });
    await page.waitForTimeout(3500);
    await page.evaluate(() => { studios(); });
    await page.evaluate(() => { close(); settingsMenu(); });
    await page.waitForTimeout(6000);
    assert.equal(await page.evaluate(() => dialog.open), true, 'novi dijalog se sam zatvorio');
    await page.evaluate(() => close());
    await page.waitForTimeout(8000);
    assert.deepEqual(await page.evaluate(() => [window.__oznaka, typeof Ux13 !== 'undefined' && Ux13.povijest().real]), [1, 0], 'stranica je izašla iz aplikacije');
    console.log(`ok   ${name}: spor go()`);
  } catch (e) { failed++; console.error(`FAIL ${name}: spor go():`, e.message.split('\n')[0]); }
  await ctx.close();
}
server.stop(); await browser.close();
if (failed) process.exit(1);
console.log('povijest: aplikacija nije izašla iz svojih zapisa');
