'use strict';
// Solution sets of equations and inequalities in one unknown, for checking the student's own steps (koraci14.js).
//  exact    polynomials with BigInt coefficients: real roots are isolated with Sturm's theorem, and the truth of both
//           statements is compared at every root and between the roots, so nothing is missed and nothing is rounded
//  numeric  everything else: zeros and breaks of Analiza14 on a stated interval; a doubtful comparison is `unsure`
// Statement: {or:[[rel,...],...]}, rel = {l,r,op} with trees of Izraz14, or {op:'all'|'none'} or {op:'family',e,k}. No DOM.
const Rjesenja14Core=()=>{
const I=()=>Izraz14,A=()=>Analiza14;
const abs=a=>a<0n?-a:a,gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;};
class NotExact extends Error{}
const no=()=>{throw new NotExact('not exact');};
// ---------- fractions {n,d} ----------
const LONG=10n**400n;
const Q=(n,d=1n)=>{if(d<0n){n=-n;d=-d;}const g=gcd(n,d)||1n;n/=g;d/=g;if(abs(n)>LONG||d>LONG)no();return {n,d};};
const text=q=>(q.n<0n?'−':'')+abs(q.n)+(q.d===1n?'':'/'+q.d),num=q=>{const s=BigInt(Math.max(0,q.d.toString().length-200));return Number(q.n/10n**s)/Number(q.d/10n**s);};
const fromText=s=>{const [a,b='']=s.split('.');return Q(BigInt(a+b||'0'),10n**BigInt(b.length));};
// Value of a tree at rational values of the letters: fraction, null where undefined; NotExact for roots, logarithms, π…
function value(r,o){
 const go=q=>value(q,o);
 switch(r.t){
  case 'num':return fromText(r.s);
  case 'sym':return o[r.n]||no();
  case 'par':return go(r.a);
  case 'mask':{const m=go(r.m);return m&&go(r.a);}
  case 'call':return go(r.b);
  case 'neg':{const a=go(r.a);return a&&Q(-a.n,a.d);}
  case 'fn':{const v=r.n==='abs'&&go(r.a[0]);return v===false?no():v&&Q(abs(v.n),v.d);}
  case 'ako':return no();
 }
 const a=go(r.a),b=go(r.b);if(!a||!b)return null;
 if(r.t==='add')return Q(a.n*b.d+b.n*a.d,a.d*b.d);
 if(r.t==='sub')return Q(a.n*b.d-b.n*a.d,a.d*b.d);
 if(r.t==='mul')return Q(a.n*b.n,a.d*b.d);
 if(r.t==='div')return b.n?Q(a.n*b.d,a.d*b.n):null;
 if(b.d!==1n||abs(b.n)>60n)return no();
 if(!a.n&&b.n<=0n)return null; // 0^0 and 0^-1
 return b.n<0n?Q(a.d**-b.n,a.n**-b.n):Q(a.n**b.n,a.d**b.n);
}
// ---------- polynomials, lowest coefficient first, integers ----------
const MAXDEG=36,trim=p=>{while(p.length&&!p.at(-1))p.pop();if(p.length>MAXDEG+1)no();return p;};
const pa=(a,b,s=1n)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0n)+s*(b[i]||0n)));
const pm=(a,b)=>{const o=Array(Math.max(0,a.length+b.length-1)).fill(0n);a.forEach((x,i)=>b.forEach((y,j)=>{o[i+j]+=x*y;}));return trim(o);};
const prim=p=>{const g=p.reduce(gcd,0n);if(g>LONG)no();return g>1n?p.map(c=>c/g):p;};
function rest(a,b){ // remainder up to a positive factor
 a=[...a];const l=b.at(-1),s=l<0n?-1n:1n;
 while(a.length>=b.length){const c=a.at(-1)*s,k=a.length-b.length;a=a.map(v=>v*abs(l));b.forEach((v,j)=>{a[j+k]-=c*v;});trim(a);a=prim(a);}
 return a;
}
const pgcd=(a,b)=>{while(b.length)[a,b]=[b,rest(a,b)];return prim(a);};
function quotient(a,b){ // exact, up to a positive factor when b leads with a positive number
 a=[...a];const l=b.at(-1),out=[];
 for(let k=a.length-b.length;k>=0;k--){for(let i=0;i<a.length;i++)a[i]*=l;for(let i=0;i<out.length;i++)if(out[i]!==undefined)out[i]*=l;const c=a[k+b.length-1]/l;out[k]=c;b.forEach((v,j)=>{a[j+k]-=c*v;});}
 return prim(trim(out));
}
// Exact quotient with integer coefficients: b divides a and is primitive, or is a itself. Nothing is cancelled, because the
// value of n/d depends on the content that prim() drops.
function exactly(a,b){
 a=[...a];const l=b.at(-1),out=[];
 for(let k=a.length-b.length;k>=0;k--){const t=a[k+b.length-1];if(t%l)no();const c=t/l;out[k]=c;b.forEach((v,j)=>{a[j+k]-=c*v;});}
 if(a.some(Boolean))no();return trim(out);
}
// w with w² = p, or null
function squareRoot(p){
 if(!p.length)return [];if(p.length%2===0||p.at(-1)<0n)return null;
 const k=(p.length-1)/2,w=Array(k+1).fill(0n),root=n=>{let r=BigInt(Math.floor(Math.sqrt(Number(n))));for(let i=0;i<200;i++){const q=r?(r+n/r)/2n:1n;if(q===r||q===r+1n&&q*q>n)break;r=q;}while(r*r>n)r--;while((r+1n)*(r+1n)<=n)r++;return r;};
 if(p.at(-1)>10n**60n)return null;w[k]=root(p.at(-1));
 for(let i=k-1;i>=0;i--){let s=p[k+i];for(let j=i+1;j<k;j++)s-=w[j]*(w[k+i-j]||0n)*(k+i-j>i?1n:0n);const m=2n*w[k];if(s%m)return null;w[i]=s/m;}
 const q=pm(w,w);return q.length===p.length&&q.every((v,i)=>v===p[i])?w:null;
}
const derive=p=>p.slice(1).map((c,i)=>c*BigInt(i+1));
const at=(p,q)=>{let s=0n,d=1n;for(let i=p.length-1;i>=0;i--){s=s*q.n+p[i]*d;d*=q.d;}return s>0n?1:s<0n?-1:0;};
const sturm=p=>{const c=[p,prim(derive(p))];while(c.at(-1).length>1){const r=rest(c.at(-2),c.at(-1)).map(v=>-v);if(!r.length)break;c.push(r);}return c;};
const changes=(c,q)=>{let n=0,last=0;for(const p of c){const s=at(p,q);if(s&&last&&s!==last)n++;if(s)last=s;}return n;};
const count=(c,l,r)=>changes(c,l)-changes(c,r); // roots in (l, r]
const mid=(a,b)=>Q(a.n*b.d+b.n*a.d,2n*a.d*b.d),less=(a,b)=>a.n*b.d<b.n*a.d;
// Real roots of p in order: {q} a fraction or {lo,hi,s} an interval with one root, s = Sturm chain
function roots(p){
 if(p.length<2)return [];
 p=quotient(p,pgcd(p,prim(derive(p))));
 const out=[];let c=sturm(p);const top=p.map(abs).reduce((a,b)=>a>b?a:b)/abs(p.at(-1))+2n;
 const known=q=>{out.push({q});p=quotient(p,[-q.n,q.d]);c=p.length>1?sturm(p):null;};
 const split=(l,r)=>{ // list of intervals, or a fraction that is a root
  const n=count(c,l,r);if(!n)return [];if(n===1)return [{lo:l,hi:r}];
  const m=mid(l,r);if(!at(p,m))return m;
  const a=split(l,m);if(!Array.isArray(a))return a;const b=split(m,r);return Array.isArray(b)?[...a,...b]:b;
 };
 for(;c;){
  const l=split(Q(-top),Q(top));if(!Array.isArray(l)){known(l);continue;}
  let hit=null;
  for(const o of l){
   o.s=c;shrink(o,60);const g=A().rational((num(o.lo)+num(o.hi))/2,1e6,1e-13);
   if(o.q)hit=o.q;else if(g){const q=Q(BigInt(g[0]),BigInt(g[1]));if(!at(p,q))hit=q;}
   if(hit)break;
  }
  if(hit){known(hit);continue;}
  out.push(...l);break;
 }
 return out.sort((a,b)=>less(a.q||a.hi,b.q||b.lo)||less(a.q||a.lo,b.q||b.hi)&&num(a.q||mid(a.lo,a.hi))<num(b.q||mid(b.lo,b.hi))?-1:1);
}
function shrink(o,n=1){
 for(let i=0;i<n&&!o.q;i++){const m=mid(o.lo,o.hi);if(!at(o.s[0],m)){o.q=m;return;}if(count(o.s,o.lo,m))o.hi=m;else o.lo=m;}
}
// Sign of the polynomial h at the root o of another polynomial
function signAt(h,o){
 if(!h.length)return 0;if(h.length<2)return h[0]>0n?1:-1;
 if(o.q)return at(h,o.q);
 const g=pgcd(h,o.s[0]);
 if(g.length>1&&count(sturm(g),o.lo,o.hi))return 0;
 const c=sturm(h);for(let i=0;count(c,o.lo,o.hi)||!at(h,o.lo);i++){if(i>400)no();shrink(o);if(o.q)return at(h,o.q);}
 return at(h,o.hi);
}
// ---------- exact comparison ----------
// Left minus right as n/d in x, one case for every choice of signs inside | |. holes: polynomials that must not be 0
function cases(e,x){
 const out=[],signs=[];
 for(let k=0;k<(1<<signs.length)||!k;k++){
  let i=0;const holes=[],when=[];
  const con=q=>[[q.n].filter(Boolean),[q.d]];
  const red=([n,d])=>{const g=n.length?pgcd(n,d):d;if(g.length>1){if(n.length)n=exactly(n,g);d=exactly(d,g);if(!n.length)d=[1n];}const c=[...n,...d].reduce(gcd,0n);if(c>LONG)no();return c>1n?[n.map(v=>v/c),d.map(v=>v/c)]:[n,d];};
  const go=r=>{
   switch(r.t){
    case 'num':return con(fromText(r.s));
    case 'sym':return r.n===x?[[0n,1n],[1n]]:no();
    case 'par':return go(r.a);
    case 'mask':go(r.m);return go(r.a);
    case 'call':return go(r.b);
    case 'neg':{const [n,d]=go(r.a);return [n.map(v=>-v),d];}
    case 'fn':{
     if(r.n!=='abs'&&r.n!=='sqrt')no();let [n,d]=go(r.a[0]);if(r.n==='sqrt'){n=squareRoot(pm(n,d))||no();[n,d]=red([n,d]);}const j=i++; // √(u²) = |u|
     if(j>3)no();if(j>=signs.length)signs.push(0);
     const minus=k>>j&1;when.push([n,d,minus?-1:1]);return minus?[n.map(v=>-v),d]:[n,d];
    }
    case 'ako':no();
   }
   const [a,b]=go(r.a);
   if(r.t==='pow'){
    const v=value(r.b,{});if(!v||v.d!==1n||abs(v.n)>40n)no();
    let m=v.n,n=[1n],d=[1n],p=a,q=b;if(m<=0n){holes.push(a);if(m<0n){m=-m;[p,q]=[b,a];}}
    if(!p.length&&!m)no();
    for(let j=0n;j<m;j++){n=pm(n,p);d=pm(d,q);}
    return red([n,d]);
   }
   const [c,e]=go(r.b);
   if(r.t==='mul')return red([pm(a,c),pm(b,e)]);
   if(r.t==='div'){holes.push(c);if(!c.length)return [[],[1n]];return red([pm(a,e),pm(b,c)]);}
   return red([pa(pm(a,e),pm(c,b),r.t==='add'?1n:-1n),pm(b,e)]);
  };
  const [n,d]=go(e);out.push({n,d,holes,when});
 }
 return out;
}
const TEST={'=':s=>s===0,'≈':s=>s===0,'≠':s=>s!==0,'<':s=>s<0,'>':s=>s>0,'≤':s=>s<=0,'≥':s=>s>=0};
const diff=r=>({t:'sub',a:r.l,b:r.r});
const prepare=(f,x)=>f.or.map(l=>l.map(r=>r.op==='all'||r.op==='none'?r:r.op==='family'?no():{...r,c:cases(diff(r),x)}));
// true, false or null (a side is undefined there)
function holds(f,sign){
 const rel=r=>{
  if(r.op==='all'||r.op==='none')return r.op==='all';
  const c=r.c.find(q=>q.when.every(([n,d,s])=>{const v=sign(n)*sign(d);return s>0?v>=0:v<0;}));
  if(!c||c.holes.some(h=>!sign(h)))return null;
  return TEST[r.op](sign(c.n)*sign(c.d));
 };
 let dead=false;
 for(const l of f){const v=l.map(rel);if(v.every(q=>q===true))return true;if(v.every(q=>q!==false))dead=true;}
 return dead?null:false;
}
const simple=(l,r)=>{ // a short fraction between two numbers
 if(!l&&!r)return Q(0n);const fl=q=>q.n>=0n?q.n/q.d:-((-q.n+q.d-1n)/q.d);
 if(!l)return Q(fl(r)-1n);if(!r)return Q(fl(l)+2n);
 const m=mid(l,r);for(const d of [1n,2n,5n,10n,100n]){const v=Q(fl(Q(m.n*d,m.d)),d);if(less(l,v)&&less(v,r))return v;const w=Q(fl(Q(m.n*d,m.d))+1n,d);if(less(l,w)&&less(w,r))return w;}
 return m;
};
function exact(a,b,given,x){
 const f=[a,b,given].map(q=>q&&prepare(q,x)),all=[];
 for(const l of f)for(const r of (l||[]).flat())for(const c of r.c||[]){all.push(c.n,c.d,...c.holes);for(const [n,d] of c.when)all.push(n,d);}
 let P=[1n];const seen=new Set();
 for(let p of all){if(p.length<2)continue;p=prim(p);const g=pgcd(P,p);p=quotient(p,g.length>1?g:[1n]);const key=p.join();if(p.length<2||seen.has(key))continue;seen.add(key);P=prim(pm(P,p));}
 const R=roots(P);
 for(let i=1;i<R.length;i++){const [l,r]=[R[i-1],R[i]];for(let k=0;k<400&&!less(l.q||l.hi,r.q||r.lo);k++){shrink(l);shrink(r);}}
 const cells=[];
 for(let i=0;i<=R.length;i++){
  const q=simple(i?R[i-1].q||R[i-1].hi:null,i<R.length?R[i].q||R[i].lo:null);
  cells.push({gap:true,x:num(q),q,s:h=>at(h,q)});
  if(i<R.length)cells.push({gap:false,x:R[i].q?num(R[i].q):num(mid(R[i].lo,R[i].hi)),q:R[i].q,s:h=>signAt(h,R[i])});
 }
 return cells.map(({s,...c})=>{const g=!f[2]||holds(f[2],s)===true;return {...c,a:g&&holds(f[0],s),b:g&&holds(f[1],s)};});
}
// ---------- numeric comparison ----------
const WINDOWS=[[-12,12],[-150,150]],FAR=[[-5000,5000],[-1e6,1e6]],TRIG=['sin','cos','tan','cot','sec','csc'];
const within=(r,f)=>f(r)||(r.t==='fn'?r.a:r.t==='ako'?[...r.c.flatMap(q=>[...q.c.a,q.v]),...(r.b?[r.b]:[])]:[r.a,r.b,r.m].filter(Boolean)).some(q=>within(q,f));
// made of powers, roots, logarithms and absolute values: smooth far from 0, so zeros can be looked for there too
const tame=e=>!within(e,r=>r.t==='ako'||r.t==='fn'&&!['sqrt','cbrt','abs','ln','log','log2'].includes(r.n)||r.t==='pow'&&I().symbols(r.b).size>0);
// Slope of a tree that is linear in x, or null
const slope=(e,x)=>{const f=I().compile(e),at=v=>f({[x]:v}),k=at(1)-at(0);return [2,3.5,-7,40].every(v=>Math.abs(at(v)-at(0)-v*k)<=1e-9*Math.max(1,Math.abs(v*k),Math.abs(at(0))))?k:null;};
// Period of a statement {p, min}: every x stands in a trigonometric function of a linear argument, or x = c + kP. Otherwise null.
function period(f,x){
 const all=[];
 const walk=r=>{
  if(!I().symbols(r).has(x))return true;if(r.t==='sym')return false;
  if(r.t==='fn'&&TRIG.includes(r.n)&&I().symbols(r.a[0]).size===1){const k=slope(r.a[0],x);if(k)all.push(2*Math.PI/Math.abs(k));return !!k;}
  return r.t!=='ako'&&(r.t==='fn'?r.a:[r.a,r.b,r.m].filter(Boolean)).every(walk);
 };
 for(const r of f.or.flat()){
  if(r.op==='all'||r.op==='none')continue;
  if(r.op==='family'){
   const v=I().compile(r.e),at=k=>v({[r.k]:k}),m=[1,2,3,4].find(m=>{const d=at(m)-at(0);return d&&Array.from({length:13},(_,i)=>i-6).every(k=>Math.abs(at(k+m)-at(k)-d)<1e-9*Math.max(1,Math.abs(d)));});
   if(!m)return null;all.push(Math.abs(at(m)-at(0)));
  }else if(!walk(r.l)||!walk(r.r))return null;
 }
 return all.length?{p:all.reduce(common),min:Math.min(...all)}:null;
}
const common=(p,q)=>{if(!p||!q)return NaN;const f=A().rational(p/q,2000,1e-10);return f?q*f[0]:NaN;}; // least common multiple
const near=(a,b,t=1e-9)=>Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b));
// Points where the relation can change, {x, zero}; whole = nothing can lie outside of what was searched
function edges(r,x,tick,span=WINDOWS){
 if(r.op==='all'||r.op==='none')return {list:[],whole:true};
 const put=t=>x==='x'?t:I().substitute(t,x,{t:'sym',n:'x'});
 if(r.op==='family'){const f=I().compile(r.e),list=[];const top=span.at(-1)[1],n=Math.min(6000,Math.max(400,Math.ceil(2*top/(Math.abs(f({[r.k]:1})-f({[r.k]:0}))||1))));for(let k=-n;k<=n;k++){const v=f({[r.k]:k});if(Math.abs(v)<=top)list.push({x:v,zero:true});}return {list,whole:false,family:true};}
 const e=put(diff(r)),g=A().bind(e);r.g=g;r.sides=[r.l,r.r].map(q=>A().bind(put(q)));
 if(r.l.t==='sym'&&r.l.n===x&&!I().symbols(r.r).has(x)){const v=r.sides[1].f(0);return {list:Number.isNaN(v)?[]:[{x:v,zero:true}],whole:true};}
 try{ // rational numbers only: exact roots
  const c=cases(diff(r),x),list=[];
  for(const q of c)for(const p of [q.n,q.d,...q.holes,...q.when.flat().filter(Array.isArray)])for(const o of roots(p))list.push({x:o.q?num(o.q):num(mid(o.lo,o.hi))});
  return {list,whole:true};
 }catch(err){if(!(err instanceof NotExact))throw err;}
 const list=[];
 const wide=span===WINDOWS&&tame(e)?[...WINDOWS,...FAR]:span;
 wide.forEach(([a,b],i)=>{
  tick();const stops=A().breaks(g,a,b);let turn=[];
  try{turn=A().roots(A().bind(I().derivative(e).raw),a,b).points;}catch(err){if(!(err instanceof I().MathError))throw err;}
  tick();const z=A().roots(g,a,b,[...stops.map(q=>q.x),...turn],stops.filter(q=>!q.defined).map(q=>q.x)),fresh=v=>!i||Math.abs(v)>wide[i-1][1];
  for(const q of stops)if(fresh(q.x))list.push({x:q.x,zero:q.defined&&Math.abs(q.y)<1e-9,stop:q});
  for(const v of z.points)if(fresh(v))list.push({x:v,zero:true});
  for(const s of z.spans)for(const v of s)if(fresh(v))list.push({x:v,zero:true});
 });
 return {list,whole:false};
}
// Shift of the root of r near v when its freshly rounded decimals move by half of the last digit
function play(r,v,slack){
 if(slack&&r.op==='family'){const S=slack(r);return S?S(v)*1.02||0:0;} // x = 0,3047 + 2kπ
 if(!slack||!r.g)return 0;
 const S=slack(r);if(!S)return 0;
 const h=1e-6*Math.max(1,Math.abs(v)),d=Math.abs(r.g.f(v+h)-r.g.f(v-h))/(2*h);
 return Number.isFinite(d)&&d?S(v)/d*1.02:0;
}
function numeric(a,b,given,x,{tick,slack}){
 const rel=[a,b,given].map(f=>f?f.or.flat():[]),kin=[a,b].map(f=>period(f,x)),fam=rel.flat().some(r=>r.op==='family');
 // periodic sets are compared over the whole common period, otherwise 8kπ would pass for 4kπ
 const P=fam&&kin[0]&&kin[1]?common(kin[0].p,kin[1].p):NaN,most=Math.max(...kin.map(k=>k?k.p:0)),H=P>0?Math.max(12,P*.51):fam&&!rel.flat().some(r=>r.op==='family'&&within(r.e,q=>q.t==='num'&&q.s.includes('.')))?60:12;
 const far=Math.max(150,H,Number.isFinite(most)?1.6*most:0),span=P>0?[[-1.02*H,1.02*H]]:far>150?[WINDOWS[0],[-far,far]]:WINDOWS,info=rel.map(l=>l.map(r=>edges(r,x,tick,span)));
 const whole=info.flat().every(o=>o.whole),family=info.flat().some(o=>o.family),out={approx:false,unsure:(far>150||H>12)&&most>0&&(P>0?H:far)/Math.min(...kin.filter(Boolean).map(k=>k.min))>120,whole,common:0,period:P>0};
 const W=family?[-H,H]:span[1],pts=[];
 // roots of a, then the ones of b moved to a when the difference is only rounding
 rel.forEach((l,i)=>l.forEach((r,j)=>{for(const o of info[i][j].list){const t=i<2?play(r,o.x,slack):0;pts.push({...o,r,t,k:i});}}));
 const cl=[];
 for(const p of pts.sort((u,v)=>(u.k===1)-(v.k===1)||u.x-v.x)){
  const c=cl.filter(q=>near(q.x,p.x)||Math.abs(q.x-p.x)<=p.t+q.t).sort((u,v)=>Math.abs(u.x-p.x)-Math.abs(v.x-p.x))[0];
  if(c){if(!near(c.x,p.x))out.approx=true;c.own.push(p);}else cl.push({x:p.x,t:p.t,own:[p]});
 }
 cl.sort((u,v)=>u.x-v.x);
 for(let i=1;i<cl.length;i++)if(near(cl[i].x,cl[i-1].x,1e-7))out.unsure=true;
 const sign=(r,c,v)=>{ // sign of left - right: -1, 0, 1, null undefined, undefined = unsure
  if(r.op==='family')return c&&c.own.some(p=>p.r===r)?0:1;
  const own=c&&c.own.find(p=>p.r===r&&(p.zero||p.stop));
  if(own){if(own.zero)return 0;if(!own.stop.defined)return null;if(Number.isFinite(own.stop.y))return Math.sign(own.stop.y);}
  const mine=c&&c.own.find(p=>p.r===r);if(mine)v=mine.x; // a root moved only by rounding is judged where this line has it
  const w=r.g.wide(v),[l,q]=r.sides.map(s=>s.f(v));if(Number.isNaN(w)||Number.isNaN(l)&&Number.isNaN(q))return Number.isNaN(w)?null:undefined;if(!Number.isFinite(w))return undefined;
  const m=Math.max(r.g.noise(v)/(32*Number.EPSILON),Math.abs(l||0),Math.abs(q||0)),d=Math.abs(w);
  if(d>1e-6*m||!c&&d>1e-11*m)return Math.sign(w);return c&&d<=1e-9*m?0:undefined;
 };
 const truth=(f,c,v)=>{
  let dead=false,odd=false;
  for(const l of f.or){const t=l.map(r=>r.op==='all'||r.op==='none'?r.op==='all':(s=>s===null||s===undefined?s:TEST[r.op==='family'?'=':r.op](s))(sign(r,c,v)));
   if(t.every(q=>q===true))return true;if(t.includes(false))continue;if(t.includes(undefined))odd=true;else dead=true;}
  return odd?undefined:dead?null:false;
 };
 const cells=[],push=(gap,v,c)=>{const g=given?truth(given,c,v):true,q=[a,b].map(f=>g===true?truth(f,c,v):g===undefined?undefined:false);if(q.includes(undefined)){out.unsure=true;return null;}return {gap,x:v,a:q[0],b:q[1]};};
 const inW=family?cl.filter(c=>Math.abs(c.x)<=H+1e-4):cl,lim=[Math.min(W[0],(inW[0]?.x??0)-3),Math.max(W[1],(inW.at(-1)?.x??0)+3)];
 for(let i=0;i<=inW.length;i++){
  tick();const l=i?inW[i-1].x:lim[0],r=i<inW.length?inW[i].x:lim[1];
  if(r-l>1e-6*Math.max(1,Math.abs(l))){
   const q=[.5,.21,.83].map(t=>push(true,l+(r-l)*t,null)).filter(Boolean),o=q[0];
   if(o&&q.some(p=>p.a!==o.a||p.b!==o.b))out.unsure=true;else if(o){const n=Math.max(Math.ceil(l+1e-9),Math.min(Math.floor(r-1e-9),0));cells.push({...o,x:n>l&&n<r?n:o.x});}
  }
  if(i<inW.length){const q=push(false,inW[i].x,inW[i]);if(q){cells.push(q);if(q.a===true&&q.b===true)out.common++;}}
 }
 out.window=W;out.edges=inW.length;return {...out,cells};
}
// ---------- where a tree can change its form ----------
// Zeros of everything under an absolute value, a root or a case, and of denominators and logarithms: {points, sure}.
// Between two neighbouring points one formula holds. sure = false when some of these zeros cannot all be found.
const BRANCH=['abs','sqrt','sgn','root','min','max','floor','ceil','asin','acos'];
const branches=t=>{const out=[];within(t,r=>{if(r.t==='ako'||r.t==='fn'&&BRANCH.includes(r.n)||r.t==='pow'&&I().symbols(r.a).size&&!/^-?\d+$/.test(r.b.t==='num'?r.b.s:r.b.t==='neg'&&r.b.a.t==='num'?r.b.a.s:''))out.push(r);return false;});return out;};
function turns(t,x,tick=()=>{}){
 const e=x==='x'?t:I().substitute(t,x,{t:'sym',n:'x'}),need=new Set(branches(e).flatMap(r=>I().singular(r).map(q=>I().plain(q.e)))),seen=new Set(),points=[];let sure=true;
 for(const {e:u} of I().singular(e)){
  const key=I().plain(u);if(!I().symbols(u).has('x')||seen.has(key))continue;seen.add(key);tick();
  try{for(const q of cases(u,'x'))for(const p of [q.n,q.d,...q.holes,...q.when.flat().filter(Array.isArray)])for(const o of roots(p))points.push(o.q?num(o.q):num(mid(o.lo,o.hi)));continue;}
  catch(err){if(!(err instanceof NotExact||err instanceof RangeError))throw err;}
  let found=0;const g=A().bind(u);
  for(const [a,b] of tame(u)?[...WINDOWS,...FAR]:WINDOWS){
   tick();let turn=[];try{turn=A().roots(A().bind(I().derivative(u).raw),a,b).points;}catch(err){if(!(err instanceof I().MathError))throw err;}
   const z=A().roots(g,a,b,turn),l=[...z.points,...z.spans.flat()].slice(0,300);found+=l.length;points.push(...l);
  }
  if(!found&&need.has(key)&&!never({or:[[{l:u,r:{t:'num',s:'0'},op:'='}]]},'x'))sure=false;
 }
 return {points:[...new Set(points.filter(Number.isFinite))].sort((a,b)=>a-b),sure};
}
// Numbers between the turning points and beyond the last ones, the simplest one first in every interval
function probes(points){
 const out=[],n=points.length;if(!n)return out;
 for(let i=0;i<=n;i++){
  const l=i?points[i-1]:points[0]-100,r=i<n?points[i]:points[n-1]+100;if(!(r-l>1e-9*Math.max(1,Math.abs(l))))continue;
  const c=Math.max(Math.ceil(l+1e-9),Math.min(Math.floor(r-1e-9),0)),list=[.5,.23,.81].map(t=>l+(r-l)*t);if(c>l&&c<r)list.unshift(c);out.push(list);
 }
 return out;
}
// Do two trees in the letter x agree wherever both are defined? Exact, or NotExact: [{q, a}] with a = true, false or null (undefined)
const identity=(a,b,x,given)=>exact({or:[[{l:a,r:b,op:'='}]]},{or:[[{op:'all'}]]},given,x).filter(c=>c.b===true);
// ---------- no solution at all ----------
// Interval of values of a tree for x in [l,h] (ends may be infinite), padded for rounding; null when nothing is known.
function range(r,x){
 const pad=([a,b])=>Number.isNaN(a)||Number.isNaN(b)?[-Infinity,Infinity]:[a-1e-12*Math.abs(a),b+1e-12*Math.abs(b)],z=(a,b)=>a===0||b===0?0:a*b;
 const mono=(f,lo=-Infinity,hi=Infinity)=>([a,b])=>b<lo||a>hi?null:pad([f(Math.max(a,lo)),f(Math.min(b,hi))]);
 const F={exp:mono(Math.exp),ln:mono(Math.log,0),log:mono(Math.log10,0),log2:mono(Math.log2,0),sqrt:mono(Math.sqrt,0),cbrt:mono(Math.cbrt),atan:mono(Math.atan),asin:mono(Math.asin,-1,1),sinh:mono(Math.sinh),tanh:mono(Math.tanh),
  sin:()=>[-1,1],cos:()=>[-1,1],abs:([a,b])=>pad([a>0?a:b<0?-b:0,Math.max(Math.abs(a),Math.abs(b))]),cosh:([a,b])=>[1,Math.cosh(Math.max(Math.abs(a),Math.abs(b)))]};
 const go=r=>{ // null = the tree is undefined on the whole interval
  if(r.t==='num')return [+r.s,+r.s];
  if(r.t==='sym')return r.n==='x'?x:r.n==='π'?[Math.PI,Math.PI]:r.n==='e'?[Math.E,Math.E]:[-Infinity,Infinity];
  if(r.t==='par')return go(r.a);
  if(r.t==='fn'){if(r.a.length>1||!F[r.n])return [-Infinity,Infinity];const u=go(r.a[0]);return u&&F[r.n](u);}
  if(r.t==='neg'){const a=go(r.a);return a&&[-a[1],-a[0]];}
  if(!['add','sub','mul','div','pow'].includes(r.t))return [-Infinity,Infinity];
  const a=go(r.a),b=go(r.b);if(!a||!b)return null;
  if(r.t==='add')return pad([a[0]+b[0],a[1]+b[1]]);if(r.t==='sub')return pad([a[0]-b[1],a[1]-b[0]]);
  const box=(p,q)=>{const v=[z(p[0],q[0]),z(p[0],q[1]),z(p[1],q[0]),z(p[1],q[1])];return pad([Math.min(...v),Math.max(...v)]);};
  if(r.t==='mul')return box(a,b);
  if(r.t==='div')return b[0]<=0&&b[1]>=0?[-Infinity,Infinity]:box(a,[1/b[1],1/b[0]]);
  if(a[0]>0)return F.exp(box(b,F.ln(a)));
  if(b[0]===b[1]&&Number.isInteger(b[0])&&b[0]>0)return b[0]%2?pad([a[0]**b[0],a[1]**b[0]]):pad([a[0]>0?a[0]**b[0]:a[1]<0?a[1]**b[0]:0,Math.max(a[0]**b[0],a[1]**b[0])]);
  return [-Infinity,Infinity];
 };
 return go(r);
}
function never(f,x){ // proof that the statement holds for no real x
 const cut=[-Infinity,...Array.from({length:129},(_,i)=>(i-64)/4),Infinity];
 const rel=r=>{
  if(r.op==='none')return true;if(r.op==='all'||r.op==='family')return false;
  const e=x==='x'?diff(r):I().substitute(diff(r),x,{t:'sym',n:'x'});
  return cut.every((l,i)=>{if(!i)return true;const v=range(e,[cut[i-1],l]);if(!v)return true;return {'=':v[0]>0||v[1]<0,'≈':false,'≠':false,'<':v[0]>=0,'≤':v[0]>0,'>':v[1]<=0,'≥':v[1]<0}[r.op];});
 };
 return f.or.every(l=>l.some(rel));
}
// ---------- both ----------
const label=c=>c.q?text(c.q):A().number(c.x);
// {same, lost, added, exact, approx, unsure, none, ...}; lost = true in a only, added = true in b only, as {x, t, q, gap, dead}
function compare(a,b,{x='x',given=null,tick=()=>{},slack=null,rounded=false}={}){
 let cells,o={exact:true,whole:true,unsure:false,approx:false};
 try{if(rounded)no();cells=exact(a,b,given,x);}
 catch(e){
  if(!(e instanceof NotExact||e instanceof RangeError))throw e;
  o={exact:false,...numeric(a,b,given,x,{tick,slack})};cells=o.cells;
 }
 tick();
 const pick=(p,q)=>cells.filter(c=>c[p]===true&&c[q]!==true).map(c=>({x:c.x,t:label(c),q:c.q,gap:c.gap,dead:c[q]===null}));
 const r={...o,cells,lost:pick('a','b'),added:pick('b','a')},some=k=>cells.some(c=>c[k]===true),every=k=>cells.every(c=>c[k]!==false);
 r.none=!some('a')&&!some('b');r.emptyA=!some('a');r.emptyB=!some('b');r.all=every('a')&&every('b')&&some('a')&&some('b');
 r.same=!r.lost.length&&!r.added.length;
 if(!r.exact&&!r.whole&&r.emptyA)r.never=never(a,x);
 return r;
}
return {NotExact,value,text,num,Q,compare,cases,turns,probes,branches,within,identity};
},Rjesenja14=Rjesenja14Core();
if(typeof module!=='undefined')module.exports=Rjesenja14;
