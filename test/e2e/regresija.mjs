#!/usr/bin/env node
// Regresijski skup V11 u pravom pregledniku (P-047). Tokovi koje plan V7 do V12 navodi kao provjerene
// u Studiju 10 i 11: otvaranje svih studija, kat i platno, note, reprodukcija, izdvajanje objekta,
// usporedba triju rješenja, pregled za nastavnika, oporavak, šifrirana kopija, ponovno učitavanje.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/regresija.mjs
// Svaki tok radi u svježem profilu preglednika (zasebna IndexedDB), osim toka ponovnog učitavanja.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  console.error('Nema paketa playwright. Instaliraj ga: npm ci'); process.exit(2);
}
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const STUDIOS = ['math', 'code', 'cinema', 'fashion', 'anatomy', 'economy', 'stats', 'tech', 'arch', 'art', 'circuit', 'beams', 'chem', 'music', 'graphic', 'diagrams','forms', 'calc'];

async function open(query = '', viewport = { width: 1440, height: 900 }, ctx) {
  ctx ||= await browser.newContext({ viewport, acceptDownloads: true, bypassCSP: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(file + query);
  await page.waitForFunction("typeof storage11!=='undefined'&&storage11.status!=='loading'", null, { timeout: 15000 });
  // First steps may open asynchronously after storage settles. Wait for the
  // actual decision so that it cannot cover the next studio dialog.
  if (!query) {
    await page.waitForFunction(() => Ux13.get('start', false), null, { timeout: 15000 });
    const skip = page.getByRole('button', { name: 'Preskoči', exact: true });
    if (await skip.isVisible()) await skip.click();
  }
  await page.waitForTimeout(600);
  return { ctx, page, errors };
}
const studios = (page) => page.evaluate('studios()').then(() => page.waitForTimeout(150));
const dialogTitle = (page) => page.evaluate("dialog.open?document.querySelector('#modalName').textContent:''");
const contents = (page) => page.evaluate("document.querySelector('#contents').innerText");
const names = (page) => page.evaluate('[...docs.values()].map(d=>d.name)');

let failed = 0;
async function flow(name, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  const t0 = Date.now();
  let s;
  try {
    s = await open('', undefined);
    await fn(s);
    assert.deepEqual(s.errors, [], 'pogreške u konzoli');
    console.log(`ok   ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}: ${e.message}`);
    if (s?.page) await s.page.screenshot({ path: join(out, `regresija_pad_${failed}.png`) }).catch(() => {});
  } finally { await s?.ctx.close(); }
}

await flow('otvaranje svih studija', async ({ page }) => {
  for (const key of STUDIOS) {
    await studios(page);
    await page.locator(`.studioCard[data-mode=${key}] .startStudy`).click();
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate('doc.studio'), key, `studio ${key} se nije otvorio`);
    if (await page.evaluate('dialog.open')) assert.ok((await dialogTitle(page)).length > 0, `${key}: prazan naslov`);
    await page.evaluate('dialog.open&&close()');
  }
  assert.equal(await page.evaluate('doc.studio'), STUDIOS.at(-1));
});

await flow('arhitektura: dodavanje i vraćanje kata, prijenos na platno, ponovno otvaranje modela', async ({ page }) => {
  await studios(page);
  await page.locator('.studioCard[data-mode=arch] .showExample').click();
  await page.waitForTimeout(800);
  assert.equal(await dialogTitle(page), 'Arhitektura');
  const levels = () => page.evaluate("[...document.querySelectorAll('#contents select[aria-label=\"Uredi etažu\"] option')].length");
  assert.equal(await levels(), 1);
  await page.getByRole('button', { name: 'Dodaj kat' }).click();
  await page.waitForTimeout(300);
  assert.equal(await levels(), 2, 'kat nije dodan');
  await page.getByRole('button', { name: 'Poništi promjenu' }).click();
  await page.waitForTimeout(300);
  assert.equal(await levels(), 1, 'kat nije vraćen');
  await page.getByRole('button', { name: 'Ponovi promjenu' }).click();
  await page.waitForTimeout(300);
  assert.equal(await levels(), 2, 'kat nije ponovljen');
  await page.getByRole('button', { name: /^Na platno/ }).click();
  await page.waitForTimeout(900);
  assert.equal(await dialogTitle(page), 'Platno');
  assert.ok(await page.evaluate('doc.board&&doc.board.length>=1'), 'objekt nije na platnu');
  await page.getByRole('button', { name: 'Uredi u studiju' }).click();
  await page.waitForTimeout(900);
  assert.equal(await dialogTitle(page), 'Arhitektura', 'model se nije ponovno otvorio');
  assert.equal(await levels(), 2, 'otvoreni model nema oba kata');
  await page.screenshot({ path: join(out, 'regresija_kat.png') });
});

// Glazba je jedini studij Pro10 (P-049): note se snimaju tipkama A do L (a je C4, d je E4, g je G4), snimka se sprema
// u rad (U bilježnicu) i ponovno otvara iz trake alata. Stanje se čita iz zadnjeg okvira rada.
const musicNotes = (page, name) => page.evaluate((n) => {
  const d = n ? [...docs.values()].find((x) => x.name === n) : doc;
  return d.strokes.filter((s) => s.media?.kind === 'pro10' && s.media.mode === 'music').at(-1)?.media.state.notes.map(([, p]) => p);
}, name || '');
async function recordKeys(page, keys) {
  await page.getByRole('button', { name: 'Očisti', exact: true }).click();
  await page.getByRole('button', { name: 'Snimi', exact: true }).click();
  for (const k of keys) { await page.keyboard.down(k); await page.waitForTimeout(160); await page.keyboard.up(k); await page.waitForTimeout(120); }
  await page.getByRole('button', { name: 'Završi snimanje' }).click();
  await page.waitForTimeout(300);
}

await flow('snimanje nota', async ({ page }) => {
  await studios(page);
  await page.locator('.studioCard[data-mode=music] .startStudy').click();
  await page.waitForTimeout(700);
  assert.equal(await dialogTitle(page), 'Glazba');
  assert.equal(await page.evaluate("dialog.querySelectorAll('.deskForm,.noteKey').length"), 0, 'stari dijalog bilježnice ne smije postojati');
  await recordKeys(page, ['a', 'd']);
  await page.getByRole('button', { name: 'U bilježnicu' }).click();
  await page.waitForTimeout(700);
  assert.deepEqual(await musicNotes(page), [0, 4], 'zapisane su krive note');
  // ponovno otvaranje iz trake alata čuva snimku
  await page.getByRole('button', { name: 'Otvori napredne alate' }).click();
  await page.waitForTimeout(700);
  assert.equal(await dialogTitle(page), 'Glazba');
  assert.match(await page.locator('.sigRead10').innerText(), /Nota · 2/, 'snimka se nije ponovno otvorila');
});

// Stari zapisi (dijalog prije P-049) otvaraju se pretvoreni, kao prvi okvir iste skice; izvorni zapis ostaje u radu.
async function legacyFlow(page, legacy) {
  await page.evaluate('dialog.open&&close()');
  for (const [key, [m, title]] of Object.entries(legacy)) {
    await page.evaluate(([k, rec]) => { const d = studioSheet(k); d.name = uniqueTitle('Stari zapis ' + k); d.strokes.push(Media.stamp(rec, Date.now())); useDoc(d, 'ink'); }, [key, m]);
    await page.waitForTimeout(500);
    assert.equal(await page.getByRole('button', { name: 'Otvori napredne alate' }).count(), 1);
    assert.equal(await page.locator('#special .editDesk').count(), 1, `${key}: u traci mora ostati samo studio`);
    await page.getByRole('button', { name: 'Otvori napredne alate' }).click();
    await page.waitForTimeout(900);
    assert.equal(await dialogTitle(page), title);
    const rows = () => page.evaluate(() => doc.strokes.map((s) => [s.media.kind + (s.media.mode ? ':' + s.media.mode : ''), s.sheet, s.media.label || '']));
    assert.deepEqual((await rows()).map((r) => r.slice(0, 2)), [[key, 1], ['pro10:' + key, 1]], `${key}: izvorni zapis mora ostati, pretvorba je novi okvir iste skice`);
    assert.equal((await rows())[1][2], 'Pretvoreno iz starog zapisa');
    assert.ok(await page.evaluate((k) => Pro10.valid(k, doc.strokes.at(-1).media.state), key));
    await page.evaluate('close()'); await page.waitForTimeout(300);
    await page.evaluate((k) => openPro10(k), key); await page.waitForTimeout(700);
    assert.equal((await rows()).length, 2, `${key}: drugo otvaranje ne smije ponovno pretvarati`);
    await page.evaluate('close()'); await page.waitForTimeout(200);
  }
}

await flow('stari zapisi kruga, glazbe i grafike otvaraju se pretvoreni u studiju', async ({ page }) => {
  await legacyFlow(page, {
    circuit: [{ kind: 'circuit', volts: 12, a: 100, b: 300, parallel: false, x1: 0, x2: 0 }, 'Elektrotehnika'],
    music: [{ kind: 'music', bpm: 90, voice: 0, chord: 0, seq: [[0, 1], [2, 1], [4, 2]] }, 'Glazba'],
    graphic: [{ kind: 'graphic', heading: 'STARI PLAKAT', sub: 'PODNASLOV', date: 'SPLIT', theme: 2, font: 1, align: 0, size: 60, shape: 0 }, 'Grafički dizajn']
  });
  assert.equal(await page.evaluate("typeof listen"), 'undefined', 'stari zvuk dijaloga je uklonjen');
});

// Treći korak P-049: šest studija iz Labsa. Dijalog (Labs.attach) više ne postoji; zapisi sintetički.
await flow('stari zapisi matematike, programiranja, filma, mode, anatomije i ekonomije otvaraju se pretvoreni u studiju', async ({ page }) => {
  await legacyFlow(page, {
    math: [{ kind: 'math', fn: 3, a: 4, b: 3, c: 0 }, 'Matematika'],
    code: [{ kind: 'code', idx: 1, files: [{ name: 'a.py', body: 'print(1)' }, { name: 'b.py', body: 'x = 2' }] }, 'Programiranje'],
    cinema: [{ kind: 'cinema', idx: 0, shots: [{ name: 'Uvod', zoom: 120, time: 2, sky: 1 }, { name: 'Kraj', zoom: 100, time: 3, sky: 2 }] }, 'Film i animacija'],
    fashion: [{ kind: 'fashion', sleeve: 60, hem: 100, long: 220, pattern: 3, theme: 2 }, 'Modni dizajn'],
    anatomy: [{ kind: 'anatomy', idx: 0, labels: [['Glava', 300, 48], ['Koljeno', 325, 252]] }, 'Medicina'],
    economy: [{ kind: 'economy', units: 20, price: 10, cost: 4, fixed: 50 }, 'Ekonomija']
  });
  const kept = await page.evaluate(() => [typeof Labs.attach, typeof Labs.paint, typeof Labs.output, document.querySelectorAll('.deskForm,.code7').length]);
  assert.deepEqual(kept, ['undefined', 'undefined', 'undefined', 0], 'dijalog Labsa je uklonjen');
  // stari zapis se u skici crta kroz studio i nudi izvoz: bez pogrešaka na stranici
  await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 360;
    for (const m of [{ kind: 'math', fn: 0, a: 1, b: 0, c: 0 }, { kind: 'cinema', idx: 0, shots: [{ name: 'K', zoom: 100, time: 1, sky: 0 }] }]) Media.draw(c.getContext('2d'), m);
  });
});

await flow('ogledni projekt: reprodukcija, pauza, izdvajanje objekta, usporedba triju rješenja, pregled za nastavnika', async ({ page, ctx }) => {
  await page.goto(file + '?primjer=kuca');
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Reprodukcija', exact: true }).first().click();
  await page.waitForTimeout(700);
  assert.equal(await dialogTitle(page), 'Reprodukcija projekta');
  assert.match(await contents(page), /1 \/ 60/, 'ogledni projekt nema 60 događaja');
  const play = page.locator('.rPlay11');
  assert.match(await play.getAttribute('aria-label'), /Pokreni/);
  await play.click(); await page.waitForTimeout(700);
  assert.match(await play.getAttribute('aria-label'), /Pauziraj|Zaustavi/, 'reprodukcija nije počela');
  const moved = await page.evaluate("document.querySelector('#contents').innerText.match(/(\\d+) \\/ 60/)?.[1]");
  await play.click(); await page.waitForTimeout(300);
  assert.match(await play.getAttribute('aria-label'), /Pokreni/, 'pauza ne radi');
  assert.ok(+moved >= 1);
  // Izdvajanje objekta
  for (let i = 0; i < 30 && !(await page.getByRole('button', { name: 'Prati objekt' }).count()); i++) {
    await page.getByRole('button', { name: 'Sljedeći događaj' }).click();
    await page.waitForTimeout(80);
  }
  await page.getByRole('button', { name: 'Prati objekt' }).click(); await page.waitForTimeout(500);
  assert.ok(await page.getByRole('button', { name: 'Poništi odabir' }).count(), 'objekt nije izdvojen');
  assert.match(await contents(page), /1 \/ 1/);
  // Usporedba triju rješenja
  await page.getByRole('button', { name: 'Varijante' }).click(); await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Tri', exact: true }).click(); await page.waitForTimeout(500);
  const cmp = await contents(page);
  for (const n of ['Kuća na obali', 'Prizemni atelje', 'Otvorena galerija']) assert.ok(cmp.includes(n), `nema rješenja ${n}`);
  // Pregled za nastavnika: jedan korak
  await page.evaluate('close()');
  await page.getByRole('button', { name: /Spremi i nastavi/ }).click().catch(() => {});
  await page.evaluate('home11()'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Reprodukcija', exact: true }).first().click(); await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Dijeljenje' }).click(); await page.waitForTimeout(400);
  assert.equal(await dialogTitle(page), 'Što vidi nastavnik?');
  await page.getByRole('button', { name: 'Odabrane faze' }).click(); await page.waitForTimeout(400);
  assert.match(await contents(page), /Odabrano · 0/);
  await page.getByRole('button', { name: /^Dodaj · Korak bilješke/ }).click(); await page.waitForTimeout(400);
  assert.match(await contents(page), /Odabrano · [1-9]/, "korak nije odabran");
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi prikaz' }).click()]);
  const path = join(out, 'regresija_pregled.html');
  await dl.saveAs(path);
  const html = readFileSync(path, 'utf8');
  assert.ok(html.length > 500 && /<html/i.test(html), 'prikaz za nastavnika nije HTML');
  assert.ok(!/<script/i.test(html), 'prikaz za nastavnika ne smije sadržavati skripte');
});

await flow('oporavak iz kontrolne kopije čuva izvorni projekt', async ({ page }) => {
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Spremi i nastavi/ }).click(); await page.waitForTimeout(900);
  const before = await page.evaluate('JSON.stringify({id:doc.id,name:doc.name,strokes:doc.strokes.length,board:doc.board.length,edits:doc.edits.length})');
  await page.evaluate('recovery11(doc)'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Napravi kopiju' }).click();
  await page.waitForFunction("/spremljena/.test(document.querySelector('.rcStatus11')?.textContent||'')", null, { timeout: 8000 });
  await page.locator('.rcRow11').first().click();
  await page.getByRole('button', { name: 'Vrati kao novi rad' }).waitFor({ timeout: 8000 });
  assert.match(await page.locator('.rcStatus11').textContent(), /podudara/, 'otisak kopije se ne podudara');
  await page.getByRole('button', { name: 'Vrati kao novi rad' }).click();
  await page.waitForFunction("/oporavak/.test(doc.name)", null, { timeout: 8000 });
  const restored = await page.evaluate('doc.name');
  assert.match(restored, /oporavak/);
  const orig = JSON.parse(before);
  assert.equal(await page.evaluate(`docs.has(${JSON.stringify(orig.id)})`), true, 'izvorni projekt je nestao');
  const kept = await page.evaluate(`(()=>{const d=docs.get(${JSON.stringify(orig.id)});return JSON.stringify({id:d.id,name:d.name,strokes:d.strokes.length,board:d.board.length,edits:d.edits.length})})()`);
  assert.equal(kept, before, 'izvorni projekt je izmijenjen');
  assert.equal(await page.evaluate('doc.strokes.length'), orig.strokes, 'vraćeni rad nema sve poteze');
});

await flow('šifrirana kopija: izrada, preuzimanje i otvaranje s kodom', async ({ page }) => {
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Spremi i nastavi/ }).click(); await page.waitForTimeout(900);
  await page.evaluate('lockedCopy8(doc)');
  await page.getByRole('button', { name: 'Prikaži kod' }).waitFor();
  await page.waitForFunction("![...document.querySelectorAll('#contents button')].find(b=>b.textContent==='Izvezi šifriranu kopiju')?.disabled", null, { timeout: 8000 });
  await page.getByRole('button', { name: 'Prikaži kod' }).click();
  const pin = (await page.locator('.secret8').textContent()).replace(/[\s-]/g, '');
  assert.match(pin, /^[23456789A-HJ-NP-Z]{20}$/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi šifriranu kopiju' }).click()]);
  const path = join(out, 'regresija_kopija.bin');
  await dl.saveAs(path);
  const head = readFileSync(path).subarray(0, 8).toString('latin1');
  assert.ok(head === 'DUCTURA8' || head === 'DUCTURA7' || head.startsWith('PK'), 'zaglavlje šifrirane kopije nije prepoznato: ' + head);
  // Pogrešan kod ne otvara.
  await page.evaluate('receive7()'); await page.waitForTimeout(300);
  await page.locator('input[aria-label="Šifrirana datoteka"]').setInputFiles(path);
  const wrong = pin.startsWith('2') ? '3'.repeat(20) : '2'.repeat(20);
  await page.locator('input[aria-label="Kod prijenosa"]').fill(wrong);
  await page.getByRole('button', { name: 'Otvori na ovom uređaju' }).click(); await page.waitForTimeout(1500);
  assert.equal(await dialogTitle(page), 'Otvori šifrirani prijenos', 'pogrešan kod ne smije otvoriti kopiju');
  await page.locator('input[aria-label="Kod prijenosa"]').fill(pin);
  await page.getByRole('button', { name: 'Otvori na ovom uređaju' }).click(); await page.waitForTimeout(2000);
  assert.equal(await dialogTitle(page), 'Pregled prije uvoza');
  const text = await contents(page);
  assert.match(text, /Otisak i lanac promjena podudaraju se/);
  assert.ok(text.includes('Kuća na obali'));
});

await flow('nešifrirana kopija traži potvrdu, šifrirana je zadana; razlikovane pogreške pri otključavanju', async ({ page }) => {
  await page.goto(file + '?primjer=kuca'); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Spremi i nastavi/ }).click(); await page.waitForTimeout(900);
  await page.evaluate('exportNote()');
  const text = await contents(page);
  assert.ok(text.indexOf('Šifrirana kopija (.dkopija)') >= 0 && text.indexOf('Šifrirana kopija (.dkopija)') < text.indexOf('Nešifrirana kopija (.json)'), 'šifrirana kopija mora biti prva');
  await page.getByRole('button', { name: /Nešifrirana kopija \(\.json\)/ }).click();
  assert.equal(await dialogTitle(page), 'Nešifrirana kopija');
  const go = page.getByRole('button', { name: 'Izvezi nešifriranu kopiju' });
  assert.equal(await go.isDisabled(), true, 'izvoz mora biti isključen do potvrde');
  await page.getByRole('checkbox').check();
  const [dl] = await Promise.all([page.waitForEvent('download'), go.click()]);
  const jp = join(out, 'regresija_nesifrirana.json'); await dl.saveAs(jp);
  assert.equal(JSON.parse(readFileSync(jp, 'utf8')).format, 'ductura-note-3');
  // Datoteka koja nije kopija: poruka o vrsti datoteke, bez traženja koda.
  const bad = join(out, 'regresija_nije_kopija.txt'); writeFileSync(bad, 'obična sintetička datoteka, dovoljno duga za zaglavlje kopije');
  await page.evaluate('receive7()'); await page.waitForTimeout(300);
  await page.locator('input[aria-label="Šifrirana datoteka"]').setInputFiles(bad);
  await page.locator('input[aria-label="Kod prijenosa"]').fill('2'.repeat(20));
  await page.getByRole('button', { name: 'Otvori na ovom uređaju' }).click(); await page.waitForTimeout(600);
  assert.match(await contents(page), /nije šifrirana kopija Ductura Studija/);
});

await flow('ponovno učitavanje čuva projekte', async ({ page, ctx }) => {
  await studios(page);
  await page.locator('.studioCard[data-mode=music] .startStudy').click(); await page.waitForTimeout(700);
  await recordKeys(page, ['g']);
  await page.getByRole('button', { name: 'U bilježnicu' }).click(); await page.waitForTimeout(1200);
  const name = await page.evaluate('doc.name');
  await page.reload();
  await page.waitForFunction("typeof storage11!=='undefined'&&storage11.status==='ok'", null, { timeout: 15000 });
  await page.waitForTimeout(600);
  assert.ok((await names(page)).includes(name), `projekt ${name} nije preživio ponovno učitavanje`);
  assert.deepEqual(await musicNotes(page, name), [7]);
});

await flow('mobilni prikaz: početna i studiji bez pogrešaka', async ({ page, ctx }) => {
  await ctx.close().catch(() => {});
  const m = await open('?primjer=kuca', { width: 390, height: 844 });
  await m.page.screenshot({ path: join(out, 'regresija_mob.png') });
  await studios(m.page);
  assert.equal(await m.page.locator('.studioCard').count(), STUDIOS.length);
  assert.deepEqual(m.errors, []);
  await m.ctx.close();
});

await flow('zapis pogrešaka: namjerna pogreška u O aplikaciji, bez sadržaja rada', async ({ page, errors }) => {
  await page.evaluate("setTimeout(()=>{throw new Error('Namjerna pogreška regresije')},0)").catch(() => {});
  await page.waitForTimeout(300);
  errors.length = 0; // namjerna pogreška je očekivana
  await page.evaluate('home11()'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'O aplikaciji' }).click(); await page.waitForTimeout(300);
  assert.equal(await dialogTitle(page), 'O aplikaciji');
  await page.getByRole('button', { name: 'Zapis pogrešaka' }).click(); await page.waitForTimeout(300);
  assert.equal(await dialogTitle(page), 'Zapis pogrešaka');
  const text = await page.locator('.errlog13').textContent();
  assert.match(text, /Namjerna pogreška regresije/);
  assert.match(text, /ne sadrži tekst ni poteze/);
});

await flow('oblikovanje teksta bez execCommand: podebljano, kurziv, popis, citat, odlomci, lijepljenje', async ({ page }) => {
  await page.evaluate("if(dialog.open)close();useDoc(newDoc(false),'text')"); await page.waitForTimeout(300);
  const html = () => page.evaluate("document.querySelector('#editor').innerHTML");
  const body = () => page.evaluate('doc.body');
  const pressed = (cmd) => page.evaluate((c) => document.querySelector(`#format [data-cmd=${c}]`).getAttribute('aria-pressed'), cmd);
  const btn = (cmd) => page.locator(`#format [data-cmd=${cmd}]`).click();
  const reset = async () => { await page.evaluate("editor.innerHTML='<p><br></p>';focusSaved()"); };
  await page.locator('#editor').click();
  // odlomci: Enter daje p, ne div
  await page.keyboard.type('Prvi'); await page.keyboard.press('Enter'); await page.keyboard.type('Drugi');
  assert.match(await body(), /^<p>Prvi<\/p><p>Drugi<\/p>$/);
  // podebljano na cijelom odabiru i povratak
  await page.keyboard.press('ControlOrMeta+A'); await btn('bold');
  assert.match(await body(), /<p><b>Prvi<\/b><\/p><p><b>Drugi<\/b><\/p>/);
  assert.equal(await pressed('bold'), 'true');
  await btn('bold');
  assert.equal(await body(), '<p>Prvi</p><p>Drugi</p>');
  assert.equal(await pressed('bold'), 'false');
  // djelomičan odabir
  await reset(); await page.keyboard.type('abcdef');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
  await btn('bold'); await btn('italic');
  assert.equal(await body(), '<p>abc<b><i>def</i></b></p>');
  await btn('bold');
  assert.equal(await body(), '<p>abc<i>def</i></p>');
  // podcrtano, pa zajedno s prethodnim tekstom (miješano stanje ne daje pritisnuto)
  await page.keyboard.press('ControlOrMeta+A'); await btn('underline');
  assert.equal(await body(), '<p><u>abc</u><i><u>def</u></i></p>');
  assert.equal(await pressed('underline'), 'true');
  await btn('underline');
  assert.equal(await body(), '<p>abc<i>def</i></p>');
  assert.equal(await pressed('italic'), 'false'); // mješoviti odabir
  await btn('italic');
  assert.equal(await body(), '<p><i>abcdef</i></p>');
  await btn('italic');
  assert.equal(await body(), '<p>abcdef</p>');
  // podebljano na točki umetanja: ostaje do pomaka, bez nevidljivih znakova u zapisu
  await reset(); await page.keyboard.type('ab'); await btn('bold'); await page.keyboard.type('cd');
  assert.equal(await body(), '<p>ab<b>cd</b></p>');
  await btn('bold'); await page.keyboard.type('ef');
  assert.equal(await body(), '<p>ab<b>cd</b>ef</p>');
  // popis i citat
  await reset(); await page.keyboard.type('stavka'); await btn('insertUnorderedList');
  assert.equal(await body(), '<ul><li>stavka</li></ul>');
  assert.equal(await pressed('insertUnorderedList'), 'true');
  await page.keyboard.press('Enter'); await page.keyboard.type('druga');
  assert.equal(await body(), '<ul><li>stavka</li><li>druga</li></ul>');
  await btn('insertUnorderedList');
  assert.equal(await body(), '<ul><li>stavka</li></ul><p>druga</p>');
  await reset(); await page.keyboard.type('misao'); await page.locator('#quote').click();
  assert.equal(await body(), '<blockquote>misao</blockquote>');
  assert.equal(await page.locator('#quote').getAttribute('aria-pressed'), 'true');
  await page.locator('#quote').click();
  assert.equal(await body(), '<p>misao</p>');
  await page.evaluate("focusSaved();Rich.format(editor,'formatBlock','h1');recordText('format')");
  assert.equal(await body(), '<h1>misao</h1>');
  assert.equal(await page.evaluate("document.querySelector('#blockStyle').firstElementChild.textContent"), 'Naslov');
  // lijepljenje običnog teksta: novi redovi postaju odlomci, oznake se ne lijepe
  await reset();
  await page.evaluate(() => {
    const dt = new DataTransfer(); dt.setData('text/plain', 'jedan\ndva'); dt.setData('text/html', '<script>x</script><b>ne</b>');
    document.querySelector('#editor').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  assert.equal(await body(), '<p>jedan</p><p>dva</p>');
  // umetanje oznake skice usred teksta
  await reset(); await page.keyboard.type('ab');
  await page.evaluate("Rich.insertHTML(editor,Draft.figure(1)+'<br>')");
  assert.match(await html(), /ab<span data-fig="1" contenteditable="false">/);
});

await flow('P-003: HTML u svim tekstualnim poljima zapisa se ne izvršava, nepoznat studio pada na zadanu ikonu', async ({ page }) => {
  const r = await page.evaluate(async () => {
    window.__x = 0;
    const evil = '<img src=x onerror="window.__x=1"><svg onload="window.__x=1"><script>window.__x=1</script>';
    const d = newDoc(false);
    Object.assign(d, { name: evil, folder11: evil, course11: evil, studio: evil, project: { mode: evil, title: evil, brief: evil, type: evil, area: evil, course: evil } });
    let rejected = false;
    try { Papers.validate(d); } catch (e) { rejected = true; }
    docs.set(d.id, d); // izravno, mimo provjere uvoza: crta se i zapis kojeg validacija ne bi propustila
    for (const view of ['all', 'folder', 'pin']) { try { home11(view, view === 'folder' ? evil : undefined); } catch (e) { /* prikaz smije odbiti, ne smije izvršiti */ }
      await new Promise((ok) => setTimeout(ok, 150)); }
    let iconThrows = false;
    try { icon('"><img src=x onerror=window.__x=1>'); } catch (e) { iconThrows = true; }
    return { rejected, iconThrows, flag: window.__x, fallback: hico11(evil).outerHTML === hico11('book').outerHTML };
  });
  assert.equal(r.rejected, true, 'validate mora odbiti zapis s HTML-om u polju studija');
  assert.equal(r.iconThrows, true);
  assert.equal(r.fallback, true, 'nepoznat studio mora pasti na ikonu knjige');
  assert.equal(r.flag, 0, 'ugrađeni HTML se izvršio');
});

await flow('K1: lanac omota (pristup13, ux13, bilj13) preko modal() i download()', async ({ page }) => {
  // pristup13: modal() prebacuje fokus na naslov; ux13: dijalog iz dijaloga dobiva #back13 koji vraća prethodni korak
  await page.evaluate(() => connectMenu());
  await page.waitForTimeout(300);
  const prvi = await page.locator('#modalName').textContent();
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'modalName', 'pristup13: fokus ide na naslov dijaloga');
  await page.evaluate(() => deviceMenu());
  await page.waitForTimeout(300);
  assert.notEqual(await page.locator('#modalName').textContent(), prvi);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'modalName', 'pristup13: fokus i pri zamjeni sadržaja');
  assert.ok(await page.locator('#back13').isVisible(), 'ux13: gumb Natrag u drugom koraku');
  await page.locator('#back13').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#modalName').textContent(), prvi, 'ux13: Natrag vraća prvi korak');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // bilj13: izvoz .dkopija briše podsjetnik na kopiju (download je omotan u bilj13 i u ux13)
  await page.evaluate(() => { const d = newDoc(false); useDoc(d); d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[0, 0, 0, 1], [9, 9, 80, 1]] }); plan(); storeDoc(d); });
  await page.waitForTimeout(1000);
  await page.evaluate(() => localStorage.setItem(session + '.start13', String(Date.now() - 8 * 864e5)));
  await page.reload();
  await page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading', null, { timeout: 15000 });
  await page.evaluate(() => { if (dialog.open) close(); });
  await page.waitForTimeout(2200);
  assert.ok(await page.locator('#podsjetnik13').isVisible(), 'bilj13: podsjetnik nakon 7 dana bez kopije');
  await page.evaluate(() => download(new Blob(['{}']), 'Ductura-test.dkopija'));
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#podsjetnik13').count(), 0, 'bilj13: izvoz .dkopija briše podsjetnik');
});

// P-058: u tehničkom crtanju kraj nove crte hvata kraj postojeće; Alt i gumb u traci isključuju hvatanje.
await flow('tehničko crtanje: hvatanje na kraj postojeće crte', async ({ page }) => {
  await page.evaluate("chooseStudy('tech')");
  await page.waitForFunction(() => typeof Hvatanje !== 'undefined' && doc.studio === 'tech' && !dialog.open, null, { timeout: 15000 });
  await page.evaluate("setInstrument('line');magnetic=false;angles=false;syncProfile()");
  const screen = (x, y) => page.evaluate(([x, y]) => { const r = surface.getBoundingClientRect(), k = viewScale(); return [r.left + originX() + x * k, r.top + originY() + y * k]; }, [x, y]);
  const draw = async (a, b) => {
    const [x0, y0] = await screen(...a), [x1, y1] = b;
    await page.mouse.move(x0, y0); await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 3 }); await page.mouse.move(x1, y1, { steps: 3 }); await page.mouse.up();
    await page.waitForTimeout(80);
  };
  const last = () => page.evaluate(() => { const s = doc.strokes.at(-1); return { n: doc.strokes.length, a: s.p[0].slice(0, 2), b: s.p.at(-1).slice(0, 2), keys: Object.keys(s).sort().join() }; });
  await draw([-80.3, -50.7], await screen(93.3, -71.7));
  const first = await last();
  assert.deepEqual(first.b, [93.3, -71.7], 'prva crta zadržava točne koordinate bez hvatanja');
  const near = async () => { const [x, y] = await screen(93.3, -71.7); return [x + 4, y + 3]; };
  await draw([-60.1, 40.9], await near());
  const snapped = await last();
  assert.equal(snapped.n, 2);
  assert.deepEqual(snapped.b, first.b, 'kraj druge crte pada točno na kraj prve');
  assert.equal(snapped.keys, first.keys, 'format zapisa se ne mijenja');
  await page.keyboard.down('Alt');
  await draw([-40.1, 80.9], await near());
  await page.keyboard.up('Alt');
  const free = await last();
  assert.notDeepEqual(free.b, first.b, 'uz Alt nema hvatanja');
  await page.evaluate('snapPoints=false');
  await draw([-20.1, 90.9], await near());
  assert.notDeepEqual((await last()).b, first.b, 'isključeno gumbom nema hvatanja');
  assert.ok(await page.evaluate("[...document.querySelectorAll('#special [aria-label^=\"Hvatanje za krajeve\"]')].length===1"), 'gumb u traci alata');
});

await browser.close();
if (failed) { console.error(`${failed} tok(ova) nije prošlo`); process.exit(1); }
console.log('regresija: svi tokovi prošli');
