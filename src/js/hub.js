'use strict';
$('board7').onclick=()=>boardOpen();
$('zvuk').onclick=()=>zvuk13();
function hubNav(root,current){
 const nav=el('nav','',root,'hubNav');
 for(const [name,fn] of [['Projekti',()=>home11()],['Studiji',studios],['Platno',()=>{close();boardOpen();}],['Obrana',()=>defenseMenu8()],['Mentorstvo',()=>mentorIntro9()],['Portfelj',portfolio],['Predlošci',templates],['Connect',connectMenu]]){
   const b=btn(name,()=>fn(),'hubTab',nav);b.setAttribute('aria-pressed',String(name===current));
 }
}
function recordUndo7(kind,s){
 if(doc===sample)return;
 doc.audit??=[];doc.audit.push({at:Date.now(),kind,s});
}
function plain7(d){return Versions.bodyText(d.body);}
async function images7(d,max=930){
 const rows=[];
 if(d.board?.length){await warmBoard(d.board);rows.push(boardShot(d.board,max));}
 for(const n of Papers.ids(d)){const strokes=Papers.strokes(d,n);if(strokes.length)rows.push(sketchCanvas(strokes,0,max));}
 return rows;
}
function still7(parent,cv){const frame=el('span','',parent,'still7');frame.appendChild(cv);return frame;}
function thumb7(parent,d){
 const v=el('span','',parent,'still7 mini7');
 if(d.board?.length)warmBoard(d.board,true).then(()=>{if(v.isConnected)v.appendChild(boardShot(d.board,340));});
 else if(d.strokes.length){
   // Veliki rad: pregled crta svaki n-ti potez (najviše 200), da uvoz ne blokira sučelje.
   const all=Papers.strokes(d,Papers.firstWithInk(d)),step=Math.ceil(all.length/200);
   v.appendChild(sketchCanvas(step>1?all.filter((_,i)=>i%step===0):all,0,340));
 }
 else v.replaceChildren(iconEl('file'));
}
function esc7(s){return String(s||'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[x]);}
// Omotnica svakog izvezenog HTML-a: lang, meta (charset, viewport, referrer), CSP bez mreže i skripti
// (samo slike iz data: i umetnuti stilovi). P-004. Izvozi sa skriptom (curate10) imaju vlastitu CSP.
function exportHtml12(title,css,body){
 return '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:; base-uri \'none\'; form-action \'none\'"><meta name="referrer" content="no-referrer"><title>'+esc7(title)+'</title><style>'+css+'</style></head><body>'+body+'</body></html>';
}
function portfolioHtml(rows){
 const sections=[];
 for(const {publicTitle,text,images} of rows){
   if(!text&&!images.length)continue;
   sections.push('<section><h2>'+esc7(publicTitle)+'</h2>'+(text?'<p>'+esc7(text)+'</p>':'')+images.map(src=>'<img alt="Prikaz rada" src="'+esc7(src)+'">').join('')+'</section>');
 }
 return exportHtml12('Portfelj · Ductura','body{background:#121314;color:#eee;margin:0 auto;width:min(88%,800px);font:18px/1.6 system-ui;padding:6vh 0}header{color:#dec18a;font-weight:600}h2{font:2em Georgia;overflow-wrap:anywhere}p{white-space:pre-wrap;overflow-wrap:anywhere}section{border-top:1px solid #fff3;margin-top:3em;break-after:page}img{max-width:100%;display:block;margin:20px auto;max-height:70vh}@media print{body{color:black;background:white}section{margin-top:0}}','<header>Ductura · Portfelj</header>'+sections.join(''));
}
function allNotes7(){
 const list=[...docs.values()].filter(d=>!d.trashed);
 if(doc!==sample&&!docs.has(doc.id)&&(doc.body||doc.strokes.length||doc.board?.length))list.unshift(doc);
 return list.sort((a,b)=>b.last-a.last);
}
function portfolio(){
 const box=modal('Moji radovi','portfolio');hubNav(box,'Portfelj');
 const picked=new Set(),top=el('div','',box,'row');
 const sub=el('small','',top);
 const group=el('div','',top,'proButtons10');
 const pack=btn('Za ispis',()=>curate([...picked]),'minor',group);
 const bundle=btn('Predstavi radove',()=>curate10([...picked]),'primary',group);
 function sync(){sub.textContent='Odabrano · '+picked.size;bundle.disabled=pack.disabled=!picked.size;}sync();
 const rows=allNotes7(),list=el('div','',box,'folioList');
 if(!rows.length){
   el('p','Radovi se pojavljuju ovdje nakon prve spremljene izmjene.',list);
   btn('Otvori primjer platna',()=>boardOpen(true),'primary',list);
 }
 for(const d of rows){
   const tile=el('section','',list,'folioCard');
   const b=btn('',()=>{close();if(doc!==d)useDoc(d);if(d.board?.length)boardOpen();},'folioOpen',tile);
   thumb7(b,d);const info=el('span','',b);el('strong',(d.preferred10?'★ ':'')+d.name,info);
   el('small',[fields[d.studio]?.title||'Bilježnica',d.project?.course,d.family?'Varijanta':'',noteSummary(d)].filter(Boolean).join(' · '),info);
   const actions=el('div','',tile,'row');
   const label=el('label','',actions);const check=el('input','',label);check.type='checkbox';check.setAttribute('aria-label','Uključi '+d.name);
   check.onchange=()=>{if(check.checked)picked.add(d);else picked.delete(d);sync();};el('span','Izvoz',label);
   if(Pro10.get(d.studio))btn('Studio',()=>openPro10(d.studio,d),'subbtn',actions);
   if(d.editions?.length)btn('Mentorstvo',()=>showMentor9(d),'subbtn',actions);
   btn('Obrana',()=>defenseMenu8(d),'subbtn',actions);
   btn('Stablo',()=>tree11(d),'subbtn',actions);btn('Tijek',()=>replay11(d),'subbtn',actions);
   btn('Varijanta',()=>branch7(d),'subbtn',actions);
   if(rows.length>2)btn('Usporedi tri',()=>triple10(d,rows),'subbtn',actions);
   btn('Usporedi',()=>compare7(d,rows),'subbtn',actions).disabled=rows.length<2;
 }
}
function branch7(d){
 const b=modal('Nova varijanta','branch');
 el('p','Izvornik ostaje u portfelju. U varijanti možeš mijenjati tekst, skice i platno.',b);
 const title=el('input');title.type='text';title.value=uniqueTitle(d.name+' · varijanta');title.maxLength=60;title.setAttribute('aria-label','Naziv varijante');
 btn('Otvori varijantu',async()=>{
   if(!title.value.trim())return;
   const copy=Object.assign(newDoc(false),structuredClone(payload(d)),{family:d.family||d.id,name:uniqueTitle(title.value.trim())});
   setParent11(copy,d);
   await Media.load(copy);if(!b.isConnected)return;
   if(!docs.has(d.id))storeDoc(d);
   close();useDoc(copy);storeDoc();if(copy.board?.length)boardOpen();
 });
 btn('Natrag',portfolio,'minor');
}
async function compare7(d,rows){
 const box=modal('Usporedi radove','comparison');
 const wrap=el('div','',box,'two7'),other=rows.filter(q=>q!==d).sort((a,b)=>Number((b.family||b.id)===(d.family||d.id))-Number((a.family||a.id)===(d.family||d.id)));
 if(rows.length>2)btn('Usporedi tri varijante',()=>triple10(d,rows),'minor',box);
 const left=el('strong',d.name,wrap),right=el('select','',wrap);right.setAttribute('aria-label','Drugi rad');
 for(const [i,row] of other.entries()){const o=el('option',row.name,right);o.value=i;}
 const view=el('div','',box,'two7 twins7');
 async function renderPair(){
   view.replaceChildren();
   for(const q of [d,other[+right.value]]){
     const col=el('div','',view);
     el('small',noteSummary(q),col);
     for(const cv of await images7(q))still7(col,cv);
     el('p',plain7(q),col);
   }
 }
 right.onchange=renderPair;btn('Natrag u portfelj',portfolio,'minor',box);await renderPair();
}
async function curate(rows){
 const b=modal('Pregled za izvoz','curate');
 el('p','Označi tekst i slike za ispis ili spremanje u PDF. U HTML ulaze samo označeni dijelovi s javnim naslovima. Provjeri sadrže li osobne podatke.',b);
 Pro10.remind(rows,b);
 const area=el('div','',b,'review7'),items=[];
 const active=()=>area.isConnected&&dialog.open&&dialog.dataset.page==='curate';
 const status=el('small','Pripremam pregled…',b);status.setAttribute('role','status');
 const choices=[];
 const update=()=>{
   const count=choices.filter(c=>c.checked).length;
   save.disabled=!count;
   status.textContent=choices.length?'Odabrano za izvoz · '+count+' od '+choices.length:'Nema teksta ni slika za ispis.';
 };
 function choice(label){
   const line=el('label','',area),c=el('input','',line);c.type='checkbox';
   el('span',label,line);choices.push(c);return c;
 }
 try{
   for(const [index,d] of rows.entries()){
     const text=plain7(d),canvases=await images7(d,1500);
     if(!active())return;
     el('h3',d.name,area);el('small','Privatni naziv · vidiš samo ti',area);
     if(!text&&!canvases.length){el('p','Nema teksta ni slika za ispis.',area);continue;}
     const fallback='Rad '+(index+1);
     const title=el('input','',el('label','Javni naslov',area,'deskLabel'));title.type='text';title.maxLength=90;title.placeholder=fallback;
     const includeText=text&&choice('Uključi tekst');
     if(text)el('p',text,area);
     const images=canvases.map((cv,i)=>{
       const check=choice('Uključi sliku '+(i+1));still7(area,cv);
       return {check,cv};
     });
     items.push({title,fallback,text,includeText,images});
   }
 }catch{
   if(active()){status.textContent='Priprema pregleda nije uspjela. Pokušaj s manjim odabirom.';btn('Odaberi ponovno',portfolio,'minor');}
   return;
 }
 if(!active())return;
 // Izvoz čita samo prikazane snimke, čak i ako se projekt u međuvremenu promijeni.
 const save=btn('Izvezi portfelj',()=>{
   if(!active()||!choices.some(c=>c.checked))return;
   try{
     const selected=items.map(({title,fallback,text,includeText,images})=>({
       publicTitle:title.value.trim()||fallback,
       text:includeText?.checked?text:'',
       images:images.filter(({check})=>check.checked).map(({cv})=>cv.toDataURL('image/png'))
     }));
     download(new Blob([portfolioHtml(selected)],{type:'text/html;charset=utf-8'}),'Portfelj.html');
   }catch{status.textContent='Izvoz nije uspio. Pokušaj s manjim odabirom.';}
 });
 for(const c of choices)c.onchange=update;
 update();
 btn('Odaberi ponovno',portfolio,'minor');
}
const classes7={tech:'Strojarstvo',arch:'Arhitektura',art:'Likovna akademija',circuit:'Elektrotehnika',beams:'Građevinarstvo',chem:'Kemija, farmacija i biotehnologija',music:'Glazbena akademija',graphic:'Grafički fakultet',math:'Matematika',code:'Računarstvo',cinema:'Filmska akademija',fashion:'Tekstilni dizajn',anatomy:'Medicina',economy:'Ekonomija',stats:'Psihologija i društvene znanosti',diagrams:'Socijalni rad, filozofija i lingvistika',forms:'Pravo, sestrinstvo, nastavnički studiji i socijalni rad',calc:'Svi studiji'};
function suggest7(text){
 const plain=Versions.fold(text);
 const groups={code:/program|python|algorit|racunar/,arch:/tlocrt|arhitekt|zgrad/,beams:/\bstatik|nosac|resetk|(otporn|cvrst).* materijal|gradevin/,chem:/kemij|molekul|titraci|farmac|biotehnol/,circuit:/struj|elekt|otporn/,art:/boj[ae]|slikar|kipar|likovn/,music:/notn|glazb|melod|skladb/,graphic:/tipograf|plakat|graficki/,math:/funkcij|matemati|geomet|parabol/,cinema:/animacij|film|kadar/,fashion:/modn|tekstil|kroj/,anatomy:/medicin|anatom/,economy:/ekonom|trosk|financ|rashod/,stats:/statisti|psiholog|sociolog|anket/,calc:/tablic|proracun|izracun/,diagrams:/genogram|ekomap|socijaln\w* rad|lingvist|sintak|argument|filozof/,forms:/\bprav(o|a|u|om|osud\w*|n[aeiou]\w*)\b|tuzb|sestrins|zdravstven\w* njeg|priprem\w* za sat|nastavni sat|socijaln\w* rad/,tech:/tehnick|stroj|koti|nacrt/};
 return Object.keys(groups).find(k=>groups[k].test(plain))||'';
}
function templates(preset=null){
 const area=modal('Predložak zadatka','templates');hubNav(area,'Predlošci');
 el('small','Predložak možeš ispuniti za sebe ili ga kao nastavnik poslati studentima. U njemu nema studentskih bilježaka.',area);
 const form=el('div','',area,'templateGrid');
 const item=(label,name,options,max=90)=>{
   const l=el('label',label,form,'deskLabel');
   const control=el(options?'select':name==='brief'?'textarea':'input','',l);
   if(options)for(const [id,title] of Object.entries(options)){const o=el('option',title,control);o.value=id;}
   else{if(name!=='brief')control.type='text';control.maxLength=max;}
   if(preset?.[name])control.value=String(preset[name]).slice(0,max);
   return control;
 };
 const field=item('Područje','area',classes7),course=item('Kolegij','course'),type=item('Vrsta zadatka','type',{study:'Vježba',project:'Projekt',final:'Završni rad',thesis:'Diplomski rad'}),mode=item('Studio','mode',Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.title])));
 const title=item('Naslov','title',null,60),brief=item('Uputa za rad','brief',null,1100);
 course.placeholder='Npr. Osnove programiranja';brief.placeholder='Dodaj uputu i očekivani rezultat…';
 const update=()=>{mode.value=suggest7(course.value+' '+title.value)||field.value;};
 const kind=item('Radni prostor','workspace',{studio:'Specijalizirani alati',board:'Platno',both:'Tekst i skica'});
 type.onchange=()=>{kind.value=['thesis','final'].includes(type.value)?'both':type.value==='project'?'board':'studio';};
 field.onchange=()=>{mode.value=field.value;};course.oninput=title.oninput=update;
 const get=()=>({workspace:kind.value,area:field.value,course:course.value.trim(),type:type.value,mode:mode.value,title:title.value.trim()||fields[mode.value].title,brief:brief.value.trim()});
 const group=el('div','',area,'projectActions');
 btn('Otvori zadatak',()=>{
   const p=get(),d=studioSheet(p.mode);d.name=uniqueTitle(p.title);d.project=p;
   close();useDoc(d,'ink');storeDoc();if(p.brief)assignment7();else assigned10(d);
 },'primary',group);
 btn('Izvezi predložak',()=>download(new Blob([JSON.stringify({format:'ductura-template-1',data:get()})],{type:'application/json'}),'Predlozak.json'),'minor',group);
 const input=el('input','',group);input.type='file';input.accept='.json';input.hidden=true;
 input.onchange=async()=>{try{const f=input.files[0];if(!f||f.size>30000)throw Error();const v=JSON.parse(await f.text());if(v.format!=='ductura-template-1'||!Object.hasOwn(fields,v.data.mode)||!Object.hasOwn(classes7,v.data.area))throw Error();templates(v.data);}catch{el('p','Odaberi ispravan predložak zadatka.',area);}};
 btn('Uvezi predložak',()=>input.click(),'minor',group);
}
function assignment7(){
 const p=doc.project;if(!p)return;
 modal(doc.name,'assignment');
 el('small',[classes7[p.area],p.course].filter(Boolean).join(' · '));el('p',p.brief||'Zadatak bez dodatne upute.');
 btn('Nastavi u studiju',()=>{close();assigned10(doc);});
}
