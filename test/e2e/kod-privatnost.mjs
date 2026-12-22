#!/usr/bin/env node
// Riječi ispitanika iz Analize teksta u svakom izvozu. Rad ima prepoznatljive rečenice u prijepisu, u starijem koraku (pravo ime,
// uklonjeni razgovor, stare bilješke), na platnu i u definiciji koda. Svaka se datoteka stvarno izveze i pretraži.
// Bez izbora nijedna oznaka ne smije izaći; uz izbor izlazi sadašnji prijepis, ali ne i ono što je prije njega uklonjeno.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kod-privatnost.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { file, launch, out, waitStorage } from './podaci-pomocno.mjs';

const CHOICE = 'Uključi podatke (odgovori će biti vidljivi primatelju)';
// NOW je u zadnjem koraku, OLD samo u ranijima. Sve je izmišljeno.
const NOW = ['Kvarnerska bura odnijela mi je šator', 'Osoba Lavanda', 'Tajni naslov razgovora', 'Sumnjam da prešućuje dugove'];
const OLD = ['Zvonimira', 'Tajnić', 'Nikad nisam platila kaznu za brod', 'Stara bilješka o rođaku'];
mkdirSync(out, { recursive: true });
const browser = await launch(), rows = [];
let failed = 0;
const has = (bytes, list) => list.filter((m) => bytes.includes(m));
// may: false (datoteka za druge), 'now' (uz izbor), 'all' (kopija za sebe).
function check(route, bytes, may = false) {
  const now = has(bytes, NOW), old = has(bytes, OLD); rows.push([route, bytes.length, now.length + '/' + NOW.length, old.length + '/' + OLD.length]);
  if (!may) assert.deepEqual([...now, ...old], [], route + ': riječi ispitanika su izašle');
  if (may === 'now') { assert.ok(now.includes(NOW[0]) && now.includes(NOW[1]), route + ': uz izbor mora imati prijepis'); assert.deepEqual(old, [], route + ': izašlo je ono što je zamijenjeno ili uklonjeno'); }
  if (may === 'all') assert.deepEqual([now.length, old.length], [NOW.length, OLD.length], route + ': vlastita kopija mora imati sve');
}
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
page.setDefaultTimeout(15000); page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  window.shared = []; Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files }) => { window.shared.push(...files); } });
});
await page.goto(file + '?prikaz=plan'); await waitStorage(page);
await page.evaluate(async () => {
  await Ucitavanje.treba('kodiranje', 'veza', 'obrana', 'izvoz', 'pregled');
  const K = KodJezgra, s = K.blank(), names = ['Pita', 'Zvonimira Tajnić'];
  const d = K.addDoc(s, 'Tajni naslov razgovora', 'Pita: Kako je bilo na moru?\nZvonimira Tajnić: Kvarnerska bura odnijela mi je šator, a Zvonimira to pamti.\nPita: I onda?\nZvonimira Tajnić: Onda smo spavali u autu.', names, ['Pita']);
  const gone = K.addDoc(s, 'Drugi', 'Pita: A brod?\nZvonimira Tajnić: Nikad nisam platila kaznu za brod.', names, ['Pita']);
  const a = K.addCode(s, 'Nevrijeme').id, b = K.addCode(s, 'Kvarnerska bura odnijela mi je šator').id;
  const put = (doc, c, q) => { const i = doc.text.indexOf(q); K.addMark(s, doc.id, c, i, i + q.length); };
  put(d, a, 'Kvarnerska bura odnijela mi je šator'); put(d, b, 'bura'); put(gone, a, 'kaznu za brod'); s.by = 1; put(d, a, 'bura odnijela'); s.by = 0;
  d.memo = 'Stara bilješka o rođaku'; K.code(s, a).def = 'Npr. „Kvarnerska bura odnijela mi je šator”.'; K.flag(s);
  const s0 = K.lean(s, []), next = structuredClone(s);
  K.replace(next, [['Zvonimira Tajnić', 'Osoba Lavanda'], ['Zvonimira', 'Lavanda']]); K.dropDoc(next, gone.id); next.docs[0].memo = ''; next.marks[0].memo = 'Sumnjam da prešućuje dugove'; K.flag(next);
  const s1 = K.lean(next, [s0]), later = structuredClone(next); later.pic = 1; const s2 = K.lean(later, [s0, s1]);
  // Poništavanje i ponavljanje zamjene ostaju u povijesti.
  const doc7 = newDoc(false); doc7.name = 'Razgovori'; doc7.studio = 'coding';
  doc7.strokes.push(Pro10.record('coding', s0, 'Početni prikaz', 1, 'start'), Pro10.record('coding', s1, 'Zamijenjena imena', 1), Pro10.record('coding', K.lean(s, [s0, s1]), 'Poništena promjena', 1, 'undo'), Pro10.record('coding', K.lean(next, [s0, s1]), 'Ponovljena promjena', 1, 'redo'), Pro10.record('coding', s2, 'Slika', 1));
  doc7.body = '<h2>Nalaz</h2><p>Nevrijeme je česta tema.</p>'; doc7.edits = [Draft.delta('', doc7.body, Date.now())];
  useDoc(doc7, 'ink'); storeDoc(doc7); await addProBoard10(doc7, canvas10('coding', s), 'coding', s); close();
  doc7.editions = [Defense8.clean({ id: 'izdanje-1', title: 'Obrana', slides: [{ label: 'Nalaz', text: 'Nevrijeme je česta tema.', png: canvas10('coding', s).toDataURL('image/png') }] })];
  storeDoc(doc7); window.work = doc7;
});
const box = page.locator('#dialog'), button = (name) => box.getByRole('button', { name, exact: true }).first(), choice = box.getByLabel(CHOICE);
const take = async (go) => { const [d] = await Promise.all([page.waitForEvent('download'), go()]); return readFileSync(await d.path()); };
const saves = (name) => take(() => button(name).click());
const tick = async () => { assert.equal(await choice.isChecked(), false, 'izbor nije unaprijed označen'); await choice.check(); };
async function route(name, run) { try { await run(); } catch (e) { failed++; console.error('PAD', name, e.message); } }

await route('paket', async () => {
  await page.evaluate(() => izvoz12(work)); await page.waitForSelector('.izList12 input'); for (const c of await page.locator('.izList12 input').all()) await c.check();
  await box.getByLabel('Uključi povijest nastanka odabranih blokova').check(); check('Paket .ductura', await saves('Spremi paket'));
  await tick(); const b = await saves('Spremi paket'); check('Paket .ductura uz izbor', b, 'now');
  const states = await page.evaluate(async (q) => { const r = await DucturaPaket.readPackage(new Uint8Array(q)); return r.blocks.map((x) => x.data.source?.state).filter(Boolean).map((s) => [Pro10.valid('coding', s), s.docs.length, !!s.docs[0].text]); }, [...b]);
  assert.deepEqual(states[0], [true, 1, true], 'zadnji korak u paketu ima cijeli prijepis iako ga na uređaju drži raniji korak');
});
await route('kopije za sebe', async () => {
  await page.evaluate(() => plainCopy8(work)); assert.match(await box.innerText(), /prijepise iz Analize teksta/); await box.getByRole('checkbox').check(); check('Nešifrirana kopija (.json)', await saves('Izvezi nešifriranu kopiju'), 'all');
  check('Izravna veza, sinkronizacija i kopija u mapi', Buffer.from(await page.evaluate(async () => (await sealedNote(work)).text())), 'all');
  await page.evaluate(() => lockedCopy8(work)); await page.waitForFunction(() => /Spremno/.test(document.getElementById('dialog').innerText), null, { timeout: 60000 }); check('Šifrirana kopija (.dkopija), bez koda', await saves('Izvezi šifriranu kopiju'));
});
let received = '';
for (const data of [false, true]) {
  const may = data ? 'now' : false, more = data ? ' uz izbor' : '';
  await route('dijeljenje' + more, async () => {
    await page.evaluate(() => { window.shared.length = 0; useDoc(work); return deviceMenu(); }); await button('Podijeli nešifrirani JSON').click(); if (data) await tick(); await box.getByRole('checkbox').first().check();
    await button('Izvezi nešifriranu kopiju').click(); await page.waitForFunction(() => window.shared.length === 1); check('Podijeli nešifrirani JSON' + more, Buffer.from(await page.evaluate(() => window.shared[0].text())), may);
  });
  await route('puna povijest' + more, async () => {
    await page.evaluate(() => { localStorage.removeItem('req7.' + work.id); share11(work); }); await box.locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForSelector('#dialog .shReview11');
    assert.match(await box.innerText(), /Analiza teksta ide bez prijepisa/); if (data) { await tick(); await page.waitForFunction(() => /Uključeni su prijepisi/.test(document.getElementById('dialog').innerText)); }
    const ask = JSON.parse(await saves('Izvezi zahtjev')); await page.evaluate(() => share11(work)); await box.locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForFunction(() => /Čeka se prihvat/.test(document.getElementById('dialog').innerText));
    await box.locator('.shFlow11 input[type=file]').setInputFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) });
    await box.getByLabel(/^Pristajem izvesti/).check(); const b = await saves('Izvezi punu povijest'); check('Potpuna reprodukcija (.json)' + more, b, may); if (data) received = b.toString();
  });
  await route('pristup nastavnika' + more, async () => {
    await page.evaluate(() => { useDoc(work); return consent7(work); }); if (data) await tick(); await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi zahtjev'); return b && !b.disabled; });
    const ask = JSON.parse(await saves('Izvezi zahtjev')), [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Uvezi prihvat primatelja').click()]);
    await chooser.setFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) }); await box.getByLabel(/^Pristajem izvesti/).check(); check('Pristup nastavnika (.json)' + more, await saves('Izvezi punu povijest'), may);
  });
}
for (const tab of ['Završni rezultat', 'Odabrane faze']) await route(tab, async () => {
  await page.evaluate(() => share11(work)); await box.locator('.shChoice11', { hasText: tab }).click();
  if (tab === 'Odabrane faze') for (const b of await box.getByRole('button', { name: /^Dodaj( fazu| ·)/ }).all()) await b.click();
  await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi prikaz'); return b && !b.disabled; }); check(tab + ' (.html)', await saves('Izvezi prikaz'));
});
await route('portfelj i obrana', async () => {
  await page.evaluate(() => curate([work])); await page.waitForFunction(() => /Odabrano za izvoz/.test(document.getElementById('dialog').innerText)); for (const c of await box.getByRole('checkbox').all()) await c.check(); check('Portfelj (.html)', await saves('Izvezi portfelj'));
  await page.evaluate(() => curate10([work])); for (const c of await box.getByRole('checkbox').all()) await c.check(); await button('Pregledaj izbor').click(); await button('Izvezi HTML').waitFor(); check('Odabrani radovi (.html)', await saves('Izvezi HTML'));
  await page.evaluate(() => { exportEdition8(work.editions[0], work, false); }); check('Obrana (.html)', await saves('Izvezi interaktivni HTML')); check('Prikaz za Studio (.json)', await saves('Izvezi prikaz za Studio'));
});
await route('prijenos u rad i ispis', async () => {
  await page.evaluate(() => { useDoc(work); transfer([], work); }); for (const c of await box.getByRole('checkbox').all()) await c.check(); check('Word sa skicama (.docx)', await saves('Izvezi DOCX'));
  await page.evaluate(() => handoff7()); for (const c of await box.getByRole('checkbox').all()) await c.check(); check('Za Ducturu (.ipynb)', await saves('Izvezi IPYNB'));
  await page.evaluate(() => { close(); window.dispatchEvent(new Event('beforeprint')); }); check('Ispis i PDF', Buffer.from(await page.evaluate(() => document.getElementById('print13').innerHTML))); await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});
await route('studio', async () => {
  await page.evaluate(() => openPro10('coding', work)); await page.waitForSelector('.kodP'); assert.match(await page.locator('.kodText').innerText(), /Osoba Lavanda/, 'prijepis se vraća iz ranijeg koraka');
  const files = ['Izvezi Word (.docx)', 'Knjiga kodova', 'Ulomci', 'Matrica', 'Preklapanje', 'Slaganje'];
  await box.locator('.kodTabs').getByRole('button', { name: 'Izvoz' }).click(); 
  // Gumb kartice „Ulomci” i „Matrica” ima isti naziv, pa se traži onaj u odjeljku tablica.
  const out2 = (name) => take(() => box.locator('.proTools10').getByRole('button', { name, exact: true }).click());
  for (const f of files) check('Analiza teksta: ' + f, await out2(f));
  // Vlastite bilješke su zaseban izbor: ulaze same, bez riječi ispitanika koje student u njima navodi.
  await box.getByLabel('Uključi moje bilješke').check(); const notes = await out2('Ulomci'); assert.deepEqual(has(notes, [...NOW, ...OLD]), ['Sumnjam da prešućuje dugove']); await box.getByLabel('Uključi moje bilješke').uncheck();
  await button('Dodaj u bilješku').click(); check('Bilješka', Buffer.from(await page.evaluate(() => work.body)));
  await tick(); const b = await out2(files[0]); assert.ok(has(b, [NOW[0], NOW[1]]).length === 2); assert.deepEqual(has(b, OLD), []); check('Analiza teksta: Ulomci uz izbor', await out2('Ulomci'), 'now');
  await box.locator('.kodTabs').getByRole('button', { name: 'Matrica' }).click(); check('Analiza teksta: PNG', await saves('Izvezi PNG'));
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(Pro10.get('coding').describe(work.strokes.at(-1).media.state))), /Kvarnerska bura/, 'opis slike za čitač zaslona ide i u izvoze');
});
await route('rad ostaje cijel', async () => { const j = await page.evaluate(() => JSON.stringify(payload(work))); assert.deepEqual([has(j, NOW).length, has(j, OLD).length], [NOW.length, OLD.length]); assert.deepEqual(errors, []); });
await ctx.close();
await route('primatelj', async () => {
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await c2.newPage(); await p.goto(file + '?prikaz=plan'); await waitStorage(p);
  await p.evaluate(async (t) => { await inspectCopy8(new File([t], 'Kopija.json', { type: 'application/json' })); }, received); await p.locator('#dialog').getByRole('button', { name: /^Uvezi/ }).first().click(); await p.waitForFunction(() => doc.strokes?.some((s) => s.media?.mode === 'coding'), null, { timeout: 15000 });
  await p.evaluate(() => Ucitavanje.treba('kodiranje').then(() => openPro10('coding', doc))); await p.waitForSelector('.kodP'); assert.match(await p.locator('.kodText').innerText(), /Kvarnerska bura/); await c2.close();
});
await browser.close();
for (const r of rows) console.log(r.join(' | '));
writeFileSync(join(out, 'kod-privatnost.json'), JSON.stringify(rows, null, 1));
console.log(failed ? 'PALO: ' + failed : 'OK: ' + rows.length + ' izvoza provjereno');
process.exit(failed ? 1 : 0);
