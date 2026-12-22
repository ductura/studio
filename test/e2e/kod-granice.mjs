#!/usr/bin/env node
// Analiza teksta: odbijena izmjena ne smije izgledati spremljeno, nespremljeni tekst ne smije nestati, Poništi drži mjesto na
// stranici, a nekoliko riječi u dugom odlomku bira se tipkovnicom. Svi razgovori su izmišljeni.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kod-granice.mjs
import assert from 'node:assert/strict';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e)));
const box = page.locator('#dialog'), hit = (n) => box.getByRole('button', { name: n, exact: true }).first().tap(), field = (n) => box.getByLabel(n, { exact: true });
const tab = (n) => box.locator('.kodTabs').getByRole('button', { name: n, exact: true }).tap(), add = () => box.locator('.proTools10').getByRole('button', { name: 'Dodaj prijepis', exact: true }).tap();
const state = () => page.evaluate(() => { const l = doc.strokes.filter((s) => s.media?.mode === 'coding').map((s) => s.media.state), s = KodJezgra.whole(l.at(-1), l); return { steps: l.length, docs: s.docs.map((d) => d.name), marks: s.marks.length, text: s.docs.map((d) => d.text).join('\n') }; });
const alarm = () => box.locator('.kodAlert');
const inView = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1; });
await page.goto(file + '?prikaz=plan'); await waitStorage(page);
await page.evaluate(() => Ucitavanje.treba('kodiranje'));
const open = (paragraphs, words = 12) => page.evaluate(([n, w]) => {
  const K = KodJezgra, s = K.blank(); K.addDoc(s, 'Dugi', Array.from({ length: n }, (_, i) => (i % 2 ? 'Ana: ' : 'Pita: ') + Array.from({ length: w }, (_, k) => 'riječ' + k).join(' ') + '.').join('\n'), ['Pita', 'Ana'], ['Pita']);
  K.addCode(s, 'Kod A'); const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); d.strokes.push(Pro10.record('coding', K.lean(s, []), 'a', 1, 'start')); openPro10('coding', d);
}, [paragraphs, words]);
let failed = 0;
async function part(name, run) { try { await run(); console.log('ok ', name); } catch (e) { failed++; console.error('PAD', name, e.message); } }

await part('puna povijest: ništa ne izgleda spremljeno, upisano ostaje, poruka je na zaslonu', async () => {
  await open(120); await page.waitForSelector('.kodP');
  await page.evaluate(() => { window.realSize = Compact11.size; Compact11.size = () => 5e7; });
  const before = await state();
  await box.getByRole('button', { name: 'Odlomak 40, odaberi cijeli' }).tap(); await box.locator('.kodPick .kodChip').first().tap();
  assert.equal(await box.locator('.kodSeg').count(), 0, 'ulomak se ne smije prikazati kao kodiran');
  assert.match(await alarm().innerText(), /nije spremljena/); assert.ok(await inView(alarm()), 'poruka nije na zaslonu');
  await field('Novi kod').fill('Upisani kod'); await hit('Dodaj i kodiraj'); assert.equal(await field('Novi kod').inputValue(), 'Upisani kod');
  await hit('Dodaj prijepis'); await field('Zalijepi prijepis').fill('Ivo: Novi razgovor.\nIvo: Kraj.'); await page.waitForTimeout(400); await add();
  assert.equal(await field('Zalijepi prijepis').inputValue(), 'Ivo: Novi razgovor.\nIvo: Kraj.'); assert.doesNotMatch(await box.innerText(), /Prijepis je dodan/); assert.ok(await inView(alarm()));
  await hit('Odustani'); await hit('Uredi tekst'); await field('Tekst prijepisa').fill('Ana: Novi tekst.'); await hit('Spremi tekst');
  assert.equal(await field('Tekst prijepisa').inputValue(), 'Ana: Novi tekst.'); assert.doesNotMatch(await box.innerText(), /Tekst je spremljen/); assert.ok(await inView(alarm()));
  assert.deepEqual(await state(), before);
  await page.evaluate(() => { Compact11.size = window.realSize; }); await hit('Spremi tekst'); assert.match((await state()).text, /^Novi tekst\.$/); assert.equal(await alarm().count(), 0);
});
await part('nespremljeni tekst ostaje kad se promijeni kartica', async () => {
  await open(3); await page.waitForSelector('.kodP');
  await hit('Uredi tekst'); await field('Tekst prijepisa').fill('Ana: Pola ispravka.'); await tab('Kodovi'); await tab('Tekst');
  assert.equal(await field('Tekst prijepisa').inputValue(), 'Ana: Pola ispravka.');
  await hit('Odustani'); await hit('Uredi tekst'); assert.match(await field('Tekst prijepisa').inputValue(), /^Pita: riječ0/);
});
await part('Poništi ostavlja stranicu na istom mjestu', async () => {
  await open(60); await page.waitForSelector('.kodP');
  await box.getByRole('button', { name: 'Odlomak 30, odaberi cijeli' }).tap(); await box.locator('.kodPick .kodChip').first().tap(); await page.waitForTimeout(200);
  await box.getByRole('button', { name: 'Poništi', exact: true }).evaluate((e) => { document.getElementById('dialog').scrollTop = 1500; e.click(); }); await page.waitForTimeout(200);
  assert.equal(await box.locator('.kodSeg').count(), 0); assert.ok(Math.abs(await page.evaluate(() => document.getElementById('dialog').scrollTop) - 1500) < 40);
});
await part('riječi u dugom odlomku biraju se tipkovnicom', async () => {
  await open(3, 80); await page.waitForSelector('.kodP');
  const n = box.getByRole('button', { name: 'Odlomak 2, odaberi cijeli' }); await n.focus();
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Shift+ArrowRight']) await page.keyboard.press(k);
  assert.equal(await box.locator('.kodOn').evaluateAll((l) => l.map((e) => e.textContent).join('')), 'riječ77 riječ78');
  await box.locator('.kodPick .kodChip').first().tap(); assert.equal((await state()).marks, 1);
});
assert.deepEqual(errors, []);
await browser.close();
console.log(failed ? 'PALO: ' + failed : 'OK'); process.exit(failed ? 1 : 0);
