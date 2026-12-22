'use strict';
// A single immutable event index drives the transport, canvas, inspector and filters.
// Timestamps identify source records. Clip duration is editorial, with breaks condensed.
const ProjectReplay11=(()=>{
 const lanes=[
  ['Tekst','#87d5af','letters'],['Skica','#e3bf88','pen'],['Studiji','#9cbaf9','studios'],
  ['Platno','#c4acf3','board7'],['Uvoz','#e49588','open'],['Mentorstvo','#78cbd0','quote']
 ];
 const titles={add:'Dodavanje',move:'Pomak ili rotacija',drop:'Uklanjanje',undo:'Poništeno',redo:'Ponovljeno',edit:'Uređivanje',paste:'Lijepljenje',import:'Uvoz teksta',edition:'Obrana',feedback:'Komentar mentora',note:'Bilješka',reply:'Odgovor studenta',revision:'Dorada',resolve:'Riješeno',reopen:'Ponovno otvoreno',withdraw:'Povučen komentar'};
 const objects={line:'Rukopis',studio:'Model',image:'Slika',text:'Tekst'};
 function trace(d){
   const rows=[],sheets=new Map(),types=new Map(),keys=new Map();
   const add=(kind,lane,v,i,key,ms,at=v.at)=>rows.push({kind,lane,v,i,key,ms,at});
   (d.edits||[]).forEach((v,i)=>add('text',v.kind==='import'||v.wordVersion?4:0,v,i,'',v.kind==='import'||v.kind==='paste'?1050:86));
   const signature=s=>[s.at,s.sheet||1,s.tool,s.g,s.p.length,s.p[0][0],s.p[0][1],s.p.at(-1)[2]].join('/');
   function ink(s,i,audit){
     const key=signature(s),n=s.sheet||1;
     const group=s.media?'medium'+n:keys.get(key)||'ink'+i;
     if(!audit||!keys.has(key)){
       keys.set(key,group);
       if(!sheets.has(n))sheets.set(n,[]);
       sheets.get(n).push(s);
       add('ink',s.input==='import'?4:s.media?2:1,s,i,group,s.media?1380:Math.min(4500,Math.max(150,s.p.at(-1)[2])));
     }
     if(audit)add('audit',s.media?2:1,audit,i,group,540);
   }
   (d.strokes||[]).forEach((s,i)=>ink(s,i));
   (d.audit||[]).forEach((a,i)=>ink(a.s,(d.strokes||[]).length+i,a));
   (d.board||[]).forEach((v,i)=>{
      if(v.op==='add')types.set(v.id,v.item);
      const item=types.get(v.id);
      add('board',3,v,i,'object:'+v.id,Math.min(4500,Math.max(880,v.item?.points?.at(-1)?.[3]||0)));
      rows.at(-1).item=item;
   });
   (d.links||[]).forEach((v,i)=>add('link',4,v,i,'file:'+v.name,1320));
   // Legacy presentations have no known creation time. Derive their frames only on a copy.
   const log={editions:d.editions||[],mentoring:[...(d.mentoring||[])]};
   if(log.editions.length&&typeof Mentor9!=='undefined'){
     Mentor9.adopt(log);
     Mentor9.filtered(log).forEach((v,i)=>{
       const q=Mentor9.issueFor(log,v),slide=Mentor9.lookup(log,v.edition)?.slides[v.slide];
       if(slide){add('mentor',5,v,i,'thread:'+(q?.id||v.edition),1810);Object.assign(rows.at(-1),{q,slide});}
     });
     (d.retakes||[]).forEach(r=>{
        const q=Mentor9.issueFor(log,r),slide=q&&Mentor9.lookup(log,q.edition)?.slides[q.slide];
        if(slide)r.steps.forEach((v,i)=>{add('retake',5,v,i,'thread:'+q.id,v.op==='text'?132:800);Object.assign(rows.at(-1),{q,slide,r});});
     });
   }
   rows.sort((a,b)=>(a.at??Infinity)-(b.at??Infinity));
   rows.forEach((r,order)=>{r.order=order;});
   const bySheet=new Map();
   for(const e of rows)if(e.kind==='ink'||e.kind==='audit'){
     const n=(e.v.s||e.v).sheet||1;
     if(!bySheet.has(n))bySheet.set(n,[]);
     bySheet.get(n).push(e);
   }
   return {rows,sheets,types,signature,bySheet};
 }
 function timeline(rows){
   const ends=new Float64Array(rows.length);
   let end=0;
   for(let i=0;i<rows.length;i++){end+=rows[i].ms;ends[i]=end;}
   function find(ms){
     let l=0,r=ends.length;
     while(l<r){const m=(l+r)>>>1;if(ends[m]<=ms)l=m+1;else r=m;}
     return Math.min(l,ends.length-1);
   }
   return {rows,ends,end,find,start:i=>i?ends[i-1]:0};
 }
 // Backward splice mapping keeps repeated paragraphs separate as earlier edits shift them.
 function ancestry(edits,index,start,end){
   const related=new Set();
   for(let i=index;i>=0;i--){
      const e=edits[i],after=e.pos+e.add.length,shift=e.del-e.add.length;
      if(after<=start){start+=shift;end+=shift;continue;}
      if(e.pos>=end)continue;
      related.add(i);
      if(e.pos<=start&&after>=end&&!e.del)break;
      start=Math.min(start,e.pos);
      end=Math.max(e.pos+e.del,end+shift);
   }
   return related;
 }
 function textCache(edits){
   let count=0,current='',bytes=0;
   const memo=new Map();
   return n=>{
     if(n<count||count+512<n){
       if(n<count){count=0;current='';}
       for(const [k,s] of memo)if(k<=n&&k>count){count=k;current=s;}
     }
     while(count<n){
        current=Draft.apply(current,edits[count++]);
        if(count%512===0&&!memo.has(count)){
          memo.set(count,current);bytes+=current.length;
          while(bytes>6000000){const k=memo.keys().next().value;bytes-=memo.get(k).length;memo.delete(k);}
        }
     }
     return current;
   };
 }
 function paragraphs(s,at){
   const re=/<\/(?:h[123]|p|div|li|blockquote|tr)>|<br>/g;
   const list=[];let pos=0,active=-1;
   function add(end){
     const start=pos;pos=end;
     const text=Versions.bodyText(s.slice(start,end));
     if(!text)return;
     if(active<0&&end>at)active=list.length;
     list.push({start,end,text});
   }
   for(const m of s.matchAll(re))add(m.index+m[0].length);
   add(s.length);
   return {list,active:active<0?list.length-1:active};
 }
 function sheetAt(data,row){
   const n=(row.v.s||row.v).sheet||1;
   const items=new Map();
   const refs=new Map();
   for(const e of data.bySheet.get(n)||[]){
     if(e.order>row.order)break;
     if(e.kind==='ink'){items.set(e.v,true);refs.set(data.signature(e.v),e.v);}
     if(e.kind==='audit'&&(e.v.s.sheet||1)===n){
       const key=data.signature(e.v.s);
       if(refs.has(key))items.set(refs.get(key),e.v.kind==='redo');
     }
   }
   return [...items.keys()].filter(s=>items.get(s));
 }
 function nearest(strokes,x,y,margin){
   let selected=null,dist=Infinity;
   for(let i=strokes.length-1;i>=0;i--){
     const s=strokes[i];if(s.media||s.tool==='eraser')continue;
     for(let j=0;j<s.p.length;j++){
       const a=s.p[Math.max(0,j-1)],b=s.p[j],dx=b[0]-a[0],dy=b[1]-a[1];
       const k=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
       const gap=Math.max(0,Math.hypot(x-a[0]-dx*k,y-a[1]-dy*k)-s.w/2);
       if(gap<=margin&&gap<dist){dist=gap;selected=s;if(!gap)return selected;}
     }
   }
   return selected;
 }
 function objectType(item){
   return item?.formula?'Formula':item?.link?'Veza':objects[item?.kind]||'Objekt';
 }
 function objectHistory(rows,key){
   const match=rows.filter(r=>r.key===key);
   return match[0]?.kind==='board'?match.sort((a,b)=>a.i-b.i):match;
 }
 function objectIndex(rows){
   const groups=new Map();
   for(const e of rows){
     if(e.kind!=='board')continue;
     if(!groups.has(e.key))groups.set(e.key,{key:e.key,steps:0,last:e});
     const group=groups.get(e.key);
     group.steps++;
     // Board.visible replays the source sequence even if the device clock changed.
     if(e.i>group.last.i)group.last=e;
   }
   return Array.from(groups.values(),({key,steps,last},i)=>{
     const sample=last.item?.text?.trim().replace(/\s+/g,' ').slice(0,40);
     const name=(i+1)+'. '+objectType(last.item)+(sample?' · '+sample:'');
     return {key,name,steps,removed:last.v.op==='drop'};
   });
 }
 function label(e){
   const v=e.v,s=v.s||v;
   if(e.kind==='text')return v.wordVersion?'Verzija iz Worda':titles[v.kind]||(v.del&&!v.add?'Brisanje teksta':'Pisanje teksta');
   if(e.kind==='board')return (v.op==='add'&&!v.history&&v.item.ai?Board.originText(v.item.ai):titles[v.history||v.op]||'Promjena')+' · '+objectType(e.item);
   if(e.kind==='link')return 'Otisak datoteke';
   if(e.kind==='mentor')return titles[v.kind];
   if(e.kind==='retake')return titles[v.op]||'Dorada faze';
   if(e.kind==='audit')return titles[v.kind];
   if(s.media)return s.media.label||({image:'Slika',model:'3D model'}[s.media.kind]||'Prikaz studija');
   return ({wall:'Zid',door:'Vrata',room:'Prostorija',line:'Pravac',axis:'Os',rect:'Pravokutnik',measure:'Kota',circle:'Kružnica'}[s.g]||{pen:'Potez olovkom',marker:'Marker',eraser:'Brisanje'}[s.tool]||'Potez');
 }
 function fork(d,row){
   const data=trace(d),out={body:'',edits:[],strokes:[]},visible=new Map();
   for(const k of ['studio','ratio','project'])if(d[k]!==undefined)out[k]=d[k];
   if(row!=null){
     const n=typeof row==='number'?row:row.order;
     if(!Number.isInteger(n)||!data.rows[n])throw Error('Replay step');
     let text=-1,board=-1;
     const refs=new Map();
     for(const e of data.rows){
       if(e.order>n)break;
       if(e.kind==='ink'){
         visible.set(e.v,true);
         if(d.audit?.length)refs.set(data.signature(e.v),e.v);
       }
       if(e.kind==='audit'){
         const s=refs.get(data.signature(e.v.s));
         if(s)visible.set(s,e.v.kind==='redo');
         (out.audit??=[]).push(e.v);
       }
       if(e.kind==='link')(out.links??=[]).push(e.v);
       if(e.kind==='board')board=Math.max(board,e.i);
       if(e.kind==='text')text=Math.max(text,e.i);
     }
     out.strokes=[...visible].filter(([,live])=>live).map(([s])=>s);
     if(text>=0){
       out.edits=d.edits.slice(0,text+1);
       out.body=out.edits.reduce((body,e)=>Draft.apply(body,e),'');
       Draft.safe(out.body);
     }
     if(board>=0){
       out.board=d.board.slice(0,board+1);
       if(d.bookmarks)out.bookmarks=d.bookmarks.filter(m=>m.at<=board+1);
     }
   }
   if(d.pages)out.pages=Papers.ids(out);
   return structuredClone(out);
 }
 return {fork,trace,timeline,textCache,ancestry,paragraphs,nearest,sheetAt,lanes,label,objectIndex,objectHistory};
})();
if(typeof module!=='undefined')module.exports=ProjectReplay11;
let replayCleanup11=null;
function stopReplay11(){replayCleanup11?.();replayCleanup11=null;}

async function replay11(d=doc,options={}){
 const area=modal('Reprodukcija projekta','replay11');
 const R=ProjectReplay11,data=R.trace(d),all=data.rows;
 const active=()=>dialog.open&&dialog.dataset.page==='replay11'&&area.isConnected&&top.isConnected;
 const top=el('div','',area,'rTop11');
 function button(host,label,glyph,fn,c=''){
   const b=btn('',fn,'rBtn11 '+c,host);b.setAttribute('aria-label',label);b.title=label;
   if(glyph)b.append(iconEl(glyph));
   el('span',label,b);return b;
 }
 const name=el('div','',top,'rTitle11');
 el('strong',d.name,name);el('small',d.demo11||d.demo9?'Ogledni rad · simulirano vrijeme':'Privatna povijest',name);
 const nav=el('div','',top,'rButtons11');
 button(nav,'Projekt','book',()=>project11(d));
 button(nav,'Varijante','copy',()=>tree11(d));
 button(nav,'Dijeljenje','export',()=>share11(d));
 if(!all.length){el('p','U ovom projektu još nema zabilježenih izmjena.',area);return;}
 const display=el('div','',area,'rDisplay11'),view=el('div','',display,'rView11');
 const cap=el('div','',display,'rCaption11');
 const ctxInfo=el('div','',cap,'rInfo11'),category=el('strong','',ctxInfo),date=el('span','',ctxInfo);
 const headline=el('h3','',cap),detail=el('p','',cap),hint=el('small','',cap);
 const actions=el('div','',cap,'rButtons11');
 const isolate=button(actions,'Prati objekt','search',()=>{const r=current();if(r.key)choose(R.objectHistory(all,r.key),R.label(r));});
 const branch=button(actions,'Varijanta odavde','copy',()=>{pause();tree11(d,{row:current()});});
 const controls=el('div','',area,'rCtrl11');
 const prev=button(controls,'Prethodni događaj','back',()=>go(i-1),'rSymbol11');
 const play=button(controls,'Pokreni reprodukciju','play',()=>playing?pause():start(),'rPlay11 rSymbol11');
 const next=button(controls,'Sljedeći događaj','next',()=>go(i+1),'rSymbol11');
 const time=el('span','',controls,'rTime11');
 const slider=el('input','',controls);slider.type='range';slider.min=0;slider.step='any';slider.setAttribute('aria-label','Položaj u projektu');
 const end=el('span','',controls,'rTime11 rEnd11');
 const speed=button(controls,'1×','',()=>{rate=rate===1?2:rate===2?4:rate===4?8:rate===8?.5:1;speed.textContent=String(rate).replace('.',',')+'×';},'rRate11');
 speed.setAttribute('aria-label','Brzina reprodukcije');
 const deck=el('div','',area,'rDeck11'),rail=el('div','',deck,'rRail11');
 const filter=button(rail,'Sve','list',()=>choose(all,''),'rFilter11');
 const counter=el('span','',rail,'rCounter11');
 const explanation=el('small','Skraćeni razmaci · odaberi traku za izdvajanje',rail);
 const index=R.objectIndex(all),bookmarks=(d.bookmarks||[]).filter(m=>m.at>0);
 if(index.length||bookmarks.length){
   const marks=el('select','',rail,'rMarks11');
   marks.title='Objekti i oznake na platnu';marks.setAttribute('aria-label',marks.title);
   el('option',bookmarks.length?'Objekti i oznake':'Objekti',marks).value='';
   if(bookmarks.length){
     const group=el('optgroup','',marks);group.label='Oznake';
     for(const m of bookmarks)el('option',m.name,group).value=String(m.at);
   }
   for(const removed of [false,true]){
     const entries=index.filter(o=>o.removed===removed);
     if(!entries.length)continue;
     const group=el('optgroup','',marks);group.label=removed?'Uklonjeni objekti':'Objekti na platnu';
     for(const o of entries)el('option',o.name+' · Broj koraka '+o.steps,group).value=o.key;
   }
   marks.onchange=()=>{
     const value=marks.value;marks.value='';
     if(value.startsWith('object:'))return focus(value);
     const target=all.find(r=>r.kind==='board'&&r.i+1===+value);
     if(target){choose(all,'',target);first=false;}
   };
 }
 const less=button(rail,'Smanji vremensku crtu','minus7',()=>scale(.5),'rSymbol11');
 const factor=el('span','1×',rail,'rZoom11');
 const more=button(rail,'Povećaj vremensku crtu','plus',()=>scale(2),'rSymbol11');
 const tracks=el('div','',deck,'rTracks11'),names=el('div','',tracks,'rNames11'),plots=el('div','',tracks,'rPlots11');
 const ruler=el('div','',plots,'rRuler11');
 const needle=el('div','',plots,'rNeedle11');
 const boxes=[],available=new Set(all.map(r=>r.lane));
 const textAt=R.textCache(d.edits||[]),cache=new Map();
 let frame=0,playing=false,prior=0,rate=1,ms=0,i=0,line=R.timeline(all),scope='',zoom=1,origin=0,span=line.end;
 let hit=null,motion=null,first=true,lastRow=null,lastT=0;
 const current=()=>line.rows[i];
 const format=x=>{const t=Math.floor(x/1000);return (t>=3600?Math.floor(t/3600)+':':'')+String(Math.floor(t/60)%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};
 const stamp=x=>x==null?'Vrijeme nepoznato':new Date(x).toLocaleString('hr-HR',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 for(const [j,[title,tone,id]] of R.lanes.entries()){
   if(!available.has(j))continue;
   const label=button(names,title,id,()=>{
     const match=!!scope&&line.rows.every(r=>r.lane===j);
     choose(match?all:all.filter(r=>r.lane===j),match?'':title);
   },'rLane11');
   label.style.setProperty('--tone',tone);
   const cv=el('canvas','',plots,'rTrack11');
   cv.setAttribute('aria-label',title);cv.setAttribute('role','img');
   boxes.push({cv,label,j,title,tone});
 }
 function chart(){
   span=line.end/zoom;
   origin=Math.max(0,Math.min(line.end-span,ms-span*.43));
   less.disabled=zoom===1;more.disabled=zoom>=maxZoom();factor.textContent=zoom+'×';
   ruler.replaceChildren();
   const w=Math.max(1,plots.clientWidth),ticks=Math.max(2,Math.floor(w/115));
   for(let j=0;j<=ticks;j++){
      const n=origin+span*j/ticks;
      el('span',format(n)+(span/ticks<1000?','+Math.floor(n/100)%10:''),ruler);
   }
   for(const box of boxes){
     const cv=box.cv;
     cv.width=Math.max(1,w*2);cv.height=Math.max(2,cv.clientHeight*2);
     box.c=cv.getContext('2d');box.c.scale(2,2);
     box.last=-1;box.label.setAttribute('aria-pressed',String(line.rows!==all&&line.rows[0].lane===box.j&&line.rows.at(-1).lane===box.j));
   }
   const begin=line.find(origin),finish=line.find(origin+span);
   for(let j=begin;j<=finish;j++){
     const e=line.rows[j],box=boxes.find(b=>b.j===e.lane),c=box.c;
     const x=(line.start(j)-origin)*w/span,len=e.ms*w/span,h=box.cv.height/2;
     if(len<1&&box.last===Math.floor(x))continue;
     box.last=Math.floor(x);
     const width=Math.max(1,len-Math.min(len/6,2)),color=e.v.kind==='paste'||e.v.op==='drop'?'#f0998e':box.tone;
     c.fillStyle=color;c.globalAlpha=.52;c.beginPath();
     if(c.roundRect)c.roundRect(x,1,width,h-2,Math.min(5,width*.25));else c.rect(x,1,width,h-2);
     c.fill();
     if(width>=65){
       c.save();c.clip();c.globalAlpha=1;c.fillStyle='#fff';c.font='12px DM,sans-serif';c.textBaseline='middle';
       const text=fit(c,R.label(e),width-11);if(text)c.fillText(text,x+7,h/2);c.restore();
     }
   }
   for(const box of boxes){
     const seen=[...new Set(line.rows.slice(begin,finish+1).filter(e=>e.lane===box.j).map(e=>R.label(e)))];
     box.cv.setAttribute('aria-label',box.title+(seen.length?': '+seen.join(', '):''));
   }
 }
 // Natpis koji ne stane skraćuje se s trotočkom, po mogućnosti na granici riječi; puni naziv je u title i aria-label.
 function fit(c,text,max){
   if(c.measureText(text).width<=max)return text;
   let s=text;while(s&&c.measureText(s+'…').width>max)s=s.slice(0,-1);
   const space=s.lastIndexOf(' ');if(space>0&&s.length-space<5)s=s.slice(0,space);
   s=s.trimEnd();return s.length>1?s+'…':'';
 }
 function under(x,y){
   const r=plots.getBoundingClientRect(),box=boxes.find(b=>{const q=b.cv.getBoundingClientRect();return y>=q.top&&y<=q.bottom;});
   if(!box||!r.width)return null;
   const t=origin+(x-r.left)/r.width*span,j=line.find(t),e=line.rows[j];
   return e&&e.lane===box.j&&t>=line.start(j)&&t<=line.ends[j]?e:null;
 }
 const maxZoom=()=>Math.min(256,2**Math.max(0,Math.floor(Math.log2(line.end/900))));
 function scale(k){zoom=Math.max(1,Math.min(maxZoom(),zoom*k));chart();render();}
 function choose(rows,label,target=null){
   if(!rows.length)return;
   pause();const last=target||current();scope=label;line=R.timeline(rows);zoom=1;
   let index=rows.indexOf(last);if(index<0)index=0;
   filter.lastChild.textContent=scope?scope+' · Sve':'Sve';
   filter.title=scope?'Poništi odabir':'Sve trake';filter.setAttribute('aria-label',filter.title);
   filter.setAttribute('aria-pressed',String(!!scope));
   i=index;ms=line.ends[i];first=true;lastRow=null;
   chart();render(true);
 }
 function scrub(x){const r=plots.getBoundingClientRect();set(origin+Math.max(0,Math.min(1,(x-r.left)/r.width))*span);}
 let dragging=null;
 plots.onpointerdown=e=>{
   if(e.button!==0)return;
   dragging={id:e.pointerId,x:e.clientX};plots.setPointerCapture(e.pointerId);pause();first=false;scrub(e.clientX);
 };
 plots.onpointermove=e=>{
   if(dragging?.id===e.pointerId)return scrub(e.clientX);
   if(e.pointerType==='mouse'){const r=under(e.clientX,e.clientY),label=r?R.lanes[r.lane][0]+' · '+R.label(r):'';if(plots.title!==label)plots.title=label;}
 };
 plots.onpointerup=plots.onlostpointercapture=plots.onpointercancel=e=>{
   if(dragging?.id!==e.pointerId)return;
   const click=e.type==='pointerup'&&Math.abs(dragging.x-e.clientX)<5;dragging=null;
   if(click)go(i);
 };
 slider.oninput=()=>{pause();first=false;set(+slider.value);};
 function go(index){pause();first=false;i=Math.max(0,Math.min(line.rows.length-1,index));ms=line.ends[i];render(true);}
 function set(t){ms=Math.max(0,Math.min(line.end,t));i=line.find(ms);render();}
 function toggle(){
   play.replaceChildren(iconEl(playing?'pause':'play'));play.title=playing?'Pauziraj reprodukciju':'Pokreni reprodukciju';play.setAttribute('aria-label',play.title);
 }
 function pause(){playing=false;cancelAnimationFrame(frame);prior=0;toggle();}
 function tick(t){
   if(!playing||!active()){pause();return;}
   if(prior)set(ms+(t-prior)*rate);
   prior=t;
   if(ms>=line.end)pause();else frame=requestAnimationFrame(tick);
 }
 function start(){
   if(first||ms>=line.end)set(0);
   first=false;playing=true;toggle();frame=requestAnimationFrame(tick);
 }
 function render(force=false){
   const e=current(),p=Math.min(1,Math.max(0,(ms-line.start(i))/e.ms));
   if(!dragging&&(ms<origin||ms>origin+span))chart();
   needle.style.left=Math.max(0,Math.min(100,(ms-origin)*100/span))+'%';
   time.textContent=format(ms);end.textContent=format(line.end);
   slider.max=line.end;slider.value=ms;
   prev.disabled=i===0;next.disabled=i===line.rows.length-1;
   if(force||lastRow!==e){
     lastRow=e;motion=hit=null;
     counter.textContent=(i+1).toLocaleString('hr-HR')+' / '+line.rows.length.toLocaleString('hr-HR');
     category.textContent=R.lanes[e.lane][0];category.style.color=R.lanes[e.lane][1];
     date.textContent=stamp(e.at);headline.textContent=R.label(e);
     for(const box of boxes)box.label.classList.toggle('rLive11',e.lane===box.j);
     branch.hidden=!['board','ink','audit','text'].includes(e.kind);
     isolate.hidden=!e.key||!!scope&&line.rows.length===1;
     isolate.lastChild.textContent=e.kind==='mentor'||e.kind==='retake'?'Prati raspravu':'Prati objekt';
     isolate.title=isolate.lastChild.textContent;isolate.setAttribute('aria-label',isolate.title);
     hint.textContent='';detail.textContent='';view.replaceChildren();
     present(e);
     lastT=0;
   }
   if(motion&&(p===1||!playing||performance.now()-lastT>31)){motion(p);lastT=performance.now();}
 }
 function surface(){
   const cv=el('canvas','',view,'rSheet11');
   cv.width=1200;cv.height=684;
   const context=cv.getContext('2d');
   cv.onclick=e=>{
     if(!hit)return;
     const rect=cv.getBoundingClientRect(),scale=Math.min(rect.width/cv.width,rect.height/cv.height);
     hit((e.clientX-rect.left-rect.width/2)/scale,(e.clientY-rect.top-rect.height/2)/scale,12/scale);
   };
   return context;
 }
 function plane(c,b){
   const z=Math.min(c.canvas.width/Math.max(1,b.w+45),c.canvas.height/Math.max(1,b.h+45));
   c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);
   c.translate(c.canvas.width/2,c.canvas.height/2);c.scale(z,z);c.translate(-b.x,-b.y);return z;
 }
 function focus(id){
   const match=R.objectHistory(all,id);
   if(match.length)choose(match,R.label(match[0]),match[0]);
 }
 function present(e){
   const v=e.v;
   if(e.kind==='board'){
     const ctx=surface(),items=Board.visible(d.board,e.i+1);
     const before=v.op==='move'||v.op==='drop'?Board.visible(d.board,e.i,v.id).get(v.id):null;
     const bounds=Board.bounds(new Map([...items,...(before?[[null,before]]:[])]));
     const obj=items.get(v.id);
     detail.textContent=(e.item?.text||e.item?.pro&&fields[e.item.pro.mode]?.title||'Objekt na platnu')+' · Korak '+(e.i+1);
     hint.textContent='Odaberi objekt na platnu za prikaz njegove povijesti.';
     const paint=p=>{
       const z=plane(ctx,bounds);
       let part=null;
       if(before&&v.op==='move'){
         const item={...obj};for(const k of ['x','y','k','r'])item[k]=before[k]+p*(obj[k]-before[k]);
         items.set(v.id,item);
       }
       if(obj?.points)part={id:v.id,t:p*obj.points.at(-1)[3]};
       drawBoard(ctx,items,v.id,z,part);
       if(v.op==='drop'&&before){
         ctx.save();ctx.globalAlpha=.33;drawBoard(ctx,new Map([[v.id,before]]),null,z);
         ctx.translate(before.x,before.y);ctx.rotate(before.r);
         ctx.strokeStyle='#ff9085';ctx.lineWidth=2/z;ctx.setLineDash([6/z,5/z]);ctx.strokeRect(-before.w*before.k/2,-before.h*before.k/2,before.w*before.k,before.h*before.k);ctx.restore();
         hint.textContent='Isprekidani obris označava uklonjeni objekt.';
       }
       hit=(x,y,radius)=>{
         const id=Board.hit(items,x/z+bounds.x,y/z+bounds.y,radius/z);if(id)focus('object:'+id);
       };
     };
     if(obj?.points||before&&v.op==='move')motion=paint;else paint(1);
   }else if(e.kind==='ink'||e.kind==='audit'){
     const s=v.s||v,n=s.sheet||1,items=R.sheetAt(data,e),c=surface();
     const strokes=data.sheets.get(n)||items;
     if(!cache.has(n)){
       let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
       for(const q of strokes)for(const p of q.p){x0=Math.min(x0,p[0]-q.w);x1=Math.max(x1,p[0]+q.w);y0=Math.min(y0,p[1]-q.w);y1=Math.max(y1,p[1]+q.w);}
       cache.set(n,{x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0});
     }
     const b=cache.get(n),z=plane(c,b);
     detail.textContent=(s.media?.mode?fields[s.media.mode]?.title:instrumentNames[s.g]||'Skica')+' · List '+n;
     hint.textContent=s.media?'Odaberi prikaz za praćenje promjena modela.':'Odaberi potez na crtežu kako bi pronašao njegov nastanak.';
     hit=(x,y,radius)=>{
       const q=R.nearest(items,x/z+b.x,y/z+b.y,radius/z);
       if(q){const a=all.find(r=>r.kind==='ink'&&r.v===q);if(a)focus(a.key);}
       else if(items.some(s=>s.media))focus('medium'+n);
     };
     if(s.media||e.kind==='audit')Ink.compose(c,items,palette[0]);
     else{
       const prior=document.createElement('canvas');prior.width=c.canvas.width;prior.height=c.canvas.height;
       const ctx=prior.getContext('2d');plane(ctx,b);Ink.compose(ctx,items.filter(a=>a!==s),palette[0]);
       motion=p=>{
         const part=Ink.tipAt(s,s.p.at(-1)[2]*p);
         c.save();c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);c.drawImage(prior,0,0);c.restore();
         if(s.layer!==undefined){plane(c,b);Ink.compose(c,items.map(q=>q!==s?q:{...s,p:p===1?s.p:[...s.p.slice(0,part.idx),part.tip]}),palette[0]);}
         else Ink.paint(c,s,palette[0],p*s.p.at(-1)[2]);
         if(p<1||scope&&line.rows.length===1){
           c.beginPath();c.arc(part.tip[0],part.tip[1],7/z,0,Math.PI*2);c.fillStyle='#f9d895';c.fill();
         }
       };
     }
   }else if(e.kind==='text'){
     const body=textAt(e.i+1),offset=Math.max(0,v.pos-8000),limit=Math.min(body.length,v.pos+8000);
     const {list,active}=R.paragraphs(body.slice(offset,limit),v.pos-offset);
     const paper=el('div','',view,'rPaper11');
     const start=Math.max(0,active-3);
     for(let j=start;j<Math.min(list.length,active+4);j++){
       const q=list[j],b=btn(q.text,()=>{
         const set=R.ancestry(d.edits,e.i,offset+q.start,offset+q.end);
         choose(all.filter(r=>r.kind==='text'&&set.has(r.i)),'Odlomak');
       },'rParagraph11',paper);
       if(j===active){
         b.setAttribute('aria-current','true');
         paper.scrollTop=b.offsetTop-paper.offsetTop-Math.max(0,(paper.clientHeight-b.offsetHeight)/2);
       }
     }
     if(!list.length)el('p','Prazan tekst',paper);
     detail.textContent='Tekst · izmjena '+(e.i+1)+' od '+d.edits.length;
     hint.textContent='Dodirni odlomak za pregled izmjena do ovog trenutka.';
   }else if(e.kind==='link'){
     const card=el('div','',view,'rPaper11');card.append(iconEl('file'));
     el('h3',v.name,card);el('small','SHA-256',card);el('code',v.sha256,card);
     detail.textContent=v.size.toLocaleString('hr-HR')+' B';
     hint.textContent='Zabilježen je otisak datoteke. Njezin sadržaj nije spremljen u ovom događaju.';
   }else{
     const s=e.slide;
     let frame=s;
     if(e.r)frame=Revise10.frame(s,e.r,e.i+1);
     detail.textContent=v.text||e.q?.text||s.label;
     hint.textContent=s.label+' · odabrana faza obrane';
     if(s.png&&v.op!=='text'){
       if(e.r){
         const c=surface(),image=new Image();
         image.onload=()=>{
           const z=Math.min(1200/image.width,684/image.height);c.canvas.width=Math.round(image.width*z);c.canvas.height=Math.round(image.height*z);
           c.drawImage(image,0,0,c.canvas.width,c.canvas.height);for(const a of frame.strokes)Revise10.paint(c,a);
         };image.src=s.png;
       }else{const img=el('img','',view,'rSheet11');img.src=s.png;img.alt=s.label;}
     }else el('div',frame.text||s.label,view,'rPaper11');
   }
 }
 const resize=new ResizeObserver(()=>{if(active())chart();});
 const visibility=()=>{if(document.hidden)pause();};
 document.addEventListener('visibilitychange',visibility);
 replayCleanup11=()=>{cancelAnimationFrame(frame);resize.disconnect();document.removeEventListener('visibilitychange',visibility);};
 el('small','Pripremam prikaz…',view);
 try{await Promise.all([warmBoard(d.board||[]),Media.load({strokes:[...(d.strokes||[]),...(d.audit||[]).map(v=>v.s)]})]);}
 catch{if(active())explanation.textContent='Dio slika nije moguće prikazati.';}
 if(!active())return;
 resize.observe(plots);
 const target=options.objectId&&all.find(r=>r.key==='object:'+options.objectId);
 if(target)focus(target.key);
 // Bez konkretnog događaja reprodukcija se otvara na početku (prvi događaj, vrijeme 0).
 else{choose(all,'',all[0]);ms=0;render(true);}
}

