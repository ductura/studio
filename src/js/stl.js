'use strict';
// STL za 3D ispis: čitanje binarnog i tekstualnog zapisa (nepouzdan ulaz) i pisanje binarnog u milimetrima.
// Učitava se na zahtjev (skupina 'stl'). STL nema jedinicu ni zajedničke vrhove, pa se jednaki vrhovi ovdje spajaju.
const Stl=(()=>{
 const LIMIT={bytes:12e6,faces:32000,vertices:40000};// iste granice trokuta i vrhova kao Mesh.validate
 const count=n=>n.toLocaleString('hr-HR');
 const fail=(code,message)=>Object.assign(Error(code),{userMessage:message});
 const tooMany=n=>fail('count','Model ima '+count(n)+' trokuta, a granica je '+count(LIMIT.faces)+'. U programu za 3D modeliranje smanji broj trokuta pa pokušaj ponovno.');
 const broken=why=>fail('broken','STL datoteka je oštećena: '+why+' Izvezi je ponovno iz izvornog programa.');
 const tooBig=()=>fail('bytes','STL datoteka može imati najviše '+LIMIT.bytes/1e6+' MB.');
 // Mreža iz višekuta sa spojenim vrhovima (na 1e-5 mm). Trokuti kojima se dva vrha poklapaju ispadaju.
 function builder(){
   const vertices=[],faces=[],ids=new Map();let skipped=0;
   const id=p=>{
     const v=p.map(n=>Math.round(n*1e5)/1e5||0),k=v.join(' ');
     let i=ids.get(k);if(i===undefined){i=vertices.length;ids.set(k,i);vertices.push(v);}
     return i;
   };
   return {vertices,faces,add(a,b,c){const f=[id(a),id(b),id(c)];if(f[0]===f[1]||f[1]===f[2]||f[0]===f[2])skipped++;else faces.push(f);},skipped:()=>skipped};
 }
 function read(buffer){
   if(!buffer.byteLength)throw broken('prazna je.');
   if(buffer.byteLength>LIMIT.bytes)throw tooBig();
   const bytes=new Uint8Array(buffer),view=new DataView(buffer),size=bytes.length;
   const n=size>=84?view.getUint32(80,true):0,exact=size>=84&&size===84+50*n;
   // Neki programi i binarnu datoteku započinju riječju "solid", pa najprije odlučuje točna duljina.
   const start=new TextDecoder('latin1').decode(bytes.subarray(0,1024));
   const build=builder();
   if(!exact&&/^\s*solid\b/i.test(start)&&(size<84||/\bfacet\b|\bendsolid\b/i.test(start)))ascii(new TextDecoder('latin1').decode(bytes),build);
   else{
     if(size<84)throw broken('prekratka je.');
     if(!n)throw broken('ne sadrži nijedan trokut.');
     if(size<84+50*n)throw broken('zapisano je '+count(n)+' trokuta, a podataka ima za '+count(Math.floor((size-84)/50))+'.');
     if(n>LIMIT.faces)throw tooMany(n);
     for(let i=0;i<n;i++){
       const p=[0,1,2].map(k=>[0,1,2].map(j=>view.getFloat32(84+50*i+12+12*k+4*j,true)));
       if(!p.flat().every(valid))throw broken('trokut '+count(i+1)+' ima neispravnu koordinatu.');
       build.add(...p);
     }
   }
   const {vertices,faces}=build;
   if(!faces.length)throw broken('nema nijednog trokuta s površinom.');
   if(vertices.length>LIMIT.vertices)throw fail('count','Model ima '+count(vertices.length)+' vrhova, a granica je '+count(LIMIT.vertices)+'. Smanji broj trokuta pa pokušaj ponovno.');
   const mesh={vertices,faces};Mesh.validate(mesh);
   return {mesh,skipped:build.skipped(),...check(mesh),size:extent(vertices)};
 }
 const valid=v=>Number.isFinite(v)&&Math.abs(v)<1e8;
 function ascii(text,build){
   const total=(text.match(/\bendfacet\b/gi)||[]).length,opened=(text.match(/\bfacet\s+normal\b/gi)||[]).length;
   if(!opened)throw broken('ne sadrži nijedan trokut.');
   if(total!==opened)throw broken('zadnji trokut nije dovršen.');
   if(!/\bendsolid\b/i.test(text.slice(-2000)))throw broken('nedostaje završetak (endsolid).');
   if(total>LIMIT.faces)throw tooMany(total);
   // Točan broj riječi između ključnih riječi: oštećen zapis ne može natjerati izraz da pretražuje ostatak datoteke.
   const vertex='\\s+vertex\\s+([-+.\\de]+)\\s+([-+.\\de]+)\\s+([-+.\\de]+)';
   const facet=new RegExp('\\bfacet\\s+normal(?:\\s+\\S+){3}\\s+outer\\s+loop'+vertex.repeat(3)+'\\s+endloop\\s+endfacet\\b','gi');
   let i=0;
   for(const m of text.matchAll(facet)){
     const v=m.slice(1).map(Number);i++;
     if(!v.every(valid))throw broken('trokut '+count(i)+' ima neispravnu koordinatu.');
     build.add(v.slice(0,3),v.slice(3,6),v.slice(6));
   }
   if(i!==total)throw broken('pročitano je '+count(i)+' od '+count(total)+' trokuta.');
 }
 function extent(vertices){
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(const v of vertices)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}
   return hi.map((n,j)=>n-lo[j]);
 }
 // Zatvoren model: svaki brid dijeli paran broj trokuta, jednako puta u oba smjera.
 // open = bridovi kojima nedostaje susjed; turned = bridovi između suprotno okrenutih trokuta; shared = bridovi na kojima se dodiruju dva tijela.
 function check({faces,vertices}){
   const edges=new Map(),n=vertices.length;
   for(const f of faces)for(let i=0;i<3;i++){
     const a=f[i],b=f[(i+1)%3],k=Math.min(a,b)*n+Math.max(a,b),e=edges.get(k);
     const d=a<b?1:-1;if(e){e[0]++;e[1]+=d;}else edges.set(k,[1,d]);
   }
   let open=0,turned=0,shared=0;for(const [all,sum] of edges.values()){if(all%2)open++;else if(sum)turned++;if(all>2)shared++;}
   return {open,turned,shared,closed:!open&&!turned};
 }
 const signed=(v,[a,b,c])=>{const [p,q,r]=[v[a],v[b],v[c]];return (p[0]*(q[1]*r[2]-q[2]*r[1])-p[1]*(q[0]*r[2]-q[2]*r[0])+p[2]*(q[0]*r[1]-q[1]*r[0]))/6;};
 // Višekut u trokute: konveksan u lepezu, udubljen odsijecanjem uha u ravnini s najvećom projekcijom.
 function triangles(p){
   if(p.length===3)return [p];
   const normal=[0,0,0];
   for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];for(let j=0;j<3;j++){const u=(j+1)%3,v=(j+2)%3;normal[j]+=(a[u]-b[u])*(a[v]+b[v]);}}
   const drop=normal.reduce((m,x,j)=>Math.abs(x)>Math.abs(normal[m])?j:m,0),sign=normal[drop]<0?-1:1,u=(drop+1)%3,v=(drop+2)%3;
   const cross=(a,b,c)=>sign*((b[u]-a[u])*(c[v]-a[v])-(b[v]-a[v])*(c[u]-a[u]));
   const rest=p.slice(),out=[];
   if(rest.every((b,i)=>cross(rest.at(i-1),b,rest[(i+1)%rest.length])>=-1e-9)){for(let i=1;i<p.length-1;i++)out.push([p[0],p[i],p[i+1]]);return out;}
   while(rest.length>3){
     const ear=rest.findIndex((b,i)=>{
       const a=rest.at(i-1),c=rest[(i+1)%rest.length];
       return cross(a,b,c)>0&&!rest.some(t=>t!==a&&t!==b&&t!==c&&cross(a,b,t)>=0&&cross(b,c,t)>=0&&cross(c,a,t)>=0);
     }),i=ear<0?1:ear;
     out.push([rest.at(i-1),rest[i],rest[(i+1)%rest.length]]);rest.splice(i,1);
   }
   out.push(rest);return out;
 }
 // Vanjska strana plohe mora gledati van. Tijela iz crteža okreću se svako za sebe jer smjer ovisi o potezu.
 function orient(mesh){
   const {vertices,faces}=mesh,up=vertices.map((_,i)=>i);
   const root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};
   for(const f of faces){up[root(f[1])]=root(f[0]);up[root(f[2])]=root(f[0]);}
   const sum=new Map();
   for(const f of faces)sum.set(root(f[0]),(sum.get(root(f[0]))||0)+signed(vertices,f));
   for(const f of faces)if(sum.get(root(f[0]))<0)f.reverse();
 }
 // Uvezen model: tijela su plohe povezane bridovima. Vanjsko tijelo okrenuto prema unutra ispravlja se, a šupljina unutar
 // drugog tijela s razlogom ima suprotan smjer. Gdje se to ne može pouzdano odrediti, ništa se ne mijenja i to se kaže.
 function orientImported(mesh){
   const {vertices,faces}=mesh,n=vertices.length,up=faces.map((_,i)=>i),edges=new Map();
   const root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};
   faces.forEach((f,i)=>{for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],k=Math.min(a,b)*n+Math.max(a,b),e=edges.get(k);if(e)e.push(i);else edges.set(k,[i]);}});
   for(const e of edges.values())if(e.length===2)up[root(e[1])]=root(e[0]);
   const bodies=new Map();
   faces.forEach((f,i)=>{const k=root(i);let b=bodies.get(k);if(!b)bodies.set(k,b={faces:[],volume:0,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],kids:[],parent:null,doubt:false});
     b.faces.push(i);b.volume+=signed(vertices,f);for(const v of f)for(let j=0;j<3;j++){b.lo[j]=Math.min(b.lo[j],vertices[v][j]);b.hi[j]=Math.max(b.hi[j],vertices[v][j]);}});
   const list=[...bodies.values()],negative=list.some(b=>b.volume<0);
   const giveUp=()=>({turned:[],unsure:negative});
   if(list.length>500||!list.every(b=>check({vertices,faces:b.faces.map(i=>faces[i])}).closed))return giveUp();
   // Neparan broj probijenih ploha na zraci znači da je točka unutar tijela.
   const inside=(p,body)=>{
     const d=[1,.0137,.00719];let hits=0;
     for(const i of body.faces){
       const [a,b,c]=faces[i].map(k=>vertices[k]),e=[0,1,2].map(j=>b[j]-a[j]),g=[0,1,2].map(j=>c[j]-a[j]),t=[0,1,2].map(j=>p[j]-a[j]);
       const cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
       const h=cross(d,g),det=dot(e,h);if(Math.abs(det)<1e-12)continue;
       const u=dot(t,h)/det,q=cross(t,e),v=dot(d,q)/det;if(u>=0&&v>=0&&u+v<=1&&dot(g,q)/det>1e-9)hits++;
     }
     return hits%2===1;
   };
   for(const b of list){
     const sample=[...new Set(b.faces.flatMap(i=>faces[i]))],step=Math.max(1,Math.floor(sample.length/8));
     for(const o of list){
       if(o===b||[0,1,2].some(j=>b.lo[j]<o.lo[j]||b.hi[j]>o.hi[j]))continue;
       let yes=0,all=0;for(let i=0;i<sample.length;i+=step){all++;if(inside(vertices[sample[i]],o))yes++;}
       if(yes&&yes<all)b.doubt=true;else if(yes&&(!b.parent||Math.abs(o.volume)<Math.abs(b.parent.volume)))b.parent=o;
     }
   }
   for(const b of list)if(b.parent&&b.parent!==b&&b.parent.parent!==b)b.parent.kids.push(b);else b.parent=null;
   const alternates=b=>b.kids.every(k=>!k.doubt&&k.volume*b.volume<0&&alternates(k));
   const flip=new Set(),mark=(b,deep)=>{flip.add(b);if(deep)b.kids.forEach(k=>mark(k,true));};
   for(const b of list)if(!b.parent&&!b.doubt&&b.volume<0)mark(b,alternates(b));
   const depth=b=>b.parent?1+depth(b.parent):0,sign=b=>Math.sign(b.volume)*(flip.has(b)?-1:1);
   const unsure=list.some(b=>b.doubt?negative:sign(b)!==(depth(b)%2?-1:1)&&sign(b)!==0);
   const turned=[];for(const b of flip)for(const i of b.faces){faces[i].reverse();turned.push(i);}
   return {turned,unsure};
 }
 function write(polygons,{scale=1,whole=false}={}){
   const build=builder();
   const from=[];// kojem višekutu pripada koji trokut
   polygons.forEach((p,i)=>{for(const t of triangles(p.map(v=>v.map(n=>n/scale)))){const had=build.faces.length;build.add(...t);if(build.faces.length>had)from.push(i);}});
   const mesh={vertices:build.vertices,faces:build.faces},state=check(mesh);
   if(!mesh.faces.length)throw fail('empty','Model nema ploha za izvoz.');
   let flipped=[],unsure=false;
   if(state.closed){
     if(!whole)orient(mesh);
     else{const r=orientImported(mesh);flipped=[...new Set(r.turned.map(i=>from[i]))];unsure=r.unsure;}
   }
   const buffer=new ArrayBuffer(84+50*mesh.faces.length),view=new DataView(buffer);
   new Uint8Array(buffer).set(new TextEncoder().encode('Ductura Studio, mm'));// ne smije početi riječju "solid"
   view.setUint32(80,mesh.faces.length,true);
   mesh.faces.forEach((f,i)=>{
     const [a,b,c]=f.map(k=>mesh.vertices[k]),p=b.map((n,j)=>n-a[j]),q=c.map((n,j)=>n-a[j]);
     const n=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],r=Math.hypot(...n)||1;
     [n.map(x=>x/r),a,b,c].flat().forEach((x,j)=>view.setFloat32(84+50*i+4*j,x,true));
   });
   return {buffer,count:mesh.faces.length,size:extent(mesh.vertices),flipped,unsure,...state};
 }
 const sizeText=size=>size.map(n=>Design.nice(n,n<10?2:1)).join(' × ')+' mm';
 const warning=s=>s.open?'Model nije zatvoren (otvorenih bridova: '+count(s.open)+'). Program za 3D ispis možda ga neće ispravno ispuniti.':
   s.turned?'Dio ploha okrenut je prema unutra. Program za 3D ispis možda ga neće ispravno ispuniti.':
   s.unsure?'Smjer ploha nekih tijela ne može se pouzdano odrediti, pa su ostavljena kakva su. Provjeri model u programu u kojem je izrađen.':
   s.shared?'Model ima više zatvorenih dijelova koji se dodiruju. Program za 3D ispis obično ih spaja.':'';
 // OBJ uvezenog modela: iste plohe, naopako okrenut model ispravljen i isto upozorenje kao za STL.
 function forObj(mesh){
   let state;try{state=write(mesh.faces.map(f=>f.map(i=>mesh.vertices[i])),{whole:true});}catch{return {mesh,warning:''};}
   const turned=new Set(state.flipped);
   return {mesh:turned.size?{vertices:mesh.vertices,faces:mesh.faces.map((f,i)=>turned.has(i)?[...f].reverse():f)}:mesh,warning:warning(state)};
 }
 return {LIMIT,tooBig,read,write,forObj,check,triangles,sizeText,warning};
})();
// Uvoz (imports.js): datoteka u mrežu za 3D prikaz, opis i upozorenje. Veličina se provjerava prije čitanja u memoriju.
async function readStl(file){
 if(file.size>Stl.LIMIT.bytes)throw Stl.tooBig();
 const r=Stl.read(await file.arrayBuffer());
 return {mesh:r.mesh,warning:Stl.warning(r),text:r.mesh.faces.length.toLocaleString('hr-HR')+' trokuta · '+Stl.sizeText(r.size)+(r.skipped?' · izostavljeno trokuta bez površine: '+r.skipped:'')+' · STL ne zapisuje jedinicu, mjere se čitaju kao milimetri'};
}
// Izvoz modela iz 3D prikaza (m) ili popisa ploha ({faces}); scale je nazivnik mjerila. Vraća poruku za sučelje.
async function saveStl(m,{scale=1,name='Model'}={}){
 const mesh=m.faces?null:Mesh.create(m);
 const file=Stl.write(mesh?mesh.faces.map(f=>f.map(i=>mesh.vertices[i])):m.faces,{scale,whole:m.shape==='obj'});
 download(new Blob([file.buffer],{type:'model/stl'}),name+'.stl');
 const text='STL je izvezen · '+Stl.sizeText(file.size)+(scale>1?' u mjerilu 1 : '+scale:'')+'. '+Stl.warning(file);
 toast(text.trim(),!Stl.warning(file));return text.trim();
}
async function saveObj(m){
 const r=Stl.forObj(Mesh.create(m));
 download(new Blob([Mesh.obj(r.mesh)],{type:'text/plain'}),'Model.obj');
 const text=('OBJ je izvezen. '+r.warning).trim();toast(text,!r.warning);return text;
}
if(typeof module!=='undefined')module.exports=Stl;
