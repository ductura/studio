'use strict';
// Studio Tablica: the engine. Formulas are parsed and evaluated here (no eval, no Function constructor), without DOM, storage or clock.
// A formula is always stored the way .xlsx stores it: English function names, comma between arguments, decimal point.
// The screen shows and accepts the Croatian way (semicolon, decimal comma, the same English names): `toFile` and `toUi`.
// A cell is a number, a boolean, null, or a string: '=…' is a formula, a leading apostrophe marks text that would otherwise be read as one.
// With a style the cell is [value, style index].
const TablJezgra=(()=>{
 const LIMITS={rows:10000,cols:256,cells:20000,sheets:20,text:2000,formula:2000,styles:400,name:31,json:1200000};
 const MAXR=1048576,MAXC=16384;
 const {abs,min,max,floor}=Math;

 // ---------- errors ----------
 class XlError{constructor(code,why){this.code=code;this.why=why;}toString(){return this.code;}}
 const ERR={DIV:new XlError('#DIV/0!','Dijeljenje s nulom ili s praznom ćelijom.'),NA:new XlError('#N/A','Tražena vrijednost nije pronađena.'),
  VALUE:new XlError('#VALUE!','Formula očekuje drugu vrstu podatka, na primjer broj umjesto teksta.'),REF:new XlError('#REF!','Formula upućuje na ćeliju ili list kojeg više nema.'),
  NUM:new XlError('#NUM!','Rezultat se ne može izračunati s tim brojevima.'),NAME:new XlError('#NAME?','Nepoznat naziv funkcije ili raspona. Provjeri pravopis.'),
  NULL:new XlError('#NULL!','Rasponi se ne sijeku.'),
  CIRC:new XlError('#CIKLUS!','Formula ovisi sama o sebi (kružna referenca).'),SPILL:new XlError('#VALUE!','Rezultat je više vrijednosti, a ćelija prikazuje jednu. Koristi npr. SUM ili INDEX.')};
 const CODES=new Map(Object.values(ERR).filter(e=>e!==ERR.SPILL).map(e=>[e.code,e]));
 const isErr=v=>v instanceof XlError;
 class FormulaError extends Error{constructor(message,at=0){super(message);this.name='FormulaError';this.at=at;}}
 const fail=(m,at)=>{throw new FormulaError(m,at);};

 // ---------- addresses ----------
 function colName(c){let s='';for(c++;c>0;c=floor((c-1)/26))s=String.fromCharCode(65+(c-1)%26)+s;return s;}
 const colIndex=s=>[...s.toUpperCase()].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1;
 const addr=(r,c)=>colName(c)+(r+1);
 function parseAddr(t){const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(t);if(!m)return null;const r=+m[2]-1,c=colIndex(m[1]);return r<MAXR&&c<MAXC?[r,c]:null;}
 const quoteSheet=n=>/^[\p{L}_][\p{L}\p{N}_]*$/u.test(n)&&!/^([A-Z]{1,3}\d+|R\d*C\d*|R|C)$/i.test(n)?n:"'"+n.replaceAll("'","''")+"'";
 // A reference: {s: sheet name or null, k: 'cell' | 'cols' | 'rows', a: [row, col, row fixed, col fixed], b: the same or null}.
 const corner=t=>{const m=/^(\$?)([A-Z]{1,3})(\$?)(\d{1,7})$/i.exec(t);return m&&[+m[4]-1,colIndex(m[2]),!!m[3],!!m[1]];};
 const inside=p=>p[0]>=0&&p[0]<MAXR&&p[1]>=0&&p[1]<MAXC;
 function readRef(t,s=null){
  const [x,y]=t.split(':');let a=corner(x),b=y===undefined?null:corner(y),k='cell';
  if(!a&&y!==undefined){
   const cols=[x,y].map(q=>/^(\$?)([A-Z]{1,3})$/i.exec(q)),rows=[x,y].map(q=>/^(\$?)(\d{1,7})$/.exec(q));
   if(cols[0]&&cols[1]){k='cols';[a,b]=cols.map(m=>[0,colIndex(m[2]),true,!!m[1]]);b[0]=MAXR-1;}
   else if(rows[0]&&rows[1]){k='rows';[a,b]=rows.map(m=>[+m[2]-1,0,!!m[1],true]);b[1]=MAXC-1;}
  }
  if(!a||y!==undefined&&!b||!inside(a)||b&&!inside(b))return null;
  return {s,k,a,b};
 }
 function writeRef(q){
  const p=(v,k)=>k==='cols'?(v[3]?'$':'')+colName(v[1]):k==='rows'?(v[2]?'$':'')+(v[0]+1):(v[3]?'$':'')+colName(v[1])+(v[2]?'$':'')+(v[0]+1);
  return (q.s===null?'':quoteSheet(q.s)+'!')+p(q.a,q.k)+(q.b?':'+p(q.b,q.k):'');
 }
 const box=q=>{const b=q.b||q.a;return [min(q.a[0],b[0]),min(q.a[1],b[1]),max(q.a[0],b[0]),max(q.a[1],b[1])];};

 // ---------- lexer ----------
 // mode 'file' reads 1.5 and commas; mode 'ui' reads 1,5 and semicolons and forgives formulas copied in the English form.
 const REF=/^(?:\$?[A-Z]{1,3}\$?\d{1,7}(?::\$?[A-Z]{1,3}\$?\d{1,7})?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3}|\$?\d{1,7}:\$?\d{1,7})(?![\p{L}\p{N}_.(!$])/iu;
 const SHEET=/^(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\p{N}_.]*))!/u,ERRORS=/^#(?:N\/A|VALUE!|REF!|DIV\/0!|NUM!|NAME\?|NULL!|CIKLUS!)/i;
 function lex(src,mode='file',english=false){
  const out=[];let i=0;
  const push=(t,v,n)=>{out.push({t,v,at:i});i+=n;};
  while(i<src.length){
   const s=src.slice(i);let m;
   if(m=/^\s+/.exec(s)){push('ws',m[0],m[0].length);continue;}
   if(s[0]==='"'||mode==='ui'&&/[“”„]/.test(s[0])){m=s[0]==='"'?/^"((?:[^"]|"")*)"/.exec(s):/^[“”„]([^“”„"]*)[“”"]/.exec(s);if(!m)fail('Tekst u formuli nema završni navodnik.',i);push('str',m[1].replaceAll('""','"'),m[0].length);continue;}
   if(m=ERRORS.exec(s)){push('err',m[0].toUpperCase(),m[0].length);continue;}
   if(m=SHEET.exec(s)){
    const name=m[1]===undefined?m[2]:m[1].replaceAll("''","'"),rest=s.slice(m[0].length),r=REF.exec(rest),q=r&&readRef(r[0],name);
    if(q){push('ref',q,m[0].length+r[0].length);continue;}
    if(/^#REF!/.test(rest)){push('err','#REF!',m[0].length+5);continue;}
    fail('Iza naziva lista „'+name+'” očekujem ćeliju ili raspon, na primjer A1:B5.',i+m[0].length);
   }
   if(m=REF.exec(s)){const q=readRef(m[0]);if(q){push('ref',q,m[0].length);continue;}}
   // A comma right after a value separates arguments (A1,2); after an operator it starts a decimal (,5).
   const last=out.findLast(q=>q.t!=='ws'),after=!last||last.t==='sep'||last.t==='op'&&last.v!==')'&&last.v!=='%';
   if((s[0]!==','||after)&&(m=(mode==='file'||english?/^(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?/i:/^(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:E[+-]?\d+)?/i).exec(s))){
    const v=+m[0].replace(',','.');if(!Number.isFinite(v))fail('Broj je prevelik.',i);
    push('num',v,m[0].length);out.at(-1).comma=m[0].includes(',');continue;
   }
   if(m=/^[\p{L}_\\][\p{L}\p{N}_.\\]*/u.exec(s)){
    const name=m[0],call=/^\s*\(/.test(s.slice(name.length)),up=name.toUpperCase();
    if(!call&&(up==='TRUE'||up==='FALSE'))push('bool',up==='TRUE',name.length);
    else push(call?'fn':'name',call?up.replace(/^(_XLFN\.|_XLWS\.)+/,''):name,name.length);
    continue;
   }
   if(m=/^(<=|>=|<>|[-+*/^&=<>%()])/.exec(s)){push('op',m[0],m[0].length);continue;}
   if(mode==='ui'&&/^[−–×÷≤≥≠]/.test(s)){push('op',{'−':'-','–':'-','×':'*','÷':'/','≤':'<=','≥':'>=','≠':'<>'}[s[0]],1);continue;}
   if(s[0]===','||s[0]===';'){if(mode==='file'&&s[0]===';')fail('Znak ; ovdje nije podržan.',i);push('sep',s[0],1);continue;}
   fail('Znak „'+s[0]+'” u formuli nije podržan.',i);
  }
  return out;
 }
 const numText=(v,comma)=>{const s=String(v).toUpperCase();return comma?s.replace('.',','):s;};
 function print(tokens,mode='file'){
  const ui=mode==='ui';
  return tokens.map(q=>q.t==='num'?numText(q.v,ui):q.t==='str'?'"'+q.v.replaceAll('"','""')+'"':q.t==='ref'?writeRef(q.v):q.t==='bool'?(q.v?'TRUE':'FALSE'):q.t==='sep'?(ui?';':','):q.v).join('');
 }
 // What the student typed (with the leading =) in the stored form.
 function toFile(text){
  const src=text.slice(1),bare=src.replace(/"[^"]*"|'[^']*'/g,'');
  if(src.length>LIMITS.formula)fail('Formula je preduga (najviše '+LIMITS.formula+' znakova).');
  const english=!bare.includes(';')&&/(?<![\p{L}\d$])\d+\.\d/u.test(bare),t=lex(src,'ui',english),seps=t.filter(q=>q.t==='sep');
  if(!english&&seps.some(q=>q.v===',')&&(seps.some(q=>q.v===';')||t.some(q=>q.comma)))fail('Argumente razdvoji točkom sa zarezom, a zarez koristi samo za decimale: =IF(A1>5;10;20).',seps.find(q=>q.v===',').at);
  // A missing closing bracket at the end is added.
  let open=0;for(const q of t)if(q.t==='op'){if(q.v==='(')open++;else if(q.v===')')open--;}
  for(;open>0;open--)t.push({t:'op',v:')'});
  const out='='+print(t);parse(out);return out;
 }
 const toUi=f=>{try{return '='+print(lex(f.slice(1)),'ui');}catch{return f;}};
 // Same formula with every reference changed by fn(ref), which returns a reference or null (no longer exists).
 function rewrite(f,fn){
  let t;try{t=lex(f.slice(1));}catch{return f;}
  let changed=false;
  for(const q of t)if(q.t==='ref'){const n=fn(q.v);if(n===q.v)continue;changed=true;if(n)q.v=n;else{q.t='err';q.v='#REF!';}}
  return changed?'='+print(t):f;
 }
 // Copied by dr rows and dc columns: relative parts move, fixed parts stay.
 const shift=(f,dr,dc)=>rewrite(f,q=>{
  const go=p=>p&&[p[2]?p[0]:p[0]+dr,p[3]?p[1]:p[1]+dc,p[2],p[3]],a=go(q.a),b=go(q.b);
  return inside(a)&&(!b||inside(b))?{...q,a,b}:null;
 });
 // Rows (axis 0) or columns (axis 1) inserted (n > 0) or removed (n < 0) at position `at` of sheet `target`; `own` is the sheet of the formula.
 const adjust=(f,own,target,axis,at,n)=>rewrite(f,q=>{
  if((q.s??own).toLowerCase()!==target.toLowerCase()||q.k===(axis?'rows':'cols'))return q;
  const a=[...q.a],b=q.b&&[...q.b];
  if(n>0){for(const p of [a,b])if(p&&p[axis]>=at)p[axis]+=n;}
  else{
   const end=at-n,lo=b&&a[axis]>b[axis]?b:a,hi=lo===a?b||a:a,first=lo[axis],last=hi[axis];
   if(first>=at&&last<end)return null;
   lo[axis]=first<at?first:first<end?at:first+n;if(hi!==lo)hi[axis]=last<at?last:last<end?at-1:last+n;
  }
  return inside(a)&&(!b||inside(b))?{...q,a,b}:null;
 });
 // A block [r1,c1,r2,c2] of sheet `from` was cut and pasted dr, dc away on sheet `to`: references into the block follow it.
 const follow=(f,own,from,block,dr,dc,to)=>rewrite(f,q=>{
  const [r1,c1,r2,c2]=box(q);if((q.s??own)!==from||r1<block[0]||c1<block[1]||r2>block[2]||c2>block[3])return q;
  const go=p=>p&&[p[0]+dr,p[1]+dc,p[2],p[3]];return {...q,s:to===own?null:to,a:go(q.a),b:go(q.b)};
 });
 const renameSheet=(f,old,name)=>rewrite(f,q=>q.s!==null&&q.s.toLowerCase()===old.toLowerCase()?{...q,s:name}:q);

 // ---------- parser ----------
 // Precedence, from the lowest: comparison, &, + -, * /, ^, unary minus, %. As in every spreadsheet, -2^2 is 4 and 2^3^2 is 64.
 const FN=new Map(),cache=new Map();
 function parse(f){
  let ast=cache.get(f);if(ast)return ast;
  const T=lex(f.slice(1)).filter(q=>q.t!=='ws');let p=0,depth=0;
  const at=v=>T[p]?.t==='op'&&T[p].v===v,eat=v=>at(v)&&!!++p,pos=()=>T[p]?T[p].at+1:f.length;
  const what=()=>T[p]?'„'+(T[p].t==='sep'?';':print([T[p]],'ui'))+'”':'kraj formule';
  const level=(ops,next)=>()=>{let a=next();while(T[p]?.t==='op'&&ops.includes(T[p].v)){const o=T[p++].v;a={t:'bin',o,a,b:next()};}return a;};
  function unary(){
   if(at('-')||at('+')){if(++depth>60)fail('Formula je presložena.',pos());const o=T[p++].v,a=unary();depth--;return o==='-'?{t:'neg',a}:a;}
   let a=primary();while(eat('%'))a={t:'pct',a};return a;
  }
  const power=level(['^'],unary),product=level(['*','/'],power),sum=level(['+','-'],product),join=level(['&'],sum),compare=level(['=','<>','<','>','<=','>='],join);
  function primary(){
   const q=T[p];
   if(!q)fail(p?'Formula nije dovršena.':'Upiši formulu iza znaka =.',pos());
   if(q.t==='num'||q.t==='str'||q.t==='bool'){p++;return {t:'val',v:q.v};}
   if(q.t==='err'){p++;return {t:'val',v:CODES.get(q.v)||ERR.VALUE};}
   if(q.t==='ref'){p++;return {t:'ref',q:q.v};}
   if(q.t==='name'){p++;return {t:'name',n:q.v};}
   if(q.t==='fn'){
    p+=2;if(++depth>60)fail('Formula ima previše ugniježđenih zagrada.',pos());
    const args=[];
    if(!eat(')')){
     do args.push(T[p]?.t==='sep'||at(')')?{t:'miss'}:compare());while(T[p]?.t==='sep'&&++p);
     if(!eat(')'))fail(T[p]?'Ovdje očekujem ; ili zatvorenu zagradu, a stoji '+what()+'.':'Nedostaje zatvorena zagrada.',pos());
    }
    depth--;const d=FN.get(q.v);
    if(d&&(args.length<d.min||args.length>d.max))fail('Funkcija '+q.v+' traži '+(d.min===d.max?d.min:d.max===255?'barem '+d.min:d.min+' do '+d.max)+' '+(d.max===1||d.max===255&&d.min===1?'argument':d.max>4&&d.max<255?'argumenata':'argumenta')+', a ima ih '+args.length+'. Argumente razdvaja točka sa zarezom.',q.at+1);
    return {t:'fn',n:q.v,args};
   }
   if(eat('(')){if(++depth>60)fail('Formula ima previše ugniježđenih zagrada.',pos());const a=compare();if(!eat(')'))fail('Nedostaje zatvorena zagrada.',pos());depth--;return a;}
   fail('Ovdje ne očekujem '+what()+'.',pos());
  }
  ast=compare();if(p<T.length)fail('Ovdje ne očekujem '+what()+'.',pos());
  if(cache.size>30000)cache.clear();cache.set(f,ast);return ast;
 }
 const usesUnknown=ast=>ast.t==='fn'?!FN.has(ast.n)||ast.args.some(usesUnknown):ast.t==='bin'?usesUnknown(ast.a)||usesUnknown(ast.b):ast.a?usesUnknown(ast.a):false;

 // ---------- dates ----------
 // Serial numbers as in Excel: 1 is 1 January 1900, 60 is the day that never was (29 February 1900).
 const DAY=86400000,E0=Date.UTC(1899,11,30);
 function fromYmd(y,m,d){const t=new Date(0);t.setUTCFullYear(y,m-1,d);const n=Math.round((t.getTime()-E0)/DAY);return n<61?n-1:n;}
 function toYmd(n){n=floor(n);if(n===60)return [1900,2,29];if(n===0)return [1900,1,0];const t=new Date(E0+(n<60?n+1:n)*DAY);return [t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()];}
 const weekday=n=>(floor(n)+6)%7;// 0 is Sunday
 // Text as a number: decimal comma or point, thousands grouped by points or spaces.
 function toNumber(text){
  let s=text.trim().replace(/^[−–]/,'-').replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g,'$1');
  if(/^[+-]?[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s))s=s.replaceAll('.','');
  s=s.replace(',','.');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s)?+s:null;
 }
 function readDate(text){
  const t=text.trim();let m,day=null,clock=null;
  const c=/(?:^|\s+)(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(t);
  if(c){if(+c[1]>24||+c[2]>59||+(c[3]||0)>59)return null;clock=(+c[1]*3600+ +c[2]*60+ +(c[3]||0))/86400;}
  const d=c?t.slice(0,c.index).trim():t;
  if(d){
   let y,mo,q;
   if(m=/^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})\.?$/.exec(d)||/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(d)){[q,mo,y]=[+m[1],+m[2],+m[3]];if(m[3].length===2)y+=y<30?2000:1900;}
   else if(m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d))[y,mo,q]=[+m[1],+m[2],+m[3]];
   else return null;
   if(y<1900||mo<1||mo>12||q<1||q>new Date(Date.UTC(y,mo,0)).getUTCDate())return null;
   day=fromYmd(y,mo,q);
  }else if(!c)return null;
  return {v:(day||0)+(clock||0),n:(day===null?'':'d.m.yyyy.')+(day!==null&&c?' ':'')+(c?c[3]?'h:mm:ss':'h:mm':'')};
 }

 // ---------- values ----------
 const strings=new Intl.Collator('hr',{sensitivity:'accent',numeric:false});
 // Number as text inside formulas: up to 15 digits, decimal comma.
 function general(v,digits=15){
  if(v===0)return '0';const a=abs(v),s=v.toPrecision(digits);
  if(a>=1e15||a<1e-4){const [m,e]=v.toExponential(digits-1).split('e');return (m.includes('.')?m.replace(/\.?0+$/,''):m).replace('.',',')+'E'+e[0]+e.slice(1).padStart(2,'0');}
  return String(+s).replace('.',',');
 }
 function num(v){
  if(typeof v==='number')return v;if(v===null||v===undefined)return 0;if(v===true)return 1;if(v===false)return 0;if(isErr(v))throw v;
  if(typeof v==='string'){const n=scalarNumber(v);if(n!==null)return n;}
  throw ERR.VALUE;
 }
 function scalarNumber(t){
  t=t.trim();if(!t)return null;const pct=/%$/.test(t),n=toNumber(pct?t.slice(0,-1):t.replace(/^€\s*|\s*€$/g,''));
  return n!==null?pct?n/100:n:readDate(t)?.v??null;
 }
 const str=v=>{if(isErr(v))throw v;return v===null||v===undefined?'':typeof v==='number'?general(v):v===true?'TRUE':v===false?'FALSE':v;};
 function bool(v){
  if(isErr(v))throw v;if(typeof v==='boolean')return v;if(typeof v==='number')return v!==0;if(v===null||v===undefined)return false;
  const t=v.toUpperCase();if(t==='TRUE')return true;if(t==='FALSE')return false;throw ERR.VALUE;
 }
 // Binary fractions: 0,1+0,2 equals 0,3 and 0,1+0,2-0,3 is 0, as in other spreadsheets.
 const same=(a,b)=>a===b||abs(a-b)<abs(a)*2**-48;
 const add=(a,b)=>{const r=a+b;return r!==0&&abs(r)<max(abs(a),abs(b))*2**-48?0:r;};
 const rank=v=>typeof v==='number'?0:typeof v==='string'?1:2;
 function order(a,b){
  if(a===null||a===undefined)a=typeof b==='string'?'':typeof b==='boolean'?false:0;
  if(b===null||b===undefined)b=typeof a==='string'?'':typeof a==='boolean'?false:0;
  const d=rank(a)-rank(b);if(d)return d;
  return typeof a==='number'?same(a,b)?0:a-b:typeof a==='string'?strings.compare(a,b):a-b;
 }

 // ---------- ranges and arrays ----------
 class Area{ // a range on a sheet; uh and uw leave out the empty rest of whole columns and rows
  constructor(m,si,r,c,h,w){this.m=m;this.si=si;this.r=r;this.c=c;this.h=h;this.w=w;const s=m.sheets[si];this.uh=max(0,min(h,s.maxR+1-r));this.uw=max(0,min(w,s.maxC+1-c));}
  at(i,j){return this.m.get(this.si,this.r+i,this.c+j);}
 }
 class Arr{constructor(rows){this.rows=rows;this.h=this.uh=rows.length;this.w=this.uw=rows[0]?.length||0;}at(i,j){return this.rows[i][j];}}
 const isGrid=v=>v instanceof Area||v instanceof Arr;
 const scalar=v=>isGrid(v)&&v.h===1&&v.w===1?v.at(0,0):v;
 function each(g,fn){for(let i=0;i<g.uh;i++)for(let j=0;j<g.uw;j++)fn(g.at(i,j),i,j);}
 // fn over single values; when an argument is a range the result is an array, element by element.
 function lift(x,args,fn){
  args=args.map(scalar);
  const run=v=>{try{for(const a of v)if(isErr(a))return a;return fn(v,x);}catch(e){if(isErr(e))return e;throw e;}};
  if(!args.some(isGrid))return run(args);
  if(!x.native)x.arr=true;
  const g=args.filter(isGrid),size=(k,u)=>{const v=g.map(a=>a[k]>MAXC?a[u]:a[k]);return max(...v);},h=size('h','uh'),w=size('w','uw');
  if(h*w>200000)return ERR.NUM;
  const pick=(a,i,j)=>{if(!isGrid(a))return a;const r=a.h===1?0:i,c=a.w===1?0:j;return r<a.h&&c<a.w?a.at(r,c):ERR.NA;};
  return new Arr(Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>run(args.map(a=>pick(a,i,j))))));
 }

 // ---------- evaluation ----------
 const finite=v=>Number.isFinite(v)?v:ERR.NUM;
 const OPS={'+':v=>finite(add(num(v[0]),num(v[1]))),'-':v=>finite(add(num(v[0]),-num(v[1]))),'*':v=>finite(num(v[0])*num(v[1])),
  '/':v=>{const a=num(v[0]),b=num(v[1]);return b===0?ERR.DIV:finite(a/b);},'^':v=>power(num(v[0]),num(v[1])),'&':v=>str(v[0])+str(v[1]),
  '=':v=>order(v[0],v[1])===0,'<>':v=>order(v[0],v[1])!==0,'<':v=>order(v[0],v[1])<0,'>':v=>order(v[0],v[1])>0,'<=':v=>order(v[0],v[1])<=0,'>=':v=>order(v[0],v[1])>=0};
 const power=(a,b)=>a===0&&b===0?ERR.NUM:a===0&&b<0?ERR.DIV:finite(a**b);
 // x: {m: model, si: sheet, r, c, arr: set when a range was calculated element by element, native: inside a function that always does so}
 function ev(n,x){
  switch(n.t){
   case 'val':return n.v;
   case 'miss':return null;
   case 'ref':{const si=x.m.sheetOf(n.q.s,x.si);if(si<0)return ERR.REF;const [r1,c1,r2,c2]=box(n.q);return new Area(x.m,si,r1,c1,r2-r1+1,c2-c1+1);}
   case 'name':{const a=x.m.names.get(n.n.toLowerCase());return a?ev(a,x):ERR.NAME;}
   case 'neg':return lift(x,[ev(n.a,x)],v=>-num(v[0])||0);
   case 'pct':return lift(x,[ev(n.a,x)],v=>num(v[0])/100);
   case 'bin':return lift(x,[ev(n.a,x),ev(n.b,x)],OPS[n.o]);
  }
  const d=FN.get(n.n);if(!d)return ERR.NAME;
  try{
   if(d.lazy)return d.run(n.args,x);
   const y=d.native&&!x.native?{...x,native:true}:x,args=n.args.map(a=>ev(a,y));
   if(d.each)return lift(x,args,d.run);
   const out=d.run(args.map(a=>a instanceof Area?a:scalar(a)),x);return typeof out==='number'?finite(out):out;
  }catch(e){if(isErr(e))return e;throw e;}
 }
 // Registers functions: {NAME:[min, max, run, options]}. max 0 is the same as min, 255 means any number of arguments.
 //  each: single values, ranges are calculated element by element; lazy: receives unevaluated arguments; volatile: always recalculated.
 function define(list,options={}){for(const [name,[lo,hi,run,o]] of Object.entries(list))FN.set(name,{min:lo,max:hi||lo,run,...options,...o});}

 // ---------- the model ----------
 // Values of all cells of a workbook {sheets:[{name,cells}],names}. `set` recalculates only what depends on the changed cells.
 const KEY=MAXC,rawOf=e=>Array.isArray(e)?e[0]:e??null;
 class Model{
  constructor(book,{now=0,seed=1}={}){
   this.now=now;this.seed=seed;this.sheets=book.sheets.map(s=>({name:s.name,cells:new Map(),maxR:-1,maxC:-1,ranges:[],hidden:new Set(s.hide||[])}));
   this.byName=new Map(this.sheets.map((s,i)=>[s.name.toLowerCase(),i]));this.names=new Map();
   for(const [n,f] of Object.entries(book.names||{}))try{this.names.set(n.toLowerCase(),parse('='+f));}catch{/* a name that cannot be read stays unknown */}
   this.users=new Map();this.volatile=new Set();const all=[];
   book.sheets.forEach((s,si)=>{for(const [a,e] of Object.entries(s.cells)){const p=parseAddr(a);if(p)all.push(this.put(si,p[0],p[1],rawOf(e)));}});
   this.calc(all.filter(n=>n?.ast));
  }
  sheetOf(name,own){return name===null?own:this.byName.get(name.toLowerCase())??-1;}
  node(si,r,c){return this.sheets[si]?.cells.get(r*KEY+c);}
  get(si,r,c){const n=this.node(si,r,c);return n?n.v:null;}
  put(si,r,c,raw){
   const s=this.sheets[si],k=r*KEY+c,old=s.cells.get(k);
   if(old)this.release(old);
   if(raw===null){s.cells.delete(k);return null;}
   const n={si,r,c,k,v:raw,ast:null,deps:null};s.cells.set(k,n);if(r>s.maxR)s.maxR=r;if(c>s.maxC)s.maxC=c;
   if(typeof raw==='string'){
    if(raw[0]==='='){try{n.ast=parse(raw);}catch{n.v=ERR.NAME;n.bad=true;}if(n.ast)this.connect(n);}
    else if(raw[0]==="'")n.v=raw.slice(1);
   }
   return n;
  }
  connect(n){
   n.deps=[];let vol=false;
   const walk=(a,deep)=>{
    if(a.t==='ref'){const si=this.sheetOf(a.q.s,n.si);if(si>=0)n.deps.push([si,...box(a.q)]);}
    else if(a.t==='name'){const q=this.names.get(a.n.toLowerCase());if(q&&deep<20)walk(q,deep+1);}
    else if(a.t==='fn'){if(FN.get(a.n)?.volatile)vol=true;a.args.forEach(q=>walk(q,deep));}
    else{if(a.a)walk(a.a,deep);if(a.b)walk(a.b,deep);}
   };
   walk(n.ast,0);if(vol)this.volatile.add(n);
   for(const d of n.deps){
    if(d[1]===d[3]&&d[2]===d[4]){const id=d[0]+'/'+(d[1]*KEY+d[2]);let u=this.users.get(id);if(!u)this.users.set(id,u=new Set());u.add(n);}
    else this.sheets[d[0]].ranges.push([d[1],d[2],d[3],d[4],n]);
   }
  }
  release(n){
   if(!n.deps)return;this.volatile.delete(n);
   for(const d of n.deps)if(d[1]===d[3]&&d[2]===d[4])this.users.get(d[0]+'/'+(d[1]*KEY+d[2]))?.delete(n);
    else{const s=this.sheets[d[0]];s.ranges=s.ranges.filter(q=>q[4]!==n);}
  }
  // changes: [[sheet, row, column, value]]
  set(changes){
   const queue=changes.map(([si,r,c,raw])=>{const n=this.put(si,r,c,raw);return n||{si,r,c,k:r*KEY+c};}),dirty=new Set();
   for(const n of this.volatile)queue.push(n);
   for(let i=0;i<queue.length;i++){
    const n=queue[i];if(n.ast){if(dirty.has(n))continue;dirty.add(n);}
    for(const u of this.users.get(n.si+'/'+n.k)||[])if(!dirty.has(u))queue.push(u);
    for(const q of this.sheets[n.si].ranges)if(n.r>=q[0]&&n.r<=q[2]&&n.c>=q[1]&&n.c<=q[3]&&!dirty.has(q[4]))queue.push(q[4]);
   }
   this.calc([...dirty]);
  }
  // Order by dependency without recursion (Tarjan), so long chains do not overflow the stack; a group of more than one cell is a cycle.
  calc(list){
   const dirty=new Set(list),index=new Map(),low=new Map(),on=new Set(),stack=[];let count=0;
   const before=n=>{
    const out=[];
    for(const [si,r1,c1,r2,c2] of n.deps){
     const s=this.sheets[si],h=min(r2,s.maxR)-r1+1,w=min(c2,s.maxC)-c1+1;
     if(h*w>dirty.size){for(const q of dirty)if(q.si===si&&q.r>=r1&&q.r<=r2&&q.c>=c1&&q.c<=c2)out.push(q);}
     else for(let r=r1;r<r1+h;r++)for(let c=c1;c<c1+w;c++){const q=s.cells.get(r*KEY+c);if(q&&dirty.has(q))out.push(q);}
    }
    return out;
   };
   for(const root of list){
    if(index.has(root))continue;
    const work=[];const enter=n=>{index.set(n,count);low.set(n,count++);stack.push(n);on.add(n);work.push([n,before(n),0]);};
    enter(root);
    while(work.length){
     const top=work.at(-1),[n,deps]=top;
     if(top[2]<deps.length){const q=deps[top[2]++];if(!index.has(q))enter(q);else if(on.has(q))low.set(n,min(low.get(n),index.get(q)));continue;}
     work.pop();if(work.length){const up=work.at(-1)[0];low.set(up,min(low.get(up),low.get(n)));}
     if(low.get(n)!==index.get(n))continue;
     const group=[];let q;do{q=stack.pop();on.delete(q);group.push(q);}while(q!==n);
     if(group.length>1||deps.includes(n))for(const g of group){g.v=ERR.CIRC;g.arr=false;}
     else this.run(n);
    }
   }
  }
  run(n){
   const x={m:this,si:n.si,r:n.r,c:n.c,arr:false,native:false};let v=scalar(ev(n.ast,x));
   n.arr=x.arr;if(isGrid(v))v=ERR.SPILL;n.v=v===null||v===undefined?0:v;
  }
  // One formula outside the cells (preview, criteria).
  evaluate(f,si=0,r=0,c=0){const v=scalar(ev(parse(f),{m:this,si,r,c,arr:false,native:true}));return isGrid(v)?v:v??0;}
 }

 // ---------- basic functions; the rest is in tablfunkcije.js ----------
 // Numbers of all arguments: inside a range only numbers count, a value written directly in the formula is converted.
 function numbers(args,fn){
  for(const a of args){
   if(isGrid(a))each(a,v=>{if(isErr(v))throw v;if(typeof v==='number')fn(v);});
   else fn(num(a));
  }
 }
 const list=args=>{const out=[];numbers(args,v=>out.push(v));return out;};
 // Kahan summation, so a long column of cents adds up exactly to the last shown digit.
 const total=v=>{let s=0,k=0;for(const a of v){const y=a-k,t=s+y;k=t-s-y;s=t;}return s;};
 const truth=args=>{const out=[];for(const a of args)if(isGrid(a))each(a,v=>{if(isErr(v))throw v;if(typeof v==='boolean'||typeof v==='number')out.push(bool(v));});else out.push(bool(a));if(!out.length)throw ERR.VALUE;return out;};
 // Half away from zero on the 15 digits a person sees: 2,675 to two decimals is 2,68.
 function round(v,n=0,how=Math.round){
  n=Math.trunc(n);const a=abs(v);if(!a||n>300)return v;
  const [m,e]=a.toExponential(14).split('e'),p=+e+n;if(p<-1)return how===Math.ceil?Math.sign(v)*+('1e'+-n):0;if(p>14)return v;
  const r=Math.sign(v)*+(how(+(m+'e'+p))+'e'+-n);return r||0;
 }
 define({SUM:[1,255,a=>total(list(a))],AVERAGE:[1,255,a=>{const v=list(a);if(!v.length)throw ERR.DIV;return total(v)/v.length;}],
  MIN:[1,255,a=>list(a).reduce((p,q)=>p===null||q<p?q:p,null)??0],MAX:[1,255,a=>list(a).reduce((p,q)=>p===null||q>p?q:p,null)??0],
  COUNT:[1,255,a=>{let n=0;for(const g of a)if(isGrid(g))each(g,v=>{if(typeof v==='number')n++;});else if(typeof g==='number'||typeof g==='boolean'||typeof g==='string'&&scalarNumber(g)!==null||g===null)n++;return n;}],
  COUNTA:[1,255,a=>{let n=0;for(const g of a)if(isGrid(g))each(g,v=>{if(v!==null)n++;});else n++;return n;}],
  AND:[1,255,a=>truth(a).every(Boolean)],OR:[1,255,a=>truth(a).some(Boolean)],XOR:[1,255,a=>truth(a).filter(Boolean).length%2===1]});
 define({NOT:[1,1,a=>!bool(a[0])],ROUND:[2,2,a=>round(num(a[0]),num(a[1]))]},{each:true});
 define({
  IF:[2,3,(n,x)=>{
   const c=scalar(ev(n[0],x)),pick=i=>n[i]?ev(n[i],x):false,nil=v=>v===null?0:v;
   if(isGrid(c))return spread(x,c,pick);
   return isErr(c)?c:nil(pick(bool(c)?1:2));
  }],
  IFERROR:[2,2,(n,x)=>rescue(n,x,isErr)],IFNA:[2,2,(n,x)=>rescue(n,x,v=>v===ERR.NA)]
 },{lazy:true});
 // IF and IFERROR over a range: both branches are calculated, an error in a branch that is not chosen has no effect.
 function table(x,grids,fn){
  if(!x.native)x.arr=true;const h=max(...grids.map(g=>g.uh)),w=max(...grids.map(g=>g.uw));
  return new Arr(Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>fn(i,j))));
 }
 const cell=(v,i,j)=>{if(!isGrid(v))return v;const r=v.h===1?0:i,c=v.w===1?0:j;return r<v.h&&c<v.w?v.at(r,c):ERR.NA;};
 function spread(x,c,pick){const a=scalar(pick(1)),b=scalar(pick(2));return table(x,[c,a,b].filter(isGrid),(i,j)=>{const q=cell(c,i,j);if(isErr(q))return q;try{return cell(bool(q)?a:b,i,j)??0;}catch(e){if(isErr(e))return e;throw e;}});}
 function rescue(n,x,bad){const v=scalar(ev(n[0],x));if(!isGrid(v))return bad(v)?ev(n[1],x)??0:v;const e=scalar(ev(n[1],x));return table(x,[v],(i,j)=>{const q=v.at(i,j);return bad(q)?cell(e,i,j)??0:q;});}

 return {LIMITS,MAXR,MAXC,ERR,CODES,XlError,FormulaError,isErr,FN,define,colName,colIndex,addr,parseAddr,readRef,writeRef,quoteSheet,box,lex,print,toFile,toUi,parse,usesUnknown,rewrite,shift,adjust,follow,renameSheet,
  fromYmd,toYmd,weekday,toNumber,readDate,scalarNumber,general,num,str,bool,order,same,add,power,round,Area,Arr,isGrid,scalar,each,lift,ev,numbers,list,total,cell,table,rawOf,Model};
})();
if(typeof module!=='undefined')module.exports=TablJezgra;
