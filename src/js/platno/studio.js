// Paket js/studio.js (P-048, Platno K6): ES modul, ulaz src/js/platno.mjs. Kod je isti kao u klasičnoj skripti; mijenja se samo
// mjesto imena: ono što druge skripte čitaju izlaže platno/most.js (export niže), a zamjenjive funkcije žive u `Kuke`.
// Druge skripte (ink.js, sheets-ui.js, profiles.js...) i pomoćnici iz js/main.js ostaju slobodni identifikatori (globali).
import { S } from './stanje.js';
Object.assign(Kuke,{updateInfo,useDoc,storeDoc,plan,timeUI,settingsMenu,strokePreview});
document.querySelectorAll('i[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const palette=[['#f5f2eb','#e9c27c','#91b8f8','#ee9991','#8ed0b3'],['#22252a','#b37a20','#315fbe','#bf4d46','#32785d']];
const colorNames=['Bijela','Zlatna','Plava','Koraljna','Zelena'];
const toolNames={pen:'Olovka',marker:'Marker',eraser:'Gumica'};
const options={grid:'dots',light:false,input:'auto',shorten:true,widths:{pen:3.3,marker:18,eraser:29},colors:{pen:0,marker:1}};
const surface=$('surface'), active=$('active'),paper=$('paper'),wave=$('wave'),dialog=$('dialog');
// The live overlay only shows the stroke in progress, so it may skip compositor sync.
const ctx=surface.getContext('2d'),live=active.getContext('2d',{desynchronized:true}),wctx=wave.getContext('2d');
const sample=example(),docs=new Map();
S.doc=sample;
S.timeline=Ink.schedule(S.doc.strokes);
const memory=new Set(),pending=new Map(),session='ductura.skice.v1';
// Platno: the one way other scripts write studio.js state (docs/PLAN-PLATNO.md 3.2); a view over S. Reads stay on the bare names (bridge).
const Platno={
 get doc(){return S.doc;},set doc(v){S.doc=v;},
 get redo(){return S.redo;},set redo(v){S.redo=v;},
 get tool(){return S.tool;},set tool(v){S.tool=v;},
 get position(){return S.position;},set position(v){S.position=v;},
 get completed(){return S.completed;},set completed(v){S.completed=v;},
 get db(){return S.db;},set db(v){S.db=v;},
 get changed(){return S.changed;},set changed(v){S.changed=v;}
};
try{
  const prefs=JSON.parse(localStorage.getItem(session+'.settings')||'{}');
  if(['dots','lines','blank','squares'].includes(prefs.grid))options.grid=prefs.grid;
  for(const key of ['light','shorten'])if(typeof prefs[key]==='boolean')options[key]=prefs[key];
  if(['auto','pen','touch'].includes(prefs.input))options.input=prefs.input;
}catch{}
Ink.input.mode=options.input;
function savePreferences(){
  const {grid,light,shorten,input}=options;
  try{localStorage.setItem(session+'.settings',JSON.stringify({grid,light,shorten,input}));}catch{}
}
const colors=()=>palette[+options.light];
const speedLabel=v=>String(v).replace('.',',')+'×';
function displayCount(n){
 const last=n%10;
 return n+' '+(last===1&&n%100!==11?'potez':'poteza');
}
function updateInfo(){
 $('undo').disabled=S.doc===sample||!S.doc.strokes.some(s=>Papers.key(s)===paperID&&(S.doc.studio!=='art'||(s.layer??1)===level));
 $('redo').disabled=S.doc===sample||!S.redo.length;
 $('export').disabled=false;
 $('docTitle').textContent=S.doc===sample?'Moji projekti':S.doc.name;
 $('trackTitle').textContent=solo?'Samo skica '+solo:S.doc===sample?'Reprodukcija primjera':S.doc.edits?.length&&S.doc.strokes.length?'Tekst i skica':S.doc.edits?.length?'Reprodukcija teksta':'Reprodukcija';
 const events=solo?S.timeline.parts.length:S.doc.strokes.length;
 $('count').textContent=S.doc===sample?'':S.doc.strokes.some(s=>s.media)?'Promjene · '+events:displayCount(events);
 let msg=S.doc===sample?'':memory.has(S.doc.id)?'Samo u ovoj kartici':pending.has(S.doc.id)?'Spremanje…':docs.has(S.doc.id)?icon('check')+'Spremljeno na uređaju':'Samo na uređaju';
 $('saveState').innerHTML=msg;
 if(watcher||mirror)$('saveState').textContent=watcher?'Connect · praćenje':'Connect · kopiranje';
 $('tip').hidden=S.doc!==sample||(S.review&&S.position<S.timeline.end)||S.playing||document.body.classList.contains('focus');
 $('reviewActions').hidden=!S.review||S.playing||S.doc===sample;
 const past=S.review&&S.position<S.timeline.end;
 $('fork').hidden=!past;
 $('fork').disabled=S.position<=0;
 $('resume').lastElementChild.textContent=solo?'Cijela bilješka':past?'Na zadnju verziju':'Nastavi pisati';
 $('statusLine').classList.toggle('paused',!$('reviewActions').hidden);
 $('statusLine').classList.toggle('past',past&&!S.playing);
 $('undo').disabled||=past;
 $('redo').disabled||=past;
 $('seek').disabled=!(S.timeline.end>0);
 for(const id of ['play','back','next'])$(id).disabled=!S.timeline.end;
 $('head').classList.toggle('off',!S.timeline.end);
 updateWriting();syncSheets();syncProfile();syncJourney();
}
function applyTools(){
 paper.dataset.grid=S.doc.studio?'blank':options.grid;showGrid();
 document.body.classList.toggle('light',options.light);
 for(const k of Object.keys(toolNames))$(k).setAttribute('aria-pressed',String(S.tool===k));
 $('colors').innerHTML='';
 let dark=palette[0];
 for(let i=0;i<5;i++){
   let b=document.createElement('button');b.className='swatch';
   b.setAttribute('aria-pressed',String(S.tool!=='eraser'&&!(S.tool==='pen'&&pigment)&&options.colors[S.tool]===i));
   b.setAttribute('aria-label',b.title=i===0&&options.light?'Crna':colorNames[i]);
   b.style.setProperty('--c',i?dark[i]:colors()[0]);
   b.innerHTML='<span></span>';b.onclick=()=>{if(S.tool==='eraser')S.tool='pen';options.colors[S.tool]=i;pigment='';applyTools();};$('colors').appendChild(b);
 }
 document.documentElement.style.setProperty('--selectedInk',pigment||colors()[options.colors.pen]);
 document.documentElement.style.setProperty('--markInk',colors()[options.colors.marker]);
 $('width').title=toolNames[S.tool]+' · '+options.widths[S.tool]+' px';
 $('speed').firstChild.textContent=speedLabel(S.rate);
 $('speed').setAttribute('aria-label','Brzina reprodukcije '+speedLabel(S.rate));
 $('loop').setAttribute('aria-pressed',String(S.repeat));
 syncProfile();
 $('focus').innerHTML=icon(document.body.classList.contains('focus')?'shrink':'expand');
}
function resizeCanvas(c,w,h,r){c.width=Math.max(1,Math.round(w*r));c.height=Math.max(1,Math.round(h*r));}
// Paper to screen: the fitted scale times the finger zoom, around a movable origin.
const viewScale=()=>S.scale*S.sheetView.k,originX=()=>S.width/2+S.sheetView.x,originY=()=>S.height/2+S.offset+S.sheetView.y;
function prepare(c){
 const k=viewScale();c.setTransform(S.ratio*k,0,0,S.ratio*k,S.ratio*originX(),S.ratio*originY());
}
function clear(c){
 c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);c.restore();
}
function resize(){
 if(S.draft)finish(null);
 S.width=surface.clientWidth||Math.max(320,innerWidth);S.height=surface.clientHeight||Math.max(220,innerHeight*.65);
 S.ratio=Math.min(3,Math.max(1,devicePixelRatio||1),Math.sqrt((S.doc.studio==='art'?2600000:10000000)/Math.max(1,S.width*S.height)));
 for(const c of [surface,active])resizeCanvas(c,S.width,S.height,S.ratio);
 paintedID=0;resizeCanvas(wave,wave.clientWidth,wave.clientHeight,Math.min(devicePixelRatio||1,2));
 render(true);paintWave();Kuke.updateInfo();
}
function resetActive(){
 if(!S.dirtyOverlay)return;
 clear(live);surface.style.opacity='1';$('nib').hidden=true;S.dirtyOverlay=false;
}
function strokePreview(s,t){
 resetActive();S.dirtyOverlay=true;
 if(s.tool==='eraser'&&S.doc.studio!=='art'){
    live.save();live.resetTransform();live.drawImage(surface,0,0);live.restore();
    surface.style.opacity='0';
 }
 const tip=S.doc.studio==='art'?previewLayers(s,t):Ink.paint(live,s,colors(),t);
 if(S.review&&tip){
   $('nib').hidden=false;$('nib').style.left=originX()+tip[0]*viewScale()+'px';$('nib').style.top=originY()+tip[1]*viewScale()+'px';
 }
}
function useScale(id){
 const isSample=S.doc===sample;
 S.sheetView={k:1,x:0,y:0};
 const small=S.height<220;
 S.scale=isSample?Math.min(S.width*(S.width<650?.88:.65)/820,Math.max(.05,(S.height-(small?44:80))/255),1.12):Ink.fit(Papers.strokes(S.doc,id),S.width,S.height);
 if((S.doc.studio&&S.doc.edits?.[0]?.kind==='example')||bySheet.get(id)?.some(part=>part.s.media)){
   const [x,y,w,h]=Design.dimensions(Papers.strokes(S.doc,id));
   const limitX=Math.max(Math.abs(x),Math.abs(x+w))*2,limitY=Math.max(Math.abs(y),Math.abs(y+h))*2;
   S.scale=Math.min(S.width*.94/Math.max(limitX,590),S.height*.95/Math.max(limitY,355),1.6);
 }
 if(S.doc.openSheet===2)S.scale=Math.min(S.scale,S.width*.89/600,S.height*.93/315);
 else if(!S.doc.studio&&S.doc.edits?.[0]?.kind==='example'&&id===1&&Papers.strokes(S.doc,1).length<=sample.strokes.length)S.scale=Math.min(S.scale,S.width*.84/820);
 S.offset=isSample?(small?-9:-Math.min(32,S.height*.06)):0;
 $('tip').style.top=Math.min(S.height-40,S.height/2+S.offset+S.scale*112+Math.min(38,S.height*.09))+'px';
 prepare(ctx);prepare(live);showGrid();
}
function render(reset=false,writing=true){
 if(writing)renderWriting(reset);
 const t=S.review?S.position:S.timeline.end;
 const id=screenSheet();
 if(paintedID!==id){paintedID=id;useScale(id);reset=true;syncSheets();}
 const parts=bySheet.get(id)||[];
 if(S.doc.studio==='art'){
   const count=Papers.upper(parts,t,'end');
   paintLayers(parts,count,t,reset||S.completed>count||!planes.length);Kuke.timeUI();return;
 }
 const marks=Snimke13.sheet(id,parts);
 if(reset||(S.completed>0&&(!parts[S.completed-1]||t<parts[S.completed-1].end))){clear(ctx);S.completed=marks?marks.restore(ctx,parts,t):0;}
 else if(marks)S.completed=marks.ahead(ctx,parts,t,S.completed);
 const began=performance.now();
 while(S.completed<parts.length&&parts[S.completed].end<=t){
   const s=parts[S.completed++].s;
   if(s.media){clear(ctx);Ink.compose(ctx,parts.slice(0,S.completed).map(p=>p.s),colors());}
   else{Ink.paint(ctx,s,colors());if(marks)marks.after(ctx,parts,S.completed);}
   // Dugo crtanje razbija se po okvirima: ostatak se dovršava u sljedećem rAF-u.
   if(marks&&S.completed%32===0)Snimke13.flush(ctx);
   if(marks&&S.completed%32===0&&performance.now()-began>12&&S.completed<parts.length&&parts[S.completed].end<=t){
     Snimke13.continueLater(()=>render(false,false));Kuke.timeUI();return;
   }
 }
 const next=parts[S.completed];
 if(next&&t>=next.start&&t>0&&next.s.media){
   resetActive();S.dirtyOverlay=true;surface.style.opacity='0';
   Ink.compose(live,parts.slice(0,S.completed+1).map(p=>p.s),colors());
 }else if(next&&t>=next.start&&t>0)Kuke.strokePreview(next.s,t-next.start);else resetActive();
 Kuke.timeUI();
}
function paintWave(){
 const w=wave.clientWidth,h=wave.clientHeight,end=S.timeline.end;
 if(!w||!h)return;
 wctx.setTransform(wave.width/w,0,0,wave.height/h,0,0);wctx.clearRect(0,0,w,h);
 // Each bar represents a short time window. Height encodes pen travel in it.
 const bins=Math.max(1,Math.floor(w/4.5)),stride=w/bins;
 const bars=new Float32Array(bins),tints=new Int8Array(bins).fill(-1);
 for(const {s,start,end:e} of S.timeline.ordered||S.timeline.parts){
   const b0=Math.floor(start/end*bins),b1=Math.min(bins-1,Math.floor(e/end*bins));
   if(s.tool==='text'){for(let i=b0;i<=b1;i++){bars[i]+=12+Math.min(60,s.e.add.length+2*s.e.del);tints[i]=s.e.kind==='paste'?3:2;}continue;}
   for(let i=b0;i<=b1;i++){bars[i]=Math.max(2,bars[i]);tints[i]=s.tool==='eraser'?5:s.c;}
   for(let j=1;j<s.p.length;j++){
     let a=s.p[j-1],b=s.p[j],idx=Math.min(bins-1,Math.floor((start+b[2])/end*bins));
     bars[idx]+=Math.hypot(a[0]-b[0],a[1]-b[1]);
   }
 }
 for(let i=0;i<bins;i++){
   let volume=tints[i]<0?0:Math.min(1,.16+.9*(1-Math.exp(-bars[i]/(17+end/bins*.24))));
   const g=2+volume*(h-5);
   wctx.fillStyle=tints[i]<0?'#48494b':tints[i]===5?'#66686c':tints[i]===0?'#a1a1a4':palette[0][tints[i]];
   const x=(i+.5)*stride;
   wctx.beginPath();wctx.lineWidth=2.3;wctx.strokeStyle=wctx.fillStyle;wctx.lineCap='round';
   wctx.moveTo(x,(h-g)/2+1);wctx.lineTo(x,(h+g)/2-1);wctx.stroke();
 }
}
function displayTime(t){
 const short=S.timeline.end>0&&S.timeline.end<10000;
 const adjusted=short?Math.round(t/100)*100:t;
 return Ink.clock(adjusted)+(short?','+Math.floor(adjusted%1000/100):'');
}
function timeUI(){
 const t=S.review?S.position:0;
 $('now').textContent=displayTime(t);$('end').textContent=displayTime(S.timeline.end);
 $('seek').max=S.timeline.end||1;$('seek').value=Math.round(t);
 $('seek').setAttribute('aria-valuetext',displayTime(t)+' od '+displayTime(S.timeline.end));
 $('head').parentNode.style.setProperty('--progress',S.timeline.end?t/S.timeline.end*100+'%':'0%');
}
function plan(){
 S.timeline=solo?Ink.schedule(Papers.strokes(S.doc,solo),options.shorten):Draft.timing(S.doc,options.shorten);
 bySheet=Papers.group(S.timeline.parts);paintWave();Kuke.updateInfo();Kuke.timeUI();
}
function pause(){
 S.playing=false;cancelAnimationFrame(S.frame);
 $('play').innerHTML=icon('play');$('play').setAttribute('aria-label',$('play').title='Pokreni reprodukciju');Kuke.updateInfo();
}
function tick(t){
 if(!S.playing)return;
 S.position+=Math.max(0,t-S.last)*S.rate;S.last=t;
 const limit=clip?.end??S.timeline.end;
 if(S.position>=limit){
   if(S.repeat){const start=clip?.start||0;S.position=start+(S.position-start)%(limit-start);}
   else{S.position=limit;render();pause();return;}
 }
 render();S.frame=requestAnimationFrame(tick);
}
function play(){
 if(!S.timeline.end||S.draft)return;
 if(S.playing){pause();return;}
 showReplayView();
 if(clip&&S.position>=clip.end)S.position=clip.start;else if(!S.review||S.position>=S.timeline.end)S.position=0;
 if(S.doc.studio==='art'&&isolated){isolated=false;render(true);}
 S.playing=S.review=true;S.last=performance.now();
 $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label',$('play').title='Pauziraj');
 Kuke.updateInfo();render();S.frame=requestAnimationFrame(tick);
}
function seekTo(t){
 clip=null;
 if(!S.timeline.end||S.draft)return;
 showReplayView();
 S.position=Ink.clamp(t,0,S.timeline.end);S.review=true;const restore=isolated;isolated=false;render(restore);Kuke.updateInfo();
}
function toEdit(){
 clip=null;
 if(S.review&&!solo&&S.position>=S.timeline.end&&S.timeline.parts.length)selectPaper(screenSheet());
 pause();S.review=false;S.position=0;
 if(solo){solo=0;Kuke.plan();changeView(previousView);resize();}
 render();Kuke.updateInfo();
}
function newDoc(show=true){
 let n=1;const names=new Set([...docs.values()].map(d=>d.name));
 while(names.has('Bilješka '+n))n++;
 let d={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),name:'Bilješka '+n,body:'',edits:[],strokes:[],last:Date.now()};
 if(show)Kuke.useDoc(d);
 return d;
}
function useDoc(d,mode){
 if(d!==S.doc)stopConnect();
 if(S.draft)finish(null);
 if(S.doc.studio!=='art')freeWidth=options.widths.pen;
 pause();clip=null;S.doc=d;S.review=false;S.position=0;resetField();resetSheets(d);
 Ucitavanje.zaDokument(d).catch(()=>{});// studiji i obrana koje ovaj rad koristi (P-017), u pozadini
 bySheet=Papers.group(Ink.schedule(d.strokes).parts);
 loadWriting(d,mode);
 S.tool='pen';Kuke.plan();resize();applyTools();if(d===sample||docs.has(d.id))remember();else S.changed=true;
}
function change(action){
 if(Kartice13.readOnly(S.doc)){toast('Rad je otvoren u drugoj kartici. Uređuj ovdje.');return;}
 if(S.draft||S.doc===sample||(S.review&&S.position<S.timeline.end))return;
 toEdit();
 if(action==='undo'){const removed=Papers.pull(S.doc,paperID,S.doc.studio==='art'?level:-1);if(removed){S.redo.push(removed);recordUndo7('undo',removed);}}
 if(action==='redo'&&S.redo.length){const s=S.redo.pop();Papers.put(S.doc,s);recordUndo7('redo',s);}
 Kuke.plan();render(true);refreshArt();Kuke.storeDoc();
}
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
surface.addEventListener('pointerdown',startDraw);
surface.addEventListener('pointermove',move);
for(const ev of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(ev,finish);
surface.addEventListener('contextmenu',e=>e.preventDefault());
surface.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
$('play').onclick=$('try').onclick=play;
$('back').onclick=()=>{pause();seekTo(0);};
$('next').onclick=()=>{pause();seekTo(S.timeline.end);};
$('resume').onclick=toEdit;
$('loop').onclick=()=>{S.repeat=!S.repeat;applyTools();toast(S.repeat?'Ponavljanje uključeno':'Ponavljanje isključeno');};
$('seek').onpointerdown=()=>{S.seekPointer=true;S.wasPlaying=S.playing;pause();};
$('seek').oninput=e=>{if(S.playing)pause();seekTo(Number(e.target.value));};
for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,()=>{
 if(!S.seekPointer)return;
 S.seekPointer=false;if(S.wasPlaying&&!S.playing&&S.position<S.timeline.end)play();
});
$('undo').onclick=()=>change('undo');$('redo').onclick=()=>change('redo');
$('new').onclick=()=>createNote();
for(const name of Object.keys(toolNames))$(name).onclick=()=>{if(name===S.tool&&name==='pen'&&drawingMode())setInstrument('free');else if(name===S.tool)widthMenu();else{S.tool=name;applyTools();}};
$('focus').onclick=()=>{
 if(S.draft)return;
 if(S.review)toEdit();document.body.classList.toggle('focus');applyTools();resize();
 $('focus').setAttribute('aria-label',$('focus').title=document.body.classList.contains('focus')?'Vrati alatnu traku':'Prikaz bez ometanja');
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){finish(null);pause();}});
window.addEventListener('pagehide',()=>{finish(null);pause();});
document.addEventListener('keydown',e=>{
 if(e.target.isContentEditable)return;
 if(dialog.open||S.draft||(e.target.tagName==='INPUT'&&e.target!==$('seek')))return;
 if(e.target===$('seek')&&e.key.startsWith('Arrow'))e.preventDefault();
 if(e.key==='Escape'){if(document.body.classList.contains('focus'))$('focus').click();else toEdit();}
 if(e.code==='Space'&&(!e.target.closest('button')||e.target.closest('#play'))){e.preventDefault();play();}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();change(e.shiftKey?'redo':'undo');}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowDown'){
   pause();seekTo(S.position+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*Math.min(1000,S.timeline.end/10));
 }
});
// Device-only notebook. A write failure never replaces a drawing in memory.
function remember(){
 S.changed=true;
 try{localStorage.setItem(session,S.doc===sample?'sample':S.doc.id);}catch{}
}
function storeDoc(d=S.doc,stamp=true){
 if(d===sample)return;
 if(!docs.has(d.id)&&[...docs.values()].some(note=>note.name===d.name))d.name=uniqueTitle(d.name);
 if(stamp){d.last=Date.now();mirrorChange(d);if(typeof syncChanged11==='function')syncChanged11(d);}docs.set(d.id,d);if(d===S.doc&&!d.trashed)remember();
 pending.set(d.id,Symbol());commit8(d);
}
function initStorage(){
 const demoRoute=['studio11','kuca','tijek','stablo','privatnost'].includes(requestedView.get('primjer'));
 try{
   const req=indexedDB.open(session,3);
   req.onblocked=()=>{storage11.status='blocked';updateHome11();};
   req.onerror=()=>{storage11.status='memory';updateHome11();};
   req.onupgradeneeded=()=>Pohrana13.upgrade(req.result);
   req.onsuccess=()=>{
     S.db=req.result;
     S.db.onversionchange=()=>{S.db.close();S.db=null;storage11.status='memory';updateHome11();};
     const rtx=S.db.transaction(['pages','strokes13','quarantine13'],'readonly');
     const all=rtx.objectStore('pages').getAll(),allSegs=rtx.objectStore('strokes13').getAll(),allQuarantine=rtx.objectStore('quarantine13').getAll();
     all.onerror=()=>{storage11.status='failed';updateHome11();};
     rtx.oncomplete=async()=>{
       const ready=[],segsOf=new Map(),known=new Map((allQuarantine.result||[]).map(q=>[q.id,q]));
       for(const g of allSegs.result){if(!segsOf.has(g.id))segsOf.set(g.id,[]);segsOf.get(g.id).push(g);}
       const bad=[];
       for(const raw of all.result){
         try{
            let entry=Pohrana13.assemble(raw,segsOf.get(raw.id)||[],Compact11.unpack);
            if(!Array.isArray(entry.strokes)||typeof entry.name!=='string')throw Error('entry');
            await Ucitavanje.zaDokument(entry);
            Papers.validate(entry);
            if(docs.has(entry.id))continue;
            let moved=false;
            if(Migracije13.needs(entry)){
              try{
                const before=await Migracije13.fingerprint(entry),result=Migracije13.run(entry);
                await Migracije13.backup(S.db,raw,segsOf.get(raw.id)||[],before);
                Object.assign(entry,result.doc);moved=true;
              }catch(e){throw Error(e.message==='novije'?'novije':'migracija');}
            }
            docs.set(entry.id,entry);rememberRevision8(entry);ready.push(entry);
            if(moved)Migracije13.expect(entry);
         }catch(e){storage11.failed++;bad.push({raw,reason:e.message==='entry'?'oblik':e.message});}
       }
       Pohrana13.quarantine(S.db,bad,segsOf,known,ready).catch(()=>{});
       for(const d of ready)if(Migracije13.expected.has(d.id))Kuke.storeDoc(d,false);
       storage11.status='ok';updateHome11();Bilj13.afterLoad();
       // Warm bitmap-dependent media only. Yield while loading a large collection.
       for(const entry of ready)if(entry.strokes.some(s=>s.media?.kind==='image')){
          try{await Media.load(entry);}catch{storage11.failed++;}
       }
       let recent='';try{recent=localStorage.getItem(session);}catch{}
       if(!demoRoute&&!S.changed&&!S.draft&&!S.playing&&!S.review&&docs.get(recent)&&!docs.get(recent).trashed)Kuke.useDoc(docs.get(recent),startBoth?'both':undefined);
       for(const id of memory){const d=docs.get(id);if(d)Kuke.storeDoc(d,false);}
       if(dialog.open&&dialog.dataset.page==='connect'&&$('modalName').textContent==='Moji uređaji')deviceMenu();
       statusHome11();if(dialog.open&&dialog.dataset.page==='shelf')refreshShelf();
       if(dialog.open&&dialog.dataset.page==='portfolio')portfolio();
       if(dialog.open&&dialog.dataset.page==='defense'&&$('contents').querySelector('.reviewHome8')){
          if($('modalName').textContent==='Mentorstvo')mentorIntro9();else defenseMenu8();
       }
       if(dialog.open&&dialog.dataset.page==='connect'&&$('contents').querySelector('.connectList'))connectMenu();
     };
   };
 }catch{storage11.status='memory';updateHome11();}
}
dialog.addEventListener('close',()=>{if(!dialog.open)endShow8();});
Dijalog.prijeOtvaranja(()=>{if(S.playing)pause();});
$('close').onclick=close;
dialog.onclick=e=>{if(e.target===dialog){const a=dialog.getBoundingClientRect();if(e.clientX<a.left||e.clientY<a.top||e.clientX>a.right||e.clientY>a.bottom)close();}};
function widthMenu(){
 Kuke.modal('Debljina poteza');let line=el('div','',$('contents'),'row');el('span',toolNames[S.tool],line);
 let read=el('span','',line),input=el('input');input.type='range';input.min=S.tool==='pen'?1:4;input.max={pen:12,marker:48,eraser:68}[S.tool];input.step=S.tool==='pen'?.1:1;input.value=options.widths[S.tool];
 input.setAttribute('aria-label','Debljina poteza');
 const preview=el('div');preview.style.cssText='height:80px;background:var(--paper);border-radius:12px;display:grid;place-items:center';
 let stroke=el('span','',preview);
 const show=()=>{
   read.textContent=input.value.replace('.',',')+' px';
   stroke.style.cssText='border-radius:40px;width:75%;height:'+input.value+'px;background:'+(S.tool==='eraser'?'#88888875':colors()[options.colors[S.tool]])+';opacity:'+(S.tool==='marker'?.48:1);
   options.widths[S.tool]=+input.value;applyTools();
 };
 input.oninput=show;show();btn('Gotovo',close);
}
$('width').onclick=widthMenu;
function settingsMenu(){
 Kuke.modal('Papir i unos');
 if(!S.doc.studio){el('div','Podloga',$('contents'),'label');
 const papers=el('div','',$('contents'),'group');
 for(const [key,name] of Object.entries({dots:'Točke',squares:'Kvadrati',lines:'Crte',blank:'Prazno'})){
   const b=btn(name,()=>{options.grid=key;savePreferences();applyTools();Kuke.settingsMenu();},'choice',papers);
   b.setAttribute('aria-pressed',String(options.grid===key));
 }
 }else if(S.doc.studio!=='art')toggle('Prikaži mrežu',options.grid!=='blank',v=>{options.grid=v?'squares':'blank';applyTools();});
 toggle('Svijetli papir',options.light,v=>{options.light=v;savePreferences();applyTools();render(true);refreshArt();});
 el('div','Unos prstom',$('contents'),'label');
 const inputs=el('div','',$('contents'),'group');
 for(const [key,name] of Object.entries({auto:'Automatski',pen:'Crtaj samo olovkom',touch:'Prst uvijek crta'})){
   const b=btn(name,()=>{options.input=Ink.input.mode=key;savePreferences();Kuke.settingsMenu();},'choice',inputs);
   b.setAttribute('aria-pressed',String(options.input===key));
 }
 el('small',{auto:'Prst crta dok ne upotrijebiš olovku. Nakon toga jedan prst pomiče skicu, a dvostruki dodir vraća prikaz.',pen:'Olovka i miš crtaju. Prst pomiče skicu, a dlan na zaslonu ne ostavlja trag.',touch:'Prst crta i nakon olovke. Dok olovka piše, dodir dlanom se zanemaruje.'}[options.input]+' S dva prsta pomiči, povećavaj ili smanjuj skicu.');
 if(typeof Geste13!=='undefined')toggle('Geste: dva prsta poništavaju, tri ponavljaju',Geste13.ukljucene(),v=>Geste13.postavi(v));
 toggle('Skrati duge stanke u reprodukciji',options.shorten,v=>{options.shorten=v;savePreferences();toEdit();Kuke.plan();render(true);});
 btn('Gotovo',close);
}
$('settings').onclick=Kuke.settingsMenu;
$('speed').onclick=()=>{
 const continuePlay=S.playing;Kuke.modal('Brzina reprodukcije');
 for(const v of [.25,.5,1,1.5,2,4])opt(v===S.rate?'check':'play',speedLabel(v),v===1?'Izvorna brzina poteza':'',()=>{S.rate=v;applyTools();close();if(continuePlay)play();},$('contents'),S.rate===v);
};
$('library').onclick=()=>library();
$('private').onclick=async()=>{
 Kuke.modal('Privatna bilješka');
 el('p','Tekst i rukopis ostaju u ovom pregledniku. Studio ih ne šalje nastavniku ni poslužitelju bez tvoje radnje. Svatko s pristupom ovom profilu preglednika može otvoriti spremljene bilješke.');
 el('p','Sigurnosna kopija (.json) uključuje i obrisani tekst i poteze. Brisanjem podataka preglednika gubiš lokalne bilješke. Za prijenos odabranih odlomaka koristi „U rad”.');
 if(S.doc===sample){el('small','Trenutačno gledaš pripremljeni primjer. Počni pisati za svoju skicu.');}
 else if(S.timeline.end){
   const imported=importedOrigin(S.doc);
   if(imported){
     el('p','Uvezena datoteka. Povijest počinje pri uvozu '+new Date(imported.at).toLocaleString('hr-HR')+'.');
     if(imported.sourceHash){
       el('div','SHA-256 izvorne datoteke',$('contents'),'label');
       el('code',String(imported.sourceHash));
     }
   }
   const first=S.doc.edits?.[0]?.kind==='example'?{e:S.doc.edits[0]}:(S.timeline.ordered||S.timeline.parts)[0].s;
   if(first.e?.kind==='example')el('small','Bilješka počinje pripremljenim primjerom. Vrijeme primjera je simulirano.');
   else{el('div','Prva promjena prema satu uređaja',$('contents'),'label');el('div',new Date(first.at).toLocaleString('hr-HR'));}
   el('div','SHA-256 zapisa za izvoz',$('contents'),'label');
   const code=el('code','Izračun…');
   el('small','Otisak služi za usporedbu zapisa. Ne potvrđuje autora ni vrijeme nastanka.');
   digest(JSON.stringify(payload(S.doc))).then(hash=>code.textContent=hash||'Nije dostupan u ovom pregledniku.').catch(()=>code.textContent='Nije dostupan.');
 }
 btn('U redu',close);
};
function png(source=S.doc,id=screenSheet()){
 const chosen=Papers.strokes(source,id);
 if(!chosen.length){toast('Odabrana skica je prazna.');return;}
 const c=sketchCanvas(chosen,1,1900);
 const file='Skica-'+id+'.png';c.toBlob(blob=>{
  if(!blob)return toast('Izvoz nije uspio.');
  if(blob.size>5000000)return toast('Slika prelazi 5 MB.');
  Kuke.download(blob,file);
 },'image/png');
}
$('export').onclick=()=>Kuke.exportNote();
$('upload').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 await inspectCopy8(file);
};
function startStudio(){
 resetSheets(S.doc);Kuke.plan();applyTools();resize();initStorage();
 const observer=new ResizeObserver(()=>resize());observer.observe($('drawing'));observer.observe(wave);
 window.addEventListener('resize',()=>resize());
}
// Ono što druge (klasične) skripte čitaju: živi izvoz, a globalna imena postavlja platno/most.js (stanje prikaza i reprodukcije čita iz `S`, ne iz izvoza). Popis mora biti jednak MOST_PLATNO
// (osim kuka); test/moduli.test.mjs to provjerava.
export {
 Platno,palette,toolNames,options,surface,ctx,live,sample,docs,dialog,
 memory,pending,session,colors,displayCount,applyTools,viewScale,originX,originY,prepare,clear,resize,
 resetActive,render,displayTime,pause,play,seekTo,toEdit,newDoc,finish,remember,png,startStudio
};
