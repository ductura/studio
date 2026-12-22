'use strict';
const fields=Studiji.fields();
const instrumentNames={free:'Slobodno',line:'Pravac',rect:'Pravokutnik',circle:'Kružnica',measure:'Kota',wall:'Zid',room:'Prostorija',door:'Vrata',ink:'Tuš',graphite:'Grafit',wash:'Akvarel',gouache:'Gvaš'};
const layerNames=['Podloga','Motiv','Detalji'];
let freeWidth=3.3;
let instrument='free',magnetic=true,angles=true,level=1,isolated=false,pigment='',opacity=.95,profileKey='';
let snapPoints=true,altHeld=false;
function resetField(){
 instrument=doc.studio==='arch'?'wall':doc.studio==='tech'?'line':doc.studio==='art'?'ink':'free';
 magnetic=true;snapPoints=true;angles=doc.studio==='arch';level=1;isolated=false;pigment='';opacity=1;
 options.widths.pen=doc.studio==='art'?3:freeWidth;
 profileKey='';resetPlanes();
}
function studioSheet(mode){
 const d=newDoc(false);
 if(mode){d.studio=mode;d.name=uniqueTitle(Studiji.fresh(mode));}
 if(mode==='arch')d.ratio=50;
 return d;
}
function chooseStudy(mode,example=false){
 if(Ucitavanje.neucitan(mode))return Ucitavanje.studio(mode).then(()=>chooseStudy(mode,example));
 if(example&&!Ucitavanje.spremno('primjeri'))return Ucitavanje.treba('primjeri').then(()=>chooseStudy(mode,example));
 if(dialog.open)close();
 const d=example?study(newDoc(false),mode):studioSheet(mode);
 d.name=uniqueTitle(d.name);
 useDoc(d,mode?'ink':'both');
 if(!example&&Studiji.create(mode)==='pro10')openPro10(mode);
 else if(!example)toast(mode?fields[mode].title+' · nova bilješka':'Nova bilješka');
}
function studios(){
 if(!Ucitavanje.spremno('studiji','primjeri'))return Ucitavanje.treba('studiji','primjeri').then(studios);
 const box=modal('Ductura Studio','studios');hubNav(box,'Studiji');
 const groups=el('div','',box,'groups7');
 const versions=btn('Vodič',roadmap10,'filter7 versions9',groups);

 const list=el('div','',box,'studioCards');
 for(const [group,keys] of [['Sve',[]],...Studiji.groups]){
   const b=btn(group,()=>{for(const t of groups.children)t.setAttribute('aria-pressed',String(t===b));for(const row of list.children)row.hidden=keys.length>0&&!keys.includes(row.dataset.mode);},'filter7',groups);b.setAttribute('aria-pressed',String(!keys.length));
 }
 groups.append(versions);
 for(const key of Studiji.ids()){
  const f=fields[key];
  const item=el('section','',list,'studioCard');item.dataset.mode=key;
  const panel=btn('',()=>startPro10(key),'showExample',item);
  panel.setAttribute('aria-label','Otvori studio · '+name10(key));
  if(Studiji.module(key))panel.appendChild(canvas10(key,Studiji.initial(key),540));
  else {const draft=study({edits:[],strokes:[],body:''},key);panel.appendChild(sketchCanvas(draft.strokes,0,640));}
  const inner=el('div','',item,'studioInner');
  const title=el('h3',name10(key),inner);title.prepend(iconEl(key));
  el('p',Studiji.copy(key)||f.summary,inner);
  const start=btn('',()=>chooseStudy(key),'startStudy',inner);
  start.replaceChildren(iconEl('plus'),'Nova bilješka');start.setAttribute('aria-label','Nova bilješka · '+f.title);start.title='Nova bilješka';
  const base=btn('Ogledni rad',()=>chooseStudy(key,true),'baseExample10',inner);base.setAttribute('aria-label','Primjer · '+f.sample);
 }
 const actions=el('div','',box,'studioActions');
 btn('Primjer dorade',()=>example10(),'plainNote',actions);
 const viewBoard=btn('',()=>boardOpen(true,true),'plainNote',actions);viewBoard.replaceChildren(iconEl('board7'),'Primjer platna');
 const enter=btn('',fileMenu,'plainNote',actions);enter.replaceChildren(iconEl('open'),'Uvezi datoteku');
 const general=btn('',()=>chooseStudy(null),'plainNote',actions);general.replaceChildren(iconEl('book'),'Nova bilješka');
 el('small','Odaberi sliku za rad u studiju ili + za praznu bilježnicu. Radovi se čuvaju na uređaju.',box);
}
function setInstrument(name){
 if(review||draft)return;
 instrument=name;Platno.tool='pen';
 if(doc.studio==='art'){
   options.widths.pen=({ink:3,graphite:6,wash:35,gouache:17})[name];
   opacity=name==='wash'?.62:name==='graphite'?.77:1;
 }
 applyTools();syncProfile();
 if(innerWidth<950||view==='both')toast(instrumentNames[name]);
}
function drawingMode(){
 return ['arch','tech'].includes(doc.studio)&&tool==='pen'&&instrument!=='free';
}
// Which end of a toolbar has more tools beyond the edge; studios.css draws the arrow there.
// Phone on its side: the trays are columns (access.css).
const upright=tray=>getComputedStyle(tray).flexDirection==='column';
function trayEdges(){
 for(const id of ['special','tools','format']){
  const tray=$(id),down=upright(tray),room=down?tray.scrollHeight-tray.clientHeight:tray.scrollWidth-tray.clientWidth,at=down?tray.scrollTop:tray.scrollLeft;
  tray.dataset.more=!(room>1)?'':at<=1?'end':at>=room-1?'start':'both';
 }
}
const trayWatch='ResizeObserver' in window?new ResizeObserver(trayEdges):null;
for(const id of ['special','tools','format']){
 $(id).addEventListener('scroll',trayEdges,{passive:true});trayWatch?.observe($(id));
 // The browser leaves a partly visible button where it is; keyboard focus must show all of it, clear of the arrow.
 $(id).addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))e.target.scrollIntoView({block:'nearest',inline:'nearest'});});
}
// In a column only the chosen colour is shown; the first tap opens the row, the second one picks and closes.
function openColors(open){
 const row=$('colors'),at=row.getBoundingClientRect();
 if(open){row.style.setProperty('--colorsX',at.right+'px');row.style.setProperty('--colorsY',at.top+'px');}
 row.classList.toggle('open',open);
}
$('colors').addEventListener('click',e=>{
 const open=$('colors').classList.contains('open');
 if(!open&&upright($('tools'))){e.stopPropagation();openColors(true);}
 else if(open)openColors(false);
},true);
// A tap on the paper only closes the row; it must not leave a dot.
document.addEventListener('pointerdown',e=>{
 if(!$('colors').classList.contains('open')||e.target.closest?.('#colors'))return;
 openColors(false);if(e.target.closest?.('#surface'))e.stopPropagation();
},true);
window.addEventListener('resize',()=>openColors(false));
// On a phone the tray has no room for the hint, so it is said once, on the first drawing it applies to.
let hintLeft='';
function penHint(hint){
 const label=$('special').querySelector('.annotationHint'),key=session+'.savjet14';
 if(!label||view==='text'||label.checkVisibility?.())return;
 try{if(localStorage.getItem(key))return;}catch{return;}
 hintLeft=dialog.open?hint:'';
 if(!hintLeft){toast(hint);try{localStorage.setItem(key,'1');}catch{}}
}
dialog.addEventListener('close',()=>{if(hintLeft)setTimeout(()=>penHint(hintLeft),600);});
function syncProfile(){
 const m=doc.studio;
 $('work7').hidden=review&&!playing&&doc!==sample;
 $('studios').disabled=!!draft;
 const key=[m,latestItem(doc,paperID)?.kind,tool,instrument,review,magnetic,angles,snapPoints,pigment,level,isolated,doc.ratio,options.light,options.colors.pen,view,doc===sample].join('|');
 if(profileKey===key)return;profileKey=key;
 $('studios').replaceChildren(iconEl(m||'studios'));el('span',fields[m]?.title||'Studiji',$('studios'));$('studios').append(iconEl('down'));
 $('studios').title='Odaberi studio';
 const tray=$('special');if(app.dataset.studio!==(m||''))tray.scrollLeft=0;
 app.dataset.studio=m||'';
 tray.replaceChildren();tray.hidden=!m;
 if(!m)return;
 const action=(glyph,name,cb,label='')=>{
   const b=btn('',cb,'instrument',tray);b.replaceChildren(iconEl(glyph));
   if(label)el('span',label,b);
   b.setAttribute('aria-label',name);b.title=name;b.disabled=review;
   return b;
 };
 const type=objectType(m);
 if(Pro10.get(m))action(m,'Otvori napredne alate',()=>openPro10(m),'Napredno').classList.add('editDesk');
 function addDesk(){
   const edit=action(type,titleFor[type],openDesk,titleFor[type]);edit.classList.add('editDesk');
 }
 if(Media.fields.includes(m)){
   // No studio has a dialog any more: old records open in the studio, which converts them (P-049).
   const hint='Olovkom možeš pisati po prikazu.',pro=tray.querySelector('.editDesk');
   el('small',hint,tray,'annotationHint');trayEdges();
   if(pro)pro.title+='. '+hint;
   setTimeout(()=>penHint(hint),600);
   return;
 }
 for(const name of fields[m].tools){
   const b=action(name,instrumentNames[name],()=>setInstrument(name),instrumentNames[name]);
   b.setAttribute('aria-pressed',String(tool==='pen'&&instrument===name));
 }
 el('span','',tray,'sep');
 if(m==='art'){
   const mix=action('art','Paleta i neprozirnost',artMenu);mix.classList.add('paintSwatch');mix.style.setProperty('--swatch',pigment||colors()[options.colors.pen]);
   const stack=action('layers','Slojevi slike',layerMenu,layerNames[level]);stack.classList.add('activeLevel');stack.setAttribute('aria-pressed',String(isolated));
 }else{
   const magnet=action('magnet','Hvatanje za mrežu',()=>{magnetic=!magnetic;syncProfile();toast(magnetic?'Hvatanje za mrežu uključeno':'Slobodan položaj');});
   magnet.setAttribute('aria-pressed',String(magnetic));
   if(m==='tech'){
     const point=action('pin','Hvatanje za krajeve i sjecišta (Alt isključuje)',()=>{snapPoints=!snapPoints;syncProfile();toast(snapPoints?'Hvatanje za krajeve i sjecišta uključeno':'Hvatanje za krajeve i sjecišta isključeno');});
     point.setAttribute('aria-pressed',String(snapPoints));
   }
   const adjust=action('measureSet','Mjere i mjerilo',()=>measureMenu(),m==='arch'?'1 : '+(doc.ratio||50):'mm');adjust.classList.add('units');
 }
 addDesk();trayEdges();
}
function artMenu(){
 const area=modal('Paleta i neprozirnost','paleta');
 const custom=el('input');custom.type='color';custom.value=pigment||colors()[options.colors.pen];custom.setAttribute('aria-label','Odaberi boju');
 const row=el('div','',area,'paletteRow');
 const choose=value=>{pigment=custom.value=value;Platno.tool='pen';applyTools();syncProfile();};
 custom.oninput=()=>choose(custom.value);
 const chips=['#f8eaca','#ffc776','#f39a71','#da6972','#984466','#705886','#7d83c7','#537eae','#214f6b','#173d47','#468677','#a4bd87','#644235','#201d2b'];
 for(const color of chips){
  const swatch=btn('',()=>choose(color),'chip',row);swatch.style.backgroundColor=color;swatch.setAttribute('aria-label','Boja '+color);
 }
 el('small','Miješanje boja · RGB',area);
 const tools=el('div','',area,'mix7');
 const control=(name,type,v)=>{const a=el('input','',tools);a.type=type;a.value=v;a.setAttribute('aria-label',name);return a;};
 const first=control('Prva boja','color',custom.value),mix=control('Udio druge boje','range',50),last=control('Druga boja','color','#d96a46');
 const outColor=btn('',()=>choose(blend()),'minor',area);
 function blend(){
   const rgb=[1,3,5].map(i=>[first,last].map(input=>parseInt(input.value.slice(i,i+2),16)));
   const color='#'+rgb.map(([a,b])=>Math.round(a+(b-a)*mix.value/100).toString(16).padStart(2,'0')).join('');
   outColor.textContent='Upotrijebi '+color+'  ·  '+mix.value+' %';outColor.style.border='3px solid '+color;return color;
 }
 first.oninput=last.oninput=mix.oninput=blend;blend();
 const out=el('div','',area,'row');el('span','Neprozirnost',out);const value=el('span',Math.round(opacity*100)+' %',out);
 const slider=el('input');slider.type='range';slider.min=5;slider.max=100;slider.value=Math.round(opacity*100);slider.setAttribute('aria-label','Neprozirnost kista');
 slider.oninput=()=>{opacity=Number(slider.value)/100;value.textContent=slider.value+' %';Platno.tool='pen';applyTools();syncProfile();};
 btn('Gotovo',close);
}
function layerMenu(){
 modal('Slojevi slike','layers');
 for(const i of [2,1,0]){
   const page=Papers.strokes(doc,paperID).filter(s=>(s.layer??1)===i);
   const item=btn('',()=>{level=i;selectPaper(paperID);close();syncProfile();render(true);updateInfo();},'layerRow',$('contents'));
   const thumb=el('span','',item,'thumb');if(page.length)thumb.appendChild(sketchCanvas(page,0,180));
   const text=el('span',layerNames[i],item);el('small',displayCount(page.length),text);
   if(i===level)item.append(iconEl('check'));
 }
 toggle('Prikaži samo aktivni sloj',isolated,v=>{isolated=v;syncProfile();render(true);});
 el('small','Gumica i poništavanje djeluju na odabrani sloj. Reprodukcija, umetanje i izvoz obuhvaćaju sve slojeve.');
 btn('Gotovo',close);
}
function measureMenu(){
 const arch=doc.studio==='arch',area=modal('Mjere i mjerilo','measures');
 el('small',arch?'Mreža je u koracima od 25 cm. Mjerilo određuje veličinu nacrta u SVG datoteci.':'Mreža je u koracima od 5 mm. SVG čuva dimenzije u milimetrima.',area);
 if(arch){
  const group=el('div','',area,'group ratioGroup');
  for(const n of [20,50,100,200]){
   const b=btn('1 : '+n,()=>{doc.ratio=n;storeDoc();syncProfile();measureMenu();},'choice',group);
   b.setAttribute('aria-pressed',String(n===(doc.ratio||50)));
  }
 }
 toggle(arch?'Poravnaj zidove i vrata pod 90°':'Poravnaj pravce i kote svakih 15°',angles,v=>{angles=v;});
 el('div',arch?'Umetni zid po mjeri':'Umetni pravac po mjeri',area,'label');
 const inputs=el('div','',area,'numberPair');
 function number(label,initial){
   const l=el('label',label,inputs);
   const input=el('input','',l);input.type='text';input.inputMode='decimal';input.value=initial;
   return input;
 }
 const size=number(arch?'Duljina (m)':'Duljina (mm)',arch?'3,5':'80'),deg=number('Kut (°)','0');
 const report=el('small','',area);report.hidden=true;
 btn(arch?'Umetni zid':'Umetni pravac',()=>{
   const value=x=>Number(x.value.trim().replace(',','.'));
   const r=value(size)*Design.unit(doc.studio),f=value(deg)*Math.PI/180;
   if(!deg.value.trim()||!Number.isFinite(f)||!(r>=.01&&r<=50000)){report.hidden=false;report.textContent='Provjeri duljinu i kut.';return;}
   const x=r*Math.cos(f)/2,y=-r*Math.sin(f)/2;
   const g=arch?'wall':'line';
   const s={at:Date.now(),sheet:paperID,p:Design.geometry(g,[-x,-y],[x,y],400),g,units:doc.studio,c:options.colors.pen,tool:'pen',w:arch?6:2.2};
   close();doc.strokes.push(s);redo.length=0;plan();resize();refreshArt(paperID);storeDoc();toast(Design.details(s));
 });
 el('small','Linija se umeće u sredinu papira. Na zaslonu se nacrt prilagođava prostoru.');
 if(Papers.strokes(doc,paperID).some(s=>s.tool==='eraser')){el('small','Nakon uporabe gumice spremi PNG. Tako obrisane linije ostaju izvan datoteke.');btn('Izvezi PNG',()=>{close();png();},'option');}
 else if(Papers.strokes(doc,paperID).length){
  btn('Izvezi SVG',()=>{close();saveVector(doc,paperID);},'option');
  btn('Izvezi DXF',()=>{close();saveDxf(doc,paperID);},'option');
 }
 btn('Gotovo',close,'minor');
}
function saveVector(source,n){
 const svg=Design.svg(Papers.strokes(source,n),source.studio,source.ratio||50,palette[1]);
 download(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),'Nacrt-'+n+'.svg');
}
function styleStroke(s){
 if(doc.studio==='art'){
    s.layer=level;
    if(s.tool==='pen'){s.brush=instrument;s.alpha=opacity;if(pigment)s.rgb=pigment;}
 }else if(drawingMode()&&s.tool==='pen'){
    s.g=instrument;s.units=doc.studio;
    s.w=({wall:6,room:5.5,measure:1.55,door:2})[instrument]||options.widths.pen*.7;
 }
}
// Snapping to existing endpoints, rectangle corners, circle centres and line intersections (P-058).
// Pure geometry on stored strokes; it never changes the data format, only which coordinates get stored.
const Hvatanje=(()=>{
 const LINES=['line','measure'],BOXES=['rect'];
 const valid=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 function keyPoints(s){
  const p=s.p;
  if(!s||!s.g||s.tool!=='pen'||!Array.isArray(p)||p.length<2||!p.every(valid))return [];
  if(LINES.includes(s.g))return [{x:p[0][0],y:p[0][1],kind:'end'},{x:p.at(-1)[0],y:p.at(-1)[1],kind:'end'}];
  if(BOXES.includes(s.g))return p.length<4?[]:p.slice(0,4).map(q=>({x:q[0],y:q[1],kind:'end'}));
  if(s.g==='circle'&&p.length>=129){
   const out=[{x:(p[0][0]+p[64][0])/2,y:(p[0][1]+p[64][1])/2,kind:'centre'}];
   for(const i of [0,32,64,96])out.push({x:p[i][0],y:p[i][1],kind:'end'});
   return out;
  }
  return [];
 }
 function segments(s){
  const p=s.p;
  if(!s||!s.g||s.tool!=='pen'||!Array.isArray(p)||!p.every(valid))return [];
  if(LINES.includes(s.g)&&p.length>=2)return [[p[0],p.at(-1)]];
  if(BOXES.includes(s.g)&&p.length>=4)return [[p[0],p[1]],[p[1],p[2]],[p[2],p[3]],[p[3],p[0]]];
  return [];
 }
 // Proper crossing of two segments (parameters inside both), or null for parallel or disjoint ones.
 function intersect(a,b,c,d){
  const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],den=rx*sy-ry*sx;
  if(Math.abs(den)<1e-9)return null;
  const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/den,u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/den;
  if(t<0||t>1||u<0||u>1)return null;
  return [a[0]+t*rx,a[1]+t*ry];
 }
 function candidates(strokes,limit=300){
  const points=[],segs=[];
  for(const s of strokes){points.push(...keyPoints(s));segs.push(...segments(s));}
  const n=Math.min(segs.length,limit);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const x=intersect(segs[i][0],segs[i][1],segs[j][0],segs[j][1]);
   if(x)points.push({x:x[0],y:x[1],kind:'cross'});
  }
  return points;
 }
 // Nearest candidate within the radius (same units as the points); ties favour the earlier one.
 function nearest(points,x,y,radius){
  let best=null,bd=radius*radius;
  for(const q of points){
   const d=(q.x-x)*(q.x-x)+(q.y-y)*(q.y-y);
   if(d<=bd){best=q;bd=d;}
  }
  return best;
 }
 // Pointer radius in CSS px: a fingertip is less precise than a pen, a pen than a mouse.
 const radius=input=>input==='touch'?18:input==='pen'?12:10;
 return {keyPoints,segments,intersect,candidates,nearest,radius};
})();
// end of Hvatanje (test/hvatanje.test.mjs loads this block alone, because the rest of the file needs the browser)
function updateShape(s,x,y,t){
 const tech=doc.studio==='tech';
 let hit=null;
 if(tech&&snapPoints&&!altHeld){
   draft.snapPool??=Hvatanje.candidates(Papers.strokes(doc,paperID));
   hit=Hvatanje.nearest(draft.snapPool,x,y,Hvatanje.radius(s.input)/viewScale());
 }
 draft.snapHit=hit;
 const a=hit?[hit.x,hit.y]:magnetic?Design.snap(x,y,20):[x,y];
 if(!draft.startPoint)draft.startPoint=a;
 const first=draft.startPoint;
 let end=a;
 if(angles&&!hit&&['line','wall','door','measure'].includes(s.g)){
   if(s.units==='arch'){
     end=Math.abs(a[0]-first[0])>=Math.abs(a[1]-first[1])?[a[0],first[1]]:[first[0],a[1]];
   }else end=Design.polar(first,a,Math.PI/12);
 }
 draft.short=Math.hypot(first[0]-end[0],first[1]-end[1])<.2||(['rect','room'].includes(s.g)&&(Math.abs(first[0]-end[0])<.2||Math.abs(first[1]-end[1])<.2));
 s.p=Design.geometry(s.g,first,end,t);$('measureRead').hidden=false;$('measureRead').textContent=Design.details(s);
}
// The snap marker is drawn on the live canvas after each preview: a ring, with a square for an end,
// a cross for a centre and an X for an intersection. It is never stored.
if(typeof Kuke!=='undefined'&&typeof Kuke.strokePreview==='function'){// not defined when this file is loaded in Node tests
Kuke.omotaj('strokePreview',previewBase=>function(s,t){
 previewBase(s,t);
 const m=draft?.stroke===s&&draft.snapHit;
 if(!m)return;
 const k=viewScale(),r=7/k;
 live.save();live.lineJoin='round';live.lineCap='round';
 for(const [color,width] of [['#ffffff',4.5],['#d9480f',2]]){
   live.strokeStyle=color;live.lineWidth=width/k;live.beginPath();
   if(m.kind==='cross'){live.moveTo(m.x-r,m.y-r);live.lineTo(m.x+r,m.y+r);live.moveTo(m.x+r,m.y-r);live.lineTo(m.x-r,m.y+r);}
   else if(m.kind==='centre'){live.arc(m.x,m.y,r,0,Math.PI*2);live.moveTo(m.x-r*.45,m.y);live.lineTo(m.x+r*.45,m.y);live.moveTo(m.x,m.y-r*.45);live.lineTo(m.x,m.y+r*.45);}
   else live.rect(m.x-r*.8,m.y-r*.8,r*1.6,r*1.6);
   live.stroke();
 }
 live.restore();
});
addEventListener('keydown',e=>{if(e.key==='Alt'&&!altHeld){altHeld=true;}});
addEventListener('keyup',e=>{if(e.key==='Alt')altHeld=false;});
addEventListener('blur',()=>{altHeld=false;});
}
function showGrid(){
 Stranice.podloga();
 const guide=$('guides');
 guide.hidden=!['tech','arch'].includes(doc.studio)||options.grid==='blank';
 if(guide.hidden)return;
 const g=20*viewScale();
 const step=g<6?g*Math.pow(5,Math.ceil(Math.log(6/g)/Math.log(5))):g;
 guide.style.backgroundSize=step+'px '+step+'px,'+step+'px '+step+'px,'+step*5+'px '+step*5+'px,'+step*5+'px '+step*5+'px';
 const origin=k=>(originX()-k/2)+'px '+(originY()-offset-k/2)+'px';
 guide.style.backgroundPosition=origin(step)+','+origin(step)+','+origin(5*step)+','+origin(5*step);
}
$('studios').onclick=studios;
// Composite cached planes in order. Only the active plane is redrawn during a gesture.
let planes=[];
function resetPlanes(){
 for(const p of planes)p.canvas.width=p.canvas.height=1;
 planes=[];
}
function paintLayers(parts,count,t,reset){
 if(reset||planes.length===0){
   resetPlanes();Platno.completed=0;
   for(let i=0;i<3;i++){
     const canvas=document.createElement('canvas');canvas.width=surface.width;canvas.height=surface.height;
     const c=canvas.getContext('2d');prepare(c);planes.push(c);
   }
 }
 const changed=completed!==count||reset;
 while(completed<count){
   const s=parts[Platno.completed++].s;Ink.paint(planes[s.layer??1],s,colors());
 }
 if(changed){
   clear(ctx);ctx.save();ctx.resetTransform();
   for(let i=0;i<3;i++)if(review||!isolated||i===level)ctx.drawImage(planes[i].canvas,0,0);
   ctx.restore();
 }
 const next=parts[completed];
 if(next&&t>=next.start&&t>0)strokePreview(next.s,t-next.start);else resetActive();
}
function previewLayers(s,t){
 live.save();live.resetTransform();surface.style.opacity='0';
 const k=s.layer??1;
 live.drawImage(planes[k].canvas,0,0);live.restore();
 const tip=Ink.paint(live,s,colors(),t);
 if(!isolated||review){
   live.save();live.resetTransform();live.globalCompositeOperation='destination-over';
   for(let j=k-1;j>=0;j--)live.drawImage(planes[j].canvas,0,0);
   live.globalCompositeOperation='source-over';
   for(let j=k+1;j<3;j++)live.drawImage(planes[j].canvas,0,0);
   live.restore();
 }
 return tip;
}
