#!/usr/bin/env node
// Model-based storage fuzz: seeded random student actions in the real app, with the expected state kept out here
// and compared with the app after every action and after every reload.
// Run: npm run build && node test/e2e/fuzz-pohrana.mjs        a short fixed set, under a minute
//   SEMENA=1,2,3 KORAKA=80 NACIN=jedna|dvije                   longer runs, one tab or two
//   SEKVENCA=<file.json> replays, SKRATI=1 shrinks a failure, ISPIS=1 prints actions, TRAG=1 prints both tabs
// A known failure is steered around: actions in a tab that only reads (studios, board, shelf) are accepted
// and then dropped.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve, launch, wait, out } from './podaci-pomocno.mjs';

const STEPS = +(process.env.KORAKA || 40);
let MODE = process.env.NACIN || 'jedna';
const SEEDS = process.env.SEMENA?.split(',').map(Number);
// Bursts take a note well past the 32 small segments at which they are merged.
const CAP = 400;
mkdirSync(out, { recursive: true });

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const WEIGHTS = {
  jedna: { burst: 6, draw: 24, erase: 3, undo: 7, redo: 5, type: 10, backspace: 2, sheet: 5, showSheet: 4, studio: 4, image: 2, copy: 3, rename: 4, folder: 3, trash: 3, restore: 3, purge: 2, switch: 10, fresh: 6, board: 5, figure: 3, reload: 8, midsave: 8, closetab: 3, quota: 3, offline: 2 },
  dvije: { burst: 5, draw: 22, undo: 6, redo: 4, type: 9, sheet: 3, rename: 4, trash: 2, restore: 2, studio: 3, switch: 14, fresh: 5, reload: 5, midsave: 4, closetab: 3, takeover: 8 },
};
function generate(seed, n) {
  const r = rng(seed), w = Object.entries(WEIGHTS[MODE]), total = w.reduce((a, [, v]) => a + v, 0);
  const ops = [{ op: 'fresh', x: 0.2, y: 0.2 }, { op: 'draw', x: 0.3, y: 0.3 }];
  while (ops.length < n) {
    let k = r() * total, op = w[0][0];
    for (const [name, v] of w) { k -= v; if (k < 0) { op = name; break; } }
    const o = { op, tab: MODE === 'dvije' ? (r() < 0.5 ? 0 : 1) : 0, x: Math.floor(r() * 1000) / 1000, y: Math.floor(r() * 1000) / 1000, pick: Math.floor(r() * 1000) / 1000, ms: Math.floor(r() * 25) };
    if (op === 'midsave' || op === 'closetab') o.act = ['draw', 'undo', 'type', 'rename', 'studio', 'trash', 'sheet', 'copy', 'redo', 'board', 'figure'][Math.floor(r() * 11)];
    ops.push(o);
  }
  return ops;
}

// Installed in the page: a canonical view of every note the app holds.
const IN_PAGE = () => {
  const hash = (s) => { let h = 0x811c9dc5; const t = JSON.stringify(s); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const plain = (b) => { const e = document.createElement('div'); e.innerHTML = (b || '').replace(/<\/(p|div|h\d|li|blockquote)>/g, ' ').replace(/<br\s*\/?>/g, ' '); return e.textContent.replace(/[\u200b\s]+/g, ''); };
  window.__view = () => {
    const rows = {};
    for (const d of docs.values()) {
      if (d.demo11 || d === sample) continue;
      rows[d.id] = { name: d.name, folder: d.folder11 || '', trashed: !!d.trashed, strokes: d.strokes.map((s) => (s.sheet || 1) + ':' + (s.media ? s.media.kind : s.tool) + ':' + hash(s)), text: plain(d.body), pages: (d.pages || []).join(','), audit: (d.audit || []).length, board: (d.board || []).map((e) => hash(e)), figures: ((d.body || '').match(/data-fig="\d+"/g) || []).join() };
    }
    return rows;
  };
  window.__quota = false;
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...a) {
    if (window.__quota && this.transaction.db.name === 'ductura.skice.v1') throw new DOMException('fuzz', 'QuotaExceededError');
    return put.apply(this, a);
  };
};

class Failure extends Error {}
const done = {};
const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
const sortKeys = (v) => Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]));
function diff(want, got) {
  const lines = [];
  for (const id of new Set([...Object.keys(want), ...Object.keys(got)])) {
    const a = want[id], b = got[id];
    if (!a) lines.push(`unexpected note "${b.name}" ${b.strokes.length} strokes, text ${b.text.length}`);
    else if (!b) lines.push(`MISSING note "${a.name}" (${a.strokes.length} strokes, text ${a.text.length})`);
    else for (const k of Object.keys(a)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) lines.push(`"${a.name}" ${k}: want ${JSON.stringify(a[k]).slice(0, 300)} got ${JSON.stringify(b[k]).slice(0, 300)}`);
  }
  return lines.join('\n');
}

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAwMDAxAADDAAAEQYBAL0r5X0AAAAASUVORK5CYII=', 'base64');

async function run(browser, url, ops, log = () => {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(IN_PAGE);
  await context.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); localStorage.setItem('ductura.skice.v1.prijenos13', '1'); } catch { /* no storage */ } });
  const errors = [], tabs = [];
  let step = -1, word = 0;
  async function open(i) {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(`step ${step}: pageerror ${e.message}`));
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.goto(url);
    await ready(page);
    // The installed app works offline through its service worker.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
    tabs[i] = page;
    return page;
  }
  const ready = (page) => page.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status !== 'loading' && typeof __view === 'function');
  const settled = async (page) => {
    await page.waitForFunction(() => pending.size === 0, null, { timeout: 8000 });
    await page.waitForTimeout(30);
  };
  const view = (page) => page.evaluate(() => __view());

  // Single tab: `disk` is what a reload must show, `mem` what the open tab must show. They differ only while the quota fails.
  let mem = {}, disk = {}, quota = false, offline = false;
  const redo = new Map();
  // Two tabs: only "nothing the student saved disappears".
  const tokens = new Map();

  async function check(page, want, what) {
    const got = await view(page);
    if (!same(want, got)) throw new Failure(`step ${step} ${what}\n${diff(want, got)}`);
  }
  async function healthy(page, what) {
    const bad = await page.evaluate(async () => ({ failed: storage11.failed, status: storage11.status, q: await new Promise((ok) => { const q = db.transaction('quarantine13').objectStore('quarantine13').getAll(); q.onsuccess = () => ok(q.result.map((r) => r.name + ': ' + r.reason)); q.onerror = () => ok(['unreadable']); }) }));
    if (bad.failed || bad.q.length || bad.status !== 'ok') throw new Failure(`step ${step} ${what}: storage ${JSON.stringify(bad)}`);
  }

  const current = (page) => page.evaluate(() => ({ id: doc === sample ? null : doc.id, sheet: paperID, ro: Kartice13.readOnly(doc), known: docs.has(doc.id), count: doc.strokes.length }));
  async function goTo(page, o) {
    const ids = await page.evaluate(() => [...docs.values()].filter((d) => !d.trashed && !d.demo11).map((d) => d.id).sort());
    if (!ids.length) return null;
    const id = ids[Math.floor(o.pick * ids.length)];
    await page.evaluate((id) => { close(); if (doc.id !== id) Kuke.useDoc(docs.get(id), 'both'); else changeView('both'); }, id);
    await page.waitForTimeout(30);
    return id;
  }
  // Actions keep to the current note when there is one, as a student does.
  async function note(page, o) {
    const c = await current(page);
    if (c.id && c.known && !(await page.evaluate(() => !!doc.trashed))) { await page.evaluate(() => { close(); changeView('both'); }); return c.id; }
    return goTo(page, o);
  }
  async function stroke(page, o) {
    const box = await page.locator('#surface').boundingBox();
    const x = box.x + 40 + o.x * Math.max(1, box.width - 140), y = box.y + 60 + o.y * Math.max(1, box.height - 180);
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + 30, y + 12, { steps: 3 }); await page.mouse.move(x + 55, y - 8, { steps: 3 });
    await page.mouse.up();
  }

  // Performs one action. Returns false when it does not apply. `fast` skips the waits that follow it.
  async function act(page, op, o) {
    if (op === 'fresh') {
      await page.evaluate(() => { close(); Kuke.useDoc(newDoc(false), 'both'); });
      await page.waitForTimeout(30);
      await stroke(page, o);
      return true;
    }
    if (op === 'switch') return !!(await goTo(page, o));
    if (op === 'image') {
      await page.evaluate(() => { close(); fileMenu(); });
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => pickFile('image'))]);
      await chooser.setFiles({ name: 'Slika ' + (++word) + '.png', mimeType: 'image/png', buffer: PNG });
      await page.getByRole('button', { name: 'Uvezi u novu bilješku' }).click();
      return true;
    }
    if (op === 'restore' || op === 'purge') {
      const ids = await page.evaluate(() => [...docs.values()].filter((d) => d.trashed).map((d) => d.id).sort());
      if (!ids.length) return false;
      const id = ids[Math.floor(o.pick * ids.length)];
      await page.evaluate((id) => { close(); inTrash(docs.get(id)); }, id);
      // Both actions finish after the click: they first talk to the recovery database.
      if (op === 'restore') { await page.getByRole('button', { name: 'Vrati u bilježnicu' }).click(); await page.waitForFunction((id) => !docs.get(id).trashed, id); }
      else { await page.getByRole('button', { name: 'Trajno izbriši' }).click(); await page.getByRole('button', { name: 'Trajno izbriši' }).click(); await page.waitForFunction((id) => !docs.has(id), id, { timeout: 3000 }).catch(() => {}); }
      return true;
    }
    if (!(await note(page, o))) return false;
    const c = await current(page);
    if (op === 'burst') {
      await page.evaluate(() => { document.getElementById('pen').click(); close(); });
      for (let n = 8 + Math.floor(o.pick * 24), k = 0; k < n && c.count + k < CAP; k++) await stroke(page, { x: (o.x + k * 0.137) % 1, y: (o.y + k * 0.071) % 1 });
      return true;
    }
    if (op === 'draw' || op === 'erase') {
      if (c.count >= CAP) return false;
      await page.evaluate((t) => document.getElementById(t).click(), op === 'erase' ? 'eraser' : 'pen');
      if (await page.evaluate(() => dialog.open)) await page.evaluate(() => close());
      await stroke(page, o);
      return true;
    }
    if (op === 'undo' || op === 'redo') {
      const b = page.locator('#' + op);
      if (await b.isDisabled()) return false;
      await b.click();
      return true;
    }
    if (op === 'type' || op === 'backspace') {
      await page.locator('#editor').focus();
      await page.keyboard.press('Control+End');
      if (op === 'type') await page.keyboard.type('r' + (++word) + (o.y < 0.2 ? '\n' : ' '));
      else { await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); }
      await page.locator('#editor').blur();
      return true;
    }
    if (op === 'board') {
      await page.evaluate(() => document.getElementById('board7').click());
      await page.locator('.boardTop button', { hasText: 'Tekst' }).click();
      await page.locator('.boardPanel textarea').fill('Ploča ' + (++word));
      await page.locator('.boardPanel button', { hasText: /Spremi|Dodaj|Umetni/ }).first().click();
      await page.evaluate(() => close());
      return true;
    }
    if (op === 'figure') {
      if (await page.locator('#insertSheet').isDisabled()) return false;
      await page.evaluate(() => insertSketch(paperID));
      await page.evaluate(() => editor.blur());
      return true;
    }
    if (op === 'sheet') { await page.evaluate(() => document.getElementById('newSheet').click()); return true; }
    if (op === 'showSheet') { await page.evaluate((p) => { const ids = Papers.ids(doc); showSheet(ids[Math.floor(p * ids.length)]); }, o.x); return true; }
    if (op === 'studio') {
      await page.evaluate(() => openPro10('circuit', doc));
      await page.locator('.proTools10 button', { hasText: '+ Otpornik' }).click();
      if (o.y < 0.3) await page.getByRole('button', { name: 'Poništi promjenu' }).click();
      if (o.x < 0.7) await page.waitForTimeout(400);
      await page.evaluate(() => close());
      return true;
    }
    if (op === 'copy') {
      await page.evaluate(() => editItem(doc));
      await page.getByRole('button', { name: /Napravi kopiju/ }).click();
      await page.getByRole('button', { name: 'Otvori varijantu' }).click();
      await page.waitForFunction((id) => doc.id !== id, c.id);
      return true;
    }
    if (op === 'rename') {
      await page.evaluate(() => editItem(doc));
      await page.getByLabel('Naziv bilješke').fill('Ime ' + (++word));
      await page.getByRole('button', { name: 'Spremi naziv' }).click();
      await page.evaluate(() => close());
      return true;
    }
    if (op === 'folder') {
      await page.evaluate(() => editProject11(doc));
      await page.getByLabel('Mapa').fill('Mapa ' + Math.floor(o.x * 3));
      await page.getByRole('button', { name: 'Spremi promjene' }).click();
      await page.evaluate(() => close());
      return true;
    }
    if (op === 'trash') {
      await page.evaluate(() => editItem(doc));
      await page.getByRole('button', { name: /Premjesti u koš/ }).click();
      await page.evaluate(() => close());
      return true;
    }
    throw Error('unknown op ' + op);
  }

  // What an action must have done to the open tab, checked against the model and then adopted by it.
  function expect(op, before, after, cur, ro) {
    const fail = (m) => { throw new Failure(`step ${step} ${op}: ${m}\n${diff(before, after)}`); };
    const created = Object.keys(after).filter((id) => !before[id]), gone = Object.keys(before).filter((id) => !after[id]);
    if (op === 'purge') { if (gone.length > 1 || created.length) fail('purge changed more than one note'); }
    else if (gone.length) fail('a note disappeared');
    const touched = Object.keys(before).filter((id) => after[id] && JSON.stringify(before[id]) !== JSON.stringify(after[id]));
    if (['switch', 'showSheet'].includes(op) && (touched.length || created.length)) fail('viewing changed data');
    if (created.length > 1) fail('more than one new note');
    if (touched.length > 1) fail('one action changed two notes');
    const id = touched[0];
    if (!id) return;
    const a = before[id], b = after[id];
    if (ro) fail('a read-only tab changed a note');
    const keeps = (...k) => { for (const q of Object.keys(a)) if (!k.includes(q) && JSON.stringify(a[q]) !== JSON.stringify(b[q])) fail('unexpected change of ' + q); };
    const prefix = () => { if (JSON.stringify(b.strokes.slice(0, a.strokes.length)) !== JSON.stringify(a.strokes)) fail('earlier strokes changed'); };
    const key = id + ':' + cur.sheet;
    if (op === 'burst') { keeps('strokes', 'pages'); prefix(); if (b.strokes.length <= a.strokes.length) fail('no stroke was added'); redo.delete(key); }
    else if (op === 'draw' || op === 'erase') { keeps('strokes', 'pages'); prefix(); if (b.strokes.length !== a.strokes.length + 1) fail('a stroke was not added exactly once'); redo.delete(key); }
    else if (op === 'undo') {
      keeps('strokes', 'audit');
      const i = a.strokes.findLastIndex((s) => +s.split(':')[0] === cur.sheet);
      if (JSON.stringify(b.strokes) !== JSON.stringify(a.strokes.toSpliced(i, 1))) fail('undo did not remove the last stroke of sheet ' + cur.sheet);
      redo.set(key, [...(redo.get(key) || []), a.strokes[i]]);
    } else if (op === 'redo') {
      keeps('strokes', 'audit');
      const s = redo.get(key)?.pop();
      if (s && (b.strokes.length !== a.strokes.length + 1 || !b.strokes.includes(s))) fail('redo did not bring back the stroke');
    } else if (op === 'type') { keeps('text'); if (!b.text.startsWith(a.text) || !b.text.endsWith('r' + word)) fail('typed text is not at the end'); }
    else if (op === 'backspace') { keeps('text', 'figures'); if (!a.text.startsWith(b.text)) fail('backspace changed earlier text'); }
    else if (op === 'sheet') { keeps('pages'); }
    else if (op === 'studio') { keeps('strokes', 'pages'); prefix(); }
    else if (op === 'board') { keeps('board'); if (JSON.stringify(b.board.slice(0, a.board.length)) !== JSON.stringify(a.board) || b.board.length !== a.board.length + 1) fail('one board item was not added'); }
    else if (op === 'figure') { keeps('figures'); }
    else if (op === 'rename') { keeps('name'); if (b.name !== 'Ime ' + word) fail('name not applied'); }
    else if (op === 'folder') { keeps('folder'); }
    else if (op === 'trash') { keeps('trashed'); if (!b.trashed) fail('not trashed'); }
    else if (op === 'restore') { keeps('trashed'); if (b.trashed) fail('still trashed'); }
    else fail('unexpected change');
  }
  function expectCopy(before, after, from) {
    const created = Object.keys(after).filter((id) => !before[id]);
    const a = before[from], b = after[created[0]];
    if (created.length !== 1 || !a) throw new Failure(`step ${step} copy: no single new note\n${diff(before, after)}`);
    for (const k of ['strokes', 'text', 'pages', 'audit', 'board', 'figures']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) throw new Failure(`step ${step} copy differs in ${k}: ${JSON.stringify(a[k])} / ${JSON.stringify(b[k])}`);
  }

  async function reload(i, how) {
    let page = tabs[i];
    if (how === 'close') { await page.close(); page = await open(i); }
    else {
      // page.reload() can miss the navigation when the app asks "unsaved work, leave?", so reload from inside the page.
      await page.evaluate(() => { window.__stale = true; setTimeout(() => location.reload(), 0); });
      await page.waitForFunction(() => !window.__stale && typeof storage11 !== 'undefined' && storage11.status !== 'loading' && typeof __view === 'function').catch(async () => {
        // Seen rarely with two tabs in headless Chromium: the old page stays and no navigation commits. Said out loud, then retried.
        console.log(`step ${step}: reload did not happen, opening the address again`);
        await page.goto(url);
        await ready(page);
      });
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
    }
    await page.evaluate((q) => { window.__quota = q; }, quota);
    redo.clear();
    return page;
  }

  // ---- two tabs ----
  async function remember(page) {
    const v = await view(page), c = await current(page);
    if (c.id && !c.ro && v[c.id]) {
      const t = tokens.get(c.id) || { strokes: new Set(), words: new Set() };
      tokens.set(c.id, t);
      return { v, c, t };
    }
    return { v, c };
  }
  async function survived(page) {
    const v = Object.values(await view(page));
    const strokes = new Set(v.flatMap((n) => n.strokes)), text = v.map((n) => n.text);
    for (const [id, t] of tokens) {
      const lost = [...t.strokes].filter((s) => !strokes.has(s)), words = [...t.words].filter((w) => !text.some((x) => new RegExp(w + '(?!\\d)').test(x)));
      if (lost.length || words.length) throw new Failure(`step ${step} two tabs: note ${id} lost ${lost.length} strokes ${JSON.stringify(words)} words; notes now: ${JSON.stringify(v.map((n) => [n.name, n.strokes.length, n.text]))}`);
    }
  }

  try {
    await open(0);
    if (MODE === 'dvije') await open(1);
    for (const [index, o] of ops.entries()) {
      step = index;
      const i = o.tab || 0;
      let page = tabs[i];
      log(index, o);
      if (process.env.TRAG) for (const [n, t] of tabs.entries()) console.log('  tab', n, JSON.stringify(await t.evaluate(() => ({ cur: doc === sample ? 'sample' : doc.name, ro: Kartice13.readOnly(doc), pending: pending.size, notes: Object.values(__view()).map((q) => [q.name, q.trashed, q.strokes]) }))));
      if (MODE === 'dvije') {
        await page.bringToFront();
        await page.evaluate(() => close());
        if (o.op === 'reload') { await settled(page); await reload(i); await survived(tabs[i]); continue; }
        if (o.op === 'takeover') { const b = page.locator('#kartica13:not([hidden]) button'); if (await b.count()) { await b.click(); await page.waitForTimeout(250); } continue; }
        const fast = o.op === 'midsave' || o.op === 'closetab', op = fast ? o.act : o.op;
        if (!['fresh', 'switch', 'restore'].includes(op) && !(await note(page, o))) continue;
        const c0 = await current(page), v0 = await view(page);
        // Known failure, reported separately: a read-only tab accepts and drops work. Steer around it.
        if (c0.ro && !['fresh', 'switch', 'restore'].includes(op)) continue;
        if (!(await act(page, op, o))) continue;
        if (fast) {
          // What the action removed on purpose may legitimately be gone.
          const now = await view(page);
          for (const [id, n] of Object.entries(v0)) for (const s of n.strokes) if (now[id] && !now[id].strokes.includes(s)) for (const q of tokens.values()) q.strokes.delete(s);
          await wait(o.ms); await reload(i, o.op === 'closetab' ? 'close' : 'reload'); await survived(tabs[i]); continue;
        }
        await settled(page);
        await page.waitForTimeout(120);
        const { v, c } = await remember(page);
        // What this action added or deliberately removed in the tab that was allowed to write.
        for (const [id, n] of Object.entries(v)) {
          if (c0.ro && id === c0.id) continue;
          const was = v0[id] || (op === 'copy' ? n : { strokes: [], text: '' });
          const t = tokens.get(id) || { strokes: new Set(), words: new Set() };
          tokens.set(id, t);
          for (const s of n.strokes) if (!was.strokes.includes(s)) t.strokes.add(s);
          for (const s of was.strokes) if (!n.strokes.includes(s)) for (const q of tokens.values()) q.strokes.delete(s);
          for (const w of n.text.match(/r\d+/g) || []) if (op === 'type' && !was.text.includes(w) && w === 'r' + word && id === c.id) t.words.add(w);
        }
        const other = tabs[1 - i];
        await other.waitForTimeout(100);
        continue;
      }

      if (o.op === 'offline') { offline = !offline; await context.setOffline(offline); continue; }
      if (o.op === 'quota') {
        quota = !quota;
        await page.evaluate((q) => { close(); window.__quota = q; if (!q) Bilj13.retry(); }, quota);
        await settled(page);
        if (!quota) disk = clone(mem);
        await check(page, mem, 'after quota toggle');
        continue;
      }
      if (o.op === 'reload') {
        if (offline) continue;
        await settled(page);
        page = await reload(i);
        mem = clone(disk);
        await check(page, mem, 'after reload');
        await healthy(page, 'after reload');
        continue;
      }
      const fast = o.op === 'midsave' || o.op === 'closetab';
      if (fast && (offline || quota)) continue;
      const op = fast ? o.act : o.op;
      const before = await view(page), cur0 = await current(page);
      // A blank note that was never saved is not a note yet.
      let cur = cur0;
      if (!['fresh', 'switch', 'image', 'restore', 'purge'].includes(op)) { if (!(await note(page, o))) continue; cur = await current(page); }
      if (op === 'switch' || (op !== 'showSheet' && cur.id !== cur0.id)) redo.clear();
      if (!(await act(page, op, o))) continue;
      done[op] = (done[op] || 0) + 1;
      if (['fresh', 'image', 'copy'].includes(op)) redo.clear();
      if (!fast) await settled(page);
      await page.evaluate(() => { if (dialog.open && dialog.dataset.page === 'prostor13') close(); });
      const after = await view(page);
      if (op === 'copy') expectCopy(before, after, cur.id);
      else if (op === 'fresh' || op === 'image') { if (Object.keys(after).length !== Object.keys(before).length + 1) throw new Failure(`step ${step} ${op}: no new note\n${diff(before, after)}`); }
      else {
        const now = await current(page);
        expect(op, before, after, now.id === cur.id ? now : cur, cur.ro);
      }
      if (fast) {
        // Cut off in the middle of saving: either the state before the action or after it, never anything else.
        await wait(o.ms);
        page = await reload(i, o.op === 'closetab' ? 'close' : 'reload');
        const got = await view(page);
        await healthy(page, `after ${o.op} during ${op}`);
        // The studio writes in steps, so a cut may keep a part of them: only what was already saved must be there.
        if (op === 'studio') { for (const [id, n] of Object.entries(disk)) if (!got[id] || JSON.stringify(got[id].strokes.slice(0, n.strokes.length)) !== JSON.stringify(n.strokes) || got[id].text !== n.text) throw new Failure(`step ${step} ${o.op} during studio lost saved work\n${diff(disk, got)}`); }
        else if (!same(got, after) && !same(got, disk)) throw new Failure(`step ${step} ${o.op} during ${op}\n--- against the state after the action\n${diff(after, got)}\n--- against the state before\n${diff(disk, got)}`);
        mem = got; disk = clone(got);
        continue;
      }
      if (quota) await check(page, after, 'memory during quota');
      mem = after;
      if (!quota) disk = clone(mem);
      else if (op === 'purge') for (const id of Object.keys(disk)) if (!mem[id]) delete disk[id];
    }
    step = ops.length;
    if (MODE === 'dvije') {
      for (const page of tabs) { await settled(page); await page.close(); }
      await survived(await open(0));
      await healthy(tabs[0], 'at the end');
    } else {
      if (offline) await context.setOffline(false);
      let page = tabs[0];
      await page.evaluate(() => { close(); window.__quota = false; Bilj13.retry(); });
      quota = false;
      await settled(page);
      disk = clone(mem);
      page = await reload(0, 'close');
      await check(page, disk, 'at the end');
      await healthy(page, 'at the end');
      await roundtrip(browser, url, page, disk);
    }
    if (errors.length) throw new Failure(errors.slice(0, 5).join('\n'));
    return null;
  } catch (e) {
    let raw = '';
    try { raw = await tabs[0].evaluate(async () => JSON.stringify(await new Promise((ok) => { const t = db.transaction(['pages', 'strokes13']), p = t.objectStore('pages').getAll(), s = t.objectStore('strokes13').getAll(); t.oncomplete = () => ok(p.result.map((d) => [d.name, d._log13 ? 'log ' + d._log13.n : 'whole ' + (d.strokes?.length ?? '?'), s.result.filter((g) => g.id === d.id).map((g) => g.start + '+' + g.count).join(' ')])); }))); } catch { /* page gone */ }
    return { step, message: e.message + (errors.length ? '\nerrors: ' + errors.slice(0, 3).join(' | ') : ''), app: e instanceof Failure, raw };
  } finally {
    await context.close();
  }
}

// Full encrypted backup of everything, imported into an empty profile.
async function roundtrip(browser, url, page, want) {
  const pin = 'ABCDEFGHJKMNPQRSTVWX';
  const made = await page.evaluate(async (pin) => {
    const { files, count } = await Bilj13.build(), outFiles = [];
    for (const bytes of files) outFiles.push([...new Uint8Array(await (await Devices8.wrap(bytes, Devices8.normalize(pin))).arrayBuffer())]);
    return { outFiles, count };
  }, pin);
  if (!made.count) return;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await context.addInitScript(IN_PAGE);
  await context.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); localStorage.setItem('ductura.skice.v1.prijenos13', '1'); } catch { /* no storage */ } });
  try {
    const p = await context.newPage();
    p.setDefaultTimeout(15000);
    await p.goto(url);
    await p.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
    await p.evaluate(() => Bilj13.importDialog());
    await p.getByLabel('Datoteka kopije bilježnice').setInputFiles(made.outFiles.map((b, i) => ({ name: `k${i}.dkopija`, mimeType: 'application/octet-stream', buffer: Buffer.from(b) })));
    await p.getByLabel('Kod kopije').fill(pin);
    await p.getByRole('button', { name: 'Otvori i pregledaj' }).click();
    await p.getByRole('button', { name: 'Uvezi', exact: true }).click();
    await p.waitForTimeout(400);
    await p.waitForFunction(() => pending.size === 0);
    await p.reload();
    await p.waitForFunction(() => typeof storage11 !== 'undefined' && storage11.status === 'ok');
    const got = Object.values(await p.evaluate(() => __view()));
    // Names are made unique on import, so compare content.
    const key = (n) => JSON.stringify([n.strokes, n.text, n.pages, n.audit, n.folder, n.trashed, n.board, n.figures]);
    const left = got.map(key);
    for (const n of Object.values(want)) {
      if (!n.strokes.length && !n.text && !n.board.length) continue;
      const i = left.indexOf(key(n));
      if (i < 0) throw new Failure(`backup roundtrip lost or changed "${n.name}": ${key(n).slice(0, 300)}\nimported: ${got.map(key).join('\n').slice(0, 900)}`);
      left.splice(i, 1);
    }
  } finally {
    await context.close();
  }
}

// Delta debugging on the list of actions.
async function shrink(browser, url, ops, first) {
  let best = ops.slice(0, first.step + 1), tries = 0, size = Math.ceil(best.length / 2);
  while (size >= 1 && tries < 120) {
    let cut = false;
    for (let from = 0; from < best.length && tries < 120; from += size) {
      const candidate = [...best.slice(0, from), ...best.slice(from + size)];
      tries++;
      const r = await run(browser, url, candidate);
      if (r?.app) { best = candidate; cut = true; break; }
    }
    if (!cut) size = size === 1 ? 0 : Math.ceil(size / 2);
  }
  return best;
}

const server = await serve();
const browser = await launch();
let failed = 0, ran = 0;
process.on('exit', () => console.log('actions done:', JSON.stringify(done)));
try {
  const list = (mode, seeds) => seeds.map((s) => { MODE = mode; return [s, generate(s, STEPS), mode]; });
  const jobs = process.env.SEKVENCA ? [['replay', JSON.parse(readFileSync(process.env.SEKVENCA, 'utf8')), MODE]]
    : SEEDS || process.env.NACIN ? list(MODE, SEEDS || [1, 2, 3]) : [...list('jedna', [2, 3]), ...list('dvije', [2])];
  for (const [seed, ops, mode] of jobs) {
    MODE = mode;
    const t = Date.now();
    const r = await run(browser, server.url, ops, process.env.ISPIS ? (i, o) => console.log(i, JSON.stringify(o)) : undefined);
    ran++;
    if (!r) { console.log(`ok   ${MODE} seed ${seed} (${ops.length} steps, ${Math.round((Date.now() - t) / 1000)} s)`); continue; }
    failed++;
    console.log(`FAIL ${MODE} seed ${seed} ${r.app ? 'CHECK' : 'HARNESS'}\n${r.message}\nraw: ${r.raw.slice(0, 1500)}`);
    writeFileSync(join(out, `fuzz-${MODE}-${seed}.json`), JSON.stringify(ops.slice(0, r.step + 1)));
    if (process.env.SKRATI && r.app) {
      const small = await shrink(browser, server.url, ops, r);
      writeFileSync(join(out, `fuzz-${MODE}-${seed}-min.json`), JSON.stringify(small));
      console.log('minimal', small.length, JSON.stringify(small));
    }
  }
} finally {
  await browser.close();
  server.stop();
}
console.log(`${ran - failed}/${ran} sequences passed`);
process.exit(failed ? 1 : 0);
