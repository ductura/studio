'use strict';
// Kemija: the drawn molecule. Pure geometry and rules, no DOM.
// {atoms:[{x,y,e,q,r,h}], bonds:[{a,b,o,s}]}: positions in bond lengths with y downwards; e element, q charge, r radical as in a molfile
// (0 none, 1 singlet, 2 doublet, 3 triplet), h fixed number of hydrogens or −1 for automatic; o order 1 to 3, s 0 plain, 1 wedge, 2 dashed
// (the narrow end is atom a).
const KemStruktura=(()=>{
const {MASS,SYMBOLS,hill,sign,plain}=KemFormula;
const LIMIT={atoms:300,bonds:340},RAD=Math.PI/180,r4=x=>{const v=Math.round(x*1e4)/1e4;return v===0?0:v;};
const atom=(x,y,e='C',q=0,r=0,h=-1)=>({x:r4(x),y:r4(y),e,q,r,h}),bond=(a,b,o=1,s=0)=>({a,b,o,s});
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x),turn=a=>{a%=2*Math.PI;return a<0?a+2*Math.PI:a;};
const fin=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function valid(m){
 if(!m||!Array.isArray(m.atoms)||!Array.isArray(m.bonds)||m.atoms.length>LIMIT.atoms||m.bonds.length>LIMIT.bonds)return false;
 if(!m.atoms.every(a=>a&&fin(a.x,-1e3,1e3)&&fin(a.y,-1e3,1e3)&&typeof a.e==='string'&&Object.hasOwn(MASS,a.e)&&int(a.q,-8,8)&&int(a.r,0,3)&&int(a.h,-1,12)))return false;
 const seen=new Set();
 return m.bonds.every(b=>{if(!b||!int(b.a,0,m.atoms.length-1)||!int(b.b,0,m.atoms.length-1)||b.a===b.b||!int(b.o,1,3)||!int(b.s,0,2)||b.s&&b.o!==1)return false;const k=Math.min(b.a,b.b)+'-'+Math.max(b.a,b.b);return !seen.has(k)&&seen.add(k);});
}

// ---- valence ----
// Outer electrons of the elements whose hydrogens are filled in; the others (metals) keep exactly what is drawn.
const OUTER={H:1,B:3,C:4,N:5,O:6,F:7,Si:4,P:5,S:6,Cl:7,Ge:4,As:5,Se:6,Br:7,Te:6,I:7,Xe:8,Al:3,He:8,Ne:8,Ar:8,Kr:8};
const FILLS=new Set('H B C N O F Si P S Cl Ge As Se Br Te I'.split(' ')),LIGHT=new Set(['H','He','B','C','N','O','F','Ne']);
// Allowed sums of bond orders: the octet rule for the electrons left after the charge, and expanded octets from the third period on.
function valences(e,q){
 if(!(e in OUTER))return null;if(e==='H'||e==='He')return [e==='H'&&!q?1:0];
 const n=OUTER[e]-q;if(n<0||n>8)return [0];if(n<=4)return [n];const base=8-n,out=[base];
 if(!LIGHT.has(e))for(let v=base+2;v<=n&&v<=8;v+=2)out.push(v);return out;
}
const around=(m,i)=>m.bonds.filter(b=>b.a===i||b.b===i).map(b=>({b,j:b.a===i?b.b:b.a}));
const ordersum=(m,i)=>m.bonds.reduce((s,b)=>s+(b.a===i||b.b===i?b.o:0),0);
// {h: hydrogens, ok, sum, text: what is wrong}
function state(m,i){
 const a=m.atoms[i],sum=ordersum(m,i),un=[0,2,1,2][a.r],all=valences(a.e,a.q),name=a.e+(a.q?plain('^{'+sign(a.q)+'}'):'');
 if(a.h>=0){const t=sum+a.h+un,ok=!all||all.includes(t)||un>0&&all.some(v=>v>=t);return {h:a.h,sum,ok,text:ok?'':name+' ima '+(sum+a.h)+' veza, a uobičajeno je '+all.join(', ')+'.'};}
 if(!all)return {h:0,sum,ok:true,text:''};
 // A lone hydrogen atom stays H. An ion with a full shell gets no hydrogen for a drawn bond.
 if(a.e==='H'&&!a.q&&!sum)return {h:0,sum,ok:true,text:''};
 if(all[0]===0&&sum+un>0){const ok=all.includes(sum+un);return {h:0,sum,ok,text:ok?'':name+' ima neuobičajen broj veza ('+sum+').'};}
 const need=sum+un,v=all.find(x=>x>=need);
 if(v===undefined)return {h:0,sum,ok:false,text:name+' ima '+sum+' '+(sum<5?'veze':'veza')+', a može najviše '+all.at(-1)+'.'+(a.e==='N'&&!a.q&&sum===5?' Nitroskupinu crtaj s N⁺ i O⁻.':a.e==='N'&&!a.q&&sum===4?' Dodaj naboj +.':'')};
 // Halogens with more than one bond get no hydrogens.
 const halogen=OUTER[a.e]-a.q>=7&&sum>1;
 return {h:FILLS.has(a.e)&&!halogen?v-need:0,sum,ok:!halogen||v===need,text:halogen&&v!==need?name+' ima neuobičajen broj veza ('+sum+').':''};
}
function total(m,only=null){
 const c={};let q=0;m.atoms.forEach((a,i)=>{if(only&&!only.has(i))return;c[a.e]=(c[a.e]||0)+1;const {h}=state(m,i);if(h)c.H=(c.H||0)+h;q+=a.q;});return {counts:c,charge:q};
}
const formula=(m,only)=>{const t=total(m,only);return hill(t.counts)+(t.charge?'^{'+sign(t.charge)+'}':'');};
function parts(m){
 const left=new Set(m.atoms.keys()),out=[];
 while(left.size){const set=new Set(),stack=[left.values().next().value];while(stack.length){const i=stack.pop();if(set.has(i))continue;set.add(i);left.delete(i);for(const {j} of around(m,i))stack.push(j);}out.push(set);}
 return out;
}
const problems=m=>m.atoms.map((_,i)=>({i,...state(m,i)})).filter(q=>!q.ok);

// ---- rings ---- the shortest ring through every bond, up to `max` atoms; [[atom,…]]
function rings(m,max=8){
 const next=m.atoms.map(()=>[]);m.bonds.forEach((b,k)=>{next[b.a].push([b.b,k]);next[b.b].push([b.a,k]);});
 const out=new Map();
 m.bonds.forEach((b,k)=>{
  const from=new Map([[b.a,-1]]);let edge=[b.a];
  for(let d=1;d<max&&edge.length&&!from.has(b.b);d++){const e=[];for(const i of edge)for(const [j,q] of next[i])if(q!==k&&!from.has(j)){from.set(j,i);e.push(j);}edge=e;}
  if(!from.has(b.b))return;const path=[];for(let i=b.b;i>=0;i=from.get(i))path.push(i);out.set([...path].sort((x,y)=>x-y).join(),path);
 });
 return [...out.values()].sort((a,b)=>a.length-b.length);
}

// ---- drawing ----
// Direction of the next bond of an atom: 120° zigzag, straight on at a triple or two double bonds, otherwise the widest gap.
function sprout(m,i,order=1){
 const p=m.atoms[i],n=around(m,i),a=n.map(({j})=>turn(angle(p,m.atoms[j]))).sort((x,y)=>x-y);
 if(!a.length)return -30*RAD;
 if(a.length===1){
  if(order===3||n[0].b.o===3||n[0].b.o===2&&order===2)return turn(a[0]+Math.PI);
  const free=t=>{const x=p.x+Math.cos(t),y=p.y+Math.sin(t);return Math.min(...m.atoms.map((q,k)=>k===i||k===n[0].j?9:Math.hypot(q.x-x,q.y-y)));},u=turn(a[0]+120*RAD),w=turn(a[0]-120*RAD),d=Math.min(free(u),4)-Math.min(free(w),4);
  // On a tie the chain goes on upwards or to the right.
  return Math.abs(d)>.05?(d>0?u:w):Math.cos(u)-Math.sin(u)>=Math.cos(w)-Math.sin(w)?u:w;
 }
 let best=0,gap=-1;a.forEach((t,k)=>{const g=k+1<a.length?a[k+1]-t:a[0]+2*Math.PI-t;if(g>gap+1e-6){gap=g;best=t+g/2;}});return turn(best);
}
// Nearest usual direction for a drawn bond: 120° (and 90°, 180°) to the bonds already there, multiples of 30° at a free atom.
function snapAngle(m,i,t){
 const p=i<0?null:m.atoms[i],n=p?around(m,i):[];let c=[];
 if(!n.length)c=Array.from({length:12},(_,k)=>k*30*RAD);
 else{for(const {j} of n){const a=angle(p,m.atoms[j]);c.push(a+120*RAD,a-120*RAD,a+Math.PI,a+90*RAD,a-90*RAD);}c.push(sprout(m,i));c=c.filter(x=>n.every(({j})=>Math.cos(x-angle(p,m.atoms[j]))<Math.cos(40*RAD)));}
 return turn(c.reduce((b,x)=>Math.cos(x-t)>Math.cos(b-t)+1e-9?x:b,c[0]??t));
}
const at=(m,x,y,d=.3,skip=-1)=>{let best=-1;m.atoms.forEach((a,i)=>{const q=Math.hypot(a.x-x,a.y-y);if(i!==skip&&q<d){d=q;best=i;}});return best;};
const link=(m,a,b)=>m.bonds.findIndex(q=>q.a===a&&q.b===b||q.a===b&&q.b===a);
// Adds a bond or changes the one that is there.
function connect(m,a,b,o=1,s=0){if(a===b)return false;const k=link(m,a,b);if(k>=0)m.bonds[k]=bond(a,b,o,s);else m.bonds.push(bond(a,b,o,s));return true;}
function extend(m,i,e,o=1,s=0,t=sprout(m,i,o)){
 const p=m.atoms[i],x=p.x+Math.cos(t),y=p.y+Math.sin(t),old=at(m,x,y,.3,i);
 if(old>=0){connect(m,i,old,o,s);return old;}
 m.atoms.push(atom(x,y,e));connect(m,i,m.atoms.length-1,o,s);return m.atoms.length-1;
}
function drop(m,i){m.atoms.splice(i,1);m.bonds=m.bonds.filter(b=>b.a!==i&&b.b!==i);for(const b of m.bonds){if(b.a>i)b.a--;if(b.b>i)b.b--;}}
// Tap on a bond with a type {o,s}: a plain bond goes 1, 2, 3; the same wedge or dashed bond is turned round.
function cycle(m,k,o,s){const b=m.bonds[k];if(s)m.bonds[k]=b.s===s?bond(b.b,b.a,1,s):bond(b.a,b.b,1,s);else if(o===1&&!b.s)b.o=b.o%3+1;else if(b.o===o&&!b.s&&o>1)b.o=1;else m.bonds[k]=bond(b.a,b.b,o);}

const RINGS=[['Benzen',6,true],['Cikloheksan',6],['Ciklopentan',5],['Ciklobutan',4],['Ciklopropan',3],['Cikloheptan',7]];
// A ring on a bond (fused), on an atom (the atom becomes part of it, or a new bond leads to it when it has no room) or in an empty place.
// target: {bond:k} | {atom:i} | {x,y}
function addRing(m,[,n,aromatic],target){
 const R=.5/Math.sin(Math.PI/n);let pts=[],c;
 const around2=(cx,cy,t0,dir=1)=>Array.from({length:n},(_,k)=>({x:cx+R*Math.cos(t0+dir*k*2*Math.PI/n),y:cy+R*Math.sin(t0+dir*k*2*Math.PI/n)}));
 if(target.bond!==undefined){
  const b=m.bonds[target.bond],A=m.atoms[b.a],B=m.atoms[b.b],mx=(A.x+B.x)/2,my=(A.y+B.y)/2,L=dist(A,B)||1,nx=-(B.y-A.y)/L,ny=(B.x-A.x)/L,h=R*Math.cos(Math.PI/n);
  const room=s=>m.atoms.reduce((q,a,i)=>i===b.a||i===b.b?q:q+Math.max(0,1.6*R-Math.hypot(a.x-mx-s*nx*h,a.y-my-s*ny*h)),0),s=room(1)<=room(-1)?1:-1;
  c=[mx+s*nx*h,my+s*ny*h];pts=around2(...c,Math.atan2(A.y-c[1],A.x-c[0]),turn(Math.atan2(B.y-c[1],B.x-c[0])-Math.atan2(A.y-c[1],A.x-c[0]))<Math.PI?1:-1);pts[0]=A;pts[1]=B;
 }else{
  let i=target.atom??-1;
  if(i>=0&&(ordersum(m,i)>2||around(m,i).length>1||m.atoms[i].e!=='C'))i=extend(m,i,'C');
  if(i>=0){const t=around(m,i).length?turn(angle(m.atoms[around(m,i)[0].j],m.atoms[i])):-Math.PI/2,p=m.atoms[i];c=[p.x+R*Math.cos(t),p.y+R*Math.sin(t)];pts=around2(...c,t+Math.PI);pts[0]=p;}
  else{c=[target.x,target.y];pts=around2(...c,n===4?Math.PI/4:-Math.PI/2);}
 }
 const ids=pts.map(p=>{let i=m.atoms.indexOf(p);if(i<0)i=at(m,p.x,p.y,.25);if(i<0){m.atoms.push(atom(p.x,p.y));i=m.atoms.length-1;}return i;});
 const old=ids.map((i,k)=>link(m,i,ids[(k+1)%n])>=0);
 ids.forEach((i,k)=>{if(!old[k])m.bonds.push(bond(i,ids[(k+1)%n]));});
 if(aromatic){
  // Double bonds only where both atoms still have room: the best of the possible alternations.
  const base=structuredClone(m.bonds),tries=[[0,2,4],[1,3,5],[2,4],[1,3],[3,5],[2],[3],[4]];
  for(const t of tries){m.bonds=structuredClone(base);let fit=true;for(const k of t){const q=m.bonds[link(m,ids[k],ids[(k+1)%n])];if(old[k]){if(q.o!==2)fit=false;}else q.o=2;}
   if(fit&&ids.every(i=>state(m,i).ok))return ids;}
  m.bonds=base;
 }
 return ids;
}
// Groups: [label, [[element, parent (−1 is the tapped atom), order, turn from the parent's bond in degrees, charge], …]]
const GROUPS=[['OH',[['O',-1,1,0]]],['NH₂',[['N',-1,1,0]]],['CH₃',[['C',-1,1,0]]],['OCH₃',[['O',-1,1,0],['C',0,1,60]]],['CHO',[['C',-1,1,0],['O',0,2,-60]]],['COOH',[['C',-1,1,0],['O',0,2,-60],['O',0,1,60]]],['COO⁻',[['C',-1,1,0],['O',0,2,-60],['O',0,1,60,-1]]],['NO₂',[['N',-1,1,0,1],['O',0,2,-60],['O',0,1,60,-1]]],['CN',[['C',-1,1,0],['N',0,3,0]]],['SO₃H',[['S',-1,1,0],['O',0,2,-90],['O',0,2,90],['O',0,1,0]]],['COCH₃',[['C',-1,1,0],['O',0,2,-60],['C',0,1,60]]],['Fenil',null]];
function addGroup(m,k,i){
 const g=GROUPS[k];if(!g[1]){const j=extend(m,i,'C');return addRing(m,RINGS[0],{atom:j});}
 const ids=[],dir=[];
 for(const [e,parent,o,t,q=0] of g[1]){const from=parent<0?i:ids[parent],a=parent<0?sprout(m,i,o):dir[parent]+t*RAD,p=m.atoms[from];m.atoms.push(atom(p.x+Math.cos(a),p.y+Math.sin(a),e,q));m.bonds.push(bond(from,m.atoms.length-1,o));ids.push(m.atoms.length-1);dir.push(a);}
 return ids;
}

// ---- clean-up ----
// What the picture says about space: order of the neighbours at atoms with wedges, sides of double bonds. Clean-up must not change it.
function stereo(m){
 const out=[];
 m.atoms.forEach((p,i)=>{const n=around(m,i);if(!n.some(({b})=>b.s&&b.a===i))return;const c=n.map(({j})=>[turn(angle(p,m.atoms[j])),j]).sort((x,y)=>x[0]-y[0]).map(q=>q[1]),k=c.indexOf(Math.min(...c));out.push(i+':'+[...c.slice(k),...c.slice(0,k)].join());});
 m.bonds.forEach((b,k)=>{if(b.o!==2)return;const A=m.atoms[b.a],B=m.atoms[b.b],s=(i,o)=>around(m,i).filter(q=>q.j!==o).map(q=>{const P=m.atoms[q.j],x=(B.x-A.x)*(P.y-A.y)-(B.y-A.y)*(P.x-A.x);return [q.j,Math.abs(x)<.1?0:Math.sign(x)];}),x=s(b.a,b.b),y=s(b.b,b.a);
  for(const [i,u] of x)for(const [j,w] of y)out.push('='+k+':'+i+','+j+','+u*w);});
 return out.sort().join(';');
}
// Relaxation towards equal bonds and usual angles, keeping the student's layout. {ok, mol, text}
function clean(input){
 const m=structuredClone(input),n=m.atoms.length;if(n<2)return {ok:true,mol:m};
 const ring=rings(m),near=new Map(),goal=[];
 const L=m.bonds.map(b=>dist(m.atoms[b.a],m.atoms[b.b])).sort((x,y)=>x-y)[m.bonds.length>>1]||1,cx=m.atoms.reduce((s,a)=>s+a.x,0)/n,cy=m.atoms.reduce((s,a)=>s+a.y,0)/n;
 const P=m.atoms.map((a,i)=>({x:(a.x-cx)/L+1e-3*Math.sin(i*2.3),y:(a.y-cy)/L+1e-3*Math.cos(i*1.7)}));
 const key=(i,j)=>i<j?i*1000+j:j*1000+i,want=(i,j,d,w)=>{const k=key(i,j);if(!near.has(k)){near.set(k,1);goal.push([i,j,d,w]);}};
 for(const b of m.bonds)want(b.a,b.b,1,.5);
 m.atoms.forEach((_,i)=>{
  const c=around(m,i).map(({j,b})=>({j,o:b.o,t:turn(Math.atan2(P[j].y-P[i].y,P[j].x-P[i].x))})).sort((x,y)=>x.t-y.t),k=c.length;if(k<2)return;
  const inside=(a,b)=>{const r=ring.find(q=>q.includes(i)&&q.includes(a)&&q.includes(b));return r?180-360/r.length:0;};
  const pairs=k===2?[[0,1]]:c.map((_,q)=>[q,(q+1)%k]),fixedAngles=pairs.map(([a,b])=>inside(c[a].j,c[b].j)),used=fixedAngles.reduce((s,x)=>s+x,0),free=fixedAngles.filter(x=>!x).length;
  pairs.forEach(([a,b],q)=>{let t=fixedAngles[q];if(!t)t=k===2?(c[0].o===3||c[1].o===3||c[0].o+c[1].o===4&&c[0].o===2?180:120):Math.max(50,(360-used)/free);if(t>180)t=360-t;want(c[a].j,c[b].j,2*Math.sin(t/2*RAD),.35);});
 });
 const steps=n>120?300:700;
 for(let it=0;it<steps;it++){
  for(const [i,j,d,w] of goal){const x=P[j].x-P[i].x,y=P[j].y-P[i].y,q=Math.hypot(x,y)||1e-6,f=(q-d)/q*w*.5;P[i].x+=x*f;P[i].y+=y*f;P[j].x-=x*f;P[j].y-=y*f;}
  if(it<steps*.85)for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const x=P[j].x-P[i].x,y=P[j].y-P[i].y;if(x>1.05||x<-1.05||y>1.05||y<-1.05)continue;const q=Math.hypot(x,y)||1e-6;if(q<1.02&&!near.has(key(i,j))){const f=(q-1.02)/q*.2;P[i].x+=x*f;P[i].y+=y*f;P[j].x-=x*f;P[j].y-=y*f;}}
 }
 // Turn the whole picture so that most bonds lie on multiples of 30°.
 let s=0,c=0;for(const b of m.bonds){const t=12*Math.atan2(P[b.b].y-P[b.a].y,P[b.b].x-P[b.a].x);s+=Math.sin(t);c+=Math.cos(t);}
 const t=-Math.atan2(s,c)/12,C=Math.cos(t),S=Math.sin(t);
 m.atoms.forEach((a,i)=>{a.x=r4(P[i].x*C-P[i].y*S+cx);a.y=r4(P[i].x*S+P[i].y*C+cy);});
 if(stereo(m)!==stereo(input))return {ok:false,mol:input,text:'Uređivanje bi promijenilo prostorni raspored, pa je crtež ostao isti. Pomakni atome ručno.'};
 return {ok:true,mol:m};
}

// ---- molfile V2000 ----
const pad=(x,n)=>String(x).padStart(n);
function writeMol(m){
 const out=[plain(formula(m)).slice(0,80),'  Ductura           2D','',pad(m.atoms.length,3)+pad(m.bonds.length,3)+'  0  0  0  0  0  0  0  0999 V2000'];
 m.atoms.forEach((a,i)=>{
  // The number of hydrogens is written when a reader could guess it differently (valence field; 15 means none).
  const s=state(m,i),simple=a.h<0&&!a.q&&!a.r&&FILLS.has(a.e)&&s.ok&&s.sum+s.h===valences(a.e,0)[0]&&a.e!=='H',v=simple?0:(s.sum+s.h||15);
  out.push(pad((a.x*1.5).toFixed(4),10)+pad((-a.y*1.5).toFixed(4),10)+pad('0.0000',10)+' '+a.e.padEnd(3)+' 0  0  0  0  0'+pad(v,3)+'  0  0  0  0  0  0');
 });
 for(const b of m.bonds)out.push(pad(b.a+1,3)+pad(b.b+1,3)+pad(b.o,3)+pad([0,1,6][b.s],3)+'  0  0  0');
 for(const [tag,k] of [['CHG','q'],['RAD','r']]){const list=m.atoms.map((a,i)=>[i+1,a[k]]).filter(x=>x[1]);for(let i=0;i<list.length;i+=8){const q=list.slice(i,i+8);out.push('M  '+tag+pad(q.length,3)+q.map(x=>pad(x[0],4)+pad(x[1],4)).join(''));}}
 return [...out,'M  END',''].join('\n');
}
// An untrusted file: every number is checked, and what cannot be carried over is refused or reported. {mol, notes}
function readMol(text){
 const no=t=>{throw Error(t);};
 if(typeof text!=='string'||text.length>1e6)no('Datoteka je prevelika.');
 const l=text.split(/\r\n|\r|\n/),k=l.findIndex((x,i)=>i<12&&/V[23]000\s*$/.test(x)),notes=[];
 if(k<0)no('Ovo nije MOL datoteka s oznakom V2000.');if(/V3000/.test(l[k]))no('Zapis V3000 nije podržan. U programu iz kojeg dolazi spremi MOL V2000.');
 const num=(s,a,b)=>{const t=s.trim(),v=t===''?0:Number(t);if(!Number.isFinite(v)||v<a||v>b)no('MOL datoteka je oštećena.');return v;},whole=(s,a,b)=>{const v=num(s,a,b);if(!Number.isInteger(v))no('MOL datoteka je oštećena.');return v;};
 const na=whole(l[k].slice(0,3),0,999),nb=whole(l[k].slice(3,6),0,999);
 if(!na)no('U datoteci nema atoma.');if(na>LIMIT.atoms||nb>LIMIT.bonds)no('Molekula je prevelika: najviše '+LIMIT.atoms+' atoma i '+LIMIT.bonds+' veza.');if(l.length<k+1+na+nb)no('MOL datoteka je nepotpuna.');
 const old=[0,3,2,1,0,-1,-2,-3],raw=[],bonds=[],val=[];let flat=true;
 for(let i=0;i<na;i++){
  const s=l[k+1+i];let e=s.slice(31,34).trim();if(e==='D'||e==='T'){e='H';notes.push('Izotopske oznake nisu prenesene.');}
  if(!Object.hasOwn(MASS,e))no('Oznaka „'+e.slice(0,8)+'” nije element. Skupine i nepoznati atomi nisu podržani.');
  if(num(s.slice(20,30),-1e5,1e5))flat=false;if(whole(s.slice(34,36),-9,9))notes.push('Izotopske oznake nisu prenesene.');
  const c=whole(s.slice(36,39),0,7);raw.push({x:num(s.slice(0,10),-1e5,1e5),y:-num(s.slice(10,20),-1e5,1e5),e,q:old[c],r:c===4?2:0,h:-1});val.push(whole(s.slice(48,51),0,15));
 }
 const seen=new Set();
 for(let i=0;i<nb;i++){
  const s=l[k+1+na+i],a=whole(s.slice(0,3),1,na)-1,b=whole(s.slice(3,6),1,na)-1,o=whole(s.slice(6,9),1,99),t=whole(s.slice(9,12),0,9),id=Math.min(a,b)+'-'+Math.max(a,b);
  if(o===4)no('Datoteka ima aromatske veze (tip 4). Spremi je s izmjeničnim dvostrukim vezama (Kekulé).');if(o>3)no('Vrsta veze '+o+' nije podržana.');if(a===b||seen.has(id))no('MOL datoteka je oštećena.');seen.add(id);
  if(t===4)notes.push('Valovite veze prenesene su kao obične.');if(o===2&&t===3)notes.push('Neodređena geometrija dvostruke veze nije prenesena; ostaje kako je nacrtana.');bonds.push(bond(a,b,o,o===1&&t===1?1:o===1&&t===6?2:0));
 }
 let charges=false,radicals=false,skip=false;
 for(const s of l.slice(k+1+na+nb,k+1+na+nb+2000)){
  // "A  n" (alias) and "V  n" (value) give an atom a label that the drawing cannot carry; the alias text is on the next line.
  if(skip){skip=false;continue;}
  if(/^M {2}END/.test(s))break;if(/^[AV] {2}/.test(s)){skip=s[0]==='A';notes.push('Skraćenice i druge oznake uz atome nisu prenesene. Provjeri te atome.');continue;}
  if(/^M {2}S(TY|MT|AL|BL|CN|DI)/.test(s)){notes.push('Oznake polimera i drugih skupina nisu prenesene. Provjeri molekulu.');continue;}
  const t=/^M {2}(CHG|RAD|ISO)/.exec(s)?.[1];if(!t)continue;if(t==='ISO'){notes.push('Izotopske oznake nisu prenesene.');continue;}
  // The property lines replace the charges of the atom block.
  if(!charges&&!radicals)for(const a of raw){a.q=0;a.r=0;}if(t==='CHG')charges=true;else radicals=true;
  const n=whole(s.slice(6,9),0,8);for(let i=0;i<n;i++){const a=whole(s.slice(9+i*8,13+i*8),1,na)-1;if(t==='CHG')raw[a].q=whole(s.slice(13+i*8,17+i*8),-8,8);else raw[a].r=whole(s.slice(13+i*8,17+i*8),0,3);}
 }
 // An SDF file may hold more molecules; only the first one is read.
 if(l.slice(k+1+na+nb).some(x=>/V[23]000\s*$/.test(x)))notes.push('Datoteka ima više molekula; uvezena je samo prva.');
 if(!flat)notes.push('Datoteka je trodimenzionalna; prenesen je pogled odozgo. Pokušaj „Uredi crtež”.');
 const d=bonds.map(b=>dist(raw[b.a],raw[b.b])).filter(x=>x>1e-6).sort((x,y)=>x-y),L=d[d.length>>1]||1.5,cx=raw.reduce((s,a)=>s+a.x,0)/na,cy=raw.reduce((s,a)=>s+a.y,0)/na;
 const mol={atoms:raw.map(a=>atom((a.x-cx)/L,(a.y-cy)/L,a.e,a.q,a.r)),bonds};
 // A valence field fixes the hydrogens only when they differ from the automatic number.
 val.forEach((v,i)=>{if(!v)return;const h=(v===15?0:v)-ordersum(mol,i);if(h<0||h>12)return;if(state(mol,i).h!==h)mol.atoms[i].h=h;});
 if(!valid(mol))no('MOL datoteka je oštećena.');
 return {mol,notes:[...new Set(notes)]};
}
return {LIMIT,RINGS,GROUPS,SYMBOLS,atom,bond,valid,valences,around,ordersum,state,total,formula,parts,problems,rings,sprout,snapAngle,at,link,connect,extend,drop,cycle,addRing,addGroup,stereo,clean,writeMol,readMol,dist,angle};
})();
if(typeof module!=='undefined')module.exports=KemStruktura;
