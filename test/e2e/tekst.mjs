#!/usr/bin/env node
// P-088: bogatiji tekst bilješke. Boje, marker i okviri tipkovnicom, mišem i dodirom, pa sve što poslije čita isti tekst:
// povijest, reprodukcija, spremanje, kopije, pretraga, ispis, Word i paket. Pokretanje: npm run build && node test/e2e/tekst.mjs [dio naziva]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, out, serve, waitStorage } from './podaci-pomocno.mjs';
import { KONTRAST } from './kontrast.mjs';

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
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $('scrollText').scrollWidth <= $('scrollText').clientWidth), true, 'vodoravno prelijevanje');
    if (naziv.includes('svijetlo')) assert.equal(await page.locator('#editor [data-box]').first().evaluate((b) => getComputedStyle(b).backgroundColor), 'rgb(234, 241, 251)');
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

await browser.close(); server.stop();
if (failed) { console.error('palo:', failed); process.exit(1); }
console.log('tekst: sve prošlo');
