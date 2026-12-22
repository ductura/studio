'use strict';
// Mathematics studio, model and picture: state of the calculator (`racun` inside the saved math state), what each tool
// computes and how the 600 × 360 canvas is painted. The controls are in matematika14.js. No DOM except the canvas context.
const Racun14=(()=>{
const I=Izraz14,A=Analiza14,M=Matrice14;
const NAMES=['f','g','h','u','v','w'],COLORS=['#84d9be','#eac78d','#94bcf2','#f29b89','#c7a8f2','#f2f1e9'];
const FG='#f2f1e9',DIM='#acb4bc',GOLD='#eac78d',RED='#f29b89',DARK='#12161b',RULE='#303740',FINE='#20262d',INKS=[FG,GOLD,'#84d9be',RED];
const W=600,H=360,HOME=[-10,10,-6,6];
const TOOLS=['Točka i tangenta','Ispitivanje funkcije','Određeni integral','Taylorov polinom','Limes','Sjecišta grafova','Tablica vrijednosti'];
const OPS=['A + B','A − B','A · B','k · A','Transponirana Aᵀ','Potencija Aⁿ','Determinanta det A','Inverzna matrica A⁻¹','Rang matrice A','Eliminacija na A','Sustav A · x = b'];
const row=(s,k=0)=>({s,k,on:true,y:'',t0:'0',t1:'2π'});
const matrix=()=>({op:10,A:[['1','2','-1'],['2','-1','1'],['1','1','1']],B:[['1','0','2'],['0','1','1'],['3','1','0']],b:['3','1','4'],k:'2',n:2,step:0});
const initial=()=>({tab:0,view:[...HOME],pi:false,names:true,fns:[row('a x^2 + b x + c'),row("f'(x)")],par:[{n:'a',v:.5,lo:-5,hi:5},{n:'b',v:-1,lo:-5,hi:5},{n:'c',v:-2,lo:-5,hi:5}],
 sel:0,x:2,tool:0,a:'0',b:'2',with:-1,x0:'0',n:3,lim:'0',from:'-3',to:'3',by:'1',ink:[],mat:matrix()});
// ---------- validation of saved data ----------
const num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,txt=(x,n)=>typeof x==='string'&&x.length<=n;
const list=(a,lo,hi,f)=>Array.isArray(a)&&a.length>=lo&&a.length<=hi&&a.every(f),grid=(a)=>list(a,1,5,r=>list(r,1,5,c=>txt(c,30))&&r.length===a[0].length);
const validView=v=>list(v,4,4,x=>num(x,-1e8,1e8))&&v[1]-v[0]>=1e-6&&v[3]-v[2]>=1e-6;
// The student's working (tab 2): only what was typed, never a verdict
const working=()=>({kind:1,task:'',given:'',lines:['']});
const validSteps=w=>!!w&&typeof w==='object'&&int(w.kind,0,7)&&txt(w.task,400)&&txt(w.given,120)&&list(w.lines,1,40,q=>txt(q,400));
function valid(r){
 return !!r&&typeof r==='object'&&int(r.tab,0,r.steps===undefined?1:2)&&(r.steps===undefined||validSteps(r.steps))&&validView(r.view)&&typeof r.pi==='boolean'&&typeof r.names==='boolean'&&
  list(r.fns,1,6,q=>!!q&&txt(q.s,400)&&txt(q.y,400)&&txt(q.t0,60)&&txt(q.t1,60)&&int(q.k,0,2)&&typeof q.on==='boolean')&&int(r.sel,0,r.fns.length-1)&&
  list(r.par,0,12,p=>!!p&&txt(p.n,1)&&p.n.length===1&&num(p.v,-1e6,1e6)&&num(p.lo,-1e6,1e6)&&num(p.hi,-1e6,1e6)&&p.lo<p.hi)&&
  num(r.x,-1e8,1e8)&&int(r.tool,0,TOOLS.length-1)&&int(r.with,-1,5)&&int(r.n,0,12)&&['a','b','x0','lim','from','to','by'].every(k=>txt(r[k],60))&&
  list(r.ink,0,300,g=>!!g&&int(g.color,0,3)&&list(g.pts,1,4000,p=>list(p,2,2,x=>num(x,-1e9,1e9))))&&
  !!r.mat&&int(r.mat.op,0,OPS.length-1)&&grid(r.mat.A)&&grid(r.mat.B)&&list(r.mat.b,1,5,c=>txt(c,30))&&txt(r.mat.k,30)&&int(r.mat.n,0,9)&&int(r.mat.step,0,200);
}
// The first version of the studio (a, b, c, fn, x, ink) as a calculator state with the same picture.
const OLD=['a x^2 + b x + c','a x + b','a sin(b x) + c','','a e^(b x) + c','a ln(x + b) + c','a cos(b x) + c'];
function convert(s){
 const r=initial();
 r.fns=[row(OLD[s.fn]||'')];r.par=['a','b','c'].filter(n=>OLD[s.fn].includes(n+(n==='c'?'':' '))||n==='b'&&/b/.test(OLD[s.fn])).map(n=>({n,v:s[n],lo:-10,hi:10}));r.x=s.x;
 const world=([x,y])=>[(x-300)/30,(180-y)/30];
 r.ink=s.ink.map(({mode,color,pts})=>{
  const [x,y]=pts[0],[u,v]=pts.at(-1);let p=pts;
  if(pts.length>1&&mode===1)p=[[x,y],[u,v]];
  if(pts.length>1&&mode===2){const R=Math.hypot(u-x,v-y);p=Array.from({length:97},(_,i)=>[x+R*Math.cos(i*Math.PI/48),y+R*Math.sin(i*Math.PI/48)]);}
  if(pts.length>1&&mode===3)p=[[x,y],[u,y],[u,v],[x,y]];
  return {color,pts:p.map(world)};
 });
 return r;
}
// ---------- cache ----------
const cache=new Map();
function memo(key,f){
 if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}
 const v=f();cache.set(key,v);if(cache.size>90)cache.delete(cache.keys().next().value);return v;
}
const safe=f=>{try{return f();}catch(e){if(e instanceof I.MathError||e instanceof M.MatrixError||e instanceof RangeError)return {error:e instanceof RangeError?'Izraz je presložen za ovaj račun.':e.message,at:e.at};throw e;}};
// ---------- functions ----------
// Rows read in order, so g may use f(x) and f'(x); `key` therefore holds the text of every row a result can depend on. {name, kind: fn|imp|par|pol|bad|empty, raw..., free}
function rows(r){
 return memo('rows'+JSON.stringify(r.fns),()=>{
  const funcs={};
  return r.fns.map((q,i)=>{
   const name=NAMES[i],key=JSON.stringify(r.fns.slice(0,i+1).map(p=>[p.s,p.k,p.y,p.t0,p.t1])),o={i,name,key,on:q.on,color:COLORS[i],kind:'empty',free:[]};
   if(!q.s.trim())return o;
   let shift=0;
   try{
    const letters=(...a)=>[...new Set(a.flatMap(t=>[...I.symbols(t)]))],free=(...bound)=>l=>l.filter(n=>!bound.includes(n));
    if(q.k){
     const polar=t=>['φ','θ'].reduce((a,n)=>I.substitute(a,n,{t:'sym',n:'t'}),t),X=polar(I.parse(q.s,{funcs}));
     const Y=q.k===1?polar(I.parse(q.y,{funcs})):null;o.kind=q.k===1?'par':'pol';o.X=X;o.Y=Y;
     o.t=[q.t0,q.t1].map(t=>I.parse(t));o.free=free('t')(letters(X,...(Y?[Y]:[]),...o.t));
     if(o.free.includes('x')||o.free.includes('y'))throw new I.MathError('Ovdje je varijabla t'+(q.k===2?' (ili φ)':'')+', a ne x.');
     return o;
    }
    const m=/^\s*(?:y|[fghuvw]\s*\(\s*x\s*\))\s*=/i.exec(q.s);if(m)shift=m[0].length;
    const body=q.s.slice(shift),signs=body.replace(/[<>]=/g,'  '),eq=signs.indexOf('=');
    if(eq>=0){
     if(signs.indexOf('=',eq+1)>=0)throw new I.MathError('Jednadžba može imati samo jedan znak =.',signs.indexOf('=',eq+1));
     const l=I.parse(body.slice(0,eq),{funcs});shift+=eq+1;const right=I.parse(body.slice(eq+1),{funcs});
     o.kind='imp';o.raw={t:'sub',a:l,b:right};o.sides=[l,right];o.free=free('x','y')(letters(o.raw));return o;
    }
    o.raw=I.parse(body,{funcs});
    if(I.symbols(o.raw).has('y'))throw new I.MathError('Slovo y može stajati samo u jednadžbi, na primjer x^2 + y^2 = 9.',body.indexOf('y'));
    o.kind='fn';o.free=free('x')(letters(o.raw));funcs[name]=o.raw;
   }catch(e){if(!(e instanceof I.MathError))throw e;return {...o,kind:'bad',free:[],error:e.message,at:Math.min(q.s.length,shift+(e.at||0))};}
   return o;
  });
 });
}
const values=r=>Object.fromEntries(r.par.map(p=>[p.n,p.v]));
// Sliders follow the letters used in the rows; while a row is unfinished its letters are kept.
function syncParameters(r){
 const all=rows(r),need=[...new Set(all.flatMap(q=>q.free))],broken=all.some(q=>q.kind==='bad');
 const keep=r.par.filter(p=>broken||need.includes(p.n)),next=[...keep,...need.filter(n=>!keep.some(p=>p.n===n)).map(n=>({n,v:1,lo:-5,hi:5}))].slice(0,12);
 const changed=next.length!==r.par.length||next.some((p,i)=>p!==r.par[i]);
 r.par=next;return changed;
}
const own=(q,v)=>JSON.stringify(q.free.map(n=>v[n])),label=q=>q.kind==='imp'?I.plain(q.sides[0])+' = '+I.plain(q.sides[1]):q.kind==='par'?'('+I.plain(q.X)+'; '+I.plain(q.Y)+')':q.kind==='pol'?'r = '+I.plain(q.X):q.name+'(x) = '+I.plain(q.raw);
const rowTex=q=>q.kind==='imp'?I.latex(q.sides[0])+' = '+I.latex(q.sides[1]):q.kind==='par'?'x = '+I.latex(q.X)+',\\quad y = '+I.latex(q.Y):q.kind==='pol'?'r = '+I.latex(q.X):q.name+'(x) = '+I.latex(q.raw);
// While a finger moves the picture, breaks found on a wider interval are reused instead of being searched again.
let moving=false;const known=new Map();
const setMoving=v=>{moving=v;};
function stops(q,v,a,b){
 const key=q.key+own(q,v),o=known.get(key);
 if(o&&(o.a===a&&o.b===b||moving&&o.a<=a&&o.b>=b))return o;
 const pad=moving?(b-a)*.6:0,g=A.bind(q.raw,v),n={a:a-pad,b:b+pad,g,list:A.breaks(g,a-pad,b+pad)};
 known.delete(key);known.set(key,n);if(known.size>24)known.delete(known.keys().next().value);return n;
}
const study=(q,v,a,b)=>memo('study'+q.key+own(q,v)+a+'/'+b,()=>{const s=A.study(q.raw,v,a,b);s.lines=A.asymptotes(s);s.parity=A.parity(q.raw,v);return s;});
// ---------- tools ----------
const lit=I.literal,at=(raw,v,x)=>{let q=raw;for(const [k,n] of Object.entries(v))q=I.substitute(q,k,lit(n));return I.substitute(q,'x',typeof x==='number'?lit(x):x);};
function constant(text,v,what){
 const raw=I.parse(text),bad=[...I.symbols(raw)].filter(n=>v[n]===undefined);
 if(bad.length)throw new I.MathError(what+': slovo '+bad[0]+' nema vrijednost.');
 const n=I.compile(raw)(v);if(Number.isNaN(n))throw new I.MathError(what+' nije broj.');
 return {raw:at(raw,v,0),v:n};
}
function active(r){const q=rows(r)[r.sel];if(!q||q.kind!=='fn')throw new I.MathError(q&&q.kind==='bad'?'Popravi unos funkcije '+q.name+' pa se račun nastavlja.':'Ovaj alat radi s funkcijom oblika y = f(x). Odaberi je ili upiši.');return q;}
// y = kx + l with the slope first. k and l are trees; exact values are kept only while they stay short and without functions.
const tidy=q=>I.toRaw(I.simplify(I.symbolic(q))),number=q=>I.compile(q)({});
function line(k,l){
 const a=tidy({t:'mul',a:k,b:{t:'sym',n:'x'}}),v=number(l);if(Math.abs(number(k))<1e-15)return tidy(l);if(Math.abs(v)<1e-12)return a;
 return v<0?{t:'sub',a,b:tidy({t:'neg',a:l})}:{t:'add',a,b:tidy(l)};
}
const through=(k,x,y)=>{ // slope tree or null, exact y or null, then numbers
 const l=k.raw&&y.raw?tidy({t:'sub',a:y.raw,b:{t:'mul',a:k.raw,b:lit(x)}}):null,e=l&&line(k.raw,l),plain=e?I.plain(e):'';
 return e&&plain.length<=22&&!/[a-z]{2}/.test(plain)?{raw:e,exact:true}:{raw:line(short(k.v),short(y.v-k.v*x)),exact:false};
};
const short=x=>lit(+x.toPrecision(6));
function point(r){return memo('point'+JSON.stringify([r.fns,r.par,r.sel,r.x]),()=>safe(()=>{
 const q=active(r),v=values(r),x=r.x,y=A.bind(q.raw,v).value(x),o={q,x,y,exact:I.exact(at(q.raw,v,x))};
 if(Number.isNaN(y))return {...o,note:'Funkcija u x = '+A.number(x)+' nije definirana.'};
 const d=I.derivative(q.raw).raw,k=A.bind(d,v).f(x),side=[-1,1].map(s=>A.limit(d,v,x,s));o.d=d;
 const same=(a,b)=>a!==undefined&&b!==undefined&&Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a));
 if(!Number.isNaN(k)&&side.every(s=>same(s.v,k))){
  o.k=k;const ek=I.exact(at(d,v,x)),t=through({raw:ek,v:k},x,{raw:o.exact,v:y});
  o.tangent=t.raw;o.rounded=!t.exact;
  if(Math.abs(k)<1e-12)o.normalX=true;else{const n=through({raw:ek&&{t:'neg',a:{t:'div',a:{t:'num',s:'1'},b:ek}},v:-1/k},x,{raw:o.exact,v:y});o.normal=n.raw;o.rounded||=!n.exact;}
 }else if(side[0].inf&&side[0].inf===side[1].inf)o.vertical=true;
 else o.note='Funkcija u x = '+A.number(x)+' nije derivabilna, pa tangente nema.';
 return o;
}));}
function integral(r){return memo('int'+JSON.stringify([r.fns,r.par,r.sel,r.a,r.b,r.with]),()=>safe(()=>{
 const q=active(r),v=values(r),a=constant(r.a,v,'Donja granica'),b=constant(r.b,v,'Gornja granica'),g=r.with!==r.sel&&r.with>=0?rows(r)[r.with]:null;
 if(g&&g.kind!=='fn')throw new I.MathError('Druga funkcija nije oblika y = g(x).');
 const raw=g?{t:'sub',a:q.raw,b:g.raw}:q.raw,o={q,g,a,b,raw,...A.integral(raw,v,a.v,b.v)};
 if(o.error)return o;
 const F=I.antiderivative(at(raw,v,{t:'sym',n:'x'}));o.F=I.antiderivative(raw);
 if(F){const e=I.exact({t:'sub',a:I.substitute(F,'x',b.raw),b:I.substitute(F,'x',a.raw)}),n=e&&I.compile(e)({});if(e&&Math.abs(n-o.v)<=1e-9*Math.max(1,Math.abs(o.v)))o.exact=e;}
 return o;
}));}
function taylor(r){return memo('tay'+JSON.stringify([r.fns,r.par,r.sel,r.x0,r.n]),()=>safe(()=>{const q=active(r),v=values(r),x0=constant(r.x0,v,'Točka x₀');return {q,x0,...I.taylor(q.raw,x0.raw,r.n,v)};}));}
function limits(r){return memo('lim'+JSON.stringify([r.fns,r.par,r.sel,r.lim]),()=>safe(()=>{
 const q=active(r),v=values(r),t=r.lim.trim().replace(/[−–]/g,'-').replace(/\s/g,'');
 if(/^[+]?(∞|inf|oo)$/i.test(t))return {q,at:Infinity,one:A.limit(q.raw,v,Infinity,1)};
 if(/^-(∞|inf|oo)$/i.test(t))return {q,at:-Infinity,one:A.limit(q.raw,v,-Infinity,1)};
 const c=constant(r.lim,v,'Točka'),[left,right]=[-1,1].map(s=>A.limit(q.raw,v,c.v,s)),o={q,at:c.v,left,right,y:A.bind(q.raw,v).value(c.v)};
 if(left.v!==undefined&&right.v!==undefined&&Math.abs(left.v-right.v)<=1e-7*Math.max(1,Math.abs(left.v)))o.both={v:Math.abs(left.err)<=Math.abs(right.err)?left.v:right.v};
 else if(left.inf&&left.inf===right.inf)o.both={inf:left.inf};
 return o;
}));}
function crossings(r){return memo('cross'+JSON.stringify([r.fns,r.par,r.sel,r.with,r.view[0],r.view[1]]),()=>safe(()=>{
 const q=active(r),v=values(r),all=rows(r),g=all[r.with]&&r.with!==r.sel?all[r.with]:all.find(o=>o.i!==r.sel&&o.kind==='fn');
 if(!g||g.kind!=='fn')throw new I.MathError('Za sjecišta trebaju dvije funkcije. Dodaj drugu funkciju.');
 const s=A.study({t:'sub',a:q.raw,b:g.raw},v,r.view[0],r.view[1]),f=A.bind(q.raw,v).f;
 return {q,g,points:s.zeros.map(x=>({x,y:f(x),rough:s.rough.has(x)})),spans:s.zeroSpans,warnings:s.warnings};
}));}
function table(r){return safe(()=>{
 const v=values(r),a=constant(r.from,v,'Početak').v,b=constant(r.to,v,'Kraj').v,h=constant(r.by,v,'Korak').v,list=rows(r).filter(q=>q.kind==='fn'&&q.on).slice(0,4);
 if(!list.length)throw new I.MathError('Nema vidljive funkcije za tablicu.');
 if(!(h>0)||!(b>=a))throw new I.MathError('Korak mora biti veći od 0, a kraj veći od početka.');
 const n=Math.floor((b-a)/h+1e-9);if(n>200)throw new I.MathError('Tablica bi imala više od 201 retka. Povećaj korak.');
 // -0,3 + 3·0,1 is 0, not 5,6·10⁻¹⁷
 return {list,rows:Array.from({length:n+1},(_,i)=>{const t=a+i*h,x=Math.abs(t)<1e-9*h?0:+t.toPrecision(12);return [x,...list.map(q=>{const {value}=A.bind(q.raw,v),y=value(x);return Math.abs(y)>1e9?value(t)&&y:y;})];})};
});}
const tour=r=>safe(()=>{const q=active(r);return {q,...study(q,values(r),r.view[0],r.view[1])};});
// ---------- matrices ----------
// {title, eq: list of matrices and signs, steps: [{text, tex, M}], bar, lines, tex}
function compute(m){return memo('mat'+JSON.stringify({...m,step:0}),()=>safe(()=>{
 const tag=(name,rowsOf)=>{try{return M.parse(rowsOf);}catch(e){if(e instanceof M.MatrixError)e.message='Matrica '+name+'. '+e.message;throw e;}};
 const a=tag('A',m.A),op=m.op,t=M.text,L=M.latex,two=op<3?tag('B',m.B):null;
 if(op<3){const C=op===2?M.product(a,two):M.sum(a,two,op?-1:1),s='+−·'[op];return {title:'A '+s+' B',eq:[a,s,two,'=',C],tex:L(a)+[' + ',' - ',' \\cdot '][op]+L(two)+' = '+L(C)};}
 if(op===3){const k=M.number(m.k),C=M.scale(k,a);return {title:'k · A, k = '+t(k),eq:[t(k)+' ·',a,'=',C],tex:M.tex(k)+' \\cdot '+L(a)+' = '+L(C)};}
 if(op===4){const C=M.transpose(a);return {title:'Transponirana matrica',eq:['Aᵀ =',C],tex:L(a)+'^{T} = '+L(C)};}
 if(op===5){const C=M.power(a,m.n);return {title:'A na potenciju '+m.n,eq:[a,'^'+m.n,'=',C],tex:L(a)+'^{'+m.n+'} = '+L(C)};}
 const first=(X,bar=0)=>({text:'Početna matrica',tex:'',M:X,bar}),steps=(e,X,bar=0)=>[first(X,bar),...e.steps.map(q=>({...q,bar}))],chain=(e,X,bar)=>L(X,bar)+e.steps.map(q=>' \\\\ &\\xrightarrow{'+q.tex+'} '+L(q.M,bar)).join('');
 const sheet=(e,X,bar,end)=>'\\begin{aligned}&'+chain(e,X,bar)+'\\end{aligned}'+(end?' \\\\ '+end:'');
 if(op===6){
  const e=M.determinant(a),v=t(e.value),diag=e.M.map((q,i)=>t(q[i])).map(q=>/[−/]/.test(q)?'('+q+')':q).join(' · ');
  return {title:'Determinanta',steps:steps(e,a),lines:['det A = '+(e.pivots.length<a.length?'0, jer eliminacija daje redak nula':(e.sign<0?'−':'')+(a.length>1||e.sign<0?diag+' = ':'')+v),...(e.sign<0?['Neparan broj zamjena redaka mijenja predznak.']:[])],value:v,tex:sheet(e,a,0,'\\det A = '+M.tex(e.value))};
 }
 if(op===7){
  const e=M.inverse(a),n=a.length,X=a.map((q,i)=>[...q,...q.map((_,j)=>M.F(i===j?1:0))]);
  return {title:'Inverzna matrica (Gauss-Jordan)',steps:steps(e,X,n),result:e.value,lines:e.value?['Lijevo je jedinična matrica, desno A⁻¹.']:['A nema inverznu matricu: determinanta je 0, rang je '+e.pivots.length+'.'],tex:sheet(e,X,n,e.value?'A^{-1} = '+L(e.value):'')};
 }
 if(op===8||op===9){
  const e=op===8?M.rank(a):M.eliminate(a,{full:true});
  return {title:op===8?'Rang matrice':'Svedeni stepeničasti oblik',steps:steps(e,a),lines:[op===8?'Rang A = '+e.value+' (broj redaka koji nisu nul-redci).':'Stožerni stupci: '+(e.pivots.map(j=>j+1).join(', ')||'nema')+'. Rang A = '+e.pivots.length+'.'],tex:sheet(e,a,0,'\\operatorname{rang} A = '+e.pivots.length)};
 }
 const b=tag('b',m.b.slice(0,a.length).map(q=>[q])).map(q=>q[0]);if(b.length<a.length)throw new M.MatrixError('Vektor b mora imati '+a.length+' vrijednosti.');
 const s=M.solve(a,b),X=a.map((q,i)=>[...q,b[i]]),n=a[0].length;
 const lines=s.kind==='none'?['Sustav nema rješenja: redak '+(s.bad+1)+' glasi 0 = '+t(s.M[s.bad][n])+'.','Rang A = '+s.rankA+', rang proširene matrice = '+s.rankAb+'.']:
  [s.kind==='one'?'Jedinstveno rješenje:':'Beskonačno mnogo rješenja ('+s.free.length+(s.free.length===1?' parametar':' parametra')+'):',...M.solutionLines(s)];
 return {title:'Sustav linearnih jednadžbi',steps:steps(s,X,n),lines,kind:s.kind,tex:sheet(s,X,n,s.kind==='none'?'\\text{Sustav nema rješenja.}':'\\begin{aligned}'+M.solutionLines(s,true).map(q=>q.replace(' = ',' &= ')).join(' \\\\ ')+'\\end{aligned}')};
}));}
// ---------- picture ----------
const least=()=>typeof Pristup13==='undefined'?12:Pristup13.najmanjiTekst();
function pen(c){
 c.lineCap=c.lineJoin='round';
 const size=n=>Math.max(n,least()),font=(n,serif)=>{c.font=size(n)+'px '+(serif?'Georgia, serif':'DM, sans-serif');};
 return {size,font,
  rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h);},
  dot(x,y,r,f,ring){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=f;c.fill();if(ring){c.lineWidth=2;c.strokeStyle=ring;c.stroke();}},
  line(p,col,w=2,dash=[]){c.setLineDash(dash);c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.lineWidth=w;c.strokeStyle=col;c.stroke();c.setLineDash([]);},
  text(t,x,y,n=13,col=FG,align='left',serif=false,max=580){font(n,serif);c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(t,x,y,max);},
  width(t,n=13,serif=false){font(n,serif);return c.measureText(t).width;},
  cut(t,n,serif,max){font(n,serif);if(c.measureText(t).width<=max)return t;while(t.length>1&&c.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';}};
}
function ticks(a,b,length,room,pi){
 const raw=(b-a)*room/length;
 if(pi){const s=[1/6,1/4,1/2,1,2,4,10,20,50,100].map(k=>k*Math.PI).find(k=>k>=raw);if(s)return s;}
 const p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<=1?1:m<=2?2:m<=5?5:10)*p;
}
const piText=v=>A.closed(v)||A.number(v);
function paintGraph(c,r){
 const g=pen(c),[x0,x1,y0,y1]=r.view,X=x=>(x-x0)/(x1-x0)*W,Y=y=>H-(y-y0)/(y1-y0)*H,small=g.size(12);
 g.rect(0,0,W,H,DARK);
 const sx=ticks(x0,x1,W,small*4.2,r.pi),sy=ticks(y0,y1,H,small*2.6),ax=X(0),ay=Y(0);
 const cells=(s,a,b,f)=>{for(let i=Math.ceil(a/s);i*s<=b;i++)f(i*s,i);};
 cells(sx/(r.pi?2:5),x0,x1,x=>g.rect(X(x)-.5,0,1,H,FINE));cells(sy/5,y0,y1,y=>g.rect(0,Y(y)-.5,W,1,FINE));
 cells(sx,x0,x1,x=>g.rect(X(x)-.5,0,1,H,RULE));cells(sy,y0,y1,y=>g.rect(0,Y(y)-.5,W,1,RULE));
 if(ax>=0&&ax<=W)g.line([[ax,0],[ax,H]],DIM,1.3);if(ay>=0&&ay<=H)g.line([[0,ay],[W,ay]],DIM,1.3);
 const v=values(r),all=rows(r),shown=all.filter(q=>q.on&&!['bad','empty'].includes(q.kind)),view={w:W,h:H,y0,y1},cur=all[r.sel],tool=r.tool,useful=cur&&cur.kind==='fn'&&cur.on;
 // area under the curve goes below every line
 const I0=tool===2&&useful?integral(r):null;
 if(I0&&!I0.error){
  const a=Math.max(x0,Math.min(I0.a.v,I0.b.v)),b=Math.min(x1,Math.max(I0.a.v,I0.b.v)),f=A.bind(I0.q.raw,v).f,h=I0.g?A.bind(I0.g.raw,v).f:()=>0,lim=y=>Math.max(-50,Math.min(H+50,Y(y)));
  if(b>a){
   for(const sign of [1,-1]){
    c.beginPath();let open=false;
    for(let i=0;i<=600;i++){const x=a+(b-a)*(i===0?1e-9:i===600?1-1e-9:i/600),p=f(x),q=h(x),ok=(p-q)*sign>=0;if(ok){const w=(b-a)/600;c.rect(X(x)-.2,Math.min(lim(p),lim(q)),w/(x1-x0)*W+.4,Math.abs(lim(p)-lim(q)));open=true;}}
    if(open){c.fillStyle=(sign>0?'#84d9be':RED)+'47';c.fill();}
   }
   for(const x of [I0.a.v,I0.b.v])if(x>=x0&&x<=x1&&!Number.isNaN(f(x)))g.line([[X(x),lim(h(x))],[X(x),lim(f(x))]],FG,1.4);
  }
 }
 // axis numbers above the grid and the area, below the curves
 const lx=Math.max(small*.8,Math.min(H-small*.8,ay+small*.85)),plate=(t,x,y,align)=>{const w=g.width(t,12);g.rect(x-(align==='center'?w/2:w)-1,y-small*.55,w+2,small*1.1,DARK+'b0');g.text(t,x,y,12,DIM,align);};
 cells(sx,x0,x1,(x,i)=>{const p=X(x);if(i&&p>small&&p<W-small)plate(r.pi?piText(x):A.number(x),p,lx,'center');});
 cells(sy,y0,y1,(y,i)=>{const t=A.number(y),p=Y(y),w=g.width(t,12);if(i&&p>small*.7&&p<H-small*.7&&Math.abs(p-lx)>small*.8)plate(t,Math.max(w+4,Math.min(W-3,ax-5)),p,'right');});
 const T=tool===1&&useful?tour(r):null;
 if(T&&!T.error)for(const l of T.lines)g.line(l.x!==undefined?[[X(l.x),0],[X(l.x),H]]:l.side>0?[[X(Math.max(x0,0)),Y(l.k*Math.max(x0,0)+l.l)],[W,Y(l.k*x1+l.l)]]:[[0,Y(l.k*x0+l.l)],[X(Math.min(x1,0)),Y(l.k*Math.min(x1,0)+l.l)]],RED,1.5,[7,6]);
 const tags=[],drawn=[];
 for(const q of shown){
  const w=q.i===r.sel?3:2.2;
  if(q.kind==='fn'){
   const s=stops(q,v,x0,x1),runs=memo('runs'+q.key+own(q,v)+r.view,()=>A.trace(s.g,s.list,x0,x1,view));drawn.push(...runs);
   for(const p of runs)g.line(p.map(([x,y])=>[X(x),Y(y)]),q.color,w);
   for(const b of s.list){
    const px=X(b.x);if(px<-5||px>W+5||b.kind==='smooth'||b.kind==='wild')continue;
    const put=(y,full)=>g.dot(px,Y(y),4,full?q.color:DARK,q.color);
    if(b.kind==='hole')put(b.y,false);
    for(const side of [b.left,b.right])if(b.kind!=='hole'&&side.v!==undefined&&!(b.defined&&Math.abs(side.v-b.y)<1e-9*Math.max(1,Math.abs(b.y))))put(side.v,false);
    if(b.defined&&b.y!==undefined&&b.kind!=='edge'&&!Number.isNaN(b.y)||b.kind==='edge'&&b.defined)put(b.y,true);
   }
   const spot=runs.flat().filter(([x,y])=>x>x0+(x1-x0)*.05&&x<x1-(x1-x0)*.04&&y>y0+(y1-y0)*.07&&y<y1-(y1-y0)*.07).at(-1);if(spot)tags.push([q,X(spot[0]),Y(spot[1])]);
  }else if(q.kind==='imp'){
   const f=I.compile(q.raw),o={...v},seg=memo('imp'+q.key+own(q,v)+r.view+moving,()=>A.contour((x,y)=>{o.x=x;o.y=y;return f(o);},{x0,x1,y0,y1},moving?90:150,moving?54:90));
   c.beginPath();for(const [a,b] of seg){c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));}c.lineWidth=w;c.strokeStyle=q.color;c.stroke();
   if(seg.length)tags.push([q,X(seg.at(-1)[0][0]),Y(seg.at(-1)[0][1])]);
  }else{
   const f=I.compile(q.X),h=q.Y&&I.compile(q.Y),o={...v},t=q.t.map(e=>I.compile(e)(v)),val=(fn,s)=>{o.t=s;return fn(o);};
   if(t.some(Number.isNaN)||t[0]===t[1])continue;
   const runs=memo('cur'+q.key+own(q,v)+t+r.view,()=>A.curve(h?s=>val(f,s):s=>val(f,s)*Math.cos(s),h?s=>val(h,s):s=>val(f,s)*Math.sin(s),t[0],t[1],{x0,x1,y0,y1}));
   for(const p of runs)g.line(p.map(([x,y])=>[X(x),Y(y)]),q.color,w);
   const spot=runs.flat().filter(([x,y])=>x>x0&&x<x1&&y>y0&&y<y1).at(-1);if(spot)tags.push([q,X(spot[0]),Y(spot[1])]);
  }
 }
 const boxes=[],hit=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 const note=(t,x,y,col)=>{ // label next to a point, in the first free place
  const w=g.width(t,13)+8,h=g.size(13)*1.35;
  for(const [dx,dy] of [[8,-h-5],[-w-8,-h-5],[8,6],[-w-8,6],[-w/2,-h-9],[-w/2,10]]){
   const b=[x+dx,y+dy,w,h];if(b[0]<2||b[0]+w>W-2||b[1]<2||b[1]+h>H-2||boxes.some(q=>hit(q,b)))continue;
   boxes.push(b);g.rect(...b,DARK+'d8');g.text(t,b[0]+4,b[1]+h/2,13,col);return;
  }
 };
 const P=tool===0&&useful?point(r):null;
 if(P&&!P.error){
  const px=X(P.x),py=Y(P.y),sloped=(raw,col,dash)=>{const f=I.compile(raw);g.line([[0,Y(f({x:x0}))],[W,Y(f({x:x1}))]],col,1.8,dash);};
  if(P.tangent)sloped(P.tangent,FG,[]);if(P.vertical)g.line([[px,0],[px,H]],FG,1.8);
  if(P.normal)sloped(P.normal,DIM,[6,6]);if(P.normalX)g.line([[px,0],[px,H]],DIM,1.8,[6,6]);
  const t=[g.cut('x = '+A.number(P.x)+'   '+P.q.name+'(x) = '+A.number(P.y)+(P.k!==undefined?'   '+P.q.name+"'(x) = "+A.number(P.k):''),14,false,W-40)];
  if(P.tangent&&small<17)t.push(g.cut('tangenta: y = '+I.plain(P.tangent),14,false,W-40));
  const h=g.size(14)*1.45,w=Math.max(...t.map(q=>g.width(q,14)))+18,left=W-w-8,b=[left,H-8-h*t.length-6,w,h*t.length+6];boxes.push(b);g.rect(...b,DARK+'d8');t.forEach((q,i)=>g.text(q,left+9,b[1]+3+h*(i+.5),14,i?FG:GOLD));
  if(!Number.isNaN(P.y)){g.line([[px,ay],[px,py],[ax,py]],GOLD,1.3,[4,5]);g.dot(px,py,6.5,DARK,GOLD);g.dot(px,py,3.6,GOLD);}
 }
 // legend
 if(r.names&&shown.length){
  const h=g.size(15)*1.45,lines=shown.slice(0,small>16?3:5).map(q=>[g.cut(label(q),15,true,W*.56),q.color]),par=r.par.filter(p=>shown.some(q=>q.free.includes(p.n))).map(p=>p.n+' = '+A.number(p.v)).join('   ');
  if(par)lines.push([g.cut(par,13,false,W*.56),DIM]);
  const w=Math.max(...lines.map(([t],i)=>par&&i===lines.length-1?g.width(t,13):g.width(t,15,true)))+18;
  // the corner crossed by fewer curves
  const points=drawn.flat().map(([x,y])=>[X(x),Y(y)]),count=x=>points.filter(p=>p[0]>x&&p[0]<x+w&&p[1]>8&&p[1]<14+lines.length*h).length,left=count(8)<=count(W-w-8)?8:W-w-8;
  const b=[left,8,w,lines.length*h+6];boxes.push(b);g.rect(...b,DARK+'d0');
  lines.forEach(([t,col],i)=>par&&i===lines.length-1?g.text(t,left+9,11+h*(i+.5),13,col):g.text(t,left+9,11+h*(i+.5),15,col,'left',true));
 }
 if(T&&!T.error){
  const mark=(p,name)=>{const x=X(p.x),y=Y(p.y);if(y<-4||y>H+4)return;g.dot(x,y,4.6,DARK,FG);return [name+'('+A.number(p.x,4)+'; '+A.number(p.y,4)+')',x,y];};
  const l=[...T.extrema.map(p=>mark(p,p.kind==='max'?'max ':'min ')),...T.zeros.map(x=>mark({x,y:0},'')),...T.inflections.map(p=>mark(p,'infl. '))].filter(Boolean);
  if(l.length<=9)for(const [t,x,y] of l)note(t.replace(/^\((.*); 0\)$/,'x = $1'),x,y,FG);
 }
 const E=tool===3&&useful?taylor(r):null;
 if(E&&!E.error){const f=A.bind(E.raw).f,p=A.trace({f},[],x0,x1,view);for(const q of p)g.line(q.map(([x,y])=>[X(x),Y(y)]),FG,2,[9,6]);const y=A.bind(E.q.raw,v).f(E.x0.v);g.dot(X(E.x0.v),Y(y),5,DARK,GOLD);const s=p.flat().filter(([x,y])=>x>x0+(x1-x0)*.1&&x<x1-(x1-x0)*.15&&y>y0&&y<y1).at(-1);if(s)note('T'+[...String(r.n)].map(d=>'₀₁₂₃₄₅₆₇₈₉'[d]).join(''),X(s[0]),Y(s[1]),FG);}
 const B=tool===4&&useful?limits(r):null;
 if(B&&!B.error&&Number.isFinite(B.at)){g.line([[X(B.at),0],[X(B.at),H]],DIM,1.2,[3,5]);for(const s of [B.left,B.right])if(s.v!==undefined)g.dot(X(B.at),Y(s.v),5,DARK,GOLD);}
 const K=tool===5&&useful?crossings(r):null;
 if(K&&!K.error)for(const p of K.points){g.dot(X(p.x),Y(p.y),5,DARK,GOLD);if(K.points.length<=9)note('('+A.number(p.x,4)+'; '+A.number(p.y,4)+')',X(p.x),Y(p.y),GOLD);}
 if(r.names&&shown.length>1)for(const [q,x,y] of tags)note(q.kind==='fn'?q.name:q.kind==='imp'?'jedn.':q.kind==='pol'?'r':'k',x,y,q.color);
 for(const {color,pts} of r.ink){const p=pts.map(([x,y])=>[X(x),Y(y)]);if(p.length<2)g.dot(...p[0],1.8,INKS[color]);else g.line(p,INKS[color],2.6);}
}
function paintMatrix(c,r){
 const g=pen(c),R=compute(r.mat);g.rect(0,0,W,H,DARK);
 if(R.error){g.text('Provjeri unos matrice.',W/2,H/2,16,DIM,'center');return;}
 const measure=(m,n)=>m[0].map((_,j)=>Math.max(...m.map(q=>g.width(M.text(q[j]),n)))+n*.95),total=(m,n)=>measure(m,n).reduce((a,b)=>a+b,0)+n;
 function draw(m,x,y,n,bar=0,col=FG){ // brackets and cells, centred on y; returns the width
  const w=measure(m,n),h=n*1.75,all=w.reduce((a,b)=>a+b,0)+n,top=y-m.length*h/2,low=y+m.length*h/2,b=n*.45;
  for(const [e,s] of [[x+2,1],[x+all-2,-1]])g.line([[e+s*b,top],[e,top],[e,low],[e+s*b,low]],DIM,1.6);
  let p=x+n/2;w.forEach((k,j)=>{if(bar&&j===bar)g.line([[p,top+3],[p,low-3]],DIM,1.2);m.forEach((q,i)=>g.text(M.text(q[j]),p+k/2,top+h*(i+.5),n,col,'center',false,k));p+=k;});
  return all;
 }
 const fit=(f,max)=>{let n=30;while(n>9&&f(n)>max)n-=1;return n;};
 if(R.eq){
  g.text(R.title,20,28,17,GOLD);
  const wide=n=>R.eq.reduce((s,q)=>s+(typeof q==='string'?g.width(q,n)+n*.7:total(q,n)+n*.3),0),tall=n=>Math.max(...R.eq.filter(q=>typeof q!=='string').map(q=>q.length))*n*1.75*2;
  let list=R.eq,n=fit(k=>Math.max(wide(k),tall(k)),560);
  if(n<least()){list=[R.title.replace(/,.*/,'')+' =',R.eq.at(-1)];n=fit(k=>g.width(list[0],k)+k+total(list[1],k),560);}
  let x=(W-list.reduce((s,q)=>s+(typeof q==='string'?g.width(q,n)+n*.7:total(q,n)+n*.3),0))/2;
  for(const [i,q] of list.entries()){
   if(typeof q==='string'){const power=q[0]==='^';g.text(power?q.slice(1):q,x+n*.35-(power?n*.4:0),power?198-n*list[i-1].length*.875:198,power?n*.7:n,FG);x+=g.width(q,n)+n*.7;}
   else x+=draw(q,x,198,n,0,i===list.length-1?'#84d9be':FG)+n*.3;
  }
  return;
 }
 const k=Math.min(r.mat.step,R.steps.length-1),s=R.steps[k],end=k===R.steps.length-1,lines=end?R.lines.slice(0,7):[];
 g.text(R.title,20,26,17,GOLD);g.text('Korak '+k+' od '+(R.steps.length-1),W-20,26,14,DIM,'right');
 g.text(k?s.text:R.steps.length===1?'Matrica je već u tom obliku.':s.text,20,26+g.size(17)*1.5,17,FG);
 const lh=g.size(15)*1.45,side=lines.length>2&&r.mat.op===10,room=side?330:560,foot=side?0:lines.length*lh,mid=(74+g.size(17)*.4+H-foot-10)/2+4,n=fit(q=>Math.max(total(s.M,q)/room,s.M.length*q*1.75/(H-foot-100))*100,100);
 const w=total(s.M,n);draw(s.M,side?20:(W-w)/2,mid,n,s.bar);
 lines.forEach((t,i)=>side?g.text(t,370,mid+(i-(lines.length-1)/2)*lh,i?17:14,i?'#84d9be':DIM,'left',i>0,222):g.text(t,W/2,H-foot+lh*(i+.4)-6,15,i?DIM:'#84d9be','center'));
}
// The working as text, without verdicts: the picture goes into the work
function paintSteps(c,{task,lines}){
 const g=pen(c),all=lines.filter(q=>q.trim());g.rect(0,0,W,H,DARK);
 if(!task.trim()&&!all.length){g.text('Moj postupak',W/2,H/2,18,DIM,'center');return;}
 const low=g.size(12)*1.3,fits=Math.floor((H-70)/low),cut=all.length>fits,list=cut?all.slice(0,fits-1):all,step=Math.max(low,Math.min(34,(H-70)/Math.max(1,all.length))),n=Math.min(20,step*.72);
 g.text(task||'Zadatak',20,30,20,GOLD,'left',false,W-40);
 if(cut)g.text('Ostalih redaka: '+(all.length-list.length),54,66+step*(list.length+.4),n,DIM);
 list.forEach((q,i)=>{const y=66+step*(i+.4);g.text(String(i+1),40,y,n*.8,DIM,'right');g.text(q,54,y,n,FG,'left',false,W-74);});
}
function paint(c,r){if(r.tab===2)paintSteps(c,r.steps);else if(r.tab===1)paintMatrix(c,r);else paintGraph(c,r);}
// Text equivalent of the picture for screen readers: {title, head, rows}
function describe(r){
 if(r.tab===2)return {title:'Postupak za zadatak: '+(r.steps.task||'nije upisan')+'.',head:['Redak','Zapis'],rows:r.steps.lines.filter(q=>q.trim()).map((q,i)=>[String(i+1),q])};
 if(r.tab===1){const m=compute(r.mat);return {title:m.error||m.title+(m.lines?': '+m.lines.join(' '):''),head:['Redak','Vrijednosti'],rows:m.error?[]:(m.eq?m.eq.at(-1):m.result||m.steps.at(-1).M).map((q,i)=>[String(i+1),q.map(M.text).join('; ')])};}
 const list=rows(r).filter(q=>q.on&&q.kind==='fn').slice(0,4),v=values(r),[a,b]=r.view;
 const names=rows(r).filter(q=>q.on&&!['bad','empty'].includes(q.kind)).map(label).join('; ');
 return {title:names?'Graf: '+names+'. Odabrani x = '+A.number(r.x)+'.':'Prazna koordinatna mreža.',head:['x',...list.map(q=>q.name+'(x)')],rows:list.length?Array.from({length:9},(_,i)=>{const x=+(a+(b-a)*i/8).toPrecision(4);return [A.number(x),...list.map(q=>A.number(A.bind(q.raw,v).value(x),4))];}):[]};
}
// LaTeX lines of everything on the picture and of the open tool
function latex(r){
 if(r.tab===2)return [];
 if(r.tab===1){const m=compute(r.mat);return m.error?[]:[m.tex];}
 const all=rows(r).filter(q=>q.on&&!['bad','empty'].includes(q.kind)),out=all.map(rowTex),L=I.latex,n=v=>A.number(v).replace(',','.').replace('−','-').replace(/ · 10(.*)$/,(_,e)=>' \\cdot 10^{'+[...e].map(d=>d==='⁻'?'-':'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join('')+'}');
 const used=r.par.filter(p=>all.some(q=>q.free.includes(p.n)));if(used.length)out.push(used.map(p=>p.n+' = '+n(p.v)).join(',\\quad '));
 const o=[point,tour,integral,taylor,limits][r.tool]?.(r);if(!o||o.error)return out;const f=o.q.name;
 if(r.tool===0&&o.d){out.push(f+"'(x) = "+L(o.d));if(o.tangent)out.push('t\\colon\\ y = '+L(o.tangent));if(o.normal)out.push('n\\colon\\ y = '+L(o.normal));}
 if(r.tool===2)out.push('\\int_{'+L(o.a.raw)+'}^{'+L(o.b.raw)+'} '+(o.g?'\\left('+f+'(x) - '+o.g.name+'(x)\\right)':f+'(x)')+'\\,dx '+(o.exact?'= '+L(o.exact)+' ':'')+'\\approx '+n(o.v));
 if(r.tool===3)out.push('T_{'+r.n+'}(x) = '+L(o.raw));
 if(r.tool===4){const y=o.one||o.both;if(y&&(y.v!==undefined||y.inf))out.push('\\lim_{x \\to '+(Number.isFinite(o.at)?n(o.at):o.at>0?'\\infty':'-\\infty')+'} '+f+'(x) = '+(y.inf?(y.inf>0?'\\infty':'-\\infty'):n(y.v)));}
 return out;
}
return {working,NAMES,COLORS,TOOLS,OPS,HOME,W,H,initial,convert,valid,validView,row,matrix,rows,values,syncParameters,label,rowTex,point,tour,integral,taylor,limits,crossings,table,compute,paint,describe,latex,setMoving,lit,least};
})();
if(typeof module!=='undefined')module.exports=Racun14;
