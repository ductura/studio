'use strict';
// The handle is kept in memory, never written to a note. Only a selected
// shared file is touched. Incoming content always requires a user decision.
const Sync11=(()=>{
 const limit=48000000;
 async function hash(f){
   const b=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());
   return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function checked(f){
   if(f.size>limit)throw Error('size');
   const a=JSON.parse(await f.text());
   if(a?.format!=='ductura-note-3'||!a.data||!a.proof||!a.sha256)throw Error('format');
   const d=a.data;
   if(await digest(JSON.stringify(d))!==a.sha256)throw Error('hash');
   // Lanac se provjerava prije sadržaja: provjera sadržaja čisti naziv AI alata, a otisak vrijedi za zapis kakav je stigao.
   if(!await verifyProof(d,a.proof))throw Error('hash');
   await Ucitavanje.zaDokument(d);
   Ink.validate(d);Papers.validate(d);Draft.validate(d.body,d.edits);
   return d;
 }
 async function signature(f){
   if(f.size>limit)throw Error('size');
   return f.size?hash(f):'empty';
 }
 // Check the previous bytes again *inside* the exclusive operation. Abort
 // staged writes if stopped or if the destination changes under us.
 async function publish(handle,expected,blob,active){
   if(!blob?.size||blob.size>limit)throw Error('size');
   const own=await hash(blob);
   const check=async()=>{
     if(!active())throw Error('stopped');
     const file=await handle.getFile();
     if(await signature(file)!==expected)throw Error('changed');
     if(!active())throw Error('stopped');
   };
   await check();
   if(own===expected)return own;
   const stream=await handle.createWritable({mode:'exclusive'});
   try{
     if(!active())throw Error('stopped');
     await stream.write(blob);
     await check();
     await stream.close();
   }catch(e){try{await stream.abort();}catch{}throw e;}
   if(await signature(await handle.getFile())!==own)throw Error('changed');
   return own;
 }
 function state({handle,snapshot,decode=checked,active=()=>true,update=()=>{}}){
   let base=null,seen='',localChanges=0,sent=0,busy=false,closed=false,enabled=false,probe=0;
   let stage='opening',remote=null,reason='',readAt=0;
   const live=()=>!closed&&active();
   const info=()=>({stage,remote,reason,enabled,busy,readAt,dirty:sent!==localChanges});
   function set(s){
     stage=s;
     if(live())update(info());
   }
   function fail(e){
     enabled=false;reason=e?.message||'file';set('error');
   }
   function stop(){closed=true;enabled=false;remote=null;stage='stopped';}
   function change(){
     if(!live())return;
     localChanges++;
     if(stage==='incoming')set('conflict');
     else if(enabled&&!busy&&stage!=='queued')set('queued');
   }
   async function loadIncoming(file,key){
     enabled=false;
     if(!file.size)throw Error('removed');
     const data=await decode(file);
     if(!live())return;
     remote={data,key,modified:file.lastModified,size:file.size};
     set(localChanges===sent&&base!==null?'incoming':'conflict');
   }
   async function open(){
     if(busy||!live())return;
     busy=true;
     try{
       set('opening');const f=await handle.getFile(),key=await signature(f);
       if(!live())return;
       if(f.size){
         const data=await decode(f);
         if(!live())return;
         const start=localChanges;
         const local=await snapshot();
         // JSON envelopes can have different whitespace. The unpacked
         // payload must still be identical before automatic updates.
         const same=JSON.parse(await local.text()).sha256===await digest(JSON.stringify(data));
         if(!live())return;
         if(!same){remote={data,key,modified:f.lastModified,size:f.size};set('conflict');return;}
         sent=start;
       }else{localChanges++;}
       base=key;readAt=Date.now();seen=f.size+' '+f.lastModified;set('ready');
     }catch(e){if(live())fail(e);}
     finally{busy=false;if(live())update(info());}
   }
   async function tick(force=false){
     if(!live()||busy||!enabled)return;
     busy=true;
     try{
       const f=await handle.getFile(),stamp=f.size+' '+f.lastModified;
       if(!live())return;
       // Cheap metadata polling while idle. Reread periodically and
       // unconditionally before publishing, even for equal timestamps.
       if(!force&&stamp===seen&&localChanges===sent&&Date.now()-probe<90000)return;
       const key=await signature(f);probe=Date.now();
       if(!live())return;
       if(key!==base){await loadIncoming(f,key);return;}
       seen=stamp;readAt=probe;
       if(localChanges!==sent){
         set('writing');const generation=localChanges;
         const blob=await snapshot();
         if(!live())return;
         const write=()=>publish(handle,base,blob,live);
         const locks=globalThis.navigator?.locks;
         base=locks?await locks.request('ductura-file-'+handle.name,write):await write();
         if(!live())return;
         sent=generation;readAt=Date.now();
       }
       set(localChanges===sent?'live':'queued');
     }catch(e){
       if(!live())return;
       if(e?.message==='changed'){
         try{
           const fresh=await handle.getFile();await loadIncoming(fresh,await signature(fresh));
         }catch(err){if(live())fail(err);}
       }else fail(e);
     }finally{busy=false;if(live())update(info());}
   }
   async function start(){
     if(stage!=='ready'||busy||!live())return;
     enabled=true;await tick(true);
   }
   // Returns a validated copy, never mutates the current notebook. Check
   // the reviewed bytes are still current before using the user's consent.
   async function accept(){
     if(!remote||busy||!live())throw Error('outdated');
     const current=await handle.getFile(),key=await signature(current);
     if(!live())throw Error('stopped');
     if(remote.key!==key){await loadIncoming(current,key);throw Error('outdated');}
     return remote;
   }
   function resume(key){
     if(!live())return;
     base=key;sent=localChanges;remote=null;readAt=Date.now();set('ready');
   }
   return {info,open,stop,change,tick,start,accept,resume};
 }
 return {hash,checked,signature,publish,state,limit};
})();
if(typeof module!=='undefined')module.exports=Sync11;

let syncLink11=null,syncPane11=null;
function syncStatus11(d){
 if(!syncLink11||(d&&syncLink11.d!==d))return '';
 const v=syncLink11.flow.info();
 return ({opening:'Provjera',ready:'Spremno',queued:'Čeka zapis',writing:'Zapisujem',live:'Usklađeno',incoming:'Nova verzija',conflict:'Usporedi',error:'Prekinuto'})[v.stage]||'';
}
function syncStop11(){
 const x=syncLink11;if(!x)return;
 x.flow.stop();clearInterval(x.interval);clearTimeout(x.delay);x.badge?.remove();
 syncLink11=null;
 if(syncPane11?.root.isConnected&&dialog.open)syncPane11.paint();
}
function syncChanged11(d){
 const x=syncLink11;if(!x||d!==x.d)return;
 if(d.trashed||doc!==d||x.id!==d.id){syncStop11();return;}
 x.flow.change();
 if(x.flow.info().enabled){
   clearTimeout(x.delay);x.delay=setTimeout(()=>x.check(),2200);
 }
}
if(typeof window!=='undefined'){
 window.addEventListener('pagehide',syncStop11);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLink11?.check(true);});
}
function syncBind11(d,handle,accepted){
 syncStop11();
 const x={d,id:d.id,handle};syncLink11=x;
 const alive=()=>syncLink11===x&&x.d===doc&&!d.trashed&&x.id===d.id;
 const anchor=$('private');
 if(anchor){
   const b=x.badge=document.createElement('button');b.id='syncBadge11';
   b.append(iconEl('link7'));el('span','',b);b.onclick=()=>sync11(d);anchor.before(b);
 }
 function update(v){
   if(!alive())return;
   const status=syncStatus11(d);
   if(x.badge){
     x.badge.dataset.state=v.stage;
     x.badge.title='Sinkronizacija · '+status;
     x.badge.setAttribute('aria-label',x.badge.title);
     x.badge.querySelector('span').textContent=status;
   }
   if(syncPane11?.root.isConnected&&dialog.open&&syncPane11.d===d)syncPane11.paint();
   else if(v.stage!==x.last&&['incoming','conflict','error'].includes(v.stage))toast('Sinkronizacija · '+status+'. Otvori prijenos za pregled.');
   x.last=v.stage;
 }
 x.flow=Sync11.state({handle,snapshot:()=>sealedNote(d),active:alive,update});
 x.check=force=>{
   if(!alive()){if(syncLink11===x)syncStop11();return;}
   if(!document.hidden)x.flow.tick(force);
 };
 x.interval=setInterval(()=>x.check(),9000);
 if(accepted)x.flow.resume(accepted);else x.flow.open();
 return x;
}
function sync11(d=doc){
 const area=modal('Moji uređaji','sync11');
 const root=el('div','',area,'s11Root');
 const active=()=>root.isConnected&&dialog.open;
 const say=t=>{if(active())message.textContent=t;};
 const head=el('div','',root,'s11Head');
 el('strong',d.name,head);
 const badge=el('span','Lokalno',head);
 const main=el('div','',root,'s11Main');
 const message=el('small','',root,'s11Status');message.setAttribute('role','status');
 const methods=el('div','',root,'s11Methods');
 function real(){
   if(d.demo11===true)d=materialize11(d);
   if(d!==doc)useDoc(d);
   if(syncPane11?.root===root)syncPane11.d=d;
   return d;
 }
 function heading(t){return el('strong',t,main,'s11Title');}
 const time=at=>new Date(at).toLocaleString('hr-HR',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const hasData=()=>!!(d.body||d.strokes?.length||d.board?.length||d.editions?.length||d.links?.length||d.edits?.length);
 const support=window.top===window&&window.isSecureContext&&typeof window.showOpenFilePicker==='function'&&!!globalThis.crypto?.subtle;
 function offer(label,action,style='minor',parent=main){return btn(label,action,style,parent);}
 async function pick(create){
   try{
     const options={types:[{description:'Nešifrirana kopija Studija',accept:{'application/json':['.json']}}]};
     const file=create?await window.showSaveFilePicker({...options,suggestedName:'Ductura-rad.json'}):(await window.showOpenFilePicker({...options,multiple:false}))[0];
     if(!active()||!file)return;
     const test=await file.getFile();
     if(!test.name.toLowerCase().endsWith('.json')){say('Odaberi datoteku s nastavkom .json.');return;}
     if(create&&test.size){say('Datoteka nije prazna. Odaberi novu ili otvori postojeću za usporedbu.');return;}
     if(!create&&!test.size){say('Odabrana kopija je prazna. Za početak odaberi novu datoteku.');return;}
     if(!active())return;
     real();syncBind11(d,file);
   }catch(e){if(e.name!=='AbortError')say('Odabir nije uspio. Možeš prenijeti šifriranu kopiju.');}
 }
 async function enable(x){
   try{
     if(typeof x.handle.requestPermission==='function'){
       const granted=await x.handle.requestPermission({mode:'readwrite'});
       if(granted!=='granted'){say('Za automatsku pohranu potreban je pristup samo odabranoj datoteci.');return;}
     }
     if(!active()||x!==syncLink11)return;
     if(typeof mirror!=='undefined'&&mirror){say('Najprije zaustavi staro kopiranje u Connectu.');return;}
     await x.flow.start();
   }catch{say('Pristup nije odobren. Lokalni rad ostaje u bilježnici.');}
 }
 async function import11(x,button){
   button.disabled=true;say('Provjeravam odabranu kopiju…');
   try{
     const remote=await x.flow.accept();
     if(!active()||x!==syncLink11)return;
     const p=Object.assign(newDoc(false),Papers.pack(remote.data));
     p.name=uniqueTitle(p.name.trim().slice(0,40)+' · s uređaja');
     if(hasData()){
       if(typeof setParent11==='function')setParent11(p,d,remote.modified,'Uvoz s uređaja');
       else p.family=d.family||d.id;
     }
     await Media.load(p);if(p.board?.length)await warmBoard(p.board);
     if(!active()||x!==syncLink11)return;
     if((await x.flow.accept()).key!==remote.key)throw Error('outdated');
     if(!active()||x!==syncLink11)return;
     syncStop11();
     if(hasData()&&!docs.has(d.id))storeDoc(d);
     useDoc(p);storeDoc(p);sync11(p);syncBind11(p,x.handle,remote.key);
   }catch(e){
     button.disabled=false;
     say(e.message==='outdated'?'Zajednička datoteka se promijenila. Pregledaj trenutačnu verziju prije uvoza.':'Uvoz nije uspio. Ponovno odaberi datoteku. Izvornik je ostao na uređaju.');
   }
 }
 function summary(label,item,stamp,parent){
   const col=el('div','',parent);el('small',label,col);el('strong',item.name,col);
   if(stamp)el('small',time(stamp),col);
   el('small','Izmjene teksta · '+(item.edits?.length||0)+'\nPotezi i prikazi · '+item.strokes.length+'\nPlatno · '+(item.board?.length||0)+'\nObrane · '+(item.editions?.length||0),col);
   return col;
 }
 function compare(x,v){
   heading(v.stage==='conflict'?'Kopije se razlikuju':'Stigla je nova verzija');
   el('p','Uvoz otvara zasebnu kopiju i čuva trenutačni rad. Zapisivanje u datoteku je zaustavljeno.',main);
   const other=v.remote.data;
   const pair=el('div','',main,'s11Pair');
   const left=summary('Ovaj uređaj',d,d.last,pair),right=summary('Odabrana datoteka',other,v.remote.modified,pair);
   const a=plain7(d),b=plain7(other);let i=0;
   while(i<Math.min(a.length,b.length)&&a[i]===b[i])i++;
   if(a!==b)for(const [col,body] of [[left,a],[right,b]]){
     const t=Math.max(0,i-55);el('small','Prva razlika u tekstu',col);
     el('p',body?(t?'…':'')+body.slice(t,t+190)+(body.length>t+190?'…':''):'Bez teksta',col);
   }
   if([d,other].some(k=>k.strokes?.length||k.board?.length)){
     const preview=offer('Prikaži skice i platno',async()=>{
       preview.disabled=true;
       try{
         await Media.load(other);if(other.board?.length)await warmBoard(other.board);
         if(!pair.isConnected||!active())return;
         for(const [col,n] of [[left,d],[right,other]]){
           if(n.board?.length)still7(col,boardShot(n.board,640));
           const last=n.strokes.at(-1);
           if(last)still7(col,sketchCanvas(Papers.strokes(n,Papers.key(last)),0,640));
         }
         preview.textContent='Platno i zadnja korištena skica';
       }catch{preview.textContent='Prikaz nije dostupan';}
     });
   }
   const add=offer('Uvezi kao zasebnu kopiju',()=>import11(x,add),'primary');
   offer('Zadrži lokalni rad i prekini vezu',syncStop11);
 }
 function paint(){
   if(!active())return;
   main.replaceChildren();say('');
   const x=syncLink11;
   badge.textContent=syncStatus11(d)||'Lokalno';
   if(x&&x.d!==d){
     heading('Povezan je drugi rad');
     el('p',x.d.name+' · '+x.handle.name,main);
     offer('Otvori postavke veze',()=>sync11(x.d));
     offer('Zaustavi sinkronizaciju',syncStop11);
     return;
   }
   if(!x){
     heading('Zajednička datoteka');
     if(support){
       el('p','Odaberi jednu JSON datoteku dostupnu na oba uređaja. Prije prvog zapisa potvrdit ćeš što ide u nju.',main);
       const line=el('div','',main,'s11Buttons');
       if(typeof window.showSaveFilePicker==='function'&&hasData())offer('Nova datoteka',()=>pick(true),'primary',line);
       offer('Poveži postojeću',()=>pick(false),'minor',line);
     }else{
       el('p','Ovaj preglednik nema izravan pristup datoteci za sinkronizaciju. Koristi prijenos kopije ili izravnu vezu.',main);
       offer('Otvori privatnu JSON kopiju',()=>{real();$('upload').click();});
     }
     return;
   }
   const v=x.flow.info();
   el('small',x.handle.name,main);
   if(v.remote&&['incoming','conflict'].includes(v.stage)){compare(x,v);return;}
   if(v.stage==='ready'){
     heading('Potvrdi sinkronizaciju');
     el('p','Studio će spremati izmjene dok je rad otvoren. Prije uvoza s drugog uređaja uvijek ćeš pregledati kopiju. Prelaskom na drugi rad veza prestaje.',main);
     el('small','Datoteka sadrži punu povijest, obrisani tekst, skice, ranije faze i privatne komentare. Mapa u oblaku može imati vlastita pravila prijenosa i dijeljenja.',main);
     Board.tell(d,main);
     Pro10.tell(d,main);
     const label=el('label','',main);const box=el('input','',label);box.type='checkbox';
     el('span','Želim spremati nešifriranu kopiju u ovu datoteku.',label);
     const start=offer('Uključi automatsku sinkronizaciju',()=>enable(x),'primary');
     start.disabled=true;box.onchange=()=>start.disabled=!box.checked;
   }else if(v.stage==='error'){
     heading('Sinkronizacija je zaustavljena');
     el('p',v.reason==='size'?'Kopija prelazi 48 MB. Sačuvaj lokalni rad i smanji količinu sadržaja prije prijenosa.':v.reason==='hash'?'Otisak ili lanac promjena se ne podudara. Uvoz je odbijen.':v.reason==='removed'?'Datoteka je ispražnjena. Odaberi drugu kopiju.':'Provjeri pristup i sadržaj odabrane datoteke. Lokalni rad ostaje na uređaju.',main);
   }else if(v.enabled){
     heading('Sinkronizacija je uključena');
     el('p',v.dirty?'Zadnje izmjene čekaju spremanje. Drži karticu otvorenom.':'Nema izmjena na čekanju.',main);
     if(v.readAt)el('small','Zadnja provjera · '+time(v.readAt),main);
     el('small','Provjeravam vidljivu karticu svakih devet sekundi. Uređuj na jednom uređaju odjednom. Prije prelaska provjeri je li kopiranje završeno i je li mapa ažurirana.',main);
     offer('Provjeri sada',()=>x.check(true)).disabled=v.busy;
   }else el('p','Provjeravam otiske…',main);
   offer(v.enabled?'Zaustavi sinkronizaciju':'Odspoji datoteku',syncStop11);
 }
 function qr(){
   const p=modal('Prijenos QR kodom','sync11');
   Board.tell(d,p);
   el('p','Na računalu preuzmi privatnu JSON kopiju i otvori je u dodatku Ductura Connect. Odaberi prijenos QR kodom i svoju privatnu Wi-Fi mrežu.',p);
   el('p','Na drugom uređaju skeniraj QR kod i preuzmi datoteku Biljeska.dkopija. Otvori je ovdje uz zaseban kod s računala.',p);
   el('small','Početna JSON kopija sadrži punu nešifriranu povijest. Privremena adresa na računalu nudi šifriranu datoteku za jedno preuzimanje unutar pet minuta.',p);
   Pro10.tell(d,p);
   if(hasData())offer('Izvezi nešifriranu kopiju za Connect',()=>backup(real()),'primary',p);
   offer('Otvori šifriranu kopiju',()=>{real();receive7();},'minor',p);
   offer('Natrag',()=>sync11(d),'minor',p);
 }
 syncPane11={root,d,paint};
 const cleanup=new MutationObserver(()=>{
   if(active())return;
   if(syncPane11?.root===root)syncPane11=null;
   cleanup.disconnect();
 });
 cleanup.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 paint();
 el('strong','Prijenos bez sinkronizacije',methods);
 if(hasData())opt('lock','Izradi šifriranu kopiju','Cijeli rad s odvojenim kodom',()=>lockedCopy8(real()),methods);
 opt('open','Otvori šifriranu kopiju','Odaberi .dkopija (ili staru .ductura) i pregledaj prije uvoza',()=>{real();receive7();},methods);
 opt('link7','Izravna veza','Poveži svoja dva uređaja na istoj mreži',()=>{real();peer10();},methods);
 opt('grid','QR prijenos','Pomoću dodatka na računalu',qr,methods);
 if($('private'))opt('file','Podaci o bilješci','Lokalna pohrana i otisak trenutačnog rada',()=>{real();$('private').click();},methods);
 opt('restore','Oporavak rada','Pregledaj ranije spremljene kopije',()=>recovery11(real()),methods);
 offer('Natrag na projekt',()=>project11(d),'minor',root);
}
