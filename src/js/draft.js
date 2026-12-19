'use strict';
// Rich text on disk has a closed vocabulary. No external resources or pasted markup.
const Draft=(()=>{
 const fig='<span data-fig="1" contenteditable="false">&#8203;</span>';
 const figure=id=>fig.replace('data-fig="1"','data-fig="'+id+'"');
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const tags=new Set('p div h1 h2 h3 b i u strong em ul ol li blockquote'.split(' '));
 function clean(root){
    function visit(n){
      if(n.nodeType===3)return esc(n.data);
      if(n.nodeType!==1&&n.nodeType!==11)return '';
      if(n.nodeType===1&&n.hasAttribute('data-fig'))return figure(Papers.valid(+n.dataset.fig)?+n.dataset.fig:1);
      const tag=(n.localName||'').toLowerCase();
      if(tag==='br')return '<br>';
      if(['img','svg','object','audio','video','script','style','iframe','source'].includes(tag))return '';
      let html=Array.from(n.childNodes,visit).join('');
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
   const remainder=s.replace(/<span data-fig="([1-9]\d{0,5})" contenteditable="false">&#8203;<\/span>/g,'').replace(/<\/?(?:p|div|h[123]|b|i|u|strong|em|ul|ol|li|blockquote|br)>/g,'');
   if(remainder.includes('<'))throw Error('markup');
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
 function blocks(root){
   const out=[];let current=[],style='p';
   function end(){
     if(current.some(r=>r.text.trim()))out.push({style,runs:current});
     current=[];
   }
   function walk(n,b=false,i=false,u=false){
     if(n.nodeType===3){
       const text=n.data.replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/\u200b/g,'');
       const last=current.at(-1);
       if(last&&last.b===b&&last.i===i&&last.u===u)last.text+=text;else if(text)current.push({text,b,i,u});
       return;
     }
     if(n.nodeType!==1&&n.nodeType!==11)return;
     const tag=n.localName;
     if(n.hasAttribute?.('data-fig')){end();out.push({style:'art',runs:[],sheet:+n.dataset.fig||1});return;}
     if(tag==='br'){end();return;}
     const isBlock=['p','div','h1','h2','h3','li','blockquote','ul','ol'].includes(tag),prev=style;
     if(isBlock){
       end();
       if(tag==='li'||tag==='blockquote'||/^h[1-3]$/.test(tag))style=tag;
     }
     for(const c of n.childNodes)walk(c,b||tag==='b'||tag==='strong',i||tag==='i'||tag==='em',u||tag==='u');
     if(isBlock){end();style=prev;}
   }
   walk(root);end();return out;
 }
 const plain=b=>b.runs.map(r=>r.text).join('');
 return {fig,figure,esc,clean,safe,delta,apply,validate,timing,blocks,words,plain};
})();
if(typeof module!=='undefined')module.exports=Draft;
