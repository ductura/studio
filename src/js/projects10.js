'use strict';
const studioCopy10={
 tech:'Sklop, presjeci i tolerancije',arch:'Etaže, oprema i obilazak prostora',art:'Pigmenti, teksture i slojevi',
 graphic:'Vektori, logotipi i prijelom',music:'Klavijatura i snimanje izvedbe',circuit:'Slaganje i simulacija DC kruga',
 math:'Rukopis, grafovi i konstrukcije',code:'Datoteke i povijest koda',cinema:'Kadrovi, trajanje i montaža',fashion:'Krojevi, tkanine i kolekcije',
 anatomy:'Ilustracije i oznake struktura',economy:'Troškovi, prihodi i scenariji'
};
const names10={tech:'Strojarstvo',arch:'Arhitektura',art:'Likovna umjetnost',anatomy:'Medicina'};
const name10=key=>names10[key]||fields[key]?.title||key;
function assigned10(d){
 if(d.project?.workspace==='board')return boardOpen();
 if(d.project?.workspace==='both')return changeView('both');
 if(Pro10.get(d.studio))return openPro10(d.studio,d);
 if(Media.fields.includes(d.studio))openDesk();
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
   const prefer=btn('Odaberi',()=>{const f=selected[k];for(const s of selected){s.preferred10=s===f;storeDoc(s,false);}refresh.forEach(fn=>fn());},'',actions);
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
 const area=modal('Plan razvoja Studija','plan10');
 el('small','Radni prototip V11 · Funkcije iz više razvojnih faza dostupne su u istom izdanju.',area);
 const list=el('div','',area,'road10');
 const row=(v,title,copy,actions)=>{
   const card=el('section','',list);el('small',v,card);el('h3',title,card);el('p',copy,card);
   const group=el('div','',card,'proButtons10');
   for(const [name,fn] of actions)btn(name,fn,'',group);
 };
 row('V7','Beskonačno platno','Prstima pomakni i povećaj prikaz. Rotiraj i spoji tekst, rukopis, fotografije, formule i modele.',[['Otvori platno',()=>boardOpen(true)]]);
 row('V8','Reprodukcija i varijante','Istraži zapise pojedinog objekta, četiri trake, brisanje, poništavanje, oznake i usporedbu. U portfelju usporedi tri varijante.',[['Tragovi',()=>boardOpen(true,true)],['Portfelj',portfolio]]);
 for(const [v,title,keys] of [['V9','Specijalizirani alati',['tech','arch','art','circuit','music','graphic']],['V10','Šest dodatnih studija',['math','code','cinema','fashion','anatomy','economy']]]){
   row(v,title,'Otvori ogledni projekt, promijeni parametre i reproduciraj promjene.',keys.map(key=>[name10(key),()=>startPro10(key)]));
 }
 row('V10','Dorada uz komentar','Na izvornoj fazi dodaj oznake, promijeni tekst i spremi novo izdanje. Potezi ostaju u privatnoj povijesti.',[['Isprobaj doradu',example10],['Mentorstvo',mentorIntro9.bind(null,doc)]]);
 row('V11','Projekti i reprodukcija','Istraži kako su povezani skica, 3D model, mentorov komentar i varijante iste kuće.',[['Projekti',()=>home11()],['Reprodukcija',()=>replay11(house11())],['Stablo',()=>tree11(house11())]]);
 row('V11','Privatnost, uređaji i portfelj','Privatni rad, rezultat, izbor faza ili puna reprodukcija uz razmjenu suglasnosti. Lokalni otisci i priprema vremenskog žiga. Identitet sudionika nije potvrđen.',[['Pristup',privacy7],['Moji uređaji',deviceMenu],['Provjera',integrity7]]);
 row('V11','Predlošci za kolegije','Nastavnik može izabrati studio, vrstu zadatka i početni radni prostor. Student može preuzeti predložak i prilagoditi ga.',[['Predlošci',()=>templates()]]);
 row('V12','Ductura Connect','Uvezi evidenciju odabranih datoteka iz vanjskih programa. Izravna integracija u studentski editor pripremljena je zasebno. Praćenje bilježi spremljene verzije i ne vidi naredbe drugih programa.',[['Vanjski projekti',()=>bridge10()],['Uvoz u rad',handoff7]]);
 btn('Natrag na studije',studios,'minor',area);
 if(location.protocol!=='file:'&&!document.documentElement.hasAttribute('data-portable')){const archive=el('a','Arhiva prethodnih verzija',area,'versions9');archive.href='Ductura-Verzije.html';archive.target='_blank';archive.rel='noopener';}
}
