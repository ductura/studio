#!/usr/bin/env node
// Dijagrami u pravom pregledniku (P-093): sve četiri vrste dodirom, mišem i tekstom na pet veličina zaslona; veze prate pomaknut
// element, poništavanje, ponovno otvaranje, izvoz (SVG, PNG, PDF, bilježnica, Word, Ductura) i velik dijagram.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/dijagrami.mjs [širina]
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const LONG = 'Aleksandrina Vukosavljević-Bartolović';
let failed = 0;
for (const [name, width, height] of [['320', 320, 640], ['390', 390, 844], ['667', 667, 280], ['844', 844, 390], ['1280', 1280, 800]]) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const touch = width < 1000;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = (n) => page.screenshot({ path: join(out, `dijagrami_${name}_${n}.png`) });
  const press = async (loc) => { if (touch) await loc.tap(); else await loc.click(); await page.waitForTimeout(60); };
  const button = (t) => page.locator('#contents').getByRole('button', { name: t, exact: true }).first();
  const field = (t) => page.locator('#contents').getByLabel(t, { exact: true }).first();
  const state = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'diagrams').at(-1).media.state);
  const find = async (t) => (await state()).nodes.find((n) => n.t === t);
  // Točka na zaslonu gdje je element: sredina znaka, a ne naziva ispod njega.
  const spot = (t) => page.evaluate((t) => {
    const s = doc.strokes.filter((q) => q.media?.mode === 'diagrams').at(-1).media.state, n = s.nodes.find((q) => q.t === t), h = DijagramiPlatno.sheet(s).hits.find((q) => q.id === n.id);
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.dgmBoard g')).transform), r = document.querySelector('.dgmBoard svg').getBoundingClientRect();
    return { x: r.x + m.e + m.a * (h.x + h.w / 2), y: r.y + m.f + m.a * (h.y + Math.min(h.h / 2, 25)), k: m.a, r: [r.x, r.y, r.right, r.bottom] };
  }, t);
  const visible = async (t) => {
    await page.locator('.dgmBoard').evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
    const p = await spot(t);
    if (p.x < p.r[0] + 12 || p.x > p.r[2] - 12 || p.y < p.r[1] + 12 || p.y > p.r[3] - 60) { await press(button('Uklopi')); return spot(t); }
    return p;
  };
  const tap = async (t) => {
    const p = await visible(t);
    assert.equal(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.dgmBoard'), [p.x, p.y]), true, t + ': element je prekriven');
    if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(80); return p;
  };
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const drag = async (t, dx, dy) => {
    const p = await tap(t);
    if (!touch) { await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + dx / 2, p.y + dy / 2, { steps: 4 }); await page.mouse.move(p.x + dx, p.y + dy, { steps: 4 }); await page.mouse.up(); } else {
      const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await send('touchStart', p.x, p.y); for (let i = 1; i <= 8; i++) await send('touchMove', p.x + dx * i / 8, p.y + dy * i / 8); await send('touchEnd');
    }
    await page.waitForTimeout(120);
  };
  // Svi vidljivi gumbi i polja studija: veličina, nema pomične trake s naredbama, ništa ispod naredbe Natrag, kontrast.
  const audit = async (where) => {
    const bad = await page.evaluate(() => {
      const list = [], d = document.getElementById('dialog'), back = document.querySelector('.back13:not([hidden])')?.getBoundingClientRect();
      const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const rgb = (t) => { const m = t.match(/[\d.]+/g).map(Number); return { c: m.slice(0, 3), a: m[3] ?? 1 }; };
      const under = (e) => { const all = []; for (let q = e; q; q = q.parentElement) all.push(rgb(getComputedStyle(q).backgroundColor)); let c = [21, 22, 24]; for (const { c: k, a } of all.reverse()) c = c.map((v, i) => v * (1 - a) + k[i] * a); return c; };
      for (const e of d.querySelectorAll('.dgmBoard button,.proTools10 button,.proForm10 :is(button,select,input,textarea,summary,small,p,span,label)')) {
        const r = e.getBoundingClientRect(), t = (e.getAttribute('aria-label') || e.textContent).slice(0, 30); if (!r.width) continue;
        if (e.matches('button,select,textarea,summary,input:not([type=checkbox])') && (r.height < 40 || r.width < 40)) list.push(t + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        if (r.left < -1 || r.right > innerWidth + 1) list.push(t + ' izvan zaslona');
        const a = lum(rgb(getComputedStyle(e).color).c), b = lum(under(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (!e.disabled && k < 4.5) list.push(t + ' kontrast ' + k.toFixed(2));
      }
      for (const e of d.querySelectorAll('.proTools10,.proTools10 *,.stkTabs')) if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) list.push('pomična traka ' + e.className);
      if (d.scrollWidth > d.clientWidth + 1) list.push('vodoravno pomicanje');
      const v = document.querySelector('.dgmBoard').getBoundingClientRect(); if (back && back.width && !(v.top >= back.bottom || v.bottom <= back.top || v.left >= back.right)) { const h = document.elementFromPoint(back.x + back.width / 2, back.y + back.height / 2); if (!h?.closest('.back13')) list.push('Natrag je prekriven'); }
      return list;
    });
    assert.deepEqual(bad, [], where);
  };
  const saved = async (loc) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), press(loc)]); return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) }; };
  const step = async (t, fn) => { try { await fn(); } catch (e) { e.message = t + ': ' + e.message; throw e; } };
  try {
    await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
    await page.waitForFunction(() => typeof startPro10 === 'function'); await page.waitForTimeout(800);
    await page.evaluate(() => startPro10('diagrams')); await page.waitForSelector('.dgmBoard g text'); await page.waitForTimeout(200);

    await step('početni prikaz', async () => { await audit('početak'); const k = (await spot('Ivana')).k; assert.ok(k * 14 >= 11, 'slova na zaslonu ' + k * 14); await shot('1_genogram'); });

    await step('dodavanje dodirom', async () => {
      await tap('Ivana'); await audit('odabrana osoba');
      await press(button('+ Dijete')); assert.equal((await state()).nodes.length, 13);
      await field('Ime ili oznaka').fill(LONG); await page.waitForTimeout(750); assert.ok(await find(LONG));
      assert.ok(await page.locator('.dgmBoard text', { hasText: 'Aleksandrina' }).count(), 'naziv se vidi na dijagramu');
      await field('Spol').selectOption({ label: 'Žena' }); assert.equal((await find(LONG)).s, 'z');
      await press(button('Poništi promjenu')); assert.equal((await find(LONG)).s, 'n'); await press(button('Ponovi promjenu')); assert.equal((await find(LONG)).s, 'z');
      const u = (await state()).links.find((l) => l.kids?.length === 5); assert.equal(u.kids.at(-1)[0], (await find(LONG)).id, 'dijete ulazi zadnje, kao najmlađe');
      await press(button('Pomakni prema starijima')); assert.equal((await state()).links.find((l) => l.kids?.length === 5).kids.at(-2)[0], (await find(LONG)).id);
      await shot('2_dijete');
    });

    await step('odnos dodirom na dvije osobe', async () => {
      await tap('Marija'); await press(button('+ Odnos')); await tap('Davor');
      const l = (await state()).links.at(-1); assert.deepEqual([l.k, l.a, l.b], ['odnos', (await find('Marija')).id, (await find('Davor')).id]);
      await field('Vrsta odnosa').selectOption({ label: 'Udaljen odnos' }); assert.equal((await state()).links.at(-1).t, 'udaljen');
      assert.ok(await page.locator('.dgmBoard text', { hasText: 'Udaljen odnos' }).count(), 'legenda dobiva novi znak'); await audit('odabrani odnos');
      await press(button('Obriši')); assert.equal(await page.locator('.dgmBoard text', { hasText: 'Udaljen odnos' }).count(), 0, 'legenda gubi znak koji se ne koristi');
    });

    await step('pomak elementa', async () => {
      await drag('Luka', -40, 0); const s = await state(), id = (await find('Luka')).id; assert.ok(s.off[id]?.[0] < 0, 'pomak je spremljen');
      const far = await page.evaluate(([s, id]) => { const l = DijagramiPlatno.sheet(s), h = l.hits.find((q) => q.id === id), line = l.ops.filter((o) => o.k === 'p' && o.id === id && o.pts.length === 2 && o.pts[1][1] < h.y + 6); return Math.min(...line.map((o) => Math.abs(o.pts[1][0] - h.x - h.w / 2))); }, [s, id]);
      assert.ok(far < 1, 'crta prema roditeljima prati osobu ' + far);
    });

    await step('ponovno otvaranje', async () => {
      const before = await state(), id = await page.evaluate(() => { Kuke.flush?.(); close(); return doc.id; }); await page.waitForTimeout(900);
      await page.reload(); await page.waitForFunction(() => typeof openPro10 === 'function' && !document.body.classList.contains('boot11')); await page.waitForTimeout(700);
      await page.evaluate(async (id) => { const d = [...docs].find((q) => q.id === id) || doc; await openPro10('diagrams', d); }, id);
      await page.waitForSelector('.dgmBoard g text'); assert.deepEqual(await state(), before);
    });

    const kind = async (label, how = 'Primjer') => { await press(button('Prikaz')); await field('Vrsta').selectOption({ label }); await press(button(how)); };
    await step('ekomapa', async () => {
      await kind('Ekomapa'); assert.equal(await page.evaluate(() => doc.name), 'Ekomapa');
      await press(button('+ Sustav')); await field('Naziv').fill('Otorinolaringološka ambulanta'); await page.waitForTimeout(750);
      await field('Veza sa središtem').selectOption({ label: 'Napeta veza' }); await field('Smjer').selectOption({ label: 'Od središta' });
      const s = await state(); assert.deepEqual([s.links.at(-1).t, s.links.at(-1).f], ['napeta', 2]); await audit('ekomapa'); await press(button('Uklopi')); await shot('3_ekomapa');
      await drag('Škola', 30, 20); assert.ok((await state()).off[(await find('Škola')).id]); await press(button('Prikaz')); await press(button('Složi ponovno')); assert.deepEqual((await state()).off, {});
    });

    await step('mapa argumenata', async () => {
      await kind('Mapa argumenata', 'Prazan'); await press(button('Uredi')); await field('Rečenica').fill('Grad treba više stabala.'); await page.waitForTimeout(700);
      await press(button('+ Razlog')); await field('Rečenica').fill('Stabla hlade ulice.'); await page.waitForTimeout(700);
      await press(button('+ Djeluje zajedno')); await field('Rečenica').fill('Hladnije ulice su zdravije.'); await page.waitForTimeout(700);
      await tap('Grad treba više stabala.'); await press(button('+ Prigovor')); await press(button('+ Odgovor'));
      const s = await state(); assert.deepEqual(s.nodes.map((n) => n.r), ['c', 'z', 'z', 'p', 'o']); assert.ok(s.nodes[1].g && s.nodes[1].g === s.nodes[2].g); await audit('mapa argumenata');
      await press(button('Prikaz')); await field('Svijetla podloga (za ispis)').uncheck(); assert.equal((await state()).light, false);
      await field('Smjer čitanja').selectOption({ label: 'Slijeva nadesno' }); assert.equal((await state()).dir, 1); await audit('tamna podloga'); await page.locator('.dgmBoard').evaluate((b) => b.scrollIntoView({ block: 'nearest' })); await shot('4_argument_tamno');
      await field('Svijetla podloga (za ispis)').check();
    });

    await step('sintaktičko stablo', async () => {
      await kind('Sintaktičko stablo', 'Prazan'); await press(button('Upiši tekst')); const f = field('Zapis dijagrama');
      await f.fill('[S [NP Ana] [VP čita [NP knjigu]]'); await press(button('Nacrtaj')); assert.match(await page.locator('.dgmError').textContent(), /Znak 1: Nedostaje zagrada/);
      await f.press('End'); await press(button('Upiši znak ]')); await press(button('Nacrtaj')); assert.equal((await state()).nodes.length, 7);
      await audit('zapis'); await shot('5_zapis');
      await press(button('Uredi')); await tap('knjigu'); await press(button('Trokut')); assert.equal((await state()).nodes.filter((n) => n.y).length, 1);
      await tap('knjigu'); await field('Riječ ili skupina riječi').fill('zanimljivu knjigu'); await page.waitForTimeout(700);
      await press(button('Upiši tekst')); assert.equal(await field('Zapis dijagrama').inputValue(), '[S [NP Ana] [VP čita [NP zanimljivu knjigu]]]');
      await press(button('Uredi')); await tap('zanimljivu knjigu'); await press(button('Raščlani')); await audit('stablo'); await shot('6_stablo');
      await press(button('Upiši tekst')); assert.equal(await field('Zapis dijagrama').inputValue(), '[S [NP Ana] [VP čita [NP [X zanimljivu] [X knjigu]]]]');
    });

    await step('povezivanje tipkovnicom', async () => {
      await kind('Genogram'); await press(button('Uredi')); await tap('Marija'); await press(button('+ Odnos'));
      assert.equal(await page.evaluate(() => document.activeElement?.className.includes('dgmBoard')), true, 'fokus je na dijagramu');
      const before = (await state()).links.length; await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
      assert.equal((await state()).links.length, before + 1, 'strelica bira drugu osobu, ne prekida povezivanje');
    });

    await step('stari nacrt teksta', async () => {
      await press(button('Upiši tekst')); const f = field('Zapis dijagrama'); await f.press('End'); await f.pressSequentially(' ');
      await press(button('Uredi')); await tap('Luka'); await field('Ime ili oznaka').fill('Lovro'); await page.waitForTimeout(700);
      await press(button('Upiši tekst')); assert.match(await page.locator('.dgmError').textContent(), /promijenio/);
      await press(button('Nacrtaj')); assert.ok(await find('Lovro'), 'prvi pritisak ne briše izmjenu dodirom'); assert.match(await page.locator('.dgmError').textContent(), /još jednom/);
      await press(button('Vrati zapis s dijagrama'));
    });

    await step('element povučen na središte i prikaz koji se ne može nacrtati', async () => {
      await kind('Ekomapa', 'Prazan'); await press(button('Upiši tekst')); await field('Zapis dijagrama').fill('O\nA\nB: jaka, prema središtu\nC\nD'); await press(button('Nacrtaj')); await press(button('Uredi'));
      await page.locator('.dgmBoard').evaluate((b) => b.scrollIntoView({ block: 'nearest' })); await press(button('Uklopi'));
      // Ispražnjen naziv vraća spremljeni, a ne ono što je ostalo napola obrisano.
      await tap('A'); const f = field('Naziv'); await f.fill('Ab'); await f.fill(''); await page.waitForTimeout(700); await f.blur();
      assert.ok(await find('A')); assert.equal(await find('Ab'), undefined); assert.equal(await f.inputValue(), 'A');
      const to = await spot('O'); await tap('B'); const from = await spot('B'); await drag('B', to.x - from.x, to.y - from.y);
      assert.ok((await state()).off[(await find('B')).id], 'pomak je spremljen');
      // Zapis koji crtač ne zna nacrtati: početni zaslon i otvaranje rada moraju preživjeti.
      const id = await page.evaluate(() => { Kuke.flush?.(); close(); return doc.id; }); await page.waitForTimeout(900);
      const survived = await page.evaluate(async (id) => {
        const real = DijagramiPlatno.paint; DijagramiPlatno.paint = () => { throw Error('namjerno'); };
        try { const d = [...docs].find((q) => q.id === id) || doc; useDoc(d, 'ink'); const c = sketchCanvas(d.strokes, 0, 600); return c.width > 0; } finally { DijagramiPlatno.paint = real; }
      }, id);
      assert.equal(survived, true);
      await page.reload(); await page.waitForFunction(() => typeof openPro10 === 'function' && !document.body.classList.contains('boot11')); await page.waitForTimeout(700);
      await page.evaluate(async (id) => { const d = [...docs].find((q) => q.id === id) || doc; await openPro10('diagrams', d); }, id);
      await page.waitForSelector('.dgmBoard g text');
    });

    await step('blok koji se ne može nacrtati i studio s jednim korakom', async () => {
      // Paket ne smije tiho ponijeti karticu umjesto crteža.
      await page.evaluate(() => { Kuke.flush?.(); close(); }); await page.waitForTimeout(600);
      await page.evaluate(() => { window.__paint = DijagramiPlatno.paint; DijagramiPlatno.paint = () => { throw Error('namjerno'); }; izvoz12(doc); });
      await page.locator('.izList12 input').first().waitFor(); for (const c of await page.locator('.izList12 input').all()) await c.check();
      await press(page.getByRole('button', { name: 'Spremi paket' }));
      await page.waitForFunction(() => /blok „.+” ne da se pripremiti/.test(document.querySelector('.izStatus12').textContent), null, { timeout: 5000 });
      await page.evaluate(() => { DijagramiPlatno.paint = window.__paint; close(); });
      // Rad s jednim korakom: poništavanje ne postoji, pa ga poruka ne nudi.
      await page.evaluate(() => startPro10('diagrams')); await page.waitForSelector('.dgmBoard g text'); await page.waitForTimeout(600);
      await page.evaluate(() => close()); await page.waitForTimeout(600);
      await page.evaluate(async () => { window.__sheet = DijagramiPlatno.sheet; DijagramiPlatno.sheet = () => { throw Error('namjerno'); }; await openPro10('diagrams', doc); });
      const said = await page.locator('#trakaPoruka').textContent();
      await page.evaluate(() => { DijagramiPlatno.sheet = window.__sheet; close(); });
      assert.match(said, /nije moguće nacrtati/); assert.doesNotMatch(said, /Poništi/); assert.match(said, /Oporavak/);
      await page.evaluate(() => openPro10('diagrams', doc)); await page.waitForSelector('.dgmBoard g text');
    });

    await step('zatvaranje odmah nakon tipkanja', async () => {
      const field = page.locator('.dgmForm input[type=text], .dgmForm textarea').first();
      if (!await field.count()) await page.evaluate(() => document.querySelector('.dgmBoard').focus());
      await page.locator('.dgmPick').selectOption({ index: 1 }).catch(() => {}); await field.waitFor(); await field.fill('Zadnja riječ');
      await page.evaluate(() => { close(); openPro10('diagrams', doc); }); await page.waitForSelector('.dgmBoard g text'); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => JSON.stringify(doc.strokes).includes('Zadnja riječ')), 'upis prije zatvaranja mora ostati');
    });

    if (name === '1280') await step('tipkovnica', async () => {
      await kind('Genogram'); await page.locator('.dgmBoard').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Ime ili oznaka'); await page.locator('.dgmBoard').focus();
      const n = (await state()).nodes.length; await page.keyboard.press('Delete'); assert.equal((await state()).nodes.length, n - 1); assert.equal(await page.locator('#dialog[open]').count(), 1);
      // Dodir gumba odmah nakon upisa: prvi klik ne smije propasti.
      await tap('Luka'); await field('Ime ili oznaka').fill('Lukša'); await button('+ Partner').click(); assert.equal((await state()).nodes.length, n); assert.ok(await find('Lukša'));
    });

    await step('velik dijagram i izvoz', async () => {
      const lines = []; let i = 0; const who = (s) => ['Aleksandrina Vukosavljević', 'Zvonimir', 'Najneprilagođeniji Hrvoje', 'Ivo'][i++ % 4] + ' ' + i + ` (${s}, 19${20 + i})`;
      const grow = (d, pad) => { if (d === 3) { lines.push(pad + who('?')); return; } lines.push(pad + who('m') + ' + ' + who('ž') + ': brak'); for (let q = 0; q < 3; q++) grow(d + 1, pad + '  '); }; grow(0, '');
      await kind('Genogram', 'Prazan'); await press(button('Upiši tekst')); await field('Zapis dijagrama').fill(lines.join('\n')); await press(button('Nacrtaj'));
      assert.equal((await state()).nodes.length, 53); const k = (await spot((await state()).nodes[0].t)).k; assert.ok(k * 14 >= 11, 'čitljivo i s 53 osobe: ' + k * 14); await page.locator('.dgmBoard').evaluate((b) => b.scrollIntoView({ block: 'nearest' })); await shot('7_velik'); await press(button('Uklopi')); await shot('8_velik_cijeli');
      await press(button('Izvoz')); await audit('izvoz');
      const svg = await saved(button('Izvezi SVG')); assert.equal(svg.name, 'Genogram.svg'); assert.match(svg.bytes.toString(), /<svg[\s\S]*Zvonimir 2[\s\S]*<\/svg>/);
      assert.equal(await page.evaluate((t) => new DOMParser().parseFromString(t, 'image/svg+xml').querySelector('parsererror'), svg.bytes.toString()), null);
      const png = await saved(button('Izvezi PNG')); assert.equal(png.bytes.subarray(1, 4).toString(), 'PNG'); assert.ok(png.bytes.readUInt32BE(16) > 3000, 'PNG je dovoljno velik za čitanje');
      const pdf = await saved(button('Izvezi PDF')); assert.equal(pdf.bytes.subarray(0, 5).toString(), '%PDF-'); const pages = +pdf.bytes.toString('latin1').match(/\/Count (\d+)/)[1]; assert.ok(pages > 1, 'cijeli dijagram i dijelovi');
      const part = page.locator('#contents').getByRole('button', { name: /^U bilježnicu u \d+ dij/ }); const n = +(await part.textContent()).match(/u (\d+) /)[1]; await press(part);
      const figs = await page.evaluate(() => [...document.querySelectorAll('#editor [data-fig], [contenteditable] [data-fig]')].map((f) => f.dataset.fig)); assert.equal(new Set(figs).size, n, 'dijelovi u bilježnici');
      if (name === '1280' || name === '390') {
        await page.evaluate(() => izvoz12(doc)); await page.locator('.izList12 input').first().waitFor(); for (const c of await page.locator('.izList12 input').all()) await c.check();
        const told = await page.locator('#dialog .izWhole12', { hasText: 'cijeli zapis' }).textContent();
        assert.match(told, /ne vide/, 'dio velikog dijagrama nosi i nazive izvan slike'); assert.match(told, /prava imena/);
        await page.locator('#dialog .izWhole12', { hasText: 'cijeli zapis' }).scrollIntoViewIfNeeded(); await shot('10_paket');
        const pack = await saved(page.getByRole('button', { name: 'Spremi paket' })), blocks = await page.evaluate(async (b) => { const r = await DucturaPaket.readPackage(new Uint8Array(b)); return r.ok && r.blocks.map((q) => [q.kind, q.data.source?.state?.kind]); }, Array.from(pack.bytes));
        assert.ok(blocks && blocks.filter((b) => b[0] === 'image' && b[1] === 'gen').length >= n, JSON.stringify(blocks));
        // Word nudi odabir odlomaka, pa bilježnica uz slike treba i rečenicu teksta.
        await page.evaluate(() => { editor.insertAdjacentHTML('afterbegin', '<p>Obitelj u tri generacije.</p>'); recordText('typing'); storeDoc(doc); transfer([], doc); }); for (const c of await page.locator('#dialog').getByRole('checkbox').all()) await c.check();
        const word = await saved(page.locator('#dialog').getByRole('button', { name: 'Izvezi DOCX' })); assert.equal(word.bytes.subarray(0, 2).toString(), 'PK'); assert.ok(word.bytes.toString('latin1').match(/word\/media\/[^\0]*?png/g).length >= n);
        await page.evaluate(() => close()); await page.waitForTimeout(400); await shot('9_biljeznica');
      }
    });
    assert.deepEqual(errors.filter((e) => !/namjerno/.test(e)), []); console.log('ok', name);
  } catch (e) { failed++; console.error('PAD', name, e.message.slice(0, 900), errors); await shot('pad').catch(() => {}); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
