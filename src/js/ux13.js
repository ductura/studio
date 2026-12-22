'use strict';
// Studio 13 (UX): postavke sučelja, navigacija, povratak u dijalozima, prvi koraci,
// paleta naredbi, pretraga sadržaja, oznake, ispis i prečaci.
// Nema inline skripti ni on* atributa: sve se veže iz JS-a. Sve ostaje lokalno.
const Ux13=(()=>{
 const root=document.documentElement;
 const KEY='ductura.studio.ux13';
 const read=()=>{try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');return o&&typeof o==='object'?o:{};}catch{return {};}};
 const get=(k,def)=>{const v=read()[k];return v===undefined?def:v;};
 const set=(k,v)=>{try{const o=read();o[k]=v;localStorage.setItem(KEY,JSON.stringify(o));}catch{}};
 const VERSION=typeof Privatnost12!=='undefined'?Privatnost12.VERSION:'12.0.0-dev';
 const NEWS=['Naredbe na Ctrl+K, prečaci na tipkovnici i popis tipkom ?','Pretraga projekata uključuje sadržaj, a projekte možeš označiti oznakama','Ispis bilješke, dijeljenje izvoza i otvaranje datoteka .ductura i .dkopija'];
 const hide=new Set();
 const on=(target,type,fn,opt)=>target.addEventListener(type,fn,opt);
 const typing=t=>!!t&&(t.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(t.tagName));

 // ---------- P-038: alati za fakultet mogu se sakriti ----------
 const FACULTY=/^(Obrana|Mentorstvo|Predlošci)(?![a-zčćšđž])/u;
 const faculty=()=>get('fakultet',true)!==false;
 let sweeping=false;
 function sweep(){
  if(sweeping)return;sweeping=true;
  try{
   const off=!faculty();
   for(const b of document.querySelectorAll('#contents button')){
    const text=(b.textContent||'').trim();
    if(FACULTY.test(text)||b.dataset.faculty13){
     if(off){b.hidden=true;b.dataset.faculty13='1';}else if(b.dataset.faculty13){b.hidden=false;delete b.dataset.faculty13;}
    }
   }
   for(const card of document.querySelectorAll('#contents .road10 section')){
    const group=card.querySelector('small')?.textContent;
    card.hidden=off&&group==='Fakultet';
   }
  }finally{sweeping=false;}
 }
 function applyFaculty(){
  root.dataset.fakultet=faculty()?'on':'off';
  sweep();
 }
 on(document,'DOMContentLoaded',()=>{});
 const contents=$('contents');
 new MutationObserver(()=>{if(!faculty())sweep();}).observe(contents,{childList:true,subtree:true});

 // ---------- P-038: glavna navigacija u dijalozima: Projekti, Studiji, Platno, Više ----------
 const MORE=[['Obrana',()=>defenseMenu8(),true],['Mentorstvo',()=>mentorIntro9(),true],['Portfelj',()=>portfolio(),false],['Predlošci',()=>templates(),true],['Connect',()=>connectMenu(),false]];
 window.hubNav=function(box,current){
  const nav=el('nav','',box,'hubNav');
  nav.setAttribute('aria-label','Glavna navigacija');
  const tabs=[['Projekti',()=>home11()],['Studiji',()=>studios()],['Platno',()=>{close();boardOpen();}]];
  for(const [name,fn] of tabs){const b=btn(name,()=>fn(),'hubTab',nav);b.setAttribute('aria-pressed',String(name===current));}
  const rows=MORE.filter(([,,fac])=>!fac||faculty());
  const inMore=rows.some(([name])=>name===current);
  const more=btn('Više',()=>{const open=list.hidden;list.hidden=!open;more.setAttribute('aria-expanded',String(open));},'hubTab hubMore13',nav);
  more.setAttribute('aria-pressed',String(inMore));more.setAttribute('aria-expanded',String(inMore));more.setAttribute('aria-controls','hubMore13');
  const list=el('div','',box,'hubList13');list.id='hubMore13';list.hidden=!inMore;
  for(const [name,fn] of rows){const b=btn(name,()=>fn(),'hubTab',list);b.setAttribute('aria-pressed',String(name===current));}
 };

 // ---------- Postavke: pravopis, alati za fakultet, O aplikaciji ----------
 function applySpell(){
  const ed=$('editor');
  const spell=get('pravopis',true)!==false;
  ed.spellcheck=spell;ed.setAttribute('spellcheck',String(spell));
  if(spell)ed.removeAttribute('autocorrect');else ed.setAttribute('autocorrect','off');
  ed.lang='hr';
 }
 Kuke.omotaj('settingsMenu',settingsOriginal=>function(){
  settingsOriginal.apply(this,arguments);
  const box=$('contents'),done=box.lastElementChild;
  const put=node=>box.insertBefore(node,done);
  const flag=(label,key,value,after,note)=>{
   toggle(label,value,v=>{set(key,v);after();});
   const l=box.lastElementChild;put(l);
   if(note){const s=el('small',note);put(s);}
  };
  el('div','Studio',box,'label');put(box.lastElementChild);
  flag('Provjera pravopisa','pravopis',get('pravopis',true)!==false,applySpell,'Hrvatski pravopis u tekstu bilješke. Ispravci preglednika ulaze u povijest kao obične izmjene.');
  flag('Prikaži alate za fakultet','fakultet',faculty(),applyFaculty,'Obrana, Mentorstvo i Predlošci. Isključi ako Studio koristiš samo za skice i bilješke.');
  const about=btn('O aplikaciji',()=>aboutApp(),'minor');put(about);
  const keys=btn('Prečaci na tipkovnici',()=>shortcuts(),'minor');put(keys);
 });
 $('settings').onclick=()=>Kuke.settingsMenu();

 // ---------- P-071 (dio): O aplikaciji ----------
 const build={value:''};
 // Jedan dijalog "O aplikaciji" je onama12 (sigurnost12.js); ovdje su samo dodaci: izdanje,
 // način rada, Što je novo, prvi koraci, prečaci i provjera nove verzije.
 function aboutExtras(box){
  if(build.value)el('small','Izdanje '+build.value+'.',box);
  el('small',window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone?'Instalirana aplikacija.':'Radi u pregledniku. Za instalaciju koristi izbornik preglednika (Instaliraj ili Dodaj na početni zaslon).',box);
  el('strong','Što je novo',box);
  const news=el('ul','',box);
  for(const t of NEWS)el('li',t,news);
  const row=el('div','',box,'priv12Actions');
  btn('Prvi koraci',()=>firstSteps(true),'minor',row);
  btn('Prečaci na tipkovnici',()=>shortcuts(),'minor',row);
  const note=el('small','',box);note.setAttribute('role','status');
  btn('Provjeri novu verziju',()=>{
   if(typeof Pwa12!=='undefined'&&Pwa12.checkUpdate)Pwa12.checkUpdate().then(r=>{note.textContent=r;});
   else note.textContent='Provjera nije dostupna u ovoj datoteci.';
  },'minor',row);
 }
 function aboutApp(){if(typeof onama12==='function')return onama12();}

 // ---------- P-040: povratak u dijalogu (stog prikaza + history) ----------
 const OPENERS=['home11','studios','library','exportNote','connectMenu','deviceMenu','fileMenu','portfolio','templates','settingsMenu','project11','roadmap10','defenseMenu8','mentorIntro9','sync11','share11','tree11','recovery11','receive7','lockedCopy8','privacy7','bridge10','handoff7','integrity7','editProject11','dir11','aboutApp13'];
 const KUKE13=['settingsMenu','exportNote'];// imena koja su u registru Kuke (ljuska/kuke.js); ostala se omataju kroz window
 let cur=null,curTitle='',curPage='',curOpener=null,restoring=0;
 const stack=[];
 // Povijest preglednika vodi Povijest13: ovdje se samo kaže koliko zapisa treba (1 + stog) i nikad se ne zove history izravno.
 const hist=Povijest13.create();
 const omotano=new WeakSet();
 // P-017: kad se odgođena skripta izvrši, njezina deklaracija zamjenjuje omot, pa se ime ponovno omota (Ucitavanje).
 function omotaj(name){
  const fn=window[name];if(!OPENERS.includes(name)||typeof fn!=='function'||omotano.has(fn))return;
  const postavi=v=>{if(KUKE13.includes(name))Kuke.omotaj(name,()=>v);else window[name]=v;return v;};
  const omot=postavi(function(...args){
   const outer=!cur;if(outer)cur={fn:name,args};
   try{return fn.apply(this,args);}finally{if(outer)cur=null;}
  });
  omotano.add(omot);
 }
 for(const name of OPENERS)omotaj(name);
 const modalOriginal=Kuke.modal;
 const backBtn=document.createElement('button');
 backBtn.id='back13';backBtn.className='back13';backBtn.type='button';backBtn.hidden=true;
 backBtn.setAttribute('aria-label','Natrag');backBtn.title='Natrag';
 {const t=document.createElement('span');t.textContent='Natrag';backBtn.replaceChildren(iconEl('back'),t);}
 document.querySelector('#dialog .dialogHead').prepend(backBtn);
 function paintBack(){backBtn.hidden=!stack.length;}
 const wantEntries=()=>hist.want(dialog.open?1+stack.length:0);
 Kuke.omotaj('modal',()=>function(title,page=''){
  const wasOpen=dialog.open;
  let entry=null;
  if(wasOpen&&!restoring&&(title!==curTitle||page!==curPage)){
   const frag=document.createDocumentFragment();
   frag.append(...$('contents').childNodes);
   entry={title:curTitle,page:curPage,opener:curOpener,frag};
  }
  const out=modalOriginal.apply(this,arguments);
  curTitle=title;curPage=page;curOpener=cur?{fn:cur.fn,args:cur.args}:null;
  if(!wasOpen)stack.length=0;
  else if(entry){if(stack.length>=30)stack.shift();stack.push(entry);}
  wantEntries();
  paintBack();
  if(!faculty())sweep();
  return out;
 });
 function restore(entry){
  // Opener iz odgođene skupine vraća obećanje i poziva modal kasnije: do tada to nije novi korak.
  restoring++;let async=false;
  try{
   if(entry.opener&&typeof window[entry.opener.fn]==='function'){
    const r=window[entry.opener.fn](...entry.opener.args);
    if(r&&typeof r.then==='function'){async=true;r.then(()=>{restoring--;},()=>{restoring--;});}
   }else{const c=modalOriginal(entry.title,entry.page);c.append(entry.frag);curTitle=entry.title;curPage=entry.page;curOpener=null;}
  }catch{try{window.home11();}catch{}}
  finally{if(!async)restoring--;}
  paintBack();
 }
 function goBack(){
  if(!stack.length)return;
  const entry=stack.pop();wantEntries();
  restore(entry);
 }
 // Tipka Natrag ili Naprijed preglednika: stog slijedi stvarni položaj u povijesti.
 hist.onUser((now)=>{
  if(!dialog.open)return;// dijalog je zatvoren: Povijest13 vraća položaj na temelj
  if(now<1){dialog.close();return;}
  if(stack.length>now-1){const entry=stack[now-1];stack.length=now-1;restore(entry);}
  wantEntries();
 });
 on(dialog,'close',()=>{
  // Događaj close stiže asinkrono: ako je dijalog u međuvremenu ponovno otvoren, to je novi dijalog.
  if(dialog.open)return;
  stack.length=0;paintBack();curTitle=curPage='';curOpener=null;
  hist.want(0);
 });
 backBtn.onclick=goBack;
 // Dijalog je možda već otvoren (početni zaslon se otvara prije ove skripte).
 if(dialog.open){curTitle=$('modalName').textContent;curPage=dialog.dataset.page||'';wantEntries();}

 // ---------- P-039: prvi koraci ----------
 function firstSteps(again=false){
  set('start',true);
  const steps=[
   ['Što je Studio',box=>{
    el('p','Ductura Studio je bilježnica za skice i bilješke: crtaj olovkom, prstom ili mišem, piši tekst i razmjestiti sve na platnu.',box);
    el('p','Svaka promjena se pamti, pa je poslije možeš reproducirati kao film.',box);
   }],
   ['Sve ostaje ovdje',box=>{
    el('p','Radovi se spremaju samo u ovom pregledniku, na ovom uređaju. Nema prijave i ništa ne ide na poslužitelj.',box);
    el('p','Zato dopusti trajnu pohranu i povremeno izradi šifriranu kopiju (Izvezi, pa Šifrirana kopija).',box);
    const persist=btn('Dopusti trajnu pohranu',async()=>{
     try{const ok=await navigator.storage?.persist?.();persist.textContent=ok?'Trajna pohrana je uključena':'Preglednik nije dopustio trajnu pohranu';persist.disabled=!!ok;}catch{persist.textContent='Trajna pohrana nije dostupna';}
    },'minor',box);
    if(!navigator.storage?.persist)persist.hidden=true;
    el('small',/iPad|iPhone|iPod/.test(navigator.userAgent)?'Na iPhoneu: Dijeli, pa Dodaj na početni zaslon.':'Za instalaciju koristi izbornik preglednika (Instaliraj aplikaciju).',box);
   }],
   ['Odaberi početak',box=>{
    btn('Nova bilješka',()=>{close();useDoc(studioSheet(null),'ink');toast('Nova bilješka je spremna. Počni crtati.',true);},'primary',box);
    btn('Odaberi studio',()=>studios(),'minor',box);
    btn('Pogledaj primjere',()=>home11('examples'),'minor',box);
   }],
  ];
  const show=n=>{
   const box=modal('Prvi koraci','start13');
   const [title,fill]=steps[n];
   el('small','Korak '+(n+1)+' od '+steps.length,box);
   el('h3',title,box);fill(box);
   const row=el('div','',box,'row start13Row');
   if(n>0)btn('Natrag',()=>show(n-1),'minor',row);
   if(n<steps.length-1)btn('Dalje',()=>show(n+1),'primary',row);
   btn(n<steps.length-1?'Preskoči':'Zatvori',()=>{if(again)close();else home11('all');},'minor',row);
  };
  show(0);
 }
 // Uvod se nudi samo dok korisnik nije sam otvorio nešto. Pohrana na sporom uređaju ostaje u stanju 'loading' i nekoliko sekundi,
 // a uvod bi tada prekrio zaslon koji je korisnik u međuvremenu otvorio. Ova se skripta učitava nakon
 // notebook.js, pa je početni zaslon već otvoren: osnovica je broj otvorenih dijaloga pri prvom pozivu, a svaka
 // kasnija promjena znači da je korisnik već krenuo dalje.
 function maybeFirstSteps(tries=0,osnovica){
  if(get('start',false))return;
  const korak=dialog.__korak||0;
  if(osnovica===undefined)osnovica=korak;
  if(korak!==osnovica)return;
  if(typeof storage11!=='undefined'&&storage11.status==='loading'&&tries<40){setTimeout(()=>maybeFirstSteps(tries+1,osnovica),250);return;}
  if(location.search||typeof files11!=='function')return;
  if(files11().length){set('start',true);return;}
  firstSteps();
 }

 // ---------- P-044: paleta naredbi ----------
 const pal=document.createElement('dialog');
 pal.id='palette13';pal.setAttribute('aria-label','Naredbe');
 const palInput=document.createElement('input');
 palInput.type='text';palInput.placeholder='Traži radnju ili studio';palInput.setAttribute('aria-label','Traži radnju ili studio');
 palInput.setAttribute('role','combobox');palInput.setAttribute('aria-controls','palList13');palInput.setAttribute('aria-expanded','true');palInput.autocomplete='off';
 const palList=document.createElement('div');palList.id='palList13';palList.setAttribute('role','listbox');
 pal.append(palInput,palList);document.body.appendChild(pal);
 let palItems=[],palPick=0;
 function commands(){
  const list=[
   ['Nova bilješka','nova novi bilješka',()=>createNote()],
   ['Moji projekti','projekti početna popis',()=>home11('all')],
   ['Pretraži projekte','traži pretraga',()=>{home11('all');setTimeout(()=>document.querySelector('.search11 input')?.focus(),50);}],
   ['Studiji','studio odaberi',()=>studios()],
   ['Platno','beskonačno platno ploča',()=>boardOpen()],
   ['Crtež uz AI alat','dijagram toka organigram mentalna mapa vremenska crta ai upit',()=>aiCrtez()],
   ['Zvuk uz bilješku','snimi snimanje predavanje mikrofon audio slušaj',()=>zvuk13()],
   ['Izvezi ili prenesi','izvoz prijenos spremi',()=>exportNote()],
   ['Izvezi za Ducturu','paket ductura',()=>izvoz12(doc)],
   ['Šifrirana kopija','kopija šifra sigurnost',()=>lockedCopy8(doc)],
   ['Uvezi datoteku','uvoz slika model pdf',()=>fileMenu()],
   ['Uvezi kopiju','uvoz kopija json',()=>$('upload').click()],
   ['Portfelj','portfelj radovi',()=>portfolio()],
   ['Ductura Connect','connect vanjski programi',()=>connectMenu()],
   ['Oporavak','oporavak kontrolne kopije',()=>recovery11(null)],
   ['Papir i unos','postavke papir mreža pravopis',()=>settingsMenu()],
   ['Ispiši bilješku','ispis print pdf',()=>printNote()],
   ['Prečaci na tipkovnici','tipkovnica prečaci',()=>shortcuts()],
   ['Prvi koraci','vodič uvod pomoć',()=>firstSteps(true)],
   ['Vodič kroz Studio','vodič pregled funkcija',()=>roadmap10()],
   ['O aplikaciji','verzija o aplikaciji',()=>aboutApp()],
  ];
  if(faculty())list.splice(10,0,['Obrana rada','obrana prezentacija',()=>defenseMenu8()],['Mentorstvo','mentor komentari',()=>mentorIntro9()],['Predlošci','predložak zadatak',()=>templates()]);
  for(const key of ['math','code','cinema','fashion','anatomy','economy','stats','diagrams','forms','calc','tech','arch','art','circuit','beams','chem','music','graphic']){
   if(typeof fields==='undefined'||!fields[key])continue;
   list.push(['Novi studio: '+name10(key),'studio nova bilješka '+key,()=>chooseStudy(key)]);
  }
  return list;
 }
 function paintPal(){
  const q=Versions.fold(palInput.value.trim());
  palItems=commands().filter(([name,kw])=>!q||Versions.fold(name+' '+kw).includes(q));
  palPick=Math.min(palPick,Math.max(0,palItems.length-1));
  palList.replaceChildren();
  palItems.forEach(([name,,fn],i)=>{
   const b=document.createElement('button');b.type='button';b.id='pal13_'+i;b.setAttribute('role','option');b.textContent=name;
   b.setAttribute('aria-selected',String(i===palPick));
   b.onclick=()=>runPal(fn);
   palList.appendChild(b);
  });
  if(!palItems.length){const n=document.createElement('p');n.textContent='Nema radnje s tim nazivom.';palList.appendChild(n);}
  palInput.setAttribute('aria-activedescendant',palItems.length?'pal13_'+palPick:'');
  palList.children[palPick]?.scrollIntoView?.({block:'nearest'});
 }
 function runPal(fn){pal.close();setTimeout(()=>{if(dialog.open&&fn!==commands[0]){}fn();},0);}
 function openPalette(){
  if(pal.open)return;
  if(draft)return;
  palInput.value='';palPick=0;paintPal();pal.showModal();palInput.focus();
 }
 palInput.oninput=()=>{palPick=0;paintPal();};
 palInput.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(palItems.length){palPick=(palPick+(e.key==='ArrowDown'?1:-1)+palItems.length)%palItems.length;paintPal();}}
  else if(e.key==='Enter'){e.preventDefault();const it=palItems[palPick];if(it)runPal(it[2]);}
 };
 pal.onclick=e=>{if(e.target===pal)pal.close();};
 const palBtn=document.createElement('button');
 palBtn.id='paletteBtn13';palBtn.type='button';palBtn.title='Naredbe (Ctrl+K)';palBtn.setAttribute('aria-label','Naredbe');palBtn.replaceChildren(iconEl('search'));
 palBtn.onclick=openPalette;
 $('view').appendChild(palBtn);

 // ---------- P-079: ispis bilješke ----------
 // `shots` holds the pictures the print command has already drawn, by sheet.
 function buildPrint(shots){
  let host=$('print13');
  if(!host){host=document.createElement('div');host.id='print13';document.body.appendChild(host);}
  host.replaceChildren();
  const h=document.createElement('h1');h.textContent=doc===sample?'Ductura Studio':doc.name;host.appendChild(h);
  const text=document.createElement('div');text.className='printText13';
  let html='';
  try{html=Draft.safe(doc.body||'');}catch{html='';}
  text.innerHTML=html;
  const used=new Set();
  const sketch=n=>{
   const strokes=Papers.strokes(doc,n),m=latestItem(doc,n);
   if(!strokes.length)return null;
   const shot=fresh(shots,n,strokes)?.src;
   const picture=(alt,max)=>{const img=document.createElement('img');img.alt=alt;img.src=shot??sketchCanvas(strokes,1,max).toDataURL();return img;};
   if(!m)return picture('Skica '+n,1200);
   // Crtež studija: slika, naslov i podrijetlo iz AI alata. Podaci iz kojih je nastao ne idu u ispis.
   const fig=document.createElement('figure'),title='Skica '+n+' · '+(m.ai?.[0].title||(m.kind==='image'?'Slika':Studiji.get(printKey(m))?.title||'Model'));
   if(shot||printReady(painted(n)))fig.appendChild(picture(title,1900));
   else{const p=document.createElement('p');// The print from the browser menu cannot wait, so repeating it does not help; the command does.
    p.textContent='Slika u crtežu nije se učitala pa crteža nema u ovom ispisu.'+(shots?'':' Ispiši naredbom „Ispiši bilješku”.');fig.appendChild(p);}
   const cap=document.createElement('figcaption');cap.textContent=[title,...new Set(Board.sheetOrigins(strokes).map(Board.originText))].join(' · ');fig.appendChild(cap);
   return fig;
  };
  for(const fig of [...text.querySelectorAll('[data-fig]')]){
   const n=Number(fig.dataset.fig),img=sketch(n);used.add(n);
   if(img)fig.replaceWith(img);else fig.remove();
  }
  host.appendChild(text);
  const rest=[];
  for(const n of Papers.ids(doc))if(!used.has(n)){const img=sketch(n);if(img)rest.push(img);}
  if(rest.length){const sec=document.createElement('section');const t=document.createElement('h2');t.textContent='Skice';sec.appendChild(t);for(const img of rest)sec.appendChild(img);host.appendChild(sec);}
  return host;
 }
 const printKey=m=>m.kind==='pro10'?m.mode:m.kind;
 // A sheet shows only its last drawing (Ink.compose), so only that one has to be ready.
 const painted=n=>Papers.strokes(doc,n).filter(s=>s.media).at(-1)?.media;
 const printReady=m=>m.kind==='image'?!!Media.image(m):!Ucitavanje.neucitan(printKey(m))&&(m.kind!=='pro10'||Pro10.loaded(m.mode,m.state));
 // Skripte studija i slike učitavaju se odgođeno, a preglednik na ispis ne čeka: naredba ih najprije učita, pa tek onda ispisuje.
 let printed=false,preparing=false;
 // A picture drawn ahead holds only while the strokes of its sheet are the same ones.
 const fresh=(shots,n,strokes)=>{const q=shots?.get(n);return q&&q.strokes.length===strokes.length&&q.strokes.every((s,i)=>s===strokes[i])?q:null;};
 const sendPrint=()=>{printed=true;try{window.print();}finally{printed=false;}};
 async function printNote(){
  if(preparing)return;preparing=true;
  const d=doc,started=performance.now(),shots=new Map(),note='Slike se učitavaju…';let keep=0;
  try{
   if(Papers.ids(d).map(painted).some(m=>m&&!printReady(m))){
    // A toast hides itself after a few seconds, the wait can be longer.
    toast(note,true);keep=setInterval(()=>toast(note,true),2000);
   }
   // Sheet by sheet, and drawn at once: the picture cache is small and would drop the first ones of a long note.
   // A sheet edited while others were waited for is drawn again.
   for(let pass=0,again=true;again&&pass<3;pass++){
    again=false;
    for(const n of Papers.ids(d)){
     const m=painted(n);if(!m||fresh(shots,n,Papers.strokes(d,n)))continue;
     again=true;
     try{
      if(m.kind==='image')await Media.prepare(m);
      else{if(Ucitavanje.neucitan(printKey(m)))await Ucitavanje.studio(printKey(m));if(m.kind==='pro10')await Pro10.ready(m.mode,m.state);}
     }catch{}// buildPrint says which drawing is missing.
     if(doc!==d)return;
     const strokes=Papers.strokes(d,n),now=painted(n);
     shots.set(n,{strokes,src:now&&printReady(now)?sketchCanvas(strokes,1,latestItem(d,n)?1900:1200).toDataURL():undefined});
    }
   }
   if(doc!==d)return;
   await Promise.allSettled([...buildPrint(shots).querySelectorAll('img')].map(img=>img.decode()));
   // After a long wait the browser no longer counts the request as the student's own, and may block printing.
   if(navigator.userActivation?navigator.userActivation.isActive:performance.now()-started<1000)return sendPrint();
   const box=modal('Ispis je spreman');el('p','Priprema je potrajala pa ispis pokreni gumbom.',box);
   btn('Ispiši',()=>{close();if(doc!==d)return;if(!$('print13')?.childElementCount)buildPrint(shots);sendPrint();},'primary',box);
   btn('Odustani',close,'minor',box);
  }finally{preparing=false;if(keep){clearInterval(keep);if($('toast').textContent===note)$('toast').hidden=true;}}
 }
 on(window,'beforeprint',()=>{if(!printed)buildPrint();});
 on(window,'afterprint',()=>$('print13')?.replaceChildren());

 // ---------- P-080: prečaci na tipkovnici ----------
 const KEYS=[
  ['Ctrl+K','Naredbe i pretraga radnji'],['Ctrl+N','Nova bilješka'],['Ctrl+Z','Poništi'],['Ctrl+Shift+Z','Ponovi'],['Ctrl+Shift+H','Marker na označenom tekstu'],['Tab','Sljedeća ćelija tablice'],['Escape pa Tab','Izlaz iz tablice'],
  ['P','Olovka'],['M','Marker'],['E','Gumica'],['[','Tanji potez'],[']','Deblji potez'],
  ['Razmak','Pokreni ili zaustavi reprodukciju'],['Strelice','Pomak kroz reprodukciju'],['Page Up i Page Down','Pomak po stranici PDF-a i na susjednu stranicu'],['Escape','Zatvori dijalog ili vrati se u uređivanje'],['?','Ovaj popis'],
 ];
 function shortcuts(){
  const box=modal('Prečaci na tipkovnici','keys13');
  const dl=el('dl','',box,'keys13');
  for(const [k,t] of KEYS){const dt=document.createElement('dt');const kbd=document.createElement('kbd');kbd.textContent=k;dt.appendChild(kbd);const dd=document.createElement('dd');dd.textContent=t;dl.append(dt,dd);}
  el('small','Slovni prečaci rade kad nisi u polju za unos.',box);
  btn('Gotovo',close,'primary',box);
 }
 function nudge(dir){
  const small=tool==='pen';
  const lo=small?1:4,hi={pen:12,marker:48,eraser:68}[tool],step=small?.5:2;
  options.widths[tool]=Math.min(hi,Math.max(lo,Math.round((options.widths[tool]+dir*step)*10)/10));
  applyTools();toast(toolNames[tool]+' · '+String(options.widths[tool]).replace('.',',')+' px',true);
 }
 on(document,'keydown',e=>{
  const mod=e.ctrlKey||e.metaKey;
  if(mod&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();pal.open?pal.close():openPalette();return;}
  if(pal.open)return;
  if(mod&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='n'){e.preventDefault();if(!draft)createNote();return;}
  if(mod||e.altKey||typing(e.target)||e.defaultPrevented)return;
  if(e.key==='?'){if(dialog.open&&dialog.dataset.page==='keys13'){close();}else if(!dialog.open){e.preventDefault();shortcuts();}return;}
  if(dialog.open||draft||review)return;
  const k=e.key.toLowerCase();
  if(k==='p'||k==='m'||k==='e'){Platno.tool={p:'pen',m:'marker',e:'eraser'}[k];applyTools();e.preventDefault();}
  else if(e.key==='['||e.key===']'){e.preventDefault();nudge(e.key==='['?-1:1);}
 });
 window.aboutApp13=aboutApp;

 // ---------- P-072: otvaranje datoteka (launchQueue) i primanje dijeljenja ----------
 function feed(file,kind){
  // Koristi postojeći tijek uvoza (pickFile) s već odabranom datotekom.
  const input=$('externalFile');
  input.click=()=>{};
  try{pickFile(kind);}finally{delete input.click;}
  const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
  input.onchange();
 }
 async function openFile(file){
  const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const ascii=String.fromCharCode(...head);
  const name=(file.name||'').toLowerCase();
  if(ascii.startsWith('DUCTURA7')){
   await receive7();// odgođena skupina (P-017): izbornik postoji tek kad se skupina učita
   const picker=document.querySelector('#contents input[type=file]');
   if(picker){const dt=new DataTransfer();dt.items.add(file);picker.files=dt.files;}
   toast('Upiši kod prijenosa da otključaš kopiju.');
  }else if(ascii.startsWith('PK')){
   toast('Ovo je paket za glavnu Ducturu. Uvezi ga u Ducturi.');
  }else if(ascii.trimStart().startsWith('{')||name.endsWith('.json')){
   await inspectCopy8(file);
  }else if(ascii.startsWith('%PDF-')){
   feed(file,'pdf');
  }else if(ascii.startsWith('\x89PNG')||(head[0]===255&&head[1]===216)||(ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP')){
   feed(file,'image');
  }else if(/\.(txt|md|c|h|cpp|py|js)$/.test(name)){
   feed(file,'text');
  }else toast('Studio ne može otvoriti ovu datoteku. Uvezi je preko Uvezi datoteku.');
 }
 async function takeShared(force=false){
  if(!force&&new URLSearchParams(location.search).get('podijeljeno')!=='1')return;
  try{history.replaceState(null,'',location.pathname);}catch{}
  if(!window.caches)return;
  const cache=await caches.open('ductura-share');
  const keys=await cache.keys();
  const files=[];let text='';
  for(const req of keys){
   const res=await cache.match(req);
   if(req.url.endsWith('/tekst'))text=await res.text();
   else{const blob=await res.blob();files.push(new File([blob],decodeURIComponent(res.headers.get('x-name')||'datoteka'),{type:blob.type}));}
  }
  for(const req of keys)await cache.delete(req);
  if(files.length){close();await openFile(files[0]);return;}
  if(text){
   close();useDoc(studioSheet(null),'text');
   const ed=$('editor');ed.focus();Platno.changed=true;Rich.insertText(ed,text);recordText('paste');
   toast('Podijeljeni tekst je u novoj bilješci.',true);
  }
 }
 if('launchQueue' in window)launchQueue.setConsumer(async params=>{
  for(const handle of params.files||[]){try{await openFile(await handle.getFile());}catch{toast('Datoteku nije moguće otvoriti.');}}
 });
 takeShared();

 // ---------- P-075: pretraga sadržaja; P-076: oznake ----------
 const SKIP=new Set(['src','mesh','p','sha256','sourceHash']);
 function walk(v,out,state,depth=0){
  if(state.n++>4000||depth>6||state.len>200000)return;
  if(typeof v==='string'){if(v.length<=50000&&!v.startsWith('data:')){out.push(v);state.len+=v.length;}}
  else if(Array.isArray(v)){for(const x of v.slice(0,300))walk(x,out,state,depth+1);}
  else if(v&&typeof v==='object'){for(const k of Object.keys(v))if(!SKIP.has(k))walk(v[k],out,state,depth+1);}
 }
 function sources13(d){
  const list=[];
  const add=(label,text,jump)=>{if(text&&String(text).trim())list.push({label,text:String(text),jump});};
  add('Naziv',d.name);
  add('Oznake',(d.tags13||[]).join(' '));
  add('Kolegij',course11(d));add('Mapa',d.folder11);add('Vrsta',cat11(d));
  add('Tekst',plain7(d));
  for(const p of d.board||[]){
   if(p.kind==='text')add('Platno',p.text);
   if(p.pro?.mode==='code'&&Array.isArray(p.pro.state?.files))p.pro.state.files.forEach((f,i)=>add('Platno · Kod · '+f.name,f.name+' '+f.body,()=>{p.pro.state.i=i;}));
   else if(p.pro){const out=[];walk(p.pro.state,out,{n:0,len:0});add('Platno · '+name10(p.pro.mode),[name10(p.pro.mode),...out].join(' '));}
  }
  for(const b of d.bookmarks||[])add('Oznaka na platnu',b.name);
  let ids=[];try{ids=Papers.ids(d);}catch{}
  for(const n of ids){
   const m=latestItem(d,n);if(!m)continue;
   if(m.kind==='code'&&Array.isArray(m.files)){
    m.files.forEach((f,i)=>add('Kod · '+f.name,f.name+' '+f.body,()=>{m.idx=i;}));
   }else if(m.kind==='pro10'&&m.mode==='code'&&Array.isArray(m.state?.files)){
    // Since P-049 the code studio saves {kind:'pro10',mode:'code',state:{i,files}}; keep the per-file label and jump.
    m.state.files.forEach((f,i)=>add('Kod · '+f.name,f.name+' '+f.body,()=>{m.state.i=i;}));
   }else{
    const out=[];walk(m,out,{n:0,len:0});
    add('Studio'+(d.studio?' · '+name10(d.studio):''),out.join(' '));
   }
  }
  return list;
 }
 const indexCache=new WeakMap();
 window.searchText13=function(d){
  const key=[d.last,d.edits?.length,d.strokes?.length,d.board?.length,d.name,d.folder11,d.course11,(d.tags13||[]).join()].join('|');
  const hit=indexCache.get(d);
  if(hit&&hit.key===key)return hit.text;
  const text=sources13(d).map(x=>x.text).join(' \n ');
  indexCache.set(d,{key,text});return text;
 };
 window.hit13=function(d,term){
  const t=Versions.fold(term.trim());if(!t)return null;
  for(const src of sources13(d)){
   const i=Versions.fold(src.text).indexOf(t);
   if(i>=0)return {label:src.label,text:src.text,at:i,len:t.length,jump:src.jump};
  }
  return null;
 };
 window.snippet13=function(parent,d,term){
  const h=hit13(d,term);if(!h||h.label==='Naziv')return;
  const row=document.createElement('span');row.className='snippet13';
  const label=document.createElement('b');label.textContent=h.label+': ';
  const from=Math.max(0,h.at-24),to=Math.min(h.text.length,h.at+h.len+40);
  const mark=document.createElement('mark');mark.textContent=h.text.slice(h.at,h.at+h.len);
  row.append(label,(from>0?'…':'')+h.text.slice(from,h.at).replace(/\s+/g,' '),mark,h.text.slice(h.at+h.len,to).replace(/\s+/g,' ')+(to<h.text.length?'…':''));
  parent.appendChild(row);
 };
 window.parseTags13=function(text){
  const out=[];
  for(const raw of String(text||'').split(/[,;\n]/)){
   const t=raw.replace(/\s+/g,' ').trim().slice(0,40);
   if(t&&!out.some(x=>Versions.fold(x)===Versions.fold(t)))out.push(t);
  }
  return out.slice(0,12);
 };
 window.tagList13=function(){
  const set=new Map();
  for(const d of files11())for(const t of d.tags13||[])if(!set.has(Versions.fold(t)))set.set(Versions.fold(t),t);
  return [...set.values()].sort((a,b)=>a.localeCompare(b,'hr'));
 };

 // ---------- P-073: izvoz kroz sustavno dijeljenje gdje postoji ----------
 const MIME={png:'image/png',svg:'image/svg+xml',pdf:'application/pdf',csv:'text/csv',mid:'audio/midi',ipynb:'application/x-ipynb+json',json:'application/json',html:'text/html',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',obj:'text/plain',txt:'text/plain',ductura:'application/zip',dkopija:'application/octet-stream'};
 const touchLike=()=>!!window.matchMedia?.('(pointer: coarse)').matches||/Android|iPhone|iPad|iPod/.test(navigator.userAgent||'');
 const share={force:false};
 const downloadOriginal=Kuke.download;
 const sheet=document.createElement('dialog');
 sheet.id='share13';sheet.setAttribute('aria-label','Izvoz datoteke');
 document.body.appendChild(sheet);
 sheet.onclick=e=>{if(e.target===sheet)sheet.close();};
 function offerShare(file,blob,name){
  sheet.replaceChildren();
  const t=document.createElement('strong');t.textContent=name;
  const hint=document.createElement('small');hint.textContent='Podijeli datoteku ili je spremi na uređaj.';
  const row=document.createElement('div');row.className='share13Row';
  const mk=(label,fn,cls)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls||'';b.onclick=fn;row.appendChild(b);return b;};
  mk('Podijeli',async()=>{
   try{await navigator.share({files:[file],title:name});sheet.close();}
   catch(e){if(e&&e.name==='AbortError')return;sheet.close();downloadOriginal(blob,name);}
  },'primary');
  mk('Spremi',()=>{sheet.close();downloadOriginal(blob,name);},'minor');
  mk('Zatvori',()=>sheet.close(),'minor');
  sheet.append(t,hint,row);
  if(!sheet.open)sheet.showModal();
  row.firstChild.focus();
 }
 // P-081: rad sa stranicama PDF-a dobiva izvoz u PDF.
 Kuke.omotaj('exportNote',original=>function(){
  const out=original.apply(this,arguments);
  if(Stranice.ima(doc))opt('book','PDF s bilješkama','Stranice predavanja i tvoj rukopis u jednoj datoteci',()=>pdfIzvoz(doc));
  return out;
 });
 Kuke.omotaj('download',()=>function(blob,name){
  try{
   if(blob instanceof Blob&&navigator.share&&navigator.canShare&&(share.force||touchLike())){
    const ext=String(name).split('.').pop().toLowerCase();
    const file=new File([blob],name,{type:blob.type||MIME[ext]||'application/octet-stream'});
    if(navigator.canShare({files:[file]})){offerShare(file,blob,name);return;}
   }
  }catch{}
  return downloadOriginal.apply(this,arguments);
 });

 applySpell();applyFaculty();maybeFirstSteps();
 return {omotaj,openFile,takeShared,share,nudge,buildPrint,shortcuts,firstSteps,openPalette,commands,get,set,faculty,applyFaculty,applySpell,VERSION,build,aboutApp,aboutExtras,stack:()=>stack.length,depth:()=>hist.state().want,povijest:()=>hist.state(),goBack,sweep};
})();
