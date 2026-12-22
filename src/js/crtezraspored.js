'use strict';
// Crtež uz AI alat, raspored (P-091, skupina 'crtezi'): od provjerenih elemenata i veza do običnih elemenata platna.
// Čiste funkcije. measure(tekst, veličina) vraća širinu teksta; u pregledniku je to platno, u testu procjena.
// Dijagram toka je slojevit: svaki dugi prijelaz i svaki natpis veze ima svoje mjesto u retku, a vodoravni dijelovi veza idu samo
// razmakom između redaka, svaki u svojoj traci. Zato veza ne može proći kroz okvir ni kroz tuđi natpis.
const CrtezRaspored=(()=>{
 const FONT=20,LINE=26,PAD=16,GAP=34,TRACK=15;
 const INK='#f1eee8',WIRE='#9aa2ab',TONES={pocetak:'#e3c18b',kraj:'#e3c18b',korak:'#8d99a6',odluka:'#a8dfcd',podatak:'#b7a6e6'};
 const BRANCH=['#e3c18b','#a8dfcd','#b7a6e6','#ee9f97','#8fb8ef','#c9d48a'];
 // Prijelom na riječi; riječ šira od okvira dijeli se crticom.
 function wrap(text,max,measure,size=FONT){
   const out=[];
   for(const row of String(text).split('\n')){
     let line='';
     for(let word of row.split(/\s+/).filter(Boolean)){
       if(line&&measure(line+' '+word,size)<=max){line+=' '+word;continue;}
       if(line){out.push(line);line='';}
       while(measure(word,size)>max&&[...word].length>4){
         const chars=[...word];let n=chars.length-1;
         while(n>2&&measure(chars.slice(0,n).join('')+'-',size)>max)n--;
         out.push(chars.slice(0,n).join('')+'-');word=chars.slice(n).join('');
       }
       line=word;
     }
     out.push(line);
   }
   return out;
 }
 // Okvir oko teksta: {lines,w,h}. U rombu tekst mora stati u upisani pravokutnik (tw/w + th/h <= 1).
 function fit(text,box,measure,max=230){
   const lines=wrap(text,box==='diamond'?Math.min(max,190):max,measure),tw=Math.max(24,...lines.map(l=>measure(l,FONT))),th=lines.length*LINE;
   if(box==='diamond'){const w=Math.max(130,tw*1.75+20);return {lines,w,h:Math.max(74,(th+4)/(1-tw/w)+6)};}
   const h=th+PAD*1.5;
   return {lines,h,w:tw+PAD*2+(box==='round'?h*.3:box==='slant'?34:0)};
 }
 const BOX={pocetak:'round',kraj:'round',korak:'rect',odluka:'diamond',podatak:'slant'};
 function node(id,text,box,x,y,size,color){return {id,item:{kind:'text',x,y,w:size.w,h:size.h,r:0,k:1,text,lines:size.lines,box,color:INK,edge:color}};}
 const place=p=>[p.x,p.y,p.k,p.r,p.w,p.h];
 function wire(id,points,a,b,{arrow=false,label='',at=null,color=WIRE,width=.62}={}){
   const clean=points.filter((p,i)=>!i||Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>.01);
   if(clean.length===1)clean.push([clean[0][0],clean[0][1]+.02]);
   const item=Board.pen(clean.map(([x,y])=>[x,y,width,0]),color);
   if(a)item.link={from:a.id,to:b.id,a:place(a.item),b:place(b.item)};
   if(arrow)item.arrow=true;
   if(label){item.label=label;item.at=at?[at[0]-item.x,at[1]-item.y]:[0,0];}
   return {id,item};
 }
 // Najbliži rasporedu želja, uz najmanji razmak između susjeda: izotona regresija (PAV) po jednom retku.
 function spread(want,weight,gaps){
   const offset=[0];for(let i=1;i<want.length;i++)offset.push(offset[i-1]+gaps[i-1]);
   const pool=[];
   for(let i=0;i<want.length;i++){
     let q={sum:(want[i]-offset[i])*weight[i],weight:weight[i],n:1};
     while(pool.length&&pool.at(-1).sum/pool.at(-1).weight>q.sum/q.weight){const p=pool.pop();q={sum:p.sum+q.sum,weight:p.weight+q.weight,n:p.n+q.n};}
     pool.push(q);
   }
   return pool.flatMap(q=>Array(q.n).fill(q.sum/q.weight)).map((x,i)=>x+offset[i]);
 }

 // uid(izvor, uloga): izvor je element, veza ili cijeli crtež, da ponovni raspored može zadržati postojeće oznake.
 function flow({nodes,edges},measure,uid){
   const N=nodes.map((n,i)=>({i,size:fit(n.text,BOX[n.shape],measure),shape:n.shape,text:n.text}));
   const index=new Map(nodes.map((n,i)=>[n.id,i])),out=N.map(()=>[]);
   const E=edges.map((e,i)=>({i,a:index.get(e.from),b:index.get(e.to),text:e.text,back:false}));
   for(const e of E)out[e.a].push(e);
   // Povratne veze (petlje) privremeno se okreću. Obilazak kreće od početaka, pa petlja ostaje povratak, a ne glavni tok.
   const state=N.map(()=>0),walk=u=>{state[u]=1;for(const e of out[u]){if(state[e.b]===1)e.back=true;else if(!state[e.b])walk(e.b);}state[u]=2;};
   const incoming=N.map(()=>0);for(const e of E)incoming[e.b]++;
   for(const pass of [n=>n.shape==='pocetak',n=>!incoming[n.i],()=>true])for(const n of N)if(!state[n.i]&&pass(n))walk(n.i);
   const down=E.map(e=>({...e,u:e.back?e.b:e.a,v:e.back?e.a:e.b}));
   const layer=N.map(()=>0);
   for(let pass=0,moved=true;moved&&pass<=N.length;pass++){moved=false;for(const e of down)if(layer[e.v]<layer[e.u]+1){layer[e.v]=layer[e.u]+1;moved=true;}}
   // Element bez ulaza stoji tik iznad prvog koji ga treba.
   for(const n of N){const next=down.filter(e=>e.u===n.i);if(next.length&&!down.some(e=>e.v===n.i))layer[n.i]=Math.min(...next.map(e=>layer[e.v]))-1;}
   // Neparni redovi su samo za natpise i prolaze.
   const rows=Array.from({length:2*Math.max(...layer)+1},()=>[]),cells=[],segs=[];
   const cell=(row,w,h,extra)=>{const c={row,w,h,x:0,id:cells.length,...extra};cells.push(c);rows[row].push(c);return c;};
   const seat=N.map(n=>cell(layer[n.i]*2,n.size.w,n.size.h,{node:n}));
   for(const e of down){
     let prev=seat[e.u];const last=layer[e.v]*2,at=e.back?last-1:layer[e.u]*2+1;e.path=[prev];
     for(let r=layer[e.u]*2+1;r<=last;r++){
       const c=r===last?seat[e.v]:r===at&&e.text?cell(r,measure(e.text,17)+16,26,{label:e.text}):cell(r,8,0,{});
       segs.push({a:prev,b:c,e});e.path.push(c);prev=c;
     }
   }
   const up=cells.map(()=>[]),low=cells.map(()=>[]);
   for(const s of segs){low[s.a.id].push(s.b);up[s.b.id].push(s.a);}
   const crossings=()=>{
     let n=0;const byRow=new Map();
     for(const s of segs){if(!byRow.has(s.a.row))byRow.set(s.a.row,[]);byRow.get(s.a.row).push(s);}
     for(const list of byRow.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)if((list[i].a.pos-list[j].a.pos)*(list[i].b.pos-list[j].b.pos)<0)n++;
     return n;
   };
   const number=()=>rows.forEach(r=>r.forEach((c,i)=>{c.pos=i;}));
   number();
   let best=crossings(),keep=rows.map(r=>[...r]);
   for(let pass=0;pass<24&&best;pass++){
     const near=pass%2?low:up,order=pass%2?[...rows].reverse():rows;
     for(const r of order){
       for(const c of r){const q=near[c.id].map(x=>x.pos).sort((a,b)=>a-b),m=q.length;c.key=m?(q[(m-1)>>1]+q[m>>1])/2:c.pos;}
       r.sort((a,b)=>a.key-b.key||(pass%4>1?b.pos-a.pos:a.pos-b.pos));r.forEach((c,i)=>{c.pos=i;});
     }
     const now=crossings();if(now<best){best=now;keep=rows.map(r=>[...r]);}
   }
   keep.forEach((r,i)=>{rows[i]=r;});number();
   // Vodoravni položaj: srednjak susjeda uz razmak; prolazi vuku jače, da duge veze budu ravne.
   const gaps=rows.map(r=>r.slice(1).map((c,i)=>(c.w+r[i].w)/2+GAP));
   for(const [i,r] of rows.entries()){let x=0;r.forEach((c,j)=>{c.x=x;x+=gaps[i][j]||0;});const mid=(r[0]?.x+r.at(-1)?.x)/2;r.forEach(c=>{c.x-=mid;});}
   for(let pass=0;pass<40;pass++){
     const order=pass%2?rows.map((_,i)=>rows.length-1-i):rows.map((_,i)=>i);
     for(const i of order){
       const r=rows[i],near=c=>pass<34?(pass%2?low:up)[c.id]:[...up[c.id],...low[c.id]];
       const want=r.map(c=>{const q=near(c);return q.length?q.reduce((s,x)=>s+x.x,0)/q.length:c.x;});
       const weight=r.map(c=>near(c).length?(c.node?1:4):.05);
       spread(want,weight,gaps[i]).forEach((x,j)=>{r[j].x=x;});
     }
   }
   // Izlazi i ulazi jednog elementa razmaknuti su po širini i poredani kao njihovi susjedi.
   const ports=(c,list,side,other)=>{
     if(!c.node||list.length<2){for(const s of list)s[side]=c.x;return;}
     const room=Math.min(c.w*(c.node.shape==='odluka'?.5:.62),(list.length-1)*46),step=room/(list.length-1);
     [...list].sort((a,b)=>a[other].x-b[other].x).forEach((s,i)=>{s[side]=c.x-room/2+i*step;});
   };
   for(const c of cells){ports(c,segs.filter(s=>s.a===c),'xa','b');ports(c,segs.filter(s=>s.b===c),'xb','a');}
   // Trake između redaka. Veza koja iz x silazi mora biti iznad one koja u isti x ulazi, inače bi se okomiti dijelovi preklopili.
   const bands=rows.map((_,i)=>{
     const list=segs.filter(s=>s.a.row===i&&Math.abs(s.xa-s.xb)>.5);
     for(const s of list)s.after=list.filter(q=>q!==s&&Math.abs(q.xa-s.xb)<10);
     const done=[],open=new Set(list);
     while(open.size){const free=[...open].filter(s=>s.after.every(q=>!open.has(q))),pick=(free.length?free:[...open]).sort((a,b)=>Math.abs(b.xa-b.xb)-Math.abs(a.xa-a.xb))[0];done.push(pick);open.delete(pick);}
     const tracks=[];
     for(const s of done){
       const lo=Math.min(s.xa,s.xb)-10,hi=Math.max(s.xa,s.xb)+10;
       let t=Math.max(0,...s.after.map(q=>q.track===undefined?0:q.track+1));
       while(tracks[t]?.some(([a,b])=>a<hi&&b>lo))t++;
       (tracks[t]??=[]).push([lo,hi]);s.track=t;
     }
     return tracks.length;
   });
   let y=0;const tops=[],heights=rows.map(r=>Math.max(0,...r.map(c=>c.h)));
   rows.forEach((r,i)=>{tops[i]=y;y+=heights[i]+(i<rows.length-1?Math.max(24,20+bands[i]*TRACK):0);});
   const middle=c=>tops[c.row]+heights[c.row]/2;
   // Rub oblika na zadanoj okomici: strelica mora dotaknuti kosi rub romba.
   const rim=(c,x,sign)=>middle(c)+sign*c.h/2*(c.node?.shape==='odluka'?Math.max(0,1-Math.abs(x-c.x)/(c.w/2)):1);
   const boxes=N.map((n,i)=>node(uid(nodes[i],'box'),n.text,BOX[n.shape],seat[i].x,middle(seat[i]),n.size,TONES[n.shape]));
   const lines=down.map(e=>{
     const own=segs.filter(s=>s.e===e),pts=[];let label=null;
     own.forEach((s,i)=>{
       const from=i?tops[s.a.row]:rim(s.a,s.xa,1),to=i<own.length-1?tops[s.b.row]+heights[s.b.row]:rim(s.b,s.xb,-1),mid=s.track===undefined?null:tops[s.a.row]+heights[s.a.row]+12+s.track*TRACK;
       pts.push([s.xa,from]);if(mid!==null)pts.push([s.xa,mid],[s.xb,mid]);pts.push([s.xb,to]);
       if(s.b.label)label=[s.b.x,middle(s.b)];
     });
     if(e.back)pts.reverse();
     return wire(uid(edges[e.i],'link'),pts,boxes[e.a],boxes[e.b],{arrow:true,label:e.text,at:label,color:e.back?'#c2a56f':WIRE});
   });
   return [...lines,...boxes];
 }

 const children=nodes=>{const map=new Map(nodes.map(n=>[n.id,[]]));for(const n of nodes)if(n.parent!==null)map.get(n.parent).push(n);return map;};
 // Organigram: podređeni ispod nadređenog; više od tri podređena bez svojih podređenih slažu se u stupac, da crtež ne ode u širinu.
 function chart({nodes},measure,uid){
   const kids=children(nodes),boxes=[],lines=[],size=new Map(nodes.map(n=>[n.id,fit(n.text,'rect',measure,210)]));
   const depth=[],level=(n,d)=>{depth[d]=Math.max(depth[d]||0,size.get(n.id).h);if(!stacked(n))for(const c of kids.get(n.id))level(c,d+1);};
   const stacked=n=>{const q=kids.get(n.id);return q.length>3&&q.every(c=>!kids.get(c.id).length);};
   const width=n=>{
     const own=size.get(n.id).w,q=kids.get(n.id);
     if(!q.length)return own;
     if(stacked(n))return Math.max(own,2*(22+Math.max(...q.map(c=>size.get(c.id).w))-own*.36));
     return Math.max(own,q.reduce((s,c)=>s+width(c)+28,-28));
   };
   const roots=nodes.filter(n=>n.parent===null);for(const n of roots)level(n,0);
   const top=[];depth.reduce((y,h,i)=>{top[i]=y;return y+h+52;},0);
   const put=(n,x,d)=>{
     const s=size.get(n.id),me=node(uid(n,'box'),n.text,'rect',x,top[d]+s.h/2,s,TONES[d?d>1?'korak':'odluka':'pocetak']),q=kids.get(n.id);boxes.push(me);
     if(stacked(n)){
       // Stupac: zajednička okomica lijevo, ispod ruba nadređenog okvira.
       const bus=x-s.w*.36;let y=top[d]+s.h+30;
       for(const c of q){
         const z=size.get(c.id),kid=node(uid(c,'box'),c.text,'rect',bus+22+z.w/2,y+z.h/2,z,TONES.korak);boxes.push(kid);y+=z.h+16;
         lines.push(wire(uid(c,'link'),[[bus,top[d]+s.h],[bus,kid.item.y],[bus+22,kid.item.y]],me,kid));
       }
       return me;
     }
     const all=q.reduce((sum,c)=>sum+width(c)+28,-28);let left=x-all/2;const mid=top[d]+depth[d]+26;
     for(const c of q){
       const w=width(c),kid=put(c,left+w/2,d+1);left+=w+28;
       lines.push(wire(uid(c,'link'),[[x,top[d]+s.h],[x,mid],[kid.item.x,mid],[kid.item.x,top[d+1]]],me,kid));
     }
     return me;
   };
   let x=0;for(const n of roots){const w=width(n);put(n,x+w/2,0);x+=w+60;}
   return [...lines,...boxes];
 }
 // Mentalna mapa: grane lijevo i desno od središnjeg pojma, stupac po razini. Krivulja ide samo razmakom između stupaca.
 function mind({nodes},measure,uid){
   const kids=children(nodes),root=nodes.find(n=>n.parent===null),lines=[],boxes=[];
   const size=new Map(nodes.map(n=>[n.id,fit(n.text,'round',measure,n===root?220:190)]));
   const tall=n=>Math.max(size.get(n.id).h,kids.get(n.id).reduce((s,c)=>s+tall(c)+16,-16));
   const main=kids.get(root.id),heights=main.map(tall),total=heights.reduce((a,b)=>a+b,0);
   // Grane zadržavaju redoslijed: prve idu desno dok ne popune polovicu visine.
   let sum=0,cut=0;while(cut<main.length&&(cut===0||sum+heights[cut]/2<=total/2)){sum+=heights[cut];cut++;}
   if(main.length>1&&cut===main.length)cut--;
   const s0=size.get(root.id),center=node(uid(root,'box'),root.text,'round',0,0,s0,TONES.pocetak);boxes.push(center);
   for(const [sign,list,from] of [[1,main.slice(0,cut),0],[-1,main.slice(cut),cut]]){
     const wide=[],scan=(n,d)=>{wide[d]=Math.max(wide[d]||0,size.get(n.id).w);for(const c of kids.get(n.id))scan(c,d+1);};
     for(const n of list)scan(n,0);
     const near=[];wide.reduce((x,w,i)=>{near[i]=x+64;return near[i]+w;},s0.w/2);
     const put=(n,parent,d,y,color,edge)=>{
       const s=size.get(n.id),x=sign*(near[d]+s.w/2),me=node(uid(n,'box'),n.text,'round',x,y,s,color);boxes.push(me);
       const x0=parent.item.x+sign*parent.item.w/2,x1=sign*near[d],c=sign*edge,pts=[[x0,parent.item.y]];
       for(let i=0;i<=16;i++){const t=i/16,q=t*t*(3-2*t);pts.push([c+(x1-c)*t,parent.item.y+(y-parent.item.y)*q]);}
       lines.push(wire(uid(n,'link'),pts,parent,me,{color,width:d?.62:.85}));
       let at=y-kids.get(n.id).reduce((a,k)=>a+tall(k)+16,-16)/2;
       for(const k of kids.get(n.id)){const h=tall(k);put(k,me,d+1,at+h/2,color,near[d]+wide[d]);at+=h+16;}
     };
     let y=-list.reduce((a,n)=>a+tall(n)+26,-26)/2;
     list.forEach((n,i)=>{const h=tall(n);put(n,center,0,y+h/2,BRANCH[(from+i)%BRANCH.length],s0.w/2);y+=h+26;});
   }
   return [...lines,...boxes];
 }
 // Vremenska crta: do osam događaja vodoravno, naizmjence iznad i ispod; više njih okomito. Razmaci nisu u mjerilu vremena.
 function timeline(drawing,measure,uid){
   const {nodes}=drawing;
   const lines=[],boxes=[],flat=nodes.length<=8;
   const times=nodes.map(n=>fit(n.time,'round',measure,flat?150:170)),texts=nodes.map(n=>fit(n.text,'rect',measure,flat?200:300));
   if(flat){
     const band=Math.max(...times.map(t=>t.h)),xs=[];
     nodes.forEach((_,i)=>{let x=0;if(i)x=xs[i-1]+(times[i].w+times[i-1].w)/2+26;if(i>1)x=Math.max(x,xs[i-2]+(texts[i].w+texts[i-2].w)/2+26);xs.push(x);});
     const a=xs[0]-times[0].w/2-26,b=xs.at(-1)+times.at(-1).w/2+34;
     lines.push(wire(uid(drawing,'axis'),[[a,0],[b,0]],null,null,{arrow:true,width:.8}));
     nodes.forEach((n,i)=>{
       const sign=i%2?1:-1,t=node(uid(n,'time'),n.time,'round',xs[i],0,times[i],TONES.pocetak),y=sign*(band/2+38+texts[i].h/2),e=node(uid(n,'box'),n.text,'rect',xs[i],y,texts[i],TONES.korak);
       lines.push(wire(uid(n,'link'),[[xs[i],sign*times[i].h/2],[xs[i],y-sign*texts[i].h/2]],t,e));boxes.push(t,e);
     });
   }else{
     const wide=Math.max(...times.map(t=>t.w));let y=0;const from=y-26;
     nodes.forEach((n,i)=>{
       const h=Math.max(times[i].h,texts[i].h),t=node(uid(n,'time'),n.time,'round',0,y+h/2,times[i],TONES.pocetak),x=wide/2+44+texts[i].w/2,e=node(uid(n,'box'),n.text,'rect',x,y+h/2,texts[i],TONES.korak);
       lines.push(wire(uid(n,'link'),[[times[i].w/2,y+h/2],[x-texts[i].w/2,y+h/2]],t,e));boxes.push(t,e);y+=h+20;
     });
     lines.unshift(wire(uid(drawing,'axis'),[[0,from],[0,y+14]],null,null,{arrow:true,width:.8}));
   }
   return [...lines,...boxes];
 }
 const LAYOUT={'dijagram-toka':flow,organigram:chart,'mentalna-mapa':mind,'vremenska-crta':timeline};
 // Elementi platna sa središtem u (0, 0): [{id,item}]. Naslov je zaseban tekst iznad crteža.
 function items(drawing,measure,uid){
   const rows=LAYOUT[drawing.kind](drawing,measure,uid),b=Board.bounds(new Map(rows.map(r=>[r.id,r.item])));
   for(const {item} of rows){item.x-=b.x;item.y-=b.y;if(item.link)for(const q of [item.link.a,item.link.b]){q[0]-=b.x;q[1]-=b.y;}}
   if(drawing.title){
     const s=fit(drawing.title,'plain',measure,Math.max(320,Math.min(b.w,620)));
     rows.push(node(uid(drawing,'title'),drawing.title,'plain',0,-b.h/2-s.h/2-14,s,TONES.pocetak));
     for(const {item} of rows){item.y+=(s.h+14)/2;if(item.link)for(const q of [item.link.a,item.link.b])q[1]+=(s.h+14)/2;}
   }
   return rows;
 }
 // Ispravak teksta u okviru: okvir raste s tekstom, a ne smanjuje se, da veze ostanu na mjestu.
 function refit(p,text,measure){
   const s=fit(text,p.box,measure,Math.max(230,p.box==='diamond'?0:p.w-PAD*2-40));
   return {...p,text,lines:s.lines,w:Math.max(p.w,s.w),h:Math.max(p.h,s.h)};
 }
 // Crtež iz elemenata na platnu: ista struktura kakvu je dao zapis, s postojećim oznakama; null ako se više ne može prepoznati.
 function recover(own){
   const box=new Map(own.filter(([,p])=>p.box&&p.box!=='plain')),titles=own.filter(([,p])=>p.box==='plain'),lines=own.filter(([,p])=>p.kind==='line'),links=lines.filter(([,p])=>p.link),loose=lines.filter(([,p])=>!p.link);
   if(titles.length>1||box.size+titles.length+lines.length!==own.length||own.some(([,p])=>p.r||p.k!==1)||links.some(([,p])=>!box.has(p.link.from)||!box.has(p.link.to)))return null;
   const out={title:titles[0]?.[1].text||'',ids:{title:titles[0]?.[0],axis:loose[0]?.[0]},nodes:[],edges:[]};
   if(loose.length){
     if(loose.length>1||box.size!==2*links.length||new Set(links.flatMap(([,p])=>[p.link.from,p.link.to])).size!==box.size)return null;
     out.kind='vremenska-crta';out.nodes=links.map(([id,p])=>({text:box.get(p.link.to).text,time:box.get(p.link.from).text,ids:{box:p.link.to,time:p.link.from,link:id}}));return out;
   }
   const into=new Map();for(const [id,p] of links)into.set(p.link.to,[...into.get(p.link.to)||[],[id,p]]);
   if(links.length&&links.every(([,p])=>p.arrow)){
     out.kind='dijagram-toka';out.nodes=[...box].map(([id,p],i)=>({id,text:p.text,shape:({diamond:'odluka',slant:'podatak',rect:'korak'})[p.box]||(i&&into.has(id)?'kraj':'pocetak'),ids:{box:id}}));
     out.edges=links.map(([id,p])=>({from:p.link.from,to:p.link.to,text:p.label||'',ids:{link:id}}));return out;
   }
   const all=[...box.values()];out.kind=all.every(p=>p.box==='rect')?'organigram':all.every(p=>p.box==='round')?'mentalna-mapa':'';
   if(!out.kind||links.some(([,p])=>p.arrow)||[...into.values()].some(q=>q.length>1))return null;
   out.nodes=[...box].map(([id,p])=>({id,text:p.text,parent:into.get(id)?.[0][1].link.from??null,ids:{box:id,link:into.get(id)?.[0][0]}}));
   const roots=out.nodes.filter(n=>n.parent===null).length;
   return roots&&(roots===1||out.kind==='organigram')&&links.length===box.size-roots?out:null;
 }
 // Izmjena natpisa u crtežu: popis događaja. Crtež koji student nije ručno slagao dobiva nov raspored; inače okvir raste, a ostali se
 // odmiču od njega. Pomak je monoton po obje osi (sve što je bilo sa strane ostaje sa strane), pa novog preklapanja ne može biti.
 function edit(live,id,change,measure){
   const p=live.get(id),own=[...live].filter(([key,q])=>key===id||q.ai&&q.ai.id===p.ai?.id),put=(key,item)=>({op:'add',id:key,history:'edit',item});
   const drawing=recover(own);
   if(drawing){
     const uid=(source,part)=>source.ids[part],build=d=>new Map(items(d,measure,uid).map(r=>[r.id,r.item])),near=(a,b)=>Math.abs(a-b)<.6;
     const was=build(drawing),dx=p.x-(was.get(id)?.x??NaN),dy=p.y-(was.get(id)?.y??NaN);
     if(was.size===own.length&&own.every(([key,q])=>{const o=was.get(key);return o&&near(o.x+dx,q.x)&&near(o.y+dy,q.y)&&near(o.w,q.w)&&near(o.h,q.h);})){
       if(p.box==='plain')drawing.title=change.text;
       else for(const s of [...drawing.nodes,...drawing.edges]){if(s.ids.time===id)s.time=change.text;else if(s.ids.box===id)s.text=change.text;else if(change.label!==undefined&&s.ids.link===id&&s.from)s.text=change.label;}
       const now=build(drawing),me=now.get(id),mx=p.x-me.x,my=p.link?p.y-me.y:p.y-p.h/2-me.y+me.h/2;
       const flat=q=>JSON.stringify([q.x,q.y,q.w,q.h,q.text,q.label,q.at,q.points,q.link?.a,q.link?.b],(k,v)=>typeof v==='number'?Math.round(v*50):v);
       return own.flatMap(([key,q])=>{
         const n=now.get(key),item={...n,x:n.x+mx,y:n.y+my,...(q.ai?{ai:q.ai}:{})};
         if(n.link)item.link={...n.link,a:[n.link.a[0]+mx,n.link.a[1]+my,...n.link.a.slice(2)],b:[n.link.b[0]+mx,n.link.b[1]+my,...n.link.b.slice(2)]};
         return flat(item)===flat(q)?[]:[put(key,item)];
       });
     }
   }
   if(change.text===undefined)return [put(id,{...p,label:change.label,at:p.at||[0,0]})];
   const next=refit(p,change.text,measure),rows=[put(id,next)];
   for(const [key,q] of own)if(key!==id&&!q.link){
     const step=(at,size,q0,s0,grow)=>q0-s0>=at+size-1?grow:q0+s0<=at-size+1?-grow:0;
     const dx=step(p.x,p.w*p.k/2,q.x,q.w*q.k/2,(next.w-p.w)*p.k/2),dy=step(p.y,p.h*p.k/2,q.y,q.h*q.k/2,(next.h-p.h)*p.k/2);
     if(dx||dy)rows.push({op:'move',id:key,item:{x:q.x+dx,y:q.y+dy,k:q.k,r:q.r}});
   }
   return rows;
 }
 return {wrap,fit,items,refit,edit,spread};
})();
if(typeof module!=='undefined')module.exports=CrtezRaspored;
