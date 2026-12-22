'use strict';
// Studio Tablica: the function library on top of TablJezgra (names and rules as in Excel; test/fixtures/tablica compares them with LibreOffice).
// The distributions come from StatJezgra, the engine of the Statistika studio.
const TablFunkcije=(()=>{
 const J=TablJezgra,F=TablFormat,S=StatJezgra,{ERR,define,num,str,bool,isErr,isGrid,scalar,each,list,numbers,total,round,order,lift,ev,Arr,Area,spend}=J;
 const {abs,sqrt,exp,log,floor,ceil,min,max,trunc,PI}=Math;
 const need=(ok,e=ERR.NUM)=>{if(!ok)throw e;};
 const opt=(a,i,d)=>a[i]===undefined||a[i]===null?d:num(a[i]);
 const values=g=>{const out=[];if(isGrid(g))each(g,v=>out.push(v));else out.push(g);return out;};
 const one=v=>{v=scalar(v);if(isGrid(v))throw ERR.VALUE;if(isErr(v))throw v;return v;};
 const has=(g,e=ERR.NUM)=>{need(g.length,e);return g;};

 // ---------- arithmetic ----------
 const math=f=>[1,1,a=>f(num(a[0]))];
 const ceiling=(v,s,f)=>s===0?0:round(f(round(v/s,9))*s,12);
 const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
 function whole(args){const v=list(args).map(trunc);need(v.every(q=>q>=0));return v;}
 function combin(n,k){n=trunc(n);k=trunc(k);need(n>=0&&k>=0&&k<=n);k=min(k,n-k);let r=1;for(let i=1;i<=k;i++){r=r*(n-k+i)/i;need(r<1e308);}return round(r,0);}// at least doubles each time, so it ends after about 1000 steps
 define({
  ABS:math(abs),SIGN:math(Math.sign),SQRT:math(v=>{need(v>=0);return sqrt(v);}),EXP:math(exp),LN:math(v=>{need(v>0);return log(v);}),LOG10:math(v=>{need(v>0);return Math.log10(v);}),
  LOG:[1,2,a=>{const v=num(a[0]),b=opt(a,1,10);need(v>0&&b>0);need(b!==1,ERR.DIV);return b===10?Math.log10(v):b===2?Math.log2(v):log(v)/log(b);}],
  POWER:[2,2,a=>J.power(num(a[0]),num(a[1]))],INT:math(floor),TRUNC:[1,2,a=>round(num(a[0]),opt(a,1,0),floor)],
  ROUNDUP:[2,2,a=>round(num(a[0]),num(a[1]),ceil)],ROUNDDOWN:[2,2,a=>round(num(a[0]),num(a[1]),floor)],
  MROUND:[2,2,a=>{const v=num(a[0]),s=num(a[1]);need(v*s>=0);return ceiling(v,s,q=>round(q,0));}],
  CEILING:[2,2,a=>{const v=num(a[0]),s=num(a[1]);need(!(v>0&&s<0));return ceiling(v,s,ceil);}],FLOOR:[2,2,a=>{const v=num(a[0]),s=num(a[1]);need(!(v>0&&s<0));need(s!==0||v===0,ERR.DIV);return ceiling(v,s,floor);}],
  'CEILING.MATH':[1,3,a=>{const v=num(a[0]),s=abs(opt(a,1,1));return v<0&&opt(a,2,0)?ceiling(v,s,floor):ceiling(v,s,ceil);}],'FLOOR.MATH':[1,3,a=>{const v=num(a[0]),s=abs(opt(a,1,1));return v<0&&opt(a,2,0)?ceiling(v,s,ceil):ceiling(v,s,floor);}],
  EVEN:math(v=>Math.sign(v)*ceil(abs(v)/2)*2||0),ODD:math(v=>v===0?1:Math.sign(v)*(ceil((abs(v)+1)/2)*2-1)),
  MOD:[2,2,a=>{const v=num(a[0]),d=num(a[1]);need(d!==0,ERR.DIV);const r=J.add(v,-d*floor(v/d));return J.same(r,d)?0:r;}],QUOTIENT:[2,2,a=>{const d=num(a[1]);need(d!==0,ERR.DIV);return trunc(num(a[0])/d);}],
  FACT:math(v=>{v=trunc(v);need(v>=0&&v<=170);let r=1;for(let i=2;i<=v;i++)r*=i;return r;}),COMBIN:[2,2,a=>combin(num(a[0]),num(a[1]))],
  PERMUT:[2,2,a=>{const n=trunc(num(a[0])),k=trunc(num(a[1]));need(n>0&&k>=0&&k<=n);let r=1;for(let i=0;i<k;i++){r*=n-i;need(r<1e308);}return r;}],
  PI:[0,0,()=>PI],SIN:math(Math.sin),COS:math(Math.cos),TAN:math(Math.tan),ASIN:math(v=>{need(abs(v)<=1);return Math.asin(v);}),ACOS:math(v=>{need(abs(v)<=1);return Math.acos(v);}),ATAN:math(Math.atan),
  ATAN2:[2,2,a=>{const x=num(a[0]),y=num(a[1]);need(x||y,ERR.DIV);return Math.atan2(y,x);}],SINH:math(Math.sinh),COSH:math(Math.cosh),TANH:math(Math.tanh),RADIANS:math(v=>v*PI/180),DEGREES:math(v=>v*180/PI)
 },{each:true});
 // Random numbers follow from the seed of the model and the cell, so a saved step always shows the same numbers; the screen changes the seed with every edit.
 function random(x){let h=(x.m.seed^Math.imul(x.si+1,73856093)^Math.imul(x.r+1,19349663)^Math.imul(x.c+1,83492791)^Math.imul(x.n=(x.n||0)+1,2654435761))>>>0;for(let i=0;i<3;i++){h=Math.imul(h^h>>>16,0x45d9f3b)>>>0;}return ((h^h>>>16)>>>0)/4294967296;}
 define({RAND:[0,0,(a,x)=>random(x)],RANDBETWEEN:[2,2,(a,x)=>{const lo=ceil(num(one(a[0]))),hi=floor(num(one(a[1])));need(lo<=hi);return lo+floor(random(x)*(hi-lo+1));}]},{volatile:true});
 define({
  PRODUCT:[1,255,a=>{const v=list(a);return v.length?v.reduce((p,q)=>p*q,1):0;}],SUMSQ:[1,255,a=>total(list(a).map(v=>v*v))],GCD:[1,255,a=>whole(a).reduce(gcd,0)],LCM:[1,255,a=>{const v=whole(a);return v.length?v.reduce((p,q)=>p&&q?p/gcd(p,q)*q:0):0;}],
  SUMPRODUCT:[1,255,a=>{
   const g=a.map(q=>isGrid(q)?q:new Arr([[q]])),h=max(...g.map(q=>q.uh)),w=max(...g.map(q=>q.uw)),out=[];need(g.every(q=>q.h===g[0].h&&q.w===g[0].w),ERR.VALUE);
   for(let i=0;i<h;i++)for(let j=0;j<w;j++){let p=1;for(const q of g){const v=q.at(i,j);if(isErr(v))throw v;p*=typeof v==='number'?v:0;}out.push(p);}
   return total(out);
  },{native:true}]
 });

 // ---------- criteria ----------
 const wild=t=>/[*?~]/.test(t),fold=t=>{const l=t.toLowerCase();return l.length===t.length?l:t;};
 // Text with * and ? without regular expressions: every piece between two stars is looked for from the left, so the time grows only with the length.
 function pattern(t,all=true){
  const parts=[[]];for(let i=0,q=fold(t);i<q.length;i++){const ch=q[i];if(ch==='~'&&/[*?~]/.test(q[i+1]||''))parts.at(-1).push(q[++i]);else if(ch==='*')parts.push([]);else parts.at(-1).push(ch==='?'?null:ch);}
  const fits=(q,p,i)=>{for(let k=0;k<p.length;k++)if(p[k]!==null&&q[i+k]!==p[k])return false;return i+p.length<=q.length;};
  const texts=parts.map(p=>p.includes(null)?null:p.join('')),find=(q,k,i)=>{if(texts[k]!==null)return q.indexOf(texts[k],i);spend(q.length>>3);for(;i+parts[k].length<=q.length;i++)if(fits(q,parts[k],i))return i;return -1;};
  // Position of the match in the text, or -1.
  return v=>{
   const q=fold(v),n=parts.length;if(q.length>99)spend(q.length>>5);
   if(all&&n===1)return q.length===parts[0].length&&fits(q,parts[0],0)?0:-1;
   let at=all?fits(q,parts[0],0)?0:-1:find(q,0,0);if(at<0)return -1;let i=at+parts[0].length;
   for(let k=1;k<n-(all?1:0);k++){const j=find(q,k,i);if(j<0)return -1;i=j+parts[k].length;}
   const end=q.length-parts[n-1].length;return !all||end>=i&&fits(q,parts[n-1],end)?at:-1;
  };
 }
 // ">5", "<>Split", "Zag*", 7 or an empty text as a test of one value.
 function criterion(c){
  c=scalar(c);if(isErr(c))return v=>v===c;if(c===null||c===undefined)c=0;
  let op='=',t=c;
  if(typeof c==='string'){const m=/^(<=|>=|<>|=|<|>)?([^]*)$/.exec(c);op=m[1]||'=';t=m[2];if(t===''){if(op==='='&&m[1])return v=>v===null;if(op==='=')return v=>v===null||v==='';if(op==='<>')return v=>v!==null;return ()=>false;}const n=J.scalarNumber(t);if(n!==null)t=n;else if(/^(true|false)$/i.test(t))t=/^t/i.test(t);}
  if(typeof t==='string'&&(op==='='||op==='<>')){const re=wild(t)?pattern(t):null,is=v=>typeof v==='string'&&(re?re(v)>=0:order(v,t)===0);return op==='='?is:v=>!is(v);}
  const like=v=>typeof t==='number'&&typeof v==='string'&&op==='='?J.scalarNumber(v):v;
  if(op==='='||op==='<>'){const is=v=>{v=like(v);return v!==null&&!isErr(v)&&typeof v===typeof t&&order(v,t)===0;};return op==='='?is:v=>!is(v);}
  return v=>{if(v===null||isErr(v)||typeof v!==typeof t)return false;const d=order(v,t);return op==='<'?d<0:op==='>'?d>0:op==='<='?d<=0:d>=0;};
 }
 const grid=v=>{if(isGrid(v))return v;if(isErr(v))throw v;return new Arr([[v]]);};
 // pairs: [range, criterion, …]; fn(i, j) for each position that passes all of them. Returns how many blank positions beyond the used cells pass as well.
 function matching(pairs,fn){
  need(pairs.length%2===0,ERR.VALUE);const g=[],t=[];for(let i=0;i<pairs.length;i+=2){g.push(grid(pairs[i]));t.push(criterion(pairs[i+1]));}
  need(g.every(q=>q.h===g[0].h&&q.w===g[0].w),ERR.VALUE);
  const h=max(...g.map(q=>q.uh)),w=max(...g.map(q=>q.uw));
  for(let i=0;i<h;i++)for(let j=0;j<w;j++)if(g.every((q,k)=>t[k](q.at(i,j))))fn(i,j);
  return t.every(q=>q(null))?g[0].h*g[0].w-h*w:0;
 }
 function chosen(from,pairs){const g=grid(from),out=[];matching(pairs,(i,j)=>{const v=g instanceof Area||i<g.h&&j<g.w?g.at(i,j):null;if(isErr(v))throw v;if(typeof v==='number')out.push(v);});return out;}
 const sameSize=(a,b)=>{const p=grid(a),q=grid(b);need(p.h===q.h&&p.w===q.w,ERR.VALUE);return a;};
 const average=v=>total(has(v,ERR.DIV))/v.length;
 // A range as the criterion gives one result per value: SUMPRODUCT(1/COUNTIF(A1:A9;A1:A9)).
 const perValue=run=>(a,x)=>isGrid(a[1])?lift(x,[a[1]],([c])=>run([a[0],c,a[2]])):run(a);
 define({
  SUMIF:[2,3,perValue(a=>total(chosen(a[2]??a[0],a.slice(0,2))))],AVERAGEIF:[2,3,perValue(a=>average(chosen(a[2]??a[0],a.slice(0,2))))],COUNTIF:[2,2,perValue(a=>{let n=0;return matching(a.slice(0,2),()=>n++)+n;})],
  SUMIFS:[3,255,a=>total(chosen(sameSize(a[0],a[1]),a.slice(1)))],AVERAGEIFS:[3,255,a=>average(chosen(sameSize(a[0],a[1]),a.slice(1)))],COUNTIFS:[2,255,a=>{let n=0;return matching(a,()=>n++)+n;}],
  MINIFS:[3,255,a=>chosen(sameSize(a[0],a[1]),a.slice(1)).reduce((p,q)=>min(p,q),Infinity)],MAXIFS:[3,255,a=>chosen(sameSize(a[0],a[1]),a.slice(1)).reduce((p,q)=>max(p,q),-Infinity)]
 });
 for(const n of ['MINIFS','MAXIFS']){const d=J.FN.get(n),run=d.run;d.run=a=>{const v=run(a);return Number.isFinite(v)?v:0;};}

 // ---------- logic and information ----------
 const nil=v=>v===null||v===undefined?0:v,test=f=>[1,1,a=>f(a[0])];
 define({
  IFS:[2,254,(n,x)=>{for(let i=0;i<n.length;i+=2)if(bool(one(ev(n[i],x)))){need(n[i+1],ERR.NA);return nil(ev(n[i+1],x));}return ERR.NA;}],
  SWITCH:[3,254,(n,x)=>{const v=one(ev(n[0],x));let i=1;for(;i+1<n.length;i+=2)if(order(v,one(ev(n[i],x)))===0)return nil(ev(n[i+1],x));return i<n.length?nil(ev(n[i],x)):ERR.NA;}],
  CHOOSE:[2,254,(n,x)=>{const i=trunc(num(one(ev(n[0],x))));need(i>=1&&i<n.length,ERR.VALUE);return nil(ev(n[i],x));}]
 },{lazy:true});
 define({TRUE:[0,0,()=>true],FALSE:[0,0,()=>false],NA:[0,0,()=>ERR.NA]});
 const about=f=>[1,1,(a,x)=>{const v=scalar(a[0]);if(!isGrid(v))return f(v);if(!x.native)x.arr=true;return new Arr(Array.from({length:v.uh},(_,i)=>Array.from({length:v.uw},(_,j)=>f(v.at(i,j)))));}];
 define({ISBLANK:about(v=>v===null),ISNUMBER:about(v=>typeof v==='number'),ISTEXT:about(v=>typeof v==='string'),ISNONTEXT:about(v=>typeof v!=='string'),ISLOGICAL:about(v=>typeof v==='boolean'),ISERROR:about(isErr),ISERR:about(v=>isErr(v)&&v!==ERR.NA),ISNA:about(v=>v===ERR.NA),
  COUNTBLANK:[1,1,a=>{const g=grid(a[0]);let n=g.h*g.w-g.uh*g.uw;each(g,v=>{if(v===null||v==='')n++;});return n;}]});
 define({ISEVEN:test(v=>trunc(num(v))%2===0),ISODD:test(v=>trunc(num(v))%2!==0),N:test(v=>typeof v==='number'?v:v===true?1:0),T:test(v=>typeof v==='string'?v:'')},{each:true});

 // ---------- lookup ----------
 // Position in a one-dimensional range. mode 0 exact (text may hold wildcards), 1 the last value not above, -1 the last value not below.
 function find(v,n,at,mode,wildcards=true){
  if(isErr(v))throw v;if(v===null)v=0;
  if(mode===0){const re=wildcards&&typeof v==='string'&&wild(v)?pattern(v):null;for(let i=0;i<n;i++){const q=at(i);if(q!==null&&typeof q===typeof v&&(re?re(q)>=0:order(q,v)===0))return i;}return -1;}
  let best=-1;for(let i=0;i<n;i++){const q=at(i);if(q===null||typeof q!==typeof v)continue;if(order(q,v)*mode>0)break;best=i;}
  return best;
 }
 const line=g=>{need(g.h===1||g.w===1,ERR.NA);return g.h===1&&g.w>1?{n:g.uw,all:g.w,at:i=>g.at(0,i),row:true}:{n:g.uh,all:g.h,at:i=>g.at(i,0),row:false};};
 const part=(g,i,j,h,w)=>g instanceof Area?new Area(g.m,g.si,g.r+i,g.c+j,h,w):new Arr(Array.from({length:h},(_,a)=>Array.from({length:w},(_,b)=>g.at(i+a,j+b))));
 function table(a,x,row){
  return lift(x,[a[0]],([v])=>{
   const g=grid(a[1]),k=trunc(num(one(a[2]))),near=a[3]===undefined?true:bool(one(a[3]));need(k>=1,ERR.VALUE);need(k<=(row?g.h:g.w),ERR.REF);
   const i=find(v,row?g.uw:g.uh,q=>row?g.at(0,q):g.at(q,0),near?1:0);return i<0?ERR.NA:nil(row?g.at(k-1,i):g.at(i,k-1));
  });
 }
 // XLOOKUP and XMATCH: mode -1 or 1 takes the nearest smaller or larger value anywhere in the range; back searches from the end.
 function seek(v,g,mode,back){
  if(isErr(v))throw v;const q=line(g);if(v===null)v='';const step=back?-1:1;let best=-1;need([0,-1,1,2].includes(mode),ERR.VALUE);const re=mode===2&&typeof v==='string'?pattern(v):null;
  for(let i=back?q.n-1:0;i>=0&&i<q.n;i+=step){
   const c=q.at(i);if(re?typeof c==='string'&&re(c)>=0:c===null?v==='':typeof c===typeof v&&order(c,v)===0)return i;
   if(abs(mode)===1&&c!==null&&typeof c===typeof v&&order(c,v)*mode>0&&(best<0||order(c,q.at(best))*mode<0))best=i;
  }
  return best;
 }
 define({
  VLOOKUP:[3,4,(a,x)=>table(a,x,false)],HLOOKUP:[3,4,(a,x)=>table(a,x,true)],
  MATCH:[2,3,(a,x)=>lift(x,[a[0]],([v])=>{const q=line(grid(a[1])),i=find(v,q.n,q.at,Math.sign(a[2]===undefined?1:num(one(a[2]))));return i<0?ERR.NA:i+1;})],
  XMATCH:[2,4,(a,x)=>lift(x,[a[0]],([v])=>{const i=seek(v,grid(a[1]),opt(a,2,0),opt(a,3,1)<0);return i<0?ERR.NA:i+1;})],
  LOOKUP:[2,3,(a,x)=>lift(x,[a[0]],([v])=>{
   const g=grid(a[1]),wide=g.w>g.h,i=find(v,wide?g.uw:g.uh,q=>wide?g.at(0,q):g.at(q,0),1);if(i<0)return ERR.NA;
   if(a[2]===undefined)return nil(wide?g.at(g.h-1,i):g.at(i,g.w-1));const r=line(grid(a[2]));return i<r.all?nil(r.at(i)):ERR.NA;
  })],
  XLOOKUP:[3,6,(a,x)=>{
   const look=grid(a[1]),back=grid(a[2]),q=line(look),go=v=>{
    const i=seek(v,look,opt(a,4,0),opt(a,5,1)<0);if(i<0){if(a[3]===undefined||a[3]===null)return ERR.NA;return a[3];}
    need(q.row?back.w===look.w:back.h===look.h,ERR.VALUE);return q.row?part(back,0,i,back.h,1):part(back,i,0,1,back.w);
   };
   const v=scalar(a[0]);if(!isGrid(v)){const r=scalar(go(v));return isGrid(r)?r:nil(r);}
   return lift(x,[v],([k])=>nil(one(go(k))));
  }],
  INDEX:[2,3,a=>{
   const g=grid(a[0]);let r=trunc(num(one(a[1]))),c=a[2]===undefined?0:num(one(a[2]));if(a[2]===undefined&&g.h===1&&g.w>1){c=r;r=1;}c=trunc(c);
   need(r>=0&&c>=0,ERR.VALUE);need(r<=g.h&&c<=g.w,ERR.REF);
   const v=part(g,r?r-1:0,c?c-1:0,r||g.h===1?1:g.h,c||g.w===1?1:g.w);return v;
  }],
  ROWS:[1,1,a=>grid(a[0]).h],COLUMNS:[1,1,a=>grid(a[0]).w],
  ROW:[0,1,(a,x)=>{if(!a.length)return x.r+1;need(a[0] instanceof Area,ERR.VALUE);const g=a[0];if(g.h===1)return g.r+1;spend(g.uh*25);if(!x.native)x.arr=true;return new Arr(Array.from({length:g.uh},(_,i)=>[g.r+i+1]));}],
  COLUMN:[0,1,(a,x)=>{if(!a.length)return x.c+1;need(a[0] instanceof Area,ERR.VALUE);const g=a[0];if(g.w===1)return g.c+1;spend(g.uw*25);if(!x.native)x.arr=true;return new Arr([Array.from({length:g.uw},(_,i)=>g.c+i+1)]);}]
 });

 // ---------- text ----------
 const cut=(v,d)=>{const n=trunc(d);need(n>=0,ERR.VALUE);return n;};
 const ansi=new TextDecoder('windows-1250');
 function place(a,insensitive){
  const what=str(a[0]),inside=str(a[1]),from=trunc(opt(a,2,1));need(from>=1&&from<=inside.length+1,ERR.VALUE);
  let i;if(!insensitive)i=inside.indexOf(what,from-1);else{i=pattern(what,false)(inside.slice(from-1));if(i>=0)i+=from-1;}
  need(i>=0,ERR.VALUE);return i+1;
 }
  // Pieces are joined only when the result fits in a cell.
 const join=(list,by='')=>{let n=0;for(const t of list)need((n+=t.length+by.length)<=32767+by.length,ERR.VALUE);return list.join(by);},joined=args=>{const out=[];for(const a of args)for(const v of values(a))out.push(str(v));return out;};
 const words=t=>{spend(t.length*2);return t;};// text that is taken apart piece by piece
 const CHARS=Array.from({length:256},(_,i)=>i?ansi.decode(Uint8Array.of(i)):'');
 define({
  LEN:[1,1,a=>str(a[0]).length],LEFT:[1,2,a=>str(a[0]).slice(0,cut(0,opt(a,1,1)))],RIGHT:[1,2,a=>{const t=str(a[0]);return t.slice(max(0,t.length-cut(0,opt(a,1,1))));}],
  MID:[3,3,a=>{const s=trunc(num(a[1])),n=trunc(num(a[2]));need(s>=1&&n>=0,ERR.VALUE);return str(a[0]).slice(s-1,s-1+n);}],
  UPPER:[1,1,a=>str(a[0]).toLocaleUpperCase('hr')],LOWER:[1,1,a=>str(a[0]).toLocaleLowerCase('hr')],PROPER:[1,1,a=>words(str(a[0])).toLocaleLowerCase('hr').replace(/\p{L}+/gu,w=>w[0].toLocaleUpperCase('hr')+w.slice(1))],
  TRIM:[1,1,a=>words(str(a[0])).replace(/ +/g,' ').replace(/^ | $/g,'')],CLEAN:[1,1,a=>[...words(str(a[0]))].filter(c=>c>=' ').join('')],EXACT:[2,2,a=>str(a[0])===str(a[1])],
  FIND:[2,3,a=>place(a,false)],SEARCH:[2,3,a=>place(a,true)],REPT:[2,2,a=>{const t=str(a[0]),n=trunc(num(a[1]));need(n>=0&&n*t.length<=32767,ERR.VALUE);return t.repeat(n);}],
  REPLACE:[4,4,a=>{const t=str(a[0]),s=trunc(num(a[1])),n=trunc(num(a[2]));need(s>=1&&n>=0,ERR.VALUE);return t.slice(0,s-1)+str(a[3])+t.slice(s-1+n);}],
  SUBSTITUTE:[3,4,a=>{
   const t=words(str(a[0])),old=str(a[1]),fresh=str(a[2]);if(!old)return t;if(a[3]===undefined)return join(t.split(old),fresh);
   const k=trunc(num(a[3]));need(k>=1,ERR.VALUE);let i=-1;for(let n=0,from=0;n<k;n++){i=t.indexOf(old,from);if(i<0)return t;from=i+old.length;}
   return t.slice(0,i)+fresh+t.slice(i+old.length);
  }],
  VALUE:[1,1,a=>num(a[0])],TEXT:[2,2,a=>{const v=a[0]===null?0:a[0],code=str(a[1]);if(!code)return '';need(code.length<=255,ERR.VALUE);spend(code.includes('/')?12000:100+code.length*4);const n=typeof v==='string'?J.scalarNumber(v):v;return F.show(n??v,F.textCode(code)).text;}],
  CHAR:[1,1,a=>{const n=trunc(num(a[0]));need(n>=1&&n<=255,ERR.VALUE);return CHARS[n];}],UNICHAR:[1,1,a=>{const n=trunc(num(a[0]));need(n>=1&&n<=0x10ffff&&!(n>=0xd800&&n<0xe000),ERR.VALUE);return String.fromCodePoint(n);}],
  CODE:[1,1,a=>{const t=str(a[0]);need(t,ERR.VALUE);const i=CHARS.indexOf(t[0]);return i<0?63:i;}],UNICODE:[1,1,a=>{const t=str(a[0]);need(t,ERR.VALUE);return t.codePointAt(0);}]
 },{each:true});
 define({
  CONCAT:[1,254,a=>join(joined(a))],CONCATENATE:[1,255,a=>join(a.map(v=>str(one(v))))],
  TEXTJOIN:[3,254,a=>{const skip=bool(one(a[1]));return join(joined(a.slice(2)).filter(t=>!skip||t!==''),str(one(a[0])));}]
 });

 // ---------- dates ----------
 const day=v=>{const n=num(v);need(n>=0&&n<2958466);return floor(n);};
 const seconds=v=>{const n=num(v);need(n>=0);return floor(round((n-floor(n))*86400,3))%86400;};
 const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
 function months(v,k,end){const [y,m,d]=J.toYmd(day(v)),n=y*12+m-1+trunc(k),a=floor(n/12),b=n-a*12+1,r=J.fromYmd(a,b,end?lastDay(a,b):min(d,lastDay(a,b)));need(a>=1900);return r;}
 function days360(a,b,euro){
  let [y1,m1,d1]=J.toYmd(a),[y2,m2,d2]=J.toYmd(b);const feb=(y,m,d)=>m===2&&d===lastDay(y,2);
  if(euro){d1=min(d1,30);d2=min(d2,30);}else{if(feb(y1,m1,d1))d1=30;if(d2===31&&d1>=30)d2=30;if(d1===31)d1=30;}
  return (y2-y1)*360+(m2-m1)*30+d2-d1;
 }
 function yearFraction(a,b,basis){
  if(a>b)[a,b]=[b,a];
  if(basis===0){// US 30/360 with both ends of February
   let [y1,m1,d1]=J.toYmd(a),[y2,m2,d2]=J.toYmd(b);const feb=(y,m,d)=>m===2&&d===lastDay(y,2);
   if(feb(y1,m1,d1)&&feb(y2,m2,d2))d2=30;if(feb(y1,m1,d1))d1=30;if(d2===31&&d1>=30)d2=30;if(d1===31)d1=30;return ((y2-y1)*360+(m2-m1)*30+d2-d1)/360;
  }
  if(basis===2)return (b-a)/360;if(basis===3)return (b-a)/365;if(basis===4)return days360(a,b,true)/360;
  const [y1,m1,d1]=J.toYmd(a),[y2,m2,d2]=J.toYmd(b),leap=y=>lastDay(y,2)===29;let len;
  if(y1===y2||y2===y1+1&&(m1>m2||m1===m2&&d1>=d2)){len=y1===y2?leap(y1)?366:365:leap(y1)&&a<=J.fromYmd(y1,2,29)||leap(y2)&&b>=J.fromYmd(y2,2,29)?366:365;}
  else{len=(Date.UTC(y2+1,0,1)-Date.UTC(y1,0,1))/864e5/(y2-y1+1);}
  return (b-a)/len;
 }
 const off=a=>{const s=new Set();if(a!==undefined)numbers([a],v=>s.add(floor(v)));return s;},work=(n,free)=>{const k=J.weekday(n);return k!==0&&k!==6&&!free.has(n);};
 const isoWeek=n=>{const t=n-(J.weekday(n)+6)%7+3,[y]=J.toYmd(t);return floor((t-J.fromYmd(y,1,1))/7)+1;};
 const MODES={1:0,2:1,17:0,11:1,12:2,13:3,14:4,15:5,16:6};
 define({
  DATE:[3,3,a=>{let y=trunc(num(a[0]));if(y<1900)y+=1900;need(y>=1900&&y<=9999);const n=J.fromYmd(y,trunc(num(a[1])),trunc(num(a[2])));need(n>=0&&n<2958466);return n;}],
  TIME:[3,3,a=>{const s=trunc(num(a[0]))*3600+trunc(num(a[1]))*60+trunc(num(a[2]));need(s>=0);return s%86400/86400;}],
  YEAR:[1,1,a=>J.toYmd(day(a[0]))[0]],MONTH:[1,1,a=>J.toYmd(day(a[0]))[1]],DAY:[1,1,a=>J.toYmd(day(a[0]))[2]],
  HOUR:[1,1,a=>floor(seconds(a[0])/3600)],MINUTE:[1,1,a=>floor(seconds(a[0])/60)%60],SECOND:[1,1,a=>seconds(a[0])%60],
  DATEVALUE:[1,1,a=>{const d=J.readDate(str(a[0]));need(d&&d.v>=1,ERR.VALUE);return floor(d.v);}],TIMEVALUE:[1,1,a=>{const d=J.readDate(str(a[0]));need(d,ERR.VALUE);return d.v%1;}],
  WEEKDAY:[1,2,a=>{const k=J.weekday(day(a[0])),m=trunc(opt(a,1,1));if(m===3)return (k+6)%7;need(m in MODES);return (k-MODES[m]+7)%7+1;}],
  ISOWEEKNUM:[1,1,a=>isoWeek(day(a[0]))],WEEKNUM:[1,2,a=>{const n=day(a[0]),m=trunc(opt(a,1,1));if(m===21)return isoWeek(n);need(m in MODES);const first=J.fromYmd(J.toYmd(n)[0],1,1);return floor((n-first+(J.weekday(first)-MODES[m]+7)%7)/7)+1;}],
  EDATE:[2,2,a=>months(a[0],num(a[1]),false)],EOMONTH:[2,2,a=>months(a[0],num(a[1]),true)],DAYS:[2,2,a=>day(a[0])-day(a[1])],DAYS360:[2,3,a=>days360(day(a[0]),day(a[1]),a[2]!==undefined&&bool(a[2]))],
  YEARFRAC:[2,3,a=>{const b=trunc(opt(a,2,0));need(b>=0&&b<=4);return yearFraction(day(a[0]),day(a[1]),b);}],
  DATEDIF:[3,3,a=>{
   const p=day(a[0]),q=day(a[1]);need(p<=q);const [y1,m1,d1]=J.toYmd(p),[y2,m2,d2]=J.toYmd(q),m=(y2-y1)*12+m2-m1-(d2<d1?1:0);
   switch(str(a[2]).toUpperCase()){
    case 'D':return q-p;case 'M':return m;case 'Y':return floor(m/12);case 'YM':return m%12;
    case 'MD':return d2>=d1?d2-d1:q-J.fromYmd(m2===1?y2-1:y2,m2===1?12:m2-1,d1);
    case 'YD':{const later=m2*100+d2>=m1*100+d1;return q-J.fromYmd(later?y2:y2-1,m1,d1);}
   }
   throw ERR.NUM;
  }]
 },{each:true});
 define({TODAY:[0,0,(a,x)=>floor(x.m.now)],NOW:[0,0,(a,x)=>x.m.now]},{volatile:true});
 define({
  NETWORKDAYS:[2,3,a=>{let p=day(one(a[0])),q=day(one(a[1]));const free=off(a[2]),s=p>q?-1:1;if(p>q)[p,q]=[q,p];const weeks=floor((q-p+1)/7);let n=weeks*5;for(let i=p+weeks*7;i<=q;i++)if(work(i,new Set()))n++;for(const f of free)if(f>=p&&f<=q&&work(f,new Set()))n--;return s*n;}],
  WORKDAY:[2,3,a=>{
   const from=day(one(a[0])),k=trunc(num(one(a[1]))),s=Math.sign(k);need(abs(k)<3e6);if(!k)return from;
   // Whole weeks at once; then every holiday passed on the way moves the end by one more working day.
   const go=(n,k)=>{let d=(J.weekday(n)+6)%7;if(d>4){n+=s>0?4-d:7-d;d=s>0?4:0;}const t=d+k,w=floor(t/5);return n-d+w*7+t-w*5;};
   let n=go(from,k);for(const f of [...off(a[2])].filter(f=>s*(f-from)>0&&work(f,new Set())).sort((p,q)=>s*(p-q))){if(s*(f-n)>0)break;n=go(n,s);}
   need(n>=0&&n<2958466);return n;
  }]
 });

 // ---------- statistics ----------
 const mean=v=>total(v)/v.length,squares=v=>{const m=mean(v);return total(v.map(q=>(q-m)**2));};
 const spreadOf=(sample,root)=>[1,255,a=>{const v=list(a);need(v.length>(sample?1:0),ERR.DIV);const q=squares(v)/(v.length-(sample?1:0));return root?sqrt(q):q;}];
 const sort=v=>{spend(v.length*8);return v.sort((p,q)=>p-q);},sorted=a=>sort(list([a]));
 function percentile(a,p,inc){const v=has(sorted(a)),n=v.length;need(p>=0&&p<=1);const h=inc?(n-1)*p:(n+1)*p-1;need(h>-1e-9&&h<=n-1+1e-9);const i=floor(h),f=h-i;return f?J.add(v[i],f*(v[i+1]-v[i])):v[i];}
 const quart=(a,inc)=>{const q=trunc(num(one(a[1])));need(q>=0&&q<=4);return percentile(a[0],q/4,inc);};
 const kth=(a,top)=>{const v=sorted(a[0]),k=ceil(num(one(a[1])));need(k>=1&&k<=v.length);return top?v[v.length-k]:v[k-1];};
 const rank=(a,avg)=>{const x=num(one(a[0])),v=list([a[1]]),up=a[2]!==undefined&&num(one(a[2]))!==0;need(v.some(q=>J.same(q,x)),ERR.NA);const before=v.filter(q=>!J.same(q,x)&&(up?q<x:q>x)).length;return before+1+(avg?(v.filter(q=>J.same(q,x)).length-1)/2:0);};
 // Pairs of numbers from two ranges of the same size; a pair with text or an empty cell is left out.
 function pairs(p,q){const a=grid(p),b=grid(q),x=[],y=[];need(a.h*a.w===b.h*b.w,ERR.NA);for(let i=0;i<max(a.uh,b.uh);i++)for(let j=0;j<max(a.uw,b.uw);j++){const u=a.at(i,j),v=a.w===b.w?b.at(i,j):b.at(j,i);if(isErr(u))throw u;if(isErr(v))throw v;if(typeof u==='number'&&typeof v==='number'){x.push(u);y.push(v);}}need(x.length,ERR.DIV);return [x,y];}
 const products=(x,y)=>{const a=mean(x),b=mean(y);return total(x.map((v,i)=>(v-a)*(y[i]-b)));};
 const correl=a=>{const [x,y]=pairs(a[0],a[1]),d=squares(x)*squares(y);need(d>0,ERR.DIV);return products(x,y)/sqrt(d);};
 const slope=(y,x)=>{const s=squares(x);need(s>0,ERR.DIV);return products(x,y)/s;};
 const fit=a=>{const [y,x]=pairs(a[0],a[1]),b=slope(y,x);return [mean(y)-b*mean(x),b,x,y];};
 const mode=a=>{const n=new Map();for(const v of list(a))n.set(v,(n.get(v)||0)+1);const top=max(0,...n.values());need(top>1,ERR.NA);return [...n].find(q=>q[1]===top)[0];};
 const density=(x,m,s)=>exp(-(((x-m)/s)**2)/2)/(s*sqrt(2*PI));
 // Binomial and Poisson probabilities by Loader's method: exact to about 1e-14 also for millions of trials, with no loop over them.
 const stirling=n=>n<16?S.lgamma(n+1)-(n+.5)*log(n)+n-log(2*PI)/2:(1/12-(1/360-(1/1260-1/1680/n/n)/n/n)/n/n)/n;
 function deviance(x,m){if(abs(x-m)>=.1*(x+m))return x*log(x/m)+m-x;const v=(x-m)/(x+m);let s=(x-m)*v,e=2*x*v;for(let j=1;j<1000;j++){e*=v*v;const t=s+e/(2*j+1);if(t===s)break;s=t;}return s;}
 function binom(k,n,p){
  if(k<0||k>n)return 0;if(p===0)return k===0?1:0;if(p===1)return k===n?1:0;if(k===0)return exp(n*Math.log1p(-p));if(k===n)return exp(n*log(p));
  return exp(stirling(n)-stirling(k)-stirling(n-k)-deviance(k,n*p)-deviance(n-k,n*(1-p)))*sqrt(n/(2*PI*k*(n-k)));
 }
 const poisson=(k,m)=>k<0?0:m===0?k===0?1:0:k===0?exp(-m):exp(-stirling(k)-deviance(k,m))/sqrt(2*PI*k);
 const hyper=(k,n,M,N)=>{if(k<max(0,n+M-N)||k>min(n,M))return 0;const p=n/N;return p===1?1:p===0?1:binom(k,M,p)*binom(n-k,N-M,p)/binom(n,N,p);};
 // Sum of f from k away from the middle; the terms fall there, so it ends after a few standard deviations.
 function tail(f,k,step,cost=8){let s=0;for(let i=k;;i+=step){const t=f(i);s+=t;spend(cost);if(t<=s*1e-17)return s;}}
 // P(X <= k), or P(X > k) with `above`; the shorter side is summed. The spread is limited so that the sum stays short.
 function sumTo(f,k,middle,variance,above=false){need(variance<=1e6);const low=k<middle,s=min(1,low?tail(f,k,-1):tail(f,k+1,1));return low===above?1-s:s;}
 const binomTo=(k,n,p,above)=>k<0?above?1:0:k>=n?above?0:1:sumTo(i=>binom(i,n,p),k,n*p,n*p*(1-p),above);
 // The smallest k with P(X <= k) >= a: a start from the normal curve, then single steps.
 function binomInv(n,p,a){
  if(p===0)return 0;if(p===1)return n;const z=S.normPpf(a),sd=sqrt(n*p*(1-p)),goal=a*(1-1e-13);spend(100);
  let k=max(0,min(n,floor(n*p+z*sd+(z*z-1)*(1-2*p)/6))),c=binomTo(k,n,p);
  while(k>0){const b=c-binom(k,n,p);if(b<goal)break;c=b;k--;spend(4);}while(c<goal&&k<n){c+=binom(++k,n,p);spend(4);}return k;
 }
 // Degrees of freedom up to a million; the continued fractions get longer with their root, which the work limit has to know.
 const free=(...v)=>{let c=20;for(const d of v){need(d>=1&&d<=1e6);c+=6*sqrt(d);}spend(c);},upper=(f,p,...v)=>{for(let i=0;i<60;i++)free(...v);return S.invert(x=>x<=0?-1:-f(x),-p,0,4);};
 const tInv=(p,d)=>p===1?0:upper(t=>S.tTwo(t,d),p,d);
 const same=(to,from)=>{for(const [n,o] of Object.entries(to))J.FN.set(n,J.FN.get(o));};
 function tTest(a){
  const tails=trunc(num(one(a[2]))),type=trunc(num(one(a[3])));need(tails===1||tails===2);need(type>=1&&type<=3);let t,df;
  if(type===1){const [x,y]=pairs(a[0],a[1]),d=x.map((v,i)=>v-y[i]),s=squares(d);need(d.length>1&&s>0,ERR.DIV);df=d.length-1;t=mean(d)/sqrt(s/df/d.length);}
  else{
   const x=list([a[0]]),y=list([a[1]]);need(x.length>1&&y.length>1,ERR.DIV);const u=squares(x)/(x.length-1),v=squares(y)/(y.length-1);need(u+v>0,ERR.DIV);
   if(type===2){df=x.length+y.length-2;t=(mean(x)-mean(y))/sqrt((u*(x.length-1)+v*(y.length-1))/df*(1/x.length+1/y.length));}
   else{const p=u/x.length,q=v/y.length;t=(mean(x)-mean(y))/sqrt(p+q);df=(p+q)**2/(p*p/(x.length-1)+q*q/(y.length-1));}
  }
  spend(100);return S.tTwo(t,df)*tails/2;
 }
 define({
  'STDEV.S':spreadOf(true,true),'STDEV.P':spreadOf(false,true),'VAR.S':spreadOf(true),'VAR.P':spreadOf(false),MEDIAN:[1,255,a=>{const v=sort(has(list(a))),h=(v.length-1)/2;return (v[floor(h)]+v[ceil(h)])/2;}],'MODE.SNGL':[1,255,mode],
  AVERAGEA:[1,255,a=>{const v=[];for(const g of a)if(isGrid(g))each(g,q=>{if(isErr(q))throw q;if(q!==null)v.push(typeof q==='number'?q:q===true?1:0);});else v.push(num(g));return average(v);}],
  LARGE:[2,2,a=>kth(a,true)],SMALL:[2,2,a=>kth(a,false)],'RANK.EQ':[2,3,a=>rank(a)],'RANK.AVG':[2,3,a=>rank(a,true)],
  'PERCENTILE.INC':[2,2,a=>percentile(a[0],num(one(a[1])),true)],'PERCENTILE.EXC':[2,2,a=>percentile(a[0],num(one(a[1])),false)],'QUARTILE.INC':[2,2,a=>quart(a,true)],'QUARTILE.EXC':[2,2,a=>quart(a,false)],
  CORREL:[2,2,correl],RSQ:[2,2,a=>correl(a)**2],'COVARIANCE.P':[2,2,a=>{const [x,y]=pairs(a[0],a[1]);return products(x,y)/x.length;}],'COVARIANCE.S':[2,2,a=>{const [x,y]=pairs(a[0],a[1]);need(x.length>1,ERR.DIV);return products(x,y)/(x.length-1);}],
  SLOPE:[2,2,a=>fit(a)[1]],INTERCEPT:[2,2,a=>fit(a)[0]],'FORECAST.LINEAR':[3,3,a=>{const [k,b]=fit([a[1],a[2]]);return k+b*num(one(a[0]));}],STEYX:[2,2,a=>{const [k,b,x,y]=fit(a);need(x.length>2,ERR.DIV);return sqrt(total(x.map((v,i)=>(y[i]-k-b*v)**2))/(x.length-2));}],
  GEOMEAN:[1,255,a=>{const v=has(list(a));need(v.every(q=>q>0));return exp(mean(v.map(log)));}],HARMEAN:[1,255,a=>{const v=has(list(a));need(v.every(q=>q>0));return v.length/total(v.map(q=>1/q));}],
  AVEDEV:[1,255,a=>{const v=has(list(a)),m=mean(v);return mean(v.map(q=>abs(q-m)));}],DEVSQ:[1,255,a=>squares(has(list(a)))],
  SKEW:[1,255,a=>{const v=list(a),n=v.length;need(n>2,ERR.DIV);const s=sqrt(squares(v)/(n-1)),m=mean(v);need(s>0,ERR.DIV);return n/((n-1)*(n-2))*total(v.map(q=>((q-m)/s)**3));}],
  KURT:[1,255,a=>{const v=list(a),n=v.length;need(n>3,ERR.DIV);const s=sqrt(squares(v)/(n-1)),m=mean(v);need(s>0,ERR.DIV);return n*(n+1)/((n-1)*(n-2)*(n-3))*total(v.map(q=>((q-m)/s)**4))-3*(n-1)**2/((n-2)*(n-3));}],
  'T.TEST':[4,4,tTest],
  'CHISQ.TEST':[2,2,a=>{const o=grid(a[0]),e=grid(a[1]);need(o.h===e.h&&o.w===e.w&&o.h*o.w>1,ERR.NA);const d=o.h>1&&o.w>1?(o.h-1)*(o.w-1):o.h*o.w-1,s=[];for(let i=0;i<o.uh;i++)for(let j=0;j<o.uw;j++){const u=num(o.at(i,j)),v=num(e.at(i,j));need(v!==0,ERR.DIV);need(v>0);s.push((u-v)**2/v);}free(d);return S.chiSf(total(s),d);}]
 });
 define({
  STANDARDIZE:[3,3,a=>{const s=num(a[2]);need(s>0);return (num(a[0])-num(a[1]))/s;}],
  'NORM.DIST':[4,4,a=>{const x=num(a[0]),m=num(a[1]),s=num(a[2]);need(s>0);return bool(a[3])?S.normCdf((x-m)/s):density(x,m,s);}],'NORM.INV':[3,3,a=>{const p=num(a[0]),s=num(a[2]);need(p>0&&p<1&&s>0);spend(300);return num(a[1])+s*S.normPpf(p);}],
  'NORM.S.DIST':[2,2,a=>bool(a[1])?S.normCdf(num(a[0])):density(num(a[0]),0,1)],NORMSDIST:[1,1,a=>S.normCdf(num(a[0]))],'NORM.S.INV':[1,1,a=>{const p=num(a[0]);need(p>0&&p<1);spend(300);return S.normPpf(p);}],
  'T.DIST.2T':[2,2,a=>{const t=num(a[0]),d=trunc(num(a[1]));need(t>=0);free(d);return S.tTwo(t,d);}],'T.DIST':[3,3,a=>{const t=num(a[0]),d=trunc(num(a[1]));free(d);return bool(a[2])?S.tCdf(t,d):exp(S.lgamma((d+1)/2)-S.lgamma(d/2)-(d+1)/2*Math.log1p(t*t/d))/sqrt(d*PI);}],'T.DIST.RT':[2,2,a=>{const d=trunc(num(a[1]));free(d);return S.tCdf(-num(a[0]),d);}],TDIST:[3,3,a=>{const t=num(a[0]),d=trunc(num(a[1])),k=trunc(num(a[2]));need(t>=0&&(k===1||k===2));free(d);return S.tTwo(t,d)*k/2;}],
  'T.INV':[2,2,a=>{const p=num(a[0]),d=trunc(num(a[1]));need(p>0&&p<1);return p<.5?-tInv(2*p,d):tInv(2*(1-p),d);}],'T.INV.2T':[2,2,a=>{const p=num(a[0]),d=trunc(num(a[1]));need(p>0&&p<=1);return tInv(p,d);}],
  'CHISQ.DIST.RT':[2,2,a=>{const x=num(a[0]),d=trunc(num(a[1]));need(x>=0);free(d);return S.chiSf(x,d);}],
  'CHISQ.DIST':[3,3,a=>{const x=num(a[0]),d=trunc(num(a[1]));need(x>=0);free(d);if(bool(a[2]))return 1-S.chiSf(x,d);need(x>0||d>1);return x===0?d===2?.5:0:exp((d/2-1)*log(x/2)-x/2-S.lgamma(d/2))/2;}],
  'CHISQ.INV.RT':[2,2,a=>{const p=num(a[0]),d=trunc(num(a[1]));need(p>0&&p<=1);return p===1?0:upper(x=>S.chiSf(x,d),p,d);}],'CHISQ.INV':[2,2,a=>{const p=num(a[0]),d=trunc(num(a[1]));need(p>=0&&p<1);return p===0?0:upper(x=>S.chiSf(x,d),1-p,d);}],
  'F.DIST.RT':[3,3,a=>{const f=num(a[0]),p=trunc(num(a[1])),q=trunc(num(a[2]));need(f>=0);free(p,q);return S.fSf(f,p,q);}],
  'F.INV.RT':[3,3,a=>{const s=num(a[0]),p=trunc(num(a[1])),q=trunc(num(a[2]));need(s>0&&s<=1);return s===1?0:upper(x=>S.fSf(x,p,q),s,p,q);}],'F.INV':[3,3,a=>{const s=num(a[0]),p=trunc(num(a[1])),q=trunc(num(a[2]));need(s>=0&&s<1);return s===0?0:upper(x=>S.fSf(x,p,q),1-s,p,q);}],
  
  'BINOM.DIST':[4,4,a=>{const k=trunc(num(a[0])),n=trunc(num(a[1])),p=num(a[2]);need(k>=0&&k<=n&&n<=1e15&&p>=0&&p<=1);return bool(a[3])?binomTo(k,n,p):binom(k,n,p);}],
  'BINOM.INV':[3,3,a=>{const n=trunc(num(a[0])),p=num(a[1]),q=num(a[2]);need(n>=0&&n<=1e15&&p>=0&&p<=1&&q>0&&q<1);return binomInv(n,p,q);}],
  'NEGBINOM.DIST':[4,4,a=>{const f=trunc(num(a[0])),s=trunc(num(a[1])),p=num(a[2]);need(f>=0&&s>=1&&f+s<=1e15&&p>0&&p<1);return bool(a[3])?binomTo(s-1,f+s,p,true):s/(s+f)*binom(s,s+f,p);}],
  'HYPGEOM.DIST':[5,5,a=>{const [k,n,M,N]=a.slice(0,4).map(v=>trunc(num(v)));need(k>=0&&n>=0&&M>=0&&N>0&&n<=N&&M<=N&&k<=min(n,M)&&k>=n+M-N&&N<=1e15);const f=i=>hyper(i,n,M,N),p=M/N;return !bool(a[4])?f(k):k>=min(n,M)?1:sumTo(f,k,n*p,n*p*(1-p));}],
  'POISSON.DIST':[3,3,a=>{const k=trunc(num(a[0])),m=num(a[1]);need(k>=0&&k<=1e15&&m>=0);return bool(a[2])?sumTo(i=>poisson(i,m),k,m,m):poisson(k,m);}],
  'EXPON.DIST':[3,3,a=>{const x=num(a[0]),l=num(a[1]);need(x>=0&&l>0);return bool(a[2])?-Math.expm1(-l*x):l*exp(-l*x);}],
  'CONFIDENCE.NORM':[3,3,a=>{const p=num(a[0]),s=num(a[1]),n=trunc(num(a[2]));need(p>0&&p<1&&s>0&&n>=1);spend(300);return S.normPpf(1-p/2)*s/sqrt(n);}],'CONFIDENCE.T':[3,3,a=>{const p=num(a[0]),s=num(a[1]),n=trunc(num(a[2]));need(p>0&&p<1&&s>0&&n>=1);need(n>1,ERR.DIV);return tInv(p,n-1)*s/sqrt(n);}]
 },{each:true});
 same({STDEV:'STDEV.S',STDEVP:'STDEV.P',VAR:'VAR.S',VARP:'VAR.P',MODE:'MODE.SNGL',RANK:'RANK.EQ',PERCENTILE:'PERCENTILE.INC',QUARTILE:'QUARTILE.INC',COVAR:'COVARIANCE.P',PEARSON:'CORREL',FORECAST:'FORECAST.LINEAR',TTEST:'T.TEST',
  NORMDIST:'NORM.DIST',NORMINV:'NORM.INV',NORMSINV:'NORM.S.INV',TINV:'T.INV.2T',CHIDIST:'CHISQ.DIST.RT',CHIINV:'CHISQ.INV.RT',FINV:'F.INV.RT',CHITEST:'CHISQ.TEST',CRITBINOM:'BINOM.INV',FDIST:'F.DIST.RT',BINOMDIST:'BINOM.DIST',POISSON:'POISSON.DIST',EXPONDIST:'EXPON.DIST',CONFIDENCE:'CONFIDENCE.NORM'});

 // The older forms have no argument for a cumulative sum.
 for(const [n,o,k] of [['HYPGEOMDIST','HYPGEOM.DIST',4],['NEGBINOMDIST','NEGBINOM.DIST',3]])define({[n]:[k,k,(a,x)=>J.FN.get(o).run([...a,false],x)]},{each:true});

 // SUBTOTAL leaves out other subtotals and rows hidden by a filter; 101 to 111 leave out all hidden rows (here hidden rows always come from a filter).
 const SUB=['AVERAGE','COUNT','COUNTA','MAX','MIN','PRODUCT','STDEV.S','STDEV.P','SUM','VAR.S','VAR.P'];
 define({SUBTOTAL:[2,255,(a,x)=>{
  const k=trunc(num(one(a[0])))%100,f=SUB[k-1];need(f,ERR.VALUE);const rows=[];
  for(const g of a.slice(1)){need(g instanceof Area,ERR.VALUE);const s=g.m.sheets[g.si];spend(g.uh*g.uw);for(let i=0;i<g.uh;i++)if(!s.hidden?.has(g.r+i))for(let j=0;j<g.uw;j++){const n=g.m.node(g.si,g.r+i,g.c+j);if(n&&!(n.ast?.t==='fn'&&n.ast.n==='SUBTOTAL'))rows.push([n.v]);}}
  return J.FN.get(f).run([rows.length?new Arr(rows):new Arr([[null]])],x);
 },{volatile:true}]});

 // ---------- finance ----------
 // Signs as in Excel: money paid out is negative. type 1 means payments at the beginning of the period.
 const grow=(r,n)=>exp(n*Math.log1p(r)),annuity=(r,n)=>r===0?n:Math.expm1(n*Math.log1p(r))/r;
 const fv=(r,n,p,pv,t)=>-(pv*grow(r,n)+p*(1+r*t)*annuity(r,n)),pmt=(r,n,pv,f,t)=>r>0?-(pv+f*grow(r,-n))/((1+r*t)*annuity(r,-n)*-1):-(pv*grow(r,n)+f)/((1+r*t)*annuity(r,n));
 const kind=(a,i)=>opt(a,i,0)?1:0;
 function interest(r,k,n,pv,f,t){need(k>=1&&k<n+1);if(k===1&&t)return 0;const i=fv(r,k-1,pmt(r,n,pv,f,t),pv,t)*r;return t?i/(1+r):i;}
 // Root of f near the guess: Newton's method, then a search for a change of sign from the guess outwards.
 function solve(g,guess,scale,cost){
  const f=r=>{spend(cost);return g(r);};
  const good=r=>Number.isFinite(r)&&r>-1&&abs(f(r))<=1e-8*scale;let r=guess;
  for(let i=0;i<60;i++){const y=f(r),h=max(1e-7,abs(r)*1e-7),d=(f(r+h)-f(r-h))/(2*h),s=r-y/d;if(!Number.isFinite(s)||s<=-1)break;if(abs(s-r)<1e-14*max(1,abs(s))){r=s;break;}r=s;}
  if(good(r))return r;
  const marks=[];for(let i=-60;i<=120;i++)marks.push(i<0?-1+10**(i/15)*.9999:10**(i/20)-1);marks.sort((p,q)=>abs(p-guess)-abs(q-guess));const line=[...marks].sort((p,q)=>p-q);
  let best=null;for(let i=1;i<line.length;i++){let [p,q]=[line[i-1],line[i]];const u=f(p),v=f(q);if(!Number.isFinite(u)||!Number.isFinite(v)||u*v>0)continue;for(let k=0;k<200&&q-p>1e-15*max(1,abs(p));k++){const m=(p+q)/2;if(f(m)*f(p)<=0)q=m;else p=m;}const x=(p+q)/2;if(best===null||abs(x-guess)<abs(best-guess))best=x;}
  need(best!==null);return best;
 }
 const flows=g=>{const v=list([g]);need(v.some(q=>q>0)&&v.some(q=>q<0));return v;},npv=(r,v)=>total(v.map((q,i)=>q/(1+r)**i));
 const dated=(g,d)=>{const v=list([g]),t=list([d]).map(floor);need(v.length===t.length&&v.length>0&&t.every(q=>q>=t[0]));return [v,t.map(q=>(q-t[0])/365)];};
 // The principal paid is the difference of two balances; a balance is the value of the payments still to come.
 const cumulative=(a,principal)=>{
  const [r,n,pv,from,to,t]=a.map(num),s=ceil(from),e=floor(to);need(r>0&&n>0&&pv>0&&from>=1&&from<=to&&to<=n&&(t===0||t===1));if(e<s)return 0;
  const p=pmt(r,n,pv,0,t),left=k=>k===0?pv:-p*-annuity(r,k-n)||0,paid=left(e)-left(s-1);return principal?paid:p*(e-s+1)-paid;
 };
 define({
  PMT:[3,5,a=>{const n=num(a[1]);need(n!==0);return pmt(num(a[0]),n,num(a[2]),opt(a,3,0),kind(a,4));}],
  IPMT:[4,6,a=>interest(num(a[0]),num(a[1]),num(a[2]),num(a[3]),opt(a,4,0),kind(a,5))],PPMT:[4,6,a=>{const [r,k,n,pv]=a.slice(0,4).map(num),f=opt(a,4,0),t=kind(a,5);return pmt(r,n,pv,f,t)-interest(r,k,n,pv,f,t);}],
  FV:[3,5,a=>fv(num(a[0]),num(a[1]),num(a[2]),opt(a,3,0),kind(a,4))],PV:[3,5,a=>{const r=num(a[0]),n=num(a[1]);return -(opt(a,3,0)+num(a[2])*(1+r*kind(a,4))*annuity(r,n))/grow(r,n);}],
  NPER:[3,5,a=>{const r=num(a[0]),p=num(a[1]),pv=num(a[2]),f=opt(a,3,0),t=kind(a,4);if(r===0){need(p!==0);return -(pv+f)/p;}const q=p*(1+r*t)/r,k=(q-f)/(pv+q);need(k>0);return log(k)/Math.log1p(r);}],
  RATE:[3,6,a=>{const n=num(a[0]),p=num(a[1]),pv=num(a[2]),f=opt(a,3,0),t=kind(a,4);need(n>0);const r=solve(q=>-fv(q,n,p,pv,t)+f,opt(a,5,.1),abs(pv)+abs(f)+abs(p*n)||1,30);return abs(r)<1e-13?0:r;}],
  SLN:[3,3,a=>{const n=num(a[2]);need(n!==0,ERR.DIV);return (num(a[0])-num(a[1]))/n;}],SYD:[4,4,a=>{const [c,s,n,k]=a.map(num);need(n>0&&k>=1&&k<=n);return (c-s)*(n-k+1)*2/(n*(n+1));}],
  DDB:[4,5,a=>{const [c,s,n,k]=a.slice(0,4).map(num),r=min(1,opt(a,4,2)/n);need(c>=0&&s>=0&&n>0&&k>=1&&k<=n&&r>0);const left=c*(1-r)**(k-1);return max(0,min(left*r,left-s));}],
  DB:[4,5,a=>{const [c,s,n,q]=a.slice(0,4).map(num),m=trunc(opt(a,4,12)),k=trunc(q);need(c>0&&s>=0&&n>0&&k>=1&&m>=1&&m<=12&&k<=n+(m<12?1:0));const r=round(1-(s/c)**(1/n),3);return k===1?c*r*m/12:c*(1-r*m/12)*(1-r)**(k-2)*r*(k>n?(12-m)/12:1);}],
  EFFECT:[2,2,a=>{const r=num(a[0]),n=trunc(num(a[1]));need(r>0&&n>=1);return (1+r/n)**n-1;}],NOMINAL:[2,2,a=>{const r=num(a[0]),n=trunc(num(a[1]));need(r>0&&n>=1);return n*((1+r)**(1/n)-1);}],
  CUMIPMT:[6,6,a=>cumulative(a,false)],CUMPRINC:[6,6,a=>cumulative(a,true)]
 },{each:true});
 define({
  NPV:[2,255,a=>{const r=num(one(a[0]));need(r!==-1,ERR.DIV);return total(list(a.slice(1)).map((v,i)=>v/(1+r)**(i+1)));}],
  IRR:[1,2,a=>{const v=flows(a[0]);return solve(r=>npv(r,v),a[1]===undefined?.1:opt([one(a[1])],0,.1),total(v.map(abs)),5+5+12*v.length);}],
  MIRR:[3,3,a=>{const v=flows(a[0]),f=num(one(a[1])),r=num(one(a[2])),n=v.length;return (-npv(r,v.map(q=>max(q,0)))*(1+r)**(n-1)/npv(f,v.map(q=>min(q,0))))**(1/(n-1))-1;}],
  XNPV:[3,3,a=>{const r=num(one(a[0])),[v,t]=dated(a[1],a[2]);need(r>-1);return total(v.map((q,i)=>q/(1+r)**t[i]));}],
  XIRR:[2,3,a=>{const [v,t]=dated(a[0],a[1]);flows(a[0]);return solve(r=>total(v.map((q,i)=>q/(1+r)**t[i])),a[2]===undefined?.1:num(one(a[2])),total(v.map(abs)),5+12*v.length);}]
 });

 // Newer functions carry a prefix in the .xlsx file.
 const PREFIXED=new Set([...J.FN.keys()].filter(n=>n.includes('.')).concat('IFNA','XOR','DAYS','ISOWEEKNUM','IFS','SWITCH','CONCAT','TEXTJOIN','MAXIFS','MINIFS','XLOOKUP','XMATCH','UNICHAR','UNICODE'));
 return {PREFIXED,criterion,names:()=>[...J.FN.keys()].sort()};
})();
if(typeof module!=='undefined')module.exports=TablFunkcije;
