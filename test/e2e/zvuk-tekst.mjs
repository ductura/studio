#!/usr/bin/env node
// Zvuk (P-089) uz bogati tekst (P-088): riječ u ćeliji i u okviru pušta trenutak kad je napisana, i nakon bojenja, okvira, novog i
// obrisanog stupca, izrezivanja, lijepljenja i poništavanja. Na mobitelu na boku traka snimanja ne prekriva stupac ni ploče teksta.
// Pokretanje: npm run build && CHROME=... node test/e2e/zvuk-tekst.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { out, serve, waitStorage } from './podaci-pomocno.mjs';
import { pokreni, predavanje, ton, uhvatiZvuk } from './zvuk-pomocno.mjs';

mkdirSync(out, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), 'zvuk-tekst-')), wav = join(temp, 'predavanje.wav'); predavanje(wav, 60);
const server = await serve(), errors = [], ok = (name) => console.log('ok  ', name);
let ctx, page;
const button = (name) => page.getByRole('button', { name, exact: true });
const phaseIs = (p) => page.waitForFunction((x) => Zvuk13.recorder.status().phase === x, p, { timeout: 10000 });
async function open(profile, view, options) {
  ctx = await pokreni(join(temp, profile), wav, options); page = ctx.pages()[0];
  page.on('pageerror', (e) => errors.push(e.stack)); page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.goto(server.url + 'index.html?prikaz=plan');
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11')); await waitStorage(page); await uhvatiZvuk(page);
  await page.evaluate((v) => { const d = newDoc(false); d.name = 'Predavanje'; storeDoc(d); useDoc(d, v); if (dialog.open) close(); }, view);
}
const record = async () => { await page.evaluate(() => zvuk13()); await button('Počni snimati').click(); if (await button('Imam dopuštenje, počni snimati').isVisible()) await button('Imam dopuštenje, počni snimati').click(); await phaseIs('snima'); };
// Odabir riječi u uređivaču.
const mark = (word) => page.evaluate((w) => {
  const it = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT); let n;
  while ((n = it.nextNode())) { const i = n.data.indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); editor.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } }
  return null;
}, word);
const place = (word) => page.evaluate((w) => { const it = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT); let n; while ((n = it.nextNode())) { const i = n.data.indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } } return null; }, word);
const table = async (name) => { if (!await page.locator('#table14').isVisible()) await page.locator('#tableMenu').click(); await page.locator('#table14').getByRole('button', { name, exact: true }).click(); };

try {
  await open('a', 'text', {});
  const at = {}, type = async (w) => { await page.waitForTimeout(2600); at[w] = await page.evaluate(() => Date.now()); await page.keyboard.type(w); };
  await page.locator('#editor').click(); await record(); await page.locator('#editor').click();
  await type('granica'); await page.keyboard.press('Enter');
  await page.locator('#insertMenu').click(); await page.locator('#insert14').getByRole('button', { name: 'Tablica' }).click();
  await type('uzorak'); await page.keyboard.press('Tab'); await type('kiselost'); await page.keyboard.press('Tab'); await type('napomena');
  await page.keyboard.press('ControlOrMeta+End'); await type('pojam'); await page.waitForTimeout(2600);
  await button('Zaustavi').click(); await phaseIs('mir');

  // nakon predavanja: boja i marker u ćeliji, okvir, novi stupac, obrisan stupac, izrezano i zalijepljeno, poništeno i vraćeno
  await mark('kiselost'); await page.locator('#colorMenu').click(); await page.locator('#colors14').getByRole('button', { name: 'Boja teksta: crvena' }).click();
  await mark('kiselost'); await page.locator('#colorMenu').click(); await page.locator('#colors14').getByRole('button', { name: 'Marker: žuti' }).click();
  await mark('pojam'); await page.locator('#blockStyle').click(); await page.locator('#dialog').getByRole('button', { name: 'Definicija' }).click();
  await mark('uzorak'); await table('Stupac desno'); await mark('uzorak'); await table('Obriši stupac'); await page.keyboard.press('Escape');
  assert.equal(await place('uzorak'), null);
  await mark('granica'); await page.keyboard.press('ControlOrMeta+X'); assert.equal(await place('granica'), null);
  await page.locator('#editor td').last().click(); await page.keyboard.press('ControlOrMeta+V');
  await page.locator('#undoText').click(); await page.locator('#undoText').click(); await page.locator('#redoText').click(); await page.locator('#redoText').click();
  const before = await page.evaluate(() => doc.body);
  assert.match(before, /<span data-ink="red"><mark data-mark="yellow">kiselost|<mark data-mark="yellow"><span data-ink="red">kiselost/); assert.match(before, /<div data-box="definition"><p>pojam/); assert.match(before, /<td>granica<\/td>/);

  await page.evaluate(() => zvuk13()); await button('Slušaj').click(); await page.waitForFunction(() => Zvuk13.listening.veza.notes.length > 0);
  assert.ok(await page.evaluate(() => Zvuk13.listening.veza.textOk));
  const words = await page.evaluate(() => { const t = editor.textContent.replaceAll('\u200b', ''); return Zvuk13.listening.veza.words.map((w) => t.slice(w.from, w.to)); });
  assert.deepEqual(words, ['kiselost', 'napomena', 'granica', 'pojam'], 'svaka ćelija je zasebna riječ');
  await page.screenshot({ path: join(out, 'zvuk-tekst.png') });
  for (const w of words) {
    await page.mouse.click(...await place(w));
    await page.waitForFunction(() => Zvuk13.listening.svirac.state.playing && window.__audio.currentTime > 0 && !window.__audio.seeking);
    const wall = await page.evaluate(() => { const s = Zvuk13.listening.svirac; return s.parts[s.state.part].start + s.state.time; });
    assert.ok(wall >= at[w] - 2100 && wall <= at[w] + 500, `${w}: ${wall - at[w]} ms od nastanka`);
    const t = await ton(page); assert.ok(Math.abs((t.hz - 400) / 50 - Math.floor(t.at)) <= 1.01, `${w}: ton ${t.hz.toFixed(0)} Hz na ${t.at.toFixed(1)} s`);
  }
  ok('riječ u ćeliji i okviru pušta svoj trenutak nakon svih izmjena');
  // dok se sluša, naredbe za tekst miruju, a poslije rade
  for (const id of ['colorMenu', 'insertMenu', 'undoText']) assert.equal(await page.evaluate((k) => !!document.getElementById(k).closest('[inert]'), id), true, id);
  await page.keyboard.press('ControlOrMeta+z'); assert.equal(await page.evaluate(() => doc.body), before);
  await button('Zatvori slušanje').click(); await mark('pojam'); await page.locator('#colorMenu').click(); await page.locator('#colors14').getByRole('button', { name: 'Marker: zeleni' }).click();
  assert.match(await page.evaluate(() => doc.body), /<mark data-mark="green">pojam/);
  ok('slušanje ne mijenja tekst, a poslije se opet uređuje');
  await ctx.close();

  // mobitel na boku: snimanje, stupac za tekst i sve tri ploče
  for (const [width, height] of [[740, 330], [667, 280], [844, 390]]) {
    await open('b' + width, 'text', { viewport: { width, height }, hasTouch: true, isMobile: true });
    await record(); await page.evaluate(() => { if (dialog.open) close(); });
    for (const light of [true, false]) for (const view of ['text', 'both']) {
      await page.evaluate(([l, v]) => { const d = newDoc(false); d.body = '<table><tbody><tr><th>Uzorak</th><th>pH</th></tr><tr><td>kiša</td><td>5,6</td></tr></tbody></table><div data-box="exam"><p>Ispit</p></div>'; d.edits = [Draft.delta('', d.body, Date.now())]; useDoc(d, v); options.light = l; applyTools(); const r = document.createRange(); r.setStart(editor.querySelector('td').firstChild, 1); editor.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); }, [light, view]);
      await page.waitForFunction(() => !document.getElementById('tableMenu').hidden); await page.waitForTimeout(200);
      for (const [key, panel] of [['', ''], ['colorMenu', 'colors14'], ['insertMenu', 'insert14'], ['tableMenu', 'table14']]) {
        if (key) await page.tap('#' + key);
        const bad = await page.evaluate((id) => {
          const strip = document.getElementById('zvukTraka').getBoundingClientRect(), rows = [];
          if (!strip.height || strip.top < -1 || strip.bottom > innerHeight + 1) rows.push('traka snimanja nije na zaslonu');
          for (const b of document.querySelectorAll('#zvukTraka button, #format button' + (id ? `, #${id} button` : ''))) {
            if (!b.checkVisibility()) continue;
            b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            if (!b.contains(hit)) rows.push((b.id || b.getAttribute('aria-label') || b.textContent) + ' pokriva ' + (hit?.closest('[id]')?.id || 'rub zaslona'));
          }
          if (id) { const p = document.getElementById(id).getBoundingClientRect(); if (p.bottom > innerHeight + 1 || p.right > innerWidth + 1 || p.top < strip.bottom && p.bottom > strip.top) rows.push(id + ' prelazi zaslon ili traku'); }
          return rows;
        }, panel);
        assert.deepEqual(bad, [], `${width}x${height} ${view} ${light ? 'svijetli' : 'tamni'} papir ${panel}`);
        if (panel === 'table14' && light) await page.screenshot({ path: join(out, `zvuk-tekst-${width}-${view}.png`) });
        if (key) await page.tap('#' + key);
      }
    }
    await button('Zaustavi').click(); await phaseIs('mir'); await ctx.close();
  }
  ok('mobitel na boku: traka snimanja uz stupac i ploče teksta');
  assert.deepEqual(errors, []);
} catch (e) {
  await page.screenshot({ path: join(out, 'zvuk-tekst-pad.png') }).catch(() => {});
  console.error(errors); throw e;
} finally { await ctx.close().catch(() => {}); server.stop(); rmSync(temp, { recursive: true, force: true }); }
console.log('zvuk-tekst: sve prošlo');
