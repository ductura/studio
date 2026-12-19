'use strict';
// Velik uvoz bez blokiranja sučelja (P-021). Čitanje, JSON.parse, SHA-256 otisak i lanac
// promjena rade u Web Workeru (Blob URL, pa isto u samostalnom HTML-u i u PWA).
// Potezi se vraćaju u dijelovima, pa glavna nit nikad ne prima jednu golemu poruku.
// Provjera poteza (Ink.validate) ide na glavnoj niti po dijelovima uz predah.
// Gdje Worker nije moguć, isti se posao radi na glavnoj niti, ali provjera ostaje u dijelovima.
const Radnik13=(()=>{
 // Izvršava se unutar Workera: nema pristupa ničemu izvan ove funkcije.
 function workerMain(){
   const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
   const digest=async s=>crypto?.subtle?hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))):null;
   // Isti postupak kao proof7 u connect.js.
   async function proof(data){
     const events=[];
     for(const key of ['edits','strokes','board','audit','links','mentoring'])for(const [i,e] of (data[key]||[]).entries())events.push([e.at,key,i,e]);
     for(const [j,r] of (data.retakes||[]).entries())for(const [i,s] of r.steps.entries())events.push([s.at,'retake',j,i,s]);
     events.sort((a,b)=>a[0]-b[0]);
     const sum=await digest(JSON.stringify(data));if(!sum)return null;
     let head='ductura/1';const checkpoints=[];
     for(let i=0;i<events.length;i+=64){head=await digest(head+'\n'+JSON.stringify(events.slice(i,i+64)));checkpoints.push(head);}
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
   onmessage=async e=>{
     try{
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
 return {parse,validateInk,inline,yieldNow};
})();
if(typeof module!=='undefined')module.exports=Radnik13;
