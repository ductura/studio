import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ bypassCSP: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7500);
  await page.goto(new URL('../../dist/ductura-studio.html?primjer=kuca', import.meta.url).href);
  await page.waitForFunction("typeof storage11!=='undefined'&&storage11.status!=='loading'");
  await page.evaluate('bridge10()');
  const button = name => page.locator('#contents').getByRole('button', { name, exact: true });
  await button('Primjer').click();
  const range = page.getByLabel('Verzija vanjskog projekta');
  await range.evaluate(el => { el.value = '2'; el.dispatchEvent(new Event('input')); });
  await button('Prethodna promjena').click();
  assert.equal(await range.inputValue(), '1');
  await button('Sljedeća promjena').click();
  assert.equal(await range.inputValue(), '2');
  await page.evaluate(async () => {
    const blob = await Devices8.wrap(new TextEncoder().encode('test'), '2'.repeat(20));
    await inspectCopy8(new File([blob], 'moja.dkopija'));
  });
  await button('Otvori šifriranu kopiju').click();
  assert.match(await page.locator('#contents').textContent(), /moja\.dkopija/);
  const pin = page.getByLabel('Kod prijenosa');
  await pin.fill('3'.repeat(20));
  await button('Otvori na ovom uređaju').click();
  await page.waitForFunction("!document.querySelector('#contents input[type=password]').disabled");
  assert.doesNotMatch(await page.locator('#contents').textContent(), /Odaberi datoteku kopije/);
  await page.getByLabel('Šifrirana datoteka').setInputFiles({ name: 'nova.dkopija', mimeType: 'application/octet-stream', buffer: Buffer.from('test') });
  assert.equal(await pin.inputValue(), '');
  assert.doesNotMatch(await page.locator('#contents').textContent(), /moja\.dkopija/);
  console.log('Connect i prijenos OK');
} finally { await browser.close(); }
