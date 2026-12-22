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
await browser.close();
console.log('okviri: crta se samo zadnji korak studija');
