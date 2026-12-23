#!/usr/bin/env node
// Ono što se ne vidi na slici studija: piše prije izvoza, a uz kvačicu ne izlazi ni jednim putem. Oznaka se traži u bajtovima.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/skriveno-izvoz.mjs [širina]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { file, launch, out, waitStorage } from './podaci-pomocno.mjs';

const TRIM = 'Izostavi ono što se ne vidi na slikama', MARK = 'TajnaOznaka';
mkdirSync(out, { recursive: true });
const browser = await launch();
for (const [width, height] of [[1280, 900], [390, 844], [320, 640]].filter(([w]) => !process.argv[2] || w === Number(process.argv[2]))) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.shared = []; Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files }) => { window.shared.push(...files); } });
  });
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  // Osam listova i platno; svaka oznaka je na mjestu koje slika ne pokazuje. Rez ne smije promijeniti sliku.
  const pictures = await page.evaluate(async (mark) => {
    await Ucitavanje.treba('studiji', 'veza', 'izvoz', 'pregled');
    const make = {
      graphic: (s) => { s.pages.push(structuredClone(s.pages[0])); s.pages.at(-1).items.find((v) => v.type === 4).text = mark; },
      anatomy: (s) => { s.hide = true; s.points[0].name = mark; }, art: (s) => { s.layers[1].visible = false; s.layers[1].name = mark; },
      cinema: (s) => { s.shots[2].name = mark; }, fashion: (s) => { s.pieces.push({ ...s.pieces[0], name: 'D' }, { ...s.pieces[0], name: 'E' }); s.pieces[0].name = mark; s.i = 3; }, code: (s) => { s.files[1].body = mark; s.out = { f: s.files[0].name, ok: true, p: [['o', 'ispis']] }; }, math: (s) => { s.racun.mat.A[0][0] = mark; }, arch: (s) => { s.levels.push(structuredClone(s.levels[0])); s.single = true; },
    };
    const d = newDoc(false), same = {}; d.name = 'Mapa'; let n = 0;
    for (const [id, change] of Object.entries(make)) {
      const s = Pro10.get(id).initial(); change(s); d.strokes.push(Pro10.record(id, s, 'Korak', ++n));
      const c = structuredClone(s); for (const q of Studiji.hidden(id, s)) q.cut?.(c);
      same[id] = canvas10(id, s).toDataURL() === canvas10(id, c).toDataURL();
      if (id === 'graphic') window.board = s;
    }
    useDoc(d, 'ink'); storeDoc(d); await addProBoard10(d, canvas10('graphic', window.board), 'graphic', window.board); close();
    // Isti crtež nosi i podrijetlo iz AI alata: izostavljanje skrivenog ne smije ga ukloniti.
    const ai = (id) => ({ id, tool: 'Izmišljeni alat', at: 1766400000000, prompt: 'Nacrtaj plakat' });
    d.strokes[0].media.ai = [ai('ai-list')]; d.board.findLast((e) => e.item?.pro).item.ai = ai('ai-platno'); storeDoc(d); window.work = d; return same;
  }, MARK);
  assert.deepEqual(pictures, { graphic: true, anatomy: true, art: true, cinema: true, fashion: true, code: false, math: true, arch: true }, 'kod mijenja samo broj datoteka');
  const box = page.locator('#dialog'), button = (name) => box.getByRole('button', { name, exact: true }).first(), trim = box.getByLabel(TRIM);
  const saves = async (name) => { const [d] = await Promise.all([page.waitForEvent('download'), button(name).click()]); return readFileSync(await d.path()); };
  const fits = async () => assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth <= d.clientWidth + 1; }), 'izlazi iz zaslona');
  const check = (name, bytes, may) => { assert.equal(bytes.includes(MARK), may, name + ' ' + width); console.log(width, name, bytes.length, may ? 'oznaka je unutra' : 'bez oznake'); };

  await page.evaluate(() => izvoz12(work)); await page.waitForSelector('.izList12 input');
  assert.equal(await trim.isVisible(), false, 'izbor se nudi tek uz odabran blok');
  for (const c of await page.locator('.izList12 input').all()) await c.check();
  let text = await box.innerText();
  for (const t of [/Još \d stranic\S+ koj\S+ se ne vid\S+ na slici/, /Nazivi skrivenih oznaka/, /1 skriveni sloj/, /Nazivi slojeva/, /Još 2 kadra/, /Još 2 modela/, /Još 1 datoteka koja nije otvorena/, /Matrice i sustavi/, /Još 1 etaža/, /Studio s platna · Grafički dizajn/]) assert.match(text, t);
  assert.doesNotMatch(text, /Cijeli ispis/, 'blok koda nosi samo datoteke, pa ispis ne spominje');
  assert.doesNotMatch(text, /Grafički dizajn[^\n]*3D/); assert.equal(await trim.isChecked(), false); await fits();
  await page.screenshot({ path: join(out, 'skriveno_paket_' + width + '.png') });
  check('paket', await saves('Spremi paket'), true);
  await trim.check(); assert.doesNotMatch(await box.innerText(), /TajnaOznaka/);
  const cut = await saves('Spremi paket'); check('paket uz izbor', cut, false);
  const read = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return [r.ok, r.blocks.filter((q) => q.data.source?.mode).map((q) => [q.kind, q.data.source.mode, Pro10.valid(q.data.source.mode, q.data.source.state)]), r.blocks.find((q) => q.kind === 'code').data.files.length, r.blocks.filter((q) => q.data.source?.mode === 'graphic').map((q) => [q.data.ai?.[0].tool, q.data.ai?.[0].prompt, /navedeno: iz AI alata/.test(q.title), q.data.source.state.pages.length])]; }, [...cut]);
  assert.deepEqual(read[3], [1, 2].map(() => ['Izmišljeni alat', 'Nacrtaj plakat', true, 1]), 'skriveno je izostavljeno, a podrijetlo iz AI alata ostaje');
  assert.equal(read[0], true); assert.equal(read[2], 1); assert.equal(read[1].length, 8); assert.ok(read[1].every((q) => q[2] && (q[0] === 'model') === (q[1] === 'arch')), JSON.stringify(read[1]));

  for (const on of [false, true]) {
    await page.evaluate(() => { window.shared.length = 0; useDoc(work); return deviceMenu(); }); await button('Podijeli nešifrirani JSON').click();
    assert.match(await box.innerText(), /List 1 · Grafički dizajn: Još/); assert.match(await box.innerText(), /Programiranje: [^\n]*Cijeli ispis pokretanja/); if (on) await trim.check(); await fits();
    if (on) assert.match(await box.innerText(), /List 1 · Grafički dizajn: Izostavljeno: Još/); else await page.screenshot({ path: join(out, 'skriveno_json_' + width + '.png') });
    await box.getByRole('checkbox').first().check(); await button('Izvezi nešifriranu kopiju').click(); await page.waitForFunction(() => window.shared.length === 1);
    check('dijeljeni JSON' + (on ? ' uz izbor' : ''), Buffer.from(await page.evaluate(() => window.shared[0].text())), !on);
  }
  await page.evaluate(() => plainCopy8(work)); assert.equal(await trim.count(), 0, 'vlastita kopija ostaje cijela');
  for (const on of [false, true]) {
    const tab = async () => { await page.evaluate(() => share11(work)); await box.locator('.shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForSelector('#dialog .shReview11'); };
    await page.evaluate(() => localStorage.removeItem('req7.' + work.id)); await tab();
    if (on) { await trim.click(); await page.waitForFunction(() => /Izostavljeno:/.test(document.getElementById('dialog').innerText)); }
    const ask = JSON.parse(await saves('Izvezi zahtjev')); await tab(); assert.equal(await trim.isChecked(), on, 'otvoreni zahtjev čuva izbor');
    await fits(); if (on) await page.screenshot({ path: join(out, 'skriveno_puna_' + width + '.png') });
    await box.locator('.shFlow11 input[type=file]').setInputFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) });
    await box.getByLabel(/^Pristajem izvesti/).check(); check('puna reprodukcija' + (on ? ' uz izbor' : ''), await saves('Izvezi punu povijest'), !on);
  }
  for (const on of [false, true]) {
    await page.evaluate(() => { useDoc(work); return consent7(work); }); if (on) await trim.check();
    await page.waitForFunction(() => { const b = [...document.querySelectorAll('#dialog button')].find((q) => q.textContent === 'Izvezi zahtjev'); return b && !b.disabled; });
    const ask = JSON.parse(await saves('Izvezi zahtjev')); const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Uvezi prihvat primatelja').click()]);
    await chooser.setFiles({ name: 'Prihvat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...ask, format: 'ductura-accept-1' })) });
    await box.getByLabel(/^Pristajem izvesti/).check(); check('pristup nastavnika' + (on ? ' uz izbor' : ''), await saves('Izvezi punu povijest'), !on);
  }
  assert.ok(await page.evaluate((m) => JSON.stringify(payload(work)).includes(m), MARK), 'rad na uređaju ostaje cijel'); assert.deepEqual(errors, []);
  await ctx.close();
}
// Slike unutar crteža (vlastita podloga, grafikon) učitavaju se kasnije: kopija uz izbor mora ih pričekati, a slika koja se ne da učitati javlja se porukom.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  const seen = await page.evaluate(async (mark) => {
    await Ucitavanje.treba('studiji', 'veza', 'izvoz', 'pregled');
    const pic = (type, colour) => { const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 600, 360); return c.toDataURL(type); };
    const anatomy = Pro10.get('anatomy').initial(); anatomy.layer = 2; anatomy.bg = pic('image/jpeg', '#ff0000'); anatomy.hide = true; anatomy.points = [{ name: mark, x: 20, y: 20 }]; anatomy.i = 0;
    const code = Pro10.get('code').initial(); code.files[1].body = mark; code.out = { f: 'radionica.py', ok: true, p: [['s', pic('image/png', '#00ff00'), '']] };
    const d = newDoc(false), blank = document.createElement('canvas'); blank.width = 600; blank.height = 360; useDoc(d, 'ink');
    for (const [id, s] of [['anatomy', anatomy], ['code', code]]) { await addProBoard10(d, blank, id, s); close(); }
    const copy = await sharedNote(d, false, true), out = [];
    for (const e of copy.board.filter((q) => q.item?.pro)) {
      const img = new Image(); img.src = e.item.src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      out.push([e.item.pro.mode, Array.from(g.getImageData(img.width * 0.25, img.height * 0.6, 1, 1).data.slice(0, 3))]);
    }
    return out;
  }, MARK);
  assert.deepEqual(seen, [['anatomy', [254, 0, 0]], ['code', [0, 255, 0]]], 'slika u crtežu je učitana prije izvoza');
  await page.evaluate(async (mark) => {
    const s = Pro10.get('anatomy').initial(); s.layer = 2; s.bg = 'data:image/jpeg;base64,AAAA'; s.hide = true; s.points[0].name = mark;
    const d = newDoc(false), blank = document.createElement('canvas'); blank.width = 600; blank.height = 360; useDoc(d, 'ink'); await addProBoard10(d, blank, 'anatomy', s); close(); await consent7(d);
  }, MARK);
  await page.locator('#dialog').getByLabel(TRIM).check();
  await page.locator('#dialog [role=alert]', { hasText: 'Zahtjev nije pripremljen' }).waitFor();
  assert.equal(await page.locator('#dialog').getByRole('button', { name: 'Izvezi zahtjev' }).isDisabled(), true); assert.deepEqual(errors, []);
  console.log('slike u crtežu: pričekane, a neispravna javljena');
  // Isti kvar javlja se i u paketu i u punoj kopiji: kaže se koji je blok, a izbor ostaje dohvatljiv.
  await page.evaluate(async () => {
    const s = Pro10.get('anatomy').initial(); s.layer = 2; s.bg = 'data:image/jpeg;base64,AAAA'; s.hide = true;
    const d = newDoc(false); d.strokes.push(Pro10.record('anatomy', s, 'Korak', 1)); useDoc(d, 'ink'); storeDoc(d); window.bad = d; izvoz12(d);
  });
  await page.waitForSelector('.izList12 input'); await page.locator('.izList12 input').first().check();
  await page.locator('#dialog').getByRole('button', { name: 'Spremi paket' }).click();
  await page.locator('#dialog [role=status]', { hasText: /blok „Studio · list 1.*” ne da se pripremiti/ }).waitFor();
  await page.evaluate(async () => { const blank = document.createElement('canvas'); blank.width = 600; blank.height = 360; await addProBoard10(bad, blank, 'anatomy', bad.strokes[0].media.state); close(); storeDoc(bad); });
  await page.evaluate(() => share11(bad)); await page.locator('#dialog .shChoice11', { hasText: 'Potpuna reprodukcija' }).click(); await page.waitForSelector('#dialog .shReview11');
  await page.locator('#dialog').getByLabel(TRIM).click();
  await page.locator('#dialog', { hasText: 'jedan se crtež ne da pripremiti' }).waitFor(); assert.doesNotMatch(await page.locator('#dialog').innerText(), /SHA-256/);
  await page.locator('#dialog').getByRole('button', { name: 'Nastavi bez izostavljanja' }).click(); await page.waitForSelector('#dialog .shReview11');
  // Rad bez ijednog prepoznatog skrivenog dijela i dalje ne tvrdi da je popis potpun.
  await page.evaluate(async () => { const d = newDoc(false); d.strokes.push(Pro10.record('circuit', Pro10.get('circuit').initial(), 'Korak', 1)); useDoc(d, 'ink'); storeDoc(d); window.plain = d; await consent7(d); });
  await page.locator('#dialog', { hasText: 'Popis ne mora biti potpun' }).waitFor();
  assert.doesNotMatch(await page.locator('#dialog').innerText(), /Uz slike ide i ono što se na njima ne vidi/);
  console.log('neispravna slika: imenovan blok, izbor dohvatljiv; napomena i bez nalaza');
  await ctx.close();
}
// Tablica na istom listu ne smije sakriti obavijest o tuđem sadržaju u ranijim koracima, ni kad njezine stavke odu s kvačicom za podatke.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  await page.evaluate(async (mark) => {
    await Ucitavanje.treba('studiji', 'veza', 'izvoz', 'pregled'); await Ucitavanje.studio('anatomy'); await Ucitavanje.studio('calc');
    const a = Pro10.get('anatomy').initial(); a.hide = true; a.points[0].name = mark;
    const t = Pro10.get('calc').initial(); t.sheets[t.active].cells.A1 = '=1+1';
    const d = newDoc(false); d.strokes.push(Pro10.record('anatomy', a, 'Korak', 1), Pro10.record('calc', t, 'Korak', 1)); useDoc(d, 'ink'); storeDoc(d); await consent7(d);
  }, MARK);
  const box = page.locator('#dialog'), data = box.getByLabel(/^Uključi podatke/), earlier = /Raniji koraci: [^\n]*Nazivi skrivenih oznaka: „TajnaOznaka/;
  await box.getByText('Popis ne mora biti potpun').waitFor();
  assert.equal(await data.isChecked(), false); assert.match(await box.innerText(), earlier, 'bez podataka'); assert.doesNotMatch(await box.innerText(), /Tablica: /);
  await data.check(); assert.match(await box.innerText(), earlier, 'uz podatke'); assert.match(await box.innerText(), /List 1 · Tablica: [^\n]*Formule iza prikazanih vrijednosti/);
  await box.getByLabel(TRIM).check();
  assert.doesNotMatch(await box.innerText(), /TajnaOznaka/); assert.match(await box.innerText(), /Raniji koraci: Medicina: Izostavljeno: [^\n]*Nazivi skrivenih oznaka/);
  assert.match(await box.innerText(), /List 1 · Tablica: [^\n]*\(ide i dalje; izostavlja se samo bez podataka\)/); assert.deepEqual(errors, []);
  console.log('Tablica ne skriva raniji sadržaj drugog studija');
  // Napomena o podacima pripada samo Tablici: uz raniju Statistiku u istom retku ne smije stajati.
  await page.evaluate(async () => {
    await Ucitavanje.studio('stats'); const a = Pro10.get('anatomy').initial(); a.hide = true; const t = Pro10.get('calc').initial(); t.sheets[t.active].cells.A1 = '=1+1'; t.sheets.push({ name: 'Drugi', cells: { A1: 5 } });
    const d = newDoc(false); d.strokes.push(Pro10.record('calc', t, 'Korak', 1), Pro10.record('stats', Pro10.get('stats').initial(), 'Korak', 1), Pro10.record('calc', Pro10.get('calc').initial(), 'Korak', 1), Pro10.record('anatomy', a, 'Korak', 2)); useDoc(d, 'ink'); storeDoc(d); await consent7(d);
  });
  await box.getByText('Popis ne mora biti potpun').waitFor(); await data.check(); await box.getByLabel(TRIM).check();
  const row = (await box.innerText()).split('\n').find((l) => l.startsWith('Raniji koraci: ')), parts = row.slice(15).split(/(?<=\.) (?=Statistika: |Tablica: )/);
  assert.match(parts.find((t) => t.startsWith('Tablica: ')) || '', /\(ide i dalje; izostavlja se samo bez podataka\)\.$/, row);
  assert.ok(parts.some((t) => t.startsWith('Statistika: ')), row); assert.doesNotMatch(parts.find((t) => t.startsWith('Statistika: ')), /bez podataka\)/, row); assert.deepEqual(errors, []);
  console.log('napomena o podacima samo uz Tablicu');
  await ctx.close();
}
// Isti studio u zadnjem crtežu i u ranijem koraku: stavke se razlikuju i po tekstu i po tome mogu li se izostaviti.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + '?prikaz=plan'); await waitStorage(page);
  const box = page.locator('#dialog'), FLOORS = /Još \d etaž\S+ s namještajem/;
  const show = (earlier, latest) => page.evaluate(async ([before, now]) => {
    if (dialog.open) close(); await Ucitavanje.treba('studiji', 'veza'); await Ucitavanje.studio('arch'); await Ucitavanje.studio('anatomy');
    const arch = (how) => { const s = Pro10.get('arch').initial(); if (how !== 'initial') { s.levels.push(structuredClone(s.levels[0])); s[how] = true; } return s; };
    const a = Pro10.get('anatomy').initial(); a.hide = true; // drugi list: kvačica za izostavljanje uvijek postoji
    const d = newDoc(false); d.strokes.push(Pro10.record('arch', arch(before), 'Korak', 1), Pro10.record('arch', arch(now), 'Korak', 1), Pro10.record('anatomy', a, 'Korak', 2)); useDoc(d, 'ink'); storeDoc(d); await consent7(d);
  }, [earlier, latest]);
  const lines = async () => { await box.getByText('Popis ne mora biti potpun').waitFor(); const all = (await box.innerText()).split('\n'); return [all.find((l) => l.startsWith('List 1 · Arhitektura')) || '', all.find((l) => l.startsWith('Raniji koraci: ')) || '']; };
  for (const [name, earlier, latest, now] of [['isti tekst: sad se može izostaviti, ranije ne', 'inside', 'single', FLOORS], ['zadana stavka sad, druga ranije', 'inside', 'initial', /Cijeli 3D model/]]) {
    await show(earlier, latest);
    for (const trim of [false, true]) {
      if (trim) await box.getByLabel(TRIM).check();
      const [line, old] = await lines();
      assert.match(line, now, name); assert.match(old, /Arhitektura: /, name + (trim ? ', uz izbor' : '')); assert.match(old, FLOORS, name); assert.doesNotMatch(old, /Cijeli 3D model/, name);
      if (trim) assert.doesNotMatch(old, /Izostavljeno/, name + ': ta stavka ide i dalje');
    }
  }
  assert.deepEqual(errors, []); console.log('isti studio sad i ranije: obje stavke imenovane');
  await ctx.close();
}
await browser.close();
console.log('skriveno-izvoz: svi putovi provjereni');
