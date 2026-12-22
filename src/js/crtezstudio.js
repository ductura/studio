'use strict';
// Crtež uz AI alat, drugi dio (P-091, skupina 'crtezi'): električna shema i shema nosača.
// Odgovor daje popis elemenata i čvorova; ovdje nastaje stanje postojećeg studija, a provjerava ga proračun tog studija.
const CrtezStudio=(()=>{
 // Priključak 2i+1 je plus naponskog izvora i izlaz strujnog; ostalima je redoslijed svejedno.
 const pins=(p,i)=>['V','A'].includes(p.type)?[[2*i+1,p.from],[2*i,p.to]]:[[2*i,p.from],[2*i+1,p.to]];
 const XS=[50,165,280,395,508],YS=[84,178,272];
 const SPOTS=YS.flatMap(y=>XS.map(x=>[x,y]));
 const at=(p,k)=>{const h=k%2?36:-36;return [p.x+[h,0,-h,0][p.r],p.y+[0,h,0,-h][p.r]];};
 // Vodiči jednog čvora: najkraće stablo preko njegovih priključaka.
 function wiresOf(nets,parts){
   const out=[];
   for(const list of nets){
     const rest=list.slice(1),done=[list[0]];
     while(rest.length){
       let best=null;
       for(const a of done)for(const [i,b] of rest.entries()){const p=at(parts[a>>1],a),q=at(parts[b>>1],b),d=Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1]);if(!best||d<best.d)best={a,b,i,d};}
       out.push([best.a,best.b]);done.push(best.b);rest.splice(best.i,1);
     }
   }
   return out;
 }
 // Cijena rasporeda: vodič kroz element ili tuđi priključak i preklopljeni vodiči su pogreške, križanje i duljina samo nered.
 // Ravna polja umjesto objekata: funkcija se poziva nekoliko tisuća puta.
 const X0=new Float64Array(400),Y0=new Float64Array(400),X1=new Float64Array(400),Y1=new Float64Array(400),NET=new Int32Array(400);
 function cost(parts,nets,net,{route,labels}){
   const wires=wiresOf(nets,parts),s={parts},P=parts.length,px=[],py=[],routes=[];let bad=0,mess=0,n=0;
   for(let k=0;k<2*P;k++){const [x,y]=at(parts[k>>1],k);px.push(x);py.push(y);}
   for(const w of wires){
     const pts=route(s,w);routes.push(pts);
     for(let k=1;k<pts.length;k++){
       const a=pts[k-1],b=pts[k];if(a[0]===b[0]&&a[1]===b[1])continue;
       X0[n]=Math.min(a[0],b[0]);X1[n]=Math.max(a[0],b[0]);Y0[n]=Math.min(a[1],b[1]);Y1[n]=Math.max(a[1],b[1]);NET[n++]=net[w[0]];
     }
   }
   // Natpis je uvijek čitljiv: studio bira mjesto, a raspored mora ostaviti barem jedno slobodno.
   const tags=labels(parts,routes);for(const q of tags)bad+=4*q.hits;
   for(let q=0;q<n;q++){
     const x0=X0[q],x1=X1[q],y0=Y0[q],y1=Y1[q];
     mess+=(x1-x0+y1-y0)/200;if(y0<44||y1>314||x0<8||x1>592)bad+=2;
     for(let i=0;i<P;i++){
       const p=parts[i],up=p.r%2,w=up?17:30,h=up?30:17;
       if(x0<p.x+w&&x1>p.x-w&&y0<p.y+h&&y1>p.y-h)bad+=3;
       const t=tags[i].box;if(x0<t[2]&&x1>t[0]&&y0<t[3]&&y1>t[1])bad++;
       for(let k=2*i;k<2*i+2;k++)if(net[k]!==NET[q]&&px[k]>x0-7&&px[k]<x1+7&&py[k]>y0-7&&py[k]<y1+7)bad+=3;
     }
     for(let j=q+1;j<n;j++){
       if(NET[j]===NET[q])continue;
       const w=Math.min(x1,X1[j])-Math.max(x0,X0[j]),h=Math.min(y1,Y1[j])-Math.max(y0,Y0[j]);if(w<-4||h<-4)continue;
       if(x0===x1&&X0[j]===X1[j]&&h>0||y0===y1&&Y0[j]===Y1[j]&&w>0)bad+=2;else if(w>=0&&h>=0)mess+=2;
     }
   }
   return {bad,total:bad*20+mess,wires};
 }
 const say=id=>'„'+id+'”';
 // Spojevi koje studio ne bi mogao smisleno izračunati. Radi se bez položaja, prije slaganja.
 // Označava koje su poruke granica studija, a ne pogreška zapisa.
 const limited=(out,limits=out)=>Object.assign(out,{limits:new Set(limits)});
 function wrong({parts}){
   const ends=new Map(),out=[];
   for(const p of parts)for(const n of [p.from,p.to]){if(!ends.has(n))ends.set(n,[]);ends.get(n).push(p);}
   for(const [n,list] of ends)if(list.length<2)out.push('U čvoru '+say(n)+' je samo jedan priključak (element '+say(list[0].id)+'), pa strujni krug nije zatvoren.');
   const seen=new Set([parts[0].from]);
   for(let grow=true;grow;){grow=false;for(const p of parts)if(seen.has(p.from)!==seen.has(p.to)){seen.add(p.from);seen.add(p.to);grow=true;}}
   const apart=parts.filter(p=>!seen.has(p.from)).map(p=>say(p.id));
   if(apart.length)out.push('Shema nije u jednom dijelu: '+apart.join(', ')+' nema vezu s elementom '+say(parts[0].id)+'.');
   // Strujni izvor bez puta natrag studio bi računao kao da ga nema, i kad si izvori proturječe.
   const passes=p=>['V','R','L','H'].includes(p.type)||p.type==='S'&&!!p.n;
   for(const a of parts){
     if(a.type!=='A'||out.length)continue;
     const reach=new Set([a.from]);
     for(let grow=true;grow;){grow=false;for(const p of parts)if(passes(p)&&reach.has(p.from)!==reach.has(p.to)){reach.add(p.from);reach.add(p.to);grow=true;}}
     if(!reach.has(a.to))out.push('Struja strujnog izvora '+say(a.id)+' nema zatvoren put: prekidaju ga otvorena sklopka, kondenzator ili drugi strujni izvor, pa studio ne može izračunati shemu.');
   }
   // Sve ovdje osim prekinutog kruga i odvojenih dijelova granice su studija, a ne pogreške zapisa.
   if(out.length)return limited(out,out.filter(t=>t.includes('nema zatvoren put')));
   // Studio računa samo dio spojen s prvim izvorom, a struju kroz zavojnicu uz zatvorenu sklopku nitko ne može odrediti.
   const spread=(from,keep)=>{const set=new Set([from]);for(let grow=true;grow;){grow=false;for(const p of parts)if(keep(p)&&set.has(p.from)!==set.has(p.to)){set.add(p.from);set.add(p.to);grow=true;}}return set;};
   const first=parts.find(p=>p.type==='V'),main=first&&spread(first.to,passes);
   for(const p of parts){
     if(main&&['V','A'].includes(p.type)&&!main.has(p.from))out.push('Izvor '+say(p.id)+' je u dijelu kruga koji je kondenzatorom ili otvorenom sklopkom odvojen od prvog izvora '+say(first.id)+', pa ga studio ne može izračunati.');
     if(p.type==='H'&&spread(p.from,q=>q.type==='S'&&!!q.n).has(p.to))out.push('Zavojnica '+say(p.id)+' premoštena je zatvorenom sklopkom, pa se struja kroz nju ne može odrediti.');
   }
   return limited(out);
 }
 // Petlja izvora napona i zavojnica bez otpora: ako se naponi u njoj zbrajaju u nulu, samo podjela struje nije određena
 // i vraća se {id} izvora ili zavojnice iz petlje; ako se ne zbrajaju, {contradiction:true}. Sklopke se spajaju prve,
 // pa petlju uvijek zatvara izvor ili zavojnica i kad ju je fizički zatvorila sklopka.
 function loop({parts}){
   const up=new Map(),find=n=>{if(!up.has(n))return [n,0];const [next,d]=up.get(n),[root,rest]=find(next);return [root,d+rest];};
   let found=null;
   for(const p of [...parts].sort((a,b)=>(b.type==='S')-(a.type==='S'))){
     if(p.type!=='V'&&p.type!=='H'&&!(p.type==='S'&&p.n))continue;
     const [a,x]=find(p.from),[b,y]=find(p.to),u=p.type==='V'?p.n:0;
     if(a!==b){up.set(a,[b,y+u-x]);continue;}
     if(Math.abs(x-y-u)>1e-9)return {contradiction:true};
     if(p.type!=='S')found??={id:p.id};
   }
   return found;
 }
 // Početni raspored kakav se crta rukom: najdulja petlja kroz prvi izvor ide uz rub (izvor lijevo, plus gore), ostalo u sredinu.
 // Vraća [mjesto, zakret] po elementu.
 function ring(list,net){
   let loop=[],tries=0;const home=net[0];
   (function walk(at,path,used,nodes){
     if(tries++>4000)return;
     list.forEach((_,i)=>{
       if(used.has(i))return;
       for(const k of [2*i,2*i+1]){
         if(net[k]!==at)continue;const next=net[k^1];
         if(next===home){if(path.length+1>loop.length)loop=[...path,k];}
         else if(!nodes.has(next))walk(next,[...path,k],new Set([...used,i]),new Set([...nodes,next]));
       }
     });
   })(net[1],[0],new Set([0]),new Set([net[1]]));
   const rest=loop.length-1,side=rest>2?1:0,top=Math.min(5,Math.ceil((rest-side)/2)),low=rest-side-top,out=[],taken=new Set();
   const put=(k,spot,even,odd)=>{out[k>>1]=[spot,k%2?odd:even];taken.add(spot);};
   const row=(n,y)=>Array.from({length:n},(_,i)=>5*y+(n===5?i:n===1?2:Math.round(i*3/(n-1))));
   if(!loop.length)return null;
   put(loop[0],5,3,1);row(top,0).forEach((q,i)=>put(loop[1+i],q,0,2));
   if(side)put(loop[1+top],9,1,3);
   row(low,2).reverse().forEach((q,i)=>put(loop[1+top+side+i],q,2,0));
   const free=[7,6,8,2,12,1,3,11,13,0,4,10,14].filter(q=>!taken.has(q));
   list.forEach((_,i)=>{if(!out[i])out[i]=[free.shift(),1];});
   return out;
 }
 // Smještaj na mrežu mjesta: simulirano hlađenje sa stalnim sjemenom. Radi u kratkim odsječcima da sučelje ostane živo;
 // pause() vraća false kad je posao otkazan. Ako u zadanom vremenu nema uredne sheme, vraća najbolju i clean:false.
 async function circuit(drawing,api,{budget=6000,pause=async()=>true}={}){
   const errors=wrong(drawing);if(errors.length)return CrtezZapis.report(errors);
   const list=[...drawing.parts].sort((a,b)=>(b.type==='V')-(a.type==='V')),map=new Map();
   list.forEach((p,i)=>pins(p,i).forEach(([k,n])=>{if(!map.has(n))map.set(n,[]);map.get(n).push(k);}));
   const nets=[...map.values()],net=[];nets.forEach((l,i)=>l.forEach(k=>{net[k]=i;}));
   if(api.solve({parts:list,wires:nets.flatMap(l=>l.slice(1).map(k=>[l[0],k]))}).short){
     const found=loop(drawing);
     return !found||found.contradiction?{errors:['Krug ima kratki spoj ili izvore koji si proturječe, npr. dva različita napona između istih čvorova.']}:
       CrtezZapis.report(limited(['Element '+say(found.id)+' je u petlji idealnih izvora i zavojnica bez ijednog otpora (npr. dvije zavojnice ili dva jednaka izvora paralelno). To nije kratki spoj, ali se ne može odrediti kako se struja dijeli među njima.']));
   }
   let seed=20260,best=null,slice=performance.now();const start=slice;
   const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
   for(let run=0;run<60&&!(best&&!best.bad)&&(performance.now()-start<budget||!best);run++){
     const order=SPOTS.map((_,i)=>i);for(let i=order.length-1;i;i--){const j=Math.floor(rnd()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
     const drawn=run%2?null:ring(list,net);
     if(drawn)order.splice(0,order.length,...drawn.map(q=>q[0]),...order.filter(q=>!drawn.some(o=>o[0]===q)));
     const parts=list.map((p,i)=>({type:p.type,x:SPOTS[order[i]][0],y:SPOTS[order[i]][1],r:drawn?drawn[i][1]:Math.floor(rnd()*4),n:p.n}));
     let now=cost(parts,nets,net,api);if(!best||now.total<best.total)best={...now,parts:parts.map(q=>({...q}))};
     for(let step=0,N=1500+list.length*350;step<N;step++){
       if(step%50===0&&performance.now()-slice>40){if(!await pause())return null;slice=performance.now();if(best&&slice-start>budget)break;}
       const heat=(drawn?6+3*run:40)*Math.pow(drawn?.05:.008,step/N),i=Math.floor(rnd()*parts.length),p=parts[i],j=Math.floor(rnd()*order.length),turn=rnd()<.4,r=p.r;
       const swap=()=>{[order[i],order[j]]=[order[j],order[i]];for(const k of [i,j])if(k<parts.length)[parts[k].x,parts[k].y]=SPOTS[order[k]];};
       if(turn)p.r=Math.floor(rnd()*4);else swap();
       const next=cost(parts,nets,net,api);
       if(next.total<=now.total||rnd()<Math.exp((now.total-next.total)/heat))now=next;else if(turn)p.r=r;else swap();
       if(!best||now.total<best.total)best={...now,parts:parts.map(q=>({...q}))};
     }
   }
   const state={parts:best.parts,wires:best.wires,selected:0};
   if(!api.valid(state))return {errors:['Studio Elektrotehnika ne prihvaća ovu shemu. Provjeri vrijednosti elemenata.']};
   return {state,clean:!best.bad,...circuitText(list,{...api.solve(state),wires:state.wires},api.solve)};
 }
 const UNIT={V:'V',A:'A',R:'Ω',L:'Ω',C:'F',H:'H'},NAME={V:'izvor',A:'strujni izvor',R:'otpornik',L:'žaruljica',C:'kondenzator',H:'zavojnica',S:'sklopka'};
 function si(n,unit,digits=4){
   if(!n||Math.abs(n)<1e-12)return '0 '+unit;
   const [k,p]=[[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n']].find(([k])=>Math.abs(n)>=k*.9999995)||[1e-12,'p'];
   return (n/k).toLocaleString('hr-HR',{maximumSignificantDigits:digits})+' '+p+unit;
 }
 // Popis za provjeru: oznaka u studiju, vrijednost, čvorovi i izračun studija.
 function circuitText(list,res,solve){
   const seq={},open=list.some(p=>p.type==='S'&&!p.n);
   // Šum rješavača (npr. 9 nV na uravnoteženom mostu) nije rezultat; ulazne vrijednosti pišu točno kako su zadane.
   const K=Math.PI,again=solve({parts:list.map(p=>['V','A'].includes(p.type)?{...p,n:p.n*K}:p),wires:res.wires}).readings;
   // Pravi rezultat raste razmjerno izvorima, a ostatak zaokruživanja ne: drugi proračun s uvećanim izvorima to razlikuje.
   const clean=(i,key)=>{const v=res.readings[i][key],w=again[i]?.[key]/K;return Math.abs(w-v)>1e-3*Math.abs(v)?0:v;};
   return {
     list:list.map(p=>{const code=p.type+(seq[p.type]=(seq[p.type]||0)+1);return code+(code===p.id?'':' (u odgovoru '+say(p.id)+')')+': '+NAME[p.type]+', '+(p.type==='S'?(p.n?'zatvorena':'otvorena'):si(p.n,UNIT[p.type],12))+', '+(['V','A'].includes(p.type)?'plus u čvoru ':'između ')+p.from+(['V','A'].includes(p.type)?', minus u ':' i ')+p.to;}),
     results:Object.keys(seq).length?list.flatMap((p,i)=>{const r=res.readings[i],n=list.slice(0,i+1).filter(q=>q.type===p.type).length;return p.type==='S'?[]:[p.type+n+': '+(r.u===null?open?'nije spojen s krugom kad je sklopka otvorena':'napon se ne može odrediti, jer do njega u ustaljenom stanju nema puta za istosmjernu struju':si(clean(i,'u'),'V')+(r.amp===null?'':', '+si(Math.abs(clean(i,'amp')),'A')))];}):[],
     notes:list.some(p=>['C','H'].includes(p.type))?['Izračun je za istosmjerno ustaljeno stanje: kondenzator ne propušta struju, a zavojnica je kratki spoj.']:[],
   };
 }

 // Nosač: mjere daje odgovor (one su podatak iz zadatka, a ne raspored), a stanje slaže studio Statika nosača.
 function beam({nodes,members,loads},api,{solve,PRESETS}){
   const preset=name=>PRESETS.find(p=>p.n===CrtezZapis.match(name,PRESETS.map(q=>q.n)));
   const limits=new Set(),drawable=new Set();
   const errors=[],same=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-3,fallback=PRESETS.find(p=>p.n==='IPE 300');
   nodes.forEach((n,i)=>{const twin=nodes.slice(0,i).find(q=>same(n,q));if(twin)errors.push('Čvorovi '+say(twin.id)+' i '+say(n.id)+' imaju isti položaj.');});
   for(const m of members){
     const a=nodes[m.a],b=nodes[m.b],L=Math.hypot(b.x-a.x,b.y-a.y);if(L<1e-3)continue;
     nodes.forEach((n,i)=>{
       if(i===m.a||i===m.b)return;const t=((n.x-a.x)*(b.x-a.x)+(n.y-a.y)*(b.y-a.y))/L/L;
       if(t>0&&t<1&&Math.abs((n.x-a.x)*(b.y-a.y)-(n.y-a.y)*(b.x-a.x))/L<1e-3)errors.push('Čvor '+say(n.id)+' leži na štapu '+a.id+'-'+b.id+', a nije s njim spojen. Podijeli štap u tom čvoru.');
     });
     if(m.section&&!preset(m.section))errors.unknown=true,errors.push('Presjek '+say(m.section)+' nije u studiju. Dostupni su: '+PRESETS.map(p=>p.n).join(', ')+'. Ako ga zadatak ne navodi, izostavi polje "presjek".');
   }
   nodes.forEach((n,i)=>{if(!members.some(m=>m.a===i||m.b===i)&&!errors.some(e=>e.startsWith('Čvor '+say(n.id)+' leži')))errors.push('Čvor '+say(n.id)+' nije spojen ni s jednim štapom.');});
   // Križanje bez čvora može značiti i spoj i mimoilaženje, pa se ne pogađa.
   const side=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x),name=m=>nodes[m.a].id+'-'+nodes[m.b].id;
   members.forEach((m,i)=>{for(const q of members.slice(0,i)){
     const [a,b,c,d]=[nodes[m.a],nodes[m.b],nodes[q.a],nodes[q.b]];
     if(side(a,b,c)*side(a,b,d)<-1e-9&&side(c,d,a)*side(c,d,b)<-1e-9){
       const message='Štapovi '+name(q)+' i '+name(m)+' križaju se, a na tom mjestu nema čvora. Iz odgovora se ne vidi jesu li tu spojeni. Ako su u zadatku spojeni, upiši to u opis.';
       limits.add(message);drawable.add(message);errors.push(message);
     }
   }});
   if(errors.length)return CrtezZapis.report(Object.assign(errors,{limits,drawable}));
   // Štap ide slijeva nadesno (okomit odozdo prema gore), pa je donja strana ondje gdje je crtež očekuje.
   const turned=members.map(m=>{const a=nodes[m.a],b=nodes[m.b];return b.x<a.x-1e-9||Math.abs(b.x-a.x)<=1e-9&&b.y<a.y;});
   const model={
     nodes:nodes.map(n=>({x:n.x,y:n.y,s:n.support,g:0,h:n.hinge})),
     members:members.map((m,i)=>{const p=preset(m.section)||fallback,[a,b]=turned[i]?[m.b,m.a]:[m.a,m.b];return {a,b,ha:false,hb:false,n:p.n,E:p.E,A:p.A,I:p.I};}),
     loads:loads.map(l=>{
       if(l.kind==='F')return {k:'F',at:'n',i:l.node,d:0,v:l.n,g:l.angle};
       if(l.kind==='M')return {k:'M',at:'n',i:l.node,d:0,v:l.n};
       const m=members[l.member],first=(l.from===m.a)!==turned[l.member],L=Math.hypot(nodes[m.b].x-nodes[m.a].x,nodes[m.b].y-nodes[m.a].y);
       return {k:'q',i:l.member,d1:0,d2:L,q1:first?l.n:l.end,q2:first?l.end:l.n,dir:l.per==='tlocrtu'?2:0};
     }),
   };
   const state=api.build(model,0);
   if(!api.valid(state))return {errors:['Studio Statika nosača ne prihvaća ovaj nosač. Provjeri mjere i opterećenja.']};
   const res=solve(state);
   if(!res.ok){
     const out=[res.error==='hingeMoment'?'Moment djeluje na zglob u čvoru '+say(nodes[res.node].id)+'. Zglob ne prenosi moment, pa se ne zna na koji štap djeluje.':res.error==='mechanism'?'Konstrukcija je labilna: može se pomaknuti bez deformiranja štapova. Provjeri oslonce, zglobove i jesu li svi štapovi spojeni.':res.message];
     return CrtezZapis.report(res.error==='hingeMoment'?limited(out):out);
   }
   const letter=i=>String.fromCharCode(65+i),num=v=>v.toLocaleString('hr-HR',{maximumFractionDigits:3}).replace(/^[-−](?=0$)/,''),exact=v=>(v+0).toLocaleString('hr-HR',{maximumSignificantDigits:12}),label=i=>letter(i)+(nodes[i].id===letter(i)?'':' (u odgovoru '+say(nodes[i].id)+')');
   const SUPPORT=['bez oslonca','uklještenje','nepomični ležaj','pomični ležaj'],WAY={'-90':'dolje',90:'gore',180:'lijevo',0:'desno'};
   return {
     state,clean:true,
     list:[...nodes.map((n,i)=>'Čvor '+label(i)+': x '+exact(n.x)+' m, y '+exact(n.y)+' m, '+SUPPORT[n.support]+(n.hinge?', zglob':'')),
       ...model.members.map(m=>'Štap '+letter(m.a)+letter(m.b)+': '+m.n),
       ...loads.map((l,i)=>l.kind==='F'?'Sila u '+letter(l.node)+': '+exact(l.n)+' kN, '+WAY[l.angle]:l.kind==='M'?'Moment u '+letter(l.node)+': '+exact(Math.abs(l.n))+' kNm, '+(l.n<0?'u smjeru kazaljke na satu':'suprotno od kazaljke na satu'):'Kontinuirano na '+letter(model.members[l.member].a)+letter(model.members[l.member].b)+': '+spreadText(model.loads[i],exact)+meaning(model,l))],
     results:[res.degree?'Nosač je '+res.degree+' × statički neodređen.':'Nosač je statički određen.',...reactions(res,letter,num)],
     notes:members.some(m=>!m.section)?['Presjek nije naveden, pa je uzet '+fallback.n+'. O njemu ovise pomaci, a kod statički neodređenog nosača i reakcije.']:[],
   };
 }
 // Na kosom ili okomitom štapu piše po čemu je opterećenje zadano.
 const meaning=({nodes,members},l)=>{
   const m=members[l.member],a=nodes[m.a],b=nodes[m.b];
   return Math.abs(b.y-a.y)<1e-3?'':l.per==='tlocrtu'?', po metru tlocrta':', po metru duljine štapa';
 };
 // Smjer uvijek piše riječima; predznak ostaje samo kad opterećenje mijenja smjer duž štapa.
 const spreadText=({q1,q2},num)=>{
   const mixed=q1*q2<0,sign=mixed?1:(q1+q2<0?-1:1),a=num(q1*sign),b=num(q2*sign);
   return a+(q1===q2?'':' do '+b)+' kN/m '+(mixed?'(pozitivno prema dolje)':sign<0?'prema gore':'prema dolje');
 };
 const reactions=(res,letter,num)=>res.reactions.map(r=>{const p=[['vodoravno',r.x,'kN'],['okomito',r.y,'kN'],['moment',r.m,'kNm']].filter(([,v])=>Number.isFinite(v)&&Math.abs(v)>1e-7*res.scale);return 'Reakcija u '+letter(r.i)+': '+(p.map(([n,v,u])=>n+' '+num(v)+' '+u).join(', ')||'0');});
 return {pins,at,wiresOf,cost,wrong,circuit,beam,si};
})();
if(typeof module!=='undefined')module.exports=CrtezStudio;
