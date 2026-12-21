'use strict';
// Pokretanje koda u studiju Programiranje. Odluka i dokaz izolacije: docs/IZVRSAVANJE.md.
// Učenikov kod je nepouzdan (datoteka može doći od nekog drugog), pa se nikad ne izvršava u stranici:
//  1. sintaksa se provjeri u radniku čija je prva naredba `throw 0`, dakle bez izvršavanja ijedne naredbe koda;
//  2. novi radnik najprije ukloni sve što nije na popisu DOPUSTENO (IndexedDB, caches, fetch, importScripts...),
//     provjeri da je uklonjeno i tek tada pozove kod omotan u funkciju. Ako provjera ne prođe, kod se ne pokreće.
// Kod je tekst Blob radnika, pa eval nije potreban ni dopušten (CSP). Poruke iz radnika stranica čita kao nepouzdane.
const PyPokretac=(()=>{
 const DOPUSTENO=('Object Function Array Number parseFloat parseInt Infinity NaN undefined Boolean String Symbol Date Promise RegExp '+
  'Error AggregateError EvalError RangeError ReferenceError SyntaxError TypeError URIError SuppressedError JSON Math Intl Temporal '+
  'ArrayBuffer Atomics DataView Uint8Array Int8Array Uint16Array Int16Array Uint32Array Int32Array Uint8ClampedArray '+
  'Float16Array Float32Array Float64Array BigInt BigUint64Array BigInt64Array Map Set WeakMap WeakSet WeakRef FinalizationRegistry '+
  'Iterator Proxy Reflect DisposableStack AsyncDisposableStack decodeURI decodeURIComponent encodeURI encodeURIComponent escape unescape '+
  'eval isFinite isNaN globalThis self console setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone '+
  'TextEncoder TextDecoder atob btoa performance crypto WebAssembly addEventListener removeEventListener dispatchEvent').split(' ');
 const MAX={znakova:200000,redaka:5000,poruka:6000,unosa:200};

 // Sljedeće dvije funkcije šalju se radniku kao tekst: ne smiju koristiti ništa izvan sebe.
 function zastiti(dopusteno){
  'use strict';
  const smije=new Set(dopusteno),kljucevi=o=>Object.getOwnPropertyNames(o).filter(k=>!smije.has(k)),lanac=[];
  for(let o=globalThis;o&&o!==Object.prototype;o=Object.getPrototypeOf(o))lanac.push(o);
  for(const o of lanac)for(const k of kljucevi(o))Reflect.deleteProperty(o,k);
  // Jedino što se u Chromeu ne da ukloniti su dva broja (TEMPORARY, PERSISTENT); broj ne daje pristup ničemu.
  return lanac.flatMap(o=>kljucevi(o).filter(k=>typeof Object.getOwnPropertyDescriptor(o,k).value!=='number'));
 }
 function okolinaJS(p,zastiti){
  'use strict';
  const g=globalThis,salji=g.postMessage.bind(g),kasnije=g.setTimeout.bind(g),ponavljaj=g.setInterval.bind(g),
   prekini=g.clearTimeout.bind(g),slusaj=g.addEventListener.bind(g),sada=performance.now.bind(performance);
  const ostalo=zastiti(p.dopusteno);
  if(ostalo.length){salji({t:'izolacija',s:ostalo.slice(0,20).join(', ')});throw Error('izolacija');}
  let znakova=0,redaka=0,skraceno=false,glavni=false,gotov=false,uvlaka='';
  const cekaju=new Set(),satovi=new Map();
  function pisi(v,s){
   if(redaka>=p.max.redaka||znakova>=p.max.znakova){if(!skraceno){skraceno=true;salji({t:'skraceno'});}return;}
   s=(uvlaka+s).slice(0,p.max.znakova-znakova);znakova+=s.length+1;redaka++;salji({t:'ispis',v,s});
  }
  function opis(x,d=0,put=[]){
   if(typeof x==='string')return d?JSON.stringify(x):x;
   if(typeof x==='bigint')return x+'n';
   if(typeof x==='function')return '[funkcija '+(x.name||'bez imena')+']';
   if(Object.is(x,-0))return '-0';
   if(x===null||typeof x!=='object')return String(x);
   if(x instanceof Error)return x.name+': '+x.message;
   if(put.includes(x))return '[kružno]';
   if(x instanceof Date)return isNaN(x)?'neispravan datum':x.toISOString();
   if(x instanceof RegExp)return String(x);
   const niz=Array.isArray(x)||ArrayBuffer.isView(x)&&!(x instanceof DataView),ime=x.constructor?.name;
   if(d>3)return niz?'[…]':'{…}';
   const jos=[...put,x],sve=niz?Array.from(x):x instanceof Map||x instanceof Set?[...x]:Object.keys(x),dio=sve.slice(0,100);
   const a=dio.map(k=>x instanceof Map?opis(k[0],d+1,jos)+' => '+opis(k[1],d+1,jos):niz||x instanceof Set?opis(k,d+1,jos):(/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k)?k:JSON.stringify(k))+': '+opis(x[k],d+1,jos));
   if(sve.length>100)a.push('… još '+(sve.length-100));
   const prefiks=ime&&ime!=='Object'&&ime!=='Array'?ime+' ':'',t=a.join(', ');
   return prefiks+(niz?'['+t+']':a.length?'{ '+t+' }':'{}');
  }
  const ispis=v=>(...a)=>pisi(v,a.map(x=>opis(x)).join(' '));
  function tablica(x){
   const ulaz=Array.isArray(x)?x.map((r,i)=>[i,r]):x&&typeof x==='object'?Object.entries(x):null;
   if(!ulaz)return ispis('o')(x);
   const stupci=[],slozen=r=>r!==null&&typeof r==='object';
   for(const [,r] of ulaz)if(slozen(r))for(const k of Object.keys(r))if(!stupci.includes(k)&&stupci.length<30)stupci.push(k);
   const vr=ulaz.some(([,r])=>!slozen(r));
   salji({t:'tablica',s:['#',...stupci,...(vr?['vrijednost']:[])],n:ulaz.length,
    r:ulaz.slice(0,200).map(([i,r])=>[String(i),...stupci.map(k=>slozen(r)&&k in r?opis(r[k]):''),...(vr?[slozen(r)?'':opis(r)]:[])])});
  }
  const log=ispis('o'),err=ispis('e'),nista=()=>{};
  g.console={log,info:log,debug:log,dir:log,warn:err,error:err,trace:log,table:tablica,clear:nista,
   assert:(u,...a)=>{if(!u)err('Tvrdnja nije ispunjena',...a);},
   group:(...a)=>{if(a.length)log(...a);uvlaka+='  ';},groupCollapsed:(...a)=>g.console.group(...a),groupEnd:()=>{uvlaka=uvlaka.slice(2);},
   time:(n='sat')=>{satovi.set(n,sada());},timeEnd:(n='sat')=>{if(satovi.has(n))log(n+': '+(sada()-satovi.get(n)).toFixed(1)+' ms');satovi.delete(n);},
   count:(n='brojač')=>{const k='#'+n;satovi.set(k,(satovi.get(k)||0)+1);log(n+': '+satovi.get(k));}};
  // Isti slučajni brojevi pri ponavljanju nakon unosa (program se tada vrti od početka).
  let z=p.sjeme>>>0;
  Math.random=()=>{z=z+0x6D2B79F5|0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  let u=0;
  g.prompt=(poruka='')=>{
   const s=String(poruka);
   if(u<p.unosi.length){const v=p.unosi[u++];pisi('u',(s&&!/\s$/.test(s)?s+' ':s)+(v===null?'(bez unosa)':v));return v;}
   salji({t:'unos',s:s.slice(0,300)});
   for(;;);// stranica gasi radnik i ponavlja program s novim unosom
  };
  g.alert=log;
  g.readFile=ime=>{const f=p.datoteke.find(x=>x[0]===String(ime));if(!f)throw Error('Nema datoteke "'+ime+'" u projektu');return f[1];};
  function kraj(){if(!gotov){gotov=true;salji({t:'gotovo'});}}
  function provjeri(){if(glavni&&!cekaju.size)kraj();}
  function greska(e,poruka,redak){
   if(gotov)return;
   let r=redak;
   if(!r){const m=/blob:[^\n]*?:(\d+):\d+/.exec(String(e?.stack||''));r=m?+m[1]:0;}
   salji({t:'greska',s:e instanceof Error?e.name+': '+e.message:poruka||opis(e),l:r});kraj();
  }
  slusaj('error',e=>{e.preventDefault();greska(e.error,e.message,e.lineno);});
  slusaj('unhandledrejection',e=>{e.preventDefault();greska(e.reason,'Odbijeno obećanje: '+opis(e.reason),0);});
  const samoF=f=>{if(typeof f!=='function')throw TypeError('Prvi argument mora biti funkcija');};
  g.setTimeout=(f,ms,...a)=>{samoF(f);const id=kasnije(()=>{try{f(...a);}finally{cekaju.delete(id);kasnije(provjeri,0);}},ms);cekaju.add(id);return id;};
  g.setInterval=(f,ms,...a)=>{samoF(f);const id=ponavljaj(()=>f(...a),ms);cekaju.add(id);return id;};
  g.clearTimeout=g.clearInterval=id=>{prekini(id);if(cekaju.delete(id))kasnije(provjeri,0);};
  // Poruka stranice čeka da glavni dio koda završi.
  slusaj('message',()=>{glavni=true;kasnije(provjeri,0);});
 }

 const radnik=tekst=>{const url=URL.createObjectURL(new Blob([tekst],{type:'text/javascript'}));try{return new Worker(url);}finally{setTimeout(()=>URL.revokeObjectURL(url),10000);}};
 // import() je sintaksa i ne može se ukloniti iz radnika, a CSP bi dopustio vlastitu adresu. eval ne radi,
 // pa je sav kod koji se može izvršiti u ovom tekstu i dovoljno je odbiti ga prije pokretanja.
 function zabranjeno(kod){
  // Namjerno strogo: i svaki komentar iza riječi import (i onaj u obliku HTML-a) znači odbijanje, da se zagrada ne može sakriti.
  const m=/\bimport\b\s*[(./<-]/.exec(kod);
  return m?kod.slice(0,m.index).split('\n').length:0;
 }
 // Prazan niz ako je sintaksa ispravna, inače [poruka, redak]. Ne izvršava nijednu naredbu koda.
 function sintaksa(kod,na){
  const w=radnik('throw 0;'+kod+'\n');
  const kraj=x=>{w.terminate();na(x);};
  w.onerror=e=>{
   e.preventDefault();
   // Firefox za neispravnu sintaksu šalje događaj bez poruke i retka. Safari iz samostalne datoteke (file://) skriva
   // svaku poruku, pa se ispravan kod ne može razlikovati od neispravnog i ne pokreće se.
   const s=e.message===undefined?'SyntaxError: kod nije ispravno napisan':String(e.message).replace(/^Uncaught\s+/,'');
   kraj(/SyntaxError/.test(s)?[s,e.lineno]:/(^|\s)0$/.test(s)?[]:/Script error/.test(s)?['Samostalna datoteka']:[s||'Kod se ne može pokrenuti',e.lineno]);
  };
  return w;
 }
 const tekst=(x,n)=>typeof x==='string'?x.slice(0,n):'';
 // Poruka radnika u poznatom obliku ili null.
 function poruka(m){
  if(!m||typeof m!=='object')return null;
  switch(m.t){
   case 'ispis':return {t:'ispis',v:['o','e','u'].includes(m.v)?m.v:'o',s:tekst(m.s,MAX.znakova)};
   case 'tablica':{
    if(!Array.isArray(m.s)||!Array.isArray(m.r))return null;
    const s=m.s.slice(0,32).map(x=>tekst(x,200));
    return {t:'tablica',s,r:m.r.slice(0,200).filter(Array.isArray).map(r=>s.map((_,i)=>tekst(r[i],500))),n:Number.isSafeInteger(m.n)&&m.n>=0?m.n:m.r.length};
   }
   case 'unos':return {t:'unos',s:tekst(m.s,300)};
   case 'greska':return {t:'greska',s:tekst(m.s,2000),l:Number.isSafeInteger(m.l)&&m.l>0?m.l:0};
   case 'izolacija':return {t:'izolacija',s:tekst(m.s,300)};
   case 'gotovo':case 'skraceno':return {t:m.t};
  }
  return null;
 }
 // na(dogadaj): ispis, tablica, skraceno, unos, greska, izolacija, gotovo. Nakon unos, greska, izolacija i gotovo radnik je ugašen.
 // Vraća {zaustavi}. Unos: pozovi ponovno s istim sjemenom i dopunjenim popisom unosi.
 function pokreni({kod,datoteke=[],unosi=[],sjeme=1,na}){
  let w=null,ziv=true,n=0;
  const ugasi=()=>{ziv=false;w?.terminate();w=null;};
  const javi=d=>{if(!ziv)return;if(!['ispis','tablica','skraceno'].includes(d.t))ugasi();na(d);};
  const zadnji=kod.split('\n').length;
  const l=zabranjeno(kod);
  if(l)queueMicrotask(()=>javi({t:'greska',s:'SyntaxError: import() nije dostupan',l}));
  else w=sintaksa(kod,x=>{
   if(!ziv)return;
   if(x.length)return javi({t:'greska',s:x[0],l:Math.min(x[1]||0,zadnji)});
   const uvod='('+okolinaJS+')('+JSON.stringify({dopusteno:DOPUSTENO,max:MAX,sjeme,unosi,datoteke})+','+zastiti+');(function(){\n';
   const pomak=uvod.split('\n').length-1;
   w=radnik(uvod+kod+'\n}).call(globalThis);');
   w.onmessage=e=>{
    const d=poruka(e.data);
    if(!ziv||!d)return;
    if(++n>MAX.poruka)return javi({t:'greska',s:'Previše ispisa',l:0});
    if(d.t==='greska')d.l=d.l>pomak?Math.min(d.l-pomak,zadnji):0;
    javi(d);
   };
   w.onerror=e=>{e.preventDefault();javi({t:'greska',s:String(e.message||'Radnik se nije pokrenuo').slice(0,2000),l:0});};
   w.postMessage(0);
  });
  return {zaustavi:ugasi};
 }

 // Kratko objašnjenje česte pogreške. Poruke preglednika se razlikuju, pa svaki uzorak pokriva Chrome, Safari i Firefox.
 const OBJASNJENJA=[
  [/import\(\) nije/,()=>'Kod radi bez mreže i ne može učitavati druge skripte.'],
  [/^Samostalna datoteka$/,()=>'Ovaj preglednik ne pokreće kod iz samostalne datoteke. Otvori Studio na njegovoj adresi.'],
  [/Previše ispisa/,()=>'Program ispisuje previše redaka. Provjeri uvjet petlje.'],
  [/(?:Can't find variable: (\S+)|ReferenceError: (\S+) is not defined)/,m=>'Ime "'+(m[1]||m[2])+'" nije definirano. Provjeri je li napisano jednako kao pri deklaraciji.'],
  [/before initialization|uninitialized/,()=>'Varijabla se koristi prije retka u kojem je deklarirana.'],
  [/constant variable|readonly property|invalid assignment to const/,()=>'Vrijednost deklarirana s const ne može se promijeniti. Upotrijebi let.'],
  [/is not a function/,()=>'Poziva se nešto što nije funkcija. Provjeri naziv i zagrade.'],
  [/of (?:undefined|null)|(?:undefined|null) is not an object|is (?:undefined|null)$|has no properties/,()=>'Čita se svojstvo vrijednosti koja ne postoji (undefined ili null). Provjeri indeks ili povratnu vrijednost.'],
  [/not iterable/,()=>'Vrijednost se ne može obilaziti petljom. Očekuje se niz ili drugi popis.'],
  [/call stack|recursion/,()=>'Funkcija poziva samu sebe bez kraja. Provjeri uvjet zaustavljanja.'],
  [/array length|allocation|out of memory/i,()=>'Program traži previše memorije.'],
  [/already been declared|redeclaration|duplicate variable/i,()=>'Isto ime deklarirano je dvaput.'],
  [/return/i,()=>'Naredba return smije biti samo unutar funkcije.'],
  [/await/,()=>'await smije biti samo unutar funkcije označene s async.'],
  [/import|export/,()=>'Datoteke se pokreću pojedinačno, bez import i export.'],
  [/end of (?:input|script)|missing \}|EOF/i,()=>'Kod završava prerano. Vjerojatno nedostaje zatvorena zagrada.'],
  [/missing \)/,()=>'Nedostaje zatvorena okrugla zagrada.'],
  [/string|Invalid or unexpected token/i,()=>'Provjeri navodnike: tekst mora početi i završiti istim znakom u istom retku.'],
  [/SyntaxError/,()=>'Računalo ne razumije ovaj redak. Provjeri zagrade, zareze i navodnike u njemu i u retku iznad.'],
 ];
 function objasni(s){for(const [r,f] of OBJASNJENJA){const m=r.exec(s);if(m)return f(m);}return '';}

 const jezik=ime=>/\.m?js$/i.test(ime)?'js':'';
 return {DOPUSTENO,MAX,zastiti,zabranjeno,poruka,pokreni,objasni,jezik};
})();
if(typeof module!=='undefined')module.exports=PyPokretac;
