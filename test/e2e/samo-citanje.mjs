#!/usr/bin/env node
// Isti rad u dvije kartice: ništa što student učini u kartici koja samo čita ne smije tiho nestati. Svaka izmjena je ili
// odbijena uz poruku (a zaslon i baza ostaju isti) ili spremljena, i to se provjerava nakon ponovnog otvaranja.
// Pokretanje: npm run build && PREGLEDNIK=firefox node test/e2e/samo-citanje.mjs [dio naziva]; SNIMKE=mapa sprema slike.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launch, PREGLEDNIK, serve, waitStorage } from './podaci-pomocno.mjs';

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
const ponovno = async (p) => { await p.reload(); await waitStorage(p); return radovi(p); };
const poruka = (p) => p.evaluate(() => [document.getElementById('toast'), document.getElementById('kartica13')].filter((n) => n && n.checkVisibility()).map((n) => n.textContent).join(' | '));
const cita = (p) => p.waitForFunction(() => document.body.classList.contains('citanje13') && !pending.size, null, { timeout: 5000 });
// Klik kao u sučelju, i kad je gumb u novoj inačici skriven (tada ga ne može dodirnuti ni student).
const klik = (p, naziv, unutar = '#dialog') => p.evaluate(([n, u]) => { const b = [...document.querySelectorAll(u + ' button')].find((x) => [x.textContent.trim(), x.title, x.getAttribute('aria-label')].includes(n) || x.querySelector('span')?.firstChild?.textContent === n); if (b) b.click(); return !!b; }, [naziv, unutar]);
const otpornika = (r) => { const s = r['Zadaća'].koraci.at(-1); return s ? (s.match(/"type":"R"|"k":"R"|"t":"R"/g) || []).length : 0; };
const preuzmi = (p) => p.locator('#kartica13 button').click();
const studio = (p) => p.evaluate(() => openPro10('circuit', doc)).then(() => p.waitForFunction(() => dialog.open && dialog.dataset.page === 'pro10'));
const slika = async (p, ime) => { if (process.env.SNIMKE) await p.screenshot({ path: join(process.env.SNIMKE, ime + '.png') }); };

// A: nov rad s jednim potezom (i po želji strujnim krugom); B: isti rad, samo za čitanje.
async function dvije(ctx, { krug = false } = {}) {
  const a = await otvori(ctx);
  await a.evaluate(() => { const d = newDoc(false); d.name = 'Zadaća'; storeDoc(d); useDoc(d, 'ink'); if (dialog.open) close(); });
  await a.waitForTimeout(300);
  const box = await a.locator('#surface').boundingBox(), x = box.x + box.width * .3, y = box.y + box.height * .5;
  await a.mouse.move(x, y); await a.mouse.down(); for (let i = 1; i < 12; i++) await a.mouse.move(x + i * 8, y + i); await a.mouse.up();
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
    await b.waitForFunction(() => !document.body.classList.contains('citanje13') && dialog.open && dialog.dataset.page === 'pro10', null, { timeout: 6000 }); await cita(a);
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
    assert.match(await a.evaluate(() => document.getElementById('toast').textContent), /varijanti/);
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
    await preuzmi(b); await b.waitForFunction(() => doc.name.includes('druga kartica') && !pending.size && !memory.size, null, { timeout: 6000 });
    const r = await ponovno(b); assert.deepEqual(r['Zadaća'], prije['Zadaća']); assert.ok(r['Zadaća · druga kartica'].tekst.includes('Samo u memoriji'));
  },
  'pregled, reprodukcija i izvoz ostaju': async (ctx) => {
    const [a, b] = await dvije(ctx, { krug: true }), prije = await radovi(a);
    for (const radnja of [() => play(), () => toEdit(), () => changeView('both'), () => openSheets(), () => replay11(doc), () => tree11(doc), () => mentorIntro9(doc), () => defenseMenu8(doc), () => portfolio(), () => project11(doc), () => recovery11(doc), () => lockedCopy8(doc), () => Kuke.exportNote(), () => boardOpen(), () => library(), () => makeCopy('Kopija', doc)]) {
      await b.evaluate(`(${radnja})()`); await b.waitForTimeout(350);
      assert.doesNotMatch(await b.evaluate(() => document.getElementById('toast').checkVisibility() ? document.getElementById('toast').textContent : ''), PORUKA, String(radnja));
    }
    await klik(b, 'Otvori varijantu'); await b.waitForTimeout(400); await mirno(b);
    const r = await ponovno(b); assert.deepEqual(r['Zadaća'], prije['Zadaća']); assert.equal(r.Kopija.potezi, prije['Zadaća'].potezi, 'kopija je nov rad i sprema se');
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
const BEZ_BRAVA = ['nova skica', 'premještanje u koš', 'koš iz popisa, rad ovdje nije otvoren', 'mreža pri spremanju', 'preuzimanje uz nespremljen studio', 'zatvorena druga kartica i povratak iz povijesti'];
const [sirina, visina] = (process.env.PROZOR || '1280x800').split('x').map(Number);
for (const [naziv, fn, brave] of [...Object.entries(SLUCAJEVI).map((x) => [...x, true]), ...BEZ_BRAVA.map((n) => [n, SLUCAJEVI[n], false])]) {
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
