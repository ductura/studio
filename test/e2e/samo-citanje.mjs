#!/usr/bin/env node
// Isti rad u dvije kartice: ništa što student učini u kartici koja samo čita ne smije tiho nestati. Svaka izmjena je ili
// odbijena uz poruku (a zaslon i baza ostaju isti) ili spremljena, i to se provjerava nakon ponovnog otvaranja.
// Pokretanje: npm run build && PREGLEDNIK=firefox node test/e2e/samo-citanje.mjs [dio naziva]; SNIMKE=mapa sprema slike.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launch, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';
import { valjani } from '../fixtures/ai/odgovori.mjs';

const server = await serve(), browser = await launch(), URL13 = server.url + 'index.html?prikaz=plan'; let failed = 0;
const PORUKA = /otvoren u drugoj kartici/;
const mirno = (p) => p.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 10000 });
const otvori = async (ctx) => {
  const p = await ctx.newPage(); p.greske = [];
  p.on('pageerror', (e) => p.greske.push(String(e))); p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(URL13); await waitStorage(p); await p.evaluate(() => { if (dialog.open) close(); }); return p;
};
// Otisak svih radova u memoriji kartice; nakon ponovnog učitavanja isti izračun čita bazu.
const radovi = (p) => p.evaluate(() => Object.fromEntries([...docs.values()].filter((d) => d !== sample && !d.demo11).map((d) => [d.name, { potezi: d.strokes.length, koraci: d.strokes.filter((s) => s.media).map((s) => JSON.stringify(s.media.state)), platno: (d.board || []).map((e) => e.item?.text || e.op), listovi: d.pages || [], tekst: d.body, kos: !!d.trashed, prikvacen: !!d.pinned }]).sort()));
// Zatvaranje dijaloga vraća korak povijesti malo kasnije; ponovno učitavanje pokrenuto prije toga preglednik poništi.
const ponovno = async (p) => { await p.waitForTimeout(100); await p.reload(); await waitStorage(p); return radovi(p); };
const poruka = (p) => p.evaluate(() => ['toast', 'trakaPoruka', 'kartica13'].map((id) => document.getElementById(id)).filter((n) => n && n.checkVisibility()).map((n) => n.textContent).join(' | '));
const cita = (p) => p.waitForFunction(() => document.body.classList.contains('citanje13') && !pending.size, null, { timeout: 5000 });
// Klik kao u sučelju, i kad je gumb u novoj inačici skriven (tada ga ne može dodirnuti ni student).
const klik = (p, naziv, unutar = '#dialog') => p.evaluate(([n, u]) => { const b = [...document.querySelectorAll(u + ' button')].find((x) => [x.textContent.trim(), x.title, x.getAttribute('aria-label')].includes(n) || x.querySelector('span')?.firstChild?.textContent === n); if (b) b.click(); return !!b; }, [naziv, unutar]);
const otpornika = (r) => { const s = r['Zadaća'].koraci.at(-1); return s ? (s.match(/"type":"R"|"k":"R"|"t":"R"/g) || []).length : 0; };
const preuzmi = (p) => p.locator('#kartica13 button').click();
// Dok je u drugoj kartici tipka miša pritisnuta, Firefox sve događaje miša šalje njoj, pa Playwrightov klik ovdje nikad ne
// stigne. Zato se u njemu gumb pritisne iz stranice: isti rukovatelj i isto preuzimanje, bez miša.
const preuzmiUzPotez = (p) => PREGLEDNIK === 'firefox' ? p.evaluate(() => document.querySelector('#kartica13 button').click()) : preuzmi(p);
const studio = (p) => p.evaluate(() => openPro10('circuit', doc)).then(() => p.waitForFunction(() => dialog.open && dialog.dataset.page === 'pro10'));
const slika = async (p, ime) => { if (process.env.SNIMKE) await p.screenshot({ path: join(process.env.SNIMKE, ime + '.png') }); };

const crta = async (p, dy = 0, sel = '#surface', pusti = true) => {
  const box = await p.locator(sel).boundingBox(), x = box.x + box.width * .3, y = box.y + box.height * .5 + dy;
  await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i < 12; i++) await p.mouse.move(x + i * 8, y + i); if (pusti) await p.mouse.up();
};
// Nakon svakog preuzimanja: nema trake, a otvoreni rad je baš onaj iz popisa radova i smije se mijenjati.
const slobodan = async (p) => {
  await p.waitForFunction(() => !document.body.classList.contains('citanje13') && !document.querySelector('#kartica13:not([hidden])') && !pending.size, null, { timeout: 6000 });
  assert.deepEqual(await p.evaluate(() => [docs.get(doc.id) === doc, Kartice13.frozen(doc)]), [true, false], 'otvoreni rad je iz popisa i nije zaleđen');
};

// A: nov rad s jednim potezom (i po želji strujnim krugom); B: isti rad, samo za čitanje.
async function dvije(ctx, { krug = false } = {}) {
  const a = await otvori(ctx);
  await a.evaluate(() => { const d = newDoc(false); d.name = 'Zadaća'; storeDoc(d); useDoc(d, 'ink'); if (dialog.open) close(); });
  await a.waitForTimeout(300);
  await crta(a);
  if (krug) { await studio(a); await a.waitForTimeout(400); await a.evaluate(() => close()); }
  await mirno(a);
  const b = await otvori(ctx); await cita(b); return [a, b];
}
// Izmjena u kartici koja čita: odbijena uz poruku, zaslon jednak bazi, rad druge kartice netaknut.
async function odbijeno(a, b, radnja, prije = null) {
  prije ??= await radovi(a); await radnja(); await b.waitForTimeout(500);
  assert.match(await poruka(b), PORUKA, 'student vidi poruku'); await mirno(b);
  assert.deepEqual(await radovi(b), prije, 'na zaslonu nema izmjene koje nema u bazi');
  assert.deepEqual(await ponovno(b), prije, 'nakon ponovnog otvaranja'); await mirno(a);
  assert.deepEqual(await ponovno(a), prije, 'rad druge kartice je netaknut');
}

async function izPopisa(ctx, otvaranje, pogled) {
  const [a, b] = await dvije(ctx); await b.evaluate((v) => { window.prije13 = doc; home11(v); }, pogled); await b.waitForTimeout(400);
  await crta(a, 30); await crta(a, 60); await mirno(a); await b.waitForTimeout(600);
  await otvaranje(b); await b.waitForTimeout(400); assert.equal(await b.evaluate(() => doc.strokes.length), 3, 'vidi se zadnje stanje druge kartice'); await cita(b);
  await preuzmi(b); await slobodan(b); await crta(b, 90); await mirno(b); assert.doesNotMatch(await poruka(b), PORUKA);
  assert.equal(await b.evaluate(() => docs.get(prije13.id) === prije13), true, 'rad je i dalje isti objekt, ma tko ga držao');
  const r = await ponovno(b); assert.deepEqual(Object.keys(r), ['Zadaća']); assert.equal(r['Zadaća'].potezi, 4, 'rad se nakon preuzimanja uređuje');
}
// A piše u obrascu mentorstva, B preuzme rad (i po želji ga mijenja), A ga vrati pa sprema: upisano se mora spremiti u sadašnji rad.
// zapis: ima li rad u bazi već zapise mentorstva (starija izdanja ih nemaju, pa se izvode pri otvaranju).
async function mentorstvo(ctx, { zapis, uB = () => {} }, gumb, upisi) {
  const [a, b] = await dvije(ctx); await a.evaluate(() => Ucitavanje.treba('obrana'));
  await a.evaluate((z) => {
    doc.editions = [{ id: 'i1', title: 'Staro', slides: [{ label: 'Uvod', text: 'Prvi tekst', png: '' }], comments: [{ id: 'k1', slide: 0, text: 'Izmišljeni komentar', x: null, y: null, done: false }] }, { id: 'i2', title: 'Novo', slides: [{ label: 'Uvod', text: 'Drugi tekst', png: '' }], comments: [] }];
    if (z) Mentor9.adopt(doc); storeDoc(doc);
  }, zapis); await mirno(a);
  await a.evaluate(() => { const q = Mentor9.adopt(Kartice13.view(doc, Mentor9.adopt)).find((r) => r.kind === 'note'); showMentor9(doc, { topic: q.id, index: 1 }); });
  await klik(a, gumb); await upisi(a);
  await preuzmi(b); await slobodan(b); await cita(a); await b.evaluate(uB); await mirno(b); await a.waitForTimeout(300);
  await preuzmi(a); await slobodan(a); return a;
}
const isprazni = async (ctx) => { for (const p of ctx.pages()) { assert.deepEqual(p.greske, [], 'pogreške u stranici'); await mirno(p); } const p = ctx.pages()[0]; await p.evaluate(async () => { const tx = db.transaction([...db.objectStoreNames], 'readwrite'); for (const n of db.objectStoreNames) tx.objectStore(n).clear(); await new Promise((ok) => { tx.oncomplete = ok; }); }); for (const x of ctx.pages()) await x.close(); };
const mentorski = (p) => p.evaluate(() => { const d = [...docs.values()].find((x) => x.name === 'Zadaća'); return { izdanja: d.editions.map((v) => v.title), zapisi: (d.mentoring || []).filter((r) => ['reply', 'revision'].includes(r.kind)).map((r) => [r.kind, r.text || '', d.editions.findIndex((v) => v.id === r.edition), d.mentoring.find((q) => q.id === r.issue)?.text]), potezi: d.strokes.length }; });
const potezB = () => { doc.strokes.push(structuredClone(doc.strokes[0])); storeDoc(doc); }, bezKomentara = () => { doc.editions[0].comments = []; storeDoc(doc); };
const DIJAGRAM = valjani['dijagram-toka'];
const SLUCAJEVI = {
  'novi studio u radu': async (ctx) => { const [a, b] = await dvije(ctx); await odbijeno(a, b, async () => { await b.evaluate(() => openPro10('circuit', doc)); await b.waitForTimeout(600); await klik(b, '+ Otpornik'); }); },
  'izmjena u studiju': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true });
    await odbijeno(a, b, async () => {
      await studio(b); assert.match(await poruka(b), PORUKA, 'stanje se vidi u studiju'); await slika(b, 'studio');
      assert.equal(await b.locator('#dialog canvas').first().isVisible(), true, 'zapis se vidi'); await klik(b, '+ Otpornik');
    });
  },
  'tekst na platnu': async (ctx) => {
    const [a, b] = await dvije(ctx);
    await odbijeno(a, b, async () => {
      await b.evaluate(() => boardOpen()); await b.waitForTimeout(500); await slika(b, 'platno');
      await klik(b, 'Tekst'); await b.evaluate(() => { document.querySelector('.boardPanel textarea').value = 'Bilješka na platnu'; }); await klik(b, 'Spremi');
    });
  },
  'novi naziv': async (ctx) => {
    const [a, b] = await dvije(ctx);
    await odbijeno(a, b, async () => { await b.evaluate(() => editItem(doc)); await b.locator('#dialog input[type=text]').fill('Novi naziv'); await klik(b, 'Spremi naziv'); await b.waitForTimeout(200); await slika(b, 'naziv'); });
  },
  'nova skica': async (ctx) => { const [a, b] = await dvije(ctx); await odbijeno(a, b, async () => { await b.locator('#newSheet').click(); await b.waitForTimeout(200); await slika(b, 'skica'); }); },
  'premještanje u koš': async (ctx) => { const [a, b] = await dvije(ctx); await odbijeno(a, b, async () => { await b.evaluate(() => editItem(doc)); await klik(b, 'Premjesti u koš'); }); },
  'koš iz popisa, rad ovdje nije otvoren': async (ctx) => {
    const [a, b] = await dvije(ctx); await b.evaluate(() => useDoc(sample)); await b.waitForTimeout(300);
    await odbijeno(a, b, async () => { await b.evaluate(() => editItem([...docs.values()].find((d) => d.name === 'Zadaća'))); await klik(b, 'Premjesti u koš'); });
  },
  'trajno brisanje': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.evaluate(() => { doc.trashed = 5; storeDoc(doc, false); }); await mirno(a); await b.waitForTimeout(500);
    await odbijeno(a, b, async () => { await b.evaluate(() => inTrash([...docs.values()].find((d) => d.name === 'Zadaća'))); await klik(b, 'Trajno izbriši'); await klik(b, 'Trajno izbriši'); });
  },
  // Izmjena koja zaobiđe zaštitu: commit8 je sprema kao varijantu, a zapis druge kartice ostaje.
  'mreža pri spremanju': async (ctx) => {
    const [a, b] = await dvije(ctx), prije = await radovi(a);
    await b.evaluate(() => { const d = structuredClone(doc); d.body = '<p>Ne smije nestati</p>'; storeDoc(d); }); await b.waitForTimeout(500); await mirno(b);
    const r = await ponovno(b); assert.deepEqual(r['Zadaća'], prije['Zadaća']); assert.equal(Object.values(r).filter((x) => x.tekst.includes('Ne smije nestati')).length, 1, 'izmjena je u varijanti');
  },
  // Preuzimanje dok druga kartica u otvorenom studiju ima izmjenu koja još nije zapisana.
  'preuzimanje uz nespremljen studio': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true }); await studio(a); const prije = (await radovi(b))['Zadaća'].koraci.length;
    await studio(b); await klik(a, '+ Otpornik'); await preuzmi(b);
    await b.waitForFunction(() => !document.body.classList.contains('citanje13') && dialog.open && dialog.dataset.page === 'pro10', null, { timeout: 6000 }); await slobodan(b); await cita(a);
    assert.match(await poruka(a), /drugoj kartici/); assert.equal(await a.evaluate(() => dialog.dataset.page), 'pro10', 'studio ostaje otvoren za pregled'); await slika(a, 'preuzeto');
    const ovdje = await radovi(b); assert.equal(ovdje['Zadaća'].koraci.length, prije + 1, 'preuzeto je zadnje stanje druge kartice');
    await b.waitForTimeout(200); assert.equal(await klik(b, '+ Otpornik'), true, 'studio se sada može uređivati'); await b.waitForTimeout(600); await mirno(b);
    const r = await ponovno(a); assert.deepEqual(Object.keys(r), ['Zadaća']); assert.equal(r['Zadaća'].koraci.length, prije + 2, 'obje izmjene su spremljene');
  },
  // Druga kartica ne odgovara (uspavana), brava joj se oduzme dok studio ima nespremljenu izmjenu.
  'gubitak brave uz otvoren studio': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true }), prije = await radovi(b); await studio(a); await klik(a, '+ Otpornik');
    await b.evaluate(() => { navigator.locks.request('ductura-studio:' + doc.id, { steal: true }, () => new Promise(() => {})); });
    await a.waitForFunction(() => doc.name.includes('druga kartica') && !pending.size, null, { timeout: 5000 });
    assert.match(await a.evaluate(() => $('toast').textContent + $('trakaPoruka').textContent), /varijanti/);
    const r = await ponovno(a); assert.deepEqual(r['Zadaća'], prije['Zadaća'], 'izvorni rad je netaknut'); assert.equal(r['Zadaća · druga kartica'].koraci.length, prije['Zadaća'].koraci.length + 1, 'izmjena je u varijanti');
  },
  'gubitak brave bez nespremljenog': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true }); await studio(a); await a.waitForTimeout(500);
    await b.evaluate(() => { navigator.locks.request('ductura-studio:' + doc.id, { steal: true }, () => new Promise(() => {})); }); await cita(a);
    await odbijeno(b, a, () => klik(a, '+ Otpornik'));
  },
  // Rad koji ova kartica nije mogla spremiti (samo u memoriji) prije preuzimanja postaje varijanta.
  'preuzimanje uz vlastiti nespremljen rad': async (ctx) => {
    const [a, b] = await dvije(ctx), prije = await radovi(a);
    await b.evaluate(() => { const d = structuredClone(doc), baza = db; d.body = '<p>Samo u memoriji</p>'; Platno.db = null; storeDoc(d); Platno.doc = d; Platno.db = baza; });
    await preuzmi(b); await b.waitForFunction(() => doc.name.includes('druga kartica') && !pending.size && !memory.size, null, { timeout: 6000 }); await slobodan(b);
    const r = await ponovno(b); assert.deepEqual(r['Zadaća'], prije['Zadaća']); assert.ok(r['Zadaća · druga kartica'].tekst.includes('Samo u memoriji'));
  },
  'pregled, reprodukcija i izvoz ostaju': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true }), prije = await radovi(a);
    for (const radnja of [() => play(), () => toEdit(), () => changeView('both'), () => openSheets(), () => replay11(doc), () => tree11(doc), () => mentorIntro9(doc), () => defenseMenu8(doc), () => portfolio(), () => project11(doc), () => recovery11(doc), () => lockedCopy8(doc), () => Kuke.exportNote(), () => boardOpen(), () => library(), () => makeCopy('Kopija', doc)]) {
      await b.evaluate(`(${radnja})()`); await b.waitForTimeout(350);
      assert.doesNotMatch(await b.evaluate(() => ['toast', 'trakaPoruka'].map($).filter((n) => n.checkVisibility()).map((n) => n.textContent).join(' ')), PORUKA, String(radnja));
    }
    await klik(b, 'Otvori varijantu'); await b.waitForTimeout(400); await mirno(b);
    const r = await ponovno(b); assert.deepEqual(r['Zadaća'], prije['Zadaća']); assert.equal(r.Kopija.potezi, prije['Zadaća'].potezi, 'kopija je nov rad i sprema se');
  },
  // Početni zaslon otvoren je prije tuđe izmjene, pa njegovi gumbi drže rad od prije nje.
  'Otvori projekt na početnom zaslonu nakon tuđe izmjene': (ctx) => izPopisa(ctx, async (b) => { await b.getByRole('button', { name: 'Otvori projekt', exact: true }).click(); }),
  'pregled projekta iz popisa nakon tuđe izmjene': (ctx) => izPopisa(ctx, async (b) => {
    await b.getByRole('button', { name: 'Otvori projekt · Zadaća' }).click(); await b.waitForTimeout(300); await b.locator('#dialog button', { hasText: /^(Nastavi|Otvori)/ }).first().click();
  }, 'all'),
  // Mobitel na boku: traka je dolje, gdje je gumb dostupan, a fokus nakon preuzimanja ostaje u bilježnici.
  'traka i fokus na vodoravnom mobitelu': async () => {
    for (const [width, height] of [[844, 390], [667, 375]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, ...(PREGLEDNIK === 'firefox' ? {} : { isMobile: true }) });
      try {
        const [, b] = await dvije(ctx), k = await b.locator('#kartica13').boundingBox(), g = await b.locator('#kartica13 button').boundingBox(); await slika(b, 'traka-' + width);
        assert.ok(k.y >= 0 && k.y + k.height <= height + .5 && g.y >= 0 && g.y + g.height <= height + .5, 'traka je na zaslonu ' + JSON.stringify([k, g]));
        await b.locator('#kartica13 button').tap(); await slobodan(b); await b.waitForTimeout(100); assert.notEqual(await b.evaluate(() => document.activeElement.tagName), 'BODY', 'fokus nakon preuzimanja');
      } finally { await ctx.close(); }
    }
  },
  // Izdanje iz ranije verzije nema zapis mentorstva; prikaz ga izvodi, ali ga ovdje ne smije upisati u rad.
  'starije izdanje bez mentorstva': async () => {
    // Spora mreža, bez predmemorije: prikaz se otvara dok se skripta mentorstva još učitava.
    const ctx = await browser.newContext({ viewport: { width: sirina, height: visina }, serviceWorkers: 'block' });
    try {
      await ctx.route('**/js/mentor.js*', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
      const [a, b] = await dvije(ctx); await b.evaluate(() => useDoc(sample));
      await a.evaluate(() => { doc.editions = [{ id: 'izdanje-1', title: 'Staro izdanje', slides: [{ label: 'Uvod', text: 'Tekst izdanja', png: '' }], comments: [{ id: 'k1', slide: 0, text: 'Izmišljeni komentar', x: null, y: null, done: false }] }]; storeDoc(doc); }); await mirno(a);
      await b.waitForTimeout(500); await b.evaluate(() => useDoc([...docs.values()].find((d) => d.name === 'Zadaća'))); await cita(b);
      await b.waitForFunction(() => typeof present8 === 'function'); assert.equal(await b.evaluate(() => typeof Mentor9), 'undefined');
      await b.evaluate(() => present8(doc.editions[0], doc)); await b.waitForTimeout(400); assert.equal(await b.locator('#dialog .screen8 .written', { hasText: 'Tekst izdanja' }).first().isVisible(), true); await slika(b, 'izdanje');
      // Tijek mentorstva u kartici koja samo čita prikazuje zapise, ali ih ne upisuje u rad.
      await b.evaluate(() => showMentor9(doc)); await b.waitForTimeout(300); assert.match(await b.locator('#dialog').innerText(), /Izmišljeni komentar/);
      await b.evaluate(() => present8(doc.editions[0], doc)); await b.waitForTimeout(300);
      await b.locator('#dialog .screen8').getByRole('button', { name: 'Komentiraj' }).click(); const polje = b.getByLabel('Tekst komentara'); await polje.fill('Moj komentar'); await b.getByRole('button', { name: 'Dodaj komentar' }).click(); await b.waitForTimeout(200);
      assert.match(await poruka(b), PORUKA); assert.equal(await polje.inputValue(), 'Moj komentar', 'odbijen komentar ostaje u polju');
      assert.equal(await b.evaluate(() => doc.mentoring), undefined, 'rad druge kartice nije promijenjen');
      // Nakon preuzimanja isti prikaz ostaje otvoren s upisanim tekstom i komentar se sprema u sam rad.
      await preuzmi(b); await slobodan(b); assert.equal(await polje.inputValue(), 'Moj komentar', 'upisano ostaje nakon preuzimanja');
      await b.getByRole('button', { name: 'Dodaj komentar' }).click(); await mirno(b); await cita(a);
      await ponovno(b); const spremljeno = await b.evaluate(() => { const d = [...docs.values()].find((x) => x.name === 'Zadaća'); return [d.editions[0].comments.map((c) => c.text), d.mentoring.filter((e) => e.kind === 'note').map((e) => e.text)]; });
      assert.deepEqual(spremljeno, [['Izmišljeni komentar', 'Moj komentar'], ['Izmišljeni komentar', 'Moj komentar']]);
      // Varijanta rada koji je u košu i sama je u košu, pa poruka to kaže.
      await a.evaluate(() => { const d = structuredClone(doc); d.trashed = 5; storeDoc(d); }); await a.waitForFunction(() => /varijanti u košu\./.test($('toast').textContent + $('trakaPoruka').textContent));
    } finally { await ctx.close(); }
  },
  // Otvoreni obrasci: upisano ostaje i kad drugi preuzme rad i kad ga ova kartica vrati, a tuđe izmjene ostaju.
  'gubitak brave uz sastavljanje obrane': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.evaluate(() => compose8(doc)); const naslov = a.getByLabel('Naslov prikaza'), opis = a.getByLabel('Opis faze');
    await klik(a, 'Prazna tekstualna faza'); await naslov.fill('Moja obrana'); await opis.fill('Što sam promijenio');
    await preuzmi(b); await slobodan(b); await cita(a); await klik(a, 'Spremi i pregledaj'); await a.waitForTimeout(200);
    assert.match(await poruka(a), PORUKA); assert.doesNotMatch(await a.locator('.result8').innerText(), /Dodaj naslov/); await slika(a, 'obrana');
    // Sporo učitavanje novog stanja: dok ne stigne, kartica i dalje samo čita, a ne ostaje bez trake sa zaleđenim radom.
    await crta(b, 40); await mirno(b); await a.evaluate(() => { const load = Media.load; Media.load = async (d) => { Kuke.updateInfo(); await new Promise((ok) => setTimeout(ok, 500)); return load(d); }; });
    await preuzmi(a); await slobodan(a);
    assert.equal(await naslov.isVisible(), true, 'obrazac ostaje otvoren'); assert.deepEqual([await naslov.inputValue(), await opis.inputValue()], ['Moja obrana', 'Što sam promijenio']);
    await klik(a, 'Spremi i pregledaj'); await mirno(a); const r = await ponovno(a); assert.equal(r['Zadaća'].potezi, 2);
    assert.deepEqual(await a.evaluate(() => [...docs.values()].find((d) => d.name === 'Zadaća').editions.map((v) => [v.title, v.slides[0].text])), [['Moja obrana', 'Što sam promijenio']]);
  },
  'gubitak brave uz podatke o projektu i bilješci': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.evaluate(() => editProject11(doc)); const mapa = a.getByLabel('Mapa'); await mapa.fill('Moja mapa');
    await preuzmi(b); await slobodan(b); await cita(a); assert.equal(await mapa.inputValue(), 'Moja mapa'); await b.evaluate(() => { doc.course11 = 'Kolegij iz B'; storeDoc(doc); }); await mirno(b);
    await preuzmi(a); await slobodan(a); assert.doesNotMatch(await poruka(a), /samo čitati/, 'poruka o čitanju ne ostaje'); assert.equal(await mapa.isVisible(), true); assert.equal(await mapa.inputValue(), 'Moja mapa'); await slika(a, 'projekt'); await klik(a, 'Spremi promjene'); await a.waitForTimeout(200); await mirno(a);
    assert.deepEqual(await a.evaluate(() => [doc.folder11, doc.course11, doc.name]), ['Moja mapa', 'Kolegij iz B', 'Zadaća'], 'obje izmjene ostaju');
    await a.evaluate(() => editItem(doc)); const ime = a.getByLabel('Naziv bilješke'); await ime.fill('Novo ime');
    await cita(b); await preuzmi(b); await slobodan(b); await cita(a); await preuzmi(a); await slobodan(a);
    assert.equal(await ime.isVisible(), true); assert.equal(await ime.inputValue(), 'Novo ime'); await klik(a, 'Spremi naziv'); await a.waitForTimeout(200); await mirno(a); assert.deepEqual(Object.keys(await ponovno(a)), ['Novo ime']);
  },
  'vraćen rad: odgovor na komentar': async (ctx) => {
    const upisi = (a) => a.getByLabel('Odgovor na komentar').fill('Moj odgovor');
    for (const [zapis, uB] of [[false, potezB], [true, potezB], [true, undefined]]) {
      const a = await mentorstvo(ctx, { zapis, uB }, 'Odgovori', upisi); await a.getByRole('button', { name: 'Spremi odgovor' }).click(); await a.waitForTimeout(200); await mirno(a); await ponovno(a);
      const r = await mentorski(a); assert.deepEqual(r.zapisi, [['reply', 'Moj odgovor', 0, 'Izmišljeni komentar']]); assert.equal(r.potezi, uB ? 2 : 1); await isprazni(ctx);
    }
    // Komentara više nema: poruka, upisano ostaje, u radu ništa.
    const a = await mentorstvo(ctx, { zapis: true, uB: bezKomentara }, 'Odgovori', upisi); await a.getByRole('button', { name: 'Spremi odgovor' }).click(); await a.waitForTimeout(200);
    assert.match(await poruka(a), /Komentar je u međuvremenu uklonjen/); assert.equal(await a.getByLabel('Odgovor na komentar').inputValue(), 'Moj odgovor'); assert.deepEqual((await mentorski(a)).zapisi, []); await slika(a, 'uklonjen-komentar');
    await klik(a, 'Odustani'); await a.waitForTimeout(200); assert.match(await a.locator('#dialog').innerText(), /Privatna povijest/);
  },
  'vraćen rad: poveznica s doradom': async (ctx) => {
    for (const [zapis, uB] of [[true, undefined], [true, potezB], [false, potezB]]) {
      const a = await mentorstvo(ctx, { zapis, uB }, 'Poveži doradu', (p) => p.getByLabel('Opis dorade').fill('Što sam promijenio')); await a.getByRole('button', { name: 'Spremi poveznicu' }).click(); await a.waitForTimeout(200); await mirno(a); await ponovno(a);
      const r = await mentorski(a); assert.deepEqual(r.zapisi, [['revision', 'Što sam promijenio', 1, 'Izmišljeni komentar']]); assert.deepEqual(r.izdanja, ['Staro', 'Novo']); await isprazni(ctx);
    }
  },
  'vraćen rad: novo izdanje uz komentar': async (ctx) => {
    const upisi = async (p) => { await klik(p, 'Izradi novo izdanje'); await p.getByLabel('Opis faze').fill('Dorađen tekst'); };
    for (const [zapis, uB] of [[false, potezB], [true, undefined]]) {
      const a = await mentorstvo(ctx, { zapis, uB }, 'Poveži doradu', upisi); await a.getByRole('button', { name: /Spremi i poveži/ }).click(); await a.waitForTimeout(200); await mirno(a); await ponovno(a);
      const r = await mentorski(a); assert.equal(r.izdanja.length, 3); assert.deepEqual(r.zapisi, [['revision', '', 2, 'Izmišljeni komentar']]); await isprazni(ctx);
    }
    const a = await mentorstvo(ctx, { zapis: true, uB: bezKomentara }, 'Poveži doradu', upisi);
    for (let i = 0; i < 2; i++) await a.getByRole('button', { name: /Spremi i poveži/ }).click();
    assert.match(await a.locator('.result8').innerText(), /Komentar je u međuvremenu uklonjen/); assert.equal(await a.getByLabel('Opis faze').inputValue(), 'Dorađen tekst'); assert.deepEqual((await mentorski(a)).izdanja, ['Staro', 'Novo'], 'neuspio pokušaj ne ostavlja izdanje');
  },
  // Zvuk je u vlastitoj bazi, izvan zaštite rada: kartica koja samo čita ne smije početi snimati ni obrisati snimku.
  'snimka uz rad koji drži druga kartica': async (ctx) => {
    const [a, b] = await dvije(ctx); for (const p of [a, b]) await p.evaluate(() => Ucitavanje.treba('zvuk'));
    await a.evaluate(async () => { const at = Date.now() - 5000; await ZvukSpremnik.saveRec({ id: 'z1', note: doc.id, name: doc.name, at, state: 'gotova' }); await ZvukSpremnik.addChunk({ rec: 'z1', n: 0, start: at, sure: at + 2000, end: at + 2000, bytes: 4, count: 1, mime: 'audio/webm' }, 0, new Uint8Array([1, 2, 3, 4]).buffer); });
    const snimke = (p) => p.evaluate(async () => (await ZvukSpremnik.list()).map((r) => r.id)), gumb = (p, name) => p.locator('#dialog').getByRole('button', { name, exact: true });
    await b.evaluate(() => { localStorage.setItem(session + '.zvuk', '1'); window.mik13 = 0; navigator.mediaDevices.getUserMedia = async () => { mik13++; throw new DOMException('', 'NotAllowedError'); }; return Zvuk13.menu(); });
    if (await gumb(b, 'Počni snimati').count()) { await gumb(b, 'Počni snimati').click(); await b.locator('#dialog').getByText('Rad je otvoren u drugoj kartici').first().waitFor(); }
    assert.equal(await b.evaluate(() => mik13), 0, 'mikrofon se ne uključuje'); await b.waitForTimeout(300);
    await gumb(b, 'Obriši zvuk').click(); await gumb(b, 'Obriši').click(); await b.waitForTimeout(300); assert.match(await poruka(b), PORUKA); assert.deepEqual(await snimke(b), ['z1']);
    // Slušanje je dopušteno, a tekst nakon njega i dalje miruje; u kartici koja drži rad tekst miruje dok slušanje traje.
    const tekst = (p) => p.evaluate(() => editor.contentEditable), slusaj = (p) => p.evaluate(async () => { if (dialog.open) close(); Zvuk13.listen((await ZvukSpremnik.list())[0]); Kuke.updateInfo(); });
    await slusaj(b); await b.evaluate(() => Zvuk13.stopListening()); assert.equal(await tekst(b), 'false');
    await slusaj(a); assert.equal(await tekst(a), 'false'); await a.evaluate(() => Zvuk13.stopListening()); assert.equal(await tekst(a), 'true');
    await preuzmi(b); await slobodan(b); assert.equal(await tekst(b), 'true'); await b.evaluate(() => Zvuk13.menu()); await gumb(b, 'Obriši zvuk').click(); await gumb(b, 'Obriši').click(); await b.waitForTimeout(400); assert.deepEqual(await snimke(b), []);
  },
  'Moj postupak u kartici koja samo čita': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.evaluate(() => openPro10('math', doc)); await klik(a, 'Moj postupak'); const dodaj = (p) => p.getByRole('button', { name: 'Dodaj redak' });
    await dodaj(a).click(); await a.waitForTimeout(500); await mirno(a); await a.evaluate(() => close()); await b.waitForTimeout(500);
    const prije = await radovi(a); assert.ok(prije['Zadaća'].koraci.length); await b.evaluate(() => openPro10('math', doc)); await b.waitForTimeout(600);
    assert.equal(await b.evaluate(() => dialog.dataset.page), 'pro10'); assert.equal(await dodaj(b).isVisible(), false); await mirno(b); assert.deepEqual(await ponovno(b), prije);
  },
  'izdanje prije učitanog mentorstva': async () => {
    const ctx = await browser.newContext({ viewport: { width: sirina, height: visina }, serviceWorkers: 'block' });
    try {
      let mreza = false; await ctx.route('**/js/mentor.js*', async (r) => { if (!mreza) return r.abort(); await new Promise((ok) => setTimeout(ok, 800)); return r.continue(); });
      const a = await otvori(ctx); await a.evaluate(() => Ucitavanje.treba('obrana').catch(() => {})); await a.waitForFunction(() => typeof present8 === 'function');
      const otvoriIzdanje = () => a.evaluate(() => { modal('Izbornik', 'proba'); const d = newDoc(false); d.editions = [{ id: 'i1', title: 'Staro', slides: [{ label: 'Uvod', text: 'Tekst', png: '' }], comments: [] }]; window.ceka13 = present8(d.editions[0], d); });
      await otvoriIzdanje(); await a.evaluate(() => ceka13); assert.match(await poruka(a), /nije mogao učitati/);
      mreza = true; await otvoriIzdanje(); await a.evaluate(() => { close(); return ceka13; }); assert.equal(await a.evaluate(() => dialog.open), false, 'zatvoren dijalog ostaje zatvoren');
    } finally { await ctx.close(); }
  },
  'slika koja se nikad ne učita ne zadržava preuzimanje': async (ctx) => {
    const [a, b] = await dvije(ctx); await b.evaluate(() => { Media.load = () => new Promise(() => {}); }); await crta(a, 40); await mirno(a); await preuzmi(b);
    await b.waitForFunction(() => !document.body.classList.contains('citanje13'), null, { timeout: 12000 }); await slobodan(b); assert.match(await poruka(b), /sporo učitavaju/); assert.equal(await b.evaluate(() => doc.strokes.length), 2);
  },
  // Potez koji je pod prstom ide u spremanje prije predaje, a tekst u ploči ostaje u polju dok ga student ne spremi.
  'gubitak brave uz potez i tekst na platnu': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.evaluate(() => boardOpen()); await a.waitForTimeout(500);
    await klik(a, 'Tekst'); const polje = a.locator('.boardPanel textarea'); await polje.fill('Nedovršena bilješka'); await klik(a, 'Olovka');
    await crta(a, -150, '.boardStage canvas', false); await preuzmiUzPotez(b); await slobodan(b); await cita(a); await a.mouse.up();
    assert.deepEqual((await radovi(b))['Zadaća'].platno, ['add'], 'potez u tijeku je spremljen i predan');
    assert.equal(await polje.inputValue(), 'Nedovršena bilješka'); await klik(a, 'Spremi'); await a.waitForTimeout(200); assert.match(await poruka(a), PORUKA);
    assert.equal(await polje.inputValue(), 'Nedovršena bilješka', 'odbijen tekst ostaje u polju'); await slika(a, 'platno-tekst');
    await preuzmi(a); await slobodan(a); await a.waitForTimeout(200); await klik(a, 'Spremi'); await a.waitForTimeout(200); await mirno(a);
    assert.deepEqual((await ponovno(a))['Zadaća'].platno, ['add', 'Nedovršena bilješka']);
  },
  'umetanje crteža iz AI alata': async (ctx) => {
    const [a, b] = await dvije(ctx);
    await odbijeno(a, b, async () => {
      await b.evaluate(() => boardOpen()); await b.waitForTimeout(400); await klik(b, 'Dodaj'); await klik(b, 'Crtež uz AI alat'); await b.locator('.aiView').waitFor({ state: 'attached' });
      await b.getByRole('button', { name: 'Dijagram toka', exact: true }).click(); await b.getByLabel('Naziv alata koji si koristio').fill('Izmišljeni alat');
      await b.getByLabel('Odgovor AI alata').fill(DIJAGRAM); await b.getByRole('button', { name: 'Provjeri i prikaži' }).click();
      await b.getByRole('button', { name: 'Umetni na platno' }).click(); await b.waitForTimeout(200); await slika(b, 'crtez');
      assert.equal(await b.getByLabel('Odgovor AI alata').inputValue(), DIJAGRAM, 'odgovor ostaje u polju');
    });
  },
  // Jedna kartica nikad ne smije ostati zaključana.
  'zatvorena druga kartica i povratak iz povijesti': async (ctx) => {
    const [a, b] = await dvije(ctx); await a.close(); await ponovno(b); await b.waitForTimeout(400);
    const slobodno = () => b.evaluate(() => { doc.body += '<p>x</p>'; storeDoc(doc); return !document.body.classList.contains('citanje13'); });
    assert.equal(await slobodno(), true, 'brava zatvorene kartice ne ostaje'); await mirno(b);
    await b.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await b.waitForTimeout(400);
    assert.equal(await slobodno(), true, 'nakon povratka iz povijesti'); await mirno(b); assert.equal((await ponovno(b))['Zadaća'].tekst, '<p>x</p><p>x</p>');
  },
};
// Rad se oduzme usred izmjene, a kartica koja ga uređuje ne sudjeluje u predaji. Sve što joj je na zaslonu mora biti u
// radu ili u varijanti. Mreža: tri načina gubitka puta četiri izmjene u tijeku, s Web Locksom i bez njega.
const IZMJENE = {
  'potez u tijeku': [(a) => crta(a, 40, '#surface', false), (r) => r.some((x) => x.potezi === 2)],
  'riječ u sastavljanju': [(a) => a.evaluate(() => { changeView('both'); editor.focus(); editor.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); editor.innerHTML = '<p>Nedovršena riječ</p>'; }), (r) => r.some((x) => x.tekst.includes('Nedovršena riječ'))],
  'korak u studiju': [async (a) => { await studio(a); await a.waitForTimeout(500); await klik(a, '+ Otpornik'); }, (r, prije) => r.some((x) => x.koraci.length === prije.koraci.length + 1)],
  'potez na platnu': [async (a) => { await a.evaluate(() => boardOpen()); await a.waitForTimeout(500); await klik(a, 'Olovka'); await crta(a, 60, '.boardStage canvas', false); }, (r) => r.some((x) => x.platno.length === 1)],
};
const GUBITAK = {
  // Objavljena starija inačica uzima rad odmah, bez pitanja.
  'starija inačica u drugoj kartici': (a, b) => b.evaluate(() => {
    if (navigator.locks) navigator.locks.request('ductura-studio:' + doc.id, { steal: true }, () => new Promise(() => {})); else new BroadcastChannel('ductura-studio').postMessage({ t: 'preuzmi', id: doc.id, tab: 'starija' });
  }),
  'kartica blokirana 2,5 s': async (a, b) => { const kraj = a.evaluate(() => { const t = performance.now(); while (performance.now() - t < 2500); }); await preuzmiUzPotez(b); await slobodan(b); await kraj; },
  // Zaledio ju je preglednik (uspavan mobitel); samo Chromium to može izazvati.
  'zaleđena kartica': async (a, b) => {
    const c = await a.context().newCDPSession(a); await c.send('Page.setWebLifecycleState', { state: 'frozen' });
    await preuzmi(b); await slobodan(b); await c.send('Page.setWebLifecycleState', { state: 'active' });
  },
};
const MREZA = Object.entries(GUBITAK).filter(([n]) => PREGLEDNIK === 'chromium' || n !== 'zaleđena kartica').flatMap(([g, uzmi]) => Object.entries(IZMJENE).map(([n, [radi, ima]]) => [g + ': ' + n, async (ctx) => {
  const [a, b] = await dvije(ctx, { krug: n === 'korak u studiju' }), prije = (await radovi(b))['Zadaća'];
  await radi(a); await uzmi(a, b); await a.waitForTimeout(700); await a.mouse.up(); await mirno(a);
  const ovdje = await radovi(a), stanje = await a.evaluate(() => [docs.get(doc.id) === doc, Kartice13.frozen(doc), document.body.classList.contains('citanje13')]);
  assert.equal(stanje[0], true); assert.equal(stanje[1], stanje[2], 'zaleđen je samo rad s trakom za preuzimanje');
  const baza = await ponovno(a); assert.deepEqual(baza, ovdje, 'zaslon je jednak bazi'); assert.ok(baza['Zadaća'], 'izvorni rad postoji');
  assert.ok(ima(Object.values(baza), prije), 'izmjena u tijeku je u radu ili u varijanti: ' + JSON.stringify(baza).slice(0, 300));
}]));

const BEZ_BRAVA = ['nova skica', 'premještanje u koš', 'koš iz popisa, rad ovdje nije otvoren', 'mreža pri spremanju', 'preuzimanje uz nespremljen studio', 'Otvori projekt na početnom zaslonu nakon tuđe izmjene', 'pregled projekta iz popisa nakon tuđe izmjene', 'gubitak brave uz sastavljanje obrane', 'gubitak brave uz podatke o projektu i bilješci', 'gubitak brave uz potez i tekst na platnu', 'zatvorena druga kartica i povratak iz povijesti'];
const [sirina, visina] = (process.env.PROZOR || '1280x800').split('x').map(Number);
for (const [naziv, fn, brave] of [...Object.entries(SLUCAJEVI).map((x) => [...x, true]), ...BEZ_BRAVA.map((n) => [n, SLUCAJEVI[n], false]), ...MREZA.flatMap((x) => [[...x, true], [...x, false]])]) {
  if (process.argv[2] && !naziv.includes(process.argv[2])) continue;
  const ctx = await browser.newContext({ viewport: { width: sirina, height: visina } }), opis = naziv + (brave ? '' : ' (bez Web Locksa)');
  if (!brave) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'locks', { value: undefined }));
  try {
    await fn(ctx); for (const p of ctx.pages()) assert.deepEqual(p.greske, [], 'pogreške u stranici'); console.log('ok  ', PREGLEDNIK, opis);
  } catch (e) { failed++; console.error('FAIL', PREGLEDNIK, opis + ':', String(e.message).slice(0, 700)); }
  await ctx.close();
}
await browser.close(); server.stop();
if (failed) process.exit(1);
console.log('samo-citanje: svi slučajevi prošli');
