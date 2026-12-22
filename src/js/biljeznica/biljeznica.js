// Paket js/notebook.js (P-048, Platno K7): ES modul, ulaz src/js/biljeznica.mjs. Kod je isti kao u klasičnoj skripti; mijenja se samo
// mjesto imena: ono što druge skripte čitaju izlaže biljeznica/most.js (export niže), `exportNote` živi u `Kuke`, a usmjeravanje po
// adresi (zadnji dio nekadašnje skripte) je funkcija `pokreni()` koju ulaz zove nakon mosta. Tijelo `pokreni()` nije uvučeno, da
// razlika prema klasičnoj skripti ostane čitljiva.
import { T } from './stanje.js';
import { visibleText } from './duljina.js';
Object.assign(Kuke,{exportNote});
const app=$('app'),editor=$('editor'),textFrame=$('replayText'),scrollText=$('scrollText');
const viewButtons=[...document.querySelectorAll('#modes button')];
const TOO_LONG='Bilješka bi bila predugačka pa taj dio nije umetnut. Nastavi u novoj bilješci.';
const countWords=n=>n+' '+(n%10===1&&n%100!==11?'riječ':'riječi');
const textOf=Versions.bodyText;
function noteSummary(d){
 const parts=[];if(d.board?.length)parts.push('Platno · '+d.board.length);
 if(d.body)parts.push(countWords(Draft.words(textOf(d.body))));
 if(d.strokes.length){const num=Papers.ids(d).length;parts.push(num>1?num+' '+(num%10>=2&&num%10<=4&&!([12,13,14].includes(num%100))?'skice':'skica'):d.strokes.some(s=>s.media)?'promjene '+d.strokes.length:displayCount(d.strokes.length));}
 return parts.join(' · ')||'Bez sadržaja';
}
function changeView(name){
 if(T.view===name)return;
 if(draft)finish(null);
 if(name==='ink')editor.blur();
 T.view=app.dataset.view=name;
 for(const b of viewButtons)b.setAttribute('aria-pressed',String(b.dataset.view===T.view));
 if(doc!==sample){
  doc.view=name;
  try{localStorage.setItem(session+'.view.'+doc.id,name);}catch{}
 }
}
function createNote(){
 const v=T.view;
 Kuke.useDoc(studioSheet(doc.studio),v);
 if(v==='text')focusAtEnd();
 else toast('Nova bilješka je spremna.');
}
function loadWriting(d,mode){
 let saved=null;try{saved=localStorage.getItem(session+'.view.'+d.id);}catch{}
 if(!['ink','text','both'].includes(saved))saved=null;
 const chosen=mode||saved||(d.edits?.length?(d.strokes.length?'both':'text'):'ink');
 editor.innerHTML=Draft.safe(d.body||'')||'<p><br></p>';showFormulas(editor);
 editor.hidden=false;textFrame.hidden=true;textFrame.replaceChildren();
 T.selection=null;T.undoWriting=[];T.redoWriting=[];T.idx=0;T.written='';T.lastInput=0;T.lastReplay=-1;T.composing=false;
 scrollText.scrollTop=0;changeView(chosen);refreshArt();updateWriting();syncFormat();
}
function showReplayView(){
 if(doc===sample||solo)return;
 const desired=doc.edits?.length&&doc.strokes.length?'both':doc.edits?.length?'text':'ink';
 if(document.activeElement===editor)editor.blur();
 if(T.view!==desired&&T.view!=='both')changeView(desired);
}
for(const b of viewButtons)b.onclick=()=>{
 const next=b.dataset.view;
 if(doc===sample&&next!=='ink'){Kuke.useDoc(newDoc(false),next);}
 else{if(review)toEdit();changeView(next);resize();}
 if(next==='text')focusSaved();
};
function updateWriting(){
 const empty=!(editor.textContent||'').trim()&&!editor.querySelector('[data-fig]');
 editor.dataset.empty=String(empty);
 if(!editor.dataset.placeholder)editor.dataset.placeholder='Počni pisati…';
 $('undoText').disabled=!T.undoWriting.length||review;
 $('redoText').disabled=!T.redoWriting.length||review;
 $('transfer').disabled=(!doc.strokes.length&&!doc.body)||(review&&position<=0);
 $('embed').disabled=review;
 if(!review)$('words').textContent=countWords(Draft.words(editor.innerText||editor.textContent));
 for(const b of $('format').querySelectorAll('button'))b.disabled=review;
}
function renderWriting(reset){
 if(!review){
   editor.hidden=false;textFrame.hidden=true;T.idx=0;T.written='';T.lastReplay=-1;return;
 }
 if(T.view==='ink')return;
 editor.hidden=true;textFrame.hidden=false;
 const events=timeline.events||[];
 if(reset||doc!==T.previousDoc||T.idx>events.length||T.idx&&position<events[T.idx-1].start){
   T.idx=0;T.written='';T.lastReplay=-1;T.previousDoc=doc;
 }
 while(T.idx<events.length&&events[T.idx].start<=position&&position>0){
   T.written=Draft.apply(T.written,events[T.idx++].s.e);
 }
 // Embedded drawings follow the current point in the shared timeline.
 if(T.lastReplay===T.idx&&!T.written.includes('data-fig='))return;
 if(T.lastReplay!==T.idx){
   try{textFrame.innerHTML=Draft.safe(T.written);}catch{textFrame.textContent='Preskočena je nečitljiva promjena.';}
   T.lastReplay=T.idx;showFormulas(textFrame);
   const wc=Draft.words(textFrame.innerText||textFrame.textContent);$('words').textContent=countWords(wc);
   if(!T.idx)scrollText.scrollTop=0;
   else{
     const e=events[T.idx-1].s.e;
     const prefix=visibleText(T.written.slice(0,e.pos+e.add.length));
     let index=prefix.length;
     const it=document.createTreeWalker(textFrame,NodeFilter.SHOW_TEXT);let n;
     while(n=it.nextNode()){
       if(index<=n.length){
         const r=document.createRange();r.setStart(n,index);r.collapse(true);
         const q=r.getBoundingClientRect(),box=scrollText.getBoundingClientRect(),base=textFrame.getBoundingClientRect();
         if(q.height){
           let pointer=el('span','',textFrame,'cursor');pointer.style.cssText='left:'+(q.x-base.x)+'px;top:'+(q.y-base.y)+'px;height:'+q.height+'px;';
           if(q.bottom>box.bottom-16||q.top<box.top+8)scrollText.scrollTop+=q.y-box.top-box.height*.45;
         }
         break;
       }
       index-=n.length;
     }
   }
 }
 if(T.written.includes('data-fig='))decorateArt(textFrame,position);
}
import { setupColors, syncColors, boxOptions } from './oblik.js';
import { setupInsert, syncTable, tableInput, pasteRich } from './umetni.js';
import { showFormulas } from './zadaci.js';
function keepRange(){
 const s=window.getSelection();
 if(!review&&s?.rangeCount&&editor.contains(s.anchorNode)&&editor.contains(s.focusNode)){
   T.selection=s.getRangeAt(0).cloneRange();
 }
}
function focusAtEnd(){
 editor.focus({preventScroll:true});
 const range=document.createRange(),s=getSelection();range.selectNodeContents(editor);range.collapse(false);
 s.removeAllRanges();s.addRange(range);keepRange();
}
function focusSaved(){
 if(review)toEdit();
 const saved=T.selection;
 if(!saved||!editor.contains(saved.commonAncestorContainer)){focusAtEnd();return;}
 editor.focus({preventScroll:true});const s=getSelection();s.removeAllRanges();s.addRange(saved);keepRange();
}
function syncFormat(){
 if(review)return;
 let style=Rich.block(editor);
 $('blockStyle').firstElementChild.textContent=({h1:'Naslov',h2:'Podnaslov',h3:'Naslov 3',blockquote:'Citat'})[style]||'Odlomak';
 for(const b of document.querySelectorAll('#format [data-cmd]'))b.setAttribute('aria-pressed',String(editor.contains(getSelection()?.anchorNode)&&Rich.state(editor,b.dataset.cmd)));
 $('quote').setAttribute('aria-pressed',String(style==='blockquote'));
 syncColors(editor);syncTable(editor);
}
document.addEventListener('selectionchange',()=>{if(editor.contains(getSelection()?.anchorNode)){keepRange();syncFormat();}});
function recordText(kind='typing',history=true){
 if(doc===sample||review)return;
 let html=Rich.stored(Draft.clean(editor));
 const old=doc.body||'';
 if(old===html){updateWriting();return;}
 // Predugačak tekst se ne prima: takva bilješka se nakon ponovnog otvaranja ne bi mogla prikazati.
 if(html.length>Draft.MAX_BODY&&html.length>old.length){
   editor.replaceChildren(...new DOMParser().parseFromString(Draft.safe(old)||'<p><br></p>','text/html').body.childNodes);showFormulas(editor);focusAtEnd();updateWriting();
   toast(TOO_LONG);return;
 }
 if(watcher?.word){stopConnect();toast("Praćenje Worda zaustavljeno je zbog izmjene u Studiju.");}
 const now=Date.now();
 if(history){
   if(!T.undoWriting.length||T.previousType!==kind||now-T.lastInput>950||!['insertText','deleteContentBackward','deleteContentForward'].includes(kind))T.undoWriting.push(old);
   if(T.undoWriting.length>120)T.undoWriting.shift();
   T.redoWriting=[];
 }
 T.lastInput=now;T.previousType=kind;
 if(!doc.edits)doc.edits=[];
 doc.edits.push(Draft.delta(old,html,now,kind));
 doc.body=html;
 Kuke.plan();Kuke.storeDoc();keepRange();syncFormat();
 if(html.includes('data-fig='))decorateArt(editor);
 if(html.includes('data-math'))showFormulas(editor);
}
// Prije naredbe koja mijenja tekst ili bilješku: riječ koja se još sastavlja prvo dobiva svoj korak u povijesti.
// Kad je druga kartica preuzela rad, ovdje je stari objekt: zapis bi njime zamijenio noviji.
function finishWord(){
 if(!T.composing)return;
 T.composing=false;const saved=docs.get(doc.id);
 if(saved&&saved!==doc||Kartice13.readOnly(doc))return;
 recordText('composition');
}
Kuke.omotaj('useDoc',useDoc=>function(...a){finishWord();return useDoc.apply(this,a);});// zapis ide u bilješku iz koje se izlazi
function historyText(isRedo){
 if(review||doc===sample)return;
 finishWord();
 const stack=isRedo?T.redoWriting:T.undoWriting;
 if(!stack.length)return;
 (isRedo?T.undoWriting:T.redoWriting).push(doc.body||'');
 editor.innerHTML=stack.pop()||'<p><br></p>';focusAtEnd();recordText(isRedo?'redo':'undo',false);T.lastInput=0;
}
$('undoText').onclick=()=>historyText(false);$('redoText').onclick=()=>historyText(true);
editor.onbeforeinput=e=>{
 Platno.changed=true;
 if(tableInput(editor,e))return;
 if(['insertParagraph','deleteContentBackward'].includes(e.inputType)&&e.cancelable&&Rich.leaveBox(editor,e.inputType)){e.preventDefault();recordText('format');return;}
 if(/^history(Undo|Redo)$/.test(e.inputType)&&e.cancelable){e.preventDefault();historyText(e.inputType==='historyRedo');}
};
editor.oninput=e=>{
 if(e.inputType==='insertParagraph')Rich.paragraphs(editor);
 // `isComposing` se čita uz svaki unos: naredba usred riječi može prekinuti sastavljanje bez događaja compositionend.
 T.composing=!!e.isComposing&&e.inputType!=='insertFromComposition';
 if(!T.composing)recordText(T.pasting?'paste':e.inputType||'typing');
};
// Preglednici nemaju svojstva oncompositionstart i oncompositionend, pa ovdje mora biti addEventListener: bez njega se
// zadnja riječ s tipkovnice koja sastavlja slova (Android, diktiranje, japanski) ne bi zapisala do sljedećeg unosa.
editor.addEventListener('compositionstart',()=>{T.composing=true;});
editor.addEventListener('compositionend',finishWord);
// Izlazak iz aplikacije ili zatvaranje usred riječi: tipkovnica ne mora javiti kraj, pa se napisano zapisuje odmah.
const unfinished=()=>{if(T.composing){finishWord();T.composing=true;}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfinished();},true);
window.addEventListener('pagehide',unfinished,true);
editor.onblur=()=>{finishWord();keepRange();};
editor.onpaste=e=>{
 if(pasteRich(editor,e.clipboardData)){e.preventDefault();return;}
 e.preventDefault();const plain=e.clipboardData?.getData('text/plain');if(!plain)return;
 // Svaki redak postaje odlomak; ono što sigurno ne stane ne umeće se (umetanje bi trajalo minutama).
 if(plain.length+7*(plain.split('\n').length-1)>Draft.MAX_BODY){toast(TOO_LONG);return;}
  finishWord();T.pasting=true;Platno.changed=true;Rich.insertText(editor,plain);recordText('paste');keepRange();T.pasting=false;
};
editor.ondrop=e=>e.preventDefault();
editor.onkeydown=e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyText(e.shiftKey);return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();historyText(true);}
};
scrollText.onclick=e=>{
 const fig=e.target.closest('[data-fig]');
 if(!review&&fig){
   e.preventDefault();editor.blur();showSheet(+fig.dataset.fig);return;
 }
 if((e.target===scrollText||e.target===$('writingPage'))&&!review)focusAtEnd();};
$('format').onmousedown=e=>e.preventDefault();
$('writingFoot').onmousedown=e=>e.preventDefault();
function format(cmd,value=null){
 if(review)return;
 finishWord();focusSaved();Platno.changed=true;Rich.format(editor,cmd,value);recordText('format');keepRange();syncFormat();
}
for(const b of document.querySelectorAll('#format [data-cmd]'))b.onclick=()=>format(b.dataset.cmd);
$('quote').onclick=()=>format('formatBlock',$('quote').getAttribute('aria-pressed')==='true'?'p':'blockquote');
$('blockStyle').onclick=()=>{
 keepRange();Kuke.modal('Stil odlomka');
 for(const [key,name] of [['p','Odlomak'],['h1','Naslov'],['h2','Podnaslov'],['h3','Naslov 3'],['blockquote','Citat']]){
   const b=opt(key==='blockquote'?'quote':'letters',name,'',()=>{close();format('formatBlock',key);});
   b.firstElementChild.nextSibling.style.fontSize=({p:16,h1:24,h2:21,h3:18,blockquote:16})[key]+'px';
 }
 boxOptions(editor,format);
};
$('embed').onclick=()=>{
 if(T.view==='text'&&Papers.ids(doc).length>1){openSheets(true);return;}
 insertSketch(paperID);
};
function sketchCanvas(strokes,theme=1,max=1400,frameStrokes=strokes){
 const c=document.createElement('canvas');
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const s of frameStrokes){
   if(s.tool==='eraser')continue;
   for(const p of s.p){
     x0=Math.min(x0,p[0]-s.w);x1=Math.max(x1,p[0]+s.w);y0=Math.min(y0,p[1]-s.w);y1=Math.max(y1,p[1]+s.w);
   }
 }
 if(!Number.isFinite(x0)){x0=y0=0;x1=300;y1=180;}
 const pad=Math.max(frameStrokes.some(s=>s.g==='measure')?34:14,Math.max(x1-x0,y1-y0)*.05);
 const w=x1-x0+pad*2,h=y1-y0+pad*2,s=Math.min(3,max/Math.max(w,h));
 // Rukopis ili gumica preko AI crteža mogu prekriti natpis u samoj slici, pa ga tada nosi i rub ispod nje. Sličice su premale za tekst.
 const told=max<300?[]:Board.sheetOrigins(frameStrokes),strip=told.length&&(frameStrokes.some(q=>!q.media)||!frameStrokes.findLast(q=>q.media).media.ai)?Math.max(18,Math.round(w*s*.035)):0;
 c.width=Math.ceil(w*s);c.height=Math.ceil(h*s)+strip;
 const context=c.getContext('2d');context.setTransform(s,0,0,s,(pad-x0)*s,(pad-y0)*s);
 Ink.compose(context,strokes,palette[theme]);
 context.resetTransform();context.globalCompositeOperation='destination-over';context.fillStyle=theme?'#ffffff':'#121314';context.fillRect(0,0,c.width,c.height);
 if(strip){
  context.globalCompositeOperation='source-over';context.fillRect(0,c.height-strip,c.width,strip);context.fillStyle=theme?'#3a3d40':'#c9c4b8';
  context.font=Math.round(strip*.62)+'px Georgia, serif';context.textAlign='center';context.textBaseline='middle';
  context.fillText(Board.originText(Board.mergeOrigin(told,'')),c.width/2,c.height-strip/2,c.width*.96);
 }
 return c;
}
function refreshArt(id){
 decorateArt(editor,null,id,true);
 if(review)decorateArt(textFrame,position,null,true);
}
// Android shrinks the page itself; on a phone on its side only the tallest height seen at this width tells that the keyboard is open.
const tallest={width:0,height:0};
function keyboard(){
 const vv=window.visualViewport;
 if(tallest.width!==innerWidth)Object.assign(tallest,{width:innerWidth,height:0});
 tallest.height=Math.max(tallest.height,innerHeight);
 const full=innerWidth>innerHeight&&innerWidth<=1050&&tallest.height<=500?tallest.height:innerHeight;
 const open=vv&&document.activeElement===editor&&full-vv.height>115;
 const opened=open&&!document.body.classList.contains('keyboard');
 document.body.classList.toggle('keyboard',!!open);
 app.style.height=open?Math.round(vv.height)+'px':'';
 app.style.transform=open?'translateY('+Math.round(vv.offsetTop)+'px)':'';
 if(opened)requestAnimationFrame(showCaret);
}
// The keyboard and the hidden bars change the text area under the caret; bring its line back into view.
function showCaret(){
 const at=getSelection();if(!at?.rangeCount||!editor.contains(at.focusNode))return;
 const range=document.createRange();range.setStart(at.focusNode,at.focusOffset);
 const node=at.focusNode.nodeType===1?at.focusNode:at.focusNode.parentElement;
 const line=range.getClientRects()[0]||node.getBoundingClientRect(),box=$('scrollText').getBoundingClientRect();
 if(line.bottom>box.bottom-8)$('scrollText').scrollTop+=line.bottom-box.bottom+8;
 else if(line.top<box.top+8)$('scrollText').scrollTop-=box.top+8-line.top;
}
window.visualViewport?.addEventListener('resize',keyboard);window.visualViewport?.addEventListener('scroll',keyboard);
editor.addEventListener('focus',keyboard);editor.addEventListener('blur',()=>requestAnimationFrame(keyboard));
function blocksOf(html){
 const root=document.createElement('section');root.innerHTML=Draft.safe(html);
 return Draft.blocks(root).filter(b=>b.style!=='art');
}
// Stavke odabrane unutar popisa ostaju u popisu, da izvoz zna jesu li za označavanje i jesu li označene.
function inList(range,root){
 const part=range.cloneContents(),at=range.commonAncestorContainer;
 if(!/^[UO]L$/.test(at.nodeName)||!root.contains(at))return part;
 const list=at.cloneNode(false),outer=document.createDocumentFragment();list.append(part);outer.append(list);return outer;
}
function selectedParagraphs(){
 if(review){
   const s=getSelection();
   if(s?.rangeCount&&!s.isCollapsed&&textFrame.contains(s.anchorNode)&&textFrame.contains(s.focusNode))
     return blocksOf(Draft.clean(inList(s.getRangeAt(0),textFrame)));
   return [];
 }
 keepRange();
 if(!T.selection||T.selection.collapsed||!editor.contains(T.selection.commonAncestorContainer))return [];
 const b=blocksOf(Draft.clean(inList(T.selection,editor)));
 if(b.length===1){
   const container=T.selection.startContainer.parentElement?.closest('p,h1,h2,h3,blockquote,li');
   if(container&&editor.contains(container))b[0].style=container.localName;
 }
 return b;
}
function runHtml(r){
 let t=Draft.esc(r.text).replace(/\n/g,'<br>');
 if(r.math)t=Draft.math(r.text);
 if(r.c)t='<span data-ink="'+r.c+'" style="color:#'+Draft.INKS[r.c][1]+'">'+t+'</span>';
 if(r.h)t='<mark data-mark="'+r.h+'" style="background:#'+Draft.MARKERS[r.h][1]+'">'+t+'</mark>';
 if(r.u)t='<u>'+t+'</u>';
 if(r.i)t='<em>'+t+'</em>';
 return r.b?'<strong>'+t+'</strong>':t;
}
function htmlOfBlocks(blocks){
 let list='',box,out='';
 for(const b of blocks){
   const tag=['h1','h2','h3','li','blockquote'].includes(b.style)?b.style:'p';
   if(list&&(b.rows||b.box!==box||b.boxStart)){out+='</ul>';list='';}
   if(b.box!==box||b.boxStart){
     if(box)out+='</div>';
     box=b.box;if(box){const [name,fill]=Draft.BOXES[box];out+='<div data-box="'+box+'" style="background:#'+fill+';border:1px solid #8C8C8C;padding:6px 12px"><p><strong>'+name+'</strong></p>';}
   }
   if(b.rows){
     out+='<table border="1" style="border-collapse:collapse"><tbody>'+b.rows.map(r=>'<tr>'+r.map(c=>{const t=c.head?'th':'td';return '<'+t+' style="padding:4px 8px">'+c.runs.map(runHtml).join('')+'</'+t+'>';}).join('')+'</tr>').join('')+'</tbody></table>';
     continue;
   }
   const kind=tag!=='li'?'':b.check?'<ul data-check="" style="list-style:none">':'<ul>';
   if(kind!==list){out+=(list?'</ul>':'')+kind;list=kind;}
   out+='<'+tag+(b.check==='done'?' data-done=""':'')+'>';
   out+=b.runs.map(runHtml).join('');
   out+='</'+tag+'>';
 }
 return out+(list?'</ul>':'')+(box?'</div>':'');
}
async function copyBlocks(snapshot,tally,wrap){
 const text=Draft.plainText(snapshot);
 try{
   if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write){
     const formatted=new Blob([htmlOfBlocks(snapshot)],{type:'text/html'});
     const plain=new Blob([text],{type:'text/plain'});
     await navigator.clipboard.write([new ClipboardItem({'text/plain':plain,'text/html':formatted})]);
   }else await navigator.clipboard.writeText(text);
   tally.textContent='Tekst je kopiran. Zalijepi ga u svoj rad.';
 }catch{
   wrap.querySelector('textarea')?.remove();
   const box=el('textarea','',wrap);box.value=text;box.readOnly=true;box.style.width='100%';box.focus();box.select();
   const done=Rich.copy();if(done)box.remove();
   tally.textContent=done?'Odabrani tekst je kopiran.':'Odaberi Kopiraj na označenom tekstu.';
 }
}
function transfer(selected=selectedParagraphs(),source=visibleNote(),section=null){
 if(doc===sample){Kuke.exportNote();return;}
 if(source.body?.includes('data-math'))Ucitavanje.treba('formula').catch(()=>{}); // Word dobiva jednadžbe
 const root=document.createElement('section');root.innerHTML=Draft.safe(source.body||'');
 const blocks=section?.pieces||Draft.blocks(root),all=blocks.filter(b=>b.style!=='art');
 const subset=!!selected.length;
 const artIds=(section?section.ids:Papers.ids(source)).filter(n=>source.strokes.some(s=>Papers.key(s)===n));
 if(!all.length&&!source.strokes.length){toast('Za prijenos odaberi trenutak s tekstom ili crtežom.');return;}
 const list=subset?selected:all;
 const box=Kuke.modal('Pripremi za Ducturu','transfer');
 if(review&&position<timeline.end)el('div','Prikaz na '+displayTime(position)+' · bez kasnijih izmjena',box,'momentLabel');
 const flags=[],pictures=[];
 let snapshot=[];
 if(list.length){
  const toolbar=el('div','',box,'row');
  el('span',section?'Odabrano poglavlje':subset?'Označeni tekst':'Odaberi odlomke',toolbar);
  if(subset)btn('Cijela bilješka',()=>transfer([],source),'subbtn',toolbar);
  else btn('Odaberi sve',function(){
   const value=!flags.every(f=>f.checked);for(const f of flags)f.checked=value;sync();
  },'subbtn',toolbar);
  const wrap=el('div','',box,'listbox');
  for(const block of list){
    const row=el('label','',wrap,'para'),check=el('input','',row);
    check.type='checkbox';check.checked=subset||list.length===1;check.onchange=sync;flags.push(check);
    const txt=el('span','',row);if(block.box)row.dataset.box=block.box;
    if(block.boxStart)el('small',Draft.BOXES[block.box][0],txt,'boxName14');
    for(const run of block.runs){
      let t=el('span',run.text,txt);
      if(run.b||block.style.startsWith('h'))t.style.fontWeight=700;
      if(run.i||block.style==='blockquote')t.style.fontStyle='italic';
      if(run.u)t.style.textDecoration='underline';
      if(run.c)t.dataset.ink=run.c;
      if(run.h)t.dataset.mark=run.h;
    }
  }
  if(artIds.length){
    const artList=el('div','',box,'exportDrawings');
    for(const n of artIds){
      const label=el('label','',artList,'artPick');
      const include=el('input','',label);include.type='checkbox';include.onchange=sync;
      include.setAttribute('aria-label','Uključi skicu '+n+' u DOCX');
      const desc=el('span','Skica '+n,label);
      el('small','Uključi u DOCX',desc);
      const thumb=el('span','',label,'thumb');
      thumb.appendChild(sketchCanvas(Papers.strokes(source,n),1,170));
      pictures.push({include,n});
      const dl=btn('',()=>png(source,n),'saveArt',artList);dl.innerHTML=icon('image')+'PNG';
      dl.setAttribute('aria-label','Izvezi skicu '+n+' kao PNG');
    }
  }
  const tally=el('small','',box,'totalWords');tally.setAttribute('role','status');
  const actions=el('div','',box,'group actions');
  const saveButton=btn('Izvezi DOCX',()=>{
    const art=[];
    for(const {include,n} of pictures){
      if(!include.checked)continue;
      const index=subset&&!section?snapshot.length:Papers.artPosition(blocks,n,flags.map(f=>f.checked));
      const canvas=sketchCanvas(Papers.strokes(source,n),1,1500);
      const png=Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]),x=>x.charCodeAt(0));
      art.push({width:canvas.width,height:canvas.height,index,png});
    }
    const blob=WordFile.create(snapshot,art);
    if(blob.size>2000000){tally.textContent='Za uvoz do 2 MB odaberi manje odlomaka ili izostavi sliku.';return;}
    Kuke.download(blob,art.length?'Tekst-i-skice.docx':'Tekst-za-rad.docx');tally.textContent='DOCX je pripremljen za uvoz.';
  },'primary',actions);
  const copy=btn('Kopiraj tekst',()=>copyBlocks(snapshot,tally,wrap),'',actions);
  function sync(){
    wrap.querySelector('textarea')?.remove();
    snapshot=list.filter((_,i)=>flags[i].checked);
    if(!subset)toolbar.lastChild.textContent=flags.every(f=>f.checked)?'Odznači sve':'Odaberi sve';
    const marked=pictures.filter(p=>p.include.checked).length;
    tally.textContent=countWords(Draft.words(snapshot.map(Draft.plain).join(' ')))+(marked?' · odabrane skice '+marked:'')+' · bez povijesti izmjena';
    saveButton.disabled=copy.disabled=snapshot.length===0;
  }
  sync();
  el('p',artIds.length?'Word zadržava crteže. U Ducturi uvezi tekst iz DOCX-a, a crteže umetni zasebno kao PNG.':'U editoru odaberi „Uvezi tekst iz datoteke” i pregledaj odlomke prije potvrde.',box,'fine');
 }else{
   for(const n of artIds)opt('image','Izvezi skicu '+n+' (.png)','Za umetanje putem opcije „Slika…”',()=>png(source,n));
 }
 el('small','Ništa se ne šalje automatski.');
}
$('transfer').onclick=()=>transfer();
async function backup(d=doc){
  const data=payload(d);const text=JSON.stringify(data);let hash=null;
  try{hash=await digest(text);}catch{}
  const snap=JSON.parse(text);const proof=hash?await proof7(snap):null;
  const blob=new Blob([JSON.stringify({format:'ductura-note-3',data:snap,sha256:hash,proof})],{type:'application/json'});
  Kuke.download(blob,data.name+'.json');
}
// P-007: nešifrirana kopija je sporedna mogućnost; šifrirana (.dkopija) je zadana. Izvoz traži izričitu potvrdu sadržaja.
function plainCopy8(d,back,run){
  const b=Kuke.modal('Nešifrirana kopija','plain8');
  el('strong',d.name,b,'name8');
  Board.tell(d,b);
  el('p','Datoteka .json nije šifrirana. Svatko tko je dobije može je pročitati bez koda. Zadana je šifrirana kopija (.dkopija).',b);
  el('p','U nešifriranoj kopiji su i dijelovi koje si obrisao, nacrti, izmjene poslije pauze, privatni komentari i cijeli tijek mentorstva s nacrtima odgovora.',b);Bilj13.bezZvuka(b);
  // Sharing goes to someone else, so it asks about collected answers; a copy for oneself has them and says so.
  const ask=run&&Pro10.hasData(payload(d)),label=el('label','',b),yes=el('input','',label);yes.type='checkbox';
  el('span','Razumijem što datoteka sadrži i želim je izvesti nešifriranu.',label);
  const data=ask?Pro10.choose(b):null;
  if(ask)el('small','Bez toga iz Statistike izlaze samo slika i nalaz, bez tablice s odgovorima. Točke na slici mogu pokazati pojedine odgovore.',b);else Pro10.tell(d,b);
  const extra=run?Pro10.review(d,b):null;if(extra?.box)extra.box.onchange=extra.update;
  const go=btn('Izvezi nešifriranu kopiju',()=>{if(run)run(!data||data.checked,!!extra?.checked);else{close();backup(d);}},'minor',b);go.disabled=true;
  yes.onchange=()=>{go.disabled=!yes.checked;};
  btn('Natrag',back||close,'primary',b);
}
function exportNote(){
 if(playing)pause();
 const selection=selectedParagraphs();
 Kuke.modal('Prijenos i spremanje');
 const source=visibleNote();
 if(review&&position<timeline.end)el('div','Prikaz na '+displayTime(position),$('contents'),'momentLabel');
 if(doc!==sample&&(source.body||source.strokes.length))opt('file','Pripremi za Ducturu',selection.length?'Označeni tekst ili odlomci':'Odabrani odlomci i crtež',()=>transfer(selection,source));
 if(Papers.strokes(source,screenSheet()).length)opt('image','Skica '+screenSheet()+' za rad (.png)','Prikazani crtež na bijeloj podlozi',()=>{const id=screenSheet();close();png(source,id);});
 const item=latestItem(source,screenSheet());
 const itemOut=item&&(Studiji.exportLabel(item)||exportsFor[item.kind]);
 if(itemOut&&!Papers.strokes(source,screenSheet()).some(s=>s.tool==='eraser')){
   opt(item.kind==='pro10'?item.mode:item.kind,itemOut,'Trenutačna verzija bez rukopisnih bilježaka',()=>{close();saveItem(item);});
   if(item.kind==='model'){
     const scale=item.shape==='walls'?source.ratio||50:1;
     opt('model','Model za 3D ispis (.stl)',scale>1?'U milimetrima, u mjerilu 1 : '+scale:'Stvarna veličina u milimetrima',()=>{close();saveStl(item,{scale});});
   }
 }
 if(!item&&['tech','arch'].includes(doc.studio)&&Papers.strokes(source,screenSheet()).length){
   const n=screenSheet();
   if(Papers.strokes(source,n).some(s=>s.tool==='eraser'))el('small','Nakon uporabe gumice dostupan je samo izvoz crteža kao PNG. SVG i DXF bi zadržali obrisane linije.');
   else{
     opt('measureSet','Vektorski nacrt (.svg)',doc.studio==='arch'?'Mjerilo 1 : '+(doc.ratio||50):'Veličina u milimetrima',()=>{close();saveVector(source,n);});
     opt('measureSet','Nacrt za CAD (.dxf)','Stvarne mjere u milimetrima, slojevi i kote'+(doc.studio==='arch'?' · natpisi za 1 : '+(doc.ratio||50):''),()=>{close();saveDxf(source,n);});
   }
 }
 if(doc.body||doc.strokes.length||doc.edits?.length||doc.board?.length||doc.links?.length||doc.audit?.length){
   opt('lock','Šifrirana kopija (.dkopija)','Zadano: cijeli rad s privatnim komentarima i odvojenim kodom',()=>lockedCopy8(doc),undefined,true);
   opt('wave','Nešifrirana kopija (.json)','Samo uz potvrdu: čitljiva bez koda',()=>plainCopy8(doc,Kuke.exportNote));
 }
 if(doc!==sample)opt('play','Obrana rada','Odaberi faze za prezentaciju i komentare',()=>defenseMenu8());
 opt('link7','Ductura Connect','Uvoz u rad, privatnost i prijenos',()=>connectMenu());
 opt('open','Uvezi datoteku','Slika, 3D model, tekst ili izvorni kod',fileMenu);
 opt('open','Uvezi kopiju','Kopija s drugog uređaja',()=>{close();$('upload').click();});
 if(!document.documentElement.hasAttribute('data-portable')){
    const button=opt('book','Rad bez interneta','Preuzmi praznu bilježnicu za računalo',()=>{
      Kuke.modal('Rad bez interneta');
      el('p','Spremi aplikaciju kao HTML datoteku i otvori je u pregledniku na računalu. Za pisanje i reprodukciju nije potrebna veza.');
      el('p','Datoteka ne sadržava tvoje bilješke. Za prijenos izvezi nešifriranu kopiju (.json) i uvezi je u lokalnu bilježnicu.');
      el('small','Lokalna pohrana ovisi o pregledniku i mjestu datoteke. Sačuvaj zasebnu kopiju važnih bilježaka.');
      btn('Preuzmi aplikaciju (.html)',()=>{
        if(typeof portableApp!=='string'){el('small','Pričekaj da se bilježnica učita pa pokušaj ponovno.');return;}
        Kuke.download(new Blob([portableApp],{type:'text/html;charset=utf-8'}),'Ductura-biljeznica.html');
      });
      btn('Povratak',Kuke.exportNote,'minor');
    });
    button.classList.add('offline');
 }
}
const requestedView=new URLSearchParams(location.search);
const startBoth=requestedView.get('prikaz')==='oboje'||document.documentElement.hasAttribute('data-portable');
function pokreni(){
startStudio();setupColors(editor,format);setupInsert(editor,{record:recordText,focus:focusSaved,format});
if(!location.search||requestedView.get('prikaz')==='projekti'||requestedView.get('primjer')==='studio11'){
 home11(requestedView.get('primjer')==='studio11'?'examples':'all');
}else if(['kuca','tijek','stablo','privatnost'].includes(requestedView.get('primjer'))){
 Ucitavanje.treba('studiji','obrana').then(()=>({kuca:project11,tijek:replay11,stablo:tree11,privatnost:share11})[requestedView.get('primjer')](house11()));
}else if(requestedView.get('prikaz')==='oporavak'){
 recovery11(null);
}else if(requestedView.get('prikaz')==='uredaji'){
 deviceMenu();if(!doc.body&&!doc.strokes.length)Platno.changed=false;
}else if(requestedView.get('primjer')==='dorada'||!location.search&&document.documentElement.hasAttribute('data-revise-demo')){
 example10();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(Pro10.get(requestedView.get('studio'))||Ucitavanje.neucitan(requestedView.get('studio'))){
 startPro10(requestedView.get('studio'));try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('prikaz')==='projekt'){
 bridge10();
}else if(requestedView.get('prikaz')==='plan'){
 roadmap10();
}else if(requestedView.get('primjer')==='tragovi'){
 boardOpen(true,true);try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('primjer')==='mentorstvo'||!location.search&&document.documentElement.hasAttribute('data-mentor-demo')){
 demoMentor9();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('prikaz')==='mentorstvo'){
 mentorIntro9();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('primjer')==='obrana'){
 sampleDefense8();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('prikaz')==='obrana'){
 defenseMenu8();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('primjer')==='platno'){
 boardOpen(true);try{history.replaceState(null,'',location.pathname);}catch{}
}else if(['portfelj','connect','predlosci'].includes(requestedView.get('prikaz'))){
 ({portfelj:portfolio,connect:connectMenu,predlosci:templates})[requestedView.get('prikaz')]();try{history.replaceState(null,'',location.pathname);}catch{}
}else if([...Design.modes,...Media.fields].includes(requestedView.get('primjer'))){
 const mode=requestedView.get('primjer');
 chooseStudy(mode,true);
 if(requestedView.get('pregled')==='usporedi')journey(true);
 else if(requestedView.get('pregled')==='alat')openDesk();
 try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('prikaz')==='uvoz'){
 fileMenu();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(requestedView.get('prikaz')==='studiji'){
 studios();try{history.replaceState(null,'',location.pathname);}catch{}
}else if(['biljeska','let'].includes(requestedView.get('primjer'))){
 Kuke.useDoc(requestedView.get('primjer')==='let'?flightExample(newDoc(false)):notebookDemo(newDoc(false),sample),'both');
 const second=Number(requestedView.get('sekunda'));
 if(Number.isFinite(second)&&second>0)seekTo(second*1000);
 try{history.replaceState(null,'',location.pathname);}catch{}
}else if(document.documentElement.hasAttribute('data-portable')&&!requestedView.has('prikaz')){
 studios();
}else if(startBoth){
 const empty=newDoc(false);Platno.doc=empty;resetSheets(doc);
 loadWriting(empty,'both');Kuke.plan();resize();applyTools();
}

document.body.classList.remove('boot11');
}
// Ono što druge (klasične) skripte čitaju: živi izvoz, a globalna imena postavlja biljeznica/most.js. Popis mora biti jednak
// MOST_BILJEZNICA (osim kuka); test/moduli.test.mjs to provjerava.
export {
 app,editor,textFrame,scrollText,countWords,noteSummary,changeView,createNote,loadWriting,showReplayView,updateWriting,
 renderWriting,showFormulas,focusSaved,recordText,sketchCanvas,refreshArt,transfer,backup,plainCopy8,requestedView,startBoth,pokreni
};
