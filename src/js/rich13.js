'use strict';
// Rich text editing on Selection and Range, without document.execCommand (P-054).
// Every call takes the contenteditable root. Undo is not handled here: the notebook keeps its own history,
// so nothing depends on the browser's native undo stack. The only legacy call left is copy(), which is the
// last-resort clipboard fallback and has no Range-based equivalent.
const Rich=(()=>{
 const BLOCK=new Set(['P','DIV','H1','H2','H3','LI','BLOCKQUOTE','UL','OL','TABLE','TBODY','TR','TD','TH']);
 const isCell=n=>/^T[DH]$/.test(n?.nodeName||'');
 const MARKS={bold:{tags:['B','STRONG'],make:'b'},italic:{tags:['I','EM'],make:'i'},underline:{tags:['U'],make:'u'}};
 const INLINE=new Set(['B','I','U','STRONG','EM','SPAN','MARK']);
 // Colours (P-088): the element and the data attribute that holds a name from Draft.INKS or Draft.MARKERS.
 const COLORS={ink:{tags:['SPAN'],make:'span',key:'ink'},mark:{tags:['MARK'],make:'mark',key:'mark'}};
 const ZW='\u200b';
 // Elements replaced during one operation, so saved selection points can follow their content.
 const moved=new Map();

 // Text as stored in a note: caret placeholders and emptied marks never reach the saved body.
 function stored(html){
   html=String(html).replace(/\u200b/g,'');
   let prev;
   do{prev=html;html=html.replace(/<(b|i|u|em|strong)><\/\1>|<span data-ink="[a-z]+"><\/span>|<mark data-mark="[a-z]+"><\/mark>/g,'');}while(html!==prev);
   return html;
 }

 function rangeIn(root){
   const s=getSelection();
   if(!s||!s.rangeCount)return null;
   const r=s.getRangeAt(0);
   return root.contains(r.startContainer)&&root.contains(r.endContainer)?r.cloneRange():null;
 }
 function select(r){const s=getSelection();s.removeAllRanges();s.addRange(r);}
 const SOLID='[data-fig],[data-math]',inFig=n=>!!n.parentElement?.closest('[data-fig]');
 // A formula takes marks and colours as one piece, from outside.
 const whole=t=>t.parentElement?.closest('[data-math]')||t;
 function markOf(node,root,kind){
   for(let n=node;n&&n!==root;n=n.parentNode)if(n.nodeType===1&&kind.tags.includes(n.nodeName)&&(!kind.key||n.dataset[kind.key]))return n;
   return null;
 }
 function blockOf(node,root){
   for(let n=node;n&&n!==root;n=n.parentNode)if(n.nodeType===1&&BLOCK.has(n.nodeName))return n;
   return null;
 }
 function reveal(r){
   const rect=r.getClientRects()[0]||(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement)?.getBoundingClientRect();
   if(!rect)return;
   for(let n=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;n;n=n.parentElement){
     if(n.scrollHeight<=n.clientHeight||!/auto|scroll/.test(getComputedStyle(n).overflowY))continue;
     const box=n.getBoundingClientRect();
     if(rect.bottom>box.bottom-8)n.scrollTop+=rect.bottom-box.bottom+8;
     else if(rect.top<box.top)n.scrollTop-=box.top-rect.top;
     return;
   }
 }

 // Splits the ancestors of node up to and including top, so top ends up holding only the chain down to node.
 function splitOut(node,top){
   let cur=node;
   while(cur!==top){
     const p=cur.parentNode;
     if(cur.previousSibling){const a=p.cloneNode(false);while(p.firstChild!==cur)a.appendChild(p.firstChild);p.parentNode.insertBefore(a,p);}
     if(cur.nextSibling){const z=p.cloneNode(false);while(cur.nextSibling)z.appendChild(cur.nextSibling);p.parentNode.insertBefore(z,p.nextSibling);}
     cur=p;
   }
 }
 const sameMark=(a,b)=>a.nodeName===b.nodeName&&!b.matches(SOLID)&&a.attributes.length===b.attributes.length&&[...a.attributes].every(x=>b.getAttribute(x.name)===x.value);
 function mergeInline(el){
   let c=el.firstChild;
   while(c){
     const n=c.nextSibling;
     if(c.nodeType===1&&!c.matches(SOLID)){
       if(INLINE.has(c.nodeName)){
         if(!c.firstChild){c.remove();c=n;continue;}
         if(n&&n.nodeType===1&&sameMark(c,n)){
           while(n.firstChild)c.appendChild(n.firstChild);n.remove();continue;
         }
       }
       mergeInline(c);
     }
     c=n;
   }
 }

 // Text nodes inside the range. With split, the edge nodes are cut so the result is exactly the selected text.
 function texts(r,root,split){
   if(split){
     const e=r.endContainer;if(e.nodeType===3&&r.endOffset>0&&r.endOffset<e.length)e.splitText(r.endOffset);
     const s=r.startContainer;if(s.nodeType===3&&r.startOffset>0&&r.startOffset<s.length)s.splitText(r.startOffset);
   }
   const a=r.cloneRange();a.collapse(true);const b=r.cloneRange();b.collapse(false);
   const ok=t=>t.length&&!inFig(t)&&a.comparePoint(t,t.length)>0&&b.comparePoint(t,0)<0
     &&!(/^\s*$/.test(t.data)&&(t.parentNode===root||/^[UO]L$/.test(t.parentNode.nodeName)));
   const c=r.commonAncestorContainer,out=[];
   if(c.nodeType===3)return ok(c)?[whole(c)]:[];
   const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);
   for(let t;t=w.nextNode();)if(ok(t))out.push(whole(t));
   return [...new Set(out)];
 }

 function span(r,list){const a=list[0],z=list.at(-1);a.nodeType===3?r.setStart(a,0):r.setStartBefore(a);z.nodeType===3?r.setEnd(z,z.length):r.setEndAfter(z);}
 function toggleMark(root,kind){
   const r=rangeIn(root);if(!r)return false;
   if(r.collapsed){
     const m=markOf(r.startContainer,root,kind),z=document.createTextNode(ZW);
     if(m){r.insertNode(z);splitOut(z,m);while(m.firstChild)m.parentNode.insertBefore(m.firstChild,m);m.remove();}
     else{const w=document.createElement(kind.make);w.appendChild(z);r.insertNode(w);}
     r.setStart(z,1);r.collapse(true);select(r);return true;
   }
   const list=texts(r,root,true);
   if(!list.length)return false;
   if(list.every(t=>markOf(t,root,kind))){
     for(const t of list)for(let m;m=markOf(t,root,kind);){
       splitOut(t,m);while(m.firstChild)m.parentNode.insertBefore(m.firstChild,m);m.remove();
     }
   }else for(const t of list)if(!markOf(t,root,kind)){
     const w=document.createElement(kind.make);t.parentNode.insertBefore(w,t);w.appendChild(t);
   }
   for(const b of new Set(list.map(t=>blockOf(t,root)||root)))mergeInline(b);
   span(r,list);select(r);return true;
 }

 const unwrap=m=>{while(m.firstChild)m.parentNode.insertBefore(m.firstChild,m);m.remove();};
 // Text colour or highlighter: one name replaces whatever the text had, an empty name removes it.
 function setColor(root,key,name){
   const r=rangeIn(root),kind=COLORS[key];if(!r||!kind)return false;
   const wrap=()=>{const w=document.createElement(kind.make);w.dataset[kind.key]=name;return w;};
   if(r.collapsed){
     const z=document.createTextNode(ZW);r.insertNode(z);
     for(let m;m=markOf(z,root,kind);){splitOut(z,m);unwrap(m);}
     if(name){const w=wrap();z.parentNode.insertBefore(w,z);w.appendChild(z);}
     r.setStart(z,1);r.collapse(true);select(r);return true;
   }
   const list=texts(r,root,true);if(!list.length)return false;
   for(const t of list){
     for(let m;m=markOf(t,root,kind);){splitOut(t,m);unwrap(m);}
     if(name){const w=wrap();t.parentNode.insertBefore(w,t);w.appendChild(t);}
   }
   for(const b of new Set(list.map(t=>blockOf(t,root)||root)))mergeInline(b);
   span(r,list);select(r);return true;
 }
 // Colour of the caret or of the whole selection; '' when there is none or when it is mixed.
 function color(root,key){
   const r=rangeIn(root),kind=COLORS[key];if(!r)return '';
   const names=(r.collapsed?[r.startContainer]:texts(r,root,false)).map(t=>markOf(t,root,kind)?.dataset[key]||'');
   return names.length&&names.every(n=>n===names[0])?names[0]:'';
 }

 // Saved selection points that survive moving content between elements.
 function points(r){
   return [[r.startContainer,r.startOffset],[r.endContainer,r.endOffset]].map(([n,o])=>n.nodeType===3?{n,o}:{n,o,c:n.childNodes[o]||null});
 }
 function at(q){
   const n=moved.get(q.n)||q.n;
   if(q.c===undefined)return [n,Math.min(q.o,n.length)];
   if(q.c===null)return [n,n.childNodes.length];
   const p=q.c.parentNode;
   return p?[p,[...p.childNodes].indexOf(q.c)]:[n,Math.min(q.o,n.childNodes.length)];
 }
 function restore(r,p){r.setStart(...at(p[0]));r.setEnd(...at(p[1]));}
 function convert(el,tag){
   const n=document.createElement(tag);
   while(el.firstChild)n.appendChild(el.firstChild);
   el.parentNode.replaceChild(n,el);moved.set(el,n);return n;
 }
 function wrapLoose(root){
   let run=[];
   const flush=()=>{
     if(run.some(n=>n.nodeType===1||(n.nodeType===3&&n.data.trim()))){
       const p=document.createElement('p');root.insertBefore(p,run[0]);for(const n of run)p.appendChild(n);
     }
     run=[];
   };
   for(const n of [...root.childNodes]){if(n.nodeType===1&&BLOCK.has(n.nodeName))flush();else run.push(n);}
   flush();
 }
 function overlaps(r,n){
   const a=r.cloneRange();a.collapse(true);const b=r.cloneRange();b.collapse(false);
   return a.comparePoint(n,n.childNodes.length)>0&&b.comparePoint(n,0)<0;
 }
 // Top-level blocks (list items for lists) touched by the selection.
 const isBox=n=>n?.nodeName==='DIV'&&!!n.dataset.box;
 function touched(root,r){
   if(!r.collapsed)return [...root.children].filter(c=>overlaps(r,c));
   let n=r.startContainer===root?root.childNodes[Math.min(r.startOffset,root.childNodes.length-1)]:r.startContainer;
   while(n&&n.parentNode!==root)n=n.parentNode;
   return n&&n.nodeType===1?[n]:[];
 }
 function unitsOf(root,r){
   const out=[];
   for(const c of touched(root,r)){
     if(isBox(c)){wrapLoose(c);out.push(...unitsOf(c,r));}
     else if(c.nodeName==='UL'||c.nodeName==='OL'){
       const items=[...c.children].filter(l=>l.nodeName==='LI');
       out.push(...items.filter(l=>r.collapsed?l.contains(r.startContainer):overlaps(r,l)));
     }else if(c.nodeName!=='TABLE')out.push(c);
   }
   return out;
 }
 function blockOp(root,fn){
   let r=rangeIn(root);if(!r)return false;
   if(!root.firstChild){root.innerHTML='<p><br></p>';r.setStart(root.firstChild,0);r.collapse(true);}
   moved.clear();
   const p=points(r);
   wrapLoose(root);restore(r,p);
   fn(unitsOf(root,r),r);
   restore(r,p);select(r);moved.clear();return true;
 }
 // Takes one list item out of its list as a block with the given tag.
 function lift(li,tag){
   const list=li.parentNode;splitOut(li,list);
   const n=convert(li,tag);list.parentNode.insertBefore(n,list);list.remove();
 }
 const sameList=(a,b)=>a.nodeName===b.nodeName&&a.hasAttribute('data-check')===b.hasAttribute('data-check');
 function mergeLists(root){
   let c=root.firstElementChild;
   while(c){
     const n=c.nextElementSibling;
     if(n&&/^[UO]L$/.test(c.nodeName)&&sameList(c,n)){while(n.firstChild)c.appendChild(n.firstChild);n.remove();}
     else c=n;
   }
 }
 function setList(root,tag,check=false){
   const fresh=()=>{const l=document.createElement(tag);if(check)l.dataset.check='';return l;},like=fresh();
   return blockOp(root,units=>{
     if(!units.length)return;
     if(units.every(u=>u.nodeName==='LI'&&sameList(u.parentNode,like))){for(const li of units)lift(li,'p');return;}
     for(const u of units){
       if(u.nodeName==='LI'){
         if(sameList(u.parentNode,like))continue;
         const old=u.parentNode;splitOut(u,old);u.removeAttribute('data-done');
         const l=fresh();old.parentNode.replaceChild(l,old);l.appendChild(u);
       }else{
         const li=convert(u,'li'),l=fresh();
         li.parentNode.insertBefore(l,li);l.appendChild(li);
       }
     }
     mergeLists(root);for(const b of root.querySelectorAll('[data-box]'))mergeLists(b);
   });
 }
 // Frames the touched top-level blocks, changes the kind of a frame, or removes it (empty name, or the same kind again).
 const boxAt=(root,r)=>{for(let n=r.startContainer;n&&n!==root;n=n.parentNode)if(isBox(n))return n;return null;};
 function box(root){const r=rangeIn(root);return r&&boxAt(root,r)?.dataset.box||'';}
 function setBox(root,name){
   return blockOp(root,(units,r)=>{
     const tops=touched(root,r);if(!tops.length)return;
     if(tops.every(isBox)&&(!name||tops.every(b=>b.dataset.box===name))){for(const b of tops)unwrap(b);return;}
     if(!name){for(const b of tops)if(isBox(b))unwrap(b);return;}
     if(tops.length===1&&isBox(tops[0])){tops[0].dataset.box=name;return;}
     const b=document.createElement('div');b.dataset.box=name;tops[0].before(b);
     for(const t of tops){if(isBox(t)){b.append(...t.childNodes);t.remove();}else b.append(t);}
     after(b);
   });
 }
 // There is always a paragraph below a frame at the end of the note, so the writer can get out of it.
 function after(b){if(!b.nextElementSibling){const p=document.createElement('p');p.appendChild(document.createElement('br'));b.after(p);}}
 const isEmpty=n=>!n.textContent.replace(/\u200b/g,'')&&!n.querySelector('[data-fig]');
 // Enter on an empty last paragraph leaves the frame; Backspace at the start of a frame takes its first paragraph out.
 // Returns true when the key was handled here.
 function leaveBox(root,type){
   const r=rangeIn(root);if(!r?.collapsed)return false;
   const b=boxAt(root,r);if(!b)return false;
   let p=r.startContainer;while(p!==b&&p.parentNode!==b)p=p.parentNode;
   if(p===b||!/^(P|DIV|H[123]|BLOCKQUOTE)$/.test(p.nodeName))return false;
   if(type==='insertParagraph'){if(p!==b.lastElementChild||!isEmpty(p))return false;b.after(p);}
   else{
     const head=document.createRange();head.setStart(b,0);head.setEnd(r.startContainer,r.startOffset);
     if(head.toString().replace(/\u200b/g,'')||head.cloneContents().querySelector('[data-fig],br'))return false;
     b.before(p);
   }
   if(!b.firstElementChild)b.remove();
   r.setStart(p,0);r.collapse(true);select(r);reveal(r);return true;
 }
 function setBlock(root,value){
   const tag=String(value||'p').replace(/[<>]/g,'').toUpperCase();
   if(!['P','H1','H2','H3','BLOCKQUOTE'].includes(tag))return false;
   return blockOp(root,units=>{
     for(const u of units){
       if(u.nodeName==='LI')lift(u,tag);
       else if(u.nodeName!==tag)convert(u,tag);
     }
   });
 }

 // Formatting entry point; names follow the old command names used by the toolbar.
 function format(root,cmd,value){
   if(MARKS[cmd])return toggleMark(root,MARKS[cmd]);
   if(cmd==='insertUnorderedList')return setList(root,'UL');
   if(cmd==='insertOrderedList')return setList(root,'OL');
   if(cmd==='checklist')return setList(root,'UL',true);
   if(cmd==='formatBlock')return setBlock(root,value);
   if(cmd==='box')return setBox(root,value);
   if(COLORS[cmd])return setColor(root,cmd,value);
   return false;
 }
 function state(root,cmd){
   const r=rangeIn(root);if(!r)return false;
   if(cmd==='insertUnorderedList'||cmd==='insertOrderedList'||cmd==='checklist'){
     const tag=cmd==='insertOrderedList'?'OL':'UL';
     for(let n=r.startContainer;n&&n!==root;n=n.parentNode)if(n.nodeName===tag&&n.hasAttribute('data-check')===(cmd==='checklist'))return true;
     return false;
   }
   const kind=MARKS[cmd];if(!kind)return false;
   if(r.collapsed)return !!markOf(r.startContainer,root,kind);
   const list=texts(r,root,false);
   return list.length>0&&list.every(t=>markOf(t,root,kind));
 }
 // Block style at the caret: h1, h2, h3, blockquote or p.
 function block(root){
   const r=rangeIn(root);if(!r)return 'p';
   for(let n=r.startContainer;n&&n!==root;n=n.parentNode)if(/^(H[123]|BLOCKQUOTE)$/.test(n.nodeName))return n.nodeName.toLowerCase();
   return 'p';
 }

 // A caret placed directly in the root moves into the neighbouring block, so text never ends up loose.
 function settle(r,root){
   if(r.startContainer!==root||!r.collapsed)return;
   const prev=root.childNodes[r.startOffset-1],next=root.childNodes[r.startOffset];
   if(next&&next.nodeType===1&&BLOCK.has(next.nodeName)&&!/^(?:[UO]L|TABLE)$/.test(next.nodeName))r.setStart(next,0);
   else if(prev&&prev.nodeType===1&&BLOCK.has(prev.nodeName)&&!/^(?:[UO]L|TABLE)$/.test(prev.nodeName)){
     const k=prev.childNodes.length;r.setStart(prev,k&&prev.lastChild.nodeName==='BR'?k-1:k);
   }
   r.collapse(true);
 }
 // Splits the block at the caret, like Enter; marks are carried over to the new block.
 function splitBlock(r,root){
   const b=blockOf(r.startContainer,root);
   if(!b||isCell(b)){const br=document.createElement('br');r.insertNode(br);r.setStartAfter(br);r.collapse(true);return;}
   const tail=document.createRange();tail.setStart(r.startContainer,r.startOffset);tail.setEnd(b,b.childNodes.length);
   const frag=tail.extractContents();
   const nb=document.createElement(/^H[123]$/.test(b.nodeName)?'p':b.nodeName);
   nb.appendChild(frag);b.parentNode.insertBefore(nb,b.nextSibling);
   for(const x of [b,nb]){
     const empty=!x.textContent.replace(/\u200b/g,'')&&!x.querySelector('[data-fig]');
     if(empty){if(!x.querySelector('br'))x.appendChild(document.createElement('br'));}
     else if(x.lastChild.nodeName==='BR'&&x.lastChild.previousSibling)x.lastChild.remove();
   }
   let n=nb;while(n.firstChild&&n.firstChild.nodeType===1&&n.firstChild.nodeName!=='BR'&&!n.firstChild.matches(SOLID))n=n.firstChild;
   r.setStart(n,0);r.collapse(true);
 }
 // Plain text at the caret or over the selection; line breaks become new paragraphs.
 function insertText(root,text){
   const r=rangeIn(root);if(!r)return false;
   r.deleteContents();settle(r,root);
   const frame=blockOf(r.startContainer,root);if(isBox(frame)){moved.clear();const p=points(r);wrapLoose(frame);restore(r,p);}
   String(text).replace(/\r\n?/g,'\n').split('\n').forEach((line,i)=>{
     if(i)splitBlock(r,root);
     // A line break at the end of a cell shows only when another one follows it.
     if(i&&isCell(frame)){
       const rest=document.createRange();rest.selectNodeContents(frame);rest.setStart(r.startContainer,r.startOffset);
       if(!rest.toString()&&!rest.cloneContents().querySelector('br'))frame.append(document.createElement('br'));
     }
     if(line){const t=document.createTextNode(line);r.insertNode(t);r.setStartAfter(t);r.collapse(true);}
   });
   const b=blockOf(r.startContainer,root);
   if(b&&!isCell(b)&&b.lastChild.nodeName==='BR'&&b.lastChild.previousSibling&&b.textContent)b.lastChild.remove();
   select(r);reveal(r);return true;
 }
 // Trusted markup only (the app's own figure placeholder); parsed inertly.
 function insertHTML(root,html){
   const r=rangeIn(root);if(!r)return false;
   r.deleteContents();settle(r,root);
   // A drawing does not fit into a cell: it goes below the table. A formula does.
   const table=!html.includes('data-math')&&blockOf(r.startContainer,root)?.closest('table');
   if(table){after(table);r.setStart(table.nextElementSibling,0);r.collapse(true);}
   const t=document.createElement('template');t.innerHTML=html;
   const last=t.content.lastChild;if(!last)return false;
   r.insertNode(t.content);r.setStartAfter(last);r.collapse(true);
   select(r);reveal(r);return true;
 }
 // After Enter the browser may leave loose text or div blocks; keep the document in paragraphs.
 function paragraphs(root){
   const r=rangeIn(root);if(!r)return;
   moved.clear();const p=points(r);
   wrapLoose(root);
   for(const b of root.querySelectorAll(':scope>[data-box]'))wrapLoose(b);
   for(const el of [...root.querySelectorAll(':scope>div,:scope>blockquote>div,:scope>[data-box]>div')])if(!el.attributes.length)convert(el,'p');
   restore(r,p);select(r);moved.clear();
   // Enter after a finished item starts an unfinished one.
   const li=blockOf(r.startContainer,root);if(li?.hasAttribute('data-done')&&isEmpty(li))li.removeAttribute('data-done');
 }
 // Legacy fallback for copying text selected in a textarea when the async clipboard is unavailable.
 function copy(){try{return document.execCommand('copy');}catch{return false;}}

 return {format,state,block,color,box,leaveBox,insertText,insertHTML,paragraphs,copy,stored};
})();
if(typeof module!=='undefined')module.exports=Rich;
