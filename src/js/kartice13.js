'use strict';
// Više kartica i zatvaranje (P-010, P-012).
// Jedna kartica uređuje rad, druge ga otvaraju samo za čitanje uz gumb "Uređuj ovdje".
// Web Locks po radu; gdje ih nema (ili preglednik ne dopušta, npr. neke file:// stranice),
// isti dogovor ide preko BroadcastChannela. Spremanje jedne kartice javlja se ostalima,
// koje bez nespremljenih izmjena tiho učitaju novu verziju.
const Kartice13=(()=>{
 const me=crypto.randomUUID?.()||String(Math.random());
 const held=new Map(),lost=new Set(),turns=new Map();
 let channel=null,current='',banner=null,warn=null,lockMode=null;
 try{channel=new BroadcastChannel('ductura-studio');}catch{}
 const post=m=>{try{channel?.postMessage({...m,tab:me});}catch{}};
 const name=id=>'ductura-studio:'+id;
 const relevant=d=>d&&d.id&&(typeof sample==='undefined'||d!==sample)&&!d.demo11;
 const readOnly=d=>!!d&&lost.has(d.id);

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
   const busy=await new Promise(resolve=>{
     const on=e=>{if(e.data?.t==='zauzeto'&&e.data.id===id&&e.data.to===me){channel.removeEventListener('message',on);clearTimeout(timer);resolve(true);}};
     const timer=setTimeout(()=>{channel.removeEventListener('message',on);resolve(false);},150);
     channel.addEventListener('message',on);post({t:'pitaj',id});
   });
   if(!busy)held.set(id,{release(){}});
   return !busy;
 }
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
 function markLost(id){lost.add(id);if(typeof pending!=='undefined')pending.delete(id);refresh();}

 // Poziva useDoc: rad koji se zatvara oslobađa se, novi se zauzima.
 async function open(d){
   const id=relevant(d)?d.id:'';
   if(id===current)return;
   if(current){const freed=release(current);inTurn(current,()=>freed);}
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
   const id=current;if(!id)return;
   await inTurn(id,async()=>{
     if(current!==id||!lost.has(id))return;
     const ok=await claim(id,true);
     if(ok&&current!==id){await release(id);return;}
     if(ok)await reloadFresh(id,true);
   });
   refresh();
 }
 function saved(d){
   if(!d||!d.id)return;
   post({t:'spremljeno',id:d.id,rev:d.revision8});
 }
 async function reloadFresh(id,force=false){
   if(typeof db==='undefined'||!db)return;
   const old=docs.get(id);
   if(!force&&(!old||pending.has(id)||memory.has(id)))return;
   try{
     const tx=db.transaction(['pages','strokes13'],'readonly');
     const head=tx.objectStore('pages').get(id),segs=tx.objectStore('strokes13').getAll(Pohrana13.range(id));
     await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error);});
     if(!head.result)return;
     if(old&&Devices8.stamp(old)===head.result.revision8)return;
     if(!force&&(pending.has(id)||memory.has(id)))return;
     const fresh=Pohrana13.assemble(head.result,segs.result,Compact11.unpack);
     docs.set(id,fresh);rememberRevision8(fresh);
     await Media.load(fresh).catch(()=>{});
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
   const ro=readOnly(typeof doc!=='undefined'?doc:null)&&current===doc?.id;
   document.body.classList.toggle('citanje13',!!ro);
   banner.hidden=!ro;
   if(ro)bar(banner,'Ovaj je rad otvoren u drugoj kartici. Ovdje ga možeš samo čitati.','Uređuj ovdje',takeOver);
   const n=typeof memory!=='undefined'?memory.size:0;
   warn.hidden=!n;
   if(n)bar(warn,'Nespremljeno na uređaju: '+n+(n===1?' rad':' radova')+'. Izvezi kopiju prije zatvaranja kartice.','Izvezi kopiju',()=>{const d=docs.get([...memory][0])||doc;lockedCopy8(d);});
 }
 function unsaved(){return (typeof memory!=='undefined'&&memory.size>0)||(typeof pending!=='undefined'&&pending.size>0);}
 // Zatvaranje: pitanje samo kad stvarno ima nespremljenog.
 window.addEventListener('beforeunload',e=>{
   if(unsaved()){e.preventDefault();e.returnValue='';return '';}
 });
 // Čitanje: nikakav unos ni uređivanje teksta.
 for(const type of ['beforeinput','paste','drop','cut'])document.addEventListener(type,e=>{if(readOnly(doc)&&e.target.closest?.('[contenteditable],input,textarea')&&!e.target.closest('dialog'))e.preventDefault();},true);
 if(typeof Kuke.updateInfo==='function'){
   Kuke.omotaj('updateInfo',original=>function(){const out=original.apply(this,arguments);try{refresh();}catch{}return out;});
 }
 if(typeof Kuke.useDoc==='function'){
   Kuke.omotaj('useDoc',original=>function(d){const out=original.apply(this,arguments);try{open(d);}catch{}return out;});
 }
 return {open,readOnly,saved,takeOver,refresh,unsaved,reloadFresh,quota:d=>{if(typeof Bilj13!=='undefined')Bilj13.quota(d);else toast('Nema dovoljno prostora u pregledniku. Izvezi bilješku.');},
   get mode(){return lockMode;},lost,held};
})();
