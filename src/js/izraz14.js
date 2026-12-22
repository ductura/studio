'use strict';
// Expression engine of the mathematics studio: parser (no eval, CSP), numeric evaluation, exact symbolic form,
// derivative, Taylor series and output as LaTeX or text. Pure functions, no DOM.
//  raw tree   what the student typed; graphs and values always use it, so holes and the domain are never simplified away
//  symbolic   canonical n-ary sums and products with exact rational coefficients; used for derivatives and series
const Izraz14Core=()=>{ // its text also runs in the worker (radnik14.js), so it uses no other global than the cores before it
// ---------- parser ----------
const FN={sin:['sin'],cos:['cos'],tan:['tan','tg'],cot:['cot','ctg','cotg'],sec:['sec'],csc:['csc','cosec'],
 asin:['asin','arcsin'],acos:['acos','arccos'],atan:['atan','arctan','arctg'],acot:['acot','arccot','arcctg'],
 sinh:['sinh','sh'],cosh:['cosh','ch'],tanh:['tanh','th'],coth:['coth','cth'],asinh:['asinh','arsinh','arsh'],acosh:['acosh','arcosh','arch'],atanh:['atanh','artanh','arth'],
 exp:['exp'],ln:['ln'],log:['log','lg'],log2:['log2','ld'],sqrt:['sqrt','korijen'],cbrt:['cbrt'],root:['root'],abs:['abs'],sgn:['sgn','sign'],floor:['floor'],ceil:['ceil'],min:['min'],max:['max'],ako:['ako','if']};
const ALIAS=new Map(Object.entries(FN).flatMap(([id,names])=>names.map(n=>[n,id])));
const GREEK={pi:'π',alpha:'α',beta:'β',gamma:'γ',delta:'δ',lambda:'λ',mu:'μ',omega:'ω',phi:'φ',theta:'θ'};
const WORDS=[...ALIAS.keys(),...Object.keys(GREEK)].sort((a,b)=>b.length-a.length);
const SUPER='⁰¹²³⁴⁵⁶⁷⁸⁹';
const LETTER=/[a-zA-Zα-ωπ]/;
class MathError extends Error{constructor(message,at=0,end=at+1){super(message);this.at=at;this.end=end;}}
const fail=(m,at,end)=>{throw new MathError(m,at,end);};
function lex(src){
 const out=[],push=(t,v,at,end)=>out.push({t,v,at,end});
 let i=0;
 while(i<src.length){
  const c=src[i],at=i;
  if(/\s/.test(c)){i++;continue;}
  const n=/^(\d+(?:[.,]\d+)?|\.\d+)/.exec(src.slice(i));
  if(n){
   const p=/^e([-+−–]?)(\d+)/i.exec(src.slice(i+n[0].length)); // 1e-3 is a power of ten to one reader and e - 3 to another
   if(p){const [t,s,k]=p,a=n[0],minus=/[-−–]/.test(s);fail('Zapis „'+a+t+'” nije jednoznačan. Za potenciju broja 10 piši '+a+'·10^'+(minus?'(-'+k+')':k)+', a za broj e piši '+a+'·e'+(s?minus?' − ':' + ':'·')+k+'.',i,i+a.length+t.length);}
   i+=n[0].length;push('num',n[0].replace(',','.'),at,i);out.at(-1).comma=n[0].includes(',');continue;
  }
  if(SUPER.includes(c)||c==='⁻'){
   const minus=c==='⁻';if(src.startsWith('³√',i)){push('fn','cbrt',at,i+=2);out.at(-1).tight=true;continue;}
   if(minus)i++;
   let v='';while(i<src.length&&SUPER.includes(src[i]))v+=SUPER.indexOf(src[i++]);
   if(!v)fail('Iza „⁻” očekujem znamenke eksponenta.',at);
   push('op','^',at,at);if(minus)push('op','-',at,at+1);push('num',v,at,i);continue;
  }
  if(LETTER.test(c)){
   let end=i;while(end<src.length&&LETTER.test(src[end]))end++;
   const next=src.slice(end).trimStart()[0],loose=[];
   while(i<end){
    const rest=src.slice(i,end).toLowerCase(),word=WORDS.find(w=>w==='log2'?/^log2/i.test(src.slice(i)):rest.startsWith(w));
    if(word){
     const id=ALIAS.get(word),e=i+word.length;
     if(id)push('fn',id,i,e);else push('sym',GREEK[word],i,e);
     i=e;loose.length=0;continue;
    }
    push('sym',src[i]==='X'?'x':src[i],i,i+1);loose.push(src[i]);i++;
    if(loose.length>=3&&(i===end&&next==='('||loose.some(q=>!/[abcdkmnpqrtxy]/i.test(q)))&&(i===end||loose.length>3))
     fail('Ne poznajem naziv „'+src.slice(i-loose.length,end)+'”. Umnožak slova piši znakom *, na primjer '+loose.slice(0,3).join('*')+'.',i-loose.length,end);
   }
   continue;
  }
  const two=src.slice(i,i+2),map={'**':'^','<=':'≤','>=':'≥'};
  if(map[two]){push('op',map[two],at,i+=2);continue;}
  const one={'·':'*','×':'*','∙':'*','÷':'/',':':'/','−':'-','–':'-','[':'(',']':')','{':'(','}':')','’':"'",'′':"'",',':';'}[c]||c;
  if(c==='√'){push('fn','sqrt',at,++i);out.at(-1).tight=true;}
  else if(c==='\\')fail('LaTeX naredbe ovdje ne rade. Piši običan zapis, na primjer (x+1)/(x-2).',at);
  else if('+-*/^()|;<>≤≥=\'°'.includes(one)){push('op',one,at,++i);if(c===':'||c==='÷')out.at(-1).colon=true;}
  else fail('Znak „'+c+'” ne razumijem.',at);
 }
 push('end','',src.length,src.length);
 return out;
}
// funcs: {f: raw tree of f in x}; f(x+1) and f'(x) are replaced by that tree. prime: (u)' is the derivative of u in x.
// loose: the other reading of a line without brackets, 1/2x as 1/(2x) and e^2x as e^(2x).
// colon: school notation, where a typed fraction of numbers belongs together after the sign :, 6 : 2/3 = 6 : (2/3). Without
// this option : is the same as /. What can be read in two ways is then refused, and never guessed.
function parse(src,{funcs={},prime=false,loose=false,colon=false}={}){
 if(typeof src!=='string'||!src.trim())fail('Upiši izraz, na primjer x^2 - 3x.',0);
 if(src.length>400)fail('Izraz je predug (najviše 400 znakova).',400);
 const T=lex(src);let p=0,bars=0,depth=0;
 const at=v=>T[p].t==='op'&&T[p].v===v,eat=v=>at(v)&&!!++p;
 const what=()=>T[p].t==='end'?'kraj izraza':'„'+src.slice(T[p].at,T[p].end||T[p].at+1)+'”';
 const starts=()=>T[p].t==='sym'||T[p].t==='fn'||T[p].t==='num'||at('(')||at('|')&&!bars;
 function close(open){if(!eat(')'))fail(T[p].t==='end'?'Nedostaje zatvorena zagrada.':'Ovdje očekujem zatvorenu zagradu, a stoji '+what()+'.',T[p].t==='end'?open:T[p].at);}
 function sum(){
  if(++depth>60)fail('Izraz ima previše ugniježđenih zagrada.',T[p].at);
  let a=product();
  while(at('+')||at('-')){const t=T[p++].v==='+'?'add':'sub';a={t,a,b:product()};}
  depth--;return a;
 }
 const twice=i=>fail('Ovo se može čitati na dva načina. Dodaj zagrade, na primjer (x/2) : (x/4) ili 6 : (2x).',T[i].at);
 function divisor(i){ // what stands after the sign : at the token i
  let b=unary();const number=r=>r.t==='num'||r.t==='neg'&&r.a.t==='num';
  if(at('/')&&!T[p].colon){if(!number(b)||T[p+1].t!=='num')twice(i);p++;b={t:'div',a:b,b:unary()};if(b.b.t!=='num'||at('/')&&!T[p].colon)twice(i);}
  if(starts())twice(i);return b;
 }
 function product(){
  let a=unary(),slash=false;
  for(;;){
   if(colon&&at('/')){const i=p++,two=T[i].colon;if(slash&&!two)twice(i);a={t:'div',a,b:two?divisor(i):unary()};slash=!two;if(loose&&!two)while(starts()&&T[p].t!=='num')a.b={t:'mul',a:a.b,b:power()};}
   else if(at('*')||at('/')){slash=false;const t=T[p++].v==='*'?'mul':'div';a={t,a,b:unary()};if(loose&&t==='div')while(starts()&&T[p].t!=='num')a.b={t:'mul',a:a.b,b:power()};}
   else if(starts()){
    if(T[p].t==='num'){
     const q=T[p-1],s=src.slice(q.at,q.end),v=src.slice(T[p].at,T[p].end);
     fail(q.t==='sym'?'Iza „'+s+'” stoji broj '+v+'. Potenciju piši '+s+'^'+v+', a umnožak '+s+'*'+v+'.':'Ispred broja '+v+' nedostaje znak računske radnje.',T[p].at,T[p].end);
    }
    a={t:'mul',a,b:power()};
   }else return a;
  }
 }
 function unary(){
  if(++depth>200)fail('Izraz je presložen.',T[p].at);
  let r;if(eat('-'))r={t:'neg',a:unary()};else if(eat('+'))r=unary();else r=power();
  depth--;return r;
 }
 function power(){
  let a=primary();
  while(eat('°'))a={t:'div',a:{t:'mul',a,b:{t:'sym',n:'π'}},b:{t:'num',s:'180'}};
  let d=0;while(prime&&eat("'"))d++;
  if(d)a={t:'mask',a:derivative(a,'x',Math.min(d,4)).raw,m:a};
  if(!eat('^'))return a;
  let b=unary();if(loose)while(starts()&&T[p].t!=='num')b={t:'mul',a:b,b:power()};
  return {t:'pow',a,b};
 }
 function bare(){ // argument without brackets: sin 2x, ln x, sin x cos x
  const minus=eat('-');let a=power();
  while(starts()&&T[p].t!=='fn'&&T[p].t!=='num')a={t:'mul',a,b:power()};
  return minus?{t:'neg',a}:a;
 }
 function condition(){
  const a=[sum()],o=[];
  while(at('<')||at('>')||at('≤')||at('≥')){o.push(T[p++].v);a.push(sum());}
  if(!o.length)fail('Ovdje očekujem uvjet, na primjer x < 0.',T[p].at);
  return {o,a};
 }
 function pieces(open){
  const c=[];let other=null;
  for(;;){
   const save=p;let cond=null;
   try{cond=condition();}catch(e){if(!c.length)throw e;p=save;}
   if(!cond){other=sum();break;}
   if(!eat(';'))fail('Iza uvjeta ide ; pa vrijednost, na primjer ako(x<0; -x; x).',T[p].at);
   c.push({c:cond,v:sum()});
   if(!eat(';'))break;
  }
  close(open);return {t:'ako',c,b:other};
 }
 function func(){
  const tok=T[p++],id=tok.v,name=src.slice(tok.at,tok.end);
  let exponent=null;
  if(id!=='ako'&&eat('^')){
   exponent=eat('-')?{t:'neg',a:primary()}:primary();
   if(exponent.t==='neg'&&exponent.a.s==='1')fail('Zapis '+name+'^-1 nije jednoznačan. Za inverznu funkciju piši arc'+name+'(x), a za recipročnu vrijednost 1/'+name+'(x).',tok.at);
  }
  let args,open=T[p].at,comma=false;
  if(id==='ako'){if(!eat('('))fail('Iza ako ide zagrada, na primjer ako(x<0; -x; x).',T[p].at);return pieces(open);}
  if(eat('(')){
   comma=T[p].comma;args=[sum()];while(eat(';'))args.push(sum());close(open);
  }else{
   if(!starts()&&!at('-')&&!at('|'))fail('Funkciji '+name+' nedostaje argument, na primjer '+name+'(x).',tok.at,tok.end);
   args=[tok.tight?primary():bare()]; // √2x is (√2)x, but sin 2x is sin(2x)
  }
  const many=id==='min'||id==='max',need=id==='root'?2:many?2:1;
  if(args.length<need)fail('Funkcija '+name+' traži '+(many?'barem ':'')+'2 vrijednosti razdvojene znakom ;, na primjer '+name+(id==='root'?'(3; x)':'(1; x)')+(comma?'. Zarez između znamenki je decimalni.':'.'),tok.at,tok.end);
  if(!many&&args.length>(id==='root'||id==='log'?2:1))fail('Funkcija '+name+' ima previše vrijednosti u zagradi.',tok.at,tok.end);
  const f={t:'fn',n:id,a:args};
  return exponent?{t:'pow',a:f,b:exponent}:f;
 }
 function primary(){
  const q=T[p];
  if(q.t==='num'){p++;return {t:'num',s:q.v};}
  if(q.t==='fn')return func();
  if(q.t==='sym'){
   p++;const n=q.v;let d=0;
   if(/[fghuvwFG]/.test(n)&&(at('(')||at("'"))&&(funcs[n]||/[fgh]/.test(n))){
    while(eat("'"))d++;
    if(!funcs[n])fail('Funkcija '+n+' još nije zadana.',q.at);
    if(d>4)fail('Najviše četvrta derivacija.',q.at);
    const open=T[p].at;if(!eat('('))fail('Piši '+n+"'(x), sa zagradom.",q.at);
    const a=sum();close(open);
    let body=funcs[n];
    if(d)body={t:'mask',a:derivative(body,'x',d).raw,m:body};
    return {t:'call',f:n,d,a,b:substitute(body,'x',a)};
   }
   return {t:'sym',n};
  }
  if(at('(')){const open=q.at;p++;const a=sum();close(open);return {t:'par',a};}
  if(at('|')){p++;const b=bars;bars=1;const a=sum();bars=b;if(!eat('|'))fail('Nedostaje drugi znak | za apsolutnu vrijednost.',q.at);return {t:'fn',n:'abs',a:[a]};}
  if(q.t==='end')fail(p?'Izraz je nedovršen. Iza „'+src.slice(T[p-1].at,T[p-1].end)+'” nešto nedostaje.':'Upiši izraz.',Math.max(0,src.length-1));
  if(at(')'))fail(p&&T[p-1].v==='('?'Zagrada je prazna.':'Višak zatvorene zagrade.',q.at);
  if(at('='))fail('Znak = ovdje ne može stajati.',q.at);
  fail('Ovdje ne može stajati '+what()+'.',q.at);
 }
 const tree=sum();
 if(T[p].t!=='end'){
  if(at(')'))fail('Višak zatvorene zagrade.',T[p].at);
  if(at(';'))fail('Zarez ili ; ovdje ne može stajati. Decimalni broj piši bez razmaka, na primjer 0,5.',T[p].at);
  if(at('<')||at('>')||at('≤')||at('≥'))fail('Uvjet može stajati samo u ako(uvjet; vrijednost; inače).',T[p].at);
  fail(at('=')?'Znak = ovdje ne može stajati.':'Ovdje ne može stajati '+what()+'.',T[p].at);
 }
 return tree;
}
const kids=r=>r.t==='ako'?[...r.c.flatMap(q=>[...q.c.a,q.v]),...(r.b?[r.b]:[])]:r.t==='fn'?r.a:r.t==='mask'?[r.a,r.m]:r.t==='call'?[r.b]:[r.a,r.b].filter(Boolean);
function mapRaw(r,f){
 if(r.t==='ako')return {...r,c:r.c.map(q=>({c:{o:q.c.o,a:q.c.a.map(f)},v:f(q.v)})),b:r.b&&f(r.b)};
 if(r.t==='fn')return {...r,a:r.a.map(f)};
 const o={...r};for(const k of ['a','b','m'])if(o[k])o[k]=f(o[k]);
 return o;
}
const substitute=(r,name,by)=>r.t==='sym'?r.n===name?by:r:r.t==='num'?r:mapRaw(r,q=>substitute(q,name,by));
// Letters other than constants: variables and free parameters.
function symbols(r,set=new Set()){
 if(r.t==='sym'){if(r.n!=='π'&&r.n!=='e')set.add(r.n);}
 else{for(const q of kids(r))symbols(q,set);if(r.t==='call')symbols(r.a,set);}
 return set;
}
// ---------- numeric evaluation ----------
const root=(n,x)=>x<0&&Number.isInteger(n)&&n%2!==0?-Math.pow(-x,1/n):Math.pow(x,1/n);
const HALF=Math.PI/2;
// A result too small for a double keeps its sign: e^(-800) is small, not 0. An infinity times such a number stays undefined.
// Each operation returns an ordinary result at once and looks closer only at 0, ∞ and NaN.
const TINY=Number.MIN_VALUE,MAX=Number.MAX_VALUE,sized=(v,s)=>v===0&&s?s*TINY:v,lost=(a,b)=>Math.abs(a)===Infinity&&Math.abs(b)===TINY;
const times=(a,b)=>{const v=a*b;return v&&v-v===0?v:lost(a,b)||lost(b,a)?NaN:sized(v,Math.sign(a)*Math.sign(b));};
const exp=x=>Math.exp(x)||sized(Math.exp(x),+(x>-Infinity));
const power=(x,y)=>{const v=Math.pow(x,y);return v&&v-v===0?v:x===0&&y<0?NaN:x-x===0&&y-y===0&&x?sized(v,x<0&&y%2!==0?-1:1):v;};
// Division by an exact zero is undefined at once; an infinity must not turn into a number later, as in 1/(1/0).
const over=(a,b)=>b===0?NaN:a/b||sized(a/b,Math.sign(a)*Math.sign(b)),ln=f=>x=>x===0?NaN:f(x);
const NUM={sin:Math.sin,cos:Math.cos,tan:Math.tan,cot:x=>over(Math.cos(x),Math.sin(x)),sec:x=>1/Math.cos(x),csc:x=>over(1,Math.sin(x)),
 asin:Math.asin,acos:Math.acos,atan:Math.atan,acot:x=>HALF-Math.atan(x),sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,coth:x=>over(1,Math.tanh(x)),
 asinh:Math.asinh,acosh:Math.acosh,atanh:x=>Math.abs(x)===1?NaN:Math.atanh(x),exp,ln:ln(Math.log),log:ln(Math.log10),log2:ln(Math.log2),sqrt:Math.sqrt,cbrt:Math.cbrt,
 abs:Math.abs,sgn:x=>x>0?1:x<0?-1:x===0?0:NaN,floor:Math.floor,ceil:Math.ceil};
const CMP={'<':(a,b)=>a<b,'>':(a,b)=>a>b,'≤':(a,b)=>a<=b,'≥':(a,b)=>a>=b};
const all=(o,v)=>o.every((q,i)=>CMP[q](v[i],v[i+1]));
// Returns o => number, where o holds the values of letters ({x:2,a:1}). NaN means "not defined"; infinities are turned into NaN.
// raw=true keeps infinities (used for limits).
function compile(r,raw){const f=build(r);return raw?f:o=>{const v=f(o);return Number.isFinite(v)?v:NaN;};}
function build(r){
 const [a,b]=['fn','ako','call'].includes(r.t)?[]:[r.a&&build(r.a),r.b&&build(r.b)];
 switch(r.t){
  case 'num':{const v=+r.s;return ()=>v;}
  case 'sym':{const n=r.n,v=n==='π'?Math.PI:n==='e'?Math.E:0;return v?()=>v:o=>o[n];}
  case 'par':return a;
  case 'neg':return o=>-a(o);
  case 'add':return o=>a(o)+b(o);
  case 'sub':return o=>a(o)-b(o);
  case 'mul':return o=>times(a(o),b(o));
  case 'div':return o=>over(a(o),b(o));
  case 'pow':return r.a.t==='sym'&&r.a.n==='e'?o=>exp(b(o)):o=>power(a(o),b(o));
  case 'call':return build(r.b);
  case 'mask':{const m=build(r.m);return o=>Number.isFinite(m(o))?a(o):NaN;}
  case 'ako':{
   const c=r.c.map(q=>[q.c.o,q.c.a.map(build),build(q.v)]),other=r.b?build(r.b):()=>NaN;
   return o=>{for(const [ops,args,v] of c){const w=args.map(f=>f(o));if(w.some(Number.isNaN))return NaN;if(all(ops,w))return v(o);}return other(o);};
  }
 }
 const v=r.a.map(build),[f,g]=v;
 if(r.n==='min'||r.n==='max'){const m=Math[r.n];return o=>m(...v.map(q=>q(o)));}
 if(r.n==='root')return o=>root(f(o),g(o));
 if(r.n==='log'&&g)return o=>over(NUM.ln(g(o)),NUM.ln(f(o)));
 const fn=NUM[r.n];return o=>fn(f(o));
}
// Size of the numbers whose rounding decides the result: value noise is about eps times this. A difference of two large
// close numbers, a quotient with such a numerator or a steep function of an inexact argument all raise it. It is infinite
// where a denominator is inside blur × its own size (by default the rounding error), because there the value cannot be
// told from a pole.
const most=(x,u,w)=>x<=MAX?x:u===Infinity||w===Infinity?Infinity:MAX; // an overflow alone is not a pole
function scale(r,blur=32*Number.EPSILON){
 const go=q=>{ // o => [value, scale]
  if(q.t==='num'||q.t==='sym'){const f=build(q);return o=>{const v=f(o);return [v,Math.abs(v)];};}
  if(q.t==='call')return go(q.b);
  if(q.t==='mask'||q.t==='par')return go(q.a);
  if(q.t==='neg'){const a=go(q.a);return o=>{const [x,u]=a(o);return [-x,u];};}
  if(q.t==='ako'||q.t==='fn'&&q.a.length>1){const f=build(q);return o=>{const v=f(o);return [v,Math.abs(v)];};}
  if(q.t==='fn'){
   const a=go(q.a[0]),f=build({...q,a:[{t:'sym',n:'#'}]});
   const open=['tan','sec','cot','csc','coth'].includes(q.n);
   return o=>{const [x,u]=a(o),v=f({'#':x});if(u===Infinity||open&&Math.abs(v)*blur*u>=1)return [v,Infinity];const d=u*1e-9+1e-300,p=Math.abs(f({'#':x+d})-v),m=Math.abs(f({'#':x-d})-v),w=Math.max(p||0,m||0)*1e9;return [v,Math.max(Math.abs(v),Number.isFinite(w)?w:0)];};
  }
  const a=go(q.a),b=go(q.b);
  return o=>{
   const [x,u]=a(o),[y,w]=b(o),X=Math.abs(x),Y=Math.abs(y);
   if(q.t==='add'||q.t==='sub')return [q.t==='add'?x+y:x-y,Math.max(u,w)];
   if(q.t==='mul')return [times(x,y),most(Math.max(u*Y,w*X),u,w)];
   if(q.t==='div'){const v=over(x,y);return [v,Y<=blur*w?Infinity:most(Math.max(u/Y,Math.abs(v)*w/Y),u,w)];}
   const v=q.a.t==='sym'&&q.a.n==='e'?exp(y):power(x,y),V=Math.abs(v);return [v,y<0&&X<=blur*u?Infinity:most(V*Math.max(1,X?Y*u/X:0,X?w*Math.abs(Math.log(X)):0),u,w)];
  };
 };
 const f=go(r);return o=>{const [v,m]=f(o);return Number.isNaN(v)?0:Number.isNaN(m)?Infinity:m;};
}
// Expressions whose zeros are the only places where r can be undefined, jump or lose a derivative: {e, open}.
// open means that r itself is undefined where e = 0 (denominator, logarithm), otherwise only the domain or the derivative ends there.
function singular(r,out=[]){
 const fn=(n,...a)=>({t:'fn',n,a}),num=s=>({t:'num',s}),sub=(a,b)=>({t:'sub',a,b}),put=(open,...l)=>out.push(...l.map(e=>({e,open})));
 if(r.t==='div')put(true,r.b);
 if(r.t==='pow'&&!(r.b.t==='num'&&/^\d+$/.test(r.b.s))){
  let k=NaN;try{k=symbols(r.b).size?NaN:build(r.b)({});}catch{/* depends on letters */}
  if(!(symbols(r.a).size===0))put(k<0,r.a);
 }
 if(r.t==='fn'){
  const u=r.a[0],n=r.n;
  if(['ln','log','log2','coth'].includes(n))put(true,...r.a);
  if(['sqrt','abs','sgn','cbrt'].includes(n))put(false,u);
  if(n==='log'&&r.a[1])put(true,sub(u,num('1')));
  if(n==='root')put(false,r.a[1]);
  if(n==='tan'||n==='sec')put(true,fn('cos',u));
  if(n==='cot'||n==='csc')put(true,fn('sin',u));
  if(['asin','acos','atanh','acosh'].includes(n))put(n==='atanh',sub(u,num('1')),{t:'add',a:u,b:num('1')});
  if(n==='floor'||n==='ceil')put(false,fn('sin',{t:'mul',a:{t:'sym',n:'π'},b:u}));
  if(n==='min'||n==='max')for(let i=1;i<r.a.length;i++)put(false,sub(u,r.a[i]));
 }
 if(r.t==='ako')for(const q of r.c)for(let i=1;i<q.c.a.length;i++)put(false,sub(q.c.a[i-1],q.c.a[i]));
 for(const q of kids(r))singular(q,out);
 return out;
}
// ---------- symbolic form ----------
// N {n,d,dec} rational · S {s} letter · A {a} sum · M {c,f} coefficient and factors · P {b,e} power · F {n,a} function · C {c,o} cases
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
function Q(n,d=1n,dec=false){
 n=BigInt(n);d=BigInt(d);if(d===0n)throw Error('div0');
 if(d<0n){n=-n;d=-d;}
 const g=gcd(n,d)||1n;n/=g;d/=g;
 if(dec){let r=d;while(r%2n===0n)r/=2n;while(r%5n===0n)r/=5n;if(r>1n)dec=false;}
 return {t:'N',n,d,dec:dec&&d>1n,k:d===1n?String(n):n+'/'+d};
}
const ZERO=Q(0),ONE=Q(1),NEG=Q(-1),HALFQ=Q(1,2);
const qa=(a,b)=>Q(a.n*b.d+b.n*a.d,a.d*b.d,a.dec||b.dec),qm=(a,b)=>Q(a.n*b.n,a.d*b.d,a.dec||b.dec),inv=a=>Q(a.d,a.n,a.dec);
const S=s=>({t:'S',s,k:s}),PI=S('π'),E=S('e');
const isN=(c,v)=>c.t==='N'&&(v===undefined||c.d===1n&&c.n===BigInt(v));
const isInt=c=>c.t==='N'&&c.d===1n;
const big=n=>{const s=n.toString().length;return s>300?null:Number(n);};
function toNum(q){const n=big(q.n),d=big(q.d);if(n!==null&&d!==null)return n/d;const s=BigInt(Math.max(0,q.d.toString().length-250));return Number(q.n/10n**s)/Number(q.d/10n**s);}
const fromText=s=>{const [a,b='']=s.split('.');return Q(BigInt(a+b||0),10n**BigInt(b.length),b.length>0);};
const split=t=>t.t==='M'?[t.c,t.f]:t.t==='N'?[t,[]]:[ONE,[t]];
const joinM=(c,f)=>{
 if(isN(c,0))return ZERO;if(!f.length)return c;
 if(f.length===1&&isN(c,1))return f[0];
 f=[...f].sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0);
 return {t:'M',c,f,k:'('+c.k+'*'+f.map(q=>q.k).join('*')+')'};
};
function add(...list){
 const m=new Map();
 const put=(c,f)=>{const g=joinM(ONE,f),k=f.length?g.k:'';const o=m.get(k);m.set(k,o?[qa(o[0],c),f]:[c,f]);};
 const walk=(t,c)=>{
  if(t.t==='A')return t.a.forEach(q=>walk(q,c));
  const [k,f]=split(t);
  if(f.length===1&&f[0].t==='A')return walk(f[0],qm(c,k));
  put(qm(c,k),f);
 };
 list.forEach(t=>walk(t,ONE));
 // sin² + cos² = 1 and ch² - sh² = 1 with equal remaining factors
 for(const [one,other,sign] of [['sin','cos',1n],['cosh','sinh',-1n]])for(const [k,[c,f]] of [...m]){
  const i=f.findIndex(q=>q.t==='P'&&q.b.t==='F'&&q.b.n===one&&isN(q.e,2));
  if(i<0||!m.has(k)||isN(m.get(k)[0],0))continue;
  const rest=f.filter((_,j)=>j!==i),twin=joinM(ONE,[...rest,pow(fn(other,f[i].b.a[0]),Q(2))]).k,w=m.get(twin);
  if(w&&w[0].n===sign*c.n&&w[0].d===c.d){m.delete(k);m.delete(twin);put(c,rest);}
 }
 const a=[...m.values()].filter(q=>!isN(q[0],0)).map(q=>joinM(...q)).sort((p,q)=>p.k<q.k?-1:1);
 return !a.length?ZERO:a.length===1?a[0]:{t:'A',a,k:'('+a.map(q=>q.k).join('+')+')'};
}
function mul(...list){
 let c=ONE,again=false;const m=new Map();
 const walk=t=>{
  if(t.t==='N'){c=qm(c,t);return;}
  if(t.t==='M'){c=qm(c,t.c);t.f.forEach(walk);return;}
  const [b,e]=t.t==='P'?[t.b,t.e]:[t,ONE],o=m.get(b.k);
  if(o)again=true;
  m.set(b.k,[b,o?add(o[1],e):e]);
 };
 list.forEach(walk);
 if(isN(c,0))return ZERO;
 let moved=false;
 const f=[...m.values()].map(([b,e])=>{const q=isN(e,1)?b:again?pow(b,e):P(b,e);moved||=(q.t==='P'?q.b.k:q.k)!==b.k&&!isN(q,1);return q;});
 return again&&moved?mul(c,...f):joinM(c,f.filter(q=>!isN(q,1)));
}
const sub=(a,b)=>add(a,mul(NEG,b)),div=(a,b)=>mul(a,pow(b,NEG));
const P=(b,e)=>({t:'P',b,e,k:b.k+'^'+e.k});
// n^(p/q) as k·r^(p/q): square and cube factors come out, 1/√2 becomes √2/2
function rationalPower(b,e){
 if(isInt(e)){
  if(b.n===0n)return e.n>0n?ZERO:P(b,e);
  const size=(b.n.toString().length+b.d.toString().length)*Math.abs(Number(e.n));
  if(size>2500)return P(b,e);
  const k=e.n<0n?-e.n:e.n,r=Q(b.n**k,b.d**k,b.dec);return e.n<0n?inv(r):r;
 }
 if(b.n<=0n||isN(b,1))return b.n<0n?P(b,e):b;
 const whole=(e.n>=0n?e.n:e.n-e.d+1n)/e.d,rest=qa(e,Q(-whole));
 let out=whole?rationalPower(b,Q(whole)):ONE;
 if(rest.d>6n||rest.n!==1n||b.n>10n**12n||b.d>10n**12n)return mul0(out,P(b,rest));
 const q=rest.d;let n=b.n*b.d**(q-1n),k=1n;out=qm(out,Q(1,b.d));
 for(let f=2n;f<2000n&&f**q<=n;f++)while(n%f**q===0n){n/=f**q;k*=f;}
 const w=BigInt(Math.round(Math.pow(Number(n),1/Number(q))));if(w>1n&&w**q===n){k*=w;n=1n;}
 out=qm(out,Q(k));
 return n===1n?out:mul0(out,P(Q(n),rest));
}
const mul0=(c,p)=>c.t==='N'?joinM(c,[p]):P(c,p);
function pow(b,e){
 if(isN(e,0))return ONE;if(isN(e,1))return b;
 if(b.t==='N'&&e.t==='N')return rationalPower(b,e);
 if(isN(b,1))return ONE;
 if(isInt(e)&&b.t==='M')return mul(pow(b.c,e),...b.f.map(q=>pow(q,e)));
 if(b.t==='M'&&e.t==='N'&&b.c.n>0n&&!isN(b.c,1))return mul(pow(b.c,e),pow(joinM(ONE,b.f),e));
 if(b.t==='P'&&e.t==='N'&&b.e.t==='N'&&(isInt(e)||!isInt(b.e)))return pow(b.b,qm(b.e,e));
 if(b.t==='P'&&isInt(e))return pow(b.b,mul(b.e,e));
 if(b.t==='F'&&b.n==='abs'&&isInt(e)&&e.n%2n===0n)return pow(b.a[0],e);
 if(b.t==='S'&&b.s==='e'){const [c,f]=split(e);if(f.length===1&&f[0].t==='F'&&f[0].n==='ln')return pow(f[0].a[0],c);}
 return P(b,e);
}
const negative=c=>c.t==='N'?c.n<0n:c.t==='M'?c.c.n<0n:c.t==='A'&&c.a.every(negative);
// sin and cos of kπ/12 multiples that students know exactly
function trig(n,u){
 const [c,f]=split(u);
 if(!isN(u,0)&&!(f.length===1&&f[0]===PI||f.length===1&&f[0].k==='π'))return null;
 const t=isN(u,0)?ZERO:c;if(12n%t.d!==0n||t.d>6n)return null;
 let k=Number(((t.n*12n/t.d)%24n+24n)%24n);if(n==='sin')k=(k-6+24)%24;
 const s=k>6&&k<18?-1:1;let h=k>12?24-k:k;if(h>6)h=12-h;
 const v={0:ONE,2:mul(HALFQ,pow(Q(3),HALFQ)),3:mul(HALFQ,pow(Q(2),HALFQ)),4:HALFQ,6:ZERO}[h];
 return v?mul(Q(s),v):null;
}
const ARC={asin:{0:ZERO,1:Q(1,2),'1/2':Q(1,6)},acos:{0:Q(1,2),1:ZERO,'1/2':Q(1,3),'-1':ONE,'-1/2':Q(2,3)},atan:{0:ZERO,1:Q(1,4)}};
const ODD=new Set(['sin','tan','cot','asin','atan','sinh','tanh','coth','asinh','atanh','cbrt','sgn']);
function fn(n,...a){
 const u=a[0],F=(m,...q)=>({t:'F',n:m,a:q,k:m+'['+q.map(x=>x.k).join(',')+']'});
 if(n==='min'||n==='max')return a.every(q=>q.t==='N')?a.reduce((p,q)=>(toNum(p)<toNum(q))===(n==='min')?p:q):F(n,...a);
 if(n==='sin'||n==='cos'){const v=trig(n,u);if(v)return v;}
 if(n==='tan'||n==='cot'){const s=trig('sin',u),c=trig('cos',u);if(s&&c&&!isN(n==='tan'?c:s,0))return n==='tan'?div(s,c):div(c,s);}
 if(ARC[n]&&u.t==='N'&&ARC[n][u.k])return mul(ARC[n][u.k],PI);
 if(n==='ln'){if(isN(u,1))return ZERO;if(u.k==='e')return ONE;if(u.t==='P'&&u.b.k==='e')return u.e;if(u.t==='N'&&u.n===1n&&u.d>1n)return mul(NEG,F('ln',Q(u.d)));}
 if(isN(u,0)&&(ODD.has(n)&&n!=='cot'&&n!=='coth'||n==='abs'))return ZERO;
 if(isN(u,0)&&n==='cosh')return ONE;
 if(u.t==='N'){
  if(n==='abs')return u.n<0n?qm(u,NEG):u;
  if(n==='sgn')return Q(u.n>0n?1:-1);
  if(n==='floor'||n==='ceil'){const v=(u.n-((u.n%u.d+u.d)%u.d))/u.d;return Q(n==='floor'||isInt(u)?v:v+1n);}
  if(n==='cbrt'&&u.n>0n){const v=rationalPower(u,Q(1,3));if(v.t==='N')return v;}
 }
 if(negative(u)){
  const v=add(mul(NEG,u)); // add() spreads the sign over a sum
  if(ODD.has(n))return mul(NEG,fn(n,v));
  if(n==='cos'||n==='cosh'||n==='abs')return fn(n,v);
 }
 return F(n,...a);
}
const cases=(c,o)=>({t:'C',c,o,k:'{'+c.map(q=>q.c.o.join('')+q.c.a.map(x=>x.k).join(',')+':'+q.v.k).join(';')+(o?'|'+o.k:'')+'}'});
function symbolic(r){
 const s=symbolic;
 switch(r.t){
  case 'num':return fromText(r.s);
  case 'sym':return S(r.n);
  case 'par':case 'mask':return s(r.a);
  case 'call':return s(r.b);
  case 'neg':return mul(NEG,s(r.a));
  case 'add':return add(s(r.a),s(r.b));
  case 'sub':return sub(s(r.a),s(r.b));
  case 'mul':return mul(s(r.a),s(r.b));
  case 'div':{const b=s(r.b);if(isN(b,0))fail('Dijeljenje nulom.');return div(s(r.a),b);}
  case 'pow':return pow(s(r.a),s(r.b));
  case 'ako':{ // conditions between plain numbers are decided at once
   const list=[],known=q=>q.a.every(v=>v.t==='N')?all(q.o,q.a.map(toNum)):null;let other=r.b;
   for(const q of r.c){const c={o:q.c.o,a:q.c.a.map(s)},k=known(c);if(k===false)continue;if(k){other=q.v;break;}list.push({c,v:s(q.v)});}
   return list.length||!other?cases(list.length?list:r.c.map(q=>({c:{o:q.c.o,a:q.c.a.map(s)},v:s(q.v)})),other&&s(other)):s(other);
  }
 }
 const [u,w]=r.a.map(s),ln=x=>fn('ln',x);
 switch(r.n){
  case 'exp':return pow(E,u);
  case 'sqrt':return pow(u,HALFQ);
  case 'log':return w?div(ln(w),ln(u)):div(ln(u),ln(Q(10)));
  case 'log2':return div(ln(u),ln(Q(2)));
  case 'sec':return pow(fn('cos',u),NEG);
  case 'csc':return pow(fn('sin',u),NEG);
  case 'coth':return div(fn('cosh',u),fn('sinh',u));
  case 'acot':return sub(mul(HALFQ,PI),fn('atan',u));
  case 'root':return isN(u,3)?fn('cbrt',w):isInt(u)&&u.n%2n!==0n?fn('root',u,w):pow(w,pow(u,NEG));
  default:return fn(r.n,...r.a.map(s));
 }
}
const parts=c=>c.t==='A'?c.a:c.t==='M'?c.f:c.t==='P'?[c.b,c.e]:c.t==='F'?c.a:c.t==='C'?[...c.c.flatMap(q=>[...q.c.a,q.v]),...(c.o?[c.o]:[])]:[];
const has=(c,x)=>c.t==='S'?c.s===x:parts(c).some(q=>has(q,x));
function diff(c,x){
 if(!has(c,x))return ZERO;
 const d=q=>diff(q,x),two=Q(2);
 switch(c.t){
  case 'S':return ONE;
  case 'A':return add(...c.a.map(d));
  case 'M':return mul(c.c,add(...c.f.map((q,i)=>mul(d(q),...c.f.filter((_,j)=>j!==i)))));
  case 'P':
   if(!has(c.e,x))return mul(c.e,pow(c.b,add(c.e,NEG)),d(c.b));
   if(!has(c.b,x))return mul(c,fn('ln',c.b),d(c.e));
   return mul(c,add(mul(d(c.e),fn('ln',c.b)),mul(c.e,d(c.b),pow(c.b,NEG))));
  case 'C':return cases(c.c.map(q=>({c:q.c,v:d(q.v)})),c.o&&d(c.o));
 }
 if(c.n==='min'||c.n==='max'){
  const [u,...w]=c.a;if(!w.length)return d(u);
  const v=w.length>1?fn(c.n,...w):w[0];return cases([{c:{o:[c.n==='min'?'<':'>'],a:[u,v]},v:d(u)}],d(v));
 }
 const u=c.a.at(-1),sq=pow(u,two),one=(k,e)=>pow(add(ONE,mul(Q(k),sq)),e),half=Q(-1,2);
 const D={sin:()=>fn('cos',u),cos:()=>mul(NEG,fn('sin',u)),tan:()=>pow(fn('cos',u),Q(-2)),cot:()=>mul(NEG,pow(fn('sin',u),Q(-2))),
  asin:()=>one(-1,half),acos:()=>mul(NEG,one(-1,half)),atan:()=>one(1,NEG),
  sinh:()=>fn('cosh',u),cosh:()=>fn('sinh',u),tanh:()=>pow(fn('cosh',u),Q(-2)),
  asinh:()=>one(1,half),acosh:()=>pow(add(sq,NEG),half),atanh:()=>one(-1,NEG),ln:()=>pow(u,NEG),
  abs:()=>mul(u,pow(c,NEG)),cbrt:()=>mul(Q(1,3),pow(c,Q(-2))),root:()=>mul(pow(c.a[0],NEG),c,pow(u,NEG)),
  sgn:()=>ZERO,floor:()=>ZERO,ceil:()=>ZERO}[c.n];
 return mul(D(),d(u));
}
// ---------- simplification: the shortest of several equal forms ----------
const size=c=>c.t==='N'?c.d>1n&&!c.dec?1.5:1:c.t==='S'?1:c.t==='A'?c.a.reduce((s,q)=>s+size(q)+1,-1):c.t==='M'?c.f.reduce((s,q)=>s+size(q),isN(c.c,1)?0:isN(c.c,-1)?.5:size(c.c)):c.t==='P'?size(c.b)+(isInt(c.e)?.6:size(c.e))+.4:1.5+parts(c).reduce((s,q)=>s+size(q),0);
const rebuild=(c,f)=>c.t==='A'?add(...c.a.map(f)):c.t==='M'?mul(c.c,...c.f.map(f)):c.t==='P'?pow(f(c.b),f(c.e)):c.t==='F'?fn(c.n,...c.a.map(f)):c.t==='C'?cases(c.c.map(q=>({c:{o:q.c.o,a:q.c.a.map(f)},v:f(q.v)})),c.o&&f(c.o)):c;
function expand(c){
 c=rebuild(c,expand);
 if(c.t==='P'&&c.b.t==='A'&&isInt(c.e)&&c.e.n>1n&&c.e.n<=8n&&c.b.a.length**Number(c.e.n)<=2000){let r=c.b;for(let i=1n;i<c.e.n;i++)r=distribute(r,c.b);return r;}
 if(c.t!=='M'||!c.f.some(q=>q.t==='A'))return c;
 return c.f.reduce((r,q)=>distribute(r,q),c.c);
}
const terms=c=>c.t==='A'?c.a:[c];
const distribute=(a,b)=>terms(a).length*terms(b).length>600?mul(a,b):add(...terms(a).flatMap(p=>terms(b).map(q=>mul(p,q))));
// coefficients of a polynomial in x with rational coefficients (lowest first), otherwise null
function poly(c,x){
 const out=[];
 for(const t of terms(c)){
  const [k,f]=split(t);let e=0;
  if(f.length>1)return null;
  if(f.length){const [b,p]=f[0].t==='P'?[f[0].b,f[0].e]:[f[0],ONE];if(b.k!==x||!isInt(p)||p.n<0n||p.n>60n)return null;e=Number(p.n);}
  out[e]=k;
 }
 return Array.from(out,q=>q||ZERO);
}
const fromPoly=(p,x)=>add(...p.map((c,i)=>mul(c,pow(S(x),Q(i)))));
function divide(a,b){ // exact quotient or null
 a=[...a];const out=[];
 for(let i=a.length-b.length;i>=0;i--){const q=qm(a[i+b.length-1],inv(b.at(-1)));out[i]=q;b.forEach((c,j)=>{a[i+j]=qa(a[i+j],qm(qm(q,c),NEG));});}
 return out.length&&a.every(q=>isN(q,0))?out:null;
}
function common(c){ // x·eˣ + eˣ → eˣ(x + 1)
 if(c.t!=='A')return c;
 const list=c.a.map(split),base=new Map();
 for(const q of list[0][1]){const [b,e]=q.t==='P'?[q.b,q.e]:[q,ONE];base.set(b.k,[b,e]);}
 for(const [,f] of list)for(const [k,[b,e]] of base){
  const q=f.find(y=>(y.t==='P'?y.b.k:y.k)===k),w=q&&(q.t==='P'?q.e:ONE);
  if(!w)base.delete(k);
  else if(w.k!==e.k){if(w.t==='N'&&e.t==='N')base.set(k,[b,toNum(w)<toNum(e)?w:e]);else base.delete(k);}
 }
 const n=list.reduce((g,q)=>gcd(g,q[0].n),0n),d=list.reduce((g,q)=>g*q[0].d/gcd(g,q[0].d),1n);
 const out=[...(list.some(q=>q[0].dec)?[]:[Q(list.every(q=>q[0].n<0n)?-n:n,d)]),...[...base.values()].map(q=>pow(...q))];
 return out.length?mul(...out,add(...c.a.map(q=>mul(q,...out.map(o=>pow(o,NEG)))))):c;
}
function together(c,x){
 const t=terms(c).map(q=>{const [k,f]=split(q);return {k,up:f.filter(y=>!(y.t==='P'&&y.e.t==='N'&&y.e.n<0n)),down:f.filter(y=>y.t==='P'&&y.e.t==='N'&&y.e.n<0n)};});
 const den=new Map();
 for(const q of t)for(const y of q.down){const e=qm(y.e,NEG),o=den.get(y.b.k);if(!o||toNum(o[1])<toNum(e))den.set(y.b.k,[y.b,e]);}
 if(!den.size)return c;
 let up=expand(add(...t.map(q=>mul(q.k,...q.up,...[...den.values()].map(([b,e])=>{const y=q.down.find(z=>z.b.k===b.k);return pow(b,y?add(e,y.e):e);})))));
 for(const o of den.values()){
  const q=poly(o[0],x);if(!q||q.length<2)continue;
  while(toNum(o[1])>=1){const p=poly(up,x),r=p&&!isN(up,0)&&divide(p,q);if(!r)break;up=fromPoly(r,x);o[1]=qa(o[1],NEG);}
 }
 const best=[up,common(up)].sort((a,b)=>size(a)-size(b))[0];
 return mul(best,...[...den.values()].map(([b,e])=>pow(b,qm(e,NEG))));
}
// fractions inside fractions: 1/(1 + 1/x²) → x²/(x² + 1)
const flatten=(c,x)=>{const q=rebuild(c,y=>flatten(y,x));return q.t==='A'?together(q,x):q;};
function simplify(c,x='x'){
 for(let i=0;i<4;i++){
  const forms=[c,common(c)];
  if(size(c)<700){const e=expand(c);forms.push(e,common(e),together(c,x),together(e,x),together(flatten(c,x),x));}
  const best=forms.reduce((a,b)=>size(b)<size(a)-1e-9?b:a);
  if(best===c)break;c=best;
 }
 return c;
}
// n-th derivative: {sym, raw}
function derivative(r,x='x',n=1){
 let c=symbolic(r);
 for(let i=0;i<n;i++){c=simplify(diff(c,x),x);if(size(c)>4000)fail('Derivacija je preduga za prikaz.');}
 return {sym:c,raw:toRaw(c)};
}
// ---------- antiderivative ----------
// Table of basic integrals, substitution and integration by parts; null when no rule applies. The result is checked by
// differentiating it, so a wrong rule can never reach the student.
// ln|u|, without the bars when u is a sum of even powers with positive coefficients
const even=q=>q.t==='N'?q.n>0n:q.t==='M'?q.c.n>0n&&q.f.every(even):q.t==='P'&&(isInt(q.e)&&q.e.n%2n===0n||q.b.k==='e');
const logAbs=u=>fn('ln',(u.t==='A'?u.a:[u]).every(even)?u:fn('abs',u));
function outer(q,x){ // pairs [inner function u, antiderivative of the outer function as a function of u]
 const list=[],o=basic(q,x);if(o)list.push(o);
 const b=q.t==='P'&&!has(q.e,x)?q.b:q.t==='P'?null:q,e=q.t==='P'?q.e:ONE;
 if(b&&!(o&&o[0]===b))list.push([b,isN(e,-1)?logAbs(b):mul(pow(add(e,ONE),NEG),pow(b,add(e,ONE)))]);
 return list;
}
function basic(q,x){
 const L=logAbs,two=Q(2);
 if(q.t==='F'&&q.a.length===1){
  const u=q.a[0],T={sin:()=>mul(NEG,fn('cos',u)),cos:()=>fn('sin',u),tan:()=>mul(NEG,L(fn('cos',u))),cot:()=>L(fn('sin',u)),sinh:()=>fn('cosh',u),cosh:()=>fn('sinh',u),tanh:()=>fn('ln',fn('cosh',u)),abs:()=>mul(HALFQ,u,q),cbrt:()=>mul(Q(3,4),u,q),
   ln:()=>add(mul(u,q),mul(NEG,u)),atan:()=>add(mul(u,q),mul(Q(-1,2),fn('ln',add(ONE,pow(u,two))))),asin:()=>add(mul(u,q),pow(sub(ONE,pow(u,two)),HALFQ)),acos:()=>add(mul(u,q),mul(NEG,pow(sub(ONE,pow(u,two)),HALFQ)))}[q.n];
  return T?[u,T()]:null;
 }
 if(q.t!=='P')return q.k===x?[q,mul(HALFQ,pow(q,two))]:null;
 if(!has(q.b,x))return [q.e,mul(q,pow(fn('ln',q.b),NEG))];
 if(has(q.e,x))return null;
 const b=q.b,u=b.t==='F'?b.a[0]:null;
 if(u&&isN(q.e,2)&&(b.n==='sin'||b.n==='cos'))return [u,add(mul(HALFQ,u),mul(Q(b.n==='sin'?-1:1,4),fn('sin',mul(two,u))))];
 if(u&&isN(q.e,-2)&&b.n==='cos')return [u,fn('tan',u)];
 if(u&&isN(q.e,-2)&&b.n==='sin')return [u,mul(NEG,fn('cot',u))];
 return [b,isN(q.e,-1)?L(b):mul(pow(add(q.e,ONE),NEG),pow(b,add(q.e,ONE)))];
}
function quadratic(q,x){ // powers -1, -1/2 and 1/2 of a·x² + b·x + c, through the complete square a·X² + k
 if(q.t!=='P'||q.e.t!=='N')return null;
 const p=poly(q.b,x);if(!p||p.length!==3)return null;
 const [c0,b,a]=p,X=add(S(x),mul(HALFQ,b,inv(a))),k=qa(c0,qm(qm(b,b),qm(Q(-1,4),inv(a)))),abs=v=>v.n<0n?qm(v,NEG):v,A=abs(a),C=abs(k),up=a.n>0n,L=logAbs;
 if(isN(k,0))return isN(q.e,-1)?mul(NEG,inv(a),pow(X,NEG)):null;
 const r=pow(A,HALFQ),t=expand(mul(X,pow(div(A,C),HALFQ))),w=pow(q.b,HALFQ),log=()=>div(L(add(mul(r,X),w)),r),arc=()=>div(fn('asin',t),r);
 if(isN(q.e,-1)){
  if(up===k.n>0n)return mul(Q(up?1:-1),div(fn('atan',t),pow(mul(A,C),HALFQ)));
  const m=pow(div(C,A),HALFQ);return mul(Q(up?1:-1,2),pow(mul(A,C),Q(-1,2)),L(div(sub(X,m),add(X,m))));
 }
 if(!up&&k.n<0n)return null;
 if(q.e.k==='-1/2')return up?log():arc();
 return q.e.k==='1/2'?add(mul(HALFQ,X,w),mul(HALFQ,k,up?log():arc())):null;
}
function rational(g,x){ // polynomial over a polynomial of degree 1 or 2: division, then ln and the quadratic rule
 const down=g.filter(q=>q.t==='P'&&isInt(q.e)&&q.e.n<0n),up=poly(expand(mul(ONE,...g.filter(q=>!down.includes(q)))),x);
 const den=down.length?poly(expand(mul(ONE,...down.map(q=>pow(q.b,qm(q.e,NEG))))),x):null;
 if(!up||!den||den.length<2||den.length>3||g.length<2)return null;
 const rest=[...up],quot=[];
 for(let i=up.length-den.length;i>=0;i--){const q=qm(rest[i+den.length-1],inv(den.at(-1)));quot[i]=q;den.forEach((c,j)=>{rest[i+j]=qa(rest[i+j],qm(qm(q,c),NEG));});}
 const D=fromPoly(den,x),L=logAbs(D),whole=quot.length?integrate(fromPoly(quot,x),x):ZERO,[b=ZERO,a=ZERO]=rest;
 if(den.length===2)return add(whole,mul(b,inv(den[1]),L));
 const half=qm(a,qm(HALFQ,inv(den[2]))),last=qa(b,qm(NEG,qm(half,den[1])));
 return add(whole,mul(half,L),isN(last,0)?ZERO:mul(last,quadratic(pow(D,NEG),x)));
}
function integrate(c,x,depth=0){
 if(!has(c,x))return mul(c,S(x));
 if(c.t==='A'){const p=c.a.map(q=>integrate(q,x,depth));return p.every(Boolean)?add(...p):null;}
 const [k,f]=split(c),fix=[k,...f.filter(q=>!has(q,x))],g=f.filter(q=>has(q,x)),done=r=>r&&mul(...fix,r);
 if(g.length===1){const q=quadratic(g[0],x);if(q)return done(q);}
 const w=rational(g,x);if(w)return done(w);
 for(const q of g)for(const o of outer(q,x)){ // the other factors are a multiple of u'
  const du=diff(o[0],x);if(isN(du,0))continue;
  const m=simplify(div(mul(ONE,...g.filter(y=>y!==q)),du),x);
  if(!has(m,x))return done(mul(m,o[1]));
 }
 const ex=g.find(q=>q.t==='P'&&q.b.k==='e'),tr=g.find(q=>q.t==='F'&&(q.n==='sin'||q.n==='cos'));
 if(g.length===2&&ex&&tr){ // e^u·sin v and e^u·cos v with linear u and v
  const a=diff(ex.e,x),b=diff(tr.a[0],x),s=fn('sin',tr.a[0]),c=fn('cos',tr.a[0]);
  if(!has(a,x)&&!has(b,x))return done(mul(ex,tr.n==='sin'?add(mul(a,s),mul(NEG,b,c)):add(mul(a,c),mul(b,s)),pow(add(mul(a,a),mul(b,b)),NEG)));
 }
 if(depth<6&&g.length>1){ // by parts: a polynomial times e^u, sin, cos (or ln, arctg times a polynomial)
  const n=q=>{const p=poly(q,x);return p?p.length-1:-1;},pol=g.filter(q=>n(q)>0),rest=mul(ONE,...g.filter(q=>n(q)<=0));
  if(pol.length){
   const p=expand(mul(ONE,...pol)),inverse=rest.t==='F'&&['ln','atan','asin','acos'].includes(rest.n),[u,dv]=inverse?[rest,p]:[p,rest],v=integrate(dv,x,depth+1);
   if(v){const w=integrate(expand(simplify(mul(v,diff(u,x)),x)),x,depth+1);if(w)return done(add(mul(u,v),mul(NEG,w)));}
  }
 }
 const e=expand(c);return e.k!==c.k&&depth<6?integrate(e,x,depth+1):null;
}
function antiderivative(r,x='x'){
 try{
  const c=simplify(symbolic(r),x),F=integrate(c,x);if(!F||size(F)>120)return null;
  const s=toRaw(F.t==='A'&&poly(expand(F),x)?expand(F):simplify(F,x)),f=build(r),g=build(toRaw(diff(symbolic(s),x)));let n=0;
  const free=[...symbols(r)].filter(q=>q!==x);
  for(let i=0;i<24;i++){
   const o={[x]:-5.03+i*.4337};free.forEach((q,j)=>{o[q]=.7+j*.31;});
   const u=f(o),v=g(o);if(!Number.isFinite(u))continue;
   if(!(Math.abs(u-v)<=1e-7*Math.max(1,Math.abs(u))))return null;
   n++;
  }
  return n>2?s:null;
 }catch(e){if(e instanceof MathError||e instanceof RangeError||e.message==='div0')return null;throw e;}
}
// ---------- symbolic form back to a printable tree ----------
const numRaw=q=>{
 const n=q.n<0n?-q.n:q.n;let r;
 if(q.dec){let k=0,d=1n;while(d%q.d!==0n){d*=10n;k++;}const s=String(n*(d/q.d)).padStart(k+1,'0');r={t:'num',s:s.slice(0,-k)+'.'+s.slice(-k)};}
 else r=q.d===1n?{t:'num',s:String(n)}:{t:'div',a:{t:'num',s:String(n)},b:{t:'num',s:String(q.d)}};
 return q.n<0n?{t:'neg',a:r}:r;
};
const degree=t=>{const [,f]=split(t);let d=f.length?.5:0;for(const q of f){const b=q.t==='P'?q.b:q;if(b.k==='x'||b.k==='t')d+=q.t==='P'?q.e.t==='N'?toNum(q.e):0:1;}return d;};
const rank=q=>{const b=q.t==='P'?q.b:q;return b.t==='N'||b.k==='π'?0:b.t==='S'?b.k==='x'?2:b.k==='e'?3:1:b.t==='A'?5:4;};
const chain=(l,t)=>l.reduce((a,b)=>({t,a,b}));
function toRaw(c){
 switch(c.t){
  case 'N':return numRaw(c);
  case 'S':return {t:'sym',n:c.s};
  case 'A':{
   const a=[...c.a].sort((p,q)=>degree(q)-degree(p)||(p.k<q.k?-1:1)),i=a.findIndex(q=>!negative(q));
   if(i>0&&negative(a[0])&&a.length===2)a.unshift(...a.splice(i,1));
   return a.slice(1).reduce((r,q)=>negative(q)?{t:'sub',a:r,b:toRaw(mul(NEG,q))}:{t:'add',a:r,b:toRaw(q)},toRaw(a[0]));
  }
  case 'M':{
   if(c.c.n<0n)return {t:'neg',a:toRaw(joinM(qm(c.c,NEG),c.f))};
   const up=[],down=[];
   for(const q of [...c.f].sort((a,b)=>rank(a)-rank(b)))if(q.t==='P'&&q.e.t==='N'&&q.e.n<0n)down.push(toRaw(pow(q.b,qm(q.e,NEG))));else up.push(toRaw(q));
   if(c.c.dec)up.unshift(numRaw(c.c));
   else{if(c.c.n!==1n)up.unshift({t:'num',s:String(c.c.n)});if(c.c.d!==1n)down.unshift({t:'num',s:String(c.c.d)});}
   const a=up.length?chain(up,'mul'):{t:'num',s:'1'};
   return down.length?{t:'div',a,b:chain(down,'mul')}:a;
  }
  case 'P':
   if(c.e.t==='N'&&c.e.n<0n)return {t:'div',a:{t:'num',s:'1'},b:toRaw(pow(c.b,qm(c.e,NEG)))};
   return c.e.k==='1/2'?{t:'fn',n:'sqrt',a:[toRaw(c.b)]}:{t:'pow',a:toRaw(c.b),b:toRaw(c.e)};
  case 'F':return {t:'fn',n:c.n,a:c.a.map(toRaw)};
  case 'C':return {t:'ako',c:c.c.map(q=>({c:{o:q.c.o,a:q.c.a.map(toRaw)},v:toRaw(q.v)})),b:c.o&&toRaw(c.o)};
 }
}
// ---------- printing ----------
// Layout tree shared by LaTeX, text and the formula view: string | {row} | {frac:[a,b]} | {sup:[a,b]} | {root:a,n} | {box:a,o,c} | {fn} | {cases}
const NAMES={tan:'tg',cot:'ctg',asin:'arcsin',acos:'arccos',atan:'arctg',acot:'arcctg',sinh:'sh',cosh:'ch',tanh:'th',coth:'cth',asinh:'arsh',acosh:'arch',atanh:'arth'};
const PREC={add:1,sub:1,neg:1.5,mul:2,div:2.5,pow:3};
const prec=r=>r.t==='mask'?prec(r.a):r.t==='par'?prec(r.a):PREC[r.t]||4;
const box=(a,o='(',c=')')=>({box:a,o,c});
function layout(r){
 const l=layout,w=(q,p)=>{const v=l(q);return prec(q)<p?box(v):v;};
 switch(r.t){
  case 'num':return {num:r.s};
  case 'sym':return {sym:r.n};
  case 'par':return r.keep?box(l(r.a)):l(r.a);
  case 'mask':return l(r.a);
  case 'neg':return {row:['−',w(r.a,1.9)]};
  case 'add':return {row:[l(r.a),' + ',prec(r.b)===1.5?box(l(r.b)):l(r.b)]};
  case 'sub':return {row:[l(r.a),' − ',w(r.b,1.9)]};
  case 'mul':{
   const a=w(r.a,2),b=w(r.b,2),first=q=>q.row?first(q.row[0]):q.sup?first(q.sup[0]):q,last=q=>q.row?last(q.row.at(-1)):q,f=first(b),e=last(a);
   const wide=f.box&&(e.root||e.sup&&e.sup[1].num===undefined);
   return {row:[a,f.num||f.frac||e.frac?' · ':f.sym&&e.sym||f.fn||f.root||e.fn||e.root||wide?' ':'',b]};
  }
  case 'div':return {frac:[l(r.a),l(r.b)]};
  case 'pow':{
   const b=r.a.t==='par'?r.a.a:r.a,v=l(b);
   if(v.fn&&!v.power&&r.b.t==='num')return {...v,power:l(r.b)};
   return {sup:[prec(b)<4||b.t==='fn'&&b.n==='cbrt'||b.t==='ako'?box(v):v,l(r.b)]};
  }
  case 'call':return {row:[{sym:r.f},"'".repeat(r.d),box(l(r.a))]};
  case 'ako':return {cases:[...r.c.map(q=>[l(q.v),{row:q.c.a.flatMap((x,i)=>i?[' '+q.c.o[i-1]+' ',l(x)]:[l(x)])}]),...(r.b?[[l(r.b),'inače']]:[])]};
 }
 const a=r.a.map(l);
 if(r.n==='sqrt')return {root:a[0]};
 if(r.n==='cbrt')return {root:a[0],n:{num:'3'}};
 if(r.n==='root')return {root:a[1],n:a[0]};
 if(r.n==='abs')return box(a[0],'|','|');
 if(r.n==='exp')return {sup:[{sym:'e'},a[0]]};
 if(r.n==='floor')return box(a[0],'⌊','⌋');
 if(r.n==='ceil')return box(a[0],'⌈','⌉');
 const head=r.n==='log2'?{fn:'log',sub:{num:'2'}}:r.n==='log'&&a[1]?{fn:'log',sub:a[0]}:{fn:NAMES[r.n]||r.n};
 return {fn:head.fn,sub:head.sub,arg:box(r.n==='log'&&a[1]?a[1]:a.length>1?{row:a.flatMap((x,i)=>i?['; ',x]:[x])}:a[0])};
}
const TEXCHAR={'−':'-',' − ':' - ',' · ':' \\cdot ',' ':'\\,','≤':'\\le','≥':'\\ge'};
const TEXGREEK={π:'\\pi',α:'\\alpha',β:'\\beta',γ:'\\gamma',δ:'\\delta',λ:'\\lambda',μ:'\\mu',ω:'\\omega',φ:'\\varphi',θ:'\\theta'};
const TEXBOX={'(':['\\left(','\\right)'],'|':['\\left|','\\right|'],'⌊':['\\lfloor ','\\rfloor '],'⌈':['\\lceil ','\\rceil ']};
function tex(v){
 if(typeof v==='string')return TEXCHAR[v]??v.replace('≤','\\le').replace('≥','\\ge');
 if(v.num!==undefined)return v.num;
 if(v.sym)return TEXGREEK[v.sym]||v.sym;
 if(v.row)return v.row.map(tex).reduce((a,b)=>a+(/\\[a-zA-Z]+$/.test(a)&&/^[a-zA-Z]/.test(b)?' ':'')+b,'');
 if(v.frac)return '\\frac{'+tex(v.frac[0])+'}{'+tex(v.frac[1])+'}';
 if(v.sup)return (v.sup[0].root?'{'+tex(v.sup[0])+'}':tex(v.sup[0]))+'^{'+tex(v.sup[1])+'}';
 if(v.root)return '\\sqrt'+(v.n?'['+tex(v.n)+']':'')+'{'+tex(v.root)+'}';
 if(v.box){const s=tex(v.box);return v.o==='('&&!/\\(frac|sqrt|begin)|\^/.test(s)?'('+s+')':TEXBOX[v.o][0]+s+TEXBOX[v.o][1];}
 if(v.cases)return '\\begin{cases}'+v.cases.map(q=>tex(q[0])+', & '+(q[1]==='inače'?'\\text{inače}':tex(q[1]))).join(' \\\\ ')+'\\end{cases}';
 return (/^(sin|cos|ln|log|arcsin|arccos|min|max|sec|csc)$/.test(v.fn)?'\\'+v.fn:'\\operatorname{'+v.fn+'}')+(v.sub?'_{'+tex(v.sub)+'}':'')+(v.power?'^{'+tex(v.power)+'}':'')+tex(v.arg);
}
const simple=v=>v.num!==undefined||!!v.sym||!!v.box||!!v.fn||!!v.sup&&simple(v.sup[0])||!!v.root;
const raise=s=>s.replace('−','⁻').replace(/\d/g,d=>SUPER[d]);
function text(v){
 if(typeof v==='string')return v;
 if(v.num!==undefined)return v.num.replace('.',',');
 if(v.sym)return v.sym;
 if(v.row)return v.row.map(text).join('');
 if(v.frac){const [a,b]=v.frac,s=text(a);return (a.row&&a.row.some(q=>/^ [+−·] $/.test(q))?'('+s+')':s)+'/'+(simple(b)?text(b):'('+text(b)+')');}
 if(v.sup){const s=text(v.sup[1]),b=v.sup[0],t=b.frac||b.row||b.root?'('+text(b)+')':text(b);return t+(/^−?\d+$/.test(s)?raise(s):simple(v.sup[1])&&!/[\^⁰¹²³⁴-⁹⁻]/.test(s)?'^'+s:'^('+s+')');}
 if(v.root)return (v.n?SUPER[+v.n.num]||'':'')+'√'+(v.root.num!==undefined||v.root.sym?text(v.root):'('+text(v.root)+')');
 if(v.box)return v.o+text(v.box)+v.c;
 if(v.cases)return '{'+v.cases.map(q=>text(q[0])+(q[1]==='inače'?' inače':' za '+text(q[1]))).join('; ')+'}';
 return v.fn+(v.sub?'₍'+text(v.sub)+'₎':'').replace('₍2₎','₂')+(v.power?raise(text(v.power)):'')+text(v.arg);
}
// ---------- Taylor series ----------
// Coefficients of f(x0 + h) up to h^n, exact where possible. The ring is either symbolic constants or ordinary numbers.
const SYM={add,mul,zero:ZERO,one:ONE,q:Q,inv:c=>pow(c,NEG),pow,fn,val:c=>build(toRaw(c))({}),of:c=>c};
const FLOAT={add:(...a)=>a.reduce((x,y)=>x+y,0),mul:(...a)=>a.reduce((x,y)=>x*y,1),zero:0,one:1,q:(n,d=1)=>Number(n)/Number(d),inv:x=>1/x,pow:(x,y)=>Math.pow(x,y),fn:(n,x)=>NUM[n](x),val:x=>x,of:c=>build(toRaw(c))({})};
function series(c,x,x0,n,R){
 const flat=v=>[v,...Array(n).fill(R.zero)],bad=()=>fail('U toj točki funkcija nije definirana ili nema potrebne derivacije.');
 const go=c=>series(c,x,x0,n,R),idx=Array.from({length:n+1},(_,i)=>i);
 const times=(a,b)=>idx.map(k=>R.add(...idx.slice(0,k+1).map(j=>R.mul(a[j],b[k-j]))));
 const sum=(k,from,to,f)=>{const l=[];for(let j=from;j<=to;j++)l.push(f(j));return l.length?R.add(...l):R.zero;};
 const nonzero=a=>{const v=R.val(a[0]);if(!Number.isFinite(v)||Math.abs(v)<1e-13)bad();return v;};
 const exp=u=>{const w=[R.pow(R.of(E),u[0])];for(let k=1;k<=n;k++)w[k]=R.mul(R.q(1,k),sum(k,1,k,j=>R.mul(R.q(j),u[j],w[k-j])));return w;};
 const power=(u,r,first)=>{nonzero(u);const w=[first??R.pow(u[0],r)],i=R.inv(u[0]);for(let k=1;k<=n;k++)w[k]=R.mul(R.q(1,k),i,sum(k,1,k,j=>R.mul(R.add(R.mul(r,R.q(j)),R.q(j-k)),u[j],w[k-j])));return w;};
 const integral=(first,u,g)=>{const du=idx.map(k=>k<n?R.mul(R.q(k+1),u[k+1]):R.zero),p=times(du,g);return idx.map(k=>k?R.mul(R.q(1,k),p[k-1]):first);};
 const pair=(u,a,b,s)=>{const p=[R.fn(a,u[0])],q=[R.fn(b,u[0])];for(let k=1;k<=n;k++){p[k]=R.mul(R.q(1,k),sum(k,1,k,j=>R.mul(R.q(j),u[j],q[k-j])));q[k]=R.mul(R.q(s,k),sum(k,1,k,j=>R.mul(R.q(j),u[j],p[k-j])));}return [p,q];};
 const plus=(k,u,s)=>{const v=times(u,u).map(q=>R.mul(R.q(s),q));v[0]=R.add(R.q(k),v[0]);return v;};
 if(!has(c,x))return flat(R.of(c));
 if(c.t==='S')return idx.map(k=>k===0?R.of(x0):k===1?R.one:R.zero);
 if(c.t==='A')return c.a.map(go).reduce((a,b)=>a.map((q,i)=>R.add(q,b[i])));
 if(c.t==='M')return c.f.map(go).reduce(times,flat(R.of(c.c)));
 if(c.t==='P'){
  if(has(c.e,x)){const e=go(c.e);if(c.b.k==='e')return exp(e);return exp(times(e,go(fn('ln',c.b))));}
  const u=go(c.b);
  if(isInt(c.e)&&c.e.n>0n&&c.e.n<=60n){let r=u;for(let i=1n;i<c.e.n;i++)r=times(r,u);return r;}
  if(nonzero(u)<0&&!isInt(c.e))bad();
  return power(u,R.of(c.e));
 }
 const at=q=>R.val(series(q,x,x0,0,FLOAT)[0]);
 if(c.t==='C'){
  for(const q of c.c){const v=q.c.a.map(y=>series(y,x,x0,0,FLOAT)[0]);if(v.some((y,i)=>i&&Math.abs(y-v[i-1])<1e-12))fail('Točka je na granici dvaju pravila funkcije.');if(all(q.c.o,v))return go(q.v);}
  return c.o?go(c.o):bad();
 }
 if(c.n==='min'||c.n==='max'){const v=c.a.map(y=>FLOAT.val(series(y,x,x0,0,FLOAT)[0])),m=Math[c.n](...v);if(v.filter(y=>Math.abs(y-m)<1e-12).length>1)bad();return go(c.a[v.indexOf(m)]);}
 const u=go(c.a.at(-1)),v=R.val(u[0]);if(!Number.isFinite(v))bad();
 switch(c.n){
  case 'sin':return pair(u,'sin','cos',-1)[0];
  case 'cos':return pair(u,'sin','cos',-1)[1];
  case 'sinh':return pair(u,'sinh','cosh',1)[0];
  case 'cosh':return pair(u,'sinh','cosh',1)[1];
  case 'tan':{const [s,k]=pair(u,'sin','cos',-1);return times(s,power(k,R.q(-1)));}
  case 'cot':{const [s,k]=pair(u,'sin','cos',-1);return times(k,power(s,R.q(-1)));}
  case 'tanh':{const [s,k]=pair(u,'sinh','cosh',1);return times(s,power(k,R.q(-1)));}
  case 'ln':{if(nonzero(u)<0)bad();return integral(R.fn('ln',u[0]),u,power(u,R.q(-1)));}
  case 'asin':case 'acos':{const g=plus(1,u,-1);if(nonzero(g)<0)bad();const w=power(g,R.q(-1,2)),s=c.n==='asin'?1:-1;return integral(R.fn(c.n,u[0]),u,w.map(q=>R.mul(R.q(s),q)));}
  case 'atan':return integral(R.fn('atan',u[0]),u,power(plus(1,u,1),R.q(-1)));
  case 'asinh':return integral(R.fn('asinh',u[0]),u,power(plus(1,u,1),R.q(-1,2)));
  case 'acosh':{if(v<=1)bad();return integral(R.fn('acosh',u[0]),u,power(plus(-1,u,1),R.q(-1,2)));}
  case 'atanh':{const g=plus(1,u,-1);if(nonzero(g)<0)bad();return integral(R.fn('atanh',u[0]),u,power(g,R.q(-1)));}
  case 'cbrt':return power(u,R.q(1,3),R.fn('cbrt',u[0]));
  case 'root':return series(mul(fn('sgn',v<0?NEG:ONE),pow(mul(v<0?NEG:ONE,c.a[1]),pow(c.a[0],NEG))),x,x0,n,R);
  case 'abs':nonzero(u);return u.map(q=>R.mul(R.q(v<0?-1:1),q));
  case 'sgn':nonzero(u);return flat(R.q(v<0?-1:1));
 }
 if(Math.abs(v-Math.round(v))<1e-9)bad();
 return flat(R.q(c.n==='floor'?Math.floor(v):Math.ceil(v)));
}
// {coef: numbers, exact: raw trees or null, raw: polynomial tree in x}. x0 is a raw tree without x; values fixes free letters.
function taylor(r,x0,n,values={}){
 const bind=q=>Object.entries(values).reduce((t,[k,v])=>k==='x'?t:substitute(t,k,literal(v)),q);
 const c=symbolic(bind(r)),a=symbolic(bind(x0));
 const coef=series(c,'x',a,n,FLOAT);
 if(coef.some(q=>!Number.isFinite(q)))fail('U toj točki funkcija nije definirana ili nema potrebne derivacije.');
 let exact=null;
 try{exact=series(c,'x',a,n,SYM).map(q=>simplify(q));if(exact.some(q=>size(q)>14||has(q,'x')))exact=null;}catch(e){if(!(e instanceof MathError||e instanceof RangeError))throw e;}
 // the exact form must agree with the numeric one
 if(exact&&exact.some((q,i)=>!(Math.abs(SYM.val(q)-coef[i])<=1e-7*Math.max(1,Math.abs(coef[i])))))exact=null;
 const step=isN(a,0)?S('x'):add(S('x'),mul(NEG,a));
 const list=(exact||coef.map(v=>symbolic(literal(+v.toPrecision(6))))).map((q,i)=>({q,i})).filter(o=>!isN(o.q,0));
 const raw=list.length?list.map(({q,i})=>{
  const m=negative(q)?mul(NEG,q):q,h=toRaw(step),p=i?i>1?{t:'pow',a:h,b:{t:'num',s:String(i)}}:h:null;
  if(!p)return [negative(q),toRaw(m)];
  if(i===1&&isN(m,1)&&step.t==='A')return [negative(q),{t:'par',a:p,keep:true}];
  const [k,f]=split(m),up=[...(k.n!==1n||k.dec?[k.dec?numRaw(k):{t:'num',s:String(k.n)}]:[]),...(f.length?[toRaw(joinM(ONE,f))]:[]),p];
  return [negative(q),k.d===1n||k.dec?chain(up,'mul'):{t:'div',a:chain(up,'mul'),b:{t:'num',s:String(k.d)}}];
 }).reduce((s,[neg,q])=>!s?neg?{t:'neg',a:q}:q:{t:neg?'sub':'add',a:s,b:q},null):{t:'num',s:'0'};
 return {coef,exact:exact&&exact.map(toRaw),raw};
}
// A JavaScript number as a tree; exact decimal value of its shortest notation.
function literal(v){
 if(!Number.isFinite(v))fail('Vrijednost nije broj.');
 const [m,e='0']=String(Math.abs(v)).split('e'),[a,b='']=m.split('.');let s;
 if(+e>=0)s=a+b.padEnd(+e,'0').slice(0,+e)+(b.length>+e?'.'+b.slice(+e):'');
 else s='0.'+'0'.repeat(-e-1)+a+b;
 const r={t:'num',s};return v<0?{t:'neg',a:r}:r;
}
// Exact value of an expression without letters, short enough to show; otherwise null.
function exact(r){try{const c=simplify(symbolic(r));return size(c)<=9&&!c.k.includes('{')&&!symbols(toRaw(c)).size?toRaw(c):null;}catch{return null;}}
const latex=r=>tex(layout(r)),plain=r=>text(layout(r));
return {MathError,parse,symbols,substitute,compile,scale,singular,symbolic,simplify,diff,derivative,antiderivative,toRaw,layout,latex,plain,taylor,literal,exact,poly:r=>{const p=poly(expand(symbolic(r)),'x');return p&&p.map(toNum);},FUNCTIONS:FN};
},Izraz14=Izraz14Core();
if(typeof module!=='undefined')module.exports=Izraz14;
