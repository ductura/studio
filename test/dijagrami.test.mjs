// Dijagrami (P-093): model, tekstualni zapis i raspored četiri vrste dijagrama, bez preglednika.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';

const { exports: X, ctx } = loadModules();
const D = X.dijagrami, L = X.dijagramiraspored, P = X.dijagramiplatno, U = X.dijagramiui, pro = X.pro10.Pro10;
const plain = (v) => JSON.parse(JSON.stringify(v));
// Širina teksta približno kao u fontu sučelja.
const M = (t, size) => [...t].reduce((s, c) => s + (/[ilj.,:;'!|()]/.test(c) ? 0.3 : /[mwMWŽŠ]/.test(c) ? 0.85 : 0.56), 0) * size;
const read = (kind, text) => { const r = D.fromText({ ...D.EMPTY[kind](), title: '' }, text); assert.equal(r.error, undefined, r.error + ' / ' + r.line); return r.state; };
const fails = (kind, text) => { const r = D.fromText(D.EMPTY[kind](), text); assert.ok(r.error, 'nema pogreške: ' + text); return r; };
const id = (s, t) => s.nodes.find((n) => n.t === t).id;
const ok = (r) => { assert.equal(r.error, undefined, r.error); assert.ok(D.valid(r.state)); return r; };
const at = (l, n) => { const h = l.hits.find((q) => q.id === n && !q.pts); return [h.x + h.w / 2, h.y, h]; };
function apart(s, l, name) {
  const boxes = l.hits.filter((h) => !h.pts);
  assert.equal(boxes.length, s.nodes.length, name);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
    if (s.kind === 'eko') { assert.ok(Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) >= (a.w + b.w) / 2 - 1e-6, `${name}: krugovi ${a.id} i ${b.id}`); continue; }
    assert.ok(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6, `${name}: ${a.id} preko ${b.id}`);
  }
  // Sve što se crta je na listu.
  const [x0, y0, x1, y1] = l.box;
  for (const o of l.ops) for (const [x, y] of o.pts || [[o.x, o.y]]) assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1, name + ' izvan lista');
}
const nearest = (l, node, p) => { const h = at(l, node)[2]; return Math.hypot(Math.max(h.x - p[0], 0, p[0] - h.x - h.w), Math.max(h.y - p[1], 0, p[1] - h.y - h.h)); };
function attached(s, l, name) {
  for (const h of l.hits.filter((q) => q.pts)) {
    const k = s.links.find((q) => q.id === h.id);
    const [a, b] = nearest(l, k.a, h.pts[0]) + nearest(l, k.b || k.a, h.pts.at(-1)) <= nearest(l, k.b || k.a, h.pts[0]) + nearest(l, k.a, h.pts.at(-1)) ? [k.a, k.b] : [k.b, k.a];
    assert.ok(nearest(l, a || k.a, h.pts[0]) < 8, name + ' početak veze ' + h.id);
    if (b) assert.ok(nearest(l, b, h.pts.at(-1)) < 8, name + ' kraj veze ' + h.id);
  }
}

test('primjeri i prazni dijagrami su valjani, a studio daje tri stanja oglednog rada', () => {
  for (const k of Object.keys(D.KINDS)) {
    assert.equal(D.valid(D.EXAMPLES[k]()), true, k); assert.equal(D.valid(D.EMPTY[k]()), true, k);
    assert.match(D.EXAMPLES[k]().title, /primjer/i);
    const d = D.describe(D.EXAMPLES[k]()); assert.ok(d.title.startsWith(D.KINDS[k]) && d.rows.length > 0);
  }
  const three = pro.get('diagrams').example(); assert.equal(three.length, 3); for (const s of three) assert.equal(D.valid(s), true);
});

test('neispravni zapisi se odbijaju', () => {
  const g = D.EXAMPLES.gen(), a = D.EXAMPLES.arg(), y = D.EXAMPLES.syn(), e = D.EXAMPLES.eko();
  const bad = (s, fn) => { const q = structuredClone(plain(s)); fn(q); assert.equal(D.valid(q), false, String(fn)); };
  bad(g, (q) => { q.links[0].b = 999; }); bad(g, (q) => { q.links[0].kids.push([q.links[0].a, 'b']); }); bad(g, (q) => { q.nodes[0].s = 'constructor'; });
  bad(g, (q) => { q.links[1].kids.push(q.links[0].kids[0]); }); bad(g, (q) => { q.nodes[1].id = q.nodes[0].id; }); bad(g, (q) => { q.off = { 999: [0, 0] }; }); bad(g, (q) => { q.off = { 1: [NaN, 0] }; });
  bad(a, (q) => { q.nodes[1].p = q.nodes[2].id; q.nodes[2].p = q.nodes[1].id; }); bad(a, (q) => { q.nodes[1].r = 'o'; }); bad(a, (q) => { q.nodes[1].p = 0; });
  bad(y, (q) => { q.nodes[0].y = true; }); bad(e, (q) => { q.nodes[1].c = true; }); bad(e, (q) => { q.links[0].t = 'toString'; }); bad(e, (q) => { q.part = [3, 0, 2, 1]; });
  for (const v of [null, {}, [], { v: 1, kind: '__proto__' }]) assert.equal(D.valid(v), false);
});

test('zapis tekstom i natrag daje isti dijagram, s istim oznakama elemenata', () => {
  for (const k of Object.keys(D.KINDS)) {
    const s = D.EXAMPLES[k](), t = D.toText(s), q = ok(D.fromText(s, t)).state;
    assert.equal(D.toText(q), t, k); const sorted = (v) => plain(v.nodes).sort((a, b) => a.id - b.id); assert.deepEqual(sorted(q), sorted(s), k);
    const strip = (v) => plain(v.links).map((l) => { delete l.id; if (l.k === 'par') [l.a, l.b] = [l.a, l.b].sort((a, b) => a - b); return JSON.stringify(l); }).sort();
    assert.deepEqual(strip(q), strip(s), k); assert.deepEqual(plain(q.groups), plain(s.groups));
  }
});

test('genogram iz teksta: godine, spol, vrste zajednice, blizanci, posvojenje i osobe istog imena', () => {
  const s = read('gen', 'Ivo (m, 1950-2012) + Ana (ž, 1953): brak 1975 razvod 1990\n  Ana (ž, 1976, posvojena)\n  Marko (m, 1980)\n  Luka (m, 1980, jednojajčani)\n=Ana + Pero (m): veza 1995\n  Nada (?, †)\n=Ana#2 + Jure (m)');
  const u = D.couples(s), n = s.nodes;
  assert.deepEqual(plain(n.slice(0, 2)).map((q) => [q.t, q.s, q.b, q.d, q.x]), [['Ivo', 'm', '1950', '2012', true], ['Ana', 'z', '1953', '', false]]);
  assert.deepEqual([u[0].t, u[0].y, u[0].z], ['razvedeni', '1975', '1990']); assert.deepEqual(plain(u[0].kids.map((k) => k[1])), ['p', 'b', 'b']);
  assert.deepEqual(plain(u[0].tw), [[n[3].id, n[4].id, true]]); assert.equal(u[1].a, n[1].id); assert.equal(u[2].a, n[2].id, '#2 je druga Ana');
  assert.equal(n.find((q) => q.t === 'Nada').x, true);
  assert.equal(D.toText(read('gen', D.toText(s))), D.toText(s));
  // Osobe bez imena zadržavaju svoje odnose i kad tekst mijenja njihov redoslijed.
  let e = ok(D.edit(D.EMPTY.gen(), 'partner', 1)); e = ok(D.edit(e.state, 'child', 1)); const child = e.id; e = ok(D.edit(e.state, 'parents', 1)); e = ok(D.edit(e.state, 'relation', child, e.id, 'sukob'));
  const again = ok(D.fromText(e.state, D.toText(e.state))).state, rel = (q) => { const l = q.links.find((x) => x.k === 'odnos'); return [l.a, l.b]; };
  assert.deepEqual(plain(rel(again)), plain(rel(e.state))); assert.ok(D.couples(again).some((c) => c.kids.some((k) => k[0] === child) && [c.a, c.b].includes(1)));
  const odd = read('gen', 'Ana\\, starija \\(baka\\) (ž) + C\\+\\+ (m)\n  A\\#2 (ž)'); assert.equal(odd.nodes[0].t, 'Ana, starija (baka)'); assert.equal(D.toText(read('gen', D.toText(odd))), D.toText(odd));
});

test('pogreške u tekstu imaju redak ili znak i razumljivu poruku', () => {
  assert.equal(fails('gen', 'Ana (ž)\nIvo (m, plav)').line, 2); assert.match(fails('gen', '=Nitko + Ana').error, /nije upisana/); assert.match(fails('gen', 'Ana (ž').error, /zagrada/);
  assert.match(fails('gen', 'A + B\n  C + D\n    =A').error, /nisu moguće/); assert.equal(fails('eko', 'Obitelj\nŠkola: loša').line, 2);
  assert.match(fails('arg', 'Tvrdnja\n  ! odgovor').error, /prigovor/); assert.match(fails('arg', 'Tvrdnja\nDruga').error, /jednu glavnu/);
  assert.equal(fails('syn', '[S [NP Ana] [VP čita]').at, 0); assert.match(fails('syn', '[S Ana]]').error, /viška/); assert.match(fails('syn', 'Ana').error, /zagradom/); assert.match(fails('syn', '[S [] Ana]').error, /oznaka/);
  assert.match(fails('gen', Array.from({ length: 91 }, (_, i) => 'O' + i).join('\n')).error, /najviše 90/);
});

test('označene zagrade: primjer iz zadatka, trokut, indeks i posebni znakovi', () => {
  const s = read('syn', '[S [NP Ana] [VP čita [NP knjigu]]]');
  assert.equal(D.toText(s), '[S [NP Ana] [VP čita [NP knjigu]]]'); assert.equal(s.nodes.length, 7); assert.ok(s.nodes.every((n) => !n.y));
  const t = read('syn', '[S [NP^ Ana] [VP brzo čita knjigu]]');
  assert.deepEqual(plain(t.nodes.filter((n) => n.y).map((n) => n.t)), ['NP', 'VP']); assert.equal(D.toText(t), '[S [NP^ Ana] [VP brzo čita knjigu]]');
  assert.ok(L.layout(t, M).legend.includes('Skupina koja nije raščlanjena'));
  const e = read('syn', '[S \\[a\\] b\\^ \\\\]'); assert.equal(e.nodes[1].t, '[a] b^ \\'); assert.equal(D.toText(read('syn', D.toText(e))), D.toText(e));
  // Isto stablo dodirima: korijen, oznake, riječi.
  let q = D.EMPTY.syn(); const root = q.nodes[0].id;
  let r = ok(D.edit(q, 'branch', root)); r = ok(D.edit(r.state, 'set', r.id, { t: 'NP' })); const np = r.id;
  r = ok(D.edit(r.state, 'branch', np, true)); r = ok(D.edit(r.state, 'set', r.id, { t: 'mala Ana' })); assert.equal(D.toText(r.state), '[S [NP mala Ana]]'); assert.equal(D.byId(r.state).get(np).y, true);
  r = ok(D.edit(r.state, 'split', np)); assert.equal(D.toText(r.state), '[S [NP [X mala] [X Ana]]]');
});

test('izmjene genograma: partner, djeca, redoslijed rođenja, blizanci, brisanje', () => {
  let s = D.EMPTY.gen(), r = ok(D.edit(s, 'parents', 1)); r = ok(D.edit(r.state, 'sibling', 1)); const young = r.id;
  let u = D.couples(r.state)[0]; assert.deepEqual(plain(u.kids.map((k) => k[0])), [1, young]);
  r = ok(D.edit(r.state, 'twin', young, 2)); assert.equal(D.couples(r.state)[0].tw.length, 1); r = ok(D.edit(r.state, 'sibling', young));
  const third = r.id; r = ok(D.edit(r.state, 'order', third, -1)); u = D.couples(r.state)[0]; assert.deepEqual(plain(u.kids.map((k) => k[0])), [third, 1, young], 'blizanci ostaju zajedno');
  assert.match(D.edit(r.state, 'pair', 1, u.a).error, /nije moguća/); assert.match(D.edit(r.state, 'remove', u.id).error, /ima djecu/);
  r = ok(D.edit(r.state, 'remove', u.b)); assert.equal(D.couples(r.state)[0].b, 0, 'djeca ostaju uz drugog roditelja');
  r = ok(D.edit(r.state, 'remove', third)); assert.ok(!r.state.nodes.some((n) => n.id === third)); assert.deepEqual(plain(D.couples(r.state)[0].kids.map((k) => k[0])), [1, young]);
});

test('mapa argumenata: zajedničke pretpostavke su susjedne, odgovor samo na prigovor, brisanje nosi granu', () => {
  const s = D.EXAMPLES.arg(), top = s.nodes[0].id, first = s.nodes[1].id;
  let r = ok(D.edit(s, 'argument', first, 'z', true)); const row = D.kids(r.state, top).map((n) => n.id), g = D.byId(r.state).get(first).g;
  assert.ok(g > 0); assert.equal(row.indexOf(r.id), row.indexOf(first) + 1); r = ok(D.edit(r.state, 'alone', r.id)); assert.equal(D.byId(r.state).get(first).g, 0);
  assert.match(D.edit(s, 'argument', first, 'o').error, /prigovor/); const p = s.nodes.find((n) => n.r === 'p');
  r = ok(D.edit(s, 'remove', p.id)); assert.equal(r.state.nodes.length, s.nodes.length - 3);
  r = ok(D.edit(s, 'role', p.id, 'z')); assert.ok(r.state.nodes.every((n) => n.r !== 'o'), 'odgovori bez prigovora postaju prigovori');
});

test('raspored genograma: naraštaji, redoslijed djece, muškarac lijevo, dijete ispod roditelja', () => {
  const s = D.EXAMPLES.gen(), l = L.layout(s, M), x = (t) => at(l, id(s, t))[0], y = (t) => at(l, id(s, t))[1];
  apart(s, l, 'primjer'); attached(s, l, 'primjer');
  assert.ok(y('Josip') === y('Ljubica') && y('Branko') === y('Ivana') && y('Luka') === y('Matej') && y('Josip') < y('Branko') && y('Branko') < y('Luka'));
  assert.ok(x('Luka') < x('Petra') && x('Petra') < x('Nika') && x('Nika') < x('Matej')); assert.ok(x('Josip') < x('Ruža'));
  const moved = structuredClone(plain(s)); moved.off[id(s, 'Luka')] = [900, 0]; const m = L.layout(moved, M);
  assert.ok(at(m, id(s, 'Luka'))[0] < at(m, id(s, 'Petra'))[0], 'pomak ne mijenja redoslijed rođenja'); apart(moved, m, 'pomaknuto'); attached(moved, m, 'pomaknuto');
});

test('legenda sadrži točno znakove koji su na dijagramu', () => {
  const s = read('gen', 'Ivo (m) + Ana (ž): brak'); assert.deepEqual(plain(L.layout(s, M).legend), ['Muškarac', 'Žena', 'Brak']);
  const n = ok(D.edit(s, 'relation', id(s, 'Ivo'), id(s, 'Ana'), 'sukob')).state; assert.deepEqual(plain(L.layout(n, M).legend), ['Muškarac', 'Žena', 'Brak', 'Sukob']);
  for (const [t, name] of Object.entries(D.RELATION)) assert.ok(L.layout(ok(D.edit(s, 'relation', id(s, 'Ivo'), id(s, 'Ana'), t)).state, M).legend.includes(name));
  assert.deepEqual(plain(L.layout(read('gen', 'X (?)'), M).legend), ['Spol nepoznat ili nije naveden']);
  assert.ok(!L.layout(read('arg', 'T\n  + a\n  + b'), M).legend.some((t) => /zajedno/.test(t)));
  const e = read('eko', 'O\nŠ: slaba'); assert.equal(L.layout(e, M).legend.length, 1);
  assert.equal(L.layout({ ...s, legend: false }, M).ops.some((o) => o.t === 'Muškarac'), false);
});

const LONG = ['Aleksandrina Vukosavljević-Bartolović', 'Najneprilagođenijima', 'Zvonimir', 'Otorinolaringologinja Strossmayerović', 'Ivo', 'Prekvalifikacija'];
test('oko 60 elemenata s dugim riječima: bez preklapanja, veze pričvršćene, slaže se brzo', () => {
  const people = []; let c = 0; const who = (s) => LONG[c++ % LONG.length] + ' ' + c + ' (' + s + ', 19' + (10 + c % 80) + ')';
  const grow = (d, pad) => { const first = who('m'); if (d === 3) { people.push(pad + first); return; } people.push(pad + first + ' + ' + who('ž') + ': brak 1950' + (c % 3 ? '' : ' razvod 1960')); for (let i = 0; i < 3; i++) grow(d + 1, pad + '  '); };
  grow(0, ''); for (let i = 0; i < 4; i++) people.push(who('?')); const eko = ['Obitelj Vukosavljević-Bartolović', ...Array.from({ length: 59 }, (_, i) => LONG[i % 6] + ' ' + i + ': ' + ['jaka', 'slaba', 'napeta, u oba smjera'][i % 3])];
  const arg = ['Tvrdnja ' + LONG.join(' '), ...Array.from({ length: 12 }, (_, i) => ['  ' + '+-+&'[i % 4] + ' ' + LONG.slice(0, i % 6 + 1).join(' '), ...Array.from({ length: 4 }, (_, j) => '    ' + (i % 4 === 1 ? '!' : '+') + ' ' + LONG[(i + j) % 6])].join('\n'))];
  const leaf = (i) => `[NP [AP ${LONG[i % 6].replace(/ /g, '_')}] [N ${LONG[(i + 2) % 6].split(' ')[0]}]]`, syn = `[S ${leaf(0)} [VP [V čita] ${[1, 2, 3, 4].map(leaf).join(' ')} [CP [C da] [S ${leaf(5)} [VP [V voli] ${leaf(6)} ${leaf(3)} [PP u najvećoj sveučilišnoj knjižnici] ${leaf(7)}]]]]]`;
  for (const [k, t] of [['gen', people.join('\n')], ['eko', eko.join('\n')], ['arg', arg.join('\n')], ['syn', syn]]) for (const dir of k === 'arg' ? [0, 1] : [0]) {
    const s = { ...read(k, t), dir }; const start = performance.now(), l = L.layout(s, M), ms = performance.now() - start;if(process.env.DBG)console.log(k,s.nodes.length,ms);
    assert.ok(s.nodes.length >= 55 && s.nodes.length <= 90, k + ' ' + s.nodes.length); apart(s, l, k + dir); attached(s, l, k + dir); assert.ok(ms < 3000, k + ' ' + ms);
  }
});

test('SVG je cjelovita datoteka: posebni znakovi su zaštićeni, nema skripti ni vanjskih veza', () => {
  const s = read('gen', '<b>Ana & "Ivo"</b> (ž)'); s.title = '<script>'; const out = P.svg(s, L.layout(s, M), M);
  assert.match(out, /^<\?xml/); assert.match(out, /&lt;b&gt;Ana &amp; &quot;Ivo&quot;/); assert.doesNotMatch(out, /<script|<b>|href|url\(/i); assert.match(out, /<title>Genogram\. &lt;script&gt;<\/title>/);
  for (const k of Object.keys(D.KINDS)) for (const light of [true, false]) { const q = { ...D.EXAMPLES[k](), light }, v = P.svg(q, L.layout(q, M), M); assert.doesNotMatch(v, /undefined|NaN|"#[\da-f]{8}"/i); }
});

test('boje teksta i znakova imaju kontrast najmanje 4,5:1 na obje podloge', () => {
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const T of [L.LIGHT, L.DARK]) {
    for (const k of ['ink', 'dim', 'line', 'close', 'far', 'bad', 'cut', 'house', 'gold']) assert.ok(ratio(T[k], T.bg) >= 4.5, k + ' ' + ratio(T[k], T.bg).toFixed(2));
    for (const [a, b] of [['za', 'zaBg'], ['protiv', 'protivBg'], ['odgovor', 'odgovorBg'], ['gold', 'claimBg'], ['ink', 'claimBg'], ['ink', 'protivBg']]) assert.ok(ratio(T[a], T[b]) >= 4.5, a + ' ' + ratio(T[a], T[b]).toFixed(2));
  }
});

test('tekst sučelja nema dugih crtica, a velik dijagram se dijeli na čitljive dijelove', () => {
  assert.doesNotMatch(JSON.stringify([U.HELP, U.SOURCE, D.EXAMPLES.gen(), D.EXAMPLES.arg()]), /[–—]/);
  assert.deepEqual(plain(U.divide(500, 300, 600, 360, 0.66)), [1, 1]); assert.deepEqual(plain(U.divide(2400, 700, 600, 360, 0.66)), [3, 2]);
});

// ---- review findings ----
const copy = (v) => structuredClone(plain(v));

test('dva povezana elementa na istom mjestu crtaju se, sa svakom strelicom i vrstom', () => {
  for (const tie of Object.keys(D.TIE)) for (let f = 0; f < 4; f++) {
    const s = read('eko', 'O\nA\nB: jaka, prema središtu\nC\nD'), a = s.nodes[2], o = s.nodes[0];
    const link = s.links.find((l) => l.a === a.id); link.t = tie; link.f = f;
    const h = L.layout(s, M).hits.find((q) => q.id === a.id);
    s.off[a.id] = [-Math.round(h.x + h.w / 2), -Math.round(h.y + h.h / 2)];
    assert.ok(D.valid(s));
    const l = L.layout(s, M);
    assert.ok(l.box.every(Number.isFinite) && l.ops.every((q) => !q.pts || q.pts.every((p) => p.every(Number.isFinite))), tie + ' ' + f);
    assert.ok(l.hits.some((q) => q.id === o.id));
  }
  for (const rel of Object.keys(D.RELATION)) {
    const s = read('gen', 'A (m) + B (ž): brak\n  C (m)\n  E (ž)'), c = id(s, 'C'), e = id(s, 'E');
    s.links.push({ id: 99, k: 'odnos', a: c, b: e, t: rel });
    const l = L.layout(s, M), x = (n) => at(l, n)[0];
    s.off[c] = [Math.round(x(e) - x(c)), 0];
    assert.ok(L.layout(s, M).box.every(Number.isFinite), rel);
  }
});

test('studio koji ne može nacrtati zapis ne ruši crtanje', () => {
  let depth = 0; const said = [];
  const c = { canvas: {}, save() { depth++; }, restore() { depth--; }, fillText: (t) => said.push(t), beginPath() {}, rect() {}, clip() {}, fillRect() {}, measureText: () => ({ width: 10 }) };
  pro.register('slomljen', { initial: () => ({}), valid: () => true, mount: () => {}, paint: (q) => { q.save(); q.save(); throw Error('x'); } });
  assert.doesNotThrow(() => pro.paint(c, 'slomljen', {}));
  assert.equal(depth, 0, 'save i restore su u ravnoteži');
  assert.match(said.join(' '), /nije moguće nacrtati/);
});

test('sva djeca para su u istom redu i kad partner jednoga ima dublje pretke', () => {
  const s = read('gen', 'Edo (m) + Fani (ž)\n  Cvito (m) + Dora (ž)\n    Kata (ž)\nAnte (m) + Bara (ž)\n  Kruno (m) + =Kata\n  Klara (ž)\n  Kosta (m)');
  const g = D.generations(s), row = (t) => g.get(id(s, t));
  assert.deepEqual([row('Kruno'), row('Klara'), row('Kosta'), row('Kata')], [2, 2, 2, 2]);
  assert.deepEqual([row('Ante'), row('Bara'), row('Cvito'), row('Edo')], [1, 1, 1, 0]);
  apart(s, L.layout(s, M), 'obitelj');
});

test('brak među naraštajima završava i ostaje nacrtan', () => {
  const s = read('gen', 'A (m) + B (ž)\n  C (m)\n    D (ž)\n  E (m) + =D\n    F (ž)');
  assert.ok(D.valid(s));
  apart(s, L.layout(s, M), 'među naraštajima');
});

// What the text does not fix (numbers of links and groups, order of links and twin pairs) is put in one order before comparing.
// The order of siblings in trees and of the systems of an ecomap is part of the drawing, so it is kept.
function canonical(s) {
  const q = copy(s);
  if (s.kind === 'gen') q.nodes.sort((a, b) => a.id - b.id);
  else if (s.kind === 'eko') q.nodes.sort((a, b) => b.c - a.c);
  else { const out = [], walk = (n) => { out.push(n); q.nodes.filter((k) => k.p === n.id).forEach(walk); }; q.nodes.filter((n) => !n.p).forEach(walk); q.nodes = out; }
  if (s.kind === 'arg') { const groups = new Map(); for (const n of q.nodes) if (n.g) { if (!groups.has(n.g)) groups.set(n.g, groups.size + 1); n.g = groups.get(n.g); } }
  for (const l of q.links) {
    delete l.id;
    if (l.k === 'par' && l.b && l.a > l.b) [l.a, l.b] = [l.b, l.a];
    if (l.k === 'par') l.tw.sort((a, b) => a[0] - b[0]);
    if (l.k === 'odnos' && l.a > l.b) [l.a, l.b] = [l.b, l.a];
    if (l.k === 'veza' && l.a > l.b) { [l.a, l.b] = [l.b, l.a]; l.f = l.f % 3 ? 3 - l.f : l.f; }
  }
  q.links.sort((a, b) => a.k.localeCompare(b.k) || a.a - b.a || a.b - b.b);
  q.groups = q.groups.map((g) => [...g].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  return q;
}
const same = (s, label) => {
  const r = D.fromText(s, D.toText(s));
  assert.equal(r.error, undefined, label + ': ' + r.error + '\n' + D.toText(s));
  assert.deepEqual(canonical(r.state), canonical(s), label + '\n' + D.toText(s));
};

test('nedirnut zapis ne mijenja činjenice: godine, veza bez središta, oznaka s razmakom', () => {
  const gen = read('gen', 'A (m) + B (ž): brak 1970\n  C (m)');
  for (const [t, y, z] of [['brak', '1970', '1990'], ['veza', '', '1990'], ['brak', 'oko 1950', '1950/51'], ['razvedeni', '1950,ž', 'poslije rata'], ['razdvojeni', '', '']]) {
    const s = copy(gen); Object.assign(s.links[0], { t, y, z }); same(s, [t, y, z].join());
  }
  for (const [b, d, x] of [['oko 1950', '', false], ['1950/51', '2001.', true], ['1950,ž', '', false], ['', 'u ratu (?)', true], ['1950.', '', true]]) {
    const s = copy(gen); Object.assign(s.nodes[0], { b, d, x }); same(s, [b, d, x].join());
  }
  const eko = read('eko', 'O\nA: jaka\nB: slaba'); eko.links.splice(0, 1); same(eko, 'bez veze');
  const syn = read('syn', '[S [NP Ana] [VP čita]]'); syn.nodes[0].t = 'Imenska skupina'; same(syn, 'oznaka s razmakom');
});

// Random valid diagrams, built by the studio's own edits with awkward names and years.
test('svaki valjan dijagram prolazi put u tekst i natrag bez promjene', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const one = (a) => a[rnd(a.length)];
  const names = ['Ana', 'Ivo Horvat', 'Marija', 'Đurđa-Šimić', 'A: B', '(x)', 'x + y', '=Z', 'Ime #2', 'a, b', 'c\\d', 'Ana'];
  const years = ['', '', '1950', '2001', 'oko 1950', '1950/51', '1950,ž', '1950.', 'r. 5', '? (možda)'];
  for (const kind of ['gen', 'eko', 'arg', 'syn']) for (let i = 0; i < 150; i++) {
    let s = D.EMPTY[kind]();
    const apply = (...a) => { if (a[1] === 0 && !['person', 'branch', 'argument'].includes(a[0])) return; const r = D.edit(s, ...a); if (!r.error) s = r.state; };
    for (let step = 0, to = 1 + rnd(14); step < to; step++) {
      const n = s.nodes.length ? one(s.nodes) : { id: 0 }, m = s.nodes.length ? one(s.nodes) : { id: 0 };
      if (kind === 'gen') {
        const u = s.links.filter((l) => l.k === 'par'), l = u.length ? one(u) : null;
        one([
          () => apply('partner', n.id), () => apply('child', n.id), () => apply('child', n.id), () => apply('sibling', n.id), () => apply('parents', n.id), () => apply('person'),
          () => n.id !== m.id && apply('relation', n.id, m.id, one(Object.keys(D.RELATION))),
          () => n.id !== m.id && apply('pair', n.id, m.id),
          () => apply('set', n.id, { t: one(names), s: one(['m', 'z', 'n']), b: one(years) }),
          () => { const x = rnd(2) === 1; apply('set', n.id, { x, d: x ? one(years) : '' }); },
          () => apply('set', n.id, { i: rnd(2) === 1 }),
          () => l && l.b && apply('set', l.id, { t: one(Object.keys(D.COUPLE)), y: one(years), z: one(years) }),
          () => apply('twin', n.id, rnd(3)), () => apply('house', n.id, rnd(3)), () => apply('remove', n.id), () => apply('order', n.id, one([-1, 1])),
        ])();
      } else if (kind === 'eko') {
        const l = s.links.length ? one(s.links) : null;
        one([
          () => apply('system'), () => apply('system'), () => apply('set', n.id, { t: one(names) }), () => n.id !== m.id && apply('tie', n.id, m.id),
          () => l && apply('set', l.id, { t: one(Object.keys(D.TIE)), f: rnd(4) }), () => l && apply('remove', l.id), () => apply('remove', n.id),
        ])();
      } else if (kind === 'arg') {
        one([
          () => apply('argument', n.id, one(['z', 'p'])), () => apply('argument', n.id, 'o'), () => apply('argument', n.id, 'z', true),
          () => apply('set', n.id, { t: one(['Da.', '+ tako', '- ne', '& i', '! baš', 'a: b', 'Grad treba stabla.']) }), () => n.id && apply('remove', n.id),
        ])();
      } else {
        const t = one(['NP', 'VP', 'N', 'Imenska skupina', 'X_i', 'a^', '[x]', 'čita', 'vrlo lijepu knjigu', 'c\\d']);
        one([
          () => apply('branch', n.id), () => apply('branch', n.id, true), () => apply('above', n.id), () => apply('set', n.id, { t }),
          () => apply('triangle', n.id), () => apply('split', n.id), () => n.id && apply('remove', n.id),
        ])();
      }
    }
    // Words alone under a label that were edited into one leaf keep their triangle, as the studio draws them.
    if (kind === 'syn') for (const n of s.nodes) { const k = D.kids(s, n.id); if (k.length === 1 && k[0].w && /\s/.test(k[0].t)) n.y = true; }
    if (s.nodes.length && D.valid(s)) same(s, kind + ' ' + i);
  }
});

test('jedan roditelj: crtica je u legendi i nestaje s jedinim djetetom', () => {
  const s = read('gen', 'A (ž)\n  B (m)');
  assert.ok(L.layout(s, M).legend.some((t) => /jedan .*roditelj/i.test(t)), L.layout(s, M).legend.join('; '));
  const r = ok(D.edit(s, 'remove', id(s, 'B')));
  assert.equal(r.state.links.length, 0);
});


// Time depends on the machine, so the work is measured by the points to be drawn.
const points = (l) => l.ops.reduce((n, o) => n + (o.pts ? o.pts.length : 1), 0);
test('veliki ručni pomaci: broj točaka za crtanje ne raste s duljinom crta', () => {
  const gen = D.EXAMPLES.gen();
  gen.nodes.forEach((n, i) => { gen.off[n.id] = [i % 2 ? 20000 : -20000, 0]; });
  gen.groups = [0, 1, 2].map((k) => gen.nodes.filter((_, i) => i % 3 === k).map((n) => n.id));
  assert.ok(D.valid(gen));
  assert.ok(points(L.layout(gen, M)) < 60000, 'gen ' + points(L.layout(gen, M)));
  // The largest ecomap, every tie tense and every other node pulled far away.
  const eko = read('eko', 'O\n' + Array.from({ length: 89 }, (_, i) => 'S' + i + ': napeta, u oba smjera').join('\n'));
  let next = 1000;
  for (let i = 1; eko.links.length < D.LIMIT.links; i++) eko.links.push({ id: next++, k: 'veza', a: eko.nodes[i].id, b: eko.nodes[i + 1 < 90 ? i + 1 : 1].id, t: 'napeta', f: 3 });
  eko.nodes.forEach((n, i) => { if (i) eko.off[n.id] = [i % 2 ? 20000 : -20000, i % 3 ? 20000 : -20000]; });
  assert.ok(D.valid(eko));
  const l = L.layout(eko, M);
  assert.ok(points(l) < 250000, 'eko ' + points(l));
});

test('predloženi studio: statistika ima prednost pred dijagramima', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/js/hub.js', import.meta.url), 'utf8').match(/function suggest7[\s\S]*?\n}/)[0];
  const suggest = new Function('Versions', `${src}; return suggest7;`)(X.versions);
  assert.deepEqual(['Socijalna psihologija', 'Statistika za socijalni rad', 'Socijalni rad: genogram', 'Socijalni rad', 'Lingvistika', 'Filozofija'].map(suggest), ['stats', 'stats', 'diagrams', 'diagrams', 'diagrams', 'diagrams']);
});

// ---- second review ----
test('crtač koji baci pogrešku javlja se u konzoli, jednom po studiju, a paint vraća false', () => {
  const said = [], real = console.error; const c = { canvas: {}, save() {}, restore() {}, fillText() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {} };
  pro.register('slomljen2', { initial: () => ({}), valid: () => true, mount: () => {}, paint: () => { throw Error('namjerno'); } });
  console.error = (...a) => said.push(a.join(' '));
  try { assert.equal(pro.paint(c, 'slomljen2', {}), false); pro.paint(c, 'slomljen2', {}); } finally { console.error = real; }
  assert.equal(said.length, 1); assert.match(said[0], /slomljen2/);
});

test('lanac partnera smije biti dug: djeca samohranog partnera ne odbijaju moguću obitelj', () => {
  const s = read('gen', 'Vera (ž) + Josip (m): razvedeni\n  Ana (ž)\n=Vera + Petar (m)\n=Petar\n  Ivo (m)\n    Marko (m) + =Ana');
  const g = D.generations(s), row = (t) => g.get(id(s, t));
  assert.deepEqual([row('Vera'), row('Josip'), row('Petar')], [0, 0, 0]);
  assert.deepEqual([row('Ivo'), row('Marko'), row('Ana')], [1, 2, 2]);
  apart(s, L.layout(s, M), 'lanac');
});

test('jedan upisani roditelj ima drugačiju crtu od izvanbračne zajednice, i u legendi', () => {
  const s = read('gen', 'A (ž) + B (m): veza\n  C (m)\nD (ž)\n  E (m)');
  const l = L.layout(s, M), dash = (link) => String(l.ops.find((o) => o.k === 'p' && o.id === link.id && o.pts.length === 2 && o.pts[0][1] === o.pts[1][1]).d);
  const pair = s.links.find((q) => q.b), alone = s.links.find((q) => !q.b);
  assert.notEqual(dash(pair), dash(alone));
  // Uzorci u legendi su iste duljine (40) kao crte koje ih na dijagramu zovu.
  const samples = l.ops.filter((o) => o.k === 'p' && !o.id && o.d && o.pts.length === 2 && Math.abs(o.pts[1][0] - o.pts[0][0] - 40) < 0.01).map((o) => String(o.d));
  assert.ok(samples.includes(dash(pair)) && samples.includes(dash(alone)), samples.join(' | '));
});

test('vrlo duga veza dolazi do vrha strelice i bez strelice do elementa', () => {
  for (const d of [300, 1200, 3000, 4100, 7777, 12000, 20000]) for (const t of Object.keys(D.TIE)) for (const f of [0, 1, 2, 3]) {
    const s = read('eko', 'O\nA'), a = s.nodes[1], link = s.links[0];
    link.t = t; link.f = f; s.off[a.id] = [d, Math.round(d / 3)];
    assert.ok(D.valid(s));
    const l = L.layout(s, M), own = l.ops.filter((o) => o.k === 'p' && o.id === link.id), line = own.find((o) => !o.z && o.pts.length > 2).pts, full = l.hits.find((q) => q.id === link.id).pts;
    // Strelica je duga 13, a crta staje unutar nje; bez strelice crta staje na rubu znaka.
    for (const [end, tip, arrow] of [[line.at(-1), full.at(-1), f & 1], [line[0], full[0], f & 2]]) {
      const gap = Math.hypot(end[0] - tip[0], end[1] - tip[1]);
      assert.ok(arrow ? gap <= 9 : gap <= 0.5, `${t} ${f} na ${d}: razmak ${gap}`);
    }
  }
});

test('vrlo kratka veza (krugovi gotovo dodiruju) crta se u svim vrstama i smjerovima', () => {
  let short = 0;
  for (let d = -200; d <= 200; d += 1) for (const t of Object.keys(D.TIE)) for (const f of [0, 1, 2, 3]) {
    const s = read('eko', 'O\nA'), a = s.nodes[1], link = s.links[0];
    link.t = t; link.f = f; s.off[a.id] = [0, d];
    if (!D.valid(s)) continue;
    const full = L.layout(s, M).hits.find((q) => q.id === link.id)?.pts;
    if (full && Math.hypot(full[0][0] - full.at(-1)[0], full[0][1] - full.at(-1)[1]) < 7) short++;
  }
  assert.ok(short > 0, 'uzorak nema nijedne veze kraće od 7');
});

test('Na platno odbija prikaz koji se ne može nacrtati i javlja to', async () => {
  const added = [], said = [], real = console.error;
  const c = { canvas: {}, scale() {}, save() {}, restore() {}, fillText() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {} };
  ctx.document = { createElement: () => ({ getContext: () => c }) };
  ctx.addProBoard10 = async (...a) => { added.push(a); };
  pro.register('na_platno_slomljen', { initial: () => ({}), valid: () => true, mount: () => {}, paint: () => { throw Error('namjerno'); } });
  pro.register('na_platno_dobar', { initial: () => ({}), valid: () => true, mount: () => {}, paint: () => {} });
  ctx.report = (t) => said.push(t);
  console.error = () => {};
  try {
    await run(ctx, "toBoard10({},'na_platno_slomljen',{},'',report)");
    assert.equal(added.length, 0, 'kartica s pogreškom ne postaje slika na platnu');
    assert.match(said.join(' '), /nije moguće nacrtati.*ne ide na platno/);
    await run(ctx, "toBoard10({},'na_platno_dobar',{},'',report)");
    assert.equal(added.length, 1);
  } finally { console.error = real; delete ctx.document; delete ctx.addProBoard10; delete ctx.report; }
});

test('otvaranje: na računalu cijeli dijagram s naslovom, na telefonu od gornjeg lijevog kuta; Uklopi ne ide pod gumbe', () => {
  for (const kind of Object.keys(D.KINDS)) {
    const l = L.layout(D.EXAMPLES[kind](), M), [x0, y0, x1, y1] = l.box;
    const seen = (w, h, opening) => { const f = U.framing(l, w, h, opening, M); return { ...f, left: f.x + f.k * x0, top: f.y + f.k * y0, right: f.x + f.k * x1, bottom: f.y + f.k * y1 }; };
    for (const [w, h] of [[760, 456], [374, 371]]) {
      const all = seen(w, h, false);
      assert.ok(all.left >= -0.5 && all.top >= -0.5 && all.right <= w + 0.5 && all.bottom <= h - 50, `${kind} Uklopi ${w}: ${all.bottom}`);
    }
    const desk = seen(760, 456, true);
    assert.ok(desk.k >= 0.72 && desk.top >= -0.5 && desk.left >= -0.5 && desk.right <= 760.5 && desk.y + desk.k * l.inner[3] <= 456 - 50, kind + ' računalo');
    const phone = seen(374, 371, true), title = l.ops.find((o) => o.k === 't' && o.s === 16 && o.b), first = l.hits.filter((q) => !q.pts).sort((a, b) => a.y - b.y || a.x - b.x)[0];
    const at = (x) => phone.x + phone.k * x;
    assert.ok(phone.k >= 0.72 && phone.top >= -0.5, kind + ' telefon');
    const start = at(title.x - M(title.t, 16) / 2), row = phone.y + phone.k * first.y;
    assert.ok(start >= -0.5 && start < 374 * 0.5, `${kind} početak naslova ${start}`);
    assert.ok(row >= 0 && row < 371 && at(first.x) >= -0.5 && at(first.x) < 374, `${kind} prvi red ${at(first.x)} ${row}`);
  }
});

test('obrnuta kosa crta preživi zapis tekstom u sve četiri vrste', () => {
  const odd = ['a\\b', '\\', 'kraj\\', '\\\\server\\mapa', 'br. \\#2', 'x \\[y] (z), #3'];
  const texts = (s) => s.nodes.map((n) => n.t).sort();
  for (const t of odd) {
    const gen = read('gen', 'A (m) + B (ž): brak\n  C (m)'); gen.nodes[0].t = t; gen.nodes[2].t = t + ' 2';
    const eko = read('eko', 'O\nA: jaka'); eko.nodes[0].t = t; eko.nodes[1].t = t + ' 2';
    const arg = read('arg', 'Tvrdnja\n  + Razlog'); arg.nodes[0].t = t; arg.nodes[1].t = t + ' 2';
    const syn = read('syn', '[S [N Ana]]'); syn.nodes[0].t = t; syn.nodes[2].t = t.replace(/ /g, '');
    for (const s of [gen, eko, arg, syn]) {
      assert.ok(D.valid(s), s.kind + ' ' + t);
      const back = D.fromText(s, D.toText(s)); assert.equal(back.error, undefined, `${s.kind} ${t}: ${back.error}`);
      assert.deepEqual(plain(texts(back.state)), plain(texts(s)), s.kind + ' ' + D.toText(s));
    }
  }
});
