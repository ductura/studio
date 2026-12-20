'use strict';
// This small, dependency-free manifest protocol is shared with the desktop tool.
// A receipt binds each observed file revision to the previous one, the project
// identity and the ordinal. Filenames are basenames only. No raw bytes or paths.
const Bridge10=(()=>{
 const format='ductura-connect-1',limit=10000;
 const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const text=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max&&!/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(x);
 const programs=Object.freeze({__proto__:null,docx:'Word',dwg:'AutoCAD',dxf:'AutoCAD',blend:'Blender',obj:'3D',stl:'3D',psd:'Photoshop',psb:'Photoshop',ai:'Illustrator',svg:'Vektori',rvt:'Revit',ifc:'BIM',rfa:'Revit',png:'Slika',jpg:'Slika',jpeg:'Slika',pdf:'Dokument',ipynb:'Jupyter',xlsx:'Excel',py:'Python',js:'JavaScript',cpp:'C++',txt:'Tekst',csv:'Tablica',midi:'MIDI',mid:'MIDI'});
 const program=name=>programs[String(name).split('.').pop().toLowerCase()]||'Datoteka';
 async function sum(str){
   const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));
   return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 function create(project,id=crypto.randomUUID()){
   if(!text(project,80)||typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('project');
   return {format,id,project,entries:[],root:''};
 }
 async function push(m,{name,at,size,sha256}){
   if(m.entries.length>=limit||!text(name,200)||!sha(sha256)||!Number.isSafeInteger(at)||at<0||at>8.64e15||!Number.isSafeInteger(size)||size<0)throw Error('entry');
   const seal=await sum(JSON.stringify([format,m.id,m.project,m.entries.length,m.root,name,at,size,sha256]));
   m.entries.push({name,at,size,sha256,seal});m.root=seal;
 }
 async function read(raw){
   if(!raw||raw.format!==format||!sha(raw.root)||!Array.isArray(raw.entries)||raw.entries.length>limit||!raw.entries.length)throw Error('format');
   const clean=create(raw.project,raw.id);
   for(const e of raw.entries){
     await push(clean,e);
     if(clean.root!==e.seal)throw Error('chain');
   }
   if(clean.root!==raw.root)throw Error('chain');
   return clean;
 }
 function pull(d,id){
   const rows=(d.links||[]).filter(r=>r.connect10?.id===id);
   if(!rows.length)return null;
   const project=rows[0].connect10.project;
   const entries=rows.map(({name,at,size,sha256,connect10},i)=>{
     if(connect10.project!==project||connect10.index!==i)throw Error('chain');
     return {name,at,size,sha256,seal:connect10.seal};
   });
   return {format,id,project,entries,root:entries.at(-1).seal};
 }
 function compare(d,m){
   const other=(d.links||[]).filter(r=>r.connect10?.id===m.id);
   for(let i=0;i<Math.min(other.length,m.entries.length);i++){
     const a=other[i],b=m.entries[i];
     if(a.connect10.index!==i||a.connect10.seal!==b.seal||a.connect10.project!==m.project||['name','size','at','sha256'].some(k=>a[k]!==b[k]))return 'conflict';
   }
   return other.length===0?'new':other.length===m.entries.length?'same':other.length>m.entries.length?'older':'update';
 }
 function merge(d,m,branch=false){
   const status=compare(d,m);
   if(status==='same'||status==='older')return 0;
   if(status==='conflict'&&!branch)throw Error('conflict');
   const links=(d.links||[]).filter(r=>!branch||r.connect10?.id!==m.id);
   const count=links.filter(r=>r.connect10?.id===m.id).length;
   for(let i=count;i<m.entries.length;i++){
     const {name,at,size,sha256,seal}=m.entries[i];
     links.push({name,at,size,sha256,connect10:{id:m.id,project:m.project,index:i,seal}});
   }
   d.links=links;return m.entries.length-count;
 }
 // Only explicitly checked, visible fields flow to the editor.
 function rows(m,indices,labels=false,times=false,hashes=false){
   return indices.map(i=>{
     const e=m.entries[i];
     return ['Verzija '+(i+1),program(e.name),labels?e.name:'',e.size.toLocaleString('hr-HR')+' B',times?new Date(e.at).toISOString():'',hashes?'SHA-256 '+e.sha256:''].filter(Boolean).join(' · ');
   });
 }
 // Naziv nije identifikator datoteke. Veze vrijede samo unutar ovog manifesta.
 function neighbors(entries){
   function scan(step){
     const result=[],seen=new Map();
     for(let i=step===1?0:entries.length-1;i>=0&&i<entries.length;i+=step){
       const e=entries[i],j=seen.get(e.name);
       result[i]=j===undefined?-1:entries[j].sha256===e.sha256?result[j]:j;
       seen.set(e.name,i);
     }
     return result;
   }
   return {prev:scan(1),next:scan(-1)};
 }
 return {neighbors,format,limit,create,push,read,pull,compare,merge,program,rows};
})();
if(typeof module!=='undefined')module.exports=Bridge10;
// End shared protocol.

function bridge10(){
 const d=chooseWork7(),panel=modal('Vanjski projekti','bridge10'),B=Bridge10;
 const header=el('div','',panel,'b10Header');
 el('strong','Ductura Connect',header);
 el('small','Privatno · '+d.name,header);
 el('p','Uvezi zapis iz dodatka za računalo. Svaki je korak opažena verzija datoteke. Potezi iz vanjskog programa ostaju u tom programu.',panel);
 const actions=el('div','',panel,'b10Actions');
 const input=el('input','',panel);input.type='file';input.accept='.json,.dkopija,.ductura';input.hidden=true;
 const status=el('small','',panel,'b10Status');status.setAttribute('role','status');
 const body=el('div','',panel,'b10Body');
 const alive=()=>dialog.open&&body.isConnected&&d===doc&&!d.trashed;
 let ticket=0,timer=null,playing=null;
 function stop(){
   ++ticket;clearInterval(timer);clearInterval(playing);timer=playing=null;
   if(alive())status.textContent='';
 }
 const observer=new MutationObserver(()=>{if(!alive()){stop();observer.disconnect();window.removeEventListener('pagehide',stop);}});
 observer.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 window.addEventListener('pagehide',stop);
 const fail=()=>{
   stop();if(!alive())return;
   status.textContent='Veza je zaustavljena. Odaberi čitljiv Projekt.json s valjanim lancem ili provjeri kod za šifriranu kopiju (Projekt.dkopija).';
 };
 function retry(message){if(!alive())return;stop();status.textContent=message;}
 const fmt=e=>new Date(e.at).toLocaleString('hr-HR');
 async function unpack(file,pin){
   if(!file||file.size>10000000)throw Error('size');
   const raw=pin?new TextDecoder().decode(await decrypt7(await file.arrayBuffer(),pin)):await file.text();
   return B.read(JSON.parse(raw));
 }
 function load(task,handle=null,sample=false){
   stop();body.replaceChildren();const stamp=ticket;
   status.textContent='Provjeravam povezane otiske…';
   Promise.resolve(task).then(m=>{if(alive()&&stamp===ticket)review(m,handle,sample);}).catch(()=>{if(stamp===ticket)fail();});
 }
 btn('Otvori zapis',()=>input.click(),'primary',actions);
 input.onchange=async()=>{
   const file=input.files[0];input.value='';if(!file)return;
   const lead=new Uint8Array(await file.slice(0,8).arrayBuffer());
   if(Devices8.kind(lead)!=='kopija'){
     if(Devices8.kind(lead)==='paket'){stop();body.replaceChildren();status.textContent='Ovo je paket za Ducturu, ne zapis iz dodatka Connect. Uvozi ga u glavnoj Ducturi.';return;}
     load(unpack(file));return;
   }
   stop();body.replaceChildren();
   const label=el('label','Kod s računala',body),code=el('input','',label);
   code.type='password';code.autocomplete='off';code.maxLength=26;
   btn('Otvori šifrirani projekt',()=>{
     const pin=Devices8.normalize(code.value);
     if(!Devices8.validCode(pin)){status.textContent='Upiši cijeli kod (20 znakova ili 12 znamenki).';return;}
     code.value='';load(unpack(file,pin));
   },'minor',body);
 };
 if(typeof window.showOpenFilePicker==='function'&&window.top===window){
   btn('Poveži Projekt.json',async()=>{
     try{
       const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'Zapis projekta',accept:{'application/json':['.json']}}]});
       if(alive())load(handle.getFile().then(f=>unpack(f)),handle);
     }catch(e){if(e.name!=='AbortError')retry('Odabir nije dostupan. Uvezi zapis ručno.');}
   },'minor',actions);
 }
 btn('Primjer',()=>load(example(),null,true),'minor',actions);
 async function example(){
   const m=B.create('Paviljon · primjer','345e3302-72d1-4572-8894-0dd9983c2084');
   for(const [i,name] of ['Ideja.docx','Tlocrt.dwg','Tlocrt.dwg','Paviljon.blend','Plakat.ai'].entries()){
     const bytes='Ductura '+i+' '+name;
     await B.push(m,{name,size:bytes.length,at:Date.UTC(2026,10,9,10,i*17),sha256:await digest(bytes)});
   }
   return B.read(m);
 }
 function inbox(){
   stop();body.replaceChildren();
   const seen=new Set();
   for(const e of [...(d.links||[])].reverse()){
     const s=e.connect10;if(!s||typeof s.id!=='string'||typeof s.project!=='string'||seen.has(s.id))continue;
     seen.add(s.id);
     opt('wave',s.project,'Posljednji zapis · '+fmt(e),()=>load(Promise.resolve().then(()=>B.read(B.pull(d,s.id)))),body);
   }
   if(!seen.size){
     el('strong','Odabrane datoteke na računalu',body);
     for(const [app,ext] of [['Word','DOCX'],['AutoCAD i Revit','DWG · DXF · RVT · IFC'],['Blender','BLEND · OBJ · STL'],['Photoshop i Illustrator','PSD · PSB · AI · SVG']]){
       const row=el('div','',body,'b10Pair');el('span',app,row);el('small',ext,row);
     }
   }
   el('small','Pokreni Projekt.cmd ili Projekt.command u dodatku Connect. Odaberi datoteke, potvrdi praćenje pa ovdje otvori Projekt.json. Za QR prijenos odaberi Projekt.dkopija (stari dodatak daje Projekt.ductura, i to se otvara).',body);
   btn('Uvezi tekst iz Worda',wordMenu7,'minor',body);
   btn('Natrag na Connect',connectMenu,'minor',body);
 }
 function handoff(m){
   stop();body.replaceChildren();
   el('strong','Izvadak za studentski editor',body);
   el('small','Označi do 200 verzija. U pregled ulaze redni broj, vrsta i veličina. Izvorne datoteke i naziv projekta ostaju privatni.',body);
   const options=el('div','',body,'b10Actions');
   const flags=['Nazivi','Vremena','Otisci'].map(label=>{
     const row=el('label','',options),c=el('input','',row);c.type='checkbox';el('span',label,row);c.onchange=refresh;return c;
   });
   const list=el('div','',body,'b10List'),picked=new Set();
   let index=0;
   const more=btn('Prikaži još',append,'minor',body);
   function append(){
     for(const e of m.entries.slice(index,index+50)){
       const i=index++;
       const row=el('label','',list),c=el('input','',row);c.type='checkbox';el('span',(i+1)+' · '+e.name+' · '+fmt(e),row);
       c.onchange=()=>{if(c.checked)picked.add(i);else picked.delete(i);refresh();};
     }
     more.hidden=index===m.entries.length;
   }
   append();
   const preview=el('pre','',body,'b10Summary');
   const out=btn('Izvezi IPYNB',()=>{
     const json=Labs.ipynb([],selection());
     if(!picked.size||picked.size>200||new Blob([json]).size>1048576)return;
     download(new Blob([json],{type:'application/x-ipynb+json'}),'Izvadak.ipynb');
   },'primary',body);
   const selection=()=>B.rows(m,[...picked].sort((a,b)=>a-b),...flags.map(x=>x.checked));
   function refresh(){
     out.disabled=!picked.size||picked.size>200;
     preview.textContent=picked.size>200?'Smanji odabir na 200 verzija.':picked.size?selection().join('\n\n'):'Nijedna verzija nije odabrana.';
   }
   refresh();
   el('small','U studentskom editoru odaberi „Uvezi tekst iz datoteke” i pregledaj odabrani izvadak.',body);
   btn('Povratak',()=>review(m),'minor',body);
 }
 function review(m,handle=null,sample=false,message=''){
   stop();body.replaceChildren();
   const stamp=ticket;
   const mode=B.compare(d,m);
   let n=m.entries.length;
   let current=n-1;
   status.textContent=message||(sample?'Simulirani podaci · ogledni prikaz':({same:'Zapis je već u ovoj bilježnici.',older:'Ova kopija je starija. Lokalni zapisi ostaju nepromijenjeni.',new:'Lanac se podudara. Provjeri zapis prije uvoza.',update:'Nastavak lokalnog zapisa. Uvest će se samo nove verzije.',conflict:'Lanac se razlikuje. Izvornik ostaje sačuvan, a uvoz stvara novu varijantu.'})[mode]);
   const line=el('div','',body,'b10Pair');
   el('strong',m.project,line);const count=el('span','',line);
   const frame=el('div','',body,'b10Frame'),app=el('small','',frame),name=el('strong','',frame),details=el('small','',frame);
   const transport=el('div','',frame,'b10Actions');
   const play=btn('Pokreni',()=>{
     if(playing){pause();return;}
     if(current===n-1)current=0;show();play.textContent='Pauziraj';
     playing=setInterval(()=>{if(!alive()){stop();return;}if(current<n-1)current++;show();if(current===n-1)pause();},1500);
   },'minor',transport);play.disabled=n<2;
   function pause(){clearInterval(playing);playing=null;play.textContent='Pokreni';}
   const range=el('input','',transport);range.type='range';range.min='0';range.max=n-1;range.disabled=n<2;range.setAttribute('aria-label','Verzija vanjskog projekta');
   range.oninput=()=>{pause();current=Number(range.value);show();};
   let links=B.neighbors(m.entries);
   const related=el('div','',frame,'b10Actions');
   const note=el('small','',frame);
   function jump(index){if(index>=0){pause();current=index;show();}}
   const back=btn('Prethodna promjena',()=>jump(links.prev[current]),'minor',related);
   const forward=btn('Sljedeća promjena',()=>jump(links.next[current]),'minor',related);
   const trail=el('details','',frame);el('summary','Otisci i provjera datoteke',trail);
   const hash=el('code','',trail),seal=el('code','',trail);
   const original=el('input','',trail);original.type='file';original.hidden=true;
   btn('Provjeri izvornu datoteku',()=>{pause();original.click();},'minor',trail);
   const result=el('small','',trail),drawing=el('div','',trail);result.setAttribute('role','status');
   original.onchange=async()=>{
     const f=original.files[0],entry=m.entries[current];original.value='';if(!f)return;
     drawing.replaceChildren();result.textContent='Računam otisak…';
     try{
       if(f.size>256*1024*1024)throw Error();
       const sha=await fingerprint7(f);
       if(entry===m.entries[current])result.textContent=sha===entry.sha256&&f.size===entry.size?'Sadržaj odgovara ovom zapisu.':'Sadržaj se razlikuje od ovog zapisa.';
       if(entry===m.entries[current]&&sha===entry.sha256&&f.size===entry.size&&/\.dxf$/i.test(entry.name)&&f.size<3000000){
         try{const source=await f.text();if(entry===m.entries[current]&&drawing.isConnected)drawDXF10(source,drawing);}catch{}
       }
     }catch{if(entry===m.entries[current])result.textContent='Za lokalnu provjeru odaberi datoteku do 256 MB.';}
   };
   function show(){
     const e=m.entries[current];
     const prior=m.entries[links.prev[current]];
     back.disabled=!prior;forward.disabled=links.next[current]<0;
     related.hidden=note.hidden=back.disabled&&forward.disabled;
     const delta=prior?e.size-prior.size:0;
     note.textContent='Isti naziv, različit otisak'+(prior?' · promjena veličine '+(delta>0?'+':'')+delta.toLocaleString('hr-HR')+' B':'');
     count.textContent=(current+1)+' / '+n;range.value=current;
     app.textContent=B.program(e.name);name.textContent=e.name;details.textContent=fmt(e)+' · '+e.size.toLocaleString('hr-HR')+' B';
     hash.textContent='SHA-256 · '+e.sha256;seal.textContent='Lanac · '+e.seal;result.textContent='';drawing.replaceChildren();
   }
   show();
   el('small','Uvoz u „'+d.name+'” uključuje naziv projekta, oznaku sesije, nazive datoteka, vremena, veličine i otiske. Vrijeme dolazi s računala. Autorstvo se ne potvrđuje.',body);
   if(!sample&&['conflict','new','update'].includes(mode)){
     const fork=mode==='conflict';
     const add=btn(fork?'Uvezi u zasebnu varijantu':mode==='new'?'Uvezi u bilježnicu':'Dodaj nove verzije',async()=>{
       if(!alive()||B.compare(d,m)!==mode)return;
       add.disabled=true;
       try{
         const target=fork?Object.assign(newDoc(false),structuredClone(payload(d)),{family:d.family||d.id,name:uniqueTitle(d.name.slice(0,39)+' · Connect')}):d;
         if(fork){await Media.load(target);if(target.board?.length)await warmBoard(target.board);}
         if(!alive()||ticket!==stamp)return;
         const total=mergeInto(target,m,fork);
         if(fork){close();useDoc(target);bridge10();}
         else review(m,handle,false,'Dodano · '+total+' · '+target.name);
       }catch{add.disabled=false;status.textContent='Uvoz nije uspio. Provjeri veličinu i valjanost zapisa.';}
     },'primary',body);
   }
   // Opt-in updates are limited to this verified session and this open panel.
   if(handle&&mode==='same'){
     btn('Provjeri sada',()=>load(handle.getFile().then(f=>unpack(f)),handle),'minor',body);
     const follow=btn('Uključi ažuriranje dok je pregled otvoren',()=>{
       if(timer){stop();review(m,handle,false,'Ažuriranje je isključeno.');return;}
       follow.textContent='Zaustavi ažuriranje';
       status.textContent='Svakih pet sekundi provjeravam samo odabrani Projekt.json i dodajem nastavak ovog zapisa.';
       let busy=false;
       timer=setInterval(async()=>{
         if(busy||document.hidden||ticket!==stamp||!alive())return;
         busy=true;
         try{
           const next=await unpack(await handle.getFile());
           if(!alive()||ticket!==stamp)return;
           if(next.id!==m.id){review(m,null,false,'Drugi projekt na istoj lokaciji. Ažuriranje je zaustavljeno.');return;}
           const relation=B.compare(d,next);
           if(relation==='conflict'||relation==='older'){review(next,handle,false,'Ažuriranje je zaustavljeno. '+(relation==='conflict'?'Povijesti su se razdvojile. Možeš napraviti varijantu.':'Odabrana je starija kopija.'));return;}
           if(relation!=='update')return;
           const changed=mergeInto(d,next);pause();m=next;links=B.neighbors(m.entries);n=m.entries.length;current=n-1;range.max=n-1;range.disabled=play.disabled=n<2;show();
           status.textContent='Ažuriranje je uključeno · novih zapisa '+changed;
         }catch{if(ticket===stamp){follow.disabled=true;follow.textContent='Ažuriranje je zaustavljeno';fail();}}
         finally{busy=false;}
       },5000);
     },'minor',body);
   }
   if(!sample)btn('Odaberi za studentski editor',()=>handoff(m),'minor',body);
   btn('Svi projekti',inbox,'minor',body);
 }
 function mergeInto(target,m,fork=false){
   const next={links:target.links};
   const added=B.merge(next,m,fork);
   if(new Blob([JSON.stringify(payload({...target,links:next.links}))]).size>43500000)throw Error('limit');
   target.links=next.links;storeDoc(target);syncJourney();return added;
 }
 inbox();
}

// A small orthographic viewer for the common ASCII DXF entities. A preview is
// generated from the explicitly chosen matching file; the note keeps no bytes.
function drawDXF10(text,host){
 const parts=text.split(/\r?\n/);if(parts.length>180000)return;
 const marks=[];
 let a=Infinity,b=Infinity,x=-Infinity,y=-Infinity,active=false;
 function add(u,v){a=Math.min(a,u);b=Math.min(b,v);x=Math.max(x,u);y=Math.max(y,v);}
 for(let i=0;i<parts.length-1;i+=2){
   const code=parts[i].trim(),value=parts[i+1].trim();
   if(code==='2'&&value==='ENTITIES')active=true;
   if(code==='0'&&value==='ENDSEC')active=false;
   if(!active||code!=='0'||!['LINE','CIRCLE'].includes(value))continue;
   const args=new Map();
   for(let j=i+2;j<parts.length-1&&parts[j].trim()!=='0';j+=2)args.set(parts[j].trim(),Number(parts[j+1]));
   const u=args.get('10'),v=args.get('20'),p=args.get('11'),q=args.get('21'),r=args.get('40');
   const ok=n=>Number.isFinite(n)&&Math.abs(n)<1e10;
   if(!(ok(u)&&ok(v)))continue;
   if(value==='LINE'&&ok(p)&&ok(q)){add(u,v);add(p,q);marks.push(c=>{c.moveTo(u,v);c.lineTo(p,q);});}
   if(value==='CIRCLE'&&ok(r)&&r>0){add(u-r,v-r);add(u+r,v+r);marks.push(c=>{c.moveTo(u+r,v);c.arc(u,v,r,0,Math.PI*2);});}
 }
 if(!marks.length)return;
 const canvas=el('canvas','',host,'b10Drawing');canvas.width=960;canvas.height=460;canvas.setAttribute('aria-label','Pregled ravnine DXF');
 const ctx=canvas.getContext('2d'),scale=Math.min(890/Math.max(.0001,x-a),390/Math.max(.0001,y-b));
 ctx.fillStyle='#1f2629';ctx.fillRect(0,0,960,460);ctx.translate(480,230);ctx.scale(scale,-scale);ctx.translate(-(x+a)/2,-(y+b)/2);
 ctx.strokeStyle='#eadaa9';ctx.lineWidth=2.7/scale;ctx.beginPath();for(const mark of marks)mark(ctx);ctx.stroke();
 el('small','Djelomičan pregled DXF · dužine i kružnice u ravnini XY',host);
}
