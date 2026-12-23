#!/usr/bin/env node
// P-088: bogatiji tekst bilješke. Boje, marker i okviri tipkovnicom, mišem i dodirom, pa sve što poslije čita isti tekst:
// povijest, reprodukcija, spremanje, kopije, pretraga, ispis, Word i paket. Pokretanje: npm run build && node test/e2e/tekst.mjs [dio naziva]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, out, serve, waitStorage } from './podaci-pomocno.mjs';
import { KONTRAST } from './kontrast.mjs';
import { valjani } from '../fixtures/ai/odgovori.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch(), server = await serve(), app = server.url + 'index.html?prikaz=plan';
let failed = 0;
async function tok(naziv, fn, options = { viewport: { width: 1280, height: 800 } }) {
  if (process.argv[2] && !naziv.includes(process.argv[2])) return;
  const ctx = await browser.newContext({ acceptDownloads: true, ...options }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  try {
    await page.goto(app); await waitStorage(page);
    await page.evaluate(() => { if (dialog.open) close(); useDoc(newDoc(false), 'text'); });
    await fn(page); assert.deepEqual(errors, []); console.log('ok  ', naziv);
  } catch (e) { failed++; console.error('FAIL', naziv, e.message, errors); await page.screenshot({ path: join(out, `tekst_${naziv.replace(/[^a-z0-9]+/gi, '-')}.png`) }).catch(() => {}); }
  await ctx.close();
}
const body = (page) => page.evaluate(() => doc.body);
const boja = async (page, name) => { await page.locator('#colorMenu').click(); await page.locator('#colors14').getByRole('button', { name, exact: true }).click(); };
const okvir = async (page, name) => { await page.locator('#blockStyle').click(); await page.locator('#dialog').getByRole('button', { name }).click(); };
const saved = (page) => page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 15000 });
// Povijest mora dati točno tekst, a svako međustanje proći zatvoreni rječnik.
const provjeri = (page) => page.evaluate(() => { Draft.validate(doc.body, doc.edits); let s = ''; for (const e of doc.edits) Draft.safe(s = Draft.apply(s, e)); return doc.edits.length; });
// Bilješka s bojama i okvirom, napisana tipkovnicom.
async function primjer(page) {
  await page.locator('#editor').click();
  await page.keyboard.type('Granica niza'); await page.keyboard.press('Enter'); await page.keyboard.type('Niz teži broju');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowLeft');
  await boja(page, 'Boja teksta: crvena'); await boja(page, 'Marker: žuti');
  await okvir(page, 'Definicija');
  await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type('Poslije okvira');
  return body(page);
}
const PRIMJER = '<p>Granica niza</p><div data-box="definition"><p>Niz teži <span data-ink="red"><mark data-mark="yellow">broju</mark></span></p></div><p>Poslije okvira</p>';

await tok('boja i marker: odabir, zamjena, uklanjanje, točka umetanja, prečac', async (page) => {
  await page.locator('#editor').click(); await page.keyboard.type('abcdef');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
  await boja(page, 'Boja teksta: plava');
  assert.equal(await body(page), '<p>abc<span data-ink="blue">def</span></p>');
  await boja(page, 'Boja teksta: zelena');
  assert.equal(await body(page), '<p>abc<span data-ink="green">def</span></p>', 'nova boja zamjenjuje staru');
  await page.locator('#colorMenu').click();
  assert.equal(await page.locator('#colors14 [aria-pressed=true]').evaluateAll((a) => a.map((b) => b.getAttribute('aria-label')).join()), 'Boja teksta: zelena,Bez markera');
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#colors14').isVisible(), false);
  await boja(page, 'Bez boje'); assert.equal(await body(page), '<p>abcdef</p>');
  // samo dio obojenog teksta, bez obzira na podebljano
  await page.keyboard.press('ControlOrMeta+A'); await page.locator('[data-cmd=bold]').click(); await boja(page, 'Boja teksta: crvena');
  await page.keyboard.press('Home'); for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowRight');
  await boja(page, 'Bez boje');
  assert.equal(await page.evaluate(() => { const r = document.createElement('p'); r.innerHTML = doc.body; return [r.textContent, [...r.querySelectorAll('[data-ink]')].map((x) => x.textContent).join(), [...r.querySelectorAll('b')].map((x) => x.textContent).join('')].join('|'); }), 'abcdef|cdef|abcdef');
  // boja na točki umetanja vrijedi za ono što slijedi i ne ostavlja nevidljive znakove
  await page.evaluate(() => { editor.innerHTML = '<p><br></p>'; focusSaved(); });
  await page.keyboard.type('ab'); await boja(page, 'Boja teksta: ljubičasta'); await page.keyboard.type('cd'); await boja(page, 'Bez boje'); await page.keyboard.type('ef');
  assert.equal(await body(page), '<p>ab<span data-ink="purple">cd</span>ef</p>');
  // Ctrl+Shift+H: zadnji marker, ponovno ga skida
  await page.keyboard.press('ControlOrMeta+A'); await boja(page, 'Marker: ružičasti'); await page.keyboard.press('ControlOrMeta+Shift+H');
  assert.doesNotMatch(await body(page), /mark/); await page.keyboard.press('ControlOrMeta+Shift+H');
  assert.match(await body(page), /data-mark="pink"/); await provjeri(page);
});

await tok('okvir: promjena vrste, popis, izlaz, povratak i uklanjanje', async (page) => {
  await page.locator('#editor').click(); await page.keyboard.type('Prvi');
  await okvir(page, 'Definicija');
  assert.equal(await body(page), '<div data-box="definition"><p>Prvi</p></div><p><br></p>', 'ispod okvira ostaje mjesto za pisanje');
  await page.keyboard.press('Enter'); await page.keyboard.type('stavka'); await page.locator('[data-cmd=insertUnorderedList]').click();
  assert.equal(await body(page), '<div data-box="definition"><p>Prvi</p><ul><li>stavka</li></ul></div><p><br></p>');
  await page.locator('[data-cmd=insertUnorderedList]').click();
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.type('van');
  assert.equal(await body(page), '<div data-box="definition"><p>Prvi</p><p>stavka</p></div><p>van</p><p><br></p>', 'Enter u praznom zadnjem odlomku izlazi iz okvira');
  await page.locator('#editor [data-box] p').first().click(); await okvir(page, 'Važno za ispit');
  assert.match(await body(page), /^<div data-box="exam"><p>Prvi<\/p><p>stavka<\/p><\/div>/);
  // Backspace na početku okvira vadi prvi odlomak
  await page.keyboard.press('Home'); await page.keyboard.press('Backspace');
  assert.match(await body(page), /^<p>Prvi<\/p><div data-box="exam"><p>stavka<\/p><\/div>/);
  // više odlomaka u jedan okvir, zatim uklanjanje
  await page.keyboard.press('ControlOrMeta+A'); await okvir(page, 'Primjer');
  assert.match(await body(page), /^<div data-box="example"><p>Prvi<\/p><p>stavka<\/p><p>van<\/p>/);
  await page.locator('#blockStyle').click(); assert.equal(await page.locator('#dialog [aria-current=true]').textContent(), 'Primjer');
  await page.locator('#dialog').getByRole('button', { name: 'Ukloni okvir' }).click();
  assert.doesNotMatch(await body(page), /data-box/);
  // naslov u okviru i citat ne gube okvir
  await page.locator('#editor p').first().click(); await okvir(page, 'Napomena'); await page.locator('#quote').click();
  assert.match(await body(page), /^<div data-box="note"><blockquote>Prvi<\/blockquote><\/div>/);
  await provjeri(page);
});

// Lijepljenje kao iz preglednika: događaj s oba oblika sadržaja.
const zalijepi = (page, html, plain = '') => page.evaluate(([h, p]) => { const d = new DataTransfer(); if (h) d.setData('text/html', h); d.setData('text/plain', p); editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [html, plain]);
const tablica = async (page) => { await page.locator('#insertMenu').click(); await page.locator('#insert14').getByRole('button', { name: 'Tablica' }).click(); };
const uredi = async (page, name) => { if (!await page.locator('#table14').isVisible()) await page.locator('#tableMenu').click(); await page.locator('#table14').getByRole('button', { name, exact: true }).click(); };
// Tablica kao polje redaka; zaglavlje ima zvjezdicu.
const mreza = (page, n = 0) => page.evaluate((k) => { const t = new DOMParser().parseFromString(doc.body, 'text/html').querySelectorAll('table')[k]; return t && [...t.rows].map((r) => [...r.cells].map((c) => (c.nodeName === 'TH' ? '*' : '') + c.innerHTML.replace('<br>', '/')).join('|')); }, n);

await tok('tablica: umetanje, Tab, redci, stupci, zaglavlje, novi red, brisanje', async (page) => {
  await page.locator('#editor').click(); await page.keyboard.type('Mjerenje'); await page.keyboard.press('Enter');
  assert.equal(await page.locator('#tableMenu').isVisible(), false);
  await tablica(page); await page.keyboard.type('Uzorak'); await page.keyboard.press('Tab'); await page.keyboard.type('pH');
  assert.deepEqual(await mreza(page), ['*Uzorak|*pH|*/', '/|/|/', '/|/|/']);
  assert.match(await body(page), /^<p>Mjerenje<\/p><table>.*<\/table><p><br><\/p>$/);
  await uredi(page, 'Obriši stupac'); assert.deepEqual(await mreza(page), ['*Uzorak|*/', '/|/', '/|/']);
  await uredi(page, 'Stupac lijevo'); await uredi(page, 'Redak ispod'); assert.deepEqual(await mreza(page), ['*Uzorak|*/|*/', '/|/|/', '/|/|/', '/|/|/']);
  await uredi(page, 'Obriši redak'); await uredi(page, 'Redak zaglavlja'); assert.equal((await mreza(page))[0], '*Uzorak|*/|*/'.replaceAll('*', ''));
  await uredi(page, 'Redak zaglavlja'); await page.keyboard.press('Escape');
  // Tab u zadnjoj ćeliji dodaje redak, Shift+Tab ide natrag, Enter je novi red u ćeliji
  await page.locator('#editor td').last().click(); await page.keyboard.type('x'); await page.keyboard.press('Tab'); await page.keyboard.type('y'); await page.keyboard.press('Enter'); await page.keyboard.type('z');
  assert.deepEqual((await mreza(page)).slice(2), ['/|/|x', 'y/z|/|/']);
  await page.keyboard.press('Shift+Tab'); await page.keyboard.type('1'); assert.equal((await mreza(page))[2], '/|/|x1');
  // Backspace na početku i Delete na kraju ćelije ne spajaju ćelije
  await page.keyboard.press('Home'); await page.keyboard.press('Backspace'); await page.keyboard.press('End'); await page.keyboard.press('Delete'); assert.equal((await mreza(page))[2], '/|/|x1');
  // odabir preko ćelija: brišu se sadržaji, tablica ostaje
  await page.evaluate(() => { const c = editor.querySelectorAll('th,td'), r = document.createRange(); r.setStart(c[0].firstChild, 2); r.setEnd(c[8].firstChild, 1); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await page.keyboard.press('Delete'); assert.deepEqual(await mreza(page), ['*/|*/|*/', '/|/|/', '/|/|/', 'y/z|/|/']);
  await page.locator('#undoText').click(); assert.equal((await mreza(page))[0], '*Uzorak|*/|*/');
  await page.evaluate(() => { const c = editor.querySelectorAll('td'), r = document.createRange(); r.setStart(editor.firstChild.firstChild, 3); r.setEnd(c[1], 0); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await page.keyboard.type('k'); assert.match(await body(page), /^<p>Mjek<\/p><table>/); assert.equal((await mreza(page)).length, 4);
  await provjeri(page);
  // izlaz iz tablice tipkovnicom i brisanje cijele tablice
  await page.locator('#editor td').last().click(); await page.keyboard.press('Escape'); await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement === editor), false, 'Escape pa Tab izlazi iz tablice');
  await page.locator('#editor td').last().click(); await uredi(page, 'Obriši tablicu'); assert.doesNotMatch(await body(page), /table/);
  assert.equal(await page.locator('#tableMenu').isVisible(), false); await provjeri(page);
});

await tok('tablica: mjesto iznad i ispod, stil i crtež u ćeliji', async (page) => {
  await page.locator('#editor').click(); await tablica(page); await page.keyboard.type('a');
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowUp'); await page.keyboard.type('Iznad');
  assert.match(await body(page), /^<p>Iznad<\/p><table><tbody><tr><th>a<\/th>/);
  await page.locator('#editor th').first().click(); await page.locator('#quote').click(); await page.locator('[data-cmd=insertUnorderedList]').click();
  assert.match(await body(page), /<tr><th>a<\/th>/, 'popis i citat ne razbijaju tablicu');
  await page.keyboard.press('ControlOrMeta+A'); await page.locator('#editor th').first().click(); await page.keyboard.press('Shift+Home'); await boja(page, 'Boja teksta: crvena');
  assert.match(await body(page), /<th><span data-ink="red">a<\/span><\/th>/);
  await okvir(page, 'Primjer'); assert.match(await body(page), /<div data-box="example"><table>.*<\/table><\/div><p>/);
  await page.evaluate(() => { Rich.insertHTML(editor, Draft.figure(1)); recordText('figure'); });
  assert.match(await body(page), /<\/table><p><span data-fig="1"/, 'crtež ide ispod tablice');
  await provjeri(page);
});

await tok('lijepljenje: Excel, Word, tekst s tabulatorima, boje iz Studija, nepouzdan sadržaj', async (page) => {
  const novo = () => page.evaluate(() => { useDoc(newDoc(false), 'text'); focusSaved(); });
  await novo(); await page.keyboard.type('Prije');
  await zalijepi(page, `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><style>td{mso-number-format:General}</style></head><body><!--StartFragment-->
    <table border=0 style='border-collapse:collapse'><col width=64><tr height=20><td class=xl65 colspan=2 onclick="x()">Mjera <b>1</b></td><td>3,5</td></tr>
    <tr><td rowspan=2>a &amp; b</td><td>  1 </td><td><img src=x onerror="document.title='pao'">2</td></tr><tr><td></td><td>4</td></tr></table><!--EndFragment--></body></html>`, 'x');
  assert.deepEqual(await mreza(page), ['Mjera <b>1</b>|/|3,5', 'a &amp; b|1|2', '/|/|4']);
  assert.match(await body(page), /^<p>Prije<\/p><table>.*<\/table><p><br><\/p>$/);
  // u ćeliju: vrijednosti se upisuju od nje nadalje, tablica raste
  await page.locator('#editor td').last().click(); await zalijepi(page, '', '7\t8\n9\t10\n');
  assert.deepEqual(await mreza(page), ['Mjera <b>1</b>|/|3,5|/', 'a &amp; b|1|2|/', '/|/|7|8', '/|/|9|10']); await provjeri(page);
  // Word: odlomci oko tablice, više odlomaka u ćeliji, zaglavlje
  await novo(); await zalijepi(page, `<div class=WordSection1><h1 style='x'>Naslov</h1><p class=MsoNormal>Uvod <span style='mso-x:1'>tekst</span><o:p></o:p></p><table class=MsoTableGrid><thead><tr><th><p>Tvar</p></th><th><p>M</p></th></tr></thead><tr><td><p>H2O</p><p>voda</p></td><td><p>18<o:p>&nbsp;</o:p></p></td></tr></table><p>Kraj</p></div>`, 'x');
  assert.equal(await body(page), '<h1>Naslov</h1><p>Uvod tekst</p><table><tbody><tr><th>Tvar</th><th>M</th></tr><tr><td>H2O<br>voda</td><td>18</td></tr></tbody></table><p>Kraj</p>');
  // boje i okvir iz druge bilješke; nepoznata imena otpadaju
  await novo(); await zalijepi(page, '<span data-ink="red" style="color:blue">Pojam</span> <mark data-mark="zlo">a</mark>', 'x'); assert.equal(await body(page), '<p><span data-ink="red">Pojam</span> a</p>');
  await page.keyboard.type('!'); assert.match(await body(page), /a!<\/p>$|!<\/p>$/);
  await zalijepi(page, '<div data-box="exam"><p>Pitanje</p></div>', 'x'); assert.match(await body(page), /<div data-box="exam"><p>Pitanje<\/p><\/div><p><br><\/p>$/);
  // običan kôd s uvlakom ostaje tekst, prevelika tablica također
  await novo(); await zalijepi(page, '', '\tif (a)\n\treturn;'); assert.doesNotMatch(await body(page), /table/);
  await novo(); await zalijepi(page, '', Array(201).fill('a\tb').join('\n')); assert.doesNotMatch(await body(page), /table/); assert.match(await page.locator('#toast').textContent(), /najviše 200 redaka/);
  assert.notEqual(await page.title(), 'pao'); await provjeri(page);
});

await tok('tablica: ponovno otvaranje, reprodukcija, pretraga, ispis, Word, paket', async (page) => {
  await page.locator('#editor').click(); await zalijepi(page, '<table><tr><th>Uzorak</th><th>pH</th></tr><tr><td>kiša</td><td>5,6</td></tr></table>', 'x');
  const b = await body(page); await saved(page);
  assert.equal(await page.evaluate(() => { seekTo(timeline.end); return textFrame.innerHTML.replace(/<span class="cursor".*?<\/span>/, ''); }), b); await page.evaluate(() => toEdit());
  const id = await page.evaluate(() => doc.id); await page.reload(); await waitStorage(page);
  assert.deepEqual(await page.evaluate((k) => { if (dialog.open) close(); useDoc(docs.get(k), 'text'); return [doc.body, doc.schemaVersion, Devices8.versionOf(doc), Versions.filterNotes([doc], 'kisa').length]; }, id), [b, 14, 3, 1]);
  await page.evaluate(() => findInNote()); await page.locator('.findNote input').fill('kiša'); assert.equal((await page.locator('.jumpText').allTextContents()).join(), 'kiša 5,6'); await page.evaluate(() => close());
  await page.emulateMedia({ media: 'print' });
  assert.deepEqual(await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const t = document.querySelector('#print13 table'), s = getComputedStyle(t.querySelector('td')); return [t.rows.length, s.borderTopStyle, getComputedStyle(t).display]; }), [2, 'solid', 'table']);
  await page.evaluate(() => dispatchEvent(new Event('afterprint'))); await page.emulateMedia({ media: null });
  await page.locator('#transfer').click(); assert.match(await page.locator('#dialog .para').first().textContent(), /Uzorak \| pH; kiša \| 5,6/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi DOCX' }).click()]);
  assert.match(readFileSync(await dl.path(), 'utf8'), /<w:tbl>.*kiša.*<\/w:tbl><w:p>/); await page.evaluate(() => close());
  assert.deepEqual(await page.evaluate(async () => { await Ucitavanje.treba('izvoz'); return Izvoz12.sections(doc.body)[0].paragraphs; }), [{ style: 'p', text: 'Uzorak | pH' }, { style: 'p', text: 'kiša | 5,6' }]);
  // čitač zaslona vidi tablicu, zaglavlja i ćelije
  const cdp = await page.context().newCDPSession(page); const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  for (const role of ['table', 'columnheader', 'cell']) assert.ok(nodes.some((n) => !n.ignored && n.role?.value === role), role);
});

await tok('nepouzdana oznaka: Draft.clean zadržava samo imena s popisa', async (page) => {
  const r = await page.evaluate(() => {
    const t = new DOMParser().parseFromString('<p><span data-ink="red" style="position:fixed" onclick="x()">a</span><span data-ink="evil">b</span><mark>c</mark><mark data-mark="pink"><img src=x onerror=x>d</mark></p>' +
      '<div data-box="exam" class="x"><div data-box="note"><p>e</p></div></div><div data-box="zlo"><p>f</p></div><ul><li><div data-box="note"><p>g</p></div></li></ul><div data-box="note"></div>', 'text/html').body;
    return Draft.safe(Draft.clean(t));
  });
  assert.equal(r, '<p><span data-ink="red">a</span>bc<mark data-mark="pink">d</mark></p><div data-box="exam"><p>e</p></div><div><p>f</p></div><ul><li><p>g</p></li></ul>');
});

await tok('poništavanje, reprodukcija, varijanta, ponovno otvaranje i Oporavak', async (page) => {
  assert.equal(await primjer(page), PRIMJER);
  await page.locator('#undoText').click(); assert.doesNotMatch(await body(page), /Poslije/);
  await page.locator('#undoText').click(); assert.doesNotMatch(await body(page), /data-box/);
  await page.locator('#redoText').click(); await page.locator('#redoText').click(); assert.equal(await body(page), PRIMJER);
  assert.equal(await page.evaluate(() => editor.innerHTML), PRIMJER);
  await provjeri(page); await saved(page);
  const kraj = await page.evaluate(() => { seekTo(timeline.end); const zadnje = textFrame.innerHTML.replace(/<span class="cursor".*?<\/span>/, ''); return [zadnje, Versions.at(doc, timeline, timeline.end).body, getComputedStyle(textFrame.querySelector('[data-ink]')).color, getComputedStyle(textFrame.querySelector('[data-box]'), '::before').content]; });
  assert.deepEqual(kraj, [PRIMJER, PRIMJER, 'rgb(255, 157, 148)', '"Definicija"']);
  await page.evaluate(() => toEdit());
  await page.evaluate(() => Ucitavanje.treba('tijek')); const fork = await page.evaluate(() => ProjectReplay11.fork(doc, ProjectReplay11.trace(doc).rows.length - 1).body);
  assert.equal(fork, PRIMJER);
  const id = await page.evaluate(() => doc.id);
  await page.reload(); await waitStorage(page);
  assert.deepEqual(await page.evaluate((k) => [docs.get(k)?.body, docs.get(k)?.schemaVersion, storage11.failed], id), [PRIMJER, 13, 0]);
  await page.evaluate((k) => { if (dialog.open) close(); useDoc(docs.get(k), 'text'); return recovery11(doc); }, id);
  await page.getByRole('button', { name: 'Napravi kopiju' }).click();
  await page.waitForFunction(() => /je spremljena/.test(document.querySelector('.rcStatus11')?.textContent || ''), null, { timeout: 10000 });
  await page.locator('.rcRow11').first().click(); await page.getByRole('button', { name: 'Vrati kao novi rad' }).click();
  await page.waitForFunction(() => /oporavak/i.test(doc.name), null, { timeout: 10000 });
  assert.equal(await body(page), PRIMJER);
});

await tok('pretraga, ispis, Word, paket i šifrirana kopija', async (page) => {
  await primjer(page); await saved(page);
  assert.equal(await page.evaluate(() => [Versions.bodyText(doc.body), Versions.filterNotes([doc], 'tezi broju').length].join('|')), 'Granica niza Niz teži broju Poslije okvira|1');
  await page.evaluate(() => findInNote()); await page.locator('.findNote input').fill('broju');
  assert.equal(await page.locator('.jumpText').allTextContents().then((a) => a.join('|')), 'Niz teži broju'); await page.evaluate(() => close());
  // ispis
  await page.emulateMedia({ media: 'print' });
  const ispis = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const h = document.getElementById('print13'), b = h.querySelector('[data-box]'), s = (e, p) => getComputedStyle(e, p); return [h.querySelector('.printText13').innerHTML, s(b).backgroundColor, s(b, '::before').content, s(h.querySelector('[data-ink]')).color, s(b).printColorAdjust || s(b).webkitPrintColorAdjust]; });
  assert.deepEqual(ispis, [PRIMJER, 'rgb(234, 241, 251)', '"Definicija"', 'rgb(168, 38, 28)', 'exact']);
  await page.evaluate(() => dispatchEvent(new Event('afterprint'))); await page.emulateMedia({ media: null });
  // Word
  await page.locator('#transfer').click(); await page.getByRole('button', { name: 'Odaberi sve' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi DOCX' }).click()]);
  const word = readFileSync(await dl.path(), 'utf8');
  assert.match(word, /Definicija<\/w:t>/); assert.match(word, /w:fill="FFE98A"/); assert.match(word, /<w:color w:val="A8261C"\/>/);
  await page.evaluate(() => close());
  // paket: bez boja, naslov okvira kao zaseban odlomak; oblik bloka isti kao dosad
  const paket = await page.evaluate(async () => { await Ucitavanje.treba('izvoz'); const rows = Izvoz12.collect(doc); const p = await Izvoz12.build(doc, [rows[0]], true); const r = await DucturaPaket.readPackage(p.bytes || p); return [r.ok, r.errors, r.blocks?.[0].data]; });
  assert.deepEqual(paket, [true, [], { format: 'ductura-tekst-1', paragraphs: ['Granica niza', 'Definicija', 'Niz teži broju', 'Poslije okvira'].map((text) => ({ style: 'p', text })) }]);
  // šifrirana kopija i natrag
  const uvoz = await page.evaluate(async () => {
    const code = Devices8.passcode(), clear = await (await sealedNote(doc)).arrayBuffer();
    const f = new Uint8Array(await (await Devices8.wrap(clear, code, { version: Devices8.versionOf(doc) })).arrayBuffer());
    await inspectCopy8(new File([await Devices8.unwrap(f, code)], 'Kopija.json')); return f[8];
  });
  assert.equal(uvoz, 2); assert.match(await page.locator('#dialog').textContent(), /Otisak i lanac promjena podudaraju se/);
  await page.getByRole('button', { name: 'Ipak stvori kopiju' }).click(); assert.equal(await body(page), PRIMJER);
  // nepoznato oblikovanje iz još novije inačice: jasna poruka, ništa nije uvezeno
  const n = await page.evaluate(async () => { const n = docs.size, d = payload(doc); d.body = '<p><b data-novo="1">x</b></p>'; d.edits = [Draft.delta('', d.body, 1, 'typing')]; await inspectCopy8(new File([JSON.stringify({ format: 'ductura-note-3', data: d })], 'Nova.json')); return docs.size - n; });
  assert.equal(n, 0); assert.match(await page.locator('#dialog').textContent(), /oblikovanje koje ova inačica Studija ne poznaje.*Ništa nije uvezeno/);
});

for (const [naziv, options] of [['320', { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }], ['390', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }],
  ['740x330', { viewport: { width: 740, height: 330 }, hasTouch: true, isMobile: true }], ['1280', { viewport: { width: 1280, height: 800 } }], ['1280 svijetlo', { viewport: { width: 1280, height: 800 } }]]) {
  await tok(`raspored ${naziv}: traka s bojama stane, kontrast, ime i veličina gumba`, async (page) => {
    await page.evaluate(() => { const d = doc, h = Object.keys(Draft.BOXES).map((b, i) => `<div data-box="${b}"><p>Okvir <mark data-mark="${Object.keys(Draft.MARKERS)[i]}">marker <span data-ink="${Object.keys(Draft.INKS)[i]}">boja</span></mark> <span data-ink="${Object.keys(Draft.INKS)[4 - i]}">boja</span></p></div>`).join('') + '<p>kraj</p>'; d.edits.push(Draft.delta('', h, Date.now(), 'typing')); d.body = h; useDoc(d, 'text'); });
    if (naziv.includes('svijetlo')) await page.evaluate(() => document.body.classList.add('light'));
    const press = (l) => (options.hasTouch ? l.tap() : l.click());
    await page.locator('#colorMenu').scrollIntoViewIfNeeded(); await press(page.locator('#colorMenu'));
    const box = await page.locator('#colors14').boundingBox(), { width, height } = options.viewport;
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, JSON.stringify(box));
    for (const b of await page.locator('.swatch14').all()) { const r = await b.boundingBox(); assert.ok(Math.min(r.width, r.height) >= (options.hasTouch ? 44 : 40), JSON.stringify(r)); assert.ok(r.x >= box.x && r.x + r.width <= box.x + box.width + .5); }
    await page.keyboard.press('Escape');
    // široka tablica pomiče se unutar sebe, a ploče „Umetni” i „Uredi tablicu” stanu na zaslon
    await page.evaluate(() => { editor.focus(); const r = document.createRange(); r.selectNodeContents(editor); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
    for (const [gumb, ploca] of [['#insertMenu', '#insert14'], ['#tableMenu', '#table14']]) {
      await page.locator(gumb).scrollIntoViewIfNeeded(); await press(page.locator(gumb)); const p = await page.locator(ploca).boundingBox();
      assert.ok(p.x >= 0 && p.x + p.width <= width && p.y + p.height <= height, ploca + JSON.stringify(p));
      assert.deepEqual(await page.locator(ploca + ' button').evaluateAll((a) => a.filter((b) => b.scrollWidth > b.clientWidth || b.offsetHeight < 44).map((b) => b.textContent)), [], 'natpis izlazi iz gumba');
      if (ploca === '#table14') { for (let i = 0; i < 5; i++) await press(page.locator('#table14').getByRole('button', { name: 'Stupac desno' })); await page.screenshot({ path: join(out, `tekst_tablica_${naziv.replace(' ', '-')}.png`) }); await page.keyboard.press('Escape'); }
      else await press(page.locator(ploca).getByRole('button', { name: 'Tablica' }));
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $('scrollText').scrollWidth <= $('scrollText').clientWidth), true, 'vodoravno prelijevanje');
    if (naziv.includes('svijetlo')) assert.equal(await page.locator('#editor [data-box]').first().evaluate((b) => getComputedStyle(b).backgroundColor), 'rgb(234, 241, 251)');
    assert.deepEqual(await page.locator('#editor [data-box]').evaluateAll((a) => a.map((b) => { const s = getComputedStyle(b); return new Set(['Top', 'Right', 'Bottom', 'Left'].map((k) => s[`border${k}Width`] + s[`border${k}Color`])).size; })), [1, 1, 1, 1, 1], 'rub okvira je jednak sa svih strana');
    assert.deepEqual(await page.evaluate(KONTRAST), []);
    await page.screenshot({ path: join(out, `tekst_${naziv.replace(' ', '-')}.png`) });
    // dijalog sa stilovima: svi okviri dohvatljivi
    await page.evaluate(() => { const r = document.createRange(); r.setStart(editor.querySelector('[data-box] p').firstChild, 1); editor.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await page.locator('#blockStyle').scrollIntoViewIfNeeded(); await press(page.locator('#blockStyle'));
    assert.equal(await page.locator('#colors14').isVisible(), false, 'dodir izvan trake je zatvara'); await press(page.locator('#dialog').getByRole('button', { name: 'Pitanje' }));
    assert.match(await body(page), /^<div data-box="question"/);
  }, options);
}

await tok('čitač zaslona i tipkovnica: imena, stanje, naslov okvira', async (page) => {
  await primjer(page);
  await page.locator('#colorMenu').focus(); await page.keyboard.press('Enter');
  assert.equal(await page.locator('#colorMenu').getAttribute('aria-expanded'), 'true');
  const cdp = await page.context().newCDPSession(page); const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const names = (role) => nodes.filter((n) => !n.ignored && n.role?.value === role).map((n) => n.name?.value);
  for (const n of ['Boja i marker', 'Boja teksta: plava', 'Marker: zeleni', 'Bez boje']) assert.ok(names('button').includes(n), n);
  for (const n of ['Boja teksta', 'Marker']) assert.ok(names('group').includes(n), n);
  assert.ok(names('StaticText').includes('Definicija'), 'naslov okvira čitač izgovara');
  // do boje se dolazi samo tipkovnicom
  let hit = ''; for (let i = 0; i < 25 && hit !== 'Boja teksta: plava'; i++) { await page.keyboard.press('Tab'); hit = await page.evaluate(() => document.activeElement.getAttribute('aria-label')); }
  assert.equal(hit, 'Boja teksta: plava'); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement === editor), true, 'fokus se vraća u tekst');
  await page.keyboard.type('xy'); assert.match(await body(page), /<span data-ink="blue">xy<\/span>/);
});

// Isti rad s bogatim tekstom, Statistikom i crtežom uz AI alat: inačica rječnika ne smije ugasiti zaštitu podataka ni oznake.
await tok('zajedno: tablica i boje uz Statistiku i crtež uz AI alat', async (page) => {
  const BOGATO = '<h2>Nalaz</h2><div data-box="definition"><p>Skupine se <mark data-mark="yellow">razlikuju</mark></p></div><table><tbody><tr><th>Skupina</th><th>N</th></tr><tr><td><span data-ink="red">A</span></td><td>12</td></tr></tbody></table><p>Kraj</p>';
  await page.evaluate(async (html) => {
    await Ucitavanje.treba('statistika', 'veza', 'izvoz', 'pregled');
    const s = StatIzvjestaj.initial(); s.demo = false;
    s.vars.push({ name: 'Tajna varijabla', level: 2, labels: [], miss: [], x: Array.from({ length: s.vars[0].x.length }, (_, i) => i ? i : 73219.5) });
    const d = newDoc(false); d.name = 'Izmišljeni nalaz'; d.studio = 'stats'; d.strokes.push(Pro10.record('stats', s, 'Početni prikaz', 1));
    d.body = html; d.edits = [Draft.delta('', html, Date.now())]; useDoc(d, 'ink'); storeDoc(d);
    await addProBoard10(d, canvas10('stats', s), 'stats', s); close(); await aiCrtez();
  }, BOGATO);
  await page.getByRole('button', { name: 'Dijagram toka', exact: true }).click();
  await page.getByLabel('Što crtež treba prikazati').fill('Izmišljeni opis postupka'); await page.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat');
  await page.getByLabel('Odgovor AI alata').fill(valjani['dijagram-toka']); await page.getByRole('button', { name: 'Provjeri i prikaži' }).click();
  await page.getByRole('button', { name: 'Umetni na platno' }).click(); await page.waitForFunction(() => dialog.dataset.page === 'board' && Board.prompts(doc) === 1);
  await saved(page); await page.reload(); await waitStorage(page);
  await page.evaluate(() => { const d = [...docs.values()].find((q) => q.name === 'Izmišljeni nalaz'); if (dialog.open) close(); useDoc(d, 'text'); return Ucitavanje.treba('statistika', 'veza', 'izvoz', 'pregled'); });
  assert.equal(await body(page), BOGATO); assert.equal(await page.evaluate(() => Draft.version(doc)), 14);
  // kopije: podaci samo uz izbor, tekst i podrijetlo crteža uvijek cijeli
  const kopije = await page.evaluate(async () => {
    const row = async (included) => { const t = await (await sealedNote(doc, included)).text(), d = JSON.parse(t).data; Papers.validate(d); return [t.includes('73219.5'), d.body, Board.prompts(d), Board.origins(Board.visible(d.board)).map((g) => g.origin.tool)]; };
    return [await row(false), await row(true), JSON.stringify(payload(doc)).includes('73219.5')];
  });
  assert.deepEqual(kopije, [[false, BOGATO, 1, ['Izmišljeni alat']], [true, BOGATO, 1, ['Izmišljeni alat']], true]);
  // prije svake pune kopije piše i za podatke i za upit
  for (const open of ['plainCopy8(doc,()=>{})', 'lockedCopy8(doc)', 'peer10()']) {
    await page.evaluate((code) => { close(); (0, eval)(code); }, open);
    await page.waitForFunction(() => /podatke iz Statistike/.test(dialog.innerText) && /[Uu]pit[ei] za AI alat/.test(dialog.innerText), null, { timeout: 10000 }).catch(() => assert.fail(open + ' ne spominje podatke ili upit'));
  }
  // paket sa svime: tekst, prikaz bez podataka i oznaka crteža
  await page.evaluate(() => { close(); return izvoz12(doc); }); await page.waitForSelector('.izList12 input');
  for (const c of await page.locator('.izList12 input').all()) await c.check();
  assert.match(await page.locator('.izAi12').innerText(), /Uz crtež ide i upit za AI alat/);
  assert.equal(await page.locator('#dialog').getByLabel('Uključi podatke (cijela tablica bit će vidljiva primatelju)').isChecked(), false);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spremi paket' }).click()]), bytes = readFileSync(await dl.path());
  assert.equal(bytes.includes('73219.5'), false, 'podaci nisu u paketu');
  const paket = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return { ok: r.ok, errors: r.errors, ai: r.blocks.filter((q) => q.data.ai).map((q) => [q.title.includes('navedeno: iz AI alata'), q.data.ai[0].tool]), text: r.blocks.flatMap((q) => q.data.paragraphs?.map((p) => p.text) || []) }; }, [...bytes]);
  assert.equal(paket.ok, true, String(paket.errors)); assert.ok(paket.ai.length); for (const a of paket.ai) assert.deepEqual(a, [true, 'Izmišljeni alat']);
  for (const t of ['Definicija', 'Skupine se razlikuju', 'Skupina | N', 'A | 12']) assert.ok(paket.text.includes(t), t + ' u ' + JSON.stringify(paket.text));
  // kopija bez podataka otvara se kao novi rad s istim tekstom
  const json = await page.evaluate(async () => (await sealedNote(doc, false)).text()); await page.evaluate(() => close());
  await page.evaluate(async (t) => { await inspectCopy8(new File([t], 'Kopija.json', { type: 'application/json' })); }, json);
  await page.locator('#dialog').getByRole('button', { name: /^Uvezi/ }).first().click();
  await page.waitForFunction(() => docs.size > 1 && doc.strokes[0]?.media?.state.closed === 1); assert.equal(await body(page), BOGATO); await provjeri(page);
});

await browser.close(); server.stop();
if (failed) { console.error('palo:', failed); process.exit(1); }
console.log('tekst: sve prošlo');
