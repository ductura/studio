'use strict';
const Labs=(()=>{
 const fields={
  math:{title:'Matematika',summary:'Grafovi funkcija i geometrijske konstrukcije.',sample:'Obitelj parabola',task:'Graf i geometrija',texts:['Prvo pratim graf osnovne funkcije.','Kako se oblik mijenja kada promijenim koeficijente?','Uspoređujem položaj krivulje i presjeke s osima.']},
  code:{title:'Programiranje',summary:'Uređivanje datoteka i prijenos koda u rad.',sample:'Prosjek mjerenja',task:'Uredi kod',texts:['Odvajam ulazne podatke od izračuna.','Pomoćnu funkciju držim u posebnoj datoteci.','Dodajem provjeru praznog niza.']},
  cinema:{title:'Film i animacija',summary:'Knjiga snimanja, kadrovi i pregled sekvence.',sample:'Preko otoka',task:'Knjiga snimanja',texts:['Opći plan uvodi otok u ranu zoru.','Kamera prati brod prema svjetioniku.','Završni kadar ostavljam dulje u slici.']},
  fashion:{title:'Modni dizajn',summary:'Krojevi, uzorci tkanina i varijante kolekcije.',sample:'Kolekcija Lan',task:'Oblikuj kroj',texts:['Isprobavam nekoliko duljina rukava.','Podešavam širinu donjeg ruba.','Povezujem boju i uzorak tkanine.']},
  anatomy:{title:'Anatomija',summary:'Označavanje struktura na shemi tijela.',sample:'Anatomske regije',task:'Označi strukture',texts:['Na shemi određujem položaj glave.','Uspoređujem lijevu i desnu stranu slike.','Dodajem oznake za ponavljanje gradiva.']},
  economy:{title:'Ekonomija',summary:'Tablični izračuni, scenariji i grafikoni.',sample:'Plan radionice',task:'Tablica i graf',texts:['Procjenjujem broj sudionika radionice.','Mijenjam cijenu i trošak po sudioniku.','Uspoređujem tri scenarija prihoda i rashoda.']}
 };
 for(const [k,v] of Object.entries(fields)){v.icon=k;v.tools=[];}
 const kinds=Object.keys(fields);
 function initial(kind){
  switch(kind){
   case 'math':return {kind,fn:0,a:1,b:0,c:-2};
   case 'code':return {kind,idx:0,files:[{name:'main.py',body:'from mjerenja import prosjek\n\nuzorak = [8, 12, 16, 20]\nrezultat = prosjek(uzorak)\nprint(rezultat)'},{name:'mjerenja.py',body:'def prosjek(niz):\n    if not niz:\n        return None\n    return sum(niz) / len(niz)'}]};
   case 'cinema':return {kind,idx:0,shots:[{name:'Dolazak',zoom:100,time:3,sky:0},{name:'Prolaz',zoom:140,time:2,sky:1},{name:'Otok',zoom:185,time:4,sky:2}]};
   case 'anatomy':return {kind,labels:[['Glava',300,48],['Prsni koš',310,117],['Podlaktica',226,172],['Koljeno',325,252]],idx:1};
   case 'fashion':return {kind,sleeve:75,hem:108,long:247,pattern:1,theme:1};
   case 'economy':return {kind,units:42,price:35,cost:12,fixed:630};
  }
 }
 function validate(m){
   const num=(x,min=-999999,max=999999)=>Number.isFinite(x)&&x>=min&&x<=max;
   const ix=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
   const txt=(x,n)=>typeof x==='string'&&x.length<=n;
   if(m.kind==='math')return ix(m.fn,4)&&[m.a,m.b,m.c].every(x=>num(x,-10,10));
   if(m.kind==='fashion')return num(m.sleeve,10,140)&&num(m.hem,54,143)&&num(m.long,142,276)&&ix(m.theme,4)&&ix(m.pattern,4);
   if(m.kind==='economy')return [m.units,m.price,m.cost,m.fixed].every(x=>num(x,0));
   if(m.kind==='anatomy')return Array.isArray(m.labels)&&m.labels.length<=16&&ix(m.idx,m.labels.length)&&m.labels.every(p=>Array.isArray(p)&&txt(p[0],42)&&num(p[1],0,600)&&num(p[2],0,360));
   if(m.kind==='cinema')return Array.isArray(m.shots)&&m.shots.length<=16&&ix(m.idx,m.shots.length)&&m.shots.every(p=>txt(p.name,60)&&num(p.zoom,100,230)&&num(p.time,1,20)&&ix(p.sky,3));
   if(m.kind==='code')return Array.isArray(m.files)&&m.files.length<=12&&ix(m.idx,m.files.length)&&m.files.every(p=>txt(p.name,55)&&txt(p.body,50000));
   return false;
 }
 function budget(m){return [.75,1,1.25].map(f=>{const n=Math.round(m.units*f),a=n*m.price,b=m.fixed+m.cost*n;return [n,a,b,a-b];});}
 function math(m,x){return [m.a*x*x+m.b*x+m.c,m.a*x+m.b,m.a*Math.sin(m.b*x)+m.c,0][m.fn];}
 function equation(m){
  return ['y = '+m.a+'x² + '+m.b+'x + '+m.c,'y = '+m.a+'x + '+m.b,'y = '+m.a+' sin('+m.b+'x) + '+m.c,'P = '+Design.nice(Math.abs(m.a*m.b)/2)+'  ·  c = '+Design.nice(Math.hypot(m.a,m.b))][m.fn].replaceAll('+ -','− ');
 }
 const timed=(m,phase)=>{
  if(m.kind==='math'){m.a=[1,-1,.45][phase];m.b=[0,0,-.8][phase];m.c=[0,2,-1][phase];}
  if(m.kind==='economy')m.units=[22,34,42][phase];
  if(m.kind==='anatomy'){m.labels=m.labels.slice(0,[1,3,4][phase]);m.idx=m.labels.length-1;}
  if(m.kind==='code'){m.idx=phase===1?1:0;if(phase===0)m.files=[{name:'main.py',body:'uzorak = [8, 12, 16, 20]'}];else if(phase===1)m.files[1].body='def prosjek(niz):\n    return sum(niz) / len(niz)';}
  if(m.kind==='cinema'){m.idx=phase;m.shots=m.shots.slice(0,phase+1);}
  if(m.kind==='fashion'){m.pattern=phase;m.long=175+phase*35;m.sleeve=35+phase*20;}
  return m;
 };
 function demo(d,kind){
   const f=fields[kind];d.studio=kind;d.name=f.sample;let now=Date.now()-4000000;
   function write(tag,s){const old=d.body;let cur='';for(const ch of s){cur+=ch;const html=old+'<'+tag+'>'+cur+'</'+tag+'>';d.edits.push(Draft.delta(d.body,html,now,'example'));d.body=html;now+=43;}}
   write('h1',d.name);
   for(let i=0;i<3;i++){if(i)now+=1800000;write('p',f.texts[i]);d.strokes.push(Media.stamp(timed(initial(kind),i),now));now+=700;}
   const end=d.body+Draft.figure(1)+'<p><br></p>';d.edits.push(Draft.delta(d.body,end,now,'example'));d.body=end;return d;
 }
 function paint(c,m,t=.39){
  c.save();c.translate(-300,-180);c.lineJoin='round';c.lineCap='round';
  const fg='#f2ede1',gold='#e6c286',mint='#84d9c0',blue='#89b4f2',rule='#32373c',bg='#121314';
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function label(s,x,y,size=17,col=fg,align='left',font='DM, sans-serif',limit=520){c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.font=size+'px '+font;c.fillText(s,x,y,limit);}
  function path(ar,col=fg,w=2,fill=false){c.beginPath();for(const p of ar)c.lineTo(...p);c.strokeStyle=c.fillStyle=col;c.lineWidth=w;if(fill)c.fill();else c.stroke();}
  function dot(x,y,r,col,ry=r){c.beginPath();c.ellipse(x,y,r,ry,0,0,2*Math.PI);c.fillStyle=col;c.fill();}
  rect(0,0,600,360,bg);
  if(m.kind==='math'){
    for(let i=0;i<21;i++)rect(i*30,0,1,360,rule);
    for(let i=0;i<13;i++)rect(0,i*30,600,1,rule);
    rect(300,0,1.5,360,fg);rect(0,180,600,1.5,fg);
    for(const k of [-8,-6,-4,-2,2,4,6,8])label(k,300+30*k,196,13,'#b3b9c3','center');
    if(m.fn===3){const q=[[300,180],[300+24*m.a,180],[300+24*m.a,180-15*m.b],[300,180]];path(q,'#8dc6ef35',1,true);path(q,gold,3);}
    else{
      const curve=[];for(let i=-300;i<=300;i++){let x=i/30;curve.push([300+i,180-30*math(m,x)]);}
      path(curve,gold,3.8);
      for(const x of [-2,0,2])dot(300+30*x,180-30*math(m,x),5.5,mint);
    }
    rect(12,10,241,40,bg);label(equation(m),22,30,19,fg,'left','Georgia',227);
  }else if(m.kind==='code'){
    const f=m.files[m.idx];rect(12,18,576,324,'#1a1e23');rect(12,18,576,44,'#222831');
    for(let k=0;k<3;k++)dot(34+k*15,39,4.2,[gold,blue,mint][k]);
    label(f.name,95,40,17,gold,'left','monospace');
    const arr=f.body.split('\n');for(let i=0;i<9&&i<arr.length;i++){
      label(i+1,51,90+28*i,16,'#748493','right','monospace');
      label(arr[i].slice(0,48),72,90+28*i,19,/^(from|def|import)/.test(arr[i])?mint:/[0-9]/.test(arr[i])?gold:fg,'left','monospace',496);
    }
  }else if(m.kind==='economy'){
    const rows=budget(m),max=Math.max(1,...rows.flatMap(r=>r.slice(1,3)));
    for(let i=0;i<=4;i++)rect(44,76+i*53,515,1,rule);
    for(let i=0;i<3;i++){
     const x=126+i*174,r=rows[i];
     for(let j=0;j<2;j++){const h=r[j+1]/max*193;rect(x-43+j*45,288-h,39,h,j?gold:mint);}
     label(r[0]+' polaznika',x,314,16,fg,'center');
     label(Design.nice(r[3])+' €',x,62,18,r[3]>=0?mint:'#f7a696','center');
    }
    dot(49,25,5,mint);label('Prihodi',62,25,16);dot(156,25,5,gold);label('Rashodi',168,25,16);label('Rezultat po scenariju',553,25,16,fg,'right');
  }else if(m.kind==='cinema'){
    const s=m.shots[m.idx],pal=[['#d79178','#ffddaa','#865f6a','#35485b'],['#80a8b7','#ffe8b3','#416877','#224958'],['#454665','#f6b08b','#313a55','#172532']][s.sky];
    c.save();c.translate(300,180);c.scale((s.zoom/100)*(.97+t*.09),(s.zoom/100)*(.97+t*.09));c.translate(-300,-180);
    rect(-100,-100,800,550,pal[0]);dot(420,122,46,pal[1]);rect(-100,203,800,230,pal[2]);
    path([[-20,180],[100,131],[176,154],[269,201],[313,185],[461,211],[-20,222]],pal[3],1,true);
    rect(164,102,19,61,fg);rect(162,100,23,11,'#cc574e');rect(169,115,8,7,pal[3]);
    for(let i=0;i<29;i++)rect((i*121+33*t)%609,218+(i*29)%119,18+i*2,2,'#fce5cc66');
    const x=200+t*175;path([[x-36,239],[x+43,239],[x+27,254],[x-24,254]],pal[3],1,true);
    path([[x,234],[x,154],[x+38,234]],fg,1,true);path([[x-6,234],[x-6,176],[x-33,234]],pal[1],1,true);
    c.restore();rect(0,0,600,31,bg);rect(0,319,600,41,bg);
    label((m.idx+1)+' / '+m.shots.length+'    '+s.name,20,339,17,fg,'left','DM',430);label(s.time+' s',572,339,16,gold,'right');
  }else if(m.kind==='fashion'){
    const hues=['#59898b','#c97358','#58698f','#d4b68b'];
    for(let i=0;i<3;i++){
      c.save();c.translate(105+i*195,38);c.scale(.66,.93);
      const H=m.long-(i===1?0:15),W=m.hem-(i===1?0:18),s=m.sleeve;
      const shape=[[-32,0],[-76,19],[-96-s*.29,20+s],[-79-s*.17,30+s],[-60,71],[-49,110],[-W,H],[W,H],[49,110],[60,71],[79+s*.17,30+s],[96+s*.29,20+s],[76,19],[32,0],[0,20],[-32,0]];
      path(shape,hues[(m.theme+i+3)%4],2,true);path(shape,fg,1.8);
      c.save();c.clip();
      for(let j=-9;j<=10;j++){
        if(m.pattern===1||m.pattern===3)rect(j*17,0,2,300,'#ffffff50');
        if(m.pattern===2||m.pattern===3)rect(-180,18+j*19,360,3,'#ffffff59');
      }
      rect(-120,104,240,9,'#1717198c');rect(-110,H-10,230,1.5,fg);
      c.restore();path([[0,20],[0,110]],fg,1.5);
      for(let j=0;j<4;j++)dot(6,37+j*18,2.1,fg);
      c.restore();label(['A','B','C'][i],105+i*195,328,16,gold,'center');
    }
  }else if(m.kind==='anatomy'){
    const skin='#436371',bone='#d2dacb';
    dot(300,45,24,skin,29);dot(300,43,17,bone,20);
    path([[300,67],[300,85]],skin,24);dot(300,135,49,skin,62);
    for(let sign of [-1,1]){
      const arm=[[300+sign*37,94],[300+sign*59,146],[300+sign*82,191]];
      const leg=[[300+sign*20,182],[300+sign*25,252],[300+sign*24,322]];
      path(arm,skin,23);path(leg,skin,34);
      path(arm,bone,5);path(leg,bone,8);
      dot(...arm[1],5,bone);dot(...arm[2],9,skin,14);dot(...leg[1],9,bone);
      path([leg[2],[300+sign*41,331]],skin,15);
      for(let i=0;i<6;i++)path([[300,95+i*8],[300+sign*22,89+i*8],[300+sign*(31-i*.59),96+i*8],[300+sign*18,106+i*8]],bone,2.8);
    }
    path([[300,71],[300,178]],bone,5);dot(300,180,32,bone,13);
    m.labels.forEach(([s,x,y],i)=>{
      const right=x>=300,col=m.idx===i?gold:mint;
      const y2=Ink.clamp(y,21,339);path([[x,y],[right?422:180,y2],[right?442:160,y2]],col,1.6);dot(x,y,5,col);
      label(s,right?449:151,y2,17,col,right?'left':'right','DM',147);
    });
  }
  c.restore();
 }
 function attach(api){
   const {m,form,canvas,statement,record,paint,range,select,textControl,number,preview,report,animate}=api;
   const pick=(title,list,change)=>{
     const l=el('label',title,form,'deskLabel'),s=el('select','',l);
     list.forEach((v,i)=>{const o=el('option',v||'—',s);o.value=i;o.selected=i===m.idx;});s.onchange=()=>{m.idx=+s.value;record();change();};
   };
   const update=()=>{form.replaceChildren();attach(api);paint();};
   const addRemove=(arr,add,max)=>{
     const row=el('div','',form,'deskRow');
     btn('Dodaj',()=>{arr.push(add());m.idx=arr.length-1;record();update();},'add7',row).disabled=arr.length>=max;
     btn('Ukloni',()=>{arr.splice(m.idx,1);m.idx=Math.min(m.idx,arr.length-1);record();update();},'remove7',row).disabled=arr.length===1;
   };
   const prop=(label,obj,key,n)=>{
     const l=el('label',label,form,'deskLabel');const i=el('input','',l);i.type='text';i.maxLength=n;i.value=obj[key];i.oninput=()=>{obj[key]=i.value;paint();};i.onchange=record;
   };
   if(m.kind==='math'){
     select('Prikaz','fn',[[0,'Parabola'],[1,'Pravac'],[2,'Sinusoida'],[3,'Pravokutni trokut']]);
     for(const k of ['a','b','c'])number(k,k,-10,10,.01);
     preview(()=>{statement.textContent=equation(m)+(m.fn===3?' · a i b su katete.':'');});
   }
   if(m.kind==='economy'){
     number('Broj polaznika','units',0,999999,1);number('Cijena po osobi (€)','price',0,999999,.01);number('Trošak po osobi (€)','cost',0,999999,.01);number('Stalni troškovi (€)','fixed',0,999999,.01);
     preview(()=>{const r=budget(m)[1];statement.textContent='Prihodi '+Design.nice(r[1])+' € · Rashodi '+Design.nice(r[2])+' € · Rezultat '+Design.nice(r[3])+' €';});
   }
   if(m.kind==='fashion'){
     range('Rukav','sleeve',10,140);range('Širina ruba','hem',54,143);range('Duljina','long',142,276);
     select('Uzorak','pattern',[[0,'Jednobojno'],[1,'Okomite pruge'],[2,'Vodoravne pruge'],[3,'Karirano']]);
     select('Središnji model','theme',[[0,'Petrolej'],[1,'Terakota'],[2,'Indigo'],[3,'Pijesak']]);statement.textContent='Tri varijante kolekcije · ilustrativne proporcije';
   }
   if(m.kind==='code'){
     pick('Datoteka',m.files.map(p=>p.name),update);
     const f=m.files[m.idx];prop('Naziv datoteke',f,'name',55);
     const area=el('textarea','',form,'code7');area.value=f.body;area.maxLength=50000;area.setAttribute('aria-label','Izvorni kod');area.spellcheck=false;area.autocapitalize='off';area.autocomplete='off';
     area.oninput=()=>{f.body=area.value;paint();};area.onchange=record;
     addRemove(m.files,()=>({name:'kod'+(m.files.length+1)+'.py',body:''}),12);
     statement.textContent='Pregled početka datoteke. Kod se ne izvršava. IPYNB uključuje sve datoteke.';
     btn('Preuzmi otvorenu datoteku',()=>download(new Blob([f.body],{type:'text/plain'}),f.name.replace(/[^\w.-]/g,'_')||'kod.txt'),'minor',form);
   }
   if(m.kind==='cinema'){
     pick('Kadar',m.shots.map(q=>q.name),update);
     const q=m.shots[m.idx];prop('Naziv kadra',q,'name',60);
     const controls=[['Trajanje u sekundama','time',1,20],['Zum (%)','zoom',100,230]];
     for(const [name,key,min,max] of controls){const l=el('label',name,form,'deskLabel'),inp=el('input','',l);inp.type='range';inp.min=min;inp.max=max;inp.value=q[key];inp.oninput=()=>{q[key]=+inp.value;paint();};inp.onchange=record;}
     const row=el('div','',form,'deskRow');
     ['Zora','Dan','Sumrak'].forEach((v,j)=>btn(v,()=>{q.sky=j;record();},'scene7',row));
     addRemove(m.shots,()=>({...q,name:'Kadar '+(m.shots.length+1)}),16);
     const play=btn('Pokreni film',()=>animate(play),'primary',form);
     preview(()=>{statement.textContent=m.shots.map(s=>s.time+' s').join('   ·   ')+'   /   ukupno '+m.shots.reduce((a,s)=>a+s.time,0)+' s';});
   }
   if(m.kind==='anatomy'){
     pick('Aktivna oznaka',m.labels.map(q=>q[0]),update);prop('Naziv strukture',m.labels[m.idx],0,42);
     canvas.style.touchAction='none';canvas.style.cursor='crosshair';canvas.onclick=e=>{
       const b=canvas.getBoundingClientRect(),k=Math.min(b.width/600,b.height/360);
       m.labels[m.idx][1]=Ink.clamp(Math.round(300+(e.clientX-b.left-b.width/2)/k),0,600);
       m.labels[m.idx][2]=Ink.clamp(Math.round(180+(e.clientY-b.top-b.height/2)/k),0,360);
       record();
     };
     statement.textContent='Dodirni shemu za položaj aktivne oznake. Pojednostavnjeni prikaz za vježbu.';
     addRemove(m.labels,()=>['Nova oznaka',300,150],16);
   }
 }
 function ipynb(files,paragraphs=[]){
   const cells=paragraphs.map(source=>({cell_type:'markdown',metadata:{},source}));
   for(const f of files)cells.push({cell_type:'markdown',metadata:{},source:'## '+f.name},{cell_type:'code',metadata:{},execution_count:null,outputs:[],source:f.body});
   const lang=files.length&&files.every(f=>f.name.endsWith('.py'))?'python':files.length&&files.every(f=>f.name.endsWith('.c'))?'c':'text';
   return JSON.stringify({nbformat:4,nbformat_minor:4,metadata:{kernelspec:{name:lang,display_name:lang,language:lang}},cells});
 }
 function output(m){
   if(m.kind==='code'){const b=new Blob([ipynb(m.files)],{type:'application/x-ipynb+json'});if(b.size>1048576){alert('Izvoz prelazi 1 MB. Smanji broj datoteka.');return;}download(b,'Ductura.ipynb');}
   else if(m.kind==='economy')download(new Blob(['\ufeffBroj,Prihodi,Rashodi,Rezultat\r\n'+budget(m).map(row=>row.map(n=>Math.round(n*100)/100).join(',')).join('\r\n')],{type:'text/csv'}),'Scenariji.csv');
   else{const cv=sketchCanvas([Media.stamp(m,0)],0,1700);cv.toBlob(b=>download(b,'Studio.png'));}
 }
 return {fields,kinds,initial,validate,paint,demo,attach,output,ipynb,budget,equation};
})();
if(typeof module!=='undefined')module.exports=Labs;
