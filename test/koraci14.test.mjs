// "Gdje sam pogriješio?" (koraci14.js i rjesenja14.js): presuda za svaki redak studentova postupka.
// koraci14.json: ispravni i pogrešni koraci iz SymPyja i mpmatha (test/pomocno/koraci14.py), istinitost ne dolazi iz studija.
// koraci14-rucno.json: postupci pisani rukom, s očekivanom presudom po retku: o slijedi, b ne slijedi, u ne može se provjeriti.
import { test } from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const K = exports.koraci14, R = exports.rjesenja14, I = exports.izraz14;
const read = (f) => JSON.parse(readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8'));
const check = (kind, task, lines, given = '') => K.check({ kind, task, lines: [].concat(lines), given }, { limit: 60000 }); // bez pravog roka, da spor stroj ne mijenja presudu
const states = (r) => (r.task ? 'TASK: ' + r.task.text : r.lines.map((l) => l.state[0]).join(''));

test('SymPy: nijedan ispravan korak nije proglašen pogrešnim ni pogrešan ispravnim', () => {
  const rows = read('koraci14.json'), wrong = [], open = [];
  assert.ok(rows.length > 1000);
  for (const [kind, task, line, truth, tag] of rows) {
    const s = states(check(kind, task, line));
    if (s === (truth ? 'b' : 'o')) wrong.push([kind, task, line, tag].join(' | '));
    else if (s !== (truth ? 'o' : 'b')) open.push([kind, task, line, tag].join(' | '));
  }
  assert.deepEqual(wrong, []);
  assert.ok(open.length <= rows.length * .01, `previše neprovjerenih: ${open.length}\n${open.slice(0, 10).join('\n')}`);
});

test('drugi generator: sudac je SymPy, a razredi su mjesta koja prvi nije pokrio', () => {
  const wrong = [], open = {}, all = {};
  for (const [name, kind, task, lines, first, given] of read('koraci14-drugi.json')) {
    const s = states(check(kind, task, lines, given)), end = first < 0 ? lines.length : first;
    if (s.startsWith('TASK') || s.slice(0, end).includes('b') || s[first] === 'o') wrong.push([name, kind, task, lines.join(' / '), given, s, first].join(' | '));
    all[name] = (all[name] || 0) + 1; if (s.slice(0, end).includes('u')) open[name] = (open[name] || 0) + 1;
  }
  assert.deepEqual(wrong, []);
  assert.ok(Object.keys(all).length === 12 && Object.values(all).every((n) => n >= 40));
  for (const [k, n] of Object.entries(open)) assert.ok(n <= all[k] * .05, `${k}: ${n} neprovjerenih ispravnih`);
});

test('neovisna provjera: nijedan njezin primjer nema krivu presudu', () => {
  const wrong = [];
  for (const [kind, task, lines, truth, given] of read('koraci14-qa.json')) {
    const s = states(check(kind, task, lines, given)).at(-1);
    if (s === (truth ? 'b' : 'o')) wrong.push([kind, task, lines.join(' / '), given, s].join(' | '));
  }
  assert.deepEqual(wrong, []);
});

test('znak : u školskom zapisu mijenja samo provjeru postupka, a graf ga i dalje čita kao /', () => {
  const v = (s, o) => I.compile(I.parse(s, o))({ x: 3 });
  assert.equal(v('6:2/3'), 1); assert.equal(v('6:2/3', { colon: true }), 9);
  assert.equal(v('3/4 : 1/2'), 3 / 8); assert.equal(v('3/4 : 1/2', { colon: true }), 1.5);
  assert.equal(v('12:x', { colon: true }), 4);
  assert.throws(() => I.parse('x/2 : x/4', { colon: true }), /dva načina/);
  assert.doesNotThrow(() => I.parse('x/2 : x/4'));
});

test('ručno pisani postupci: presuda za svaki redak', () => {
  const bad = [];
  for (const [kind, task, lines, expected, given] of read('koraci14-rucno.json')) {
    const s = states(check(kind, task, lines, given));
    if (s !== expected) bad.push(`${kind}: ${task} -> ${lines.join(' / ')}: ${s} umjesto ${expected}`);
  }
  assert.deepEqual(bad, []);
});

test('jedna pogreška javlja se jednom, a kasniji reci ocjenjuju se prema svom prethodnom', () => {
  const r = check('izraz', '3(x-2)-(4-x)', ['3x-6-4-x', '2x-10', '2(x-5)', '2x-11']);
  assert.equal(states(r), 'boob');
  assert.equal(r.first, 0);
  assert.ok(r.lines[1].after && r.lines[2].after && r.lines[3].later);
  const back = check('jednadzba', '5x-3=2x+9', ['5x+2x=9+3', '3x=12', 'x=4']);
  assert.ok(back.lines[1].back && !back.lines[2].after, 'povratak na ispravan postupak');
  assert.equal(check('sustav', 'x+y=3; x-y=1', ['2x=2', 'x=1', 'y=2']).first, 0);
});

test('crta | u matrici: jedna po retku, na istom mjestu i s brojevima s obje strane', () => {
  const said = (line) => { const l = check('matrica', '1 2 | 5; 3 4 | 6', line).lines[0]; assert.equal(l.state, 'unknown', line); assert.ok(l.unread, line); return l.text; };
  assert.match(said('1 | 2 | 5; 0 | -2 | -9'), /samo jedna crta/);
  assert.match(said('1 2 || 5; 0 -2 || -9'), /samo jedna crta/);
  assert.match(said('1 2 | 5; 0 | -2 | -9'), /samo jedna crta/, 'i kad je višak tek u drugom retku');
  assert.match(said('1 2 5; 0 -2 | -9'), /na istom mjestu/, 'crta samo u drugom retku');
  assert.match(said('1 | 2 5; 0 -2 | -9'), /na istom mjestu/);
  assert.match(said('| 1 2 5; | 0 -2 -9'), /s obje njezine strane/);
  assert.match(said('1 2 5 |; 0 -2 -9 |'), /s obje njezine strane/);
  assert.match(check('matrica', '1 | 2 | 5; 3 | 4 | 6', '1 2 5').task.text, /samo jedna crta/, 'isto vrijedi za zadatak');
  assert.equal(states(check('matrica', '1 2 | 5; 3 4 | 6', ['1 2|5; 0 -2|-9', '[1 0 | -4; 0 1 | 9/2]'])), 'oo');
});

test('slova kvadratne formule: vrijednost daje student ili jednadžba, a slovo bez vrijednosti nikad nije pogreška', () => {
  const D = check('jednadzba', 'x^2-5x+6=0', ['D=b^2-4ac=25+24']).lines[0];
  assert.equal(D.state, 'bad');
  assert.match(D.counter, /je 1, a desno 49/);
  assert.match(check('jednadzba', 'x^2-5x+6=0', ['D=b^2-4ac=25-24=1']).lines[0].text, /^Diskriminanta .* točno/);
  // D = 49 odgovara jednadžbi pomnoženoj sa 7, pa bez međukoraka nije dokazano pogrešno; D = 48 ne odgovara nijednoj
  assert.match(check('jednadzba', 'x^2-5x+6=0', ['D=b^2-4ac', 'D=49']).lines[1].text, /pomnožena ili podijeljena/);
  assert.equal(states(check('jednadzba', 'x^2-5x+6=0', ['D=b^2-4ac=48'])), 'b');
  for (const line of ['x=-p/2±√(p^2/4-q)=5/2±1/2', 'a+b=5=2+3', 'S=b/a=5', 'm=n=3', 'D=m^2-4n=1=2-1']) assert.equal(states(check('jednadzba', 'x^2-5x+6=0', [line])), 'u', line);
  const t = Date.now(); // definicije koje se međusobno umnažaju ne smiju narasti
  check('jednadzba', 'x^2-5x+6=0', ['a=b*b+b', 'b=c*c+c', 'c=d*d+d', 'd=f*f+f', 'f=g*g+g', 'g=h*h+h', 'h=2', 'D=a+b', 'x=a']);
  assert.ok(Date.now() - t < 5000);
});

test('izgubljena i dodana rješenja, domena i slučajevi', () => {
  const lost = check('jednadzba', 'x^2=2x', 'x=2').lines[0];
  assert.equal(lost.kind, 'lost');
  assert.match(lost.counter, /^x = 0 /);
  assert.ok(lost.spoils, 'protuprimjer otkriva rješenje, pa ga sučelje skriva');
  const sq = check('jednadzba', '√(x+3)=x+1', ['x+3=(x+1)^2', 'x=1 ili x=-2']);
  assert.match(sq.lines[0].warn[0], /x = −2/);
  assert.equal(sq.lines[1].state, 'bad', 'mogućnost dobivena kvadriranjem nije konačno rješenje');
  assert.match(sq.lines[1].counter, /x = −2/);
  assert.equal(states(check('jednadzba', '√(x+3)=x+1', ['x+3=(x+1)^2', 'x=1 ili x=-2', 'x=1'])), 'ooo', 'provjera koja slijedi zadržava upozorenje');
  assert.match(check('izraz', '(x^2-4)/(x-2)', 'x+2').lines[0].warn[0], /x ≠ 2/);
  assert.match(check('neodredeni', '∫ 1/x dx', 'ln x+C').lines[0].warn[0], /Područje definicije/);
  assert.match(check('neodredeni', '∫ 2x dx', 'x^2').lines[0].warn[0], /\+ C/);
  assert.match(check('jednadzba', '(x-1)(x+2)=0', ['x=1', 'x=-2']).lines[0].text, /slučaj.*retku 2/);
});

test('zaokružena trigonometrijska rješenja: poruka kaže koja obitelj nedostaje', () => {
  const l = check('jednadzba', 'sin x=0,3', 'x=0,3+2kπ').lines[0];
  assert.equal(l.kind, 'lost'); assert.match(l.text, /nedostaje rješenje/); assert.match(l.counter, /^x = 2,83/);
});

test('limes: prihvaća se i zapis x→0: f(x), sa strelicom -> i bez riječi lim', () => {
  for (const t of ['x→0: sin(3x)/x', 'x->0: sin(3x)/x', 'x -> 0 : sin(3x)/x', 'lim x->0: sin(3x)/x', 'lim_(x->0): sin(3x)/x', 'x→0, sin(3x)/x', 'x→0 sin(3x)/x', 'lim x->0 sin(3x)/x']) {
    assert.equal(states(check('limes', t, [t, '3'])), 'oo', t);
    assert.equal(states(check('limes', t, '1')), 'b', t);
  }
  assert.equal(states(check('limes', 'x->0,5: 2x', '1')), 'o');
  assert.equal(states(check('limes', 'x->0+: x ln x', '0')), 'o');
  assert.equal(states(check('limes', 'n->∞: (1+1/n)^n', 'e')), 'o');
});

test('kad treba uvjet, redak to javlja oznakom za sučelje', () => {
  assert.ok(check('izraz', '√(x^2)', 'x').lines[0].given);
  assert.ok(check('jednadzba', 'E=m v^2/2', 'v=√(2E/m)').lines[0].given);
});

test('nedovršen odgovor se razlikuje od pogrešnog', () => {
  assert.match(check('jednadzba', '2x+4=10', '2x=6').final, /još nije napisano do kraja/);
  assert.match(check('matrica', '1 2 | 3; 4 5 | 6', '4 5 | 6; 1 2 | 3').final, /stepenastom/);
  assert.match(check('neodredeni', '∫ x cos x dx', 'x sin x-∫ sin x dx').final, /još ima integrala/);
  assert.match(check('limes', 'lim x→2 (x^2-4)/(x-2)', 'x+2').final, /još nije izračunat/);
  assert.equal(check('jednadzba', '2x+4=10', ['2x=6', 'x=3']).final, 'Svi koraci slijede.');
});

test('vrsta pogreške navodi se samo kad točno jedno krivo pravilo daje studentov redak', () => {
  const kinds = [['izraz', '(x+3)^2', 'x^2+9', 'square'], ['izraz', '2(x+3)', '2x+3', 'distribute'], ['izraz', 'x-(2-3x)', 'x-2-3x', 'bracket'], ['izraz', '√(x^2+9)', 'x+3', 'rootsum'], ['izraz', '(x+6)/6', 'x+1', 'cancel'],
    ['izraz', '(x^2)^3', 'x^5', 'powers'], ['izraz', 'x/2+x/3', '2x/5', 'fractions'], ['izraz', '3x-5+x^3', '3x+5+x^3', 'sign'], ['jednadzba', '5x-3=2x+9', '5x+2x=9+3', 'move'], ['jednadzba', '-2x<4', 'x<-2', 'flip'],
    ['derivacija', 'sin(3x)', 'cos(3x)', 'chain'], ['derivacija', 'x^2 sin x', '2x cos x', 'product'], ['derivacija', 'x^2/(x+1)', '(2x(x+1)+x^2)/(x+1)^2', 'quotient'], ['derivacija', 'cos x', 'sin x', 'trig'],
    ['neodredeni', '∫ sin(3x) dx', '-cos(3x)+C', 'inner'], ['neodredeni', '∫ x^3 dx', '3x^2+C', 'swap'], ['odredeni', '∫_0^π sin x dx', '-2', 'bounds'], ['izraz', 'x^2+3x', 'x^3+17', 'other']];
  for (const [k, t, l, kind] of kinds) assert.equal(check(k, t, l).lines[0].kind, kind, `${t} -> ${l}`);
});

test('poruka ne otkriva rezultat broja, limesa ni rješenje kad postoji drugi protuprimjer', () => {
  assert.doesNotMatch(check('odredeni', '∫_1^3 (x^2-1) dx', '14/3').lines[0].counter, /20\/3|6,66/);
  assert.doesNotMatch(check('limes', 'lim x→0 sin(3x)/x', '1').lines[0].counter, /3/);
  assert.doesNotMatch(check('jednadzba', '5x-3=2x+9', '7x=12').lines[0].counter, /x = 4/);
});

test('presuda navodi na čemu počiva', () => {
  const proof = (...a) => check(...a).lines[0].basis;
  assert.equal(proof('izraz', '(x+1)^2', 'x^2+2x+1'), 'exact');
  assert.equal(proof('izraz', 'sin^2 x+cos^2 x', '1'), 'symbolic');
  assert.equal(proof('izraz', 'sin(2x)', '2 sin x cos x'), 'numeric');
  assert.equal(proof('izraz', '2/3', '0,67'), 'round');
  for (const s of ['sin x=1/2', 'e^x=x+5']) assert.match(check('jednadzba', s, s.replace('=', '-(').replace('5', '5+0') + (s.includes('x+5') ? ')=0' : ')=0')).lines[0].proof, /Provjereno/);
});

test('točna rješenja: Sturmov niz nalazi i blize korijene, i zapisuje razlomke', () => {
  const st = (s) => ({ or: s.split('|').map((q) => { const [l, r] = q.split('='); return [{ l: I.parse(l), r: I.parse(r), op: '=' }]; }) });
  // (1000x − 1)(1000x − 2)(x − 1) i isti polinom bez jednog od bliskih korijena
  const r = R.compare(st('(1000x-1)(1000x-2)(x-1)=0'), st('(1000x-1)(x-1)=0'));
  assert.ok(r.exact);
  assert.deepEqual([...r.lost].map((c) => c.t), ['1/500']);
  assert.ok(R.compare(st('x^4-10x^2+1=0'), st('x^8-20x^6+102x^4-20x^2+1=0')).same, 'kvadrat polinoma ima iste korijene');
  assert.ok(!R.compare(st('x^3-3x+1=0'), st('x^3-3x+1,0000001=0')).same);
});

test('granice unosa: duljina, broj redaka i vrijeme', () => {
  assert.equal(states(check('izraz', 'x', 'x+'.repeat(300) + 'x')), 'u');
  assert.equal(check('izraz', 'x', Array(90).fill('x')).lines.length, K.LINES);
  const slow = '(x^2+1)(x^3-x-1)(x^4-3x+1)(x^5-7)(x^6+x-1)(x^7-x^2+3)=0';
  for (const [k, l] of [['izraz', '9^9^9^9'], ['izraz', '((((x+1)^9)^9)^9)^9'], ['jednadzba', slow], ['derivacija', 'x^x^x^x^x'], ['matrica', '1 '.repeat(190)], ['jednadzba', 'tg(100x)=x']]) {
    const t = Date.now(), r = K.check({ kind: k, task: k === 'matrica' ? '1 2; 3 4' : k === 'jednadzba' ? 'x=1' : 'x', lines: Array(20).fill(l) });
    assert.ok(Date.now() - t < 9000, `${l}: ${Date.now() - t} ms`);
    // Prvi redak ne smije biti potvrđen; ponovljeni isti redak na bržem stroju stigne se provjeriti i slijedi iz onoga iznad.
    assert.ok(r.lines.every((q, i) => q.state !== 'ok' || q.after || l === 'tg(100x)=x' && i > 0 && q.ref === i - 1), l);
  }
  let clock = 0;
  assert.ok(K.check({ kind: 'izraz', task: 'x+1', lines: ['1+x', 'x+1'] }, { now: () => (clock += 900), limit: 2000 }).lines.some((l) => l.late), 'istek vremena je „ne može se provjeriti”');
});

test('kad drugi, grubi pogled ostane bez vremena, dokazana pogreška ostaje', () => {
  const states = new Set();
  for (const [task, line] of [['3^x+ln(x+2)=9', '3^x≈9-2'], ['sin(3x)+cos(2x)=0,3', 'sin(3x)≈0,5+cos(2x)']]) for (let step = 1; step < 300; step = Math.ceil(step * 1.35)) {
    let clock = 0; const l = K.check({ kind: 'jednadzba', task, lines: [line] }, { now: () => (clock += step), limit: 4000 }).lines[0];
    if (!l) continue; // već je zadatak predug za ovaj sat
    assert.ok(l.state === 'bad' || l.late, `${line}, korak ${step}: ${l.text}`); states.add(l.state);
  }
  assert.ok(states.has('bad') && states.has('unknown'), 'viđeni su i dovoljan i premalen rok');
});
test('tekst govori o koraku, ne o studentu, i ne ocjenjuje', () => {
  const src = readFileSync(new URL('../src/js/koraci14.js', import.meta.url), 'utf8').replace(/\/\/.*/g, '').replace('[−–—]', '');
  assert.doesNotMatch(src, /pogriješio si|tvoja greška|tvoja pogreška|ocjena|bodova|netočno si|—/i);
});

test('radnik: tekst koji dobiva radnik daje iste presude kao stranica, a rezultat se može poslati porukom', () => {
  const { ctx } = loadModules(), cores = vm.runInContext("[['Izraz14',Izraz14Core],['Analiza14',Analiza14Core],['Matrice14',Matrice14Core],['Rjesenja14',Rjesenja14Core],['Koraci14',Koraci14Core]]", ctx);
  // prazno okruženje: jezgre ne smiju ovisiti o stranici
  const sent = [], bare = vm.createContext({ postMessage: (v) => sent.push(structuredClone(v)) });
  vm.runInContext(exports.radnik14.source(cores, 'Koraci14').replace('onmessage=', 'globalThis.onmessage='), bare);
  const list = read('koraci14-rucno.json').filter((_, i) => i % 4 === 0);
  for (const [kind, task, lines, , given] of list) {
    const args = [{ kind, task, lines, given: given || '' }, { limit: 60000 }];
    bare.onmessage({ data: args });
    assert.deepEqual(sent.at(-1), structuredClone(K.check(...args)), task);
  }
  assert.equal(sent.length, list.length);
});
