'use strict';
const specialistFields={
 circuit:{title:'Elektrotehnika',icon:'circuit',summary:'Strujni krug, izračun struje i primjer u C-u.',sample:'Dva otpornika',tools:[]},
 music:{title:'Glazba',icon:'music',summary:'Note, ritam, slušanje i izvoz u MIDI.',sample:'Mala etida',tools:[]},
 graphic:{title:'Grafički dizajn',icon:'graphic',summary:'Plakat, tipografija, paleta i vektorski izvoz.',sample:'Plima',tools:[]}
};
function specialExample(d,mode){
 if(typeof Labs!=='undefined'&&Labs.kinds.includes(mode))return Labs.demo(d,mode);
 const texts={
   circuit:['Dva otpornika','Spajam dva otpornika u seriju i promatram ukupnu struju.','Paralelni spoj','Uspoređujem struju pri istom naponu.','Promjena otpora','Smanjujem drugi otpor i vraćam serijski spoj.'],
   music:['Mala etida','Počinjem uzlaznim motivom koji se zaustavlja na višem tonu.','Odgovor','Druga fraza spušta se prema početku.','Završetak','Vraćam se na C. Posljednjem tonu ostavljam dva otkucaja.'],
   graphic:['Plima','Postavljam naslov festivala i provjeravam kontrast.','Ritam','Ponavljam krug u nekoliko veličina.','Završna inačica','Toplu paletu povezujem s motivom mora i zalaska sunca.']
 }[mode];
 d.studio=mode;d.name=specialistFields[mode].sample;
 let t=Date.now()-4000000;
 const set=(html,step=47)=>{d.edits.push(Draft.delta(d.body,html,t,'example'));d.body=html;t+=step;};
 const type=(tag,txt)=>{const prev=d.body;let partial='';for(const c of txt){partial+=c;set(prev+'<'+tag+'>'+partial+'</'+tag+'>');}};
 for(let i=0;i<3;i++){
   if(i)t+=1800000;
   type(i===0?'h1':'h2',texts[i*2]);type('p',texts[i*2+1]);
   const m=Media.defaults(mode);
   if(mode==='circuit'){m.parallel=i===1;if(i<2)m.b=470;}
   if(mode==='graphic'){m.theme=[3,2,0][i];m.shape=[0,2,1][i];m.font=[2,0,1][i];}
   if(mode==='music'){
     const first=[1,5,9][i],last=[4,8,16][i];
     for(let k=first;k<last;k++){d.strokes.push(Media.stamp({...m,seq:m.seq.slice(0,k)},t));t+=220;}
     m.seq=m.seq.slice(0,last);
   }
   d.strokes.push(Media.stamp(m,t));t+=340;
 }
 set(d.body+Draft.figure(1)+'<p><br></p>');return d;
}
function latestItem(source,n){return Papers.strokes(source,n).filter(s=>s.media).at(-1)?.media;}
function objectType(mode){return Media.fields.includes(mode)?mode:'model';}
const titleFor={circuit:'Strujni krug',music:'Notni zapis',graphic:'Uredi plakat',model:'3D model'};
const exportsFor={circuit:'Primjer u C-u',music:'MIDI',graphic:'SVG',model:'OBJ'};
for(const [k,f] of Object.entries(Labs.fields)){titleFor[k]=f.task;exportsFor[k]=k==='code'?'IPYNB':k==='economy'?'CSV':'PNG';}
function saveItem(m){
 if(Labs.kinds.includes(m.kind))return Labs.output(m);
 const out=(data,type,name)=>download(new Blob([data],{type}),name);
 if(m.kind==='music')out(Media.midi(m),'audio/midi','Ductura.mid');
 if(m.kind==='graphic')out(Media.poster(m),'image/svg+xml','Plakat.svg');
 if(m.kind==='model')out(Mesh.obj(Mesh.create(m)),'text/plain','Model.obj');
 if(m.kind==='circuit')out(Media.code(m),'text/plain;charset=utf-8','Krug.c');
}
let audioBus=null,voices=[],toneTimer=0,stopLabel=()=>{};
function silence(){
 clearTimeout(toneTimer);for(const v of voices){try{v.stop();}catch{}}
 voices=[];stopLabel();stopLabel=()=>{};
}
dialog.addEventListener('close',silence);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
function listen(m,b,report){
 if(toneTimer){silence();toneTimer=0;return;}
 if(!m.seq.length){report('Najprije dodaj notu.');return;}
 try{
   audioBus??=new (window.AudioContext||window.webkitAudioContext)();
   if(audioBus.state!=='running')audioBus.resume().catch(()=>report('Preglednik nije dopustio zvuk.'));
   const old=b.textContent;b.textContent='Zaustavi';stopLabel=()=>{b.textContent=old;toneTimer=0;};
   let now=audioBus.currentTime+.04,start=now;
   for(const [pitch,beats] of m.seq){
     const dt=60*beats/m.bpm;
     if(pitch!==-1)for(const degree of Media.chordNotes(m,pitch)){
       const osc=audioBus.createOscillator(),gain=audioBus.createGain();osc.type=['triangle','sine','sawtooth'][m.voice||0];osc.frequency.value=440*2**((Media.midiNumber(degree)-69)/12);
       gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime((m.voice===2?.06:.16)/(1+(m.chord||0)),now+.017);
       gain.gain.exponentialRampToValueAtTime(.0001,now+dt*.97);
       osc.connect(gain);gain.connect(audioBus.destination);osc.start(now);osc.stop(now+dt);voices.push(osc);
     }
     now+=dt;
   }
   toneTimer=setTimeout(silence,(now-start)*1000+120);
 }catch{silence();report('Reprodukcija zvuka nije dostupna u ovom pregledniku.');}
}
function modelFor(source,n){
 const mode=source.studio;
 const initial=Media.defaults('model');
 if(mode==='art')return {...initial,shape:'vase',size:57,depth:170,tilt:18};
 if(mode==='tech'&&n===1&&source.edits?.[0]?.kind==='example'&&Papers.strokes(source,n).length===46&&Papers.strokes(source,n).filter(s=>s.g==='circle').length===10)return {...initial,shape:'plate',depth:7,turn:-24,tilt:44};
 const from=Mesh.fromDrawing(Papers.strokes(source,n),mode==='arch');
 if(from)return {...initial,...from};
 if(mode==='arch')return {...initial,shape:'walls',depth:2700,tilt:48,walls:[[-3000,-1500,3000,-1500,105],[-3000,-1500,-3000,1500,105],[-3000,1500,3000,1500,105],[3000,1500,3000,-1500,105],[-500,-1500,-500,0,90],[-500,800,-500,1500,90]]};
 return initial;
}
function openDesk(){
 if(review||draft)return;
 const kind=objectType(doc.studio),existing=latestItem(doc,paperID);
 const initial=existing?.kind===kind?existing:kind==='model'?modelFor(doc,paperID):Media.defaults(kind);
 if((initial.walls?.length||0)>1200||(initial.polys?.length||0)>100){toast('Za 3D prikaz odaberi manji nacrt.');return;}
 let m=JSON.parse(JSON.stringify(initial));
 if(kind==='music'&&!existing)m.seq=[];
 const base=kind==='model'&&existing?.kind!=='model'&&Papers.strokes(doc,paperID).length>0;
 const box=modal(titleFor[kind],'desk');
 const left=el('div','',box,'previewCol');
 const holder=el('div','',left,'itemView');
 const canvas=el('canvas','',holder);const density=innerWidth<620?1:2;canvas.width=600*density;canvas.height=360*density;
 canvas.setAttribute('aria-label',titleFor[kind]+' · pregled');
 const context=canvas.getContext('2d');
 const form=el('div','',box,'deskForm');
 const statement=el('small','',left,'itemCaption');
 const info=el('small','',form,'deskAlert');
 const report=t=>{info.textContent=t;};
 const history=[];
 let preview=()=>{},sound=null;
 function paint(){
   context.setTransform(density,0,0,density,300*density,180*density);context.clearRect(-300,-180,600,360);Media.draw(context,m);preview();
   if(typeof Pristup13!=='undefined')Pristup13.opisi(canvas,kind,m,titleFor[kind]);
 }
 function record(){
   report('');if(kind==='music')silence();
   if(kind==='model')history.length=0;
   const copy=kind==='model'?{...m}:JSON.parse(JSON.stringify(m));
   history.push({media:copy,at:Date.now()});paint();
 }
 function select(label,key,pairs){
   const wrap=el('label',label,form,'deskLabel'),node=el('select','',wrap);
   for(const [val,txt] of pairs){const o=el('option',txt,node);o.value=String(val);o.selected=val===m[key];}
   node.onchange=()=>{m[key]=pairs[node.selectedIndex][0];record();};return node;
 }
 function number(label,key,min,max,step=1){
   const wrap=el('label',label,form,'deskLabel');
   const field=el('input','',wrap);field.type='number';field.min=min;field.max=max;field.step=step;field.value=m[key];field.inputMode='decimal';
   field.oninput=()=>{if(field.validity.valid&&field.value){m[key]=Number(field.value);paint();}};
   field.onchange=()=>{if(!field.value||!field.validity.valid)field.value=m[key];record();};
 }
 function range(label,key,min,max,unit=''){
   const wrap=el('label','',form,'deskLabel slideField');
   const row=el('span',label,wrap);const val=el('strong',m[key]+unit,row);
   const input=el('input','',wrap);input.type='range';input.min=min;input.max=max;input.value=m[key];input.setAttribute('aria-label',label);
   input.oninput=()=>{m[key]=+input.value;val.textContent=m[key]+unit;paint();};input.onchange=record;
   return ()=>{input.value=m[key];val.textContent=m[key]+unit;};
 }
 function textControl(label,key,limit){
   const wrap=el('label',label,form,'deskLabel');const input=el('input','',wrap);input.type='text';input.value=m[key];input.maxLength=limit;
   input.oninput=()=>{m[key]=input.value;paint();};input.onchange=record;
 }
 let cinemaFrame=0;
 function animate(b){
   if(cinemaFrame){cancelAnimationFrame(cinemaFrame);cinemaFrame=0;b.textContent='Pokreni film';paint();return;}
   const start=performance.now();b.textContent='Zaustavi';
   function frame(now){
     if(!dialog.open||!b.isConnected)return;
     let t=(now-start)/1000,i=0;
     while(i<m.shots.length&&t>=m.shots[i].time)t-=m.shots[i++].time;
     if(i===m.shots.length){cinemaFrame=0;b.textContent='Pokreni film';paint();return;}
     Labs.paint(context,{...m,idx:i},t/m.shots[i].time);
     cinemaFrame=requestAnimationFrame(frame);
   }
   cinemaFrame=requestAnimationFrame(frame);
 }
 if(Labs.kinds.includes(kind)){
    Labs.attach({m,form,canvas,statement,record,paint,range,select,textControl,number,preview:fn=>preview=fn,report,animate});
 }else if(kind==='circuit'){
   m.x1??=0;m.x2??=0;
   let dragged=null;
   const pos=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width-300,(e.clientY-r.top)*360/r.height-180];};
   canvas.classList.add('orbit');
   canvas.onpointerdown=e=>{
     const [x,y]=pos(e);
     for(const [key,a,b] of [['x1',m.parallel?13:-94,-82],['x2',m.parallel?13:111,m.parallel?22:-82]]){
       if(Math.abs(x-a-m[key])<58&&Math.abs(y-b)<35){
         canvas.setPointerCapture(e.pointerId);dragged=[e.pointerId,key,x-m[key]];break;
       }
     }
   };
   canvas.onpointermove=e=>{if(dragged?.[0]===e.pointerId){m[dragged[1]]=Ink.clamp(Math.round(pos(e)[0]-dragged[2]),-47,47);paint();}};
   canvas.onlostpointercapture=canvas.onpointerup=e=>{if(dragged?.[0]===e.pointerId){dragged=null;record();}};
   el('small','Povuci otpornik uzduž vodiča. Spoj odaberi u izborniku.',form);
   const detail=el('small','',form);

   select('Spoj','parallel',[[false,'Serijski'],[true,'Paralelni']]);
   number('Napon (V)','volts',.01,100,.01);number('R₁ (Ω)','a',.01,1e7,.01);number('R₂ (Ω)','b',.01,1e7,.01);
   const details=el('details','',left,'cSource');el('summary','Izračun u programskom jeziku C',details);
   const code=el('pre','',details);
   preview=()=>{const v=Media.circuit(m);const i=v.ma/1000;detail.textContent='Snaga · '+Design.nice(i*m.volts,4)+' W    /    U₁ · '+Design.nice(m.parallel?m.volts:i*m.a,3)+' V    /    U₂ · '+Design.nice(m.parallel?m.volts:i*m.b,3)+' V';code.textContent=Media.code(m);statement.textContent=(m.parallel?'R = R₁ × R₂ / (R₁ + R₂)':'R = R₁ + R₂')+'    ·    I = U / R';};
 }else if(kind==='graphic'){
   textControl('Naslov','heading',26);textControl('Podnaslov','sub',52);textControl('Potpis','date',48);
   select('Tipografija','font',[[0,'Serifna'],[1,'Bez serifa'],[2,'Jednaka širina']]);
   select('Poravnanje','align',[[0,'Lijevo'],[1,'Sredina'],[2,'Desno']]);
   select('Motiv','shape',[[0,'Raster'],[1,'Valovi'],[2,'Krugovi'],[3,'Bézierove krivulje']]);range('Veličina naslova','size',20,110);
   m.anchor??=430;m.bend??=170;
   const syncX=range('Kontrolna točka X','anchor',300,600),syncY=range('Kontrolna točka Y','bend',0,360);
   const controlRows=[...form.querySelectorAll('.slideField')].slice(-2);
   canvas.classList.add('orbit');
   function movePoint(e){
     if(m.shape!==3||!canvas.hasPointerCapture(e.pointerId))return;
     const r=canvas.getBoundingClientRect();
     m.anchor=Ink.clamp(Math.round((e.clientX-r.left)*600/r.width),300,600);
     m.bend=Ink.clamp(Math.round((e.clientY-r.top)*360/r.height),0,360);
     syncX();syncY();paint();
   }
   canvas.onpointerdown=e=>{if(m.shape===3){canvas.setPointerCapture(e.pointerId);movePoint(e);}};
   canvas.onpointermove=movePoint;canvas.onpointerup=e=>{if(m.shape===3)record();};
   const chips=el('div','',left,'themeRow');
   const choices=['#bc412b','#e395ae','#72bfb0','#d4cefa'].map((col,i)=>{
     const b=btn('',()=>{m.theme=i;record();},'themeDot',chips);b.style.setProperty('--sw',col);b.setAttribute('aria-label','Paleta '+(i+1));return b;
   });
   preview=()=>{
      for(const row of controlRows)row.hidden=m.shape!==3;
      statement.textContent=m.shape===3?'Povuci kontrolnu točku na desnoj strani plakata. Izvoz zadržava krivulje.':'Odaberi paletu boja. Izvoz u SVG zadržava tekst i oblike.';
      choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(m.theme===i)));
   };
   statement.textContent='Odaberi paletu boja. Izvoz u SVG zadržava tekst i oblike.';
 }else if(kind==='music'){
   m.voice??=0;m.chord??=0;let beat=1,live=false,last=0;
   select('Boja tona','voice',[[0,'Trokut · klavir u MIDI-ju'],[1,'Sinus · flauta u MIDI-ju'],[2,'Pila · violina u MIDI-ju']]);
   select('Pratnja','chord',[[0,'Jedan ton'],[1,'Terca'],[2,'Trozvuk']]);
   const liveKey=btn('Snimi ritam s tipki',()=>{live=!live;last=0;liveKey.textContent=live?'Završi snimanje':'Snimi ritam s tipki';report(live?'Sviraj tipkama ispod. Razmake zaokružujem na najbližu ponuđenu vrijednost.':'');},'minor',form);
   const keys=el('div','',form,'keys');
   const add=n=>{if(m.seq.length>=256){report('U ovoj skici ima mjesta za 256 nota.');return;}if(live){
     const now=performance.now();
     if(last&&m.seq.length){const value=(now-last)*m.bpm/60000;m.seq.at(-1)[1]=[.5,1,2,4].sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))[0];}
     last=now;
   }
   m.seq.push([n,beat]);record();
   if(n>=0){const temp=document.createElement('button');listen({...m,seq:[[n,.5]]},temp,report);}};
   Media.notes.forEach((n,i)=>btn(n,()=>add(i),'noteKey',keys));
   btn('Pauza',()=>add(-1),'noteKey rest',keys);
   const row=el('div','',form,'rhythm');
   const lengths=[[.5,'1/8'],[1,'1/4'],[2,'1/2'],[4,'1/1']].map(([duration,name])=>{
     const b=btn(name,()=>{beat=duration;for(const item of lengths)item.setAttribute('aria-pressed',String(item===b));},'duration',row);
     b.setAttribute('aria-pressed',String(beat===duration));return b;
   });
   range('Tempo','bpm',30,240,' BPM');
   const line=el('div','',form,'deskRow');
   sound=btn('Poslušaj',()=>listen(m,sound,report),'audition',line);
   const undo=btn('Ukloni zadnju',()=>{last=0;m.seq.pop();record();},'noteUndo',line);
   btn('Isprazni zapis',()=>{m.seq=[];record();},'minor',form);
   preview=()=>{undo.disabled=sound.disabled=!m.seq.length;statement.textContent='Nota i pauza ukupno · '+m.seq.length+'   /   '+Design.nice(m.seq.reduce((sum,n)=>sum+n[1],0)*60/m.bpm,1)+' s'+(m.seq.length>16?'   ·   prikazana je posljednja stranica':'');};
 }else{
   const a=range('Okret','turn',-180,180,'°'),b=range('Nagib','tilt',-90,90,'°');
   if(['gear','vase'].includes(m.shape))range('Polumjer','size',10,120,' mm');
   if(m.shape==='plate'){
     m.bore??=30;m.side??=8;
     range('Središnji provrt','bore',10,37,' mm');range('Bočni provrti','side',3,13,' mm');
   }
   if(m.shape==='walls'){
     m.floors??=1;m.section??=false;m.gap??=0;
     range('Broj etaža','floors',1,4);
     range('Razmak prikaza etaža','gap',0,1200,' mm');
     select('Prostorni presjek','section',[[false,'Cijeli model'],[true,'Uzdužni presjek']]);
     el('small','Etaže ponavljaju tlocrt. Razmak prikaza i presjek ulaze i u OBJ.',form);
   }
   if(m.shape==='gear')range('Broj zubaca','teeth',6,32);
   if(m.shape!=='obj')range('Visina','depth',m.shape==='walls'?500:1,m.shape==='walls'?5000:m.shape==='vase'?320:150,' mm');
   select('Prikaz','wire',[[false,'Plohe'],[true,'Bridovi']]);
   let gesture=null;
   canvas.classList.add('orbit');
   canvas.onpointerdown=e=>{if(gesture)return;canvas.setPointerCapture(e.pointerId);gesture=[e.pointerId,e.clientX,e.clientY,m.turn,m.tilt];};
   canvas.onpointermove=e=>{if(!gesture||gesture[0]!==e.pointerId)return;m.turn=((Math.round(gesture[3]+(e.clientX-gesture[1])*.66)+540)%360+360)%360-180;m.tilt=Ink.clamp(Math.round(gesture[4]+(gesture[2]-e.clientY)*.48),-90,90);a();b();paint();};
   canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(gesture?.[0]===e.pointerId){gesture=null;record();}};
   const desc={plate:'Ogledna spojna ploča s pet provrta.',walls:'Zidovi i prostorije bez namještaja.',gear:'Predložak zupčanika.',parts:'Izvučeni puni pravokutnici i krugovi.',vase:'Rotacijska skulptura.',obj:'Uvezeni model bez materijala i tekstura.'};
   const template=m.shape==='walls'&&existing?.kind!=='model'&&!Mesh.fromDrawing(Papers.strokes(doc,paperID),true);
   statement.textContent=(template?'Ogledni zidovi. ':desc[m.shape]+' ')+'Povuci za okretanje.'+(base?' Spremit će se na novu skicu.':'');
   const views=el('div','',left,'deskRow');
   for(const [txt,turn,tilt] of [['Nacrt',0,0],['Bokocrt',90,0],['Tlocrt',0,90],['3D',-32,40]])btn(txt,()=>{m.turn=turn;m.tilt=tilt;a();b();record();},'orientation',views);
 }
 const footer=el('div','',box,'deskEnd');
 const exportItem=btn(exportsFor[kind],()=>{
   if(kind==='music'&&!m.seq.length){report('Dodaj barem jednu notu ili pauzu.');return;}
   Media.validate(m);saveItem(m);
 },'itemOut',footer);
 const done=btn('Spremi fazu',()=>{
   if(kind==='music'&&!m.seq.length){report('Dodaj barem jednu notu ili pauzu.');return;}
   if(kind==='graphic'&&!m.heading.trim()){report('Unesi naslov plakata.');return;}
   Media.validate(m);
   const n=base?Papers.ids(doc).at(-1)+1:paperID;
   if(!Papers.valid(n))return;
   if(kind==='model'&&((m.walls?.length||0)>1200||(m.polys?.length||0)>100)){report('Odaberi manji nacrt za 3D prikaz.');return;}
   const previous=history.at(-1)?.media;
   if(!previous||JSON.stringify(previous)!==JSON.stringify(m))record();
   // OBJ geometry is already large. Store the confirmed view, not every orientation.
   const versions=kind==='model'?history.slice(-1):history;
   const additions=versions.map(q=>Media.stamp(q.media,q.at,n));
   if(doc.studio==='art')for(const s of additions)s.layer=0;
   additions[0].phase=true;
   if(JSON.stringify(payload(doc)).length+JSON.stringify(additions).length>42000000){report('Bilješka je prevelika za prijenos. Otvori novi rad.');return;}
   close();silence();
   doc.strokes.push(...additions);
   if(base){doc.pages=Papers.ids(doc);selectPaper(n);}
   redo.length=0;plan();resize();refreshArt(paperID);storeDoc();
   toast('Spremljeno u povijest · skica '+n);
 },'primary',footer);
 const marked=existing&&Papers.strokes(doc,paperID).some(s=>!s.media);
 el('small',marked?'Izvoz iz alata uključuje izvorni sadržaj bez rukopisa i brisanja. Za završni prikaz koristi PNG.':kind==='model'?'U povijest se sprema potvrđeni prikaz.':'Potvrdom se lokalno spremaju i promjene unutar faze.',footer);
 paint();
}
