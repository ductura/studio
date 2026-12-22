// Velik uvoz bez blokiranja sučelja (P-021). Čitanje, JSON.parse, SHA-256 otisak i lanac
// promjena rade u Web Workeru (Blob URL, pa isto u samostalnom HTML-u i u PWA).
// Potezi se vraćaju u dijelovima, pa glavna nit nikad ne prima jednu golemu poruku.
// Provjera poteza (Ink.validate) ide na glavnoj niti po dijelovima uz predah.
// Gdje Worker nije moguć, isti se posao radi na glavnoj niti, ali provjera ostaje u dijelovima.
// Isti Worker slaže i kopiju cijele bilježnice (sealer): zapis po zapis, s javljenim napretkom i mogućnošću prekida.
import { digest } from './jezgra.js';
export const Radnik13=(()=>{
 // Izvršava se unutar Workera: nema pristupa ničemu izvan ove funkcije.
 function workerMain(){
   const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
   const digest=async s=>crypto?.subtle?hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))):null;
   // Isti postupak kao proof7 u connect.js.
   async function proof(data,step=()=>{}){
     const events=[];
     for(const key of ['edits','strokes','board','audit','links','mentoring'])for(const [i,e] of (data[key]||[]).entries())events.push([e.at,key,i,e]);
     for(const [j,r] of (data.retakes||[]).entries())for(const [i,s] of r.steps.entries())events.push([s.at,'retake',j,i,s]);
     events.sort((a,b)=>a[0]-b[0]);
     const sum=await digest(JSON.stringify(data));if(!sum)return null;
     let head='ductura/1';const checkpoints=[];
     for(let i=0;i<events.length;i+=64){head=await digest(head+'\n'+JSON.stringify(events.slice(i,i+64)));checkpoints.push(head);step(i/events.length);}
     return {format:'ductura-chain-1',count:events.length,checkpoints,root:await digest(head+'\n'+sum)};
   }
   async function check(entry){
     const out={sha:null,proofOk:null};
     const data=entry?.data;
     if(!data||typeof data!=='object')return out;
     if(entry.sha256||entry.proof)out.sha=await digest(JSON.stringify(data));
     if(entry.proof){
       const cur=await proof(data);
       out.proofOk=!!cur&&cur.root===entry.proof.root&&cur.format===entry.proof.format&&cur.count===entry.proof.count&&JSON.stringify(cur.checkpoints)===JSON.stringify(entry.proof.checkpoints);
     }
     return out;
   }
   // Kopija bilježnice. Retci su isti kao JSON.stringify na glavnoj niti (bilj13.js build).
   const rows=[];let note=null;
   async function seal(m){
     if(m.t==='note'){note=m.data;return;}
     if(m.t==='strokes'){for(const s of m.list)note.strokes.push(s);return;}
     if(m.t==='seal'){
       const data=note;note=null;
       const sha256=await digest(JSON.stringify(data));let at=0;
       if(!sha256)return postMessage({t:'error',message:'crypto'});
       const chain=await proof(data,p=>{if(p-at>=.05){at=p;postMessage({t:'progress',p});}});
       const row=JSON.stringify({format:'ductura-note-3',data,sha256,proof:chain,meta:m.meta});
       if(row.length>m.part)return postMessage({t:'error',message:'limit'});
       rows.push(row);postMessage({t:'sealed'});return;
     }
     const groups=[];let group=[],size=0;
     for(const r of rows){if(size+r.length>m.part&&group.length){groups.push(group);group=[];size=0;}group.push(r);size+=r.length;}
     if(group.length)groups.push(group);
     const files=groups.map((g,i)=>new TextEncoder().encode('{"format":"'+m.format+'","exportedAt":'+JSON.stringify(m.at)+',"part":'+(i+1)+',"parts":'+groups.length+
       (i===0?',"settings":'+JSON.stringify(m.settings)+',"dirs":'+JSON.stringify(m.dirs):'')+',"notes":['+g.join(',')+']}'));
     postMessage({t:'files',files,count:rows.length},files.map(f=>f.buffer));
   }
   onmessage=async e=>{
     try{
       if(['note','strokes','seal','join'].includes(e.data?.t))return await seal(e.data);
       const text=typeof e.data==='string'?e.data:await e.data.text();
       const imported=JSON.parse(text);
       const entries=Array.isArray(imported?.notes)?imported.notes:[imported];
       const checks=[],lists=[];
       for(const entry of entries){
         checks.push(await check(entry));
         const list=Array.isArray(entry?.data?.strokes)?entry.data.strokes:null;
         lists.push(list);
         if(list)entry.data.strokes=[];
       }
       postMessage({t:'head',imported,checks,total:lists.reduce((n,l)=>n+(l?l.length:0),0)});
       for(let i=0;i<lists.length;i++){
         const list=lists[i];if(!list)continue;
         for(let a=0;a<list.length;a+=300)postMessage({t:'strokes',i,list:list.slice(a,a+300)});
       }
       postMessage({t:'end'});
     }catch(err){postMessage({t:'error',message:String(err&&err.message||err)});}
   };
 }
 let url=null;
 function make(){
   if(typeof Worker==='undefined'||typeof Blob==='undefined'||!globalThis.URL?.createObjectURL)throw Error('nema');
   url??=URL.createObjectURL(new Blob(['('+workerMain.toString()+')()'],{type:'text/javascript'}));
   return new Worker(url);
 }
 const yieldNow=()=>new Promise(r=>setTimeout(r,0));
 const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');

 // Isti posao na glavnoj niti (rezervno rješenje).
 async function inline(source){
   const text=typeof source==='string'?source:await source.text();
   const imported=JSON.parse(text);
   const entries=Array.isArray(imported?.notes)?imported.notes:[imported];
   const checks=[];
   for(const entry of entries){
     const out={sha:null,proofOk:null},data=entry?.data;
     if(data&&typeof data==='object'){
       if(entry.sha256||entry.proof)out.sha=await digest(JSON.stringify(data));
       if(entry.proof)out.proofOk=await verifyProof(data,entry.proof);
     }
     checks.push(out);
   }
   return {imported,checks,worker:false};
 }
 // Slaganje kopije u Workeru. Zapis se šalje u dijelovima, pa glavna nit ne stoji dugo. stop() prekida sve.
 // Svako čekanje završava: odgovorom, pogreškom, prekidom ili stop(). Kvar koji stigne dok nitko ne čeka pamti se,
 // pa ga javi sljedeći korak; poruke za kvar su 'worker' (nastavi na glavnoj niti), 'limit', 'crypto' i 'stop'.
 function sealer(){
   const worker=make();let waiting=null,dead='';
   const fail=message=>{dead||=message;const w=waiting;waiting=null;w?.reject(Error(dead));};
   worker.onerror=worker.onmessageerror=()=>fail('worker');
   worker.onmessage=e=>{
     const m=e.data;
     if(m.t==='progress')return waiting?.progress?.(m.p);
     if(m.t==='error')return fail(['limit','crypto'].includes(m.message)?m.message:'worker');
     const w=waiting;waiting=null;w?.resolve(m);
   };
   const send=message=>{
     if(dead)throw Error(dead);
     try{worker.postMessage(message);}catch{fail('worker');throw Error(dead);}
   };
   const ask=(message,progress)=>new Promise((resolve,reject)=>{
     if(dead)return reject(Error(dead));
     waiting={resolve,reject,progress};
     try{send(message);}catch(e){waiting=null;reject(e);}
   });
   return {
     async note(data,meta,part,progress){
       const strokes=Array.isArray(data.strokes)?data.strokes.slice():null;
       send({t:'note',data:strokes?{...data,strokes:[]}:data});
       for(let a=0;strokes&&a<strokes.length;a+=300){
         send({t:'strokes',list:strokes.slice(a,a+300)});
         progress(.4*a/strokes.length);await yieldNow();
       }
       await ask({t:'seal',meta,part},p=>progress(.4+.6*p));
     },
     join:options=>ask({t:'join',...options}),
     stop(){fail('stop');worker.terminate();}
   };
 }
 // source: File, Blob ili string. Vraća {imported, checks:[{sha,proofOk}], worker}.
 // imported ima cijele poteze; za arhivu bilježnice (format notes) po jedan zapis u checks.
 function parse(source,progress=()=>{}){
   let worker;
   try{worker=make();}catch{return inline(source);}
   return new Promise((resolve,reject)=>{
     let head=null,got=0;
     const finish=()=>{worker.terminate();};
     worker.onerror=async()=>{finish();try{resolve(await inline(source));}catch(e){reject(e);}};
     worker.onmessage=e=>{
       const m=e.data;
       if(m.t==='head'){head=m;progress(0);}
       else if(m.t==='strokes'){
         const entries=Array.isArray(head.imported?.notes)?head.imported.notes:[head.imported];
         const entry=entries[m.i];
         for(const s of m.list)entry.data.strokes.push(s);
         got+=m.list.length;progress(head.total?got/head.total:1);
       }else if(m.t==='end'){finish();progress(1);resolve({imported:head.imported,checks:head.checks,worker:true});}
       else if(m.t==='error'){finish();reject(Error('parse'));}
     };
     worker.postMessage(source);
   });
 }
 // Ink.validate po dijelovima: ista pravila, ali bez dugog zadatka. Ukupan broj točaka kao u Ink.validate.
 async function validateInk(d,slice=250){
   if(!d||typeof d.name!=='string'||!Array.isArray(d.strokes)||d.strokes.length>50000)throw Error('format');
   await Ucitavanje.zaDokument(d);
   let points=0;
   for(const s of d.strokes){if(!Array.isArray(s?.p))throw Error('stroke');points+=s.p.length;if(points>1200000)throw Error('point');}
   for(let i=0;i<d.strokes.length;i+=slice){
     Ink.validate({name:d.name,strokes:d.strokes.slice(i,i+slice)});
     if(i+slice<d.strokes.length)await yieldNow();
   }
   return true;
 }
 return {parse,sealer,validateInk,inline,yieldNow};
})();
