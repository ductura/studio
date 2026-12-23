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
   return only?live:linked(live);
 };
 // Podrijetlo iz AI alata (P-091): studentova izjava uz element. `prompt` nosi samo prvi element umetanja; dnevnik se samo dopunjuje, pa ostaje dostupan.
 // Naslov se mjeri u znakovima kao u CrtezZapis (emoji je jedan znak, a dvije jedinice UTF-16).
 function origin(o){
   if(!o||typeof o!=='object'||typeof o.id!=='string'||!o.id||o.id.length>120||typeof o.tool!=='string'||!o.tool||o.tool.length>60||!Number.isSafeInteger(o.at)||o.at<0||o.at>8.64e15||
     o.prompt!==undefined&&(typeof o.prompt!=='string'||o.prompt.length>12000)||o.title!==undefined&&(typeof o.title!=='string'||o.title.length>200||[...o.title].length>100)||
     Object.keys(o).some(k=>!['id','tool','at','prompt','title'].includes(k)))throw Error('origin');
   // Uvezeni naziv prolazi isto čišćenje kao upisani: nevidljivi i usmjerivački znakovi ne smiju sakriti ni preokrenuti izjavu.
   o.tool=toolName(o.tool)||'alat bez čitljivog naziva';
   if(o.title!==undefined&&!(o.title=plainLine(o.title)))delete o.title;
   return o;
 }
 const plainLine=t=>t.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u115f\u1160\u2800\u3164\uffa0]/gu,' ').replace(/\s+/g,' ').trim();
 // Naziv AI alata kako ga je student upisao; prazan tekst ako u njemu nema nijednog slova ni broja.
 const toolName=t=>{const s=plainLine(String(t||'')).slice(0,60).trim();return /[\p{L}\p{N}]/u.test(s)?s:'';};
 const originText=o=>'navedeno: iz AI alata · '+o.tool+' · '+new Date(o.at).toLocaleDateString('hr-HR');
 // Skupine vidljivih elemenata po umetanju: {origin, items}.
 function origins(items){
   const map=new Map();
   for(const [id,p] of items)if(p.ai){if(!map.has(p.ai.id))map.set(p.ai.id,{origin:p.ai,items:new Map()});map.get(p.ai.id).items.set(id,p);}
   return [...map.values()];
 }
 // Oznaka ispod svake skupine. Računa se iz elemenata, pa se ne može zasebno obrisati i ide u svaku sliku platna.
 const notes=items=>origins(items).map(g=>{const b=frame(g.items),text=originText(g.origin);return {text,x:b.x,y:b.y+b.h/2+26,w:Math.max(150,text.length*8.2),h:22};});
 // Upiti iz dnevnika po umetanju, u jednom prolazu.
 function promptMap(log){
   const map=new Map();
   for(const e of log||[]){const o=e.item?.ai;if(o?.prompt&&!map.has(o.id))map.set(o.id,o.prompt);}
   return map;
 }
 const promptOf=(log,id)=>promptMap(log).get(id)||'';
 // Zapis podrijetla za sliku, skicu ili paket: svaki uz upit koji je Studio složio.
 // `log` je dnevnik ili već izračunat promptMap (kad se zove za svaki crtež posebno).
 function withPrompt(log,items){
   const map=log instanceof Map?log:promptMap(log);
   return origins(items).map(({origin:o})=>{const prompt=o.prompt||map.get(o.id);return {...o,...(prompt?{prompt}:{})};});
 }
 // Podrijetlo svega na listu: potez, gumica ili nova slika povrh AI crteža ne uklanjaju izjavu.
 function sheetOrigins(strokes){
   const map=new Map();
   for(const s of strokes)for(const o of s.media?.ai||[])if(!map.get(o.id)?.prompt)map.set(o.id,o);
   return [...map.values()];
 }
 // Zapisi iz prikaza studija nose upit samo na prvom koraku; ovdje im se vraća iz platna ili skica istog rada.
 function fill(d,list){
   if(!list?.length)return null;
   const board=promptMap(d.board);
   return list.map(o=>{
     if(o.prompt)return o;
     const row=board.has(o.id)&&o.title?null:(d.strokes||[]).flatMap(s=>s.media?.ai||[]).find(q=>q.id===o.id&&q.prompt),prompt=row?.prompt||board.get(o.id),title=o.title||row?.title;
     return {...o,...(prompt?{prompt}:{}),...(title?{title}:{})};
   });
 }
 // Slika smije nositi najviše 40 zapisa (Media.validate); višak se spaja u zadnji.
 const fit=list=>list.length>40?[...list.slice(0,39),mergeOrigin(list.slice(39),list[39].id)]:list;
 // Upiti za AI alat u cijelom radu, i oni uz crteže koji su poslije uklonjeni: idu u svaku punu kopiju.
 function prompts(d){
   const ids=new Set(),stack=[d.board,d.strokes,d.audit,d.retakes].filter(Boolean);
   while(stack.length){
     const v=stack.pop();
     if(Array.isArray(v)){if(typeof v[0]!=='number')for(const q of v)if(q&&typeof q==='object')stack.push(q);continue;}
     for(const k of Object.keys(v)){
       const q=v[k];if(!q||typeof q!=='object'||k==='p'||k==='points'||k==='state')continue;
       if(k==='ai'){for(const o of [q].flat())if(o?.prompt)ids.add(o.id);}else stack.push(q);
     }
   }
   return ids.size;
 }
 const tell=(d,parent)=>{const n=prompts(d);if(n)el('p','Kopija sadrži i upite za AI alat (ukupno '+n+'), s nazivom alata i vremenom, i za crteže koje si poslije uklonio.',parent);};
 // Slika nastala od platna s više AI crteža nosi jednu izjavu sa svim alatima i upitima.
 function mergeOrigin(list,id){
   const pick=(k,sep,n)=>[...new Set(list.map(o=>o[k]).filter(Boolean))].join(sep).slice(0,n),prompt=pick('prompt','\n\n---\n\n',12000),title=pick('title',', ',100);
   return {id,tool:pick('tool',', ',60),at:list[0].at,...(prompt?{prompt}:{}),...(title?{title}:{})};
 }
 // Točka na rubu okvira prema (x, y).
 function rim(p,x,y){
   const a=Math.cos(p.r),b=Math.sin(p.r),dx=x-p.x,dy=y-p.y,u=Math.abs(dx*a+dy*b),v=Math.abs(dy*a-dx*b),hw=p.w*p.k/2,hh=p.h*p.k/2;
   const t=p.box==='diamond'?1/(u/hw+v/hh):Math.min(hw/u,hh/v);
   return t<1?[p.x+dx*t,p.y+dy*t]:[p.x,p.y];
 }
 // Veza prati svoja dva elementa. Ako su se oba pomaknula jednako, pomiče se s njima; inače postaje ravna crta od ruba do ruba.
 // Dnevnik se ne mijenja: novi položaj izračuna se pri svakom prikazu. Ulazna mapa ostaje netaknuta.
 function linked(live){
   let out=null;
   for(const [id,p] of live){
     if(!p.link)continue;
     const a=live.get(p.link.from),b=live.get(p.link.to);if(!a||!b)continue;
     const now=q=>[q.x,q.y,q.k,q.r,q.w,q.h],s=now(a),t=now(b),{a:s0,b:t0}=p.link,near=(m,n)=>Math.abs(m-n)<.01;
     if(s.every((v,i)=>near(v,s0[i]))&&t.every((v,i)=>near(v,t0[i])))continue;
     const link={...p.link,a:s,b:t},dx=s[0]-s0[0],dy=s[1]-s0[1];let next;
     if(near(t[0]-t0[0],dx)&&near(t[1]-t0[1],dy)&&[2,3,4,5].every(i=>near(s[i],s0[i])&&near(t[i],t0[i])))next={...p,x:p.x+dx,y:p.y+dy,link};
     else{
       const [q,z]=[rim(a,b.x,b.y),rim(b,a.x,a.y)],width=p.points[0][2]||1,line=pen([[...q,width,0],[...z,width,0]],p.color);
       next={...p,x:line.x,y:line.y,w:line.w,h:line.h,points:line.points,k:1,r:0,link};
       if(p.label)next.at=[0,0];
     }
     (out??=new Map(live)).set(id,next);
   }
   return out||live;
 }
 function inverse(log,e){
   return invert(visible(log).get(e.id),e);
 }
 function invert(old,e){
   if(!old)return {id:e.id,op:'drop'};
   if(e.op==='add')return {id:e.id,op:'add',item:old};
   if(e.op==='drop')return {id:e.id,op:'add',item:old};
   return {id:e.id,op:'move',item:{x:old.x,y:old.y,k:old.k,r:old.r}};
 }
 // A picture that may be read: PNG as always, or JPEG with its signature (FF D8 FF is "/9j/" in base64).
 // Nothing writes JPEG yet; readers come first, so that a later release can.
 const RASTER=/^data:image\/(png;base64,[A-Za-z0-9+/]+=*|jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*)$/;
 function check(list){
   if(!Array.isArray(list)||list.length>50000)throw Error('board');
   for(const e of list){
     if(!['add','drop','move'].includes(e?.op)||typeof e.id!=='string'||e.id.length>120||!Number.isSafeInteger(e.at)||e.at<0)throw Error('event');
     if(e.history!==undefined&&!['edit','undo','redo'].includes(e.history))throw Error('history');
     if(e.batch!==undefined&&(typeof e.batch!=='string'||e.batch.length>120))throw Error('batch');
     const p=e.item;if(e.op==='drop')continue;
     if(!p||![p.x,p.y,p.k,p.r].every(v=>Number.isFinite(v)&&Math.abs(v)<1e10)||p.k<=0||p.k>1000)throw Error('xy');
     if(e.op==='move'){if(Object.keys(p).some(x=>!['x','y','k','r'].includes(x)))throw Error('transform');continue;}
     if(!['text','line','image','studio'].includes(p.kind)||![p.w,p.h].every(x=>Number.isFinite(x)&&x>0&&x<1e8))throw Error('bounds');
     if(p.pro!==undefined&&(p.kind!=='studio'||!p.pro||typeof p.pro.mode!=='string'||!Pro10.valid(p.pro.mode,p.pro.state)))throw Error('studio');
     if(p.formula!==undefined&&(p.kind!=='text'||typeof p.formula!=='boolean'))throw Error('formula');
     if(p.ai!==undefined)origin(p.ai);
     if(p.box!==undefined&&(p.kind!=='text'||!['rect','round','diamond','slant','plain'].includes(p.box)))throw Error('box');
     if(p.lines!==undefined&&(p.box===undefined||!Array.isArray(p.lines)||p.lines.length>400||!p.lines.every(t=>typeof t==='string'&&t.length<=2000)))throw Error('lines');
     if(p.link!==undefined&&(p.kind!=='line'||![p.link?.from,p.link?.to].every(t=>typeof t==='string'&&t.length<=120)||![p.link.a,p.link.b].every(q=>Array.isArray(q)&&q.length===6&&q.every(Number.isFinite))))throw Error('link');
     if(p.label!==undefined&&(p.kind!=='line'||typeof p.label!=='string'||p.label.length>60||!Array.isArray(p.at)||p.at.length!==2||!p.at.every(Number.isFinite)))throw Error('label');
     if(p.src!==undefined&&!['image','studio'].includes(p.kind))throw Error('src');
     if(p.kind==='image'||p.kind==='studio'){if(typeof p.src!=='string'||p.src.length>16000000||!RASTER.test(p.src))throw Error('png');}
     if(p.kind==='text'&&(typeof p.text!=='string'||p.text.length>2000))throw Error('message');
     if(p.kind==='line'&&(!Array.isArray(p.points)||!p.points.length||p.points.length>120000||!p.points.every(q=>Array.isArray(q)&&q.length>=2&&q.every(Number.isFinite))))throw Error('points');
   }
 }
 // Pogođeni objekt pobjeđuje onaj koji je samo u blizini: na umanjenom platnu kraj veze je nekoliko piksela od sredine okvira.
 function hit(items,x,y,gap=5){
   let near='';
   for(const [id,p] of [...items].reverse()){
     const u=(x-p.x)/p.k,v=(y-p.y)/p.k,a=Math.cos(p.r),b=Math.sin(p.r),q=u*a+v*b,z=v*a-u*b;
     const over=Math.max(Math.abs(q)-p.w/2,Math.abs(z)-p.h/2);
     if(over>gap)continue;
     let direct=over<=0;
     // Izlomljena veza zauzima velik pravokutnik: pogađa se samo uz crtu, da ne prekrije ono što je unutar nje.
     if(p.link){
       const far=Math.min(...p.points.map((n,i)=>{const m=p.points[Math.max(0,i-1)],dx=n[0]-m[0],dy=n[1]-m[1],t=Math.max(0,Math.min(1,((q-m[0])*dx+(z-m[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(m[0]+dx*t-q,m[1]+dy*t-z);}));
       if(far>gap+4)continue;
       direct=far<=gap*.3;
     }
     if(direct)return id;
     near||=id;
   }
   return near;
 }

 // Okvir svih elemenata; uz elemente iz AI alata obuhvaća i oznaku ispod njih.
 function bounds(items){
   const b=frame(items);let any=false;
   for(const [,p] of items)if(p.ai){any=true;break;}
   if(!any)return b;
   let [x,y,u,v]=[b.x-b.w/2,b.y-b.h/2,b.x+b.w/2,b.y+b.h/2];
   for(const n of notes(items)){x=Math.min(x,n.x-n.w/2);u=Math.max(u,n.x+n.w/2);v=Math.max(v,n.y+n.h/2);}
   return {x:(x+u)/2,y:(y+v)/2,w:u-x,h:v-y};
 }
 function frame(items){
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
 return {RASTER,linked,origin,originText,origins,notes,promptOf,promptMap,toolName,sheetOrigins,fit,mergeOrigin,withPrompt,fill,prompts,tell,visible,inverse,hit,bounds,check,pen,history,around,formula,place,split};
})();
if(typeof module!=='undefined')module.exports=Board;
const imageCache7=new Map();
// Pictures that could not be decoded; only a view shows their place, everything else is told.
const brokenPictures=new Set();
async function warmBoard(list,view=false){
 for(const e of list)if(e.op==='add'&&['image','studio'].includes(e.item?.kind)&&e.item.src&&!imageCache7.has(e.item.src)){
   const img=new Image();img.src=e.item.src;
   try{await img.decode();if(img.width>2400||img.height>2400)throw Error('image');}
   catch(error){if(!view)throw error;brokenPictures.add(e.item.src);continue;}
   if(imageCache7.size>150){const current=new Set(list.map(e=>e.item?.src));for(const key of imageCache7.keys())if(!current.has(key))imageCache7.delete(key);}
   imageCache7.set(e.item.src,img);
 }
}
function drawBoard(c,items,focus,zoom,partial=null){
 for(const [id,p] of items){
   c.save();c.translate(p.x,p.y);c.rotate(p.r);c.scale(p.k,p.k);
   const x=-p.w/2,y=-p.h/2;
   if(p.box)drawBox(c,p,x,y);
   else if(p.kind==='text'){
     c.fillStyle=p.color||'#f1eee8';c.font=p.formula?'italic 24px Georgia, serif':'24px Georgia, serif';c.textBaseline='top';
     p.text.split('\n').forEach((line,i)=>c.fillText(line,x+5,y+5+i*30,p.w-10));
   }else if(p.kind==='line'){
     const pts=p.points;c.strokeStyle=c.fillStyle=p.color||'#f6f2e8';c.lineJoin=c.lineCap='round';
     c.beginPath();c.arc(pts[0][0],pts[0][1],1.6,0,Math.PI*2);c.fill();
     for(let i=1;i<pts.length;i++){
       const q=pts[i];if(partial&&partial.id===id&&q[3]>partial.t)break;
       c.beginPath();c.lineWidth=3.4*(q[2]||1);c.moveTo(...pts[i-1].slice(0,2));c.lineTo(q[0],q[1]);c.stroke();
     }
     if(p.arrow)drawTip(c,pts);
     if(p.label){
       c.font='17px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
       const t=c.measureText(p.label).width;c.fillStyle='#141617';c.fillRect(p.at[0]-t/2-5,p.at[1]-12,t+10,24);
       c.fillStyle='#f1eee8';c.fillText(p.label,p.at[0],p.at[1]);
     }
   }else if(imageCache7.has(p.src))c.drawImage(imageCache7.get(p.src),x,y,p.w,p.h);
   else if(brokenPictures.has(p.src)){
     c.fillStyle='#2a2d30';c.fillRect(x,y,p.w,p.h);c.fillStyle='#c9c4b8';c.textAlign='center';c.textBaseline='middle';
     c.font=Math.max(12,Math.min(24,p.w/14))+'px Georgia, serif';c.fillText('Slika se ne može prikazati',0,0,p.w-10);
   }
   if(focus===id){
     c.lineWidth=1.5/(p.k*zoom);c.strokeStyle='#e3c18b';c.strokeRect(x-4,y-4,p.w+8,p.h+8);
     c.fillStyle='#ffdc99';for(const a of [-1,1])for(const b of [-1,1]){c.beginPath();c.arc(a*(x-4),b*(y-4),4/(p.k*zoom),0,Math.PI*2);c.fill();}
     const arm=26/(p.k*zoom);
     c.beginPath();c.moveTo(0,y-4);c.lineTo(0,y-4-arm);c.stroke();
     c.beginPath();c.arc(0,y-4-arm,arm*.25,0,Math.PI*2);c.fill();
   }
   c.restore();
 }
 const notes=items.size?Board.notes(items):[];
 if(notes.length){
   c.save();c.font='15px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#c9c4b8';
   for(const n of notes)c.fillText(n.text,n.x,n.y,n.w);
   c.restore();
 }
}
// Okvir s tekstom iz AI crteža. Redci su izračunati pri umetanju; maxWidth čuva da tekst ne izađe ako uređaj ima drugi font.
function drawBox(c,p,x,y){
 const w=p.w,h=p.h,box=p.box;
 if(box!=='plain'){
   c.beginPath();
   if(box==='diamond'){c.moveTo(0,y);c.lineTo(-x,0);c.lineTo(0,-y);c.lineTo(x,0);c.closePath();}
   else if(box==='slant'){c.moveTo(x+17,y);c.lineTo(-x,y);c.lineTo(-x-17,-y);c.lineTo(x,-y);c.closePath();}
   else c.roundRect(x,y,w,h,box==='round'?Math.min(h/2,26):7);
   c.fillStyle='#1d2023';c.fill();c.lineWidth=2;c.strokeStyle=p.edge||'#8d99a6';c.stroke();
 }
 const lines=p.lines||p.text.split('\n');
 c.fillStyle=p.color||'#f1eee8';c.font=(box==='plain'?'600 ':'')+'20px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
 lines.forEach((t,i)=>c.fillText(t,0,(i-(lines.length-1)/2)*26+1,box==='diamond'?w*.62:w-(box==='slant'?44:16)));
}
function drawTip(c,pts){
 const z=pts.at(-1),q=pts.findLast(s=>Math.hypot(s[0]-z[0],s[1]-z[1])>1)||pts[0],a=Math.atan2(z[1]-q[1],z[0]-q[0]);
 c.beginPath();c.moveTo(z[0],z[1]);for(const s of [-1,1])c.lineTo(z[0]-12*Math.cos(a+s*.42),z[1]-12*Math.sin(a+s*.42));c.closePath();c.fill();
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
async function addProBoard10(d,canvas,mode,state,boardId='',told=null){
 const log=d.board||[],live=Board.visible(log),old=live.get(boardId);
 if(!Pro10.valid(mode,state))throw Error('studio');
 const pos=old||Board.place(live);
 const item={...boardItem(canvas,pos.x,pos.y,old?.w||480),k:old?.k||1,r:old?.r||0,pro:{mode,state:structuredClone(state)},...(old?.ai?{ai:old.ai}:told?.length?{ai:told.length>1?Board.mergeOrigin(told,told[0].id):told[0]}:{})};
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
