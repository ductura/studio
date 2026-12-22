'use strict';
// P-017: odgođeno učitavanje. Ljuska (projekti, bilježnica, platno, pohrana) učitava se odmah; studiji,
// obrana i mentorstvo, veza s uređajima i sinkronizacija, pregled izbora i izvoz paketa učitavaju se pri prvom otvaranju.
// Popis skupina je u index.html (JSON u elementu #skupine17); build ga prepisuje (otisci datoteka u PWA-u,
// ugrađeni sadržaj u samostalnom HTML-u). Sve datoteke ostaju u popisu SHELL service workera.
//   treba('obrana') vraća Promise koji je gotov kad su sve skripte skupine izvršene (jednom, ponovljeni pozivi
//   dijele isto obećanje). Skripte su i dalje klasične i izvršavaju se redom iz popisa.
//   Imena iz GLOBALI koja ljuska zove izravno (npr. defenseMenu8) odmah su dostupna kao zamjene: prvi poziv
//   učita skupinu i prosljeđuje poziv pravoj funkciji (vraća Promise). Kad se prava skripta izvrši, njezina
//   deklaracija zamjenjuje zamjenu pod istim imenom.
const Ucitavanje=(()=>{
 // Vrste zamjena: 'poziv' učita skupinu pa pozove pravu funkciju; 'prazno' ne radi ništa dok skupina nije
 // učitana (nema stanja za zaustaviti); 'null' je zamjena za stanje (let) koje ljuska samo čita ili briše.
 const GLOBALI={
  defenseMenu8:['obrana','poziv'],sampleDefense8:['obrana','poziv'],compose8:['obrana','poziv'],
  mentorIntro9:['obrana','poziv'],showMentor9:['obrana','poziv'],demoMentor9:['obrana','poziv'],example10:['obrana','poziv'],
  stopDefense8:['obrana','null'],stopMentor9:['obrana','null'],stopRevise10:['obrana','null'],
  connectMenu:['veza','poziv'],deviceMenu:['veza','poziv'],receive7:['veza','poziv'],handoff7:['veza','poziv'],
  integrity7:['veza','poziv'],privacy7:['veza','poziv'],proof7:['veza','poziv'],verifyProof:['veza','poziv'],
  sealedNote:['veza','poziv'],decrypt7:['veza','poziv'],bridge10:['veza','poziv'],share11:['veza','poziv'],sync11:['veza','poziv'],
  stopConnect:['veza','prazno'],mirrorChange:['veza','prazno'],syncChanged11:['veza','prazno'],syncStatus11:['veza','prazno',''],
  watcher:['veza','null'],mirror:['veza','null'],
  curate10:['pregled','poziv'],
  izvoz12:['izvoz','poziv'],
  tree11:['tijek','poziv'],replay11:['tijek','poziv'],stopReplay11:['tijek','prazno'],
  openDesk:['primjeri','poziv'],saveItem:['primjeri','poziv'],
  recovery11:['oporavak','poziv'],
  boardOpen:['platno','poziv'],
  saveDxf:['nacrt','poziv'],readDxf:['nacrt','poziv'],
  aiCrtez:['crtezi','poziv'],aiPodrijetlo:['crtezi','poziv'],
  readStl:['stl','poziv'],saveStl:['stl','poziv'],saveObj:['stl','poziv'],
  zvuk13:['zvuk','poziv'],sviZvuk13:['zvuk','poziv'],zvukOporavi13:['zvuk','poziv'],zvukBrisi13:['zvuk','poziv'],zvukOcisti13:['zvuk','poziv'],
  pdfUvoz:['pdf','poziv'],pdfIzvoz:['pdf','poziv'],
  // Objekt iz skupine: svaka metoda učita skupinu pa zove pravu metodu (vraća Promise). Pohrana zove Oporavak pri brisanju i spremanju.
  Recovery11:['oporavak','objekt',['limit','trim','mark','sweep','saved','purge','revive','snapshot','catalog','read','discard','stillHere']],
 };
 // Pravi objekt nakon učitavanja skupine: const iz skripte zasjenjuje zamjenu pod istim imenom na globalnoj razini.
 const STVARNI={Recovery11:()=>Recovery11};
 // Studiji koje registrira Pro10 (ključ -> skupina). Zbirna skupina 'studiji' su sve te skupine.
 const STUDIJI={tech:'tehnicki',arch:'tehnicki',art:'likovni',graphic:'likovni',circuit:'signali',beams:'nosaci',chem:'kemija',diagrams:'dijagrami',music:'signali',math:'polja',code:'polja',cinema:'polja',fashion:'polja',anatomy:'polja',economy:'polja',stats:'statistika',forms:'obrasci',calc:'tablica'};
 const ZBIRNE={studiji:['tehnicki','likovni','signali','nosaci','kemija','dijagrami','polja','statistika','obrasci','tablica']};
 // Skupine koje druge skupine koriste pri radu (share11 zove Curate10, kod i izvoz zovu Labs.ipynb, obrana crta primjere). Ovisnost se izvršava prije skupine.
 const OVISNOSTI={veza:['pregled','labs'],izvoz:['labs'],polja:['labs','izraz'],obrana:['primjeri'],koraci:['izraz','polja'],koracistatike:['izraz','nosaci'],statistika:['statjezgra'],dijagrami:['crtezi'],tablica:['statjezgra']};
 const hasDoc=typeof document!=='undefined';
 let popis={};
 if(hasDoc){
   try{popis=JSON.parse(document.getElementById('skupine17')?.textContent||'{}');}catch{popis={};}
 }
 const stanje=new Map();
 const izvrsene=new Set();// skripta se nikad ne izvršava dvaput (ponovni pokušaj nakon djelomične pogreške)
 const imena=(args)=>[...new Set(args.flat().flatMap(n=>ZBIRNE[n]||[n]).flatMap(n=>[...(OVISNOSTI[n]||[]),n]))];
 const cista=p=>p.replace(/[?#].*$/,'');
 const spremno=(...args)=>imena(args).every(n=>stanje.get(n)?.gotovo);

 // Jedna skripta: ugrađeni sadržaj (samostalni HTML) ili <script src> (PWA, razvoj).
 function nosac(putanja){
   for(const s of document.querySelectorAll('script[type="text/plain"][data-skripta]'))if(s.dataset.skripta===cista(putanja))return s;
   return null;
 }
 function izvrsi(popisSkripti){
   const host=document.head||document.documentElement;
   const skripte=popisSkripti.filter(p=>!izvrsene.has(cista(p)));
   return new Promise((resolve,reject)=>{
     if(!skripte.length)return resolve();
     let ostalo=skripte.length;
     for(const putanja of skripte){
       const s=document.createElement('script');
       const ugradena=nosac(putanja);
       if(ugradena){
         // Hash tog sadržaja je u CSP-u samostalnog HTML-a; izvršava se odmah, redom.
         s.textContent=ugradena.textContent;izvrsene.add(cista(putanja));host.append(s);s.remove();
         if(--ostalo===0)resolve();
       }else{
         // async=false: preuzimanje paralelno, izvršavanje redom umetanja.
         s.async=false;s.src=putanja;
         s.onload=()=>{izvrsene.add(cista(putanja));if(--ostalo===0)resolve();};
         s.onerror=()=>reject(Error(putanja));
         host.append(s);
       }
     }
   });
 }
 function skupina(ime){
   let x=stanje.get(ime);
   if(x)return x.obecanje;
   const datoteke=popis[ime];
   if(!datoteke)return Promise.reject(Error('skupina '+ime));
   x={gotovo:false};
   x.obecanje=izvrsi(datoteke).then(()=>{
     // Deklaracije iz skupine zamijenile su zamjene (i omote povratka iz ux13.js): omotaj ih ponovno.
     if(typeof Ux13!=='undefined'&&Ux13.omotaj)for(const [n,[g,v]] of Object.entries(GLOBALI))if(g===ime&&v==='poziv')Ux13.omotaj(n);
     x.gotovo=true;
   },(e)=>{stanje.delete(ime);throw e;});
   stanje.set(ime,x);
   return x.obecanje;
 }
 // Kratka poruka samo ako učitavanje potraje; lokalno iz predmemorije obično traje manje.
 function obavijest(obecanje){
   if(!hasDoc||typeof toast!=='function')return obecanje;
   const t=setTimeout(()=>toast('Učitavanje…',true),250);
   const gotovo=()=>clearTimeout(t);
   obecanje.then(gotovo,gotovo);
   return obecanje;
 }
 function treba(...args){
   const sve=imena(args);
   if(sve.every(n=>stanje.get(n)?.gotovo))return Promise.resolve();
   return obavijest(Promise.all(sve.map(skupina)).then(()=>{}));
 }
 // Koje skupine treba učitati prije nego se zapis rada provjeri ili prikaže.
 function potrebe(d){
   const g=new Set();
   if(!d||typeof d!=='object')return [];
   const studio=k=>{const s=typeof k==='string'&&Object.hasOwn(STUDIJI,k)?STUDIJI[k]:undefined;if(s)g.add(s);};
   const okviri=list=>{if(Array.isArray(list))for(const s of list){const m=s&&s.media;if(m&&m.kind==='pro10')studio(m.mode);else if(m)studio(m.kind);}};
   studio(d.studio);
   okviri(d.strokes);
   if(Array.isArray(d.audit))okviri(d.audit.map(e=>e&&e.s));
   if(Array.isArray(d.board))for(const e of d.board)if(e&&e.pro)studio(e.pro.mode);
   if(d.editions!==undefined||d.mentoring!==undefined||d.retakes!==undefined)g.add('obrana');
   return [...g];
 }
 // Ono što nije potrebno za prvi prikaz (ogledni projekti na početnom zaslonu) čeka kraj učitavanja stranice i mirnu nit.
 const kasnije=()=>new Promise(resolve=>{
   if(!hasDoc)return resolve();
   let gotovo=false;
   const kreni=()=>{
     if(gotovo)return;gotovo=true;
     if(typeof requestIdleCallback==='function')requestIdleCallback(()=>resolve(),{timeout:1000});else setTimeout(resolve,50);
   };
   if(document.readyState==='complete')kreni();
   else{addEventListener('load',kreni,{once:true});setTimeout(kreni,4000);}
 });
 const zaDokument=d=>{const p=potrebe(d);return p.length?treba(p):Promise.resolve();};
 const studio=k=>STUDIJI[k]?treba(STUDIJI[k]):Promise.resolve();
 // Studio postoji, ali njegova skripta još nije izvršena.
 const neucitan=k=>!!STUDIJI[k]&&!spremno(STUDIJI[k]);

 function zamjena(ime,[grupa,vrsta,zadano]){
   if(vrsta==='objekt'){
     const o={};
     for(const m of zadano)o[m]=function(...args){
       return treba(grupa).then(()=>{
         const pravi=STVARNI[ime]();
         if(pravi===o||typeof pravi[m]!=='function')throw Error(ime+'.'+m);
         return pravi[m](...args);
       },(e)=>{
         if(typeof toast==='function')toast('Modul se nije mogao učitati. Provjeri jesi li izvan mreže pa pokušaj ponovno.');
         throw e;
       });
     };
     globalThis[ime]=o;return;
   }
   if(vrsta==='null'){if(!(ime in globalThis))globalThis[ime]=null;return;}
   if(vrsta==='prazno'){globalThis[ime]=function(){return zadano;};return;}
   const f=function(...args){
     // Pogreška učitavanja javlja se korisniku i odbija obećanje (pozivatelj koji čeka rezultat to obradi);
     // pogreške prave funkcije prolaze nepromijenjene.
     return treba(grupa).then(()=>{
       const prava=globalThis[ime];
       if(prava===f||typeof prava!=='function')throw Error(ime);
       return prava.apply(this,args);
     },(e)=>{
       if(typeof toast==='function')toast('Modul se nije mogao učitati. Provjeri jesi li izvan mreže pa pokušaj ponovno.');
       throw e;
     });
   };
   globalThis[ime]=f;
 }
 for(const [ime,opis] of Object.entries(GLOBALI))zamjena(ime,opis);

 return {treba,kasnije,spremno,studio,neucitan,potrebe,zaDokument,GLOBALI,STUDIJI,ZBIRNE,OVISNOSTI,popis:()=>popis};
})();
if(typeof module!=='undefined')module.exports=Ucitavanje;
