'use strict';
// Kemija: painting on the 600 × 360 canvas and the vector picture of a molecule. The structure is first turned into plain pieces
// (lines, polygons, texts); the canvas, the PNG and the SVG draw the same pieces.
const KemPlatno=(()=>{
const {runs,plain,fmt,fixed,molar}=KemFormula,S=KemStruktura,O=KemOtopina;
const DARK={bg:'#131517',strip:'#1b2127',fg:'#f2f1e9',muted:'#a9b4c0',gold:'#eac78d',mint:'#86dfc4',bad:'#ff9d8e',line:'#39424b'},LIGHT={bg:'#ffffff',strip:'#f1f3f5',fg:'#14171a',muted:'#505962',gold:'#80530a',mint:'#0c6a52',bad:'#b3261e',line:'#cfd5da'};
const theme=s=>s.light?LIGHT:DARK,FACE='Arial, Helvetica, sans-serif',FLOOR=326;
let ruler=null;
// Width of a text in the font of the formulas; without a canvas (tests) an average width.
function width(t,size){
 if(!ruler&&typeof document!=='undefined')ruler=document.createElement('canvas').getContext('2d');
 if(!ruler)return [...t].length*size*.62;ruler.font=size+'px '+FACE;return ruler.measureText(t).width;
}

// ---- structure -> pieces ---- k: pixels per bond. labels: 0 skeleton, 1 end groups, 2 every atom.
function pieces(m,k,labels=0,marks=true){
 const out=[],fs=.6*k,lw=.052*k,gap=.17*k,P=m.atoms.map(a=>({x:a.x*k,y:a.y*k})),boxes=m.atoms.map(()=>[]),ring=S.rings(m);
 const ang=(i,j)=>Math.atan2(P[j].y-P[i].y,P[j].x-P[i].x),apart=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const text=(i,t,x,y,size=fs,tone='fg')=>{const w=width(t,size);out.push({t,x,y,size,w,tone});boxes[i].push([x-.05*k,y-.76*size,x+w+.05*k,y+.05*size]);return w;};
 m.atoms.forEach((a,i)=>{
  const st=S.state(m,i),n=S.around(m,i),dirs=n.map(({j})=>ang(i,j)),{x,y}=P[i],bad=marks&&!st.ok;
  const shown=a.e!=='C'||a.q||a.r||a.h>=0||!n.length||labels===2||labels===1&&n.length===1;
  if(bad)out.push({ring:1,x,y,r:.42*k,w:lw,tone:'bad'});
  if(!shown)return;
  const w=width(a.e,fs),base=y+.36*fs,tone=bad?'bad':'fg',free=d=>dirs.reduce((q,t)=>Math.min(q,apart(t,d)),Math.PI);
  text(i,a.e,x-w/2,base,fs,tone);let end=x+w/2,side='r';
  if(st.h){
   const small=.7*fs,num=st.h>1?String(st.h):'',hw=width('H',fs),nw=num?width(num,small):0;
   // The hydrogens go where the bonds leave most room; right is preferred, then left.
   side=[['r',0,.35],['l',Math.PI,.2],['d',Math.PI/2,0],['u',-Math.PI/2,0]].map(([s,d,plus])=>[s,Math.min(free(d),1.9)+plus]).sort((p,q)=>q[1]-p[1])[0][0];
   if(side==='r'){text(i,'H',end,base,fs,tone);end+=hw;if(num){text(i,num,end,base+.2*fs,small,tone);end+=nw;}}
   else{const hx=side==='l'?x-w/2-hw-nw:x-hw/2,hy=side==='l'?base:base+(side==='d'?.86:-.86)*fs;text(i,'H',hx,hy,fs,tone);if(num)text(i,num,hx+hw,hy+.2*fs,small,tone);}
  }
  if(a.q||a.r){
   const t=(a.r?'•'.repeat([0,2,1,2][a.r]):'')+KemFormula.sign(a.q),size=.72*fs,tw=width(t,size),spot=[-.5,-2.6,-Math.PI/2,.5].find(d=>side==='r'&&st.h?d===-.5:free(d)>.75)??-.5;
   const cx=spot===-2.6?x-w/2-tw-(side==='l'&&st.h?.02*k:0):spot===-Math.PI/2?x-tw/2:end,cy=spot===-Math.PI/2?base-.95*fs:spot===.5?base+.45*fs:base-(spot===-2.6&&side==='l'&&st.h?.75:.42)*fs;
   text(i,t,cx+(spot===-.5||spot===.5?.03*k:0),cy,size,tone);
  }
 });
 // Distance from an atom at which a bond leaves its label.
 const leave=(i,t)=>{if(!boxes[i].length)return 0;const c=Math.cos(t),s=Math.sin(t);let d=0;for(let q=0;q<.7*k;q+=.02*k){const x=P[i].x+c*q,y=P[i].y+s*q;if(boxes[i].some(b=>x>b[0]-.04*k&&x<b[2]+.04*k&&y>b[1]-.04*k&&y<b[3]+.04*k))d=q+.02*k;}return d;};
 const line=(x1,y1,x2,y2)=>out.push({x1,y1,x2,y2,w:lw});
 m.bonds.forEach((b,bi)=>{
  const t=ang(b.a,b.b),L=Math.hypot(P[b.b].x-P[b.a].x,P[b.b].y-P[b.a].y)||1,c=Math.cos(t),s=Math.sin(t),ra=leave(b.a,t),rb=leave(b.b,t+Math.PI);if(L-ra-rb<.08*k)return;
  const pt=(d,o)=>[P[b.a].x+c*d-s*o,P[b.a].y+s*d+c*o],seg=(o,p=0,q=0)=>line(...pt(Math.max(ra,p),o),...pt(L-Math.max(rb,q),o));
  if(b.s===1){const h=.09*k;out.push({poly:[pt(ra,-.02*k),pt(L-rb,-h),pt(L-rb,h),pt(ra,.02*k)]});return;}
  if(b.s===2){const n=6;for(let i=0;i<n;i++){const d=ra+(L-ra-rb)*(i+.5)/n,h=.02*k+.075*k*(i+.5)/n;line(...pt(d,-h),...pt(d,h));}return;}
  if(b.o===1){seg(0);return;}
  if(b.o===3){seg(0);seg(gap,.12*k,.12*k);seg(-gap,.12*k,.12*k);return;}
  // Second line of a double bond: inside the ring, on the side with more neighbours, or both lines around the axis.
  const cross=j=>c*(P[j].y-P[b.a].y)-s*(P[j].x-P[b.a].x),r=ring.filter(q=>{const i=q.indexOf(b.a),j=q.indexOf(b.b);return i>=0&&j>=0&&[1,q.length-1].includes(Math.abs(i-j));}).sort((p,q)=>double(m,q)-double(m,p)||p.length-q.length)[0];
  const na=S.around(m,b.a).filter(q=>q.j!==b.b),nb=S.around(m,b.b).filter(q=>q.j!==b.a);let o=0;
  if(r)o=Math.sign(r.reduce((q,j)=>q+cross(j),0));else if(na.length&&nb.length)o=Math.sign([...na,...nb].reduce((q,{j})=>q+Math.sign(Math.round(cross(j)*100)),0))||1;
  if(o){const inset=.13*k;seg(0);seg(o*gap,na.length?inset:0,nb.length?inset:0);}else{seg(gap/2);seg(-gap/2);}
 });
 return out;
}
const double=(m,q)=>q.reduce((s,i,k)=>s+(m.bonds[S.link(m,i,q[(k+1)%q.length])]?.o===2?1:0),0);
function bounds(list){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const add=(x,y,p=0)=>{x0=Math.min(x0,x-p);y0=Math.min(y0,y-p);x1=Math.max(x1,x+p);y1=Math.max(y1,y+p);};
 for(const q of list){if(q.t){add(q.x,q.y-.8*q.size);add(q.x+q.w,q.y+.25*q.size);}else if(q.poly)for(const p of q.poly)add(...p);else if(q.ring)add(q.x,q.y,q.r);else{add(q.x1,q.y1,q.w);add(q.x2,q.y2,q.w);}}
 return [x0,y0,x1,y1];
}
function draw(c,list,color){
 c.lineCap='round';c.textAlign='left';c.textBaseline='alphabetic';
 for(const q of list){
  c.strokeStyle=c.fillStyle=color(q.tone||'fg');
  if(q.t){c.font=q.size+'px '+FACE;c.fillText(q.t,q.x,q.y);}
  else if(q.poly){c.beginPath();q.poly.forEach(p=>c.lineTo(...p));c.closePath();c.fill();}
  else{c.lineWidth=q.w;c.beginPath();if(q.ring)c.arc(q.x,q.y,q.r,0,2*Math.PI);else{c.moveTo(q.x1,q.y1);c.lineTo(q.x2,q.y2);}c.stroke();}
 }
}
const PAD=8;
function svg(m,labels,k=40){
 const list=pieces(m,k,labels,false);if(!list.length)return null;const [x0,y0,x1,y1]=bounds(list),n=x=>String(Math.round(x*100)/100),w=x1-x0+2*PAD,h=y1-y0+2*PAD,X=x=>n(x-x0+PAD),Y=y=>n(y-y0+PAD);
 const body=list.map(q=>q.t?'<text x="'+X(q.x)+'" y="'+Y(q.y)+'" font-size="'+n(q.size)+'">'+q.t+'</text>':q.poly?'<path d="M'+q.poly.map(p=>X(p[0])+' '+Y(p[1])).join('L')+'Z"/>':'<path d="M'+X(q.x1)+' '+Y(q.y1)+'L'+X(q.x2)+' '+Y(q.y2)+'" stroke="#000" stroke-width="'+n(q.w)+'" stroke-linecap="round"/>');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+n(w)+'" height="'+n(h)+'" viewBox="0 0 '+n(w)+' '+n(h)+'" font-family="'+FACE+'" fill="#000">\n<title>'+plain(S.formula(m))+'</title>\n'+body.join('\n')+'\n</svg>\n';
}
// Black on white, cropped to the molecule; at most 4000 px on a side.
function png(m,labels){
 let k=130,list=pieces(m,k,labels,false);if(!list.length)return null;let b=bounds(list);const big=Math.max(b[2]-b[0],b[3]-b[1])+60;if(big>4000){k*=3900/big;list=pieces(m,k,labels,false);b=bounds(list);}
 const cv=document.createElement('canvas');cv.width=Math.ceil(b[2]-b[0]+60);cv.height=Math.ceil(b[3]-b[1]+60);const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.translate(30-b[0],30-b[1]);draw(c,list,()=>'#000');return cv;
}

// ---- view ---- {x,y,k}: model point in the middle of the picture and pixels per bond
const CX=300,CY=FLOOR/2,toCanvas=(v,x,y)=>[CX+(x-v.x)*v.k,CY+(y-v.y)*v.k],toModel=(v,px,py)=>[v.x+(px-CX)/v.k,v.y+(py-CY)/v.k];
function fit(m){
 if(!m.atoms.length)return {x:0,y:0,k:44};const [x0,y0,x1,y1]=bounds(pieces(m,100,1,false)).map(x=>x/100),k=Math.max(8,Math.min(52,560/Math.max(.1,x1-x0),(FLOOR-24)/Math.max(.1,y1-y0)));
 return {x:Math.round((x0+x1)*500)/1000||0,y:Math.round((y0+y1)*500)/1000||0,k:Math.round(k*10)/10};
}

// ---- rich text on the canvas ----
const least=()=>typeof Pristup13!=='undefined'?Pristup13.najmanjiTekst():12;
const font=(c,size,k=0)=>{c.font='500 '+(k?size*.72:size)+'px DM, sans-serif';};
function measure(c,t,size){let w=0;for(const r of runs(t)){font(c,size,r.k);w+=c.measureText(r.t).width;}return w;}
function rich(c,t,x,y,size,color,align='left'){
 let at=align==='left'?x:x-measure(c,t,size)*(align==='center'?.5:1);c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=color;
 for(const r of runs(t)){font(c,size,r.k);c.fillText(r.t,at,y+(r.k<0?.2:r.k>0?-.36:0)*size);at+=c.measureText(r.t).width;}
}
// Lines of a text no wider than `max`; a break is possible only at a space.
function wrap(c,t,size,max){const out=[];let line='';for(const w of t.split(' ')){const n=line?line+' '+w:w;if(line&&measure(c,n,size)>max){out.push(line);line=w;}else line=n;}if(line)out.push(line);return out;}
// Equation without splitting a coefficient from its formula (no-break space inside a term).
const glue=t=>t.replace(/(\d) (?=[A-Z[(e])/g,'$1\u00a0').replace(/([+→]) /g,'$1\u00a0');

function paintStructure(c,s,v,q){
 const m=s.mol,view=s.view,col=x=>q[x];
 if(v.sel?.[0]==='atom'&&m.atoms[v.sel[1]]){const a=m.atoms[v.sel[1]];c.beginPath();c.arc(...toCanvas(view,a.x,a.y),Math.max(15,.42*view.k),0,7);c.fillStyle=q.gold+'44';c.fill();c.lineWidth=2;c.strokeStyle=q.gold;c.stroke();}
 if(v.sel?.[0]==='bond'&&m.bonds[v.sel[1]]){const b=m.bonds[v.sel[1]],A=m.atoms[b.a],B=m.atoms[b.b];c.beginPath();c.moveTo(...toCanvas(view,A.x,A.y));c.lineTo(...toCanvas(view,B.x,B.y));c.lineWidth=.5*view.k;c.strokeStyle=q.gold+'44';c.stroke();}
 c.save();c.translate(...toCanvas(view,0,0));draw(c,pieces(m,view.k,s.labels),col);c.restore();
 if(v.ghost){const [a,b]=v.ghost;c.beginPath();c.moveTo(...toCanvas(view,...a));c.lineTo(...toCanvas(view,...b));c.lineWidth=3;c.setLineDash([7,6]);c.strokeStyle=q.gold;c.stroke();c.setLineDash([]);c.beginPath();c.arc(...toCanvas(view,...b),5,0,7);c.fillStyle=q.gold;c.fill();}
 c.fillStyle=q.strip;c.fillRect(0,FLOOR,600,360-FLOOR);
 const size=Math.max(17,least());
 if(!m.atoms.length){rich(c,'Dodirni ploču i nacrtaj prvi atom.',300,CY,Math.max(18,least()),q.muted,'center');rich(c,'Strukturna formula',12,351,size,q.muted);return;}
 let mass='';try{mass='M = '+fixed(molar(S.total(m).counts))+' g/mol';}catch{mass='M nije određena';}
 rich(c,S.formula(m),12,350,size,q.fg);rich(c,mass,588,350,size,q.gold,'right');
}

// Rows of text under each other; stops at the lower edge.
function rows(c,list,x,y,max,floor){for(const [t,size,color] of list){for(const l of wrap(c,t,size,max)){if(y>floor)return y;rich(c,l,x,y,size,color);y+=size*1.38;}y+=size*.22;}return y;}
function paintReaction(c,s,q,eq,am){
 const size0=Math.max(15,least());
 if(!eq.ok){rows(c,[['Jednadžba nije izjednačena',Math.max(20,least()),q.bad],[eq.error,size0,q.fg]],20,44,560,340);return;}
 let size=26,lines;const text=glue(eq.rich);for(;;size-=1){lines=wrap(c,text,size,570);if(lines.length<=2||size<=Math.max(14,least()))break;}
 let y=16+size;for(const l of lines){rich(c,l,300,y,size,q.fg,'center');y+=size*1.4;}
 const f=Math.max(14,least());y-=size*.75;c.strokeStyle=q.line;c.lineWidth=1;c.beginPath();c.moveTo(14,y);c.lineTo(586,y);c.stroke();y+=f*1.25;
 const head=am?.ok?['Tvar','n_{0} / mol','Δn / mol','n / mol','m / g']:['','lijevo','desno'];
 const body=am?.ok?am.rows.map((r,i)=>[r.q.rich,r.start===null?'suvišak':r.left?fmt(r.start,3):'0',(r.change>0?'+':'')+fmt(r.change,3),r.end===null?'suvišak':fmt(r.end,3),r.end===null||r.M===null?'':fmt(r.end*r.M,3),r.left&&am.limiting.includes(i)]):eq.check.map(r=>[r[0]==='naboj'?'Naboj':r[0],fmt(r[1]),fmt(r[2])]);
 const col=am?.ok?[14,262,374,482,588]:[170,330,430],foot=am?.ok?f*1.5+(am.result?f*1.4:0):0,step=Math.max(f*1.12,Math.min(f*1.55,(346-foot-y)/(body.length+1))),fits=Math.max(1,Math.floor((346-foot-y)/step)-1);
 const cells=(r,color)=>{r.slice(0,head.length).forEach((t,i)=>rich(c,t,col[i],y,f,i&&color===q.fg?q.fg:color,i?'right':'left'));y+=step;};
 cells(head,q.muted);body.slice(0,fits).forEach(r=>cells(r,r[5]?q.gold:q.fg));
 if(am?.ok){
  const lim=am.limiting.map(i=>eq.left[i].rich).join(', ');y=346-(am.result?f*1.4:0);
  rich(c,am.limiting.length>1?'Reaktanti u stehiometrijskom omjeru':'Mjerodavni reaktant: '+lim,14,y,f,q.gold);
  if(am.result)rich(c,'Iskorištenje: '+fmt(am.result.pct,3)+' % (teorijski '+fmt(am.result.theory)+' g)',14,346,f,q.mint);
 }
}
function paintLab(c,s,q,calc,r,error){
 const f=Math.max(15,least()),big=Math.max(20,least());
 rows(c,error?[[calc.name,big,q.fg],[error,f,q.bad]]:[[calc.name,f,q.muted],...r.out.slice(0,3).map(([a,b],i)=>[O.pair(a,b),i?f:big,i?q.fg:q.gold]),...r.steps.map(t=>[t,f*.95<least()?least():f*.95,q.muted])],18,14+f,566,346);
}
function nice(x){const p=10**Math.floor(Math.log10(x)),m=x/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p;}
const PLOT={x0:58,x1:584};
function paintTitration(c,s,q,t,r,v){
 const f=Math.max(13,least()),{x0,x1}=PLOT,y0=2*f,y1=350-2.05*f,X=a=>x0+(x1-x0)*a/r.Vmax,Y=p=>y1-(y1-y0)*Math.min(14.5,Math.max(-.5,p))/14;
 const ind=s.lab.ind>0?r.indicators[s.lab.ind-1]:null;
 if(ind){const g=c.createLinearGradient(0,Y(ind.a),0,Y(ind.b));g.addColorStop(0,ind.ca+'66');g.addColorStop(1,ind.cb+'66');c.fillStyle=g;c.fillRect(x0,Y(ind.b),x1-x0,Y(ind.a)-Y(ind.b));rich(c,ind.name,x0+8,(Y(ind.a)+Y(ind.b))/2+f*.36,f,q.fg);}
 c.strokeStyle=q.line;c.lineWidth=1;for(let p=0;p<=14;p+=2){c.beginPath();c.moveTo(x0,Y(p));c.lineTo(x1,Y(p));c.stroke();if(f<17||p%4===0)rich(c,String(p),x0-7,Y(p)+f*.35,f,q.muted,'right');}
 const st=nice(r.Vmax/(f>17?4:7));for(let a=0;a<=r.Vmax*1.0001;a+=st){c.beginPath();c.moveTo(X(a),y1);c.lineTo(X(a),y1+5);c.stroke();rich(c,fmt(a),X(a),y1+4+f,f,q.muted,'center');}
 rich(c,'pH',x0-7,f+1,f,q.fg,'right');rich(c,'V('+(t.t<2?'baze':'kiseline')+') / mL',x1,354,f,q.fg,'right');
 c.strokeStyle=q.mint;c.lineWidth=3;c.beginPath();r.pts.forEach(([a,p])=>c.lineTo(X(a),Y(p)));c.stroke();
 r.points.forEach((p,i)=>{
  if(p.half){c.beginPath();c.arc(X(p.half.v),Y(p.half.pH),4,0,7);c.fillStyle=q.muted;c.fill();}
  c.beginPath();c.arc(X(p.v),Y(p.pH),6,0,7);c.fillStyle=p.clear?q.gold:q.bg;c.fill();c.strokeStyle=q.gold;c.lineWidth=2;c.stroke();
  const txt=(r.points.length>1?(i+1)+'. ':'')+'pH '+fixed(p.pH),left=X(p.v)>330;rich(c,txt,X(p.v)+(left?-12:12),Y(p.pH)+(left===t.t<2?-f*.35:f*1.05),f,q.gold,left?'right':'left');
 });
 if(v.probe!==undefined){const a=Math.min(r.Vmax,v.probe),p=O.pHat(t,a);c.setLineDash([5,5]);c.strokeStyle=q.fg;c.lineWidth=1.5;c.beginPath();c.moveTo(X(a),y1);c.lineTo(X(a),y0);c.stroke();c.setLineDash([]);c.beginPath();c.arc(X(a),Y(p),5,0,7);c.fillStyle=q.fg;c.fill();}
}
return {DARK,LIGHT,FLOOR,PLOT,theme,pieces,bounds,draw,svg,png,fit,toCanvas,toModel,rich,rows,paintStructure,paintReaction,paintLab,paintTitration};
})();
if(typeof module!=='undefined')module.exports=KemPlatno;
