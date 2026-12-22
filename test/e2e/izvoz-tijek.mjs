#!/usr/bin/env node
// Izvoz cijele bilježnice: stvarni postotak, prekid i isti sadržaj kao dosadašnji postupak; datoteku otvara objavljena aplikacija.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/izvoz-tijek.mjs
// OBJAVLJENA=/put/do/ductura-studio.html uvozi u drugu (objavljenu) izgradnju; inače u ovu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { file, launch, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
const open = async (url) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })).newPage(), errors = [];
  page.setDefaultTimeout(60000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url + '?prikaz=plan'); await waitStorage(page); await page.evaluate(() => { if (dialog.open) close(); });
  return { page, errors };
};
const { page, errors } = await open(file);
await page.evaluate(async () => {
  const note = (name, n) => {
    const d = newDoc(false); d.name = name; d.body = '<p>Čćžšđ ' + name + '</p>'; d.edits = [{ at: 1000, pos: 0, del: 0, add: d.body, kind: 'typing' }];
    for (let i = 0; i < n; i++) d.strokes.push({ sheet: 1 + (i % 3), tool: 'pen', c: i % 3, w: 3.3, at: 2000 + i, input: 'pen', p: [[i % 200, -i % 90, 0, 1], [i % 180, i % 70, 12, 0.8]] });
    docs.set(d.id, d); storeDoc(d, false); return d;
  };
  note('Veliki', 4000); note('Srednji', 900); const t = note('U košu', 5); t.trashed = 123; t.pinned = true; storeDoc(t, false);
  const b = note('Platno', 2); b.board = [{ id: 'a', op: 'add', at: 5, item: { kind: 'text', x: 0, y: 0, w: 10, h: 10, r: 0, k: 1, text: 'Ćirilo' } }]; storeDoc(b, false);
  await Ucitavanje.treba('veza');
});
const status = () => page.locator('#contents [role=status]').innerText();
// Prekid: ništa se ne nudi za spremanje, a sljedeći izvoz radi.
await page.evaluate(() => { window.percents = []; new MutationObserver(() => { const m = /(\d+) %/.exec(document.querySelector('#contents [role=status]')?.textContent || ''); if (m) percents.push(+m[1]); }).observe(document.getElementById('dialog'), { subtree: true, childList: true, characterData: true }); Bilj13.exportAll(); });
await page.locator('#dialog').getByRole('button', { name: 'Prekini izvoz' }).click();
assert.match(await status(), /prekinut/);
await page.waitForTimeout(1500);
assert.match(await status(), /prekinut/); assert.equal(await page.locator('#dialog').getByRole('button', { name: /^Izvezi/ }).count(), 0);
await page.evaluate(() => { percents.length = 0; Bilj13.exportAll(); });
const save = page.locator('#dialog').getByRole('button', { name: 'Izvezi šifriranu kopiju' }); await save.waitFor();
assert.equal(await page.locator('#dialog').getByRole('button', { name: 'Prekini izvoz' }).count(), 0);
const percents = await page.evaluate(() => window.percents);
assert.ok(percents.length >= 4 && percents.every((v, i) => v >= 0 && v <= 100 && (!i || v >= percents[i - 1])), 'postotak raste: ' + percents);
await page.locator('#dialog').getByRole('button', { name: 'Prikaži kod' }).click();
const pin = (await page.locator('#dialog output.secret8').innerText()).replace(/\W/g, '');
const [dl] = await Promise.all([page.waitForEvent('download'), save.click()]), bytes = readFileSync(await dl.path());
// Isti sadržaj kao da ga slaže dosadašnji postupak na glavnoj niti (osim vremena izvoza).
const [made, expected] = await page.evaluate(async ([b, code]) => {
  const clear = new TextDecoder().decode(await decrypt7(new Uint8Array(b).buffer, Devices8.normalize(code)));
  const rows = [];
  for (const d of [...docs.values()].filter((q) => !q.demo11 && q !== sample)) {
    if (!d.strokes.length && !d.body && !d.board?.length && !d.edits?.length) continue;
    const data = payload(d);
    rows.push(JSON.stringify({ format: 'ductura-note-3', data, sha256: await digest(JSON.stringify(data)), proof: await proof7(data), meta: { id: d.id, trashed: d.trashed || undefined, pinned: d.pinned || undefined, last: d.last } }));
  }
  const get = (n) => localStorage.getItem('ductura.skice.v1.' + n), at = JSON.parse(clear).exportedAt;
  return [clear, '{"format":"ductura-notebook-1","exportedAt":' + JSON.stringify(at) + ',"part":1,"parts":1,"settings":' + JSON.stringify(get('settings')) + ',"dirs":' + JSON.stringify(get('dirs11')) + ',"notes":[' + rows.join(',') + ']}'];
}, [[...bytes], pin]);
assert.equal(made.length, expected.length); assert.ok(made === expected, 'sadržaj kopije');
const other = await open(process.env.OBJAVLJENA ? pathToFileURL(process.env.OBJAVLJENA).href : file);
// Isti put kojim objavljena aplikacija uvozi kopiju: otključavanje, čitanje i provjera svakog zapisa (otisak i lanac).
const result = await other.page.evaluate(async ([b, code]) => {
  const clear = await decrypt7(new Uint8Array(b).buffer, Devices8.normalize(code));
  const parsed = await Radnik13.parse(new TextDecoder('utf-8', { fatal: true }).decode(clear)), names = [];
  for (const [i, entry] of parsed.imported.notes.entries()) names.push((await Bilj13.docFrom(entry, parsed.checks[i]), entry.data.name));
  return names.sort();
}, [[...bytes], pin]);
assert.deepEqual(result, ['Platno', 'Srednji', 'U košu', 'Veliki'].sort(), 'svi zapisi prolaze provjeru otiska i lanca');
assert.deepEqual(errors, []); assert.deepEqual(other.errors, []);
// Kvar Workera ili prekid u bilo kojoj fazi razmjene: izvoz uvijek završi, gotovom datotekom ili porukom, nikad ne stoji.
{
  const { page, errors } = await open(file);
  await page.evaluate(() => {
    for (const [name, n] of [['Prvi', 700], ['Drugi', 700]]) {
      const d = newDoc(false); d.name = name;
      for (let i = 0; i < n; i++) d.strokes.push({ sheet: 1, tool: 'pen', c: 0, w: 3, at: 2000 + i, input: 'pen', p: [[i % 200, i % 90, 0, 1], [i % 180, i % 70, 12, 1]] });
      docs.set(d.id, d); storeDoc(d, false);
    }
    const Real = window.Worker; window.plan = null;
    window.Worker = class {
      constructor(url) {
        this.real = new Real(url);
        this.real.onmessage = (e) => this.onmessage?.(e); this.real.onerror = (e) => this.onerror?.(e);
        if (plan?.at === 'load') setTimeout(() => this.onerror?.(new Event('error')));
      }
      postMessage(m) {
        if (plan && m?.t === plan.at) {
          const how = plan.how; plan = plan.once ? null : plan;
          if (how === 'cancel') { setTimeout(() => [...document.querySelectorAll('#dialog button')].find((b) => b.textContent === 'Prekini izvoz')?.click()); if (m.t !== 'strokes') return; }
          if (how === 'throw') throw new DOMException('nope', 'DataCloneError');
          if (how === 'error') { this.dead = true; setTimeout(() => this.onerror?.(new Event('error'))); return; }
          if (how === 'messageerror') { this.dead = true; setTimeout(() => this.onmessageerror?.(new Event('messageerror'))); return; }
          if (how === 'reply') { this.dead = true; setTimeout(() => this.onmessage?.({ data: { t: 'error', message: 'kvar' } })); return; }
        }
        if (!this.dead) this.real.postMessage(m);
      }
      terminate() { this.dead = true; this.real.terminate(); }
    };
  });
  const stages = ['note', 'strokes', 'seal', 'join'];
  const run = async (plan) => {
    await page.evaluate((plan) => { window.plan = plan; Bilj13.exportAll(); }, plan);
    await page.waitForFunction(() => /Spremno|prekinut|nije/.test(document.querySelector('#contents [role=status]')?.textContent || ''), null, { timeout: 20000 })
      .catch(async () => { throw Error(JSON.stringify(plan) + ' stoji na: ' + await page.locator('#contents [role=status]').innerText()); });
    return page.locator('#contents [role=status]').innerText();
  };
  for (const at of ['load', ...stages]) for (const how of at === 'load' ? ['error'] : ['error', 'messageerror', 'reply', 'throw']) {
    assert.match(await run({ at, how, once: true }), /^Spremno · \d+ radova/, at + ' ' + how);
  }
  for (const at of stages) {
    assert.match(await run({ at, how: 'cancel', once: true }), /prekinut/, 'prekid: ' + at);
    await page.waitForTimeout(800);
    assert.match(await page.locator('#contents [role=status]').innerText(), /prekinut/, 'prekid ostaje: ' + at);
    assert.equal(await page.locator('#dialog').getByRole('button', { name: /^Izvezi/ }).count(), 0, at);
  }
  // Bez SHA-256 nema kopije s praznim otiscima.
  await page.evaluate(() => { window.plan = { at: 'load', how: 'error' }; Object.defineProperty(crypto, 'subtle', { configurable: true, value: undefined }); });
  assert.match(await run({ at: 'load', how: 'error' }), /nije/);
  assert.equal(await page.locator('#dialog').getByRole('button', { name: /^Izvezi/ }).count(), 0);
  assert.deepEqual(errors, []); console.log('izvoz-tijek: kvarovi i prekidi u svakoj fazi');
  await page.context().close();
}
await browser.close();
console.log('izvoz-tijek: postotak, prekid i sadržaj provjereni' + (process.env.OBJAVLJENA ? ' (uvoz u objavljenu)' : ''));
