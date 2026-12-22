'use strict';
// Statika nosača: the written working (equilibrium equations with numbers) and cross-section properties. Pure, no DOM.
// Text is Croatian; "A_x" marks a subscript, which the UI renders as such.
const NosaciPostupakCore=()=>{
const {letter,cis,length,value}=Nosaci;
const zero=(x,scale)=>Math.abs(x)<=1e-9*Math.max(1,scale);
function fmt(x,digits=4){
 if(!Number.isFinite(x))return '?';
 // The tiny push makes 28.125 and 28.124999999998 print the same.
 let v=Number((x*(1+1e-10)).toPrecision(digits));if(Math.abs(v)<1e-9)v=0;
 return v.toLocaleString('hr-HR',{maximumSignificantDigits:digits,useGrouping:Math.abs(v)>=10000}).replace(/[-\u2212]/,'\u2212');
}
// Joins signed terms: [[-1,'3 · 2'],[1,'B_y · 6']] -> "−3 · 2 + B_y · 6".
const sumText=terms=>terms.length?terms.map(([sign,t],i)=>(sign<0?(i?' − ':'−'):(i?' + ':''))+t).join(''):'0';
const cross=(o,p,d)=>(p.x-o.x)*d[1]-(p.y-o.y)*d[0];
const unique=(list,key)=>{const seen=new Set();return list.filter(x=>{const k=key(x);return !seen.has(k)&&seen.add(k);});};

// Resultants of all loads: {x,y,fx,fy,m,name,size,member|node,text}. A trapezoidal load is a rectangle and a triangle.
function resultants(s){
 const out=[];let nf=0,nm=0,nq=0;
 s.loads.forEach((p,index)=>{
  const place=d=>{const m=s.members[p.i],a=s.nodes[m.a],b=s.nodes[m.b],t=d/length(s,m);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};};
  const home=p.k!=='q'&&p.at==='n'?{node:p.i}:{member:p.i},pos=()=>p.at==='n'?s.nodes[p.i]:place(p.d);
  if(p.k==='F'){const [c,q]=cis(p.g),{x,y}=pos();out.push({...home,index,x,y,fx:p.v*c,fy:p.v*q,m:0,name:'F_'+(++nf),size:Math.abs(p.v)});return;}
  if(p.k==='M'){const {x,y}=pos();out.push({...home,index,x,y,fx:0,fy:0,m:p.v,name:'M_'+(++nm),size:Math.abs(p.v)});return;}
  const m=s.members[p.i],a=s.nodes[m.a],b=s.nodes[m.b],L=length(s,m),c=(b.x-a.x)/L,q=(b.y-a.y)/L,l=p.d2-p.d1,k=p.dir===2?Math.abs(c):1;
  const dir=p.dir===1?[q,-c]:p.dir===3?[1,0]:[0,-1],label='q_'+(++nq);
  const parts=p.q1===p.q2?[[p.q1,.5,1]]:p.q1*p.q2<=0?[[p.q1,1/3,.5],[p.q2,2/3,.5]]:Math.abs(p.q1)<Math.abs(p.q2)?[[p.q1,.5,1],[p.q2-p.q1,2/3,.5]]:[[p.q2,.5,1],[p.q1-p.q2,1/3,.5]];
  const live=parts.filter(([v])=>v&&k);
  live.forEach(([v,t,area],i)=>{
   const r=v*l*k*area,d=p.d1+t*l;
   out.push({...home,index,...place(d),fx:r*dir[0],fy:r*dir[1],m:0,name:'Q_'+nq+(live.length>1?'ab'[i]:''),size:Math.abs(r),d,
    text:(area===1?'':'½ · ')+fmt(Math.abs(v))+' · '+fmt(l*k)+' = '+fmt(Math.abs(r))+' kN',from:label});
  });
 });
 return out.filter(r=>r.size>0);
}
// Rigid parts of the structure, cut at the hinges of one node: groups of member indices with their nodes.
function partsAt(P,cut){
 const n=P.nodes.length,ids=Array.from({length:n+P.members.length},(_,i)=>i);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k]));
 P.members.forEach((m,i)=>{if(!(m.ra&&m.a===cut))ids[root(n+i)]=root(m.a);if(!(m.rb&&m.b===cut))ids[root(n+i)]=root(m.b);});
 const groups=new Map();
 P.members.forEach((_,i)=>{const r=root(n+i);if(!groups.has(r))groups.set(r,{members:new Set(),nodes:new Set()});groups.get(r).members.add(i);});
 P.nodes.forEach((_,i)=>{const g=groups.get(root(i));if(g)g.nodes.add(i);});
 return [...groups.values()];
}
function unknownReactions(P){
 const out=[];
 P.nodes.forEach((n,i)=>{
  if(!n.ends||!n.type)return;const id=letter(i),f=(name,d)=>out.push({i,name,d,f:true});
  if(n.type===3){
   const [c,q]=cis(n.g);let d=[-q,c];
   if(!d[0])d=[0,1];else if(!d[1])d=[1,0];
   f(d[0]===0?id+'_y':d[1]===0?id+'_x':'R_'+id,d);return;
  }
  f(id+'_x',[1,0]);f(id+'_y',[0,1]);
  if(n.type===1)out.push({i,name:'M_'+id,d:[0,0],f:false});
 });
 return out;
}
const side=(P,g,cut)=>{
 const xs=[...g.nodes].map(i=>P.nodes[i].x),x=P.nodes[cut].x,ys=[...g.nodes].map(i=>P.nodes[i].y),y=P.nodes[cut].y;
 return Math.max(...xs,x)<=x&&Math.min(...xs)<x?'lijevi dio':Math.min(...xs,x)>=x&&Math.max(...xs)>x?'desni dio':Math.max(...ys,y)<=y?'donji dio':'dio '+[...g.members].map(i=>letter(P.members[i].a)+letter(P.members[i].b)).slice(0,4).join(', ');
};
// Support reactions of a determinate structure from equations with one unknown at a time, or the smallest solvable system.
function reactions(s,res){
 const P=Nosaci.prepare(s),loads=resultants(s),unknown=unknownReactions(P),scale=Math.max(1,...loads.map(l=>l.size));
 const size=Math.max(1,...P.members.map(m=>m.L));
 const everything={members:new Set(P.members.keys()),nodes:new Set(P.nodes.keys())};
 const inside=(g,l)=>l.member!==undefined?g.members.has(l.member):g.nodes.has(l.node);
 const moment=(o,g,label,part)=>({kind:'M',label:'ΣM_'+letter(o)+(part?' ('+part+')':''),o,
  a:unknown.map(u=>g.nodes.has(u.i)?u.f?cross(P.nodes[o],P.nodes[u.i],u.d):1:0),
  loads:loads.filter(l=>inside(g,l)).map(l=>({l,v:l.m||cross(P.nodes[o],l,[l.fx,l.fy])}))});
 const force=k=>({kind:'F',label:'ΣF_'+'xy'[k],a:unknown.map(u=>u.d[k]),loads:loads.map(l=>({l,v:k?l.fy:l.fx}))});
 const supports=unique(unknown,u=>u.i).map(u=>u.i),hinges=P.nodes.flatMap((n,i)=>n.ends&&P.members.some(m=>m.ra&&m.a===i||m.rb&&m.b===i)?[i]:[]);
 const cuts=hinges.flatMap(h=>{const g=partsAt(P,h);return g.length>1?g.map(x=>moment(h,x,'',side(P,x,h))):[];});
 const rows=[force(0),...supports.map(i=>moment(i,everything)),...cuts.filter(c=>c.a.some(v=>!zero(v,size))),force(1)];
 for(const r of rows)r.b=r.loads.reduce((a,x)=>a+x.v,0);
 const known=new Map(),steps=[],used=new Set(),live=r=>r.a.flatMap((v,j)=>!zero(v,size)&&!known.has(j)?[j]:[]);
 const text=r=>{
  const L=r.kind==='M';
  const t=[...r.a.flatMap((v,j)=>zero(v,size)||known.get(j)===0?[]:[[v<0?-1:1,known.has(j)?(known.get(j)<0?'('+fmt(known.get(j))+')':fmt(known.get(j)))+(unknown[j].f?factor(v,L):''):unknown[j].name+(unknown[j].f?factor(v,L):'')]]),
   ...r.loads.flatMap(({l,v})=>zero(v,scale*(L?size:1))?[]:[[v<0?-1:1,l.m?fmt(l.size):fmt(l.size)+factor(v/l.size,L)]])];
  return r.label+' = 0:  '+sumText(t)+' = 0';
 };
 const factor=(v,arm)=>!arm&&Math.abs(Math.abs(v)-1)<1e-12?'':' · '+fmt(Math.abs(v));
 const unit=j=>unknown[j].f?' kN':' kNm',answer=j=>unknown[j].name+' = '+fmt(known.get(j))+unit(j);
 const pick=k=>{
  const free=rows.map((r,i)=>[i,live(r)]).filter(([i,l])=>!used.has(i)&&l.length&&l.length<=k);
  const search=(from,chosen,vars)=>{
   if(vars.size>k)return null;
   if(chosen.length===k){
    const v=[...vars];if(v.length!==k)return null;
    const A=chosen.map(i=>v.map(j=>rows[i].a[j])),b=chosen.map(i=>-rows[i].b-rows[i].a.reduce((a,c,j)=>a+(known.has(j)?c*known.get(j):0),0));
    const x=Nosaci.linear(A,b),norm=Math.max(...A.flat().map(Math.abs));
    if(!x||x.some(q=>!Number.isFinite(q)||Math.abs(q)>1e9*scale)||det(A)<1e-7*norm**k)return null;
    return {chosen,v,x};
   }
   for(let i=from;i<free.length;i++){const r=search(i+1,[...chosen,free[i][0]],new Set([...vars,...free[i][1]]));if(r)return r;}
   return null;
  };
  return search(0,[],new Set());
 };
 while(known.size<unknown.length){
  let hit=null;for(let k=1;k<=Math.min(4,unknown.length-known.size)&&!hit;k++)hit=pick(k);
  if(!hit)break;
  const lines=hit.chosen.map(i=>text(rows[i]));
  hit.chosen.forEach(i=>used.add(i));hit.v.forEach((j,i)=>known.set(j,zero(hit.x[i],scale)?0:hit.x[i]));
  const got=hit.v.map(answer).join(',  ');
  steps.push(hit.chosen.length===1?{eq:lines,result:got}:{eq:lines,result:'Rješenje sustava: '+got});
 }
 const complete=known.size===unknown.length;
 // Control: one equation that was not used, with all numbers filled in.
 let check=null;
 if(complete){
  const spare=rows.find((r,i)=>!used.has(i)&&r.a.some(v=>!zero(v,size)))||(()=>{const far=P.nodes.map((n,i)=>[i,n]).filter(([i,n])=>n.ends&&!supports.includes(i)).map(([i])=>moment(i,everything)).find(r=>r.a.some(v=>!zero(v,size)));if(far)far.b=far.loads.reduce((a,x)=>a+x.v,0);return far;})();
  if(spare){const rest=spare.b+spare.a.reduce((a,v,j)=>a+v*known.get(j),0);if(zero(rest/scale/size,1))check=text(spare)+'  ✓';}
 }
 return {steps,complete,check,values:unknown.map((u,j)=>({name:u.name,i:u.i,d:u.d,f:u.f,v:known.get(j)}))};
}
function det(A){
 const M=A.map(r=>r.slice());let d=1;
 for(let i=0;i<M.length;i++){let p=i;for(let r=i+1;r<M.length;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;if(!M[p][i])return 0;[M[i],M[p]]=[M[p],M[i]];d*=M[i][i];for(let r=i+1;r<M.length;r++){const f=M[r][i]/M[i][i];for(let j=i;j<M.length;j++)M[r][j]-=f*M[i][j];}}
 return Math.abs(d);
}
// Bar forces of a truss joint by joint. Every step uses at most two unknown bars, or one bar next to collinear ones.
function joints(s,res){
 const P=Nosaci.prepare(s),S=new Map(),steps=[],scale=Math.max(1,res.scale);
 const bars=P.nodes.map((_,i)=>P.members.flatMap((m,k)=>m.a===i?[{k,d:[m.c,m.s],to:m.b}]:m.b===i?[{k,d:[-m.c,-m.s],to:m.a}]:[]));
 const name=k=>'S_'+letter(P.members[k].a)+letter(P.members[k].b);
 const ext=P.nodes.map((n,i)=>{const r=res.reactions.find(x=>x.i===i);return [P.own[i][0]+(r?r.x:0),P.own[i][1]+(r?r.y:0)];});
 const line=(i,dir,label)=>{
  const t=bars[i].flatMap(b=>{const v=b.d[0]*dir[0]+b.d[1]*dir[1];return zero(v,1)||S.get(b.k)===0?[]:[[v<0?-1:1,(S.has(b.k)?(S.get(b.k)<0?'('+fmt(S.get(b.k))+')':fmt(S.get(b.k))):name(b.k))+(Math.abs(Math.abs(v)-1)<1e-12?'':' · '+fmt(Math.abs(v)))]];});
  const e=ext[i][0]*dir[0]+ext[i][1]*dir[1];if(!zero(e,scale))t.push([e<0?-1:1,fmt(Math.abs(e))]);
  return label+' = 0:  '+sumText(t)+' = 0';
 };
 const rest=(i,dir)=>bars[i].reduce((a,b)=>a+(S.has(b.k)?S.get(b.k)*(b.d[0]*dir[0]+b.d[1]*dir[1]):0),ext[i][0]*dir[0]+ext[i][1]*dir[1]);
 const put=(k,v)=>S.set(k,zero(v,scale)?0:v),answer=k=>name(k)+' = '+fmt(S.get(k))+' kN'+(S.get(k)>0?' (vlak)':S.get(k)<0?' (tlak)':' (nulti štap)');
 for(let grow=true;grow&&S.size<P.members.length;){
  grow=false;
  for(let i=0;i<P.nodes.length;i++){
   const u=bars[i].filter(b=>!S.has(b.k));if(!u.length)continue;
   const cr=(a,b)=>a.d[0]*b.d[1]-a.d[1]*b.d[0];let eq=null,got=null;
   if(u.length===2&&Math.abs(cr(...u))>1e-9){
    const [a,b]=u,x=rest(i,[1,0]),y=rest(i,[0,1]),D=cr(a,b);
    eq=[line(i,[1,0],'ΣF_x'),line(i,[0,1],'ΣF_y')];
    put(a.k,(-x*b.d[1]+y*b.d[0])/D);put(b.k,(-a.d[0]*y+a.d[1]*x)/D);got=[a.k,b.k];
   }else{
    // One bar that is not collinear with the others: equation across the direction of the others.
    const one=u.find(c=>{const o=u.filter(b=>b!==c);return !o.length||o.every(b=>Math.abs(cr(o[0],b))<1e-9)&&Math.abs(cr(o[0],c))>1e-9;});
    if(one){
     const o=u.find(b=>b!==one);let dir=o?[-o.d[1],o.d[0]]:Math.abs(one.d[0])>1e-9?[1,0]:[0,1];
     const label=dir[0]===0?'ΣF_y':dir[1]===0?'ΣF_x':'ΣF okomito na '+name(o.k).replace('S_','');
     if(dir[0]+dir[1]<0&&(!dir[0]||!dir[1]))dir=dir.map(v=>-v);
     eq=[line(i,dir,label)];put(one.k,-rest(i,dir)/(one.d[0]*dir[0]+one.d[1]*dir[1]));got=[one.k];
    }
   }
   if(eq){steps.push({node:i,eq,result:got.map(answer).join(',  ')});grow=true;}
  }
 }
 return {steps,complete:S.size===P.members.length,values:S};
}
// N(x), V(x) and M(x) of a member as formulas in x from its start, field by field.
function shift(p,x0){// coefficients in t = x - x0 rewritten in x
 const out=Array(p.length).fill(0);
 p.forEach((c,n)=>{let bin=1;for(let k=0;k<=n;k++){out[n-k]+=c*bin*(-x0)**k;bin=bin*(n-k)/(k+1);}});
 return out;
}
function formula(p,x0,scale){
 const c=shift(p,x0),t=[],reach=Math.max(1,x0);
 c.forEach((v,n)=>{if(zero(v*reach**n,scale))return;t.push([v<0?-1:1,(n&&fmt(Math.abs(v))==='1'?'':fmt(Math.abs(v)))+(n?(fmt(Math.abs(v))==='1'?'':' · ')+'x'+['','','²','³'][n]:'')]);});
 return sumText(t);
}
function fields(res,k){
 const m=res.members[k],id=letter(m.a)+letter(m.b);
 return m.pieces.filter(p=>p.x1>p.x0).map(p=>{
  const tops=Nosaci.roots(p.V,p.x1-p.x0).map(t=>'V = 0 za x = '+fmt(p.x0+t)+' m, ondje je M = '+fmt(value(p.M,t))+' kNm');
  return {title:'Štap '+id+', '+fmt(p.x0)+' ≤ x ≤ '+fmt(p.x1)+' m',eq:['N(x) = '+formula(p.N,p.x0,res.scale),'V(x) = '+formula(p.V,p.x0,res.scale),'M(x) = '+formula(p.M,p.x0,res.scale)],result:tops.join('; ')};
 });
}
// The whole working as sections {title, note, steps:[{title,eq:[],result}]}.
function working(s,res){
 const out=[],loads=resultants(s),{unknowns,equations}=res.count;
 const ends=res.members.reduce((a,m)=>a+!m.ra+!m.rb,0);
 out.push({title:'Statička određenost',steps:[{eq:['Nepoznanice: uzdužne sile '+res.members.length+' + momenti na krajevima štapova '+ends+' + reakcije '+(unknowns-ends-res.members.length)+' = '+unknowns,'Jednadžbe ravnoteže čvorova: '+equations,'n = '+unknowns+' − '+equations+' = '+res.degree],result:res.degree?res.degree+' × statički neodređena konstrukcija':'Statički određena i stabilna konstrukcija'}]});
 if(res.degree){
  out.push({title:'Metoda pomaka',note:'Same jednadžbe ravnoteže ovdje nisu dovoljne, pa je sustav riješen metodom pomaka. Rezultati ovise o krutostima EI i EA štapova.',steps:[]});
 }else{
  const q=loads.filter(l=>l.text);
  if(q.length)out.push({title:'Rezultante kontinuiranih opterećenja',steps:q.map(l=>({eq:[l.name+' = '+l.text],result:'djeluje u x = '+fmt(l.d)+' m od početka štapa '+letter(s.members[l.member].a)+letter(s.members[l.member].b)}))});
  const r=reactions(s,res);
  out.push({title:'Reakcije iz jednadžbi ravnoteže',note:'Pozitivno: desno, gore i suprotno od kazaljke na satu.'+(r.complete?'':' Preostale reakcije slijede tek iz sustava jednadžbi svih čvorova; vrijednosti su u rezultatima.'),steps:[...r.steps,...(r.check?[{eq:['Kontrola  '+r.check],result:''}]:[])]});
 }
 if(res.truss&&!res.degree){
  const j=joints(s,res);
  out.push({title:'Sile u štapovima, metoda čvorova',note:'Nepoznate sile pretpostavljene su kao vlačne.'+(j.complete?'':' Preostali štapovi ne mogu se riješiti čvor po čvor, nego iz sustava jednadžbi svih čvorova.'),steps:j.steps.map(x=>({title:'Čvor '+letter(x.node),eq:x.eq,result:x.result}))});
 }else if(!res.truss)out.push({title:'Unutarnje sile po poljima',note:'x se mjeri od početka štapa.',steps:res.members.flatMap((_,k)=>fields(res,k))});
 return out;
}

// ---- cross-sections (dimensions in mm, y to the right, z up) ------------------------------
// part {t,x,y,b,h,e,neg}: t 0 rectangle and 2 triangle with (x,y) the lower left corner, 1 circle with centre (x,y) and
// diameter b; e: position of the triangle apex from the left end of its base; neg: hole.
const fin=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const validSection=p=>Array.isArray(p)&&p.length>0&&p.length<=16&&p.every(q=>q&&[0,1,2].includes(q.t)&&fin(q.x,-1e4,1e4)&&fin(q.y,-1e4,1e4)&&fin(q.b,.1,1e4)&&fin(q.h,.1,1e4)&&(q.e===undefined||fin(q.e,-1e4,1e4))&&(q.neg===undefined||typeof q.neg==='boolean'));
function part(q){
 const {t,x,y,b,h}=q,k=q.neg?-1:1;
 if(t===1)return {A:k*Math.PI*b*b/4,y:x,z:y,Iy:k*Math.PI*b**4/64,Iz:k*Math.PI*b**4/64,Iyz:0};
 if(t===2){const e=q.e??b/2;return {A:k*b*h/2,y:x+(b+e)/3,z:y+h/3,Iy:k*b*h**3/36,Iz:k*b*h*(b*b-b*e+e*e)/36,Iyz:k*b*h*h*(2*e-b)/72};}
 return {A:k*b*h,y:x+b/2,z:y+h/2,Iy:k*b*h**3/12,Iz:k*h*b**3/12,Iyz:0};
}
// Totals about the centroid, with the Steiner terms of every part; null when the area is not positive.
function section(parts){
 if(!validSection(parts))return null;
 const rows=parts.map(part),A=rows.reduce((a,r)=>a+r.A,0);if(!(A>1e-6))return null;
 const y=rows.reduce((a,r)=>a+r.A*r.y,0)/A,z=rows.reduce((a,r)=>a+r.A*r.z,0)/A;
 for(const r of rows){r.dy=r.y-y;r.dz=r.z-z;}
 const Iy=rows.reduce((a,r)=>a+r.Iy+r.A*r.dz**2,0),Iz=rows.reduce((a,r)=>a+r.Iz+r.A*r.dy**2,0),Iyz=rows.reduce((a,r)=>a+r.Iyz+r.A*r.dy*r.dz,0);
 if(!(Iy>0&&Iz>0&&Iy*Iz>Iyz*Iyz))return null;
 const mid=(Iy+Iz)/2,rad=Math.hypot((Iy-Iz)/2,Iyz),solid=parts.filter(q=>!q.neg);
 // Farthest point of the solid parts in direction (a,b): value of a·y + b·z about the centroid.
 const reach=(a,b)=>Math.max(...solid.map(q=>q.t===1?a*(q.x-y)+b*(q.y-z)+Math.hypot(a,b)*q.b/2:Math.max(...corners(q).map(([u,v])=>a*(u-y)+b*(v-z)))));
 const top=reach(0,1),bottom=reach(0,-1),right=reach(1,0),left=reach(-1,0);
 const same=Math.abs(Iyz)<1e-9*mid;
 return {rows,A,y,z,Iy,Iz,Iyz:same?0:Iyz,I1:mid+rad,I2:mid-rad,angle:same?(Iy>=Iz?0:90):Math.atan2(-2*Iyz,Iy-Iz)*90/Math.PI,top,bottom,left,right,Wt:Iy/top,Wb:Iy/bottom,Wz:Iz/Math.max(left,right),iy:Math.sqrt(Iy/A),iz:Math.sqrt(Iz/A),reach};
}
function corners(q){return q.t===2?[[q.x,q.y],[q.x+q.b,q.y],[q.x+(q.e??q.b/2),q.y+q.h]]:[[q.x,q.y],[q.x+q.b,q.y],[q.x+q.b,q.y+q.h],[q.x,q.y+q.h]];}
// Normal stress in MPa from M (kNm, positive puts the bottom in tension) and N (kN, tension positive):
// σ = N/A + a·y + b·z, valid for unsymmetrical sections too.
function stress(sec,M,N=0){
 const D=sec.Iy*sec.Iz-sec.Iyz**2,a=M*1e6*sec.Iyz/D,b=-M*1e6*sec.Iz/D,n=N*1e3/sec.A;
 return {n,a,b,max:n+sec.reach(a,b),min:n-sec.reach(-a,-b),at:(y,z)=>n+a*(y-sec.y)+b*(z-sec.z)};
}
// Rolled steel profiles [name, h, b, tw, tf, r] in mm (EN 10365); A in cm² and Iy in cm⁴ as printed in the tables.
const PROFILES=[['IPE 100',10.3,171],['IPE 160',20.1,869],['IPE 200',28.5,1943],['IPE 240',39.1,3892],['IPE 300',53.8,8356],['IPE 400',84.5,23130],['HEA 160',38.8,1673],['HEA 200',53.8,3692],['HEA 300',112.5,18260],['HEB 200',78.1,5696],['HEB 300',149.1,25170]].map(([n,A,I])=>({n,E:210,A,I}));
const MORE=[{n:'Čelik, puni krug 20 mm',E:210,A:3.1416,I:.7854},{n:'Drvo C24, 12/20 cm',E:11,A:240,I:8000},{n:'Beton C30/37, 30/50 cm',E:33,A:1500,I:312500}];
return {fmt,resultants,partsAt,reactions,joints,fields,working,formula,validSection,section,stress,corners,PRESETS:[...PROFILES,...MORE]};
},NosaciPostupak=NosaciPostupakCore();
if(typeof module!=='undefined')module.exports=NosaciPostupak;
