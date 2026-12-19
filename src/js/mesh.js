'use strict';
// Coordinates are in millimetres. Independent faces keep the OBJ neutral and editable.
const Mesh=(()=>{
 const pi=Math.PI;
 function read(text){
  const vertices=[],faces=[];
  for(const raw of text.split(/\r?\n/)){
    const [tag,...args]=raw.split('#')[0].trim().split(/\s+/);
    if(tag==='v'){
      const v=args.slice(0,3).map(Number);
      if(v.length!==3||!validPoint(v))throw Error('vertex');vertices.push(v);
    }else if(tag==='f'){
      const f=args.map(q=>{const v=Number(q.split('/')[0]);return v<0?vertices.length+v:v-1;});
      if(!validFace(f,vertices.length))throw Error('face');
      faces.push(f);
    }
    if(vertices.length>40000||faces.length>32000)throw Error('size');
  }
  const mesh={vertices,faces};validate(mesh);return mesh;
 }
 const validPoint=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<1e8);
 const validFace=(f,n)=>Array.isArray(f)&&f.length>=3&&f.length<=512&&f.every(i=>Number.isInteger(i)&&i>=0&&i<n);
 function validate(m){
   if(!Array.isArray(m.vertices)||m.vertices.length<3||m.vertices.length>40000||!m.vertices.every(validPoint)||!Array.isArray(m.faces)||!m.faces.length||m.faces.length>32000||!m.faces.every(f=>validFace(f,m.vertices.length)))throw Error('mesh');
 }
 function obj(mesh){
   return ['# Ductura Studio',...mesh.vertices.map(p=>'v '+p.map(n=>Math.round(n*1e5)/1e5).join(' ')),...mesh.faces.map(f=>'f '+f.map(i=>i+1).join(' '))].join('\n')+'\n';
 }
 // Five convex regions share their edges. Triangulate the caps around each
 // through-hole, then add side faces only at the outside and inside rims.
 function plate(depth,bore=30,side=8){
   const vertices=[],faces=[],ids=new Map(),edges=new Map();
   function index(x,y){
     const key=x+','+y;
     if(!ids.has(key)){
       ids.set(key,vertices.length);vertices.push([x/4,y/4,0],[x/4,y/4,depth]);
     }
     return ids.get(key);
   }
   function cap(a,b,c){faces.push([a+1,b+1,c+1],[c,b,a]);}
   function region(poly,cx,cy,r,n){
     const ring=Array.from({length:n},(_,i)=>index(cx+r*Math.cos(i*2*pi/n),cy+r*Math.sin(i*2*pi/n)));
     const get=i=>ring[(i%n+n)%n];
     const angle=([x,y])=>Math.round(Math.atan2(y-cy,x-cx)*n/(2*pi));
     for(let i=0;i<n;i++)faces.push([get(i+1),get(i),get(i)+1,get(i+1)+1]);
     for(let i=0;i<poly.length;i++){
       const p=poly[i],q=poly[(i+1)%poly.length],a=index(...p),b=index(...q);
       const key=[Math.min(a,b),Math.max(a,b)].join('/');
       if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);
       const u=angle(p);let v=angle(q);if(v<u)v+=n;
       const mid=Math.round((u+v)/2);
       cap(a,b,get(mid));
       for(let j=u;j<v;j++)cap(j<mid?a:b,get(j+1),get(j));
     }
   }
   region([[-110,-82],[-75,-117],[75,-117],[110,-82],[110,0],[110,82],[75,117],[-75,117],[-110,82],[-110,0]],0,0,bore*2,80);
   for(const sx of [-1,1])for(const sy of [-1,1]){
     const poly=[[110,0],[230,0],[230,62],[210,82],[110,82]].map(([x,y])=>[x*sx,y*sy]);
     if(sx*sy<0)poly.reverse();region(poly,168*sx,40*sy,side*2,40);
   }
   for(const [a,b] of edges.values())faces.push([a,b,b+1,a+1]);
   return {vertices,faces};
 }
 function create(m){
   if(m.shape==='plate')return plate(m.depth,m.bore,m.side);
   if(m.shape==='obj')return m.mesh;
   const v=[],f=[];
   const point=(...p)=>v.push(p)-1;
   function prism(pts,h,offset=0){
     const n=pts.length,i=v.length;
     for(const z of [0,h])for(const [x,y] of pts)point(x,y,z+offset);
     const bottom=pts.map((_,k)=>i+k);
     f.push(bottom.slice().reverse(),bottom.map(a=>a+n));
     for(let k=0;k<n;k++){const a=i+k,b=i+(k+1)%n;f.push([a,b,b+n,a+n]);}
   }
   if(m.shape==='walls'){
     const ys=m.walls.flatMap(w=>[w[1],w[3]]);
     const cut=(Math.min(...ys)+Math.max(...ys))/2;
     for(const [x,y,u,w,t] of m.walls){
       const r=Math.hypot(u-x,w-y);if(!r)continue;
       const a=(w-y)/r*t/2,b=-(u-x)/r*t/2;
       let poly=[[x+a,y+b],[u+a,w+b],[u-a,w-b],[x-a,y-b]];
       if(m.section){
         const clipped=[];
         for(let j=0;j<4;j++){
           const p=poly[j],q=poly[(j+1)%4];
           if(p[1]<=cut)clipped.push(p);
           if((p[1]<=cut)!==(q[1]<=cut))clipped.push([p[0]+(cut-p[1])*(q[0]-p[0])/(q[1]-p[1]),cut]);
         }
         if(clipped.length<3)continue;
         poly=clipped;
       }
       for(let floor=0;floor<(m.floors||1);floor++)prism(poly,m.depth,floor*(m.depth+(m.gap||0)));
     }
   }else if(m.shape==='parts'){
     for(const poly of m.polys)prism(poly,m.depth);
   }else if(m.shape==='vase'){
     const n=44;
     const rings=[];
     for(let j=0;j<=32;j++){
       const t=j/32;
       const rad=m.size*(.46+.47*Math.sin(t**.84*pi)+.14*Math.sin(t*pi*2)-.33*Math.exp(-((t-.8)**2)/.013)+.10*t**12);
       rings.push([rad,m.depth*t]);
     }
     rings.push(...rings.slice(1).reverse().map(([r,h])=>[Math.max(1,r-4),h]));
     for(const [r,h] of rings)for(let k=0;k<n;k++)point(Math.cos(k*2*pi/n)*r,Math.sin(k*2*pi/n)*r,h);
     for(let j=1;j<rings.length;j++)for(let k=0;k<n;k++){const a=(j-1)*n+k,b=(j-1)*n+(k+1)%n;f.push([a,b,b+n,a+n]);}
     const cap=Array.from({length:n},(_,i)=>i);
     f.push(cap.slice().reverse(),cap.map(i=>i+n*(rings.length-1)));
   }else{
     const n=m.teeth*4;
     for(let i=0;i<n;i++){
       const a=i*2*pi/n,r=i%4<2?m.size*.79:m.size;
       for(const [radius,z] of [[r,0],[r,m.depth],[m.size*.32,m.depth],[m.size*.32,0]])point(radius*Math.cos(a),radius*Math.sin(a),z);
     }
     for(let i=0;i<n;i++)for(let j=0;j<4;j++){
       const a=4*i,b=4*((i+1)%n),k=(j+1)%4;f.push([a+j,b+j,b+k,a+k]);
     }
   }
   return {vertices:v,faces:f};
 }
 function fromDrawing(strokes,arch){
   let walls=[],polys=[];
   for(const s of strokes){
     if(s.tool==='eraser')return null;
     if(!arch&&s.g==='rect'&&s.p.length===5)polys.push(s.p.slice(0,4).map(([x,y])=>[x/4,-y/4]));
     if(!arch&&s.g==='circle'&&s.p.length===129)polys.push(s.p.slice(0,-1).filter((_,j)=>j%2===0).map(([x,y])=>[x/4,-y/4]));
     if(arch&&['wall','room'].includes(s.g))for(let i=1;i<s.p.length;i++){
       const [x,y]=s.p[i-1],[u,v]=s.p[i];
       if(x!==u||y!==v)walls.push([x,-y,u,-v,s.w].map(x=>x*12.5));
     }
   }
   if(walls.length)return {shape:'walls',walls,depth:2700,tilt:51};
   if(polys.length)return {shape:'parts',polys,depth:10,tilt:33};
   return null;
 }
 function render(c,m){
   const mesh=create(m);
   if(!mesh.vertices.length)return;
   const extent=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
   for(const p of mesh.vertices)for(let j=0;j<3;j++){extent[j][0]=Math.min(extent[j][0],p[j]);extent[j][1]=Math.max(extent[j][1],p[j]);}
   const [cx,cy,cz]=extent.map(([a,b])=>(a+b)/2);
   const yaw=m.turn*pi/180,tilt=m.tilt*pi/180;
   let dx=0,dy=0;
   const pts=mesh.vertices.map(([x,y,z])=>{
     x-=cx;y-=cy;z-=cz;
     const a=x*Math.cos(yaw)-y*Math.sin(yaw),b=x*Math.sin(yaw)+y*Math.cos(yaw);
     const h=-z*Math.cos(tilt)-b*Math.sin(tilt),depth=z*Math.sin(tilt)-b*Math.cos(tilt);
     dx=Math.max(dx,Math.abs(a));dy=Math.max(dy,Math.abs(h));
     return [a,h,depth];
   });
   const ordered=mesh.faces.map(face=>{
     const [a,b,d]=face.map(i=>pts[i]);
     const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2];
     const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
     const light=(nz<0?-1:1)*(-.46*nx-.67*ny+.54*nz)/(Math.hypot(nx,ny,nz)||1);
     return {face,light,depth:face.reduce((s,i)=>s+pts[i][2],0)/face.length};
   }).sort((a,b)=>a.depth-b.depth);
   c.save();c.scale(...Array(2).fill(Math.min(257/(dx||1),146/(dy||1))));
   const fac=Math.min(257/(dx||1),146/(dy||1));
   const base=m.shape==='vase'?[241,160,119]:m.shape==='walls'?[238,222,193]:[137,191,224];
   for(const {face,light} of ordered){
     c.beginPath();face.forEach((i,j)=>{if(j)c.lineTo(pts[i][0],pts[i][1]);else c.moveTo(pts[i][0],pts[i][1]);});c.closePath();
     c.fillStyle='rgb('+base.map(k=>Math.round(k*(.43+.58*Math.max(-.43,light)))).join(',')+')';
     if(!m.wire)c.fill();
     const blend=m.shape==='vase'||m.shape==='plate';
     c.strokeStyle=m.wire?'#e6c997a8':blend?c.fillStyle:'#10171e99';c.lineWidth=(m.wire?.74:blend?.77:1.04)/fac;c.stroke();
   }
   c.restore();
 }
 return {read,validate,obj,create,fromDrawing,render};
})();
if(typeof module!=='undefined')module.exports=Mesh;
