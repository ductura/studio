'use strict';
// Matrices with exact fractions (BigInt): sum, product, determinant, inverse, rank, elimination with every step and
// linear systems. Entries are fractions {n,d}. Pure functions, no DOM.
const Matrice14Core=()=>{
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const F=(n,d=1n)=>{n=BigInt(n);d=BigInt(d);if(d<0n){n=-n;d=-d;}const g=gcd(n,d)||1n;return {n:n/g,d:d/g};};
const ZERO=F(0),ONE=F(1);
const add=(a,b)=>F(a.n*b.d+b.n*a.d,a.d*b.d),mul=(a,b)=>F(a.n*b.n,a.d*b.d),neg=a=>({n:-a.n,d:a.d}),inv=a=>F(a.d,a.n),sub=(a,b)=>add(a,neg(b));
const is=(a,v)=>a.d===1n&&a.n===BigInt(v);
class MatrixError extends Error{}
const fail=m=>{throw new MatrixError(m);};
// "3", "-2/5", "0,25", "-1.5"
function number(text){
 const m=/^([+\-−–]?)\s*(\d{1,12})(?:[.,](\d{1,9}))?(?:\s*\/\s*([-−–]?)(\d{1,12})(?:[.,](\d{1,9}))?)?$/.exec(String(text).trim());
 if(!m)fail(String(text).trim()?'„'+String(text).trim().slice(0,20)+'” nije broj. Upiši cijeli broj, razlomak (3/4) ili decimalni broj (0,75).':'Prazno polje. Upiši broj, na primjer 0.');
 const part=(a,b='')=>F(BigInt(a+b),10n**BigInt(b.length));let v=part(m[2],m[3]);
 if(m[5]){const d=part(m[5],m[6]);if(d.n===0n)fail('Nazivnik ne može biti 0.');v=mul(v,inv(d));if(m[4])v=neg(v);}
 return m[1]&&m[1]!=='+'?neg(v):v;
}
const parse=rows=>rows.map((r,i)=>r.map((c,j)=>{try{return number(c);}catch(e){if(e instanceof MatrixError)e.message='Redak '+(i+1)+', stupac '+(j+1)+': '+e.message;throw e;}}));
const text=a=>(a.n<0n?'−':'')+(a.n<0n?-a.n:a.n)+(a.d===1n?'':'/'+a.d);
const tex=a=>(a.n<0n?'-':'')+(a.d===1n?String(a.n<0n?-a.n:a.n):'\\frac{'+(a.n<0n?-a.n:a.n)+'}{'+a.d+'}');
const value=a=>Number(a.n)/Number(a.d);
const copy=A=>A.map(r=>[...r]),identity=n=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?ONE:ZERO));
const size=A=>A.length+' × '+A[0].length,square=(A,what)=>{if(A.length!==A[0].length)fail(what+' ima samo kvadratna matrica, a ova je '+size(A)+'.');};
function sum(A,B,sign=1){if(A.length!==B.length||A[0].length!==B[0].length)fail('Zbrajati i oduzimati mogu se samo matrice istog oblika. A je '+size(A)+', a B '+size(B)+'.');return A.map((r,i)=>r.map((a,j)=>sign>0?add(a,B[i][j]):sub(a,B[i][j])));}
function product(A,B){
 if(A[0].length!==B.length)fail('Za umnožak AB broj stupaca matrice A mora biti jednak broju redaka matrice B. A je '+size(A)+', a B '+size(B)+'.');
 return A.map(r=>B[0].map((_,j)=>r.reduce((s,a,k)=>add(s,mul(a,B[k][j])),ZERO)));
}
const transpose=A=>A[0].map((_,j)=>A.map(r=>r[j]));
const scale=(k,A)=>A.map(r=>r.map(a=>mul(k,a)));
function power(A,n){square(A,'Potenciju');let r=identity(A.length);for(let i=0;i<n;i++)r=product(r,A);return r;}
// ---------- elimination ----------
const SUB='₀₁₂₃₄₅₆₇₈₉',R=i=>'R'+SUB[i+1],Rx=i=>'R_{'+(i+1)+'}';
// Gaussian elimination on the first `width` columns. full = reduce to the identity form (Gauss-Jordan).
// Every step: {kind:'swap'|'scale'|'add', text, tex, M, row, by}. sign and factor track the change of the determinant.
function eliminate(M,{full=false,width=M[0].length}={}){
 M=copy(M);const steps=[],pivots=[];let r=0,sign=1;
 const push=(kind,row,a,b,extra)=>steps.push({kind,row,text:a,tex:b,M:copy(M),...extra});
 const term=(k,i)=>{const a=k.n<0n?neg(k):k;return [(k.n<0n?' + ':' − ')+(is(a,1)?'':a.d===1n?text(a):'('+text(a)+')')+R(i),(k.n<0n?' + ':' - ')+(is(a,1)?'':tex(a))+Rx(i)];};
 for(let c=0;c<width&&r<M.length;c++){
  let p=M.findIndex((q,i)=>i>=r&&q[c].n!==0n);if(p<0)continue;
  if(p!==r){[M[p],M[r]]=[M[r],M[p]];sign=-sign;push('swap',r,R(r)+' ↔ '+R(p),Rx(r)+' \\leftrightarrow '+Rx(p),{other:p});}
  if(full&&!is(M[r][c],1)){const k=inv(M[r][c]);M[r]=M[r].map(a=>mul(k,a));push('scale',r,R(r)+' → '+(is(k,-1)?'−':k.d===1n?text(k)+' · ':'('+text(k)+') · ')+R(r),Rx(r)+' \\to '+(is(k,-1)?'-':tex(k)+' \\cdot ')+Rx(r),{by:k});}
  for(let i=full?0:r+1;i<M.length;i++){
   if(i===r||M[i][c].n===0n)continue;
   const k=mul(M[i][c],inv(M[r][c])),t=term(k,r);M[i]=M[i].map((a,j)=>sub(a,mul(k,M[r][j])));
   push('add',i,R(i)+' → '+R(i)+t[0],Rx(i)+' \\to '+Rx(i)+t[1],{by:k});
  }
  pivots.push(c);r++;
 }
 return {M,steps,pivots,sign};
}
function determinant(A){
 square(A,'Determinantu');
 const e=eliminate(A),d=e.pivots.length<A.length?ZERO:e.M.reduce((p,r,i)=>mul(p,r[i]),F(e.sign));
 return {value:d,...e};
}
function inverse(A){
 square(A,'Inverznu matricu');
 const n=A.length,I=identity(n),e=eliminate(A.map((r,i)=>[...r,...I[i]]),{full:true,width:n});
 return {...e,value:e.pivots.length<n?null:e.M.map(r=>r.slice(n)),bar:n};
}
const rank=A=>{const e=eliminate(A);return {...e,value:e.pivots.length};};
// Linear system A x = b. kind: 'one', 'many' or 'none'. For 'many': x = x0 + sum t_k v_k, free = columns of the free unknowns.
function solve(A,b){
 const n=A[0].length,e=eliminate(A.map((r,i)=>[...r,b[i]]),{full:true,width:n});
 const bad=e.M.findIndex((r,i)=>i>=e.pivots.length&&r[n].n!==0n),free=Array.from({length:n},(_,j)=>j).filter(j=>!e.pivots.includes(j));
 const out={...e,bar:n,free,rankA:e.pivots.length,rankAb:e.pivots.length+(bad<0?0:1)};
 if(bad>=0)return {...out,kind:'none',bad};
 const x0=Array(n).fill(ZERO);e.pivots.forEach((c,i)=>{x0[c]=e.M[i][n];});
 const basis=free.map(j=>{const v=Array(n).fill(ZERO);v[j]=ONE;e.pivots.forEach((c,i)=>{v[c]=neg(e.M[i][j]);});return v;});
 return {...out,kind:free.length?'many':'one',x:x0,basis};
}
// x₁ = 1 + 2t ... as text or LaTeX lines
function solutionLines(s,latex=false){
 const letter=s.free.length>1?(latex?i=>'t_{'+(i+1)+'}':i=>'t'+SUB[i+1]):()=>'t',f=latex?tex:text,minus=latex?' - ':' − ';
 return s.x.map((x,i)=>{
  let r=x.n||!s.basis.some(v=>v[i].n)?f(x):'';
  s.basis.forEach((v,k)=>{const c=v[i];if(!c.n)return;const a=c.n<0n?neg(c):c,t=(is(a,1)?'':a.d===1n||latex?f(a):'('+f(a)+')')+letter(k);r=r?r+(c.n<0n?minus:' + ')+t:(c.n<0n?minus.trim():'')+t;});
  return (latex?'x_{'+(i+1)+'}':'x'+SUB[i+1])+' = '+r;
 });
}
function latex(A,bar=0){
 const n=A[0].length,body=A.map(r=>r.map(tex).join(' & ')).join(' \\\\ ');
 return bar?'\\left(\\begin{array}{'+'c'.repeat(bar)+'|'+'c'.repeat(n-bar)+'}'+body+'\\end{array}\\right)':'\\begin{pmatrix}'+body+'\\end{pmatrix}';
}
return {MatrixError,F,number,parse,text,tex,value,sum,product,transpose,scale,power,eliminate,determinant,inverse,rank,solve,solutionLines,latex};
},Matrice14=Matrice14Core();
if(typeof module!=='undefined')module.exports=Matrice14;
