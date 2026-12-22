// Dijagrami (P-093): model, tekstualni zapis i raspored četiri vrste dijagrama, bez preglednika.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const { exports: X } = loadModules();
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
  assert.match(out, /^<\?xml/); assert.match(out, /&lt;b&gt;Ana &amp; &quot;Ivo&quot;/); assert.doesNotMatch(out, /<script|<b>|href|url\(/); assert.match(out, /<title>Genogram\. &lt;script&gt;<\/title>/);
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
