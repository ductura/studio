'use strict';
// Zvuk uz bilješke (P-089): sučelje snimanja (traka koja je vidljiva cijelo vrijeme, prozor sa snimkama, slušanje).
const Zvuk13=(()=>{
 const FLAG=session+'.zvuk',LOCK='ductura-studio:zvuk';// FLAG: na uređaju ima ili je bilo zvuka (ljuska samo zbog toga učitava ovu skupinu)
 const iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const ACTIVE=['trazi','snima','stanka','prekid','zavrsava','nespremljeno'];
 const flag=v=>{try{if(v)localStorage.setItem(FLAG,'1');return localStorage.getItem(FLAG);}catch{return null;}};
 const mb=n=>(n/1e6).toFixed(n<1e7?1:0).replace('.',',')+' MB';
 const when=t=>new Date(t).toLocaleString('hr-HR',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
 const clock=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
 const length=r=>r.parts.reduce((n,p)=>n+Math.max(0,p.end-p.start),0);
 const NO_EXPORT='Zvuk ostaje samo na ovom uređaju i ne pretvara se u tekst. Ne ulazi u paket za Ducturu, u šifriranu ni nešifriranu kopiju, ni u prijenos na drugi uređaj. Ako ga želiš sačuvati drugdje, izvezi ga ovdje kao zvučnu datoteku.';
 const LOCKED=iOS?'Na iPhoneu i iPadu drži Studio otvoren i zaslon uključen. Kad se zaslon zaključa, prijeđeš u drugu aplikaciju ili stigne poziv, sustav može zaustaviti mikrofon. Snimljeno do tada ostaje spremljeno, a za nastavak treba tvoj dodir.'
   :'Dok snimaš, drži Studio otvoren i zaslon uključen. U pozadini ili na zaključanom zaslonu sustav može zaustaviti mikrofon. Snimljeno do tada ostaje spremljeno.';
 let recovering=null,unlock=null,wake=null,timer=0,phase='mir',bar=null,rescued=null,player=null,listening=null,errorText='';

 // ----- okolina snimača -----
 function mime(){
   const list=['audio/webm;codecs=opus','audio/mp4','audio/webm'];
   if(/Apple/.test(navigator.vendor||''))list.unshift('audio/mp4');// Safari: MP4 je njegov izvorni oblik i svira na starijim iPhoneima
   const probe=document.createElement('audio');
   return list.find(t=>MediaRecorder.isTypeSupported(t)&&probe.canPlayType(t))||'';
 }
 async function free(){try{const e=await navigator.storage.estimate();return e.quota?e.quota-e.usage:null;}catch{return null;}}
 const recorder=ZvukSnimac.create({
   now:()=>Date.now(),mono:()=>performance.now(),store:ZvukSpremnik,mime,free,visible:()=>!document.hidden,
   get Recorder(){return MediaRecorder;},wait:ms=>new Promise(r=>setTimeout(r,ms)),
   microphone:()=>navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:true}}),
   onchange:changed,
   ongone:r=>{rescued={note:r.note,text:'Snimanje je zaustavljeno jer je ova snimka obrisana u drugoj kartici.'};draw();}
 });
 // Samo jedna kartica snima; dok drži bravu, druga kartica njezinu snimku ne proglašava prekinutom.
 function lock(){
   if(!navigator.locks)return Promise.resolve(true);
   return new Promise(resolve=>{
     navigator.locks.request(LOCK,{ifAvailable:true},l=>{if(!l){resolve(false);return;}resolve(true);return new Promise(r=>{unlock=r;});}).catch(()=>resolve(true));
   });
 }
 async function elsewhere(){try{return !unlock&&(await navigator.locks.query()).held.some(l=>l.name===LOCK);}catch{return false;}}
 async function keepAwake(){
   if(phase!=='snima'||document.hidden||wake||!navigator.wakeLock)return;
   try{wake=await navigator.wakeLock.request('screen');wake.onrelease=()=>{wake=null;};if(phase!=='snima')wake?.release();}catch{wake=null;}
 }

 // ----- radnje -----
 const why=e=>e?.name==='NotAllowedError'||e?.name==='SecurityError'?'Mikrofon nije dopušten. Dopusti ga ovoj stranici u postavkama preglednika pa pokušaj ponovno.'
   :e?.name==='NotFoundError'?'Na uređaju nije pronađen mikrofon.':e?.name==='NotReadableError'?'Mikrofon koristi druga aplikacija. Zatvori je pa pokušaj ponovno.'
   :'Snimanje se nije moglo pokrenuti. Pokušaj ponovno.';
 const possible=()=>typeof MediaRecorder!=='undefined'&&!!navigator.mediaDevices?.getUserMedia;
 async function begin(){
   errorText='';
   if(doc===sample)useDoc(newDoc(false));
   const taken=()=>Kartice13.readOnly(doc)&&(errorText='Rad je otvoren u drugoj kartici. Uređuj ovdje pa snimaj.');
   if(taken())return false;
   stopListening();
   await recovering?.catch(()=>{});
   if(!await lock()){errorText='Druga kartica Studija već snima zvuk.';return false;}
   if(taken()){unlock?.();unlock=null;return false;}// preuzet dok se čekala brava
   const note=doc;
   try{
     flag(true);storeDoc(note);rescued=null;
     navigator.storage?.persist?.().catch(()=>{});
     return await recorder.start(note);
   }catch(e){errorText=why(e);unlock?.();unlock=null;return false;}
 }
 async function again(){errorText='';try{await recorder.resume();}catch(e){errorText=why(e);draw();}}
 async function finish(){
   const ok=await recorder.stop();
   if(ok&&dialog.open&&dialog.dataset.page==='zvuk13')menu();
 }
 function changed(){
   const st=recorder.status(),before=phase;phase=st.phase;
   if(phase!==before){
     if(phase==='mir'){clearInterval(timer);timer=0;unlock?.();unlock=null;}
     else if(!timer)timer=setInterval(()=>recorder.tick(),1000);
     if(phase==='snima')keepAwake();else wake?.release().catch(()=>{});
   }
   draw(st);
 }

 // ----- traka snimanja -----
 // Stoji iznad zaglavlja, a dok je otvoren prozor (modalan, prekriva sve) seli se na njegov vrh, pa se uvijek vidi i radi.
 function host(){return [...document.querySelectorAll('dialog[open]')].at(-1)||document.getElementById('app');}
 function mount(){if(bar&&bar.parentNode!==host()){const f=bar.contains(document.activeElement)&&document.activeElement;host().prepend(bar);f?.focus?.();}}
 new MutationObserver(mount).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 function draw(st=recorder.status()){
   const show=st.phase!=='mir'||rescued;
   if(!show){if(bar){bar.remove();bar=null;}return;}
   if(!bar){
     bar=document.createElement('div');bar.id='zvukTraka';bar.setAttribute('role','region');bar.setAttribute('aria-label','Snimanje zvuka');
     const dot=el('i','',bar);dot.setAttribute('aria-hidden','true');
     bar.text=el('span','',bar);bar.text.setAttribute('aria-hidden','true');bar.time=el('time','',bar);bar.keys=el('div','',bar);
     bar.say=el('span','',bar,'srOnly13');bar.say.setAttribute('role','status');
   }
   mount();
   const other=st.note&&st.note!==doc.id?' uz „'+st.name+'”':'';
   const [text,keys]=st.phase==='mir'?[rescued.text,[['Otvori',()=>{const r=rescued;rescued=null;draw();openNote(r.note);}],['U redu',()=>{rescued=null;draw();}]]]
     :st.phase==='trazi'?['Čekam dopuštenje za mikrofon',[['Odustani',finish]]]
     :st.phase==='snima'?[st.full?'Nema mjesta, zvuk je samo u memoriji':'Snimam zvuk'+other,[...(st.full?[['Oslobodi mjesto',all]]:[['Stanka',recorder.pause]]),['Zaustavi',finish]]]
     :st.phase==='stanka'?st.full?['Stanka. Nema mjesta, dio zvuka je samo u memoriji',[['Oslobodi mjesto',all],['Zaustavi',finish]]]:['Stanka, mikrofon je isključen',[['Nastavi',again],['Zaustavi',finish]]]
     :st.phase==='prekid'?[errorText||'Mikrofon je prekinut. Ne snima se.',[['Nastavi',again],['Zaustavi',finish]]]
     :st.phase==='zavrsava'?['Spremam snimku…',[]]
     :['Kraj snimke nije spremljen',[['Spremi',retry],['Mogućnosti',unsaved]]];
   bar.dataset.phase=st.phase==='snima'&&st.full?'puno':st.phase;
   bar.time.textContent=['snima','stanka','prekid'].includes(st.phase)?clock(st.ms):'';
   if(bar.shown===text+'|'+keys.map(k=>k[0]))return;
   bar.shown=text+'|'+keys.map(k=>k[0]);bar.text.textContent=bar.say.textContent=text;bar.text.title=text;
   const focused=bar.keys.contains(document.activeElement);
   bar.keys.replaceChildren();for(const [label,fn] of keys)btn(label,()=>fn(),label==='Zaustavi'?'stop':'',bar.keys);
   if(focused)bar.keys.lastElementChild?.focus();
 }
 async function retry(){if(!await recorder.retry())all();}
 function unsaved(){
   const box=modal('Kraj snimke nije spremljen','zvuk13');
   el('p','Na uređaju nema dovoljno mjesta. Početak snimke je spremljen, a kraj je samo u memoriji ove kartice i nestaje kad je zatvoriš.',box);
   btn('Oslobodi mjesto',all,'primary',box);btn('Pokušaj ponovno spremiti',async()=>{if(await recorder.retry())menu();else toast('Još nema dovoljno mjesta.');},'',box);
   btn('Izvezi dio koji nije spremljen',async()=>{
     const st=recorder.status(),left=recorder.unsaved(),rows=(await ZvukSpremnik.list(st.note)).find(r=>r.id===st.id)?.parts||[];
     for(const n of new Set(left.map(q=>q.part))){
       const stored=rows.some(p=>p.n===n)?await ZvukSpremnik.bytes(st.id,n):new Uint8Array(0);
       save(await new Blob([stored,...left.filter(q=>q.part===n).map(q=>q.blob)]).arrayBuffer(),st.name,Date.now(),n);
     }
   },'',box);
   btn('Odbaci samo taj dio',async()=>{await recorder.discard();menu();},'minor warn',box);
 }

 // ----- prozor -----
 function save(buffer,name,at,n){
   const f=ZvukKontejner.dovrsi(new Uint8Array(buffer)),type=f.mime||'application/octet-stream';
   const stem=String(name||'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').trim().slice(0,60)||'Zvuk';
   download(new Blob([f.bytes],{type}),stem+' - zvuk '+new Date(at).toLocaleDateString('sv-SE')+(n===undefined?'':' ('+(n+1)+')')+(type==='audio/mp4'?'.m4a':'.webm'));
 }
 function openNote(id){const d=docs.get(id);if(!d||d.trashed){all();return;}if(d!==doc)useDoc(d);menu();}
 function row(r,parent,named,rows,busy){
   const box=el('div','',parent,'copy8 zvukRed'),live=recorder.status().id===r.id,note=docs.get(r.note);
   el('strong',named?(note?.name||r.name||'Bilješka bez naziva'):when(r.at),box,'name8');
   el('small',(named?when(r.at)+' · ':'')+clock(length(r))+' · '+mb(r.bytes)+(r.state==='prekinuta'?' · prekinuta, spašena':'')+(named&&!note?' · bilješka nije na uređaju':named&&note.trashed?' · bilješka je u košu':''),box);
   if(live||busy&&r.state==='snima'){el('small',live?'Snima se.':'Snima se u drugoj kartici. Ondje zaustavi snimanje, pa snimku možeš slušati, izvesti ili obrisati.',box);return;}
   const keys=el('div','',box,'group');
   if(!named)btn('Slušaj',()=>{close();listen(r,rows);},'',keys);
   const parts=r.parts.filter(p=>p.bytes);
   for(const [i,p] of parts.entries())btn(parts.length>1?'Izvezi '+(i+1)+'. dio':'Izvezi',async()=>{try{save(await ZvukSpremnik.bytes(r.id,p.n),note?.name||r.name,p.start,parts.length>1?i:undefined);}catch{toast('Izvoz nije uspio.');}},'',keys);
   btn('Obriši zvuk',()=>{
     keys.replaceChildren();el('small','Zvuk se briše trajno. Bilješke i kontrolne kopije ostaju.',keys);
     // Snimka pripada radu: ne briše se dok rad drži druga kartica.
     const free=fn=>note?Kartice13.whenFree(note,fn):fn();
     btn('Obriši',()=>free(async()=>{
       if(listening?.rec.id===r.id)stopListening();
       try{await ZvukSpremnik.remove(r.id);toast('Zvuk je obrisan. Oslobođeno '+mb(r.bytes)+'.',true);}catch{toast('Brisanje nije uspjelo.');}
       if(recorder.status().full)recorder.retry();
       if(named)all();else menu();
     }),'warn',keys).focus();
     btn('Odustani',()=>named?all():menu(),'minor',keys);
   },'minor',keys);
 }
 async function menu(){
   const box=modal('Zvuk uz bilješku','zvuk13'),st=recorder.status(),note=doc===sample?null:doc;
   const status=el('p','',box);status.setAttribute('role','status');
   const top=el('div','',box,'zvukVrh');
   if(st.phase!=='mir')status.textContent=st.note===note?.id?'Snimanje traje. Zaustavi ga na traci iznad.':'Snima se uz „'+st.name+'”. Zaustavi ga na traci iznad pa možeš snimati ovdje.';
   else if(!possible())status.textContent='Ovaj preglednik ne može snimati zvuk. Otvori Studio na sigurnoj (https) adresi u novijem pregledniku.';
   else{
     status.textContent=errorText||'Snimi predavanje dok pišeš ili crtaš.';errorText='';
     btn('Počni snimati',()=>flag()?go():notice(),'primary',top);
   }
   el('small',LOCKED,box);
   const list=el('div','',box,'zvukPopis');
   el('small',NO_EXPORT,box);
   const foot=btn('Sav zvuk na uređaju',all,'minor',box);
   function notice(){
     top.replaceChildren();
     el('strong','Prije prvog snimanja',top);
     el('p','Za snimanje predavanja treba ti dopuštenje predavača. Pitaj ga prije nego počneš, a pravila provjeri na svom fakultetu.',top);
     btn('Imam dopuštenje, počni snimati',go,'primary',top).focus();btn('Odustani',menu,'minor',top);
   }
   async function go(){
     for(const b of top.querySelectorAll('button'))b.disabled=true;
     if(await begin())close();else if(dialog.open&&dialog.dataset.page==='zvuk13')menu();
   }
   try{
     const rows=note?await ZvukSpremnik.list(note.id):[],busy=await elsewhere();
     if(!list.isConnected)return;
     for(const r of rows)if(r.bytes||r.id===st.id)row(r,list,false,rows.filter(x=>x.bytes&&x.id!==st.id),busy);
     if(rows.length>1)foot.textContent='Sav zvuk na uređaju (uz ovu bilješku '+mb(rows.reduce((n,r)=>n+r.bytes,0))+')';
   }catch{el('small','Snimke se nisu mogle pročitati. Zatvori ostale kartice Studija pa pokušaj ponovno.',list);}
 }
 async function all(){
   const box=modal('Sav zvuk na uređaju','zvuk13'),info=el('p','Računam…',box),list=el('div','',box,'zvukPopis');
   el('small','Brisanjem zvuka bilješka ostaje nepromijenjena.',box);btn('Zvuk uz ovu bilješku',menu,'minor',box);
   try{
     const rows=(await ZvukSpremnik.list()).filter(r=>r.bytes),room=await free(),busy=await elsewhere();
     if(!info.isConnected)return;
     info.textContent=rows.length?'Zvuk zauzima '+mb(rows.reduce((n,r)=>n+r.bytes,0))+'.'+(room===null?'':' Slobodno je još oko '+mb(room)+'.'):'Na uređaju nema snimljenog zvuka.';
     for(const r of rows.sort((a,b)=>b.bytes-a.bytes))row(r,list,true,rows,busy);
   }catch{info.textContent='Snimke se nisu mogle pročitati. Zatvori ostale kartice Studija pa pokušaj ponovno.';}
 }

 // ----- slušanje: traka na mjestu povijesti -----
 // recs: sve snimke bilješke, jer dodir na riječ smije prijeći na drugu. from: {part, t} za skok odmah pri otvaranju.
 function listen(rec,recs=[rec],from=null){
   stopListening();if(playing)pause();if(review)toEdit();
   const root=document.createElement('div');root.id='zvukPlayer';root.setAttribute('role','region');root.setAttribute('aria-label','Slušanje snimke');
   const svirac=ZvukSvirac.create(rec,update);
   listening={rec,svirac,root,veza:null};player=svirac;
   const keys=el('div','',root,'zvukTipke');
   const step=(name,ms)=>{const b=btn(name,()=>svirac.seek(svirac.state.position+ms),'',keys);b.setAttribute('aria-label',ms<0?'Natrag 10 sekundi':'Naprijed 10 sekundi');return b;};
   step('−10',-10000);
   const play=btn('',()=>svirac.state.playing?svirac.pause():svirac.play(),'zvukPlay',keys);
   step('+10',10000);
   const track=el('div','',root,'zvukStaza'),seek=el('input','',track);seek.type='range';seek.min=0;seek.step=1000;seek.setAttribute('aria-label','Položaj u snimci');
   seek.oninput=()=>svirac.seek(+seek.value);
   const time=el('span','',root,'zvukVrijeme'),end=el('div','',root,'zvukTipke');
   const speeds=[1,1.25,1.5,2,.75];
   const speed=btn('1×',()=>{const v=speeds[(speeds.indexOf(svirac.state.rate)+1)%speeds.length];svirac.rate(v);},'',end);
   const shut=btn('',()=>stopListening(),'',end);shut.append(iconEl('close'));shut.setAttribute('aria-label','Zatvori slušanje');
   const say=el('small','',root);say.setAttribute('role','status');
   listening.say=say;
   let shown=null;
   function update(){
     const s=svirac.state;
     listening?.veza?.update();
     if(shown!==s.playing){shown=s.playing;play.replaceChildren(iconEl(s.playing?'pause':'play'));play.setAttribute('aria-label',s.playing?'Pauziraj snimku':'Slušaj snimku');}
     seek.max=Math.round(s.total);seek.value=Math.round(s.position);seek.setAttribute('aria-valuetext',clock(s.position)+' od '+clock(s.total));
     time.textContent=clock(s.position)+' / '+clock(s.total);
     speed.textContent=String(s.rate).replace('.',',')+'×';speed.setAttribute('aria-label','Brzina slušanja '+speed.textContent);
     if(s.error)say.textContent=s.error==='gesture'?'Dodirni gumb za slušanje još jednom.':s.error==='seek'?'Preglednik nije mogao skočiti na to mjesto.':'Ovaj preglednik ne može svirati snimku. Izvezi je i otvori drugdje.';
   }
   document.getElementById('player').before(root);document.body.classList.add('zvukSlusa');
   const open=listening,jump=(part,t)=>svirac.playPart(svirac.parts.indexOf(rec.parts[part]),t);
   listening.veza=ZvukVeza.start({recs,rec,svirac,root,close:()=>stopListening(),say:t=>{say.textContent=t;},
     play:(id,part,t)=>{if(id===rec.id)jump(part,t);else listen(recs.find(r=>r.id===id),recs,{part,t});}});
   say.textContent='Dodirni riječ ili potez i poslušaj što se tada govorilo. Za pisanje zatvori slušanje.';
   if(from)jump(from.part,from.t);
   update();svirac.prepare(0).then(()=>{if(listening===open){open.veza.marks();update();}},()=>{});play.focus({preventScroll:true});
 }
 function stopListening(){
   if(!listening)return;
   listening.veza?.stop();listening.svirac.destroy();listening.root.remove();listening=player=null;document.body.classList.remove('zvukSlusa');
 }
 Dijalog.prijeOtvaranja(()=>{if(player?.state.playing)player.pause();});
 Kuke.omotaj('useDoc',original=>function(d){if(listening&&listening.rec.note!==d?.id)stopListening();const out=original.apply(this,arguments);draw();return out;});

 document.addEventListener('visibilitychange',()=>{if(document.hidden)recorder.flush();else{recorder.tick();keepAwake();}});
 addEventListener('pagehide',()=>recorder.flush());
 // U stanci je obično sve u bazi; dok nije (puna pohrana, zadnji komad u upisu), zatvaranje kartice bi ga izgubilo.
 addEventListener('beforeunload',e=>{if(ACTIVE.includes(phase)&&(phase!=='stanka'||recorder.status().memory)){e.preventDefault();e.returnValue='';}});

 // Nakon pada ili zatvaranja: zvuk je već u bazi, treba samo reći da je tu.
 // Brava se drži dok spašavanje traje: inače bi snimka započeta u međuvremenu u drugoj kartici bila proglašena prekinutom.
 function recover(){return recovering||=rescue().finally(()=>{recovering=null;});}
 async function rescue(){
   if(phase!=='mir'||unlock||!await lock())return;// druga kartica snima ili upravo spašava
   let rows;try{rows=await ZvukSpremnik.recover();}finally{unlock?.();unlock=null;}
   if(!rows.length)return;
   const r=rows[0],name=docs.get(r.note)?.name||r.name;
   rescued={note:r.note,text:'Snimanje je bilo prekinuto. Spašeno je '+clock(length(r))+' zvuka'+(name?' uz „'+name+'”':'')+'.'};draw();
 }
 async function removeNote(id){
   if(recorder.status().note===id)await recorder.discard();
   if(listening?.rec.note===id)stopListening();
   await ZvukSpremnik.removeNote(id);
 }
 async function wipe(){await recorder.discard();stopListening();await ZvukSpremnik.close();}
 return {menu,all,listen,stopListening,recover,removeNote,wipe,recorder,get listening(){return listening;},clock};
})();
function zvuk13(){return Zvuk13.menu();}
function sviZvuk13(){return Zvuk13.all();}
function zvukOporavi13(){return Zvuk13.recover();}
function zvukBrisi13(id){return Zvuk13.removeNote(id);}
function zvukOcisti13(){return Zvuk13.wipe();}
