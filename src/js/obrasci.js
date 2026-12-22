'use strict';
// Studio Stručni obrasci (P-092): the engine. A template is data: parts with fields, links between entries and what counts as empty.
// Everything here is a pure function of the saved state (no DOM, no storage, no clock). Templates: obrascipredlosci.js.
// State: {v:1, t:template id or '' (nothing chosen yet), head:{field:text}, rows:{part:[{id,f:{field:text},l:{part:[id]}}]}, next, light, demo}.
// Only filled fields are stored, so a template may get a new field later and older works stay valid.
const Obrasci=(()=>{
 const LIMITS={rows:40,line:500,text:20000,total:400000};
 const templates=new Map();
 // Part: {id,name,fields} for the single fields, or {id,name,one,code,add,fields,links} for a list of entries.
 // Field: {k,name,kind:'line'|'text'|'date'|'num'|'pick',opts,hint,need}. `need` is the text of the check when it is empty.
 // Link: {to,name,back,max,need,backNeed}. It is stored on this entry; `back` is its name seen from the other entry.
 // `need` and `backNeed` may be functions of (entry, state) that return a text or ''.
 function define(t){templates.set(t.id,t);return t;}
 const get=s=>templates.get(s.t),part=(t,id)=>t.parts.find(p=>p.id===id);
 const head=(s,k)=>s.head[k]||'',val=(r,k)=>r.f[k]||'',rows=(s,p)=>s.rows[p]||[],links=(r,to)=>r.l[to]||[];
 const find=(s,p,id)=>rows(s,p).find(r=>r.id===id);
 const code=(s,p,id)=>part(get(s),p).code+(rows(s,p).findIndex(r=>r.id===id)+1);
 // Entries of `from` that link to the entry `id` of `to`, and the entries an entry links to, both in the order of the list.
 const back=(s,from,to,id)=>rows(s,from).filter(r=>links(r,to).includes(id));
 const linked=(s,r,to)=>rows(s,to).filter(q=>links(r,to).includes(q.id));
 const initial=t=>({v:1,t:t||'',head:{},rows:{},next:1,light:false,demo:!!(t&&templates.get(t).invented)});

 // ----- check of a saved state
 const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
 const clean=t=>!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(t);
 const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3];};
 function okValue(f,v){
  if(typeof v!=='string'||!v||!clean(v))return false;
  if(f.kind==='pick')return f.opts.some(o=>o[0]===v);
  if(f.kind==='date')return day(v);
  if(f.kind==='num')return /^\d{1,3}$/.test(v);
  return v.length<=(f.kind==='text'?LIMITS.text:LIMITS.line)&&(f.kind==='text'||!v.includes('\n'));
 }
 const okFields=(list,o)=>plain(o)&&Object.keys(o).every(k=>{const f=list.find(q=>q.k===k);return !!f&&okValue(f,o[k]);});
 function valid(s){
  if(!plain(s)||s.v!==1||typeof s.t!=='string'||typeof s.light!=='boolean'||typeof s.demo!=='boolean'||!Number.isSafeInteger(s.next)||s.next<1||s.next>1e12||!plain(s.head)||!plain(s.rows)||Object.keys(s).length!==7)return false;
  if(!s.t)return !Object.keys(s.head).length&&!Object.keys(s.rows).length;
  const t=templates.get(s.t);if(!t||!okFields(t.parts.filter(p=>!p.code).flatMap(p=>p.fields),s.head))return false;
  const seen=new Set();
  for(const [id,list] of Object.entries(s.rows)){
   const p=part(t,id);if(!p?.code||!Array.isArray(list)||list.length>LIMITS.rows)return false;
   for(const r of list){
    if(!plain(r)||Object.keys(r).length!==3||!Number.isSafeInteger(r.id)||r.id<1||r.id>=s.next||seen.has(r.id)||!okFields(p.fields,r.f)||!plain(r.l))return false;
    seen.add(r.id);
   }
  }
  // Links last, when every list is known.
  for(const [id,list] of Object.entries(s.rows))for(const r of list)for(const [to,ids] of Object.entries(r.l)){
   const l=part(t,id).links?.find(q=>q.to===to);
   if(!l||!Array.isArray(ids)||!ids.length||ids.length>(l.max||LIMITS.rows)||new Set(ids).size!==ids.length||!ids.every(n=>rows(s,to).some(q=>q.id===n)))return false;
  }
  return JSON.stringify(s).length<=LIMITS.total;
 }

 // ----- changes (the open state is changed in place)
 // Text as typed or pasted: no control characters, one line where one line is expected. Nothing is ever cut or dropped
 // from it; what does not fit is refused as a whole (`refused` says why) and the student keeps what was there.
 function tidy(f,v){
  let t=String(v).replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ');
  if(f.kind==='num')t=t.trim().replace(/^0+(?=\d)/,'');
  else if(f.kind!=='text')t=t.replace(/\n/g,' ');
  return t.trim()?t:'';
 }
 const size=s=>JSON.stringify(s).length;
 const FULL='Obrazac je dosegnuo najveću veličinu (400 000 znakova), pa ovo nije dodano. Skrati drugi tekst ili nastavi u novom obrascu.';
 // Why `v` cannot go into the field `f` of `o`, or ''. With the state `s`, the size of the whole form is checked too.
 function refused(f,v,o={},s=null){
  const t=tidy(f,v),limit=f.kind==='text'?LIMITS.text:LIMITS.line;
  if(!t)return '';
  if(f.kind==='date')return day(t)?'':'Taj datum ne postoji ili godina ima više od četiri znamenke, pa nije prihvaćen.';
  if(f.kind==='num')return /^\d{1,3}$/.test(t)?'':'„'+String(v).trim()+'” nije cijeli broj od 0 do 999, pa nije prihvaćeno.';
  if((f.kind==='line'||f.kind==='text')&&t.length>limit)return 'Nije prihvaćeno: tekst je dulji od granice za '+count(t.length-limit,'znak','znaka','znakova')+'. Polje prima najviše '+limit+' znakova.';
  if(s&&t.length>(o[f.k]||'').length){
   const had=Object.hasOwn(o,f.k),old=o[f.k];o[f.k]=t;const full=size(s)>LIMITS.total;if(had)o[f.k]=old;else delete o[f.k];
   if(full)return FULL;
  }
  return '';
 }
 // An empty value clears the field; a refused one leaves it as it was.
 function put(o,f,v,s=null){
  const t=tidy(f,v);
  if(!t)delete o[f.k];else if(!refused(f,v,o,s)&&okValue(f,t))o[f.k]=t;
  return o[f.k]||'';
 }
 function add(s,p){
  const list=s.rows[p]||(s.rows[p]=[]);if(list.length>=LIMITS.rows)return null;
  const r={id:s.next++,f:{},l:{}};list.push(r);
  if(size(s)>LIMITS.total){list.pop();s.next--;return null;}
  return r;
 }
 function remove(s,p,id){
  s.rows[p]=rows(s,p).filter(r=>r.id!==id);
  for(const list of Object.values(s.rows))for(const r of list)if(r.l[p]){r.l[p]=r.l[p].filter(n=>n!==id);if(!r.l[p].length)delete r.l[p];}
 }
 function move(s,p,id,by){
  const list=rows(s,p),i=list.findIndex(r=>r.id===id),j=i+by;if(i<0||j<0||j>=list.length)return false;
  [list[i],list[j]]=[list[j],list[i]];return true;
 }
 // Links the entry `id` of `from` with the entry `target` of `to`, or removes the link. A single link replaces the earlier one.
 function link(s,from,id,to,target,on){
  const r=find(s,from,id),l=part(get(s),from).links.find(q=>q.to===to);
  const old=r.l[to];let ids=links(r,to).filter(n=>n!==target);if(on)ids=l.max===1?[target]:[...ids,target];
  if(ids.length)r.l[to]=ids;else delete r.l[to];
  if(on&&size(s)>LIMITS.total){if(old)r.l[to]=old;else delete r.l[to];return false;}
  return true;
 }

 // ----- what is empty or not linked
 const say=(need,...a)=>typeof need==='function'?need(...a):need||'';
 const bare=r=>!Object.keys(r.f).length;
 // Neutral list: {part,id,field,text}. It names what is missing and says nothing about the quality of what is there.
 function missing(s){
  const t=get(s),out=[];if(!t)return out;
  for(const p of t.parts){
   if(!p.code){
    if(p.when&&!p.when(s))continue;
    for(const f of p.fields)if(!head(s,f.k)){const text=say(f.need,s);if(text)out.push({part:p.id,id:null,field:f.k,text});}
    continue;
   }
   const list=rows(s,p.id);
   if(!list.length){const text=say(p.none,s);if(text)out.push({part:p.id,id:null,field:null,text});continue;}
   for(const r of list){
    const note=(field,text)=>{if(text)out.push({part:p.id,id:r.id,field,text});};
    if(bare(r)){note(p.fields[0].k,'Stavka je prazna.');continue;}
    for(const f of p.fields)if(!val(r,f.k))note(f.k,say(f.need,r,s));
    for(const l of p.links||[])if(!links(r,l.to).length)note('>'+l.to,say(l.need,r,s));
    for(const q of t.parts)for(const l of q.links||[])if(l.to===p.id&&!back(s,q.id,p.id,r.id).length)note('<'+q.id,say(l.backNeed,r,s));
   }
  }
  return [...out,...(t.extra?.(s)||[])];
 }
 const empty=s=>!Object.keys(s.head).length&&!Object.values(s.rows).some(l=>l.length);

 // ----- text of documents
 // Places the student still has to fill are marked, so that the screen and Word can show them.
 const gap=t=>'\u0001['+t+']\u0002',or=(v,t)=>v||gap(t);
 const unmark=t=>t.replace(/[\u0001\u0002]/g,'');
 const date=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?+m[3]+'. '+ +m[2]+'. '+m[1]+'.':'';};
 const option=(p,k,v)=>p.fields.find(f=>f.k===k).opts.find(o=>o[0]===v)?.[1]||'';
 const cut=(t,n)=>{t=t.replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t;};
 // The first filled field of an entry is its name in lists.
 const label=(s,p,r,n=60)=>{const f=part(get(s),p).fields.find(q=>q.kind!=='pick'&&q.kind!=='date'&&q.kind!=='num'&&val(r,q.k));return f?cut(val(r,f.k),n):'bez opisa';};
 const count=(n,one,few,many)=>n+' '+(n%10===1&&n%100!==11?one:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?few:many);
 // Blocks of a document; the same blocks make the screen, the print, Word, the note and the package for Ductura.
 const B={
  h:(n,t)=>({k:'h',n,t}),p:(t,style='')=>({k:'p',t,style}),li:t=>({k:'li',t}),
  table:(head,rows,w=head.map(()=>1))=>({k:'table',head,rows,w}),
  // Pairs of a name and a value; empty pairs are left out.
  pairs:list=>({k:'table',head:null,rows:list.filter(q=>q[1]),w:[3,7]})
 };
 // Removes what the map does not show: the head, the entries of parts outside its columns (the parties of a law case)
 // whole, and of every other entry all but its first text, choices and numbers (studiji.js).
 function trim(s){
  const t=get(s);s.head={};
  for(const [id,list] of Object.entries(s.rows)){
   if(!t.columns.flat().includes(id)){for(const r of list)r.f={};continue;}
   const fields=part(t,id).fields,mark=k=>['pick','num'].includes(fields.find(f=>f.k===k).kind);
   for(const r of list){
    const shown=fields.find(f=>!['pick','date','num'].includes(f.kind)&&val(r,f.k))?.k;
    r.f=Object.fromEntries(Object.entries(r.f).filter(([k])=>k===shown||mark(k)));
   }
  }
 }
 return {trim,LIMITS,FULL,refused,define,templates,get,part,head,val,rows,links,find,code,back,linked,initial,valid,tidy,put,add,remove,move,link,missing,empty,gap,or,unmark,date,option,cut,label,count,B};
})();
if(typeof module!=='undefined')module.exports=Obrasci;
