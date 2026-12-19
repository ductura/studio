'use strict';
// The demo work is drawn using the editor's own paths. Dates are simulated.
function study(d,mode){
 if(typeof Media!=='undefined'&&Media.fields.includes(mode))return specialExample(d,mode);
 d.studio=mode;d.name={tech:'Spojna ploča',arch:'Stan uz more',art:'Zadnje svjetlo'}[mode];
 if(mode==='arch')d.ratio=50;
 let time=Date.now()-65*60000,seed=143;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function type(tag,txt){
   const initial=d.body;let partial='';
   for(const c of txt){
     partial+=c;
     const html=initial+'<'+tag+'>'+partial+'</'+tag+'>';
     d.edits.push(Draft.delta(d.body,html,time,'example'));d.body=html;time+=32;
   }
   time+=160;
 }
 function phase(){time+=30*60000;}
 function draw(g,x,y,u,v,c=0,w=2.3,duration){
   const dt=duration??Math.round(Math.min(415,Math.max(58,Math.hypot(u-x,v-y)*.97)));
   const s={at:time,sheet:1,tool:'pen',c,w,g,units:mode,p:Design.geometry(g,[x,y],[u,v],dt)};
   d.strokes.push(s);time+=dt+37;
 }
 const line=(...p)=>draw('line',...p),rect=(...p)=>draw('rect',...p);
 const wall=(...p)=>draw('wall',...p),dim=(x,y,u,v)=>draw('measure',x,y,u,v,1,1.3,224);
 const circle=(x,y,r,c=0,w=2)=>draw('circle',x,y,x+r,y,c,w,Math.round(r*3.1+84));
 const path=(a,c=0,w=2.7)=>{for(let i=1;i<a.length;i++)line(...a[i-1],...a[i],c,w);};
 function art(a,w,rgb,layer,brush='gouache',alpha=1,dt=96){
    const p=a.map(([x,y],j)=>[x,y,Math.round(dt*j/(a.length-1)),1]);
    d.strokes.push({at:time,sheet:1,tool:'pen',c:0,w,rgb,layer,brush,alpha,p});
    time+=dt+16;
 }
 function stripe(x,y,u,v,w,color,layer=0,alpha=1){
    const n=20;
    art(Array.from({length:n+1},(_,i)=>[x+(u-x)*i/n,y+(v-y)*i/n+Math.sin(i*.62)*2+rnd()*2]),w,color,layer,'gouache',alpha,90);
 }
 if(mode==='tech'){
   type('h1',d.name);
   type('p','Najprije određujem osi simetrije i vanjski obris. Sve su mjere u milimetrima.');
   draw('axis',-280,0,280,0,2,1.45);draw('axis',0,-175,0,168,2,1.45);
   path([[-230,-62],[-210,-82],[-110,-82],[-75,-117],[75,-117],[110,-82],[210,-82],[230,-62],[230,62],[210,82],[110,82],[75,117],[-75,117],[-110,82],[-210,82],[-230,62],[-230,-62]],0,3.8);
   circle(0,0,86,0,3.4);circle(0,0,60,1,3.2);
   phase();
   type('h2','Provrti');
   type('p','Središnji provrt ima promjer 30 mm. Četiri manja provrta raspoređujem simetrično.');
   for(const x of [-168,168])for(const y of [-40,40]){
     circle(x,y,16,0,2.7);circle(x,y,23,0,1.55);
     line(x-29,y,x+29,y,2,1);line(x,y-29,x,y+29,2,1);
   }
   phase();
   type('h2','Kontrola mjera');
   type('p','Provjeravam ukupnu duljinu ploče i razmak između središta krajnjih provrta.');
   for(const x of [-230,230])line(x,-68,x,-158,1,1);
   dim(-230,-148,230,-148);
   for(const x of [-168,168])line(x,67,x,158,1,1);
   dim(-168,149,168,149);
   for(const y of [-82,82])line(216,y,278,y,1,1);
   dim(265,-82,265,82);
   dim(-60,0,60,0);
 }else if(mode==='arch'){
   type('h1',d.name);type('p','Tlocrt malog stana. Glavni prostor otvaram prema moru, a mirniji dio ostavljam za spavanje.');
   const walls=[[-240,-120,240,-120],[-240,-120,-240,120],[-240,120,-176,120],[-112,120,-56,120],[56,120,240,120],[240,-120,240,120],[-56,-120,-56,-10],[-56,54,-56,120],[97,-120,97,-56],[97,-8,97,5],[97,5,240,5]];
   for(const v of walls)wall(...v,0,6);
   for(const x of [-240,240])line(x,-125,x,-159,1,1.1);dim(-240,-151,240,-151);
   for(const y of [-120,120])line(-245,y,-284,y,1,1.2);dim(-273,-120,-273,120);
   phase();
   type('h2','Komunikacije');type('p','Provjeravam gdje se otvaraju vrata i ostaje li prolaz do prozora.');
   draw('door',-176,120,-176,56,1,2.1,230);
   draw('door',-56,54,-120,54,1,2,230);draw('door',97,-56,145,-56,1,2,180);
   for(const y of [117,123])line(-56,y,56,y,2,2);
   for(const k of [-230,-137,135]){line(k,-120,k+64,-120,2,5);line(k,-120,k+64,-120,0,1);}
   phase();
   type('h2','Namještaj');type('p','Ležaj i ugradbeni ormar su lijevo. U dnevnom dijelu ostavljam mjesta za radni stol.');
   rect(-225,-104,-92,-3,0,2);rect(-222,-101,-192,-56,1,1.8);rect(-222,-51,-192,-7,1,1.8);
   line(-184,-104,-184,-3,1,1.3);line(-184,-104,-160,-3,1,1.3);
   rect(-233,14,-203,108,0,1.7);
   for(const y of [14,45,77])line(-233,y,-203,y+31,0,1.2);
   rect(-40,-104,78,-78,0,1.7);rect(-32,-100,4,-83,2,1.6);circle(-13,-91,3,2,1);
   for(const x of [51,66])for(const y of [-98,-85])circle(x,y,4.4,1,1.1);
   rect(161,-110,228,-50,0,2);line(161,-110,228,-50,2,1);line(228,-110,161,-50,2,1);
   rect(182,-41,227,-7,0,1.8);circle(204,-24,11,2,1.5);
   rect(172,18,224,105,0,2);rect(209,18,224,105,1,1.5);
   for(const y of [26,49,73,97])line(172,y,209,y,0,1.3);
   circle(107,61,24,1,2);circle(79,78,13,1,1.5);
   circle(17,-22,30,1,1.8);
   for(const [x,y] of [[17,-61],[56,-22],[17,17],[-22,-22]])circle(x,y,9,0,1.6);
   rect(-48,74,25,100,0,2);circle(-10,60,12,0,1.6);
   dim(-240,150,-56,150);dim(-56,150,240,150);
 }else{
   type('h1',d.name);type('p','Počinjem toplim nebom iznad obale. Širokim potezima spajam ružičaste i zlatne tonove.');
   const palette=['#36455f','#51617a','#686684','#936e86','#bc7983','#df8981','#f5a078','#ffb47c','#ffc488','#ffcf90','#ef9c72','#cb8072','#9d6870','#70596a','#49516a','#32425a','#233850'];
   for(let i=0;i<palette.length;i++){
     stripe(-255+rnd()*9,-144+i*18,256-rnd()*9,-144+i*18,31,palette[i]);
     stripe(-255+rnd()*9,-150+i*18,256-rnd()*9,-150+i*18,12,palette[i],0,.47);
   }
   for(let i=0;i<14;i++){
     const x=rnd()*385-247,y=-124+rnd()*78;
     stripe(x,y,x+27+rnd()*72,y-1,2+rnd()*5,'#ffb49a',0,.23+rnd()*.29);
   }
   art([[79,-41],[79.2,-41]],69,'#ffe7b0',0);
   phase();
   type('h2','Planovi');type('p','Hladniji otoci ostaju u daljini. Odraz sunca vodim do prednjeg plana.');
   function ridge(points,floor,col,layer){
     const n=points.length;
     const fill=[];
     for(let i=1;i<n;i++){
       const [x,y]=points[i-1],[u,v]=points[i];
       for(let j=x;j<u;j+=3){
         const z=y+(v-y)*(j-x)/(u-x)+rnd()*2;
         fill.push([j,z],[j,floor],[j+1,z]);
       }
     }
     art(fill,5,col,layer,'gouache',1,560);
   }
   ridge([[-260,-11],[-191,-33],[-159,-29],[-74,-6],[-34,-9],[31,8],[66,20]],23,'#936779',1);
   ridge([[88,19],[140,1],[176,-4],[212,-26],[259,-39]],23,'#565574',1);
   ridge([[-260,-4],[-191,-8],[-142,4],[-112,9],[-30,27]],30,'#484865',1);
   for(let i=0;i<46;i++){
     const y=30+rnd()*112,x=rnd()*459-241;
     stripe(x,y,x+10+rnd()*29,y-1,rnd()*2+1,'#e3a18a',1,.3);
   }
   for(let i=0;i<31;i++){
     const y=16+i*4,x=57+rnd()*28,span=10+rnd()*22;
     stripe(x,y,x+span,y,2+rnd()*2.2,i<12?'#ffe9a7':'#ffc27b',1,.93-i/60);
   }
   phase();
   type('h2','Detalji');type('p','U prvi plan dodajem bor i tamnu obalu. Nekoliko svijetlih poteza ostavljam na moru.');
   ridge([[-260,34],[-211,44],[-157,89],[-92,108],[-64,129],[-9,147]],149,'#132f3d',2);
   ridge([[119,146],[190,127],[221,114],[255,108]],148,'#192e40',2);
   function pine(x,y,f){
     const dark='#102935';
     art([[x,y],[x+5*f,y-60*f],[x+35*f,y-106*f],[x+45*f,y-166*f]],7*f,dark,2);
     for(const [dx,dy,w] of [[38,-151,40],[9,-128,44],[87,-114,39],[-13,-89,46],[102,-83,37],[47,-167,31]]){
       const X=x+dx*f,Y=y+dy*f;
       art([[x+10*f,y-72*f],[X,Y+7*f],[X+8*f,Y]],3.5*f,dark,2);
       for(let i=0;i<6;i++){
         const line=[];
         for(let j=0;j<=16;j++){
           const p=j/8-1;
           line.push([X+w*p*f,Y+f*(p*p*8-11+3.1*i+rnd()*6)]);
         }
         art(line,8*f,i===0?'#294343':dark,2,'gouache',1,52);
       }
     }
   }
   pine(-208,82,1.13);pine(-143,111,.68);
   for(const [x,y,k] of [[148,-76,1],[178,-93,.62],[207,-81,.48]])art([[x-12*k,y-5*k],[x-3*k,y-3*k],[x,y],[x+5*k,y-6*k],[x+12*k,y-8*k]],2.2,'#432f40',2,'ink');
 }
 const final=d.body+Draft.figure(1)+'<p><br></p>';
 d.edits.push(Draft.delta(d.body,final,time,'example'));d.body=final;
 return d;
}
