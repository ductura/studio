#!/usr/bin/env node
// Analiza teksta: odbijena izmjena ne smije izgledati spremljeno, nespremljeni tekst ne smije nestati, Poništi drži mjesto na
// stranici, a nekoliko riječi u dugom odlomku bira se tipkovnicom. Svi razgovori su izmišljeni.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kod-granice.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
mkdirSync('test/e2e/out', { recursive: true });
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
  await page.screenshot({ path: 'test/e2e/out/kod-granice-odbijeno.png' });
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
  await box.getByRole('button', { name: 'Poništi promjenu', exact: true }).evaluate((e) => { document.getElementById('dialog').scrollTop = 1500; e.click(); }); await page.waitForTimeout(200);
  assert.equal(await box.locator('.kodSeg').count(), 0); assert.ok(Math.abs(await page.evaluate(() => document.getElementById('dialog').scrollTop) - 1500) < 40);
});
await part('riječi u dugom odlomku biraju se tipkovnicom', async () => {
  await open(3, 80); await page.waitForSelector('.kodP');
  const n = box.getByRole('button', { name: 'Odlomak 2, odaberi cijeli' }); await n.focus();
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Shift+ArrowRight']) await page.keyboard.press(k);
  assert.equal(await box.locator('.kodOn').evaluateAll((l) => l.map((e) => e.textContent).join('')), 'riječ77 riječ78');
  await box.locator('.kodPick .kodChip').first().tap(); assert.equal((await state()).marks, 1);
});
await part('citat iz uklonjenog razgovora ne izlazi ni pod novim nazivom koda', async () => {
  await page.evaluate(() => {
    const K = KodJezgra, s = K.blank(), a = K.addDoc(s, 'Prvi', 'Ana: Nikad nisam platila kaznu na vrijeme.', ['Ana']); K.addDoc(s, 'Drugi', 'Iva: Sve je u redu.', ['Iva']);
    const c = K.addCode(s, 'Nikad nisam platila kaznu').id, i = a.text.indexOf('kaznu'); K.addMark(s, a.id, c, i, i + 5);
    const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); d.strokes.push(Pro10.record('coding', K.lean(s, []), 'a', 1, 'start')); openPro10('coding', d);
  });
  await page.waitForSelector('.kodP'); await hit('Ukloni prijepis'); await hit('Ukloni ga i sve njegove oznake');
  await tab('Kodovi'); await box.locator('.kodRow').first().tap(); await field('Naziv koda').fill('Nikad nisam platila kaznu (strah)'); await field('Naziv koda').blur();
  assert.equal((await state()).docs.length, 1);
  const out = await page.evaluate(() => { const s = doc.strokes.findLast((q) => q.media?.mode === 'coding').media.state; return [s.codes[0].name, s.codes[0].quote, JSON.stringify(KodJezgra.closed(s))]; });
  assert.deepEqual(out.slice(0, 2), ['Nikad nisam platila kaznu (strah)', 1]); assert.doesNotMatch(out[2], /platila/);
  await tab('Izvoz');
  for (const name of ['Knjiga kodova', 'Matrica', 'Preklapanje']) {
    const [file_] = await Promise.all([page.waitForEvent('download'), box.locator('.proTools10').getByRole('button', { name, exact: true }).click()]);
    assert.doesNotMatch(readFileSync(await file_.path(), 'utf8'), /platila/, name);
  }
});
await part('granica povijesti piše u studiju prije nego što se dosegne', async () => {
  await open(3); await tab('Tekst'); assert.equal(await box.locator('.kodSpace').count(), 0);
  await page.evaluate(() => {
    const K = KodJezgra, s = K.blank(); K.addDoc(s, 'Prvi', 'Ana: Sve je u redu.', ['Ana']); for (let i = 0; i < 100; i++) K.addCode(s, 'Kod ' + i).def = 'x'.repeat(1500);
    const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); for (let i = 0; i < 140; i++) d.strokes.push(Pro10.record('coding', K.lean(s, []), 'a', 1, i ? 'change' : 'start')); openPro10('coding', d);
  });
  await page.waitForSelector('.kodSpace'); assert.match(await box.locator('.kodSpace').innerText(), /od 42 MB, pa stane još oko \d+ izmjena/); assert.ok(await inView(box.locator('.kodSpace')));
  await page.screenshot({ path: 'test/e2e/out/kod-granice-povijest.png' });
});
assert.deepEqual(errors, []);
await browser.close();
console.log(failed ? 'PALO: ' + failed : 'OK'); process.exit(failed ? 1 : 0);
