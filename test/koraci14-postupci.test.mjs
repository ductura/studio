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
const pm = (a) => (a < 0 ? '-' : '+') + Math.abs(a), sg = (a) => (a < 0 ? '+' + -a : '-' + a), r2 = (v) => z((Math.round(v * 100) / 100).toFixed(2)), r3 = (v) => z(v.toFixed(3));

// Postupak: [zadatak, reci, pogreške], a pogreška je [naziv, indeks retka, pogrešan redak, broj redaka koji ostaju].
// Zadano petina postupaka, da test traje desetak sekundi; cijeli skup: KORACI14_POSTUPCI=1 node --test test/koraci14-postupci.test.mjs (veći broj daje i veći skup).
const UDIO = Number(process.env.KORACI14_POSTUPCI) || 1 / 5, puta = (n) => Math.ceil(n * UDIO);
const postupci = [], dodajU = (kind, vrsta, task, lines, ...errors) => { postupci.push({ kind, vrsta, task, lines, bad: null }); for (const [ime, at, line] of errors) if (line !== lines[at]) postupci.push({ kind, vrsta, task, lines: [...lines.slice(0, at), line], bad: at, ime }); }, dodaj = (...l) => dodajU('jednadzba', ...l);

for (let i = 0; i < puta(60); i++) {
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
for (let i = 0; i < puta(40); i++) { // iracionalna rješenja, zaokružena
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
for (let i = 0; i < puta(30); i++) { // nadopuna do kvadrata: (x + h)² = r²
  const h = nz(-7, 7), r = ri(1, 6), c = h * h - r * r, task = eq(1, 2 * h, c);
  dodaj('nadopuna do kvadrata', task, [`x^2${co(2 * h, 'x')}=${-c}`, `x^2${co(2 * h, 'x')}+${h * h}=${-c}+${h * h}`, `(x${pm(h)})^2=${r * r}`, `x${pm(h)}=±${r}`, `x=${r - h} ili x=${-r - h}`],
    ['predznak pri prebacivanju', 0, `x^2${co(2 * h, 'x')}=${c || 1}`], ['dodano samo lijevo', 1, `x^2${co(2 * h, 'x')}+${h * h}=${-c}`], ['predznak u kvadratu', 2, `(x${sg(h)})^2=${r * r}`], ['samo jedan korijen', 3, `x${pm(h)}=${r}`]);
}
for (let i = 0; i < puta(40); i++) { // supstitucija t = kx + q i t = x²
  const k = ri(1, 4), q = nz(-5, 5), u = nz(-6, 6), v = nz(-6, 6), b = -(u + v), c = u * v, D = b * b - 4 * c, s = Math.sqrt(D), t = co(k, 'x', 1) + pm(q);
  if (!b || !D) continue;
  const task = `(${t})^2${b < 0 ? '-' : '+'}${Math.abs(b)}*(${t})${pm(c)}=0`, dl = `D=b^2-4ac=${b * b}${sg(4 * c)}=${D}`, t1 = (-b + s) / 2, t2 = (-b - s) / 2;
  dodaj('supstitucija', task, [`t=${t}`, eq(1, b, c, 't'), dl, `t=(-b±√D)/(2a)=(${-b}±${s})/2`, `t=${t1} ili t=${t2}`, `x=${fr(t1 - q, k)} ili x=${fr(t2 - q, k)}`],
    ['predznak u jednadžbi za t', 1, eq(1, -b, c, 't')], ['predznak od 4ac', 2, `D=b^2-4ac=${b * b}${pm(4 * c)}=${b * b + 4 * c}`], ['krivi predznak', 4, `t=${-t1} ili t=${-t2}`], ['vraćanje supstitucije', 5, `x=${fr(t1 + q, k)} ili x=${fr(t2 + q, k)}`]);
  const m = ri(1, 4), n = m + ri(1, 3), B = -(m * m + n * n), C = m * m * n * n;
  dodaj('bikvadratna', `x^4${co(B, 'x^2')}+${C}=0`, ['t=x^2', eq(1, B, C, 't'), `D=b^2-4ac=${B * B}-${4 * C}=${B * B - 4 * C}`, `t=${n * n} ili t=${m * m}`, `x=±${n} ili x=±${m}`], ['bez negativnih', 4, `x=${n} ili x=${m}`], ['krivi t', 3, `t=${n * n + 1} ili t=${m * m}`]);
}
for (let i = 0; i < puta(25); i++) { // množenje decimalne jednadžbe s 10, zapisano i nezapisano
  const u = nz(-6, 6), v = nz(-6, 6), a = ri(2, 4), b = -a * (u + v), c = a * u * v, D = b * b - 4 * a * c, s = Math.sqrt(D);
  if (!b || !D) continue;
  const task = eq(a / 10, b / 10, c / 10), dl = `D=b^2-4ac=${b * b}${sg(4 * a * c)}=${D}`, end = [`x=(${-b}±${s})/${2 * a}`, `x=${Math.max(u, v)} ili x=${Math.min(u, v)}`];
  dodaj('množenje zapisano', task, [eq(a, b, c), dl, ...end], ['nije pomnožen zadnji član', 0, eq(a, b, c / 10)], ['predznak od 4ac', 1, `D=b^2-4ac=${b * b}${pm(4 * a * c)}=${b * b + 4 * a * c}`]);
  dodaj('množenje bez zapisa', task, [dl, ...end], ['krivi nazivnik', 1, `x=(${-b}±${s})/${a}`]);
}

// Decimalni zarez u retku s više znakova jednakosti, u svakoj vrsti zadatka. dec: cijeli broj stotinki, bez pogreške binarnog zapisa.
const dec = (v) => z(Math.round(v * 1e6) / 1e6), dp = (v) => (v < 0 ? `(${dec(v)})` : dec(v)), dm = (v) => (v < 0 ? '-' : '+') + dec(Math.abs(v)), half = () => (2 * ri(0, 7) + 1) / 2, tenth = () => ri(1, 9) * 10 / 100 + ri(0, 6);
for (let i = 0; i < puta(30); i++) {
  const k = ri(2, 9), x = half() * (rnd() < .5 ? -1 : 1), b = tenth(), y = half(), kf = ri(2, 9) / 10 + ri(0, 3), w = ri(1, 9) + .5;
  dodaj('decimalno dijeljenje', `${k}x=${dec(k * x)}`, [`x=${dec(k * x)}/${k}=${dec(x)}`], ['rezultat', 0, `x=${dec(k * x)}/${k}=${dec(x + .5)}`], ['zarez', 0, `x=${dec(k * x)}/${k}=${dec(x * 10)}`]);
  dodaj('decimalno prebacivanje', `x${dm(-b)}=${dec(x)}`, [`x=${dec(x)}${dm(b)}=${dec(x + b)}`], ['predznak', 0, `x=${dec(x)}${dm(-b)}=${dec(x - b)}`]);
  dodaj('decimalni koeficijent', `${dec(kf)}x=${dec(kf * x)}`, [`x=${dec(kf * x)}/${dec(kf)}=${dec(x)}`], ['obrnuto', 0, `x=${dec(kf)}/${dp(kf * x)}`]);
  dodaj('decimalno, dva koraka', `${dec(kf)}x${dm(b)}=${dec(kf * x + b)}`, [`${dec(kf)}x=${dec(kf * x + b)}${dm(-b)}=${dec(kf * x)}`, `x = ${dec(kf * x)}:${dec(kf)} = ${dec(x)}`], ['predznak', 0, `${dec(kf)}x=${dec(kf * x + b)}${dm(b)}=${dec(kf * x + 2 * b)}`]);
  dodaj('decimalni korijen', `x^2=${dec(w * w)}`, [`x=±√${dec(w * w)}=±${dec(w)}`], ['bez ±', 0, `x=√${dec(w * w)}=${dec(w)}`], ['korijen', 0, `x=±√${dec(w * w)}=±${dec(w + 1)}`]);
  dodaj('decimalna rješenja u retku', `x^2=${dec(w * w)}`, [`x1=${dec(w)}, x2=${dec(-w)}`, `x1=${dec(w)},x2=${dec(-w)}`, `x1=√${dec(w * w)}=${dec(w)}, x2=-√${dec(w * w)}=${dec(-w)}`], ['predznak', 0, `x1=${dec(w)}, x2=${dec(w + 1)}`]);
  dodaj('decimalna nejednadžba', `${k}x>=${dec(k * x)}`, [`x>=${dec(k * x)}/${k}=${dec(x)}`], ['smjer', 0, `x<=${dec(k * x)}/${k}=${dec(x)}`]);
  { const r = half(), t = half(), A = 1.5, B = -A * (r + t), C = A * r * t, D = B * B - 4 * A * C, q = Math.sqrt(D);
    if (B && D) dodaj('decimalna diskriminanta', `1,5x^2${dm(B)}x${dm(C)}=0`, [`D=${dp(B)}^2-4*1,5*${dp(C)}=${dec(B * B)}${dm(-4 * A * C)}=${dec(D)}`, `x1=(${dec(-B)}+${dec(q)})/3=${dec(Math.max(r, t))}, x2=(${dec(-B)}-${dec(q)})/(2*1,5)=${dec(Math.min(r, t))}`], ['predznak od 4ac', 0, `D=${dp(B)}^2+4*1,5*${dp(C)}=${dec(B * B)}${dm(4 * A * C)}=${dec(B * B + 4 * A * C)}`]); }
  dodajU('sustav', 'decimalni sustav', `x+y=${dec(x + y)}; x-y=${dec(x - y)}`, [`2x=${dec(x + y)}${dm(x - y)}=${dec(2 * x)}`, `x=${dec(2 * x)}/2=${dec(x)}`, `y=${dec(x + y)}${dm(-x)}=${dec(y)}`, `x=${dec(x)}, y=${dec(y)}`], ['predznak', 2, `y=${dec(x + y)}${dm(x)}=${dec(2 * x + y)}`], ['zamjena', 3, `x=${dec(y + 1)}, y=${dec(x)}`]);
  dodajU('izraz', 'decimalni izraz', `${dec(b)}*${k}+${dec(y)}`, [`${dec(b)}*${k}+${dec(y)}=${dec(b * k)}+${dec(y)}=${dec(b * k + y)}`], ['zbroj', 0, `${dec(b * k)}+${dec(y)}=${dec(b * k + y + 1)}`]);
  dodajU('izraz', 'decimalni izraz, dva puta isti broj', `${dec(b)}*(${k}+3)`, [`${dec(b)}*${k}+${dec(b)}*3`, dec(b * (k + 3))], ['drugi pribrojnik', 0, `${dec(b)}*${k}+${dec(b)}*3,1`]);
  dodajU('derivacija', 'decimalna derivacija', `${dec(kf)}x^2${dm(b)}x`, [`2*${dec(kf)}x${dm(b)}=${dec(2 * kf)}x${dm(b)}`], ['faktor', 0, `${dec(kf)}x${dm(b)}`]);
  dodajU('neodredeni', 'decimalni integral', `∫ ${dec(2 * kf)}x dx`, [`${dec(2 * kf)}*x^2/2+C=${dec(kf)}x^2+C`], ['faktor', 0, `${dec(2 * kf)}x^2+C`]);
  dodajU('odredeni', 'decimalni određeni', `∫_0^${k} ${dec(b)} dx`, [`${dec(b)}*${k}-${dec(b)}*0=${dec(b * k)}`], ['zbroj', 0, `${dec(b)}*${k}=${dec(b * k + .5)}`]);
  dodajU('limes', 'decimalni limes', `lim x→${k} ${dec(kf)}x${dm(b)}`, [`${dec(kf)}*${k}${dm(b)}=${dec(kf * k)}${dm(b)}=${dec(kf * k + b)}`], ['predznak', 0, `${dec(kf)}*${k}${dm(-b)}=${dec(kf * k - b)}`]);
}
for (let i = 0; i < puta(25); i++) { // zaokruženi kut uz period, i cijeli brojevi iza ≈ koji nisu zaokruženi
  const c = ri(1, 9) / 10, g = (ri(15, 60) / 100) * (rnd() < .5 ? -1 : 1), s1 = Math.asin(c), c1 = Math.acos(c), t1 = Math.atan(c), n = ri(2, 9), m = ri(1, 30);
  dodaj('sinus, zaokruženo', `sin(x)=${z(c)}`, [`x≈${r2(s1)}+2kπ ili x≈${r2(Math.PI - s1)}+2kπ`], ['prvi kut', 0, `x≈${r2(s1 + g)}+2kπ ili x≈${r2(Math.PI - s1)}+2kπ`], ['π + kut', 0, `x≈${r2(s1)}+2πk ili x≈${r2(Math.PI + s1)}+2πk`], ['period', 0, `x≈${r2(s1)}+kπ ili x≈${r2(Math.PI - s1)}+kπ`]);
  dodaj('kosinus, zaokruženo', `cos(x)=${z(c)}`, [`x≈±${r2(c1)}+2kπ`], ['kut', 0, `x≈±${r2(c1 + g)}+2kπ`], ['susjedni kut', 0, `x≈±${r2(c1 + .02)}+2kπ`]);
  { const d1 = Math.round(s1 * 180 / Math.PI), d2 = Math.round(c1 * 180 / Math.PI), e = ri(2, 9);
    dodaj('sinus u stupnjevima', `sin(x)=${z(c)}`, [`x≈${d1}°+k*360° ili x≈${180 - d1}°+k*360°`], ['prvi kut', 0, `x≈${d1 + e}°+k*360° ili x≈${180 - d1}°+k*360°`], ['period', 0, `x≈${d1}°+k*180° ili x≈${180 - d1}°+k*180°`]);
    dodaj('kosinus u stupnjevima', `cos(x)=${z(c)}`, [`x≈±${d2}°+k*360°`], ['kut', 0, `x≈±${d2 + e}°+k*360°`]); }
  dodaj('tangens, zaokruženo', `tan(x)=${z(c)}`, [`x≈${r2(t1)}+kπ`], ['kut', 0, `x≈${r2(t1 + g)}+kπ`]);
  dodaj('dvostruki kut, zaokruženo', `sin(2x)=${z(c)}`, [`2x≈${r3(s1)}+2kπ ili 2x≈${r3(Math.PI - s1)}+2kπ`, `x≈${r2(s1 / 2)}+kπ ili x≈${r2((Math.PI - s1) / 2)}+kπ`], ['kut', 0, `2x≈${r3(s1 + g)}+2kπ ili 2x≈${r3(Math.PI - s1)}+2kπ`], ['period', 1, `x≈${r2(s1 / 2)}+2kπ ili x≈${r2((Math.PI - s1) / 2)}+2kπ`]);
  if (m % n) dodaj('razlomak iza ≈', `${n}x=${m}`, [`x≈${m}/${n}≈${r2(m / n)}`], ['nazivnik', 0, `x≈${m}/${n + 1}`], ['brojnik', 0, `x≈${m + 1}/${n}`]);
  if (m % n && 2 * (m % n) !== n && m > n) dodaj('cijeli broj iza ≈', `${n}x=${m}`, [`x≈${Math.round(m / n)}`], ['za jedan', 0, `x≈${Math.round(m / n) + 1}`]);
}
// Kutovi u cijelim stupnjevima i cijeli brojevi zaokruženi usred računa. Zaokruženo se smije samo ne moći provjeriti, a pogreška veća od zaokruživanja mora biti nađena.
const grubo = [];
for (let i = 0; i < puta(40); i++) {
  let q = ri(11, 90); if (Number.isInteger(Math.sqrt(q))) q++; // broj koji završava nulom mogao bi biti zaokružen na desetice, pa u pogrešnom retku ne stoji
  const v = Math.sqrt(q), r = Math.round(v), no0 = (n) => (n % 10 ? n : n + 1), k = ri(2, 6), d = ri(4, 9) + ri(1, 9) / 10, dr = Math.round(d), h = 2 * ri(1, 4) + 1, e = 2 + ri(0, 2);
  grubo.push(['izraz', `√${q}·${k}`, `≈${r}·${k}=${r * k}`, `≈${no0(r + e)}·${k}`], ['izraz', `√${q}+${k}`, `≈${r}+${k}=${r + k}`, `≈${no0(r + e)}+${k}`], ['izraz', `√${q}/${k}`, `≈${r}/${k}`, `≈${no0(r + e)}/${k}`],
    ['izraz', `${k}π`, `≈${k}·3=${3 * k}`, `≈${k}·${3 + e}`], ['izraz', `${dec(d)}·${k}`, `≈${dr}·${k}=${dr * k}`, `≈${no0(dr + e)}·${k}`]);
  { const a = ri(3, 6) * 10 + ri(1, 4), b = ri(3, 9) * 10 - ri(1, 4), A = Math.round(a / 10) * 10, B = Math.round(b / 10) * 10, n = nz(3, 9), t = 10 * n * ri(11, 90) + ri(1, 3) * n; // zaokruženo na desetice
    grubo.push(['izraz', `${a}·${b}`, `≈${A}·${B}=${A * B}`, `≈${A + 30}·${B}`], ['izraz', `${a}+${b}`, `≈${A}+${B}=${A + B}`, `≈${A + 30}+${B}`], ['jednadzba', `${n}x=${t}`, `x≈${Math.round(t / n / 10) * 10}`, `x≈${Math.round(t / n / 10) * 10 + 11}`]); }
  const D = h * h - 4, w = Math.round(Math.sqrt(D)); // x² − hx + 1 = 0
  if (h > 3) grubo.push(['jednadzba', `x^2-${h}x+1=0`, `x=(${h}±√${D})/2≈(${h}±${w})/2`, `x=(${h}±√${D})/2≈(${h}±${no0(w + e)})/2`]);
}
for (const [vrsta, task, line] of [['bez zagrade', '2ax=b', 'x=b/2a'], ['bez zagrade', 'ax^2+bx+c=0', 'x=(-b±√(b^2-4ac))/2a'], ['bez zagrade', 'mx^2-4x+1=0', 'x=(4±√(16-4m))/2m']]) dodaj(vrsta, task, [line]);

test('cijeli postupci: nijedan ispravan redak nije pogrešan, nijedan pogrešan nije ispravan', () => {
  const krivo = [], propusteno = [], zbroj = { ispravnih: 0, redaka: 0, neprovjerenih: 0, pogrešaka: 0, nađenih: 0, 'pogreška neprovjerena': 0 }, po = {};
  for (const q of postupci) {
    const r = K.check({ kind: q.kind, task: q.task, lines: q.lines }, { limit: 60000 }), s = r.task ? 'TASK' : r.lines.map((l) => l.state[0]).join(''), end = q.bad ?? q.lines.length, what = `${q.vrsta}${q.ime ? ', ' + q.ime : ''}: ${q.task} -> ${q.lines.join(' / ')}: ${s}`;
    // izgubljeno rješenje jedini je slučaj u kojem ranija oznaka x₁ smije ostati neprovjerena; "ne slijedi" ne smije nikad
    if (s === 'TASK' || s.slice(0, end).includes('b')) krivo.push(what);
    if (q.bad === null) { const n = [...s].filter((c) => c === 'u').length; zbroj.ispravnih++; zbroj.redaka += s.length; zbroj.neprovjerenih += n; const o = po[q.vrsta] ||= [0, 0]; o[0] += n; o[1] += s.length; } else { zbroj.pogrešaka++; if (s[q.bad] === 'o') propusteno.push(what); else zbroj[s[q.bad] === 'b' ? 'nađenih' : 'pogreška neprovjerena']++; }
  }
  console.log(JSON.stringify({ ...zbroj, 'ispravno proglašeno pogrešnim': krivo.length, 'pogrešno proglašeno ispravnim': propusteno.length }), JSON.stringify(po));
  assert.deepEqual(krivo.slice(0, 20), []); assert.deepEqual(propusteno.slice(0, 20), []);
  assert.ok(zbroj.ispravnih > 1100 * UDIO && zbroj.pogrešaka > 2200 * UDIO, 'dovoljno postupaka');
  assert.equal(Object.keys(po).length, 40, 'svaka vrsta postupka zastupljena je i u manjem skupu');
  assert.ok(zbroj.neprovjerenih <= zbroj.redaka * .04, `previše neprovjerenih redaka: ${zbroj.neprovjerenih} od ${zbroj.redaka}`);
  assert.ok(zbroj.nađenih >= zbroj.pogrešaka * .85, `premalo nađenih pogrešaka: ${zbroj.nađenih} od ${zbroj.pogrešaka}`);
});
test('cijeli brojevi zaokruženi usred računa: nikad pogrešno, a veća pogreška uvijek nađena', () => {
  const krivo = [], propusteno = [], state = (kind, task, line) => K.check({ kind, task, lines: [line] }, { limit: 60000 }).lines[0].state;
  for (const [kind, task, good, wrong] of grubo) { if (state(kind, task, good) === 'bad') krivo.push(task + ' ' + good); if (state(kind, task, wrong) !== 'bad') propusteno.push(task + ' ' + wrong); }
  assert.ok(grubo.length > 200 * UDIO); assert.deepEqual(krivo, []); assert.deepEqual(propusteno, []);
});
test('zaokružena decimala uz nepoznanicu koja još nije sama nije izgubljeno rješenje', () => {
  const states = (task, ...lines) => K.check({ kind: 'jednadzba', task, lines }, { limit: 60000 }).lines.map((l) => l.state);
  for (const q of [['3x^2=20', 'x^2≈6,67', 'x≈±2,58'], ['3x^2=20', 'x^2≈6,667', 'x≈±2,58'], ['7(x+1)=20', 'x+1≈2,86', 'x≈1,86'], ['3x+1=√50', '3x≈6,07', 'x≈2,02']]) assert.equal(states(...q).join(), 'ok,ok', q.join(' / '));
  for (const q of [['3x^2=20', 'x^2≈6,87'], ['7(x+1)=20', 'x+1≈2,96'], ['3x+1=√50', '3x≈6,27'], ['3x^2=20', 'x^2≈6,67', 'x≈2,58']]) assert.equal(states(...q).at(-1), 'bad', q.join(' / '));
});
test('0 i prepisan broj iza ≈ nisu zaokruženi dok nepoznanica nije sama', () => {
  const state = (task, line) => K.check({ kind: 'jednadzba', task, lines: [line] }, { limit: 60000 }).lines[0].state;
  for (const [task, good, ...wrong] of [['11x²+17x-34=0', 'x²+1,55x-3,09≈0', 'x²+1,55x-2,99≈0', 'x²+1,65x-3,09≈0'], ['7x²-17x+7=0', 'x²-2,43x+1≈0', '7x²-17,3x+7≈0'], ['3x=20', 'x-6,67≈0', 'x-6,27≈0', 'x-7,1≈0'],
    ['πx=10', '3,14x≈10', '3,3x≈10'], ['2πr=20', '6,28r≈20', '6,38r≈20'], ['√2·2^x=5', '1,41·2^x≈5', '1,31·2^x≈5'], ['6x=5x+7', 'x≈7', 'x≈9']]) {
    assert.equal(state(task, good), 'ok', task + ' ' + good); for (const line of wrong) assert.equal(state(task, line), 'bad', task + ' ' + line);
  }
  assert.notEqual(state('7x²-17x+7=0', 'x²-2,33x+1≈0'), 'ok'); // slobodni član 1 mogao je biti zaokružen
});
