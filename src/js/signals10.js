'use strict';
// Dedicated drawing state lives only in this closure. Recordings and circuits
// themselves are plain data, decoupled from pointer capture and audio resources.
(()=>{
const mint='#86dfc4',gold='#eac78d',paper='#f2f1e9',muted='#a3afbd',coral='#f3998c',bg='#12171c',blue='#89b6ff';
const inRange=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const int=(x,a,b)=>Number.isInteger(x)&&inRange(x,a,b);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function brush(c){
 c.lineCap=c.lineJoin='round';
 const rect=(x,y,w,h,fill,r=0)=>{
   c.fillStyle=fill;
   if(!r)c.fillRect(x,y,w,h);
   else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
 };
 const label=(txt,x,y,size,color=paper,align='left',max=590)=>{
   c.textAlign=align;c.textBaseline='middle';c.font='500 '+size+'px DM, sans-serif';c.fillStyle=color;c.fillText(txt,x,y,max);
 };
 const path=(p,color,width=2)=>{
   c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.lineWidth=width;c.strokeStyle=color;c.stroke();
 };
 const dot=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
 rect(0,0,600,360,bg);
 return {label,rect,path,dot};
}
const row=parent=>el('div','',parent,'sigRow10');
const button=(parent,name,act)=>btn(name,act,'sigBtn10',parent);
function number(parent,title,val,min,max,callback){
 const lab=el('label',title,parent,'sigValue10');
 const field=el('input','',lab);field.setAttribute('aria-label',title);
 return Broj13.field(field,{value:val,min,max,change:callback});
}
const fmt=x=>Number(x.toPrecision(4)).toLocaleString('hr-HR',{maximumSignificantDigits:4});
function quantity(x,unit){
 if(x===null||x===undefined)return '—';
 return (Math.abs(x)<.000000000001?'0 ':Math.abs(x)<.001?fmt(x*1e6)+' µ':Math.abs(x)<1?fmt(x*1e3)+' m':Math.abs(x)>=1000?fmt(x/1000)+' k':fmt(x)+' ')+unit;
}
const names={V:'Izvor',R:'Otpornik',L:'Žaruljica',S:'Sklopka',C:'Kondenzator',H:'Zavojnica',A:'Strujni izvor'};
// Value of a part: label of the field, range, unit and the value of a new part. The lamp is a constant resistance.
const spec={V:['Napon u V',.1,48,'V',5],R:['Otpor u Ω',1,1e6,'Ω',220],L:['Otpor u Ω',1,1e6,'Ω',100],C:['Kapacitet u F',1e-9,1,'F',1e-6],H:['Induktivnost u H',1e-9,1e3,'H',1e-3],A:['Struja u A',1e-6,10,'A',.01]};
const dc=()=>({
 parts:[['V',72,186,3,9],['S',180,74,0,1],['R',326,74,0,100],['R',498,186,1,330],['L',362,186,1,220]].map(([type,x,y,r,n])=>({type,x,y,r,n})),
 wires:[[1,2],[3,4],[5,6],[5,8],[7,9],[9,0]],selected:2
});
function validDC(s){
 return !!s&&Array.isArray(s.parts)&&int(s.parts.length,1,28)&&s.parts.every((o,i)=>o&&int(o.r,0,3)&&(o.ph===undefined||inRange(o.ph,-180,180))&&inRange(o.x,42,558)&&inRange(o.y,60,296)&&(i===0?o.type==='V'&&inRange(o.n,.1,48):o.type==='S'?int(o.n,0,1):!!spec[o.type]&&inRange(o.n,spec[o.type][1],spec[o.type][2])))&&(s.ac===undefined||(!!s.ac&&inRange(s.ac.f,AC_MIN,AC_MAX)))&&(s.tran===undefined||(!!s.tran&&inRange(s.tran.t,TRAN_MIN,TRAN_MAX)))&&int(s.selected,0,s.parts.length-1)&&Array.isArray(s.wires)&&s.wires.length<=128&&s.wires.every(p=>Array.isArray(p)&&p.length===2&&p[0]!==p[1]&&p.every(id=>int(id,0,2*s.parts.length-1)));
}
// Idealni naponski izvori (jedan ili više), strujni izvori i linearni otpori. Vodiči i zatvorene sklopke
// spajaju čvorove, zatim modificirana analiza čvorova: naponi čvorova i struje
// izvora. U istosmjernom ustaljenom stanju kondenzator je prekid (nema struje), a zavojnica kratki spoj
// (izvor od 0 V čija se struja računa). Strujni izvor tjera zadanu struju iz svog plus priključka u krug. Prvi izvor određuje masu (njegov minus). Otok bez veze s masom nema
// definiran napon. Proturječni izvori (npr. dva različita paralelno) daju kratki spoj.
function solve(s){
 const parts=s.parts,ids=parts.flatMap((_,i)=>[i*2,i*2+1]);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k]));
 const merge=(i,j)=>{ids[root(i)]=root(j);};
 for(const [a,b] of s.wires)merge(a,b);
 parts.forEach((v,i)=>{if(v.type==='S'&&v.n)merge(2*i,2*i+1);});
 const pins=ids.map((_,i)=>root(i)),ground=pins[0];
 const sources=parts.flatMap((o,i)=>o.type==='V'||o.type==='H'?[i]:[]),volt=i=>parts[i].type==='V'?parts[i].n:0;
 const fail={short:true,pins,volts:[],readings:[],current:null,currents:[]};
 if(sources.some(i=>parts[i].type==='V'&&pins[2*i]===pins[2*i+1]))return fail;
 const edges=[];
 parts.forEach((v,i)=>{
   if(v.type!=='R'&&v.type!=='L')return;
   const a=pins[i*2],b=pins[i*2+1];if(a!==b)edges.push([a,b,1/v.n]);
 });
 for(const i of sources)edges.push([pins[2*i],pins[2*i+1],0]);
 const seen=new Set([ground]);
 for(let grow=true;grow;){grow=false;for(const [a,b] of edges){if(seen.has(a)!==seen.has(b)){seen.add(a);seen.add(b);grow=true;}}}
 const nodes=[...seen].filter(k=>k!==ground),n=nodes.length;
 const live=sources.filter(i=>seen.has(pins[2*i])&&pins[2*i]!==pins[2*i+1]),m=live.length,size=n+m;
 const at=k=>k===ground?-1:nodes.indexOf(k);
 const M=Array.from({length:size},()=>Array(size+1).fill(0));
 for(const [a,b,g] of edges){
   if(!g)continue;
   const i=at(a),j=at(b);
   if(i>=0)M[i][i]+=g;
   if(j>=0)M[j][j]+=g;
   if(i>=0&&j>=0){M[i][j]-=g;M[j][i]-=g;}
 }
 live.forEach((si,k)=>{
   const p=at(pins[2*si+1]),q=at(pins[2*si]),row=n+k;
   if(p>=0){M[p][n+k]-=1;M[row][p]+=1;}
   if(q>=0){M[q][n+k]+=1;M[row][q]-=1;}
   M[row][size]=volt(si);
 });
 const pump=parts.map((o,i)=>o.type==='A'&&seen.has(pins[2*i])&&seen.has(pins[2*i+1])&&pins[2*i]!==pins[2*i+1]);
 parts.forEach((o,i)=>{
   if(!pump[i])return;
   const p=at(pins[2*i+1]),q=at(pins[2*i]);
   if(p>=0)M[p][size]+=o.n;
   if(q>=0)M[q][size]-=o.n;
 });
 for(let i=0;i<size;i++){
   let best=i;for(let r=i+1;r<size;r++)if(Math.abs(M[r][i])>Math.abs(M[best][i]))best=r;
   if(Math.abs(M[best][i])<1e-12)return fail;
   [M[i],M[best]]=[M[best],M[i]];
   const pivot=M[i][i];for(let j=i;j<=size;j++)M[i][j]/=pivot;
   for(let r=0;r<size;r++)if(r!==i){const f=M[r][i];if(f)for(let j=i;j<=size;j++)M[r][j]-=f*M[i][j];}
 }
 const known=new Map([[ground,0],...nodes.map((id,i)=>[id,M[i][size]])]);
 const volts=pins.map(x=>known.get(x)??null);
 const flow=new Map(live.map((si,k)=>[si,M[n+k][size]]));
 // Kratko spojen strujni izvor i dalje tjera svoju struju, kroz spoj.
 const currents=parts.map((o,i)=>flow.get(i)??(pump[i]||o.type==='A'&&pins[2*i]===pins[2*i+1]?o.n:0));
 const current=Math.abs(currents[0])<1e-12?0:currents[0];
 const readings=parts.map((o,i)=>{
   const a=volts[i*2],b=volts[i*2+1],u=a===null||b===null?null:Math.abs(a-b);
   const amp=o.type==='V'||o.type==='H'||o.type==='A'?currents[i]:o.type==='S'?(o.n?null:0):o.type==='C'||u===null?0:u/o.n;
   return {u,amp,p:amp===null?null:(u||0)*amp};
 });
 return {short:false,pins,volts,readings,current,currents};
}
// AC ustaljeno stanje (P-061): fazori na zadanoj frekvenciji f. Ista modificirana analiza čvorova kao solve(), ali
// u kompleksnoj aritmetici: R je 1/R, kondenzator admitancija jωC, zavojnica grana s naponom jωL·I, a izvori imaju
// amplitudu (o.n) i fazu u stupnjevima (o.ph, zadano 0). Prvi izvor određuje masu. Prijelazne pojave, ovisni izvori
// i stvarna žaruljica nisu obuhvaćeni. Magnitude su amplitude (ne efektivne vrijednosti), kutovi su u stupnjevima.
const cmul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const cdiv=(a,b)=>{const d=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];};
const cabs=a=>Math.hypot(a[0],a[1]);
const deg=a=>cabs(a)<1e-15?0:Math.atan2(a[1],a[0])*180/Math.PI;
const phasor=(m,ph)=>[m*Math.cos((ph||0)*Math.PI/180),m*Math.sin((ph||0)*Math.PI/180)];
const AC_MIN=.1,AC_MAX=1e9;
function solveAC(s,f){
 const parts=s.parts,w=2*Math.PI*f,ids=parts.flatMap((_,i)=>[i*2,i*2+1]);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k]));
 for(const [a,b] of s.wires)ids[root(a)]=root(b);
 parts.forEach((v,i)=>{if(v.type==='S'&&v.n)ids[root(2*i)]=root(2*i+1);});
 const pins=ids.map((_,i)=>root(i)),ground=pins[0];
 const fail={short:true,ac:true,f,pins,volts:[],phasors:[],readings:[],current:null,currents:[]};
 if(!(f>0))return fail;
 const sources=parts.flatMap((o,i)=>o.type==='V'||o.type==='H'?[i]:[]);
 if(sources.some(i=>parts[i].type==='V'&&pins[2*i]===pins[2*i+1]))return fail;
 const adm=o=>o.type==='R'||o.type==='L'?[1/o.n,0]:o.type==='C'?[0,w*o.n]:null;
 const edges=[];
 parts.forEach((o,i)=>{const a=pins[2*i],b=pins[2*i+1];if(a!==b&&(adm(o)||o.type==='H'))edges.push([a,b]);});
 for(const i of sources)edges.push([pins[2*i],pins[2*i+1]]);
 const seen=new Set([ground]);
 for(let grow=true;grow;){grow=false;for(const [a,b] of edges)if(seen.has(a)!==seen.has(b)){seen.add(a);seen.add(b);grow=true;}}
 const nodes=[...seen].filter(k=>k!==ground),n=nodes.length;
 const live=sources.filter(i=>seen.has(pins[2*i])&&pins[2*i]!==pins[2*i+1]),size=n+live.length;
 const at=k=>k===ground?-1:nodes.indexOf(k);
 const M=Array.from({length:size},()=>Array.from({length:size+1},()=>[0,0]));
 const add=(r,c,v)=>{M[r][c][0]+=v[0];M[r][c][1]+=v[1];};
 parts.forEach((o,i)=>{
   const y=adm(o);if(!y||pins[2*i]===pins[2*i+1]||!seen.has(pins[2*i]))return;
   const p=at(pins[2*i]),q=at(pins[2*i+1]);
   if(p>=0)add(p,p,y);
   if(q>=0)add(q,q,y);
   if(p>=0&&q>=0){add(p,q,[-y[0],-y[1]]);add(q,p,[-y[0],-y[1]]);}
 });
 live.forEach((si,k)=>{
   const o=parts[si],p=at(pins[2*si+1]),q=at(pins[2*si]),row=n+k;
   if(p>=0){add(p,row,[-1,0]);add(row,p,[1,0]);}
   if(q>=0){add(q,row,[1,0]);add(row,q,[-1,0]);}
   if(o.type==='V')add(row,size,phasor(o.n,o.ph));else add(row,row,[0,w*o.n]);
 });
 const pump=parts.map((o,i)=>o.type==='A'&&seen.has(pins[2*i])&&seen.has(pins[2*i+1])&&pins[2*i]!==pins[2*i+1]);
 parts.forEach((o,i)=>{
   if(!pump[i])return;
   const p=at(pins[2*i+1]),q=at(pins[2*i]),c=phasor(o.n,o.ph);
   if(p>=0)add(p,size,c);
   if(q>=0)add(q,size,[-c[0],-c[1]]);
 });
 for(let i=0;i<size;i++){
   let best=i;for(let r=i+1;r<size;r++)if(cabs(M[r][i])>cabs(M[best][i]))best=r;
   if(cabs(M[best][i])<1e-12)return fail;
   [M[i],M[best]]=[M[best],M[i]];
   const pivot=M[i][i];for(let j=i;j<=size;j++)M[i][j]=cdiv(M[i][j],pivot);
   for(let r=0;r<size;r++)if(r!==i){const g=M[r][i];if(cabs(g))for(let j=i;j<=size;j++){const t=cmul(g,M[i][j]);M[r][j]=[M[r][j][0]-t[0],M[r][j][1]-t[1]];}}
 }
 const known=new Map([[ground,[0,0]],...nodes.map((id,i)=>[id,M[i][size]])]);
 const phasors=pins.map(x=>known.get(x)??null);
 const flow=new Map(live.map((si,k)=>[si,M[n+k][size]]));
 const currents=parts.map((o,i)=>{
   if(flow.has(i))return flow.get(i);
   if(pump[i]||o.type==='A'&&pins[2*i]===pins[2*i+1])return phasor(o.n,o.ph);
   const a=phasors[2*i],b=phasors[2*i+1],y=adm(o);
   return a&&b&&y&&pins[2*i]!==pins[2*i+1]?cmul(y,[a[0]-b[0],a[1]-b[1]]):[0,0];
 });
 const readings=parts.map((o,i)=>{
   const a=phasors[2*i],b=phasors[2*i+1],u=a&&b?[a[0]-b[0],a[1]-b[1]]:null,c=o.type==='S'&&!o.n?[0,0]:currents[i];
   const p=u?(u[0]*c[0]+u[1]*c[1])/2:null;
   return {u:u&&cabs(u),phU:u&&deg(u),amp:cabs(c),phI:deg(c),p:p!==null&&o.type!=='V'&&o.type!=='H'&&o.type!=='A'?Math.abs(p):p};
 });
 return {short:false,ac:true,f,pins,volts:phasors.map(a=>a&&cabs(a)),phasors,readings,current:cabs(currents[0])<1e-12?0:cabs(currents[0]),currents};
}
// Frekvencijski odziv: amplituda i faza napona na dijelu `part` za `count` logaritamski raspoređenih frekvencija.
function sweepAC(s,part,fmin,fmax,count=60){
 const out=[];
 for(let k=0;k<count;k++){
   const f=fmin*Math.pow(fmax/fmin,k/(count-1)),r=solveAC(s,f).readings[part];
   out.push({f,mag:r?r.u:null,ph:r?r.phU:null});
 }
 return out;
}
// Raspon odziva: tri dekade oko odabrane frekvencije, unutar dopuštenih granica.
const sweepRange=f=>[Math.max(AC_MIN,f/1000),Math.min(AC_MAX,f*1000)];
// Prijelazna pojava (P-061): izvori se uključuju u t=0, kondenzatori i zavojnice počinju prazni.
// Metoda prostora stanja. Grane kojima struja ne može teći izbacuju se. U normalnom stablu (redom izvori, kondenzatori, otpori,
// zavojnice) stanje su naponi kondenzatora u stablu i struje zavojnica izvan njega, a ostali su njihove kombinacije. Korak je
// matrična eksponencijala, zapisana kao s' = s + P s + q: računa se redom za sićušan korak pa udvostručuje, pa je svaki uzorak
// točan za svaku vremensku konstantu. Vlastite vrijednosti kažu gdje krug titra prebrzo za graf i smiruje li se uopće.
// Obuhvaća V, A, R, L (žaruljica kao otpor), C, H i S.
// Rezultat: t[] i po elementu u[] (napon priključak 0 minus 1; za naponski izvor plus minus minus) i i[] (struja od 0 prema 1;
// izvor daje struju iz plus priključka u krug, zatvorena sklopka null); prvi uzorak je stanje prije uključenja (nule).
// uLo, uHi, iLo, iHi su krajnje vrijednosti oko svakog uzorka, a `peak` i one na samom početku; `swept` označava uzorke s
// prebrzim titrajem, gdje se crta raspon, a ne sam uzorak. Idealni trenutni udar
// (kondenzator izravno na izvoru) nema konačnu vrijednost: ne ulazi u brojeve i kaže se u `notes`. `error` za kratki spoj,
// krug bez jedinstvenog rješenja, nedopuštene parametre i sve što se ne može pouzdano izračunati.
const TRAN_MIN=1e-6,TRAN_MAX=100,TRAN_STEPS=2000,TRAN_SUB=4,TRAN_POINTS=256;
// Gauss-Jordan uz skalirani izbor stožera; `cols` desnih strana. null kad je matrica (praktički) singularna.
function solveMany(A,B,least){
 const n=A.length,M=A.map((r,i)=>[...r,...B[i]]),scale=A.map(r=>Math.max(...r.map(Math.abs)));
 for(let i=0;i<n;i++){
  let best=i;for(let r=i+1;r<n;r++)if(Math.abs(M[r][i])/(scale[r]||1)>Math.abs(M[best][i])/(scale[best]||1))best=r;
  [M[i],M[best]]=[M[best],M[i]];[scale[i],scale[best]]=[scale[best],scale[i]];
  if(!(Math.abs(M[i][i])>least*scale[i]))return null;
  const pivot=M[i][i];for(let j=i;j<M[i].length;j++)M[i][j]/=pivot;
  for(let r=0;r<n;r++)if(r!==i){const f=M[r][i];if(f)for(let j=i;j<M[r].length;j++)M[r][j]-=f*M[i][j];}
 }
 return M.map(r=>r.slice(n));
}
const times=(a,b)=>a.map(r=>b[0].map((_,j)=>{let v=0;for(let k=0;k<b.length;k++)v+=r[k]*b[k][j];return v;}));
const twice=({P,q})=>{const PP=times(P,P);return {P:P.map((r,i)=>r.map((v,j)=>2*v+PP[i][j])),q:q.map((v,i)=>2*v+P[i].reduce((a,c,j)=>a+c*q[j],0))};};
const advance=({P,q},s)=>s.map((v,i)=>{let d=q[i];for(let j=0;j<s.length;j++)d+=P[i][j]*s[j];return v+d;});
const seconds=t=>quantity(Number(t.toPrecision(2)),'s');
// Vlastite vrijednosti realne matrice kao [Re, Im] (Hessenbergov oblik pa Francisov QR). null kad postupak ne konvergira.
function eigenvalues(M){
 const n=M.length,a=M.map(r=>r.slice()),abs=Math.abs,out=[];
 for(let m=1;m<n-1;m++){
  let x=0,i=m;for(let j=m;j<n;j++)if(abs(a[j][m-1])>abs(x)){x=a[j][m-1];i=j;}
  if(i!==m){[a[i],a[m]]=[a[m],a[i]];for(const r of a)[r[i],r[m]]=[r[m],r[i]];}
  if(x)for(let k=m+1;k<n;k++){const y=a[k][m-1]/x;if(y){for(let j=m-1;j<n;j++)a[k][j]-=y*a[m][j];for(let j=0;j<n;j++)a[j][m]+=y*a[j][k];}}
 }
 for(let i=2;i<n;i++)for(let j=0;j<i-1;j++)a[i][j]=0;
 let norm=0;for(const r of a)for(const v of r)norm+=abs(v);
 for(let nn=n-1,t=0;nn>=0;){
  for(let its=0;;its++){
   let l;for(l=nn;l>=1;l--){const s=abs(a[l-1][l-1])+abs(a[l][l])||norm;if(abs(a[l][l-1])+s===s){a[l][l-1]=0;break;}}
   let x=a[nn][nn];
   if(l===nn){out.push([x+t,0]);nn--;break;}
   let y=a[nn-1][nn-1],w=a[nn][nn-1]*a[nn-1][nn],p=0,q=0,r=0,z=0,m;
   if(l===nn-1){
    p=(y-x)/2;q=p*p+w;z=Math.sqrt(abs(q));x+=t;
    if(q>=0){z=p+(p>=0?z:-z);out.push([x+z,0],[z?x-w/z:x,0]);}else out.push([x+p,z],[x+p,-z]);
    nn-=2;break;
   }
   if(its===80)return null;
   if(its&&its%10===0){t+=x;for(let i=0;i<=nn;i++)a[i][i]-=x;const s=abs(a[nn][nn-1])+abs(a[nn-1][nn-2]);y=x=.75*s;w=-.4375*s*s;}
   for(m=nn-2;m>=l;m--){
    z=a[m][m];r=x-z;let s=y-z;p=(r*s-w)/a[m+1][m]+a[m][m+1];q=a[m+1][m+1]-z-r-s;r=a[m+2][m+1];s=abs(p)+abs(q)+abs(r);p/=s;q/=s;r/=s;
    if(m===l)break;
    const u=abs(a[m][m-1])*(abs(q)+abs(r)),v=abs(p)*(abs(a[m-1][m-1])+abs(z)+abs(a[m+1][m+1]));if(u+v===v)break;
   }
   for(let i=m+2;i<=nn;i++){a[i][i-2]=0;if(i!==m+2)a[i][i-3]=0;}
   for(let k=m;k<nn;k++){
    if(k!==m){p=a[k][k-1];q=a[k+1][k-1];r=k!==nn-1?a[k+2][k-1]:0;x=abs(p)+abs(q)+abs(r);if(x){p/=x;q/=x;r/=x;}}
    let s=Math.sqrt(p*p+q*q+r*r);if(p<0)s=-s;if(!s)continue;
    if(k===m){if(l!==m)a[k][k-1]=-a[k][k-1];}else a[k][k-1]=-s*x;
    p+=s;x=p/s;y=q/s;z=r/s;q/=p;r/=p;
    for(let j=k;j<=nn;j++){let v=a[k][j]+q*a[k+1][j];if(k!==nn-1){v+=r*a[k+2][j];a[k+2][j]-=v*z;}a[k+1][j]-=v*y;a[k][j]-=v*x;}
    for(let i=l;i<=Math.min(nn,k+3);i++){let v=x*a[i][k]+y*a[i][k+1];if(k!==nn-1){v+=z*a[i][k+2];a[i][k+2]-=v*r;}a[i][k+1]-=v*q;a[i][k]-=v;}
   }
  }
 }
 return out;
}
// Koraci za x' = A x + b: levels[k] pomiče stanje za d·2^k / 2^halvings, pa je zadnji pomak za d.
function ladder(A,b,d){
 const m=A.length,norm=Math.max(0,...A.map(r=>r.reduce((t,v)=>t+Math.abs(v),0)));
 const halvings=Math.max(10,Math.ceil(Math.log2(norm*d||1))+6),tiny=d/2**halvings;
 const Ad=A.map(r=>r.map(v=>v*tiny)),P=Ad.map(r=>r.slice()),q=b.map(v=>v*tiny);
 let power=Ad,drive=b.map(v=>v*tiny);
 for(let k=2;k<=8;k++){
  drive=Ad.map(r=>r.reduce((t,v,j)=>t+v*drive[j],0)/k);drive.forEach((v,i)=>{q[i]+=v;});
  if(m){power=times(power,Ad).map(r=>r.map(v=>v/k));power.forEach((r,i)=>r.forEach((v,j)=>{P[i][j]+=v;}));}
 }
 const levels=[{P,q}];for(let k=1;k<=halvings;k++)levels.push(twice(levels[k-1]));
 return levels;
}
// `only`: element čiji se raspon računa kod prebrzog titraja (crta se samo odabrani); bez njega svi.
function solveTransient(s,{tEnd=.01,steps=400,only}={}){
 const bad=error=>({error,t:[],readings:[],notes:[]}),unreliable='Ne mogu izračunati ovaj krug: s ovim vrijednostima račun nije pouzdan (preveliki međusobni omjeri vrijednosti).';
 if(!(tEnd>=TRAN_MIN&&tEnd<=TRAN_MAX))return bad('Trajanje mora biti između 1 µs i 100 s.');
 if(!Number.isInteger(steps)||steps<2||steps>TRAN_STEPS)return bad('Broj koraka mora biti između 2 i '+TRAN_STEPS+'.');
 const parts=s.parts,h=tEnd/steps,ids=parts.flatMap((_,i)=>[i*2,i*2+1]);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k])),merge=(a,b)=>{ids[root(a)]=root(b);};
 for(const [a,b] of s.wires)merge(a,b);
 parts.forEach((o,i)=>{if(o.type==='S'&&o.n)merge(2*i,2*i+1);});
 const pin=k=>root(k),ground=()=>root(0);
 if(parts.some((o,i)=>o.type==='V'&&pin(2*i)===pin(2*i+1)))return bad('Ne mogu izračunati. Kratki spoj izvora. Ukloni vod ili otvori sklopku.');
 const reach=(from,edges)=>{const seen=new Set([from]);for(let grow=true;grow;){grow=false;for(const [a,b] of edges)if(seen.has(a)!==seen.has(b)){seen.add(a);seen.add(b);grow=true;}}return seen;};
 const pair=i=>[pin(2*i),pin(2*i+1)];
 const connected=reach(ground(),parts.flatMap((o,i)=>o.type!=='A'&&o.type!=='S'?[pair(i)]:[]));
 const on=i=>parts[i].type!=='S'&&connected.has(pin(2*i))&&connected.has(pin(2*i+1))&&pin(2*i)!==pin(2*i+1);
 // Grana kojom struja ne može teći (most u grafu): otpor, kondenzator i zavojnica na njoj nemaju napon, pa su im krajevi isti čvor.
 for(let again=true;again;){
  again=false;
  for(let i=0;i<parts.length;i++){
   const type=parts[i].type;if(type==='V'||type==='A'||!on(i))continue;
   const others=parts.flatMap((_,k)=>k!==i&&on(k)?[pair(k)]:[]);
   if(!reach(pin(2*i),others).has(pin(2*i+1))){merge(2*i,2*i+1);again=true;break;}
  }
 }
 const live=parts.flatMap((_,i)=>on(i)?[i]:[]),of=type=>live.filter(i=>type.includes(parts[i].type));
 const nodes=[...new Set(live.flatMap(pair))].filter(k=>k!==ground()),n=nodes.length,at=k=>nodes.indexOf(k);
 // Normalno stablo.
 const forest=new Map(),top=k=>{while(forest.has(k))k=forest.get(k);return k;},tree=new Set(),next=new Map();
 const link=(k,v)=>{if(!next.has(k))next.set(k,[]);next.get(k).push(v);};
 for(const i of [...of('V'),...of('C'),...of('RL'),...of('H')]){
  const [a,b]=pair(i),x=top(a),y=top(b);
  if(x===y){if(parts[i].type==='V')return bad('Ne mogu izračunati: krug nema jedinstveno rješenje (npr. petlja samo od izvora).');continue;}
  forest.set(x,y);tree.add(i);link(a,[b,i,1]);link(b,[a,i,-1]);
 }
 // Put u stablu od a do b: element -> +1 kad se prolazi od priključka 0 prema 1.
 const path=(a,b)=>{
  const seen=new Set([a]),walk=k=>{if(k===b)return new Map();for(const [v,i,sign] of next.get(k)||[])if(!seen.has(v)){seen.add(v);const rest=walk(v);if(rest)return rest.set(i,sign);}return null;};
  return walk(a);
 };
 const loop=new Map();
 for(const i of live)if(!tree.has(i)){const [a,b]=pair(i),q=path(a,b);if(!q)return bad('Ne mogu izračunati: krug nema jedinstveno rješenje (npr. strujni izvor bez zatvorenog puta).');loop.set(i,q);}
 const states=[...of('C').filter(i=>tree.has(i)),...of('H').filter(i=>!tree.has(i))],m=states.length;
 // Nepoznanice: naponi čvorova, struje izvora, kondenzatora i zavojnica u stablu, te derivacije stanja.
 const sources=of('V'),caps=of('C'),treeCoils=of('H').filter(i=>tree.has(i)),extra=[...sources,...caps,...treeCoils];
 const size=n+extra.length+m,current=i=>n+extra.indexOf(i),rate=j=>n+extra.length+j;
 const M=Array.from({length:size},()=>Array(size).fill(0)),B=Array.from({length:size},()=>Array(m+1).fill(0));
 const put=(row,node,v)=>{if(node>=0&&row>=0)M[row][node]+=v;};
 let row=n;
 for(const i of live){
  const o=parts[i],a=at(pin(2*i)),b=at(pin(2*i+1)),j=states.indexOf(i);
  // Kirchhoffov zakon u čvorovima: struja elementa izlazi iz priključka 0, a ulazi u priključak 1.
  if(o.type==='R'||o.type==='L'){const g=1/o.n;put(a,a,g);put(a,b,-g);put(b,b,g);put(b,a,-g);}
  else if(o.type==='A'){if(a>=0)B[a][m]-=o.n;if(b>=0)B[b][m]+=o.n;}
  else if(o.type==='H'&&j>=0){if(a>=0)B[a][j]-=1;if(b>=0)B[b][j]+=1;}
  else{if(a>=0)M[a][current(i)]+=1;if(b>=0)M[b][current(i)]-=1;}
  if(o.type==='V'){put(row,b,1);put(row,a,-1);B[row][m]=o.n;row++;}
 }
 for(const i of caps){
  const a=at(pin(2*i)),b=at(pin(2*i+1)),j=states.indexOf(i);
  if(j>=0){put(row,a,1);put(row,b,-1);B[row][j]=1;row++;}
  // i = C du/dt
  M[row][current(i)]=1;
  if(j>=0)M[row][rate(j)]-=parts[i].n;else for(const [e,sign] of loop.get(i)){const k=states.indexOf(e);if(k>=0)M[row][rate(k)]-=sign*parts[i].n;}
  row++;
 }
 for(const i of of('H')){
  // u = L di/dt
  put(row,at(pin(2*i)),1);put(row,at(pin(2*i+1)),-1);
  const j=states.indexOf(i);
  if(j>=0)M[row][rate(j)]-=parts[i].n;
  else states.forEach((e,k)=>{const sign=parts[e].type==='H'&&loop.get(e).get(i);if(sign)M[row][rate(k)]+=sign*parts[i].n;});
  row++;
 }
 const Z=size?solveMany(M,B,0):[];
 if(!Z||row!==size||Z.some(r=>r.some(v=>!Number.isFinite(v))))return bad(unreliable);
 // Stanje u jedinicama korijena energije, da naponi i struje budu istog reda veličine.
 const scale=states.map(i=>Math.sqrt(parts[i].n)),zeroRow=()=>Array(m+1).fill(0);
 const scaled=r=>r.map((v,j)=>j<m?v/scale[j]:v),minus=(a,b)=>a.map((v,j)=>v-b[j]);
 const node=k=>{const i=at(k);return i<0?zeroRow():Z[i];};
 const rows=parts.map((o,i)=>{
  const u=connected.has(pin(2*i))||connected.has(pin(2*i+1))?minus(node(pin(2*i)),node(pin(2*i+1))):zeroRow();
  const fixed=v=>{const r=zeroRow();r[m]=v;return r;},none=zeroRow();
  if(o.type==='S')return [scaled(u),o.n?null:none];
  // Kratko spojen strujni izvor i dalje daje svoju struju, kao u istosmjernom i izmjeničnom prikazu.
  if(o.type==='A'&&pin(2*i)===pin(2*i+1))return [scaled(u),fixed(o.n)];
  if(!on(i))return [scaled(o.type==='V'?u.map(v=>-v):u),none];
  if(o.type==='V')return [scaled(u.map(v=>-v)),scaled(Z[current(i)])];
  if(o.type==='A')return [scaled(u),fixed(o.n)];
  if(o.type==='C')return [scaled(u),scaled(Z[current(i)])];
  if(o.type==='H'){const j=states.indexOf(i);if(j>=0){const r=zeroRow();r[j]=1/scale[j];return [scaled(u),r];}return [scaled(u),scaled(Z[current(i)])];}
  return [scaled(u),scaled(u.map(v=>v/o.n))];
 });
 const A=states.map((_,j)=>states.map((_,k)=>Z[rate(j)][k]*scale[j]/scale[k])),b=states.map((_,j)=>Z[rate(j)][m]*scale[j]);
 const value=(r,x)=>{let v=r[m];for(let j=0;j<m;j++)v+=r[j]*x[j];return v;};
 const read=x=>rows.map(([u,i])=>[value(u,x),i===null?null:value(i,x)]);
 // Stanje odmah nakon uključenja: naboj (kondenzatori) i tok (zavojnice) raspodjeljuju se tako da se sačuvaju.
 let start=states.map(()=>0);
 if(m){
  const G=states.map(()=>states.map(()=>0)),g=states.map(()=>[0]);
  for(const i of [...caps,...of('H')]){
   const r=rows[i][parts[i].type==='C'?0:1];
   states.forEach((_,j)=>{g[j][0]-=parts[i].n*r[j]*r[m];states.forEach((_,k)=>{G[j][k]+=parts[i].n*r[j]*r[k];});});
  }
  const x=solveMany(G,g,0);if(!x||x.some(r=>!Number.isFinite(r[0])))return bad(unreliable);
  start=x.map(r=>r[0]);
 }
 // Napon kondenzatora ili struja zavojnice koji skoče već u t=0 traže beskonačan udar.
 const most=Math.max(...parts.map(o=>o.type==='V'||o.type==='A'?o.n:0));
 const jumps=type=>of(type).some(i=>Math.abs(value(rows[i][type==='C'?0:1],start))>1e-9*most);
 const surge=[jumps('C'),jumps('H')];
 if(!surge[0]&&!surge[1])start=states.map(()=>0);
 const peak=parts.map(()=>({uMin:0,uMax:0,iMin:0,iMax:0}));
 const widen=(box,u,i)=>{if(u<box.uMin)box.uMin=u;if(u>box.uMax)box.uMax=u;if(i!==null){if(i<box.iMin)box.iMin=i;if(i>box.iMax)box.iMax=i;}};
 const fresh=()=>parts.map(()=>({uMin:Infinity,uMax:-Infinity,iMin:Infinity,iMax:-Infinity}));
 const see=(box,values)=>values.forEach(([u,i],k)=>widen(box[k],u,i));
 const watched=only===undefined?rows.map((_,i)=>i):[only],glance=(box,x)=>{for(const k of watched){const [u,i]=rows[k];widen(box[k],value(u,x),i===null?null:value(i,x));}};
 const modes=m?eigenvalues(A):[];
 if(!modes)return bad(unreliable);
 const levels=ladder(A,b,h),K=levels.length-1,quarter=levels[K-2];
 // Početak u svim mjerilima: tu su prvi vrhovi i kad je cijelo trajanje mnogo dulje od pojave.
 const opening=fresh();see(opening,read(start));
 for(let k=0;k<K;k++){let x=start;for(let j=0;j<96&&(j+1)*2**(k-K)<=1;j++){x=advance(levels[k],x);see(opening,read(x));}}
 // Titraji prebrzi za graf (manje od osam uzoraka po periodu) dok ne utrnu.
 const fast=modes.filter(([,w])=>w>Math.PI/(4*h)).map(([re,w])=>({period:2*Math.PI/w,until:re<-1e-12*w?7/-re:Infinity}));
 const cache=new Map(),sweep=(box,x,alive)=>{
  const window=Math.max(...alive.map(q=>q.period)),least=Math.min(...alive.map(q=>q.period)),count=Math.min(TRAN_POINTS,Math.ceil(16*window/least)),key=window+':'+count;
  if(!cache.has(key)){const l=ladder(A,b,window/count*1.0137);cache.set(key,l[l.length-1]);}
  for(let j=0;j<count;j++){x=advance(cache.get(key),x);glance(box,x);}
 };
 const out=parts.map(()=>({u:[0],i:[0],uLo:[0],uHi:[0],iLo:[0],iHi:[0]})),t=[0],history=[start],swept=[false];
 let x=start,aliased=false;
 for(let k=1;k<=steps;k++){
  const box=fresh(),alive=fast.filter(q=>q.until>(k-1)*h);
  if(k===1)box.forEach((q,i)=>Object.assign(q,opening[i]));
  const before=x;let now;
  for(let j=0;j<TRAN_SUB;j++){x=advance(quarter,x);now=read(x);see(box,now);}
  if(alive.length){
   const plain=box.map(q=>({...q}));sweep(box,before,alive);
   aliased=aliased||box.some((q,i)=>q.uMax-q.uMin>1.05*(plain[i].uMax-plain[i].uMin)+1e-9||q.iMax-q.iMin>1.05*(plain[i].iMax-plain[i].iMin)+1e-12||q.uMax-q.uMin>.1*Math.max(1e-9,peak[i].uMax-peak[i].uMin,q.uMax-q.uMin));
  }
  t.push(k*h);history.push(x);swept.push(alive.length>0);
  now.forEach(([u,i],q)=>{
   const o=out[q],r=box[q];if(!Number.isFinite(u)||i!==null&&!Number.isFinite(i))x=null;
   o.u.push(u);o.i.push(i);o.uLo.push(r.uMin);o.uHi.push(r.uMax);o.iLo.push(i===null?null:r.iMin);o.iHi.push(i===null?null:r.iMax);
   widen(peak[q],r.uMin,i===null?null:r.iMin);widen(peak[q],r.uMax,i===null?null:r.iMax);
  });
  if(!x)return bad(unreliable);
 }
 out.forEach((o,q)=>{o.peak=peak[q];});
 // Što se događa poslije grafa.
 const ramps=()=>{
  // Naponi oko petlje od izvora i zavojnica: svaki čvor dobiva potencijal prema korijenu svoje skupine.
  const up=new Map(),find=k=>{let v=0;while(up.has(k)){const [next,d]=up.get(k);v+=d;k=next;}return [k,v];};
  for(const i of [...of('H'),...of('V')]){
   const [a,b]=pair(i),[x,va]=find(a),[y,vb]=find(b),d=parts[i].type==='V'?-parts[i].n:0;// V(a) - V(b) = d
   if(x!==y)up.set(x,[y,d+vb-va]);else if(Math.abs(va-vb-d)>1e-9*Math.max(1,Math.abs(d)))return true;
  }
  const group=new Map(),root=k=>{while(group.has(k))k=group.get(k);return k;};
  for(const i of of('RLHV')){const [a,b]=pair(i),x=root(a),y=root(b);if(x!==y)group.set(x,y);}
  const net=new Map();
  for(const i of of('A')){const [a,b]=pair(i),x=root(a),y=root(b);if(x!==y){net.set(x,(net.get(x)||0)-parts[i].n);net.set(y,(net.get(y)||0)+parts[i].n);}}
  return [...net.values()].some(v=>Math.abs(v)>1e-12);
 };
 const notes=[];
 if(surge[0])notes.push('Kondenzator spojen izravno na izvor puni se trenutno: idealni strujni udar na početku je neograničen i nije u brojevima ni na grafu.');
 if(surge[1])notes.push('Zavojnica koja mora odmah preuzeti struju strujnog izvora daje idealni naponski udar, koji je neograničen i nije u brojevima ni na grafu.');
 if(m){
  const size=states.map((_,j)=>Math.max(...history.map(v=>Math.abs(v[j])))),most=Math.max(...size)||1;
  const differs=(p,q)=>Math.max(...p.map((v,j)=>Math.abs(v-q[j])))/most;
  // Neprigušen titraj: vlastita vrijednost bez realnog dijela koja stvarno titra i na kraju grafa.
  const undamped=modes.filter(([re,w])=>w>0&&Math.abs(re)<=1e-9*w).some(([,w])=>{const l=ladder(A,b,Math.PI/w),half=l[l.length-1];return differs(x,advance(half,x))>.02;});
  let far=levels[K],final=advance(far,start);
  const later=[];for(let k=1;k<=60&&h*2**(k-1)<1e4;k++){far=twice(far);final=advance(far,start);later.push([h*2**k,final]);}
  const last2=later.at(-1)?.[1]||final;
  const range=states.map((_,j)=>Math.max(Math.abs(last2[j]),size[j])||1),off=v=>Math.max(...v.map((a,j)=>Math.abs(a-last2[j])/range[j]));
  // Rast se tvrdi samo kad ustaljenog stanja nema, što odlučuje spoj, a ne račun: petlja od izvora i zavojnica s ukupnim
  // naponom ili dio kruga koji s ostatkom spajaju samo kondenzatori i strujni izvori, a izvori ga stalno pune.
  if(ramps())notes.push('Struja ili napon stalno rastu, pa se krug ne ustali.');
  else if(undamped)notes.push(of('RL').length?'Titraj se praktički ne smiruje: guši se presporo da bi se to vidjelo.':'Titraj se ne smiruje jer ga u krugu nema što prigušiti.');
  else if(off(history[steps])>.05){
   const settled=later.find(([,v])=>off(v)<=.02);
   notes.push('Do kraja grafa pojava još nije završila'+(!settled?'.':settled[0]<=TRAN_MAX?', pa upiši dulje trajanje, oko '+seconds(settled[0])+'.':'. Ustali se tek nakon više od '+seconds(TRAN_MAX)+', što je dulje od najduljeg trajanja.'));
  }else{
   const last=history.findLastIndex(v=>off(v)>.02);
   if(!aliased&&last>=0&&last<steps/20&&tEnd>=20*TRAN_MIN)notes.push('Pojava je gotovo završena već nakon '+seconds(Math.max(t[last+1],h/4))+', pa se na grafu od '+seconds(tEnd)+' jedva vidi. Upiši kraće trajanje.');
   else if(aliased&&fast.every(q=>q.until<tEnd/20)&&tEnd>=20*TRAN_MIN)notes.push('Pojava je gotovo završena već na početku grafa. Upiši kraće trajanje.');
  }
  if(aliased)notes.push('Krug titra brže nego što graf može crtati, pa je ondje nacrtan raspon titraja. Za oblik titraja upiši kraće trajanje.');
 }
 return {error:null,h,t,readings:out,notes,swept};
}
// Netlista u obliku SPICE (čvor 0 je masa). Zatvorena sklopka je otpor 1 mΩ, otvorena je komentar. Strujni izvor
// I n+ n- teče kroz izvor od n+ prema n-, pa struja izlazi na plus priključku kao u solve(). Kondenzator (C) i zavojnica (L)
// su stvarni elementi: .op ih rješava kao prekid i kratki spoj. Žaruljica je otpornik RL. `.tran` ide s UIC (nulti
// početni uvjeti), kao solveTransient.
function netlist(s){
 const ids=s.parts.flatMap((_,i)=>[i*2,i*2+1]);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k]));
 for(const [a,b] of s.wires)ids[root(a)]=root(b);
 const names=new Map([[root(0),'0']]);
 const node=k=>{const r=root(k);if(!names.has(r))names.set(r,'N'+names.size);return names.get(r);};
 const seq={V:0,R:0,L:0,S:0,C:0,H:0,A:0},out=['* Ductura Studio, '+(s.ac?'izmjenični':'istosmjerni')+' krug'];
 const q=x=>Number(Number(x).toPrecision(6)),ph=o=>s.ac?' AC '+q(o.n)+' '+q(o.ph||0):'';
 for(const [i,o] of s.parts.entries()){
   const k=++seq[o.type],a=node(i*2),b=node(i*2+1),n=Number(Number(o.n).toPrecision(6));
   if(o.type==='V')out.push('V'+k+' '+b+' '+a+' DC '+n+ph(o));
   else if(o.type==='S')out.push(o.n?'RS'+k+' '+a+' '+b+' 0.001':'* Sklopka '+k+' otvorena ('+a+' '+b+')');
   else if(o.type==='A')out.push('I'+k+' '+a+' '+b+' DC '+n+ph(o));
   else out.push((({L:'RL',C:'C',H:'L'})[o.type]||'R')+k+' '+a+' '+b+' '+n);
 }
 out.push('.op');
 if(s.ac){const [lo,hi]=sweepRange(s.ac.f);out.push('.ac dec 20 '+q(lo)+' '+q(hi));}
 if(s.tran)out.push('.tran '+q(s.tran.t/200)+' '+q(s.tran.t)+' UIC');
 out.push('.end');
 return out.join('\n')+'\n';
}
// C program that solves the same circuit at run time (modified nodal analysis, Gauss elimination) and prints node
// voltages and the current of every source. A closed switch joins its nodes, an open one is left out, as in solve().
// An inductor is a 0 V source listed after the voltage sources (so its current is I(Vk) with the next k), a capacitor is
// left out (open), a current source adds its current to the right-hand side.
function cProgram(s){
 const ids=s.parts.flatMap((_,i)=>[i*2,i*2+1]);
 const root=k=>ids[k]===k?k:(ids[k]=root(ids[k]));
 for(const [a,b] of s.wires)ids[root(a)]=root(b);
 s.parts.forEach((o,i)=>{if(o.type==='S'&&o.n)ids[root(2*i)]=root(2*i+1);});
 const names=new Map([[root(0),0]]);
 const node=k=>{const r=root(k);if(!names.has(r))names.set(r,names.size);return names.get(r);};
 const res=[],src=[],coil=[],cur=[],value=n=>String(Number(Number(n).toPrecision(12)));
 for(const [i,o] of s.parts.entries()){
   if(o.type==='C')continue;
   const a=node(2*i),b=node(2*i+1);
   if(o.type==='V')src.push('{'+b+', '+a+', '+value(o.n)+'}');
   else if(o.type==='H'&&a!==b)coil.push('{'+b+', '+a+', 0}');
   else if(o.type==='A'&&a!==b)cur.push('{'+a+', '+b+', '+value(o.n)+'}');
   else if(o.type==='R'||o.type==='L')res.push('{'+a+', '+b+', '+value(o.n)+'}');
 }
 src.push(...coil);
 return ['#include <stdio.h>','#include <math.h>','',
  '#define NODES '+names.size+'   /* node 0 is ground, the minus of the first source */','#define RES '+res.length,'#define SRC '+src.length,'#define SIZE (NODES - 1 + SRC)','',
  '/* {node a, node b, resistance in ohm}; a lamp is a constant resistance */','static const double R[][3] = {'+(res.join(', ')||'{0, 0, 1}')+'};',
  '/* {positive node, negative node, voltage in V} */','static const double V[][3] = {'+src.join(', ')+'};',...(cur.length?['/* {node a, node b, current in A}: the current flows through the source from a to b */','#define CUR '+cur.length,'static const double I[][3] = {'+cur.join(', ')+'};']:[]),'',
  'int main(void) {','    double A[SIZE][SIZE + 1] = {{0}};',
  '    for (int k = 0; k < RES; k++) {','        int a = (int)R[k][0], b = (int)R[k][1];','        double g = 1.0 / R[k][2];',
  '        if (a) { A[a - 1][a - 1] += g; if (b) A[a - 1][b - 1] -= g; }','        if (b) { A[b - 1][b - 1] += g; if (a) A[b - 1][a - 1] -= g; }','    }',
  '    for (int k = 0; k < SRC; k++) {','        int p = (int)V[k][0], n = (int)V[k][1], row = NODES - 1 + k;',
  '        if (p) { A[p - 1][row] += 1; A[row][p - 1] += 1; }','        if (n) { A[n - 1][row] -= 1; A[row][n - 1] -= 1; }','        A[row][SIZE] = V[k][2];','    }',...(cur.length?['    for (int k = 0; k < CUR; k++) {','        int a = (int)I[k][0], b = (int)I[k][1];','        if (a) A[a - 1][SIZE] -= I[k][2];','        if (b) A[b - 1][SIZE] += I[k][2];','    }']:[]),
  '    for (int c = 0; c < SIZE; c++) {','        int best = c;','        for (int r = c + 1; r < SIZE; r++) if (fabs(A[r][c]) > fabs(A[best][c])) best = r;',
  '        if (fabs(A[best][c]) < 1e-12) { printf("The circuit has no unique solution.\\n"); return 1; }',
  '        for (int j = 0; j <= SIZE; j++) { double t = A[c][j]; A[c][j] = A[best][j]; A[best][j] = t; }',
  '        for (int r = 0; r < SIZE; r++) {','            if (r == c) continue;','            double f = A[r][c] / A[c][c];','            for (int j = c; j <= SIZE; j++) A[r][j] -= f * A[c][j];','        }','    }',
  '    for (int i = 0; i < NODES - 1; i++) printf("U(N%d) = %.6f V\\n", i + 1, A[i][SIZE] / A[i][i]);',
  '    for (int k = 0; k < SRC; k++) printf("I(V%d) = %.6f A\\n", k + 1, -A[NODES - 1 + k][SIZE] / A[NODES - 1 + k][NODES - 1 + k]);',
  '    return 0;','}',''].join('\n');
}
const viewDC=new WeakMap();
function pin(s,k){
 const o=s.parts[k>>1],h=k%2?36:-36;
 return [o.x+[h,0,-h,0][o.r],o.y+[0,h,0,-h][o.r]];
}
function wire(s,[i,j]){
 const a=pin(s,i),b=pin(s,j),v=s.parts[i>>1].r%2;
 if(v===s.parts[j>>1].r%2){
   if(v){
     const out=a[1]>s.parts[i>>1].y&&b[1]>s.parts[j>>1].y,y=out?Math.min(310,Math.max(a[1],b[1])+54):(a[1]+b[1])/2;
     return [a,[a[0],y],[b[0],y],b];
   }
   const x=(a[0]+b[0])/2;return [a,[x,a[1]],[x,b[1]],b];
 }
 return [a,v?[a[0],b[1]]:[b[0],a[1]],b];
}
// Natpisi elemenata: mjesto se bira tako da natpis ne prekrije simbol, drugi natpis ni, ako se može, vodič. Prvo je uobičajeno mjesto
// (iznad ili ispod vodoravnog, desno od okomitog elementa), zatim druga strana i oblik u dva retka. Isto pravilo koristi i crtež uz AI alat.
const LABEL_FONT='500 14px DM, sans-serif';
let ruler=null;
function labelWidth(text,c){
 if(!c?.measureText){ruler??=typeof document==='undefined'?false:document.createElement('canvas').getContext('2d');c=ruler;if(!c)return text.length*8;}
 const font=c.font;c.font=LABEL_FONT;const w=c.measureText(text).width;c.font=font;return w;
}
function labelTexts(parts){
 const seq={};
 return parts.map(({type,n})=>[type+(seq[type]=(seq[type]||0)+1),type==='V'?fmt(n)+' V':type==='S'?(n?'Uklj.':'Isklj.'):quantity(n,spec[type][3])]);
}
// Simbol s priključcima (±36, točka polumjera 6); okomito na os ne seže dalje od 21.
const symbolBox=o=>o.r%2?[o.x-21,o.y-42,o.x+21,o.y+42]:[o.x-42,o.y-21,o.x+42,o.y+21];
const meet=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
// Vraća po elementu {rows:[[tekst,x,y]], align, box, hits}; hits je broj preklapanja sa simbolima, natpisima i rubom crteža.
function placeLabels(parts,routes=[],c){
 const symbols=parts.map(symbolBox),lines=[];
 for(const pts of routes)for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k];if(a[0]!==b[0]||a[1]!==b[1])lines.push([Math.min(a[0],b[0])-1,Math.min(a[1],b[1])-1,Math.max(a[0],b[0])+1,Math.max(a[1],b[1])+1]);}
 const options=labelTexts(parts).map(([code,value],i)=>{
   const o=parts[i],one=[code+'   '+value],out=[];
   for(const rows of [one,[code,value]]){
     const w=Math.max(...rows.map(t=>labelWidth(t,c))),two=rows.length>1;
     if(o.r%2){
       for(const side of o.x>535?[-1,1]:[1,-1]){
         const x=o.x+side*(two?27:30);
         for(const dy of [0,-22,22]){
           const ys=two?[o.y+dy-8,o.y+dy+8]:[o.y+dy];
           out.push({rows:rows.map((t,k)=>[t,x,ys[k]]),align:side>0?'left':'right',box:[side>0?x:x-w,ys[0]-8,side>0?x+w:x,ys.at(-1)+8]});
         }
       }
     }else{
       for(const shift of [0,-28,28])for(const below of o.y<88?[true,false]:[false,true]){
         const ys=two?(below?[o.y+31,o.y+47]:[o.y-47,o.y-31]):[o.y+(below?35:-32)],x=clamp(o.x+shift,w/2+2,598-w/2);
         out.push({rows:rows.map((t,k)=>[t,x,ys[k]]),align:'center',box:[x-w/2,ys[0]-8,x+w/2,ys.at(-1)+8]});
       }
     }
   }
   return out;
 });
 const chosen=[];
 const rate=(q,i)=>{
   const b=q.box;// Odrezan natpis gori je od preklopljenog.
   let hits=b[0]<0||b[2]>600||b[1]<36||b[3]>318?3:0;
   for(const s of symbols)if(meet(b,s))hits++;
   for(const [j,p] of chosen.entries())if(j!==i&&p&&meet(b,p.box))hits++;
   return {...q,hits,score:hits*100+lines.filter(l=>meet(b,l)).length};
 };
 // Drugi prolaz: raniji natpis smije se maknuti kad vidi gdje su kasniji.
 for(let pass=0;pass<2;pass++)for(const [i,list] of options.entries()){
   let best=null;for(const q of list){const r=rate(q,i);if(!best||r.score<best.score)best=r;if(!r.score)break;}
   chosen[i]=best;
 }
 return chosen.map((q,i)=>rate(q,i));
}
function paintDC(c,s){
 c.save();const {rect,dot,label,path}=brush(c),res=s.ac?solveAC(s,s.ac.f):solve(s),v=viewDC.get(s)||{};
 for(let y=42;y<=308;y+=16)for(let x=14;x<598;x+=16)dot(x,y,1,'#2a343c');
 const top=Math.max(...s.parts.filter(o=>o.type==='V').map(o=>o.n)),color=k=>res.short?coral:res.volts[k]==null?'#76808a':res.volts[k]<1e-8?blue:res.volts[k]>top-1e-8&&!s.ac?gold:mint;
 s.wires.forEach((w,i)=>{const a=wire(s,w);path(a,bg,6);path(a,i===v.wire?coral:color(w[0]),i===v.wire?4:2.5);});
 for(const [i,o] of s.parts.entries()){
   const {x,y,r,type,n}=o,active=i===s.selected&&v.wire==null;
   c.save();c.translate(x,y);c.rotate(r*Math.PI/2);
   if(active)rect(-32,-26,64,52,'#344242',10);
   path([[-36,0],[-20,0]],paper);path([[20,0],[36,0]],paper);
   if(type==='V'){
     dot(0,0,21,paper);dot(0,0,19,bg);path([[6,0],[14,0]],gold);path([[10,-4],[10,4]],gold);path([[-14,0],[-6,0]],blue);
   }else if(type==='L'){
     const p=res.readings[i]?.p||0;
     if(p>.0001){
       const g=c.createRadialGradient(0,0,2,0,0,45);
       g.addColorStop(0,'rgba(250,198,97,'+Math.min(.9,.2+Math.sqrt(p)*1.8)+')');g.addColorStop(1,'rgba(250,198,97,0)');dot(0,0,45,g);
     }
     c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.strokeStyle=p>.0001?gold:paper;c.lineWidth=2;c.stroke();
     path([[-13,-13],[13,13]],paper);path([[13,-13],[-13,13]],paper);
   }else if(type==='A'){
     dot(0,0,21,paper);dot(0,0,19,bg);path([[-12,0],[11,0]],gold);path([[4,-5],[11,0],[4,5]],gold);
   }else if(type==='C'){
     path([[-20,0],[-4,0]],paper);path([[4,0],[20,0]],paper);path([[-4,-13],[-4,13]],paper,3);path([[4,-13],[4,13]],paper,3);
   }else if(type==='H'){
     c.beginPath();for(const k of [-12,0,12])c.arc(k,0,6,Math.PI,0);c.strokeStyle=paper;c.lineWidth=2;c.stroke();
   }else if(type==='S'){
     dot(-20,0,4,paper);dot(20,0,4,paper);path([[-20,0],n?[20,0]:[13,-19]],paper,3);
   }else{rect(-21,-10,42,20,paper,3);rect(-19,-8,38,16,bg,2);}
   c.restore();

 }
 for(const [i,q] of placeLabels(s.parts,s.wires.map(w=>wire(s,w)),c).entries()){
   const active=i===s.selected&&v.wire==null;
   for(const [text,x,y] of q.rows)label(text,x,y,14,active?mint:paper,q.align,600);
 }
 for(let k=0;k<s.parts.length*2;k++){
   const [x,y]=pin(s,k);if(k===v.start)dot(x,y,13,'#ecce8d55');
   dot(x,y,6,color(k));dot(x,y,3.8,k===v.start?paper:bg);
 }
 rect(0,0,600,36,'#1b232a');label((s.ac?'AC   /   '+quantity(s.ac.f,'Hz')+'   /   ':'DC   /   ')+(s.parts.filter(o=>o.type==='V').length>1?s.parts.filter(o=>o.type==='V').length+' izvora':fmt(s.parts[0].n)+' V'),16,19,15,gold);
 label(res.short?'Kratki spoj':res.current===0?'Otvoren krug':'Zatvoren krug',584,19,15,res.short?coral:mint,'right');
 rect(0,318,600,42,'#1b232a');
 const read=res.readings[s.selected];
 label('Izvor   '+quantity(res.current,'A'),16,340,15,gold,'left',s.ac?170:590);
 label('U   '+quantity(read?.u,'V')+(s.ac&&read?.phU!=null?'  ∠ '+fmt(read.phU)+'°':''),s.ac?190:222,340,15,mint,'left',s.ac?240:590);
 label('P   '+quantity(read?.p,'W'),584,340,15,blue,'right');c.restore();
}
function mountDC({state:s,canvas,panel,tools,point,commit,paint,report}){
 canvas.style.touchAction="none";
 const v={start:null,wire:null};viewDC.set(s,v);
 let drag=null;
 const ports=()=>Array.from({length:2*s.parts.length},(_,i)=>i);
 const reset=()=>{v.start=null;v.wire=null;};
 const record=msg=>{reset();commit(msg);refresh();};
 function add(type){
   if(s.parts.length>=28)return report('Na ploči ima mjesta za 28 elemenata.');
   const o={type,x:300,y:150,r:0,n:type==='S'?0:spec[type][4]};
   outer:for(const y of [170,242,80,132,285])for(const x of [190,288,420,72,525]){
     if(!s.parts.some(a=>Math.abs(a.x-x)<82&&Math.abs(a.y-y)<68)){o.x=x;o.y=y;break outer;}
   }
   s.parts.push(o);s.selected=s.parts.length-1;record('Dodano · '+names[type]);
 }
 for(const type of ['V','A','R','L','C','H','S'])button(tools,'+ '+names[type],()=>add(type));
 button(tools,'SPICE',()=>{if(!Broj13.refused(panel,report))Studiji.exportState('circuit-spice',s);});
 button(tools,'Primjer u C-u',()=>{if(!Broj13.refused(panel,report))Studiji.exportState('circuit',s);});
 const desc=el('small','',panel),guide=()=>{desc.textContent=v.start!=null?'Odaberi drugi priključak. Ponovni dodir prvoga prekida spajanje.':'Pomakni element prstom. Za vodič dodirni dva priključka. Dodirni vod za brisanje.';};
 const edit=el('div','',panel,'sigEdit10');
 const meter=el('div','',panel,'sigRead10');
 const NS='http://www.w3.org/2000/svg',bode=document.createElementNS(NS,'svg');
 bode.setAttribute('viewBox','0 0 300 140');bode.setAttribute('role','img');bode.setAttribute('aria-label','Frekvencijski odziv, amplituda u dB');
 bode.style.cssText='width:100%;height:auto;background:'+bg+';border-radius:8px';panel.appendChild(bode);
 function drawBode(){
   bode.replaceChildren();bode.style.display=s.ac?'':'none';if(!s.ac)return;
   const add=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!==undefined)e.textContent=text;bode.appendChild(e);};
   const [lo,hi]=sweepRange(s.ac.f),data=sweepAC(s,s.selected,lo,hi,80),db=data.map(d=>d.mag?20*Math.log10(Math.max(d.mag,1e-12)):null),ok=db.filter(x=>x!==null);
   const label=(x,y,txt,anchor)=>add('text',{x,y,fill:muted,'font-size':11,'text-anchor':anchor},txt);
   if(!ok.length){label(10,70,'Nema odziva za odabrani element.','start');return;}
   const top=Math.ceil(Math.max(...ok)/10)*10+10,low=Math.min(Math.floor(Math.min(...ok)/10)*10,top-30),X=f=>38+(Math.log10(f/lo)/Math.log10(hi/lo))*250,Y=d=>10+(top-d)/(top-low)*100;
   for(let d=top;d>=low;d-=10){add('line',{x1:38,x2:288,y1:Y(d),y2:Y(d),stroke:'#2a343c'});label(34,Y(d)+4,d,'end');}
   label(38,128,quantity(lo,'Hz'),'start');label(288,128,quantity(hi,'Hz'),'end');label(163,138,'|U| u dB (1 V = 0 dB)','middle');
   add('line',{x1:X(s.ac.f),x2:X(s.ac.f),y1:10,y2:110,stroke:blue});
   const pts=data.flatMap((d,k)=>db[k]===null?[]:[X(d.f).toFixed(1)+','+Y(clamp(db[k],low,top)).toFixed(1)]);
   add('polyline',{points:pts.join(' '),fill:'none',stroke:mint,'stroke-width':2});
 }
 const tranBox=document.createElementNS(NS,'svg'),tranText=el('small','',panel);
 tranBox.setAttribute('viewBox','0 0 300 250');tranBox.setAttribute('role','img');tranBox.style.cssText='width:100%;height:auto;background:'+bg+';border-radius:8px';panel.insertBefore(tranBox,tranText);
 // Prijelazna pojava odabranog elementa: napon i struja kroz vrijeme, dva grafa s označenim osima i tekstualni opis.
 function drawTran(){
   tranBox.replaceChildren();tranBox.style.display=tranText.style.display=s.tran?'':'none';if(!s.tran)return;
   const add=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!==undefined)e.textContent=text;tranBox.appendChild(e);};
   const label=(x,y,txt,anchor)=>add('text',{x,y,fill:muted,'font-size':11,'text-anchor':anchor},txt);
   const r=solveTransient(s,{tEnd:s.tran.t,steps:400,only:s.selected});
   if(r.error){label(10,70,r.error,'start');tranText.textContent=r.error;tranBox.setAttribute('aria-label',r.error);return;}
   const d=r.readings[s.selected],name=names[s.parts[s.selected].type],T=s.tran.t,notes=[];
   [['Napon','V',d.u,mint,10],['Struja','A',d.i,gold,135]].forEach(([title,unit,y,color,top])=>{
     const key=unit==='V'?'u':'i',ok=y.filter(x=>x!==null),hi=d.peak[key+'Max'],lo=d.peak[key+'Min'],span=hi-lo||1;
     const X=k=>66+k/(y.length-1)*220,Y=v=>top+95-(v-lo)/span*85;
     add('line',{x1:66,x2:286,y1:Y(0),y2:Y(0),stroke:'#2a343c'});add('line',{x1:66,x2:66,y1:top+10,y2:top+95,stroke:'#2a343c'});
     label(62,top+14,quantity(hi,unit),'end');label(62,top+95,quantity(lo,unit),'end');
     label(66,top+108,'0 s','start');label(286,top+108,quantity(T,'s'),'end');label(176,top+108,title+' ('+unit+') kroz vrijeme','middle');
     // Gdje se unutar uzorka vrijednost mijenja više od piksela, crtaju se obje krajnje vrijednosti.
     const low=d[key+'Lo'],high=d[key+'Hi'],points=y.flatMap((v,k)=>v===null?[]:(Y(low[k])-Y(high[k])>(r.swept[k]?.5:3)?[low[k],high[k]]:[v]).map(q=>X(k).toFixed(1)+','+Y(q).toFixed(1)));
     if(ok.length)add('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round'});
     const end=Math.abs(y[y.length-1])<1e-6*span?0:y[y.length-1]; /* ostatak zaokruživanja */notes.push(title.toLowerCase()+' u vremenu 0 do '+quantity(T,'s')+': najveći '+quantity(hi,unit)+', najmanji '+quantity(lo,unit)+', na kraju '+quantity(end,unit));
   });
   const text=[name+', prijelazna pojava od uključenja izvora: '+notes.join('; ')+'.',...r.notes].join(' ');
   tranBox.setAttribute('aria-label',text);tranText.textContent=text;
 }
 function refresh(){
   edit.replaceChildren();
   const i=s.selected,o=s.parts[i],res=s.ac?solveAC(s,s.ac.f):solve(s),r=res.readings[i];
   guide();
   meter.textContent=res.short?'Kratki spoj izvora. Ukloni vod ili otvori sklopku.':(o.type!=='V'?'Struja prvog izvora   '+quantity(res.current,'A')+'\n':'')+names[o.type]+'   ·   '+quantity(r.u,'V')+(s.ac&&r.u!==null?' ∠'+fmt(r.phU)+'°':'')+'   '+quantity(r.amp,'A')+(s.ac?' ∠'+fmt(r.phI)+'°':'')+'   '+quantity(r.p,'W')+(r.u===null?'\nPotencijal je neodređen.':'');
   drawBode();drawTran();
   const mode=row(edit);
   button(mode,s.ac?'Analiza: AC (prijeđi na DC)':'Analiza: DC (prijeđi na AC)',()=>{if(s.ac)delete s.ac;else s.ac={f:1000};record(s.ac?'Analiza AC':'Analiza DC');});
   button(mode,s.tran?'Prijelazna pojava: uključena':'Prijelazna pojava: isključena',()=>{if(s.tran)delete s.tran;else s.tran={t:.01};record(s.tran?'Prijelazna pojava uključena':'Prijelazna pojava isključena');});
   if(s.tran)number(edit,'Trajanje u s',s.tran.t,TRAN_MIN,TRAN_MAX,v=>{s.tran.t=v;record('Promijenjeno trajanje');});
   if(s.ac)number(edit,'Frekvencija u Hz',s.ac.f,AC_MIN,AC_MAX,f=>{s.ac.f=f;record('Promijenjena frekvencija');});
   if(v.wire!=null){
     el('strong','Vodič '+(v.wire+1),edit);
     button(edit,'Ukloni vodič',()=>{s.wires.splice(v.wire,1);record('Uklonjen vodič');});return;
   }
   el('strong',names[o.type]+' · '+o.type+s.parts.slice(0,i+1).filter(p=>p.type===o.type).length,edit);
   if(o.type==='S')button(edit,o.n?'Otvori sklopku':'Zatvori sklopku',()=>{o.n=1-o.n;record(o.n?'Zatvorena sklopka':'Otvorena sklopka');});
   else number(edit,spec[o.type][0],o.n,spec[o.type][1],spec[o.type][2],n=>{o.n=n;record('Promijenjeno · '+names[o.type]);});
   if(s.ac&&(o.type==='V'||o.type==='A'))number(edit,'Faza u °',o.ph||0,-180,180,n=>{o.ph=n;record('Promijenjena faza');});
   const tools=row(edit);
   button(tools,'Zakreni 90°',()=>{o.r=(o.r+1)%4;record('Zakretanje');});
   if(i)button(tools,'Ukloni',()=>{
     s.parts.splice(i,1);s.wires=s.wires.filter(a=>a.every(p=>(p>>1)!==i)).map(a=>a.map(p=>p>i*2?p-2:p));
     s.selected=0;record('Uklonjen element');
   });
 }
 canvas.onpointerdown=e=>{
   // The board has no view to move, so a finger works here after a pen too; only a palm is refused.
   if(drag||e.button!==0||Ink.input.role(e)==='ignore')return;
   const [x,y]=point(e),was={...v,selected:s.selected};
   const closest=ports().map(k=>{const [a,b]=pin(s,k);return [Math.hypot(a-x,b-y),k];}).sort((a,b)=>a[0]-b[0])[0];
   if(closest[0]<16){
     const k=closest[1],j=v.start;v.wire=null;
     if(j==null)v.start=k;
     else if(k===j)reset();
     else if(s.wires.some(p=>p.includes(j)&&p.includes(k))||s.wires.length>=128){reset();report('Spoj već postoji ili je ploča popunjena.');}
     else{s.wires.push([j,k]);record('Novi vodič');return;}
   }else{
     reset();
     const index=s.parts.findLastIndex(o=>Math.abs(x-o.x)<=26&&Math.abs(y-o.y)<=26);
     if(index>=0){
       const obj=s.parts[index];s.selected=index;
       drag={obj,x,y,X:obj.x,Y:obj.y,id:e.pointerId};
       canvas.setPointerCapture(e.pointerId);
     }else{
       const i=s.wires.findLastIndex(w=>wire(s,w).some(([a,b],k,arr)=>{
         if(k===0)return false;const [p,q]=arr[k-1];
         return Math.hypot(x-clamp(x,Math.min(a,p),Math.max(a,p)),y-clamp(y,Math.min(b,q),Math.max(b,q)))<10;
       }));
       if(i!==-1)v.wire=i;
     }
   }
   const held=drag;
   Ink.input.hold(e,pen=>{
     drag=null;if(!pen)return;
     if(held)Object.assign(held.obj,{x:held.X,y:held.Y});
     v.start=was.start;guide();
     // The panel shows what the hand selected; a pen that presses the panel means exactly that.
     if(pen.target===canvas){v.wire=was.wire;s.selected=was.selected;refresh();}paint();
   });
   refresh();paint();
 };
 canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;const [x,y]=point(e),a=drag;
   a.obj.x=clamp(Math.round(a.X+x-a.x),42,558);a.obj.y=clamp(Math.round(a.Y+y-a.y),60,296);paint();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return;
   const a=drag;drag=null;
   if(a.X!==a.obj.x||a.Y!==a.obj.y)record('Pomak · '+names[a.obj.type]);
 };
 refresh();paint();
 return ()=>{canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;};
}
const instruments=['Klavir','Flauta','Orgulje','Sintetizator','Gitara','Bas'],inks=[mint,gold,blue,'#d4adff','#f0a678','#9fd36b'];
const keys=Array.from({length:25},(_,i)=>i),white=keys.filter(i=>![1,3,6,8,10].includes(i%12)),black=keys.filter(i=>!white.includes(i));
const position=p=>white.filter(n=>n<p).length*38+15;
const letters='asdfghjkl';
const music=()=>{
 const notes=[];
 [[0,4,7],[5,9,12],[2,5,9],[0,4,7]].forEach((a,i)=>a.forEach(k=>notes.push([i*4,k,3.8,2])));
 [12,16,19,23,21,19,17,14,17,21,17,14,12,16,19,12].forEach((p,i)=>notes.push([i,p,i===15?.98:.78,0]));
 return {bpm:98,instrument:0,notes};
};
const validMusic=s=>!!s&&inRange(s.bpm,30,240)&&int(s.instrument,0,5)&&Array.isArray(s.notes)&&s.notes.length<=1024&&s.notes.every(v=>Array.isArray(v)&&v.length===4&&inRange(v[0],0,1024)&&int(v[1],0,24)&&inRange(v[2],.01,1024-v[0])&&int(v[3],0,5));
const lengthOf=s=>Math.max(0,...s.notes.map(a=>a[0]+a[2]));
const live=new WeakMap();
function paintMusic(c,s){
 c.save();const {rect,label}=brush(c),v=live.get(s)||{},pos=v.time||0;
 const down=new Map(v.down?[...v.down.values()].map(n=>[n.p,n.i]):[]);
 const length=Math.max(16,Math.ceil(Math.max(lengthOf(s),pos)/4)*4),k=530/length;
 label(v.record?'●  Snimanje':instruments[s.instrument],16,22,17,v.record?coral:inks[s.instrument]);
 label(s.bpm+' BPM   /   4⁄4',582,22,15,muted,'right');
 rect(55,44,530,162,'#1b242e',5);
 for(let i=0;i<length;i+=length<=32?1:4*Math.ceil(length/64)){
   const x=55+i*k;
   rect(x,44,1,162,i%4?'#26303b':'#414854');
   if(i%4===0)label(String(i/4+1),x+5,57,12,muted);
 }
 const top=p=>196-p*5.45;
 for(let i=0;i<25;i++){
   if(i%12===0)label('C'+(4+i/12),16,top(i)+2,12,muted);
   rect(55,top(i)+5,530,.65,i%12?'#242e39':'#455360');
 }
 for(const [t,p,d,h] of s.notes){
   rect(55+k*t,top(p),Math.max(2,k*d-1.6),5,inks[h],2);
   if(v.play&&pos>=t&&pos<t+d)down.set(p,h);
 }
 if(v.play||v.record||pos>0){
   const x=55+k*pos;rect(x,44,2,162,v.record?coral:paper);
 }
 for(const [i,p] of white.entries()){
   const x=position(p);
   rect(x,222,36,124,down.has(p)?inks[down.get(p)]:'#f1efe9',5);
   label(letters[i]?.toUpperCase()||['C','D','E','F','G','A','H'][i%7]+(4+Math.floor(i/7)),x+18,327,14,'#404750','center');
 }
 for(const p of black){
   const x=position(p)-13;rect(x,222,24,76,'#0e1114',4);
   rect(x+2,222,20,71,down.has(p)?inks[down.get(p)]:'#232a30',3);
 }
 c.restore();
}
// Poravnanje nota na mrežu (u dobama): početak se zaokružuje, trajanje je barem jedna mrežna jedinica.
function quantize(notes,grid){
 if(!(grid>0))return notes.map(n=>n.slice());
 return notes.map(([t,p,d,i])=>{
   const a=Math.min(1023.5,Math.round(t/grid)*grid),len=Math.max(grid,Math.round(d/grid)*grid);
   return [a,p,Math.min(len,1024-a),i];
 }).sort((x,y)=>x[0]-y[0]);
}
// Čista funkcija kašnjenja: početak u dobama pomaknut unatrag za kašnjenje (s), ne manje od najranije doba.
function compensate(elapsed,lagSeconds,bpm,floor=0){return Math.max(floor,floor+(elapsed-lagSeconds)*bpm/60);}
const midiPrograms=[0,73,19,88,24,33];
// Uvoz standardne MIDI datoteke (format 0 i 1, PPQ). Note se slažu u raspon od dvije oktave (C4 do C6).
function parseMidi(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(b.length<22||b.length>2e6)throw Error('midi');
 const u32=i=>((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0,u16=i=>(b[i]<<8)|b[i+1];
 const tag=i=>String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]);
 if(tag(0)!=='MThd'||u32(4)<6)throw Error('midi');
 const division=u16(12),tracks=u16(10),sharedPrograms=u16(8)===1;
 if(division&0x8000||!division)throw Error('ppq');
 let at=8+u32(4),tempo=500000,tempoSet=false;const notes=[],programs=Array.from({length:16},()=>[]);
 for(let tr=0;tr<tracks&&at+8<=b.length;tr++){
   const end=Math.min(b.length,at+8+u32(at+4));
   if(tag(at)!=='MTrk'){at=end;continue;}
   let i=at+8,tick=0,status=0;const open=new Map(),trackPrograms=new Uint8Array(16);
   const vlq=()=>{let v=0;for(let k=0;k<4;k++){const c=b[i++];if(c===undefined)throw Error('midi');v=(v<<7)|(c&127);if(!(c&128))break;}return v;};
   while(i<end){
     tick+=vlq();let s=b[i];
     if(s===0xff){
       const type=b[i+1];i+=2;const len=vlq();
       if(type===0x51&&len===3&&!tempoSet){tempo=(b[i]<<16)|(b[i+1]<<8)|b[i+2];tempoSet=true;}
       i+=len;if(type===0x2f)break;continue;
     }
     if(s===0xf0||s===0xf7){i++;i+=vlq();continue;}
     if(s&128){status=s;i++;}else s=status;
     const kind=status>>4,ch=status&15,a=b[i];
     if(kind===0xc){
       if(sharedPrograms)programs[ch].push([tick,i,a]);else trackPrograms[ch]=a;
       i+=1;continue;
     }
     if(kind===0xd){i+=1;continue;}
     const c=b[i+1];i+=2;
     const id=ch*128+a;
     if(kind===9&&c>0){if(!open.has(id))open.set(id,[tick,sharedPrograms?i:Math.max(0,midiPrograms.indexOf(trackPrograms[ch]))]);}
     else if(kind===8||kind===9){
       const from=open.get(id);
       if(from!==undefined&&ch!==9){const [start,programOrOffset]=from;notes.push([start,a,Math.max(.05,(tick-start)/division),ch,programOrOffset]);}
       open.delete(id);
     }
   }
   at=end;
 }
 // Format 1 tracks play together; exact tick ties follow file order.
 for(const channel of programs)channel.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const instrumentAt=(ch,tick,order)=>{
   const list=programs[ch];let lo=0,hi=list.length;
   while(lo<hi){
     const mid=(lo+hi)>>1,[t,pos]=list[mid];
     if(t<tick||(t===tick&&pos<order))lo=mid+1;else hi=mid;
   }
   return lo?Math.max(0,midiPrograms.indexOf(list[lo-1][2])):0;
 };
 notes.sort((x,y)=>x[0]-y[0]);
 const fold=p=>{while(p<60)p+=12;while(p>84)p-=12;return p-60;};
 const out=notes.filter(n=>n[0]<1023*division).slice(0,1024).map(([tick,p,d,ch,programOrOffset])=>{
   const t=tick/division;
   return [Math.round(t*1000)/1000,fold(p),Math.round(Math.min(d,1024-t)*1000)/1000,sharedPrograms?instrumentAt(ch,tick,programOrOffset):programOrOffset];
 });
 return {bpm:clamp(Math.round(6e7/tempo),30,240),notes:out};
}
function toMidi(s){
 const bytes=str=>Array.from(str,x=>x.charCodeAt(0));
 const events=[];
 const q=Math.round(6e7/s.bpm),track=[0,255,81,3,q>>16,q>>8&255,q&255];
 midiPrograms.forEach((program,i)=>track.push(0,192+i,program));
 for(const [t,p,d,i] of s.notes){
   events.push([Math.round(t*480),1,i,p+60],[Math.round((t+d)*480),0,i,p+60]);
 }
 let prior=0;const counts=new Map();
 for(const [tick,on,channel,n] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
   const id=128*channel+n,count=(counts.get(id)||0)+(on?1:-1);counts.set(id,count);
   if(on&&count>1||!on&&count>0)continue;
   let dt=tick-prior;const a=[dt&127];while(dt>>=7)a.unshift(128|(dt&127));prior=tick;
   track.push(...a,(on?144:128)+channel,n,on?84:0);
 }
 track.push(0,255,47,0);
 return Uint8Array.from([...bytes('MThd'),0,0,0,6,0,0,0,1,1,224,...bytes('MTrk'),track.length>>>24,track.length>>>16&255,track.length>>>8&255,track.length&255,...track]);
}
function mountMusic({state:s,canvas,panel,tools,point,commit,paint,report}){
 canvas.style.touchAction="none";
 const v={down:new Map(),time:0,record:false,play:false};live.set(s,v);
 let audio,node,start,offset=0,raf=0,sequence=[],pos=0;
 const sec=()=>60/s.bpm,now=()=>performance.now()/1000;
 const active=new Set(),pending=[];
 let nextTick=0,grid=0,latency=Number(localStorage.getItem('studio13.latencija'))||0;
 const grids=[['Bez poravnanja',0],['Šesnaestinka',.25],['Osminka',.5],['Četvrtina',1]];
 function init(){
   try{
     if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();node=audio.createDynamicsCompressor();node.connect(audio.destination);}
     if(audio.state==='suspended')audio.resume().catch(()=>report('Preglednik nije dopustio zvuk.'));
   }catch{report('Zvuk nije dostupan. Snimanje nota i MIDI rade bez zvuka.');}
 }
 function voice(p,i,duration=0,delay=0){
   if(!audio||!node||active.size>=72)return ()=>{};
   const at=audio.currentTime+delay;
   const amp=audio.createGain(),o=audio.createOscillator();
   o.type=['triangle','sine','square','sawtooth','sawtooth','triangle'][i];
   const freq=440*2**((p+60-69)/12)/(i===5?4:1);o.frequency.value=freq;
   const vol=[.14,.12,.038,.045,.05,.2][i],attack=[.008,.055,.014,.086,.004,.01][i];
   amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(vol,at+attack);
   // Klavir, gitara i bas jenjaju kao trzani ili udareni zvuk, ostali drže razinu.
   amp.gain.setTargetAtTime([.0001,.63*vol,.63*vol,.63*vol,.0001,.05*vol][i],at+attack,[.41,.14,.14,.14,.55,.9][i]);
   // Dodatni sloj: svjetliji prizvuk za klavir, oktava iznad za orgulje, nisko propusni filter za gitaru.
   const extra=[];let head=amp;
   if(i===0||i===2){const h=audio.createOscillator(),g=audio.createGain();h.type='sine';h.frequency.value=freq*2;g.gain.value=i===0?.35:.5;h.connect(g);g.connect(amp);h.start(at);extra.push(h,g);}
   if(i===4){const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(3200,at);f.frequency.exponentialRampToValueAtTime(700,at+.5);f.connect(amp);head=f;extra.push(f);}
   o.connect(head);amp.connect(node);o.start(at);
   const release=(end=audio.currentTime)=>{
     amp.gain.cancelScheduledValues(end);amp.gain.setTargetAtTime(.0001,end,.023);o.stop(end+.14);
     for(const x of extra)if(x.stop)x.stop(end+.14);
   };
   active.add(release);o.onended=()=>{active.delete(release);o.disconnect();amp.disconnect();for(const x of extra)x.disconnect();};
   if(duration)release(at+duration);
   return release;
 }
// Ukupno kašnjenje u sekundama: ručna postavka plus kašnjenje izlaza koje javlja preglednik (kad postoji).
 function lag(){
   const a=audio?(Number(audio.outputLatency)||0)+(Number(audio.baseLatency)||0):0;
   return latency/1000+clamp(a,0,.5);
 }
function click(delay,accent){
   if(!audio||!node)return;
   const at=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
   o.frequency.value=accent?1600:1100;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(accent?.16:.09,at+.002);g.gain.exponentialRampToValueAtTime(.0001,at+.05);
   o.connect(g);g.connect(node);o.start(at);o.stop(at+.06);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 function take(){
   if(!pending.length)return;
   s.notes.push(...quantize(pending,grid));s.notes.sort((a,b)=>a[0]-b[0]);
   const n=pending.length;pending.length=0;
   commit('Izvedba · '+n+' nota');
 }
 function up(id,store=true){
   const key=v.down.get(id);if(!key)return;
   key.release();v.down.delete(id);
   if(key.t!=null){
     const d=Math.min(1024-key.t,Math.max(.06,(now()-key.on)/sec()));
     pending.push([key.t,key.p,d,key.i]);
     if(store&&!v.down.size)take();
   }
   paint();
 }
 function down(id,p){
   if(!int(p,0,24)||v.down.has(id))return;
   init();const on=now(),i=s.instrument;
   if(v.record&&start==null)start=on;
   const beat=compensate(on-start,lag(),s.bpm,offset);
   const t=v.record&&beat<=1023.9&&s.notes.length+pending.length+v.down.size<1024?beat:null;
   if(v.record&&t===null)report('Dostignuta je granica snimke. Zaustavi i preuzmi MIDI.');
   v.down.set(id,{p,i,on,t,release:voice(p,i)});paint();
 }
 function stop(save=true){
   for(const id of v.down.keys())up(id,false);
   for(const release of active)release();
   cancelAnimationFrame(raf);v.record=v.play=false;v.time=0;start=null;
   if(pending.length){
     if(save)take();
     pending.length=0;
   }
   refresh();paint();
 }
 function frame(){
   if(!v.play&&!v.record)return;
   if(start!=null)v.time=Math.max(0,offset+(now()-start)/sec());
   if(v.play){
     while(pos<sequence.length&&sequence[pos][0]<=v.time+.12){
       const [t,p,d,i]=sequence[pos++];voice(p,i,d*sec(),Math.max(0,(t-v.time)*sec()));
     }
     if(v.time>lengthOf(s)+.1){stop();return;}
   }
   if(v.time>=1024){stop();return;}
   if(start!=null&&metro.checked)while(nextTick<=v.time+.12){click(Math.max(0,(nextTick-v.time)*sec()),nextTick%4===0);nextTick++;}
   if(start!=null)info.textContent=(v.play?'Reprodukcija':'Snimanje')+' · '+v.time.toFixed(1).replace('.',',')+' doba';
   paint();raf=requestAnimationFrame(frame);
 }
 const play=button(tools,'Sviraj',()=>{
   if(v.play)return stop();
   init();sequence=s.notes.slice().sort((a,b)=>a[0]-b[0]);pos=0;offset=0;nextTick=0;v.play=true;start=now();refresh();frame();
 });
 const record=button(tools,'Snimi',()=>{
   if(v.record)return stop();
   init();offset=layer.checked?0:Math.ceil(lengthOf(s));nextTick=offset;v.record=true;start=metro.checked?now():null;refresh();frame();
 });
 record.classList.add('sigRecord10');
 const clear=button(tools,'Očisti',()=>{s.notes=[];commit('Prazna skladba');refresh();});
 const pick=row(panel),picks=instruments.map((n,i)=>{
   const b=button(pick,n,()=>{s.instrument=i;commit('Instrument · '+n);refresh();});b.style.setProperty('--tone',inks[i]);return b;
 });
 const tempo=el('div','',panel);number(tempo,'Tempo u BPM',s.bpm,30,240,n=>{s.bpm=n;commit('Tempo');}).addEventListener('broj13-refused',()=>{if(v.play||v.record)stop();});
 const lab=el('label','Snimi novi glas od početka',panel),layer=el('input','',lab);layer.type='checkbox';lab.prepend(layer);
 const metroLab=el('label','Metronom',panel),metro=el('input','',metroLab);metro.type='checkbox';metroLab.prepend(metro);
 const gridLab=el('label','Poravnanje snimljenih nota',panel),gridPick=el('select','',gridLab);
 grids.forEach(([n],i)=>{el('option',n,gridPick).value=i;});gridPick.onchange=()=>{grid=grids[+gridPick.value][1];};
 number(el('div','',panel),'Kašnjenje zvuka u ms',latency,0,400,n=>{latency=n;localStorage.setItem('studio13.latencija',String(n));}).dataset.brojLocal='';// a setting of this device
 const info=el('div','',panel,'sigRead10');
 const align=button(panel,'Poravnaj sve note',()=>{if(!grid)return report('Odaberi poravnanje (šesnaestinka, osminka ili četvrtina).');s.notes=quantize(s.notes,grid);commit('Poravnanje nota');refresh();});
 const importMidi=button(panel,'Uvezi MIDI',()=>file.click()),file=el('input','',panel);file.type='file';file.accept='.mid,.midi,audio/midi';file.hidden=true;
 file.onchange=async()=>{
   const f=file.files[0];file.value='';if(!f)return;
   try{
     const m=parseMidi(new Uint8Array(await f.arrayBuffer()));
     if(!m.notes.length)return report('U datoteci nema nota.');
     const base=s.notes.length?Math.ceil(lengthOf(s)):0,fresh=m.notes.map(([t,p,d,i])=>[t+base,p,Math.min(d,1024-t-base),i]).filter(n=>n[0]<1023&&n[2]>0).slice(0,1024-s.notes.length);
     if(!s.notes.length)s.bpm=m.bpm;
     s.notes.push(...fresh);s.notes.sort((a,b)=>a[0]-b[0]);commit('Uvezen MIDI · '+fresh.length+' nota');refresh();
   }catch{report('Datoteka nije valjan MIDI (podržani su formati 0 i 1).');}
 };
 const downloadMidi=button(panel,'Izvezi MIDI',()=>{if(!Broj13.refused(panel,report))Studiji.exportState('music',s);});
 el('small','Sviraj dodirom ili tipkama A do L. Snimanje nota počinje prvom tipkom. Za spremanje otpusti tipke i završi snimanje. Novi glas se slaže na postojeće note, inače se izvedba dodaje na kraj.',panel);
 function refresh(){
   record.textContent=v.record?'Završi snimanje':'Snimi';record.setAttribute('aria-pressed',String(v.record));
   play.textContent=v.play?'Zaustavi':'Sviraj';
   play.disabled=v.record||!s.notes.length;record.disabled=v.play||(!v.record&&(s.notes.length>=1024||(!layer.checked&&Math.ceil(lengthOf(s))>=1024)));
   clear.disabled=downloadMidi.disabled=align.disabled=v.play||v.record||!s.notes.length;importMidi.disabled=v.play||v.record;
   layer.disabled=tempo.querySelector('input').disabled=v.play||v.record;
   picks.forEach((b,i)=>{b.setAttribute('aria-pressed',String(s.instrument===i));b.disabled=v.play||v.record;});
   info.textContent=v.record?'Spremno · odsviraj prvu notu':'Nota · '+s.notes.length+'     Trajanje · '+(lengthOf(s)*sec()).toFixed(1).replace('.',',')+' s';
 }
 layer.onchange=refresh;
 const keyAt=e=>{
   const [x,y]=point(e);if(x<15||x>=585||y<222||y>346)return -1;
   return (y<298?black.find(k=>Math.abs(position(k)-1-x)<12):undefined)??white[Math.floor((x-15)/38)];
 };
 canvas.onpointerdown=e=>{
   const p=keyAt(e);if(p<0)return;
   e.preventDefault();canvas.setPointerCapture(e.pointerId);down(e.pointerId,p);
 };
 canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return;const p=keyAt(e);
   if(v.down.get(e.pointerId)?.p!==p){up(e.pointerId);down(e.pointerId,p);}
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>up(e.pointerId);
 const key=e=>{
   if(e.type==='keyup')return up(e.code);
   if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
   const i=letters.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();down(e.code,white[i]);}
 };
 const blur=()=>stop(),hidden=()=>{if(document.hidden)stop();};
 document.addEventListener('visibilitychange',hidden);
 window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',blur);
 refresh();paint();
 return ()=>{
   document.removeEventListener('visibilitychange',hidden);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',blur);
   canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;
   stop(false);if(audio)audio.close().catch(()=>{});
 };
}
// route, solve i labels koristi i crtež uz AI alat: isti vodiči, isti proračun i isti smještaj natpisa kao u studiju.
const circuit={initial:dc,valid:validDC,paint:paintDC,mount:mountDC,route:wire,solve,labels:placeLabels};
const keyboard={initial:music,valid:validMusic,paint:paintMusic,mount:mountMusic};
// The single export of each studio: the buttons in the studio and "Prijenos i spremanje" of the note both end here.
Studiji.program('circuit',cProgram);
Studiji.exporter('circuit',s=>{const mark=Pro10.remark(s);download(new Blob([(mark?'/* '+mark+' */\n':'')+cProgram(s)],{type:'text/plain;charset=utf-8'}),'Krug.c');});
Studiji.exporter('circuit-spice',s=>{const mark=Pro10.remark(s),lines=netlist(s).split('\n');if(mark)lines.splice(1,0,'* '+mark);download(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}),'Krug.cir');});
Studiji.exporter('music',s=>download(new Blob([toMidi(s)],{type:'audio/midi'}),'Izvedba.mid'));
if(typeof registerStudio10==='function'){
 registerStudio10('circuit',circuit);registerStudio10('music',keyboard);
}
if(typeof module!=='undefined')module.exports={circuit,keyboard,solve,solveAC,sweepAC,sweepRange,solveTransient,toMidi,netlist,cProgram,validDC,quantize,parseMidi,compensate};
})();
