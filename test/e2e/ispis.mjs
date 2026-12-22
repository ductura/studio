#!/usr/bin/env node
// Ispis bilješke s crtežima svih studija i opis slike za čitač zaslona.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/ispis.mjs
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { file, launch, out, PREGLEDNIK, waitStorage } from './podaci-pomocno.mjs';

mkdirSync(out, { recursive: true });
const browser = await launch(), errors = [];
let failed = 0;
async function open() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file + '?prikaz=plan'); await waitStorage(page); await page.evaluate(() => { if (dialog.open) close(); });
  return page;
}
async function check(name, fn) {
  errors.length = 0; const page = await open();
  try { await fn(page); assert.deepEqual(errors, []); console.log('prošlo ', name); } catch (e) { failed++; console.log('PALO   ', name, '\n', e.stack); }
  await page.context().close();
}
const images = (pdf) => pdf.toString('latin1').split('/Subtype /Image').length - 1;

await check('ispis: crtež svakog studija, slika iz AI alata i skica', async (page) => {
  const keys = await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const keys = Studiji.ids().filter((id) => Pro10.get(id)), d = newDoc(false); d.name = 'Predaja'; let n = 0;
    for (const id of keys) {
      const s = Pro10.get(id).initial();
      if (id === 'stats') s.vars.push({ ...structuredClone(s.vars[4]), name: 'Tajni stupac' });
      d.strokes.push(Pro10.record(id, s, 'Korak', ++n));
    }
    const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, 600, 360);
    d.strokes.push(Media.stamp({ kind: 'image', src: c.toDataURL(), ai: [{ id: 'ai-1', tool: 'Izmišljeni alat', at: 1766400000000, prompt: 'Tajni upit', title: 'Tijek prijave' }] }, Date.now(), ++n));
    d.strokes.push({ sheet: ++n, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[10, 10, 0], [120, 80, 5], [200, 30, 9]] });
    d.body = '<p>Uvod.</p>' + Draft.figure(2) + '<p>Kraj.</p>';
    useDoc(d, 'both'); window.print = () => { dispatchEvent(new Event('beforeprint')); window.shown = document.getElementById('print13').cloneNode(true); window.ready = [...document.querySelectorAll('#print13 img')].every((i) => i.complete && i.naturalWidth); };
    return keys;
  });
  assert.deepEqual(keys, await page.evaluate(() => Studiji.ids()), 'svaki studij iz registra ima modul i crtež');
  assert.equal(keys.length, 17);
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.shown);
  const r = await page.evaluate(() => {
    const px = (img) => { const c = document.createElement('canvas'); c.width = 60; c.height = 36; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 60, 36); const d = g.getImageData(0, 0, 60, 36).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; };
    const list = [...document.querySelectorAll('#print13 img')];
    return { ready: window.ready, html: shown.innerHTML.replace(/src="[^"]*"/g, ''), first: document.querySelector('#print13 .printText13 figcaption')?.textContent, pics: list.map((i) => [i.alt, i.naturalWidth, px(i)]), caps: [...document.querySelectorAll('#print13 figcaption')].map((x) => x.textContent) };
  });
  assert.equal(r.pics.length, keys.length + 2, 'svaki list ima sliku'); assert.equal(r.ready, true, 'slike su dekodirane prije ispisa');
  for (const [alt, w, colours] of r.pics.slice(0, -1)) assert.ok(w >= 1800 && colours > (/Tijek prijave/.test(alt) ? 1 : 8), alt + ' ' + w + ' ' + colours);
  assert.equal(r.caps.length, keys.length + 1); assert.match(r.first, /^Skica 2 · /, 'crtež ostaje na svom mjestu u tekstu');
  assert.match(r.caps.at(-1), /Tijek prijave · navedeno: iz AI alata · Izmišljeni alat/); assert.equal(r.caps.filter((t) => /AI alata/.test(t)).length, 1);
  assert.doesNotMatch(r.html, /Tajni upit|Tajni stupac/, 'u ispis ide samo ono što slika pokazuje');
  // Ispis iz preglednika (beforeprint) i veličina na papiru, uspravno i vodoravno. PDF bez dijaloga daje samo Chromium.
  if (PREGLEDNIK === 'chromium') for (const landscape of [false, true]) {
    const pdf = await page.pdf({ format: 'A4', landscape, preferCSSPageSize: false }); writeFileSync(join(out, `ispis_${landscape ? 'vodoravno' : 'uspravno'}.pdf`), pdf);
    assert.ok(images(pdf) >= keys.length + 2, 'slika u PDF-u: ' + images(pdf));
  }
});

await check('ispis: studio koji još nije učitan', async (page) => {
  await page.evaluate(async () => {
    window.print = () => { dispatchEvent(new Event('beforeprint')); window.printedN = document.querySelectorAll('#print13 figure img').length; };
    await Ucitavanje.studio('beams'); const d = newDoc(false); d.strokes.push(Pro10.record('beams', Pro10.get('beams').initial(), 'Korak', 1)); useDoc(d, 'both');
    // Prije učitavanja: preglednik ne čeka, pa ispis to kaže umjesto da crtež prešuti; naredba pričeka studio.
    let go; const real = Ucitavanje.neucitan, load = Ucitavanje.studio, wait = new Promise((r) => { go = r; }); let ready = false;
    Ucitavanje.neucitan = (k) => (k === 'beams' ? !ready : real(k)); Ucitavanje.studio = (k) => (k === 'beams' ? wait.then(() => { ready = true; }) : load(k));
    dispatchEvent(new Event('beforeprint')); window.told = document.getElementById('print13').textContent; setTimeout(go, 300);
  });
  assert.match(await page.evaluate(() => told), /Ispiši naredbom „Ispiši bilješku”/);
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.printedN !== undefined); assert.equal(await page.evaluate(() => window.printedN), 1);
});

await check('ispis: slike unutar crteža pričekane su, a porijeklo ranije slike ostaje', async (page) => {
  await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const pic = (type, colour) => { const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 600, 360); return c.toDataURL(type); };
    const anatomy = Pro10.get('anatomy').initial(); anatomy.layer = 2; anatomy.bg = pic('image/jpeg', '#ff0000');
    const code = Pro10.get('code').initial(); code.out = { f: 'radionica.py', ok: true, p: [['s', pic('image/png', '#00ff00'), '']] };
    const d = newDoc(false); d.name = 'Predaja';
    d.strokes.push(Pro10.record('anatomy', anatomy, 'Korak', 1), Pro10.record('code', code, 'Korak', 2));
    d.strokes.push(Media.stamp({ kind: 'image', src: pic('image/png', '#3a7'), ai: [{ id: 'ai-1', tool: 'Izmišljeni alat', at: 1766400000000, prompt: 'Upit' }] }, Date.now(), 3));
    d.strokes.push(Pro10.record('math', Pro10.get('math').initial(), 'Korak', 3));
    d.strokes.push({ sheet: 4, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[10, 10, 0], [120, 80, 5]] });
    useDoc(d, 'both'); window.print = () => { window.shown = [...document.querySelectorAll('#print13 figure')].map((f) => { const i = f.querySelector('img'); if (!i) return [null, f.textContent]; const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [Array.from(g.getImageData(c.width * 0.25, c.height * 0.6, 1, 1).data.slice(0, 3)), f.textContent]; }); };
  });
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.shown);
  const shown = await page.evaluate(() => window.shown);
  assert.deepEqual(shown.slice(0, 2).map((q) => q[0]), [[254, 0, 0], [0, 255, 0]], 'vlastita podloga i grafikon su na slici');
  assert.match(shown[2][1], /navedeno: iz AI alata · Izmišljeni alat/, 'ranija slika iz AI alata na istom listu');
});

await check('ispis: slika koja se ne da učitati javlja se porukom', async (page) => {
  await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const anatomy = Pro10.get('anatomy').initial(); anatomy.layer = 2; anatomy.bg = 'data:image/jpeg;base64,AAAA';
    const d = newDoc(false); d.strokes.push(Pro10.record('anatomy', anatomy, 'Korak', 1), { sheet: 2, tool: 'pen', c: 0, w: 3, at: Date.now(), input: 'mouse', p: [[10, 10, 0], [120, 80, 5]] });
    useDoc(d, 'both'); window.print = () => { window.shown = document.getElementById('print13').textContent; };
  });
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.shown !== undefined);
  assert.match(await page.evaluate(() => shown), /nije se učitala pa crteža nema u ovom ispisu/);
  assert.doesNotMatch(await page.evaluate(() => shown), /Ispiši (ponovno|naredbom)/, 'iz same naredbe nema savjeta da se ona ponovi');
});

await check('ispis: čeka i provjerava samo crtež koji se vidi, list po list', async (page) => {
  const told = await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const pic = (i) => { const c = document.createElement('canvas'); c.width = 60; c.height = 36; const g = c.getContext('2d'); g.fillStyle = 'rgb(0,200,' + i + ')'; g.fillRect(0, 0, 60, 36); return c.toDataURL('image/png'); };
    const plot = (i) => { const s = Pro10.get('code').initial(); s.out = { f: 'radionica.py', ok: true, p: [['s', pic(i), '']] }; return s; };
    const bad = Pro10.get('anatomy').initial(); bad.layer = 2; bad.bg = 'data:image/jpeg;base64,AAAA';
    const d = newDoc(false); d.name = 'Mnogo';
    // List 1: neispravna slika u ranijem koraku, a zatim 65 pokretanja. Ostalih 65 listova ima svaki svoj grafikon.
    d.strokes.push(Pro10.record('anatomy', bad, 'Korak', 1));
    for (let i = 0; i < 65; i++) d.strokes.push(Pro10.record('code', plot(i), 'Korak', 1));
    for (let n = 2; n <= 66; n++) d.strokes.push(Pro10.record('code', plot(100 + n), 'Korak', n));
    useDoc(d, 'both');
    window.print = () => { const f = [...document.querySelectorAll('#print13 figure')]; window.shown = [f.length, f.filter((q) => q.querySelector('img')).length]; };
    return true;
  });
  assert.ok(told);
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.shown || [...document.querySelectorAll('#dialog button')].some((b) => b.textContent === 'Ispiši'), null, { timeout: 90000 });
  if (!(await page.evaluate(() => !!window.shown))) await page.locator('#dialog').getByRole('button', { name: 'Ispiši', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => shown), [66, 66]);
});

await check('ispis: dok se čeka piše da se slike učitavaju, a nakon duljeg čekanja ispis pokreće gumb', async (page) => {
  await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const s = Pro10.get('anatomy').initial(), d = newDoc(false); d.strokes.push(Pro10.record('anatomy', s, 'Korak', 1)); useDoc(d, 'both');
    let go; const wait = new Promise((r) => { go = r; }), real = Pro10.ready, loaded = Pro10.loaded; let done = false; window.release = () => { done = true; go(); };
    Pro10.ready = (m, v) => wait.then(() => real(m, v)); Pro10.loaded = (m, v) => done && loaded(m, v);
    window.printedN = 0; window.print = () => { window.printedN++; };
  });
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.getByText('Slike se učitavaju').waitFor();
  // Chromium pamti dodir pet sekundi, a svaki evaluate vrijedi kao dodir: otpuštanje zato kreće iz stranice.
  await page.evaluate(() => { setTimeout(release, 5500); }); await page.waitForTimeout(6500);
  const button = page.locator('#dialog').getByRole('button', { name: 'Ispiši', exact: true }); await button.waitFor();
  assert.equal(await page.evaluate(() => printedN), 0, 'bez dodira se ne ispisuje kasno');
  await button.click(); await page.waitForFunction(() => printedN === 1);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#print13 figure img').length), 1);
});

await check('ispis: poruka o učitavanju ostaje do kraja, a izmjena za čekanja ulazi u ispis', async (page) => {
  await page.evaluate(async () => {
    await Ucitavanje.treba('studiji');
    const d = newDoc(false), s = Pro10.get('anatomy').initial(); d.strokes.push(Pro10.record('anatomy', s, 'Korak', 1), Pro10.record('math', Pro10.get('math').initial(), 'Korak', 2)); useDoc(d, 'both');
    let go; const wait = new Promise((r) => { go = r; }), real = Pro10.ready, loaded = Pro10.loaded; let done = false; window.release = () => { done = true; go(); };
    Pro10.ready = (m, v) => (m === 'math' ? wait.then(() => real(m, v)) : real(m, v)); Pro10.loaded = (m, v) => (m !== 'math' || done) && loaded(m, v);
    window.print = () => { window.shown = [...document.querySelectorAll('#print13 figure img')].map((i) => i.src); };
  });
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.getByText('Slike se učitavaju').waitFor();
  await page.waitForTimeout(6500);
  assert.equal(await page.getByText('Slike se učitavaju').isVisible(), true, 'poruka stoji dok se čeka');
  // List 1 je već nacrtan; sada dobiva novi korak (drugi sloj tijela), pa stara slika više ne vrijedi.
  await page.evaluate(() => { const s = Pro10.get('anatomy').initial(); s.layer = 1; doc.strokes.push(Pro10.record('anatomy', s, 'Korak', 1)); Kuke.plan(); window.expected = sketchCanvas(Papers.strokes(doc, 1), 1, 1900).toDataURL(); setTimeout(release, 100); });
  const button = page.locator('#dialog').getByRole('button', { name: 'Ispiši', exact: true });
  await page.waitForFunction(() => window.shown || [...document.querySelectorAll('#dialog button')].some((b) => b.textContent === 'Ispiši'));
  if (await button.isVisible()) await button.click();
  await page.waitForFunction(() => window.shown);
  assert.equal(await page.evaluate(() => shown[0] === expected), true, 'ispisuje se izmijenjeni list');
  await page.waitForFunction(() => document.getElementById('toast').hidden || !document.getElementById('toast').textContent.includes('Slike se učitavaju'), null, { timeout: 4000 });
});

await check('ispis: okvir, boje, marker i tablica s dvadeset stupaca stanu na stranicu', async (page) => {
  await page.evaluate(() => {
    const row = (tag) => '<tr>' + Array.from({ length: 20 }, (_, i) => `<${tag}>Izmjereno ${i + 1}</${tag}>`).join('') + '</tr>', d = newDoc(false); d.name = 'Tekst';
    d.body = '<div data-box="exam"><p>Zapamti <span data-ink="red">crveno</span> i <mark data-mark="yellow">žuto</mark>.</p></div><table><tbody>' + row('th') + row('td') + '</tbody></table>';
    useDoc(d, 'both'); window.print = () => { window.shown = true; };
  });
  await page.evaluate(() => Ux13.openPalette()); await page.locator('#palette13 input').fill('Ispiši'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.shown);
  // Širina ispisa na uspravnom listu A4 s rubom od 18 mm.
  await page.setViewportSize({ width: 658, height: 900 }); await page.emulateMedia({ media: 'print' });
  const r = await page.evaluate(() => { const h = document.getElementById('print13'), t = h.querySelector('table'); return { over: t.getBoundingClientRect().right - h.getBoundingClientRect().right, cells: t.rows[0].cells.length, box: !!h.querySelector('[data-box=exam] [data-ink=red]') && !!h.querySelector('[data-box=exam] [data-mark=yellow]') }; });
  assert.ok(r.over <= 1, 'tablica izlazi s papira za ' + r.over + ' px'); assert.deepEqual([r.cells, r.box], [20, true]);
});

await check('opis slike za čitač zaslona: svaki studio koji ima describe()', async (page) => {
  const list = await page.evaluate(async () => {
    await Ucitavanje.treba('studiji'); const res = [];
    for (const id of Pro10.keys().filter((k) => Pro10.get(k).describe)) {
      const api = Pro10.get(id);
      for (const s of [api.initial(), ...(api.example?.() || [])]) {
        const d = api.describe(s); if (!d) continue; // null: stari zapis opisuje Pristup13
        const c = document.createElement('canvas'); document.body.append(c); Pristup13.opisi(c, id, s);
        const o = document.getElementById(c.getAttribute('aria-describedby')), rows = o.querySelectorAll('tbody tr').length;
        res.push([id, typeof d === 'string' ? d : d.title, o.textContent, typeof d === 'string' ? 0 : d.rows.length, rows]); c.remove(); o.remove();
      }
    }
    return res;
  });
  assert.ok(['stats', 'beams', 'math'].every((id) => list.some((q) => q[0] === id)), JSON.stringify(list.map((q) => q[0])));
  for (const [id, title, text, want, got] of list) { assert.ok(title.length > 10 && text.includes(title), id + ': „' + text + '”'); assert.equal(got, want, id); }
  // I u otvorenom studiju, na platnu koje student vidi.
  for (const id of ['stats', 'beams']) { await page.evaluate((k) => startPro10(k), id); await page.waitForFunction(() => document.querySelector('#dialog canvas[aria-describedby]')); assert.ok((await page.evaluate(() => document.getElementById(document.querySelector('#dialog canvas[aria-describedby]').getAttribute('aria-describedby')).textContent)).length > 20, id); }
});
await browser.close();
console.log(failed ? 'Palo: ' + failed : 'Sve prošlo.'); process.exit(failed ? 1 : 0);
