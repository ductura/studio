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
 const pngAsset=(name,url)=>({name,type:'image/png',bytes:bytesOf(url)});
 function size(n){return n<1e6?Math.max(1,Math.round(n/1e3))+' kB':(n/1e6).toFixed(1).replace('.',',')+' MB';}
 async function tag(prefix,value){return prefix+(await DucturaPaket.sha256(String(value))).slice(0,20);}
 function sections(body){
   const root=document.createElement('section');root.innerHTML=Draft.safe(body||'');
   const out=[];let current=null;
   for(const b of Draft.blocks(root)){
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
 async function mediaShot(m){
   const stamp=Media.stamp(m,0);await Media.load({strokes:[stamp]});
   return sketchCanvas([stamp],0,1600).toDataURL('image/png');
 }
 function inkSvg(points,color){
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
   const x=Math.min(...xs)-6,y=Math.min(...ys)-6,w=Math.max(...xs)-x+6,h=Math.max(...ys)-y+6,r=v=>Math.round(v*10)/10;
   const safe=/^#[0-9a-f]{3,8}$/i.test(color||'')?color:'#22252a';
   return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[x,y,w,h].map(r).join(' ')+'" width="'+r(w)+'" height="'+r(h)+'"><polyline fill="none" stroke="'+safe+'" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" points="'+points.map(p=>r(p[0])+','+r(p[1])).join(' ')+'"/></svg>';
 }
 // Kandidati za izvoz. build() i events() računaju se tek kad su potrebni.
 function collect(d){
   const rows=[],add=(group,kind,label,build,events)=>rows.push({group,kind,label,build,events});
   const sample=e=>d.demo11||e?.kind==='example';
   for(const s of sections(d.body)){
     const n=s.paragraphs.filter(p=>!/^h[1-3]$/.test(p.style)).length;
     add('Tekst','text','Tekst · „'+s.title+'” ('+plural(n,'odlomak','odlomka','odlomaka')+')',
       async()=>({kind:'text',title:s.title,data:{format:'ductura-tekst-1',paragraphs:s.paragraphs}}),
       ()=>(d.edits||[]).map(e=>({at:e.at,raw:e,sample:sample(e),group:'tekst'})));
   }
   for(const n of Papers.ids(d)){
     const list=Papers.strokes(d,n);if(!list.length)continue;
     const media=list.filter(s=>s.media).at(-1)?.media;
     const events=()=>list.map(s=>({at:s.at,raw:s,sample:sample(s),group:'list-'+n,type:s.media?'snapshot':'edit'}));
     const files=codeFiles(media);
     if(files){
       add('Skice, modeli i kôd','code','Kôd · '+files.map(f=>f.name).join(', '),
         async()=>{const done=await Promise.all(files.map(async f=>f.lazy?{name:f.name,body:await f.lazy()}:f));return {kind:'code',title:'Kôd · list '+n,data:{files:done},assets:[{name:'kod.ipynb',type:'application/x-ipynb+json',bytes:utf8(Labs.ipynb(done))}]};},events);
     }else if(media){
       const model=isModel(media),label=(media.label||'').slice(0,80);
       add('Skice, modeli i kôd',model?'model':'image',(model?'Model · list '+n:'Studio · list '+n)+(label?' · „'+label+'”':'')+(model?' (snimka 3D prikaza)':''),
         async()=>{
           const data={source:source(media)};
           if(model){const g=await geometry(media);if(g)data.geometry=g;}
           return {kind:model?'model':'image',title:(model?'Model':'Studio')+' · list '+n,data,assets:[pngAsset('snimka.png',await mediaShot(media))]};
         },events);
     }else{
       const ink=list.every(s=>s.tool==='eraser'||!s.g),kind=ink?'ink':'sketch';
       add('Skice, modeli i kôd',kind,(ink?'Rukopis · list ':'Skica ')+n,
         async()=>{
           await Media.load({strokes:list});
           const shot=sketchCanvas(list,1,1900).toDataURL('image/png'),assets=[pngAsset(kind==='ink'?'rukopis.png':'skica.png',shot)];
           if(!list.some(s=>s.tool==='eraser')){
             try{assets.push({name:kind==='ink'?'rukopis.svg':'skica.svg',type:'image/svg+xml',bytes:utf8(Design.svg(list,d.studio,d.ratio||50,palette[1]))});}catch{}
           }
           return {kind,title:(ink?'Rukopis · list ':'Skica ')+n,data:{units:d.studio||null,ratio:d.ratio||null},assets};
         },events);
     }
   }
   if(d.board?.length){
     const live=Board.visible(d.board),ops=id=>()=>d.board.filter(e=>!id||e.id===id).map(e=>({at:e.at,raw:e,sample:sample(e),group:'platno'}));
     if(live.size){
       const all=Array.from(live,([id,item])=>({op:'add',id,item}));
       add('Platno','image','Slika cijelog platna',async()=>{await warmBoard(all);return {kind:'image',title:'Platno',data:{},assets:[pngAsset('platno.png',boardShot(all,1800).toDataURL('image/png'))]};},ops(''));
     }
     for(const [id,p] of live){
       if(p.kind==='text'){
         const title=p.text.split('\n')[0].replace(/\s+/g,' ').trim().slice(0,60)||'Bilješka';
         add('Platno','text','Bilješka s platna · „'+title+'”',async()=>({kind:'text',title,data:{format:'ductura-tekst-1',paragraphs:p.text.split('\n').filter(t=>t.trim()).map(text=>({style:'p',text}))}}),ops(id));
       }else if(p.kind==='line'){
         add('Platno','ink','Rukopis s platna',async()=>{
           const one=[{op:'add',id,item:{...p,x:0,y:0,r:0,k:1}}];
           return {kind:'ink',title:'Rukopis na platnu',data:{points:p.points},assets:[pngAsset('rukopis.png',boardShot(one,1200).toDataURL('image/png')),{name:'rukopis.svg',type:'image/svg+xml',bytes:utf8(inkSvg(p.points,p.color))}]};
         },ops(id));
       }else if(p.pro){
         const m={kind:'pro10',mode:p.pro.mode,state:p.pro.state};
         add('Platno','model','Model s platna · '+name10(p.pro.mode)+' (snimka 3D prikaza)',async()=>{
           const data={source:source(m)},g=await geometry(m);if(g)data.geometry=g;
           return {kind:'model',title:name10(p.pro.mode)+' · model',data,assets:[pngAsset('snimka.png',p.src)]};
         },ops(id));
       }else if(p.src){
         add('Platno',p.kind==='image'?'image':'sketch',p.kind==='image'?'Fotografija s platna':'Skica s platna',async()=>({kind:p.kind==='image'?'image':'sketch',title:p.kind==='image'?'Fotografija':'Skica s platna',data:{},assets:[pngAsset(p.kind==='image'?'slika.png':'skica.png',p.src)]}),ops(id));
       }
     }
   }
   return rows;
 }
 // Događaji v12 za odabrani blok: vrijeme i otisak radnje, bez njezina sadržaja.
 async function events(d,row){
   const project=await tag('prj_',d.family||d.id),variant=await tag('var_',d.id),key=(await tag('',row.label)).slice(0,8);
   const list=row.events().filter(x=>Number.isFinite(x.at)).slice(-50000),out=[];
   let parent=null;
   for(const [i,x] of list.entries()){
     const id='evt_'+key+'_'+i;
     out.push({v:12,id,project,variant,source:{kind:'studio',app:'Ductura Studio '+STUDIO},type:x.type||'edit',at:new Date(x.at).toISOString(),
       timing:x.sample?'sample':'recorded',granularity:'action',hash:await DucturaPaket.sha256(JSON.stringify(x.raw)),parent,group:x.group,payload:null,privacy:'private'});
     parent=id;
   }
   return out;
 }
 async function build(d,rows,history){
   const fromVariant=await tag('var_',d.id),blocks=[];
   for(const row of rows){
     const b=await row.build();b.fromVariant=fromVariant;
     if(history)b.history=await events(d,row);
     blocks.push(b);
   }
   return DucturaPaket.createPackage({blocks,studioVersion:STUDIO});
 }
 return {STUDIO,kinds,plural,slug,size,sections,collect,events,build};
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
 }
 const foot=el('div','',root,'izFoot12');
 const hl=el('label','',foot,'izRow12 izHistory12'),hc=el('input','',hl);hc.type='checkbox';
 el('span','Uključi povijest nastanka odabranih blokova',hl);
 const hnote=el('small','Povijest sadrži vrijeme i otisak svake radnje na odabranim blokovima, bez sadržaja izmjena. Ako je ne uključiš, ostaje samo u Studiju.',foot,'izHint12');
 hnote.hidden=true;
 hc.onchange=()=>{hnote.hidden=!hc.checked;changed();};
 el('p','Ništa se ne šalje. Spremaš datoteku .ductura koju sam uvoziš u svoj rad.',foot,'izPromise12');
 const preview=el('div','',root,'izPreview12');preview.hidden=true;
 const status=el('small','',root,'izStatus12');status.setAttribute('role','status');
 const bar=el('div','',root,'izActions12');
 const look=btn('Pregledaj paket',()=>run(show),'izBtn12',bar);
 const save=btn('Spremi paket',()=>run(store),'primary izBtn12',bar);
 const chosen=()=>rows.filter(r=>r.check.checked);
 function changed(){
   packed=null;preview.hidden=true;preview.replaceChildren();
   const n=chosen().length;
   look.disabled=save.disabled=!n;
   status.textContent=n?'Odabrano · '+Izvoz12.plural(n,'blok','bloka','blokova'):'Odaberi blokove koje želiš uvesti u Ducturu.';
 }
 async function pack(){
   if(packed)return packed;
   const bytes=await Izvoz12.build(d,chosen(),hc.checked);
   packed={bytes,name:Izvoz12.slug(d.name)+'.ductura'};
   return packed;
 }
 let busy=false;
 async function run(step){
   if(busy)return;busy=true;look.disabled=save.disabled=true;list.inert=true;
   status.textContent='Slažem paket…';
   try{const p=await pack();if(root.isConnected&&dialog.open)step(p);}
   catch(e){status.textContent=e?.code==='velicina'?e.message:'Paket nije složen. Provjeri odabir i pokušaj ponovno.';}
   finally{busy=false;list.inert=false;look.disabled=save.disabled=!chosen().length;}
 }
 function show(p){
   preview.replaceChildren();preview.hidden=false;
   const files=DucturaPaket.list(p.bytes);
   el('strong',p.name+' · '+Izvoz12.size(p.bytes.length),preview);
   const table=el('div','',preview,'izFiles12');
   for(const f of files){el('code',f.name,table);el('span',Izvoz12.size(f.size),table);}
   el('small','Paket sadrži samo odabrane blokove'+(hc.checked?' i njihovu povijest':'')+'. Ductura pri uvozu provjerava otisak svake datoteke.',preview);
   status.textContent='Pregled paketa · '+Izvoz12.plural(files.length,'datoteka','datoteke','datoteka');
 }
 function store(p){
   download(new Blob([p.bytes],{type:'application/zip'}),p.name);
   status.textContent='Spremljeno · '+p.name+' · '+Izvoz12.size(p.bytes.length)+'. Uvezi ga u svoj rad u Ducturi.';
 }
 changed();
}
