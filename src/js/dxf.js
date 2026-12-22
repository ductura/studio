'use strict';
// Izvoz crteža (Tehničko crtanje, Arhitektura) u tekstualni DXF R2007 (AC1021). Učitava se na zahtjev (skupina 'nacrt').
// Prostor modela je u stvarnim milimetrima: jedinica crteža je 0,25 mm u tehničkom, a 1/80 m = 12,5 mm u arhitektonskom
// studiju. Mjerilo (ratio) mijenja samo visinu natpisa i oznaka, pa su na papiru u tom mjerilu jednako veliki.
// R2007 je prva inačica čiji je zapis UTF-8, pa č, ć, đ, š i ž ostaju kakvi jesu; stil natpisa koristi TrueType slova koja ih imaju.
const Nacrt=(()=>{
 const LAYERS={KONTURE:7,KOTE:3,OSI:1,ZIDOVI:7,PROSTORIJE:4,VRATA:30,RUKOPIS:5,NASLOV:8};
 const INK=[0,30,5,1,3];// ACI za boje pera iz palete Studija; 0 = boja sloja
 const TEXT=3.5,DEG=180/Math.PI;
 const mm=mode=>mode==='arch'?12.5:.25;
 const num=n=>{const v=+n.toFixed(4)||0;return Number.isInteger(v)?v+'.0':String(v);};
 // Natpis bez upravljačkih znakova i bez nizova koje CAD čita kao naredbu (%%, ^ i \U+).
 const clean=t=>[...String(t).replace(/[\p{Cc}\p{Cs}]+/gu,' ').trim()].slice(0,200).join('').replace(/\\(?=[UM]\+)/gi,'/').replace(/%(?=%)/g,'% ').replace(/\^/g,'^ ');
 // Potezi u opis entiteta: koordinate u mm, os Y prema gore. Nepotpun lik (npr. usred reprodukcije) postaje polilinija.
 function entities(strokes,mode,ratio=50){
   const k=mm(mode),S=mode==='arch'?ratio:1,out=[];
   const at=p=>[p[0]*k,-p[1]*k],dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),angle=(a,b)=>(Math.atan2(b[1]-a[1],b[0]-a[0])*DEG+360)%360;
   for(const s of strokes){
     if(s.media)continue;
     if(s.tool==='eraser')throw Error('eraser');
     const pts=[];
     for(const p of s.p.map(at)){const q=pts.at(-1);if(!q||dist(p,q)>=1e-4)pts.push(p);}
     const color=INK[s.c]||0,add=(type,layer,o)=>out.push({type,layer,color,...o});
     const shape=s.p.map(at),n=shape.length,wide=s.g==='wall'||s.g==='room'?s.w*k:0;
     if(pts.length===1){if(!s.g)add('circle','RUKOPIS',{c:pts[0],r:s.w*k/2});continue;}
     if((s.g==='line'||s.g==='axis')&&n===2)add('line',s.g==='axis'?'OSI':'KONTURE',{a:shape[0],b:shape[1]});
     else if(s.g==='measure'&&n===2)add('dim','KOTE',{a:shape[0],b:shape[1],S});
     else if(s.g==='wall'&&n===2)add('poly','ZIDOVI',{pts:shape,width:wide});
     else if((s.g==='rect'||s.g==='room')&&n===5){
       add('poly',s.g==='room'?'PROSTORIJE':'KONTURE',{pts:shape.slice(0,4),closed:true,width:wide});
       if(s.g==='room'){
         const w=dist(shape[0],shape[1]),h=dist(shape[1],shape[2]);
         if(Math.min(w,h)>=600)add('text','PROSTORIJE',{at:[(shape[0][0]+shape[2][0])/2,(shape[0][1]+shape[2][1])/2],h:Math.min(TEXT*S,w/6),angle:0,center:true,text:Design.nice(w*h/1e6)+' m²'});
       }
     }else if(s.g==='circle'&&n===129)add('circle','KONTURE',{c:[(shape[0][0]+shape[64][0])/2,(shape[0][1]+shape[64][1])/2],r:dist(shape[0],shape[64])/2});
     else if(s.g==='door'&&n===34){
       // Krilo i luk otvaranja: na zaslonu luk ide u smjeru kazaljke, u DXF-u se piše obrnuto od nje.
       add('line','VRATA',{a:shape[0],b:shape[1]});
       add('arc','VRATA',{c:shape[0],r:dist(shape[0],shape[1]),from:angle(shape[0],shape[33]),to:angle(shape[0],shape[1])});
     }else add('poly',{wall:'ZIDOVI',room:'PROSTORIJE',door:'VRATA',measure:'KOTE',axis:'OSI'}[s.g]||(s.g?'KONTURE':'RUKOPIS'),{pts,width:wide});
   }
   return out;
 }
 function bounds(list){
   const box=[Infinity,Infinity,-Infinity,-Infinity];
   const see=([x,y],r=0)=>{box[0]=Math.min(box[0],x-r);box[1]=Math.min(box[1],y-r);box[2]=Math.max(box[2],x+r);box[3]=Math.max(box[3],y+r);};
   for(const e of list){for(const p of e.pts||[e.a,e.b].filter(Boolean))see(p,(e.width||0)/2);if(e.c)see(e.c,e.r);if(e.type==='text')see(e.at,e.h);if(e.type==='dim')for(const p of [e.a,e.b])see(p,2*TEXT*e.S);}
   return Number.isFinite(box[0])?box:[0,0,1,1];
 }
 // Mjerna crta kote, crtice i natpis: isto što prikazuje platno. Vraća i sredinu natpisa.
 function dimension(e,label){
   const len=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),u=[(e.b[0]-e.a[0])/len,(e.b[1]-e.a[1])/len],bar=2*e.S,tick=e.S;
   let deg=Math.atan2(u[1],u[0])*DEG;if(deg>90.0001)deg-=180;else if(deg<=-89.9999)deg+=180;
   const up=[-Math.sin(deg/DEG),Math.cos(deg/DEG)],off=TEXT*e.S*12/14;
   const lines=[[e.a,e.b]];
   for(const p of [e.a,e.b]){
     lines.push([[p[0]-u[1]*bar,p[1]+u[0]*bar],[p[0]+u[1]*bar,p[1]-u[0]*bar]]);
     lines.push([[p[0]-(u[0]-u[1])*tick,p[1]-(u[1]+u[0])*tick],[p[0]+(u[0]-u[1])*tick,p[1]+(u[1]+u[0])*tick]]);
   }
   const mid=[(e.a[0]+e.b[0])/2+up[0]*off,(e.a[1]+e.b[1])/2+up[1]*off];
   return {len,lines,text:{at:mid,h:TEXT*e.S,angle:deg,center:true,text:label}};
 }
 function write(strokes,mode,ratio=50,title=''){
   const arch=mode==='arch',S=arch?ratio:1,list=entities(strokes,mode,ratio),box=bounds(list);
   const suffix=arch?' m':' mm',lfac=arch?'0.001':'1.0',label=len=>Design.nice(len*(arch?.001:1))+suffix;
   if(clean(title))list.push({type:'text',layer:'NASLOV',color:0,at:[box[0],box[1]-3*TEXT*S],h:TEXT*S,angle:0,text:clean(title)+(arch?' · 1 : '+ratio:' · mm')});
   const full=bounds(list),used=[...new Set(list.map(e=>e.layer))],out=[];
   let handle=256;// manje oznake su stalne (tablice, blokovi, rječnici)
   const next=()=>(++handle).toString(16).toUpperCase();
   const put=(...pairs)=>{for(let i=0;i<pairs.length;i+=2)out.push(pairs[i],pairs[i+1]);};
   const pt=(code,p)=>put(code,num(p[0]),code+10,num(p[1]),code+20,'0.0');
   const head=(type,e,owner)=>{put(0,type,5,next(),330,owner,100,'AcDbEntity',8,e.layer);if(e.color)put(62,e.color);};
   const line=(e,a,b,owner)=>{head('LINE',e,owner);put(100,'AcDbLine');pt(10,a);pt(11,b);};
   const text=(e,t,owner)=>{
     head('TEXT',e,owner);put(100,'AcDbText');pt(10,t.at);put(40,num(t.h),1,t.text,50,num(t.angle),7,'unicode');
     if(t.center){put(72,1);pt(11,t.at);}
     put(100,'AcDbText');if(t.center)put(73,2);
   };
   const dims=list.filter(e=>e.type==='dim').map((e,i)=>({e,name:'*D'+(i+1),id:next(),...dimension(e,label(Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])))}));
   // Zaglavlje: jedinice su milimetri ($INSUNITS 4), a visina natpisa i razmak crtkanja slijede mjerilo.
   put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1021',9,'$DWGCODEPAGE',3,'ANSI_1250',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,9,'$LUNITS',70,2,9,'$LTSCALE',40,num(S),9,'$TEXTSIZE',40,num(TEXT*S));
   put(9,'$EXTMIN');pt(10,full);put(9,'$EXTMAX');pt(10,full.slice(2));put(9,'$DIMSTYLE',2,'DUCTURA',9,'$DIMSCALE',40,num(S),9,'$DIMTXT',40,num(TEXT),9,'$DIMTSZ',40,'1.0',9,'$DIMTAD',70,1,9,'$DIMTIH',70,0,9,'$DIMTOH',70,0,9,'$DIMLFAC',40,lfac,9,'$DIMPOST',1,'<>'+suffix,9,'$DIMDEC',70,2,9,'$DIMZIN',70,8,9,'$DIMDSEP',70,44,9,'$HANDSEED',5,'@SEED',0,'ENDSEC');
   put(0,'SECTION',2,'TABLES');
   const table=(name,id,rows,extra)=>{put(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,rows.length);if(extra)put(100,extra);for(const r of rows)r();put(0,'ENDTAB');};
   const row=(type,sub,table,name)=>put(0,type,type==='DIMSTYLE'?105:5,next(),330,table,100,'AcDbSymbolTableRecord',100,sub,2,name,70,0);
   const w=full[2]-full[0],h=full[3]-full[1];
   table('VPORT','8',[()=>{row('VPORT','AcDbViewportTableRecord','8','*ACTIVE');put(10,'0.0',20,'0.0',11,'1.0',21,'1.0',12,num((full[0]+full[2])/2),22,num((full[1]+full[3])/2),13,'0.0',23,'0.0',14,'10.0',24,'10.0',15,'10.0',25,'10.0',16,'0.0',26,'0.0',36,'1.0',17,'0.0',27,'0.0',37,'0.0',40,num(Math.max(h,w/1.5)*1.15),41,'1.5',42,'50.0',43,'0.0',44,'0.0',50,'0.0',51,'0.0',71,0,72,1000,73,1,74,3,75,0,76,0,77,0,78,0);}]);
   const dash=[12,-3,3,-3];
   table('LTYPE','5',[...['ByBlock','ByLayer','Continuous'].map(n=>()=>{row('LTYPE','AcDbLinetypeTableRecord','5',n);put(3,'',72,65,73,0,40,'0.0');}),
     ()=>{row('LTYPE','AcDbLinetypeTableRecord','5','CENTER');put(3,'Os ____ _ ____',72,65,73,4,40,'21.0');for(const d of dash)put(49,num(d),74,0);}]);
   table('LAYER','2',['0',...used].map(n=>()=>{row('LAYER','AcDbLayerTableRecord','2',n);put(62,LAYERS[n]||7,6,n==='OSI'?'CENTER':'Continuous');}));
   // LibreCAD po nazivu stila bira svoja slova (unicode ima č, ć, š, ž i ²); ostali programi uzimaju slova iz datoteke TrueType.
   table('STYLE','3',[()=>{row('STYLE','AcDbTextStyleTableRecord','3','unicode');put(40,'0.0',41,'1.0',50,'0.0',71,0,42,num(TEXT),3,'arial.ttf',4,'');}]);
   table('VIEW','6',[]);table('UCS','7',[]);
   table('APPID','9',[()=>row('APPID','AcDbRegAppTableRecord','9','ACAD')]);
   // Kota mjeri u mm, a ispisuje m u arhitekturi (DIMLFAC), s decimalnim zarezom i kosim crticama kao na platnu.
   table('DIMSTYLE','A',[()=>{row('DIMSTYLE','AcDbDimStyleTableRecord','A','DUCTURA');put(3,'<>'+suffix,40,num(S),41,'2.0',42,'0.0',43,'3.75',44,'2.0',45,'0.0',46,'0.0',47,'0.0',48,'0.0',140,num(TEXT),141,'0.0',142,'1.0',143,'25.4',144,lfac,145,'0.0',146,'1.0',147,num(TEXT*(12/14-.5)),71,0,72,0,73,0,74,0,75,0,76,0,77,1,78,8,170,0,171,2,172,1,173,0,174,0,175,0,176,0,177,0,178,0,271,2,272,2,274,2,275,0,277,2,278,44);}],'AcDbDimStyleTable');
   const blocks=[['*Model_Space','20'],['*Paper_Space','21'],...dims.map(d=>[d.name,d.id])];
   table('BLOCK_RECORD','1',blocks.map(([n,id])=>()=>put(0,'BLOCK_RECORD',5,id,330,'1',100,'AcDbSymbolTableRecord',100,'AcDbBlockTableRecord',2,n,340,0)));
   put(0,'ENDSEC',0,'SECTION',2,'BLOCKS');
   for(const [name,id] of blocks){
     put(0,'BLOCK',5,next(),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockBegin',2,name,70,name.startsWith('*D')?1:0,10,'0.0',20,'0.0',30,'0.0',3,name,1,'');
     const d=dims.find(q=>q.name===name);
     if(d){for(const [a,b] of d.lines)line(d.e,a,b,id);text(d.e,d.text,id);}
     put(0,'ENDBLK',5,next(),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockEnd');
   }
   put(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
   const M='20';let dim=0;
   for(const e of list){
     if(e.type==='line')line(e,e.a,e.b,M);
     else if(e.type==='circle'||e.type==='arc'){
       head(e.type==='arc'?'ARC':'CIRCLE',e,M);put(100,'AcDbCircle');pt(10,e.c);put(40,num(e.r));
       if(e.type==='arc')put(100,'AcDbArc',50,num(e.from),51,num(e.to));
     }else if(e.type==='poly'){
       head('LWPOLYLINE',e,M);put(100,'AcDbPolyline',90,e.pts.length,70,e.closed?1:0,43,num(e.width||0));for(const p of e.pts)put(10,num(p[0]),20,num(p[1]));
     }else if(e.type==='text')text(e,e,M);
     else{
       const d=dims[dim++];
       head('DIMENSION',e,M);put(100,'AcDbDimension',2,d.name);pt(10,e.b);pt(11,d.text.at);put(70,33,71,5,42,num(d.len),1,'',3,'DUCTURA',100,'AcDbAlignedDimension');pt(13,e.a);pt(14,e.b);
     }
   }
   put(0,'ENDSEC',0,'SECTION',2,'OBJECTS',0,'DICTIONARY',5,'C',330,0,100,'AcDbDictionary',281,1,3,'ACAD_GROUP',350,'D',0,'DICTIONARY',5,'D',330,'C',100,'AcDbDictionary',281,1,0,'ENDSEC',0,'EOF');
   out[out.indexOf('@SEED')]=next();
   return {text:out.join('\r\n')+'\r\n',count:list.length,layers:used};
 }
 return {entities,write,clean};
})();
function saveDxf(source,n){
 const file=Nacrt.write(Papers.strokes(source,n),source.studio,source.ratio||50,source.name+' · skica '+n);
 download(new Blob([file.text],{type:'application/dxf'}),'Nacrt-'+n+'.dxf');
 toast('DXF je izvezen u milimetrima · slojevi: '+file.layers.filter(l=>l!=='NASLOV').join(', '),true);
}
if(typeof module!=='undefined')module.exports=Nacrt;
