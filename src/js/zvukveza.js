'use strict';
// Zvuk uz bilješke (P-089): slušanje uz bilješku. Dodir na riječ ili potez pušta zvuk iz trenutka kad je nastao, a dok zvuk svira
// istaknuto je ono što se tada pisalo i crtalo. Računa ZvukKarta; ovdje je samo zaslon. Uređivač i platno se ne mijenjaju:
// isticanje su slojevi iznad njih, a dodir se dok traje slušanje ne prosljeđuje ni jednom ni drugom.
const ZvukVeza=(()=>{
 const PREROLL=2000,BEFORE=4000,AFTER=2000;
 // Trajanje zvuka treba samo dijelovima kod kojih su komadi kasnili (ZvukKarta.moment).
 async function measure(recs){
   for(const r of recs)for(const p of r.parts)if(p.bytes&&p.end>p.sure&&p.ms===undefined){
     try{p.ms=ZvukKontejner.dovrsi(await ZvukSpremnik.bytes(r.id,p.n)).ms??NaN;}catch{p.ms=NaN;}
   }
 }
 // Vidljivi tekst uređivača: čvorovi s početkom u nizu i granice odlomaka. Oznaka umetnute skice i znak širine nula se ne broje.
 function readEditor(){
   const nodes=[],breaks=new Set();let text='';
   (function walk(n){
     if(n.nodeType===3){
       const map=[];for(let i=0;i<n.data.length;i++)if(n.data[i]!=='\u200b')map.push(i);
       if(map.length){nodes.push({n,from:text.length,map});text+=map.map(i=>n.data[i]).join('');}
       return;
     }
     if(n.nodeType!==1||n.hasAttribute('data-fig')){breaks.add(text.length);return;}
     const block=/^(p|div|h[1-3]|li|ul|ol|blockquote|br|table|tr|t[hd])$/.test(n.localName);
     if(block)breaks.add(text.length);
     for(const c of n.childNodes)walk(c);
     if(block)breaks.add(text.length);
   })(editor);
   return {nodes,breaks,text};
 }
 // ctx: {recs, rec, svirac, root, say(text), play(recId, part, t)}
 function start(ctx){
   const {svirac}=ctx,d=doc;
   let words=[],byTime=[],drawn=[],dom={nodes:[]},notes=[],alive=true,shown='',down=null,held=0,textOk=true;
   const layer=document.createElement('div');layer.className='zvukTekst';layer.setAttribute('aria-hidden','true');scrollText.append(layer);
   const halo=document.createElement('canvas');halo.className='zvukPotezi';halo.setAttribute('aria-hidden','true');surface.after(halo);
   if(document.activeElement===editor)editor.blur();
   editor.contentEditable='false';
   // Boje, okviri, tablice i poništavanje mijenjaju tekst i bez uređivanja, pa miruju dok se sluša.
   const quiet=['writingTools','undoText','redoText'].map(id=>document.getElementById(id));for(const n of quiet)n.inert=true;
   const nav=document.createElement('div');nav.className='zvukTipke zvukSkok';
   const prev=btn('',()=>step(-1),'',nav);prev.append(iconEl('back'));prev.setAttribute('aria-label','Prethodna bilješka');
   const now=btn('',()=>current&&reveal(current),'zvukSada',nav);
   const next=btn('',()=>step(1),'',nav);next.append(iconEl('next'));next.setAttribute('aria-label','Sljedeća bilješka');
   ctx.root.append(nav);
   const marks=document.createElement('div');marks.className='zvukOznake';marks.setAttribute('aria-hidden','true');ctx.root.querySelector('.zvukStaza').prepend(marks);
   let current=null;

   function build(){
     const trace=ZvukKarta.trace();for(const e of d.edits||[])trace.push(e);
     const src=trace.read();dom=readEditor();
     // Prikaz i zapis moraju biti isti znak po znak; inače bi riječ dobila vrijeme susjedne.
     textOk=src.text===dom.text;
     words=textOk?ZvukKarta.words(src.text,src.at,dom.breaks):[];
     // Ističe se samo ono što je nastalo dok se snimalo, ne i zapisano u stanci tik uz rub.
     const heard=at=>ZvukKarta.moment(ctx.recs,at)?.rec===ctx.rec.id;
     drawn=d.strokes.filter(s=>s.tool!=='eraser'&&!s.media&&heard(s.at));
     byTime=words.filter(w=>w.at!==null&&heard(w.at)).sort((a,b)=>a.at-b.at);
     notes=ZvukKarta.notes(words,d.strokes,ctx.recs);
     prev.disabled=next.disabled=!notes.length;
     drawMarks();update();
   }
   function drawMarks(){
     const total=svirac.state.total,bins=new Set();marks.replaceChildren();
     if(!total)return;
     for(const n of notes)if(n.rec===ctx.rec.id){const i=svirac.parts.indexOf(ctx.rec.parts[n.part]);if(i>=0)bins.add(Math.round((svirac.offset(i)+n.t)/total*200));}
     for(const b of bins){const i=document.createElement('i');i.style.left=b/2+'%';marks.append(i);}
   }
   const spot=i=>{const s=dom.nodes.findLast(x=>x.from<=i);return [s.n,s.map[Math.min(i-s.from,s.map.length-1)]];};
   function range(w){const r=document.createRange(),[a,i]=spot(w.from),[b,j]=spot(w.to-1);r.setStart(a,i);r.setEnd(b,j+1);return r;}
   const snippet=n=>{let s='';for(let i=n.from;i<n.to;i++)s+=(i>n.from&&dom.breaks.has(i)?' ':'')+dom.text[i];s=s.replace(/\s+/g,' ');return s.length>32?s.slice(0,31).trimEnd()+'…':s;};

   // Trenutak po satu koji upravo svira; order: i kad veza nije pouzdana, samo za redoslijed prethodne i sljedeće.
   function clock(order){const s=svirac.state,p=svirac.parts[s.part];return p?order?p.start+s.time:ZvukKarta.wall(p,s.time):null;}
   function update(){
     if(!alive)return;
     const s=svirac.state,at=s.playing||s.position>0?clock():null;
     const lit=at===null?[]:byTime.filter(w=>w.at>=at-BEFORE&&w.at<=at+AFTER);
     const ink=at===null?[]:drawn.filter(x=>x.at<=at+AFTER&&x.at+(x.p.at(-1)?.[2]||0)>=at-BEFORE);
     const key=lit.map(w=>w.from).join()+'|'+ink.map(x=>x.at).join()+'|'+paperID+'|'+view;
     if(key!==shown){shown=key;paint(lit,ink);if(s.playing&&lit.length)follow(lit.at(-1));}
     current=at===null?null:notes.findLast(n=>{const w=clock();const a=n.at,e=n.end;return n.rec===ctx.rec.id&&a<=w+AFTER&&e>=w-BEFORE;})||null;
     const label=!notes.length?'Uz ovu snimku nema bilješki':!current?'Ništa zapisano u ovom trenutku':current.kind==='text'?'„'+snippet(current)+'”':'Skica '+current.sheet;
     if(now.textContent!==label){now.textContent=label;now.setAttribute('aria-label',current?'Zapisano sada: '+label+'. Prikaži':label);}
     now.disabled=!current;
   }
   function paint(lit,ink){
     layer.replaceChildren();
     const box=scrollText.getBoundingClientRect();
     if(view!=='ink')for(const w of lit)for(const q of range(w).getClientRects()){
       const m=document.createElement('i');m.style.cssText='left:'+(q.x-box.x+scrollText.scrollLeft-2)+'px;top:'+(q.y-box.y+scrollText.scrollTop)+'px;width:'+(q.width+4)+'px;height:'+q.height+'px';layer.append(m);
     }
     const w=surface.clientWidth,h=surface.clientHeight,k=surface.width/Math.max(1,w);
     halo.width=surface.width;halo.height=surface.height;halo.style.width=w+'px';halo.style.height=h+'px';
     const c=halo.getContext('2d');c.setTransform(k*viewScale(),0,0,k*viewScale(),k*originX(),k*originY());
     c.strokeStyle=c.fillStyle='rgba(233,194,124,.42)';c.lineCap=c.lineJoin='round';
     for(const s of ink)if(Papers.key(s)===paperID){
       c.lineWidth=s.w+12/viewScale();c.beginPath();
       s.p.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));if(s.p.length===1)c.lineTo(s.p[0][0]+.01,s.p[0][1]);
       c.stroke();
     }
   }
   // Pomiče tekst za zvukom, osim ako ga je student upravo sam pomaknuo.
   function follow(w){if(view==='ink'||performance.now()-held<6000)return;scrollToWord(w);}
   function scrollToWord(w){
     const q=range(w).getBoundingClientRect(),b=scrollText.getBoundingClientRect();
     if(q.top<b.top+8||q.bottom>b.bottom-8)scrollText.scrollTop+=q.top-b.top-b.height*.35;
   }
   function reveal(n){
     if(n.kind==='text'){if(view==='ink'){changeView('both');resize();}scrollToWord(n);}
     else if(n.sheet!==paperID||view==='text')showSheet(n.sheet);
     shown='';update();
   }
   function go(m){ctx.play(m.rec,m.part,Math.max(0,m.t-PREROLL));}
   function step(dir){
     const w=clock(true)??ctx.rec.at;
     const n=dir>0?notes.find(x=>x.at>w+PREROLL+300):notes.findLast(x=>x.at<w+PREROLL-300);
     if(!n)return;
     held=0;ctx.jumped=n;go(n);reveal(n);
   }
   function from(at,unknown){
     if(at===null){ctx.say(unknown);return;}
     const m=ZvukKarta.moment(ctx.recs,at);
     if(m){ctx.say('');held=performance.now();go(m);}else ctx.say('Kad je ovo zapisano, zvuk se nije snimao.');
   }

   function caret(x,y){
     if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);return p&&[p.offsetNode,p.offset];}
     const r=document.caretRangeFromPoint?.(x,y);return r&&[r.startContainer,r.startOffset];
   }
   function tapText(e){
     if(e.target.closest?.('[data-fig]'))return;
     e.preventDefault();e.stopImmediatePropagation();
     if(!textOk){ctx.say('Za ovaj tekst nema pouzdanog vremena.');return;}
     const c=caret(e.clientX,e.clientY),s=c&&dom.nodes.find(x=>x.n===c[0]);if(!s)return;
     let i=s.map.findIndex(k=>k>=c[1]);i=s.from+(i<0?s.map.length:i);
     // Riječ ispod prsta, ne samo najbliža kursoru.
     const near=words.filter(w=>i>=w.from-1&&i<=w.to+1).find(w=>[...range(w).getClientRects()].some(q=>e.clientX>=q.left-6&&e.clientX<=q.right+6&&e.clientY>=q.top-8&&e.clientY<=q.bottom+8));
     if(near)from(near.at,'Ova riječ je umetnuta ili uvezena, pa se ne zna kad je nastala.');
   }
   function pointer(e){
     if(e.target!==surface)return;
     e.stopImmediatePropagation();
     if(e.type==='pointerdown'){if(e.isPrimary)down={x:e.clientX,y:e.clientY,id:e.pointerId};return;}
     if(e.type==='pointercancel'){down=null;return;}
     if(e.type!=='pointerup'||!down||down.id!==e.pointerId)return;
     const p=down;down=null;if(Math.hypot(p.x-e.clientX,p.y-e.clientY)>10)return;
     const r=surface.getBoundingClientRect(),k=viewScale();
     const hit=ZvukKarta.stroke(Papers.strokes(d,paperID),(e.clientX-r.left-originX())/k,(e.clientY-r.top-originY())/k,(e.pointerType==='mouse'?8:16)/k);
     if(hit)from(hit.at,'');
     else if(Papers.strokes(d,paperID).some(s=>s.media))ctx.say('Crtež iz studija nije povezan sa zvukom.');
   }
   function key(e){
     if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
     const inside=ctx.root.contains(e.target);
     if(e.key==='Escape')ctx.close();
     else if(inside&&(e.key!==' '||e.target.localName==='button'))return;
     else if(e.target.closest?.('button,input,select,a'))return;
     else if(e.key===' ')svirac.state.playing?svirac.pause():svirac.play();
     else if(e.key==='ArrowLeft'||e.key==='ArrowRight')svirac.seek(svirac.state.position+(e.key==='ArrowLeft'?-5000:5000));
     else return;
     e.preventDefault();e.stopImmediatePropagation();
   }
   const moved=()=>{held=performance.now();},again=()=>{shown='';requestAnimationFrame(update);};
   const events=['pointerdown','pointermove','pointerup','pointercancel'];
   scrollText.addEventListener('click',tapText,true);
   for(const t of events)window.addEventListener(t,pointer,true);
   window.addEventListener('keydown',key,true);
   for(const t of ['wheel','touchmove'])scrollText.addEventListener(t,moved,{passive:true});
   const sized=new ResizeObserver(again);sized.observe(scrollText);sized.observe(surface);
   prev.disabled=next.disabled=true;
   const ready=measure(ctx.recs).then(()=>{if(alive)build();});
   return {
     update,ready,marks:drawMarks,get notes(){return notes;},get words(){return words;},get textOk(){return textOk;},
     stop(){
       alive=false;layer.remove();halo.remove();editor.contentEditable=Kartice13.readOnly(doc)?'false':'true';for(const n of quiet)n.inert=false;sized.disconnect();
       scrollText.removeEventListener('click',tapText,true);for(const t of events)window.removeEventListener(t,pointer,true);
       window.removeEventListener('keydown',key,true);for(const t of ['wheel','touchmove'])scrollText.removeEventListener(t,moved);
     }
   };
 }
 return {start};
})();
