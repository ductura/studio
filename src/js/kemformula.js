'use strict';
// Kemija: formulas, molar mass, balancing of equations (atoms and charge), half-reactions, limiting reactant and yield. Pure, no DOM.
// Rich text: "_{2}" is a subscript and "^{2−}" a superscript; `runs` splits it for the canvas and the panel, `plain` gives Unicode text.
const KemFormula=(()=>{
// Abridged standard atomic weights, IUPAC/CIAAW 2024 (Atomic Weights 2021 with the 2024 revision of Zr, Gd and Lu), in the order of
// the atomic number. "-" means that the element has no standard atomic weight.
const VERSION='IUPAC/CIAAW 2024, skraćene vrijednosti';
const TABLE='H 1.0080 He 4.0026 Li 6.94 Be 9.0122 B 10.81 C 12.011 N 14.007 O 15.999 F 18.998 Ne 20.180 Na 22.990 Mg 24.305 Al 26.982 Si 28.085 P 30.974 S 32.06 Cl 35.45 Ar 39.95 K 39.098 Ca 40.078 Sc 44.956 Ti 47.867 V 50.942 Cr 51.996 Mn 54.938 Fe 55.845 Co 58.933 Ni 58.693 Cu 63.546 Zn 65.38 Ga 69.723 Ge 72.630 As 74.922 Se 78.971 Br 79.904 Kr 83.798 Rb 85.468 Sr 87.62 Y 88.906 Zr 91.222 Nb 92.906 Mo 95.95 Tc - Ru 101.07 Rh 102.91 Pd 106.42 Ag 107.87 Cd 112.41 In 114.82 Sn 118.71 Sb 121.76 Te 127.60 I 126.90 Xe 131.29 Cs 132.91 Ba 137.33 La 138.91 Ce 140.12 Pr 140.91 Nd 144.24 Pm - Sm 150.36 Eu 151.96 Gd 157.25 Tb 158.93 Dy 162.50 Ho 164.93 Er 167.26 Tm 168.93 Yb 173.05 Lu 174.97 Hf 178.49 Ta 180.95 W 183.84 Re 186.21 Os 190.23 Ir 192.22 Pt 195.08 Au 196.97 Hg 200.59 Tl 204.38 Pb 207.2 Bi 208.98 Po - At - Rn - Fr - Ra - Ac - Th 232.04 Pa 231.04 U 238.03 Np - Pu - Am - Cm - Bk - Cf - Es - Fm - Md - No - Lr - Rf - Db - Sg - Bh - Hs - Mt - Ds - Rg - Cn - Nh - Fl - Mc - Lv - Ts - Og -'.split(' ');
const SYMBOLS=TABLE.filter((_,i)=>i%2===0),MASS=Object.freeze(Object.fromEntries(SYMBOLS.map((s,i)=>[s,TABLE[2*i+1]==='-'?null:Number(TABLE[2*i+1])])));
const known=e=>Object.hasOwn(MASS,e);
const SUB='₀₁₂₃₄₅₆₇₈₉',SUP='⁰¹²³⁴⁵⁶⁷⁸⁹';
const fail=t=>{throw Error(t);};

// ---- numbers and text ----
// Four significant digits by default; very large and very small values in scientific notation (rich text).
function fmt(x,digits=4){
 if(!Number.isFinite(x))return '?';if(x===0)return '0';
 const v=Number((x*(1+1e-12)).toPrecision(digits)),a=Math.abs(v);
 if(a<1e-3||a>=1e6){const [m,e]=v.toExponential().split('e');return m.replace('.',',').replace('-','−')+' · 10^{'+String(Number(e)).replace('-','−')+'}';}
 return v.toLocaleString('hr-HR',{maximumSignificantDigits:digits,useGrouping:a>=10000}).replace(/[-\u2212]/,'−');
}
const fixed=(x,n=2)=>Number.isFinite(x)?(Number(x.toFixed(n))===0?0:x).toLocaleString('hr-HR',{minimumFractionDigits:n,maximumFractionDigits:n,useGrouping:Math.abs(x)>=10000}).replace(/[-\u2212]/,'−'):'?';
function runs(t){const out=[];String(t).split(/([_^]\{[^}]*\})/).forEach(q=>{if(q)out.push(/^[_^]\{/.test(q)?{t:q.slice(2,-1),k:q[0]==='_'?-1:1}:{t:q,k:0});});return out;}
// A character without a Unicode super- or subscript keeps the whole piece readable: "10^(−4,76)", "Ka".
const RAISED={'+':'⁺','−':'⁻','-':'⁻'};
const plain=t=>runs(t).map(r=>{if(!r.k)return r.t;const c=[...r.t].map(ch=>/\d/.test(ch)?(r.k<0?SUB:SUP)[ch]:r.k>0?RAISED[ch]:undefined);return c.includes(undefined)?(r.k>0?'^('+r.t+')':r.t):c.join('');}).join('');
const sign=q=>q?(Math.abs(q)>1?Math.abs(q):'')+(q>0?'+':'−'):'';

// ---- one species ----
const tidy=s=>String(s).replace(/[₀-₉]/g,d=>SUB.indexOf(d)).replace(/[⁰¹²³⁴-⁹⁺⁻]+/g,m=>'^'+[...m].map(d=>d==='⁺'?'+':d==='⁻'?'-':SUP.indexOf(d)).join('')).replace(/[−–‒]/g,'-').replace(/[∙•*⋅]/g,'·');
function composition(text){
 let i=0;const s=text;
 const number=()=>{const m=/^\d+/.exec(s.slice(i));if(!m)return 1;i+=m[0].length;const n=Number(m[0]);if(!n||n>1e6)fail('Broj „'+m[0]+'” u formuli nije moguć.');return n;};
 const index=n=>n>1?'_{'+n+'}':'';
 function group(close,depth){
  if(depth>12)fail('Previše ugniježđenih zagrada.');
  const c={};let rich='',any=false;
  while(i<s.length){
   const ch=s[i];
   if(ch==='('||ch==='['||ch==='{'){
    const end={'(':')','[':']','{':'}'}[ch];i++;const [q,r]=group(end,depth+1);if(s[i]!==end)fail('Zagrada „'+ch+'” nije zatvorena.');i++;
    const n=number();for(const e in q)c[e]=(c[e]||0)+q[e]*n;rich+=ch+r+end+index(n);any=true;
   }else if(ch===close)break;
   else{
    const m=/^[A-Z][a-z]?/.exec(s.slice(i));
    if(!m)fail(/[a-z]/.test(ch)?'Simbol elementa počinje velikim slovom (kod „'+s.slice(i,i+3)+'”).':/[)\]}]/.test(ch)?'Zagrada „'+ch+'” nema svoj početak.':'Znak „'+ch+'” ne pripada formuli.');
    const e=m[0];if(!known(e))fail('Element „'+e+'” ne postoji. Prvo slovo simbola je veliko, drugo malo, npr. Na, Cl.');
    i+=e.length;const n=number();c[e]=(c[e]||0)+n;rich+=e+index(n);any=true;
   }
  }
  if(!any)fail('Formula je prazna.');
  return [c,rich];
 }
 const r=group('',0);if(i<s.length)fail('Zagrada „'+s[i]+'” nema svoj početak.');return r;
}
// {counts, charge, rich, state, coef (as typed, or null), key, note}
function species(input){
 let s=tidy(input).trim(),note='';if(!s)fail('Nedostaje formula.');if(s.length>120)fail('Formula je preduga.');
 let coef=null;const c0=/^(\d+)(?:\/(\d+)|[.,](\d+))?\s*(?=[A-Za-z([{])/.exec(s);
 if(c0){coef=c0[2]?Number(c0[1])/Number(c0[2]):Number(c0[1]+(c0[3]?'.'+c0[3]:''));if(!(coef>0&&coef<1e6))fail('Koeficijent ispred formule nije moguć.');s=s.slice(c0[0].length);}
 if(/^e(\^?-)?$/.test(s))return {counts:{},charge:-1,rich:'e^{−}',state:'',coef,key:'e|-1',note};
 let state='';const st=/\s*\((s|l|g|aq)\)$/.exec(s);if(st){state=st[1];s=s.slice(0,st.index);}
 // A full stop before the water of a hydrate is the dot that a keyboard has.
 // Spaces: before the water of a hydrate it is a guess that is reported, before a charge it marks the charge, and between two
 // numbers anywhere else it is refused.
 const typedText=s;let guess='';
 if(/(?:[·\s])\s*\d+[.,]\d+\s*H2O$/.test(s))fail('Dio molekule vode („'+typedText+'”) nije podržan. Hemihidrat upiši kao (CaSO4)2·H2O.');
 const water=/^(.*?[A-Za-z\d)\]}])(\s*[·.]\s*|\s+)(\d*)\s*H2O$/.exec(s);
 if(water){s=water[1]+'·'+water[3]+'H2O';if(!/[·.]/.test(water[2]))guess=s;}
 // "SO4 2-" and "[Fe(CN)6] 4 -" name the charge. A lone sign after a digit is read as if written together ("S2 -" is S^{2−}, and
 // says so), except for the superoxide and ozonide ions.
 const lone=/\d\s+[+-]$/.test(s);
 s=s.replace(/\s+(?=\^)/,'').replace(/\s+(\d+)\s*([+-])$/,'^$1$2').replace(/^(O[23])\s+(?=[+-]$)/,'$1^').replace(/(\d)\s+(?=[+-]$)/,'$1').replace(/\s+(?=[+-]$)/,'^');
 if(/\d\s+[\dA-Za-z([{]/.test(s))fail('Razmak u formuli „'+typedText+'” nije jasan. Napiši formulu bez razmaka, a između dviju tvari stavi znak +.');
 s=s.replace(/\s+/g,'');
 let charge=0,m;
 if(m=/\^?[({](\d*)([+-])[)}]$/.exec(s)||/\^(\d*)([+-])$/.exec(s)){charge=Number(m[1]||1)*(m[2]==='+'?1:-1);s=s.slice(0,m.index);}
 else if(m=/\^([+-])(\d*)$/.exec(s)){charge=Number(m[2]||1)*(m[1]==='+'?1:-1);s=s.slice(0,m.index);}
 // Fe+2 and SO4-2: the sign before the number leaves nothing to guess.
 else if(m=/([+-])([1-9])$/.exec(s)){charge=Number(m[2])*(m[1]==='+'?1:-1);s=s.slice(0,m.index);}
 else if(m=/([+-]+)$/.exec(s)){
  const q=m[1][0]==='+'?1:-1;if(new Set(m[1]).size>1)fail('Naboj „'+m[1]+'” nije jasan.');s=s.slice(0,m.index);
  const d=/\d+$/.exec(s)?.[0]||'',body=s.slice(0,s.length-d.length);
  if(!d||m[1].length>1)charge=q*m[1].length;
  else if(/[\]}]$/.test(body)){charge=q*Number(d);s=body;}
  // 0 and 1 are never a charge, and a subscript 1 is never written: C4H10+ and C6H12+ keep their numbers. A long index of
  // carbon or hydrogen is a molecule (C10H22+), not an index and a charge.
  else if(d.length>1&&d.at(-1)>='2'&&d.slice(0,-1)!=='1'&&!/(^|[^a-z])[CH]$/.test(body)){charge=q*Number(d.at(-1));s=s.slice(0,-1);note='1';}
  else if(d.length>1){charge=q;note='1';}
  // I3- is triiodide; Fe3+ and O2- are ions of one atom.
  else if(/^[A-Z][a-z]?$/.test(body)&&!(q<0&&/^(F|Cl|Br|I)$/.test(body))&&d!=='1'){charge=q*Number(d);s=body;note='1';}
  else charge=q;
 }
 if(/[\^+-]/.test(s))fail('Naboj upiši na kraju, npr. SO4^2- ili Fe^3+.');
 if(Math.abs(charge)>12)fail('Naboj '+sign(charge)+' nije moguć.');
 const counts={};let rich='';
 s.split('·').forEach((part,i)=>{
  if(!part)fail('Uz točku hidrata nedostaje formula.');
  const n=/^\d+/.exec(part)?.[0]||'',k=Number(n||1);if(!k||k>1000)fail('Broj „'+n+'” u formuli nije moguć.');
  const [c,r]=composition(part.slice(n.length));for(const e in c)counts[e]=(counts[e]||0)+c[e]*k;rich+=(i?' · ':'')+(k>1?k:'')+r;
 });
 if(charge)rich+='^{'+sign(charge)+'}';
 if(note)note=plain(rich);
 const hint=[counts.Co&&/[A-Za-z\d)\]]Co\d/.test(s)?'Co je kobalt. Za ugljik i kisik piši CO (veliko O).':'',coef===2&&s==='CaSO4·H2O'?'Broj ispred formule vrijedi za cijelu tvar. Hemihidrat upiši kao (CaSO4)2·H2O.':''].filter(Boolean).join(' ');
 if(lone&&!note&&charge)note='1';
 if(guess)guess=plain(rich);
 return {counts,charge,rich,state,coef,key:hill(counts)+'|'+charge,note,hint,guess};
}
// C and H first, the rest alphabetically (Hill order; H stays first without C as well, so that HCl reads as HCl).
function order(c){return [...['C','H'].filter(e=>c[e]),...Object.keys(c).filter(e=>e!=='C'&&e!=='H').sort()];}
const hill=c=>order(c).map(e=>e+(c[e]>1?'_{'+c[e]+'}':'')).join('');
// Molar mass in g/mol; throws for an element without a standard atomic weight.
function molar(counts){let m=0;for(const e in counts){if(MASS[e]===null)fail('Element '+e+' nema standardnu atomsku masu, pa molarna masa nije izračunata.');m+=MASS[e]*counts[e];}return m;}
function shares(counts){const m=molar(counts);return order(counts).map(e=>({e,n:counts[e],mass:MASS[e]*counts[e],w:MASS[e]*counts[e]/m*100}));}

// ---- equation ----
const ARROW=/<=>|<->|-->|->|=>|→|⇌|⇄|⟶|=/g;
// A "+" separates species unless it is the charge of the one before it.
function sides(text){
 const s=tidy(text),out=[];let from=0;
 for(let i=0;i<s.length;i++){
  if(s[i]!=='+')continue;
  const before=s.slice(from,i),after=s.slice(i+1),rest=after.trimStart();
  const glued=before.trim()&&!/\s$/.test(before);
  if(glued&&(/\^[({]?\d*$/.test(before)||!rest||/^[+)}]/.test(rest)||/^\((s|l|g|aq)\)/.test(rest)||/^[1-9](?=\s*(\+|$|\((s|l|g|aq)\)))/.test(after)))continue;
  out.push(before);from=i+1;
 }
 out.push(s.slice(from));
 if(out.some(t=>!t.trim()))fail('Između dva znaka + nedostaje formula.');
 return out.map(species);
}
function parse(text){
 const t=String(text);if(!t.trim())fail('Upiši jednadžbu, npr. Fe + O2 -> Fe2O3.');if(t.length>600)fail('Jednadžba je preduga.');
 // "Cl-->AgCl" may be "Cl- ->" or "Cl -->": with ions around, the minus is not guessed away.
 const glued=/(\S*[A-Za-z\d)\]}])-->/.exec(t);
 if(glued&&(/e\^?-|[A-Za-z\d)\]][+-](\s*\+|\s*$)/.test(t.slice(glued.index+glued[0].length))||/(^|\+)\s*e$/.test(t.slice(0,glued.index+glued[1].length))||/[A-Za-z\d)\]][+-]\s*\+/.test(t.slice(0,glued.index+glued[1].length))))fail('Nije jasno pripada li minus ionu ili strelici. Stavi razmak prije strelice, npr. Cl- -> ili AgCl ->.');
 const parts=t.split(ARROW);
 if(parts.length<2)fail('Između reaktanata i produkata upiši strelicu ->.');if(parts.length>2)fail('Jednadžba smije imati samo jednu strelicu.');
 if(!parts[0].trim()||!parts[1].trim())fail(parts[0].trim()?'Nedostaju produkti.':'Nedostaju reaktanti.');
 const left=sides(parts[0]),right=sides(parts[1]);
 for(const side of [left,right]){const seen=new Set();for(const q of side){const k=q.key+q.state;if(seen.has(k))fail(plain(q.rich)+' je dvaput na istoj strani.');seen.add(k);}}
 if(left.length+right.length>16)fail('Najviše 16 sastojaka u jednoj jednadžbi.');
 return {left,right};
}

// ---- linear algebra over exact integers ----
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const reduce=v=>{const g=v.reduce((q,x)=>gcd(q,x),0n);return g>1n?v.map(x=>x/g):v;};
// Basis of the null space as primitive integer vectors.
function nullspace(rows,n){
 const m=rows.map(r=>r.map(BigInt)),pivots=[];let k=0;
 for(let c=0;c<n&&k<m.length;c++){
  const p=m.findIndex((r,i)=>i>=k&&r[c]!==0n);if(p<0)continue;[m[k],m[p]]=[m[p],m[k]];
  for(let i=0;i<m.length;i++)if(i!==k&&m[i][c]!==0n){const a=m[k][c],b=m[i][c];m[i]=reduce(m[i].map((x,j)=>x*a-m[k][j]*b));}
  pivots.push(c);k++;
 }
 const free=[...Array(n).keys()].filter(c=>!pivots.includes(c));
 return free.map(f=>{
  const L=pivots.reduce((q,c,i)=>{const d=m[i][c]<0n?-m[i][c]:m[i][c];return q*d/gcd(q,d);},1n),v=Array(n).fill(0n);v[f]=L;
  pivots.forEach((c,i)=>{v[c]=-m[i][f]*L/m[i][c];});return reduce(v);
 });
}
const elements=list=>[...new Set(list.flatMap(q=>Object.keys(q.counts)))];
// One row per element and, when any species is charged, one for the charge. Reactants are positive, products negative.
function matrix(left,right){
 const all=[...left,...right],s=i=>i<left.length?1:-1,rows=elements(all).map(e=>({name:e,row:all.map((q,i)=>s(i)*(q.counts[e]||0))}));
 if(all.some(q=>q.charge))rows.push({name:'naboj',row:all.map((q,i)=>s(i)*q.charge)});
 return rows;
}
const LETTERS='abcdefghijklmnopqrstuvwxyz';
// A molar mass in a written step: enough decimals that the step gives the printed result.
const molText=m=>m.toLocaleString('hr-HR',{minimumFractionDigits:2,maximumFractionDigits:4});
const side=(list,coef)=>list.map((q,i)=>(coef[i]>1?coef[i]+' ':'')+q.rich+(q.state?'('+q.state+')':'')).join(' + ');
const join=(left,right,cl,cr)=>side(left,cl)+' → '+side(right,cr);
// {ok, left, right, coef, rich, check:[[name,left,right]], steps} or {ok:false, error}
function balance(text){
 let left,right;try{({left,right}=typeof text==='string'?parse(text):text);}catch(e){return {ok:false,error:e.message};}
 const all=[...left,...right],rows=matrix(left,right),n=all.length,notes=all.filter(q=>q.note).map(q=>q.note),guesses=guessed(all);
 const once=rows.find(r=>r.name!=='naboj'&&(r.row.every(x=>x>=0)||r.row.every(x=>x<=0)));
 if(once)return {ok:false,left,right,notes,guesses,error:'Element '+once.name+' je samo na jednoj strani.'};
 const basis=nullspace(rows.map(r=>r.row),n);
 if(!basis.length)return {ok:false,left,right,notes,guesses,error:'S tim sastojcima jednadžba se ne može izjednačiti'+(rows.at(-1).name==='naboj'?' po atomima i naboju. Provjeri naboje iona i nedostaje li H2O, H+ ili OH-.':'. Provjeri nedostaje li koji sastojak.')};
 if(basis.length>1){
  const both=left.find(q=>right.some(p=>p.key===q.key));
  return {ok:false,many:true,left,right,notes,guesses,error:both?plain(both.rich)+' je na objema stranama, pa rješenje nije jedinstveno. Izostavi ga ako se u reakciji ne troši.':'Broj atoma i naboj nisu dovoljni: jednadžba ima više neovisnih rješenja. Ako je redoks, izjednači je kao dvije polureakcije.'};
 }
 let v=basis[0];if(v.filter(x=>x<0n).length>v.filter(x=>x>0n).length)v=v.map(x=>-x);
 const bad=v.findIndex(x=>x<=0n);
 if(bad>=0)return {ok:false,left,right,notes,guesses,error:v[bad]===0n?plain(all[bad].rich)+' ne sudjeluje u reakciji s ostalim sastojcima (koeficijent bi bio 0).':plain(all[bad].rich)+' bi morao biti na drugoj strani jednadžbe.'};
 if(v.some(x=>x>1000000n))return {ok:false,left,right,notes,guesses,error:'Koeficijenti su veći od milijun. Provjeri formule.'};
 const coef=v.map(Number),cl=coef.slice(0,left.length),cr=coef.slice(left.length);
 const total=(list,c,f)=>list.reduce((q,x,i)=>q+c[i]*f(x),0),name=r=>r.name;
 const check=rows.map(r=>{const f=q=>r.name==='naboj'?q.charge:q.counts[r.name]||0;return [name(r),total(left,cl,f),total(right,cr,f)];});
 const term=(k,i)=>(Math.abs(k)>1?Math.abs(k)+' ':'')+LETTERS[i];
 // The charge row may hold both signs on one side.
 const half=(row,a,b,s)=>{let t='';for(let i=a;i<b;i++){const k=row[i]*s;if(k)t+=(t?(k<0?' − ':' + '):k<0?'−':'')+term(k,i);}return t||'0';};
 const steps=[all.map((q,i)=>(i===left.length?'→ ':i?'+ ':'')+LETTERS[i]+' '+q.rich).join(' '),...rows.map(r=>r.name+': '+half(r.row,0,left.length,1)+' = '+half(r.row,left.length,n,-1)),'Najmanje cjelobrojno rješenje: '+coef.map((c,i)=>LETTERS[i]+' = '+c).join(', ')];
 return {ok:true,left,right,notes,guesses,coef,rich:join(left,right,cl,cr),check,steps,typed:guesses.length?null:typed(all,coef)};
}
// A hydrate read from a space may be two substances with a missing plus.
const guessed=list=>list.filter(q=>q.guess).map(q=>q.guess+' (razmak prije vode čitan je kao hidrat; ako su to dvije tvari, stavi između njih +)');
// Coefficients the student typed: null without any, otherwise 'ok', 'multiple' (right ratio, not the smallest) or 'wrong'.
function typed(all,coef){
 if(all.every(q=>q.coef===null))return null;
 const r=all.map((q,i)=>(q.coef??1)/coef[i]);if(r.some(x=>Math.abs(x-r[0])>1e-9*r[0]))return 'wrong';return Math.abs(r[0]-1)<1e-9?'ok':'multiple';
}

// ---- ion-electron method ----
const WATER=species('H2O'),PROTON=species('H^+'),HYDROXIDE=species('OH^-'),ELECTRON=species('e');
// Main species first, then H+ or OH-, water and the electrons.
const rank=x=>x.q.key===ELECTRON.key?3:x.q.key===WATER.key?2:x.q.key===PROTON.key||x.q.key===HYDROXIDE.key?1:0;
const helper=q=>[WATER,PROTON,HYDROXIDE,ELECTRON].some(h=>h.key===q.key);
// Half-reaction from its main species; H2O, H+ or OH- and e- are added. {left,right:[{q,n}], electrons (> 0 oxidation), steps}
function half(text,base=false){
 const p=parse(text),bare=list=>{const k=list.filter(q=>!helper(q)),rest=list.filter(q=>q.key!==ELECTRON.key);return (k.length?k:rest).map(q=>({...q,state:''}));};
 let L=bare(p.left),R=bare(p.right);if(!L.length||!R.length)fail('Polureakcija mora imati tvar na objema stranama, ne samo elektrone.');
 const swap=(list,from,to)=>list.map(q=>q.key===from.key?to:q);
 if(base){L=swap(L,HYDROXIDE,WATER);R=swap(R,HYDROXIDE,WATER);}
 const el=q=>elements(q).filter(e=>e!=='O'&&e!=='H'),only=[...el(L).filter(e=>!el(R).includes(e)),...el(R).filter(e=>!el(L).includes(e))];
 if(only.length)fail('Element '+only[0]+' je samo na jednoj strani polureakcije.');
 const solve=(l,r)=>{
  for(const extra of [[ELECTRON],[ELECTRON,PROTON],[ELECTRON,WATER,PROTON]]){
   const main=[...l,...r],add=extra.filter(h=>!main.some(q=>q.key===h.key)),all=[...main,...add];
   const rows=[...elements(all).map(e=>all.map((q,i)=>(i<l.length||i>=main.length?1:-1)*(q.counts[e]||0))),all.map((q,i)=>(i<l.length||i>=main.length?1:-1)*q.charge)];
   const b=nullspace(rows,all.length);if(b.length!==1)continue;let v=b[0];if(v[0]<0n)v=v.map(x=>-x);
   if(main.some((_,i)=>v[i]<=0n))continue;
   return {main:main.map((q,i)=>({q,n:Number(v[i]),left:i<l.length})),add:add.map((q,i)=>({q,n:Number(v[main.length+i])}))};
  }
  return null;
 };
 const r=solve(L,R)||solve(swap(L,WATER,PROTON),R)||solve(L,swap(R,WATER,PROTON));
 if(!r)fail('Ta se polureakcija ne može izjednačiti dodavanjem H₂O, H⁺ i e⁻. Upiši samo tvari kojima se mijenja oksidacijski broj.');
 // net: products positive
 const net=new Map(),put=(q,n)=>{const o=net.get(q.key);net.set(q.key,{q,n:(o?.n||0)+n});};
 const list=s=>[...net.values()].filter(x=>x.n*s>0).map(x=>({q:x.q,n:Math.abs(x.n)})).sort((x,y)=>rank(x)-rank(y)),show=()=>text2(list(-1),list(1));
 for(const x of r.main)put(x.q,x.left?-x.n:x.n);
 const steps=['Glavne tvari: '+show()],stage=(h,t)=>{const x=r.add.find(q=>q.q.key===h.key);if(x&&x.n){put(x.q,-x.n);steps.push(t+': '+show());}};
 stage(WATER,'Kisik pomoću H_{2}O');stage(PROTON,'Vodik pomoću H^{+}');stage(ELECTRON,'Naboj pomoću e^{−}');
 const e=net.get(ELECTRON.key)?.n||0;if(!e)fail('U toj polureakciji nema prijenosa elektrona.');
 if(base){const h=net.get(PROTON.key)?.n||0;if(h){net.delete(PROTON.key);put(WATER,h);put(HYDROXIDE,-h);steps.push('Lužnato: na obje strane dodaj '+(Math.abs(h)>1?Math.abs(h)+' ':'')+'OH^{−}, H^{+} + OH^{−} = H_{2}O, pa pokrati vodu: '+show());}}
 const read=[...p.left,...p.right];
 return {left:list(-1),right:list(1),electrons:e,steps,notes:read.filter(q=>q.note).map(q=>q.note),guesses:guessed(read)};
}
const text2=(l,r)=>[l,r].map(s=>s.map(x=>(x.n>1?x.n+' ':'')+x.q.rich).join(' + ')||'0').join(' → ');
// Two half-reactions to one equation. The result is checked again by counting atoms and charge.
function redox(a,b,base=false){
 let A,B;try{A=half(a,base);}catch(e){return {ok:false,error:'Prva polureakcija: '+e.message};}try{B=half(b,base);}catch(e){return {ok:false,error:'Druga polureakcija: '+e.message};}
 if(A.electrons*B.electrons>0)return {ok:false,error:'Obje polureakcije su '+(A.electrons>0?'oksidacije':'redukcije')+'. Jedna mora otpuštati, a druga primati elektrone.'};
 const p=Math.abs(A.electrons),q=Math.abs(B.electrons),g=Number(gcd(BigInt(p),BigInt(q))),ka=q/g,kb=p/g,net=new Map();
 for(const [h,k] of [[A,ka],[B,kb]])for(const [list,s] of [[h.left,-1],[h.right,1]])for(const x of list){const o=net.get(x.q.key);net.set(x.q.key,{q:x.q,n:(o?.n||0)+s*k*x.n});}
 const all=[...net.values()].filter(x=>x.n),d=Number(all.reduce((s,x)=>gcd(s,BigInt(x.n)),0n));
 if(!all.length)return {ok:false,error:'Polureakcije se potpuno poništavaju.'};
 all.sort((x,y)=>rank(x)-rank(y));
 const l=all.filter(x=>x.n<0),r=all.filter(x=>x.n>0),left=l.map(x=>x.q),right=r.map(x=>x.q),coef=[...l,...r].map(x=>Math.abs(x.n)/d);
 const check=matrix(left,right).map(({name,row})=>[name,row.reduce((s,x,i)=>s+(i<left.length?x*coef[i]:0),0),-row.reduce((s,x,i)=>s+(i<left.length?0:x*coef[i]),0)]);
 if(check.some(c=>c[1]!==c[2])||!left.length||!right.length)return {ok:false,error:'Zbroj polureakcija nije izjednačen. Provjeri unesene tvari.'};
 const name=h=>h.electrons>0?'Oksidacija':'Redukcija',steps=[];
 for(const [h,k] of [[A,ka],[B,kb]]){steps.push(name(h));for(const t of h.steps)steps.push(t);if(k>1)steps.push('Pomnoži s '+k+' da se elektroni izjednače.');}
 steps.push('Elektroni: '+ka*p+' otpuštenih = '+kb*q+' primljenih. Zbroji polureakcije i pokrati jednake tvari.');
 return {ok:true,left,right,coef,rich:join(left,right,coef.slice(0,left.length),coef.slice(left.length)),check,steps,notes:[...A.notes,...B.notes],guesses:[...A.guesses,...B.guesses],typed:null,halves:[A,B].map(h=>({name:name(h),rich:text2(h.left,h.right)}))};
}

// ---- amounts ----
const UNITS=['u suvišku','g','mg','mol','mmol','mL otopine'];
// given: per reactant {u,v,c} (u is an index in UNITS, c is mol/L for a solution). yieldOf: {p,m} index of the product and its measured mass in g.
function amounts(eq,given,yieldOf=null){
 const n=eq.left.length,M=[...eq.left,...eq.right].map(q=>{try{return Object.keys(q.counts).length?molar(q.counts):null;}catch{return null;}}),lines=[],warn=[];
 const start=eq.left.map((q,i)=>{
  const g=given[i];if(!g||!g.u||!(g.v>=0))return null;const nm='n('+q.rich+')';let x=null;
  if(g.u<3){if(M[i]===null){warn.push('Molarna masa za '+plain(q.rich)+' nije poznata; upiši množinu.');return null;}const m=g.u===2?g.v/1000:g.v;x=m/M[i];lines.push(nm+' = m / M = '+fmt(m)+' g / '+molText(M[i])+' g/mol = '+fmt(x)+' mol');}
  else if(g.u===5){if(!(g.c>=0))return null;x=g.c*g.v/1000;lines.push(nm+' = c · V = '+fmt(g.c)+' mol/L · '+fmt(g.v/1000)+' L = '+fmt(x)+' mol');}
  else{x=g.u===4?g.v/1000:g.v;lines.push(nm+' = '+fmt(x)+' mol');}
  return x;
 });
 const have=start.map((x,i)=>x===null?null:x/eq.coef[i]);if(have.every(x=>x===null))return {ok:false,warn};
 have.forEach((x,i)=>{if(x!==null)lines.push('n('+eq.left[i].rich+') / '+eq.coef[i]+' = '+fmt(x)+' mol');});
 const xi=Math.min(...have.filter(x=>x!==null)),limiting=have.map((x,i)=>x!==null&&x<=xi*(1+1e-9)?i:-1).filter(i=>i>=0),stoich=limiting.length>1&&limiting.length===have.filter(x=>x!==null).length;
 const known2=have.filter(x=>x!==null).length;
 lines.push(stoich?'Reaktanti su u stehiometrijskom omjeru: nijedan nije u suvišku.':known2===1&&n>1?'Račun prati '+eq.left[limiting[0]].rich+'; ostali reaktanti su u suvišku.':'Mjerodavni reaktant je '+limiting.map(i=>eq.left[i].rich).join(' i ')+' (najmanji omjer n/ν).');
 const rows=[...eq.left,...eq.right].map((q,i)=>{const nn=eq.coef[i]*xi,left=i<n;return {q,left,coef:eq.coef[i],M:M[i],start:left?start[i]:0,change:left?-nn:nn,end:left?(start[i]===null?null:Math.max(0,limiting.includes(i)?0:start[i]-nn)):nn};});
 let result=null;
 if(yieldOf&&yieldOf.m>0&&rows[n+yieldOf.p]){
  const r=rows[n+yieldOf.p];if(r.M===null)warn.push('Molarna masa produkta nije poznata, pa iskorištenje nije izračunato.');
  else if(r.end>0){const theory=r.end*r.M,pct=yieldOf.m/theory*100;result={i:n+yieldOf.p,theory,pct};
   lines.push('m_{teor.}('+r.q.rich+') = '+fmt(r.end,6)+' mol · '+molText(r.M)+' g/mol = '+fmt(theory)+' g','Iskorištenje = '+fmt(yieldOf.m)+' g / '+fmt(theory)+' g · 100 % = '+fmt(pct,3)+' %');
   if(pct>100.5)warn.push('Iskorištenje je veće od 100 %. Provjeri masu: produkt je možda vlažan ili onečišćen, ili je krivo odabran.');}
 }
 return {ok:true,xi,limiting,rows,lines,warn,result};
}
return {VERSION,MASS,SYMBOLS,UNITS,known,fmt,fixed,runs,plain,sign,species,hill,order,molar,shares,parse,balance,half,redox,amounts,nullspace,side,molText};
})();
if(typeof module!=='undefined')module.exports=KemFormula;
