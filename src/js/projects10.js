'use strict';
// P-017: setParent11 stays in the shell (copies are made synchronously in shelf, hub, board); tree11.js is loaded on demand.
// The parent and its selected moment remain local. Public presentations
// deliberately use rendered slides and never traverse these references.
function setParent11(copy,source,point=Date.now(),label='Cijeli rad'){
 if(!copy||!source?.id||copy===source||copy.id===source.id)return copy;
 copy.family=source.family||source.id;
 for(const field of ['course11','folder11','tags13','exampleOrigin11'])if(source[field]!==undefined&&copy[field]===undefined)copy[field]=source[field];
 const now=Date.now();
 copy.lineage11={parent:source.id,at:now,point:Number.isFinite(point)?Math.min(8.64e15,Math.max(0,Math.round(point))):now,label:String(label||'Cijeli rad').slice(0,80)};
 delete copy.preferred10;
 return copy;
}
const name10=key=>Studiji.has(key)?Studiji.name(key):fields[key]?.title||key;
function assigned10(d){
 if(d.project?.workspace==='board')return boardOpen();
 if(d.project?.workspace==='both')return changeView('both');
 if(Pro10.get(d.studio))return openPro10(d.studio,d);
}
function triple10(d,rows){
 const box=modal('Tri varijante','tri10'),columns=el('div','',box,'tri10');
 const rest=rows.filter(s=>s!==d).sort((a,b)=>Number((b.family||b.id)===(d.family||d.id))-Number((a.family||a.id)===(d.family||d.id)));
 const choices=[d,...rest],selected=choices.slice(0,3),refresh=[];
 for(let k=0;k<3;k++){
   const col=el('div','',columns,'triCol10');
   const sel=el('select','',col);sel.setAttribute('aria-label','Varijanta '+(k+1));
   for(const [i,s] of choices.entries())el('option',s.name,sel).value=i;
   const content=el('div','',col,'triInside10'),actions=el('div','',col,'proButtons10');
   btn('Otvori',()=>{const p=selected[k];close();useDoc(p);if(p.board?.length)boardOpen();},'',actions);
   const prefer=btn('Odaberi',()=>{if(Kartice13.refuse(...selected))return;const f=selected[k];for(const s of selected){s.preferred10=s===f;storeDoc(s,false);}refresh.forEach(fn=>fn());},'',actions);
   let turn=0;
   refresh.push(async()=>{
     const step=++turn,p=selected[k];sel.value=choices.indexOf(p);content.replaceChildren();
     prefer.textContent=p.preferred10?'Odabrano':'Odaberi';prefer.setAttribute('aria-pressed',String(!!p.preferred10));
     const images=await images7(p,910);if(step!==turn||!content.isConnected)return;
     for(const image of images)still7(content,image);
     el('p',plain7(p),content);el('small',noteSummary(p),content);
   });
   sel.onchange=()=>{const pick=choices[+sel.value],found=selected.indexOf(pick);if(found>=0)selected[found]=selected[k];selected[k]=pick;refresh.forEach(fn=>fn());};
 }
 refresh.forEach(fn=>fn());
 el('small','Odabir u portfelju ostavlja zasebnu povijest svakog rada.',box);
 btn('Natrag u portfelj',portfolio,'minor',box);
}
function roadmap10(){
 const area=modal('Vodič kroz Studio','plan10');
 el('small','Što sve možeš raditi u Studiju. Sve ostaje na tvom uređaju.',area);
 const list=el('div','',area,'road10');
 const row=(group,title,copy,actions)=>{
   const card=el('section','',list);el('small',group,card);el('h3',title,card);el('p',copy,card);
   const buttons=el('div','',card,'proButtons10');
   for(const [name,fn] of actions)btn(name,fn,'',buttons);
 };
 row('Crtanje','Beskonačno platno','Prstima pomakni i povećaj prikaz. Rotiraj i spoji tekst, rukopis, fotografije, formule i modele.',[['Otvori platno',()=>boardOpen(true)]]);
 row('Povijest','Reprodukcija i varijante','Istraži zapise pojedinog objekta, četiri trake, brisanje, poništavanje, oznake i usporedbu. U portfelju usporedi tri varijante.',[['Tragovi',()=>boardOpen(true,true)],['Portfelj',portfolio]]);
 for(const [group,title,keys] of [['Studiji','Specijalizirani alati',['tech','arch','art','circuit','beams','music','graphic']],['Studiji','Dodatni studiji',['math','code','cinema','fashion','anatomy','economy','stats','diagrams','forms','calc']]]){
   row(group,title,'Otvori ogledni projekt, promijeni parametre i reproduciraj promjene.',keys.map(key=>[name10(key),()=>startPro10(key)]));
 }
 row('Fakultet','Dorada uz komentar','Na izvornoj fazi dodaj oznake, promijeni tekst i spremi novo izdanje. Potezi ostaju u privatnoj povijesti.',[['Isprobaj doradu',example10],['Mentorstvo',mentorIntro9.bind(null,doc)]]);
 row('Projekti','Projekti i reprodukcija','Istraži kako su povezani skica, 3D model, komentar i varijante iste kuće.',[['Projekti',()=>home11()],['Reprodukcija',()=>Ucitavanje.treba('studiji','obrana').then(()=>replay11(house11()))],['Stablo',()=>Ucitavanje.treba('studiji','obrana').then(()=>tree11(house11()))]]);
 row('Privatnost','Privatnost, uređaji i portfelj','Privatni rad, rezultat, izbor faza ili puna reprodukcija uz razmjenu suglasnosti. Lokalni otisci i priprema vremenskog žiga. Identitet sudionika nije potvrđen.',[['Pristup',privacy7],['Moji uređaji',deviceMenu],['Provjera',integrity7]]);
 row('Fakultet','Predlošci za kolegije','Nastavnik može izabrati studio, vrstu zadatka i početni radni prostor. Student može preuzeti predložak i prilagoditi ga.',[['Predlošci',()=>templates()]]);
 row('Ductura','Ductura Connect','Uvezi evidenciju odabranih datoteka iz vanjskih programa. Praćenje bilježi spremljene verzije i ne vidi naredbe drugih programa.',[['Vanjski projekti',()=>bridge10()],['Uvoz u rad',handoff7]]);
 btn('Natrag na studije',studios,'minor',area);
}
