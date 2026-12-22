#!/usr/bin/env node
// Bilješku sa slikom JPEG na platnu (kakvu će pisati kasnije izdanje) ova inačica otvara, crta i izvozi; sama i dalje piše PNG.
// Uz dodavanje slike piše koliko ih još otprilike stane.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/slike-citanje.mjs
import assert from 'node:assert/strict';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errors = [];
page.setDefaultTimeout(20000); page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(file + '?prikaz=plan'); await waitStorage(page);
const photo = await page.evaluate(async () => {
  if (dialog.open) close();
  const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(0, 0, 400, 300);
  const src = c.toDataURL('image/jpeg', 0.9), d = newDoc(false); d.name = 'JPEG';
  d.board = [{ id: 'f', op: 'add', at: Date.now(), item: { src, kind: 'image', x: 0, y: 0, r: 0, k: 1, w: 200, h: 150 } }];
  useDoc(d, 'ink'); storeDoc(d); while (pending.has(d.id)) await new Promise((r) => setTimeout(r, 20));
  return c.toDataURL('image/png').split(',')[1];
});
await page.reload(); await waitStorage(page);
const r = await page.evaluate(async () => {
  const d = [...docs.values()].find((q) => q.name === 'JPEG');
  if (!d) return { lost: storage11.failed };
  useDoc(d, 'ink'); await warmBoard(d.board);
  const shot = boardShot(d.board, 400), px = Array.from(shot.getContext('2d').getImageData(shot.width / 2, shot.height / 2, 1, 1).data.slice(0, 3));
  await Ucitavanje.treba('studiji', 'veza', 'izvoz', 'pregled');
  izvoz12(d); const boxes = [...document.querySelectorAll('.izList12 input')]; boxes.forEach((b) => b.click());
  const rows = [...document.querySelectorAll('.izList12 input')].length;
  return { px, rows };
});
assert.ok(!('lost' in r), 'bilješka se otvara, a ne ide u karantenu'); assert.ok(r.px[0] > 230 && r.px[1] < 30, 'slika je nacrtana: ' + r.px);
const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#dialog').getByRole('button', { name: 'Spremi paket' }).click()]);
const { readFileSync } = await import('node:fs');
const assets = await page.evaluate(async (b) => { const q = await DucturaPaket.readPackage(new Uint8Array(b)); return [q.ok, q.blocks.flatMap((x) => x.assets.map((a) => [a.name, a.type, a.bytes[0], a.bytes[1]]))]; }, [...readFileSync(await dl.path())]);
assert.equal(assets[0], true);
assert.ok(assets[1].some(([n, t, a, b]) => n === 'slika.jpg' && t === 'image/jpeg' && a === 0xff && b === 0xd8), 'JPEG izlazi kao JPEG: ' + JSON.stringify(assets[1]));
assert.ok(assets[1].filter(([, t]) => t === 'image/png').every(([, , a, b]) => a === 0x89 && b === 0x50), 'PNG je PNG');
// Dodavanje slike piše kao i prije, a panel kaže koliko ih još stane.
await page.evaluate(async () => { close(); const d = newDoc(false); d.name = 'Nova'; useDoc(d, 'ink'); await boardOpen(false); });
const add = () => page.locator('#dialog').getByRole('button', { name: 'Dodaj', exact: false }).first().click();
await add();
const hint = page.locator('.boardPanel [data-mjesto]');
assert.match(await hint.innerText(), /^Stan[eu] još otprilike \d+ fotografij[ae]\.$/);
const before = Number((await hint.innerText()).match(/\d+/)[0]);
assert.ok(before >= 12 && before <= 20, 'procjena za praznu bilješku: ' + before);
await page.locator('.boardPanel input[type=file]').setInputFiles({ name: 'slika.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') });
await page.waitForFunction(() => doc.board?.length === 1);
assert.match(await page.evaluate(() => doc.board[0].item.src.slice(0, 22)), /^data:image\/png;base64,/, 'zapis i dalje sadrži PNG');
// Puna bilješka: poruka to kaže prije nego student odabere sliku.
await page.evaluate(() => { doc.body = '<p>' + 'x'.repeat(1900000) + '</p>'; const one = doc.board[0].item.src; for (let i = 0; i < 21; i++) doc.board.push({ id: 'p' + i, op: 'add', at: Date.now(), item: { ...doc.board[0].item, src: one + 'A'.repeat(2000000) } }); });
await add(); await add().catch(() => {});
assert.match(await hint.innerText(), /više nema mjesta/);
assert.deepEqual(errors, []);
await browser.close();
console.log('slike-citanje: JPEG se čita, piše se PNG, broj fotografija je vidljiv');
