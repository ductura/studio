'use strict';
// Statika nosača: painting of the structure, its diagrams, the results table and the cross-section on the 600 × 360 canvas.
// State (optional: blind, the scheme without reactions; steps, the student's own working): the model of nosaci.js plus view {x,y,w} (metres; lower left corner and width), grid (m), show (index in SHOWS)
// and section {parts,M,N}. Selection and pointer previews are passed separately and are never stored.
const NosaciPlatno=(()=>{
const bg='#12171c',strip='#1b232a',paper='#f2f1e9',muted='#a3afbd',mint='#86dfc4',coral='#f3998c',gold='#eac78d',blue='#89b6ff';
const SHOWS=['Shema','N','V','M','Pomaci','Tablica','Presjek'],TOP=34,FLOOR=334;
const {letter,cis,at,extremes}=Nosaci,{fmt}=NosaciPostupak;
const scaleOf=s=>600/s.view.w;
const toCanvas=(s,x,y)=>[(x-s.view.x)*scaleOf(s),FLOOR-(y-s.view.y)*scaleOf(s)];
const toWorld=(s,px,py)=>[s.view.x+px/scaleOf(s),s.view.y+(FLOOR-py)/scaleOf(s)];
let last={key:'',res:null};
function solved(s){const key=JSON.stringify([s.nodes,s.members,s.loads]);if(last.key!==key)last={key,res:Nosaci.solve(s)};return last.res;}
// Fits the structure between the title strip and the dimension lines.
function fit(s){
 const xs=s.nodes.map(n=>n.x),ys=s.nodes.map(n=>n.y);if(!xs.length){s.view={x:-1,y:-2,w:12};return;}
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const k=Math.min((y1-y0>1e-9?370:430)/Math.max(x1-x0,1e-9),150/Math.max(y1-y0,1e-9),130),w=Math.max(1,Math.round(600/k*100)/100),q=600/w;
 const mid=(TOP+68+(FLOOR-82))/2;
 s.view={x:Math.round(((x0+x1)/2-300/q)*1000)/1000,y:Math.round(((y0+y1)/2-(FLOOR-mid)/q)*1000)/1000,w};
}
const memberName=(s,k)=>letter(s.members[k].a)+letter(s.members[k].b);
const status=res=>res.ok?res.degree?res.degree+' × statički neodređena':'Statički određena':res.error==='mechanism'?'Labilna konstrukcija':res.error==='empty'?'Prazna ploča':'Provjeri podatke';

function pen(c){
 const boxes=[],least=()=>typeof Pristup13!=='undefined'?Pristup13.najmanjiTekst():12;
 const path=(p,color,w=2,dash=[])=>{c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.setLineDash(dash);c.lineWidth=w;c.strokeStyle=color;c.stroke();c.setLineDash([]);};
 const area=(p,color)=>{c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath();c.fillStyle=color;c.fill();};
 const dot=(x,y,r,fill,line='')=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=2;c.stroke();}};
 const font=size=>{const n=Math.max(size,least());c.font='500 '+n+'px DM, sans-serif';return n;};
 const text=(t,x,y,size,color,align='left',max=590)=>{font(size);c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(t,x,y,max);};
 // Label near a point: the first free place in the given directions. A required label without one takes the least covered place.
 function label(t,x,y,color,dirs,{size=13,gap=6,must=false}={}){
  const h=font(size),w=c.measureText(t).width;let best=null,least=must?Infinity:0;
  search:for(const far of [0,h*.9])for(const [dx,dy] of dirs){
   const cx=x+dx*(gap+far+w/2),cy=y+dy*(gap+far+h/2),b=[cx-w/2-2,cy-h/2,cx+w/2+2,cy+h/2];
   if(b[0]<2||b[2]>598||b[1]<TOP+1||b[3]>FLOOR-1)continue;
   let cover=0;for(const q of boxes)cover+=Math.max(0,Math.min(b[2],q[2])-Math.max(b[0],q[0]))*Math.max(0,Math.min(b[3],q[3])-Math.max(b[1],q[1]));
   if(!cover){best=[cx,cy,b];break search;}if(cover<least){least=cover;best=[cx,cy,b];}
  }
  if(!best){if(!must)return false;const [dx,dy]=dirs[0],cx=Math.min(596-w/2,Math.max(4+w/2,x+dx*(gap+w/2))),cy=Math.min(FLOOR-h/2-1,Math.max(TOP+h/2+1,y+dy*(gap+h/2)));best=[cx,cy,[cx-w/2,cy-h/2,cx+w/2,cy+h/2]];}
  boxes.push(best[2]);c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle=bg;c.strokeText(t,best[0],best[1]);c.fillStyle=color;c.fillText(t,best[0],best[1]);return true;
 }
 function arrow(x0,y0,x1,y1,color,w=2,head=7){
  const L=Math.hypot(x1-x0,y1-y0);if(!(L>.5))return;const ux=(x1-x0)/L,uy=(y1-y0)/L;head=Math.min(head,L);
  path([[x0,y0],[x1-ux*head*.6,y1-uy*head*.6]],color,w);
  area([[x1,y1],[x1-ux*head-uy*head*.5,y1-uy*head+ux*head*.5],[x1-ux*head+uy*head*.5,y1-uy*head-ux*head*.5]],color);
 }
 // Moment arc; positive runs counter-clockwise on the screen.
 function turn(x,y,r,sign,color){
  const a0=sign>0?Math.PI*.15:Math.PI*.85,a1=sign>0?-Math.PI*1.1:Math.PI*2.1;
  c.beginPath();c.arc(x,y,r,a0,a1,sign>0);c.lineWidth=2;c.strokeStyle=color;c.stroke();
  const px=x+r*Math.cos(a1),py=y+r*Math.sin(a1),t=a1+(sign>0?-1:1)*Math.PI/2,h=8;
  area([[px+h*Math.cos(t),py+h*Math.sin(t)],[px+h*.55*Math.cos(t+Math.PI/2),py+h*.55*Math.sin(t+Math.PI/2)],[px-h*.55*Math.cos(t+Math.PI/2),py-h*.55*Math.sin(t+Math.PI/2)]],color);
 }
 const block=(x0,y0,x1,y1)=>boxes.push([Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)]);
 // Keeps labels off a line; `skip` leaves its ends free for the labels of the nodes.
 const wall=(a,b,skip=0)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(L/8);for(let i=0;i<=n;i++){const d=L*i/n;if(d<skip||d>L-skip)continue;const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;block(x-4,y-4,x+4,y+4);}};
 return {path,area,dot,text,label,arrow,turn,block,wall,least,font};
}
function drawSupport(c,p,s,i,color){
 const n=s.nodes[i],[x,y]=toCanvas(s,n.x,n.y);if(!n.s)return;
 c.save();c.translate(x,y);
 if(n.s===1){
  // The wall stands across the only member that comes in; otherwise it is the floor.
  const ms=s.members.filter(m=>m.a===i||m.b===i);let g=0;
  if(ms.length===1){const o=s.nodes[ms[0].a===i?ms[0].b:ms[0].a];g=Math.atan2(-(o.y-n.y),o.x-n.x)+Math.PI/2;}
  c.rotate(g);p.path([[-17,1],[17,1]],color,3);for(let k=-15;k<=15;k+=6)p.path([[k,1],[k-5,9]],color,1.3);
 }else{
  if(n.s===3)c.rotate(-(n.g||0)*Math.PI/180);
  p.path([[0,0],[-10,15],[10,15],[0,0]],color,2);
  if(n.s===3)p.path([[-15,20],[15,20]],color,2);
  else for(let k=-10;k<=14;k+=6)p.path([[k,15],[k-5,22]],color,1.3);
 }
 c.restore();
}
function drawLoads(p,s,sel){
 const k=scaleOf(s),top=Math.max(1e-9,...s.loads.filter(l=>l.k==='q').flatMap(l=>[Math.abs(l.q1),Math.abs(l.q2)]));
 s.loads.forEach((l,i)=>{
  const color=sel&&sel[0]==='load'&&sel[1]===i?gold:coral;
  if(l.k==='q'){
   const m=s.members[l.i],A=s.nodes[m.a],B=s.nodes[m.b],L=Nosaci.length(s,m)||1,cx=(B.x-A.x)/L,cy=(B.y-A.y)/L;
   const d=l.dir===1?[cy,cx]:l.dir===3?[1,0]:[0,1];// direction of a positive load on the canvas (y down)
   const pt=x=>toCanvas(s,A.x+cx*x,A.y+cy*x),h=q=>30*q/top,off=4;
   const base=[],tail=[],n=Math.max(2,Math.round((l.d2-l.d1)*k/22));
   for(let j=0;j<=n;j++){
    const x=l.d1+(l.d2-l.d1)*j/n,q=l.q1+(l.q2-l.q1)*j/n,[x0,y0]=pt(x),sg=q<0?-1:1,b=[x0-d[0]*off*sg,y0-d[1]*off*sg],t=[b[0]-d[0]*h(q),b[1]-d[1]*h(q)];
    base.push(b);tail.push(t);if(Math.abs(h(q))>5)p.arrow(...t,...b,color,1.3,5);
   }
   p.path(tail,color,1.6);base.forEach((b,j)=>p.wall(b,tail[j]));p.wall(tail[0],tail[n]);
   const u=l.dir===2?' kN/m tlocrta':' kN/m',sg=(l.q1||l.q2)<0?1:-1,dirs=[[d[0]*sg,d[1]*sg],[d[1],-d[0]],[-d[1],d[0]]];
   if(l.q1===l.q2)p.label(fmt(Math.abs(l.q1))+u,...tail[n>>1],color,dirs,{gap:2,must:true});
   else{if(l.q1)p.label(fmt(Math.abs(l.q1))+u,...tail[0],color,dirs,{gap:2,must:true});if(l.q2)p.label(fmt(Math.abs(l.q2))+u,...tail[n],color,dirs,{gap:2,must:true});}
   return;
  }
  const [wx,wy]=place(s,l),[x,y]=toCanvas(s,wx,wy);
  if(l.k==='F'){
   const [cx,cy]=cis(l.g),q=l.v<0?-1:1,dx=cx*q,dy=-cy*q;
   p.arrow(x-dx*46,y-dy*46,x-dx*5,y-dy*5,color,2.6,10);p.wall([x-dx*46,y-dy*46],[x-dx*5,y-dy*5]);
   p.label(fmt(Math.abs(l.v))+' kN',x-dx*46,y-dy*46,color,[[-dx,-dy],[1,-.3],[-1,-.3]],{gap:3,must:true});
  }else{p.turn(x,y,17,l.v<0?-1:1,color);p.block(x-17,y-17,x+17,y+17);p.label(fmt(Math.abs(l.v))+' kNm',x,y,color,[[0,-1],[1,-.8],[-1,-.8],[0,1]],{gap:20,must:true});}
 });
}
function place(s,l){
 if(l.at==='n')return [s.nodes[l.i].x,s.nodes[l.i].y];
 const m=s.members[l.i],A=s.nodes[m.a],B=s.nodes[m.b],L=Nosaci.length(s,m)||1,d=l.k==='q'?(l.d1+l.d2)/2:l.d;
 return [A.x+(B.x-A.x)*d/L,A.y+(B.y-A.y)*d/L];
}
function drawReactions(p,s,res){
 const mid=s.nodes.reduce((a,n)=>a+n.x,0)/s.nodes.length,small=1e-6*res.scale,labels=[];
 for(const r of res.reactions){
  const [x,y]=toCanvas(s,s.nodes[r.i].x,s.nodes[r.i].y),id=letter(r.i),left=s.nodes[r.i].x<=mid?-1:1;
  if(r.type===3&&Math.abs(r.x)>small&&Math.abs(r.y)>small){
   const [cx,cy]=cis((s.nodes[r.i].g||0)+90),q=r.r<0?-1:1,far=[x-cx*62,y+cy*62],near=[x-cx*27,y+cy*27];
   p.arrow(...(q>0?[...far,...near]:[...near,...far]),mint,2.4,9);p.wall(far,near);labels.push([id+' = '+fmt(Math.abs(r.r))+' kN',...far,mint,[[left,0],[0,1],[-left,0]],{must:true}]);continue;
  }
  if(Math.abs(r.y)>small){p.arrow(x,r.y>0?y+56:y+27,x,r.y>0?y+27:y+56,mint,2.4,9);p.wall([x,y+27],[x,y+56]);labels.push([id+'y = '+fmt(Math.abs(r.y))+' kN',x,y+44,mint,[[left,0],[-left,0],[0,1.4]],{must:true}]);}
  if(Math.abs(r.x)>small){const a=x+left*20,b=x+left*50;p.arrow(...((r.x>0)===(left<0)?[b,y,a,y]:[a,y,b,y]),mint,2.4,9);p.wall([a,y],[b,y]);labels.push([id+'x = '+fmt(Math.abs(r.x))+' kN',x+left*42,y,mint,[[left,-.9],[left,0],[left,.9],[0,-1],[0,1]],{must:true}]);}
  if(Math.abs(r.m)>small){p.turn(x,y,24,r.m>0?1:-1,mint);p.block(x-24,y-24,x+24,y+24);labels.unshift(['M'+id+' = '+fmt(Math.abs(r.m))+' kNm',x,y,mint,[[left,-1],[left,1],[-left,-1],[0,-1],[-left,1],[left,.2]],{gap:27,must:true}]);}
 }
 for(const l of labels)p.label(...l);
}
function drawDimensions(p,s){
 const xs=[...new Set(s.nodes.map(n=>Math.round(n.x*1e4)/1e4))].sort((a,b)=>a-b),ys=[...new Set(s.nodes.map(n=>Math.round(n.y*1e4)/1e4))].sort((a,b)=>a-b),y=FLOOR-12,x=16,labels=[];
 const tick=(a,b)=>p.path([[a-4,b+4],[a+4,b-4]],muted,1.4);
 const px=xs.map(v=>toCanvas(s,v,0)[0]),py=ys.map(v=>toCanvas(s,0,v)[1]);
 if(xs.length>1){p.path([[px[0],y],[px.at(-1),y]],muted,1);p.wall([px[0],y],[px.at(-1),y]);px.forEach(v=>tick(v,y));px.slice(1).forEach((v,i)=>labels.push([fmt(xs[i+1]-xs[i]),(v+px[i])/2,y,muted,[[0,-1],[1,-1],[-1,-1],[2.5,-1],[-2.5,-1]],{gap:0,size:12}]));}
 if(ys.length>1){p.path([[x,py[0]],[x,py.at(-1)]],muted,1);p.wall([x,py[0]],[x,py.at(-1)]);py.forEach(v=>tick(x,v));py.slice(1).forEach((v,i)=>labels.push([fmt(ys[i+1]-ys[i]),x,(v+py[i])/2,muted,[[1,0]],{gap:3,size:12}]));}
 return labels;
}
function drawGrid(p,s){
 let g=s.grid;const k=scaleOf(s);while(g*k<13)g*=g*k*2>=13?2:g*k*5>=13?5:10;
 const [x0,y0]=toWorld(s,0,FLOOR),[x1,y1]=toWorld(s,600,TOP);
 for(let i=Math.ceil(x0/g);i*g<=x1;i++){const [x]=toCanvas(s,i*g,0);p.path([[x,TOP],[x,FLOOR]],'#1b242b',1);}
 for(let i=Math.ceil(y0/g);i*g<=y1;i++){const [,y]=toCanvas(s,0,i*g);p.path([[0,y],[600,y]],'#1b242b',1);}
 return g;
}
function drawFrame(c,p,s,{sel=null,faint=false}={}){
 s.members.forEach((m,k)=>{
  const a=toCanvas(s,s.nodes[m.a].x,s.nodes[m.a].y),b=toCanvas(s,s.nodes[m.b].x,s.nodes[m.b].y),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  const on=sel&&sel[0]==='member'&&sel[1]===k,truss=(m.ha||s.nodes[m.a].h)&&(m.hb||s.nodes[m.b].h);
  p.path([a,b],on?gold:faint?'#5d6a74':paper,faint?2:truss?3:4.5);p.wall(a,b,9);
  // The dashed line marks the lower side, to which positive M belongs.
  if(!faint&&!truss&&L>40)p.path([[a[0]+u[0]*10-u[1]*6,a[1]+u[1]*10+u[0]*6],[b[0]-u[0]*10-u[1]*6,b[1]-u[1]*10+u[0]*6]],on?gold:'#7d8a94',1,[6,5]);
  if(m.ha&&!s.nodes[m.a].h)p.dot(a[0]+u[0]*11,a[1]+u[1]*11,4.5,bg,on?gold:paper);
  if(m.hb&&!s.nodes[m.b].h)p.dot(b[0]-u[0]*11,b[1]-u[1]*11,4.5,bg,on?gold:paper);
 });
 s.nodes.forEach((n,i)=>{
  const [x,y]=toCanvas(s,n.x,n.y),on=sel&&sel[0]==='node'&&sel[1]===i;
  drawSupport(c,p,s,i,on?gold:faint?'#6d7982':paper);
  if(on)p.dot(x,y,12,'#eac78d33');if(n.s)p.block(x-14,y,x+14,y+22);
  if(n.h)p.dot(x,y,5,bg,on?gold:faint?'#8b97a0':paper);else p.dot(x,y,faint?2.5:4,on?gold:faint?'#8b97a0':paper);
  p.block(x-6,y-6,x+6,y+6);
 });
}
const units={N:'kN',V:'kN',M:'kNm'};
// Points worth a label on one member: ends, both sides of jumps and extremes.
function keyValues(m,key){
 const {max,min}=extremes(m,key),flat=m.pieces.filter(q=>q[key].slice(1).every(k=>Math.abs(k)<1e-9*(1+Math.abs(q[key][0])))),raw=[...flat.map(q=>({x:(q.x0+q.x1)/2,v:q[key][0]})),...[max,min].filter(e=>!flat.some(q=>Math.abs(q[key][0]-e.v)<1e-6*(1+Math.abs(e.v))))];
 m.pieces.forEach((q,i)=>{if(flat.includes(q))return;const h=q.x1-q.x0,a=Nosaci.value(q[key],0),b=Nosaci.value(q[key],h);if(!i||Math.abs(at(m,key,q.x0,true)-a)>1e-6*(1+Math.abs(a)))raw.push({x:q.x0,v:a});const next=m.pieces[i+1];if(!next||Math.abs(Nosaci.value(next[key],0)-b)>1e-6*(1+Math.abs(b)))raw.push({x:q.x1,v:b});});
 const out=[];for(const r of raw)if(!out.some(o=>Math.abs(o.x-r.x)<.02*m.L&&Math.abs(o.v-r.v)<.005*(Math.abs(o.v)+1e-9)))out.push(r);
 return out;
}
function drawDiagram(p,s,res,key){
 const all=res.members.map(m=>extremes(m,key)),top=Math.max(...all.flatMap(e=>[Math.abs(e.max.v),Math.abs(e.min.v)]));
 if(top<1e-7*res.scale)return 0;
 const line=s.nodes.every(n=>Math.abs(n.y-s.nodes[0].y)<1e-9),amp=line?74:40,labels=[];
 res.members.forEach((m,k)=>{
  const A=s.nodes[m.a],pt=x=>toCanvas(s,A.x+m.c*x,A.y+m.s*x),out=key==='M'?[m.s,m.c]:[-m.s,-m.c],tip=(x,v)=>{const [a,b]=pt(x),h=amp*v/top;return [a+out[0]*h,b+out[1]*h];};
  if(key==='N'&&res.truss){
   const v=at(m,'N',0),col=Math.abs(v)<1e-7*res.scale?muted:v>0?mint:coral,a=pt(0),b=pt(m.L);p.path([a,b],col,col===muted?2:2.5+3*Math.abs(v)/top);
   labels.push({v,x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:[-m.s,-m.c],col,bar:true});return;
  }
  for(const q of m.pieces){
   const h=q.x1-q.x0;if(!h)continue;
   const cuts=[0,...Nosaci.roots(q[key],h),h];
   for(let i=1;i<cuts.length;i++){
    const t0=cuts[i-1],t1=cuts[i],n=Math.max(1,Math.min(40,Math.ceil((t1-t0)*scaleOf(s)/9))),col=Nosaci.value(q[key],(t0+t1)/2)<0?coral:mint,curve=[];
    if(Math.max(...[0,.25,.5,.75,1].map(f=>Math.abs(Nosaci.value(q[key],t0+(t1-t0)*f))))<1e-7*res.scale)continue;
    for(let j=0;j<=n;j++){const t=t0+(t1-t0)*j/n,v=Nosaci.value(q[key],t),e=tip(q.x0+t,v);curve.push(e);p.path([pt(q.x0+t),e],col+'66',1);}
    p.area([pt(q.x0+t0),...curve,pt(q.x0+t1)],col+'1f');p.path([pt(q.x0+t0),...curve,pt(q.x0+t1)],col,2);
   }
  }
  for(const o of keyValues(m,key))if(Math.abs(o.v)>1e-6*res.scale){const [x,y]=tip(o.x,o.v),q=o.v<0?-1:1;labels.push({v:o.v,x,y,d:[out[0]*q,out[1]*q],col:o.v<0?coral:mint,k});}
 });
 labels.sort((a,b)=>Math.abs(b.v)-Math.abs(a.v));const done=[];
 for(const l of labels){
  const t=fmt(l.v);if(!l.bar&&done.some(o=>o.t===t&&Math.hypot(o.x-l.x,o.y-l.y)<60))continue;
  if(p.label(t,l.x,l.y,l.col,l.bar?[l.d,[-l.d[0],-l.d[1]]]:[l.d,[l.d[1],l.d[0]],[-l.d[1],-l.d[0]],[1,0],[-1,0]],{gap:l.bar?6:3,must:l.bar||!done.length}))done.push({t,x:l.x,y:l.y});
 }
 return top;
}
// Displaced shape; `scale` is the canvas length of the largest displacement.
function drawShape(p,s,res){
 const pts=res.members.map(m=>[...Array.from({length:33},(_,j)=>m.L*j/32),...Object.values(extremes(m,'w')).map(e=>e.x)].sort((a,b)=>a-b).map(x=>{const u=at(m,'u',x),w=at(m,'w',x);return {x,d:[u*m.c-w*m.s,u*m.s+w*m.c]};}));
 const top=Math.max(...pts.flat().map(q=>Math.hypot(...q.d)));if(top<1e-12)return 0;
 const labels=[];
 res.members.forEach((m,k)=>{
  const A=s.nodes[m.a],show=q=>{const [x,y]=toCanvas(s,A.x+m.c*q.x,A.y+m.s*q.x);return [x+q.d[0]/top*42,y-q.d[1]/top*42];};
  p.path(pts[k].map(show),blue,3);
  const e=pts[k].reduce((a,q)=>Math.hypot(...q.d)>Math.hypot(...a.d)?q:a);labels.push({v:Math.hypot(...e.d),p:show(e),d:e.d,at:e.x});
 });
 s.nodes.forEach((n,i)=>{const d=res.displacements[i],v=Math.hypot(d[0],d[1]),[x,y]=toCanvas(s,n.x,n.y);if(v>.02*top)labels.push({v,p:[x+d[0]/top*42,y-d[1]/top*42],d});});
 labels.sort((a,b)=>b.v-a.v);const done=[];
 for(const l of labels){
  if(done.some(q=>Math.hypot(q[0]-l.p[0],q[1]-l.p[1])<30)||done.length>=6)continue;
  p.dot(...l.p,3.5,blue);const q=l.d[1]>0?-1:1;if(p.label(fmt(l.v*1000,3)+' mm',...l.p,blue,[[0,q],[1,q*.5],[-1,q*.5],[0,-q]],{must:!done.length}))done.push(l.p);
 }
 return top;
}
function drawMechanism(p,s,res){
 const seen=new Set();
 s.members.forEach(m=>{
  const e=[m.a,m.b].map(i=>{const [x,y]=toCanvas(s,s.nodes[i].x,s.nodes[i].y),d=res.mode[i];return [x+d[0]*34,y-d[1]*34];});p.path(e,coral,2.5,[8,6]);
  [m.a,m.b].forEach((i,j)=>{const d=res.mode[i];if(seen.has(i)||Math.hypot(d[0],d[1])<.15)return;seen.add(i);p.arrow(...toCanvas(s,s.nodes[i].x,s.nodes[i].y),...e[j],coral,1.6,7);});
 });
}
function rows(s,res){
 const small=1e-7*res.scale,n=v=>fmt(Math.abs(v)<small?0:v);
 const mm=m=>{const e=extremes(m,'w'),v=Math.abs(e.max.v)>Math.abs(e.min.v)?e.max.v:e.min.v;return fmt(v*1000,3);};
 return {reactions:res.reactions.flatMap(r=>{const id=letter(r.i);return [...(r.type<3||Math.abs(r.x)>small?[[id+'_x',n(r.x),'kN']]:[]),...(r.type<3||Math.abs(r.y)>small||Math.abs(r.x)<=small?[[id+'_y',n(r.y),'kN']]:[]),...(r.type===1?[['M_'+id,n(r.m),'kNm']]:[])];}),
  members:res.members.map((m,k)=>{
   if(res.truss){const v=at(m,'N',0);return [memberName(s,k),n(v),Math.abs(v)<small?'nulti štap':v>0?'vlak':'tlak'];}
   const N=extremes(m,'N'),V=extremes(m,'V'),M=extremes(m,'M');return [memberName(s,k),n(Math.abs(N.max.v)>Math.abs(N.min.v)?N.max.v:N.min.v),n(V.max.v),n(V.min.v),n(M.max.v),n(M.min.v),mm(m)];
  }),
  head:res.truss?['Štap','S (kN)','']:['Štap','N','V max','V min','M max','M min','w (mm)']};
}
function drawTable(p,s,res){
 const t=rows(s,res),size=Math.max(14,p.least()),h=size*1.42,max=Math.floor((FLOOR-TOP-20)/h)-1,y0=TOP+8+h/2;
 const col=(list,x,cols,head)=>{
  head.forEach((q,j)=>p.text(q,x+cols[j][0],y0,size,muted,cols[j][1]?'right':'left',list===t.reactions?110:cols[j][2]));
  const cut=list.length>max?list.slice(0,max-1):list;
  cut.forEach((r,i)=>{const y=y0+h*(i+1);if(i%2===0){p.area([[x-6,y-h/2],[x+cols.at(-1)[0]+4,y-h/2],[x+cols.at(-1)[0]+4,y+h/2],[x-6,y+h/2]],'#1a222a');}r.forEach((q,j)=>p.text(String(q).replace('_',''),x+cols[j][0],y,size,j?paper:gold,cols[j][1]?'right':'left',cols[j][2]));});
  if(cut.length<list.length)p.text('i još '+(list.length-cut.length)+', vidi Rezultate',x,y0+h*(cut.length+1),size,muted);
 };
 col(t.reactions,14,[[0,0,34],[94,1,60],[136,1,38]],['Reakcije','','']);
 if(res.truss)col(t.members,210,[[0,0,60],[150,1,80],[250,1,90]],t.head);
 else col(t.members,176,[[0,0,40],[92,1,54],[155,1,58],[218,1,58],[283,1,60],[348,1,60],[412,1,60]],t.head);
}
function drawSection(p,s){
 const q=s.section,sec=NosaciPostupak.section(q.parts);
 if(!sec){p.text('Ploština presjeka mora biti veća od nule.',300,185,16,coral,'center');return null;}
 const ps=q.parts.flatMap(r=>r.t===1?[[r.x-r.b/2,r.y-r.b/2],[r.x+r.b/2,r.y+r.b/2]]:NosaciPostupak.corners(r)),xs=ps.map(v=>v[0]),ys=ps.map(v=>v[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=Math.min(180/(x1-x0),190/(y1-y0)),to=(x,y)=>[128+(x-(x0+x1)/2)*k,184-(y-(y0+y1)/2)*k];
 q.parts.forEach((r,i)=>{
  const on=i===q.i,fill=r.neg?bg:'#86dfc433',line=on?gold:r.neg?coral:mint;
  if(r.t===1){const [x,y]=to(r.x,r.y);p.dot(x,y,r.b/2*k,fill,line);}
  else{const c=NosaciPostupak.corners(r).map(v=>to(...v));p.area(c,fill);p.path([...c,c[0]],line,2,r.neg?[5,4]:[]);}
 });
 const [cx,cy]=to(sec.y,sec.z),half=[(x1-x0)*k/2,(y1-y0)*k/2],st=NosaciPostupak.stress(sec,q.M,q.N);
 p.path([[128-half[0]-16,cy],[128+half[0]+16,cy]],blue,1.3,[8,5]);p.path([[cx,184-half[1]-14],[cx,184+half[1]+14]],blue,1.3,[8,5]);p.dot(cx,cy,4,blue);
 p.label('y',128+half[0]+16,cy,blue,[[1,1]],{gap:2});p.label('z',cx,184-half[1]-14,blue,[[1,0]],{gap:3});p.label('T',cx,cy,blue,[[1,-1],[-1,-1]],{gap:4,size:14});
 p.label(fmt(x1-x0)+' mm',128,184+half[1]+16,muted,[[0,1]],{gap:2,must:true});
 const loaded=q.M||q.N;
 if(loaded){
  // Neutral axis on the section and the stress over the height through the centroid line z.
  const {a,b,n}=st,L=Math.hypot(a,b);
  if(L>1e-12){const o=[-a*n/(L*L),-b*n/(L*L)],R=(x1-x0+y1-y0);const far=[-1,1].map(t=>to(sec.y+o[0]+t*R*b/L,sec.z+o[1]-t*R*a/L));
   const c=[];for(let i=0;i<=80;i++){const x=far[0][0]+(far[1][0]-far[0][0])*i/80,y=far[0][1]+(far[1][1]-far[0][1])*i/80;if(x>8&&x<248&&y>TOP+4&&y<FLOOR-28)c.push([x,y]);}if(c.length>1)p.path(c,gold,1.6,[3,4]);}
  const X=312,top=Math.max(Math.abs(st.max),Math.abs(st.min),1e-9),lo=st.at(sec.y,y0),hi=st.at(sec.y,y1),yt=to(0,y1)[1],yb=to(0,y0)[1],sx=v=>X+44*v/top;
  p.path([[X,yt],[X,yb]],muted,1.4);for(let i=0;i<=16;i++){const v=hi+(lo-hi)*i/16,y=yt+(yb-yt)*i/16;p.path([[X,y],[sx(v),y]],(v<0?coral:mint)+'88',1.3);}
  p.path([[X,yt],[sx(hi),yt],[sx(lo),yb],[X,yb]],paper,1.8);
  p.label('σ (MPa)',X,TOP+12,muted,[[0,0]],{gap:0,must:true});p.label(fmt(hi),X,yt,hi<0?coral:mint,[[0,-1]],{gap:3,must:true});p.label(fmt(lo),X,yb,lo<0?coral:mint,[[0,1]],{gap:3,must:true});
 }
 const size=Math.max(14,p.least()),h=Math.min(23,(FLOOR-TOP-12)/11.5),lines=[['A',fmt(sec.A/100)+' cm²'],['y_T',fmt(sec.y-x0)+' mm'],['z_T',fmt(sec.z-y0)+' mm'],['I_y',fmt(sec.Iy/1e4)+' cm⁴'],['I_z',fmt(sec.Iz/1e4)+' cm⁴'],...(sec.Iyz?[['I_yz',fmt(sec.Iyz/1e4)+' cm⁴']]:[]),['W_y gore',fmt(sec.Wt/1e3)+' cm³'],['W_y dolje',fmt(sec.Wb/1e3)+' cm³'],['W_z',fmt(sec.Wz/1e3)+' cm³'],...(loaded?[['σ najveće',fmt(st.max)+' MPa'],['σ najmanje',fmt(st.min)+' MPa']]:[])];
 lines.forEach(([a,b],i)=>{const y=TOP+16+i*h;p.text(a.replace('_',''),384,y,size,muted,'left',104);p.text(b,590,y,size,a[0]==='σ'?gold:paper,'right',98);});
 return sec;
}
// extra: {sel, ghost:{from:[x,y],to:[x,y]}, probe:{k,x}} from the open editor.
function paint(c,s,extra={}){
 const p=pen(c);c.fillStyle=bg;c.fillRect(0,0,600,360);
 let head='',right='',tone=mint;const res=solved(s);
 if(s.show===6){head='Presjek';const sec=drawSection(p,s);right=sec?'M = '+fmt(s.section.M)+' kNm   N = '+fmt(s.section.N)+' kN':'';tone=muted;}
 else{
  const key=['','N','V','M'][s.show]||'';right=status(res);tone=res.ok?mint:coral;head=[s.blind?'Shema (reakcije skrivene)':'Shema i reakcije','Uzdužna sila N (kN)','Poprečna sila V (kN)','Moment savijanja M (kNm)','Pomaci (uvećano)','Rezultati (kN, kNm)'][s.show];
  if(s.show!==5||!res.ok)drawGrid(p,s);
  if(!res.ok){drawFrame(c,p,s,{sel:extra.sel,names:false});drawLoads(p,s,extra.sel);if(res.mode)drawMechanism(p,s,res);drawNames(p,s,extra.sel);if(!s.nodes.length)p.text('Odaberi Štap pa povuci po mreži.',300,185,17,muted,'center');}
  else if(!s.show){drawFrame(c,p,s,{sel:extra.sel,names:false});const sizes=drawDimensions(p,s);drawLoads(p,s,extra.sel);if(!s.blind)drawReactions(p,s,res);for(const l of sizes)p.label(...l);drawNames(p,s,extra.sel);}
  else if(s.show===5)drawTable(p,s,res);
  else{
   if(key==='N'&&res.truss){const t=drawDiagram(p,s,res,key);drawNodesOnly(c,p,s,extra.sel);if(t)right='vlak +  tlak −';tone=paper;}
   else if(key){drawFrame(c,p,s,{sel:extra.sel,faint:true});const t=drawDiagram(p,s,res,key);drawNames(p,s);right=t?'najveće |'+key+'| = '+fmt(t)+' '+units[key]:'svugdje 0';}
   else{drawFrame(c,p,s,{sel:extra.sel,faint:true});const t=drawShape(p,s,res);drawNames(p,s);right='najveći '+fmt(t*1000,3)+' mm';tone=blue;}
  }
  if(extra.probe&&res.ok&&s.show<5){const m=res.members[extra.probe.k];if(m){const [x,y]=toCanvas(s,s.nodes[m.a].x+m.c*extra.probe.x,s.nodes[m.a].y+m.s*extra.probe.x);p.path([[x-m.s*22,y-m.c*22],[x+m.s*22,y+m.c*22]],gold,2);}}
  if(extra.ghost){const a=toCanvas(s,...extra.ghost.from),b=toCanvas(s,...extra.ghost.to);p.path([a,b],gold,3,[7,5]);p.dot(...a,5,gold);p.dot(...b,5,gold);const L=Math.hypot(extra.ghost.to[0]-extra.ghost.from[0],extra.ghost.to[1]-extra.ghost.from[1]);if(L)p.label(fmt(L)+' m',(a[0]+b[0])/2,(a[1]+b[1])/2,gold,[[0,-1],[0,1]],{must:true,size:15});}
 }
 c.fillStyle=strip;c.fillRect(0,0,600,TOP-2);c.fillRect(0,FLOOR+2,600,360-FLOOR);
 p.text(head,14,17,15,gold,'left',300);p.text(right,586,17,14,tone,'right',262);
 p.text(s.show<5?'Mreža '+fmt(s.grid)+' m, kote u m':s.show===6?'yT, zT: od lijevog i donjeg ruba':res.truss?'vlak +, tlak \u2212':'w: progib okomito na štap',14,349,12,muted,'left',270);
 p.text('Za učenje, nije dokaz nosivosti',586,349,12,muted,'right',290);
}
function drawNames(p,s,sel){s.nodes.forEach((n,i)=>{const [x,y]=toCanvas(s,n.x,n.y);p.label(letter(i),x,y,sel&&sel[0]==='node'&&sel[1]===i?gold:muted,[[-.8,-.9],[.8,-.9],[1.6,.8],[-1.6,.8],[0,-1.2],[.8,.9],[-.8,.9]],{size:14,gap:4,must:true});});}
function drawNodesOnly(c,p,s,sel){s.nodes.forEach((n,i)=>{const [x,y]=toCanvas(s,n.x,n.y);drawSupport(c,p,s,i,'#8b97a0');p.dot(x,y,4.5,bg,sel&&sel[0]==='node'&&sel[1]===i?gold:paper);});drawNames(p,s);}
return {SHOWS,paint,fit,solved,rows,status,toCanvas,toWorld,place,memberName,keyValues,scaleOf};
})();
if(typeof module!=='undefined')module.exports=NosaciPlatno;
