'use strict';
// Studio Tablica: the saved state and every change of it (entry, fill, copy, move, rows, columns, sheets, look). No DOM, so everything here is tested in Node.
//  state {v:1, demo, active, pic, sheets, styles, names}; sheets, styles and names are the book of TablXlsx (see there).
//  A sheet can have charts (see TablGraf) and one filter {a: table, c: column in it, o: operator, v: value}. hide: all hidden rows;
//  fh: those of them hidden by a filter; fm: those in fh that were also hidden by hand.
//  pic is the picture for the note: the values as they were shown when the step was saved, so old steps never have to be calculated again.
const TablUredi=(()=>{
 const J=TablJezgra,F=TablFormat,G=TablGraf,L=J.LIMITS,{addr,parseAddr,rawOf}=J;
 class TableLimit extends RangeError{}
 const stop=m=>{throw new TableLimit(m);};
 const key=(r,c)=>addr(r,c),styleOf=e=>Array.isArray(e)?e[1]:0,entry=(raw,x)=>x?[raw,x]:raw;
 const isFormula=v=>typeof v==='string'&&v[0]==='=';
 const used=sheet=>{let r=-1,c=-1;for(const a of Object.keys(sheet.cells)){const p=parseAddr(a);if(p[0]>r)r=p[0];if(p[1]>c)c=p[1];}return [r,c];};
 const total=s=>s.sheets.reduce((n,q)=>n+Object.keys(q.cells).length,0);

 // ---------- state ----------
 const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi,plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o),only=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k)),HEX=/^#[\da-f]{6}$/,NAME=/^[\p{L}_][\p{L}\p{N}_.]{0,60}$/u;
 const sheetName=n=>typeof n==='string'&&n.length>0&&n.length<=L.name&&n===n.trim()&&!/[[\]:*?/\\\u0000-\u001f]/.test(n)&&!/^'|'$/.test(n);
 const VALID={n:v=>typeof v==='string'&&v.length>0&&v.length<=120,b:v=>v===1,i:v=>v===1,u:v=>v===1,w:v=>v===1,a:v=>['l','c','r'].includes(v),c:v=>HEX.test(v),f:v=>HEX.test(v),e:v=>/^t?b?l?r?$/.test(v)&&v!==''};
 const goodStyle=s=>only(s,Object.keys(VALID))&&Object.entries(s).every(([k,v])=>VALID[k](v));
 const goodRaw=v=>typeof v==='number'?Number.isFinite(v):typeof v==='boolean'||typeof v==='string'&&v!==''&&v.length<=(v[0]==='='?L.formula:L.text);
 const OPS=['=','<>','>','>=','<','<=','*'];// * means: contains
 const goodFilter=f=>only(f,['a','c','o','v'])&&typeof f.a==='string'&&/^[A-Z]{1,3}\d{1,5}:[A-Z]{1,3}\d{1,5}$/.test(f.a)&&(b=>!!b&&b[2]<L.rows&&b[3]<L.cols&&int(f.c,0,b[3]-b[1]))(boxOf(f.a))&&OPS.includes(f.o)&&(typeof f.v==='number'?Number.isFinite(f.v):typeof f.v==='string'&&f.v.length<=200);
 function goodSheet(s,styles){
  if(!only(s,['name','cells','w','h','merge','hide','fh','fm','fr','charts','flt'])||!sheetName(s.name)||!plain(s.cells))return false;
  for(const a in s.cells){
   const e=s.cells[a],p=parseAddr(a);if(!p||p[0]>=L.rows||p[1]>=L.cols)return false;
   if(Array.isArray(e)){if(e.length!==2||!int(e[1],1,styles-1)||e[0]!==null&&!goodRaw(e[0]))return false;}else if(!goodRaw(e))return false;
  }
  for(const [k,n,lo,hi] of [['w',L.cols,24,600],['h',L.rows,16,400]])if(s[k]!==undefined&&(!plain(s[k])||!Object.entries(s[k]).every(([i,v])=>/^\d+$/.test(i)&&int(+i,0,n-1)&&int(v,lo,hi))))return false;
  const rows=v=>Array.isArray(v)&&v.length<=L.rows&&v.every((r,i)=>int(r,0,L.rows-1)&&(!i||v[i-1]<r)),part=(v,of)=>v===undefined||rows(v)&&(set=>v.every(r=>set.has(r)))(new Set(of||[]));
  if(s.hide!==undefined&&!rows(s.hide)||!part(s.fh,s.hide)||!part(s.fm,s.fh))return false;
  if(s.charts!==undefined&&(!Array.isArray(s.charts)||!int(s.charts.length,1,G.LIMIT.charts)||!s.charts.every(G.valid)))return false;
  if(s.flt!==undefined&&!goodFilter(s.flt))return false;
  if(s.fr!==undefined&&(!Array.isArray(s.fr)||s.fr.length!==2||!int(s.fr[0],0,20)||!int(s.fr[1],0,8)))return false;
  return s.merge===undefined||Array.isArray(s.merge)&&s.merge.length<=500&&s.merge.every(m=>typeof m==='string'&&/^[A-Z]{1,3}\d{1,5}:[A-Z]{1,3}\d{1,5}$/.test(m)&&(q=>q&&q[2]<L.rows&&q[3]<L.cols)(boxOf(m)));
 }
 function boxOf(ref){const q=J.readRef(ref);return q&&J.box(q);}
 const goodPic=p=>p===null||only(p,['t','w','h','c','m','g'])&&(p.g===undefined||G.validPicture(p.g))&&typeof p.t==='string'&&p.t.length<=60&&[p.w,p.h].every(a=>Array.isArray(a)&&a.length<=40&&a.every(v=>int(v,8,600)))&&int(p.m,0,99999)&&Array.isArray(p.c)&&p.c.length<=600&&
  p.c.every(q=>Array.isArray(q)&&q.length===5&&int(q[0],0,39)&&int(q[1],0,39)&&typeof q[2]==='string'&&q[2].length<=120&&['l','c','r','x'].includes(q[3])&&int(q[4],0,L.styles));
 function valid(s){
  if(!only(s,['v','demo','active','pic','sheets','styles','names'])||s.v!==1||typeof s.demo!=='boolean'||!goodPic(s.pic)||!Array.isArray(s.sheets)||!int(s.sheets.length,1,L.sheets)||!int(s.active,0,s.sheets.length-1))return false;
  if(!Array.isArray(s.styles)||!int(s.styles.length,1,L.styles)||!s.styles.every(goodStyle)||Object.keys(s.styles[0]).length)return false;
  if(!s.sheets.every(q=>goodSheet(q,s.styles.length))||new Set(s.sheets.map(q=>q.name.toLowerCase())).size!==s.sheets.length||total(s)>L.cells)return false;
  return plain(s.names)&&Object.keys(s.names).length<=200&&Object.entries(s.names).every(([n,f])=>NAME.test(n)&&typeof f==='string'&&f.length>0&&f.length<=L.formula);
 }
 // Without the data: {closed:1, demo, late, pic, styles}, the picture and the look of its cells.
 const validClosed=s=>only(s,['closed','demo','late','pic','styles'])&&s.closed===1&&typeof s.demo==='boolean'&&typeof s.late==='boolean'&&!!s.pic&&goodPic(s.pic)&&Array.isArray(s.styles)&&int(s.styles.length,1,601)&&
  s.styles.every(q=>only(q,['b','i','c','f','e'])&&goodStyle(q))&&!Object.keys(s.styles[0]).length&&s.pic.c.every(q=>q[4]<s.styles.length);
 const blank=()=>({v:1,demo:false,active:0,pic:null,sheets:[{name:'List1',cells:{}}],styles:[{}],names:{}});
 const fromBook=b=>({v:1,demo:false,active:0,pic:null,sheets:b.sheets,styles:b.styles,names:b.names||{}});
 // A deep copy; the cells are strings, numbers and [value, style], so this is several times faster than structuredClone on a large table.
 const clone=s=>({...structuredClone({...s,sheets:[]}),sheets:s.sheets.map(q=>{const cells={};for(const a in q.cells){const e=q.cells[a];cells[a]=Array.isArray(e)?[e[0],e[1]]:e;}const o={};for(const k in q)o[k]=k==='cells'?cells:structuredClone(q[k]);return o;})});
 // Cells in the order of rows, so that a saved step differs from the one before in one place only.
 function tidy(s){
  for(const q of s.sheets){
   // New cells are at the end: the cells before the first one out of order are already sorted, the rest is merged into them.
   const keys=Object.keys(q.cells),at=keys.map(a=>{const p=parseAddr(a);return p[0]*L.cols+p[1];});let n=1;while(n<at.length&&at[n]>at[n-1])n++;if(n>=at.length)continue;
   const rest=Array.from({length:at.length-n},(_,i)=>n+i).sort((x,y)=>at[x]-at[y]),cells={};let i=0;for(const k of rest){while(i<n&&at[i]<at[k]){cells[keys[i]]=q.cells[keys[i]];i++;}cells[keys[k]]=q.cells[keys[k]];}for(;i<n;i++)cells[keys[i]]=q.cells[keys[i]];q.cells=cells;
  }
  return s;
 }

 // ---------- cells ----------
 const raw=(s,si,r,c)=>rawOf(s.sheets[si].cells[key(r,c)]),look=(s,si,r,c)=>s.styles[styleOf(s.sheets[si].cells[key(r,c)])];
 // Index of a style; unused ones are dropped when the list is full.
 function styleIndex(s,style){
  const o={};for(const k of Object.keys(VALID))if(style[k])o[k]=style[k];const t=JSON.stringify(o);let i=s.styles.findIndex(q=>JSON.stringify(q)===t);if(i>=0)return i;
  if(s.styles.length>=L.styles)stop('Radna knjiga ima najviše '+L.styles+' različitih izgleda ćelija.');
  return s.styles.push(o)-1;
 }
 function cleanStyles(s){
  const map=new Map([[0,0]]),list=[{}];
  for(const q of s.sheets)for(const [a,e] of Object.entries(q.cells))if(Array.isArray(e)){if(!map.has(e[1])){map.set(e[1],list.length);list.push(s.styles[e[1]]);}q.cells[a]=[e[0],map.get(e[1])];}
  s.styles=list;return map;
 }
 // Writes one cell and returns the change for the model. style undefined keeps the look the cell has.
 function put(s,si,r,c,value,style){
  if(r<0||c<0||r>=L.rows||c>=L.cols)stop('List ima najviše '+L.rows+' redaka i '+L.cols+' stupaca.');
  if(typeof value==='string'&&value.length>(isFormula(value)?L.formula:L.text))stop(isFormula(value)?'Formula je preduga (najviše '+L.formula+' znakova).':'Tekst u ćeliji može imati najviše '+L.text+' znakova.');
  const cells=s.sheets[si].cells,a=key(r,c),x=style??styleOf(cells[a]);if(value==='')value=null;
  if(value===null&&!x)delete cells[a];else{if(!(a in cells)&&total(s)>=L.cells)stop('Radna knjiga ima najviše '+L.cells+' popunjenih ćelija.');cells[a]=entry(value,x);}
  return [si,r,c,value];
 }
 // Many cells at once: the limit is checked once, before anything is written. list: [[r,c,value,style]].
 function putAll(s,si,list){
  const cells=s.sheets[si].cells;let n=total(s);
  for(const [r,c,v,x] of list){if(r<0||c<0||r>=L.rows||c>=L.cols)stop('To ne stane: list ima najviše '+L.rows+' redaka i '+L.cols+' stupaca.');const a=key(r,c),stays=v!==null&&v!==''||(x??styleOf(cells[a]));n+=(stays?1:0)-(a in cells?1:0);}
  if(n>L.cells)stop('To ne stane: radna knjiga ima najviše '+L.cells+' popunjenih ćelija.');
  return list.map(([r,c,v,x])=>{const a=key(r,c),y=x??styleOf(cells[a]);if(v==='')v=null;if(v===null&&!y)delete cells[a];else cells[a]=entry(v,y);return [si,r,c,v];});
 }
 const cover=(s,si,[r1,c1,r2,c2],fn)=>{for(const a of Object.keys(s.sheets[si].cells)){const [r,c]=parseAddr(a);if(r>=r1&&r<=r2&&c>=c1&&c<=c2)fn(r,c,a);}};
 // Text typed into a cell. A suggested number format is taken only when the cell has none.
 function type(s,si,r,c,text){
  const q=F.read(text),x=s.sheets[si].cells[key(r,c)],own=s.styles[styleOf(x)];
  const suggested=q.n||(isFormula(q.raw)&&!own.n?formatOf(s,si,q.raw):undefined);
  return put(s,si,r,c,q.raw,suggested&&(!own.n||own.n!==suggested&&q.n&&F.isDate(q.n)!==F.isDate(own.n))?styleIndex(s,{...own,n:suggested}):undefined);
 }
 // A formula takes the format of the first cell it reads (dates, amounts), as long as the result is of the same kind.
 function formatOf(s,si,f){
  const m=/^=(?:(?:SUM|AVERAGE|MIN|MAX|ROUND|SUMIFS?|AVERAGEIFS?)\()?\$?([A-Z]{1,3})\$?(\d{1,5})(?::\$?[A-Z]{1,3}\$?\d{1,5})?(?:[)+\-,]|$)/.exec(f);if(!m)return undefined;
  const n=look(s,si,+m[2]-1,J.colIndex(m[1])).n;return n&&(!F.isDate(n)||/^=\$?[A-Z]+\$?\d+([+-]\d+)?$|^=(MIN|MAX)\(/.test(f))?n:undefined;
 }
 // Changes of an area pass over hidden rows: what is not seen is not changed.
 const hidden=(s,si)=>new Set(s.sheets[si].hide||[]),visible=(s,si,r1,r2)=>{const h=hidden(s,si),out=[];for(let r=r1;r<=r2;r++)if(!h.has(r))out.push(r);return out;};
 const anyHidden=(s,si,r1,r2)=>(s.sheets[si].hide||[]).some(r=>r>=r1&&r<=r2),HIDDEN='Odabrani redci su skriveni.';
 // The first n visible rows from r on.
 const nextRows=(s,si,r,n)=>{const h=hidden(s,si),out=[];for(;out.length<n;r++)if(!h.has(r))out.push(r);return out;};
 const clear=(s,si,box)=>{const list=[],h=hidden(s,si);cover(s,si,box,(r,c)=>{if(!h.has(r)&&raw(s,si,r,c)!==null)list.push([r,c,null]);});return putAll(s,si,list);};
 // patch: {b:1, n:'0%', c:''}; an empty value removes the property.
 function restyle(s,si,box,patch){
  const [r1,c1,r2,c2]=box,cells=s.sheets[si].cells,h=hidden(s,si),plain=Object.values(patch).every(v=>!v),memo=new Map(),next=x=>{let y=memo.get(x);if(y===undefined)memo.set(x,y=styleIndex(s,{...s.styles[x],...patch}));return y;};
  // Whole rows and columns change only the cells that have something; a smaller area is formatted cell by cell, also where it is empty.
  if((r2-r1+1)*(c2-c1+1)>4000||plain){cover(s,si,box,(r,c,a)=>{if(h.has(r))return;const x=next(styleOf(cells[a])),v=rawOf(cells[a]);if(v===null&&!x)delete cells[a];else cells[a]=entry(v,x);});return;}
  const list=[];for(const r of visible(s,si,r1,r2))for(let c=c1;c<=c2;c++)list.push([r,c,raw(s,si,r,c),next(styleOf(cells[key(r,c)]))]);putAll(s,si,list);
 }
 // Lines of an area: 'all', 'out', 'bottom', 'top' or 'none'.
 function borders(s,si,[r1,c1,r2,c2],kind){
  if((r2-r1+1)*(c2-c1+1)>4000)stop('Rubovi se mogu postaviti na najviše 4000 ćelija odjednom.');
  const list=[],shown=visible(s,si,r1,r2);for(const r of shown)for(let c=c1;c<=c2;c++){
   const x=look(s,si,r,c),e=kind==='all'?'tblr':kind==='none'?'':[...'tblr'].filter(q=>(x.e||'').includes(q)||(kind==='out'?{t:r===shown[0],b:r===shown.at(-1),l:c===c1,r:c===c2}[q]:kind==='top'?q==='t'&&r===shown[0]:q==='b'&&r===shown.at(-1))).join('');
   list.push([r,c,raw(s,si,r,c),styleIndex(s,{...x,e})]);
  }
  putAll(s,si,list);
 }

 // ---------- fill ----------
 const LISTS=[F.MONTHS,F.MONTHS.map(m=>m.slice(0,3)),['ponedjeljak','utorak','srijeda','četvrtak','petak','subota','nedjelja'],['pon','uto','sri','čet','pet','sub','ned']];
 const same=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
 // Continues a line of values: returns k => value for k = n, n+1, … and also for negative k.
 function series(v,isDate){
  const n=v.length,repeat=k=>v[((k%n)+n)%n];
  if(v.every(q=>typeof q==='number')){
   if(n===1)return isDate?k=>v[0]+k:repeat;
   const steps=v.slice(1).map((q,i)=>q-v[i]);
   if(isDate&&steps[0]>=28){// the same day of every month (or every third month, or year)
    const d=v.map(J.toYmd),m=d.map(q=>q[0]*12+q[1]),gap=m[1]-m[0];
    if(d.every(q=>q[2]===d[0][2])&&m.every((q,i)=>!i||q-m[i-1]===gap))return k=>{const t=m[0]-1+gap*k,y=Math.floor(t/12),last=new Date(Date.UTC(y,t-y*12+1,0)).getUTCDate();return J.fromYmd(y,t-y*12+1,Math.min(d[0][2],last));};
   }
   return steps.every(q=>same(q,steps[0]))?k=>J.round(v[0]+(v.at(-1)-v[0])/(n-1)*k,12):repeat;
  }
  if(!v.every(q=>typeof q==='string'))return repeat;
  const low=v.map(q=>q.toLowerCase());
  for(const list of LISTS){
   const at=low.map(q=>list.indexOf(q)),m=list.length;if(at.includes(-1))continue;const step=n>1?(at[1]-at[0]+m)%m:1;if(!at.every((q,i)=>!i||(q-at[i-1]+m)%m===step))return repeat;
   const form=v[0]===v[0].toUpperCase()?q=>q.toUpperCase():v[0][0]!==low[0][0]?q=>q[0].toUpperCase()+q.slice(1):q=>q;return k=>form(list[(((at[0]+step*k)%m)+m)%m]);
  }
  const p=v.map(q=>/^([^]*?)(\d{1,9})(\D{0,3})$/.exec(q));
  if(p.every(Boolean)&&p.every(q=>q[1]===p[0][1]&&q[3]===p[0][3])){
   const d=p.map(q=>+q[2]),step=n>1?d[1]-d[0]:1,wide=p[0][2][0]==='0'?p[0][2].length:0;if(!d.every((q,i)=>!i||q-d[i-1]===step))return repeat;
   return k=>{const q=d[0]+step*k;return q<0?repeat(k):p[0][1]+String(q).padStart(wide,'0')+p[0][3];};
  }
  return repeat;
 }
 // src was dragged to dst (src is inside dst); the rest of dst is filled, line by line. plain: copy without continuing the series.
 // Down a column only the visible rows count, so a series goes on past hidden ones.
 function fill(s,si,src,dst,plain=false){
  const down=dst[0]<src[0]||dst[2]>src[2],list=[];
  if((dst[2]-dst[0]+1)*(dst[3]-dst[1]+1)>L.cells)stop('Odjednom se može ispuniti najviše '+L.cells+' ćelija.');
  const rows=visible(s,si,dst[0],dst[2]),from=rows.filter(r=>r>=src[0]&&r<=src[2]);if(!from.length)stop(HIDDEN);
  const n=down?from.length:src[3]-src[1]+1,first=rows.indexOf(from[0]),lines=down?Array.from({length:src[3]-src[1]+1},(_,i)=>src[1]+i):from;
  for(const i of lines){
   const at=k=>down?[from[k],i]:[i,src[1]+k],v=Array.from({length:n},(_,k)=>raw(s,si,...at(k))),x=Array.from({length:n},(_,k)=>styleOf(s.sheets[si].cells[key(...at(k))]));
   const formulas=v.some(q=>isFormula(q)||q===null||typeof q==='string'&&q[0]==="'"),next=plain||formulas?null:series(v,F.isDate(s.styles[x[0]].n));
   for(let k=down?-first:dst[1]-src[1],end=down?rows.length-1-first:dst[3]-src[1];k<=end;k++){
    if(k>=0&&k<n)continue;const m=((k%n)+n)%n,[r,c]=down?[rows[first+k],i]:[i,src[1]+k];let q=next?next(k):v[m];
    if(isFormula(q))q=J.shift(q,down?r-from[m]:0,down?0:k-m);list.push([r,c,q,x[m]]);
   }
  }
  return putAll(s,si,list);
 }

 // ---------- copy, cut, paste ----------
 // The visible rows only; rows: where each row of the block comes from, skipped: how many hidden rows were passed over.
 function copy(s,si,[r1,c1,r2,c2]){
  const [R,C]=used(s.sheets[si]),end=Math.min(r2,Math.max(R,r1)),w=Math.min(c2,Math.max(C,c1))-c1+1,rows=visible(s,si,r1,end),at=new Map(rows.map((r,i)=>[r,i])),cells=[];
  cover(s,si,[r1,c1,r2,c2],(r,c,a)=>{if(!at.has(r))return;const e=s.sheets[si].cells[a];cells.push([at.get(r),c-c1,rawOf(e),s.styles[styleOf(e)]]);});
  return {sheet:s.sheets[si].name,box:[r1,c1,end,c1+w-1],rows,h:rows.length,w,skipped:end-r1+1-rows.length,cells};
 }
 // What another program gets for a cell, written as in the CSV export.
 function clipText(v,style){const t=TablXlsx.valueText(v,style);return typeof v==='string'&&/^[=+\-@\t\r]/.test(t)?"'"+t:t;}
 // to: the selected area; when it holds the block a whole number of times, the block is repeated. Returns {changes, box}.
 function paste(s,si,to,block,what='all'){
  const [r0,c0,r9,c9]=to,H=visible(s,si,r0,r9).length,W=c9-c0+1,rows=r9-r0+1<L.rows&&H%block.h===0?H/block.h:1,cols=W%block.w===0&&W<L.cols?W/block.w:1,list=[],own=s.sheets[si].name,memo=new Map();
  if(rows*cols*block.h*block.w>L.cells*4)stop('To je previše ćelija odjednom.');
  if(!H)stop(HIDDEN);const line=nextRows(s,si,r0,block.h*rows);
  const grid=new Map(block.cells.map(q=>[q[0]+'/'+q[1],q])),style=o=>{let x=memo.get(o);if(x===undefined)memo.set(o,x=styleIndex(s,o));return x;};
  for(let i=0;i<block.h*rows;i++)for(let j=0;j<block.w*cols;j++){
   const q=grid.get(i%block.h+'/'+j%block.w),r=line[i],c=c0+j;let v=q?q[2]:null;
   if(isFormula(v)&&block.box)v=J.shift(v,r-(block.rows?block.rows[i%block.h]:block.box[0]+i%block.h),c-block.box[1]-j%block.w);
   if(what==='values')list.push([r,c,q?.[4]??v,undefined]);else if(what==='look')list.push([r,c,raw(s,si,Math.min(r,L.rows-1),Math.min(c,L.cols-1)),q?style(q[3]):0]);else list.push([r,c,v,q?q[3]?style(q[3]):undefined:block.box?0:undefined]);
  }
  void own;return {changes:putAll(s,si,list),box:[line[0],c0,line.at(-1),c0+block.w*cols-1]};
 }
 // Text from another program: TablXlsx.readText gives rows of {raw, n}.
 function pasteText(s,si,r,c,rows){
  const list=[],line=nextRows(s,si,r,rows.length);rows.forEach((q,i)=>q.forEach((v,j)=>{const own=look(s,si,Math.min(line[i],L.rows-1),Math.min(c+j,L.cols-1));let t=v.raw;if(typeof t==='string'&&t.length>L.text)t=t.slice(0,L.text);list.push([line[i],c+j,t,v.n&&!own.n?styleIndex(s,{...own,n:v.n}):undefined]);}));
  return {changes:putAll(s,si,list),box:[line[0]??r,c,line.at(-1)??r,c+Math.max(1,...rows.map(q=>q.length))-1]};
 }
 const everyFormula=(s,fn)=>{for(const q of s.sheets)for(const [a,e] of Object.entries(q.cells)){const v=rawOf(e);if(isFormula(v)){const f=fn(v,q.name);if(f!==v)q.cells[a]=entry(f.length>L.formula?'=#REF!':f,styleOf(e));}}for(const [n,f] of Object.entries(s.names))s.names[n]=fn('='+f,'').slice(1);charts(s,fn);};
 // Charts and the filter read ranges, which follow every change like formulas; a chart without any values left is removed.
 function charts(s,fn){
  for(const q of s.sheets){
   const go=t=>{if(!t)return t;const f=fn('='+t,q.name).slice(1);return G.readOne(f)?f:'';};
   if(q.flt){q.fh=[...J.filteredRows(q)];const f=go(q.flt.a),b=f&&boxOf(f);if(b&&f.includes(':')&&!f.includes('!')&&b[0]!==b[2]&&q.flt.c<=b[3]-b[1])q.flt.a=f;else release(q);}
   if(!q.charts)continue;q.charts=q.charts.map(g=>({...g,l:go(g.l),s:g.s.map(v=>({n:go(v.n),v:go(v.v)})).filter(v=>v.v)})).filter(g=>g.s.length);if(!q.charts.length)delete q.charts;
  }
 }
 // The chart that stands for the table in the note: [sheet, index] or null.
 function face(s){for(const [i,q] of s.sheets.entries()){const k=(q.charts||[]).findIndex(g=>g.f);if(k>=0)return [i,k];}return null;}
 function setFace(s,si,k){for(const q of s.sheets)for(const g of q.charts||[])delete g.f;if(si!==undefined)s.sheets[si].charts[k].f=1;}
 function addChart(s,si,g){
  const list=s.sheets[si].charts||[];if(list.length>=G.LIMIT.charts)stop('Na listu može biti najviše '+G.LIMIT.charts+' grafikona.');if(!G.valid(g))stop('Grafikon se od toga ne može napraviti.');
  list.push(g);s.sheets[si].charts=list;return list.length-1;
 }
 function dropChart(s,si,k){const q=s.sheets[si];q.charts.splice(k,1);if(!q.charts.length)delete q.charts;}

 // ---------- sort and filter ----------
 // A row that adds up or summarizes rows above it is not a record.
 function totals(s,si,r,c1,c2){
  let sums=0,filled=0;for(let c=c1;c<=c2;c++){const f=raw(s,si,r,c);if(f===null)continue;filled++;if(typeof f==='string'&&/^=(SUM|SUBTOTAL|AVERAGE|COUNT|COUNTA|MAX|MIN)\(/.test(f)&&J.lex(f.slice(1)).some(w=>w.t==='ref'&&w.v.s===null&&J.box(w.v)[2]<r))sums++;}
  return sums>0&&sums>=filled/2;
 }
 // The filled block around one cell, or the selection without its empty end; head: the first row holds names.
 // headed: what the student says about that (true or false); null leaves it to the rules here.
 function table(s,si,[r1,c1,r2,c2],get,headed=null){
  const [R,C]=used(s.sheets[si]);
  if(r1===r2&&c1===c2)[r1,c1,r2,c2]=J.region(s.sheets[si].cells,[r1,c1,r2,c2]);
  r2=Math.min(r2,R);c2=Math.min(c2,C);if(r2<=r1||c2<c1)stop('Odaberi tablicu s više redaka ili ćeliju u njoj.');
  // A formula that is still being calculated counts as `pending`.
  const row=(r,pending)=>{const v=[];for(let c=c1;c<=c2;c++){const q=get(si,r,c);v.push(q===undefined&&raw(s,si,r,c)!==null?pending:q??null);}return v;},count=v=>v.filter(q=>q!==null).length;while(r2-r1>1&&c2>c1&&count(row(r1,''))<2)r1++;// a title above the table stays
  const a=row(r1,''),b=row(r1+1,0),texts=v=>v.every(q=>q===null||typeof q==='string');
  // Names next to consecutive years are a header as well.
  const y=a.filter(q=>typeof q==='number'),years=y.length>1&&y.length<a.length&&a.every(q=>q===null||typeof q==='string'||typeof q==='number')&&y.every((q,i)=>Number.isInteger(q)&&q>=1800&&q<=2200&&(!i||q===y[i-1]+1));
  const head=headed??(years||count(a)>0&&texts(a)&&(!texts(b)||a.some((_,i)=>look(s,si,r1,c1+i).b&&!look(s,si,r1+1,c1+i).b)));
  let end=r2;while(end-r1>1&&totals(s,si,end,c1,c2))end--;
  return {box:[r1,c1,end,c2],head,foot:end<r2};
 }
 // The filtered table together with the rows written under it since it was filtered.
 function filterArea(s,si){
  const f=s.sheets[si].flt;if(!f)return null;const b=boxOf(f.a),full=r=>{for(let c=b[1];c<=b[3];c++)if(raw(s,si,r,c)!==null)return true;return false;};
  while(b[2]+1<L.rows&&full(b[2]+1)&&!totals(s,si,b[2]+1,b[1],b[3]))b[2]++;return b;
 }
 const rank=v=>v===null||v===''?4:J.isErr(v)?3:typeof v==='boolean'?2:typeof v==='string'?1:0,compare=new Intl.Collator('hr',{sensitivity:'base'}).compare;
 // Sorts whole rows of the table by one column. Empty cells stay at the end; equal rows keep their order. Returns the number of formulas that read other rows.
 function sort(s,si,t,col,down,get){
  const [r1,c1,r2,c2]=t.box,top=r1+(t.head?1:0),q=s.sheets[si];if(col<c1||col>c2)stop('Stupac za sortiranje mora biti u tablici.');if(r2<=top)stop('Nema se što sortirati.');
  if((q.merge||[]).some(m=>{const b=boxOf(m);return b[0]<=r2&&b[2]>=top&&b[1]<=c2&&b[3]>=c1;}))stop('Tablica sa spojenim ćelijama ne može se sortirati. Najprije ih razdvoji.');
  if((q.hide||[]).some(r=>r>=top&&r<=r2))stop('Najprije prikaži sve retke, da se skriveni ne bi izostavili.');
  const order=Array.from({length:r2-top+1},(_,i)=>{const v=get(si,top+i,col);if(v===undefined)stop('Pričekaj da izračun završi.');return {i,v,k:rank(v)};}).sort((a,b)=>a.k-b.k&&(a.k>2||b.k>2)?a.k-b.k:((a.k-b.k||(a.k===0?a.v-b.v:a.k===1?compare(a.v,b.v):a.k===2?a.v-b.v:0))*(down?-1:1)||a.i-b.i));
  const list=[];let far=0;order.forEach(({i},j)=>{for(let c=c1;c<=c2;c++){const e=q.cells[key(top+i,c)];let v=rawOf(e);if(isFormula(v)&&i!==j){if(J.lex(v.slice(1)).some(w=>w.t==='ref'&&w.v.s===null&&w.v.k==='cell'&&[w.v.a,w.v.b].some(p=>p&&!p[2]&&p[0]!==top+i)))far++;v=J.shift(v,j-i,0);}list.push([top+j,c,v,styleOf(e)]);}});
  putAll(s,si,list);return far;
 }
 // Leaves only the rows whose cell in the column fits; the others are hidden. Returns how many stay.
 function filter(s,si,t,col,op,text,get){
  const [r1,c1,r2,c2]=t.box,q=s.sheets[si];if(!t.head)stop('Za filtar tablica u prvom retku treba nazive stupaca.');if(col<c1||col>c2)stop('Stupac za filtar mora biti u tablici.');text=text.trim();if(!text)stop('Upiši vrijednost za usporedbu.');if(text.length>200)stop('Vrijednost je preduga.');
  let v=text;if(op!=='*'){const n=F.read(text).raw;if(typeof n==='number')v=n;else if(op!=='='&&op!=='<>')stop('Za usporedbu veće ili manje upiši broj ili datum.');}
  const low=String(v).toLowerCase(),same=w=>typeof v==='number'?typeof w==='number'&&Math.abs(w-v)<=1e-12*Math.max(1,Math.abs(v)):String(w??'').toLowerCase()===low,fits=(w,r)=>op==='='?same(w):op==='<>'?!same(w):op==='*'?(w===null?'':F.show(w,look(s,si,r,col).n).text).toLowerCase().includes(low):typeof w==='number'&&(op==='>'?w>v:op==='<'?w<v:op==='>='?w>=v:w<=v);
  const was=new Set(J.filteredRows(q)),again=new Set(q.fm||[]),manual=new Set((q.hide||[]).filter(r=>!was.has(r)||again.has(r)));
  const inside=[];let left=0,seen=0;for(let r=r1+1;r<=r2;r++){const w=get(si,r,col);if(w===undefined)stop('Pričekaj da izračun završi.');if(fits(w,r)){left++;if(!manual.has(r))seen++;}else inside.push(r);}
  if(!left)stop('Nijedan redak ne zadovoljava taj uvjet.');
  q.flt={a:key(r1,c1)+':'+key(r2,c2),c:col-c1,o:op,v};q.fh=inside;setRows(q,'fm',inside.filter(r=>manual.has(r)));setRows(q,'hide',sorted([...manual,...inside]));return seen;
 }
 const sorted=list=>[...new Set(list)].sort((a,b)=>a-b),setRows=(q,k,list)=>{if(list.length)q[k]=list;else delete q[k];};
 // Removes the filter and shows its rows; rows hidden by hand stay hidden.
 function release(q){
  const again=new Set(q.fm||[]),off=new Set(J.filteredRows(q).filter(r=>!again.has(r)));setRows(q,'hide',(q.hide||[]).filter(r=>!off.has(r)));delete q.flt;delete q.fh;delete q.fm;
 }
 const unfilter=(s,si)=>release(s.sheets[si]);
 function hideRows(s,si,r1,r2){
  const q=s.sheets[si],fh=J.filteredRows(q),set=new Set(fh),list=Array.from({length:r2-r1+1},(_,i)=>r1+i);if(q.flt)q.fh=[...fh];
  setRows(q,'fm',sorted([...(q.fm||[]),...list.filter(r=>set.has(r))]));setRows(q,'hide',sorted([...(q.hide||[]),...list]));
 }
 function showRows(s,si){for(const k of ['hide','flt','fh','fm'])delete s.sheets[si][k];}
 // Moves a block; formulas that read it follow, also from other sheets. The whole model has to be calculated again.
 function move(s,from,box,to,r,c){
  const [r1,c1,r2,c2]=box,dr=r-r1,dc=c-c1,a=s.sheets[from],b=s.sheets[to];if(r+r2-r1>=L.rows||c+c2-c1>=L.cols)stop('To ne stane na list.');if(from===to&&!dr&&!dc)return;
  if(anyHidden(s,from,r1,r2)||anyHidden(s,to,r,r+r2-r1))stop('Izrezani dio ili mjesto lijepljenja ima skrivene retke. Prikaži sve retke ili umjesto toga kopiraj.');
  const taken=[];cover(s,from,box,(i,j,k)=>{taken.push([i,j,a.cells[k]]);});for(const [i,j] of taken)delete a.cells[key(i,j)];
  cover(s,to,[r,c,r+r2-r1,c+c2-c1],(i,j,k)=>{delete b.cells[k];});
  for(const [i,j,e] of taken){let v=rawOf(e);if(from!==to&&isFormula(v))v=J.rewrite(v,q=>q.s===null?{...q,s:a.name}:q);b.cells[key(i+dr,j+dc)]=entry(v,styleOf(e));}
  everyFormula(s,(f,own)=>J.follow(f,own,a.name,box,dr,dc,b.name));
 }

 // ---------- rows, columns, sheets ----------
 // Moves what belongs to rows or columns. go: new place of a line, -1 when it is removed; edge: where a removed line was;
 // frozen: the new number of frozen lines; adjust: the same change for one formula.
 function remap(s,si,axis,go,edge,frozen,adjust){
  const q=s.sheets[si],most=axis?L.cols:L.rows,cells={};
  for(const [a,e] of Object.entries(q.cells)){const p=parseAddr(a);p[axis]=go(p[axis]);if(p[axis]>=0&&p[axis]<most)cells[key(...p)]=e;}
  q.cells=cells;const k=axis?'w':'h';if(q[k]){q[k]=Object.fromEntries(Object.entries(q[k]).map(([i,v])=>[go(+i),v]).filter(([i])=>i>=0&&i<most));if(!Object.keys(q[k]).length)delete q[k];}
  let column;
  if(!axis){// filtered rows move also when the file they came from brought no filter
   if(q.flt)q.fh=[...J.filteredRows(q)];for(const k of ['fh','fm'])if(q[k])q[k]=q[k].map(go).filter(i=>i>=0&&i<most);
   if(!q.flt&&!q.fh?.length)delete q.fh;if(!q.fm?.length)delete q.fm;
  }
  // The column of the filter is counted from the left side of its table; without that column there is no filter.
  else if(q.flt){const p=go(boxOf(q.flt.a)[1]+q.flt.c);if(p<0)release(q);else{column=p;q.flt.c=0;}}
  if(!axis&&q.hide){q.hide=q.hide.map(go).filter(i=>i>=0&&i<most);if(!q.hide.length)delete q.hide;}
  if(q.merge){const list=[];for(const m of q.merge){const b=boxOf(m),lo=go(b[axis]),hi=go(b[axis+2]);const x=lo<0?edge(b[axis]):lo,y=hi<0?edge(b[axis+2])-1:Math.min(hi,most-1);if(y<x)continue;b[axis]=x;b[axis+2]=y;if(b[0]!==b[2]||b[1]!==b[3])list.push(key(b[0],b[1])+':'+key(b[2],b[3]));}if(list.length)q.merge=list;else delete q.merge;}
  if(q.fr){q.fr[axis]=Math.min(axis?8:20,frozen(q.fr[axis]));if(!q.fr[0]&&!q.fr[1])delete q.fr;}
  everyFormula(s,adjust);
  if(column!==undefined&&q.flt)q.flt.c=column-boxOf(q.flt.a)[1];
 }
 // n > 0 inserts empty lines before `at`, n < 0 removes them. axis 0: rows, 1: columns.
 function lines(s,si,axis,at,n){
  const q=s.sheets[si],last=used(q)[axis],most=axis?L.cols:L.rows;if(n>0&&last>=at&&last+n>=most)stop('Zadnji '+(axis?'stupci':'redci')+' su popunjeni, pa nema mjesta za nove.');
  remap(s,si,axis,i=>i<at?i:n>0?i+n:i<at-n?-1:i+n,()=>at,v=>at<v?Math.max(at,v+n):v,(f,own)=>J.adjust(f,own,q.name,axis,at,n));
 }
 // Removes the visible rows from r1 to r2. Returns {gone, kept}: how many were removed and how many hidden rows stayed.
 function removeRows(s,si,r1,r2){
  const q=s.sheets[si],list=visible(s,si,r1,r2),gone=new Set(list);if(!list.length)stop(HIDDEN);
  const before=new Int32Array(L.rows+1);for(let i=0;i<L.rows;i++)before[i+1]=before[i]+ +gone.has(i);
  const edge=i=>i-before[i];
  remap(s,si,0,i=>gone.has(i)?-1:edge(i),edge,edge,(f,own)=>J.drop(f,own,q.name,before));
  return {gone:list.length,kept:r2-r1+1-list.length};
 }
 function size(s,si,axis,list,px){const q=s.sheets[si],k=axis?'w':'h',o=q[k]||={};for(const i of list)if(px)o[i]=Math.round(Math.max(axis?24:16,Math.min(axis?600:400,px)));else delete o[i];if(!Object.keys(o).length)delete q[k];}
 const freeName=(s,base)=>{let n=base;for(let i=2;s.sheets.some(q=>q.name.toLowerCase()===n.toLowerCase());i++)n=base.slice(0,L.name-4).trim()+' '+i;return n;};
 function addSheet(s,copyOf){
  if(s.sheets.length>=L.sheets)stop('Radna knjiga ima najviše '+L.sheets+' listova.');
  if(copyOf===undefined){let i=s.sheets.length+1;while(s.sheets.some(q=>q.name.toLowerCase()==='list'+i))i++;s.sheets.push({name:'List'+i,cells:{}});return s.sheets.length-1;}
  const q=structuredClone(s.sheets[copyOf]);if(total(s)+Object.keys(q.cells).length>L.cells)stop('Radna knjiga ima najviše '+L.cells+' popunjenih ćelija.');
  q.name=freeName(s,q.name);for(const g of q.charts||[])delete g.f;s.sheets.splice(copyOf+1,0,q);return copyOf+1;
 }
 function rename(s,si,name){
  name=name.trim();if(!sheetName(name))stop('Naziv lista ima 1 do '+L.name+' znakova, bez [ ] : * ? / \\ i bez navodnika na početku i kraju.');
  if(s.sheets.some((q,i)=>i!==si&&q.name.toLowerCase()===name.toLowerCase()))stop('List s tim nazivom već postoji.');
  const old=s.sheets[si].name;if(old===name)return;s.sheets[si].name=name;everyFormula(s,f=>J.renameSheet(f,old,name));
 }
 function removeSheet(s,si){
  if(s.sheets.length<2)stop('Radna knjiga mora imati barem jedan list.');
  const [q]=s.sheets.splice(si,1);everyFormula(s,f=>J.rewrite(f,r=>r.s!==null&&r.s.toLowerCase()===q.name.toLowerCase()?null:r));s.active=Math.min(s.active>si?s.active-1:s.active,s.sheets.length-1);
 }
 function moveSheet(s,si,to){if(to<0||to>=s.sheets.length)return;const [q]=s.sheets.splice(si,1);s.sheets.splice(to,0,q);s.active=to;}
 function merge(s,si,box,on){
  const q=s.sheets[si],hit=m=>{const b=boxOf(m);return b[0]<=box[2]&&box[0]<=b[2]&&b[1]<=box[3]&&box[1]<=b[3];},list=(q.merge||[]).filter(m=>!hit(m)),gone=[];
  if(on){
   if(box[0]===box[2]&&box[1]===box[3])stop('Za spajanje odaberi više ćelija.');if(anyHidden(s,si,box[0],box[2]))stop('Odabir ima skrivene retke. Prikaži sve retke pa spoji ćelije.');if(list.length>=500)stop('List ima najviše 500 spojenih područja.');
   cover(s,si,box,(r,c)=>{if((r!==box[0]||c!==box[1])&&raw(s,si,r,c)!==null)gone.push([r,c,null]);});list.push(key(box[0],box[1])+':'+key(box[2],box[3]));
  }
  if(list.length)q.merge=list;else delete q.merge;return putAll(s,si,gone);
 }

 // What the status bar adds up in a selection: the visible cells. Over hidden rows SUBTOTAL cells are left out, as SUBTOTAL does.
 function selected(s,si,[r1,c1,r2,c2],get){
  const [R,C]=used(s.sheets[si]),off=hidden(s,si),out={n:0,k:0,sum:0,bad:false,hidden:anyHidden(s,si,r1,r2),nested:false};
  const subtotal=v=>{if(!/^=SUBTOTAL\(/i.test(v))return false;try{const a=J.parse(v);return a.t==='fn'&&a.n==='SUBTOTAL';}catch{return false;}};
  for(let r=r1;r<=Math.min(r2,R);r++)if(!off.has(r))for(let c=c1;c<=Math.min(c2,C);c++){
   const v=get(si,r,c);if(v===null||v===undefined)continue;if(out.hidden&&subtotal(raw(s,si,r,c))){out.nested=true;continue;}
   out.k++;if(typeof v==='number'){out.n++;out.sum+=v;}else if(J.isErr(v))out.bad=true;
  }
  return out;
 }
 // The sum that „Zbroji” writes, as typed. Over hidden rows it is a SUBTOTAL, so that it matches the sum of the visible cells
 // in the status bar: 9 leaves out filtered rows, 109 also the ones hidden by hand. Without a filter on the sheet (an imported
 // one that was not carried over) .xlsx has all of them as hidden by hand, so 109 it is.
 function sumFormula(s,si,[r1,c1,r2,c2]){
  const q=s.sheets[si],ref=key(r1,c1)+(r1===r2&&c1===c2?'':':'+key(r2,c2)),off=(q.hide||[]).filter(r=>r>=r1&&r<=r2);if(!off.length)return '=SUM('+ref+')';
  const filtered=new Set(J.filteredRows(q)),hand=new Set(q.fm||[]);return '=SUBTOTAL('+(q.flt&&off.every(r=>filtered.has(r)&&!hand.has(r))?9:109)+';'+ref+')';
 }

 // ---------- picture for the note ----------
 const LOOKS={l:'l',c:'c',r:'r'},align=(v,x)=>x.a?LOOKS[x.a]:typeof v==='number'?'r':typeof v==='boolean'||J.isErr(v)?'c':'l';
 // Top left part of a sheet as shown: get(r,c) returns the value.
 // When a chart stands for the table, only the chart is kept. asked(sheet,r,c) reads any sheet.
 function picture(s,si,get,width=800,height=420,asked=(i,r,c)=>i===si?get(r,c):null){
  const q=s.sheets[si],[R,C]=used(q),w=[],h=[],hidden=new Set(q.hide||[]),rows=[];let x=0,y=0;
  for(let c=0;c<=C&&w.length<40;c++){const v=q.w?.[c]??80;if(x+v>width&&w.length)break;w.push(Math.min(v,width));x+=v;}
  for(let r=0;r<=R&&rows.length<40;r++){if(hidden.has(r))continue;const v=Math.max(20,q.h?.[r]??22);if(y+v>height&&rows.length)break;rows.push(r);h.push(Math.min(v,height));y+=v;}
  const c=[];rows.forEach((r,i)=>{for(let j=0;j<w.length&&c.length<600;j++){const e=q.cells[key(r,j)];if(e===undefined)continue;const v=get(r,j),z=styleOf(e),t=F.show(v,s.styles[z].n).text;if(t||s.styles[z].f||s.styles[z].e)c.push([i,j,t.slice(0,120),align(v,s.styles[z]),z]);}});
  const out={t:q.name,w,h,c,m:Math.max(0,R+1-(rows.at(-1)??-1)-1)},f=face(s);if(f){out.g=G.data(s,f[0],s.sheets[f[0]].charts[f[1]],(i,r,c)=>asked(i,r,c)).p;Object.assign(out,{t:s.sheets[f[0]].name,w:[],h:[],c:[],m:0});}return out;
 }
 return {TableLimit,valid,validClosed,clone,blank,fromBook,tidy,used,total,raw,look,styleOf,styleIndex,cleanStyles,put,putAll,cover,type,clear,restyle,borders,series,fill,copy,paste,pasteText,move,lines,size,addSheet,rename,removeSheet,moveSheet,merge,face,setFace,addChart,dropChart,table,filterArea,sort,filter,unfilter,hideRows,showRows,removeRows,sumFormula,selected,clipText,boxOf,picture,align,isFormula,sheetName};
})();
if(typeof module!=='undefined')module.exports=TablUredi;
