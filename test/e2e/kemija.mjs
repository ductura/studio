#!/usr/bin/env node
// Kemija u pravom pregledniku: crtanje dodirom i mišem, prsten i spojeni prsten, naboj, upozorenje na valenciju, uređivanje,
// izvoz i uvoz, jednadžba, polureakcije, otopine, titracija, poništavanje, ponovno otvaranje, tipkovnica i zapis u bilježnici.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kemija.mjs [širina]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch, PREGLEDNIK, obavijestMotora } from './preglednik.mjs';
import { serve, waitStorage } from './podaci-pomocno.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const browser = await launch();
const sizes = [[320, 640], [390, 844], [667, 280], [844, 390], [1280, 800]].filter(([w]) => !process.argv[2] || String(w) === process.argv[2]);
// WebKit u privremenom profilu ne čuva bazu stranice s file://, pa izvan Chromiuma stranicu daje poslužitelj.
const server = PREGLEDNIK === 'chromium' ? null : await serve();
let failed = 0;
for (const [width, height] of sizes) {
  const touch = width < 1000, name = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, ...(PREGLEDNIK === 'firefox' ? {} : { isMobile: touch }), acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [], taps = [0, 0];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !obavijestMotora(m.text())) errors.push(m.text()); });
  try {
    const url = server ? server.url + 'index.html' : pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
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
      if (touch && PREGLEDNIK !== 'chromium') {
        // Izvan CDP-a Playwright nudi samo dodir, pa je povlačenje niz PointerEventa.
        await canvas.evaluate((c, [f, g]) => { const send = (t, p) => c.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, clientX: p[0], clientY: p[1], bubbles: true, cancelable: true })); send('pointerdown', f); for (let i = 1; i <= 6; i++) send('pointermove', [f[0] + (g[0] - f[0]) * i / 6, f[1] + (g[1] - f[1]) * i / 6]); send('pointerup', g); }, [a, b]);
      } else if (touch) {
        const cdp = await ctx.newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
        await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await send('touchEnd');
        // Chromium dodir oko 90 ms nakon brzog povlačenja uzima kao zaustavljanje zamaha i ne šalje click; čovjek toliko brz nije.
        await page.waitForTimeout(400);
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

    // Uz slobodne kutove povlačenje koje završi na atomu s kojeg je krenulo ne dodaje vezu (atom na atomu).
    await press('Očisti ploču'); await press('Veza'); await press('Jednostruka'); await tap(300, 160);
    await area.getByText('Prikaz i sastav', { exact: true }).click(); await field('Kutovi od 120° pri crtanju').uncheck();
    const from = await atomAt(0), short = await canvas.evaluate((c) => Math.min(18, Math.min(46, Math.max(16, 12000 / c.clientWidth)) * 0.5) + 1);
    await drag(from, [from[0] + short, from[1]]);
    assert.equal((await model()).atoms.length, 2, 'atom na atomu');
    await drag(from, [from[0] - 80, from[1]]);
    assert.equal((await model()).atoms.length, 3, 'veza slobodnog kuta');
    await field('Kutovi od 120° pri crtanju').check();

    // Jedan dodir, jedna radnja: dodir na ploču smije dati najviše jedan korak i nijedan pritisak na kontrolu koja se pojavi pod prstom.
    if (touch) {
      await field('Primjer').selectOption({ label: 'Paracetamol' });
      await page.evaluate(() => { window.pressed = []; for (const t of ['pointerdown', 'mousedown', 'click', 'change']) document.addEventListener(t, (e) => { if (!e.target.closest('.proView10 canvas')) window.pressed.push(t + ' ' + e.target.tagName + ' ' + (e.target.getAttribute('aria-label') || e.target.textContent).slice(0, 30)); }, true); });
      const steps = () => page.evaluate(() => doc.strokes.filter((x) => x.media?.kind === 'pro10').length);
      const tools = () => area.locator('.kemTools button[aria-pressed=true]').textContent();
      for (const tool of ['Odaberi', 'Naboj +', 'Atom', 'Prsten', 'Obriši']) for (const scrolled of [false, true]) {
        await press(tool);
        for (const [i, at] of [await atomAt(0), await mid(3), [590, 318], await atomAt(1)].entries()) {
          await page.evaluate((down) => { for (const e of [document.querySelector('#dialog'), document.querySelector('#contents')]) e.scrollTop = down ? 1e5 : 0; poruka(''); window.pressed.length = 0; }, scrolled);
          await page.waitForTimeout(30);
          const b = await canvas.boundingBox(), p = [b.x + at[0] * b.width / 600, b.y + at[1] * b.height / 360];
          // Uz pomaknutu ploču kanvas može biti izvan zaslona ili ispod zaglavlja; tada ga prst ne može ni dodirnuti.
          if (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, p) !== 'CANVAS') { assert.ok(scrolled, 'kanvas je prekriven'); continue; }
          const before = await steps();
          taps[+scrolled]++; await page.touchscreen.tap(...p); await page.waitForTimeout(350);
          assert.deepEqual(await page.evaluate(() => window.pressed), [], `${tool}, točka ${i}, pomaknuto ${scrolled}`);
          assert.ok(await steps() - before <= 1, 'više koraka od jednog dodira'); assert.equal(await tools(), tool);
        }
      }
    }

    // Olovka i dlan (iPad): kao na platnu, dlan ne prekida potez, ne pomiče prikaz i ne crta. Događaji su sintetički.
    await press('Očisti ploču'); await press('Veza'); await press('Jednostruka');
    const pointer = async (type, id, kind, x, y) => { const p = await spot(x, y); await canvas.evaluate((c, [t, i, k, q]) => c.dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: k, isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, clientX: q[0], clientY: q[1], bubbles: true, cancelable: true })), [type, id, kind, p]); };
    const picture = () => canvas.evaluate((c) => c.toDataURL());
    const size = async () => { const m = await model(); return [m.atoms.length, m.bonds.length]; };
    const forget = () => page.evaluate(() => { Ink.input.penSeen = false; Ink.input.lastPen = -Infinity; Ink.input.down.clear(); });
    const stroke = async (y, during) => { await pointer('pointerdown', 31, 'pen', 150, y); await pointer('pointermove', 31, 'pen', 200, y); await during?.(); await pointer('pointermove', 31, 'pen', 260, y); await pointer('pointerup', 31, 'pen', 260, y); await page.waitForTimeout(60); };
    // Dlan spušten prije olovke i pomiče se dok olovka piše, pa ostaje i nakon nje.
    await forget();
    await pointer('pointerdown', 41, 'touch', 450, 260); await pointer('pointermove', 41, 'touch', 452, 262);
    await stroke(100, () => pointer('pointermove', 41, 'touch', 500, 290));
    assert.deepEqual(await size(), [2, 1], 'dlan prije olovke prekinuo je potez');
    let before = await picture();
    await pointer('pointermove', 41, 'touch', 420, 200); await pointer('pointerup', 41, 'touch', 420, 200);
    assert.deepEqual([await size(), await picture() === before], [[2, 1], true], 'dlan koji ostane nakon olovke ne smije ništa mijenjati');
    // Dlan spušten dok olovka piše; drugi dodir odmah nakon podizanja olovke.
    await stroke(220, async () => { await pointer('pointerdown', 42, 'touch', 450, 260); await pointer('pointermove', 42, 'touch', 520, 280); });
    assert.deepEqual(await size(), [4, 2], 'dlan tijekom poteza prekinuo ga je');
    before = await picture();
    await pointer('pointerdown', 43, 'touch', 500, 100); await pointer('pointerup', 43, 'touch', 500, 100); await pointer('pointermove', 42, 'touch', 400, 200); await pointer('pointerup', 42, 'touch', 400, 200);
    assert.deepEqual([await size(), await picture() === before], [[4, 2], true], 'dodir odmah nakon olovke ne smije crtati');
    // Poslije olovke prst pomiče prikaz i ne crta; dva prsta i dalje uvećavaju.
    await page.waitForTimeout(600);
    await pointer('pointerdown', 44, 'touch', 500, 100); await pointer('pointerup', 44, 'touch', 500, 100);
    assert.deepEqual(await size(), [4, 2], 'dodir prstom nakon olovke nacrtao je atom');
    before = await picture();
    await pointer('pointerdown', 45, 'touch', 450, 150); await pointer('pointermove', 45, 'touch', 480, 170); await pointer('pointerup', 45, 'touch', 480, 170);
    assert.deepEqual([await size(), await picture() === before], [[4, 2], false], 'prst nakon olovke pomiče prikaz');
    const pinch = async (what) => { const was = await picture(); await pointer('pointerdown', 51, 'touch', 250, 160); await pointer('pointerdown', 52, 'touch', 350, 160); await pointer('pointermove', 52, 'touch', 450, 160); await pointer('pointerup', 51, 'touch', 250, 160); await pointer('pointerup', 52, 'touch', 450, 160); assert.notEqual(await picture(), was, what); };
    await pinch('štipanje nakon olovke');
    await forget();
    await pinch('štipanje bez olovke');
    assert.deepEqual(await size(), [4, 2]);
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

    // Izmijenjeno polje i jedan pritisak na drugi gumb: vrijednost je spremljena, a gumb radi iz prve.
    const c = field('Koncentracija c (mol/L)'); if (touch) await c.tap(); else await c.click(); await c.fill('0.01'); await press('Titracija');
    assert.equal((await model()).show, 3, 'gumb iz prve'); await press('Otopine'); assert.match(await area.textContent(), /pH = 3,39/);
    // Znak upisan samo gumbom ostaje i kad se odmah izjednačava.
    await press('Jednadžba'); await eq.fill('Fe'); await press('Umetni naboj 2+'); await eq.evaluate((f) => f.setSelectionRange(9, 9)); await press('Umetni strelicu'); await press('Izjednači');
    assert.equal(await eq.inputValue(), 'Fe^2+ -> ');

    // 8. Titracija: 25,00 mL, pH 8,73; amonijak ima točku ekvivalencije pri 5,28. Dodir na graf očitava pH.
    await press('Titracija'); assert.match(await area.textContent(), /Ve = 25 mL, {2}pH = 8,73/);
    await field('Vrsta titracije').selectOption({ label: 'Slaba baza s jakom kiselinom' }); assert.match(await area.textContent(), /pH = 5,28/);
    await tap(58 + 526 * 12.5 / 40, 200); assert.match(await area.textContent(), /V = 12,\d+ mL, pH = 9,2\d/);
    await page.screenshot({ path: join(out, `kemija_${name}_titracija.png`) });

    // Upisano, a još nepotvrđeno (bez Entera i izlaska iz polja), ostaje kad se studio odmah zatvori ili se stranica napušta.
    const leave = {
      Esc: () => page.keyboard.press('Escape'),
      X: () => page.locator('#close').click(),
      'drugi studio': () => page.evaluate(() => startPro10('chem')),
      'napuštanje stranice': () => page.evaluate(() => dispatchEvent(new Event('pagehide'))),
    };
    for (const [i, [how, go]] of Object.entries(leave).entries()) {
      const id = await page.evaluate(() => doc.id), here = () => page.evaluate((k) => docs.get(k).strokes.filter((x) => x.media?.kind === 'pro10').at(-1).media.state, id);
      const back = async () => { if (how === 'napuštanje stranice') return; await page.evaluate(async (k) => { useDoc(docs.get(k), 'ink'); await openPro10('chem'); }, id); await page.waitForSelector('.kemModes'); };
      await press('Jednadžba'); await eq.fill(`H2 + O2 -> H2O${' '.repeat(i + 1)}+ N2`); await go(); await page.waitForTimeout(80);
      assert.equal((await here()).eq.text, `H2 + O2 -> H2O${' '.repeat(i + 1)}+ N2`, how + ': jednadžba'); await back();
      await press('Otopine'); await field('Koncentracija c (mol/L)').fill(`0,0${i + 2}`); await go(); await page.waitForTimeout(80);
      assert.equal((await here()).lab.vals.slaba.c, (i + 2) / 100, how + ': broj'); await back();
    }
    // Odbijen broj ne prolazi prešutno u bilježnicu.
    await press('Otopine'); await field('Koncentracija c (mol/L)').fill('abc'); await field('Koncentracija c (mol/L)').press('Enter'); await press('Postupak u bilježnicu');
    assert.match(await page.locator('.proAlert10, #trakaPoruka').first().textContent(), /Ispravi označeno polje/);
    await field('Koncentracija c (mol/L)').fill('0,01'); await field('Koncentracija c (mol/L)').press('Enter'); await press('Titracija');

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
    await page.waitForFunction(() => !pending.size && !memory.size, null, { timeout: 15000 });
    await page.reload(); await waitStorage(page);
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
    console.log(`kemija ${name}: ok` + (touch ? `, dodira ${taps[0]}, uz pomaknutu ploču ${taps[1]}` : ''));
  } catch (e) { failed++; console.error(`kemija ${name}: PAD`, e, errors); await page.screenshot({ path: join(out, `kemija_${name}_pad.png`) }).catch(() => {}); }
  await ctx.close();
}
// Decimalni zarez i točka vrijede uz engleski i hrvatski jezik preglednika; fokus i naziv ostaju.
for (const locale of ['en-US', 'hr-HR']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(server ? server.url + 'index.html' : pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
    await page.waitForFunction(() => typeof startPro10 === 'function');
    await page.waitForTimeout(800);
    await page.evaluate(() => startPro10('chem'));
    await page.waitForSelector('.kemModes');
    const area = page.locator('#contents'), press = async (t) => { await area.getByRole('button', { name: t, exact: true }).first().click(); await page.waitForTimeout(60); };
    await press('Otopine');
    const c = area.getByLabel('Koncentracija c (mol/L)', { exact: true }).first();
    const enter = async (text) => { await c.fill(''); await c.pressSequentially(text); await c.press('Enter'); await page.waitForTimeout(150); return page.evaluate(() => doc.strokes.filter((s) => s.media?.kind === 'pro10').at(-1).media.state.lab.vals.krutina?.c); };
    assert.equal(await enter('0,5'), 0.5, locale); assert.equal(await c.inputValue(), '0,5');
    assert.equal(await enter('0,25'), 0.25, locale); assert.equal(await enter('0.2'), 0.2, locale);
    // Odbijeni broj ostaje u polju, a razlog je uz njega i vidljiv na zaslonu; „1.000” nije jasan.
    for (const text of ['1.000,5', '1 000', '1.000']) {
      assert.equal(await enter(text), 0.2, 'nejasan broj se ne preuzima: ' + text); assert.equal(await c.inputValue(), text);
      const why = page.locator('#contents .stkBad[role=alert]');
      assert.match(await why.textContent(), /nije/); const box = await why.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 800, 'poruka je na zaslonu');
    }
    assert.equal(await enter('0,4'), 0.4); assert.equal(await page.locator('#contents .stkBad[role=alert]').count(), 0);
    // Odbijeni pKa nestaje kad izbor tvari postavi drugu vrijednost.
    await area.getByLabel('Račun', { exact: true }).first().selectOption({ label: 'pH slabe kiseline ili baze' }); await page.waitForTimeout(150);
    const pk = area.getByLabel('pKa', { exact: true }).first();
    await pk.fill('99'); await pk.press('Enter'); await page.waitForTimeout(150);
    assert.equal(await pk.inputValue(), '99');
    await area.getByLabel('Tvar', { exact: true }).first().selectOption({ label: 'Benzojeva kiselina, C₆H₅COOH' }); await page.waitForTimeout(150);
    assert.equal(await pk.inputValue(), '4,204'); assert.equal(await page.locator('#contents .stkBad[role=alert]').count(), 0);
    const mode = area.getByRole('button', { name: 'Struktura', exact: true }).first();
    await mode.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Struktura', 'fokus ostaje na gumbu prikaza');
    await area.getByLabel('Primjer', { exact: true }).first().selectOption({ label: 'L-alanin' }); await page.waitForTimeout(150);
    const name = () => page.evaluate(() => doc.name), was = await name();
    await press('Očisti ploču'); assert.notEqual(await name(), was);
    await page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first().click(); await page.waitForTimeout(200);
    assert.equal(await name(), was, 'poništavanje vraća i naziv');
    // Očisti, nacrtaj novo, poništi jednom: prazna ploča pod nazivom prazne. Ponovi brisanje: isto.
    const undo = page.getByRole('button', { name: 'Poništi promjenu', exact: true }).first(), redo = page.getByRole('button', { name: 'Ponovi promjenu', exact: true }).first();
    const atoms = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.kind === 'pro10').at(-1).media.state.mol.atoms.length);
    await press('Očisti ploču'); const empty = await name();
    await press('Dodaj atom C'); await undo.click(); await page.waitForTimeout(200);
    assert.deepEqual([await atoms(), await name()], [0, empty]);
    await undo.click(); await page.waitForTimeout(200); assert.equal(await name(), was);
    await redo.click(); await page.waitForTimeout(200); assert.deepEqual([await atoms(), await name()], [0, empty]);
    // Poništavanje dok se MOL datoteka čita: uvoz se prekida i kaže zašto.
    await press('Dodaj atom C');
    await page.evaluate(() => { const read = File.prototype.text; File.prototype.text = async function () { await new Promise((r) => setTimeout(r, 600)); return read.call(this); }; });
    const mol = ['', '', '', '  1  0  0  0  0  0  0  0  0  0999 V2000', '    0.0000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0', 'M  END', ''].join('\n');
    await area.locator('input[type=file]').setInputFiles({ name: 'voda.mol', mimeType: 'chemical/x-mdl-molfile', buffer: Buffer.from(mol) });
    await undo.click(); await page.waitForTimeout(900);
    assert.equal(await atoms(), 0); assert.match(await page.locator('body').textContent(), /Uvoz je prekinut/);
    assert.deepEqual(errors, []);
    console.log(`kemija ${locale}: ok`);
  } catch (e) { failed++; console.error(`kemija ${locale}: PAD`, e.message, errors); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
