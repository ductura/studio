// Tehničko crtanje: ISO 286 tolerancije, više dijelova, izvoz DXF, stari zapisi (P-058).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { module: { exports: {} }, registerStudio10() {} };
vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'engineering10.js'), 'utf8'), ctx);
const E = ctx.module.exports;
const lim = (d, c) => { const r = E.iso(d, c); return r && [r.hi, r.lo]; }; // niz iz vm konteksta: usporedba po vrijednostima


test('ISO 286: referentne vrijednosti (μm) iz normiranih tablica', () => {
  const ref = [
    // [nazivna mjera, razred, gornje, donje]
    [25, 'H7', 21, 0], [25, 'g6', -7, -20], [25, 'h6', 0, -13], [25, 'k6', 15, 2], [25, 'p6', 35, 22],
    [25, 'H8', 33, 0], [25, 'f7', -20, -41], [25, 'H9', 52, 0], [25, 'd9', -65, -117], [25, 'n6', 28, 15],
    [10, 'f7', -13, -28], [10, 'H7', 15, 0], [1, 'H7', 10, 0], [3, 'H7', 10, 0], [3.01, 'H7', 12, 0],
    [30, 'H7', 21, 0], [31, 'H7', 25, 0], [50, 'H7', 25, 0], [50, 'g6', -9, -25], [36, 'k6', 18, 2],
    [100, 'H7', 35, 0], [100, 'p6', 59, 37], [100, 'f7', -36, -71], [120, 'H7', 35, 0], [121, 'H7', 40, 0],
    [200, 'h6', 0, -29], [250, 'H8', 72, 0], [315, 'H7', 52, 0], [500, 'H7', 63, 0], [500, 'p6', 108, 68],
    [25, 'E9', 92, 40], [25, 'F8', 53, 20], [25, 'G7', 28, 7], [25, 'D10', 149, 65], [25, 'js6', 6.5, -6.5],
  ];
  for (const [d, c, hi, lo] of ref) assert.deepEqual([...lim(d, c)], [hi, lo], d + ' ' + c);
});

test('ISO 286: izvan tablica vraća null', () => {
  for (const [d, c] of [[0.5, 'H7'], [501, 'H7'], [25, 'H13'], [25, 'z6'], [25, 'x'], [NaN, 'H7'], [25, 'K7']]) assert.equal(E.iso(d, c), null, d + ' ' + c);
});

test('ISO 286: dosjedi H7/g6, H7/h6, H7/k6, H7/p6, H8/f7 na 25 mm', () => {
  const f = (a, b) => { const r = E.isoFit(25, a, b); return [r.min, r.max, r.type]; };
  assert.deepEqual([...f('H7', 'g6')], [7, 41, 'Zračnost']);
  assert.deepEqual([...f('H7', 'h6')], [0, 34, 'Zračnost']);
  assert.deepEqual([...f('H7', 'k6')], [-15, 19, 'Prijelazni dosjed']);
  assert.deepEqual([...f('H7', 'p6')], [-35, -1, 'Preklop']);
  assert.deepEqual([...f('H8', 'f7')], [20, 74, 'Zračnost']);
  assert.equal(E.FITS.length >= 5, true);
});

test('ISO 286: tablica pokriva 1 do 500 mm, dosjedi su uredni i monotoni', () => {
  for (let d = 1; d <= 500; d++) {
    for (const [h, k] of E.FITS) {
      const r = E.isoFit(d, h, k);
      assert.ok(r, d + h + k);
      assert.ok(r.hole.hi > r.hole.lo && r.shaft.hi > r.shaft.lo);
      assert.equal(r.min, r.hole.lo - r.shaft.hi);
      assert.equal(r.max, r.hole.hi - r.shaft.lo);
    }
    assert.equal(E.isoFit(d, 'H7', 'g6').type, 'Zračnost');
    if (d > 3) assert.equal(E.isoFit(d, 'H7', 'p6').type, 'Preklop'); // do 3 mm H7/p6 je još prijelazni dosjed
    assert.ok(E.iso(d, 'H8').hi >= E.iso(d, 'H7').hi);
  }
});

const base = () => E.tech.initial();

test('stari zapisi ostaju valjani i daju iste granice (ručni unos)', () => {
  const s = base();
  assert.ok(E.tech.valid(s));
  assert.equal(s.fit, undefined);
  assert.equal(s.more, undefined);
  const f = E.fit(s);
  assert.equal(f.min, 20 - 10 - (-12) - 8);
  assert.equal(f.max, 20 + 10 + 12 + 8);
  assert.equal(f.type, 'Zračnost');
  const l = E.limits(s);
  assert.equal(l.hMid, 20);
  assert.equal(l.sMid, -12);
  assert.equal(l.cls, null);
});

test('novi i neispravni zapisi: valid() za fit i more', () => {
  const s = base();
  assert.ok(E.tech.valid({ ...s, fit: 0 }) && E.tech.valid({ ...s, fit: -1 }) && E.tech.valid({ ...s, fit: E.FITS.length - 1 }));
  assert.ok(!E.tech.valid({ ...s, fit: E.FITS.length }) && !E.tech.valid({ ...s, fit: 1.5 }) && !E.tech.valid({ ...s, fit: '1' }));
  assert.ok(E.tech.valid({ ...s, more: [] }) && E.tech.valid({ ...s, more: [{ w: 8, cls: 1 }] }));
  assert.ok(!E.tech.valid({ ...s, more: [{ w: 3, cls: 0 }] }) && !E.tech.valid({ ...s, more: [{ w: 8, cls: 9 }] }) && !E.tech.valid({ ...s, more: {} }));
  assert.ok(!E.tech.valid({ ...s, more: Array.from({ length: 7 }, () => ({ w: 8, cls: 0 })) }));
});

test('odabrani dosjed daje granice iz tablice za nazivni promjer', () => {
  const s = { ...base(), bore: 25, fit: 0 };
  const l = E.limits(s);
  assert.deepEqual([l.hLo, l.hHi, l.sLo, l.sHi], [0, 21, -20, -7]);
  assert.deepEqual([...l.cls], ['H7', 'g6']);
  assert.deepEqual({ ...E.fit(s) }, { min: 7, max: 41, type: 'Zračnost' });
  assert.match(E.tech.caption(s)[0], /Ø 25 mm H7\/g6/);
  assert.doesNotMatch(E.tech.caption(base())[0], /H7/);
});

test('više od tri dijela: dodatni prstenovi imaju svoj dosjed i geometriju', () => {
  const s = { ...base(), bore: 25, fit: 0, more: [{ w: 8, cls: 0 }, { w: 12, cls: 1 }, { w: 6, cls: 2 }] };
  assert.ok(E.tech.valid(s));
  const parts = E.profiles(s);
  assert.equal(parts.length, 6);
  assert.deepEqual([...parts.map((p) => p.name)], ['Osovina', 'Čahura', 'Prsten', 'Prsten 2', 'Prsten 3', 'Prsten 4']);
  // H8 na g6 25 mm: 33/0 prema -7/-20
  const pf = E.partFit(s, s.more[1]);
  assert.deepEqual([pf.min, pf.max, pf.type], [7, 53, 'Zračnost']);
  // Dijelovi se slažu jedan do drugog, širine su zadane
  assert.equal(parts[4].profile.at(-1)[0] - parts[4].profile[0][0], 12);
  assert.equal(parts[4].profile[0][0], parts[3].profile.at(-1)[0]);
  // Osovina se produžuje za zbroj širina
  const plain = E.profiles({ ...s, more: undefined })[0].profile.at(-1)[0];
  assert.equal(parts[0].profile.at(-1)[0] - plain, 26);
  // Pregled i OBJ: svaki dodatni dio ima plohe i vlastitu skupinu
  const faces = E.machine(s);
  const ids = new Set(faces.map((f) => f[2]));
  for (const id of [1, 2, 3, 4, 5, 6, 1004 + 0, 1005, 1006, 1007, 1008, 1009]) assert.ok(ids.has(id), 'id ' + id);
  assert.ok(faces.every((f) => f[0].every((p) => p.every(Number.isFinite))));
});

test('geometrija starog zapisa je nepromijenjena (tri dijela, isti brojevi ploha i ID-ovi)', () => {
  const faces = E.machine(base());
  assert.deepEqual([...new Set(faces.map((f) => f[2]))].sort((a, b) => a - b), [1, 2, 3, 1004, 1005, 1006]);
  assert.equal(E.tech.valid({ ...base(), mask: 1 }), true);
  const only = E.machine({ ...base(), mask: 2, more: [{ w: 8, cls: 0 }] });
  assert.ok(only.some((f) => f[2] === 2) && !only.some((f) => f[2] === 1));
});

// Čitač ASCII DXF-a: parovi (kod, vrijednost).
function parse(text) {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  assert.equal(lines.length % 2, 0, 'parni broj redaka');
  const pairs = [];
  for (let i = 0; i < lines.length; i += 2) pairs.push([+lines[i], lines[i + 1].trim()]);
  const sections = {}, ents = [], layers = [];
  let sec = null, cur = null;
  for (const [c, v] of pairs) {
    if (c === 999) continue;
    if (c === 0 && v === 'SECTION') { sec = '?'; continue; }
    if (c === 2 && sec === '?') { sec = v; sections[sec] = true; continue; }
    if (c === 0 && v === 'ENDSEC') { sec = null; cur = null; continue; }
    if (c === 0 && v === 'EOF') { sections.EOF = true; continue; }
    if (sec === 'ENTITIES') {
      if (c === 0) { cur = { type: v, codes: {} }; ents.push(cur); } else cur.codes[c] = v;
    } else if (sec === 'TABLES') {
      if (c === 0 && v === 'LAYER') { cur = { codes: {} }; layers.push(cur); } else if (c === 0) cur = null; else if (cur) cur.codes[c] = v;
    }
  }
  return { sections, ents, layers };
}

test('DXF R12: struktura, slojevi, broj entiteta i koordinate', () => {
  const s = { ...base(), bore: 25, fit: 0, spread: 0, more: [{ w: 8, cls: 0 }] };
  const text = E.dxf(s);
  assert.ok(/^[\x20-\x7e\r\n]*$/.test(text), 'samo ASCII');
  const d = parse(text);
  assert.ok(d.sections.HEADER && d.sections.TABLES && d.sections.ENTITIES && d.sections.EOF);
  assert.match(text, /\$ACADVER\r\n1\r\nAC1009\r\n/);
  assert.ok(text.endsWith('0\r\nEOF\r\n'));
  const names = d.layers.map((l) => l.codes[2]);
  for (const n of ['OSOVINA', 'CAHURA', 'PRSTEN', 'PRSTEN_2', 'OSI', 'KOTE', 'TEKST']) assert.ok(names.includes(n), n);
  assert.ok(d.ents.every((e) => names.includes(e.codes[8])), 'svaki entitet ima postojeći sloj');
  const count = (t) => d.ents.filter((e) => e.type === t).length;
  assert.ok(count('LINE') > 40 && count('ARC') > 0 && count('CIRCLE') > 0 && count('TEXT') > 4);
  assert.equal(count('LINE') + count('ARC') + count('CIRCLE') + count('TEXT'), d.ents.length);
  // Presjek: dva luka po svakoj kružnici dijela, svaki od 0 do 270 stupnjeva
  assert.ok(d.ents.filter((e) => e.type === 'ARC').every((e) => e.codes[50] === '0' && e.codes[51] === '270'));
  // Svaki dio ima vlastite linije
  for (const n of ['OSOVINA', 'CAHURA', 'PRSTEN', 'PRSTEN_2']) assert.ok(d.ents.some((e) => e.type === 'LINE' && e.codes[8] === n), n);
  // Povratak koordinata: svaki segment obrisa dijela (gore i zrcalno dolje) nalazi se u DXF-u
  const key = (x, y, u, v) => [x, y, u, v].map((n) => (+n.toFixed(4)).toString()).join(' ');
  const got = new Set(d.ents.filter((e) => e.type === 'LINE').flatMap((e) => {
    const c = e.codes, a = [+c[10], +c[20], +c[11], +c[21]];
    return [key(...a), key(a[2], a[3], a[0], a[1])];
  }));
  let checked = 0;
  for (const q of E.profiles(s)) {
    const pts = [...q.profile, [q.profile.at(-1)[0], q.inner], [q.profile[0][0], q.inner]];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (!a[1] && !b[1]) continue;
      for (const k of [1, -1]) { assert.ok(got.has(key(a[0] + q.offset, k * a[1], b[0] + q.offset, k * b[1])), q.name + ' ' + i); checked++; }
    }
  }
  assert.ok(checked > 40, String(checked));
  // Kružnica nazivnog promjera u čeonom pogledu
  const ref = d.ents.find((e) => e.type === 'CIRCLE' && e.codes[8] === 'KOTE');
  assert.equal(+ref.codes[40], 12.5);
  // Tekst nosi dosjed i zračnost iz tablice
  const texts = d.ents.filter((e) => e.type === 'TEXT').map((e) => e.codes[1]).join('\n');
  assert.match(texts, /H7/);
  assert.match(texts, /g6/);
  assert.match(texts, /Zracnost: 7 do 41 um/);
});

test('DXF: cijeli sklop daje kružnice, maska dijelova određuje slojeve, stanje se ne mijenja', () => {
  const s = { ...base(), cut: false, mask: 2 };
  const before = JSON.stringify(s);
  const d = parse(E.dxf(s));
  assert.equal(JSON.stringify(s), before);
  assert.ok(d.ents.some((e) => e.type === 'CIRCLE' && e.codes[8] === 'CAHURA'));
  assert.ok(!d.ents.some((e) => e.type === 'ARC'));
  assert.ok(!d.ents.some((e) => e.codes[8] === 'OSOVINA' || e.codes[8] === 'PRSTEN'));
  assert.ok(!d.layers.some((l) => ['OSOVINA', 'PRSTEN'].includes(l.codes[2])));
});
