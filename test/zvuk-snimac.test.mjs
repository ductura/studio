// P-089: snimanje u lažnoj okolini (sat, mikrofon, snimač i pohrana), bez preglednika. Pravi MediaRecorder provjerava test/e2e/zvuk.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const module = { exports: {} };
vm.runInNewContext(readFileSync(new URL('../src/js/zvuksnimac.js', import.meta.url), 'utf8'), { module, crypto: webcrypto, Promise, Math, Error });
const { create, SLICE, PART_MS } = module.exports;
const mirno = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); for (let i = 0; i < 40; i++) await Promise.resolve(); };

function okolina(extra = {}) {
  const w = { wall: 1_800_000_000_000, mono: 5000, recorders: [], tracks: [], snimke: new Map(), dijelovi: new Map(), komadi: new Map(), free: null, kvar: false, mikrofona: 0 };
  class Recorder {
    constructor(stream, o) { this.mimeType = o.mimeType; this.state = 'inactive'; this.stream = stream; w.recorders.push(this); }
    start() { this.state = 'recording'; this.onstart(); }
    komad(n = 100) { this.ondataavailable({ data: new Blob([new Uint8Array(n)]) }); }
    requestData() { this.komad(10); }
    stop() { this.state = 'inactive'; queueMicrotask(() => { this.komad(20); this.onstop(); }); }
  }
  const nema = () => Object.assign(Error('gone'), { gone: true }); // redak snimke je obrisala druga kartica
  const store = {
    saveRec: async (r) => { if (w.kvar) throw Error('kvota'); w.snimke.set(r.id, r); },
    updateRec: async (r) => { if (w.kvar) throw Error('kvota'); if (!w.snimke.has(r.id)) throw nema(); w.snimke.set(r.id, r); },
    addChunk: async (p, n, data) => { if (w.kvar) throw Error('kvota'); if (!w.snimke.has(p.rec)) throw nema(); w.dijelovi.set(p.n, p); w.komadi.set(p.n + ':' + n, data.byteLength); },
    remove: async (id) => { w.snimke.delete(id); },
  };
  const env = {
    now: () => w.wall, mono: () => w.mono, Recorder, store, mime: () => 'audio/webm', free: async () => w.free, visible: () => true, wait: () => new Promise(() => {}),
    microphone: async () => { w.mikrofona++; const t = { readyState: 'live', muted: false, stop() { this.readyState = 'ended'; } }; w.tracks.push(t); return { getTracks: () => [t] }; }, ...extra,
  };
  const r = create(env);
  const prodi = async (ms, komadi = true) => { for (let i = 0; i < ms; i += SLICE) { const d = Math.min(SLICE, ms - i); w.wall += d; w.mono += d; if (komadi) w.recorders.at(-1).komad(); await mirno(); } };
  return { w, r, prodi, parts: () => [...w.dijelovi.values()].sort((a, b) => a.n - b.n), doc: { id: 'rad', name: 'Predavanje' } };
}

test('svaki komad je u pohrani čim stigne, a dio pamti početak i kraj po satu', async () => {
  const { w, r, prodi, parts, doc } = okolina();
  assert.equal(await r.start(doc), true);
  const t0 = w.wall;
  await prodi(9000);
  assert.equal(w.komadi.size, 3);
  assert.deepEqual([w.snimke.size, [...w.snimke.values()][0].state, [...w.snimke.values()][0].note], [1, 'snima', 'rad']);
  assert.deepEqual([parts()[0].start, parts()[0].sure, parts()[0].end, parts()[0].count, parts()[0].bytes], [t0, t0 + 9000, t0 + 9000, 3, 300]);
  assert.equal(await r.stop(), true);
  assert.equal([...w.snimke.values()][0].state, 'gotova');
  assert.equal(w.komadi.size, 4, 'i zadnji komad, poslan pri zaustavljanju');
  assert.equal(w.tracks[0].readyState, 'ended', 'mikrofon je otpušten');
  assert.equal(r.status().phase, 'mir');
});

test('stanka javlja ima li zvuka samo u memoriji', async () => {
  const { w, r, prodi, doc } = okolina();
  await r.start(doc); await prodi(3000);
  assert.equal(r.status().memory, true, 'snimač drži zadnje sekunde');
  w.kvar = true; r.pause(); await mirno();
  assert.deepEqual([r.status().phase, r.status().memory, r.status().full], ['stanka', true, true]);
  w.kvar = false; await r.retry(); await mirno();
  assert.deepEqual([r.status().phase, r.status().memory, r.status().full], ['stanka', false, false]);
});

test('stanka gasi mikrofon; nastavak je novi dio s vlastitim početkom', async () => {
  const { w, r, prodi, parts, doc } = okolina();
  await r.start(doc); await prodi(6000); r.pause(); await mirno();
  assert.equal(w.tracks[0].readyState, 'ended');
  w.wall += 60000; w.mono += 60000;
  assert.equal(r.status().ms, 6000, 'stanka se ne broji');
  await r.resume(); const t1 = w.wall; await prodi(3000); await r.stop();
  assert.deepEqual(parts().map((p) => [p.n, p.start]), [[0, t1 - 66000], [1, t1]]);
  assert.equal(parts()[0].end, t1 - 60000);
});

test('duga snimka dijeli se na dijelove bez praznine po satu', async () => {
  const { r, prodi, parts, doc } = okolina();
  await r.start(doc); await prodi(PART_MS + 6000); await r.stop();
  assert.equal(parts().length, 2);
  assert.equal(parts()[1].start, parts()[0].end);
});

test('puna pohrana: snimanje ide dalje u memoriju, a kad se oslobodi mjesto sve se upiše redom', async () => {
  const { w, r, prodi, parts, doc } = okolina();
  await r.start(doc); await prodi(3000);
  w.free = 1e6; w.kvar = true; await prodi(9000);
  assert.deepEqual([r.status().phase, r.status().full, r.status().queued, w.komadi.size], ['snima', true, 300, 1]);
  assert.equal(await r.stop(), false);
  assert.deepEqual([r.status().phase, r.unsaved().length], ['nespremljeno', 4]);
  w.free = null; w.kvar = false;
  assert.equal(await r.retry(), true);
  assert.equal(w.komadi.size, 5); assert.equal(parts()[0].count, 5); assert.equal(parts()[0].bytes, 420);
  assert.equal([...w.snimke.values()][0].state, 'gotova');
});

test('malo slobodnog mjesta: zvuk staje prije nego bilješke ostanu bez njega', async () => {
  const { w, r, prodi, doc } = okolina();
  w.free = 10e6; await r.start(doc); await prodi(3000);
  assert.equal(w.komadi.size, 0); assert.equal(r.status().full, true);
});

test('prekid mikrofona (poziv, zaključan zaslon): dio se zatvara, a povratak otvara novi', async () => {
  const { w, r, prodi, parts, doc } = okolina();
  await r.start(doc); await prodi(3000); const kraj = w.wall;
  w.tracks[0].onmute(); await mirno();
  assert.equal(r.status().phase, 'prekid');
  w.wall += 30000; w.mono += 30000; w.tracks[0].onunmute(); const t1 = w.wall;
  assert.equal(r.status().phase, 'snima');
  await prodi(3000); await r.stop();
  assert.deepEqual([parts()[0].end, parts()[1].start], [kraj, t1]);
});

test('mikrofon koji je ugašen ne pokreće se sam nego na novi dodir', async () => {
  const { w, r, prodi, doc } = okolina();
  await r.start(doc); await prodi(3000);
  w.tracks[0].readyState = 'ended'; w.tracks[0].onended(); await mirno(); r.tick();
  assert.deepEqual([r.status().phase, w.mikrofona], ['prekid', 1]);
  await r.resume();
  assert.deepEqual([r.status().phase, w.mikrofona], ['snima', 2]);
});

test('komadi prestanu stizati: student vidi prekid, a novi pokušaj bez zvuka ne vrti se u krug', async () => {
  const { w, r, prodi, doc } = okolina();
  await r.start(doc); await prodi(3000);
  await prodi(21000, false); r.tick(); await mirno();
  assert.equal(r.status().phase, 'prekid'); r.tick();
  assert.equal(r.status().phase, 'snima', 'živ mikrofon: novi pokušaj u sljedećoj sekundi');
  assert.equal(w.recorders.length, 2);
  w.recorders[1].stop = function () { this.onstop(); };
  await prodi(21000, false); r.tick(); await mirno(); r.tick();
  assert.deepEqual([r.status().phase, w.recorders.length], ['prekid', 2]);
});

test('kašnjenje i skok sata: sigurni dio ostaje na zadnjem redovnom komadu, slijedi novi dio', async () => {
  for (const skok of [0, 3600000]) {
    const { w, r, prodi, parts, doc } = okolina();
    await r.start(doc); await prodi(6000); const sigurno = w.wall;
    if (skok) w.wall += skok; else { w.wall += 60000; w.mono += 60000; }
    await prodi(3000); await prodi(3000); await r.stop();
    assert.equal(parts()[0].sure, sigurno, `skok ${skok}`);
    assert.equal(parts().length, 2);
    if (skok) { assert.equal(parts()[0].end, sigurno); assert.equal(parts()[1].start, sigurno + skok + 3000); }
  }
});

test('zaustavljanje dok se čeka dopuštenje ne ostavlja mikrofon uključen', async () => {
  let daj; const t = { readyState: 'live', stop() { this.readyState = 'ended'; } };
  const { w, r, doc } = okolina({ microphone: () => new Promise((ok) => { daj = () => ok({ getTracks: () => [t] }); }) });
  const p = r.start(doc); await mirno(); assert.equal(r.status().phase, 'trazi');
  await r.stop(); daj();
  assert.equal(await p, false);
  assert.deepEqual([t.readyState, r.status().phase, w.snimke.size], ['ended', 'mir', 0]);
});

test('odbijeno dopuštenje: greška, bez tragova u pohrani', async () => {
  const { w, r, doc } = okolina({ microphone: async () => { throw Object.assign(Error('ne'), { name: 'NotAllowedError' }); } });
  await assert.rejects(r.start(doc), { name: 'NotAllowedError' });
  assert.deepEqual([r.status().phase, w.snimke.size], ['mir', 0]);
});

test('druga kartica obriše snimku: snimanje staje, mikrofon se gasi, a obrisano se ne vraća', async () => {
  const javljeno = [], { w, r, prodi, doc } = okolina({ ongone: (x) => javljeno.push({ ...x }) });
  await r.start(doc); await prodi(9000);
  w.snimke.clear(); w.dijelovi.clear(); w.komadi.clear();
  await prodi(3000); await mirno();
  assert.equal(r.status().phase, 'mir');
  assert.deepEqual(javljeno, [{ note: 'rad', name: 'Predavanje' }]);
  assert.ok(w.tracks.every((t) => t.readyState === 'ended'));
  assert.deepEqual([w.snimke.size, w.dijelovi.size, w.komadi.size], [0, 0, 0]);
  assert.ok(await r.start(doc), 'novo snimanje je moguće');
});

test('snimka obrisana u stanci: zaustavljanje je ne vraća nego javlja', async () => {
  const javljeno = [], { w, r, prodi, doc } = okolina({ ongone: (x) => javljeno.push(x.note) });
  await r.start(doc); await prodi(6000); r.pause(); await mirno();
  w.snimke.clear();
  assert.equal(await r.stop(), false);
  assert.equal(r.status().phase, 'mir'); assert.equal(w.snimke.size, 0); assert.deepEqual(javljeno, ['rad']);
});

test('nova oznaka rada vrijedi kao zapisana tek kad je u bazi; neuspjeli upis se ponavlja', async () => {
  const { w, r, prodi, doc } = okolina();
  await r.start(doc); await prodi(3000);
  doc.id = 'varijanta'; // sukob kartica: rad je dobio novu oznaku
  const put = w.snimke.set.bind(w.snimke); let kvar = true;
  w.snimke.set = (...a) => { if (kvar) { kvar = false; throw Error('kvota'); } return put(...a); };
  await prodi(3000); assert.equal(kvar, false, 'upis je pokušan i nije uspio');
  await prodi(3000);
  assert.equal([...w.snimke.values()][0].note, 'varijanta', 'bez zaustavljanja snimanja: pad kartice sada ne bi odvojio zvuk od rada');
});

test('snimka obrisana dok se zaustavlja: zaustavljanje javlja, ne baca grešku i ne gasi novu snimku', async () => {
  const javljeno = [], { w, r, prodi, doc } = okolina({ ongone: (x) => javljeno.push(x.note) });
  await r.start(doc); await prodi(6000);
  w.snimke.clear();
  assert.equal(await r.stop(), false); // zadnji komad stiže tek pri zaustavljanju, a retka više nema
  assert.deepEqual([r.status().phase, w.snimke.size, javljeno], ['mir', 0, ['rad']]);
  assert.ok(await r.start(doc)); await prodi(3000);
  assert.equal(w.tracks.at(-1).readyState, 'live'); assert.equal(await r.stop(), true);
});
