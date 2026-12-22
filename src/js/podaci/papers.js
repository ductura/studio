import { Draft } from './draft.js';
// Old notes have one drawing and no sheet identifiers. Keep their original bytes.
export const Papers=(()=>{
 const key=s=>s.sheet||1;
 const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=999999;
 const strokes=(d,id)=>d.strokes.filter(s=>key(s)===id);
 function ids(d){
   const all=new Set([1,...(d.pages||[])]);
   for(const s of d.strokes)all.add(key(s));
   for(const m of (d.body||'').matchAll(/data-fig="([1-9]\d{0,5})"/g))all.add(Number(m[1]));
   return [...all].sort((a,b)=>a-b);
 }
 function validate(d){
   const moment=q=>Number.isSafeInteger(q?.at)&&q.at>=0&&q.at<=8.64e15;
   if(d.links!==undefined&&(!Array.isArray(d.links)||!d.links.every(q=>moment(q)&&typeof q.name==='string'&&q.name.length<=200&&Number.isSafeInteger(q.size)&&q.size>=0&&typeof q.sha256==='string'&&/^[a-f0-9]{64}$/.test(q.sha256))))throw Error('link');
   if(d.audit!==undefined){
     if(!Array.isArray(d.audit)||!d.audit.every(e=>moment(e)&&['undo','redo'].includes(e.kind)&&valid(key(e.s))))throw Error('audit');
     Ink.validate({name:'',strokes:d.audit.map(e=>e.s)});
   }
   if(d.project!==undefined&&!['mode','title','brief','type','area','course'].every(k=>typeof d.project?.[k]==='string'&&d.project[k].length<=1100))throw Error('project');
   if(d.editions!==undefined){if(!Array.isArray(d.editions))throw Error('editions');for(const show of d.editions)Defense8.validate(show);}
   if(d.mentoring!==undefined)Mentor9.validate(d);
   if(d.retakes!==undefined)Revise10.valid(d);
   if(d.lineage11!==undefined){
     const x=d.lineage11;
     if(!moment(x)||typeof x.parent!=='string'||x.parent.length>128||!moment({at:x.point})||typeof x.label!=='string'||x.label.length>80)throw Error('branch');
   }
   for(const name of ['course11','folder11'])if(d[name]!==undefined&&(typeof d[name]!=='string'||d[name].length>100))throw Error('folder');
   if(d.tags13!==undefined&&(!Array.isArray(d.tags13)||d.tags13.length>12||!d.tags13.every(t=>typeof t==='string'&&t.length>0&&t.length<=40)))throw Error('tags');
   if(d.exampleOrigin11!==undefined&&typeof d.exampleOrigin11!=='boolean')throw Error('origin');
   if(d.board!==undefined)Board.check(d.board);
   if(d.bookmarks!==undefined&&(!Array.isArray(d.bookmarks)||!d.bookmarks.every(x=>Number.isSafeInteger(x?.at)&&x.at>=0&&x.at<=(d.board?.length||0)&&typeof x.name==='string'&&x.name.length<=65)))throw Error('marks');
   if(d.family!==undefined&&typeof d.family!=='string')throw Error('family');
   if(d.studio!==undefined&&!Design.modes.includes(d.studio)&&!(typeof Media!=='undefined'&&Media.fields.includes(d.studio)))throw Error('studio');
   if(d.ratio!==undefined&&![20,50,100,200].includes(d.ratio))throw Error('ratio');
   if(d.pages!==undefined&&(!Array.isArray(d.pages)||!d.pages.every(valid)))throw Error('pages');
   for(const s of d.strokes)if(s.sheet!==undefined&&!valid(s.sheet))throw Error('page');
   return d;
 }
 function pack(d){
   const data={name:d.name,strokes:d.strokes,body:d.body||'',edits:d.edits||[]};
   for(const k of ['board','bookmarks','family','project','links','audit','editions','mentoring','demo9','retakes','lineage11','folder11','course11','tags13','exampleOrigin11'])if(d[k]!==undefined)data[k]=d[k];
   if(d.pages?.length)data.pages=[...d.pages];
   if(d.studio)data.studio=d.studio;
   if(d.ratio)data.ratio=d.ratio;
   return data;
 }
 function firstWithInk(d){return d.strokes.length?key(d.strokes[0]):1;}
 function group(parts){
   const map=new Map();
   for(const p of parts){
     const n=key(p.s);if(!map.has(n))map.set(n,[]);
     map.get(n).push(p);
   }
   return map;
 }
 function upper(parts,t,field){
   let l=0,r=parts.length;
   while(l<r){const i=(l+r)>>>1;if(parts[i][field]<=t)l=i+1;else r=i;}
   return l;
 }
 function at(parts,t){
    const i=upper(parts,t,'start');return i?key(parts[i-1].s):parts.length?key(parts[0].s):1;
 }
 function select(d,id){
   const part={name:d.name+' · Skica '+id,strokes:strokes(d,id),body:'',edits:[]};
   if(d.studio)part.studio=d.studio;
   if(d.ratio)part.ratio=d.ratio;
   return part;
 }
 function pull(d,id,layer=-1){
   for(let j=d.strokes.length-1;j>=0;j--)if(key(d.strokes[j])===id&&!d.strokes[j].media?.page&&(layer===-1||(d.strokes[j].layer??1)===layer))return d.strokes.splice(j,1)[0];
 }
 function put(d,s){
   const at=upper(d.strokes,s.at,'at');d.strokes.splice(at,0,s);
 }
 function sections(blocks){
   const rows=[];
   for(let n=0;n<blocks.length;n++){
     const block=blocks[n];if(!/^h[1-3]$/.test(block.style))continue;
     const level=+block.style[1];
     let j=n+1;
     while(j<blocks.length&&(!/^h[1-3]$/.test(blocks[j].style)||+blocks[j].style[1]>level))j++;
     rows.push({start:n,end:j,title:Draft.plain(block),level});
   }
   return rows;
 }
 function inSection(blocks,section){
   const pieces=blocks.slice(section.start,section.end);
   return {text:pieces.filter(b=>b.style!=='art'),ids:[...new Set(pieces.filter(b=>b.style==='art').map(b=>b.sheet))],pieces};
 }
 function artPosition(blocks,id,checks){
   const index=blocks.findIndex(b=>b.style==='art'&&b.sheet===id);
   if(index<0)return checks.filter(Boolean).length;
   const before=blocks.slice(0,index).filter(b=>b.style!=='art').length;
   return checks.slice(0,before).filter(Boolean).length;
 }
 return {key,valid,strokes,ids,validate,pack,firstWithInk,group,upper,at,select,pull,put,sections,inSection,artPosition};
})();
