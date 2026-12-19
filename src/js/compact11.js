'use strict';
// This codec is local to IndexedDB. Exports, fingerprints and the in-memory
// model always use the expanded structure. Never patch the live document.
const Compact11=(()=>{
 const tag='ductura-local-11.1',cache=new WeakMap();
 const bytes=new TextEncoder();
 const check=ok=>{if(!ok)throw Error('Oštećen lokalni zapis Studija.');};
 // JSON round-trips the studio snapshots. Keep non-JSON values (including
 // signed zero) as native structured-clone data instead of normalising them.
 function safe(v,lock=false){
   if(v===null||typeof v==='string'||typeof v==='boolean')return true;
   if(typeof v==='number')return Number.isFinite(v)&&!Object.is(v,-0);
   if(!v||typeof v!=='object')return false;
   if(Array.isArray(v)){
     if(Object.keys(v).length!==v.length)return false;
     for(let i=0;i<v.length;i++)if(!safe(v[i],lock))return false;
   }else{
     if(Object.getPrototypeOf(v)!==Object.prototype)return false;
     for(const k of Object.keys(v))if(!safe(v[k],lock))return false;
   }
   if(lock)Object.freeze(v);
   return true;
 }
 // Only snapshots created by the studio or decoded by us are immutable.
 // Imported or caller-owned mutable data is re-read on every pack.
 function snapshot(state){
   if(state&&typeof state==='object'&&safe(state,true))cache.set(state,{id:{}});
   return state;
 }
 function delta(a,b){
   let i=0,j=0;const len=Math.min(a.length,b.length);
   while(i<len&&a.charCodeAt(i)===b.charCodeAt(i))i++;
   while(j<len-i&&a.charCodeAt(a.length-1-j)===b.charCodeAt(b.length-1-j))j++;
   // JSON.stringify may escape an isolated surrogate in the middle span.
   // The splice uses UTF-16 indices throughout so the original pair survives.
   return [i,j,b.slice(i,b.length-j)];
 }
 function canonical(r){
   if(r?.media?.kind!=='pro10')return false;
   const m=r.media;
   return r.phase===true&&r.tool==='pen'&&r.w===1&&r.c===1&&r.input==='studio'&&
     Number.isSafeInteger(r.at)&&r.at>=0&&!Object.is(r.at,-0)&&Number.isSafeInteger(r.sheet)&&r.sheet>0&&
     typeof m.label==='string'&&typeof m.mode==='string'&&typeof m.op==='string'&&
     Object.keys(r).join(',')==='sheet,tool,w,c,input,at,media,p,phase'&&
     Object.keys(m).join(',')==='kind,mode,state,label,op'&&
     r.p?.length===2&&r.p.every((p,i)=>Array.isArray(p)&&p.length===4&&p[0]===(i?300:-300)&&
       p[1]===(i?180:-180)&&Object.is(p[2],0)&&p[3]===1);
 }
 const key=(sheet,mode)=>sheet+'/'+mode;
 const row=(sheet,mode,at,label,op,state)=>({sheet,tool:'pen',w:1,c:1,input:'studio',at,
   media:{kind:'pro10',mode,state,label,op},p:[[-300,-180,0,1],[300,180,0,1]],phase:true});
 function encode(r,streams){
   if(!canonical(r))return r;
   const {mode,label,op,state}=r.media,record=cache.get(state);
   if(!record&&!safe(state))return r;
   const id=key(r.sheet,mode),base=streams.get(id);
   const fields=[r.sheet,mode,r.at,label,op];
   const prev=base?base.token:null;
   // A delta may be reused only when both the base and the current state
   // are immutable and the immediate predecessor is unchanged.
   const hit=record?.encoded&&prev!==undefined&&record.prev===prev&&
       fields.every((x,j)=>x===record.fields[j]);
   let encoded,raw;
   if(hit)encoded=record.encoded;
   else{
     const prior=base?(base.raw??JSON.stringify(base.state)):'';
     raw=JSON.stringify(state);
     encoded=JSON.stringify([...fields,...delta(prior,raw)]);
     if(record&&prev!==undefined)Object.assign(record,{prev,fields,encoded});
   }
   streams.set(id,{state,token:record?.id,raw});
   return encoded;
 }
 function decode(value,streams){
   const parts=JSON.parse(value);
   check(Array.isArray(parts)&&parts.length===8);
   const [sheet,mode,at,label,op,i,j,mid]=parts;
   const id=key(sheet,mode),base=streams.get(id),prev=base?.raw||'';
   check(Number.isSafeInteger(i)&&i>=0&&Number.isSafeInteger(j)&&j>=0&&i+j<=prev.length&&typeof mid==='string');
   const raw=prev.slice(0,i)+mid+prev.slice(prev.length-j);
   const state=snapshot(JSON.parse(raw)),r=row(sheet,mode,at,label,op,state),memo=cache.get(state);
   check(canonical(r)&&memo);
   Object.assign(memo,{prev:base?.token||null,fields:parts.slice(0,5),encoded:value});
   streams.set(id,{token:memo.id,raw,state});
   return r;
 }
 // Only image fields are interned. Written text and comments cannot be
 // confused with asset references, even if they contain a data URL.
 function transform(d,meta,reading){
   const streams=new Map(),assets=meta.images,lookup=new Map();
   let references=0,steps=0;
   function image(obj,prop='src'){
     const v=obj?.[prop];
     if(reading&&Number.isInteger(v)){
       check(v>=0&&v<assets.length&&typeof assets[v]==='string'&&assets[v].startsWith('data:image/'));
       references++;return {...obj,[prop]:assets[v]};
     }
     if(reading||typeof v!=='string'||!v.startsWith('data:image/'))return obj;
     let i=lookup.get(v);
     if(i===undefined){i=assets.length;lookup.set(v,i);assets.push(v);}
     references++;return {...obj,[prop]:i};
   }
   function stroke(s){
     if(s?.media?.kind!=='image')return s;
     const m=image(s.media);return m===s.media?s:{...s,media:m};
   }
   const copy={...d};
   copy.strokes=d.strokes.map(s=>{
     if(reading&&typeof s==='string'){steps++;return decode(s,streams);}
     if(!reading&&s?.media?.kind==='pro10'){
       const result=encode(s,streams);if(typeof result==='string')steps++;
       return result;
     }
     return stroke(s);
   });
   if(d.audit)copy.audit=d.audit.map(a=>{
     const x=stroke(a.s);return x===a.s?a:{...a,s:x};
   });
   if(d.board)copy.board=d.board.map(e=>{
     if(!['image','studio'].includes(e.item?.kind))return e;
     const item=image(e.item);return item===e.item?e:{...e,item};
   });
   if(d.editions)copy.editions=d.editions.map(e=>({...e,slides:e.slides.map(s=>image(s,'png'))}));
   if(reading){
     check(references===meta.refs&&steps===meta.steps&&d.strokes.length===meta.count);
     delete copy._local11;return copy;
   }
   if(!steps&&references===assets.length)return d;
   copy._local11={...meta,refs:references,steps,count:d.strokes.length};
   return copy;
 }
 function pack(d){
   if(!Array.isArray(d?.strokes)||Object.hasOwn(d,'_local11'))return d;
   return transform(d,{format:tag,images:[]},false);
 }
 function unpack(d){
   if(!d?._local11)return d;
   const meta=d._local11;
   check(meta.format===tag&&Array.isArray(meta.images)&&Array.isArray(d.strokes));
   return transform(d,meta,true);
 }
 // Exact UTF-8 bytes of a standard uncompressed private JSON row; reuse
 // the edit-time serialization rather than walking every stroke twice.
 function size(r,json){
   if(!canonical(r)||typeof json!=='string')return bytes.encode(JSON.stringify(r)).length;
   const header=row(r.sheet,r.media.mode,r.at,r.media.label,r.media.op,null);
   return bytes.encode(JSON.stringify(header)).length+bytes.encode(json).length-4;
 }
 return {pack,unpack,snapshot,size};
})();
if(typeof module!=='undefined')module.exports=Compact11;
