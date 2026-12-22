'use strict';
// Neobavezni dodaci za izvršavanje koda (docs/IZVRSAVANJE.md). Ovo je jedini popis: isti otisci vrijede za
// build (scripts/dodaci.mjs, polje izvor) i za provjeru na uređaju. Dodatak se preuzima samo na klik, s vlastite
// adrese, i sprema u zasebnu predmemoriju koju ažuriranje aplikacije ne dira. Datoteka s krivim otiskom se odbija.
const PyDodaci=(()=>{
 const POPIS={
  sql:{naziv:'SQL',opis:'SQLite, baza podataka u pregledniku',inacica:'1.17.0',licenca:'sql.js: MIT · SQLite: javno dobro',datoteke:[
   {ime:'sql-wasm.js',bajtova:63692,sha256:'d6a9cc234ef1104c49d5c3756bc5c85e312213e9d072fdcdb4523089a51d0fcd',izvor:'https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm.js'},
   {ime:'sql-wasm.wasm',bajtova:688280,sha256:'6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765',izvor:'https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm.wasm'},
  ]},
 };
 const PREFIKS='ductura-dodatak-';
 const spremnik=k=>PREFIKS+k+'-'+POPIS[k].inacica;
 const adresa=(k,f)=>new URL('dodaci/'+k+'/'+POPIS[k].inacica+'/'+f.ime,document.baseURI).href;
 const bajtova=k=>POPIS[k].datoteke.reduce((n,f)=>n+f.bajtova,0);
 const velicina=k=>(bajtova(k)/1e6).toLocaleString('hr-HR',{maximumFractionDigits:bajtova(k)<1e6?2:1})+' MB';
 // Samostalna datoteka (file://) nema ni predmemoriju ni vlastitu adresu s dodacima.
 const dostupno=()=>typeof caches!=='undefined'&&!!globalThis.crypto?.subtle&&/^https?:$/.test(location.protocol)&&!('portable' in document.documentElement.dataset);
 const otisak=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
 async function preuzeto(k){
  if(!dostupno())return false;
  if(!await caches.has(spremnik(k)))return false;
  const c=await caches.open(spremnik(k));
  for(const f of POPIS[k].datoteke)if(!await c.match(adresa(k,f)))return false;
  return true;
 }
 // Datoteke iz predmemorije, svaki put provjerene; oštećen dodatak se uklanja i traži novo preuzimanje.
 async function citaj(k){
  const c=await caches.open(spremnik(k)),izlaz={};
  for(const f of POPIS[k].datoteke){
   const r=await c.match(adresa(k,f)),b=r&&await r.arrayBuffer();
   if(!b||await otisak(b)!==f.sha256){await ukloni(k);throw Error('Dodatak je oštećen i uklonjen. Potrebno je novo preuzimanje.');}
   izlaz[f.ime]=b;
  }
  return izlaz;
 }
 // Jedini mrežni poziv uz font u visualarts10.js: samo iz klika na Preuzmi i samo na vlastitu adresu.
 async function preuzmi(k,{napredak=()=>{},signal}={}){
  const gotove=[];let ukupno=0;
  for(const f of POPIS[k].datoteke){
   const r=await fetch(new URL(adresa(k,f),location.origin),{signal,credentials:'omit',cache:'no-store'});
   if(!r.ok||!r.body)throw Error(r.status===404?'Dodatak nije na ovoj adresi. Ažuriraj Studio pa pokušaj ponovno.':'Preuzimanje nije uspjelo. Provjeri vezu pa pokušaj ponovno.');
   const dijelovi=[],citac=r.body.getReader();let n=0;
   for(;;){
    const {done,value}=await citac.read();if(done)break;
    n+=value.length;if(n>f.bajtova){citac.cancel();throw Error('Datoteka nije očekivana. Ništa nije spremljeno.');}
    dijelovi.push(value);napredak((ukupno+n)/bajtova(k));
   }
   const b=await new Blob(dijelovi).arrayBuffer();
   if(b.byteLength!==f.bajtova||await otisak(b)!==f.sha256)throw Error('Datoteka nije očekivana. Ništa nije spremljeno.');
   ukupno+=n;gotove.push([adresa(k,f),b]);
  }
  await ukloni(k);
  const c=await caches.open(spremnik(k));
  try{for(const [u,b] of gotove)await c.put(u,new Response(b,{headers:{'content-type':'application/octet-stream'}}));}
  catch(e){await ukloni(k);throw Error('Na uređaju nema dovoljno mjesta za dodatak.');}
 }
 // Uklanja sve inačice dodatka.
 async function ukloni(k){for(const n of await caches.keys())if(n.startsWith(PREFIKS+k+'-'))await caches.delete(n);}
 return {POPIS,dostupno,preuzeto,citaj,preuzmi,ukloni,velicina,bajtova};
})();
if(typeof module!=='undefined')module.exports=PyDodaci;
