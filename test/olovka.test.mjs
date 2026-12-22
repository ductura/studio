// Čista logika olovke iz src/js/ink.js: širina iz tlaka i nagiba, odluka tko crta
// (odbacivanje dlana) i kompatibilnost starog zapisa točaka. Učitava se preko vm-a.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { module: { exports: {} } };
vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'ink.js'), 'utf8'), ctx);
const Ink = ctx.module.exports;

test('miš i prst zadržavaju dosadašnju širinu', () => {
  assert.equal(Ink.width({ pointerType: 'mouse', pressure: 0.5 }), 1);
  assert.equal(Ink.width({ pointerType: 'touch', pressure: 1 }, 1.3), 1.3);
  assert.equal(Ink.width({ pointerType: 'pen', pressure: 0 }, 0.8), 0.8);
});

test('tlak olovke mijenja širinu i ostaje u dopuštenom rasponu', () => {
  const light = Ink.width({ pointerType: 'pen', pressure: 0.1 });
  const hard = Ink.width({ pointerType: 'pen', pressure: 1 });
  assert.ok(hard > light * 2, `${light} ${hard}`);
  assert.equal(Ink.width({ pointerType: 'pen', pressure: 0.5 }), 0.93);
  for (let p = 0.01; p <= 1; p += 0.07) {
    const w = Ink.width({ pointerType: 'pen', pressure: p, altitudeAngle: 0 });
    assert.ok(w >= 0.1 && w <= 3);
  }
});

test('nagib olovke blago širi potez', () => {
  const upright = Ink.width({ pointerType: 'pen', pressure: 0.5, altitudeAngle: Math.PI / 2 });
  const flat = Ink.width({ pointerType: 'pen', pressure: 0.5, altitudeAngle: 0.2 });
  const tilted = Ink.width({ pointerType: 'pen', pressure: 0.5, tiltX: 60, tiltY: 0 });
  assert.ok(flat > upright && flat < upright * 1.25);
  assert.ok(tilted > upright);
  assert.ok(Math.abs(Ink.altitude({ tiltX: 0, tiltY: 0 }) - Math.PI / 2) < 1e-9);
});

test('izglađivanje tlaka prema prethodnoj točki', () => {
  const w = Ink.width({ pointerType: 'pen', pressure: 1 }, 0.5);
  assert.ok(w > 0.5 && w < 1.5);
});

test('odluka: miš i olovka uvijek crtaju', () => {
  assert.equal(Ink.decide({ type: 'mouse', penDown: 1 }), 'draw');
  assert.equal(Ink.decide({ type: 'pen', mode: 'pen' }), 'draw');
});

test('odluka: prst crta dok olovka nije viđena (mobitel bez olovke)', () => {
  assert.equal(Ink.decide({ type: 'touch' }), 'draw');
});

test('odluka: dlan ne crta dok je olovka dolje ili nedavno korištena', () => {
  assert.equal(Ink.decide({ type: 'touch', penSeen: true, penDown: 1, now: 9000, lastPen: 0 }), 'ignore');
  assert.equal(Ink.decide({ type: 'touch', penSeen: true, now: 1400, lastPen: 1000 }), 'ignore');
  assert.equal(Ink.decide({ type: 'touch', mode: 'touch', penSeen: true, now: 1400, lastPen: 1000 }), 'ignore');
  assert.equal(Ink.decide({ type: 'touch', penSeen: true, now: 1600, lastPen: 1000 }), 'navigate');
  assert.equal(Ink.decide({ type: 'touch', penSeen: true, now: 9000, lastPen: 0, size: 90 }), 'ignore');
});

test('odluka: postavke unosa', () => {
  assert.equal(Ink.decide({ type: 'touch', mode: 'pen' }), 'navigate');
  assert.equal(Ink.decide({ type: 'touch', mode: 'touch', penSeen: true, now: 9000, lastPen: 0 }), 'draw');
  assert.equal(Ink.decide({ type: 'touch', mode: 'auto', penSeen: true, now: 9000, lastPen: 0 }), 'navigate');
  assert.equal(Ink.decide({ type: 'touch', size: 90 }), 'draw');
});

test('studijska platna: olovka preuzima platno od dlana, a ne obrnuto; bez olovke sve ostaje isto', () => {
  const press = (pointerType, extra) => ({ pointerType, timeStamp: 100000, width: 10, height: 10, ...extra });
  assert.equal(Ink.input.claim(press('touch'), ''), 'start');
  assert.equal(Ink.input.claim(press('mouse'), ''), 'start');
  assert.equal(Ink.input.claim(press('pen'), 'touch'), 'take');
  assert.equal(Ink.input.claim(press('touch'), 'touch'), '');
  assert.equal(Ink.input.claim(press('touch'), 'pen'), '');
  assert.equal(Ink.input.claim(press('pen'), 'mouse'), '');
  const { penSeen } = Ink.input;
  Ink.input.penSeen = true;
  try {
    assert.equal(Ink.input.claim(press('touch'), ''), '');
    assert.equal(Ink.input.claim(press('touch'), '', true), 'start');
    assert.equal(Ink.input.claim(press('touch', { width: 90 }), '', true), '');
  } finally { Ink.input.penSeen = penSeen; }
});

test('stari zapis točaka [x,y,ms,širina] i dalje prolazi provjeru', () => {
  const old = { name: 'Stara', strokes: [{ tool: 'pen', c: 0, w: 3.3, at: 1, p: [[0, 0, 0, 1], [4.5, 2, 16, 1.2], [9, 3, 40, 0.88]] }] };
  assert.equal(Ink.validate(old), true);
  for (const p of old.strokes[0].p) assert.ok(Ink.validPoint(p));
  // Nova točka iz olovke ima isti oblik.
  const w = Ink.width({ pointerType: 'pen', pressure: 0.7, altitudeAngle: 0.9 }, 1);
  const fresh = { name: 'Nova', strokes: [{ tool: 'pen', c: 0, w: 3.3, at: 1, p: [[0, 0, 0, w], [1, 1, 8, w]] }] };
  assert.equal(Ink.validate(fresh), true);
});

test('postupni prikaz olovke crta iste segmente kao puni prikaz', () => {
  const calls = (fn) => {
    const log = [];
    const c = new Proxy({}, {
      get: (_, k) => (k in c0 ? c0[k] : (...a) => log.push([k, ...a.map((v) => +(+v).toFixed(4))])),
      set: (_, k, v) => { if (k === 'lineWidth') log.push(['w', +v.toFixed(4)]); return true; },
    });
    const c0 = {};
    fn(c);
    return log.filter((l) => ['w', 'moveTo', 'quadraticCurveTo'].includes(l[0]));
  };
  const s = { tool: 'pen', c: 0, w: 3, at: 0, p: [[0, 0, 0, 1], [5, 1, 10, 1.2], [9, 4, 20, 0.9], [12, 9, 30, 1.1], [13, 15, 45, 1]] };
  const full = calls((c) => Ink.paint(c, s, ['#fff']));
  const inc = calls((c) => {
    let st = { j: 1, x: 0, y: 0 };
    st = Ink.penRun(c, { ...s, p: s.p.slice(0, 3) }, ['#fff'], s.p.slice(0, 3), st, false);
    st = Ink.penRun(c, s, ['#fff'], s.p, st, false);
    Ink.penRun(c, s, ['#fff'], s.p, st, true);
  });
  assert.deepEqual(inc, full);
});
