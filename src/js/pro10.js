'use strict';
// Saved frames are ordinary sheet media so the notebook, board, Word export
// and private replay all use the same representation.
const Pro10=(()=>{
 const modules=new Map();
 function register(key,api){
   if(modules.has(key)||!['initial','valid','mount','paint'].every(p=>typeof api[p]==='function'))throw Error(key);
   modules.set(key,api);
 }
 function valid(key,s){try{return !!modules.get(key)?.valid(s);}catch{return false;}}
 function paint(c,key,s){
   // Studio čija skripta još nije učitana (P-017): ne crta, učita je u pozadini; sljedeće crtanje je prikazuje.
   if(!modules.has(key)){if(typeof Ucitavanje!=='undefined')Ucitavanje.studio(key).catch(()=>{});return;}
   c.save();c.beginPath();c.rect(0,0,600,360);c.clip();c.lineJoin='round';c.lineCap='round';
   c.fillStyle='#131517';c.fillRect(0,0,600,360);
   const prije=typeof Pristup13!=='undefined'?Pristup13.skalaTeksta(c.canvas):0;
   try{modules.get(key).paint(c,s);}finally{if(typeof Pristup13!=='undefined')Pristup13.skalaTeksta(null,prije);c.restore();}
 }
 function record(key,state,label,sheet,op='change'){
    if(!valid(key,state))throw Error('state');
    const copy=structuredClone(state);
    if(typeof Compact11!=='undefined')Compact11.snapshot(copy);
    const media={kind:'pro10',mode:key,state:copy,label:String(label||'Izmjena').slice(0,96),op};
    return {...Media.stamp(media,Date.now(),sheet),phase:true};
 }
 function advance(stack,i,op){
   const {kept,redo}=stack;
   if(op==='undo'&&kept.length>1)redo.push(kept.pop());
   else if(op==='redo'&&redo.length)kept.push(redo.pop());
   else{kept.push(i);redo.length=0;}
   return stack;
 }
 function stacks(rows){
   const stack={kept:[],redo:[]};
   for(const [i,row] of rows.entries())advance(stack,i,row.media.op);
   return stack;
 }
 function fork(d,step){
   const end=d.strokes.indexOf(step);if(end<0)throw Error('step');
   const edits=(d.edits||[]).filter(e=>e.at<=step.at);
   const body=edits.reduce((s,e)=>Draft.apply(s,e),'');
   const branch={body,edits,strokes:d.strokes.slice(0,end+1),family:d.family||d.id,studio:d.studio};
   for(const key of ['project','ratio'])if(d[key]!==undefined)branch[key]=d[key];
   if(d.board)branch.board=d.board.filter(e=>e.at<=step.at);
   return structuredClone(branch);
 }
 return {get:key=>modules.get(key),register,valid,paint,record,advance,stacks,fork,keys:()=>Array.from(modules.keys())};
})();
function registerStudio10(key,api){Pro10.register(key,api);}
if(typeof module!=='undefined')module.exports={Pro10,registerStudio10};
let stopPro10=null;
function canvas10(key,s,width=1200){
 const cv=document.createElement('canvas');cv.width=width;cv.height=width*3/5;
 const c=cv.getContext('2d');c.scale(width/600,width/600);Pro10.paint(c,key,s);return cv;
}
function startPro10(key){
 if(Ucitavanje.neucitan(key))return Ucitavanje.studio(key).then(()=>startPro10(key));
 const d=studioSheet(key);d.name=uniqueTitle(Studiji.get(key).start||fields[key].sample);useDoc(d,'ink');openPro10(key,d);
}
function openPro10(key,d=doc,seedState=null,boardId=''){
 if(Ucitavanje.neucitan(key))return Ucitavanje.studio(key).then(()=>openPro10(key,d,seedState,boardId));
 const spec=Pro10.get(key);if(!spec)return;
 if(d===sample)return startPro10(key);
 if(d!==doc)useDoc(d,'ink');
 const prior=d.strokes.filter(s=>s.media?.kind==='pro10'&&s.media.mode===key);
 // P-049: a record saved by the old dialog (circuit, music, graphic) opens converted, as the first frame of the same
 // sheet. The saved record stays in the work untouched; it is only read, never rewritten or deleted.
 let origin=null,firstLabel=seedState?'S platna':'Početni prikaz';
 if(!seedState&&Studiji.migrated(key)&&!prior.some(s=>Papers.key(s)===paperID)){
   const old=latestItem(d,paperID);
   if(old?.kind===key){seedState=Studiji.convert(key,old);origin=paperID;firstLabel='Pretvoreno iz starog zapisa';}
 }
 const n=origin??(!seedState&&prior.length?Papers.key(prior.findLast(s=>Papers.key(s)===paperID)||prior.at(-1)):d.strokes.length?Papers.ids(d).at(-1)+1:1);
 if(!Papers.valid(n))return toast('Nema slobodne skice u ovom radu.');
 const frames=prior.filter(s=>Papers.key(s)===n);
 // Rad je u drugoj kartici: studio se otvara samo za pregled koraka, a novi zapis se odbija.
 const locked=Kartice13.frozen(d);if((!frames.length||seedState)&&Kartice13.refuse(d))return;
 const latest=()=>frames.at(-1)?.media.state;
 const stack=Pro10.stacks(frames);
 let latestText=JSON.stringify(latest()),deadline=0;
 let state=structuredClone(seedState||latest()||spec.initial());
 if(!Pro10.valid(key,state))return toast('Nije moguće otvoriti podatke studija.');
 const area=modal(name10(key),'pro10');dialog.dataset.studij=key;
 const top=el('div','',area,'proTop10');
 const ident=el('div','',top,'proName10');
 const back=btn('',studios,'proBack10',ident);back.replaceChildren(iconEl('studios'),'Studiji');
 const name=el('strong',d.name,ident);
 const toolsTop=el('div','',top,'proButtons10');
 const undo=btn('',()=>restore(false),'',toolsTop),redo=btn('',()=>restore(true),'',toolsTop);
 function symbol(b,label,id){b.setAttribute('aria-label',label);b.title=label;b.replaceChildren(iconEl(id));}
 symbol(undo,'Poništi promjenu','undo');symbol(redo,'Ponovi promjenu','redo');
 const toBoard=btn(boardId?'Ažuriraj na platnu':'Na platno',async()=>{
   if(!ensure())return;
   const content=structuredClone(latest());await addProBoard10(d,canvas10(key,content),key,content,boardId);
 },'',toolsTop);
 const done=btn('U bilježnicu',()=>{if(!ensure())return;close();showSheet(n);},'go10',toolsTop);
 const left=el('div','',area,'proLeft10'),view=el('div','',left,'proView10');
 const controls=el('div','',left,'proTools10'),transport=el('div','',left,'proReplay10');
 const play=btn('',()=>playingNow?halt():begin(),'',transport);
 const range=el('input','',transport);range.type='range';range.min='0';range.step='1';range.setAttribute('aria-label','Korak rada');
 const counter=el('span','',transport,'proCount10');
 const info=el('div','',left,'proInfo10'),event=el('span','',info);
 const fork=btn('Izdvoji korak',()=>branch(),'',info);
 if(typeof replay11==='function')btn('Cijeli tijek',()=>{if(reviewing||ensure()){halt();flush();replay11(d);}},'',info);
 const history=btn('Nastavi uređivanje',()=>live(),'',info);
 const alert=el('small','',left,'proAlert10');alert.setAttribute('role','status');
 const right=el('div','',area,'proRight10'),panel=el('div','',right,'proForm10');
 const editing=el('div','',right,'proRead10');editing.hidden=true;
 el('strong',locked?'Samo za čitanje':'Raniji korak',editing);el('p','Za nastavak od ovog mjesta napravi varijantu. Izvorni rad zadržava sve korake.',editing);
 btn('Napravi varijantu',()=>branch(),'go10',editing);
 if(!locked)btn('Natrag na zadnji korak',()=>live(),'',editing);
 let canvas,cleanup,playingNow=false,cursor=frames.length-1,tid=0,dirty=false,delay=0,reviewing=false,disposed=false;
 let size=new Blob([JSON.stringify(payload(d))]).size;
 const report=t=>alert.textContent=String(t||'');
 const repaint=()=>{
   if(disposed||!canvas)return;
   const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);Pro10.paint(c,key,reviewing?frames[cursor].media.state:state);
   if(typeof Pristup13!=='undefined')Pristup13.opisi(canvas,key,reviewing?frames[cursor].media.state:state);
 };
 function sync(){
    const h=stack;undo.disabled=reviewing||h.kept.length<2;redo.disabled=reviewing||!h.redo.length;
    range.max=Math.max(0,frames.length-1);range.value=cursor;range.disabled=play.disabled=frames.length<2;
    symbol(play,playingNow?'Pauziraj korake':'Pokreni korake',playingNow?'pause':'play');
    counter.textContent=(cursor+1)+' / '+frames.length;
    const f=frames[cursor];event.textContent=f?f.media.label+' · '+new Date(f.at).toLocaleTimeString('hr-HR'):'Početni prikaz';
    event.title=f?new Date(f.at).toLocaleString('hr-HR'):'';
    history.hidden=!reviewing||locked;fork.hidden=!frames.length;
    controls.hidden=panel.hidden=reviewing;editing.hidden=!reviewing;
    toBoard.disabled=done.disabled=reviewing;canvas.style.pointerEvents=reviewing?'none':'auto';
 }
 function flush(){
   clearTimeout(delay);clearTimeout(deadline);deadline=0;if(!dirty)return;dirty=false;
   storeDoc(d);name.textContent=d.name;
 }
 function persist(){
    dirty=true;clearTimeout(delay);delay=setTimeout(flush,350);
    // Continuous typing must not postpone persistence indefinitely.
    if(!deadline)deadline=setTimeout(flush,2500);
 }
 function add(row,json=JSON.stringify(row.media.state)){
    const len=(typeof Compact11!=='undefined'?Compact11.size(row,json):new Blob([JSON.stringify(row)]).size)+(d.strokes.length?1:0);
    if(size+len>42000000||d.strokes.length>=49500){
      report('Ova izmjena nije spremljena. Studio čuva do 49 500 koraka skiciranja i 42 MB nekomprimirane povijesti za prijenos. Izvezi spremljeni rad i nastavi u novom dokumentu.');
      return false;
    }
    size+=len;latestText=json;
    Pro10.advance(stack,frames.length,row.media.op);
    frames.push(row);d.strokes.push(row);cursor=frames.length-1;persist();
    if(size>38000000||d.strokes.length>=45000)report('Približavaš se granici za prijenos. Nekomprimirani rad zauzima '+(size/1000000).toFixed(1).replace('.',',')+' od 42 MB. Spremi kopiju.');
    return true;
 }
 function commit(label='Izmjena',op='change'){
   if(disposed||reviewing)return false;
   if(!Pro10.valid(key,state)){report('Provjeri unesene vrijednosti prije spremanja.');return false;}
   const json=JSON.stringify(state);
   if(op==='change'&&json===latestText){repaint();return true;}
   const ok=add(Pro10.record(key,state,label,n,op),json);if(!ok)return false;
   sync();repaint();return true;
 }
 function ensure(){
   blurred();
   if(reviewing||!commit('Stanje rada'))return false;
   flush();return true;
 }
 function detach(){if(typeof cleanup==='function')cleanup();cleanup=null;}
 function fresh(){
   view.replaceChildren();canvas=el('canvas','',view);canvas.width=1200;canvas.height=720;
   canvas.setAttribute('aria-label',fields[key].title+' · radna površina');
 }
 function mount(){
   detach();fresh();panel.replaceChildren();controls.replaceChildren();report('');
   const cv=canvas,model=state;
   const point=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*360/r.height];};
   cleanup=spec.mount({state,canvas,panel,tools:controls,point,commit:label=>{blurred();return cv===canvas&&model===state&&commit(label);},paint:()=>{if(cv===canvas)repaint();},report,save:flush});
   sync();repaint();mounted=JSON.stringify(state);
 }
 function restore(again){
   blurred();
   const {kept,redo}=stack;const j=again?redo.at(-1):kept.at(-2);
   if(j===undefined||reviewing)return;
   state=structuredClone(frames[j].media.state);
   if(!commit(again?'Ponovljena promjena':'Poništena promjena',again?'redo':'undo'))state=structuredClone(latest());
   mount();
 }
 function halt(){clearTimeout(tid);playingNow=false;if(!disposed)sync();}
 function seek(i){
   if(!reviewing){reviewing=true;detach();fresh();}
   cursor=Math.min(frames.length-1,Math.max(0,i));sync();repaint();
 }
 function live(){halt();reviewing=false;cursor=frames.length-1;state=structuredClone(latest());mount();}
 function begin(){
   if(frames.length<2)return;
   playingNow=true;seek(cursor===frames.length-1?0:cursor);
   function step(){
     if(disposed||!playingNow)return;
     const a=frames[cursor],b=frames[cursor+1];
     if(!b){halt();return;}
     tid=setTimeout(()=>{if(!disposed&&playingNow){seek(cursor+1);step();}},Math.min(1400,Math.max(key==='code'?85:360,b.at-a.at)));
   }
   step();
 }
 range.oninput=()=>{const selected=+range.value;halt();seek(selected);};
 async function branch(){
   if(!frames[cursor])return;
   halt();flush();
   const copy=Object.assign(newDoc(false),Pro10.fork(d,frames[cursor]),{name:uniqueTitle(d.name.slice(0,39)+' · korak '+(cursor+1))});
   if(typeof setParent11==='function')setParent11(copy,d,frames[cursor].at,'Korak '+(cursor+1));
   try{await Media.load(copy);if(copy.board?.length)await warmBoard(copy.board);}catch{report('Nije moguće prikazati sve izvore. Izvornik ostaje sačuvan.');return;}
   if(disposed||!area.isConnected)return;
   copy.openSheet=n;close();useDoc(copy,'ink');storeDoc(copy);openPro10(key,copy);
   toast('Varijanta je u portfelju. Izvornik je sačuvan.');
 }
 // Leaving without leaving the field first (browser Back, reload, closing the page) does what a blur would do: the field
 // being typed in gets its change event, and anything the studio was still waiting to record is recorded now.
 // Going to the background is not leaving: the student comes back to the same field, possibly half typed. The value is
 // then stored by running its handler and putting everything back (stow), so storage has it and the screen does not move.
 let typing=null,held=false,pressed=null,mounted='',ours=false;
 const typed=t=>t.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea');
 // "3,", "0,0" and a lone sign are on the way to a number, not one.
 const ready=f=>!!f?.isConnected&&f.validity.valid&&!(f.type==='number'&&f.value==='')&&!/^\s*[+-]$|^\s*-?\d+[.,](\d*0)?$/.test(f.value);
 const change=field=>{ours=true;try{field.dispatchEvent(new Event('change',{bubbles:true}));}finally{ours=false;}};
 function apply(field){
   if(typing===field){typing=null;held=false;}
   if(field?.isConnected&&field.validity.valid&&!(field.type==='number'&&field.value===''))change(field);
 }
 // Every object of the state keeps its identity, because the handlers hold on to them.
 function freeze10(v,out=[]){
   if(v&&typeof v==='object'&&!ArrayBuffer.isView(v)){
     const list=Array.isArray(v);out.push([v,list?v.slice():{...v}]);
     if(!list||typeof v[0]!=='number')for(const q of Object.values(v))freeze10(q,out);
   }
   return out;
 }
 function thaw10(saved){
   for(const [v,was] of saved){
     if(Array.isArray(v)){v.length=0;for(const q of was)v.push(q);}
     else{for(const k of Object.keys(v))if(!(k in was))delete v[k];Object.assign(v,was);}
   }
 }
 function stow(field){
   const kept=freeze10(state),values=[...area.querySelectorAll('input,textarea,select')].map(f=>[f,f.type==='file'?null:f.value,f.checked]);
   const seen=new MutationObserver(()=>{}),options={subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true,characterDataOldValue:true};
   const replace=Element.prototype.replaceChildren;
   // A rebuild must not take the focused field out of the page, not even for a moment.
   Element.prototype.replaceChildren=function(...nodes){if(this.contains(field))this.append(...nodes);else replace.apply(this,nodes);};
   seen.observe(area,options);
   try{change(field);if(JSON.stringify(state)!==latestText&&Pro10.valid(key,state))commit();}
   finally{
     Element.prototype.replaceChildren=replace;
     const records=seen.takeRecords();seen.disconnect();
     for(const r of records.reverse()){
       if(r.type==='childList'){for(const n of r.addedNodes)n.remove();for(const n of r.removedNodes)r.target.insertBefore(n,r.nextSibling?.parentNode===r.target?r.nextSibling:null);}
       else if(r.type==='characterData')r.target.data=r.oldValue;
       else if(r.oldValue===null)r.target.removeAttribute(r.attributeName);else r.target.setAttribute(r.attributeName,r.oldValue);
     }
     for(const [f,value,checked] of values){if(value!==null&&f.value!==value)f.value=value;f.checked=checked;}
     thaw10(kept);sync();repaint();
   }
 }
 for(const part of [left,right]){
   part.addEventListener('input',e=>{if(typed(e.target)){typing=e.target;held=false;}});
   // The browser fires change by itself when the window loses focus (a tab switch). The field has not been left.
   part.addEventListener('change',e=>{
     if(e.target!==typing&&!typed(e.target))return;
     const field=e.target;if(ours)return;
     if(document.activeElement!==field||!document.hidden&&document.hasFocus()){if(field===typing){typing=null;held=false;}return;}
     e.stopImmediatePropagation();typing=field;held=true;
     // Two windows side by side: the page stays visible, so the result is shown as if the field had been left.
     setTimeout(()=>{
       if(disposed||document.hidden||typing!==field||!held||!ready(field))return;
       const called=f=>f.getAttribute('aria-label')||f.closest('label')?.textContent,name=called(field);apply(field);
       if(!field.isConnected&&name)[...area.querySelectorAll('input,textarea')].find(f=>called(f)===name)?.focus({preventScroll:true});
     },250);
   },true);
   // A held change is not repeated by the browser: Enter, leaving the field and the next button apply it.
   part.addEventListener('keydown',e=>{if(held&&e.key==='Enter'&&e.target===typing&&e.target.tagName==='INPUT')blurred();},true);
   part.addEventListener('pointerdown',e=>{pressed=e.target.closest?.('button')||null;},true);
   part.addEventListener('focusout',e=>{
     const field=e.target;if(field!==typing||!held)return;
     // A pointer on a button is left to its click; Tab, Shift+Tab and a moved focus send none.
     setTimeout(()=>{
       if(disposed||pressed||typing!==field||!held||!document.hasFocus()||document.activeElement===field)return;
       const on=document.activeElement,again=sameButton(on);blurred();
       if(on?.tagName==='BUTTON'&&!on.isConnected)again()?.focus({preventScroll:true});
     },0);
   });
   part.addEventListener('click',e=>{
     const button=e.target.closest?.('button');if(!button||!held||!typing)return;
     const again=sameButton(button);blurred();
     if(button.isConnected)return;
     e.stopImmediatePropagation();again()?.click();
   },true);
 }
 // The button that stands where this one did, after the form was rebuilt.
 function sameButton(b){
   const text=b?.textContent,label=b?.getAttribute?.('aria-label');
   return ()=>[...area.querySelectorAll('button')].find(x=>x.textContent===text&&x.getAttribute('aria-label')===label);
 }
 // What the browser would have done on blur, for a change it has already spent: the handler decides, and puts an
 // unacceptable value back.
 function blurred(){
   if(!held||!typing||ours||disposed||reviewing)return;
   const field=typing;typing=null;held=false;change(field);
 }
 // A press released elsewhere sends no click.
 function released(){
   if(!pressed)return;
   setTimeout(()=>{pressed=null;if(document.activeElement!==typing)blurred();},0);
 }
 window.addEventListener('pointerup',released,true);window.addEventListener('pointercancel',released,true);
 function settle(away=false){
   if(!disposed&&!reviewing){
     const field=typing;
     if(away){
       // A running drag or animation is left alone: only what is being typed is stored.
       if(field){if(ready(field))stow(field);else if(JSON.stringify(state)!==latestText&&Pro10.valid(key,state))commit();}
     }else{
       apply(field);
       const json=JSON.stringify(state);
       if(json!==latestText&&(field||json!==mounted)&&Pro10.valid(key,state))commit();
     }
   }
   flush();
 }
 function hidden(){if(document.hidden)settle(true);}
 const gone=()=>settle();
 // A write that only starts at pagehide may never land, so a reload or a closed tab starts it here and, if it is still
 // on its way, asks the student to wait, as the notebook already does for unsaved work.
 function leaving(e){settle();if(pending.has(d.id)){e.preventDefault();e.returnValue='';}}
 if(!frames.length&&!add(Pro10.record(key,state,firstLabel,n,'start'))){close();return;}
 if(!d.studio&&!locked)d.studio=key;
 selectPaper(n);
 stopPro10=()=>{
   settle();disposed=true;clearTimeout(tid);detach();flush();window.removeEventListener('pagehide',gone);window.removeEventListener('pointerup',released,true);window.removeEventListener('pointercancel',released,true);window.removeEventListener('beforeunload',leaving);document.removeEventListener('visibilitychange',hidden);
   if(doc===d){paintedID=0;renderedSheets.clear();profileKey='';plan();resize();applyTools();}
 };
 window.addEventListener('pagehide',gone);document.addEventListener('visibilitychange',hidden);window.addEventListener('beforeunload',leaving);
 if(locked)seek(cursor);else mount();
}
