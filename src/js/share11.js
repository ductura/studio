'use strict';
// Export boundaries are separate: presentation accepts only inert text/pixels,
// consent messages carry no project data, and the full archive stays frozen.
const Share11=(()=>{
 const requestType='ductura-consent-1',acceptType='ductura-accept-1',week=7*86400000;
 function message(raw,type,now=Date.now()){
   const {format,nonce,sha,expires}=raw||{};
   if(format!==type||typeof nonce!=='string'||!/^[a-zA-Z0-9-]{16,96}$/.test(nonce)||
      typeof sha!=='string'||!/^[a-f0-9]{64}$/.test(sha)||!Number.isSafeInteger(expires)||expires<=now||expires>now+week+600000)throw Error('message');
   return {format,nonce,sha,expires};
 }
 function request(sha){return message({format:requestType,nonce:crypto.randomUUID(),sha,expires:Date.now()+week},requestType);}
 function accept(r){return {...message(r,requestType),format:acceptType};}
 function requested(r,sha,original=null){
   try{
     const req=message(r,requestType);
     return req.sha===sha&&(!original||req.nonce===original.nonce&&req.expires===original.expires);
   }catch{return false;}
 }
 function matches(r,a,sha,now=Date.now()){
   try{
     const req=message(r,requestType,now),ack=message(a,acceptType,now);
     return req.sha===sha&&ack.sha===sha&&req.nonce===ack.nonce&&req.expires===ack.expires;
   }catch{return false;}
 }
 const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
 function presentation(list,phases=false){
   if(!list.length)throw Error('empty');
   const title=phases?'Odabrane faze':'Završni rezultat';
   const sections=list.map(({data,kind},i)=>{
     if(typeof data!=='string')throw Error('data');
     let visible;
     if(kind==='image'&&Board.RASTER.test(data))visible='<img src="'+data+'" alt="Prikaz '+(i+1)+'">';
     else if(kind==='text')visible='<p>'+esc(data)+'</p>';
     else throw Error('not a rendered frame');
     return '<section>'+visible+'</section>';
   });
   return '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+title+' · Ductura</title><style>*{box-sizing:border-box}body{max-width:880px;padding:0 clamp(16px,4vw,36px) 25px;margin:auto;background:#111314;color:#eeeae2;font:17px/1.6 system-ui,sans-serif;color-scheme:dark}header{font-weight:500;letter-spacing:-.02em;color:#d9bd89;padding:18px 0;font-size:15px}h1{font:normal clamp(27px,4.2vw,41px)/1.12 Georgia,serif;margin:0 0 16px}section{border-top:1px solid #fff2;padding:16px 0}img{display:block;width:100%;margin:auto;border-radius:12px;max-height:85vh;object-fit:contain}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}@media print{body{color:black;background:white}img{break-inside:avoid}}</style></head><body><header>Ductura</header><main><h1>'+title+'</h1>'+sections.join('')+'</main></body></html>';
 }
 // Build final results exclusively from the present work. An earlier edition
 // and an interactive model can include content not visible on the final sheet.
 function current(d){
   const work={name:'',board:d.board,strokes:d.strokes,body:d.body,pages:d.pages};
   return Curate10.choices(work).filter(row=>['image','text'].includes(row.kind));
 }
 function phases(d){
   const rows=[],line=Draft.timing(d,true);
   const add=(name,items)=>rows.push({name,items});
   for(const [i,v] of (d.editions||[]).entries()){
     for(const [j,s] of v.slides.entries()){
       const name='Izdanje '+(i+1)+' · Faza '+(j+1);
       const items=Curate10.choices({body:'',strokes:[],editions:[{slides:[s]}]});
       if(items.length)add(name,()=>items);
     }
   }
   for(const [i,g] of Moments.ranges(line).entries()){
     add('Sesija '+(i+1),()=>current(Versions.at(d,line,g.end)));
   }
   for(const [i,m] of (d.bookmarks||[]).entries()){
     add('Platno · '+(m.name||'Oznaka '+(i+1)),()=>current({body:'',strokes:[],board:d.board.slice(0,m.at)}));
   }
   return {rows,line};
 }
 async function render(rows,phases){
   const selected=rows.filter(q=>q.chosen);
   const clean=await Curate10.selected(selected.map(r=>({kind:r.kind,get:r.get,title:'Rad',chosen:true})));
   return presentation(clean,phases);
 }
 function counts(d){
   return [
     ['Izmjene teksta',d.edits?.length],['Potezi i stanja studija',d.strokes?.length],
     ['Radnje na platnu',d.board?.length],['Poništavanja i ponavljanja skica',d.audit?.length],
     ['Oznake',d.bookmarks?.length],['Zapisi datoteka',d.links?.length],['Obrane',d.editions?.length],
     ['Upiti za AI alat, s nazivom alata i vremenom',Board.prompts(d)],
     ['Komentari uz obrane',d.editions?.reduce((n,v)=>n+(v.comments?.length||0),0)],
     ['Događaji mentorstva',d.mentoring?.length],['Dorade i nacrti',d.retakes?.length]
   ].filter(([,n])=>n>0);
 }
 // `json` is the live work (to notice a change); the file and its fingerprint are of the version for the recipient.
 async function snapshot(d,included=false,trim=false){
   const json=JSON.stringify(payload(d)),data=await sharedNote(d,included,trim),sha=await digest(JSON.stringify(data));
   if(!sha)throw Error('hash');
   const proof=await proof7(data);if(!proof)throw Error('hash');
   const raw=JSON.stringify({format:'ductura-note-3',data,sha256:sha,proof});
   const file=new Blob([raw],{type:'application/json'});
   if(file.size>48000000)throw Error('size');
   return {sha,raw,file,counts:counts(data),json};
 }
 // Check the open request after any asynchronous operation. Even if a
 // different tab revoked/replaced it, the old acceptance can never finish.
 function approved(record,req,ack,current,confirmed){
   return confirmed===true&&matches(req,ack,record.sha)&&JSON.stringify(payload(current))===record.json;
 }
 return {requestType,acceptType,message,request,accept,requested,matches,current,phases,render,presentation,counts,snapshot,approved};
})();
if(typeof module!=='undefined')module.exports=Share11;
function share11(d=doc){
 const root=modal('Što vidi nastavnik?','share11');
 let renderId=0;
 const head=el('div','',root,'shTop11');
 btn('Početna',()=>home11(),'shLink11',head);
 el('strong',d.name,head);
 const nav=el('div','',root,'shLevels11');
 const work=el('div','',root,'shWork11');
 const controls=el('div','',work,'shControls11'),screen=el('div','',work,'shScreen11');
 const note=el('small','',root,'shFooter11');note.setAttribute('role','status');
 const button=(where,label,go,primary=false)=>btn(label,go,primary?'primary shBtn11':'shBtn11',where);
 const tabs=['Privatno','Završni rezultat','Odabrane faze','Potpuna reprodukcija'].map((name,i)=>{
    const b=btn('',()=>open(i),'shChoice11',nav);b.append(iconEl(['lock','file','split','wave'][i]));el('span',name,b);return b;
 });
 const live=(id)=>id===renderId&&work.isConnected&&dialog.open;
 const intro=(title,body)=>{el('strong',title,controls,'shHeading11');el('p',body,controls);};
 const pending=()=>{try{return JSON.parse(localStorage.getItem('req7.'+d.id)||'null');}catch{return null;}};
 const revoke=()=>{try{localStorage.removeItem('req7.'+d.id);return true;}catch{return false;}};
 const send=(data,name)=>download(new Blob([JSON.stringify(data)],{type:'application/json'}),name);
 const date=value=>new Date(value).toLocaleString('hr-HR');
 function blank(title,body,glyph='lock'){
   screen.replaceChildren();
   const stage=el('div','',screen,'shBlank11');
   el('div','',stage,'shIcon11').append(iconEl(glyph));
   el('h3',title,stage);el('p',body,stage);
 }
 function open(i,choice){
   renderId++;dialog.scrollTop=0;controls.replaceChildren();screen.replaceChildren();
   work.dataset.mode=String(i);tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   note.textContent='Ništa se ne šalje automatski. Već podijeljene datoteke ne možeš opozvati.';
   if(i===0)privateMode();else if(i===3)full(choice);else filtered(i===2);
 }
 function chooseFile(where,title,format,onValid){
   const f=el('input','',where);f.type='file';f.accept='.json,application/json';f.hidden=true;
   const b=button(where,title,()=>{f.value='';f.click();});
   const status=el('small','',where);status.setAttribute('role','status');
   f.onchange=async()=>{
     const file=f.files[0];if(!file)return;
     status.textContent='';b.disabled=true;
     try{
       if(file.size>3000)throw Error('size');
       const data=Share11.message(JSON.parse(await file.text()),format);
       if(f.isConnected&&dialog.open)await onValid(data);
     }catch{status.textContent='Datoteka ne odgovara zahtjevu ili je istekao rok. Provjeri verziju rada i ponovi postupak.';}
     finally{b.disabled=false;}
   };
   return b;
 }
 function privateMode(){
   const req=pending();
   intro('Samo na uređaju','Rad, skice i povijest ostaju u ovom pregledniku. Sadržaj može vidjeti svatko tko ima pristup tom profilu.');
   blank('Sadržaj je privatan','Nastavnik kroz ovaj prikaz ne dobiva pristup radu.');
   if(req){
     el('p','Postoji zahtjev za punu povijest. Zahtjev sam ne daje pristup radu.',controls,'shCaution11');
     button(controls,'Opozovi zahtjev',()=>{
       if(!revoke()){note.textContent='Lokalna pohrana nije dostupna. Opoziv nije potvrđen.';return;}
       open(0);note.textContent='Zahtjev je opozvan na ovom uređaju. Nove potvrde za taj zahtjev više ne vrijede.';
     },true);
   }else button(controls,'Zadrži privatno',()=>{if(pending()&&!revoke()){open(0);return;}close();toast('Projekt ostaje privatan.',true);},true);
   button(controls,'Pregledaj svoj tijek rada',()=>replay11(d));
   const part=el('div','',controls,'shRecipient11');
   el('strong','Za nastavnika',part);
   chooseFile(part,'Otvori zahtjev studenta',Share11.requestType,req=>{
     screen.replaceChildren();
     const review=el('div','',screen,'shReview11');
     el('h3','Zahtjev za uvid',review);
     el('p','Ovo je samo zahtjev. Student će nakon tvoje potvrde još jednom odlučiti želi li ti dati cijelu kopiju.',review);
     el('small','Vrijedi do '+date(req.expires)+' · SHA-256',review);el('code',req.sha,review);
     const lab=el('label','',review,'shCheck11'),yes=el('input','',lab);yes.type='checkbox';
     el('span','Prihvaćam uvid u ovu verziju, uključujući nacrte, privatne komentare i obrisane dijelove.',lab);
     const save=button(review,'Izvezi prihvat',()=>{
       if(!yes.checked||!review.isConnected)return;
       try{send(Share11.accept(req),'Prihvat.json');note.textContent='Vrati datoteku prihvata studentu. Ona ne sadrži rad i ne provjerava identitet osobe.';}
       catch{note.textContent='Zahtjev je istekao. Zatraži novi.';}
     },true);
     save.disabled=true;yes.onchange=()=>save.disabled=!yes.checked;
     el('small','Razmjena datoteka ne potvrđuje identitet sudionika.',review);
     if(innerWidth<740)review.scrollIntoView({block:'nearest'});
   });
 }
 function filtered(phases){
   const copy=structuredClone(payload(d));
   intro(phases?'Izaberi dijelove rada':'Pregled konačnog rada',phases?
    'Dodaj jednu ili više faza. Svaka može prikazati ranije sadržaje koji su kasnije obrisani.':
    'Odaberi završni tekst i slike. Prikaz je statičan. Izvorni potezi, datoteke i prethodne verzije ostaju privatni.');
   const choices=[],sets=new Map();
   const area=el('div','',controls,'shList11');
   const counter=el('small','',controls);
   Pro10.remind(payload(d),controls);
   const get=button(controls,'Izvezi prikaz',()=>{},true);get.disabled=true;
   const warn=el('small','',controls);warn.setAttribute('role','status');
   function row(item,parent,start){
      const o={...item,chosen:start};choices.push(o);
      const lab=el('label','',parent,'shCheck11'),box=el('input','',lab);box.type='checkbox';box.checked=start;
      el('span',item.name,lab);
      box.onchange=()=>{o.chosen=box.checked;show();};
      return box;
   }
   function add(key,title,items){
      if(sets.has(key)){
         const saved=sets.get(key);
         for(const check of saved.querySelectorAll('input'))if(!check.checked){check.checked=true;check.onchange();}
         saved.scrollIntoView({block:'nearest'});return;
      }
      if(!items.length){warn.textContent='U ovom trenutku nema vidljivog sadržaja.';return;}
      const group=el('div','',area,'shGroup11');sets.set(key,group);
      if(title)el('strong',title,group);
      for(const entry of items)row(entry,group,true);
      show();area.scrollTop=area.scrollHeight;
   }
   function source(label,count,make){
      const wrap=el('div','',controls,'shStep11');controls.insertBefore(wrap,area);
      const badge=el('span',label,wrap),go=button(wrap,'Dodaj',()=>add(label+slider.value,badge.textContent,make(+slider.value)));
      go.setAttribute('aria-label','Dodaj · '+label);
      const slider=el('input','',wrap);slider.type='range';slider.min=1;slider.max=count;slider.value=Math.ceil(count/2);slider.setAttribute('aria-label',label);
      slider.oninput=()=>{badge.textContent=label+' · '+slider.value+' / '+count;};slider.oninput();
   }
   if(phases){
      const {rows,line}=Share11.phases(copy);
      if(rows.length){
        const select=el('select','',controls);controls.insertBefore(select,area);select.setAttribute('aria-label','Izaberi fazu');
        rows.forEach((g,i)=>{const option=el('option',g.name,select);option.value=i;});
        const plus=button(controls,'Dodaj fazu',()=>{const r=rows[+select.value];add('phase'+select.value,r.name,r.items());});
        controls.insertBefore(plus,area);
      }
      const parts=line.ordered||line.parts;
      if(parts.length)source('Korak bilješke',parts.length,k=>Share11.current(Versions.at(copy,line,Math.max(0,parts[k-1].end-.001))));
      if(copy.board?.length)source('Korak platna',copy.board.length,k=>Share11.current({strokes:[],body:'',board:copy.board.slice(0,k)}));
      show();
      if(!rows.length&&!parts.length&&!copy.board?.length)warn.textContent='Prvo zabilježi rad ili sastavi obranu.';
   }else{
      const items=Share11.current(copy);
      if(items.length)add('final','',items);else{show();warn.textContent='Ovdje još nema završnog rada.';}
   }
   async function show(){
      const id=++renderId,total=choices.filter(q=>q.chosen).length;
      warn.textContent='';counter.textContent='Odabrano · '+total;
      get.disabled=true;get.onclick=null;
      if(!total){blank('Ništa nije odabrano',phases?'Dodaj fazu kako bi provjerio što bi nastavnik vidio.':'Označi barem jedan sadržaj za pregled.','file');return;}
      blank('Pripremam prikaz…','', 'file');
      try{
        const html=await Share11.render(choices,phases);
        if(!live(id))return;
        screen.replaceChildren();
        const iframe=el('iframe','',screen);iframe.title='Točan sadržaj za nastavnika';
        iframe.setAttribute('sandbox','');iframe.srcdoc=html;
        const file=new Blob([html],{type:'text/html;charset=utf-8'});
        get.disabled=false;
        get.onclick=()=>{if(live(id))download(file,phases?'Odabrane-faze.html':'Zavrsni-rezultat.html');};
        note.textContent='Preuzimaš isti HTML koji vidiš u pregledu. U njemu nema privatnog naziva projekta, vremena rada ni komentara. Datoteku šalješ samostalno.';
      }catch{if(live(id))blank('Prikaz nije spreman','Provjeri odabrane faze i pokušaj ponovno.');}
   }
 }
 async function full(choice){
   const id=renderId;
   intro('Puna kopija rada','Najprije preuzmi zahtjev bez sadržaja rada. Nastavnik ga otvara pod „Privatno” i vraća datoteku prihvata.');
   el('p','Puna kopija može otkriti obrisani tekst, skrivene slojeve, komentare, privatne odgovore i nacrte, povijest promjena, vremena te nazive povezanih datoteka.',controls,'shCaution11');
   Bilj13.bezZvuka(controls);
   blank('Učitavam sadržaj kopije…','', 'wave');
   note.textContent='Zahtjev vrijedi sedam dana za jednu verziju rada. Datoteke ne provjeravaju identitet sudionika. Otisak sam ne dokazuje autorstvo ni vrijeme nastanka.';
   try{
     // A request that is still open keeps the choice it was made with.
     const has=Pro10.hasData(payload(d)),before=pending();let archive=null,{data:included=false,trim=false}=choice||{};
     if(!choice&&(before?.data===true||before?.trim===true)){
       archive=await Share11.snapshot(d,before.data===true,before.trim===true);
       if(Share11.requested(before,archive.sha)){included=has&&before.data===true;trim=before.trim===true;}else archive=null;
     }
     archive??=await Share11.snapshot(d,included,trim);
     if(!live(id))return;
     if(has){
       const data=Pro10.choose(controls,'shCheck11');data.checked=included;data.onchange=()=>open(3,{data:data.checked,trim});
       el('small',included?'Uključeni su podaci iz Statistike: primatelj vidi svaki odgovor iz tablice, i iz ranijih koraka.':'Statistika ide bez tablice s odgovorima: primatelj vidi slike i nalaz. Točke na slici mogu pokazati pojedine odgovore.',controls);
     }
     Pro10.warn(payload(d),controls);
     const extra=Pro10.review(d,controls,'shCheck11');
     if(extra?.box){extra.box.checked=trim;extra.update();extra.box.onchange=()=>open(3,{data:included,trim:extra.box.checked});}
     screen.replaceChildren();
     const page=el('div','',screen,'shReview11');
     el('h3','Sadržaj pune kopije',page);
     el('p','Nastavnik dobiva nešifrirani JSON tek kada mu ga pošalješ. U Studiju ga može otvoriti kroz „Moji uređaji”, uvesti i reproducirati. Datoteku može pročitati i bez uvoza.',page);
     const list=el('div','',page,'shCounts11');
     for(const [name,n] of archive.counts){el('span',name,list);el('strong',String(n),list);}
     el('small','Otisak sadržaja · SHA-256',page);el('code',archive.sha,page);
     const details=el('details','',page);
     el('summary','Cijeli JSON izvoza · '+Math.ceil(archive.file.size/1000)+' kB',details);
     const raw=el('textarea','',details);raw.readOnly=true;raw.wrap='off';raw.setAttribute('aria-label','Potpuni sadržaj datoteke');
     details.ontoggle=()=>raw.value=details.open?archive.raw:'';
     const actions=el('div','',controls,'shFlow11');
     const state=el('small','',controls);state.setAttribute('role','status');
     function stale(){
       actions.replaceChildren();
       el('p','Rad ili zahtjev promijenio se nakon pregleda. Izvoz je zaustavljen.',actions);
       button(actions,'Osvježi pregled',()=>open(3,{data:included,trim}));
     }
     function current(){return JSON.stringify(payload(d))===archive.json;}
     function steps(){
       actions.replaceChildren();
       const saved=pending();
       const waiting=Share11.requested(saved,archive.sha);
       if(saved&&!waiting)el('small','Stari zahtjev je istekao ili je za drugu verziju. Novi će ga zamijeniti.',actions);
       function create(){
         if(!live(id)||!current()){stale();return;}
         try{
           if(d.demo11===true){
             const savedDemo=materialize11(d);if(!savedDemo)throw Error('save');
             d=savedDemo;
             if(!current()){open(3,{data:included,trim});note.textContent='Primjer je spremljen. Provjeri novu kopiju pa preuzmi zahtjev.';return;}
           }
           const req=Share11.request(archive.sha);
           if(!d.id||d.demo11===true)throw Error('save');
           localStorage.setItem('req7.'+d.id,JSON.stringify({...req,data:included,trim}));
           send(req,'Zahtjev.json');steps();
           state.textContent='Zahtjev sadrži samo identifikator, otisak i rok. Pošalji ga nastavniku.';
         }catch{state.textContent='Zahtjev nije spremljen. Provjeri lokalnu pohranu i podršku preglednika.';}
       }
       if(!waiting){
         button(actions,d.demo11===true?'Spremi primjer i izvezi zahtjev':'Izvezi zahtjev',create,true);
       }else{
         el('strong','Čeka se prihvat',actions);
         el('small','Vrijedi do '+date(saved.expires),actions);
         chooseFile(actions,'Uvezi prihvat nastavnika',Share11.acceptType,ack=>{
           if(!live(id))return;
           if(!Share11.matches(pending(),ack,archive.sha))throw Error('mismatch');
           if(!current()){stale();return;}
           actions.replaceChildren();state.textContent='';
           el('strong','Prihvat odgovara ovoj verziji',actions);
           const lab=el('label','',actions,'shCheck11'),yes=el('input','',lab);yes.type='checkbox';
           el('span','Pristajem izvesti cijeli prikazani sadržaj, uključujući privatne i uklonjene podatke. Poslanu kopiju ne mogu povući.',lab);
           const save=button(actions,'Izvezi punu povijest',()=>{
             if(!live(id)||!save.isConnected)return;
             if(!Share11.approved(archive,pending(),ack,d,yes.checked)||!revoke()){stale();return;}
             save.disabled=true;download(archive.file,'Puna-povijest.json');
             actions.replaceChildren();el('strong','Izvoz je pokrenut',actions);
             state.textContent='Ništa nije poslano. Prihvat je iskorišten na ovom uređaju. Kopiju čuvaj i prenesi na siguran način.';
           },true);
           save.disabled=true;yes.onchange=()=>save.disabled=!yes.checked;
           button(actions,'Odustani',()=>open(0));
         });
         button(actions,'Ponovno preuzmi zahtjev',()=>{
           if(!live(id)||!current()||!Share11.requested(pending(),archive.sha,saved)){stale();return;}
           send(Share11.message(saved,Share11.requestType),'Zahtjev.json');
         });
         button(actions,'Opozovi zahtjev',()=>{if(revoke())open(0);else stale();});
       }
     }
     steps();button(controls,'Pregledaj tijek rada',()=>replay11(d));
   }catch(e){
     if(!live(id))return;
     const drawing=e.message==='slika'||e.message==='hidden';
     blank('Puna kopija nije spremna',e.message==='size'?'Kopija prelazi 48 MB. Odaberi pojedine faze.':drawing?'Kopija nije pripremljena: jedan se crtež ne da pripremiti za izvoz.':'Otisak nije dostupan. Provjeri podršku preglednika za SHA-256.');
     // The screen without a copy has no checkbox, so the way back from the choice is a button.
     if(drawing&&(choice?.trim||pending()?.trim===true))button(controls,'Nastavi bez izostavljanja',()=>open(3,{data:!!choice?.data,trim:false}),true);
   }
 }
 open(0);
}
