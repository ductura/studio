'use strict';
// Recover a point in the displayed timeline, including the visible portion of a stroke.
// Work on independent arrays so neither later edits nor undo can mutate the original.
const Versions=(()=>{
 function at(d,line,ms){
   const t=Math.max(0, Math.min(ms,line.end));
   const snapshot={name:d.name,edits:[],body:'',strokes:[]};
   if(d.studio)snapshot.studio=d.studio;
   if(d.ratio)snapshot.ratio=d.ratio;
   if(t===0)return snapshot;
   for(const event of line.events||[]){
     if(event.start>t)break;
     const e=event.s.e;
     snapshot.body=Draft.apply(snapshot.body,e);snapshot.edits.push({...e});
   }
   Draft.safe(snapshot.body);
   for(const part of line.parts){
     if(part.start>t)break;
     const s=part.s;
     if(part.end<=t){snapshot.strokes.push(s);continue;}
     const elapsed=Math.max(0,Math.floor(t-part.start));
     const {idx,tip}=Ink.tipAt(s,elapsed);
     const points=s.p.slice(0,idx);
     if(!points.length||points.at(-1)[2]<tip[2])points.push(tip.slice());
     snapshot.strokes.push({...s,p:points});
     break;
   }
   return snapshot;
 }
 function fold(s){
   return String(s).toLocaleLowerCase('hr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
 }
 const BLOCK=/^<\/?(?:p|div|br|h[123]|li|blockquote|ul|ol|table|tbody|tr|t[dh])>$/;
 function bodyText(body){
   // Text between the tags is collected in one pass. Removing tags could leave a new one made of the pieces.
   let out='';
   for(const [part,text] of (body||'').matchAll(/<[^>]*>|([^<]+|<)/g))out+=text??(part==='<li data-done="">'?' ☑ ':BLOCK.test(part)?' ':'');
   return out.replace(/&#8203;/g,' ').replace(/&gt;/g,'>').replace(/&lt;/g,'<')
    .replace(/&amp;/g,'&').replace(/\s+/gu,' ').trim();
 }
 // Recover a character's position in the canonical markup, then walk edit
 // deltas backwards. This distinguishes repeated words in different paragraphs.
 function origin(body,edits,offset){
   if(!Number.isInteger(offset)||offset<0)return -1;
   let pos=0;
   while(pos<body.length){
     if(body[pos]==='<'){
       const end=body.indexOf('>',pos);if(end<0)return -1;
       pos=end+1;continue;
     }
     if(body.startsWith('&#8203;',pos)){pos+=7;continue;}
     if(body[pos]==='\u200b'){pos++;continue;}
     if(offset===0)break;
     offset--;
     if(body.startsWith('&amp;',pos))pos+=5;
     else if(body.startsWith('&gt;',pos)||body.startsWith('&lt;',pos))pos+=4;
     else pos++;
   }
   if(pos>=body.length)return -1;
   for(let i=edits.length-1;i>=0;i--){
     const e=edits[i];if(pos<e.pos)continue;
     if(pos<e.pos+e.add.length)return i;
     pos+=e.del-e.add.length;
   }
   return -1;
 }
 function filterNotes(rows,query,mode='all'){
   const terms=fold(query).trim().split(/\s+/u);
   return rows.filter(d=>{
      if(Boolean(d.trashed)!==(mode==='trash'))return false;
      if(mode==='pinned'&&!d.pinned)return false;
      const str=fold(d.name+' '+bodyText(d.body));
      return terms.every(t=>str.includes(t));
   }).sort((a,b)=>mode==='trash'?b.trashed-a.trashed:(+!!b.pinned)-(+!!a.pinned)||b.last-a.last);
 }
 return {at,filterNotes,bodyText,fold,origin};
})();
if(typeof module!=='undefined')module.exports=Versions;
