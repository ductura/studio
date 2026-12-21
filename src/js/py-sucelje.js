'use strict';
// Ploča za pokretanje u studiju Programiranje: Pokreni, Zaustavi, unos, ispis i pogreška s retkom.
// Ispis zadnjeg pokretanja sprema se u stanje kao s.out ({f,ok,p}), skraćen, i briše se čim se kod promijeni;
// starija stanja nemaju out i vrijede kao i prije. Spremljeni ispis se samo prikazuje, nikad ne pokreće kod.
const PySucelje=(()=>{
 const GRANICA={tekst:6000,redaka:30,stupaca:10,celija:60,sve:200000};
 const PRIMJERI=[
  {n:'Prosjek i najveća vrijednost',f:'prosjek.js',b:'// Primjer s izmišljenim mjerenjima temperature (°C).\nconst mjerenja = [18.2, 19.5, 21.1, 20.4, 17.8];\n\nlet zbroj = 0;\nfor (const t of mjerenja) {\n  zbroj += t;\n}\nconst prosjek = zbroj / mjerenja.length;\n\nconsole.log("Broj mjerenja:", mjerenja.length);\nconsole.log("Prosjek:", prosjek.toFixed(2));\nconsole.log("Najveća:", Math.max(...mjerenja));\n\n// Zadatak: ispiši i koliko je mjerenja iznad prosjeka.\n'},
  {n:'Pogodi broj (unos)',f:'pogodi.js',b:'// prompt() traži unos ispod koda.\nconst tajni = 1 + Math.floor(Math.random() * 20);\nlet pokusaj = 0, broj;\n\ndo {\n  broj = Number(prompt("Pogodi broj od 1 do 20:"));\n  pokusaj++;\n  if (broj < tajni) console.log("Veći je.");\n  if (broj > tajni) console.log("Manji je.");\n} while (broj !== tajni && pokusaj < 6);\n\nconsole.log(broj === tajni ? "Točno!" : "Bio je " + tajni);\n\n// Zadatak: ispiši i broj pokušaja.\n'},
  {n:'Sortiranje i tablica',f:'sortiranje.js',b:'// Sortiranje umetanjem i prikaz koraka u tablici.\nconst niz = [7, 3, 9, 1, 5];\nconst koraci = [];\n\nfor (let i = 1; i < niz.length; i++) {\n  const x = niz[i];\n  let j = i - 1;\n  while (j >= 0 && niz[j] > x) {\n    niz[j + 1] = niz[j];\n    j--;\n  }\n  niz[j + 1] = x;\n  koraci.push({ korak: i, umetnuto: x, niz: niz.join(" ") });\n}\n\nconsole.table(koraci);\n\n// Zadatak: prebroji usporedbe i dodaj ih u tablicu.\n'},
 ];
 // Spremljeno (moguće tuđe ili novije) u poznat oblik; nepoznati dijelovi se preskaču.
 const valjan=o=>o===undefined||!!o&&typeof o==='object'&&typeof o.f==='string'&&o.f.length<=55&&Array.isArray(o.p)&&JSON.stringify(o).length<=GRANICA.sve;
 const nizovi=a=>Array.isArray(a)&&a.every(x=>typeof x==='string');
 const dijelovi=o=>o.p.filter(x=>Array.isArray(x)&&(['o','e','u'].includes(x[0])?typeof x[1]==='string':x[0]==='t'&&nizovi(x[1])&&Array.isArray(x[2])&&x[2].every(nizovi)));
 function sazmi(ime,ok,p){
  let ostaje=GRANICA.tekst;const izlaz=[];
  // Pogreška je na kraju, pa se kratki tekst uzima s početka, a zadnji dio čuva uvijek.
  const zadnji=p.at(-1);
  if(zadnji&&zadnji[0]==='e')ostaje-=Math.min(1000,zadnji[1].length);
  for(const x of p){
   if(x===zadnji&&x[0]==='e'){izlaz.push(['e',x[1].slice(0,1000)]);break;}
   if(ostaje<=0){izlaz.push(['o','… ispis je skraćen u bilježnici']);if(zadnji[0]==='e')izlaz.push(['e',zadnji[1].slice(0,1000)]);break;}
   if(x[0]==='t'){
    const s=x[1].slice(0,GRANICA.stupaca).map(v=>v.slice(0,GRANICA.celija)),r=x[2].slice(0,GRANICA.redaka).map(q=>q.slice(0,GRANICA.stupaca).map(v=>v.slice(0,GRANICA.celija)));
    ostaje-=JSON.stringify(r).length;izlaz.push(['t',s,r,x[3]]);
   }else{izlaz.push([x[0],x[1].slice(0,ostaje)]);ostaje-=x[1].length;}
  }
  return {f:ime.slice(0,55),ok:ok?1:0,p:izlaz};
 }
 // Retci za sliku okvira: [vrsta, tekst].
 const redci=o=>dijelovi(o).flatMap(x=>x[0]==='t'?[['h',x[1].join('  |  ')],...x[2].map(r=>['o',r.join('  |  ')])]:x[1].split('\n').map(s=>[x[0],s]));

 function dio(x,parent){
  if(x[0]!=='t'){el('span',x[1]+'\n',parent,'pyRed py-'+x[0]);return;}
  const okvir=el('div','',parent,'pyTablica'),t=el('table','',okvir),h=el('tr','',el('thead','',t)),b=el('tbody','',t);
  for(const s of x[1])el('th',s,h).scope='col';
  for(const r of x[2]){const tr=el('tr','',b);for(const v of r)el('td',v,tr);}
  if(x[3]>x[2].length)el('small','Prikazano '+x[2].length+' od '+x[3]+' redaka.',okvir);
 }
 // ui: pomoćnici iz fields10; datoteka(): otvorena datoteka; polje: textarea s kodom.
 function ploca(ui,datoteka,polje){
  const {s,panel,commit,save,alive}=ui;
  const red=ui.row(),pokreni=ui.action(red,'Pokreni',()=>kreni([],1+Math.floor(Math.random()*4e9)));
  const stani=ui.action(red,'Zaustavi',()=>zaustavi('Zaustavljeno'));
  const stanje=el('small','',red,'pyStanje');stanje.setAttribute('role','status');
  pokreni.classList.add('go10','pyPokreni');pokreni.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');
  const unos=el('form','',panel,'pyUnos');unos.hidden=true;
  const natpis=el('label','',unos),pitanje=el('span','',natpis),upis=el('input','',natpis);
  upis.type='text';upis.autocomplete='off';upis.autocapitalize='off';upis.spellcheck=false;upis.maxLength=2000;
  const potvrdi=btn('Unesi',()=>{},'f10action',unos);potvrdi.type='submit';
  const ispis=el('div','',panel,'pyIspis');ispis.tabIndex=0;ispis.setAttribute('role','region');ispis.setAttribute('aria-label','Ispis programa');
  const greska=el('div','',panel,'pyGreska');greska.hidden=true;greska.setAttribute('role','alert');
  let posao=null,p=[],cekaPrikaz=[],okvir=0,sat=0,pocetak=0,ulaz=null;
  const radi=()=>!!posao;
  function gumbi(){
   const moze=!!PyPokretac.jezik(datoteka().name);
   pokreni.disabled=!moze||radi();stani.disabled=!radi()&&unos.hidden;
   if(!radi()&&unos.hidden&&!moze)stanje.textContent='Pokretanje radi za datoteke .js. Ostale možeš uređivati.';
   else if(!radi()&&unos.hidden&&/^Pokretanje/.test(stanje.textContent))stanje.textContent='';
  }
  function ocisti(){cancelAnimationFrame(okvir);okvir=0;cekaPrikaz=[];p=[];ispis.replaceChildren();ispis.hidden=true;greska.hidden=true;greska.replaceChildren();}
  function dodaj(x){
   const z=p.at(-1);
   if(z&&z[0]===x[0]&&x[0]!=='t')z[1]+='\n'+x[1];else p.push([...x]);
   cekaPrikaz.push(x);
   if(!okvir)okvir=requestAnimationFrame(prikazi);
  }
  function prikazi(){
   okvir=0;if(!cekaPrikaz.length)return;
   const f=document.createDocumentFragment();for(const x of cekaPrikaz)dio(x,f);cekaPrikaz=[];
   ispis.hidden=false;ispis.append(f);ispis.scrollTop=ispis.scrollHeight;
  }
  function gotovo(ok,poruka){
   clearInterval(sat);posao=null;unos.hidden=true;prikazi();
   stanje.textContent=poruka;gumbi();
   s.out=sazmi(datoteka().name,ok,p);commit('Pokrenuto · '+datoteka().name);
  }
  function zaustavi(poruka){
   if(!radi()&&unos.hidden)return;
   posao?.zaustavi();gotovo(false,poruka);
  }
  function naRedak(l){
   const a=polje.value.split('\n'),od=a.slice(0,l-1).reduce((n,x)=>n+x.length+1,0);
   polje.focus();polje.setSelectionRange(od,od+(a[l-1]||'').length);
   polje.scrollTop=Math.max(0,(l-4)*polje.scrollHeight/a.length);
  }
  function pogreska(d){
   const sto=(d.l?'Redak '+d.l+': ':'')+d.s,zasto=PyPokretac.objasni(d.s);
   greska.hidden=false;el('strong',sto,greska);if(zasto)el('p',zasto,greska);
   if(d.l)btn('Prikaži redak '+d.l,()=>naRedak(d.l),'f10action',greska);
   const z=p.length;p.push(['e',sto+(zasto?'\n'+zasto:'')]);
   gotovo(false,z?'Prekinuto zbog pogreške':'Pogreška');
  }
  function kreni(unosi,sjeme){
   const f=datoteka();if(radi()||!PyPokretac.jezik(f.name))return;
   save?.();// spremi prije pokretanja: program može potrošiti memoriju kartice
   unos.hidden=true;pocetak=performance.now();stanje.textContent='Radi…';
   let prvo=true;const novo=()=>{if(prvo){prvo=false;ocisti();}};
   clearInterval(sat);sat=setInterval(()=>{stanje.textContent='Radi '+Math.round((performance.now()-pocetak)/1000)+' s…';},1000);
   posao=PyPokretac.pokreni({kod:f.body,datoteke:s.files.map(x=>[x.name,x.body]),unosi,sjeme,na:d=>{
    if(!alive())return;
    novo();
    if(d.t==='ispis')dodaj([d.v,d.s]);
    else if(d.t==='tablica')dodaj(['t',d.s,d.r,d.n]);
    else if(d.t==='skraceno')dodaj(['e','Ispis je predugačak, ostatak se ne prikazuje.']);
    else if(d.t==='unos'){
     clearInterval(sat);posao=null;prikazi();ulaz={unosi,sjeme};
     pitanje.textContent=d.s||'Unos';upis.value='';unos.hidden=false;stanje.textContent='Program čeka unos';gumbi();upis.focus();
    }
    else if(d.t==='greska')pogreska(d);
    else if(d.t==='izolacija')pogreska({s:'Pokretanje nije dostupno u ovom pregledniku jer se kod ne može odvojiti od tvojih radova.',l:0});
    else{if(!p.length)dodaj(['o','Program je završio bez ispisa.']);gotovo(true,'Gotovo za '+((performance.now()-pocetak)/1000).toFixed(2).replace('.',',')+' s');}
   }});
   gumbi();
  }
  unos.onsubmit=e=>{
   e.preventDefault();const v=upis.value,{unosi,sjeme}=ulaz;
   if(unosi.length>=PyPokretac.MAX.unosa){zaustavi('Previše unosa');return;}
   unos.hidden=true;kreni([...unosi,v],sjeme);
  };
  ocisti();
  if(s.out&&valjan(s.out)){
   for(const x of dijelovi(s.out)){p.push(x);cekaPrikaz.push(x);}
   prikazi();stanje.textContent='Zadnje pokretanje · '+s.out.f;
  }
  gumbi();
  return {
   tipka:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();kreni([],1+Math.floor(Math.random()*4e9));}},
   // Kod je promijenjen: spremljeni ispis više ne vrijedi, na zaslonu ostaje označen.
   promjena(){
    if(radi()||!unos.hidden){posao?.zaustavi();posao=null;clearInterval(sat);unos.hidden=true;prikazi();stanje.textContent='Zaustavljeno jer je kod promijenjen';gumbi();}
    if(s.out){delete s.out;stanje.textContent='Ispis je od prethodne inačice koda';}
   },
   gumbi,
   ugasi(){posao?.zaustavi();posao=null;clearInterval(sat);cancelAnimationFrame(okvir);},
  };
 }
 return {GRANICA,PRIMJERI,valjan,dijelovi,sazmi,redci,ploca};
})();
if(typeof module!=='undefined')module.exports=PySucelje;
