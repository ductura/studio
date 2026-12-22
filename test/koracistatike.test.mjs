// "Gdje sam pogriješio?" za Statiku nosača (koracistatike.js): presuda za svaki redak studentova postupka.
// koracistatike.json: konstrukcije riješene zasebno, točnim razlomcima (test/pomocno/koracistatike.py), bez koda studija.
// koracistatike-udzbenik.json: formule iz udžbenika (J. M. Gere, B. J. Goodno, Mechanics of Materials, tablice greda; R. C. Hibbeler,
// Structural Analysis, upete grede), svaka potvrđena integriranjem u SymPyju (test/pomocno/koracistatike-udzbenik.py).
// Konstrukcije su izmišljene. Presude u ručnim postupcima: o točno, a dosljedno, ali iz ranijeg pogrešnog retka, b nije točno, u ne može se provjeriti, e prazan redak.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadModules } from './pomocno/moduli.mjs';

const { exports } = loadModules();
const K = exports.koracistatike, N = exports.nosaci;
const read = (f) => JSON.parse(readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8'));
const states = (r) => r.error || r.lines.map((l) => l.state === 'ok' && l.after ? 'a' : l.state[0]).join('');
const n=(x,y,s=0,m={})=>({x,y,s,...m}),b=(a,c,m={})=>({a,b:c,E:210,A:28.48,I:1943,...m}),F=(i,d,v,g=-90)=>({k:'F',at:'m',i,d,v,g}),Fn=(i,v,g=-90)=>({k:'F',at:'n',i,v,g}),q=(i,d1,d2,q1,q2=q1,dir=0)=>({k:'q',i,d1,d2,q1,q2,dir}),Mo=(i,d,v)=>({k:'M',at:'m',i,d,v});
const beam={nodes:[n(0,0,2),n(6,0,3)],members:[b(0,1)],loads:[F(0,2,12)]};
const uni={nodes:[n(0,0,2),n(6,0,3)],members:[b(0,1)],loads:[q(0,0,6,10)]};
const cant={nodes:[n(0,0,1),n(3,0)],members:[b(0,1)],loads:[F(0,3,5)]};
const over={nodes:[n(0,0,2),n(4,0,3),n(6,0)],members:[b(0,1),b(1,2)],loads:[F(1,2,10)]};
// Triangle load 0..9 on 6 m: R=27 at 4 m, B_y=18, A_y=9, M(x)=9x-0.25x^3
const tri={nodes:[n(0,0,2),n(6,0,3)],members:[b(0,1)],loads:[q(0,0,6,0,9)]};
// Cantilever with q=4 on 3 m and end force 2 up-right 0: A_y=12+2=14, M_A = 18+6 = 24
const can={nodes:[n(0,0,1),n(3,0)],members:[b(0,1)],loads:[q(0,0,3,4),Fn(1,2)]};
// Truss: A(0,0) pin, B(4,0) roller, C(2,2); F=10 down at C: A_y=B_y=5, S_AC=-5√2=-7.071, S_AB=5
const tr={nodes:[n(0,0,2,{h:true}),n(4,0,3,{h:true}),n(2,2,0,{h:true})],members:[b(0,1),b(0,2),b(1,2)],loads:[Fn(2,10)]};
// Inclined force 10 at 30° below horizontal to the right at 2 of 5 m: fx=8.660, fy=-5; B_y=2, A_y=3, A_x=-8.660
const inc={nodes:[n(0,0,2),n(5,0,3)],members:[b(0,1)],loads:[F(0,2,10,-30)]};
// Moment 12 ccw at 1 m of 4 m: A_y=3, B_y=-3
const mom={nodes:[n(0,0,2),n(4,0,3)],members:[b(0,1)],loads:[Mo(0,1,12)]};
// Column h=3 fixed at A, wind q=2 horizontal right: A_x=-6, M_A=9
const col={nodes:[n(0,0,1),n(0,3)],members:[b(0,1)],loads:[q(0,0,3,2,2,3)]};
// Gerber: A fixed(0), hinge B(2), roller C(6), F=8 at 4 (middle of BC): C_y=4, A_y=4, M_A=8
const ger={nodes:[n(0,0,1),n(2,0,0,{h:true}),n(6,0,3)],members:[b(0,1),b(1,2)],loads:[F(1,2,8)]};
// Propped cantilever q=8, L=4: B_y=3qL/8=12, A_y=20, M_A=qL²/8=16
const prop={nodes:[n(0,0,1),n(4,0,3)],members:[b(0,1)],loads:[q(0,0,4,8)]};

test('zasebno riješene konstrukcije: nijedna točna tvrdnja nije proglašena pogrešnom ni pogrešna točnom', () => {
  const rows = read('koracistatike.json'), wrong = []; let open = 0;
  assert.ok(rows.length > 1000);
  for (const [s, before, line, truth, tag] of rows) {
    const l = K.check({ s, lines: [...before, line] }).lines.at(-1), what = tag + ': ' + line + ' -> ' + l.state;
    if (truth === 1 ? l.state === 'bad' : truth === 2 ? l.state !== 'ok' || !l.after : l.state === 'ok') wrong.push(what);
    else if (l.state === 'unknown') open++;
  }
  assert.deepEqual(wrong, []);
  assert.ok(open < rows.length * .02, 'neprovjerenih: ' + open);
});

test('udžbenik: 32 slučaja, točne vrijednosti prolaze, a pogrešne ne', () => {
  const rows = read('koracistatike-udzbenik.json'), out = [];
  assert.equal(rows.length, 32);
  for (const [title, s, right, wrong] of rows) {
    assert.ok(N.solve(s).ok, title);
    if (states(K.check({ s, lines: right })) !== 'o'.repeat(right.length)) out.push(title);
    for (const q of wrong) if (states(K.check({ s, lines: [q] })) !== 'b') out.push(title + ': ' + q);
  }
  assert.deepEqual(out, []);
});

const C=[
[tri,['ΣM_A = 0: -½*9*6*4 + B_y*6 = 0'],'u'],[tri,['ΣM_A = 0: -0,5*9*6*4 + B_y*6 = 0','B_y=18','A_y=27-18=9','M(x)=9x-0,25x^3','V(x)=9-0,75x^2','M(3)=20,25','M_max=20,78'],'ooooooo'],[tri,['ΣM_A = 0: -0,5*9*6*3 + B_y*6 = 0','B_y=13,5','A_y=13,5'],'baa'],[tri,['ΣM_A = 0: -27*2 + B_y*6 = 0'],'b'],[tri,['M(x)=9x-0,75x^3'],'b'],[tri,['ΣF_y = 0: A_y + B_y = 27','A_y + B_y = 54'],'ob'],
[can,['ΣF_y=0: A_y-4*3-2=0','A_y=14 kN','ΣM_A=0: M_A-4*3*1,5-2*3=0','M_A=24 kNm','M(x)=-24+14x-2x^2','V(x)=14-4x','M(0)=-24','M(3)=0'],'oooooooo'],[can,['ΣM_A=0: M_A-4*3*3-2*3=0','M_A=42'],'ba'],[can,['ΣM_A=0: M_A+4*3*1,5-2*3=0'],'b'],[can,['A_y=10'],'b'],[can,['ΣM_A=0: M_A-4*3*1,5=0'],'b'],[can,['M_A=-24'],'b'],[can,['M_A ↻','M_A=-24'],'oo'],
[tr,['A_y=5','B_y=5','S_AB=5','S_AC=-7,07 (tlak)','S_BC=-7,07'],'ooooo'],[tr,['S_AC=-5√2'],'o'],[tr,['S_AC=-5'],'b'],[tr,['S_AB=10'],'b'],[tr,['S_AC=7,07'],'u'],[tr,['ΣM_A: B_y*4-10*2=0','ΣM_C: 2B_y-2A_y=0'],'oo'],[tr,['ΣM_A: B_y*4-10*4=0'],'b'],
[inc,['ΣF_x=0: A_x+10cos(30°)=0','A_x=-8,66','ΣM_A=0: B_y*5-10 sin(30°)*2=0','B_y=2','ΣF_y=0: A_y+B_y-5=0','A_y=3','N(1)=8,66','N(x)=0 za 2<x<5'],'oooooooo'],[inc,['ΣF_x=0: A_x+10 sin(30°)=0'],'b'],[inc,['ΣM_A=0: B_y*5-10*2=0','B_y=4'],'ba'],[inc,['A_x=8,66'],'b'],[inc,['A_x lijevo','A_x=8,66','ΣF_x=0: -A_x+8,66=0'],'ooo'],[inc,['N(3)=8,66'],'b'],
[mom,['ΣM_A=0: 12+B_y*4=0','B_y=-3','A_y=3','M(x)=3x za 0<=x<=1','M(x)=3x-12','M(1)=3','M(1)=-9','V(2)=3'],'oooooooo'],[mom,['ΣM_A=0: 12*1+B_y*4=0'],'o'],[mom,['ΣM_A=0: -12+B_y*4=0','B_y=3'],'ba'],[mom,['ΣF_y=0: A_y+B_y-12=0'],'b'],[mom,['M(x)=3x+12'],'b'],
[col,['ΣF_x=0: A_x+2*3=0','A_x=-6','ΣM_A=0: M_A-2*3*1,5=0','M_A=9'],'oooo'],[col,['ΣH=0: A_x+6=0','ΣV=0: A_y=0'],'oo'],[col,['ΣM_A=0: M_A-2*3*3=0'],'b'],[col,['A_x=6'],'b'],
[ger,['ΣM_B (desno)=0: C_y*4-8*2=0','C_y=4','ΣF_y=0: A_y+4-8=0','A_y=4','ΣM_A=0: M_A-8*4+4*6=0','M_A=8','M_BC(2)=8','M(2)=0'],'oooooooo'],[ger,['ΣM_B=0: C_y*4-8*4=0','C_y=8','A_y=0'],'baa'],[ger,['ΣM_B=0: M_A-2A_y=0'],'o'],[ger,['ΣM_B=0: M_A+2A_y=0'],'b'],
[prop,['B_y=12','A_y=20','M_A=16','ΣF_y=0: A_y+B_y-32=0'],'oooo'],[prop,['ΣM_A=0: M_A+4B_y-64=0','B_y=16'],'ob'],[prop,['B_y=3*8*4/8'],'o'],
[tri,['Ay=9 kN','By=18 kN','R_B=18'],'ooo'],[tri,['A_y≈9','A_y≈8'],'ob'],[tri,['ΣM_A=0 → 6B_y=108','B_y=108/6=18'],'oo'],[tri,['B_y=108/6=16'],'b'],[tri,['ΣM_A=0: 6B_y-108=0 ⇒ B_y=18'],'u'],[tri,['ΣM_B=0: -6A_y+27*2=0','A_y=54/6'],'oo'],[tri,['ΣM_B=0: -6A_y+27*4=0'],'b'],
];
const T=(name,s,lines,e)=>C.push([s,lines,e.split(' ').map(q=>q==='oa'?'a':q[0]).join('')]);
T('ok',beam,['ΣF_x = 0: A_x = 0','ΣM_A = 0: -12*2 + B_y*6 = 0','B_y = 4 kN','ΣF_y = 0: A_y - 12 + 4 = 0','A_y = 8 kN','ΣM_B = 0: 12*4 - 6A_y = 0','V(1) = 8','M(2) = 16 kNm','M(x) = 8x za 0 ≤ x ≤ 2','M(x) = 8x - 12(x-2)','V(x)=-4','M_max = 16'],'o o o o o o o o o o o o');
T('sign',beam,['ΣM_A = 0: 12*2 + B_y*6 = 0','B_y = -4','ΣF_y = 0: A_y - 4 - 12 = 0','A_y = 16','M(2) = 32'],'b oa oa oa oa');
T('arm',beam,['ΣM_A: -12*2 + B_y*4 = 0','B_y = 6','A_y = 12 - 6 = 6'],'b oa oa');
T('arm2',beam,['ΣM_A: -12*2 + B_y*4 = 0','B_y = 6','ΣF_y: A_y+6-12=0','A_y = 12 - 6 = 6'],'b oa oa oa');
T('solve',beam,['ΣM_A: -12*2 + 6 B_y = 0','B_y = 5','A_y = 7'],'o b oa');
T('noeq',beam,['B_y = 4','A_y = 9'],'o b');T('dir',beam,['B_y prema dolje','ΣM_A: -12*2 - 6B_y = 0','B_y = -4'],'o o o');
T('clock',beam,['ΣM_A: 12*2 - B_y*6 = 0','12*2 = 6B_y','4 = B_y'],'o o o');T('sym',uni,['ΣF_y: A_y - B_y = 0'],'u');
T('uni',uni,['ΣM_A: -10*6*3 + By*6 = 0','By = 30','ΣF_y: Ay + By - 60 = 0','Ay = 30','M(x) = 30x - 5x^2','V(x) = 30 - 10x','M_max = 45','M(3) = 45'],'o o o o o o o o');
T('unibad',uni,['ΣM_A: -10*6*6 + By*6 = 0','By = 60'],'b oa');T('unibad2',uni,['ΣM_A: -10*3 + By*6 = 0'],'b');T('fieldbad',uni,['M(x) = 30x - 10x^2'],'b');T('signV',uni,['V(x) = 10x-30'],'u');
T('cant',cant,['ΣM_A: M_A - 5*3 = 0','M_A = 15','ΣF_y: A_y = 5','A_y=5','M(x) = -15+5x','M(x)=-5x'],'o o o o o u');
T('over',over,['ΣM_A: 4B_y - 10*6 = 0','B_y=15','A_y = 10-15 = -5','M(4) = -20','M_BC(0)=-20','M_BC(x) = -20+10x','V(5)=10','M_max=20'],'o o o o o o o o');
T('round',{...beam,nodes:[n(0,0,2),n(7,0,3)]},['ΣM_A: -24 + 7B_y=0','B_y = 3,43','A_y = 12-3,43=8,57','M(2)=17,14','B_y=3,4','B_y=3,44'],'o o o o o b');
T('odd',beam,['hello','ΣM_Z: 3=0','B_y','ΣM_A','A_y^2=64','','C_y=3','ΣM_A = 0','B_y ='+'('.repeat(80),'σ=4'],'u u u u u e u u u u');

test('ručno pisani postupci: presuda za svaki redak', () => {
  const out = [];
  for (const [s, lines, e] of C) { const g = states(K.check({ s, lines })); if (g !== e) out.push(lines.join(' / ') + ': ' + g + ' umjesto ' + e); }
  assert.deepEqual(out, []);
});

test('jedna pogreška javlja se jednom, a neispravan unos ne ruši provjeru', () => {
  const r = K.check({ s: beam, lines: ['ΣM_A = 0: 12*2 + B_y*6 = 0', 'B_y = -4', 'ΣF_y = 0: A_y - 4 - 12 = 0', 'A_y = 16'] });
  assert.equal(r.first, 0); assert.deepEqual(Array.from(r.lines, (l) => !!l.after), [false, true, true, true]);
  for (const q of ['(', '='.repeat(300), 'A_y'.repeat(200), '9^9^9^9 = A_y', 'M(x) = ' + '1,234*'.repeat(60) + 'x', '<img onerror=1>']) assert.notEqual(K.check({ s: beam, lines: [q] }).lines[0].state, 'ok');
  assert.equal(K.check({ s: beam, lines: Array(60).fill('B_y = 4') }).lines.length, K.LINES);
});

const profile = (name, L, left, right, loads) => { const p = exports.nosacipostupak.PRESETS.find((q) => q.n === name); return { nodes: [n(0, 0, left), n(L, 0, right)], members: [b(0, 1, { n: p.n, E: p.E, A: p.A, I: p.I })], loads }; };
const ipe300 = () => profile('IPE 300', 6, 2, 3, [q(0, 0, 6, 10)]);

test('moment otpora: vrijednosti iz tablica profila (EN 10365) i pravokutnika bh²/6', () => {
  const table = { 'IPE 100': 34.2, 'IPE 160': 108.7, 'IPE 200': 194.3, 'IPE 240': 324.3, 'IPE 300': 557.1, 'IPE 400': 1156, 'HEA 160': 220.1, 'HEA 200': 388.6, 'HEA 300': 1260, 'HEB 200': 569.6, 'HEB 300': 1678, 'Drvo C24, 12/20 cm': 800, 'Beton C30/37, 30/50 cm': 12500 };
  for (const [name, W] of Object.entries(table)) {
    const say = (v) => 'W = ' + String(v).replace('.', ',') + ' cm³';
    assert.equal(states(K.check({ s: profile(name, 6, 2, 3, []), lines: [say(W), say(W / 2), say(W * 10)] })), 'obb', name);
  }
});

test('naprezanje i progib: jedinice, predznak, vlastite ranije vrijednosti i ono što se ne provjerava', () => {
  // M = 10·6²/8 = 45 kNm, W = 557,1 cm³, σ = 80,8 MPa; w = 5qL⁴/384EI = 9,62 mm (ručni račun)
  const go = (lines, s = ipe300()) => K.check({ s, lines }), last = (...l) => go(l).lines.at(-1);
  assert.equal(states(go(['σ_max = 45 kNm/557 cm³ = 80,8 MPa', 'σ = 4500/557 = 8,08 kN/cm²', 'σ_gore = -80,8 MPa', 'σ(3) = 80,8 N/mm²', 'w_max = 5·10·6000⁴/(384·210000·8356·10⁴) = 9,62 mm', 'w_max = 0,962 cm', 'w(3) = -9,6 mm'])), 'ooooooo');
  assert.equal(states(go(['σ_gore = 80,8 MPa', 'σ = 80,8', 'w_max = 9,62'])), 'uuu', 'predznak po drugom dogovoru i izostavljena jedinica nisu pogreška');
  assert.equal(last('σ_max = 808 MPa').kind, 'units'); assert.equal(last('σ_max = 45 kNm/557 cm³ = 8,08 MPa').kind, 'units');
  assert.equal(last('w_max = 19,2 mm').kind, 'deflection');
  const chain = go(['A_y = 30', 'M_max = 10·6²/4 = 90 kNm', 'W = 557 cm³', 'σ_max = 90 kNm/557 cm³ = 161,6 MPa']);
  assert.equal(states(chain), 'oboa'); assert.match(chain.lines[3].text, /M_max iz 2\. retka/);
  assert.equal(states(go(['σ_max = 80 MPa'], { ...ipe300(), members: [b(0, 1)] })), 'u', 'nepoznata visina presjeka');
  const frame = { nodes: [n(0, 0, 1), n(0, 3), n(4, 3, 2)], members: [b(0, 1), b(1, 2)], loads: [q(1, 0, 4, 5)] };
  assert.equal(states(go(['w_max = 1 mm'], frame)), 'u'); assert.equal(states(go(['σ_max = 1 MPa'], frame)), 'u', 'uzdužna sila');
});

test('redak koji ovisi o ranijoj pogrešnoj reakciji imenuje reakciju i njezin redak', () => {
  const r = K.check({ s: uni, lines: ['ΣM_A = 0: -10*6*6 + 6B_y = 0', 'B_y = 60', 'A_y = 60 - 60 = 0', 'V(x) = 0 - 10x', 'M(3) = 45', 'M(3) = 50'] });
  assert.equal(states(r), 'baaaou'); assert.equal(r.first, 0);
  assert.match(r.lines[2].text, /B_y iz 2\. retka/); assert.match(r.lines[3].text, /A_y iz 3\. retka/); assert.match(r.lines[5].text, /ovisi o .*Ispravi najprije 1\. redak/); assert.ok(r.lines[5].waits);
});

test('radnik za statiku daje iste presude kao stranica', () => {
  const sent = [], bare = vm.createContext({ postMessage: (v) => sent.push(structuredClone(v)) });
  vm.runInContext(exports.radnik14.source(exports.nosacikoraci.CORES, 'KoraciStatike').replace('onmessage=', 'globalThis.onmessage='), bare);
  for (const [s, lines] of C) { bare.onmessage({ data: [{ s, lines }] }); assert.deepEqual(sent.at(-1), structuredClone(K.check({ s, lines })), lines[0]); }
  assert.equal(sent.length, C.length);
});

test('Moj postupak u studiju: primjeri imaju točno jednu pogrešku, stari radovi vrijede, a skrivena shema ne odaje reakcije', () => {
  const pro = exports.pro10.Pro10, UI = exports.nosaciui, plain = (v) => JSON.parse(JSON.stringify(v));
  for (const [name, model, lines] of exports.nosacikoraci.EXAMPLES) {
    const s = { ...UI.build(model(), 0), steps: [...lines], blind: true }, r = K.check({ s, lines });
    assert.equal(pro.valid('beams', plain(s)), true, name); assert.equal(r.lines.filter((l) => l.state === 'bad').length, 1, name + ' ' + states(r)); assert.ok(!states(r).includes('u'), name + ' ' + states(r));
    assert.ok(!/A y|Ay|B y|By|MA|kN/.test(pro.get('beams').describe(s)), 'opis bez reakcija');
    const text = []; const c = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'fillText' ? (t) => text.push(String(t)) : () => {}, set: () => true });
    exports.nosaciplatno.paint(c, s); assert.ok(text.some((t) => t.includes('skrivene'))); const hidden = text.length;
    text.length = 0; exports.nosaciplatno.paint(c, { ...s, blind: false }); assert.ok(text.length > hidden, 'reakcije su inače nacrtane');
  }
  const [l] = exports.nosacikoraci.EXAMPLES, said = exports.nosacikoraci.loads(l[1]());
  assert.deepEqual(Array.from(said), ['q = 10 kN/m po cijeloj duljini', 'F = 12 kN dolje na 2 m od A']);
  for (const [name, make] of UI.EXAMPLES) for (const t of exports.nosacikoraci.loads(UI.build(make()))) assert.ok(!/undefined|NaN/.test(t), name + ': ' + t);
  const old = plain(UI.initial()); assert.ok(!('steps' in old) && !('blind' in old)); assert.equal(pro.valid('beams', old), true);
  for (const more of [{ steps: [] }, { steps: Array(41).fill('') }, { steps: ['x'.repeat(401)] }, { steps: [3] }, { steps: 'x' }, { blind: 1 }]) assert.equal(pro.valid('beams', { ...old, ...more }), false);
});
