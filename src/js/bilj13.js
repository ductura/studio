'use strict';
// Podaci cijele bilježnice (Studio 13): prostor i kvota (P-011), nečitljivi zapisi (P-013),
// atomarno brisanje (P-015), izvoz i uvoz cijele bilježnice (P-070), prijenos iz samostalnog
// HTML-a (P-014) i podsjetnik na kopiju (P-016).
// Šifriranje i dešifriranje koriste Devices8.wrap i decrypt7 (DUCTURA8, a stari DUCTURA7 se i dalje otvara).
// Ekstenzija datoteke je .dkopija; čitanje starih .ductura šifriranih kopija ne mijenja se.
const Bilj13=(()=>{
 const FORMAT='ductura-notebook-1',PART=40e6;
 const key=name=>session+'.'+name;
 const lsGet=name=>{try{return localStorage.getItem(key(name));}catch{return null;}};
 const lsSet=(name,v)=>{try{localStorage.setItem(key(name),String(v));}catch{}};
 const mb=n=>(n/1e6).toFixed(n<1e7?1:0).replace('.',',')+' MB';
 const today=()=>new Date().toISOString().slice(0,10);
 const local=()=>[...docs.values()].filter(d=>!d.demo11&&d!==sample);
 let hooks={prekid:''};
 // Zvuk uz bilješke (P-089) je odgođena skupina s vlastitom bazom; ljuska je dira samo ako je na uređaju ikad snimano.
 const imaZvuka=()=>!!lsGet('zvuk');
 const bezZvuka=parent=>{if(imaZvuka())el('small','Snimljeni zvuk nije uključen. Ostaje samo na ovom uređaju, a izvozi se zasebno iz prozora Zvuk uz bilješku.',parent);};

 // ----- prostor i kvota -----
 async function estimate(){
   try{const e=await navigator.storage.estimate();return {usage:e.usage,quota:e.quota};}catch{return null;}
 }
 async function size(d){return new Blob([JSON.stringify(Papers.pack(d))]).size;}
 let lastQuota=0;
 async function quota(d){
   if(Date.now()-lastQuota<15000){toast('Nema dovoljno prostora u pregledniku. Rad je u memoriji, izvezi kopiju.');return;}
   lastQuota=Date.now();
   const area=modal('Nema dovoljno prostora','prostor13');
   el('p','Preglednik više ne dopušta spremanje na ovom uređaju. Rad je sačuvan u ovoj kartici dok je ne zatvoriš, zato ga odmah izvezi ili oslobodi prostor.',area);
   const info=el('small','Provjeravam zauzeće…',area);
   const list=el('div','',area,'copy8');
   btn('Izvezi kopiju ovog rada',()=>lockedCopy8(d),'primary',area);
   const trimBtn=btn('Obriši stare kontrolne kopije',async()=>{
     trimBtn.disabled=true;
     try{const freed=await Recovery11.trim();toast('Oslobođeno '+mb(freed)+'.');}catch{toast('Brisanje kopija nije uspjelo.');}
     retry();quota2(d);
   },'minor',area);
   const trash=[...docs.values()].filter(x=>x.trashed);
   if(trash.length)btn('Isprazni koš ('+trash.length+')',async()=>{
     let ok=0;for(const x of trash)if(await remove(x)==='ok')ok++;
     toast('Izbrisano radova: '+ok+'.');retry();quota2(d);
   },'minor warn',area);
   if(imaZvuka())btn('Obriši snimljeni zvuk',()=>sviZvuk13(),'minor',area);
   btn('Pokušaj ponovno spremiti',()=>{retry();close();},'minor',area);
   btn('Zatvori',close,'minor',area);
   const e=await estimate();
   if(!info.isConnected)return;
   info.textContent=e?'Zauzeto '+mb(e.usage)+' od '+mb(e.quota)+' dopuštenih.':'Zauzeće nije moguće izmjeriti u ovom pregledniku.';
   const rows=[];
   for(const x of local())rows.push([x,await size(x)]);
   rows.sort((a,b)=>b[1]-a[1]);
   if(!list.isConnected)return;
   for(const [x,n] of rows.slice(0,8)){el('small',x.name+' · '+mb(n)+(x.trashed?' · u košu':''),list);}
 }
 const quota2=d=>{lastQuota=0;quota(d);};
 function retry(){
   for(const id of [...memory]){const d=docs.get(id);if(d)storeDoc(d,false);}
 }
 async function adaptLimits(){
   const e=await estimate();
   if(e?.quota)Recovery11.limit(e.quota);
 }

 // ----- atomarno brisanje (P-015) -----
 // Redoslijed: oznaka u Oporavku, brisanje rada (s potezima), brisanje kopija. Prekid između
 // koraka čisti afterLoad(): oznaka bez rada briše kopije, oznaka s radom se skida.
 async function remove(d){
   if(pending.has(d.id))return 'zauzeto';
   try{await Recovery11.mark(d.id);}catch{await Recovery11.revive(d.id).catch(()=>{});return 'greška';}
   if(hooks.prekid==='nakon-oznake')return 'prekinuto';
   if(!db){if(memory.has(d.id)){forget(d);if(imaZvuka())await zvukBrisi13(d.id).catch(()=>{});await Recovery11.purge(d.id).catch(()=>{});return 'ok';}await Recovery11.revive(d.id).catch(()=>{});return 'greška';}
   const gone=await new Promise(resolve=>{
     try{
       const t=db.transaction(['pages','strokes13'],'readwrite'),get=t.objectStore('pages').get(d.id);
       get.onsuccess=()=>{
         if(get.result&&!(get.result.trashed&&Devices8.stamp(get.result)===saved8.get(d)))t.abort();
         else Pohrana13.remove(t,d.id);
       };
       t.oncomplete=()=>resolve(true);t.onabort=()=>resolve(false);
     }catch{resolve(false);}
   });
   if(!gone){await Recovery11.revive(d.id).catch(()=>{});return 'greška';}
   forget(d);
   if(imaZvuka())await zvukBrisi13(d.id).catch(()=>{});
   if(hooks.prekid==='nakon-brisanja')return 'prekinuto';
   await Recovery11.purge(d.id).catch(()=>{});
   return 'ok';
 }
 function forget(d){
   docs.delete(d.id);pending.delete(d.id);memory.delete(d.id);
   try{localStorage.removeItem(session+'.view.'+d.id);localStorage.removeItem(session+'.sheet.'+d.id);localStorage.removeItem('req7.'+d.id);}catch{}
 }
 // Oznaka u localStorageu zna zaostati za bazom kad preglednik padne odmah nakon početka snimanja (Firefox), pa se tada pita baza.
 async function zvukNakonPada(){
   if(!imaZvuka()){
     if(!(await indexedDB.databases?.())?.some(d=>d.name===session+'.zvuk'))return;
     try{localStorage.setItem(session+'.zvuk','1');}catch{}
   }
   await Ucitavanje.kasnije();await zvukOporavi13();
 }
 function afterLoad(){
   // P-017: Oporavak je odgođena skupina; čisti se kad je stranica učitana i nit mirna.
   Ucitavanje.kasnije().then(()=>{adaptLimits();return Recovery11.sweep(id=>docs.has(id));}).catch(()=>{});
   zvukNakonPada().catch(()=>{});
   setTimeout(remind,1500);
 }

 // ----- nečitljivi zapisi (P-013) -----
 const reasons={migracija:'Migracija nije uspjela. Zapis je ostao u starom obliku.',novije:'Zapis je iz novije verzije Studija.',oblik:'Zapis nema očekivani oblik.'};
 function rawJson(q){
   return JSON.stringify({format:'ductura-sirovi-zapis',id:q.id,reason:q.reason,exportedAt:new Date().toISOString(),record:q.raw,segments:q.segs},(k,v)=>{
     if(v instanceof Uint8Array){let s='';for(let i=0;i<v.length;i+=8192)s+=String.fromCharCode(...v.subarray(i,i+8192));return {__u8:btoa(s)};}
     return v;
   });
 }
 async function quarantineRows(){
   if(!db)return [];
   return new Promise(resolve=>{
     try{const q=db.transaction('quarantine13').objectStore('quarantine13').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve([]);}catch{resolve([]);}
   });
 }
 async function quarantine(){
   const area=modal('Nečitljivi zapisi','karantena13');
   el('p','Ovi se zapisi nisu mogli otvoriti. Ništa nije obrisano: možeš izvesti sirovi zapis i sačuvati ga. Sirovi zapis sadrži sve iz rada, i podatke iz Statistike i upite za AI alat.',area);
   const list=el('div','',area,'rcList11');
   // Rad koji se u međuvremenu otvorio ne smije se odavde obrisati, ni ako mu je zapis ostao u karanteni.
   const rows=(await quarantineRows()).filter(q=>!docs.has(q.id));
   if(!list.isConnected)return;
   if(!rows.length)el('p','Nema nečitljivih zapisa.',list);
   for(const q of rows){
     const box=el('div','',list,'copy8');
     el('strong',q.name||'Rad bez naziva',box,'name8');
     el('small',(reasons[q.reason]||'Zapis je oštećen.')+' · '+new Date(q.at).toLocaleString('hr-HR'),box);
     btn('Izvezi sirovi zapis',()=>download(new Blob([rawJson(q)],{type:'application/json'}),'sirovi-zapis-'+String(q.id).slice(0,8)+'.json'),'minor',box);
     btn('Ukloni zapis',async()=>{
       if(!confirm('Trajno ukloniti ovaj nečitljivi zapis s uređaja? Prvo ga izvezi ako ti treba.'))return;
       await new Promise(resolve=>{const t=db.transaction(['pages','strokes13','quarantine13'],'readwrite');Pohrana13.remove(t,q.id);t.objectStore('quarantine13').delete(q.id);t.oncomplete=resolve;t.onabort=resolve;});
       storage11.failed=Math.max(0,storage11.failed-1);statusHome11();quarantine();
     },'minor warn',box);
   }
   btn('Natrag',()=>recovery11(null),'minor',area);
 }

 // ----- izvoz cijele bilježnice (P-070) -----
 // progress(0..1) i stop.done služe izvozu s prozorom. Uz Worker (stop.job) otisci i lanac ne zauzimaju glavnu nit;
 // bez njega se isti retci slažu ovdje. Sadržaj datoteka je u oba slučaja isti.
 async function build(progress=()=>{},stop={}){
   const list=local().filter(d=>d.strokes.length||d.body||d.board?.length||d.edits?.length);
   const weight=d=>50+d.strokes.length+(d.edits?.length||0)/10+(d.board?.length||0)*20;
   const total=list.reduce((n,d)=>n+weight(d),0)||1,settings=lsGet('settings'),dirs=lsGet('dirs11');
   let job=null;try{job=Radnik13.sealer();}catch{}
   stop.job=job;
   const rows=[];let done=0;
   const check=()=>{if(stop.done)throw Error('stop');};
   try{
     for(const d of list){
       check();
       const part=p=>progress((done+weight(d)*p)/total),data=payload(d),meta={id:d.id,trashed:d.trashed||undefined,pinned:d.pinned||undefined,last:d.last};
       if(job){
         try{await job.note(data,meta,PART,part);}
         catch(e){
           // Worker se ne može pokrenuti ili je pao: sve ispočetka na glavnoj niti.
           if(e.message!=='worker')throw e;
           check();job.stop();job=stop.job=null;return await inline(list,settings,dirs,progress,check);
         }
       }else rows.push(await row(data,meta));
       done+=weight(d);progress(done/total);
       await Radnik13.yieldNow();
     }
     check();
     if(!job)return join(rows,settings,dirs);
     try{
       const out=await job.join({format:FORMAT,at:new Date().toISOString(),settings,dirs,part:PART});
       return {files:out.files,count:out.count};
     }catch(e){
       if(e.message!=='worker')throw e;
       check();job.stop();job=stop.job=null;return await inline(list,settings,dirs,progress,check);
     }
   }finally{job?.stop();}
 }
 async function row(data,meta){
   const sha256=await digest(JSON.stringify(data));if(!sha256)throw Error('crypto');
   const r=JSON.stringify({format:'ductura-note-3',data,sha256,proof:await proof7(data),meta});
   if(r.length>PART)throw Error('limit');
   return r;
 }
 async function inline(list,settings,dirs,progress,check){
   const rows=[];
   for(const d of list){
     check();rows.push(await row(payload(d),{id:d.id,trashed:d.trashed||undefined,pinned:d.pinned||undefined,last:d.last}));
     progress(rows.length/list.length);await Radnik13.yieldNow();
   }
   return join(rows,settings,dirs);
 }
 function join(rows,settings,dirs){
   const parts=[];let group=[],bytes=0;
   const flush=()=>{if(group.length)parts.push(group);group=[];bytes=0;};
   for(const r of rows){
     if(bytes+r.length>PART)flush();
     group.push(r);bytes+=r.length;
   }
   flush();
   const total=Math.max(1,parts.length);
   const files=parts.map((g,i)=>{
     const json='{"format":"'+FORMAT+'","exportedAt":'+JSON.stringify(new Date().toISOString())+',"part":'+(i+1)+',"parts":'+total+
       (i===0?',"settings":'+JSON.stringify(settings)+',"dirs":'+JSON.stringify(dirs):'')+',"notes":['+g.join(',')+']}';
     return new TextEncoder().encode(json);
   });
   return {files,count:rows.length};
 }
 async function exportAll(){
   const area=modal('Izvoz cijele bilježnice','kopija13');
   el('p','Svi radovi, mape, prikvačeni radovi i postavke idu u jednu šifriranu datoteku (.dkopija), s cijelom poviješću, podacima iz Statistike i upitima za AI alat. Kontrolne kopije nisu uključene.',area);
   bezZvuka(area);
   const step=el('div','',area,'copy8');
   el('strong','1. Spremi datoteku',step);
   const status=el('small','Pripremam kopiju…',step);status.setAttribute('role','status');
   const links=el('div','',step);
   const codeArea=el('div','',area,'copy8');el('strong','2. Sačuvaj kod odvojeno',codeArea);
   const digits=el('output','••••  ••••  ••••',codeArea,'secret8');
   el('small','Kod se prikazuje samo ovdje. Bez njega se kopija ne može otvoriti.',codeArea);
   let pin='';
   const show=btn('Prikaži kod',()=>{const hidden=show.textContent==='Prikaži kod';digits.textContent=hidden?Devices8.group(pin):'•••••-•••••-•••••-•••••';show.textContent=hidden?'Sakrij kod':'Prikaži kod';},'minor',codeArea);
   show.disabled=true;
   const stop={done:false};
   const halt=()=>{if(stop.done)return;stop.done=true;stop.job?.stop();};
   const cancel=btn('Prekini izvoz',()=>{halt();cancel.remove();status.textContent='Izvoz je prekinut. Ništa nije spremljeno.';},'minor',step);
   // Zatvaranje prozora ili prelazak na drugi prikaz također prekida posao.
   const gone=()=>!area.isConnected||!show.isConnected||!dialog.open;
   dialog.addEventListener('close',()=>{pin='';digits.textContent='';halt();},{once:true});
   btn('Natrag',()=>{halt();menu();},'minor',area);
   let shown=0;
   const progress=p=>{
     if(stop.done)return;
     if(gone())return halt();
     const n=Math.min(99,Math.floor(p*95));
     if(n>shown){shown=n;status.textContent='Pripremam kopiju… '+n+' %';}
   };
   try{
     pin=Devices8.passcode();
     const {files,count}=await build(progress,stop);
     if(stop.done)return;
     if(!count){cancel.remove();status.textContent='Bilježnica je prazna, nema što izvesti.';return;}
     const blobs=[];
     for(const [i,bytes] of files.entries()){
       const blob=await Devices8.wrap(bytes,pin);
       if(stop.done)return;
       progress((95+5*(i+1)/files.length)/95);
       const name='Ductura-biljeznica-'+today()+(files.length>1?'-dio-'+(i+1):'')+'.dkopija';
       blobs.push(new File([blob],name,{type:blob.type}));
     }
     if(gone())return;
     cancel.remove();
     status.textContent='Spremno · '+count+' radova · '+mb(blobs.reduce((n,f)=>n+f.size,0))+(blobs.length>1?' · '+blobs.length+' datoteke':'');
     show.disabled=false;
     for(const f of blobs)btn('Izvezi '+(blobs.length>1?f.name:'šifriranu kopiju'),()=>{download(f,f.name);},'primary',links);
   }catch(e){if(stop.done)return;cancel.remove();status.textContent=e.message==='limit'?'Jedan rad prelazi 40 MB pa se ne može staviti u kopiju bilježnice. Izvezi ga zasebno.':e.message==='crypto'?'Kopija nije napravljena: ovaj preglednik ne daje otisak SHA-256.':'Ovaj preglednik ne podržava šifriranje. Koristi noviji preglednik.';}
 }

 // ----- uvoz cijele bilježnice -----
 async function docFrom(entry,check){
   const d=entry.data;
   if(entry.format!=='ductura-note-3')throw Error('format');
   await Radnik13.validateInk(d);Papers.validate(d);Draft.validate(d.body,d.edits);
   if(entry.sha256&&entry.sha256!==check.sha)throw Error('hash');
   if(entry.proof&&!check.proofOk)throw Error('hash');
   const page=newDoc(false);page.name=String(d.name||'').trim().slice(0,60)||page.name;
   page.strokes=d.strokes;page.body=d.body;page.edits=d.edits;
   for(const k of ['pages','studio','ratio','board','bookmarks','family','project','links','audit','editions','mentoring','demo9','retakes','lineage11','folder11','course11','exampleOrigin11'])if(d[k]!==undefined)page[k]=d[k];
   return page;
 }
 async function importAll(files,pin,area,status){
   const entries=[];let settings=null,dirs=null;
   for(const f of files){
     if(f.size>48000052)throw Error('size');
     const clear=await decrypt7(await f.arrayBuffer(),pin);
     const parsed=await Radnik13.parse(new TextDecoder('utf-8',{fatal:true}).decode(clear),p=>{status.textContent='Provjeravam… '+Math.round(p*100)+' %';});
     const top=parsed.imported;
     if(top.format===FORMAT&&Array.isArray(top.notes)){
       if(top.settings!==undefined&&top.settings!==null)settings=top.settings;if(top.dirs)dirs=top.dirs;
       top.notes.forEach((n,i)=>entries.push([n,parsed.checks[i]]));
     }else entries.push([top,parsed.checks[0]]);
   }
   return {entries,settings,dirs};
 }
 async function existingHashes(){
   const out=new Map();
   for(const d of local())out.set(await digest(JSON.stringify(payload(d))),d);
   return out;
 }
 async function plan(entries,status){
   const have=await existingHashes(),rows=[];
   for(const [entry,check] of entries){
     const row={entry,check,state:'novo'};
     try{
       row.page=await docFrom(entry,check);
       const hit=entry.sha256&&have.get(entry.sha256);
       if(hit)row.state='isto';
       else{
         const rel=local().map(d=>[d,Devices8.match(row.page,d)]).find(x=>x[1]==='related');
         if(rel){row.state='varijanta';row.related=rel[0];}
       }
     }catch(e){row.state='neispravno';if(e.message==='markup')row.why='treba noviju inačicu Studija';}
     rows.push(row);status.textContent='Pregledavam '+rows.length+' od '+entries.length+'…';
     await Radnik13.yieldNow();
   }
   return rows;
 }
 async function apply(rows,settings,dirs,status){
   let added=0,variants=0;
   for(const r of rows){
     if(r.state!=='novo'&&r.state!=='varijanta')continue;
     const page=r.page,meta=r.entry.meta||{};
     if(typeof meta.id==='string'&&meta.id.length<=64&&!docs.has(meta.id))page.id=meta.id;
     page.name=uniqueTitle(page.name);
     if(r.related)page.family=r.related.family||r.related.id;
     if(meta.trashed)page.trashed=Number.isFinite(meta.trashed)?meta.trashed:Date.now();
     if(meta.pinned)page.pinned=true;
     if(Number.isFinite(meta.last))page.last=meta.last;
     await Media.load(page).catch(()=>{});
     docs.set(page.id,page);storeDoc(page,false);
     r.state==='varijanta'?variants++:added++;
     status.textContent='Uvezeno '+(added+variants)+'…';
     await Radnik13.yieldNow();
   }
   try{
     if(dirs){const mine=JSON.parse(lsGet('dirs11')||'[]'),theirs=JSON.parse(dirs);if(Array.isArray(theirs))lsSet('dirs11',JSON.stringify([...new Set([...mine,...theirs.filter(x=>typeof x==='string')])]));}
     if(settings&&!lsGet('settings'))lsSet('settings',settings);
   }catch{}
   return {added,variants};
 }
 function importDialog(){
   const area=modal('Uvoz cijele bilježnice','kopija13');
   el('p','Odaberi datoteku .dkopija (ili više njih, ako je kopija u dijelovima) i upiši kod koji si dobio pri izvozu (20 znakova, ili 12 znamenki za stare kopije). Otključavanje je lokalno. Prije uvoza vidiš što će se dogoditi.',area);
   const picker=el('input');picker.type='file';picker.multiple=true;picker.accept='.dkopija,.ductura';picker.setAttribute('aria-label','Datoteka kopije bilježnice');
   const code=el('input');code.type='password';code.autocapitalize='characters';code.maxLength=24;code.autocomplete='off';code.placeholder='XXXXX-XXXXX-XXXXX-XXXXX';code.setAttribute('aria-label','Kod kopije');
   const msg=el('small','');msg.setAttribute('role','status');
   const open=btn('Otvori i pregledaj',async()=>{
     const files=[...picker.files],pin=Devices8.normalize(code.value);
     if(!files.length||!Devices8.validCode(pin)){msg.textContent='Odaberi datoteku i upiši cijeli kod.';return;}
     open.disabled=true;msg.textContent='Otključavam…';
     try{
       const {entries,settings,dirs}=await importAll(files,pin,area,msg);
       if(!dialog.open||!open.isConnected)return;
       code.value='';
       const rows=await plan(entries,msg);
       if(!dialog.open||!open.isConnected)return;
       const n=s=>rows.filter(r=>r.state===s).length;
       if(entries.length===1&&entries[0][0].format!=='ductura-note-3'){close();await $('upload').onchange({target:{files:[new File([JSON.stringify(entries[0][0])],'Kopija.json')],value:''}});return;}
       area.replaceChildren();
       el('p','Pregled kopije: '+rows.length+' radova.',area);
       const box=el('div','',area,'copy8');
       el('small','Novo: '+n('novo')+' · Varijante postojećih: '+n('varijanta')+' · Već na uređaju: '+n('isto')+' · Neispravno: '+n('neispravno'),box);
       for(const r of rows.slice(0,12))el('small',(r.page?.name||r.why&&String(r.entry?.data?.name||'').slice(0,60)||'Neispravan zapis')+' · '+(r.why||r.state)+(r.page?' · '+noteSummary(r.page):''),box);
       if(rows.length>12)el('small','… i još '+(rows.length-12),box);
       const go=btn('Uvezi',async()=>{
         go.disabled=true;
         const out=await apply(rows,settings,dirs,msg);
         close();toast('Uvezeno: '+out.added+(out.variants?' (+'+out.variants+' varijanti)':'')+'.');home11();
       },n('novo')+n('varijanta')?'primary':'minor',area);
       if(!(n('novo')+n('varijanta')))go.disabled=true;
       btn('Odustani',close,'minor',area);
     }catch(e){msg.textContent=e.message==='hash'?'Otisak ne odgovara. Ništa nije uvezeno.':'Provjeri kod i datoteku. Zapis mora biti kopija bilježnice iz Studija.';}
     finally{open.disabled=false;}
   });
   btn('Natrag',menu,'minor',area);
 }

 // ----- izbornik i čarobnjak (P-014) -----
 function wizard(){
   const area=modal('Prenesi radove','kopija13');
   el('p','Samostalna datoteka i instalirana aplikacija imaju odvojene pohrane pa se radovi ne vide automatski. Prijenos ide u tri koraka, bez poslužitelja.',area);
   const steps=[
     ['1. U samostalnoj datoteci','Otvori Studio iz datoteke, odaberi Moji projekti, Kopija bilježnice, Izvezi cijelu bilježnicu i spremi .dkopija. Zapiši 12 znamenki koda.'],
     ['2. Prenesi datoteku','Pošalji je sebi (e-pošta, USB, oblak). Ništa ne ide na naš poslužitelj.'],
     ['3. U instaliranoj aplikaciji','Odaberi Uvezi cijelu bilježnicu, odaberi datoteku i upiši kod. Pregledat ćeš što će se uvesti, a već postojeći radovi neće se udvostručiti.']
   ];
   for(const [t,x] of steps){const b=el('div','',area,'copy8');el('strong',t,b);el('small',x,b);}
   btn('Izvezi bilježnicu (korak 1)',exportAll,'minor',area);
   btn('Uvezi bilježnicu (korak 3)',importDialog,'primary',area);
   btn('Natrag',menu,'minor',area);
 }
 function menu(){
   const area=modal('Kopija bilježnice','kopija13');
   opt('lock','Izvezi cijelu bilježnicu','Svi radovi u jednoj šifriranoj datoteci (.dkopija)',exportAll,area);
   opt('open','Uvezi cijelu bilježnicu','S pregledom; postojeći radovi se ne udvostručuju',importDialog,area);
   opt('copy','Prenesi radove','Iz samostalne datoteke u instaliranu aplikaciju, u tri koraka',wizard,area);
   if(storage11.failed)opt('restore','Nečitljivi zapisi ('+storage11.failed+')','Pregled i izvoz sirovih zapisa',quarantine,area);
   const info=el('small','',area);
   estimate().then(e=>{if(info.isConnected&&e)info.textContent='Zauzeto '+mb(e.usage)+' od '+mb(e.quota)+'.';});
   const when=Number(lsGet('kopija13'));
   el('small',when?'Zadnja kopija izvan uređaja: '+new Date(when).toLocaleDateString('hr-HR')+'.':'Kopija izvan uređaja još nije izvezena.',area);
   btn('Gotovo',close,'minor',area);
 }

 // ----- trake: podsjetnik i prijenos -----
 function strip(id,text,actions){
   document.getElementById(id)?.remove();
   const n=document.createElement('div');n.id=id;n.className='traka13';n.setAttribute('role','status');
   const s=document.createElement('span');s.textContent=text;n.append(s);
   for(const [label,fn] of actions){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{n.remove();fn();};n.append(b);}
   document.body.append(n);return n;
 }
 function remind(){
   if(!reminderNeeded())return;
   strip('podsjetnik13','Rad nije kopiran izvan uređaja već tjedan dana. Šifrirana kopija bilježnice čuva te od gubitka uređaja.',[
     ['Izvezi kopiju',()=>{lsSet('podsjetnik13',Date.now());exportAll();}],['Kasnije',()=>lsSet('podsjetnik13',Date.now())]]);
 }
 function reminderNeeded(now=Date.now()){
   if(!lsGet('start13'))lsSet('start13',now);
   return Pohrana13.reminderDue(now,{last:Number(lsGet('kopija13'))||0,start:Number(lsGet('start13'))||0,shown:Number(lsGet('podsjetnik13'))||0,notes:local().filter(d=>d.strokes.length||d.body).length});
 }
 function backedUp(){lsSet('kopija13',Date.now());document.getElementById('podsjetnik13')?.remove();}
 // Pitanje o prijenosu pripada početnom zaslonu bez radova (home11), nikad preko platna ili teksta. Prijenos je i u „Kopija bilježnice”.
 function offerTransfer(parent){
   const portable=document.documentElement.hasAttribute('data-portable');
   if(portable||!/^https?:$/.test(location.protocol)||lsGet('prijenos13')||storage11.status==='loading'||local().length)return;
   const box=el('div','',parent,'transfer13');box.id='prijenos13';el('span','Imaš li radove u samostalnoj datoteci Studija?',box);
   btn('Prenesi radove',()=>{lsSet('prijenos13','1');wizard();},'subbtn',box);
   btn('Ne, hvala',()=>{lsSet('prijenos13','1');box.remove();},'minor',box);
 }
 // Svaka izvezena šifrirana ili privatna kopija briše podsjetnik.
 if(typeof Kuke.download==='function'){
   Kuke.omotaj('download',original=>function(blob,name){
     if(/\.(dkopija|json)$/i.test(name)||/^Ductura-\d{4}-\d{2}-\d{2}\.ductura$/.test(name))backedUp();
     return original.apply(this,arguments);
   });
 }
 return {rawJson,quota,estimate,remove,afterLoad,quarantine,exportAll,importDialog,wizard,menu,build,docFrom,reminderNeeded,remind,offerTransfer,hooks,adaptLimits,retry,bezZvuka};
})();
