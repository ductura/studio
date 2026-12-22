#!/usr/bin/env node
// Podaci iz Statistike i Tablice u svakom izvozu: rad ima prepoznatljive oznake u tablici (i u starijem koraku i na platnu), svaka se
// datoteka stvarno izveze, a oznake se traže u bajtovima. Kopija za sebe ih mora imati i to reći; sve ostalo tek uz kvačicu.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/stat-privatnost.mjs
// Uz POPIS=1 samo ispisuje što koji izvoz sadrži (bez provjere).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { file, launch, out, waitStorage } from './podaci-pomocno.mjs';

const LIST = !!process.env.POPIS, CHOICE = 'Uključi podatke (cijela tablica bit će vidljiva primatelju)';
// Dva broja i dva teksta koja nisu ni u jednom nalazu, tablici ni natpisu prikazanih analiza.
const MARKS = ['73219.5', '73219,5', '61.4375', '61,4375', 'Oznaka-Kvarner', 'Tajna varijabla'];
// Tablica: skriveni redak, drugi list, točna vrijednost, formula, zapis broja i kraj teksta koji slika reže.
const CELLS = ['Skriveno-Velebit', 'Biokovo', '48217.2519', '48217,2519', 'SUM(B1:B3)', 'odrezano-Risnjak'];
mkdirSync(out, { recursive: true });
const browser = await launch(), rows = [];
const inside = (bytes) => [...MARKS, ...CELLS].filter((m) => bytes.includes(m));
let failed = 0;

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.shared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files }) => { window.shared.push(...files); } });
    window.copied = [];
    navigator.clipboard.write = async (list) => { for (const i of list) for (const t of i.types) window.copied.push(await (await i.getType(t)).text()); };
  });
  await page.goto(file + '?prikaz=plan');
  await waitStorage(page);
  return { ctx, page, errors };
}
const seed = (page) => page.evaluate(async () => {
  await Ucitavanje.treba('statistika', 'tablica', 'veza', 'obrana', 'izvoz', 'pregled');
  const s = StatIzvjestaj.initial(), n = s.vars[0].x.length;
  s.demo = false; s.vars[4].x[3] = 61.4375;
  s.vars.push({ name: 'Tajna varijabla', level: 2, labels: [], miss: [], x: Array.from({ length: n }, (_, i) => i ? i : 73219.5) });
  s.vars.push({ name: 'Mjesto', level: 0, labels: [[1, 'Oznaka-Kvarner'], [2, 'Drugo']], miss: [], x: Array.from({ length: n }, (_, i) => 1 + i % 2) });
  const later = structuredClone(s); later.vars.splice(-2); StatIzvjestaj.fit(later, 'corr');
  const d = newDoc(false); d.name = 'Anketa'; d.studio = 'stats';
  d.strokes.push(Pro10.record('stats', s, 'Početni prikaz', 1), Pro10.record('stats', later, 'Povezanost', 1));
  const t = TablUredi.blank(); t.sheets[0].cells = { A1: 'Prihod', B1: ['=B2/2', 1], A2: 'Skriveno-Velebit', B2: 48217.2519, A3: 'Dugačak tekst koji ne stane u ćeliju '.repeat(4) + 'odrezano-Risnjak', B3: 3, B4: '=SUM(B1:B3)' };
  t.styles.push({ n: '0' }); t.sheets[0].hide = [1]; t.sheets[0].name = 'Prodaja'; t.sheets.push({ name: 'Biokovo', cells: { A1: 5 } }); d.strokes.push(Pro10.record('calc', t, 'Početni prikaz', 2));
  d.body = '<h2>Nalaz</h2><p>Skupine se razlikuju.</p>'; d.edits = [Draft.delta('', d.body, Date.now())];
  useDoc(d, 'ink'); storeDoc(d);
  await addProBoard10(d, canvas10('stats', s), 'stats', s); await addProBoard10(d, canvas10('calc', t), 'calc', t); close();
  d.editions = [Defense8.clean({ id: 'izdanje-1', title: 'Obrana', slides: [{ label: 'Nalaz', text: 'Skupine se razlikuju.', png: canvas10('stats', s).toDataURL('image/png') }] })];
  storeDoc(d); window.work = d;
});
const box = (page) => page.locator('#dialog');
const button = (page, name) => box(page).getByRole('button', { name, exact: true }).first();
async function take(page, go) {
  const [d] = await Promise.all([page.waitForEvent('download'), go()]);
  return { bytes: readFileSync(await d.path()), name: d.suggestedFilename() };
}
const saves = (page, name) => take(page, () => button(page, name).click());
// Zapis jednog puta: što je u datoteci i što smije biti.
function check(route, bytes, may, note = '') {
  const hit = inside(bytes);
  rows.push([route, bytes.length, hit.length ? 'PODACI (' + hit.join(', ') + ')' : 'bez podataka', note]);
  if (LIST) return;
  if (may === 'cells') assert.ok(hit.filter((m) => CELLS.includes(m)).length >= 5, route + ': ' + hit); else if (may) assert.ok(hit.filter((m) => MARKS.includes(m)).length >= 4 && hit.filter((m) => CELLS.includes(m)).length >= 5, route + ': kopija mora imati podatke'); else assert.deepEqual(hit, [], route + ': podaci su izašli');
}
const choice = (page) => box(page).getByLabel(CHOICE);
const tick = async (page) => { const c = choice(page); if (LIST && !await c.count()) return false; assert.equal(await c.isChecked(), false, 'izbor nije unaprijed označen'); return true; };
const said = async (page, route) => { if (!LIST) assert.match(await box(page).innerText(), /podatke iz Statistike/, route + ': piše da kopija sadrži podatke'); };
const shot = (page, name) => page.screenshot({ path: join(out, 'statpriv_' + name + '.png') });

// Otvara izvezeni JSON u praznoj bilježnici kao primatelj; vraća što se vidi.
async function receive(json, width) {
  const { ctx, page, errors } = await open(width, 844);
  try {
    await page.evaluate(async (t) => { await inspectCopy8(new File([t], 'Kopija.json', { type: 'application/json' })); }, json);
    await box(page).getByRole('button', { name: /^Uvezi/ }).first().click();
    await page.waitForFunction(() => doc.strokes?.some((s) => s.media?.mode === 'stats'), null, { timeout: 15000 });
    await page.evaluate(() => Ucitavanje.treba('statistika', 'tablica'));
    const seen = await page.evaluate(() => {
      const m = doc.strokes.filter((s) => s.media).map((s) => s.media), at = (st) => { const c = canvas10(st.pic ? 'calc' : 'stats', st, 600).getContext('2d'), a = c.getImageData(0, 0, 600, 360).data, set = new Set(); for (let i = 0; i < a.length; i += 4) set.add(a[i] << 16 | a[i + 1] << 8 | a[i + 2]); return set.size; };
      return { steps: m.length, colours: m.map((q) => at(q.state)), vars: m.map((q) => (q.state.vars ?? q.state.sheets)?.length ?? 0), said: m.map((q) => (q.state.said ?? q.state.pic.c).length) };
    });
    await page.evaluate(() => openPro10('stats', doc));
    await page.waitForTimeout(300);
    const text = await box(page).innerText();
    await page.evaluate(() => openPro10('calc', doc)); await page.waitForTimeout(300); const cells = await box(page).innerText(); await shot(page, 'primatelj_tablica_' + width);
    const wide = await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth - d.clientWidth; });
    await shot(page, 'primatelj_' + width);
    assert.deepEqual(errors, []);
    return { ...seen, text, cells, wide };
  } finally { await ctx.close(); }
}
async function route(name, run) {
  try { await run(); } catch (e) { failed++; console.error('PAD', name, e.message); }
}

const { ctx, page, errors } = await open(1280, 900);
await seed(page);
let closedCopy = '';
await route('paket', async () => {
  for (const [w, h] of [[390, 844], [1280, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => izvoz12(work));
    await page.waitForSelector('.izList12 input');
    for (const c of await page.locator('.izList12 input').all()) await c.check();
    if (w === 390 && !LIST) { await choice(page).scrollIntoViewIfNeeded(); await shot(page, 'paket_390'); assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth <= d.clientWidth + 1; })); }
  }
  await box(page).getByLabel('Uključi povijest nastanka odabranih blokova').check();
  const can = await tick(page), p = await saves(page, 'Spremi paket');
  check('Paket .ductura', p.bytes, false, 'svi blokovi i povijest');
  if (!can) return;
  const states = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return [r.ok, r.blocks.map((q) => q.data.source?.state).filter(Boolean).map((s) => [Pro10.valid(s.pic ? 'calc' : 'stats', s), s.closed, (s.said ?? s.pic.c).length > 0]), r.blocks.map((q) => q.title)]; }, [...p.bytes]);
  assert.equal(states[0], true); assert.deepEqual(states[1], Array(4).fill([true, 1, true]));
  assert.equal(states[2].filter((t) => t.endsWith('(bez podataka)')).length, 4, String(states[2]));
  await choice(page).check();
  check('Paket .ductura uz kvačicu', (await saves(page, 'Spremi paket')).bytes, true);
  await page.locator('.izList12 input').first().uncheck();
  for (const l of await page.locator('.izList12 label').all()) if (/Statistika|Tablica|Studio/.test(await l.innerText())) await l.locator('input').uncheck();
  assert.equal(await choice(page).isVisible(), false, 'izbor se nudi samo uz blok s podacima');
});
await route('nešifrirana kopija', async () => {
  await page.evaluate(() => plainCopy8(work)); await said(page, 'nešifrirana kopija');
  await box(page).getByRole('checkbox').check();
  check('Nešifrirana kopija (.json)', (await saves(page, 'Izvezi nešifriranu kopiju')).bytes, true, 'vlastita kopija');
});
await route('dijeljenje', async () => {
  const share = async (data) => {
    await page.evaluate(() => { window.shared.length = 0; work.id && useDoc(work); return deviceMenu(); });
    await button(page, 'Podijeli nešifrirani JSON').click();
    const can = await tick(page); if (data && !can) return null; if (data) await choice(page).check();
    await box(page).getByRole('checkbox').first().check();
    await button(page, 'Izvezi nešifriranu kopiju').click();
    await page.waitForFunction(() => window.shared.length === 1);
    return Buffer.from(await page.evaluate(() => window.shared[0].text()));
  };
  check('Podijeli nešifrirani JSON', await share(false), false);
  const full = await share(true); if (full) check('Podijeli nešifrirani JSON uz kvačicu', full, true);
});
await route('šifrirana kopija', async () => {
  await page.evaluate(() => lockedCopy8(work)); await said(page, 'šifrirana kopija');
  await page.waitForFunction(() => /Spremno/.test(document.getElementById('dialog').innerText), null, { timeout: 60000 });
  const f = await saves(page, 'Izvezi šifriranu kopiju'); await button(page, 'Prikaži kod').click();
  const pin = await page.locator('.secret8').innerText();
  const clear = Buffer.from(await page.evaluate(async ([b, k]) => [...new Uint8Array(await decrypt7(new Uint8Array(b).buffer, k))], [[...f.bytes], pin]));
  check('Šifrirana kopija (.dkopija), otključana', clear, true, inside(f.bytes).length ? 'ČITLJIVO BEZ KODA' : 'bez koda se ne čita');
});
await route('kopija cijele bilježnice', async () => {
  check('Zapis za Izravnu vezu, sinkronizaciju i kopiju u mapi', Buffer.from(await page.evaluate(async () => (await sealedNote(work)).text())), true, 'ista funkcija za sva tri puta');
  await page.evaluate(() => { peer10(); }); await said(page, 'izravna veza'); await page.evaluate(() => close());
});
for (const [tab, name] of [['Završni rezultat', 'Završni rezultat (.html)'], ['Odabrane faze', 'Odabrane faze (.html)']]) await route(name, async () => {
  await page.evaluate(() => share11(work)); await box(page).locator('.shChoice11', { hasText: tab }).click();
  if (tab === 'Odabrane faze') { for (const b of await box(page).getByRole('button', { name: /^Dodaj( fazu| ·)/ }).all()) await b.click(); }
  await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi prikaz'); return b && !b.disabled; });
  check(name, (await saves(page, 'Izvezi prikaz')).bytes, false);
});
const full = async (data) => {
  await page.evaluate(() => { localStorage.removeItem('req7.' + work.id); share11(work); });
  await box(page).locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click();
  await page.waitForSelector('#dialog .shReview11');
  const can = await tick(page); if (data && !can) return null;
  if (data) { await choice(page).check(); await page.waitForFunction(() => /Uključeni su podaci/.test(document.getElementById('dialog').innerText)); }
  const text = await box(page).innerText();
  const ask = JSON.parse((await saves(page, 'Izvezi zahtjev')).bytes), yes = Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' }));
  assert.deepEqual(Object.keys(ask).sort(), ['expires', 'format', 'nonce', 'sha'], 'zahtjev ne nosi ništa drugo');
  // Povratak na karticu čuva izbor iz zahtjeva.
  await page.evaluate(() => share11(work)); await box(page).locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click();
  await page.waitForFunction(() => /Čeka se prihvat/.test(document.getElementById('dialog').innerText));
  if (can) assert.equal(await choice(page).isChecked(), data);
  await box(page).locator('.shFlow11 input[type=file]').setInputFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: yes });
  await box(page).getByLabel(/^Pristajem izvesti/).check();
  return { ...await saves(page, 'Izvezi punu povijest'), text };
};
await route('puna povijest', async () => {
  const f = await full(false); check('Potpuna reprodukcija (.json)', f.bytes, false, 'nakon prihvata primatelja'); closedCopy = f.bytes.toString();
  if (!LIST) assert.match(f.text, /nisu uključeni[\s\S]*bez tablice s odgovorima[\s\S]*Točke na slici mogu pokazati pojedine odgovore/); await shot(page, 'puna_1280');
  const g = await full(true); if (g) check('Potpuna reprodukcija uz kvačicu', g.bytes, true);
});
await route('pristup nastavnika', async () => {
  const run = async (data) => {
    await page.evaluate(() => { useDoc(work); return consent7(work); });
    const can = await tick(page); if (data && !can) return null; if (data) await choice(page).check();
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi zahtjev'); return b && !b.disabled; });
    const ask = JSON.parse((await saves(page, 'Izvezi zahtjev')).bytes);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Uvezi prihvat primatelja').click()]);
    await chooser.setFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) });
    await box(page).getByLabel(/^Pristajem izvesti/).check();
    return (await saves(page, 'Izvezi punu povijest')).bytes;
  };
  check('Puna povijest iz Pristupa nastavnika (.json)', await run(false), false);
  const g = await run(true); if (g) check('Puna povijest iz Pristupa nastavnika uz kvačicu', g, true);
});
await route('portfelj', async () => {
  await page.evaluate(() => curate([work])); await page.waitForFunction(() => /Odabrano za izvoz/.test(document.getElementById('dialog').innerText));
  for (const c of await box(page).getByRole('checkbox').all()) await c.check();
  check('Portfelj (.html)', (await saves(page, 'Izvezi portfelj')).bytes, false);
  await page.evaluate(() => curate10([work])); for (const c of await box(page).getByRole('checkbox').all()) await c.check();
  await button(page, 'Pregledaj izbor').click(); await button(page, 'Izvezi HTML').waitFor();
  check('Odabrani radovi (.html)', (await saves(page, 'Izvezi HTML')).bytes, false);
});
await route('obrana', async () => {
  await page.evaluate(() => { exportEdition8(work.editions[0], work, false); });
  check('Obrana (.html)', (await saves(page, 'Izvezi interaktivni HTML')).bytes, false);
  check('Prikaz za Studio (.json)', (await saves(page, 'Izvezi prikaz za Studio')).bytes, false);
});
await route('prijenos u rad', async () => {
  await page.evaluate(() => { useDoc(work); transfer([], work); });
  for (const c of await box(page).getByRole('checkbox').all()) await c.check();
  check('Word sa skicama (.docx)', (await saves(page, 'Izvezi DOCX')).bytes, false);
  check('Skica (.png)', (await take(page, () => box(page).getByRole('button', { name: 'Izvezi skicu 1 kao PNG' }).click())).bytes, false);
  await page.evaluate(() => handoff7()); for (const c of await box(page).getByRole('checkbox').all()) await c.check();
  check('Za Ducturu (.ipynb)', (await saves(page, 'Izvezi IPYNB')).bytes, false);
});
await route('ispis', async () => {
  await page.evaluate(() => { close(); window.dispatchEvent(new Event('beforeprint')); });
  check('Ispis i PDF (sadržaj stranice za ispis)', Buffer.from(await page.evaluate(() => { const e = document.getElementById('print13'); return e.innerHTML; })), false);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});
await route('studio', async () => {
  await page.evaluate(() => { openPro10('stats', work); }); await page.waitForSelector('.statSaid');
  check('Statistika: Izvezi PNG', (await saves(page, 'Izvezi PNG')).bytes, false);
  check('Statistika: Izvezi tablice (CSV)', (await saves(page, 'Izvezi tablice (CSV)')).bytes, false);
  await button(page, 'Kopiraj nalaz i tablice').click(); await page.waitForFunction(() => window.copied.length);
  check('Statistika: Kopiraj nalaz i tablice', Buffer.from(await page.evaluate(() => window.copied.join('\n'))), false);
  await button(page, 'Podaci').click();
  const csv = (await saves(page, 'Izvezi podatke (CSV)')).bytes; rows.push(['Statistika: Izvezi podatke (CSV)', csv.length, inside(csv).length ? 'PODACI' : 'bez podataka', 'to je sama tablica s podacima, po nazivu gumba']);
});
await route('tablica', async () => {
  await page.evaluate(() => { close(); openPro10('calc', work); }); await page.waitForSelector('.tablGrid');
  await button(page, 'Izvezi .xlsx').click(); const warn = await page.locator('.tablLost[role=alert]').innerText(); assert.match(warn, /„Prodaja”: 2\).*ostaju skriveni/); await shot(page, 'tablica_skriveno');
  const x = await saves(page, 'Izvezi svejedno'), text = Buffer.from(await page.evaluate(async (b) => JSON.stringify((await TablXlsx.read(new Uint8Array(b))).book), [...x.bytes]));
  check('Tablica: Izvezi .xlsx, uz potvrdu', text, 'cells', 'cijela radna knjiga; skriveni redci navedeni su prije spremanja');
  await button(page, 'Izvezi list kao CSV').click(); assert.match(await page.locator('.tablLost[role=alert]').innerText(), /bit će vidljivi/); await button(page, 'Odustani').click();
});
await route('rad bez interneta', async () => {
  await page.evaluate(() => { close(); exportNote(); }); const b = box(page).getByRole('button', { name: /^Rad bez interneta/ });
  if (await b.count()) { await b.click(); check('Aplikacija (.html)', (await saves(page, 'Preuzmi aplikaciju (.html)')).bytes, false); } else rows.push(['Aplikacija (.html)', 0, 'nije ponuđeno u samostalnoj verziji', '']);
  const own = await page.evaluate(() => document.documentElement.outerHTML.length); assert.ok(own > 0);
});
// Isti rad s još jednim crtežom koji nosi skrivene dijelove: uz „Izostavi…” tablica i Statistika i dalje ne izlaze bez kvačice.
await route('uz izostavljanje skrivenog', async () => {
  const TRIM = 'Izostavi ono što se ne vidi na slikama', NAME = 'SkrivenaOznaka-Risnjak2';
  await page.evaluate(async (name) => {
    close(); await Ucitavanje.treba('studiji');
    const s = Pro10.get('anatomy').initial(); s.hide = true; s.points[0].name = name;
    const d = structuredClone(work); d.id = crypto.randomUUID(); d.name = 'Anketa s crtežom'; d.strokes.push(Pro10.record('anatomy', s, 'Skica', 3)); useDoc(d, 'ink'); storeDoc(d); window.mixed = d;
  }, NAME);
  const trim = () => box(page).getByLabel(TRIM), clean = (path, bytes) => { check(path, bytes, false, 'uz izostavljanje'); assert.equal(bytes.includes(NAME), false, path + ': skrivena oznaka'); };
  await page.evaluate(() => izvoz12(mixed)); await page.waitForSelector('.izList12 input');
  for (const c of await page.locator('.izList12 input').all()) await c.check();
  await box(page).getByLabel('Uključi povijest nastanka odabranih blokova').check(); await trim().check();
  clean('Paket .ductura uz izostavljanje', (await saves(page, 'Spremi paket')).bytes);
  await page.evaluate(() => { window.shared.length = 0; useDoc(mixed); return deviceMenu(); }); await button(page, 'Podijeli nešifrirani JSON').click(); await trim().check();
  await box(page).getByRole('checkbox').first().check(); await button(page, 'Izvezi nešifriranu kopiju').click(); await page.waitForFunction(() => window.shared.length === 1);
  clean('Podijeli nešifrirani JSON uz izostavljanje', Buffer.from(await page.evaluate(() => window.shared[0].text())));
  const accept = async (ask) => { await box(page).getByLabel(/^Pristajem izvesti/).check(); return (await saves(page, 'Izvezi punu povijest')).bytes; };
  await page.evaluate(() => { localStorage.removeItem('req7.' + mixed.id); share11(mixed); }); await box(page).locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForSelector('#dialog .shReview11');
  await trim().click(); await page.waitForFunction(() => /Izostavljeno:/.test(document.getElementById('dialog').innerText));
  assert.match(await box(page).innerText(), /nisu uključeni[\s\S]*bez tablice s odgovorima[\s\S]*Točke na slici/);
  const ask = JSON.parse((await saves(page, 'Izvezi zahtjev')).bytes);
  await page.evaluate(() => share11(mixed)); await box(page).locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForFunction(() => /Čeka se prihvat/.test(document.getElementById('dialog').innerText));
  await box(page).locator('.shFlow11 input[type=file]').setInputFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) });
  clean('Potpuna reprodukcija uz izostavljanje', await accept());
  await page.evaluate(() => { useDoc(mixed); return consent7(mixed); }); await trim().check();
  await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi zahtjev'); return b && !b.disabled; });
  const asked = JSON.parse((await saves(page, 'Izvezi zahtjev')).bytes), [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Uvezi prihvat primatelja').click()]);
  await chooser.setFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...asked, format: 'ductura-accept-1' })) });
  clean('Pristup nastavnika uz izostavljanje', await accept());
  await page.evaluate(() => { close(); useDoc(work); });
});
// Popis onoga što se ne vidi na slici imenuje Tablicu samo dok je kvačica za podatke označena.
await route('popis skrivenog u Tablici', async () => {
  const WHAT = /Još 1 list: „Biokovo”[\s\S]*1 skriveni redak s podacima[\s\S]*Formule iza prikazanih vrijednosti/;
  const listed = async (name) => {
    assert.doesNotMatch(await box(page).innerText(), /Biokovo|Formule iza/, name + ': bez kvačice');
    await choice(page).check(); await page.waitForFunction(() => /Formule iza prikazanih vrijednosti/.test(document.getElementById('dialog').innerText), null, { timeout: 5000 });
    assert.match(await box(page).innerText(), WHAT, name);
  };
  await page.evaluate(() => { close(); useDoc(work); izvoz12(work); }); await page.waitForSelector('.izList12 input'); for (const c of await page.locator('.izList12 input').all()) await c.check();
  await listed('paket'); await shot(page, 'popis_paket');
  await choice(page).uncheck(); assert.doesNotMatch(await box(page).innerText(), /Biokovo|Formule iza/);
  await page.evaluate(() => { useDoc(work); return deviceMenu(); }); await button(page, 'Podijeli nešifrirani JSON').click(); await listed('dijeljenje');
  await page.evaluate(() => { useDoc(work); return consent7(work); }); await listed('pristup nastavnika');
  await page.evaluate(() => { localStorage.removeItem('req7.' + work.id); share11(work); }); await box(page).locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForSelector('#dialog .shReview11'); await listed('puna povijest');
  await page.evaluate(() => close());
});
await route('rad ostaje cijel', async () => {
  if (LIST) return;
  const left = await page.evaluate(() => { const j = JSON.stringify(payload(work)); return [work.strokes.filter((s) => s.media).every((s) => (s.media.state.sheets?.length === 2 || s.media.state.vars.length > 9) && !s.media.state.closed), j.includes('73219.5')]; });
  assert.deepEqual(left, [true, true], 'izvoz ne mijenja rad na uređaju'); assert.deepEqual(errors, []);
});
await ctx.close();
if (!LIST) for (const width of [1280, 390, 320]) await route('primatelj ' + width, async () => {
  const r = await receive(closedCopy, width);
  assert.equal(r.steps, 3); assert.deepEqual(r.vars, [0, 0, 0]); assert.match(r.cells, /Podaci nisu uključeni/); assert.ok(r.colours.every((n) => n > 8), 'slika je nacrtana: ' + r.colours); assert.ok(r.said.every((n) => n > 0));
  assert.match(r.text, /Podaci nisu uključeni/); assert.match(r.text, /statistički/); assert.ok(r.wide <= 1, 'izlazi iz zaslona');
});
await browser.close();
for (const r of rows) console.log(r.join(' | '));
writeFileSync(join(out, 'stat-privatnost.json'), JSON.stringify(rows, null, 1));
console.log(failed ? 'stat-privatnost: ' + failed + ' pada' : 'stat-privatnost: svi putovi provjereni');
process.exit(failed ? 1 : 0);
