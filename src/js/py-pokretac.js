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
 const MAX={znakova:200000,redaka:5000,celija:10,slika:5000,poruka:6000,unosa:200};

 // Sljedeće funkcije šalju se radniku kao tekst: ne smiju koristiti ništa izvan sebe.
 function zastiti(dopusteno){
  'use strict';
  const smije=new Set(dopusteno),kljucevi=o=>Object.getOwnPropertyNames(o).filter(k=>!smije.has(k)),lanac=[];
  for(let o=globalThis;o&&o!==Object.prototype;o=Object.getPrototypeOf(o))lanac.push(o);
  for(const o of lanac)for(const k of kljucevi(o))Reflect.deleteProperty(o,k);
  // Jedino što se u Chromeu ne da ukloniti su dva broja (TEMPORARY, PERSISTENT); broj ne daje pristup ničemu.
  return lanac.flatMap(o=>kljucevi(o).filter(k=>typeof Object.getOwnPropertyDescriptor(o,k).value!=='number'));
 }
 // Zajednička mjera ispisa: tekst, tablice i slike troše isti broj redaka i znakova. Koristi je radnik (da ne zatrpa
 // stranicu porukama) i stranica (jer poruke radnika ne smatra pouzdanima). Ćelija stoji najmanje max.celija znakova, a
 // slika max.slika, jer stranicu opterećuju i kad su prazne. Kad nešto odreže, jednom javi 'skraceno'.
 function mjera(max,salji){
  let znakova=0,redaka=0,skraceno=false;
  const puno=()=>redaka>=max.redaka||znakova>=max.znakova,dosta=()=>{if(!skraceno){skraceno=true;salji({t:'skraceno'});}};
  const cijena=r=>r.reduce((n,x)=>n+Math.max(max.celija,x.length),0);
  return d=>{
   if(d.t==='skraceno'||puno())return dosta();
   if(d.t==='tablica'){
    const s=d.s.slice(0,32).map(x=>String(x).slice(0,200)),r=[];znakova+=cijena(s);
    const ulaz=d.r.slice(0,200);
    for(const x of ulaz){if(puno())break;const q=x.slice(0,32).map(v=>String(v).slice(0,500));r.push(q);znakova+=cijena(q);redaka++;}
    salji({...d,s,r});if(r.length<ulaz.length)dosta();
   }else if(d.t==='slika'){znakova+=max.slika;redaka++;salji(d);}
   else{const s=d.s.slice(0,max.znakova-znakova);znakova+=s.length+1;redaka++;salji({...d,s});if(s.length<d.s.length)dosta();}
  };
 }
 function okolinaJS(p,zastiti,mjera){
  'use strict';
  const g=globalThis,salji=g.postMessage.bind(g),kasnije=g.setTimeout.bind(g),ponavljaj=g.setInterval.bind(g),
   prekini=g.clearTimeout.bind(g),slusaj=g.addEventListener.bind(g),sada=performance.now.bind(performance);
  const ostalo=zastiti(p.dopusteno);
  if(ostalo.length){salji({t:'izolacija',s:ostalo.slice(0,20).join(', ')});throw Error('izolacija');}
  const pokazi=mjera(p.max,salji);let glavni=false,gotov=false,uvlaka='';
  const cekaju=new Set(),satovi=new Map();
  const pisi=(v,s)=>pokazi({t:'ispis',v,s:uvlaka+s});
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
   pokazi({t:'tablica',s:['#',...stupci,...(vr?['vrijednost']:[])],n:ulaz.length,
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

 // SQL: ista zaštita, zatim SQLite (sql-wasm.js iz dodatka). Kod učenika ovdje nije JavaScript, nego podatak.
 function okolinaSQL(p,zastiti,mjera){
  'use strict';
  const g=globalThis,salji=g.postMessage.bind(g),slusaj=g.addEventListener.bind(g);
  const ostalo=zastiti(p.dopusteno);
  if(ostalo.length){salji({t:'izolacija',s:ostalo.slice(0,20).join(', ')});throw Error('izolacija');}
  const pokazi=mjera(p.max,salji);
  const ime=s=>'"'+s.replaceAll('"','""')+'"';
  const prikaz=v=>v===null?'NULL':v instanceof Uint8Array?'[blob, '+v.length+' B]':String(v);
  // Redak prve naredbe u ostatku skripte: preskače praznine i komentare na početku.
  const pocetak=s=>/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/|;)*/.exec(s)[0].length;
  const redak=n=>p.kod.slice(0,n).split('\n').length;
  function baza(SQL){
   const db=new SQL.Database();
   db.exec('PRAGMA foreign_keys=ON');
   for(const t of p.tablice){
    db.run('CREATE TABLE '+ime(t.ime)+' ('+t.stupci.map((s,i)=>ime(s)+' '+t.vrste[i]).join(', ')+')');
    if(!t.redci.length)continue;
    const st=db.prepare('INSERT INTO '+ime(t.ime)+' VALUES ('+t.stupci.map(()=>'?').join(',')+')');
    db.exec('BEGIN');for(const r of t.redci)st.run(r);db.exec('COMMIT');st.free();
    pokazi({t:'ispis',v:'u',s:'Tablica '+t.ime+' iz datoteke '+t.datoteka+' · '+t.redci.length+' redaka'});
    for(const n of t.napomene)pokazi({t:'ispis',v:'e',s:n});
   }
   return db;
  }
  slusaj('message',async e=>{
   let od=0,mjesto=0;
   try{
    const db=baza(await g.initSqlJs({wasmBinary:e.data['sql-wasm.wasm']}));
    const it=db.iterateStatements(p.kod);
    for(;;){
     od=p.kod.length-it.getRemainingSQL().length;mjesto=od+pocetak(p.kod.slice(od));
     const {value:st,done}=it.next();
     if(done)break;
     const stupci=st.getColumnNames(),prije=db.exec('SELECT total_changes()')[0].values[0][0];
     if(stupci.length){
      const r=[];let n=0;
      while(st.step()){if(n<200)r.push(st.get().map(prikaz));n++;}
      pokazi({t:'tablica',s:stupci,r,n});
     }else{
      st.step();
      const n=db.exec('SELECT total_changes()')[0].values[0][0]-prije;
      const m=/^\w+(?:\s+(?:TEMP|TEMPORARY|UNIQUE|TABLE|VIEW|INDEX|TRIGGER)\b)*/i.exec(p.kod.slice(mjesto));
      const rijec=(m?m[0]:'Naredba').toUpperCase().replace(/\s+/g,' ');
      pokazi({t:'ispis',v:'o',s:rijec+(/^(INSERT|UPDATE|DELETE|REPLACE|WITH)/.test(rijec)?' · promijenjeno redaka: '+n:' · izvršeno')});
     }
    }
    db.close();
    salji({t:'gotovo'});
   }catch(x){
    const s=String(x?.message||x),m=/near "([^"]+)"/.exec(s),i=m?p.kod.indexOf(m[1],mjesto):-1;
    salji({t:'greska',s:'SQL: '+s,l:redak(i<0?mjesto:i)});
   }
  });
 }
 // CSV u tablicu: razdjelnik ; , ili tabulator (onaj kojeg u zaglavlju ima najviše), navodnici po RFC 4180.
 // Decimalni zarez i tisućice vrijede samo kad zarez nije razdjelnik. Stupac je broj samo ako su sve neprazne vrijednosti
 // brojevi, a vrijednost s vodećom nulom (šifra, poštanski broj) ostaje tekst. Prazno polje je NULL.
 // "1.000" i "1,000" čitaju se kao u Statistici: drugi znak u istom stupcu odlučuje tiho, inače je decimala i to se kaže.
 function stupac(vrijednosti,zarezDijeli){
  const DVOJBEN=/^[+-]?[1-9]\d{0,2}([.,])\d{3}$/,CIJELI=/^[+-]?(?:0|[1-9]\d*)$/;
  const OBICAN=zarezDijeli?/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i:/^[+-]?(?:0|[1-9]\d*)(?:[.,]\d+)?(?:e[+-]?\d+)?$/i;
  const SKUPINE={',':/^[+-]?[1-9]\d{0,2}(?:(?:\.\d{3})+,\d+|(?:\.\d{3}){2,})$/,'.':/^[+-]?[1-9]\d{0,2}(?:(?:,\d{3})+\.\d+|(?:,\d{3}){2,})$/};
  const znaci={'.':false,',':false};
  if(!zarezDijeli)for(const t of vrijednosti){
   if(DVOJBEN.test(t))continue;
   for(const z of ['.',','])if(SKUPINE[z].test(t))znaci[z]=true;
   const m=OBICAN.exec(t)&&/[.,]/.exec(t);if(m)znaci[m[0]]=true;
  }
  let prvi=null;
  const citaj=t=>{
   const q=!zarezDijeli&&DVOJBEN.exec(t);
   if(q){
    const svoj=q[1],drugi=svoj==='.'?',':'.',tisuce=znaci[drugi]&&!znaci[svoj],broj=Number(tisuce?t.replace(svoj,''):t.replace(',','.'));
    if(!tisuce&&!(znaci[svoj]&&!znaci[drugi]))prvi??={t,broj,znak:svoj};
    return {broj,cijeli:tisuce};
   }
   if(!zarezDijeli)for(const [z,re] of Object.entries(SKUPINE))if(re.test(t))return {broj:Number((z===','?t.replaceAll('.',''):t.replaceAll(',','')).replace(',','.')),cijeli:!t.includes(z)};
   return OBICAN.test(t)?{broj:Number(t.replace(',','.')),cijeli:CIJELI.test(t)}:null;
  };
  return {citaj,dvojba:()=>prvi};
 }
 function csv(tekst,datoteka){
  const t=tekst.replace(/^\uFEFF/,''),prvi=t.split('\n',1)[0].replace(/"[^"]*"/g,'');
  const znak=[';','\t',','].map(z=>[prvi.split(z).length,z]).sort((a,b)=>b[0]-a[0])[0][1];
  const redci=[];let r=[],v='',nav=false,bio=false;
  const polje=()=>{r.push(bio?v:v.trim());v='';bio=false;},red=()=>{polje();if(r.length>1||r[0]!=='')redci.push(r);r=[];};
  for(let i=0;i<t.length;i++){
   const c=t[i];
   if(nav){if(c!=='"')v+=c;else if(t[i+1]==='"'){v+='"';i++;}else nav=false;}
   else if(c==='"'&&!v.trim()){nav=true;bio=true;v='';}
   else if(c===znak)polje();
   else if(c==='\n')red();
   else if(c!=='\r')v+=c;
  }
  if(nav)throw Error('U datoteci '+datoteka+' nedostaje završni navodnik.');
  if(v||r.length)red();
  if(!redci.length)throw Error('Datoteka '+datoteka+' je prazna.');
  const vidjeno=new Set(),stupci=redci[0].map((s,i)=>{let n=s.trim()||'stupac'+(i+1),k=2;const o=n;while(vidjeno.has(n.toLowerCase()))n=o+'_'+k++;vidjeno.add(n.toLowerCase());return n;});
  const los=redci.findIndex(x=>x.length>stupci.length);
  if(los>0)throw Error('Datoteka '+datoteka+', '+(los+1)+'. zapis ima više polja nego zaglavlje.');
  const tijelo=redci.slice(1),napomene=[];
  const stupcevi=stupci.map((naziv,i)=>{
   const a=tijelo.map(x=>x[i]).filter(x=>x!==undefined&&x!==''),{citaj,dvojba}=stupac(a,znak===','),brojevi=a.map(citaj);
   if(a.length&&brojevi.every(Boolean)){
    const d=dvojba();
    if(d)napomene.push('U stupcu „'+naziv+'” iz datoteke '+datoteka+' vrijednost „'+d.t+'” pročitana je kao '+String(d.broj).replace('.',',')+' ('+(d.znak===','?'decimalni zarez':'decimalna točka')+').');
    return {vrsta:brojevi.every(q=>q.cijeli&&Math.abs(q.broj)<1e15)?'INTEGER':'REAL',broj:t=>citaj(t).broj};
   }
   // Stupac koji većinom izgleda kao brojevi: kaže se da je tekst. Šifre s vodećom nulom nisu brojevi.
   const slicni=a.filter(x=>/^[+-]?(?!0\d)\d[\d.,\u00a0 ]*$/.test(x));
   if(a.length&&slicni.length*2>=a.length){const k=brojevi.findIndex(q=>!q);napomene.push('Stupac „'+naziv+'” iz datoteke '+datoteka+' uvezen je kao tekst jer „'+a[k].slice(0,30)+'” nije broj koji se može pročitati. Zbrajanje i usporedba brojeva na njemu neće dati točan rezultat.');}
   return {vrsta:'TEXT'};
  });
  return {datoteka,ime:datoteka.replace(/\.[^.]*$/,'').trim().replace(/[^\p{L}\p{N}_]+/gu,'_')||'tablica',stupci,vrste:stupcevi.map(q=>q.vrsta),napomene,
   redci:tijelo.map(x=>stupci.map((_,i)=>x[i]===undefined||x[i]===''?null:stupcevi[i].broj?stupcevi[i].broj(x[i]):x[i]))};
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
 // PNG u granicama: potpis i dimenzije čitaju se iz zaglavlja, da nepoznata slika ne potroši memoriju kartice.
 function slikaValja(u){
  if(typeof u!=='string'||u.length>400000||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(u))return false;
  const b=atob(u.slice(22,54)),n=i=>b.charCodeAt(i)*16777216+b.charCodeAt(i+1)*65536+b.charCodeAt(i+2)*256+b.charCodeAt(i+3);
  return b.length===24&&n(16)>0&&n(16)<=2000&&n(20)>0&&n(20)<=2000;
 }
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
   case 'slika':return slikaValja(m.u)?{t:'slika',u:m.u,s:tekst(m.s,120)}:null;
   case 'greska':return {t:'greska',s:tekst(m.s,2000),l:Number.isSafeInteger(m.l)&&m.l>0?m.l:0};
   case 'izolacija':return {t:'izolacija',s:tekst(m.s,300)};
   case 'gotovo':case 'skraceno':case 'spremno':return {t:m.t};
  }
  return null;
 }
 // Python se učitava nekoliko sekundi. Dok program čeka unos, sučelje ovako unaprijed pripremi radnik za ponavljanje.
 function pripremiPython({dodatak,sjeme}){
  const {'pyodide.mjs':ucitaj,'pyodide.asm.mjs':jezgra,...paket}=dodatak,procitaj=b=>new TextDecoder().decode(b);
  const w=radnik('('+PyPython.okolina+')('+JSON.stringify({dopusteno:DOPUSTENO,max:MAX,sjeme,brava:PyPython.BRAVA,pomoc:PyPython.POMOC,crtanje:PyPython.CRTANJE})+','+zastiti+','+mjera+');\n'+PyPython.skripta(procitaj(ucitaj),procitaj(jezgra))),red=[];
  for(const vrsta of ['onmessage','onerror'])w[vrsta]=e=>{e.preventDefault();red.push([vrsta,e]);};
  w.postMessage({paket},Object.values(paket));
  return {w,red,zaustavi:()=>w.terminate()};
 }
 // na(dogadaj): spremno (samo Python), ispis, tablica, slika, skraceno, unos, greska, izolacija, gotovo. Nakon unos, greska, izolacija i gotovo radnik je ugašen.
 // na se nikad ne zove prije nego što pokreni vrati rezultat. Vraća {zaustavi}. Unos: pozovi ponovno s istim sjemenom i dopunjenim popisom unosi.
 // dodatak: {ime datoteke: ArrayBuffer} iz PyDodaci.citaj, samo za jezike koji ga traže.
 function pokreni({kod,ime='',jezik='js',dodatak,spreman,datoteke=[],unosi=[],sjeme=1,na}){
  let w=null,ziv=true,n=0,pomak=0;
  const ugasi=()=>{ziv=false;w?.terminate();w=null;};
  const javi=d=>{if(!ziv)return;if(!['ispis','tablica','slika','skraceno','spremno'].includes(d.t))ugasi();na(d);};
  const zadnji=kod.split('\n').length,propusti=mjera(MAX,javi);
  function slusaj(){
   w.onmessage=e=>{
    const d=poruka(e.data);
    if(!ziv||!d)return;
    if(++n>MAX.poruka)return javi({t:'greska',s:'Previše ispisa',l:0});
    if(d.t==='greska')d.l=d.l>pomak?Math.min(d.l-pomak,zadnji):0;
    if(['ispis','tablica','slika','skraceno'].includes(d.t))propusti(d);else javi(d);
   };
   w.onerror=e=>{e.preventDefault();javi({t:'greska',s:String(e.message||'Radnik se nije pokrenuo').slice(0,2000),l:0});};
  }
  if(jezik==='sql'){
   let tablice;
   try{tablice=datoteke.filter(([ime,t])=>/\.csv$/i.test(ime)&&t.trim()).map(([ime,t])=>csv(t,ime));}
   catch(x){queueMicrotask(()=>javi({t:'greska',s:x.message,l:0}));return {zaustavi:ugasi};}
   // Imena knjižnice podižu se prije zaštite, pa su izričito dopuštena.
   w=radnik('('+okolinaSQL+')('+JSON.stringify({dopusteno:[...DOPUSTENO,'initSqlJs','initSqlJsPromise'],max:MAX,kod,tablice})+','+zastiti+','+mjera+');\n'+new TextDecoder().decode(dodatak['sql-wasm.js']));
   slusaj();w.postMessage(dodatak);
   return {zaustavi:ugasi};
  }
  if(jezik==='python'){
   const r=spreman||pripremiPython({dodatak,sjeme});w=r.w;slusaj();
   // Događaji koji su stigli prije pokretanja javljaju se tek kad pozivatelj dobije {zaustavi}: na ih smije dočekati novim pokretanjem.
   queueMicrotask(()=>{
    for(const [vrsta,e] of r.red)if(ziv)w[vrsta](e);
    if(ziv)w.postMessage({kod,ime,datoteke,unosi});
   });
   return {zaustavi:ugasi};
  }
  const l=zabranjeno(kod);
  if(l)queueMicrotask(()=>javi({t:'greska',s:'SyntaxError: import() nije dostupan',l}));
  else w=sintaksa(kod,x=>{
   if(!ziv)return;
   if(x.length)return javi({t:'greska',s:x[0],l:Math.min(x[1]||0,zadnji)});
   const uvod='('+okolinaJS+')('+JSON.stringify({dopusteno:DOPUSTENO,max:MAX,sjeme,unosi,datoteke})+','+zastiti+','+mjera+');(function(){\n';
   pomak=uvod.split('\n').length-1;
   w=radnik(uvod+kod+'\n}).call(globalThis);');
   slusaj();w.postMessage(0);
  });
  return {zaustavi:ugasi};
 }

 // Kratko objašnjenje česte pogreške. Poruke preglednika se razlikuju, pa svaki uzorak pokriva Chrome, Safari i Firefox.
 const OBJASNJENJA=[
  [/^SQL: no such table: (\S+)/,m=>'Tablica '+m[1]+' ne postoji. Napravi je naredbom CREATE TABLE ili dodaj datoteku '+m[1]+'.csv.'],
  [/^SQL: no such column: (\S+)/,m=>'Stupac '+m[1]+' ne postoji. Provjeri naziv i tablicu. Tekst se piše u jednostrukim navodnicima.'],
  [/^SQL: ambiguous column/,()=>'Isti stupac imaju dvije tablice. Napiši i naziv tablice, npr. studenti.id.'],
  [/^SQL: table \S+ already exists/,()=>'Tablica s tim imenom već postoji. Tablice iz datoteka .csv nastaju same.'],
  [/^SQL: (?:UNIQUE|PRIMARY KEY)/,()=>'Vrijednost koja mora biti jedinstvena već postoji u tablici.'],
  [/^SQL: FOREIGN KEY/,()=>'Vanjski ključ pokazuje na redak koji ne postoji.'],
  [/^SQL: NOT NULL/,()=>'Obavezan stupac ostao je bez vrijednosti.'],
  [/^SQL: misuse of aggregate/,()=>'COUNT, SUM i slične funkcije ne idu u WHERE. Uvjet nad skupinom piše se u HAVING.'],
  [/^SQL: incomplete input/,()=>'Naredba nije dovršena. Provjeri zagrade i točku sa zarezom.'],
  [/^SQL: .*syntax error/,()=>'Provjeri naredbu uz označeni redak: redoslijed je SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY.'],
  [/^SQL: \d+ values for|^SQL: table \S+ has \d+ columns/,()=>'Broj vrijednosti nije jednak broju stupaca.'],
  [/^(?:SQL|U datoteci|Datoteka)/,()=>''],
  [/import\(\) nije/,()=>'Kod radi bez mreže i ne može učitavati druge skripte. Odbija se i kad riječ import sa zagradom stoji u tekstu ili komentaru: preimenuj je.'],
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
 function objasni(s){for(const [r,f] of [...(typeof PyPython==='undefined'?[]:PyPython.OBJASNJENJA),...OBJASNJENJA]){const m=r.exec(s);if(m)return f(m);}return '';}

 const jezik=ime=>/\.m?js$/i.test(ime)?'js':/\.sql$/i.test(ime)?'sql':/\.py$/i.test(ime)?'python':'';
 return {DOPUSTENO,MAX,zastiti,mjera,zabranjeno,csv,poruka,slikaValja,pokreni,pripremiPython,objasni,jezik};
})();
if(typeof module!=='undefined')module.exports=PyPokretac;
