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
 function holders(v,out=[]){
   if(Array.isArray(v)){if(typeof v[0]!=='number')for(const q of v)holders(q,out);}
   else if(v&&typeof v==='object'){
     if(v.kind==='pro10'&&held(v.mode,v.state))out.push([v,v.mode]);
     else if(v.pro&&held(v.pro.mode,v.pro.state))out.push([v,v.pro.mode]);
     else for(const k of Object.keys(v))if(k!=='p')holders(v[k],out);
   }
   return out;
 }
 const hasData=v=>holders(v).length>0;
 // A copy without collected data. It throws when a state cannot be closed, so an export never falls back to the open one.
 async function withoutData(v){
   const copy=structuredClone(v),list=holders(copy);
   for(const mode of new Set(list.map(q=>q[1])))if(!modules.has(mode))await Ucitavanje.studio(mode);
   for(const [i,[at,mode]] of list.entries()){
     const own=at.kind==='pro10'?at:at.pro;own.state=modules.get(mode).closed(own.state);
     if(own!==at)at.src=canvas10(mode,own.state).toDataURL('image/png');
     if(i%25===24)await new Promise(r=>setTimeout(r));
   }
   return copy;
 }
 const tell=(d,parent)=>{if(hasData(d))el('p','Kopija sadrži i podatke iz Statistike: svaki odgovor iz tablice, i iz ranijih koraka.',parent);};
 // The one choice, always unticked at first.
 function choose(parent,cls=''){const l=el('label','',parent,cls),c=el('input','',l);c.type='checkbox';el('span',CHOICE,l);return c;}
 return {held,hasData,withoutData,tell,choose,get:key=>modules.get(key),register,valid,paint,record,advance,stacks,fork,keys:()=>Array.from(modules.keys())};
})();
function registerStudio10(key,api){Pro10.register(key,api);}
if(typeof module!=='undefined')module.exports={Pro10,registerStudio10};
let stopPro10=null;
// Refused changes (cap or invalid state), by work, studio and sheet. They stay here until saved or given up, so closing a
// studio does not throw them away; leaving the page with some still here asks first.
const unsaved10=new Map();
if(typeof window!=='undefined')window.addEventListener('beforeunload',e=>{if(unsaved10.size)e.preventDefault();});
// A dialog that hands the work on says that the unsaved change is not in it.
if(typeof Kuke!=='undefined')Kuke.omotaj('modal',original=>function(title,page){
 const box=original.apply(this,arguments);
 if(['kopija13','izvoz12','transfer','send8','share11','plain8','sync11'].includes(page)&&[...unsaved10.keys()].some(k=>page==='kopija13'||page==='sync11'||k.startsWith(doc.id+'|')))
  el('p','Izmjena u studiju nije spremljena i nema je u onome što ovdje izvoziš ili šalješ.',box,'warning11');
 return box;
});
// The texts of `now` that the saved state does not have, so that they can be copied.
function changedTexts10(now,old,out=[]){
 if(typeof now==='string'){if(now!==old&&now.trim()&&!now.startsWith('data:'))out.push(now);}
 else if(now&&typeof now==='object')for(const k of Object.keys(now))changedTexts10(now[k],old?.[k],out);
 return out;
}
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
 const alert=$('trakaPoruka');
 const right=el('div','',area,'proRight10'),panel=el('div','',right,'proForm10');
 const editing=el('div','',right,'proRead10');editing.hidden=true;
 el('strong','Raniji korak',editing);el('p','Za nastavak od ovog mjesta napravi varijantu. Izvorni rad zadržava sve korake.',editing);
 btn('Napravi varijantu',()=>branch(),'go10',editing);
 btn('Natrag na zadnji korak',()=>live(),'',editing);
 let canvas,cleanup,playingNow=false,cursor=frames.length-1,tid=0,dirty=false,delay=0,reviewing=false,disposed=false;
 let size=new Blob([JSON.stringify(payload(d))]).size;
 // A message stays until the next saved change; one given in the same moment as that change stays.
 let justSaid=false;
 let lastSaid='';
 const report=t=>{t=String(t||'');if(!t&&alert.textContent!==lastSaid)return;lastSaid=t;poruka(t);if(t){justSaid=true;setTimeout(()=>{justSaid=false;},0);}};
 // "Nije spremljeno": a lasting mark at the bottom of the studio, which no message can cover, until a step is saved.
 const id10=d.id+'|'+key+'|'+n,bar=el('div','',$('trakaStalno'),'proUnsaved14'),said=el('div','',bar);said.setAttribute('role','status');
 const why=el('div','',bar,'proWhy14'),acts=el('div','',bar,'proActs14'),texts=el('details','',bar),textsBox=(el('summary','Nespremljeni tekst',texts),el('textarea','',texts));
 textsBox.readOnly=true;textsBox.rows=4;textsBox.setAttribute('aria-label','Nespremljeni tekst');
 const again=btn('Pokušaj spremiti',()=>{commit('Spremljena izmjena');},'sigBtn10',acts),onward=btn('Nastavi u novoj bilješci',()=>continueNew(),'go10',acts);
 btn('Vrati na spremljeno',()=>{unblock();live();report('Vraćeno na zadnje spremljeno stanje.');},'sigBtn10',acts);
 btn('Kopiraj tekst',()=>{textsBox.select();navigator.clipboard?.writeText(textsBox.value).then(()=>report('Tekst je kopiran.'),()=>report('Označi tekst i kopiraj ga ručno.'));},'sigBtn10',texts);
 const blocked=()=>unsaved10.has(id10);
 function show10(){
  const held=unsaved10.get(id10);bar.toggleAttribute('data-on',!!held);why.hidden=acts.hidden=!held;
  // The live region stays in the page while empty, so that its first text is read.
  if(!held){said.replaceChildren();texts.hidden=true;return;}
  // The live region changes only when the reason does, so it is read once.
  if(said.dataset.why!==held.why){said.dataset.why=held.why;said.replaceChildren();el('strong','Nije spremljeno. ',said);said.append(held.why);}
  why.textContent=held.full?'Nastavi u novoj bilješci iz sadašnjeg stanja. Ona dobiva samo ovo stanje; tekst, druge skice i ranija povijest ostaju u izvorniku, koji se ne mijenja.':'Ispravi označeno pa se sprema samo.';
  onward.hidden=!held.full;const list=latest()?changedTexts10(held.state,latest()):[];texts.hidden=!list.length;textsBox.value=list.join('\n\n');
 }
 // The picture follows the screen state too, so that it does not disagree with the fields beside it.
 function block(reason,full){unsaved10.set(id10,{state,why:reason,full});show10();sync();if(full)repaint();}
 function unblock(){if(!unsaved10.delete(id10))return;delete said.dataset.why;show10();sync();}
 show10();
 async function continueNew(){
  if(!Pro10.valid(key,state))return;
  const copy=Object.assign(newDoc(false),{name:uniqueTitle(d.name.slice(0,39)+' · nastavak'),studio:key});
  if(d.ratio!==undefined)copy.ratio=d.ratio;
  if(typeof setParent11==='function')setParent11(copy,d,Date.now(),'Nastavak iz sadašnjeg stanja');
  copy.strokes.push(Pro10.record(key,state,'Nastavak iz sadašnjeg stanja',1,'start'));
  try{await Media.load(copy);}catch{report('Nije moguće prikazati sve izvore. Izvornik ostaje sačuvan.');return;}
  if(disposed||!area.isConnected)return;
  unblock();close();useDoc(copy,'ink');storeDoc(copy);openPro10(key,copy);
  toast('Nastavljaš u novoj bilješci. Izvornik sa svom poviješću nije mijenjan.');
 }
 const repaint=()=>{
   if(disposed||!canvas)return;
   const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);Pro10.paint(c,key,reviewing?frames[cursor].media.state:state);
   if(typeof Pristup13!=='undefined')Pristup13.opisi(canvas,key,reviewing?frames[cursor].media.state:state);
 };
 function sync(){
    const h=stack;undo.disabled=reviewing||blocked()||h.kept.length<2;redo.disabled=reviewing||blocked()||!h.redo.length;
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
 let warned=false;
 function add(row,json=JSON.stringify(row.media.state)){
    const len=(typeof Compact11!=='undefined'?Compact11.size(row,json):new Blob([JSON.stringify(row)]).size)+(d.strokes.length?1:0);
    if(size+len>42000000||d.strokes.length>=49500){
      const reason='Povijest ovog rada je puna: Studio čuva do 49 500 koraka skiciranja i 42 MB.';
      // At opening there is no studio to mark yet.
      if(frames.length)block(reason,true);else toast(reason);
      return false;
    }
    size+=len;latestText=json;
    Pro10.advance(stack,frames.length,row.media.op);
    frames.push(row);d.strokes.push(row);cursor=frames.length-1;persist();
    if(!warned&&(size>38000000||d.strokes.length>=45000))warned=true,report('Približavaš se granici za prijenos. Nekomprimirani rad zauzima '+(size/1000000).toFixed(1).replace('.',',')+' od 42 MB. Spremi kopiju.');
    return true;
 }
 function commit(label='Izmjena',op='change'){
   if(disposed||reviewing)return false;
   if(!Pro10.valid(key,state)){block('Provjeri unesene vrijednosti prije spremanja.',false);return false;}
   const json=JSON.stringify(state);
   if(op==='change'&&json===latestText){unblock();repaint();return true;}
   if(!justSaid&&alert.textContent)report('');
   const ok=add(Pro10.record(key,state,label,n,op),json);if(!ok)return false;
   unblock();
   sync();repaint();return true;
 }
 function ensure(){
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
   // A change that could not be saved is still the state being worked on.
   const held=unsaved10.get(id10);if(held)held.state=state=structuredClone(held.state);
   const cv=canvas,model=state;
   const point=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*360/r.height];};
   cleanup=spec.mount({state,canvas,panel,tools:controls,point,commit:label=>cv===canvas&&model===state&&commit(label),paint:()=>{if(cv===canvas)repaint();},report,save:flush});
   sync();repaint();show10();
 }
 function restore(again){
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
 function hidden(){if(document.hidden)flush();}
 if(!frames.length&&!add(Pro10.record(key,state,firstLabel,n,'start'))){close();return;}
 if(!d.studio)d.studio=key;
 selectPaper(n);
 stopPro10=()=>{
   disposed=true;clearTimeout(tid);detach();flush();report('');bar.remove();
   if(blocked())toast('Zadnje izmjene u studiju nisu spremljene. Otvori isti studio da ih spremiš ili kopiraš.');window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden);
   if(doc===d){paintedID=0;renderedSheets.clear();profileKey='';plan();resize();applyTools();}
 };
 window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hidden);
 mount();
}
