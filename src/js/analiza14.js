'use strict';
// Numeric analysis of a function of x on an interval: breaks (poles, holes, jumps, ends of the domain), limits, zeros,
// extrema, inflections, asymptotes, definite integral and curve sampling. Works on expression trees of Izraz14, no DOM.
// Everything is found on the given interval only, and a result that cannot be established reliably is reported as unknown.
const Analiza14Core=()=>{
const EPS=Number.EPSILON,I=()=>Izraz14;
const near=(a,b,t=1e-9)=>Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b));
const uniq=(a,t)=>a.sort((x,y)=>x-y).filter((x,i)=>!i||x-a[i-1]>t);
// Function with free letters fixed: raw tree, value and size of its rounding error.
// value(x) is f(x) for showing: undefined when x is a pole to the last digits, as tan(π/2), where the double is a number.
function bind(raw,values={}){
 for(const [k,v] of Object.entries(values))if(k!=='x')raw=I().substitute(raw,k,I().literal(v));
 const c=I().compile(raw),w=I().compile(raw,true),m=I().scale(raw);let strict=null;
 // unsure: the value may as well be undefined (a denominator inside its own rounding error) or both terms have underflowed
 return {raw,f:x=>c({x}),wide:x=>w({x}),noise:x=>32*EPS*m({x}),value:x=>{const v=c({x});return Math.abs(v)>1e9&&(strict||=I().scale(raw,4*EPS))({x})===Infinity?NaN:v;},unsure:x=>{const k=m({x});return k===Infinity||k>0&&k<1e-300&&c({x})===0;}};
}
// Sign of g at x: ±1, 0 when the value is inside its rounding error, null when it is undefined or cannot be told from undefined.
const signOf=(g,x)=>{const v=g.f(x);return Number.isNaN(v)?null:Math.abs(v)>g.noise(x)?Math.sign(v):g.unsure(x)?null:0;};
// Rational number with a small denominator next to v (continued fraction), or null.
function rational(v,max=1000,tol=1e-12){
 let a=Math.floor(v),p0=1,q0=0,p=a,q=1,r=v-a;
 for(let i=0;i<20&&q<=max;i++){
  if(Math.abs(p/q-v)<=tol*Math.max(1,Math.abs(v)))return [p,q];
  if(!r)break;
  a=Math.floor(1/r);r=1/r-a;[p0,p]=[p,a*p+p0];[q0,q]=[q,a*q+q0];
 }
 return null;
}
// Exact proof by rational arithmetic that the expression is 0 at p/q.
function proved(raw,[p,q]){const n=I().literal,e=I().exact(I().substitute(raw,'x',{t:'div',a:n(p),b:n(q)}));return !!e&&e.t==='num'&&+e.s===0;}
// Only numbers, x, + - · / and whole powers: there the proof is possible for every fraction.
const plainOps=r=>r.t==='num'||r.t==='sym'&&r.n==='x'||(['par','neg','add','sub','mul','div'].includes(r.t)||r.t==='pow'&&r.b.t==='num'&&/^\d+$/.test(r.b.s))&&plainOps(r.a)&&(!r.b||plainOps(r.b))||r.t==='call'&&plainOps(r.b)||r.t==='mask'&&plainOps(r.a);
// Best fractions beside v from its continued fraction, at most 60, with denominators up to 1000.
function beside(v){
 let a=Math.floor(v),p0=1,q0=0,p=a,q=1,r=v-a;const out=[[p,q],[p+1,1]];
 while(r>1e-12&&out.length<60){
  a=Math.floor(1/r);r=1/r-a;
  for(let j=Math.max(1,a-9);j<=a&&j*q+q0<=1000;j++)out.push([j*p+p0,j*q+q0]);
  [p0,p]=[p,a*p+p0];[q0,q]=[q,a*q+q0];if(q>1000)break;
 }
 return out.slice(0,60);
}
// ---------- zeros ----------
const GRID=1200;
// Zeros of g on [a,b]: single points and whole intervals where g is 0. extra are points that must be in the grid, stops are
// breaks {x, kind, defined}: the grid is refined towards them, because a zero may lie between a pole and the next grid point. Such a point
// only shows a sign: beside a pole the rounding error is large and a value inside it proves nothing.
function roots(g,a,b,extra=[],stops=[]){
 const step=(b-a)/GRID,steep=stops.filter(q=>q.kind!=='smooth'),deep=Math.max(1,Math.min(12,Math.floor(400/steep.length)));
 const near0=new Set(steep.flatMap(q=>Array.from({length:2*deep},(_,i)=>q.x+(i%2?1:-1)*step*4**-(1+(i>>1)))));for(const x of extra)near0.delete(x);
 const xs=uniq([...Array.from({length:GRID+1},(_,i)=>a+i*step),b,...[...extra,...near0].filter(x=>x>=a&&x<=b)],0);
 const no=new Set(banned(stops)),gone=x=>stops.some(q=>q.x===x||!q.defined&&near(q.x,x,1e-12)),sign=x=>no.has(x)?null:signOf(g,x);
 const points=[],spans=[],unsure=[];let last=null,zero=[],prior=null,broken=false;
 const zeroEnd=(z,o)=>{ // end of an interval of zeros, between a zero z and a point o where g is not 0
  if(o===null||o===undefined)return z;
  for(let i=0;i<60;i++){const m=(z+o)/2;if(m===z||m===o)break;if(sign(m)===0)z=m;else o=m;}
  const v=Math.abs(z-o)<1e-9?o:z;return Math.abs(v)<1e-12*(b-a)?0:v;
 };
 const bisect=(l,r,sl)=>{
  const top=Math.abs(g.f(l))+Math.abs(g.f(r));
  for(let i=0;i<200;i++){
   let m=(l+r)/2;if(m<=l||m>=r)break;
   let v=g.f(m);if(Number.isNaN(v)){m=l+(r-l)*.37;v=g.f(m);if(Number.isNaN(v))return null;}
   if(v===0)return m;
   if(Math.sign(v)===sl)l=m;else r=m;
  }
  const x=Math.abs(g.f(l))<Math.abs(g.f(r))?l:r;
  return Math.abs(g.f(x))<=1e-6*top||top<1e-290?x:null; // otherwise a pole or a jump, not a zero
 };
 const flush=(x,s)=>{
  if(!zero.length)return false;
  if(zero.length>3&&zero.at(-1)-zero[0]>2.5*step)spans.push([zeroEnd(zero[0],prior),zeroEnd(zero.at(-1),x)]);
  else if(!broken){ // zeros up to a point where g is undefined are its rounding error, not zeros of g
   const cross=last&&s&&last[1]*s<0?bisect(last[0],x,last[1]):null;
   points.push(cross??zero.reduce((p,q)=>Math.abs(g.f(q))<Math.abs(g.f(p))||extra.includes(q)&&g.f(q)===g.f(p)?q:p));
  }
  zero=[];return true;
 };
 for(const x of xs){
  const s=sign(x);if(!s&&near0.has(x))continue;
  if(s===null){
   const lost=!Number.isNaN(g.f(x)),stop=lost||gone(x);if(lost&&!no.has(x))unsure.push(x);
   broken||=stop;flush(x);last=null;prior=x;broken=stop;continue;
  }
  if(s===0){zero.push(x);continue;}
  const found=flush(x,s);broken=false;
  if(!found&&last&&last[1]*s<0){const r=bisect(last[0],x,last[1]);if(r!==null)points.push(r);}
  last=[x,s];prior=x;
 }
 flush();
 // A computed zero becomes a fraction only with a proof. A multiple zero of an expanded polynomial is blurred, and there
 // every proved fraction counts up to which g cannot be told from 0.
 const exact=plainOps(g.raw),snap=x=>{
  const q=rational(x,1000,exact?1e-9:1e-12);if(q&&proved(g.raw,q))return [q[0]/q[1]];
  if(!exact||sign(x)!==0)return [x];
  let l=x,r=x;for(let w=1e-9*Math.max(1,Math.abs(x)),i=0;i<14;i++,w*=4){if(sign(x-w)===0)l=x-w;else if(sign(x+w)!==0)break;if(sign(x+w)===0)r=x+w;}
  if(r-l<1e-7*Math.max(1,Math.abs(x)))return [x];
  const hits=[],known=extra.filter(y=>Math.abs(y-x)<=4*(r-l)&&sign((x+y)/2)===0).slice(0,8).map(y=>rational(y,1000)).filter(Boolean);
  for(const [p,d] of [...beside(x),...beside((l+r)/2),...known]){const y=p/d;if(y>=a&&y<=b&&(known.some(k=>k[0]/k[1]===y)||y>=l&&y<=r)&&!hits.includes(y)&&sign(y)===0&&proved(g.raw,[p,d]))hits.push(y);}
  return hits.length?hits:[x];
 };
 // a value that only tends to 0 up to a break is a limit there, not a zero
 const limitOnly=x=>steep.some(q=>q.x!==x&&Math.abs(q.x-x)<=1e-12*Math.max(1,Math.abs(x)));
 return {points:uniq(points.flatMap(snap).filter(x=>!limitOnly(x)),1e-11*(b-a)),spans,unsure};
}
// ---------- limits ----------
// Drops digits below the error, so that 0,49999999999 with error 1e-10 is stored as 0,5.
const rounded=(v,err)=>{const d=Math.floor(Math.log10(Math.abs(v)/Math.max(err,1e-15*Math.abs(v))));return +v.toPrecision(Math.max(6,Math.min(14,d)));};
// Limit of g(h) for h -> 0+: {v} finite, {inf:±1}, {none:true} undefined beside the point, {unknown:true} not established.
// noise(h) is the rounding error of g(h); without it only clean functions converge.
function limit0(g,infinite=false,noise=()=>0){
 const at=h=>g(h),tail=[];
 let count=0;
 for(let k=6;k<40;k+=3)if(!Number.isNaN(at(.3*2**-k)))count++;
 if(!count&&!(infinite&&!Number.isNaN(at(.05))))return {none:true};
 let best=null,err=Infinity;
 for(const p of [1,2,3]){ // powers of h, of √h and of ∛h
  let row=[];
  for(let k=0;k<42/p+2;k++){
   const s=.55*2**-k,v=at(.3*s**p);if(!Number.isFinite(v))break;
   const next=[v],loss=noise(.3*s**p)/8;
   for(let j=1;j<=Math.min(k,12);j++){
    if(row[j-1]===undefined)break;
    next[j]=next[j-1]+(next[j-1]-row[j-1])/(2**j-1);
    const e=Math.max(Math.abs(next[j]-next[j-1]),Math.abs(next[j]-row[j-1]))+loss;
    if(j>1&&k>3&&e<err){err=e;best=next[j];}
   }
   row=next;
  }
 }
 if(best!==null&&err<=1e-9*Math.max(1,Math.abs(best))){
  // the function itself must also approach that value, so an oscillation cannot pass by chance
  const probe=l=>l.map(h=>Math.abs(at(h)-best)).filter(Number.isFinite),slack=.05*Math.max(1,Math.abs(best));
  let test=probe([1e-3,3.1e-4,1e-4,2.7e-5]);if(infinite&&test.length<4)test=probe([.05,.02,.01,.005,.0025]);
  if(test.length>2&&test.every((v,i)=>v<=slack||i&&v<=.8*test[i-1]||!i))return {v:Math.abs(best)<=4*err+1e-13?0:rounded(best,err),err};
 }
 const last=infinite?[4,5,6,7,8,9,10,11,12]:[5,6,7,8,9,10,11];
 for(const e of last)tail.push(at(10**-e));
 while(tail.length&&Number.isNaN(tail.at(-1)))tail.pop();
 const m=tail.map(Math.abs),s=Math.sign(tail.at(-1));
 if(m.length>=4&&tail.every(v=>Math.sign(v)===s)&&m.every((v,i)=>!i||v===Infinity||v>m[i-1]&&(i<2||v-m[i-1]>=.8*(m[i-1]-m[i-2]))))return {inf:s};
 return {unknown:true};
}
const limit=(raw,values,c,side)=>{const g=bind(raw,values),x=h=>Number.isFinite(c)?c+side*h*Math.max(1,Math.abs(c)):Math.sign(c)/h;return limit0(h=>g.wide(x(h)),!Number.isFinite(c),h=>g.noise(x(h)));};
// ---------- breaks ----------
// {x, kind, y, left, right, defined}; kind: pole, hole, jump, edge, point, wild (limit not established), smooth (only a possible corner)
function breaks(g,a,b){
 const map=new Map(),seen=new Set();
 for(const {e,open} of I().singular(g.raw).reverse()){ // inner expressions first: their breaks refine the search in the outer ones
  if(!I().symbols(e).has('x'))continue;
  const key=I().plain(e)+open;if(seen.has(key))continue;seen.add(key);
  const u=bind(e);let stationary=[];
  try{stationary=roots(bind(I().derivative(e).raw),a,b).points;}catch{/* touching zeros then depend on the grid */}
  const z=roots(u,a,b,stationary,[...map.values()].map(q=>({x:q.x,defined:true})));
  for(const x of [...z.points,...z.spans.flat()].slice(0,400)){
   const key=x.toPrecision(12),o=map.get(key)||{x,open:false,exact:false};
   o.open||=open;o.exact||=u.f(x)===0;map.set(key,o);
  }
 }
 return [...map.values()].sort((p,q)=>p.x-q.x).map(({x,open,exact})=>{
  const w=Math.max(1,Math.abs(x)),[left,right]=[-1,1].map(s=>limit0(h=>g.wide(x+s*h*w),false,h=>g.noise(x+s*h*w))),v=g.f(x);
  const defined=exact?!Number.isNaN(v):!open,o={x,left,right,defined};
  if(left.none&&right.none)return defined?{...o,kind:'point',y:v}:null;
  if(left.inf||right.inf)return {...o,kind:'pole',defined:exact&&defined};
  if(left.unknown||right.unknown)return {...o,kind:'wild'};
  if(left.none||right.none)return {...o,kind:'edge',y:(left.none?right:left).v};
  if(!near(left.v,right.v,1e-7))return {...o,kind:'jump',y:defined?v:NaN};
  const y=(left.v+right.v)/2;
  if(!defined)return {...o,kind:'hole',y};
  return exact&&!near(v,y,1e-6)?{...o,kind:'jump',y:v}:{...o,kind:'smooth',y};
 }).filter(Boolean);
}
const banned=list=>list.filter(q=>!q.defined).map(q=>q.x);
// ---------- full study on [a,b] ----------
function study(raw,values,a,b){
 const g=bind(raw,values),stops=breaks(g,a,b),xs=stops.map(q=>q.x),out={g,a,b,breaks:stops,warnings:[]};
 let d1=null,d2=null;
 try{d1=bind(I().derivative(g.raw).raw);d2=bind(I().derivative(g.raw,'x',2).raw);}catch(e){if(!(e instanceof I().MathError))throw e;out.warnings.push('Derivacija je preduga, pa ekstremi i točke infleksije nisu izračunati.');}
 // derivatives count only where the function itself is defined
 const only=d=>d&&{...d,f:x=>Number.isNaN(g.f(x))?NaN:d.f(x)};
 d1=only(d1);d2=only(d2);out.d1=d1;out.d2=d2;
 const bends=d2?roots(d2,a,b,xs,stops):{points:[],spans:[]},turns=d1?roots(d1,a,b,[...xs,...bends.points],stops):{points:[],spans:[]};
 const z=roots(g,a,b,[...xs,...turns.points],stops);
 const ends=stops.filter(q=>q.defined&&(q.kind==='edge'||q.kind==='smooth')&&q.y===0&&!z.points.some(x=>near(x,q.x)));
 out.zeros=[...z.points,...ends.map(q=>q.x)].filter(x=>!z.spans.some(q=>x>=q[0]-1e-9&&x<=q[1]+1e-9)).sort((p,q)=>p-q);out.zeroSpans=z.spans;
 // rough: points that look like a fraction, or are blurred by rounding, without a proof
 const rough=(d,l)=>d?l.filter(x=>{const q=rational(x,200);return q?!proved(d.raw,q):signOf(d,x)===0&&signOf(d,x*(1+1e-7))===0;}):[];
 out.rough=new Set([...rough(g,out.zeros),...rough(d1,turns.points),...rough(d2,bends.points)]);
 if(stops.some(q=>q.kind==='wild'))out.warnings.push('Oko x = '+number(stops.find(q=>q.kind==='wild').x)+' ponašanje funkcije ne mogu pouzdano odrediti, pa popisi ondje mogu biti nepotpuni.');
 // a turning point almost on the axis, but outside the rounding error, may be a multiple zero of an expanded polynomial
 const touch=x=>{const v=Math.abs(g.f(x));return v>0&&v<=1e5*g.noise(x)&&!out.zeros.some(q=>near(x,q,1e-3));};
 const doubt=[...z.unsure,...turns.points.filter(touch)].find(x=>!stops.some(q=>near(x,q.x,1e-4)));
 if(doubt!==undefined)out.warnings.push('Oko x = '+number(doubt)+' ne mogu razlikovati nultočku od pogreške zaokruživanja, pa popis nultočki ondje može biti nepotpun.');
 const walls=stops.filter(q=>q.kind!=='smooth').map(q=>q.x);
 // sign of d just left and right of x: the closest points where rounding does not hide it, well before the next special point
 const sides=(d,x,list)=>{
  const top=Math.min(.004*(b-a),...list.filter(q=>!near(q,x,1e-12)).map(q=>Math.abs(q-x)/3));let s=[0,0];
  for(let gap=top/4096;gap<=top&&!(s[0]&&s[1]);gap*=4)s=[x-gap,x+gap].map(q=>signOf(d,q)||0);
  return s;
 };
 let hidden=false;
 const corner=stops.filter(q=>q.kind==='smooth').map(q=>q.x),signs=(d,points)=>{
  if(!d)return [];
  const cut=uniq([a,b,...points,...walls,...corner],1e-12*(b-a)),list=[];
  for(let i=1;i<cut.length;i++){
   const l=cut[i-1],r=cut[i],v=[.31,.5,.73].map(t=>l+(r-l)*t).map(q=>signOf(d,q));
   if(v.some(q=>q===null)){hidden||=[.31,.5,.73].filter((t,j)=>v[j]===null&&!Number.isNaN(g.f(l+(r-l)*t))).length>1;continue;}
   const s=v[0]===v[1]&&v[1]===v[2]?v[0]:0,p=list.at(-1);
   if(p&&p.s===s&&p.r===l&&!walls.some(w=>near(w,l,1e-12)))p.r=r;else list.push({l,r,s});
  }
  return list;
 };
 out.monotone=signs(d1,turns.points);out.bend=signs(d2,bends.points);
 if(hidden)out.warnings.push('Derivacija je na dijelu prikaza prevelika ili premala za račun, pa popisi ondje nisu potpuni. Suzi prikaz po osi x.');
 // a function that turns between two grid points would silently lose some of its extrema: check the signs at other points
 for(let i=0,q=.5;d1&&i<400;i++){
  q=(q+.6180339887498949)%1;const x=a+(b-a)*q,m=out.monotone.find(o=>x>o.l&&x<o.r),v=d1.f(x);
  if(m&&!Number.isNaN(v)&&Math.abs(v)>8*d1.noise(x)&&Math.sign(v)!==m.s){out.partial=true;out.warnings.push('Funkcija se u ovom prikazu prebrzo mijenja, pa popisi nisu potpuni. Suzi prikaz po osi x.');break;}
 }
 out.extrema=[];out.inflections=[];
 const inside=x=>x>a&&x<b&&!walls.some(w=>near(w,x,1e-12)),value=x=>{const q=stops.find(s=>s.x===x);return q?q.y:g.f(x);};
 if(d1){
  const all=uniq([...turns.points,...xs],0);
  for(const x of uniq([...turns.points,...corner],1e-10*(b-a)))if(inside(x)){
   const [l,r]=sides(d1,x,all);if(l*r<0)out.extrema.push({x,y:value(x),kind:l>0?'max':'min',corner:!turns.points.some(q=>near(q,x))});
  }
 }
 if(d2){
  const all=uniq([...bends.points,...xs],0);
  for(const x of uniq([...bends.points,...corner],1e-10*(b-a)))if(inside(x)){
   const [l,r]=sides(d2,x,all);if(l*r>=0)continue;
   if(corner.includes(x)){const p=limit0(h=>d1.f(x-h)),q=limit0(h=>d1.f(x+h));if(!(p.inf&&p.inf===q.inf||p.v!==undefined&&q.v!==undefined&&near(p.v,q.v,1e-6)))continue;}
   out.inflections.push({x,y:value(x)});
  }
 }
 return out;
}
// A rational function of x as two polynomials [P, Q] with integer coefficients, lowest power first; null when the expression
// is something else or too long. Common factors may stay: they do not change the quotient of the division.
const MAXDEG=200,MAXBITS=20000,big=a=>a.length>MAXDEG+1||a.some(v=>v.toString(16).length*4>MAXBITS);
const trim=a=>{while(a.length&&!a.at(-1))a.pop();return a;};
const pmul=(a,b)=>{if(!a.length||!b.length)return [];const o=Array(a.length+b.length-1).fill(0n);a.forEach((u,i)=>b.forEach((v,j)=>{o[i+j]+=u*v;}));return o;};
const padd=(a,b)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0n)+(b[i]||0n)));
function fraction(r){
 const fits=(P,Q)=>!Q.length||big(P)||big(Q)?null:[P,Q];
 if(r.t==='num'){const m=/^(\d*)[.,]?(\d*)$/.exec(r.s);return m&&m[1]+m[2]?fits(trim([BigInt(m[1]+m[2])]),[10n**BigInt(m[2].length)]):null;}
 if(r.t==='sym')return r.n==='x'?[[0n,1n],[1n]]:null;
 if(r.t==='par')return fraction(r.a);
 // f'(x) is defined only where f is: ln x has no left side although 1/x has one
 if(r.t==='mask')return fraction(r.m)&&fraction(r.a);
 if(r.t==='call')return fraction(r.b);
 if(r.t==='neg'){const u=fraction(r.a);return u&&[u[0].map(v=>-v),u[1]];}
 if(!['add','sub','mul','div','pow'].includes(r.t))return null;
 const u=fraction(r.a),v=fraction(r.b);if(!u||!v)return null;
 const [a,b]=u,[c,d]=v;
 if(r.t==='add'||r.t==='sub')return fits(padd(pmul(a,d),pmul(r.t==='sub'?c.map(q=>-q):c,b)),pmul(b,d));
 if(r.t==='mul')return fits(pmul(a,c),pmul(b,d));
 if(r.t==='div')return c.length?fits(pmul(a,d),pmul(b,c)):null;
 // a whole constant power
 if(c.length>1||d.length!==1||(c[0]||0n)%d[0])return null;
 let n=Number((c[0]||0n)/d[0]),[P,Q]=u;
 if(Math.abs(n)>MAXDEG||n<=0&&!a.length)return null;
 if(n<0){[P,Q]=[Q,P];n=-n;}
 let out=[[1n],[1n]];
 for(let i=0;i<n&&out;i++)out=fits(pmul(out[0],P),pmul(out[1],Q));
 return out;
}
// An exact ratio of two integers as {v: number, text}: a whole number, a short decimal or a fraction.
function ratio(n,d){
 if(d<0n){n=-n;d=-d;}
 let x=n<0n?-n:n,y=d;while(y)[x,y]=[y,x%y];n/=x;d/=x;
 const m=n<0n?-n:n,cut=Math.max(0,Math.max(m.toString(2).length,d.toString(2).length)-1000),v=Number(n>>BigInt(cut))/Number(d>>BigInt(cut));
 let text=null;
 if(d===1n){if(m<10n**15n)text=String(m);}
 else{
  let k=0,t=1n;while(k<=12&&t%d){t*=10n;k++;}
  if(d>200n&&!(t%d)&&String(m*(t/d)).length<=15){const z=String(m*(t/d)).padStart(k+1,'0');text=z.slice(0,-k)+','+z.slice(-k);}
  else if(m<10n**12n&&d<10n**12n)text=m+'/'+d;
 }
 const a=Math.abs(v),[digits,power]=a.toExponential(5).split('e'),tiny=a>0&&a<1e-12; // number() writes these as 0
 return {v,neg:n<0n,approx:text===null,text:text!==null?text:tiny?number(+digits)+' · 10'+[...power].map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join(''):number(a)};
}
// The line y = kx + l of a rational function, found by dividing the polynomials: {} when there is none, null when not rational.
function quotient(raw){
 const f=fraction(raw);if(!f)return null;
 const [P,Q]=f,n=P.length-1,m=Q.length-1,d=n-m,q=Q[m];
 if(d>1)return {};
 const k=d===1?ratio(P[n],q):ratio(0n,1n),l=d===1?ratio((P[n-1]||0n)*q-P[n]*(Q[m-1]||0n),q*q):ratio(d?0n:P[n],q);
 return {k,l};
}
// Lines the graph approaches: {x} vertical, {k,l,side} for x -> side·∞. A rational function is divided exactly (kt and lt are
// then its exact numbers as text). Otherwise the line comes from limits and is shown only if they settle.
function asymptotes(s){
 const out=s.breaks.filter(q=>q.kind==='pole').map(q=>({x:q.x})),w=s.g.wide,exact=quotient(s.g.raw);
 if(exact){
  if(exact.k&&Number.isFinite(exact.k.v)&&Number.isFinite(exact.l.v))for(const side of [1,-1])out.push(Object.defineProperties({k:exact.k.v,l:exact.l.v,side},{kt:{value:exact.k},lt:{value:exact.l}}));
  return out;
 }
 const clean=({v,err})=>{const q=rational(v,200,Math.min(1e-8,20*err+1e-11));return q?q[0]/q[1]:+v.toPrecision(11);};
 for(const side of [1,-1]){
  const at=(f,by=()=>1)=>limit0(h=>f(side/h),true,h=>s.g.noise(side/h)*by(h)),L=at(w);
  if(L.v!==undefined)out.push({k:0,l:clean(L),side});
  else if(L.inf){
   const k=at(x=>w(x)/x,h=>h);if(k.v===undefined||k.v===0)continue;
   // 2f(x) - f(2x), where kx cancels, is the more precise, but it can settle beside the true value (a far pole), so
   // the rest must still shrink far out. Otherwise f(x) - kx, with the slope as computed or the fraction next to it.
   const g=x=>2*w(x)-w(2*x),noise=x=>2*s.g.noise(x)+s.g.noise(2*x),B=limit0(h=>g(side/h),true,h=>noise(side/h)),off=x=>Math.abs(g(side*x)-B.v);
   if(B.v!==undefined&&off(1e7)<=off(1e6)/5+noise(side*1e7)){out.push({k:clean(k),l:clean(B),side});continue;}
   for(const m of [+k.v.toPrecision(11),clean(k)]){const l=at(x=>w(x)-m*x);if(l.v!==undefined){out.push({k:m,l:clean(l),side});break;}}
  }
 }
 return out;
}
function parity(raw,values){
 const f=bind(raw,values).f,x=[.137,.731,1.193,2.417,3.881,7.093],p=x.map(f),n=x.map(q=>f(-q)),ok=p.map((v,i)=>[v,n[i]]).filter(([v,m])=>!(Number.isNaN(v)&&Number.isNaN(m)));
 if(ok.length<2||ok.some(q=>q.some(Number.isNaN)))return '';
 return ok.every(([v,m])=>near(v,m,1e-12))?'parna':ok.every(([v,m])=>near(v,-m,1e-12))?'neparna':'';
}
// ---------- integral ----------
const XK=[.9914553711208126,.9491079123427585,.8648644233597691,.7415311855993944,.5860872354676911,.4058451513773972,.2077849550078985,0];
const WK=[.0229353220105292,.0630920926299786,.1047900103222502,.1406532597155259,.1690047266392679,.1903505780647854,.2044329400752989,.2094821410847278];
const WG=[0,.1294849661688697,0,.2797053914892767,0,.3818300505051189,0,.4179591836734694];
function kronrod(f,a,b){
 const c=(a+b)/2,h=(b-a)/2;let k=0,g=0,size=0;
 XK.forEach((x,i)=>{for(const s of x?[-1,1]:[1]){const v=f(c+s*h*x);k+=WK[i]*v;g+=WG[i]*v;size+=WK[i]*Math.abs(v);}});
 return {a,b,v:k*h,e:Math.abs(k-g)*h,size:size*h};
}
function adaptive(f,a,b){
 const part=[kronrod(f,a,b)],total=k=>part.reduce((s,p)=>s+p[k],0);
 for(let i=0;i<400;i++){
  if(total('e')<=1e-13*total('size')+1e-300)break;
  let w=0;part.forEach((p,j)=>{if(p.e>part[w].e)w=j;});
  const p=part[w],m=(p.a+p.b)/2;if(m<=p.a||m>=p.b)break;
  part.splice(w,1,kronrod(f,p.a,m),kronrod(f,m,p.b));
 }
 return {v:total('v'),e:total('e')+4*EPS*total('size')};
}
// ∫ from a to b and the area between the curve and the x axis: {v, err, area, areaErr} or {error}.
function integral(raw,values,a,b){
 if(a===b)return {v:0,err:0,area:0,areaErr:0};
 const l=Math.min(a,b),r=Math.max(a,b),g=bind(raw,values),stops=breaks(g,l,r),fmt=x=>number(x);
 const bad=stops.find(q=>q.kind==='pole');
 if(bad)return {error:'Funkcija nije omeđena oko x = '+fmt(bad.x)+'. To je nepravi integral i ovdje se ne računa.'};
 if(stops.some(q=>q.kind==='wild'))return {error:'Funkcija se oko x = '+fmt(stops.find(q=>q.kind==='wild').x)+' ponaša nepravilno, pa integral ne mogu pouzdano izračunati.'};
 const cut=uniq([l,r,...stops.map(q=>q.x)],0);
 for(let i=1;i<cut.length;i++)for(let k=1;k<200;k++)if(Number.isNaN(g.f(cut[i-1]+(cut[i]-cut[i-1])*k/200)))return {error:'Funkcija nije definirana na cijelom intervalu od '+fmt(l)+' do '+fmt(r)+'.'};
 const sum=(list,f)=>{let v=0,e=0;for(let i=1;i<list.length;i++){const q=adaptive(f,list[i-1],list[i]);v+=q.v;e+=q.e;}return [v,e];};
 const [v,err]=sum(cut,g.f),z=roots(g,l,r,stops.map(q=>q.x),stops),s=a>b?-1:1;
 const [area,areaErr]=sum(uniq([...cut,...z.points],0),x=>Math.abs(g.f(x)));
 return {v:s*v,err,area,areaErr};
}
// ---------- drawing ----------
// Polylines [[x,y],...] of the curve on [a,b]; never joined across a break. view = {w,h,y0,y1}: size in points and visible y range.
function trace(g,stops,a,b,{w,h,y0,y1}){
 const sy=h/(y1-y0),sx=w/(b-a),runs=[],cut=stops.filter(q=>q.kind!=='smooth'&&q.x>a&&q.x<b||q.kind!=='smooth'&&(q.x===a||q.x===b));
 const lim=v=>Math.max(y0-3*(y1-y0),Math.min(y1+3*(y1-y0),v)),seg=[[a,null],...cut.map(q=>[q.x,q]),[b,null]];
 for(let i=1;i<seg.length;i++){
  const [l,L]=seg[i-1],[r,R]=seg[i];if(!(r>l))continue;
  const n=Math.max(4,Math.ceil((r-l)*sx/2)),tiny=(r-l)*1e-9,pts=[];
  const edge=(q,side,x)=>{if(!q)return g.f(x);const m=q[side];return m.v!==undefined?m.v:m.inf?m.inf*Infinity:g.f(side==='right'?x+tiny:x-tiny);};
  pts.push([l,edge(L,'right',l)]);
  for(let k=1;k<n;k++){const x=l+(r-l)*k/n;pts.push([x,g.f(x)]);}
  pts.push([r,edge(R,'left',r)]);
  let run=[];const end=()=>{if(run.length>1)runs.push(run);run=[];};
  // refine where the curve bends more than a third of a point; a step that survives refinement is a jump
  const go=(p,q,d)=>{
   const m=(p[0]+q[0])/2,v=g.f(m),bad=Number.isNaN(q[1])!==Number.isNaN(p[1]);
   if(!bad&&Number.isNaN(p[1])&&Number.isNaN(v))return;
   const off=Math.abs(lim(v)-(lim(p[1])+lim(q[1]))/2)*sy;
   if(d<9&&(bad||off>.35||d<1&&Number.isNaN(v))){go(p,[m,v],d+1);go([m,v],q,d+1);return;}
   if(Number.isNaN(q[1])||Number.isNaN(p[1])){end();if(!Number.isNaN(q[1]))run=[[q[0],lim(q[1])]];return;}
   if(d>=9&&Math.abs(lim(q[1])-lim(p[1]))*sy>h*.25){end();run=[[q[0],lim(q[1])]];return;}
   if(!run.length)run.push([p[0],lim(p[1])]);
   run.push([q[0],lim(q[1])]);
  };
  for(let k=1;k<pts.length;k++)go(pts[k-1],pts[k],0);
  end();
 }
 return runs;
}
// Polylines of a plane curve (x(t), y(t)); jumps larger than half of the view are not joined.
function curve(X,Y,t0,t1,{x0,x1,y0,y1}){
 const runs=[];let run=[];const wx=(x1-x0)*.5,wy=(y1-y0)*.5,n=2400,end=()=>{if(run.length>1)runs.push(run);run=[];};
 for(let i=0;i<=n;i++){
  const t=t0+(t1-t0)*i/n,x=X(t),y=Y(t),p=run.at(-1);
  if(Number.isNaN(x)||Number.isNaN(y)||Math.abs(x)>1e9||Math.abs(y)>1e9){end();continue;}
  if(p&&(Math.abs(p[0]-x)>wx||Math.abs(p[1]-y)>wy))end();
  run.push([x,y]);
 }
 end();return runs;
}
// Segments of the curve F(x,y) = 0 (marching squares).
function contour(F,{x0,x1,y0,y1},nx=150,ny=90){
 const v=[],out=[],px=i=>x0+(x1-x0)*i/nx,py=j=>y0+(y1-y0)*j/ny;
 for(let j=0;j<=ny;j++){v.push([]);for(let i=0;i<=nx;i++)v[j].push(F(px(i),py(j)));}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([p,q])=>[px(p),py(q),v[q][p]]);if(c.some(q=>Number.isNaN(q[2])))continue;
  const hit=[];
  for(let k=0;k<4;k++){
   let p=c[k],q=c[(k+1)%4];if(p[2]<0===q[2]<0)continue;
   const top=Math.abs(p[2])+Math.abs(q[2]);let m=p;
   for(let s=0;s<14;s++){const t=s<2?p[2]/(p[2]-q[2]):.5;m=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];m[2]=F(m[0],m[1]);if(m[2]===0||Number.isNaN(m[2]))break;if(m[2]<0===p[2]<0)p=m;else q=m;}
   if(Math.abs(m[2])<=.05*top)hit.push([m[0],m[1]]); // a sign change through infinity is not part of the curve
  }
  if(hit.length===2)out.push(hit);else if(hit.length===4)out.push([hit[0],hit[1]],[hit[2],hit[3]]);
 }
 return out;
}
// ---------- numbers as text ----------
function number(v,digits=6){
 if(!Number.isFinite(v))return v>0?'∞':v<0?'−∞':'nije definirano';
 const a=Math.abs(v);if(a<1e-12)return '0';
 if(a>=1e9||a<1e-4){const [m,e]=v.toExponential(digits-1).split('e');return (String(+m)+' · 10'+String(+e).replace('-','⁻').replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])).replace('.',',').replace('-','−');}
 return String(+v.toPrecision(Math.max(digits,Math.ceil(Math.log10(a))))).replace('.',',').replace('-','−');
}
// Recognised exact form of a computed number: fraction, multiple of π or square root; '' when there is none.
function closed(v){
 if(!Number.isFinite(v)||Math.abs(v)<1e-12||Math.abs(v)>1e6)return '';
 const s=v<0?'−':'',a=Math.abs(v),q=rational(a,200),part=(p,d,u)=>s+(p===1?u:p+u)+(d>1?'/'+d:'');
 if(q)return q[1]===1?'':s+q[0]+'/'+q[1];
 const p=rational(a/Math.PI,12);if(p)return part(p[0],p[1],'π');
 const r=rational(a*a,60,1e-12);if(!r)return '';
 let n=r[0]*r[1],k=1;for(let f=2;f*f<=n;f++)while(n%(f*f)===0){n/=f*f;k*=f;}
 const w=rational(k/r[1],1000);return n>400?'':part(w[0],w[1],'√'+n);
}
return {bind,roots,limit,breaks,study,asymptotes,parity,integral,trace,curve,contour,number,closed,rational};
},Analiza14=Analiza14Core();
if(typeof module!=='undefined')module.exports=Analiza14;
