#!/usr/bin/env node
// List s mnogo koraka studija: crta se samo zadnji, a ne svaki redom, i slika je ista kao kad se crta samo on.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/okviri.mjs
import assert from 'node:assert/strict';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(file + '?prikaz=plan'); await waitStorage(page);
const r = await page.evaluate(async () => {
  if (dialog.open) close();
  await Ucitavanje.treba('studiji');
  const real = Media.draw; let drawn = 0; Media.draw = (c, m) => { drawn++; return real(c, m); };
  const note = (steps) => {
    const d = newDoc(false), s = Pro10.get('math').initial();
    d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 4, at: 1, input: 'pen', p: [[-200, -100, 0, 1], [200, 100, 50, 1]] });
    for (let i = 0; i < steps; i++) { s.a = i === steps - 1 ? 2 : -2; d.strokes.push(Pro10.record('math', structuredClone(s), 'Korak', 1)); }
    d.strokes.push({ sheet: 1, tool: 'pen', c: 1, w: 4, at: Date.now() + 1, input: 'pen', p: [[-200, 100, 0, 1], [200, -100, 50, 1]] });
    d.strokes.forEach((q, i) => { q.at = 1000 + i * 100; });
    return d;
  };
  const shown = async (d) => {
    drawn = 0; useDoc(d, 'ink');
    while (completed < d.strokes.length) await new Promise((done) => setTimeout(done, 20));
    return [drawn, surface.toDataURL()];
  };
  const one = await shown(note(1)), many = await shown(note(120));
  drawn = 0; seekTo(timeline.end / 2); const middle = surface.toDataURL(); seekTo(timeline.end);
  return { one: one[0], many: many[0], same: one[1] === many[1], again: surface.toDataURL() === many[1], middle: middle !== many[1], back: drawn };
});
assert.equal(r.same, true, 'slika je ista kao s jednim korakom');
assert.equal(r.again, true, 'ista i nakon premotavanja'); assert.equal(r.middle, true, 'sredina reprodukcije prikazuje raniji korak');
assert.ok(r.many <= r.one, 'raniji koraci se ne crtaju: ' + r.many + ' prema ' + r.one);
assert.ok(r.back <= 6, 'premotavanje ne crta svaki korak: ' + r.back);
assert.deepEqual(errors, []);
// Slika unutar ranijeg koraka učitava se tek kad se taj korak prvi put crta: platno, galerija i sličica moraju se tada iscrtati ponovno.
{
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = [];
  p.setDefaultTimeout(20000); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(file + '?prikaz=plan'); await waitStorage(p);
  const setup = async (kind) => p.evaluate(async (kind) => {
    if (dialog.open) close();
    await Ucitavanje.treba('studiji');
    const pic = (type, colour) => { const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 600, 360); return c.toDataURL(type); };
    const step = (colour) => {
      if (kind === 'code') { const s = Pro10.get('code').initial(); if (colour) s.out = { f: 'radionica.py', ok: true, p: [['s', pic('image/png', colour), '']] }; return s; }
      const s = Pro10.get('anatomy').initial(); s.hide = true; if (colour) { s.layer = 2; s.bg = colour === 'bad' ? 'data:image/jpeg;base64,AAAA' : pic('image/jpeg', colour); } return s;
    };
    const d = newDoc(false), colours = kind === 'bad' ? [null, 'bad', null] : [null, '#ff0000', '#00ff00', null];
    d.name = kind; colours.forEach((c, i) => d.strokes.push({ ...Pro10.record(kind === 'code' ? 'code' : 'anatomy', step(c), 'Korak', 1), at: 1000 + i * 1000 }));
    useDoc(d, 'ink'); window.ends = timeline.parts.map((q) => q.end);
    window.renders = 0;
  }, kind);
  // Točka na listu lijevo od sredine.
  const colour = () => p.evaluate(() => { const g = surface.getContext('2d'), k = surface.width / surface.clientWidth; return Array.from(g.getImageData(surface.width / 2 - 120 * k, surface.height / 2 + 20 * k, 1, 1).data.slice(0, 3)); });
  const near = (got, want) => want.every((v, i) => Math.abs(v - got[i]) < 40);
  for (const kind of ['anatomy', 'code']) {
    await setup(kind); await p.waitForTimeout(800);
    await p.evaluate(() => seekTo(ends[1])); await p.waitForTimeout(800);
    assert.ok(near(await colour(), [255, 0, 0]), kind + ': slika ranijeg koraka ' + await colour());
    // Brzo premotavanje naprijed i natrag, zatim stajanje na drugom.
    await p.evaluate(async () => { for (let i = 0; i < 40; i++) { seekTo(ends[(i * 3) % 4]); await new Promise((r) => setTimeout(r, 5)); } seekTo(ends[2]); });
    await p.waitForTimeout(800);
    assert.ok(near(await colour(), [0, 255, 0]), kind + ': nakon premotavanja ' + await colour());
    await p.evaluate(() => { toEdit(); openSheets(); }); await p.waitForTimeout(500); await p.evaluate(() => close());
  }
  // Galerija i sličica nacrtane prije nego je slika stigla.
  await setup('anatomy'); await p.evaluate(() => { const d = doc; d.strokes.pop(); d.strokes.pop(); useDoc(newDoc(false), 'ink'); window.kept = d; });
  await p.reload(); await waitStorage(p);
  await p.evaluate(async () => { await Ucitavanje.treba('studiji'); });
  const thumb = await p.evaluate(async () => {
    const s = Pro10.get('anatomy').initial(); s.hide = true; s.layer = 2; const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#0000ff'; g.fillRect(0, 0, 600, 360); s.bg = c.toDataURL('image/jpeg');
    const shot = sketchCanvas([Pro10.record('anatomy', s, 'Korak', 1)], 0, 500); document.body.append(shot); await new Promise((r) => setTimeout(r, 800));
    const px = Array.from(shot.getContext('2d').getImageData(shot.width * .25, shot.height * .6, 1, 1).data.slice(0, 3)); shot.remove(); return px;
  });
  assert.ok(near(thumb, [0, 0, 255]), 'sličica se iscrta kad slika stigne: ' + thumb);
  // Slika koja se ne da učitati: ostaje poruka, bez petlje crtanja i bez grešaka.
  await setup('bad'); await p.evaluate(() => { const real = Media.draw; window.drawn = 0; Media.draw = (c, m) => { drawn++; return real(c, m); }; seekTo(ends[1]); });
  await p.waitForTimeout(1500); const n = await p.evaluate(() => drawn); await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => drawn), n, 'nema petlje crtanja'); assert.ok(n <= 6, 'crtanja: ' + n);
  assert.deepEqual(errs, []); console.log('okviri: slike unutar koraka stižu na platno i sličice');
  await p.context().close();
}
await browser.close();
console.log('okviri: crta se samo zadnji korak studija');
