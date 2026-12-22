'use strict';
// Hash complete batches rather than hashing the entire file for each keystroke.
async function proof7(data){
 const events=[];
 for(const key of ['edits','strokes','board','audit','links','mentoring']){
   for(const [i,e] of (data[key]||[]).entries())events.push([e.at,key,i,e]);
 }
 for(const [j,r] of (data.retakes||[]).entries())for(const [i,s] of r.steps.entries())events.push([s.at,'retake',j,i,s]);
 events.sort((a,b)=>a[0]-b[0]);
 const sum=await digest(JSON.stringify(data));if(!sum)return null;
 let head='ductura/1';const checkpoints=[];
 for(let i=0;i<events.length;i+=64){
   head=await digest(head+'\n'+JSON.stringify(events.slice(i,i+64)));checkpoints.push(head);
 }
 return {format:'ductura-chain-1',count:events.length,checkpoints,root:await digest(head+'\n'+sum)};
}
async function verifyProof(data,saved){
 const current=await proof7(data);
 return !!current&&current.root===saved.root&&current.format===saved.format&&current.count===saved.count&&JSON.stringify(current.checkpoints)===JSON.stringify(saved.checkpoints);
}
// What goes to someone else: the answers collected in a studio stay out unless `data` is chosen; `trim` also leaves out what the figures do not show.
async function sharedNote(d,data=false,trim=false){let all=JSON.parse(JSON.stringify(payload(d)));if(!data&&Pro10.hasData(all))all=await Pro10.withoutData(all);return trim?Pro10.withoutHidden(all):all;}
async function sealedNote(d,included=true,trim=false){
 const data=await sharedNote(d,included,trim);
 const archive={format:'ductura-note-3',data,sha256:await digest(JSON.stringify(data)),proof:await proof7(data)};
 return new Blob([JSON.stringify(archive)],{type:'application/json'});
}
async function fingerprint7(file){
 if(!globalThis.crypto?.subtle)throw Error('crypto');
 const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
let watcher=null,mirror=null;
function stopConnect(){
 if(typeof syncStop11==='function')syncStop11();
 if(watcher){clearInterval(watcher.timer);watcher=null;}
 if(mirror){clearTimeout(mirror.timer);mirror=null;}
}
window.addEventListener('pagehide',stopConnect);
function mirrorChange(d){
 const running=mirror;if(!running||d!==running.doc)return;
 clearTimeout(running.timer);
 running.timer=setTimeout(async()=>{
   try{
     if(mirror!==running)return;
     const file=await running.handle.getFile();
     if(file.size!==running.size||file.lastModified!==running.stamp)throw Error('conflict');
     const blob=await sealedNote(d);
     if(mirror!==running)return;
     const check=await running.handle.getFile();
     if(check.lastModified!==file.lastModified||check.size!==file.size)throw Error('conflict');
     const stream=await running.handle.createWritable();await stream.write(blob);await stream.close();
     const saved=await running.handle.getFile();running.stamp=saved.lastModified;running.size=saved.size;
   }catch{if(running===mirror){mirror=null;updateInfo();}toast('Kopiranje zaustavljeno. Provjeri lokalnu datoteku.');}
 },1200);
}
async function addFingerprint(d,file){
 if(file.size>256*1024*1024)throw Error('size');
 const sha256=await fingerprint7(file);if(d!==doc||d.trashed)return false;d.links??=[];
 if(d.links.at(-1)?.sha256===sha256&&d.links.at(-1)?.name===file.name.slice(0,200))return false;
 d.links.push({at:Date.now(),sha256,size:file.size,name:file.name.slice(0,200)});
 storeDoc(d);return true;
}
function chooseWork7(){
 if(doc===sample)useDoc(newDoc(false),'both');
 return doc;
}
function connectMenu(){
 updateInfo();
 const area=modal('Ductura Connect','connect');hubNav(area,'Connect');
 if(watcher||mirror){
   el('div',(watcher?'Praćenje datoteke · '+watcher.handle.name:'')+(mirror?'   Kopiranje · '+mirror.handle.name:''),area,'status7');
   btn('Zaustavi povezivanje',()=>{stopConnect();updateWriting();connectMenu();},'warn');
 }
 if(doc!==sample)el('small','Otvoren rad · '+doc.name,area);
 const list=el('div','',area,'connectList');
 const opt7=(g,n,s,go)=>opt(g,n,s,go,list);
 opt7('link7','Vanjski projekti','Uvezi odabrane verzije i provjeri lanac otisaka',()=>bridge10());
 opt7('open','Uvezi datoteku','Slika, OBJ, tekst ili privatna kopija',fileMenu);
 opt7('file','Verzije iz Worda','Tekst iz DOCX datoteka s usporedbom i reprodukcijom',wordMenu7);
 opt7('link7','Poveži vanjsku datoteku','Odaberi datoteku i prati spremljene verzije',watchMenu);
 opt7('copy','Moji uređaji','Prijenos, lokalna kopija i sinkronizirana mapa',deviceMenu);
 opt7('file','Prenesi u Ducturu','Odaberi tekst i kod za studentski editor',handoff7);
 opt7('lock','Pristup nastavnika','Pregledaj sadržaj prije dijeljenja',()=>doc===sample?privacy7():share11(doc));
 opt7('restore','Prijenos i oporavak','Usporedi kopije i vrati ranije stanje',()=>sync11(chooseWork7()));
 opt7('play','Obrana rada','Izdvojene faze i komentari mentora',()=>defenseMenu8());
 opt7('check','Provjeri zapis','SHA-256, povezani otisci i vrijeme',integrity7);
 if(doc.project)opt7('book','Uputa za zadatak',doc.project.title,assignment7);
}
function watchMenu(){
 const d=chooseWork7();const box=modal('Vanjska datoteka','connect');
 el('p','Odaberi jednu datoteku iz Worda, Photoshopa, Blendera ili drugog programa. Svaka provjera bilježi vrijeme, naziv, veličinu i SHA-256 ako se sadržaj promijenio.',box);
 el('small','Bilježe se opažene verzije do 256 MB. Promjene između dviju provjera i pojedinačne radnje u drugom programu nisu vidljive. Sadržaj vanjske datoteke ne kopira se u bilježnicu.');
 const history=el('div','',box,'log7');
 const sync=()=>{history.replaceChildren();for(const line of [...(d.links||[])].reverse()){
   const row=el('div','',history);el('strong',line.name,row);el('small',new Date(line.at).toLocaleString('hr-HR')+' · '+line.size+' B',row);el('code',line.sha256,row);
 }};
 sync();
 const input=el('input');input.type='file';input.hidden=true;
 const state=el('small',watcher?'Povezano · '+watcher.handle.name:'');
 const save=async f=>{try{state.textContent=await addFingerprint(d,f)?'Spremljen je novi otisak.':'Sadržaj je nepromijenjen.';sync();}catch{state.textContent='Za ovaj preglednik odaberi manju datoteku ili sigurnu vezu.';}};
 input.onchange=async()=>{if(input.files[0])await save(input.files[0]);input.value='';};
 btn('Zabilježi odabranu verziju',()=>input.click());
 if(typeof window.showOpenFilePicker==='function'&&window.top===window){
   btn('Prati spremanja u ovoj kartici',async()=>{
     try{
       const [handle]=await window.showOpenFilePicker({multiple:false});
       if(watcher)clearInterval(watcher.timer);
       const task={handle,doc:d,checking:false};watcher=task;
       const check=async()=>{
         if(task!==watcher||task.checking)return;task.checking=true;
         try{
           const f=await handle.getFile();
           if(f.size>256*1024*1024)throw Error('size');
           if(f.lastModified!==task.lastModified||f.size!==task.size){
             await save(f);task.lastModified=f.lastModified;task.size=f.size;
           }
         }catch{clearInterval(task.timer);if(task===watcher)watcher=null;state.textContent='Praćenje je prekinuto. Ponovno odaberi datoteku.';}
         finally{task.checking=false;}
       };
       task.timer=setInterval(check,3500);await check();if(task===watcher)connectMenu();
     }catch(e){if(e.name!=='AbortError')state.textContent='Preglednik podržava ručni odabir datoteke.';}
   },'minor');
 }else el('small','Ovdje je dostupan ručni odabir. Automatski način zahtijeva preglednik koji dopušta ponovno čitanje odabrane datoteke.');
 btn('Povratak',connectMenu,'minor');
}
function deviceMenu(){
 const d=chooseWork7();const b=modal('Moji uređaji','connect');
 opt('link7','Izravna veza','Poveži dva svoja uređaja na istoj mreži',()=>peer10(),b);
 el('p','Za osobnu kopiju i prijenos na svoj drugi uređaj koristi šifriranu kopiju (.dkopija). Nešifrirana kopija (.json) dostupna je samo uz potvrdu sadržaja.');
 if(d.body||d.strokes.length||d.board?.length||d.links?.length||d.editions?.length){Pro10.tell(d,b);Board.tell(d,b);btn('Izradi šifriranu kopiju',()=>lockedCopy8(d));}
 btn('Otvori šifrirani prijenos',receive7,'minor');
 opt('open','Uvezi kopiju','Najprije pregledaj sadržaj i usporedi kopije',()=>{close();$('upload').click();});
 btn('Nešifrirana kopija (.json)',()=>plainCopy8(d,deviceMenu),'minor');
 if(typeof navigator.share==='function')btn('Podijeli nešifrirani JSON',()=>plainCopy8(d,deviceMenu,async(included,trim)=>{
   try{
     const file=new File([await sealedNote(d,included,trim)],'Ductura.json',{type:'application/json'});
     if(!navigator.canShare?.({files:[file]}))throw Error();close();await navigator.share({files:[file]});
   }catch(e){if(e.name!=='AbortError'){deviceMenu();el('small','Izvezi datoteku i prenesi je preko izbornika uređaja.');}}
 }),'minor');
 if(window.showSaveFilePicker&&window.top===window)btn('Održavaj kopiju u mapi',async()=>{
   try{
     const handle=await showSaveFilePicker({suggestedName:'Ductura-'+Date.now()+'.json'});
     const file=await handle.getFile();
     if(file.size){el('small','Za povezivanje unesi nov naziv kako bi postojeća kopija ostala sačuvana.',b);return;}
     if(typeof syncStatus11==='function'&&syncStatus11()){el('small','Prvo zaustavi usklađivanje u izborniku Uređaji.',b);return;}
     mirror={handle,doc:d,stamp:file.lastModified,size:file.size};mirrorChange(d);connectMenu();
   }catch(e){if(e.name!=='AbortError')el('small','Automatsko spremanje u mapu nije dostupno.',b);}
 },'minor');
 el('small','Automatska kopija u mapi radi jednosmjerno dok je kartica otvorena. Ako odabereš mapu povezanu s oblakom, njezin pružatelj može prenijeti datoteku.');
 el('p','Za prijenos na istoj Wi-Fi mreži pokreni Ductura Connect na računalu. Skeniraj QR kod i preuzmi šifriranu datoteku. Ovdje je otvori uz broj prikazan na računalu.');
 btn('Povratak',connectMenu,'minor');
}
function handoff7(loaded=false){
 if(doc===sample){modal('Prenesi u Ducturu');el('p','Najprije otvori bilješku ili napravi vlastiti projekt.');btn('Studiji',studios);return;}
 const source=visibleNote();
 const items=Papers.ids(source).map(n=>latestItem(source,n));
 // The dialog must open in this same call, because ux13 records its opener (for Back) only then. If an old circuit record
 // needs the circuit group, load it first and call handoff7 again through its global name; if loading fails, krug.c is left out.
 if(!loaded&&items.some(i=>i?.kind==='circuit')&&!Studiji.hasProgram('circuit')&&typeof Ucitavanje!=='undefined'){
   return Ucitavanje.studio('circuit').catch(()=>{}).then(()=>window.handoff7(true));
 }
 const files=[];
 for(const item of items){
   if(item?.kind==='code')files.push(...item.files);
   if(item?.kind==='pro10'&&item.mode==='code')files.push(...item.state.files.map(({name,body})=>({name,body})));
   // The C program of an old circuit record comes from the studio registry (its group loads on demand).
   if(item?.kind==='circuit'){try{files.push({name:'krug.c',body:Studiji.programNow('circuit',item)});}catch{}}
 }
 const box=modal('Prenesi u Ducturu','handoff');
 const root=document.createElement('section');root.innerHTML=Draft.safe(source.body||'');
 const blocks=Draft.titled(Draft.blocks(root)).filter(b=>b.style!=='art');
 el('small','U studentskom editoru otvori „Uvezi tekst iz datoteke”, odaberi IPYNB i pregledaj sadržaj. Odabrani tekst i kod prenose se bez privatne povijesti.');
 const list=el('div','',box,'review7');
 const flags=[];
 for(const q of [...blocks.map(b=>({text:Draft.plain(b)})),...files]){
   const l=el('label','',list,'pick7'),flag=el('input','',l);flag.type='checkbox';
   const label=el('span',q.name||q.text,l);if(q.name)el('pre',q.body,label,'codeView7');
   flags.push({flag,q});
 }
 if(flags.length){
   const state=el('small','Odaberi odlomke ili datoteke.');
   const out=btn('Izvezi IPYNB',()=>{
     const selected=flags.filter(p=>p.flag.checked).map(p=>p.q);
     const data=Labs.ipynb(selected.filter(p=>p.name),selected.filter(p=>!p.name).map(p=>p.text));
     const blob=new Blob([data],{type:'application/x-ipynb+json'});
     if(blob.size>1048576||JSON.parse(data).cells.length>200){state.textContent='Odaberi manje sadržaja za uvoz do 1 MB i 200 ćelija.';return;}
     download(blob,'Za-Ducturu.ipynb');
   });
   out.disabled=true;
   for(const row of flags)row.flag.onchange=()=>{const n=flags.filter(p=>p.flag.checked).length;state.textContent='Odabrano · '+n;out.disabled=!n;};
 }
 if(source.strokes.length||blocks.length)btn('DOCX ili PNG',()=>transfer([],source),'minor');
 if(source.board?.length)btn('Pripremi platno',()=>{close();boardOpen();},'minor');
 btn('Povratak',connectMenu,'minor');
}
async function integrity7(){
 const d=doc;const box=modal('Provjeri zapis','connect');
 const msg=el('small','Računam povezane otiske…');
 const root=el('code','');
 const verify=el('input');verify.type='file';verify.accept='.json';verify.hidden=true;
 btn('Provjeri kopiju s uređaja',()=>verify.click());
 verify.onchange=async()=>{
   const f=verify.files[0];if(!f)return;
   try{
     if(f.size>48000000)throw Error();
     const parsed=JSON.parse(await f.text());if(!parsed.sha256||parsed.sha256!==await digest(JSON.stringify(parsed.data)))throw Error();
     if(parsed.proof&&!await verifyProof(parsed.data,parsed.proof))throw Error();
     msg.textContent=parsed.proof?'Otisak i lanac kopije se podudaraju.':'Otisak starije kopije se podudara.';root.textContent=parsed.proof?.root||parsed.sha256;
   }catch{msg.textContent='Kopija se ne podudara ili provjera nije dostupna.';root.textContent='';}
 };
 el('small','Lanac povezuje skupine do 64 promjene. Vrijeme dolazi s uređaja. Otisci sami ne potvrđuju autora, stvarno vrijeme ni potpunost povijesti.');
 el('p','Za neovisnu vremensku potvrdu izvezi kopiju i u dodatku Connect pripremi zahtjev za vremenski žig. Vanjskoj usluzi šalje se samo zahtjev koji biraš.');
 if(d!==sample){Pro10.tell(d,box);Board.tell(d,box);}
 if(d!==sample)btn('Spremi kopiju za provjeru',()=>backup(d),'minor');
 btn('Povratak',connectMenu,'minor');
 if(d===sample){msg.textContent='Odaberi kopiju za provjeru.';return;}
 const proof=await proof7(structuredClone(payload(d)));
 if(proof){msg.textContent=proof.count+' zapisa · '+proof.checkpoints.length+' povezanih skupina';root.textContent=proof.root;}else msg.textContent='SHA-256 nije dostupan u ovom pregledniku.';
}
function privacy7(){
 const d=doc;const box=modal('Pristup nastavnika','connect');
 el('p','Zadano je privatno. Studio ne šalje sadržaj nastavniku. Razmjena suglasnosti radi putem datoteka i ne provjerava identitet potpisnika.');
 opt('lock','Privatno','Zadrži bilješku na uređaju i opozovi otvoreni zahtjev',()=>{try{localStorage.removeItem('req7.'+d.id);}catch{}close();toast('Bilješka je privatna.',true);});
 if(d!==sample){
   opt('file','Završni rezultat','Prvo pregledaj tekst i slike bez povijesti.',()=>curate([d]));
   opt('split','Odabrane faze','Odaberi pojedinačne prikaze iz povijesti.',()=>phases7(d));
   if(d.editions?.length)opt('wave','Sažetak dorade','Pregledaj odabranu razmjenu prije izvoza.',()=>showMentor9(d));
   opt('play','Interaktivna obrana','Odabrane slike i tekst s komentarima.',()=>defenseMenu8(d));
   opt('wave','Potpuna reprodukcija','Zatraži prihvat primatelja za ovu verziju rada.',()=>consent7(d));
 }
 opt('open','Pregledaj zahtjev kao primatelj','Učitaj samo datoteku zahtjeva bez sadržaja rada.',()=>readConsent(null));
 btn('Povratak',connectMenu,'minor');
}
function phases7(d){
 const area=modal('Odaberi faze','connect');
 const line=Draft.timing(d,true),rows=[];
 for(const [i,g] of Moments.ranges(line).entries()){
   const l=el('label'),check=el('input','',l);check.type='checkbox';
   const copy=Versions.at(d,line,g.end);copy.name=d.name+' · sesija '+(i+1);
   el('span',copy.name+' · '+noteSummary(copy),l);rows.push([check,copy]);
 }
 for(const m of d.bookmarks||[]){
   const l=el('label'),check=el('input','',l);check.type='checkbox';el('span',m.name,l);
   rows.push([check,{name:m.name,board:d.board.slice(0,m.at),strokes:[],body:''}]);
 }
 if(!rows.length)el('small','Pridruži oznaku koraku na platnu ili dodaj sadržaj u bilježnicu.');
 else{
   const next=btn('Pregledaj faze',()=>curate(rows.filter(([c])=>c.checked).map(([,q])=>q)));next.disabled=true;
   for(const [check] of rows)check.onchange=()=>next.disabled=!rows.some(([c])=>c.checked);
 }
 btn('Povratak',privacy7,'minor');
}
async function consent7(d){
 const box=modal('Zahtjev za punu povijest','connect');
 Board.tell(d,box);
 el('p','Zahtjev sadrži samo identifikator, rok od sedam dana i otisak odabrane verzije. Nakon povratnog prihvata odlučuješ o izvozu.');
 Bilj13.bezZvuka(box);
 const has=Pro10.hasData(payload(d)),data=has?Pro10.choose(box,'shCheck11'):null;let req=null,turn=0;
 if(data)el('small','Bez toga primatelj vidi sliku i nalaz iz Statistike, a ne i tablicu s odgovorima. Točke na slici mogu pokazati pojedine odgovore.',box);
 Pro10.warn(payload(d),box);
 const extra=Pro10.review(d,box,'shCheck11');
 const failed=el('small','Zahtjev nije pripremljen: jedan se crtež ne da pripremiti za izvoz. Promijeni izbor ili pokušaj ponovno.');failed.setAttribute('role','alert');failed.hidden=true;
 // The fingerprint is that of the version that will be exported, so the choice comes before the request.
 async function prepare(){
   const mine=++turn;downloadReq.disabled=true;failed.hidden=true;
   let sha;
   try{sha=await digest(JSON.stringify(await sharedNote(d,!!data?.checked,extra?.checked)));}
   catch{if(mine===turn)failed.hidden=false;return;}
   if(mine!==turn)return;
   if(!sha){el('p','Zahtjev nije dostupan bez SHA-256.',box);return;}
   req={format:'ductura-consent-1',nonce:crypto.randomUUID(),sha,expires:Date.now()+604800000};downloadReq.disabled=false;
 }
 const downloadReq=btn('Izvezi zahtjev',()=>{
   try{localStorage.setItem('req7.'+d.id,JSON.stringify({...req,data:!!data?.checked,trim:!!extra?.checked}));download(new Blob([JSON.stringify(req)],{type:'application/json'}),'Zahtjev.json');}catch{el('small','Lokalna pohrana nije dostupna.',box);}
 },'primary',box);
 btn('Uvezi prihvat primatelja',()=>readConsent(d),'minor',box);
 btn('Povratak',privacy7,'minor',box);
 if(data)data.onchange=prepare;if(extra?.box)extra.box.onchange=()=>{extra.update();return prepare();};await prepare();
}
function readConsent(d){
 const input=el('input');input.type='file';input.accept='.json';input.hidden=true;
 input.onchange=async()=>{
   try{
     const f=input.files[0];if(!f||f.size>3000)throw Error();
     const v=JSON.parse(await f.text());
     if(typeof v.nonce!=='string'||!/^[a-f0-9]{64}$/.test(v.sha)||!Number.isSafeInteger(v.expires)||v.expires<Date.now())throw Error();
     if(!d){
       if(v.format!=='ductura-consent-1')throw Error();
       modal('Prihvat primatelja','connect');el('p','Prihvaćanjem potvrđuješ spremnost za uvid u cijelu povijest, uključujući obrisane dijelove. Još nemaš pristup sadržaju.');el('code',v.sha);
       btn('Prihvaćam i preuzimam potvrdu',()=>{download(new Blob([JSON.stringify({format:'ductura-accept-1',sha:v.sha,expires:v.expires,nonce:v.nonce})],{type:'application/json'}),'Prihvat.json');close();});
     }else{
       const req=JSON.parse(localStorage.getItem('req7.'+d.id)||'null');
       if(v.format!=='ductura-accept-1'||req?.nonce!==v.nonce||req?.expires!==v.expires||req?.sha!==v.sha||v.sha!==await digest(JSON.stringify(await sharedNote(d,req.data===true,req.trim===true))))throw Error();
       modal('Potvrda izvoza','connect');
       el('p','Prihvat odgovara ovom zahtjevu. Puna kopija sadrži i nacrte odgovora, sve korake dorade, obrisani tekst, skice, spremljene obrane, komentare i cijeli tijek mentorstva, nazive i otiske povezanih datoteka i ranije verzije. Datoteku nakon slanja nije moguće opozvati.');
       if(Pro10.hasData(payload(d)))el('p',req.data===true?'Uključeni su podaci iz Statistike: primatelj vidi svaki odgovor iz tablice.':'Statistika je bez tablice s odgovorima: primatelj vidi slike i nalaz. Točke na slici mogu pokazati pojedine odgovore.');
       Pro10.warn(payload(d));
       if(req.trim===true)el('p','Izostavljeni su dijelovi koje Studio zna ukloniti; u zapisu mogu ostati i drugi koje slika ne pokazuje.');
       const check=el('label'),yes=el('input','',check);yes.type='checkbox';el('span','Pristajem izvesti punu povijest ove verzije.',check);
       const save=btn('Izvezi punu povijest',async()=>{
          if(JSON.parse(localStorage.getItem('req7.'+d.id)||'null')?.nonce!==v.nonce){privacy7();return;}const frozen=await sharedNote(d,req.data===true,req.trim===true);if(v.expires<Date.now()||await digest(JSON.stringify(frozen))!==v.sha){privacy7();return;}
          localStorage.removeItem('req7.'+d.id);close();await backup(frozen);
       });save.disabled=true;yes.onchange=()=>save.disabled=!yes.checked;
     }
     btn('Odustani',privacy7,'minor');
   }catch{el('small','Odaberi odgovarajuću datoteku. Provjeri rok i je li se rad promijenio.');}
 };
 input.click();
}
function decrypt7(bytes,code){return Devices8.unwrap(bytes,Devices8.normalize(code));}
function receive7(chosen){
 let selected=chosen instanceof File?chosen:null;
 const area=modal('Otvori šifrirani prijenos','connect');
 el('small','Odaberi šifriranu kopiju (.dkopija, ili staru .ductura) i upiši kod s izvornog uređaja. Otključavanje je lokalno. Prije uvoza pregledaj sadržaj.');
 const picker=el('input');picker.type='file';picker.setAttribute('aria-label','Šifrirana datoteka');
 const label=el('small','');
 function refreshFile(){
   label.textContent=selected?'Odabrana kopija · '+selected.name:'';
   picker.hidden=!!selected;
   change.hidden=!selected;
 }
 const change=btn('Promijeni kopiju',()=>picker.click(),'minor',area);
 picker.onchange=()=>{
   selected=picker.files[0]||null;code.value='';msg.textContent='';refreshFile();
 };
 refreshFile();
 const code=el('input');code.type='password';code.maxLength=26;code.autocomplete='off';code.placeholder='XXXXX-XXXXX-XXXXX-XXXXX';code.setAttribute('aria-label','Kod prijenosa');
 const msg=el('small','');
 const open=btn('Otvori na ovom uređaju',async()=>{
   const f=selected,pass=Devices8.normalize(code.value);
   if(!f){msg.textContent='Odaberi datoteku kopije (.dkopija).';return;}
   if(f.size>48000058){msg.textContent=Devices8.explain(Error('size'));return;}
   open.disabled=picker.disabled=change.disabled=code.disabled=true;let found='nepoznata';
   try{
     const raw=await f.arrayBuffer();
     found=Devices8.inspect(raw);
     // Vrsta datoteke se provjerava prije koda: zaglavlje je javno, pa ništa ne otkriva.
     if(!found.startsWith('DUCTURA')){msg.textContent=Devices8.explain(Error('format'),found);return;}
     if(!Devices8.validCode(pass)){msg.textContent='Upiši cijeli kod (20 znakova, ili 12 znamenki sa stare kopije).';return;}
     const clear=await decrypt7(raw,pass);
     if(!dialog.open||!open.isConnected)return;
     code.value='';close();
     await $('upload').onchange({target:{files:[new File([clear],'Kopija.json')],value:''}});
     if(found==='DUCTURA7')toast('Otvorena je stara kopija (DUCTURA7). Nove kopije izvozi u novom obliku (.dkopija).');
   }catch(e){msg.textContent=Devices8.explain(e,found);}
   finally{open.disabled=picker.disabled=change.disabled=code.disabled=false;}
 });
 btn('Povratak',deviceMenu,'minor',area);
}
// Extract only the main text. Do not fetch relationships or load embedded data.
async function docxXML7(buffer){
 const view=new DataView(buffer);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const fail=()=>{throw Error('docx');};
 let e=buffer.byteLength-22;
 for(;e>=Math.max(0,buffer.byteLength-65557);e--)if(u32(e)===0x06054b50&&e+22+u16(e+20)===buffer.byteLength)break;
 if(e<Math.max(0,buffer.byteLength-65557)||u16(e+4)||u16(e+6)||u16(e+10)>5000)fail();
 let offset=u32(e+16);
 for(let i=0;i<u16(e+10);i++){
   const k=offset;
   if(u32(k)!==0x02014b50)fail();
   const name=new TextDecoder().decode(new Uint8Array(buffer,k+46,u16(k+28)));
   offset=k+46+u16(k+28)+u16(k+30)+u16(k+32);
   if(name!=='word/document.xml')continue;
   const source=u32(k+42),size=u32(k+20),length=u32(k+24),type=u16(k+10);
   if(u32(source)!==0x04034b50||u16(k+8)&1||![0,8].includes(type)||!length||length>8000000)fail();
   const pos=source+30+u16(source+26)+u16(source+28);
   if(pos+size>buffer.byteLength)fail();
   let stream=new Blob([buffer.slice(pos,pos+size)]).stream();
   if(type===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader(),out=new Uint8Array(length);let written=0;
   while(true){
     const {value,done}=await reader.read();if(done)break;
     if(written+value.length>length){await reader.cancel();fail();}
     out.set(value,written);written+=value.length;
   }
   if(written!==length)fail();
   const xml=new TextDecoder('utf-8',{fatal:true}).decode(out);
   if(/<!DOCTYPE|<!ENTITY/i.test(xml))fail();
   return xml;
 }
 fail();
}
async function wordSnapshot7(f){
 if(!f||!f.name.toLowerCase().endsWith('.docx')||f.size>30000000)throw Error('size');
 const buf=await f.arrayBuffer(),xml=await docxXML7(buf);
 const document7=new DOMParser().parseFromString(xml,'application/xml');
 if(document7.querySelector('parsererror')||document7.documentElement.localName!=='document')throw Error('xml');
 const ns=document7.documentElement.namespaceURI;
 for(const tag of ['del','moveFrom','drawing','pict','object','txbxContent'])for(const node of [...document7.getElementsByTagNameNS(ns,tag)])node.remove();
 const rows=[];
 for(const p of document7.getElementsByTagNameNS(ns,'p')){
   let text='';
   for(const node of p.getElementsByTagNameNS(ns,'*')){
     if(node.localName==='t')text+=node.textContent;
     if(node.localName==='tab')text+='    ';
     if(['cr','br'].includes(node.localName))text+='\n';
   }
   rows.push('<p>'+(Draft.esc(text).replaceAll('\n','<br>')||'<br>')+'</p>');
 }
 const body=Draft.safe(rows.join(''));if(!Versions.bodyText(body)||body.length>2000000)throw Error('text');
 const sha256=await fingerprint7(new Blob([buf]));
 return {body,sha256,size:f.size,name:f.name.slice(0,200)};
}
function appendWord7(d,row){
 if(d.links?.at(-1)?.sha256===row.sha256)return false;
 const at=Date.now(),event={...Draft.delta(d.body,row.body,at,'import'),sourceHash:row.sha256,wordVersion:true};
 if(d.edits.reduce((sum,e)=>sum+e.add.length,0)+event.add.length>13500000)throw Error('limit');
 d.edits.push(event);d.body=row.body;d.links??=[];d.links.push({name:row.name,sha256:row.sha256,size:row.size,at});return true;
}
function wordMenu7(){
 const area=modal('Verzije iz Worda','connect');
 el('p','U zasebnu bilješku uvezi glavni tekst jedne ili više DOCX datoteka. Odaberi ih redom, od najstarije. Svaka uvezena verzija dobiva svoj otisak i trenutak u reprodukciji.');
 el('small','Sprema se tekst odlomaka, uključujući tekst u tablicama. Preskačem slike, oblikovanje i povijest revizija. Vrijeme je trenutak opažanja na ovom uređaju.');
 const input=el('input');input.type='file';input.accept='.docx';input.hidden=true;
 const status=el('small',''),rows=el('div','',area,'log7');
 let draft7=null,handle=null;
 const select=btn('Dodaj spremljenu verziju',()=>input.click(),'minor');
 input.onchange=()=>{const f=input.files[0];input.value='';if(f)load(f);};
 const auto=window.showOpenFilePicker&&window.top===window?btn('Odaberi DOCX za praćenje',async()=>{
   try{const [picked]=await showOpenFilePicker({multiple:false});await load(await picked.getFile(),picked);}catch(e){if(e.name!=='AbortError')status.textContent='Za ovaj dokument koristi ručni odabir.';}
 },'minor'):null;
 if(auto)el('small','Praćenjem se sprema i tekst svake opažene verzije odabrane datoteke. Praćenje radi dok je kartica otvorena i ovaj rad aktivan. Praćenje se pauzira tijekom pregleda i reprodukcije. Uređivanje teksta u Studiju prekida vezu.');
 const done=btn('Otvori verzije u Studiju',()=>{
   if(!draft7||!done.isConnected)return;
   close();useDoc(draft7,'text');storeDoc();
   if(handle)followWord7(draft7,handle);
   else journey(true);
 });done.disabled=true;
 btn('Povratak',connectMenu,'minor');
 async function load(f,selected=null){
   select.disabled=done.disabled=true;if(auto)auto.disabled=true;
   try{
     const row=await wordSnapshot7(f);
     if(!done.isConnected)return;
     if(!draft7){draft7=newDoc(false);draft7.name=uniqueTitle(row.name.replace(/\.docx$/i,'')+' · Word');}
     if(appendWord7(draft7,row)){
       const r=el('div','',rows);el('strong',row.name,r);el('small',Versions.bodyText(row.body).slice(0,200),r);
     }
     handle=selected;status.textContent='Verzije · '+draft7.edits.length;
     done.textContent=handle?'Pokreni praćenje i otvori bilješku':'Otvori verzije u Studiju';
   }catch{status.textContent='Odaberi čitljiv DOCX do 30 MB s glavnim tekstom. Za veći rad upotrijebi kraći dokument.';}
   finally{select.disabled=false;if(auto)auto.disabled=false;done.disabled=!draft7?.edits.length;}
 }
}
function followWord7(d,handle){
 stopConnect();
 const task={doc:d,handle,checking:false,word:true};
 watcher=task;
 task.timer=setInterval(async()=>{
   if(task!==watcher||task.checking||doc!==d)return;
   if(review||playing||draft||dialog.open)return;
   task.checking=true;
   try{
     const file=await handle.getFile();
     if(file.lastModified===task.stamp&&file.size===task.size)return;
     const snapshot=await wordSnapshot7(file);
     if(task!==watcher||doc!==d||review||playing||draft||dialog.open)return;
     if(appendWord7(d,snapshot)){loadWriting(d,'text');plan();storeDoc();toast('Spremljena verzija iz Worda · '+d.edits.length,true);}
     task.stamp=file.lastModified;task.size=file.size;
   }catch{if(task===watcher){stopConnect();updateInfo();toast('Provjeri DOCX. Veza s Wordom je prekinuta.');}}
   finally{task.checking=false;}
 },3500);
 updateInfo();
}
