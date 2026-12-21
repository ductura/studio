'use strict';
// Uvoz tekstualnog DXF-a u crtež koji se može nastaviti (skupina 'nacrt', na zahtjev). Datoteka je nepouzdan ulaz: granice
// veličine i broja entiteta, provjera svakog broja, a sve što Studio ne zna nacrtati broji se i javlja korisniku.
// LINE, CIRCLE, LWPOLYLINE, POLYLINE te linearna i poravnata DIMENSION postaju isti likovi kao da su nacrtani; ARC je izlomljena crta,
// a TEXT slova od jedne crte, jer zapis crteža nema tekst.
const Uvoz=(()=>{
 const LIMIT={bytes:8e6,strokes:6000};
 const UNITS={1:25.4,2:304.8,4:1,5:10,6:1000,14:100};
 const NAMES={1:'inči',2:'stope',4:'milimetri',5:'centimetri',6:'metri',14:'decimetri'};
 const fail=message=>Object.assign(Error('dxf'),{userMessage:message});
 // Slova na mreži: širina, zatim potezi kao parovi znamenki x y; osnovna crta je y=2, vrh velikog slova y=8.
 const FONT={A:'4 022842 1434',B:'4 02083847463505 3544433202',C:'4 4738180703123243',D:'4 02082846442202',E:'4 42020848 0535',F:'4 020848 0535',G:'4 47381807031232434525',H:'4 0208 4248 0545',I:'2 1218',J:'3 3833221203',K:'4 0208 480542',L:'4 080242',M:'4 0208254842',N:'4 02084248',O:'4 120307183847433212',P:'4 02083847463505',Q:'4 120307183847433212 2442',R:'4 02083847463505 2542',S:'4 473818070615354443321203',T:'4 0848 2822',U:'4 080312324348',V:'4 082248',W:'4 0812253248',X:'4 0248 0842',Y:'4 082548 2522',Z:'4 08480242',
  a:'3 3632 3526160503122233',b:'3 0802 0312223335261605',c:'3 3526160503122233',d:'3 3832 3526160503122233',e:'3 04343526160503122233',f:'3 38281712 0626',g:'3 3631201001 3526160503122233',h:'3 0802 0516263532',i:'2 1612 1718',j:'2 161100 1718',k:'3 0802 360432',l:'2 1812',m:'4 0206 05162522 25364542',n:'3 0206 0516263532',o:'3 120305162635332212',p:'3 0600 0516263533221203',q:'3 3630 3526160503122233',r:'3 0206 042636',s:'3 35261605142433221203',t:'3 18132232 0626',u:'3 0603122233 3632',v:'4 062246',w:'4 0612253246',x:'3 0236 0632',y:'4 0622 462210',z:'3 06360232',
  0:'4 120307183847433212',1:'3 062822',2:'4 07183847460242',3:'4 07183847463515 354443321203',4:'4 32380444',5:'4 480805354443321203',6:'4 4738180703123243443505',7:'4 084812',8:'4 15060718384746351504031232434435',9:'4 4515060718384743321203',
  '.':'2 1213',',':'2 1201',':':'2 1213 1516',';':'2 1201 1516','-':'3 0535','+':'4 0545 2327','=':'4 0444 0646','/':'4 0248','\\':'4 0842','(':'2 28171322',')':'2 08171302','[':'2 28181222',']':'2 08181202','!':'2 1814 1213','?':'4 07183847462524 2223',"'":'2 1816','"':'3 0806 2826','%':'4 0248 0818170708 3343423233','*':'4 1436 3416 2327',_:'4 0141','<':'4 470543','>':'4 074503','#':'4 1218 3238 0444 0646','&':'4 42071828360312 124244','·':'2 1415','²':'2 0818170616','³':'2 08181716 0616','°':'2 0708181707','×':'4 1335 1533','Ø':'4 120307183847433212 0248','±':'4 0545 2723 0242','μ':'3 0600 03122233 3632','đ':'3 3832 3526160503122233 1737','Đ':'4 02082846442202 0525'};
 const MARKS={'\u030c':[[[.7,8.2],[1.5,7.1],[2.3,8.2]]],'\u0301':[[[1.2,7.1],[2.2,8.3]]],'\u0300':[[[1.8,7.1],[.8,8.3]]],'\u0308':[[[.8,7.3],[.8,7.9]],[[2.2,7.3],[2.2,7.9]]]};
 // Potezi natpisa u jedinicama slova (visina velikog slova 6, osnovna crta 0), ukupna širina i broj znakova bez crteža.
 function letters(text){
   const lines=[];let x=0,last=null,missing=0;
   for(const c of text.replace(/[–—−]/g,'-').replace(/µ/g,'μ').replace(/[čćšžČĆŠŽ]/g,q=>q.normalize('NFD'))){
     if(c===' '){x+=3;continue;}
     if(MARKS[c]){if(last)for(const l of MARKS[c])lines.push(l.map(([u,v])=>[last.x+u,v-2+(last.big?2:0)]));continue;}
     const base=Object.hasOwn(FONT,c)?c:c.normalize('NFD')[0],glyph=Object.hasOwn(FONT,base)?FONT[base]:null;
     if(!glyph)missing++;
     const [w,...strokes]=(glyph||'3 0208383202').split(' ');
     for(const s of strokes)lines.push(Array.from({length:s.length/2},(_,i)=>[x+Number(s[2*i]),Number(s[2*i+1])-2]));
     last={x,big:/[A-ZĐ]/.test(base)};x+=Number(w)+1.4;
   }
   return {lines,width:Math.max(0,x-1.4),missing};
 }
 const plain=t=>t.replace(/\\U\+([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/%%c/gi,'Ø').replace(/%%d/gi,'°').replace(/%%p/gi,'±').replace(/%%[uok]/gi,'').replace(/%%%/g,'%').replace(/\^ /g,'^').replace(/\p{Cc}/gu,'');
 function decode(buffer){
   const start=new TextDecoder('latin1').decode(buffer.slice(0,4096));
   if(start.startsWith('AutoCAD Binary DXF'))throw fail('Ovo je binarni DXF. U CAD programu spremi crtež kao tekstualni (ASCII) DXF pa pokušaj ponovno.');
   try{return new TextDecoder('utf-8',{fatal:true}).decode(buffer);}catch{/* stariji zapis s kodnom stranicom */}
   const page=start.match(/\$DWGCODEPAGE\s+3\s+ANSI_(125[0-8])/i);
   return new TextDecoder('windows-'+(page?page[1]:'1250')).decode(buffer);
 }
 // Entiteti iz sekcije ENTITIES (prostor modela) i jedinica iz zaglavlja.
 function parse(text){
   const rows=text.split(/\r\n|\n|\r/),list=[];let section='',unit=0,item=null,ended=false;
   for(let i=0;i+1<rows.length;i+=2){
     const raw=rows[i].trim();
     if(!/^-?\d{1,4}$/.test(raw)){if(!raw&&i+2>=rows.length)break;throw fail('DXF datoteka je oštećena: neispravan zapis u retku '+(i+1).toLocaleString('hr-HR')+'. Spremi je ponovno iz CAD programa.');}
     const code=Number(raw),value=rows[i+1];
     if(code===0){
       const type=value.trim().toUpperCase();item=null;
       if(type==='EOF'){ended=true;break;}
       if(type==='SECTION')section=(rows[i+3]||'').trim().toUpperCase();else if(type==='ENDSEC')section='';
       else if(section==='ENTITIES')list.push(item={type,tags:[]});
     }else if(section==='HEADER'&&code===9&&value.trim()==='$INSUNITS')unit=parseInt(rows[i+3],10)||0;
     else if(item)item.tags.push([code,value]);
   }
   if(!ended)throw fail('DXF datoteka je nepotpuna: nedostaje završetak (EOF). Spremi je ponovno iz CAD programa.');
   return {list,unit};
 }
 const many=()=>fail('Crtež ima previše elemenata (granica je '+LIMIT.strokes.toLocaleString('hr-HR')+' poteza). Izvezi samo dio nacrta pa pokušaj ponovno.');
 const RAD=Math.PI/180;
 // Opis likova u mm, os Y prema gore, uz popis onoga što nije preneseno.
 function shapes({list,unit}){
   const k=UNITS[unit]||1,out=[],skipped=new Map();let missing=0;
   const skip=name=>skipped.set(name,(skipped.get(name)||0)+1);
   const arc=(c,r,from,sweep)=>{const n=Math.max(2,Math.ceil(Math.abs(sweep)/(Math.PI/32)));return Array.from({length:n+1},(_,i)=>[c[0]+r*Math.cos(from+sweep*i/n),c[1]+r*Math.sin(from+sweep*i/n)]);};
   function poly(points,bulges,closed,width){
     const n=points.length;
     if(closed&&n===4&&!bulges.some(Boolean)&&points.every((p,i)=>{const q=points[(i+1)%4];return i%2===(points[0][0]===points[1][0]?1:0)?p[1]===q[1]:p[0]===q[0];})){out.push({g:'rect',a:points[0],b:points[2],width});return;}
     for(let i=0;i<(closed?n:n-1);i++){
       const a=points[i],b=points[(i+1)%n],t=bulges[i]||0;
       if(!t){if(a[0]!==b[0]||a[1]!==b[1])out.push({g:'line',a,b,width});continue;}
       // Izbočenje je tangens četvrtine središnjeg kuta luka.
       const dx=b[0]-a[0],dy=b[1]-a[1],h=(1-t*t)/(4*t),c=[(a[0]+b[0])/2-dy*h,(a[1]+b[1])/2+dx*h];
       out.push({g:'arc',p:arc(c,Math.hypot(a[0]-c[0],a[1]-c[1]),Math.atan2(a[1]-c[1],a[0]-c[0]),4*Math.atan(t))});
     }
   }
   for(let j=0;j<list.length;j++){
     const {type,tags}=list[j];
     if(type==='VERTEX'||type==='SEQEND')continue;
     const num=(code,zero)=>{const t=tags.find(q=>q[0]===code);if(!t){if(zero===undefined)throw fail('DXF datoteka je oštećena: u entitetu '+type.slice(0,20)+' nedostaje mjera. Spremi je ponovno iz CAD programa.');return zero;}const v=Number(t[1]);if(!t[1].trim()||!Number.isFinite(v)||Math.abs(v)>1e9)throw fail('DXF datoteka je oštećena: neispravan broj u entitetu '+type.slice(0,20)+'. Spremi je ponovno iz CAD programa.');return v;};
     const point=code=>[num(code)*k,num(code+10)*k],flag=num(70,0);
     if(num(67,0)===1){skip('papirni prostor');continue;}
     if(!['LINE','DIMENSION'].includes(type)&&num(230,1)<0){skip(type+' (zrcaljen)');continue;}
     if(type==='LINE'){const a=point(10),b=point(11);if(a[0]===b[0]&&a[1]===b[1])continue;out.push({g:/CENTER|OSI/i.test((tags.find(q=>q[0]===6)||tags.find(q=>q[0]===8)||[0,''])[1])?'axis':'line',a,b});}
     else if(type==='CIRCLE'&&num(40)>0){const c=point(10);out.push({g:'circle',a:c,b:[c[0]+num(40)*k,c[1]]});}
     else if(type==='ARC'&&num(40)>0){const from=num(50)*RAD;let sweep=(num(51)*RAD-from)%(2*Math.PI);if(sweep<=0)sweep+=2*Math.PI;out.push({g:'arc',p:arc(point(10),num(40)*k,from,sweep)});}
     else if(type==='LWPOLYLINE'||(type==='POLYLINE'&&!(flag&(16|64)))){
       const points=[],bulges=[];
       const read=list=>{for(const [c,v] of list){const n=Number(v);if(c===10)points.push([n*k,NaN]);else if(c===20&&points.length)points.at(-1)[1]=n*k;else if(c===42&&points.length)bulges[points.length-1]=n;}};
       if(type==='LWPOLYLINE')read(tags);else while(list[j+1]?.type==='VERTEX')read(list[++j].tags);
       if(points.length>LIMIT.strokes)throw many();
       if(!points.every(p=>p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e12))||!bulges.every(b=>b===undefined||Number.isFinite(b)))throw fail('DXF datoteka je oštećena: neispravna točka polilinije. Spremi je ponovno iz CAD programa.');
       if(points.length>1)poly(points,bulges,!!(flag&1),num(type==='LWPOLYLINE'?43:40,0)*k);
     }else if(type==='TEXT'&&num(40)>0){
       const full=plain((tags.find(q=>q[0]===1)||[0,''])[1]),text=full.slice(0,500),s=num(40)*k/6,t=letters(text),h=num(72,0),v=num(73,0),angle=num(50,0)*RAD;
       if(!t.lines.length)continue;
       missing+=t.missing;if(full.length>500)skip('kraj natpisa duljeg od 500 znakova');
       const area=/^[\d.,]+ m²$/.test(text);
       const at=(h||v)&&tags.some(q=>q[0]===11)?point(11):point(10),dx=h===1||h===4?-t.width/2:h===2?-t.width:0,dy=v===3?-6:v===2||h===4?-3:v===1?2:0;
       for(const l of t.lines)out.push({g:'text',area,p:l.map(([x,y])=>{x=(x+dx)*s;y=(y+dy)*s;return [at[0]+x*Math.cos(angle)-y*Math.sin(angle),at[1]+x*Math.sin(angle)+y*Math.cos(angle)];})});
     }else if(type==='DIMENSION'&&(flag&7)<2&&['','<>'].includes((tags.find(q=>q[0]===1)||[0,''])[1].trim())){
       // Poravnata (1) ili linearna (0) kota: mjerna crta ide kroz točku 10, a na nju se spuštaju mjerene točke. Pomoćne crte se ne prenose.
       const a=point(13),b=point(14),d=point(10),turn=flag&7?Math.atan2(b[1]-a[1],b[0]-a[0]):num(50,0)*RAD,u=[-Math.sin(turn),Math.cos(turn)];
       const [p,q]=[a,b].map(([x,y])=>{const off=(d[0]-x)*u[0]+(d[1]-y)*u[1];return [x+u[0]*off,y+u[1]*off];});
       if(Math.hypot(q[0]-p[0],q[1]-p[1])>0)out.push({g:'measure',a:p,b:q});
     }else skip(type.slice(0,30));
     if(out.length>LIMIT.strokes)throw many();
   }
   if(!out.length)throw fail('U datoteci nema elemenata koje Studio može nacrtati'+(skipped.size?' (nađeno: '+[...skipped.keys()].slice(0,5).join(', ')+').':'.'));
   return {out,skipped,missing};
 }
 function read(buffer){
   if(!buffer.byteLength)throw fail('DXF datoteka je prazna.');
   if(buffer.byteLength>LIMIT.bytes)throw fail('DXF datoteka može imati najviše 8 MB.');
   const text=decode(buffer);
   if(!/^\s*(999|0)\s*[\r\n]/.test(text))throw fail('Ovo nije DXF datoteka. Uvoz čita tekstualni DXF.');
   const file=parse(text),{out,skipped,missing}=shapes(file);
   let box=[Infinity,Infinity,-Infinity,-Infinity];
   for(const s of out)for(const p of s.p||(s.g==='circle'?[[2*s.a[0]-s.b[0],s.a[1]-(s.b[0]-s.a[0])],[s.b[0],s.a[1]+(s.b[0]-s.a[0])]]:[s.a,s.b]))box=[Math.min(box[0],p[0]),Math.min(box[1],p[1]),Math.max(box[2],p[0]),Math.max(box[3],p[1])];
   const size=[box[2]-box[0],box[3]-box[1]];
   if(Math.max(...size)>4e6)throw fail('Nacrt je širi od 4 km. Izvezi samo dio nacrta pa pokušaj ponovno.');
   return {shapes:out,size,center:[(box[0]+box[2])/2,(box[1]+box[3])/2],mode:Math.max(...size)>2000?'arch':'tech',unit:NAMES[file.unit]||'',skipped:[...skipped],missing};
 }
 // Likovi u poteze odabranog studija; nacrt dolazi na sredinu papira (cijeli koraci mreže), mjere ostaju iste.
 function strokes({shapes:list,center},mode,at=Date.now()){
   const f=mode==='arch'?1/12.5:4,o=center.map(n=>Math.round(n*f/20)*20/f);
   const pt=([x,y])=>[(x-o[0])*f,-(y-o[1])*f],W={line:2.2,axis:1.45,rect:2.2,circle:2.2,measure:1.55,arc:2.2,text:1.4};
   // Prostorija sama ispisuje površinu, pa se natpis površine iz datoteke uz nju ne ponavlja.
   const rooms=mode==='arch'&&list.some(s=>s.g==='rect'&&s.width>0);
   return list.filter(s=>!(rooms&&s.area)).map((s,i)=>{
     const base={sheet:1,tool:'pen',c:0,input:'import',at:at+i,w:W[s.g]};
     if(s.p)return {...base,p:s.p.map((p,j)=>[...pt(p).map(n=>Math.round(n*1e4)/1e4),j,1])};
     const wide=mode==='arch'&&s.width>0,g=wide&&s.g==='line'?'wall':wide&&s.g==='rect'?'room':s.g;
     return {...base,g,units:mode,w:wide?Math.min(80,Math.max(1,s.width*f)):base.w,p:Design.geometry(g,pt(s.a),pt(s.b),60)};
   });
 }
 const report=r=>{
   const n=v=>Design.nice(v,1),lines=[r.shapes.length.toLocaleString('hr-HR')+' poteza · '+(r.mode==='arch'?Design.nice(r.size[0]/1000)+' × '+Design.nice(r.size[1]/1000)+' m':n(r.size[0])+' × '+n(r.size[1])+' mm')+' · '+(r.unit?'jedinica u datoteci: '+r.unit:'jedinica nije zapisana, čita se kao milimetar')];
   const total=r.skipped.reduce((s,q)=>s+q[1],0);
   if(total)lines.push('Nije preneseno: '+total.toLocaleString('hr-HR')+' ('+r.skipped.sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+' '+v).join(', ')+').');
   if(r.missing)lines.push('Znakova koje Studio ne zna nacrtati: '+r.missing+'. Na njihovu je mjestu okvir.');
   return lines;
 };
 return {LIMIT,read,strokes,report,letters};
})();
// Uvoz (imports.js): opis, upozorenja i potezi za odabrani studio.
async function readDxf(file){
 if(file.size>Uvoz.LIMIT.bytes)throw Object.assign(Error('dxf'),{userMessage:'DXF datoteka može imati najviše 8 MB.'});
 const r=Uvoz.read(await file.arrayBuffer()),[text,...notes]=Uvoz.report(r);
 return {mode:r.mode,modes:Math.max(...r.size)<1e5?['tech','arch']:['arch'],text,notes,strokes:mode=>Uvoz.strokes(r,mode)};
}
if(typeof module!=='undefined')module.exports=Uvoz;
