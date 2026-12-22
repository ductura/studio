'use strict';
// "Gdje sam pogriješio?" for Statika nosača: the student's own equilibrium equations, reactions and N, V, M, line by line.
// The structure comes from the studio, the lines from the student; the correct forces come from nosaci.js. Pure, no DOM, no eval.
//
// A line is one of: an equation (ΣM_A = 0: −12·2 + B_y·6 = 0), a reaction (B_y = 4), an internal force at a place or as a
// formula (M(2) = 8, V_AB(x) = 4 − 2x za 0 ≤ x ≤ 3), M_max = 9, a bar force (S_AB = −5), a direction (B_y prema dolje),
// given data or the section modulus (I = 8356 cm⁴, W = 557 cm³), a stress (σ_max = 45 kNm / 557 cm³ = 80,8 MPa) or a
// deflection (w_max = 9,6 mm, w(3) = …, w_C = …). The last three need a unit.
// A line that follows from an earlier wrong value has `after` and says which value and which line that is.
// Reactions are positive to the right, up and counter-clockwise unless a direction says otherwise. Without a declared
// direction the student may have assumed the other one: a line that only that explains is not called wrong.
const KoraciStatikeCore=()=>{
const I=Izraz14,N=Nosaci,P=NosaciPostupak;
const LINES=40,CHARS=400,HOLD='σρκντχψζηξβγδλμω';
class Unread extends Error{}
const stop=m=>{throw new Unread(m);};
const RULES={
 direction:['Pogledaj smjer te reakcije.','Predznak u retku odgovara suprotnom smjeru od zadanog. Ako je pretpostavljen drugi smjer, napiši ga u svoj redak, na primjer: B_y prema dolje.'],
 loadsign:['Pogledaj predznake opterećenja.','Jedno opterećenje ima suprotan predznak. Za momente provjeri na koju stranu okreće oko točke.'],
 missing:['Prebroji opterećenja u jednadžbi.','Jedno opterećenje nedostaje.'],
 support:['Prebroji reakcije u jednadžbi.','Nedostaje reakcija koja u ovoj jednadžbi nije 0.'],
 arm:['Pogledaj krak uz reakciju.','Krak je udaljenost točke od pravca sile, a samo je on uz jednu reakciju drukčiji.'],
 resultant:['Pogledaj rezultantu kontinuiranog opterećenja.','Rezultanta jednolikog opterećenja djeluje na polovici njegove duljine.'],
 loads:['Ponovi račun s opterećenjima.',''],
 solve:['Ponovi rješavanje jednadžbe.','Ova vrijednost ne zadovoljava jednadžbu iz prethodnih redaka.'],
 value:['Usporedi vrijednost s jednadžbama ravnoteže.',''],
 arithmetic:['Ponovi račun u ovom retku.',''],
 data:['Pogledaj zadane podatke presjeka i materijala.',''],
 units:['Pogledaj jedinice.','Pretvori sve u iste jedinice prije računa: 1 kNm = 10⁶ Nmm, 1 cm³ = 10³ mm³, 1 cm⁴ = 10⁴ mm⁴, 1 GPa = 10³ N/mm².'],
 modulus:['Pogledaj udaljenost ruba presjeka od težišta.','Moment otpora je W = I / e, gdje je e udaljenost ruba od težišta, a ne cijela visina.'],
 stress:['Pogledaj moment i moment otpora.','Najveće naprezanje je σ = |M| / W, s najvećim momentom po iznosu.'],
 deflection:['Pogledaj formulu za ovaj oslonac i ovo opterećenje.','Formula vrijedi samo za svoj slučaj oslanjanja i opterećenja, a za više opterećenja progibi se zbrajaju u istoj točki.'],
 field:['Pogledaj sile lijevo od presjeka.','Presjek uzima sve sile i momente s jedne strane, svaku s krakom do presjeka.'],
 other:['Usporedi jednadžbu sa slikom konstrukcije, silu po silu.',''],
};
const ok=(text,o={})=>({state:'ok',text,...o}),bad=(kind,text,o={})=>({state:'bad',kind,text,hint:RULES[kind][0],rule:RULES[kind][1],...o}),unknown=(text,o={})=>({state:'unknown',text,...o});
const ONE='Zaokruženo na jednu znamenku ne mogu provjeriti. Napiši barem dvije značajne znamenke.',NEAR='Razlika prema točnoj vrijednosti je mala i može biti od zaokruživanja, pa redak ne mogu provjeriti. Računaj s više decimala.',TURNED='Redak se slaže ako su sinus i kosinus kosog opterećenja zaokruženi na jednu decimalu, pa ga ne mogu provjeriti. Računaj s barem dvije decimale.',EARLIER='Raniji reci s drugom reakcijom ipak nisu točni.',EXACT='Uspoređeno s proračunom konstrukcije.',ROUND='Jednako do na zaokruživanje.';
const num=x=>P.fmt(x),kids=t=>t.t==='fn'?t.a:[t.a,t.b].filter(Boolean),count=t=>kids(t).reduce((a,q)=>a+count(q),1);
// A unit only after a number, a bracket or x; elsewhere the same letters are a symbol of the student's own.
const UNIT=/(?<=[\d)\]x²³] ?)(?:kNm|kN\/m|kN(?: ?m)?|m)(?:\^-?[123]|[²³]|⁻[¹²³])?(?![A-Za-z_])/g;
const tidy=s=>s.replace(/[−–—]/g,'-').replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/∑/g,'Σ').replace(UNIT,'').replace(/\s+/g,' ').trim();

// ---- numbers as typed: `rounded` says which of them may stand for a longer number ----
function soften(t,rounded,list){
 if(t.t==='num'){if(!rounded(t.s))return t;list.push(t.s);return {t:'sym',n:'#'+list.length};}
 if(t.t==='fn')return {...t,a:t.a.map(q=>soften(q,rounded,list))};
 const o={...t};for(const k of ['a','b'])if(o[k])o[k]=soften(o[k],rounded,list);return o;
}
const half=s=>s.includes('.')?.5*10**-s.split('.')[1].length:.5*10**Math.max(0,s.length-3); // 1230 stands for three digits
// The value of a tree and how far rounding of the typed numbers can move it
function measured(tree,rounded){
 const list=[],soft=soften(tree,rounded,list);if(list.length>24)stop('Previše je decimalnih brojeva u retku. Podijeli ga na manje korake.');
 const f=I.compile(soft),base=Object.fromEntries(list.map((s,i)=>['#'+(i+1),+s]));
 return env=>{const e={...env,...base},v=f(e);return {v,tol:(1+1e-6)*list.reduce((a,s,i)=>{const k='#'+(i+1);return a+Math.max(...[1,-1].map(q=>Math.abs(f({...e,[k]:+s+q*half(s)})-v)||0));},0)};};
}

// Section heights of the table profiles (mm; EN 10365), for W = 2 I / h
const HEIGHTS={'IPE 100':100,'IPE 160':160,'IPE 200':200,'IPE 240':240,'IPE 300':300,'IPE 400':400,'HEA 160':152,'HEA 200':190,'HEA 300':290,'HEB 200':200,'HEB 300':300,'Čelik, puni krug 20 mm':20,'Drvo C24, 12/20 cm':200,'Beton C30/37, 30/50 cm':500};
const nameEnd=out=>{delete out.used;delete out.declared;delete out.turned;delete out.seen;return out;};
// The worker is stopped after Radnik14.LIMIT and then nothing is shown, so the check stops itself well before that
const BUDGET=2000, // of which the first certain error may take as much again
LATE='Provjera je trajala predugo, pa ovaj redak nije ocijenjen. Skrati postupak i provjeri ponovno.';
// A wrong line (or one resting on it) that becomes right when some reactions, whose direction is not declared, point the other
// way cannot be judged, unless an earlier correct line rules that out.
// A line is confirmed within 2 % of its largest term and called wrong only beyond LIMIT (bar forces of a truss beyond BARS)
const LIMIT=.04,BARS=.06,COARSE_BARS=.15;
function check({s,lines,dirs={},budget=BUDGET,clock=Date.now}){
 const res=N.solve(s);if(!res.ok)return {lines:[],first:null,error:res.message,final:''};
 const start=clock(),deadline=start+budget,base=judgeAll(s,lines,dirs,res,deadline,clock);
 const names=base.used.filter(n=>!(n in dirs)),mentions=i=>base.seen[i]?.some(n=>names.includes(n));
 const wrong=base.lines.flatMap((l,i)=>l.state==='bad'||l.after?[i]:[]),open=new Map(),turned=coarseTurns(s);
 // a student may round the sine and cosine of an inclined load to one decimal: what is right then is not judged
 if(wrong.length&&turned){
  const rough=N.solve(turned),alt=rough.ok&&judgeAll(turned,lines.slice(0,wrong.at(-1)+1),dirs,rough,start+2*budget,clock);
  for(const i of wrong){const l=alt&&alt.lines[i];if(l&&!l.after&&(l.state==='ok'||l.rounding||l.fits))open.set(i,TURNED);}
 }
 const doubt=wrong.filter(i=>!open.has(i)&&mentions(i));if(!doubt.length&&!open.size)return nameEnd(base);
 // every set of at most eight reactions, the smallest first
 const tried=names.slice(0,8);let sets=[[]];for(const n of tried)sets=sets.concat(sets.map(q=>[...q,n]));
 sets=sets.slice(1).sort((a,b)=>a.length-b.length);
 const excused=new Map();
 function search(rest,until){
  for(const F of sets){
   if(!rest.size)return;
   if(clock()>until){for(const i of rest)open.set(i,LATE);return;}
   const alt=judgeAll(s,lines.slice(0,Math.max(...rest)+1),{...dirs,...Object.fromEntries(F.map(n=>[n,-1]))},res,until,clock);
   const clash=base.lines.findIndex((l,j)=>l.state==='ok'&&!l.after&&alt.lines[j]&&alt.lines[j].state==='bad');
   // not wrong the other way round: right, or not to be judged
   const holds=l=>l&&(l.state==='ok'&&!l.after||l.fits||l.rounding);
   for(const i of rest)if((clash<0||i<clash)&&holds(alt.lines[i])&&!F.some(n=>base.declared.get(n)<i)){excused.set(i,F);rest.delete(i);}
  }
  // reactions beyond the eighth were not tried
  for(const i of rest)if(base.seen.slice(0,i+1).some(q=>q?.some(n=>!tried.includes(n)&&!(n in dirs))))open.set(i,'Reakcija je previše da provjerim sve smjerove, pa ovaj redak nije ocijenjen. Napiši smjerove reakcija prije računa.');
 }
 // one by one until an error is certain (with time of its own, so there is one to show), then the others together
 let next=0;
 while(next<doubt.length){const i=doubt[next++];search(new Set([i]),start+2*budget);if(!excused.has(i)&&!open.has(i)&&base.lines[i].state==='bad')break;}
 if(next<doubt.length)search(new Set(doubt.slice(next)),start+2*budget);
 if(!excused.size&&!open.size)return nameEnd(base);
 let first=null;
 base.lines=base.lines.map((l,i)=>{
  if(open.has(i))return unknown(open.get(i));
  const F=excused.get(i);
  if(F){
   const turned=F.map(n=>base.turned.get(n)),list=turned.map(q=>'„'+q+'”').join(', ');
   return unknown('Predznak ovisi o pretpostavljenom smjeru. Redak slijedi ako je '+turned.join(', ')+'. Ako je to tvoja pretpostavka, iznad računa napiši '+(F.length>1?'retke ':'redak ')+list+'.',{sign:true});
  }
  if(l.state==='bad'){const q={...l};delete q.later;if(first===null)first=i;else q.later=true;return q;}
  if(first===null&&(l.after||l.waits))return unknown('Redak ovisi o ranijem retku koji se ne može provjeriti dok smjer reakcije nije napisan.',{sign:true});
  return first===null&&l.warn?.includes(EARLIER)?{...l,warn:l.warn.filter(q=>q!==EARLIER)}:l;
 });
 base.first=first;base.final='';return nameEnd(base);
}
// The structure with the sine and cosine of every inclined force rounded to one decimal, or null if none is inclined
function coarseTurns(s){
 let any=false;
 const loads=s.loads.map(l=>{
  if(l.k!=='F'||Math.abs(l.g/90-Math.round(l.g/90))<1e-9)return l;any=true;
  const [x,y]=[Math.cos,Math.sin].map(f=>Math.round(f(l.g*Math.PI/180)*10)/10);
  return {...l,v:l.v*Math.hypot(x,y),g:Math.atan2(y,x)*180/Math.PI};
 });
 return any?{...s,loads}:null;
}
function judgeAll(s,lines,dirs,res,deadline,clock){
 const out={lines:[],first:null,error:'',final:'',seen:[]},mentioned=new Set();
 const M=N.prepare(s),loads=P.resultants(s),size=Math.max(1,...M.members.map(m=>m.L)),scale=Math.max(1e-6,...loads.map(l=>l.size)),mode={...dirs},eps=1e-9*scale*size;
 const U=P.reactions(s,res).values.map((u,j)=>{const r=res.reactions.find(q=>q.i===u.i);return {...u,j,c:HOLD[j],v:u.f?r.x*u.d[0]+r.y*u.d[1]:r.m};});
 const sign=u=>mode[u.name]===-1?-1:1,truth=u=>{const v=u.v*sign(u);return Math.abs(v)<eps?0:v;};
 const carried=new Set(),result=raw=>{const q=raw.match(/\d+(?:[.,]\d+)?/g);return q&&+q.at(-1).replace(',','.');};
 const own=new Map(),bent=[],moduli=[],seen=new Set(),off=u=>own.has(u.j)&&Math.abs(own.get(u.j).v-truth(u))>Math.max(own.get(u.j).half,.02*Math.abs(truth(u)))+eps;
 // How far the line being read is from the truth (t) or from the student's own earlier values (m), as a share of its largest
 // term. A line within 2 % is never called wrong, and one more than 2 % off the truth is never confirmed.
 let gap={t:Infinity,m:Infinity};
 const share=(diff,...sizes)=>{const big=Math.max(0,...sizes.map(Math.abs));return Math.abs(diff)<=eps?0:big>eps?Math.abs(diff)/big:Infinity;};
 const terms=t=>t.t==='par'?terms(t.a):t.t==='add'||t.t==='sub'?[...terms(t.a),...terms(t.b)]:t.t==='neg'?terms(t.a):[t];
 const sizes=(t,env)=>{
  if(t.t==='par')return sizes(t.a,env);
  if(t.t==='add'||t.t==='sub')return [...sizes(t.a,env),...sizes(t.b,env)];
  if(t.t==='neg')return sizes(t.a,env);
  if(t.t==='div'){const d=I.compile(t.b)(env);return sizes(t.a,env).map(v=>v/d);}
  if(t.t==='mul'){const a=sizes(t.a,env),b=sizes(t.b,env);if(a.length*b.length<=64)return a.flatMap(x=>b.map(y=>x*y));}
  return [I.compile(t)(env)];
 },largestTerm=(trees,env)=>Math.max(0,...trees.flatMap(q=>sizes(q,env)).map(v=>Math.abs(v)||0));
 // half a unit of a result typed as a bare number; a difference it explains is none
 const lastHalf=t=>{while(t.t==='neg')t=t.a;return t.t==='num'?half(t.s):0;},beyond=(diff,h)=>Math.abs(diff)<=h*(1+1e-6)+eps?0:Math.abs(diff);
 // Which earlier value a line rests on. `from` lists [name, line]; the line to correct first is the first wrong one.
 const listing=l=>l.length>1?l.slice(0,-1).join(', ')+' i '+l.at(-1):l[0];
 const origin=from=>{const l=[...new Map(from.map(q=>[q[0],q])).values()].sort((a,b)=>a[1]-b[1]),first=Math.min(out.first??Infinity,l[0][1])+1;return {text:listing(l.map(q=>q[0]+' iz '+(q[1]+1)+'. retka')),many:l.length>1,first};};
 // nothing is known to be wrong: the lines it rests on were not judged
 const unjudged=l=>l?.state==='unknown'||l?.state==='ok'&&!l.after,unsure=from=>from.length?from.every(q=>unjudged(out.lines[q[1]])):out.first===null,UNSURE='Redak ovisi o ranijem retku koji ne mogu provjeriti.';
 const carry=from=>{if(unsure(from))return unknown(UNSURE);if(!from.length)return {state:'ok',after:true,text:'Račun je dosljedan, ali slijedi iz ranijeg retka koji nije točan. Ispravi najprije '+((out.first??0)+1)+'. redak.'};const o=origin(from);return {state:'ok',after:true,text:'Račun je dosljedan, ali koristi '+o.text+', a '+(o.many?'te vrijednosti nisu točne':'ta vrijednost nije točna')+'. Ispravi najprije '+o.first+'. redak.'};};
 const waits=from=>{if(unsure(from))return unknown(UNSURE);const o=origin(from);return unknown('Redak ovisi o '+(o.many?'vrijednostima ':'vrijednosti ')+o.text+', a '+(o.many?'te vrijednosti nisu točne':'ta vrijednost nije točna')+'. Ispravi najprije '+o.first+'. redak, pa provjeri ponovno.',{waits:true});};
 const wrongs=(pick=()=>true)=>U.filter((u,j)=>off(u)&&pick(u,j)).map(u=>[u.name,own.get(u.j).i]);
 // a number of two digits or more that is one of the reactions rounded, and is not itself a load or a length
 const digits=x=>x.replace('.','').replace(/^0+/,'').length;
 // the numbers of the task: sizes, places of the nodes and loads, middles of the distributed ones, and the distances between them
 const exact=(()=>{
  const at=M.members.flatMap((m,i)=>{const a=M.nodes[m.a],from=a.x-Math.min(...M.nodes.map(n=>n.x)),here=[0,m.L,...s.loads.flatMap(l=>l.i!==i?[]:l.k==='q'?[l.d1,l.d2,(l.d1+l.d2)/2]:l.at==='m'?[l.d]:[])];return [...here,...here.map(q=>q+from)];});
  // and the exact sines and cosines of the inclined loads
  const turns=s.loads.flatMap(l=>l.k==='F'?[l.g,l.g+90].map(g=>Math.abs(Math.cos(g*Math.PI/180))):[]).filter(v=>Math.abs(v*2-Math.round(v*2))<1e-9);
  return [...turns,...at,...at.flatMap(a=>at.map(b=>Math.abs(a-b))),...loads.map(l=>l.size),...s.loads.flatMap(l=>[l.v,l.q1,l.q2].filter(Number.isFinite).map(Math.abs))];
 })(),given=x=>exact.some(q=>Math.abs(q-x)<1e-9);
 const near=x=>digits(x)>1&&!given(+x)&&U.some(u=>{const d=Math.abs(Math.abs(u.v)-+x);return d>eps&&d<=half(x)+1e-9;});
 // a decimal with two digits or more may be rounded, and so may a shorter one that repeats an earlier inexact result
 const rounded=x=>(x.split('.')[1]||'').length>1||seen.has(x)||near(x);
 // Second reading of a line that would be wrong: a number that is not of the task may be a rounded result (a product, a sum,
 // a quotient), good to half a unit in its last digit
 let loose=false;
 const soft=x=>loose&&!given(+x)&&(x.includes('.')||digits(x)>2);
 // the typed result when it is a whole number without a decimal part
 const whole=t=>{while(t.t==='neg')t=t.a;return t.t==='num'&&!t.s.includes('.')?t.s:null;};
 const used=new Set(),declared=new Map(),turned=new Map(U.map(u=>[u.name,u.name+' '+(!u.f?'↻':Math.abs(u.d[1])>=Math.abs(u.d[0])?(u.d[1]>0?'prema dolje':'prema gore'):u.d[0]>0?'prema lijevo':'prema desno')]));
 // spellings: A_x, Ax, and R_A or F_A for the only reaction force in a node
 const names=U.flatMap(u=>{const [p,q]=u.name.split('_'),one=u.f&&U.filter(w=>w.i===u.i&&w.f).length===1,L=N.letter(u.i);return [[u.name,u],[p+q,u],...(one?[['R_'+L,u],['R'+L,u],['F_'+L,u]]:[])];}).sort((a,b)=>b[0].length-a[0].length);
 const encode=t=>{for(const [n,u] of names){if(!u.c)stop('Previše je reakcija za provjeru.');t=t.replace(new RegExp('(?<![A-Za-z_])'+n+'(?![A-Za-z0-9_(])','g'),' '+u.c+' ');}return t;};
 const listed='Reakcije su: '+U.map(u=>u.name).join(', ')+'.';
 // sin 60 is meant in degrees: a plain number above 2π, without π or a letter, is no angle in radians
 const symbolic=t=>t.t==='sym'||kids(t).some(symbolic);
 // So is a smaller number that is an angle of a load in this task (cos 5 with a load at 5°).
 const angles=s.loads.flatMap(l=>{if(!Number.isFinite(l.g))return [];const g=Math.abs(l.g)%180;return [g,180-g,Math.abs(90-g)];}).filter(v=>v>=1);
 const inDegrees=v=>v>2*Math.PI||angles.some(w=>Math.abs(w-v)<1e-9);
 const degrees=t=>{
  if(t.t==='fn'&&['sin','cos','tan','cot'].includes(t.n)&&!symbolic(t.a[0])&&inDegrees(Math.abs(I.compile(t.a[0])({}))))return {...t,a:[{t:'div',a:{t:'mul',a:t.a[0],b:{t:'sym',n:'π'}},b:{t:'num',s:'180'}}]};
  if(t.t==='fn')return {...t,a:t.a.map(degrees)};
  const o={...t};for(const k of ['a','b'])if(o[k])o[k]=degrees(o[k]);return o;
 };
 const read=(t,free=[])=>{
  if(/(?<![A-Za-z_])e(?![A-Za-z_])/.test(t))stop('Slovo „e” ne prepoznajem. '+listed);
  if(new RegExp('['+HOLD+']').test(t))stop('Grčka slova ovdje ne prepoznajem. '+listed);
  let q;try{q=degrees(I.parse(encode(t)));}catch(e){if(e instanceof I.MathError)stop(e.message);throw e;}
  if(count(q)>300)stop('Redak je predug za provjeru.');
  for(const n of I.symbols(q)){const u=U.find(u=>u.c===n);if(u){used.add(u.name);mentioned.add(u.name);}else if(!free.includes(n))stop('Slovo „'+n+'” ne prepoznajem. '+listed);}return q;
 };

 // ---- equations ----
 const all={members:new Set(M.members.keys()),nodes:new Set(M.nodes.keys())},inside=(g,l)=>l.member!==undefined?g.members.has(l.member):g.nodes.has(l.node);
 const cross=(o,p,d)=>(p.x-o.x)*d[1]-(p.y-o.y)*d[0];
 const force=k=>({label:'ΣF_'+'xy'[k],a:U.map(u=>u.d[k]),l:loads.map(l=>({l,v:k?l.fy:l.fx}))});
 const moment=(o,g)=>({label:'ΣM_'+N.letter(o),a:U.map(u=>g.nodes.has(u.i)?u.f?cross(M.nodes[o],M.nodes[u.i],u.d):1:0),l:loads.filter(l=>inside(g,l)).map(l=>({l,v:l.m||cross(M.nodes[o],l,[l.fx,l.fy])}))});
 const rows=[force(0),force(1),...M.nodes.flatMap((n,o)=>{if(!n.ends)return [];const g=P.partsAt(M,o);return [moment(o,all),...(g.length>1?g.map(q=>moment(o,q)):[])];})];
 // coefficients of the reactions and the constant, each with its rounding room
 function linear(t){
  const f=measured(t,x=>rounded(x)||soft(x)),at=o=>f(Object.fromEntries(U.map((u,j)=>[u.c,o[j]||0]))),z=at({}),in_=I.symbols(t),has=U.map(u=>in_.has(u.c));
  const c=U.map((u,j)=>{const q=at({[j]:1});return {v:q.v-z.v,tol:has[j]?Math.max(0,q.tol-z.tol):0};}),e=U.map((_,j)=>2+j*.7),w=at(e);
  if(![z.v,w.v,...c.map(q=>q.v)].every(Number.isFinite))stop('Izraz ondje nije definiran.');
  if(Math.abs(w.v-z.v-c.reduce((a,q,j)=>a+q.v*e[j],0))>1e-7*(1+Math.abs(w.v)))stop('Jednadžba ravnoteže mora biti linearna u reakcijama.');
  return {c,k:z,has};
 }
 // Is the typed equation row r up to a factor, when the reactions that are not written stand as numbers from `value`?
 function equals(e,r,value,change={}){
  const a=r.a.map((v,j)=>v*sign(U[j])*(change.flip===j?-1:1));
  let k=r.l.reduce((q,x,i)=>q+x.v*(change.load?.[0]===i?change.load[1]:1),0),room=0;
  a.forEach((v,j)=>{if(!e.has[j]&&change.drop!==j){const w=value(U[j]);k+=v*w.v;room+=Math.abs(v)*w.tol;}});
  const main=e.has.reduce((m,h,j)=>h&&Math.abs(a[j])>1e-9&&(m<0||Math.abs(a[j])>Math.abs(a[m]))?j:m,-1);if(main<0)return null;
  const q=e.c[main].v/a[main];if(Math.abs(q)<1e-9)return null;const loose=e.c[main].tol/Math.abs(a[main]),Q=Math.abs(q);
  const miss=a.flatMap((v,j)=>e.has[j]&&Math.abs(e.c[j].v-q*v)>e.c[j].tol+loose*Math.abs(v)+1e-9*size*Q?[j]:[]),d=Math.abs(e.k.v-q*k),rest=d>e.k.tol+loose*Math.abs(k)+room*Q+eps*Q;
  return {same:!miss.length&&!rest,miss,rest,round:d>10*eps*Q,by:Q};
 }
 const real=u=>({v:truth(u),tol:0}),mine=u=>own.get(u.j)||real(u),equations=[];
 // Does every moment or force written as a number (a product, or already multiplied out) stand for a load, or a sum of
 // loads, of the equation? Rounded numbers elsewhere in the line could otherwise hide a wrong load.
 function matchesLoads(e,t,pool,by){
  const sums=pool.flatMap(r=>[...r.l.map(x=>x.v),...r.a.flatMap((v,j)=>e.has[j]||!v?[]:[v*truth(U[j]),v*sign(U[j])*mine(U[j]).v])].reduce((a,x)=>a.length>64?[...a,x]:[...a,...a.map(q=>q+x),x],[])).map(Math.abs);
  const product=q=>q.t==='mul'||q.t==='div'||q.t==='pow';
  return terms(t).every(q=>{if(!(product(q)||q.t==='num')||I.symbols(q).size)return true;const w=Math.abs(I.compile(q)({}))/by;return w<=eps||sums.some(v=>Math.abs(v-w)<=Math.max(.02*v,lastHalf(q)/by)+eps);});
 }
 function equation(label,t){
  const e=linear(t),pool=label?rows.filter(r=>r.label===label):rows,save=state=>{equations.push({e,state,i:out.lines.length});};
  if(!pool.length)return unknown('Čvora '+label.slice(3)+' nema na konstrukciji.');
  const left=U.reduce((a,u,j)=>({v:a.v+e.c[j].v*truth(u),tol:a.tol+e.c[j].tol*Math.abs(truth(u))}),e.k),fits=Math.abs(left.v)<=left.tol+eps*Math.max(1e-3,...e.c.map(q=>Math.abs(q.v)));
  const env=value=>Object.fromEntries(U.map(u=>[u.c,value(u)])),residual=value=>{const v=U.reduce((a,u,j)=>a+e.c[j].v*value(u),e.k.v);return share(v,largestTerm([t],env(value)));};
  gap={t:residual(truth),m:residual(u=>mine(u).v)};
  if(!e.has.some(Boolean)){
   gap.t=gap.m=share(beyond(e.k.v,Math.max(lastHalf(t.a),lastHalf(t.b))),largestTerm([t],{}));
   if(fits)return ok('Zbroj je 0.',{proof:'Provjeren je samo račun u retku.'});
   return U.some(off)?waits(wrongs()):bad('arithmetic','Zbroj u ovom retku nije 0.',{counter:'Lijeva strana iznosi '+num(e.k.v)+'.'});
  }
  const hit=pool.map(r=>equals(e,r,real)).find(q=>q?.same);
  // also when the sum comes out exactly: a rounded term can make up for a wrong load
  const offTerm=()=>terms(t).some(q=>q.t==='num'&&+q.s&&!pool.some(r=>r.l.some(x=>Math.abs(Math.abs(x.v)*hit.by-+q.s)<1e-6*(1+ +q.s))));
  if(hit){save('ok');if((hit.round||offTerm())&&!matchesLoads(e,t,pool,hit.by))return unknown(NEAR,{rounding:true});return ok(label?'Jednadžba je točna.':'Ovo je jednadžba ravnoteže.',{proof:hit.round?ROUND:EXACT});}
  if(pool.some(r=>equals(e,r,mine)?.same)){save('own');return carry(wrongs((u,j)=>pool.some(r=>Math.abs(r.a[j])>1e-9)));}
  if(fits){save('ok');return unknown('Točne reakcije zadovoljavaju ovu jednadžbu, ali '+(label?'ona nije '+label+' = 0.':'ne prepoznajem o kojoj je jednadžbi ravnoteže riječ.'),{fits:true});}
  save('bad');
  const found=new Set();
  if(label)for(const r of pool){
   U.forEach((_,j)=>{if(e.has[j]&&equals(e,r,mine,{flip:j})?.same)found.add('direction');if(!e.has[j]&&!own.has(j)&&Math.abs(r.a[j]*truth(U[j]))>eps&&equals(e,r,mine,{drop:j})?.same)found.add('support');});
   r.l.forEach((x,i)=>{if(Math.abs(x.v)<=eps)return;for(const [k,name] of [[-1,'loadsign'],[0,'missing'],...(x.l.text&&label[1]==='M'?[[2,'resultant']]:[])])if(equals(e,r,mine,{load:[i,k]})?.same)found.add(name);});
   const q=equals(e,r,mine);if(q&&!q.rest&&q.miss.length===1&&e.has.filter(Boolean).length>1&&label[1]==='M')found.add('arm');
   if(q&&q.rest&&!q.miss.length&&e.has.filter(Boolean).length>1)found.add('loads');
  }
  if(found.size>1)found.delete('loads');
  // with one unknown and one load, a turned reaction and a turned load give the same equation; both are signs
  if(found.size===2&&found.has('direction')&&found.has('loadsign'))found.delete('loadsign');
  return bad(found.size===1?[...found][0]:'other',label?'Jednadžba '+label+' = 0 nije točna.':'Ovo nije jednadžba ravnoteže ove konstrukcije.',{counter:'Uz točne reakcije lijeva strana iznosi '+num(left.v)+', a ne 0.'});
 }

 // ---- reactions ----
 const typed=(t,env,about)=>{const q=measured(t,x=>about||x.includes('.')&&(!given(+x)||lastHalf(t)>0)||seen.has(x)||near(x)||soft(x))(env);if(!Number.isFinite(q.v))stop('Izraz ondje nije definiran.');return q;};
 const literals=t=>t.t==='num'?[+t.s]:kids(t).flatMap(literals);
 function reaction(u,parts,about){
  const T=truth(u),env=Object.fromEntries(U.map(q=>[q.c,mine(q).v])),before=new Map(own),wrong=U.some(q=>q!==u&&off(q));let v=null,split=null;
  for(const t of parts){
   const q=typed(t,env,about);for(const [j,w] of before)if(I.symbols(t).has(U[j].c))q.tol+=Math.abs(typed(t,{...env,[U[j].c]:w.v+1},about).v-q.v)*w.tol;
   for(const n of literals(t))for(const [j,w] of before)if(j!==u.j&&Math.abs(Math.abs(w.v)-n)<1e-9&&Math.abs(w.v-truth(U[j]))>eps){q.tol+=w.tol;break;}
   const nearly=t===parts.at(-1)&&whole(t)!==null&&v&&Math.abs(q.v-v.v)<=.5+v.tol+eps; // 55,7/7 = 8
   if(v&&Math.abs(q.v-v.v)>q.tol+v.tol+eps&&!nearly)split||=[v.v,q.v];
   else if(v&&Math.abs(v.v-T)<=v.tol+eps)q.tol=Math.max(q.tol,v.tol); // a result worked out from rounded numbers keeps their room
   v=q;
  }
  let last=parts.at(-1);while(last.t==='neg')last=last.a;if(last.t==='num'&&last.s.includes('.')&&Math.abs(v.v-T)>eps)seen.add(last.s);
  const int=whole(parts.at(-1)),off1=Math.abs(v.v-T),short=int!==null&&off1>v.tol+eps&&off1<=.5+eps,h=lastHalf(parts.at(-1));
  if(short){v={...v,tol:.5};seen.add(int);}
  own.set(u.j,{...v,half:h,i:out.lines.length});
  const big=Math.max(Math.abs(v.v),Math.abs(T),largestTerm(parts,env)),near1=share(beyond(off1,h),big);
  gap.t=split?Math.max(near1,share(split[0]-split[1],big)):near1;
  if(split)return bad('arithmetic','Dvije strane ovog retka nisu jednake.',{counter:num(split[0])+' nije jednako '+num(split[1])+'.'});
  if(short&&digits(int)<2)return unknown(ONE,{rounding:true});
  if(Math.abs(v.v-T)<=v.tol+eps)return ok('Vrijednost je točna.',{proof:Math.abs(v.v-T)>10*eps?ROUND:EXACT,warn:wrong?[EARLIER]:[]});
  // does it solve one of the equations above, with the student's other values?
  const from=equations.filter(q=>q.e.has[u.j]&&q.e.has.every((h,j)=>!h||j===u.j||before.has(j))).map(({e,state,i})=>{
   let k=e.k.v,room=e.k.tol+e.c[u.j].tol*Math.abs(v.v);for(const [j,w] of before)if(j!==u.j&&e.has[j]){k+=e.c[j].v*w.v;room+=Math.abs(e.c[j].v)*w.tol+e.c[j].tol*Math.abs(w.v);}
   const a=e.c[u.j].v;if(!split)gap.m=Math.min(gap.m,share(a*v.v+k,a*v.v,k));return {state,i,same:Math.abs(a*v.v+k)<=Math.abs(a)*v.tol+room+eps};});
  const good=from.filter(q=>q.same);
  const accepted=good.some(q=>q.state==='ok')&&!wrong;
  if(good.length)return accepted?ok('Vrijednost je točna do na zaokruživanje iz prethodnih redaka.',{proof:ROUND}):carry(wrongs(q=>q!==u));
  // no equation above, but in balance with the student's other values
  if(wrong){
   const same=!from.length&&rows.some(r=>r.a[u.j]&&r.a.every((k,j)=>!k||own.has(j))&&r.a.some((k,j)=>k&&j!==u.j&&off(U[j]))&&(()=>{let k=r.l.reduce((q,x)=>q+x.v,0),room=eps;r.a.forEach((c,j)=>{if(c){const w=own.get(j);k+=c*sign(U[j])*w.v;room+=Math.abs(c)*w.tol;}});return Math.abs(k)<=room;})());
   const rest=wrongs(q=>q!==u);return same?carry(rest):waits(rest);
  }
  if(Math.abs(v.v+T)<=v.tol+eps)return bad('direction','Iznos je dobar, ali predznak odgovara suprotnom smjeru.');
  return from.length?bad('solve','Vrijednost ne zadovoljava jednadžbu iz '+(from.at(-1).i+1)+'. retka.'):bad('value','Vrijednost nije u ravnoteži s opterećenjem.',{counter:'Točna je vrijednost '+(T>v.v?'veća.':'manja.')});
 }

 // ---- internal forces: x from the start of the bar, or along a straight beam made of several bars ----
 const chain=(()=>{
  const l=M.members.map((m,k)=>({m,k})).sort((a,b)=>M.nodes[a.m.a].x-M.nodes[b.m.a].x);if(l.some(({m})=>Math.abs(m.s)>1e-9||m.c<0))return null;
  const from=M.nodes[l[0].m.a],q=[];let x=from.x;
  for(const {m,k} of l){const a=M.nodes[m.a];if(Math.abs(a.x-x)>1e-6||Math.abs(a.y-from.y)>1e-6)return null;q.push({k,x0:x-from.x});x+=m.L;}
  return q;
 })();
 let shown=res.members;
 const pieces=(key,places)=>places.flatMap(({k,x0,turn})=>{const L=M.members[k].L;return shown[k].pieces.filter(p=>p.x1-p.x0>1e-9).map(p=>({x0:turn?L-p.x1:x0+p.x0,x1:turn?L-p.x0:x0+p.x1,at:x=>N.value(p[key],(turn?L-x:x-x0)-p.x0)}));});
 const later=()=>U.some(off)?waits(wrongs()):null;
 // Diagrams of a straight beam with other reactions than the true ones (`value` gives them, or null), from the left and from the right
 const shifted=(value=u=>off(u)?own.get(u.j).v:null)=>{
  if(!chain)return [];const x0=M.nodes[M.members[chain[0].k].a].x;
  const d=U.flatMap(u=>{const v=value(u);if(v===null)return [];const by=(v-truth(u))*sign(u);return Math.abs(by)<=eps?[]:[{u,x:M.nodes[u.i].x-x0,f:u.f?u.d.map(q=>q*by):[0,0],m:u.f?0:by}];});
  if(!d.length)return [];
  const end=Math.max(...chain.map(q=>q.x0+M.members[q.k].L));
  return [1,-1].map(side=>{const touched=d.filter(c=>side>0?c.x<end-1e-9:c.x>1e-9),from=touched.filter(c=>own.has(c.u.j)).map(c=>[c.u.name,own.get(c.u.j).i]),members=res.members.slice();for(const {k,x0:from} of chain)members[k]={...members[k],pieces:members[k].pieces.map(p=>{
   const at=from+p.x0,q={...p,N:[...p.N],V:[...p.V],M:[...p.M]},add=(l,i,v)=>{while(l.length<=i)l.push(0);l[i]+=v;};
   for(const c of d)if(side>0?c.x<=at+1e-9:c.x>=from+p.x1-1e-9){add(q.N,0,-side*c.f[0]);add(q.V,0,side*c.f[1]);add(q.M,0,side*(c.f[1]*(at-c.x)-c.m));add(q.M,1,side*c.f[1]);}
   return q;})};return {members,from,touched:touched.length};}).filter(q=>q.touched);
 };
 // Reactions rounded as a student would carry them on: as written above, to one decimal or to three digits
 const roundings=()=>[u=>own.has(u.j)&&!off(u)?own.get(u.j).v:null,u=>Math.round(truth(u)*10)/10,u=>+truth(u).toPrecision(3)].flatMap(q=>shifted(q));
 const flipped='Iznos je dobar, a predznak suprotan od dogovora u studiju: N > 0 je vlak, M > 0 vlak na donjoj strani, a V = dM/dx. Ako tvoj predmet koristi drugi dogovor, redak je u redu.';
 // a line that is not right may still follow from the student's own reactions
 function internal(...a){
  const v=diagram(...a);if(v.state==='ok')return v;
  const holds=l=>{shown=l.members;const w=diagram(...a);shown=res.members;return w;};
  let other=null; // rounded reactions and the other sign convention together: M(2) = -17,2
  for(const l of roundings()){const w=holds(l);if(w.state==='ok')return {...w,proof:ROUND};if(w.text===flipped)other=w;}
  for(const l of shifted())if(l.from.length&&holds(l).state==='ok')return carry(l.from);
  return other||v;
 }
 // In a moment at x = a the number before a² or (a − d)² is half of a uniform load, to within 2 % or its own rounding
 function halfLoads(parts,env,a){
  const q=s.loads.filter(l=>l.k==='q');if(!q.length||q.some(l=>l.q1!==l.q2))return true;
  const halves=q.reduce((sum,l)=>[...sum,...sum.map(v=>v+l.q1/2),l.q1/2],[]).slice(0,64).map(Math.abs),arms=[a,...q.flatMap(l=>[a-l.d1,a-l.d2])].map(Math.abs).filter(v=>v>1e-9);
  const factors=t=>t.t==='par'?factors(t.a):t.t==='mul'||t.t==='div'?[...factors(t.a),...factors(t.b)]:t.t==='neg'?factors(t.a):[t];
  return parts.flatMap(terms).every(t=>factors(t).every(f=>{
   if(f.t!=='pow'||I.compile(f.b)(env)!==2)return true;const base=Math.abs(I.compile(f.a)(env));if(!arms.some(v=>Math.abs(v-base)<1e-9))return true;
   const c=Math.abs(I.compile(t)(env))/(base*base);return halves.some(v=>Math.abs(v-c)<=Math.max(.02*v,.05)+eps);
  }));
 }
 // Could a distributed load be left out without the line showing it? Its share of the moment at x = a is within the rounding
 // It also counts as left out when a sum has no term the size of that share.
 function lostLoad(parts,a,room,env){
  if(!chain)return false;const sums=Math.max(...parts.map(t=>terms(t).length))>1?parts.flatMap(terms):[];
  const squared=t=>t.t==='pow'||kids(t).some(squared);if(parts.some(squared))return false;
  return s.loads.some(l=>{
   const x0=l.k==='q'&&chain.find(q=>q.k===l.i)?.x0;if(x0===undefined||x0===false)return false;
   const from=x0+l.d1,to=Math.min(x0+l.d2,a);if(to<=from+1e-9)return false;
   const part=Math.abs((l.q1+l.q2)/2*(to-from)*(a-(from+to)/2));return part>eps&&(part<=room*(1+1e-6)+eps||sums.length>1&&!sums.some(q=>Math.abs(Math.abs(I.compile(q)(env))-part)<=Math.max(.02*part,lastHalf(q))+eps));
  });
 }
 function diagram(key,id,arg,parts,range,about){
  const sets=[];
  if(id){
   const at=q=>M.members.findIndex(m=>N.letter(m.a)+N.letter(m.b)===q),k=at(id),r=M.members.findIndex(m=>N.letter(m.b)+N.letter(m.a)===id),i=k<0?r:k;if(i<0)return unknown('Štapa '+id+' nema na konstrukciji.');
   sets.push(pieces(key,[{k:i,x0:0,turn:k<0}]));const g=chain?.find(q=>q.k===i);if(g?.x0)sets.push(pieces(key,[g]));
  }else if(chain)sets.push(pieces(key,chain));
  else return unknown('Napiši i štap, na primjer '+key+'_'+N.letter(M.members[0].a)+N.letter(M.members[0].b)+'('+arg+').');
  const env=Object.fromEntries(U.map(q=>[q.c,truth(q)])),big=10*Math.max(eps,res.scale*1e-9),place=arg==='x'?null:I.compile(read(arg))(env),f=parts.map(t=>measured(t,x=>about||(arg==='x'?soft(x)||rounded(x):Math.abs(+x-place)>1e-9&&(soft(x)||x.includes('.')&&!given(+x)))));
  // every side of the chain must be the value; one that repeats the side before keeps that side's rounding room
  const agree=(p,x,k=1,at=x)=>{let last=null;return f.every((g,i)=>{
   const q=g({...env,x:at}),int=arg!=='x'&&i===f.length-1?whole(parts[i]):null;
   if(last&&Math.abs(q.v-last.v)<=q.tol+last.tol+big)q.tol=Math.max(q.tol,last.tol);
   if(int!==null&&digits(int)>1)q.tol=Math.max(q.tol,.5);
   last=q;return Math.abs(q.v-k*p.at(x))<=q.tol+big;});};
  // the distance from the diagram of this piece, against the largest term of the line at these places
  // a moment typed as a bare number shows no terms: those are the reactions left of the section times their arms
  const bare=t=>t.t==='num'||t.t==='neg'&&bare(t.a);
  const made=x=>key!=='M'||id||!chain||!parts.every(bare)?0:Math.max(0,...U.map(u=>{const arm=x-(M.nodes[u.i].x-M.nodes[M.members[chain[0].k].a].x);return arm<-1e-9?0:Math.abs(u.v)*(u.f?arm*Math.abs(u.d[1]):1);}));
  const measure=(p,xs,h=0)=>{
   let diff=[0,0],size=0,across=0;
   for(const x of xs){const e={...env,x},v=p.at(x);size=Math.max(size,Math.abs(v),largestTerm(parts,e));across=Math.max(across,made(x));f.forEach((g,i)=>{const q=g(e).v;[1,-1].forEach((k,j)=>diff[j]=Math.max(diff[j],beyond(q-k*v,i===f.length-1?h:0)));});}
   const way=shown===res.members?'t':'m';gap[way]=Math.min(gap[way],share(Math.min(...diff),size,across));if(way==='t')gap.s=Math.min(gap.s,share(Math.min(...diff),size));
  };
  if(arg!=='x'){
   const a=place;if(!Number.isFinite(a))stop('Mjesto presjeka nije broj.');
   const here=sets.flatMap(l=>l.filter(p=>a>=p.x0-1e-6&&a<=p.x1+1e-6)),x=p=>Math.min(p.x1,Math.max(p.x0,a));if(!here.length)return unknown('Presjek x = '+num(a)+' nije na štapu.');
   for(const p of here)measure(p,[x(p)],lastHalf(parts.at(-1)));
   const hit=here.filter(p=>agree(p,x(p)));
   const room=Math.max(lastHalf(parts.at(-1)),...f.map(g=>g({...env,x:a}).tol));
   if(hit.length&&(!halfLoads(parts,env,a)||key==='M'&&!id&&here.some(p=>Math.abs(f[0]({...env,x:a}).v-p.at(x(p)))>big)&&lostLoad(parts,a,room,env)))return unknown(NEAR,{rounding:true});
   if(hit.length)return ok('Vrijednost je točna.',{proof:EXACT,warn:here.some(p=>Math.abs(p.at(x(p))-hit[0].at(x(hit[0])))>big)&&sets.length===1?['Na tom mjestu dijagram ima skok. Vrijednost vrijedi s jedne strane.']:[]});
   if(here.some(p=>agree(p,x(p),-1)))return unknown(flipped);
   return later()||bad('field','Vrijednost u tom presjeku nije točna.');
  }
  const X=p=>Array.from({length:7},(_,i)=>p.x0+(p.x1-p.x0)*(i+.5)/7),[lo,hi]=range||[-Infinity,Infinity];
  for(const l of sets)for(const p of l)if(p.x1>lo+1e-6&&p.x0<hi-1e-6)measure(p,X({x0:Math.max(lo,p.x0),x1:Math.min(hi,p.x1)}));
  const match=k=>{for(const l of sets){const part=l.filter(p=>p.x1>lo+1e-6&&p.x0<hi-1e-6),good=part.filter(p=>X({x0:Math.max(lo,p.x0),x1:Math.min(hi,p.x1)}).every(x=>agree(p,x,k)));if(good.length&&(!range||good.length===part.length))return good;}return null;};
  const hit=match(1);if(hit)return ok('Izraz je točan za '+num(Math.max(lo,hit[0].x0))+' ≤ x ≤ '+num(Math.min(hi,hit.at(-1).x1))+' m.',{proof:EXACT});
  if(match(-1))return unknown(flipped);
  // measured from the other end, or from the start of the field
  if(parts.some(t=>I.symbols(t).has('x'))&&sets.some(l=>l.some(p=>[x=>Math.max(...l.map(q=>q.x1))-x,x=>x-p.x0,x=>p.x1-x].some(g=>[1,-1].some(k=>X(p).every(x=>agree(p,x,k,g(x))))))))return unknown('Izraz je točan ako se x mjeri od drugog mjesta. Ovdje se x mjeri od početka štapa ili grede.');
  return later()||bad('field','Izraz nije točan ni u jednom polju'+(range?' iz zadanog raspona.':'.'));
 }
 function peak(parts,about){
  const env=Object.fromEntries(U.map(u=>[u.c,truth(u)])),q=parts.map(p=>typed(p,env,about));
  const int=whole(parts.at(-1));if(int!==null&&digits(int)>1)q.at(-1).tol=Math.max(q.at(-1).tol,.5);
  const extremes=l=>{const e=l.map(m=>N.extremes(m,'M'));return [Math.max(...e.map(q=>q.max.v)),Math.min(...e.map(q=>q.min.v))].filter((w,_,a)=>Math.abs(w)>eps||a.every(z=>Math.abs(z)<=eps));};
  const hits=(l,room=0)=>{const v=extremes(l);return q.every(p=>v.some(w=>Math.abs(Math.abs(w)-Math.abs(p.v))<=Math.max(p.tol,room)+eps));};
  const right=hits(res.members)||roundings().some(l=>hits(l.members));
  const against=l=>Math.min(...extremes(l).map(w=>share(Math.max(...q.map((p,i)=>beyond(Math.abs(p.v)-Math.abs(w),i===q.length-1?lastHalf(parts[i]):0))),w,largestTerm(parts,env))));
  gap={t:against(res.members),m:Math.min(Infinity,...shifted().map(l=>against(l.members)))};
  bent.push({v:Math.abs(q.at(-1).v),tol:q.at(-1).tol,i:out.lines.length,right:right||gap.t<=LIMIT,name:'M_max'});
  return right?ok('Vrijednost je točna.',{proof:EXACT}):(from=>from?carry(from):later())(shifted().find(l=>l.from.length&&hits(l.members))?.from)||bad('field','To nije najveći moment na konstrukciji.');
 }

 // ---- section, stress and deflection: values with units (N and mm inside) ----
 const UNITS=[['kNcm',1e4],['kNm',1e6],['Nmm',1],['Nm',1e3],['kN/cm2',10],['kN/m2',1e-3],['N/mm2',1],['N/cm2',.01],['GPa',1e3],['MPa',1],['kPa',1e-3],['mm4',1],['cm4',1e4],['m4',1e12],['mm3',1],['cm3',1e3],['m3',1e9],['mm2',1],['cm2',100],['m2',1e6],['kN',1e3],['mm',1],['cm',10],['N',1],['m',1e3]];
 const unit=UNITS.map(q=>q[0].replace('/','\\/')).join('|'),size1=Object.fromEntries(UNITS);
 const GROUPS={stress:['kN/cm2','kN/m2','N/mm2','N/cm2','GPa','MPa','kPa'],W:['mm3','cm3','m3'],I:['mm4','cm4','m4'],A:['mm2','cm2','m2'],w:['mm','cm','m']};
 // The parts of a chain: numbers in N and mm where every number has its unit, else a number known up to a power of ten
 function amounts(text,group){
  const t=text.replace(/([a-z])[²]/g,'$12').replace(/([a-z])[³]/g,'$13').replace(/([a-z])⁴/g,'$14').replace(/([a-z])\^([234])/g,'$1$2'),list=t.split('=').map(q=>q.trim());
  if(list.some(q=>!q))stop('Redak mora imati izraz s obje strane znaka jednakosti.');
  const end=new RegExp('^(.*?) ?('+unit+')$').exec(list.at(-1));
  if(!end||!GROUPS[group].includes(end[2]))stop('Na kraj retka napiši vrijednost s jedinicom, na primjer '+{stress:'80,8 MPa',W:'557 cm³',I:'8356 cm⁴',A:'53,8 cm²',w:'9,6 mm'}[group]+'.');
  let letters=false;
  const out=list.flatMap((q,i)=>{
   const last=i===list.length-1,plain=(last?end[1]:q).replace(new RegExp('(^|[^\\d.,^])(\\d+(?:[.,]\\d+)?) ?('+unit+')(?![A-Za-z0-9])','g'),(m,a,n,u)=>last?m:a+'('+n+'*'+(size1[u]<1?'(1/'+1/size1[u]+')':size1[u])+')');
   const rest=plain.replace(new RegExp('(^|[^A-Za-z])(?:'+unit+')(?![A-Za-z0-9])','g'),'$1'),clean=last||rest===plain&&plain!==q;
   if(/[A-Za-zσ]/.test(rest.replace(/sqrt|sin|cos|π/g,''))){letters=true;return [];}
   const v=typed(read(rest),{},true),k=last?size1[end[2]]:1;return [{v:v.v*k,tol:v.tol*k,clean}];
  });
  return {list:out,last:out.at(-1),letters};
 }
 const LOOSE=.005,ten=(a,b)=>{const k=Math.round(Math.log10(Math.abs(a/b)));return {k,v:a/10**k};};
 const alike=(q,t)=>Math.abs(Math.abs(q.v)-Math.abs(t))<=q.tol+LOOSE*Math.abs(t)+1e-9;
 // `marks` are other right values; `mine` gives [[value,[name,line]]] that follow from the student's own earlier values
 function amount(text,group,truth,kind,{mine=[],earlier=[],note=''}={}){
  const {list,last,letters}=amounts(text,group),warn=letters?['Dio s općim slovima nije provjeren, samo brojevi.']:[];
  gap={t:share(Math.abs(last.v)-Math.abs(truth),truth,last.v),m:Math.min(Infinity,...mine.map(([v])=>share(Math.abs(last.v)-Math.abs(v),v,last.v)))};
  for(const q of list.slice(0,-1)){
   if(!last.v||!q.v){if(Math.abs(last.v)>last.tol||Math.abs(q.v)>q.tol)return bad('arithmetic','Dvije strane ovog retka nisu jednake.');continue;}
   const near=(v,k=1)=>Math.abs(Math.abs(v)-Math.abs(last.v))<=q.tol*k+last.tol+LOOSE*Math.abs(last.v),t=ten(q.v,last.v);
   if(q.clean?near(q.v):near(t.v,10**-t.k))continue;
   gap.t=gap.m=Math.max(gap.t,share((q.clean?Math.abs(q.v):Math.abs(t.v))-Math.abs(last.v),last.v));
   return q.clean&&near(t.v,10**-t.k)?bad('units','Dvije strane ovog retka razlikuju se za potenciju broja 10.'):bad('arithmetic','Dvije strane ovog retka nisu jednake.');
  }
  const close=Math.abs(Math.abs(last.v)-Math.abs(truth))<=1e-6*Math.abs(truth);
  if(alike(last,truth))return ok('Vrijednost je točna.'+note,{proof:close?EXACT:'Jednako do na zaokruživanje (do 0,5 %).',warn});
  const from=mine.find(([v])=>alike(last,v));if(from)return carry(from[1]);
  if(earlier.length)return waits(earlier);
  if(last.v&&truth){const t=ten(last.v,truth);if(t.k&&alike({v:t.v,tol:0},truth))return bad('units','Iznos se od točnog razlikuje samo za potenciju broja 10.');}
  return bad(kind,{data:'Vrijednost nije jednaka podatku zadanom u studiju.',modulus:'Moment otpora nije točan.',stress:'Naprezanje nije točno.',deflection:'Progib nije točan.'}[kind],{counter:truth?'Točan je iznos '+(Math.abs(truth)>Math.abs(last.v)?'veći.':'manji.'):''});
 }
 // Distances of the lower and the upper edge from the centroid: from the table profile, or from the section drawn in the studio
 const drawn=s.section&&P.section(s.section.parts);
 const edges=k=>{const m=s.members[k],p=P.PRESETS.find(q=>q.n===m.n&&q.A===m.A&&q.I===m.I);if(p)return HEIGHTS[p.n]?{b:m.I*2e4/HEIGHTS[p.n],t:m.I*2e4/HEIGHTS[p.n]}:null;return drawn&&Math.abs(drawn.Iy/1e4/m.I-1)<1e-6&&Math.abs(drawn.A/100/m.A-1)<1e-6?{b:drawn.Wb,t:drawn.Wt}:null;};
 const alike1=key=>s.members.every(m=>m[key]===s.members[0][key]);
 const noSection='Visinu presjeka ne znam, pa W i σ ne mogu provjeriti. Odaberi tablični profil ili nacrtaj presjek i prenesi ga na sve štapove.';
 function property(name,text){
  if(name==='W'){
   const e=edges(0);if(!alike1('I')||!alike1('A'))return unknown('Štapovi imaju različite presjeke, pa ne znam na koji se W odnosi.');if(!e)return unknown(noSection);
   const v=amounts(text,'W').last,t=[e.b,e.t].sort((a,b)=>Math.abs(a-Math.abs(v.v))-Math.abs(b-Math.abs(v.v)))[0],q=amount(text,'W',t,'modulus',Math.abs(e.b/e.t-1)>1e-6?{note:' Presjek ima dva momenta otpora, za donji i za gornji rub.'}:{});
   moduli.push({v:Math.abs(v.v),i:out.lines.length,right:q.state==='ok'||gap.t<=LIMIT});return q;
  }
  const key=name[0];if(!alike1(key))return unknown('Štapovi imaju različite podatke, pa ne znam na koji se redak odnosi.');
  return amount(text,key==='E'?'stress':key,s.members[0][key]*{E:1e3,I:1e4,A:100}[key],'data');
 }
 const spot=t=>{const v=I.compile(read(t.trim()))({});if(!Number.isFinite(v))stop('Mjesto presjeka nije broj.');return v;};
 const along=(x,k)=>chain.filter(q=>x>=q.x0-1e-6&&x<=q.x0+M.members[q.k].L+1e-6).map(q=>k(q.k,Math.min(M.members[q.k].L,Math.max(0,x-q.x0))));
 const both=(k,key,x)=>[N.at(res.members[k],key,x,true),N.at(res.members[k],key,x)];
 function tension(where,arg,text){
  if(res.truss)return unknown('Naprezanje od savijanja postoji samo u gredi ili okviru.');
  const e=s.members.map((_,k)=>edges(k)),small=1e-6*Math.max(1,res.scale);
  if(res.members.some(m=>{const q=N.extremes(m,'N');return Math.max(Math.abs(q.max.v),Math.abs(q.min.v))>small;}))return unknown('Uz uzdužnu silu naprezanje ima i dio N / A. Taj slučaj ovdje još ne provjeravam.');
  if(e.some(q=>!q))return unknown(noSection);
  const edge=/^d/.test(where||'')?'b':/^g/.test(where||'')?'t':null,W=k=>edge?e[k][edge]:Math.min(e[k].b,e[k].t);
  let at;
  if(arg){if(!chain)return unknown('Mjesto presjeka x postoji samo na ravnoj gredi.');const x=spot(arg);at=along(x,(k,d)=>both(k,'M',d).map(m=>[m,k])).flat();if(!at.length)return unknown('Presjek x = '+num(x)+' nije na gredi.');}
  else at=res.members.flatMap((m,k)=>{const q=N.extremes(m,'M');return [[q.max.v,k],[q.min.v,k]];}).sort((a,b)=>Math.abs(b[0])/W(b[1])-Math.abs(a[0])/W(a[1])).slice(0,1);
  const last=amounts(text,'stress').last,T=at.map(([m,k])=>m*1e6/W(k)).sort((a,b)=>Math.abs(Math.abs(a)-Math.abs(last.v))-Math.abs(Math.abs(b)-Math.abs(last.v)))[0];
  if(edge&&last.v&&alike(last,T)&&Math.sign(last.v)!==Math.sign(T)*(edge==='b'?1:-1))return unknown('Iznos je dobar, a predznak suprotan od dogovora u studiju: vlak je pozitivan, a tlak negativan.');
  const w=at.map(q=>W(q[1])),badM=bent.filter(q=>!q.right),badW=moduli.filter(q=>!q.right),from=[];
  for(const q of badM)for(const k of w)from.push([q.v*1e6/k,[[q.name,q.i]]]);
  for(const q of badW){from.push([T*w[0]/q.v,[['W',q.i]]]);for(const m of badM)from.push([m.v*1e6/q.v,[[m.name,m.i],['W',q.i]]]);}
  return amount(text,'stress',T,'stress',{mine:from,earlier:[...badM.map(q=>[q.name,q.i]),...badW.map(q=>['W',q.i]),...wrongs()]});
 }
 function sag(node,arg,text){
  if(!chain)return unknown('Progib provjeravam samo na ravnoj gredi.');
  const total=Math.max(...chain.map(q=>q.x0+M.members[q.k].L)),grid=chain.flatMap(q=>Array.from({length:801},(_,i)=>{const d=M.members[q.k].L*i/800;return [q.x0+d,N.at(res.members[q.k],'w',d)*1e3];}));
  const top=grid.reduce((a,b)=>Math.abs(b[1])>Math.abs(a[1])?b:a);let x=null;
  if(arg)x=spot(arg);else if(node){const i=M.nodes.findIndex((n,j)=>n.ends&&N.letter(j)===node);if(i<0)return unknown('Čvora '+node+' nema na konstrukciji.');x=M.nodes[i].x-M.nodes[M.members[chain[0].k].a].x;}
  const read1=v=>along(v,(k,d)=>N.at(res.members[k],'w',d)*1e3)[0],T=x===null?top[1]:read1(x);if(T===undefined)return unknown('Mjesto x = '+num(x)+' nije na gredi.');
  const v=amount(text,'w',Math.abs(T)<1e-9*Math.abs(top[1])?0:T,'deflection',{earlier:wrongs(),note:T?' Pomak je prema '+(T<0?'dolje.':'gore.'):''});
  if(v.state==='bad'&&x===null&&v.kind==='deflection'&&alike(amounts(text,'w').last,read1(total/2)))return bad('deflection','To je progib u sredini, a najveći je na drugom mjestu.');
  return v;
 }

 // The sides of a chain. Sides with letters of the student's own are left out when a side with a calculation remains.
 let partial=false;
 function chainOf(text,free=[]){
  let letters=null;const parts=text.split('=').flatMap(q=>{try{return [read(q,free)];}catch(e){if(!(e instanceof Unread))throw e;letters=e;return [];}});
  if(letters&&!parts.some(q=>q.t!=='num'&&!(q.t==='neg'&&q.a.t==='num')))throw letters;
  partial||=!!letters;return {parts,letters};
 }

 // ---- one line ----
 // m or kN that a line of the student's own defines is a letter in every line, not a unit
 const taken=['m','kN'].filter(x=>(lines||[]).some(l=>new RegExp('(?<![\\d)\\]x²³]\\s?)(?<![A-Za-z_])'+x+'\\s*=(?!=)').test(l))).map(x=>new RegExp('(?<![A-Za-z_])'+x+'(?![A-Za-z_])'));
 function judge(typedLine){
  if(taken.some(re=>re.test(typedLine)))return unknown('Slovo koje je i mjerna jedinica ne mogu provjeriti. '+listed);
  const raw=typedLine.replace(/(?<![A-Za-z_])(k?N) ?[·⋅∙] ?(m|mm|cm)(?![A-Za-z])/g,'$1$2'); // 16 kN·m is 16 kNm
  const plain=raw.replace(/[−–—]/g,'-').replace(/≈/g,'=').replace(/\s+/g,' ').trim(),of=re=>re.exec(plain);let g;
  // σ = 80,8 MPa < σ_dop = 160 MPa: only the side before the comparison is the result
  const judged=v=>{const limit=/<|>|≤|≥/.exec(g.input);return limit&&v.state==='ok'?{...v,warn:[...v.warn||[],'Usporedba s dopuštenom vrijednošću nije provjerena.']}:v;},left=x=>x.split(/[<>]=?|[≤≥]/)[0].trim();
  if((g=of(/^(E|A|I(?=[_y ]?y? ?=)|W)(?:_?(?:el|max|min|dolje|gore)|(?<=[IW])_?y(?:,?el)?)? ?= ?(.+)$/)))return judged(property(g[1],left(g[2])));
  if((g=of(/^σ(?:_?(max|dolje|gore|d|g|x))? ?(?:\(([^()=]+)\))? ?= ?(.+)$/)))return judged(tension(g[1],g[2],left(g[3])));
  if((g=of(/^[wfδ](?:_?(?:max|([A-Z]\d*)))? ?(?:\(([^()=]+)\))? ?= ?(.+)$/)))return judged(sag(g[1],g[2],left(g[3])));
  // a mark like ↺+ only says which way counts as positive; M(x = 2) is M(2)
  let t=tidy(raw).replace(/^(?:\d{1,2}\) |[⇒•] ?)/,'').replace(/^\(?\+? ?[↺↻↑↓→←] ?\+?\)? ?(?=Σ)/,'').replace(/^Σ ?/,'Σ')
   .replace(/^(Σ(?:F_?[xy]|M_?[A-Z]\d*|[XYHV])) ?\(?\+? ?[↺↻↑↓→←] ?\+?\)?(?= ?[:=])/,'$1')
   .replace(/^([NVMT](?:_?[A-Z]\d*[A-Z]\d*)? ?\() ?x ?= ?/,'$1');const about=t.includes('≈');t=t.replace(/≈/g,'=');
  const word=/^([A-Z][A-Za-z0-9_]*) ?(?:je |djeluje )?(?:prema )?(gore|dolje|desno|lijevo|↑|↓|→|←|↺|↻)$/.exec(t);
  if(word){
   const u=names.find(q=>q[0]===word[1])?.[1],w=word[2];if(!u)return unknown('Reakcije '+word[1]+' nema. '+listed);
   const y=['gore','↑'].includes(w)?1:['dolje','↓'].includes(w)?-1:0,x=['desno','→'].includes(w)?1:['lijevo','←'].includes(w)?-1:0,k=u.f?u.d[1]*y+u.d[0]*x:w==='↺'?1:w==='↻'?-1:0;
   if(!k)return unknown('Taj smjer ne odgovara reakciji '+u.name+'.');mode[u.name]=k<0?-1:1;if(!declared.has(u.name))declared.set(u.name,out.lines.length);return ok('Uzet je smjer reakcije '+u.name+'.');
  }
  // a result with an arrow says its own direction: B_y = 4 ↑
  const aimed=/^([A-Z][A-Za-z0-9_]*) ?=(.+?) ?(↑|↓|→|←|↺|↻)$/.exec(t),at=aimed&&names.find(q=>q[0]===aimed[1])?.[1];
  if(at){
   const w=aimed[3],k=at.f?at.d[1]*(w==='↑'?1:w==='↓'?-1:0)+at.d[0]*(w==='→'?1:w==='←'?-1:0):w==='↺'?1:w==='↻'?-1:0;
   if(!k)return unknown('Taj smjer ne odgovara reakciji '+at.name+'.');
   used.add(at.name);mentioned.add(at.name);const sides=aimed[2].split('=').map(q=>read(q.trim()));
   if(sides.some(q=>I.symbols(q).size))return unknown('Uz strelicu napiši samo brojeve.');
   const turn=(k<0?-1:1)*sign(at),minus=typed(sides.at(-1),{},about).v<0,v=reaction(at,turn<0?sides.map(a=>({t:'neg',a})):sides,about);
   return minus&&v.state==='bad'?unknown('Predznak minus uz strelicu nije jednoznačan. Napiši iznos sa strelicom ili vrijednost s predznakom.'):v;
  }
  // M_A: … with the reactions in it, or ending in = 0, is the sum of moments about A
  const short=/^M_?([A-Z]\d*) ?: ?(?=.*=)/.exec(t);
  if(short){
   if(!/= ?0$/.test(t)&&!names.some(([n])=>t.slice(short[0].length).includes(n)))return unknown('Jednadžbu momenata piši kao ΣM_A: … = 0.');
   t='ΣM_'+short[1]+': '+t.slice(short[0].length);
  }
  let label=null,range=null;
  if(t[0]==='Σ'){
   const sum=/^Σ(?:F_?)?(?:([xyXYHV])|M_?\(?([A-Z]\d*)\)?)(?: ?\((?:lijevo|desno|lijevi dio|desni dio|donji dio|l|d)\))? ?(?:= ?0 ?(?::|;|,|⇒|→|\.{3}| )|[:;,]|(?==)|(?=$)) ?/.exec(t);
   if(!sum)return unknown('Jednadžbu piši kao ΣM_A = 0: … = 0, ΣF_x = 0: … = 0 ili ΣF_y = 0: … = 0.');
   label=sum[2]?'ΣM_'+sum[2]:'xXH'.includes(sum[1])?'ΣF_x':'ΣF_y';t=t.slice(sum[0].length).trim();
   const nought=/= ?0/.test(sum[0]);t=nought&&t[0]==='='?'0 '+t:t.replace(/^= ?/,'');if(!t||t==='0')return unknown('Jednadžba nije dovršena.');
   if(nought&&!t.includes('=')&&/.[+-]/.test(t))t+=' = 0'; // ΣF_y = 0: 8 − 12 + 4
  }else{
   const za=/[,;]? ?(?:za|\() ?([\d.,]+) ?[≤<] ?x ?[≤<] ?([\d.,]+) ?\)?$/.exec(t);if(za){range=[1,2].map(i=>+za[i].replace(',','.'));t=t.slice(0,za.index).trim();if(!(range[0]<range[1]))return unknown('Raspon piši kao 0 ≤ x ≤ 3.');}
   const m=/^([NVMT])(?:_?([A-Z]\d*[A-Z]\d*))? ?\(([^=]+)\) ?=(.+)$/.exec(t);
   if(m){
    const arg=m[3].trim(),{parts,letters}=chainOf(m[4],arg==='x'?['x']:[]),run=list=>internal(m[1]==='T'?'V':m[1],m[2],arg,list,range,about);
    // M(x) = 8x = 16: a number after a formula in x is its value at a place the line does not name
    const inx=parts.filter(q=>I.symbols(q).has('x'));
    if(arg==='x'&&inx.length&&inx.length<parts.length){const w=run(inx);return w.state==='bad'?w:unknown('Ne znam na kojem mjestu x vrijedi broj na kraju. Napiši ga u zaseban redak, na primjer M(2) = 16.');}
    const v=run(parts);if(letters)return v;
    if(m[1]==='M'&&arg!=='x'&&(v.state==='bad'||v.after)&&gap.t>LIMIT)bent.push({v:Math.abs(typed(parts.at(-1),Object.fromEntries(U.map(u=>[u.c,truth(u)])),about).v),i:out.lines.length,right:false,name:'M('+arg+')'});return v;
   }
   const top=/^M_?\(?max\)? ?=(.+)$/i.exec(t);if(top){const {parts}=chainOf(top[1]);return peak(parts,about);}
   const rod=/^[SN]_?([A-Z]\d*)([A-Z]\d*) ?=(.+)$/.exec(t);
   if(rod){if(!res.truss)return unknown('Sile u štapovima bez mjesta presjeka postoje samo u rešetki. Za gredu i okvir piši N(x), V(x) i M(x).');
    const said=[...new Set(rod[3].match(/\((?:vlak|tlak)\)/g))],parts=rod[3].split('=').map(q=>read(q.replace(/\((?:vlak|tlak)\)/g,''))),run=list=>internal('N',rod[1]+rod[2],'0',list,null,about);
    if(!said.length)return run(parts);
    const value=typed(parts.at(-1),Object.fromEntries(U.map(u=>[u.c,truth(u)])),about).v,doubt='Predznak uz (vlak) ili (tlak) nije jednoznačan. Napiši iznos uz (vlak) ili (tlak), ili vrijednost s predznakom.';
    if(said.length>1||said[0]==='(vlak)'&&value<0)return unknown(doubt);
    const v=run(said[0]==='(tlak)'&&value>0?parts.map(q=>({t:'neg',a:q})):parts);
    if(v.text===flipped)gap={t:1,m:1}; // the student said which it is
    return v.text===flipped?bad('field','Iznos je dobar, ali štap nije u '+(said[0]==='(tlak)'?'tlaku':'vlaku')+'.'):v;
   }
  }
  const side=t.split('=').map(q=>q.trim());if(side.some(q=>!q)||side.length<2)return unknown('Redak mora imati izraz s obje strane znaka jednakosti.');
  // A_y = F·b/L = 12·4/6 = 8: a reaction worked out by the student's own formula
  const named=!label&&side.length>2&&names.find(q=>q[0]===side[0])?.[1];
  if(named){const {parts,letters}=chainOf(side.slice(1).join('='));if(letters&&parts.every(q=>!I.symbols(q).has(named.c)))return reaction(named,parts,about);}
  const part=side.map(q=>read(q)),turn=part.length===2&&part[1].t==='sym'&&!I.symbols(part[0]).size?[part[1],part[0]]:part,head=turn[0].t==='sym'&&U.find(u=>u.c===turn[0].n);
  // a longer chain may use a reaction that has no line of its own yet: A_y = 12 − B_y = 12 − 4 = 8
  if(!label&&head&&turn.slice(1).every(q=>[...I.symbols(q)].every(c=>c!==head.c&&(side.length>2||own.has(U.find(u=>u.c===c).j)))))return reaction(head,turn.slice(1),about);
  if(side.length>2)return unknown('Jednadžbu napiši s jednim znakom jednakosti.');
  return equation(label,{t:'sub',a:part[0],b:part[1]});
 }
 // What a line leaves behind, so that it can be read again
 const keep=()=>{const o=new Map(own),m={...mode},w=new Set(seen),n=[equations.length,bent.length,moduli.length];return ()=>{own.clear();for(const [k,v] of o)own.set(k,v);for(const k in mode)delete mode[k];Object.assign(mode,m);seen.clear();for(const x of w)seen.add(x);[equations.length,bent.length,moduli.length]=n;partial=false;};};
 const attempt=(raw,again=false)=>{loose=again;gap={t:Infinity,m:Infinity,s:Infinity};try{return raw.length>CHARS?unknown('Redak je predug (najviše '+CHARS+' znakova).'):judge(raw);}catch(e){if(e instanceof Unread)return unknown(e.message,{unread:true});throw e;}finally{loose=false;}};
 // Wrong only as typed to the last digit: right with its numbers taken as rounded is right. Then the 2 % rule.
 const written=raw=>(raw.match(/\d+(?:,\d+)?/g)||[]).map(q=>q.replace(',','.'));
 const coarse=new Set(s.loads.flatMap(l=>l.k==='F'?[Math.cos,Math.sin].flatMap(f=>{const v=Math.abs(f(l.g*Math.PI/180)),r=Math.round(v*10)/10;return Math.abs(v-r)>1e-9?[String(r)]:[];}):[]));
 const turnsOf=new Set(res.truss?M.members.flatMap(m=>{const a=M.nodes[m.a],b=M.nodes[m.b];return [(b.x-a.x)/m.L,(b.y-a.y)/m.L].map(v=>String(Math.round(Math.abs(v)*10)/10)).filter(v=>v!=='0'&&v!=='1');}):[]);
 let rough=false; // and a force typed as a bare number after such a line carries it without showing it
 function read1(raw){
  const coarsely=written(raw).some(q=>turnsOf.has(q)),bareAfter=rough&&/^[^=]*=\s*-?\s*[\d.,]+\s*(?:kN)?\s*(?:\((?:vlak|tlak)\))?\s*$/.test(raw);rough||=coarsely;
  const back=keep();let v=attempt(raw);
  if(v.state==='bad'||v.after){back();const w=attempt(raw,true);if(w.state==='ok'&&!w.after)v=w;else{back();v=attempt(raw);}}
  const strict=gap.s<Infinity?gap.s:gap.t; // what confirms a line, or calls it a consequence, takes the smaller of its terms
  // a sine or cosine kept to one decimal is too coarse to confirm anything with: it can hide a wrong load
  if(v.state==='ok'&&!v.after&&written(raw).some(q=>coarse.has(q)&&!given(+q)))v=unknown(TURNED,{rounding:true});
  // bar forces: a sine or cosine of a member kept to one decimal can move the force by a tenth
  const limit=res.truss&&/^\s*[SN]_?[A-Z]\d*[A-Z]/.test(raw)?coarsely||bareAfter?COARSE_BARS:BARS:LIMIT;
  if(v.state==='bad'&&Math.min(gap.t,gap.m)<=limit||v.state==='ok'&&!v.after&&strict>.02&&strict<Infinity||v.after&&strict<=limit)v=unknown(NEAR,{rounding:true});
  const numbers=(raw.match(/\d+(?:[.,]\d+)?/g)||[]).map(q=>+q.replace(',','.'));
  if(v.state==='bad'&&v.kind!=='arithmetic'&&Math.min(gap.t,gap.m)<=.1&&numbers.some(q=>carried.has(q)))v=unknown('Redak koristi broj iz ranijeg retka koji je samo približno točan, pa ga ne ocjenjujem.',{rounding:true});
  if((v.rounding||v.state==='ok'&&!v.after&&v.proof===ROUND)&&/=[^=]*$/.test(raw)&&digits(String(result(raw)))>1&&!given(result(raw)))carried.add(result(raw));
  if(partial){
   if(v.state==='ok')v={...v,warn:[...v.warn||[],'Dio s općim slovima nije provjeren, samo brojevi.']};
   else{back();v=unknown('Slova iz tvoje formule ne prepoznajem, a brojeve sam ne mogu pouzdano ocijeniti. '+listed,{unread:true});}
   partial=false;
  }
  return v;
 }
 for(const raw of (lines||[]).slice(0,LINES).map(q=>String(q??''))){
  const i=out.lines.length;if(!raw.trim()){out.lines.push({state:'empty',text:''});continue;}
  mentioned.clear();
  const v=clock()>deadline?unknown(LATE,{late:true}):read1(raw);
  out.seen[i]=[...mentioned];
  if(v.state==='bad'){if(out.first===null)out.first=i;else v.later=true;}
  out.lines.push(v);
 }
 if((lines||[]).length>LINES)out.final='Provjereno je prvih '+LINES+' redaka.';
 else if(out.lines.some(l=>l.state==='ok')&&out.lines.every(l=>l.state==='ok'||l.state==='empty'))out.final='Svi koraci slijede.'+(U.some(u=>!own.has(u.j)&&Math.abs(truth(u))>eps)?' Još nisu napisane sve reakcije.':'');
 out.names=U.map(u=>u.name);out.indeterminate=res.degree>0;out.used=[...used];out.declared=declared;out.turned=turned;return out;
}
return {LINES,CHARS,RULES,HEIGHTS,check};
},KoraciStatike=KoraciStatikeCore();
if(typeof module!=='undefined')module.exports=KoraciStatike;
