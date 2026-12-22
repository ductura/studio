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
  // I uz uključene podatke: riječi uklonjenog razgovora ne idu ni u tablici ni u kopiji rada.
  const data = () => box.getByLabel('Uključi podatke (odgovori će biti vidljivi primatelju)');
  await tab('Izvoz'); assert.match(await box.innerText(), /Citati kraći od četiri riječi iz uklonjenih prijepisa ne prepoznaju se/); await data().check();
  const [csvFile] = await Promise.all([page.waitForEvent('download'), box.locator('.proTools10').getByRole('button', { name: 'Knjiga kodova', exact: true }).click()]);
  assert.doesNotMatch(readFileSync(await csvFile.path(), 'utf8'), /platila/);
  const copy = await page.evaluate(async () => JSON.stringify((await Pro10.withData(doc)).strokes.map((q) => q.media.state)));
  assert.doesNotMatch(copy, /platila/); assert.match(copy, /Sve je u redu/); await data().uncheck();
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
  await page.waitForSelector('.kodSpace'); assert.match(await box.locator('.kodSpace').innerText(), /od 42 MB, pa stane još najviše oko \d+ izmjena/); assert.ok(await inView(box.locator('.kodSpace')));
  await page.screenshot({ path: 'test/e2e/out/kod-granice-povijest.png' });
});
const two = () => page.evaluate(() => {
  const K = KodJezgra, s = K.blank(), a = K.addDoc(s, 'Prvi', 'Ana: Ana radi u luci danas.\nAna: Kraj priče.', ['Ana']), b = K.addDoc(s, 'Drugi', 'Iva: Ana je moja susjeda.', ['Iva']);
  const c = K.addCode(s, 'Posao').id; for (const [q, w] of [[a, 'radi'], [b, 'susjeda']]) { const i = q.text.indexOf(w); K.addMark(s, q.id, c, i, i + w.length); }
  const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); d.strokes.push(Pro10.record('coding', K.lean(s, []), 'a', 1, 'start')); openPro10('coding', d);
});
const head = (name) => box.getByRole('button', { name, exact: true }).first().click();
const draftText = 'Ana: Ana radi u luci danas.\nAna: Upisano.', passage = (n) => box.getByRole('button', { name: 'Otvori u tekstu', exact: true }).nth(n).tap();
await part('nespremljeni nacrt: Poništi ga ne briše, a zamjena imena ga čeka', async () => {
  await two(); await tab('Tekst'); await page.waitForSelector('.kodP'); await hit('Uredi tekst'); await field('Tekst prijepisa').fill(draftText);
  await tab('Kodovi'); await field('Novi kod').fill('Drugi kod'); await hit('Dodaj kod'); await head('Poništi promjenu'); await tab('Tekst');
  assert.equal(await field('Tekst prijepisa').inputValue(), draftText);
  await tab('Ulomci'); await passage(0); assert.equal(await field('Tekst prijepisa').inputValue(), draftText); assert.match(await alarm().innerText(), /spremi ili odbaci/);
  const replace = async () => { await hit('Zamijeni imena'); await field('Ime, mjesto ili ustanova').fill('Ana'); await field('Pseudonim').fill('Osoba 1'); await hit('Pronađi oblike'); await hit('Zamijeni označeno'); };
  await tab('Ulomci'); await passage(1); await replace();
  assert.match(await alarm().innerText(), /„Prvi”/); assert.ok(await inView(alarm())); assert.match((await state()).text, /Ana je moja susjeda/);
  await hit('Natrag na tekst'); await tab('Ulomci'); await passage(0); await hit('Odustani');
  await tab('Ulomci'); await passage(1); await replace(); assert.doesNotMatch((await state()).text, /\bAna\b/);
  await hit('Natrag na tekst'); await box.getByLabel('Prijepis', { exact: true }).selectOption({ label: 'Prvi' }); await hit('Uredi tekst'); assert.doesNotMatch(await field('Tekst prijepisa').inputValue(), /\bAna\b/);
});
await part('spajanje predugih definicija odbija se porukom na zaslonu', async () => {
  await two(); await page.evaluate(() => { const K = KodJezgra, l = doc.strokes.filter((q) => q.media?.mode === 'coding').map((q) => q.media.state), s = structuredClone(K.whole(l.at(-1), l)); s.codes[0].def = 'x'.repeat(900); K.addCode(s, 'Drugi').def = 'y'.repeat(900); doc.strokes.push(Pro10.record('coding', K.lean(s, l), 'b', 1)); openPro10('coding', doc); });
  await tab('Kodovi'); await box.locator('.kodRow').first().tap(); await hit('Spoji');
  assert.match(await alarm().innerText(), /dulje od 1500/); assert.ok(await inView(alarm())); assert.equal(await box.locator('.kodRow').count(), 2);
});
await part('poruka o uklonjenim ulomcima je na zaslonu', async () => {
  await open(120); await tab('Tekst'); await page.waitForSelector('.kodP');
  await box.getByRole('button', { name: 'Odlomak 1, odaberi cijeli' }).tap(); await box.locator('.kodPick .kodChip').first().tap();
  await hit('Uredi tekst'); await field('Tekst prijepisa').fill('Pita: Nešto sasvim drugo.\n'.repeat(120)); await hit('Spremi tekst');
  assert.match(await alarm().innerText(), /Uklonjeno je 1 mjesto kodiranja/); assert.ok(await inView(alarm()));
});
await part('na granici povijesti Poništi kaže da nije spremljeno', async () => {
  await open(60); await tab('Tekst'); await page.waitForSelector('.kodP');
  await box.getByRole('button', { name: 'Odlomak 1, odaberi cijeli' }).tap(); await box.locator('.kodPick .kodChip').first().tap();
  await page.evaluate(() => { window.realSize = Compact11.size; Compact11.size = () => 5e7; });
  const y = await page.evaluate(() => { const d = document.getElementById('dialog'); d.scrollTop = 300; return d.scrollTop; });
  await box.getByRole('button', { name: 'Poništi promjenu', exact: true }).evaluate((e) => e.click()); assert.equal(await page.evaluate(() => document.getElementById('dialog').scrollTop), y, 'student ostaje na mjestu');
  assert.match(await alarm().innerText(), /Poništavanje nije spremljeno/); assert.ok(await inView(alarm()));
  await page.evaluate(() => { Compact11.size = window.realSize; });
});
await part('Poništi ponovno označi naziv koji je citat', async () => {
  await page.evaluate(() => {
    const K = KodJezgra, s = K.blank(); K.addDoc(s, 'Prvi', 'Ana: Nikad nisam platila kaznu na vrijeme.', ['Ana']); K.addCode(s, 'Nikad nisam platila kaznu');
    const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); const a = K.lean(s, []), t = structuredClone(s); t.pic = 1;
    d.strokes.push(Pro10.record('coding', a, 'a', 1, 'start'), Pro10.record('coding', K.lean(t, [a]), 'b', 1)); openPro10('coding', d);
  });
  await head('Poništi promjenu');
  assert.equal(await page.evaluate(() => doc.strokes.findLast((q) => q.media?.mode === 'coding').media.state.codes[0].quote), 1);
});
const reopen = async () => { await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#dialog').open); await page.evaluate(() => openPro10('coding', doc)); await page.waitForSelector('#dialog .kodTabs'); };
const pick = (label) => box.getByLabel('Prijepis', { exact: true }).selectOption({ label });
await part('svaki prijepis ima svoj nacrt, a upisano ostaje kad se studio odmah zatvori', async () => {
  await two(); await tab('Tekst'); await page.waitForSelector('.kodP'); await hit('Uredi tekst'); await field('Tekst prijepisa').fill('Ana: PRVI NACRT.');
  await tab('Ulomci'); await box.getByRole('button', { name: 'Otvori u tekstu', exact: true }).nth(1).tap(); await hit('Uredi tekst'); await field('Tekst prijepisa').fill('Iva: DRUGI NACRT.');
  await reopen(); await tab('Tekst'); assert.equal(await field('Tekst prijepisa').inputValue(), 'Iva: DRUGI NACRT.'); await hit('Odustani');
  await pick('Prvi'); assert.equal(await field('Tekst prijepisa').inputValue(), 'Ana: PRVI NACRT.'); await hit('Odustani');
  await hit('Dodaj prijepis'); await field('Zalijepi prijepis').fill('Ivo: Zalijepljeno.'); await field('Naziv prijepisa').fill('Treći'); await reopen(); await hit('Dodaj prijepis');
  assert.equal(await field('Zalijepi prijepis').inputValue(), 'Ivo: Zalijepljeno.'); assert.equal(await field('Naziv prijepisa').inputValue(), 'Treći'); await hit('Odustani');
  await field('Naziv').fill('Prvi razgovor'); await field('Naziv').blur(); await field('Bilješka uz prijepis').fill('Zapisano pa odmah zatvoreno.'); await reopen();
  assert.equal(await field('Naziv').inputValue(), 'Prvi razgovor'); assert.equal(await field('Bilješka uz prijepis').inputValue(), 'Zapisano pa odmah zatvoreno.');
});
await part('uz uključene podatke ni naziv govornika ne nosi citat uklonjenog razgovora', async () => {
  await page.evaluate(() => {
    const K = KodJezgra, s = K.blank(); K.addDoc(s, 'Prvi', 'Ana: Nikad nisam platila kaznu na vrijeme.', ['Ana']); const b = K.addDoc(s, 'Drugi', 'Iva: Sve je u redu.', ['Iva']);
    b.speakers[0].n = 'Nikad nisam platila kaznu'; const c = K.addCode(s, 'Kod').id; K.addMark(s, b.id, c, 5, 8);
    const d = newDoc(false); d.studio = 'coding'; useDoc(d, 'ink'); storeDoc(d); d.strokes.push(Pro10.record('coding', K.lean(s, []), 'a', 1, 'start')); openPro10('coding', d);
  });
  await page.waitForSelector('.kodP'); await hit('Ukloni prijepis'); await hit('Ukloni ga i sve njegove oznake'); await tab('Izvoz');
  await box.getByLabel('Uključi podatke (odgovori će biti vidljivi primatelju)').check();
  const [csvFile] = await Promise.all([page.waitForEvent('download'), box.locator('.proTools10').getByRole('button', { name: 'Ulomci', exact: true }).click()]);
  const text = readFileSync(await csvFile.path(), 'utf8'); assert.match(text, /Sve|odlomak 1/); assert.doesNotMatch(text, /platila/);
});
await part('nešifrirana kopija za dijeljenje kaže što ide kad su podaci uključeni', async () => {
  await two(); await page.keyboard.press('Escape'); await page.evaluate(() => plainCopy8(doc, () => {}, () => {}));
  assert.match(await box.innerText(), /Analiza teksta ide bez prijepisa/); await box.getByLabel('Uključi podatke (odgovori će biti vidljivi primatelju)').check();
  assert.match(await box.innerText(), /Uključeni su prijepisi iz Analize teksta/); assert.doesNotMatch(await box.innerText(), /ide bez prijepisa/);
});
assert.deepEqual(errors, []);
await browser.close();
console.log(failed ? 'PALO: ' + failed : 'OK'); process.exit(failed ? 1 : 0);
