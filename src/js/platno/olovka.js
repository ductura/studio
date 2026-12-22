// Olovka i dodir na platnu (P-048, Platno K10): potez mišem, olovkom i prstom, premještaj prsta i zumiranje. Selidba iz studio.js;
// tijela funkcija su ista, mijenja se samo mjesto imena. Stanje je u `S` (stanje.js); `finish` izvozi se za studio.js.
// Kružni uvoz sa studio.js je siguran jer se ništa iz njega ne koristi pri uvozu, nego tek pri događaju ili pri `postaviOlovku()`,
// koju studio.js zove na istom mjestu gdje su prije bili slušači (redoslijed slušača na `surface` ostaje isti).
import { S } from './stanje.js';
import { surface, live, ctx, prepare, render, resize, resetActive, colors, viewScale, originX, originY, options, sample, newDoc, applyTools, toEdit, pause } from './studio.js';
// Isti element kao `active` u studio.js (tamo je `const`, ovdje se ne uvozi da izvoz studio.js ostane popis mosta).
const active=$('active');
const round2=x=>Math.round(x*100)/100;
// One sample in paper coordinates: [x,y,ms,width]. Pressure and tilt change only the width.
function toPoint(ev){
 const {rect,stroke,start}=S.draft,k=viewScale(),ox=originX(),oy=originY();
 const lastPoint=stroke.p.at(-1),elapsed=Math.max(0,Math.round(ev.timeStamp-start),lastPoint?.[2]||0);
 const w=stroke.tool==='pen'?Ink.width(ev,lastPoint?.[3]):1;
 const x=Ink.clamp((ev.clientX-rect.left-ox)/k,-ox/k,(S.width-ox)/k);
 const y=Ink.clamp((ev.clientY-rect.top-oy)/k,-oy/k,(S.height-oy)/k);
 return [round2(x),round2(y),elapsed,w];
}
function samplePoint(ev){
 const {stroke}=S.draft,p=toPoint(ev),lastPoint=stroke.p.at(-1);
 if(stroke.g){updateShape(stroke,p[0],p[1],p[2]);return;}
 if(lastPoint&&Math.hypot(lastPoint[0]-p[0],lastPoint[1]-p[1])*viewScale()<.22)return;
 stroke.p.push(p);
}
// A plain pen stroke is drawn incrementally: finished segments go to a cached
// plane once, and each frame only adds the tail and the predicted points.
function startIncremental(){
 const s=S.draft.stroke;
 if(!Ink.plainPen(s)||S.doc.studio==='art'||!s.p.length)return;
 if(!S.incCanvas)S.incCanvas=document.createElement('canvas');
 if(S.incCanvas.width!==active.width||S.incCanvas.height!==active.height){S.incCanvas.width=active.width;S.incCanvas.height=active.height;}
 const c=S.incCanvas.getContext('2d');c.resetTransform();c.clearRect(0,0,S.incCanvas.width,S.incCanvas.height);prepare(c);
 S.draft.inc={c,st:{j:1,x:s.p[0][0],y:s.p[0][1]}};
}
function drawLive(){
 if(!S.draft)return;
 const s=S.draft.stroke,pred=S.draft.pred||[],inc=S.draft.inc;
 if(inc){
   inc.st=Ink.penRun(inc.c,s,colors(),s.p,inc.st,false);
   resetActive();S.dirtyOverlay=true;
   live.save();live.resetTransform();live.drawImage(S.incCanvas,0,0);live.restore();
   Ink.penRun(live,s,colors(),pred.length?s.p.concat(pred):s.p,inc.st,true);
 }else Kuke.strokePreview(pred.length&&!s.g?{...s,p:s.p.concat(pred)}:s,Infinity);
}
// Two fingers always move and zoom. In navigation mode a single finger
// also moves the sketch and a double tap fits it again.
const nav={pts:new Map(),last:null,moved:false,start:null,t0:0,lastTap:-1e9,frame:0};
function navMeasure(){
 const a=[...nav.pts.values()];
 if(a.length<2)return {x:a[0][0],y:a[0][1],d:0};
 return {x:(a[0][0]+a[1][0])/2,y:(a[0][1]+a[1][1])/2,d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])};
}
function navStart(e){
 if(nav.pts.size>=2)return;
 try{surface.setPointerCapture(e.pointerId);}catch{}
 nav.pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(nav.pts.size===1){nav.moved=false;nav.start=[e.clientX,e.clientY];nav.t0=e.timeStamp;}else nav.moved=true;
 nav.last=navMeasure();
}
function navMove(e){
 if(!nav.pts.has(e.pointerId))return false;
 nav.pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(!nav.moved&&Math.hypot(e.clientX-nav.start[0],e.clientY-nav.start[1])<10)return true;
 nav.moved=true;
 const m=navMeasure(),l=nav.last,rect=surface.getBoundingClientRect();
 let f=m.d&&l.d?m.d/l.d:1;
 f=Ink.clamp(S.sheetView.k*f,.4,8)/S.sheetView.k;
 const mx=m.x-rect.left,my=m.y-rect.top,ox=originX()+m.x-l.x,oy=originY()+m.y-l.y;
 S.sheetView.k*=f;S.sheetView.x=mx-(mx-ox)*f-S.width/2;S.sheetView.y=my-(my-oy)*f-S.height/2-S.offset;
 nav.last=m;scheduleView();return true;
}
function navEnd(e){
 if(!nav.pts.delete(e.pointerId))return false;
 if(nav.pts.size){nav.last=navMeasure();return true;}
 if(e.type==='pointerup'&&!nav.moved&&e.timeStamp-nav.t0<300){
   if(e.timeStamp-nav.lastTap<350){nav.lastTap=-1e9;S.sheetView={k:1,x:0,y:0};scheduleView();}
   else nav.lastTap=e.timeStamp;
 }
 Stranice.kraj();
 return true;
}
function scheduleView(){
 if(nav.frame)return;
 nav.frame=requestAnimationFrame(()=>{nav.frame=0;prepare(ctx);prepare(live);showGrid();render(true,false);});
}
function clearDraft(){
 S.draft=null;$('measureRead').hidden=true;
 cancelAnimationFrame(S.liveFrame);S.liveFrame=0;resetActive();
}
function startDraw(e){
 if(e.pointerType==='mouse'&&e.button!==0)return;
 if(Kartice13.readOnly(S.doc)){e.preventDefault();toast('Rad je otvoren u drugoj kartici. Uređuj ovdje.');return;}
 const role=Ink.input.role(e);
 if(role==='ignore'){e.preventDefault();return;}
 if(e.pointerType==='touch'&&S.draft?.touch&&S.draft.pointer!==e.pointerId){
   // The first finger already has capture. Use its last screen position
   // even for snapped shapes, then drop the preview without saving a mark.
   nav.pts.set(S.draft.pointer,S.draft.touch);clearDraft();
 }
 if(role==='navigate'||(e.pointerType==='touch'&&nav.pts.size)){
   e.preventDefault();if(!S.draft)navStart(e);return;
 }
 if(e.pointerType==='pen'&&nav.pts.size){nav.pts.clear();}
 if(S.doc===sample&&S.tool==='eraser'){toast('Za prvu crtu odaberi olovku ili marker.');return;}
 if(e.pointerType==='touch'&&!e.isPrimary)return;
 if(S.draft){
   if(e.pointerType!=='pen'||S.draft.stroke.input!=='touch')return;
   clearDraft();
 }
 e.preventDefault();
 if(S.doc===sample){
   let keep=S.tool;Kuke.useDoc(newDoc(false),'ink');S.tool=keep;applyTools();
 }else if(S.review){
   if(S.position<S.timeline.end){pause();toast('Za pisanje odavde odaberi „Nova varijanta”.');return;}
   toEdit();
 }
 const mode=e.pointerType==='pen'&&(e.button===5||e.buttons===32)?'eraser':S.tool;
 const stroke={sheet:paperID,tool:mode,c:options.colors[mode]||0,w:round2(options.widths[mode]/viewScale()),at:Date.now(),input:e.pointerType||'mouse',p:[]};
 styleStroke(stroke);
 S.draft={pointer:e.pointerId,start:e.timeStamp,stroke,rect:surface.getBoundingClientRect(),pred:[]};
 if(e.pointerType==='touch')S.draft.touch=[e.clientX,e.clientY];
 surface.setPointerCapture(e.pointerId);
 samplePoint(e);startIncremental();drawLive();
}
function move(e){
 if(navMove(e)){e.preventDefault();return;}
 if(!S.draft||S.draft.pointer!==e.pointerId)return;
 e.preventDefault();
 if(S.draft.touch)S.draft.touch=[e.clientX,e.clientY];
 for(const ev of Ink.samples(e))samplePoint(ev);
 // Predicted samples are shown for this frame only and never stored.
 S.draft.pred=S.draft.stroke.g?[]:Ink.predicted(e).slice(0,4).map(toPoint);
 if(!S.liveFrame)S.liveFrame=requestAnimationFrame(()=>{S.liveFrame=0;drawLive();});
}
function finish(e){
 if(e&&navEnd(e))return;
 if(!S.draft||(e&&S.draft.pointer!==e.pointerId))return;
 if(e?.type==='pointerup')samplePoint(e);
 const s=S.draft.stroke,short=S.draft.short;clearDraft();
 if(!s.p.length||short)return;
 S.doc.strokes.push(s);S.redo.length=0;
 Kuke.plan();
 const k=viewScale(),ox=originX(),oy=originY();
 if(s.g&&s.p.some(p=>ox+p[0]*k<0||ox+p[0]*k>S.width||oy+p[1]*k<0||oy+p[1]*k>S.height))resize();else render();
 refreshArt(paperID);Kuke.storeDoc();
}
// Slušači na platnu; poziva ih studio.js na mjestu gdje su prije bili, prije $('play').onclick.
function postaviOlovku(){
 surface.addEventListener('pointerdown',startDraw);
 surface.addEventListener('pointermove',move);
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(ev,finish);
 surface.addEventListener('contextmenu',e=>e.preventDefault());
 surface.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
}
export { finish, postaviOlovku };
