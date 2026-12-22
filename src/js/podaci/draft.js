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
 const TOKEN=new RegExp('<span data-fig="[1-9]\\d{0,5}" contenteditable="false">&#8203;</span>|</?(?:p|div|h[123]|b|i|u|strong|em|ul|ol|li|blockquote|br)>'+
   '|<span data-ink="'+any(INKS)+'">|</span>|<mark data-mark="'+any(MARKERS)+'">|</mark>|<div data-box="'+any(BOXES)+'">','g');
 // Version of the text vocabulary a note needs. An older app must refuse the record, not open it (docs/MODEL-PODATAKA.md, 4.1).
 const VERSION=13,NEWER=/(?:ink|mark|box)="[a-z]+">/;
 function version(d){
   if(d.schemaVersion>=VERSION)return VERSION;
   return NEWER.test(d.body||'')||d.schemaVersion===undefined&&(d.edits||[]).some(e=>NEWER.test(e.add))?VERSION:12;
 }
 function clean(root){
    function visit(n){
      if(n.nodeType===3)return esc(n.data);
      if(n.nodeType!==1&&n.nodeType!==11)return '';
      if(n.nodeType===1&&n.hasAttribute('data-fig'))return figure(Papers.valid(+n.dataset.fig)?+n.dataset.fig:1);
      const tag=(n.localName||'').toLowerCase();
      if(tag==='br')return '<br>';
      if(['img','svg','object','audio','video','script','style','iframe','source'].includes(tag))return '';
      let html=Array.from(n.childNodes,visit).join('');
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
      return '<'+tag+'>'+html+'</'+tag+'>';
    }
    return Array.from(root.childNodes,visit).join('');
 }
 function safe(s){
   if(typeof s!=='string'||s.length>2000000)throw Error('text');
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
     if(total>14000000||txt.length-e.del+e.add.length>2000000)throw Error('size');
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
 function words(text){return (text.replace(/\u200b/g,'').trim().match(/\S+/gu)||[]).length;}
 // Paragraphs for export. Runs carry c (text colour) and h (highlighter), blocks carry box, and boxStart on its first paragraph.
 function blocks(root){
   const out=[];let current=[],style='p',box=null;
   const framed=b=>{if(!box)return b;b.box=box.kind;if(b.style!=='art'&&box.fresh){b.boxStart=true;box.fresh=false;}return b;};
   function end(){
     if(current.some(r=>r.text.trim()))out.push(framed({style,runs:current}));
     current=[];
   }
   function walk(n,f){
     if(n.nodeType===3){
       const text=n.data.replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/\u200b/g,'');
       const last=current.at(-1);
       if(last&&last.b===f.b&&last.i===f.i&&last.u===f.u&&last.c===f.c&&last.h===f.h)last.text+=text;else if(text)current.push({text,...f});
       return;
     }
     if(n.nodeType!==1&&n.nodeType!==11)return;
     const tag=n.localName;
     if(n.hasAttribute?.('data-fig')){end();out.push(framed({style:'art',runs:[],sheet:+n.dataset.fig||1}));return;}
     if(tag==='br'){end();return;}
     const isBlock=['p','div','h1','h2','h3','li','blockquote','ul','ol'].includes(tag),prev=style,outer=box;
     if(isBlock){
       end();
       if(tag==='li'||tag==='blockquote'||/^h[1-3]$/.test(tag))style=tag;
       if(boxOf(n))box={kind:n.dataset.box,fresh:true};
     }
     const g={...f,b:f.b||tag==='b'||tag==='strong',i:f.i||tag==='i'||tag==='em',u:f.u||tag==='u'};
     if(tag==='span'&&inkOf(n))g.c=n.dataset.ink;
     if(tag==='mark'&&markerOf(n))g.h=n.dataset.mark;
     for(const c of n.childNodes)walk(c,g);
     if(isBlock){end();style=prev;box=outer;}
   }
   walk(root,{b:false,i:false,u:false});end();return out;
 }
 // For targets without boxes (package, IPYNB): the box title becomes a paragraph of its own.
 function titled(list){
   return list.flatMap(b=>b.boxStart?[{style:'p',runs:[{text:BOXES[b.box][0],b:true,i:false,u:false}]},b]:[b]);
 }
 const plain=b=>b.runs.map(r=>r.text).join('');
 return {fig,figure,esc,clean,safe,delta,apply,validate,timing,blocks,titled,words,plain,version,VERSION,INKS,MARKERS,BOXES};
})();
