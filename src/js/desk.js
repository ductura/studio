'use strict';
function specialExample(d,mode){
 if(typeof Labs!=='undefined'&&Labs.kinds.includes(mode))return Labs.demo(d,mode);
 // Circuit, music and graphic examples are Pro10 frames: the three phases are written as legacy-shaped parameters
 // and converted by the registry, so the example and a converted old record are the same thing.
 const texts={
   circuit:['Dva otpornika','Spajam dva otpornika u seriju i promatram ukupnu struju.','Paralelni spoj','Uspoređujem struju pri istom naponu.','Promjena otpora','Smanjujem drugi otpor i vraćam serijski spoj.'],
   music:['Mala etida','Počinjem uzlaznim motivom koji se zaustavlja na višem tonu.','Odgovor','Druga fraza spušta se prema početku.','Završetak','Vraćam se na C. Posljednjem tonu ostavljam dva otkucaja.'],
   graphic:['Plima','Postavljam naslov festivala i provjeravam kontrast.','Ritam','Ponavljam krug u nekoliko veličina.','Završna inačica','Toplu paletu povezujem s motivom mora i zalaska sunca.']
 }[mode];
 const melody=[0,2,4,7,6,4,5,3,2,1,0,2,4,3,1,0].map((n,i)=>[n,i%4===3?2:1]);
 const legacy=i=>({
   circuit:{kind:'circuit',volts:9,a:220,b:i<2?470:330,parallel:i===1},
   music:{kind:'music',bpm:96,voice:0,chord:0,seq:melody.slice(0,[4,8,16][i])},
   graphic:{kind:'graphic',heading:'PLIMA',sub:'FESTIVAL GRAFIKE',date:'12 do 16   /   SPLIT',theme:[3,2,0][i],font:[2,0,1][i],align:0,size:74,shape:[0,2,1][i]}
 })[mode];
 d.studio=mode;d.name=Studiji.get(mode).sample;
 let t=Date.now()-4000000,first=true;
 const set=(html,step=47)=>{d.edits.push(Draft.delta(d.body,html,t,'example'));d.body=html;t+=step;};
 const type=(tag,txt)=>{const prev=d.body;let partial='';for(const c of txt){partial+=c;set(prev+'<'+tag+'>'+partial+'</'+tag+'>');}};
 const frame=(m,label)=>{
   const media={kind:'pro10',mode,state:Studiji.convert(mode,m),label,op:first?'start':'change'};first=false;
   d.strokes.push({...Media.stamp(media,t),phase:true});
 };
 for(let i=0;i<3;i++){
   if(i)t+=1800000;
   type(i===0?'h1':'h2',texts[i*2]);type('p',texts[i*2+1]);
   if(mode==='music'){
     const first=[1,5,9][i];
     for(let k=first;k<[4,8,16][i];k++){frame({...legacy(i),seq:melody.slice(0,k)},'Nota '+k);t+=220;}
   }
   frame(legacy(i),i===0?'Početni prikaz':texts[i*2]);t+=340;
 }
 set(d.body+Draft.figure(1)+'<p><br></p>');return d;
}
function latestItem(source,n){return Papers.strokes(source,n).filter(s=>s.media).at(-1)?.media;}
function objectType(mode){return Media.fields.includes(mode)?mode:'model';}
// Dialog titles exist only for the tools that still have a dialog (Labs records and the 3D view); the export label
// of every legacy kind stays, because an old record in a note is exported through the registry.
const titleFor={},exportsFor={};
for(const k of [...Studiji.mediaFields(),'model']){if(!Studiji.migrated(k))titleFor[k]=Studiji.desk(k).task;exportsFor[k]=Studiji.desk(k).out;}
function saveItem(m){
 if(Studiji.exportLabel(m))return Studiji.exportRecord(m);
 if(Labs.kinds.includes(m.kind))return Labs.output(m);
 if(m.kind==='model')download(new Blob([Mesh.obj(Mesh.create(m))],{type:'text/plain'}),'Model.obj');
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
 // Circuit, music and graphic have no dialog: an old record is converted and opened in the studio (P-049).
 if(Studiji.migrated(kind))return openPro10(kind);
 const initial=existing?.kind===kind?existing:kind==='model'?modelFor(doc,paperID):Media.defaults(kind);
 if((initial.walls?.length||0)>1200||(initial.polys?.length||0)>100){toast('Za 3D prikaz odaberi manji nacrt.');return;}
 let m=JSON.parse(JSON.stringify(initial));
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
 let preview=()=>{};
 function paint(){
   context.setTransform(density,0,0,density,300*density,180*density);context.clearRect(-300,-180,600,360);Media.draw(context,m);preview();
   if(typeof Pristup13!=='undefined')Pristup13.opisi(canvas,kind,m,titleFor[kind]);
 }
 function record(){
   report('');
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
   Media.validate(m);saveItem(m);
 },'itemOut',footer);
 const done=btn('Spremi fazu',()=>{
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
   close();
   doc.strokes.push(...additions);
   if(base){doc.pages=Papers.ids(doc);selectPaper(n);}
   redo.length=0;plan();resize();refreshArt(paperID);storeDoc();
   toast('Spremljeno u povijest · skica '+n);
 },'primary',footer);
 const marked=existing&&Papers.strokes(doc,paperID).some(s=>!s.media);
 el('small',marked?'Izvoz iz alata uključuje izvorni sadržaj bez rukopisa i brisanja. Za završni prikaz koristi PNG.':kind==='model'?'U povijest se sprema potvrđeni prikaz.':'Potvrdom se lokalno spremaju i promjene unutar faze.',footer);
 paint();
}
