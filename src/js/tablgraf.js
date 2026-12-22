'use strict';
// Studio Tablica: charts. What a chart shows (data), its drawing on any 2D context and its parts of an .xlsx file. No DOM, so it is tested in Node.
//  chart {k: kind, t: title, x, y: names of the axes, l: labels (range), s: [{n: name (cell), v: values (range)}], r: 1 = trend line, f: 1 = shown in the note}
//  picture {k,t,x,y,l:[text],s:[{n,v:[number|null]}],d?:[text],p?:[number],tr?:[x1,y1,x2,y2,text],q?:1,m?:1,e?:text}: values without the cells, enough for drawing.
const TablGraf=(()=>{
 const J=TablJezgra,F=TablFormat;
 const KINDS=[['col','Stupčasti'],['stack','Složeni stupci'],['bar','Vodoravni stupci'],['line','Linijski'],['pie','Kružni'],['dot','Raspršenje (x, y)']],LIMIT={charts:10,series:6,points:1000,slices:6,text:120};
 const INK='#1b1e22',DIM='#565e66',LINES='#d9dde1',BG='#ffffff',SERIES=['#1f8a6b','#b07a1e','#2f6cc0','#c4513c','#7d55b0','#6b8420'],REST='#7a828a';
 const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o),only=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k)),line=(v,n=LIMIT.text)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f]/.test(v),kind=k=>KINDS.some(q=>q[0]===k);
 const listOf=(v,n,fn)=>Array.isArray(v)&&v.length<=n&&v.every(fn),num=v=>typeof v==='number'&&Number.isFinite(v);

 // ---------- references ----------
 const readOne=t=>{if(typeof t!=='string'||!t||t.length>100)return null;let q;try{q=J.lex(t);}catch{return null;}return q.length===1&&q[0].t==='ref'?q[0].v:null;};
 // What the student typed or what a file holds -> the stored form (no $, no name of its own sheet); null when it is not one row or one column.
 function range(t,own,cell=false){
  const q=readOne(String(t).trim().replace(/^=/,''));if(!q)return null;const b=J.box(q);if(b[0]!==b[2]&&b[1]!==b[3]||cell&&(b[0]!==b[2]||b[1]!==b[3]))return null;
  const free=p=>p&&[p[0],p[1],q.k==='cols',q.k==='rows'];return J.writeRef({...q,s:q.s===null||q.s.toLowerCase()===own.toLowerCase()?null:q.s,a:free(q.a),b:free(q.b)});
 }
 const goodRef=t=>!!readOne(t);
 const valid=g=>only(g,['k','t','x','y','l','s','r','f'])&&kind(g.k)&&line(g.t)&&line(g.x)&&line(g.y)&&(g.l===''||goodRef(g.l))&&(g.r===undefined||g.r===1)&&(g.f===undefined||g.f===1)&&g.s.length>0&&
  listOf(g.s,LIMIT.series,q=>only(q,['n','v'])&&(q.n===''||goodRef(q.n))&&goodRef(q.v));
 const validPicture=p=>only(p,['k','t','x','y','l','s','d','p','tr','q','m','e'])&&kind(p.k)&&line(p.t)&&line(p.x)&&line(p.y)&&listOf(p.l,LIMIT.points,q=>line(q))&&listOf(p.s,LIMIT.series,q=>only(q,['n','v'])&&line(q.n)&&listOf(q.v,LIMIT.points,v=>v===null||num(v)))&&
  (p.d===undefined||listOf(p.d,LIMIT.points,q=>line(q)))&&(p.p===undefined||listOf(p.p,LIMIT.points,v=>v===null||num(v)))&&(p.tr===undefined||Array.isArray(p.tr)&&p.tr.length===5&&p.tr.slice(0,4).every(num)&&line(p.tr[4]))&&(p.q===undefined||p.q===1)&&(p.m===undefined||p.m===1)&&(p.e===undefined||line(p.e));

 // ---------- from the selection ----------
 // The first row names the series when it holds text (or years) over numbers; the first column holds the labels when it is not made of plain numbers.
 function make(s,si,[r1,c1,r2,c2],get,kindOf){
  const cells=s.sheets[si].cells,fmt=(r,c)=>{const e=cells[J.addr(r,c)];return Array.isArray(e)?s.styles[e[1]].n||'':'';},at=(r,c)=>get(si,r,c)??null,isNum=(r,c)=>typeof at(r,c)==='number',isText=(r,c)=>typeof at(r,c)==='string'&&at(r,c)!=='';
  // One cell stands for the filled block around it.
  if(r1===r2&&c1===c2){const row=r=>{for(let c=c1;c<=c2;c++)if(at(r,c)!==null)return true;return false;},col=c=>{for(let r=r1;r<=r2;r++)if(at(r,c)!==null)return true;return false;};for(let go=true,n=0;go&&n++<4000;){go=false;if(r1&&row(r1-1)){r1--;go=true;}if(row(r2+1)){r2++;go=true;}if(c1&&col(c1-1)){c1--;go=true;}if(col(c2+1)){c2++;go=true;}}}
  // Rows and columns without anything at the edges are left out.
  let R=-1,C=-1,A=Infinity,B=Infinity;for(const a in cells){const [r,c]=J.parseAddr(a);if(r<r1||r>r2||c<c1||c>c2||at(r,c)===null)continue;R=Math.max(R,r);C=Math.max(C,c);A=Math.min(A,r);B=Math.min(B,c);}
  if(R<0)return null;[r1,c1,r2,c2]=[A,B,R,C];
  // A title above the table is not a part of it.
  const filled=r=>{let n=0;for(let c=c1;c<=c2;c++)if(at(r,c)!==null)n++;return n;};while(r2>r1&&c2>c1&&filled(r1)<2)r1++;
  let head=false,side=false;for(let c=c1;c<=c2;c++)if(isText(r1,c)&&r2>r1)head=true;
  const years=(list)=>list.length>1&&list.every((v,i)=>Number.isInteger(v)&&v>=1800&&v<=2200&&(!i||v===list[i-1]+1));
  const first=[];for(let r=r1+(head?1:0);r<=r2;r++){if(!isNum(r,c1)||F.isDate(fmt(r,c1)))side=true;else first.push(at(r,c1));}
  if(!side&&c2>c1&&(kindOf==='dot'||years(first)))side=true;if(c1===c2)side=false;
  const top=r1+(head?1:0),left=c1+(side?1:0),series=[],ref=(a,b,c,d)=>J.addr(a,b)+(a===c&&b===d?'':':'+J.addr(c,d));
  // A last row that adds up the others would hide them, so it is left out; the student can widen the range.
  let end=r2;const sums=c=>{const f=J.rawOf(cells[J.addr(r2,c)]);return typeof f==='string'&&/^=(SUM|SUBTOTAL)\(/.test(f);};if(r2-top>1){let n=0,all=0;for(let c=left;c<=c2;c++)if(at(r2,c)!==null){all++;if(sums(c))n++;}if(all&&n>=all/2)end--;}
  for(let c=left;c<=c2&&series.length<LIMIT.series;c++){let any=false;for(let r=top;r<=end&&!any;r++)any=isNum(r,c);if(any)series.push({n:head&&at(r1,c)!==null?J.addr(r1,c):'',v:ref(top,c,end,c)});}
  // Shares next to amounts would lie flat on the axis, so they are left out; they can be added as a chart of their own.
  const share=q=>fmt(J.box(readOne(q.v))[0],J.box(readOne(q.v))[1]).includes('%');if(series.some(share)&&!series.every(share))for(let i=series.length;i--;)if(share(series[i]))series.splice(i,1);
  // A table with its data in one row
  if(series.length&&end===top&&c2-left>0&&!head){series.length=0;series.push({n:side?J.addr(top,c1):'',v:ref(top,left,top,c2)});return {k:kindOf||'col',t:'',x:'',y:'',l:'',s:series};}
  if(!series.length)return null;const x=side&&head&&isText(r1,c1)?String(at(r1,c1)).slice(0,LIMIT.text):'',k=kindOf||'col';
  return {k,t:'',x:k==='pie'?'':x,y:'',l:side?ref(top,c1,end,c1):'',s:k==='pie'?series.slice(0,1):series};
 }

 // ---------- values ----------
 // Cells of a range in order; whole rows and columns end with the used part.
 function cellsOf(s,si,t){
  const q=readOne(t);if(!q)return [];const at=q.s===null?si:s.sheets.findIndex(w=>w.name.toLowerCase()===q.s.toLowerCase());if(at<0)return [];const b=J.box(q);
  if(q.k!=='cell'){let R=0,C=0;for(const a in s.sheets[at].cells){const p=J.parseAddr(a);R=Math.max(R,p[0]);C=Math.max(C,p[1]);}b[2]=Math.min(b[2],R);b[3]=Math.min(b[3],C);}
  const out=[],down=b[0]!==b[2];for(let i=down?b[0]:b[1];i<=(down?b[2]:b[3])&&out.length<=LIMIT.points*4;i++)out.push(down?[at,i,b[1]]:[at,b[0],i]);return out;
 }
 const clean=t=>String(t).replace(/[\u0000-\u001f]+/g,' ').slice(0,LIMIT.text);
 const general=(v,d=2)=>F.show(J.round(v,d),'#,##0'+(d?'.'+'#'.repeat(d):'')).text.replace(/,$/,'');
 // get(si,r,c) returns a value, undefined while it is being calculated. Returns {p: picture, bad, late, cut, show(series, i)}.
 function data(s,si,g,get){
  const fmt=([q,r,c])=>{const e=s.sheets[q].cells[J.addr(r,c)];return Array.isArray(e)?s.styles[e[1]].n||'':'';},text=p=>{const v=get(...p);return v===null||v===undefined?'':clean(J.isErr(v)?v.code:F.show(v,fmt(p)).text);};
  let late=false,bad=0,cut=false;const pie=g.k==='pie',from=g.s.slice(0,pie?1:LIMIT.series).map(q=>({q,cells:cellsOf(s,si,q.v)})),names=g.l?cellsOf(s,si,g.l):[],n=Math.max(...from.map(q=>q.cells.length),0);
  // Rows hidden by hand or by the filter are not drawn, as in other programs.
  const hide=s.sheets.map(q=>new Set(q.hide||[])),down=q=>q&&q.length>1&&q[0][1]!==q[1][1],index=[];
  for(let i=0;i<n;i++){const c=from[0]?.cells;if(down(c)&&c[i]&&hide[c[i][0]].has(c[i][1]))continue;if(index.length>=LIMIT.points){cut=true;break;}index.push(i);}
  const value=p=>{if(!p)return null;const v=get(...p);if(v===undefined){late=true;return null;}if(typeof v==='number')return v;if(v!==null&&v!=='')bad++;return null;};
  const p={k:g.k,t:g.t,x:g.x,y:g.y,l:index.map(i=>names[i]?text(names[i]):g.k==='dot'?'':String(i+1)),s:from.map((q,j)=>({n:(q.q.n&&cellsOf(s,si,q.q.n)[0]?text(cellsOf(s,si,q.q.n)[0]):'')||'Niz '+(j+1),v:index.map(i=>value(q.cells[i]))}))};
  let share=index.map(i=>from[0].cells[i]).find(q=>q&&typeof get(...q)==='number');share=!!share&&fmt(share).includes('%');if(share)p.q=1;
  if(g.k==='dot'){const x=index.map(i=>names[i]?get(...names[i]):i+1);p.p=x.map(v=>typeof v==='number'?v:null);bad+=x.filter(v=>typeof v==='string'&&v!==''||J.isErr(v)).length;p.l=[];if(g.r&&p.s[0])trend(p);}
  if(pie){
   const v=p.s[0]?.v||[];if(v.some(q=>q<0))p.e='Kružni grafikon ne može prikazati negativne vrijednosti.';
   else if(v.length>LIMIT.slices){const k=LIMIT.slices-1;p.s[0].v=[...v.slice(0,k),v.slice(k).reduce((a,b)=>a+(b||0),0)];p.l=[...p.l.slice(0,k),'Ostalo ('+(v.length-k)+')'];p.m=1;}
   const sum=p.s[0]?.v.reduce((a,b)=>a+(b||0),0);if(!p.e&&sum>0)p.d=p.s[0].v.map(q=>general(100*(q||0)/sum,1)+' %');
  }else if(p.s.length===1&&index.length<=12&&(g.k==='col'||g.k==='bar'))p.d=index.map(i=>from[0].cells[i]?text(from[0].cells[i]):'');
  if(!p.e&&!p.s.some(q=>q.v.some(v=>v!==null)))p.e=late?'Računam…':'Nema brojeva za prikaz.';
  return {p,bad,late,cut,index,label:i=>g.k==='dot'?(names[index[i]]?text(names[index[i]]):String(i+1)):p.l[i],show:(j,i)=>from[j]?.cells[index[i]]?text(from[j].cells[index[i]]):''};
 }
 // Least squares line through the points of the first series.
 function trend(p){
  const q=p.p.map((x,i)=>[x,p.s[0].v[i]]).filter(v=>v[0]!==null&&v[1]!==null),n=q.length;if(n<2)return;const mx=q.reduce((a,v)=>a+v[0],0)/n,my=q.reduce((a,v)=>a+v[1],0)/n;let xx=0,xy=0,yy=0;for(const [x,y] of q){xx+=(x-mx)**2;xy+=(x-mx)*(y-my);yy+=(y-my)**2;}
  if(!(xx>0))return;const b=xy/xx,a=my-b*mx,lo=Math.min(...q.map(v=>v[0])),hi=Math.max(...q.map(v=>v[0])),w=v=>general(v,Math.max(2,Math.min(8,3-Math.ceil(Math.log10(Math.abs(v)||1)))));
  p.tr=[lo,a+b*lo,hi,a+b*hi,'y = '+w(b)+'x'+(Math.abs(a)>1e-9*Math.max(Math.abs(my),1e-300)?(a<0?' - ':' + ')+w(Math.abs(a)):'')+(yy>0?', R² = '+general(xy*xy/xx/yy,4):'')];
 }

 // ---------- drawing ----------
 function ticks(lo,hi,n){
  // Values that differ only in the last binary digits (0,3 and 0,1+0,2) count as equal: a step that small would never reach the end.
  if(!(hi-lo>Math.max(Math.abs(lo),Math.abs(hi))*1e-8+1e-300)){const d=Math.abs(lo)*.1||1;lo-=d;hi+=d;}if(!Number.isFinite(hi-lo))return [lo,0,hi];
  const raw=(hi-lo)/n,e=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*e).find(k=>k>=raw*.999),out=[];
  for(let i=Math.floor(lo/step+1e-9);i<=Math.ceil(hi/step-1e-9);i++)out.push(Number((i*step).toPrecision(12)));return out;
 }
 const wording=(list,share)=>{const k=share?100:1,d=Math.min(8,Math.max(...list.map(v=>{const t=String(Number((v*k).toPrecision(10)));return /e-/.test(t)?8:(t.split('.')[1]||'').length;})));return v=>Math.abs(v*k)>=1e12?J.general(v*k):F.show(J.round(v*k,d),'#,##0'+(d?'.'+'0'.repeat(d):'')).text+(share?' %':'');};
 // Shapes tell the series apart also on a black and white print.
 function sign(c,j,x,y,r){
  c.beginPath();if(j===1)c.rect(x-r*.9,y-r*.9,r*1.8,r*1.8);else if(j===2){c.moveTo(x,y-r*1.15);c.lineTo(x+r*1.1,y+r*.85);c.lineTo(x-r*1.1,y+r*.85);c.closePath();}else if(j===3){c.moveTo(x,y-r*1.25);c.lineTo(x+r*1.25,y);c.lineTo(x,y+r*1.25);c.lineTo(x-r*1.25,y);c.closePath();}
  else if(j===4){c.moveTo(x,y+r*1.15);c.lineTo(x+r*1.1,y-r*.85);c.lineTo(x-r*1.1,y-r*.85);c.closePath();}else if(j===5){const w=r*.45;c.rect(x-w,y-r*1.2,w*2,r*2.4);c.rect(x-r*1.2,y-w,r*2.4,w*2);}else c.arc(x,y,r,0,2*Math.PI);
  c.strokeStyle=BG;c.lineWidth=2;c.stroke();c.fillStyle=SERIES[j];c.fill();
 }
 // Draws picture p into 0,0,W,H. Returns {hits, seen}: where the values are, and the texts exactly as they were drawn.
 function draw(c,p,W,H,{size=n=>n,note='',corner=''}={}){
  const f=size(12),big=size(15),seen={t:'',x:'',y:'',l:p.l.map(()=>''),n:p.s.map(()=>''),d:null,tr:''},hits=[],pad=14;
  const font=(n,b)=>{c.font=(b?'600 ':'')+n+'px DM, sans-serif';},wide=t=>c.measureText(t).width;
  const text=(t,x,y,max,align='left',col=INK,n=f,b=false)=>{font(n,b);let q=String(t);if(wide(q)>max){while(q.length>1&&wide(q+'…')>max)q=q.slice(0,-1);q=q.trimEnd()+'…';}c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(q,x,y);return q;};
  const rule=(x1,y1,x2,y2,col=LINES,w=1)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke();};
  c.fillStyle=BG;c.fillRect(0,0,W,H);let y=pad;
  const heading=p.t||(p.s.length===1?p.s[0].n:'');let right=W-2*pad;if(corner){font(f);const w=wide(corner);text(corner,W-pad,y+big/2,w+1,'right',DIM);right-=w+12;}
  if(heading){const q=text(heading,pad,y+big/2,right,'left',INK,big,true);if(p.t)seen.t=q;else seen.n[0]=q;}if(heading||corner)y+=big+9;
  let bottom=H-10;if(note){text(note,pad,bottom-f/2,W-2*pad,'left',DIM);bottom-=f+6;}
  if(p.e){text(p.e,W/2,(y+bottom)/2,W-2*pad,'center',DIM,size(14));return {hits,seen};}
  // legend
  if(p.k!=='pie'&&p.s.length>1){font(f);let x=pad;const most=W-2*pad;p.s.forEach((q,j)=>{font(f);const w=Math.min(wide(q.n),most-20);if(x>pad&&x+18+w>W-pad){x=pad;y+=f+7;}const m=y+f/2;if(p.k==='line'){rule(x,m,x+14,m,SERIES[j],2);sign(c,j,x+7,m,4);}else if(p.k==='dot')sign(c,j,x+6,m,4.5);else{c.fillStyle=SERIES[j];c.fillRect(x+1,m-5,11,11);}seen.n[j]=text(q.n,x+20,m,most-20);x+=20+w+16;});y+=f+10;}
  if(p.k==='pie')return pie();
  const across=p.k==='bar',dots=p.k==='dot',stack=p.k==='stack',bars=across||stack||p.k==='col',n=dots?p.p.length:p.l.length;
  const upper=across?p.x:p.y,lower=across?p.y:p.x;if(upper){seen[across?'x':'y']=text(upper,pad,y+f/2,W-2*pad,'left',DIM);y+=f+8;}if(lower){seen[across?'y':'x']=text(lower,W/2,bottom-f/2,W-2*pad,'center',DIM);bottom-=f+6;}
  let lo=Infinity,hi=-Infinity;const reach=v=>{if(v<lo)lo=v;if(v>hi)hi=v;};
  if(stack)for(let i=0;i<n;i++){let a=0,b=0;for(const q of p.s){const v=q.v[i]||0;if(v>0)a+=v;else b+=v;}reach(a);reach(b);}else for(const q of p.s)for(const v of q.v)if(v!==null)reach(v);
  if(p.tr){reach(p.tr[1]);reach(p.tr[3]);}if(bars){reach(0);}
  if(across){
   const top=y,base=bottom-f-8;font(f);const side=Math.min(W*.36,Math.max(0,...p.l.map(wide)))+pad+8,ends=p.d?Math.min(W*.2,Math.max(...p.d.map(wide)))+10:0,x1=W-pad-Math.max(ends,10),T=ticks(lo,hi,Math.max(2,Math.floor((x1-side)/(f*6)))),say=wording(T,p.q),X=v=>side+(v-T[0])/(T.at(-1)-T[0])*(x1-side),h=(base-top)/n,every=Math.ceil((f+3)/h);
   for(const v of T){rule(X(v),top,X(v),base,v===0?DIM:LINES);text(say(v),X(v),base+f/2+5,(x1-side)/Math.max(1,T.length-1)-6,'center',DIM);}
   const t=Math.min(24,(h*.76)/p.s.length);
   for(let i=0;i<n;i++){const mid=top+h*(i+.5);if(i%every===0)seen.l[i]=text(p.l[i],side-8,mid,side-pad-8,'right');hits.push([0,top+h*i,W,top+h*(i+1),i]);p.s.forEach((q,j)=>{const v=q.v[i];if(v===null)return;const at=mid-t*p.s.length/2+j*t;bar(Math.min(X(0),X(v)),at+1,Math.max(1,Math.abs(X(v)-X(0))),Math.max(1,t-2),SERIES[j],v<0?'l':'r');if(p.d&&h>f+2){(seen.d||=p.l.map(()=>''))[i]=text(p.d[i],v<0?X(0)+6:X(v)+6,mid,Math.max(20,W-(v<0?X(0):X(v))-10));}});}
   return {hits,seen};
  }
  const base=bottom-f-9,T=ticks(lo,hi,Math.max(2,Math.min(6,Math.floor((base-y)/(f*2.6))))),say=wording(T,p.q);font(f);const x0=pad+Math.max(...T.map(v=>wide(say(v))))+8,x1=W-pad-4,top=y+f/2,Y=v=>base-(v-T[0])/(T.at(-1)-T[0])*(base-top);
  for(const v of T){rule(x0,Y(v),x1,Y(v),v===0&&T[0]<0?DIM:LINES);text(say(v),x0-7,Y(v),x0-pad,'right',DIM);}
  if(dots){
   const xs=p.p.filter(v=>v!==null);if(p.tr)xs.push(p.tr[0],p.tr[2]);const U=ticks(Math.min(...xs),Math.max(...xs),Math.max(2,Math.min(8,Math.floor((x1-x0)/(f*5))))),w=wording(U),X=v=>x0+8+(v-U[0])/(U.at(-1)-U[0])*(x1-x0-22);rule(x0,base,x1,base,DIM);
   for(const v of U){rule(X(v),base,X(v),base+4,DIM);text(w(v),X(v),base+f/2+6,(x1-x0)/U.length,'center',DIM);}
   if(p.tr){c.beginPath();c.moveTo(X(p.tr[0]),Y(p.tr[1]));c.lineTo(X(p.tr[2]),Y(p.tr[3]));c.strokeStyle=INK;c.lineWidth=1.5;c.setLineDash?.([6,4]);c.stroke();c.setLineDash?.([]);}
   p.s.forEach((q,j)=>q.v.forEach((v,i)=>{if(v===null||p.p[i]===null)return;const a=X(p.p[i]),b=Y(v);sign(c,j,a,b,n>250?3:4.5);hits.push([a-14,b-14,a+14,b+14,i,j]);}));
   if(p.tr){font(f);const a=Math.min(wide(p.tr[4])+12,x1-x0-8),up=Y(p.tr[1])>Y(p.tr[3]);c.fillStyle=BG;c.fillRect(up?x0+4:x1-a-4,top-f/2-1,a,f+6);seen.tr=text(p.tr[4],up?x0+10:x1-a+2,top+2,a-10);}
   return {hits,seen};
  }
  const band=(x1-x0)/Math.max(1,n),every=Math.max(1,Math.ceil(f*3.4/band)),X=i=>x0+band*(i+.5);
  for(let i=0;i<n;i+=every)seen.l[i]=text(p.l[i],X(i),base+f/2+6,band*every-6,'center');
  for(let i=0;i<n;i++)hits.push([x0+band*i,0,x0+band*(i+1),H,i]);
  if(p.k==='line'){
   p.s.forEach((q,j)=>{c.beginPath();let on=false;q.v.forEach((v,i)=>{if(v===null){on=false;return;}if(on)c.lineTo(X(i),Y(v));else c.moveTo(X(i),Y(v));on=true;});c.strokeStyle=SERIES[j];c.lineWidth=2;c.lineJoin=c.lineCap='round';c.stroke();
    const step=band<11?Math.ceil(26/band):1;q.v.forEach((v,i)=>{if(v!==null&&(i%step===0||i===n-1||q.v[i-1]===null&&q.v[i+1]===null))sign(c,j,X(i),Y(v),4);});});
  }else if(stack){
   const w=Math.max(1,Math.min(40,band*.7));for(let i=0;i<n;i++){let a=0,b=0;p.s.forEach((q,j)=>{const v=q.v[i];if(!v)return;const from=v>0?a:b,to=from+v;if(v>0)a=to;else b=to;const h=Math.abs(Y(to)-Y(from));c.fillStyle=SERIES[j];c.fillRect(X(i)-w/2,Math.min(Y(from),Y(to))+(h>4?1:0),w,Math.max(.8,h-(h>4?2:0)));});}
  }else{
   const w=Math.min(p.s.length===1?40:24,band*.78/p.s.length);
   p.s.forEach((q,j)=>q.v.forEach((v,i)=>{if(v===null)return;const at=X(i)-w*p.s.length/2+j*w,gap=w>5?1:0;bar(at+gap,Math.min(Y(0),Y(v)),Math.max(.8,w-2*gap),Math.max(1,Math.abs(Y(v)-Y(0))),SERIES[j],v<0?'b':'t');font(f);if(p.d&&wide(p.d[i])<band-4)(seen.d||=p.l.map(()=>''))[i]=text(p.d[i],X(i),v<0?Y(v)+f*.8:Y(v)-f*.75,band);}));
  }
  rule(x0,Y(Math.max(T[0],0)),x1,Y(Math.max(T[0],0)),DIM);
  return {hits,seen};
  // Rounded only at the end of the value, square on the axis.
  function bar(x,at,w,h,col,end){const r=Math.min(4,w/2,h);c.fillStyle=col;c.beginPath();if(c.roundRect)c.roundRect(x,at,w,h,{t:[r,r,0,0],b:[0,0,r,r],r:[0,r,r,0],l:[r,0,0,r]}[end]);else c.rect(x,at,w,h);c.fill();}
  function pie(){
   const v=p.s[0].v.map(q=>q||0),sum=v.reduce((a,b)=>a+b,0);if(!(sum>0)){text('Nema brojeva za prikaz.',W/2,(y+bottom)/2,W-2*pad,'center',DIM);return {hits,seen};}
   const r=Math.max(20,Math.min((bottom-y)/2-2,W*.24)),cx=pad+r+4,cy=(y+bottom)/2,x=cx+r+22,row=Math.min(f*2,(bottom-y)/v.length);let a=-Math.PI/2;seen.d=v.map(()=>'');
   v.forEach((q,i)=>{const b=a+q/sum*2*Math.PI,col=p.m&&i===v.length-1?REST:SERIES[i];if(q){c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,r,a,b);c.closePath();c.fillStyle=col;c.fill();c.strokeStyle=BG;c.lineWidth=2;c.stroke();}const m=cy+(i-(v.length-1)/2)*row;c.fillStyle=col;c.fillRect(x,m-6,12,12);font(f,true);const w=wide(p.d[i]);seen.d[i]=text(p.d[i],x+20,m,W-x-20-pad,'left',INK,f,true);seen.l[i]=text(p.l[i],x+20+w+8,m,Math.max(20,W-x-28-w-pad));hits.push([x-6,m-row/2,W,m+row/2,i],{pie:[cx,cy,r,a,b],i});a=b;});return {hits,seen};
  }
 }
 // The value under a point: [index, series or undefined], or null.
 function under(hits,x,y){
  let best=null,near=Infinity;for(const q of hits){
   if(q.pie){const [cx,cy,r,a,b]=q.pie;if(Math.hypot(x-cx,y-cy)>r)continue;let t=Math.atan2(y-cy,x-cx);while(t<a)t+=2*Math.PI;if(t<=b)return [q.i];continue;}
   if(x<q[0]||x>q[2]||y<q[1]||y>q[3])continue;const d=q.length>5?Math.hypot(x-(q[0]+q[2])/2,y-(q[1]+q[3])/2):0;if(d<near){near=d;best=q;}
  }
  return best&&[best[4],best[5]];
 }
 // For someone else: only what the picture shows. Values are rounded to about half a point of the picture and cut or missing texts stay so.
 function closed(p,seen){
  const flat=[...p.s.flatMap(q=>q.v),...(p.tr?[p.tr[1],p.tr[3]]:[])].filter(v=>v!==null),grid=list=>{const lo=Math.min(0,...list),hi=Math.max(0,...list),e=(hi-lo)/500||1,s=10**Math.floor(Math.log10(e));return v=>v===null?null:Number((Math.round(v/s)*s).toPrecision(12));};
  const tight=list=>{const lo=Math.min(...list),hi=Math.max(...list),e=(hi-lo)/300||Math.abs(lo)/300||1,s=10**Math.floor(Math.log10(e));return v=>v===null?null:Number((Math.round(v/s)*s).toPrecision(12));};
  const zero=['col','bar','stack'].includes(p.k),sum=p.k==='pie'?p.s[0].v.reduce((a,b)=>a+(b||0),0):0,Y=p.k==='pie'?v=>sum>0&&v!==null?J.round(100*v/sum,1):0:zero?grid(flat):tight(flat);
  const out={k:p.k,t:seen.t,x:seen.x,y:seen.y,l:seen.l,s:p.s.map((q,j)=>({n:seen.n[j],v:p.e?[]:q.v.map(Y)}))};if(p.e){out.e=p.e;out.l=[];return out;}
  if(seen.d&&p.d)out.d=seen.d;if(p.p){const xs=p.p.filter(v=>v!==null),X=tight(xs.length?xs:[0]);out.p=p.p.map(X);if(p.tr)out.tr=[X(p.tr[0]),Y(p.tr[1]),X(p.tr[2]),Y(p.tr[3]),seen.tr];}
  if(p.q)out.q=1;if(p.m)out.m=1;return out;
 }
 const nameOf=k=>KINDS.find(q=>q[0]===k)[1].toLowerCase();
 function describe(p){
  if(p.e)return 'Grafikon ('+nameOf(p.k)+'). '+p.e;const head='Grafikon ('+nameOf(p.k)+')'+(p.t?': '+p.t:'')+'. ',n=v=>general(v*(p.q?100:1),4)+(p.q?' %':''),many=(p.p||p.l).length;
  return head+p.s.map((q,j)=>{const v=q.v.filter(w=>w!==null);if(p.k==='pie')return p.l.map((l,i)=>l+' '+p.d[i]).join('; ');if(!v.length)return q.n+': nema brojeva';return (q.n||'Niz '+(j+1))+': '+(many<=12&&!p.p?q.v.map((w,i)=>w===null?'':(p.l[i]||i+1)+' '+n(w)).filter(Boolean).join(', '):v.length+' vrijednosti od '+n(Math.min(...v))+' do '+n(Math.max(...v)));}).join('. ')+(p.tr?'. Pravac: '+p.tr[4]:'')+'.';
 }

 // ---------- .xlsx ----------
 const NS='http://schemas.openxmlformats.org/',HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
 const rgb=h=>'<a:solidFill><a:srgbClr val="'+h.slice(1).toUpperCase()+'"/></a:solidFill>';
 // One chart part. get as in data(); the values are written too, so that programs which do not calculate also show the chart.
 function write(s,si,g,get,esc){
  const d=data(s,si,g,get),full=t=>{const q=readOne(t),fix=p=>p&&[p[0],p[1],true,true];return esc(J.writeRef({...q,s:q.s??s.sheets[si].name,a:fix(q.a),b:fix(q.b)}));};
  const all=t=>cellsOf(s,si,t),value=p=>{const v=get(...p);return v===undefined?null:v;},fmt=p=>{const e=p&&s.sheets[p[0]].cells[J.addr(p[1],p[2])];return Array.isArray(e)&&s.styles[e[1]].n||'General';};
  const numbers=t=>{const q=all(t);return '<c:numRef><c:f>'+full(t)+'</c:f><c:numCache><c:formatCode>'+esc(fmt(q[0]))+'</c:formatCode><c:ptCount val="'+q.length+'"/>'+q.map((p,i)=>typeof value(p)==='number'?'<c:pt idx="'+i+'"><c:v>'+value(p)+'</c:v></c:pt>':'').join('')+'</c:numCache></c:numRef>';};
  const words=t=>{const q=all(t);return '<c:strRef><c:f>'+full(t)+'</c:f><c:strCache><c:ptCount val="'+q.length+'"/>'+q.map((p,i)=>{const v=value(p);return v===null||v===''?'':'<c:pt idx="'+i+'"><c:v>'+esc(J.isErr(v)?v.code:F.show(v,fmt(p)==='General'?'':fmt(p)).text)+'</c:v></c:pt>';}).join('')+'</c:strCache></c:strRef>';};
  const labels=t=>all(t).every(p=>typeof value(p)==='number'||value(p)===null)?numbers(t):words(t),title=(t,b)=>t?'<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="'+(b?1400:1000)+'" b="'+ +b+'"/></a:pPr><a:r><a:rPr lang="hr-HR" sz="'+(b?1400:1000)+'" b="'+ +b+'"/><a:t>'+esc(t)+'</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>':'';
  const pie=g.k==='pie',dot=g.k==='dot',lineKind=g.k==='line',MARK=['circle','square','triangle','diamond','triangle','plus'];
  const series=g.s.slice(0,pie?1:LIMIT.series).map((q,j)=>'<c:ser><c:idx val="'+j+'"/><c:order val="'+j+'"/><c:tx>'+(q.n?words(q.n):'<c:v>'+esc(d.p.s[j].n)+'</c:v>')+'</c:tx>'+
   (pie?'':'<c:spPr>'+(dot?'<a:ln w="19050"><a:noFill/></a:ln>':lineKind?'<a:ln w="25400" cap="rnd">'+rgb(SERIES[j])+'<a:round/></a:ln>':rgb(SERIES[j]))+'</c:spPr>')+
   (lineKind||dot?'<c:marker><c:symbol val="'+MARK[j]+'"/><c:size val="7"/><c:spPr>'+rgb(SERIES[j])+'<a:ln w="9525">'+rgb(BG)+'</a:ln></c:spPr></c:marker>':pie?'':'<c:invertIfNegative val="0"/>')+
   (pie?all(q.v).slice(0,200).map((_,i)=>'<c:dPt><c:idx val="'+i+'"/><c:bubble3D val="0"/><c:spPr>'+rgb(i<SERIES.length?SERIES[i]:REST)+'<a:ln w="19050">'+rgb(BG)+'</a:ln></c:spPr></c:dPt>').join('')+'<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="0"/></c:dLbls>':'')+
   (dot&&g.r&&!j?'<c:trendline><c:spPr><a:ln w="15875">'+rgb(INK)+'<a:prstDash val="dash"/></a:ln></c:spPr><c:trendlineType val="linear"/><c:dispRSqr val="1"/><c:dispEq val="1"/></c:trendline>':'')+
   (g.l?dot?'<c:xVal>'+labels(g.l)+'</c:xVal>':'<c:cat>'+labels(g.l)+'</c:cat>':'')+(dot?'<c:yVal>':'<c:val>')+numbers(q.v)+(dot?'</c:yVal>':'</c:val>')+(lineKind||dot?'<c:smooth val="0"/>':'')+'</c:ser>').join('');
  const across=g.k==='bar',axes='<c:axId val="111"/><c:axId val="222"/>',faint='<c:spPr><a:ln w="9525">'+rgb(LINES)+'</a:ln></c:spPr>',axis=(tag,id,other,pos,name,more,rest='')=>'<c:'+tag+'><c:axId val="'+id+'"/><c:scaling><c:orientation val="'+(across&&tag==='catAx'?'maxMin':'minMax')+'"/></c:scaling><c:delete val="0"/><c:axPos val="'+pos+'"/>'+more+title(name,false)+'<c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="'+(across&&tag==='valAx'?'nextTo':'low')+'"/><c:spPr><a:ln w="9525">'+rgb('#8a929a')+'</a:ln></c:spPr><c:crossAx val="'+other+'"/><c:crosses val="'+(across&&tag==='valAx'?'max':'autoZero')+'"/>'+rest+'</c:'+tag+'>';
  const body=pie?'<c:pieChart><c:varyColors val="1"/>'+series+'<c:firstSliceAng val="0"/></c:pieChart>':dot?'<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>'+series+axes+'</c:scatterChart>':lineKind?'<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>'+series+'<c:marker val="1"/>'+axes+'</c:lineChart>':
   '<c:barChart><c:barDir val="'+(across?'bar':'col')+'"/><c:grouping val="'+(g.k==='stack'?'stacked':'clustered')+'"/><c:varyColors val="0"/>'+series+'<c:gapWidth val="60"/>'+(g.k==='stack'?'<c:overlap val="100"/>':'')+axes+'</c:barChart>';
  const grid='<c:majorGridlines>'+faint+'</c:majorGridlines>',scales=pie?'':dot?axis('valAx',111,222,'b',g.x,'','<c:crossBetween val="midCat"/>')+axis('valAx',222,111,'l',g.y,grid,'<c:crossBetween val="midCat"/>'):axis('catAx',111,222,across?'l':'b',g.x,'','<c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>')+axis('valAx',222,111,across?'b':'l',g.y,grid,'<c:crossBetween val="between"/>');
  // Without a title of its own a single series is titled by its name; the title is linked to that cell, so it stays automatic.
  const auto=!g.t&&(g.s.length===1||pie)&&g.s[0].n,head=g.t?title(g.t,true):auto?'<c:title><c:tx>'+words(auto)+'</c:tx><c:overlay val="0"/><c:txPr><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:endParaRPr lang="hr-HR"/></a:p></c:txPr></c:title>':'';
  return HEAD+'<c:chartSpace xmlns:c="'+NS+'drawingml/2006/chart" xmlns:a="'+NS+'drawingml/2006/main" xmlns:r="'+NS+'officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>'+head+'<c:autoTitleDeleted val="'+(head?0:1)+'"/><c:plotArea><c:layout/>'+body+scales+'</c:plotArea>'+(pie||g.s.length>1?'<c:legend><c:legendPos val="'+(pie?'r':'t')+'"/><c:overlay val="0"/></c:legend>':'')+'<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr>'+rgb(BG)+'<a:ln w="9525">'+rgb(LINES)+'</a:ln></c:spPr></c:chartSpace>';
 }
 // Charts stand in a column to the right of the data. from: [row, column] of the first one.
 const drawing=(n,[row,col])=>HEAD+'<xdr:wsDr xmlns:xdr="'+NS+'drawingml/2006/spreadsheetDrawing" xmlns:a="'+NS+'drawingml/2006/main">'+Array.from({length:n},(_,i)=>'<xdr:oneCellAnchor><xdr:from><xdr:col>'+col+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+(row+i*20)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="5760000" cy="3456000"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="'+(i+2)+'" name="Grafikon '+(i+1)+'"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+NS+'drawingml/2006/chart"><c:chart xmlns:c="'+NS+'drawingml/2006/chart" xmlns:r="'+NS+'officeDocument/2006/relationships" r:id="rId'+(i+1)+'"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>').join('')+'</xdr:wsDr>';
 // Reads a chart part; null when it is of a kind that is not drawn here. scan is the XML reader of TablXlsx, own the name of the sheet with the chart.
 function read(scan,own){
  const path=[],kinds=[],s=[],g={k:'',t:'',x:'',y:'',l:'',s},axes=[];let cur=null,axis=null,dir='col',group='',ok=true,take=null,words='',link=null,linked='';
  scan({open(n,a){
   path.push(n);const up=path.at(-2);
   if(/Chart$/.test(n)&&up==='plotArea')kinds.push(n);else if(n==='barDir')dir=a.val;else if(n==='grouping')group=a.val;
   else if(n==='ser')s.push(cur={n:'',v:''});else if(/^(cat|val|date|ser)Ax$/.test(n))axes.push(axis={n,t:'',pos:''});else if(n==='axPos'&&axis)axis.pos=a.val;
   else if(n==='trendlineType'){if(a.val==='linear')g.r=1;else ok=false;}else if(n==='f'||n==='t'||n==='v'&&!cur&&!axis&&path.includes('title')){take=n;words='';}
  },text(t){if(take&&words.length<1000)words+=t;},close(n){
   if(n==='f'&&take&&cur){const part=['tx','cat','val','xVal','yVal','bubbleSize'].find(q=>path.includes(q)),r=range(words,own,part==='tx');if(part==='tx')cur.n=r||'';else if(part==='val'||part==='yVal')cur.v=r||'';else if((part==='cat'||part==='xVal')&&!g.l)g.l=r||'';}
   else if(n==='f'&&take&&!axis&&path.includes('title'))link=range(words,own,true);
   if(n==='v'&&take)linked+=clean(words);if(n==='t'&&take&&path.includes('title')){const t=clean(words);if(axis)axis.t+=t;else if(!cur)g.t+=t;}
   if(n==='f'||n==='t'||n==='v')take=null;if(n==='ser')cur=null;if(/^(cat|val|date|ser)Ax$/.test(n))axis=null;path.pop();
  }});
  const k=kinds.length===1&&{barChart:dir==='bar'?group==='clustered'?'bar':'':group==='stacked'?'stack':group==='clustered'||!group?'col':'',lineChart:group==='standard'||!group?'line':'',pieChart:'pie',scatterChart:'dot'}[kinds[0]];
  if(!k||!ok||s.length>(k==='pie'?1:LIMIT.series)||s.some(q=>!q.v))return null;g.k=k;if(k!=='dot')delete g.r;
  if(!g.t&&!(s.length===1&&link&&link===s[0].n))g.t=linked;
  const low=k==='dot'?axes.find(q=>q.pos==='b'||q.pos==='t'):axes.find(q=>q.n!=='valAx');g.x=(low?.t||'').slice(0,LIMIT.text);g.y=(axes.find(q=>q!==low)?.t||'').slice(0,LIMIT.text);g.t=g.t.slice(0,LIMIT.text);return valid(g)?g:null;
 }
 return {KINDS,LIMIT,SERIES,readOne,range,valid,validPicture,make,data,draw,under,closed,describe,write,drawing,read,ticks};
})();
if(typeof module!=='undefined')module.exports=TablGraf;
