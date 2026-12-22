'use strict';
// Controlled local snapshots. The catalog is deliberately separate from the
// bodies so the list never decodes every version. A deleted id carries no name
// or content; it prevents a delayed writer in another tab from recreating it.
const Recovery11=(()=>{
 // Jedinice su decimalne kao u cijelom Studiju: 1 MB = 1 000 000 B.
 let cap=128*1000*1000;const max=8,CAP=128*1000*1000;
 const blocked=new Set(),waiting=new Map();
 const dbName=()=>session+'.recovery.v11';
 let warned=false;
 function open(){
   return new Promise((resolve,reject)=>{
     const req=indexedDB.open(dbName(),1);
     let cancelled=false;
     req.onblocked=()=>{cancelled=true;reject(Error('blocked'));};
     req.onerror=()=>reject(req.error);
     req.onupgradeneeded=()=>{
       const db=req.result;
       db.createObjectStore('list',{keyPath:'key'}).createIndex('project','project');
       db.createObjectStore('data');
       db.createObjectStore('removed');
     };
     req.onsuccess=()=>{if(cancelled)req.result.close();else resolve(req.result);};
   });
 }
 // Iznimka u povratnom pozivu zahtjeva mora završiti obećanje: WebKit nakon nje ne javi uvijek ni abort ni complete, pa bi
 // "Spremam lokalnu kopiju" ostalo zauvijek. Omot vrijedi za sve zahtjeve spremišta i njegovih indeksa.
 function guarded(store,fail){
   return new Proxy(store,{get(target,key){
     const value=target[key];if(typeof value!=='function')return value;
     return (...args)=>{
       const out=value.apply(target,args);
       if(key==='index')return guarded(out,fail);
       if(out&&typeof out.addEventListener==='function')Object.defineProperty(out,'onsuccess',{configurable:true,
         set(fn){out.addEventListener('success',event=>{try{fn.call(out,event);}catch(e){fail(e);}});}});
       return out;
     };
   }});
 }
 async function transaction(write,run){
   const db=await open();
   try{
     return await new Promise((resolve,reject)=>{
       const tx=db.transaction(['list','data','removed'],write?'readwrite':'readonly');
       let answer;
       tx.oncomplete=()=>resolve(answer);tx.onabort=()=>reject(tx.error||Error('aborted'));
       const fail=e=>{reject(e);try{tx.abort();}catch{/* već završena */}};
       const [list,data,removed]=['list','data','removed'].map(n=>guarded(tx.objectStore(n),fail));
       try{run(list,data,removed,value=>{answer=value;});}catch(e){fail(e);}
     });
   }finally{db.close();}
 }
 const catalog=()=>transaction(false,(list,_,__,done)=>{
   const q=list.getAll();q.onsuccess=()=>done(q.result.sort((a,b)=>b.at-a.at));
 });
 // Retain the latest eight per project. Under global space pressure, remove
 // the oldest redundant versions before the last copy of any project.
 function eviction(all,row){
   if(row.size+(row.slikeSize||0)>cap)throw Error('limit');
   const old=all.slice().sort((a,b)=>b.at-a.at),tally=new Map([[row.project,1]]),remove=[],held=[];
   // Slike stranica PDF-a (P-081) dijele sve kopije istog rada, pa se broje jednom.
   const slike=new Map();
   const uzmi=a=>{const n=slike.get(a.slike)||0;slike.set(a.slike,n+1);return a.size+(a.slike&&!n?a.slikeSize:0);};
   const pusti=a=>{const n=slike.get(a.slike)-1;slike.set(a.slike,n);return a.size+(a.slike&&!n?a.slikeSize:0);};
   let bytes=uzmi(row);
   for(const a of old){
     const n=tally.get(a.project)||0;
     if(n>=max)remove.push(a.key);
     else{held.push(a);bytes+=uzmi(a);tally.set(a.project,n+1);}
   }
   held.reverse();
   for(const keep of [1,0])for(let i=0;i<held.length;i++){
     const a=held[i];
     if(bytes<=cap)return remove;
     if(!a||tally.get(a.project)<=keep)continue;
     remove.push(a.key);bytes-=pusti(a);tally.set(a.project,tally.get(a.project)-1);
     held[i]=null;
   }
   return remove;
 }
 // Slike stranica koje više nijedna kopija ne treba brišu se; `cuvaj` su slike kopije koja se upravo sprema.
 // Zahtjevi idu jedan za drugim, a upis (`dalje`) tek na kraju: WebKit ne jamči redoslijed zahtjeva nad različitim
 // spremištima, a kad odbije Blob dok drugi zahtjevi još čekaju, transakcija ne završi.
 function forget(list,data,keys,cuvaj,dalje){
   for(const key of keys){list.delete(key);data.delete(key);}
   const ostaju=list.getAll();
   ostaju.onsuccess=()=>{
     const treba=new Set(ostaju.result.map(r=>r.slike)).add(cuvaj),sve=data.getAllKeys();
     sve.onsuccess=()=>{
       for(const k of sve.result)if(typeof k==='string'&&k.includes(SLIKE)&&!treba.has(k))data.delete(k);
       dalje?.(sve.result);
     };
   };
 }
 function insert(row,body,slike){
   return transaction(true,(list,data,removed,done)=>{
     const gone=removed.get(row.project);
     gone.onsuccess=()=>{
       if(gone.result||blocked.has(row.project))return done(false);
       const q=list.getAll();q.onsuccess=()=>{
         if(blocked.has(row.project))return done(false);
         if(!row.manual&&row.hash&&q.result.filter(r=>r.project===row.project).sort((a,b)=>b.at-a.at)[0]?.hash===row.hash)return done(true);
         forget(list,data,eviction(q.result,row),row.slike,kljucevi=>{
           data.add(body,row.key);
           if(row.slike&&!kljucevi.includes(row.slike))data.add(slike,row.slike);
           list.add(row);done(true);
         });
       };
     };
   });
 }
 function eligible(d){
   return !!(d?.id&&d.demo11!==true&&!d.trashed&&!blocked.has(d.id)&&(typeof sample==='undefined'||d!==sample));
 }
 function cancel(id){
   clearTimeout(waiting.get(id)?.timer);waiting.delete(id);
 }
 async function purge(id){
   cancel(id);blocked.add(id);
   try{
     return await transaction(true,(list,data,removed,done)=>{
       removed.put(true,id);
       data.delete(IDBKeyRange.bound(id+'\u0000',id+'\u0001',false,true));
       const q=list.index('project').getAllKeys(id);
       q.onsuccess=()=>{forget(list,data,q.result);done(true);};
     });
   }catch{
     // If the browser can prove the DB never existed there is nothing to purge.
     // An inaccessible existing database, or an unknown state, must fail closed.
     try{return !(await indexedDB.databases()).some(x=>x.name===dbName());}catch{return false;}
   }
 }
 async function revive(id){
   try{await transaction(true,(_,__,removed)=>removed.delete(id));blocked.delete(id);return true;}
   catch{return false;}
 }
 // Slike stranica PDF-a spremaju se jednom po radu, a kopije u JSON-u imaju samo oznaku: inače bi svaka kopija
 // ponovila do 28 MB i istisnula kopije drugih radova.
 const SLIKE='\u0000stranice-',OZNAKA='stranica:';
 function odvoji(d){
   const slike=[];
   const strokes=d.strokes.map(s=>s.media?.page===undefined?s:{...s,media:{...s.media,src:OZNAKA+(slike.push(s.media.src)-1)}});
   return slike.length?[{...d,strokes},JSON.stringify(slike)]:[d,''];
 }
 function spoji(d,slike){
   for(const s of d.strokes)if(typeof s.media?.src==='string'&&s.media.src.startsWith(OZNAKA))s.media.src=slike[Number(s.media.src.slice(OZNAKA.length))];
   return d;
 }
 const discard=key=>transaction(true,(list,data)=>forget(list,data,[key]));
 function lookup(key,withBody){
   return transaction(false,(list,data,_,done)=>{
     const q=list.get(key);
     q.onsuccess=()=>{
       if(!q.result||blocked.has(q.result.project))return done(null);
       if(!withBody)return done(q.result);
       const b=data.get(key);b.onsuccess=()=>{
         if(!q.result.slike)return done({meta:q.result,body:b.result});
         const c=data.get(q.result.slike);c.onsuccess=()=>done({meta:q.result,body:b.result,slike:c.result});
       };
     };
   });
 }
 async function snapshot(d,manual=true){
   if(!eligible(d))return false;
   const project=d.id;
   const [bez,slikeJson]=odvoji(d);
   const json=JSON.stringify(Compact11.pack({...bez,revision8:undefined,last:undefined}));
   let body=new Blob([json]);
   if(body.size>cap)throw Error('limit');
   const row={key:project+'\u0000'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random()),project,manual,
     at:Date.now(),name:d.name,count:d.edits.length+d.strokes.length+(d.board?.length||0),gzip:false};
   row.hash=await digest(json);
   const slike=slikeJson?new Blob([slikeJson]):null;
   if(slike){row.slike=project+SLIKE+(await digest(slikeJson)||'0');row.slikeSize=slike.size;}
   if(body.size>65536&&typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined'){
     try{
       const packed=await new Response(body.stream().pipeThrough(new CompressionStream('gzip'))).blob();
       if(packed.size<body.size){body=packed;row.gzip=true;}
     }catch{/* The compact JSON remains a valid fallback. */}
   }
   if(d.id!==project||!eligible(d))return false;
   row.size=body.size;
   return insert(row,body,slike);
 }
 async function read(key){
   const record=await lookup(key,true);
   if(!record?.body)throw Error('gone');
   const {meta,body,slike}=record;
   const json=meta.gzip?await new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))).text():await body.text();
   if(meta.hash&&await digest(json)!==meta.hash)throw Error('digest');
   let d=Compact11.unpack(JSON.parse(json));
   if(meta.slike){
     const tekst=slike?await slike.text():'';
     if(!tekst||!meta.slike.endsWith(SLIKE+(await digest(tekst)||'0')))throw Error('digest');
     d=spoji(d,JSON.parse(tekst));
   }
   if(!eligible(d)||d.id!==meta.project)throw Error('wrong');
   await Ucitavanje.zaDokument(d);
   Ink.validate(d);Papers.validate(d);Draft.validate(d.body,d.edits);
   return {d,meta};
 }
 function delay(first,last,count,now){
   // Capture the first version promptly, then coalesce bursts of changes.
   if(!last)return Math.max(0,first+1100-now);
   return Math.max(0,Math.min(first+90000,count>=40?last+15000:first+90000)-now);
 }
 function failure(){
   if(warned)return;warned=true;
   try{toast('Nema nove kontrolne kopije. Izvezi rad na svoj uređaj.');}catch{}
 }
 function saved(d){
   try{
     if(!eligible(d))return;
     const id=d.id,now=Date.now();
     const entry=waiting.get(id)||{count:0,last:0};
     if(!entry.count)entry.first=now;
     entry.count++;waiting.set(id,entry);clearTimeout(entry.timer);
     const save=()=>{
       if(waiting.get(id)!==entry)return;
       if(id!==d.id||!eligible(d))return cancel(id);
       if(entry.busy||(typeof pending!=='undefined'&&pending.has(id))){entry.timer=setTimeout(save,1250);return;}
       entry.count=0;entry.last=Date.now();entry.busy=true;entry.timer=null;
       snapshot(d,false).catch(failure).finally(()=>{entry.busy=false;});
     };
     entry.flush=save;
     entry.timer=setTimeout(save,delay(entry.first,entry.last,entry.count,now));
   }catch{failure();}
 }
 // Granica kopija vezana uz stvarnu kvotu preglednika: najviše petina kvote, između 16 i 128 MB.
 function limit(quota){if(Number.isFinite(quota)&&quota>0)cap=Math.max(16e6,Math.min(CAP,Math.floor(quota*.2)));return cap;}
 // Za oslobađanje prostora: ostaje samo najnovija kopija svakog rada.
 async function trim(){
   const rows=await catalog(),seen=new Set();let freed=0;
   for(const r of rows){if(!seen.has(r.project)){seen.add(r.project);continue;}await discard(r.key);freed+=r.size;}
   return freed;
 }
 // Brisanje rada u dva koraka (P-015): prvo oznaka u Oporavku, zatim rad, zatim kopije.
 function mark(id){cancel(id);blocked.add(id);return transaction(true,(l,d,removed,done)=>{removed.put(true,id);done(true);});}
 async function sweep(exists){
   const gone=await transaction(false,(l,d,removed,done)=>{const q=removed.getAllKeys();q.onsuccess=()=>done(q.result);}).catch(()=>[]);
   for(const id of gone){if(exists(id))await revive(id);else await purge(id);}
   return gone.length;
 }
 function flush(){
   for(const e of waiting.values())if(e.count&&!e.busy){clearTimeout(e.timer);e.flush();}
 }
 return {limit,trim,mark,sweep,saved,purge,revive,snapshot,catalog,read,eviction,eligible,discard,delay,flush,stillHere:key=>lookup(key,false)};
})();
if(typeof module!=='undefined')module.exports=Recovery11;
if(typeof window!=='undefined'){
 window.addEventListener('pagehide',Recovery11.flush);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)Recovery11.flush();});
}

function recovery11(d=doc,all=false,feedback=''){
 const api=Recovery11,area=modal('Oporavak rada','recovery11');
 const box=el('div','',area,'rcBox11');
 const active=()=>dialog.open&&box.isConnected;
 const demo=d&&d.demo11===true;
 const current=api.eligible(d)||demo;
 all=all||!current;
 const title=el('div','',box,'rcHead11');
 const heading=el('div','',title);
 el('strong',current?d.name:'Svi radovi',heading);
 el('small',demo?'Ogledni rad · spremi ga za oporavak':'Lokalne kontrolne kopije',heading);
 const help='Provjeri ima li prostora i dopušta li preglednik lokalnu pohranu. Izvezi svoj rad prije zatvaranja.';
 const status=el('small',feedback||'Čitam popis kopija…',box,'rcStatus11');
 status.setAttribute('role','status');
 if(current){
   const save=btn(demo?'Spremi primjer i kopiju':'Napravi kopiju',async()=>{
     save.disabled=true;
     status.textContent='Spremam lokalnu kopiju…';
     try{
       if(demo)d=materialize11(d);
       if(!await api.snapshot(d))throw Error('gone');
       if(active())recovery11(d,false,'Kontrolna kopija je spremljena.');
     }catch(e){
       if(!active())return;
       if(demo&&!d?.demo11)return recovery11(d,false,'Nema kontrolne kopije. '+help);
       save.disabled=false;
       status.textContent=e.message==='limit'?'Rad je prevelik za kontrolnu kopiju. Izvezi ga na uređaj.':'Spremanje nije uspjelo. '+help;
     }
   },'primary',title);
 }
 const top=el('div','',box,'rcActions11');
 if(current){
   btn(all?'Samo ovaj rad':'Svi radovi',()=>recovery11(d,!all),'minor',top);
   if(!demo)btn('Šifrirani izvoz',()=>lockedCopy8(d),'minor',top);
 }
 btn('Otvori prijenos',receive7,'minor',top);
 btn('Kopija bilježnice',()=>Bilj13.menu(),'minor',top);
 if(storage11.failed)btn('Nečitljivi zapisi ('+storage11.failed+')',()=>Bilj13.quarantine(),'minor',top);
 const list=el('div','',box,'rcList11');
 const foot=el('details','',box,'rcFoot11');el('summary','Gdje su kopije i koliko se čuvaju?',foot);
 el('p','U istom profilu preglednika, u zasebnoj lokalnoj bazi. Svatko s pristupom tom profilu može ih otvoriti. Uključuju i ranije obrisan sadržaj, komentare i povijest. Brisanje podataka preglednika uklanja i kopije. Za čuvanje izvan uređaja napravi šifrirani izvoz.',foot);
 el('p','Nakon prvog spremanja radimo kopiju, zatim nakon 40 spremanja ili 90 sekundi od izmjene, uz najmanje 15 sekundi razmaka. Čuvamo do 8 kopija po radu unutar ukupno do 128 MB (manje ako preglednik dopušta manje prostora). Kad ponestane prostora, starije kopije, uključujući ručne, mogu se ukloniti. Trajnim brisanjem rada brišu se i njegove kontrolne kopije.',foot);
 btn('Početna',()=>home11(),'minor',box);
 const when=ms=>new Date(ms).toLocaleString('hr-HR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const size=n=>n<1e6?Math.ceil(n/1000)+' kB':(n/1e6).toFixed(1).replace('.',',')+' MB';
 const back=msg=>{if(active())recovery11(d,all,msg);};
 async function show(row){
   list.replaceChildren();status.textContent='Provjeravam kontrolnu kopiju…';top.hidden=true;
   const preview=el('div','',list,'rcPreview11');
   const actions=el('div','',list,'rcActions11');
   btn('Popis kopija',()=>back(''),'minor',actions);
   btn('Ukloni kopiju',()=>{
     const prompt=el('div','',list,'rcActions11');
     actions.hidden=true;el('p','Trajno ukloniti samo ovu kopiju? Ostale kopije i izvorni rad ostaju sačuvani.',prompt);
     const yes=btn('Trajno ukloni kopiju',async()=>{
       yes.disabled=true;
       try{await api.discard(row.key);back('Kopija je uklonjena.');}catch{back('Uklanjanje nije uspjelo.');}
     },'warn primary',prompt);
     btn('Odustani',()=>back(''),'minor',prompt);
   },'minor',actions);
   try{
     const {d:source,meta}=await api.read(row.key);
     if(!active())return;
     status.textContent=meta.hash?'Lokalni otisak kopije se podudara.':'Kopija nema otisak za provjeru.';
     el('strong',source.name,preview);el('small',when(meta.at)+' · '+noteSummary(source),preview);
     if(source.body)el('p',plain7(source).slice(0,600),preview);
     if(source.board?.length||source.strokes.length){
       const holder=el('div','',preview,'rcPic11');
       if(source.board?.length){await warmBoard(source.board,true);if(active())holder.append(boardShot(source.board,840));}
       else{
         const strokes=Papers.strokes(source,Papers.firstWithInk(source));
         await Media.load({strokes});if(active())holder.append(sketchCanvas(strokes,0,840));
       }
     }
     if(!active())return;
     el('p','Vraćanje stvara novu varijantu rada. Izvornik i kontrolna kopija ostaju sačuvani.',preview);
     const restore=btn('Vrati kao novi rad',async()=>{
       restore.disabled=true;actions.hidden=true;
       status.textContent='Pripremam zasebnu varijantu…';
       try{
         const copy=Object.assign(newDoc(false),payload(source),{name:uniqueTitle(source.name.slice(0,47)+' · oporavak')});
         setParent11(copy,source,meta.at,'Oporavak');
         await Media.load(copy);
         if(!active())return;
         if(!await api.stillHere(meta.key))throw Error('gone');
         if(!active())return;
         close();useDoc(copy);storeDoc(copy);tree11(copy);
       }catch(e){
         if(!active())return;
         status.textContent=e.message==='gone'?'Kopija više nije dostupna.':'Oporavak nije uspio. '+help;
         actions.hidden=false;restore.disabled=false;
       }
     },'primary',actions);
     actions.prepend(restore);
   }catch(e){
     if(active())status.textContent=e.message==='gone'?'Kopija više nije dostupna.':'Provjera nije uspjela. Odaberi drugu kopiju ili otvori šifrirani izvoz.';
   }
 }
 api.catalog().then(rows=>{
   if(!active())return;
   const shown=all?rows:rows.filter(r=>r.project===d.id);
   if(!feedback)status.textContent=shown.length?'Kopije · '+shown.length+'   /   Ukupno na uređaju · '+size(rows.reduce((n,r)=>n+r.size,0)+[...new Map(rows.map(r=>[r.slike,r.slikeSize||0])).values()].reduce((n,x)=>n+x,0)):'Još nema kontrolnih kopija.';
   if(!shown.length)el('p',current?'Napravi prvu kopiju ovog rada ili pogledaj sve radove.':'Ako ti nedostaje rad, ovdje možeš otvoriti šifrirani prijenos s drugog uređaja.',list);
   for(const row of shown){
     const n=btn('',()=>show(row),'rcRow11',list);
     n.append(iconEl('restore'));
     const label=el('span','',n);el('strong',row.name,label);
     el('small',when(row.at)+' · '+(row.manual?'Ručna':'Automatska')+' · '+size(row.size),label);
     if(!docs.has(row.project))el('small','Izvornik nije u otvorenoj biblioteci',label);
     el('span','Pregled',n);
   }
 }).catch(()=>{
   if(!active())return;
   status.textContent='Popis nije dostupan. '+help;
   btn('Pokušaj ponovno',()=>back(''),'minor',list);
 });
}
