'use strict';
// Neobavezni dodaci za izvršavanje koda (docs/IZVRSAVANJE.md). Ovo je jedini popis: isti otisci vrijede za
// build (scripts/dodaci.mjs, polje izvor) i za provjeru na uređaju. Dodatak se preuzima samo na klik, s vlastite
// adrese, i sprema u zasebnu predmemoriju koju ažuriranje aplikacije ne dira. Datoteka s krivim otiskom se odbija.
const PyDodaci=(()=>{
 const PYODIDE='https://cdn.jsdelivr.net/pyodide/v314.0.8/full/',PYODIDE_NPM='https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
 const POPIS={
  sql:{naziv:'SQL',opis:'SQLite, baza podataka u pregledniku',inacica:'1.17.0',licenca:'sql.js: MIT · SQLite: javno dobro',datoteke:[
   {ime:'sql-wasm.js',bajtova:63692,sha256:'d6a9cc234ef1104c49d5c3756bc5c85e312213e9d072fdcdb4523089a51d0fcd',izvor:'https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm.js'},
   {ime:'sql-wasm.wasm',bajtova:688280,sha256:'6918fd54c1192011b85af0365a819411285bb5579b9ae6a7308778a1750a2765',izvor:'https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm.wasm'},
  ]},
  // Datoteke Pyodidea (MPL 2.0) objavljuju se i spremaju nepromijenjene i svaka za sebe.
  python:{naziv:'Python',opis:'CPython 3.14 u pregledniku, Pyodide',inacica:'314.0.8',licenca:'Pyodide: MPL 2.0 · Python: PSF',datoteke:[
   {ime:'pyodide.mjs',bajtova:17758,sha256:'1bb8cc14f9405aaa7cd4e00c12edd0a8539de9cc026618d6ee5a9663f367dc70',izvor:PYODIDE_NPM+'pyodide.mjs'},
   {ime:'pyodide.asm.mjs',bajtova:1250259,sha256:'22514b8be6980e28a02c8b1d6387ce8dfe666fc4edf8d547cff5dce29ff4d972',izvor:PYODIDE_NPM+'pyodide.asm.mjs'},
   {ime:'pyodide.asm.wasm',bajtova:9597892,sha256:'e14d49ceca9b4a0e274ea918f3a898de2d3880b6e5573a6cfe1a2267ecc70329',izvor:PYODIDE+'pyodide.asm.wasm'},
   {ime:'python_stdlib.zip',bajtova:2545550,sha256:'2bd3394a145bfbbe5bbc9d9d6ab9136abbb986c6fef6c142b3a2962227aa5c28',izvor:PYODIDE+'python_stdlib.zip'},
  ]},
  // `bez`: datoteke koje build izbaci iz provjerenog izvornika (`izvorno`) jer uz njih ne piše licenca.
  paketi:{naziv:'numpy, pandas i matplotlib',opis:'računanje, tablice i grafikoni u Pythonu',inacica:'314.0.8',licenca:'numpy, pandas: BSD · matplotlib: PSF',datoteke:[
   {ime:'contourpy-1.3.3-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:118874,sha256:'0ac15ebf9f820d2d1c3526388aa2818b631cb6c4aae1682efd6b4cc12c1f302c',izvor:PYODIDE+'contourpy-1.3.3-cp314-cp314-pyemscripten_2026_0_wasm32.whl'},
   {ime:'cycler-0.12.1-py3-none-any.whl',bajtova:8321,sha256:'8ee450085f15b47f78b034d60059af6a3649e98fa5dde073363437742cc0b4ea',izvor:PYODIDE+'cycler-0.12.1-py3-none-any.whl'},
   {ime:'fonttools-4.62.1-py3-none-any.whl',bajtova:1152647,sha256:'0d1516e073fd0a8d8e6d9af46417b6a26209a42518024a18f7085e72d2599605',izvor:PYODIDE+'fonttools-4.62.1-py3-none-any.whl'},
   {ime:'kiwisolver-1.5.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:36616,sha256:'47781998156721147c128a3c74547d5703e0e3cc454d8203e629339368308a93',izvor:PYODIDE+'kiwisolver-1.5.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl'},
   {ime:'matplotlib-3.10.8-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:6603535,sha256:'b3699818b9d83dd3af4a9bced3e9c6c543ee4ac1be9bdbe829978a8347f7600f',izvor:PYODIDE+'matplotlib-3.10.8-cp314-cp314-pyemscripten_2026_0_wasm32.whl',
    izvorno:{bajtova:6982033,sha256:'722857932f8f62eac64f8439af15c94d427f9fb945f9590cd242805c983d2d54'},bez:['matplotlib/mpl-data/fonts/ttf/Humor-Sans.ttf','matplotlib/mpl-data/sample_data/']},
   {ime:'numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:2960568,sha256:'a292c1f5d7d8a2208cd5e94fc467604c131cabcd2fc14fed6eefde121e7fabdf',izvor:PYODIDE+'numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl'},
   {ime:'packaging-26.1-py3-none-any.whl',bajtova:95852,sha256:'565acbbea54da30348b6d68b6a54373e6f777987db9f1db6966b4b3a5060d303',izvor:PYODIDE+'packaging-26.1-py3-none-any.whl'},
   {ime:'pandas-3.0.2-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:4177749,sha256:'45ff57772cc2f366a8582c7d3097cc4e6676342ecd5a3c08184a43462d5a02ae',izvor:PYODIDE+'pandas-3.0.2-cp314-cp314-pyemscripten_2026_0_wasm32.whl'},
   {ime:'pillow-12.2.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl',bajtova:1037806,sha256:'e29838b7a756e4ee0f27a9cfa9a387ee0dfa2e9dd44be2dd595130b9f9d93ac3',izvor:PYODIDE+'pillow-12.2.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl'},
   {ime:'pyparsing-3.3.2-py3-none-any.whl',bajtova:122781,sha256:'f0dd8225b5f8e945980b400bd465b4b90cb0498a2eede0d9dbea98372f6110c5',izvor:PYODIDE+'pyparsing-3.3.2-py3-none-any.whl'},
   {ime:'python_dateutil-2.9.0.post0-py2.py3-none-any.whl',bajtova:229892,sha256:'9b13365edf9c188f570baf9c540bbb3029ada2a2dacb9694b3659941693ee9e5',izvor:PYODIDE+'python_dateutil-2.9.0.post0-py2.py3-none-any.whl'},
   {ime:'pytz-2026.1.post1-py2.py3-none-any.whl',bajtova:510489,sha256:'b8249d6450146e0b61e6d710dc02ebb35a904796c4c2f97fe87d4ac5872db36a',izvor:PYODIDE+'pytz-2026.1.post1-py2.py3-none-any.whl'},
   {ime:'six-1.17.0-py2.py3-none-any.whl',bajtova:11050,sha256:'228c50f73aa7addf2c2ccf2979c256802a59ab69cad8152b31b9443cc8140f42',izvor:PYODIDE+'six-1.17.0-py2.py3-none-any.whl'},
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
 // Sklopka: true vraća Python u WebKit (docs/IZVRSAVANJE.md, „Python i Safari”).
 const PYTHON_U_WEBKITU=false;
 // WebKit su Safari, svi preglednici i instalirane aplikacije na iPhoneu i iPadu (i kad se zovu Chrome ili Firefox; iPadOS se
 // često predstavlja kao Mac) i GNOME Web. Svi javljaju Apple kao proizvođača; oznaka uređaja je pričuva. Testovi sklopku
 // podižu s ducturaPythonUWebKitu, koju postavlja samo stranica, nikad učenikov kod u radniku.
 const webkit=n=>/^Apple/.test(n?.vendor||'')||/\b(?:iPhone|iPad|iPod)\b/.test(n?.userAgent||'');
 const pythonOvdje=(n=globalThis.navigator)=>PYTHON_U_WEBKITU||globalThis.ducturaPythonUWebKitu===true||!webkit(n);
 // Kartica koja koristi dodatak drži zajedničku bravu njegove inačice dok je otvorena. Nakon ažuriranja aplikacije stara se
 // inačica briše samo ako je nitko ne drži; bez Web Locksa to se ne može znati, pa ostaje dok je korisnik ne ukloni.
 const drzane=new Set();
 function drzi(ime){
  const l=globalThis.navigator?.locks;if(!l||drzane.has(ime))return;
  drzane.add(ime);l.request(ime,{mode:'shared'},()=>new Promise(()=>{})).catch(()=>drzane.delete(ime));
 }
 async function pocisti(k){
  const l=globalThis.navigator?.locks;if(!l)return;
  for(const n of await caches.keys())if(n.startsWith(PREFIKS+k+'-')&&n!==spremnik(k)&&!drzane.has(n))await l.request(n,{ifAvailable:true},b=>b?caches.delete(n):false);
 }
 async function preuzeto(k){
  if(!dostupno())return false;
  drzi(spremnik(k));await pocisti(k).catch(()=>{});
  if(!await caches.has(spremnik(k)))return false;
  const c=await caches.open(spremnik(k));
  for(const f of POPIS[k].datoteke)if(!await c.match(adresa(k,f)))return false;
  return true;
 }
 // Datoteke iz predmemorije (one za koje treba() vrati true), svaki put provjerene; oštećen dodatak se uklanja i traži novo preuzimanje.
 async function citaj(k,treba=()=>true){
  const c=await caches.open(spremnik(k)),izlaz={};
  for(const f of POPIS[k].datoteke){
   if(!treba(f.ime))continue;
   const r=await c.match(adresa(k,f)),b=r&&await r.arrayBuffer();
   if(!b||await otisak(b)!==f.sha256){await caches.delete(spremnik(k));throw Error('Dodatak je oštećen i uklonjen. Potrebno je novo preuzimanje.');}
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
  await caches.delete(spremnik(k));
  const c=await caches.open(spremnik(k));
  try{for(const [u,b] of gotove)await c.put(u,new Response(b,{headers:{'content-type':'application/octet-stream'}}));}
  catch(e){await caches.delete(spremnik(k));throw Error('Na uređaju nema dovoljno mjesta za dodatak.');}
 }
 // Uklanja sve inačice dodatka: samo na izričit klik na Ukloni dodatak. Preuzimanje i čitanje diraju samo svoju inačicu,
 // jer drugu možda koristi druga kartica.
 async function ukloni(k){for(const n of await caches.keys())if(n.startsWith(PREFIKS+k+'-'))await caches.delete(n);}
 return {POPIS,pythonOvdje,dostupno,preuzeto,citaj,preuzmi,ukloni,velicina,bajtova};
})();
if(typeof module!=='undefined')module.exports=PyDodaci;
