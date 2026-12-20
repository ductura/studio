'use strict';
// Board actions never overwrite their targets. Undo and redo append inverse changes.
const Board=(()=>{
 const visible=(log,until=log.length,only='')=>{
   const live=new Map();
   for(let i=0;i<until;i++){
     const e=log[i];if(only&&e.id!==only)continue;
     if(e.op==='drop')live.delete(e.id);
     else if(e.op==='add')live.set(e.id,{...e.item});
     else if(live.has(e.id))Object.assign(live.get(e.id),e.item);
   }
   return live;
 };
 function inverse(log,e){
   return invert(visible(log).get(e.id),e);
 }
 function invert(old,e){
   if(!old)return {id:e.id,op:'drop'};
   if(e.op==='add')return {id:e.id,op:'add',item:old};
   if(e.op==='drop')return {id:e.id,op:'add',item:old};
   return {id:e.id,op:'move',item:{x:old.x,y:old.y,k:old.k,r:old.r}};
 }
 function check(list){
   if(!Array.isArray(list)||list.length>50000)throw Error('board');
   for(const e of list){
     if(!['add','drop','move'].includes(e?.op)||typeof e.id!=='string'||e.id.length>120||!Number.isSafeInteger(e.at)||e.at<0)throw Error('event');
     if(e.history!==undefined&&!['edit','undo','redo'].includes(e.history))throw Error('history');
     const p=e.item;if(e.op==='drop')continue;
     if(!p||![p.x,p.y,p.k,p.r].every(v=>Number.isFinite(v)&&Math.abs(v)<1e10)||p.k<=0||p.k>1000)throw Error('xy');
     if(e.op==='move'){if(Object.keys(p).some(x=>!['x','y','k','r'].includes(x)))throw Error('transform');continue;}
     if(!['text','line','image','studio'].includes(p.kind)||![p.w,p.h].every(x=>Number.isFinite(x)&&x>0&&x<1e8))throw Error('bounds');
     if(p.pro!==undefined&&(p.kind!=='studio'||!p.pro||typeof p.pro.mode!=='string'||!Pro10.valid(p.pro.mode,p.pro.state)))throw Error('studio');
     if(p.formula!==undefined&&(p.kind!=='text'||typeof p.formula!=='boolean'))throw Error('formula');
     if(p.src!==undefined&&!['image','studio'].includes(p.kind))throw Error('src');
     if(p.kind==='image'||p.kind==='studio'){if(typeof p.src!=='string'||p.src.length>16000000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(p.src))throw Error('png');}
     if(p.kind==='text'&&(typeof p.text!=='string'||p.text.length>2000))throw Error('message');
     if(p.kind==='line'&&(!Array.isArray(p.points)||!p.points.length||p.points.length>120000||!p.points.every(q=>Array.isArray(q)&&q.length>=2&&q.every(Number.isFinite))))throw Error('points');
   }
 }
 function hit(items,x,y,gap=5){
   for(const [id,p] of [...items].reverse()){
     const u=(x-p.x)/p.k,v=(y-p.y)/p.k,a=Math.cos(p.r),b=Math.sin(p.r);
     if(Math.abs(u*a+v*b)<=p.w/2+gap&&Math.abs(v*a-u*b)<=p.h/2+gap)return id;
   }
   return '';
 }
 function bounds(items){
   let a=Infinity,b=Infinity,x=-Infinity,y=-Infinity;
   for(const [,p] of items){
     const u=Math.abs(Math.cos(p.r))*p.k/2,v=Math.abs(Math.sin(p.r))*p.k/2;
     const w=p.w*u+p.h*v,h=p.w*v+p.h*u;
     a=Math.min(a,p.x-w);b=Math.min(b,p.y-h);x=Math.max(x,p.x+w);y=Math.max(y,p.y+h);
   }
   return items.size?{x:(a+x)/2,y:(b+y)/2,w:x-a,h:y-b}:{x:0,y:0,w:640,h:400};
 }
 function pen(points,color){
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),lo=xs.reduce((a,b)=>Math.min(a,b)),hi=xs.reduce((a,b)=>Math.max(a,b));
   const u=ys.reduce((a,b)=>Math.min(a,b)),v=ys.reduce((a,b)=>Math.max(a,b));
   const x=(lo+hi)/2,y=(u+v)/2;
   return {x,y,k:1,r:0,w:hi-lo+8,h:v-u+8,kind:'line',points:points.map(p=>[p[0]-x,p[1]-y,p[2]||1,p[3]||0]),color};
 }
 // Rebuild undo/redo stacks from the append-only history after a reload or fork.
 function history(log){
   const live=new Map(),undos=[],redos=[],deleted=[],labels=new Map();
   for(const [i,e] of log.entries()){
     const old=live.get(e.id);
     if(e.history==='undo'){if(undos.length)redos.push(undos.pop());}
     else if(e.history==='redo'){if(redos.length)undos.push(redos.pop());}
     else{undos.push({entry:e,back:invert(old,e)});redos.length=0;}
     if(e.op==='drop'){if(old)deleted.push({at:i,item:old,id:e.id});live.delete(e.id);}
     else if(e.op==='add'){live.set(e.id,e.item);labels.set(e.id,e.item);}
     else if(old)live.set(e.id,{...old,...e.item});
   }
   return {undos,redos,deleted,labels,live};
 }
 function around(p,start,to){
   const k=Math.max(.025,Math.min(80,p.k*to.len/start.len)),theta=to.angle-start.angle,
     x=(p.x-start.x)*k/p.k,y=(p.y-start.y)*k/p.k,a=Math.cos(theta),b=Math.sin(theta);
   return {...p,r:p.r+theta,k,x:to.x+x*a-y*b,y:to.y+x*b+y*a};
 }
 function formula(s){
   return s.replace(/\bpi\b/gi,'π').replace(/\bsqrt\b/gi,'√').replace(/\^([0-9]+)/g,(_,n)=>[...n].map(x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]).join('')).replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/!=/g,'≠');
 }
 function place(items){
   const b=bounds(items);
   return items.size?{x:b.x+b.w/2+266,y:b.y}:{x:0,y:0};
 }
 function split(log,a,b,only=''){
   const first=visible(log,a,only),second=visible(log,b,only);
   const fit=bounds(new Map([...first.values(),...second.values()].map((item,i)=>[i,item])));
   return {first,second,fit};
 }
 return {visible,inverse,hit,bounds,check,pen,history,around,formula,place,split};
})();
if(typeof module!=='undefined')module.exports=Board;
const imageCache7=new Map();
async function warmBoard(list){
 for(const e of list)if(e.op==='add'&&['image','studio'].includes(e.item?.kind)&&e.item.src&&!imageCache7.has(e.item.src)){
   const img=new Image();img.src=e.item.src;await img.decode();if(img.width>2400||img.height>2400)throw Error('image');
   if(imageCache7.size>150){const current=new Set(list.map(e=>e.item?.src));for(const key of imageCache7.keys())if(!current.has(key))imageCache7.delete(key);}
   imageCache7.set(e.item.src,img);
 }
}
function drawBoard(c,items,focus,zoom,partial=null){
 for(const [id,p] of items){
   c.save();c.translate(p.x,p.y);c.rotate(p.r);c.scale(p.k,p.k);
   const x=-p.w/2,y=-p.h/2;
   if(p.kind==='text'){
     c.fillStyle=p.color||'#f1eee8';c.font=p.formula?'italic 24px Georgia, serif':'24px Georgia, serif';c.textBaseline='top';
     p.text.split('\n').forEach((line,i)=>c.fillText(line,x+5,y+5+i*30,p.w-10));
   }else if(p.kind==='line'){
     const pts=p.points;c.strokeStyle=c.fillStyle=p.color||'#f6f2e8';c.lineJoin=c.lineCap='round';
     c.beginPath();c.arc(pts[0][0],pts[0][1],1.6,0,Math.PI*2);c.fill();
     for(let i=1;i<pts.length;i++){
       const q=pts[i];if(partial&&partial.id===id&&q[3]>partial.t)break;
       c.beginPath();c.lineWidth=3.4*(q[2]||1);c.moveTo(...pts[i-1].slice(0,2));c.lineTo(q[0],q[1]);c.stroke();
     }
   }else if(imageCache7.has(p.src))c.drawImage(imageCache7.get(p.src),x,y,p.w,p.h);
   if(focus===id){
     c.lineWidth=1.5/(p.k*zoom);c.strokeStyle='#e3c18b';c.strokeRect(x-4,y-4,p.w+8,p.h+8);
     c.fillStyle='#ffdc99';for(const a of [-1,1])for(const b of [-1,1]){c.beginPath();c.arc(a*(x-4),b*(y-4),4/(p.k*zoom),0,Math.PI*2);c.fill();}
     const arm=26/(p.k*zoom);
     c.beginPath();c.moveTo(0,y-4);c.lineTo(0,y-4-arm);c.stroke();
     c.beginPath();c.arc(0,y-4-arm,arm*.25,0,Math.PI*2);c.fill();
   }
   c.restore();
 }
}
function boardShot(list,limit=1700){
 const items=Board.visible(list),b=Board.bounds(items);
 const z=Math.min(limit/(b.w+44),limit/(b.h+44),3);
 const cv=document.createElement('canvas');cv.width=Math.max(2,Math.ceil((b.w+44)*z));cv.height=Math.max(2,Math.ceil((b.h+44)*z));
 const c=cv.getContext('2d');c.fillStyle='#141617';c.fillRect(0,0,cv.width,cv.height);c.translate(cv.width/2,cv.height/2);c.scale(z,z);c.translate(-b.x,-b.y);drawBoard(c,items,null,z);
 return cv;
}
function boardItem(canvas,x,y,w,kind='studio'){
 const src=canvas.toDataURL();const bitmap=new Image();bitmap.src=src;imageCache7.set(src,bitmap);
 return {src,kind,x,y,r:0,k:1,w,h:w*canvas.height/canvas.width};
}
function sampleBoard(){
 const d=newDoc(false);d.name=uniqueTitle('Kuća na obali');d.board=[];
 let t=Date.now()-40000;
 const put=(item,id)=>d.board.push({id,op:'add',at:t+=1400,item});
 const text=(x,y,w,str,color='#f4efe4')=>({kind:'text',x,y,w,h:42,r:0,k:1,text:str,color});
 const art=study({edits:[],strokes:[],body:''},'art'),arch=study({edits:[],strokes:[],body:''},'arch');
 const model=modelFor(arch,1);
 put(text(-135,-231,510,'Studija svjetla  /  Kuća na obali','#e6c68f'),'title');
 put(boardItem(sketchCanvas(art.strokes,0,990),-225,-63,357),'view');
 put(boardItem(sketchCanvas(arch.strokes,0,990),190,-70,385),'plan');
 put(Board.pen([[-80,85,1,0],[-10,125,1,110],[46,124,1,210],[88,92,1,350],[70,92,1,430],[88,92,1,510],[84,112,1,630]],'#e3bf84'),'curve');
 put(text(-205,151,350,'Pogled prema zapadu'),'caption');
 put(boardItem(sketchCanvas([Media.stamp(model,t)],0,710),220,165,245),'model');
 d.board.push({op:'move',id:'plan',item:{x:201,y:-81,k:1.04,r:0},at:t+=1200});
 d.board.push({op:'drop',id:'caption',at:t+=1000});
 put(text(-212,156,333,'Zapadna terasa · 18 m²'),'note');
 d.bookmarks=[{at:3,name:'Prvi tlocrt'},{at:6,name:'Prostorni prikaz'}];
 return d;
}
// The preview is frozen for replay. A second edit creates a new board event.
async function addProBoard10(d,canvas,mode,state,boardId=''){
 const log=d.board||[],live=Board.visible(log),old=live.get(boardId);
 if(!Pro10.valid(mode,state))throw Error('studio');
 const pos=old||Board.place(live);
 const item={...boardItem(canvas,pos.x,pos.y,old?.w||480),k:old?.k||1,r:old?.r||0,pro:{mode,state:structuredClone(state)}};
 const id=old?boardId:crypto.randomUUID?.()||String(Math.random());
 const entry={id,op:'add',at:Date.now(),item,...(old?{history:'edit'}:{})};
 Board.check([entry]);
 if(log.length>=50000||new Blob([JSON.stringify(payload(d)),JSON.stringify(entry)]).size>43000000){toast('Platno je preveliko za novu sliku.');return false;}
 d.board=log;log.push(entry);
 const bitmap=imageCache7.get(item.src);
 if(d!==doc)useDoc(d,'ink');storeDoc(d);
 if(bitmap&&!bitmap.complete)await bitmap.decode();
 if(d===doc)await boardOpen(false,false,id);
 return true;
}
async function boardOpen(example=false,showTracks=false,selectId=''){
 if(example){await Ucitavanje.treba('primjeri');const d=sampleBoard();useDoc(d,'ink');}
 if(doc===sample)useDoc(newDoc(false),'both');
 const d=doc;
 const log=d.board||[];
 const box=modal('Platno','board');
 const top=el('div','',box,'boardTop');
 const stage=el('div','',box,'boardStage'),canvas=el('canvas','',stage);
 canvas.setAttribute('aria-label','Radno platno');canvas.tabIndex=0;
 const brush=el('div','',stage,'editBar');
 const zoomer=el('div','',stage,'zoomBar');
 const status=el('span','',stage,'boardStatus');
 const playbar=el('div','',box,'boardPlay');
 const deck=el('div','',box,'boardDeck');deck.hidden=!showTracks;
 const no=el('span','',playbar,'timeCount');
 const c=canvas.getContext('2d',{desynchronized:true}),pointers=new Map(),{undos,redos}=Board.history(log);
 let mode='select',focus='',w=0,h=0,z=1,cx=0,cy=0,drag=null,ghost=null,pts=null,measure=null,idx=log.length,filter='',raf=0,partial=null;
 let color='#e8ca90',fitNext=false,rate=1,held=null,page=0,visibleRange=null;
 let inspect=null,currentStep=-1,seekTrack=null,moveFrame=0,snap=null,pred=null;
 let cache=null,replayFromStart=false;
 function visibleNow(){
   if(cache?.idx!==idx||cache?.filter!==filter){
     let pos=idx-1;
     if(filter)while(pos>=0&&log[pos].id!==filter)pos--;
     cache={idx,filter,items:Board.visible(log,idx,filter),last:log[pos],
       progress:filter?entries().findIndex(({i})=>i===pos)+1:idx};
   }
   return cache.items;
 }
 const opName=e=>({edit:'Uređeno',undo:'Poništeno',redo:'Ponovljeno',move:'Pomak ili rotacija',drop:'Uklonjeno',add:'Dodano'})[e.history||e.op];
 const summary=p=>p.formula?'Formula':p.pro?(fields[p.pro.mode]?.title||'Model'):title(p.kind);
 const lineName=(e,i)=>opName(e)+' · '+(i+1)+' · '+new Date(e.at).toLocaleString('hr-HR');
 const uid=()=>crypto.randomUUID?.()||String(Math.random());
 function active(){return d===doc&&canvas.isConnected&&dialog.open&&dialog.dataset.page==='board';}
 const title=v=>({text:'Tekst',line:'Rukopis',image:'Slika',studio:'Studio'})[v]||'Objekt';
 let eventSet=[];
 const entries=()=>{
   if(eventSet.id!==filter||eventSet.count!==log.length){
     eventSet={id:filter,count:log.length,rows:log.map((e,i)=>({e,i})).filter(({e})=>!filter||e.id===filter)};
   }
   return eventSet.rows;
 };
 function button(parent,txt,glyph,go,cls=''){
   const b=btn('',go,'boardBtn '+cls,parent);b.title=txt;b.setAttribute('aria-label',txt);
   if(glyph)b.innerHTML=icon(glyph);
   el('span',txt,b);return b;
 }
 function switchMode(value){mode=value;focus='';for(const [k,b] of Object.entries(modes))b.setAttribute('aria-pressed',String(value===k));redraw();}
 const modes={};
 for(const [id,name,g] of [['select','Odabir','cursor7'],['pan','Pomak','pan7'],['draw','Olovka','pen']])modes[id]=button(top,name,g,()=>switchMode(id));
 const tone=el('input','',top,'tone7');tone.type='color';tone.value=color;tone.setAttribute('aria-label','Boja olovke');tone.oninput=()=>{color=tone.value;switchMode('draw');};
 button(top,'Tekst','letters',()=>promptBox('Tekst na platnu','',s=>{
   c.save();c.font='24px Georgia';const width=Math.max(...s.split('\n').map(l=>c.measureText(l).width),30);c.restore();
   add({kind:'text',x:cx,y:cy,w:width+15,h:12+s.split('\n').length*30,k:Math.min(1,w*.75/(width*z)),r:0,text:s,color:'#f3ede2'});
 }));
 button(top,'Dodaj','plus',()=>addMenu());
 const undo=button(top,'Poništi','undo',()=>history(false),'iconOnly');
 const redo7=button(top,'Ponovi','redo',()=>history(true),'iconOnly');
 button(top,'Izvezi','export',()=>output(),'end7');
 function promptBox(name,value,done){
   const panel=panelBox(name);const t=el('textarea','',panel);t.placeholder=name;t.setAttribute('aria-label',name);t.value=value;t.maxLength=1000;
   btn('Spremi',()=>{if(!t.value.trim())return;t.blur();panel.remove();done(t.value.trim());},'primary',panel);t.focus();
 }
 function panelBox(name){
   stage.querySelector('.boardPanel')?.remove();const p=el('div','',stage,'boardPanel');
   const head=el('div','',p,'row');el('strong',name,head);
   button(head,'Zatvori alat','close',()=>p.remove(),'iconOnly');return p;
 }
 function addMenu(){
   const p=panelBox('Dodaj na platno');
   const file=el('input','',p);file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
   btn('Slika s uređaja',()=>file.click(),'primary',p);
   file.onchange=async()=>{
     const f=file.files[0];if(!f)return;
     try{
       if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20e6)throw Error();
       const im=new Image(),url=URL.createObjectURL(f);try{im.src=url;await im.decode();}finally{URL.revokeObjectURL(url);}
       const cap=Math.min(1,1400/Math.max(im.width,im.height));
       const cv=document.createElement('canvas');cv.width=im.width*cap;cv.height=im.height*cap;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
       if(!active()||!p.isConnected)return;
       p.remove();add(boardItem(cv,cx,cy,Math.min(w*.55,450)/z,'image'));
     }catch{el('small','Odaberi PNG, JPEG ili WebP do 20 MB.',p);}
   };
   btn('Formula',()=>promptBox('Formula · npr. A = pi r^2','',s=>{
      const text=Board.formula(s),lines=text.split('\n');c.save();c.font='italic 24px Georgia';
      const width=15+Math.max(30,...lines.map(line=>c.measureText(line).width));c.restore();
      add({kind:'text',x:cx,y:cy,w:width,h:12+30*lines.length,r:0,k:Math.min(1,w*.8/(z*width)),text,formula:true,color:'#a8dfcd'});
   }),'minor',p);
   el('small','Odabrani objekt zakreni ručicom iznad okvira ili dvama prstima. Za zumiranje platna počni izvan objekta.',p);
   const rows=[d,...[...docs.values()].filter(q=>q!==d&&!q.trashed)].filter(q=>q.strokes.length);
   if(!rows.length)el('small','Spremljene skice iz svih studija pojavit će se ovdje.',p);
   for(const note of rows)for(const id of Papers.ids(note)){
     const strokes=Papers.strokes(note,id);if(!strokes.length)continue;
     const b=btn('',()=>{
       const item=boardItem(sketchCanvas(strokes,0,1100),cx,cy,Math.min(460,w*.55)/z);
       const m=strokes.at(-1)?.media;
       if(m?.kind==='pro10'&&Pro10.valid(m.mode,m.state))item.pro=structuredClone({mode:m.mode,state:m.state});
       p.remove();add(item);
     },'source7',p);
     const thumb=el('span','',b,'thumb');thumb.appendChild(sketchCanvas(strokes,0,144));el('span',note.name+' · '+id,b);
   }
 }
 function output(){
   if(raf||held)stop();const p=panelBox('Prikaz na platnu');
   if(!idx||!Board.visible(log,idx,filter).size){el('p','Odaberi trenutak s vidljivim sadržajem.',p);return;}
   const cv=boardShot(log.slice(0,idx).filter(e=>!filter||e.id===filter));
   const frame=el('div','',p,'thumb');frame.appendChild(cv);
   if(idx===log.length&&!filter)btn('Sastavi obranu',()=>compose8(d),'minor',p);
   if(idx===log.length&&!filter)btn('Spremi u portfelj',()=>{storeDoc(d);p.remove();close();portfolio();},'minor',p);
   btn('Izvezi PNG',()=>cv.toBlob(b=>{if(b)download(b,'Platno.png');}),'primary',p);
   btn('Umetni kao novu skicu',async()=>{
     const media={kind:'image',src:cv.toDataURL()};await Media.prepare(media);
     if(!active())return;
     const n=d.strokes.length?Papers.ids(d).at(-1)+1:1;
     const s=Media.stamp(media,Date.now(),n,'board');s.phase=true;
     if(d.studio==='art')s.layer=0;
     d.strokes.push(s);d.pages=Papers.ids(d);
     close();showSheet(n);plan();resize();storeDoc();toast('Platno je u skici '+n+'.');
   },'minor',p);
   el('small','Izvezeni prikaz sadrži vidljive objekte bez povijesti.',p);
 }
 function act(e,kind=''){
   if(!active()||idx!==log.length||raf||filter||held)return false;
   if(log.length>=50000||(e.item?.points?.length||0)>120000){status.textContent='Za nastavak otvori novo platno.';return false;}
   if(e.item?.src&&new Blob([JSON.stringify(payload(d)),JSON.stringify(e)]).size>43000000){status.textContent='Za ovu sliku nema dovoljno mjesta u kopiji.';return false;}
   held=null;page=Infinity;
   const entry={...e,at:Date.now(),...(kind?{history:kind}:{})};
   if(!kind){undos.push({entry,back:Board.inverse(log,e)});redos.length=0;}
   d.board=log;log.push(entry);idx=log.length;
   filter='';storeDoc(d);updateLane();redraw();return true;
 }
 function history(again){
   if(idx!==log.length||raf)return;
   const source=again?redos:undos;const item=source.pop();if(!item)return;
   (again?undos:redos).push(item);focus='';
   if(!act(again?item.entry:item.back,again?'redo':'undo')){source.push(item);(again?undos:redos).pop();}
 }
 function add(item){const id=crypto.randomUUID?.()||String(Math.random());if(act({id,op:'add',item})){switchMode('select');focus=id;redraw();const img=imageCache7.get(item.src);if(img&&!img.complete)img.onload=redraw;}}
 function transform(delta){
   const p=Board.visible(log).get(focus);if(!p)return;
   act({op:'move',id:focus,item:{x:p.x,y:p.y,r:p.r,k:p.k,...delta}});
 }
 const editPro=button(brush,'Uredi u studiju','studios',()=>{
   const p=Board.visible(log).get(focus);
   if(p?.pro)openPro10(p.pro.mode,d,structuredClone(p.pro.state),focus);
 },'iconOnly');
 button(brush,'Reproduciraj objekt','wave',()=>follow(focus,true),'iconOnly');
 const editText=button(brush,'Uredi tekst','letters',()=>{
   const p=Board.visible(log).get(focus),id=focus;if(p?.kind!=='text')return;
   promptBox(p.formula?'Uredi formulu':'Uredi tekst',p.text,s=>{
      if(p.formula)s=Board.formula(s);
      const lines=s.split('\n');c.save();c.font='24px Georgia';
      const width=15+Math.max(30,...lines.map(line=>c.measureText(line).width));c.restore();
      act({op:'add',id,history:'edit',item:{...p,w:width,h:12+lines.length*30,text:s}});
   });
 },'iconOnly');
 button(brush,'Zakreni ulijevo','undo',()=>transform({r:Board.visible(log).get(focus).r-Math.PI/12}),'iconOnly');
 button(brush,'Zakreni udesno','redo',()=>transform({r:Board.visible(log).get(focus).r+Math.PI/12}),'iconOnly');
 button(brush,'Smanji objekt','minus7',()=>transform({k:Math.max(.025,Board.visible(log).get(focus).k/1.2)}),'iconOnly');
 button(brush,'Povećaj objekt','plus',()=>transform({k:Math.min(80,Board.visible(log).get(focus).k*1.2)}),'iconOnly');
 button(brush,'Kopiraj objekt','copy',()=>{const p=Board.visible(log).get(focus);add({...p,x:p.x+26/z,y:p.y+26/z});},'iconOnly');
 button(brush,'Ukloni objekt','trash',()=>{const id=focus;focus='';act({op:'drop',id});},'iconOnly');
 function zoom(rel,x=w/2,y=h/2,defer=false){const next=Ink.clamp(z*rel,.025,24);cx+=(x-w/2)*(1/z-1/next);cy+=(y-h/2)*(1/z-1/next);z=next;if(defer)soon();else redraw();}
 button(zoomer,'Umanji','minus7',()=>zoom(.8),'iconOnly');
 const fit=button(zoomer,'Prikaži sve','',()=>frame());
 button(zoomer,'Uvećaj','plus',()=>zoom(1.25),'iconOnly');
 function frame(){
   let pick=Board.visible(log,idx||log.length,filter);
   if(filter){
     pick=new Map();
     let item=null;
     for(const [i,e] of log.entries())if(e.id===filter){
       if(e.op==='add')item=e.item;
       else if(item&&e.op==='move')item={...item,...e.item};
       if(item)pick.set(i,item);
     }
   }
   const b=Board.bounds(pick);
   cx=b.x;cy=b.y;z=Ink.clamp(Math.min((w-48)/b.w,(h-100)/b.h),.025,1.8);
   redraw();
 }
 const playButton=button(playbar,'Pokreni platno','play',()=>raf?stop(true):playBoard(),'iconOnly');
 const seek=el('input','',playbar,'seek7');seek.type='range';seek.min=0;seek.step=1;seek.setAttribute('aria-label','Korak na platnu');
 playbar.appendChild(no);
 const laneButton=button(playbar,'Tragovi','wave',()=>{deck.hidden=!deck.hidden;fitNext=true;updateLane();redraw();});
 const end=button(playbar,'Na kraj','next',()=>{filter='';jump(log.length);updateLane();frame();},'iconOnly');
 const fork=button(playbar,'Varijanta','copy',()=>forkBoard(),'branch7');
 function forkBoard(){
   if(!idx)return;
   stop();if(!docs.has(d.id))storeDoc(d);
   const other=newDoc(false);
   other.name=uniqueTitle(d.name+' · varijanta');other.board=structuredClone(log.slice(0,idx));other.family=d.family||d.id;setParent11(other,d,log[idx-1]?.at,'Platno · korak '+idx);
   other.bookmarks=structuredClone((d.bookmarks||[]).filter(m=>m.at<=idx));
   close();useDoc(other,'both');storeDoc();boardOpen();
 }
 function jump(to){stop();idx=to;focus='';currentStep=-1;replayFromStart=false;redraw();}
 function follow(id,auto=false){
   stop();filter=id;deck.hidden=false;idx=log.length;focus='';page=Infinity;replayFromStart=true;
   if(!auto&&filter){
     const rows=entries();const last=rows.at(-1);
     if(last)idx=last.e.op==='drop'&&rows.length>1?rows.at(-2).i+1:last.i+1;
   }
   updateLane();frame();if(auto)playBoard();
 }
 function overlay(name){
   stop();const p=el('div','',box,'panelB10');
   const head=el('div','',p,'headB10');
   el('strong',name,head);
   const exit=button(head,'Natrag na platno','close',shut,'iconOnly');
   for(const node of [top,stage,playbar,deck])node.inert=true;
   function shut(){for(const node of [top,stage,playbar,deck])node.inert=false;p.remove();laneButton.focus();}
   p.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut();}};
   exit.focus();return {p,shut};
 }
 function compare(){
   const {p,shut}=overlay(filter?'Usporedi objekt':'Usporedi platno');
   const grid=el('div','',p,'duoB10');
   const panels=[idx&&idx<log.length?idx:Math.floor(log.length*.5),log.length].map((pos,j)=>{
     const col=el('div','',grid,'sideB10'),mark=el('strong','',col),cv=el('canvas','',col);
     cv.width=1080;cv.height=684;
     const seek=el('input','',col);seek.type='range';seek.min=0;seek.max=log.length;seek.value=pos;seek.step=1;
     seek.setAttribute('aria-label',j?'Drugi trenutak':'Prvi trenutak');
     const time=el('small','',col),tools=el('div','',col,'buttonsB10');
     button(tools,'Prikaži','search',()=>{shut();jump(+seek.value);frame();});
     const branch=button(tools,'Nastavi u varijanti','copy',()=>{shut();idx=+seek.value;forkBoard();});
     seek.oninput=refresh;
     return {cv,mark,seek,time,branch};
   });
   function refresh(){
     const {first,second,fit}=Board.split(log,+panels[0].seek.value,+panels[1].seek.value,filter);
     panels.forEach(({cv,mark,seek,time,branch},j)=>{
       const ctx=cv.getContext('2d'),items=j?second:first;
       const z=Math.min(cv.width/(fit.w+32),cv.height/(fit.h+32));
       ctx.resetTransform();ctx.fillStyle='#111314';ctx.fillRect(0,0,cv.width,cv.height);ctx.translate(cv.width/2,cv.height/2);ctx.scale(z,z);ctx.translate(-fit.x,-fit.y);
       drawBoard(ctx,items,null,z);
       mark.textContent=(j?'B':'A')+'   ·   Korak '+seek.value+' / '+log.length;
       branch.disabled=!+seek.value;
       time.textContent=items.size?'Objekti · '+items.size+'   /   '+new Date(log[+seek.value-1].at).toLocaleString('hr-HR'):'Nema vidljivih objekata u ovom trenutku.';
     });
   }
   refresh();el('small','Oba prikaza koriste isto mjerilo. Varijanta preuzima sve objekte do odabranog koraka.',p);
 }
 function removed(deleted){
   const {p,shut}=overlay('Uklonjeni objekti');
   const list=el('div','',p,'deletedB10');
   const live=Board.visible(log);
   let count=0;
   const more=btn('Prikaži još',load,'minor',p);
   function load(){
     const limit=Math.min(count+18,deleted.length);
     for(;count<limit;count++){
       const {at,item,id}=deleted[deleted.length-1-count];
       const card=el('div','',list,'cardB10');
       const thumb=el('div','',card,'still7');thumb.appendChild(boardShot([{id,op:'add',item}],360));
       el('strong',summary(item)+' · '+(at+1),card);
       el('small',new Date(log[at].at).toLocaleString('hr-HR'),card);
       btn('Prije uklanjanja',()=>{shut();filter='';jump(at);updateLane();frame();},'minor',card);
       btn(live.has(id)?'Dodaj kopiju':'Vrati objekt',()=>{
         shut();filter='';jump(log.length);updateLane();
         const copy=live.has(id);
         const target=copy?uid():id,source=copy?{...item,x:item.x+32/z,y:item.y+32/z}:item;
         if(act({id:target,op:'add',item:source})){switchMode('select');focus=target;frame();}
       },'primary',card);
     }
     more.hidden=count>=deleted.length;
   }
   load();
 }
 function bookmark(){
   stop();const t=idx;
   promptBox('Naziv oznake','',name=>{d.bookmarks??=[];d.bookmarks.push({name:name.slice(0,65),at:t});storeDoc();updateLane();});
 }
 seek.oninput=()=>jump(filter?(+seek.value?entries()[+seek.value-1].i+1:0):+seek.value);
 const lanes=[['text','Tekst'],['line','Rukopis'],['studio','Modeli'],['image','Uvozi']];
 function updateLane(){
   deck.replaceChildren();visibleRange=null;currentStep=-1;inspect=seekTrack=null;
   laneButton.setAttribute('aria-pressed',String(!deck.hidden));
   if(deck.hidden)return;
   const row=el('div','',deck,'tools7');
   const which=el('select','',row);which.setAttribute('aria-label','Prati objekt');
   const all=el('option','Svi objekti',which);all.value='';
   const {labels,deleted,live}=Board.history(log);
   let n=0;
   for(const [id,p] of labels){
     const label=summary(p)+' '+(++n)+(p.kind==='text'?' · '+p.text.slice(0,22):'');
     const o=el('option',label+(live.has(id)?'':' · uklonjeno'),which);o.value=id;o.selected=id===filter;
   }
   which.onchange=()=>follow(which.value);
   button(row,'Usporedi','split',compare).disabled=!log.length;
   button(row,'Uklonjeno · '+deleted.length,'trash',()=>removed(deleted)).disabled=!deleted.length;
   button(row,'Označi','pin',bookmark).disabled=!idx;
   const speed=button(row,String(rate).replace('.',',')+'×','',()=>{
     rate=rate===1?2:rate===2?.5:1;speed.textContent=String(rate).replace('.',',')+'×';
   },'speedB10');speed.setAttribute('aria-label','Brzina prikaza platna');
   const changes=entries(),limit=Math.max(6,Math.floor(w/62));
   const last=Math.max(0,Math.ceil(changes.length/limit)-1);
   const infoRow=el('div','',deck,'infoB10');
   const prev=button(infoRow,'Prethodni korak','back',()=>{const q=changes.findLast(({i})=>i+1<idx);jump(q?q.i+1:0);},'iconOnly');
   const next=button(infoRow,'Sljedeći korak','next',()=>{const q=changes.find(({i})=>i+1>idx);if(q)jump(q.i+1);},'iconOnly');
   const detail=el('span','',infoRow);
   const pageCtl=el('div','',infoRow,'pageB10');
   pageCtl.hidden=last===0;
   const prior=button(pageCtl,'Ranija skupina','back',()=>{page--;jump(changes[page*limit].i+1);},'iconOnly');
   const label=el('span','',pageCtl);
   const after=button(pageCtl,'Kasnija skupina','next',()=>{page++;jump(changes[page*limit].i+1);},'iconOnly');
   const wrapper=el('div','',deck,'lanesB10');
   const marks=el('div','',deck,'marks7');
   for(const m of d.bookmarks||[])btn(m.name,()=>{filter='';jump(m.at);updateLane();frame();},'mark7',marks);
   marks.hidden=!marks.childElementCount;
   function renderRows(n){
     page=n;prior.disabled=!n;after.disabled=n===last;label.textContent=(n+1)+' / '+(last+1);
     const items=changes.slice(n*limit,(n+1)*limit);
     wrapper.replaceChildren();
     for(const [kind,name] of lanes){
       const line=el('div','',wrapper,'eventRow');el('span',name,line);
       const track=el('div','',line,'lane7');
       for(const [col,{i,e}] of items.entries())if(labels.get(e.id)?.kind===kind){
         const b=btn('',()=>jump(i+1),'lanePoint '+(e.history||e.op),track);
         b.title=summary(labels.get(e.id))+' · '+lineName(e,i);
         b.dataset.step=i+1;b.textContent=(i+1).toString();b.setAttribute('aria-label',b.title);
         b.style.left=(col+.5)*100/items.length+'%';b.style.width=93/items.length+'%';
       }
     }
     el('div','',wrapper,'headLineB10');
     visibleRange={n,size:items.length};
   }
   inspect=()=>{
     if(currentStep===idx)return;
     currentStep=idx;
     const offset=changes.findIndex(({i})=>i>=idx);
     const cursor=(offset<0?changes.length:offset)-1;
     const e=cursor>=0?changes[cursor].e:null;
     const n=Math.max(0,Math.floor(cursor/limit));
     if(visibleRange?.n!==n)renderRows(n);
     prev.disabled=!idx;next.disabled=cursor+1>=changes.length;
     row.querySelector('[aria-label="Označi"]').disabled=!idx;
     detail.textContent=e?summary(labels.get(e.id)||{})+' · '+lineName(e,changes[cursor].i):'Početak';
     detail.title=detail.textContent;
     for(const b of wrapper.querySelectorAll('[data-step]'))b.setAttribute('aria-pressed',String(+b.dataset.step===idx));
     seekTrack=progress=>{
       const pos=cursor<0?0:(cursor-n*limit+progress)/visibleRange.size;
       wrapper.style.setProperty('--posB10',Math.min(1,Math.max(0,pos))*100+'%');
     };seekTrack(1);
   };inspect();
 }
 function stop(hold=false){
   cancelAnimationFrame(raf);raf=0;if(!hold){partial=null;held=null;}
   playButton.innerHTML=icon('play');playButton.title='Pokreni platno';playButton.setAttribute('aria-label',playButton.title);redraw();
 }
 function playBoard(){
   stage.querySelector('.boardPanel')?.remove();const steps=entries();if(!steps.length)return;
   if(!held&&(replayFromStart||idx===log.length||!steps.some(q=>q.i>=idx)))idx=0;focus='';replayFromStart=false;
   let j=held?.index??steps.findIndex(q=>q.i>=idx),elapsed=held?.elapsed||0,prev=performance.now();
   const step=now=>{
     if(!active()){cancelAnimationFrame(raf);raf=0;return;}
     const q=steps[j];
     if(q.e.op==='move'&&!q.from)q.from=Board.visible(log,q.i,q.e.id).get(q.e.id);
     idx=q.i+1;const len=q.e.item?.points?.at(-1)?.[3]||0;
     const duration=Ink.clamp(len,620,4000);
     elapsed=Math.min(duration,elapsed+Math.max(0,now-prev)*rate);prev=now;
     held={index:j,elapsed,progress:elapsed/duration};
     partial=len?{id:q.e.id,t:elapsed*len/duration}:null;
     if(q.from){
       const f=held.progress,s=f*f*(3-2*f),p={...q.from};
       for(const key of ['x','y','k','r']){
         const delta=q.e.item[key]-p[key];
         p[key]+=s*(key==='r'?Math.atan2(Math.sin(delta),Math.cos(delta)):delta);
       }
       partial={id:q.e.id,item:p};
     }
     redraw();
     if(elapsed>=duration){elapsed=0;if(++j===steps.length){stop();return;}}
     raf=requestAnimationFrame(step);
   };
   playButton.innerHTML=icon('pause');playButton.title='Pauziraj platno';playButton.setAttribute('aria-label',playButton.title);raf=requestAnimationFrame(step);redraw();
 }
 function redraw(){
   let items=visibleNow();
   if(ghost||partial?.item)items=new Map(items);
   if(ghost)items.set(focus,ghost);
   if(partial?.item)items.set(partial.id,partial.item);
   const size=Math.pow(2,Math.ceil(Math.log2(19/z)))*z;
   canvas.style.backgroundSize=size+'px '+size+'px';canvas.style.backgroundPosition=(w/2-cx*z-size/2)+'px '+(h/2-cy*z-size/2)+'px';
   c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);c.scale(canvas.width/w,canvas.height/h);c.translate(w/2,h/2);c.scale(z,z);c.translate(-cx,-cy);
   // While a line is drawn the rest of the board is a cached bitmap; only the line is redrawn.
   if(pts?.length&&snap){c.save();c.resetTransform();c.drawImage(snap,0,0);c.restore();}
   else drawBoard(c,items,focus,z,partial);
   if(pts?.length){const line=pred?.length?pts.concat(pred):pts;drawBoard(c,new Map([['draft',Board.pen(line,color)]]),'',z);}
   const total=filter?entries().length:log.length;
   fit.textContent=Math.round(z*100)+' %';seek.max=Math.max(1,total);seek.value=cache.progress;
   seek.disabled=!total;seek.setAttribute('aria-valuetext',(filter?'Objekt':'Platno')+' · '+cache.progress+' / '+total);
   const past=!!(idx!==log.length||raf||filter||held);
   if(!deck.hidden){inspect?.();if(held)seekTrack?.(held.progress);}
   editPro.hidden=!items.get(focus)?.pro;
   editText.hidden=items.get(focus)?.kind!=='text';brush.hidden=!focus||!items.has(focus)||past;no.textContent=cache.progress+' / '+total;
   playButton.disabled=!log.length;end.disabled=!past;fork.disabled=!idx||!!raf;
   undo.disabled=!undos.length||past;redo7.disabled=!redos.length||past;
   const last=cache.last;
   status.textContent=past?(last?({edit:'Uređeno',undo:'Poništeno',redo:'Ponovljeno',add:'Dodano',drop:'Uklonjeno',move:'Promjena'})[last.history||last.op]+' · '+new Date(last.at).toLocaleTimeString('hr-HR'):'Početak'):!log.length?'Dodaj tekst, sliku ili skicu iz bilježnice.':memory.has(d.id)?'Samo u ovoj kartici':'Objekti · '+items.size;
   for(const b of top.querySelectorAll('button:not(.end7)'))if(b!==undo&&b!==redo7)b.disabled=past&&b!==modes.pan;
   tone.disabled=past;
 }
 function local(e){const a=canvas.getBoundingClientRect();return [e.clientX-a.left,e.clientY-a.top];}
 function world([x,y]){return [cx+(x-w/2)/z,cy+(y-h/2)/z];}
 function multi(){
   const [a,b]=[...pointers.values()];return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,len:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
 }
 function toWorld(q){
   const [x,y]=world([q.x,q.y]);return {...q,x,y,len:q.len/z};
 }
 function grip(p,x,y){
   const a=Math.cos(p.r),b=Math.sin(p.r);
   const u=((x-p.x)*a+(y-p.y)*b)*z,v=((y-p.y)*a-(x-p.x)*b)*z;
   const ex=(p.w/2+4)*p.k*z,ey=(p.h/2+4)*p.k*z;
   if(Math.hypot(u,v+ey+26)<15)return 'rotate';
   if(Math.hypot(Math.abs(u)-ex,Math.abs(v)-ey)<12&&Math.max(ex,ey)>20)return 'scale';
   return '';
 }
 canvas.onwheel=e=>{
   e.preventDefault();if(pointers.size)return;
   if(e.shiftKey&&focus&&!brush.hidden){
     const p=Board.visible(log).get(focus);
     if(p)transform({r:p.r+Math.sign(e.deltaY||e.deltaX)*Math.PI/36});
   }else zoom(Math.exp(-e.deltaY*.002),...local(e));
 };
 // Redraw at most once per frame while a finger or pen moves.
 function soon(){if(!moveFrame)moveFrame=requestAnimationFrame(()=>{moveFrame=0;redraw();});}
 function grabBoard(){
   snap??=document.createElement('canvas');
   if(snap.width!==canvas.width||snap.height!==canvas.height){snap.width=canvas.width;snap.height=canvas.height;}
   const g=snap.getContext('2d');g.clearRect(0,0,snap.width,snap.height);g.drawImage(canvas,0,0);
 }
 canvas.onpointerdown=e=>{
   if(e.button!==0)return;
   const role=Ink.input.role(e);
   if(role==='ignore'){e.preventDefault();return;}
   if(e.pointerType==='pen'&&pointers.size&&drag?.type!=='draw'){pointers.clear();measure=null;drag=pts=null;}
   if(pointers.size>=2)return;
   if(e.pointerType==='touch'&&drag?.type==='draw'&&drag.pen)return;
   e.preventDefault();canvas.setPointerCapture(e.pointerId);
   const a=local(e);pointers.set(e.pointerId,a);
   if(pointers.size===2){
     const selected=drag?.selected;
     measure=multi();
     drag=selected?{type:'multi',p:ghost||drag.p,start:toWorld(measure)}:null;
     pts=null;if(!selected)ghost=null;redraw();return;
   }
   const [x,y]=world(a);
   const past=idx!==log.length||raf||filter||held;
   if(!past&&mode==='draw'&&role==='draw'){
     redraw();grabBoard();pred=null;
     pts=[[x,y,Ink.width(e,0,.32,.98),0]];drag={type:'draw',start:e.timeStamp,pen:e.pointerType==='pen'};
   }else{
     const items=Board.visible(log),old=focus,p=items.get(focus);
     const handle=!past&&mode==='select'&&p?grip(p,x,y):'';
     if(handle){
       drag={type:handle,p,selected:true,angle:Math.atan2(y-p.y,x-p.x),len:Math.max(.001,Math.hypot(x-p.x,y-p.y))};
     }else{
       focus=(!past&&mode==='select')?Board.hit(items,x,y,10/z):'';
       drag=focus?{type:'object',selected:focus===old,p:items.get(focus),x,y}:{type:'pan',a,cx,cy};
     }
   }
   redraw();
 };
 canvas.onpointermove=e=>{
   if(!pointers.has(e.pointerId))return;const a=local(e);pointers.set(e.pointerId,a);
   if(drag?.type==='draw'&&pointers.size===1){
     e.preventDefault();
     for(const ev of Ink.samples(e)){const [x,y]=world(local(ev));pts.push([x,y,Ink.width(ev,pts.at(-1)[2],.32,.98),Math.max(pts.at(-1)[3],ev.timeStamp-drag.start)]);}
     pred=Ink.predicted(e).slice(0,4).map(ev=>{const [x,y]=world(local(ev));return [x,y,pts.at(-1)[2],pts.at(-1)[3]];});
     soon();return;
   }
   if(pointers.size===2&&measure){
     const q=multi();
     if(drag?.type==='multi'){ghost=Board.around(drag.p,drag.start,toWorld(q));soon();}
     else{cx-=(q.x-measure.x)/z;cy-=(q.y-measure.y)/z;zoom(q.len/measure.len,q.x,q.y,true);}
     measure=q;return;
   }
   if(!drag)return;
   const [x,y]=world(a);
   if(drag.type==='pan'){cx=drag.cx-(a[0]-drag.a[0])/z;cy=drag.cy-(a[1]-drag.a[1])/z;}
   else if(drag.type==='rotate')ghost={...drag.p,r:drag.p.r+Math.atan2(y-drag.p.y,x-drag.p.x)-drag.angle};
   else if(drag.type==='scale')ghost={...drag.p,k:Ink.clamp(drag.p.k*Math.hypot(y-drag.p.y,x-drag.p.x)/drag.len,.025,80)};
   else ghost={...drag.p,x:drag.p.x+x-drag.x,y:drag.p.y+y-drag.y};
   soon();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
   measure=null;cancelAnimationFrame(moveFrame);moveFrame=0;
   const line=pts,q=ghost;drag=pts=ghost=pred=null;
   if(e.type==='pointerup'){
     if(line){add(Board.pen(line,color));switchMode('draw');}
     if(q){const orig=Board.visible(log).get(focus);if(orig&&['x','y','k','r'].some(t=>Math.abs(q[t]-orig[t])>.0001))transform({x:q.x,y:q.y,k:q.k,r:q.r});}
   }
   redraw();
 };
 // P-026: tipkovnica na platnu. Tab bira objekte, strelice pomiču, Shift+strelice mijenjaju veličinu, R rotira, Delete briše.
 const live=el('span','',stage,'srOnly13');live.setAttribute('role','status');live.setAttribute('aria-live','polite');
 const say=t=>{live.textContent='';setTimeout(()=>{live.textContent=t;},30);};
 const describe=(p,n,total)=>{
   const what=p.kind==='text'?'Tekst: '+String(p.text).slice(0,80):summary(p);
   return what+', objekt '+n+' od '+total+', položaj '+Math.round(p.x)+', '+Math.round(p.y);
 };
 canvas.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   const past=idx!==log.length||raf||filter||held;
   const items=Board.visible(log),ids=[...items.keys()],at=ids.indexOf(focus);
   const k=e.key;
   if(k==='Tab'){
     if(past||!ids.length)return;
     const next=e.shiftKey?at-1:at+1;
     if(next<0||next>=ids.length){if(focus){focus='';redraw();}return;}
     e.preventDefault();if(mode!=='select')mode='select',Object.entries(modes).forEach(([m,b])=>b.setAttribute('aria-pressed',String(m==='select')));
     focus=ids[next];redraw();say(describe(items.get(focus),next+1,ids.length));return;
   }
   if(past)return;
   const p=focus&&items.get(focus);
   const step=(e.shiftKey?1:10)/z;
   const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];
   if(dir){
     e.preventDefault();
     if(!p){cx+=dir[0]*step*3;cy+=dir[1]*step*3;redraw();return;}
     if(e.shiftKey&&dir[1]){const f=dir[1]<0?1.1:1/1.1;transform({k:Ink.clamp(p.k*f,.025,80)});say('Veličina '+Math.round(Board.visible(log).get(focus).k*100)+' posto');return;}
     transform({x:p.x+dir[0]*step*(e.shiftKey?1:1),y:p.y+dir[1]*step});
     const q=Board.visible(log).get(focus);if(q)say('Položaj '+Math.round(q.x)+', '+Math.round(q.y));return;
   }
   if((k==='r'||k==='R')&&p){e.preventDefault();transform({r:p.r+(e.shiftKey?-1:1)*Math.PI/12});say('Zakrenuto');return;}
   if((k==='Delete'||k==='Backspace')&&p){e.preventDefault();const id=focus;focus='';if(act({op:'drop',id}))say('Objekt uklonjen');return;}
   if(k==='Escape'&&focus){e.preventDefault();e.stopPropagation();focus='';redraw();say('Odabir poništen');return;}
   if(k==='+'||k==='='){e.preventDefault();zoom(1.25);return;}
   if(k==='-'){e.preventDefault();zoom(.8);return;}
 });
 canvas.setAttribute('aria-describedby','boardHelp13');
 el('span','Tab bira objekt, strelice ga pomiču, Shift i strelica gore ili dolje mijenjaju veličinu, R zakreće, Delete uklanja.',stage,'srOnly13').id='boardHelp13';
 const obs=new ResizeObserver(()=>layout(false));
 function layout(first){
   if(!active())return;
   const previous=w;w=Math.max(1,stage.clientWidth);h=Math.max(1,stage.clientHeight);
   if(!first&&previous!==w&&!deck.hidden)updateLane();
   const k=Math.min(devicePixelRatio||1,2);canvas.width=w*k;canvas.height=h*k;
   if(first||fitNext){fitNext=false;frame();}else redraw();
 }
 const cleanup=()=>{if(active()){dialog.addEventListener('close',cleanup,{once:true});return;}cancelAnimationFrame(raf);cancelAnimationFrame(moveFrame);obs.disconnect();};
 dialog.addEventListener('close',cleanup,{once:true});

 await warmBoard(log);
 if(!active())return;
 obs.observe(stage);layout(true);switchMode('select');focus=selectId;page=Infinity;updateLane();layout(true);
}
