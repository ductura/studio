#!/usr/bin/env node
// Zvuk uz bilješke (P-089) s pravim MediaRecorderom: Chromium svoj lažni mikrofon hrani WAV datotekom u kojoj svaka sekunda ima svoj ton
// (400 Hz + 50 Hz po sekundi), pa se iz onoga što svira može očitati na kojem je mjestu u predavanju. Ništa stvarno snimljeno.
// PREGLEDNIK=firefox koristi Firefoxov lažni mikrofon (stalni ton): ondje se skok provjerava po vremenu, ne po tonu. WebKit: zvuk-bez-mikrofona.mjs.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/zvuk.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { out, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';
import { pokreni, predavanje, srusi, ton, uhvatiZvuk } from './zvuk-pomocno.mjs';

mkdirSync(out, { recursive: true });
const chromium = PREGLEDNIK === 'chromium';
const temp = mkdtempSync(join(tmpdir(), 'zvuk-'));
const wav = join(temp, 'predavanje.wav'); predavanje(wav, 90);

const server = await serve(), app = server.url + 'index.html?prikaz=plan', profile = join(temp, 'profil');
const start = (options) => pokreni(profile, wav, options);
const errors = [];
let ctx = await start(), page;
async function open() {
  page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.goto(app);
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11'));
  await waitStorage(page);
}
const ok = (name) => console.log('ok  ', name);
const button = (name, exact = true) => page.getByRole('button', { name, exact });
const phaseIs = (p) => page.waitForFunction((x) => Zvuk13.recorder.status().phase === x, p, { timeout: 10000 });
const recordings = () => page.evaluate(() => ZvukSpremnik.list());
const playing = () => ton(page);
// Bi li preglednik sada pitao prije zatvaranja kartice.
const warns = () => page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })));

try {
  await open();
  await uhvatiZvuk(page);
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Predavanje iz statistike'; storeDoc(d); useDoc(d, 'text'); if (dialog.open) close(); });
  assert.equal(await page.evaluate(() => typeof Zvuk13), 'undefined', 'skupina se ne učitava pri pokretanju');

  // prvo snimanje traži potvrdu dopuštenja; mikrofon se ne dira prije toga
  await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__mic = 0; navigator.mediaDevices.getUserMedia = (c) => { window.__mic++; return g(c); }; });
  await page.locator('#zvuk').click();
  await button('Počni snimati').click();
  await page.getByText('treba ti dopuštenje predavača').waitFor();
  assert.equal(await page.evaluate(() => window.__mic), 0, 'mikrofon prije potvrde');
  await button('Imam dopuštenje, počni snimati').click();
  await phaseIs('snima');
  await page.locator('#zvukTraka > [aria-hidden]').getByText('Snimam zvuk').waitFor();
  await page.locator('#editor').click();
  await page.waitForTimeout(4000);
  await page.keyboard.type('Medijan dijeli niz na pola.');
  // traka se vidi i radi i nad otvorenim prozorom
  for (const f of ['studios', 'settingsMenu', 'home11']) {
    await page.evaluate((n) => window[n](), f); await page.waitForTimeout(150);
    const top = await page.locator('#zvukTraka button', { hasText: 'Zaustavi' }).evaluate((b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; });
    assert.ok(top, f + ': gumb Zaustavi nije na vrhu');
    await page.evaluate(() => close());
  }
  await page.waitForTimeout(3000);
  await button('Zaustavi').click(); await phaseIs('mir');
  let [r] = await recordings();
  assert.deepEqual([r.state, r.parts.length, r.parts[0].start > 0], ['gotova', 1, true]);
  assert.ok(r.parts[0].count >= 3, 'komadi stižu tijekom snimanja: ' + r.parts[0].count);
  assert.equal(await page.locator('#zvukTraka').count(), 0);
  const base = await page.evaluate(() => ({ v: db.version, keys: Object.keys(doc), json: JSON.stringify(payload(doc)) }));
  assert.equal(base.v, 3); assert.ok(!base.keys.some((k) => /zvuk|audio|snim/i.test(k)) && !/zvuk|webm/.test(base.json), 'u zapisu rada nema zvuka');
  ok('snimanje, traka i odvojena baza');

  // slušanje i skok: ton na mjestu t mora odgovarati sekundi snimke
  await page.locator('#zvuk').click(); await button('Slušaj').click();
  await button('Slušaj snimku').click();
  await page.waitForFunction(() => Zvuk13.listening.svirac.state.position > 300);
  for (const t of [5500, 1500, 3500]) {
    await page.evaluate((x) => Zvuk13.listening.svirac.seek(x), t);
    const p = await playing();
    // izmjereni ton daje mjesto u predavanju, uz početni pomak snimača manji od pola sekunde
    const second = (p.hz - 400) / 50; if (chromium) assert.ok(Math.abs(second - Math.floor(p.at)) <= 1.01, `skok na ${t}: ton ${p.hz.toFixed(0)} Hz, vrijeme ${p.at}`);
    assert.ok(p.at * 1000 >= t - 50 && p.at * 1000 < t + 1500, `skok na ${t} završio na ${p.at}`);
  }
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Položaj u snimci');
  await button('Zatvori slušanje').click();
  assert.ok(await page.locator('#player').isVisible());
  ok('slušanje i skok');

  // izvoz: preglednikov dekoder kao neovisna provjera trajanja
  await page.locator('#zvuk').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), button('Izvezi').click()]);
  assert.match(dl.suggestedFilename(), /^Predavanje iz statistike - zvuk \d{4}-\d\d-\d\d\.webm$/);
  const seconds = await page.evaluate(async (a) => (await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(new Uint8Array(a).buffer)).duration, [...readFileSync(await dl.path())]);
  const wall = (r.parts[0].end - r.parts[0].start) / 1000;
  assert.ok(Math.abs(seconds - wall) < .6, `trajanje ${seconds} s, po satu ${wall} s`);
  await page.evaluate(() => close());
  ok('izvoz zvučne datoteke');

  // pad preglednika usred snimanja
  await page.locator('#zvuk').click(); await button('Počni snimati').click(); await phaseIs('snima');
  await page.waitForTimeout(7500);
  assert.ok(await warns(), 'zatvaranje kartice usred snimanja mora pitati');
  await srusi(profile); await ctx.close().catch(() => {}); ctx = await start(); await open();
  await page.locator('#zvukTraka > [aria-hidden]').getByText('Snimanje je bilo prekinuto. Spašeno je 00:0').waitFor();
  [r] = await recordings();
  assert.equal(r.state, 'prekinuta'); assert.ok(r.parts[0].end - r.parts[0].start >= 5500, 'spašeno ' + (r.parts[0].end - r.parts[0].start));
  await page.locator('#zvukTraka').getByRole('button', { name: 'Otvori' }).click();
  await page.getByText('prekinuta, spašena').waitFor();
  const kept = await page.evaluate(async (id) => { const f = ZvukKontejner.dovrsi(await ZvukSpremnik.bytes(id, 0)); return f.ms; }, r.id);
  assert.ok(kept >= 5000, 'spašeni zvuk je čitljiv: ' + kept);
  await page.evaluate(() => close());
  ok('pad preglednika: snimljeno je spašeno');

  // stanka gasi mikrofon, puna pohrana ne prekida snimanje ni ne gubi zvuk
  await page.locator('#zvuk').click(); await button('Počni snimati').click(); await phaseIs('snima'); await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__est = navigator.storage.estimate; window.__full = async () => ({ usage: 10, quota: 11 }); navigator.storage.estimate = window.__full; });
  await button('Stanka').click(); await phaseIs('stanka');
  // stanka: mikrofon je isključen, ali zadnji komad nije stao u bazu, pa zatvaranje kartice mora pitati dok se ne spremi
  await page.locator('#zvukTraka > [aria-hidden]').getByText('dio zvuka je samo u memoriji').waitFor();
  assert.ok(await warns(), 'nespremljen zvuk u stanci: zatvaranje kartice mora pitati');
  await page.evaluate(() => { navigator.storage.estimate = window.__est; return Zvuk13.recorder.retry(); });
  await button('Nastavi').waitFor(); assert.equal(await warns(), false, 'stanka sa spremljenim zvukom ne pita');
  await page.evaluate(() => { navigator.storage.estimate = window.__full; });
  await button('Nastavi').click(); await phaseIs('snima');
  await page.locator('#zvukTraka > [aria-hidden]').getByText('Nema mjesta, zvuk je samo u memoriji').waitFor({ timeout: 45000 });
  await button('Zaustavi').click(); await phaseIs('nespremljeno'); assert.ok(await warns());
  await page.evaluate(() => { navigator.storage.estimate = window.__est; });
  await button('Spremi').click(); await phaseIs('mir'); assert.equal(await warns(), false);
  [r] = await recordings();
  assert.equal(r.parts.length, 2); assert.equal(r.state, 'gotova');
  ok('stanka i puna pohrana');

  // kopije i paket kažu da zvuka nema; brisanje zvuka ostavlja bilješku, trajno brisanje bilješke briše i zvuk
  await page.evaluate(() => lockedCopy8(doc)); await page.getByText('Snimljeni zvuk nije uključen.').waitFor();
  await page.evaluate(() => izvoz12(doc)); await page.getByText('Snimljeni zvuk nije uključen.').waitFor();
  // i puna povijest za nastavnika, na oba puta
  await page.evaluate(() => consent7(doc)); await page.getByText('Snimljeni zvuk nije uključen.').waitFor();
  await page.evaluate(() => share11(doc)); await page.locator('#dialog .shChoice11', { hasText: 'Potpuna reprodukcija' }).click();
  await page.waitForSelector('#dialog .shReview11'); await page.getByText('Snimljeni zvuk nije uključen.').waitFor();
  await page.evaluate(() => close()); await page.locator('#zvuk').click();
  await button('Obriši zvuk').first().click(); await button('Obriši').click();
  await page.waitForFunction(async () => (await ZvukSpremnik.list()).length === 2);
  assert.match(await page.evaluate(() => doc.body), /Medijan/);
  await page.evaluate(async () => { const d = doc; close(); d.trashed = Date.now(); storeDoc(d, false); useDoc(sample); while (pending.size) await new Promise((x) => setTimeout(x, 50)); window.__del = await Bilj13.remove(d); });
  assert.deepEqual([await page.evaluate(() => window.__del), (await recordings()).length], ['ok', 0]);
  ok('brisanje');

  // druga kartica: ne nudi brisanje snimke koja traje; ako je ipak nestane, prva kartica staje i kaže zašto, bez ostataka u bazi
  await page.evaluate(() => { const d = newDoc(false); d.name = 'Dvije kartice'; storeDoc(d); useDoc(d, 'text'); });
  await page.evaluate(() => zvuk13()); await button('Počni snimati').click(); await phaseIs('snima'); await page.waitForTimeout(4000);
  const id = await page.evaluate(() => Zvuk13.recorder.status().id), other = await ctx.newPage();
  other.on('pageerror', (e) => errors.push(e.stack));
  await other.goto(app); await other.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11')); await waitStorage(other);
  await other.evaluate(() => sviZvuk13()); await other.getByText('Snima se u drugoj kartici.').waitFor();
  for (const name of ['Obriši zvuk', 'Izvezi']) assert.equal(await other.getByRole('button', { name, exact: true }).count(), 0, name);
  await other.evaluate((x) => ZvukSpremnik.remove(x), id); await other.close();
  await page.bringToFront(); await phaseIs('mir');
  await page.locator('#zvukTraka > [aria-hidden]').getByText('obrisana u drugoj kartici').waitFor();
  const left = await page.evaluate(() => new Promise((resolve) => { const r = indexedDB.open(ZvukSpremnik.NAME); r.onsuccess = () => { const n = ['snimke', 'dijelovi', 'komadi'].map((s) => r.result.transaction(s).objectStore(s).count()); n[2].onsuccess = () => { r.result.close(); resolve(n.map((q) => q.result)); }; }; }));
  assert.deepEqual(left, [0, 0, 0]);
  await page.locator('#zvukTraka').getByRole('button', { name: 'U redu' }).click(); assert.equal(await page.locator('#zvukTraka').count(), 0);
  ok('brisanje u drugoj kartici');

  // rasporedi
  for (const [width, height] of [[320, 640], [390, 844], [1280, 800], [740, 330]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { const d = newDoc(false); storeDoc(d); useDoc(d, 'both'); if (dialog.open) close(); });
    await page.evaluate(() => zvuk13()); await button('Počni snimati').click(); await phaseIs('snima'); await page.waitForTimeout(700);
    const fits = async (sel, what) => {
      const bad = await page.evaluate((s) => [...document.querySelectorAll(s)].flatMap((n) => [n, ...n.querySelectorAll('button')]).filter((n) => { const b = n.getBoundingClientRect(); return b.left < -.5 || b.right > innerWidth + .5 || b.top < -.5 || b.bottom > innerHeight + .5 || (n.tagName === 'BUTTON' && (b.width < 43.5 || b.height < 43.5)); }).map((n) => n.id || n.textContent), sel);
      assert.deepEqual(bad, [], `${width}: ${what}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: vodoravni pomak`);
    };
    await fits('#zvukTraka', 'traka');
    // platno je prozor stalne visine: traka na vrhu ne smije odrezati njegovo dno
    await page.evaluate(() => boardOpen()); await page.waitForTimeout(500);
    const cut = await page.evaluate(() => { const d = document.querySelector('dialog[open]'), b = d.getBoundingClientRect(); return [...d.querySelectorAll('canvas,button')].filter((n) => { const r = n.getBoundingClientRect(); return r.width && r.height && r.bottom > b.bottom + .5; }).map((n) => n.id || n.className || n.textContent); });
    await page.screenshot({ path: join(out, `zvuk-platno-${width}.png`) });
    assert.deepEqual(cut, [], `${width}: platno odrezano`); await fits('dialog[open] #zvukTraka', 'traka u platnu');
    await page.evaluate(() => close());
    await page.screenshot({ path: join(out, `zvuk-snima-${width}.png`) });
    await button('Zaustavi').click(); await phaseIs('mir');
    await page.evaluate(() => zvuk13()); await button('Slušaj').waitFor();
    await page.screenshot({ path: join(out, `zvuk-prozor-${width}.png`) });
    assert.ok(await page.evaluate(() => dialog.scrollWidth <= dialog.clientWidth), `${width}: vodoravni pomak u prozoru`);
    await button('Slušaj').click(); await page.locator('#zvukPlayer').waitFor(); await fits('#zvukPlayer', 'player');
    await page.screenshot({ path: join(out, `zvuk-slusa-${width}.png`) });
    await button('Zatvori slušanje').click();
  }
  ok('320, 390, 1280 i 740×330');
  assert.deepEqual(errors, []);
} catch (e) {
  await page?.screenshot({ path: join(out, 'zvuk-pad.png') }).catch(() => {});
  console.error(errors); throw e;
} finally { await ctx.close().catch(() => {}); server.stop(); rmSync(temp, { recursive: true, force: true }); }
console.log('zvuk: sve prošlo');
