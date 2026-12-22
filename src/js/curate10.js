'use strict';
// Only a rendered bitmap, chosen text, standalone notes or referenced mesh
// coordinates cross the boundary. Never pass a work or studio state to show().
const Curate10=(()=>{
 function sound(m){
   if(m.kind==='music'){
     // A record of the older dialog: the notes are those of the converted studio state.
     Media.validate(m);
     m={kind:'pro10',mode:'music',state:Studiji.convert('music',m)};
   }
   if(m.kind==='pro10'&&m.mode==='music'&&Pro10.valid('music',m.state)){
     return {bpm:m.state.bpm,notes:m.state.notes.map(([t,p,d,h])=>[t,60+p,d,h])};
   }
   throw Error('audio');
 }
 function geometry(m){
   let polygons;
   if(m.kind==='model'){
     Media.validate(m);
     const mesh=Mesh.create(m);Mesh.validate(mesh);
     polygons=mesh.faces.map(f=>[f.map(i=>mesh.vertices[i]),'#a8cedf']);
   }else if(m.kind==='pro10'&&['arch','tech'].includes(m.mode)&&Pro10.valid(m.mode,m.state)){
     polygons=Pro10.get(m.mode).faces(m.state);
   }else throw Error('model');
   const vertices=[],ids=new Map(),faces=[];
   for(const [poly,color] of polygons){
     if(poly.length<3)continue;
     const indices=poly.map(p=>{
       const v=[p[0],p[1],p[2]];
       if(!v.every(Number.isFinite))throw Error('vertex');
       const key=v.join('/');
       if(!ids.has(key)){ids.set(key,vertices.length);vertices.push(v);}
       return ids.get(key);
     });
     faces.push([indices,typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:'#b6cadd']);
   }
   if(!faces.length)throw Error('geometry');
   return {vertices,faces};
 }
 async function bitmap(src){
   if(typeof src!=='string'||!Board.RASTER.test(src))throw Error('png');
   const image=new Image();image.src=src;await image.decode();
   const w=image.naturalWidth,h=image.naturalHeight,ratio=Math.min(1,1800/Math.max(w,h));
   const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*ratio));cv.height=Math.max(1,Math.round(h*ratio));
   const c=cv.getContext('2d');c.fillStyle='#141617';c.fillRect(0,0,cv.width,cv.height);c.drawImage(image,0,0,cv.width,cv.height);
   return cv.toDataURL('image/png');
 }
 function choices(d){
   const rows=[],offer=(name,kind,get)=>rows.push({name,kind,get});
   // Redci, naslovi okvira i kućice ostaju kao u kopiranom tekstu.
   if(plain7(d))offer('Završni tekst','text',()=>Draft.plainText(Draft.blocks(new DOMParser().parseFromString(Draft.safe(d.body),'text/html').body)));
   function extra(m,label){
     if(!m)return;
     if(m.kind==='music'||(m.kind==='pro10'&&m.mode==='music')){
       if((m.seq??m.state?.notes)?.length)offer('Skladba · '+label,'sound',()=>sound(m));
     }else if(m.kind==='model'||m.kind==='pro10'&&['arch','tech'].includes(m.mode)&&Pro10.get(m.mode)?.faces){
       offer('3D model · '+label,'mesh',()=>geometry(m));
     }
   }
   for(const n of Papers.ids(d)){
     const list=Papers.strokes(d,n);if(!list.length)continue;
     const media=list.findLast(a=>a.media)?.media;
     // An earlier phase can end in a step whose picture was never loaded here; one that cannot be read keeps its placeholder.
     offer('Skica '+n,'image',async()=>{await Media.load({strokes:list});if(media?.kind==='pro10')await Pro10.ready(media.mode,media.state).catch(()=>{});return sketchCanvas(list,0,1600).toDataURL();});
     extra(media,'Skica '+n);
   }
   if(d.board?.length){
     const visible=Array.from(Board.visible(d.board),([id,item])=>({op:'add',id,item}));
     if(visible.length)offer('Platno','image',async()=>{await warmBoard(visible);return boardShot(visible,1800).toDataURL();});
     visible.forEach(({item},i)=>{if(item.pro)extra({kind:'pro10',mode:item.pro.mode,state:item.pro.state},'Objekt '+(i+1));});
   }
   for(const [i,v] of (d.editions||[]).entries())for(const [j,s] of v.slides.entries()){
     const title='Izdanje '+(i+1)+' · Faza '+(j+1);
     if(s.png)offer(title+' · slika','image',()=>bitmap(s.png));
     if(s.text?.trim())offer(title+' · tekst','text',()=>s.text);
   }
   return rows;
 }
 async function selected(rows){
   const output=[];
   for(const item of rows){
     if(!item.chosen)continue;
     const {kind}=item;
     const title=item.title.trim().slice(0,90)||'Rad';
     const data=await item.get();
     if(!['image','text','sound','mesh'].includes(kind))throw Error('type');
     if(kind==='image'&&(typeof data!=='string'||!Board.RASTER.test(data)))throw Error('picture');
     if(kind==='text'&&typeof data!=='string')throw Error('text');
     const row={title,kind,data};
     if(item.featured)output.unshift(row);else output.push(row);
   }
   return output;
 }
 // This function runs by itself, under the same CSP in preview and download.
 function show(rows){
   let audio,stop=()=>{};
   function make(tag,body,parent){
     const n=document.createElement(tag);n.textContent=body;parent.append(n);return n;
   }
   function music(box,{bpm,notes}){
     const bar=make('div','',box),play=make('button','Slušaj',bar),status=make('span','',bar);
     const dt=60/bpm,ordered=notes.slice().sort((a,b)=>a[0]-b[0]),end=Math.max(0,...notes.map(([t,p,d])=>(t+d)*dt));
     const meta='   '+bpm+' BPM · '+Math.ceil(end)+' s';
     status.textContent=meta;play.disabled=!notes.length;
     let running=false;
     play.onclick=async()=>{
       if(running){stop();return;}
       stop();
       try{
         audio??=new (window.AudioContext||window.webkitAudioContext)();
         const gain=audio.createGain(),voices=new Set();gain.gain.value=.56;gain.connect(audio.destination);
         let raf=0,i=0;
         running=true;play.textContent='Zaustavi';
         stop=()=>{
           running=false;cancelAnimationFrame(raf);gain.disconnect();
           for(const tone of voices)tone.stop();
           status.textContent=meta;play.textContent='Slušaj';stop=()=>{};
         };
         await audio.resume();if(!running)return;
         const start=audio.currentTime+.04;
         function tick(){
           if(!running)return;
           const now=audio.currentTime-start;
           while(i<ordered.length&&ordered[i][0]*dt<now+.18){
             const [t,p,d,h]=ordered[i++],when=Math.max(start+t*dt,audio.currentTime),until=start+(t+d)*dt;
             if(until<=when||voices.size>=64)continue;
             const osc=audio.createOscillator(),amp=audio.createGain();
             osc.frequency.value=440*2**((p-69)/12);osc.type=['triangle','sine','square','sawtooth'][h];
             amp.gain.setValueAtTime(.0001,when);
             amp.gain.exponentialRampToValueAtTime([.2,.15,.06,.07][h],Math.min(until,when+.012));
             amp.gain.setTargetAtTime(.0001,until,.025);
             osc.connect(amp);amp.connect(gain);voices.add(osc);osc.onended=()=>voices.delete(osc);osc.start(when);osc.stop(until+.15);
           }
           status.textContent='   '+Math.max(0,Math.floor(now))+' / '+Math.ceil(end)+' s';
           if(now>end+.16)stop();else raf=requestAnimationFrame(tick);
         }
         tick();
       }catch{stop();status.textContent=' Zvuk nije dostupan u ovom pregledniku.';}
     };
   }
   function model(box,{vertices,faces}){
     const cv=make('canvas','',box);cv.width=1040;cv.height=600;cv.tabIndex=0;
     cv.setAttribute('aria-label','Zakreni model povlačenjem ili tipkama sa strelicama');
     const c=cv.getContext('2d');
     const center=[0,1,2].map(j=>{
       let a=Infinity,b=-Infinity;
       for(const p of vertices){a=Math.min(a,p[j]);b=Math.max(b,p[j]);}
       return (a+b)/2;
     });
     const points=vertices.map(p=>p.map((x,j)=>x-center[j]));
     let yaw=-.54,tilt=.66,zoom=1,drag,frame=0;
     function draw(){
       frame=0;const a=Math.cos(yaw),b=Math.sin(yaw),d=Math.cos(tilt),e=Math.sin(tilt);
       let dx=.00001,dy=.00001;
       const projected=points.map(([x,y,z])=>{
         const u=x*a-y*b,v=x*b+y*a,h=-z*d-v*e;
         dx=Math.max(dx,Math.abs(u));dy=Math.max(dy,Math.abs(h));
         return [u,h,z*e-v*d];
       });
       const scale=Math.min(464/dx,260/dy)*zoom;
       c.setTransform(scale,0,0,scale,520,300);c.clearRect(-520/scale,-300/scale,1040/scale,600/scale);c.lineWidth=.68/scale;
       const order=faces.map(([f,col])=>[f,col,f.reduce((v,k)=>v+projected[k][2],0)/f.length]).sort((a,b)=>a[2]-b[2]);
       for(const [f,col] of order){
         const [x,y,z]=projected[f[0]],[x1,y1,z1]=projected[f[1]],[x2,y2,z2]=projected[f[2]];
         const nx=(y1-y)*(z2-z)-(z1-z)*(y2-y),ny=(z1-z)*(x2-x)-(x1-x)*(z2-z),nz=(x1-x)*(y2-y)-(y1-y)*(x2-x);
         const l=.64+.43*(nz<0?-1:1)*(-.43*nx-.64*ny+.63*nz)/(Math.hypot(nx,ny,nz)||1);
         c.beginPath();for(const k of f)c.lineTo(projected[k][0],projected[k][1]);c.closePath();
         c.fillStyle=c.strokeStyle='rgb('+[1,3,5].map(i=>Math.round(parseInt(col.slice(i,i+2),16)*l)).join(',')+')';
         c.fill();c.stroke();
       }
     }
     const move=(x,y)=>{yaw+=x;tilt=Math.max(-1.55,Math.min(1.55,tilt+y));if(!frame)frame=requestAnimationFrame(draw);};
     cv.onpointerdown=e=>{drag=e;cv.setPointerCapture(e.pointerId);};
     cv.onpointermove=e=>{if(drag?.pointerId===e.pointerId){move((e.clientX-drag.clientX)*.013,(e.clientY-drag.clientY)*.012);drag=e;}};
     cv.onlostpointercapture=()=>drag=null;
     cv.onkeydown=e=>{
       const vec={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.2],ArrowDown:[0,-.2]}[e.key];if(vec){e.preventDefault();move(...vec);}
     };
     const bar=make('div','',box);
     make('button','−',bar).onclick=()=>{zoom=Math.max(.4,zoom/1.2);move(0,0);};
     make('button','Početni pogled',bar).onclick=()=>{yaw=-.54;tilt=.66;zoom=1;move(0,0);};
     make('button','+',bar).onclick=()=>{zoom=Math.min(4,zoom*1.2);move(0,0);};
     make('small','Povuci za rotaciju modela',box);draw();
   }
   document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
   window.addEventListener('pagehide',()=>stop());
   for(const [i,item] of rows.entries()){
     const box=make('section','',document.querySelector('main'));
     make('small',String(i+1).padStart(2,'0')+'   /   '+({text:'Tekst',image:'Prikaz',sound:'Skladba',mesh:'3D model'})[item.kind],box);
     make('h2',item.title,box);
     if(item.kind==='image'){const img=make('img','',box);img.alt=item.title;img.src=item.data;}
     if(item.kind==='text')make('p',item.data,box);
     if(item.kind==='mesh')model(box,item.data);
     if(item.kind==='sound')music(box,item.data);
   }
 }
 function html(output){
   const data=JSON.stringify(output).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
   return '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>Odabrani radovi · Ductura</title><style>*{box-sizing:border-box}body{margin:0 auto;width:min(90%,920px);background:#121416;color:#f2f1e9;font:17px/1.55 system-ui;overflow-wrap:anywhere}header{padding:1.6rem 0;color:#d4be94;font-size:.95rem}section{border-top:1px solid #ffffff27;padding:1.55rem 0 2.6rem}small,span{display:inline-block;color:#afbabf;font-size:.9rem;white-space:pre-wrap}h2{font:normal clamp(1.6rem,4vw,2.4rem) Georgia;margin:.4rem 0 1.2rem}p{white-space:pre-wrap}img,canvas{display:block;width:100%;border-radius:14px;max-height:80vh;object-fit:contain}canvas{touch-action:none;cursor:grab;background:#1a1f25;max-height:none}button{background:#e5c992;font:inherit;border:0;border-radius:22px;padding:8px 18px;margin:10px 6px 6px 0;cursor:pointer}button:active{transform:scale(.97)}@media print{body{background:white;color:black}}</style></head><body><header>Ductura  /  Odabrani radovi</header><main></main><script>('+String(show)+')('+data+');<\/script></body></html>';
 }
 return {sound,geometry,choices,selected,html};
})();
if(typeof module!=='undefined')module.exports=Curate10;
function curate10(docs){
 const box=modal('Odabir za predstavljanje','curate10');
 const rows=[],bar=el('div','',box,'curateActions10');
 const back=btn('Portfelj',portfolio,'minor',bar),status=el('small','',bar);
 const preview=btn('Pregledaj izbor',build,'primary',bar);
 const zone=el('div','',box,'curateList10');
 el('p','Uključi samo ono što želiš pokazati. Nazive možeš urediti. Model uključuje geometriju sa svih strana, a skladba note za reprodukciju.',zone);
 const viewer=el('div','',box,'curatePreview10');viewer.hidden=true;
 dialog.addEventListener('close',()=>{if(!dialog.open)viewer.replaceChildren();},{once:true});
 const warn=el('small','',box);warn.setAttribute('role','status');
 function sync(){
   const count=rows.filter(r=>r.chosen).length;
   status.textContent='Odabrano · '+count;
   preview.disabled=!count;
   for(const r of rows){
      r.card.classList.toggle('chosen',r.chosen);
      r.star.disabled=!r.chosen;
      r.star.textContent=r.featured?'Na početku':'Istakni';
      r.star.setAttribute('aria-pressed',String(r.featured));
   }
 }
 for(const d of docs){
   const area=el('section','',zone);
   el('strong',d.name,area);
   el('small','Privatni naziv rada ostaje u bilježnici.',area);
   const items=Curate10.choices(d);
   if(!items.length)el('p','Nema sadržaja za predstavljanje.',area);
   for(const item of items){
     const card=el('div','',area,'curateCard10'),lab=el('label','',card);
     const check=el('input','',lab);check.type='checkbox';el('span',item.name,lab);
     const title=el('input','',card);title.type='text';title.maxLength=90;title.setAttribute('aria-label','Javni naslov · '+item.name);
     const r={...item,card,chosen:false,featured:false,title:{mesh:'Prostorni prikaz',image:'Prikaz rada',text:'Opis rada',sound:'Skladba'}[item.kind]};
     title.value=r.title;title.oninput=()=>r.title=title.value;
     check.onchange=()=>{r.chosen=check.checked;if(!r.chosen)r.featured=false;sync();};
     r.star=btn('Istakni',()=>{const old=r.featured;for(const x of rows)x.featured=false;r.featured=!old;sync();},'subbtn',card);
     rows.push(r);
   }
 }
 sync();
 async function build(){
   preview.disabled=true;warn.textContent='Pripremam odabrane stavke…';zone.inert=true;
   try{
     const output=await Curate10.selected(rows.map(r=>({...r})));
     const content=Curate10.html(output);
     if(!zone.isConnected||!dialog.open)return;
     zone.hidden=true;viewer.hidden=false;
     // Pregled gradi sama aplikacija (bez iframea sa skriptom): CSP aplikacije ne dopušta izvršavanje skripte iz izvoza.
     const list=el('div','',viewer,'curateView10');list.setAttribute('role','list');
     for(const [i,item] of output.entries()){
       const box=el('section','',list);box.setAttribute('role','listitem');
       el('small',String(i+1).padStart(2,'0')+'   /   '+({text:'Tekst',image:'Prikaz',sound:'Skladba',mesh:'3D model'})[item.kind],box);
       el('h3',item.title,box);
       if(item.kind==='image'&&/^data:image\//.test(item.data)){const img=el('img','',box);img.alt=item.title;img.src=item.data;img.style.maxWidth='100%';}
       else if(item.kind==='text')el('p',item.data,box);
       else el('p','Za pregled i slušanje ili okretanje modela otvori preuzeti HTML u pregledniku.',box);
     }
     warn.textContent='Ovo je cijeli sadržaj izvoza. Svatko tko dobije datoteku može ga vidjeti i proslijediti. Za modele i zvuk otvori HTML u pregledniku.';
     preview.textContent='Izvezi HTML';preview.disabled=false;preview.onclick=()=>download(new Blob([content],{type:'text/html;charset=utf-8'}),'Odabrani-radovi.html');
     back.textContent='Uredi izbor';
     back.onclick=()=>{
       viewer.replaceChildren();viewer.hidden=true;zone.hidden=false;warn.textContent='';
       preview.textContent='Pregledaj izbor';preview.onclick=build;back.textContent='Portfelj';back.onclick=portfolio;sync();
     };
     dialog.scrollTop=0;
   }catch{warn.textContent='Prikaz nije spreman. Provjeri slike, modele i odabir.';sync();}
   finally{zone.inert=false;}
 }
}
