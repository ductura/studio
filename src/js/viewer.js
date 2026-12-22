'use strict';
// This function also runs in the exported HTML. It has no access to the editor,
// the private note, IndexedDB or the files used to make the individual slides.
function viewDefense(host,story,config={}){
 const root=host.attachShadow({mode:'open'});
 const {slides}=story;
 const marks=(config.comments||[]).map(c=>({...c}));
 let i=0,timer=null,progress=0,base=0,other=0,comparing=false,commenting=false,point=null,selected=null;
 let duration=5500,unsaved=false;
 const icons={
  play:[['path',{fill:'currentColor',stroke:'none',d:'M7 4L20 12 7 20Z'}]],pause:[['path',{'stroke-width':'4',d:'M8 5V19M16 5V19'}]],
  next:[['path',{d:'M6 5L16 12 6 19Z M19 5V19'}]],previous:[['path',{d:'M18 5L8 12 18 19Z M5 5V19'}]],
  note:[['path',{d:'M20 14a4 4 0 0 1-4 4H9l-5 3V7a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4Z M8 8h8m-8 5h4'}]],
  split:[['rect',{x:'3',y:'5',width:'18',height:'14',rx:'2'}],['path',{d:'M12 2v20M6 12h3m6 0h3'}]],
  close:[['path',{d:'M5 5l14 14m0-14L5 19'}]],save:[['path',{d:'M5 14v6h14v-6 M12 14V3m-4 7 4 4 4-4'}]],
  edit:[['path',{d:'M3 21l5-1 13-13-4-4L4 16ZM14 6l4 4'}]],
  book:[['path',{d:'M12 5Q6 2 2 4v15q5-2 10 1 5-3 10-1V4Q17 2 12 5v15'}]]
 };
 const svgNs='http://www.w3.org/2000/svg';
 const icon=k=>{
  const svg=document.createElementNS(svgNs,'svg');
  for(const [n,v] of Object.entries({width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round',viewBox:'0 0 24 24','aria-hidden':'true'}))svg.setAttribute(n,v);
  for(const [tag,attrs] of icons[k]){const part=document.createElementNS(svgNs,tag);for(const [n,v] of Object.entries(attrs))part.setAttribute(n,v);svg.append(part);}
  return svg;
 };
 function add(tag,par,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;par.appendChild(e);return e;}
 function button(par,title,key,go,cls='',only=false){
   const b=add('button',par,cls);b.type='button';b.setAttribute('aria-label',title);b.title=title;
   if(key)b.append(icon(key));
   if(!only)add('span',b,'',title);
   b.onclick=go;return b;
 }
 function save(data,name){
   const link=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
   link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
 }
 function pic(el,url,alt=''){
   const image=add('img',el);image.alt=alt;image.draggable=false;
   if(url)image.src=url;else image.hidden=true;
   return image;
 }
 const style=add('style',root);
 style.textContent=`
 :host{display:block;color-scheme:dark;--p:#e1c28e;--line:#ffffff1a;--fg:#f4f2ee;--soft:#b6b5b4;background:#151617;color:var(--fg);font:16px/1.5 DM,system-ui,sans-serif;letter-spacing:-.018em;container-type:inline-size}
 *{box-sizing:border-box}[hidden]{display:none!important}
 .shell{margin:auto;max-width:1510px;padding:0 clamp(16px,2.4vw,36px) 20px}
 .head,.group,.row,.chip,.controls,.film,.rail,button{display:flex;align-items:center}
 .group,.row,.controls{gap:9px}.group{min-width:0}
 .head{padding:15px 0;justify-content:space-between;border-bottom:1px solid var(--line);gap:12px}
 .brand{gap:10px;font-size:19px;font-weight:700;letter-spacing:-.04em}
 .brand svg{color:var(--p);width:25px;height:25px;flex:none}
 .name{border-left:1px solid #ffffff32;font-size:16px;letter-spacing:-.015em;font-weight:400;padding-left:16px;margin-left:6px;max-width:40vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 button,textarea,select{font:inherit;color:inherit;letter-spacing:inherit}
 button{background:#ffffff08;cursor:pointer;min-height:42px;border-radius:11px;padding:8px 13px;border:1px solid transparent;gap:7px;justify-content:center;flex:none;touch-action:manipulation;font-size:14px;white-space:nowrap}
 button:disabled{opacity:.32;cursor:default}
 button:hover:enabled,button[aria-pressed=true]{color:var(--p);background:#dec18a14}
 button:focus-visible,textarea:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--p);outline-offset:2px}
 .bare{background:none;padding:0 10px}.main,.main:hover:enabled{color:#1a1713;background:var(--p);font-weight:650}
 .body{display:grid;grid-template-columns:minmax(0,1.98fr) minmax(280px,1fr);gap:clamp(22px,3vw,54px);margin:24px 0}
 .scene{display:grid;position:relative;place-items:center;min-height:320px;height:clamp(348px,53dvh,690px);background:#121314;border-radius:16px;overflow:hidden;isolation:isolate;border:1px solid #ffffff0e}
 .layer{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:#121314}
 .layer img{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
 .layer img[hidden]{display:none}
 .layer .written{padding:clamp(20px,4vw,70px);font:clamp(18px,2vw,28px)/1.62 Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;max-height:100%;user-select:text;-webkit-user-select:text;width:100%;align-self:start}
 .divider{position:absolute;top:0;bottom:0;background:var(--p);width:2px;pointer-events:none}
 .divider b{position:absolute;top:50%;left:50%;width:38px;height:38px;border-radius:50%;background:var(--p);color:#161616;display:grid;place-items:center;transform:translate(-50%,-50%)}
 input{accent-color:var(--p)}.wipe{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0;touch-action:pan-y}.scene:has(.wipe:focus-visible){outline:2px solid var(--p)}
 .flag{position:absolute;top:16px;padding:5px 12px;font-size:13px;border:1px solid #ffffff24;background:#141618dc;border-radius:8px;max-width:43%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.earlier{left:16px}.later{right:16px}
 .side{display:flex;flex-direction:column;justify-content:center;min-width:0;max-height:clamp(348px,53dvh,690px);overflow-y:auto;scrollbar-width:thin;padding:5px 6px}
 .side.long{justify-content:flex-start}
 .kicker{color:var(--p);font-size:14px;font-weight:600;letter-spacing:.015em}
 h1{font:normal clamp(32px,3.8vw,59px)/1.05 Georgia,serif;letter-spacing:-.042em;margin:19px 0;overflow-wrap:anywhere;text-wrap:balance}
 .summary{white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text;font-size:clamp(16px,1.35vw,21px);line-height:1.55;color:#d0cfcc;max-height:19dvh;overflow:auto;scrollbar-width:thin}
 .choices{margin-top:24px;gap:6px;flex-wrap:wrap}
 .choices button{border:1px solid #ffffff20;background:transparent}
 .asideBox{margin-top:14px;display:grid;gap:10px}
 .hint{font-size:14px;line-height:1.5;color:var(--soft)}
 .message{font-size:14px;color:var(--p);overflow-wrap:anywhere}
 textarea,select{min-width:0;width:100%;border:1px solid #ffffff26;background:#101112;color:#f5f2ee;padding:10px;border-radius:10px}
 textarea{resize:vertical;min-height:80px;user-select:text;-webkit-user-select:text}
 .note{border-top:1px solid var(--line);padding:11px 0;font-size:15px;overflow-wrap:anywhere}.note p{margin:0 0 6px;white-space:pre-wrap}.note .row{justify-content:space-between}
 .note .row{flex-wrap:wrap;gap:4px}
 .note.active{border-color:var(--p);color:var(--p)}.note button,.plain{padding:0 6px;min-height:34px;background:none;color:var(--p)}
 .dot{position:absolute;border-radius:50%;border:2px solid #171717;box-shadow:0 1px 5px #000b;padding:0;min-height:32px;width:32px;transform:translate(-50%,-50%);background:var(--p);color:#181615;font-weight:650}
 .dot.active,.dot:hover:enabled{background:white;color:#101112}.aim{cursor:crosshair}
 .controls{border-top:1px solid var(--line);padding:14px 0;gap:9px}
 .controls button{min-width:41px;min-height:42px;padding:0}.controls .play{width:44px;height:44px;border-radius:50%}
 .controls input{flex:1;min-width:50px;margin:0 11px;height:6px;cursor:pointer;appearance:none;border-radius:10px;background:linear-gradient(to right,var(--p) 0% var(--width),#383b3c var(--width) 100%)}
 .controls input::-webkit-slider-thumb{appearance:none;background:var(--p);border-radius:50%;width:15px;height:15px}
 .time{font-size:14px;font-variant-numeric:tabular-nums;color:#d6d4d0;white-space:nowrap}
 .film{gap:12px;overflow-x:auto;scrollbar-width:thin;align-items:stretch;padding:3px 1px}
 .frame{min-width:126px;flex:1 0 16%;max-width:260px;gap:9px;background:transparent;padding:0;flex-direction:column;align-items:stretch;justify-content:start;border:0;text-align:left;overflow:hidden}
 .frame img,.frame .page{height:clamp(80px,11dvh,153px);width:100%;object-fit:contain;background:#101112;border:1px solid #ffffff1a;border-radius:11px}
 .frame[aria-pressed=true]{background:none}.frame[aria-pressed=true] img,.frame[aria-pressed=true] .page{border:2px solid var(--p)}
 .frame span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 5px 5px;color:#c7c7c7}
 .frame[aria-pressed=true] span{color:var(--p)}
 .frame .page{white-space:normal;overflow:hidden;color:#e7e0d1;line-height:1.4;padding:11px}
 .foot{margin-top:13px;font-size:13px;line-height:1.5;color:#a8aaab;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
 .foot .row{flex-wrap:wrap;gap:12px}.foot button{color:var(--p);background:transparent;padding:4px 0;min-height:36px}
 .scene{touch-action:pan-y pinch-zoom}.scene:focus-visible{outline:2px solid var(--p)}
 @container (max-width:820px){
  .body{grid-template-columns:minmax(0,1fr);gap:16px;margin:15px 0}
  .scene{height:clamp(205px,40dvh,430px);min-height:0}
  .side{padding:0 2px;max-height:none;overflow:visible}
  h1{font-size:clamp(29px,5vw,41px);margin:9px 0 10px}
  .summary{font-size:16px;max-height:23dvh}
  .choices{margin-top:15px}.head{padding:11px 0;gap:7px}
  .brand{font-size:17px;gap:7px}.brand .name{font-size:14px;padding-left:10px;margin-left:3px;max-width:44vw}
  .head button{width:38px;padding:0}.head button span.label{display:none}
  .controls{gap:3px;padding:10px 0}.controls input{margin:0 7px}.controls button{min-width:34px}.controls .play{width:39px;height:39px}
  .frame{min-width:126px}.frame img,.frame .page{height:76px}.film{gap:9px}
  .shell{padding:0 14px 16px}
 }
 @container (max-width:520px){
  .scene{height:clamp(176px,30dvh,310px)}.time{font-size:13px}.brand strong{display:none}.brand .name{padding:0;border:0;max-width:45vw;font-size:15px}
  .choices button{flex:1;padding:6px 9px}.head .group{gap:4px}
  .scene .written{font-size:18px;padding:18px}.summary{line-height:1.45}
  .foot{margin:11px 0}.head button{width:34px}
 }
 @container (max-width:380px){
  .body{margin:9px 0;gap:8px}.head{padding:7px 0}.choices{margin-top:9px}
  .summary{max-height:17dvh;font-size:16px}
  .controls{padding:6px 0}
  .scene{height:clamp(150px,27dvh,230px)}
  .shell{padding:0 10px 12px}
  .choices button{min-height:39px}
 }
 @media(max-height:500px) and (min-width:650px){
   .body{grid-template-columns:1.55fr 1fr;gap:14px;margin:9px 0}
   .scene{height:55dvh;min-height:160px}.side{max-height:55dvh;overflow-y:auto;justify-content:start}
   h1{font-size:27px;margin:5px 0}.summary{max-height:19dvh;flex:none;font-size:16px}
   .controls,.head{padding:5px 0}.choices{margin-top:9px}.shell{padding:0 12px}
 }
 @media(prefers-reduced-motion:no-preference){.progress{transition:background .1s}.frame img{transition:border-color .22s}}
 @media print{.controls,.head button,.choices,.foot,.film,.asideBox{display:none!important}.scene{break-inside:avoid}.body{display:block}.side{max-height:none;overflow:visible}.summary{max-height:none}}
 `;
 const shell=add('div',root,'shell');
 const header=add('div',shell,'head'),brand=add('div',header,'group brand');
 brand.append(icon('book'));add('strong',brand,'','Ductura');
 add('span',brand,'name',story.title);
 const menu=add('div',header,'group');
 const action=(title,id,fn,cls='')=>{const b=button(menu,title,id,fn,cls);b.querySelector('span').className='label';return b;};
 if(config.flow)action('Mentorstvo','book',()=>{pause();config.flow();},'bare');
 if(config.edit)action('Uredi faze','edit',()=>{pause();config.edit();},'bare');
 if(config.download)action('Izvezi prikaz','save',()=>{pause();config.download();},'main');
 if(config.close)button(menu,'Zatvori prikaz','close',()=>{pause();if(!unsaved||confirm('Komentari još nisu preuzeti. Zatvori bez spremanja?'))config.close();},'bare',true);
 const body=add('div',shell,'body'),scene=add('div',body,'scene');
 const makeLayer=()=>{const layer=add('div',scene,'layer'),image=pic(layer,''),written=add('div',layer,'written');return {layer,image,written};};
 const current=makeLayer(),prior=makeLayer();
 const divider=add('div',scene,'divider');add('b',divider).append(icon('split'));
 const flagA=add('span',scene,'flag earlier'),flagB=add('span',scene,'flag later');
 const split=add('input',scene,'wipe');split.type='range';split.min=0;split.max=100;split.value=46;split.setAttribute('aria-label','Udio usporedne faze');
 split.oninput=()=>{prior.layer.style.clipPath='inset(0 '+(100-split.value)+'% 0 0)';divider.style.left=split.value+'%';};split.oninput();
 const side=add('div',body,'side'),meta=add('div',side,'kicker'),heading=add('h1',side);heading.setAttribute('aria-live','polite');
 const summary=add('div',side,'summary');
 const choices=add('div',side,'row choices');
 const diff=button(choices,'Usporedi','split',()=>{pause();comparing=!comparing;commenting=false;other=i>0?i-1:1;render();});
 diff.hidden=slides.length<2;
 const note=button(choices,'Komentiraj','note',()=>{pause();commenting=!commenting;comparing=false;render();});
 note.hidden=!!config.readOnly;
 const pair=add('div',side,'asideBox');
 const choose=add('select',pair);choose.setAttribute('aria-label','Usporedi s fazom');
 const priorText=add('div',pair,'hint');
 choose.onchange=()=>{other=Number(choose.value);render();};
 const notes=add('div',side,'asideBox');
 const guide=add('div',notes,'hint','Dodirni mjesto na slici ili komentiraj cijelu fazu.');
 const entry=add('textarea',notes);entry.placeholder='Komentar za ovu fazu…';entry.maxLength=1400;entry.setAttribute('aria-label','Tekst komentara');
 const send=add('div',notes,'row');
 // Komentar koji još nije dodan čuva aplikacija (config.draft); u izvezenoj datoteci toga nema.
 if(config.draft){const kept=config.draft.read();if(typeof kept==='string')entry.value=kept.slice(0,1400);entry.addEventListener('input',()=>config.draft.write(entry.value||null));}
 const place=button(send,'Dodaj komentar','',()=>{
   if(!entry.value.trim())return;
   if(marks.length>=150){report('Dosegnuto je 150 komentara.');return;}
   marks.push({id:newId(),slide:i,text:entry.value.trim(),x:point?.x??null,y:point?.y??null,done:false});
   selected=marks.at(-1).id;entry.value='';config.draft?.write(null);point=null;changed();render();
 },'main');
 const reset=button(send,'Bez oznake','',()=>{point=null;drawPins();},'plain');
 const noteList=add('div',notes,'noteList');
 const controls=add('div',shell,'controls');
 const prev=button(controls,'Prethodna faza','previous',()=>go(i-1),'bare',true);
 const play=button(controls,'Pokreni obranu','play',()=>timer?pause():start(),'main play',true);
 const next=button(controls,'Sljedeća faza','next',()=>go(i+1),'bare',true);
 const bar=add('input',controls,'progress');bar.type='range';bar.min=0;bar.max=slides.length*1000;bar.step=1;bar.setAttribute('aria-label','Tijek obrane');
 bar.oninput=()=>{pause();progress=+bar.value/1000;showAt();};
 const count=add('span',controls,'time');
 const pace=button(controls,'1×','',()=>{const running=!!timer;pause();duration=duration===5500?2750:duration===2750?11000:5500;pace.textContent=duration===5500?'1×':duration===2750?'2×':'0,5×';pace.title=pace.textContent;if(running)start();},'bare');
 pace.setAttribute('aria-label','Brzina prikaza');
 const film=add('div',shell,'film');
 const cards=slides.map((slide,j)=>{
   const b=button(film,'Otvori fazu '+(j+1),'',()=>go(j),'frame',true);
   if(slide.png)pic(b,slide.png);else add('div',b,'page',slide.text.slice(0,105));
   add('span',b,'',slide.label);return b;
 });
 const foot=add('div',shell,'foot'),caption=add('div',foot,'',config.help||'Prikazane su samo odabrane faze. Komentare vrati datotekom.');
 const tools=add('div',foot,'row');
 const bySlide=button(tools,'Svi komentari','note',()=>{
   if(!marks.length)return;const pos=marks.findIndex(c=>c.id===selected);
   const v=marks[(pos+1)%marks.length];selected=v.id;commenting=true;comparing=false;go(v.slide);
   const active=noteList.querySelector('.active');if(active)active.scrollIntoView({block:'nearest'});
 },'plain');
 const selectFile=add('input',tools);selectFile.type='file';selectFile.accept='.json,application/json';selectFile.hidden=true;
 button(tools,'Uvezi komentare','',()=>selectFile.click());
 const returnFile=button(tools,'Izvezi komentare','save',()=>{
   const comments=marks.map(({id,slide,text,x,y})=>({id,slide,text,x,y}));
   unsaved=false;save({format:'ductura-feedback-1',edition:story.id,comments},'Komentari.json');report('Preuzeti su samo komentari i njihove oznake.');
 });
 tools.hidden=!!config.readOnly;
 const notice=add('div',shell,'message');notice.setAttribute('role','status');
 function report(text){notice.textContent=text;}
 function newId(){return crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);}
 function changed(mode='local'){
   const fresh=marks.map(m=>({...m}));if(config.memo)config.memo(fresh);
   if(config.save)config.save(fresh,mode);else{unsaved=!!marks.length;report(unsaved?'Izvezi komentare prije zatvaranja prikaza.':'');}
 }
 const preventLoss=e=>{if(unsaved){e.preventDefault();e.returnValue=true;}};
 window.addEventListener('beforeunload',preventLoss);
 selectFile.onchange=async()=>{
   try{
     const f=selectFile.files[0];selectFile.value='';if(!f)return;if(f.size>1000000)throw Error();
     const obj=JSON.parse(await f.text());
     if(obj.format!=='ductura-feedback-1'||obj.edition!==story.id){report('Komentari ne pripadaju ovom izdanju. Otvori prikaz koji je dobio mentor.');return;}
     if(!Array.isArray(obj.comments)||obj.comments.length>150)throw Error();
     const unique=new Set(marks.map(c=>c.id));const fresh=[];
     for(const c of obj.comments){
       if(!Number.isInteger(c.slide)||!slides[c.slide]||typeof c.id!=='string'||!/^[a-zA-Z0-9-]{1,90}$/.test(c.id)||typeof c.text!=='string'||!c.text.trim()||c.text.length>1400)throw Error();
       if(!(c.x===null&&c.y===null)&&!(slides[c.slide].png&&[c.x,c.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)))throw Error();
       if(!unique.has(c.id)){fresh.push({id:c.id,slide:c.slide,text:c.text,x:c.x,y:c.y,done:false});unique.add(c.id);}
     }
     if(!fresh.length){report('Nema novih komentara.');return;}
     if(marks.length+fresh.length>150)throw Error();
     const wasDirty=unsaved;marks.push(...fresh);selected=fresh[0].id;commenting=true;comparing=false;go(fresh[0].slide);changed('imported');unsaved=wasDirty;report('Dodani komentari · '+fresh.length);
   }catch{report('Provjeri datoteku komentara. Uvoz nije uspio.');}
 };
 function setLayer(layer,s){
   if(s.png){if(layer.image.getAttribute('src')!==s.png)layer.image.src=s.png;layer.image.alt=s.label;}
   else layer.image.removeAttribute('src');
   layer.image.hidden=!s.png;layer.written.hidden=!!s.png;layer.written.textContent=s.png?'':s.text;
 }
 function area(){
   const img=current.image,a=scene.clientWidth,b=scene.clientHeight;
   const k=Math.min(a/img.naturalWidth,b/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
   return {x:(a-w)/2,y:(b-h)/2,w,h};
 }
 function drawPins(){
   for(const p of scene.querySelectorAll('.dot'))p.remove();
   reset.hidden=!point;
   guide.textContent=!slides[i].png?'Komentar će biti vezan uz ovu fazu.':point?'Mjesto je označeno. Dodaj komentar.':'Dodirni mjesto na slici ili komentiraj cijelu fazu.';
   if(!slides[i].png||!current.image.complete||!current.image.naturalWidth||comparing||!commenting)return;
   const a=area();
   function pin(v,s,j){
     const n=button(scene,j?'Komentar '+j:'Odabrano mjesto','',e=>{e.stopPropagation();selected=v.id;render();noteList.querySelector('.active')?.scrollIntoView({block:'nearest'});},'dot'+(v.id===selected?' active':''),true);
     n.textContent=s;n.style.left=Math.max(16,Math.min(scene.clientWidth-16,a.x+v.x*a.w))+'px';n.style.top=Math.max(16,Math.min(scene.clientHeight-16,a.y+v.y*a.h))+'px';
   }
   marks.forEach((v,j)=>{if(v.slide===i&&v.x!==null)pin(v,String(j+1),j+1);});if(point)pin(point,'+',0);
 }
 current.image.onload=drawPins;
 const observer=new ResizeObserver(drawPins);observer.observe(scene);
 scene.onclick=e=>{
   if(!commenting||!slides[i].png||!current.image.naturalWidth||e.target.closest('button'))return;
   const a=area(),r=scene.getBoundingClientRect();const x=(e.clientX-r.left-scene.clientLeft-a.x)/a.w,y=(e.clientY-r.top-scene.clientTop-a.y)/a.h;
   if(x<0||y<0||x>1||y>1)return;
   point={x,y};selected=null;drawPins();entry.focus({preventScroll:true});
 };
 const drafts=new Map();
 let swipe=null;
 scene.addEventListener('touchstart',e=>{
    swipe=!commenting&&!comparing&&e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;
 },{passive:true});
 scene.addEventListener('touchend',e=>{
    if(!swipe||!e.changedTouches.length)return;
    const dx=e.changedTouches[0].clientX-swipe[0],dy=e.changedTouches[0].clientY-swipe[1];swipe=null;
    if(Math.abs(dx)>55&&Math.abs(dx)>1.65*Math.abs(dy))go(i+(dx<0?1:-1));
 },{passive:true});
 scene.addEventListener('touchcancel',()=>swipe=null);
 function leave(){drafts.set(i,{text:entry.value,point});}
 function load(){const draft=drafts.get(i);point=draft?.point||null;entry.value=draft?.text||'';entry.oninput();}
 entry.oninput=()=>place.disabled=!entry.value.trim();
 function render(){
    const s=slides[i];setLayer(current,s);
    meta.textContent='Faza '+(i+1)+' od '+slides.length;heading.textContent=s.label;summary.textContent=s.png?s.text:'';summary.hidden=!s.png||!s.text||commenting;
    heading.hidden=commenting;meta.textContent+=commenting?' · '+s.label:'';
    side.classList.toggle('long',commenting||comparing);scene.classList.toggle('aim',commenting&&!!s.png);
    diff.setAttribute('aria-pressed',String(comparing));note.setAttribute('aria-pressed',String(commenting));
    for(const n of [prior.layer,divider,split,flagA,flagB,pair])n.hidden=!comparing;
    if(comparing){
      if(other===i)other=i?i-1:1;
      choose.replaceChildren();
      slides.forEach((row,j)=>{if(i!==j){const o=add('option',choose,'',row.label);o.value=j;o.selected=j===other;}});
      setLayer(prior,slides[other]);flagA.textContent=slides[other].label;flagB.textContent=s.label;
      priorText.textContent=slides[other].text||'Povuci razdjelnicu za usporedbu.';
    }
    notes.hidden=!commenting;noteList.replaceChildren();
    bySlide.hidden=returnFile.hidden=!marks.length;
    bySlide.querySelector('span').textContent='Komentari · '+marks.length;
    for(const [j,m] of marks.entries())if(m.slide===i){
      const row=add('div',noteList,'note'+(selected===m.id?' active':''));
      add('p',row,'',(j+1)+'. '+m.text);const line=add('div',row,'row');
      if(m.x!==null)button(line,'Pokaži oznaku','',()=>{selected=m.id;render();scene.scrollIntoView({block:'nearest'});});
      if(config.flow)button(line,'Tijek', '',()=>{pause();config.flow(m.id);});
      if(config.save)button(line,m.done?'Riješeno ✓':'Označi riješenim','',()=>{m.done=!m.done;changed();render();});
      button(line,'Ukloni','',()=>{marks.splice(j,1);changed();render();});
    }
    cards.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    const cur=cards[i],offset=cur.getBoundingClientRect().left-film.getBoundingClientRect().left;
    if(offset<0||offset+cur.offsetWidth>film.clientWidth)film.scrollLeft+=offset-(film.clientWidth-cur.offsetWidth)/2;
    prev.disabled=i===0;next.disabled=i===slides.length-1;count.textContent=(i+1)+' / '+slides.length;
    drawPins();sync();entry.oninput();
 }
 function sync(){bar.value=Math.round(progress*1000);bar.style.setProperty('--width',progress/slides.length*100+'%');}
 function go(j){pause();leave();i=Math.max(0,Math.min(slides.length-1,j));progress=i;current.written.scrollTop=prior.written.scrollTop=summary.scrollTop=0;load();render();}
 function showAt(){const index=Math.max(0,Math.min(slides.length-1,Math.floor(progress)));if(index!==i){leave();i=index;current.written.scrollTop=prior.written.scrollTop=summary.scrollTop=0;load();render();}sync();}
 function pause(){cancelAnimationFrame(timer);timer=null;play.replaceChildren(icon('play'));play.title='Pokreni obranu';play.setAttribute('aria-label',play.title);}
 function run(now){
   if(!host.isConnected||host.closest('dialog:not([open])')){pause();observer.disconnect();return;}
   if(base===null)base=now-progress*duration;
   progress=Math.max(progress,Math.min(slides.length,(now-base)/duration));showAt();
   if(progress>=slides.length)pause();else timer=requestAnimationFrame(run);
 }
 function start(){
   if(progress>=slides.length)go(0);
   commenting=false;comparing=false;render();base=null;
   play.replaceChildren(icon('pause'));play.title='Pauziraj obranu';play.setAttribute('aria-label',play.title);timer=requestAnimationFrame(run);
 }
 shell.onkeydown=e=>{
   if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(i+(e.key==='ArrowLeft'?-1:1));}
 };
 render();
 return ()=>{pause();observer.disconnect();window.removeEventListener('beforeunload',preventLoss);};
}
if(typeof module!=='undefined')module.exports=viewDefense;
