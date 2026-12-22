// Zapis točaka i dnevnik poteza (P-009, P-020): bez gubitka, isti otisak, zapisi starog oblika.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pohrana13 } from '../src/js/podaci/pohrana13.js';
import { Draft } from '../src/js/podaci/draft.js';
import { createHash } from 'node:crypto';

// range() čita IDBKeyRange kao globalno ime preglednika.
globalThis.IDBKeyRange = { bound: (a, b) => ({ rangeOf: a[0], from: a[1], to: b[1] }) };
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
      else if (k.rangeOf !== undefined) { for (const [key, g] of [...stores.strokes13]) if (g.id === k.rangeOf && g.start >= k.from && g.start <= k.to) stores.strokes13.delete(key); }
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

// ----- segmenti: sažimanje nakon ponovnog otvaranja i popravak zapisa iz ranije inačice -----
const segmenti = (tx, id) => [...tx.stores.strokes13.values()].filter((g) => g.id === id).sort((a, b) => a.start - b.start);
const raspored = (tx, id) => segmenti(tx, id).map((g) => [g.start, g.count]);
// Segmenti moraju pokriti 0..n bez rupe i bez preklapanja, a pročitani rad mora biti jednak očekivanom.
function provjeri(tx, id, strokes, opis) {
  let kraj = 0;
  for (const [start, count] of raspored(tx, id)) { assert.equal(start, kraj, `${opis}: raspored ${JSON.stringify(raspored(tx, id))}`); kraj += count; }
  assert.equal(kraj, strokes.length, opis);
  assert.equal(JSON.stringify(sastavi(tx, id).strokes), JSON.stringify(strokes), opis);
}
const spremi = (tx, d) => { const plan = P.write(tx, d, { ...d }, pack); plan.commit(); return plan.mode; };
const list = (n) => ({ sheet: n, tool: 'image', c: 0, w: 1, at: 2e12 + n, p: [[0, 0, 0, 1], [9, 9, 0, 1]], media: { kind: 'image', page: n, src: 'data:image/png;base64,' + n } });

test('nizovi poteza s ponovnim otvaranjem između njih ostaju čitljivi nakon svakog spremanja', () => {
  for (const nizovi of [[33, 31], [1, 32, 32], [40, 40, 40], [20, 5, 70, 3, 31, 1, 64]]) {
    const tx = lazniTx(); let d = { id: 'n', name: 'N', strokes: [] }, k = 0;
    for (const niz of nizovi) {
      for (let i = 0; i < niz; i++) { d.strokes.push(...rad(1, true, ++k)); spremi(tx, d); provjeri(tx, 'n', d.strokes, `${nizovi} potez ${k}`); }
      d = sastavi(tx, 'n');
    }
  }
});

test('sažimanje nakon ponovnog otvaranja ne prepisuje veliki segment', () => {
  const tx = lazniTx(); let d = { id: 'v', name: 'V', strokes: rad(1, true) }; spremi(tx, d);
  d.strokes.push(...rad(300, true, 2)); spremi(tx, d); d = sastavi(tx, 'v');
  const veliki = tx.stores.strokes13.get('v:1');
  for (let i = 0; i < 70; i++) { d.strokes.push(...rad(1, true, 1000 + i)); assert.equal(spremi(tx, d), 'append'); }
  assert.equal(tx.stores.strokes13.get('v:1'), veliki);
  provjeri(tx, 'v', d.strokes, 'uz veliki segment');
});

test('slučajan slijed dodavanja, poništavanja, ponavljanja, stranica i otvaranja jednak je običnom popisu', () => {
  for (let run = 1; run <= 25; run++) {
    let seed = run * 7919; const R = (n) => (seed = (seed * 16807) % 2147483647) % n;
    const tx = lazniTx(); let d = { id: 'f', name: 'F', strokes: [] }, redo = [], k = 0, naDisku = null;
    const novi = () => ({ sheet: 1, tool: 'pen', c: 0, w: 3, at: 1e12 + ++k, input: 'pen', p: [[k, 1, 0, 1], [2, 3, 9, 1]] });
    const izmjena = () => {
      const x = R(40);
      if (x < 31) { d.strokes.push(novi()); redo = []; } else if (x < 34) { if (d.strokes.length) redo.push(d.strokes.pop()); } else if (x < 37) { if (redo.length) d.strokes.push(redo.pop()); } else if (x === 37) { for (let i = R(40); i--;) d.strokes.push(novi()); redo = []; } else if (x === 38) { for (let i = 1 + R(3); i--;) d.strokes.push(list(++k)); redo = []; } else if (d.strokes.length) d.strokes.splice(R(d.strokes.length), 1);
    };
    for (let s = 0; s < 150; s++) {
      for (let i = R(3); i--;) izmjena();
      const prije = structuredClone(d.strokes), baza = [new Map(tx.stores.pages), new Map(tx.stores.strokes13)];
      const plan = P.write(tx, d, { ...d }, pack);
      if (R(4) === 0) izmjena(); // korisnik radi dalje dok se zapis upisuje
      if (R(9) === 0) { for (const [store, stari] of [[tx.stores.pages, baza[0]], [tx.stores.strokes13, baza[1]]]) { store.clear(); for (const [a, b] of stari) store.set(a, b); } } // prekinuta transakcija
      else { plan.commit(); naDisku = prije; }
      if (naDisku) provjeri(tx, 'f', naDisku, `sjeme ${run}, spremanje ${s}`);
      if (naDisku && R(12) === 0) { d = sastavi(tx, 'f'); redo = []; }
    }
  }
});

// Zapis kakav ostavlja ranija inačica (33 poteza, ponovno otvaranje, još 31): sažeti segment 0..64 i zaostali 1..33.
function zaostali(dalje = 0, potezi = rad(64 + dalje, true, 77)) {
  const tx = lazniTx(), d = { id: 'z', name: 'Z', strokes: potezi.slice(0, 1) }; spremi(tx, d);
  d.strokes.push(...potezi.slice(1, 33)); spremi(tx, d);
  const ostatak = tx.stores.strokes13.get('z:1'), prazan = { ...d, strokes: [] };
  spremi(tx, prazan); prazan.strokes.push(...potezi.slice(0, 64)); spremi(tx, prazan); const cijeli = sastavi(tx, 'z');
  for (const s of potezi.slice(64)) { cijeli.strokes.push(s); spremi(tx, cijeli); }
  tx.stores.strokes13.set('z:1', ostatak);
  return { tx, potezi, ostatak };
}

test('rad s potpuno pokrivenim zaostalim segmentom opet se otvara cijeli, a prvo spremanje čisti ostatak', () => {
  for (const [dalje, stranice] of [[0], [1], [40], [0, true]]) {
    const popis = rad(64 + dalje, true, 77); if (stranice) popis.splice(5, 3, list(1), list(2), list(3));
    for (const izmjena of [(d) => d.strokes.push(...rad(1, true, 5)), (d) => d.strokes.pop(), () => {}]) {
      const { tx, potezi } = zaostali(dalje, popis);
      const prvi = raspored(tx, 'z'); assert.deepEqual(prvi.slice(0, 2), [[0, 64], [1, 32]]);
      let d = sastavi(tx, 'z');
      assert.equal(JSON.stringify(d.strokes), JSON.stringify(potezi));
      assert.deepEqual(raspored(tx, 'z'), prvi, 'čitanje ne mijenja bazu');
      izmjena(d); assert.equal(spremi(tx, d), 'full');
      provjeri(tx, 'z', d.strokes, 'nakon prvog spremanja');
      for (let i = 0; i < 70; i++) { d.strokes.push(...rad(1, true, 900 + i)); spremi(tx, d); if (i % 33 === 32) { provjeri(tx, 'z', d.strokes, 'dalje'); d = sastavi(tx, 'z'); } }
    }
  }
});

test('više zaostalih segmenata unutar sažetoga također se preskače', () => {
  const { tx, potezi } = zaostali();
  const d = { id: 'y', strokes: potezi.slice(0, 40) }; spremi(tx, d); d.strokes.push(...potezi.slice(40, 60)); spremi(tx, d);
  tx.stores.strokes13.set('z:40', { ...tx.stores.strokes13.get('y:40'), id: 'z' });
  assert.deepEqual(raspored(tx, 'z'), [[0, 64], [1, 32], [40, 20]]);
  assert.equal(JSON.stringify(sastavi(tx, 'z').strokes), JSON.stringify(potezi));
});

test('preklapanje koje nije jednak i potpuno pokriven ostatak i dalje je oštećenje', () => {
  const pada = (promijeni, opis) => { const z = zaostali(); promijeni(z); assert.throws(() => sastavi(z.tx, 'z'), /Oštećen lokalni zapis/, opis); };
  const bezZbroja = (g, x) => { const o = { ...structuredClone(g), ...x }; delete o.checksum; return o; };
  pada(({ tx, ostatak }) => { const g = bezZbroja(ostatak); g.rows[3][1 + g.k[g.rows[3][0]].indexOf('c')]++; tx.stores.strokes13.set('z:1', g); }, 'druga boja');
  pada(({ tx, ostatak }) => { tx.stores.strokes13.set('z:1', { ...ostatak, checksum: ostatak.checksum ^ 1 }); }, 'pogrešan zbroj');
  pada(({ tx, ostatak }) => { tx.stores.strokes13.set('z:1', bezZbroja(ostatak, { start: 2 })); }, 'drugi početak');
  pada(({ tx, ostatak }) => { tx.stores.strokes13.set('z:1', bezZbroja(ostatak, { start: 40 })); }, 'prelazi kraj');
  pada(({ tx, ostatak }) => { tx.stores.strokes13.set('z:1', { ...ostatak, count: 31 }); }, 'pogrešan broj');
  pada(({ tx }) => { tx.stores.strokes13.delete('z:0'); }, 'nedostaje sažeti segment');
  pada(({ tx }) => { const g = tx.stores.pages.get('z'); g._log13.n = 65; }, 'manje poteza nego u glavi');
});
