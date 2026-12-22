'use strict';
// Kontrolne snimke platna za premotavanje unatrag (P-019). Dok se potezi crtaju naprijed,
// svakih nekoliko desetaka poteza sprema se točna kopija piksela. Pomak unatrag vraća
// najbližu raniju snimku i dodaje samo preostale poteze, umjesto crtanja svega od početka.
// Snimke vrijede samo za isti prikaz (veličina, zumiranje, tema) i iste poteze na početku.
const Snimke13=(()=>{
 const BUDGET=64e6;
 let key='',list=[],step=0,later=0;
 const media=parts=>parts.some(p=>p.s.media&&!Media.page(p.s));
 function viewKey(id){
   return [doc.id,id,ctx.canvas.width,ctx.canvas.height,ratio,scale,sheetView.k,sheetView.x,sheetView.y,offset,options.light].join('|');
 }
 // Vraća objekt za ovaj prikaz ili null kad snimke nemaju smisla (mediji, studio crtanje).
 function sheet(id,parts){
   if(doc.studio==='art'||!parts.length||media(parts))return null;
   const k=viewKey(id);
   if(k!==key){drop();key=k;}
   if(!step)step=spacing(parts.length);
   return api;
 }
 function spacing(n){
   const bytes=ctx.canvas.width*ctx.canvas.height*4,max=Math.max(3,Math.min(40,Math.floor(BUDGET/Math.max(1,bytes))));
   return Math.max(64,Math.ceil(n/max/16)*16);
 }
 function drop(){for(const c of list){c.cv.width=c.cv.height=0;}list=[];step=0;}
 function after(c,parts,count){
   if(count%step)return;
   if(list.some(m=>m.n===count))return;
   const cv=document.createElement('canvas');cv.width=c.canvas.width;cv.height=c.canvas.height;
   cv.getContext('2d').drawImage(c.canvas,0,0);
   list.push({n:count,s:parts[count-1].s,cv});list.sort((a,b)=>a.n-b.n);
   // Prekoračen proračun: svaka druga snimka otpada, razmak se udvostručuje.
   const max=Math.max(3,Math.floor(BUDGET/(c.canvas.width*c.canvas.height*4)));
   if(list.length>max){step*=2;list=list.filter(m=>{const keep=m.n%step===0;if(!keep)m.cv.width=m.cv.height=0;return keep;});}
 }
 // Najbliža snimka prije trenutka t; vraća broj poteza koji su već na platnu.
 function restore(c,parts,t){
   let target=0;
   while(target<parts.length&&parts[target].end<=t)target++;
   let best=null;
   for(const m of list)if(m.n<=target&&parts[m.n-1]?.s===m.s)best=m;
   if(!best)return 0;
   c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);c.drawImage(best.cv,0,0);c.restore();
   return best.n;
 }
 // Preglednik crta platno odgođeno i povremeno odjednom (zastoj od desetaka ms usred potez). Čitanje jednog
 // piksela prisiljava crtanje do tog trenutka, pa se trošak raspoređuje na male korake.
 function flush(c){try{c.getImageData(0,0,1,1);}catch{}}
 // Skok naprijed: ako postoji snimka koja je bliža cilju od trenutnog stanja, počinje se od nje.
 function ahead(c,parts,t,done){
   if(!list.length)return done;
   let target=0;while(target<parts.length&&parts[target].end<=t)target++;
   let best=null;
   for(const m of list)if(m.n>done+16&&m.n<=target&&parts[m.n-1]?.s===m.s)best=m;
   if(!best)return done;
   c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);c.drawImage(best.cv,0,0);c.restore();
   return best.n;
 }
 function continueLater(fn){if(later)return;later=requestAnimationFrame(()=>{later=0;fn();});}
 const api={restore,after,ahead};
 return {sheet,flush,drop,continueLater,get count(){return list.length;},get step(){return step;},get list(){return list;}};
})();
