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
// Koraci sa slikom unutar crteža crtaju se pri otvaranju kao i prije, pa su slike učitane kad se do njih premota.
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
  // Galerija s listovima sa slikama, otvorena i zatvorena mnogo puta, ne zadržava platna.
  const kept = await p.evaluate(async () => {
    const d = newDoc(false);
    for (let n = 1; n <= 6; n++) { const s = Pro10.get('anatomy').initial(); s.layer = 2; const c = document.createElement('canvas'); c.width = 40; c.height = 24; c.getContext('2d').fillRect(0, 0, n * 5, 24); s.bg = c.toDataURL('image/jpeg'); d.strokes.push(Pro10.record('anatomy', s, 'Korak', n)); }
    useDoc(d, 'ink');
    const refs = [], make = document.createElement.bind(document);
    document.createElement = (name, ...a) => { const el = make(name, ...a); if (name === 'canvas') refs.push(new WeakRef(el)); return el; };
    for (let i = 0; i < 40; i++) { // zatvara se čim je nacrtan bar jedan novi list
      const before = refs.length; openSheets(); for (let k = 0; k < 120 && refs.length === before; k++) await new Promise(requestAnimationFrame); close();
    }
    window.refs = refs; return refs.length;
  });
  const cdp = await p.context().newCDPSession(p);
  for (let i = 0; i < 4; i++) { await cdp.send('HeapProfiler.collectGarbage'); await p.waitForTimeout(100); }
  const alive = await p.evaluate(() => refs.filter((r) => r.deref()).length);
  assert.ok(kept >= 40 && alive <= 20, 'platna nakon zatvaranja: ' + alive + ' od ' + kept);
  // Više slika nego što predmemorija drži: crtanje se zaustavi.
  await p.evaluate(() => {
    const d = newDoc(false);
    for (let i = 0; i < 75; i++) { const s = Pro10.get('code').initial(), c = document.createElement('canvas'); c.width = 30; c.height = 18; const g = c.getContext('2d'); g.fillStyle = 'rgb(' + i * 3 + ',0,0)'; g.fillRect(0, 0, 30, 18); s.out = { f: 'radionica.py', ok: true, p: [['s', c.toDataURL('image/png'), '']] }; d.strokes.push(Pro10.record('code', s, 'Korak', 1)); }
    d.strokes.forEach((q, i) => { q.at = 1000 + i * 100; });
    const real = Media.draw; window.drawn = 0; Media.draw = (c, m) => { drawn++; return real(c, m); }; useDoc(d, 'ink');
  });
  await p.waitForTimeout(2500); const many = await p.evaluate(() => drawn); await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => drawn), many, 'crtanje staje'); assert.ok(many <= 160, 'crtanja: ' + many);
  // Isto s likovima svih tih listova u tekstu.
  await p.evaluate(() => {
    const d = newDoc(false);
    for (let n = 1; n <= 65; n++) { const s = Pro10.get('code').initial(), c = document.createElement('canvas'); c.width = 30; c.height = 18; const g = c.getContext('2d'); g.fillStyle = 'rgb(0,' + n * 3 + ',0)'; g.fillRect(0, 0, 30, 18); s.out = { f: 'radionica.py', ok: true, p: [['s', c.toDataURL('image/png'), '']] }; d.strokes.push({ ...Pro10.record('code', s, 'Korak', n), at: 1000 + n }); }
    d.body = Array.from({ length: 65 }, (_, i) => Draft.figure(i + 1)).join('<br>'); window.drawn = 0; useDoc(d, 'both');
  });
  await p.waitForTimeout(4000); const shown = await p.evaluate(() => drawn); await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => drawn), shown, 'likovi u tekstu: crtanje staje');
  // Izvoz faze u kojoj je slika zadnja: čeka se slika, i kad list u ovoj kartici još nije bio crtan.
  for (const kind of ['anatomy', 'code']) {
    const got = await p.evaluate(async (kind) => {
      await Ucitavanje.treba('studiji', 'pregled');
      const c = document.createElement('canvas'); c.width = 600; c.height = 360; const g = c.getContext('2d'); g.fillStyle = kind === 'code' ? '#00ff00' : '#ff0000'; g.fillRect(0, 0, 600, 360);
      const id = kind === 'code' ? 'code' : 'anatomy', plain = Pro10.get(id).initial(), photo = Pro10.get(id).initial();
      if (id === 'code') photo.out = { f: 'radionica.py', ok: true, p: [['s', c.toDataURL('image/png'), '']] }; else { photo.hide = true; photo.layer = 2; photo.bg = c.toDataURL('image/jpeg', .91); }
      const d = newDoc(false); d.strokes.push({ ...Pro10.record(id, plain, 'Korak', 1), at: 1000 }, { ...Pro10.record(id, photo, 'Korak', 1), at: 2000 });
      const img = new Image(); img.src = await Curate10.choices(d).find((r) => r.name === 'Skica 1').get(); await img.decode();
      const out = document.createElement('canvas'); out.width = img.width; out.height = img.height; const o = out.getContext('2d'); o.drawImage(img, 0, 0);
      return Array.from(o.getImageData(out.width * .25, out.height * .6, 1, 1).data.slice(0, 3));
    }, kind);
    assert.ok(near(got, kind === 'code' ? [0, 255, 0] : [255, 0, 0]), kind + ': izvezena faza ' + got);
  }
  // Oštećena slika ne prekida izvoz skice.
  assert.match(await p.evaluate(async () => {
    const d = newDoc(false), s = Pro10.get('anatomy').initial(); s.layer = 2; s.bg = 'data:image/jpeg;base64,AAAA'; d.strokes.push({ ...Pro10.record('anatomy', s, 'Korak', 1), at: 1000 });
    return Curate10.choices(d).find((r) => r.name === 'Skica 1').get();
  }), /^data:image\/png/);
  // Slika koja se ne da učitati: ostaje poruka, bez petlje crtanja i bez grešaka.
  await setup('bad'); await p.evaluate(() => { const real = Media.draw; window.drawn = 0; Media.draw = (c, m) => { drawn++; return real(c, m); }; seekTo(ends[1]); });
  await p.waitForTimeout(1500); const n = await p.evaluate(() => drawn); await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => drawn), n, 'nema petlje crtanja'); assert.ok(n <= 6, 'crtanja: ' + n);
  assert.deepEqual(errs, []); console.log('okviri: slike ranijih koraka učitane su pri otvaranju, platna se oslobađaju, crtanje staje');
  await p.context().close();
}
await browser.close();
console.log('okviri: crta se samo zadnji korak studija');
