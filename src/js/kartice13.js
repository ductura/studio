'use strict';
// Više kartica i zatvaranje (P-010, P-012).
// Jedna kartica uređuje rad, druge ga otvaraju samo za čitanje uz gumb "Uređuj ovdje".
// Web Locks po radu; gdje ih nema (ili preglednik ne dopušta, npr. neke file:// stranice),
// isti dogovor ide preko BroadcastChannela. Spremanje jedne kartice javlja se ostalima,
// koje bez nespremljenih izmjena tiho učitaju novu verziju.
// Rad koji je ovdje samo za čitanje je zamrznut (Object.freeze): svaka izmjena, odakle god dolazi, staje prije nego što
// promijeni memoriju, a pogreška se pretvara u poruku. Ako izmjena ipak stigne do spremanja, commit8 je sprema kao varijantu.
const Kartice13=(()=>{
 const me=crypto.randomUUID?.()||String(Math.random());
 const held=new Map(),lost=new Set(),turns=new Map();
 let channel=null,current='',banner=null,warn=null,lockMode=null;
 try{channel=new BroadcastChannel('ductura-studio');}catch{}
 const post=m=>{try{channel?.postMessage({...m,tab:me});}catch{}};
 const name=id=>'ductura-studio:'+id;
 const relevant=d=>d&&d.id&&(typeof sample==='undefined'||d!==sample)&&!d.demo11;
 const readOnly=d=>!!d&&lost.has(d.id);
 const LISTS=['strokes','edits','board'],waits=[];
 // Dijalozi koji ne prikazuju otvoreni rad: u njima nema trake, a preuzimanje rada ih ne zatvara.
 const GENERAL=['','home11','shelf','studios','examples','templates','keys13','about13','privatnost12','start13','kopija13','karantena13','prostor13','plan10'];
 const page=()=>dialog.open?dialog.dataset.page||'':null;
 let asked=null,late='';

 // ----- zamrznut rad -----
 const frozen=d=>!!d&&Object.isFrozen(d);
 const deep=v=>{if(v&&typeof v==='object'&&!ArrayBuffer.isView(v)&&!Object.isFrozen(v)){Object.freeze(v);Object.values(v).forEach(deep);}};
 function freeze(d){
   for(const [k,v] of Object.entries(d))if(LISTS.includes(k)&&v)Object.freeze(v);else deep(v);
   Object.freeze(d);
 }
 // Zamrznut objekt se ne može odmrznuti, pa ga zamjenjuje kopija. Potezi ostaju isti objekti (slike i stanje pohrane vrijede).
 function thaw(d){
   const c={};
   for(const [k,v] of Object.entries(d))c[k]=LISTS.includes(k)&&Array.isArray(v)?[...v]:structuredClone(v);
   const st=Pohrana13.state.get(d);if(st)Pohrana13.state.set(c,st);
   if(saved8.has(d))rememberRevision8(c);
   return c;
 }
 // Obavijest je iza otvorenog dijaloga, pa se premješta u njega. Traka s gumbom za preuzimanje pokaže se i u općem dijalogu.
 function say(d){
   toast('Rad je otvoren u drugoj kartici. Uređuj ovdje.');
   if(dialog.open){dialog.append($('toast'));if(d===doc){asked=page();refresh();}}
 }
 // Za ulaze koji prije izmjene rada mijenjaju prikaz: odbija ako je neki od radova samo za čitanje.
 function refuse(...ds){const d=ds.find(frozen);if(d)say(d);return !!d;}
 const SHUT=/read.?only|extensible|(cannot|can't|unable to) (delete|define|redefine)/i;
 function caught(e,error){
   if(!(error instanceof TypeError)||!SHUT.test(error.message)||!frozen(doc))return;
   e.preventDefault();e.stopImmediatePropagation();say(doc);
 }
 window.addEventListener('error',e=>caught(e,e.error),true);
 window.addEventListener('unhandledrejection',e=>caught(e,e.reason),true);

 async function viaLocks(id,steal){
   return new Promise(resolve=>{
     let answered=false,own=null;
     const answer=v=>{if(!answered){answered=true;resolve(v);}};
     try{
       const done=navigator.locks.request(name(id),steal?{steal:true}:{ifAvailable:true},lock=>{
         if(!lock){answer(false);return;}
         answer(true);
         return new Promise(release=>{own={release,done:()=>done};held.set(id,own);});
       }).catch(e=>{
         // Preuzeta je brava koju ova kartica više ne drži (rad je zatvoren ili zauzet iznova): to nije gubitak rada.
         if(e?.name==='AbortError'&&own&&held.get(id)===own){held.delete(id);markLost(id);}
         answer(false);
       });
     }catch(e){answer(null);}
   }).then(v=>{if(v!==null)lockMode='locks';return v;});
 }
 async function viaChannel(id,steal){
   if(!channel)return true;
   if(steal){post({t:'preuzmi',id});held.set(id,{release(){}});return true;}
   const busy=await ask('pitaj',id,'zauzeto',150);
   if(!busy)held.set(id,{release(){}});
   return !busy;
 }
 // Pitanje ostalim karticama; false ako nijedna ne odgovori na vrijeme (nema je, zaleđena je ili se srušila).
 function ask(t,id,answer,ms){
   if(!channel)return Promise.resolve(false);
   return new Promise(resolve=>{
     const end=v=>{channel.removeEventListener('message',on);clearTimeout(timer);resolve(v);};
     const on=e=>{if(e.data?.t===answer&&e.data.id===id&&e.data.to===me)end(true);};
     const timer=setTimeout(()=>end(false),ms);
     channel.addEventListener('message',on);post({t,id});
   });
 }
 // Drži li rad druga kartica? Vrijedi i za rad koji ovdje nije otvoren (popis projekata, koš).
 async function busy(d){
   await turns.get(d.id);
   if(held.has(d.id))return false;
   if(lost.has(d.id))return true;
   if(typeof navigator!=='undefined'&&navigator.locks&&lockMode!=='kanal')try{return (await navigator.locks.query()).held.some(x=>x.name===name(d.id));}catch{}
   return ask('pitaj',d.id,'zauzeto',150);
 }
 async function whenFree(d,fn){if(!held.has(d.id)&&await busy(d)){say(d);return false;}return fn();}
 async function claim(id,steal=false){
   let ok=null;
   if(typeof navigator!=='undefined'&&navigator.locks&&lockMode!=='kanal')ok=await viaLocks(id,steal);
   if(ok===null){lockMode='kanal';ok=await viaChannel(id,steal);}
   if(ok)lost.delete(id);
   return ok;
 }
 function release(id){
   const h=held.get(id);if(h){held.delete(id);try{h.release();}catch{}}
   lost.delete(id);
   return h?.done?.();
 }
 // Zauzimanje i oslobađanje istog rada idu jedno za drugim. Brava se oslobađa tek kad to preglednik potvrdi, pa bi brzo
 // otvaranje A, B, A inače naišlo na vlastitu bravu i rad bi ostao samo za čitanje, kao da je otvoren u drugoj kartici.
 function inTurn(id,step){
   const run=Promise.resolve(turns.get(id)).then(step).catch(()=>{});
   turns.set(id,run);run.then(()=>{if(turns.get(id)===run)turns.delete(id);});
   return run;
 }
 // Prije predaje: potez u tijeku, riječ i izmjene studija idu u spremanje; done se zove kad je rad zapisan.
 function flush(id,done){
   finish(null);if(document.activeElement===editor)editor.blur();
   if(['pro10','rev10'].includes(page()))endShow8();
   waits.push({id,done});settle();
 }
 function settle(){for(const w of waits.slice())if(!pending.has(w.id)){waits.splice(waits.indexOf(w),1);w.done();}}
 // Brava je preuzeta bez dogovora: ono što još nije spremljeno commit8 sprema kao varijantu i ona ostaje otvorena.
 function markLost(id){
   if(current!==id)return;
   lost.add(id);flush(id,()=>left(id));refresh();
 }
 function left(id){
   refresh();reopen(false);
   if(current===id){toast('Rad se sada uređuje u drugoj kartici. Ovdje ga možeš samo čitati.');if(dialog.open)dialog.append($('toast'));}
 }
 // Otvoreni dijalog drži stari objekt rada: studio i platno otvaraju se ponovno, ostali se nakon preuzimanja zatvaraju.
 function reopen(taken){
   const p=page();if(p===null)return;
   if(p==='board')boardOpen();
   else if(p==='pro10')openPro10(dialog.dataset.studij,doc);
   else if(p==='rev10'||taken&&!GENERAL.includes(p))close();
 }

 // Poziva useDoc: rad koji se zatvara oslobađa se, novi se zauzima.
 async function open(d){
   const id=relevant(d)?d.id:'';
   if(id===current)return;
   if(current){
     const old=docs.get(current),freed=release(current);inTurn(current,()=>freed);
     if(frozen(old))docs.set(current,thaw(old));
   }
   current=id;refresh();
   if(!id)return;
   await inTurn(id,async()=>{
     if(current!==id||held.has(id))return;
     const ok=await claim(id);
     if(current!==id){if(ok)await release(id);return;}
     if(!ok)lost.add(id);
     refresh();
   });
 }
 async function takeOver(){
   const id=current,go=banner.querySelector('button');if(!id)return;
   if(go)go.disabled=true;
   await inTurn(id,async()=>{
     if(current!==id||!lost.has(id))return;
     // Prvo nespremljeno iz ove kartice (postaje varijanta), zatim ono iz druge: ona sprema i predaje rad, a ako ne odgovara, preuzima se.
     if(memory.has(id))storeDoc(docs.get(id),false);
     if(pending.has(id))await new Promise(ok=>flush(id,ok));
     if(current!==id)return;
     if(memory.has(id)){toast('Spremanje nije dostupno. Izvezi bilješku prije zatvaranja.');return;}
     await ask('predaj',id,'predano',1500);
     if(current!==id)return;
     const ok=await claim(id,true);
     if(ok&&current!==id){await release(id);return;}
     if(ok){await reloadFresh(id,true);refresh();reopen(true);}
   });
   if(go)go.disabled=false;
   refresh();
 }
 // Kartica je bila zaleđena (povratak iz povijesti preglednika, uspavan mobitel): brava možda više ne vrijedi, pa se traži iznova.
 function again(){
   const id=current;if(!id)return;
   inTurn(id,async()=>{
     const own=held.get(id);if(!own||current!==id)return;
     held.delete(id);own.release();await own.done?.();
     const ok=await claim(id);
     if(current!==id){if(ok)await release(id);}
     else if(ok)await reloadFresh(id);
     else markLost(id);
   });
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)again();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lockMode==='kanal')again();});
 function saved(d){
   if(!d||!d.id)return;
   post({t:'spremljeno',id:d.id,rev:d.revision8});
 }
 async function reloadFresh(id,force=false){
   if(typeof db==='undefined'||!db)return;
   const old=docs.get(id);
   if(!force&&(!old||pending.has(id)||memory.has(id)))return;
   // Pregled u dijalogu (studio, platno, reprodukcija) ne prekida se zbog svakog spremanja druge kartice.
   if(!force&&frozen(old)&&dialog.open&&!GENERAL.includes(page())){late=id;return;}
   let fresh=null;
   try{
     const tx=db.transaction(['pages','strokes13'],'readonly');
     const head=tx.objectStore('pages').get(id),segs=tx.objectStore('strokes13').getAll(Pohrana13.range(id));
     await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error);});
     if(!force&&(!head.result||Devices8.stamp(old)===head.result.revision8))return;
     if(!force&&(pending.has(id)||memory.has(id)))return;
     if(head.result&&Devices8.stamp(old)!==head.result.revision8){
       fresh=Pohrana13.assemble(head.result,segs.result,Compact11.unpack);rememberRevision8(fresh);
       await Media.load(fresh).catch(()=>{});
     }
   }catch{}
   if(!fresh&&force&&old)fresh=thaw(old);
   if(!fresh||docs.get(id)!==old||!force&&(pending.has(id)||memory.has(id)))return;
   try{
     docs.set(id,fresh);
     if(doc===old&&!draft){
       useDoc(fresh);
     }
     if(dialog.open&&dialog.dataset.page==='shelf'&&typeof refreshShelf==='function')refreshShelf();
     refresh();
   }catch{}
 }
 if(channel)channel.onmessage=e=>{
   const m=e.data;if(!m||m.tab===me)return;
   if(m.t==='pitaj'&&held.has(m.id)&&!lost.has(m.id)&&lockMode==='kanal')post({t:'zauzeto',id:m.id,to:m.tab});
   else if(m.t==='preuzmi'&&lockMode==='kanal'&&held.has(m.id)){held.delete(m.id);markLost(m.id);}
   else if(m.t==='predaj'&&held.has(m.id)&&current===m.id)flush(m.id,()=>{
     if(current===m.id){release(m.id);lost.add(m.id);left(m.id);}
     post({t:'predano',id:m.id,to:m.tab});
   });
   else if(m.t==='spremljeno')reloadFresh(m.id);
 };

 // ----- sučelje -----
 function ensure(){
   if(banner)return;
   banner=document.createElement('div');banner.id='kartica13';banner.className='traka13';banner.setAttribute('role','status');banner.hidden=true;
   warn=document.createElement('div');warn.id='nespremljeno13';warn.className='traka13 traka13--upozorenje';warn.setAttribute('role','status');warn.hidden=true;
   document.body.append(banner,warn);
 }
 function bar(node,text,label,fn){
   node.replaceChildren();
   const span=document.createElement('span');span.textContent=text;node.append(span);
   if(label){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;node.append(b);}
 }
 function refresh(){
   ensure();
   settle();
   const ro=!!current&&readOnly(doc)&&current===doc.id,p=page();
   if(ro&&!frozen(doc)&&docs.get(current)===doc&&!draft&&!pending.has(current)&&!memory.has(current)&&!waits.length)freeze(doc);
   document.body.classList.toggle('citanje13',ro);
   if(typeof editor!=='undefined'&&(editor.contentEditable==='false')!==ro)editor.contentEditable=ro?'false':'true';
   const inside=ro&&p!==null&&(!GENERAL.includes(p)||asked===p);
   if(inside!==(banner.parentNode===dialog))if(inside)dialog.querySelector('.dialogHead').after(banner);else document.body.append(banner);
   banner.hidden=!ro;
   if(ro&&!banner.childNodes.length)bar(banner,'Ovaj je rad otvoren u drugoj kartici. Ovdje ga možeš samo čitati.','Uređuj ovdje',takeOver);
   const n=typeof memory!=='undefined'?memory.size:0;
   warn.hidden=!n;
   if(n)bar(warn,'Nespremljeno na uređaju: '+n+(n===1?' rad':' radova')+'. Izvezi kopiju prije zatvaranja kartice.','Izvezi kopiju',()=>{const d=docs.get([...memory][0])||doc;lockedCopy8(d);});
 }
 function unsaved(){return (typeof memory!=='undefined'&&memory.size>0)||(typeof pending!=='undefined'&&pending.size>0);}
 // Zatvaranje: pitanje samo kad stvarno ima nespremljenog.
 window.addEventListener('beforeunload',e=>{
   if(unsaved()){e.preventDefault();e.returnValue='';return '';}
 });
 Dijalog.prijeOtvaranja(()=>{asked=null;queueMicrotask(refresh);});
 dialog.addEventListener('close',()=>{
   if(dialog.open)return;
   document.body.append($('toast'));refresh();
   if(late){const id=late;late='';reloadFresh(id);}
 });
 // Čitanje: nikakav unos ni uređivanje teksta.
 for(const type of ['beforeinput','paste','drop','cut'])document.addEventListener(type,e=>{if(readOnly(doc)&&e.target.closest?.('[contenteditable],input,textarea')&&!e.target.closest('dialog'))e.preventDefault();},true);
 if(typeof Kuke.updateInfo==='function'){
   Kuke.omotaj('updateInfo',original=>function(){const out=original.apply(this,arguments);try{refresh();}catch{}return out;});
 }
 if(typeof Kuke.useDoc==='function'){
   Kuke.omotaj('useDoc',original=>function(d){const out=original.apply(this,arguments);try{open(d);}catch{}return out;});
 }
 return {open,readOnly,frozen,refuse,busy,whenFree,saved,takeOver,refresh,unsaved,reloadFresh,quota:d=>{if(typeof Bilj13!=='undefined')Bilj13.quota(d);else toast('Nema dovoljno prostora u pregledniku. Izvezi bilješku.');},
   get mode(){return lockMode;},lost,held};
})();
