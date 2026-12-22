'use strict';
// A revision works on the exact slide seen by the reviewer. Nothing here
// changes that slide. Only the rendered result enters a new presentation.
const Revise10=(()=>{
 const point=x=>Number.isFinite(x)&&x>=0&&x<=1;
 const ink=['pen','mark','arrow','ring','line'];
 const colors=['#79dec1','#ff967f','#f3ce83','#91b8ff','#222836','#ffffff'];
 const uuid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
 const initial=(q)=>({issue:q.id,at:Date.now(),steps:[],answer:'',target:null});
 const find=(d,q,target=null)=>d.retakes?.find(x=>x.issue===q.id&&x.target===target);
 const slide=(d,q)=>Mentor9.lookup(d,q.edition).slides[q.slide];
 // A compact text splice makes replay and undo independent of DOM selection.
 function delta(from,to){
   let i=0,k=0;while(i<Math.min(from.length,to.length)&&from[i]===to[i])i++;
   while(k<Math.min(from.length,to.length)-i&&from[from.length-1-k]===to[to.length-1-k])k++;
   return {op:'text',i,n:from.length-i-k,s:to.slice(i,to.length-k),at:Date.now()};
 }
 function tree(r,count=r.steps.length){
   const keep=[],redo=[];
   for(let j=0;j<count;j++){
     const a=r.steps[j];
     if(a.op==='undo'){if(!keep.length)throw Error('undo');redo.push(keep.pop());}
     else if(a.op==='redo'){if(!redo.length)throw Error('redo');keep.push(redo.pop());}
     else{keep.push(a);redo.length=0;}
   }
   return {keep,redo};
 }
 function frame(origin,r,count=r.steps.length){
   const {keep,redo}=tree(r,count);
   let text=origin.text;const strokes=[];
   for(const a of keep){
     if(a.op==='clear')strokes.length=0;
     else if(a.op==='text'){
       if(a.i+a.n>text.length||text.length-a.n+a.s.length>20000)throw Error('splice');
       text=text.slice(0,a.i)+a.s+text.slice(a.i+a.n);
     }else strokes.push(a);
   }
   return {text,strokes,undo:keep.length>0,redo:redo.length>0,changed:(!!strokes.length||text!==origin.text)&&!!(text.trim()||origin.png)};
 }
 function valid(d){
   if(d.retakes===undefined)return;
   if(!Array.isArray(d.retakes))throw Error('retakes');
   const keys=new Set();
   for(const r of d.retakes){
     const q=Mentor9.issueFor(d,{issue:r?.issue});
     const key=JSON.stringify([r?.issue,r?.target]);
     if(!q||keys.has(key)||!Number.isSafeInteger(r.at)||r.at<0||typeof r.answer!=='string'||r.answer.length>2200||!Array.isArray(r.steps))throw Error('retake');
     keys.add(key);
     if(r.target!==null&&(!r.target||!d.mentoring.some(e=>e.kind==='revision'&&e.issue===q.id&&e.edition===r.target&&e.slide===q.slide)))throw Error('target');
     const source=slide(d,q);
     let length=source.text.length;const history=[],redo=[];
     for(const a of r.steps){
       if(!Number.isSafeInteger(a.at)||a.at<0||a.at>8.64e15)throw Error('at');
       if(a.op==='undo'||a.op==='redo'){
         const undo=a.op==='undo',from=undo?history:redo;
         if(!from.length)throw Error('history');
         (undo?redo:history).push(length);length=from.pop();continue;
       }
       history.push(length);redo.length=0;
       if(a.op==='text'){
         if(!Number.isInteger(a.i)||a.i<0||!Number.isInteger(a.n)||a.n<0||a.i+a.n>length||typeof a.s!=='string')throw Error('text');
         length+=a.s.length-a.n;if(length>20000)throw Error('text length');
       }else{
         if(!source.png)throw Error('picture');
         if(a.op==='clear')continue;
         if(!ink.includes(a.op)||!colors.includes(a.c)||![2,4,7].includes(a.w)||!Array.isArray(a.p)||!a.p.length)throw Error('stroke');
         let t=0;
         for(const p of a.p){
           if(!Array.isArray(p)||p.length!==3||!point(p[0])||!point(p[1])||!Number.isInteger(p[2])||p[2]<t||p[2]>86400000)throw Error('point');
           t=p[2];
         }
       }
     }
   }
 }
 function paint(ctx,a,progress=1){
   if(progress<=0||!a.p?.length)return;
   const {width:w,height:h}=ctx.canvas,k=Math.max(w,h)/930;
   const pts=a.p,t=progress*pts.at(-1)[2],x=pts[0][0]*w,y=pts[0][1]*h;
   let u=x,v=y;
   ctx.save();ctx.strokeStyle=a.c;ctx.fillStyle=a.c;ctx.lineWidth=k*a.w*(a.op==='mark'?4.5:1);
   ctx.lineJoin='round';ctx.lineCap='round';ctx.globalAlpha=a.op==='mark'?.38:1;ctx.beginPath();
   const free=a.op==='pen'||a.op==='mark';
   ctx.moveTo(x,y);
   for(let j=1;j<pts.length;j++){
     const p=pts[j],last=pts[j-1],s=p[2]<=t?1:Math.max(0,(t-last[2])/Math.max(1,p[2]-last[2]));
     u=(last[0]+(p[0]-last[0])*s)*w;v=(last[1]+(p[1]-last[1])*s)*h;
     if(free)ctx.lineTo(u,v);
     if(s<1)break;
   }
   if(pts.length===1||(!free&&Math.hypot(u-x,v-y)<k*1.5)){
     ctx.arc(x,y,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();
   }else{
     if(a.op==='ring'){ctx.beginPath();ctx.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,Math.PI*2);}
     if(a.op==='line'||a.op==='arrow')ctx.lineTo(u,v);
     if(a.op==='arrow'){
       const angle=Math.atan2(v-y,u-x),len=Math.min(Math.hypot(u-x,v-y)*.5,k*(12+a.w*2));
       for(const off of [-.57,.57]){ctx.moveTo(u,v);ctx.lineTo(u-len*Math.cos(angle+off),v-len*Math.sin(angle+off));}
     }
     ctx.stroke();
   }
   ctx.restore();
 }
 function attach(d,r){d.retakes??=[];if(!d.retakes.includes(r))d.retakes.push(r);}
 function edition(d,q,r,png){
   const origin=Mentor9.lookup(d,q.edition),f=frame(origin.slides[q.slide],r);
   if(!f.changed||r.target||r.issue!==q.id||Mentor9.state(d,q.id)==='withdraw')throw Error('change');
   const slides=origin.slides.slice();slides[q.slide]={...slides[q.slide],text:f.text,png:f.strokes.length?png:slides[q.slide].png};
   return Defense8.clean({id:uuid(),title:origin.title.slice(0,79)+' · Dorada '+(d.editions.length+1),slides});
 }
 function apply(d,q,r,v,resolve){
   // Prepare the linked events on a copy before making the change visible.
   if(r.target||r.issue!==q.id||v.id===q.edition||d.editions.some(s=>s.id===v.id))throw Error('commit');
   const copy={editions:d.editions.map(s=>({...s,comments:(s.comments||[]).map(c=>({...c}))})),mentoring:[...d.mentoring],retakes:[...(d.retakes||[]).filter(s=>s!==r),{...r,target:v.id}]};
   if(r.answer.trim())Mentor9.reply(copy,q.id,r.answer.trim());
   copy.editions.push(v);Mentor9.sync(copy,v,'created',Date.now());
   Mentor9.link(copy,q.id,v,q.slide);
   if(resolve&&Mentor9.state(copy,q.id)!=='resolve')Mentor9.toggle(copy,q.id);
   if(new Blob([JSON.stringify(Papers.pack({...d,...copy}))]).size>43500000)throw Error('size');
   Object.assign(d,copy);
 }
 return {colors,initial,find,slide,delta,frame,valid,paint,attach,edition,apply};
})();
if(typeof module!=='undefined')module.exports=Revise10;

let stopRevise10=null;
function example10(){
 const d=study(newDoc(false),'arch');d.name=uniqueTitle('Kuća na obali');d.demo9=true;
 const png=sketchCanvas(d.strokes,0,1500).toDataURL(),t=Date.UTC(2026,10,9,10,0);
 const v={id:crypto.randomUUID?.()||'skica-'+Date.now(),title:'Kuća na obali',slides:[{label:'Tlocrt prizemlja',text:'Od ulaza se kroz dnevni boravak izlazi na terasu. Radni stol nalazi se uz prozor.',png}],comments:[]};
 d.editions=[v];Mentor9.sync(d,v,'created',t);
 v.comments.push({id:'terasa',slide:0,text:'Označi put od ulaza do terase. Na kojem se mjestu prolaz sužava i kako bi ga oslobodio?',x:.512,y:.698,done:false});
 Mentor9.sync(d,v,'imported',t+61000);
 const q=d.mentoring.at(-1),r=Revise10.initial(q);r.at=t+79000;
 // The normalized route is aligned to the original architectural drawing.
 function stroke(op,c,w,pts,delay){
   const p=pts.map(([x,y],j)=>[x,y,Math.round(j/(pts.length-1)*680)]);
   r.steps.push({op,c:Revise10.colors[c],w,p,at:r.at+delay});
 }
 stroke('pen',0,4,[[.290,.847],[.290,.806],[.290,.722],[.292,.656],[.296,.615],[.301,.592],[.317,.573],[.334,.562],[.357,.555],[.407,.553],[.45,.553],[.468,.555],[.505,.561],[.542,.58],[.567,.6],[.585,.636],[.596,.674],[.598,.713]],0);
 stroke('arrow',0,4,[[.598,.713],[.603,.864]],1230);
 stroke('ring',1,4,[[.424,.597],[.591,.802]],2600);
 r.answer='Najuži dio je uz radni stol. Pomaknuo bih ga udesno kako bi izlaz na terasu ostao slobodan.';
 Revise10.attach(d,r);
 openRetake10(d,q,true);
}
async function openRetake10(d,q,example=false,previous=null){
 const origin=Revise10.slide(d,q),r=previous||Revise10.find(d,q)||Revise10.initial(q),readonly=!!previous;
 if(!readonly&&!example&&Kartice13.refuse(d))return;
 const area=modal(readonly?'Reprodukcija dorade':'Dorada uz komentar','rev10');
 const banner=el('div','',area,'revTop10');
 const back=()=>showMentor9(d,{topic:q.id,example});
 btn('Mentorstvo',back,'',banner);el('strong',d.name,banner);
 el('span',example?'Ogledni rad · simulirano vrijeme':'Privatna bilješka',banner);
 const work=el('div','',area,'revWork10'),side=el('div','',area,'revSide10');
 el('small',origin.label,side);
 el('h3',q.kind==='feedback'?'Komentar mentora':'Bilješka o radu',side);
 el('p',q.text,side,'revQuote10');
 const tools=el('div','',work,'revBar10'),holder=el('div','',work,'revPic10');
 const image=el('img','',holder),cv=el('canvas','',holder),ctx=cv.getContext('2d');
 const text=el('textarea','',work,'revText10');text.maxLength=20000;text.setAttribute('aria-label','Tekst faze');
 const controls=el('div','',work,'revPlay10');
 const reviewBar=el('div','',work,'revEdit10');
 const slider=el('input','',controls);slider.type='range';slider.min=0;slider.step=1;slider.setAttribute('aria-label','Tijek dorade');
 const counter=el('span','',controls);
 const limit=()=>r.steps.length;
 let pos=limit(),tone=0,mode='pen',width=4,drag=null,brush=null,working=true,raf=0,playing10=false,time=0;
 let editingText=!origin.png,dirty=false,timer=0,live=true,loaded=!origin.png;
 const answer=el('textarea','',side);answer.placeholder='Opiši promjenu…';answer.maxLength=2200;answer.value=r.answer;answer.readOnly=readonly;
 const answerTitle=el('label','Moj odgovor',side);answer.id='revAnswer10';answerTitle.htmlFor=answer.id;side.insertBefore(answerTitle,answer);
 const lab=el('label','',side);const resolve=el('input','',lab);resolve.type='checkbox';el('span','Označi komentar riješenim',lab);
 lab.hidden=readonly||Mentor9.state(d,q.id)==='resolve';
 const status=el('small','',side,'revStatus10');status.setAttribute('role','status');
 const save=btn(readonly?'Natrag na usporedbu':'Spremi i usporedi',readonly?back:saveAll,'go10',side);
 el('small',readonly?'Spremljena povijest dorade.':example?'Primjer ostaje privremen dok ga ne spremiš.':'Nacrt se sprema na uređaj. Izvorna faza ostaje sačuvana.',side);
 function persist(){
   if(readonly||example)return;
   Revise10.attach(d,r);dirty=true;clearTimeout(timer);timer=setTimeout(flush,320);
 }
 function flush(){clearTimeout(timer);if(dirty){dirty=false;storeDoc(d);}}
 answer.oninput=()=>{r.answer=answer.value;persist();};
 function iconButton(group,name,ic,go){
   const b=btn('',go,'',group);b.title=name;b.setAttribute('aria-label',name);if(ic)b.append(iconEl(ic));return b;
 }
 const pens=el('div','',tools,'revPens10'),tones=el('div','',tools,'revPens10');
 const tip=el('div','',tools,'revPens10');
 const toolButtons=[];
 for(const [op,title,id] of [['pen','Olovka','pen'],['mark','Marker','wash'],['arrow','Strelica','arrow10'],['line','Pravac','line'],['ring','Elipsa','circle']]){
   const b=iconButton(pens,title,id,()=>{mode=op;editingText=false;end();});toolButtons.push([b,op]);
 }
 for(const [i,c] of Revise10.colors.entries()){
   const b=iconButton(tones,['Zelena','Koraljna','Zlatna','Plava','Tamna','Bijela'][i],'',()=>{tone=i;editingText=false;end();});
   b.replaceChildren();b.style.setProperty('--sw',c);b.classList.add('dot10');
 }
 const changeWidth=btn('4',()=>{width=width===4?7:width===7?2:4;changeWidth.textContent=width+' px';},'',tip);changeWidth.textContent='4 px';changeWidth.setAttribute('aria-label','Debljina poteza');
 const typing=iconButton(tip,'Uredi tekst faze','letters',()=>{editingText=!editingText;end();if(editingText)text.focus();});
 const toggleText=btn('Tekst faze',()=>{editingText=!editingText;draw();},'',reviewBar);
 toggleText.hidden=!readonly||!origin.png;
 const undo=iconButton(tip,'Poništi promjenu','undo',()=>append({op:'undo'})),redo=iconButton(tip,'Ponovi promjenu','redo',()=>append({op:'redo'}));
 const reset=iconButton(tip,'Ukloni sve oznake','trash',()=>append({op:'clear'}));
 pens.hidden=tones.hidden=changeWidth.hidden=typing.hidden=reset.hidden=!origin.png;
 tools.hidden=readonly;
 const play=iconButton(controls,'Pokreni doradu','play',()=>playing10?stop():playAll());controls.prepend(play);
 const original=btn('Izvornik',()=>{stop();pos=0;draw();},'',reviewBar);
 const latest=btn('Dorada',end,'',reviewBar);
 const label=el('small','',reviewBar);
 const pin=el('i','',holder,'revPin10');pin.title='Mjesto komentara';pin.hidden=true;
 if(q.x!==null){pin.style.left=q.x*100+'%';pin.style.top=q.y*100+'%';}
 function draw(){
   const i=Math.floor(pos),part=pos-i,a=r.steps[i];
   const f=Revise10.frame(origin,r,i);
   working=pos===limit()&&!playing10&&!readonly;
   holder.hidden=editingText;text.hidden=!editingText;
   if(loaded&&origin.png){
     ctx.clearRect(0,0,cv.width,cv.height);for(const s of f.strokes)Revise10.paint(ctx,s);
     if(part&&a)Revise10.paint(ctx,a,part);
     if(brush)Revise10.paint(ctx,brush);
   }
   pin.hidden=q.x===null||pos!==0||!origin.png;
   if(text.value!==f.text)text.value=f.text;text.readOnly=!working;
   original.setAttribute('aria-pressed',String(pos===0));latest.setAttribute('aria-pressed',String(pos===limit()));
   for(const [b,op] of toolButtons)b.setAttribute('aria-pressed',String(!editingText&&mode===op));
   for(const [j,b] of [...tones.children].entries())b.setAttribute('aria-pressed',String(j===tone));
   typing.setAttribute('aria-pressed',String(editingText));
   if(!readonly)save.disabled=!working||!loaded||!f.changed||!!brush;
   undo.disabled=!working||!f.undo;redo.disabled=!working||!f.redo;reset.disabled=!working||!f.strokes.length;
   slider.max=limit()*1000;slider.value=pos*1000;slider.disabled=play.disabled=!limit();
   counter.textContent=Math.ceil(pos)+' / '+limit();
   const current=r.steps[Math.ceil(pos)-1];
   const action={text:'Tekst',pen:'Olovka',line:'Pravac',ring:'Elipsa',mark:'Marker',arrow:'Strelica',undo:'Poništeno',redo:'Ponovljeno',clear:'Uklonjene oznake'};
   label.textContent=current?action[current.op]+' · '+new Date(current.at).toLocaleTimeString('hr-HR'):'Izvorni prikaz';
 }
 function stop(){cancelAnimationFrame(raf);playing10=false;time=0;play.replaceChildren(iconEl('play'));play.setAttribute('aria-label',play.title='Pokreni doradu');draw();}
 function end(){pos=limit();stop();}
 function append(change){
   if(readonly)return;
   r.steps.push({at:Date.now(),...change});persist();end();
 }
 function tick(t){
   if(!live||!playing10)return;
   const a=r.steps[Math.floor(pos)];if(!a){end();return;}
   if(a.op==='text')editingText=true;else if(a.p)editingText=false;
   const duration=a.p?Math.max(500,Math.min(3500,a.p.at(-1)[2]+180)):a.op==='text'?140:620;
   if(time)pos=Math.min(Math.floor(pos)+1,pos+(t-time)/duration);time=t;
   if(pos>=limit()){end();return;}draw();raf=requestAnimationFrame(tick);
 }
 function playAll(){
   if(pos>=limit())pos=0;playing10=true;time=0;play.replaceChildren(iconEl('pause'));play.setAttribute('aria-label',play.title='Pauziraj doradu');raf=requestAnimationFrame(tick);
 }
 slider.oninput=()=>{pos=+slider.value/1000;stop();};
 text.oninput=()=>{const before=Revise10.frame(origin,r).text;if(text.value!==before)append(Revise10.delta(before,text.value));};
 function addPt(e){
   const a=cv.getBoundingClientRect(),p=brush.p;
   const f=n=>Math.max(0,Math.min(1,Math.round(n*100000)/100000));
   const next=[f((e.clientX-a.left)/a.width),f((e.clientY-a.top)/a.height),Math.max(p.at(-1)?.[2]||0,Math.round(e.timeStamp-drag.t))];
   if(p.length&&next[0]===p.at(-1)[0]&&next[1]===p.at(-1)[1])return;
   p.push(next);
 }
 cv.onpointerdown=e=>{
   if(!loaded||!working||drag||e.button!==0||!Ink.input.accept(e))return;
   e.preventDefault();cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,t:e.timeStamp};
   brush={op:mode,c:Revise10.colors[tone],w:width,p:[],at:Date.now()};addPt(e);draw();
 };
 cv.onpointermove=e=>{if(e.pointerId!==drag?.id)return;e.preventDefault();for(const m of Ink.samples(e))addPt(m);if(!drag.frame)drag.frame=requestAnimationFrame(()=>{if(drag)drag.frame=0;draw();});};
 cv.onpointerup=e=>{if(e.pointerId!==drag?.id)return;addPt(e);const s=brush;brush=drag=null;append(s);};
 cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===drag?.id){brush=drag=null;draw();}};
 function saveAll(){
   if(save.disabled)return;
   try{
     const f=Revise10.frame(origin,r);let png=origin.png;
     if(f.strokes.length){
       const out=document.createElement('canvas');out.width=cv.width;out.height=cv.height;
       const c=out.getContext('2d');c.drawImage(image,0,0,out.width,out.height);c.drawImage(cv,0,0);png=out.toDataURL();
     }
     const v=Revise10.edition(d,q,r,png);
     flush();Revise10.apply(d,q,r,v,resolve.checked);storeDoc(d);
     if(example)useDoc(d,'both');
     showMentor9(d,{topic:q.id,index:Mentor9.filtered(d,q.id).findIndex(e=>e.kind==='revision'&&e.edition===v.id)});
   }catch(e){status.textContent=e.message==='size'?'Nema mjesta za još jedno izdanje. Spremi kopiju.':'Provjeri sadržaj dorade pa pokušaj ponovno.';}
 }
 // Kao u studijima (Pro10): u pozadinu i pri ponovnom učitavanju upis ne čeka odgodu, a dok traje, pita se za ostanak.
 const hidden=()=>{if(document.hidden)flush();};
 const leaving=e=>{flush();if(pending.has(d.id)){e.preventDefault();e.returnValue='';}};
 stopRevise10=()=>{live=false;cancelAnimationFrame(raf);flush();window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',leaving);document.removeEventListener('visibilitychange',hidden);};
 window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',leaving);document.addEventListener('visibilitychange',hidden);
 draw();
 if(origin.png){
   try{
     image.src=origin.png;image.alt=origin.label;await image.decode();if(!live)return;
     const w=image.naturalWidth,h=image.naturalHeight,k=Math.min(1,2000/Math.max(w,h));
     cv.width=Math.round(k*w);cv.height=Math.round(k*h);holder.style.aspectRatio=w+'/'+h;
     holder.style.maxWidth='min(100%, '+w/h*58+'dvh)';loaded=true;draw();
   }catch{status.textContent='Ovu sliku nije moguće učitati.';}
 }
 if(readonly&&live)playAll();
}
