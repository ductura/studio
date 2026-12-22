'use strict';
const Media=(()=>{
 const fields=Studiji.mediaFields();
 // Stranica PDF-a kao podloga lista (P-081): slika s brojem stranice (page), veličinom u jedinicama lista (w, h) i brojem
 // točaka PDF-a po jedinici (u). Nije potez studija: gumica i poništavanje je ne diraju, a tinta na njoj je tamna.
 const page=s=>s?.media?.kind==='image'&&s.media.page!==undefined;
 function defaults(kind){
   if(typeof Labs!=='undefined'&&Labs.kinds.includes(kind))return Labs.initial(kind);
   return {kind:'model',shape:'gear',teeth:14,size:50,depth:18,turn:-32,tilt:39,wire:false};
 }
 function validate(m){
   if(!m||typeof m!=='object')throw Error('item');
   const inRange=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
   const ints=(n,a,b)=>Number.isInteger(n)&&inRange(n,a,b);
   const nums=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(x=>inRange(x,-1e8,1e8));
   let ok=typeof Labs!=='undefined'&&Labs.kinds.includes(m.kind)&&Labs.validate(m);
   if(m.kind==='music')ok=ints(m.voice??0,0,2)&&ints(m.chord??0,0,2)&&ints(m.bpm,30,240)&&Array.isArray(m.seq)&&m.seq.length<=256&&m.seq.every(q=>nums(q,2)&&ints(q[0],-1,12)&&[.5,1,2,4].includes(q[1]));
   if(m.kind==='circuit')ok=inRange(m.x1??0,-47,47)&&inRange(m.x2??0,-47,47)&&inRange(m.volts,.01,100)&&inRange(m.a,.01,1e7)&&inRange(m.b,.01,1e7)&&typeof m.parallel==='boolean';
   if(m.kind==='graphic')ok=[m.heading,m.sub,m.date].every(x=>typeof x==='string'&&x.length<=80)&&ints(m.theme,0,3)&&ints(m.font,0,2)&&ints(m.align,0,2)&&ints(m.size,20,110)&&ints(m.shape,0,3)&&inRange(m.bend??170,0,360)&&inRange(m.anchor??430,300,600);
   if(m.kind==='model'){
     ok=typeof m.wire==='boolean'&&inRange(m.turn,-180,180)&&inRange(m.tilt,-90,90);
     if(m.shape==='obj')Mesh.validate(m.mesh);
     else if(!inRange(m.depth,.01,20000))ok=false;
     else if(m.shape==='plate')ok=ok&&m.depth<=150&&inRange(m.bore??30,10,37)&&inRange(m.side??8,3,13);
     else if(m.shape==='walls')ok=ok&&ints(m.floors??1,1,4)&&inRange(m.gap??0,0,1200)&&[undefined,false,true].includes(m.section)&&Array.isArray(m.walls)&&m.walls.length>0&&m.walls.length<=1200&&m.walls.every(p=>nums(p,5));
     else if(m.shape==='parts')ok=ok&&Array.isArray(m.polys)&&m.polys.length>0&&m.polys.length<=100&&m.polys.every(q=>Array.isArray(q)&&q.length>=3&&q.length<=128&&q.every(p=>nums(p,2)));
     else ok=ok&&['gear','vase'].includes(m.shape)&&inRange(m.size,5,200)&&ints(m.teeth,4,48);
   }
   if(m.kind==='image'&&m.page!==undefined)ok=ints(m.page,1,99999)&&inRange(m.w,1,2000)&&inRange(m.h,1,2000)&&inRange(m.u,.001,100)&&typeof m.src==='string'&&m.src.length<=16000000&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(m.src);
   else if(m.kind==='image')ok=typeof m.src==='string'&&m.src.length<=16000000&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(m.src);
   if(m.kind==='pro10')ok=typeof Pro10!=='undefined'&&Pro10.valid(m.mode,m.state)&&typeof m.label==='string'&&m.label.length<=96&&['start','change','undo','redo'].includes(m.op);
   if(m.ai!==undefined){if(!['image','pro10'].includes(m.kind)||!Array.isArray(m.ai)||!m.ai.length||m.ai.length>40)ok=false;else m.ai.forEach(Board.origin);}
   if(!ok)throw Error('item');
   return m;
 }
 const bitmap=new WeakMap();
 async function prepare(m){
   if(m?.kind!=='image'||bitmap.has(m))return;
   validate(m);
   const image=new Image();
   // Stranica PDF-a čeka samo učitavanje: dekodira se tek pri crtanju, pa rad sa stotinu stranica ne drži sve slike u memoriji.
   if(m.page!==undefined)await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('image'));image.src=m.src;});
   else{image.src=m.src;await image.decode();}
   if(image.width>2400||image.height>2400)throw Error('image');
   bitmap.set(m,image);
 }
 async function load(d){for(const s of d.strokes)if(s.media)await prepare(s.media);}
 const converted=new WeakMap();
 function draw(c,m){
   if(m.kind==='pro10'){c.save();c.translate(-300,-180);Pro10.paint(c,m.mode,m.state);c.restore();return;}
   // Records of the studios that no longer have a dialog (all nine kinds) are painted by the studio itself, from the converted state.
   if(Studiji.migrated(m.kind)){
     let state=converted.get(m);if(!state)converted.set(m,state=Studiji.convert(m.kind,m));
     c.save();c.translate(-300,-180);Pro10.paint(c,m.kind,state);c.restore();return;
   }
   if(m.kind==='image'&&m.page!==undefined){
     const img=bitmap.get(m);c.save();c.fillStyle='#fff';c.fillRect(-m.w/2,-m.h/2,m.w,m.h);
     if(img)c.drawImage(img,-m.w/2,-m.h/2,m.w,m.h);
     else{c.fillStyle='#555';c.font='24px DM, sans-serif';c.textAlign='center';c.fillText('Stranica se učitava…',0,0);}
     c.restore();return;
   }
   c.save();c.beginPath();c.rect(-300,-180,600,360);c.clip();
   c.fillStyle='#121314';c.fillRect(-300,-180,600,360);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
   if(m.kind==='image'){
     const img=bitmap.get(m);if(img){const k=Math.min(600/img.width,360/img.height);c.drawImage(img,-img.width*k/2,-img.height*k/2,img.width*k,img.height*k);}
   }else if(m.kind==='model')Mesh.render(c,m);
   c.restore();
 }
 function stamp(media,at,sheet=1,source='studio'){
   return {sheet,tool:'pen',w:1,c:1,input:source,at,media,p:[[-300,-180,0,1],[300,180,0,1]]};
 }
 function stampPage(media,at,sheet){
   return {sheet,tool:'pen',w:1,c:1,input:'import',at,media,p:[[-media.w/2,-media.h/2,0,1],[media.w/2,media.h/2,0,1]]};
 }
 // A picture inside a drawing (own photo, plot of a code run) loads late, after the drawing was first painted.
 const picture=m=>m?.kind!=='pro10'?undefined:m.mode==='anatomy'&&m.state.layer===2?m.state.bg:
   m.mode==='code'?m.state.out?.p?.filter(q=>q?.[0]==='s').at(-1)?.[1]:undefined;
 // Canvases painted once (thumbnails) are painted again when their picture arrives. Weak, so that they can be dropped.
 const waiting=new Map();
 function repaintLater(src,canvas,paint){
   const list=(waiting.get(src)||[]).filter(q=>q.ref.deref());
   list.push({ref:new WeakRef(canvas),paint});waiting.set(src,list);
 }
 if(typeof window!=='undefined')window.addEventListener('studio13-repaint',e=>{
   const list=waiting.get(e.detail);if(!list)return;
   waiting.delete(e.detail);
   for(const {ref,paint} of list)if(ref.deref())paint();
 });
 return {picture,repaintLater,fields,defaults,validate,draw,prepare,load,stamp,page,stampPage,image:m=>bitmap.get(m)};
})();
if(typeof module!=='undefined')module.exports=Media;
// P-017: small helpers the shell calls synchronously (they used to live in desk.js, which is now loaded on demand).
function latestItem(source,n){return Papers.strokes(source,n).filter(s=>s.media&&!Media.page(s)).at(-1)?.media;}
function objectType(mode){return Media.fields.includes(mode)?mode:'model';}
// The only tool that still has a dialog is the 3D view of drawings; the export label of every legacy studio record
// comes from the registry (an old record in a note is exported through its studio's exporter).
const titleFor={model:Studiji.desk('model').task},exportsFor={model:Studiji.desk('model').out};
