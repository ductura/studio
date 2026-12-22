'use strict';
// Studio Tablica: reading and writing .xlsx and CSV. A file from outside is untrusted: size, number of entries and unpacked size are limited,
// XML with a document type is refused (so no entities and nothing external), macros and links are never followed, and formulas go through TablJezgra.
// Whatever is not carried over is listed in plain words. The .xlsx is written with the zip of the .ductura package (DucturaPaket).
//  book {sheets:[{name, cells:{A1: value | [value, style]}, w:{column: px}, h:{row: px}, merge:['A1:B1'], hide:[row], fr:[rows, columns]}], styles:[{n,b,i,u,a,c,f,w,e}], names:{}}
//  style: n number format, b i u bold italic underline, a 'l' 'c' 'r', c text colour, f fill, w wrap, e borders (letters of tblr)
const TablXlsx=(()=>{
 const J=TablJezgra,F=TablFormat,L=J.LIMITS,{isErr}=J;
 const MAX={file:15e6,entries:3000,part:45e6,total:90e6,depth:100,tag:1e5,tags:6e5};
 class TableFileError extends Error{constructor(m){super(m);this.name='TableFileError';}}
 const stop=m=>{throw new TableFileError(m);};
 const DAMAGED='Datoteka je oštećena ili nije radna knjiga (.xlsx). Otvori je u programu u kojem je nastala i spremi ponovno kao .xlsx.';
 const TOO_MUCH='Radna knjiga sadrži previše teksta i formula. Obriši listove koje ne trebaš pa je uvezi ponovno.';
 const count=(n,one,few,many)=>n+' '+(n%10===1&&n%100!==11?one:[2,3,4].includes(n%10)&&![12,13,14].includes(n%100)?few:many);

 // ---------- zip ----------
 async function openZip(bytes){
  if(bytes.length>MAX.file)stop('Datoteka je veća od '+MAX.file/1e6+' MB.');
  if(bytes[0]===0xd0&&bytes[1]===0xcf)stop('Ovo je stari format (.xls) ili radna knjiga zaštićena lozinkom. Otvori je u svom programu i spremi kao .xlsx bez lozinke.');
  if(bytes[0]!==80||bytes[1]!==75)stop('Ovo nije radna knjiga (.xlsx).');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),n=bytes.length;let e=n-22;
  try{
   while(e>=Math.max(0,n-65557)&&!(u32(e)===0x06054b50&&e+22+u16(e+20)===n))e--;
   if(e<Math.max(0,n-65557))stop(DAMAGED);
   const total=u16(e+10),dir=new Map();if(total>MAX.entries)stop('Radna knjiga ima previše dijelova.');
   for(let i=0,p=u32(e+16);i<total;i++){
    if(u32(p)!==0x02014b50)stop(DAMAGED);const len=u16(p+28),name=new TextDecoder().decode(bytes.subarray(p+46,p+46+len)).replace(/^\/+/,'').replaceAll('\\','/').toLowerCase();
    if(u16(p+8)&1)stop('Radna knjiga je zaštićena lozinkom.');if(dir.has(name))stop(DAMAGED);
    dir.set(name,{at:u32(p+42),packed:u32(p+20),size:u32(p+24),crc:u32(p+16),method:u16(p+10)});p+=46+len+u16(p+30)+u16(p+32);
   }
   let used=0;
   // The size in the directory may lie, so the output is cut off at the limit while unpacking.
   const read=async name=>{
    const d=dir.get(name.toLowerCase());if(!d)return null;
    if(d.at+30>n||u32(d.at)!==0x04034b50||![0,8].includes(d.method))stop(DAMAGED);
    const from=d.at+30+u16(d.at+26)+u16(d.at+28);if(from+d.packed>n)stop(DAMAGED);
    if(d.size>MAX.part||used+d.size>MAX.total)stop('Raspakirana radna knjiga je prevelika.');
    const packed=bytes.slice(from,from+d.packed);let out;
    if(d.method===0)out=packed;
    else{
     out=new Uint8Array(d.size);let at=0;const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
     for(;;){let q;try{q=await reader.read();}catch{stop(DAMAGED);}if(q.done)break;if(at+q.value.length>d.size){reader.cancel().catch(()=>{});stop(DAMAGED);}out.set(q.value,at);at+=q.value.length;}
     if(at!==d.size)stop(DAMAGED);
    }
    used+=out.length;if(out.length!==d.size||DucturaPaket.crc32(out)!==d.crc)stop(DAMAGED);return out;
   };
   const count={n:0};
   return {names:[...dir.keys()],read,scan:(xml,on)=>scan(xml,on,count),xml:async name=>{
    const b=await read(name);if(!b)return null;let t;try{t=new TextDecoder(b[0]===255&&b[1]===254?'utf-16le':'utf-8',{fatal:true}).decode(b);}catch{stop(DAMAGED);}
    if(/<!(?:DOCTYPE|ENTITY)/i.test(t))stop('Radna knjiga sadrži definicije koje se iz sigurnosnih razloga ne čitaju (DOCTYPE).');return t;
   }};
  }catch(x){if(x instanceof RangeError)stop(DAMAGED);throw x;}
 }

 // ---------- xml ----------
 const ENT=new Map([['amp','&'],['lt','<'],['gt','>'],['quot','"'],['apos',"'"]]);
 const plain=t=>t.includes('&')?t.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi,(m,d,h,n)=>{if(n)return ENT.get(n)??m;const c=d?+d:parseInt(h,16);return c>0&&c<=0x10ffff?String.fromCodePoint(c):'';}):t;
 const ATTR=/(?:^|\s)(?:([\w.-]+):)?([\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
 const within=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.trunc(+v)||0)),yes=v=>v==='1'||v==='true',attrs=s=>{const o=Object.create(null);for(const m of s.matchAll(ATTR))o[m[1]==='r'?'r:'+m[2]:m[2]]=plain(m[3]??m[4]);return o;};
 // Calls open(name, attributes), text(content) and close(name); prefixes of names are dropped.
 // `count` is shared by all parts of one workbook, so the number of tags is limited as well.
 function scan(xml,{open=()=>{},close=()=>{},text=()=>{}},count={n:0}){
  let i=0,depth=0;
  for(;;){
   const j=xml.indexOf('<',i);if(j<0)return;if(j>i)text(plain(xml.slice(i,j)));
   if(xml.startsWith('!--',j+1)){i=xml.indexOf('-->',j);if(i<0)stop(DAMAGED);i+=3;continue;}
   if(xml.startsWith('<![CDATA[',j)){i=xml.indexOf(']]>',j);if(i<0)stop(DAMAGED);text(xml.slice(j+9,i));i+=3;continue;}
   if(xml[j+1]==='?'){i=xml.indexOf('?>',j);if(i<0)stop(DAMAGED);i+=2;continue;}
   // The end of the tag is the first > outside quotes; every character is looked at once.
   let e=j+1;for(;;e++){const ch=xml[e];if(ch==='>')break;if(ch==='"'||ch==="'")e=xml.indexOf(ch,e+1);if(ch===undefined||ch==='<'||e<0||e-j>MAX.tag)stop(DAMAGED);}
   if(++count.n>MAX.tags)stop('Radna knjiga ima previše elemenata. Obriši listove i oblikovanje koje ne trebaš pa je uvezi ponovno.');
   const shut=xml[j+1]==='/',own=!shut&&xml[e-1]==='/',body=xml.slice(j+(shut?2:1),own?e-1:e),k=body.search(/\s/),full=k<0?body:body.slice(0,k),name=full.slice(full.indexOf(':')+1);if(!name)stop(DAMAGED);i=e+1;
   if(shut){depth--;close(name);}else{if(!own&&++depth>MAX.depth)stop(DAMAGED);open(name,attrs(k<0?'':body.slice(k)));if(own)close(name);}
  }
 }
 const resolve=(base,target)=>{if(target.startsWith('/'))return target.slice(1);const out=base.split('/').slice(0,-1);for(const p of target.split('/'))if(p==='..')out.pop();else if(p!=='.')out.push(p);return out.join('/');};
 async function relations(zip,part){
  const at=part.lastIndexOf('/')+1,xml=await zip.xml(part.slice(0,at)+'_rels/'+part.slice(at)+'.rels'),out=new Map();
  if(xml)zip.scan(xml,{open:(n,a)=>{if(n==='Relationship'&&a.TargetMode!=='External'&&a.Target)out.set(a.Id,{type:(a.Type||'').split('/').pop(),path:resolve(part,a.Target)});}});
  return out;
 }

 // ---------- styles ----------
 const BUILTIN={1:'0',2:'0.00',3:'#,##0',4:'#,##0.00',9:'0%',10:'0.00%',11:'0.00E+00',12:'# ?/?',13:'# ??/??',14:'d.m.yyyy.',15:'d-mmm-yy',16:'d-mmm',17:'mmm-yy',18:'h:mm AM/PM',19:'h:mm:ss AM/PM',20:'h:mm',21:'h:mm:ss',22:'d.m.yyyy. h:mm',37:'#,##0;-#,##0',38:'#,##0;[Red]-#,##0',39:'#,##0.00;-#,##0.00',40:'#,##0.00;[Red]-#,##0.00',45:'mm:ss',46:'[h]:mm:ss',47:'mm:ss',49:'@'};
 const ALIGN=new Map([['left','l'],['center','c'],['right','r'],['centerContinuous','c']]);
 const INDEXED=['000000','ffffff','ff0000','00ff00','0000ff','ffff00','ff00ff','00ffff'];
 function tinted(hex,t){
  if(!t)return hex;return hex.match(/../g).map(q=>{const v=parseInt(q,16),r=t<0?v*(1+t):v+(255-v)*t;return Math.round(Math.max(0,Math.min(255,r))).toString(16).padStart(2,'0');}).join('');
 }
 function colorOf(a,theme){
  let h=null;if(a.rgb&&/^[\da-f]{6,8}$/i.test(a.rgb))h=a.rgb.slice(-6).toLowerCase();else if(a.theme!==undefined)h=theme[+a.theme]||null;else if(a.indexed!==undefined&&+a.indexed<16)h=INDEXED[+a.indexed%8];
  return h&&'#'+tinted(h,Math.max(-1,Math.min(1,+a.tint||0)));
 }
 function readStyles(zip,xml,theme){
  const formats=new Map(),fonts=[],fills=[],borders=[],xfs=[];let where='',cur=null,side='';
  zip.scan(xml,{open(n,a){
   if(['numFmts','fonts','fills','borders','cellStyleXfs','cellXfs','cellStyles','dxfs'].includes(n))where=n;
   if(where==='numFmts'&&n==='numFmt')formats.set(+a.numFmtId,a.formatCode||'');
   else if(where==='fonts'){if(n==='font')fonts.push(cur={});else if(cur&&'biu'.includes(n))cur[n]=a.val!=='0'&&a.val!=='false'&&a.val!=='none';else if(cur&&n==='color'){const c=colorOf(a,theme);if(c&&c!=='#000000')cur.c=c;}else if(n==='name'&&cur)cur.name=a.val;}
   else if(where==='fills'){if(n==='fill')fills.push(cur={});else if(n==='patternFill')cur.on=a.patternType&&!['none','gray125'].includes(a.patternType);else if(n==='fgColor'&&cur.on){const c=colorOf(a,theme);if(c)cur.f=c;}}
   else if(where==='borders'){if(n==='border')borders.push('');else if(['left','right','top','bottom'].includes(n)){side=n[0];if(a.style&&a.style!=='none')borders[borders.length-1]+=side;}}
   else if(where==='cellXfs'){if(n==='xf')xfs.push(cur={fmt:+a.numFmtId||0,font:+a.fontId||0,fill:+a.fillId||0,border:+a.borderId||0});else if(n==='alignment'&&cur){cur.a=ALIGN.get(a.horizontal);cur.w=yes(a.wrapText);}}
  }});
  return {fonts:new Set(fonts.map(f=>f.name)).size>1,xfs:xfs.map(x=>{
   const s={},f=fonts[x.font]||{},n=formats.get(x.fmt)??BUILTIN[x.fmt];if(n&&!/^general$/i.test(n))s.n=n.slice(0,120);
   for(const k of 'biu')if(f[k])s[k]=1;if(f.c)s.c=f.c;if(fills[x.fill]?.f)s.f=fills[x.fill].f;if(x.a)s.a=x.a;if(x.w)s.w=1;if(borders[x.border])s.e=[...'tblr'].filter(q=>borders[x.border].includes(q)).join('');return s;
  })};
 }
 async function readTheme(zip,rels){
  const p=[...rels.values()].find(r=>r.type==='theme'),out=[],xml=p&&await zip.xml(p.path);if(!xml)return out;let on=false;
  zip.scan(xml,{open(n,a){if(n==='clrScheme')on=true;else if(on&&(n==='srgbClr'||n==='sysClr')){const h=a.lastClr||a.val||'';out.push(/^[\da-f]{6}$/i.test(h)?h.toLowerCase():null);}},close(n){if(n==='clrScheme')on=false;}});
  [out[0],out[1],out[2],out[3]]=[out[1],out[0],out[3],out[2]];return out;
 }

 // ---------- reading ----------
 // References to Excel tables (Prodaja[Iznos]) become ordinary ranges.
 function flatten(f,tables,row){
  if(!f.includes('['))return f;
  return f.split(/("(?:[^"]|"")*")/).map((part,i)=>i%2?part:part.replace(/(?<![\p{L}\p{N}_.])([\p{L}_][\p{L}\p{N}_.]*)\[((?:[^[\]]|\[[^[\]]*\])*)\]/gu,(m,name,inside)=>{
   const t=tables.get(name.toLowerCase());if(!t)return m;
   const bits=inside.startsWith('[')?[...inside.matchAll(/\[([^\]]*)\]/g)].map(q=>q[1]):[inside],area=bits.filter(q=>q[0]==='#').map(q=>q.toLowerCase()),cols=bits.filter(q=>q&&q[0]!=='#').map(q=>t.cols.indexOf(q.toLowerCase()));
   if(cols.includes(-1)||cols.length>2)return m;const [r1,c1,r2,c2]=t.box,a=cols.length?c1+cols[0]:c1,b=cols.length?c1+cols.at(-1):c2;
   let from=r1+t.head,to=r2-t.foot;for(const q of area){if(q==='#this row')from=to=row;else if(q==='#all')[from,to]=[r1,r2];else if(q==='#headers')from=to=r1;else if(q==='#totals')from=to=r2;}
   const p=(r,c)=>'$'+J.colName(c)+'$'+(r+1),s=J.quoteSheet(t.sheet)+'!';return s+(from===to&&a===b?p(from,a):p(from,a)+':'+p(to,b));
  })).join('');
 }
 const asText=t=>/^['=]/.test(t)?"'"+t:t;
 async function readXlsx(bytes){
  const zip=await openZip(bytes),root=await relations(zip,''),main=[...root.values()].find(r=>r.type==='officeDocument')?.path||'xl/workbook.xml',wb=await zip.xml(main);
  if(!wb)stop(DAMAGED);if(!/<(?:[\w.-]+:)?workbook[\s>]/.test(wb))stop('Ovo nije radna knjiga (.xlsx), nego neki drugi dokument.');
  const rels=await relations(zip,main),list=[],names=[],lost=[],tally=new Map();let old=false,name=null;const miss=(k,n=1)=>tally.set(k,(tally.get(k)||0)+n);
  zip.scan(wb,{open(n,a){if(n==='sheet')list.push(a);else if(n==='workbookPr')old=yes(a.date1904);else if(n==='definedName')name={n:a.name,local:a.localSheetId,hidden:yes(a.hidden),f:''};},text(t){if(name)name.f+=t;},close(n){if(n==='definedName'){names.push(name);name=null;}}});
  const theme=await readTheme(zip,rels),find=t=>[...rels.values()].find(r=>r.type===t)?.path,sx=find('styles')&&await zip.xml(find('styles')),look=sx?readStyles(zip,sx,theme):{xfs:[],fonts:false},shared=[];
  const ssx=find('sharedStrings')&&await zip.xml(find('sharedStrings'));
  if(ssx){let s=null,t=false,ph=false,rich=false;zip.scan(ssx,{open(n){if(n==='si'){s='';rich=false;}else if(n==='t')t=!ph;else if(n==='rPh')ph=true;else if(n==='rPr'&&!rich){rich=true;miss('rich');}},text(q){if(t&&s!==null)s+=q;},close(n){if(n==='si'){shared.push(s);s=null;}else if(n==='t')t=false;else if(n==='rPh')ph=false;}});}
  // styles used by the cells, numbered from 1; 0 is the plain style
  const styles=[{}],index=new Map([['{}',0]]),styleOf=x=>{const s=look.xfs[x];if(!s)return 0;const k=JSON.stringify(s);let i=index.get(k);if(i===undefined){if(styles.length>=L.styles){miss('styles');return 0;}i=styles.length;styles.push(s);index.set(k,i);}return i;};
  const work=list.filter(s=>{const r=rels.get(s['r:id']);if(r?.type==='worksheet')return true;miss('chartsheet');return false;});
  if(!work.length)stop('U radnoj knjizi nema lista s podacima.');
  const names1=new Set(),sheets=[],tables=new Map(),raw=[];
  for(const s of work.slice(0,L.sheets)){const base=(s.name||'List').slice(0,L.name).replace(/[[\]:*?/\\]/g,' ').trim()||'List';let n=base;for(let i=2;names1.has(n.toLowerCase());i++)n=base.slice(0,L.name-3).trimEnd()+' '+i;names1.add(n.toLowerCase());sheets.push({name:n,part:rels.get(s['r:id']).path});if(s.state&&s.state!=='visible')miss('hidden');}
  if(work.length>L.sheets)miss('sheets',work.length-L.sheets);
  for(const s of sheets){
   for(const r of (s.rels=await relations(zip,s.part)).values())if(r.type==='table'){
    const x=await zip.xml(r.path);if(!x)continue;let t=null;const cols=[];zip.scan(x,{open(n,a){if(n==='table')t=a;else if(n==='tableColumn'){if(cols.length<L.cols)cols.push((a.name||'').toLowerCase());}}});
    const q=t&&J.readRef(t.ref||'');if(q)tables.set((t.displayName||t.name).toLowerCase(),{sheet:s.name,box:J.box(q),cols,head:+(t.headerRowCount??1),foot:+(t.totalsRowCount??0)});
   }
  }
  // One formula in the stored form, or null when it uses something the engine does not know.
  // The total length is limited while reading, before every copy of a shared formula is made.
  const known=new Set();let letters=0;const measured=f=>{if((letters+=f.length)>L.json)stop(TOO_MUCH);return f;},formula=(f,row)=>{if(f.length>L.formula)return null;measured(f);try{const words=J.lex(flatten(f,tables,row)),t='='+J.print(words);if(t.length>L.formula)return null;const ast=J.parse(t);return J.usesUnknown(ast)||words.some(q=>q.t==='name'&&!known.has(q.v.toLowerCase()))?null:t;}catch{return null;}};
  const outNames={};
  for(const d of names){if(!d.n||/^_xlnm\./i.test(d.n)||d.hidden)continue;known.add(d.n.toLowerCase());const f=formula(d.f,0);if(f&&d.n!=='__proto__'&&/^[\p{L}_][\p{L}\p{N}_.]{0,60}$/u.test(d.n)&&Object.keys(outNames).length<200)outNames[d.n]=f.slice(1);else{known.delete(d.n.toLowerCase());miss('names');}}
  let total=0;const wrong=[];
  for(const [si,s] of sheets.entries()){
   const xml=await zip.xml(s.part);if(!xml)stop(DAMAGED);const cells={},w={},h={},hide=new Set(),merge=[],pending=[],master=new Map(),plainCells=[];let fr=null,auto=null,row=-1,col=-1,c=null,take='',hiddenCols=0,colTags=0,last=[-1,-1];
   const put=(r,k,v,x)=>{
    if(v!==null){last=[Math.max(last[0],r),Math.max(last[1],k)];if(r>=L.rows||k>=L.cols)stop('List „'+s.name+'” je prevelik: podaci sežu do '+J.addr(r,k)+', a granica je '+L.rows+' redaka i '+L.cols+' stupaca.');if(++total>L.cells)stop('Radna knjiga ima više od '+L.cells+' popunjenih ćelija. Obriši listove ili stupce koje ne trebaš pa je uvezi ponovno.');}
    if(v===null){if(x)plainCells.push([r,k,x]);return;}cells[J.addr(r,k)]=x?[v,x]:v;
   };
   zip.scan(xml,{open(n,a){
    switch(n){
     case 'pane':if(a.state==='frozen'||a.state==='frozenSplit')fr=[within(a.ySplit,0,20),within(a.xSplit,0,8)];break;
     case 'col':if(a.width&&a.customWidth!=='0'&&a.customWidth!=='false')for(let k=within(a.min,1,L.cols+1)-1,end=++colTags>L.cols?0:within(a.max,0,L.cols);k<end;k++){if(yes(a.hidden)){hiddenCols++;continue;}w[k]=Math.round(Math.max(24,Math.min(600,(+a.width||9)*7+5)));}break;
     case 'row':row=a.r===undefined?row+1:/^[1-9]\d{0,6}$/.test(a.r)?+a.r-1:L.rows;col=-1;if(row>=L.rows)break;if(yes(a.hidden))hide.add(row);if(yes(a.customHeight)&&+a.ht)h[row]=Math.round(Math.max(16,Math.min(400,+a.ht*4/3)));break;
     case 'c':{const p=a.r&&J.parseAddr(a.r);if(p)[row,col]=p;else col++;c={t:a.t||'n',x:a.s?styleOf(+a.s):0,v:null,f:null};break;}
     case 'f':if(c){c.f='';c.fa=a;take='f';}break;case 'v':if(c){c.v='';take='v';}break;case 't':if(c&&c.t==='inlineStr'){c.v??='';take='v';}break;case 'rPh':take='';break;
     case 'mergeCell':{const q=J.readRef(a.ref||'');if(!q?.b)break;const [r1,c1,r2,c2]=J.box(q),m=[r1,c1,Math.min(r2,L.rows-1),Math.min(c2,L.cols-1)];if(merge.length<500&&(m[2]>r1||m[3]>c1)&&m[2]>=r1&&m[3]>=c1&&!merge.some(p=>p[0]<=m[2]&&m[0]<=p[2]&&p[1]<=m[3]&&m[1]<=p[3]))merge.push(m);else miss('merge');break;}
     case 'autoFilter':auto={a:a.ref||'',n:0};break;
     case 'filterColumn':if(auto){auto.n++;auto.c=within(a.colId,0,L.cols);}break;
     // One condition is taken over; anything else (lists, two conditions, colours) only keeps the hidden rows.
     case 'filter':case 'customFilter':{if(!auto)break;const v=a.val??'',o=n==='filter'?'=':{equal:'=',notEqual:'<>',greaterThan:'>',greaterThanOrEqual:'>=',lessThan:'<',lessThanOrEqual:'<='}[a.operator||'equal'],num=v.trim()!==''&&Number.isFinite(+v),star=/^\*(.*)\*$/s.exec(v),bare=star?star[1]:v,odd=n==='customFilter'&&/(^|[^~])[*?]/.test(bare);
      if(auto.o!==undefined||!o||odd||v===''||v.length>200||star&&o!=='='){auto.o='';break;}auto.o=star&&n==='customFilter'?'*':o;auto.v=auto.o==='*'||!num?n==='filter'?v:bare.replace(/~([~*?])/g,'$1'):+v;break;}
     case 'dynamicFilter':case 'top10':case 'colorFilter':case 'iconFilter':case 'dateGroupItem':if(auto)auto.o='';break;
     case 'conditionalFormatting':miss('conditional');break;case 'dataValidation':miss('validation');break;case 'hyperlink':miss('links');break;case 'sheetProtection':miss('protection');break;
    }
   },text(t){if(c&&take)c[take]+=t;},close(n){
    if(n==='f'||n==='v'||n==='t')take='';if(n!=='c'||!c)return;
    let v=null;const t=c.v;
    if(t!==null)switch(c.t){
     case 's':v=shared[+t]??'';break;case 'b':v=t.trim()==='1';break;case 'str':case 'inlineStr':v=t;break;case 'e':v=J.CODES.get(t.trim())||J.ERR.VALUE;break;
     case 'd':{const d=J.readDate(t.slice(0,10));v=d?d.v:t;break;}default:v=t.trim()===''?null:Number(t);if(v!==null&&!Number.isFinite(v))v=t;
    }
    if(old&&typeof v==='number'&&c.f===null&&F.isDate(styles[c.x].n))v+=1462;
    if(typeof v==='string'&&v.length>L.text){v=v.slice(0,L.text);miss('long');}
    const value=isErr(v)?'='+v.code:typeof v==='string'?v===''?null:asText(v):v;
    if(c.f===null)put(row,col,value,c.x);
    else pending.push([row,col,c,v,value]);
    c=null;
   }});
   for(const [r,k,q,v,value] of pending){
    const a=q.fa;let f=q.f.trim();
    if(a.t==='shared'){if(f){if(f.length<=L.formula)master.set(a.si,[r,k,f]);}else{const m=master.get(a.si);f=m?(J.shift('='+measured(m[2]),r-m[0],k-m[1])).slice(1):'';}}
    const block=a.t==='array'&&/:/.test(a.ref||'')&&(p=>p[0]!==p[2]||p[1]!==p[3])(J.box(J.readRef(a.ref)||{a:[0,0],b:[0,1]})),t=f&&a.t!=='dataTable'&&!block?formula(f,r):null;
    if(t){put(r,k,t,q.x);raw.push([si,r,k,v]);}else{put(r,k,value,q.x);miss('formulas');if(wrong.length<3)wrong.push(s.name+'!'+J.addr(r,k));}
   }
   // Empty cells keep their look only inside the used area, otherwise whole coloured columns would fill the limit.
   for(const [r,k,x] of plainCells)if(r<=last[0]&&k<=last[1]&&total<L.cells&&(styles[x].f||styles[x].e)){cells[J.addr(r,k)]=[null,x];total++;}
   const charts=[];for(const r of s.rels.values())if(r.type==='drawing'){
    const x=await zip.xml(r.path),ids=[];let other=0;if(!x)continue;zip.scan(x,{open(n,a){if(n==='chart'&&a['r:id'])ids.push(a['r:id']);else if(n==='pic'||n==='sp'||n==='cxnSp')other++;}});if(other)miss('drawing');
    const parts=await relations(zip,r.path);for(const id of ids){const at=parts.get(id),y=at?.type==='chart'&&charts.length<TablGraf.LIMIT.charts?await zip.xml(at.path):null,g=y&&TablGraf.read(h=>zip.scan(y,h),s.name);if(g)charts.push(g);else miss('charts');}
   }
   for(const r of s.rels.values())if(r.type==='drawing')continue;else if(r.type==='comments'||r.type==='threadedComment')miss('comments');else if(r.type==='pivotTable')miss('pivot');
   if(hiddenCols)miss('columns',hiddenCols);
   const o=sheets[si]={name:s.name,cells};if(Object.keys(w).length)o.w=w;if(Object.keys(h).length)o.h=h;if(merge.length)o.merge=merge.map(m=>J.addr(m[0],m[1])+':'+J.addr(m[2],m[3]));if(hide.size)o.hide=[...hide].sort((a,b)=>a-b);
   // Hidden rows inside a filtered list are the filter's, also when its conditions cannot be taken over.
   if(auto?.n){const q=J.readRef(auto.a),b=q&&J.box(q);if(b)o.fh=(o.hide||[]).filter(r=>r>b[0]&&r<=b[2]);}if(fr&&(fr[0]||fr[1]))o.fr=fr;if(charts.length)o.charts=charts;
   if(auto?.n===1&&auto.o&&/^[A-Z]{1,3}\d{1,5}:[A-Z]{1,3}\d{1,5}$/.test(auto.a)&&(b=>b[2]<L.rows&&b[3]<L.cols&&b[2]>b[0]&&auto.c<=b[3]-b[1])(J.box(J.readRef(auto.a))))o.flt={a:auto.a,c:auto.c,o:auto.o,v:auto.v};else if(auto?.n)miss('filter');
  }
  const book={sheets,styles,names:outNames};if(JSON.stringify(book).length>L.json)stop(TOO_MUCH);
  // The same formulas are calculated here and compared with the values saved in the file.
  const m=new J.Model(book),other=[],moving=ast=>ast.t==='fn'?J.FN.get(ast.n)?.volatile&&ast.n!=='SUBTOTAL'||ast.args.some(moving):!!(ast.a&&moving(ast.a)||ast.b&&moving(ast.b));
  for(const [si,r,k,v] of raw){const n=m.node(si,r,k);if(!n?.ast||v===null||moving(n.ast))continue;const g=n.v,ok=typeof g==='number'&&typeof v==='number'?Math.abs(g-v)<=1e-7*Math.max(1e-6,Math.abs(v)):isErr(g)||isErr(v)?isErr(g)&&isErr(v):g===v||typeof g==='string'&&typeof v==='string'&&g.replaceAll(',','.')===v.replaceAll(',','.');if(!ok)other.push(sheets[si].name+'!'+J.addr(r,k));}
  if(zip.names.some(n=>/vbaproject\.bin$/.test(n)))lost.push('Makronaredbe nisu prenesene i ne pokreću se.');
  const T=k=>tally.get(k)||0,say=(k,f)=>{if(T(k))lost.push(f(T(k)));};
  say('formulas',n=>count(n,'formula koristi','formule koriste','formula koristi')+' nešto što ovdje ne postoji, pa je upisan samo zadnji rezultat ('+wrong.join(', ')+(n>wrong.length?' ...':'')+').');
  if(other.length)lost.push(count(other.length,'formula ovdje daje','formule ovdje daju','formula ovdje daje')+' drukčiji rezultat nego što piše u datoteci ('+other.slice(0,3).join(', ')+(other.length>3?' ...':'')+'). Provjeri te ćelije.');
  say('names',n=>count(n,'naziv raspona nije prenesen','naziva raspona nisu prenesena','naziva raspona nije preneseno')+'.');say('sheets',n=>count(n,'list iznad granice od '+L.sheets+' nije prenesen','lista iznad granice od '+L.sheets+' nisu prenesena','listova iznad granice od '+L.sheets+' nije preneseno')+'.');
  say('merge',()=>'Dio spojenih ćelija nije prenesen jer se preklapaju ili ih je previše.');say('chartsheet',()=>'Listovi koji sadrže samo grafikon nisu preneseni.');say('drawing',()=>'Slike i oblici nisu preneseni.');say('charts',n=>count(n,'grafikon nije prenesen jer je','grafikona nisu prenesena jer su','grafikona nije preneseno jer su')+' vrste koje ovdje nema.');say('comments',()=>'Komentari nisu preneseni.');say('pivot',()=>'Zaokretne tablice prenesene su kao obične vrijednosti.');
  say('conditional',()=>'Uvjetno oblikovanje nije preneseno.');say('validation',()=>'Padajući popisi i provjera unosa nisu preneseni.');say('links',()=>'Poveznice u ćelijama ostale su običan tekst.');say('filter',()=>'Uvjeti filtra nisu preneseni; skriveni redci ostali su skriveni.');
  say('protection',()=>'Zaštita lista nije prenesena, pa se sve ćelije mogu mijenjati.');say('hidden',()=>'Skriveni listovi sada su vidljivi.');say('columns',()=>'Skriveni stupci sada su vidljivi.');say('long',()=>'Tekst duži od '+L.text+' znakova je skraćen.');say('styles',()=>'Dio oblikovanja je izostavljen jer ih je previše.');
  if(look.fonts||T('rich'))lost.push('Vrste i veličine slova nisu prenesene.');if(old)lost.push('Datumi su preračunani iz sustava koji počinje 1904.');
  return {book,lost};
 }

 // ---------- writing ----------
 const esc=t=>String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',NS='http://schemas.openxmlformats.org/',MAIN=NS+'spreadsheetml/2006/main',REL=NS+'officeDocument/2006/relationships',PKG=NS+'package/2006/';
 // Only a formula Studio can read and calculate goes into a file as a formula; anything else is written as plain text,
 // so another program never runs something that was only typed or pasted here.
 const runnable=f=>{try{return !J.usesUnknown(J.parse(f));}catch{return false;}};
 const fileFormula=f=>esc(J.print(J.lex(f.slice(1)).map(q=>q.t==='fn'&&TablFunkcije.PREFIXED.has(q.v)?{...q,v:'_xlfn.'+q.v}:q)));
 function writeStyles(styles){
  const fonts=['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>'],fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'],borders=['<border><left/><right/><top/><bottom/><diagonal/></border>'],formats=[],put=(list,x)=>{let i=list.indexOf(x);if(i<0)i=list.push(x)-1;return i;};
  const xfs=styles.map(s=>{
   const font=put(fonts,'<font>'+(s.b?'<b/>':'')+(s.i?'<i/>':'')+(s.u?'<u/>':'')+'<sz val="11"/>'+(s.c?'<color rgb="FF'+s.c.slice(1).toUpperCase()+'"/>':'')+'<name val="Calibri"/><family val="2"/></font>'),fill=s.f?put(fills,'<fill><patternFill patternType="solid"><fgColor rgb="FF'+s.f.slice(1).toUpperCase()+'"/><bgColor indexed="64"/></patternFill></fill>'):0;
   const border=s.e?put(borders,'<border>'+['left','right','top','bottom'].map(q=>s.e.includes(q[0])?'<'+q+' style="thin"><color auto="1"/></'+q+'>':'<'+q+'/>').join('')+'<diagonal/></border>'):0,n=s.n?164+put(formats,s.n):0,al=s.a||s.w?'<alignment'+(s.a?' horizontal="'+{l:'left',c:'center',r:'right'}[s.a]+'"':'')+(s.w?' vertical="top" wrapText="1"':'')+'/>':'';
   return '<xf numFmtId="'+n+'" fontId="'+font+'" fillId="'+fill+'" borderId="'+border+'" xfId="0"'+(n?' applyNumberFormat="1"':'')+(font?' applyFont="1"':'')+(fill?' applyFill="1"':'')+(border?' applyBorder="1"':'')+(al?' applyAlignment="1">'+al+'</xf>':'/>');
  });
  const wrap=(tag,list)=>'<'+tag+' count="'+list.length+'">'+list.join('')+'</'+tag+'>';
  return HEAD+'<styleSheet xmlns="'+MAIN+'">'+(formats.length?wrap('numFmts',formats.map((f,i)=>'<numFmt numFmtId="'+(164+i)+'" formatCode="'+esc(f)+'"/>')):'')+wrap('fonts',fonts)+wrap('fills',fills)+wrap('borders',borders)+'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+wrap('cellXfs',xfs)+'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 }
 const COMPARE={'<>':'notEqual','>':'greaterThan','>=':'greaterThanOrEqual','<':'lessThan','<=':'lessThanOrEqual'},wild=t=>String(t).replace(/[~*?]/g,'~$&');
 const filterXml=f=>f.o==='='?'<filters><filter val="'+esc(f.v)+'"/></filters>':'<customFilters><customFilter'+(COMPARE[f.o]?' operator="'+COMPARE[f.o]+'"':'')+' val="'+esc(f.o==='*'?'*'+wild(f.v)+'*':typeof f.v==='string'?wild(f.v):f.v)+'"/></customFilters>';
 function writeSheet(s,si,m,strings,active){
  const filter=s.flt?'<autoFilter ref="'+s.flt.a+'"><filterColumn colId="'+s.flt.c+'">'+filterXml(s.flt)+'</filterColumn></autoFilter>':'';
  const rows=new Map(),spans=Object.keys(s.w||{}).map(Number).sort((a,b)=>a-b);let R=0,C=0;
  for(const [a,e] of Object.entries(s.cells)){const [r,c]=J.parseAddr(a);let q=rows.get(r);if(!q)rows.set(r,q=[]);q.push([c,a,e]);R=Math.max(R,r);C=Math.max(C,c);}
  for(const r of [...Object.keys(s.h||{}).map(Number),...(s.hide||[])])if(!rows.has(r))rows.set(r,[]);
  const hidden=new Set(s.hide||[]),cell=([,a,e])=>{
   const raw=J.rawOf(e),x=Array.isArray(e)&&e[1]?' s="'+e[1]+'"':'',open='<c r="'+a+'"'+x;if(raw===null)return open+'/>';
   const text=t=>{let i=strings.get(t);if(i===undefined)strings.set(t,i=strings.size);return open+' t="s"><v>'+i+'</v></c>';};
   if(typeof raw==='number')return open+'><v>'+raw+'</v></c>';if(typeof raw==='boolean')return open+' t="b"><v>'+ +raw+'</v></c>';
   if(raw[0]!=='=')return text(raw[0]==="'"?raw.slice(1):raw);
   if(!J.CODES.has(raw.slice(1))&&!runnable(raw))return text(raw);
   const n=m.node(si,...J.parseAddr(a)),v=n.v,code=J.CODES.get(raw.slice(1));if(code&&code!==J.ERR.CIRC)return open+' t="e"><v>'+esc(code.code)+'</v></c>';
   const f=fileFormula(raw),tag=n.arr?'<f t="array" ref="'+a+'">'+f+'</f>':'<f>'+f+'</f>';
   if(v===J.ERR.CIRC||v===J.ERR.BUSY)return open+'>'+tag+'</c>';
   return isErr(v)?open+' t="e">'+tag+'<v>'+esc(v.code)+'</v></c>':typeof v==='boolean'?open+' t="b">'+tag+'<v>'+ +v+'</v></c>':typeof v==='string'?open+' t="str">'+tag+'<v>'+esc(v)+'</v></c>':open+'>'+tag+'<v>'+v+'</v></c>';
  };
  const body=[...rows].sort((a,b)=>a[0]-b[0]).map(([r,q])=>'<row r="'+(r+1)+'"'+(s.h?.[r]?' ht="'+s.h[r]*.75+'" customHeight="1"':'')+(hidden.has(r)?' hidden="1"':'')+'>'+q.sort((a,b)=>a[0]-b[0]).map(cell).join('')+'</row>').join(''),fr=s.fr;
  const pane=fr?'<pane'+(fr[1]?' xSplit="'+fr[1]+'"':'')+(fr[0]?' ySplit="'+fr[0]+'"':'')+' topLeftCell="'+J.addr(fr[0],fr[1])+'" activePane="'+(fr[0]&&fr[1]?'bottomRight':fr[0]?'bottomLeft':'topRight')+'" state="frozen"/>':'';
  return HEAD+'<worksheet xmlns="'+MAIN+'" xmlns:r="'+REL+'"><dimension ref="A1:'+J.addr(R,C)+'"/><sheetViews><sheetView'+(active?' tabSelected="1"':'')+' workbookViewId="0">'+pane+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>'+
   (spans.length?'<cols>'+spans.map(k=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+Math.round((s.w[k]-5)/7*100)/100+'" customWidth="1"/>').join('')+'</cols>':'')+'<sheetData>'+body+'</sheetData>'+filter+
   (s.merge?.length?'<mergeCells count="'+s.merge.length+'">'+s.merge.map(q=>'<mergeCell ref="'+q+'"/>').join('')+'</mergeCells>':'')+'<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>'+(s.charts?'<drawing r:id="rId1"/>':'')+'</worksheet>';
 }
 function writeXlsx(book,{at,active=0,model=null}={}){
  const m=model||new J.Model(book),strings=new Map(),parts=[],add=(name,xml)=>parts.push({name,bytes:new TextEncoder().encode(xml)}),n=book.sheets.length,types=PKG+'content-types',app='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const sheets=book.sheets.map((s,i)=>writeSheet(s,i,m,strings,i===active)),drawn=book.sheets.map((s,i)=>s.charts?i:-1).filter(i=>i>=0),filtered=book.sheets.map((s,i)=>s.flt?'<definedName name="_xlnm._FilterDatabase" localSheetId="'+i+'" hidden="1">'+esc(J.quoteSheet(s.name)+'!'+s.flt.a.replace(/([A-Z]+)(\d+)/g,'$$$1$$$2'))+'</definedName>':'').join(''),names=Object.entries(book.names||{}).filter(([,f])=>runnable('='+f));
  add('[Content_Types].xml',HEAD+'<Types xmlns="'+types+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+app+'sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+app+'worksheet+xml"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="'+app+'styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="'+app+'sharedStrings+xml"/>'+drawn.map((_,d)=>'<Override PartName="/xl/drawings/drawing'+(d+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>').join('')+Array.from({length:drawn.reduce((n,i)=>n+book.sheets[i].charts.length,0)},(_,j)=>'<Override PartName="/xl/charts/chart'+(j+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>').join('')+'</Types>');
  add('_rels/.rels',HEAD+'<Relationships xmlns="'+PKG+'relationships"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  add('xl/workbook.xml',HEAD+'<workbook xmlns="'+MAIN+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="'+active+'"/></bookViews><sheets>'+book.sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets>'+(names.length||filtered?'<definedNames>'+filtered+names.map(([k,f])=>'<definedName name="'+esc(k)+'">'+fileFormula('='+f)+'</definedName>').join('')+'</definedNames>':'')+'<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
  add('xl/_rels/workbook.xml.rels',HEAD+'<Relationships xmlns="'+PKG+'relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+REL+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(n+1)+'" Type="'+REL+'/styles" Target="styles.xml"/><Relationship Id="rId'+(n+2)+'" Type="'+REL+'/sharedStrings" Target="sharedStrings.xml"/></Relationships>');
  sheets.forEach((x,i)=>add('xl/worksheets/sheet'+(i+1)+'.xml',x));add('xl/styles.xml',writeStyles(book.styles));
  add('xl/sharedStrings.xml',HEAD+'<sst xmlns="'+MAIN+'" uniqueCount="'+strings.size+'">'+[...strings.keys()].map(t=>'<si><t xml:space="preserve">'+esc(t)+'</t></si>').join('')+'</sst>');
  let k=0;drawn.forEach((i,d)=>{
   const s=book.sheets[i],list=s.charts,right=Math.max(0,...Object.keys(s.cells).map(a=>J.parseAddr(a)[1])),rel=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>',wrap=x=>HEAD+'<Relationships xmlns="'+PKG+'relationships">'+x+'</Relationships>';
   add('xl/worksheets/_rels/sheet'+(i+1)+'.xml.rels',wrap(rel(1,'drawing','../drawings/drawing'+(d+1)+'.xml')));add('xl/drawings/drawing'+(d+1)+'.xml',TablGraf.drawing(list.length,[1,Math.min(right+2,16000)]));
   add('xl/drawings/_rels/drawing'+(d+1)+'.xml.rels',wrap(list.map((_,j)=>rel(j+1,'chart','../charts/chart'+(k+j+1)+'.xml')).join('')));for(const g of list)add('xl/charts/chart'+ ++k+'.xml',TablGraf.write(book,i,g,(...p)=>m.get(...p),esc));
  });
  return DucturaPaket.zip(parts,at);
 }

 // ---------- text ----------
 // Pasted or CSV text -> rows of {raw, n}. Decimal sign: a comma unless the text separates columns by commas or shows only decimal points.
 function readText(text,{sep,formulas=true}={}){
  text=text.replace(/^\ufeff/,'');sep??=/\t/.test(text)?'\t':StatJezgra.separator(text);
  const rows=StatJezgra.cells(text,sep,true);while(rows.length&&rows.at(-1).every(c=>c===''))rows.pop();
  if(rows.length>L.rows||rows.some(r=>r.length>L.cols))stop('Tablica je prevelika. Granica je '+L.rows+' redaka i '+L.cols+' stupaca.');
  if(rows.reduce((n,r)=>n+r.filter(Boolean).length,0)>L.cells)stop('Tablica ima više od '+L.cells+' popunjenih ćelija.');
  const all=rows.flat().filter(c=>c.length<40),comma=sep!==','&&(all.some(c=>/^\s*[-+−]?[\d.\s\u00a0]*,\d+\s*[%€]?\s*$/.test(c))||!all.some(c=>/^\s*[-+]?(\d+\.\d{1,2}|\d+\.\d{4,}|0\.\d+)\s*[%€]?\s*$/.test(c)));
  return rows.map(r=>r.map(c=>{
   if(c.length>80&&!(formulas&&c.trimStart()[0]==='='))return {raw:asText(c)};
   if(!formulas&&/^['=]/.test(c.trim()))return {raw:"'"+c};
   if(!comma&&/^\s*[-+]?[\d,]*\.?\d+(e[-+]?\d+)?\s*%?\s*$/i.test(c)){const t=c.trim(),pct=t.endsWith('%'),v=/^[-+]?0\d/.test(t)?null:StatJezgra.number(t,false);if(v!==null)return pct?{raw:J.round(v/100,14),n:'0.00%'}:{raw:v};}
   try{return F.read(c);}catch{return {raw:asText(c)};}
  }));
 }
 function readCsv(bytes){
  const text=StatJezgra.decode(bytes);if(text.includes('\u0000'))stop('Datoteka nije tekstualna tablica.');
  const rows=readText(text,{formulas:false}),cells={},styles=[{}],style=n=>{if(!n)return 0;let i=styles.findIndex(s=>s.n===n);if(i<0)i=styles.push({n})-1;return i;};let long=0;
  if(!rows.length)stop('Datoteka je prazna.');
  rows.forEach((r,i)=>r.forEach((q,j)=>{if(q.raw===null)return;let v=q.raw;if(typeof v==='string'&&v.length>L.text){v=v.slice(0,L.text);long++;}const x=style(q.n);cells[J.addr(i,j)]=x?[v,x]:v;}));
  return {book:{sheets:[{name:'List1',cells}],styles,names:{}},lost:long?['Tekst duži od '+L.text+' znakova je skraćen.']:[]};
 }
 // Values as text with tabs or semicolons: numbers in full precision with a decimal comma, dates as shown.
 // The text of a date comes from the number format of the file, which may hold any characters, so it is guarded like text.
 function valueText(v,style){return typeof v==='number'?F.isDate(style?.n)?F.show(v,style.n).text:J.general(v):F.show(v).text;}
 function writeCsv(book,si,m=new J.Model(book)){
  const s=book.sheets[si],out=[];for(const [a,e] of Object.entries(s.cells)){const [r,c]=J.parseAddr(a),v=m.get(si,r,c);if(v===null)continue;const x=book.styles[Array.isArray(e)?e[1]:0],t=valueText(v,x);(out[r]??=[])[c]=typeof v==='number'&&!F.isDate(x?.n)?t:Format13.csvCell(t);}
  return '\ufeff'+Array.from(out,r=>Array.from(r||[],q=>q??'').join(';')).join('\r\n')+'\r\n';
 }
 // Reads a file by its content, not by its name.
 async function read(bytes){
  if(bytes[0]===80&&bytes[1]===75||bytes[0]===0xd0&&bytes[1]===0xcf)return readXlsx(bytes);
  if(bytes.length>5e6)stop('Datoteka je veća od 5 MB.');return readCsv(bytes);
 }
 return {MAX,TableFileError,read,readXlsx,readCsv,readText,writeXlsx,writeCsv,valueText,scan};
})();
if(typeof module!=='undefined')module.exports=TablXlsx;
