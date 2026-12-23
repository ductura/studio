'use strict';
// Studio Statistika: picture on the canvas and the screen (data, analysis, "Koji test?"). Results come from StatIzvjestaj.
(()=>{
const A=StatIzvjestaj,L=StatJezgra.LIMITS;
// Both sets of series colours pass the contrast and colour-vision checks on their own background.
const DARK={bg:'#12161b',fg:'#f2f1e9',dim:'#acb4bc',grid:'#303740',series:['#2f9e80','#b8842f','#5b8fd6','#cf6552','#9a78c9','#7d9433'],cold:[91,143,214],warm:[207,101,82],mid:[43,50,58]};
const LIGHT={bg:'#ffffff',fg:'#1b1e22',dim:'#565e66',grid:'#d9dde1',series:['#1f8a6b','#b07a1e','#2f6cc0','#c4513c','#7d55b0','#6b8420'],cold:[47,108,192],warm:[196,81,60],mid:[238,240,242]};

// A result depends only on the state; saved frames are frozen, the open state changes, so it is found by its text.
const frozen=new WeakMap(),recent=new Map();
function result(s){
 if(frozen.has(s))return frozen.get(s);
 const key=JSON.stringify([s.vars,s.test,s.y,s.g,s.x,s.o,s.dot]);let r=recent.get(key);
 if(!r){r=A.run(s);if(recent.size>7)recent.delete(recent.keys().next().value);recent.set(key,r);}
 if(Object.isFrozen(s))frozen.set(s,r);
 return r;
}

// ---------- canvas ----------
// Everything a picture consists of. Each call can be put on a tape, so that a figure can be shown again without the data.
const OPS={
 text(c,v,x,y,n,col,align,bold){c.font=(bold?'600 ':'')+n+'px DM, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(v,x,y);},
 line(c,pts,col,w,dash){c.beginPath();for(const p of pts)c.lineTo(...p);c.strokeStyle=col;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([]);},
 dot(c,x,y,r,col,ring){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill();if(ring){c.strokeStyle=ring;c.lineWidth=1.2;c.stroke();}},
 bar(c,x,y,w,h,col){c.fillStyle=col;c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,Math.min(3,w/2,h/2));else c.rect(x,y,w,h);c.fill();},
 clip(c,x,y,w,h){c.save();c.beginPath();c.rect(x,y,w,h);c.clip();},
 free(c){c.restore();}
};
const round=v=>typeof v==='number'?Math.round(v*100)/100+0:Array.isArray(v)?v.map(round):v;
function pen(c,s,tape){
 const t=s.light?LIGHT:DARK,size=n=>typeof Pristup13!=='undefined'?Math.max(n,Pristup13.najmanjiTekst()):n;
 const font=(n,bold)=>{c.font=(bold?'600 ':'')+size(n)+'px DM, sans-serif';};
 const put=(op,...a)=>{if(tape)tape.push([op,...a.map(round)]);OPS[op](c,...a);};
 const text=(v,x,y,n=13,col=t.fg,align='left',max=560,bold=false)=>{
  font(n,bold);let q=String(v);
  if(c.measureText(q).width>max){while(q.length>1&&c.measureText(q+'…').width>max)q=q.slice(0,-1);q=q.trimEnd()+'…';}
  put('text',q,x,y,size(n),col,align,bold);
 };
 const wrap=(v,x,y,max,n,col,lines)=>{
  font(n);const out=[];let row='';
  for(const word of String(v).split(' ')){const next=row?row+' '+word:word;if(row&&c.measureText(next).width>max){out.push(row);row=word;}else row=next;}
  out.push(row);const step=size(n)*1.4;
  out.slice(0,lines).forEach((q,i)=>text(i===lines-1&&out.length>lines?q+' …':q,x,y+i*step,n,col,'left',max));return Math.min(lines,out.length)*step;
 };
 const line=(pts,col,w=1,dash=[])=>put('line',pts,col,w,dash),dot=(x,y,r,col)=>put('dot',x,y,r,col,t.bg),bar=(x,y,w,h,col)=>put('bar',x,y,w,h,col);
 const clip=(...box)=>put('clip',...box),free=()=>put('free');
 return {c,t,comma:!s.dot,text,wrap,line,dot,bar,clip,free,size,big:size(12)>15,fmt:v=>A.writer(s.dot).n(v,Number.isInteger(+v.toFixed(6))?0:Math.min(4,Math.abs(v)<.1?3:Math.abs(v)<10?2:1))};
}
function ticks(lo,hi,n,whole=false){
 if(!(hi>lo)){lo-=1;hi+=1;}
 const raw=(hi-lo)/n,p=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*p).find(k=>k>=raw*.999&&(!whole||Number.isInteger(k)))||1,out=[];
 for(let i=Math.floor(lo/step+1e-9);i<=Math.ceil(hi/step-1e-9);i++)out.push(Number((i*step).toPrecision(10)));
 return out;
}
const span=(...v)=>{let lo=Infinity,hi=-Infinity;for(const a of v.flat(2))if(a!==null&&a!==undefined){lo=Math.min(lo,a);hi=Math.max(hi,a);}return [lo,hi];};
// Plot area with a vertical scale; returns the functions that place a value.
// All marks of one scale have the same number of decimals; counts have none.
const marks=(g,v)=>{const d=Math.max(...v.map(q=>(String(q).split('.')[1]||'').length));return q=>A.writer(!g.comma).n(q,d);};
function frame(g,lo,hi,axis,box=[0,38,600,300]){
 const f=g.size(12),y=ticks(lo,hi,g.big?4:5,axis==='Broj slučajeva'),show=marks(g,y),x0=box[0]+(g.big?84:64),x1=box[2]-18,y0=box[1]+(axis?1.6*f+8:4),y1=box[3]-f-10,Y=v=>y1-(v-y[0])/(y.at(-1)-y[0])*(y1-y0);
 for(const v of y){g.line([[x0,Y(v)],[x1,Y(v)]],g.t.grid);g.text(show(v),x0-7,Y(v),12,g.t.dim,'right',x0-14);}
 if(axis)g.text(axis,20,box[1]+f/2,12,g.t.dim);
 return {x0,x1,y0,y1,Y,base:y[0],below:y1+f/2+7,f};
}
function numeric(g,p,lo,hi,title){
 const x=ticks(lo,hi,g.big?4:6),show=marks(g,x),X=v=>p.x0+6+(v-x[0])/(x.at(-1)-x[0])*(p.x1-p.x0-12);
 for(const v of x)g.text(show(v),X(v),p.below,12,g.t.dim,'center',80);
 if(title)g.text(title,(p.x0+p.x1)/2,p.below+p.f+4,12,g.t.dim,'center',480);
 return X;
}
const charts={
 // Bins by Sturges' rule on round limits, with the normal curve of the same mean and SD.
 hist(g,d){
  const [lo,hi]=span(d.x),m=StatJezgra.mean(d.x),sd=d.x.length>1?StatJezgra.sd(d.x):0,k=Math.max(4,Math.ceil(Math.log2(d.x.length)+1)),e=ticks(lo,hi,k),w=e[1]-e[0];
  // A value on a border belongs to the bin on its right (the last border closes the last bin).
  const n=Array(e.length-1).fill(0);for(const v of d.x)n[Math.min(n.length-1,Math.floor((v-e[0])/w+1e-9))]++;
  const curve=v=>d.x.length*w*Math.exp(-((v-m)**2)/(2*sd*sd))/(sd*Math.sqrt(2*Math.PI)),p=frame(g,0,Math.max(...n,sd?curve(m):0),'Broj slučajeva',[0,38,600,300-g.size(12)-4]);
  const X=numeric(g,p,e[0],e.at(-1),d.axis);
  n.forEach((q,i)=>{if(q)g.bar(X(e[i])+1,p.Y(q),X(e[i+1])-X(e[i])-2,p.Y(0)-p.Y(q),g.t.series[0]);});
  if(sd&&d.x.length>2)g.line(Array.from({length:81},(_,i)=>{const v=e[0]+(e.at(-1)-e[0])*i/80;return [X(v),p.Y(curve(v))];}),g.t.series[1],2);
  if(d.line!==undefined&&d.line>=e[0]&&d.line<=e.at(-1))g.line([[X(d.line),p.y0],[X(d.line),p.y1]],g.t.fg,1.5,[5,4]);
 },
 box(g,d){
  const b=d.groups.map(q=>StatJezgra.box(q.x)),p=frame(g,...span(d.groups.map(q=>q.x),d.line??null),d.axis),w=(p.x1-p.x0)/b.length;
  if(d.line!==undefined)g.line([[p.x0,p.Y(d.line)],[p.x1,p.Y(d.line)]],g.t.fg,1.5,[5,4]);
  b.forEach((q,i)=>{
   const x=p.x0+w*(i+.5),h=Math.min(38,w*.32),col=g.t.series[0];
   g.line([[x,p.Y(q.hi)],[x,p.Y(q.q3)]],g.t.dim,1.5);g.line([[x,p.Y(q.q1)],[x,p.Y(q.lo)]],g.t.dim,1.5);
   for(const v of [q.lo,q.hi])g.line([[x-h/2,p.Y(v)],[x+h/2,p.Y(v)]],g.t.dim,1.5);
   g.bar(x-h,p.Y(q.q3),2*h,Math.max(1,p.Y(q.q1)-p.Y(q.q3)),col);g.line([[x-h,p.Y(q.median)],[x+h,p.Y(q.median)]],g.t.bg,3);
   for(const v of q.out)g.dot(x,p.Y(v),4,g.t.series[3]);
   g.text(d.groups[i].name,x,p.below,12,g.t.fg,'center',w-8);
  });
 },
 means(g,d){
  const q=d.groups.map(v=>StatJezgra.describe(v.x)),p=frame(g,...span(q.map(v=>[v.mean,...(v.ci||[])])),d.axis),w=(p.x1-p.x0)/q.length;
  q.forEach((v,i)=>{
   const x=p.x0+w*(i+.5),col=g.t.series[0];
   if(v.ci){g.line([[x,p.Y(v.ci[0])],[x,p.Y(v.ci[1])]],col,2.5);for(const e of v.ci)g.line([[x-10,p.Y(e)],[x+10,p.Y(e)]],col,2.5);}
   g.dot(x,p.Y(v.mean),6,col);if(w>84)g.text(g.fmt(v.mean),x+15,p.Y(v.mean),13,g.t.fg,'left',w/2-16);
   g.text(d.groups[i].name,x,p.below,12,g.t.fg,'center',w-8);
  });
 },
 bars(g,d){
  const p=frame(g,0,Math.max(...d.bars.map(b=>b.v)),'Broj slučajeva',[0,38,600,300-g.size(12)-4]),w=(p.x1-p.x0)/d.bars.length,every=Math.ceil(g.size(12)*2.6/w);
  d.bars.forEach((b,i)=>{const h=Math.min(64,w-3),x=p.x0+w*(i+.5);g.bar(x-h/2,p.Y(b.v),h,p.Y(0)-p.Y(b.v),g.t.series[0]);if(w>30)g.text(b.v,x,p.Y(b.v)+(p.Y(0)-p.Y(b.v)>24?13:-9),12,p.Y(0)-p.Y(b.v)>24?'#ffffff':g.t.fg,'center',w);if(i%every===0)g.text(b.name,x,p.below,12,g.t.fg,'center',w*every-6);});
  g.text(d.axis,(p.x0+p.x1)/2,p.below+p.f+4,12,g.t.dim,'center',480);
 },
 cross(g,d){
  // At most six colours: further categories are added together.
  const over=d.cols.length>6,cols=over?[...d.cols.slice(0,5),'Ostalo']:d.cols,t=d.t.map(r=>over?[...r.slice(0,5),r.slice(5).reduce((a,b)=>a+b,0)]:r);
  const v=t.map(r=>{const n=r.reduce((a,b)=>a+b,0);return r.map(q=>d.share?100*q/n:q);}),f=g.size(12),p=frame(g,0,Math.max(...v.flat()),d.scale||(d.share?'Udio u retku (%)':'Broj slučajeva'),[0,38+f+10,600,300]),w=(p.x1-p.x0)/v.length;
  let x=20;const each=560/cols.length;cols.forEach((q,i)=>{g.bar(x,38,11,11,g.t.series[i]);g.text(q,x+17,44,12,g.t.fg,'left',each-24);x+=each;});
  v.forEach((r,i)=>{const h=Math.min(46,(w-14)/r.length),left=p.x0+w*(i+.5)-h*r.length/2;r.forEach((q,j)=>{g.bar(left+j*h+1,p.Y(q),h-2,p.Y(0)-p.Y(q),g.t.series[j]);if(h>24)g.text(g.fmt(d.share?Math.round(q):q),left+(j+.5)*h,p.Y(q)-g.size(12)/2-2,12,g.t.fg,'center',h);});g.text(d.rows[i],p.x0+w*(i+.5),p.below,12,g.t.fg,'center',w-8);});
 },
 qq(g,d){
  const s=[...d.x].sort((a,b)=>a-b),n=s.length,q=s.map((_,i)=>StatJezgra.normPpf((i+1-.375)/(n+.25))),m=StatJezgra.mean(s),sd=StatJezgra.sd(s);
  charts.scatter(g,{x:q,y:s,ax:'Očekivano za normalnu raspodjelu (z)',ay:d.axis,fixed:[m,sd]});
 },
 scatter(g,d){
  const p=frame(g,...span(d.y,d.zero?0:null),d.ay,[0,38,600,300-g.size(12)-4]),[lo,hi]=span(d.x),X=numeric(g,p,lo,hi,d.ax);
  let ab=d.fixed||(d.same?[0,1]:null);
  if(d.line){const m=StatJezgra.mean(d.x),k=StatJezgra.mean(d.y),b=d.x.reduce((s,v,i)=>s+(v-m)*(d.y[i]-k),0)/d.x.reduce((s,v)=>s+(v-m)**2,0);ab=[k-b*m,b];}
  if(d.zero)ab=[0,0];
  if(ab){g.clip(p.x0,p.y0,p.x1-p.x0,p.y1-p.y0);g.line([lo,hi].map(v=>[X(v),p.Y(ab[0]+ab[1]*v)]),g.t.series[1],2,d.line?[]:[6,4]);g.free();}
  // Points go from left to right, so that their order does not repeat the order of the people in the table.
  const r=d.x.length>250?3:4.5;d.x.map((v,i)=>[v,d.y[i]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).forEach(([v,w])=>g.dot(X(v),p.Y(w),r,g.t.series[0]));
 },
 heat(g,d){
  const k=d.names.length,f=g.size(12),side=g.big?170:130,x0=20+side,w=(580-x0)/k,h=(300-38-f-8)/k,mix=v=>{const e=v<0?g.t.warm:g.t.cold;return 'rgb('+g.t.mid.map((m,i)=>Math.round(m+(e[i]-m)*Math.min(1,Math.abs(v)))).join(',')+')';};
  d.names.forEach((n,i)=>{
   g.text(n,x0-8,38+h*(i+.5),12,g.t.fg,'right',side);g.text(k>4||g.big?i+1:n,x0+w*(i+.5),38+h*k+f/2+5,12,g.t.fg,'center',w-4);if(k>4||g.big)g.text(i+1,6,38+h*(i+.5),12,g.t.dim,'left',18);
   d.m[i].forEach((v,j)=>{if(i===j){g.bar(x0+j*w+1,39+i*h,w-2,h-2,g.t.grid);return;}g.bar(x0+j*w+1,39+i*h,w-2,h-2,v===null?g.t.bg:mix(v));if(v!==null)g.text(g.fmt(Number(v.toFixed(2))),x0+(j+.5)*w,38+h*(i+.5),13,Math.abs(v)>.55?'#ffffff':g.t.fg,'center',w-4);});
  });
 },
 hbars(g,d){
  const n=d.bars.length,f=g.size(12),[lo,hi]=span(0,d.line,d.bars.map(b=>b.v)),e=ticks(lo,hi,5),show=marks(g,e),h=(300-38-2*f-10)/n,x0=g.big?210:160,X=v=>x0+(v-e[0])/(e.at(-1)-e[0])*(570-x0),every=Math.ceil(f/h);
  for(const v of e){g.line([[X(v),38],[X(v),38+h*n]],g.t.grid);g.text(show(v),X(v),38+h*n+f/2+4,12,g.t.dim,'center',60);}
  d.bars.forEach((b,i)=>{const y=38+h*(i+.5),t=Math.min(22,h*.7);g.bar(Math.min(X(0),X(b.v)),y-t/2,Math.max(1,Math.abs(X(b.v)-X(0))),t,g.t.series[0]);if(i%every===0)g.text(b.name,x0-8,y,12,g.t.fg,'right',x0-24);});
  g.line([[X(d.line),38],[X(d.line),38+h*n]],g.t.fg,1.5,[5,4]);g.text(d.axis+' (crta: '+g.fmt(d.line)+')',(x0+570)/2,300-f/2+2,12,g.t.dim,'center',400);
 }
};
const says=c=>typeof c==='string'?c:c.t;
function drawTables(g,r){
 let y=46;const f=g.size(13),step=f+8;
 for(const t of r.tables){
  if(y+(t.rows.length>1?3.7:2.7)*step>341.9){g.text('Ostale tablice su u izvozu CSV.',20,Math.min(y+step*.2,346),12,g.t.dim);return;}
  const font=f+'px DM, sans-serif';g.c.font=font;
  const all=[t.head,...t.rows.map(q=>q.map(says))],need=t.head.map((_,j)=>Math.max(...all.map(q=>g.c.measureText(q[j]).width))+14),wide=need.reduce((a,b)=>a+b,0),k=Math.min(1,560/wide),w=need.map(v=>v*k),rest=560-w.reduce((a,b)=>a+b,0);
  w[0]+=Math.min(rest,120);const total=w.reduce((a,b)=>a+b,0);
  g.text(t.title,20,y,13,g.t.fg,'left',560,true);y+=step*.7;
  const row=(q,dim)=>{let x=20;q.forEach((v,j)=>{const m=w[j]-8;if(j)g.text(v,x+w[j]-4,y+step/2,13,dim?g.t.dim:g.t.fg,'right',m);else g.text(v,x,y+step/2,13,dim?g.t.dim:g.t.fg,'left',m);x+=w[j];});y+=step;};
  g.line([[20,y],[20+total,y]],g.t.fg,1.5);row(t.head,true);g.line([[20,y],[20+total,y]],g.t.dim);
  const room=Math.floor((342-y)/step),rows=t.rows.length>room?t.rows.slice(0,room-1):t.rows;for(const q of rows)row(q.map(says));
  g.line([[20,y],[20+total,y]],g.t.fg,1.5);
  if(rows.length<t.rows.length){g.text('Još '+(t.rows.length-rows.length)+' redaka je u izvozu CSV.',20,y+step/2,12,g.t.dim);return;}
  y+=step;
 }
}
// ---------- without the data ----------
// {closed:1,title,said,demo,light,ops}: the picture as drawn and the finding. Nothing else of the state is kept, not even the names
// of variables that the picture does not show.
const TEXT=(v,n)=>typeof v==='string'&&v.length<=n,COLOUR=v=>typeof v==='string'&&/^(#[0-9a-f]{6}|rgb\(\d{1,3},\d{1,3},\d{1,3}\))$/.test(v),NUM=(...v)=>v.every(q=>typeof q==='number'&&Math.abs(q)<1e5);
const SHAPE={
 text:a=>a.length===7&&TEXT(a[0],400)&&NUM(a[1],a[2],a[3])&&COLOUR(a[4])&&['left','center','right'].includes(a[5])&&typeof a[6]==='boolean',
 line:a=>a.length===4&&Array.isArray(a[0])&&a[0].length<=200&&a[0].every(p=>Array.isArray(p)&&p.length===2&&NUM(...p))&&COLOUR(a[1])&&NUM(a[2])&&Array.isArray(a[3])&&a[3].length<=4&&NUM(...a[3])&&a[3].every(v=>v>=0),
 dot:a=>a.length===5&&NUM(a[0],a[1],a[2])&&a[2]>=0&&COLOUR(a[3])&&COLOUR(a[4]),
 bar:a=>a.length===5&&NUM(...a.slice(0,4))&&COLOUR(a[4]),
 clip:a=>a.length===4&&NUM(...a),free:a=>!a.length
};
function validClosed(s){
 let depth=0;
 return s.closed===1&&Object.keys(s).length===6&&TEXT(s.title,200)&&typeof s.demo==='boolean'&&typeof s.light==='boolean'&&Array.isArray(s.said)&&s.said.length<=20&&s.said.every(t=>TEXT(t,20000))&&
  Array.isArray(s.ops)&&s.ops.length<=2*L.rows+3000&&s.ops.every(q=>Array.isArray(q)&&Object.hasOwn(SHAPE,q[0])&&SHAPE[q[0]](q.slice(1))&&(depth+=q[0]==='clip'?1:q[0]==='free'?-1:0)>=0&&depth<=1)&&depth===0;
}
// No more precision than the picture shows: whole points of the 600 x 360 canvas, and dots that cover each other exactly are one dot.
// Points in the picture can still show single answers (docs/PRIVATNOST.md); this only keeps the file from saying more than the picture.
function coarse(ops){
 const at=v=>Math.round(v)+0,pair=(v,n)=>{const a=at(v);return [a,Math.max(n>0?1:0,at(v+n)-a)];},out=[];let run=new Map();
 const flush=()=>{out.push(...[...run.values()].sort((a,b)=>a[1]-b[1]||a[2]-b[2]));run=new Map();};
 for(const [op,...a] of ops){
  if(op==='dot'){const q=[op,at(a[0]),at(a[1]),...a.slice(2)];run.set(q.join(),q);continue;}
  flush();
  if(op==='text')out.push([op,a[0],at(a[1]),at(a[2]),...a.slice(3)]);
  else if(op==='line')out.push([op,a[0].map(p=>p.map(at)),...a.slice(1)]);
  else if(op==='bar'||op==='clip'){const [x,w]=pair(a[0],a[2]),[y,h]=pair(a[1],a[3]);out.push([op,x,y,w,h,...a.slice(4)]);}
  else out.push([op,...a]);
 }
 flush();return out;
}
function closed(s){
 if(s.closed)return s;
 let ops=[];const r=result(s),out={closed:1,title:r.title,said:r.error?[r.error]:r.sentence.map(A.plain),demo:s.demo,light:s.light};
 paint(document.createElement('canvas').getContext('2d'),s,ops);ops=coarse(ops);out.ops=ops;if(!validClosed(out))throw Error('closed');return out;
}
function paintClosed(c,s){
 const g=pen(c,s);c.lineCap='butt';c.fillStyle=g.t.bg;c.fillRect(0,0,600,360);
 c.save();c.translate(18,0);c.scale(.94,.94);for(const [op,...a] of s.ops)OPS[op](c,...a);c.restore();
 g.text('Podaci nisu uključeni',300,347,12,g.t.dim,'center',560);
}
function paint(c,s,tape){
 if(s.closed)return paintClosed(c,s);
 const g=pen(c,s,tape),r=result(s);c.lineCap='butt';c.fillStyle=g.t.bg;c.fillRect(0,0,600,360);
 const mark=s.demo?'Izmišljeni podaci':'';
 g.text(r.title,20,19,15,g.t.fg,'left',mark?(g.big?370:430):560,true);if(mark)g.text(mark,582,19,12,g.t.dim,'right',200);
 if(r.error){g.wrap(r.error,40,150,520,16,g.t.dim,5);return;}
 if(s.view){drawTables(g,r);return;}
 charts[r.chart.kind](g,r.chart);
 if(r.brief){c.font='15px DM, sans-serif';const two=g.big||c.measureText(r.brief).width>560;g.wrap(r.brief,20,two?319:326,560,two?13:15,g.t.fg,two?2:1);}
}

// ---------- screen ----------
let tab='test',selected=0,page=0,words=true,importing=false,draft='',path=[];
// Variables last used where categories are counted (true) and elsewhere (false), by name, so that a visit to the chi-square
// test does not lose the choice for the t test.
const used=new Map();
// How the numbers of a column were read, kept while the app is open (the typed texts are not saved). The key holds the note,
// the table and a hash of the values, so that undoing a change brings back the reading that belongs to it and nothing
// crosses to another table or note. State as in StatJezgra.cellRead, plus cells: Map(row -> "1.234"), miss: [texts].
const memory=new Map(),REMEMBERED=200;
const hash=x=>{let a=2166136261,b=5381;for(const q of x){const t=String(q)+';';for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)+c|0;}}return x.length+':'+(a>>>0)+':'+(b>>>0);};
const dec=a=>String(a).replace('.',',');
// The value of an ambiguous text under the two readings, and the button that switches to the other one.
const readings=t=>({decimal:StatJezgra.number(t,'decimal'),thousands:StatJezgra.number(t,'thousands')});
const offer=(t,other)=>'Čitaj cijeli stupac kao '+(other==='thousands'?'tisuće':'decimalne brojeve')+' ('+dec(readings(t)[other])+')';
const PAGE=20,CELLS=String(L.cells).replace(/(?=(\d{3})$)/,' ');
// A figure whose data stayed with its author: the picture, the finding and nothing to edit.
function mountClosed(s,panel){
 const box=el('section','',panel,'statBox');el('h3','Podaci nisu uključeni',box);
 el('p','Ovdje su samo slika i nalaz. Tablica s odgovorima ostala je u izvornom radu, pa se analiza ovdje ne može mijenjati. Točke na slici mogu pokazati pojedine odgovore.',box);
 const say=el('section','',panel,'statBox');el('h3','Nalaz za rad',say);const said=el('div','',say,'statSaid');for(const t of s.said)el('p',t,said);
 btn('Izvezi PNG',()=>canvas10('stats',s,2400).toBlob(b=>{if(b)download(b,'Grafikon.png');}),'f10action',el('div','',panel,'f10row'));
}
function mount(api){
 const {state:s,canvas,panel,tools,commit,report}=api,view=canvas.parentElement;if(s.closed)return mountClosed(s,panel);
const slot=v=>[typeof paperID==='undefined'?'':paperID,s.tab||0,v.name,hash(v.x)].join('\u0000');
const memo=v=>{
 const m=memory.get(slot(v)),cells=new Map(m?.cells),noted={};
 for(const [i,t] of cells){const r=readings(t),how=v.x[i]===r.thousands?'thousands':v.x[i]===r.decimal?'decimal':null,sign=t.includes('.')?'.':',';if(how&&noted[sign]!=='decimal')noted[sign]=how;}
 return {choice:null,proven:null,hint:null,mixed:false,...m,cells,noted,miss:[...m?.miss||[]]};
};
// Nothing is remembered for an empty column.
// The columns now in the table are never forgotten.
const keep=(v,m)=>{const k=slot(v);memory.delete(k);if(v.x.every(a=>a===null))return;memory.set(k,m);if(memory.size<=REMEMBERED)return;const live=new Set(s.vars.map(slot));for(const old of memory.keys()){if(memory.size<=REMEMBERED)break;if(!live.has(old))memory.delete(old);}};
 const tabs=document.createElement('div');tabs.className='statTabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Dio studija');view.before(tabs);
 const action=(parent,name,fn,cls='')=>btn(name,fn,'f10action '+cls,parent),row=parent=>el('div','',parent,'f10row');
 const group=(title,parent)=>{const b=el('section','',parent,'statBox');el('h3',title,b);return b;};
 function field(name,parent){return el('label',name,parent,'f10field');}
 // options: [[value,text]] or groups [title,[[value,text]]]; the value goes through a string, so it is found again by index.
 function select(name,options,value,fn,parent){
  const l=field(name,parent),e=el('select','',l),values=[];e.setAttribute('aria-label',name);
  const add=(into,[v,t])=>{const o=el('option',t,into);o.value=String(values.length);if(v===value)e.value=o.value;values.push(v);};
  for(const o of options)if(Array.isArray(o[1])){const g=el('optgroup','',e);g.label=o[0];o[1].forEach(q=>add(g,q));}else add(e,o);
  if(!values.includes(value))e.selectedIndex=-1;
  e.onchange=()=>fn(values[+e.value]);return e;
 }
 function check(name,value,fn,parent){const l=el('label','',parent,'statCheck'),e=el('input','',l);e.type='checkbox';e.checked=value;el('span',name,l);e.onchange=()=>fn(e.checked);return e;}
 function input(name,value,fn,parent,max=40){const l=field(name,parent),e=el('input','',l);e.type='text';e.defaultValue=value;e.maxLength=max;e.setAttribute('aria-label',name);e.onchange=()=>fn(e);return e;}
 // Another analysis: the picks come from the last analysis of the same kind, then from the levels of the variables.
 const choose=id=>{
  const kind=t=>!!A.test(t).counts,names=used.get(kind(id));used.set(kind(s.test),s.y.map(i=>vars()[i].name));
  if(kind(id)!==kind(s.test)&&names){const y=names.map(n=>vars().findIndex(v=>v.name===n)).filter(i=>i>=0);if(y.length)s.y=y;}
  A.fit(s,id);commit(A.test(id).name);
 };
 // Runs a change that may be refused; the text of the refusal goes to the status line.
 const attempt=fn=>{try{report('');fn();}catch(e){if(e instanceof A.Problem||e instanceof RangeError)report(e.message);else throw e;}};
 const vars=()=>s.vars,V=()=>s.vars[selected],names=f=>vars().map((v,i)=>[i,v.name]).filter(([i])=>f(vars()[i],i));
 const save=label=>{A.fit(s);commit(label);};
 function build(focus){
  selected=Math.min(selected,vars().length-1);tabs.replaceChildren();panel.replaceChildren();tools.replaceChildren();view.hidden=tab!=='test';
  for(const [id,name] of [['data','Podaci'],['test','Analiza'],['guide','Koji test?']]){const b=action(tabs,name,()=>{tab=id;build(id);});b.setAttribute('aria-pressed',String(tab===id));if(focus===id)b.focus();}
  ({data:dataTab,test:testTab,guide:guideTab})[tab]();
 }

 // ----- data
 let notice=null;
 function drawReads(focus){
  if(!notice?.isConnected)return;notice.replaceChildren();
  for(const v of vars()){
   const m=memo(v),cells=[...m.cells].filter(([i,t])=>Object.values(readings(t)).includes(v.x[i]));
   if(!cells.length)continue;
   const [i,t]=cells[0],other=v.x[i]===readings(t).decimal?'thousands':'decimal',line=row(notice);
   el('span','„'+v.name+'”: „'+t.trim()+'” pročitano je kao '+dec(v.x[i])+(cells.length>1?' (i još '+(cells.length-1)+')':'')+'.',line);
   const b=action(line,offer(t,other),()=>switchTo(v,m,cells,other));if(focus===v)b.focus();
  }
  notice.hidden=!notice.childElementCount;
 }
 // The whole column is read the other way: values, declared missing codes and value labels alike.
 function switchTo(v,m,cells,other){
  const from=other==='thousands'?'decimal':'thousands',map=new Map([...cells.map(q=>q[1]),...m.miss].map(t=>[readings(t)[from],readings(t)[other]])),next=a=>map.has(a)?map.get(a):a;
  for(const [i,t] of cells)v.x[i]=readings(t)[other];
  v.miss=[...new Set(v.miss.map(next))];
  v.labels=v.labels.map(([c,t])=>[next(c),t]).filter(([c],i,all)=>all.findIndex(q=>q[0]===c)===i).sort((p,q)=>p[0]-q[0]);
  keep(v,{...m,choice:other});save('Čitanje brojeva');build();drawReads(v);
 }
 // A single typed value: say how an ambiguous one was read.
 const asRead=(texts,how)=>texts.filter(t=>StatJezgra.ambiguous(t)).map(t=>'„'+t.trim()+'” je pročitano kao '+dec(StatJezgra.number(t,how))+'.').join(' ');
 // Writes one cell into the column and its reading; returns what there is to say, or false when the text is refused.
function setCell(v,m,i,text){
 const t=text.trim();let q=null,open=false,clash=false;
 if(t!==''){
  const label=v.labels.find(p=>p[1].toLowerCase()===t.toLowerCase());
  if(label)q=label[0];
  else{const read=StatJezgra.cellRead(t,m);q=read.value;if(q!==null){open=read.open&&StatJezgra.ambiguous(t);clash=read.conflict;Object.assign(m,read.state);}}
  if(q===null&&v.level===0&&(v.labels.length||v.x.every(a=>a===null))&&v.labels.length<L.labels){q=Math.max(0,...v.labels.map(p=>p[0]),...v.x.map(a=>a??0))+1;v.labels.push([Math.floor(q),t.slice(0,L.label)]);q=Math.floor(q);}
  if(q===null)return false;
 }
 v.x[i]=q;m.cells.delete(i);if(open)m.cells.set(i,t);
 return [open&&'„'+t+'” je pročitano kao '+dec(q)+'.',clash&&'„'+t+'” ne slaže se s decimalnim znakom ostatka stupca „'+v.name+'”. Provjeri vrijednosti.'].filter(Boolean).join(' ');
}
const shown=(v,a,m=memo(v))=>{if(a===null)return '';const label=words&&v.labels.find(p=>p[0]===a);return label?label[1]:StatJezgra.cellShow(a,m);};
 function addRows(n){
  const rows=vars()[0].x.length+n;
  if(rows>L.rows||rows*vars().length>L.cells)throw new RangeError('Granica je '+L.rows+' redaka i '+CELLS+' ćelija.');
  for(const v of vars()){const m=memo(v);v.x.push(...Array(n).fill(null));keep(v,m);}
 }
 function dataTab(){
  const n=vars()[0].x.length;page=Math.min(page,Math.ceil(n/PAGE)-1);
  const top=row(tools);top.classList.add('statWide');
  action(top,'Uvezi ili zalijepi',()=>{importing=true;build();tools.querySelector('textarea')?.focus();},'statMain');
  action(top,'Prazna tablica',()=>{s.vars=['Varijabla 1','Varijabla 2'].map(name=>({name,level:2,labels:[],miss:[],x:Array(10).fill(null)}));s.demo=false;s.dec=1;s.tab=Date.now();s.y=[];s.x=[];s.g=-1;selected=page=0;save('Prazna tablica');build();});
  action(top,'Dodaj redak',()=>attempt(()=>{addRows(1);page=Math.ceil(vars()[0].x.length/PAGE)-1;save('Dodan redak');build();}));
  action(top,'Dodaj varijablu',()=>attempt(()=>{
   if(vars().length>=L.vars||(vars().length+1)*n>L.cells)throw new RangeError('Granica je '+L.vars+' varijabli i '+CELLS+' ćelija.');
   let i=vars().length+1;while(vars().some(v=>v.name==='Varijabla '+i))i++;
   vars().push({name:'Varijabla '+i,level:2,labels:[],miss:[],x:Array(n).fill(null)});selected=vars().length-1;save('Nova varijabla');build();
  }));
  check('Prikaži oznake umjesto brojeva',words,v=>{words=v;build();},top);
  // The import takes the place of the table, so on a phone it opens where the button was pressed.
  if(importing)return importForm();
  // Data typed or pasted before the decimal point was read correctly may hold whole numbers that were decimals.
  if(!s.demo&&!s.dec&&vars().some(v=>v.x.some(a=>Number.isInteger(a)&&Math.abs(a)>=100))){
   const old=el('div','',tools,'statWide statDemo');el('p','Statistika je do 22. 12. 2026. neke brojeve s točkom i tri znamenke čitala pogrešno, npr. 0.125 kao 125. Ako su brojevi upisani ili zalijepljeni s točkom, usporedi ih s izvornikom.',old);
   action(old,'Zatvori napomenu',()=>{s.dec=1;commit('Napomena zatvorena');build();});
  }
  notice=el('div','',tools,'statWide statPreview');notice.setAttribute('role','status');drawReads();
  const wrap=el('div','',tools,'statGrid');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Tablica podataka');
  const table=el('table','',wrap),head=el('tr','',el('thead','',table)),body=el('tbody','',table);el('th','',head).setAttribute('aria-label','Redak');
  vars().forEach((v,j)=>{const h=el('th','',head);h.scope='col';if(words)h.style.minWidth=Math.min(190,Math.max(92,24+8*Math.max(0,...v.labels.map(p=>p[1].length))))+'px';const b=btn('',()=>{selected=j;importing=false;build();},'statName',h);b.append(el('strong',v.name),el('small',LEVELS[v.level]));b.setAttribute('aria-pressed',String(j===selected));});
  const seen=vars().map(memo);
 for(let i=page*PAGE;i<Math.min(n,(page+1)*PAGE);i++){
   const tr=el('tr','',body),th=el('th','',tr);th.scope='row';
   const drop=btn(String(i+1),()=>{
    if(!drop.classList.contains('statDrop')){drop.classList.add('statDrop');drop.textContent='Ukloni';drop.setAttribute('aria-label','Potvrdi uklanjanje retka '+(i+1));return;}
    if(n<2)return report('Tablica mora imati barem jedan redak.');
    for(const v of vars()){const m=memo(v);v.x.splice(i,1);m.cells=new Map([...m.cells].filter(([k])=>k!==i).map(([k,t])=>[k>i?k-1:k,t]));keep(v,m);}
    save('Uklonjen redak');build();
   },'statRow',th);drop.setAttribute('aria-label','Redak '+(i+1)+', ukloni');
   drop.onblur=()=>{if(drop.isConnected){drop.classList.remove('statDrop');drop.textContent=String(i+1);}};
   vars().forEach((v,j)=>{
    const f=el('input','',el('td','',tr));f.type='text';f.autocomplete='off';f.value=shown(v,v.x[i],seen[j]);f.dataset.at=i+'/'+j;f.setAttribute('aria-label',v.name+', redak '+(i+1));
    if(v.level)f.inputMode='decimal';if(v.miss.includes(v.x[i]))f.classList.add('statMissing');
    f.onchange=()=>{
     // The text the cell already shows changes nothing.
     if(f.value.trim()!==shown(v,v.x[i])){const m=memo(v),said=setCell(v,m,i,f.value);if(said!==false){keep(v,m);report(said);save('Podatak');drawReads();}else report('„'+f.value.slice(0,30)+'” nije broj. Za tekst postavi razinu Nominalna.');}
     f.value=shown(v,v.x[i]);f.classList.toggle('statMissing',v.miss.includes(v.x[i]));
    };
    f.onkeydown=e=>{const d={ArrowDown:1,Enter:1,ArrowUp:-1}[e.key];if(!d||e.isComposing)return;const to=table.querySelector('[data-at="'+(i+d)+'/'+j+'"]');if(to){e.preventDefault();to.focus();to.select();}else if(e.key==='Enter')f.blur();};
    f.onpaste=e=>{
     const text=(e.clipboardData?.getData('text/plain')||'').replace(/\r?\n$/,'');if(!/[\t\n]/.test(text))return;
     e.preventDefault();attempt(()=>{
      const rows=text.split(/\r?\n/).map(r=>r.split('\t')),more=i+rows.length-n;let bad=0,out=0;if(more>0)addRows(more);
      // The pasted column is evidence as a whole, then its cells are read; each column is remembered once.
      const said=new Set(),read=vars().slice(j).map((to,b)=>{const m=memo(to),was=m.mixed;Object.assign(m,StatJezgra.cellProve(m,rows.map(r=>r[b]||'')));if(m.mixed&&!was)said.add(to.name);return m;});
      rows.forEach((r,a)=>r.forEach((q,b)=>{const to=vars()[j+b];if(!to){out++;return;}const note=setCell(to,read[b],i+a,q);if(note===false)bad++;}));
      read.forEach((m,b)=>keep(vars()[j+b],m));
      save('Zalijepljeni podaci');build();
      const lost=[bad&&bad+' ćelija nije bilo broj i nije upisano',out&&out+' ćelija nema svoju varijablu'].filter(Boolean),clash=said.size?' Provjeri decimalni znak u: '+[...said].join(', ')+'.':'';if(lost.length)report('Zalijepljeno. '+lost.join('; ')+'. Za cijelu tablicu koristi Uvezi ili zalijepi.'+clash);else if(clash)report('Zalijepljeno.'+clash,!clash);
     });
    };
   });
  }
  if(n>PAGE){const nav=row(tools);nav.classList.add('statWide');const go=(name,d,off)=>{action(nav,name,()=>{page+=d;build();}).disabled=off;};go('Prethodni',-1,!page);el('span','Redci '+(page*PAGE+1)+' do '+Math.min(n,(page+1)*PAGE)+' od '+n,nav);go('Sljedeći',1,(page+1)*PAGE>=n);}
  variableForm();
 }
 const LEVELS=['Nominalna','Ordinalna','Omjerna'];
 function variableForm(){
  const v=V(),box=group('Varijabla',panel);
  select('Odabrana varijabla',names(()=>true),selected,i=>{selected=i;build();},box);
  input('Naziv',v.name,e=>{const t=e.value.trim();if(!t||vars().some(q=>q!==v&&q.name===t)){report(t?'Taj naziv već postoji.':'Varijabla mora imati naziv.');e.value=v.name;return;}const m=memo(v);v.name=t;keep(v,m);save('Naziv varijable');build();},box);
  select('Razina mjerenja',[[0,'Nominalna (kategorije bez poretka)'],[1,'Ordinalna (poredak, npr. slaganje 1 do 5)'],[2,'Omjerna ili intervalna (broj)']],v.level,q=>{v.level=q;save('Razina mjerenja');build();},box);
  input('Vrijednosti koje znače „bez odgovora” (npr. 99; 999)',v.miss.map(a=>StatJezgra.cellShow(a,memo(v))).join('; '),e=>{
  const texts=e.value.split(/[;\s]+/).filter(Boolean),m=memo(v),old=v.miss.map(a=>StatJezgra.cellShow(a,m));
  // A code left as it was shown keeps its value; only new texts are read.
  const fresh=texts.filter(t=>!old.includes(t)),q=texts.map(t=>old.includes(t)?v.miss[old.indexOf(t)]:StatJezgra.cellRead(t,m).value);
  if(q.includes(null)||q.length>L.miss){report('Upiši do '+L.miss+' brojeva odvojenih točkom sa zarezom.');e.value=old.join('; ');return;}
  v.miss=[...new Set(q)];const open=fresh.filter(t=>StatJezgra.ambiguous(t)&&StatJezgra.cellRead(t,m).open);
  keep(v,{...m,miss:[...new Set([...m.miss,...open])]});report(open.map(t=>'„'+t+'” je pročitano kao '+dec(StatJezgra.cellRead(t,m).value)+'.').join(' '));save('Nedostajuće vrijednosti');build();
 },box,80);
 const values=[...new Set([...v.x.filter(a=>a!==null),...v.labels.map(p=>p[0])])].sort((a,b)=>a-b);
  if(v.level<2&&values.length&&values.length<=L.labels){
   const list=el('div','',group('Oznake vrijednosti',panel),'statLabels');
   for(const a of values){const n=String(a).replace('.',',');input(n,v.labels.find(p=>p[0]===a)?.[1]||'',e=>{const t=e.value.trim();v.labels=v.labels.filter(p=>p[0]!==a);if(t)v.labels.push([a,t]);v.labels.sort((p,q)=>p[0]-q[0]);save('Oznaka vrijednosti');build();},list).setAttribute('aria-label','Oznaka za vrijednost '+n);}
  }
  const act=row(box);
  action(act,'Ukloni varijablu',()=>{
   if(vars().length<2)return report('Tablica mora imati barem jednu varijablu.');
   const i=selected,shift=a=>a.filter(q=>q!==i).map(q=>q>i?q-1:q);vars().splice(i,1);s.y=shift(s.y);s.x=shift(s.x);s.g=shift([s.g])[0]??-1;save('Uklonjena varijabla');build();
  });
  const make=group('Nova varijabla iz postojećih',panel),kinds=[['mean','Prosjek više čestica'],['sum','Zbroj više čestica'],['reverse','Obrni ljestvicu'],['z','Standardiziraj (z)'],['ln','Prirodni logaritam']];
  let kind='mean',from=new Set([selected]);const inner=el('div','',make,'statStack');
  function form(){
   inner.replaceChildren();select('Izračun',kinds,kind,k=>{kind=k;form();},inner);
   const several=kind==='mean'||kind==='sum',c=chips(several?'Čestice':'',several?names(q=>q.level>0):[],from,inner);let lo,hi;
   if(!several)el('p','Iz varijable „'+V().name+'”.',inner);
   if(kind==='reverse'){const x=StatJezgra.column(V()).filter(a=>a!==null),r=row(inner);[lo,hi]=[['Najniža moguća ocjena',Math.min(...x)],['Najviša moguća ocjena',Math.max(...x)]].map(([t,q])=>input(t,Number.isFinite(q)?q:'',()=>{},r));}
   action(inner,'Izradi varijablu',()=>attempt(()=>{
    // A field left as it was filled in keeps its value; "1,234" typed by the app must not turn into a thousand.
    const m=memo(V()),read=f=>f.value===f.defaultValue&&f.value!==''?Number(f.value):StatJezgra.cellRead(f.value,m).value,range=lo?[read(lo),read(hi)]:null;if(range?.includes(null))throw new RangeError('Upiši najnižu i najvišu moguću ocjenu.');if(range)report(asRead([lo,hi].filter(f=>f.value!==f.defaultValue).map(f=>f.value),m.choice||'decimal'));
    vars().push(A.derive(s,kind,several?[...from].filter(i=>vars()[i].level>0).sort((a,b)=>a-b):[selected],range));selected=vars().length-1;save('Izračunana varijabla');build();
   }),'statMain');
   if(several)el('small','Osoba kojoj nedostaje bilo koji odgovor nema vrijednost ni u novoj varijabli.',inner);return c;
  }
  form();
  const out=row(panel);action(out,'Izvezi podatke (CSV)',()=>download(new Blob([Format13.csv(vars().map(q=>q.name),vars()[0].x.map((_,i)=>vars().map(q=>q.x[i]===null?'':words?q.labels.find(p=>p[0]===q.x[i])?.[1]??q.x[i]:q.x[i])),null)],{type:'text/csv;charset=utf-8'}),'Podaci.csv'));
  el('small','Granice: '+L.rows+' redaka, '+L.vars+' varijabli i ukupno '+CELLS+' ćelija. Podaci ostaju na uređaju.',panel);
 }
 function importForm(){
  const box=group('Uvoz podataka',tools),l=field('Zalijepi ćelije iz Excela ili drugog programa',box),area=el('textarea','',l);area.className='statPaste';area.value=draft;area.spellcheck=false;area.placeholder='Skupina\tRezultat\nA\t12,5';
  const file=el('input','',box);file.type='file';file.accept='.csv,.tsv,.txt,text/csv,text/plain';file.hidden=true;
  const opts={header:undefined,sep:undefined,point:{}},pick=row(box);action(pick,'Odaberi datoteku (CSV)',()=>file.click());
  select('Prvi redak',[[undefined,'Prepoznaj sam'],[true,'Nazivi varijabli'],[false,'Već su podaci']],undefined,v=>{opts.header=v;opts.point={};look();},box);
  select('Razdjelnik',[[undefined,'Prepoznaj sam'],['\t','Tabulator'],[';','Točka-zarez'],[',','Zarez']],undefined,v=>{opts.sep=v;opts.point={};look();},box);
  const say=el('div','',box,'statPreview');say.setAttribute('role','status');let got=null,delay=0;
  const act=row(box),use=action(act,'Zamijeni podatke',()=>{
   if(!got)return;s.vars=got.vars;s.demo=false;s.dec=1;s.tab=Date.now();
   got.vars.forEach((v,i)=>{const r=got.reading[i];if(r)keep(v,{...r,miss:[],cells:new Map(got.ambiguous.find(a=>a.index===i)?.cells)});});s.y=[];s.x=[];s.g=-1;selected=page=0;importing=false;draft='';save('Uvezeni podaci');const notes=got.notes;build();report(notes.join(' '));
  },'statMain');
  action(act,'Odustani',()=>{importing=false;draft='';build();});
  function look(focus){
   draft=area.value;got=null;say.replaceChildren();use.disabled=true;if(!draft.trim())return;
   try{got=StatJezgra.parseTable(draft,opts);}catch(e){if(!(e instanceof RangeError))throw e;el('p',e.message,say);return;}
   use.disabled=false;el('strong',A.count(got.vars[0].x.length,'redak','retka','redaka')+', '+A.count(got.vars.length,'varijabla','varijable','varijabli'),say);
   const ul=el('ul','',say);for(const v of got.vars.slice(0,12)){const x=v.x.filter(a=>a!==null).slice(0,3).map(a=>A.label(v,a)).join('; ');el('li',v.name+' ('+LEVELS[v.level].toLowerCase()+'): '+x,ul);}
   if(got.vars.length>12)el('li','i još '+(got.vars.length-12),ul);for(const t of got.notes)el('p',t,say);
   for(const a of got.ambiguous){
    const [i,t]=a.cells[0],value=got.vars[a.index].x[i],other=value===readings(t).decimal?'thousands':'decimal';
    el('p','„'+a.name+'”: „'+t+'” čita se kao '+dec(value)+(a.cells.length>1?' (i još '+(a.cells.length-1)+')':'')+'.',say);
    const b=action(say,offer(t,other),()=>{opts.point[a.column]=other;look(a.column);});if(focus===a.column)setTimeout(()=>b.focus());
   }
   // Usually a typing error in a column of numbers.
   for(const v of got.vars){const bad=v.labels.filter(p=>StatJezgra.number(p[1])===null);if(bad.length&&bad.length<v.labels.length)el('p','„'+v.name+'” ima i brojeve i tekst (npr. „'+bad[0][1]+'”), pa će biti nominalna. Ako je to broj, ispravi te ćelije prije uvoza.',say);}
  }
  area.oninput=()=>{opts.point={};clearTimeout(delay);delay=setTimeout(()=>look(),250);};
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;if(f.size>2e6){say.replaceChildren();el('p','Datoteka je veća od 2 MB.',say);return;}
   const b=new Uint8Array(await f.arrayBuffer());if(!area.isConnected)return;
   if(b[0]===80&&b[1]===75){say.replaceChildren();el('p','Ovo je radna knjiga (.xlsx). Spremi je kao CSV ili kopiraj ćelije i zalijepi ih ovdje.',say);return;}
   opts.point={};area.value=StatJezgra.decode(b);look();};
  const tips=group('Kako pripremiti tablicu',panel);
  for(const t of ['Prvi redak su nazivi varijabli, a svaki sljedeći redak jedna osoba ili mjerenje.','Decimalni zarez i točka prepoznaju se sami. Kad broj poput 1.250 ili 1,250 može značiti dvoje, piše kako je pročitan i može se promijeniti.','Stupci s imenima ili vremenom ne uvoze se. Podaci ostaju na uređaju.','Granice: '+L.rows+' redaka, '+L.vars+' varijabli i ukupno '+CELLS+' ćelija.','Uvoz zamjenjuje sadašnju tablicu. Zamjenu možeš poništiti.'])el('p',t,tips);
  look();
 }
 // Several variables at once: buttons that stay pressed.
 function chips(title,list,set,parent,change=()=>{},max=L.vars){
  const box=el('div','',parent,'statChips');if(!list.length){box.hidden=true;return box;}
  box.setAttribute('role','group');box.setAttribute('aria-label',title);el('span',title,box);
  for(const [i,name] of list){const b=action(box,name,()=>{if(!set.has(i)&&set.size>=max)return report('Najviše '+max+'.');set.has(i)?set.delete(i):set.add(i);b.setAttribute('aria-pressed',String(set.has(i)));change();});b.setAttribute('aria-pressed',String(set.has(i)));}
  return box;
 }

 // ----- analysis
 function testTab(){
  const t=A.test(s.test),area=el('div','',tools,'statPick'),fits=(v,i)=>A.canY(v,t);
  const change=(label='Odabir varijabli')=>{A.fit(s);commit(label);results();};
  const again=label=>{change(label);build();};
  const kinds=[...new Set(A.TESTS.map(q=>q.group))].map(g=>[g,A.TESTS.filter(q=>q.group===g).map(q=>[q.id,q.name])]);
  select('Analiza',kinds,s.test,id=>{choose(id);build();tools.querySelector('select')?.focus();},area);
  if(t.y[1]===1)select(t.yName,names(fits),s.y[0],i=>{if(s.g===i)s.g=-1;s.x=s.x.filter(q=>q!==i);s.y=[i];again();},area);
  else if(t.pairs)['Prvo mjerenje','Drugo mjerenje'].forEach((n,k)=>select(n,names(fits),s.y[k],i=>{const y=[...s.y];if(y[1-k]===i)y[1-k]=y[k];y[k]=i;s.y=y.filter(q=>q!==undefined);again();},area));
  else{const set=new Set(s.y);chips(t.yName,names(fits),set,area,()=>{s.y=[...set];commit('Odabir varijabli');results();},t.y[1]);}
  if(t.g)select(t.gName||'Skupine',[...(t.g==='may'?[[-1,'Bez podjele']]:[]),...names((v,i)=>A.canG(v)&&!s.y.includes(i)&&A.kinds(v)>1)],s.g,i=>{s.g=i;s.o.pair=null;again('Skupine');},area);
  if(t.x){const set=new Set(s.x);chips('Prediktori',names((v,i)=>!s.y.includes(i)&&A.canX(v)),set,area,()=>{s.x=[...set];commit('Prediktori');results();},t.x[1]);}
  if(t.pair&&s.g!==-1){
   const g=s.vars[s.g],all=[...new Set(StatJezgra.column(g).filter(a=>a!==null))].sort((a,b)=>a-b);
   if(all.length>2){const p=s.o.pair||all.slice(0,2);['Prva skupina','Druga skupina'].forEach((n,k)=>select(n,all.map(a=>[a,A.label(g,a)]),p[k],a=>{const q=[...p];if(q[1-k]===a)q[1-k]=q[k];q[k]=a;s.o.pair=q;again('Skupine');},area));}
  }
  if(s.test==='t1')input('Usporedna vrijednost',String(s.o.mu).replace('.',','),e=>{const q=StatJezgra.number(e.value);if(q===null){e.value=String(s.o.mu).replace('.',',');return report('Upiši broj.');}s.o.mu=q;report(asRead([e.value]));change('Usporedna vrijednost');},area);
  if(s.test==='corr')select('Koeficijent',[[0,'Pearsonov r'],[1,'Spearmanov ρ']],s.o.method,m=>{s.o.method=m;change('Koeficijent');},area);
  if(t.charts)select('Grafikon',t.charts.map((n,i)=>[i,n]),s.o.chart,i=>{s.o.chart=i;change('Grafikon');},area);
  select('Slika',[[0,'Grafikon i nalaz'],[1,'Tablica']],s.view,v=>{s.view=v;commit('Prikaz');},area);
  const more=el('div','',tools,'statMore');
  const equal={t2:'Jednake varijance',anova:'Jednake varijance',rm:'Sferičnost'}[s.test];
  if(equal)check(equal,s.o.equal,v=>{s.o.equal=v;change(equal);},more);
  check('Svijetla podloga (za ispis)',s.light,v=>{s.light=v;commit('Podloga');},more);
  check('Decimalna točka',s.dot,v=>{s.dot=v;commit('Decimalni znak');results();},more);
  results();
 }
 // APA symbols are marked in the text; here they become italics.
 function rich(text,parent){text.split(/\u0001(.*?)\u0002/).forEach((q,i)=>{if(q)i%2?el('em',q,parent):parent.append(q);});return parent;}
 function results(){
  panel.replaceChildren();const r=result(s);
  if(r.error){const b=group('Još nema rezultata',panel);el('p',r.error,b);return;}
  if(s.demo)el('p','Ovo su izmišljeni podaci za vježbu. Svoje dodaj u kartici Podaci.',panel,'statDemo');
  const say=group('Nalaz za rad',panel),said=el('div','',say,'statSaid');for(const t of r.sentence)rich(t,el('p','',said));
  const act=row(say);
  action(act,'Dodaj u tekst',()=>insert(r),'statMain');action(act,'Kopiraj nalaz i tablice',()=>copy(r,say));
  for(const t of r.tables){
   const box=group(t.title,panel),wrap=el('div','',box,'statTable');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t.title);
   const tb=el('table','',wrap),h=el('tr','',el('thead','',tb));for(const q of t.head)el('th',q,h).scope='col';
   const b=el('tbody','',tb);for(const q of t.rows){const tr=el('tr','',b);q.forEach((c,j)=>{const e=el(j||t.rows.length===1&&t.head[0].length<4?'td':'th',says(c),tr);if(e.localName==='th')e.scope='row';});}
   if(t.foot)el('small',t.foot,box);
  }
  const notes=group('Pretpostavke i oprez',panel),ul=el('ul','',notes,'statNotes');
  for(const n of [...r.notes].sort((a,b)=>'woi'.indexOf(a.kind[0])-'woi'.indexOf(b.kind[0]))){
   const li=el('li','',ul,'statNote '+n.kind);el('strong',{warn:'Pazi. ',ok:'U redu. ',info:''}[n.kind],li);li.append(n.text);
   if(n.go)action(li,'Otvori: '+A.test(n.go).name,()=>{choose(n.go);build();});
  }
  const out=row(panel);action(out,'Izvezi PNG',()=>canvas10('stats',s,2400).toBlob(b=>{if(b)download(b,'Grafikon.png');}));action(out,'Izvezi tablice (CSV)',()=>Studiji.exportState('stats',s));
 }
 // The sentence goes to the end of the note, with the picture of this sheet if the text does not show it yet.
 function insert(r){
  if(typeof editor==='undefined'||!commit('Nalaz u tekstu'))return;
  const n=paperID,has=!!editor.querySelector('[data-fig="'+n+'"]');if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  rich(r.sentence.join(' '),editor.appendChild(document.createElement('p')));
  if(!has){const fig=el('span','\u200b',editor);fig.dataset.fig=n;fig.contentEditable='false';el('br','',el('p','',editor));}
  recordText('figure');refreshArt(n);report('Nalaz'+(has?'':' i slika')+' su na kraju teksta u bilježnici.',true);
 }
 async function copy(r,parent){
  const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;'),em=t=>esc(t).replace(/\u0001/g,'<em>').replace(/\u0002/g,'</em>'),line='border-bottom:1px solid #000;padding:2px 8px;';
  const html=r.sentence.map(t=>'<p>'+em(t)+'</p>').join('')+r.tables.map(t=>'<p><b>'+esc(t.title)+'</b></p><table style="border-collapse:collapse;border-top:1px solid #000"><tr>'+t.head.map(h=>'<th style="'+line+'">'+esc(h)+'</th>').join('')+'</tr>'+t.rows.map((q,i)=>'<tr>'+q.map((c,j)=>'<td style="'+(i===t.rows.length-1?line:'padding:2px 8px;')+(j?'text-align:right':'')+'">'+esc(says(c))+'</td>').join('')+'</tr>').join('')+'</table>'+(t.foot?'<p>'+esc(t.foot)+'</p>':'')).join('');
  const text=r.sentence.map(A.plain).join('\n')+'\n\n'+r.tables.map(t=>[t.title,t.head.join('\t'),...t.rows.map(q=>q.map(says).join('\t')),t.foot].filter(Boolean).join('\n')).join('\n\n');
  try{
   if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write)await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})})]);
   else await navigator.clipboard.writeText(text);
   report('Kopirano. Zalijepi u svoj rad.',true);
  }catch{
   parent.querySelector('textarea')?.remove();const box=el('textarea','',parent);box.className='statPaste';box.readOnly=true;box.value=text;box.setAttribute('aria-label','Tekst za kopiranje');box.select();report('Preglednik ne dopušta kopiranje. Kopiraj označeni tekst.');
  }
 }

 // ----- guide
 function guideTab(){
  const box=el('div','',tools,'statGuide');let node=A.GUIDE;const steps=el('ol','',box);
  path.forEach((k,i)=>{const [name,next]=node.a[k],li=el('li','',steps);el('small',node.q,li);action(li,name,()=>{path=path.slice(0,i);build();}).setAttribute('aria-label',name+', promijeni odgovor');node=next;});
  if(node.q){const h=el('h3',node.q,box);h.tabIndex=-1;const list=el('div','',box,'statAnswers');node.a.forEach(([name],k)=>action(list,name,()=>{path=[...path,k];build();(tools.querySelector('h3'))?.focus({preventScroll:true});}));}
  else{
   const h=el('h3',node.test?A.test(node.test).name:'Ovoga ovdje nema',box);h.tabIndex=-1;el('p',node.why,box);const act=row(box);
   if(node.test)action(act,'Otvori ovu analizu',()=>{choose(node.test);if(node.method!==undefined)s.o.method=node.method;path=[];tab='test';commit(A.test(node.test).name);build('test');},'statMain');
   action(act,'Počni ispočetka',()=>{path=[];build();});
  }
  const tip=group('Prije odluke',panel);
  for(const t of ['Odaberi test prije nego što pogledaš rezultate. Isprobavanje testova dok p ne padne ispod 0,05 daje lažne nalaze.','Vodič pokriva uobičajene slučajeve. Ako ti je mentor ili nastavnik zadao postupak, drži se njega.','Uz p uvijek navedi veličinu učinka i interval: p ne govori koliko je razlika velika.'])el('p',t,tip);
 }
 build();
 return ()=>{tabs.remove();view.hidden=false;importing=false;draft='';};
}
Studiji.exporter('stats',s=>{if(s.closed)return toast('Podaci nisu uključeni u ovaj prikaz.');const r=result(s);if(r.error)return toast(r.error);const rows=A.csvRows(r);download(new Blob([Format13.csv([A.plain(r.sentence[0]||r.title)],[...r.sentence.slice(1).map(t=>[A.plain(t)]),[],...rows],-10)],{type:'text/csv;charset=utf-8'}),'Statistika.csv');});
// The three steps of the example note.
const example=()=>['desc','anova','reg'].map((id,i)=>{const s=A.initial();s.y=[4];A.fit(s,id);if(!i)s.g=-1;if(id==='reg')s.x=[2,3];return s;});
registerStudio10('stats',{initial:A.initial,valid:s=>s?.closed!==undefined?validClosed(s):A.valid(s),mount,paint:(c,s)=>paint(c,s),closed,example,describe:s=>{if(s.closed)return s.title+'. '+s.said.join(' ')+' Podaci nisu uključeni.';const r=result(s);return r.title+'. '+(r.error||r.sentence.map(A.plain).join(' '));}});
if(typeof module!=='undefined')module.exports={ticks,result,example,validClosed,closed};
})();
