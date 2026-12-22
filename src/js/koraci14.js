'use strict';
// "Gdje sam pogriješio?": reads the student's own working line by line and finds the first line that does not follow.
// Computation only. Every line gets state 'ok' (follows), 'bad' (does not follow) or 'unknown' (cannot be checked).
//  bad      only with a counterexample: a point or a solution at which the two lines clearly differ
//  ok       only with evidence that is named in `basis`: exact, symbolic, numeric or rounding
//  unknown  everything else, with the reason
// Untrusted text: length, number of lines, size of trees and time are bounded; nothing is evaluated as code. No DOM.
const Koraci14Core=()=>{
const I=Izraz14,A=Analiza14,M=Matrice14,R=Rjesenja14;
const LINES=40,CHARS=400,NODES=300,TIME=4000;
const KINDS=[['izraz','Pojednostavljenje izraza'],['jednadzba','Jednadžba ili nejednadžba'],['sustav','Sustav linearnih jednadžbi'],['derivacija','Derivacija'],['neodredeni','Neodređeni integral'],['odredeni','Određeni integral'],['limes','Limes'],['matrica','Eliminacija na matrici']];
class Unread extends Error{}
class Late extends Error{}
const stop=m=>{throw new Unread(m);};
const num=s=>({t:'num',s:String(s)}),sym=n=>({t:'sym',n}),sub=(a,b)=>({t:'sub',a,b}),neg=a=>({t:'neg',a}),mul=(a,b)=>({t:'mul',a,b}),div=(a,b)=>({t:'div',a,b}),add=(a,b)=>({t:'add',a,b});
const kids=r=>r.t==='ako'?[...r.c.flatMap(q=>[...q.c.a,q.v]),...(r.b?[r.b]:[])]:r.t==='fn'?r.a:r.t==='mask'?[r.m,r.a]:r.t==='call'?[r.b]:[r.a,r.b].filter(Boolean);
const count=r=>kids(r).reduce((s,q)=>s+count(q),1);
const mapTree=(r,f)=>{const v=f(r);if(v)return v;if(r.t==='fn')return {...r,a:r.a.map(q=>mapTree(q,f))};if(r.t==='ako')return r;const o={...r};for(const k of ['a','b','m'])if(o[k])o[k]=mapTree(o[k],f);return o;};
const letters=(...l)=>[...new Set(l.flatMap(t=>[...I.symbols(t)]))].sort();
const open=r=>r.t==='par'?open(r.a):r;
// ---------- reading ----------
const tidy=s=>s.replace(/[−–—]/g,'-').replace(/<=>/g,'⇔').replace(/=>/g,'⇒').replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/!=|<>/g,'≠').replace(/\s+/g,' ').trim();
const lead=s=>s.replace(/^(?:\d{1,2}\) |[⇒⇔→]|->)\s*/,'');
function split(s,test){ // at depth 0; test(rest, at) returns the length of the separator or 0
 const out=[];let d=0,from=0;
 for(let i=0;i<s.length;i++){
  if('([{⟨'.includes(s[i]))d++;else if(')]}⟩'.includes(s[i]))d--;
  if(d>0)continue;const n=test(s.slice(i),i,s);if(n){out.push(s.slice(from,i));from=i+n;i+=n-1;}
 }
 return [...out,s.slice(from)].map(q=>q.trim());
}
const inNumber=(s,i)=>/\d/.test(s[i-1]||'')&&/\d/.test(s[i+1]||''); // 2,5: a comma between two digits is a decimal one
const by=re=>q=>re.exec(q)?.[0].length||0;
function tree(s,o={}){
 let t;try{t=I.parse(s,{...o,colon:true});}catch(e){if(e instanceof I.MathError)stop(e.message);throw e;}
 if(count(t)>NODES)stop('Redak je predug za provjeru. Podijeli ga na manje korake.');
 return t;
}
// Decimals written with k digits stand for an interval; `whole` also counts integers (after the sign ≈)
const decimals=(t,whole,out=[])=>{if(t.t==='num'&&(whole||t.s.includes('.')))out.push(t.s);kids(t).forEach(q=>decimals(q,whole,out));return out;};
const half=s=>.5*10**-(s.split('.')[1]||'').length,round0=s=>/^[1-9]\d*0$/.test(s),half0=s=>half(s)*(round0(s)?10**/0+$/.exec(s)[0].length:1); // 1700 may be rounded to hundreds
// ---------- are two expressions equal? ----------
const NICE=[[2],[3],[1],[-1],[5],[-2],[1,2],[4],[-3],[0],[7],[3,2],[-5],[1,3]];
const pick=(k,i)=>{const j=i?(k*(i+1)+3*i+1)%14:k;return k<14?NICE[j]:[(k*37+i*61+11)%101-50||17,(k+i)%6+2];};
const degree=r=>{ // bounds of the degrees of numerator and denominator
 if(r.t==='num')return [0,0];if(r.t==='sym')return [1,0];if(r.t==='mask')return degree(r.a);if(r.t==='fn')return degree(r.a[0]);
 const [a,b]=degree(r.t==='call'?r.b:r.a);if(!r.b||r.t==='call')return [a,b];
 if(r.t==='pow'){let k=60;try{k=Math.abs(R.num(R.value(r.b,{})));}catch{/* not a number */}return [Math.max(a,b)*k,Math.max(a,b)*k];}
 const [c,d]=degree(r.b);return r.t==='mul'?[a+c,b+d]:r.t==='div'?[a+d,b+c]:[Math.max(a+d,c+b),b+d];
};
const shown=v=>typeof v==='number'?A.number(v):R.text(v).length>11?A.number(R.num(v)):R.text(v);
const where=env=>Object.entries(env).map(([k,v])=>k+' = '+shown(v)).join(', ');
const OPS={'=':d=>Math.abs(d)<1e-12,'≠':d=>Math.abs(d)>1e-12,'<':d=>d<0,'>':d=>d>0,'≤':d=>d<=0,'≥':d=>d>=0,'≈':d=>Math.abs(d)<1e-12};
// Only powers with a fixed exponent: agreement at more points than the degree is then a proof
const algebraic=t=>t.t!=='fn'&&t.t!=='ako'&&!(t.t==='pow'&&letters(t.b).length)&&kids(t).every(algebraic);
const BENDS='Izraz mijenja oblik na mjestima koja ne mogu sva naći, pa jednakost ne mogu pouzdano provjeriti.';
// {r:'yes', basis, wider, narrower} | {r:'no', env, a, b, cond} | {r:'unsure'}; cond = differs only when a letter is not positive
function same(a,b,x){
 x.tick();
 const names=letters(a,b),given=(x.given?.or||[]).map(l=>l.filter(q=>q.l).map(q=>[q.op,I.compile(sub(q.l,q.r))]));
 const fits=o=>!given.length||given.some(l=>l.every(([op,f])=>names.length&&letters(...x.given.or.flat().filter(q=>q.l).map(q=>sub(q.l,q.r))).every(n=>n in o)?OPS[op](f(o)):true));
 const out={wider:[],narrower:[]},differ=[],close=[];let agree=0,unsure=0;
 const positive=o=>Object.values(o).every(v=>(typeof v==='number'?v:R.num(v))>0);
 const done=(basis)=>{
  if(differ.length){const best=differ.find(q=>positive(q.env)&&shown(q.a)!==shown(q.b))||differ.find(q=>shown(q.a)!==shown(q.b))||differ[0];return {r:'no',...best,cond:names.length>0&&agree>3&&(!differ.some(q=>positive(q.env))||flips()),basis};}
  return agree>=(names.length?8:1)&&!unsure?{r:'yes',basis,n:agree,...out}:{r:'unsure'};
 };
 const flips=()=>{ // every difference is only the sign of a root or of an absolute value, as in √((x−1)²) and x−1
  const [t,n]=signed(a),f=I.compile(t),g=I.compile(b);if(!n)return false;
  return differ.every(({env})=>{const o=Object.fromEntries(Object.entries(env).map(([k,v])=>[k,typeof v==='number'?v:R.num(v)])),v=g(o);for(let k=1;k<1<<n;k++)if(Math.abs(f({...o,...signsOf(k,n)})-v)<=1e-9*Math.max(1,Math.abs(v)))return true;return false;});
 };
 const D=Math.max(...(([p,q],[u,v])=>[p+v,u+q])(degree(a),degree(b)));
 const poly=algebraic(a)&&algebraic(b);let exact=D<=70&&poly,rational=false,proof='exact';
 if(exact)try{
  // several letters: also x = t, y = t^(D+1), ... , where different polynomials of degree D stay different
  const top=names.length>1?D*((D+1)**names.length-1)/D:0,more=names.length>1&&D&&top<=160?top+D+4:0,first=names.length?Math.max(16,D+6):1;let kept=0;if(names.length>1&&!more)proof='points';
  for(let k=0;k<Math.min(first,90)+more;k++){
   const j=k-Math.min(first,90),env=Object.fromEntries(names.map((s,i)=>[s,j<0?R.Q(...pick(k,i).map(BigInt)):R.Q(BigInt(j%2?-(j+3):j+3)**BigInt((D+1)**i),2n**BigInt((D+1)**i))]));
   if(!fits(Object.fromEntries(Object.entries(env).map(([s,v])=>[s,R.num(v)]))))continue;
   const u=R.value(a,env),v=R.value(b,env);rational=true;
   if(!u&&!v)continue;if(!u){out.wider.push(env);continue;}if(!v){out.narrower.push(env);continue;}
   if(u.n===v.n&&u.d===v.d){agree++;if(j>=0)kept++;}else differ.push({env,a:u,b:v});
  }
  if(names.length===1&&!differ.length&&agree<=D)exact=false;if(more&&kept<=top)proof='points';
 }catch(e){if(!(e instanceof R.NotExact||e instanceof RangeError))throw e;exact=false;}
 if(exact&&rational){const v=done(proof);if(v.r==='yes')return v;if(v.r==='no')return near(v)||v;}
 // one letter and absolute values: every interval between the turning points, exactly
 if(!poly&&names.length===1)try{
  differ.length=0;agree=unsure=0;out.wider=[];out.narrower=[];
  for(const c of R.identity(a,b,names[0],x.given)){
   if(!c.q){if(c.a===false)throw new R.NotExact();if(c.a)agree++;continue;}
   const env={[names[0]]:c.q};if(c.a===true){agree+=c.gap?8:1;continue;}
   let u=null,v=null;try{u=R.value(a,env);v=R.value(b,env);}catch(e){if(!(e instanceof R.NotExact))throw e;const o={[names[0]]:R.num(c.q)};[u,v]=[a,b].map(t=>I.compile(t)(o)).map(q=>Number.isNaN(q)?null:q);}
   if(c.a===false)differ.push({env,a:u,b:v});else if(u&&!v)out.narrower.push(env);else if(v&&!u)out.wider.push(env);
  }
  const v=done('exact');if(v.r==='yes')return v;if(v.r==='no')return near(v)||v;
 }catch(e){if(!(e instanceof R.NotExact||e instanceof RangeError))throw e;}
 // numeric, with the size of the rounding error at every point
 differ.length=0;agree=unsure=0;out.wider=[];out.narrower=[];
 x.tick();const [f,g]=[a,b].map(t=>I.compile(t,true)),[p,q]=[a,b].map(t=>I.scale(t));
 const burst=env=>[a,b].some(t=>R.within(t,r=>{const v=Math.abs(I.compile(r)(env));return v===Infinity||Number.isNaN(v)||v<1e-290&&(r.t==='pow'||r.t==='fn');})); // e^(2x) too large for a number, or its reciprocal rounded to 0
 const test=(env,far)=>{
  if(!fits(env))return null;
  const u=f(env),v=g(env),nu=Number.isNaN(u),nv=Number.isNaN(v);if(nu&&nv||Math.abs(u)===Infinity||Math.abs(v)===Infinity)return null;
  if(nu){out.wider.push(env);return null;}if(nv){out.narrower.push(env);return null;}
  const m=Math.max(p(env),q(env),Math.abs(u),Math.abs(v)),d=Math.abs(u-v);if(!Number.isFinite(m))return null;
  if(d<=1e-11*m){agree++;return true;}if(d>1e-6*m){if(far&&burst(env))return null;differ.push({env,a:u,b:v});return false;}
  if(!far){unsure++;close.push({env});}return null;
 };
 for(let k=0;k<(names.length?agree+differ.length<8?90:46:1);k++){
  const env=Object.fromEntries(names.map((s,i)=>{const [n,d=1]=pick(k%14,i),z=(k*.6180339887+i*.4142135+.137)%1;return [s,k<14?n/d:+(k<26?2*z-1:k<38?8*z-4:k<46?24*z-12:100*z-50).toFixed(3)];}));
  test(env);
 }
 // samples alone miss the other side of |x − 80|: every interval between the turning points is tested, for every letter
 let lost=false;
 if(!poly&&names.length&&!differ.length){
  const whole=sub(a,b),bent=names.length>1?letters(...R.branches(whole)):names,rest=names.length>1?[[2,3,5,7,11],[-3,1.5,-2,4,.5],[.5,-7,20,-1,3]]:[[]];
  if(bent.length>4)lost=true;
  else for(const n of bent)for(const l of rest){
   const others=Object.fromEntries(names.filter(s=>s!==n).map((s,i)=>[s,l[i%5]])),T=R.turns(put(whole,others),n,x.tick),cut=(x.given?.or||[]).flat().filter(r=>r.l&&letters(r.l,r.r).includes(n)).flatMap(r=>R.turns(div(num(1),put(sub(r.l,r.r),others)),n,x.tick).points);
   if(!T.sure)lost=true;
   for(const q of R.probes([...new Set([...T.points,...cut])].sort((u,v)=>u-v)))for(const v of q)if(test({...others,[n]:v},true)!==null)break;
   for(let i=0;i<20;i++)for(const s of [1,-1]){const v=s*Math.round(200*1.9**i),was=[out.wider.length,out.narrower.length];test({...others,[n]:v},true);out.wider.length=was[0];out.narrower.length=was[1];}
  }
  if(lost&&!differ.length)return {r:'unsure',why:BENDS};
 }
 const v=done('numeric');
 if(v.r==='unsure'&&close.length&&!differ.length){const c=near({env:close[0].env});if(c)return c;}
 if(v.r==='yes'&&count(a)+count(b)<90)try{
  const e=I.simplify(I.symbolic(sub(a,b)));if(e.t==='N'&&e.n===0n)v.basis='symbolic';
 }catch(e){if(!(e instanceof I.MathError||e instanceof RangeError||e.message==='div0'))throw e;}
 return v.r==='no'&&near(v)||v;
 function near(v){ // is the whole difference explained by decimals that the student rounded?
  const y=x.rough&&!uneven(a)?{...x,rough:'tens'}:x,copied=decimals(a,!!y.rough),[s,t,strict]=[slack(a,y,null),slack(b,y,copied),slack(b,y,copied,b,!within(a,r=>['fn','div'].includes(r.t)||r.t==='sym'&&'πe'.includes(r.n)))];if(!s&&!t)return null; // √2 · 1,41 = 1,41 · 1,41 has something to round
  const F=I.compile(a),G=I.compile(b);let ok=0,worst=0;
  for(const {env} of [...differ,...close,v]){
   const o=Object.fromEntries(Object.entries(env).map(([k,w])=>[k,typeof w==='number'?w:R.num(w)])),u=F(o),w=G(o),tol=(s?s(o):0)+(t?t(o):0),d=Math.abs(u-w);
   if(!(d<=tol*1.0001+1e-12*Math.abs(u)))return null;
   if(!names.length&&tol>.3*Math.abs(u))return {r:'unsure',why:COARSE};
   if(d>((s?s(o):0)+(strict?strict(o):0))*1.0001+1e-12*Math.abs(u))return {r:'unsure',why:'Ne mogu razlikovati zaokružen broj od prepisanog. Uz zaokruženu vrijednost napiši ≈ i više znamenki.'};
   ok++;worst=Math.max(worst,d);
  }
  return ok?{r:'yes',basis:'round',worst,wider:[],narrower:[]}:null;
 }
}
// The tree with a free sign #1, #2… in front of every square root and absolute value, at most five
function signed(t,n=0){const mark=q=>mapTree(q,r=>r.t==='fn'&&(r.n==='sqrt'||r.n==='abs')&&n<5?mul(sym('#'+(++n)),{...r,a:r.a.map(mark)}):null),r=mark(t);return [r,n];}
const signsOf=(k,n)=>Object.fromEntries(Array.from({length:n},(_,i)=>['#'+(i+1),k>>i&1?-1:1]));
const INSIDE='Jednakost unutar retka ne vrijedi.',COARSE='Zaokruživanje je pregrubo za provjeru. Ostavi više znamenki.';
// After ≈ a whole number is a rounded result only when it stands alone: x ≈ 2, x ≈ −2, x ≈ 46° or x ≈ 2 + 2kπ, never 7/2 or the 2 in 2kπ
const inDegrees=t=>t.t==='div'&&t.a.t==='mul'&&t.a.b.n==='π'&&t.b.s==='180'; // 46° is read as 46·π/180
const lone=(t,x,deg=true)=>{
 if(t.from)return lone(t.from,x,deg);const o=open(t);if(o.t==='num')return o.s.includes('.')?[]:[o];if(o.t==='neg')return lone(o.a,x,deg);
 if(inDegrees(o))return deg?lone(o.a.a,x):[];
 const l=['add','sub'].includes(o.t)?terms(o):[],rest=l.filter(([,q])=>!turn(q,x));return l.length&&rest.length===1&&l.length>1?lone(rest[0][1],x,deg):[];
};
const turn=(t,x)=>letters(t).some(n=>n!==x.name&&!x.letters.has(n)&&/[kmnl]/.test(n)); // a term with the k of a period
// Largest change of a tree when its rounded decimals move by half of the last digit; null when it has none. `ref` holds
// the decimals of the line it is compared with (null: only decimals rounded earlier count); each of them is used once.
// With `again` they may be copied more than once. In a rough look (x.rough, see `run`) every whole number after ≈ counts as rounded
// too, in tens or hundreds when it ends in zeros, unless it is copied, an exponent, part of a period or, as a solution, of an angle such as 3π/4;
// x.rough = 'tens', when the previous line has only whole numbers, takes just the ones that end in zeros. `side` is the part of the tree that the student wrote after the sign, when the tree is a difference of two sides.
// With `tied` (the line is not yet x ≈ …) a lone 0 or a number copied from the line before is exact, so x²+1,55x−2,99 ≈ 0 gets no play from it.
function slack(t,x,ref,side=t,again=false){
 const left=[...(ref||[])],list=[],alone=!ref?[]:x.about?lone(side,x).filter(r=>!x.tied||r.s!=='0'&&!ref.includes(r.s)):x.rough?lone(side,x).filter(r=>!lone(side,x,false).includes(r)):[],whole=x.about&&ref&&x.rough,degrees=alone.length?alone.filter(r=>!lone(side,x,false).includes(r)):[];
 const walk=(r,fixed,exact)=>{
  if(r.t==='num'){
   const single=alone.includes(r),soft=x.soft.has(r.s)&&(r.s.includes('.')||!fixed);
   if(!single&&!soft){const j=left.indexOf(r.s);if(j>=0){if(!again)left.splice(j,1);return r;}if(!ref||!r.s.includes('.')&&(!whole||exact||whole==='tens'&&!round0(r.s)))return r;}
   if(single)x.lone.add(r.s);list.push([r.s,(whole&&!degrees.includes(r)?half0:half)(r.s)]);return sym('#'+list.length);
  }
  if(r.t==='ako')return r;if(r.t==='fn')return {...r,a:r.a.map(q=>walk(q,fixed,exact))};
  const o={...r},part=['mul','div'].includes(r.t),spin=part&&turn(r,x),k=fixed||part&&letters(r).includes('π')||spin,sure=exact||spin||inDegrees(r)||x.angle&&part&&within(r,q=>q.n==='π');
  for(const q of ['a','b','m'])if(o[q])o[q]=walk(o[q],k||q==='b'&&(r.t==='div'||r.t==='pow'),sure||q==='b'&&r.t==='pow');
  return o;
 },e=walk(t,false,false);
 if(!list.length)return null;
 const f=I.compile(e),base=Object.fromEntries(list.map(([s],i)=>['#'+(i+1),+s]));
 return o=>{const v={...o,...base},y=f(v);return list.reduce((s,[q,h],i)=>{const k='#'+(i+1);return s+Math.max(...[h,-h].map(d=>Math.abs(f({...v,[k]:+q+d})-y)||0));},0);};
}
// Something in the line that one rounds: a root or another function, π, e, a decimal, for an equation also a power of the unknown
const uneven=(t,w)=>within(t,r=>r.t==='fn'||r.t==='sym'&&'πe'.includes(r.n)||r.t==='num'&&r.s.includes('.')||!!w&&r.t==='pow'&&letters(r.a).includes(w));
const constant=(a,b,x)=>{ // k with a = k·b, as a tree, or null
 const f=I.compile(a),g=I.compile(b),names=letters(a,b);
 for(let k=0;k<14;k++){
  const q=names.map((s,i)=>[s,pick(k,i)]);let c=null;
  try{const e=Object.fromEntries(q.map(([s,v])=>[s,R.Q(...v.map(BigInt))])),u=R.value(a,e),v=R.value(b,e);if(u&&v&&v.n&&u.n)c=R.value(div(sym('a'),sym('b')),{a:u,b:v});}catch(e){if(!(e instanceof R.NotExact))throw e;}
  if(c){const t=div(num(c.n<0n?-c.n:c.n),num(c.d)),w=c.n<0n?neg(t):t,s=same(a,mul(w,b),x);return clean(s)?{tree:w,v:R.num(c),basis:s.basis}:null;}
  const o=Object.fromEntries(q.map(([s,v])=>[s,v[0]/(v[1]||1)])),r=f(o)/g(o);
  if(Number.isFinite(r)&&r){const w=I.literal(+r.toPrecision(15)),s=same(a,mul(w,b),x);return clean(s)?{tree:w,v:r,basis:s.basis}:null;}
 }
 return null;
};
const clean=s=>s.r==='yes'&&s.basis!=='round'&&!s.wider.length&&!s.narrower.length;
// ---------- verdicts ----------
const BASIS={exact:'Provjereno točnim razlomcima.',points:'Provjereno točnim razlomcima u više točaka. To nije dokaz.',symbolic:'Provjereno simbolički i brojčano.',numeric:'Provjereno brojčano, u više točaka. To nije dokaz.',round:'Jednako do na zaokruživanje.'};
const ok=(basis,text,o={})=>({state:'ok',basis,text,proof:BASIS[basis]||basis,...o}),bad=(kind,text,o={})=>({state:'bad',kind,text,...o}),unknown=(text,o={})=>({state:'unknown',text,...o});
const RULES={
 sign:['Pogledaj predznake u ovom koraku.','Kad bi jedan član imao suprotan predznak, redak bi slijedio iz prethodnog.'],
 whole:['Pogledaj predznak cijelog izraza.','Redak je točno suprotan od onoga što slijedi iz prethodnog.'],
 factor:['Pogledaj brojčani faktor ispred izraza.',''],
 bracket:['Pogledaj zagradu ispred koje je minus.','Minus ispred zagrade mijenja predznak svakom članu u njoj.'],
 distribute:['Pogledaj množenje zagrade.','Faktor ispred zagrade množi svaki član u njoj.'],
 square:['Pogledaj kvadrat zbroja ili razlike.','Kvadrat zbroja ima tri člana: a² + 2ab + b².'],
 rootsum:['Pogledaj korijen zbroja.','Korijen zbroja nije zbroj korijena.'],
 logsum:['Pogledaj logaritam zbroja.','Logaritam zbroja nije zbroj logaritama. Zbroj logaritama je logaritam umnoška.'],
 cancel:['Pogledaj što je skraćeno u razlomku.','Kratiti se može samo faktor cijelog brojnika, ne jedan pribrojnik.'],
 powers:['Pogledaj eksponente.','Pri množenju potencija iste baze eksponenti se zbrajaju, a pri potenciranju potencije množe.'],
 fractions:['Pogledaj zbrajanje razlomaka.','Razlomci se zbrajaju na zajedničkom nazivniku, a nazivnici se ne zbrajaju.'],
 linear:['Pogledaj funkciju zbroja.','Funkcija zbroja općenito nije zbroj funkcija.'],
 coef:['',''],
 move:['Pogledaj član koji je prešao na drugu stranu.','Član koji prelazi preko znaka jednakosti mijenja predznak.'],
 flip:['Pogledaj smjer znaka nejednakosti.','Pri množenju ili dijeljenju negativnim brojem znak nejednakosti se okreće.'],
 lost:['Provjeri jesu li zapisana sva rješenja, i slučaj kad je izraz kojim se dijeli 0.','Prije dijeljenja izrazom s nepoznanicom treba posebno provjeriti kad je on 0. Jednadžba x² = a za a > 0 ima dva rješenja.'],
 added:['Uvrsti svako rješenje u prethodni redak.','Rješenje mora zadovoljiti i prethodni redak.'],
 chain:['Pogledaj složenu funkciju.','Derivacija složene funkcije množi se derivacijom unutarnje funkcije.'],
 product:['Pogledaj derivaciju umnoška.','Derivacija umnoška je u′v + uv′, a ne u′v′.'],
 quotient:['Pogledaj derivaciju kvocijenta.','Derivacija kvocijenta je (u′v − uv′)/v².'],
 power:['Pogledaj derivaciju potencije.','Pri deriviranju potencije eksponent se spušta kao faktor i smanjuje za 1.'],
 trig:['Pogledaj derivacije sinusa i kosinusa.','Derivacija kosinusa ima minus, a derivacija sinusa nema.'],
 inner:['Pogledaj faktor koji dolazi od unutarnje funkcije ili od eksponenta.',''],
 swap:['Je li ovo derivacija umjesto primitivne funkcije?','Redak je jednak derivaciji podintegralne funkcije.'],
 bounds:['Pogledaj predznake i redoslijed granica.','Redak je točno suprotan od prethodnog. Vrijednost integrala je F(b) − F(a), gornja granica minus donja.'],
 region:['Provjeri predznak svakog faktora na brojevnom pravcu.','Pri množenju izrazom s nepoznanicom posebno se gleda slučaj kad je on negativan.'],
 row:['',''],arith:['Ponovi račun u ovom koraku.',''],other:['Usporedi redak s prethodnim član po član.','']};
const withKind=(v,kind,more)=>({...v,kind,hint:RULES[kind][0],rule:more||RULES[kind][1]});
// ---------- likely kind of the error: one wrong rule applied once gives exactly the student's line ----------
const terms=(r,s=1)=>{r=open(r);return r.t==='add'?[...terms(r.a,s),...terms(r.b,s)]:r.t==='sub'?[...terms(r.a,s),...terms(r.b,-s)]:r.t==='neg'?terms(r.a,-s):[[s,r]];};
const total=l=>l.reduce((a,[s,t])=>a?s>0?add(a,t):sub(a,t):s>0?t:neg(t),null)||num(0);
const isSum=r=>['add','sub'].includes(open(r).t),two=r=>r.t==='num'&&r.s==='2';
function wrong(r){ // [[kind, tree]] for one node
 const o=[],a=r.a&&open(r.a),b=r.b&&open(r.b),fn=(n,q)=>({t:'fn',n,a:[q]});
 const partly=l=>total([[-l[0][0],l[0][1]],...l.slice(1)]);
 if(r.t==='sub'&&isSum(b))o.push(['bracket',add(r.a,partly(terms(b)))]);
 if(r.t==='neg'&&isSum(a))o.push(['bracket',partly(terms(a))]);
 if(r.t==='mul')for(const [k,s] of [[a,b],[b,a]])if(isSum(s)){const l=terms(s);o.push(['distribute',total([[l[0][0],mul(k,l[0][1])],...l.slice(1)])]);const m=k.t==='neg'?k.a:null;if(m)o.push(['bracket',total(l.map(([z,t],i)=>[i?z:-z,mul(m,t)]))]);}
 if(r.t==='pow'&&isSum(a)&&two(r.b)){const l=terms(a),sq=t=>({t:'pow',a:t,b:num(2)});o.push(['square',total(l.map(([s,t])=>[s,sq(t)]))],['square',total(l.map(([,t])=>[1,sq(t)]))]);}
 if(r.t==='fn'&&r.a.length===1){
  const u=open(r.a[0]);
  if(isSum(u)){const v=total(terms(u).map(([s,t])=>[s,fn(r.n,t)]));if(r.n==='sqrt')o.push(['rootsum',v],['rootsum',total(terms(u).map(([s,t])=>{t=open(t);return [s,t.t==='pow'&&two(t.b)?t.a:fn(r.n,t)];}))]);else if(['ln','log','log2'].includes(r.n))o.push(['logsum',v]);else if(r.n!=='abs')o.push(['linear',v]);}
  if(['ln','log','log2'].includes(r.n)&&u.t==='mul')o.push(['logsum',mul(fn(r.n,u.a),fn(r.n,u.b))]);
 }
 if(r.t==='div'){
  if(isSum(a)){const l=terms(a);l.forEach((q,i)=>o.push(['cancel',total(l.map((p,j)=>[p[0],i===j?div(p[1],r.b):p[1]]))]));}
  if(isSum(b))o.push(['cancel',total(terms(b).map(([s,t])=>[s,div(r.a,t)]))]);
 }
 const pw=q=>q.t==='pow'?[q.a,q.b]:[q,num(1)];
 if(r.t==='mul'){const [p,m]=pw(a),[q,n]=pw(b);if(I.plain(p)===I.plain(q)&&(a.t==='pow'||b.t==='pow'))o.push(['powers',{t:'pow',a:p,b:mul(m,n)}]);}
 if(r.t==='pow'&&a.t==='pow')o.push(['powers',{t:'pow',a:a.a,b:add(a.b,r.b)}]);
 if((r.t==='add'||r.t==='sub')&&a.t==='div'&&b.t==='div')o.push(['fractions',div({t:r.t,a:a.a,b:b.a},add(a.b,b.b))],['fractions',div({t:r.t,a:a.a,b:b.a},mul(a.b,b.b))]);
 return o;
}
function mutants(t){ // the tree with one node replaced by a wrong rewriting
 const out=[];
 const walk=(r,put)=>{
  if(out.length>60)return;for(const [k,w] of wrong(r))out.push([k,put(w)]);
  if(r.t==='fn')r.a.forEach((q,i)=>walk(q,v=>put({...r,a:r.a.map((p,j)=>i===j?v:p)})));
  else if(r.t!=='ako'&&r.t!=='mask'&&r.t!=='call')for(const k of ['a','b'])if(r[k])walk(r[k],v=>put({...r,[k]:{t:'par',a:v}}));
 };
 walk(t,q=>q);
 const l=terms(t);if(l.length>1&&l.length<9)l.forEach((q,i)=>out.push(['sign',total(l.map((p,j)=>i===j?[-p[0],p[1]]:p))]));
 return out;
}
// The only kind among [kind, tree] that `hit` accepts, otherwise null
function unique(list,hit){let kind=null;for(const [k,t] of list){if(k===kind)continue;let h=false;try{h=hit(t);}catch(e){if(!(e instanceof I.MathError||e instanceof R.NotExact||e instanceof RangeError||e.message==='div0'))throw e;}if(h){if(kind&&kind!=='sign')return k==='sign'?kind:null;kind=k;}}return kind;}
const quick=(a,b)=>{const f=I.compile(a),g=I.compile(b),n=letters(a,b);let seen=0;for(let k=0;k<9;k++){const o=Object.fromEntries(n.map((s,i)=>{const [p,q=1]=pick(k,i);return [s,p/q];})),u=f(o),v=g(o);if(Number.isNaN(u)||Number.isNaN(v))continue;seen++;if(Math.abs(u-v)>1e-9*Math.max(1,Math.abs(u),Math.abs(v)))return false;}return seen>1||!n.length&&seen>0;};
const equalTo=(b,x)=>t=>quick(t,b)&&same(t,b,{...x,soft:new Set(),known:new Set(decimals(b,true))}).r==='yes';
// The search for the kind has its own short time and never changes the verdict; it is skipped when only the verdict counts
const search=(x,v,fallback,f)=>x.plain?withKind(v,fallback):x.brief(f,()=>withKind(v,fallback));
function exprKind(v,a,b,x){return search(x,v,'other',()=>findKind(v,a,b,x));}
function findKind(v,a,b,x){
 const w=x.name||'x',k=constant(b,a,x);
 if(k&&k.v===-1&&letters(a,b).length)return withKind(v,'whole');
 const kind=letters(a,b).length?unique(mutants(a),equalTo(b,x)):numberKind(a,b,x);if(kind)return withKind(v,kind);
 if(k&&letters(a,b).length&&[k.v,1/k.v].some(q=>Math.abs(q-Math.round(q))<1e-9)){return withKind(v,'factor','Redak je '+A.number(Math.abs(k.v)>1?k.v:1/k.v)+' puta '+(Math.abs(k.v)>1?'veći':'manji')+' od onoga što slijedi iz prethodnog.');}
 const p=[a,b].map(t=>letters(a,b).length===1?poly(t,w):null);
 if(p[0]&&p[1]){
  const l=[];for(let i=0;i<Math.max(p[0].length,p[1].length);i++)if(Math.abs((p[0][i]||0)-(p[1][i]||0))>1e-9)l.push(i);
  if(l.length&&l.length<Math.max(...p.map(q=>q.filter(Boolean).length)))return {...withKind(v,'coef'),hint:'Razlikuju se samo '+l.reverse().map(i=>i?'članovi uz '+w+(i>1?'^'+i:''):'članovi bez '+w).join(' i ')+'.'};
 }
 return withKind(v,letters(a,b).length?'other':'arith');
}
// Plain numbers can agree by chance, so only rewritings with a telling value count
const numberKind=(a,b,x)=>{const v=I.compile(b)({});return Number.isInteger(v)&&Math.abs(v)<20?null:unique(mutants(a).filter(([k])=>['bracket','fractions','square','powers','rootsum'].includes(k)),equalTo(b,x));};
const poly=(t,w)=>{try{return I.poly(w==='x'?t:I.substitute(t,w,sym('x')));}catch(e){if(e instanceof I.MathError||e instanceof RangeError||e.message==='div0')return null;throw e;}};
// ---------- expressions ----------
const ALWAYS='prethodni redak';
function judgeTrees(a,b,x,{what='vrijednost',kinds=exprKind,left=ALWAYS+' ima '+what,right='ovaj',own=false}={}){
 const odd=x.name&&letters(b).filter(n=>n!==x.name&&!letters(a).includes(n)&&!x.letters.has(n));
 if(odd?.length)return unknown('Slovo '+odd.join(', ')+' nije u zadatku, pa redak ne mogu usporediti s prethodnim.');
 const s=same(a,b,x);
 if(s.r==='unsure')return unknown(s.why||'Jednakost ovih dvaju redaka ne mogu pouzdano provjeriti.');
 if(s.r==='no'){
  // a plain number would be the answer itself, so only the direction is told
  const val=v=>typeof v==='number'?v:R.num(v),counter=!own&&!Object.keys(s.env).length?'ovaj redak ima vrijednost '+shown(s.b)+', a prethodni ima '+(val(s.a)>val(s.b)?'veću.':'manju.'):(Object.keys(s.env).length?'Za '+where(s.env)+' ':'')+left+' '+shown(s.a)+', a '+right+' '+shown(s.b)+'.',c=counter[0].toUpperCase()+counter.slice(1);
  if(s.cond)return unknown('Redak ne vrijedi za sve vrijednosti. Ako je u zadatku zadan uvjet, upiši ga u polje Uvjeti, na primjer x > 0.',{counter:c,given:true});
  return kinds(bad('other','Redak nije jednak prethodnom.',{counter:c}),a,b,x);
 }
 const warn=[],n=l=>letters(a,b).length===1&&l.length<4?l.map(where).join(', '):'';
 if(s.wider.length)warn.push(n(s.wider)?'Vrijedi uz uvjet: '+n(s.wider).replaceAll('=','≠')+'. Ondje prethodni redak nije definiran.':'Prethodni redak nije definiran svugdje gdje i ovaj. Zadrži njegov uvjet.');
 if(s.narrower.length)warn.push(n(s.narrower)?'Ovaj redak nije definiran za '+n(s.narrower)+', a prethodni jest.':'Područje definicije je uže nego u prethodnom retku, na primjer za '+where(s.narrower[0])+' ovaj redak nije definiran.');
 return ok(s.basis,s.basis==='round'?'Slijedi, uz zaokruživanje. Najveća nađena razlika je '+A.number(s.worst,2)+'.':'Slijedi iz prethodnog retka.',{warn});
}
const segments=s=>{const o=split(s,by(/^[=≈]/));if(o[0]==='')o.shift();return o;};
const about=s=>/≈/.test(s);
const EXPR={
 read(s,x){if(/[<>≤≥≠]|⇒/.test(s))stop('Ovdje se provjerava jednakost izraza. Za jednadžbu ili nejednadžbu odaberi drugu vrstu zadatka.');return segments(s).map(q=>({e:tree(q,x.opt)}));},
 judge:(a,b,x)=>judgeTrees(a.e,b.e,x),nums:o=>decimals(o.e,true),
 end(o){const c=count(o.e);if(c<8)return '';try{return count(I.toRaw(I.simplify(I.symbolic(o.e))))<.6*c?'Svi koraci slijede. Izraz se možda može još pojednostaviti.':'';}catch{return '';}}
};
// ---------- equations and inequalities in one unknown ----------
const FLIP={'<':'>','>':'<','≤':'≥','≥':'≤'};
const RELS=/^[=≈≠<>≤≥]/,EMPTY=/^(?:[a-z] ?∈ ?(?:∅|\{ ?\})|∅|nema (?:realnih )?rje[sš]enja)\.?$/i,EVERY=/^(?:[a-z] ?∈ ?(?:R|ℝ|⟨ ?-∞ ?[,;] ?\+?∞ ?⟩)|svaki realan broj|svi realni brojevi)\.?$/i;
function readSet(s,w,x){
 const parts=split(s,by(/^(?:∪|U )/));
 return parts.flatMap(p=>{
  const ends=q=>{let l=split(q,by(/^;/));if(l.length<2)l=split(q,by(/^, /));if(l.length<2&&/^[^,]*,[^,]*$/.test(q))l=q.split(',');return l.map(v=>v.trim());};
  if(/^\{.*\}$/.test(p)){const q=p.slice(1,-1);if(!/;|, /.test(q)&&/\d,\d/.test(q))stop('Zarez u skupu može biti i decimalni. Elemente odvoji znakom ;, na primjer {1; 2}.');return ends(q).map(v=>[{l:sym(w),r:tree(v,x.opt),op:'='}]);}
  const m=/^([([\]<⟨])(.*)([)\]>[⟩])$/.exec(p),l=m&&ends(m[2]);if(!m||l.length!==2)stop('Skup rješenja piši kao {1; 2} ili ⟨1; 2].');
  const out=[];if(!/^-\s*∞$/.test(l[0]))out.push({l:sym(w),r:tree(l[0],x.opt),op:m[1]==='['?'≥':'>'});if(!/^\+?\s*∞$/.test(l[1]))out.push({l:sym(w),r:tree(l[1],x.opt),op:m[3]===']'?'≤':'<'});
  return [out.length?out:[{op:'all'}]];
 });
}
function readPart(s,w,x,extra){ // one relation, a chain or a set; returns alternatives of lists of relations
 if(EMPTY.test(s))return [[{op:'none'}]];if(EVERY.test(s))return [[{op:'all'}]];
 const set=/^([a-zα-ω]) ?∈ ?(.*)$/i.exec(s);
 if(set){if(set[1]!==w)return [[]];return readSet(set[2],w,x);}
 const signs=[],side=split(s,q=>{const n=by(RELS)(q);if(n)signs.push(q[0]);return n;});
 if(!signs.length)stop('Ovdje treba jednadžba ili nejednadžba, na primjer x = 2.');
 const t=side.map(q=>tree(q,x.opt)),l=[];
 for(let i=0;i<signs.length;i++){
  const op=signs[i];
  if(i&&(op==='='||op==='≈')&&!letters(t[i],t[i+1]).includes(w)){extra.push([t[i],t[i+1]]);continue;} // x = 5/2 = 2,5
  l.push(open(t[i+1]).t==='sym'&&open(t[i+1]).n===w&&!letters(t[i]).includes(w)?{l:sym(w),r:t[i],op:FLIP[op]||op}:{l:open(t[i]),r:t[i+1],op:op==='≈'?'=':op});
 }
 return [l];
}
const explicit=(r,w)=>!!r.l&&r.l.t==='sym'&&r.l.n===w&&!letters(r.r).includes(w);
const cross=l=>l.reduce((a,b)=>a.flatMap(p=>b.map(q=>[...p,...q])),[[]]);
function readStatement(s,x){
 const w=x.name,extra=[];let or=[];
 // x ∈ <3, ∞>: the interval signs typed on a keyboard, only right after ∈ or ∪ so that they are never inequalities
 s=s.replace(/([∈∪] ?|\bU |^[SR] ?= ?)([<⟨[(])([^<>[\]⟨⟩]*)([>\])⟩])/g,(m,p,a,q,b)=>p+(a==='<'?'⟨':a)+q+(b==='>'?'⟩':b));
 s=s.replace(/ (?:[/|] ?[:·*+²√-]|\/ ?(?:ln|log|\^2)).*$/,'').replace(/^(?:rj(?:e[sš]enj[ea])?|odgovor|uvjeti?|domena|D(?:_?f)?|za|ako je)(?: ?[.:]+ ?| )(?=.*[=≈≠<>≤≥∈])/i,'').replace(/^[SR] ?(?:=|∈) ?(?=[{⟨[]|∅)/,w+' ∈ ').replace(/ v (?=[a-z]_?[\d₁-₉]? ?[=<>≤≥])/g,' ili '); // "/:2" on the right only says what comes next
 s=s.replace(/_\{([\d₁-₉ ,;]+)\}/g,'_$1').replace(/Δ/g,()=>x.index('Δ'));
 for(const n of [w,...Object.keys(x.defs||{})])s=s.replace(new RegExp('(^|[;,{] ?| )'+n+'_?(?:[1₁] ?[,;] ?[2₂]|[1-9₁-₉])(?= ?[=≈])','g'),(m,p)=>p+n+'\u0001');
 const named=s.includes('\u0001');s=s.replaceAll('\u0001','');
 s=s.replace(/(?<![a-zA-Z])(?:([a-zA-Z])(?:_(\d)|([₀-₉]))|([a-wA-W])(\d))(?![\d.,(])/g,(m,l,d,u,p,q)=>x.index((l||p)+(u||'₀₁₂₃₄₅₆₇₈₉'[+(d??q)])));
 const pair=split(s,(q,i)=>i&&s.slice(0,i).includes('=')?new RegExp('^ ?(?:/ ?| )(?='+w+' ?[=≈])').exec(q)?.[0].length||0:0),both=pair.length>1&&pair.every(q=>new RegExp('^'+w+' ?[=≈] ?[^=≈<>≤≥≠]*[^=≈<>≤≥≠ +*/·:^(-]$').test(q)&&!/ (?:ili|or|i) ?$|[;,∨∧]$/.test(q)); // x₁ = 1 x₂ = 2
 for(const alt of both?pair:split(s,by(/^(?: (?:ili|or) |∨)/i))){
  const signs=/[±∓]/.test(alt)?[alt.replaceAll('±','+').replaceAll('∓','-'),alt.replaceAll('±','-').replaceAll('∓','+')]:[alt];
  for(const q of signs){
   let l=split(q,by(/^(?: (?:i|and|te) |∧|;)/i));l=l.flatMap(p=>split(p,(v,i)=>i&&/^, ?(?=(?:[^,]|(?<=\d),(?=\d))*[=≈≠<>≤≥∈])/.test(v)&&!inNumber(p,i)&&/[=≈≠<>≤≥∈]/.test(p.slice(0,i))?1:0)).filter(p=>p&&!/^[a-z] ?∈ ?(?:Z|ℤ|N|ℕ|N0)\.?$/i.test(p));
   const parts=l.map(p=>readPart(p,w,x,extra));
   const values=parts.length>1&&parts.every(p=>p.length===1&&p[0].length===1&&p[0][0].op==='='&&(explicit(p[0][0],w)||x.defs?.[p[0][0].l?.n])&&new Set(parts.map(q=>q[0][0].l.n)).size===1);
   or.push(...(values||named&&parts.length>1?parts.flat():cross(parts)));
  }
 }
 or=or.map(l=>l.map(r=>{ // x = π/6 + 2kπ, also 2x = kπ
  if(!r.l||r.op!=='='||letters(r.r).includes(w))return r;
  if(!explicit(r,w)){
   if(letters(r.l).join()!==w||!letters(r.r).length)return r;const at=v=>I.compile(r.l)({[w]:v}),put=v=>({t:'par',a:I.substitute(r.l,w,num(v))});
   if(![2,3.5,-7].every(v=>Math.abs(at(v)-at(0)-v*(at(1)-at(0)))<1e-9)||at(1)===at(0))return r;r={...r,l:sym(w),r:{...div(sub(r.r,put(0)),sub(put(1),put(0))),from:r.r}};
  }
  const k=letters(r.r).filter(n=>!x.letters.has(n));
  return k.length===1&&/[kmnl]/.test(k[0])&&letters(r.r).length===1?{op:'family',e:r.r,k:k[0],l:r.l,r:r.r}:r;
 }));
 return named?{or,extra,index:true}:{or,extra};
}
const trees=o=>o.or.flat().flatMap(r=>r.l?[r.l,r.r]:[]);
const bind=(o,env)=>({or:o.or.map(l=>l.map(r=>r.l?{...r,l:put(r.l,env),r:put(r.r,env)}:r))});
const put=(t,env)=>Object.entries(env).reduce((a,[k,v])=>I.substitute(a,k,v<0?neg(num(-v)):num(v)),t);
const solved=(o,w)=>o.or.every(l=>l.every(r=>!r.l||r.op==='family'||explicit(r,w)));
// Would a solution that appears only in b come from squaring? Then it solves a with the sign of a root or of a side changed.
function squared(a,v,w){
 for(const r of a.or.flat()){
  if(!r.l||r.op!=='=')continue;const [s,m]=signed(r.l),[u,n]=signed(r.r,m),l=I.compile(s),g=I.compile(u);
  for(let k=0;k<2<<n;k++){const o={[w]:v,...signsOf(k>>1,n)},p=l(o),q=g(o)*(k&1?-1:1);if(Math.abs(p-q)<=1e-7*Math.max(1,Math.abs(p)))return true;}
 }
 return false;
}
function sidesAt(b,w,v,env={}){ // the first relation of b that fails at v, with both sides
 const one=b.or.length===1?b.or[0]:[];
 for(const r of one){if(!r.l||explicit(r,w))continue;const o={...env,[w]:v},l=I.compile(r.l)(o),q=I.compile(r.r)(o);if(Number.isNaN(l)||Number.isNaN(q))return 'nije definiran';if(!OPS[r.op](l-q)&&A.number(l)!==A.number(q))return 'ima lijevu stranu '+A.number(l)+', a desnu '+A.number(q);}
 return 'nije ispunjen';
}
// Lines beside the chain: a new letter (t = x², D = b² − 4ac) and conditions (x ≠ 2, x > 0). null = an ordinary line.
function beside(a,b,x){
 const w=x.name,rel=b.or.flat(),fam=rel.filter(r=>r.op==='family').map(r=>r.k),defs=x.defs=x.defs||{},side={define:true};
 for(const [n,t] of Object.entries(defs)){const f=q=>I.substitute(q,n,{t:'par',a:t});for(const r of rel)if(r.l&&r.op!=='family'){r.l=f(r.l);r.r=f(r.r);}}
 const fresh=t=>letters(t).filter(n=>n!==w&&!x.letters.has(n)&&!fam.includes(n)),news=[...new Set(trees(b).flatMap(fresh))];
 for(const l of b.or)for(const r of [...l])if(news.length&&r.op==='='&&r.l.t==='sym'&&news.includes(r.l.n)&&letters(r.r).includes(w)&&!fresh(r.r).length&&b.or.length===1){defs[r.l.n]=r.r;l.splice(l.indexOf(r),1);}
 if(news.length&&!b.or[0].length)return ok('Oznaka vrijedi u sljedećim recima.','Uvedena je oznaka '+news[0]+'.',side);
 if(news.length&&news.every(n=>defs[n]))return beside(a,b,x);
 if(news.length)return unknown('Slovo '+news.join(', ')+' nije u zadatku, pa njegovo značenje ne mogu provjeriti.'+(b.extra.length?' Račun u retku je točan.':''),side);
 const eq=o=>o.or.flat().some(r=>r.op==='='||r.op==='family'||r.op==='none');
 if(eq(b)||!rel.length||rel.some(r=>r.op==='all')||letters(...trees(b),...trees(x.base)).some(n=>n!==w))return null;
 const r=R.compare(x.base,b,{x:w,given:x.given,tick:x.tick}),implied=!r.lost.length&&!r.unsure,note=(t)=>ok(r.exact?'exact':'Provjereno brojčano. To nije dokaz.',t,side);
 if(implied&&r.cells.some(c=>c.a===null)&&r.cells.every(c=>(c.a===null)===(c.b!==true)))return {...note('Ovo je područje definicije zadatka.'),domain:!eq(x.base)&&rel.some(r=>r.op!=='≠')};
 if(!eq(x.base)&&rel.some(r=>r.op!=='≠'))return null;
 return implied?note('Uvjet vrijedi za sva rješenja zadatka.'):unknown('Uvjet izostavlja dio rješenja zadatka. Ako promatraš samo jedan slučaj, provjeri i drugi.',side);
}
// Did an earlier line write a condition that rules out every added value?
const noted=(r,x)=>!!r.over?.length&&r.over.every(v=>(x.notes||[]).some(o=>o.or.every(l=>l.some(q=>q.l&&(()=>{const d=I.compile(sub(q.l,q.r))({[x.name]:v});return Number.isNaN(d)||(q.op==='≠'?Math.abs(d)<1e-9:!OPS[q.op](d));})()))));
// Letters that the task does not have. a, b, c are the coefficients of the last quadratic as it was written, D (or Δ) is its
// discriminant, and any other letter means what the student wrote. The student may have multiplied that equation without saying so:
// `scale` holds the multipliers that their own numbers show, null = none shown yet. Memory {vals, scale, quad} is returned, not changed.
const foreign=(b,x)=>{const fam=b.or.flat().filter(r=>r.op==='family').map(r=>r.k);return letters(...trees(b),...(b.extra||[]).flat()).filter(n=>n!==x.name&&!x.letters.has(n)&&!x.defs?.[n]&&!fam.includes(n));};
const stranger=l=>'Slovo '+l.join(', ')+' nije u zadatku, pa njegovo značenje ne mogu provjeriti.';
const ABC=['a','b','c'],DISC=sub({t:'pow',a:sym('b'),b:num(2)},mul(mul(num(4),sym('a')),sym('c')));
const within=(t,f)=>f(t)||kids(t).some(q=>within(q,f)),isDisc=t=>letters(t).join()==='a,b,c'&&quick(t,DISC);
const exactTree=v=>{const t=div(num(v.n<0n?-v.n:v.n),num(v.d)),q=v.d===1n?t.a:t;return {t:'par',a:v.n<0n?neg(q):q};};
const near=(u,v)=>Math.abs(u-v)<=1e-9*Math.max(1,Math.abs(u),Math.abs(v));
function quadratic(o,x){ // {c:{a,b,c}, std: one side is 0, clash: a letter is taken, e: exact values} or null
 const l=o.or.length===1?o.or[0]:[];if(l.length>1)return l.reduceRight((q,r)=>q||quadratic({or:[[r]],with:l},x),null); // t = 2^x; t² − 5t + 4 = 0
 const r=l[0];if(!r?.l||r.op!=='=')return null;
 const names=letters(r.l,r.r),w=names.includes(x.name)?x.name:names.find(n=>x.defs?.[n]||o.with?.some(z=>z!==r&&z.l?.t==='sym'&&z.l.n===n&&letters(z.r).includes(x.name))),P=sub(r.l,r.r);
 if(!w||names.some(n=>n!==w&&!x.letters.has(n))||count(P)>120||!algebraic(P))return null;
 const at=v=>({t:'par',a:I.substitute(P,w,{t:'par',a:num(v)})}),less={t:'par',a:I.substitute(P,w,{t:'par',a:neg(num(1))})};
 const q=[div(sub(add(at(1),less),mul(num(2),at(0))),num(2)),div(sub(at(1),less),num(2)),at(0)].map(t=>({t:'par',a:t})),v=sym(w);
 if(quick(q[0],num(0))||!quick(P,add(add(mul(q[0],{t:'pow',a:v,b:num(2)}),mul(q[1],v)),q[2])))return null;
 let e=null;try{e=q.map(t=>letters(t).length?null:R.value(t,{}));}catch(z){if(!(z instanceof R.NotExact||z instanceof RangeError))throw z;}
 e=e?.every(Boolean)?e:null;const zero=t=>open(t).t==='num'&&+open(t).s===0,c=e?e.map(exactTree):q;
 return {c:Object.fromEntries(ABC.map((n,i)=>[n,c[i]])),e,std:zero(r.l)||zero(r.r),clash:ABC.some((n,i)=>(n===w||n===x.name||x.letters.has(n)||x.defs?.[n])&&!quick(sym(n),q[i]))};
}
// The same coefficients; an equation without 0 on one side can be read with either sign
const sameQuad=(p,q)=>!!p&&ABC.every(n=>quick(p.c[n],q.c[n]))||!!p&&!(p.std&&q.std)&&ABC.every(n=>quick(p.c[n],neg(q.c[n])));
const rational=v=>{for(let d=1;d<=400;d++){const n=Math.round(v*d);if(n&&Math.abs(v*d-n)<1e-8)return [n,d];}return null;};
const ONE=[1,1],isOne=k=>k[0]===k[1];
// Multipliers k of the equation for which all pairs p = q hold: [] = certainly none, null = not known. `up` gives p and q in a, b, c.
function scales(pairs,e){
 if(!e)return null;const c=e.map(R.num),out=[];
 for(const sign of [1,-1]){
  let k=null,no=false;
  for(const pair of pairs){
   const [f,g]=pair.map(t=>I.compile(t)),v=[1,2,3].map(m=>{const o=Object.fromEntries(ABC.map((n,i)=>[n,sign*m*c[i]]));return [f(o),g(o)];});
   if(v.flat().some(z=>!Number.isFinite(z)))return null;if(v.every(([p,q])=>near(p,q)))continue;
   if(v.every(([p,q])=>near(p,0)!==near(q,0))){no=true;break;}if(v.some(([p,q])=>near(p,0)||near(q,0)))return null;
   const h=v.map(([p,q])=>p/q),d=Math.log2(h[1]/h[0]);if(Number.isNaN(d)||!near(h[2]/h[0],3**d))return null;
   const one=near(d,0)||h[0]<0?null:rational(h[0]**(-1/d));if(!one||k&&!near(k[0]/k[1],one[0]/one[1])){no=true;break;}k=one;
  }
  if(!no&&k)out.push([sign*k[0],k[1]]);
 }
 return out;
}
function judgeOwn(a,b,x,own,m){ // a line with letters that the task does not have
 const w=x.name,q=m.quad,delta=x.delta(),isD=n=>(n==='D'||n===delta)&&!x.letters.has(n),variable=t=>letters(t).some(n=>n===w||x.defs?.[n]);
 const rels=[...new Set(b.or.flat())],alone=rels.filter(r=>r.l&&r.op!=='family'&&!variable(r.l)&&!variable(r.r)&&b.or.every(l=>l.includes(r))),or=b.or.map(l=>l.filter(r=>!alone.includes(r))),main=or.some(l=>l.length);
 const vals={...m.vals},pairs=[],coefs=[],defs=[],signs=[],usual=n=>q&&(isD(n)||ABC.includes(n)&&!q.clash);
 const fill=(t,values)=>{for(let i=0;i<6;i++){const l=letters(t).filter(n=>n!==w&&!x.letters.has(n)&&Object.hasOwn(values,n));if(!l.length)return t;const z=l.reduce((u,n)=>I.substitute(u,n,{t:'par',a:values[n]}),t);if(count(z)>NODES)return t;t=z;}return t;};
 for(const r of alone){
  const n=r.op==='='&&r.l.t==='sym'&&own.includes(r.l.n)?r.l.n:null;
  if(!n){if(r.op==='=')pairs.push([r.l,r.r]);else signs.push(r);continue;}
  if(Object.hasOwn(vals,n)&&count(vals[n])>2){pairs.push([vals[n],r.r]);continue;} // S = a + b, then S = 5 is a calculation
  if(usual(n)&&!letters(fill(r.r,vals)).includes(n)){delete vals[n];coefs.push(r);pairs.push([r.l,r.r]);}else defs.push(r);
 }
 pairs.push(...b.extra);
 const known={...Object.fromEntries([['D',DISC],[delta,DISC]].filter(([n])=>n&&q&&isD(n))),...vals};
 const up=t=>fill(t,known),raw=[...pairs.flat(),...signs.flatMap(r=>[r.l,r.r]),...or.flat().flatMap(r=>r.l?[r.l,r.r]:[])];
 const lent=q?ABC.filter(n=>!x.letters.has(n)&&!Object.hasOwn(vals,n)&&!x.defs?.[n]&&n!==w):[],deep=raw.map(up),used=n=>deep.some(t=>letters(t).includes(n)),depends=lent.some(used);
 const times=k=>q.e?Object.fromEntries(ABC.map((n,i)=>[n,exactTree(R.value(mul(sym('p'),sym('q')),{p:q.e[i],q:R.Q(BigInt(k[0]),BigInt(k[1]))}))])):isOne(k)?q.c:Object.fromEntries(ABC.map(n=>[n,mul(k[0]===-k[1]?neg(num(1)):div(num(k[0]),num(k[1])),q.c[n])]));
 const at=k=>{const c=q?times(k):{},values={...Object.fromEntries(lent.map(n=>[n,c[n]])),...known};return t=>fill(t,values);};
 const put=at(ONE),left=letters(...raw.map(put)).filter(n=>own.includes(n)),taken=q?.clash&&lent.some(n=>raw.some(t=>letters(up(t)).includes(n)&&letters(t).includes(n)));
 const keep=(o)=>({...m,vals,...o}),learn=()=>{for(const r of defs){const n=r.l.n,was=vals[n];if(letters(r.r).includes(n))continue;if(was&&I.plain(was)!==I.plain(r.r))for(const k of Object.keys(vals))if(letters(vals[k]).includes(n))delete vals[k];vals[n]=r.r;}};
 const late=(text,o)=>unknown(text,{define:true,mem:m,...o}),bases=[];
 const holds=k=>{const f=at(k);bases.length=0;for(const [p,r] of pairs){const v=judgeTrees(f(p),f(r),x,{left:'lijevo od znaka jednakosti je',right:'desno',own:true});if(v.state!=='ok')return v;bases.push(v.basis);}
  for(const r of signs){const d=I.compile(sub(f(r.l),f(r.r)))({});if(Number.isNaN(d))return unknown('Ovu nejednakost ne mogu provjeriti.');if(!OPS[r.op](d))return bad('arith','Nejednakost ne vrijedi.');}
  return null;};
 const wrong=v=>v.state==='bad'?{...v,text:v.text==='Nejednakost ne vrijedi.'?v.text:'Jednakost unutar retka ne vrijedi.',define:true,mem:m}:{...v,define:true,mem:m};
 if(left.length||taken){
  for(const [p,r] of pairs)if(!letters(put(p),put(r)).length&&!lent.some(n=>letters(up(p),up(r)).includes(n))){const v=judgeTrees(put(p),put(r),x,{left:'lijevo od znaka jednakosti je',right:'desno',own:true});if(v.state!=='ok')return wrong(v);}
  if(!taken&&b.or.length===1&&or[0].some(r=>r.l?.t==='sym'&&left.includes(r.l.n)&&letters(r.r).includes(w)))return judgeBound(a,{...b,or:b.or.map(l=>l.map(r=>r.l&&r.op!=='family'?{...r,l:left.includes(r.l.n)?r.l:put(r.l),r:put(r.r)}:r)),extra:b.extra.map(l=>l.map(put))},x);
  defs.push(...coefs);learn();return late(stranger(left.length?left:lent.filter(used)),{mem:keep()});
 }
 // which multipliers of the equation agree with the numbers in this line?
 const about=raw.some(t=>within(t,isDisc))||letters(...raw).some(n=>isD(n)&&!Object.hasOwn(vals,n));
 let ks=m.scale||(depends?[ONE,[-1,1]]:[ONE]),shown=!!m.scale,fails=ks.map(holds);
 if(shown&&coefs.length&&fails.every(Boolean)){ks=[ONE,[-1,1]];shown=false;fails=ks.map(holds);} // D is written anew
 let sure=shown||!!m.scale||raw.some(t=>within(t,isDisc))||main&&about;const good=ks.filter((_,i)=>!fails[i]),fixed=coefs.filter(r=>ABC.includes(r.l.n)).length;
 // one letter with another value is the student's own; only all three together, or D, can show a multiplied equation
 if(fixed&&fixed<3&&!good.some(isOne)&&fails.every(v=>v?.state!=='unknown')){defs.push(...coefs);learn();for(const p of b.extra)if(!letters(...p).length){const v=judgeTrees(...p,x,{left:'lijevo od znaka jednakosti je',right:'desno',own:true});if(v.state==='bad')return wrong(v);}return late('Ove vrijednosti nisu koeficijenti zadnje napisane jednadžbe, pa njihovo značenje ne mogu provjeriti.',{mem:keep({scale:null})});}
 const c0=q?.e?.map(R.num),two=c0&&pairs.map(([p,r])=>{ // D = 25 − 24: the first term is b²
  if(!(isDisc(p)||p.t==='sym'&&isD(p.n)&&!Object.hasOwn(vals,p.n))||letters(r).length)return null;const l=terms(r);if(l.length!==2)return null;
  const [s,t]=l.map(([z,u])=>z*I.compile(u)({}));return Number.isFinite(s)&&Number.isFinite(t)?[s,t,c0[1]**2,-4*c0[0]*c0[2]]:null;}).find(Boolean);
 if(good.length){
  ks=good;holds(good.find(isOne)||good[0]);
  if(!shown&&depends){
   if(pairs.length&&holds([2,1]))shown=sure=true;
   else if(two&&two[2]&&near(two[2]+two[3],0)){const r=rational(Math.sqrt(two[0]/two[2]));if(r){ks=[r,[-r[0],r[1]]];shown=sure=true;}}
   holds(ONE);
  }
 }else{
  const f=fails.find(v=>v.state==='bad')||fails[0];if(!depends)return wrong(f);if(fails.some(v=>v.state==='unknown'))return late(fails.find(v=>v.state==='unknown').text);
  const reset=()=>{defs.push(...coefs.filter(r=>ABC.includes(r.l.n)||!sure));learn();return keep({scale:null});};
  if(two&&near(two[0],two[2])){const k=(two[0]+two[1])/(two[2]+two[3]);if(!(near(two[1],two[2]*k)&&near(two[0],two[3]*k)))return wrong(f);}
  if(shown)return wrong(f);
  const free=lent.length===3,l=free&&!signs.length&&!x.about&&!raw.some(t=>decimals(t).length)?scales(pairs.map(z=>z.map(up)),q.e):null;
  if(l?.length){if(main)return late('Brojevi u ovom retku ne odgovaraju zadnjoj napisanoj jednadžbi. Ako je pomnožena ili podijeljena, napiši je u zaseban redak.',{mem:keep({scale:l})});ks=l;shown=true;}
  else if(coefs.some(r=>ABC.includes(r.l.n)))return late('Ove vrijednosti nisu koeficijenti zadnje napisane jednadžbe, pa njihovo značenje ne mogu provjeriti.',{mem:reset()});
  else if(sure&&(l||!free&&!q.clash))return wrong(f);
  else return late(about?'Ovu vrijednost ne mogu povezati sa zadnjom napisanom jednadžbom.':stranger(own),{mem:reset()});
 }
 const mem=()=>keep({scale:shown&&depends?ks:m.scale}),basis=['round','numeric','symbolic','points'].find(n=>bases.includes(n))||'exact';
 if(basis==='round')x.rounding=true;
 if(!main){
  learn();if(defs.length)return late(stranger([...new Set(defs.map(r=>r.l.n))])+(b.extra.length?' Račun u retku je točan.':''),{mem:mem()});
  if(depends&&!ks.some(isOne))return late('Ovo odgovara jednadžbi koja je pomnožena ili podijeljena brojem. Napiši tu jednadžbu u zaseban redak.',{mem:mem()});
  if(about&&q&&ABC.some(n=>Object.hasOwn(vals,n)))return late('Račun u retku je točan, ali slova a, b i c nisu koeficijenti zadnje napisane jednadžbe.',{mem:mem()});
  return ok(basis,about?'Diskriminanta zadnje jednadžbe točno je izračunata.':coefs.length?'Koeficijenti su točno očitani iz zadnje jednadžbe.':'Račun u retku je točan.',{define:true,fact:true,mem:mem()});
 }
 learn();
 const run=k=>{const f=at(k),o={or:or.map(l=>l.map(r=>r.l&&r.op!=='family'?{...r,l:f(r.l),r:f(r.r)}:r)),extra:[]};return {k,o,v:judgeBound(a,o,x)};};
 const free=depends&&!shown,list=(free?[ONE,[-1,1]]:ks).map(run),natural=k=>c0&&c0[0]>0?k[0]>0:isOne(k),one=list.find(r=>natural(r.k)),end=({v,o})=>({...v,as:v.define?undefined:o,mem:v.state==='bad'?m:mem()});
 if(one?.v.state==='ok')return end(one);
 if(!one&&c0?.[0]>0&&or.length<2&&list.some(r=>r.v.state==='ok'))return late('Redak odgovara jednadžbi pomnoženoj s −1. Provjeri predznake ili napiši tu jednadžbu u zaseban redak.');
 if(list.every(r=>r.v.state==='ok'))return end(list[0]);
 if(list.every(r=>r.v.state==='bad')&&sure&&(!free||even()))return end(list[0]);
 return late(list.find(r=>r.v.state==='unknown')?.v.text||'Redak ne slijedi za koeficijente zadnje napisane jednadžbe. Ako je pomnožena ili podijeljena, napiši je u zaseban redak.',{mem:mem()});
 // the relation has the same solutions whatever number multiplies the equation
 function even(){
  if(!c0||lent.length<3||x.letters.size>1)return false;
  return or.flat().every(r=>{if(!r.l||r.op==='family')return false;const f=I.compile(sub(up(r.l),up(r.r))),z=[1.37,-2.71,8.3].map(u=>[1,2,3].map(k=>f({[w]:u,...Object.fromEntries(ABC.map((n,i)=>[n,k*c0[i]]))})));
   return z.flat().every(v=>Number.isFinite(v)&&Math.abs(v)>1e-9)&&[1,2].every(i=>z.every(l=>near(l[i]/l[0],z[0][i]/z[0][0])));});
 }
}
function judgeStatements(a,b,x){
 if(x.quiet)return judgeBound(a,b,x);
 if(b.quad===undefined)b.quad=quadratic(b,x);
 const m=x.mem,own=foreign(b,x);if(own.length)return {mem:m,...judgeOwn(a,b,x,own,m)};
 let v=judgeBound(a,b,x);const rel=b.or.length===1?b.or[0]:[],literal=t=>{t=open(t);return t.t==='num'||t.t==='neg'&&open(t.a).t==='num';};
 // a calculation without letters says nothing about the unknown: 25 − 24 = 1
 if(v.state==='bad'&&rel.length&&rel.every(r=>r.l&&r.op!=='family'&&!letters(r.l,r.r).length)&&rel.some(r=>!literal(r.l)||!literal(r.r))&&!inner([...rel.filter(r=>r.op==='=').map(r=>[r.l,r.r]),...b.extra],x)&&rel.every(r=>r.op==='='||OPS[r.op](I.compile(sub(r.l,r.r))({}))))v=ok(x.rounding?'round':'exact','Račun u retku je točan.',{define:true,fact:true});
 if(!b.quad||sameQuad(m.quad,b.quad))return {...v,mem:m};
 const vals={...m.vals},gone=[...ABC,'D',x.delta()];for(let i=0;i<6;i++)for(const n of Object.keys(vals))if(gone.includes(n)||letters(vals[n]).some(k=>gone.includes(k))){delete vals[n];gone.push(n);}
 return {...v,mem:{vals,scale:null,quad:b.quad}};
}
// The equalities inside a line, l = r1 = r2; null when all of them hold
function inner(extra,x,fam=[]){
 for(const [p,q] of extra||[]){
  const v=judgeTrees(p,q,x,{left:'lijevo od znaka jednakosti je',right:'desno',own:true});if(v.state==='ok'){if(v.basis==='round')x.rounding=true;continue;}
  const odd=letters(p,q).filter(n=>n!==x.name&&!x.letters.has(n)&&!fam.includes(n));
  return odd.length?unknown(x.defs?.[odd[0]]?'Jednakost unutar retka ne mogu provjeriti jer ovisi o oznaci '+odd[0]+'.':stranger(odd),{define:true}):v.state==='bad'?{...v,text:INSIDE}:v;
 }
 return null;
}
function judgeBound(a,b,x){
 const w=x.name,wrongInside=inner(b.extra,x,b.or.flat().filter(r=>r.op==='family').map(r=>r.k));if(wrongInside)return wrongInside;
 const aside=x.quiet?null:beside(a,b,x);if(aside)return aside;
 const free=letters(...trees(a),...trees(b),...(x.given?trees(x.given):[])).filter(n=>n!==w&&!b.or.flat().some(r=>r.op==='family'&&r.k===n)&&!a.or.flat().some(r=>r.op==='family'&&r.k===n));
 if(free.length>5)return unknown('Previše slova za provjeru.');
 const envs=free.length?[[2,3,5,7,11],[1.5,5,4,.5,3],[7,2,1.5,3,.5],[-2,3,-5,2,7],[3,-4,2,-1.5,-3]].map(l=>Object.fromEntries(free.map((n,i)=>[n,l[i]]))):[{}];
 const bent=free.length?R.branches({t:'fn',n:'max',a:trees(a).concat(trees(b),num(0))}).filter(r=>!letters(r).includes(w)):[];let bends=false;
 for(const n of free)for(const r of bent.filter(r=>letters(r).includes(n)).slice(0,6)){const others=Object.fromEntries(Object.entries(envs[0]).filter(([k])=>k!==n)),T=R.turns(put(r,others),n,x.tick);if(!T.sure)bends=true;for(const l of R.probes(T.points).slice(0,8)){const v=+(l[0]||l[2]).toPrecision(3);if(v&&!envs.some(e=>e[n]===v&&Object.entries(others).every(([k,z])=>e[k]===z)))envs.push({...others,[n]:v});}} // never 0, a x = b is then a different task
 const large=free.length?[[97,-83,61,103,-59],[-1000,1009,-997,1013,991],[1013,997,-1009,-991,1000]].map(l=>Object.fromEntries(free.map((n,i)=>[n,l[i]]))):[];
 const givenOk=env=>!x.given||x.given.or.some(l=>l.every(r=>!r.l||letters(r.l,r.r).some(n=>!(n in env))||OPS[r.op](I.compile(sub(r.l,r.r))(env))));
 const ref=trees(a).flatMap(t=>decimals(t,true)),y=x.rough&&!trees(a).some(t=>uneven(t,w))?{...x,rough:'tens',angle:true}:{...x,angle:true},dec=trees(b).some(t=>slack(t,y,ref))||trees(a).some(t=>slack(t,x,null)),again=b.or.flat().some(t=>(t.op==='family'||explicit(t,w))&&decimals(t.op==='family'?t.e:t.r).some(d=>ref.includes(d)));
 const run=(p,q,env)=>{
  const [u,v]=[bind(p,env),bind(q,env)],given=x.given&&bind(x.given,env),o={x:w,given,tick:x.tick};let r=R.compare(u,v,o);
  if(!r.same&&(dec||again)){
   // sin x = 0,3 → x = 0,3 + 2kπ: in a solution also a decimal that stands in the previous line may be a rounded one
   const own=new Set(v.or.flat()),round=free=>R.compare(u,v,{...o,rounded:true,slack:t=>{const e=t.op==='family'?t.e:t.l&&sub(t.l,t.r),s=e&&slack(e,{...y,tied:t.op!=='family'&&!explicit(t,w)},own.has(t)?free&&(t.op==='family'||explicit(t,w))?[]:ref:null,t.op==='family'?e:t.r);return s&&(z=>s({[w]:z,...(t.k&&{[t.k]:2})}));}});
   let s=round(false);if(!s.same&&again){const f=round(true);if(!f.unsure&&f.lost.length+f.added.length<s.lost.length+s.added.length){if(r.exact&&f.same)return {...r,unsure:true,env};s=f;}} // 0,5x = 0,26 → x = 0,5 may be rounded or copied
   if(!s.unsure&&(s.same||s.lost.length+s.added.length<r.lost.length+r.added.length&&!s.added.length)||r.exact===false)r=s; // x ≈ 1,41 alone is one of two solutions
  }
  return {...r,env};
 };
 const all=[];for(const env of envs)if(givenOk(env)){x.tick();all.push(run(a,b,env));}
 if(all.length&&all.every(r=>r.exact))for(const env of large)if(givenOk(env)){x.tick();const r=run(a,b,env);if(r.exact)all.push(r);}
 if(bends&&all.every(r=>r.same))return unknown(BENDS);
 if(!all.length)return unknown('Za zadane uvjete nisam našao vrijednosti za provjeru.');
 const single=o=>o.or.length===1&&o.or[0].length===1&&o.or[0][0].l&&o.or[0][0].op!=='family'?o.or[0][0]:null,p=single(a),q=single(b),sure=()=>{
  if(!p||!q||x.given)return null;const eq=p.op==='='&&q.op==='=';if(!eq&&p.op!==q.op&&FLIP[p.op]!==q.op)return null;
  const k=constant(sub(q.l,q.r),sub(p.l,p.r),x);return k&&(eq||(k.v>0)===(p.op===q.op))?k:null;
 };
 const at=(r,c)=>[...Object.entries(r.env).map(([k,v])=>k+' = '+A.number(v)),w+' = '+c.t].join(', ');
 const good=(basis,text,o)=>ok(basis,text,{...o,done:solved(b,w)});
 const every=k=>all.every(k);
 if(every(r=>r.same&&!r.unsure)){
  const r=all[0];
  if(!free.length&&every(o=>o.exact)&&!every(o=>o.none))return good('exact','Slijedi: oba retka imaju ista rješenja.');
  const k=sure();if(k)return good(k.basis,'Slijedi: obje su strane promijenjene na isti način.');
  if(every(o=>o.exact)&&!every(o=>o.none))return good('Provjereno za '+all.length+' izbora ostalih slova. To nije dokaz.','Slijedi: oba retka imaju ista rješenja.');
  const none=!trees(b).some(t=>letters(t).includes(w));
  if(every(o=>o.none))return none&&every(o=>o.exact||o.never||o.whole)?good('exact','Slijedi: prethodni redak nema realnih rješenja.'):unknown('Ni prethodni ni ovaj redak nemaju realnih rješenja, pa po rješenjima ne mogu reći slijedi li ovaj korak.');
  if(!every(o=>o.whole||o.common||o.edges&&!o.none))return unknown('U ovim recima nisam našao rješenja po kojima bih ih usporedio.');
  const approx=all.some(o=>o.approx);
  // half a radian either way is too much of a period for a verdict; half a degree is not
  if(approx&&x.about&&b.or.flat().some(t=>t.op==='family'&&lone(t.e,x,false).length))return unknown(COARSE);
  const range=every(o=>o.whole)?'':r.period?' kroz cijeli zajednički period':' na intervalu od '+r.window.map(v=>A.number(v)).join(' do ');
  return good(approx?'round':'Provjereno brojčano: rješenja se slažu'+range+'. To nije dokaz.',approx?'Slijedi, uz zaokruživanje.':'Slijedi: oba retka imaju ista rješenja.',{});
 }
 if(all.some(r=>r.unsure)||all.some(r=>[...r.lost,...r.added].some(c=>!c.q&&!Number.isFinite(c.x))))return sure()?good(sure().basis,'Slijedi: obje su strane promijenjene na isti način.'):unknown('Rješenja ovih redaka ne mogu pouzdano usporediti.');
 const off=all.filter(r=>!r.same),r=off[0],pos=o=>Object.values(o.env).every(v=>v>0);
 if(free.length&&!off.some(pos))return unknown('Redak vrijedi za pozitivne vrijednosti ostalih slova, ali ne za sve. Ako je u zadatku zadan uvjet, upiši ga u polje Uvjeti.',{given:true});
 const over=off.length===1&&!free.length?r.added.map(c=>c.x):[],lost=r.lost,added=r.added,first=l=>[...l].sort((u,v)=>u.gap-v.gap||Math.abs(u.x)-Math.abs(v.x)||v.x-u.x)[0];
 if(!lost.length){
  const c=first(added.filter(q=>!q.dead))||first(added);
  if(every(o=>o.added.every(q=>q.dead)&&!o.lost.length))return good(r.exact?'exact':'Provjereno brojčano. To nije dokaz.','Slijedi, uz uvjet iz prethodnog retka.',{warn:['Za '+at(r,c)+' prethodni redak nije definiran, a ovaj vrijedi. Zadrži uvjet za '+w+' do kraja.'],extra:true,spill:at(r,c),over});
  const listed=solved(b,w),done=solved(a,w),more={warn:['Višak je '+at(r,c)+'. Na kraju uvrsti rješenja u početnu jednadžbu.'],extra:true,spill:at(r,c),over};
  const mult=!listed&&p&&q&&p.op==='='&&q.op==='='&&(()=>{const u=div(q.l,p.l),v=div(q.r,p.r);return quick(u,v)&&same(u,v,x).r==='yes';})();
  // squaring is a step only when there is something to square: x² = −9 does not give x² = 9, nor cos x = 1/2 a period of π
  const pow2=t=>({t:'pow',a:{t:'par',a:t},b:num(2)}),raised=()=>!!(p&&q&&p.op==='='&&q.op==='='&&constant(sub(q.l,q.r),sub(pow2(p.l),pow2(p.r)),x)),rooted=trees(a).some(t=>R.branches(t).some(z=>letters(z).includes(w)&&(z.t==='pow'||['abs','sqrt','root'].includes(z.n))));
  const step=mult||every(o=>o.added.every(q=>q.dead||!q.gap&&squared(bind(a,o.env),q.x,w)))&&(rooted||!listed&&raised());
  if(step&&done&&!listed)return unknown('Ovaj redak ima i rješenje koje prethodni nema: '+at(r,c)+'. Iz njega se ne može vratiti na prethodni redak.',{halt:true});
  if(step)return good(r.exact?'exact':'Provjereno brojčano. To nije dokaz.','Slijedi, ali ovaj redak ima i rješenje koje prethodni nema.',more);
  return statementKind(bad('added',c.gap?'Ovaj redak dopušta i vrijednosti koje prethodni ne dopušta.':'Ovaj redak ima rješenje koje prethodni nema.',{counter:at(r,c)+' zadovoljava ovaj redak, a prethodni '+(c.dead?'ondje nije definiran':sidesAt(bind(a,r.env),w,c.x))+'.',over}),a,b,x,run,'added');
 }
 const c=first(lost),keep=!r.emptyB;
 if(free.length&&!/[xyz]/.test(w)&&keep&&!added.length&&every(o=>o.lost.every(q=>q.x<=0)))return unknown('Izostavljena su rješenja s '+w+' ≤ 0. Ako je '+w+' po smislu zadatka pozitivno, upiši uvjet '+w+' > 0.');
 // the wrong solution is shown when there is one; a solution of the task is marked with `spoils`
 const g=first(added.filter(q=>!q.dead&&!q.gap)),counter=g?{counter:at(r,g)+' zadovoljava ovaj redak, a prethodni '+sidesAt(bind(a,r.env),w,g.x)+'.'}:{counter:at(r,c)+' zadovoljava prethodni redak, a ovaj '+sidesAt(bind(b,r.env),w,c.x)+'.',spoils:!c.gap};
 const v=bad(!added.length&&keep?'lost':'other',added.length||!keep?'Ovaj redak nema ista rješenja kao prethodni.':c.gap?'Ovaj redak izostavlja dio rješenja prethodnog.':'Ovom retku nedostaje rješenje koje prethodni ima.',{lost,less:!added.length&&keep,...counter});
 return statementKind(v,a,b,x,run,!added.length&&keep?'lost':'other');
}
function statementKind(v,a,b,x,run,fallback){
 const one=o=>o.or.length===1&&o.or[0].length===1&&o.or[0][0].l&&o.or[0][0].op!=='family'?o.or[0][0]:null,p=one(a),q=one(b);
 const fits=t=>{const r=run({or:[[t]]},b,Object.fromEntries(letters(...trees(a),...trees(b)).filter(n=>n!==x.name).map((n,i)=>[n,[2,3,5,7,11][i]])));return r.same&&!r.unsure&&!r.none;};
 if(p&&FLIP[p.op]&&fits({...p,op:FLIP[p.op]}))return withKind(v,'flip');
 if(p&&FLIP[p.op]&&fallback!=='added')fallback='region';if(!p||x.plain)return withKind(v,fallback);
 return x.brief(()=>{
 const list=[],side=(k,t,o)=>list.push([k,{...p,[o]:t}]);
 for(const o of ['l','r']){
  for(const [k,t] of mutants(p[o]))side(k,t,o);
  const l=terms(p[o]);l.forEach(([s,t])=>{const other=o==='l'?'r':'l';list.push(['move',{...p,[o]:total(l.filter(z=>z[1]!==t)),[other]:s>0?add(p[other],t):sub(p[other],t)}]);});
 }
 const kind=list.length<50?unique(list.filter(([k])=>k!=='sign'),fits):null;
 return withKind(v,kind||fallback);
 },()=>withKind(v,fallback));
}
const STATE={
 read:(s,x)=>split(s,by(/^[⇒⇔]/)).filter(Boolean).map(q=>readStatement(q,x)),judge:judgeStatements,nums:o=>[...trees(o),...o.extra.flat()].flatMap(t=>decimals(t,true)),
 end(o,x,base){
  const r=judgeStatements(base,{...o,extra:[]},{...x,quiet:true});
  if(r.extra)return 'Svi koraci slijede, ali zadnji redak sadrži i vrijednost koja ne zadovoljava zadatak. '+r.warn[0];
  return solved(o,x.name)?'':'Svi koraci slijede, ali rješenje još nije napisano do kraja ('+x.name+' = …).';
 }
};
// ---------- systems of linear equations ----------
function linear(t,names){ // coefficients of the letters, then the constant
 const n=names.length,zero=()=>Array.from({length:n+1},()=>R.Q(0n)),op=(a,b,s)=>a.map((q,i)=>R.value({t:s,a:sym('a'),b:sym('b')},{a:q,b:b[i]})),flat=a=>a.slice(0,n).every(q=>!q.n);
 const go=r=>{
  if(r.t==='sym'&&names.includes(r.n)){const v=zero();v[names.indexOf(r.n)]=R.Q(1n);return v;}
  if(r.t==='par')return go(r.a);if(r.t==='neg')return op(zero(),go(r.a),'sub');
  if(r.t==='add'||r.t==='sub')return op(go(r.a),go(r.b),r.t);
  if(r.t==='mul'||r.t==='div'){let a=go(r.a),b=go(r.b);if(r.t==='mul'&&!flat(b))[a,b]=[b,a];if(!flat(b)||r.t==='div'&&!b[n].n)stop('Provjeravaju se samo linearne jednadžbe.');return a.map(q=>R.value({t:r.t,a:sym('a'),b:sym('b')},{a:q,b:b[n]}));}
  const v=zero(),c=letters(r).length?null:R.value(r,{});if(!c)stop('Provjeravaju se samo linearne jednadžbe s racionalnim brojevima.');v[n]=c;return v;
 };
 return go(t);
}
const rref=m=>M.eliminate(m.map(r=>r.map(q=>M.F(q.n,q.d))),{full:true}),rank=m=>m.length?rref(m).pivots.length:0;
const inside=(m,r)=>rank([...m,r])===rank(m);
const point=(m,n)=>{const e=rref(m);return e.pivots.length===n&&!e.pivots.includes(n)?e.M.slice(0,n).map(r=>r[n]):null;};
const SYSTEM={
 read(s,x){
  const eq=split(s.replace(/([a-zA-Z])_?([1-9₁-₉])(?![\d,.])/g,(m,l,d)=>x.index(l+('₁₂₃₄₅₆₇₈₉'.indexOf(d)+1||d))),(q,i,all)=>by(/^(?:;| i )/)(q)||(/^, ?(?=(?:[^,;]|(?<=\d),(?=\d))*=)/.test(q)&&(x.opt.commas||!inNumber(all,i))?1:0)).filter(Boolean),rows=[],src=[];
  if(EMPTY.test(s))return [{none:true,rows:[],src:[]}];
  for(const q of eq){const t=split(q,by(/^[=≈]/)).map(v=>tree(v,x.opt));if(t.length<2)stop('Ovdje trebaju jednadžbe odvojene znakom ;, na primjer x + y = 3; x − y = 1.');for(let i=1;i<t.length;i++)src.push([t[i-1],t[i]]);}
  if(!x.names){x.names=letters(...src.flat());if(x.names.length>6)stop('Najviše 6 nepoznanica.');}
  for(const [l,r] of src){const v=linear(sub(l,r),x.names);v[v.length-1]=R.Q(-v.at(-1).n,v.at(-1).d);rows.push(v);}
  return [{rows,src,task:x.first}];
 },
 nums:o=>o.src.flat().flatMap(t=>decimals(t,true)),
 judge(a,b,x){
  const n=x.names.length,A0=a.rows,all=x.facts=x.facts||[...x.base.rows];
  const dead=m=>rref(m).pivots.includes(n);
  if(b.none)return dead(all)?ok('exact','Slijedi: sustav nema rješenja.'):bad('other','Sustav ima rješenje, pa ovaj redak ne slijedi.',{counter:'Uvrštavanjem se može naći rješenje sustava.',...{hint:RULES.other[0],rule:''}});
  const miss=b.rows.findIndex(r=>!inside(all,r));
  if(miss<0){
   const full=rank(b.rows)===rank(all);if(dead(all)&&!inside(A0,b.rows[0])&&b.rows.length===1&&b.rows[0].slice(0,n).some(q=>q.n))return unknown('Sustav nema rješenja, pa iz njega slijedi svaka jednadžba.');
   return ok('exact',full?'Slijedi: jednadžbe opisuju ista rješenja.':'Slijedi iz sustava. Preostale jednadžbe i dalje vrijede.',{part:!full});
  }
  if(!x.broken){
   const p=point(all,n),r=b.rows[miss],[l,q]=b.src[miss];
   if(p){
    const env=Object.fromEntries(x.names.map((s,i)=>[s,p[i]])),u=R.value(l,env),v=R.value(q,env),s=slack(sub(l,q),x,[...x.known],q),o=Object.fromEntries(x.names.map((k,i)=>[k,R.num(p[i])]));
    if(s&&u&&v&&Math.abs(R.num(u)-R.num(v))<=s(o)*1.0001)return ok('round','Slijedi, uz zaokruživanje.');
    if(x.soft.size)return unknown('Zbog ranijeg zaokruživanja redak ne mogu pouzdano usporediti sa sustavom.');
    const flipped=r.findIndex((c,i)=>c.n&&inside(all,r.map((z,j)=>i===j?R.Q(-z.n,z.d):z)));
    return withKind(bad('other','Ova jednadžba ne slijedi iz sustava.',{counter:(b.rows.length>1?(miss+1)+'. jednadžba u retku. ':'')+'Uz rješenje sustava lijeva strana je '+shown(u)+', a desna '+shown(v)+'.',spoils:open(l).t==='sym'||open(q).t==='sym'}),flipped>=0?'sign':'other');
   }
   if(slack(sub(l,q),x,[...x.known])||x.soft.size)return unknown('Zaokružene brojeve ovdje ne mogu pouzdano usporediti. Piši razlomke.');
   return withKind(bad('other','Ova jednadžba ne slijedi iz sustava.',{counter:dead(all)?'Sustav nema rješenja, a jednadžba nije kombinacija njegovih jednadžbi.':'Postoji rješenje sustava koje je ne zadovoljava.'}),'other');
  }
  // after an error: does the line follow from the wrong lines and at most one equation of the task?
  const e=x.broken;if(b.rows.every(r=>inside(e,r)||all.some(q=>inside([...e,q],r)&&!dead([...e,q]))))return ok('exact','Slijedi iz prethodnih redaka.');
  return unknown('Zbog ranije pogreške ne mogu reći slijedi li ovaj redak.');
 },
 after(b,v,x){if(v.state==='bad')x.broken=[...b.rows];else if(x.broken&&v.state==='ok'&&!b.rows.every(r=>inside(x.facts,r)))x.broken.push(...b.rows);},
 end(o,x){const n=x.names.length,p=o.none||o.src.every(([l,r])=>open(l).t==='sym'&&!letters(r).some(s=>s===l.n))&&o.src.length>=Math.min(n,rank(x.base.rows));return p?'':'Svi koraci slijede, ali rješenje još nije napisano do kraja, sa svim nepoznanicama.';}
};
// ---------- derivatives ----------
function derived(t,x,n=1,masked=true){
 if(count(t)>120)stop('Funkcija je predugačka za provjeru derivacije.');
 let d;try{d=I.derivative(t,x.name,n).raw;}catch(e){if(e instanceof I.MathError)stop(e.message);throw e;}
 // the domain comes from the function; constants of integration and integrals do not limit it
 return masked?{t:'mask',a:d,m:letters(t).filter(c=>HOLD.includes(c)||x.letters&&!x.letters.has(c)&&c!==x.name).reduce((a,c)=>I.substitute(a,c,num(1)),t)}:d;
}
// Derivative with one rule applied wrongly: every rule in turn; `site` picks one composite function for the chain rule
function wrongDerivative(t,rule,site){
 let k=0;const d=r=>{
  if(!letters(r).includes('x'))return num(0);
  if(r.t==='par')return d(r.a);if(r.t==='sym')return num(1);if(r.t==='neg')return neg(d(r.a));
  if(r.t==='add'||r.t==='sub')return {t:r.t,a:d(r.a),b:d(r.b)};
  const inner=(u,o)=>rule==='chain'&&open(u).t!=='sym'&&k++===site?o:mul(o,d(u)),c=q=>!letters(q).includes('x');
  if(r.t==='mul')return rule==='product'&&!c(r.a)&&!c(r.b)?mul(d(r.a),d(r.b)):add(mul(d(r.a),r.b),mul(r.a,d(r.b)));
  if(r.t==='div'){if(c(r.b))return div(d(r.a),r.b);const s=['add','sub'][+!(rule==='quotient'&&site===0)],u=mul(d(r.a),r.b),v=mul(r.a,d(r.b));if(rule==='quotient'&&site===1)return div(d(r.a),d(r.b));if(rule==='quotient'&&site===2)return div(sub(u,v),r.b);if(rule==='quotient'&&site===3)return div(sub(v,u),mul(r.b,r.b));return div({t:s,a:u,b:v},mul(r.b,r.b));}
  if(r.t==='pow'&&c(r.b))return inner(r.a,mul(r.b,{t:'pow',a:r.a,b:rule==='power'?r.b:sub(r.b,num(1))}));
  if(r.t==='fn'&&r.a.length===1){const u=r.a[0],o=I.substitute(I.derivative({...r,a:[sym('x')]}).raw,'x',{t:'par',a:u}),f=rule==='trig'&&(r.n==='cos'&&site===0||r.n==='sin'&&site===1)?neg(o):o;return inner(u,f);}
  if(r.t==='pow'&&c(r.a))return inner(r.b,mul(r,{t:'fn',n:'ln',a:[r.a]}));
  throw new RangeError('no rule');
 };
 return d(t);
}
function derivativeKind(f){return (v,a,b,x)=>{
 if(!f||x.plain)return exprKind(v,a,b,x);
 return search(x,v,'other',()=>{
 const list=[],t=x.name==='x'?f:I.substitute(f,x.name,sym('x')),g=x.name==='x'?b:I.substitute(b,x.name,sym('x'));
 for(const [k,n] of [['chain',4],['product',1],['quotient',4],['power',1],['trig',2]])for(let i=0;i<n;i++)try{list.push([k,wrongDerivative(t,k,i)]);}catch(e){if(!(e instanceof I.MathError||e instanceof RangeError))throw e;}
 const kind=unique(list,equalTo(g,x));return kind?withKind(v,kind):findKind(v,a,b,x);
 });
};}
const DERIV={
 read(s,x){
  const m=/^(?:[a-zA-Z] ?('*) ?(?:\( ?[a-z] ?\))?|d[a-z]?\/d[a-z]) ?= ?/.exec(s);let n=null;
  if(m&&!/^[a-zA-Z] ?=/.test(m[0])||m&&/^y/.test(m[0])){n=m[1]===undefined?1:m[1].length;s=s.slice(m[0].length);}
  if(/[<>≤≥≠⇒]/.test(s))stop('Ovdje se provjerava derivacija, bez nejednakosti.');
  const w=x.name!=='x'&&/'/.test(s)?stop('Crticu za derivaciju razumijem samo uz varijablu x.'):{...x.opt,prime:true};
  return segments(s).map(q=>({e:tree(q,w),n,named:n!==null}));
 },
 nums:o=>decimals(o.e,true),
 judge(a,b,x){
  const f=x.base.e,n=b.n??(a.task?1:a.n||1);
  if(n===0){const s=same(f,b.e,x);return s.r==='yes'?ok(s.basis,'Prepisana je zadana funkcija.',{restate:true}):judgeTrees(f,b.e,x);}
  b.n=n;if(n>4)stop('Najviše četvrta derivacija.');
  if(a.task||(a.n||1)!==n){
   if(a.task&&!b.named&&n===1){const s=same(f,b.e,x),z=same(derived(f,x),num(0),x);if(s.r==='yes'&&z.r!=='yes'&&same(derived(f,x),b.e,x).r!=='yes')return unknown('Redak je jednak zadanoj funkciji. Ako je to prepisana funkcija, napiši f(x) = ispred nje.');}
   const d=derived(f,x,n);if(!sound(f,d,n,x))return unknown('Derivaciju ove funkcije ne mogu pouzdano provjeriti.');
   const v=judgeTrees(d,b.e,x,{kinds:derivativeKind(n===1?f:null),left:'derivacija je',right:'ovaj redak daje'});return v.state==='bad'?{...v,text:'Redak nije '+(n>1?n+'. ':'')+'derivacija zadane funkcije.'}:v.state==='ok'&&v.basis!=='round'?{...v,text:'Slijedi: ovo je '+(n>1?n+'. ':'')+'derivacija zadane funkcije.'}:v;
  }
  return judgeTrees(a.e,b.e,x);
 },
 end:(o,x)=>EXPR.end(o,x)
};
function sound(f,d,n,x){ // the symbolic derivative against differences of the function itself
 if(n>1)return true;const F=I.compile(f),G=I.compile(d),names=letters(f,d);let seen=0;
 for(let k=0;k<14;k++){
  const o=Object.fromEntries(names.map((s,i)=>{const [p,q=1]=pick(k,i);return [s,p/q+.0137];})),h=1e-4,at=t=>F({...o,[x.name]:o[x.name]+t}),v=G(o);if(!(x.name in o))return true;
  const e=(8*(at(h)-at(-h))-(at(2*h)-at(-2*h)))/(12*h);if(!Number.isFinite(e)||!Number.isFinite(v)||Math.abs(v)>1e15)continue;
  if(Math.abs(e-v)>1e-5*Math.max(1,Math.abs(v),Math.abs(at(0))))return false;seen++;
 }
 return seen>1;
}
// ---------- integrals ----------
const HOLD='ξηζτσκνρ'; // stand for the integrals of one line
const BOUND='(?:\\{([^{}]*)\\}|\\(([^()]*)\\)|(-?(?:\\d+(?:[.,]\\d+)?)?(?:π|pi|e|[ab])?(?:/\\d+)?))';
function integrals(s,x,make){ // replaces ∫ … dx with letters; make(integrand text, letter, bounds) returns what the letter means
 const out={};let n=0;
 for(;;){
  const i=s.indexOf('∫');if(i<0)break;if(n>=HOLD.length)stop('Previše integrala u jednom retku.');
  let q=s.slice(i+1),lim=null;
  const m=new RegExp('^ ?(?:_'+BOUND+' ?\\^'+BOUND+'|\\[([^\\];]*);([^\\]]*)\\]|od (\\S+) do (\\S+))').exec(q);
  if(m&&m[0].trim()){const v=m.slice(1).filter(t=>t!==undefined);if(v.length===2&&v.every(Boolean)){lim=v;q=q.slice(m[0].length);}}
  const d=/d ?([a-zα-ω])(?![a-zα-ω(])/.exec(q);if(!d)stop('Integralu nedostaje dx na kraju.');
  let g=q.slice(0,d.index).trim(),end=d.index+d[0].length;
  const over=/^ ?\/ ?(\((?:[^()]|\([^()]*\))*\)|√?[\wα-ωπ²³]+(?:\^\w+)?)/.exec(q.slice(end));if(over){g=(g?'('+g+')':'1')+'/'+over[1];end+=over[0].length;}
  if(/[+-]$/.test(g))stop('Podintegralna funkcija je nedovršena.');
  const c=HOLD[n++];out[c]=make(g||'1',d[1],lim);s=s.slice(0,i)+' '+c+' '+q.slice(end);
 }
 return [s,out];
}
const LETTER_DEF=/^([a-zA-Z]) ?= ?(.*)$/,DIFF=/d ?([a-zα-ω])(?![a-zα-ω(])/g;
const INDEF={
 read(s,x){
  x.defs=x.defs||{};const w=x.name;
  const list=split(s,q=>/^(?:;|, ?(?=d?[a-z] ?=))/.test(q)?1:0);
  if(!/∫/.test(s)&&list.every(q=>/^d? ?[a-zα-ω] ?= /.test(q+' ')||/^d? ?[a-zα-ω]=/.test(q))&&!/^F ?=/.test(s)&&list.some(q=>/^d ?[a-z] ?=/.test(q)||/^[tuvzsw] ?=/.test(q)))return [{defs:list}];
  s=s.replace(/^(?:[A-Z] ?(?:\( ?[a-z] ?\))?|I) ?= ?/,'');
  return segments(s).map(q=>{
   if(x.first&&!/∫/.test(q))q='∫ '+q+' d'+w;
   const [rest,put]=integrals(q,x,(g,v,lim)=>{if(lim)stop('Za integral s granicama odaberi vrstu Određeni integral.');const t=define(tree(g,x.opt),x);if(v===w)return t;const d=x.defs[v];if(!d)stop('Integral je po '+v+', a '+v+' nije uveden. Napiši redak '+v+' = … s izrazom u '+w+'.');return mul(t,derived(d,x));});
   const e=define(tree(rest,x.opt),x),free=letters(e).filter(n=>n!==w&&!(n in put)&&!x.letters.has(n)),odd=free.find(n=>!/[CcKk]/.test(n));
   if(odd)stop('Slovo '+odd+' nije uvedeno. Napiši redak '+odd+' = … s izrazom u '+w+'.');
   let d=derived(e,x);if(!letters(e).includes(w))d=num(0);
   for(const [c,g] of Object.entries(put)){const k=derived(e,{name:c},1,false);if(letters(k).some(n=>n in put))stop('Integral ovdje može stajati samo kao pribrojnik ili s brojem ispred sebe.');d=add(d,mul(k,{t:'par',a:g}));}
   return {e,d,open:Object.keys(put).length>0,c:free.length>0,only:Object.keys(put).length===1&&rest.trim()===HOLD[0]?Object.values(put)[0]:null};
  });
 },
 nums:o=>o.defs?[]:[...decimals(o.e,true),...decimals(o.d,true)],
 judge(a,b,x){
  if(b.defs)return define.check(b,x);
  if(x.first&&!b.open)stop('Integralu nedostaje znak ∫.');
  const f=x.base.only||x.base.d;
  if(!b.open&&same(b.e,f,x).r==='yes'&&same(b.d,f,x).r!=='yes')return unknown('Redak je jednak podintegralnoj funkciji. Ako je to prepisani integral, dodaj ∫ i dx.');
  // the derivative multiplies the decimals out (0,33·3 = 0,99); a rough look keeps the ones that were written
  const kept=x.rough&&!b.open?[...new Set(decimals(b.e))]:[],split=()=>{const at=mapTree(b.e,r=>r.t==='num'&&kept.includes(r.s)?sym('#'+(kept.indexOf(r.s)+1)):null);return kept.reduce((t,q,i)=>put(t,{['#'+(i+1)]:q}),derived(at,{name:x.name},1,false));};
  const v=judgeTrees(a.d,kept.length?split():b.d,kept.length?{...x,rough:false}:x,{left:a.open||a===x.base?'podintegralna funkcija je':'derivacija prethodnog retka je',right:'derivacija ovog retka',kinds:(q,p,r)=>{
   if(!b.open&&same(derived(f,x),letters(b.e).filter(n=>n!==x.name&&!x.letters.has(n)).reduce((t,n)=>I.substitute(t,n,num(0)),b.e),x).r==='yes')return withKind(q,'swap');
   const k=constant(r,p,x);if(k)return withKind(q,k.v===-1?'whole':'inner',k.v===-1?'':'Derivacija ovog retka je '+A.number(Math.abs(k.v)>1?k.v:1/k.v)+' puta '+(Math.abs(k.v)>1?'veća':'manja')+' nego što treba.');
   const kind=a.only&&b.only?unique(mutants(a.only),equalTo(b.only,x)):null;return withKind(q,kind||'other');
  }});
  if(v.state==='bad')return {...v,text:'Derivacija ovog retka nije jednaka '+(a.open?'podintegralnoj funkciji.':'derivaciji prethodnog.')};
  if(v.state!=='ok')return v;
  if(!b.open&&!b.c)v.warn=[...(v.warn||[]),'Nedostaje konstanta integracije: + C.'];
  return {...v,text:v.basis==='round'?v.text:b.open?'Slijedi iz prethodnog retka.':'Slijedi: derivacija ovog retka je podintegralna funkcija.'};
 },
 end:o=>o.open?'Svi koraci slijede, ali u zadnjem retku još ima integrala.':''
};
const define=(t,x)=>Object.entries(x.defs||{}).reduce((a,[k,v])=>I.substitute(a,k,{t:'par',a:v}),t);
define.check=(b,x)=>{ // t = x² + 1, dt = 2x dx, u = x, dv = eˣ dx
 for(const s of b.defs){
  if(!/d ?[a-z] ?=|d ?[a-z]$|=.*d ?[a-z](?![a-z(])/.test(s)){
   const [,n,q]=LETTER_DEF.exec(s)||stop('Supstituciju napiši kao t = izraz.'),t=define(tree(q,x.opt),x);if(n===x.name||!letters(t).every(k=>k===x.name||x.letters.has(k)))stop('Supstituciju razumijem samo kao novu varijablu izraženu preko '+x.name+'.');
   const d=x.rates?.[n];if(d){const v=judgeTrees(d,derived(t,x),x,{left:'d'+n+'/d'+x.name+' je',right:'derivacija ovog izraza'});if(v.state!=='ok')return v;}
   x.defs[n]=t;continue;
  }
  const side=split(s,by(/^=/));if(side.length!==2)stop('Diferencijal napiši kao dt = izraz dx.');
  const used=[...s.matchAll(DIFF)].map(m=>m[1]),fresh=used.find(n=>n!==x.name&&!x.defs[n]);
  const [l,r]=side.map(q=>tree(q.replace(DIFF,(m,n)=>n===x.name?' δ ':x.defs[n]?' δ '+(HOLD[used.indexOf(n)]||'ρ')+' ':' ω '),x.opt)).map(t=>used.reduce((a,n,i)=>x.defs[n]?I.substitute(a,HOLD[i],{t:'par',a:derived(x.defs[n],x)}):a,define(t,x)));
  if(fresh){if(open(l).t!=='sym')stop('Diferencijal napiši kao d'+fresh+' = izraz dx.');x.rates={...x.rates,[fresh]:I.substitute(r,'δ',num(1))};continue;}
  const v=judgeTrees(l,r,{...x,given:null},{left:'lijeva strana je',right:'desna',own:true});if(v.state!=='ok')return v.state==='bad'?{...v,text:'Diferencijali nisu jednaki.',counter:v.counter.replace(/, δ = [^ ]+|δ = [^ ]+, /,''),kind:'other',hint:'Ponovno deriviraj supstituciju.',rule:''}:v;
 }
 return ok('Uvedena oznaka vrijedi u sljedećim recima.','Uvedena je nova oznaka.',{define:true});
};
const held=v=>({t:'fn',n:'max',a:[I.literal(v),I.literal(v)]}); // a computed value: never treated as an exact fraction
const DEFIN={
 read(s,x){
  return segments(s.replace(/^(?:I|P|A) ?= ?/,'')).map(q=>{
   const put=[],hold=t=>{put.push(t);return ' '+HOLD[put.length-1]+' ';};let numeric=false;
   q=q.replace(new RegExp('\\[([^\\[\\]]+)\\] ?_'+BOUND+' ?\\^'+BOUND,'g'),(m,f,...v)=>{
    const [lo,hi]=v.slice(0,6).filter(t=>t!==undefined).map(t=>tree(t,x.opt)),F=tree(f,x.opt),w=letters(F).filter(n=>!x.letters.has(n)||n===x.name)[0]||x.name;
    if(put.length>=4)stop('Previše zagrada s granicama u retku.');return hold({t:'par',a:sub({t:'par',a:I.substitute(F,w,{t:'par',a:hi})},{t:'par',a:I.substitute(F,w,{t:'par',a:lo})})});
   });
   const k=put.length,[rest,more]=integrals(q.replace(/[ξηζτσκνρ]/g,c=>'§'+HOLD.indexOf(c)),x,(g,v,lim)=>{
    if(!lim)stop('Integralu nedostaju granice, na primjer ∫_0^1 x^2 dx.');x.tick();
    const e=I.substitute(tree(g,x.opt),v,sym('x')),b=lim.map(t=>tree(t,x.opt)),[lo,hi]=b.map(t=>I.compile(t)({}));if(letters(e).some(n=>n!=='x')||letters(...b).length)stop('Granice i podintegralna funkcija ne smiju imati druga slova.');
    if(!Number.isFinite(lo)||!Number.isFinite(hi))stop('Granica nije broj.');const o=A.integral(e,{},lo,hi);if(o.error)stop(o.error);if(!(o.err<=1e-9*Math.max(1e-3,Math.abs(o.v))))stop('Ovaj integral ne mogu izračunati dovoljno točno.');
    const F=count(e)<60?I.antiderivative(e):null,ex=F&&sub({t:'par',a:I.substitute(F,'x',{t:'par',a:b[1]})},{t:'par',a:I.substitute(F,'x',{t:'par',a:b[0]})});
    if(ex&&Math.abs(I.compile(ex)({})-o.v)<=1e-9*Math.max(1,Math.abs(o.v)))return {t:'par',a:ex};numeric=true;return held(o.v);
   });
   let e=tree(rest.replace(/§(\d)/g,(m,i)=>'αβγδ'[i]),x.opt);put.slice(0,k).forEach((t,i)=>{e=I.substitute(e,'αβγδ'[i],t);});for(const [c,t] of Object.entries(more))e=I.substitute(e,c,t);
   if(letters(e).length)stop('U retku je ostalo slovo '+letters(e)[0]+', pa nema brojčane vrijednosti. Dopiši granice.');
   return {e,open:/∫/.test(q)||k>0,numeric};
  });
 },
 nums:o=>decimals(o.e,true),
 judge(a,b,x){const v=judgeTrees(a.e,b.e,x,{kinds:(q,p,r)=>withKind(q,same(neg(p),r,x).r==='yes'?'bounds':numberKind(p,r,x)||'arith')});return v.state==='bad'?{...v,text:'Vrijednost ovog retka nije jednaka vrijednosti prethodnog.'}:v.state==='ok'&&v.basis!=='round'?{...v,text:'Slijedi: vrijednost je ista kao u prethodnom retku.'}:v;},
 end:o=>o.open?'Svi koraci slijede, ali vrijednost integrala još nije izračunata.':''
};
// ---------- limits ----------
const LIM=/lim ?(?:_?[{(]? ?([a-z]) ?(?:→|->) ?([^ ){}]+) ?[)}]?)? ?/i;
function limitOf(o,x){
 if(o.v!==undefined||o.inf||o.none)return o;const w=x.name,e=o.e;
 if(!letters(e).includes(w)){const v=I.compile(e)({});return Number.isFinite(v)?{v,fixed:true}:stop('Ovaj izraz nema vrijednost. Oblici 0/0 i ∞/∞ su neodređeni.');}
 if(letters(e).length>1)stop('Limes s drugim slovima ne mogu provjeriti.');
 const t=I.substitute(e,w,sym('x')),{c,side}=x.to,L=s=>{x.tick();return A.limit(t,{},c,s);};
 if(!Number.isFinite(c))return L(1);if(side)return L(side);
 const l=L(-1),r=L(1);if(l.unknown||r.unknown)return {unknown:true};if(l.none||r.none)return {unknown:true};
 if(l.inf&&l.inf===r.inf)return l;if(l.v!==undefined&&r.v!==undefined&&Math.abs(l.v-r.v)<=1e-7*Math.max(1,Math.abs(l.v)))return l;
 return {none:true};
}
const LIMIT={
 read(s,x){
  return segments(s).map(q=>{
   q=q.replace(/^(?=[a-z] ?(?:→|->))/i,'lim ').replace(/^(lim ?_?[{(]? ?[a-z] ?(?:→|->) ?[^ ){}:]+?) ?([)}]?) ?(?::|,(?= ))/i,'$1$2 '); // also x→0: sin(3x)/x
   const m=LIM.exec(q);if(m){if(m.index)stop('Provjeravam samo jedan lim, na početku retka.');q=q.slice(m[0].length);if(m[2]&&x.first&&!x.to)x.to=toward(m[2]);if(m[1]&&x.first)x.name=m[1];if(/lim/i.test(q))stop('Provjeravam samo jedan lim, na početku retka.');}
   if(/^\+?∞$/.test(q))return {inf:1};if(/^- ?∞$/.test(q))return {inf:-1};if(/^ne postoji\.?$/i.test(q))return {none:true};
   if(/∞/.test(q))stop('S beskonačnosti se ovdje ne računa. Napiši izraz ili konačni rezultat.');return {e:tree(q,x.opt)};
  });
 },
 nums:o=>o.e?decimals(o.e,true):[],
 judge(a,b,x){
  if(!x.to)stop('Upiši čemu teži '+x.name+', na primjer lim x→2 (x^2−4)/(x−2).');
  const p=limitOf(a,x),q=limitOf(b,x),name=l=>l.inf?l.inf>0?'+∞':'−∞':l.none?'ne postoji':A.number(l.v);
  if(p.unknown||q.unknown)return unknown('Limes '+(p.unknown?'prethodnog':'ovog')+' retka ne mogu pouzdano odrediti.');
  const both=p.v!==undefined&&q.v!==undefined,d=both?Math.abs(p.v-q.v):0,m=Math.max(1,Math.abs(p.v),Math.abs(q.v));
  if(both?d<=1e-8*m:p.inf===q.inf&&!p.none===!q.none&&p.v===q.v){
   const e=a.e&&b.e&&same(a.e,b.e,x);if(e&&e.r==='yes'&&e.basis!=='round')return ok(e.basis,'Slijedi: izrazi su jednaki'+(e.wider.length?' blizu točke':'')+'.');
   return ok('Limesi su uspoređeni brojčano. To nije dokaz.','Slijedi: limes je isti kao u prethodnom retku.');
  }
  const s=both&&b.e&&slack(b.e,x,[...x.known,...(a.e?decimals(a.e):[])],b.e,true);if(s&&!letters(b.e).length&&d<=s({})*1.0001)return ok('round','Slijedi, uz zaokruživanje.');
  if(both&&d<1e-5*m)return unknown('Limesi se razlikuju premalo da bih ih pouzdano usporedio.');
  const v=bad('other','Limes ovog retka nije jednak limesu prethodnog.',{counter:'Limes ovog retka '+(q.none?'':'je ')+name(q)+', a prethodnog '+(both?p.v>q.v?'je veći.':'je manji.':'nije takav.')});return a.e&&b.e&&letters(b.e).length?exprKind(v,a.e,b.e,x):withKind(v,'arith');
 },
 end:o=>o.e&&letters(o.e).length?'Svi koraci slijede, ali limes još nije izračunat.':''
};
const toward=s=>{const m=/^(.*?)([+-])?$/.exec(s.trim()),inf=/^([+-]?) ?∞$/.exec(s.trim());if(inf)return {c:inf[1]==='-'?-Infinity:Infinity};const v=I.compile(tree(m[1]))({});if(!Number.isFinite(v))stop('Točka limesa nije broj.');return {c:v,side:m[2]?m[2]==='+'?1:-1:0};};
// ---------- elimination ----------
const MATRIX={
 read(s){
  const rows=s.replace(/^[[(]|[\])]$/g,'').split(/;|\n/).map(r=>r.trim()).filter(Boolean),cells=t=>t.trim()?t.trim().split(/, +|\s+/):[],parts=rows.map(r=>r.split('|').map(cells)),bar=parts.map(p=>p.length>1?p[0].length:0);
  if(parts.some(p=>p.length>2))stop('U retku matrice smije biti samo jedna crta |, ispred desne strane.');
  const m=parts.map(p=>p.flat());if(m.length<1||m.length>6||m[0].length>9)stop('Matricu piši redak po redak: brojeve odvoji razmakom, retke znakom ;.');
  if(m.some(r=>r.length!==m[0].length))stop('Svi reci matrice moraju imati jednak broj stupaca.');
  if(parts.some(p=>p.length>1&&!(p[0].length&&p[1].length)))stop('Crta | odvaja desnu stranu, pa brojevi moraju biti s obje njezine strane.');
  if(bar.some(b=>b!==bar[0]))stop('Crta | mora u svakom retku biti na istom mjestu.');
  try{return [{m:M.parse(m),raw:m,bar:bar[0]}];}catch(e){if(e instanceof M.MatrixError)stop(e.message);throw e;}
 },
 nums:()=>[],
 judge(a,b){
  const zero=r=>r.every(q=>!q.n),p=a.m.filter(r=>!zero(r)),q=b.m.filter(r=>!zero(r)),n=a.m[0].length;
  if(b.m[0].length!==n)return unknown('Matrica ima drugi broj stupaca, pa je ne mogu usporediti s prethodnom.');
  const out=b.m.map((r,i)=>[r,i]).filter(([r])=>!inside(p,r)).map(([,i])=>i),less=rank(q)<rank(p);
  if(!out.length&&!less)return ok('exact','Slijedi: matrica nastaje elementarnim operacijama na recima.');
  const known=new Set(a.raw.flat());if(out.length&&b.raw.flat().some(c=>/[.,]/.test(c)&&!known.has(c)))return unknown('Zaokružene brojeve ovdje ne mogu usporediti. Piši razlomke.');
  const col=perm(n).find(o=>b.m.every(r=>inside(p,o.map(j=>r[j])))&&rank(q)===rank(p));if(col)return unknown('Ovo bi slijedilo uz zamjenu stupaca. Ona mijenja redoslijed nepoznanica, pa je provjeri posebno.');
  if(!out.length)return {...bad('row','Matrica ima manji rang od prethodne, pa je izgubljena jedna jednadžba.',{counter:'Rang prethodne je '+rank(p)+', a ove '+rank(q)+'.'}),hint:'Provjeri je li neki redak zamijenjen kombinacijom samo drugih redaka ili pomnožen nulom.',rule:'Redak se smije pomnožiti samo brojem različitim od 0, a pribrojiti mu se smije višekratnik drugog retka.'};
  const v={...bad('row',out.length>1?'Reci '+out.map(i=>i+1).join(' i ')+' ne mogu nastati iz prethodne matrice.':'Redak '+(out[0]+1)+' ne može nastati iz prethodne matrice.',{counter:'Nije kombinacija redaka prethodne matrice.'}),hint:'Ponovi račun u tom retku, stupac po stupac.',rule:''};
  const at=out.length===1&&a.m.length===b.m.length?slip(a.m,b.m[out[0]],out[0]):null;return at===null?v:{...v,hint:'Pogledaj redak '+(out[0]+1)+', stupac '+(at+1)+'.',rule:'Ostali brojevi u tom retku odgovaraju jednoj operaciji, a ovaj ne.'};
 },
 end(o){const w=o.bar||o.m[0].length;let last=-1;for(const r of o.m){const i=r.slice(0,w).findIndex(q=>q.n);if(i>=0&&(last===Infinity||i<=last))return 'Svi koraci slijede, ali matrica još nije u stepenastom obliku.';last=i<0?Infinity:i;}return '';}
};
const perm=n=>{const o=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const p=Array.from({length:n},(_,k)=>k);[p[i],p[j]]=[j,i];o.push(p);}return o;};
function slip(m,r,i){ // the only column in which r differs from R_i + k·R_j
 const hits=new Set(),q=(a,b,s)=>R.value({t:s,a:sym('a'),b:sym('b')},{a,b});
 m.forEach((o,j)=>{if(j===i)return;for(let c=0;c<r.length;c++){if(!o[c].n)continue;const k=q(q(r[c],m[i][c],'sub'),o[c],'div');if(!k.n)continue;const off=r.map((v,l)=>{const w=q(m[i][l],q(k,o[l],'mul'),'add');return w.n!==v.n||w.d!==v.d;});if(off.filter(Boolean).length===1&&!r[c].n)hits.add(off.indexOf(true));}});
 return hits.size===1?[...hits][0]:null;
}
// ---------- the whole working ----------
const MODES={izraz:EXPR,jednadzba:STATE,sustav:SYSTEM,derivacija:DERIV,neodredeni:INDEF,odredeni:DEFIN,limes:LIMIT,matrica:MATRIX};
const guard=f=>{try{return f();}catch(e){if(e instanceof Unread)return unknown(e.message,{unread:true});if(e instanceof Late)return unknown('Provjera ovog retka traje predugo. Podijeli ga na manje korake.',{late:true});if(e instanceof I.MathError)return unknown(e.message);if(e instanceof RangeError||e instanceof R.NotExact||e.message==='div0'||e instanceof M.MatrixError)return unknown('Ovaj redak ne mogu provjeriti.');throw e;}};
const LOOSE=/[/:^][^+\-=<>≤≥;]*[\dπe²³) ][ ]?[a-zA-Zα-ω(√]|[/^]\(?[\da-z]+[a-z(]/;
// kind of KINDS, task and lines as text, given = conditions such as "x > 0", name = the unknown (optional)
function check({kind,task,lines,given='',name=''},{now=()=>Date.now(),limit=TIME}={}){
 const mode=MODES[kind];let end=now()+limit,spare=limit/2;if(!mode)throw new Error('Nepoznata vrsta zadatka.');
 let until=end;const tick=()=>{if(now()>until)throw new Late();};
 const x={tick,soft:new Set(),known:new Set(),opt:{},first:true,given:null,letters:new Set()},index=new Map();
 x.delta=()=>index.get('Δ');x.index=s=>{if(!index.has(s))index.set(s,'σρκντχψζηξ'[index.size]||stop('Previše nepoznanica s indeksom.'));return index.get(s);};
 const names=v=>{for(const k of ['text','counter','hint','rule'])if(v[k])for(const [s,c] of index)v[k]=v[k].replaceAll(c,s);return v;};
 x.brief=(f,g)=>{const save=until;until=Math.min(until,now()+limit/12);try{return f();}catch(e){if(e instanceof Late)return g();throw e;}finally{until=save;}};
 const out={lines:[],first:null,task:null,final:''};
 const text=(s,n)=>{s=tidy(String(s??''));if(s.length>CHARS)stop('Redak je predug (najviše '+CHARS+' znakova).');return n?lead(s):s;};
 const base=guard(()=>{
  const s=text(task,true);if(!s)stop('Upiši zadatak.');
  const l=[...new Set(s.replace(/lim|sin|cos|t[ag]n?|c?tg|ln|log|exp|sqrt|arc|∫/gi,' ').match(/[a-zA-Zα-ω]/g)||[])];x.letters=new Set(l.filter(c=>c!=='e'&&c!=='π'));
  x.name=name||(x.letters.has('x')?'x':['y','z','t','u'].find(c=>x.letters.has(c))||[...x.letters][0]||'x');
  if(given&&text(given)){const g=readStatement(text(given),x);if(g.extra.length||g.or.flat().some(r=>r.op==='family'))stop('Uvjet piši kao x > 0.');x.given=g;}
  const o=mode.read(s,x);if(kind==='jednadzba')x.letters=new Set([...letters(...trees(o[0])),...(x.given?letters(...trees(x.given)):[])]);if(o.length>1&&(kind==='jednadzba'||kind==='sustav'))stop('Zadatak je jedan redak, bez ⇒.');o[0].task=true;x.base=o[0];
  if(kind==='limes'){if(!x.to)stop('Upiši čemu teži '+x.name+', na primjer lim x→2 (x^2−4)/(x−2).');limitOf(o[0],x);}
  if(kind==='derivacija')derived(o[0].e,x);
  o[0].typed=s;
  return o[0];
 });
 x.first=false;x.mem={vals:{},scale:null,quad:kind==='jednadzba'&&!base.state?quadratic(base,x):null};if(base.state){out.task=base;return out;}
 mode.nums(base).forEach(s=>x.known.add(s));
 const list=(lines||[]).slice(0,LINES),refs=[{o:base,i:-1}];let prev=refs[0],good=prev,broken=null,gap=false,cases=null;
 const run=(a,o)=>{x.rounding=false;x.lone=new Set();const v=guard(()=>mode.judge(a,o,x));if(v.state!=='bad'||!x.about&&!x.degrees)return v;
  // a second, rough look: when whole numbers that the student may have rounded explain the difference, the line is not called wrong
  // It has its own time, which the check of the line does not lose; without an answer in that time the mistake already proven stands.
  if(spare<=0)return v;
  const {rounding,lone,plain}=x,save=until,start=now();until=start+Math.min(spare,limit/6);x.rough=x.plain=true;let w;
  try{w=guard(()=>mode.judge(a,o,x));}finally{const used=now()-start;spare-=used;end+=used;until=save+used;x.rough=false;Object.assign(x,{rounding,lone,plain});}
  if(w.late)return v;
  return w.state!=='bad'||w.less&&!v.less||v.text===INSIDE&&w.text!==INSIDE?unknown(COARSE,{as:v.as,mem:v.mem}):v;};
 // a line may be a chain a = b = c: the first part that does not follow decides
 const compare=(ref,l)=>{const start=x.mem;let a=ref.o,v=null,warn=[];for(const o of l){v=run(a,o);const mem=v.mem||x.mem,z=v.as||o;if(v.state!=='ok'){x.mem=start;return {...v,o:z,mem};}x.mem=mem;warn.push(...(v.warn||[]));if(x.rounding)v={...v,basis:'round',proof:BASIS.round};if(v.basis==='round')soften(z);if(!v.define&&!v.restate)a=z;}const mem=x.mem;x.mem=start;return {...v,warn:[...new Set(warn)],o:a,mem};};
 const soften=o=>{for(const s of mode.nums(o))if(s.includes('.')?!x.known.has(s)||x.about:x.lone.has(s))x.soft.add(s);};
 const close=(u,q)=>Math.abs(u-q)<=1e-6*Math.max(1,Math.abs(u)); // exact and numeric search give the same solution with other last digits
 let rest=null; // solutions that the earlier lines x₁ = … have left
 const parsed=list.map(()=>null);
 const parse=(i,opt={})=>{x.opt=opt;try{return guard(()=>{const s=text(list[i],true);return s?mode.read(s,x):[];});}finally{x.opt={};}};
 for(let i=0;i<list.length;i++){
  const s=tidy(String(list[i]??''));until=Math.min(end,now()+limit/3);
  if(!s){out.lines.push({state:'empty',text:''});continue;}
  if(now()>end){out.lines.push(unknown('Provjera je stala jer je postupak predug.',{late:true}));continue;}
  x.about=about(s);x.degrees=/°/.test(s);x.broken=x.broken||null;
  const l=parsed[i]=parse(i);
  if(l.state){out.lines.push({...l,ref:prev.i});gap=true;continue;}
  let v=compare(prev,l),ref=prev;const mem=v.mem;
  x.plain=true;
  if(v.state!=='ok'&&!v.halt){
   for(const r of [good,cases,refs[0]])if(r&&r!==prev&&v.state!=='ok'){const w=compare(r,l);if(w.state==='ok'){v=w;ref=r;}else if(w.state==='unknown'&&v.state==='bad'&&!w.unread)v=w;else if(r!==cases&&v.state==='bad'&&w.less&&out.lines[prev.i]?.state==='unknown')v=unknown('Redak ima samo dio rješenja, a redak prije njega ne mogu provjeriti.',{mem:w.mem});else if(r===cases&&w.less){v=ok(BASIS.exact,'Slijedi: ovo je jedan od slučajeva.',{part:true,o:w.o,mem:w.mem});ref=r;}}
  }
  if(v.state==='bad'&&v.less&&kind==='jednadzba'){ // x = 0 on this line, the other case below
   const left=new Set(v.lost.map(c=>c.x)),at=[];
   for(let j=i+1;j<list.length&&left.size&&j<i+12;j++){const m=parse(j);if(!m.length)continue;x.about=about(list[j]);const w=run(prev.o,m[0]);x.about=about(s);if(w.state==='ok'||w.less){const miss=(w.lost||[]).map(c=>c.x),n=left.size;for(const c of [...left])if(!miss.some(q=>close(c,q)))left.delete(c);if(left.size<n)at.push(j+1);}}
   const all=v.lost;
   if(!left.size){v=ok(BASIS.exact,'Slijedi: ovo je jedan od slučajeva. Ostala rješenja su u retku '+at.join(' i ')+'.',{part:true,o:v.o,mem:v.mem});cases=prev;}
   else if(l.at(-1).index&&l.at(-1).or.length===1){v=unknown('Ovo je jedno od rješenja prethodnog retka. Ostala nisam našao u sljedećim recima.',{part:true,o:v.o,mem:v.mem});cases=prev;}
   if(v.part)rest=all;
  }else if(rest&&l.at(-1)?.index&&v.state==='ok'&&cases){ // x₂ must be a solution that x₁ is not
   const w=compare(cases,l),miss=w.less?w.lost.map(c=>c.x):[],n=rest.filter(c=>miss.some(q=>close(c.x,q)));
   if(w.less&&n.length===rest.length){v=unknown('Ovo je rješenje već napisano, a jedno od rješenja još nedostaje.',{define:true,mem});}else rest=n;
  }
  const other=v.state!=='bad'?[]:[l,prev.o].flatMap((o,j)=>{const q=j?prev.i<0?base.typed:tidy(String(list[prev.i])):s;if(!LOOSE.test(q)||Object.keys(x.defs||{}).length)return [];x.opt={loose:true};const m=guard(()=>mode.read(lead(q),x));x.opt={};return m.length?[j?[{...prev,o:m.at(-1)},l]:[prev,m]]:[];});
  if(other.length){if(other.some(([p,m])=>compare(p,m).state==='ok'))v=unknown('Zapis bez zagrada može se čitati na dva načina. Umjesto 1/2x napiši 1/(2x) ili (1/2)x, a umjesto e^2x napiši e^(2x).');}
  if(v.state==='bad'&&kind==='sustav'&&/\d,\d/.test(s)){ // x+y=3,2x−y=0 without a space
   x.opt={commas:true};const m=guard(()=>mode.read(text(list[i],true),x));x.opt={};
   if(m.length&&[prev,refs[0]].some(p=>compare(p,m).state==='ok'))v=unknown('Zarez između dvije znamenke može biti decimalni ili odvajati jednadžbe. Između jednadžbi napiši ; ili razmak iza zareza.');
  }
  if(v.state==='bad'&&gap)v=unknown('Redak ne slijedi iz zadnjeg provjerenog, ali redak između njih ne mogu provjeriti.',{counter:v.counter});
  x.plain=false;
  if(v.mem||mem)x.mem=v.mem||mem;const {o,...r}=v;delete r.mem;delete r.as;delete r.less;if(mode.after)mode.after(o,r,x);
  const line=names({...r,ref:ref.i});
  if(line.state==='ok'&&broken!==null){if(ref===good||ref.i<broken){broken=null;x.broken=null;if(good.i>=0||ref.i<0)line.back=true;}else line.after=true;}
  if(line.state==='bad'){if(broken===null)broken=i;else line.later=true;if(out.first===null)out.first=i;}
  out.lines.push(line);
  if(r.domain)x.domain=i;
  if(r.define&&!r.fact&&r.state==='ok'&&o?.or)(x.notes||=[]).push(o);
  if(!r.define&&!r.restate&&o){
   prev={o,i};refs.push(prev);if(line.state==='ok'&&broken===null&&!line.part)good=prev;gap=false;
   mode.nums(o).forEach(n=>x.known.add(n));
  }
 }
 // a final answer with a value that does not satisfy the task: candidates are fine only while a check still follows
 if(kind==='jednadzba'&&out.first===null&&!x.soft.size&&!out.lines.slice(prev.i+1).some(l=>l.state==='unknown'))for(const q of refs.filter(r=>r.i>=0&&(r===prev||out.lines[r.i].part&&refs.slice(refs.indexOf(r)).every(z=>solved(z.o,x.name))))){
  const l=out.lines[q.i];if(l.state!=='ok'||!solved(q.o,x.name))continue;
  until=now()+limit/4;const r=guard(()=>judgeStatements(base,{...q.o,extra:[]},{...x,quiet:true,plain:true}));
  const late=r.extra?r.spill+' ne zadovoljava zadatak.':r.state==='bad'&&r.kind==='added'?r.counter:'';
  if(!late||noted(r,x))continue;
  out.lines[q.i]=names({...withKind(bad('added','Redak sadrži i vrijednost koja ne zadovoljava zadatak. Ako su ovo tek mogućnosti, uvrsti ih u zadatak i u sljedećem retku napiši one koje vrijede.',{counter:late}),'added'),ref:l.ref});
  out.first=q.i;break;
 }
 const last=out.lines.findLastIndex(l=>l.state!=='empty'),end0=out.lines[last]; // the domain is not the solution of an inequality
 if(end0?.define&&end0.state==='ok'&&x.domain===last&&!solved(prev.o,x.name))out.lines[last]={...unknown('Ovo je područje definicije zadatka, a ne njegovo rješenje.'),ref:end0.ref};
 if((lines||[]).length>LINES)out.final='Provjereno je prvih '+LINES+' redaka.';
 else if(out.lines.some(l=>l.state==='ok')&&out.lines.every(l=>l.state==='ok'||l.state==='empty')){until=now()+limit/4;const f=guard(()=>mode.end(prev.o,x,base));out.final=typeof f==='string'?f||'Svi koraci slijede.':'Svi koraci slijede.';}
 out.name=x.name;return out;
}
// How the studio reads a line, for the preview: trees and strings of the formula view, or null
function reading(kind,s){
 if(kind==='matrica'||typeof s!=='string'||s.length>CHARS)return null;
 try{const t=lead(tidy(s)),out=[];let ops=[];const side=split(t,q=>{const n=by(/^(?:[=≈≠<>≤≥;⇒⇔]| ili | i )/)(q);if(n)ops.push(q.slice(0,n));return n;});if(/[∫∈±∞[\]_{}]|lim/i.test(t))return null;side.forEach((q,i)=>{if(i)out.push(' '+ops[i-1].trim()+' ');if(q)out.push(I.parse(q,{prime:kind==='derivacija',colon:true}));});return out;}catch(e){if(e instanceof I.MathError)return null;throw e;}
}
return {KINDS,LINES,CHARS,check,reading};
},Koraci14=Koraci14Core();
if(typeof module!=='undefined')module.exports=Koraci14;
