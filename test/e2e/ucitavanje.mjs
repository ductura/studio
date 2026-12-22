#!/usr/bin/env node
// P-017: odgođeno učitavanje skupina. Provjerava u pregledniku (samostalni HTML i dist/app):
//  1. na početku (bez oglednih projekata) nijedna skupina nije učitana, a zamjene postoje; ogledni projekti učitavaju studije i obranu;
//  2. otvaranje studija učita samo njegovu skupinu;
//  3. ponovno otvaranje Studija s radom koji koristi studio i obranu učita ih prije prikaza i ne baca rad u karantenu;
//  4. uvoz zapisa (Radnik13.validateInk) koji koristi studio ili obranu radi i kad skupina nije bila učitana;
//  5. reprodukcija i početni zaslon s takvim radom bez pogrešaka;
//  6. platno (boardOpen, skupina 'platno') se otvara pri prvom pozivu i iz URL-a (?primjer=tragovi, ?primjer=platno);
//     tijek, stablo, oporavak, alat 3D, ogledno platno, popis studija i stari zapis iz Labsa otvaraju se bez pogrešaka iz URL-a i iz poziva,
//     a skupine tijek, oporavak, primjeri i labs nisu učitane dok ih nešto ne zatraži.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/ucitavanje.mjs [samostalni | dist/app]
import assert from 'node:assert/strict';
import { launch, obavijestMotora, PREGLEDNIK, serve, file, wait, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
// Trag događaja (povijest, dijalog, skripte) u svakoj stranici, za ispis kad čekanje istekne.
let zadnja = null; // stranica čije se stanje ispisuje
const noviKontekst = async (options) => {
  const ctx = await browser.newContext(options);
  ctx.on('page', (p) => { zadnja = p; });
  await ctx.addInitScript(() => {
    const trag = window.__trag = [];
    const biljezi = (x) => { trag.push(Math.round(performance.now()) + ' ' + x); if (trag.length > 40) trag.shift(); };
    for (const ime of ['go', 'back', 'pushState']) { const f = History.prototype[ime]; History.prototype[ime] = function (...a) { biljezi(ime + ' ' + JSON.stringify(a[0] ?? '')); return f.apply(this, a); }; }
    addEventListener('popstate', () => biljezi('popstate ' + JSON.stringify(history.state)), true);
    for (const ime of ['showModal', 'close']) { const f = HTMLDialogElement.prototype[ime]; HTMLDialogElement.prototype[ime] = function (...a) { biljezi('dijalog ' + ime); return f.apply(this, a); }; }
    for (const t of ['load', 'error']) document.addEventListener(t, (e) => { if (e.target.tagName === 'SCRIPT') biljezi(t + ' ' + e.target.src.replace(/^.*\/js\//, '')); }, true);
  });
  return ctx;
};
const stanje = (page) => Promise.race([wait(3000).then(() => 'stranica ne odgovara'), page.evaluate(async () => {
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  return JSON.stringify({
    adresa: location.href, stranica: document.readyState, boot: document.body.className, pohrana: typeof storage11 === 'undefined' ? null : storage11.status,
    skupine: Object.keys(Ucitavanje.popis()).filter((n) => Ucitavanje.spremno(n)), dijalog: [dialog.open, dialog.dataset.page, dialog.textContent.slice(0, 40)],
    povijest: Ux13.povijest(), zapis: history.state, rad: [doc.name, doc.studio, doc.strokes.length],
    sw: reg && { installing: reg.installing?.state, waiting: reg.waiting?.state, active: reg.active?.state, upravlja: !!navigator.serviceWorker.controller }, trag: window.__trag,
  });
}).catch(String)]);
// Čekanje koje pri isteku kaže što se čekalo i u kojem je stanju stranica.
const ceka = (page, fn, arg, options) => page.waitForFunction(fn, arg, options).catch(async (e) => { throw new Error(`${e.message.split('\n')[0]} Čekalo se: ${String(fn).slice(0, 220)} (${JSON.stringify(arg ?? null)})\n      stanje: ${await stanje(page)}`); });
const cekaElement = (page, sel, options) => page.waitForSelector(sel, options).catch(async (e) => { throw new Error(`${e.message.split('\n')[0]} Čekalo se: ${sel}\n      stanje: ${await stanje(page)}`); });
// Svaki korak ima ime, redak ispisa i granicu trajanja: page.evaluate nema vlastiti istek, pa bi obećanje koje se nikad ne
// ispuni inače zaustavilo test bez ispisa. Prekoračenje ruši test.
const GRANICA = 120000;
function koraci(name) {
  let naziv = 'početak', sat, prekini;
  const istek = new Promise((_, reject) => { prekini = reject; });
  istek.catch(() => {});
  return {
    istek, naziv: () => naziv, kraj: () => clearTimeout(sat),
    korak(n) {
      naziv = n; clearTimeout(sat);
      console.log(`     ${name}: ${n}`);
      sat = setTimeout(async () => prekini(new Error(`korak traje dulje od ${GRANICA / 1000} s\n      stanje: ${zadnja && await stanje(zadnja)}`)), GRANICA);
    },
  };
}
const zatvori = (x) => Promise.race([x.close().catch(() => {}), wait(10000)]); // srušena ili zaglavljena stranica ne smije zadržati test
const server = await serve();
const targets = [['samostalni', file], ['dist/app', server.url + 'index.html']].filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
let failed = 0;
const ready = (page) => ceka(page, () => typeof storeDoc === 'function' && typeof Ucitavanje !== 'undefined' && !document.body.classList.contains('boot11'), null, { timeout: 20000 });
const lazyScripts = (page) => page.evaluate(() => [...document.scripts].map((s) => s.src).filter((s) => /\/js\/(tree11|replay11|studies|desk|labs|engineering10|visualarts10|signals10|nosaci|nosacipostupak|nosaciplatno|nosaciui|kemformula|kemstruktura|kemotopina|kemplatno|kemui|dijagrami|dijagramiraspored|dijagramiplatno|dijagramiui|obrasci|obrascipredlosci|obrasciizlaz|obrasciui|fields10|statjezgra|statizvjestaj|statistika|tabljezgra|tablformat|tablfunkcije|tablgraf|tablxlsx|tabluredi|tablracun|tablica|defense|viewer|mentor|revise|connect|bridge10|peer10|sync11|share11|curate10|izvoz12|boardui)\.js/.test(s)));

// Every card must open its own studio from a cold session, in both distributions.
const studioFamilies = {
  tech: 'tehnicki', arch: 'tehnicki', art: 'likovni', graphic: 'likovni',
  circuit: 'signali', beams: 'nosaci', chem: 'kemija', diagrams: 'dijagrami', music: 'signali', math: 'polja', code: 'polja',
  cinema: 'polja', fashion: 'polja', anatomy: 'polja', economy: 'polja',
  stats: 'statistika', forms: 'obrasci', calc: 'tablica',
};
const families = [...new Set(Object.values(studioFamilies))];
async function allColdStudios(name, url, korak) {
  for (const [id, family] of Object.entries(studioFamilies)) {
    korak('prvo otvaranje studija ' + id);
    const context = await noviKontekst({ viewport: { width: 1280, height: 800 } });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      await page.goto(url + '?prikaz=plan');
      await ready(page);
      await waitStorage(page);
      assert.deepEqual(await page.evaluate(() => Studiji.ids().slice().sort()), Object.keys(studioFamilies).sort(),
        `${name}: popis studija mora odgovarati provjerenom skupu`);
      const loaded = () => page.evaluate((groups) => groups.filter((group) => Ucitavanje.spremno(group)), families);
      assert.deepEqual(await loaded(), [], `${name}/${id}: skupine moraju početi neučitane`);
      await page.evaluate((key) => Studiji.open(key), id);
      await cekaElement(page, 'dialog[open] .proTop10', { timeout: 10000 });
      const recorded = await page.evaluate((key) => doc.studio === key && doc.strokes.some(({ media }) =>
        media?.kind === 'pro10' && media.mode === key && Pro10.valid(key, media.state)), id);
      assert.equal(recorded, true, `${name}/${id}: nema valjanog početnog zapisa studija`);
      assert.deepEqual(await loaded(), [family], `${name}/${id}: učitana je pogrešna skupina`);
      assert.deepEqual(errors, [], `${name}/${id}: pogreška pri prvom otvaranju`);
    } finally {
      await context.close();
    }
  }
}

for (const [name, url] of targets) {
  const errors = [];
  const { korak, istek, naziv, kraj } = koraci(name);
  const ctx = await noviKontekst({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror ' + e));
  page.on('console', (m) => { if (!obavijestMotora(m.text()) && (m.type() === 'error' || /Content Security Policy/i.test(m.text()))) errors.push('console ' + m.text().slice(0, 200)); });
  const tijek = async () => {
    await allColdStudios(name, url, korak);
    korak('0 novi korisnik');
    // 0. novi korisnik: ogledni projekti čekaju studije i obranu
    {
      const fresh = await noviKontekst({ viewport: { width: 1280, height: 800 } });
      const first = await fresh.newPage();
      const firstErrors = [];
      first.on('pageerror', (e) => firstErrors.push(String(e)));
      await first.goto(url);
      // zaslon dobrodošlice i ogledni projekti učitavaju studije i obranu u pozadini; ogledni projekti se prikažu kad su spremni
      await ceka(first, () => Ucitavanje.spremno('studiji', 'obrana'), null, { timeout: 20000 });
      await first.evaluate(() => home11('examples'));
      await ceka(first, () => document.querySelector('.homeContent11 .cardsHead11') && !document.querySelector('.homeContent11 .loading17'), null, { timeout: 20000 });
      await ceka(first, () => document.querySelectorAll('.homeContent11 button').length > 3, null, { timeout: 40000 });
      assert.deepEqual(firstErrors, []);
      await fresh.close();
    }
    korak('0b spora pohrana');
    // 0b. spora pohrana (uređaj pod opterećenjem): uvod "Prvi koraci" ne smije prekriti zaslon koji je korisnik već otvorio
    {
      const slow = await noviKontekst({ viewport: { width: 1280, height: 800 } });
      await slow.addInitScript(() => {
        const open = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function (...a) {
          const r = open.apply(this, a);
          if (a[1] === 3) Object.defineProperty(r, 'onsuccess', { configurable: true, set(fn) { r.addEventListener('success', (e) => setTimeout(() => fn.call(r, e), 3000)); } });
          return r;
        };
      });
      const sp = await slow.newPage();
      await sp.goto(url);
      await ceka(sp, () => document.getElementById('dialog')?.open && typeof storage11 !== 'undefined' && storage11.status === 'loading', null, { timeout: 20000 });
      await sp.evaluate(() => home11('examples'));
      await ceka(sp, () => storage11.status === 'ok', null, { timeout: 20000 });
      await wait(1000);
      assert.equal(await sp.evaluate(() => document.getElementById('dialog').dataset.page), 'home11', `${name}: uvod ne smije prekriti zaslon koji je korisnik otvorio dok se pohrana učitava`);
      // bez radnje korisnika uvod se i dalje nudi novom korisniku
      const mirna = await slow.newPage();
      await mirna.goto(url);
      await ceka(mirna, () => document.getElementById('dialog')?.dataset.page === 'start13', null, { timeout: 20000 });
      await slow.close();
    }
    // Početni zaslon novog korisnika prikazuje ogledne projekte i učitava studije i obranu, pa počinjemo od plana (bez oglednih projekata).
    await page.goto(url + '?prikaz=plan');
    await ready(page);
    await waitStorage(page);
    korak('1 početak');
    // 1. početak: ništa nije učitano (Oporavak se učitava kad je stranica mirna: čišćenje oznaka brisanja i ograničenje kopija, vidi bilj13.afterLoad)
    let s = await page.evaluate(() => ({
      skupine: ['tehnicki', 'likovni', 'signali', 'polja', 'statistika', 'obrana', 'veza', 'pregled', 'izvoz', 'tijek', 'primjeri', 'labs', 'platno'].filter((n) => Ucitavanje.spremno(n)),
      arch: typeof Pro10.get('arch'), mentor: typeof Mentor9, defense: typeof Defense8, stub: typeof defenseMenu8 + typeof deviceMenu + typeof izvoz12 + typeof curate10 + typeof replay11 + typeof tree11 + typeof recovery11 + typeof openDesk + typeof Recovery11.saved + typeof boardOpen,
    }));
    assert.deepEqual(s.skupine, [], `${name}: na početku ne smije biti učitana nijedna skupina`);
    assert.equal(s.arch, 'undefined'); assert.equal(s.mentor, 'undefined'); assert.equal(s.defense, 'undefined');
    assert.equal(s.stub, 'function'.repeat(10));
    if (name === 'dist/app') assert.deepEqual(await lazyScripts(page), [], 'skripte skupina se ne preuzimaju pri pokretanju');
    korak('2 otvaranje studija');
    // 2. otvaranje studija učita samo njegovu skupinu (i vrati obećanje)
    await page.evaluate(() => startPro10('arch'));
    await cekaElement(page, '.proTop10', { timeout: 10000 });
    s = await page.evaluate(() => ({ skupine: ['tehnicki', 'likovni', 'signali', 'polja', 'statistika', 'obrana'].filter((n) => Ucitavanje.spremno(n)), keys: Pro10.keys() }));
    assert.deepEqual(s.skupine, ['tehnicki'], `${name}: otvoren je samo tehnički studio`);
    assert.deepEqual([...s.keys].sort(), ['arch', 'tech']);
    await page.keyboard.press('Escape');
    // studio iz druge skupine i rad s obranom (sprema se u bazu)
    await page.evaluate(() => startPro10('music'));
    await cekaElement(page, '.proTop10', { timeout: 10000 });
    await page.evaluate(() => { storeDoc(doc); });
    await page.keyboard.press('Escape');
    await page.evaluate(() => sampleDefense8());
    await ceka(page, () => Ucitavanje.spremno('obrana') && typeof Defense8 !== 'undefined', null, { timeout: 10000 });
    await page.keyboard.press('Escape');
    // rad koji koristi obranu: izdanje i mentorstvo u zapisu
    const studioDocs = await page.evaluate(async () => {
      const a = study(newDoc(false), 'arch'); a.name = 'Probni tlocrt'; storeDoc(a);
      const m = newDoc(false); m.name = 'Probna obrana'; m.editions = [{ id: 'o1', title: 'Izdanje', comments: [], slides: [{ label: 'List', text: 'Tekst.', png: 'data:image/png;base64,iVBORw0KGgo=' }] }];
      Papers.validate(m); storeDoc(m);
      return [...docs.values()].filter((d) => d.studio || d.editions).map((d) => d.name);
    });
    assert.ok(studioDocs.includes('Probni tlocrt') && studioDocs.includes('Probna obrana'), 'radovi su spremljeni');
    await wait(1500);
    // izvadi zapis za uvoz kasnije
    const sample = await page.evaluate(() => {
      const d = [...docs.values()].find((x) => x.strokes.some((s) => s.media?.kind === 'pro10' && s.media.mode === 'music'));
      return { name: 'Uvoz glazbe', strokes: structuredClone(d.strokes), editions: [{ id: 'o2', title: 'Izdanje', comments: [], slides: [{ label: 'List', text: 'Tekst.', png: 'data:image/png;base64,iVBORw0KGgo=' }] }] };
    });
    assert.ok(sample.strokes.length, 'glazbeni studio ima korake');

    korak('3 ponovno otvaranje');
    // 3. ponovno otvaranje: skupine se učitavaju prije prikaza, rad nije u karantenu
    errors.length = 0;
    await page.reload();
    await ready(page);
    await waitStorage(page);
    s = await page.evaluate(() => ({
      skupine: ['tehnicki', 'likovni', 'signali', 'polja', 'statistika', 'obrana'].filter((n) => Ucitavanje.spremno(n)), failed: storage11.failed,
      imena: [...docs.values()].map((d) => d.name), music: typeof Pro10.get('music'), arch: typeof Pro10.get('arch'),
    }));
    assert.equal(s.failed, 0, `${name}: nijedan rad ne smije u karantenu`);
    assert.ok(s.skupine.includes('signali') && s.skupine.includes('obrana') && s.skupine.includes('tehnicki'), `${name}: učitane skupine ${s.skupine}`);
    assert.ok(!s.skupine.includes('polja') && !s.skupine.includes('likovni'), `${name}: neiskorištene skupine se ne učitavaju`);
    assert.ok(s.imena.includes('Probna obrana') && s.imena.includes('Probni tlocrt'));
    korak('5 početni zaslon i reprodukcija');
    // 5. početni zaslon (naslovnice radova sa studijima) i reprodukcija
    await page.evaluate(() => home11('all'));
    await wait(800);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const d = [...docs.values()].find((x) => x.strokes.some((s) => s.media?.kind === 'pro10' && s.media.mode === 'music')); useDoc(d, 'ink'); return replay11(d); });
    await wait(1200);
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, [], `${name}: pogreške nakon ponovnog otvaranja: ${errors.join(' | ')}`);

    korak('4 uvoz zapisa');
    // 4. uvoz zapisa u novoj kartici bez učitanih skupina
    const ctx2 = await noviKontekst({ viewport: { width: 1280, height: 800 } });
    const page2 = await ctx2.newPage();
    const errors2 = [];
    page2.on('pageerror', (e) => errors2.push('pageerror ' + e));
    await page2.goto(url + '?prikaz=plan');
    await ready(page2);
    const before = await page2.evaluate(() => Ucitavanje.spremno('signali') || Ucitavanje.spremno('obrana'));
    assert.equal(before, false, 'nov profil nema učitane skupine');
    korak('4 povratak u dijalogu');
    // povratak u dijalogu (P-040) radi i za odgođene izbornike: prvi poziv (učitava skupinu) i svaki sljedeći
    const stog = await page2.evaluate(async () => {
      const out = [];
      await defenseMenu8(); out.push([Ux13.stack(), Ucitavanje.spremno('obrana')]);
      await deviceMenu(); out.push([Ux13.stack(), Ucitavanje.spremno('veza')]);
      await defenseMenu8(); out.push([Ux13.stack(), Ucitavanje.spremno('obrana')]);
      return out;
    });
    assert.deepEqual(stog, [[1, true], [2, true], [3, true]], `${name}: izbornici iz odgođenih skupina grade stog povratka (prvi i sljedeći pozivi)`);
    const ok = await page2.evaluate(async (d) => {
      await Radnik13.validateInk(d);
      Papers.validate(d);
      return { signali: Ucitavanje.spremno('signali'), obrana: Ucitavanje.spremno('obrana'), music: Pro10.valid('music', d.strokes.find((x) => x.media?.kind === 'pro10').media.state) };
    }, sample);
    assert.deepEqual(ok, { signali: true, obrana: true, music: true }, `${name}: uvoz učita skupine prije provjere`);
    assert.deepEqual(errors2, []);
    await ctx2.close();

    // 6. ulazne točke odgođenih skupina tijek, oporavak, primjeri i labs
    const skupine6 = (pg) => pg.evaluate(() => ['tijek', 'oporavak', 'primjeri', 'labs'].filter((n) => Ucitavanje.spremno(n)));
    const dialogOtvoren = (pg) => ceka(pg, () => document.getElementById('dialog')?.open && document.getElementById('dialog').textContent.length > 40, null, { timeout: 20000 });
    for (const [query, skupina] of [['?primjer=tijek', 'tijek'], ['?primjer=stablo', 'tijek'], ['?prikaz=oporavak', 'oporavak'], ['?primjer=tragovi', ['primjeri', 'platno']], ['?primjer=platno', ['primjeri', 'platno']]]) {
      korak('6 ' + query);
      const c6 = await noviKontekst({ viewport: { width: 1280, height: 800 } });
      const p6 = await c6.newPage();
      const e6 = [];
      p6.on('pageerror', (e) => e6.push('pageerror ' + e));
      p6.on('console', (m) => { if (!obavijestMotora(m.text()) && (m.type() === 'error' || /Content Security Policy/i.test(m.text()))) e6.push('console ' + m.text().slice(0, 200)); });
      await p6.goto(url + query);
      await ceka(p6, (g) => Ucitavanje.spremno(...[g].flat()), skupina, { timeout: 20000 });
      await dialogOtvoren(p6);
      if (query.includes('platno') || query.includes('tragovi')) await cekaElement(p6, '#dialog canvas', { timeout: 20000 });
      await wait(600);
      assert.deepEqual(e6, [], `${name}: ${query}: ${e6.join(' | ')}`);
      await c6.close();
    }
    korak('6 oporavak');
    {
      const c6 = await noviKontekst({ viewport: { width: 1280, height: 800 } });
      const p6 = await c6.newPage();
      const e6 = [];
      p6.on('pageerror', (e) => e6.push('pageerror ' + e));
      p6.on('console', (m) => { if (!obavijestMotora(m.text()) && (m.type() === 'error' || /Content Security Policy/i.test(m.text()))) e6.push('console ' + m.text().slice(0, 200)); });
      await p6.goto(url + '?prikaz=plan');
      await ready(p6);
      await waitStorage(p6);
      assert.deepEqual((await skupine6(p6)).filter((n) => n !== 'oporavak'), [], `${name}: ?prikaz=plan ne učitava skupine tijek, primjeri ni labs`);
      // Recovery11: zamjene vraćaju obećanja, prva metoda učita skupinu
      const rec = await p6.evaluate(async () => {
        const rows = await Recovery11.catalog();
        const d = newDoc(false); d.name = 'Probni oporavak'; d.body = '<p>Tekst.</p>';
        const kopija = await Recovery11.snapshot(d).catch((e) => e.name);
        const poslije = await Recovery11.catalog();
        const pravi = Recovery11.eligible(d);
        return { prije: Array.isArray(rows), kopija, n: poslije.filter((r) => r.project === d.id).length, pravi, spremno: Ucitavanje.spremno('oporavak') };
      });
      // WebKit u privremenom kontekstu ne sprema Blob u IndexedDB (poruku i trajni profil provjerava preglednici.mjs).
      const bezBloba = PREGLEDNIK === 'webkit';
      assert.deepEqual(rec, { prije: true, kopija: bezBloba ? 'UnknownError' : true, n: bezBloba ? 0 : 1, pravi: true, spremno: true }, `${name}: Oporavak kroz zamjene`);
      korak('6 dijalozi iz poziva');
      // tijek, stablo, oporavak, alat: dijalozi se otvaraju iz poziva (prvi poziv učita skupinu)
      const zatvori = () => p6.evaluate(() => { if (document.getElementById('dialog').open) close(); });
      await p6.evaluate(() => tree11(doc)); await dialogOtvoren(p6); await zatvori();
      await p6.evaluate(() => replay11(doc)); await dialogOtvoren(p6); await zatvori();
      await p6.evaluate(() => recovery11(null)); await dialogOtvoren(p6); await zatvori();
      await p6.evaluate(() => openDesk()); await dialogOtvoren(p6); await zatvori();
      // platno: boardOpen je zamjena; prvi poziv učita skupinu 'platno' i otvara dijalog (ogledno platno učitava i 'primjeri')
      assert.equal(await p6.evaluate(() => Ucitavanje.spremno('platno')), false, `${name}: platno nije učitano prije prvog poziva`);
      await p6.evaluate(() => boardOpen(true));
      await cekaElement(p6, '#dialog[open] canvas', { timeout: 20000 });
      assert.equal(await p6.evaluate(() => Ucitavanje.spremno('platno') && typeof boardOpen === 'function' && /boardTop/.test(document.getElementById('dialog').innerHTML)), true, `${name}: platno se otvara pri prvom pozivu`);
      await zatvori();
      await wait(300);
      assert.deepEqual(await skupine6(p6), ['tijek', 'oporavak', 'primjeri'], `${name}: učitane su skupine koje su otvorene`);
      korak('6 labs, popis studija i ogledni rad');
      // popis studija i ogledni rad iz skupine primjeri; stari zapis iz Labsa se provjerava tek uz skupinu labs
      const lab = await p6.evaluate(async () => {
        const prije = Ucitavanje.spremno('labs');
        const d = { name: 'Stari zapis', strokes: [{ sheet: 1, tool: 'pen', c: 0, w: 3, at: 1, input: 'pen', media: { kind: 'math', fn: 0, a: 1, b: 0, c: -2 }, p: [[0, 0, 0, 1], [1, 1, 0, 1]] }], edits: [], body: '' };
        await Ucitavanje.zaDokument(d);
        return { prije, poslije: Ucitavanje.spremno('labs'), valid: typeof Labs !== 'undefined' && Labs.validate(d.strokes[0].media) };
      });
      assert.deepEqual(lab, { prije: false, poslije: true, valid: true }, `${name}: labs`);
      await p6.evaluate(() => { if (document.getElementById('dialog').open) close(); });
      await p6.evaluate(() => studios());
      await cekaElement(p6, '.studioCard', { timeout: 20000 });
      await p6.evaluate(() => { close(); return chooseStudy('arch', true); });
      await ceka(p6, () => doc.studio === 'arch' && doc.strokes.length > 5, null, { timeout: 20000 });
      assert.deepEqual(e6, [], `${name}: pogreške u ulaznim točkama: ${e6.join(' | ')}`);
      await c6.close();
    }
    console.log(`ok   ${name}`);
  };
  try { await Promise.race([tijek(), istek]); } catch (e) {
    failed++;
    console.error(`FAIL ${name}: korak "${naziv()}":`, e.message, errors.length ? errors : '');
  }
  kraj();
  await zatvori(ctx);
}
server.stop();
await zatvori(browser);
if (failed) process.exit(1);
console.log('ucitavanje: svi tokovi prošli');
process.exit(0);
