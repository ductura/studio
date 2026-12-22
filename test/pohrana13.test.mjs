// Zapis točaka i dnevnik poteza (P-009, P-020): bez gubitka, isti otisak, zapisi starog oblika.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pohrana13 } from '../src/js/podaci/pohrana13.js';
import { Draft } from '../src/js/podaci/draft.js';
import { createHash } from 'node:crypto';

// range() čita IDBKeyRange kao globalno ime preglednika.
globalThis.IDBKeyRange = { bound: (a) => ({ rangeOf: a[0] }) };
const P = Pohrana13;
const round2 = (x) => Math.round(x * 100) / 100;
const sha = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

// Sintetički rad: 4.668 poteza po 47 točaka (218.301 točka) kao u izmjerenom radu. glatko=true: rukopis s tromošću.
function rad(n, glatko, seedStart = 1) {
  let seed = seedStart; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const p = []; let vx = 0, vy = 0, x = rnd() * 800 - 400, y = rnd() * 500 - 250, t = 0;
    for (let j = 0; j < 47; j++) {
      if (glatko) { vx = vx * 0.9 + rnd() * 0.8 - 0.4; vy = vy * 0.9 + rnd() * 0.8 - 0.4; x += vx; y += vy; } else { x += rnd() * 6 - 3; y += rnd() * 6 - 3; }
      t += Math.round(rnd() * 16); p.push([round2(x), round2(y), t, round2(0.4 + rnd())]);
    }
    return { sheet: 1, tool: 'pen', c: i % 3, w: 3.3, at: 1e12 + i * 900, input: 'pen', p };
  });
}

test('točke se kodiraju bez gubitka, a otisak poteza ostaje isti', () => {
  for (const glatko of [true, false]) {
    const potezi = rad(800, glatko);
    const natrag = potezi.map(P.encodeStroke).map(P.decodeStroke);
    assert.equal(sha(natrag), sha(potezi));
    assert.equal(JSON.stringify(natrag), JSON.stringify(potezi), 'redoslijed ključeva mora ostati');
  }
});

test('zapis točaka je barem 4 puta manji od JSON-a (glatki rukopis), a ni najgori slučaj ne raste', () => {
  const mjera = (glatko) => {
    const potezi = rad(4668, glatko), json = JSON.stringify(potezi).length;
    const bajtova = potezi.map(P.encodeStroke).reduce((n, s) => n + (s.pz ? s.pz.length : JSON.stringify(s.p).length), 0);
    return json / bajtova;
  };
  const glatko = mjera(true), sum = mjera(false);
  console.log(`omjer JSON / točke: glatki rukopis ${glatko.toFixed(1)}, slučajni šum ${sum.toFixed(1)}`);
  assert.ok(glatko >= 4, 'glatki rukopis ' + glatko);
  assert.ok(sum >= 3.5, 'šum ' + sum);
});

test('točke koje se ne mogu zapisati bez gubitka ostaju kakve jesu', () => {
  const nepravilni = [
    { p: [[0.001, 1, 2, 1]] }, { p: [[1, 2, 3]] }, { p: [[1, 2, 3.5, 1]] }, { p: [[-0, 2, 3, 1]] },
    { p: [[1, 2, 3, NaN]] }, { p: 'x' }, { p: [[1, 2, 3, 1]], g: 'wall' },
  ];
  for (const s of nepravilni.slice(0, 6)) assert.equal(P.encodeStroke(s), s);
  const ok = P.encodeStroke(nepravilni[6]);
  assert.equal(Object.keys(ok).join(), 'pz,g');
  assert.equal(JSON.stringify(P.decodeStroke(ok)), JSON.stringify(nepravilni[6]));
});

test('veliki i negativni brojevi te prazan potez', () => {
  const s = { sheet: 3, p: [[-999999.99, 999999.99, 86400000, 3], [0, 0, 86400000, 0.1]], z: 1 };
  assert.equal(JSON.stringify(P.decodeStroke(P.encodeStroke(s))), JSON.stringify(s));
  assert.equal(JSON.stringify(P.decodeStroke(P.encodeStroke({ p: [] }))), '{"p":[]}');
});

test('oštećeni bajtovi daju pogrešku, ne tihe pogrešne točke', () => {
  const e = P.encodeStroke(rad(1, true)[0]);
  assert.throws(() => P.decodePoints(e.pz.slice(0, e.pz.length - 3)));
  assert.throws(() => P.decodePoints(new Uint8Array([9, 1, 2])));
  for (const bad of [[1, 128, 0], [1, 1], [1, 254, 255, 255, 255, 63], [1, 2, 128, 128, 128, 128, 128, 64, 0, 0, 0]]) {
    assert.throws(() => P.decodePoints(new Uint8Array(bad)), /Oštećen lokalni zapis/);
  }
});

// Lažna transakcija: provjerava što se zapisuje i kako se rad ponovno sastavlja.
function lazniTx() {
  const stores = { pages: new Map(), strokes13: new Map() };
  const ops = [];
  const api = (name) => ({
    put: (v) => { ops.push([name, 'put']); stores[name].set(name === 'pages' ? v.id : v.id + ':' + v.start, structuredClone(v)); },
    delete: (k) => {
      ops.push([name, 'delete']);
      if (name === 'pages') stores.pages.delete(k);
      else if (k.rangeOf !== undefined) { for (const key of [...stores.strokes13.keys()]) if (key.startsWith(k.rangeOf + ':')) stores.strokes13.delete(key); }
      else stores.strokes13.delete(k[0] + ':' + k[1]);
    },
  });
  return { stores, ops, objectStore: api };
}
const pack = (x) => x;
const unpack = (x) => x;
const sastavi = (tx, id) => P.assemble(tx.stores.pages.get(id), [...tx.stores.strokes13.values()].filter((g) => g.id === id), unpack);

test('dodavanje poteza piše samo mali segment, sažimanje drži broj segmenata malim', () => {
  const tx = lazniTx(), d = { id: 'a', name: 'A', body: '', edits: [], strokes: rad(300, true) };
  let plan = P.write(tx, d, { ...d, revision8: '1' }, pack);
  assert.equal(plan.mode, 'full'); plan.commit();
  assert.equal(sha(sastavi(tx, 'a').strokes), sha(d.strokes));
  for (let k = 0; k < 100; k++) {
    d.strokes.push(...rad(1, true, 100 + k)); tx.ops.length = 0;
    plan = P.write(tx, d, { ...d, revision8: String(k) }, pack);
    assert.equal(plan.mode, 'append');
    assert.equal(tx.ops.filter((o) => o[0] === 'strokes13' && o[1] === 'put').length, k % 32 === 31 ? 2 : 1, 'jedan segment po potezu, osim pri sažimanju');
    plan.commit();
  }
  assert.ok(tx.stores.strokes13.size < 40, 'segmenata: ' + tx.stores.strokes13.size);
  assert.equal(sha(sastavi(tx, 'a').strokes), sha(d.strokes));
  assert.equal(sastavi(tx, 'a').strokes.length, 400);
});

test('brisanje ili umetanje usred popisa traži cijeli zapis, tuđi potez u kopiji ne dira zapis', () => {
  const tx = lazniTx(), d = { id: 'b', name: 'B', body: '', edits: [], strokes: rad(50, true) };
  P.write(tx, d, { ...d }, pack).commit();
  d.strokes.splice(10, 1);
  const plan = P.write(tx, d, { ...d }, pack);
  assert.equal(plan.mode, 'full'); plan.commit();
  assert.equal(sha(sastavi(tx, 'b').strokes), sha(d.strokes));
  d.strokes.splice(5, 0, rad(1, true, 9)[0]);
  assert.equal(P.write(tx, d, { ...d }, pack).mode, 'full');
});

test('radovi s medijima i studij art spremaju se kao cijeli zapis (stari oblik)', () => {
  const tx = lazniTx(), d = { id: 'c', name: 'C', body: '', edits: [], strokes: [{ ...rad(1, true)[0], media: { kind: 'image' } }] };
  const plan = P.write(tx, d, { ...d }, pack);
  assert.equal(plan.mode, 'legacy');
  assert.equal(tx.stores.pages.get('c').strokes.length, 1);
  assert.equal(P.eligible({ ...d, strokes: [], studio: 'art' }), false);
});

test('zapis starog oblika (potezi unutar zapisa) učitava se bez izmjena', () => {
  const stari = { id: 'd', name: 'D', body: '', edits: [], strokes: rad(30, true) };
  const kopija = structuredClone(stari);
  assert.equal(sha(P.assemble(kopija, [], unpack)), sha(stari));
});

test('stari segment uz novu dopunu ostaje čitljiv, izmjena jednog bita ili boje zaustavlja učitavanje', () => {
  const tx = lazniTx(), d = { id: 'm', strokes: rad(1, true) };
  P.write(tx, d, { ...d }, pack).commit();
  delete tx.stores.strokes13.get('m:0').checksum;
  const radni = sastavi(tx, 'm');
  radni.strokes.push(...rad(1, true, 12));
  const plan = P.write(tx, radni, { ...radni }, pack);
  assert.equal(plan.mode, 'append');
  plan.commit();
  const seg = tx.stores.strokes13.get('m:1'), row = seg.rows[0];
  const bytes = row[1 + seg.k[row[0]].indexOf('pz')];
  const prije = P.decodePoints(bytes);
  bytes[2] ^= 1;
  assert.notDeepEqual(P.decodePoints(bytes), prije);
  assert.throws(() => sastavi(tx, 'm'), /Oštećen lokalni zapis/);
  bytes[2] ^= 1;
  assert.equal(sha(sastavi(tx, 'm').strokes), sha(radni.strokes));
  row[1 + seg.k[row[0]].indexOf('c')]++;
  assert.throws(() => sastavi(tx, 'm'), /Oštećen lokalni zapis/);
});

test('nepotpun dnevnik daje pogrešku (ide u karantenu)', () => {
  const tx = lazniTx(), d = { id: 'e', name: 'E', body: '', edits: [], strokes: rad(300, true) };
  P.write(tx, d, { ...d }, pack).commit();
  const segmenti = [...tx.stores.strokes13.values()];
  assert.throws(() => P.assemble(tx.stores.pages.get('e'), segmenti.slice(1), unpack));
  assert.throws(() => P.assemble({ ...tx.stores.pages.get('e'), _log13: { v: 9, n: 1 } }, segmenti, unpack));
});

test('podsjetnik na kopiju: nakon 7 dana, najviše jednom tjedno, nestaje nakon kopije', () => {
  const D = 864e5, now = 100 * D, bez = { notes: 3 };
  assert.equal(P.reminderDue(now, { ...bez, start: now - 6 * D }), false);
  assert.equal(P.reminderDue(now, { ...bez, start: now - 8 * D }), true);
  assert.equal(P.reminderDue(now, { ...bez, start: now - 8 * D, shown: now - 2 * D }), false, 'već pokazan ovaj tjedan');
  assert.equal(P.reminderDue(now, { ...bez, start: now - 20 * D, shown: now - 8 * D }), true, 'ponovno nakon tjedan dana');
  assert.equal(P.reminderDue(now, { ...bez, start: now - 20 * D, last: now - D }), false, 'svježa kopija');
  assert.equal(P.reminderDue(now, { notes: 0, start: now - 30 * D }), false, 'bez radova nema podsjetnika');
});

test('potez dodan, poništen ili zamijenjen dok se zapis još upisuje ne vrijedi kao spremljen', () => {
  const [a, b, c] = rad(3, true, 500);
  for (const [prije, usred] of [[[], [a]], [[a], [a, b]], [[a, b], [a]], [[a, b], [a, c]]]) for (const dopuna of [false, true]) {
    const tx = lazniTx(), d = { id: 'u', name: 'U', body: '', edits: [], strokes: dopuna ? prije.slice(0, -1) : prije.slice() };
    if (dopuna) { P.write(tx, d, { ...d }, pack).commit(); d.strokes.push(...prije.slice(-1)); }
    const plan = P.write(tx, d, { ...d }, pack);
    d.strokes.splice(0, d.strokes.length, ...usred); // korisnik radi dalje prije kraja transakcije
    plan.commit(); P.write(tx, d, { ...d }, pack).commit();
    assert.equal(sha(sastavi(tx, 'u').strokes), sha(usred), JSON.stringify([prije.length, usred.length, dopuna]));
  }
});

test('oznaka rječnika opisuje tekst koji je upisan; tablica dodana usred upisa dobiva je u sljedećem', () => {
  const t = '<table><tbody><tr><td>1</td></tr></tbody></table>';
  for (const [strokes, studio] of [[[], undefined], [rad(2, true), undefined], [[], 'art']]) {
    const tx = lazniTx(), d = { id: 'r', name: 'R', body: '<p>a</p>', edits: [], strokes, ...(studio && { studio }) };
    const upis = () => P.write(tx, d, { ...d, schemaVersion: d.schemaVersion = Draft.version(d) }, pack);
    const glava = () => { const h = tx.stores.pages.get('r'); return [h.body, h.schemaVersion, h._log13?.v]; };
    const plan = upis();
    d.body = t; d.edits.push(Draft.delta('<p>a</p>', t, 2)); d.strokes.push(rad(1, true, 9)[0]); // korisnik radi dalje prije kraja transakcije
    plan.commit();
    assert.deepEqual(glava(), ['<p>a</p>', 12, studio ? undefined : 1]);
    upis().commit();
    assert.deepEqual(glava(), [t, 14, 14]);
    assert.equal(sha(sastavi(tx, 'r').strokes), sha(d.strokes));
  }
});
