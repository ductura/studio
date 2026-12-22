'use strict';
(()=>{
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
 const numeric=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
 const index=(n,list)=>Number.isInteger(n)&&numeric(n,0,list.length-1);
 const hex=c=>typeof c==='string'&&/^#[a-fA-F0-9]{6}$/.test(c);
 const label=(s,n)=>typeof s==='string'&&s.length<=n;
 const round=n=>Math.round(n*10)/10;
 const live=new WeakSet();
 function tools(api){
   const {tools,panel,canvas,paint,commit}=api;
   const control=el('div','',panel,'va10'),bar=el('div','',tools,'vaActions10');
   live.add(canvas);
   const row=(host=control)=>el('div','',host,'vaRow10');
   const button=(p,title,fn)=>btn(title,fn,'vaBtn10',p);
   const field=(title,type,p)=>{
     const l=el('label',title,p,'vaLabel10'),n=el(type==='select'?'select':'input','',l);
     if(type!=='select')n.type=type;
     n.setAttribute('aria-label',title);
     return n;
   };
   function select(title,obj,key,opts,done=()=>{},host=control){
     const n=field(title,'select',host);
     for(const [i,t] of opts.entries())el('option',t,n).value=String(i);
     n.selectedIndex=obj[key];
     n.onchange=()=>{obj[key]=n.selectedIndex;done();commit(title);};
     return n;
   }
   function input(title,type,obj,key,host=control,opts={},after=()=>{}){
     const n=field(title,type,host);Object.assign(n,opts);n.value=obj[key];
     n.oninput=()=>{obj[key]=type==='range'?Number(n.value):n.value;after();paint();};
     n.onchange=()=>{n.oninput();commit(title);};
     return n;
   }
   function touch(begin,move,end,cancel){
     let active=null;
     const pos=e=>api.point(e).map((x,i)=>round(clamp(x,0,i?360:600)));
     canvas.onpointerdown=e=>{
       if(active!==null||e.button!==0||!Ink.input.accept(e,api.report))return;
       Ink.input.hold(e,pen=>{active=null;if(pen)cancel(pen);});
       if(begin(pos(e),e)===false)return;
       active=e.pointerId;canvas.setPointerCapture(active);e.preventDefault();
     };
     canvas.onpointermove=e=>{if(active===e.pointerId){e.preventDefault();move(pos(e),e,Ink.samples(e).map(ev=>[pos(ev),ev]));}};
     canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
       if(active!==e.pointerId)return;
       active=null;end();
     };
   }
   function clear(){
     live.delete(canvas);
     canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;
   }
   return {control,bar,row,button,select,input,touch,clear};
 }

 // Three independently composited parts of the example, with repeatable paper grain.
 const two=Math.PI*2;
 function harbor(c,part){
   function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
   function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,two);c.fillStyle=col;c.fill();}
   function poly(pts,col){
     c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
     c.closePath();c.fillStyle=col;c.fill();
   }
   let seed=3411;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   if(part===1){
     const sky=c.createLinearGradient(0,0,0,197);
     ['#546688','#cb8183','#ff9965','#ffca86'].forEach((col,i)=>sky.addColorStop(i/3,col));
     box(0,0,600,200,sky);disk(393,132,34,'#fff2c4');
     for(let i=0;i<60;i++){
       let x=190+rand()*380,y=10+rand()*145;
       box(x,y,rand()*85,.6+rand()*2,'#ffbfa448');
     }
     const sea=c.createLinearGradient(0,195,0,360);
     sea.addColorStop(0,'#83adc1');sea.addColorStop(1,'#174457');
     box(0,195,600,165,sea);
     for(let i=0;i<850;i++){
       let x=rand()*600,y=rand()*165;
       box(x,195+y,(rand()*25+1)*(y/130+.42),rand()*2+.3,i%2?'#153b593f':'#eec8b946');
       if(i%3===0)box(389+(rand()-.56)*(26+y*.75),195+y,1+rand()*19,1+rand()*2,i%5?'#ffb37eb5':'#fff4cabc');
     }
   }else if(part===2){
     poly([[209,196],[305,173],[330,176],[377,160],[394,164],[433,158],[490,129],[506,135],[575,114],[600,116],[600,196]],'#8f6576');
     poly([[404,198],[480,185],[520,161],[548,153],[566,158],[600,138],[600,198]],'#384763');
     for(let i=0;i<46;i++){
       const x=474+rand()*127,h=rand()*4+1;
       box(x,197-h,2+rand()*4,h,i%2?'#ffce94':'#cc7663');
     }
     // Quayside houses recede towards the end of the breakwater.
     for(let i=7;i>=0;i--){
       const x=300-278*.69**i,y=205+(300-x)*.245,h=(300-x)*(.62+rand()*.41),w=(300-x)*.33;
       const side=['#673f4b','#c66b47','#aa5044','#dc7751','#743e47'][i%5];
       poly([[x,y-h+5],[x+w,y-.73*h],[x+w,y-w*.24],[x,y]],side);
       poly([[x,y-h+5],[x+w,y-.73*h],[x+w+3,y-.73*h-8],[x-8,y-h-10]],'#402d41');
       box(x-3,y-h+6,3,h-6,'#faa465');
       for(let j=0;j<3;j++)for(let k=0;k<4;k++){
         const xx=x+w*(j+.55)/3,yy=y-h*(.13+k*.185)*(1-(xx-x)*.7/w*.33)-(xx-x)*.25;
         box(xx,yy,w*.125,h*.09,rand()>.21?'#422d40':'#ffc071');
       }
     }
     poly([[0,237],[303,200],[344,204],[111,360],[0,360]],'#f6a368');
     poly([[0,279],[320,203],[0,331]],'#81484e');
     poly([[0,348],[344,204],[40,360],[0,360]],'#bf6255');
     poly([[101,360],[344,204],[344,209],[169,360]],'#232e44');
     box(0,0,46,275,'#272437');
     for(let j=0;j<6;j++){
       const x=58+rand()*90;
       poly([[x-8,238],[x-4,188],[x,50+rand()*50],[x+5,124],[x+8,177],[x+6,230]],'#32353e');
     }
   }else if(part===3){
     const dark='#172b3b';
     for(const [x,y,k] of [[511,252,1.08],[420,218,.51],[349,239,.70]]){
       c.save();c.translate(x,y);c.scale(k,k);
       box(-1,-72,1.5,72,dark);
       poly([[-3,-68],[-3,-8],[-34,-7]],'#fff0d6');
       poly([[2,-54],[24,-9],[2,-10]],'#ffd5a1');
       poly([[-39,-3],[31,-4],[20,5],[-29,5]],dark);
       for(let j=0;j<12;j++)box(-30+rand()*26,7+rand()*14,10+rand()*22,2,'#11203566');
       c.restore();
     }
     poly([[25,360],[57,250],[85,139],[149,53],[97,148],[69,260],[48,360]],dark);
     for(let i=0;i<32;i++){
       const x=rand()*236,y=74-x*.19-rand()*54;
       poly([[86,151],[x,y],[x+5,y]],dark);
       for(let j=0;j<16;j++)disk(x+(rand()-.5)*68,y+(rand()-.5)*33,3+rand()*12,j%4?dark:'#1d3842');
     }
   }
 }
 const textures=new Map();
 function grain(c,texture){
   if(!texture)return;
   if(!textures.has(texture)){
     const tile=document.createElement('canvas');tile.width=tile.height=160;
     const t=tile.getContext('2d');
     let n=591;for(let i=0;i<4700;i++){
       n=Math.imul(n,1664525)+1013904223>>>0;
       t.fillStyle=i%2?'#00000022':'#ffffff26';t.fillRect((n>>8&65535)%160,(n&65535)%160,1,1);
     }
     if(texture===2){
       t.fillStyle='#ffedd832';for(let i=0;i<160;i+=4)t.fillRect(i,0,1,160);
       t.fillStyle='#37211224';for(let i=0;i<160;i+=4)t.fillRect(0,i,160,1);
     }
     textures.set(texture,tile);
   }
   c.save();c.scale(.65,.65);c.fillStyle=c.createPattern(textures.get(texture),'repeat');c.fillRect(0,0,925,555);c.restore();
 }
 const blends=['source-over','multiply','screen','overlay'];
 const layer=(name,part=0)=>({name,part,visible:true,lock:false,alpha:100,blend:0,ink:[]});
 const renderLayer=(t,l)=>{
 t.setTransform(2,0,0,2,0,0);t.clearRect(0,0,600,360);
 if(l.part)harbor(t,l.part);
 for(const a of l.ink){
   t.save();t.strokeStyle=t.fillStyle=a.color;t.lineCap=t.lineJoin='round';
   if(a.tool===2)t.globalCompositeOperation='destination-out';
   const [x,y,z]=a.p[0];
   if(a.tool===1){t.globalAlpha=.38;t.lineWidth=a.w;t.beginPath();for(const p of a.p)t.lineTo(p[0],p[1]);t.stroke();}
   if(a.p.length===1){t.beginPath();t.arc(x,y,a.w*(.25+z*.5),0,two);t.fill();}
   if(a.tool!==1)for(let i=1;i<a.p.length;i++){
     const p=a.p[i],q=a.p[i-1];t.lineWidth=a.w*(.5+p[2]);t.beginPath();t.moveTo(q[0],q[1]);t.lineTo(p[0],p[1]);t.stroke();
   }
   t.restore();
 }
 };
 const art={
   initial:()=>({layers:[layer('Nebo i more',1),layer('Riva',2),layer('Jedrilice i bor',3),layer('Moj crtež')],idx:3,texture:2,grid:0,horizon:202,vp:332}),
   valid:s=>!!s&&Array.isArray(s.layers)&&index(s.idx,s.layers)&&index(s.grid,[0,1,2])&&index(s.texture,[0,1,2])&&numeric(s.horizon,0,360)&&numeric(s.vp,0,600)&&s.layers.every(l=>
    l&&label(l.name,60)&&index(l.part,[0,1,2,3])&&typeof l.visible==='boolean'&&typeof l.lock==='boolean'&&numeric(l.alpha,0,100)&&index(l.blend,blends)&&Array.isArray(l.ink)&&l.ink.every(a=>a&&hex(a.color)&&numeric(a.w,1,60)&&index(a.tool,[0,1,2])&&Array.isArray(a.p)&&a.p.length&&a.p.every(p=>Array.isArray(p)&&p.length===3&&numeric(p[0],0,600)&&numeric(p[1],0,360)&&numeric(p[2],0,1)))),
   paint(c,s){
     c.save();c.fillStyle='#fff9ee';c.fillRect(0,0,600,360);
     const cv=surface??=document.createElement('canvas');
     if(cv.width!==1200){cv.width=1200;cv.height=720;}
     const t=cv.getContext('2d');
     for(const l of s.layers){
       if(!l.visible||!l.alpha||!l.part&&!l.ink.length)continue;
       renderLayer(t,l);
       c.globalAlpha=l.alpha/100;c.globalCompositeOperation=blends[l.blend];c.drawImage(cv,0,0,600,360);
     }
     c.restore();grain(c,s.texture);
     if(live.has(c.canvas)&&s.grid){
       c.save();c.lineWidth=1;c.strokeStyle='#ffffffaa';c.beginPath();c.moveTo(0,s.horizon);c.lineTo(600,s.horizon);c.stroke();
       for(const x of (s.grid===1?[s.vp]:[s.vp,600-s.vp])){
         c.strokeStyle='#fffffe65';c.beginPath();
         for(let i=-16;i<=16;i++){c.moveTo(x,s.horizon);c.lineTo(x+Math.cos(i*Math.PI/16)*740,s.horizon+Math.sin(i*Math.PI/16)*740);}
         c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(x,s.horizon,4,0,two);c.fill();
       }c.restore();
     }
   },
   mount(api){
     const s=api.state,{commit,report,paint}=api,ui=tools(api),{button,select,input,row,bar,control}=ui;
     const b={tool:0,w:6,color:'#fff1bf',other:'#e55842',mix:0,model:0};
     const mix=()=>b.model?Format13.mixLight(b.color,b.other,b.mix):Format13.mixPigment(b.color,b.other,b.mix);
     const choices=['Kist','Marker','Gumica','Nedogled'].map((name,i)=>button(bar,name,()=>{b.tool=i;sync();}));
     function sync(){choices.forEach((v,i)=>v.setAttribute('aria-pressed',String(i===b.tool)));}
     sync();
     const well=row(),chip=el('output','',well,'vaChip10');
     function update(){chip.style.background=mix();chip.textContent=mix().toUpperCase();chip.style.color=[1,3,5].map((n,i)=>parseInt(mix().slice(n,n+2),16)*[.299,.587,.114][i]).reduce((a,b)=>a+b)>145?'#111':'#fff';}
     for(const [title,key] of [['Prva boja','color'],['Druga boja','other']]){
       const f=input(title,'color',b,key,well,{},update);f.onchange=f.oninput;
     }
     well.append(chip);update();
     select('Miješanje boja',b,'model',['Boja (pigment)','Svjetlo (RGB)'],update,well);
     const sliders=row();
     for(const [title,key,min,max] of [['Omjer boja','mix',0,100],['Veličina kista','w',1,60]]){
       const f=input(title,'range',b,key,sliders,{min,max},update);f.onchange=f.oninput;
     }
     const support=row();
     select('Podloga',s,'texture',['Glatka','Papir','Lan'],()=>{},support);
     select('Perspektiva',s,'grid',['Bez vodilica','Jedna točka','Dvije točke'],()=>{},support);
     const stack=el('div','',control,'va10');
     function render(){
       stack.replaceChildren();
       const l=s.layers[s.idx];
       select('Aktivni sloj',s,'idx',s.layers.map((o,i)=>(i+1)+' · '+(o.name||'Sloj')+(o.visible?'':' (skriven)')),render,stack);
       const a=row(stack);
       const action=(title,fn)=>button(a,title,()=>{fn();render();commit(title);});
       action('Dodaj',()=>{s.layers.splice(++s.idx,0,layer('Sloj '+(s.layers.length+1)));}).disabled=s.layers.length>=24;
       action('Dupliciraj',()=>{s.layers.splice(++s.idx,0,structuredClone(l));}).disabled=s.layers.length>=24;
       action('Iznad',()=>{s.layers.splice(s.idx,1);s.layers.splice(++s.idx,0,l);}).disabled=l.lock||s.idx===s.layers.length-1;
       action('Ispod',()=>{s.layers.splice(s.idx,1);s.layers.splice(--s.idx,0,l);}).disabled=l.lock||!s.idx;
       action(l.visible?'Sakrij':'Prikaži',()=>l.visible=!l.visible);
       action(l.lock?'Otključaj':'Zaključaj',()=>l.lock=!l.lock);
       action('Ukloni sloj',()=>{s.layers.splice(s.idx,1);s.idx=Math.min(s.idx,s.layers.length-1);}).disabled=l.lock||s.layers.length===1;
       const fx=row(stack);
       select('Stapanje',l,'blend',['Obično','Množenje','Posvjetljivanje','Preklapanje'],()=>{},fx).disabled=l.lock;
       input('Neprozirnost','range',l,'alpha',fx,{min:0,max:100}).disabled=l.lock;
       const rename=input('Ime sloja','text',l,'name',stack,{maxLength:60});rename.disabled=l.lock;rename.onchange=()=>{commit('Ime sloja');render();};
     }
     render();
     button(bar,'PNG po slojevima',()=>{
       s.layers.forEach((l,i)=>{
         if(!l.visible||!l.part&&!l.ink.length)return;
         const cv=document.createElement('canvas');cv.width=1200;cv.height=720;renderLayer(cv.getContext('2d'),l);
         cv.toBlob(blob=>blob&&download(blob,'Sloj-'+(i+1)+'-'+(l.name.replace(/[^\wčćžšđČĆŽŠĐ-]+/g,'_')||'sloj')+'.png'));
       });
     });
     button(bar,'Prazna podloga',()=>{for(const l of s.layers)l.visible=false;s.idx=s.layers.push(layer('Novi crtež'))-1;render();commit('Prazna podloga');});
     let ink=null,drawn=null,grid=null;
     const pick=()=>{support.querySelectorAll('select')[1].selectedIndex=s.grid;paint();};
     function point(p,e){return [...p,e.pointerType==='pen'?Math.round(e.pressure*100)/100:.5];}
     function guide([x,y]){s.grid||=1;s.vp=x;s.horizon=y;pick();}
     ui.touch((p,e)=>{
       ink=grid=null;if(b.tool===3){grid={grid:s.grid,vp:s.vp,horizon:s.horizon};guide(p);return;}
       const l=s.layers[s.idx];
       if(l.lock||!l.visible||!l.alpha){report('Odaberi vidljiv, otključan sloj s neprozirnošću većom od nule.');return false;}
       ink={tool:b.tool,color:mix(),w:b.w,p:[point(p,e)]};drawn=l.ink;drawn.push(ink);paint();
     },(p,e,all)=>{if(!ink)guide(p);else{for(const [q,ev] of all||[[p,e]])ink.p.push(point(q,ev));paint();}},()=>{commit(ink?'Potez · '+choices[ink.tool].textContent:'Točka nedogleda');ink=null;},
     ()=>{const i=ink?drawn.indexOf(ink):-1;if(i>=0)drawn.splice(i,1);else if(grid)Object.assign(s,grid);ink=null;pick();});
     return ui.clear;
   }
 };
 let surface;
 registerStudio10('art',art);
 // Shared geometry for drawing, hit-testing, and scalable SVG output.
 const types=['Znak','Elipsa','Pravokutnik','Trokut','Tekst','Luk'];
 const fonts=['Arial, sans-serif','Georgia, serif','monospace','DM, sans-serif','Literata, serif'];
 // Formati papira: [naziv, širina, visina, širina u mm ili 0, visina u mm ili 0]. Platno ostaje 600 × 360,
 // a papir je pravokutnik jednakog omjera unutar njega. SVG izvoz dobiva stvarnu veličinu u mm.
 const formats=[['Zadano (5:3)',5,3,0,0],['A4 uspravno',210,297,210,297],['A4 vodoravno',297,210,297,210],['A3 uspravno',297,420,297,420],['A3 vodoravno',420,297,420,297],['Kvadrat',1,1,0,0],['16:9',16,9,0,0]];
 function board(f=0){
   const [,rw,rh]=formats[f]||formats[0],k=Math.min(600/rw,360/rh),w=Math.round(rw*k*100)/100,h=Math.round(rh*k*100)/100;
   return {x:Math.round((600-w)*50)/100,y:Math.round((360-h)*50)/100,w,h};
 }
 // Ugrađeni fontovi (DM Sans, Literata) idu u izvezeni SVG kao base64 @font-face da izgleda jednako i bez njih na računalu
 // primatelja. Odabrano je ugrađivanje, a ne pretvaranje u putanje: tekst ostaje tekst (čitljiv, pretraživ, uređiv),
 // a datoteke su već podskupovi (latinica i hrvatski znakovi), pa dodatak po fontu iznosi oko 23 do 26 KB.
 const faces=[['DM',700,'DM, sans-serif'],['Literata',700,'Literata, serif']];
 const embedded=new Map();
 function fontRule(family,weight){
   try{
     for(const sheet of document.styleSheets)for(const r of sheet.cssRules){
       if(r.type!==CSSRule.FONT_FACE_RULE||r.style.getPropertyValue('font-family').replace(/["']/g,'').trim()!==family)continue;
       const w=r.style.getPropertyValue('font-weight');
       if(w===String(weight)||w.split(' ').includes(String(weight)))return {rule:r,base:sheet.href||document.baseURI};
     }
   }catch{}
   return null;
 }
 const enc='base64';
 const toBase64=bytes=>{let t='';for(let i=0;i<bytes.length;i+=8192)t+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(t);};
 // Svaka url(...) u pravilu postaje data: URI (datoteka se čita iz predmemorije aplikacije); u samostalnoj datoteci već jest.
 async function fontCss(family,weight){
   const font=family+'/'+weight;
   if(!embedded.has(font))embedded.set(font,(async()=>{
     const found=fontRule(family,weight);if(!found)return '';
     let css=found.rule.cssText;
     for(const m of new Set(css.match(/url\(("[^"]*"|'[^']*'|[^)]*)\)/g)||[])){
       const u=m.slice(4,-1).replace(/^["']|["']$/g,'');
       if(u.startsWith('data:'))continue;
       const buf=new Uint8Array(await (await fetch(new URL(u,found.base))).arrayBuffer());
       css=css.split(m).join('url(data:font/woff2;'+enc+','+toBase64(buf)+')');
     }
     return css;
   })().catch(()=>{embedded.delete(font);return '';}));
   return embedded.get(font);
 }
 // Fontovi koje stranice stvarno koriste; vraća CSS za <style> u SVG-u ('' ako nijedan ugrađeni font nije u upotrebi).
 const usedFonts=pageList=>new Set(pageList.flatMap(p=>p.items.filter(v=>v.type===4).map(v=>fonts[v.font])));
 async function embedCss(pageList){
   const used=usedFonts(pageList);
   return (await Promise.all(faces.filter(([,,f])=>used.has(f)).map(([n,w])=>fontCss(n,w)))).filter(Boolean).join('');
 }
 function object(type,x,y,w,h,fill,text='',font=0){
   return {type,x,y,w,h,fill,text,font,angle:0};
 }
 const coral='#fc562c',paper='#f7f0dd',dark='#19243a';
 function pages(){
   const a=object;
   return [
     {bg:paper,items:[
       a(0,435,176,262,262,coral),a(1,435,176,67,67,dark),
       a(4,148,48,222,14,dark,'0 1     /     V I Z U A L N I   I D',2),
       a(2,152,76,229,2,dark),a(4,150,167,241,91,dark,'Ritam',1),
       a(4,150,232,224,16,dark,'BIJENALE GRAFIKE'),
       a(4,153,314,230,14,dark,'Split    17. – 22. 6.',2)
     ]},
     {bg:dark,items:[
       a(4,142,46,213,15,paper,'0 2   /   Z N A K',2),
       a(0,300,182,193,193,paper),a(1,300,182,53,53,coral),
       a(4,300,313,176,22,paper,'R I T A M',1)
     ]}
   ];
 }
 const safe=t=>t.replace(/[<>&]/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;'})[x]);
 // embed: CSS s ugrađenim fontovima (vidi embedCss) ili '' za SVG koji se samo prikazuje u aplikaciji.
 function draw(page,c,focus=-1,fmt=0,embed=''){
   const b=board(fmt),[,,,mw,mh]=formats[fmt]||formats[0];
   const size=fmt===0?'width="1200" height="720"':mw?'width="'+mw+'mm" height="'+mh+'mm"':fmt===5?'width="1080" height="1080"':'width="1920" height="1080"';
   const css=typeof embed==='string'?embed:'';
   const parts=['<svg xmlns="http://www.w3.org/2000/svg" '+size+' viewBox="'+b.x+' '+b.y+' '+b.w+' '+b.h+'">'+(css?'<defs><style>'+css+'</style></defs>':'')+'<rect x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" fill="'+page.bg+'"/>'];
   if(c){c.save();c.fillStyle='#0c0f12';c.fillRect(0,0,600,360);c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();c.fillStyle=page.bg;c.fillRect(b.x,b.y,b.w,b.h);}
   page.items.forEach((v,j)=>{
     const {x,y,w,h,fill,angle,type,text,font}=v;
     parts.push('<g transform="translate('+x+' '+y+') rotate('+angle+')" fill="'+fill+'">');
     if(c){c.save();c.translate(x,y);c.rotate(angle*Math.PI/180);c.fillStyle=fill;}
     if(type===4){
       const face=fonts[font],size=Math.min(h,w/(Math.max(1,text.length)*.56));
       parts.push('<text text-anchor="middle" y="'+size*.34+'" font-size="'+size+'" font-weight="700" font-family="'+face+'">'+safe(text)+'</text>');
       if(c){c.textAlign='center';c.textBaseline='alphabetic';c.font='700 '+size+'px '+face;c.fillText(text,0,size*.34,w);}
     }else{
       // A rotational mark composed of twelve tapered, off-axis blades.
       const d=['M 0 -.49 Q .34 -.47 .18 -.12 L .06 -.07 Q .20 -.37 0 -.49 Z',
         'M -.5 0 A .5 .5 0 1 1 .5 0 A .5 .5 0 1 1 -.5 0 Z',
         'M -.5 -.5 H .5 V .5 H -.5 Z','M 0 -.5 L .5 .5 H -.5 Z','',
         'M -.5 .5 A .5 1 0 0 1 .5 .5 H .28 A .28 .56 0 0 0 -.28 .5 Z'][type];
       const path=c?new Path2D(d):null;
       if(c){c.save();c.scale(w,h);}
       for(let i=0;i<(type===0?12:1);i++){
         parts.push('<path transform="scale('+w+' '+h+') rotate('+i*30+')" d="'+d+'"/>');
         if(c){c.fill(path);c.rotate(Math.PI/6);}
       }
       if(c)c.restore();
     }
     parts.push('</g>');
     if(c){
       if(j===focus){
         c.lineWidth=1;c.strokeStyle='#3284f8';c.setLineDash([4,3]);c.strokeRect(-w/2-3,-h/2-3,w+6,h+6);
         for(const i of [-1,1])for(const k of [-1,1]){c.fillStyle='#3284f8';c.fillRect(i*(w/2+3)-3,k*(h/2+3)-3,6,6);}
       }
       c.restore();
     }
   });
   if(c)c.restore();
   if(c&&fmt&&focus!==-1){c.save();c.strokeStyle='#ffffff55';c.lineWidth=1;c.strokeRect(b.x+.5,b.y+.5,b.w-1,b.h-1);c.restore();}
   return parts.join('')+'</svg>';
 }
 // Ispis kroz pregled ispisa preglednika (Ispis > Spremi kao PDF): @page ima stvarnu veličinu papira bez margina, a svaka
 // stranica je jedan list u mjerilu 1:1. Papir bez mjere (kvadrat, 16:9) dobiva list 210 mm širine, a zadani 5:3 vodoravni A4.
 const sheets=[null,null,null,null,null,[210,210],[297,167]];
 function printCss(fmt=0){
   const f=formats[fmt]||formats[0],m=f[3]?[f[3],f[4]]:sheets[fmt]||null;
   return 'body{margin:0;background:#111}svg{display:block;width:100%;height:auto;margin:0 auto 15px;max-width:1200px}'
     +'@media print{@page{size:'+(m?m[0]+'mm '+m[1]+'mm':'landscape')+';margin:0}svg{'+(m?'width:'+m[0]+'mm;height:'+m[1]+'mm;':'')+'max-width:none;page-break-after:always;margin:0}svg:last-of-type{page-break-after:auto}}';
 }
 function local(v,x,y){
   const a=-v.angle*Math.PI/180,dx=x-v.x,dy=y-v.y;
   return [dx*Math.cos(a)-dy*Math.sin(a),dy*Math.cos(a)+dx*Math.sin(a)];
 }
 const graphic={
   initial:()=>({pages:pages(),page:0,sel:0,grid:false,cols:6,step:12,format:0}),
   valid:s=>!!s&&Array.isArray(s.pages)&&index(s.page,s.pages)&&Number.isInteger(s.sel)&&typeof s.grid==='boolean'&&(s.format===undefined||index(s.format,formats))&&Number.isInteger(s.cols)&&numeric(s.cols,2,12)&&numeric(s.step,6,36)&&s.pages.every(p=>p&&hex(p.bg)&&Array.isArray(p.items)&&p.items.every(v=>v&&index(v.type,types)&&hex(v.fill)&&index(v.font,fonts)&&label(v.text,120)&&numeric(v.x,0,600)&&numeric(v.y,0,360)&&numeric(v.w,1,650)&&numeric(v.h,1,390)&&numeric(v.angle,-180,180)))&&(s.sel===-1||index(s.sel,s.pages[s.page].items)),
   paint(c,s){
     draw(s.pages[s.page],c,live.has(c.canvas)?s.sel:-1,s.format||0);
     if(live.has(c.canvas)&&s.grid){
       c.save();c.strokeStyle='#3284f89a';c.lineWidth=.8;c.beginPath();
       for(let j=0;j<=s.cols;j++){const x=36+j*528/s.cols;c.moveTo(x,0);c.lineTo(x,360);}
       c.stroke();c.strokeStyle='#3284f84f';c.beginPath();
       for(let i=0;i<=360;i+=s.step){c.moveTo(0,i);c.lineTo(600,i);}
       c.stroke();c.restore();
     }
   },
   mount(api){
     const s=api.state,{canvas,commit,paint}=api,ui=tools(api),{button,select,input,row,bar,control}=ui;
     const page=()=>s.pages[s.page];
     const refresh=t=>{render();commit(t);};
     const grid=button(bar,'Mreža',()=>{s.grid=!s.grid;refresh('Tipografska mreža');});
     const out=(data,type,name)=>download(new Blob([data],{type}),name);
     button(bar,'Izvezi SVG',()=>Studiji.exportState('graphic',s));
     button(bar,'Sve stranice',async()=>{
       const html=exportHtml12('Grafički rad',printCss(s.format||0),(css=>s.pages.map((p,i)=>draw(p,null,-1,s.format||0,i?'':css)).join(''))(await embedCss(s.pages)));
       out(html,'text/html;charset=utf-8','Graficki-rad.html');
     });
     let shape={type:0};
     function render(){
       control.replaceChildren();grid.setAttribute('aria-pressed',String(s.grid));
       const p=page(),arr=p.items,sel=arr[s.sel];
       const a=row();
       s.format??=0;select('Format papira',s,'format',formats.map(f=>f[0]),()=>{},a);
       select('Stranica',s,'page',s.pages.map((_,j)=>(j+1)+' / '+s.pages.length),()=>{s.sel=-1;render();},a);
       input('Papir','color',p,'bg',a);
       const b=row();
       for(const [t,fn] of [
         ['Nova',()=>{s.page=s.pages.push({bg:p.bg,items:[]})-1;}],
         ['Kopija',()=>{s.page=s.pages.push(structuredClone(p))-1;}],
         ['Ukloni stranicu',()=>{s.pages.splice(s.page,1);s.page=Math.min(s.page,s.pages.length-1);}]
       ])button(b,t,()=>{fn();s.sel=-1;refresh(t+' · stranica');}).disabled=t.startsWith('Ukloni')&&s.pages.length===1;
       if(s.grid){
         const g=row();input('Stupci','range',s,'cols',g,{min:2,max:12});input('Prored','range',s,'step',g,{min:6,max:36});
         el('small','Pomak se veže uz stupce i linije mreže. Vodilice ostaju izvan izvoza.',control);
       }
       const add=row();const next=select('Oblik',shape,'type',types,()=>{},add);next.onchange=()=>shape.type=next.selectedIndex;
       button(add,'Dodaj',()=>{
         const t=shape.type;
         s.sel=arr.push(object(t,300,180,t===4?210:105,t===4?38:105,p.bg===coral?dark:coral,t===4?'Naslov':''))-1;
         refresh('Dodaj · '+types[t]);
       });
       if(arr.length){
         const which={id:s.sel+1};
         select('Objekt',which,'id',['Bez odabira',...arr.map((v,i)=>(i+1)+' · '+(v.text||types[v.type]))],()=>{s.sel=which.id-1;render();});
       }
       if(!sel)return;
       if(sel.type===4){
         input('Tekst','text',sel,'text',control,{maxLength:120});
         select('Pismo',sel,'font',['Arial','Georgia','Jednaka širina','DM Sans (ugrađen)','Literata (ugrađen)']);
       }
       const look=row();
       input('Boja','color',sel,'fill',look);
       input('Kut','range',sel,'angle',look,{min:-180,max:180});
       const dim=row();
       input('Širina','range',sel,'w',dim,{min:1,max:650});
       input(sel.type===4?'Veličina':'Visina','range',sel,'h',dim,{min:1,max:390});
       const actions=row();
       button(actions,'Kopiraj',()=>{
         s.sel=arr.push({...sel,x:clamp(sel.x+18,0,600),y:clamp(sel.y+18,0,360)})-1;refresh('Kopija objekta');
       });
       button(actions,'Ispred',()=>{arr.splice(s.sel,1);s.sel=arr.push(sel)-1;refresh('Na vrh');}).disabled=s.sel===arr.length-1;
       button(actions,'Iza',()=>{arr.splice(s.sel,1);arr.unshift(sel);s.sel=0;refresh('Na dno');}).disabled=s.sel===0;
       button(actions,'Ukloni',()=>{arr.splice(s.sel,1);s.sel=-1;refresh('Ukloni objekt');});
     }
     let drag,was;
     ui.touch(([x,y])=>{
       const arr=page().items,v=arr[s.sel];
       drag=null;was=s.sel;
       if(v){
         const [u,w]=local(v,x,y);
         if(Math.abs(Math.abs(u)-v.w/2-3)<8&&Math.abs(Math.abs(w)-v.h/2-3)<8){drag={scale:true,o:v,at:{w:v.w,h:v.h}};return;}
       }
       s.sel=arr.findLastIndex(o=>{const [u,w]=local(o,x,y);return Math.abs(u)<=o.w/2+3&&Math.abs(w)<=o.h/2+3;});
       const n=arr[s.sel];render();paint();
       if(!n)return false;
       drag={dx:n.x-x,dy:n.y-y,o:n,at:{x:n.x,y:n.y}};
     },([x,y])=>{
       const v=page().items[s.sel];if(!v)return;
       if(drag.scale){
         const [u,w]=local(v,x,y);
         v.w=clamp(Math.round(Math.abs(u)*2-6),1,650);v.h=clamp(Math.round(Math.abs(w)*2-6),1,390);
       }else{
         const step=528/s.cols,u=x+drag.dx,w=y+drag.dy;
         v.x=clamp(round(s.grid?36+Math.round((u-36)/step)*step:u),0,600);
         v.y=clamp(round(s.grid?Math.round(w/s.step)*s.step:w),0,360);
       }
       drag.moved=true;paint();
     },()=>{if(drag.moved)refresh(drag.scale?'Promjena veličine':'Pomak objekta');},pen=>{
       if(drag?.moved)Object.assign(drag.o,drag.at);
       if(pen.target===canvas&&s.sel!==was){s.sel=was;render();}paint();
     });
     render();
     return ui.clear;
   }
 };
 // Sinkrono kad nijedan ugrađeni font nije u upotrebi (zapisi sa sistemskim fontovima), inače tek kad su fontovi učitani.
 Studiji.exporter('graphic',s=>{
   const p=s.pages[s.page],save=css=>download(new Blob([draw(p,null,-1,s.format||0,css)],{type:'image/svg+xml'}),'Stranica-'+(s.page+1)+'.svg');
   if(!faces.some(([,,f])=>usedFonts([p]).has(f)))save('');else return embedCss([p]).then(save);
 });
 registerStudio10('graphic',graphic);
 if(typeof module!=='undefined')module.exports={graphic,art,board,formats,draw,embedCss,fontCss,printCss};
})();
