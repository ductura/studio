#!/usr/bin/env node
// Glavni tokovi u sva tri motora: Chromium, WebKit (motor Safarija) i Firefox. Bez CDP-a, samo ono što Playwright nudi svima.
// Playwrightov WebKit na Linuxu NIJE Safari na iPadu ili iPhoneu: nema Apple Pencila, sustavne tipkovnice, dodavanja na početni
// zaslon ni iOS-ovih granica memorije. Ti koraci ostaju ručni (docs/PROVJERA-UREDAJI.md).
// Pokretanje: npm run build && PREGLEDNIK=webkit node test/e2e/preglednici.mjs [dio naziva toka]
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { devices } from 'playwright';
import { napraviPdf } from '../pomocno/pdf.mjs';
import { file, launch, obavijestMotora, out, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch();
const server = await serve();
const app = server.url + 'index.html';
const chromium = PREGLEDNIK === 'chromium';
const DESKTOP = { viewport: { width: 1280, height: 800 } };
const STUDIJI = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'tech', 'arch', 'art', 'circuit', 'beams', 'chem', 'music', 'graphic', 'stats', 'diagrams','forms', 'calc'];
let failed = 0;
console.log(PREGLEDNIK, browser.version());

// Svaki tok ima vlastiti profil; pogreška stranice ili konzole ruši tok.
async function tok(naziv, fn, options = DESKTOP, profil = null) {
  if (process.argv[2] && !naziv.includes(process.argv[2])) return;
  const ctx = profil ? await launch(profil, options) : await browser.newContext({ acceptDownloads: true, ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror ${e} ${String(e.stack || '').split('\n')[1] || ''}`));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(`console ${m.text().slice(0, 300)} @${m.location().url}`); });
  try {
    await fn(page, errors);
    assert.deepEqual(errors, [], 'pogreške u stranici');
    console.log('ok  ', naziv);
  } catch (e) {
    failed++;
    console.error('FAIL', naziv + ':', e.message, errors);
    console.error('     stanje:', await page.evaluate(() => JSON.stringify({ povijest: Ux13.povijest(), zapis: history.state, stog: Ux13.stack(), dijalog: dialog.open, stranica: dialog.dataset.page, naslov: dialog.textContent.slice(0, 60), rad: doc.name, studio: doc.studio })).catch(String));
    // Sirovo stanje pohrane: razlikuje rad koji nije zapisan od rada koji je zapisan, a nije se mogao otvoriti (karantena).
    console.error('     pohrana:', await page.evaluate(async () => {
      const q = indexedDB.open(session); await new Promise((r, no) => { q.onsuccess = r; q.onerror = no; });
      const t = q.result.transaction(['pages', 'strokes13', 'quarantine13']), [p, s, k] = ['pages', 'strokes13', 'quarantine13'].map((n) => t.objectStore(n).getAll());
      await new Promise((r) => { t.oncomplete = r; }); q.result.close();
      return JSON.stringify({ storage11, citanje: [...Kartice13.lost], radovi: p.result.map((x) => [x.name, x._log13?.n, s.result.filter((g) => g.id === x.id).map((g) => [g.start, g.count])]), karantena: k.result.map((x) => [x.name, x.reason]), prostor: await navigator.storage?.estimate?.() });
    }).catch(String));
    await page.screenshot({ path: join(out, `preglednici_${PREGLEDNIK}_${naziv.replace(/[^a-z0-9]+/gi, '-')}.png`) }).catch(() => {});
  }
  await ctx.close();
}
const open = async (page, url = app + '?prikaz=plan') => {
  await page.goto(url);
  await page.waitForFunction(() => typeof Ux13 !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
  await waitStorage(page);
};
const saved = (page) => page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 15000 });
// Nov prazan rad u prikazu skice, sa slobodnom olovkom; vraća površinu za crtanje.
async function skica(page, name) {
  await page.evaluate((n) => { const d = newDoc(false); d.name = n; storeDoc(d); useDoc(d, 'ink'); setInstrument('free'); if (dialog.open) close(); }, name);
  await page.waitForTimeout(500);
  const box = await page.locator('#surface').boundingBox();
  assert.ok(box && box.width > 200 && box.height > 100, 'površina za crtanje nije vidljiva');
  return box;
}
async function potez(page, box, dy = 0) {
  const x = box.x + box.width * .3, y = box.y + box.height * .4 + dy;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(x + i * 8, y + Math.sin(i / 3) * 20);
  await page.mouse.up();
}
// Tekst se upisuje tipkovnicom (izravna izmjena doc.body ne bi imala povijest pa kopija ne bi prošla provjeru).
async function tekst(page, text) {
  await page.evaluate(() => useDoc(doc, 'text'));
  await page.locator('#editor').click();
  await page.keyboard.type(text);
  await page.waitForTimeout(1200);
  await saved(page);
}
// Broj neprozirnih piksela na platnu (papir je pozadina elementa, potezi su na platnu).
const pikseli = (page) => page.evaluate(() => { const c = document.getElementById('surface'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
const preuzmi = async (page, action) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), action()]); return { name: dl.suggestedFilename(), bytes: readFileSync(await dl.path()) }; };

for (const [naziv, url] of [['samostalni HTML', file], ['dist/app', app]]) {
  await tok(`otvaranje: ${naziv}`, async (page) => {
    for (const q of ['?prikaz=plan', '?primjer=kuca', '?primjer=tijek', '?primjer=stablo', '?primjer=privatnost', '?primjer=platno']) { await open(page, url + q); await page.waitForTimeout(600); }
  });
}

await tok('svih studija', async (page) => {
  await open(page);
  for (const k of STUDIJI) {
    for (const ogledni of [false, true]) {
      await page.evaluate(([id, sample]) => (sample ? chooseStudy(id, true) : startPro10(id)), [k, ogledni]);
      if (ogledni) await page.waitForFunction((id) => doc.studio === id && doc.strokes.length > 0, k, { timeout: 15000 });
      else {
        await page.waitForSelector('#dialog[open] .proTop10', { timeout: 15000 });
        // radno platno studija mora biti nacrtano (više od jedne boje)
        if (k === 'calc') assert.ok(await page.locator('.tablCell').count() > 20, 'calc: mreža je prazna'); // u Tablici je radno platno mreža, a kanvas je skriven
        const boje = k === 'calc' ? 2 : await page.locator('.proView10 canvas').first().evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size; });
        assert.ok(boje > 1, `${k}: platno studija je prazno`);
      }
      await page.waitForTimeout(150);
      await page.evaluate(() => { if (dialog.open) close(); });
    }
  }
});

await tok('crtanje, tekst, spremanje i ponovno otvaranje', async (page) => {
  await open(page);
  const box = await skica(page, 'Probni rad');
  const prazno = await pikseli(page);
  await potez(page, box); await potez(page, box, 60);
  const s = await page.evaluate(() => doc.strokes.map((x) => ({ input: x.input, n: x.p.length, ok: x.p.every((p, i) => Ink.validPoint(p, i ? x.p[i - 1][2] : 0)) })));
  assert.equal(s.length, 2, 'dva poteza mišem');
  assert.ok(s.every((x) => x.input === 'mouse' && x.n > 5 && x.ok), JSON.stringify(s));
  assert.ok(await pikseli(page) > prazno + 200, 'potezi nisu nacrtani');
  await page.locator('#undo').click();
  assert.equal(await page.evaluate(() => doc.strokes.length), 1, 'poništavanje');
  await page.locator('#redo').click();
  await tekst(page, 'Opis čiste skice.');
  const stanje = () => page.evaluate(() => { const d = [...docs.values()].find((x) => x.name === 'Probni rad'); return d && { text: new DOMParser().parseFromString(d.body, 'text/html').body.textContent, strokes: JSON.stringify(d.strokes) }; });
  const prije = await stanje();
  assert.match(prije.text, /Opis čiste skice\./);
  await page.reload();
  await waitStorage(page);
  assert.equal(await page.evaluate(() => storage11.failed), 0, 'zapis se nije mogao otvoriti');
  assert.deepEqual(await stanje(), prije, 'rad nakon ponovnog otvaranja nije isti');
});

// P-088: tekst se uređuje kroz Selection i Range, a motori različito dijele odlomak i spajaju oznake.
await tok('tekst: boja, marker i okvir', async (page) => {
  await open(page);
  await page.evaluate(() => { if (dialog.open) close(); const d = newDoc(false); d.name = 'Boje'; storeDoc(d); useDoc(d, 'text'); });
  await page.locator('#editor').click(); await page.keyboard.type('Niz teži broju');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowLeft');
  for (const name of ['Boja teksta: crvena', 'Marker: žuti']) { await page.locator('#colorMenu').click(); await page.locator('#colors14').getByRole('button', { name }).click(); }
  await page.locator('#blockStyle').click(); await page.locator('#dialog').getByRole('button', { name: 'Definicija' }).click();
  await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.type('van');
  const r = await page.evaluate(() => { Draft.validate(doc.body, doc.edits); const t = new DOMParser().parseFromString(doc.body, 'text/html').body; return [t.querySelector('[data-box=definition]').textContent, t.querySelector('[data-ink=red]').textContent, t.querySelector('[data-mark=yellow]').textContent, [...t.children].at(-2).textContent, t.children[0].dataset.box]; });
  assert.deepEqual(r, ['Niz teži broju', 'broju', 'broju', 'van', 'definition']);
  await saved(page); const prije = await page.evaluate(() => doc.body);
  await page.reload(); await waitStorage(page);
  assert.equal(await page.evaluate(() => [...docs.values()].find((d) => d.name === 'Boje').body), prije);
});

await tok('tekst: tablica, Tab, novi red u ćeliji i brisanje', async (page) => {
  await open(page);
  await page.evaluate(() => { if (dialog.open) close(); const d = newDoc(false); d.name = 'Tablica'; storeDoc(d); useDoc(d, 'text'); });
  await page.locator('#editor').click(); await page.keyboard.type('Uvod'); await page.keyboard.press('Enter');
  await page.locator('#insertMenu').click(); await page.locator('#insert14').getByRole('button', { name: 'Tablica' }).click();
  await page.keyboard.type('a'); await page.keyboard.press('Tab'); await page.keyboard.type('b'); await page.keyboard.press('Enter'); await page.keyboard.type('c'); await page.keyboard.press('Tab'); await page.keyboard.press('Backspace'); await page.keyboard.type('d');
  assert.equal(await page.evaluate(() => { Draft.validate(doc.body, doc.edits); return doc.body; }), '<p>Uvod</p><table><tbody><tr><th>a</th><th>b<br>c</th><th>d</th></tr>' + '<tr><td><br></td><td><br></td><td><br></td></tr>'.repeat(2) + '</tbody></table><p><br></p>');
});

await tok('dijalozi i tipka Natrag', async (page) => {
  await open(page);
  await page.evaluate(() => { if (dialog.open) close(); window.__oznaka = 1; });
  const smireno = (real) => page.waitForFunction((n) => Ux13.povijest().real === n && Ux13.povijest().pending === 0, real, { timeout: 8000 })
    .catch(async () => { throw new Error(`povijest nije na ${real}: ${JSON.stringify(await page.evaluate(() => ({ ...Ux13.povijest(), stanje: history.state, zapisa: history.length, dijalog: dialog.open })))}`); });
  await smireno(0);
  await page.evaluate(() => studios()); await smireno(1);
  await page.keyboard.press('Escape'); await smireno(0);
  await page.evaluate(() => studios()); await smireno(1);
  await page.evaluate(() => settingsMenu()); await smireno(2);
  await page.evaluate(() => history.back()); await smireno(1);
  assert.equal(await page.evaluate(() => dialog.open), true, 'Natrag vraća na prethodni dijalog');
  await page.evaluate(() => history.back()); await smireno(0);
  assert.deepEqual(await page.evaluate(() => [dialog.open, window.__oznaka]), [false, 1], 'Natrag zatvara dijalog i ne napušta aplikaciju');
});

await tok('izvoz: PNG, paket .ductura i šifrirana kopija', async (page) => {
  await open(page);
  await potez(page, await skica(page, 'Izvoz'));
  const png = await preuzmi(page, () => page.evaluate(() => png()));
  assert.match(png.name, /^Skica-1\.png$/);
  assert.equal(png.bytes.subarray(1, 4).toString(), 'PNG');
  assert.ok(png.bytes.readUInt32BE(16) >= 500, 'širina PNG-a');
  const tamno = await page.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 3] > 128 && d[j] + d[j + 1] + d[j + 2] < 380) n++; return n; }, png.bytes.toString('base64'));
  assert.ok(tamno > 200, 'PNG nema crte');

  await tekst(page, 'Prozor gleda prema moru.');
  await page.evaluate(() => izvoz12(doc));
  await page.locator('.izList12 input').first().waitFor();
  for (const box of await page.locator('.izList12 input').all()) await box.check();
  await page.getByRole('button', { name: 'Pregledaj paket' }).click();
  await page.locator('.izPreview12:not([hidden])').waitFor();
  const paket = await preuzmi(page, () => page.getByRole('button', { name: 'Spremi paket' }).click());
  assert.match(paket.name, /^studio-[a-f0-9]{8}\.ductura$/);
  const blokovi = await page.evaluate(async (data) => { const r = await DucturaPaket.readPackage(new Uint8Array(data)); return r.ok && r.blocks.map((b) => b.kind); }, Array.from(paket.bytes));
  assert.ok(blokovi && blokovi.includes('text') && blokovi.length >= 2, `blokovi paketa: ${blokovi}`);

  await page.evaluate(() => { close(); lockedCopy8(doc); });
  await page.getByRole('button', { name: 'Prikaži kod' }).click();
  const kod = (await page.locator('.secret8').textContent()).replace(/[\s-]/g, '');
  const kopija = await preuzmi(page, () => page.getByRole('button', { name: 'Izvezi šifriranu kopiju' }).click());
  await page.evaluate(() => receive7());
  await page.locator('input[aria-label="Šifrirana datoteka"]').setInputFiles({ name: kopija.name, mimeType: 'application/octet-stream', buffer: kopija.bytes });
  // Odabir datoteke prazni polje s kodom; na opterećenom stroju Firefox javi change tek nakon upisa.
  await page.getByText('Odabrana kopija · ' + kopija.name).waitFor();
  await page.locator('input[aria-label="Kod prijenosa"]').fill(kod);
  await page.getByRole('button', { name: 'Otvori na ovom uređaju' }).click();
  await page.waitForFunction(() => /Otisak i lanac promjena podudaraju se/.test(document.getElementById('dialog').textContent), null, { timeout: 20000 });
});

await tok('mogućnosti kojih u motoru nema imaju zamjenu', async (page) => {
  await open(page);
  await skica(page, 'Zamjene');
  await tekst(page, 'Tekst.');
  const ima = await page.evaluate(() => ({ odabir: typeof showOpenFilePicker === 'function', spremanje: typeof showSaveFilePicker === 'function', video: typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && MediaRecorder.isTypeSupported('video/webm') }));
  console.log('     mogućnosti:', JSON.stringify(ima));
  if (!chromium) assert.equal(ima.odabir || ima.spremanje, false, 'motor je dobio File System Access: dopuni test');
  // Održavanje kopije u mapi nudi se samo uz File System Access; ručni put postoji uvijek.
  await page.evaluate(() => deviceMenu());
  const gumb = (name) => page.locator('#dialog').getByRole('button', { name });
  await gumb('Izradi šifriranu kopiju').waitFor();
  assert.equal(await gumb('Održavaj kopiju u mapi').count(), ima.spremanje ? 1 : 0);
  await page.evaluate(() => { close(); return sync11(); });
  await page.waitForTimeout(500);
  assert.equal(await gumb('Poveži postojeću').count(), ima.odabir ? 1 : 0);
  assert.equal(await gumb('Otvori privatnu JSON kopiju').count(), ima.odabir ? 0 : 1, 'usklađivanje bez zamjene');
  // Ručni uvoz nešifrirane kopije kroz <input type=file>.
  const json = await page.evaluate(async () => (await sealedNote(doc)).text());
  await page.evaluate(() => close());
  await page.locator('#upload').setInputFiles({ name: 'Kopija.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.waitForFunction(() => /Pregled prije uvoza/.test(document.getElementById('dialog').textContent), null, { timeout: 15000 });
  await page.evaluate(() => close());
  // Film: WebM ili jasna poruka, nikad tišina.
  await page.evaluate(() => startPro10('cinema'));
  const izvoz = page.getByRole('button', { name: 'Izvezi WebM' });
  await izvoz.waitFor();
  if (ima.video) { const f = await preuzmi(page, () => izvoz.click()); assert.equal(f.bytes.readUInt32BE(0), 0x1a45dfa3, 'WebM zaglavlje'); assert.ok(f.bytes.length > 5000); }
  else { await izvoz.click(); await page.waitForFunction(() => /ne podržava snimanje videa/.test(document.querySelector('.proAlert10').textContent), null, { timeout: 5000 }); }
});

// Kontrolna kopija sprema Blob u IndexedDB. WebKit to u privremenom kontekstu (kao Safarijev privatni prozor) odbija:
// aplikacija tada mora reći da kopije nema, a u trajnom profilu (običan prozor) kopija mora nastati i otvoriti se.
const kopija = (trajni) => async (page) => {
  await open(page);
  await potez(page, await skica(page, 'Oporavak'));
  await saved(page);
  await page.evaluate(() => recovery11(doc));
  await page.getByRole('button', { name: 'Napravi kopiju' }).click();
  await page.waitForFunction(() => /je spremljena|nije uspjelo/.test(document.querySelector('.rcStatus11')?.textContent || ''), null, { timeout: 10000 });
  const status = await page.locator('.rcStatus11').textContent();
  if (PREGLEDNIK === 'webkit' && !trajni) return assert.match(status, /Spremanje nije uspjelo\..*Izvezi svoj rad/);
  assert.match(status, /je spremljena/);
  await page.locator('.rcRow11').first().click();
  await page.getByRole('button', { name: 'Vrati kao novi rad' }).click();
  await page.waitForFunction(() => /oporavak/.test(doc.name) && doc.strokes.length === 1, null, { timeout: 10000 });
};
await tok('kontrolna kopija: privremeni profil', kopija(false));
{
  const profil = mkdtempSync(join(tmpdir(), 'ductura-profil-'));
  await tok('kontrolna kopija: trajni profil', kopija(true), DESKTOP, profil);
  rmSync(profil, { recursive: true, force: true });
}

// P-081: čitač PDF-a (Worker iz Blob URL-a pod CSP-om stranice), stranice kao listovi, ponovno otvaranje i izvoz u PDF.
await tok('PDF predavanja: uvoz, pisanje, ponovno otvaranje i izvoz', async (page) => {
  await open(page);
  await page.evaluate(() => { if (dialog.open) close(); fileMenu(); });
  const [izbor] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /PDF predavanja/ }).click()]);
  await izbor.setFiles({ name: 'Predavanje.pdf', mimeType: 'application/pdf', buffer: napraviPdf({ stranica: 3 }) });
  await page.locator('#dialog').getByRole('button', { name: 'Uvezi 3 stranice' }).click();
  await page.waitForFunction(() => !dialog.open && Stranice.ima(doc) && document.querySelector('#stranica img').naturalWidth > 1000, null, { timeout: 30000 });
  await potez(page, await page.locator('#surface').boundingBox());
  assert.equal(await page.evaluate(() => doc.strokes.length), 4);
  await saved(page); await page.waitForTimeout(300);
  const id = await page.evaluate(() => doc.id);
  await page.reload(); await waitStorage(page);
  await page.evaluate((x) => { if (dialog.open) close(); useDoc(docs.get(x), 'ink'); Kuke.exportNote(); }, id);
  const pdf = await preuzmi(page, () => page.getByRole('button', { name: /PDF s bilješkama/ }).click());
  // Prva stranica izvoza ima tekst predavanja i rukopis.
  const r = await page.evaluate(async (b64) => {
    await Ucitavanje.treba('pdfjs');
    const d = await PdfJs17.otvori(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), dark = async (n) => { const { canvas: c } = await d.stranica(n, 1000), p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < p.length; i += 4) if (p[i] < 90 && p[i + 1] < 90 && p[i + 2] < 90) k++; return k; };
    const out = [d.broj, await dark(1), await dark(2)]; d.zatvori(); return out;
  }, pdf.bytes.toString('base64'));
  assert.ok(r[0] === 3 && r[2] > 300 && r[1] > r[2] + 200, 'izvoz ' + r);
});

await tok('oporavak: iznimka u bazi ne ostavlja obećanje otvorenim', async (page) => {
  await open(page);
  const r = await page.evaluate(async () => {
    await Ucitavanje.treba('oporavak');
    const cita = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result');
    const getAll = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function (...a) { const q = getAll.apply(this, a); Object.defineProperty(q, 'result', { get() { cita.get.call(q); throw new Error('proba'); } }); return q; };
    const ishod = await Promise.race([Recovery11.catalog().then(() => 'ispunjeno', (e) => e.message), new Promise((ok) => setTimeout(() => ok('visi'), 5000))]);
    IDBObjectStore.prototype.getAll = getAll;
    return [ishod, Array.isArray(await Recovery11.catalog())];
  });
  assert.deepEqual(r, ['proba', true]);
});

const TELEFON = PREGLEDNIK === 'firefox'
  ? { viewport: { width: 390, height: 664 }, hasTouch: true } // Playwright u Firefoxu nema isMobile
  : (({ defaultBrowserType, ...d }) => d)(devices['iPhone 14']);
await tok('telefon s dodirom', async (page) => {
  await open(page);
  const box = await skica(page, 'Prst');
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  // Pravi dodir (Playwright): točka na papiru i dodir gumba.
  await page.touchscreen.tap(x, y);
  await page.waitForFunction(() => doc.strokes.length === 1, null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => doc.strokes[0].input), 'touch');
  // Povlačenje prstom: Playwright nema povlačenje dodirom izvan CDP-a, pa su PointerEventi sastavljeni, a hvatanje pokazivača
  // (setPointerCapture traži pravi pokazivač) zamijenjeno. Pravi potez prstom i olovkom provjerava olovka.mjs i uređaj.
  await page.evaluate(([px, py]) => {
    const c = document.getElementById('surface'); c.setPointerCapture = () => {};
    const send = (type, dx) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: px + dx, clientY: py + 40, buttons: 1, pressure: .5 }));
    send('pointerdown', -60); for (let i = 1; i <= 12; i++) send('pointermove', -60 + i * 10); send('pointerup', 60);
  }, [x, y]);
  assert.deepEqual(await page.evaluate(() => [doc.strokes.length, doc.strokes[1].input, doc.strokes[1].p.length > 5]), [2, 'touch', true]);
  await page.locator('#undo').tap();
  assert.equal(await page.evaluate(() => doc.strokes.length), 1, 'dodir gumba Poništi');
  for (const [naziv, fn] of [['početna', () => home11('all')], ['studiji', () => studios()], ['studio', () => startPro10('math')]]) {
    await page.evaluate(fn); await page.waitForTimeout(500);
    const r = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, dialog.scrollWidth, dialog.clientWidth]);
    assert.ok(r[0] <= r[1] + 1 && r[2] <= r[3] + 1, `${naziv}: vodoravno prelijevanje ${r}`);
    await page.screenshot({ path: join(out, `preglednici_${PREGLEDNIK}_telefon_${naziv}.png`) });
  }
  await saved(page);
}, TELEFON);

// Zadnji tok: poslužitelj se stvarno gasi, pa ljuska može doći samo iz service workera (bez oslanjanja na setOffline).
await tok('bez mreže: ponovno otvaranje kroz service worker', async (page, errors) => {
  await open(page);
  assert.equal(await page.evaluate(() => 'serviceWorker' in navigator), true, 'motor nema service worker');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  await potez(page, await skica(page, 'Bez mreže'));
  await saved(page);
  server.stop();
  assert.equal(await fetch(app).then(() => true, () => false), false, 'poslužitelj i dalje odgovara');
  errors.length = 0;
  await page.reload();
  await waitStorage(page);
  assert.equal(await page.evaluate(() => [...docs.values()].find((d) => d.name === 'Bez mreže')?.strokes.length), 1, 'rad nije dostupan bez mreže');
  // skupina koja se učitava pri prvom otvaranju također dolazi iz predmemorije
  await page.evaluate(() => startPro10('music'));
  await page.waitForSelector('#dialog[open] .proTop10', { timeout: 15000 });
  // Bez poslužitelja smije pasti samo provjera nove inačice (sw.js), nijedna datoteka ljuske.
  errors.splice(0, errors.length, ...errors.filter((e) => !e.endsWith('/sw.js')));
});

await browser.close();
server.stop();
// U Chromiumu su ovo zasebni koraci u test:e2e; WebKit i Firefox ih vrte ovdje.
if (!chromium && !process.argv[2]) for (const f of ['pohrana-segmenti.mjs', 'kartice-utrka.mjs']) {
  if (spawnSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url))], { stdio: 'inherit' }).status !== 0) { failed++; console.error('FAIL', f); }
}
if (failed) { console.error(`${PREGLEDNIK}: palo tokova: ${failed}`); process.exit(1); }
console.log(`${PREGLEDNIK}: svi tokovi prošli`);
