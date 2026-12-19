'use strict';
let shelfMode='all',shelfSearch='',refreshShelf=()=>{};
function visibleNote(){
 if(playing)pause();
 const source=solo?Papers.select(doc,solo):doc;
 if(!review||position>=timeline.end)return source;
 return Versions.at(source,timeline,position);
}
function uniqueTitle(label){
 const existing=new Set([...docs.values()].map(d=>d.name));
 let name=label.slice(0,60),n=2;
 while(existing.has(name)){
   const tail=' ('+(n++)+')';name=label.slice(0,60-tail.length)+tail;
 }
 return name;
}
function makeCopy(suggestion,source,fromTime=false){
 const choice=modal(fromTime?'Nastavi odavde':'Nova varijanta','copy');
 if(fromTime)el('div','Do '+displayTime(position)+' · '+noteSummary(source),choice,'momentLabel');
 el('p',fromTime?'U varijanti možeš nastaviti pisati i crtati od ovog trenutka. Izvornik sa svim kasnijim promjenama ostaje u bilježnici.':'Varijanta ima vlastiti tekst, skicu i reprodukciju. Izvornik ostaje sačuvan.');
 const title=el('input');title.type='text';title.value=uniqueTitle(suggestion);title.maxLength=60;title.setAttribute('aria-label','Naziv varijante');
 const accept=async()=>{
   if(!title.value.trim()){title.focus();return;}
   const copy=newDoc(false);
   Object.assign(copy,JSON.parse(JSON.stringify(payload(source))),{name:uniqueTitle(title.value.trim())});
   copy.family=source.family||source.id||doc.family||doc.id;
   const ancestor=fromTime?doc:source;
   const point=fromTime?Math.max(source.edits?.at(-1)?.at||0,source.strokes?.at(-1)?.at||0):Date.now();
   setParent11(copy,ancestor,point,fromTime?'Trenutak u bilježnici':'Varijanta');
   if(fromTime&&solo)for(const s of copy.strokes)s.sheet=1;
   if(fromTime&&doc!==sample&&!docs.has(doc.id))storeDoc();
   await Media.load(copy);close();useDoc(copy,copy.edits.length&&copy.strokes.length?'both':copy.edits.length?'text':'ink');
   storeDoc();toast('Otvorena je varijanta. Izvornik je sačuvan.');
 };
 title.onkeydown=e=>{if(e.key==='Enter')accept();};btn('Otvori varijantu',accept);
 btn('Odustani',close,'minor');
}
$('fork').onclick=()=>{
 if(!review||!position||playing||position>=timeline.end)return;
 const time=displayTime(position);
 makeCopy(doc.name.slice(0,45)+' · '+time,visibleNote(),true);
};
function editItem(d){
 const cont=modal('Uredi bilješku','manage');
 const title=el('input');title.type='text';title.value=d.name;title.maxLength=60;title.setAttribute('aria-label','Naziv bilješke');
 const save=()=>{
   if(!title.value.trim()){title.focus();return;}
   const name=title.value.trim();
   if(d.name!==name)d.name=uniqueTitle(name);
   storeDoc(d,false);library(true);
 };
 title.onkeydown=e=>{if(e.key==='Enter')save();};
 btn('Spremi naziv',save);
 opt('pin',d.pinned?'Otkvači':'Prikvači na vrh','',()=>{d.pinned=!d.pinned;storeDoc(d,false);library(true);});
 opt('copy','Napravi kopiju','',()=>makeCopy(d.name.slice(0,49)+' · kopija',d));
 opt('lock','Šifrirana kopija','Datoteka i odvojeni kod za drugi uređaj',()=>lockedCopy8(d));
 opt('wave','Nešifrirana kopija (.json)','Uključuje i obrisani tekst i poteze',()=>{close();backup(d);});
 const remove=opt('trash','Premjesti u koš','Bilješku možeš vratiti iz koša.',()=>{
    if(d===doc)stopConnect();d.trashed=Date.now();storeDoc(d,false);
    if(doc===d)useDoc(sample);
    library(true);
 });
 remove.classList.add('warn');
 btn('Sve bilješke',()=>library(),'minor',cont);
}
function inTrash(d){
 modal('Bilješka u košu');
 el('p',d.name);
 btn('Vrati u bilježnicu',async()=>{await Recovery11.revive(d.id).catch(()=>{});delete d.trashed;storeDoc(d,false);library();});
 btn('Trajno izbriši',()=>{
   modal('Trajno izbrisati bilješku?');
   el('p','Bilješka „'+d.name+'” i njezina reprodukcija te sve lokalne kontrolne kopije izbrisat će se iz ovog preglednika. Ovaj se korak ne može poništiti.');
   const clear=btn('Trajno izbriši',async()=>{
     const success=()=>{docs.delete(d.id);pending.delete(d.id);memory.delete(d.id);
        try{localStorage.removeItem(session+'.view.'+d.id);localStorage.removeItem(session+'.sheet.'+d.id);localStorage.removeItem('req7.'+d.id);}catch{}
        library(true);
     };
     const failure=()=>{close();toast('Brisanje nije uspjelo. Bilješka je još u košu.');};
     if(pending.has(d.id)){failure();return;}
     clear.disabled=true;
     if(!await Recovery11.purge(d.id).catch(()=>false)){
       clear.disabled=false;clear.textContent='Pokušaj ponovno';
       el('p','Kontrolne kopije nije moguće ukloniti. Rad ostaje u košu.');
       return;
     }
     if(!db){if(memory.has(d.id))success();else failure();return;}
     try{
        const t=db.transaction('pages','readwrite');
        const set=t.objectStore('pages'),get=set.get(d.id);
        get.onsuccess=()=>{if(get.result?.trashed&&Devices8.stamp(get.result)===saved8.get(d))set.delete(d.id);else t.abort();};
        t.oncomplete=success;t.onabort=failure;
     }catch{failure();}
   },'warn primary');btn('Odustani',()=>library(true),'minor');
 },'warn');btn('Natrag u koš',()=>library(true),'minor');
}
function makeThumb(d,holder){
 const thumb=el('span','',holder,'thumb');
 thumb.setAttribute('aria-hidden','true');
 if(!d.strokes.length){
    if(d.board?.length){warmBoard(d.board).then(()=>{if(thumb.isConnected)thumb.appendChild(boardShot(d.board,170));});return;}
    thumb.innerHTML=icon('file');return;
 }
 const draw=()=>{
   if(!thumb.isConnected)return;
   const canvas=sketchCanvas(Papers.strokes(d,Papers.firstWithInk(d)),0,180);
   thumb.appendChild(canvas);
 };
 if('IntersectionObserver' in window){
   const ob=new IntersectionObserver(entries=>{
     if(!thumb.isConnected){ob.disconnect();return;}
     if(entries.some(i=>i.isIntersecting)){draw();ob.disconnect();}
   });
   ob.observe(thumb);
 }else draw();
}
function library(keep=false){
 if(!keep){shelfSearch='';shelfMode='all';}
 const cont=modal('Moji projekti','shelf');
 btn('Moji projekti',()=>home11(),'subbtn',cont);
 const top=el('div','',cont,'findRow');
 const search=el('div','',top,'findNote');search.innerHTML=icon('search');
 const input=el('input','',search);input.type='search';input.autocomplete='off';input.spellcheck=false;input.value=shelfSearch;
 input.placeholder=innerWidth<390?'Pretraži bilješke':'Pretraži naslov i tekst';input.setAttribute('aria-label','Pretraži bilješke');
 const add=btn('',()=>{close();createNote();},'primary',top);add.innerHTML=icon('plus')+'<span>Nova bilješka</span>';add.setAttribute('aria-label','Nova bilješka');
 const tabs=el('div','',cont,'shelfTabs');
 const results=el('div','',cont,'shelfList');
 const bottom=el('div','',cont,'shelfBottom');
 const open=btn('',()=>{close();$('upload').click();},'flat',bottom);open.innerHTML=icon('open')+'Uvezi kopiju';
 const stock=btn('',()=>{
   modal('Primjeri','examples');
   opt('studios','Studiji po području','Tehničko crtanje, arhitektura i likovni atelje',studios);
   opt('book','Let papirnatog aviona','Dva poglavlja i dvije skice',()=>{close();useDoc(flightExample(newDoc(false)),'both');});
   opt('split','Od ideje do rada','Zajednička reprodukcija teksta i crteža',()=>{close();useDoc(notebookDemo(newDoc(false),sample),'both');});
   opt('wave','Prva skica','Reprodukcija rukopisa',()=>{close();useDoc(sample);});
   btn('Moji projekti',()=>library(true),'minor');
 },'flat',bottom);stock.innerHTML=icon('wave')+'Primjeri';
 const allTabs=[['all','Sve'],['pinned','Prikvačeno'],['trash','Koš']];
 const ui=allTabs.map(([key,label])=>{
   const b=btn('',()=>{shelfMode=key;refreshShelf();},'tab',tabs);
   b.setAttribute('aria-label',label);
   return b;
 });
 const dateFmt=new Intl.DateTimeFormat('hr-HR',{year:'numeric',day:'numeric',month:'short'});
 refreshShelf=()=>{
  if(dialog.dataset.page!=='shelf'||!dialog.open)return;
  const rows=[...docs.values()];
  ui.forEach((b,j)=>{
    const [key,label]=allTabs[j];
    b.setAttribute('aria-pressed',String(key===shelfMode));
    b.textContent=label;
    const size=rows.filter(d=>key==='trash'?d.trashed:!d.trashed&&(key==='all'||d.pinned)).length;
    el('span',String(size),b);
  });
  const selected=Versions.filterNotes(rows,shelfSearch,shelfMode);
  results.replaceChildren();results.scrollTop=0;
  if(!selected.length){
    const blank=el('div','',results,'blankShelf');
    const finding=shelfSearch.trim().length>0;
    blank.innerHTML=icon(finding?'search':shelfMode==='trash'?'trash':shelfMode==='pinned'?'pin':'book');
    el('strong',finding?'Nema rezultata':shelfMode==='trash'?'Koš je prazan':shelfMode==='pinned'?'Nema prikvačenih bilježaka':'Ovdje će biti tvoje bilješke',blank);
    el('p',finding?'Pokušaj s drugom riječi.':shelfMode==='trash'?'Ovdje možeš vratiti uklonjene bilješke.':shelfMode==='pinned'?'Uz bilješku otvori izbornik i odaberi „Prikvači na vrh”.':'Počni pisati ili crtati. Bilješke se spremaju na ovom uređaju.',blank);
    if(!finding&&shelfMode==='all')btn('Pogledaj primjer',()=>{close();useDoc(notebookDemo(newDoc(false),sample),'both');},'subbtn',blank);
  }
  for(const d of selected){
    const row=el('div','',results,'noteRow'+(doc===d?' current':''));
    const open=btn('',()=>{
       if(d.trashed){inTrash(d);return;}
       close();if(d!==doc)useDoc(d);if(d.board?.length&&!d.body&&!d.strokes.length)boardOpen();
    },'readNote',row);
    open.setAttribute('aria-label',(d.trashed?'Vrati ili izbriši ':'Otvori ')+d.name);
    makeThumb(d,open);
    const info=el('span','',open,'summaryNote');
    const heading=el('strong','',info);
    if(d.pinned&&!d.trashed)heading.innerHTML=icon('pin');
    el('span',d.name,heading);
    const summary=Versions.bodyText(d.body);
    el('span',summary||'Rukom pisana skica',info,'hint');
    el('small',dateFmt.format(new Date(d.trashed||d.last))+' · '+noteSummary(d),info);
    const action=btn('',()=>d.trashed?inTrash(d):editItem(d),'dots',row);
    action.innerHTML=icon(d.trashed?'restore':'more');
    action.setAttribute('aria-label',(d.trashed?'Vrati ':'Uredi ')+d.name);
  }
 };
 input.oninput=()=>{shelfSearch=input.value;refreshShelf();};
 input.onfocus=()=>fitShelf();
 input.onblur=()=>requestAnimationFrame(fitShelf);
 input.onkeydown=e=>{if(e.key==='Enter')results.querySelector('.readNote')?.click();};
 refreshShelf();
}

function fitShelf(){
 const vv=window.visualViewport;
 const adapting=dialog.open&&['shelf','outline'].includes(dialog.dataset.page)&&document.activeElement?.type==='search'&&vv&&innerHeight-vv.height>100;
 dialog.classList.toggle('finding',!!adapting);
 if(adapting)dialog.style.setProperty('--visible-dialog',Math.max(150,vv.height-22)+'px');
}
window.visualViewport?.addEventListener('resize',fitShelf);
dialog.addEventListener('close',()=>{dialog.classList.remove('finding');refreshShelf=()=>{};});
