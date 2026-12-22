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
 return {ima,naListu,podloga};
})();
