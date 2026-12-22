'use strict';
// Dijagrami, automatic layout (P-093). layout(state,measure) gives {ops,box,hits,legend}: a list of drawing operations that the canvas,
// the SVG file and the live surface all draw in the same way. measure(text,size,bold) is the width of a text.
//  ops  {k:'p',pts,c,w,d,z,f}  line (d dash, z closed, f fill)      {k:'c',x,y,r,c,w,f}   circle
//       {k:'b',x,y,w,h,q,c,w,f} box with rounded corners q          {k:'t',t,x,y,s,c,a,b,i} text, y is its middle, a 'm' centred
//  hits {id,x,y,w,h} for nodes, {id,pts} for links
// Uses wrap and spread of crtezraspored.js (group 'crtezi').
const DijagramiRaspored=(()=>{
const D=Dijagrami,R=22,FONT=14;
const LIGHT={bg:'#fdfcf9',ink:'#24272b',dim:'#5b6067',line:'#4a5058',fill:'#ffffff',halo:'#fdfcf9',close:'#1c7a56',far:'#3f6fa8',bad:'#b93a2c',cut:'#8a5a00',house:'#6d4fb0',gold:'#8a6414',za:'#1c7a56',protiv:'#b93a2c',odgovor:'#2f66ad',zaBg:'#eef7f1',protivBg:'#fcefec',odgovorBg:'#eef3fb',claimBg:'#fbf4e2'};
const DARK={bg:'#15181b',ink:'#f1eee8',dim:'#b3b9c0',line:'#aeb6be',fill:'#1f2429',halo:'#15181b',close:'#7fd8b0',far:'#93bdf5',bad:'#f59b8e',cut:'#e6b660',house:'#c1acf5',gold:'#e3c18b',za:'#7fd8b0',protiv:'#f59b8e',odgovor:'#93bdf5',zaBg:'#17281f',protivBg:'#2e1c1a',odgovorBg:'#18232f',claimBg:'#2b2517'};
const LINK={blizak:'close',stopljen:'close',udaljen:'far',sukob:'bad',stopljensukob:'bad',prekid:'cut',jaka:'close',slaba:'far',napeta:'bad'};
const pen=()=>{
 const ops=[];
 return {ops,
  line:(pts,c,w=1.6,more={})=>{ops.push({k:'p',pts,c,w,...more});},
  circle:(x,y,r,c,w,f,more={})=>{ops.push({k:'c',x,y,r,c,w,f,...more});},
  box:(x,y,w,h,q,c,b,f,more={})=>{ops.push({k:'b',x,y,w,h,q,c,b,f,...more});},
  text:(t,x,y,s,c,more={})=>{ops.push({k:'t',t,x,y,s,c,a:'m',...more});},
 };
};
const mid=(a,b)=>(a+b)/2;
// A double surname breaks at its own hyphen before a word is cut.
const pieces=t=>t.split(/\s+/).flatMap(w=>w.split(/(?<=\S-)(?=\S)/));
const wrap=(t,max,M,size)=>CrtezRaspored.wrap(t.split(/\s+/).map(w=>M(w,size)>max?w.replace(/(\S)-(?=\S)/g,'$1-\u200b '):w).join(' '),max,M,size).map(l=>l.replace(/\u200b ?/g,''));
// ---- lines with a meaning ----
// Points at equal distances along a path, with the direction there.
function along(pts,step,first=0){
 const out=[];let left=first;if(!(step>0))return out;
 for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i-1],[u,v]=pts[i],L=Math.hypot(u-x,v-y);if(L<1e-9)continue;const dx=(u-x)/L,dy=(v-y)/L;
  for(;left<=L;left+=step)out.push([x+dx*left,y+dy*left,dx,dy]);left-=L;
 }
 return out;
}
const pathLength=p=>p.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0);
const shift=(pts,by)=>along(pts,Math.max(4,pathLength(pts)/600)).map(([x,y,dx,dy])=>[x-dy*by,y+dx*by]);
function zigzag(pts,size=5,step=5){const L=pathLength(pts),n=Math.max(4,Math.min(400,2*Math.round(L/step/2))),q=along(pts,L/n-1e-9).slice(0,n+1);return q.map(([x,y,dx,dy],i)=>{const s=i<2||i>q.length-3?0:(i%2?1:-1)*size;return [x-dy*s,y+dx*s];});}
function quality(p,pts,type,T,id){
 const c=T[LINK[type]],go=(q,w=1.7,more={})=>p.line(q,c,w,{id,...more});
 if(type==='blizak'){go(shift(pts,2.4));go(shift(pts,-2.4));}
 else if(type==='stopljen'){go(shift(pts,4));go(pts);go(shift(pts,-4));}
 else if(type==='udaljen')go(pts,2,{d:[1.5,5]});
 else if(type==='sukob')go(zigzag(pts));
 else if(type==='stopljensukob'){go(shift(pts,6.5),1.4);go(zigzag(pts,4),1.6);go(shift(pts,-6.5),1.4);}
 else if(type==='prekid'){
  const L=pathLength(pts),q=along(pts,L/40),at=q.filter((_,i)=>i<=18),to=q.filter((_,i)=>i>=22);go(at,2);go(to,2);
  for(const [x,y,dx,dy] of [at.at(-1),to[0]])go([[x-dy*7,y+dx*7],[x+dy*7,y-dx*7]],2);
 }
}
function arrow(p,x,y,dx,dy,c,id,s=10){p.line([[x,y],[x-dx*s-dy*s*.45,y-dy*s+dx*s*.45],[x-dx*s+dy*s*.45,y-dy*s-dx*s*.45]],c,1,{z:true,f:c,id});}
function tie(p,pts,l,T,id){
 const c=T[LINK[l.t]],L=pathLength(pts);
 // A very long tie (elements pulled far apart) is drawn with longer steps and marks farther apart, not with more of them.
 // The line stops exactly 7 short of the tip of an arrow, else exactly at the element: the last step is never left out.
 const step=Math.max(1,L/600),lo=l.f&2?Math.min(7,L/2):0,hi=Math.max(lo,L-(l.f&1?7:0));
 const inner=along(pts,step,lo).slice(0,Math.ceil((hi-lo)/step)).map(q=>[q[0],q[1]]);
 inner.push(l.f&1?along(pts,L+1,hi)[0].slice(0,2):pts.at(-1));
 p.line(inner,c,l.t==='jaka'?4.2:2,{id,...(l.t==='slaba'?{d:[1.5,6]}:{})});
 // Hartman: jagged marks across the line.
 if(l.t==='napeta'){
  const lo=l.f&2?18:8,hi=L-(l.f&1?18:8),gap=Math.max(11,L/150),n=Math.max(1,Math.floor((hi-lo)/gap)),off=((hi-lo)-(n-1)*gap)/2;
  if(hi>lo)for(const [x,y,dx,dy] of along(pts,gap,lo+off))if((x-pts.at(-1)[0])**2+(y-pts.at(-1)[1])**2>(l.f&1?18:8)**2)p.line([[x-dy*6-dx*2.5,y+dx*6-dy*2.5],[x+dy*6+dx*2.5,y-dx*6+dy*2.5]],c,1.7,{id});
 }
 const q=along(pts,L/8-1e-9);
 if(l.f&1)arrow(p,...pts.at(-1),q.at(-1)[2],q.at(-1)[3],c,id,13);if(l.f&2)arrow(p,...pts[0],-q[0][2],-q[0][3],c,id,13);
}
// A straight line or the gentlest arc that keeps off the other nodes. a and b are {x,y,r}; walls are {x0,y0,x1,y1}.
// taken counts the points of earlier lines by squares of 10, so that lines do not lie on each other.
const square=(x,y)=>Math.round(x/10)+','+Math.round(y/10);
const mark=(taken,pts)=>{for(const [x,y] of pts){const k=square(x,y);taken.set(k,(taken.get(k)||0)+1);}};
function route(a,b,walls,taken,start=0){
 const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;let best=null;
 const steps=Math.min(160,Math.max(40,Math.ceil(L/9)));
 // Only the walls that an arc could reach are looked at.
 const near=walls.filter(w=>w.x1>Math.min(a.x,b.x)-405&&w.x0<Math.max(a.x,b.x)+405&&w.y1>Math.min(a.y,b.y)-405&&w.y0<Math.max(a.y,b.y)+405);
 for(const bow of [0,14,-14,30,-30,52,-52,80,-80,115,-115,160,-160,220,-220,300,-300,400,-400]){
  if(Math.abs(bow)<start)continue;if(best&&best.cost<=Math.abs(bow)*.35)break;
  const cx=mid(a.x,b.x)+nx*bow*2,cy=mid(a.y,b.y)+ny*bow*2,all=[];
  for(let i=0;i<=steps;i++){const t=i/steps,u=1-t;all.push([u*u*a.x+2*u*t*cx+t*t*b.x,u*u*a.y+2*u*t*cy+t*t*b.y]);}
  const pts=all.filter(([x,y])=>Math.hypot(x-a.x,y-a.y)>=a.r&&Math.hypot(x-b.x,y-b.y)>=b.r);if(pts.length<3)continue;
  // The ends lie exactly on the edge of the symbol.
  const edge=(c,q)=>{const d=Math.hypot(q[0]-c.x,q[1]-c.y);return [c.x+(q[0]-c.x)*c.r/d,c.y+(q[1]-c.y)*c.r/d];};pts.unshift(edge(a,pts[0]));pts.push(edge(b,pts.at(-1)));
  let cost=Math.abs(bow)*.35;for(const [x,y] of pts){for(const w of near)if(x>w.x0-5&&x<w.x1+5&&y>w.y0-5&&y<w.y1+5)cost+=w.own?9:30;cost+=3*Math.min(3,taken.get(square(x,y))||0);}
  if(!best||cost<best.cost-1e-9)best={cost,pts};
 }
 // Two elements on the same spot: a short stroke above them, so that the line can still be seen and picked.
 if(!best)return [[a.x,a.y-a.r],[a.x,a.y-a.r-30]];mark(taken,best.pts);return best.pts;
}

// ---- genogram ----
// The stub beside a single parent is dash and dot, so that it is not taken for an unmarried couple.
const ALONE=[12,4,2,4];
function genogram(s,M,T,p,hits){
 const g=D.generations(s),map=D.byId(s),unions=D.couples(s),cell=new Map();
 const yearsOf=n=>n.x?(n.b||n.d?(n.b||'?')+'-'+(n.d||'?'):''):n.b?'r. '+n.b:'';
 for(const n of s.nodes){
  const wide=Math.min(150,Math.max(92,...pieces(n.t).map(w=>M(w,FONT)))),lines=n.t?wrap(n.t,wide,M,FONT):[],y=yearsOf(n);
  cell.set(n.id,{n,lines,years:y,w:Math.max(2*R+10,...lines.map(l=>M(l,FONT)),y?M(y,12):0),h:lines.length*17+(y?16:0),x:0});
 }
 // A row is a list of blocks: brothers and sisters in birth order with their partners, or partners without parents in the drawing.
 const placed=new Set(),blocks=[],loose=q=>q&&!placed.has(q)&&!D.parentsOf(s,q);
 function expand(id,dir=0){
  placed.add(id);const mates=D.couplesOf(s,id).map(u=>D.other(u,id)).filter(loose),left=[],right=[];
  mates.forEach((q,i)=>{if(!loose(q))return;const side=dir||(mates.length>1?(i?1:-1):map.get(id).s==='z'&&map.get(q).s!=='z'?-1:1);if(side<0)left.unshift(...expand(q,-1));else right.push(...expand(q,1));});
  return [...left,id,...right];
 }
 // Brothers and sisters share a row; only a marriage between generations can part them, and then each row has its own block.
 for(const u of unions)for(const row of new Set(u.kids.map(([k])=>g.get(k))))blocks.push({g:row,u,ids:u.kids.filter(([k])=>g.get(k)===row&&!placed.has(k)).flatMap(([k])=>expand(k))});
 for(const n of [...s.nodes].sort((a,b)=>D.couplesOf(s,b.id).length-D.couplesOf(s,a.id).length))if(!placed.has(n.id))blocks.push({g:g.get(n.id),u:null,ids:expand(n.id)});
 const depth=s.nodes.length?Math.max(...g.values())+1:0,rows=Array.from({length:depth},(_,i)=>blocks.filter(b=>b.g===i));
 const blockOf=new Map(blocks.flatMap(b=>b.ids.map(id=>[id,b])));
 const partners=(a,b)=>unions.some(u=>u.a===a&&u.b===b||u.a===b&&u.b===a);
 const gap=(a,b)=>{const A=cell.get(a),B=cell.get(b),q=(A.w+B.w)/2;return blockOf.get(a)!==blockOf.get(b)?q+40:partners(a,b)?Math.max(q+30,112):q+(D.couplesOf(s,a).some(u=>!u.b)?30:18);};
 const X=id=>cell.get(id).x;
 const pack=row=>{let x=0,prev=null;const ids=row.flatMap(b=>b.ids);for(const id of ids){if(prev)x+=gap(prev,id);cell.get(id).x=x;prev=id;}for(const id of ids)cell.get(id).x-=x/2;};
 const ends=u=>u.b?mid(X(u.a),X(u.b)):X(u.a),span=u=>mid(X(u.kids[0][0]),X(u.kids.at(-1)[0]));
 // How bad an order of blocks is: long and crossed lines, and a husband to the right of his wife.
 const bad=()=>{
  let c=0;const by=new Map();
  for(const u of unions){
   if(u.b){const a=map.get(u.a),d=X(u.b)-X(u.a);c+=Math.abs(d);if(a.s!==map.get(u.b).s&&(a.s==='m'||map.get(u.b).s==='z')!==d>0)c+=260;}
   if(u.kids.length){const m=ends(u),k=span(u),r=g.get(u.a);c+=Math.abs(m-k)*1.2;if(!by.has(r))by.set(r,[]);for(const q of by.get(r))if((q[0]-m)*(q[1]-k)<0)c+=500;by.get(r).push([m,k]);}
  }
  for(const l of s.links)if(l.k==='odnos')c+=Math.abs(X(l.a)-X(l.b))*.05;
  return c;
 };
 rows.forEach(pack);let now=bad();
 for(let pass=0,moved=true;moved&&pass<12;pass++){
  moved=false;
  for(const row of rows)for(let i=0;i<row.length;i++)for(let j=0;j<row.length;j++){
   if(i===j)continue;const [b]=row.splice(i,1);row.splice(j,0,b);pack(row);const c=bad();
   if(c<now-1e-6){now=c;moved=true;}else{row.splice(j,1);row.splice(i,0,b);}
   pack(row);
  }
 }
 // Positions: parents above the middle of their children, everybody at least one gap apart and in the order chosen above.
 const order=rows.map(r=>r.flatMap(b=>b.ids)),gaps=order.map(r=>r.slice(1).map((id,i)=>gap(r[i],id)));
 const fix=(r,want,weight)=>{if(order[r].length)CrtezRaspored.spread(want,weight,gaps[r]).forEach((x,i)=>{cell.get(order[r][i]).x=x;});};
 for(let pass=0;pass<70;pass++){
  const down=pass%2===0;
  for(let i=0;i<rows.length;i++){
   const r=down?i:rows.length-1-i,move=new Map();
   if(down)for(const b of rows[r]){if(b.u){const by=ends(b.u)-span(b.u);for(const id of b.ids)move.set(id,[by,1]);}}
   else for(const u of unions)if(u.kids.length&&g.get(u.a)===r){const by=span(u)-ends(u);for(const id of [u.a,u.b])if(id){const q=move.get(id)||[0,0];move.set(id,[(q[0]*q[1]+by)/(q[1]+1),q[1]+1]);}}
   fix(r,order[r].map(id=>X(id)+(move.get(id)?.[0]||0)),order[r].map(id=>move.has(id)?1:.08));
  }
 }
 // A moved person keeps the row and the order (birth order must not change), the neighbours make room.
 order.forEach((r,i)=>{if(r.some(id=>s.off[id]))fix(i,r.map(id=>X(id)+(s.off[id]?.[0]||0)),r.map(id=>s.off[id]?60:1));});
 // Couples that are not neighbours are joined below the names, each in its own track.
 const at=new Map(order.flatMap(r=>r.map((id,i)=>[id,i]))),near=u=>u.b&&Math.abs(at.get(u.a)-at.get(u.b))===1;
 const tracked=(list,range)=>{const tracks=[];for(const u of [...list].sort((a,b)=>range(a)[1]-range(a)[0]-(range(b)[1]-range(b)[0]))){const [lo,hi]=range(u);let t=0;while(tracks[t]?.some(q=>q[0]<hi+12&&q[1]>lo-12))t++;(tracks[t]??=[]).push([lo,hi]);u.track=t;}return tracks.length;};
 const geo=new Map(unions.map(u=>[u.id,{u}]));let y=R+4;const tops=[],info=[];
 // Where the line towards the children goes down: between the two names, or beside a single parent.
 const feet=new Set();
 for(const q of geo.values()){
  const {u}=q,A=cell.get(u.a),B=u.b&&cell.get(u.b);
  if(!B)q.drop=A.x+A.w/2+12;
  else if(near(u)){const [l,r]=A.x<B.x?[A,B]:[B,A],lo=l.x+l.w/2,hi=r.x-r.w/2;q.drop=Math.max(l.x+R+6,Math.min(r.x-R-6,mid(lo,hi)));}
  else q.drop=mid(A.x,B.x);
  if(u.kids.length){const others=s.nodes.filter(n=>g.get(n.id)===g.get(u.a)+1&&!u.kids.some(k=>k[0]===n.id)).map(n=>X(n.id));for(const d of [0,7,-7,14,-14])if(!others.some(x=>Math.abs(x-q.drop-d)<4)&&!feet.has(Math.round(q.drop+d))){q.drop+=d;break;}feet.add(Math.round(q.drop));}
  // Twins share one point.
  q.groups=[];for(const [k,rel] of u.kids){const tw=u.tw.find(w=>w[1]===k);if(tw)q.groups.at(-1).push([k,rel,tw[2]]);else q.groups.push([[k,rel,false]]);}
  q.points=q.groups.map(l=>l.length>1?mid(X(l[0][0]),X(l.at(-1)[0])):X(l[0][0]));
 }
 for(let r=0;r<depth;r++){
  tops[r]=y;const mine=[...geo.values()].filter(q=>g.get(q.u.a)===r),far=mine.filter(q=>q.u.b&&!near(q.u)),names=Math.max(0,...order[r].map(id=>cell.get(id).h));
  const lanes=tracked(far,q=>[Math.min(X(q.u.a),X(q.u.b)),Math.max(X(q.u.a),X(q.u.b))]);
  const bars=mine.filter(q=>q.u.kids.length),steps=tracked(bars,q=>[Math.min(q.drop,...q.points)-4,Math.max(q.drop,...q.points)+4]);
  const under=y+R+5+names;for(const q of far)q.lane=under+20+q.track*30;
  const from=under+(lanes?lanes*30+2:0);
  // The far track of a couple is counted first, then the bars of the children.
  bars.forEach(q=>{q.bar=from+16+q.track*14;});info[r]={under};
  y=from+(bars.length?16+(steps-1)*14:0)+(bars.some(q=>q.groups.some(l=>l.length>1))?44:26)+R+14;
 }
 const Y=id=>tops[g.get(id)],walls=[...cell.values()].map(c=>({id:c.n.id,x0:c.x-Math.max(R,c.w/2),x1:c.x+Math.max(R,c.w/2),y0:Y(c.n.id)-R,y1:Y(c.n.id)+R+4+c.h}));
 const used=new Set();
 // Households lie under everything else.
 s.groups.forEach((m,i)=>{for(const pts of outlineOf(m,walls))p.line(pts,T.house,1.8,{z:true,d:[9,5],id:0,f:T.house+(s.light?'0d':'14')});used.add('house');});
 // Couples.
 for(const q of geo.values()){
  const {u}=q,ya=Y(u.a),dash=!u.b?{d:ALONE}:u.t==='veza'?{d:[7,5]}:{};let slash,label;q.from=ya;
  if(!u.b){q.pts=[[X(u.a)+R,ya],[q.drop,ya]];p.line(q.pts,T.line,1.7,{id:u.id,...dash});used.add('sam');}
  else{
   const [l,r]=X(u.a)<X(u.b)?[u.a,u.b]:[u.b,u.a],A=cell.get(l),B=cell.get(r);
   if(near(u)){q.pts=[[A.x+R,ya],[B.x-R,ya]];slash=[A.x+R+(B.x-A.x-2*R)*(u.kids.length?.24:.5),ya];label=[mid(A.x,B.x),ya-9];}
   else{const h=(q.track%3+1)*6;q.pts=[[A.x+Math.sqrt(R*R-h*h)*(map.get(l).s==='m'?R/Math.sqrt(R*R-h*h):map.get(l).s==='n'?(R*1.2-h)/Math.sqrt(R*R-h*h):1),ya+h],[A.x+A.w/2+7,ya+h],[A.x+A.w/2+7,q.lane],[B.x-B.w/2-7,q.lane],[B.x-B.w/2-7,ya+h],[B.x-(map.get(r).s==='m'?R:map.get(r).s==='n'?R*1.2-h:Math.sqrt(R*R-h*h)),ya+h]];
    q.from=q.lane;slash=[A.x+A.w/2+26,q.lane];label=[A.x+A.w/2+62,q.lane-9];}
   p.line(q.pts,T.line,1.7,{id:u.id,...dash});used.add(u.t);
   const cuts=u.t==='razvedeni'?[-4,4]:u.t==='razdvojeni'?[0]:[];for(const c of cuts)p.line([[slash[0]+c-5,slash[1]+9],[slash[0]+c+5,slash[1]-9]],T.ink,1.9,{id:u.id});
   const say=[u.y&&(u.t==='veza'?'od ':'b. ')+u.y,u.z&&(u.t==='razvedeni'?'r. ':u.t==='razdvojeni'?'odv. ':'do ')+u.z].filter(Boolean);
   if(near(u)&&say.length){const w=Math.max(...say.map(t=>M(t,11)))/2;walls.push({id:0,x0:label[0]-w,x1:label[0]+w,y0:label[1]-say.length*13,y1:label[1]+2,own:true});}
   if(near(u))say.reverse().forEach((t,i)=>p.text(t,label[0],label[1]-3-i*13,11,T.dim,{id:u.id,o:true}));else if(say.length)p.text(say.join(', '),label[0]+M(say.join(', '),11)/2-24,label[1],11,T.dim,{id:u.id,o:true});
   if(u.y&&u.t!=='veza')used.add('godb');if(u.z&&u.t==='razvedeni')used.add('godr');if(u.z&&u.t==='razdvojeni')used.add('godo');
  }
  hits.push({id:u.id,pts:q.pts});
 }
 // Children.
 for(const q of geo.values()){
  const {u}=q;if(!u.kids.length)continue;
  p.line([[q.drop,q.from],[q.drop,q.bar]],T.line,1.7,{id:u.id});
  const lo=Math.min(q.drop,...q.points),hi=Math.max(q.drop,...q.points);if(hi-lo>.5)p.line([[lo,q.bar],[hi,q.bar]],T.line,1.7,{id:u.id});
  q.groups.forEach((l,i)=>l.forEach(([k,rel,same],j)=>{
   const style=rel==='p'?{d:[7,4]}:rel==='u'?{d:[1.5,4]}:{},c=cell.get(k),top=Y(k)-R*(c.n.s==='n'?1.2:1);p.line([[q.points[i],q.bar],[c.x,top]],T.line,1.7,{id:k,...style});
   if(rel!=='b')used.add(rel);if(l.length>1)used.add('blizanci');
   if(same){const t=.55,b=cell.get(l[j-1][0]),yy=q.bar+(Y(k)-R-q.bar)*t;p.line([[q.points[i]+(b.x-q.points[i])*t,yy],[q.points[i]+(c.x-q.points[i])*t,yy]],T.line,1.7,{id:k});used.add('jednojajcani');}
  }));
 }
 // Relationship lines run around other people.
 const taken=new Map();for(const o of p.ops)if(o.k==='p'&&o.c===T.line)mark(taken,along(o.pts,10));
 for(const l of s.links)if(l.k==='odnos'){
  const a={x:X(l.a),y:Y(l.a),r:R+4},b={x:X(l.b),y:Y(l.b),r:R+4};
  const pts=route(a,b,walls.map(w=>w.id===l.a||w.id===l.b?{...w,y0:w.y0+2*R,own:true}:w),taken,Math.abs(a.y-b.y)<1&&Math.abs(at.get(l.a)-at.get(l.b))===1||Math.abs(a.x-b.x)<14?14:0);
  quality(p,pts,l.t,T,l.id);used.add(l.t);hits.push({id:l.id,pts});
 }
 // People.
 for(const c of cell.values()){
  const {n}=c,x=c.x,yy=Y(n.id),id=n.id,q=R*1.2,shape=(k,w,f)=>n.s==='m'?p.box(x-R+k,yy-R+k,2*(R-k),2*(R-k),0,T.ink,w,f,{id}):n.s==='z'?p.circle(x,yy,R-k,T.ink,w,f,{id}):p.line([[x,yy-q+k*1.4],[x+q-k*1.4,yy],[x,yy+q-k*1.4],[x-q+k*1.4,yy]],T.ink,w,{z:true,f,id});
  shape(0,1.9,T.fill);if(n.i){shape(4.5,1.6,'none');used.add('indeks');}used.add(n.s);
  if(n.x){const e=n.s==='m'?R:n.s==='z'?R*.707:q/2;p.line([[x-e,yy-e],[x+e,yy+e]],T.ink,1.7,{id});p.line([[x-e,yy+e],[x+e,yy-e]],T.ink,1.7,{id});used.add('smrt');}
  let ty=yy+R+13+(n.s==='n'?3:0);for(const t of c.lines){p.text(t,x,ty,FONT,T.ink,{id,o:true});ty+=17;}if(c.years)p.text(c.years,x,ty-1,12,T.dim,{id,o:true});
  hits.push({id,x:x-Math.max(R,c.w/2),y:yy-R-3,w:Math.max(2*R,c.w),h:2*R+8+c.h,row:g.get(id)});
 }
 return genLegend(used,T);
}
// A closed line around the members that goes around everybody else: cells of a grid are joined by free corridors, then traced.
function outlineOf(ids,walls){
 const span=k=>Math.max(...walls.map(w=>w[k+'1']))-Math.min(...walls.map(w=>w[k+'0']));
 const S=Math.max(8,Math.ceil(Math.sqrt(span('x')*span('y')/40000))),mine=walls.filter(w=>ids.includes(w.id)),rest=walls.filter(w=>!ids.includes(w.id)),x0=Math.min(...walls.map(w=>w.x0))-6*S,y0=Math.min(...walls.map(w=>w.y0))-6*S;
 const W=Math.ceil((Math.max(...walls.map(w=>w.x1))-x0)/S)+6,H=Math.ceil((Math.max(...walls.map(w=>w.y1))-y0)/S)+6,on=new Uint8Array(W*H),no=new Uint8Array(W*H);
 const paint=(g,w,pad,v=1)=>{for(let j=Math.max(0,Math.floor((w.y0-pad-y0)/S));j<=Math.min(H-1,Math.floor((w.y1+pad-y0)/S));j++)for(let i=Math.max(0,Math.floor((w.x0-pad-x0)/S));i<=Math.min(W-1,Math.floor((w.x1+pad-x0)/S));i++)g[j*W+i]=v;};
 for(const w of rest)paint(no,w,3);
 const seat=w=>Math.floor(((w.y0+w.y1)/2-y0)/S)*W+Math.floor(((w.x0+w.x1)/2-x0)/S);
 mine.forEach((w,k)=>{
  if(k){// shortest way from what is already joined
   const goal=seat(w),from=new Int32Array(W*H).fill(-1),queue=[];for(let i=0;i<W*H;i++)if(on[i]){from[i]=i;queue.push(i);}
   for(let h=0;h<queue.length&&from[goal]<0;h++){const q=queue[h],i=q%W,j=(q-i)/W;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,n=v*W+u;if(u<1||v<1||u>W-2||v>H-2||from[n]>=0||no[n])continue;from[n]=q;queue.push(n);}}
   if(from[goal]>=0)for(let q=goal;from[q]!==q;q=from[q])for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(!no[q+a*W+b])on[q+a*W+b]=1;
  }
  paint(on,w,9);for(const r of rest)paint(on,r,2,0);
 });
 const is=(i,j)=>i>=0&&j>=0&&i<W&&j<H&&on[j*W+i]===1,edges=new Map(),add=(a,b,c,d)=>{const k=a+','+b;if(!edges.has(k))edges.set(k,[]);edges.get(k).push([c,d]);};
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(is(i,j)){if(!is(i,j-1))add(i,j,i+1,j);if(!is(i+1,j))add(i+1,j,i+1,j+1);if(!is(i,j+1))add(i+1,j+1,i,j+1);if(!is(i-1,j))add(i,j+1,i,j);}
 const loops=[];
 while(edges.size){
  const start=edges.keys().next().value,loop=[];let k=start;
  do{const list=edges.get(k),q=list.pop();if(!list.length)edges.delete(k);loop.push(k.split(',').map(Number));k=q.join();}while(k!==start&&edges.has(k));
  const c=loop.filter((q,i)=>{const a=loop.at(i-1),b=loop[(i+1)%loop.length];return !(a[0]===q[0]&&q[0]===b[0]||a[1]===q[1]&&q[1]===b[1]);}).map(([i,j])=>[x0+i*S,y0+j*S]);
  if(c.length<4)continue;const out=[];
  c.forEach((q,i)=>{const a=c.at(i-1),b=c[(i+1)%c.length],cutAt=o=>{const L=Math.hypot(o[0]-q[0],o[1]-q[1]),r=Math.min(9,L/2);return [q[0]+(o[0]-q[0])*r/L,q[1]+(o[1]-q[1])*r/L];},u=cutAt(a),v=cutAt(b);for(let t=0;t<=1;t+=.25){const w=1-t;out.push([w*w*u[0]+2*w*t*q[0]+t*t*v[0],w*w*u[1]+2*w*t*q[1]+t*t*v[1]]);}});
  loops.push(out);
 }
 return loops;
}
// Every entry of a legend is [text, draw(pen, x, y)]; the sample is 44 wide with its middle at (x, y).
function genLegend(used,T){
 const has=k=>used.has(k),out=[],add=(k,t,f)=>{if(has(k))out.push([t,f]);},ln=(p,x,y,more={},c=T.line)=>p.line([[x-20,y],[x+20,y]],c,1.7,more);
 add('m','Muškarac',(p,x,y)=>p.box(x-9,y-9,18,18,0,T.ink,1.6,T.fill));add('z','Žena',(p,x,y)=>p.circle(x,y,9.5,T.ink,1.6,T.fill));
 add('n','Spol nepoznat ili nije naveden',(p,x,y)=>p.line([[x,y-11],[x+11,y],[x,y+11],[x-11,y]],T.ink,1.6,{z:true,f:T.fill}));
 add('indeks','Indeksna osoba (o njoj je genogram)',(p,x,y)=>{p.circle(x,y,10,T.ink,1.4,T.fill);p.circle(x,y,6.5,T.ink,1.2,'none');});
 add('smrt','Umrla osoba',(p,x,y)=>{p.box(x-9,y-9,18,18,0,T.ink,1.6,T.fill);p.line([[x-9,y-9],[x+9,y+9]],T.ink,1.5);p.line([[x-9,y+9],[x+9,y-9]],T.ink,1.5);});
 add('brak','Brak',(p,x,y)=>ln(p,x,y));add('veza','Izvanbračna zajednica',(p,x,y)=>ln(p,x,y,{d:[7,5]}));add('sam','Upisan je samo jedan roditelj',(p,x,y)=>ln(p,x,y,{d:ALONE}));
 const slash=(p,x,y)=>p.line([[x-5,y+8],[x+5,y-8]],T.ink,1.8);
 add('razdvojeni','Razdvojeni',(p,x,y)=>{ln(p,x,y);slash(p,x,y);});add('razvedeni','Razvedeni',(p,x,y)=>{ln(p,x,y);slash(p,x-4,y);slash(p,x+4,y);});
 add('p','Posvojeno dijete',(p,x,y)=>p.line([[x,y-13],[x,y+13]],T.line,1.7,{d:[7,4]}));add('u','Udomljeno dijete',(p,x,y)=>p.line([[x,y-13],[x,y+13]],T.line,1.8,{d:[1.5,4]}));
 if(has('blizanci'))out.push(['Blizanci',(p,x,y)=>p.line([[x-10,y+10],[x,y-10],[x+10,y+10]],T.line,1.7)]);
 add('jednojajcani','Jednojajčani blizanci',(p,x,y)=>{p.line([[x-10,y+10],[x,y-10],[x+10,y+10]],T.line,1.7);p.line([[x-5.5,y+1],[x+5.5,y+1]],T.line,1.7);});
 add('house','Žive u istom kućanstvu',(p,x,y)=>p.box(x-19,y-9,38,18,6,T.house,1.7,'none',{d:[7,4]}));
 for(const k of Object.keys(D.RELATION))add(k,D.RELATION[k],(p,x,y)=>quality(p,[[x-21,y],[x+21,y]],k,T));
 const short=[has('godb')&&'b. = godina braka',has('godr')&&'r. = godina razvoda',has('godo')&&'odv. = godina razdvajanja'].filter(Boolean);if(short.length)out.push([short.join(', '),null]);
 return out;
}

// ---- ecomap ----
function ecomap(s,M,T,p,hits){
 const c=s.nodes.find(n=>n.c),rest=s.nodes.filter(n=>!n.c),disc=(n,wide,size,least)=>{
  const longest=Math.max(...pieces(n.t).map(w=>M(w,size,n.c))),lines=wrap(n.t,Math.max(wide,Math.min(longest,150)),(t,q)=>M(t,q,n.c),size),h=size*1.25;
  // The circle holds every line, not only the corners of a rectangle around all of them.
  const r=Math.max(least,...lines.map((l,i)=>Math.hypot(M(l,size,n.c)/2,Math.abs(i-(lines.length-1)/2)*h+h/2)))+9;return {n,lines,r,size,h,x:0,y:0};
 };
 if(!c)return [];
 const C=disc(c,120,15,46),N=rest.map(n=>disc(n,88,FONT,26)),n=N.length,r=Math.max(26,...N.map(q=>q.r));
 let best=null;
 for(let k=1;k<=4&&n;k++){
  const step=2*Math.PI/(Math.ceil(n/k)*k),near=n>k?(r+7)/Math.sin(Math.min(Math.PI/2,step*k/2)):0,pass=k>1&&n>2?(r+7)/Math.sin(Math.min(Math.PI/2,step)):0;
  const first=Math.max(C.r+r+78,near,pass),out=first+(k-1)*(2*r+26);if(!best||out<best.out*(k>1?.82:1))best={k,first,out,step};
 }
 N.forEach((q,i)=>{const a=-Math.PI/2+i*best.step,d=best.first+(i%best.k)*(2*r+26);q.x=Math.cos(a)*d;q.y=Math.sin(a)*d;});
 const all=[C,...N],map=new Map(all.map(q=>[q.n.id,q]));for(const q of all){const o=s.off[q.n.id];if(o){q.x+=o[0];q.y+=o[1];}}
 const used=new Set(),taken=new Map();
 for(const l of s.links){
  const a=map.get(l.a),b=map.get(l.b),walls=all.filter(q=>q!==a&&q!==b).map(q=>({x0:q.x-q.r,x1:q.x+q.r,y0:q.y-q.r,y1:q.y+q.r}));
  const pts=route({x:a.x,y:a.y,r:a.r+3},{x:b.x,y:b.y,r:b.r+3},walls,taken);tie(p,pts,l,T,l.id);used.add(l.t);if(l.f)used.add('f');hits.push({id:l.id,pts});
 }
 for(const q of all){
  p.circle(q.x,q.y,q.r,q.n.c?T.gold:T.ink,q.n.c?2.6:1.7,T.fill,{id:q.n.id});q.lines.forEach((t,i)=>p.text(t,q.x,q.y+(i-(q.lines.length-1)/2)*q.h,q.size,T.ink,{id:q.n.id,b:q.n.c}));
  hits.push({id:q.n.id,x:q.x-q.r,y:q.y-q.r,w:2*q.r,h:2*q.r});
 }
 const out=[];for(const k of Object.keys(D.TIE))if(used.has(k))out.push([{jaka:'Jaka ili važna veza',slaba:'Slaba ili nesigurna veza',napeta:'Napeta ili sukobljena veza'}[k],(p,x,y)=>tie(p,[[x-21,y],[x+21,y]],{t:k,f:0},T)]);
 if(used.has('f'))out.push(['Smjer pomoći, energije ili zanimanja',(p,x,y)=>{p.line([[x-20,y],[x+12,y]],T.line,2);arrow(p,x+20,y,1,0,T.line,0,11);}]);
 return out;
}

// ---- trees ----
// Places boxes {id,w,h,kids:[units]} level by level; a unit is a list of boxes that stay side by side. a: across, m: along the levels.
function tidy(root,level,apart){
 const size=[];(function scan(b,d){size[d]=Math.max(size[d]||0,b.m);for(const u of b.kids)for(const k of u)scan(k,d+1);})(root,0);
 const start=[];size.reduce((q,v,i)=>{start[i]=q;return q+v+level;},0);
 // Contours: the free edge on both sides of a subtree, by level.
 function place(b,d){
  let edge=[];const parts=[];
  for(const unit of b.kids){
   let own=[],prev=null;const boxes=[];
   for(const k of unit){const q=place(k,d+1);let by=0;if(prev)q.forEach((e,i)=>{if(own[i])by=Math.max(by,own[i][1]-e[0]+(i?apart:12));});move(k,by);q.forEach((e,i)=>{own[i]=own[i]?[own[i][0],e[1]+by]:[e[0]+by,e[1]+by];});boxes.push(k);prev=k;}
   let by=0;if(edge.length)own.forEach((e,i)=>{if(edge[i])by=Math.max(by,edge[i][1]-e[0]+apart);});for(const k of boxes)move(k,by);
   own.forEach((e,i)=>{edge[i]=edge[i]?[edge[i][0],e[1]+by]:[e[0]+by,e[1]+by];});parts.push(boxes);
  }
  if(parts.length){const c=u=>mid(u[0].at-u[0].a/2,u.at(-1).at+u.at(-1).a/2);b.at=mid(c(parts[0]),c(parts.at(-1)));}else b.at=0;
  b.level=start[d];b.deep=size[d];return [[b.at-b.a/2,b.at+b.a/2],...edge];
 }
 const move=(b,by)=>{if(!by)return;b.at+=by;for(const u of b.kids)for(const k of u)move(k,by);};
 place(root,0);
}
const push=(s,b,dx,dy)=>{const o=s.off[b.n.id]||[0,0];b.x+=dx+o[0];b.y+=dy+o[1];for(const u of b.kids)for(const k of u)push(s,k,dx+o[0],dy+o[1]);};
function argumentMap(s,M,T,p,hits){
 const root=s.nodes.find(n=>!n.p);if(!root)return [];
 const used=new Set(),TONE={c:['gold','claimBg'],z:['za','zaBg'],p:['protiv','protivBg'],o:['odgovor','odgovorBg']},list=[];
 function build(n){
  const longest=Math.max(...pieces(n.t).map(w=>M(w,FONT))),lines=wrap(n.t,Math.max(n.p?168:240,Math.min(longest,230)),M,FONT),w=Math.max(96,...lines.map(l=>M(l,FONT)))+24,h=lines.length*18+31,units=[];
  for(const k of D.kids(s,n.id)){const b=build(k),last=units.at(-1);if(k.g&&last?.[0].n.g===k.g)last.push(b);else units.push([b]);}
  const b={n,lines,w,h,a:s.dir?h:w,m:s.dir?w:h,kids:units};list.push(b);return b;
 }
 const top=build(root);tidy(top,s.dir?64:58,s.dir?14:20);
 for(const b of list){if(s.dir){b.x=b.level+b.w/2;b.y=b.at;}else{b.x=b.at;b.y=b.level+b.h/2;}}push(s,top,0,0);
 for(const b of list){
  const n=b.kids.length;
  b.kids.forEach((u,i)=>{
   const c=T[TONE[u[0].n.r][0]],id=u[0].n.id,port=(n>1?(i/(n-1)-.5):0);let end,pts;
   if(s.dir){
    const x1=Math.min(...u.map(k=>k.x-k.w/2)),y1=mid(Math.min(...u.map(k=>k.y-k.h/2)),Math.max(...u.map(k=>k.y+k.h/2)));end=[b.x+b.w/2,b.y+port*b.h*.6];let from=[x1,y1];
    if(u.length>1){from=[x1-14,y1];p.line([[x1,u[0].y],[x1-14,u[0].y],[x1-14,u.at(-1).y],[x1,u.at(-1).y]],c,2.2,{id});for(const k of u.slice(1,-1))p.line([[x1-14,k.y],[k.x-k.w/2,k.y]],c,2.2,{id});used.add('zajedno');}
    const q=mid(from[0],end[0]+4);pts=[from];for(let t=1;t<=12;t++){const v=t/12,w=1-v;pts.push([w**3*from[0]+3*w*w*v*q+3*w*v*v*q+v**3*(end[0]+9),w**3*from[1]+3*w*w*v*from[1]+3*w*v*v*end[1]+v**3*end[1]]);}
    p.line(pts,c,2,{id});arrow(p,end[0]+1,end[1],-1,0,c,id);
   }else{
    const y1=Math.min(...u.map(k=>k.y-k.h/2)),x1=mid(Math.min(...u.map(k=>k.x-k.w/2)),Math.max(...u.map(k=>k.x+k.w/2)));end=[b.x+port*b.w*.72,b.y+b.h/2];let from=[x1,y1];
    if(u.length>1){from=[x1,y1-14];p.line([[u[0].x,u[0].y-u[0].h/2],[u[0].x,y1-14],[u.at(-1).x,y1-14],[u.at(-1).x,u.at(-1).y-u.at(-1).h/2]],c,2.2,{id});for(const k of u.slice(1,-1))p.line([[k.x,y1-14],[k.x,k.y-k.h/2]],c,2.2,{id});used.add('zajedno');}
    // Straight down past the taller boxes of the same row, then the curve.
    const row=Math.max(end[1]+9,Math.min(from[1]-20,b.y-b.h/2+b.deep+9)),q=mid(from[1],row);pts=[from];for(let t=1;t<=12;t++){const v=t/12,w=1-v;pts.push([w**3*from[0]+3*w*w*v*from[0]+3*w*v*v*end[0]+v**3*end[0],w**3*from[1]+3*w*w*v*q+3*w*v*v*q+v**3*row]);}pts.push([end[0],end[1]+9]);
    p.line(pts,c,2,{id});arrow(p,end[0],end[1]+1,0,-1,c,id);
   }
  });
 }
 for(const b of list){
  const [c,bg]=TONE[b.n.r],id=b.n.id;used.add(b.n.r);p.box(b.x-b.w/2,b.y-b.h/2,b.w,b.h,7,T[c],b.n.r==='c'?2.6:1.8,T[bg],{id});
  p.text({c:'Tvrdnja',z:'Razlog',p:'Prigovor',o:'Odgovor'}[b.n.r],b.x-b.w/2+12,b.y-b.h/2+13,11.5,T[c],{id,a:'l',b:true});b.lines.forEach((t,i)=>p.text(t,b.x-b.w/2+12,b.y-b.h/2+31+i*18,FONT,T.ink,{id,a:'l'}));
  hits.push({id,x:b.x-b.w/2,y:b.y-b.h/2,w:b.w,h:b.h});
 }
 const out=[],go=(k,t)=>{if(used.has(k))out.push([t,(p,x,y)=>{p.line([[x+20,y],[x-10,y]],T[TONE[k][0]],2);arrow(p,x-20,y,-1,0,T[TONE[k][0]]);}]);};
 go('z','Razlog podupire');go('p','Prigovor se protivi');go('o','Odgovor na prigovor');
 if(used.has('zajedno'))out.push(['Pretpostavke djeluju samo zajedno',(p,x,y)=>{p.line([[x-14,y+9],[x-14,y],[x+14,y],[x+14,y+9]],T.line,2.2);p.line([[x,y],[x,y-10]],T.line,2);}]);
 return out;
}
const SHORT={S:'rečenica',NP:'imenska skupina',VP:'glagolska skupina',PP:'prijedložna skupina',AP:'pridjevna skupina',AdjP:'pridjevna skupina',AdvP:'priložna skupina',DP:'determinatorska skupina',CP:'komplementizatorska skupina',IP:'fleksijska skupina',TP:'skupina vremena',N:'imenica',V:'glagol',A:'pridjev',Adj:'pridjev',Adv:'prilog',P:'prijedlog',D:'determinator',Det:'determinator',C:'komplementizator',I:'fleksija',T:'vrijeme',Pron:'zamjenica',Conj:'veznik',Aux:'pomoćni glagol',Num:'broj'};
// "NP_i" has a lowered index; the parts are measured one after another.
function indexed(p,t,x,y,size,c,M,more){const [a,...b]=t.split('_'),q=b.join('_');if(!q||!a)return p.text(t,x,y,size,c,more);const w=M(a,size,more.b),z=size*.72,v=M(q,z,more.b),left=x-(w+v)/2;p.text(a,left,y,size,c,{...more,a:'l'});p.text(q,left+w,y+size*.3,z,c,{...more,a:'l'});}
const labelWidth=(t,size,M,b)=>{const [a,...r]=t.split('_'),q=r.join('_');return q&&a?M(a,size,b)+M(q,size*.72,b):M(t,size,b);};
function syntaxTree(s,M,T,p,hits){
 const root=s.nodes.find(n=>!n.p);if(!root)return [];const list=[],used=new Set(),size=16;
 const build=n=>{const w=Math.max(18,labelWidth(n.t,size,M,!n.w))+8,b={n,w,h:24,a:w,m:24,kids:D.kids(s,n.id).map(k=>[build(k)])};list.push(b);return b;};
 const top=build(root);tidy(top,40,20);for(const b of list){b.x=b.at;b.y=b.level+12;}push(s,top,0,0);
 for(const b of list){
  for(const [k] of b.kids){
   const y0=b.y+13,y1=k.y-13;
   if(b.n.y)p.line([[b.x,y0],[k.x+k.w/2-3,y1],[k.x-k.w/2+3,y1]],T.line,1.6,{z:true,f:'none',id:k.n.id});else p.line([[b.x,y0],[k.x,y1]],T.line,1.6,{id:k.n.id});
  }
  const id=b.n.id;indexed(p,b.n.t,b.x,b.y,size,b.n.w?T.ink:T.gold,M,{id,b:!b.n.w,i:b.n.w,o:true});hits.push({id,x:b.x-b.w/2,y:b.y-13,w:b.w,h:26});
  if(b.n.y)used.add('trokut');if(!b.n.w){const k=b.n.t.replace(/_.*$|['′]+$|\d+$/g,'');if(Object.hasOwn(SHORT,k))used.add(k);}
 }
 const out=Object.keys(SHORT).filter(k=>used.has(k)).map(k=>[k+' = '+SHORT[k],null]);if(used.has('trokut'))out.unshift(['Skupina koja nije raščlanjena',(p,x,y)=>p.line([[x,y-9],[x+16,y+8],[x-16,y+8]],T.line,1.6,{z:true,f:'none'})]);
 return out;
}

const PAINT={gen:genogram,eko:ecomap,arg:argumentMap,syn:syntaxTree};
function bounds(ops,M){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const see=(x,y,m=2)=>{x0=Math.min(x0,x-m);y0=Math.min(y0,y-m);x1=Math.max(x1,x+m);y1=Math.max(y1,y+m);};
 for(const o of ops){if(o.k==='p')for(const q of o.pts)see(q[0],q[1]);else if(o.k==='c'){see(o.x-o.r,o.y-o.r);see(o.x+o.r,o.y+o.r);}else if(o.k==='b'){see(o.x,o.y);see(o.x+o.w,o.y+o.h);}else{const w=M(o.t,o.s,o.b),l=o.a==='m'?o.x-w/2:o.x;see(l,o.y-o.s*.6,0);see(l+w,o.y+o.s*.6,0);}}
 return Number.isFinite(x0)?[x0,y0,x1,y1]:[0,0,300,180];
}
// The whole sheet: title, diagram and a legend of exactly those signs that the diagram uses.
function layout(s,M){
 const T=s.light?LIGHT:DARK,body=pen(),hits=[],legend=s.nodes.length?PAINT[s.kind](s,M,T,body,hits):[];
 let [x0,y0,x1,y1]=bounds(body.ops,M);const inner=[x0,y0,x1,y1],width=Math.max(x1-x0,300),cx=mid(x0,x1);
 if(s.title){const lines=wrap(s.title,Math.max(280,width),(t,z)=>M(t,z,true),16),top=y0-24-lines.length*21;lines.forEach((t,i)=>body.text(t,cx,top+12+i*21,16,T.ink,{b:true}));}
 if(s.legend&&legend.length){
  const room=Math.max(width,Math.min(520,width*1.25)),rows=[[]];let used=0;
  for(const [t,f] of legend){const parts=wrap(t,Math.max(120,room-70),M,12.5),w=(f?54:4)+Math.max(...parts.map(q=>M(q,12.5)))+22;if(used+w>room+22&&used){rows.push([]);used=0;}rows.at(-1).push({parts,f,w,x:used});used+=w;}
  const wide=Math.max(...rows.map(r=>r.at(-1).x+r.at(-1).w-22)),left=cx-wide/2;let y=y1+30;
  body.line([[left,y-12],[left+wide,y-12]],T.dim+'66',1);y+=8;
  for(const r of rows){const h=Math.max(...r.map(q=>q.parts.length))*15+13;for(const q of r){q.f?.(body,left+q.x+23,y+h/2);q.parts.forEach((t,i)=>body.text(t,left+q.x+(q.f?52:2),y+h/2+(i-(q.parts.length-1)/2)*15,12.5,T.dim,{a:'l'}));}y+=h;}
 }
 const b=bounds(body.ops,M);return {ops:body.ops,box:[b[0]-16,b[1]-16,b[2]+16,b[3]+16],inner,hits,legend:legend.map(l=>l[0]),theme:T};
}
return {layout,route,outlineOf,LIGHT,DARK,R};
})();
if(typeof module!=='undefined')module.exports=DijagramiRaspored;
