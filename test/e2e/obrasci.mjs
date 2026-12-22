#!/usr/bin/env node
// Studio Stručni obrasci u pregledniku (P-092): odabir, unos, veze, provjera, slika veza, poništavanje, ponovno otvaranje,
// Word, ispis u PDF, bilješka i paket .ductura. Na svakoj veličini radi dodirom i provjerava da ništa ne izlazi iz zaslona,
// da su mete dovoljno velike, da se naredbe ne preklapaju s Natrag i da tekst ima dovoljan kontrast.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/obrasci.mjs [širina]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, file, out, waitStorage } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const sizes = [[1280, 800], [390, 844], [320, 640], [667, 280], [844, 390]].filter(([w]) => !process.argv[2] || +process.argv[2] === w);
const browser = await launch();
let failed = 0;
for (const [width, height] of sizes) {
  const phone = width < 900, errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
  const page = await ctx.newPage(), dialog = page.locator('#dialog');
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const name = (n) => dialog.getByRole('button', { name: n, exact: true });
  const hit = (l) => (phone ? l.tap() : l.click());
  const press = (n) => hit(name(n));
  const tab = (id) => hit(dialog.locator(`.obrTabs [data-tab=${id}]`));
  const state = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state));
  const steps = () => page.evaluate(() => doc.strokes.length);
  const part = (id) => dialog.getByLabel('Dio obrasca').selectOption(id);
  const field = (k) => dialog.locator(`.obrTools [data-field="${k}"]`);
  const missing = async () => +(await dialog.locator('.obrTabs [data-tab=check]').textContent()).match(/\d+/)[0];
  const fits = async (where) => {
    const bad = await page.evaluate(() => {
      const d = document.getElementById('dialog'), seen = (e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden', bad = [];
      if (d.scrollWidth - d.clientWidth > 1) bad.push('dijalog je širi od zaslona za ' + (d.scrollWidth - d.clientWidth));
      const own = [...d.querySelectorAll('.obrTabs button, .obrTools :is(button, select, input:not([type=checkbox]), textarea, label.statCheck), .proForm10 button')].filter(seen);
      for (const e of own) { const r = e.getBoundingClientRect(); if ((r.height < 40 || r.width < 40) && !e.matches('label')) bad.push('mala meta: ' + (e.textContent || e.name).slice(0, 30) + ' ' + r.width + 'x' + r.height); if (r.left < -1 || r.right > innerWidth + 1) bad.push('izvan zaslona: ' + e.textContent.slice(0, 30)); }
      // Nijedna naredba nije u traci koja se pomiče vodoravno.
      for (const e of own) for (let p = e.parentElement; p && p !== d; p = p.parentElement) if (p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(p).overflowX)) bad.push('skriveno u traci: ' + e.textContent.slice(0, 30));
      const back = d.querySelector('.back13:not([hidden]), .proBack10')?.getBoundingClientRect(), tabs = d.querySelector('.obrTabs:not([hidden])')?.getBoundingClientRect();
      if (d.scrollTop === 0 && back && tabs && back.width && tabs.top < back.bottom - 1 && tabs.left < back.right) bad.push('kartice preko gumba Natrag');
      // Kontrast teksta prema prvoj neprozirnoj podlozi.
      const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1]; }, lum = (c) => { const a = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
      for (const e of d.querySelectorAll('.obrTabs *, .obrTools *, .proForm10 *')) {
        if (!seen(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.matches('option, :disabled, :disabled *')) continue;
        const layers = []; for (let p = e; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c[3]) layers.push(c); if (c[3] === 1) break; }
        const bg = layers.reverse().reduce((a, c) => a.map((v, i) => v * (1 - c[3]) + c[i] * c[3]), [0, 0, 0]), fg = rgb(getComputedStyle(e).color), over = bg.map((v, i) => v * (1 - fg[3]) + fg[i] * fg[3]);
        const [a, b] = [lum(over), lum(bg)].sort((p, q) => q - p); if ((a + 0.05) / (b + 0.05) < 4.5) bad.push('kontrast ' + ((a + 0.05) / (b + 0.05)).toFixed(2) + ': ' + e.textContent.slice(0, 30));
      }
      return [...new Set(bad)].slice(0, 8);
    });
    assert.deepEqual(bad, [], where + ' na ' + width);
  };
  const shot = (n) => page.screenshot({ path: join(out, `obrasci-${width}-${n}.png`) });
  try {
    // Prvo dodirom od popisa studija, bez poziva funkcije.
    await page.goto(file + '?prikaz=plan');
    await waitStorage(page);
    await page.evaluate(() => studios());
    await hit(dialog.getByRole('button', { name: 'Otvori studio · Stručni obrasci', exact: true }));
    await page.waitForSelector('.obrPick'); await fits('odabir'); await shot('odabir');

    // Pravo: prazan obrazac od prve činjenice do zaključka.
    assert.match(await dialog.locator('.obrPrivacy').innerText(), /samo izmišljene ili anonimizirane/);
    await press('Prazan obrazac: Studija slučaja');
    assert.equal(await dialog.locator('.obrPrivacy').isVisible(), true);
    assert.equal((await state()).t, 'law'); await fits('obrazac');
    await field('title').locator('input').fill('Posuđeni bicikl');
    await part('facts'); assert.equal((await state()).head.title, 'Posuđeni bicikl');
    await press('Dodaj činjenicu');
    assert.equal(await page.evaluate(() => document.activeElement.localName), 'textarea', 'novi unos je spreman za pisanje');
    await field('text').locator('textarea').fill('Marko Izmišljeni vratio je bicikl s oštećenim kotačem.');
    await field('status').locator('select').selectOption('d'); await fits('stavka'); await shot('stavka');
    assert.match(await dialog.locator('.proForm10').innerText(), /Č1\s*Sporna činjenica nema dokaz\./);
    const before = await missing();
    await field('proof').locator('input').fill('Fotografija kotača'); await field('proof').locator('input').blur();
    assert.equal(await missing(), before - 1, 'provjera se mijenja odmah');
    await part('norms'); await press('Dodaj normu'); await field('text').locator('textarea').fill('Posudnik odgovara za oštećenje stvari.');
    await part('apps'); await press('Dodaj primjenu'); await field('text').locator('textarea').fill('Stvar je oštećena.');
    await hit(field('>norms').getByRole('button')); await hit(field('>facts').getByRole('button'));
    assert.equal(await field('>facts').getByRole('button').getAttribute('aria-pressed'), 'true');
    await part('concl'); await press('Dodaj zaključak'); await field('text').locator('textarea').fill('Marko odgovara za štetu.'); await hit(field('>apps').getByRole('button'));
    let s = await state();
    assert.deepEqual([s.rows.concl[0].l.apps, s.rows.apps[0].l.facts], [[s.rows.apps[0].id], [s.rows.facts[0].id]]);
    await tab('map'); assert.match(await dialog.locator('.obrTrace').innerText(), /Z1\s+Č1 \(sporna\)\s+PR1\s+N1\s+nema/); await fits('veze');

    // Uklanjanje stavke i njezinih veza te povratak.
    await tab('form'); await part('facts'); await hit(dialog.locator('.obrHead').first()); await press('Ukloni');
    s = await state(); assert.deepEqual([s.rows.facts, s.rows.apps[0].l.facts], [[], undefined]);
    await press('Poništi promjenu'); s = await state(); assert.equal(s.rows.facts.length, 1); assert.equal(s.rows.apps[0].l.facts.length, 1);
    assert.equal(await dialog.getByLabel('Dio obrasca').inputValue(), 'facts', 'poništavanje ostaje na istom mjestu');
    await press('Ponovi promjenu'); assert.equal((await state()).rows.facts.length, 0); await press('Poništi promjenu');

    // Unos koji još nije spremljen ne gubi se pri zatvaranju; rad se otvara isti.
    await hit(dialog.locator('.obrHead').first()); await field('text').locator('textarea').fill('Promijenjena činjenica.');
    await press('U bilježnicu');
    const id = await page.evaluate(() => doc.id), saved = await state(); assert.equal(saved.rows.facts[0].f.text, 'Promijenjena činjenica.');
    await page.waitForTimeout(700); await page.reload(); await waitStorage(page);
    await page.evaluate((id) => { useDoc(docs.get(id)); openPro10('forms', doc); }, id);
    await page.waitForSelector('.obrPart'); assert.deepEqual(await state(), saved);

    // Ništa upisano ne nestaje: Natrag preglednika, Escape i zatvaranje odmah nakon tipkanja, i dugo tipkanje bez stanke.
    const open = async () => { await page.evaluate((id) => { if (dialog.open) close(); useDoc(docs.get(id)); openPro10('forms', doc); }, id); await page.waitForSelector('.obrPart'); await part('facts'); if (!await field('text').count()) await hit(dialog.locator('.obrHead').first()); };
    const kept = () => page.evaluate((id) => docs.get(id).strokes.at(-1).media.state.rows.facts[0].f.text, id);
    const area = () => field('text').locator('textarea');
    for (const [how, leave] of [['Natrag', () => page.goBack()], ['close', () => page.evaluate(() => close())], ['Escape', () => page.keyboard.press('Escape')]]) {
      await open(); const text = `Izmišljena rečenica pa ${how} bez stanke. `.repeat(4);
      await area().fill(''); await area().pressSequentially(text); await leave();
      await page.waitForFunction(() => !dialog.open || !document.querySelector('.obrPart'));
      await page.waitForTimeout(200);// događaj close stiže asinkrono
      assert.equal(await kept(), text, how + ' čuva upisano');
    }
    await open(); await area().fill(''); const count = await page.evaluate((id) => docs.get(id).strokes.length, id);
    await area().pressSequentially('neprekinuto tipkanje '.repeat(4), { delay: 80 });
    assert.ok(await page.evaluate((id) => docs.get(id).strokes.length, id) > count, 'i bez stanke korak se sprema');

    // Predug tekst i nevaljan broj: poruka, a dosadašnje ostaje.
    const long = 'Rečenica zadatka. '.repeat(400); await area().fill(''); await area().focus(); await page.keyboard.insertText(long);
    assert.equal(await area().inputValue(), long);
    await page.keyboard.insertText('x'.repeat(20000));
    assert.equal(await area().inputValue(), long); assert.match(await field('text').locator('.obrErr').innerText(), /Nije prihvaćeno.*za [\d]+ znak/); await fits('predug tekst');
    await area().blur(); assert.equal(await kept(), long);
    await page.evaluate(() => startPro10('forms')); await page.waitForSelector('.obrPick'); await press('Prazan obrazac: Priprema za sat');
    const min = field('minutes').locator('input'); await min.fill('45'); await min.blur();
    for (const bad of ['7,5', '1h30', '10-15']) {
      await min.fill(''); await min.blur(); await min.fill('45'); await min.blur();
      await min.focus(); await page.keyboard.press('Control+A'); await page.keyboard.type(bad);
      assert.equal(await min.inputValue(), bad, 'tipkano ostaje vidljivo'); await min.blur();
      assert.equal(await min.inputValue(), '45'); assert.equal((await state()).head.minutes, '45');
      assert.match(await field('minutes').locator('.obrErr').innerText(), new RegExp(bad + '.*nije cijeli broj.*Ostaje 45'));
    }
    // Enter sprema i bez izlaska iz polja: nevaljan nastavak vraća taj broj, a ne onaj od ulaska.
    await min.focus(); await page.keyboard.press('Control+A'); await page.keyboard.type('50'); await page.keyboard.press('Enter'); await page.keyboard.type(',5'); await min.blur();
    assert.equal(await min.inputValue(), '50'); assert.equal((await state()).head.minutes, '50');
    await open(); await area().fill('Promijenjena činjenica.'); await area().blur();

    // Provjera vodi na mjesto; Svijetla podloga i dodir na slici.
    await tab('check'); await fits('provjera'); await shot('provjera');
    await hit(dialog.locator('.obrTools .obrChecks button').filter({ hasText: 'Nije upisan propis i članak.' }));
    assert.equal(await page.evaluate(() => document.activeElement.closest('[data-field]').dataset.field), 'source');
    await page.evaluate(() => startPro10('forms')); await page.waitForSelector('.obrPick'); await press('Primjer: Studija slučaja');
    assert.equal(await page.evaluate(() => dialog.scrollTop), 0, 'obrazac se otvara na vrhu');
    await tab('map'); await shot('veze');
    assert.match(await dialog.locator('.obrTools').innerText(), /nema podataka o stvarnim osobama/);
    for (const light of [false, true]) {
      if (light) await hit(dialog.getByText('Svijetla podloga (za ispis)')); assert.equal((await state()).light, light);
      const box = await page.locator('.proView10 canvas').boundingBox(), at = await page.evaluate(() => { const c = canvas10('forms', doc.strokes.at(-1).media.state, 600); return [c.width, ObrasciUI.layout(doc.strokes.at(-1).media.state, Math.max(13, Math.min(24, 12 * Math.max(1, 600 / document.querySelector('.proView10 canvas').clientWidth)))).boxes.find((b) => b.p === 'concl')]; });
      await page.locator('.proView10 canvas')[phone ? 'tap' : 'click']({ position: { x: (at[1].x + at[1].w / 2) * box.width / 600, y: (at[1].y + at[1].h / 2) * box.height / 360 } });
      assert.match(await dialog.locator('.proForm10').innerText(), /Č1[\s\S]*N1[\s\S]*PR1[\s\S]*Z1/); await fits('veze'); await shot('veze-' + (light ? 'svijetlo' : 'tamno'));
      await dialog.getByLabel('Istakni stavku').selectOption('0');
    }

    // Dokumenti: pregled, Word, ispis u PDF, bilješka i paket.
    await tab('doc'); await dialog.getByLabel('Dokument', { exact: true }).selectOption({ label: 'Nacrt tužbe' });
    assert.match(await page.locator('.obrPage').innerText(), /Tužba[\s\S]*Činjenice i dokazi[\s\S]*Tužbeni zahtjev/); await fits('dokument'); await shot('dokument');
    const [word] = await Promise.all([page.waitForEvent('download'), press('Izvezi Word (DOCX)')]);
    assert.equal(word.suggestedFilename(), 'Nacrt-tuzbe.docx'); await word.saveAs(join(out, 'obrasci-tuzba.docx'));
    assert.ok(readFileSync(join(out, 'obrasci-tuzba.docx')).includes('Tužbeni zahtjev'));
    // window.print u testu ne otvara prozor: hvata se sadržaj koji bi se ispisao, a PDF radi preglednik.
    await page.evaluate(() => { window.print = () => { dispatchEvent(new Event('beforeprint')); window.printed = document.getElementById('print13').innerHTML; }; });
    await press('Ispis ili PDF');
    assert.match(await page.evaluate(() => window.printed), /<h1>Tužba<\/h1>/);
    const pdf = await page.pdf({ preferCSSPageSize: true, format: 'A4' }); writeFileSync(join(out, 'obrasci-tuzba.pdf'), pdf); assert.ok(pdf.length > 5000);
    // Ispisan obrazac zadržava svoje tablice: na širini lista A4 nijedna se riječ u ćeliji ne lomi.
    const size = page.viewportSize(); await page.setViewportSize({ width: 658, height: 900 }); await page.emulateMedia({ media: 'print' });
    assert.deepEqual(await page.evaluate(async () => {
      const broken = []; let cells = 0; await document.fonts.ready;
      for (const name of ['law', 'lesson', 'care', 'support']) {
        const t = Obrasci.templates.get(name), s = t.example();
        for (const d of t.docs) {
          dispatchEvent(new Event('afterprint')); ObrasciIzlaz.print(ObrasciIzlaz.blocks(s, d)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (const cell of document.querySelectorAll('#print13 :is(td,th)')) {
            cells++; const walk = document.createTreeWalker(cell, 4); let node;
            while ((node = walk.nextNode())) for (const w of node.data.matchAll(/[^\s/-]+/g)) {
              const r = document.createRange(); r.setStart(node, w.index); r.setEnd(node, w.index + w[0].length);
              if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) broken.push(name + ': ' + w[0]);
            }
          }
        }
      }
      return [cells > 20, broken];
    }), [true, []]);
    await page.emulateMedia({ media: null }); await page.setViewportSize(size);
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    assert.equal(await page.evaluate(() => document.getElementById('print13').className), '');
    await press('Dodaj u bilješku');
    const note = await page.evaluate(() => doc.body); assert.match(note, /<h1>Tužba<\/h1>/); assert.ok(!/class=|style=|\u0001/.test(note)); assert.equal(await page.evaluate(() => Draft.clean(editor) === Draft.clean(Object.assign(document.createElement('div'), { innerHTML: doc.body }))), true);
    const blocks = await page.evaluate(async () => {
      await Ucitavanje.treba('izvoz'); const rows = Izvoz12.collect(doc).filter((r) => /^Dokument/.test(r.label)), made = [];
      for (const r of rows) made.push(await r.build()); return made.map((m) => [m.kind, m.title, m.data.format, m.data.paragraphs[0].style, m.data.paragraphs.length]);
    });
    assert.deepEqual(blocks.map((b) => b.slice(0, 3)), ['Studija slučaja', 'Nacrt tužbe', 'Nacrt odgovora na tužbu'].map((t) => ['text', t + ' · list 1', 'ductura-tekst-1']));

    // Uz blok s obrascem student prije spremanja paketa čita da ide sve upisano.
    await page.evaluate(() => izvoz12());
    const about = dialog.locator('.izNotes12');
    assert.equal(await about.isVisible(), false);
    await hit(dialog.locator('.izRow12[data-kind=image] input'));
    assert.match(await about.innerText(), /sve što je upisano.*izmišljeni ili anonimizirani/); await shot('paket');
    assert.equal(await about.evaluate((e) => e.previousElementSibling.querySelector('input').checked), true, 'napomena stoji uz odabrani redak');
    // Bez pomicanja se vidi početak napomene, a cijela kad popis ima toliko visine.
    assert.ok(await about.evaluate((e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, seen = (y) => e.contains(document.elementFromPoint(x, y)); return seen(r.top + 8) && (r.height > e.parentElement.clientHeight || seen(r.bottom - 8)); }), 'napomena je vidljiva bez pomicanja');

    // Kratki podsjetnik uz gumbe za izvoz i upozorenje na zadnjoj potvrdi.
    const reminded = async (where) => assert.match(await dialog.locator('#contents').innerText(), /stručni obrazac: prije slanja provjeri/, where);
    await page.evaluate(() => izvoz12()); await reminded('paket');
    await page.evaluate(() => share11()); await hit(dialog.getByRole('button', { name: /Završni rezultat/ }));
    await dialog.getByRole('button', { name: 'Izvezi prikaz' }).waitFor(); await reminded('završni rezultat');
    await hit(dialog.getByRole('button', { name: /Odabrane faze/ })); await reminded('faze');
    // Uz podatke iz Statistike na zadnjoj potvrdi nešifrirane kopije i dalje piše i za obrazac.
    await page.evaluate(async () => { await Ucitavanje.treba('statistika'); const d = structuredClone(doc); d.strokes.push(Pro10.record('stats', StatIzvjestaj.initial(), 'Početni prikaz', 2)); plainCopy8(d, null, () => {}); });
    assert.match(await dialog.locator('#contents').innerText(), /upisano u stručni obrazac/, 'nešifrirana kopija');

    // Ostala tri predloška: primjer, svaka kartica, dokument.
    for (const [title, id] of [['Proces zdravstvene njege', 'care'], ['Priprema za sat', 'lesson'], ['Procjena i plan intervencije', 'support']]) {
      await page.evaluate(() => startPro10('forms')); await page.waitForSelector('.obrPick'); await press('Primjer: ' + title);
      const list = await page.evaluate(() => Obrasci.get(doc.strokes.at(-1).media.state).parts.map((p) => p.id));
      for (const p of list) { await part(p); if (await dialog.locator('.obrHead').count()) await hit(dialog.locator('.obrHead').first()); await fits(id + ' ' + p); }
      if (id === 'lesson') { await part('acts'); assert.match(await dialog.locator('.obrStatus').innerText(), /42 min, a sat traje 45 min: 3 min nije raspoređeno/); await shot('sat'); }
      for (const t of ['map', 'check', 'doc']) { await tab(t); await fits(id + ' ' + t); if (t !== 'check') await shot(id + '-' + t); }
    }
    assert.ok(await steps() > 0);
    assert.deepEqual(errors, []);
    console.log(`OK obrasci ${width}x${height}`);
  } catch (e) { failed++; console.error(`PAD obrasci ${width}x${height}:`, e.message.slice(0, 1500), errors.slice(0, 3)); await shot('pad').catch(() => {}); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
