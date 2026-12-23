// Natpisi elemenata na električnoj shemi (P-091): nijedan ne smije preko simbola ni preko drugog natpisa, ni stisnut.
// Okviri simbola računaju se ovdje, neovisno o kodu koji slaže natpise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';
import { krugovi, gustiKrug } from './fixtures/ai/odgovori.mjs';

const { ctx, exports } = loadModules();
const Zapis = exports.crtezzapis, Studio = exports.crtezstudio, Pro10 = run(ctx, 'Pro10'), Krug = Pro10.get('circuit');
const CHAR = 8; // širina znaka veća od stvarne pri 14 px

// Platno koje samo bilježi ispisani tekst.
function written(state) {
  const texts = [], own = { font: '', textAlign: 'left', measureText: (t) => ({ width: [...t].length * CHAR }), fillText(t, x, y, max) { texts.push({ t: String(t), x, y, max, align: this.textAlign }); }, createRadialGradient: () => ({ addColorStop() {} }) };
  Krug.paint(new Proxy(own, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }), state);
  return texts;
}
const boxes = (state) => written(state).filter((q) => q.y > 36 && q.y < 318).map(({ t, x, y, max, align }) => {
  const natural = [...t].length * CHAR, w = Math.min(natural, max ?? natural), x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  return { t, box: [x0, y - 7, x0 + w, y + 7], squeezed: natural > (max ?? natural) + .01 };
});
// Priključci su na ±36 s točkom polumjera 6, simboli ne sežu dalje od 21 okomito na os.
const symbol = (p) => p.r % 2 ? [p.x - 21, p.y - 42, p.x + 21, p.y + 42] : [p.x - 42, p.y - 21, p.x + 42, p.y + 21];
const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function faults(state, what) {
  const list = boxes(state), out = [];
  for (const [i, a] of list.entries()) {
    if (a.squeezed) out.push(`${what}: „${a.t}” je stisnut`);
    if (a.box[0] < 0 || a.box[2] > 600 || a.box[1] < 36 || a.box[3] > 318) out.push(`${what}: „${a.t}” izlazi iz crteža`);
    for (const p of state.parts) if (over(a.box, symbol(p))) out.push(`${what}: „${a.t}” preko simbola ${p.type} (${p.x},${p.y},${p.r})`);
    for (const b of list.slice(i + 1)) if (over(a.box, b.box)) out.push(`${what}: „${a.t}” preko natpisa „${b.t}”`);
  }
  assert.ok(list.length >= state.parts.length, what + ': svaki element ima natpis');
  return out;
}

const e = (id, vrsta, iznos, od, na) => vrsta === 'sklopka' ? { id, vrsta, stanje: iznos, od, do: na } : { id, vrsta, iznos, od, do: na };
const krug = (elementi) => JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', naslov: 'Gusti krug', elementi });
// Deset elemenata paralelno i u ljestvama, s najduljim natpisima.
const paralelno = krug([e('V1', 'izvor', 47.5, 'A', '0'), ...Array.from({ length: 9 }, (_, i) => e('R' + i, 'otpornik', 123450 + i, 'A', '0'))]);
const ljestve = krug([e('V1', 'izvor', 12, 'A', '0'), ...[['A', 'B'], ['B', '0'], ['B', 'C'], ['C', '0'], ['C', 'D'], ['D', '0'], ['D', 'E'], ['E', '0'], ['E', '0']].map(([a, b], i) => e('R' + i, 'otpornik', 999900, a, b))]);

test('krug: natpisi ne prekrivaju simbole ni druge natpise, ni na gustim shemama', async () => {
  const bad = [];
  for (const [name, raw] of Object.entries({ ...krugovi, gusti: gustiKrug, paralelno, ljestve })) {
    const r = await Studio.circuit(Zapis.read(raw, 'elektricna-shema').drawing, Krug, { budget: 3000 });
    assert.ok(!r.errors, name + ': ' + r.errors);
    bad.push(...faults(r.state, name));
  }
  assert.deepEqual(bad, []);
});

test('krug: ogledna shema studija i element uz desni rub imaju cijele natpise, decimale sa zarezom', () => {
  const first = Krug.initial();
  assert.deepEqual(faults(first, 'ogledna'), []);
  const edge = { parts: [{ type: 'V', x: 72, y: 186, r: 3, n: 9 }, { type: 'R', x: 532, y: 178, r: 1, n: 330 }], wires: [], selected: 0 };
  assert.deepEqual(faults(edge, 'rub'), []);
  const all = written({ ...first, parts: first.parts.map((p) => p.type === 'R' ? { ...p, n: 87.5 } : p) }).map((q) => q.t).join('\n');
  assert.match(all, /87,5/); assert.doesNotMatch(all, /\d\.\d/, 'decimalna točka u ispisu sheme');
});

// Oznaka podrijetla u slici sheme: na pregledu širokom 308 px (mobitel od 390 px) mora imati barem 11 px,
// cijela, bez stiskanja, i u vlastitoj traci ispod crteža.
test('slika sheme: oznaka AI alata je čitljiva na mobitelu i ne prekriva crtež', () => {
  for (const tool of ['Alat', 'Izmišljeni alat s prilično dugim nazivom za provjeru prijeloma']) {
    const state = Krug.initial(), texts = [], scales = [];
    let font = '';
    const own = { measureText: (t) => ({ width: [...t].length * parseFloat(font.match(/(\d+)px/)?.[1] || 14) * .55 }), fillText(t, x, y, max) { texts.push({ t: String(t), y, max, georgia: font.includes('Georgia'), size: parseFloat(font.match(/(\d+)px/)[1]) }); }, scale: (x, y) => scales.push(y), createRadialGradient: () => ({ addColorStop() {} }) };
    const c = new Proxy(own, { get: (o, k) => k === 'font' ? font : k in o ? o[k] : () => {}, set: (o, k, v) => { if (k === 'font') font = v; else o[k] = v; return true; } });
    Pro10.show(c, 'circuit', state, [{ id: 'a', tool, at: Date.UTC(2026, 11, 22, 12) }]);
    const label = texts.filter((q) => q.georgia);
    const whole = label.map((q) => q.t).join(' ');
    assert.ok(whole.includes('navedeno: iz AI alata') && whole.includes(tool) && whole.includes('2026'), 'cijela oznaka ispod crteža: ' + whole);
    for (const q of label) {
      assert.ok(q.size * 308 / 600 >= 11, `${q.size} px na platnu od 600 premalo je`);
      assert.ok([...q.t].length * q.size * .55 <= 600, 'redak stane bez stiskanja: ' + q.t);
      assert.ok(q.y - q.size / 2 >= 360 * scales[0] - .5 && q.y + q.size / 2 <= 360.5, 'redak je u traci');
    }
  }
});
