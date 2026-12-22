#!/usr/bin/env node
// Studio Matematika u pregledniku: unos funkcije, pomicanje i zumiranje prstima, račun, matrice, izvoz i stari zapis.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/matematika.mjs
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const errors = [];
for (const [width, height, hasTouch] of [[1280, 900, false], [390, 844, true], [320, 640, true]]) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch, acceptDownloads: true })).newPage();
  page.on('pageerror', (e) => errors.push(width + ': ' + e.stack));
  await page.goto(pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href);
  await page.waitForFunction(() => typeof startPro10 === 'function');
  await page.evaluate(() => startPro10('math'));
  const field = (name) => page.getByRole('textbox', { name, exact: true }), result = page.locator('.mat14result'), canvas = page.locator('.proView10 canvas');
  await field('Izraz f').waitFor();
  const saved = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'math').at(-1).media.state.racun);
  const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (f(await saved())) return; await page.waitForTimeout(50); } assert.fail(what + ': ' + JSON.stringify(await saved())); };
  const tight = async (what) => assert.ok(await page.evaluate(() => { const d = document.getElementById('dialog'); return d.scrollWidth <= d.clientWidth; }), `${width}: vodoravni pomak, ${what}`);

  await field('Izraz f').fill('0,5x^2 - 2x*');
  assert.match(await page.locator('.mat14error').first().textContent(), /znak/, 'poruka s mjestom pogreške');
  await field('Izraz f').fill('0,5x^2 - 2x'); await field('Izraz f').blur();
  assert.equal(await page.locator('.mat14error').first().textContent(), '');
  await until((r) => r.fns[0].s === '0,5x^2 - 2x' && r.par.length === 0, 'izraz nije spremljen');
  await field('x').fill('4'); await field('x').blur();
  assert.match(await result.innerText(), /Tangenta/);
  await tight('graf');

  // g = f'(x) prati promjenu funkcije f: na mjestu (2; 1) nove derivacije x − 1 mora biti krivulja boje g
  const gold = () => page.evaluate(() => { const c = document.querySelector('.proView10 canvas'), d = c.getContext('2d').getImageData(720 - 6, 300 - 6, 12, 12).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 160 && d[i + 2] < 170) n++; return n; });
  await page.getByLabel('Račun za f').selectOption({ label: 'Limes' }); await field('x teži u').fill('-9');
  await field('Izraz f').fill('tg(x)/2'); await field('Izraz f').blur(); await page.waitForTimeout(300); assert.equal(await gold(), 0);
  await field('Izraz f').fill('0,5x^2 - x'); await field('Izraz f').blur(); await page.waitForTimeout(300); assert.ok(await gold() > 5, 'g je derivacija nove funkcije');
  await field('Izraz f').fill('0,5x^2 - 2x'); await field('Izraz f').blur();

  // ispitivanje funkcije i integral
  await page.getByLabel('Račun za f').selectOption({ label: 'Ispitivanje funkcije' });
  await page.waitForFunction(() => /lokalni minimum/.test(document.querySelector('.mat14result').innerText));
  assert.match(await result.innerText(), /\(2; −2\)/);
  await page.getByLabel('Račun za f').selectOption({ label: 'Određeni integral' });
  await field('od').fill('0'); await field('do').fill('4'); await field('do').blur();
  assert.match(await result.innerText(), /5,33333333/, '∫ od 0 do 4 iznosi −16/3');

  // pol nije nultočka: popis, oznake na grafu, gumb Nultočka i sjecišta
  const canvasText = async (f) => { await page.evaluate(() => { const p = CanvasRenderingContext2D.prototype; window.drawn = []; p.plainText ??= p.fillText; p.fillText = function (t, ...a) { window.drawn.push(t); return this.plainText(t, ...a); }; }); await f(); await page.waitForTimeout(300); return page.evaluate(() => { const p = CanvasRenderingContext2D.prototype; p.fillText = p.plainText; return window.drawn; }); };
  const parabola = (await saved()).fns[0].s;
  await page.getByLabel('Račun za f').selectOption({ label: 'Ispitivanje funkcije' });
  const marks = await canvasText(async () => { await field('Izraz f').fill('(x+1)/(5x-3)'); await field('Izraz f').blur(); await page.waitForFunction(() => /x = 3\/5/.test(document.querySelector('.mat14result').innerText)); });
  assert.match(await result.innerText(), /Nultočke\s+−1\s+Ekstremi/, 'popis nultočki');
  assert.ok(marks.includes('x = −1') && !marks.includes('x = 0,6'), 'oznake na grafu: ' + marks.join(' | '));
  await field('Izraz f').fill('(x^2+5x-5)/(-3x-5)'); await field('Izraz f').blur();
  await page.waitForFunction(() => /y = −\(1\/3\)x − 10\/9 \(desno\)[\s\S]*y = −\(1\/3\)x − 10\/9 \(lijevo\)/.test(document.querySelector('.mat14result').innerText));
  await field('Izraz f').fill('-7x+1/2-4/(x-100000)'); await field('Izraz f').blur(); // daleki pol ne pomiče odsječak
  await page.waitForFunction(() => /y = −7x \+ 1\/2 \(desno\)[\s\S]*y = −7x \+ 1\/2 \(lijevo\)/.test(document.querySelector('.mat14result').innerText));
  await field('Izraz f').fill('x/10^30+1'); await field('Izraz f').blur();
  await page.waitForFunction(() => /y ≈ \(1 · 10⁻³⁰\)x \+ 1 \(desno\)/.test(document.querySelector('.mat14result').innerText));
  await field('Izraz f').fill('279841x^4+5110140x^3+34993350x^2+106501500x+121550625'); await field('Izraz f').blur(); // (23x+105)^4
  await page.waitForFunction(() => /Nultočke\s+−105\/23 ≈ −4,56522\s+Ekstremi/.test(document.querySelector('.mat14result').innerText));
  await field('Izraz f').fill('3x-7,0000000000003'); await field('Izraz f').blur();
  await page.waitForFunction(() => /Nultočke\s+≈ 2,33333\s+Ekstremi/.test(document.querySelector('.mat14result').innerText));
  await field('Izraz f').fill('(x+1)/(5x-3)'); await field('Izraz f').blur();
  await page.getByLabel('Račun za f').selectOption({ label: 'Točka i tangenta' });
  for (const start of ['-5', '0']) { await field('x').fill(start); await field('x').blur(); await page.getByRole('button', { name: 'Nultočka', exact: true }).click(); await until((r) => r.x === -1, 'gumb Nultočka'); }
  await field('x').fill('1e-3'); await field('x').blur();
  await page.getByText(/x = 1e-3 nije pročitan/).waitFor();
  await field('x').fill('-1'); await field('x').blur();
  const second = (await saved()).fns[1].s; await field('Izraz g').fill('2'); await field('Izraz g').blur();
  await page.getByLabel('Račun za f').selectOption({ label: 'Sjecišta grafova' });
  await page.waitForFunction(() => /\(7\/9 ≈ 0,777778; 2\)/.test(document.querySelector('.mat14result').innerText));
  assert.doesNotMatch(await result.innerText(), /3\/5|· 10/, 'pol nije sjecište');
  await field('Izraz g').fill(second); await field('Izraz g').blur(); await field('Izraz f').fill(parabola); await field('Izraz f').blur();
  await page.getByLabel('Račun za f').selectOption({ label: 'Određeni integral' });

  // povlačenje pomiče graf, kotačić ili dva prsta mijenjaju mjerilo, poništavanje vraća
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 4, before = (await saved()).view;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + box.width / 10, y, { steps: 4 }); await page.mouse.up();
  await until((r) => Math.abs(r.view[0] - before[0] + 2) < .2, 'povlačenje za desetinu širine pomiče za 2 jedinice');
  const wide = (r) => r.view[1] - r.view[0];
  if (hasTouch) {
    const cdp = await page.context().newCDPSession(page), send = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] : [] });
    await send('touchStart', 30); await send('touchMove', 45); await send('touchMove', 60); await send('touchEnd');
    await until((r) => Math.abs(wide(r) - 10) < 1, 'dvostruki razmak prstiju dvostruko uvećava');
  } else {
    await page.mouse.wheel(0, -60);
    await until((r) => wide(r) < 17, 'kotačić uvećava');
  }
  await page.getByRole('button', { name: 'Poništi promjenu' }).click();
  await until((r) => Math.abs(wide(r) - 20) < 1e-6, 'poništavanje vraća mjerilo');

  // znakovi za mobitel, klizač
  await field('Izraz f').fill('a'); await page.getByRole('button', { name: 'sin', exact: true }).click(); await page.keyboard.type('x)');
  assert.equal(await field('Izraz f').inputValue(), 'asin(x)');
  await field('Izraz f').fill('k sin(x)'); await field('Izraz f').blur();
  await field('Vrijednost k').fill('2,5'); await field('Vrijednost k').blur();
  await until((r) => r.par.length === 1 && r.par[0].n === 'k' && r.par[0].v === 2.5, 'klizač');

  // izvoz
  const grab = async (name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name, exact: true }).click()]); return [d.suggestedFilename(), readFileSync(await d.path())]; };
  const [pngName, png] = await grab('Izvezi PNG');
  assert.equal(pngName, 'Graf.png'); assert.equal(png.readUInt32BE(16), 2400);
  const [, tex] = await grab('Spremi .tex'); assert.match(tex.toString(), /f\(x\) = k.*\\sin\(x\)/);

  // matrice: zadani sustav, koraci, sustav bez rješenja
  await page.getByRole('button', { name: 'Matrice i sustavi' }).click();
  assert.match(await result.innerText(), /Jedinstveno rješenje/);
  await page.getByRole('button', { name: 'Sljedeći korak' }).click();
  await until((r) => r.tab === 1 && r.mat.step === 1, 'korak');
  await tight('matrice');
  for (const [i, row] of [['1', '1', '1'], ['2', '2', '2'], ['1', '0', '1']].entries()) for (const [j, v] of row.entries()) await field(`A, redak ${i + 1}, stupac ${j + 1}`).fill(v);
  await field('b, redak 2').fill('7'); await field('b, redak 2').blur();
  assert.match(await result.innerText(), /Sustav nema rješenja/);

  // zapis prve inačice: isto sučelje i ista slika, prelazak tek na zahtjev
  await page.evaluate(() => { close(); const d = studioSheet('math'); d.name = 'Stari graf'; useDoc(d, 'ink'); openPro10('math', d, { a: 1, b: 0, c: -4, fn: 0, ink: [], x: 3 }); });
  await page.getByLabel('Koeficijent a').waitFor();
  assert.equal(await page.locator('.mat14tabs').count(), 0);
  await page.getByRole('button', { name: 'Otvori u novom računu' }).click();
  await field('Izraz f').waitFor();
  await until((r) => r?.par.length === 3 && r.x === 3, 'pretvoreni zapis');
  assert.equal(await result.locator('[aria-label="y = 6x − 13"]').count(), 1, 'tangenta na x² − 4 u x = 3');
  await page.getByRole('button', { name: 'Poništi promjenu' }).click();
  await page.getByLabel('Koeficijent a').waitFor();
  console.log('ok', width, height);
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
