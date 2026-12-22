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
import { cases, measure, total } from './pomocno/koracistatike-fuzz.mjs';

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

// every reaction declared in the studio's own convention, so that a turned sign stays an error
const declared = (s) => Object.fromEntries(Array.from(K.check({ s, lines: [] }).names, (name) => [name, 1]));

test('zasebno riješene konstrukcije: nijedna točna tvrdnja nije proglašena pogrešnom ni pogrešna točnom', () => {
  const rows = read('koracistatike.json'), wrong = []; let open = 0, close = 0;
  assert.ok(rows.length > 1000);
  for (const [s, before, line, truth, tag] of rows) {
    const l = K.check({ s, lines: [...before, line], dirs: declared(s) }).lines.at(-1), what = tag + ': ' + line + ' -> ' + l.state;
    if (truth !== 0) { const free = K.check({ s, lines: [...before, line] }).lines.at(-1); if (free.state === 'bad') wrong.push('bez smjera ' + tag + ': ' + line + ' -> bad'); }
    if (truth === 1 ? l.state === 'bad' : truth === 2 ? l.state !== 'ok' || !l.after : l.state === 'ok') wrong.push(what);
    else if (l.state === 'unknown') /točnoj vrijednosti je mala/.test(l.text) ? close++ : open++;
  }
  assert.deepEqual(wrong, []);
  assert.ok(open < rows.length * .02, 'neprovjerenih: ' + open);
  assert.ok(close <= 95, 'unutar 4 %: ' + close); // wrong lines the 4 % limit leaves open
});

test('udžbenik: 32 slučaja, točne vrijednosti prolaze, a pogrešne ne', () => {
  const rows = read('koracistatike-udzbenik.json'), out = [];
  assert.equal(rows.length, 32);
  for (const [title, s, right, wrong] of rows) {
    assert.ok(N.solve(s).ok, title);
    if (states(K.check({ s, lines: right })) !== 'o'.repeat(right.length)) out.push(title);
    for (const q of wrong) {
      if (states(K.check({ s, lines: [q], dirs: declared(s) })) !== 'b') out.push(title + ': ' + q);
      if (!'bu'.includes(states(K.check({ s, lines: [q] })))) out.push('bez smjera ' + title + ': ' + q);
    }
  }
  assert.deepEqual(out, []);
});

const C=[
[tri,['ΣM_A = 0: -½*9*6*4 + B_y*6 = 0'],'u'],[tri,['ΣM_A = 0: -0,5*9*6*4 + B_y*6 = 0','B_y=18','A_y=27-18=9','M(x)=9x-0,25x^3','V(x)=9-0,75x^2','M(3)=20,25','M_max=20,78'],'ooooooo'],[tri,['ΣM_A = 0: -0,5*9*6*3 + B_y*6 = 0','B_y=13,5','A_y=13,5'],'baa'],[tri,['ΣM_A = 0: -27*2 + B_y*6 = 0'],'b'],[tri,['M(x)=9x-0,75x^3'],'b'],[tri,['ΣF_y = 0: A_y + B_y = 27','A_y + B_y = 54'],'ob'],
[can,['ΣF_y=0: A_y-4*3-2=0','A_y=14 kN','ΣM_A=0: M_A-4*3*1,5-2*3=0','M_A=24 kNm','M(x)=-24+14x-2x^2','V(x)=14-4x','M(0)=-24','M(3)=0'],'oooooooo'],[can,['ΣM_A=0: M_A-4*3*3-2*3=0','M_A=42'],'ba'],[can,['ΣM_A=0: M_A+4*3*1,5-2*3=0'],'b'],[can,['A_y=10'],'b'],[can,['ΣM_A=0: M_A-4*3*1,5=0'],'b'],[can,['M_A ↺','M_A=-24'],'ob'],[can,['M_A=-24'],'u'],[can,['M_A ↻','M_A=-24'],'oo'],
[tr,['A_y=5','B_y=5','S_AB=5','S_AC=-7,07 (tlak)','S_BC=-7,07'],'ooooo'],[tr,['S_AC=-5√2'],'o'],[tr,['S_AC=-5'],'b'],[tr,['S_AB=10'],'b'],[tr,['S_AC=7,07'],'u'],[tr,['ΣM_A: B_y*4-10*2=0','ΣM_C: 2B_y-2A_y=0'],'oo'],[tr,['ΣM_A: B_y*4-10*4=0'],'b'],
[inc,['ΣF_x=0: A_x+10cos(30°)=0','A_x=-8,66','ΣM_A=0: B_y*5-10 sin(30°)*2=0','B_y=2','ΣF_y=0: A_y+B_y-5=0','A_y=3','N(1)=8,66','N(x)=0 za 2<x<5'],'oooooooo'],[inc,['ΣF_x=0: A_x+10 sin(30°)=0'],'b'],[inc,['ΣM_A=0: B_y*5-10*2=0','B_y=4'],'ba'],[inc,['A_x desno','A_x=8,66'],'ob'],[inc,['A_x=8,66'],'u'],[inc,['A_x lijevo','A_x=8,66','ΣF_x=0: -A_x+8,66=0'],'ooo'],[inc,['N(3)=8,66'],'b'],
[mom,['ΣM_A=0: 12+B_y*4=0','B_y=-3','A_y=3','M(x)=3x za 0<=x<=1','M(x)=3x-12','M(1)=3','M(1)=-9','V(2)=3'],'oooooooo'],[mom,['ΣM_A=0: 12*1+B_y*4=0'],'o'],[mom,['B_y prema gore','ΣM_A=0: -12+B_y*4=0','B_y=3'],'oba'],[mom,['ΣM_A=0: -12+B_y*4=0','B_y=3'],'uu'],[mom,['ΣF_y=0: A_y+B_y-12=0'],'b'],[mom,['M(x)=3x+12'],'b'],
[col,['ΣF_x=0: A_x+2*3=0','A_x=-6','ΣM_A=0: M_A-2*3*1,5=0','M_A=9'],'oooo'],[col,['ΣH=0: A_x+6=0','ΣV=0: A_y=0'],'oo'],[col,['ΣM_A=0: M_A-2*3*3=0'],'b'],[col,['A_x desno','A_x=6'],'ob'],[col,['A_x=6'],'u'],
[ger,['ΣM_B (desno)=0: C_y*4-8*2=0','C_y=4','ΣF_y=0: A_y+4-8=0','A_y=4','ΣM_A=0: M_A-8*4+4*6=0','M_A=8','M_BC(2)=8','M(2)=0'],'oooooooo'],[ger,['ΣM_B=0: C_y*4-8*4=0','C_y=8','A_y=0'],'baa'],[ger,['ΣM_B=0: M_A-2A_y=0'],'o'],[ger,['A_y prema gore','M_A ↺','ΣM_B=0: M_A+2A_y=0'],'oob'],[ger,['ΣM_B=0: M_A+2A_y=0'],'u'],
[prop,['B_y=12','A_y=20','M_A=16','ΣF_y=0: A_y+B_y-32=0'],'oooo'],[prop,['ΣM_A=0: M_A+4B_y-64=0','B_y=16'],'ob'],[prop,['B_y=3*8*4/8'],'o'],
[tri,['Ay=9 kN','By=18 kN','R_B=18'],'ooo'],[tri,['A_y≈9','A_y≈8'],'ob'],[tri,['ΣM_A=0 → 6B_y=108','B_y=108/6=18'],'oo'],[tri,['B_y=108/6=16'],'b'],[tri,['ΣM_A=0: 6B_y-108=0 ⇒ B_y=18'],'u'],[tri,['ΣM_B=0: -6A_y+27*2=0','A_y=54/6'],'oo'],[tri,['ΣM_B=0: -6A_y+27*4=0'],'b'],
];
const T=(name,s,lines,e)=>C.push([s,lines,e.split(' ').map(q=>q==='oa'?'a':q[0]).join('')]);
T('ok',beam,['ΣF_x = 0: A_x = 0','ΣM_A = 0: -12*2 + B_y*6 = 0','B_y = 4 kN','ΣF_y = 0: A_y - 12 + 4 = 0','A_y = 8 kN','ΣM_B = 0: 12*4 - 6A_y = 0','V(1) = 8','M(2) = 16 kNm','M(x) = 8x za 0 ≤ x ≤ 2','M(x) = 8x - 12(x-2)','V(x)=-4','M_max = 16'],'o o o o o o o o o o o o');
T('sign',beam,['B_y prema gore','ΣM_A = 0: 12*2 + B_y*6 = 0','B_y = -4','ΣF_y = 0: A_y - 4 - 12 = 0','A_y = 16','M(2) = 32'],'o b oa oa oa oa');
T('sign without a declared direction',beam,['ΣM_A = 0: 12*2 + B_y*6 = 0','B_y = -4','ΣF_y = 0: A_y - 4 - 12 = 0','A_y = 16','M(2) = 32'],'u u u u u');
T('arm',beam,['ΣM_A: -12*2 + B_y*4 = 0','B_y = 6','A_y = 12 - 6 = 6'],'b oa oa');
T('arm2',beam,['ΣM_A: -12*2 + B_y*4 = 0','B_y = 6','ΣF_y: A_y+6-12=0','A_y = 12 - 6 = 6'],'b oa oa oa');
T('solve',beam,['ΣM_A: -12*2 + 6 B_y = 0','B_y = 5','A_y = 7'],'o b oa');
T('noeq',beam,['B_y = 4','A_y = 9'],'o b');T('dir',beam,['B_y prema dolje','ΣM_A: -12*2 - 6B_y = 0','B_y = -4'],'o o o');
T('clock',beam,['ΣM_A: 12*2 - B_y*6 = 0','12*2 = 6B_y','4 = B_y'],'o o o');T('sym',uni,['ΣF_y: A_y - B_y = 0'],'u');
T('uni',uni,['ΣM_A: -10*6*3 + By*6 = 0','By = 30','ΣF_y: Ay + By - 60 = 0','Ay = 30','M(x) = 30x - 5x^2','V(x) = 30 - 10x','M_max = 45','M(3) = 45'],'o o o o o o o o');
T('unibad',uni,['ΣM_A: -10*6*6 + By*6 = 0','By = 60'],'b oa');T('unibad2',uni,['ΣM_A: -10*3 + By*6 = 0'],'b');T('fieldbad',uni,['M(x) = 30x - 10x^2'],'b');T('signV',uni,['V(x) = 10x-30'],'u');
T('cant',cant,['ΣM_A: M_A - 5*3 = 0','M_A = 15','ΣF_y: A_y = 5','A_y=5','M(x) = -15+5x','M(x)=-5x'],'o o o o o u');
T('over',over,['ΣM_A: 4B_y - 10*6 = 0','B_y=15','A_y = 10-15 = -5','M(4) = -20','M_BC(0)=-20','M_BC(x) = -20+10x','V(5)=10','M_max=20'],'o o o o o o o o');
T('round',{...beam,nodes:[n(0,0,2),n(7,0,3)]},['ΣM_A: -24 + 7B_y=0','B_y = 3,43','A_y = 12-3,43=8,57','M(2)=17,14','B_y=3,4','B_y=3,44','B_y=3,5','B_y=3,6'],'o o o o o u u b');
T('odd',beam,['hello','ΣM_Z: 3=0','B_y','ΣM_A','A_y^2=64','','C_y=3','ΣM_A = 0','B_y ='+'('.repeat(80),'σ=4'],'u u u u u e u u u u');

test('ručno pisani postupci: presuda za svaki redak', () => {
  const out = [];
  for (const [s, lines, e] of C) { const g = states(K.check({ s, lines })); if (g !== e) out.push(lines.join(' / ') + ': ' + g + ' umjesto ' + e); }
  assert.deepEqual(out, []);
});

// Each block: the structure, the lines, the verdict of every line
const block = (rows) => () => { const out = []; for (const [s, lines, e] of rows) { const g = states(K.check({ s, lines })); if (g !== e) out.push(lines.join(' / ') + ': ' + g + ' umjesto ' + e); } assert.deepEqual(out, []); };

test('smjer koji nije napisan: redak koji objašnjava samo suprotan predznak reakcije ne proglašava se pogrešnim', block([
  [beam, ['ΣM_A: -12*2 - 6B_y = 0', 'B_y=-4', 'ΣF_y: A_y - (-4) - 12 = 0', 'A_y = 8'], 'uuoo'],
  [cant, ['ΣM_A: -M_A - 5*3 = 0', 'M_A=-15'], 'uu'],
  [cant, ['M_A ↻', 'ΣM_A: -M_A - 5*3 = 0', 'M_A=-15'], 'ooo'],
  [beam, ['B_y prema gore', 'B_y=-4'], 'ob'],
  [beam, ['ΣM_A: -12*2 + 6B_y = 0', 'B_y=-4'], 'ob'], // an earlier correct equation fixes the direction
  [beam, ['B_y = 4', 'B_y = -4'], 'ob'],
  [beam, ['ΣM_A: -12*2 - 6B_y = 0', 'B_y=-5'], 'ub'],
  [beam, ['B_y = -4', 'M(2) = 50'], 'uu'],
]));

// A 7 m beam with 12 kN at 2 m: A_y = 60/7 = 8,571, B_y = 24/7 = 3,429, M(2) = 120/7 = 17,14
const seven = { ...beam, nodes: [n(0, 0, 2), n(7, 0, 3)] };
// 20 m with 100 kN at 8 m: B_y = 40; 14 m with 200 kN at 4 m: B_y = 400/7 = 57,14, A_y = 142,86
const long = { nodes: [n(0, 0, 2), n(14, 0, 3)], members: [b(0, 1)], loads: [F(0, 4, 200)] };

test('zaokruživanje: točan korak sa zaokruženim brojem nije pogreška', block([
  [long, ['B_y = 57', 'A_y = 200 - 57 = 143', 'M(4) = 143*4 = 572'], 'ooo'],
  [long, ['B_y = 57 kN', 'A_y = 143'], 'oo'],
  [long, ['M_max = 571'], 'o'], [long, ['B_y = 58'], 'u'], [long, ['B_y = 56'], 'u'], [long, ['B_y = 59'], 'u'], [long, ['B_y = 55'], 'u'], [long, ['B_y = 60'], 'b'], [long, ['B_y = 54'], 'b'], // within 4 % is not judged
  [seven, ['B_y = 3'], 'u'], [seven, ['A_y = 9'], 'u'], [seven, ['B_y = 4'], 'b'],
  [seven, ['M(2) = 17'], 'o'], [seven, ['M(2) = 8,6*2 = 17,2'], 'o'], [seven, ['A_y = 8,6', 'M(2) = 8,6*2 = 17,2'], 'oo'],
  [seven, ['A_y = 8,6', 'M(2) = 17,2'], 'oo'], [seven, ['M(2) = 17,2'], 'o'], [seven, ['M_max = 17,2'], 'o'], [seven, ['M(x) = 8,6x za 0 ≤ x ≤ 2'], 'o'],
  [seven, ['ΣM_B: 12*5 - 8,6*7 = 0'], 'o'], [seven, ['ΣF_y: 8,6 + 3,4 - 12 = 0'], 'o'],
  [seven, ['B_y = 12 - 8,6 = 3,4'], 'o'],
  [seven, ['M(2) = 17,4'], 'u'], [seven, ['M(2) = 8,7*2 = 17,4'], 'u'], [seven, ['B_y = 3,44'], 'u'],
  [seven, ['M(2) = 17,6'], 'u'], [seven, ['M(2) = 8,8*2 = 17,6'], 'u'], [seven, ['B_y = 3,5'], 'u'],
  [seven, ['M(2) = 18'], 'b'], [seven, ['M(2) = 9*2 = 18'], 'b'], [seven, ['B_y = 3,6'], 'b'],
]));

test('uobičajeni zapisi: jedinica s točkom, strelica, ΣM bez znaka zbroja i dulji lanac', block([
  [beam, ['M(2) = 16 kN·m', 'M_max = 16 kN·m', 'ΣM_A = 0: -12 kN*2 m + B_y*6 m = 0'], 'ooo'],
  [beam, ['B_y = 4 ↑', 'B_y = 4 kN ↑', 'A_y = -8 ↓', 'A_y = 12 - 4 = 8 ↑'], 'oooo'],
  [beam, ['B_y = 4 ↓'], 'b'], [beam, ['B_y = 5 ↑'], 'b'], [beam, ['B_y = -4 ↑'], 'u'], [beam, ['B_y = 4 →'], 'u'],
  [beam, ['B_y prema dolje', 'B_y = 4 ↑', 'ΣM_A: -12*2 - 6B_y = 0', 'B_y = -4'], 'oooo'],
  [cant, ['M_A = 15 ↺', 'M_A = 15 kNm ↺'], 'oo'], [cant, ['M_A = 15 ↻'], 'b'],
  [beam, ['M_A: -12*2 + 6B_y = 0', 'M_B: 12*4 - 6A_y = 0'], 'oo'], [beam, ['M_A: -12*2 + 4B_y = 0'], 'b'],
  [cant, ['M_A: M_A - 5*3 = 0'], 'o'], [cant, ['M_A: 5*3 = 15'], 'u'],
  [beam, ['A_y = 12 - B_y = 12 - 4 = 8'], 'o'], [beam, ['A_y = 12 - B_y = 12 - 4 = 9'], 'b'],
  [beam, ['ΣM_A = 0 = -12*2 + 6B_y', 'ΣF_y = 0 = A_y + 4 - 12'], 'oo'], [beam, ['ΣM_A = 0 = -12*2 + 4B_y'], 'b'],
  [beam, ['ΣF_y=0: 8-12+4', 'ΣF_y=0: 8 - 12 + 4 = 0'], 'oo'], [beam, ['ΣF_y=0: 9-12+4'], 'b'], [beam, ['ΣF_y: 8-12+4'], 'u'],
]));

const fixedBeam = { nodes: [n(0, 0, 1), n(4, 0, 1)], members: [b(0, 1)], loads: [q(0, 0, 4, 12)] };
test('jednadžbe kompatibilnosti, oznake smjera i mjesto x = 2 nisu pogreške', block([
  [prop, ['B_y*4^3/3 = 8*4^4/8', 'B_y*64/3 - 256 = 0', 'B_y*21,33 = 256'], 'ooo'],
  [prop, ['B_y*4^3/3 + 8*4^4/8 = 0'], 'u'], // the other direction assumed
  [fixedBeam, ['8M_A + 4M_B = -12*4^3/4'], 'u'], // Clapeyron, with the internal moments at the ends
  [prop, ['↺+ ΣM_A: M_A + 4B_y - 64 = 0', 'ΣF_y ↑+: A_y + B_y - 32 = 0', '→+ ΣF_x = 0: A_x = 0', 'ΣM_A (↺+) = 0: M_A + 48 - 64 = 0', 'M(x=2) = 8'], 'ooooo'],
]));

test('uz neprovjerljiv predznak nijedan redak ne tvrdi da su raniji netočni', () => {
  const r = K.check({ s: beam, lines: ['ΣM_A: -12*2 - 6B_y = 0', 'B_y = -4', 'A_y = 8'] });
  assert.equal(states(r), 'uuo'); assert.equal(r.first, null); assert.deepEqual(Array.from(r.lines[2].warn), []);
});

test('jedna pogreška javlja se jednom, a neispravan unos ne ruši provjeru', () => {
  const r = K.check({ s: beam, lines: ['B_y prema gore', 'ΣM_A = 0: 12*2 + B_y*6 = 0', 'B_y = -4', 'ΣF_y = 0: A_y - 4 - 12 = 0', 'A_y = 16'] });
  assert.equal(r.first, 1); assert.deepEqual(Array.from(r.lines, (l) => !!l.after), [false, false, true, true, true]);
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

// A letter that neither the task nor the check defines never makes a line wrong, also when it looks like a unit or a constant.
test('nepoznato slovo: redak se ne proglašava netočnim', block([
  'A_y = -m + 12 = 8', 'A_y = m - 4 = 8', 'A_y = kN - 4', 'A_y = 2*e = 8', 'A_y = e*12/6 = 8', 'B_y = e = 4', 'M(2) = 4*e = 16', 'A_y = 2e', 'e = 4',
  'D = b^2 - 4ac = 25 - 24 = 1', 'M_max = F*L/4 = 12*6/4 = 18', 'M = q*L^2/8 = 45', 'A_y = F*b/L = 8', 'ΣF_y = 0: A_y + B_y - m - 12 = 0',
].map((l) => [beam, [l], 'u']).concat([[beam, ['m = 4', 'A_y = 16 - 2 m = 8'], 'uu']])));


const span = (L, loads) => ({ nodes: [n(0, 0, 2), n(L, 0, 3)], members: [b(0, 1)], loads });

test('zaokruženi umnošci i slobodni članovi nisu pogreška', block([
  [span(7.5, [q(0, 0, 7.5, 4.2)]), ['ΣM_A = 0: 7,5B_y - 118,1 = 0'], 'o'],
  [span(4.5, [q(0, 0, 4.5, 2.5)]), ['ΣF_y = 0: A_y + B_y - 11,3 = 0', 'ΣM_A = 0: 4,5B_y - 25,3 = 0', '2,5*4,5 = 11,3', '5,63+5,63-11,3 = 0', '20/3 = 6,7', '10/3 = 3,3'], 'oooooo'],
  [span(5.5, [q(0, 0, 5.5, 12.5)]), ['5,5B_y - 189 = 0', 'A_y + B_y - 68,8 = 0'], 'oo'],
  [span(5, [F(0, 2, 10, -45)]), ['5B_y - 14,1 = 0'], 'o'],
  [prop, ['21,3B_y = 256'], 'o'],
]));

test('usporedba s dopuštenom vrijednošću i jedinica s potencijom ne mijenjaju presudu', () => {
  for (const line of ['σ_max = 80,8 MPa < σ_dop = 160 MPa', 'σ_max = 80,8 MPa <= 160 MPa', 'w_max = 9,62 mm ≤ L/250 = 24 mm', 'W = 557 cm³ > 300 cm³',
    'M_max = 10 kN/m · 36 m² / 8 = 45 kNm', 'M_max = 10·36 m^2/8', 'ΣM_A = 0: B_y·6 m - 10 kN/m · 18 m² = 0']) assert.equal(states(K.check({ s: ipe300(), lines: [line] })), 'o', line);
  assert.equal(states(K.check({ s: ipe300(), lines: ['σ_max = 90 MPa < 160 MPa'] })), 'b');
});

test('drugi smjer, vlak i tlak, slova iz formule i drugi dogovor o predznaku', block([
  [span(3, [F(0, 1, 10)]), ['B_y = 3'], 'u'], [span(3, [F(0, 1, 10)]), ['B_y = -3'], 'u'], [span(3, [F(0, 1, 10)]), ['B_y = -7'], 'b'],
  [tr, ['S_AB = 5 (vlak)', 'S_AC = 7,07 (tlak)', 'S_AC = -7,07 (tlak)'], 'ooo'], [tr, ['S_AB = 5 (tlak)'], 'b'], [tr, ['S_AC = 7,07 (vlak)'], 'b'], [tr, ['S_AB = -5 (vlak)'], 'u'],
  [beam, ['M_max = F·a·b/L = 12·2·4/6 = 16', 'M(2) = F*a*b/L = 8*2 = 16', 'B_y = F·a/L = 12·2/6 = 4'], 'ooo'],
  [beam, ['M_max = F·L/4 = 12·6/4 = 18'], 'u'], [beam, ['B_y = F·a/L = 12·2/6 = 5'], 'u'],
  [beam, ['M(x) = 8x = 16'], 'u'], [beam, ['M(x) = 9x = 16'], 'b'],
  [seven, ['M(2) = -17,2'], 'u'],
  [span(6.1, [q(0, 0, 6.1, 3.7)]), ['M(x) = 11,3x - 1,9x² za 0 ≤ x ≤ 6,1'], 'u'],
  [beam, ['neka je m = 4', 'A_y = 16 - 2 m = 8'], 'uu'],
]));

// A continuous beam on k supports, 3 m spans under 10 kN/m
const many = (k) => ({ nodes: Array.from({ length: k }, (_, i) => n(3 * i, 0, i ? 3 : 2)), members: Array.from({ length: k - 1 }, (_, i) => b(i, i + 1)), loads: Array.from({ length: k - 1 }, (_, i) => q(i, 0, 3, 10)) });

test('deveta reakcija suprotnog smjera nije pogreška, a predugu provjeru prekida vlastiti rok', () => {
  const s = many(11), res = N.solve(s), values = Array.from(res.reactions, (r) => [N.letter(r.i) + '_y', r.y]);
  const right = values.slice(0, 8).map(([name, v]) => name + ' = ' + v.toFixed(3).replace('.', ',')), [name, v] = values[8];
  const r = K.check({ s, lines: [...right, name + ' = ' + (-v).toFixed(3).replace('.', ',')] });
  assert.equal(states(r), 'oooooooou');
  const wrong = 'ΣM_A = 0: ' + values.map((q) => q[0]).join(' + ') + ' - 999 = 0';
  let t = 0;
  const slow = K.check({ s: many(8), lines: ['2 + 2 = 4', ...Array(39).fill(wrong.replace(/ \+ I_y \+ J_y \+ K_y/, ''))], budget: 500, clock: () => t++ });
  assert.equal(slow.lines.length, 40); assert.equal(slow.lines[0].state, 'ok');
  // the first certain error is still given; the others are left open
  assert.equal(slow.first, 1); assert.equal(slow.lines[1].state, 'bad'); assert.ok(slow.lines.slice(2).every((l) => l.state !== 'bad'));
  assert.ok(slow.lines.some((l) => /predugo/.test(l.text)), 'rok je istekao');
});

// Correct workings on eight kinds of structure, rounded at every step (test/pomocno/koracistatike-fuzz.mjs), and wrong ones
test('sjemenom zadani postupci: nijedan točan redak nije pogrešan, nijedan pogrešan nije potvrđen', () => {
  const kinds = measure(K.check, [...cases(1, 40), ...cases(4, 40)]), r = total(kinds);
  assert.ok(r.lines > 500 && r.wrong > 700 && r.load > 100);
  assert.deepEqual(r.bad.concat(r.carried), []);
  assert.equal(r.loadAccepted, 0);
  assert.deepEqual(r.accepted.map((q) => q.line), []);
  assert.ok(r.caught / r.wrong > 0.85, 'uhvaćeno ' + r.caught + ' od ' + r.wrong);
  // and in every kind of structure on its own
  const floor = { simple: 0.8, cantilever: 0.8, overhang: 0.75, inclined: 0.82, truss: 0.82, frame: 0.8, gerber: 0.95, continuous: 0.82 };
  for (const [kind, k] of Object.entries(kinds)) assert.ok(k.caught / k.wrong >= floor[kind], kind + ': ' + k.caught + ' od ' + k.wrong);
});

const over44 = { nodes: [n(0, 0, 2), n(4.4, 0, 3), n(5.9, 0)], members: [b(0, 1), b(1, 2)], loads: [q(0, 0, 4.4, 7.6), q(1, 0, 1.5, 7.6), F(1, 1.5, 4.5)] };
const gerber = { nodes: [n(0, 0, 1), n(2, 0, 0, { h: true }), n(6.4, 0, 3)], members: [b(0, 1), b(1, 2)], loads: [F(1, 1.5, 5.75)] };
const half6 = { nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [F(0, 0.5, 40)] };

test('pravilo 2 %: više zaokruživanja zaredom nije pogreška ni „ovisi o ranijoj“', () => {
  // B_y = (7,6·5,9²/2 + 4,5·5,9)/4,4 = 36,096
  const r = K.check({ s: over44, lines: ['ΣM_A = 0: 4,4B_y - 132,3 - 26,6 = 0', '- 4,4B_y + 158,9 = 0', 'B_y = 158,9/4,4 = 36,11', 'A_y = 49,3 - 36,11 = 13,19'] });
  assert.ok(r.lines.every((l) => l.state !== 'bad' && !l.after), states(r)); assert.equal(r.first, null);
  assert.equal(states(K.check({ s: beam, lines: ['ΣM_A: -12*2 + 6B_y = 0', 'B_y = 4,06'] })), 'ou');
});

test('opterećenje pogrešno za 5 % ili više nikad se ne potvrđuje, a prenesena tolerancija ne potvrđuje vrijednost dalju od 2 %', block([
  [half6, ['6B_y - 40*0,5 = 0'], 'o'], [half6, ['6B_y - 42*0,5 = 0'], 'b'], [half6, ['6B_y - 43*0,5 = 0'], 'b'], [half6, ['6B_y - 44*0,5 = 0'], 'b'],
  [gerber, ['C_y = 1,96', 'A_y = 5,75 - 1,96 = 3,79'], 'oo'],
]));

test('zaokruživanje na jednu znamenku ne proglašava se pogreškom, a „2+2=5“ ostaje pogrešno i kad vrijeme istekne', () => {
  assert.equal(states(K.check({ s: beam, lines: ['20/3 = 7'] })), 'u'); assert.equal(states(K.check({ s: beam, lines: ['V(3) = -3'] })), 'b');
  assert.equal(states(K.check({ s: uni, lines: ['V(3,95) = -9'] })), 'u');
  const wrong = 'ΣM_A = 0: ' + Array.from({ length: 8 }, (_, i) => 'ABCDEFGH'[i] + '_y').join(' + ') + ' - 999 = 0';
  let t = 0;
  const r = K.check({ s: many(8), lines: [wrong, ...Array(30).fill(wrong), '2 + 2 = 5'], budget: 400, clock: () => t++ });
  assert.equal(r.first, 0); assert.equal(r.lines[0].state, 'bad'); assert.equal(r.lines.at(-1).state, 'bad');
  assert.ok(r.lines.some((l) => /predugo/.test(l.text)), 'rok je istekao'); assert.ok(t < 2000, 'koraka: ' + t);
});

// Fourth review. 2 % confirms a line, more than 4 % (bar forces 6 %) is needed to call it wrong
const span6 = (F_, g) => ({ nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [F(0, 3, F_, g)] });
test('granica za pogrešno je 4 %, a za silu u štapu 6 %', block([
  [beam, ['B_y = 4,06'], 'u'], [beam, ['B_y = 4,14'], 'u'], [beam, ['B_y = 4,2'], 'b'],
  [tr, ['S_AB = 5,27'], 'u'], [tr, ['S_AB = 5,4'], 'b'],
  [beam, ['B_y = (40,2 - 18,3)/3,1 = 7,4'], 'b'], [beam, ['B_y = (60 - 47,1)/3 = 4,3'], 'u'], // a bracket is measured by its terms
]));

test('kosa sila sa sinusom i kosinusom na jednu decimalu nije pogreška', block([
  [span6(20, -60), ['ΣM_A = 0: 6B_y - 20*0,9*3 = 0', '6B_y - 18*3 = 0', 'M_max = 9*3 = 27'], 'uuu'],
  [span6(20, -30), ['ΣF_x = 0: A_x + 18 = 0'], 'u'],
  [span6(20, -60), ['ΣM_A = 0: 6B_y - 20*0,7*3 = 0'], 'b'],
]));

test('sinus na jednu decimalu i zaokružen član ne potvrđuju pogrešno opterećenje', () => {
  // F = 37,5 at 60°, q = 2,9: with 0,9 for the sine a load of 35,4 gives almost the right moment
  const s = { nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [F(0, 4.5, 37.5, -60), q(0, 0, 6, 2.9)] };
  assert.equal(states(K.check({ s, lines: ['ΣM_A = 0: 6B_y - 35,4*0,9*4,5 - 52,2 = 0'] })), 'u');
  // F = 21,9 at 30°, q = 8,6: 19,9 and the rounded 108 add up to the exact sum
  const t = { nodes: [n(0, 0, 2), n(5, 0, 3)], members: [b(0, 1)], loads: [F(0, 0.5, 21.9, -30), q(0, 0, 5, 8.6)] };
  assert.equal(states(K.check({ s: t, lines: ['ΣM_A = 0: 5B_y - 19,9*0,5*0,5 - 108 = 0'] })), 'u');
});

test('jedan zaokružen rezultat ne skriva kasnije pogreške', () => {
  const s = { nodes: [n(0, 0, 2), n(7, 0, 3)], members: [b(0, 1)], loads: [F(0, 2, 12)] };
  for (const [first, line] of [['B_y = 3,43', 'A_y = 12 + 3,43 = 15,43'], ['A_y = 8,57', 'M(2) = 8,57*7 = 60'], ['A_y = 8,57', 'V(3) = 8,57']]) {
    assert.equal(states(K.check({ s, lines: [first, line] })), 'ob', line);
  }
});

// Cantilever 4 m, q = 5, P = 10 at the end: A_y = 30, M_A = 80
const tip = { nodes: [n(0, 0, 1), n(4, 0)], members: [b(0, 1)], loads: [q(0, 0, 4, 5), Fn(1, 10)] };
test('u retku M(broj) mjesto presjeka i zadani brojevi su točni, pa se pogrešno opterećenje ne potvrđuje', () => {
  assert.equal(states(K.check({ s: tip, lines: ['M(0,5) = -80 + 30*0,5 - 2,5*0,5^2 = -65,6', 'M(0,8) = -80 + 30*0,8 - 2,5*0,8^2 = -57,6'] })), 'oo');
  for (const line of ['M(0,5) = -80 + 30*0,5 - 5*0,5^2 = -66,3', 'M(0,5) = -80 + 30*0,5 = -65', 'M(0,8) = -80 + 28*0,8 - 2,5*0,8^2 = -59,2']) assert.notEqual(K.check({ s: tip, lines: [line] }).lines[0].state, 'ok', line);
});

test('već izmnožen moment u zaokruženoj jednadžbi mora odgovarati opterećenju', block([
  [span(6.5, [q(0, 0, 6.5, 6.2), F(0, 0.5, 10)]), ['ΣM_A = 0: 6,5B_y - 131 - 5 = 0'], 'o'],
  [span(6.5, [q(0, 0, 6.5, 6.2), F(0, 0.5, 10)]), ['ΣM_A = 0: 6,5B_y - 131 - 4,6 = 0'], 'u'],
]));

// Fifth review
const slant = { nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [F(0, 2, 20, -60)] };

test('kosa sila: točne reakcije ne opravdavaju pogrešan redak iza njih', () => {
  const r = K.check({ s: slant, lines: ['B_y = 5,77', 'A_y = 11,55', 'M(2) = 50'] });
  assert.equal(states(r), 'oob');
});

test('broj u stupnjevima u sinusu i kosinusu, sa znakom ° ili bez njega', block([
  [slant, ['A_x = -20*cos(60) = -10', 'A_x = -20 cos 60° = -10', 'ΣM_A = 0: 6B_y - 20*sin60*2 = 0', 'A_x = -20*cos(π/3) = -10', 'A_x = -20*cos(1,0472) = -10'], 'ooooo'],
  [slant, ['A_x = -20*cos(30) = -10'], 'b'],
]));

test('upisani rezultat nije zadani podatak ni kad se s njim poklapa', block([
  [span(5.5, [F(0, 0.5, 6)]), ['B_y = 3/5,5 = 0,5'], 'o'], // 0,5 is also the place of the load
  [span(5.5, [F(0, 0.5, 6)]), ['B_y = 3/5,5 = 0,9'], 'b'],
]));

// Truss A(0,0), B(4,0), C(1,2), 10 kN down at C: A_y = 7,5, S_AC = -7,5·√5/2 = -8,385, S_AB = 3,75
const lean = { nodes: [n(0, 0, 2, { h: true }), n(4, 0, 3, { h: true }), n(1, 2, 0, { h: true })], members: [b(0, 1), b(0, 2), b(1, 2)], loads: [Fn(2, 10)] };
test('sila u štapu sa sinusom na jednu decimalu nije pogreška, a gruba pogreška ostaje', block([
  [lean, ['S_AC = -7,5/0,9 = -8,33', 'S_AB = 8,33*0,4 = 3,3'], 'ou'],
  [lean, ['S_AC = -7,5/0,8 = -9,4'], 'u'], [lean, ['S_AC = -7,5/0,6 = -12,5'], 'b'],
  [lean, ['S_AC = -9,4'], 'b'], [lean, ['S_AB = 8,33*0,4 = 3,3', 'S_AC = -9,4'], 'uu'], // the next force was worked out the same way
]));

test('član s q manji od zaokruživanja u retku M(broj) ne da se potvrditi', () => {
  const s = { nodes: [n(0, 0, 1), n(3, 0)], members: [b(0, 1)], loads: [q(0, 0, 3, 2), Fn(1, 40)] };
  assert.equal(states(K.check({ s, lines: ['M(0,5) = -129 + 46*0,5 = -106'] })), 'u');
  assert.equal(states(K.check({ s, lines: ['M(0,5) = -129 + 46*0,5 - 2*0,5^2/2 = -106,25'] })), 'o');
});

test('redak iza retka koji nije ocijenjen ne kaže da ovisi o pogrešci', () => {
  const r = K.check({ s: beam, lines: ['B_y = 4,1', 'M(2) = 50'] });
  assert.equal(states(r), 'uu'); assert.ok(!r.lines[1].waits && !r.lines[1].after);
});

// A distributed load left out of M(x) near the free end of a cantilever is not confirmed, and a plain angle of the task is degrees.
test('konzola: izostavljeno kontinuirano opterećenje nije potvrđeno', () => {
  const con = (L, qq, P) => ({ nodes: [n(0, 0, 1), n(L, 0)], members: [b(0, 1)], loads: [q(0, 0, L, qq), Fn(1, P)] });
  const cases = [[con(3, 7, 30), 'M(0,5) = -122 + 51*0,5 = -97'], [con(5, 7, 10), 'M(0,5) = -138 + 45*0,5 = -116'], [con(5, 7, 10), 'M(0,5) = -126,5 + 48,84*0,5 = -102,08']];
  assert.deepEqual(cases.map(([s, line]) => states(K.check({ s, lines: [line] }))).filter((v) => v === 'o'), []);
});

test('kut bez znaka stupnja koji je kut opterećenja ne čita se u radijanima', () => {
  const s = { nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [F(0, 2, 20, -5)] };
  const g = states(K.check({ s, lines: ['A_x = -20*cos(5) = -19,92'] }));
  assert.notEqual(g, 'b', g);
});

// Exact moments taken from the right-hand part are confirmed: no load is missing from them.
test('točan moment zdesna je potvrđen', () => {
  const rows = [
    [{ nodes: [n(0, 0, 1), n(3, 0)], members: [b(0, 1)], loads: [q(0, 0, 3, 2), Fn(1, 10)] }, 'M(2) = -10*1 - 2*1*0,5 = -11'],
    [{ nodes: [n(0, 0, 2), n(6, 0, 3)], members: [b(0, 1)], loads: [q(0, 0, 6, 4), F(0, 3, 12)] }, 'M(4) = 18*2 - 4*2*1 = 28'],
    [{ nodes: [n(0, 0, 2), n(4, 0, 3), n(6, 0)], members: [b(0, 1), b(1, 2)], loads: [q(0, 0, 4, 6), q(1, 0, 2, 6), Fn(2, 10)] }, 'M(4) = -10*2 - 6*2*1 = -32'],
  ];
  assert.deepEqual(rows.map(([s, line]) => states(K.check({ s, lines: [line] }))), ['o', 'o', 'o']);
});
