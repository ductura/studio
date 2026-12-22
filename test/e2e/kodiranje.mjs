#!/usr/bin/env node
// Analiza teksta u pregledniku, pravim dodirima ili mišem: vlastiti prijepis, odabir riječi, preklapanje kodova, knjiga kodova,
// uređivanje teksta uz kodove na istim riječima, pseudonimi, spajanje i razdvajanje s poništavanjem, drugi koder, izvoz, bilješka i
// ponovno otvaranje. Razgovori su izmišljeni. Na svakoj veličini provjerava i širinu, veličinu ciljeva, kontrast i gumb Natrag.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kodiranje.mjs [širina]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, file, out, waitStorage } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const TEXT = 'Ispitivač: Kako je na odjelu?\nPetra: Noću smo dvije na trideset pacijenata.\nPetra: Kolegica Petri pomaže kad može.\nIspitivač: Što te drži?\nPetra: Pacijenti, a i dobra ekipa.';
const browser = await launch(), sizes = [[320, 640], [390, 844], [667, 280], [844, 390], [1280, 800]].filter(([w]) => !process.argv[2] || String(w) === process.argv[2]);
let failed = 0;
for (const [width, height] of sizes) {
  const phone = width < 1000, errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, acceptDownloads: true }), page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const box = page.locator('#dialog'), press = (l) => (phone ? l.tap() : l.click()), name = (n) => box.getByRole('button', { name: n, exact: true }).first(), hit = (n) => press(name(n)), field = (n) => box.getByLabel(n, { exact: true });
  const tab = (n) => press(box.locator('.kodTabs').getByRole('button', { name: n, exact: true }));
  const state = () => page.evaluate(() => { const l = (window.reopened || doc).strokes.filter((s) => s.media?.mode === 'coding').map((s) => s.media.state); return JSON.parse(JSON.stringify(KodJezgra.whole(l.at(-1), l))); });
  const marked = async () => { const s = await state(); return s.marks.map((m) => [s.codes.find((c) => c.id === m.c).name, s.docs.find((d) => d.id === m.d).text.slice(m.a, m.b), m.by]); };
  // Točka na sredini riječi; dodir ide na zaslon, ne na element.
  const word = async (i, q) => {
    const p = await page.evaluate(([n, t]) => { const w = document.createTreeWalker(document.querySelectorAll('.kodP')[n], NodeFilter.SHOW_TEXT); let v; while ((v = w.nextNode())) { const k = v.data.indexOf(t); if (k < 0) continue; v.parentElement.scrollIntoView({ block: 'center' }); const r = document.createRange(); r.setStart(v, k); r.setEnd(v, k + t.length); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } return null; }, [i, q]);
    assert.ok(p, 'nema riječi ' + q); await (phone ? page.touchscreen.tap(...p) : page.mouse.click(...p));
  };
  const code = (n) => press(box.locator('.kodPick .kodChip', { hasText: n }));
  // Širina, ciljevi, gumb Natrag i kontrast teksta na onome što se vidi.
  const check = async (where) => {
    await page.screenshot({ path: join(out, `kodiranje-${width}-${where}.png`) });
    for (const light of [false, true]) {
    const bad = await page.evaluate((on) => {
      document.body.classList.toggle('light', on); // svijetli i tamni papir
      const d = document.getElementById('dialog'), res = [], see = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.disabled;
      if (d.scrollWidth - d.clientWidth > 1) res.push('šire od zaslona za ' + (d.scrollWidth - d.clientWidth));
      const back = [...d.querySelectorAll('button')].find((b) => /Natrag/.test(b.textContent + b.getAttribute('aria-label')) && b.closest('.dialogHead')), rb = back?.getBoundingClientRect();
      for (const e of d.querySelectorAll('.kodTabs button,.proTools10 :is(button,select,input:not([type=file]),textarea),.proInfo10 :is(button,select,input,textarea)')) {
        if (!see(e) || /^(Izdvoji korak|Cijeli tijek)$/.test(e.textContent)) continue; /* zajednički gumbi svih studija */ const t = e.type === 'checkbox' ? e.closest('label') : e, r = t.getBoundingClientRect(), n = (e.getAttribute('aria-label') || e.textContent).slice(0, 30);
        if (r.width < 40 || r.height < 39.5) res.push(`cilj ${n}: ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.left < -1 || r.right > innerWidth + 1) res.push('izvan zaslona: ' + n);
      }
      // Natrag stoji na vrhu; prva kontrola studija mora biti cijela vidljiva kad je pomaknuta na vrh.
      if (rb) { const y = d.scrollTop; d.scrollTop = 0; const a = back.getBoundingClientRect(); for (const e of d.querySelectorAll('.kodTabs button')) { const r = e.getBoundingClientRect(); if (r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) res.push('Natrag prekriva ' + e.textContent); } d.scrollTop = y; }
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const v = cv.getImageData(0, 0, 1, 1).data; return [v[0], v[1], v[2], v[3] / 255]; }, mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
      const lum = (c) => { const v = c.map((x) => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const under = (e) => { const l = []; for (let q = e; q; q = q.parentElement) { const c = rgba(getComputedStyle(q).backgroundColor); l.push(c); if (c[3] === 1) break; } return l.reverse().reduce((b, c) => mix(c, b), [16, 17, 18]); };
      const w = document.createTreeWalker(document.getElementById('contents'), NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const e = n.parentElement; if (!n.data.trim() || !see(e) || e.closest('option,:disabled') || getComputedStyle(e).opacity !== '1') continue; const b = under(e), f = mix(rgba(getComputedStyle(e).color), b), [x, y] = [lum(b), lum(f)].sort((p, q) => q - p), k = (x + .05) / (y + .05); if (k < 4.5) res.push(`kontrast ${k.toFixed(2)}: ${n.data.trim().slice(0, 30)}`); }
      return [...new Set(res)];
    }, light);
    assert.deepEqual(bad, [], where + (light ? ', svijetli papir' : ''));
    }
  };
  try {
    await page.goto(file + '?prikaz=plan'); await waitStorage(page); await page.evaluate(() => startPro10('coding')); await page.waitForSelector('.kodP'); await check('primjer');
    // Vlastiti prijepis
    await hit('Počni sa svojim tekstom'); await field('Zalijepi prijepis').fill(TEXT); await page.waitForFunction(() => /5 odlomaka/.test(document.querySelector('.statPreview').textContent)); await check('novi');
    assert.ok(await field('Petra').isChecked()); assert.equal((await state()).demo, true, 'do dodavanja se ništa ne sprema'); await press(name('Dodaj prijepis'));
    let s = await state(); assert.deepEqual([s.demo, s.docs.length, s.docs[0].name, s.codes.length], [false, 1, 'Intervju 1', 0]); assert.equal(await box.locator('.kodDemo').count(), 0);
    // Dvije riječi dodirom, novi kod, pa drugi kod preko istih riječi
    await word(1, 'dvije'); await word(1, 'pacijenata'); assert.match(await box.locator('.kodQuote').innerText(), /dvije na trideset pacijenata/);
    await field('Novi kod').fill('Opterećenje'); await hit('Dodaj i kodiraj'); assert.deepEqual(await marked(), [['Opterećenje', 'dvije na trideset pacijenata', 0]]);
    await hit('Kraj ranije'); await hit('Početak ranije'); await field('Novi kod').fill('Noćni rad'); await hit('Dodaj i kodiraj'); await check('odabir');
    assert.deepEqual((await marked())[0], ['Noćni rad', 'smo dvije na trideset', 0], 'kodovi se smiju preklapati');
    await hit('Poništi promjenu'); assert.equal((await marked()).length, 1); assert.equal((await state()).codes.length, 1); await hit('Ponovi promjenu'); assert.equal((await marked()).length, 2);
    // Izvorni odabir preglednika (ručke na telefonu, povlačenje mišem)
    if (phone) await page.evaluate(() => { const p = document.querySelectorAll('.kodP')[2], n = p.querySelector('span').firstChild, r = document.createRange(); r.setStart(n, n.data.indexOf('olegica')); r.setEnd(n, n.data.indexOf('može')); const g = getSelection(); g.removeAllRanges(); g.addRange(r); });
    else { const at = await page.evaluate(() => { const p = document.querySelectorAll('.kodP')[2]; p.scrollIntoView({ block: 'center' }); const n = p.querySelector('span').firstChild, q = (i) => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); return [b.x + 1, b.y + b.height / 2]; }; return [q(1), q(n.data.indexOf('može') - 1)]; }); await page.mouse.move(...at[0]); await page.mouse.down(); await page.mouse.move(...at[1], { steps: 8 }); await page.mouse.up(); }
    await page.waitForFunction(() => /Kolegica Petri pomaže kad”/.test(document.querySelector('.kodQuote')?.textContent)); await field('Novi kod').fill('Podrška'); await hit('Dodaj i kodiraj'); assert.ok((await marked()).some((m) => m[0] === 'Podrška' && m[1] === 'Kolegica Petri pomaže kad'));
    // Cijeli odlomak brojem i bilješka uz ulomak
    await press(box.getByRole('button', { name: 'Odlomak 5, odaberi cijeli' })); await code('Podrška'); await press(box.locator('.kodChips .kodChip', { hasText: 'Podrška' }).last()); await field('Bilješka uz ulomak (Podrška)').fill('Usporediti s danjom smjenom'); await field('Bilješka uz ulomak (Podrška)').blur();
    assert.ok((await state()).marks.some((m) => m.memo === 'Usporediti s danjom smjenom'));
    // Uređivanje teksta
    await hit('Uredi tekst'); await field('Tekst prijepisa').fill(TEXT.replace('Noću smo', 'Znate, noću uvijek smo').replace('Kako je', 'Recite, kako je')); await check('uredi'); await hit('Spremi tekst');
    let m = await marked(); assert.ok(m.some((q) => q[0] === 'Opterećenje' && q[1] === 'dvije na trideset pacijenata') && m.some((q) => q[0] === 'Noćni rad' && q[1] === 'smo dvije na trideset'), JSON.stringify(m));
    // Novi govornici u uređenom tekstu vide se prije spremanja; običan tekst s dvotočkom može se odbiti. Zatim se poništi.
    await hit('Uredi tekst'); const written = await field('Tekst prijepisa').inputValue();
    await field('Tekst prijepisa').fill(written + '\nZaključak: smjene.\nZaključak: ljudi.\nMarko: Bok.\nMarko: Hej.'); await press(box.getByLabel('Zaključak', { exact: true })); await check('govornici'); await hit('Spremi tekst');
    let got = (await state()).docs[0]; assert.deepEqual(got.speakers.map((q) => q.n), ['Ispitivač', 'Petra', 'Marko']); assert.match(got.text, /\nZaključak: smjene\.\nZaključak: ljudi\./);
    await press(box.getByRole('button', { name: 'Poništi promjenu', exact: true })); got = (await state()).docs[0]; assert.equal(got.speakers.length, 2);
    await tab('Tekst');
    // Pseudonim po padežima
    await hit('Zamijeni imena'); await field('Ime, mjesto ili ustanova').fill('Petra'); await field('Pseudonim').fill('Osoba 1'); await hit('Pronađi oblike'); await field('Zamjena za „Petri”').fill('Osobi 1'); await check('imena'); await hit('Zamijeni označeno');
    s = await state(); assert.ok(!/Petr/.test(JSON.stringify(s))); assert.ok((await marked()).some((q) => q[1] === 'Kolegica Osobi 1 pomaže kad'));
    // Knjiga kodova
    await tab('Kodovi'); await press(box.locator('.kodRow', { hasText: 'Noćni rad' })); await field('Definicija').fill('Rad između 22 i 6 sati.'); await field('Definicija').blur(); await field('Nadređeni kod').last().selectOption({ label: '1 Opterećenje' }); await check('kodovi');
    s = await state(); assert.equal(s.codes.find((c) => c.name === 'Noćni rad').def, 'Rad između 22 i 6 sati.'); assert.equal(s.codes.find((c) => c.name === 'Noćni rad').up, s.codes[0].id);
    await press(box.getByRole('button', { name: 'Plava', exact: true })); assert.equal((await state()).codes.find((c) => c.name === 'Noćni rad').col, 2);
    await field('Spoji u kod').selectOption({ label: '2 Podrška' }); await hit('Spoji'); assert.deepEqual((await state()).codes.map((c) => c.name), ['Opterećenje', 'Podrška']); await hit('Poništi promjenu'); assert.equal((await state()).codes.length, 3);
    // Ulomci i razdvajanje
    await tab('Ulomci'); await field('Ulomci koda').selectOption({ label: '2 Podrška' }); assert.equal(await box.locator('.kodCite').count(), 2); await press(box.locator('.kodCite label').last()); await field('Novi kod').fill('Ekipa'); await check('ulomci'); await hit('Izdvoji u novi kod');
    assert.ok((await marked()).some((q) => q[0] === 'Ekipa' && /dobra ekipa/.test(q[1]))); await hit('Otvori u tekstu'); await page.waitForSelector('.kodBox');
    // Matrica: slika na tamnoj i svijetloj podlozi
    await tab('Matrica'); assert.deepEqual(await box.locator('.kodTable tbody tr').evaluateAll((r) => r.map((t) => [...t.cells].map((c) => c.textContent).join('|'))), ['1 Opterećenje|1|1', '1.1 Noćni rad|1|1', '2 Podrška|1|1', '3 Ekipa|1|1', 'Svi ulomci|4|4']); await check('matrica');
    await press(field('Svijetla podloga (za ispis)')); await field('Slika').selectOption({ label: 'Preklapanje kodova' }); assert.equal(await box.locator('.kodTable tbody tr').first().innerText().then((t) => t.replace(/\s+/g, ' ').trim()), '1 Opterećenje 1 1 0 0'); await check('preklapanje');
    // Drugi koder
    await tab('Slaganje'); await field('Drugi koder').fill('Iva'); await field('Drugi koder').blur(); await field('Sada kodira').selectOption({ label: 'Iva' }); await tab('Tekst'); assert.equal(await box.locator('.kodSeg').count(), 0, 'drugi koder ne vidi oznake prvoga');
    await press(box.getByRole('button', { name: 'Odlomak 2, odaberi cijeli' })); await code('Opterećenje'); await tab('Slaganje');
    // Prvi koder: odlomci 2, 2, 3 i 5; drugi: odlomak 2. Opterećenje: oba 1, nijedan 4, kapa 1.
    assert.deepEqual(await box.locator('.kodTable tbody tr').first().locator('td').allInnerTexts(), ['1', '0', '0', '4', '100,0', '1,000']); assert.match(await box.locator('.statSaid').innerText(), /Jedinica usporedbe je odlomak.*Uspoređeno je 5 jedinica/s); await check('slaganje');
    // Izvoz i bilješka
    await tab('Izvoz'); await check('izvoz'); const [d] = await Promise.all([page.waitForEvent('download'), hit('Izvezi Word (.docx)')]); assert.equal(readFileSync(await d.path()).subarray(0, 2).toString(), 'PK');
    const [c] = await Promise.all([page.waitForEvent('download'), hit('Knjiga kodova')]); const csv = readFileSync(await c.path(), 'utf8'); assert.match(csv, /Broj;Kod;Definicija/); assert.match(csv, /Rad između 22 i 6 sati\./);
    await hit('Dodaj u bilješku'); assert.match(await page.evaluate(() => editor.innerText), /Analiza teksta[\s\S]*Knjiga kodova[\s\S]*Opterećenje/);
    // Datoteke: Word dokument, stari .txt (windows-1250) i slika koja nije tekst; pa dug razgovor
    if (!phone) {
      await tab('Tekst'); await hit('Dodaj prijepis'); const input = box.locator('input[type=file][accept^=".txt"]'), paste = field('Zalijepi prijepis');
      const word = await page.evaluate(async () => [...new Uint8Array(await WordFile.create([{ style: 'p', runs: [{ text: 'Ana: Žurim na smjenu.' }] }, { style: 'p', runs: [{ text: 'Ana: Čekam autobus.' }] }]).arrayBuffer())]);
      await input.setInputFiles({ name: 'Ime Prezime.docx', mimeType: '', buffer: Buffer.from(word) }); await page.waitForFunction(() => /2 odlomka/.test(document.querySelector('.statPreview').textContent)); assert.match(await paste.inputValue(), /Ana: Žurim na smjenu\.\nAna: Čekam autobus\./); assert.equal(await field('Naziv prijepisa').inputValue(), '', 'naziv datoteke se ne preuzima');
      await input.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from([0x8e, 0x75, 0x72, 0x69, 0x6d, 0x20, 0x9a, 0xe8]) }); await page.waitForFunction(() => /1 odlomak/.test(document.querySelector('.statPreview').textContent)); assert.equal(await paste.inputValue(), 'Žurim šč');
      await input.setInputFiles({ name: 'a.txt', mimeType: '', buffer: Buffer.from('%PDF-1.4') }); await page.waitForFunction(() => /Podržani su \.txt i \.docx/.test(document.getElementById('dialog').innerText));
      await paste.fill(Array.from({ length: 900 }, (_, i) => (i % 2 ? 'Ana' : 'Pita') + ': Izmišljena rečenica broj ' + i + ' o radu u smjenama, putovanju i učenju za ispite tijekom semestra.').join('\n')); await page.waitForFunction(() => /900 odlomaka/.test(document.querySelector('.statPreview').textContent)); await hit('Dodaj prijepis');
      assert.equal(await box.locator('.kodPara').count(), 60); await hit('Sljedeći odlomci'); const start = Date.now(); await press(box.getByRole('button', { name: 'Odlomak 61, odaberi cijeli' })); await code('Podrška'); await page.waitForFunction(() => document.querySelectorAll('.kodSeg').length === 1); const ms = Date.now() - start; console.log(`  dug prijepis: kodiranje ulomka ${ms} ms`); assert.ok(ms < 5000);
      assert.equal((await state()).docs.at(-1).name, 'Intervju 2'); await field('Prijepis').selectOption({ label: 'Intervju 1' });
    }
    // Ponovno otvaranje iz baze
    const before = await state(); await page.waitForTimeout(900); const id = await page.evaluate(() => doc.id); await page.reload(); await waitStorage(page);
    await page.evaluate(async (q) => { await Ucitavanje.treba('kodiranje'); window.reopened = docs.get(q); openPro10('coding', docs.get(q)); }, id); await page.waitForSelector('.kodTabs'); assert.deepEqual(await state(), before); await tab('Tekst'); assert.match(await box.locator('.kodText').innerText(), /noću uvijek smo/);
    assert.deepEqual(errors, []); console.log(`${width}x${height}: prošlo`);
  } catch (e) { failed++; console.error(`${width}x${height}: PAD ${e.stack.slice(0, 1500)}`, errors); await page.screenshot({ path: join(out, `kodiranje-${width}-pad.png`) }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
console.log(failed ? `kodiranje: ${failed} pada` : 'kodiranje: sve veličine prolaze');
process.exit(failed ? 1 : 0);
