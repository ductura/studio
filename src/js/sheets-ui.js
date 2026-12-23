'use strict';
// A single chronological stroke log. Each paper gets its own undo stack and paint surface.
let paperID=1,paintedID=0,bySheet=new Map(),redoSheets=new Map();
let solo=0,previousView='ink',sheetBarKey='';
const figureCache=new WeakMap();
const renderedSheets=new Map();
function selectPaper(n){
 paperID=n;
 const undoKey=doc.studio==='art'?n+'.'+level:n;
 if(!redoSheets.has(undoKey))redoSheets.set(undoKey,[]);
 Platno.redo=redoSheets.get(undoKey);
 if(doc!==sample){
  try{localStorage.setItem(session+'.sheet.'+doc.id,String(n));}catch{}
 }
}
function resetSheets(d){
 solo=0;paintedID=0;renderedSheets.clear();redoSheets=new Map();sheetBarKey='';bySheet=new Map();
 let remembered=0;try{remembered=Number(localStorage.getItem(session+'.sheet.'+d.id));}catch{}
 selectPaper(Papers.ids(d).includes(remembered)?remembered:(d.openSheet||Papers.firstWithInk(d)));
}
function screenSheet(){
 return solo||(review?Papers.at(timeline.parts,position):paperID);
}
function showSheet(n,keepView=false){
 if(draft)finish(null);
 if(review||solo)toEdit();
 editor.blur();selectPaper(n);
 if(!keepView&&view==='text')changeView('both');
 resize();syncSheets();
}
function createSheet(){
 if(draft)finish(null);
 if(review||solo)toEdit();
 if(doc===sample){useDoc(newDoc(false),'ink');return;}
 if(Kartice13.refuse(doc))return;
 const ids=Papers.ids(doc);
 const n=ids.at(-1)+1;
 if(!Papers.valid(n))return;
 doc.pages=[...ids,n];
 showSheet(n);if(tool==='eraser'){Platno.tool='pen';applyTools();}
 storeDoc();toast('Otvorena je skica '+n+'.',true);
}
function startOne(n){
 if(!Papers.strokes(doc,n).length)return;
 if(review||solo)toEdit();
 previousView=view;selectPaper(n);solo=n;Platno.position=0;
 changeView('ink');plan();resize();play();
}
function syncSheets(){
 const bar=$('sketchBar');bar.hidden=doc===sample;
 if(bar.hidden)return;
 const n=screenSheet(),ids=Papers.ids(doc);
 const exists=!!(review?textFrame:editor).querySelector('[data-fig="'+n+'"]');
 $('currentSheet').textContent='Skica '+n;
 $('newSheet').disabled=review;
 $('insertSheet').disabled=review||!bySheet.get(n)?.length;
 const label=exists?'U tekstu':'U tekst';
 if($('insertSheet').getAttribute('aria-label')!==label){
 $('insertSheet').setAttribute('aria-label',label);
 $('insertSheet').lastElementChild.textContent=label;
 $('insertSheet').title=exists?'Pronađi ovu skicu u tekstu':'Umetni skicu u tekst';
 $('insertSheet').firstElementChild.replaceWith(iconEl(exists?'check':'image'));
 }
 const key=ids.join(',')+':'+n+':'+review+':'+solo;
 if(key===sheetBarKey)return;
 sheetBarKey=key;
 const strip=$('sheetList');strip.replaceChildren();
 if(ids.length>1){
   for(const id of ids){
    const button=btn(String(id),()=>showSheet(id),'sheetDot',strip);
    button.setAttribute('aria-pressed',String(n===id));
    button.setAttribute('aria-label','Otvori skicu '+id);
    button.disabled=review;
   }
   requestAnimationFrame(()=>{
    const b=strip.querySelector('[aria-pressed=true]');
    if(b)strip.scrollLeft=Math.max(0,b.offsetLeft+b.offsetWidth/2-strip.clientWidth/2);
   });
 }
}
function openSheets(inserting=false){
 if(playing)pause();
 const source=review?visibleNote():doc;
 const container=modal(inserting?'Umetni skicu':'Skice u bilješci','sheets');
 if(!review)btn('Nova skica',()=>{close();createSheet();});
 if(!inserting&&Stranice.ima(source))btn('Izvezi PDF s bilješkama',()=>pdfIzvoz(source),'minor');
 const gallery=el('div','',container,'gallery');
 const later=drawGradually(gallery);
 for(const n of Papers.ids(source)){
   const drawings=Papers.strokes(source,n);
   if(review&&!drawings.length)continue;
   const box=el('section','',gallery,'sketchItem');
   const chosen=n===screenSheet();if(chosen)box.classList.add('current');
   const card=btn('',()=>{close();if(inserting)insertSketch(n);else showSheet(n);},'sketchTile',box);
   card.setAttribute('aria-label',(inserting?'Umetni skicu ':'Prikaži skicu ')+n);
   card.disabled=inserting&&!drawings.length;
   const windowBox=el('span','',card,'drawPreview');
   if(drawings.length)later(windowBox,()=>sketchCanvas(drawings,0,500));
   else windowBox.replaceChildren(iconEl('pen'));
   const desc=el('span','',card,'sketchDesc');
   const b=el('b','Skica '+n,desc);
   if(chosen)b.append(iconEl('check'));
   el('small',Media.page(drawings[0])?'PDF stranica '+drawings[0].media.page+(drawings.length>1?' · '+displayCount(drawings.length-1):''):drawings.some(s=>s.media)?'Promjene · '+drawings.length:drawings.length?displayCount(drawings.length):'Prazan papir',desc);
   const actions=el('div','',box,'sheetActions');
   if(!review){
     const preview=btn('',()=>{close();startOne(n);},'miniAct',actions);
     preview.replaceChildren(iconEl('play'));el('span','Reproduciraj',preview);
     preview.setAttribute('aria-label','Reproduciraj skicu '+n);preview.disabled=!drawings.length;
   }
   const save=btn('',()=>png(source,n),'miniAct',actions);save.replaceChildren(iconEl('image'),'PNG');save.disabled=!drawings.length;
   save.setAttribute('aria-label','Izvezi skicu '+n+' kao PNG');
   if(review)card.disabled=true;
 }
 if(!gallery.children.length)el('p','U ovom trenutku još nema poteza.');
 if(review)btn('Natrag na bilješku',()=>{close();toEdit();},'minor');
}
// A thumbnail is drawn when its card comes near the view, one per frame, so a long note does not freeze the gallery.
// Cards on screen go first, and one scrolled past waits until it comes back.
function drawGradually(root){
 const jobs=new Map(),near=new Set();let busy=false,seen=null;
 const draw=box=>{
   near.delete(box);seen?.unobserve(box);
   try{box.appendChild(jobs.get(box)());}catch{box.replaceChildren(iconEl('image'));}// one bad sheet does not stop the others
 };
 function next(){
   busy=root.isConnected&&near.size>0;if(!busy)return;
   const view=root.getBoundingClientRect();
   const shown=box=>{const r=box.getBoundingClientRect();return r.bottom>view.top&&r.top<view.bottom;};
   draw([...near].find(shown)??near.values().next().value);
   requestAnimationFrame(()=>setTimeout(next));
 }
 // Without the observer every card is drawn at once, as before.
 if(typeof IntersectionObserver!=='undefined')seen=new IntersectionObserver(list=>{
   for(const e of list)if(e.isIntersecting)near.add(e.target);else near.delete(e.target);
   if(!busy&&near.size){busy=true;requestAnimationFrame(()=>setTimeout(next));}
 },{root,rootMargin:'160px 0px'});
 return (box,job)=>{jobs.set(box,job);if(seen)seen.observe(box);else draw(box);};
}
function insertSketch(n){
 if(review||doc===sample)return;
 const existing=editor.querySelector('[data-fig="'+n+'"]');
 if(!Papers.strokes(doc,n).length&&!existing){
   editor.blur();showSheet(n);toast('Nacrtaj skicu i odaberi „U tekst”.');return;
 }
 if(!existing&&Kartice13.refuse(doc))return;
 selectPaper(n);
 if(view==='ink')changeView('both');
 resize();
 if(existing){reveal(existing);syncSheets();return;}
 focusSaved();
 // An image insertion never consumes the student's selected text.
 const sel=getSelection();if(sel?.rangeCount&&!sel.isCollapsed)sel.collapseToEnd();
 Platno.changed=true;Rich.insertHTML(editor,Draft.figure(n)+'<br>');
 recordText('figure');refreshArt(n);syncSheets();
 const fig=editor.querySelector('[data-fig="'+n+'"]');
 if(fig){editor.blur();reveal(fig);toast('Skica '+n+' prati tvoje izmjene.',true);}
 else toast('Postavi pokazivač u tekst i pokušaj ponovno.');
}
function decorateArt(root,t=null,only=null,force=false){
 const replay=t!==null;
 for(const fig of root.querySelectorAll('[data-fig]')){
   const n=Number(fig.dataset.fig);if(only&&only!==n)continue;
   const parts=bySheet.get(n)||[];
   const count=replay?Papers.upper(parts,t,'end'):parts.length;
   const last=parts[count-1]?.s;
   const cached=figureCache.get(fig);
   if(!force&&cached&&cached.last===last&&cached.len===count&&cached.theme===options.light)continue;
   let image=renderedSheets.get(n);
   if(!image||image.last!==last||image.len!==count||image.theme!==options.light||image.replay!==replay){
     const strokes=parts.slice(0,count).map(p=>p.s);
     const canvas=strokes.length?sketchCanvas(strokes,+options.light,replay?750:1150):null;
     image={last,len:count,theme:options.light,replay,url:canvas?'url('+canvas.toDataURL()+')':'none'};
     renderedSheets.set(n,image);
   }
   figureCache.set(fig,image);
   fig.style.setProperty('--figure',image.url);
   fig.setAttribute('aria-label','Skica '+n);
   fig.title=replay?'Skica '+n:'Otvori skicu '+n;
   fig.setAttribute('role','img');
 }
}
function reveal(target){
 const box=target.getBoundingClientRect(),scroll=scrollText.getBoundingClientRect();
 const smooth=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 scrollText.scrollTo({top:Math.max(0,scrollText.scrollTop+box.top-scroll.top-14),behavior:smooth?'smooth':'instant'});
 target.classList.remove('located');void target.offsetWidth;target.classList.add('located');
 setTimeout(()=>target.classList.remove('located'),1750);
}
function replayResult(root,row,current,index){
 let part;
 if(row.sheet)part=bySheet.get(row.sheet)?.[0];
 else{
   const range=document.createRange();range.selectNodeContents(root);
   if(row.e===root)range.collapse(true);else range.setEndBefore(row.e);
   const before=range.toString().replace(/\u200b/g,'').length;
   const leading=(row.e.textContent||'').replace(/\u200b/g,'').search(/\S/);
   const offset=before+Math.max(0,leading)+Math.max(0,index);
   const change=Versions.origin(current.body,current.edits,offset);
   part=timeline.events?.[change];
 }
 if(!part){toast('Za taj dio nema snimljene promjene.');return;}
 close();editor.blur();seekTo(part.start);play();
}
function findInNote(){
 if(playing)pause();
 const root=review?textFrame:editor;
 const current=visibleNote();
 const content=modal('Sadržaj i pretraživanje','outline');
 const wrap=el('div','',content,'findNote');wrap.replaceChildren(iconEl('search'));
 const input=el('input','',wrap);input.type='search';input.spellcheck=false;input.placeholder='Pronađi riječ, naslov ili skicu';input.setAttribute('aria-label','Traži u ovoj bilješci');
 const sub=el('small','',content);sub.setAttribute('aria-live','polite');
 const results=el('div','',content,'outlineList');
 const container=document.createElement('section');container.innerHTML=Draft.safe(current.body||'');
 const blocks=Draft.blocks(container),sections=Papers.sections(blocks);
 const rows=[];
 let heading=0;
 for(const e of root.querySelectorAll('p,h1,h2,h3,blockquote,li,div,tr,[data-fig]')){
   if(e.matches('.cursor'))continue;
   const sheet=e.dataset.fig?Number(e.dataset.fig):0;
   const h=/^H[1-3]$/.test(e.tagName);
   const title=sheet?'Skica '+sheet:(e.cells?[...e.cells].map(c=>c.textContent).join(' '):e.textContent||'').replace(/\u200b/g,'').trim();
   if(!title||(!h&&!sheet&&e.querySelector('p,h1,h2,h3,li,blockquote,div,tr')))continue;
   rows.push({e,sheet,title,h,section:h?sections[heading++]:null});
 }
 if(!rows.length&&Versions.bodyText(current.body))rows.push({e:root,title:(root.textContent||'').replace(/\u200b/g,'').trim()});
 const normalized=r=>Versions.fold(r.title);
 function filter(){
   const term=Versions.fold(input.value.trim());
   const structured=rows.some(r=>r.h||r.sheet);
   const matched=rows.filter(r=>term?normalized(r).includes(term):!structured||r.h||r.sheet);
   sub.textContent=term?'Broj rezultata · '+matched.length:structured?'Naslovi i skice':'Odlomci';
   results.replaceChildren();results.scrollTop=0;
   if(!matched.length)el('p',term?'Nema rezultata za ovaj upit.':'Dodaj tekst ili umetni skicu pa ovdje pronađi taj dio.',results,'noResults');
   for(const r of matched){
     const row=el('div','',results,'outlineRow');
     const go=btn('',()=>{
       close();
       if(r.sheet&&!review)showSheet(r.sheet);
       requestAnimationFrame(()=>reveal(r.e));
     },'jump',row);
     const label=r.sheet?iconEl('image'):r.h?'H'+r.e.tagName[1]:'¶';
     el('span','',go,'level').replaceChildren(label);
     const copy=el('span','',go,'jumpText');
     const index=term?normalized(r).indexOf(term):-1;
     if(index>=0){
       const left=Math.max(0,index-32);
       copy.textContent=(left?'…':'')+r.title.slice(left,index);
       el('mark',r.title.slice(index,index+term.length),copy);
       copy.append(document.createTextNode(r.title.slice(index+term.length,index+term.length+90)));
     }else copy.textContent=r.title;
     if((r.sheet?current.strokes.some(s=>Papers.key(s)===r.sheet):current.edits?.length)){
       const watch=btn('',()=>replayResult(root,r,current,index),'fromHere',row);
       watch.title='Pokreni reprodukciju odavde';
       watch.setAttribute('aria-label','Reproduciraj od mjesta · '+r.title);
       watch.replaceChildren(iconEl('play'));
     }
     if(r.section){
       const part=Papers.inSection(blocks,r.section);
       const act=btn('U rad',()=>transfer(part.text,current,part),'sectionAction',row);
       act.setAttribute('aria-label','Pripremi poglavlje '+r.title+' za rad');
     }
   }
 }
 if(innerWidth>710&&!matchMedia('(pointer:coarse)').matches)input.focus();
 input.onfocus=fitShelf;input.onblur=()=>requestAnimationFrame(fitShelf);input.oninput=filter;input.onkeydown=e=>{if(e.key==='Enter')results.querySelector('.jump')?.click();};filter();
}
$('newSheet').onclick=createSheet;
$('sketchMenu').onclick=()=>openSheets();
$('insertSheet').onclick=()=>insertSketch(paperID);
$('findHere').onclick=findInNote;
document.addEventListener('keydown',e=>{
 if(!dialog.open&&view!=='ink'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();findInNote();}
});
