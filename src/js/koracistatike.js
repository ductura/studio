'use strict';
// "Gdje sam pogriješio?" for Statika nosača: the student's own equilibrium equations, reactions and N, V, M, line by line.
// The structure comes from the studio, the lines from the student; the correct forces come from nosaci.js. Pure, no DOM, no eval.
//
// A line is one of: an equation (ΣM_A = 0: −12·2 + B_y·6 = 0), a reaction (B_y = 4), an internal force at a place or as a
// formula (M(2) = 8, V_AB(x) = 4 − 2x za 0 ≤ x ≤ 3), M_max = 9, a bar force (S_AB = −5) or a direction (B_y prema dolje).
// Reactions are positive to the right, up and counter-clockwise unless a direction says otherwise.
const KoraciStatike=(()=>{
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
 field:['Pogledaj sile lijevo od presjeka.','Presjek uzima sve sile i momente s jedne strane, svaku s krakom do presjeka.'],
 other:['Usporedi jednadžbu sa slikom konstrukcije, silu po silu.',''],
};
const ok=(text,o={})=>({state:'ok',text,...o}),bad=(kind,text,o={})=>({state:'bad',kind,text,hint:RULES[kind][0],rule:RULES[kind][1],...o}),unknown=(text,o={})=>({state:'unknown',text,...o});
const EXACT='Uspoređeno s proračunom konstrukcije.',ROUND='Jednako do na zaokruživanje.';
const num=x=>P.fmt(x),kids=t=>t.t==='fn'?t.a:[t.a,t.b].filter(Boolean),count=t=>kids(t).reduce((a,q)=>a+count(q),1);
const tidy=s=>s.replace(/[−–—]/g,'-').replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/∑/g,'Σ').replace(/(?<![A-Za-z_])(?:kNm|kN\/m|kN|m)(?![A-Za-z_])/g,'').replace(/\s+/g,' ').trim();

// ---- numbers as typed: `rounded` says which of them may stand for a longer number ----
function soften(t,rounded,list){
 if(t.t==='num'){if(!rounded(t.s))return t;list.push(t.s);return {t:'sym',n:'#'+list.length};}
 if(t.t==='fn')return {...t,a:t.a.map(q=>soften(q,rounded,list))};
 const o={...t};for(const k of ['a','b'])if(o[k])o[k]=soften(o[k],rounded,list);return o;
}
const half=s=>.5*10**-(s.split('.')[1]||'').length;
// The value of a tree and how far rounding of the typed numbers can move it
function measured(tree,rounded){
 const list=[],soft=soften(tree,rounded,list);if(list.length>24)stop('Previše je decimalnih brojeva u retku. Podijeli ga na manje korake.');
 const f=I.compile(soft),base=Object.fromEntries(list.map((s,i)=>['#'+(i+1),+s]));
 return env=>{const e={...env,...base},v=f(e);return {v,tol:list.reduce((a,s,i)=>{const k='#'+(i+1);return a+Math.max(...[1,-1].map(q=>Math.abs(f({...e,[k]:+s+q*half(s)})-v)||0));},0)};};
}

function check({s,lines,dirs={}}){
 const out={lines:[],first:null,error:'',final:''},res=N.solve(s);
 if(!res.ok){out.error=res.message;return out;}
 const M=N.prepare(s),loads=P.resultants(s),size=Math.max(1,...M.members.map(m=>m.L)),scale=Math.max(1e-6,...loads.map(l=>l.size)),mode={...dirs},eps=1e-9*scale*size;
 const U=P.reactions(s,res).values.map((u,j)=>{const r=res.reactions.find(q=>q.i===u.i);return {...u,j,c:HOLD[j],v:u.f?r.x*u.d[0]+r.y*u.d[1]:r.m};});
 const sign=u=>mode[u.name]===-1?-1:1,truth=u=>{const v=u.v*sign(u);return Math.abs(v)<eps?0:v;};
 const own=new Map(),seen=new Set(),off=u=>own.has(u.j)&&Math.abs(own.get(u.j).v-truth(u))>own.get(u.j).tol+eps;
 // a decimal with two digits or more may be rounded, and so may a shorter one that repeats an earlier inexact result
 const rounded=x=>(x.split('.')[1]||'').length>1||seen.has(x);
 // spellings: A_x, Ax, and R_A or F_A for the only reaction force in a node
 const names=U.flatMap(u=>{const [p,q]=u.name.split('_'),one=u.f&&U.filter(w=>w.i===u.i&&w.f).length===1,L=N.letter(u.i);return [[u.name,u],[p+q,u],...(one?[['R_'+L,u],['R'+L,u],['F_'+L,u]]:[])];}).sort((a,b)=>b[0].length-a[0].length);
 const encode=t=>{for(const [n,u] of names){if(!u.c)stop('Previše je reakcija za provjeru.');t=t.replace(new RegExp('(?<![A-Za-z_])'+n+'(?![A-Za-z0-9_(])','g'),' '+u.c+' ');}return t;};
 const listed='Reakcije su: '+U.map(u=>u.name).join(', ')+'.';
 const read=(t,free=[])=>{
  if(new RegExp('['+HOLD+']').test(t))stop('Grčka slova ovdje ne prepoznajem. '+listed);
  let q;try{q=I.parse(encode(t));}catch(e){if(e instanceof I.MathError)stop(e.message);throw e;}
  if(count(q)>300)stop('Redak je predug za provjeru.');
  for(const n of I.symbols(q))if(!U.some(u=>u.c===n)&&!free.includes(n))stop('Slovo „'+n+'” ne prepoznajem. '+listed);return q;
 };

 // ---- equations ----
 const all={members:new Set(M.members.keys()),nodes:new Set(M.nodes.keys())},inside=(g,l)=>l.member!==undefined?g.members.has(l.member):g.nodes.has(l.node);
 const cross=(o,p,d)=>(p.x-o.x)*d[1]-(p.y-o.y)*d[0];
 const force=k=>({label:'ΣF_'+'xy'[k],a:U.map(u=>u.d[k]),l:loads.map(l=>({l,v:k?l.fy:l.fx}))});
 const moment=(o,g)=>({label:'ΣM_'+N.letter(o),a:U.map(u=>g.nodes.has(u.i)?u.f?cross(M.nodes[o],M.nodes[u.i],u.d):1:0),l:loads.filter(l=>inside(g,l)).map(l=>({l,v:l.m||cross(M.nodes[o],l,[l.fx,l.fy])}))});
 const rows=[force(0),force(1),...M.nodes.flatMap((n,o)=>{if(!n.ends)return [];const g=P.partsAt(M,o);return [moment(o,all),...(g.length>1?g.map(q=>moment(o,q)):[])];})];
 // coefficients of the reactions and the constant, each with its rounding room
 function linear(t){
  const f=measured(t,rounded),at=o=>f(Object.fromEntries(U.map((u,j)=>[u.c,o[j]||0]))),z=at({}),in_=I.symbols(t),has=U.map(u=>in_.has(u.c));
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
  return {same:!miss.length&&!rest,miss,rest,round:d>10*eps*Q};
 }
 const real=u=>({v:truth(u),tol:0}),mine=u=>own.get(u.j)||real(u),equations=[];
 function equation(label,t){
  const e=linear(t),pool=label?rows.filter(r=>r.label===label):rows,save=state=>{equations.push({e,state,i:out.lines.length});};
  if(!pool.length)return unknown('Čvora '+label.slice(3)+' nema na konstrukciji.');
  const left=U.reduce((a,u,j)=>({v:a.v+e.c[j].v*truth(u),tol:a.tol+e.c[j].tol*Math.abs(truth(u))}),e.k),fits=Math.abs(left.v)<=left.tol+eps*Math.max(1e-3,...e.c.map(q=>Math.abs(q.v)));
  if(!e.has.some(Boolean)){
   if(fits)return ok('Zbroj je 0.',{proof:'Provjeren je samo račun u retku.'});
   return U.some(off)?unknown('Redak ovisi o reakciji koja nije točna. Provjeri ga kad je ispraviš.'):bad('arithmetic','Zbroj u ovom retku nije 0.',{counter:'Lijeva strana iznosi '+num(e.k.v)+'.'});
  }
  const hit=pool.map(r=>equals(e,r,real)).find(q=>q?.same);
  if(hit){save('ok');return ok(label?'Jednadžba je točna.':'Ovo je jednadžba ravnoteže.',{proof:hit.round?ROUND:EXACT});}
  if(pool.some(r=>equals(e,r,mine)?.same)){save('own');return ok('',{carried:true});}
  if(fits){save('ok');return unknown('Točne reakcije zadovoljavaju ovu jednadžbu, ali '+(label?'ona nije '+label+' = 0.':'ne prepoznajem o kojoj je jednadžbi ravnoteže riječ.'));}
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
 const typed=(t,env,about)=>{const q=measured(t,x=>about||x.includes('.'))(env);if(!Number.isFinite(q.v))stop('Izraz ondje nije definiran.');return q;};
 function reaction(u,parts,about){
  const T=truth(u),env=Object.fromEntries(U.map(q=>[q.c,mine(q).v])),before=new Map(own),wrong=U.some(q=>q!==u&&off(q));let v=null,split=null;
  for(const t of parts){const q=typed(t,env,about);for(const [j,w] of before)if(I.symbols(t).has(U[j].c))q.tol+=Math.abs(typed(t,{...env,[U[j].c]:w.v+1},about).v-q.v)*w.tol;if(v&&Math.abs(q.v-v.v)>q.tol+v.tol+eps)split||=[v.v,q.v];v=q;}
  let last=parts.at(-1);if(last.t==='neg')last=last.a;if(last.t==='num'&&last.s.includes('.')&&Math.abs(v.v-T)>eps)seen.add(last.s);
  own.set(u.j,v);
  if(split)return bad('arithmetic','Dvije strane ovog retka nisu jednake.',{counter:num(split[0])+' nije jednako '+num(split[1])+'.'});
  if(Math.abs(v.v-T)<=v.tol+eps)return ok('Vrijednost je točna.',{proof:Math.abs(v.v-T)>10*eps?ROUND:EXACT,warn:wrong?['Raniji reci s drugom reakcijom ipak nisu točni.']:[]});
  // does it solve one of the equations above, with the student's other values?
  const from=equations.filter(q=>q.e.has[u.j]&&q.e.has.every((h,j)=>!h||j===u.j||before.has(j))).map(({e,state,i})=>{
   let k=e.k.v,room=e.k.tol+e.c[u.j].tol*Math.abs(v.v);for(const [j,w] of before)if(j!==u.j&&e.has[j]){k+=e.c[j].v*w.v;room+=Math.abs(e.c[j].v)*w.tol+e.c[j].tol*Math.abs(w.v);}
   const a=e.c[u.j].v;return {state,i,same:Math.abs(a*v.v+k)<=Math.abs(a)*v.tol+room+eps};});
  const good=from.filter(q=>q.same);
  if(good.length)return good.some(q=>q.state==='ok')&&!wrong?ok('Vrijednost je točna do na zaokruživanje iz prethodnih redaka.',{proof:ROUND}):ok('',{carried:true});
  if(wrong)return unknown('Redak ovisi o reakciji koja nije točna. Provjeri ga kad je ispraviš.');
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
 const pieces=(key,places)=>places.flatMap(({k,x0,turn})=>{const L=M.members[k].L;return res.members[k].pieces.filter(p=>p.x1-p.x0>1e-9).map(p=>({x0:turn?L-p.x1:x0+p.x0,x1:turn?L-p.x0:x0+p.x1,at:x=>N.value(p[key],(turn?L-x:x-x0)-p.x0)}));});
 const later=()=>U.some(off)?unknown('Redak ovisi o reakciji koja nije točna. Provjeri ga kad je ispraviš.'):null;
 const flipped='Iznos je dobar, a predznak suprotan od dogovora u studiju: N > 0 je vlak, M > 0 vlak na donjoj strani, a V = dM/dx. Ako tvoj predmet koristi drugi dogovor, redak je u redu.';
 function internal(key,id,arg,parts,range,about){
  const sets=[];
  if(id){
   const at=q=>M.members.findIndex(m=>N.letter(m.a)+N.letter(m.b)===q),k=at(id),r=M.members.findIndex(m=>N.letter(m.b)+N.letter(m.a)===id),i=k<0?r:k;if(i<0)return unknown('Štapa '+id+' nema na konstrukciji.');
   sets.push(pieces(key,[{k:i,x0:0,turn:k<0}]));const g=chain?.find(q=>q.k===i);if(g?.x0)sets.push(pieces(key,[g]));
  }else if(chain)sets.push(pieces(key,chain));
  else return unknown('Napiši i štap, na primjer '+key+'_'+N.letter(M.members[0].a)+N.letter(M.members[0].b)+'('+arg+').');
  const env=Object.fromEntries(U.map(q=>[q.c,truth(q)])),big=10*Math.max(eps,res.scale*1e-9),f=parts.map(t=>measured(t,x=>about||(arg==='x'?rounded(x):x.includes('.'))));
  const agree=(p,x,k=1,at=x)=>f.every(g=>{const q=g({...env,x:at});return Math.abs(q.v-k*p.at(x))<=q.tol+big;});
  if(arg!=='x'){
   const a=I.compile(read(arg))(env);if(!Number.isFinite(a))stop('Mjesto presjeka nije broj.');
   const near=sets.flatMap(l=>l.filter(p=>a>=p.x0-1e-6&&a<=p.x1+1e-6)),x=p=>Math.min(p.x1,Math.max(p.x0,a));if(!near.length)return unknown('Presjek x = '+num(a)+' nije na štapu.');
   const hit=near.filter(p=>agree(p,x(p)));
   if(hit.length)return ok('Vrijednost je točna.',{proof:EXACT,warn:near.some(p=>Math.abs(p.at(x(p))-hit[0].at(x(hit[0])))>big)&&sets.length===1?['Na tom mjestu dijagram ima skok. Vrijednost vrijedi s jedne strane.']:[]});
   if(near.some(p=>agree(p,x(p),-1)))return unknown(flipped);
   return later()||bad('field','Vrijednost u tom presjeku nije točna.');
  }
  const X=p=>Array.from({length:7},(_,i)=>p.x0+(p.x1-p.x0)*(i+.5)/7),[lo,hi]=range||[-Infinity,Infinity];
  const match=k=>{for(const l of sets){const part=l.filter(p=>p.x1>lo+1e-6&&p.x0<hi-1e-6),good=part.filter(p=>X({x0:Math.max(lo,p.x0),x1:Math.min(hi,p.x1)}).every(x=>agree(p,x,k)));if(good.length&&(!range||good.length===part.length))return good;}return null;};
  const hit=match(1);if(hit)return ok('Izraz je točan za '+num(Math.max(lo,hit[0].x0))+' ≤ x ≤ '+num(Math.min(hi,hit.at(-1).x1))+' m.',{proof:EXACT});
  if(match(-1))return unknown(flipped);
  // measured from the other end, or from the start of the field
  if(parts.some(t=>I.symbols(t).has('x'))&&sets.some(l=>l.some(p=>[x=>Math.max(...l.map(q=>q.x1))-x,x=>x-p.x0,x=>p.x1-x].some(g=>[1,-1].some(k=>X(p).every(x=>agree(p,x,k,g(x))))))))return unknown('Izraz je točan ako se x mjeri od drugog mjesta. Ovdje se x mjeri od početka štapa ili grede.');
  return later()||bad('field','Izraz nije točan ni u jednom polju'+(range?' iz zadanog raspona.':'.'));
 }
 function peak(parts,about){
  const e=res.members.map(m=>N.extremes(m,'M')),v=[Math.max(...e.map(q=>q.max.v)),Math.min(...e.map(q=>q.min.v))],env=Object.fromEntries(U.map(u=>[u.c,truth(u)]));
  return parts.map(p=>typed(p,env,about)).every(p=>v.some(w=>Math.abs(Math.abs(w)-Math.abs(p.v))<=p.tol+eps))?ok('Vrijednost je točna.',{proof:EXACT}):later()||bad('field','To nije najveći moment na konstrukciji.');
 }

 // ---- one line ----
 function judge(raw){
  let t=tidy(raw).replace(/^(?:\d{1,2}\) |[⇒→•] ?)/,'').replace(/^Σ ?/,'Σ');const about=t.includes('≈');t=t.replace(/≈/g,'=');
  const word=/^([A-Z][A-Za-z0-9_]*) ?(?:je |djeluje )?(?:prema )?(gore|dolje|desno|lijevo|↑|↓|→|←|↺|↻)$/.exec(t);
  if(word){
   const u=names.find(q=>q[0]===word[1])?.[1],w=word[2];if(!u)return unknown('Reakcije '+word[1]+' nema. '+listed);
   const y=['gore','↑'].includes(w)?1:['dolje','↓'].includes(w)?-1:0,x=['desno','→'].includes(w)?1:['lijevo','←'].includes(w)?-1:0,k=u.f?u.d[1]*y+u.d[0]*x:w==='↺'?1:w==='↻'?-1:0;
   if(!k)return unknown('Taj smjer ne odgovara reakciji '+u.name+'.');mode[u.name]=k<0?-1:1;return ok('Uzet je smjer reakcije '+u.name+'.');
  }
  let label=null,range=null;
  if(t[0]==='Σ'){
   const sum=/^Σ(?:F_?)?(?:([xyXYHV])|M_?\(?([A-Z]\d*)\)?)(?: ?\((?:lijevo|desno|lijevi dio|desni dio|donji dio|l|d)\))? ?(?:= ?0 ?(?::|;|,|⇒|→|\.{3}| )|[:;,]|(?==)|(?=$)) ?/.exec(t);
   if(!sum)return unknown('Jednadžbu piši kao ΣM_A = 0: … = 0, ΣF_x = 0: … = 0 ili ΣF_y = 0: … = 0.');
   label=sum[2]?'ΣM_'+sum[2]:'xXH'.includes(sum[1])?'ΣF_x':'ΣF_y';t=t.slice(sum[0].length).trim().replace(/^= ?/,'');if(!t||t==='0')return unknown('Jednadžba nije dovršena.');
  }else{
   const za=/[,;]? ?(?:za|\() ?([\d.,]+) ?[≤<] ?x ?[≤<] ?([\d.,]+) ?\)?$/.exec(t);if(za){range=[1,2].map(i=>+za[i].replace(',','.'));t=t.slice(0,za.index).trim();if(!(range[0]<range[1]))return unknown('Raspon piši kao 0 ≤ x ≤ 3.');}
   const m=/^([NVMT])(?:_?([A-Z]\d*[A-Z]\d*))? ?\(([^=]+)\) ?=(.+)$/.exec(t);
   if(m)return internal(m[1]==='T'?'V':m[1],m[2],m[3].trim(),m[4].split('=').map(q=>read(q,m[3].trim()==='x'?['x']:[])),range,about);
   const top=/^M_?\(?max\)? ?=(.+)$/i.exec(t);if(top)return peak(top[1].split('=').map(q=>read(q)),about);
   const rod=/^[SN]_?([A-Z]\d*)([A-Z]\d*) ?=(.+)$/.exec(t);
   if(rod){if(!res.truss)return unknown('Sile u štapovima bez mjesta presjeka postoje samo u rešetki. Za gredu i okvir piši N(x), V(x) i M(x).');return internal('N',rod[1]+rod[2],'0',rod[3].split('=').map(q=>read(q.replace(/\((?:vlak|tlak)\)/,''))),null,about);}
  }
  const side=t.split('=').map(q=>q.trim());if(side.some(q=>!q)||side.length<2)return unknown('Redak mora imati izraz s obje strane znaka jednakosti.');
  const part=side.map(q=>read(q)),turn=part.length===2&&part[1].t==='sym'&&!I.symbols(part[0]).size?[part[1],part[0]]:part,head=turn[0].t==='sym'&&U.find(u=>u.c===turn[0].n);
  if(!label&&head&&turn.slice(1).every(q=>[...I.symbols(q)].every(c=>c!==head.c&&own.has(U.find(u=>u.c===c).j))))return reaction(head,turn.slice(1),about);
  if(side.length>2)return unknown('Jednadžbu napiši s jednim znakom jednakosti.');
  return equation(label,{t:'sub',a:part[0],b:part[1]});
 }
 for(const raw of (lines||[]).slice(0,LINES).map(q=>String(q??''))){
  const i=out.lines.length;if(!raw.trim()){out.lines.push({state:'empty',text:''});continue;}
  let v;try{v=raw.length>CHARS?unknown('Redak je predug (najviše '+CHARS+' znakova).'):judge(raw);}catch(e){if(e instanceof Unread)v=unknown(e.message,{unread:true});else throw e;}
  if(v.carried)v={state:'ok',after:true,text:'Korak slijedi iz ranijeg retka, ali taj raniji redak nije točan.'};
  if(v.state==='bad'){if(out.first===null)out.first=i;else v.later=true;}
  out.lines.push(v);
 }
 if((lines||[]).length>LINES)out.final='Provjereno je prvih '+LINES+' redaka.';
 else if(out.lines.some(l=>l.state==='ok')&&out.lines.every(l=>l.state==='ok'||l.state==='empty'))out.final='Svi koraci slijede.'+(U.some(u=>!own.has(u.j)&&Math.abs(truth(u))>eps)?' Još nisu napisane sve reakcije.':'');
 out.names=U.map(u=>u.name);out.indeterminate=res.degree>0;return out;
}
return {LINES,CHARS,RULES,check};
})();
if(typeof module!=='undefined')module.exports=KoraciStatike;
