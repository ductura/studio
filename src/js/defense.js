'use strict';
// Only the allow-listed, rendered frames can cross the boundary to a viewer.
const Defense8=(()=>{
 const text=(s,n)=>typeof s==='string'&&s.length<=n;
 function clean(v){
   if(!v||!text(v.title,100)||!v.title.trim()||typeof v.id!=='string'||!/^[a-zA-Z0-9-]{1,90}$/.test(v.id)||!Array.isArray(v.slides)||!v.slides.length||v.slides.length>80)throw Error('presentation');
   return {id:v.id,title:v.title,slides:v.slides.map(s=>{
     if(!text(s.label,80)||!s.label.trim()||!text(s.text,20000)||!text(s.png,12000000)||!s.text.trim()&&!s.png||s.png&&!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(s.png))throw Error('slide');
     return {label:s.label,text:s.text,png:s.png};
   })};
 }
 function validate(v){
   clean(v);
   if(v.comments!==undefined&&(!Array.isArray(v.comments)||v.comments.length>150||!v.comments.every(c=>c&&text(c.text,1400)&&text(c.id,90)&&Number.isSafeInteger(c.slide)&&v.slides[c.slide]&&(c.x===null&&c.y===null||[c.x,c.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)))))throw Error('comments');
 }
 function html(source,viewer,readOnly=false){
   const data=JSON.stringify(clean(source)).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
   return '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Ductura · Obrana rada</title><style>body{background:#151617;color:#fcfaf6;margin:0}noscript{font:17px system-ui}</style></head><body><main></main><noscript>Otvori prikaz u pregledniku koji podržava JavaScript.</noscript><script>('+String(viewer)+')(document.querySelector("main"),'+data+(readOnly?',{readOnly:true,help:"Sažetak odabranih faza i odgovora."}':'')+');<\/script></body></html>';
 }
 return {clean,html,validate};
})();
if(typeof module!=='undefined')module.exports=Defense8;
let stopDefense8=null;
function defenseMenu8(d=doc){
 const box=modal('Obrana rada','defense');hubNav(box,'Obrana');
 const items=el('div','',box,'reviewHome8');
 const open=(title,desc,fn,ic='wave')=>opt(ic,title,desc,fn,items);
 if(d!==sample&&(d.strokes.length||d.body||d.board?.length||d.editions?.length)){
   el('strong',d.name,items,'name8');
   if(d.editions?.length)open('Tijek mentorstva','Komentari, odgovori i dorade u jednoj reprodukciji.',()=>showMentor9(d),'wave');
   open('Sastavi prikaz','Odaberi trenutke, skice i tekst koje želiš pokazati.',()=>compose8(d),'plus');
   for(const v of [...(d.editions||[])].reverse()){
     const count=v.comments?.length||0;
     open(v.title,'Faze · '+v.slides.length+'   /   Komentari · '+count+'   /   '+v.id.slice(0,6),()=>present8(v,d),'book');
   }
 }
 open('Primjer obrane','Kuća na obali · pet faza projekta',sampleDefense8,'play');
 open('Otvori primljeni prikaz','Odaberi prikaz u obliku JSON datoteke.',()=>readEdition8(),'open');
 if(allNotes7().some(n=>n!==d&&n.editions?.length)){
   el('span','Spremljeni prikazi drugih radova',items,'name8');
   for(const note of allNotes7())if(note!==d)for(const v of note.editions||[])open(v.title,note.name+' · '+v.id.slice(0,6),()=>present8(v,note),'book');
 }
 el('small','Prikaz sadrži odabrane slike i tekst. Mentor može vratiti komentare u zasebnoj datoteci. Obje datoteke ostaju kod tebe dok ih samostalno ne pošalješ.',box);
}
function readEdition8(){
 const file=el('input');file.type='file';file.accept='.json';file.hidden=true;
 const status=el('small','');status.setAttribute('role','status');
 file.onchange=async()=>{
   try{
     const f=file.files[0];if(!f||f.size>48000000)throw Error();
     const obj=JSON.parse(await f.text());
     if(obj.format!=='ductura-show-1')throw Error();
     const v=Defense8.clean(obj.presentation);
     if(!file.isConnected||!dialog.open)return;
     present8(v,null,true);
   }catch{status.textContent='Za pregled odaberi datoteku Prikaz.json. Komentare uvezi unutar odgovarajuće obrane.';}
 };file.click();
}
async function sampleDefense8(){
 const board=sampleBoard();
 const arch=study(newDoc(false),'arch');arch.name=uniqueTitle('Kuća na obali');
 const examples=Moments.ranges(Draft.timing(arch,true));
 const p=modal('Kuća na obali','defense'),loading=el('small','Pripremam prikaz…',p);
 await Promise.all([...imageCache7.values()].filter(img=>!img.complete).map(img=>img.decode()));
 if(!dialog.open||dialog.dataset.page!=='defense'||!loading.isConnected)return;
 const room=j=>sketchCanvas(Versions.at(arch,Draft.timing(arch,true),examples[j].end).strokes,0,1450,arch.strokes).toDataURL();
 const slides=[
  ['Pogled na zapad','Od početka sam znao što želim vidjeti sa stola. Borovi u prvom planu i zadnje svjetlo na vodi odredili su položaj dnevnog prostora.',board.board[1].item.src],
  ['Prvi tlocrt','Na raspolaganju imam šest puta tri metra. Spavaći dio smještam uz kraći zid kako bi sredina ostala slobodna.',room(0)],
  ['Svjetlo i prolazi','Otvaram pogled prema moru. Prije razmještaja namještaja provjeravam mogu li se vrata otvoriti bez sužavanja prolaza.',room(1)],
  ['Raspored prostorija','Stol je uz prozor, a sjedenje pomaknuto izvan glavnog prolaza. Usporedi ovu fazu s prethodnom i označi gdje bi promijenio raspored.',room(2)],
  ['Kuća na obali','Na jednom mjestu uspoređujem početnu skicu, tlocrt i prostorni model. U sljedećoj bih varijanti ispitao gdje je najbolje smjestiti izlaz na terasu.',boardShot(board.board,1450).toDataURL()]
 ].map(([label,text,png])=>({label,text,png}));
 arch.board=board.board;arch.bookmarks=board.bookmarks;
 const v={id:'obala-studio-8',title:'Kuća na obali',slides,comments:[]};
 present8(v,arch,false,true);
}
function present8(v,d,guest=false,demo=false){
 // Ova je skripta u skupini ispred mentor.js; dok se on učitava, prikaz bi ostao prazan dijalog.
 if(typeof Mentor9==='undefined'){
   const page=()=>dialog.open?dialog.dataset.page:null,from=page();
   return Ucitavanje.treba('obrana').then(()=>{if(page()===from)present8(v,d,guest,demo);},()=>{
     toast('Modul se nije mogao učitati. Provjeri jesi li izvan mreže pa pokušaj ponovno.');
   });
 }
 const box=modal('Obrana rada','show8');dialog.scrollTop=0;
 const host=el('div','',box,'screen8');
 const exit=()=>{if(demo||guest)defenseMenu8();else defenseMenu8(own);};
 const own=Kartice13.own(d);if(d&&!demo&&!guest){d=Kartice13.view(d,Mentor9.adopt);v=Mentor9.lookup(d,v.id)||v;}
 // Prikaz otvoren samo za čitanje nakon preuzimanja nastavlja na samom radu, a ne na zamrznutoj kopiji.
 const live=()=>{if(d!==own&&!Kartice13.frozen(own))d=Kartice13.view(own,Mentor9.adopt);};
 // Rad se mogao osvježiti iz druge kartice dok je prikaz otvoren. Komentar se sprema samo na stanje koje student vidi.
 const text=()=>JSON.stringify(v.comments||[]);let seen=text();
 const ready=()=>{
   if(!d||demo)return true;
   live();if(Kartice13.refuse(d))return false;
   v=Mentor9.lookup(d,v.id)||v;if(text()===seen)return true;
   toast('Komentari su promijenjeni u drugoj kartici. Kopiraj svoj tekst i ponovno otvori prikaz.');return false;
 };
 const save=(marks,mode)=>{
   if(!ready())return;
   v.comments=marks;seen=text();
   if(!demo&&d){Mentor9.sync(d,v,mode,Date.now());storeDoc(d);}
 };
 stopDefense8=viewDefense(host,Defense8.clean(v),{
   flow:guest||demo?null:comment=>{
     live();
     const q=comment?d.mentoring?.findLast(r=>r.edition===v.id&&r.comment===comment):null;
     const index=q?1:d.mentoring.findIndex(r=>r.kind==='edition'&&r.edition===v.id);
     showMentor9(d,{topic:q?.id,focus:q?null:v.id,index});
   },
   comments:v.comments,memo:demo?marks=>v.comments=marks:null,help:demo?'Ogledni rad · preuzmi komentare prije izlaska.':guest?'Komentare preuzmi prije izlaska.':'Komentari ostaju u privatnoj bilješci. Za razmjenu preuzmi datoteku.',
   close:exit,edit:guest?null:()=>compose8(own,v,demo),ready,save:guest||demo?null:save,
   download:guest?null:()=>exportEdition8(v,d,demo)
 });
}
function exportEdition8(v,d,demo){
 const box=modal('Izvezi prikaz','defense');
 const pub=Defense8.clean(v);
 el('h3',pub.title,box);
 el('small','Izdanje '+pub.id.slice(0,6)+'   /   Faze · '+pub.slides.length,box);
 const summary=el('div','',box,'exportFrames8');
 for(const s of pub.slides){
   const x=el('div','',summary);if(s.png){const img=el('img','',x);img.src=s.png;img.alt=s.label;}
   el('strong',s.label,x);el('p',s.text,x);
 }
 el('p','Uključeni su samo prikazani naslovi, slike, tekst i oznaka izdanja. Privatna povijest, povezane datoteke i komentari ostaju izvan prikaza.');
 el('small','Svatko s datotekom može vidjeti prikaz i proslijediti ga. Za povrat komentara otvori ovo izdanje i odaberi „Uvezi komentare”.');
 Pro10.remind(d,box);
 btn('Izvezi interaktivni HTML',()=>download(new Blob([Defense8.html(pub,viewDefense)],{type:'text/html;charset=utf-8'}),'Obrana.html'));
 btn('Izvezi prikaz za Studio',()=>download(new Blob([JSON.stringify({format:'ductura-show-1',presentation:pub})],{type:'application/json'}),'Prikaz.json'),'minor');
 btn('Natrag na prikaz',()=>present8(v,d,false,demo),'minor');
}
async function compose8(d,old=null,demo=false,issue=null){
 if(!demo&&Kartice13.refuse(d))return;
 const area=modal('Sastavi obranu','compose8');dialog.scrollTop=0;
 const source=el('div','',area,'sources8'),right=el('div','',area,'build8');
 el('strong','Iz bilježnice',source);
 el('small','Dodaj samo ono što želiš pokazati. Slike i tekst dodaju se odvojeno.',source);
 const line=Draft.timing(d,true);
 const title=el('input','',right);title.type='text';title.setAttribute('aria-label','Naslov prikaza');title.maxLength=100;title.value=old?.title||'Moj projekt';
 const form=el('div','',right,'editBody8'),steps=el('div','',right,'slides8');
 const result=el('div','',right,'result8'),status=el('small','',result);status.setAttribute('role','status');
 let idx=issue?.slide||0;const slides=old?structuredClone(old.slides):[];
 if(issue)el('p',issue.text,right,'mQuote9');
 const save=btn('Spremi i pregledaj',()=>{
   if(!demo&&Kartice13.refuse(d))return;// upisano ostaje u dijalogu
   try{
     const v=Defense8.clean({title:title.value.trim(),id:crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2),slides});
     if(issue&&JSON.stringify(v.slides[idx])===JSON.stringify(old.slides[issue.slide])){status.textContent='Za doradu izmijeni sadržaj ili odaberi izmijenjenu fazu.';return;}
     if(issue&&JSON.stringify(v.slides)===JSON.stringify(old.slides)){status.textContent='Za doradu promijeni fazu ili odaberi drugu skicu.';return;}
     if(old&&!demo&&v.title===old.title&&JSON.stringify(v.slides)===JSON.stringify(old.slides)){present8(old,d);return;}
     const size=new Blob([JSON.stringify(payload(d)),JSON.stringify(v)]).size;
     if(size>43500000){status.textContent='Kopija bi premašila kapacitet prijenosa. Smanji broj slika ili spremi prikaz uz novi rad.';return;}
     // Sve se pripremi na kopiji popisa, pa neuspio pokušaj u radu ne ostavlja ništa.
     const next={editions:[...d.editions||(demo&&old?[old]:[])],mentoring:[...d.mentoring||[]]};
     Mentor9.adopt(next);const now=issue&&Mentor9.current(next,issue);
     if(issue&&!now){status.textContent='Komentar je u međuvremenu uklonjen, pa se dorada ne može povezati s njim. Ako trebaš tekst, kopiraj ga prije zatvaranja.';return;}
     next.editions.push(v);Mentor9.sync(next,v,'created',Date.now());
     if(now)Mentor9.link(next,now.id,v,idx);
     Object.assign(d,next);storeDoc(d);if(demo)useDoc(d,'both');
     if(now)showMentor9(d,{topic:now.id});else present8(v,d);
   }catch{status.textContent='Dodaj naslov i barem jednu fazu. Svaka faza treba svoj naslov i sliku ili tekst.';}
 },'primary',result);
 btn('Odustani',()=>issue?showMentor9(d,{topic:issue.id,example:demo}):old?present8(old,d,false,demo):defenseMenu8(d),'minor',result);
 function focusSlide(){
   form.replaceChildren();steps.replaceChildren();
   status.textContent=slides.length?'Faze · '+slides.length+(old?'  /  Izmjene stvaraju novo izdanje.':''):'Odaberi prvu fazu.';
   save.disabled=!slides.length;
   if(issue){save.textContent='Spremi i poveži fazu '+(idx+1);status.textContent='Označena faza novog izdanja bit će povezana s komentarom.';}
   if(!slides.length){el('p','Ovdje će se pojaviti sadržaj za mentora. Možeš promijeniti naslove i skratiti tekst prije spremanja.',form);return;}
   const q=slides[idx];
   const header=el('div','',form,'row');
   el('strong','Faza '+(idx+1),header);
   const shift=step=>{const target=idx+step;[slides[idx],slides[target]]=[slides[target],slides[idx]];idx=target;focusSlide();};
   btn('Ranije',()=>shift(-1),'subbtn',header).disabled=!idx;
   btn('Kasnije',()=>shift(1),'subbtn',header).disabled=idx===slides.length-1;
   btn('Ukloni',()=>{slides.splice(idx,1);idx=Math.max(0,Math.min(idx,slides.length-1));focusSlide();},'subbtn warn',header);
   if(q.png){const img=el('img','',form,'big8');img.src=q.png;img.alt=q.label;}
   const name=el('input','',form);name.type='text';name.value=q.label;name.setAttribute('aria-label','Naslov faze');name.maxLength=80;
   const body=el('textarea','',form);body.rows=4;body.maxLength=20000;body.value=q.text;body.placeholder='Što se promijenilo u ovoj fazi?';body.setAttribute('aria-label','Opis faze');
   body.oninput=()=>{q.text=body.value;};
   name.oninput=()=>{q.label=name.value;steps.children[idx].textContent=(idx+1)+' · '+name.value;};
   slides.forEach((s,j)=>{const a=btn((j+1)+' · '+s.label,()=>{idx=j;focusSlide();},'subbtn',steps);a.setAttribute('aria-pressed',String(j===idx));});
   steps.scrollLeft=steps.children[idx].offsetLeft-steps.offsetLeft;
 }
 function addSlide(label,png='',text=''){
   if(slides.length>=80){status.textContent='U jedan prikaz stane do 80 faza.';return;}
   slides.push({label,png,text:text.slice(0,20000)});idx=slides.length-1;focusSlide();
   if(text.length>20000)status.textContent='Uključeno je prvih 20.000 znakova. Pregledaj odlomak.';
   if(innerWidth<740)form.scrollIntoView({block:'nearest'});
 }
 focusSlide();
 btn('Prazna tekstualna faza',()=>{addSlide('Nova faza');},'minor',source);
 if(d.demo9)await Media.load(d);
 if(d.board?.length)await warmBoard(d.board);
 if(!source.isConnected)return;
 if(d.board?.length){
   const group=el('div','',source,'range8'),cv=el('img','',group);
   cv.alt='Odabrano stanje platna';
   const range=el('input','',group);range.type='range';range.min=1;range.max=d.board.length;range.value=d.board.length;range.setAttribute('aria-label','Korak platna za obranu');
   const add=btn('Dodaj platno',()=>addSlide('Platno · '+range.value,boardShot(d.board.slice(0,+range.value),1400).toDataURL()),'minor',group);
   range.oninput=()=>{cv.src=boardShot(d.board.slice(0,+range.value),410).toDataURL();add.textContent='Dodaj platno · korak '+range.value;};range.oninput();
   for(const m of d.bookmarks||[])if(m.at)btn(m.name,()=>{range.value=m.at;range.oninput();},'subbtn',group);
 }
 if(line.end){
    const group=el('div','',source,'range8');el('strong','Trenutak u radu',group);
    const range=el('input','',group);range.type='range';range.min=1;range.max=line.end;range.value=line.end;range.setAttribute('aria-label','Trenutak bilješke za obranu');
    const which=el('div','',group,'sessions8');
    for(const [j,g] of Moments.ranges(line).entries()){
       btn('Sesija '+(j+1),()=>{range.value=g.end;range.oninput();},'subbtn',which);
    }
    const preview=el('div','',group);
    range.oninput=()=>{
       const copy=Versions.at(d,line,+range.value);preview.replaceChildren();
       el('small',displayTime(+range.value)+'  /  '+displayTime(line.end),preview);
       const text=plain7(copy);
       if(text){el('p',text.slice(0,100)+(text.length>100?'…':''),preview);btn('Dodaj tekst',()=>addSlide('Tekst','',text),'minor',preview);}
       for(const n of Papers.ids(copy)){
          const ink=Papers.strokes(copy,n);if(!ink.length)continue;
          // The picture inside an earlier step may still be loading; without it the slide would show the placeholder.
          const m=ink.findLast(s=>s.media)?.media,ready=async()=>{if(m?.kind==='pro10')await Pro10.ready(m.mode,m.state);};
          const item=btn('',async()=>{try{await ready();}catch{status.textContent='Slika u skici nije se učitala.';return;}addSlide('Skica '+n,sketchCanvas(ink,0,1450).toDataURL());},'pickFrame8',preview);
          const thumb=el('img','',item);thumb.alt='';ready().catch(()=>{}).then(()=>{thumb.src=sketchCanvas(ink,0,320).toDataURL();});
          el('span','Dodaj skicu '+n,item);
       }
    };range.oninput();
 }
}
