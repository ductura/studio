'use strict';
// Studio 12: instalirana aplikacija i trajna pohrana.
// Registrira service worker (samo PWA preko http(s), nikad u samostalnoj datoteci),
// traži trajnu pohranu pri prvom spremanju projekta i u bočnoj traci početnog zaslona,
// ispod oznake lokalne pohrane, pokazuje smije li preglednik sam obrisati projekte.
const Pwa12=(()=>{
 const root=document.documentElement;
 const portable=root.hasAttribute('data-portable');
 const web=/^https?:$/.test(location.protocol);
 const store=navigator.storage;
 const state={persisted:null,usage:null,quota:null,asked:false};
 const ua=navigator.userAgent||'';
 const ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const safari=ios&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
 const standalone=()=>navigator.standalone===true||!!window.matchMedia?.('(display-mode: standalone)').matches;
 const hasProjects=()=>typeof files11==='function'&&files11().length>0;

 function register(){
   if(portable||!web||!('serviceWorker' in navigator))return;
   const go=()=>navigator.serviceWorker.register('sw.js',{scope:'./'}).then(reg=>reg.update().catch(()=>{})).catch(()=>{});
   if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true});
 }
 async function refresh(){
   try{if(store?.persisted)state.persisted=await store.persisted();}catch{}
   try{if(store?.estimate){const e=await store.estimate();state.usage=e.usage??null;state.quota=e.quota??null;}}catch{}
   paint();
 }
 async function ask(){
   if(state.asked||!store?.persist)return;
   state.asked=true;
   try{
     if(!(await store.persisted()))await store.persist();
   }catch{}
   refresh();
 }

 // Prvo spremanje projekta: storeDoc je jedino mjesto gdje rad ide u lokalnu bazu.
 if(typeof storeDoc==='function'){
   const original=storeDoc;
   window.storeDoc=function(d){
     const out=original.apply(this,arguments);
     const note=d||(typeof doc!=='undefined'?doc:null);
     if(!state.asked&&note&&!note.demo11&&(typeof sample==='undefined'||note!==sample))ask();
     return out;
   };
 }
 // Pri pokretanju, kad se bilježnica učita i već ima projekata.
 function whenLoaded(tries=0){
   if(typeof storage11!=='undefined'&&storage11.status==='loading'&&tries<40){setTimeout(()=>whenLoaded(tries+1),250);return;}
   if(hasProjects())ask();else refresh();
 }

 const mb=n=>(n/1048576).toLocaleString('hr-HR',{maximumFractionDigits:n<10485760?1:0})+' MB';
 function copy(){
   const list=typeof files11==='function'?files11():[];
   if(list.length===1){lockedCopy8(list[0]);return;}
   const area=modal('Šifrirana kopija','storage12');
   el('p','Odaberi projekt. Kopiju spremi izvan preglednika, na primjer u datoteke ili na računalo.',area);
   for(const d of list)opt('lock',d.name,noteSummary(d),()=>lockedCopy8(d),area);
 }
 function paint(){
   const anchor=document.querySelector('.homePrivacy11');
   if(!anchor)return;
   let box=anchor.nextElementSibling;
   if(!box?.classList.contains('storage12')){box=document.createElement('div');box.className='storage12';anchor.after(box);}
   box.replaceChildren();
   if(!anchor.parentNode.querySelector('.about13')&&typeof Pogreske13!=='undefined'){const b=document.createElement('button');b.className='about13';b.textContent='O aplikaciji';b.onclick=()=>Pogreske13.show();box.after(b);}
   box.hidden=state.persisted===null&&!!store?.persisted;
   if(box.hidden)return;
   const safe=state.persisted===true;
   box.dataset.safe=String(safe);
   el('strong',safe?'Trajna pohrana uključena':'Pohrana nije trajna',box);
   const used=state.usage!=null?' Zauzeto: '+mb(state.usage)+'.':'';
   el('small',(safe?'Preglednik neće sam obrisati tvoje projekte.':ios&&!standalone()?'Safari briše podatke stranice nakon oko 7 dana bez korištenja ako Studio nije na početnom zaslonu.':'Preglednik može obrisati projekte ako ponestane mjesta.')+used,box);
   if(!safe&&ios&&!standalone())el('small',safari?'Dodaj Studio na početni zaslon: Dijeli, pa Dodaj na početni zaslon.':'Otvori Studio u Safariju, pa Dijeli i Dodaj na početni zaslon.',box,'tip12');
   if(!safe&&hasProjects()&&typeof lockedCopy8==='function')btn('Izradi šifriranu kopiju',copy,'minor',box);
 }
 // Početni zaslon iznova crta bočnu traku i postavlja desk11.status; tada crtamo i mi.
 if(typeof desk11!=='undefined'){
   let fn=desk11.status;
   Object.defineProperty(desk11,'status',{configurable:true,enumerable:true,get(){return fn;},set(v){fn=typeof v==='function'?function(){const r=v.apply(this,arguments);paint();return r;}:v;}});
   desk11.status=fn;
 }

 register();
 whenLoaded();
 return {state,ask,refresh,paint,portable};
})();
