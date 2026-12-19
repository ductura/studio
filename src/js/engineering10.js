'use strict';
// Millimetres in both studios. Geometry is shared by the preview and OBJ writer.
(()=>{
 const rad=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),wrap=n=>(n%360+360)%360;
 const within=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
 const int=(n,a,b)=>Number.isInteger(n)&&within(n,a,b);
 const fmt=(n,d=0)=>n.toFixed(d).replace('.',',');
 const viewOK=s=>s&&within(s.yaw,0,360)&&within(s.pitch,-75,89)&&within(s.zoom,.55,2.4);
 const mat=['#bccbdb','#e4ac65','#829daf'],wood=['#d9b688','#afa69e','#8d6652'],wall=['#f5eddf','#b6c8c0','#a4b9c9'];
 const floor=()=>({window:1900,wall:0,finish:0,seats:[
   {type:0,x:1220,y:1690,turn:0},{type:1,x:1220,y:100,turn:0},{type:2,x:-1340,y:-1310,turn:1}]});
 const tech={
   initial:()=>({yaw:323,pitch:24,zoom:1,bore:36,length:53,outer:68,spread:25,hole:20,shaft:-12,tolH:10,tolS:8,cut:true,mask:7}),
   valid:s=>!!viewOK(s)&&int(s.bore,20,50)&&int(s.length,30,85)&&int(s.outer,60,94)&&int(s.spread,0,80)
     &&[s.hole,s.shaft].every(n=>int(n,-90,90))&&[s.tolH,s.tolS].every(n=>int(n,0,60))&&typeof s.cut==='boolean'&&int(s.mask,1,7)
 };
 const arch={
   initial:()=>({yaw:32,pitch:35,zoom:1,levels:[floor()],level:0,gap:850,single:false,inside:false,x:0,y:-2360,z:1550}),
   valid:s=>!!viewOK(s)&&Array.isArray(s.levels)&&int(s.levels.length,1,4)&&int(s.level,0,s.levels.length-1)
    &&typeof s.inside==='boolean'&&typeof s.single==='boolean'&&int(s.gap,0,2400)&&within(s.x,-9000,9000)&&within(s.y,-9000,9000)&&within(s.z,200,15000)
    &&s.levels.every(f=>f&&int(f.wall,0,2)&&int(f.finish,0,2)&&int(f.window,700,2450)&&Array.isArray(f.seats)&&f.seats.length<=16&&f.seats.every(q=>q&&int(q.type,0,3)&&within(q.x,-2400,3400)&&within(q.y,-2200,2200)&&int(q.turn,0,3)))
 };
 // Sudar u obilasku: kružnica promatrača radijusa 250 mm prema zidovima (vrata u
 // prednjem zidu ostaju prolazna). Iznad zidova (letenje) sudara nema.
 const WALLS=[[-4100,-2900,-560,-2760],[540,-2900,4100,-2760],[-4100,2760,4100,2900],[3960,-2900,4100,2900],[-4100,-2900,-3960,2900]];
 const hitsWall=(x,y,r=250)=>WALLS.some(([x0,y0,x1,y1])=>Math.hypot(x-clamp(x,x0,x1),y-clamp(y,y0,y1))<r);
 function walk(s,x,y){
   if(s.z>=s.levels.length*2800||hitsWall(s.x,s.y))return [x,y];
   if(!hitsWall(x,y))return [x,y];
   if(!hitsWall(x,s.y))return [x,s.y];
   if(!hitsWall(s.x,y))return [s.x,y];
   return [s.x,s.y];
 }
 function fit(s){
   const min=s.hole-s.tolH-s.shaft-s.tolS,max=s.hole+s.tolH-s.shaft+s.tolS;
   return {min,max,type:min>=0?'Zračnost':max<=0?'Preklop':'Prijelazni dosjed'};
 }
 function machine(s){
   const faces=[],L=s.length/2,sh=(s.bore+s.shaft/1000)/2,h=(s.bore+s.hole/1000)/2,R=s.outer/2;
   // Sweep the meridian around the shaft. Omit a quadrant and close both cut surfaces.
   function turn(part,offset,profile,inner){
     if(!(s.mask&(1<<part)))return;
     const m=mat[part],start=s.cut?32:0,last=128,n=s.cut?96:128;
     function p([x,r],j){const t=(j-start+64)*Math.PI/64;return [x+offset,Math.cos(t)*r,Math.sin(t)*r];}
     const end=profile.at(-1),first=profile[0],rim=[...profile,[end[0],inner],[first[0],inner],first];
     for(let i=1;i<rim.length;i++){
       const a=rim[i-1],b=rim[i];if(!a[1]&&!b[1])continue;
       for(let j=start;j<last;j++){
         const v=[p(a,j),p(a,j+1),p(b,j+1),p(b,j)];
         if(a[1]===0)v.splice(1,1);if(b[1]===0)v.pop();
         faces.push([v,m,part+1]);
       }
     }
     if(s.cut){
       // Triangulate the entire section, including the shoulder, so the
       // exported model has matching edge pairs rather than T-junctions.
       const pts=rim.slice(0,-1);
       const cross=([x,y],[u,v],[r,t])=>(u-x)*(t-y)-(v-y)*(r-x);
       while(pts.length>2){
         const ear=pts.findIndex((b,i)=>{
           const a=pts.at(i-1),c=pts[(i+1)%pts.length];
           if(cross(a,b,c)>=0)return false;
           return !pts.some(t=>t!==a&&t!==b&&t!==c&&cross(a,b,t)<=0&&cross(b,c,t)<=0&&cross(c,a,t)<=0);
         });
         if(ear<0)throw Error('section');
         const side=[pts.at(ear-1),pts[ear],pts[(ear+1)%pts.length]];
         for(const j of [start,start+n]){
           const vertices=side.map(pt=>p(pt,j));
           faces.push([j===start?vertices:vertices.reverse(),['#adc5d8','#ffcb86','#a5c4d2'][part],part+4]);
         }
         pts.splice(ear,1);
       }
     }
   }
   turn(0,-s.spread,[[-L-37,sh+3],[-L-35,sh+5],[-L-1,sh+5],[-L,sh+4],[-L,sh],[L+25,sh],[L+27,sh-2]],0);
   turn(1,0,[[-L,R+6],[-L+2,R+8],[-L+7,R+8],[-L+9,R+6],[-L+9,R],[-L+11,R-2],[L-2,R-2],[L,R-4]],h);
   turn(2,s.spread,[[L,sh+7],[L+1,sh+8],[L+10,sh+8],[L+11,sh+7]],sh+.45);
   return faces;
 }
 function flat(s,full=false){
   const faces=[],a=Math.sin(s.yaw*rad),b=Math.cos(s.yaw*rad),all=full||s.inside;
   s.levels.forEach((f,i)=>{
     if(!all&&s.single&&i!==s.level)return;
     const base=(s.single&&!all?0:i)*(2800+(all?0:s.gap));
     function box(x,y,z,w,d,h,col){
       const pts=[];for(let k=0;k<8;k++)pts.push([x+(k&1?w:0),y+(k&2?d:0),base+z+(k&4?h:0)]);
       for(const face of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])faces.push([face.map(j=>pts[j]),col,0]);
     }
     const stone=wood[f.finish],ivory=wall[f.wall],rim='#535c5f',oak='#bd8754';
     // Split slab leaves an opening above the stair flight.
     box(-2620,-2900,-150,6720,5800,150,stone);
     box(-4100,2020,-150,1480,880,150,stone);
     box(-4100,-2900,-150,1480,i?990:4920,150,stone);
     for(let k=1;k<23;k++){
       const y=-2900+250*k;
       box(-2620,y,0,6720,10,1,f.finish===2?'#775644':'#9d876f');
     }
     // Exterior walls. Back and right walls have actual openings, frames and sills.
     for(const side of [0,1,2,3]){
       const onX=side<2,far=side%2===0,span=onX?8200:5520;
       const low=!all&&(far?1:-1)*(onX?b:a)<0;
       const rect=(u,z,w,h,color=ivory,d=140)=>onX?
         box(u-span/2,far?2900-d:-2900,z,w,d,h,color):
         box(far?4100-d:-4100,u-span/2,z,d,w,h,color);
       if(low){rect(0,0,span,205);continue;}
       if(side===1){rect(0,0,3540,2650);rect(4640,0,3560,2650);rect(3540,2180,1100,470);continue;}
       if(side===3){rect(0,0,span,2650);continue;}
       let last=0;
       for(const loc of (onX?[2320,5880]:[2760])){
         const w=f.window,x=loc-w/2;
         rect(last,0,x-last,2650);
         rect(x,0,w,730);rect(x,2350,w,300);
         rect(x,730,w,1620,'#91bdcf',72);
         rect(x,712,w,55,rim,230);rect(x,2295,w,55,rim,148);
         for(const u of [x,loc-22,x+w-45])rect(u,765,45,1530,rim,148);
         rect(x,1930,w,40,rim,145);last=x+w;
       }
       rect(last,0,span-last,2650);
     }
     if(i+1<s.levels.length){
       for(let j=0;j<16;j++){
         const y=-2172+262*j,z=175*(j+1);
         box(-3840,y,z-120,1100,262,120,oak);
         box(-2800,y,z,42,42,820,rim);
         box(-2825,y,z+820,92,265,50,rim);
       }
     }else if(all)box(-4100,-2900,2650,8200,5800,100,ivory);
     const rug=f.seats.find(l=>l.type===1);
     if(rug)box(clamp(rug.x-1470,-2580,992),clamp(rug.y-970,-2690,750),3,2940,1940,9,'#a5b8af');
     for(const q of f.seats){
       function piece(x,y,z,w,d,h,col){
         for(let j=0;j<q.turn;j++){[x,y]=[-y-d,x];[w,d]=[d,w];}
         box(q.x+x,q.y+y,z,w,d,h,col);
       }
       if(q.type===0){
         piece(-980,-430,110,1960,870,242,'#476260');
         for(const x of [-795,5]){piece(x,-447,352,790,691,130,'#69918b');piece(x,254,352,790,205,490,'#719992');}
         for(const x of [-982,797])piece(x,-447,320,185,900,326,'#517570');
         piece(-703,130,482,365,136,283,'#deb67a');
       }else if(q.type===1){
         piece(-620,-340,548,1240,680,72,oak);
         for(const x of [-580,510])for(const y of [-300,230])piece(x,y,0,70,70,548,rim);
         piece(-390,-200,620,245,325,38,'#f6eadb');piece(-346,-173,658,164,258,8,rim);
       }else if(q.type===2){
         piece(-900,-594,60,1800,1188,223,oak);piece(-892,-590,282,1784,1180,163,'#faefe1');
         piece(-865,-580,446,1240,1160,87,'#7896ad');
         for(const y of [-515,34])piece(475,y,446,347,470,104,'#fffaf3');
       }else{
         piece(-590,-250,30,1180,500,1640,oak);
         for(const x of [-576,9])piece(x,-269,66,566,33,1570,'#c89d6b');
       }
     }
   });
   return faces;
 }
 function output(faces,name){
   let str='# Ductura Studio, mm\n',n=1,part=-1;
   const ids=new Map();
   for(const [pts,,id] of faces){
     const piece=id>3?id-3:id;
     if(part!==piece){part=piece;ids.clear();str+='o '+(['Stan','Osovina','Cahura','Prsten'][piece])+'\n';}
     const indices=pts.map(p=>{
       const key=p.map(x=>+x.toFixed(5)).join(' ');
       if(!ids.has(key)){ids.set(key,n++);str+='v '+key+'\n';}
       return ids.get(key);
     });
     str+='f '+indices.join(' ')+'\n';
   }
   download(new Blob([str],{type:'text/plain'}),name+'.obj');
 }
 // Small depth buffer handles through-holes, partially occluded risers, and
 // views from inside the room without assuming a global polygon order.
 const W=900,H=540;
 let off,oc,im,zbuf;
 function scene(c,s,room,preview=false,labels=true){
   if(!off){
     off=document.createElement('canvas');off.width=W;off.height=H;
     oc=off.getContext('2d');im=oc.createImageData(W,H);zbuf=new Float32Array(W*H);
   }
   const data=im.data,walk=room&&s.inside;
   zbuf.fill(Infinity);data.fill(0);
   const sin=Math.sin(s.yaw*rad),cos=Math.cos(s.yaw*rad),st=Math.sin(s.pitch*rad),ct=Math.cos(s.pitch*rad);
   const faces=room?flat(s):machine(s);
   let xl=Infinity,xr=-Infinity,yt=Infinity,yb=-Infinity;
   const projected=faces.map(([vs,color,id])=>[vs.map(([x,y,z])=>{
     if(walk){x-=s.x;y-=s.y;z-=s.z;}
     const a=x*cos-y*sin,b=x*sin+y*cos,h=-z*ct-b*st,d=b*ct-z*st;
     xl=Math.min(xl,a);xr=Math.max(xr,a);yt=Math.min(yt,h);yb=Math.max(yb,h);
     return [a,h,d];
   }),color,id]);
   const scale=s.zoom*Math.min((W-114)/(xr-xl),(H-122)/(yb-yt));
   const screen=([x,y,d])=>walk?[W/2+x*W*.68*s.zoom/d,H/2+y*W*.68*s.zoom/d,-1/d]:
     [W/2+(x-(xl+xr)/2)*scale,H/2+(y-(yt+yb)/2)*scale,d];
   const tri=([x,y,d],[u,v,e],[r,t,f],rgb,hatch)=>{
     const x0=Math.max(0,Math.ceil(Math.min(x,u,r))),x1=Math.min(W-1,Math.floor(Math.max(x,u,r)));
     const y0=Math.max(0,Math.ceil(Math.min(y,v,t))),y1=Math.min(H-1,Math.floor(Math.max(y,v,t)));
     const area=(u-x)*(t-y)-(v-y)*(r-x);
     if(Math.abs(area)<1e-8||x1<x0||y1<y0)return;
     const m=(t-y)/area,n=(x-r)/area,p=(y-v)/area,q=(u-x)/area;
     for(let j=y0;j<=y1;j++){
       let a=(x0-x)*m+(j-y)*n,b=(x0-x)*p+(j-y)*q,index=j*W+x0;
       for(let i=x0;i<=x1;i++,a+=m,b+=p,index++){
         if(a<-.000001||b<-.000001||a+b>1.000001)continue;
         const z=d+(e-d)*a+(f-d)*b;
         if(z>zbuf[index])continue;
         zbuf[index]=z;
         const shade=hatch&&((hatch%2?i+j:i+H-j)%10)<2?.66:1,k=index*4;
         data[k]=rgb[0]*shade;data[k+1]=rgb[1]*shade;data[k+2]=rgb[2]*shade;data[k+3]=255;
       }
     }
   };
   for(let [poly,color,id] of projected){
     if(walk){
       const clipped=[];
       for(let i=0;i<poly.length;i++){
         const a=poly[i],b=poly[(i+1)%poly.length];
         if(a[2]>=28)clipped.push(a);
         if((a[2]>=28)!==(b[2]>=28))clipped.push(a.map((x,j)=>x+(b[j]-x)*(28-a[2])/(b[2]-a[2])));
       }
       if(clipped.length<3)continue;
       poly=clipped;
     }
     const [a,b,g]=poly,x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=g[0]-a[0],v=g[1]-a[1],w=g[2]-a[2];
     const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
     const length=Math.hypot(nx,ny,nz)||1,sign=nz>0?-1:1;
     const light=(-.40*nx-.76*ny-.51*nz)*sign/length;
     const metallic=id>0&&id<4;
     const power=metallic?.53+.36*light:room?.79+.28*light:.97;
     const reflect=metallic?85*Math.max(0,1-Math.abs(light-.69))**22+30*(1-Math.abs(nz)/length)**3:0;
     const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)*power+reflect);
     const pts=poly.map(screen);
     for(let j=2;j<pts.length;j++)tri(pts[0],pts[j-1],pts[j],rgb,id>3?id:0);
   }
   oc.putImageData(im,0,0);
   if(preview){c.drawImage(off,0,0,600,360);return;}
   c.save();
   c.fillStyle=walk?'#a1c2d0':'#13171c';c.fillRect(0,0,600,360);
   if(!walk){
     c.fillStyle='#323942';
     for(let j=10;j<360;j+=20)for(let i=10;i<600;i+=20)c.fillRect(i,j,1,1);
   }
   c.drawImage(off,0,0,600,360);
   c.font='13px DM, sans-serif';c.textBaseline='middle';
   const label=(txt,y)=>{
     c.fillStyle='#101419de';c.fillRect(12,y-12,c.measureText(txt).width+18,24);
     c.fillStyle='#f0e2c6';c.fillText(txt,21,y);
   };
   if(labels){const [head,foot]=caption(s,room);label(head,25);label(foot,334);}
   c.restore();
 }
 // Natpisi prikaza (gornji i donji). Male usporedbe ih prikazuju ispod slike, čitljivom veličinom.
 function caption(s,room){
   const walk=room&&s.inside,F=room?null:fit(s);
   return [room?(walk?'Šetnja':s.single?levelName(s.level):s.levels.length===1?'Prizemlje':'Etaže · '+s.levels.length):(s.cut?'Presjek A-A':'Sklop')+'   /   Ø '+s.bore+' mm',
    room?(walk?'Visina   '+fmt(s.z/1000,2)+' m':'8,20 × 5,80 m    /    '+fmt(8.2*5.8,2)+' m² bruto po etaži'):(F.type+'    /    Δ ⌀ od '+F.min+' do '+F.max+' μm')];
 }
 const levelName=i=>i?i+'. kat':'Prizemlje';
 function mount(api,room){
   const {state:s,canvas,panel,tools,point,commit,paint,report}=api;
   const oldTouch=canvas.style.touchAction;canvas.style.touchAction='none';
   const prevIndex=canvas.getAttribute('tabindex');canvas.tabIndex=0;
   let selected=0,flight=null;
   const row=parent=>el('div','',parent,'engRow10');
   function action(parent,text,fn,active){
     const n=btn(text,fn,'engBtn10',parent);
     if(active!==undefined)n.setAttribute('aria-pressed',String(active));return n;
   }
   function refresh(label){commit(label);controls();}
   function range(obj,key,title,min,max,step=1,unit=' mm',after=()=>{}){
     const wrap=el('label','',panel,'engLabel10'),line=row(wrap);
     el('span',title,line);const value=el('strong','',line);
     const input=el('input','',wrap);input.type='range';input.min=min;input.max=max;input.step=step;input.value=obj[key];input.setAttribute('aria-label',title);
     const update=()=>{value.textContent=fmt(+input.value)+unit;};
     update();input.oninput=()=>{obj[key]=+input.value;update();after();paint();};
     input.onchange=()=>{obj[key]=+input.value;update();after();commit(title);};
   }
   function choice(obj,key,title,options,after=()=>{}){
     const wrap=el('label',title,panel,'engLabel10'),pick=el('select','',wrap);
     pick.setAttribute('aria-label',title);
     for(const [i,t] of options.entries()){const o=el('option',t,pick);o.value=i;o.selected=i===obj[key];}
     pick.onchange=()=>{obj[key]=+pick.value;after();refresh(title);};
   }
   function section(title){el('strong',title,panel,'engTitle10');}
   function mech(){
     section('Sklop · čahura na osovini');
     const parts=row(panel);
     ['Osovina','Čahura','Prsten'].forEach((label,i)=>{
       const bit=1<<i;
       action(parts,label,()=>{if(s.mask===bit){report('Barem jedan dio mora ostati vidljiv.');return;}s.mask^=bit;refresh(label);},!!(s.mask&bit));
     });
     range(s,'spread','Razmak dijelova',0,80);
     range(s,'bore','Nazivni promjer',20,50);
     range(s,'outer','Vanjski promjer čahure',60,94);
     range(s,'length','Duljina čahure',30,85);
     const fitReport=el('div','',panel,'engFit10');
     function update(){
       const f=fit(s),limits=(offset,tol)=>[offset-tol,offset+tol].map(n=>fmt(s.bore+n/1000,3)).join(' – ');
       fitReport.replaceChildren();el('strong',f.type,fitReport);
       el('small','Provrt  '+limits(s.hole,s.tolH)+' mm',fitReport);
       el('small','Osovina  '+limits(s.shaft,s.tolS)+' mm',fitReport);
       el('small','Razlika promjera  '+f.min+' do '+f.max+' μm',fitReport);
     }
     update();
     const dims=panel.querySelector('[aria-label="Nazivni promjer"]');
     dims.addEventListener('input',update);dims.addEventListener('change',update);
     for(const [key,txt] of [['hole','Odstupanje provrta'],['tolH','Provrt ±'],['shaft','Odstupanje osovine'],['tolS','Osovina ±']]){
       const tol=key.startsWith('tol');range(s,key,txt,tol?0:-90,tol?60:90,1,' μm',update);
     }
     el('small','Granice su zadane ručno. Model prikazuje srednje promjere bez deformacija.',panel);
     action(tools,s.cut?'Cijeli sklop':'Presjek',()=>{s.cut=!s.cut;refresh('Presjek');});
     action(tools,s.spread?'Sastavi':'Razmakni',()=>{s.spread=s.spread?0:30;refresh('Sastavljanje');});
   }
   function move(x,y,z=0){
     const a=rad*s.yaw;
     const step=(x||y)?Math.hypot(x,y):1,[nx,ny]=walk(s,clamp(s.x+(x*Math.cos(a)+y*Math.sin(a))*340/step,-9000,9000),clamp(s.y+(y*Math.cos(a)-x*Math.sin(a))*340/step,-9000,9000));
     s.x=nx;s.y=ny;
     s.z=clamp(s.z+z*250,200,15000);commit('Položaj promatrača');
   }
   function enter(){
     Object.assign(s,{yaw:0,pitch:9,zoom:1,x:0,y:-2360,z:1550+s.level*2800});
   }
   function home(){
     if(room&&s.inside)enter();else Object.assign(s,room?{yaw:32,pitch:35,zoom:1}:{yaw:323,pitch:24,zoom:1});
     refresh('Početni pogled');
   }
   function building(){
     const f=s.levels[s.level];
     action(tools,s.inside?'Pogled izvana':'Uđi u stan',()=>{s.inside=!s.inside;home();});
     if(s.inside){
       section('Slobodno kretanje');
       el('small','Povuci pogled po slici. Kreći se gumbima ili tipkama W A S D. Q i E mijenjaju visinu. Zidovi su čvrsti, a kroz vrata se prolazi.',panel);
       const keys=row(panel);
       for(const [label,x,y,z] of [['Naprijed',0,1],['Natrag',0,-1],['Lijevo',-1,0],['Desno',1,0],['Više',0,0,1],['Niže',0,0,-1]])action(keys,label,()=>move(x,y,z));
     }else{
       section('Etaže i stubište');
       const floorBar=row(panel);
       action(floorBar,'Dodaj kat',()=>{
         s.levels.push(structuredClone(f));s.level=s.levels.length-1;s.single=false;refresh('Novi kat');
       }).disabled=s.levels.length>=4;
       action(floorBar,'Ukloni najviši kat',()=>{s.levels.pop();s.level=Math.min(s.level,s.levels.length-1);refresh('Uklonjen kat');}).disabled=s.levels.length===1;
       if(s.levels.length>1){
         action(tools,s.single?'Sve etaže':'Samo odabrana',()=>{s.single=!s.single;refresh('Prikaz etaža');});
         if(!s.single)range(s,'gap','Razmak u prikazu',0,2400,100);
         el('small','Stubište povezuje etaže. Razmak je vidljiv samo u vanjskom prikazu.',panel);
       }
     }
     choice(s,'level','Uredi etažu',s.levels.map((_,i)=>levelName(i)),()=>{selected=0;if(s.inside)enter();else s.single=true;});
     range(f,'window','Širina prozora',700,2450,50);
     choice(f,'wall','Zidovi',['Vapno','Kadulja','Siva glina']);
     choice(f,'finish','Pod',['Hrast','Kamen','Orah']);
     section('Namještaj');
     const types=['Kauč','Stol','Krevet','Ormar'];
     if(f.seats.length){
       selected=clamp(selected,0,f.seats.length-1);
       const list=el('select','',panel);list.setAttribute('aria-label','Odabrani komad');
       for(const [i,q] of f.seats.entries()){const o=el('option',(i+1)+'. '+types[q.type],list);o.selected=i===selected;}
       list.onchange=()=>{selected=list.selectedIndex;controls();};
       const q=f.seats[selected];
       choice(q,'type','Vrsta',types);
       range(q,'x','Pomak X',-2400,3400,10);range(q,'y','Pomak Y',-2200,2200,10);
       const group=row(panel);
       action(group,'Zakreni 90°',()=>{q.turn=(q.turn+1)%4;refresh('Okret namještaja');});
       action(group,'Ukloni',()=>{f.seats.splice(selected,1);refresh('Uklonjen komad');});
     }
     action(panel,'Dodaj namještaj',()=>{selected=f.seats.length;f.seats.push({x:0,y:0,type:3,turn:0});refresh('Novi komad');}).disabled=f.seats.length>=16;
     el('small','Provjeri razmake namještaja i zidova u prikazu odozgo. Automatsko izbjegavanje preklapanja nije uključeno.',panel);
   }
   function controls(){
     panel.replaceChildren();tools.replaceChildren();
     if(room)building();else mech();
     action(tools,'Pogled odozgo',()=>{if(room)s.inside=false;s.yaw=0;s.pitch=89;s.zoom=1;refresh('Odozgo');});
     action(tools,'Početni pogled',home);
     action(tools,'OBJ',()=>output(room?flat(s,true):machine(s),room?'Stan':'Sklop'));
     const amount=row(panel);
     for(const [label,mult] of [['Umanji',1/1.18],['Povećaj',1.18]])action(amount,label,()=>{s.zoom=clamp(s.zoom*mult,.55,2.4);commit(label);});
     el('small',room?'Izvoz obuhvaća sve etaže u stvarnom razmaku i sve zidove.':'Izvoz obuhvaća vidljive dijelove u prikazanom položaju i presjeku.',panel);
   }
   function end(e){
     if(!flight||e.pointerId!==flight.id)return;
     const changed=flight.pitch!==s.pitch||flight.yaw!==s.yaw;flight=null;
     if(changed)commit('Smjer pogleda');
   }
   canvas.onpointerdown=e=>{
     if(flight||e.button!==0)return;
     canvas.focus({preventScroll:true});const [x,y]=point(e);flight={id:e.pointerId,x,y,yaw:s.yaw,pitch:s.pitch};
     canvas.setPointerCapture(e.pointerId);
   };
   canvas.onpointermove=e=>{
     if(!flight||e.pointerId!==flight.id)return;
     const [x,y]=point(e);
     s.yaw=wrap(flight.yaw+(room&&s.inside?-1:1)*(x-flight.x)*.39);
     s.pitch=clamp(flight.pitch+(room&&s.inside?-1:1)*(y-flight.y)*.3,room&&s.inside?-75:0,89);paint();
   };
   canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;
   function key(e){
     if(!room||!s.inside||e.ctrlKey||e.altKey||e.metaKey||!canvas.isConnected||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
     const dir=({w:[0,1],a:[-1,0],s:[0,-1],d:[1,0],e:[0,0,1],q:[0,0,-1]})[e.key.toLowerCase()];
     if(dir){e.preventDefault();move(...dir);}
   }
   document.addEventListener('keydown',key);controls();
   return ()=>{
     document.removeEventListener('keydown',key);canvas.style.touchAction=oldTouch;
     if(prevIndex==null)canvas.removeAttribute('tabindex');else canvas.setAttribute('tabindex',prevIndex);
     canvas.onpointerup=canvas.onpointercancel=canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
   };
 }
 tech.paint=(c,s)=>scene(c,s,false);arch.paint=(c,s)=>scene(c,s,true);
 tech.mount=api=>mount(api,false);arch.mount=api=>mount(api,true);
 tech.preview=(c,s)=>scene(c,s,false,true);arch.preview=(c,s)=>scene(c,s,true,true);
 tech.plain=(c,s)=>scene(c,s,false,false,false);arch.plain=(c,s)=>scene(c,s,true,false,false);
 tech.caption=s=>caption(s,false);arch.caption=s=>caption(s,true);
 tech.faces=s=>machine(s);arch.faces=s=>flat(s);
 registerStudio10('tech',tech);registerStudio10('arch',arch);
 if(typeof module!=='undefined')module.exports={tech,arch,fit,machine,flat,output,walk,hitsWall};
})();
