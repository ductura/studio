'use strict';
// Analiza teksta (studio `coding`), the part without a screen: transcripts, codes, coded passages, counts and agreement.
//
// A passage is {d,c,a,b,by,memo}: characters a to b (UTF-16, b excluded) of transcript d, code c, coder by. One coder never has two
// overlapping passages of the same code; they are joined, so a count means separate places in the text.
// A transcript is {id,name,key,n,speakers,memo} and, when it is present, {text,who}: paragraphs joined by \n and the speaker of each
// one (-1 for none). `key` names that text. A saved step holds only the texts that no earlier step has (see lean and whole), so the
// history of a work grows with the coding and not with the length of the interviews.
const KodJezgra=(()=>{
 const L={docs:40,text:300000,total:1200000,paras:6000,speakers:30,codes:150,marks:6000,name:60,title:80,speaker:40,def:1500,memo:4000,depth:3,shown:12,cols:10};
 const COLOURS=8;
 class Problem extends Error{}
 const stop=t=>{throw new Problem(t);};
 const room=(s,d,length)=>{if(s.docs.reduce((n,q)=>n+(q===d?0:q.n),length)>L.total)stop('Svi prijepisi zajedno smiju imati do '+String(L.total/1e6).replace('.',',')+' milijuna znakova.');};
 const pl=(n,one,few,many)=>n+' '+(n%10===1&&n%100!==11?one:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?few:many);

 // ---------- text ----------
 // 53-bit hash (cyrb53); it only names a text inside one work.
 function key(text,who){
  let a=0xdeadbeef,b=0x41c6ce57;const s=text+'\n'+who.join(',');
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return (4294967296*(2097151&b)+(a>>>0)).toString(16).padStart(14,'0');
 }
 const tidy=t=>t.normalize('NFC').replace(/^\ufeff/,'').replace(/\r\n?|[\u2028\u2029\v\f]/g,'\n').replace(/[\u0000-\u0008\u000e-\u001f\u007f\u200b\u2060]/g,'').replace(/[\t\u00a0]/g,' ');
 const rows=t=>tidy(t).split('\n').map(q=>q.trim()).filter(Boolean);
 const LABEL=/^((?:[[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?\s+)?)([\p{L}\d][\p{L}\p{M}\d .'’_()/-]{0,38}?)\s*:(?:\s+|$)/u;
 const ASKS=/^(i|ispitiva[čc](ica)?|intervjuer(ica)?|voditelj(ica)?|moderator(ica)?|novinar(ka)?|istra[žz]iva[čc](ica)?)( ?\d+)?$/iu;
 const KNOWN=/^(i|p|s|o|r|ispitani(k|ca)|sugovorni(k|ca)|sudioni(k|ca)|kazivač(ica)?|student(ica)?)( ?\d+)?$/iu;
 const HEADING=/^(prvo|citat|napomena)$/i,BARE=/^[iop]$/i;
 // Names in front of a colon that are probably speakers: they come back, or they are usual words for one. A heading such as
 // „Napomena” never is, and one lone letter is not enough.
 // With `all` also the names met only once, which the student can add.
 function speakers(text,all=false){
  const seen=new Map();
  for(const r of rows(text)){const m=LABEL.exec(r);if(m&&m[2].split(/\s+/).length<=3&&/^[\p{Lu}\d]/u.test(m[2]))seen.set(m[2],(seen.get(m[2])||0)+1);}
  return [...seen].filter(([n,k])=>all||!HEADING.test(n)&&(k>1||!BARE.test(n)&&(ASKS.test(n)||KNOWN.test(n)))).map(([n])=>n).slice(0,L.speakers);
 }
 const STAMP=/^(?:[[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?\s+)?/u;
 // Pasted text -> {text,who}. A paragraph without a label belongs to the speaker before it. A label is one of `names` as it is
 // written, so a speaker renamed to anything (a comma, a number sign) is still found when the text is edited.
 function parse(raw,names){
  const list=[],who=[],known=names.map((n,i)=>[n,i]).sort((p,q)=>q[0].length-p[0].length);let now=-1;
  for(const r of rows(raw)){
   const stamp=STAMP.exec(r)[0],rest=r.slice(stamp.length);let t=r;
   for(const [n,i] of known){
    const m=rest.startsWith(n)&&/^\s*:(?:\s+|$)/.exec(rest.slice(n.length));if(!m)continue;
    now=i;t=(stamp+rest.slice(n.length+m[0].length)).trim();break;
   }
   if(!t)continue;
   list.push(t);who.push(now);
  }
  const text=list.join('\n');
  if(!text)stop('U tekstu nema nijednog odlomka.');
  if(text.length>L.text)stop('Prijepis je dulji od '+L.text/1000+' tisuća znakova. Podijeli ga na dva.');
  if(list.length>L.paras)stop('Prijepis ima više od '+L.paras+' odlomaka.');
  return {text,who};
 }
 // The text as it is edited: every paragraph with its speaker.
 const written=d=>d.text.split('\n').map((t,i)=>(d.who[i]>=0?d.speakers[d.who[i]].n+': ':'')+t).join('\n');
 const starts=text=>{const out=[0];for(let i=text.indexOf('\n');i>=0;i=text.indexOf('\n',i+1))out.push(i+1);return out;};
 // Index of the paragraph that holds a character.
 function para(at,p){let lo=0,hi=at.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(at[m]<=p)lo=m;else hi=m-1;}return lo;}
 const WORD=/[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu;
 const words=t=>(t.match(WORD)||[]).length;
 // Borders of the word at a character (the nearest one in the same paragraph).
 function word(text,p){
  const a=text.lastIndexOf('\n',p-1)+1,z=text.indexOf('\n',a),line=text.slice(a,z<0?text.length:z);let best=null,far=Infinity;
  for(const m of line.matchAll(WORD)){const s=a+m.index,e=s+m[0].length,q=p<s?s-p:p>e?p-e:0;if(q<far){far=q;best=[s,e];}}
  return best;
 }
 // Moves one border of a selection by a word; the selection never becomes empty.
 function nudge(text,[a,b],end,step){
  const w=[...text.matchAll(WORD)].map(m=>[m.index,m.index+m[0].length]);
  if(end){const i=w.findIndex(q=>q[1]>=b),k=(i<0?w.length-1:i)+step;return w[k]&&w[k][1]>a?[a,w[k][1]]:[a,b];}
  let i=w.findIndex(q=>q[1]>a);if(i<0)i=w.length-1;const q=w[i+step];return q&&q[0]<b?[q[0],b]:[a,b];
 }

 // Choosing by keyboard in the paragraph a to b: a step takes the next or the previous word; with `more` it moves the end of
 // the chosen words instead. The first step takes the first word, a step back the last one.
 function pick(text,a,b,sel,step,more){
  const list=[...text.slice(a,b).matchAll(WORD)].map(m=>[a+m.index,a+m.index+m[0].length]),last=list.length-1;if(last<0)return sel;
  const at=v=>Math.max(0,Math.min(last,v)),i=sel&&sel.a>=a&&sel.b<=b?list.findIndex(w=>w[1]>sel.a):-1;
  if(i<0){const w=list[step>0?0:last];return {a:w[0],b:w[1]};}
  if(!more){const w=list[at(i+step)];return {a:w[0],b:w[1]};}
  const end=list.findLastIndex(w=>w[0]<sel.b),w=list[Math.max(i,at(end+step))];return {a:list[i][0],b:w[1]};
 }
 // ---------- changes of a text ----------
 // Myers' shortest edit between two lists; gives [a0,a1,b0,b1] for every changed part, or one part when they differ too much.
 function myers(a,b,most=1500){
  let s=0,e=0;while(s<a.length&&s<b.length&&a[s]===b[s])s++;
  while(e<a.length-s&&e<b.length-s&&a[a.length-1-e]===b[b.length-1-e])e++;
  const n=a.length-s-e,m=b.length-s-e;if(!n&&!m)return [];
  if(!n||!m)return [[s,s+n,s,s+m]];
  const all=[[s,s+n,s,s+m]],top=Math.min(n+m,most),v=new Int32Array(2*top+3),keep=[],o=top+1;let found=-1;
  search:for(let d=0;d<=top;d++){
   keep.push(v.slice(o-d-1,o+d+2));
   for(let k=-d;k<=d;k+=2){
    let x=k===-d||k!==d&&v[o+k-1]<v[o+k+1]?v[o+k+1]:v[o+k-1]+1;
    while(x<n&&x-k<m&&a[s+x]===b[s+x-k])x++;
    v[o+k]=x;if(x>=n&&x-k>=m){found=d;break search;}
   }
  }
  if(found<0){all[0][4]=1;return all;}// unsure: too much differs to say what became what
  const out=[];let x=n,y=m;
  for(let d=found;d>0;d--){
   const w=keep[d],at=k=>w[k+d+1],k=x-y,down=k===-d||k!==d&&at(k-1)<at(k+1),px=at(down?k+1:k-1),py=px-(down?k+1:k-1);
   const q=down?[s+px,s+px,s+py,s+py+1]:[s+px,s+px+1,s+py,s+py],last=out.at(-1);
   if(last&&last[0]===q[1]&&last[2]===q[3]){last[0]=q[0];last[2]=q[2];}else out.push(q);
   x=px;y=py;
  }
  return out.reverse();
 }
 const LETTER=/[\p{L}\p{N}\p{M}]/u;
 // Changed parts of a text in characters: first whole paragraphs, then the words inside the changed ones. A part that could not be
 // compared word by word is marked unsure (a fifth value), and no passage is stretched over it.
 function changes(from,to){
  const A=from.split('\n'),B=to.split('\n'),as=starts(from),bs=starts(to),out=[];
  const span=(at,list,i,j)=>[at[i],at[j-1]+list[j-1].length],edge=(at,text,i)=>i<at.length?at[i]:text.length;
  // Only words are compared; what stands between two words that stayed is replaced when it differs.
  const inside=(x0,x1,y0,y1)=>{
   const T=/[\p{L}\p{N}\p{M}]+/gu,p=[...from.slice(x0,x1).matchAll(T)],q=[...to.slice(y0,y1).matchAll(T)],kept=myers(p.map(m=>m[0]),q.map(m=>m[0])),list=[];
   if(kept[0]?.[4])return null;
   let i=0,k=0,x=x0,y=y0;
   const gap=(xe,ye)=>{
    while(x<xe&&y<ye&&from[x]===to[y]&&!LETTER.test(from[x])){x++;y++;}
    let a=xe,b=ye;while(a>x&&b>y&&from[a-1]===to[b-1]&&!LETTER.test(from[a-1])){a--;b--;}
    if(a>x||b>y)list.push([x,a,y,b]);
   };
   for(const [i0,i1,,k1] of [...kept,[p.length,p.length,q.length,q.length]]){
    for(;i<i0;i++,k++){gap(x0+p[i].index,y0+q[k].index);x=x0+p[i].index+p[i][0].length;y=y0+q[k].index+q[k][0].length;}
    i=i1;k=k1;
   }
   gap(x1,y1);return list;
  };
  // Two paragraphs are the same one when at least half of their words are shared.
  const alike=(a,b)=>{const p=new Set(a.match(WORD)),q=new Set(b.match(WORD));let n=0;for(const w of q)if(p.has(w))n++;return 2*n>=Math.max(p.size,q.size);};
  const region=(a0,a1,b0,b1,sure)=>{
   if(a0===a1||b0===b1){
    // Whole paragraphs came or went. At the very end the line break before them goes with them.
    const tail=a1===A.length&&b1===B.length&&a0>0&&b0>0?1:0;
    out.push([edge(as,from,a0)-(a0<A.length?tail:0),edge(as,from,a1),edge(bs,to,b0)-(b0<B.length?tail:0),edge(bs,to,b1)]);return;
   }
   const [x0,x1]=span(as,A,a0,a1),[y0,y1]=span(bs,B,b0,b1),n=a1-a0,list=sure?inside(x0,x1,y0,y1):null;
   if(list)for(const q of list)out.push(q);
   // As many paragraphs as before, each still recognisable (a time stamp added to all of them): one pair at a time.
   else if(n>1&&n===b1-b0&&A.slice(a0,a1).every((t,i)=>alike(t,B[b0+i]))){for(let i=0;i<n;i++)if(A[a0+i]!==B[b0+i])region(a0+i,a0+i+1,b0+i,b0+i+1,true);}
   else out.push([x0,x1,y0,y1,1]);
  };
  for(const [a0,a1,b0,b1,unsure] of myers(A,B))region(a0,a1,b0,b1,!unsure);
  return out;
 }
 // Where a border goes. Text added just outside a passage stays outside; a replaced word keeps its code.
 function carry(list,p,end){
  let shift=0;
  for(const [a,b,c,d] of list){
   if(p<a||p===a&&end)break;
   if(a===b&&p===a)return d;
   if(p<b||p===b&&end)return p===a?c:end?d:c;
   shift=d-b;
  }
  return p+shift;
 }
 // A new name of a speaker: as the text is read, and not the name of another speaker, or editing the text would mix the two.
 function renameSpeaker(d,i,name){
  name=tidy(name).replace(/\s+/g,' ').trim().slice(0,L.speaker);if(!name)stop('Upiši ime govornika.');
  if(d.speakers.some((p,k)=>k!==i&&p.n===name))stop('Govornik „'+name+'” već postoji.');
  d.speakers[i].n=name;
 }
 // Moves the passages of one transcript to its new text. Returns what the student should look at.
 function remap(s,d,to,list){
  const from=d.text,lost=[],kept=[],unsure=list.filter(q=>q[4]);let check=0;
  // The words of a passage in the new text, as whole words, when it is certain which place they are: there are as many places
  // as before, and it is the only one and not a short one, or what stands beside it stayed.
  const found=m=>{
   const q=from.slice(m.a,m.b),places=t=>{const out=[];for(let i=t.indexOf(q);i>=0;i=t.indexOf(q,i+1))if(!(LETTER.test(q[0])&&LETTER.test(t[i-1]||''))&&!(LETTER.test(q.at(-1))&&LETTER.test(t[i+q.length]||'')))out.push(i);return out;};
   const A=places(from),B=places(to),i=B[A.indexOf(m.a)];if(A.length!==B.length||i===undefined)return -1;
   const before=(t,p)=>t.slice(Math.max(0,p-20),p),after=(t,p)=>t.slice(p+q.length,p+q.length+20);
   return A.length===1&&q.length>7||before(from,m.a)===before(to,i)&&after(from,m.a)===after(to,i)?i:-1;
  };
  const once=(t,q)=>{const i=t.indexOf(q);return i>=0&&t.indexOf(q,i+1)<0?i:-1;};
  for(const m of s.marks){
   if(m.d!==d.id){kept.push(m);continue;}
   if(unsure.some(q=>m.a<q[1]&&m.b>q[0])){const i=found(m);if(i<0)lost.push(m);else kept.push({...m,a:i,b:i+m.b-m.a});continue;}
   let [a,b]=trim(to,carry(list,m.a,false),carry(list,m.b,true));
   // A passage that began and ended with a word still does, also when the punctuation next to it changed.
   if(LETTER.test(from[m.a]))while(a<b&&!LETTER.test(to[a]))a++;
   if(LETTER.test(from[m.b-1]))while(b>a&&!LETTER.test(to[b-1]))b--;
   if(a>=b||!LETTER.test(to.slice(a,b))){
    // The passage was cut and put elsewhere in the same transcript.
    const q=from.slice(m.a,m.b),i=q.length>7&&once(from,q)>=0?once(to,q):-1;if(i<0){lost.push(m);continue;}a=i;b=i+q.length;
   }else if(to.slice(a,b)!==from.slice(m.a,m.b))check++;
   kept.push({...m,a,b});
  }
  const gone=new Map();for(const m of lost){const n=code(s,m.c).name;gone.set(n,(gone.get(n)||0)+1);}
  s.marks=kept;return {lost:lost.length,check,gone:[...gone]};
 }
 function setText(s,d,text,who,list=changes(d.text,text)){
  // Passages that come to touch join their notes; when those would not fit, nothing changes.
  const was=s.marks,r=remap(s,d,text,list);try{join(s,s.marks,true);}catch(e){s.marks=was;throw e;}
  d.text=text;d.who=who;d.n=text.length;d.key=key(text,who);return r;
 }

 // Labels of an edited text that would become new speakers: not in the text before, and either repeated or a usual word for one.
 function newSpeakers(d,raw){
  const known=d.speakers.map(p=>p.n),had=speakers(d.text,true);return speakers(raw).filter(n=>!known.includes(n)&&!had.includes(n));
 }
 // An edited text. `off` are the labels the student marked as ordinary text; a label that was already text stays text.
 function edit(s,d,raw,off=new Set()){
  const known=d.speakers.map(p=>p.n),names=[...known,...newSpeakers(d,raw).filter(n=>!off.has(n))].slice(0,L.speakers);
  const {text,who}=parse(raw,names);room(s,d,text.length);const used=new Set(who),to=names.map((_,i)=>i<known.length?i:-1);
  const added=names.filter((_,i)=>i>=known.length&&used.has(i));
  added.forEach((n,i)=>{to[names.indexOf(n)]=known.length+i;});
  const r=setText(s,d,text,who.map(i=>i<0?i:to[i]));
  d.speakers.push(...added.map(n=>({n:n.slice(0,L.speaker),q:ASKS.test(n)})));
  return {...r,added};
 }

 // ---------- state ----------
 const doc=(s,id)=>s.docs.find(d=>d.id===id),code=(s,id)=>s.codes.find(c=>c.id===id);
 const blank=()=>({docs:[],codes:[],marks:[],by:0,coders:['Koder 1','Koder 2'],memo:'',next:1,demo:false,light:false,pic:0,roll:false,unit:0,skip:false});
 function addDoc(s,name,raw,names,asks=[]){
  if(s.docs.length>=L.docs)stop('Granica je '+L.docs+' prijepisa u jednom radu.');
  const {text,who}=parse(raw,names);room(s,null,text.length);
  const used=new Set(who),order=names.map((_,i)=>i).filter(i=>used.has(i)),d={id:s.next++,name:name.trim().slice(0,L.title)||'Intervju '+(s.docs.length+1),memo:'',speakers:order.map(i=>({n:names[i].slice(0,L.speaker),q:asks.includes(names[i])})),text,who:who.map(i=>order.indexOf(i)),n:text.length};
  d.key=key(d.text,d.who);s.docs.push(d);return d;
 }
 function dropDoc(s,id){s.docs=s.docs.filter(d=>d.id!==id);s.marks=s.marks.filter(m=>m.d!==id);}
 function trim(text,a,b){a=Math.max(0,a);b=Math.min(text.length,b);while(a<b&&/\s/.test(text[a]))a++;while(b>a&&/\s/.test(text[b-1]))b--;return [a,b];}
 // One order of passages, and passages of the same code and coder that overlap become one.
 // With `strict` a note that would not fit stops the change, and the passages stay as they were.
 function join(s,list=s.marks,strict=false){
  const at=new Map(s.docs.map((d,i)=>[d.id,i])),last=new Map(),out=[];
  for(const m of [...list].sort((p,q)=>at.get(p.d)-at.get(q.d)||p.a-q.a||p.b-q.b||p.c-q.c||p.by-q.by)){
   const k=m.d+'/'+m.c+'/'+m.by,p=last.get(k);
   if(p&&m.a<p.b){p.b=Math.max(p.b,m.b);const t=[p.memo,m.memo].filter(Boolean);if(new Set(t).size>1){p.memo=t.join('\n');if(strict&&p.memo.length>L.memo)stop('Bilješke spojenih ulomaka zajedno bi bile dulje od '+L.memo+' znakova. Skrati jednu pa ponovi.');p.memo=p.memo.slice(0,L.memo);}else if(t.length)p.memo=t[0];}
   else{const q={...m};last.set(k,q);out.push(q);}
  }
  s.marks=out;
 }
 function addMark(s,d,c,a,b){
  if(s.marks.length>=L.marks)stop('Granica je '+L.marks+' kodiranih ulomaka.');
  [a,b]=trim(doc(s,d).text,a,b);if(a>=b)stop('Odaberi barem jednu riječ.');
  join(s,[...s.marks,{d,c,a,b,by:s.by}],true);
 }
 // New borders of a passage; a neighbour of the same code that it now overlaps is joined with it, notes and all.
 function resize(s,mark,a,b){
  [a,b]=trim(doc(s,mark.d).text,a,b);if(a>=b)stop('Odaberi barem jednu riječ.');
  join(s,[...s.marks.filter(m=>m!==mark),{...mark,a,b}],true);
 }
 // ---------- code book ----------
 function tree(s){
  const out=[],walk=(up,depth,no)=>s.codes.filter(c=>c.up===up).forEach((c,i)=>{const n=no+(i+1);out.push({c,depth,no:n});walk(c.id,depth+1,n+'.');});
  walk(0,0,'');return out;
 }
 const below=(s,id)=>{const out=new Set([id]);for(const {c} of tree(s))if(out.has(c.up))out.add(c.id);return out;};
 const height=(s,id)=>{const list=tree(s),i=list.findIndex(q=>q.c.id===id),own=below(s,id);return Math.max(...list.filter(q=>own.has(q.c.id)).map(q=>q.depth))-list[i].depth;};
 // Codes that can be the parent of this one.
 const parents=(s,id)=>{const own=id?below(s,id):new Set(),h=id?height(s,id):0;return tree(s).filter(q=>!own.has(q.c.id)&&q.depth+1+h<L.depth);};
 function addCode(s,name,up=0){
  name=name.replace(/\s+/g,' ').trim().slice(0,L.name);if(!name)stop('Upiši naziv koda.');
  if(s.codes.some(c=>c.name.toLowerCase()===name.toLowerCase()))stop('Kod „'+name+'” već postoji.');
  if(s.codes.length>=L.codes)stop('Granica je '+L.codes+' kodova.');
  // The colour used least so far; the number and the line pattern tell codes of one colour apart.
  const n=Array(COLOURS).fill(0);for(const c of s.codes)n[c.col]++;
  const c={id:s.next++,up,name,col:n.indexOf(Math.min(...n)),def:'',yes:'',no:'',memo:''};s.codes.push(c);return c;
 }
 function rename(s,id,name){
  name=name.replace(/\s+/g,' ').trim().slice(0,L.name);if(!name)stop('Upiši naziv koda.');
  if(s.codes.some(c=>c.id!==id&&c.name.toLowerCase()===name.toLowerCase()))stop('Kod „'+name+'” već postoji. Za jedan zajednički kod koristi Spoji.');
  const c=code(s,id);if(c.name!==name)delete c.quote;c.name=name;
 }
 function dropCode(s,id){const c=code(s,id);for(const q of s.codes)if(q.up===id)q.up=c.up;s.codes=s.codes.filter(q=>q!==c);s.marks=s.marks.filter(m=>m.c!==id);}
 // Everything of one code goes to another: passages, subcodes and written notes.
 function merge(s,from,into){
  if(from===into)stop('Odaberi drugi kod.');
  const a=code(s,from),b=code(s,into),notes={};
  // Nothing is cut off: what would not fit stops the merge before anything changes.
  for(const f of ['def','yes','no','memo']){const max=f==='memo'?L.memo:L.def;notes[f]=[b[f],a[f]].filter(Boolean).join('\n');if(notes[f].length>max)stop((f==='memo'?'Bilješke':'Definicije ili upute')+' spojenih kodova zajedno bi bile dulje od '+max+' znakova. Skrati jednu pa spoji ponovno.');}
  join(s,s.marks.map(m=>m.c===from?{...m,c:into}:m),true);
  // The target can be below the merged code; it then takes its place.
  if(below(s,from).has(into))b.up=a.up;
  for(const q of s.codes)if(q.up===from&&q!==b)q.up=into;
  for(const q of tree(s).filter(q=>q.depth>=L.depth))q.c.up=b.up;
  Object.assign(b,notes);s.codes=s.codes.filter(q=>q!==a);
 }
 // Chosen passages (indexes) move to another code.
 function move(s,list,to){if(!list.length)stop('Označi barem jedan ulomak.');const chosen=new Set(list);join(s,s.marks.map((m,i)=>chosen.has(i)?{...m,c:to}:m),true);}

 // ---------- words of respondents outside the transcripts ----------
 // The same words written another way (composed letters, soft hyphens from a PDF) are still the same words.
 const RUN=4,grams=new Map(),lower=t=>t.toLowerCase().replace(/’/g,"'"),clean=t=>t.normalize('NFC').replace(/\u00ad/g,'');
 function runs(d){
  let g=grams.get(d.key);
  if(!g){g=new Set();const w=(lower(clean(d.text)).match(WORD)||[]);for(let i=0;i+RUN<=w.length;i++)g.add(w.slice(i,i+RUN).join(' '));if(grams.size>2*L.docs)grams.clear();grams.set(d.key,g);}
  return g;
 }
 const CUT='[riječi ispitanika izostavljene]';
 // Four or more words in a row that stand in a transcript are a quotation, wherever the student wrote them. `old` are earlier
 // states of the work: a quotation stays one after its interview is edited or removed.
 // The texts are read once, for many pieces.
 function hider(s,old=[]){const sets=[...kept([s,...old]).values()].map(runs);return t=>cut(sets,t);}
 const hide=(s,t,old)=>hider(s,old)(t);
 function cut(sets,given){
  if(!given)return given;
  const t=clean(given),w=[...t.matchAll(WORD)],low=w.map(m=>lower(m[0])),hit=w.map(()=>false);
  for(let i=0;i+RUN<=w.length;i++)if(sets.some(g=>g.has(low.slice(i,i+RUN).join(' '))))hit.fill(true,i,i+RUN);
  let out='',at=0;
  for(let i=0;i<w.length;i++)if(hit[i]){let j=i;while(hit[j+1])j++;out+=t.slice(at,w[i].index)+CUT;at=w[j].index+w[j][0].length;i=j;}
  return at?out+t.slice(at):given;
 }
 // Quotations of words that only earlier states of the work hold: a removed interview, or wording that was changed since.
 function gone(history,now){
  const texts=kept([...history,...now]),live=new Set(now.flatMap(q=>(q.docs||[]).map(d=>d.key)));
  const current=[...live].map(k=>texts.get(k)).filter(Boolean).map(runs),only=new Set();
  for(const [k,d] of texts)if(!live.has(k))for(const q of runs(d))if(!current.some(c=>c.has(q)))only.add(q);
  return t=>cut([only],t);
 }
 // A state for someone else who gets the data: the same, without those quotations in anything the student wrote.
 function share(s,history,now){
  if(s.closed)return s;
  const h=gone(history,now),fit=(v,max)=>{const t=h(v);return t===v?v:t.slice(0,max);};
  return {...s,memo:fit(s.memo,L.memo),coders:s.coders.map(t=>fit(t,L.speaker)),
   docs:s.docs.map(d=>({...d,name:fit(d.name,L.title),memo:fit(d.memo,L.memo),speakers:d.speakers.map(p=>({...p,n:fit(p.n,L.speaker)}))})),
   codes:s.codes.map(c=>{const name=fit(c.name,L.name);return {...c,name,def:fit(c.def,L.def),yes:fit(c.yes,L.def),no:fit(c.no,L.def),memo:fit(c.memo,L.memo),...(name===c.name?{}:{quote:1})};}),
   marks:s.marks.map(m=>m.memo===undefined?m:{...m,memo:fit(m.memo,L.memo)})};
 }
 // Marks the codes whose name is a quotation, so that pictures can leave it out. The mark stays until the code is renamed, also
 // when the quoted words leave the transcripts.
 function flag(s,old){const h=hider(s,old);for(const c of s.codes)if(h(c.name)!==c.name)c.quote=1;return s;}
 const label=c=>c.quote?'Kod iz riječi ispitanika':c.name;
 // ---------- pseudonyms ----------
 const edge=list=>new RegExp('(?<![\\p{L}\\p{N}\\p{M}])(?:'+list.map(t=>t.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&')).join('|')+')(?![\\p{L}\\p{N}\\p{M}])','gu');
 // Everything written in the work: calls f(text) for each piece and puts back what it returns.
 function each(s,f){
  s.memo=f(s.memo);s.coders=s.coders.map(f);
  for(const d of s.docs){d.name=f(d.name);d.memo=f(d.memo);for(const p of d.speakers)p.n=f(p.n);}
  for(const c of s.codes)for(const k of ['name','def','yes','no','memo'])c[k]=f(c[k]);
  for(const m of s.marks)if(m.memo)m.memo=f(m.memo);
 }
 // Forms of a name in the work (Ana, Ane, Ani, Anom) with their counts, the written one first.
 function forms(s,name){
  name=name.replace(/\s+/g,' ').trim();if(!name)return [];
  const n=new Map([[name,0]]),stem=lower(name).replace(/[aeiou]$/,''),single=!/\s/.test(name)&&stem.length>1,own=lower(name);
  const look=t=>{if(single)for(const m of t.matchAll(/[\p{L}\p{N}\p{M}]+/gu)){const q=m[0],l=lower(q);if(l===own||l.startsWith(stem)&&l.length<=stem.length+4&&/^\p{Lu}/u.test(q))n.set(q,(n.get(q)||0)+1);}else n.set(name,n.get(name)+(t.match(edge([name]))||[]).length);return t;};
  for(const d of s.docs)if(d.text!==undefined)look(d.text);each(structuredClone({...s,docs:s.docs.map(({text:_,who:_w,...d})=>d)}),look);
  return [...n].filter(([,k])=>k).sort((a,b)=>(b[0]===name)-(a[0]===name)||b[1]-a[1]).slice(0,40);
 }
 // pairs: [[from,to]]. All at once, so that one pseudonym is never replaced by the next. Returns the number of replacements.
 // All or nothing: past a limit the work stays as it was.
 function pseudonyms(s,pairs){
  const was=structuredClone(s);
  try{return rewrite(s,pairs);}catch(e){Object.assign(s,was);throw e;}
 }
 function rewrite(s,pairs){
  const map=new Map(pairs.map(([a,b])=>[a,b.replace(/\s+/g,' ').trim()]));if(!map.size)stop('Označi barem jedan oblik.');
  if([...map.values()].some(v=>!v))stop('Upiši zamjenu za svaki označeni oblik.');
  const re=edge([...map.keys()].sort((a,b)=>b.length-a.length));let n=0;
  const swap=t=>t.replace(re,q=>{n++;return map.get(q);});
  for(const d of s.docs)if(d.text!==undefined){
   const list=[];let to='',at=0;
   for(const m of d.text.matchAll(re)){const v=map.get(m[0]);n++;to+=d.text.slice(at,m.index);list.push([m.index,m.index+m[0].length,to.length,to.length+v.length]);to+=v;at=m.index+m[0].length;}
   if(list.length){to+=d.text.slice(at);if(to.length>L.text)stop('Prijepis bi nakon zamjene bio predug.');setText(s,d,to,d.who,list);}
  }
  room(s,null,0);
  each(s,swap);
  const long=(v,max,what)=>{if(v&&v.length>max)stop(what+' bi nakon zamjene bila dulja od '+max+' znakova. Skrati je pa ponovi zamjenu.');};
  long(s.memo,L.memo,'Bilješka o istraživanju');for(const d of s.docs)long(d.memo,L.memo,'Bilješka uz prijepis');for(const m of s.marks)long(m.memo,L.memo,'Bilješka uz ulomak');
  for(const c of s.codes){long(c.memo,L.memo,'Bilješka uz kod „'+c.name+'”');for(const k of ['def','yes','no'])long(c[k],L.def,'Definicija ili uputa koda „'+c.name+'”');}
  s.coders=s.coders.map(t=>t.slice(0,L.speaker));for(const d of s.docs){d.name=d.name.slice(0,L.title);for(const p of d.speakers)p.n=p.n.slice(0,L.speaker);}
  for(const c of s.codes)c.name=c.name.slice(0,L.name);
  for(const d of s.docs){const seen=new Set();for(const p of d.speakers){if(seen.has(p.n))stop('Dva govornika u istom prijepisu dobila bi isto ime „'+p.n+'”. Upiši različite zamjene.');seen.add(p.n);}}
  return n;
 }

 // ---------- counts ----------
 const mine=(s,by=s.by)=>s.marks.filter(m=>m.by===by);
 // Passages of a code: with the place in the transcript when the text is here.
 function passages(s,ids,by=s.by){
  const at=new Map();
  return s.marks.flatMap((m,i)=>{
   if(m.by!==by||!ids.has(m.c))return [];
   const d=doc(s,m.d);if(d.text===undefined)return [{i,m,d}];
   if(!at.has(d.id))at.set(d.id,starts(d.text));const p=para(at.get(d.id),m.a),q=para(at.get(d.id),m.b-1);
   return [{i,m,d,text:d.text.slice(m.a,m.b),from:p+1,to:q+1,who:[...new Set(d.who.slice(p,q+1))].filter(k=>k>=0).map(k=>d.speakers[k].n)}];
  });
 }
 // Codes by transcripts. With `roll` a code also counts its subcodes; the same place coded twice there counts once.
 function matrix(s,roll=s.roll,by=s.by){
  const list=tree(s),own=mine(s,by);
  const rows=list.map(q=>{
   const ids=roll?below(s,q.c.id):new Set([q.c.id]),seen=s.docs.map(()=>new Set());
   for(const m of own)if(ids.has(m.c))seen[s.docs.findIndex(d=>d.id===m.d)].add(m.a+'/'+m.b);
   const n=seen.map(v=>v.size);return {...q,n,sum:n.reduce((a,b)=>a+b,0)};
  });
  return {rows,docs:s.docs,totals:s.docs.map(d=>own.filter(m=>m.d===d.id).length),sum:own.length};
 }
 // How many pairs of passages of two codes share at least one character. The diagonal is the number of passages of the code.
 function together(s,by=s.by){
  const list=tree(s),at=new Map(list.map((q,i)=>[q.c.id,i])),n=list.map(()=>Array(list.length).fill(0)),open=[];let d=0;
  for(const m of mine(s,by)){
   if(m.d!==d){open.length=0;d=m.d;}
   for(let i=open.length-1;i>=0;i--)if(open[i].b<=m.a)open.splice(i,1);
   const i=at.get(m.c);n[i][i]++;for(const q of open){const j=at.get(q.c);if(i!==j){n[i][j]++;n[j][i]++;}}
   open.push(m);
  }
  return {rows:list,n};
 }
 // Cohen's kappa from the four counts: both, only the first, only the second, neither.
 function kappa(a,b,c,d){
  const n=a+b+c+d;if(!n)return {n,po:null,pe:null,k:null};
  const po=(a+d)/n,pe=((a+b)*(a+c)+(c+d)*(b+d))/(n*n);return {n,po,pe,k:1-pe<1e-12?null:(po-pe)/(1-pe)};
 }
 // Two coders. The unit is a paragraph (0) or a character (1); only transcripts that both have coded are compared.
 // Over all codes: the mean observed and the mean expected agreement in the formula of kappa (de Vries et al., 2008).
 function agree(s,unit=s.unit,skip=s.skip){
  const docs=s.docs.filter(d=>d.text!==undefined&&[0,1].every(by=>s.marks.some(m=>m.d===d.id&&m.by===by))),out=[];let units=0;
  const parts=docs.map(d=>{const at=starts(d.text);return d.who.map((w,i)=>[at[i],(at[i+1]??d.text.length+1)-1,w]).filter(p=>!(skip&&p[2]>=0&&d.speakers[p[2]].q));});
  units=parts.reduce((n,p)=>n+(unit?p.reduce((q,[a,b])=>q+b-a,0):p.length),0);
  for(const q of tree(s)){
   const t=[0,0,0,0];let any=false;
   docs.forEach((d,i)=>{
    const own=s.marks.filter(m=>m.d===d.id&&m.c===q.c.id);if(own.length)any=true;
    if(unit){
     const v=new Uint8Array(d.text.length);for(const m of own)for(let p=m.a;p<m.b;p++)v[p]|=1<<m.by;
     for(const [a,b] of parts[i])for(let p=a;p<b;p++)t[v[p]]++;
    }else for(const [a,b] of parts[i]){let v=0;for(const m of own)if(m.a<b&&m.b>a)v|=1<<m.by;t[v]++;}
   });
   if(any)out.push({...q,both:t[3],one:t[1],two:t[2],none:t[0],...kappa(t[3],t[1],t[2],t[0])});
  }
  const mean=f=>out.reduce((n,r)=>n+r[f],0)/out.length,ok=out.length&&units,po=ok?mean('po'):null,pe=ok?mean('pe'):null;
  return {docs,units,rows:units?out:[],po,pe,k:ok&&1-pe>1e-12?(po-pe)/(1-pe):null,unit,skip};
 }

 // ---------- saved steps ----------
 const kept=list=>{const m=new Map();for(const s of list)for(const d of s.docs||[])if(d.text!==undefined)m.set(d.key,d);return m;};
 // The step to save: a text that an earlier step already has is left out. Without `list` all texts are left out (to compare steps).
 function lean(s,list){if(s.closed)return s;const have=list&&kept(list);return {...s,docs:s.docs.map(d=>{if(have&&!have.has(d.key))return d;const {text:_,who:_w,...q}=d;return q;})};}
 // The step with its texts again.
 function whole(s,list){if(s.closed||s.docs.every(d=>d.text!==undefined))return s;const have=kept(list);return {...s,docs:s.docs.map(d=>{const q=d.text===undefined&&have.get(d.key);return q?{...d,text:q.text,who:q.who}:d;})};}
 // Earlier steps in a file for someone else: they carry only what the last ones (`last`) still say, so a name that was replaced by a
 // pseudonym, a removed interview or a removed note does not leave with them.
 function settle(s,last){
  if(s.closed||last.includes(s))return s;
  const keys=new Set(last.flatMap(q=>q.docs||[]).map(d=>d.key));
  // Every sheet numbers its own transcripts and codes, so names come only from the sheet this step belongs to: the one whose
  // last step shares the most with it. When that cannot be told, the step gets neutral names.
  const score=q=>100*(q.docs||[]).filter(d=>s.docs.some(o=>o.key===d.key)).length+(q.codes||[]).filter(c=>s.codes.some(o=>o.id===c.id&&o.name===c.name)).length;
  const marks=last.map(score),best=Math.max(0,...marks),own=last.length===1?last:best?last.filter((_,i)=>marks[i]===best):[];
  const agreed=(field,say)=>{const m=new Map();for(const q of own)for(const v of q[field]||[]){const was=m.get(v.id);m.set(v.id,was===undefined||was&&say(was)===say(v)?v:null);}return m;};
  const D=agreed('docs',d=>d.name+d.speakers.map(p=>p.n)),C=agreed('codes',c=>c.name+c.quote);
  return {...s,memo:'',coders:['Koder 1','Koder 2'],
   docs:s.docs.map((d,i)=>{const {text,who,...q}=d,z=D.get(d.id);return {...q,...(keys.has(d.key)&&text!==undefined?{text,who}:{}),name:z?z.name:'Prijepis '+(i+1),memo:'',speakers:d.speakers.map((p,k)=>({n:z?.speakers[k]?.n??'Govornik '+(k+1),q:p.q}))};}),
   codes:s.codes.map(c=>{const z=C.get(c.id),q={...c,name:z?z.name:'Kod '+c.id,def:'',yes:'',no:'',memo:''};if(z?.quote)q.quote=1;else delete q.quote;return q;}),
   marks:s.marks.map(({memo:_,...m})=>m)};
 }

 // Every step holds all passages and the whole code book, and a work keeps up to 42 MB of steps (Pro10). Empty until half of
 // that is used or about 300 steps are left; a step is at least as large as the last one.
 const HISTORY=42e6;
 function space(used,step){
  const left=Math.max(0,Math.floor((HISTORY-used)/step));if(used<HISTORY/2&&left>=300)return '';
  return 'Povijest ovog rada ima ograničenje: zauzeto je '+String(Math.round(used/1e5)/10).replace('.',',')+' od 42 MB, pa stane još najviše oko '+pl(left>99?Math.floor(left/10)*10:left,'izmjena','izmjene','izmjena')+'. Kad se popuni, nove izmjene ne spremaju se. Kopija i varijanta nose istu povijest, zato ostale razgovore analiziraj u novom radu.';
 }
 // ---------- validity ----------
 const T=(v,n,min=0)=>typeof v==='string'&&v.length<=n&&v.trim().length>=min,I=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi,B=v=>typeof v==='boolean';
 const only=(o,must,may=[])=>!!o&&typeof o==='object'&&!Array.isArray(o)&&must.every(k=>Object.hasOwn(o,k))&&Object.keys(o).every(k=>must.includes(k)||may.includes(k));
 function valid(s){
  if(!only(s,Object.keys(blank()))||![s.docs,s.codes,s.marks,s.coders].every(Array.isArray))return false;
  if(s.docs.length>L.docs||s.codes.length>L.codes||s.marks.length>L.marks||!I(s.next,1,1e9)||!I(s.by,0,1)||!I(s.pic,0,1)||!I(s.unit,0,1)||![s.demo,s.light,s.roll,s.skip].every(B)||!T(s.memo,L.memo)||s.coders.length!==2||!s.coders.every(t=>T(t,L.speaker,1)))return false;
  const D=new Map(),C=new Map();let total=0;
  for(const d of s.docs){
   if(!only(d,['id','name','key','n','speakers','memo'],['text','who'])||!I(d.id,1,s.next-1)||D.has(d.id)||!T(d.name,L.title,1)||!/^[0-9a-f]{14}$/.test(d.key)||!I(d.n,1,L.text)||!T(d.memo,L.memo))return false;
   if(!Array.isArray(d.speakers)||d.speakers.length>L.speakers||!d.speakers.every(p=>only(p,['n','q'])&&T(p.n,L.speaker,1)&&B(p.q)))return false;
   if((d.text===undefined)!==(d.who===undefined))return false;
   if(d.text!==undefined&&(!T(d.text,L.text,1)||d.text.length!==d.n||!Array.isArray(d.who)||d.who.length>L.paras||d.who.length!==d.text.split('\n').length||!d.who.every(w=>I(w,-1,d.speakers.length-1))))return false;
   total+=d.n;D.set(d.id,d);
  }
  if(total>L.total)return false;
  for(const c of s.codes){if(!only(c,['id','up','name','col','def','yes','no','memo'],['quote'])||!I(c.id,1,s.next-1)||C.has(c.id)||!I(c.col,0,COLOURS-1)||!T(c.name,L.name,1)||![c.def,c.yes,c.no].every(t=>T(t,L.def))||!T(c.memo,L.memo)||c.quote!==undefined&&c.quote!==1)return false;C.set(c.id,c);}
  // Every code is reached from the top, so there are no circles.
  if(!s.codes.every(c=>I(c.up,0,1e9)&&(!c.up||C.has(c.up)&&c.up!==c.id)))return false;
  for(const c of s.codes){let n=1;for(let q=c;q.up;q=C.get(q.up))if(++n>L.depth)return false;}
  if(!s.marks.every(m=>only(m,['d','c','a','b','by'],['memo'])&&D.has(m.d)&&C.has(m.c)&&I(m.a,0,L.text)&&I(m.b,m.a+1,D.get(m.d).n)&&I(m.by,0,1)&&(m.memo===undefined||T(m.memo,L.memo))))return false;
  // In the order of join, and one coder never has one code twice on the same place: the counts rely on both.
  const order=new Map(s.docs.map((d,i)=>[d.id,i])),end=new Map();let doc0=0,a0=0;
  return s.marks.every(m=>{const i=order.get(m.d),k=m.d+'/'+m.c+'/'+m.by,ok=(i>doc0||i===doc0&&m.a>=a0)&&m.a>=(end.get(k)||0);doc0=i;a0=m.a;end.set(k,m.b);return ok;});
 }

 // ---------- picture and finding ----------
 // Everything the picture shows; also the form for someone else. No transcript, title, speaker or note, and no code named by a quotation.
 function model(s){
  if(s.closed)return s;
  const m=matrix(s),t=together(s),by=m.rows.map((r,i)=>[i,r.sum]).sort((a,b)=>b[1]-a[1]||a[0]-b[0]),most=s.pic?L.cols:L.shown,pick=by.slice(0,most).map(q=>q[0]).sort((a,b)=>a-b);
  const name=i=>m.rows[i].no+' '+label(m.rows[i].c);let cols,cells;
  if(s.pic){cols=pick.map(i=>m.rows[i].no);cells=pick.map(i=>pick.map(j=>t.n[i][j]));}
  else{
   const many=m.docs.length>L.cols,k=many?L.cols-1:m.docs.length;cols=m.docs.slice(0,k).map((_,i)=>'I'+(i+1));if(many)cols.push('ostali');cols.push('Ukupno');
   cells=pick.map(i=>{const n=m.rows[i].n;return [...n.slice(0,k),...(many?[n.slice(k).reduce((a,b)=>a+b,0)]:[]),m.rows[i].sum];});
  }
  const out={closed:1,title:s.pic?'Preklapanje kodova':'Kodovi po prijepisima',said:said(s,m,t),demo:s.demo,light:s.light,pic:s.pic,rows:pick.map(name),cols,cells,more:m.rows.length-pick.length};
  return out;
 }
 const closed=s=>{const m=model(s);if(!validClosed(m))throw Error('closed');return m;};
 function validClosed(s){
  return only(s,['closed','title','said','demo','light','pic','rows','cols','cells','more'])&&s.closed===1&&T(s.title,80)&&Array.isArray(s.said)&&s.said.length<=8&&s.said.every(t=>T(t,600))&&B(s.demo)&&B(s.light)&&I(s.pic,0,1)&&I(s.more,0,L.codes)&&
   Array.isArray(s.rows)&&s.rows.length<=L.shown&&s.rows.every(t=>T(t,L.name+20))&&Array.isArray(s.cols)&&s.cols.length<=L.cols+1&&s.cols.every(t=>T(t,20))&&Array.isArray(s.cells)&&s.cells.length===s.rows.length&&s.cells.every(r=>Array.isArray(r)&&r.length===s.cols.length&&r.every(v=>I(v,0,1e7)));
 }
 function said(s,m=matrix(s),t=together(s)){
  if(!m.sum)return ['Još nema kodiranih ulomaka.'];
  const used=m.rows.filter(r=>mine(s).some(q=>q.c===r.c.id)).length,docs=m.totals.filter(Boolean).length,out=['Kodiranje obuhvaća '+pl(m.sum,'ulomak','ulomka','ulomaka')+' u '+pl(docs,'prijepisu','prijepisa','prijepisa')+', uz '+pl(used,'korišteni kod','korištena koda','korištenih kodova')+'.'];
  const top=Math.max(...m.rows.map(r=>r.sum)),first=m.rows.filter(r=>r.sum===top);
  if(first.length===1&&used>1)out.push('Najviše ulomaka ima kod „'+label(first[0].c)+'” ('+top+')'+(s.roll?', zajedno s podkodovima':'')+'.');
  let best=0,pair=[];t.n.forEach((r,i)=>r.forEach((v,j)=>{if(j>i){if(v>best){best=v;pair=[[i,j]];}else if(v&&v===best)pair.push([i,j]);}}));
  if(pair.length===1)out.push('Najčešće se preklapaju kodovi „'+label(t.rows[pair[0][0]].c)+'” i „'+label(t.rows[pair[0][1]].c)+'” ('+pl(best,'put','puta','puta')+').');
  return out;
 }
 return {L,COLOURS,Problem,CUT,pl,key,speakers,asks:n=>ASKS.test(n),parse,renameSpeaker,written,starts,para,words,word,nudge,changes,carry,setText,newSpeakers,edit,doc,code,blank,addDoc,dropDoc,trim,join,addMark,tree,below,parents,addCode,rename,dropCode,merge,move,hide,hider,flag,gone,share,label,resize,pick,space,forms,replace:pseudonyms,mine,passages,matrix,together,kappa,agree,lean,whole,settle,valid,model,closed,validClosed,said};
})();
if(typeof module!=='undefined')module.exports=KodJezgra;
