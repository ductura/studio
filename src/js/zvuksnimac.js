'use strict';
// Zvuk uz bilješke (P-089): snimanje. Snimka je niz dijelova; svaki je neprekinut rad jednog MediaRecordera i ima vlastiti početak po satu
// uređaja. Novi dio počinje nakon stanke, prekida mikrofona (poziv, zaključan zaslon), skoka sata i svakih PART_MS. Zato trenutak
// u zvuku uvijek slijedi iz jednog neprekinutog odsječka, a praznine se ne moraju pogađati.
//   start: početak; end: zadnji primljeni komad; sure: dokle je zvuk sigurno neprekinut (komadi su stizali na vrijeme).
// Okolina (env) je izdvojena radi testova: sat, mikrofon, snimač i pohrana.
const ZvukSnimac=(()=>{
 const SLICE=3000,PART_MS=20*60000,LATE=SLICE*4,JUMP=1000,RESERVE=25e6,RAM=60e6;
 function create(env){
   const {now,mono,store}=env;
   let s=null;// tekuća snimka
   const emit=()=>env.onchange?.(status());
   const uid=()=>crypto.randomUUID?.()||now()+'-'+Math.random();
   // faza: 'trazi' (čeka dopuštenje), 'snima', 'stanka', 'prekid' (mikrofon ne radi), 'zavrsava', 'nespremljeno'
   function status(){
     if(!s)return {phase:'mir'};
     const live=s.part&&s.phase==='snima'?mono()-s.part.mono:0;
     return {phase:s.phase,id:s.rec.id,note:s.rec.note,name:s.rec.name,ms:s.done+live,full:s.full,queued:s.queue.reduce((n,q)=>n+q.blob.size,0),memory:!!(s.queue.length||s.part||s.closing),bytes:s.bytes};
   }
   function row(p){return {rec:p.rec,n:p.n,start:p.start,sure:p.sure,end:p.end,bytes:p.bytes,count:p.count,mime:p.mime};}

   function openPart(){
     const type=env.mime(),recorder=new env.Recorder(s.stream,{...(type?{mimeType:type}:{}),audioBitsPerSecond:48000});
     const at=now(),m=mono();
     const p={rec:s.rec.id,n:s.parts++,start:at,sure:at,end:at,mono:m,seen:m,bytes:0,count:0,stored:0,mime:recorder.mimeType||type,late:false,recorder};
     p.stopped=new Promise(r=>{p.onstop=r;});
     recorder.onstart=()=>{if(!p.count){p.start=p.sure=p.end=now();p.mono=p.seen=mono();}};
     recorder.ondataavailable=e=>chunk(p,e.data);
     recorder.onstop=()=>p.onstop();
     recorder.onerror=()=>{if(s?.part===p)interrupt(false);};
     recorder.start(SLICE);
     s.part=p;s.phase='snima';
   }
   function chunk(p,blob){
     if(!s||s.rec.id!==p.rec)return;
     const m=mono(),wall=now(),jump=Math.abs((wall-m)-(p.start-p.mono))>JUMP;
     if(jump||m-p.seen>LATE)p.late=true;
     if(!jump)p.end=p.start+m-p.mono;
     if(!p.late)p.sure=p.end;
     p.seen=m;
     if(blob?.size){s.queue.push({p,n:p.count++,blob,sure:p.sure,end:p.end});drain();}
     if(s.part===p&&s.phase==='snima'&&(p.late||m-p.mono>=PART_MS))roll();
   }
   // Zaustavlja dio; zadnji komad stiže prije onstop. Preglednik koji onstop ne pošalje ne smije zaustaviti završetak.
   function closePart(){
     const p=s.part;if(!p)return Promise.resolve();
     s.part=null;s.done+=Math.max(0,mono()-p.mono);
     const cur=s;cur.closing++;p.stopped.then(()=>{cur.closing--;});// zadnji komad je još u snimaču
     try{if(p.recorder.state!=='inactive')p.recorder.stop();else p.onstop();}catch{p.onstop();}
     return Promise.race([p.stopped,env.wait(4000)]);
   }
   function roll(){closePart();try{openPart();}catch{interrupt(false);}emit();}

   // Red upisa: komadi idu redom, jedan po jedan. Kad nema mjesta, ostaju u memoriji i pokušava se ponovno sa svakim novim.
   function drain(){
     if(s.draining)return s.draining;
     const cur=s;
     const work=(async()=>{
       while(cur.queue.length){
         const q=cur.queue[0];
         try{
           if(cur.checked++%10===0||cur.full){const free=await env.free();if(free!==null&&free<RESERVE)throw Error('reserve');}
           const data=await q.blob.arrayBuffer();
           const part={...row(q.p),sure:q.sure,end:q.end,bytes:q.p.bytes+data.byteLength,count:q.n+1};
           await store.addChunk(part,q.n,data);
           q.p.bytes=part.bytes;cur.bytes+=data.byteLength;if(cur.queue[0]===q)cur.queue.shift();cur.full=false;
           const note=cur.doc.id;if(note!==cur.rec.note){await store.updateRec({...cur.rec,note});cur.rec.note=note;}// rad je u međuvremenu dobio novu oznaku (sukob kartica)
         }catch(e){
           if(e?.gone){lost(cur);break;}
           cur.full=true;
           if(s===cur&&cur.phase!=='nespremljeno'&&cur.phase!=='zavrsava'&&cur.queue.reduce((n,x)=>n+x.blob.size,0)>RAM)stop();
           break;
         }
       }
     })().finally(()=>{cur.draining=null;emit();});
     s.draining=work;return work;
   }

   // Snimku je obrisala druga kartica: nema se kamo spremati, pa snimanje staje i student to mora saznati.
   function lost(cur){
     cur.queue.length=0;if(s!==cur)return;
     const {note,name}=cur.rec;release();s=null;try{if(cur.part&&cur.part.recorder.state!=='inactive')cur.part.recorder.stop();}catch{}
     emit();env.ongone?.({note,name});
   }
   function release(cur=s){
     for(const t of cur?.stream?.getTracks()||[]){t.onmute=t.onunmute=t.onended=null;t.stop();}
     if(cur)cur.stream=null;
   }
   // Mikrofon je stao bez studentove radnje. auto: uređaj ga može vratiti (unmute); inače treba novi dodir.
   function interrupt(auto){
     if(!s||!['snima','prekid'].includes(s.phase))return;
     closePart();s.phase='prekid';s.auto=auto;
     if(!auto)release();
     emit();
   }
   function resumeAuto(){if(s?.phase==='prekid'&&s.auto&&s.stream){try{openPart();}catch{interrupt(false);}emit();}}
   async function microphone(){
     const cur=s;cur.phase='trazi';emit();
     let stream;
     try{stream=await env.microphone();}catch(e){if(s===cur)throw e;return false;}
     if(s!==cur||cur.phase!=='trazi'){for(const t of stream.getTracks())t.stop();return false;}
     cur.stream=stream;
     for(const t of stream.getTracks()){t.onmute=()=>interrupt(true);t.onunmute=resumeAuto;t.onended=()=>interrupt(false);}
     return true;
   }
   async function start(doc){
     if(s)throw Error('busy');
     s={doc,rec:{id:uid(),note:doc.id,name:String(doc.name||''),at:now(),state:'snima'},phase:'trazi',stream:null,part:null,parts:0,done:0,queue:[],full:false,draining:null,checked:0,bytes:0,closing:0,auto:false};
     const cur=s;
     try{
       if(!await microphone())return false;
       cur.rec.at=now();
       await store.saveRec({...cur.rec});
       if(s!==cur){await store.remove(cur.rec.id);return false;}
       if(cur.phase==='trazi')openPart();
       emit();return true;
     }catch(e){
       if(s===cur){release();s=null;emit();}
       await store.remove(cur.rec.id).catch(()=>{});
       throw e;
     }
   }
   function pause(){if(s?.phase!=='snima'&&s?.phase!=='prekid')return;closePart();release();s.phase='stanka';emit();}
   async function resume(){
     if(!s||!['stanka','prekid'].includes(s.phase))return;
     const before=s.phase,cur=s;release();
     try{if(await microphone()){openPart();emit();}}
     catch(e){if(s===cur&&cur.phase==='trazi'){cur.phase=before;cur.auto=false;emit();}throw e;}
   }
   // Završava snimku. Vraća true kad je sve u bazi; inače ostaje u fazi 'nespremljeno' dok se ne oslobodi mjesto ili ne izveze.
   async function stop(){
     if(!s||s.phase==='zavrsava')return false;
     const cur=s;
     if(cur.phase==='trazi'&&!cur.parts){release();s=null;emit();await store.remove(cur.rec.id).catch(()=>{});return true;}
     cur.phase='zavrsava';const closed=closePart();emit();
     await closed;release(cur);// u međuvremenu je snimka mogla nestati, a nova početi
     return settle(cur);
   }
   async function settle(cur){
     if(cur.draining)await cur.draining;
     if(s!==cur)return false;
     await drain();
     if(s!==cur)return false;
     if(!cur.queue.length){
       try{
         if(cur.bytes)await store.updateRec({...cur.rec,note:cur.doc.id,state:'gotova'});else await store.remove(cur.rec.id);
         s=null;emit();return true;
       }catch(e){if(e?.gone){lost(cur);return false;}cur.full=true;}
     }
     cur.phase='nespremljeno';emit();return false;
   }
   const retry=()=>!s?Promise.resolve(true):s.phase==='nespremljeno'?settle(s):drain().then(()=>!s?.full);
   // Nespremljeni ostatak (samo u memoriji) za izvoz: bajtovi zadnjeg dijela koje baza nema.
   const unsaved=()=>s?s.queue.map(q=>({part:q.p.n,n:q.n,blob:q.blob})):[];
   async function discard(){if(!s)return;const cur=s;s=null;cur.queue.length=0;try{cur.part?.recorder.stop();}catch{}for(const t of cur.stream?.getTracks()||[])t.stop();emit();await cur.draining;if(cur.bytes)await store.updateRec({...cur.rec,state:'prekinuta'}).catch(()=>{});}
   // Stranica odlazi u pozadinu ili se zatvara: traži odmah ono što snimač još drži.
   function flush(){if(s?.part)try{s.part.recorder.requestData();}catch{}}
   // Otkucaj svake sekunde: ako komadi ne stižu, zvuka nema i student to mora vidjeti.
   function tick(){
     if(!s)return;
     if(s.phase==='snima'&&s.part&&mono()-s.part.seen>LATE*1.5){
       s.stuck=!s.part.count;s.part.late=true;// i ponovno pokrenut snimač bez ijednog komada: treba novi dodir
       interrupt(s.stuck?false:!!s.stream?.getTracks().every(t=>t.readyState==='live'));}
     else if(s.phase==='prekid'&&s.auto&&s.stream?.getTracks().every(t=>t.readyState==='live'&&!t.muted)&&env.visible())resumeAuto();
     emit();
   }
   return {start,pause,resume,stop,retry,unsaved,discard,flush,tick,status};
 }
 return {create,SLICE,PART_MS,RESERVE};
})();
if(typeof module!=='undefined')module.exports=ZvukSnimac;
