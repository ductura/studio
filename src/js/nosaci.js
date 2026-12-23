'use strict';
// Statika nosača: plane beams, frames and trusses. Pure functions, no DOM.
//
// Model (plain data, units kN, m, kNm; angles in degrees, counter-clockwise from +x):
//  nodes   {x,y,s,g,h}         s: 0 free, 1 fixed, 2 pinned, 3 roller; g: direction in which the roller moves (0 = horizontal);
//                              h: internal hinge, every member end in the node is released
//  members {a,b,ha,hb,E,A,I,n} from node a to node b; ha, hb: hinge at one end only; E in GPa, A in cm², I in cm⁴; n: section name
//  loads   {k:'F',at,i,d,v,g}  force v in direction g; at: 'n' node or 'm' member i at distance d from its start
//          {k:'M',at,i,d,v}    moment, counter-clockwise positive
//          {k:'q',i,d1,d2,q1,q2,dir}  linear load on member i between d1 and d2; dir: 0 vertical (positive down) per metre
//                              of member, 1 perpendicular to the member (positive towards its lower side), 2 vertical per
//                              metre of horizontal projection, 3 horizontal (positive right)
//
// Sign convention (stated in the UI as well): seen from the start of a member towards its end, the lower side is on the right.
// N > 0 is tension; V > 0 turns the cut-off part clockwise; M > 0 puts the lower side in tension. So V = dM/dx.
//
// Method: a rank check of the equilibrium matrix decides whether the structure is a mechanism and how many times it is
// indeterminate (geometry only, independent of stiffness). Then the displacement method (Euler-Bernoulli, small
// displacements, no shear deformation) gives end forces, and every diagram is an exact piecewise polynomial.
const NosaciCore=()=>{
const LIMIT={nodes:40,members:60,loads:60,coord:500,force:1e6};
const fin=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const rad=g=>g*Math.PI/180;
// cos and sin without rounding noise at multiples of 90°.
const cis=g=>{const c=Math.cos(rad(g)),s=Math.sin(rad(g));return [Math.abs(c)<1e-12?0:c,Math.abs(s)<1e-12?0:s];};
const letter=i=>String.fromCharCode(65+i%26)+(i>=26?Math.floor(i/26):'');
const length=(s,m)=>Math.hypot(s.nodes[m.b].x-s.nodes[m.a].x,s.nodes[m.b].y-s.nodes[m.a].y);
function valid(s){
 if(!s||!Array.isArray(s.nodes)||!Array.isArray(s.members)||!Array.isArray(s.loads))return false;
 const {nodes,members,loads}=s,bool=x=>x===undefined||typeof x==='boolean',f=LIMIT.force;
 if(nodes.length>LIMIT.nodes||members.length>LIMIT.members||loads.length>LIMIT.loads)return false;
 if(!nodes.every(n=>n&&fin(n.x,-LIMIT.coord,LIMIT.coord)&&fin(n.y,-LIMIT.coord,LIMIT.coord)&&int(n.s,0,3)&&(n.g===undefined||fin(n.g,-360,360))&&bool(n.h)))return false;
 const pairs=new Set();
 for(const m of members){
  if(!m||!int(m.a,0,nodes.length-1)||!int(m.b,0,nodes.length-1)||m.a===m.b||!bool(m.ha)||!bool(m.hb))return false;
  if(!fin(m.E,1e-3,1e4)||!fin(m.A,1e-3,1e7)||!fin(m.I,1e-4,1e11)||(m.n!==undefined&&(typeof m.n!=='string'||m.n.length>40))||length(s,m)<1e-3)return false;
  const key=Math.min(m.a,m.b)+'-'+Math.max(m.a,m.b);if(pairs.has(key))return false;pairs.add(key);
 }
 return loads.every(p=>{
  if(!p)return false;
  if(p.k==='q'){
   if(!int(p.i,0,members.length-1)||!int(p.dir,0,3)||!fin(p.q1,-f,f)||!fin(p.q2,-f,f))return false;
   const L=length(s,members[p.i]);return fin(p.d1,0,L+1e-6)&&fin(p.d2,0,L+1e-6)&&p.d2>p.d1;
  }
  if(p.k!=='F'&&p.k!=='M'||!fin(p.v,-f,f)||p.k==='F'&&!fin(p.g,-360,360))return false;
  return p.at==='n'?int(p.i,0,nodes.length-1):p.at==='m'&&int(p.i,0,members.length-1)&&fin(p.d,0,length(s,members[p.i])+1e-6);
 });
}
// ---- linear algebra --------------------------------------------------------
// Reduced row echelon form with full pivoting. Returns the rank and one null vector (or null).
function echelon(rows,cols){
 const M=rows.map(r=>r.slice()),order=Array.from({length:cols},(_,i)=>i);let rank=0;
 const scale=Math.max(1e-300,...M.flat().map(Math.abs));
 while(rank<M.length&&rank<cols){
  let best=0,p=rank,q=rank;
  for(let i=rank;i<M.length;i++)for(let j=rank;j<cols;j++){const v=Math.abs(M[i][j]);if(v>best){best=v;p=i;q=j;}}
  if(best<1e-8*scale)break;
  [M[rank],M[p]]=[M[p],M[rank]];
  if(q!==rank){for(const r of M)[r[rank],r[q]]=[r[q],r[rank]];[order[rank],order[q]]=[order[q],order[rank]];}
  const v=M[rank][rank];for(let j=rank;j<cols;j++)M[rank][j]/=v;
  for(let i=0;i<M.length;i++)if(i!==rank&&M[i][rank]){const f=M[i][rank];for(let j=rank;j<cols;j++)M[i][j]-=f*M[rank][j];}
  rank++;
 }
 let zero=null;
 if(rank<cols){zero=Array(cols).fill(0);zero[order[rank]]=1;for(let i=0;i<rank;i++)zero[order[i]]=-M[i][rank];}
 return {rank,zero};
}
// Solves K x = f (K square) with partial pivoting and one step of iterative refinement; null when singular.
function linear(K,f){
 const n=K.length,M=K.map(r=>r.slice()),perm=[];
 for(let i=0;i<n;i++){
  let p=i;for(let r=i+1;r<n;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;
  if(!(Math.abs(M[p][i])>1e-14*Math.max(...K[p].map(Math.abs),1e-300)))return null;
  [M[i],M[p]]=[M[p],M[i]];perm.push(p);
  for(let r=i+1;r<n;r++){const k=M[r][i]/M[i][i];M[r][i]=k;if(k)for(let j=i+1;j<n;j++)M[r][j]-=k*M[i][j];}
 }
 const back=rhs=>{
  const x=rhs.slice();
  for(let i=0;i<n;i++)[x[i],x[perm[i]]]=[x[perm[i]],x[i]];
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)x[i]-=M[i][j]*x[j];
  for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=M[i][j]*x[j];x[i]/=M[i][i];}
  return x;
 };
 // Row swaps of the factor above move the stored multipliers too, so the permutation is applied first, as in LAPACK.
 const x=back(f),r=f.map((v,i)=>v-K[i].reduce((a,k,j)=>a+k*x[j],0)),dx=back(r);
 return x.map((v,i)=>v+dx[i]);
}
// ---- geometry of the model --------------------------------------------------
function prepare(s){
 const nodes=s.nodes.map(n=>({...n,g:n.g||0,rigid:0,ends:0}));
 const members=s.members.map(m=>{
  const A=nodes[m.a],B=nodes[m.b],L=length(s,m),c=(B.x-A.x)/L,q=(B.y-A.y)/L;
  const ra=!!(A.h||m.ha),rb=!!(B.h||m.hb);
  A.ends++;B.ends++;if(!ra)A.rigid++;if(!rb)B.rigid++;
  return {...m,L,c,s:q,ra,rb,EA:m.E*m.A*100,EI:m.E*m.I*.01,points:[],spread:[]};
 });
 // A fixed support that only holds hinged ends carries no moment: it works as a pinned one.
 for(const n of nodes)n.type=n.s===1&&!n.rigid?2:n.s;
 const own=nodes.map(()=>[0,0,0]);
 for(const p of s.loads){
  if(p.k==='q'){
   const m=members[p.i],to=q=>{
    if(p.dir===1)return [0,-q];
    const [gx,gy]=p.dir===3?[q,0]:[0,-q*(p.dir===2?Math.abs(m.c):1)];
    return [gx*m.c+gy*m.s,gy*m.c-gx*m.s];
   };
   m.spread.push({d1:p.d1,d2:Math.min(p.d2,m.L),a:to(p.q1),b:to(p.q2)});continue;
  }
  const [gx,gy]=p.k==='F'?cis(p.g).map(x=>x*p.v):[0,0],mo=p.k==='M'?p.v:0;
  if(p.at==='n'){own[p.i][0]+=gx;own[p.i][1]+=gy;own[p.i][2]+=mo;}
  else{const m=members[p.i];m.points.push({d:Math.min(p.d,m.L),x:gx*m.c+gy*m.s,y:gy*m.c-gx*m.s,m:mo});}
 }
 return {nodes,members,own};
}
// Frame of the translations in a node: along and normal to the roller plane.
const axes=n=>{const [c,s]=n.type===3?cis(n.g):[1,0];return [[c,s],[-s,c]];};
// Equilibrium matrix transposed (one row per unknown force, one column per nodal equation). Unknowns: axial force and the
// two end moments of every member (without the released ones) and the support reactions. Moments are divided by a
// reference length so that all entries have the same size.
function stability({nodes,members}){
 const ref=Math.max(...members.map(m=>m.L)),at=[];let cols=0;
 for(const n of nodes){if(!n.ends){at.push(null);continue;}at.push([cols,cols+1,n.rigid?cols+2:-1]);cols+=n.rigid?3:2;}
 const rows=[],unit=()=>Array(cols).fill(0);
 for(const m of members){
  const a=at[m.a],b=at[m.b];
  const T=unit();T[a[0]]=-m.c;T[a[1]]=-m.s;T[b[0]]=m.c;T[b[1]]=m.s;rows.push(T);
  const k=ref/m.L,bend=end=>{const r=unit();r[a[0]]=-m.s*k;r[a[1]]=m.c*k;r[b[0]]=m.s*k;r[b[1]]=-m.c*k;r[end]=1;rows.push(r);};
  if(!m.ra)bend(a[2]);
  if(!m.rb)bend(b[2]);
 }
 nodes.forEach((n,i)=>{
  if(!at[i]||!n.type)return;
  const [t,v]=axes(n),put=d=>{const r=unit();r[at[i][0]]=d[0];r[at[i][1]]=d[1];rows.push(r);};
  put(v);if(n.type<3)put(t);
  if(n.type===1){const r=unit();r[at[i][2]]=1;rows.push(r);}
 });
 const {rank,zero}=echelon(rows,cols);
 let mode=null;
 if(zero){
  const raw=nodes.map((n,i)=>at[i]?[zero[at[i][0]],zero[at[i][1]],at[i][2]<0?0:zero[at[i][2]]/ref]:[0,0,0]);
  const top=Math.max(...raw.map(v=>Math.hypot(v[0],v[1])),1e-9);mode=raw.map(v=>v.map(x=>x/top));
 }
 return {unknowns:rows.length,equations:cols,rank,mode};
}
// ---- member ------------------------------------------------------------------
const shape=(x,L)=>{const t=x/L;return [1-3*t*t+2*t*t*t,x*(1-t)*(1-t),3*t*t-2*t*t*t,x*(t*t-t)];};
const slope=(x,L)=>{const t=x/L;return [(6*t*t-6*t)/L,1-4*t+3*t*t,(6*t-6*t*t)/L,3*t*t-2*t];};
// Stiffness matrix and equivalent nodal loads in the member frame, order [ua,va,θa,ub,vb,θb].
function stiffness(m){
 const {L,EA,EI}=m,k=Array.from({length:6},()=>Array(6).fill(0)),f=Array(6).fill(0),a=EA/L,b=EI/L**3;
 k[0][0]=k[3][3]=a;k[0][3]=k[3][0]=-a;
 const B=[[12,6*L,-12,6*L],[6*L,4*L*L,-6*L,2*L*L],[-12,-6*L,12,-6*L],[6*L,2*L*L,-6*L,4*L*L]],ix=[1,2,4,5];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)k[ix[i]][ix[j]]=b*B[i][j];
 const push=(x,px,py)=>{f[0]+=px*(1-x/L);f[3]+=px*x/L;shape(x,L).forEach((h,i)=>{f[ix[i]]+=h*py;});};
 for(const p of m.points){push(p.d,p.x,p.y);slope(p.d,L).forEach((h,i)=>{f[ix[i]]+=h*p.m;});}
 // Cubic shape functions times a linear load: Gauss quadrature with three points is exact.
 for(const q of m.spread){
  const l=q.d2-q.d1;
  for(const [t,w] of [[.5-Math.sqrt(.15),5/18],[.5,8/18],[.5+Math.sqrt(.15),5/18]])push(q.d1+t*l,w*l*(q.a[0]+(q.b[0]-q.a[0])*t),w*l*(q.a[1]+(q.b[1]-q.a[1])*t));
 }
 return {k,f};
}
// Static condensation of released end rotations. `undo` restores them from the solved displacements.
function release(k,f,which){
 const K=k.map(r=>r.slice()),F=f.slice(),kept=[];
 for(const r of which){
  const row=K[r].slice(),fr=F[r],d=row[r];kept.push({r,row,fr,d});
  for(let i=0;i<6;i++){const g=K[i][r]/d;if(i===r||!g)continue;for(let j=0;j<6;j++)K[i][j]-=g*row[j];F[i]-=g*fr;}
  for(let i=0;i<6;i++)K[i][r]=K[r][i]=0;
  F[r]=0;
 }
 const undo=u=>{for(const {r,row,fr,d} of kept.slice().reverse())u[r]=(fr-row.reduce((a,v,j)=>j===r?a:a+v*u[j],0))/d;return u;};
 return {K,F,undo};
}
// ---- polynomials (coefficients from the constant term up) --------------------
const value=(p,t)=>p.reduceRight((a,c)=>a*t+c,0);
const integral=(p,c0=0,k=1)=>[c0,...p.map((c,i)=>k*c/(i+1))];
const derivative=p=>p.slice(1).map((c,i)=>c*(i+1));
// Zeros strictly inside (0,h).
function roots(p,h){
 const top=Math.max(...p.map((c,i)=>Math.abs(c)*h**i),0),out=[];
 if(!top)return out;
 const n=64;let t0=0,v0=value(p,0);
 for(let i=1;i<=n;i++){
  const t1=h*i/n,v1=value(p,t1);
  if(v0*v1<0){
   let a=t0,b=t1,va=v0;for(let k=0;k<60;k++){const c=(a+b)/2,vc=value(p,c);if(va*vc<=0)b=c;else{a=c;va=vc;}}
   out.push((a+b)/2);
  }else if(i<n&&Math.abs(v1)<1e-13*top)out.push(t1);
  t0=t1;v0=v1;
 }
 return out;
}
// Exact piecewise polynomials along a member from its end forces p and end displacements u (member frame).
function pieces(m,p,u){
 const {L,EA,EI}=m,eps=1e-9*Math.max(1,L);
 let cuts=[0,L,...m.points.map(q=>q.d),...m.spread.flatMap(q=>[q.d1,q.d2])].sort((a,b)=>a-b);
 cuts=cuts.filter((x,i)=>!i||x-cuts[i-1]>eps);cuts[cuts.length-1]=L;
 const out=[];let N=-p[0],V=p[1],M=-p[2],w=u[1],th=u[2],ax=u[0];
 cuts.forEach((x0,i)=>{
  const x1=cuts[i+1]??L,h=x1-x0;
  const jumps=m.points.filter(q=>Math.abs(q.d-x0)<=eps);
  for(const q of jumps){N-=q.x;V+=q.y;M-=q.m;}
  if(i===cuts.length-1&&(!jumps.length||!i))return;
  const qx=[0,0],qy=[0,0];
  for(const q of m.spread)if(q.d1<=x0+eps&&q.d2>=x1-eps&&h>0){
   const l=q.d2-q.d1;[qx,qy].forEach((c,j)=>{const r=(q.b[j]-q.a[j])/l;c[0]+=q.a[j]+r*(x0-q.d1);c[1]+=r;});
  }
  const pN=integral(qx,N,-1),pV=integral(qy,V),pM=integral(pV,M),pT=integral(pM,th,1/EI),pW=integral(pT,w),pU=integral(pN,ax,1/EA);
  out.push({x0,x1,qx,qy,N:pN,V:pV,M:pM,th:pT,w:pW,u:pU});
  [N,V,M,th,w,ax]=[pN,pV,pM,pT,pW,pU].map(c=>value(c,h));
 });
 return out;
}
// Value of a diagram ('N','V','M','w','u','th') at x; at a jump the value after it, unless `before`.
function at(member,key,x,before=false){
 const ps=member.pieces,p=before?ps.find(q=>x<=q.x1+1e-9):ps.findLast(q=>x>=q.x0-1e-9);
 return value((p||ps[0])[key],x-(p||ps[0]).x0);
}
// Extremes of a diagram on a member, including both sides of every jump.
function extremes(member,key){
 let max=null,min=null;
 for(const p of member.pieces)for(const t of [0,...roots(derivative(p[key]),p.x1-p.x0),p.x1-p.x0]){
  const v=value(p[key],t),x=p.x0+t;
  if(!max||v>max.v+1e-9*Math.abs(max.v))max={x,v};
  if(!min||v<min.v-1e-9*Math.abs(min.v))min={x,v};
 }
 return {max,min};
}
// ---- solver --------------------------------------------------------------------
const fail=(error,message,more={})=>({ok:false,error,message,...more});
function solve(s){
 if(!valid(s))return fail('model','Podaci o nosaču nisu ispravni.');
 if(!s.members.length)return fail('empty','Nacrtaj barem jedan štap.');
 const P=prepare(s),{nodes,members,own}=P;
 if(own.some((f,i)=>!nodes[i].ends&&f.some(Boolean)))return fail('loose','Opterećen je čvor koji nije spojen ni s jednim štapom.');
 const hinge=own.findIndex((f,i)=>f[2]&&!nodes[i].rigid);
 if(hinge>=0)return fail('hingeMoment','Moment djeluje na zglob u čvoru '+letter(hinge)+'. Zglob ne prenosi moment, pa ga zadaj na štapu, lijevo ili desno od zgloba.',{node:hinge});
 const st=stability(P),count={unknowns:st.unknowns,equations:st.equations};
 if(st.rank<st.equations){
  const n=st.equations-st.rank;
  return fail('mechanism',nodes.some(x=>x.type)?'Konstrukcija je labilna (mehanizam): može se pomaknuti bez deformiranja štapova. Rezultata nema dok ne dodaš oslonac ili štap, ili ne ukloniš zglob.':'Konstrukcija nema oslonaca, pa se može slobodno pomaknuti. Dodaj oslonce.',{degree:-n,mode:st.mode,count});
 }
 // Displacements: translations along the axes of the node, then rotation.
 const id=[];let size=0;
 nodes.forEach(n=>{id.push(n.ends?[n.type===0||n.type===3?size++:-1,n.type===0?size++:-1,n.rigid&&n.type!==1?size++:-1]:[-1,-1,-1]);});
 const K=Array.from({length:size},()=>Array(size).fill(0)),F=Array(size).fill(0);
 const elements=members.map(m=>{
  const {k,f}=stiffness(m),r=release(k,f,[...(m.ra?[2]:[]),...(m.rb?[5]:[])]);
  // Rows of G: member-frame displacement from the displacements of the nodes.
  const G=Array.from({length:6},()=>Array(6).fill(0));
  [m.a,m.b].forEach((n,e)=>{axes(nodes[n]).forEach((d,j)=>{G[3*e][3*e+j]=d[0]*m.c+d[1]*m.s;G[3*e+1][3*e+j]=d[1]*m.c-d[0]*m.s;});G[3*e+2][3*e+2]=1;});
  const map=[...id[m.a],...id[m.b]],KG=r.K.map(row=>G[0].map((_,j)=>row.reduce((a,v,q)=>a+v*G[q][j],0)));
  for(let i=0;i<6;i++){
   if(map[i]<0)continue;
   for(let q=0;q<6;q++){F[map[i]]+=G[q][i]*r.F[q];for(let j=0;j<6;j++)if(map[j]>=0)K[map[i]][map[j]]+=G[q][i]*KG[q][j];}
  }
  return {m,k,f,G,map,undo:r.undo};
 });
 own.forEach((f,i)=>{const [t,v]=axes(nodes[i]);[f[0]*t[0]+f[1]*t[1],f[0]*v[0]+f[1]*v[1],f[2]].forEach((x,j)=>{if(id[i][j]>=0)F[id[i][j]]+=x;});});
 const X=size?linear(K,F):[];
 if(!X||X.some(x=>!Number.isFinite(x)))return fail('numeric','Sustav se ne može pouzdano riješiti. Provjeri krutosti štapova.',{count});
 const sum=nodes.map(()=>[0,0,0]);let scale=1e-9;
 const outMembers=elements.map(({m,k,f,G,map,undo})=>{
  const d=map.map(i=>i<0?0:X[i]),u=undo(G.map(row=>row.reduce((a,v,j)=>a+v*d[j],0)));
  if(m.ra||m.rb)for(const r of [m.ra?2:-1,m.rb?5:-1])if(r>=0&&!Number.isFinite(u[r]))u[r]=0;
  const p=k.map((row,i)=>row.reduce((a,v,j)=>a+v*u[j],0)-f[i]);
  if(m.ra)p[2]=0;
  if(m.rb)p[5]=0;
  [m.a,m.b].forEach((n,e)=>{sum[n][0]+=p[3*e]*m.c-p[3*e+1]*m.s;sum[n][1]+=p[3*e]*m.s+p[3*e+1]*m.c;sum[n][2]+=p[3*e+2];});
  for(const x of [...p,...f])scale=Math.max(scale,Math.abs(x));
  const {a,b,L,c,s:sn,ra,rb,EA,EI}=m;
  return {a,b,L,c,s:sn,ra,rb,EA,EI,p,pieces:pieces(m,p,u)};
 });
 const reactions=[];let error=0;
 nodes.forEach((n,i)=>{
  if(!n.ends)return;
  const r=sum[i].map((x,j)=>x-own[i][j]),[t,v]=axes(n),along=r[0]*t[0]+r[1]*t[1],normal=r[0]*v[0]+r[1]*v[1];
  if(n.type===0||n.type===3)error=Math.max(error,Math.abs(along));
  if(n.type===0)error=Math.max(error,Math.abs(normal));
  if(n.type!==1&&n.rigid)error=Math.max(error,Math.abs(r[2]));
  if(!n.type)return;
  reactions.push(n.type===3?{i,type:3,x:normal*v[0],y:normal*v[1],m:0,r:normal}:{i,type:n.type,x:r[0],y:r[1],m:n.type===1?r[2]:0});
 });
 if(error>1e-6*scale)return fail('numeric','Sustav se ne može pouzdano riješiti. Krutosti štapova previše se razlikuju.',{count});
 const degree=st.unknowns-st.rank;
 const displacements=nodes.map((n,i)=>{const [t,v]=axes(n),d=id[i].map(j=>j<0?0:X[j]);return [d[0]*t[0]+d[1]*v[0],d[0]*t[1]+d[1]*v[1],d[2]];});
 return {ok:true,degree,count,truss:members.every(m=>m.ra&&m.rb&&!m.points.length&&!m.spread.length),reactions,members:outMembers,displacements,scale};
}
// Splits member i at distance d with a new node; loads move with it. Returns a new model, results stay the same.
function split(s,i,d){
 const out=structuredClone(s),m=out.members[i],L=length(s,m);
 if(!(d>1e-6&&d<L-1e-6))return out;
 const A=out.nodes[m.a],B=out.nodes[m.b],t=d/L,k=out.nodes.length,j=out.members.length;
 const round=x=>Math.round(x*1e9)/1e9;
 out.nodes.push({x:round(A.x+(B.x-A.x)*t),y:round(A.y+(B.y-A.y)*t),s:0,g:0,h:false});
 out.members.push({...m,a:k,ha:false});m.b=k;m.hb=false;
 const L1=length(out,m),L2=length(out,out.members[j]),lim=(x,l)=>Math.min(l,Math.max(0,round(x))),extra=[];
 for(const p of out.loads){
  if(p.i!==i||p.at==='n')continue;
  if(p.k!=='q'){if(p.d>d+1e-9){p.i=j;p.d=lim(p.d-d,L2);}else p.d=lim(p.d,L1);continue;}
  const mid=p.q1+(p.q2-p.q1)*(d-p.d1)/(p.d2-p.d1);
  if(p.d1>=d-1e-9){p.i=j;p.d1=lim(p.d1-d,L2);p.d2=lim(p.d2-d,L2);}
  else if(p.d2>d+1e-9){extra.push({...p,i:j,d1:0,d2:lim(p.d2-d,L2),q1:mid});p.d2=L1;p.q2=mid;}
  else p.d2=lim(p.d2,L1);
 }
 out.loads.push(...extra);
 return out;
}
return {LIMIT,valid,solve,split,at,extremes,value,roots,length,letter,cis,prepare,linear};
},Nosaci=NosaciCore();
if(typeof module!=='undefined')module.exports=Nosaci;
