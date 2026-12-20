// CHROME=/usr/bin/google-chrome node test/e2e/replay-object.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ bypassCSP: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(new URL('../../dist/ductura-studio.html?primjer=kuca', import.meta.url).href);
  await page.getByRole('button', { name: 'Reprodukcija', exact: true }).first().click();
  await page.locator('.rMarks11').waitFor();
  await page.evaluate(async () => {
    const item = { kind: 'text', x: 0, y: 0, w: 140, h: 42, k: 1, r: 0, text: 'Nacrt', color: '#f4efe4' };
    await replay11({ name: 'Primjer', board: [
      { id: 'a', at: 1, op: 'add', item },
      { id: 'b', at: 2, op: 'add', item: { ...item, y: 100 } },
      { id: 'a', at: 3, op: 'move', item: { x: 30, y: 0, k: 1, r: 0 } },
      { id: 'a', at: 4, op: 'drop' },
    ], bookmarks: [{ name: 'Početak', at: 1 }] });
  });
  const select = page.getByRole('combobox', { name: 'Objekti i oznake na platnu' });
  const count = page.locator('.rCounter11');
  for (const [width, height] of [[1440, 900], [768, 1024], [375, 812]]) {
    await page.setViewportSize({ width, height });
    assert.equal(await select.locator('optgroup[label="Uklonjeni objekti"] option').getAttribute('value'), 'object:a');
    await select.selectOption('object:a');
    assert.equal(await count.textContent(), '1 / 3');
    await page.getByRole('dialog').getByRole('button', { name: 'Pokreni reprodukciju' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Pokreni reprodukciju' }).waitFor();
    assert.equal(await count.textContent(), '3 / 3');
    assert.match(await page.locator('.rCaption11 h3').textContent(), /Uklanjanje/);
    await page.getByRole('dialog').getByRole('button', { name: 'Poništi odabir' }).click();
    assert.equal(await count.textContent(), '4 / 4');
    await select.selectOption('object:b');
    assert.equal(await count.textContent(), '1 / 1');
    await select.selectOption('1');
    assert.equal(await count.textContent(), '1 / 4');
    assert.deepEqual(errors, []);
    console.log('ok', width, height);
  }
} finally {
  await browser.close();
}
