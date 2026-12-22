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
 // Collected data (P-037 wording in docs/RJECNIK.md). A studio marked `data` in the registry gives `closed(state)`: the same
 // picture and finding without the table. Copies the student keeps carry everything; whatever goes to someone else is closed.
 const CHOICE='Uključi podatke (odgovori će biti vidljivi primatelju)';
 const held=(mode,state)=>!!Studiji.get(mode)?.data&&!!state&&!state.closed;
 function holders(v,test=held,out=[]){
   if(Array.isArray(v)){if(typeof v[0]!=='number')for(const q of v)holders(q,test,out);}
   else if(v&&typeof v==='object'){
     if(v.kind==='pro10'&&test(v.mode,v.state))out.push([v,v.mode]);
     else if(v.pro&&test(v.pro.mode,v.pro.state))out.push([v,v.pro.mode]);
     else for(const k of Object.keys(v))if(k!=='p')holders(v[k],test,out);
   }
   return out;
 }
 const hasData=v=>holders(v).length>0;
 const inside=at=>at.kind==='pro10'?at:at.pro;
 const steps=(d,mode)=>(d?.strokes||[]).filter(s=>s.media?.kind==='pro10'&&s.media.mode===mode);
 // A studio can save a step without what an earlier step already holds (`lean`, `whole`); this puts it back from the steps of the same work.
 function whole(d,mode,state){const f=modules.get(mode)?.whole;return f?f(state,steps(d,mode).map(s=>s.media.state)):state;}
 // The last step of a studio on each sheet (or its objects on the board when there is none): what the student sees now.
 function newest(d,mode,list){
   const last=new Map();for(const s of steps(d,mode))last.set(s.sheet,s.media.state);
   return last.size?[...last.values()]:list.filter(q=>q[1]===mode).map(q=>inside(q[0]).state);
 }
 // A copy for someone else. `v` is the work or one record of the work `d`. A studio with `settle` first takes out of earlier steps
 // what the last one no longer says. Without `data` every state is closed; it throws when one cannot be, so an export never falls
 // back to the open one.
 async function outgoing(v,d,data){
   const own=holders(v),copy=structuredClone(v),list=holders(copy),last=new Map();
   for(const mode of new Set(list.map(q=>q[1]))){if(!modules.has(mode))await Ucitavanje.studio(mode);last.set(mode,newest(d,mode,own));}
   for(const [i,[at,mode]] of list.entries()){
     const api=modules.get(mode),q=inside(at),was=inside(own[i][0]).state,now=last.get(mode);
     // One record on its own gets the shared text first: filled in later, it would bring back what `settle` took out.
     if(data&&v!==d)q.state=whole(d,mode,q.state);
     if(api.settle&&!now.includes(was))q.state=api.settle(q.state,now);
     // Data that goes along still leaves out what only earlier steps hold.
     if(data&&api.share)q.state=api.share(q.state,steps(d,mode).map(s=>s.media.state),now);
     if(!data)q.state=api.closed(q.state);
     if(q!==at&&(!data||api.settle)){await ready(mode,q.state);at.src=canvas10(mode,q.state).toDataURL('image/png');}
     if(i%25===24)await new Promise(r=>setTimeout(r));
   }
   return copy;
 }
 async function rewritten(v,test,change){
   if(!holders(v,test).length)return v;
   const copy=structuredClone(v),list=holders(copy,test);
   for(const mode of new Set(list.map(q=>q[1])))if(!modules.has(mode))await Ucitavanje.studio(mode);
   for(const [i,[at,mode]] of list.entries()){
     const own=at.kind==='pro10'?at:at.pro;own.state=change(mode,own.state);
     if(own!==at){await ready(mode,own.state);at.src=canvas10(mode,own.state).toDataURL('image/png');}
     if(i%25===24)await new Promise(r=>setTimeout(r));
   }
   return copy;
 }
 // A copy whose figures carry only what they show, as far as the studio allows it (`hidden` in studiji.js). Earlier steps too.
 const found=(mode,state)=>{try{return Studiji.hidden(mode,state);}catch{return [];}};
 const spare=(mode,state)=>found(mode,state).some(q=>q.cut);
 const trimmed=(mode,state)=>{for(const q of Studiji.hidden(mode,state))q.cut?.(state);if(!valid(mode,state))throw Error('hidden');return state;};
 const withoutHidden=v=>rewritten(v,spare,trimmed);
 // Every figure of the work as it is now: the last one on each sheet and those on the board.
 function figures(d){
   const out=[],add=(place,m)=>{const items=Studiji.hiddenIn(m);if(items.length)out.push({name:place+' · '+(m.kind==='model'?'3D model':Studiji.name(m.kind==='pro10'?m.mode:m.kind)),items});};
   for(const n of Papers.ids(d))add('List '+n,Papers.strokes(d,n).filter(s=>s.media).at(-1)?.media);
   for(const [,p] of Board.visible(d.board||[]))if(p.pro)add('Platno',{kind:'pro10',...p.pro});
   return out;
 }
 // What goes along and, with the choice ticked, what was taken out. It never says that nothing else is left.
 const words=(items,cut)=>{
   const list=q=>q.map(v=>v.text).join('; '),kept=items.filter(q=>!cut||!q.cut),gone=cut?items.filter(q=>q.cut):[];
   if(!gone.length)return list(kept);
   return [kept.length?'Ide uz sliku: '+list(kept)+'.':'',gone.length?'Izostavljeno: '+list(gone).replace(/: „.*?”( i još \d+)?(?=;|$)/g,'')+'.':''].filter(Boolean).join(' ');
 };
 const NOTE='Popis ne mora biti potpun: u zapisu mogu ostati i drugi dijelovi koje slika ne pokazuje, npr. potezi ispod kasnijih poteza ili slojeva.';
 // A picture inside a drawing (own photo, plot) loads late; a copy of the drawing waits for it.
 async function ready(mode,state){await modules.get(mode)?.ready?.(state);}
 // The same question for a caller that cannot wait (print from the browser menu).
 const loaded=(mode,state)=>modules.get(mode)?.loaded?.(state)??true;
 const TRIM='Izostavi ono što se ne vidi na slikama';
 // For a copy of the whole work: what goes along with each figure and the choice, or null when there is nothing to say.
 function review(d,parent,cls=''){
   const list=figures(d),any=holders(payload(d),spare).length>0;
   // Earlier steps can carry what the latest figures do not.
   const earlier=list.length?[]:holders(payload(d),(mode,state)=>found(mode,state).length>0);
   if(!list.length&&!any&&!earlier.length){
     // Nothing was detected, which is not the same as nothing being there.
     if(!holders(payload(d),()=>true).length)return null;
     el('small',NOTE,el('div','',parent,'hid10'));return {box:null,update(){},checked:false};
   }
   const box=el('div','',parent,'hid10');el('strong','Uz slike ide i ono što se na njima ne vidi',box);
   const lines=list.map(f=>[f,el('small','',box)]);let c=null;
   if(!list.length){
     const all=new Map();
     for(const [at,mode] of earlier)for(const q of found(mode,(at.kind==='pro10'?at:at.pro).state))all.set(q.text,Studiji.name(mode));
     if(all.size)el('small','Raniji koraci: '+Array.from(all,([text,name])=>name+': '+text).join('; ')+'.',box);
   }
   if(any)c=pick(TRIM,box,cls);
   const note=el('small','',box);
   const update=()=>{
     for(const [f,line] of lines)line.textContent=f.name+': '+words(f.items,c?.checked);
     note.textContent=(c?.checked?'Isto se izostavlja i iz ranijih koraka. Što je na nekoj slici bilo vidljivo, vidi se i dalje. ':list.length?'Isto vrijedi za ranije korake. ':'')+NOTE;
   };
   update();return {box:c,update,get checked(){return !!c?.checked;}};
 }
 const withoutData=(v,d=v)=>outgoing(v,d,false),withData=(v,d=v)=>outgoing(v,d,true);
 const TELL={stats:'Kopija sadrži i podatke iz Statistike: svaki odgovor iz tablice, i iz ranijih koraka.',coding:'Kopija sadrži i prijepise iz Analize teksta: riječi ispitanika, i iz ranijih koraka, prije zamjene imena.'};
 const SENT={
   stats:['Statistika ide bez tablice s odgovorima: primatelj vidi slike i nalaz. Točke na slici mogu pokazati pojedine odgovore.','Uključeni su podaci iz Statistike: primatelj vidi svaki odgovor iz tablice, i iz ranijih koraka.'],
   coding:['Analiza teksta ide bez prijepisa: primatelj vidi slike i nalaz, a riječi ispitanika ostaju na uređaju.','Uključeni su prijepisi iz Analize teksta: primatelj vidi riječi ispitanika i tvoje bilješke u tom studiju. Raniji koraci nose samo ono što i zadnji, bez imena koja si zamijenio. Citati kraći od četiri riječi iz uklonjenih prijepisa ne prepoznaju se: provjeri nazive i bilješke.']
 };
 const kinds=d=>[...new Set(holders(d).map(q=>q[1]))];
 const tell=(d,parent)=>{for(const k of kinds(d))el('p',TELL[k],parent);};
 // What the recipient gets, in one text.
 const sent=(d,data)=>kinds(d).map(k=>SENT[k][data?1:0]).join(' ');
 // The one choice, always unticked at first.
 function pick(text,parent,cls=''){const l=el('label','',parent,cls),c=el('input','',l);c.type='checkbox';el('span',text,l);return c;}
 const choose=(parent,cls)=>pick(CHOICE,parent,cls);
 return {held,hasData,withoutData,withData,withoutHidden,review,words,NOTE,ready,loaded,pick,TRIM,whole,sent,tell,choose,get:key=>modules.get(key),register,valid,paint,record,advance,stacks,fork,keys:()=>Array.from(modules.keys())};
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
 const latest=()=>frames.at(-1)?.media.state;
 const stack=Pro10.stacks(frames);
 // Steps of a studio with `lean` are saved without what earlier steps hold; two states are the same when nothing else differs.
 const saved=()=>frames.map(f=>f.media.state),full=s=>s&&Pro10.whole(d,key,s),same=s=>JSON.stringify(s&&spec.lean?spec.lean(s):s);
 let latestText=same(latest()),deadline=0;
 let state=structuredClone(seedState||full(latest())||spec.initial());
 if(!Pro10.valid(key,state))return toast('Nije moguće otvoriti podatke studija.');
 const area=modal(name10(key),'pro10');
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
   const content=structuredClone(full(latest()));await addProBoard10(d,canvas10(key,content),key,content,boardId);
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
 el('strong','Raniji korak',editing);el('p','Za nastavak od ovog mjesta napravi varijantu. Izvorni rad zadržava sve korake.',editing);
 btn('Napravi varijantu',()=>branch(),'go10',editing);
 btn('Natrag na zadnji korak',()=>live(),'',editing);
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
    history.hidden=!reviewing;fork.hidden=!frames.length;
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
    size+=len;latestText=same(row.media.state);
    Pro10.advance(stack,frames.length,row.media.op);
    frames.push(row);d.strokes.push(row);cursor=frames.length-1;persist();
    if(size>38000000||d.strokes.length>=45000)report('Približavaš se granici za prijenos. Nekomprimirani rad zauzima '+(size/1000000).toFixed(1).replace('.',',')+' od 42 MB. Spremi kopiju.');
    return true;
 }
 function commit(label='Izmjena',op='change'){
   if(disposed||reviewing)return false;
   if(!Pro10.valid(key,state)){report('Provjeri unesene vrijednosti prije spremanja.');return false;}
   if(op==='change'&&same(state)===latestText){repaint();return true;}
   Ink.input.drop();
   const ok=add(Pro10.record(key,spec.lean?spec.lean(state,saved()):state,label,n,op));if(!ok)return false;
   sync();repaint();return true;
 }
 function ensure(){
   if(reviewing||!commit('Stanje rada'))return false;
   flush();return true;
 }
 function detach(){Ink.input.drop();if(typeof cleanup==='function')cleanup();cleanup=null;}
 function fresh(){
   view.replaceChildren();canvas=el('canvas','',view);canvas.width=1200;canvas.height=720;
   canvas.setAttribute('aria-label',fields[key].title+' · radna površina');
 }
 function mount(refused=''){
   detach();fresh();panel.replaceChildren();controls.replaceChildren();report('');
   const cv=canvas,model=state;
   const point=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*360/r.height];};
   cleanup=spec.mount({state,canvas,panel,tools:controls,point,commit:label=>cv===canvas&&model===state&&commit(label),paint:()=>{if(cv===canvas)repaint();},report,save:flush,history:saved,size:()=>size,refused});
   sync();repaint();
 }
 function restore(again){
   const {kept,redo}=stack;const j=again?redo.at(-1):kept.at(-2);
   if(j===undefined||reviewing)return;
   state=structuredClone(full(frames[j].media.state));spec.renew?.(state,saved());
   const ok=commit(again?'Ponovljena promjena':'Poništena promjena',again?'redo':'undo');if(!ok)state=structuredClone(full(latest()));
   const box=view.closest('#dialog'),y=box?.scrollTop,why=ok?'':(again?'Ponavljanje':'Poništavanje')+' nije spremljeno: povijest ovog rada je puna.';
   mount(why);if(box)box.scrollTop=y;
   // Mounting clears the message, so a refusal is said again. A studio that shows `refused` itself keeps the student in place.
   if(why){report(why);if(!spec.refused)box?.querySelector('.proAlert10')?.scrollIntoView({block:'nearest'});}
 }
 function halt(){clearTimeout(tid);playingNow=false;if(!disposed)sync();}
 function seek(i){
   if(!reviewing){reviewing=true;detach();fresh();}
   cursor=Math.min(frames.length-1,Math.max(0,i));sync();repaint();
 }
 function live(){halt();reviewing=false;cursor=frames.length-1;state=structuredClone(full(latest()));mount();}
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
 function hidden(){if(document.hidden)flush();}
 if(!frames.length&&!add(Pro10.record(key,state,firstLabel,n,'start'))){close();return;}
 if(!d.studio)d.studio=key;
 selectPaper(n);
 stopPro10=()=>{
   // A field still being typed in gets no `change` when the dialog closes; the studio saves it first.
   cleanup?.closing?.();disposed=true;clearTimeout(tid);detach();flush();window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden);
   if(doc===d){paintedID=0;renderedSheets.clear();profileKey='';plan();resize();applyTools();}
 };
 window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hidden);
 mount();
}
