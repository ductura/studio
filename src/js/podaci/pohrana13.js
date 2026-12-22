// Pohrana radova u IndexedDB-u (Studio 13): dnevnik poteza umjesto zapisa cijelog rada.
//
// Rad bez medija zapisuje se kao "glava" (rad bez poteza, store pages, polje _log13)
// i segmenti poteza (store strokes13, ključ [id, početni redni broj]). Novi potez
// dodaje samo jedan malen segment, uz glavu. Točke poteza zapisuju se bez gubitka
// kao Uint8Array: x, y i širina u stotinkama, vrijeme u ms, sve kao razlike (zigzag
// varint). U memoriji, u izvozu i u otiscima rad je nepromijenjen: učitavanje daje
// iste poteze, istim redom ključeva, pa JSON.stringify daje iste bajtove i isti otisak.
// Zapisi starog oblika (potezi unutar zapisa) i dalje se čitaju; radovi s medijima
// i dalje se spremaju kao cijeli zapis.
import { Draft } from './draft.js';
export const Pohrana13=(()=>{
 const VERSION=1,SEAL=256,MERGE=32,SMALL=16;
 const fail=()=>{throw Error('Oštećen lokalni zapis Studija.');};

 // ----- točke -----
 const MAX=2**40;
 function hundredth(v){
   if(typeof v!=='number'||!Number.isFinite(v)||Object.is(v,-0))return null;
   const k=Math.round(v*100);
   return Math.abs(k)<MAX&&k/100===v?k:null;
 }
 function put(out,n){
   let z=n>=0?n*2:-n*2-1;
   while(z>=128){out.push(z%128+128);z=Math.floor(z/128);}
   out.push(z);
 }
 // Vraća Uint8Array ili null ako se točke ne mogu zapisati bez gubitka. Glatki rukopis bolje se
 // sažima razlikama drugog reda za x i y (oblik 2), pa se bira kraći od dva oblika.
 function encodePoints(p){
   if(!Array.isArray(p))return null;
   const rows=[];
   for(const q of p){
     if(!Array.isArray(q)||q.length!==4)return null;
     const x=hundredth(q[0]),y=hundredth(q[1]),w=hundredth(q[3]),t=q[2];
     if(x===null||y===null||w===null||!Number.isSafeInteger(t)||Object.is(t,-0)||Math.abs(t)>=MAX)return null;
     rows.push([x,y,t,w]);
   }
   let best=null;
   for(const order of [1,2]){
     const out=[],head=[];put(head,rows.length);
     let ax=0,ay=0,at=0,aw=0,dx=0,dy=0;
     for(const [x,y,t,w] of rows){
       const ex=x-ax,ey=y-ay;
       put(out,order===2?ex-dx:ex);put(out,order===2?ey-dy:ey);put(out,t-at);put(out,w-aw);
       ax=x;ay=y;at=t;aw=w;dx=ex;dy=ey;
     }
     const bytes=new Uint8Array(1+head.length+out.length);
     bytes[0]=order;bytes.set(head,1);bytes.set(out,1+head.length);
     if(!best||bytes.length<best.length)best=bytes;
     if(rows.length<3)break;
   }
   return best;
 }
 function decodePoints(bytes){
   if(!(bytes instanceof Uint8Array)||(bytes[0]!==1&&bytes[0]!==2))fail();
   const order=bytes[0];
   let i=1;
   const next=()=>{
     let z=0,m=1;
     for(;;){
       if(i>=bytes.length||m>2**42)fail();
       const b=bytes[i++];
       if(m>1&&b===0)fail();
       z+=(b&127)*m;
       if(b<128)break;
       m*=128;
     }
     return z%2?-(z+1)/2:z/2;
   };
   const n=next();
   // Svaka točka traži najmanje četiri bajta. Provjera prethodi alokaciji.
   if(n<0||n>(bytes.length-i)/4)fail();
   const out=new Array(n);
   let x=0,y=0,t=0,w=0,dx=0,dy=0;
   for(let k=0;k<n;k++){
     dx=order===2?dx+next():next();dy=order===2?dy+next():next();
     x+=dx;y+=dy;t+=next();w+=next();
     if(Math.max(Math.abs(x),Math.abs(y),Math.abs(t),Math.abs(w))>=MAX)fail();
     out[k]=[x/100,y/100,t,w/100];
   }
   if(i!==bytes.length)fail();
   return out;
 }
 // Ključ p zamjenjuje se ključem pz na istom mjestu, da redoslijed ključeva (a time i otisak) ostane.
 function encodeStroke(s){
   if(!s||typeof s!=='object'||Array.isArray(s)||!Object.hasOwn(s,'p'))return s;
   const bytes=encodePoints(s.p);
   if(!bytes)return s;
   const out={};
   for(const k of Object.keys(s))out[k==='p'?'pz':k]=k==='p'?bytes:s[k];
   return out;
 }
 function decodeStroke(e){
   if(!e||typeof e!=='object'||!Object.hasOwn(e,'pz'))return e;
   const out={};
   for(const k of Object.keys(e))out[k==='pz'?'p':k]=k==='pz'?decodePoints(e.pz):e[k];
   return out;
 }

 // ----- stanje po radu -----
 // refs: potezi koji su u pohrani (usporedba po identitetu), starts: početci segmenata,
 // small: početci malih segmenata na repu koji se povremeno sažimaju.
 const state=new WeakMap();
 // Stranica PDF-a (P-081) se nakon uvoza ne mijenja: svaka je zaseban segment, pa novi potez i poništavanje ne prepisuju slike.
 const page=s=>s?.media?.kind==='image'&&s.media.page!==undefined;
 function eligible(d){
   if(!d||!Array.isArray(d.strokes)||d.studio==='art')return false;
   for(const s of d.strokes)if((s?.media&&!page(s))||s?.layer!==undefined)return false;
   return true;
 }
 const sig=s=>s&&Array.isArray(s.p)?s.sheet+'|'+s.tool+'|'+s.c+'|'+s.w+'|'+s.at+'|'+s.p.length+'|'+(s.p.length?s.p[0][0]+','+s.p.at(-1)[1]+','+s.p.at(-1)[2]:''):'';
 function canAppend(d,st){
   if(!st||st.id!==d.id)return false;
   const a=d.strokes;
   if(a.length<st.n)return false;
   for(let i=0;i<st.n;i++)if(a[i]!==st.refs[i])return false;
   for(let i=Math.max(0,st.n-3);i<st.n;i++)if(sig(a[i])!==st.sigs[i-Math.max(0,st.n-3)])return false;
   return true;
 }
 function snapshotState(d,starts,small){
   const n=d.strokes.length,from=Math.max(0,n-3);
   return {id:d.id,n,refs:d.strokes.slice(),sigs:d.strokes.slice(from).map(sig),starts,small};
 }
 const range=id=>IDBKeyRange.bound([id,0],[id,Infinity]);
 // FNV-1a otkriva slučajna oštećenja segmenta. Ne služi kao dokaz autorstva.
 // Bajtove čitamo izravno da ih JSON ne proširi u objekt za svaku točku.
 function checksum(k,rows){
   let h=0x811c9dc5;
   const meta=JSON.stringify([k,rows],(_,v)=>{
     if(!(v instanceof Uint8Array))return v;
     for(let i=0;i<v.length;i++)h=Math.imul(h^v[i],16777619);
     return v.length;
   });
   for(let i=0;i<meta.length;i++)h=Math.imul(h^meta.charCodeAt(i),16777619);
   return h>>>0;
 }
 // Segment: tablica nizova ključeva (k) i redovi [indeks ključeva, vrijednosti...]. Imena ključeva ne
 // ponavljaju se uz svaki potez; poredak ključeva, a time i otisak, ostaje isti.
 function encodeRange(strokes,from,to){
   const k=[],index=new Map(),rows=[];
   for(let i=from;i<to;i++){
     const e=encodeStroke(strokes[i]);
     if(!e||typeof e!=='object'||Array.isArray(e)){rows.push([-1,e]);continue;}
     const names=Object.keys(e),joined=names.join('\u0001');
     let at=index.get(joined);
     if(at===undefined){at=k.length;index.set(joined,at);k.push(names);}
     rows.push([at,...names.map(n=>e[n])]);
   }
   return {k,rows,checksum:checksum(k,rows)};
 }
 function decodeRows(seg){
   const out=[];
   for(const row of seg.rows){
     if(row[0]===-1){out.push(decodeStroke(row[1]));continue;}
     const names=seg.k[row[0]];if(!names)fail();
     const e={};
     for(let j=0;j<names.length;j++)e[names[j]]=row[j+1];
     out.push(decodeStroke(e));
   }
   return out;
 }

 // Zapis u transakciji tx (stores pages i strokes13). record je cijeli rad s oznakom izmjene.
 // Vraća {mode, commit()}; commit() se zove tek kad transakcija uspije.
 function write(tx,d,record,pack,opts={}){
   const pages=tx.objectStore('pages'),segs=tx.objectStore('strokes13');
   const id=record.id,st=opts.fresh?null:state.get(d);
   // A note that needs a newer text vocabulary carries that version in _log13. An older app then fails in assemble and sets the
   // record aside unread, instead of opening it over the text that is on screen.
   const mark=record.schemaVersion>12?record.schemaVersion:VERSION;
   if(!eligible(record)){
     pages.put(pack(mark===VERSION?record:{...record,_log13:{v:mark,whole:true}}));
     if(opts.hadLog||st)segs.delete(range(id));
     return {mode:'legacy',commit(){state.delete(d);}};
   }
   // record.strokes je živi popis rada: dok se transakcija upisuje, korisnik može dodati, poništiti ili ponoviti potez.
   // Zato se ono što je upisano pamti sada, a ne u commit(). Inače bi potez vrijedio kao spremljen, a ne bi bio u bazi.
   const n=record.strokes.length,head={...record,strokes:[],_log13:{v:mark,n}};
   if(canAppend({id,strokes:record.strokes},st)&&st.n<=n){
     let starts=st.starts.slice(),small=st.small.slice();
     if(n>st.n){
       segs.put({id,start:st.n,v:2,...encodeRange(record.strokes,st.n,n),count:n-st.n});
       starts.push(st.n);small.push(st.n);
       if(small.length>=MERGE){
         const first=small[0];
         // Briše se sve od first, ne samo mali segmenti: segment koji ostane unutar sažetog preklapa ga i rad se više ne otvara.
         segs.delete(IDBKeyRange.bound([id,first],[id,Infinity]));
         segs.put({id,start:first,v:2,...encodeRange(record.strokes,first,n),count:n-first});
         starts=starts.filter(x=>x<=first);small=[];
       }
     }
     pages.put(pack(head));
     const added=record.strokes.slice(st.n,n),sigs=record.strokes.slice(Math.max(0,n-3)).map(sig);
     return {mode:'append',commit(){
       // Stanje se dopunjuje, ne gradi iznova: kopiranje cijelog popisa poteza bio bi mjerljiv trošak.
       for(const s of added)st.refs.push(s);
       st.n=n;st.starts=starts;st.small=small;
       st.sigs=sigs;
       state.set(d,st);
     }};
   }
   // Cijeli zapis: stari segmenti se brišu, novi se pišu u blokovima.
   const starts=[];
   if(st?.id===id)while(starts.length<n&&st.starts[starts.length]===starts.length&&page(record.strokes[starts.length])&&st.refs[starts.length]===record.strokes[starts.length]&&(st.starts[starts.length+1]??st.n)===starts.length+1)starts.push(starts.length);
   segs.delete(IDBKeyRange.bound([id,starts.length],[id,Infinity]));
   for(let a=starts.length,b;a<n;a=b){b=a+1;if(!page(record.strokes[a]))while(b<n&&b<a+SEAL&&!page(record.strokes[b]))b++;segs.put({id,start:a,v:2,...encodeRange(record.strokes,a,b),count:b-a});starts.push(a);}
   pages.put(pack(head));
   const stored=snapshotState({id,strokes:record.strokes},starts,[]);
   return {mode:'full',commit(){state.set(d,stored);}};
 }
 // Sastavlja rad iz glave i segmenata. unpack je Compact11.unpack.
 function assemble(head,segments,unpack,known=Draft.VERSION){
   const log=head?._log13;
   if(!log){return unpack(head);}
   if(log.v>known)throw Error('novije');
   if(log.whole===true&&log.v>VERSION){const all={...head};delete all._log13;return unpack(all);}
   if(log.v!==VERSION&&!(log.v>12)||!Number.isSafeInteger(log.n)||log.n<0)fail();
   const list=[...segments].sort((a,b)=>a.start-b.start),strokes=[],starts=[];
   let leftover=false;
   for(const seg of list){
     if(seg.id!==head.id||!Number.isSafeInteger(seg.start)||seg.start>strokes.length||seg.v!==2||!Array.isArray(seg.rows)||!Array.isArray(seg.k))fail();
     if(seg.count!==seg.rows.length||!seg.count||seg.count>log.n-seg.start)fail();
     // Stari segmenti nemaju kontrolni zbroj i smiju ostati uz nove.
     if(Object.hasOwn(seg,'checksum')&&seg.checksum!==checksum(seg.k,seg.rows))fail();
     const rows=decodeRows(seg);
     // Ranija inačica je pri sažimanju znala ostaviti stari segment unutar sažetoga. Preskače se samo ako su
     // svi njegovi potezi već pročitani i jednaki; svako drugo preklapanje i dalje je oštećenje.
     if(seg.start<strokes.length){
       if(JSON.stringify(strokes.slice(seg.start,seg.start+seg.count))!==JSON.stringify(rows))fail();
       leftover=true;continue;
     }
     starts.push(seg.start);
     for(const e of rows)strokes.push(e);
   }
   if(strokes.length!==log.n)fail();
   const base={...head};delete base._log13;
   const out=unpack(base);
   out.strokes=strokes;
   // Bez stanja je sljedeće spremanje cijeli zapis, a on briše ostatke. Do tada se rad pri svakom otvaranju čita kao gore.
   if(leftover)return out;
   // Sažima se samo neprekinut niz malih segmenata na kraju, da se veliki ne prepisuju.
   const small=[];
   for(let i=list.length;i--&&list[i].count<SMALL&&!page(strokes[list[i].start]);)small.unshift(list[i].start);
   state.set(out,{id:out.id,n:strokes.length,refs:strokes.slice(),sigs:strokes.slice(Math.max(0,strokes.length-3)).map(sig),starts,small});
   return out;
 }
 function remove(tx,id){
   tx.objectStore('pages').delete(id);
   tx.objectStore('strokes13').delete(range(id));
 }
 function upgrade(db){
   if(!db.objectStoreNames.contains('pages'))db.createObjectStore('pages',{keyPath:'id'});
   if(!db.objectStoreNames.contains('strokes13'))db.createObjectStore('strokes13',{keyPath:['id','start']});
   if(!db.objectStoreNames.contains('quarantine13'))db.createObjectStore('quarantine13',{keyPath:'id'});
   if(!db.objectStoreNames.contains('backup13'))db.createObjectStore('backup13',{keyPath:'id'});
 }
 // Promet između pohrane i kartice: koji je razlog neuspjelog zapisa.
 function quota(e){
   const name=e?.name||e?.error?.name;
   return name==='QuotaExceededError'||e?.code===22;
 }
// Nečitljivi zapisi idu u zasebni store s razlogom. Izvor u pages ostaje dok ga korisnik sam ne ukloni.
 // Zapisi koji su u međuvremenu postali čitljivi (ready) brišu se iz karantene.
 function quarantine(db,bad,segsOf,known,ready=[]){
   return new Promise((resolve,reject)=>{
     const tx=db.transaction('quarantine13','readwrite'),store=tx.objectStore('quarantine13');
     for(const b of bad){
       const old=known.get(b.raw?.id);
       store.put({id:b.raw?.id??('bez-oznake-'+Math.random().toString(36).slice(2)),at:old?.at||Date.now(),reason:b.reason,
         name:typeof b.raw?.name==='string'?b.raw.name:'',raw:b.raw,segs:segsOf.get(b.raw?.id)||[]});
     }
     for(const d of ready)if(known.has(d.id))store.delete(d.id);
     tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
   });
 }
 // Podsjetnik na kopiju izvan uređaja (P-016): nakon 7 dana bez kopije, najviše jednom tjedno.
 const DAY=864e5;
 function reminderDue(now,{last=0,start=0,shown=0,notes=0}){
   if(!notes)return false;
   const base=last||start;
   if(!base||now-base<7*DAY)return false;
   return !shown||now-shown>=7*DAY||shown<base;
 }
 return {reminderDue,quarantine,encodePoints,decodePoints,encodeStroke,decodeStroke,eligible,canAppend,write,assemble,remove,upgrade,range,quota,
   state,VERSION,SEAL,MERGE};
})();
