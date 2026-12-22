#!/usr/bin/env node
// Kemija u pravom pregledniku: crtanje dodirom i mišem, prsten i spojeni prsten, naboj, upozorenje na valenciju, uređivanje,
// izvoz i uvoz, jednadžba, polureakcije, otopine, titracija, poništavanje, ponovno otvaranje, tipkovnica i zapis u bilježnici.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kemija.mjs [širina]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const sizes = [[320, 640], [390, 844], [667, 280], [844, 390], [1280, 800]].filter(([w]) => !process.argv[2] || String(w) === process.argv[2]);
let failed = 0;
for (const [width, height] of sizes) {
  const touch = width < 1000, name = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    const url = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
    await page.goto(url);
    await page.waitForFunction(() => typeof startPro10 === 'function');
    await page.waitForTimeout(800);
    await page.evaluate(() => startPro10('chem'));
    await page.waitForSelector('.kemModes');
    const area = page.locator('#contents');
    const button = (t) => area.getByRole('button', { name: t, exact: true }).first();
    const press = async (t) => { const b = button(t); if (touch) await b.tap(); else await b.click(); await page.waitForTimeout(40); };
    const field = (t) => area.getByLabel(t, { exact: true }).first();
    const canvas = page.locator('.proView10 canvas').first();
    const model = () => page.evaluate(() => { const m = doc.strokes.filter((s) => s.media?.kind === 'pro10').at(-1).media.state; return { atoms: m.mol.atoms, bonds: m.mol.bonds, show: m.show, view: m.view }; });
    // Točka na kanvasu 600 × 360 u točku zaslona; dodir mora pogoditi kanvas, a ne nešto iznad njega.
    const spot = async (x, y) => {
      await page.evaluate(() => { document.querySelector('#dialog').scrollTop = 0; document.querySelector('#contents').scrollTop = 0; });
      const b = await canvas.boundingBox(), p = [b.x + x * b.width / 600, b.y + y * b.height / 360];
      assert.equal(await page.evaluate(([a, c]) => document.elementFromPoint(a, c)?.tagName, p), 'CANVAS', 'kanvas je prekriven');
      return p;
    };
    const tap = async (x, y) => { const p = await spot(x, y); if (touch) await page.touchscreen.tap(...p); else await page.mouse.click(...p); await page.waitForTimeout(50); };
    const drag = async (from, to) => {
      const a = await spot(...from), b = await spot(...to);
      if (touch) {
        const cdp = await ctx.newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
        await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await send('touchEnd');
      } else { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up(); }
      await page.waitForTimeout(60);
    };
    const atomAt = async (i) => { const m = await model(); return page.evaluate(([v, a]) => KemPlatno.toCanvas(v, a.x, a.y), [m.view, m.atoms[i]]); };
    const formula = () => page.evaluate(() => KemFormula.plain(KemStruktura.formula(doc.strokes.filter((s) => s.media?.kind === 'pro10').at(-1).media.state.mol)));
    const download = async (t) => { const [d] = await Promise.all([page.waitForEvent('download'), press(t)]); return [await d.path(), d.suggestedFilename()]; };

    // 1. Prazna ploča: benzen dodirom, pa spojeni prsten na vezi (naftalen C10H8).
    await press('Očisti ploču');
    assert.equal((await model()).atoms.length, 0);
    await press('Prsten'); await press('Benzen'); await tap(300, 160);
    assert.equal(await formula(), 'C₆H₆');
    const mid = async (k) => { const m = await model(), b = m.bonds[k], p = await atomAt(b.a), q = await atomAt(b.b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
    await tap(...await mid(1));
    assert.equal(await formula(), 'C₁₀H₈');
    await page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first().click();
    assert.equal(await formula(), 'C₆H₆');

    // 2. Skupina na atom: benzojeva kiselina C7H6O2; dodir na vezu mijenja red; naboj; pa valencija.
    await press('Skupina'); await press('COOH'); await tap(...await atomAt(0));
    assert.equal(await formula(), 'C₇H₆O₂');
    await press('Naboj −');
    const oh = (await model()).atoms.findIndex((a, i, all) => a.e === 'O' && i === all.length - 1);
    await tap(...await atomAt(oh));
    assert.equal(await formula(), 'C₇H₅O₂⁻');

    // 3. Povlačenje: C i C, zatim kisik iz drugog atoma pod kutom od 120°. Etanol C2H6O.
    await press('Očisti ploču'); await press('Veza'); await press('Jednostruka');
    await drag([250, 170], [292, 146]);
    let m = await model(); assert.equal(m.atoms.length, 2);
    await press('Atom'); await press('Element O'); const p1 = await atomAt(1); await drag(p1, [p1[0] + 40, p1[1] + 26]);
    m = await model(); assert.equal(await formula(), 'C₂H₆O');
    const ang = (i, j, k) => { const u = [m.atoms[i].x - m.atoms[j].x, m.atoms[i].y - m.atoms[j].y], w = [m.atoms[k].x - m.atoms[j].x, m.atoms[k].y - m.atoms[j].y]; return Math.acos((u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w)) * 180 / Math.PI; };
    assert.ok(Math.abs(ang(0, 1, 2) - 120) < 0.1, 'kut veze');
    // Pet veza na ugljiku: upozorenje, a vodikovi atomi ne postaju negativni.
    await press('Veza'); await press('Trostruka'); await tap(...await mid(0)); await tap(...await atomAt(1));
    assert.match(await area.textContent(), /a može najviše 4/);
    await press('Uredi crtež');
    await page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first().click();

    // 4. Primjer s prostornim vezama, izvoz i uvoz MOL-a, SVG i PNG.
    await field('Primjer').selectOption({ label: 'L-alanin' });
    assert.match(await area.textContent(), /M = 89,09 g\/mol/);
    const [mol, molName] = await download('Izvezi MOL');
    assert.equal(molName, 'Struktura.mol'); const text = readFileSync(mol, 'utf8'); assert.match(text, /V2000/); assert.match(text, /M {2}END/);
    assert.match(readFileSync((await download('Izvezi SVG'))[0], 'utf8'), /^<svg[^]*<\/svg>\s*$/);
    assert.ok(readFileSync((await download('Izvezi PNG'))[0]).readUInt32BE(16) > 300);
    const file = join(out, `kemija_${name}.mol`); writeFileSync(file, text);
    await press('Očisti ploču'); await area.locator('input[type=file]').setInputFiles(file); await page.waitForTimeout(200);
    assert.equal(await formula(), 'C₃H₇NO₂'); assert.ok((await model()).bonds.some((b) => b.s), 'klin je sačuvan');
    writeFileSync(file, 'nije mol'); await area.locator('input[type=file]').setInputFiles(file); await page.waitForTimeout(200);
    assert.match(await page.locator('.proAlert10').textContent(), /V2000/); assert.equal(await formula(), 'C₃H₇NO₂');
    await page.screenshot({ path: join(out, `kemija_${name}_struktura.png`) });

    // 5. Bez pokazivača: atom, veza i element samo poljima i tipkovnicom (metanol).
    await press('Očisti ploču');
    const key = async (t) => { await button(t).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(60); };
    await key('Atom'); await key('Element C'); await key('Dodaj atom C'); await key('Veza'); await key('Jednostruka'); await key('Atom'); await key('Element O'); await key('Jednostruka veza s O');
    assert.equal(await formula(), 'CH₄O');

    // 6. Jednadžba s nabojem i vlastitim koeficijentima; gumb za naboj piše na mjesto pokazivača.
    await press('Jednadžba');
    const eq = field('Jednadžba').and(page.locator('input'));
    await eq.fill('5Fe'); await press('Umetni naboj 2+'); await eq.pressSequentially(' + MnO4- + 8H+ -> 5Fe3+ + Mn2+ + 4H2O'); await press('Izjednači');
    let shown = await area.textContent();
    assert.match(shown, /5 Fe2\+ \+ MnO4− \+ 8 H\+ → 5 Fe3\+ \+ Mn2\+ \+ 4 H2O/); assert.match(shown, /Tvoji koeficijenti su točni/);
    await field('Primjer').selectOption({ label: 'Permanganat i vodikov peroksid (polureakcije)' });
    assert.match(await area.textContent(), /2 MnO4− \+ 5 H2O2 \+ 6 H\+ → 2 Mn2\+ \+ 5 O2 \+ 8 H2O/);
    // 2,50 g BaCl2 / 208,23 = 12,0 mmol; BaSO4 233,39 g/mol: 2,80 g.
    await field('Primjer').selectOption({ label: 'Taloženje barijeva sulfata' });
    shown = await area.textContent(); assert.match(shown, /Mjerodavni reaktant je BaCl2/); assert.match(shown, /2,802 g/);
    await page.screenshot({ path: join(out, `kemija_${name}_jednadzba.png`) });
    const [csv] = await download('Izvezi CSV'); assert.match(readFileSync(csv, 'utf8'), /BaSO₄/);

    // 7. Otopine: octena kiselina 0,1 mol/L ima pH 2,88 (udžbenička vrijednost); pogrešna formula daje poruku.
    await press('Otopine'); await field('Formula tvari').fill('Nacl'); await field('Formula tvari').press('Enter'); await page.waitForTimeout(60);
    assert.match(await area.textContent(), /Račun nije moguć/);
    await field('Račun').selectOption({ label: 'pH slabe kiseline ili baze' });
    assert.match(await area.textContent(), /pH = 2,88/); assert.match(await area.textContent(), /aktivnosti/);

    // 8. Titracija: 25,00 mL, pH 8,73; amonijak ima točku ekvivalencije pri 5,28. Dodir na graf očitava pH.
    await press('Titracija'); assert.match(await area.textContent(), /Ve = 25 mL, {2}pH = 8,73/);
    await field('Vrsta titracije').selectOption({ label: 'Slaba baza s jakom kiselinom' }); assert.match(await area.textContent(), /pH = 5,28/);
    await tap(58 + 526 * 12.5 / 40, 200); assert.match(await area.textContent(), /V = 12,\d+ mL, pH = 9,2\d/);
    await page.screenshot({ path: join(out, `kemija_${name}_titracija.png`) });

    // 9. Veličina dodirnih površina i vodoravni pomak u sva četiri prikaza.
    for (const t of ['Struktura', 'Jednadžba', 'Otopine', 'Titracija']) {
      await press(t);
      const bad = await page.evaluate(() => [...document.querySelectorAll('#contents :is(button,select,summary,input:not([type=range],[type=checkbox],[type=file]))')].filter((e) => e.checkVisibility()).map((e) => [e.getAttribute('aria-label') || e.textContent, e.getBoundingClientRect(), e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2]).filter(([, r, cut]) => r.width < 40 || r.height < 40 || r.right > innerWidth + 1 || r.left < -1 || cut).map((x) => x[0] + ' ' + Math.round(x[1].width) + '×' + Math.round(x[1].height)));
      assert.deepEqual(bad, [], t); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'vodoravni pomak ' + t);
    }

    // Svijetla podloga vrijedi za sve prikaze i ostaje u radu.
    await field('Svijetla podloga (za ispis)').check(); await page.waitForTimeout(80);
    for (const t of ['Struktura', 'Jednadžba', 'Otopine', 'Titracija']) {
      await press(t);
      assert.deepEqual(await canvas.evaluate((c) => [...c.getContext('2d').getImageData(3, Math.round(c.height / 2), 1, 1).data]), [255, 255, 255, 255], t);
      await canvas.screenshot({ path: join(out, `kemija_${name}_svijetlo_${t}.png`) });
    }

    // 10. Bilježnica: zapis i slika, valjan rad; nakon ponovnog učitavanja studio otvara isto stanje.
    await press('Postupak u bilježnicu');
    const note = await page.evaluate(() => ({ html: document.getElementById('editor').innerHTML, safe: Draft.safe(doc.body) === doc.body, ok: !!Papers.validate(JSON.parse(JSON.stringify(doc))) }));
    assert.match(note.html, /Krivulja titracije/); assert.match(note.html, /data-fig/); assert.ok(note.safe && note.ok);
    const id = await page.evaluate(() => doc.id); await page.waitForTimeout(700);
    await page.reload(); await page.waitForFunction(() => typeof startPro10 === 'function' && !document.body.classList.contains('boot11')); await page.waitForTimeout(700);
    await page.evaluate(async (i) => { const d = docs.get(i); useDoc(d, 'ink'); await openPro10('chem', d); }, id);
    await page.waitForSelector('.kemModes'); assert.equal((await model()).show, 3); assert.match(await area.textContent(), /pH = 5,28/);
    // 11. Izlaz iz rada: Word (tekst i slika), ispis i paket za Ducturu. Ispis zasad prenosi samo tekst: crteže studija izostavlja za sve studije.
    await page.evaluate(() => { close(); transfer([], doc); });
    await page.getByLabel(/^Uključi skicu/).first().check(); await page.getByRole('button', { name: 'Odaberi sve' }).click();
    const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvezi DOCX' }).click()]);
    const docx = readFileSync(await word.path()); assert.equal(word.suggestedFilename(), 'Tekst-i-skice.docx'); assert.equal(docx.subarray(0, 2).toString(), 'PK');
    const print = await page.evaluate(() => { close(); Ux13.buildPrint(); const h = document.getElementById('print13'); return { text: h.textContent }; });
    assert.match(print.text, /Krivulja titracije/);
    await page.evaluate(() => izvoz12(doc)); await page.locator('.izList12').waitFor();
    for (const c of await page.locator('.izList12 .izRow12 input').all()) await c.check();
    const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spremi paket' }).click()]);
    const pack = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return { ok: r.ok, errors: r.errors, kinds: r.blocks?.map((q) => q.kind + ':' + q.assets.length) }; }, [...readFileSync(await saved.path())]);
    assert.equal(pack.ok, true, JSON.stringify(pack.errors)); assert.ok(pack.kinds.some((k) => /:[1-9]/.test(k)), 'paket ima sliku ' + pack.kinds);
    assert.deepEqual(errors, []);
    console.log(`kemija ${name}: ok`);
  } catch (e) { failed++; console.error(`kemija ${name}: PAD`, e, errors); await page.screenshot({ path: join(out, `kemija_${name}_pad.png`) }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
