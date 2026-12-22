import { Papers } from './papers.js';
// Rich text on disk has a closed vocabulary. No external resources or pasted markup.
export const Draft=(()=>{
 const fig='<span data-fig="1" contenteditable="false">&#8203;</span>';
 const figure=id=>fig.replace('data-fig="1"','data-fig="'+id+'"');
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const tags=new Set('p div h1 h2 h3 b i u strong em ul ol li blockquote'.split(' '));
 // P-088: colours and boxes are stored as names from these lists, never as CSS. The hex value is the light (paper) shade
 // for Word and the clipboard; the app and print take theirs from tokens.css (test/tekst14.test.mjs compares the two).
 const INKS={red:['Crvena','A8261C'],orange:['Narančasta','8A4600'],green:['Zelena','1A653B'],blue:['Plava','1F4FA8'],purple:['Ljubičasta','6B3AA8']};
 const MARKERS={yellow:['Žuti','FFE98A'],green:['Zeleni','C3EFCF'],blue:['Plavi','C9E3FF'],pink:['Ružičasti','FFD3E3'],orange:['Narančasti','FFDCB0']};
 const BOXES={definition:['Definicija','EAF1FB','1F4FA8'],exam:['Važno za ispit','FCEBE9','A8261C'],example:['Primjer','E8F5EC','1A653B'],note:['Napomena','F8F0DC','815B1D'],question:['Pitanje','F1EBFA','6B3AA8']};
 const own=(list,name)=>typeof name==='string'&&Object.hasOwn(list,name)?name:'';
 const inkOf=n=>n.localName==='span'?own(INKS,n.dataset.ink):'',markerOf=n=>n.localName==='mark'?own(MARKERS,n.dataset.mark):'',boxOf=n=>n.localName==='div'?own(BOXES,n.dataset.box):'';
 const any=list=>'(?:'+Object.keys(list).join('|')+')';
 // Every tag a stored note may contain, exactly as clean() writes it.
 const TOKEN=new RegExp('<span data-fig="[1-9]\\d{0,5}" contenteditable="false">&#8203;</span>|</?(?:p|div|h[123]|b|i|u|strong|em|ul|ol|li|blockquote|br|table|tbody|tr|t[dh])>'+
   '|<span data-ink="'+any(INKS)+'">|</span>|<mark data-mark="'+any(MARKERS)+'">|</mark>|<div data-box="'+any(BOXES)+'">|<span data-math="">|<ul data-check="">|<li data-done="">','g');
 // Version of the text vocabulary a note needs. An older app must refuse the record, not open it (docs/MODEL-PODATAKA.md, 4.1).
 // 13: colours, highlighter and boxes; 14: tables. A table always enters the history as a whole, so its <tbody> is in one change.
 // 15: formulas and checklists.
 const VERSION=15,NEWER=/(?:ink|mark|box)="[a-z]+">/,TABLE=/tbody>/,FORMULA=/math="">|data-(?:check|done)=""/; // a changed attribute enters the history without the ">" of its tag
 const needs=s=>FORMULA.test(s)?15:TABLE.test(s)?14:NEWER.test(s)?13:12;
 // The history counts too: a colour that was added and removed between two saves is only there. It is append-only, so every
 // change is read once; a shortened or replaced history is read again from the start.
 const read=new WeakMap();
 function historyNeeds(edits){
   if(!Array.isArray(edits)||!edits.length)return 12;
   let was=read.get(edits);if(!was||edits[was.n-1]!==was.last)was={n:0,v:12};
   let v=was.v;for(let i=was.n;i<edits.length&&v<VERSION;i++)v=Math.max(v,needs(edits[i].add));
   read.set(edits,{n:edits.length,last:edits.at(-1),v});return v;
 }
 function version(d){
   return Math.min(VERSION,Math.max(needs(d.body||''),historyNeeds(d.edits),Number.isInteger(d.schemaVersion)?d.schemaVersion:12));
 }
 // A formula is stored as the text the student typed; formula14.js draws it. MAX_MATH is also the limit of its dialog.
 const MAX_BODY=2000000,MAX_MATH=400,isMath=n=>n.localName==='span'&&n.hasAttribute('data-math'),isCheck=n=>n?.localName==='ul'&&n.hasAttribute('data-check');
 const mathText=n=>n.textContent.replace(/[\s\u200b\u0001]+/g,' ').trim().slice(0,MAX_MATH);
 const math=source=>'<span data-math="">'+esc(source)+'</span>';
 // Rows of equal length with inline cells; only a first row made entirely of headers stays a header. BREAK marks a paragraph
 // inside a cell until it becomes a line break.
 const BREAK='\u0001',PART=/^(?:TR|TBODY|THEAD|TFOOT|TD|TH)$/,CELL=/^T[DH]$/;
 function tableHtml(rows,inside){
   const grid=rows.map(cells=>cells.map(c=>[c.nodeName,inside(c)])).filter(r=>r.length),cols=grid.reduce((m,r)=>Math.max(m,r.length),0);
   if(!cols)return '';
   const head=grid[0].every(([name])=>name==='TH');
   return '<table><tbody>'+grid.map((r,i)=>{
     const tag=head&&!i?'th':'td';
     return '<tr>'+Array.from({length:cols},(_,x)=>'<'+tag+'>'+(r[x]?.[1]||'<br>')+'</'+tag+'>').join('')+'</tr>';
   }).join('')+'</tbody></table>';
 }
 function rowsOf(nodes){
   const rows=[];let loose=null;
   for(const n of nodes){
     if(CELL.test(n.nodeName)){if(!loose)rows.push(loose=[]);loose.push(n);continue;}
     loose=null;
     if(n.nodeName==='TR')rows.push([...n.children].filter(c=>CELL.test(c.nodeName)));
     else if(PART.test(n.nodeName))rows.push(...rowsOf(n.children));
   }
   return rows;
 }
 function clean(root){
    let flat=false;
    function inside(cell){
      const was=flat;flat=true;
      const html=Array.from(cell.childNodes,visit).join('').replace(/^\u0001+|\u0001+$/g,'').replace(/\u0001+/g,'<br>');flat=was;
      // Browsers leave a line break after the last line; a double one is an empty line and stays.
      return html.endsWith('<br>')&&!html.endsWith('<br><br>')&&html!=='<br>'?html.slice(0,-4):html;
    }
    function visit(n){
      if(n.nodeType===3)return esc(flat?n.data.replaceAll(BREAK,''):n.data);
      if(n.nodeType!==1&&n.nodeType!==11)return '';
      if(n.nodeType===1&&n.hasAttribute('data-fig'))return flat?'':figure(Papers.valid(+n.dataset.fig)?+n.dataset.fig:1);
      if(n.nodeType===1&&isMath(n)){const t=mathText(n);return t&&math(t);}
      const tag=(n.localName||'').toLowerCase();
      if(tag==='br')return '<br>';
      if(['img','svg','object','audio','video','script','style','iframe','source'].includes(tag))return '';
      if(tag==='table'){
        const rows=rowsOf(n.children),up=n.parentNode;
        if(!flat&&(up===root||up.parentNode===root&&boxOf(up)))return tableHtml(rows,inside);
        return rows.map(r=>r.map(inside).join(' ')).join(flat?BREAK:'<br>');
      }
      let html=Array.from(n.childNodes,visit).join('');
      if(flat&&/^(?:p|div|h[1-6]|ul|ol|li|blockquote)$/.test(tag))return BREAK+html+BREAK;
      if(tag==='span'){const c=inkOf(n);if(c)return html&&'<span data-ink="'+c+'">'+html+'</span>';}
      if(tag==='mark'){const c=markerOf(n);return c&&html?'<mark data-mark="'+c+'">'+html+'</mark>':html;}
      // A box stands only at the top level; anywhere else its paragraphs stay and the frame goes.
      if(tag==='div'&&boxOf(n))return n.parentNode===root&&html?'<div data-box="'+n.dataset.box+'">'+html+'</div>':html;
      if(!tags.has(tag)){
        if(n.style?.fontWeight==='bold'||+n.style?.fontWeight>=600)html='<b>'+html+'</b>';
        if(n.style?.fontStyle==='italic')html='<i>'+html+'</i>';
        if(n.style?.textDecorationLine==='underline')html='<u>'+html+'</u>';
        return html;
      }
      return '<'+tag+(isCheck(n)?' data-check=""':tag==='li'&&n.hasAttribute('data-done')&&isCheck(n.parentNode)?' data-done=""':'')+'>'+html+'</'+tag+'>';
    }
    // A selection inside a table arrives as bare rows or cells.
    const out=[];let run=[];
    const end=()=>{if(run.length)out.push(tableHtml(rowsOf(run),inside));run=[];};
    for(const n of root.childNodes){if(PART.test(n.nodeName))run.push(n);else{end();out.push(visit(n));}}
    end();return out.join('');
 }
 function safe(s){
   if(typeof s!=='string'||s.length>MAX_BODY)throw Error('text');
   if(s.replace(TOKEN,'').includes('<'))throw Error('markup');
   return s;
 }
 function delta(prev,next,at=Date.now(),kind='typing'){
   let a=0,b=0,m=Math.min(prev.length,next.length);
   while(a<m&&prev[a]===next[a])a++;
   while(b<m-a&&prev[prev.length-b-1]===next[next.length-b-1])b++;
   return {at,pos:a,del:prev.length-a-b,add:next.slice(a,next.length-b),kind};
 }
 function apply(s,e){
   return s.slice(0,e.pos)+e.add+s.slice(e.pos+e.del);
 }
 function validate(body,edits){
   safe(body);
   if(!Array.isArray(edits)||edits.length>250000)throw Error('history');
   let txt='',total=0;
   for(const e of edits){
     if(!e||!Number.isInteger(e.pos)||e.pos<0||!Number.isInteger(e.del)||e.del<0||e.pos+e.del>txt.length||typeof e.add!=='string'||!Number.isSafeInteger(e.at)||e.at<0||e.at>8.64e15)throw Error('edit');
     total+=e.add.length;
     if(total>14000000||txt.length-e.del+e.add.length>MAX_BODY)throw Error('size');
     txt=apply(txt,e);
   }
   if(txt!==body)throw Error('content');
 }
 function timing(d,shorten){
    const changes=d.edits||[];
    if(!changes.length)return Ink.schedule(d.strokes,shorten);
    const all=[...d.strokes,...changes.map(e=>({at:e.at,tool:'text',phase:!!e.wordVersion,e}))].sort((a,b)=>a.at-b.at);
    let offset=0,prior=null;
    const parts=[],events=[],ordered=[];
    for(const s of all){
      const isText=s.tool==='text';
      const duration=isText?(s.e.wordVersion?1150:42):Ink.duration(s);
      let gap=prior?Math.max(0,s.at-prior):0;
      if(shorten)gap=Math.min(gap,720);
      if(prior&&s.phase)gap=Math.max(gap,1);
      const start=offset+gap;
      offset=start+duration;prior=s.at+duration;
      const piece={start,end:offset,s};
      if(isText)events.push(piece);else parts.push(piece);
      ordered.push(piece);
    }
    return {parts,events,ordered,end:offset+(ordered.at(-1)?.s.tool==='text'?160:0)};
 }
 function words(text){return (text.replace(/\u200b|[☐☑]/g,'').trim().match(/\S+/gu)||[]).length;}
 const cellTexts=row=>row.map(c=>c.runs.map(r=>r.text).join('').replace(/\n/g,' ').trim());
 const OPEN='☐ ',DONE='☑ ';
 // Paragraphs for export. A table is one block with rows of cells; its runs hold the same text in one line. Runs carry c (text colour) and h (highlighter), blocks carry box, and boxStart on its first paragraph.
 function blocks(root){
   const out=[];let current=[],style='p',box=null,cell=false,check='';
   const framed=b=>{if(!box)return b;b.box=box.kind;if(b.style!=='art'&&box.fresh){b.boxStart=true;box.fresh=false;}return b;};
   function end(){
     // A checklist item starts with its sign as text, so every target shows its state; an empty item is left out.
     if(current.some(r=>!r.sign&&r.text.trim()))out.push(framed(check?{style,runs:current,check:check===DONE?'done':'open'}:{style,runs:current}));
     current=[];
   }
   function walk(n,f){
     if(n.nodeType===3){
       const text=n.data.replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/\u200b/g,'');
       const last=current.at(-1);
       if(last&&!last.math&&!last.sign&&last.b===f.b&&last.i===f.i&&last.u===f.u&&last.c===f.c&&last.h===f.h)last.text+=text;else if(text)current.push({text,...f});
       return;
     }
     if(n.nodeType!==1&&n.nodeType!==11)return;
     const tag=n.localName;
     // A drawing that opens a box gets the box title in front of it, so a box with only a drawing keeps its name.
     if(n.hasAttribute?.('data-fig')){end();if(box?.fresh)out.push(framed({style:'p',runs:[]}));out.push(framed({style:'art',runs:[],sheet:+n.dataset.fig||1}));return;}
     if(isMath(n)){const t=mathText(n);if(t)current.push({text:t,math:true,...f});return;}
     if(tag==='br'){if(cell)current.push({text:'\n',...f});else end();return;}
     if(tag==='table'){
       end();cell=true;
       const rows=rowsOf(n.children).map(r=>r.map(c=>{current=[];for(const x of c.childNodes)walk(x,f);return {head:c.localName==='th',runs:current};}));
       cell=false;current=[];
       const text=rows.map(cellTexts).filter(r=>r.some(t=>t.trim()));
       if(text.length)out.push(framed({style:'table',rows,runs:[{text:text.map(r=>r.join(' | ')).join('; '),b:false,i:false,u:false}]}));
       return;
     }
     const isBlock=['p','div','h1','h2','h3','li','blockquote','ul','ol'].includes(tag),prev=style,outer=box;
     if(isBlock){
       end();
       if(tag==='li'||tag==='blockquote'||/^h[1-3]$/.test(tag))style=tag;
       if(tag==='li'&&isCheck(n.parentNode)){check=n.hasAttribute('data-done')?DONE:OPEN;current.push({text:check,sign:true,b:false,i:false,u:false});}
       if(boxOf(n))box={kind:n.dataset.box,fresh:true};
     }
     const g={...f,b:f.b||tag==='b'||tag==='strong',i:f.i||tag==='i'||tag==='em',u:f.u||tag==='u'};
     if(tag==='span'&&inkOf(n))g.c=n.dataset.ink;
     if(tag==='mark'&&markerOf(n))g.h=n.dataset.mark;
     for(const c of n.childNodes)walk(c,g);
     if(isBlock){end();style=prev;box=outer;check='';}
   }
   walk(root,{b:false,i:false,u:false});end();return out;
 }
 // For targets without boxes and tables (package, IPYNB): the box title and every table row become paragraphs of their own.
 function titled(list){
   const p=(text,b=false)=>({style:'p',runs:[{text,b,i:false,u:false}]});
   return list.flatMap(b=>[...(b.boxStart?[{...p(BOXES[b.box][0],true),boxTitle:true}]:[]),...(b.rows?b.rows.map(r=>p(cellTexts(r).join(' | '),r.every(c=>c.head))):[b])]);
 }
 const plain=b=>b.rows?b.rows.map(r=>cellTexts(r).join('\t')).join('\n'):b.runs.map(r=>r.text).join('');
 // Plain text of the chosen blocks: a box is named where it starts, or where the choice enters it.
 function plainText(list){
   const items=list.filter(b=>b.style!=='art');
   return items.flatMap((b,i)=>[b.box&&(b.boxStart||items[i-1]?.box!==b.box)?BOXES[b.box][0]:'',plain(b)]).filter(Boolean).join('\n\n');
 }
 return {fig,figure,esc,clean,safe,delta,apply,validate,timing,blocks,titled,words,plain,plainText,version,math,isMath,mathText,VERSION,MAX_BODY,MAX_MATH,INKS,MARKERS,BOXES};
})();
