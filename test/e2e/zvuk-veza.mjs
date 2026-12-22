#!/usr/bin/env node
// Veza bilješke i zvuka (P-089): riječi i potezi nastaju u poznatom trenutku dok „predavanje” svira tonove po sekundama, pa se nakon
// dodira na riječ iz tona čita je li to doista ta sekunda. Pokretanje: npm run build && CHROME=... node test/e2e/zvuk-veza.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { out, serve, waitStorage } from './podaci-pomocno.mjs';
import { pokreni, predavanje, ton, uhvatiZvuk } from './zvuk-pomocno.mjs';

mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const temp = mkdtempSync(join(tmpdir(), 'zvuk-veza-')), wav = join(temp, 'predavanje.wav'); predavanje(wav, 90);
const server = await serve(), ctx = await pokreni(chromium, join(temp, 'profil'), wav);
const page = ctx.pages()[0], errors = [];
page.on('pageerror', (e) => errors.push(e.stack)); page.on('dialog', (d) => d.accept().catch(() => {}));
const ok = (name) => console.log('ok  ', name), button = (name) => page.getByRole('button', { name, exact: true });
const phaseIs = (p) => page.waitForFunction((x) => Zvuk13.recorder.status().phase === x, p, { timeout: 10000 });
const point = (word) => page.evaluate((w) => {
  const it = document.createTreeWalker(document.getElementById('editor'), NodeFilter.SHOW_TEXT); let n;
  while ((n = it.nextNode())) { const i = n.data.indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } }
}, word);
const tap = async (word) => page.mouse.click(...await point(word));
const say = () => page.locator('#zvukPlayer small').textContent();
const spot = () => page.evaluate(() => { const s = Zvuk13.listening.svirac.state; return { ...s, wall: Zvuk13.listening.svirac.parts[s.part].start + s.time }; });
const record = async () => { await page.locator('#zvuk').click(); await button('Počni snimati').click(); if (await button('Imam dopuštenje, počni snimati').isVisible()) await button('Imam dopuštenje, počni snimati').click(); await phaseIs('snima'); };
// Mjesto poteza na zaslonu iz koordinata papira.
const onPaper = (x, y) => page.evaluate(([a, b]) => { const r = surface.getBoundingClientRect(); return [r.x + originX() + a * viewScale(), r.y + originY() + b * viewScale()]; }, [x, y]);

try {
  await page.goto(server.url + 'index.html?prikaz=plan');
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11')); await waitStorage(page); await uhvatiZvuk(page);
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Predavanje'; storeDoc(d); useDoc(d, 'both'); if (dialog.open) close(); });
  await page.locator('#editor').click(); await page.keyboard.type('prije ');
  await record();
  const box = await page.locator('#surface').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.waitForTimeout(3500); await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type('medijan ');
  await page.waitForTimeout(5000);
  await page.mouse.move(cx - 120, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(4500); await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type('varijanca ');
  await page.waitForTimeout(1500); await button('Stanka').click(); await phaseIs('stanka');
  await page.keyboard.press('Control+End'); await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type('stanka ');
  await page.waitForTimeout(3000); await button('Nastavi').click(); await phaseIs('snima'); await page.waitForTimeout(3500);
  await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type('kvartil ');
  await page.waitForTimeout(2500); await button('Zaustavi').click(); await phaseIs('mir');
  // nakon predavanja: dopisano, oblikovano, poništeno i vraćeno
  await page.waitForTimeout(500); await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type('poslije');
  await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('editor')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.locator('#format [data-cmd=bold]').click();
  await page.locator('#undoText').click(); await page.locator('#redoText').click();
  const before = await page.evaluate(() => ({ body: doc.body, edits: doc.edits.length, strokes: doc.strokes.length, typed: Object.fromEntries(['m', 'v', 's', 'k'].map((c) => [c, doc.edits.find((e) => e.kind === 'insertText' && e.add.includes(c) && e.at > doc.edits[6].at)?.at])) }));
  assert.match(before.body, /<b>|<strong>/);

  await page.locator('#zvuk').click(); await button('Slušaj').click();
  await page.waitForFunction(() => Zvuk13.listening.veza.notes.length > 0);
  assert.ok(await page.evaluate(() => Zvuk13.listening.veza.textOk));
  const at = await page.evaluate(() => { const t = editor.textContent; return Object.fromEntries(Zvuk13.listening.veza.words.map((w) => [readWord(w), w.at])); function readWord(w) { return t.replaceAll('\u200b', '').slice(w.from, w.to); } });
  assert.deepEqual(Object.keys(at), ['prije', 'medijan', 'varijanca', 'stanka', 'kvartil', 'poslije']);
  // potez i riječi: mjesto u zvuku je trenutak nastanka manje dvije sekunde, a ton to potvrđuje
  const recs = (await page.evaluate(() => ZvukSpremnik.list()))[0].parts;
  const hears = async (what, wall) => {
    await page.waitForFunction(() => Zvuk13.listening.svirac.state.playing && window.__audio.currentTime > 0 && !window.__audio.seeking);
    const s = await spot(); assert.ok(s.wall >= wall - 2100 && s.wall <= wall - 2000 + 1500, `${what}: ${s.wall - wall} ms od nastanka`);
    const t = await ton(page), part = recs[s.part], second = (t.hz - 400) / 50, expected = Math.floor(t.at);
    // Lažni mikrofon kreće od nule za svaki dio (nakon stanke se otvara ponovno).
    assert.ok(Math.abs(second - expected) <= 1.01, `${what}: ton ${t.hz.toFixed(0)} Hz, očekivana sekunda ${expected}, dio ${part.n}`);
  };
  for (const w of ['varijanca', 'medijan', 'kvartil']) { await tap(w); await hears(w, at[w]); }
  ok('dodir na riječ pušta trenutak kad je napisana, i preko stanke');
  const drawn = await page.evaluate(() => doc.strokes[0]);
  await page.mouse.click(...await onPaper(drawn.p[0][0] + 2, drawn.p[0][1])); await hears('potez', drawn.at);
  await page.waitForFunction(() => { const c = document.querySelector('.zvukPotezi'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; });
  assert.equal(await page.locator('.zvukSada').textContent(), 'Skica 1');
  await page.screenshot({ path: join(out, 'zvuk-veza-potez.png') });
  ok('dodir na potez i isticanje poteza');

  for (const w of ['prije', 'stanka', 'poslije']) {
    await page.evaluate(() => Zvuk13.listening.svirac.pause()); const p = await spot();
    await tap(w); await page.waitForTimeout(200); const q = await spot();
    assert.deepEqual([q.playing, q.position], [false, p.position], w); assert.equal(await say(), 'Kad je ovo zapisano, zvuk se nije snimao.', w);
  }
  ok('zapisano prije, u stanci i poslije ne pokazuje ni na što');

  // isticanje prati zvuk: u trenutku riječi istaknuta je ona, i samo ona
  await tap('varijanca');
  await page.waitForFunction((a) => { const s = Zvuk13.listening.svirac, p = s.parts[s.state.part]; return p.start + s.state.time > a + 200; }, at.varijanca);
  const lit = await page.evaluate(() => [...document.querySelectorAll('.zvukTekst i')].map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.right]; }));
  const [vx] = await point('varijanca'); assert.ok(lit.length === 1 && lit[0][0] < vx && lit[0][1] > vx, JSON.stringify(lit));
  await page.screenshot({ path: join(out, 'zvuk-veza-rijec.png') });
  ok('istaknuta je bilješka nastala tada');

  // tipkovnica: prethodna i sljedeća, razmaknica, strelice, Escape
  await button('Prethodna bilješka').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(700); const w1 = (await spot()).wall;
  await button('Sljedeća bilješka').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(700); assert.ok((await spot()).wall > w1);
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Space'); assert.equal((await spot()).playing, false); assert.equal(await page.evaluate(() => playing), false);
  // slušanje ne mijenja rad, a zatvaranje vraća uređivanje
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#zvukPlayer').count(), 0);
  assert.deepEqual(await page.evaluate(() => [doc.body, doc.edits.length, doc.strokes.length]), [before.body, before.edits, before.strokes]);
  await page.locator('#editor').click(); await page.keyboard.press('Control+End'); await page.keyboard.type(' još'); assert.match(await page.evaluate(() => doc.body), /još/);
  await page.mouse.move(cx, cy + 40); await page.mouse.down(); await page.mouse.move(cx + 50, cy + 60, { steps: 4 }); await page.mouse.up();
  assert.equal(await page.evaluate(() => doc.strokes.length), before.strokes + 1);
  ok('tipkovnica; rad ostaje isti, a pisanje i crtanje nakon slušanja rade');

  for (const [width, height] of [[320, 640], [390, 844], [1280, 800], [740, 330]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(300);
    await page.evaluate(() => zvuk13()); await button('Slušaj').click(); await page.waitForFunction(() => Zvuk13.listening.veza.notes.length > 0);
    await tap('medijan'); await page.waitForTimeout(2300);
    const bad = await page.evaluate(() => [...document.querySelectorAll('#zvukPlayer, #zvukPlayer button')].filter((n) => { const b = n.getBoundingClientRect(); return b.left < -.5 || b.right > innerWidth + .5 || b.bottom > innerHeight + .5 || (n.localName === 'button' && (b.width < 43.5 || b.height < 43.5)); }).map((n) => n.getAttribute('aria-label') || n.textContent || n.id));
    assert.deepEqual(bad, [], String(width)); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(out, `zvuk-veza-${width}.png`) });
    await button('Zatvori slušanje').click();
  }
  ok('320, 390, 1280 i 740×330');
  assert.deepEqual(errors, []);
} catch (e) {
  await page.screenshot({ path: join(out, 'zvuk-veza-pad.png') }).catch(() => {});
  console.error(errors); throw e;
} finally { await ctx.close().catch(() => {}); server.stop(); rmSync(temp, { recursive: true, force: true }); }
console.log('zvuk-veza: sve prošlo');
