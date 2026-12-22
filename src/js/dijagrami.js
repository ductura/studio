'use strict';
// Dijagrami (P-093): model of the four diagrams, their text entry and edits. Pure functions, no DOM.
//
// State {v:1,kind,title,light,legend,dir,nodes,links,groups,off,part}
//  kind  'gen' genogram, 'eko' ecomap, 'arg' argument map, 'syn' syntax tree
//  nodes every node has {id,t}; ids are positive integers, unique in the diagram. The order of the array is the order of siblings in trees.
//   gen {s:'m'|'z'|'n', b, d, x, i}      sex (n: unknown), year of birth, year of death, dead, index person
//   eko {c}                              c: the family or person in the centre (exactly one)
//   arg {r:'c'|'z'|'p'|'o', p, g}        role (claim, reason, objection, reply), parent, group of premises that work together (0: none)
//   syn {p, w, y}                        parent, word (terminal), triangle over the word below
//  links gen {id,k:'par',a,b,t,y,z,kids:[[person,rel]],tw:[[a,b,identical]]}  couple (b 0: one known parent), years of start and end,
//                                        children in birth order (rel 'b' born, 'p' adopted, 'u' fostered), twins as neighbouring pairs
//        gen {id,k:'odnos',a,b,t}        quality of a relationship
//        eko {id,k:'veza',a,b,t,f}       f: 0 no arrow, 1 towards b, 2 towards a, 3 both
//  groups [[person]]                     households (gen)
//  off   {id:[dx,dy]}                    how far the student moved a node from its automatic place
//  part  null or [column,row,columns,rows]  one picture of a large diagram split over several sheets
// Connectors are never stored as points: every layout computes them from the nodes, so they cannot come loose.
const Dijagrami=(()=>{
const KINDS={gen:'Genogram',eko:'Ekomapa',arg:'Mapa argumenata',syn:'Sintaktičko stablo'};
const SEX={m:'Muškarac',z:'Žena',n:'Nepoznato'};
const COUPLE={brak:'Brak',veza:'Izvanbračna zajednica',razdvojeni:'Razdvojeni',razvedeni:'Razvedeni'};
const RELATION={blizak:'Blizak odnos',stopljen:'Stopljen odnos',udaljen:'Udaljen odnos',sukob:'Sukob',stopljensukob:'Stopljen odnos i sukob',prekid:'Prekinut odnos'};
const TIE={jaka:'Jaka veza',slaba:'Slaba veza',napeta:'Napeta veza'};
const FLOW=['Bez strelice','Prema drugome','Prema prvome','U oba smjera'];
const ROLE={c:'Tvrdnja',z:'Razlog',p:'Prigovor',o:'Odgovor'};
const LIMIT={nodes:90,links:160,groups:3,title:100,input:20000,depth:14,text:{gen:60,eko:70,arg:240,syn:60}};
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const text=(t,n,empty=false)=>typeof t==='string'&&t.length<=n&&(empty||!!t.trim())&&!/[\u0000-\u001f\u007f]/.test(t);
const year=t=>text(t,12,true);
const clean=t=>String(t).replace(/\s+/g,' ').trim();
const byId=s=>new Map(s.nodes.map(n=>[n.id,n]));
const next=s=>Math.max(0,...s.nodes.map(n=>n.id),...s.links.map(l=>l.id))+1;
const couples=s=>s.links.filter(l=>l.k==='par');
const other=(u,id)=>u.a===id?u.b:u.a;
const parentsOf=(s,id)=>couples(s).find(u=>u.kids.some(k=>k[0]===id));
const couplesOf=(s,id)=>couples(s).filter(u=>u.a===id||u.b===id);
const kids=(s,id)=>s.nodes.filter(n=>n.p===id);
const under=(s,id)=>{const out=[id];for(let i=0;i<out.length;i++)for(const k of kids(s,out[i]))out.push(k.id);return out;};

// Row of every person: partners share it, a child is one row lower. null when that is impossible (somebody would be their own ancestor).
function generations(s){
 let g=rows(s,[]);const level=[];
 // Brothers and sisters are brought to one row wherever a marriage between generations does not forbid it.
 if(g)for(const u of couples(s).filter(u=>u.kids.length>1)){
  if(new Set(u.kids.map(k=>g.get(k[0]))).size<2)continue;const q=rows(s,[...level,u]);if(q){level.push(u);g=q;}
 }
 return g;
}
function rows(s,level){
 const g=new Map(s.nodes.map(n=>[n.id,0])),list=couples(s),max=s.nodes.length+1;
 const of=u=>[u.a,u.b].filter(Boolean);
 // Everybody joined by a chain of partners stands in one row, so the chain is moved as a whole.
 const chains=[];
 for(const u of list){
  const joined=chains.filter(c=>of(u).some(p=>c.has(p))),c=joined[0]||new Set();if(!joined.length)chains.push(c);
  for(const other of joined.slice(1)){for(const p of other)c.add(p);chains.splice(chains.indexOf(other),1);}for(const p of of(u))c.add(p);
 }
 for(let pass=0;pass<4*max+8;pass++){
  let moved=false;const set=(id,v)=>{if(g.get(id)<v){g.set(id,v);moved=true;}};
  for(const u of list){const m=Math.max(...of(u).map(p=>g.get(p)));for(const p of of(u))set(p,m);for(const [k] of u.kids)set(k,m+1);}
  for(const u of level){const m=Math.max(...u.kids.map(k=>g.get(k[0])));for(const [k] of u.kids)set(k,m);}
  // Partners without parents stand just above their children, not at the top of the drawing.
  if(!moved)for(const chain of chains){
   const kids=list.filter(u=>chain.has(u.a)).flatMap(u=>u.kids);if(!kids.length)continue;
   const v=Math.min(...kids.map(k=>g.get(k[0])))-1;if([...chain].every(p=>v>g.get(p)))for(const p of chain)set(p,v);
  }
  if(Math.max(0,...g.values())>max)return null;
  if(!moved){const low=Math.min(...g.values());for(const [k,v] of g)g.set(k,v-low);return g;}
 }
 return null;
}

function valid(s){
 const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,bool=b=>typeof b==='boolean';
 if(!s||s.v!==1||!own(KINDS,s.kind)||!text(s.title,LIMIT.title,true)||!bool(s.light)||!bool(s.legend)||!int(s.dir,0,1))return false;
 if(![s.nodes,s.links,s.groups].every(Array.isArray)||s.nodes.length>LIMIT.nodes||s.links.length>LIMIT.links||s.groups.length>LIMIT.groups)return false;
 const ids=new Set(),all=[...s.nodes,...s.links];
 for(const n of all){if(!n||!int(n.id,1,1e6)||ids.has(n.id))return false;ids.add(n.id);}
 const map=byId(s),has=id=>map.has(id);
 if(!s.nodes.every(n=>text(n.t,LIMIT.text[s.kind],s.kind==='gen')))return false;
 if(!s.off||typeof s.off!=='object'||Array.isArray(s.off)||!Object.entries(s.off).every(([k,q])=>has(+k)&&Array.isArray(q)&&q.length===2&&q.every(x=>Number.isFinite(x)&&Math.abs(x)<=2e4)))return false;
 if(s.part!==null&&!(Array.isArray(s.part)&&s.part.length===4&&int(s.part[2],1,12)&&int(s.part[3],1,12)&&int(s.part[0],0,s.part[2]-1)&&int(s.part[1],0,s.part[3]-1)))return false;
 if(s.kind!=='gen'&&s.groups.length)return false;
 if(s.kind==='gen'){
  if(!s.nodes.every(n=>own(SEX,n.s)&&year(n.b)&&year(n.d)&&bool(n.x)&&bool(n.i)))return false;
  const child=new Set(),pairs=new Set();
  for(const l of s.links){
   if(!has(l.a)||l.a===l.b)return false;
   if(l.k==='odnos'){if(!has(l.b)||!own(RELATION,l.t))return false;continue;}
   if(l.k!=='par'||!(l.b===0||has(l.b))||!own(COUPLE,l.t)||!year(l.y)||!year(l.z)||!Array.isArray(l.kids)||!Array.isArray(l.tw))return false;
   const key=[l.a,l.b].sort((a,b)=>a-b).join();if(pairs.has(key))return false;pairs.add(key);
   for(const k of l.kids){if(!Array.isArray(k)||k.length!==2||!has(k[0])||child.has(k[0])||!['b','p','u'].includes(k[1]))return false;child.add(k[0]);}
   const at=id=>l.kids.findIndex(k=>k[0]===id);
   if(!l.tw.every(q=>Array.isArray(q)&&q.length===3&&at(q[0])>=0&&at(q[1])===at(q[0])+1&&bool(q[2]))||new Set(l.tw.map(q=>q[0])).size!==l.tw.length)return false;
  }
  const inside=new Set();
  for(const q of s.groups){if(!Array.isArray(q)||!q.length||!q.every(id=>has(id)&&!inside.has(id)&&inside.add(id)))return false;}
  return !s.nodes.length||!!generations(s);
 }
 if(s.kind==='eko')return (!s.nodes.length||s.nodes.filter(n=>n.c===true).length===1)&&s.nodes.every(n=>bool(n.c))&&
  s.links.every(l=>l.k==='veza'&&has(l.a)&&has(l.b)&&l.a!==l.b&&own(TIE,l.t)&&int(l.f,0,3))&&new Set(s.links.map(l=>[l.a,l.b].sort((a,b)=>a-b).join())).size===s.links.length;
 // Trees: one root, every parent exists, no loops.
 if(s.links.length||s.nodes.filter(n=>n.p===0).length>1||!s.nodes.every(n=>n.p===0||has(n.p)))return false;
 for(const n of s.nodes){let p=n.p,k=0;while(p){if(++k>LIMIT.depth)return false;p=map.get(p).p;}}
 if(s.kind==='arg')return s.nodes.every(n=>own(ROLE,n.r)&&int(n.g,0,1e6)&&(n.r==='c')===(n.p===0)&&(n.r!=='o'||map.get(n.p).r==='p')&&(!n.g||n.p>0));
 return s.nodes.every(n=>bool(n.w)&&bool(n.y)&&!(n.w&&n.p===0)&&!(n.p&&map.get(n.p).w)&&!(n.y&&(n.w||kids(s,n.id).length!==1||!kids(s,n.id)[0].w)));
}

const blank=(kind,more={})=>({v:1,kind,title:'',light:true,legend:true,dir:0,nodes:[],links:[],groups:[],off:{},part:null,...more});
const person=(id,t='',q='n',more={})=>({id,t,s:q,b:'',d:'',x:false,i:false,...more});
const couple=(id,a,b,t='brak',more={})=>({id,k:'par',a,b,t,y:'',z:'',kids:[],tw:[],...more});

// ---- text entry ----
class Unos extends Error{constructor(t,line=0,at=-1){super(t);this.line=line;this.at=at;}}
const fail=(t,line,at)=>{throw new Unos(t,line,at);};
// Lines with their depth: an indented line belongs to the nearest less indented line above it.
function outline(src){
 const rows=[],stack=[];
 String(src).split(/\r?\n/).forEach((raw,i)=>{
  if(!raw.trim())return;const indent=raw.match(/^\s*/)[0].replace(/\t/g,'    ').length;
  while(stack.length&&stack.at(-1).indent>=indent)stack.pop();
  const row={indent,line:i+1,text:raw.trim(),up:stack.at(-1)||null,depth:stack.length};rows.push(row);stack.push(row);
 });
 return rows;
}
// One pass, so that a backslash is always escaped together with everything it escapes. WORD also escapes spaces.
const RESERVED=/[\\+():=,]|#(?=\d+$)/g,WORD=/[\\+():=, ]|#(?=\d+$)/g,esc=(t,set=RESERVED)=>t.replace(set,'\\$&');
// Splits at an unescaped separator; the pieces keep their escapes.
function cut(t,sep,most=Infinity){const out=[];let q='';for(let i=0;i<t.length;i++){if(t[i]==='\\'&&i+1<t.length){q+=t[i]+t[++i];continue;}if(t[i]===sep&&out.length<most-1){out.push(q);q='';}else q+=t[i];}out.push(q);return out;}
const plain=t=>clean(t.replace(/\\(.)/g,'$1'));
// A year as typed: at most 12 characters.
function year4(t,line){const v=plain(t);if(v.length>12)fail('Godina može imati najviše 12 znakova.',line);return v;}
const YEAR=/^\d{4}$/,word=v=>esc(v,WORD);
const START={brak:'brak',vjenčani:'brak',veza:'veza',izvanbračna:'veza',razdvojeni:'razdvojeni',rastava:'razdvojeni',razvedeni:'razvedeni',razvod:'razvedeni'};

function genFromText(src,title=''){
 const s=blank('gen',{title}),names=new Map();let id=0;
 const fresh=()=>++id;
 // "Ana Horvat (ž, 1950-2012, posvojena)" or "=Ana Horvat" for somebody already in the text.
 function read(raw,line){
  let t=raw.trim();const ref=t.startsWith('=');if(ref)t=t.slice(1).trim();
  const open=cut(t,'(');const name=plain(open[0]),out={rel:'b',twin:0};let list=[];
  if(open.length>2)fail('Previše otvorenih zagrada.',line);
  if(open.length===2){const [inside,...rest]=cut(open[1],')');if(!rest.length)fail('Nedostaje zatvorena zagrada iza osobe „'+name+'”.',line);if(plain(rest.join(')')))fail('Iza zagrade može doći samo + ili dvotočka.',line);list=cut(inside,',').map(clean).filter(Boolean);}
  if(name.length>LIMIT.text.gen)fail('Ime može imati najviše '+LIMIT.text.gen+' znakova.',line);
  let p;
  if(ref){
   const m=open[0].match(/^(|.*[^\\])#(\d+)\s*$/),key=m?plain(m[1]):name,n=m?+m[2]:1;
   p=(names.get(key.toLowerCase())||[])[n-1]||{later:key,n,line};
  }else{
   if(!name&&!list.length)fail('Nedostaje ime osobe.',line);
   p=person(fresh(),name);s.nodes.push(p);const k=name.toLowerCase();if(!names.has(k))names.set(k,[]);names.get(k).push(p);
  }
  for(const item of list){
   let m;
   // A year that is not four digits is written after "r." (birth) or "†" (death), as it was typed.
   if((m=item.match(/^(r\.|†)\s*(.+)$/i))){const v=year4(m[2],line);if(m[1]==='†'){p.d=v;p.x=true;}else p.b=v;continue;}
   const w=item.toLowerCase();
   if(/^(m|muško|muškarac)$/.test(w))p.s='m';else if(/^(ž|z|žensko|žena)$/.test(w))p.s='z';else if(w==='?'||w==='nepoznato')p.s='n';
   else if((m=w.match(/^(\d{4}|\?)?\.?\s*[-–]\s*(\d{4}|\?)?\.?$/))){p.b=m[1]&&m[1]!=='?'?m[1]:'';if(m[2]){p.d=m[2]==='?'?'':m[2];p.x=true;}}
   else if((m=w.match(/^(\d{4})\.?$/)))p.b=m[1];
   else if(/^(†|umro|umrla|preminuo|preminula)$/.test(w))p.x=true;else if(/^(indeks|index)$/.test(w))p.i=true;
   else if(/^posvojen[ao]?$/.test(w))out.rel='p';else if(/^udomljen[ao]?$/.test(w))out.rel='u';
   else if(/^(blizanac|blizanka)$/.test(w))out.twin=1;else if(/^jednojajčan[aio]?$/.test(w))out.twin=2;
   else fail('Ne razumijem „'+w+'”. Primjer: Ana (ž, 1950-2012, posvojena).',line);
  }
  return {p,...out};
 }
 const rows=outline(src).map(r=>{
  const [people,...info]=cut(r.text,':'),list=cut(people,'+');
  if(list.length>2)fail('U jednom retku mogu biti najviše dvije osobe. Drugi brak upiši u novi redak, sa znakom = ispred imena.',r.line);
  if(info.length&&list.length<2)fail('Dvotočka opisuje par, a u retku je samo jedna osoba.',r.line);
  return {...r,people:list.map(t=>read(t,r.line)),info:info.join(':')};
 });
 const map=new Map(rows.map((r,i)=>[r.line,i]));
 for(const r of rows)for(const q of r.people)if(q.p.later!==undefined){
  const w=q.p,p=(names.get(w.later.toLowerCase())||[])[w.n-1];if(!p)fail('Osoba „'+w.later+'” iza znaka = nije upisana u drugom retku.',w.line);
  for(const k of ['s','b','d','x','i'])if(w[k]!==undefined)p[k]=w[k];q.p=p;
 }
 for(const r of rows){
  const [a,b]=r.people.map(q=>q.p.id);if(a===b)fail('Osoba ne može biti u paru sama sa sobom.',r.line);
  const pair=q=>couples(s).find(u=>u.a===a&&u.b===q||u.b===a&&u.a===q&&q);
  if(b){
   if(pair(b))fail('Taj je par već upisan.',r.line);const u=couple(0,a,b);u.id=-(s.links.length+1);
   let t='',after='';for(const item of clean(r.info).match(/(?:\\.|[^\s,\\])+/g)||[]){
    const w=item.toLowerCase();
    if(after){u[after]=year4(item,r.line);after='';continue;}
    if(w==='od'||w==='do'){after=w==='od'?'y':'z';continue;}
    if(Object.hasOwn(START,w)){t=START[w];u.t=t;}else if(/^\d{4}\.?$/.test(w)){const v=w.slice(0,4);if(t==='razdvojeni'||t==='razvedeni')u.z=v;else u.y=v;}
    else if(w==='zajednica'){/* second word of "izvanbračna zajednica" */}
    else fail('Ne razumijem „'+w+'”. Iza dvotočke piši npr. brak 1975 razvod 2010.',r.line);
   }
   if(after)fail('Iza „od” i „do” dolazi godina.',r.line);
   s.links.push(u);r.u=u;
  }
  if(r.up){
   const up=rows[map.get(r.up.line)];
   if(!up.u){const one=up.people[0].p.id;up.u=couples(s).find(u=>u.a===one&&u.b===0);if(!up.u){up.u=couple(-(s.links.length+1),one,0,'veza');s.links.push(up.u);}}
   const q=r.people[0],had=parentsOf(s,q.p.id);
   if(had&&had!==up.u)fail('Osoba „'+(q.p.t||'bez imena')+'” već ima upisane roditelje.',r.line);
   if(!had){
    const last=up.u.kids.at(-1);up.u.kids.push([q.p.id,q.rel]);
    if(q.twin){if(!last)fail('Blizanac se upisuje u redak odmah ispod svojeg brata ili sestre.',r.line);up.u.tw.push([last[0],q.p.id,q.twin===2]);}
   }
  }
 }
 for(const l of s.links)l.id=fresh();
 return s;
}
function genToText(s,done=new Set()){
 const map=byId(s),used=new Set(),out=[],count=new Map(),label=new Map();
 // The number after # counts people with the same name in the order in which the text introduces them.
 const nameOf=n=>{const k=n.t.toLowerCase(),i=label.get(n.id);return '='+esc(n.t)+(count.get(k)>1&&i>1?'#'+i:'');};
 function show(id,child=null){
  const n=map.get(id),tag=[];
  if(!done.has(id)){
   done.add(id);const k=n.t.toLowerCase();count.set(k,(count.get(k)||0)+1);label.set(id,count.get(k));
   tag.push({m:'m',z:'ž',n:'?'}[n.s]);
   if([n.b,n.d].every(v=>!v||YEAR.test(v))){if(n.x&&(n.b||n.d))tag.push((n.b||'?')+'-'+(n.d||'?'));else if(n.b)tag.push(n.b);else if(n.x)tag.push('†');}
   else{if(n.b)tag.push('r. '+esc(n.b));if(n.x)tag.push(n.d?'† '+esc(n.d):'†');}
   if(n.i)tag.push('indeks');
   child?.(tag);return esc(n.t)+(n.t?' ':'')+'('+tag.join(', ')+')';
  }
  child?.(tag);return nameOf(n)+(tag.length?' ('+tag.join(', ')+')':'');
 }
 const about=u=>{
  const ended=u.t==='razdvojeni'||u.t==='razvedeni',w=[];if(u.t==='veza')w.push('veza');else if(u.y||u.t==='brak')w.push('brak');
  if(u.y)w.push(YEAR.test(u.y)?u.y:'od '+word(u.y));if(ended)w.push(u.t);if(u.z)w.push(ended&&YEAR.test(u.z)?u.z:'do '+word(u.z));return u.b?': '+w.join(' '):'';
 };
 function line(u,depth,first,child){
  used.add(u.id);const pad='  '.repeat(depth),a=first??u.a,b=other(u,a);
  out.push(pad+show(a,child)+(b?' + '+show(b)+about(u):''));
  for(const [k,rel] of u.kids){
   const tw=u.tw.find(q=>q[1]===k),mark=tag=>{if(rel!=='b')tag.push((rel==='p'?'posvojen':'udomljen')+(map.get(k).s==='z'?'a':''));if(tw)tag.push(tw[2]?map.get(k).s==='z'?'jednojajčana':'jednojajčani':map.get(k).s==='z'?'blizanka':'blizanac');};
   const mine=couplesOf(s,k).filter(q=>!used.has(q.id));
   if(!mine.length)out.push(pad+'  '+show(k,mark));
   mine.forEach((q,i)=>{if(!used.has(q.id))line(q,depth+1,k,i?null:mark);});
  }
 }
 const g=generations(s)||new Map();
 for(const u of [...couples(s)].sort((a,b)=>(g.get(a.a)-g.get(b.a))||a.id-b.id))if(!used.has(u.id))line(u,0);
 for(const n of s.nodes)if(!done.has(n.id))out.push(show(n.id));
 return out.join('\n');
}
function ekoFromText(src,title=''){
 const s=blank('eko',{title}),rows=outline(src);let id=0;
 if(!rows.length)fail('Upiši središte u prvi redak, npr. Obitelj H.',1);
 rows.forEach((r,i)=>{
  const [name,...info]=cut(r.text,':'),t=plain(name);if(!t)fail('Nedostaje naziv.',r.line);
  if(t.length>LIMIT.text.eko)fail('Naziv može imati najviše '+LIMIT.text.eko+' znakova.',r.line);
  s.nodes.push({id:++id,t,c:!i});if(!i){if(info.length)fail('Prvi redak je središte i nema vrstu veze.',r.line);return;}
  const l={id:0,k:'veza',a:id,b:1,t:'jaka',f:0};let none=false;
  for(const w of info.join(':').split(',').map(x=>clean(x).toLowerCase()).filter(Boolean)){
   if(w==='bez veze')none=true;else if(own(TIE,w))l.t=w;else if(w==='prema središtu')l.f=1;else if(w==='od središta')l.f=2;else if(w==='u oba smjera')l.f=3;
   else fail('Ne razumijem „'+w+'”. Primjer: Škola: napeta, u oba smjera.',r.line);
  }
  if(!none)s.links.push(l);
 });
 for(const l of s.links)l.id=++id;return s;
}
function ekoToText(s){
 const c=s.nodes.find(n=>n.c);if(!c)return '';
 return [esc(c.t),...s.nodes.filter(n=>!n.c).map(n=>{
  const l=s.links.find(q=>q.a===n.id&&q.b===c.id||q.b===n.id&&q.a===c.id),f=l&&(l.a===n.id||!l.f||l.f===3?l.f:3-l.f);
  return esc(n.t)+': '+(l?l.t+(f?', '+['','prema središtu','od središta','u oba smjera'][f]:''):'bez veze');
 })].join('\n');
}
const MARK={'+':'z','-':'p','!':'o'};
function argFromText(src,title=''){
 const s=blank('arg',{title}),rows=outline(src);let id=0,group=0;
 rows.forEach((r,i)=>{
  if(!r.up){if(i)fail('Mapa ima jednu glavnu tvrdnju. Uvuci redak ispod tvrdnje na koju se odnosi.',r.line);const t=clean(r.text);if(t.length>LIMIT.text.arg)fail('Rečenica je preduga.',r.line);s.nodes.push(r.n={id:++id,t,r:'c',p:0,g:0});return;}
  const m=r.text.match(/^([+\-!&−–])\s*(.*)$/),t=m&&clean(m[2]);if(!m)fail('Redak počinje s + (razlog), & (zajedno s prethodnim), - (prigovor) ili ! (odgovor).',r.line);
  if(!t)fail('Nedostaje rečenica.',r.line);if(t.length>LIMIT.text.arg)fail('Rečenica može imati najviše '+LIMIT.text.arg+' znakova.',r.line);
  const p=r.up.n.id,last=s.nodes.filter(n=>n.p===p).at(-1);let role=MARK[m[1]]||'p',g=0;
  if(m[1]==='&'){if(!last)fail('Znak & vrijedi samo ispod razloga ili prigovora na istoj razini.',r.line);role=last.r;g=last.g||(last.g=++group);}
  if(role==='o'&&r.up.n.r!=='p')fail('Odgovor (!) stoji ispod prigovora.',r.line);
  s.nodes.push(r.n={id:++id,t,r:role,p,g});
 });
 return s;
}
function argToText(s){
 const out=[],walk=(n,d)=>{
  const mates=n.p?kids(s,n.p):[],before=mates[mates.indexOf(n)-1],sign=!n.p?'':n.g&&before?.g===n.g?'& ':{z:'+ ',p:'- ',o:'! '}[n.r];
  out.push('  '.repeat(d)+sign+n.t);for(const k of kids(s,n.id))walk(k,d+1);
 };
 for(const n of s.nodes)if(!n.p)walk(n,0);return out.join('\n');
}
// Labelled brackets: [S [NP Ana] [VP čita [NP knjigu]]]. Neighbouring words are one leaf; a leaf of several words under its label
// is an unanalysed phrase with a triangle. The caret asks for a triangle over one word: [NP^ Ana]. Escape: \[ \] \^ \\.
function synFromText(src,title=''){
 const s=blank('syn',{title,legend:true}),t=String(src);let i=0,id=0;
 const space=()=>{while(i<t.length&&/\s/.test(t[i]))i++;};
 const word=()=>{let q='';const from=i;let hat=false;while(i<t.length&&!/[\s[\]]/.test(t[i])){if(t[i]==='\\'&&i+1<t.length){q+=t[i+1];i+=2;hat=false;}else{hat=t[i]==='^';q+=t[i++];}}return {q:hat&&q.length>1?q.slice(0,-1):q,hat:hat&&q.length>1,from};};
 const long=(q,at)=>{if(q.length>LIMIT.text.syn)fail('Oznaka ili riječ može imati najviše '+LIMIT.text.syn+' znakova.',0,at);};
 function node(p,depth){
  const open=i++;space();if(depth>LIMIT.depth-1)fail('Stablo može imati najviše '+LIMIT.depth+' razina.',0,open);
  const l=word();if(!l.q)fail('Iza zagrade [ mora doći oznaka, npr. NP.',0,open);long(l.q,open);
  const n={id:++id,t:l.q,p,w:false,y:false};s.nodes.push(n);let words=[],start=0,leaves=0,branches=0;
  const flush=()=>{if(!words.length)return;const q=words.join(' ');long(q,start);s.nodes.push({id:++id,t:q,p:n.id,w:true,y:false});leaves++;words=[];};
  for(;;){
   space();if(i>=t.length)fail('Nedostaje zagrada ] za oznaku '+n.t+'.',0,open);
   if(t[i]===']'){i++;break;}
   if(t[i]==='['){flush();branches++;node(n.id,depth+1);continue;}
   if(!words.length)start=i;const w=word();words.push(w.hat?w.q+'^':w.q);
  }
  flush();
  const leaf=leaves===1&&!branches&&s.nodes.find(q=>q.p===n.id);
  if(leaf&&(l.hat||/\s/.test(leaf.t)))n.y=true;else if(l.hat)fail('Trokut (^) stoji iznad samih riječi, bez daljnjeg grananja.',0,open);
 }
 space();if(i>=t.length)return s;
 if(t[i]!=='[')fail('Zapis počinje zagradom [, npr. [S [NP Ana] [VP čita]].',0,i);
 node(0,0);space();if(i<t.length)fail(t[i]===']'?'Zagrada ] je viška.':'Iza zadnje zagrade ima još teksta.',0,i);
 return s;
}
function synToText(s){
 const e=(t,set=/[\\[\]^]/g)=>t.replace(set,'\\$&'),walk=n=>n.w?e(n.t):'['+e(n.t,/[\\[\]^ ]/g)+(n.y&&!/\s/.test(kids(s,n.id)[0].t)?'^':'')+kids(s,n.id).map(k=>' '+walk(k)).join('')+']';
 const root=s.nodes.find(n=>!n.p);return root?walk(root):'';
}
const READ={gen:genFromText,eko:ekoFromText,arg:argFromText,syn:synFromText},WRITE={gen:genToText,eko:ekoToText,arg:argToText,syn:synToText};
const toText=s=>WRITE[s.kind](s);
// The elements in the order in which the text names them.
function textOrder(s){
 if(s.kind==='gen'){const done=new Set();genToText(s,done);const map=byId(s);return [...done].map(id=>map.get(id));}
 if(s.kind==='eko')return [...s.nodes.filter(n=>n.c),...s.nodes.filter(n=>!n.c)];
 const out=[],walk=n=>{out.push(n);kids(s,n.id).forEach(walk);};s.nodes.filter(n=>!n.p).forEach(walk);return out;
}
// Reads the text into the diagram `s`. What the text cannot say (relationships, households, ties between systems, moved places)
// stays with the people and systems of the same name. Returns {state} or {error,line,at}.
function fromText(s,src){
 try{
  if(String(src).length>LIMIT.input)fail('Tekst je predug.');
  const q=READ[s.kind](src,s.title);
  if(q.nodes.length>LIMIT.nodes)fail('Dijagram može imati najviše '+LIMIT.nodes+' elemenata, a u tekstu ih je '+q.nodes.length+'.');
  Object.assign(q,{light:s.light,legend:s.legend,dir:s.dir});
  // Same name (its n-th appearance) keeps its number.
  const seen=new Map(),key=(n,box)=>{const k=(n.r||'')+(n.w?'w':'')+n.t.toLowerCase(),i=(box.get(k)||0)+1;box.set(k,i);return k+'\n'+i;};
  const old=new Map(textOrder(s).map(n=>[key(n,seen),n.id])),now=new Map();let free=Math.max(next(s),next(q));
  const to=new Map(q.nodes.map(n=>[n.id,old.get(key(n,now))??free++])),r=id=>id?to.get(id):0;
  for(const n of q.nodes){n.id=r(n.id);if(n.p!==undefined)n.p=r(n.p);}
  for(const l of q.links){l.id=free++;l.a=r(l.a);l.b=r(l.b);if(l.kids){l.kids=l.kids.map(([k,x])=>[r(k),x]);l.tw=l.tw.map(([a,b,m])=>[r(a),r(b),m]);}}
  const map=byId(q),center=q.nodes.find(n=>n.c)?.id;
  for(const l of s.links)if(map.has(l.a)&&map.has(l.b)&&(l.k==='odnos'||l.k==='veza'&&l.a!==center&&l.b!==center))q.links.push(structuredClone(l));
  q.groups=s.groups.map(g=>g.filter(id=>map.has(id))).filter(g=>g.length);
  for(const [id,v] of Object.entries(s.off))if(map.has(+id))q.off[id]=v;
  if(!valid(q))fail(s.kind==='gen'?'Obiteljske veze nisu moguće po naraštajima. Provjeri je li netko upisan kao vlastiti predak ili kao partner svojeg pretka ili potomka.':'Zapis nije moguće nacrtati.');
  return {state:q};
 }catch(e){if(!(e instanceof Unos))throw e;return {error:e.message,line:e.line,at:e.at};}
}

// ---- edits: each changes the given state and returns the id to select, or a string with the reason why not ----
const full=s=>s.nodes.length>=LIMIT.nodes&&'Dijagram može imati najviše '+LIMIT.nodes+' elemenata.';
const checked=s=>s.kind!=='gen'||generations(s)?null:'Ta veza nije moguća po naraštajima. Provjeri je li netko upisan kao vlastiti predak ili kao partner svojeg pretka ili potomka.';
const EDIT={
 set(s,id,more){Object.assign(byId(s).get(id)||s.links.find(l=>l.id===id),more);return id;},
 person(s){const no=full(s);if(no)return no;const n=person(next(s));s.nodes.push(n);return n.id;},
 partner(s,id){
  const no=full(s);if(no)return no;const me=byId(s).get(id),n=person(next(s),'',{m:'z',z:'m',n:'n'}[me.s]);s.nodes.push(n);
  // The first partner joins a parent who was alone with the children.
  const alone=couplesOf(s,id).find(u=>!u.b);if(alone){alone.b=n.id;alone.t='brak';}else s.links.push(couple(next(s),id,n.id));return n.id;
 },
 child(s,id,uid=0){
  const no=full(s);if(no)return no;const n=person(next(s));let u=couples(s).find(q=>q.id===uid)||couplesOf(s,id).at(-1);s.nodes.push(n);
  if(!u){u=couple(next(s),id,0,'veza');s.links.push(u);}u.kids.push([n.id,'b']);return n.id;
 },
 sibling(s,id){const no=full(s);if(no)return no;const u=parentsOf(s,id);if(!u)return 'Najprije dodaj roditelje.';const n=person(next(s));s.nodes.push(n);u.kids.splice(u.kids.findIndex(k=>k[0]===id)+1,0,[n.id,'b']);u.tw=u.tw.filter(q=>u.kids.findIndex(k=>k[0]===q[1])===u.kids.findIndex(k=>k[0]===q[0])+1);return n.id;},
 parents(s,id){
  if(s.nodes.length+2>LIMIT.nodes)return full(s)||'Nema mjesta za još dvije osobe.';if(parentsOf(s,id))return 'Ta osoba već ima roditelje.';
  const a=person(next(s),'','m');s.nodes.push(a);const b=person(next(s),'','z');s.nodes.push(b);s.links.push(couple(next(s),a.id,b.id,'brak',{kids:[[id,'b']]}));return a.id;
 },
 pair(s,a,b){if(couplesOf(s,a).some(u=>other(u,a)===b))return 'Te su osobe već par.';s.links.push(couple(next(s),a,b));return checked(s)||s.links.at(-1).id;},
 relation(s,a,b,t){const l=s.links.find(q=>q.k==='odnos'&&(q.a===a&&q.b===b||q.a===b&&q.b===a));if(l){l.t=t;return l.id;}s.links.push({id:next(s),k:'odnos',a,b,t});return s.links.at(-1).id;},
 // Birth order: moves a child one place; twins stay neighbours, so they move together.
 order(s,id,step){
  const u=parentsOf(s,id);if(!u)return 'Najprije dodaj roditelje.';
  const blocks=[];for(const k of u.kids)if(u.tw.some(q=>q[1]===k[0]))blocks.at(-1).push(k);else blocks.push([k]);
  const i=blocks.findIndex(b=>b.some(k=>k[0]===id)),j=i+step;if(!blocks[j])return step<0?'Već je najstariji.':'Već je najmlađi.';
  [blocks[i],blocks[j]]=[blocks[j],blocks[i]];u.kids=blocks.flat();return id;
 },
 twin(s,id,how){// how: 0 none, 1 twins, 2 identical twins, with the older neighbour
  const u=parentsOf(s,id),i=u?u.kids.findIndex(k=>k[0]===id):-1;if(i<1)return 'Blizanac se označava na mlađem od dvoje susjedne djece.';
  u.tw=u.tw.filter(q=>q[1]!==id);if(how)u.tw.push([u.kids[i-1][0],id,how===2]);return id;
 },
 house(s,id,g){
  for(const q of s.groups){const i=q.indexOf(id);if(i>=0)q.splice(i,1);}
  if(g>=0){if(s.groups[g])s.groups[g].push(id);else s.groups.push([id]);}
  s.groups=s.groups.filter(q=>q.length);return id;
 },
 system(s){
  const no=full(s);if(no)return no;const c=s.nodes.find(n=>n.c),n={id:next(s),t:c?'Novi sustav':'Obitelj',c:!c};s.nodes.push(n);
  if(c)s.links.push({id:next(s),k:'veza',a:n.id,b:c.id,t:'jaka',f:0});return n.id;
 },
 tie(s,a,b){if(s.links.some(l=>l.a===a&&l.b===b||l.a===b&&l.b===a))return 'Ti su sustavi već povezani.';s.links.push({id:next(s),k:'veza',a,b,t:'jaka',f:0});return s.links.at(-1).id;},
 argument(s,id,r,together=false){
  const no=full(s);if(no)return no;const map=byId(s),n={id:next(s),t:{c:'Nova tvrdnja',z:'Novi razlog',p:'Novi prigovor',o:'Novi odgovor'}[r],r,p:id||0,g:0};
  if(!s.nodes.length)Object.assign(n,{r:'c',p:0,t:'Nova tvrdnja'});
  else if(together){
   const me=map.get(id);if(!me.p)return 'Glavna tvrdnja nema s čime djelovati zajedno. Odaberi razlog ili prigovor.';
   if(!me.g)me.g=Math.max(0,...s.nodes.map(q=>q.g))+1;Object.assign(n,{p:me.p,r:me.r,g:me.g,t:'Nova pretpostavka'});
   const last=s.nodes.findLastIndex(q=>q.p===me.p&&q.g===me.g);s.nodes.splice(last+1,0,n);return tooDeep(s)||n.id;
  }else if(r==='o'&&map.get(id)?.r!=='p')return 'Odgovor se dodaje na prigovor. Odaberi prigovor.';
  s.nodes.push(n);return tooDeep(s)||n.id;
 },
 alone(s,id){const n=byId(s).get(id);n.g=0;tidyGroups(s);return id;},
 role(s,id,r){const n=byId(s).get(id);if(r==='o'&&byId(s).get(n.p)?.r!=='p')return 'Odgovor stoji ispod prigovora.';if(n.r==='p'&&r!=='p')for(const k of kids(s,id))if(k.r==='o')k.r='p';n.r=r;n.g=0;tidyGroups(s);return id;},
 branch(s,id,w=false){
  const no=full(s);if(no)return no;const n={id:next(s),t:w?'riječ':'XP',p:id||0,w,y:false};
  if(!s.nodes.length){n.t='S';n.w=false;n.p=0;}
  else{const me=byId(s).get(id);if(me.w)return 'Riječ je na kraju grane. Odaberi oznaku iznad nje.';me.y=false;}
  s.nodes.push(n);return tooDeep(s)||n.id;
 },
 above(s,id){// a new label between the node and its parent
  const no=full(s);if(no)return no;const i=s.nodes.findIndex(n=>n.id===id),me=s.nodes[i],up=byId(s).get(me.p),n={id:next(s),t:'XP',p:me.p,w:false,y:me.w&&!!up?.y};
  if(up)up.y=false;me.p=n.id;s.nodes.splice(i,0,n);return tooDeep(s)||n.id;
 },
 triangle(s,id){
  let n=byId(s).get(id);if(n.w)n=byId(s).get(n.p);const k=kids(s,n.id);
  if(k.length!==1||!k[0].w)return 'Trokut stoji iznad samih riječi. Odaberi oznaku ispod koje je samo tekst.';
  if(n.y&&/\s/.test(k[0].t))return 'Nekoliko riječi pod jednom oznakom uvijek ima trokut. Za grananje odaberi Raščlani.';n.y=!n.y;return n.id;
 },
 split(s,id){// an unanalysed phrase becomes one label per word
  let n=byId(s).get(id);if(n.w)n=byId(s).get(n.p);const k=kids(s,n.id)[0],words=k?.w?k.t.split(/\s+/):[];
  if(words.length<2)return 'Raščlaniti se može skupina od više riječi.';if(s.nodes.length+2*words.length>LIMIT.nodes)return full(s)||'Nema mjesta za sve riječi.';
  n.y=false;s.nodes=s.nodes.filter(q=>q!==k);let first=0;for(const w of words){const x={id:next(s),t:'X',p:n.id,w:false,y:false};s.nodes.push(x);first||=x.id;s.nodes.push({id:next(s),t:w,p:x.id,w:true,y:false});}
  return tooDeep(s)||first;
 },
 move(s,id,step){// order among siblings of a tree, or of the systems
  const me=byId(s).get(id),row=s.kind==='eko'?s.nodes.filter(n=>!n.c):kids(s,me.p),i=row.indexOf(me),o=row[i+step];if(i<0||!o)return step<0?'Već je prvi.':'Već je zadnji.';
  const a=s.nodes.indexOf(me),b=s.nodes.indexOf(o);[s.nodes[a],s.nodes[b]]=[o,me];regroup(s);return id;
 },
 remove(s,id){
  const link=s.links.findIndex(l=>l.id===id);
  if(link>=0){const l=s.links[link];if(l.kids?.length)return 'Par ima djecu. Najprije makni djecu ili jednu osobu iz para.';s.links.splice(link,1);return 0;}
  const n=byId(s).get(id);if(n.c&&s.nodes.length>1)return 'Središte ostaje dok postoje drugi sustavi.';
  const gone=new Set(s.kind==='arg'||s.kind==='syn'?under(s,id):[id]);
  const up=n.p||0;s.nodes=s.nodes.filter(q=>!gone.has(q.id));for(const k of gone)delete s.off[k];
  if(s.kind==='arg')tidyGroups(s);
  s.links=s.links.filter(l=>{
   if(l.k!=='par')return !gone.has(l.a)&&!gone.has(l.b);
   l.kids=l.kids.filter(k=>k[0]!==id);l.tw=l.tw.filter(q=>q[0]!==id&&q[1]!==id);
   if(l.a===id){l.a=l.b;l.b=0;}else if(l.b===id)l.b=0;else return !!(l.b||l.kids.length);
   if(!l.a||!l.kids.length)return false;
   const same=couplesOf(s,l.a).find(q=>q!==l&&!q.b);if(same){same.kids.push(...l.kids);same.tw.push(...l.tw);return false;}
   l.t='veza';l.y=l.z='';return true;
  });
  s.groups=s.groups.map(g=>g.filter(k=>k!==id)).filter(g=>g.length);return up;
 },
};
function tooDeep(s){const map=byId(s);for(const n of s.nodes){let p=n.p,k=0;while(p){if(++k>LIMIT.depth)return 'Dijagram može imati najviše '+LIMIT.depth+' razina.';p=map.get(p).p;}}return null;}
// Premises that work together stand next to each other; a group of one is no group.
function regroup(s){for(const p of s.nodes.map(n=>n.id)){const row=kids(s,p),list=[];for(const n of row)if(!list.includes(n))list.push(n,...(n.g?row.filter(q=>q!==n&&q.g===n.g):[]));const at=row.map(n=>s.nodes.indexOf(n)).sort((a,b)=>a-b);list.forEach((n,i)=>{s.nodes[at[i]]=n;});}}
function tidyGroups(s){for(const n of s.nodes)if(n.g&&!s.nodes.some(q=>q!==n&&q.g===n.g&&q.p===n.p&&q.r===n.r))n.g=0;regroup(s);}
// Neighbouring words under one label are one leaf, and several words alone under a label carry a triangle (as in the bracket text).
function settle(s,id){
 for(const n of [...s.nodes]){
  let last=null;for(const k of kids(s,n.id)){if(k.w&&last?.w){last.t+=' '+k.t;s.nodes.splice(s.nodes.indexOf(k),1);delete s.off[k.id];if(id===k.id)id=last.id;}else last=k;}
  const row=kids(s,n.id);if(row.length!==1||!row[0].w)n.y=false;else if(/\s/.test(row[0].t))n.y=true;
 }
 return id;
}
// Runs an edit on a copy. Returns {state,id} or {error}.
function edit(s,name,...args){
 const q=structuredClone(s);q.part=null;let id=EDIT[name](q,...args);if(typeof id==='string')return {error:id};if(q.kind==='syn')id=settle(q,id);
 return valid(q)?{state:q,id}:{error:checked(q)||'Ta promjena nije moguća.'};
}

// ---- examples (all people and cases are invented) ----
const GEN=`Josip (m, 1938-2009) + Ruža (ž, 1942): brak 1962
  Branko (m, 1964)
  Marija (ž, 1967)
Stjepan (m, 1940-2015) + Ljubica (ž, 1945): brak 1965
  Ivana (ž, 1969, indeks) + =Branko: brak 1992 razvod 2011
    Luka (m, 1994)
    Petra (ž, 1997)
    Nika (ž, 1997, jednojajčana)
    Matej (m, 2003, posvojen)
  Davor (m, 1973)`;
const EXAMPLES={
 gen:()=>{
  const s=genFromText(GEN,'Izmišljeni primjer: tri naraštaja obitelji'),id=t=>s.nodes.find(n=>n.t===t).id;
  for(const [a,b,t] of [['Ivana','Ljubica','blizak'],['Branko','Luka','sukob'],['Ivana','Davor','prekid']])EDIT.relation(s,id(a),id(b),t);
  s.groups=[['Ivana','Petra','Nika','Matej'].map(id)];return s;
 },
 eko:()=>{
  const s=ekoFromText(`Obitelj K. (majka i dvoje djece)
Škola: napeta, u oba smjera
Baka i djed: jaka, prema središtu
Centar za socijalni rad: slaba, prema središtu
Majčino radno mjesto: napeta, od središta
Susjedi: jaka, u oba smjera
Liječnica obiteljske medicine: jaka, prema središtu
Nogometni klub: jaka, u oba smjera
Otac: slaba`,'Izmišljeni primjer: ekomapa obitelji');
  s.links.push({id:next(s),k:'veza',a:2,b:4,t:'slaba',f:0});return s;
 },
 arg:()=>argFromText(`Fakultet treba produljiti radno vrijeme čitaonice.
  + U ispitnom roku studenti nemaju dovoljno mjesta za učenje.
    + U zadnjem su roku sva mjesta bila zauzeta do 10 sati.
  + Mnogi studenti rade do kasnog poslijepodneva.
  & Tko radi, može učiti u čitaonici samo navečer.
  - Dulje radno vrijeme povećava troškove.
    ! Dežurati mogu studenti demonstratori.
    ! Dovoljno je produljiti rad samo u ispitnim rokovima.`,'Izmišljeni primjer: rasprava o čitaonici'),
 syn:()=>synFromText('[S [NP [N Ana]] [VP [V čita] [NP [AP zanimljivu] [N knjigu]] [PP u školskoj knjižnici]]]','Primjer: Ana čita zanimljivu knjigu')
};
const EMPTY={gen:()=>{const s=blank('gen');s.nodes.push(person(1,'','n',{i:true}));return s;},eko:()=>{const s=blank('eko');EDIT.system(s);return s;},arg:()=>{const s=blank('arg');EDIT.argument(s,0,'c');return s;},syn:()=>{const s=blank('syn');EDIT.branch(s,0);return s;}};

// What the picture shows, in words: {title,head,rows} for the description read by a screen reader.
function describe(s){
 const map=byId(s),name=id=>map.get(id)?.t||'osoba bez imena',rows=[];
 if(s.kind==='gen'){
  for(const n of s.nodes){
   const up=parentsOf(s,n.id),say=[SEX[n.s].toLowerCase()];if(n.b)say.push('rođenje '+n.b);if(n.x)say.push('smrt'+(n.d?' '+n.d:''));if(n.i)say.push('indeksna osoba');
   if(up)say.push({b:'dijete',p:'posvojeno dijete',u:'udomljeno dijete'}[up.kids.find(k=>k[0]===n.id)[1]]+' osoba: '+[up.a,up.b].filter(Boolean).map(name).join(' i '));
   for(const u of couplesOf(s,n.id))if(u.b)say.push(COUPLE[u.t].toLowerCase()+' s: '+name(other(u,n.id))+(u.y?', od '+u.y:'')+(u.z?', do '+u.z:''));
   if(s.groups.some(g=>g.includes(n.id)))say.push('u označenom kućanstvu');
   rows.push([name(n.id),say.join('; ')]);
  }
  for(const l of s.links)if(l.k==='odnos')rows.push([name(l.a)+' i '+name(l.b),RELATION[l.t].toLowerCase()]);
 }else if(s.kind==='eko')for(const l of s.links)rows.push([name(l.a)+' i '+name(l.b),TIE[l.t].toLowerCase()+(l.f?', '+(l.f===3?'u oba smjera':'smjer prema: '+name(l.f===1?l.b:l.a)):'')]);
 else if(s.kind==='arg')for(const n of s.nodes)rows.push([ROLE[n.r]+(n.g?' (zajedno)':''),n.t+(n.p?' Odnosi se na: '+name(n.p):'')]);
 else rows.push(['Zapis zagradama',toText(s)]);
 return {title:KINDS[s.kind]+(s.title?'. '+s.title:''),head:['Element','Opis'],rows};
}
const initial=()=>EXAMPLES.gen();
return {KINDS,SEX,COUPLE,RELATION,TIE,FLOW,ROLE,LIMIT,EXAMPLES,EMPTY,valid,initial,generations,byId,couples,couplesOf,parentsOf,other,kids,under,toText,fromText,edit,describe,clean};
})();
if(typeof module!=='undefined')module.exports=Dijagrami;
