#!/usr/bin/env node
// Studio Tablica u pregledniku: unos tipkovnicom, formule, mišem upisane adrese, ispunjavanje, kopiranje i izrezivanje, lijepljenje iz drugog
// programa, uvoz radne knjige iz LibreOfficea s popisom onoga što nije preneseno, izvoz i ponovno čitanje, listovi, poništavanje, dodir, olovka,
// povratak u bilježnicu i ponovno otvaranje. Na 1280, 390, 320 i položeno 667 × 280, 740 × 330 i 844 × 390 px provjerava i da ništa ne izlazi iz zaslona.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/tablica.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, file, out, root, serve, waitStorage, obavijestMotora, PREGLEDNIK } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch(), server = await serve();
let failed = 0;
const only = process.argv[2]; // jedna širina, npr. 390
for (const [width, height] of [[1280, 800], [390, 844], [320, 640], [667, 280], [740, 330], [844, 390]].filter(([w]) => !only || w === +only)) {
  const touch = width < 900, errors = [], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, ...(touch && PREGLEDNIK !== 'firefox' ? { isMobile: true } : {}), acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  const name = (n) => page.locator('#dialog').getByRole('button', { name: n, exact: true });
  const state = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state)), steps = () => page.evaluate(() => doc.strokes.length);
  const raw = async (a, i) => { const s = await state(), e = s.sheets[i ?? s.active].cells[a]; return Array.isArray(e) ? e[0] : e ?? null; };
  const grid = page.locator('.tablGrid'), box = page.locator('.tablName'), alert = page.locator('#traka14');
  const go = async (a) => { await box.fill(a); await box.press('Enter'); };
  // Tekst ćelije kad je izračun gotov.
  const shows = (a, t) => page.waitForFunction(([r, c, text]) => document.getElementById('tabl-' + r + '-' + c)?.textContent === text, [+a.slice(1) - 1, a.charCodeAt(0) - 65, t], { timeout: 8000 }).catch(async () => assert.fail(`${a}: ${JSON.stringify(await page.evaluate(([r, c]) => document.getElementById('tabl-' + r + '-' + c)?.textContent, [+a.slice(1) - 1, a.charCodeAt(0) - 65]))} umjesto ${t}`));
  const middle = async (a) => { await grid.evaluate((e) => e.scrollIntoView({ block: 'center' })); const b = await page.locator(`#tabl-${+a.slice(1) - 1}-${a.charCodeAt(0) - 65}`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const type = async (a, ...rows) => { await go(a); for (const t of rows) { await page.keyboard.type(t); await page.keyboard.press('Enter'); } };
  const open = async (part) => { const d = page.locator('.tablFold', { has: page.locator('summary', { hasText: new RegExp('^' + part + '$') }) }); if (!await d.evaluate((e) => e.open)) await d.locator('summary').click(); };
  const fits = async (where) => { // ništa ne izlazi iz zaslona, nijedan alat nije skriven u traci koja se pomiče, a mete su dovoljno velike
    const bad = await page.evaluate(() => [...document.querySelectorAll('.tablBar,.tablTabs')].flatMap((b) => [b.scrollWidth > b.clientWidth + 1 ? 'traka se pomiče' : '', ...[...b.querySelectorAll('button,select')].filter((e) => e.getBoundingClientRect().height < 40 || e.getBoundingClientRect().width < 40).map((e) => e.textContent.slice(0, 20) + ' je premalen')]).filter(Boolean)); assert.deepEqual(bad, [], where);
    assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth - d.clientWidth; }) <= 1, `${where}: sadržaj izlazi iz zaslona na ${width} px`); };
  const paste = (text, html = '') => grid.evaluate((e, [t, h]) => { const d = new DataTransfer(); d.setData('text/plain', t); if (h) d.setData('text/html', h); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [text, html]);
  // Kopiranje i lijepljenje događajima, jer preglednik u testu nema pristup sustavskom međuspremniku.
  const copy = (kind = 'copy') => grid.evaluate((e, k) => { const d = new DataTransfer(); e.dispatchEvent(new ClipboardEvent(k, { clipboardData: d, bubbles: true, cancelable: true })); return [d.getData('text/plain'), d.getData('text/html')]; }, kind);
  const undo = () => page.getByRole('button', { name: 'Poništi promjenu' }).click();
  try {
    await page.goto((width === 390 ? server.url + 'index.html' : file) + '?prikaz=plan');
    await waitStorage(page);
    await page.evaluate(() => startPro10('calc'));
    await grid.waitFor(); await fits('Prazna tablica');

    // unos i formule: strelice i Enter, decimalni zarez, točka sa zarezom, zagrada koja nedostaje
    await type('A1', 'Trošak', '1,5', '2,25', '=SUM(A2:A3', '=IF(A4>3;"da";"ne")');
    assert.deepEqual([await raw('A1'), await raw('A2'), await raw('A4'), await raw('A5')], ['Trošak', 1.5, '=SUM(A2:A3)', '=IF(A4>3,"da","ne")']);
    await shows('A4', '3,75'); await shows('A5', 'da');
    assert.equal(await page.evaluate(() => document.querySelector('.tablGrid').getAttribute('aria-activedescendant')), 'tabl-5-0');
    if (PREGLEDNIK === 'chromium') assert.equal(page.workers().length, 1, 'izračun je u Workeru');
    // neispravna formula ostaje u ćeliji s porukom i ne stvara korak
    const before = await steps(); await go('B1'); await page.keyboard.type('=1+*2'); await page.keyboard.press('Enter');
    assert.match(await alert.textContent(), /Ovdje ne očekujem/); assert.equal(await steps(), before);
    // ni klik u polje adrese ne briše poruku: ostaje se u ćeliji dok se formula ne ispravi ili ne odbaci
    await box.click(); assert.match(await alert.textContent(), /Ovdje ne očekujem/, 'poruka ostaje i nakon klika u polje adrese'); assert.equal(await box.evaluate((e) => e === document.activeElement), false); assert.deepEqual(errors, []);
    await page.keyboard.press('Escape'); assert.equal(await raw('B1'), null); assert.equal(await steps(), before);
    // strelica u formuli upisuje adresu, F4 je čini stalnom; prijedlog funkcije s Tab
    await go('C2'); await page.keyboard.type('='); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('F4'); await page.keyboard.type('*2'); await page.keyboard.press('Enter');
    assert.equal(await raw('C2'), '=$A$2*2'); await go('C3'); await page.keyboard.type('=aver'); await page.keyboard.press('Tab'); assert.equal(await page.locator('.tablEdit').inputValue(), '=AVERAGE('); await page.keyboard.type('A2:A3)'); await page.keyboard.press('Enter'); await shows('C3', '1,875');
    // Tab pa Enter vraća na početak retka; Shift i strelice šire odabir, zbroj je ispod tablice
    await go('E1'); await page.keyboard.type('1'); await page.keyboard.press('Tab'); await page.keyboard.type('2'); await page.keyboard.press('Enter'); assert.equal(await box.inputValue(), 'E2');
    await go('A2'); await page.keyboard.press('Shift+ArrowDown'); await page.waitForFunction(() => document.querySelector('.tablInfo').textContent.startsWith('Zbroj: 3,75'));

    // ispunjavanje niza i formule s relativnim adresama
    await type('G1', '1', '2'); await go('G1:G5'); await name('Ispuni niz').click(); assert.deepEqual([await raw('G3'), await raw('G5')], [3, 5]);
    await type('H1', '=G1*10'); await go('H1:H5'); await page.keyboard.press('Control+d'); assert.equal(await raw('H5'), '=G5*10');
    await go('G6'); await name('Zbroji').click(); await page.keyboard.press('Enter'); assert.equal(await raw('G6'), '=SUM(G1:G5)');

    // kopiranje: tekst za druge programe, formula u ovoj tablici; izrezivanje i formule koje ga prate
    await go('H1:H2'); const [text, html] = await copy(); assert.equal(text, '10\n20\n'); assert.match(html, /<td[^>]*>10<\/td>/);
    await go('I1'); await paste(text, html); assert.equal(await raw('I2'), '=H2*10'); await go('G1'); const cut = await copy('cut'); await go('J9'); await paste(cut[0]); assert.deepEqual([await raw('H1'), await raw('J9'), await raw('G1')], ['=J9*10', 1, null]); await undo(); assert.equal(await raw('H1'), '=G1*10');
    // iz drugog programa: brojevi s tisućicama, točan broj iz HTML-a, tekst koji nije formula iz tablice
    await go('A10'); await paste('Prihod\t1.234,50\n12,3 %\t0,33\n', '<table><tr><td>Prihod</td><td>1.234,50</td></tr><tr><td>12,3 %</td><td x:num="0.3333333333">0,33</td></tr></table>');
    assert.deepEqual([await raw('B10'), await raw('A11'), await raw('B11')], [1234.5, 0.123, 0.3333333333]); await fits('Unos');

    if (!touch) {
      // mišem: odabir povlačenjem, adresa u formuli, ručka za ispunjavanje, širina stupca, dvostruki klik
      const drag = async (a, b, ...m) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up(...m); };
      await go('C10'); await page.keyboard.type('=SUM('); await drag(await middle('G1'), await middle('H3')); await page.keyboard.press('Enter'); assert.equal(await raw('C10'), '=SUM(G1:H3)');
      await drag(await middle('G1'), await middle('G2')); assert.equal(await box.inputValue(), 'G1:G2'); await go('L1'); await page.keyboard.type('siječanj'); await page.keyboard.press('Enter'); await go('L1');
      const to = await middle('L4'), k = await page.locator('.tablKnob').boundingBox(); await drag([k.x + 5, k.y + 5], to); assert.equal(await raw('L4'), 'travanj');
      await go('A1'); const cap = await page.locator('.tablCap', { hasText: /^A$/ }).boundingBox(); await drag([cap.x + cap.width - 2, cap.y + 9], [cap.x + cap.width + 58, cap.y + 9]); assert.ok(Math.abs((await state()).sheets[0].w[0] - 140) <= 3);
      await page.mouse.dblclick(...await middle('A1')); assert.equal(await page.locator('.tablEdit').inputValue(), 'Trošak'); await page.keyboard.type(' (€)'); await name('U bilježnicu').click(); assert.equal(await raw('A1'), 'Trošak (€)', 'izlaz sprema započeti unos'); await page.evaluate(() => openPro10('calc')); await grid.waitFor();
    } else {
      // dodir: prvi bira ćeliju, drugi otvara upis; ručka širi odabir
      await go('A1'); await page.touchscreen.tap(...await middle('A3')); assert.equal(await box.inputValue(), 'A3'); await page.touchscreen.tap(...await middle('A3')); assert.equal(await page.evaluate(() => document.activeElement.className), 'tablEdit'); await page.keyboard.press('Escape');
      await page.locator('.tablGrab').waitFor(); const end = await middle('B4'), k = await page.locator('.tablGrab').boundingBox();
      await page.evaluate(([x, y, x2, y2]) => { const e = document.querySelector('.tablGrab'), p = document.querySelector('.tablPane'), at = (t, X, Y, el) => el.dispatchEvent(new PointerEvent(t, { pointerId: 1, pointerType: 'touch', clientX: X, clientY: Y, bubbles: true, cancelable: true })); p.setPointerCapture = () => {}; at('pointerdown', x, y, e); at('pointermove', x2, y2, p); at('pointerup', x2, y2, p); }, [k.x + 10, k.y + 10, ...end]);
      assert.equal(await box.inputValue(), 'A3:B4');
      // olovka povlačenjem bira raspon, bez pomicanja
      const [a, b] = [await middle('A1'), await middle('A3')]; await page.evaluate(([x, y, x2, y2]) => { const p = document.querySelector('.tablPane'), at = (t, X, Y) => p.dispatchEvent(new PointerEvent(t, { pointerId: 2, pointerType: 'pen', clientX: X, clientY: Y, bubbles: true, cancelable: true })); at('pointerdown', x, y); at('pointermove', x2, y2); at('pointerup', x2, y2); }, [...a, ...b]); assert.equal(await box.inputValue(), 'A1:A3');
    }

    // izgled, listovi, redci
    await go('A2:A3'); await name('Podebljano').click(); assert.equal((await state()).styles[(await state()).sheets[0].cells.A2[1]].b, 1); await page.locator('.tablBar select').selectOption({ label: 'Iznos u eurima' }); await shows('A2', '1,50 €');
    await open('Redci i stupci'); await go('A2'); await name('Umetni redak iznad').click(); assert.equal(await raw('A5'), '=SUM(A3:A4)'); await undo(); await open('Redci i stupci');
    await name('Zamrzni retke iznad i stupce lijevo od ćelije').click(); await go('A200'); assert.equal(await page.locator('#tabl-0-0').isVisible(), true, 'zamrznuti redak ostaje vidljiv');
    await name('Novi list').click(); await page.keyboard.type(''); await go('A1'); await page.keyboard.type('=List1!A4'); await page.keyboard.press('Enter'); assert.equal((await state()).sheets.length, 2); assert.equal(await raw('A1', 1), '=List1!A4'); await fits('Listovi');

    // uvoz radne knjige iz LibreOfficea: vrijednosti i popis onoga što nije preneseno
    await open('Datoteka'); await page.locator('.tabl input[type=file]').setInputFiles(join(root, 'test', 'fixtures', 'tablica', 'knjiga.xlsx')); await page.waitForSelector('.tablLost li'); await fits('Uvoz');
    const s = await state(); assert.ok(s.sheets.length > 1); assert.equal(s.demo, false); assert.match(await alert.textContent(), /Popis onoga što nije preneseno/);
    await page.locator('.tabl input[type=file]').setInputFiles({ name: 'kriva.xlsx', mimeType: 'application/zip', buffer: Buffer.from('PK\x03\x04nije') }); await page.waitForFunction(() => /oštećena/.test(['trakaPoruka', 'trakaPotvrda'].map((i) => document.getElementById(i).textContent).join(' ').trim())); assert.deepEqual(await state(), s, 'neuspio uvoz ne mijenja tablicu');
    // izvoz pa ponovno čitanje istim čitačem (test/tablxlsx.test.mjs provjerava čitanje i pisanje prema LibreOfficeu)
    const download = async (n) => { const [d] = await Promise.all([page.waitForEvent('download'), name(n).click()]); return [d.suggestedFilename(), readFileSync(await d.path())]; };
    // redak 6 je u toj datoteci skriven, pa se to kaže prije spremanja
    await name('Izvezi .xlsx').click(); assert.match(await page.locator('.tablLost[role=alert]').textContent(), /skrivenih redaka s podacima \(„Prodaja 2026”: 6\).*pročitati/); await fits('Upozorenje');
    const [title, bytes] = await download('Izvezi svejedno'); assert.match(title, /\.xlsx$/); await page.evaluate((b) => TablXlsx.read(new Uint8Array(b)).then((q) => { window.again = q; }), [...bytes]); assert.deepEqual(await page.evaluate(() => again.book.sheets.map((q) => q.cells)), await page.evaluate(() => { const q = doc.strokes.at(-1).media.state; return TablXlsx.read(TablXlsx.writeXlsx(q)).then((x) => x.book.sheets.map((y) => y.cells)); }));
    await name('Izvezi list kao CSV').click(); assert.match((await download('Izvezi svejedno'))[1].toString('utf8'), /^\ufeff/);

    // primjer je označen, raniji korak se vidi na slici, slika je u bilježnici, rad se ponovno otvara jednak
    await name('Primjer').click(); await go('A1'); await page.waitForTimeout(300); await page.screenshot({ path: join(out, `tablica-${width}.png`) }); await go('B12'); await shows('B12', '22.225'); assert.equal((await state()).demo, true);
    await page.getByLabel('Korak rada').evaluate((e) => { e.value = '1'; e.dispatchEvent(new Event('input')); }); assert.equal(await page.locator('.proView10 canvas').isVisible(), true); assert.equal(await grid.isVisible(), false); await name('Nastavi uređivanje').click(); await grid.waitFor(); assert.equal(await page.locator('.tablGrid').count(), 1);
    await name('U bilježnicu').click(); const [id, last] = await page.evaluate(() => [doc.id, JSON.stringify(doc.strokes.at(-1).media.state)]); await page.waitForTimeout(900); await page.reload(); await waitStorage(page);
    assert.equal(await page.evaluate((i) => JSON.stringify(docs.get(i).strokes.at(-1).media.state), id), last);
    await page.evaluate(() => chooseStudy('calc', true)); await page.waitForFunction(() => doc.studio === 'calc' && doc.strokes.length === 3 && doc.name.includes('sladoled'), null, { timeout: 10000 });
    if (!touch) { // velika tablica sprema korak nešto kasnije: izlaz, poništavanje i odlazak odmah nakon upisa ne gube ga
      await page.evaluate(() => { if (dialog.open) close(); const s = TablUredi.blank(); for (let i = 1; i <= 1600; i++) s.sheets[0].cells['A' + i] = i; s.sheets[0].cells.B1 = '=SUM(A1:A1600)'; const d = newDoc(false); useDoc(d, 'ink'); openPro10('calc', d, TablUredi.tidy(s)); });
      const enter = (v, then) => page.evaluate(([value, next]) => { const g = document.querySelector('.tablGrid'), key = (k, e) => e.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); g.focus(); key('F2', g); const t = document.querySelector('.tablEdit'); t.value = value; t.dispatchEvent(new Event('input', { bubbles: true })); key('Enter', t); if (next === 'close') close(); else if (next === 'undo') document.querySelector('[aria-label="Poništi promjenu"]').click(); else window.dispatchEvent(new Event('pagehide')); return doc.strokes.map((q) => { const s = q.media.state; return [Object.values(s.sheets[0].cells)[0], q.media.op]; }); }, [v, then]);
      await grid.waitFor(); await shows('B1', '1280800'); await go('A1');
      assert.deepEqual((await enter('5', 'pagehide')).at(-1), [5, 'change']); await go('A1'); assert.deepEqual((await enter('6', 'undo')).slice(-2), [[6, 'change'], [5, 'undo']]); await go('A1'); assert.deepEqual((await enter('7', 'close')).at(-1), [7, 'change']);
    }
    // s početnog zaslona, gdje je i gumb Natrag: na tamnom i svijetlom papiru svaki se gumb i polje može dosegnuti, dovoljno je velik i čitljiv
    for (const light of [false, true]) {
      await page.evaluate(async (l) => { if (dialog.open) close(); options.light = l; applyTools(); home11(); await Studiji.open('calc'); }, light); await grid.waitFor(); assert.equal(await page.locator('#dialog .back13').isVisible(), true);
      const bad = await page.evaluate((touch) => {
        const d = document.getElementById('dialog'), list = [], rgb = (t) => (t.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number), lum = (c) => c.slice(0, 3).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        for (const f of d.querySelectorAll('.tablFold')) f.open = true;
        const back = (e) => { const layers = []; for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor), a = c[3] ?? 1; if (a) layers.push([c, a]); if (a === 1) break; } return layers.reverse().reduce((s, [c, a]) => s.map((v, i) => v * (1 - a) + c[i] * a), [0, 0, 0]); };
        for (const e of d.querySelectorAll('button,select,input:not([type=file],[type=range]),summary,.tablBox small,.tablBox dt,.tablBox dd,.tablInfo')) {
          if (!e.checkVisibility() || e.disabled) continue; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), n = (e.getAttribute('aria-label') || e.textContent || e.type || '').slice(0, 30), act = e.matches('button,select,input,summary');
          if (act && (touch || e.closest('.tabl,.tablFold')) && (r.height < 39.5 || r.width < 39.5)) list.push(`${n}: ${Math.round(r.width)}x${Math.round(r.height)}`);
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (act && hit !== e && !e.contains(hit)) list.push(n + ': prekriva ga ' + (hit?.className || hit?.tagName));
          if (e.textContent.trim() && getComputedStyle(e).fontSize !== '0px') { const g = back(e), c = rgb(getComputedStyle(e).color), a = c[3] ?? 1, [x, y] = [lum(g), lum(g.map((v, i) => v * (1 - a) + c[i] * a))].sort((p, q) => q - p); if ((x + 0.05) / (y + 0.05) < 4.5) list.push(`${n}: kontrast ${((x + 0.05) / (y + 0.05)).toFixed(2)}`); }
        }
        return list;
      }, touch); // u zaglavlju svih studija na računalu gumbi su visoki 38 px, a klizač koraka zajednički je svim studijima
      assert.deepEqual(bad, [], light ? 'svijetli papir' : 'tamni papir');
    }
    assert.deepEqual(errors, []);
    console.log(`${width}x${height}: u redu`);
  } catch (e) { failed++; console.error(`${width}x${height}:`, e.stack || e, errors); await page.screenshot({ path: join(out, `tablica-pad-${width}.png`) }).catch(() => {}); }
  await ctx.close();
}
// Skriveni redci i rezultati koji se još računaju: kopiranje, brisanje, zbroj, sortiranje, filtar, grafikon u tekstu i PNG.
if (!only || only === '1280') {
  const errors = [], ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  // Poruke Workeru mogu se zadržati, pa je izračun spor kad to test zatraži.
  await page.addInitScript(() => { const W = window.Worker; window.Worker = class extends W { postMessage(m) { const d = window.kasni || 0; if (d) setTimeout(() => super.postMessage(m), d); else super.postMessage(m); } }; });
  const dialog = page.locator('#dialog'), name = (n) => dialog.getByRole('button', { name: n, exact: true }), grid = page.locator('.tablGrid'), box = page.locator('.tablName'), alert = page.locator('#traka14');
  const go = async (a) => { await box.fill(a); await box.press('Enter'); }, state = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state));
  const column = async (c, n = 4) => { const s = await state(); return Array.from({ length: n }, (_, r) => [s.sheets[0].cells[c + (r + 1)] ?? null].flat()[0]); };
  const copy = (kind = 'copy') => grid.evaluate((e, k) => { const d = new DataTransfer(); e.dispatchEvent(new ClipboardEvent(k, { clipboardData: d, bubbles: true, cancelable: true })); return d.getData('text/plain'); }, kind);
  const type = async (a, v) => { await go(a); await page.keyboard.type(v); await page.keyboard.press('Enter'); };
  const open = async (part) => { const d = page.locator('.tablFold', { has: page.locator('summary', { hasText: new RegExp('^' + part + '$') }) }); if (!await d.evaluate((e) => e.open)) await d.locator('summary').click(); };
  const info = (re) => page.waitForFunction((t) => new RegExp(t).test(document.querySelector('.tablInfo').textContent), re, { timeout: 8000 });
  const says = (re) => page.waitForFunction((t) => new RegExp(t).test(['trakaPoruka', 'trakaPotvrda'].map((i) => document.getElementById(i).textContent).join(' ').trim()), re, { timeout: 8000 }).catch(async () => assert.fail(`poruka: ${await alert.textContent()} umjesto ${re}`));
  const start = async (cells) => { await page.evaluate((c) => { if (dialog.open) close(); const s = TablUredi.blank(); s.sheets[0].cells = c; const d = newDoc(false); useDoc(d, 'ink'); openPro10('calc', d, s); }, cells); await grid.waitFor(); await open('Sortiraj i filtriraj'); };
  const sieve = async (v) => { await dialog.getByLabel('Vrijednost', { exact: true }).fill(v); await name('Filtriraj').click(); };
  try {
    await page.goto(file); await waitStorage(page);
    // Kôd Tablice učitava se tek kad zatreba, pa se prije prvog zapisa otvori studio.
    await page.evaluate(() => startPro10('calc')); await grid.waitFor();
    await start({ A1: 'Grad', B1: 'Iznos', C1: 'Dvostruko', A2: 'Zagreb', B2: 1, C2: '=B2*2', A3: 'Split', B3: 2, C3: '=B3*2', A4: 'Zagreb', B4: 3, C4: '=B4*2' });
    await go('A1'); await sieve('Zagreb'); await says('Vidi se 2 od 3');
    await go('B2:B4'); await info('^Zbroj: 4 .*Samo vidljivi redci');
    // „Zbroji” preko skrivenog retka: isti broj kao u traci stanja, i za odabir i ispod stupca
    await go('B2:B4'); await name('Zbroji').click(); await says('samo vidljive retke'); assert.equal((await column('B', 5))[4], '=SUBTOTAL(9,B2:B4)'); await go('B5'); await page.waitForFunction(() => document.getElementById('tabl-4-1')?.textContent === '4');
    await page.keyboard.press('Delete'); await go('B5'); await name('Zbroji').click(); await says('samo vidljive retke'); assert.equal(await page.locator('.tablEdit').inputValue(), '=SUBTOTAL(9;B2:B4)'); await page.keyboard.press('Escape');
    await go('A1:C4'); assert.equal(await copy(), 'Grad\tIznos\tDvostruko\nZagreb\t1\t2\nZagreb\t3\t6\n'); await says('samo vidljivi redci');
    assert.equal(await copy('cut'), ''); await says('ne može izrezati');
    await go('A2:C4'); await page.keyboard.press('Delete'); await says('Skriveni redci nisu mijenjani'); assert.deepEqual(await column('A'), ['Grad', null, 'Split', null]);
    await page.getByRole('button', { name: 'Poništi promjenu' }).click(); await grid.waitFor(); await name('Ukloni filtar').click();
    // sortiranje čeka rezultat koji se još računa
    await go('B2'); await page.evaluate(() => { window.kasni = 1200; }); await page.keyboard.type('10'); await page.keyboard.press('Enter'); await go('C2'); await name('Od većeg prema manjem (Ž do A)').click(); await says('Sortirano');
    assert.deepEqual(await column('B'), ['Iznos', 10, 3, 2]); await page.evaluate(() => { window.kasni = 0; });
    // nakon „Zaustavi” ništa ne radi sa starim rezultatima
    await go('A1'); await name('Grafikon').click(); await page.locator('.tablChart').waitFor();
    await page.evaluate(() => { window.kasni = 60000; }); await type('B3', '7'); await name('Zaustavi').click(); const before = JSON.stringify((await state()).sheets); let downloads = 0; page.on('download', () => downloads++);
    for (const [button, where] of [['Od manjeg prema većem (A do Ž)', 'C2'], ['Filtriraj', 'A1'], ['Dodaj u tekst', 'A1'], ['PNG', 'A1']]) {
      await go(where); await page.evaluate(() => { document.getElementById('trakaPoruka').textContent = document.getElementById('trakaPotvrda').textContent = ''; }); if (button === 'Filtriraj') await sieve('Zagreb'); else await name(button).click(); await says('Izračun je zaustavljen');
    }
    assert.equal(JSON.stringify((await state()).sheets), before); assert.equal(downloads, 0); assert.equal(await page.evaluate(() => editor.querySelectorAll('[data-fig]').length), 0);
    await page.evaluate(() => { window.kasni = 0; }); await name('Izračunaj').click();
    // nazivi koje Studio ne prepozna
    await start({ A1: 10, B1: 20, A2: 3, B2: 4, A3: 1, B3: 2 }); const first = dialog.getByLabel('Prvi redak tablice'); assert.equal(await first.inputValue(), ''); await first.selectOption('da'); await go('A2'); await name('Od manjeg prema većem (A do Ž)').click(); await says('Sortirano'); assert.deepEqual(await column('A', 3), [10, 1, 3]);
    // i obrnuto: nazivi s godinama mogu biti podaci
    await start({ A1: 'Grad', B1: 2023, C1: 2024, A2: 'Zadar', B2: 2, C2: 3, A3: 'Osijek', B3: 9, C3: 1 }); await dialog.getByLabel('Prvi redak tablice').selectOption('ne'); await go('A2'); await name('Od manjeg prema većem (A do Ž)').click(); await says('Sortirano'); assert.deepEqual(await column('A', 3), ['Grad', 'Osijek', 'Zadar']);
    // „Poništi” ne vraća izbor za prvi redak na zadano
    await type('A5', '7'); await page.getByRole('button', { name: 'Poništi promjenu' }).click(); await grid.waitFor(); await open('Sortiraj i filtriraj'); assert.equal(await dialog.getByLabel('Prvi redak tablice').inputValue(), 'ne');
    // Izbor pripada svom listu: novi list ga nema, a „Poništi” i povratak na prvi list ga ne prenose
    const firstRow = () => dialog.getByLabel('Prvi redak tablice').inputValue(), undoStep = async () => { await page.getByRole('button', { name: 'Poništi promjenu' }).click(); await grid.waitFor(); await open('Sortiraj i filtriraj'); };
    await start({ A1: 'Ime', B1: 'Bod', A2: 'b', B2: 2, A3: 'a', B3: 1 }); await dialog.getByLabel('Prvi redak tablice').selectOption('ne');
    await name('Novi list').click(); assert.equal(await firstRow(), '', 'novi list'); await dialog.getByLabel('Prvi redak tablice').selectOption('da');
    await undoStep(); assert.equal(await firstRow(), 'ne', 'nakon poništavanja novog lista vrijedi izbor prvog');
    await name('Novi list').click(); assert.equal(await firstRow(), '', 'novi list istog naziva'); await name('List1').click(); assert.equal(await firstRow(), 'ne');
    // izbor ide s listom i kad se list preimenuje
    await open('List'); await dialog.getByLabel('Naziv lista').fill('Podaci o bodovima'); await dialog.getByLabel('Naziv lista').press('Enter'); await open('Sortiraj i filtriraj'); assert.equal(await firstRow(), 'ne', 'preimenovan list');
    // izmjena nakon koje se tablica ne bi mogla spremiti vraća se i to se vidi; sljedeća se sprema
    await start({ A1: 'a', A2: 'b' }); await open('Redci i stupci'); await page.evaluate(() => { window.pravi = TablUredi.hideRows; TablUredi.hideRows = (s, si) => { s.sheets[si].hide = [-1]; }; });
    const kept = await page.evaluate(() => doc.strokes.length); await go('A2'); await name('Sakrij retke').click(); await says('nije provedena'); assert.equal(await page.evaluate(() => doc.strokes.length), kept);
    await page.waitForFunction(() => document.getElementById('tabl-1-0')?.textContent === 'b'); await page.evaluate(() => { TablUredi.hideRows = window.pravi; });
    await type('A3', 'c'); assert.deepEqual(await column('A', 3), ['a', 'b', 'c']); assert.equal((await state()).sheets[0].hide, undefined);
    assert.deepEqual(errors, []); console.log('skriveni redci i izračun: u redu');
  } catch (e) { failed++; console.error('skriveni redci i izračun:', e.stack || e, errors); await page.screenshot({ path: join(out, 'tablica-pad-skriveni.png') }).catch(() => {}); }
  await ctx.close();
}
// Upis koji nije potvrđen (u ćeliji ili u redu s formulom) ne gubi se kad se studio zatvori ili napusti bez klika mišem.
if (!only || only === '1280') {
  const errors = [], ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  const ways = {
    'X mišem': () => page.locator('#close').click(),
    'zatvaranje bez pokazivača': () => page.evaluate(() => close()),
    'drugi studij': () => page.evaluate(() => startPro10('stats')),
    'U bilježnicu tipkovnicom': () => page.evaluate(() => [...document.querySelectorAll('#dialog button')].find((b) => b.textContent === 'U bilježnicu').click()),
    'odlazak sa stranice': () => page.evaluate(() => window.dispatchEvent(new Event('pagehide'))),
  };
  try {
    await page.goto(file + '?prikaz=plan'); await waitStorage(page);
    await page.evaluate(() => { if (dialog.open) close(); return startPro10('calc'); }); await page.locator('.tablGrid').waitFor(); await page.evaluate(() => close());
    for (const [big, where, names] of [[false, 'ćelija', Object.keys(ways)], [false, 'red s formulom', Object.keys(ways)], [true, 'ćelija', ['zatvaranje bez pokazivača', 'odlazak sa stranice']]]) for (const name of names) for (const [text, want] of [['upisano', 'upisano'], ['=1+1', '=1+1'], ['=1+', "'=1+"]]) {
      await page.evaluate((big) => { if (dialog.open) close(); const s = TablUredi.blank(); if (big) for (let r = 1; r <= 1600; r++) s.sheets[0].cells['B' + r] = r; const d = newDoc(false); useDoc(d, 'ink'); openPro10('calc', d, s); window.work = d; }, big);
      await page.locator('.tablGrid').waitFor(); if (where === 'ćelija') await page.locator('.tablGrid').focus(); else await page.locator('.tablFx').click(); await page.keyboard.type(text);
      await ways[name]();
      // Nedovršena formula ostaje kao tekst, da upisano ne nestane.
      await page.waitForFunction((v) => [work.strokes.filter((q) => q.media?.mode === 'calc').at(-1).media.state.sheets[0].cells.A1].flat()[0] === v, want, { timeout: 4000 })
        .catch(() => assert.fail(`${big ? 'velika tablica, ' : ''}${where}, ${name}: ${text} je izgubljen`));
    }
    // Skrivanje kartice preglednika sprema dovršen upis, a nedovršenu formulu ostavlja u polju.
    await page.evaluate(() => { if (dialog.open) close(); const d = newDoc(false); useDoc(d, 'ink'); openPro10('calc', d, TablUredi.blank()); window.work = d; });
    await page.locator('.tablGrid').focus(); await page.keyboard.type('=SUM(');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    assert.equal(await page.locator('.tablEdit').inputValue(), '=SUM(');
    assert.deepEqual(errors, []); console.log('nepotvrđen upis: u redu');
  } catch (e) { failed++; console.error('nepotvrđen upis:', e.stack || e, errors); }
  await ctx.close();
}
await browser.close(); server.stop();
if (failed) process.exit(1);
