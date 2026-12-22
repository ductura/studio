// "Gdje sam pogriješio?": cijeli postupci za kvadratne jednadžbe, napravljeni iz zadanih rješenja, i isti postupci s jednom školskom pogreškom.
// Što je ispravno zna se iz načina na koji je postupak složen, a ne iz studija. Pravilo: ispravan redak nikad nije "ne slijedi", a
// pogrešan nikad "slijedi"; kad studio ne može dokazati ni jedno, kaže da ne može provjeriti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './pomocno/moduli.mjs';

const K = loadModules().exports.koraci14;
let seed = 20261222;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), nz = (a, b) => ri(a, b) || nz(a, b);
const z = (v) => String(v).replace('.', ','), p = (v) => (v < 0 ? `(${z(v)})` : z(v)), gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const fr = (a, b) => { const d = gcd(a, b) * (b < 0 ? -1 : 1); return b / d === 1 ? String(a / d) : `${a / d}/${b / d}`; };
const co = (k, s, first) => (!k ? '' : (k < 0 ? '-' : first ? '' : '+') + (Math.abs(k) === 1 && s ? '' : z(Math.abs(k))) + s);
const eq = (a, b, c, x = 'x') => co(a, x + '^2', 1) + co(b, x) + co(c, '') + '=0';
const pm = (a) => (a < 0 ? '-' : '+') + Math.abs(a), sg = (a) => (a < 0 ? '+' + -a : '-' + a), r2 = (v) => z((Math.round(v * 100) / 100).toFixed(2));

// Postupak: [zadatak, reci, pogreške], a pogreška je [naziv, indeks retka, pogrešan redak, broj redaka koji ostaju].
const postupci = [], dodaj = (vrsta, task, lines, ...errors) => { postupci.push({ vrsta, task, lines, bad: null }); for (const [ime, at, line] of errors) if (line !== lines[at]) postupci.push({ vrsta, task, lines: [...lines.slice(0, at), line], bad: at, ime }); };

for (let i = 0; i < 60; i++) {
  // a(x − m/k)(x − n) s cijelim koeficijentima
  const k = ri(1, 3), l = nz(-2, 2), n = nz(-6, 6), m = nz(-7, 7), a = k * l, b = -l * (m + k * n), c = l * m * n;
  const D = b * b - 4 * a * c, s = Math.sqrt(D), u = 4 * a * c, task = eq(a, b, c);
  if (!b || !D) continue;
  const x1 = fr(-b + s, 2 * a), x2 = fr(-b - s, 2 * a), mid = `${b * b}${sg(u)}`, dl = `D=b^2-4ac=${mid}=${D}`, f = `(-b±√D)/(2a)`, nums = `(${-b}±${s})/${p(2 * a)}`, both = `x=${x1} ili x=${x2}`;
  const krivi = `D=b^2-4ac=${b * b}${pm(u)}=${b * b + u}`;
  dodaj('formula, jedan redak', task, [dl, `x=${f}=${nums}`, both], ['predznak od 4ac', 0, krivi], ['b umjesto -b', 1, `x=${f}=(${b}±${s})/${p(2 * a)}`], ['nazivnik a umjesto 2a', 1, `x=(-b±√D)/a=(${-b}±${s})/${p(a)}`], ['krivi predznak rješenja', 2, `x=${fr(b - s, 2 * a)} ili x=${fr(b + s, 2 * a)}`]);
  dodaj('formula, a, b, c', task, [`a=${a}, b=${b}, c=${c}`, 'D=b^2-4ac', `D=${mid}`, `D=${D}`, `√D=${s}`, `x1=(-b+√D)/(2a)=(${-b}+${s})/${p(2 * a)}=${x1}`, `x2=(-b-√D)/(2a)=(${-b}-${s})/${p(2 * a)}=${x2}`],
    ['predznak od b', 0, `a=${a}, b=${-b}, c=${c}`], ['korijen', 4, `√D=${s + 1}`], ['nazivnik 2', 5, `x1=(-b+√D)/2=(${-b}+${s})/2=${fr(-b + s, 2)}`], ['x2 jednak x1', 6, `x2=(-b-√D)/(2a)=(${-b}+${s})/${p(2 * a)}=${x1}`]);
  dodaj('formula bez D', task, [`x1,2=(-b±√(b^2-4ac))/(2a)=(${-b}±√(${p(b)}^2-4*${p(a)}*${p(c)}))/(2*${p(a)})=${nums}`, `x1=${x1}, x2=${x2}`], ['plus pod korijenom', 0, `x1,2=(-b±√(b^2-4ac))/(2a)=(${-b}±√${b * b + 2 * Math.abs(u) + 1})/${p(2 * a)}`], ['b umjesto -b', 0, `x1,2=(b±√(b^2-4ac))/(2a)=(${b}±${s})/${p(2 * a)}`]);
  dodaj('samo brojevi', task, [`D=${mid}=${D}`, `x1=(${-b}+${s})/${p(2 * a)}`, `x2=(${-b}-${s})/${p(2 * a)}`, `x1=${x1}, x2=${x2}`], ['predznak od 4ac', 0, `D=${b * b}${pm(u)}=${b * b + u}`], ['polovica', 1, `x1=(${-b}+${s})/${p(a)}`]);
  dodaj('rastavljanje', task, [`${l === 1 ? '' : l === -1 ? '-' : l}(${co(k, 'x', 1)}${sg(m)})(x${sg(n)})=0`, `${co(k, 'x', 1)}${sg(m)}=0 ili x${sg(n)}=0`, `x=${fr(m, k)} ili x=${n}`], ['predznak u zagradi', 0, `(${co(k, 'x', 1)}${pm(m)})(x${sg(n)})=0`], ['predznak rješenja', 2, `x=${fr(-m, k)} ili x=${n}`], ['izgubljeno rješenje', 2, `x=${n}`]);
  if (l !== 1) { // zapisano dijeljenje, pa novi koeficijenti; zatim isto bez zapisa
    const [A, B, C] = [a / l, b / l, c / l], d = D / l / l, q = Math.abs(s / l), t = `x=(-b±√D)/(2a)=(${-B}±${q})/${2 * A}`;
    dodaj('dijeljenje jednadžbe', task, [`a=${a}, b=${b}, c=${c}`, eq(A, B, C), `D=b^2-4ac=${B * B}${sg(4 * A * C)}=${d}`, t, both], ['nije podijeljen zadnji član', 1, eq(A, B, c)], ['stari b uz novi a', 3, `x=(${-b}±${q})/${2 * A}`]);
    dodaj('dijeljenje bez zapisa', task, [`D=b^2-4ac=${B * B}${sg(4 * A * C)}=${d}`, t, both], ...(l === -1 ? [] : [['stari b uz novi D', 1, `x=(${-b}±${q})/${p(2 * a)}`]])); // uz faktor -1 D je isti, pa je i taj redak točan
  }
}
for (let i = 0; i < 40; i++) { // iracionalna rješenja, zaokružena
  const b = nz(-9, 9), a = ri(1, 3), c = nz(-6, 6), D = b * b - 4 * a * c, s = Math.sqrt(D);
  if (D < 2 || Number.isInteger(s)) continue;
  const task = eq(a, b, c), x1 = r2((-b + s) / (2 * a)), x2 = r2((-b - s) / (2 * a)), dl = `D=b^2-4ac=${b * b}${sg(4 * a * c)}=${D}`;
  if (x1 === x2 || +x1.replace(',', '.') === 0 || +x2.replace(',', '.') === 0) continue;
  const off = r2((-b + s) / (2 * a) + .1);
  dodaj('zaokruženo, dva retka', task, [dl, `x1≈${x1}`, `x2≈${x2}`], ['kriva decimala', 1, `x1≈${off}`], ['krivi predznak', 2, `x2≈${r2(7 + (b + s) / (2 * a))}`]);
  dodaj('zaokruženo, jedan redak', task, [dl, `√D≈${r2(s)}`, `x1≈${x1}, x2≈${x2}`], ['krivi korijen', 1, `√D≈${r2(s + .2)}`], ['kriva decimala', 2, `x1≈${off}, x2≈${x2}`]);
  dodaj('točno pa zaokruženo', task, [`x1=(${-b}+√${D})/${2 * a}≈${x1}`, `x2=(${-b}-√${D})/${2 * a}≈${x2}`], ['kriva decimala', 0, `x1=(${-b}+√${D})/${2 * a}≈${off}`]);
  dodaj('bez oznaka', task, [`x≈${x1}`, `x≈${x2}`], ['kriva decimala', 0, `x≈${off}`]);
}
for (let i = 0; i < 30; i++) { // nadopuna do kvadrata: (x + h)² = r²
  const h = nz(-7, 7), r = ri(1, 6), c = h * h - r * r, task = eq(1, 2 * h, c);
  dodaj('nadopuna do kvadrata', task, [`x^2${co(2 * h, 'x')}=${-c}`, `x^2${co(2 * h, 'x')}+${h * h}=${-c}+${h * h}`, `(x${pm(h)})^2=${r * r}`, `x${pm(h)}=±${r}`, `x=${r - h} ili x=${-r - h}`],
    ['predznak pri prebacivanju', 0, `x^2${co(2 * h, 'x')}=${c || 1}`], ['dodano samo lijevo', 1, `x^2${co(2 * h, 'x')}+${h * h}=${-c}`], ['predznak u kvadratu', 2, `(x${sg(h)})^2=${r * r}`], ['samo jedan korijen', 3, `x${pm(h)}=${r}`]);
}
for (let i = 0; i < 40; i++) { // supstitucija t = kx + q i t = x²
  const k = ri(1, 4), q = nz(-5, 5), u = nz(-6, 6), v = nz(-6, 6), b = -(u + v), c = u * v, D = b * b - 4 * c, s = Math.sqrt(D), t = co(k, 'x', 1) + pm(q);
  if (!b || !D) continue;
  const task = `(${t})^2${b < 0 ? '-' : '+'}${Math.abs(b)}*(${t})${pm(c)}=0`, dl = `D=b^2-4ac=${b * b}${sg(4 * c)}=${D}`, t1 = (-b + s) / 2, t2 = (-b - s) / 2;
  dodaj('supstitucija', task, [`t=${t}`, eq(1, b, c, 't'), dl, `t=(-b±√D)/(2a)=(${-b}±${s})/2`, `t=${t1} ili t=${t2}`, `x=${fr(t1 - q, k)} ili x=${fr(t2 - q, k)}`],
    ['predznak u jednadžbi za t', 1, eq(1, -b, c, 't')], ['predznak od 4ac', 2, `D=b^2-4ac=${b * b}${pm(4 * c)}=${b * b + 4 * c}`], ['krivi predznak', 4, `t=${-t1} ili t=${-t2}`], ['vraćanje supstitucije', 5, `x=${fr(t1 + q, k)} ili x=${fr(t2 + q, k)}`]);
  const m = ri(1, 4), n = m + ri(1, 3), B = -(m * m + n * n), C = m * m * n * n;
  dodaj('bikvadratna', `x^4${co(B, 'x^2')}+${C}=0`, ['t=x^2', eq(1, B, C, 't'), `D=b^2-4ac=${B * B}-${4 * C}=${B * B - 4 * C}`, `t=${n * n} ili t=${m * m}`, `x=±${n} ili x=±${m}`], ['bez negativnih', 4, `x=${n} ili x=${m}`], ['krivi t', 3, `t=${n * n + 1} ili t=${m * m}`]);
}
for (let i = 0; i < 25; i++) { // množenje decimalne jednadžbe s 10, zapisano i nezapisano
  const u = nz(-6, 6), v = nz(-6, 6), a = ri(2, 4), b = -a * (u + v), c = a * u * v, D = b * b - 4 * a * c, s = Math.sqrt(D);
  if (!b || !D) continue;
  const task = eq(a / 10, b / 10, c / 10), dl = `D=b^2-4ac=${b * b}${sg(4 * a * c)}=${D}`, end = [`x=(${-b}±${s})/${2 * a}`, `x=${Math.max(u, v)} ili x=${Math.min(u, v)}`];
  dodaj('množenje zapisano', task, [eq(a, b, c), dl, ...end], ['nije pomnožen zadnji član', 0, eq(a, b, c / 10)], ['predznak od 4ac', 1, `D=b^2-4ac=${b * b}${pm(4 * a * c)}=${b * b + 4 * a * c}`]);
  dodaj('množenje bez zapisa', task, [dl, ...end], ['krivi nazivnik', 1, `x=(${-b}±${s})/${a}`]);
}

test('cijeli postupci: nijedan ispravan redak nije pogrešan, nijedan pogrešan nije ispravan', () => {
  const krivo = [], propusteno = [], zbroj = { ispravnih: 0, redaka: 0, neprovjerenih: 0, pogrešaka: 0, nađenih: 0, 'pogreška neprovjerena': 0 }, po = {};
  for (const q of postupci) {
    const r = K.check({ kind: 'jednadzba', task: q.task, lines: q.lines }, { limit: 60000 }), s = r.task ? 'TASK' : r.lines.map((l) => l.state[0]).join(''), end = q.bad ?? q.lines.length, what = `${q.vrsta}${q.ime ? ', ' + q.ime : ''}: ${q.task} -> ${q.lines.join(' / ')}: ${s}`;
    // izgubljeno rješenje jedini je slučaj u kojem ranija oznaka x₁ smije ostati neprovjerena; "ne slijedi" ne smije nikad
    if (s === 'TASK' || s.slice(0, end).includes('b')) krivo.push(what);
    if (q.bad === null) { const n = [...s].filter((c) => c === 'u').length; zbroj.ispravnih++; zbroj.redaka += s.length; zbroj.neprovjerenih += n; const o = po[q.vrsta] ||= [0, 0]; o[0] += n; o[1] += s.length; } else { zbroj.pogrešaka++; if (s[q.bad] === 'o') propusteno.push(what); else zbroj[s[q.bad] === 'b' ? 'nađenih' : 'pogreška neprovjerena']++; }
  }
  console.log(JSON.stringify({ ...zbroj, 'ispravno proglašeno pogrešnim': krivo.length, 'pogrešno proglašeno ispravnim': propusteno.length }), JSON.stringify(po));
  assert.deepEqual(krivo.slice(0, 20), []); assert.deepEqual(propusteno.slice(0, 20), []);
  assert.ok(zbroj.ispravnih > 400 && zbroj.pogrešaka > 700, 'dovoljno postupaka');
  assert.ok(zbroj.neprovjerenih <= zbroj.redaka * .04, `previše neprovjerenih redaka: ${zbroj.neprovjerenih} od ${zbroj.redaka}`);
  assert.ok(zbroj.nađenih >= zbroj.pogrešaka * .85, `premalo nađenih pogrešaka: ${zbroj.nađenih} od ${zbroj.pogrešaka}`);
});
