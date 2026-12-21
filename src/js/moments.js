'use strict';
// Times shown on the player can be compressed. Session boundaries always use original timestamps.
const Moments=(()=>{
 function ranges(line){
   const groups=[];let prior=null;
   for(const p of line.ordered||line.parts){
     const isText=!!p.s.e;
     if(!prior||p.s.phase||p.s.at-prior.when>=300000){
       prior={start:p.start,at:p.s.at,ink:0,edits:0,sheets:new Set()};groups.push(prior);
     }
     if(isText)prior.edits++;else{prior.ink++;if(p.s.media)prior.items=(prior.items||0)+1;prior.sheets.add(p.s.sheet||1);}
     prior.end=p.end;
     prior.when=p.s.at+p.end-p.start;
   }
   if(prior)prior.end=line.end;
   return groups;
 }
 function changed(a,b){
   const left=a.split(/(\s+)/),right=b.split(/(\s+)/);
   let from=0,last=0;
   while(from<left.length&&from<right.length&&left[from]===right[from])from++;
   while(last+from<left.length&&last+from<right.length&&left[left.length-1-last]===right[right.length-1-last])last++;
   return [left.slice(0,from).join(''),left.slice(from,left.length-last).join(''),right.slice(from,right.length-last).join(''),right.slice(right.length-last).join('')];
 }
 return {ranges,changed};
})();
if(typeof module!=='undefined')module.exports=Moments;
function syncJourney(){
 const possible=doc!==sample&&(timeline.end>0||doc.audit?.length||doc.links?.length)&&!solo;
 for(const id of ['journey','journeySmall']){
    $(id).disabled=!possible;$(id).title='Povijest i usporedba';
 }
 if(possible)$('trackTitle').textContent=clip?clip.label:'Povijest';
}
let clip=null;
function playRange(start,end,label){
 close();pause();seekTo(start);clip={start,end,label};play();
}
function journey(compare=false){
 if(doc===sample||solo)return;
 if(playing)pause();
 const groups=Moments.ranges(timeline);
 const demo=doc.edits?.[0]?.kind==='example';
 let selected=groups.findIndex(g=>review&&position<=g.end);
 if(selected<0)selected=groups.length-1;
 const phases={circuit:['Serijski spoj','Paralelni spoj','Promjena otpora'],music:['Motiv','Odgovor','Završetak'],graphic:['Tipografija','Ritam','Boja'],tech:['Obris i osi','Provrti','Kotiranje'],arch:['Vanjski i unutarnji zidovi','Vrata i prozori','Namještaj'],art:['Nebo i more','Otoci i odraz','Borovi i obala']};
 const names=groups.map((_,i)=>doc.edits?.[i]?.wordVersion?'Word · '+(i+1):i===0&&importedOrigin(doc)?'Uvoz datoteke':demo&&phases[doc.studio]?.[i]||'Sesija '+(i+1));
 const points=[{name:'Početak',t:0},...groups.map((g,i)=>({name:names[i],t:g.end}))];
 if(review&&position>0&&position<timeline.end&&!points.some(p=>p.t===position))points.push({name:'Pauza · '+displayTime(position),t:position});
 if(groups.length===1&&timeline.end>450&&!points.some(p=>p.t===Math.floor(timeline.end/2)))points.push({name:'Polovica',t:Math.floor(timeline.end/2)});
 points.sort((a,b)=>a.t-b.t);
 let b=points.length-1,a=review&&position>0&&position<timeline.end?points.findIndex(p=>p.t===position):b-1;
 if(a<0||a>=b)a=b-1;
 function screen(tab){
   const box=modal('Povijest bilješke','journey');dialog.scrollTop=0;
   btn('Reprodukcija cijelog projekta',()=>replay11(doc),'subbtn',box);
   const nav=el('div','',box,'shelfTabs');
   for(const [id,title] of [['list','Sesije'],['versions','Usporedi'],['trace','Tragovi']]){
     const item=btn(title,()=>screen(id),'tab',nav);
     item.setAttribute('aria-pressed',String(tab===id));
     if(!timeline.end&&id!=='trace')item.disabled=true;
     if(id==='list')el('span',String(groups.length),item);
   }
   if(tab==='trace'){
     const type=el('select','',box);type.setAttribute('aria-label','Vrsta promjene');
     for(const label of ['Sve promjene','Tekst','Crtež','Studio','Poništavanje','Datoteke']){
       const option=el('option',label,type);
     }
     const rows=el('div','',box,'log7');
     const feed=[];
     for(const p of timeline.ordered||timeline.parts){
       const s=p.s,e=s.e;
       const name=e?(e.kind==='undo'?'Poništena izmjena teksta':e.kind==='redo'?'Ponovljena izmjena teksta':e.kind==='paste'?'Lijepljenje':e.kind==='import'?'Uvoz':e.del&&!e.add?'Brisanje':'Tekst'):s.media?'Studio · '+(s.media.label||fields[s.media.mode||s.media.kind]?.title||s.media.kind):s.tool==='eraser'?'Gumica':'Potez · skica '+Papers.key(s);
       feed.push({cat:e?(['undo','redo'].includes(e.kind)?4:1):s.media?3:2,at:s.at,name,p});
     }
     for(const e of doc.audit||[])feed.push({cat:4,at:e.at,name:(e.kind==='undo'?'Poništeno':'Ponovljeno')+' · skica '+Papers.key(e.s),s:e.s});
     for(const q of doc.links||[])feed.push({cat:5,at:q.at,name:'Vanjska datoteka · '+q.name,q});
     feed.sort((a,b)=>b.at-a.at);
     const more=btn('Prikaži starije',()=>show(false),'minor',box);
     let count=0,filtered=feed;
     function show(reset){
       if(reset){rows.replaceChildren();count=0;filtered=feed.filter(q=>!type.selectedIndex||q.cat===type.selectedIndex);}
       for(const entry of filtered.slice(count,count+45)){
         const row=el('div','',rows,'trace7');
         const details=el('span','',row);
         el('strong',entry.name,details);el('small',new Date(entry.at).toLocaleString('hr-HR'),details);
         if(entry.p)btn('Prikaži',()=>{close();seekTo(entry.p.end);},'subbtn',row);
         if(entry.q)el('code',entry.q.sha256,details);
         if(entry.s)btn('Izdvoji',async()=>{
            const s=structuredClone(entry.s);if(s.media)await Media.prepare(s.media);
            makeCopy(doc.name.slice(0,46)+' · potez',{name:doc.name,strokes:[s],edits:[],body:'',studio:doc.studio},true);
         },'subbtn',row);
       }
       if(!filtered.length)el('small','Nema promjena ove vrste.',rows);
       count+=45;more.hidden=count>=filtered.length;
     }
     type.onchange=()=>show(true);show(true);return;
   }
   if(tab==='list'){
     const list=el('div','',box,'phaseList');
     for(const [i,g] of groups.entries()){
       const row=el('div','',list,'phaseRow'+(i===selected?' selected':''));
       const start=btn('',()=>playRange(g.start,g.end,'Sesija '+(i+1)),'startPart',row);
       start.replaceChildren(iconEl('play'));start.setAttribute('aria-label','Reproduciraj sesiju '+(i+1));
       const details=btn('',()=>{close();seekTo(g.end);},'phaseDetail',row);
       details.setAttribute('aria-label','Prikaži kraj sesije '+(i+1));
       el('strong',names[i],details);
       const meta=demo?displayTime(g.start)+' – '+displayTime(g.end):new Date(g.at).toLocaleString('hr-HR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
       el('small',[meta,g.ink>(g.items||0)?displayCount(g.ink-(g.items||0)):'',g.items?'Studio':'',g.edits?'Tekst':''].filter(Boolean).join(' · '),details);
       const diff=btn('',()=>{selected=i;b=points.findIndex(p=>p.t===g.end);a=points.findIndex(p=>p.t===(groups[i-1]?.end||0));screen('versions');},'phaseDiff',row);
       diff.replaceChildren(iconEl('split'));diff.title='Usporedi prije i poslije';diff.setAttribute('aria-label','Usporedi sesiju '+(i+1));
     }
     el('small',demo?'Primjer sa simuliranim vremenom. Dodirni naslov za kraj sesije ili ▶ za reprodukciju samo te sesije.':'Nova sesija počinje spremanjem faze ili nakon pet minuta bez izmjena. Vremena dolaze sa sata uređaja. Dodirni naslov za kraj sesije.',box);
   }else{
     const selectors=el('div','',box,'pair');
     const results=el('div','',box,'diffView');
     const actions=el('div','',box,'diffActions');
     const makeSelect=(caption,initial,allowed,update)=>{
       const label=el('label',caption,selectors);
       const selector=el('select','',label);
       for(const [i,p] of points.entries()){
         if(!allowed(i))continue;
         const o=el('option',p.name,selector);o.value=String(i);o.selected=i===initial;
       }
       selector.onchange=()=>{update(+selector.value);screen('versions');};
     };
     makeSelect('Prije',a,i=>i<points.length-1,i=>{a=i;if(a>=b)b=a+1;});
     makeSelect('Poslije',b,i=>i>0,i=>{b=i;if(b<=a)a=b-1;});
     for(const [j,label] of [...selectors.children].entries()){
       const current=points[j?b:a],other=points[j?a:b];
       const slider=el('input','',label);slider.type='range';slider.min=j?other.t+1:0;slider.max=j?timeline.end:other.t-1;slider.value=current.t;
       slider.setAttribute('aria-label',j?'Kasniji trenutak':'Raniji trenutak');
       const read=el('small',displayTime(current.t),label);
       slider.oninput=()=>read.textContent=displayTime(+slider.value);
       slider.onchange=()=>{
         const t=+slider.value;
         if(!points.some(p=>p.t===t))points.push({name:displayTime(t)+','+String(Math.round(t)%1000).padStart(3,'0'),t});
         points.sort((x,y)=>x.t-y.t);a=points.findIndex(p=>p.t===(j?other.t:t));b=points.findIndex(p=>p.t===(j?t:other.t));screen('versions');
       };
     }
     const left=Versions.at(doc,timeline,points[a].t),right=Versions.at(doc,timeline,points[b].t);
     const ids=Papers.ids(right).filter(n=>Papers.strokes(right,n).length);
     const changed=ids.filter(n=>{const x=Papers.strokes(left,n),y=Papers.strokes(right,n);return x.length!==y.length||x.at(-1)?.p.at(-1)?.[2]!==y.at(-1)?.p.at(-1)?.[2];});
     const labels=el('div','',results,'counts');
     for(const d of [left,right])el('span',countWords(Draft.words(Versions.bodyText(d.body)))+' · '+(d.strokes.some(s=>s.media)?'promjene '+d.strokes.length:displayCount(d.strokes.length)),labels);
     if(changed.length){
       const slide=el('div','',results,'wipe');
       const line=el('div','',results,'figureStep');
       function drawing(n){
         slide.replaceChildren();line.replaceChildren();
         const old=Papers.strokes(left,n),now=Papers.strokes(right,n);
         const back=sketchCanvas(now,0,1050,now),front=sketchCanvas(old,0,1050,now);
         slide.append(back,front);front.className='curtain';
         const bar=el('span','',slide,'handle');bar.replaceChildren(iconEl('split'));
         const r=el('input','',slide);r.type='range';r.min=0;r.max=100;r.value=43;
         r.setAttribute('aria-label','Udio ranije verzije skice '+n);
         r.oninput=()=>slide.style.setProperty('--pos',r.value+'%');r.oninput();
         if(changed.length===1)el('small','Povuci crtu za usporedbu skice '+n+'.',line);
         else for(const i of changed){
           const b=btn('Skica '+i,()=>drawing(i),'subbtn',line);b.setAttribute('aria-pressed',String(i===n));
         }
       }
       drawing(changed[0]);
     }
     const old=Versions.bodyText(left.body),now=Versions.bodyText(right.body);
     if(old!==now){
       const [p,d,i,s]=Moments.changed(old,now);
       const delta=el('div','',results,'wordDiff');
       el('span',(p.length>100?'…':'')+p.slice(-100),delta);
       if(d)el('del',d,delta);
       if(d&&i)el('span',' ',delta);
       if(i)el('ins',i,delta);
       if(s)el('span',s.slice(0,85)+(s.length>85?'…':''),delta);
     }else if(!changed.length)el('small','Isti tekst i potezi. Moguće su razlike u oblikovanju.',results);
     const playPart=btn('',()=>playRange(points[a].t,points[b].t,'Usporedba'),'primary',actions);
     playPart.replaceChildren(iconEl('play'),'Reproduciraj');
     const fork=btn('Kopiraj raniju',()=>{
       close();seekTo(points[a].t);
       makeCopy(doc.name.slice(0,45)+' · '+displayTime(position),left,true);
     },'copyPrior',actions);fork.disabled=!a;
   }
 }
 screen(!timeline.end?'trace':compare?'versions':'list');
}
if(typeof document!=='undefined'){
 $('journey').onclick=$('journeySmall').onclick=()=>journey();
}
