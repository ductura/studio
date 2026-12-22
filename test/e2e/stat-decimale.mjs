// Statistika: brojevi s decimalnom točkom pri upisu, lijepljenju i uvozu. Dvosmisleno "1.234" uvijek se javlja i može se
// jednim dodirom pročitati drukčije. Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/stat-decimale.mjs
import assert from 'node:assert/strict';
import { launch, file, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch(), context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(file + '?prikaz=plan'); await waitStorage(page); await page.evaluate(() => startPro10('stats'));
const box = page.locator('#dialog'), press = (name) => box.getByRole('button', { name, exact: true }).first().click();
const values = (j) => page.evaluate((k) => doc.strokes.filter((s) => s.media?.mode === 'stats').at(-1).media.state.vars[k].x.filter((v) => v !== null), j);
const cell = (v, row) => box.getByLabel(`Varijabla ${v}, redak ${row}`, { exact: true });
const type = async (v, row, text) => { await cell(v, row).fill(text); await cell(v, row).press('Tab'); };
await press('Podaci'); await press('Prazna tablica');

// Upis: nula na početku je uvijek decimala i bez poruke.
await type(1, 1, '0.125'); await type(1, 2, '0.250');
assert.deepEqual(await values(0), [0.125, 0.25]);
// Sam "2.718" u praznom stupcu: decimalna točka, javljeno, i jednim dodirom tisuće.
await type(2, 1, '2.718');
assert.deepEqual(await values(1), [2.718]);
assert.match(await box.innerText(), /„2\.718” pročitano je kao 2,718/);
await press('Čitaj kao 2718'); assert.deepEqual(await values(1), [2718]);
await type(2, 2, '1.500'); assert.deepEqual(await values(1), [2718, 1500], 'izbor vrijedi i za sljedeći upis u stupac');

// Lijepljenje u tablicu.
await cell(1, 3).evaluate((e) => { const t = new DataTransfer(); t.setData('text/plain', '1.234\n0.5\n'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); });
assert.deepEqual(await values(0), [0.125, 0.25, 1.234, 0.5]);

// Uvoz: decimalni zarez u drugom stupcu ne kvari decimale s točkom.
const paste = async (text) => { await press('Uvezi ili zalijepi'); await box.locator('.statPaste').fill(text); await page.waitForFunction(() => /redak|retka|redaka/.test(document.querySelector('#dialog .statPreview')?.textContent || '')); };
await paste('x;y\n0.125;1,5\n0.250;2,5'); await press('Zamijeni podatke');
assert.deepEqual([await values(0), await values(1)], [[0.125, 0.25], [1.5, 2.5]]);
// Uvoz bez traga: pregled kaže kako čita i mijenja cijeli stupac.
await paste('vrijeme\n1.250\n2.400');
assert.match(await box.innerText(), /„vrijeme”: „1\.250” čita se kao 1,25 \(i još 1\)/);
await press('Čitaj kao 1250'); await page.waitForFunction(() => /čita se kao 1250/.test(document.getElementById('dialog').innerText));
await press('Zamijeni podatke'); assert.deepEqual(await values(0), [1250, 2400]);
// I nakon uvoza izbor se može vratiti.
await press('Čitaj kao 1,25'); assert.deepEqual(await values(0), [1.25, 2.4]);
assert.equal(await box.evaluate((d) => d.scrollWidth - d.clientWidth), 0, 'bez vodoravnog pomaka na 390 px');
assert.deepEqual(errors, []);
await browser.close();
console.log('stat-decimale: prošlo');
