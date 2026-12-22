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
 // `checked`: the caller has just validated this state. A studio may give a faster copy(state) than structuredClone.
 function record(key,state,label,sheet,op='change',checked=false){
    if(!checked&&!valid(key,state))throw Error('state');
    const copy=(modules.get(key).copy||structuredClone)(state);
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
 const CHOICE='Uključi podatke (cijela tablica bit će vidljiva primatelju)';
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
 // A copy without collected data. It throws when a state cannot be closed, so an export never falls back to the open one.
 const withoutData=v=>rewritten(v,held,(mode,state)=>modules.get(mode).closed(state));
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
 // `max` shortens a row that collects many steps. The note about the data belongs to one studio's items only.
 const words=(items,cut,max=Infinity)=>{
   const list=q=>{const all=[...new Set(q)];return all.slice(0,max).join('; ')+(all.length>max?' i još '+(all.length-max):'');};
   const kept=items.filter(q=>!cut||!q.cut),gone=cut?items.filter(q=>q.cut):[];
   const stays=cut&&kept.some(q=>q.data)?' (ide i dalje; izostavlja se samo bez podataka)':'',named=list(kept.map(v=>v.text))+stays;
   if(!gone.length)return named;
   return [kept.length?'Ide uz sliku: '+named+'.':'','Izostavljeno: '+list(gone.map(v=>v.text.replace(/: „.*”( i još \d+)?$/,'')))+'.'].filter(Boolean).join(' ');
 };
 const NOTE='Popis ne mora biti potpun: u zapisu mogu ostati i drugi dijelovi koje slika ne pokazuje, npr. potezi ispod kasnijih poteza ili slojeva.';
 // A picture inside a drawing (own photo, plot) loads late; a copy of the drawing waits for it.
 async function ready(mode,state){await modules.get(mode)?.ready?.(state);}
 // The same question for a caller that cannot wait (print from the browser menu).
 const loaded=(mode,state)=>modules.get(mode)?.loaded?.(state)??true;
 const TRIM='Izostavi ono što se ne vidi na slikama';
 // For a copy of the whole work: what goes along with each figure and the choice, or null when there is nothing to say.
 // `included`: whether the collected data go along; what exists only with them is named only then.
 function review(d,parent,cls='',included=()=>false){
   const list=figures(d),any=holders(payload(d),spare).length>0;
   // Earlier steps can carry what the latest figures do not.
   const earlier=holders(payload(d),(mode,state)=>found(mode,state).length>0);
   if(!list.length&&!any&&!earlier.length){
     // Nothing was detected, which is not the same as nothing being there.
     if(!holders(payload(d),()=>true).length)return null;
     el('small',NOTE,el('div','',parent,'hid10'));return {box:null,update(){},checked:false};
   }
   const box=el('div','',parent,'hid10'),head=el('strong','Uz slike ide i ono što se na njima ne vidi',box);
   const lines=list.map(f=>[f,el('small','',box)]);let c=null;
   const old=el('small','',box),there=items=>items.filter(q=>!q.data||included());
   if(any)c=pick(TRIM,box,cls);
   const note=el('small','',box);
   const update=()=>{
     // What the lines above name is not repeated; decided by what is shown now, not by what the figures hold.
     let shown=0;const named=new Set(),more=new Map();
     for(const [f,line] of lines){const items=there(f.items);line.hidden=!items.length;line.textContent=f.name+': '+words(items,c?.checked);if(items.length){shown++;for(const q of items)named.add(f.name.slice(f.name.indexOf(' · ')+3)+': '+q.text);}}
     for(const [at,mode] of earlier)for(const q of there(found(mode,(at.kind==='pro10'?at:at.pro).state))){const studio=Studiji.name(mode);if(!named.has(studio+': '+q.text))more.set(studio,(more.get(studio)||new Map()).set(q.text,q));}
     old.hidden=!more.size;old.textContent='Raniji koraci: '+Array.from(more,([studio,q])=>studio+': '+words([...q.values()],c?.checked,3).replace(/\.$/,'')+'.').join(' ');if(more.size)shown++;
     head.hidden=!shown;
     note.textContent=(c?.checked?'Isto se izostavlja i iz ranijih koraka. Što je na nekoj slici bilo vidljivo, vidi se i dalje. ':list.length&&shown?'Isto vrijedi za ranije korake. ':'')+NOTE;
   };
   update();return {box:c,update,get checked(){return !!c?.checked;}};
 }
 // Words for the notices: which studios the data come from, and what the reader sees without them.
 const FROM={stats:'Statistike',calc:'Tablice'};
 function about(v){
   const modes=new Set(holders(v).map(q=>q[1])),stats=modes.has('stats');
   return {from:[...modes].map(m=>FROM[m]).sort().join(' i '),seen:(stats?'sliku i nalaz':'sliku')+(stats?modes.has('calc')?', bez tablice s odgovorima i ostatka Tablice':', bez tablice s odgovorima':', bez ostatka tablice'),
     points:stats?' Točke na slici mogu pokazati pojedine odgovore.':''};
 }
 const without=v=>{const {from,seen,points}=about(v);return 'Bez toga primatelj iz '+from+' vidi samo '+seen+'.'+points;};
 const outcome=(v,included)=>{const {from,seen,points}=about(v);return included?'Uključeni su podaci iz '+from+': primatelj vidi cijelu tablicu, i iz ranijih koraka.':'Podaci iz '+from+' nisu uključeni: primatelj vidi samo '+seen+'.'+points;};
 const tell=(d,parent)=>{if(hasData(d))el('p','Kopija sadrži i podatke iz '+about(d).from+': cijelu tablicu, i iz ranijih koraka.',parent);};
 // The one choice, always unticked at first.
 function pick(text,parent,cls=''){const l=el('label','',parent,cls),c=el('input','',l);c.type='checkbox';el('span',text,l);return c;}
 const choose=(parent,cls)=>pick(CHOICE,parent,cls);
 return {held,hasData,withoutData,withoutHidden,review,words,NOTE,ready,loaded,pick,TRIM,without,outcome,tell,choose,get:key=>modules.get(key),register,valid,paint,record,advance,stacks,fork,keys:()=>Array.from(modules.keys())};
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
 let latestText=JSON.stringify(latest()),deadline=0;
 let state=structuredClone(seedState||latest()||spec.initial());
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
   const ok=add(Pro10.record(key,state,label,n,op,true),json);if(!ok)return false;
   sync();repaint();return true;
 }
 function ensure(){
   if(reviewing||!commit('Stanje rada'))return false;
   flush();return true;
 }
 // A studio may save a step a little later (a large table waits for its results); whatever still waits is saved before the state changes hands.
 function settle(){if(typeof cleanup==='function')cleanup.settle?.();}
 function detach(){if(typeof cleanup==='function')cleanup();cleanup=null;}
 function fresh(){
   view.replaceChildren();canvas=el('canvas','',view);canvas.width=1200;canvas.height=720;
   canvas.setAttribute('aria-label',fields[key].title+' · radna površina');
 }
 function mount(){
   detach();fresh();panel.replaceChildren();controls.replaceChildren();report('');
   const cv=canvas,model=state;
   const point=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*360/r.height];};
   cleanup=spec.mount({state,canvas,panel,tools:controls,point,commit:label=>cv===canvas&&model===state&&commit(label),paint:()=>{if(cv===canvas)repaint();},report,save:flush});
   sync();repaint();
 }
 function restore(again){
   if(!reviewing)settle();
   const {kept,redo}=stack;const j=again?redo.at(-1):kept.at(-2);
   if(j===undefined||reviewing)return;
   state=structuredClone(frames[j].media.state);
   if(!commit(again?'Ponovljena promjena':'Poništena promjena',again?'redo':'undo'))state=structuredClone(latest());
   mount();
 }
 function halt(){clearTimeout(tid);playingNow=false;if(!disposed)sync();}
 function seek(i){
   if(!reviewing){settle();reviewing=true;detach();fresh();}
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
 function leaving(){settle();flush();}
 function hidden(){if(document.hidden)leaving();}
 if(!frames.length&&!add(Pro10.record(key,state,firstLabel,n,'start'))){close();return;}
 if(!d.studio)d.studio=key;
 selectPaper(n);
 stopPro10=()=>{
   settle();disposed=true;clearTimeout(tid);detach();flush();window.removeEventListener('pagehide',leaving);document.removeEventListener('visibilitychange',hidden);
   if(doc===d){paintedID=0;renderedSheets.clear();profileKey='';plan();resize();applyTools();}
 };
 window.addEventListener('pagehide',leaving);document.addEventListener('visibilitychange',hidden);
 mount();
}
