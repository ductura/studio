'use strict';
// P-040 (popravak): evidencija zapisa povijesti preglednika koje je dodala sama aplikacija (dijalozi s tipkom Natrag).
// Aplikacija nikad ne smije izaći izvan svojih zapisa, pa vrijedi:
//  - broj naših zapisa (real) čita se iz history.state ({ux13: n}), ne samo iz brojača; replaceState drugih skripti
//    čuva oznaku (omot niže), a stari zapis nakon ponovnog učitavanja postaje temelj (oznaka se briše);
//  - zahtjev je samo željeni broj zapisa (want); jedna petlja (pump) ga ostvaruje i nikad ne radi pushState dok
//    traje vlastiti history.go() (preglednik primjenjuje go() asinkrono, pa bi pomak bio u odnosu na krivi zapis);
//  - go(-n) uvijek ima 1 <= n <= real, a sljedeći korak čeka popstate (ili istek za slučaj da go() nije izvršen);
//  - gdje postoji Navigation API, vraćanje ide apsolutno (traverseTo ključa zapisa s traženom oznakom), pa ni
//    istodobna tipka Natrag korisnika (go() je relativan) ne može odvesti ispod temelja. WebKit 26 ima traverseTo koji
//    se ne izvrši i ne javi pogrešku: nakon dva uzastopna isteka do kraja stranice vraća se s go(-n);
//  - popstate bez vlastitog go() (tipka Natrag ili Naprijed) samo usklađuje real i javlja se pretplatniku.
const Povijest13=(()=>{
 const KEY='ux13';
 function create(env={}){
  const hist=env.history||history,win=env.win||window,timer=env.setTimeout||setTimeout,clear=env.clearTimeout||clearTimeout;
  const wait=env.timeout||1500,limit=3;
  const nav=env.navigation!==undefined?env.navigation:(win&&win.navigation)||null;
  let real=0,want=0,pending=0,timeout=null,retries=0,dead=false,byKey=false,lost=0,userCb=()=>{};
  const marker=()=>{try{const s=hist.state,m=s&&typeof s==='object'?s[KEY]:0;return Number.isInteger(m)&&m>0?m:0;}catch{return 0;}};
  // Zapis koji je ostao iz prethodnog učitavanja iste stranice (reload) postaje temelj, bez promjene adrese.
  if(marker()>0){try{hist.replaceState(null,'');}catch{}}
  // Ključevi zapisa u Navigation APIju za svaku našu razinu (0 je temelj); history.state se tamo ne vidi.
  const keys=[];
  const note=i=>{try{if(nav&&nav.currentEntry)keys[i]=nav.currentEntry.key;}catch{}};
  note(0);
  const replaceOriginal=hist.replaceState;
  let patched=false;
  if(env.patch!==false&&typeof replaceOriginal==='function'){
   try{patched=true;
    hist.replaceState=function(state,title,url){
     const m=marker();
     if(m>0&&!(state&&typeof state==='object'&&state[KEY]))state=Object.assign({},state&&typeof state==='object'?state:{},{[KEY]:m});
     return arguments.length>2?replaceOriginal.call(hist,state,title,url):replaceOriginal.call(hist,state,title);
    };
   }catch{}
  }
  function keyFor(n){
   if(lost>1)return null;
   try{
    const key=keys[n];
    if(key&&typeof nav.traverseTo==='function'&&nav.entries().some(e=>e.key===key))return key;
   }catch{}
   return null;
  }
  function traverse(n,target){
   const key=keyFor(target);
   byKey=key!==null;
   if(byKey){
    try{const r=nav.traverseTo(key);if(r){if(r.finished&&r.finished.catch)r.finished.catch(()=>{});if(r.committed&&r.committed.catch)r.committed.catch(()=>{});}return;}catch{}
   }
   byKey=false;hist.go(-n);
  }
  function settle(){clear(timeout);timeout=null;pending=0;}
  function pump(){
   while(!pending&&!dead){
    if(real<want){
     try{hist.pushState({[KEY]:real+1},'');real++;note(real);}catch{dead=true;}
    }else if(real>want){
     const n=Math.min(real-want,real);
     pending=n;timeout=timer(expire,wait);
     try{traverse(n,real-n);}catch{settle();dead=true;}
     return;
    }else return;
   }
  }
  function expire(){
   // go() nije donio popstate: stvarni položaj je u history.state, a nekoliko puta pokušavamo ponovno.
   timeout=null;pending=0;real=marker();if(byKey)lost++;
   if(++retries<=limit)pump();
  }
  function onPop(){
   const now=marker();
   if(pending){settle();retries=0;if(byKey)lost=0;real=now;pump();return;}
   const old=real;real=now;
   if(now!==old){try{userCb(now,old);}catch{}}
   pump();
  }
  win.addEventListener('popstate',onPop);
  return {
   want(n){want=Math.max(0,Math.floor(n)||0);pump();},
   onUser(fn){userCb=fn;},
   state:()=>({real,want,pending,dead}),
   destroy(){win.removeEventListener('popstate',onPop);settle();if(patched){try{hist.replaceState=replaceOriginal;}catch{}}},
  };
 }
 return {create,KEY};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Povijest13;
