'use strict';
// Pristupačnost V13 (P-024 do P-035). Učitava se pred pwa12.js.
var Pristup13=(()=>{
 const broj=n=>Number(Number(n).toFixed(2)).toLocaleString('hr-HR');
 // P-026: tekstualni ekvivalent studija (tablica ili sažetak) uz platno.
 function tablica(opis,naslov,zaglavlje,redovi){
  const t=document.createElement('table'),c=document.createElement('caption');c.textContent=naslov;t.append(c);
  const h=t.createTHead().insertRow();for(const x of zaglavlje){const th=document.createElement('th');th.scope='col';th.textContent=x;h.append(th);}
  const b=t.createTBody();for(const r of redovi){const tr=b.insertRow();r.forEach((x,i)=>{const td=document.createElement(i?'td':'th');if(!i)td.scope='row';td.textContent=x;tr.append(td);});}
  opis.replaceChildren(t);
 }
 // Hrvatska rečenica po studiju. Ključevi i sirove vrijednosti stanja ne idu čitaču zaslona.
 const tocno=n=>Number(n).toLocaleString('hr-HR',{maximumSignificantDigits:4});
 const imena=l=>l.map(x=>x.name).join(', ');
 const OPIS={
  code:s=>'datoteke '+imena(s.files)+'. Otvorena je '+s.files[s.i].name+'.',
  cinema:s=>'kadrovi '+s.shots.map(q=>q.name+' ('+q.sec+' s)').join(', ')+'. Odabran je '+s.shots[s.i].name+'.',
  fashion:s=>{const p=s.pieces[s.i],w=(typeof Pro10==='undefined'?null:Pro10.get('fashion')?.hemWidth)?.(p)??p.hem;return 'modela '+s.pieces.length+'. Odabran je '+p.name+': duljina '+p.d+', rukav '+p.sleeve+', struk '+p.waist+', širina ruba '+(w<p.hem?w+' (ograničena, upisano '+p.hem+')':p.hem)
   +', tkanina '+['jednobojna','pruge','karirana','točkice','kose linije'][p.print]+', ovratnik '+['okrugli','V izrez','četvrtasti'][p.neck]+'.';},
  anatomy:s=>['kostur','obris','vlastita slika'][s.layer]+(s.hide?', oznaka '+s.points.length+', nazivi su skriveni.'
   :', oznake '+imena(s.points)+'.'+(s.points[s.i]?' Odabrana je '+s.points[s.i].name+'.':'')),
  tech:s=>(s.cut?'presjek sklopa':'cijeli sklop')+', provrt '+tocno(s.bore)+' mm, duljina '+tocno(s.length)+' mm, vanjski promjer '+tocno(s.outer)+' mm, razmak dijelova '+tocno(s.spread)+' mm. Vidljivo: '
   +[...['Osovina','Čahura','Prsten'].filter((_,i)=>s.mask&(1<<i)),...(s.more||[]).map((_,i)=>'Prsten '+(i+2))].join(', ')+'.',
  arch:s=>{const kat=i=>i?i+'. kat':'prizemlje',n=s.levels.length,jedna=s.single||s.inside;
   return (n===1?'prizemlje':jedna?'etaža '+kat(s.level)+' (od ukupno '+n+')':'sve etaže ('+n+')')+', pogled '+(s.inside?'iznutra':'izvana')
    +', namještaja '+(jedna?s.levels[s.level].seats.length:s.levels.reduce((t,f)=>t+f.seats.length,0))+'.';},
  art:s=>'slojevi '+s.layers.map(l=>l.name+(l.visible?'':' (skriven)')).join(', ')+'. Odabran je '+s.layers[s.idx].name+'. Podloga '+['glatka','papir','lan'][s.texture]+', '
   +['bez vodilica','perspektiva s jednom točkom','perspektiva s dvije točke'][s.grid]+'.',
  circuit:s=>{
   if(!s.parts)return 'izvor '+tocno(s.volts)+' V, otpornici '+tocno(s.a)+' Ω i '+tocno(s.b)+' Ω, spojeni '+(s.parallel?'paralelno':'serijski')+'.';
   const vrste={V:['Izvor','V'],R:['Otpornik','Ω'],L:['Žaruljica','Ω'],S:['Sklopka'],C:['Kondenzator','F'],H:['Zavojnica','H'],A:['Strujni izvor','A']};
   return s.parts.map(p=>{const [ime,j]=vrste[p.type];return ime+(j?' '+Number(p.n).toLocaleString('hr-HR',{maximumFractionDigits:12})+' '+j:p.type==='S'?(p.n?' zatvorena':' otvorena'):'');}).join(', ')+'. Vodiča: '+s.wires.length+'.';},
  music:s=>'tempo '+s.bpm+(s.notes?', instrument '+['Klavir','Flauta','Orgulje','Sintetizator','Gitara','Bas'][s.instrument]:'')+', nota '+(s.notes||s.seq).length+'.',
  graphic:s=>{
   if(!s.pages)return 'tekst '+[s.heading,s.sub,s.date].filter(Boolean).join(', ')+'.';
   const items=s.pages[s.page].items,text=items.map(i=>i.text).filter(Boolean).join('; ').slice(0,300);
   return 'stranica '+(s.page+1)+' od '+s.pages.length+', objekata '+items.length+'.'+(text?' Tekst: '+text+'.':'');},
  model:s=>({gear:'zupčanik',vase:'vaza',plate:'ploča s provrtima',walls:'zidovi',parts:'tijela iz crteža',obj:'uvezen model'}[s.shape]||'tijelo')+'.'
 };
 function sazetak(key,s,naslov){
  const ime=naslov||(typeof fields!=='undefined'&&fields[key]?.title)||{code:'Programiranje',cinema:'Film i animacija',fashion:'Modni dizajn',anatomy:'Anatomija',tech:'Tehničko crtanje',arch:'Arhitektura',art:'Likovni atelje',circuit:'Elektrotehnika',music:'Glazba',graphic:'Grafički dizajn',model:'3D model'}[key]||key;
  try{return ime+': '+OPIS[key](s);}catch{return ime+'.';}
 }
 function opisi(canvas,key,s,naslov){
  if(!canvas||!canvas.isConnected||!s)return;
  let o=canvas.__opis13;
  if(!o||!o.isConnected){o=document.createElement('div');o.className='srOnly13';o.id='opis13_'+Math.random().toString(36).slice(2,8);canvas.after(o);canvas.__opis13=o;canvas.setAttribute('aria-describedby',o.id);}
  canvas.setAttribute('role','img');
  try{
   const d=typeof Pro10==='undefined'?null:Pro10.get(key)?.describe?.(s); // studio koji sam opisuje sliku: rečenica ili {title, head, rows}
   if(typeof d==='string')o.textContent=d;
   else if(d){if(d.rows?.length)tablica(o,d.title,d.head,d.rows);else o.textContent=d.title;}
   else if(key==='economy'&&Array.isArray(s.rows)){
    let saldo=+s.start||0;
    const redovi=s.rows.map((r,i)=>{
     const q=Math.round(r[0]*(s.volume??100)/100),prihod=q*r[1],rashod=r[3]+r[2]*q,rez=prihod-rashod;saldo+=rez;
     return [(i+1)+'. mjesec',broj(prihod)+' €',broj(rashod)+' €',broj(rez)+' €',broj(saldo)+' €'];
    });
    tablica(o,'Prihodi, rashodi i stanje novca po mjesecima',['Mjesec','Prihodi','Rashodi','Rezultat','Stanje'],redovi);
   }else if(key==='math'&&typeof s.a==='number'){
    const f=x=>Format13.value(s.fn,s.a,s.b,s.c,x);
    if(s.fn===3)o.textContent='Prazna koordinatna mreža.';
    else{
     const ime=['parabola','pravac','sinusoida','','eksponencijalna funkcija','logaritamska funkcija','kosinusoida'][s.fn],red=[];
     for(let x=-10;x<=10;x+=2.5)red.push(['x = '+broj(x),'f(x) = '+(Number.isNaN(f(x))?'nije definirano':broj(f(x)))]);
     tablica(o,'Graf funkcije ('+ime+'), odabrani x = '+broj(s.x)+', f(x) = '+(Number.isNaN(f(s.x))?'nije definirano':broj(f(s.x))),['Točka','Vrijednost'],red);
    }
   }
   else o.textContent=sazetak(key,s,naslov);
  }catch{o.textContent=(naslov||(typeof fields!=='undefined'&&fields[key]?.title)||key)+'.';}
 }
 // P-029: tekst na kanvasu studija nikad manji od 12 CSS piksela na zaslonu (kanvas je 600 px širok i skalira se).
 let skala=1;
 function skalaTeksta(canvas,vrati){
  const prije=skala;
  if(canvas===null){skala=vrati||1;return prije;}
  const w=canvas&&canvas.isConnected?canvas.clientWidth:0;
  skala=w>0&&w<600?600/w:1;return prije;
 }
 const najmanjiTekst=()=>Math.min(24,12*skala);
 return {opisi,sazetak,broj,skalaTeksta,najmanjiTekst};
})();


// Fokus u dijalogu (P-024, P-025).
(function(){
 const dlg=document.getElementById('dialog'),naslov=document.getElementById('modalName');
 if(!dlg||!naslov||typeof Kuke.modal!=='function')return;
 naslov.tabIndex=-1;naslov.setAttribute('aria-live','polite');
 // Stog pokretača: fokus se nakon zatvaranja vraća na element koji je otvorio dijalog.
 let pokretac=null;
 Kuke.omotaj('modal',izvorni=>function(title,page){
  const bioOtvoren=dlg.open;
  if(!bioOtvoren){const a=document.activeElement;pokretac=a&&a!==document.body?a:null;}
  const r=izvorni.apply(this,arguments);
  // Sadržaj se gradi nakon povratka iz modal(); fokus ide na naslov čim je gotov.
  // Na sporom uređaju sličica zna kasniti: ako je korisnik dotad tipkovnicom već otišao dalje, fokus mu se ne otima.
  const korak=(dlg.__korak=(dlg.__korak||0)+1);let polazni=null;
  queueMicrotask(()=>{polazni=document.activeElement;});
  requestAnimationFrame(()=>{
   if(dlg.__korak!==korak||!dlg.open)return;
   const a=document.activeElement;
   if(!a||a===document.body||!dlg.contains(a)||!a.isConnected||a.id==='close'||bioOtvoren&&a===polazni)naslov.focus({preventScroll:true});
  });
  return r;
 });
 dlg.addEventListener('close',()=>{
  const p=pokretac;pokretac=null;
  requestAnimationFrame(()=>{
   const a=document.activeElement;
   if((!a||a===document.body)&&p&&p.isConnected&&!p.disabled&&!p.closest('[hidden]'))p.focus({preventScroll:true});
  });
 });
})();

// P-027: tekstualni ekvivalent reprodukcije. Popis događaja uz klizač, aria-valuetext s vremenom i vrstom događaja.
(function(){
 const seek=document.getElementById('seek');
 if(!seek||typeof Kuke.timeUI!=='function'||typeof Kuke.plan!=='function')return;
 const popis=document.createElement('ol');popis.className='srOnly13';popis.id='popisDogadaja13';popis.setAttribute('aria-label','Događaji u reprodukciji');
 seek.parentNode.after(popis);seek.setAttribute('aria-describedby','popisDogadaja13');
 let redovi=[];
 const vrsta=s=>{
  if(s.e||s.tool==='text')return s.e&&s.e.kind==='paste'?'lijepljenje teksta':s.e&&s.e.kind==='undo'?'poništen tekst':s.e&&s.e.kind==='redo'?'ponovljen tekst':'tekst';
  if(s.media)return 'studio '+((s.media.label||'').slice(0,40)||'');
  if(s.tool==='eraser')return 'gumica';
  return 'potez olovkom';
 };
 const opis=r=>{const v=vrsta(r.s).trim();let k='';try{k=Papers.key(r.s);}catch{}return v+(k!==''?', skica '+k:'');};
 function izgradi(){
  const dijelovi=(timeline.ordered||timeline.parts||[]).slice().sort((a,b)=>a.start-b.start);
  redovi=[];
  for(const p of dijelovi){
   const o=opis(p),z=redovi.at(-1);
   if(z&&z.opis===o&&p.start-z.kraj<1500){z.kraj=p.end;z.n++;continue;}
   redovi.push({start:p.start,kraj:p.end,opis:o,n:1});
  }
  while(redovi.length>300){ // spoji najbliže susjedne redove da popis ostane čitljiv
   const m=[];for(let i=0;i<redovi.length;i+=2){const a=redovi[i],b=redovi[i+1];m.push(b?{start:a.start,kraj:b.kraj,opis:a.opis===b.opis?a.opis:a.opis+' i dalje',n:a.n+b.n}:a);}
   redovi=m;
  }
  popis.replaceChildren(...redovi.map(r=>{const li=document.createElement('li');li.textContent=displayTime(r.start)+', '+r.opis+(r.n>1?' ('+r.n+' radnji)':'');return li;}));
  aktiviraj.zadnji=-2;
 }
 function trenutni(t){
  let lo=0,hi=redovi.length-1,i=-1;
  while(lo<=hi){const m=(lo+hi)>>1;if(redovi[m].start<=t){i=m;lo=m+1;}else hi=m-1;}
  return i;
 }
 function aktiviraj(){
  const t=review?position:0,i=trenutni(t);
  seek.setAttribute('aria-valuetext',displayTime(t)+(i>=0?', '+redovi[i].opis:'')+' od '+displayTime(timeline.end));
  if(aktiviraj.zadnji!==i){
   popis.children[aktiviraj.zadnji]?.removeAttribute('aria-current');
   if(i>=0)popis.children[i]?.setAttribute('aria-current','step');
   aktiviraj.zadnji=i;
  }
 }
 aktiviraj.zadnji=-2;
 Kuke.omotaj('timeUI',izvTime=>function(){izvTime.apply(this,arguments);aktiviraj();});
 Kuke.omotaj('plan',izvPlan=>function(){izvPlan.apply(this,arguments);izgradi();aktiviraj();});
 izgradi();aktiviraj();
})();

// P-034: u vodoravnom položaju na niskom zaslonu traka reprodukcije se prikazuje dodirom.
(function(){
 const gumb=document.createElement('button');gumb.id='traka13';gumb.type='button';
 // Mobitel na boku ima u zaglavlju samo ikonu, ostali niski zasloni plutajući gumb s natpisom (access.css).
 const natpis=el('span','Reprodukcija',gumb);natpis.className='long13';gumb.prepend(iconEl('more'));gumb.title='Više alata i reprodukcija';
 gumb.setAttribute('aria-controls','player');gumb.setAttribute('aria-expanded','false');
 document.querySelector('#app>header').append(gumb);
 const mjeri=()=>{
  const f=document.getElementById('player'),s=document.getElementById('statusLine');
  document.body.style.setProperty('--t13f',(f?f.offsetHeight:90)+'px');
  document.body.style.setProperty('--t13s',(s?s.offsetHeight:44)+'px');
  const k=document.getElementById('sketchBar');document.body.style.setProperty('--t13k',(k&&!k.hidden?k.offsetHeight:0)+'px');
 };
 gumb.onclick=()=>{
  const otvoreno=document.body.classList.toggle('ladica13');
  gumb.setAttribute('aria-expanded',String(otvoreno));natpis.textContent=otvoreno?'Sakrij traku':'Reprodukcija';
  if(otvoreno)requestAnimationFrame(mjeri);
 };
})();

// Mobitel na boku u Safariju na iPhoneu: Safari skriva svoju traku samo kad korisnik pomiče dokument, a Studio ga inače
// ne pomiče. Samo ondje je dokument viši od zaslona (access.css, .pomak14), pa ga povlačenje po zaglavlju ili stupcima
// alata pomakne i traka nestane. Uputa se prikazuje jednom, u traci na dnu koja ne prekriva alate.
(function(){
 const ua=navigator.userAgent,root=document.documentElement,VIDENO='ductura.skice.v1.traka14';
 if(!/iPhone|iPod/.test(ua)||!/Version\/\d.*Safari\//.test(ua)||/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua))return;
 if(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)return;
 const bok=matchMedia('(orientation:landscape) and (max-height:500px) and (max-width:1050px) and (pointer:coarse)');
 // Visina ovog elementa je dio zaslona koji Safarijeva traka još zauzima.
 const mjera=el('div','',document.body);mjera.id='mjera14';mjera.setAttribute('aria-hidden','true');
 const uputa=el('div','',document.body,'traka13');uputa.id='uputa14';uputa.setAttribute('role','status');uputa.hidden=true;
 let gotovo=false;try{gotovo=!!localStorage.getItem(VIDENO);}catch{}
 const zavrsi=()=>{gotovo=true;uputa.hidden=true;try{localStorage.setItem(VIDENO,'1');}catch{}};
 el('span','Povuci zaglavlje prema gore za cijeli zaslon.',uputa);btn('U redu',zavrsi,'',uputa);
 // Povratak kroz povijest (Natrag u dijalogu) ne smije vratiti stari pomak dokumenta, a s njim i traku.
 history.scrollRestoration='manual';
 // Pokazivač koji crta. Dok traje, visina, razmaci i uputa ostaju kakvi su bili, pa se platno ne mijenja usred poteza.
 let crta=null;
 const DRZI=['--visina14','--hit','--traka','--dno'],PLATNA='#surface,.boardStage>canvas,.proView10 canvas';
 function stanje(){
  if(crta!==null)return;
  const ukljuceno=bok.matches,vidi=ukljuceno&&mjera.offsetHeight>20;
  if(!ukljuceno&&root.classList.contains('pomak14'))scrollTo(0,0);
  root.classList.toggle('pomak14',ukljuceno);root.classList.toggle('traka14',vidi);
  if(ukljuceno&&!vidi&&uputa.offsetHeight)zavrsi();
  uputa.hidden=gotovo||!vidi;
 }
 const pusti=()=>{if(crta!==null)return;for(const p of DRZI)document.body.style.removeProperty(p);stanje();};
 bok.addEventListener('change',()=>{crta=null;pusti();});new ResizeObserver(stanje).observe(mjera);stanje();
 document.addEventListener('pointerdown',e=>{
  if(!root.classList.contains('pomak14')||!e.target.closest?.(PLATNA)||(crta!==null&&e.pointerType!=='pen'))return;
  crta=e.pointerId;
  const {style}=document.body,sada=getComputedStyle(document.body),visina=$('app').offsetHeight+'px';
  for(const p of DRZI)style.setProperty(p,p==='--visina14'?visina:sada.getPropertyValue(p)||'0px');
 },true);
 // Drugi prst ne prekida potez; otpušta se samo s pokazivačem koji crta, nakon što platno primi kraj poteza.
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
  if(e.pointerId===crta){crta=null;setTimeout(pusti);}
 },true);
})();

// P-032: virtualna tipkovnica u dijalozima (svako polje u svakom otvorenom dijalogu: naziv rada, mapa, pretraga, brojevi
// u studijima, kod prijenosa, paleta naredbi). Na iOS-u se raspored ne smanjuje, pa dijalog slijedi visualViewport;
// aktivno polje se pomiče u vidljivi dio. Chrome na Androidu smanjuje raspored sam (interactive-widget=resizes-content):
// tada dijalog već prati 100dvh, a polje se samo dovodi u vidljivi dio uz rub (scroll-margin u access.css).
var Tipkovnica13=(()=>{
 const vv=()=>window.visualViewport;
 const polje=e=>!!e&&e.matches&&e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=color]):not([type=file]),textarea,select,[contenteditable=true],[contenteditable=""]');
 const dijalogOd=e=>e&&e.closest?e.closest('dialog[open]'):null;
 let postavljen=null,prst=false,dodir=0;
 // stranica se ne pomiče pod prstom: odgođeni pomak na polje ne smije doći između dodira i klika na gumb
 const pomakni=(a,block)=>requestAnimationFrame(()=>{if(!prst)a.scrollIntoView({block,inline:'nearest'});});
 document.addEventListener('pointerdown',()=>{prst=true;dodir++;},true);
 for(const t of ['click','pointercancel'])document.addEventListener(t,()=>{prst=false;},true);
 document.addEventListener('pointerup',()=>setTimeout(()=>{prst=false;},400),true);
 // Najveća visina rasporeda pri ovoj širini: niži raspored od nje znači da ga je smanjila tipkovnica (resizes-content).
 let puna={w:innerWidth,h:innerHeight};
 function smanjen(){
  if(innerWidth!==puna.w)puna={w:innerWidth,h:innerHeight};else puna.h=Math.max(puna.h,innerHeight);
  return puna.h-innerHeight>115;
 }
 addEventListener('resize',()=>smanjen());
 function otvorena(visina,unutarnja,aktivni){return polje(aktivni)&&unutarnja-visina>115;}
 function primijeni(dovedi=false){
  const v=vv(),a=document.activeElement,d=dijalogOd(a);
  if(!v||!d||!polje(a)){ocisti();return;}
  // Kasni pomak uz smanjeni prozor zadržava već prepoznatu tipkovnicu samo u istom dijalogu.
  // Sam pomak ne pokreće prilagodbu; ova grana ne vrijedi pri zumu.
  const nastaviPomak=postavljen===d&&v.scale<=1.05&&v.offsetTop>115&&innerHeight>v.height;
  if(!otvorena(v.height,innerHeight,a)&&!nastaviPomak){
   ocisti();
   // raspored se smanjio sam (resizes-content): dovedi polje u vidljivi dio. Bez tipkovnice se ne pomiče ništa: fokus je
   // ili sam doveo polje u prikaz, ili ga je pozivatelj namjerno postavio uz preventScroll (npr. novi grafikon).
   if(dovedi&&smanjen())pomakni(a,'nearest');
   return;
  }
  if(postavljen&&postavljen!==d)ocisti();
  postavljen=d;
  document.documentElement.classList.add('kbd13');
  document.documentElement.style.setProperty('--vvh13',Math.round(v.height)+'px');
  d.style.top=Math.round(v.offsetTop)+'px';d.style.bottom=Math.max(0,Math.round(innerHeight-v.offsetTop-v.height))+'px';
  pomakni(a,'center');
 }
 function ocisti(){
  if(postavljen){postavljen.style.top='';postavljen.style.bottom='';postavljen=null;}
  if(!document.documentElement.classList.contains('kbd13'))return;
  document.documentElement.classList.remove('kbd13');
  document.documentElement.style.removeProperty('--vvh13');
 }
 document.addEventListener('focusin',e=>{if(dijalogOd(e.target)&&polje(e.target)){const n=dodir;setTimeout(()=>primijeni(n===dodir),320);}});
 document.addEventListener('focusout',()=>setTimeout(()=>{if(!polje(document.activeElement))ocisti();},60));
 if(vv()){vv().addEventListener('resize',()=>primijeni(true));vv().addEventListener('scroll',()=>primijeni(false));}
 document.addEventListener('close',ocisti,true);// događaj close ne propagira, pa hvatanje u fazi snimanja
 return {otvorena,primijeni};
})();

// P-035: geste za poništavanje. Dodir s dva prsta poništava, s tri ponavlja; samo kad olovka nije aktivna.
// Isključuje se u postavkama (localStorage: studio13.geste = '0').
var Geste13=(()=>{
 const KLJUC='studio13.geste';
 const ukljucene=()=>{try{return localStorage.getItem(KLJUC)!=='0';}catch{return true;}};
 const postavi=v=>{try{localStorage.setItem(KLJUC,v?'1':'0');}catch{}};
 const povrsina=document.getElementById('surface');
 if(!povrsina)return {ukljucene,postavi};
 const dodiri=new Map();let pocetak=0,najvise=0,pomak=0,olovka=0,tocka=new Map(),smije=true;
 const ide=()=>ukljucene()&&!document.getElementById('dialog').open&&!document.body.classList.contains('keyboard');
 povrsina.addEventListener('pointerdown',e=>{
  if(e.pointerType==='pen'){olovka=performance.now();dodiri.clear();najvise=0;return;}
  if(e.pointerType!=='touch')return;
  if(dodiri.size===0){pocetak=performance.now();najvise=0;pomak=0;tocka.clear();smije=true;}
  // Gesta vrijedi samo kad prst ne crta (olovka je aktivna ili je prst postavljen na pomicanje).
  if(typeof Ink!=='undefined'&&Ink.input.role(e)!=='navigate')smije=false;
  dodiri.set(e.pointerId,1);tocka.set(e.pointerId,[e.clientX,e.clientY]);najvise=Math.max(najvise,dodiri.size);
 },true);
 povrsina.addEventListener('pointermove',e=>{
  const t=tocka.get(e.pointerId);if(t)pomak=Math.max(pomak,Math.hypot(e.clientX-t[0],e.clientY-t[1]));
 },true);
 const kraj=e=>{
  if(!dodiri.has(e.pointerId))return;
  dodiri.delete(e.pointerId);
  if(dodiri.size)return;
  const trajanje=performance.now()-pocetak,n=najvise;najvise=0;
  const nedavnaOlovka=performance.now()-olovka<800;
  if(e.type==='pointerup'&&ide()&&smije&&!nedavnaOlovka&&trajanje<350&&pomak<12&&(n===2||n===3)){
   const a=document.getElementById(n===2?'undo':'redo');
   if(a&&!a.disabled){a.click();const t=document.getElementById('toast');if(!t)announce(n===2?'Poništeno':'Ponovljeno');}
  }
 };
 povrsina.addEventListener('pointerup',kraj,true);povrsina.addEventListener('pointercancel',kraj,true);
 function announce(t){let r=document.getElementById('geste13live');if(!r){r=document.createElement('div');r.id='geste13live';r.className='srOnly13';r.setAttribute('role','status');document.body.append(r);}r.textContent='';setTimeout(()=>{r.textContent=t;},30);}
 return {ukljucene,postavi};
})();
