'use strict';
// P-081: stranice PDF-a kao podloga listova. Uvoz i izvoz su u odgođenoj skupini (pdfuvoz.js); ovdje je samo prikaz.
// Slika stranice je zaseban element ispod platna: platno sadrži samo tintu, pa gumica, poništavanje i zum ne diraju sliku.
const Stranice=(()=>{
 const ima=d=>Media.page(d?.strokes?.[0]);
 // Stranice su uvijek prvi potezi rada, jedna po listu.
 function naListu(d,n){
   for(const s of d.strokes){if(!Media.page(s))return null;if(Papers.key(s)===n)return s.media;}
   return null;
 }
 let prikazana=null,list=null;
 function podloga(){
   const box=$('stranica'),m=ima(doc)?naListu(doc,screenSheet()):null;
   if(m!==prikazana){
     prikazana=m;box.replaceChildren();box.hidden=!m;
     if(m){
       list=document.createElement('div');
       const img=document.createElement('img');img.alt='Stranica '+m.page+' iz PDF-a';img.draggable=false;img.src=m.src;list.append(img);box.append(list);
       list.style.width=m.w+'px';list.style.height=m.h+'px';
     }
   }
   if(m)list.style.transform='translate('+originX()+'px,'+originY()+'px) scale('+viewScale()+') translate(-50%,-50%)';
 }
 // Slike se pripreme pri otvaranju rada, da ih ispis, PNG i sličice u tekstu mogu odmah nacrtati.
 Kuke.omotaj('useDoc',base=>function(d,...rest){
   const out=base.call(this,d,...rest);
   if(ima(d))Media.load(d).then(()=>{if(doc===d)refreshArt();}).catch(()=>toast('Neke stranice PDF-a ne mogu se prikazati.'));
   return out;
 });

 // ---------- Pogled na stranicu ----------
 // Obična skica otvara se cijela, a stranica PDF-a po širini, od vrha: na cijeloj stranici A4 slova i potezi su presitni.
 // način: 'auto' (po širini, a vodoravni slajd cijeli kad je dovoljno velik), 'sirina', 'cijela' ili 'rucno' (zum korisnika).
 // sirina(), lijevo i gore su u jedinicama papira, pa pogled preživi promjenu veličine prozora i prelazak na drugi list.
 const RUB=6,NAJSIRE=860,ISPOD=60,OKRET=80;
 let pogled=null,pilula=null,natrag=false,okvir=null,crtanje=0;
 const sada=()=>!review&&!solo&&ima(doc)?naListu(doc,screenSheet()):null;
 const poSirini=m=>Math.max(scale,Math.min(width()-2*RUB,NAJSIRE)/m.w);
 const width=()=>surface.clientWidth||Math.max(320,innerWidth),height=()=>surface.clientHeight||Math.max(220,innerHeight*.65);
 function mjera(m){
   const n=pogled.nacin;
   if(n==='cijela')return scale;
   if(n==='rucno')return Math.max(scale,pogled.k);
   const k=poSirini(m);
   return n==='auto'&&m.w>m.h&&m.w*scale>=.6*m.w*k?scale:k;
 }
 // Stranica zajedno s rukopisom preko ruba; dok se list ne promijeni, mjeri se jednom.
 function sadrzaj(m){
   const n=screenSheet(),strokes=Papers.strokes(doc,n);
   if(okvir?.d!==doc||okvir.n!==n||okvir.koliko!==strokes.length||okvir.zadnji!==strokes.at(-1)){
     const ink=strokes.filter(s=>!s.media),[x,y,w,h]=ink.length?Design.dimensions(ink):[0,0,0,0];
     okvir={d:doc,n,koliko:strokes.length,zadnji:strokes.at(-1),l:Math.min(-m.w/2,x),t:Math.min(-m.h/2,y),r:Math.max(m.w/2,x+w),b:Math.max(m.h/2,y+h)};
   }
   return okvir;
 }
 // Dopušteni raspon ishodišta: [x od, x do, y od, y do]. Sadržaj koji stane ostaje na sredini.
 function raspon(m){
   const k=viewScale(),b=sadrzaj(m),W=width(),H=height();
   if(sheetView.k<=1.001)return [W/2,W/2,H/2,H/2];
   const os=(prvo,zadnje,sredina)=>{const s=Ink.clamp(sredina,prvo,Math.max(prvo,zadnje));return zadnje<prvo?[zadnje,prvo]:[s,s];};
   return [...os(RUB-b.l*k,W-RUB-b.r*k,W/2),...os(RUB-b.t*k,H-ISPOD-b.b*k,H/2)];
 }
 const pomak=(x,y)=>{sheetView.x=x-width()/2;sheetView.y=y-height()/2-offset;};
 function drzi(m){
   const [a,b,c,d]=raspon(m);pomak(Ink.clamp(originX(),a,b),Ink.clamp(originY(),c,d));
   const k=viewScale();
   Object.assign(pogled,{list:screenSheet(),k,x:(width()/2-originX())/k,y:(RUB-originY())/k});
 }
 // Poziva ga useScale u trenutku kad se list prvi put crta ili se promijenila veličina platna.
 function smjesti(n){
   const m=sada();
   natpis(m);
   if(pogled?.d!==doc)pogled={d:doc,nacin:'auto',list:0,k:1,x:0,y:0,vrati:false};
   if(!m){pogled.vrati=true;return;}
   pogled.vrati=false;
   const isti=pogled.list===n,k=mjera(m);
   sheetView.k=k/scale;
   pomak(width()/2-pogled.x*k,isti?RUB-pogled.y*k:natrag?-1e6:RUB+m.h/2*k);
   natrag=false;drzi(m);natpis(m);
 }
 function crtaj(){
   if(!crtanje)crtanje=requestAnimationFrame(()=>{crtanje=0;prepare(ctx);prepare(live);showGrid();render(true,false);});
 }
 function zum(f,mx,my){
   f=Ink.clamp(sheetView.k*f,1,8)/sheetView.k;
   const ox=originX(),oy=originY();sheetView.k*=f;pomak(mx-(mx-ox)*f,my-(my-oy)*f);
 }
 // Kraj pokreta prstima: zum ostaje, stranica se vraća u okvir, a povlačenje preko ruba okreće list.
 function kraj(){
   const m=sada();if(!m||!pogled)return;
   if(sheetView.k===1&&!sheetView.x&&!sheetView.y)pogled.nacin='cijela';
   else if(Math.abs(viewScale()/pogled.k-1)>.06){if(sheetView.k<1)zum(1,0,0);pogled.nacin='rucno';}
   else{
     zum(pogled.k/viewScale(),width()/2,height()/2);
     const [a,b,c,d]=raspon(m),x=originX(),y=originY(),po=Math.abs(y-(RUB-pogled.y*pogled.k)),vodoravno=Math.abs(x-(width()/2-pogled.x*pogled.k))>2*po;
     if((vodoravno&&x<a-OKRET)||(!vodoravno&&y<c-OKRET)){if(okreni(1))return;}
     else if((vodoravno&&x>b+OKRET)||(!vodoravno&&y>d+OKRET)){if(okreni(-1,!vodoravno))return;}
   }
   drzi(m);natpis(m);crtaj();
 }
 function okreni(smjer,odDna=false){
   const ids=Papers.ids(doc),n=ids[ids.indexOf(screenSheet())+smjer];
   if(!n)return false;
   natrag=odDna;showSheet(n,true);natrag=false;return true;
 }
 function pomakni(dx,dy){
   const m=sada(),y=originY();pomak(originX()+dx,y+dy);drzi(m);crtaj();
   return Math.abs(originY()-y)>1;
 }
 function cijela(){
   const m=sada();if(!m)return;
   pogled.nacin=sheetView.k>1.001?'cijela':'sirina';
   resize();
 }
 // Traka na papiru: prethodna i sljedeća stranica te cijela stranica ili širina.
 function natpis(m){
   const vidi=ima(doc)&&!review&&!solo;
   if(pilula)pilula.hidden=!vidi;
   if(!vidi)return;
   if(!pilula){
     pilula=el('div','',$('drawing'),'listanje');pilula.setAttribute('role','group');pilula.setAttribute('aria-label','Stranice PDF-a');
     const gumb=(ime,radi,ikona)=>{const b=btn('',radi,'',pilula);if(ikona)b.append(iconEl(ikona));b.setAttribute('aria-label',b.title=ime);return b;};
     gumb('Prethodna stranica',()=>okreni(-1),'down').className='natrag';
     el('span','',pilula).setAttribute('aria-live','polite');
     gumb('Sljedeća stranica',()=>okreni(1),'down').className='naprijed';
     gumb('',cijela);
   }
   const ids=Papers.ids(doc),i=ids.indexOf(screenSheet()),[prije,gdje,poslije,sve]=pilula.children,siroko=!!m&&sheetView.k>1.001;
   prije.disabled=i<1;poslije.disabled=i===ids.length-1;
   gdje.textContent=(i+1)+' / '+ids.length;
   sve.replaceChildren(iconEl(siroko?'shrink':'expand'));
   sve.setAttribute('aria-label',sve.title=siroko?'Cijela stranica':'Po širini');
   sve.disabled=!m||(!siroko&&poSirini(m)<=scale*1.001);
 }
 surface.addEventListener('wheel',e=>{
   const m=sada();if(!m||draft)return;
   e.preventDefault();
   const u=e.deltaMode===1?16:e.deltaMode===2?height():1,r=surface.getBoundingClientRect();
   if(e.ctrlKey||e.metaKey){zum(Math.exp(-Ink.clamp(e.deltaY*u,-60,60)*.01),e.clientX-r.left,e.clientY-r.top);pogled.nacin='rucno';drzi(m);natpis(m);crtaj();}
   else pomakni(-e.deltaX*u,-e.deltaY*u);
 },{passive:false});
 // Strelice gore i dolje te Page Up i Page Down pomiču stranicu; prije slušača reprodukcije u studio.js.
 addEventListener('keydown',e=>{
   const korak={ArrowUp:60,ArrowDown:-60,PageUp:height()*.85,PageDown:-height()*.85}[e.key],t=e.target;
   if(!korak||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||draft||document.querySelector('dialog[open]')||!surface.offsetWidth||!sada())return;
   if(t.isContentEditable||t.matches?.('input,select,textarea')||(t!==document.body&&!t.closest?.('#paper')))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!pomakni(0,korak)&&e.key.startsWith('Page'))okreni(korak<0?1:-1,korak>0);
 },true);
 // Povratak iz reprodukcije: list je možda ostao prikazan cijeli.
 Kuke.omotaj('updateInfo',base=>function(...a){
   const out=base.apply(this,a),m=sada();
   natpis(m);
   if(m&&pogled?.d===doc&&pogled.vrati&&paintedID===screenSheet()){smjesti(paintedID);crtaj();}
   return out;
 });
 return {ima,naListu,podloga,smjesti,kraj};
})();
