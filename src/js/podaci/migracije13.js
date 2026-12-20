// Okvir za migracije zapisa rada (P-008). Zapis nosi schemaVersion; zapis bez te oznake
// je Studio 11 (verzija 11). Koraci su čisti i idempotentni: primaju rad i vraćaju rad,
// nikad ne mijenjaju sadržaj koji ulazi u otisak (Papers.pack). Izvorni zapis ostaje u
// pohrani (store backup13) dok nova verzija nije potvrđena ponovnim čitanjem.
import { Pohrana13 } from './pohrana13.js';
import { Papers } from './papers.js';
import { Compact11 } from './compact11.js';
import { digest } from './jezgra.js';
import { toast } from '../ljuska/dijalog.js';
export const Migracije13=(()=>{
 const CURRENT=12;
 const steps=[
   // 11 -> 12: oznaka verzije i obavezna polja. Potezi, tekst i ploča ostaju bajt po bajt isti.
   {from:11,to:12,name:'stari zapis u novi oblik',run(d){
     if(!Array.isArray(d.edits))d.edits=[];
     if(typeof d.body!=='string')d.body='';
     return d;
   }}
 ];
 const version=d=>Number.isInteger(d?.schemaVersion)?d.schemaVersion:11;
 const needs=d=>version(d)<CURRENT;
 // Vraća {doc, from, to, applied}. Pri pogrešci baca Error('migracija'), a ulazni rad ostaje netaknut.
 function run(input,list=steps,target=CURRENT){
   if(version(input)>target)throw Error('novije');
   let d={...input},v=version(d);// plitka kopija: koraci zamjenjuju vrijednosti, ne mijenjaju ugniježđene
   const applied=[];
   while(v<target){
     const step=list.find(x=>x.from===v);
     if(!step)throw Error('migracija');
     try{d=step.run(d)||d;}catch{throw Error('migracija');}
     v=step.to;d.schemaVersion=v;applied.push(step.name);
   }
   return {doc:d,from:version(input),to:v,applied};
 }
 // Sažetak za usporedbu prije i poslije: broj događaja i otisak sadržaja.
 async function fingerprint(d){
   const text=JSON.stringify(Papers.pack(d));
   return {events:d.strokes.length+(d.edits?.length||0)+(d.board?.length||0)+(d.audit?.length||0),hash:await digest(text)};
 }
 const same=(a,b)=>a.events===b.events&&a.hash===b.hash;
 
 // ----- pohrana: kontrolna kopija izvornog zapisa i potvrda -----
 const expected=new Map();
 function backup(db,raw,segs,before){
   return new Promise((resolve,reject)=>{
     const tx=db.transaction('backup13','readwrite');
     tx.objectStore('backup13').put({id:raw.id,at:Date.now(),raw,segs,before});
     tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
   });
 }
 function expect(d){expected.set(d.id,null);}
 // Nakon uspjeha zapisa: ponovno pročitaj iz baze, usporedi s otiskom prije migracije i tek tada obriši kopiju.
 async function confirm(d){
   if(!expected.has(d.id)||typeof db==='undefined'||!db)return;
   const id=d.id;
   try{
     const tx=db.transaction(['pages','strokes13','backup13'],'readonly');
     const head=tx.objectStore('pages').get(id),segs=tx.objectStore('strokes13').getAll(Pohrana13.range(id)),kept=tx.objectStore('backup13').get(id);
     await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error);});
     if(!kept.result){expected.delete(id);return;}
     const again=Pohrana13.assemble(head.result,segs.result,Compact11.unpack);
     const after=await fingerprint(again);
     if(again.schemaVersion===CURRENT&&same(kept.result.before,after)){
       const t=db.transaction('backup13','readwrite');t.objectStore('backup13').delete(id);
       await new Promise(ok=>{t.oncomplete=ok;t.onabort=ok;});
       expected.delete(id);
     }else{expected.set(id,'razlika');toast('Migracija rada nije potvrđena. Izvorni zapis je sačuvan u Oporavku.');}
   }catch{expected.set(id,'greška');}
 }
 return {CURRENT,steps,version,needs,run,fingerprint,same,backup,expect,confirm,expected};
})();
