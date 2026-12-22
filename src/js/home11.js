'use strict';
// An example family exists in memory only. Explicit edits create private copies
// with new local identities, preserving relations between the three examples.
function leaveDemo11(){
 if(typeof location!=='undefined'&&['studio11','kuca','tijek','stablo','privatnost'].includes(new URLSearchParams(location.search).get('primjer'))){
    try{history.replaceState(null,'',location.pathname);}catch{}
 }
}
const storage11={status:'loading',failed:0};
const desk11={view:'all',word:'',list:false,filter:'',demos:null,copies:new Map(),redraw:null,status:null,stop:null};
function cleanupHome11(){desk11.stop?.();desk11.stop=null;desk11.redraw=null;desk11.status=null;}
function updateHome11(){desk11.redraw?.();desk11.status?.();}
function statusHome11(){desk11.status?.();}
function house11(){
 if(desk11.demos)return desk11.demos[0];
 const base=Date.UTC(2026,10,9,8),day=86400000;
 const blank=(id,mode,name,course)=>{
   const d=newDoc(false);
   Object.assign(d,{name,studio:mode,demo11:true,exampleOrigin11:true,course11:course,id:'example-'+id,folder11:'Ogledni radovi',last:base+day*4});
   return d;
 };
 function write(d,title,body,at){
   const push=(tag,text)=>{
     const before=d.body;let value='';
     for(const word of text.match(/\S+\s*/gu)||[]){
       value+=word;
       const next=before+'<'+tag+'>'+value+'</'+tag+'>';
       d.edits.push(Draft.delta(d.body,next,at,'example'));d.body=next;at+=345;
     }
   };
   if(title)push('h2',title);if(body)push('p',body);
 }
 function stamp(d,state,label,at,n=2){
   const row=Pro10.record(d.studio,state,label,n,d.strokes.some(s=>s.media)?'change':'start');row.at=at;d.strokes.push(row);d.last=at;
 }
 const d=blank('house','arch','Kuća na obali','Arhitektonsko projektiranje');
 const initial=Pro10.get('arch').initial();
 d.ratio=50;d.pages=[1,2];d.openSheet=2;
 write(d,'Kuća na obali','Između ulaza i zapadne terase želim sačuvati neprekinut prolaz. Dnevni prostor otvaram prema moru.',base);
 d.links=[{name:'Lokacija.txt',size:30,sha256:'146351b2500eedf7c142bc11980baa07689952f8fba4ec63df55e60e3074f086',at:base+13000}];
 const walls=[[-246,-174,246,-174],[246,-174,246,174],[-246,-174,-246,174],[-246,174,-34,174],[32,174,246,174]];
 const shape=(g,coords,at,c=0,w=3)=>{
   // The source plan uses 60 drawing units per metre. Match the 8.20 × 5.80 m model.
   const [x,y,a,b]=coords.map(t=>t*Design.unit('arch')/60);
   d.strokes.push({at,sheet:1,tool:'pen',c,w,g,units:'arch',p:Design.geometry(g,[x,y],[a,b],385)});
 };
 walls.forEach((v,i)=>shape('wall',v,base+20000+i*720,0,6));
 shape('door',[-34,174,-34,108],base+26000,1);
 for(const x of [-164,50])shape('line',[x,-174,x+110,-174],base+29000+(x+164)*7,2,7);
 shape('rect',[15,-125,153,-70],base+32000,4,2);
 shape('rect',[42,-36,122,6],base+34000,1,2);
 shape('measure',[-246,-207,246,-207],base+36500,1,1.3);
 shape('measure',[278,-174,278,174],base+38000,1,1.3);
 const plan=sketchCanvas(d.strokes,0,910),board=d.board=[];
 function put(b,id,item,at){b.push({op:'add',id,item,at});}
 function model(b,s,at){
   const f={...boardItem(canvas10('arch',s,720),210,0,440),pro:{mode:'arch',state:structuredClone(s)}};
   put(b,'model',f,at);
   return f.src;
 }
 const drawing=boardItem(plan,-194,2,326);
 put(board,'plan',drawing,base+39000);
 put(board,'note',{kind:'text',x:-105,y:-170,k:1,r:0,w:510,h:36,text:'Kuća na obali   /   Studija prostora',color:'#f4deae'},base+42000);
 stamp(d,initial,'Prostor prizemlja',base+day);
 const first=model(board,initial,base+day+5000);
 const a={id:'obala-01',title:'Početni prijedlog',comments:[],slides:[{label:'Prizemlje',text:'Ulazni pojas ostaje slobodan. Na katu planiram mirniji prostor.',png:first}]};
 d.editions=[a];Mentor9.sync(d,a,'created',base+day+20000);
 a.comments.push({id:'stube',slide:0,text:'Kako će se dolaziti na kat? Prikaži stubište i provjeri ima li dovoljno mjesta uz ulaz.',x:.35,y:.55,done:false});
 Mentor9.sync(d,a,'imported',base+day*2);
 const question=d.mentoring.at(-1);
 Mentor9.reply(d,question.id,'Smjestit ću stubište uz bočni zid, a spavaću sobu premjestiti na kat.',base+day*2+12000);
 const bright=structuredClone(initial);
 bright.levels[0].window=2320;bright.levels[0].seats.pop();
 stamp(d,bright,'Širi prozori i oslobođen ulaz',base+day*2+15000);
 write(d,'Veza etaža','Stubište uz bočni zid čuva pogled s ulaza. Radni stol premještam bliže prozoru.',base+day*2+26000);
 const upper=structuredClone(bright.levels[0]);upper.seats=[{type:2,x:825,y:1150,turn:0},{type:3,x:3120,y:800,turn:1},{type:1,x:-100,y:-1190,turn:0}];upper.finish=1;
 const final={...structuredClone(bright),levels:[structuredClone(bright.levels[0]),upper],yaw:33,pitch:32,gap:1090,level:1,zoom:1.04};
 final.levels[0].seats.push({type:3,x:3350,y:800,turn:1});
 stamp(d,final,'Dodani kat i stubište',base+day*3);
 const after=model(board,final,base+day*3+4800);
 put(board,'arrow',Board.pen([[-142,61,1,0],[-100,105,1,170],[-38,107,1,280],[0,71,1,420],[-28,77,1,480],[0,71,1,520],[-3,97,1,605]],'#e5c282'),base+day*3+6500);
 board.push({id:'plan',op:'move',at:base+day*3+8500,item:{x:-207,y:5,k:1.04,r:0}});
 d.bookmarks=[{at:2,name:'Prvi tlocrt'},{at:4,name:'Dvije etaže'}];
 const b={id:'obala-02',title:'Raspored na dvije etaže',slides:[{label:'Veza između etaža',png:after,text:'Prolaz do stubišta slobodan je iz oba smjera. Na katu su mjesto za spavanje i mali radni prostor.'}],comments:[]};
 d.editions.push(b);Mentor9.sync(d,b,'created',base+day*3+12000);Mentor9.link(d,question.id,b,0,'Stubište je uz bočni zid.',base+day*3+18000);
 Mentor9.toggle(d,question.id,base+day*3+23000);d.last=base+day*3+23000;
 function option(num,title,variant,label){
   const x=structuredClone(d);x.id='example-option-'+num;x.name=title;x.family=d.id;
   const at=base+day*(3+num);x.lineage11={parent:d.id,point:d.last,at,label:'Dvije etaže'};
   stamp(x,variant,label,at);model(x.board,variant,at+500);write(x,'Varijanta '+num,label+'.',at+1000);x.last=at+6000;return x;
 }
 const s1=structuredClone(bright);s1.levels[0].wall=1;s1.levels[0].finish=2;s1.levels[0].seats.push({type:1,x:-1460,y:1750,turn:0});s1.yaw=49;
 const s2=structuredClone(final);s2.levels[1].seats=[{type:1,x:2130,y:1780,turn:0},{type:0,x:1210,y:-800,turn:2}];s2.levels[1].wall=2;s2.levels[1].finish=0;s2.yaw=313;s2.pitch=39;
 const x=option(1,'Prizemni atelje',s1,'Radni prostor kroz jednu etažu'),y=option(2,'Otvorena galerija',s2,'Galerija umjesto spavaće sobe');
 const others=[];
 for(const [key,title,course] of [['art','Luka u suton','Slikarstvo'],['music','Etida u plavom','Kompozicija'],['cinema','Prema svjetioniku','Filmski jezik']]){
   const m=blank(key,key,title,course);const s=Pro10.get(key).initial();
   for(let j=1;j<=3;j++){
     const v=structuredClone(s);
     if(key==='music')v.notes=v.notes.slice(0,Math.ceil(v.notes.length*j/3));
     if(key==='art')v.layers.forEach(l=>{if(l.part)l.visible=l.part<=j;});
     if(key==='cinema')v.i=Math.min(v.shots.length-1,j-1);
     if(Pro10.valid(key,v))stamp(m,v,({art:['Svjetlo','Obala','Jedrilice'],music:['Motiv','Drugi glas','Završetak'],cinema:['Dolazak','Kadar na moru','Zadnji kadar']})[key][j-1],base+day*j,1);
   }
   others.push(m);
 }
 desk11.demos=[d,x,y,...others];return d;
}
function familyDemo11(d){house11();return desk11.demos.filter(v=>(v.family||v.id)===(d.family||d.id));}
function materialize11(d){
 if(!d?.demo11)return d;
 leaveDemo11();desk11.view='all';desk11.word='';
 const saved=desk11.copies.get(d.id);if(saved&&docs.has(saved.id)&&!saved.trashed)return saved;
 const copies=familyDemo11(d).map(src=>[src,{...structuredClone(src),id:newDoc(false).id}]);
 const key=id=>copies.find(([s])=>s.id===id)?.[1].id;
 for(const [src,v] of copies){
   delete v.demo11;v.demo9=true;v.exampleOrigin11=true;
   if(v.family)v.family=key(v.family);
   if(v.lineage11)v.lineage11.parent=key(v.lineage11.parent);
   v.name=uniqueTitle(src.name);v.last=Date.now();v.folder11='Ogledni radovi';desk11.copies.set(src.id,v);storeDoc(v,false);
 }
 return desk11.copies.get(d.id);
}
const glyphs11={
 house:'<path d="M3 10 12 3 21 10v10h-6v-7H9v7H3z"/>',
 folder:'<path d="M3 5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/>',
 tiles:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
 lines:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2"/>',
 split11:'<circle cx="6" cy="5" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="6" cy="19" r="2.5"/><path d="M6 7.5v9M6 15c7 0 12-1.6 12-5.5"/>',
 recent:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 laptop:'<rect x="5" y="4" width="14" height="12" rx="2"/><path d="M2 19h20"/>',
 ellipsis:'<path stroke-width="3.3" d="M5 12h.1M12 12h.1M19 12h.1"/>',
 star:'<path d="M12 2.7l2.9 6 6.6.98-4.8 4.7 1.15 6.6L12 17.8 6.14 21l1.15-6.62-4.8-4.7 6.6-.98z"/>',
 slide:'<path d="m8 5 7 7-7 7"/>',
 adjust:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#17181a"/><circle cx="15" cy="12" r="2" fill="#17181a"/><circle cx="9" cy="18" r="2" fill="#17181a"/>'
};
// Ikona kao element (P-003). Vlastiti znakovi su stalni nizovi gore, čitaju se kao XML (ne HTML), pa nema innerHTML-a.
function glyph11(id){
 const doc=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="ic" viewBox="0 0 24 24">'+glyphs11[id]+'</svg>','image/svg+xml');
 return document.importNode(doc.documentElement,true);
}
function hico11(id){if(typeof id==='string'&&Object.hasOwn(glyphs11,id))return glyph11(id);try{return iconEl(id);}catch(e){return iconEl('book');}} // id iz pohrane ili uvoza: nepoznat pada na 'book' (P-003)
function hb11(host,name,id,action,cls='',only=false){
 const b=btn('',action,'hBtn11 '+cls,host);b.setAttribute('aria-label',name);b.title=name;
 if(id)b.replaceChildren(hico11(id));if(!only)el('span',name,b);return b;
}
const stats11=d=>(d.strokes?.length||0)+(d.edits?.length||0)+(d.mentoring?.length||0)+(d.board?.length||0)+(d.links?.length||0)+(d.audit?.length||0)+(d.retakes||[]).reduce((a,r)=>a+r.steps.length,0);
const course11=d=>d.course11??d.project?.course??'';
function files11(){return allNotes7().filter(n=>!n.demo11);}
function cat11(d){return d.studio?name10(d.studio):d.board?.length?'Platno':'Bilježnica';}
function folderList11(){
 let labels=[];try{const arr=JSON.parse(localStorage.getItem(session+'.dirs11')||'[]');if(Array.isArray(arr))labels=arr.filter(x=>typeof x==='string'&&x.trim());}catch{}
 return [...new Set([...labels,...files11().map(v=>v.folder11).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'hr'));
}
function dir11(){
 const x=modal('Nova mapa','hForm11');const l=el('label','Naziv mape',x),field=el('input','',l);field.type='text';field.maxLength=80;field.placeholder='Npr. Zimski semestar';field.setAttribute('aria-label','Naziv mape');
 const msg=el('small','',x);
 const add=()=>{const name=field.value.trim();if(!name)return field.focus();
 try{const rows=folderList11();const old=rows.find(v=>Versions.fold(v)===Versions.fold(name));if(!old)localStorage.setItem(session+'.dirs11',JSON.stringify([...rows,name]));desk11.word='';home11('folder',old||name);}
 catch{msg.textContent='Mapa se nije spremila. Provjeri lokalnu pohranu.';}};
 field.onkeydown=e=>{if(e.key==='Enter')add();};btn('Izradi mapu',add,'primary',x);btn('Odustani',()=>home11(),'minor',x);field.focus();
}
// Nespremljeni unos u dijalozima s gumbom „Spremi”: upisuje se odmah u localStorage, pa preživi Natrag, odlazak u pozadinu
// i ponovno učitavanje, a nudi se kad se isti dijalog opet otvori. Nestaje pri spremanju, odbacivanju i odustajanju, uz
// brisanje bilješke ili svih podataka, nakon 30 dana i kad bilješke više nema. Ne ulazi ni u koji izvoz ni u Oporavak.
// Pun ili zaključan localStorage ne smije smetati tipkanju.
const Nacrt={
 AGE:30*864e5,
 key:(d,what)=>session+'.nacrt.'+(d?.id||'novi')+'.'+what,
 read(k){try{const x=JSON.parse(localStorage.getItem(k)||'null');return x&&Date.now()-x.at<Nacrt.AGE?x.v:null;}catch{return null;}},
 write(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify({v,at:Date.now()}));}catch{}},
 // Bilješka koja još nije spremljena nestala bi pri ponovnom učitavanju, a s njom i nacrt: zato se sprema.
 // Ključ sa svime što mu pripada (npr. slike faza uz nacrt obrane).
 drop(k){try{for(const q of Object.keys(localStorage))if(q===k||q.startsWith(k+'.'))localStorage.removeItem(q);}catch{}},
 hold(d){if(d&&d!==sample&&!d.demo11&&!docs.has(d.id))storeDoc(d);},
 told(parent,discard){const box=el('div','',parent,'nacrt13');el('small','Vraćen je unos koji nije bio spremljen.',box);btn('Odbaci',()=>{discard();box.remove();},'minor',box);return box;},
 offer(parent,apply,discard){const box=el('div','',parent,'nacrt13');el('small','Postoji unos koji nije bio spremljen, a rad je otvoren u drugoj kartici.',box);btn('Vrati unos',()=>{box.remove();apply();},'minor',box);btn('Odbaci',()=>{box.remove();discard();},'minor',box);},
 // Jednom po pokretanju: stari nacrti i nacrti bilješki kojih više nema (obrisane u drugoj kartici ili starijoj inačici).
 sweep(){
   if(storage11.status==='loading')return void setTimeout(Nacrt.sweep,500);
   try{
     const prefix=session+'.nacrt.';
     for(const k of Object.keys(localStorage)){
       if(!k.startsWith(prefix))continue;
       const id=k.slice(prefix.length).split('.')[0];
       // Kad neki zapis nije pročitan, ne zna se čiji nacrt još ima bilješku.
       if(Nacrt.read(k)===null||storage11.status==='ok'&&!storage11.failed&&id!=='novi'&&!docs.has(id))localStorage.removeItem(k);
     }
   }catch{}
 },
};
setTimeout(Nacrt.sweep,0);
function editProject11(d=null){
 const area=modal(d?'Podaci o projektu':'Novi projekt','hForm11');
 const input=(key,title,val,choices=null)=>{
   const l=el('label',title,area);
   const v=el(choices?'select':'input','',l);v.setAttribute('aria-label',title);
   if(choices)for(const [id,n] of choices)el('option',n,v).value=id;
   else{v.type='text';v.maxLength=key==='name'?60:90;}
   v.value=val||'';return v;
 };
 const name=input('name','Naziv projekta',d?.name);name.placeholder='Naziv rada';
 const course=input('course','Kolegij',d?course11(d):desk11.view==='course'?desk11.filter:'');course.placeholder='Neobavezno';
 const folder=input('folder','Mapa',d?.folder11||(desk11.view==='folder'?desk11.filter:''));folder.placeholder='Postojeća ili nova mapa';
 const suggest=(field,items,key)=>{
   const list=el('datalist','',area);list.id=key;field.setAttribute('list',key);for(const n of items)el('option',n,list).value=n;
 };
 const tagsField=input('tags','Oznake',(d?.tags13||[]).join(', '));tagsField.placeholder='Odvoji zarezom, npr. ispit, projekt';
 suggest(folder,folderList11(),'folders-h11');suggest(course,[...new Set(files11().map(course11).filter(Boolean))],'courses-h11');
 let space;
 if(!d){
   space=input('field','Početni radni prostor','both',[['both','Tekst i skica'],['board','Beskonačno platno'],...Object.keys(fields).map(k=>[k,name10(k)])]);
   let touched=false;space.onchange=()=>touched=true;
   course.oninput=()=>{if(!touched)space.value=suggest7(course.value)||'both';};
 }
 const typed={name,course,folder,tags:tagsField},first=Object.fromEntries(Object.entries(typed).map(([k,f])=>[k,f.value]));
 const key=Nacrt.key(d,'projekt');let kept=Nacrt.read(key);
 // Nacrt pamti vrijednosti preko kojih je tipkan. Ako su se u međuvremenu promijenile, noviji zapis vrijedi i nacrt otpada.
 if(kept&&d&&JSON.stringify(kept.base)!==JSON.stringify(first)){Nacrt.write(key,null);kept=null;}
 const keep=()=>{const changed=Object.entries(typed).some(([k,f])=>f.value!==first[k]);if(changed&&d)Nacrt.hold(d);Nacrt.write(key,changed?{base:first,...Object.fromEntries(Object.entries(typed).map(([k,f])=>[k,f.value]))}:null);};
 for(const f of Object.values(typed))f.addEventListener('input',keep);
 if(kept){
   const discard=()=>{Nacrt.write(key,null);for(const [k,f] of Object.entries(typed))f.value=first[k];};
   const apply=()=>{for(const [k,f] of Object.entries(typed))if(typeof kept[k]==='string')f.value=kept[k].slice(0,f.maxLength>0?f.maxLength:undefined);Nacrt.told(area,discard);};
   // Rad koji drži druga kartica ne popunjava se sam: možda ga je ona u međuvremenu promijenila.
   const ask=busy=>{if(!area.isConnected)return;if(busy)Nacrt.offer(area,apply,discard);else apply();};
   if(!d||d===doc&&!Kartice13.frozen(d))ask(false);else Kartice13.busy(d).then(ask);
 }
 const error=el('small','',area);error.setAttribute('role','status');
 const submit=()=>{
   if(!name.value.trim()){error.textContent='Upiši naziv projekta.';name.focus();return;}
   const mode=space?.value;
   if(Ucitavanje.neucitan(mode))return Ucitavanje.studio(mode).then(submit);
   const row=d||studioSheet(Pro10.get(mode)?mode:null);if(name.value.trim()!==row.name)row.name=uniqueTitle(name.value.trim());
   row.folder11=folder.value.trim();row.course11=course.value.trim();
   const parsed=typeof parseTags13==='function'?parseTags13(tagsField.value):[];if(parsed.length)row.tags13=parsed;else delete row.tags13;
   Nacrt.write(key,null);
   if(d){storeDoc(row);project11(row);return;}
   leaveDemo11();desk11.word='';desk11.view='all';close();useDoc(row,mode==='both'?'both':'ink');storeDoc(row);
   if(mode==='board')boardOpen();else if(Pro10.get(mode))openPro10(mode,row);
 };
 btn(d?'Spremi promjene':'Otvori projekt',()=>d?Kartice13.whenFree(d,submit):submit(),'primary',area);
 if(d){
   opt('pin',d.pinned?'Otkvači projekt':'Prikvači projekt','',()=>Kartice13.whenFree(d,()=>{d.pinned=!d.pinned;storeDoc(d,false);home11('all');}),area);
   opt('trash','Premjesti u koš','Možeš ga vratiti iz koša.',()=>Kartice13.whenFree(d,()=>{if(d===doc)stopConnect();d.trashed=Date.now();storeDoc(d,false);if(doc===d)useDoc(sample);home11('all');}),area);
 }else btn('Upotrijebi predložak zadatka',()=>templates(),'minor',area);
 btn('Odustani',()=>{Nacrt.write(key,null);return d?project11(d):home11();},'minor',area);name.focus();
}
function open11(d,mode='continue'){
 const a=materialize11(d);if(!a)return;
 close();if(a!==doc)useDoc(a,'both');
 if(mode==='board'||mode==='continue'&&a.board?.length&&!a.strokes.length&&!a.body)return boardOpen();
 if(mode==='text')return changeView('both');
 if(mode==='mentor')return showMentor9(a);
 if(mode==='continue'&&a.studio&&a.strokes.some(v=>v.media?.kind==='pro10'&&v.media.mode===a.studio))return openPro10(a.studio,a);
 if(mode==='continue'&&a.studio&&!a.strokes.length&&Pro10.get(a.studio))return openPro10(a.studio,a);
 changeView('both');
}
function cover11(host,d,wide=false){
 const m=d.strokes?.findLast(s=>s.media)?.media;
 if(m?.kind==='pro10'&&Pro10.get(m.mode)){
   const spec=Pro10.get(m.mode);
   if(wide&&spec.preview){
     host.classList.add('drafting11');
     const state=structuredClone(m.state);if(m.mode==='arch')state.inside=false;
     state.zoom=1.2;
     const c=el('canvas','',host);c.width=900;c.height=540;c.setAttribute('aria-label','Prostorni prikaz · '+d.name);
     const ctx=c.getContext('2d');ctx.scale(1.5,1.5);
     const draw=()=>{ctx.clearRect(0,0,600,360);spec.preview(ctx,state);};
     draw();
     const rotate=k=>{state.yaw=(state.yaw+k+360)%360;draw();};
     const group=el('div','',host,'orbitBtns11');
     hb11(group,'Zakreni ulijevo','undo',()=>rotate(-20),'',true);
     hb11(group,'Zakreni udesno','redo',()=>rotate(20),'',true);
     let drag=null,raf=0;const paint=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(c.isConnected)draw();});};
     c.onpointerdown=e=>{if(!drag&&e.button===0){drag=[e.clientX,e.clientY,state.yaw,state.pitch,e.pointerId];c.setPointerCapture(e.pointerId);}};
     c.onpointermove=e=>{if(e.pointerId!==drag?.[4])return;state.yaw=((drag[2]+(e.clientX-drag[0])*.6)%360+360)%360;state.pitch=Math.min(77,Math.max(4,drag[3]+(e.clientY-drag[1])*.32));paint();};
     c.onlostpointercapture=c.onpointerup=c.onpointercancel=e=>{if(drag?.[4]===e.pointerId)drag=null;};
     return;
   }
   host.appendChild(canvas10(m.mode,m.state,wide?960:600));return;
 }
 if(d.board?.length){
   warmBoard(d.board).then(()=>{if(host.isConnected)host.appendChild(boardShot(d.board,wide?1000:570));}).catch(()=>{el('span','Platno',host);});return;
 }
 if(d.strokes.length){
   const image=()=>{if(host.isConnected)host.appendChild(sketchCanvas(Papers.strokes(d,Papers.firstWithInk(d)),0,wide?1100:580));};
   if(m?.kind==='image')Media.load({strokes:Papers.strokes(d,Papers.firstWithInk(d))}).then(image).catch(()=>{});else image();return;
 }
 const clip=el('div','',host,'textCover11');clip.replaceChildren(hico11('file'));
 el('span',plain7(d).slice(0,155)||d.name,clip);
}
function when11(d){
 if(d.demo11)return 'Ogledni rad';
 const t=new Date(d.last);if(Number.isNaN(+t))return 'Lokalno';
 return t.toLocaleDateString('hr-HR',{day:'numeric',month:'short'})+' · '+t.toLocaleTimeString('hr-HR',{hour:'2-digit',minute:'2-digit'});
}
function relatives11(d){return d.demo11?familyDemo11(d):files11().filter(q=>(q.family||q.id)===(d.family||d.id));}
function feature11(parent,d,detail=false){
 const box=el('section','',parent,'feature11');
 const cover=el('div','',box,'focusCover11');cover11(cover,d,true);
 const info=el('div','',box,'focusInfo11'),category=el('div','',info,'meta11');
 category.replaceChildren(hico11(d.studio||'book'));el('span',cat11(d),category);
 if(d.demo11)el('span','Ogledni projekt',category,'flag11');
 else el('span','Privatno',category,'flag11');
 const title=el('h2',d.name,info);title.title=d.name;
 if(course11(d))el('p',course11(d),info,'subTitle11');
 const facts=el('div','',info,'facts11'),rel=relatives11(d);
 const count=el('span','',facts),n=stats11(d);
 count.replaceChildren(hico11('wave'));
 const form=([2,3,4].includes(n%10)&&![12,13,14].includes(n%100))?' izmjene':' izmjena';
 el('span',n.toLocaleString('hr-HR')+form,count);
 const family=hb11(facts,'Varijante · '+rel.length,'split11',()=>tree11(d),'inline11');
 if(!d.demo11){family.title='Stablo razvoja';}
 const row=el('div','',info,'heroActions11');
 if(detail){
    hb11(row,d.demo11?'Spremi i nastavi':'Nastavi rad','pen',()=>open11(d),'gold11');
    hb11(row,'Reprodukcija','play',()=>replay11(d),'quiet11');
 }else{
    // Glavni gumb vodi ravno u editor (kao "Tekst i skice"); primjer se prije toga sprema kao privatna kopija.
    hb11(row,d.demo11?'Spremi i nastavi':'Otvori projekt',d.demo11?'pen':'',()=>open11(d,'text'),'gold11');
    hb11(row,'Reprodukcija','play',()=>replay11(d),'quiet11');
    hb11(row,'Pregled projekta','book',()=>project11(d),'quiet11');
 }
 if(d.demo11)el('small','Rad na primjeru sprema kopiju i pripadajuće varijante.',info,'heroHelp11');
 return box;
}
function home11(page=desk11.view,filter=desk11.filter){
 if(typeof page!=='string')page='all';
 if(page==='all'){leaveDemo11();if(desk11.view!=='all')desk11.word='';}
 desk11.view=page;desk11.filter=filter;
 const area=modal('Ductura Studio','home11');
 const shell=el('div','',area,'homeShell11');
 const side=el('aside','',shell,'homeSide11'),main=el('div','',shell,'homeMain11');
 const scrim=btn('',()=>toggle(false),'shade11',shell);scrim.setAttribute('aria-label','Sakrij navigaciju');scrim.tabIndex=-1;
 const top=el('div','',main,'homeHead11');
 const menu=hb11(top,'Navigacija','menu',()=>toggle(true),'menuIcon11',true);
 const title=el('h1','',top);
 const search=el('div','',top,'search11');search.replaceChildren(hico11('search'));
 const find=el('input','',search);find.type='search';find.setAttribute('aria-label','Pretraži projekte');find.placeholder='Pretraži projekte';find.value=desk11.word;
 const newOne=hb11(top,'Novi projekt','plus',()=>editProject11(),'gold11 new11');
 const status=el('div','',main,'warning11');status.setAttribute('role','status');
 const container=el('div','',main,'homeContent11');
 const move=(view,value='')=>{if(view!=='examples')leaveDemo11();desk11.view=view;desk11.filter=value;desk11.word='';find.value='';main.scrollTop=0;toggle(false);rebuild();};
 function toggle(v){shell.classList.toggle('open11',v);main.inert=v;menu.setAttribute('aria-expanded',String(v));if(v)side.querySelector('button')?.focus();else menu.focus({preventScroll:true});}
 function sideButton(name,id,fn,view,value=''){
   const b=hb11(side,name,id,fn,'sideLink11');if(view)b.setAttribute('aria-pressed',String(desk11.view===view&&(!value||desk11.filter===value)));
   return b;
 }
 function fillSide(){
   side.replaceChildren();
   const brand=el('div','',side,'houseLogo11');brand.appendChild(document.querySelector('#homeKey11 svg').cloneNode(true));
   el('strong','Ductura',brand);el('span','Studio',brand);hb11(brand,'Zatvori navigaciju','close',()=>toggle(false),'hideMenu11',true);
   sideButton('Moji projekti','tiles',()=>move('all'),'all');
   sideButton('Prikvačeno','pin',()=>move('pin'),'pin');
   sideButton('Studiji','studios',studios);
   sideButton('Portfelj','book',portfolio);
   sideButton('Predlošci','copy',()=>templates());
   sideButton('Connect','link7',connectMenu);
   sideButton('Privatnost','lock',()=>privatnost12());
   sideButton('O aplikaciji','file',()=>onama12());
   const section=el('div','',side,'sideTag11');el('span','Mape',section);
   hb11(section,'Nova mapa','plus',dir11,'',true);
   const folders=folderList11();
   for(const name of folders)sideButton(name,'folder',()=>move('folder',name),'folder',name);
   if(!folders.length)sideButton('Izradi mapu','folder',dir11);
   const courses=[...new Set(files11().map(course11).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'hr'));
   if(courses.length){el('div','Kolegiji',side,'sideTag11');for(const course of courses)sideButton(course,'book',()=>move('course',course),'course',course);}
   const tags=typeof tagList13==='function'?tagList13():[];
   if(tags.length){el('div','Oznake',side,'sideTag11');for(const t of tags)sideButton(t,'pin',()=>move('tag',t),'tag',t);}
   const lower=el('div','',side,'sideSpacer11');
   sideButton('Ogledni projekti','play',()=>move('examples'),'examples');
   sideButton('Oporavak','restore',()=>recovery11(null));
   sideButton('Kopija bilježnice','copy',()=>Bilj13.menu());
   sideButton('Koš','trash',()=>{shelfMode='trash';shelfSearch='';library(true);});
   const privacy=el('div','',side,'homePrivacy11');privacy.replaceChildren(hico11('lock'));el('span','Lokalna pohrana',privacy);
   desk11.status=()=>{
     if(!privacy.isConnected)return;
     const lost=storage11.failed,pendingLocal=pending.size,missing=memory.size;
     const label=storage11.status==='loading'?'Otvaram bilježnicu…':storage11.status==='ok'&&!missing?(pendingLocal?'Spremanje…':'Na ovom uređaju'):'Samo u memoriji';
     privacy.querySelector('span').textContent=label;
     let text=lost?'Neke radove nije moguće otvoriti. Provjeri lokalne kopije u Oporavku.':'';
     if(storage11.status==='blocked')text='Za prikaz spremljenih projekata zatvori stariju karticu Studija.';
     else if(['memory','failed'].includes(storage11.status)||missing)text='Lokalno spremanje nije dostupno za sve radove. Prije zatvaranja izvezi kopiju.';
     status.textContent=text;status.hidden=!text;
   };
   desk11.status();
 }
 let observer;
 function populate(){
   observer?.disconnect();container.replaceChildren();
   const {view,filter,word}=desk11,local=files11(),term=Versions.fold(word.trim());
   const demo=view==='examples'||view==='all'&&!local.length;
   let all=local;
   if(demo&&!Ucitavanje.spremno('studiji','obrana')){
     // Ogledni projekti trebaju studije i mentorstvo (P-017): prikaži ih kad se učitaju.
     el('p','Učitavanje…',container,'loading17');
     Ucitavanje.kasnije().then(()=>Ucitavanje.treba('studiji','obrana')).then(()=>{if(container.isConnected)populate();},()=>{});
     return;
   }
   if(demo){house11();all=desk11.demos.filter(d=>!d.lineage11);}
   title.textContent=({all:'Moji projekti',examples:'Ogledni projekti',pin:'Prikvačeno'})[view]||filter;title.title=title.textContent;
   const rows=all.filter(d=>(view!=='pin'||d.pinned)&&(view!=='folder'||d.folder11===filter)&&(view!=='course'||course11(d)===filter)&&(view!=='tag'||(d.tags13||[]).some(t=>Versions.fold(t)===Versions.fold(filter)))&&(!term||Versions.fold(typeof searchText13==='function'?searchText13(d):[d.name,course11(d),d.folder11,cat11(d),plain7(d)].join(' ')).includes(term)));
   if(view==='all'&&!local.length&&!term){
     const none=el('section','',container,'empty13');
     el('h3','Još nemaš projekata',none);
     el('p','Počni praznom bilješkom ili odaberi studio. Sve što napraviš ostaje na ovom uređaju.',none);
     const row=el('div','',none,'empty13Actions');
     hb11(row,'Nova bilješka','plus',()=>chooseStudy(null),'gold11');
     hb11(row,'Odaberi studio','studios',studios,'quiet11');
     Bilj13.offerTransfer(none);
   }
   if(!term&&rows.length&&(view==='examples'||view==='all')){
     feature11(container,rows[0]);
   }
   const head=el('div','',container,'cardsHead11');
   const left=el('div','',head,'cardsLabel11');
   el('h3',term?'Rezultati pretraživanja':demo?(view==='all'?'Primjeri':'Istraži studije'):view==='all'?'Svi projekti':'Projekti',left);
   const list=demo&&!term?rows.slice(1):rows;
   if(!demo||term)el('span',String(list.length),left);
   const actions=el('div','',head,'cardsToggle11');
   if(demo&&!term)hb11(actions,'Svih '+Studiji.ids().length+' studija','',studios,'inline11');
   else{
     for(const [name,id,v] of [['Kartice','tiles',false],['Popis','lines',true]]){
       hb11(actions,name,id,()=>{desk11.list=v;populate();},'',true).setAttribute('aria-pressed',String(desk11.list===v));
     }
   }
   if(!list.length){
     const empty=el('div','',container,'empty11');
     empty.replaceChildren(hico11(term?'search':view==='pin'?'pin':'folder'));
     el('h3',term?'Nema rezultata':view==='pin'?'Nema prikvačenih projekata':'Mapa je prazna',empty);
     if(term)hb11(empty,'Očisti pretragu','',()=>{find.value='';desk11.word='';populate();},'quiet11');
     else if(view==='folder')hb11(empty,'Novi projekt','plus',()=>editProject11(),'quiet11');
     else hb11(empty,'Moji projekti','',()=>move('all'),'quiet11');
     return;
   }
   const cards=el('div','',container,'homeCards11'+(desk11.list&&!demo?' rows11':''));
   const sources=new WeakMap();
   if('IntersectionObserver' in window)observer=new IntersectionObserver(entries=>{
     for(const e of entries)if(e.isIntersecting&&e.target.isConnected){observer.unobserve(e.target);cover11(e.target,sources.get(e.target));}
   },{root:main,rootMargin:'110px'});
   for(const d of list){
     const card=el('article','',cards,'homeCard11');
     const open=btn('',()=>{if(term&&typeof hit13==='function')hit13(d,term)?.jump?.();project11(d);},'openCard11',card);open.setAttribute('aria-label','Otvori projekt · '+d.name);
     const pic=el('span','',open,'homePic11');sources.set(pic,d);
     if(observer&&!d.demo11)observer.observe(pic);else cover11(pic,d);
     const desc=el('span','',open,'homeDesc11');el('strong',d.name,desc);
     el('span',cat11(d)+' · '+when11(d),desc);
     if(term&&typeof snippet13==='function')snippet13(desc,d,term);
     if(d.demo11)hb11(card,'Reproduciraj · '+d.name,'play',()=>replay11(d),'float11',true);
     else{
       hb11(card,'Uredi · '+d.name,'ellipsis',()=>editProject11(d),'float11',true);
       if(d.pinned){const tag=el('span','',card,'homePinned11');tag.replaceChildren(hico11('pin'));}
     }
   }
 }
 function rebuild(){fillSide();populate();}
 const wide=window.matchMedia('(min-width:936px)');
 const reflow=()=>{if(wide.matches&&shell.classList.contains('open11'))toggle(false);};
 wide.addEventListener?.('change',reflow);
 desk11.stop=()=>{observer?.disconnect();wide.removeEventListener?.('change',reflow);};desk11.redraw=()=>{
   // Demo cards are independent of changes to local files. Reuse the canvases.
   if(desk11.view==='examples')fillSide();else rebuild();
 };
 find.oninput=()=>{desk11.word=find.value;populate();};
 find.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();find.value='';desk11.word='';populate();}};
 rebuild();
}
function project11(d=doc){
 if(!d||d===sample)return home11('all');
 const root=modal('Projekt','project11'),path=el('div','',root,'hPath11');
 hb11(path,'Moji projekti','tiles',()=>home11(),'inline11');
 if(d.folder11&&!d.demo11){path.append(hico11('slide'));hb11(path,d.folder11,'folder',()=>home11('folder',d.folder11),'inline11');}
 const options=el('div','',path,'pathOpt11');
 if(!d.demo11)hb11(options,'Uredi podatke','adjust',()=>editProject11(d),'quiet11');
 hb11(options,'Izvezi za Ducturu','file',()=>izvoz12(d),'quiet11');
 hb11(options,'Dijeljenje','export',()=>share11(d),'quiet11');
 feature11(root,d,true);
 const rows=el('div','',root,'hProjectGrid11');
 const open=(title,desc,ic,go)=>{
   const b=hb11(rows,title,ic,go,'projectTool11',true),name=el('span','',b);el('strong',title,name);el('small',desc,name);
 };
 open('Tekst i skice',d.demo11?'Spremi i otvori bilježnicu':'Piši i crtaj u bilježnici','letters',()=>open11(d,'text'));
 open('Platno','Objekti, formule i modeli','board7',()=>open11(d,'board'));
 open('Stablo ideja','Usporedi i razvijaj varijante','split11',()=>tree11(d,'detail'));
 open('Uređaji',syncStatus11(d)||'Usporedi ili prenesi kopiju','laptop',()=>sync11(d));
 open('Oporavak','Pregledaj kontrolne kopije','restore',()=>recovery11(d));
 if(d.editions?.length)open('Mentorstvo','Komentari i dorade','quote',()=>open11(d,'mentor'));
 else open('Obrana','Pripremi prikaz za mentora','book',()=>defenseMenu8(materialize11(d)));
 if(d.board?.length){
   const objects=Board.visible(d.board);
   if(objects.size){
     el('h3','Istraži objekt',root,'hGroup11');
     const tray=el('div','',root,'hObjects11');let count=0;
     for(const [id,p] of objects){
       const name=p.kind==='text'?p.text.slice(0,42):p.pro?name10(p.pro.mode)+' · model':({line:'Rukopis',studio:'Skica',image:'Fotografija'})[p.kind];
       const b=hb11(tray,name,p.pro?'model':p.kind==='text'?'letters':p.kind==='line'?'pen':'image',()=>replay11(d,{objectId:id}),'quiet11');b.setAttribute('aria-label','Povijest · '+name+' · '+(++count));
     }
   }
 }
 if(!d.demo11)el('small',memory.has(d.id)?'Rad je samo u memoriji. Izvezi kopiju.':(pending.has(d.id)?'Spremanje…':'Zadnja izmjena · '+when11(d))+(d.exampleOrigin11?' · Sadrži oglednu povijest.':''),root,'hStatus11');
}
if(typeof document!=='undefined')$('homeKey11').onclick=()=>home11('all');
