'use strict';
// Zvuk uz bilješke (P-089): pohrana. Zvuk je u vlastitoj bazi, a ne u ductura.skice.v1, jer: baza radova ostaje verzija 3; pokretanje
// aplikacije čita cijelu bazu radova u memoriju, a predavanje od dva sata ima desetke MB; kontrolne kopije, šifrirana kopija, paket i
// prijenos nastaju iz zapisa rada, pa zvuk u njih ne može ući ni udvostručiti se. U zapis rada ne upisuje se ništa.
//   snimke   {id, note, name, at, state:'snima'|'gotova'|'prekinuta'}
//   dijelovi {rec, n, start, sure, end, bytes, count, mime}   neprekinut odsječak; start/sure/end su po satu uređaja (kao `at` poteza)
//   komadi   {rec, part, n, data}                             ArrayBuffer (Blob u IndexedDB-u ne radi u svakom Safariju)
// Svaki komad i stanje njegova dijela idu u istoj transakciji, čim komad stigne. Prekid zato gubi najviše zadnji komad.
const ZvukSpremnik=(()=>{
 const NAME='ductura.skice.v1.zvuk';
 let opening=null;
 function open(){
   opening??=new Promise((resolve,reject)=>{
     const r=indexedDB.open(NAME,1);
     r.onupgradeneeded=()=>{
       const d=r.result;
       d.createObjectStore('snimke',{keyPath:'id'}).createIndex('note','note');
       d.createObjectStore('dijelovi',{keyPath:['rec','n']});
       d.createObjectStore('komadi',{keyPath:['rec','part','n']});
     };
     r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
     r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();opening=null;};d.onclose=()=>{opening=null;};resolve(d);};
   }).catch(e=>{opening=null;throw e;});
   return opening;
 }
 // Rezultat je u bazi tek kad transakcija završi (oncomplete), pa se tek tada i javlja.
 async function run(stores,mode,fn){
   const d=await open();
   return new Promise((resolve,reject)=>{
     const tx=d.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
     let result;
     tx.oncomplete=()=>resolve(result?.result);
     tx.onabort=()=>reject(tx.error||Error('abort'));
     try{result=fn(...stores.map(s=>tx.objectStore(s)));}catch(e){try{tx.abort();}catch{}reject(e);}
   });
 }
 const partsOf=rec=>IDBKeyRange.bound([rec,0],[rec,Infinity]);
 const chunksOf=(rec,part)=>part===undefined?IDBKeyRange.bound([rec,0,0],[rec,Infinity,Infinity]):IDBKeyRange.bound([rec,part,0],[rec,part,Infinity]);

 const saveRec=r=>run(['snimke'],'readwrite',s=>{s.put(r);});
 // Druga kartica smije obrisati snimku koja još traje (i sve podatke). Zato se redak snimke provjerava u istoj transakciji: bez njega
 // komad ne bi pripadao nijednoj snimci, pa ga student ne bi ni vidio ni mogao obrisati.
 const onlyIf=async(id,stores,fn)=>{
   let there=false;
   await run(['snimke',...stores],'readwrite',(s,...rest)=>{s.getKey(id).onsuccess=e=>{there=e.target.result!==undefined;if(there)fn(s,...rest);};});
   if(!there)throw Object.assign(Error('gone'),{gone:true});
 };
 const addChunk=(part,n,data)=>onlyIf(part.rec,['dijelovi','komadi'],(s,p,c)=>{c.put({rec:part.rec,part:part.n,n,data});p.put(part);});
 // Promjena postojećeg retka; obrisanu snimku ne vraća.
 const updateRec=r=>onlyIf(r.id,[],s=>{s.put(r);});
 // Komadi i dijelovi bez retka snimke (ostali od brisanja u drugoj kartici u starijoj inačici).
 const sweep=()=>run(['snimke','dijelovi','komadi'],'readwrite',(s,p,c)=>{
   s.getAllKeys().onsuccess=e=>{
     const ids=new Set(e.target.result);
     for(const store of [p,c])store.getAllKeys().onsuccess=q=>{for(const key of q.target.result)if(!ids.has(key[0]))store.delete(key);};
   };
 });
 // Snimke s dijelovima, najnovija prva. Bez note: sve na uređaju.
 async function list(note){
   const rows=await run(['snimke'],'readonly',s=>note===undefined?s.getAll():s.index('note').getAll(note));
   const out=[];
   for(const r of rows){const parts=await run(['dijelovi'],'readonly',p=>p.getAll(partsOf(r.id)));out.push({...r,parts,bytes:parts.reduce((n,p)=>n+p.bytes,0)});}
   return out.sort((a,b)=>b.at-a.at);
 }
 // Bajtovi jednog dijela, komadi redom. Komad koji nedostaje prekida niz: iza njega bi vremena bila kriva.
 async function bytes(rec,part){
   const rows=await run(['komadi'],'readonly',c=>c.getAll(chunksOf(rec,part)));
   let good=0,size=0;while(good<rows.length&&rows[good].n===good)size+=rows[good++].data.byteLength;
   const out=new Uint8Array(size);let at=0;
   for(let i=0;i<good;i++){out.set(new Uint8Array(rows[i].data),at);at+=rows[i].data.byteLength;}
   return out;
 }
 const remove=id=>run(['snimke','dijelovi','komadi'],'readwrite',(s,p,c)=>{s.delete(id);p.delete(partsOf(id));c.delete(chunksOf(id));});
 async function removeNote(note){for(const r of await run(['snimke'],'readonly',s=>s.index('note').getAll(note)))await remove(r.id);}
 // Snimke koje je prekinuo pad, zatvorena kartica ili gašenje uređaja. Zvuk je već u bazi; mijenja se samo stanje.
 // Vraća spašene snimke; prazne (prekid prije prvog komada) briše.
 async function recover(){
   const saved=[];await sweep();
   for(const r of await list()){
     if(r.state!=='snima')continue;
     if(!r.bytes){await remove(r.id);continue;}
     await updateRec({id:r.id,note:r.note,name:r.name,at:r.at,state:'prekinuta'});saved.push({...r,state:'prekinuta'});
   }
   return saved;
 }
 const close=async()=>{if(opening){const d=await opening.catch(()=>null);d?.close();opening=null;}};
 return {NAME,saveRec,updateRec,addChunk,list,bytes,remove,removeNote,recover,close};
})();
if(typeof module!=='undefined')module.exports=ZvukSpremnik;
