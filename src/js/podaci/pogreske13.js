// Lokalni zapis pogrešaka. Zadnjih 50 pogrešaka sprema se samo u localStorage ovog uređaja,
// bez sadržaja rada (bez teksta i poteza). Ništa se ne šalje: student sam kopira ili sprema izvještaj.
// Hvatanje pogrešaka uključuje main.mjs prvom naredbom, prije svih klasičnih skripti.
import { el, btn, toast } from '../ljuska/dijalog.js';
import { Kuke } from '../ljuska/kuke.js';
export const Pogreske13=(()=>{
 const KEY='ductura.studio.pogreske13';
 const MAX=50;
 const LEN={message:200,stack:600,source:80};
 const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
 // Iz adresa ostaje samo naziv datoteke; upiti i fragmenti mogu nositi podatke.
 const plain=s=>String(s??'').replace(/(?:https?|file|blob):\/\/[^\s)]*?([^\/\s)?#]*)(?:[?#][^\s)]*)?(?=[\s):]|$)/g,'$1');
 function store(){try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}}
 function read(ls=store()){
   try{const a=JSON.parse(ls?.getItem(KEY)||'[]');return Array.isArray(a)?a.slice(-MAX):[];}catch{return [];}
 }
 function write(list,ls=store()){try{ls?.setItem(KEY,JSON.stringify(list.slice(-MAX)));return true;}catch{return false;}}
 function entry(kind,message,source,line,col,stack,now=Date.now()){
   const e={t:new Date(now).toISOString(),kind:clip(kind,20),message:clip(plain(message),LEN.message)};
   const s=clip(plain(source),LEN.source);if(s)e.source=s;
   if(Number.isFinite(+line)&&+line>0)e.line=+line;
   if(Number.isFinite(+col)&&+col>0)e.col=+col;
   const st=clip(plain(stack),LEN.stack);if(st)e.stack=st;
   return e;
 }
 function record(e,ls=store()){
   const list=read(ls);
   const last=list[list.length-1];
   if(last&&last.kind===e.kind&&last.message===e.message&&last.source===e.source&&last.line===e.line){last.n=(last.n||1)+1;last.t=e.t;}
   else list.push(e);
   return write(list,ls);
 }
 function fromError(ev){
   return entry('pogreška',ev.message||ev.error?.message||'Nepoznata pogreška',ev.filename,ev.lineno,ev.colno,ev.error?.stack);
 }
 function fromRejection(ev){
   const r=ev.reason;
   return entry('obećanje',r?.message||(typeof r==='string'?r:'Odbijeno obećanje'),'','','',r?.stack);
 }
 function clear(ls=store()){try{ls?.removeItem(KEY);}catch{}}
 function report(env={},ls=store()){
   const list=read(ls);
   const head=['Ductura Studio, izvještaj o pogreškama','Nastao: '+new Date(env.now??Date.now()).toISOString()];
   if(env.agent)head.push('Preglednik: '+clip(env.agent,160));
   if(env.screen)head.push('Zaslon: '+clip(env.screen,30));
   head.push('Zapisa: '+list.length,'Izvještaj ne sadrži tekst ni poteze iz tvojih radova.','');
   const body=list.map(e=>[e.t+' ['+e.kind+']'+(e.n>1?' x'+e.n:''),'  '+e.message,e.source?'  '+e.source+(e.line?':'+e.line+(e.col?':'+e.col:''):''):'',e.stack?'  '+e.stack:''].filter(Boolean).join('\n'));
   return head.join('\n')+(body.length?body.join('\n\n'):'Nema zabilježenih pogrešaka.')+'\n';
 }
 function install(win=typeof window==='undefined'?null:window){
   if(!win||win.__pogreske13)return;
   win.__pogreske13=true;
   win.addEventListener('error',ev=>{try{record(fromError(ev));}catch{}});
   win.addEventListener('unhandledrejection',ev=>{try{record(fromRejection(ev));}catch{}});
 }
 // "O aplikaciji": prikaz, kopiranje, spremanje i brisanje zapisa. Poziva se tek kad su učitani studio.js i ostali.
 function env(){return {agent:navigator.userAgent,screen:screen.width+'x'+screen.height};}
 function show(){
   const area=Kuke.modal('Zapis pogrešaka','about13');
   el('p','Ductura Studio sprema sve samo na ovom uređaju. Kad se nešto pokvari, ovdje ostaje kratak zapis pogrešaka bez teksta i poteza iz tvojih radova. Ništa se ne šalje: ako želiš pomoć, sam kopiraj ili spremi izvještaj.',area);
   const box=el('pre','',area,'errlog13');
   const paint=()=>{box.textContent=report(env());};
   paint();
   const row=el('div','',area,'row13');
   btn('Kopiraj izvještaj',async()=>{
     try{await navigator.clipboard.writeText(report(env()));toast('Izvještaj je kopiran',true);}
     catch{const r=document.createRange();r.selectNodeContents(box);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);toast('Označeno: kopiraj ručno');}
   },'primary',row);
   btn('Spremi kao datoteku',()=>{
     const url=URL.createObjectURL(new Blob([report(env())],{type:'text/plain;charset=utf-8'}));
     const a=document.createElement('a');a.href=url;a.download='ductura-studio-pogreske.txt';document.body.appendChild(a);a.click();a.remove();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   },'minor',row);
   btn('Obriši zapis',()=>{clear();paint();toast('Zapis je obrisan',true);},'minor',row);
 }
 const api={KEY,MAX,read,record,entry,fromError,fromRejection,clear,report,install,show};
 return api;
})();
