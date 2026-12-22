#!/usr/bin/env node
// Tipkovnica koja sastavlja slova (Android, diktiranje, japanski): napisana riječ mora biti u zapisu bilješke odmah kad je
// potvrđena, i kad student usred riječi dodirne drugo mjesto ili izađe iz aplikacije. Sastavljanje šalje CDP, pa samo Chromium.
// Pokretanje: npm run build && CHROME=/put/do/chrome node test/e2e/sastavljanje.mjs
import { launch, file, waitStorage } from './podaci-pomocno.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
let failed = 0;
async function slucaj(naziv, korak, ocekivano, vrste) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(file);
    await waitStorage(page);
    // „Prvi koraci” otvore se tek nakon učitavanja zapisa: prvo ih dočekaj, zatvori i pusti povijest preglednika da se smiri.
    await page.waitForFunction(() => dialog.open, null, { timeout: 8000 });
    await page.evaluate(() => close());
    await page.waitForFunction(() => !dialog.open && Ux13.povijest().pending === 0 && Ux13.povijest().real === 0, null, { timeout: 8000 });
    await page.evaluate(() => useDoc(newDoc(false), 'write'));
    const cdp = await ctx.newCDPSession(page);
    const pisi = (text) => cdp.send('Input.insertText', { text });
    const sastavi = async (t) => { for (let i = 1; i <= t.length; i++) await cdp.send('Input.imeSetComposition', { text: t.slice(0, i), selectionStart: i, selectionEnd: i }); };
    await page.locator('#editor').click({ timeout: 8000 });
    await korak({ page, pisi, sastavi });
    // Zapis je isti kao tekst na zaslonu, a koraci povijesti ga točno sastavljaju.
    const r = await page.evaluate(() => ({ body: doc.body, vidi: Rich.stored(Draft.clean(document.querySelector('#editor'))), koraci: doc.edits.reduce((s, e) => Draft.apply(s, e), ''), vrste: doc.edits.map((e) => e.kind) }));
    assert.equal(r.body, ocekivano); assert.equal(r.vidi, ocekivano); assert.equal(r.koraci, ocekivano);
    if (vrste) assert.deepEqual(r.vrste, vrste);
    assert.deepEqual(errors, []);
    console.log('ok   ' + naziv);
  } catch (e) { failed++; console.error(`FAIL ${naziv}:`, e.message.slice(0, 1500)); }
  await ctx.close();
}
await slucaj('potvrđena riječ', async ({ pisi, sastavi }) => { await sastavi('Čaša'); await pisi('Čaša'); }, '<p>Čaša</p>', ['composition']);
await slucaj('dvije riječi i zamjena prijedlogom', async ({ page, pisi, sastavi }) => { await sastavi('žut'); await pisi('žute'); await page.keyboard.type(' '); await sastavi('đaci'); await pisi('đaci'); }, '<p>žute đaci</p>', ['composition', 'insertText', 'composition']);
await slucaj('dodir na Skicu usred riječi', async ({ page, pisi, sastavi }) => { await pisi('prvo '); await sastavi('nedovršeno'); await page.locator('#modes button', { hasText: 'Skica' }).click(); }, '<p>prvo nedovršeno</p>');
await slucaj('izlazak iz aplikacije usred riječi', async ({ page, pisi, sastavi }) => {
  await pisi('prvo '); await sastavi('nedovr');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await page.evaluate(() => doc.body), '<p>prvo nedovr</p>', 'riječ nije zapisana pri izlasku');
  await page.evaluate(() => { delete document.hidden; });
  await sastavi('nedovršeno'); await pisi('nedovršeno');
}, '<p>prvo nedovršeno</p>');
// Naredba usred riječi ne pomiče fokus i može prekinuti sastavljanje bez događaja compositionend: ono što se tipka poslije
// mora se i dalje zapisivati, a poništavanje vraća riječ kao zaseban korak. Ako sastavljanje još traje, `dalje` zamijeni nedovršenu riječ.
const naredba = (sel) => (page) => page.locator(sel).click();
for (const [naziv, korak, ocekivano] of [
  ['poništi', naredba('#undoText'), '<p>prvo dalje</p>'],
  ['Ctrl+Z', (page) => page.keyboard.press('Control+z'), '<p>prvo dalje</p>'],
  ['podebljano', naredba('#format [data-cmd=bold]'), '<p>prvo dalje</p>'],
  ['popis', naredba('#format [data-cmd=insertUnorderedList]'), '<ul><li>prvo nedovrdalje</li></ul>'],
  ['citat', naredba('#quote'), '<blockquote>prvo nedovrdalje</blockquote>'],
  ['lijepljenje', (page) => page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'umetak'); document.querySelector('#editor').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }), '<p>prvo daljeumetak</p>'],
]) await slucaj(`${naziv} usred riječi, zatim tipkanje`, async ({ page, pisi, sastavi }) => { await pisi('prvo '); await sastavi('nedovr'); await korak(page); await pisi('dalje'); }, ocekivano);
await slucaj('poništi i ponovi usred riječi', async ({ page, pisi, sastavi }) => { await pisi('prvo '); await sastavi('nedovr'); await page.click('#undoText'); assert.equal(await page.evaluate(() => doc.body), '<p>prvo </p>'); await page.click('#redoText'); }, '<p>prvo nedovr</p>');
await slucaj('nova bilješka usred riječi', async ({ page, pisi, sastavi }) => {
  await pisi('prvo '); await sastavi('nedovr');
  const prva = await page.evaluate(() => { const id = doc.id; useDoc(newDoc(false), 'write'); return id; });
  assert.equal(await page.evaluate((id) => docs.get(id).body, prva), '<p>prvo nedovr</p>', 'riječ je ostala u prvoj bilješci');
  await page.evaluate(() => document.querySelector('#editor').focus()); await pisi('druga');
}, '<p>druga</p>');
// Druga kartica je preuzela rad i spremila noviju inačicu: riječ iz ove kartice ne smije vratiti stari objekt.
for (const [naziv, samoCitanje] of [['novija inačica rada usred riječi', false], ['rad samo za čitanje usred riječi', true]])
  await slucaj(naziv, async ({ page, pisi, sastavi }) => {
    await pisi('prvo '); await sastavi('nedovr');
    const r = await page.evaluate((samoCitanje) => {
      const stari = doc, novi = structuredClone(doc), pravo = Kartice13.readOnly; novi.body = '<p>novije</p>'; novi.edits = [Draft.delta('', novi.body, Date.now(), 'typing')];
      if (samoCitanje) Kartice13.readOnly = () => true; else docs.set(novi.id, novi);
      document.querySelector('#editor').blur(); const zapis = stari.body; docs.set(novi.id, novi); useDoc(novi, 'write'); Kartice13.readOnly = pravo;
      return { zapis, ostao: docs.get(novi.id) === novi };
    }, samoCitanje);
    assert.deepEqual(r, { zapis: '<p>prvo </p>', ostao: true });
  }, '<p>novije</p>');
await browser.close();
if (failed) process.exit(1);
console.log('sastavljanje: svaka riječ je zapisana');
