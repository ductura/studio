'use strict';
// Same container as the desktop helper. The code remains separate from the file.
const Devices8=(()=>{
 // Kod šifrirane kopije: 20 znakova iz abecede bez sličnih znakova (32 znaka, 5 bita po znaku, 100 bita).
 const ALPHA='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
 const MAGIC7='DUCTURA7',MAGIC8='DUCTURA8',ITER7=310000,ITER8=600000,HEAD8=42;
 function passcode(){
   const bytes=new Uint8Array(20);crypto.getRandomValues(bytes);
   let pass='';for(const n of bytes)pass+=ALPHA[n&31];
   return pass;
 }
 // Prikaz koda u četiri grupe po pet znakova.
 const group=code=>code.match(/.{1,5}/g).join('-');
 // Prihvaća kod s razmacima, crticama i malim slovima; stari kod ima 12 znamenki.
 function normalize(input){return String(input||'').replace(/[\s-]/g,'').toUpperCase();}
 const validCode=c=>/^[2-9A-HJKLMNP-Z]{20}$/.test(c)||/^\d{12}$/.test(c);
 const text=bytes=>new TextDecoder().decode(bytes);
 async function derive(code,salt,iterations,usage){
   const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,[usage]);
 }
 // Vrsta datoteke po prvim bajtovima, ne po ekstenziji.
 function kind(bytes){
   const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
   if(b.length>=8){const m=text(b.subarray(0,8));if(m===MAGIC8||m===MAGIC7)return 'kopija';}
   if(b.length>=4&&b[0]===0x50&&b[1]===0x4b&&(b[2]===3||b[2]===5)&&(b[3]===4||b[3]===6))return 'paket';
   return 'drugo';
 }
 // Novi oblik (DUCTURA8): magija(8) verzija(1) KDF(1) iteracije(4, BE) sol(16) IV(12);
 // cijelo zaglavlje je additionalData u AES-GCM, pa svaka izmjena zaglavlja ruši otključavanje.
 // opts.legacy daje stari oblik DUCTURA7 (samo za testove i kompatibilnost).
 async function wrap(bytes,pin,opts={}){
   if(!bytes.byteLength||bytes.byteLength>48000000)throw Error('limit');
   if(opts.legacy){
     if(!/^\d{12}$/.test(pin))throw Error('limit');
     const head=new Uint8Array(36);head.set(new TextEncoder().encode(MAGIC7));
     crypto.getRandomValues(head.subarray(8));
     const key=await derive(pin,head.slice(8,24),ITER7,'encrypt');
     const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:head.slice(24)},key,bytes);
     return new Blob([head,data],{type:'application/octet-stream'});
   }
   if(!validCode(pin)||/^\d{12}$/.test(pin))throw Error('limit');
   const head=new Uint8Array(HEAD8);head.set(new TextEncoder().encode(MAGIC8));
   head[8]=1;head[9]=1;new DataView(head.buffer).setUint32(10,opts.iterations||ITER8);
   crypto.getRandomValues(head.subarray(14));
   const key=await derive(pin,head.slice(14,30),opts.iterations||ITER8,'encrypt');
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:head.slice(30),additionalData:head},key,bytes);
   return new Blob([head,data],{type:'application/octet-stream'});
 }
 // Otvara obje vrste: DUCTURA8 (novi) i DUCTURA7 (stari, 12 znamenki).
 async function unwrap(bytes,code){
   const data=new Uint8Array(bytes);
   if(data.length<52||data.length>48000060)throw Error('format');
   const magic=text(data.subarray(0,8));
   if(magic===MAGIC7){
     return crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(24,36)},await derive(code,data.slice(8,24),ITER7,'decrypt'),data.slice(36));
   }
   if(magic!==MAGIC8||data.length<HEAD8+16||data[8]!==1||data[9]!==1)throw Error('format');
   const iterations=new DataView(data.buffer,data.byteOffset).getUint32(10);
   if(iterations<100000||iterations>2000000)throw Error('format');
   const head=data.slice(0,HEAD8);
   return crypto.subtle.decrypt({name:'AES-GCM',iv:head.slice(30),additionalData:head},await derive(code,head.slice(14,30),iterations,'decrypt'),data.slice(HEAD8));
 }
 const stamp=d=>d?.revision8||'original';
 function conflict(exists,previous,current){return exists?(!current||stamp(current)!==previous):!!current;}
 function match(p,q){
   if(p.trashed||q.trashed)return 'different';
   const sameTitle=p.name===q.name;
   if(p.strokes.length===q.strokes.length&&(p.edits?.length||0)===(q.edits?.length||0)&&(p.board?.length||0)===(q.board?.length||0)&&p.body===q.body){
     const key=d=>JSON.stringify({...Papers.pack(d),name:'',family:''});
     if(key(p)===key(q))return 'same';
   }
   return sameTitle||p.family&&p.family===(q.family||q.id)?'related':'different';
 }
 return {wrap,unwrap,kind,passcode,group,normalize,validCode,stamp,conflict,match,EXT:'.dkopija'};
})();
if(typeof module!=='undefined')module.exports=Devices8;
const saved8=new WeakMap(),saving8=new WeakSet();
function rememberRevision8(d){saved8.set(d,Devices8.stamp(d));}
// Resolve concurrent edits in one IndexedDB read/write transaction. A second
// tab receives its own version rather than replacing the first tab's record.
function commit8(d){
 if(saving8.has(d))return;
 if(typeof Kartice13!=='undefined'&&Kartice13.readOnly(d)){pending.delete(d.id);updateInfo();return;}
 const mark=pending.get(d.id);if(!mark)return;
 const key=d.id;let target=key,previous=null,previousSegs=[],rev,record,plan,failure=null;
 const done=ok=>{
   saving8.delete(d);
   if(ok){
     d.revision8=rev;rememberRevision8(d);plan?.commit();
     if(target!==key){
       const event=pending.get(key);pending.delete(key);memory.delete(key);docs.delete(key);
       if(previous)try{previous=Pohrana13.assemble(previous,previousSegs,Compact11.unpack);docs.set(key,previous);rememberRevision8(previous);Media.load(previous).catch(()=>{});}catch{storage11.failed++;}
       d.id=target;d.name=record.name;d.family=record.family;docs.set(target,d);pending.set(target,event);
       if(doc===d){stopConnect();remember();}
       toast('Druga je kartica promijenila rad. Tvoje su izmjene u zasebnoj varijanti.');
     }
     if(typeof Kartice13!=='undefined')Kartice13.saved(d);
   }
   if(pending.get(d.id)!==mark){if(pending.has(d.id))commit8(d);return;}
   pending.delete(d.id);
   if(ok){
     memory.delete(d.id);
     if(!d.trashed&&typeof Recovery11!=='undefined')Recovery11.saved(d);
     if(typeof Migracije13!=='undefined')Migracije13.confirm(d);
   }
   else{
     const full=failure&&Pohrana13.quota(failure);
     if(full)Kartice13.quota(d);
     else if(!memory.has(d.id))toast('Spremanje nije dostupno. Izvezi bilješku prije zatvaranja.');
     memory.add(d.id);
   }
   updateInfo();statusHome11();
 };
 if(!db){done(false);return;}
 saving8.add(d);
 try{
   const tx=db.transaction(['pages','strokes13'],'readwrite'),set=tx.objectStore('pages');
   const get=set.get(key);
   get.onsuccess=()=>{
     try{
       previous=get.result;
       rev=crypto.randomUUID?.()||Date.now()+'-'+Math.random();
       record={...d,revision8:rev,schemaVersion:Migracije13.CURRENT};
       if(Devices8.conflict(saved8.has(d),saved8.get(d),previous)){
         target=crypto.randomUUID?.()||Date.now()+'-'+Math.random();
         record.id=target;record.family=d.family||key;
         record.name=uniqueTitle(d.name.slice(0,39)+' · druga kartica');
         if(previous?._log13){const q=tx.objectStore('strokes13').getAll(Pohrana13.range(key));q.onsuccess=()=>{previousSegs=q.result;};}
         plan=Pohrana13.write(tx,d,record,Compact11.pack,{fresh:true});
       }else plan=Pohrana13.write(tx,d,record,Compact11.pack,{hadLog:!!previous?._log13});
     }catch(e){failure=e;tx.abort();}
   };
   tx.oncomplete=()=>done(true);tx.onabort=()=>{failure??=tx.error;done(false);};
   tx.onerror=()=>{failure??=tx.error;};
 }catch(e){failure=e;done(false);}
}
function lockedCopy8(d){
 const b=modal('Šifrirana kopija','send8');
 el('strong',d.name,b,'name8');el('small',noteSummary(d));
 el('p','U kopiji su cijeli rad, obrisani dijelovi, ranije faze i privatni tijek mentorstva, uključujući uklonjene komentare. Za mentora odaberi Obranu rada.');
 const step=el('div','',b,'copy8');
 el('strong','1. Spremi datoteku',step);el('small','Datoteka .dkopija otvara se u Studiju: Connect, zatim Moji uređaji i Otvori šifriranu kopiju. To nije paket za Ducturu.',step);
 const status=el('small','Pripremam datoteku…',step);status.setAttribute('role','status');
 const codeArea=el('div','',b,'copy8');el('strong','2. Sačuvaj kod odvojeno',codeArea);
 const digits=el('output','•••••-•••••-•••••-•••••',codeArea,'secret8');
 el('small','Ovaj se kod prikazuje samo ovdje. Ako ga izgubiš, šifrirana kopija neće se moći otvoriti.',codeArea);
 let pin='',file;
 const show=btn('Prikaži kod',()=>{digits.textContent=show.textContent==='Prikaži kod'?Devices8.group(pin):'•••••-•••••-•••••-•••••';show.textContent=show.textContent==='Prikaži kod'?'Sakrij kod':'Prikaži kod';},'minor',codeArea);
 show.disabled=true;
 dialog.addEventListener('close',()=>{if(!dialog.open||!show.isConnected){pin='';file=null;digits.textContent='';}},{once:true});
 const dl=btn('Izvezi šifriranu kopiju',()=>download(file,file.name),'primary',step);dl.disabled=true;
 btn('Povratak',deviceMenu,'minor');
 (async()=>{
   try{
     pin=Devices8.passcode();
     const frozen=await sealedNote(d);
     const blob=await Devices8.wrap(await frozen.arrayBuffer(),pin);
     if(!show.isConnected||!dialog.open)return;
     file=new File([blob],'Ductura-'+new Date().toISOString().slice(0,10)+'.dkopija',{type:blob.type});
     status.textContent='Spremno · '+Math.ceil(file.size/1000)+' kB';show.disabled=false;dl.disabled=false;
     if(navigator.canShare?.({files:[file]}))btn('Podijeli datoteku',async()=>{try{await navigator.share({files:[file]});}catch(e){if(e.name!=='AbortError')status.textContent='Podijeli preuzetu kopiju s uređaja.';}},'minor',step);
   }catch(e){if(!file)status.textContent=e.message==='limit'?'Kopija prelazi 48 MB.':'Ovaj preglednik ne podržava šifriranje. Koristi privatnu stranicu Studija ili noviji preglednik.';}
 })();
}
async function inspectCopy8(file){
 const area=modal('Pregled prije uvoza','verify8');
 const state=el('p','Provjeravam sadržaj i otiske…',area);state.setAttribute('role','status');
 try{
   if(file.size>48000050)throw Error('size');
   const lead=Devices8.kind(new Uint8Array(await file.slice(0,8).arrayBuffer()));
   if(lead==='kopija'){
     state.textContent='Ovo je šifrirana kopija. Otvori je uz kod s izvornog uređaja.';
     btn('Otvori šifriranu kopiju',receive7,'primary',area);btn('Natrag na uređaje',deviceMenu,'minor',area);return;
   }
   if(lead==='paket'){
     let n='';try{const r=await DucturaPaket.readPackage(await file.arrayBuffer());if(r.ok)n=' Sadrži blokova: '+r.blocks.length+'.';}catch{}
     state.textContent='Ovo je paket za Ducturu (.ductura), a ne kopija bilješke.'+n+' Uvozi ga u glavnoj Ducturi, a ne ovdje.';
     btn('Natrag na uređaje',deviceMenu,'minor',area);return;
   }
   if(file.size>48000000)throw Error('size');
   const parsed=await Radnik13.parse(file,f=>{if(state.isConnected)state.textContent='Provjeravam sadržaj i otiske… '+Math.round(f*100)+' %';});
   const imported=parsed.imported,check=parsed.checks[0];
   if(!['ductura-ink-1','ductura-note-2','ductura-note-3'].includes(imported.format))throw Error('file');
   const d=imported.data;await Radnik13.validateInk(d);Papers.validate(d);
   if(imported.format!=='ductura-ink-1')Draft.validate(d.body,d.edits);
   if(imported.sha256&&imported.sha256!==check.sha)throw Error('hash');
   if(imported.proof&&!check.proofOk)throw Error('hash');
   await Radnik13.yieldNow();
   const page=newDoc(false);page.name=d.name.trim().slice(0,60)||page.name;
   page.strokes=d.strokes;
   if(imported.format!=='ductura-ink-1'){page.body=d.body;page.edits=d.edits;}
   for(const k of ['pages','studio','ratio','board','bookmarks','family','project','links','audit','editions','mentoring','demo9','retakes','lineage11','folder11','course11','tags13','exampleOrigin11'])if(d[k]!==undefined)page[k]=d[k];
   await Media.load(page);if(page.board)await warmBoard(page.board);
   if(!state.isConnected||!dialog.open)return;
   state.textContent=imported.proof?'Otisak i lanac promjena podudaraju se.':imported.sha256?'Otisak kopije se podudara.':'Starija kopija nema otisak za provjeru.';
   const box=el('div','',area,'copy8');
   el('strong',page.name,box,'name8');el('small',noteSummary(page),box);
   const count=page.editions?.length||0;
   el('small','Zapisi izmjena · '+(page.edits.length+page.strokes.length+(page.board?.length||0)+(page.audit?.length||0))+'   /   Obrane · '+count,box);
   if(page.body){const words=plain7(page);el('p',words.slice(0,260)+(words.length>260?'…':''),box);}
   if(page.board?.length||page.strokes.length){await Radnik13.yieldNow();thumb7(box,page);await Radnik13.yieldNow();}
   const matches=allNotes7().map(item=>[item,Devices8.match(page,item)]);
   const same=matches.find(x=>x[1]==='same')?.[0],local=same||matches.find(x=>x[1]==='related')?.[0];
   if(local){
     el('p',same?'Na uređaju već postoji isti sadržaj.':'Pronađena je druga verzija ovog rada. Uvoz će sačuvati obje.',area);
     el('small','Na ovom uređaju · '+local.name+' · '+noteSummary(local),area);
     if(same)btn('Otvori postojeći rad',()=>{close();useDoc(local);if(local.board?.length&&!local.body&&!local.strokes.length)boardOpen();});
     else{
       const pair=el('details','',area);el('summary','Usporedi s lokalnim radom',pair);
       const grid=el('div','',pair,'two7 twins7');
       pair.ontoggle=async()=>{if(!pair.open||grid.childNodes.length)return;
         const cols=[el('div','',grid),el('div','',grid)];
         for(const [j,n] of [local,page].entries()){
           el('strong',j?'Uvoz':'Lokalno',cols[j]);for(const cv of await images7(n,630))still7(cols[j],cv);el('p',plain7(n),cols[j]);
         }
       };
     }
   }else el('small','Uvoz stvara novu bilješku. Svi postojeći radovi ostaju na uređaju.',area);
   btn(same?'Ipak stvori kopiju':local?'Uvezi kao varijantu':'Uvezi na uređaj',()=>{
     page.name=uniqueTitle(page.name);if(local)page.family=local.family||local.id;
     close();useDoc(page);storeDoc();if(page.board?.length&&!page.strokes.length&&!page.body)boardOpen();
     else toast('Uvezeno · '+page.name);
   },same?'minor':'primary');
   btn('Odustani',close,'minor');
 }catch(e){
   if(!state.isConnected)return;
   state.textContent=e.message==='hash'?'Otisak ili lanac ne odgovara kopiji. Rad nije uvezen.':e.message==='size'?'Kopija prelazi 48 MB.':'Ova datoteka nije čitljiva privatna kopija Studija.';
   btn('Natrag na uređaje',deviceMenu);
 }
}
