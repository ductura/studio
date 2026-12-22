// Neovisna provjera brojeva koji stoje uz crtež iz AI odgovora (P-091). Očekivane vrijednosti računa rješavač napisan ovdje
// (metoda čvorova za krug, metoda pomaka za nosač), bez ijedne funkcije aplikacije za proračun. Sjeme je stalno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules, run } from './pomocno/moduli.mjs';

const { ctx, exports } = loadModules();
const Zapis = exports.crtezzapis, Studio = exports.crtezstudio, Pro10 = run(ctx, 'Pro10'), Krug = Pro10.get('circuit'), Greda = Pro10.get('beams');
const Nosaci = run(ctx, 'Nosaci'), PRESETS = run(ctx, 'NosaciPostupak.PRESETS');

const generator = (seed) => (n) => Math.floor((seed = (seed * 48271) % 2147483647) / 2147483647 * n);
// Gaussova eliminacija s izborom stožera; null kad sustav nema jedno rješenje.
function solveSystem(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]), size = A.map((r) => Math.max(...r.map(Math.abs), 1e-300));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) / size[r] > Math.abs(M[p][c]) / size[p]) p = r;
    if (Math.abs(M[p][c]) / size[p] < 1e-9) return null;
    [M[c], M[p]] = [M[p], M[c]]; [size[c], size[p]] = [size[p], size[c]];
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; if (k) for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / M[i][i];
  return x;
}
// „1,234 kΩ” ili „−5,5” u broj.
const PREFIX = { p: 1e-12, n: 1e-9, µ: 1e-6, m: 1e-3, k: 1e3, M: 1e6 };
const number = (t) => Number(t.replace(/\./g, '').replace(',', '.').replace('−', '-'));
const value = (t, unit) => { const m = new RegExp(`^([−-]?[\\d.,]+) ([pnµmkM]?)${unit}$`).exec(t.trim()); assert.ok(m, `„${t}” nije ${unit}`); return number(m[1]) * (PREFIX[m[2]] || 1); };

// ---- električna shema -------------------------------------------------------
// Istosmjerno ustaljeno stanje. Vraća {refused} ili napon i struju svakog elementa.
function circuit(parts) {
  const names = [...new Set(parts.flatMap((p) => [p.od, p.do]))];
  const component = (kinds) => { const up = new Map(names.map((n) => [n, n])), find = (n) => up.get(n) === n ? n : find(up.get(n)); for (const p of parts) if (kinds(p)) up.set(find(p.od), find(p.do)); return find; };
  if (names.some((n) => parts.filter((p) => p.od === n || p.do === n).length < 2)) return { refused: 'open' };
  const all = component(() => true); if (new Set(names.map(all)).size > 1) return { refused: 'apart' };
  const closed = (p) => p.vrsta === 'sklopka' && p.stanje === 'zatvorena';
  const through = component((p) => ['izvor', 'otpornik', 'zaruljica', 'zavojnica'].includes(p.vrsta) || closed(p));
  if (parts.some((p) => p.vrsta === 'strujni-izvor' && through(p.od) !== through(p.do))) return { refused: 'path' };
  const main = through(parts.find((p) => p.vrsta === 'izvor').do);
  if (parts.some((p) => ['izvor', 'strujni-izvor'].includes(p.vrsta) && through(p.od) !== main)) return { refused: 'island' };
  // Zavojnica premoštena zatvorenim sklopkama: podjela struje između njih nije određena.
  const bridge = component(closed);
  if (parts.some((p) => p.vrsta === 'zavojnica' && bridge(p.od) === bridge(p.do))) return { refused: 'bridged' };
  // Zatvorene sklopke spajaju čvorove. Nepoznanice: potencijali i struje izvora napona (zavojnica je izvor od 0 V).
  const node = component(closed), ground = node(parts.find((p) => p.vrsta === 'izvor').do);
  const sources = parts.filter((p) => p.vrsta === 'izvor' || p.vrsta === 'zavojnica');
  if (sources.some((p) => node(p.od) === node(p.do))) return { refused: 'short' };
  const nodes = [...new Set(names.filter((n) => through(n) === main).map(node))].filter((n) => n !== ground), used = sources.filter((p) => through(p.od) === main);
  const size = nodes.length + used.length, A = Array.from({ length: size }, () => Array(size).fill(0)), b = Array(size).fill(0), at = (n) => nodes.indexOf(node(n));
  for (const p of parts) {
    if (through(p.od) !== main) continue;
    const i = at(p.od), j = at(p.do);
    if (p.vrsta === 'otpornik' || p.vrsta === 'zaruljica') { const g = 1 / p.iznos; if (node(p.od) === node(p.do)) continue; if (i >= 0) A[i][i] += g; if (j >= 0) A[j][j] += g; if (i >= 0 && j >= 0) { A[i][j] -= g; A[j][i] -= g; } }
    // Struja strujnog izvora ulazi u čvor „od”.
    if (p.vrsta === 'strujni-izvor') { if (i >= 0) b[i] += p.iznos; if (j >= 0) b[j] -= p.iznos; }
  }
  // Struja izvora k teče iz njega u čvor „od”.
  used.forEach((p, k) => { const row = nodes.length + k, i = at(p.od), j = at(p.do); if (i >= 0) { A[i][row] -= 1; A[row][i] += 1; } if (j >= 0) { A[j][row] += 1; A[row][j] -= 1; } b[row] = p.vrsta === 'izvor' ? p.iznos : 0; });
  const x = solveSystem(A, b); if (!x) return { refused: 'short' };
  const volt = (n) => through(n) !== main ? null : node(n) === ground ? 0 : x[at(n)];
  return {
    of: parts.map((p) => {
      const a = volt(p.od), c = volt(p.do), u = a === null || c === null ? null : Math.abs(a - c), k = used.indexOf(p);
      const i = p.vrsta === 'strujni-izvor' ? p.iznos : k >= 0 ? Math.abs(x[nodes.length + k]) : p.vrsta === 'kondenzator' ? 0 : p.vrsta === 'sklopka' ? (closed(p) ? null : 0) : u === null ? 0 : u / p.iznos;
      return { u, i };
    }),
  };
}
const REASON = { open: /samo jedan priključak/, apart: /nije u jednom dijelu/, path: /nema zatvoren put/, island: /odvojen.*od prvog izvora/, short: /kratki spoj/, bridged: /premoštena/ };
const CODE = { izvor: 'V', 'strujni-izvor': 'A', otpornik: 'R', zaruljica: 'L', kondenzator: 'C', zavojnica: 'H', sklopka: 'S' };

function randomCircuit(rnd) {
  const names = ['0', 'A', 'B', 'C', 'D'].slice(0, 2 + rnd(4)), R = [1, 10, 47, 100, 220, 1000, 4700, 100000, 1000000];
  const make = (vrsta, k, od, to) => {
    const id = CODE[vrsta] + k;
    if (vrsta === 'sklopka') return { id, vrsta, stanje: rnd(3) ? 'zatvorena' : 'otvorena', od, do: to };
    const iznos = vrsta === 'izvor' ? (1 + rnd(480)) / 10 : vrsta === 'strujni-izvor' ? (1 + rnd(1000)) / 1000 : vrsta === 'kondenzator' ? 1e-6 : vrsta === 'zavojnica' ? 0.001 : R[rnd(R.length)];
    return { id, vrsta, iznos, od, do: to };
  };
  const pool = ['otpornik', 'otpornik', 'otpornik', 'otpornik', 'zaruljica', 'izvor', 'strujni-izvor', 'kondenzator', 'zavojnica', 'sklopka'];
  // Petlja kroz sve čvorove, pa dodatni elementi među slučajnim čvorovima.
  const parts = names.map((n, i) => make(i ? pool[rnd(pool.length)] : 'izvor', i + 1, names[(i + 1) % names.length], n));
  for (let extra = rnd(5); extra; extra--) { const a = rnd(names.length), c = (a + 1 + rnd(names.length - 1)) % names.length; parts.push(make(pool[rnd(pool.length)], parts.length + 1, names[a], names[c])); }
  // Ponekad prekinuta petlja, a ponekad drugi krug s izvorom iza kondenzatora ili otvorene sklopke.
  if (!rnd(12) && parts.length > 2) parts.splice(1 + rnd(parts.length - 1), 1);
  if (!rnd(8)) { const k = parts.length; parts.push(rnd(2) ? make('kondenzator', k + 1, names[0], 'X') : { id: 'Sg', vrsta: 'sklopka', stanje: 'otvorena', od: names[0], do: 'X' }, make('izvor', k + 2, 'X', 'Y'), make('otpornik', k + 3, 'X', 'Y'), make('kondenzator', k + 4, 'Y', names[1])); }
  return parts.slice(0, 10);
}

test('krug: brojevi uz shemu slažu se s neovisnim proračunom na nekoliko stotina slučajnih krugova', async () => {
  const rnd = generator(20261222), seen = {};
  let solved = 0;
  for (let round = 0; solved < 300; round++) {
    assert.ok(round < 3000);
    const parts = randomCircuit(rnd), want = circuit(parts);
    const read = Zapis.read(JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', elementi: parts }), 'elektricna-shema');
    assert.ok(read.ok, JSON.stringify(read.errors));
    const what = () => `${round}: ${JSON.stringify(parts)}`;
    if (want.refused) {
      // Rijetko se prvo javi drugi, jednako opravdan razlog.
      const got = await Studio.circuit(read.drawing, Krug, { budget: 0 });
      assert.ok(got.errors, 'mora biti odbijen (' + want.refused + ') ' + what()); assert.match(got.errors.join(' '), new RegExp(Object.values(REASON).map((r) => r.source).join('|')), what());
      seen[want.refused] = (seen[want.refused] || 0) + 1; continue;
    }
    const got = await Studio.circuit(read.drawing, Krug, { budget: 0 });
    assert.ok(!got.errors, got.errors?.join(' ') + ' ' + what()); solved++;
    // Studio stavlja izvore napona naprijed i sam numerira po vrsti.
    const order = [...parts.keys()].sort((a, b) => (parts[b].vrsta === 'izvor') - (parts[a].vrsta === 'izvor')), seq = {};
    for (const i of order) {
      const p = parts[i], code = CODE[p.vrsta], name = code + (seq[code] = (seq[code] || 0) + 1), line = got.results.find((t) => t.startsWith(name + ': '));
      if (p.vrsta === 'sklopka') continue;
      assert.ok(line, name + ' ' + what());
      const { u, i: amp } = want.of[i], text = line.slice(name.length + 2);
      if (u === null) { assert.match(text, /nije spojen|ne može odrediti/, what()); continue; }
      const [volts, amps] = text.split(/, (?=[−\d])/);
      const same = (a, b, floor) => Math.abs(a - b) <= 6e-4 * Math.abs(b) + floor;
      assert.ok(same(value(volts, 'V'), u, 1e-9), `${name} U ${volts} umjesto ${u} ${what()}`);
      assert.ok(same(value(amps, 'A'), amp, 1e-9), `${name} I ${amps} umjesto ${amp} ${what()}`);
    }
  }
  for (const reason of ['open', 'path', 'island', 'short', 'bridged']) assert.ok(seen[reason] >= 3, reason + ' ' + JSON.stringify(seen));
});

// ---- nosač -------------------------------------------------------------------
// Metoda pomaka za ravninski okvir. Zglob daje svakom kraju štapa vlastiti zaokret; oslonci brišu retke.
function frame(nodes, members, loads) {
  const turn = members.map((m) => { const a = nodes[m.a], b = nodes[m.b]; return b.x < a.x || b.x === a.x && b.y < a.y; });
  let dofs = 3 * nodes.length;
  const list = members.map((m, k) => {
    const [a, b] = turn[k] ? [m.b, m.a] : [m.a, m.b], A = nodes[a], B = nodes[b], L = Math.hypot(B.x - A.x, B.y - A.y), c = (B.x - A.x) / L, s = (B.y - A.y) / L, P = m.preset;
    const ra = A.zglob ? dofs++ : 3 * a + 2, rb = B.zglob ? dofs++ : 3 * b + 2;
    return { a, b, L, c, s, map: [3 * a, 3 * a + 1, ra, 3 * b, 3 * b + 1, rb], EA: P.E * P.A * 100, EI: P.E * P.I * 0.01, fe: [0, 0, 0, 0, 0, 0] };
  });
  const K = Array.from({ length: dofs }, () => Array(dofs).fill(0)), F = Array(dofs).fill(0), applied = Array(dofs).fill(0);
  for (const l of loads) {
    if (l.vrsta === 'sila') { const d = { dolje: [0, -1], gore: [0, 1], lijevo: [-1, 0], desno: [1, 0] }[l.smjer]; F[3 * l.node] += d[0] * l.iznos; F[3 * l.node + 1] += d[1] * l.iznos; applied[3 * l.node] += d[0] * l.iznos; applied[3 * l.node + 1] += d[1] * l.iznos; }
    if (l.vrsta === 'moment') { F[3 * l.node + 2] += l.iznos; applied[3 * l.node + 2] += l.iznos; }
    if (l.vrsta === 'kontinuirano') {
      const e = list[l.member], end = l.iznosKraj ?? l.iznos;
      // q1 na početku elementa, q2 na kraju; „od” iz odgovora nosi iznos.
      const per = l.po === 'tlocrtu' ? Math.abs(e.c) : 1, [q1, q2] = (l.od === e.a ? [l.iznos, end] : [end, l.iznos]).map((q) => q * per);
      // Opterećenje prema dolje u osima štapa: uzduž -q·s, okomito -q·c.
      const n1 = -q1 * e.s, n2 = -q2 * e.s, v1 = -q1 * e.c, v2 = -q2 * e.c, L = e.L;
      const add = [L * (2 * n1 + n2) / 6, L * (7 * v1 + 3 * v2) / 20, L * L * (3 * v1 + 2 * v2) / 60, L * (n1 + 2 * n2) / 6, L * (3 * v1 + 7 * v2) / 20, -L * L * (2 * v1 + 3 * v2) / 60];
      add.forEach((x, i) => { e.fe[i] += x; });
    }
  }
  for (const e of list) {
    const { L, c, s, EA, EI } = e, a = EA / L, b = 12 * EI / L ** 3, d = 6 * EI / L ** 2, f = 4 * EI / L, g = 2 * EI / L;
    e.k = [[a, 0, 0, -a, 0, 0], [0, b, d, 0, -b, d], [0, d, f, 0, -d, g], [-a, 0, 0, a, 0, 0], [0, -b, -d, 0, b, -d], [0, d, g, 0, -d, f]];
    e.T = Array.from({ length: 6 }, () => Array(6).fill(0));
    for (const o of [0, 3]) { e.T[o][o] = c; e.T[o][o + 1] = s; e.T[o + 1][o] = -s; e.T[o + 1][o + 1] = c; e.T[o + 2][o + 2] = 1; }
    for (let i = 0; i < 6; i++) for (let q = 0; q < 6; q++) {
      F[e.map[i]] += e.T[q][i] * e.fe[q];
      for (let j = 0; j < 6; j++) for (let r = 0; r < 6; r++) K[e.map[i]][e.map[j]] += e.T[q][i] * e.k[q][r] * e.T[r][j];
    }
  }
  const held = new Set();
  nodes.forEach((n, i) => {
    if (n.oslonac === 'uklijesteno' || n.oslonac === 'nepomicni') { held.add(3 * i); held.add(3 * i + 1); }
    if (n.oslonac === 'pomicni') held.add(3 * i + 1);
    if (n.oslonac === 'uklijesteno' && !n.zglob) held.add(3 * i + 2);
    // Zaokret čvora sa zglobom nema nitko: nije nepoznanica.
    if (n.zglob) held.add(3 * i + 2);
  });
  const free = [...Array(dofs).keys()].filter((i) => !held.has(i));
  const x = solveSystem(free.map((i) => free.map((j) => K[i][j])), free.map((i) => F[i]));
  if (!x) return null;
  const U = Array(dofs).fill(0); free.forEach((i, k) => { U[i] = x[k]; });
  const R = nodes.map(() => [0, 0, 0]);
  for (const e of list) {
    const u = e.T.map((row) => row.reduce((s, v, j) => s + v * U[e.map[j]], 0));
    const end = e.k.map((row, i) => row.reduce((s, v, j) => s + v * u[j], 0) - e.fe[i]);
    for (const [o, n] of [[0, e.a], [3, e.b]]) { R[n][0] += e.c * end[o] - e.s * end[o + 1]; R[n][1] += e.s * end[o] + e.c * end[o + 1]; R[n][2] += end[o + 2]; }
  }
  R.forEach((r, i) => { for (let j = 0; j < 3; j++) r[j] -= applied[3 * i + j]; });
  const comps = (n) => ({ uklijesteno: n.zglob ? 2 : 3, nepomicni: 2, pomicni: 1 })[n.oslonac] || 0;
  const degree = 3 * members.length - list.reduce((s, e) => s + !!nodes[e.a].zglob + !!nodes[e.b].zglob, 0) + nodes.reduce((s, n) => s + comps(n), 0) - 3 * nodes.length + nodes.filter((n) => n.zglob).length;
  return { R, degree };
}

function randomBeam(rnd) {
  const count = 2 + rnd(4), nodes = [{ x: 0, y: 0 }];
  // Uglavnom ravna greda, ponekad koljeno ili stup.
  for (let i = 1; i < count; i++) { const p = nodes[i - 1], bend = rnd(5); nodes.push(bend === 0 ? { x: p.x, y: p.y + 1 + rnd(4) } : bend === 1 ? { x: p.x + 1 + rnd(4), y: p.y + rnd(5) - 2 } : { x: p.x + 1 + rnd(5) + rnd(2) / 2, y: p.y }); }
  nodes.forEach((n, i) => {
    n.id = 'N' + i;
    const s = i === 0 ? ['uklijesteno', 'nepomicni', 'pomicni'][rnd(3)] : [null, null, 'pomicni', 'nepomicni', 'uklijesteno'][rnd(i === count - 1 ? 5 : 3)];
    if (s) n.oslonac = s;
    if (i && i < count - 1 && !rnd(6)) n.zglob = true;
  });
  const members = nodes.slice(1).map((_, i) => rnd(3) ? { a: i, b: i + 1 } : { a: i + 1, b: i });
  const loads = [];
  for (let k = 1 + rnd(3); k; k--) {
    const kind = rnd(4), node = rnd(count), member = rnd(members.length), m = members[member];
    if (kind === 0 && !nodes[node].zglob) loads.push({ vrsta: 'moment', node, iznos: rnd(41) - 20 });
    else if (kind < 2) loads.push({ vrsta: 'sila', node, iznos: 1 + rnd(50), smjer: ['dolje', 'dolje', 'gore', 'lijevo', 'desno'][rnd(5)] });
    else {
      // Na okomitom štapu tlocrt nema duljine, a na vodoravnom su oba značenja ista.
      const flat = nodes[m.a].y === nodes[m.b].y, upright = nodes[m.a].x === nodes[m.b].x, po = upright ? (rnd(2) ? 'duljini' : null) : flat && !rnd(3) ? null : ['duljini', 'tlocrtu'][rnd(2)];
      loads.push({ vrsta: 'kontinuirano', member, od: rnd(2) ? m.a : m.b, iznos: 1 + rnd(30), ...(rnd(2) ? { iznosKraj: rnd(30) } : {}), ...(po || !(upright || flat) ? { po: po || 'duljini' } : {}) });
    }
  }
  const section = PRESETS[rnd(PRESETS.length)];
  for (const m of members) { m.preset = rnd(2) ? section : PRESETS.find((p) => p.n === 'IPE 300'); m.named = m.preset === section; }
  return { nodes, members, loads };
}

test('nosač: reakcije i stupanj neodređenosti slažu se s neovisnim proračunom na nekoliko stotina slučajnih nosača', () => {
  const rnd = generator(5489);
  let solved = 0, labile = 0;
  for (let round = 0; solved < 300; round++) {
    assert.ok(round < 3000);
    const { nodes, members, loads } = randomBeam(rnd);
    const answer = {
      ductura: 'crtez-1', vrsta: 'shema-nosaca', cvorovi: nodes,
      stapovi: members.map((m) => ({ od: nodes[m.a].id, do: nodes[m.b].id, ...(m.named ? { presjek: m.preset.n } : {}) })),
      opterecenja: loads.map(({ node, member, ...l }) => l.vrsta === 'kontinuirano' ? { ...l, od: nodes[l.od].id, do: nodes[l.od === members[member].a ? members[member].b : members[member].a].id } : { ...l, cvor: nodes[node].id }),
    };
    const what = () => `${round}: ${JSON.stringify(answer)}`;
    const read = Zapis.read(JSON.stringify(answer), 'shema-nosaca'); assert.ok(read.ok, JSON.stringify(read.errors) + what());
    const got = Studio.beam(read.drawing, Greda, { solve: Nosaci.solve, PRESETS }), want = frame(nodes, members, loads);
    if (!want) { assert.ok(got.errors, 'labilan nosač mora biti odbijen ' + what()); assert.match(got.errors.join(' '), /labilna|križaju|leži na štapu/, what()); labile++; continue; }
    if (got.errors) { assert.match(got.errors.join(' '), /križaju|leži na štapu/, what()); continue; }
    solved++;
    assert.equal(got.results[0], want.degree ? `Nosač je ${want.degree} × statički neodređen.` : 'Nosač je statički određen.', what());
    const scale = Math.max(1, ...want.R.flat().map(Math.abs));
    nodes.forEach((n, i) => {
      if (!n.oslonac) return;
      const letter = String.fromCharCode(65 + i), line = got.results.find((t) => t.startsWith(`Reakcija u ${letter}: `)); assert.ok(line, letter + what());
      for (const [j, name, unit] of [[0, 'vodoravno', 'kN'], [1, 'okomito', 'kN'], [2, 'moment', 'kNm']]) {
        const m = new RegExp(`${name} ([−-]?[\\d.,]+) ${unit}`).exec(line), shown = m ? number(m[1]) : 0;
        assert.ok(Math.abs(shown - want.R[i][j]) <= 6e-4 + 2e-6 * scale, `${letter} ${name}: ${shown} umjesto ${want.R[i][j]} (${line}) ${what()}`);
      }
    });
  }
  assert.ok(labile >= 20, 'labilnih ' + labile);
});

// ---- dvosmisleni i nepodržani odgovori ---------------------------------------
const el = (id, vrsta, iznos, od, to) => vrsta === 'sklopka' ? { id, vrsta, stanje: iznos, od, do: to } : { id, vrsta, iznos, od, do: to };
const readCircuit = (elementi) => Zapis.read(JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', elementi }), 'elektricna-shema');
const beamAnswer = (cvorovi, stapovi, opterecenja) => Studio.beam(Zapis.read(JSON.stringify({ ductura: 'crtez-1', vrsta: 'shema-nosaca', cvorovi, stapovi, opterecenja }), 'shema-nosaca').drawing, Greda, { solve: Nosaci.solve, PRESETS });

test('krug: izvor odvojen kondenzatorom ili otvorenom sklopkom odbija se s razlogom', async () => {
  for (const gap of [el('C1', 'kondenzator', 1e-6, 'A', 'C'), el('S1', 'sklopka', 'otvorena', 'A', 'C')]) {
    const r = readCircuit([el('V1', 'izvor', 9, 'A', '0'), el('R1', 'otpornik', 100, 'A', '0'), gap, el('V2', 'izvor', 5, 'C', 'D'), el('R2', 'otpornik', 100, 'C', 'D'), el('C2', 'kondenzator', 1e-6, 'D', '0')]);
    const got = await Studio.circuit(r.drawing, Krug, { budget: 0 });
    assert.match(got.errors?.join(' ') || '', /„V2”.*odvojen.*od prvog izvora/);
  }
});

test('krug: nazivi čvorova koji se razlikuju samo velikim slovom odbijaju se', () => {
  const r = readCircuit([el('V1', 'izvor', 9, 'A', '0'), el('R1', 'otpornik', 100, 'A', 'b'), el('R2', 'otpornik', 100, 'b', '0'), el('R3', 'otpornik', 100, 'A', 'B'), el('R4', 'otpornik', 100, 'B', '0')]);
  assert.equal(r.ok, false); assert.match(r.errors.join(' '), /„b” i „B”/);
});

test('nosač: štapovi koji se križaju bez čvora odbijaju se, a smjer kontinuiranog opterećenja piše', () => {
  const c = (id, x, y, oslonac) => ({ id, x, y, ...(oslonac ? { oslonac } : {}) });
  const cross = beamAnswer([c('A', 0, 0, 'uklijesteno'), c('B', 4, 4), c('C', 0, 4), c('D', 4, 0, 'uklijesteno')], [{ od: 'A', do: 'B' }, { od: 'D', do: 'C' }, { od: 'C', do: 'B' }], []);
  assert.match(cross.errors?.join(' ') || '', /Štapovi A-B i D-C križaju se.*čvor/);
  const down = beamAnswer([c('A', 0, 0, 'nepomicni'), c('B', 4, 0, 'pomicni')], [{ od: 'A', do: 'B' }], [{ vrsta: 'kontinuirano', od: 'A', do: 'B', iznos: 5 }, { vrsta: 'kontinuirano', od: 'A', do: 'B', iznos: -2 }]);
  assert.ok(down.list.includes('Kontinuirano na AB: 5 kN/m prema dolje'), down.list.join('; '));
  assert.ok(down.list.includes('Kontinuirano na AB: 2 kN/m prema gore'), down.list.join('; '));
});
