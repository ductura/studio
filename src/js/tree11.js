'use strict';
const Tree11=(()=>{
 const family=d=>d.family||d.id;
 function group(d,rows){
   const byId=new Map([[d.id,d]]);
   for(const p of rows)if(p&&!p.trashed&&!!p.demo11===!!d.demo11&&family(p)===family(d)&&!byId.has(p.id))byId.set(p.id,p);
   return [...byId.values()].sort((a,b)=>Number(b.id===family(d))-Number(a.id===family(d))||(a.lineage11?.at||0)-(b.lineage11?.at||0));
 }
 // Broken or circular imported links get a separate head. A shared family
 // on an old note does not by itself identify which version it came from.
 function outline(rows){
   const seen=new Set(),keys=new Set(rows.map(r=>r.id)),edges=new Map(),heads=[],result=[];
   for(const d of rows){
     const key=d.lineage11?.parent;
     if(!key||!keys.has(key)||d.id===key||d.id===family(d))heads.push(d);
     else{if(!edges.has(key))edges.set(key,[]);edges.get(key).push(d);}
   }
   for(const head of [...heads,...rows]){
     if(seen.has(head.id))continue;
     const todo=[{d:head,depth:0,parent:-1}];
     while(todo.length){
       const entry=todo.pop(),{d,depth}=entry;
       if(seen.has(d.id))continue;
       seen.add(d.id);
       const parent=result.push(entry)-1,children=edges.get(d.id)||[];
       for(let i=children.length-1;i>=0;i--)todo.push({d:children[i],parent,depth:depth+1});
     }
   }
   return result;
 }
 function choose(selected,k,p){
   const old=selected.indexOf(p);
   if(old!==-1)selected[old]=selected[k];
   selected[k]=p;
 }
 // Compare visible JSON data, ignoring property order and intervening undo events.
 function sameItem(a,b){
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(a);
   return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameItem(a[k],b[k]));
 }
 function boardDelta(base,current){
   let added=0,changed=0,removed=0;
   for(const [id,item] of current){
     if(!base.has(id))added++;
     else if(!sameItem(base.get(id),item))changed++;
   }
   for(const id of base.keys())if(!current.has(id))removed++;
   return {added,changed,removed};
 }
 function preferred(rows,p){
   const active=!p.preferred10,changed=[];
   for(const d of rows){
     const next=active&&d===p;
     if(!!d.preferred10===next)continue;
     if(next)d.preferred10=true;else delete d.preferred10;
     changed.push(d);
   }
   return changed;
 }
 function channels(rows){
   const sheets=new Set(),modes=new Map(),parts=[];
   if(rows.some(d=>d.board?.length))parts.push(['board','Platno']);
   for(const d of rows)for(const s of d.strokes){
     const key=Papers.key(s),m=s.media?.mode;sheets.add(key);
     if(m)modes.set(key,modes.has(key)&&modes.get(key)!==m?'':m);
   }
   for(const k of [...sheets].sort((a,b)=>a-b)){
     const m=modes.get(k);
     parts.push([String(k),m==='arch'?'3D · Arhitektura':m&&typeof name10==='function'?name10(m)+' · '+k:'Skica '+k]);
   }
   if(rows.some(d=>d.body))parts.push(['text','Tekst']);
   if(rows.some(d=>d.editions?.length))parts.push(['edition','Zadnja obrana']);
   return parts;
 }
 return {family,group,outline,choose,preferred,channels,boardDelta};
})();
if(typeof module!=='undefined')module.exports={Tree11,tree11};

function tree11(d=doc,mode=''){
 const root=modal('Razvoj ideja','tree11');
 const all=allNotes7().filter(n=>!n.demo11&&!n.trashed);
 if(!d||d===sample||d.trashed)d=all[0];
 if(!d){
   el('p','Za prvu varijantu otvori spremljeni projekt.',root);
   btn('Radni prostor',()=>home11(),'primary',root);
   return;
 }
 const list=Tree11.group(d,d.demo11?familyDemo11(d):all);
 const graph=Tree11.outline(list);
 const selected=[d,...list.filter(n=>n!==d)].slice(0,3);
 let focus=d,compare=mode==='compare'||(!mode&&list.length>=2),channel=mode?.part||'',step=null;
 const flag=(b,on)=>b.setAttribute('aria-pressed',String(!!on));
 const button=(parent,name,fn,cls='',glyph='')=>{
   const b=btn('',fn,cls,parent);if(glyph)b.append(iconEl(glyph));
   el('span',name,b);return b;
 };
 const starIcon=()=>{
   const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),path=document.createElementNS(NS,'path');
   svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
   path.setAttribute('d','m12 2.8 2.77 5.86 6.43.79-4.76 4.52 1.24 6.42L12 17.21l-5.68 3.18 1.24-6.42L2.8 9.45l6.43-.79Z');
   svg.append(path);return svg;
 };
 const top=el('div','',root,'trHead11');
 button(top,'Početna',()=>home11(),'trQuiet11','studios');
 const project=button(top,'Projekt',()=>project11(focus),'trQuiet11','book');
 project.title='Otvori pregled odabrane varijante';
 if(d.demo11)el('span','Ogledni primjer',top,'trDemo11');
 const tabs=el('div','',top,'trTabs11');
 const details=button(tabs,'Razvoj',()=>inspect(focus));
 const compareBtn=button(tabs,'Usporedi',()=>{
   if(!selected.includes(focus))Tree11.choose(selected,0,focus);
   compare=true;draw();
 });
 compareBtn.disabled=list.length<2;
 const rail=el('div','',root,'trRail11');
 const cap=el('div','',rail,'trCap11');el('span','Stablo varijanti',cap);el('span',String(list.length),cap);
 const nodes=el('div','',rail,'trNodes11');
 const main=el('div','',root,'trMain11');
 const date=ms=>Number.isFinite(ms)?new Date(ms).toLocaleString('hr-HR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
 function hint(entry){
   if(entry.parent>=0)return entry.d.lineage11.label;
   if(entry.d.id===Tree11.family(entry.d))return 'Izvornik';
   return entry.d.lineage11?'Izvor nije u zbirci':'Porijeklo nije zabilježeno';
 }
 const nodeViews=graph.map((entry,i)=>{
   const p=entry.d,n=btn('',()=>inspect(p),'trNode11',nodes);
   n.style.setProperty('--level',Math.min(entry.depth,5));
   if(entry.parent>=0){
      const edge=el('i','',n,'trEdge11');
      edge.style.setProperty('--rise',i-entry.parent);
   }
   const mark=el('span','',n,'trMark11');
   const name=el('span','',n,'trLabel11');el('strong',p.name,name);el('small',hint(entry),name);
   n.title=(entry.parent>=0?graph[entry.parent].d.name+' · ':'')+hint(entry)+(p.lineage11?' · '+date(p.lineage11.point):'');
   const rank=el('span','',n,'trRank11');
   return ()=>{flag(n,p===focus);n.setAttribute('aria-label','Razvoj · '+p.name+(p.preferred10?' · favorit':''));
      mark.replaceChildren(...(p.preferred10?[starIcon()]:[]));rank.textContent=compare&&selected.includes(p)?'ABC'[selected.indexOf(p)]:'';
   };
 });
 function inspect(p){
   focus=p;compare=false;step=null;channel='';draw();
   if(main.getBoundingClientRect?.().top<0)main.scrollIntoView({block:'start'});
 }
 function fav(p){
   if(Kartice13.refuse(...list))return;
   for(const changed of Tree11.preferred(list,p))if(!changed.demo11)storeDoc(changed,false);
   for(const fn of nodeViews)fn();
   for(const b of main.querySelectorAll('[data-tr-fav]')){
     const q=list[+b.dataset.trFav];
     flag(b,q.preferred10);b.lastChild.textContent=q.preferred10?'Favorit':'Odaberi';
     b.title=q.preferred10?'Ukloni favorita':'Označi kao favorita';
     b.setAttribute('aria-label',b.title+' · '+q.name);
   }
 }
 function favorite(parent,p){
   const b=btn('',()=>fav(p),'trFav11',parent);b.dataset.trFav=list.indexOf(p);b.append(starIcon());
   el('span',p.preferred10?'Favorit':'Odaberi',b);flag(b,p.preferred10);
   b.title=p.preferred10?'Ukloni favorita':'Označi kao favorita';
   b.setAttribute('aria-label',b.title+' · '+p.name);
 }
 function resume(p,part){
   const note=materialize11(p);
   if(!note)return;
   close();useDoc(note,part==='text'?'text':'ink');
   if(part==='board'&&note.board?.length){boardOpen();return;}
   if(part==='edition'&&note.editions?.length){defenseMenu8(note);return;}
   if(+part>0){
     showSheet(+part);
     const m=latestItem(note,+part);
     if(m?.kind==='pro10')openPro10(m.mode,note);
   }
 }
 function draw(){
   compare=compare&&list.length>1;
   flag(details,!compare);flag(compareBtn,compare);
   for(const fn of nodeViews)fn();
   main.replaceChildren();
   if(compare)compareView();else inspectView(focus);
 }
 const blank=(parent,msg)=>el('span',msg,parent,'trBlank11');
 function types(parent,parts,value,change){
   const s=el('select','',parent);s.setAttribute('aria-label','Prikaz sadržaja');
   for(const [v,name] of parts)el('option',name,s).value=v;
   s.value=value;s.onchange=()=>change(s.value);
   s.hidden=parts.length<2;return s;
 }
 function art(view,cv){cv.setAttribute('role','img');cv.setAttribute('aria-label',view.title||'Prikaz rada');view.appendChild(cv);}
 // Mali prikaz modela: slika bez natpisa, natpisi ispod nje čitljivom veličinom.
 function smallModel(view,mode,state){
   const spec=Pro10.get(mode);
   if(!spec?.plain||!spec.caption||view.clientWidth>=560)return false;
   const cv=document.createElement('canvas');cv.width=1150;cv.height=690;
   const c=cv.getContext('2d');c.scale(1150/600,1150/600);
   c.save();c.beginPath();c.rect(0,0,600,360);c.clip();c.fillStyle='#131517';c.fillRect(0,0,600,360);spec.plain(c,state);c.restore();
   const lines=spec.caption(state).map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean);
   art(view,cv);cv.setAttribute('aria-label',(view.title||'Prikaz rada')+(lines.length?' · '+lines.join(' · '):''));
   const note=document.createElement('p');note.className='trCaption11';
   for(const t of lines)el('span',t,note);
   view.after(note);return true;
 }
 async function preview(view,p,part,base='',compact=false){
   view.title=p.name;
   try{
    if(part==='board'){
      if(!p.board?.length||!Board.visible(p.board).size)return blank(view,'Prazno platno');
      await warmBoard(p.board);if(view.isConnected)art(view,boardShot(p.board,1150));return;
    }
    if(part==='text'){
      const words=plain7(p);
      if(!words)return blank(view,'Bez teksta');
      const body=el('div','',view,'trProse11');
      if(!base||base===words)body.textContent=words;
      else{
        const [start,,diff,end]=Moments.changed(base,words);
        el('span',start,body);if(diff)el('mark',diff,body);else el('mark',' − ',body).title='Uklonjen dio';
        el('span',end,body);
      }
      return;
    }
    if(part==='edition'){
      const slides=p.editions?.at(-1)?.slides;
      if(!slides?.length)return blank(view,'Bez obrane');
      const row=el('div','',view,'trSlides11');
      for(const slide of slides){
        if(slide.png){const img=el('img','',row);img.src=slide.png;img.alt=slide.label;}
        el('strong',slide.label,row);if(slide.text)el('p',slide.text,row);
      }return;
    }
    if(+part>0){
      const strokes=Papers.strokes(p,+part);
      if(!strokes.length)return blank(view,'Bez skice');
      const last=strokes.at(-1)?.media;
      if(last?.kind==='pro10'&&strokes.every(s=>s.media?.kind==='pro10')){
        if(view.isConnected&&!(compact&&smallModel(view,last.mode,last.state)))art(view,canvas10(last.mode,last.state,1150,last.ai));return;
      }
      await Media.load({strokes});if(view.isConnected)art(view,sketchCanvas(strokes,0,1150));return;
    }
    blank(view,'Nema prikaza za ovaj rad');
   }catch{if(view.isConnected)blank(view,'Prikaz se nije učitao.');}
 }
 function showComparison(){
   compare=true;step=null;draw();
   main.querySelector('.trPicker11 select')?.focus();
 }
 function compareView(){
   const bar=el('div','',main,'trLine11');
   const title=el('strong','Usporedba',bar);
   const count=el('div','',bar,'trTabs11');
   for(const n of [2,3]){
     if(n>list.length)continue;
     const b=button(count,n===2?'Dvije':'Tri',()=>{
       if(selected.length>n)selected.splice(n);
       while(selected.length<n)selected.push(list.find(p=>!selected.includes(p)));
       focus=selected[0];draw();
     });flag(b,selected.length===n);
   }
   const parts=Tree11.channels(selected);
   const shared=parts.filter(([id])=>selected.every(p=>Tree11.channels([p]).some(([v])=>v===id)));
   if(!parts.some(([id])=>id===channel)){
     channel=(shared[0]||parts[0])?.[0]||'';
     const model=shared.find(([id])=>{
       if(!(+id>0))return false;
       const versions=selected.map(p=>Papers.strokes(p,+id).at(-1));
       return versions.every(s=>s?.media?.kind==='pro10'&&s.media.mode===versions[0].media.mode)&&versions.some(s=>s.at!==versions[0].at);
     });
     if(model)channel=model[0];
     if(channel==='board'&&selected.every(p=>p.board?.length===selected[0].board?.length&&p.board?.at(-1)?.at===selected[0].board?.at(-1)?.at)){
       const changed=shared.find(([id])=>+id>0&&selected.some(p=>Papers.strokes(p,+id).at(-1)?.at!==Papers.strokes(selected[0],+id).at(-1)?.at));
       if(changed)channel=changed[0];
     }
   }
   types(bar,parts,channel,v=>{channel=v;draw();});
   title.title=channel==='text'?'Istaknuta je razlika u odnosu na A.':'';
   const grid=el('div','',main,'trCompare11');grid.style.setProperty('--cols',selected.length);
   const base=channel==='board'?Board.visible(selected[0].board||[]):null;
   for(const [i,p] of selected.entries()){
     const letter='ABC'[i],col=el('section','',grid,'trCol11');
     const head=el('div','',col,'trPicker11');el('span',letter,head);
     const picker=el('select','',head);picker.setAttribute('aria-label','Varijanta '+letter);
     for(const [j,q] of list.entries())el('option',q.name,picker).value=j;
     picker.value=list.indexOf(p);picker.title=p.name;
     picker.onchange=()=>{focus=list[+picker.value];Tree11.choose(selected,i,focus);draw();};
     const shown=el('div','',col,'trCanvas11');
     const has=Tree11.channels([p]).some(([key])=>key===channel);
     if(has)preview(shown,p,channel,channel==='text'&&i?plain7(selected[0]):'',true);
     else blank(shown,'Nema odgovarajućeg prikaza');
     el('strong',p.name,col,'trColName11');
     const visible=base&&(i?Board.visible(p.board||[]):base);
     const counts=el('small',summary(p,visible),col);counts.title=p.lineage11?.label||'';
     if(base&&i){
       const {added,changed,removed}=Tree11.boardDelta(base,visible);
       el('small',added+changed+removed?
         'U odnosu na A · Dodano '+added+' · Izmijenjeno '+changed+' · Uklonjeno '+removed:
         'Objekti su jednaki kao na platnu A.',col);
     }
     const actions=el('div','',col,'trActions11');favorite(actions,p);
     button(actions,'Razvoj',()=>inspect(p),'trSub11');
     if(i)button(actions,'Postavi kao A',()=>{
       Tree11.choose(selected,0,p);focus=p;showComparison();
     },'trSub11').setAttribute('aria-label','Postavi kao A · '+p.name);
     const open=button(col,p.demo11?'Spremi i nastavi':'Nastavi rad',()=>resume(p,has?channel:Tree11.channels([p])[0]?.[0]),'trOpen11');
     open.setAttribute('aria-label',open.textContent+' · '+p.name);
   }
   if(channel==='text')el('small','Istaknuti rasponi pokazuju razliku u odnosu na tekst A.',main);
 }
 function summary(p,visible){
   return [(p.board?.length?'Platno · '+(visible||Board.visible(p.board)).size:''),
    p.strokes.length?'Skice · '+new Set(p.strokes.map(Papers.key)).size:'',
    p.body?'Riječi · '+Draft.words(plain7(p)):''].filter(Boolean).join('    /    ')||'Bez sadržaja';
 }
 function inspectView(p){
   const line=el('div','',main,'trLine11');
   const name=el('strong',p.name,line);name.title=p.name;
   favorite(line,p);
   button(line,'Reprodukcija',()=>replay11(p),'trSub11','play');
   button(line,'Dijeljenje',()=>share11(p),'trSub11','export');
   const data=ProjectReplay11.trace(p);
   const rows=data.rows.filter(q=>['board','ink','audit','text'].includes(q.kind));
   const parts=Tree11.channels([p]);
   // The last slider stop also retains un-timed material from the full notebook.
   const start=rows.length+1;
   if(step===null){
     const idx=mode?.row&&p===d?rows.findIndex(r=>r.order===mode.row.order):-1;
     step=idx<0?start:idx+1;mode='';
   }
   let current='';
   const picker=types(line,parts,'',v=>{channel=v;step=start;render();});
   const work=el('div','',main,'trWork11'),stage=el('div','',work);
   const viewBox=el('div','',stage,'trView11');
   const tray=el('div','',stage,'trTray11');
   const meta=el('div','',stage,'trMeta11');
   const counter=el('span','',meta),sub=el('span','',meta);
   const side=el('div','',work,'trSide11');
   const origin=graph.find(entry=>entry.d===p);
   const crumb=el('div','',side,'trCrumb11');
   if(origin.parent>=0){
     const source=graph[origin.parent].d;
     el('small','Nastalo iz rada',crumb);
     button(crumb,source.name,()=>inspect(source),'trQuiet11','copy');
     el('span',hint(origin)+' · '+date(p.lineage11.point),crumb);
     button(crumb,'Usporedi s izvorom',()=>{
       selected.splice(0,selected.length,source,p);
       channel='';showComparison();
     },'trSub11').title='Usporedi trenutačna stanja obiju varijanti';
   }else el('span',hint(origin),crumb);
   const edit=button(side,p.demo11?'Spremi i nastavi':'Nastavi rad',()=>resume(p,current),'trAction11');
   const branch=el('div','',side,'trBranch11');
   el('strong','Nova varijanta',branch);
   const input=el('input','',branch);input.type='text';input.maxLength=60;input.value=uniqueTitle(p.name.slice(0,44)+' · varijanta');input.setAttribute('aria-label','Naziv varijante');
   const caption=el('small','',branch);
   const create=button(branch,'Izradi varijantu',fork,'trOpen11','plus');
   const feedback=el('small','',branch,'trStatus11');feedback.setAttribute('role','status');
   const previous=button(tray,'Prethodni korak',()=>{step--;render();},'trStep11','back');
   const slider=el('input','',tray);slider.type='range';slider.min=1;slider.max=start;slider.step=1;slider.setAttribute('aria-label','Polazište varijante');
   const next=button(tray,'Sljedeći korak',()=>{step++;render();},'trStep11','next');
   const latest=button(tray,'Zadnje',()=>{step=start;render();},'trEnd11');
   const bodyAt=ProjectReplay11.textCache(p.edits||[]);
   const clamp=()=>step=Math.min(start,Math.max(1,step));
   slider.oninput=()=>{step=+slider.value;render();};
   input.onkeydown=e=>{if(e.key==='Enter'&&!create.disabled)fork();};
   function render(){
     clamp();const old=step<start,r=rows[step-1];
     const pane=el('div','',viewBox,'trCanvas11');viewBox.replaceChildren(pane);
     let source=p;
     if(!old)current=parts.some(([id])=>id===channel)?channel:(parts[0]?.[0]||'');
     else if(r.kind==='board'){current='board';source={name:p.name,board:p.board.slice(0,r.i+1)};}
     else if(r.kind==='text'){current='text';source={name:p.name,body:bodyAt(r.i+1)};}
     else{current=String(Papers.key(r.v.s||r.v));source={name:p.name,strokes:ProjectReplay11.sheetAt(data,r)};}
     preview(pane,source,current);
     picker.hidden=parts.length<2||old;picker.value=current;
     slider.value=step;slider.disabled=start<2;previous.disabled=step<=1;next.disabled=latest.disabled=!old;
     counter.textContent=old?step+' / '+rows.length:'Cijeli rad';
     sub.textContent=old?ProjectReplay11.label(r)+' · '+date(r.at):summary(p);
     slider.setAttribute('aria-valuetext',counter.textContent+' · '+sub.textContent);
     caption.textContent=old?'Od koraka '+step+' · tekst, skice i platno do tog trenutka. Kasniji rad ostaje u izvorniku.':'Kopija cijelog rada s vlastitom poviješću.';
     edit.hidden=old;feedback.textContent=p.demo11?'Spremanje čuva i povezane ogledne varijante.':'';
   }
   async function fork(){
     if(!input.value.trim()){input.focus();return;}
     const pos=step,old=pos<start,r=rows[pos-1];
     const busy=[slider,previous,next,latest,input,create];for(const e of busy)e.disabled=true;
     try{
       const snapshot=old?ProjectReplay11.fork(p,r):structuredClone(Papers.pack(p));
       const draft=Object.assign(newDoc(false),snapshot);delete draft.demo11;
       await Media.load(draft);if(draft.board?.length)await warmBoard(draft.board);
       if(!create.isConnected||!dialog.open)return;
       const source=materialize11(p);if(!source)throw Error('project');
       if(!docs.has(source.id))storeDoc(source,false);
       draft.name=uniqueTitle(input.value.trim());
       setParent11(draft,source,old?r.at:Date.now(),old?'Korak '+pos+' · '+ProjectReplay11.label(r):'Cijeli rad');
       storeDoc(draft);
       tree11(draft,{part:current});
       toast('Nova je varijanta u portfelju.',true);
     }catch{
       if(!create.isConnected)return;
       for(const e of busy)e.disabled=false;render();
       feedback.textContent='Nije moguće izraditi varijantu. Provjeri možeš li otvoriti odabranu fazu rada.';
     }
   }
   render();
 }
 draw();
}
