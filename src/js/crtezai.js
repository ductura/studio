'use strict';
// Crtež uz AI alat, sučelje (P-091, skupina 'crtezi'). Studio složi upit, student ga sam odnese u svoj alat i zalijepi odgovor.
// Nema mrežnog poziva, prijave ni ključa. Iz odgovora nastaju obični elementi platna, ili shema u postojećem studiju, s oznakom „navedeno: iz AI alata”.
const AiCrtez=(()=>{
 const KEY='studio13.aicrtez';
 const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&typeof v==='object'?v:{};}catch{return {};}};
 const save=v=>{try{if(v)localStorage.setItem(KEY,JSON.stringify(v));else localStorage.removeItem(KEY);}catch{}};
 // Događaji umetanja: isti batch (jedno poništavanje), oznaka na svakom elementu, upit na prvom.
 function events(rows,ai,x,y,batch,at){
   return rows.map(({id,item},i)=>{
     const p={...item,x:item.x+x,y:item.y+y,ai:{id:ai.id,tool:ai.tool,at:ai.at,...(i?{}:{prompt:ai.prompt,...(ai.title?{title:ai.title}:{})})}};
     if(p.link)p.link={...p.link,a:move(p.link.a,x,y),b:move(p.link.b,x,y)};
     return {id,op:'add',at,batch,item:p};
   });
 }
 const move=(q,x,y)=>[q[0]+x,q[1]+y,...q.slice(2)];
 function outline({kind,nodes,edges}){
   const name=new Map(nodes.map(n=>[n.id,n.text]));
   if(kind==='vremenska-crta')return nodes.map(n=>n.time+': '+n.text);
   if(kind==='dijagram-toka')return [...nodes.map(n=>({pocetak:'Početak',kraj:'Kraj',korak:'Korak',odluka:'Odluka',podatak:'Podatak'})[n.shape]+': '+n.text),...edges.map(e=>'Veza: '+name.get(e.from)+' prema '+name.get(e.to)+(e.text?' ('+e.text+')':''))];
   return nodes.map(n=>n.text+(n.parent===null?'':' (pripada pod: '+name.get(n.parent)+')'));
 }
 return {load,save,events,outline};
})();
let aiPlatno=null;
function aiMjera(text,size){aiPlatno??=document.createElement('canvas').getContext('2d');aiPlatno.font=size+'px Georgia, serif';return aiPlatno.measureText(text).width;}
async function aiKopiraj(field,status,done){
 try{await navigator.clipboard.writeText(field.value);status.textContent=done;}
 catch{field.focus();field.select();status.textContent='Preglednik ne dopušta kopiranje. Tekst je označen: kopiraj ga sam.';}
}
function aiCrtez(d=doc){
 if(d===sample)useDoc(d=newDoc(false),'both');
 const box=modal('Crtež uz AI alat','aicrtez'),memo=AiCrtez.load(),K=CrtezZapis.KINDS;
 let kind=Object.hasOwn(K,memo.kind)?memo.kind:'dijagram-toka',sent=typeof memo.sent==='string'?memo.sent:'',result=null,turn=0;
 el('p','Opiši crtež, odnesi upit u AI alat koji već koristiš i ovdje zalijepi njegov odgovor. Studio ne šalje ništa: upit kopiraš sam. Ono što zalijepiš u drugi alat dobiva pružatelj tog alata, pa ne upisuj osobne podatke.',box);
 el('small',d.project?'Zadatak otvoren u Studiju ne nosi pravilo o AI alatima. Prije nastavka provjeri u Ducturi ili kod nastavnika što je dopušteno.':'Ako crtaš za zadatak, najprije provjeri što on dopušta. Oznaka „navedeno: iz AI alata” uvijek ostaje uz crtež.',box);
 const step=(n,title)=>{const s=el('section','',box,'aiStep'),h=el('h3',n+'. '+title,s);h.id='aiKorak'+n;s.setAttribute('aria-labelledby',h.id);return s;};
 const one=step(1,'Opiši crtež'),two=step(2,'Kopiraj upit u svoj AI alat'),three=step(3,'Zalijepi odgovor');
 const field=(label,parent,tag='textarea')=>{const l=el('label','',parent,'aiField');el('span',label,l);return el(tag,'',l);};

 const kinds=el('div','',one,'aiKinds'),keys={};kinds.setAttribute('role','group');kinds.setAttribute('aria-label','Vrsta crteža');
 for(const [id,k] of Object.entries(K))keys[id]=btn(k.name,()=>{if(kind===id)return;kind=id;sent='';refresh();},'',kinds);
 const text=field('Što crtež treba prikazati',one);text.maxLength=CrtezZapis.MAX.desc;text.value=typeof memo.text==='string'?memo.text.slice(0,CrtezZapis.MAX.desc):'';
 const ask=field('Upit koji je složio Studio',two);ask.readOnly=true;
 const copy=btn('Kopiraj upit',()=>{sent=ask.value;keep();aiKopiraj(ask,told,'Upit je kopiran. Zalijepi ga u svoj AI alat, a zatim kopiraj cijeli odgovor.');},'primary',two);
 const told=el('small','',two);told.setAttribute('role','status');
 const tool=field('Naziv alata koji si koristio',three,'input');tool.type='text';tool.maxLength=CrtezZapis.MAX.tool;tool.placeholder='npr. ChatGPT ili Claude';tool.autocomplete='off';tool.value=typeof memo.tool==='string'?memo.tool:'';
 const missing=el('small','',tool.parentElement,'aiError');missing.id='aiBezNaziva';missing.setAttribute('role','alert');
 const answer=field('Odgovor AI alata',three);answer.spellcheck=false;answer.placeholder='Zalijepi cijeli odgovor.';answer.value=typeof memo.answer==='string'?memo.answer:'';
 btn('Provjeri i prikaži',check,'primary',three);
 const view=el('div','',three,'aiView');view.tabIndex=-1;view.setAttribute('aria-live','polite');

 const uid=()=>crypto.randomUUID?.()||String(Math.random());
 const keep=()=>AiCrtez.save({kind,text:text.value,tool:tool.value,sent,...(answer.value.length<=CrtezZapis.MAX.input?{answer:answer.value}:{})});
 function refresh(){
   for(const [id,b] of Object.entries(keys))b.setAttribute('aria-pressed',String(id===kind));
   text.placeholder=K[kind].hint;ask.value=CrtezZapis.prompt(kind,text.value);copy.disabled=!text.value.trim();
   told.textContent=copy.disabled?'Najprije upiši opis.':'';clear();keep();
 }
 function clear(){result=null;turn++;view.replaceChildren();missing.textContent='';tool.removeAttribute('aria-invalid');tool.removeAttribute('aria-describedby');}
 text.oninput=refresh;tool.oninput=()=>{clear();keep();};answer.oninput=()=>{clear();keep();};
 // Neočekivana pogreška ne smije ostati bez odgovora na dodir.
 async function check(){
   try{await review();}
   catch(e){console.error(e);clear();el('p','Ovaj odgovor Studio nije uspio obraditi. Zatraži od alata novi zapis i pokušaj ponovno. Ništa nije umetnuto.',view,'aiError');view.focus();}
 }
 async function review(){
   clear();const name=CrtezZapis.tool(tool.value);
   if(!name){missing.textContent='Upiši naziv alata koji si koristio. Naziv je tvoja izjava i ostaje zapisan uz crtež.';tool.setAttribute('aria-invalid','true');tool.setAttribute('aria-describedby',missing.id);tool.focus({preventScroll:true});tool.parentElement.scrollIntoView({block:'center'});return;}
   const r=CrtezZapis.read(answer.value,kind);
   if(!r.ok)return refuse(r);
   if(K[kind].studio)return scheme(r.drawing,name);
   const rows=CrtezRaspored.items(r.drawing,aiMjera,uid),at=Date.now();
   result={rows,ai:{id:uid(),tool:name,at,prompt:(sent||ask.value).slice(0,12000),title:r.drawing.title}};
   const list=AiCrtez.events(rows,result.ai,0,0,'',at),shot=boardShot(list,1500);
   el('strong','Pregled prije umetanja',view);
   const frame=el('div','',view,'aiShot');shot.setAttribute('role','img');shot.setAttribute('aria-label',K[kind].name+(r.drawing.title?': '+r.drawing.title:'')+'. Sadržaj je u popisu ispod.');frame.append(shot);
   const more=el('details','',view);el('summary','Crtež kao popis ('+r.drawing.nodes.length+')',more);const ul=el('ul','',more);for(const t of AiCrtez.outline(r.drawing))el('li',t,ul);
   if(kind==='vremenska-crta')el('small','Razmaci na crti ne prikazuju trajanje.',view);
   el('small','Provjeri sadržaj: Studio provjerava samo zapis, ne i točnost. Uz crtež ostaju naziv alata, upit i vrijeme.',view);
   btn('Umetni na platno',insert,'primary',view);view.focus();
 }
 function refuse({errors,fix:wrong=errors,limit,outside,value,unknown,studio}){
   el('strong',limit&&!studio?'Studio ovo ne podržava':'Odgovor se ne može pretvoriti u crtež',view,'aiError');
   const list=el('ul','',view);for(const e of errors)el('li',e,list);
   // Studio se spominje za ručno crtanje samo kad takvu shemu doista može složiti; inače preostaje platno.
   if(outside)el('p',studio?'Shemu možeš nacrtati ručno, u studiju Statika nosača ili na platnu.':
     // Uz pogreške zapisa rečenica o rasponu mora reći na koji se redak odnosi.
     (value&&!limit?value.join(', ')+': ako':'Ako')+' je tako u zadatku, Studio to ne podržava. Ako nije, alat je krivo pročitao '+(value?'vrijednost':'zadatak')+'. Shemu možeš nacrtati ručno na platnu.',view);
   else if(unknown&&K[kind].studio)el('p','Ako u popisu dopuštenih nema onoga što zadatak traži, Studio to ne podržava, a shemu možeš nacrtati ručno na platnu.',view);
   if(wrong.length&&answer.value.trim()){
     const fix=field('Ispravak koji možeš poslati istom alatu',view);fix.readOnly=true;fix.value=CrtezZapis.correction(kind,wrong);
     const note=el('small','');note.remove();
     btn('Kopiraj ispravak',()=>{const next=(sent||ask.value)+'\n\n---\n\n'+fix.value;if(next.length<=12000)sent=next;keep();aiKopiraj(fix,note,'Ispravak je kopiran. Pošalji ga u isti razgovor pa zalijepi novi odgovor.');},'primary',view);
     note.setAttribute('role','status');view.append(note);
   }
   view.focus();
 }
 // Električna shema i nosač: stanje postojećeg studija, provjereno njegovim proračunom. Slaganje se prekida čim se unos promijeni.
 async function scheme(drawing,name){
   const mine=turn,key=K[kind].studio,live=()=>mine===turn&&box.isConnected;
   el('p','Slažem i provjeravam shemu…',view).setAttribute('role','status');
   try{await Ucitavanje.studio(key);}
   catch{if(live()){clear();el('p','Studio '+name10(key)+' nije učitan. Provjeri vezu i pokušaj ponovno. Ništa nije umetnuto.',view,'aiError');view.focus();}return;}
   if(!live())return;
   const api=Pro10.get(key),r=key==='circuit'?await CrtezStudio.circuit(drawing,api,{pause:()=>new Promise(done=>setTimeout(()=>done(live()),0))}):CrtezStudio.beam(drawing,api,{solve:Nosaci.solve,PRESETS:NosaciPostupak.PRESETS});
   if(!r||!live())return;
   view.replaceChildren();if(r.errors)return refuse(r);
   const ai={id:uid(),tool:name,at:Date.now(),prompt:(sent||ask.value).slice(0,12000),...(drawing.title?{title:drawing.title}:{})};
   Pro10.sign(r.state,[ai]);result={state:r.state,ai};
   el('strong','Pregled prije umetanja',view);
   const frame=el('div','',view,'aiShot'),shot=canvas10(key,r.state,1500);shot.setAttribute('role','img');shot.setAttribute('aria-label',K[kind].name+(drawing.title?': '+drawing.title:'')+'. Sadržaj je u popisu ispod.');frame.append(shot);
   if(!r.clean)el('p','Neki se vodiči ili natpisi preklapaju. Spojevi su ispravni, ali elemente u studiju razmakni sam.',view,'aiError');
   const part=(title,rows)=>{const more=el('details','',view);more.open=true;el('summary',title,more);const ul=el('ul','',more);for(const t of rows)el('li',t,ul);};
   part('Što je pročitano iz odgovora',r.list);part('Izračun studija',r.results);
   for(const t of r.notes)el('small',t,view);
   el('small','Usporedi vrijednosti i spojeve sa zadatkom: Studio računa ono što piše u odgovoru, a ne zna je li to tvoj zadatak. Uz crtež ostaju naziv alata, upit i vrijeme.',view);
   btn('Otvori u studiju '+name10(key),place,'primary',view);view.focus();
 }
 // Shema ide na novi list istog rada; ostali listovi ostaju kakvi jesu.
 function place(){
   if(!result?.state||!box.isConnected||d!==doc)return;
   const {state,ai}=result;result=null;ai.at=Date.now();
   // Opis i odgovor brišu se tek kad studio prihvati shemu i zapiše prvi korak.
   const before=d.strokes.length;
   openPro10(K[kind].studio,d,state,'',[ai]);
   if(d.strokes.length>before)AiCrtez.save({kind,tool:tool.value,text:'',sent:''});
   else{result={state,ai};toast('Shema nije otvorena. Opis i odgovor su sačuvani.');}
 }
 async function insert(){
   if(!result||!box.isConnected||d!==doc||Kartice13.refuse(d))return;
   const log=d.board||[],live=Board.visible(log),{rows,ai}=result;ai.at=Date.now();
   const own=Board.bounds(new Map(rows.map(r=>[r.id,r.item]))),b=Board.bounds(live),x=live.size?b.x+b.w/2+80+own.w/2:0,y=live.size?b.y:0;
   const list=AiCrtez.events(rows,ai,x,y,'ai-'+ai.id,ai.at);
   // Odgovor ostaje u polju i kad umetanje ne uspije, pa se ništa ne gubi.
   try{Board.check(list);}
   catch(e){console.error(e);clear();el('p','Crtež se ne može umetnuti na platno. Ništa nije umetnuto, a odgovor je ostao u polju. Zatraži od alata novi zapis i pokušaj ponovno.',view,'aiError');view.focus();return;}
   if(log.length+list.length>50000||new Blob([JSON.stringify(payload(d)),JSON.stringify(list)]).size>43000000){toast('Platno je preveliko za novi crtež.');return;}
   result=null;d.board=log;log.push(...list);storeDoc(d);AiCrtez.save({kind,tool:tool.value,text:'',sent:''});
   await boardOpen();toast('Crtež je na platnu. Svaki element možeš pomaknuti, ispraviti ili ukloniti.',true);
 }
 refresh();
}
// Ploča na platnu: što je student naveo o crtežu i što se s oznakom događa.
function aiPodrijetlo(panel,origins,remove,note=''){
 for(const o of origins){
   const row=el('section','',panel,'aiOrigin');
   el('strong',o.title||'Crtež bez naslova',row);
   el('p','navedeno: iz AI alata\nAlat: '+o.tool+'\nVrijeme: '+new Date(o.at).toLocaleString('hr-HR'),row);
   const more=el('details','',row);el('summary','Upit koji je složio Studio',more);el('pre',o.prompt||'Upit nije sačuvan u ovom zapisu.',more);
   if(remove)btn('Ukloni cijeli crtež',()=>remove(o.id),'minor',row);
 }
 el('small',note||'Ovo je izjava studenta. Studio ne vidi razgovor i ne može potvrditi koji je alat korišten. Oznaka ostaje uz svaki element i nakon izmjena. Ako sve ukloniš i nacrtaš ponovno, novi elementi nemaju oznaku, a umetanje i uklanjanje ostaju u povijesti platna na uređaju.',panel);
}
if(typeof module!=='undefined')module.exports=AiCrtez;
