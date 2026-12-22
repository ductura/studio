'use strict';
// Izvezi za Ducturu: student odabire blokove i sprema paket .ductura koji sam
// uvozi u svoj rad. Ništa se ne šalje. U paket ide samo ono što je odabrano:
// bez naziva projekta i datoteka, bez komentara mentora i bez obrisanih dijelova.
// Povijest (vrijeme i otisak svake radnje, bez sadržaja izmjena) samo na izričit odabir.
const Izvoz12=(()=>{
 const STUDIO='12.0.0-dev';
 const kinds={text:'Tekst',sketch:'Skica',ink:'Rukopis',model:'Model',code:'Kôd',image:'Slika'};
 function plural(n,one,few,many){const a=n%10,b=n%100;return n+' '+(a===1&&b!==11?one:a>=2&&a<=4&&(b<12||b>14)?few:many);}
 function slug(name){
   const map={č:'c',ć:'c',đ:'d',š:'s',ž:'z'};
   const s=String(name||'').toLowerCase().replace(/[čćđšž]/g,c=>map[c]).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
   return s||'paket';
 }
 function bytesOf(dataUrl){
   const raw=atob(dataUrl.slice(dataUrl.indexOf(',')+1)),out=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
   return out;
 }
 const utf8=s=>new TextEncoder().encode(s);
 // A picture leaves in the form it is stored in: a JPEG one is not labelled PNG.
 const pngAsset=(name,url)=>url.startsWith('data:image/jpeg')?{name:name.replace(/png$/,'jpg'),type:'image/jpeg',bytes:bytesOf(url)}:{name,type:'image/png',bytes:bytesOf(url)};
 function size(n){return n<1e6?Math.max(1,Math.round(n/1e3))+' kB':(n/1e6).toFixed(1).replace('.',',')+' MB';}
 async function tag(prefix,value){return prefix+(await DucturaPaket.sha256(String(value))).slice(0,20);}
 function sections(body){
   const root=document.createElement('section');root.innerHTML=Draft.safe(body||'');
   const out=[];let current=null;
   for(const b of Draft.titled(Draft.blocks(root))){
     if(b.style==='art')continue;
     const text=Draft.plain(b).trim();if(!text)continue;
     if(/^h[1-3]$/.test(b.style)||!current){current={title:/^h[1-3]$/.test(b.style)?text:'Tekst',paragraphs:[]};out.push(current);}
     current.paragraphs.push({style:b.style,text});
   }
   return out;
 }
 function isModel(m){return m&&(m.kind==='model'||m.kind==='pro10'&&['arch','tech'].includes(m.mode)&&!!Pro10.get(m.mode)?.faces);}
 function codeFiles(m){
   if(m?.kind==='code')return m.files.map(({name,body})=>({name,body}));
   if(m?.kind==='pro10'&&m.mode==='code')return m.state.files.map(({name,body})=>({name,body}));
   if(m?.kind==='circuit')return [{name:'krug.c',lazy:()=>Studiji.programText('circuit',m)}];
   return null;
 }
 async function geometry(m){try{await Ucitavanje.treba('pregled');return Curate10.geometry(m);}catch{return null;}}
 function source(m){const {label,op,...rest}=structuredClone(m);return rest;}
 const NODATA=' (bez podataka)';
 // The figure as it leaves: without collected data and, if chosen, without what the picture does not show.
 async function leaving(m,cut,trim){if(cut)m=await Pro10.withoutData(m);return trim&&m.kind==='pro10'?Pro10.withoutHidden(m):m;}
 // A card for a drawing that fails must not leave in a package as if it were the drawing.
 function redrawn(mode,state,ai){const cv=canvas10(mode,state,1200,ai);if(cv.failed)throw Error('crtež');return cv.toDataURL('image/png');}
 async function mediaShot(m){
   if(m.kind==='pro10')await Pro10.ready(m.mode,m.state);
   const stamp=Media.stamp(m,0);await Media.load({strokes:[stamp]});
   // A drawing that fails is shown as a card on screen; that card must not leave in a package as if it were the drawing.
   if(m.kind==='pro10'&&Pro10.paint(document.createElement('canvas').getContext('2d'),m.mode,m.state)===false)throw Error('crtež');
   return sketchCanvas([stamp],0,1600).toDataURL('image/png');
 }
 function inkSvg(points,color){
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
   const x=Math.min(...xs)-6,y=Math.min(...ys)-6,w=Math.max(...xs)-x+6,h=Math.max(...ys)-y+6,r=v=>Math.round(v*10)/10;
   const safe=/^#[0-9a-f]{3,8}$/i.test(color||'')?color:'#22252a';
   return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[x,y,w,h].map(r).join(' ')+'" width="'+r(w)+'" height="'+r(h)+'"><polyline fill="none" stroke="'+safe+'" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" points="'+points.map(p=>r(p[0])+','+r(p[1])).join(' ')+'"/></svg>';
 }
 // Draft offsets are UTF-16 code units. Track their inserting edit without
 // expanding an entire copy of the document at every step. Unknown lineage
 // never falls back to the history of the whole notebook.
 function textHistory(body,edits,parts){
   const empty=()=>parts.map(()=>[]);
   if(!parts.length||!edits.length||edits.length>250000||body.includes('data-fig='))return empty();
   const starts=Array.from(body.matchAll(/<h[123]>/g),m=>m.index);
   if(!/^h[1-3]$/.test(parts[0].paragraphs[0].style))starts.unshift(0);
   if(starts.length!==parts.length||starts[0]!==0)return empty();
   const root=document.createElement('section');root.innerHTML=body;
   if(root.innerHTML!==body)return empty();
   let peak=0,len=0,moves=0,added=0;
   for(const e of edits){
     if(!e||!Number.isInteger(e.pos)||!Number.isInteger(e.del)||e.pos<0||e.del<0||
       e.pos+e.del>len||typeof e.add!=='string')return empty();
     if(e.del!==e.add.length)moves+=len-e.pos-e.del;
     len+=e.add.length-e.del;peak=Math.max(peak,len);added+=e.add.length;
     // Bound the work for long histories of edits at the start of a document.
     if(peak>2000000||added>14000000||moves>64000000)return empty();
   }
   if(len!==body.length)return empty();
   const owner=new Uint32Array(peak),chars=new Uint16Array(peak);
   let cutoff=0;len=0;
   for(const [i,e] of edits.entries()){
     const end=e.pos+e.del,next=e.pos+e.add.length;
     // Splitting, merging or moving headings can reassign earlier text.
     // Forget prior attribution if the structure of existing text changes.
     let reset=end<len&&/<\/?h[123]>/.test(e.add);
     for(let j=e.pos;j<end&&!reset;j++)reset=chars[j]===60||chars[j]===62;
     if(reset)cutoff=i+1;
     if(next!==end&&end<len){
       owner.copyWithin(next,end,len);chars.copyWithin(next,end,len);
     }
     // Replacements can combine a deletion in one chapter with an addition
     // in another. Keep only intact insertions with ordinary Draft fields.
     const track=!e.del&&!reset&&Object.keys(e).every(k=>['at','pos','del','add','kind'].includes(k));
     owner.fill(track?i+1:0,e.pos,next);
     for(let j=0;j<e.add.length;j++)chars[e.pos+j]=e.add.charCodeAt(j);
     len+=next-end;
   }
   const out=empty(),seen=new Uint32Array(edits.length+1),section=new Uint32Array(edits.length+1);
   let k=0;
   for(let j=0;j<len;j++){
     if(chars[j]!==body.charCodeAt(j))return empty();
     if(j===starts[k+1])k++;
     const n=owner[j];if(n<=cutoff)continue;
     if(!seen[n])section[n]=k;
     if(section[n]!==k)section[n]=parts.length;
     seen[n]++;
   }
   for(const [i,e] of edits.entries()){
     if(seen[i+1]&&seen[i+1]===e.add.length&&section[i+1]<parts.length)out[section[i+1]].push(e);
   }
   return out;
 }
 // Kandidati za izvoz. build() i events() računaju se tek kad su potrebni.
 function collect(d){
   const rows=[],add=(group,kind,label,build,events,ai)=>rows.push({group,kind,label,build,events,...(ai?.length?{ai}:{})});
   // A diagram goes with its whole record, so the file holds names that its picture may not show (one part of a divided diagram).
   const carried=(mode,state)=>{if(mode==='diagrams'&&state)rows.at(-1).whole={people:state.kind==='gen'||state.kind==='eko',part:!!state.part};};
   // Podrijetlo iz AI alata ide u podatke bloka (alat, vrijeme, upit), a naziv i slika nose oznaku i kad je primatelj ne poznaje.
   const mark=(title,ai)=>ai?.length?(title.slice(0,90)+' · navedeno: iz AI alata ('+[...new Set(ai.map(o=>o.tool))].join(', ')+')').slice(0,200):title;
   const told=ai=>ai?.length?{ai:ai.map(o=>({tool:o.tool,at:new Date(o.at).toISOString(),...(o.prompt?{prompt:o.prompt}:{})}))}:{};
   const sample=e=>d.demo11||e?.kind==='example';
   const parts=sections(d.body),body=d.body||'',edits=(d.edits||[]).slice();
   let scoped;
   for(const [index,s] of parts.entries()){
     const n=s.paragraphs.filter(p=>!/^h[1-3]$/.test(p.style)).length;
     add('Tekst','text','Tekst · „'+s.title+'” ('+plural(n,'odlomak','odlomka','odlomaka')+')',
       async()=>({kind:'text',title:s.title,data:{format:'ductura-tekst-1',paragraphs:s.paragraphs}}),
       ()=>{
         scoped??=textHistory(body,edits,parts);
         return scoped[index].map(e=>({at:e.at,raw:e,sample:sample(e)}));
       });
     rows.at(-1).textScope=s.paragraphs;
   }
   for(const n of Papers.ids(d)){
     const list=Papers.strokes(d,n);if(!list.length)continue;
     const pdf=list.find(s=>Media.page(s)),media=list.filter(s=>s.media&&!Media.page(s)).at(-1)?.media;
     const events=()=>list.map(s=>({at:s.at,raw:s,sample:sample(s),group:'list-'+n,type:Media.page(s)?'import':s.media?'snapshot':'edit'}));
     const files=codeFiles(media),own=Board.fill(d,Board.sheetOrigins(list))||[];
     if(files){
       const bare=media.kind==='pro10'?[files[media.state.i]]:files;
       add('Skice, modeli i kôd','code','Kôd · '+files.map(f=>f.name).join(', '),
         async(_,trim)=>{const done=await Promise.all((trim?bare:files).map(async f=>f.lazy?{name:f.name,body:await f.lazy()}:f));return {kind:'code',title:'Kôd · list '+n,data:{files:done},assets:[{name:'kod.ipynb',type:'application/x-ipynb+json',bytes:utf8(Labs.ipynb(done))}]};},events);
       // This block carries the files only, never the saved output of a run.
       rows.at(-1).hidden=Studiji.hiddenIn(media).filter(q=>!q.out);
     }else if(media){
       const model=isModel(media),label=(media.label||'').slice(0,80);
       add('Skice, modeli i kôd',model?'model':'image',(model?'Model · list '+n:'Studio · list '+n)+(label?' · „'+label+'”':'')+(model?' (snimka 3D prikaza)':'')+(own.length?' · navedeno: iz AI alata':''),
         async(included,trim)=>{
           const cut=!included&&Pro10.held(media.mode,media.state),shown=await leaving(media,cut,trim),data={source:source(shown),...told(own)};
           if(model){const g=await geometry(shown);if(g)data.geometry=g;}
           return {kind:model?'model':'image',title:mark((model?'Model':'Studio')+' · list '+n+(cut?NODATA:''),own),data,assets:[pngAsset('snimka.png',await mediaShot(shown))]};
         },events,own);
       rows.at(-1).data=Pro10.held(media.mode,media.state);rows.at(-1).hidden=Studiji.hiddenIn(media);carried(media.mode,media.state);
       const note=media.kind==='pro10'?Pro10.notice(media.mode,media.state):'';if(note)rows.at(-1).note=note;
       // A studio that writes documents (P-092) also gives them as text, so that the receiver can edit them.
       for(const t of media.kind==='pro10'&&Pro10.get(media.mode)?.texts?.(media.state)||[])add('Skice, modeli i kôd','text','Dokument · „'+t.title+'” · list '+n,async()=>({kind:'text',title:(t.title+' · list '+n).slice(0,200),data:{format:'ductura-tekst-1',paragraphs:t.paragraphs}}),events),rows.at(-1).note=note;
     }else{
       const ink=list.every(s=>s.tool==='eraser'||!s.g),kind=pdf?'image':ink?'ink':'sketch',naziv=pdf?'PDF · stranica '+pdf.media.page+(list.length>1?' s bilješkama':''):(ink?'Rukopis · list ':'Skica ')+n;
       add('Skice, modeli i kôd',kind,naziv+(own.length?' · navedeno: iz AI alata':''),
         async()=>{
           await Media.load({strokes:list});
           const shot=sketchCanvas(list,1,1900).toDataURL('image/png'),assets=[pngAsset(pdf?'stranica.png':kind==='ink'?'rukopis.png':'skica.png',shot)];
           if(!pdf&&!list.some(s=>s.tool==='eraser')){
             try{assets.push({name:kind==='ink'?'rukopis.svg':'skica.svg',type:'image/svg+xml',bytes:utf8(Design.svg(list,d.studio,d.ratio||50,palette[1]))});}catch{}
           }
           return {kind,title:mark(naziv,own),data:{units:d.studio||null,ratio:d.ratio||null,...told(own)},assets};
         },events,own);
     }
   }
   if(d.board?.length){
     const live=Board.visible(d.board),ops=id=>()=>d.board.filter(e=>id?.has?id.has(e.id):id?e.id===id:live.has(e.id)).map(e=>({at:e.at,raw:e,sample:sample(e),group:'platno'})),prompts=Board.promptMap(d.board);
     if(live.size){
       const all=Array.from(live,([id,item])=>({op:'add',id,item})),ai=Board.withPrompt(prompts,live),parts=new Map();
       for(const e of d.board){const o=e.item?.ai;if(o){if(!parts.has(o.id))parts.set(o.id,new Set());parts.get(o.id).add(e.id);}}
       add('Platno','image','Slika cijelog platna',async()=>{await warmBoard(all);return {kind:'image',title:mark('Platno',ai),data:told(ai),assets:[pngAsset('platno.png',boardShot(all,1800).toDataURL('image/png'))]};},ops(''),ai);
       // AI crtež ide kao jedna slika s oznakom: njegovi se natpisi ne nude kao tekst za rad.
       for(const {origin,items} of Board.origins(live)){
         if([...items.values()].every(p=>p.src))continue;
         const own=Board.withPrompt(prompts,items),part=Array.from(items,([id,item])=>({op:'add',id,item})),title=own[0].title||'Crtež s platna';
         add('Platno','image','Crtež · „'+title+'” · navedeno: iz AI alata',async()=>{await warmBoard(part);return {kind:'image',title:mark(title,own),data:told(own),assets:[pngAsset('crtez.png',boardShot(part,1800).toDataURL('image/png'))]};},ops(parts.get(origin.id)),own);
       }
     }
     for(const [id,p] of live){
       if(p.ai&&!p.src)continue;
       const ai=p.ai?Board.withPrompt(prompts,new Map([[id,p]])):null;
       if(p.kind==='text'){
         const title=p.text.split('\n')[0].replace(/\s+/g,' ').trim().slice(0,60)||'Bilješka';
         add('Platno','text','Bilješka s platna · „'+title+'”',async()=>({kind:'text',title,data:{format:'ductura-tekst-1',paragraphs:p.text.split('\n').filter(t=>t.trim()).map(text=>({style:'p',text}))}}),ops(id));
       }else if(p.kind==='line'){
         add('Platno','ink','Rukopis s platna',async()=>{
           const one=[{op:'add',id,item:{...p,x:0,y:0,r:0,k:1}}];
           return {kind:'ink',title:'Rukopis na platnu',data:{points:p.points},assets:[pngAsset('rukopis.png',boardShot(one,1200).toDataURL('image/png')),{name:'rukopis.svg',type:'image/svg+xml',bytes:utf8(inkSvg(p.points,p.color))}]};
         },ops(id));
       }else if(p.pro){
         const m={kind:'pro10',mode:p.pro.mode,state:p.pro.state},model=isModel(m),what=model?'Model':'Studio';
         add('Platno',model?'model':'image',what+' s platna · '+name10(p.pro.mode)+(model?' (snimka 3D prikaza)':''),async(included,trim)=>{
           const cut=!included&&Pro10.held(m.mode,m.state),shown=await leaving(m,cut,trim);
           // Drawn as on the board, so the same figure on a sheet and on the board stays two different blocks.
           const data={source:source(shown),...told(ai)},g=model?await geometry(shown):null;if(g)data.geometry=g;
           if(shown!==m)await Pro10.ready(m.mode,shown.state);
           return {kind:model?'model':'image',title:mark(name10(p.pro.mode)+(model?' · model':' · platno')+(cut?NODATA:''),ai),data,assets:[pngAsset('snimka.png',shown!==m||ai?redrawn(m.mode,shown.state,ai):p.src)]};
         },ops(id),ai);
         rows.at(-1).data=Pro10.held(m.mode,m.state);rows.at(-1).hidden=Studiji.hiddenIn(m);carried(m.mode,m.state);
         const note=Pro10.notice(m.mode,m.state);if(note)rows.at(-1).note=note;
       }else if(p.src){
         add('Platno',p.kind==='image'?'image':'sketch',p.kind==='image'?'Fotografija s platna':'Skica s platna',async()=>({kind:p.kind==='image'?'image':'sketch',title:mark(p.kind==='image'?'Fotografija':'Skica s platna',ai),data:told(ai),assets:[pngAsset(p.kind==='image'?'slika.png':'skica.png',p.src)]}),ops(id),ai);
       }
     }
   }
   return rows;
 }
 // Događaji v12 za odabrani blok: vrijeme i otisak radnje, bez njezina sadržaja.
 const limit=50000;
 function scope(row){
   const all=row.events().filter(x=>Number.isSafeInteger(x.at)&&x.at>=0&&x.at<=8640000000000000);
   return {total:all.length,list:all.slice(-limit)};
 }
 function summary(rows){
   const notes=[];
   for(const row of rows){
     const label=row.textScope?.[0]?.style.startsWith('h')?row.textScope[0].text:row.label;
     const {total}=scope(row),name=label.length>42?label.slice(0,41)+'…':label;
     if(total>limit)notes.push(name+' · Djelomična povijest. Uključeno je posljednjih 50.000 od '+total.toLocaleString('hr-HR')+' događaja.');
     else notes.push(name+' · '+(total?plural(total,'događaj','događaja','događaja').replace(/^\d+/,total.toLocaleString('hr-HR')):'bez povijesti'));
   }
   return notes.join(' • ');
 }
 async function events(d,row){
   const project=await tag('prj_',d.family||d.id),variant=await tag('var_',d.id),key=(await tag('',row.label)).slice(0,8);
   const {list}=scope(row),out=[];
   const group=row.textScope?await tag('tekst-',JSON.stringify(row.textScope)):null;
   let parent=null;
   for(const [i,x] of list.entries()){
     const id='evt_'+key+'_'+i;
     out.push({v:12,id,project,variant,source:{kind:'studio',app:'Ductura Studio '+STUDIO},type:x.type||'edit',at:new Date(x.at).toISOString(),
       timing:x.sample?'sample':'recorded',granularity:'action',hash:await DucturaPaket.sha256(JSON.stringify(x.raw)),parent,group:group||x.group,payload:null,privacy:'private'});
     parent=id;
   }
   return out;
 }
 async function build(d,rows,history,included=false,trim=false){
   const fromVariant=await tag('var_',d.id),blocks=[];
   for(const row of rows){
     let b;
     try{b=await row.build(included,trim);}
     // Without the name the student cannot tell which block to leave out.
     catch(e){if(e?.code==='velicina')throw e;throw Object.assign(Error('Paket nije složen: blok „'+row.label+'” ne da se pripremiti. Isključi ga ili popravi crtež.'),{code:'blok'});}
     b.fromVariant=fromVariant;
     if(history){const h=await events(d,row);if(h.length)b.history=h;}
     blocks.push(b);
   }
   return DucturaPaket.createPackage({blocks,studioVersion:STUDIO});
 }
 return {STUDIO,kinds,plural,slug,size,sections,collect,events,build,summary};
})();
function izvoz12(d=doc){
 const root=modal('Izvezi za Ducturu','izvoz12');
 const head=el('div','',root,'izTop12');
 el('strong',d.name||'Bez naslova',head);
 el('span',d.lineage11?'varijanta':'glavna varijanta',head);
 const rows=Izvoz12.collect(d),list=el('div','',root,'izList12');
 list.setAttribute('role','group');list.setAttribute('aria-label','Blokovi za paket');
 let packed=null;
 if(!rows.length)el('p','U ovom projektu još nema teksta, skica ni modela za izvoz.',list);
 let group='';
 for(const row of rows){
   if(row.group!==group){group=row.group;el('div',group,list,'izGroup12');}
   const l=el('label','',list,'izRow12'),c=el('input','',l);c.type='checkbox';
   el('span',row.label,l);l.dataset.kind=row.kind;
   row.check=c;c.onchange=changed;
   if(row.hidden?.length)row.extra=el('small','',list,'izHint12');
 }
 const foot=el('div','',root,'izFoot12');
 const hl=el('label','',foot,'izRow12 izHistory12'),hc=el('input','',hl);hc.type='checkbox';
 el('span','Uključi povijest nastanka odabranih blokova',hl);
 const hnote=el('small','',foot,'izHint12');
 hnote.setAttribute('aria-live','polite');
 hnote.hidden=true;
 // Collected answers stay on the device unless the student includes them here.
 const data=Pro10.choose(foot,'izRow12'),dnote=el('small','Bez toga iz Statistike izlaze samo slika i nalaz, bez tablice s odgovorima. Točke na slici mogu pokazati pojedine odgovore.',foot,'izHint12');
 data.onchange=changed;
 const trim=Pro10.pick(Pro10.TRIM,foot,'izRow12');trim.onchange=changed;
 const partial=el('small',Pro10.NOTE,foot,'izHint12');partial.hidden=true;
 hc.onchange=()=>{hnote.hidden=!hc.checked;changed();};
 el('p','Ništa se ne šalje. Spremaš datoteku .ductura koju sam uvoziš u svoj rad.',foot,'izPromise12');
 Pro10.remind(d,foot);
 el('p','U Ducturi možeš uvesti do 2 MiB odabranog sadržaja odjednom; fakultet može imati manju granicu.',foot,'izPromise12');
 Bilj13.bezZvuka(foot);
 // Što ide uz odabrani blok, a ne vidi se na njemu (npr. sav sadržaj stručnog obrasca).
 const notes=el('div','',root,'izNotes12');notes.hidden=true;notes.setAttribute('role','status');
 // Prije spremanja paketa student vidi da upit ide s crtežom i što u njemu piše.
 const prompts=el('div','',root,'izAi12');prompts.hidden=true;prompts.setAttribute('role','status');
 // Prije spremanja student vidi da uz sliku dijagrama ide i sve što je u njega upisano.
 const whole=el('div','',root,'izWhole12');whole.hidden=true;whole.setAttribute('role','status');
 const preview=el('div','',root,'izPreview12');preview.hidden=true;
 const status=el('small','',root,'izStatus12');status.setAttribute('role','status');
 const bar=el('div','',root,'izActions12');
 const look=btn('Pregledaj paket',()=>run(show),'izBtn12',bar);
 const save=btn('Spremi paket',()=>run(store),'primary izBtn12',bar);
 const chosen=()=>rows.filter(r=>r.check.checked);
 function changed(){
   packed=null;preview.hidden=true;preview.replaceChildren();
   const selected=chosen(),n=selected.length,answers=selected.some(r=>r.data);
   data.parentElement.hidden=dnote.hidden=!answers;if(!answers)data.checked=false;
   const said=[...new Set(selected.map(r=>r.note).filter(Boolean))];
   notes.replaceChildren();notes.hidden=!said.length;
   for(const t of said)el('p',t,notes);
   // Uz sam redak koji ga donosi, da se vidi i na malom zaslonu.
   if(said.length){selected.find(r=>r.note).check.parentElement.after(notes);notes.scrollIntoView({block:'nearest'});
     // Na niskom zaslonu donja traka s gumbima prekriva kraj popisa: napomena tada ide na sredinu.
     if(notes.getBoundingClientRect().bottom>bar.getBoundingClientRect().top)notes.scrollIntoView({block:'center'});}
   const told=[...new Map(selected.flatMap(r=>r.ai||[]).map(o=>[o.id,o])).values()];
   prompts.replaceChildren();prompts.hidden=!told.length;
   if(told.length){
     el('strong','Uz crtež ide i upit za AI alat',prompts);
     el('p','Primatelj, npr. nastavnik, uz crtež dobiva oznaku „navedeno: iz AI alata”, naziv alata, vrijeme i upit koji je složio Studio.',prompts);
     for(const o of told){const more=el('details','',prompts);el('summary',(o.title||'Crtež')+' · '+o.tool,more);el('pre',o.prompt||'Upit nije sačuvan.',more);}
   }
   const spare=selected.some(r=>r.hidden?.some(q=>q.cut));trim.parentElement.hidden=!spare;if(!spare)trim.checked=false;
   for(const r of rows)if(r.extra){const cut=trim.checked&&r.check.checked,t=Pro10.words(r.hidden,cut);r.extra.textContent=cut&&r.hidden.some(q=>q.cut)?t:'Ne vidi se na slici, a ide u paket: '+t;}
   partial.hidden=!selected.some(r=>r.hidden);
   const drawn=selected.map(r=>r.whole).filter(Boolean);whole.replaceChildren();whole.hidden=!drawn.length;
   if(drawn.length){
     el('strong','Uz sliku dijagrama ide i cijeli zapis',whole);
     el('p','Primatelj uz sliku dobiva sve što je upisano u dijagram: nazive, godine i veze'+(trim.checked?', osim izostavljenog':'')+'.'+(drawn.some(w=>w.part)?' To vrijedi i za dio velikog dijagrama: idu i nazivi koji se na odabranoj slici ne vide.':''),whole);
     if(drawn.some(w=>w.people))el('p','U genogramu i ekomapi ne smiju biti prava imena korisnika ni podaci po kojima ih se može prepoznati. Provjeri prije spremanja.',whole);
   }
   hnote.textContent=hc.checked?'Dijeliš samo vremena i otiske izmjena.'+(selected.some(r=>r.textScope)?
     ' Izostavljamo brisanja, zamjene i unose koje ne možemo povezati s jednim poglavljem.':''):'';
   look.disabled=save.disabled=!n;
   status.textContent=n?(hc.checked?Izvoz12.summary(selected):'Odabrano · '+Izvoz12.plural(n,'blok','bloka','blokova')):'Odaberi blokove koje želiš uvesti u Ducturu.';
 }
 async function pack(){
   if(packed)return packed;
   const bytes=await Izvoz12.build(d,chosen(),hc.checked,data.checked,trim.checked);
   // The file name can itself reach the recipient. Keep the private project title local.
   packed={bytes,name:'studio-'+(await DucturaPaket.sha256(bytes)).slice(0,8)+'.ductura'};
   return packed;
 }
 let busy=false;
 async function run(step){
   if(busy)return;busy=true;look.disabled=save.disabled=true;list.inert=true;hc.disabled=data.disabled=trim.disabled=true;
   status.textContent='Slažem paket…';
   try{const p=await pack();if(root.isConnected&&dialog.open)step(p);}
   catch(e){status.textContent=['velicina','blok'].includes(e?.code)?e.message:'Paket nije složen. Provjeri odabir i pokušaj ponovno.';}
   finally{busy=false;list.inert=false;hc.disabled=data.disabled=trim.disabled=false;look.disabled=save.disabled=!chosen().length;}
 }
 // Informativna granica pojedinog uvoza; Studio ne ograničava spremanje paketa na tu veličinu.
 function importLimitHint(p){
   return p.bytes.length>2*1024*1024
     ? ' Paket je veći od 2 MiB. Pokušaj uvesti manje blokova odjednom. Ako je jedan prilog prevelik, smanji ga u Studiju pa ponovno izvezi.'
     : '';
 }
 function show(p){
   preview.replaceChildren();preview.hidden=false;
   const files=DucturaPaket.list(p.bytes);
   el('strong',p.name+' · '+Izvoz12.size(p.bytes.length),preview);
   el('small',hc.checked?Izvoz12.summary(chosen()):'Samo odabrani blokovi bez povijesti.',preview);
   const more=el('details','',preview);el('summary','Datoteke u paketu ('+files.length+')',more);
   const table=el('div','',more,'izFiles12');
   for(const f of files){el('code',f.name,table);el('span',Izvoz12.size(f.size),table);}

   status.textContent='Za izvoz · '+Izvoz12.plural(chosen().length,'blok','bloka','blokova')+importLimitHint(p);
 }
 function store(p){
   download(new Blob([p.bytes],{type:'application/zip'}),p.name);
   status.textContent='Spremljeno · '+p.name+' · '+Izvoz12.size(p.bytes.length)+'. Uvezi ga u svoj rad u Ducturi.'+importLimitHint(p);
 }
 changed();
}
