// Poslije npm run build pokreni node test/e2e/izvoz-obrana.mjs
// Izvezena obrana nosi viewDefense kao tekst i radi bez globala iz js/main.js: ikone se grade u samom prikazu (P-003).
import assert from 'node:assert/strict';
import { launch, serve, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
const server = await serve();
try {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
  const app = await ctx.newPage();
  await app.goto(server.url + 'index.html');
  await waitStorage(app);
  await app.evaluate(() => sampleDefense8());
  await app.waitForFunction(() => typeof Defense8 !== 'undefined' && typeof viewDefense === 'function', null, { timeout: 10000 });
  const html = await app.evaluate(() => Defense8.html({
    id: 'izvoz-1', title: 'Probna obrana',
    slides: [{ label: 'Prva', text: 'Prvi tekst', png: '' }, { label: 'Druga', text: 'Drugi tekst', png: '' }],
  }, viewDefense));
  assert.ok(html.includes('createElementNS'), 'izvezeni prikaz gradi ikone sam');
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setContent(html);
  await page.waitForFunction(() => !!document.querySelector('main').shadowRoot?.querySelector('.controls button svg path'), null, { timeout: 10000 });
  const dump = () => page.evaluate(() => {
    const root = document.querySelector('main').shadowRoot;
    const icons = [...root.querySelectorAll('svg')];
    return { count: icons.length, empty: icons.filter((s) => !s.querySelector('path,rect') || s.namespaceURI !== 'http://www.w3.org/2000/svg').length, brand: !!root.querySelector('.brand svg'), divider: !!root.querySelector('.divider b svg'), brandText: root.querySelector('.brand strong')?.textContent };
  });
  const before = await dump();
  assert.ok(before.count >= 5, 'ikone su prisutne: ' + before.count);
  assert.equal(before.empty, 0);
  assert.ok(before.brand && before.divider);
  assert.equal(before.brandText, 'Ductura');
  const playPath = () => page.evaluate(() => document.querySelector('main').shadowRoot.querySelector('.controls button[aria-label$="obranu"] svg path').getAttribute('d'));
  const first = await playPath();
  await page.locator('main').locator('button[aria-label="Pokreni obranu"]').first().click();
  const second = await playPath();
  assert.notEqual(first, second, 'ikona se mijenja pri reprodukciji');
  await page.locator('main').locator('button[aria-label="Pauziraj obranu"]').first().click();
  assert.equal(await playPath(), first);
  assert.deepEqual(errors, []);
  console.log('izvoz-obrana OK: ' + before.count + ' ikona u izvezenom prikazu');
} finally {
  await browser.close();
  server.stop();
}
