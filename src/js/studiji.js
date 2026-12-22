'use strict';
// P-049: the single registry of studios. Every other table of studio names,
// icons, summaries, groups and exports derives from `list` below.
//
// Two storage forms of a studio exist in saved notes and both must keep opening:
//  - "pro10": {kind:'pro10',mode:id,state} written by the studio opened from the card (Pro10 module);
//  - "legacy": {kind:id,...} records written by the older tool dialog (Media.kinds, Labs or desk.js).
// `legacy` below says which implementation reads the second form ('labs' or 'media', null for none, as in newer studios).
// `create` says what "Nova bilješka" opens for new work ('pro10' or 'ink' for drawing studios).
// No studio has a dialog any more (P-049): the legacy records of all nine kinds are converted to the Pro10 state
// by the pure functions in `converters` (the saved record stays untouched, the converted state is a new frame).
// `notice(state)` is what the student is told before the work goes to someone else; "" when there is nothing to tell.
// `data` marks a studio whose state holds collected answers: an export leaves them out unless the student includes them (Pro10.withoutData).
// Only the 3D view of drawings still has a dialog; it is not a studio.
const Studiji=(()=>{
 const tools={tech:['free','line','rect','circle','measure'],arch:['free','wall','room','door','measure'],art:['ink','graphite','wash','gouache']};
 const list=[
  {id:'math',group:'Tehnički',title:'Matematika',summary:'Grafovi, derivacije, integrali, matrice i rukopis po mreži.',copy:'Grafovi, račun i matrice',sample:'Obitelj parabola',start:'Novi graf',task:'Grafovi i matrice',out:'PNG',fresh:'Matematika',legacy:'labs',create:'pro10',texts:['Prvo pratim graf osnovne funkcije.','Kako se oblik mijenja kada promijenim koeficijente?','Uspoređujem položaj krivulje i presjeke s osima.']},
  {id:'code',group:'Tehnički',title:'Programiranje',summary:'Uređivanje datoteka i prijenos koda u rad.',copy:'Datoteke i povijest koda',sample:'Prosjek mjerenja',task:'Uredi kod',out:'IPYNB',fresh:'Programiranje',legacy:'labs',create:'pro10',texts:['Odvajam ulazne podatke od izračuna.','Pomoćnu funkciju držim u posebnoj datoteci.','Dodajem provjeru praznog niza.']},
  {id:'cinema',group:'Umjetnički',title:'Film i animacija',summary:'Knjiga snimanja, kadrovi i pregled sekvence.',copy:'Kadrovi, trajanje i montaža',sample:'Preko otoka',task:'Knjiga snimanja',out:'PNG',fresh:'Film i animacija',legacy:'labs',create:'pro10',texts:['Opći plan uvodi otok u ranu zoru.','Kamera prati brod prema svjetioniku.','Završni kadar ostavljam dulje u slici.']},
  {id:'fashion',group:'Umjetnički',title:'Modni dizajn',summary:'Krojevi, uzorci tkanina i varijante kolekcije.',copy:'Krojevi, tkanine i kolekcije',sample:'Kolekcija Lan',task:'Oblikuj kroj',out:'PNG',fresh:'Modni dizajn',legacy:'labs',create:'pro10',texts:['Isprobavam nekoliko duljina rukava.','Podešavam širinu donjeg ruba.','Povezujem boju i uzorak tkanine.']},
  {id:'anatomy',group:'Ostali',title:'Anatomija',name:'Medicina',summary:'Označavanje struktura na shemi tijela.',copy:'Ilustracije i oznake struktura',sample:'Anatomske regije',task:'Označi strukture',out:'PNG',fresh:'Anatomija',legacy:'labs',create:'pro10',texts:['Na shemi određujem položaj glave.','Uspoređujem lijevu i desnu stranu slike.','Dodajem oznake za ponavljanje gradiva.']},
  {id:'economy',group:'Ostali',title:'Ekonomija',summary:'Tablični izračuni, scenariji i grafikoni.',copy:'Troškovi, prihodi i scenariji',sample:'Plan radionice',task:'Tablica i graf',out:'CSV',fresh:'Ekonomija',legacy:'labs',create:'pro10',texts:['Procjenjujem broj sudionika radionice.','Mijenjam cijenu i trošak po sudioniku.','Uspoređujem tri scenarija prihoda i rashoda.']},
  {id:'stats',group:'Ostali',title:'Statistika',summary:'Statistički testovi, grafikoni i nalaz za rad.',copy:'Podaci, testovi i nalaz za rad',sample:'Učenje i uspjeh',task:'Analiza podataka',out:'CSV',fresh:'Statistika',legacy:null,create:'pro10',data:true,texts:['Prvo opisujem rezultate završnog testa.','Uspoređujem prosjeke triju skupina.','Provjeravam koliko rezultat objašnjavaju učenje i početni test.']},
  {id:'diagrams',group:'Ostali',title:'Dijagrami',summary:'Genogram, ekomapa, mapa argumenata i sintaktičko stablo.',copy:'Crtanje dodirom ili upisom teksta',sample:'Genogram',task:'Izrada dijagrama',out:'SVG',fresh:'Novi dijagram',legacy:null,create:'pro10',texts:['Upisujem prvi naraštaj izmišljene obitelji.','Dodajem djecu redom rođenja.','Označavam odnose i kućanstvo; legenda se slaže sama.']},
  {id:'forms',group:'Ostali',title:'Stručni obrasci',summary:'Studija slučaja, plan njege, priprema za sat i plan intervencije.',copy:'Obrasci s vezama i provjerom',sample:'Kupnja rabljenog računala',start:'Stručni obrazac',task:'Obrazac struke',out:'DOCX',fresh:'Stručni obrasci',legacy:null,create:'pro10',notice:s=>s?.t?'S radom ide sve što je upisano u stručni obrazac, i imena i opisi osoba, i iz ranijih koraka, a ne samo ono što se vidi na slici. Provjeri da su izmišljeni ili anonimizirani. Izbor „Izostavi ono što se ne vidi na slikama”, gdje se nudi, ne uklanja tekst stavki na slici ni imena u njemu.':'',texts:['Izdvajam činjenice i označavam koje su sporne.','Povezujem činjenice s uvjetima iz norme.','Pišem zaključke i provjeravam na čemu se temelje.']},
  {id:'calc',group:'Ostali',title:'Tablica',summary:'Tablični izračuni s formulama, uvoz i izvoz .xlsx.',copy:'Formule, izračuni i radne knjige',sample:'Štand sa sladoledom',start:'Nova tablica',task:'Tablica s formulama',out:'XLSX',fresh:'Tablica',legacy:null,create:'pro10',data:true,texts:['Unosim cijenu, trošak i broj prodanih kuglica.','Formulama računam prihod, trošak i dobit po mjesecu.','Uspoređujem udio svakog mjeseca u ukupnoj dobiti.']},
  {id:'tech',group:'Tehnički',title:'Tehničko crtanje',name:'Strojarstvo',summary:'Pravci, kutovi, kružnice i kote u milimetrima.',copy:'Sklop, presjeci i tolerancije',sample:'Spojna ploča',fresh:'Tehnički nacrt',legacy:null,create:'ink',tools:tools.tech},
  {id:'arch',group:'Tehnički',title:'Arhitektura',summary:'Zidovi, prostorije, vrata i površine u m².',copy:'Etaže, oprema i obilazak prostora',sample:'Stan uz more',fresh:'Novi tlocrt',legacy:null,create:'ink',tools:tools.arch},
  {id:'art',group:'Umjetnički',title:'Likovni atelje',name:'Likovna umjetnost',summary:'Četiri kista, paleta boja i tri sloja slike.',copy:'Pigmenti, teksture i slojevi',sample:'Zadnje svjetlo',fresh:'Nova slika',legacy:null,create:'ink',tools:tools.art},
  {id:'circuit',group:'Tehnički',title:'Elektrotehnika',summary:'Strujni krug, izračun struje i primjer u C-u.',copy:'Slaganje i simulacija DC kruga',sample:'Dva otpornika',out:'Primjer u C-u',fresh:'Novi strujni krug',legacy:'media',create:'pro10'},
  {id:'beams',group:'Tehnički',title:'Statika nosača',summary:'Grede, okviri i rešetke: reakcije, dijagrami N, V i M te postupak.',copy:'Nosači, dijagrami i presjeci',sample:'Greda s prepustom',task:'Proračun nosača',out:'CSV',fresh:'Novi nosač',legacy:null,create:'pro10',texts:['Prvo računam reakcije proste grede.','Crtam dijagram momenta i tražim najveću vrijednost.','Prepust sa silom na kraju mijenja predznak momenta nad ležajem.']},
  {id:'chem',group:'Ostali',title:'Kemija',summary:'Strukturne formule, izjednačavanje jednadžbi, otopine, pH i titracija.',copy:'Molekule, jednadžbe i titracije',sample:'Acetilsalicilna kiselina',task:'Molekule i računi',out:'SVG',fresh:'Kemija',legacy:null,create:'pro10',texts:['Crtam jednostavnu molekulu i provjeravam molekulsku formulu.','Dodajem prsten i funkcijske skupine.','Uspoređujem točku ekvivalencije s indikatorom.']},
  {id:'music',group:'Umjetnički',title:'Glazba',summary:'Note, ritam, slušanje i izvoz u MIDI.',copy:'Klavijatura i snimanje izvedbe',sample:'Mala etida',out:'MIDI',fresh:'Nova skladba',legacy:'media',create:'pro10'},
  {id:'graphic',group:'Umjetnički',title:'Grafički dizajn',summary:'Plakat, tipografija, paleta i vektorski izvoz.',copy:'Vektori, logotipi i prijelom',sample:'Plima',out:'SVG',fresh:'Novi plakat',legacy:'media',create:'pro10'}
 ];
 for(const s of list){s.icon=s.id;s.tools=s.tools||[];s.name=s.name||s.title;}
 const byId=new Map(list.map(s=>[s.id,s]));
 const groups=['Tehnički','Umjetnički','Ostali'].map(name=>[name,list.filter(s=>s.group===name).map(s=>s.id)]);
 // Dialog item that is not a studio (3D view of drawings) still needs a title and export label.
 const extra={model:{task:'3D model',out:'OBJ'}};
 // Exporters registered by the module that owns a studio's state: fn(state) downloads a file.
 const exporters=new Map();
 // Source text of a studio (the C program of a circuit): fn(state) returns a string. One implementation, shared by the file download and the handoff/package.
 const programs=new Map();
 // Legacy records as the state of the current studio. Pure functions: no DOM, no storage, no clock.
 const num=(v,lo,hi,def)=>{v=Number(v);return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):def;};
 // Circuit: {volts,a,b,parallel,x1,x2} -> DC board with a source and two resistors wired in series or in parallel.
 // Values outside the current limits (0.1 to 48 V, 1 Ω to 1 MΩ) are clamped to them. x1 and x2 (offset of the resistors
 // along the wire, -47 to 47) move the resistors on the board.
 function circuit(m){
  const volts=num(m.volts,.1,48,9),a=num(m.a,1,1e6,220),b=num(m.b,1,1e6,330),x1=Math.round(num(m.x1,-47,47,0)),x2=Math.round(num(m.x2,-47,47,0));
  const source={type:'V',x:72,y:186,r:3,n:volts};
  return m.parallel===true
   ?{parts:[source,{type:'R',x:330,y:186+x1,r:1,n:a},{type:'R',x:498,y:186+x2,r:1,n:b}],wires:[[1,2],[1,4],[3,0],[5,0]],selected:1}
   :{parts:[source,{type:'R',x:206+x1,y:74,r:0,n:a},{type:'R',x:498,y:186+x2,r:1,n:b}],wires:[[1,2],[3,4],[5,0]],selected:1};
 }
 // Music: {bpm,voice,chord,seq:[[degree,beats]]}. The degree is a step of the C major scale from C4 (0 to 12, -1 is a rest);
 // the chord adds the third (1) or the triad (2) above each note. Notes become [start,semitone,length,instrument];
 // a semitone above C6 is moved down an octave. Voices: 0 piano, 1 flute, 2 (saw, violin in MIDI) synthesizer.
 const scale=[0,2,4,5,7,9,11,12,14,16,17,19,21];
 function music(m){
  const seq=Array.isArray(m.seq)?m.seq.slice(0,256):[];
  const instrument=[0,1,3][Math.round(num(m.voice,0,2,0))],steps=[[0],[0,2],[0,2,4]][Math.round(num(m.chord,0,2,0))];
  const semitone=n=>{let p=scale[n]??scale[n-7]+12;while(p>24)p-=12;return p;};
  const notes=[];let t=0;
  for(const q of seq){
   if(!Array.isArray(q))continue;
   const n=Math.round(Number(q[0])),beats=num(q[1],.5,4,1);
   if(n>=0&&n<=12)for(const d of steps)notes.push([t,semitone(n+d),beats,instrument]);
   t+=beats;
  }
  return {bpm:Math.round(num(m.bpm,30,240,96)),instrument,notes};
 }
 // Graphic: the single poster {heading,sub,date,theme,font,align,size,shape} -> one page of objects (shapes, two rules,
 // three lines of text). Text keeps its position and size; the free curves of shape 3 become three nested arches.
 const palettes=[['#eee2bf','#bc412b','#142838','#f4ac3a'],['#182342','#e395ae','#f3e7d0','#e8c050'],['#102d2b','#72bfb0','#f0ead4','#ec8a43'],['#19191b','#d4cefa','#f6f0ee','#a384e5']];
 function graphic(m){
  const [bg,hot,ink,mid]=palettes[Math.round(num(m.theme,0,3,0))];
  const items=[],item=(type,x,y,w,h,fill,text='',font=0)=>items.push({type,x:Math.round(x*10)/10,y:Math.round(y*10)/10,w:Math.max(1,Math.round(w*10)/10),h:Math.max(1,Math.round(h*10)/10),fill,text,font,angle:0});
  const disk=(x,y,r,fill)=>item(1,x,y,2*r,2*r,fill),box=(x,y,w,h,fill)=>item(2,x+w/2,y+h/2,w,h,fill);
  const shape=Math.round(num(m.shape,0,3,1));
  if(shape===3){item(5,470,200,300,330,hot);item(5,470,200,220,250,ink);item(5,470,200,140,160,mid);}
  else if(shape===1){
   disk(480,139,145,hot);disk(480,139,85,mid);
   for(let i=0;i<11;i++){const y=144+i*17;box(322+i*6,y,300,17,bg);box(324+i*6,y,300,i+4,ink);}
  }else if(shape===0){for(let i=0;i<6;i++)for(let j=0;j<3;j++)disk(368+98*j,26+i*62,29,[mid,ink,hot][(i+j)%3]);}
  else for(let i=0;i<9;i++)disk(470,179,164-i*18,[ink,bg,hot,bg][i%4]);
  box(28,66,280,2,ink);box(28,285,280,2,ink);
  const align=Math.round(num(m.align,0,2,0)),size=num(m.size,20,110,74);
  const line=(raw,baseline,max,wanted,font)=>{
   const text=typeof raw==='string'?raw.slice(0,80):'';if(!text)return;
   const h=Math.min(wanted,max/Math.max(1,text.length*.68)),w=Math.min(max,text.length*h*.56);
   item(4,[27+w/2,171,310-w/2][align],baseline-h*.34,w,h,ink,text,font);
  };
  line(m.sub,48,280,15,0);line(m.heading,198,284,size,[1,0,2][Math.round(num(m.font,0,2,1))]);line(m.date,319,280,16,2);
  return {pages:[{bg,items}],page:0,sel:-1,grid:false,cols:6,step:12,format:0};
 }
 // Math: {fn,a,b,c} -> graph studio state. Same formulas and limits (-10 to 10). The right triangle (fn 3, legs a and b)
 // has no graph in the studio, so it becomes the bare grid plus one triangle stroke on the same points.
 function math(m){
  const fn=Math.round(num(m.fn,0,3,0)),a=num(m.a,-10,10,1),b=num(m.b,-10,10,0),c=num(m.c,-10,10,-2);
  return {a,b,c,fn,ink:fn===3?[{mode:3,color:1,pts:[[300,180],[300+24*a,180-15*b]]}]:[],x:2};
 }
 // Code: {idx,files:[{name,body}]} -> the same files (name up to 55, body up to 50000 characters), cursor line 0.
 function code(m){
  const files=(Array.isArray(m.files)?m.files:[]).slice(0,12).map(f=>({name:String(f?.name??'').slice(0,55),body:String(f?.body??'').slice(0,50000),line:0}));
  if(!files.length)files.push({name:'main.py',body:'',line:0});
  return {i:Math.round(num(m.idx,0,files.length-1,0)),files};
 }
 // Cinema: {idx,shots:[{name,zoom,time,sky}]} -> shots of the studio. Zoom above 190 % is clamped, duration is rounded to whole
 // seconds, the slow push-in of the old preview is motion 1 (push-in). The studio adds blank frames and ink; these start empty.
 function cinema(m){
  const shots=(Array.isArray(m.shots)?m.shots:[]).slice(0,16).map(q=>({name:String(q?.name??'').slice(0,55),sec:Math.round(num(q?.time,1,20,3)),zoom:Math.round(num(q?.zoom,100,190,100)),sky:Math.round(num(q?.sky,0,2,0)),motion:1,blank:false,ink:[]}));
  if(!shots.length)shots.push({name:'Kadar 1',sec:3,zoom:100,sky:0,motion:1,blank:false,ink:[]});
  return {i:Math.round(num(m.idx,0,shots.length-1,0)),shots};
 }
 // Fashion: {sleeve,hem,long,pattern,theme}. The old preview showed three variants of one pattern: the middle one is the record,
 // the outer two are 15 shorter and 18 narrower at the hem and take the next two colours. They become the three pieces
 // "Varijanta A to C" (the middle one selected). Colours are matched by name (petrol, terracotta, indigo, sand), the V neck is kept.
 // Hem width above 104 and length above 265 are clamped to the studio. Horizontal stripes (no equivalent) become checks.
 const hues=[1,0,2,4];
 function fashion(m){
  const sleeve=Math.round(num(m.sleeve,10,135,75)),hem=num(m.hem,54,143,108),long=num(m.long,142,276,247),theme=Math.round(num(m.theme,0,3,1));
  const print=[0,1,2,2][Math.round(num(m.pattern,0,3,1))];
  const piece=i=>({name:'Varijanta '+'ABC'[i],d:Math.round(num(long-(i===1?0:15),146,265,199)),sleeve,hem:Math.round(num(hem-(i===1?0:18),54,104,94)),waist:47,theme:hues[(theme+i+3)%4],print,neck:1});
  return {i:1,pieces:[piece(0),piece(1),piece(2)]};
 }
 // Anatomy: {idx,labels:[[name,x,y]]} -> points of the skeleton layer (the old figure was the skeleton). Names are cut to 38
 // characters (old limit 42), at most 18 points (old limit 16 is lower, so nothing is lost).
 function anatomy(m){
  const points=(Array.isArray(m.labels)?m.labels:[]).slice(0,18).map(p=>({name:String(p?.[0]??'').slice(0,38),x:Math.round(num(p?.[1],0,600,300)),y:Math.round(num(p?.[2],0,360,180))}));
  if(!points.length)points.push({name:'Oznaka',x:300,y:180});
  return {i:Math.round(num(m.idx,0,points.length-1,0)),layer:0,hide:false,points};
 }
 // Economy: three scenarios (75 %, 100 % and 125 % of the quantity) become three months of the plan; the quantity is
 // rounded to whole pieces and limited to 999999, the opening balance is 0.
 function economy(m){
  const units=num(m.units,0,999999,0),price=num(m.price,0,999999,0),cost=num(m.cost,0,999999,0),fixed=num(m.fixed,0,999999,0);
  return {rows:[.75,1,1.25].map(f=>[Math.min(999999,Math.round(units*f)),price,cost,fixed]),start:0,volume:100,chart:0};
 }
 const converters={math,code,cinema,fashion,anatomy,economy,circuit,music,graphic};
 // What a saved state carries that its picture does not show: hidden[id](state) -> [[words for the student, cut]].
 // cut(state) changes a copy so that this part is gone, the picture stays the same (apart from a page or file count) and the
 // studio still opens it. Without cut the part is needed for the picture or the result, so the student is only told.
 const many=(n,one,few,more)=>n+' '+(n%10===1&&n%100!==11?one:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?few:more);
 const named=a=>{const n=a.filter(Boolean);return n.length?': '+n.slice(0,3).map(t=>'„'+t+'”').join(', ')+(n.length>3?' i još '+(n.length-3):''):'';};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const plainMath=()=>({fns:[{s:'',k:0,on:true,y:'',t0:'0',t1:'2π'}],par:[],ink:[],sel:0,x:2,tool:0,a:'0',b:'2',with:-1,x0:'0',n:3,lim:'0',from:'-3',to:'3',by:'1',
  mat:{op:10,A:[['1','2','-1'],['2','-1','1'],['1','1','1']],B:[['1','0','2'],['0','1','1'],['3','1','0']],b:['3','1','4'],k:'2',n:2,step:0}});
 // The rows the code preview draws: long lines wrap at 56 characters (codeRows in fields10.js).
 const codeRows=body=>body.split('\n').reduce((n,l)=>n+Math.max(1,Math.ceil(l.replaceAll('\t','    ').length/56)),0);
 const firstMath=['a x^2 + b x + c',"f'(x)"],firstPar=[['a',.5,-5,5],['b',-1,-5,5],['c',-2,-5,5]],plainSection=()=>({parts:[{t:0,x:60,y:0,b:30,h:160,neg:false},{t:0,x:0,y:160,b:150,h:30,neg:false}],M:20,N:0,i:0});
 // Fields of the calculator that the shown picture does not use, back to their defaults.
 function idleMath(s){
  const r=s.racun,d=plainMath(),use=r.tab?[]:[[],[],['a','b'],['x0'],['lim'],[],[]][r.tool];
  for(const k of ['a','b','x0','lim','from','to','by'])if(!use.includes(k))r[k]=d[k];
  for(const q of r.fns){if(q.k!==1)q.y='';if(!q.k){q.t0='0';q.t1='2π';}}
  if(r.tab){const m=r.mat;if(m.op>2)m.B=d.mat.B;if(m.op!==10)m.b=d.mat.b;if(m.op!==3)m.k='2';}
  Object.assign(s,{a:.5,b:-1,c:-2,fn:0,ink:[],x:2});
 }
 // Paper ratios of the graphic studio, the same as `formats` and `board` in visualarts10.js.
 const papers=[[5,3],[210,297],[297,210],[297,420],[420,297],[1,1],[16,9]];
 const corners=v=>{const c=Math.cos(v.angle*Math.PI/180),n=Math.sin(v.angle*Math.PI/180);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>{const x=i*v.w/2,y=k*v.h/2;return [v.x+x*c-y*n,v.y+x*n+y*c];});};
 // Items of the shown page that reach past the paper, or lie wholly under a later upright rectangle or ellipse (types 2 and 1).
 function unseen(s){
  const [rw,rh]=papers[s.format||0]||papers[0],k=Math.min(600/rw,360/rh),w=rw*k,h=rh*k,x=(600-w)/2,y=(360-h)/2,items=s.pages[s.page].items;
  const past=items.some(v=>corners(v).some(([a,b])=>a<x-.5||a>x+w+.5||b<y-.5||b>y+h+.5));
  const inside=(q,[a,b])=>q.type===2?Math.abs(a-q.x)<=q.w/2&&Math.abs(b-q.y)<=q.h/2:((a-q.x)*2/q.w)**2+((b-q.y)*2/q.h)**2<=1;
  const under=items.some((v,i)=>items.slice(i+1).some(q=>(q.type===1||q.type===2)&&!q.angle&&corners(v).every(p=>inside(q,p))));
  return {past,under};
 }
 // Chemistry keeps four views in one state and its picture shows the chosen one. The defaults are those of kemui.js; the list of
 // calculators follows O.CALCS of kemotopina.js (test/skriveno.test.mjs compares both).
 const chemEq={mode:0,text:'BaCl2 + Na2SO4 -> BaSO4 + NaCl',a:'',b:'',base:false,given:[{u:1,v:2.5,c:.1},{u:1,v:2,c:.1}],p:0,m:2.6},chemTitr={t:1,pk:[4.756],c:.1,V:25,ct:.1},chemCalcs=['krutina','razrjedivanje','udio','jaka','slaba','pufer','priprava','uzorak'];
 // Names the studio gives a chemistry note (MOLECULES and EQUATIONS of kemui.js, compared by test/skriveno.test.mjs).
 const chemNames=['Nova molekula','Acetilsalicilna kiselina','Etanol','Octena kiselina','Paracetamol','Kofein','L-alanin','Glicin, zwitterion','Limunska kiselina','L-askorbinska kiselina','β-D-glukopiranoza','trans-but-2-en','Kolesterol','Taloženje barijeva sulfata','Izgaranje propana','Permanganat i željezo(II)','Dikromat i jodid','Permanganat i vodikov peroksid (polureakcije)','Permanganat i sulfit u lužnatom (polureakcije)','Fotosinteza'];
 // The equation and calculator scripts load with the chemistry group; without them nothing is taken to be printed.
 const chemSolved=e=>{if(typeof KemFormula==='undefined')return null;const q=e.mode?KemFormula.redox(e.a,e.b,e.base):KemFormula.balance(e.text);return q.ok?q:null;};
 // Values of the chosen calculator that its picture does not print: all of them when there is no result, otherwise those it skips.
 const chemLabUnseen=s=>{
  if(typeof KemOtopina==='undefined')return Object.keys(s.lab.vals).length>0;
  const c=KemOtopina.CALCS[s.lab.k],stored=s.lab.vals[c.id];if(!stored)return false;
  const changed=key=>{const f=c.fields.find(q=>q[0]===key);return f[3]!=='preset'&&stored[key]!==f[2];};
  try{c.run(stored);}catch{return c.fields.some(f=>changed(f[0]));}
  if(c.id==='slaba')return changed('p2')||changed('p3');
  if(c.id==='pufer')return !stored.t&&changed('m');
  return c.id==='razrjedivanje'&&changed(['V1','c1','V2','c2'][stored.x]);
 };
 // Amounts and the weighed mass that the picture of the equation does not show.
 const chemEqUnseen=(e,solved)=>{
  const typed=e.given.some(g=>g.u===0&&g.v!==1||g.u!==5&&g.c!==.1),used=e.given.some(g=>g.u);
  // Without a solved equation the picture shows no amounts at all, and without a yield not the weighed mass.
  const am=solved&&used?KemFormula.amounts(solved,e.given,e.m>0?{p:Math.min(e.p,solved.right.length-1),m:e.m}:null):null;
  return typed||used&&!am?.ok||e.m>0&&!am?.result;
 };
 const chem=s=>{
  const e=s.eq,noEq={mode:0,text:'',a:'',b:'',base:false,given:[],p:0,m:0},typed=e.mode?[e.a,e.b]:[e.text];
  const unused=e.mode?!!e.text:!!(e.a||e.b),others=Object.keys(s.lab.vals).filter(id=>s.show!==2||id!==chemCalcs[s.lab.k]);
  // The drawing area of the structure ends where the strip with the formula begins (FLOOR of kemplatno.js).
  const outside=s.show===0&&s.mol.atoms.some(a=>{const x=300+(a.x-s.view.x)*s.view.k,y=163+(a.y-s.view.y)*s.view.k;return x<0||x>600||y<0||y>326;});
  const solved=s.show===1&&chemSolved(e),name=s.title?.replace(/ \(\d+\)$/,'');
  const unseenValues=!!name&&!chemNames.includes(name)||s.show===1&&chemEqUnseen(e,solved)||s.show===2&&chemLabUnseen(s)||s.show===3&&s.lab.t.t%2===0&&!same(s.lab.t.pk,chemTitr.pk);
  return [
   s.show===1&&!solved&&typed.some(Boolean)&&['Upisana jednadžba, koju slika ne ispisuje'+named(typed)],
   unseenValues&&['Upisane vrijednosti koje slika ne ispisuje'],
   outside&&['Atomi izvan vidljivog dijela crteža'],
   s.show!==0&&s.mol.atoms.length&&['Molekula s prikaza „Struktura”',c=>{c.mol={atoms:[],bonds:[]};delete c.title;}],
   s.show!==1&&!same(e,chemEq)&&!same(e,noEq)&&['Upisi s prikaza „Jednadžba”'+named(typed),c=>{c.eq=structuredClone(noEq);delete c.title;}],
   s.show===1&&unused&&['Upisi drugog načina unosa jednadžbe'+named(e.mode?[e.text]:[e.a,e.b]),c=>{if(c.eq.mode)c.eq.text='';else c.eq.a=c.eq.b='';}],
   others.length&&['Upisane vrijednosti računa s prikaza „Otopine” koji nisu na slici',c=>{for(const id of others)delete c.lab.vals[id];}],
   s.show!==3&&!same(s.lab.t,chemTitr)&&['Podaci titracije',c=>{c.lab.t=structuredClone(chemTitr);}]];
 };
 // A1 -> [row, column] of the cells that have something.
 const filled=q=>Object.entries(q.cells).flatMap(([a,e])=>{const v=Array.isArray(e)?e[0]:e;if(v===null)return [];const [,c,r]=/^([A-Z]+)(\d+)$/.exec(a);return [[+r-1,[...c].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1,v]];});
 // Cells of the shown sheet that do not fit its picture: the same top left part as TablUredi.picture takes.
 function outside(q){
  const cells=filled(q),R=Math.max(-1,...cells.map(v=>v[0])),C=Math.max(-1,...cells.map(v=>v[1])),off=new Set(q.hide||[]),rows=new Set();let x=0,y=0,cols=0;
  for(let c=0;c<=C&&cols<40;c++){const v=q.w?.[c]??80;if(x+v>800&&cols)break;x+=v;cols++;}
  for(let r=0;r<=R&&rows.size<40;r++){if(off.has(r))continue;const v=Math.max(20,q.h?.[r]??22);if(y+v>420&&rows.size)break;rows.add(r);y+=v;}
  return cells.some(([r,c])=>!off.has(r)&&(!rows.has(r)||c>=cols));
 }
 // A table that goes with its data goes whole, so these are only named (`data`: not there at all without the data). Leaving
 // them out would change what is shown, and without the data only the picture leaves anyway. Tablica has no hidden columns.
 function calc(s){
  if(s.closed)return [];
  const face=s.sheets.find(q=>q.charts?.some(g=>g.f)),shown=face||s.sheets[s.active],others=s.sheets.filter(q=>q!==shown);
  const rows=s.sheets.reduce((n,q)=>{const full=new Set(filled(q).map(v=>v[0]));return n+(q.hide||[]).filter(r=>full.has(r)).length;},0);
  return [others.length&&'Još '+many(others.length,'list','lista','listova')+named(others.map(q=>q.name)),
   rows&&many(rows,'skriveni redak s podacima','skrivena retka s podacima','skrivenih redaka s podacima'),
   s.sheets.some(q=>filled(q).some(v=>typeof v[2]==='string'&&v[2][0]==='='))&&'Formule iza prikazanih vrijednosti',
   face?filled(face).length&&'Cijela tablica (na slici je samo grafikon)':outside(shown)&&'Ćelije koje na sliku ne stanu',
   s.sheets.some(q=>filled(q).length)&&'Točne vrijednosti i cijeli tekst, i gdje ih slika zaokružuje ili reže']
   .map(text=>text&&{text,data:true});
 }
 const hidden={
  calc,
  chem,
  graphic:s=>[s.pages[s.page].items.some(v=>v.fill.toLowerCase()===s.pages[s.page].bg.toLowerCase())&&['Elementi u boji podloge, koji se možda ne vide'],unseen(s).past&&['Dijelovi elemenata izvan formata papira'],unseen(s).under&&['Elementi potpuno prekriveni drugim oblikom'],s.pages.length>1&&['Još '+many(s.pages.length-1,'stranica koja se ne vidi','stranice koje se ne vide','stranica koje se ne vide')+' na slici',c=>{c.pages=[c.pages[c.page]];c.page=0;}]],
  anatomy:s=>[
   s.hide&&s.points.some(p=>p.name)&&['Nazivi skrivenih oznaka'+named(s.points.map(p=>p.name)),c=>{for(const p of c.points)p.name='';}],
   s.bg&&s.layer!==2&&['Vlastita slika koja sada nije prikazana',c=>{delete c.bg;}]],
  art:s=>{
   const off=l=>!l.visible||!l.alpha,gone=s.layers.filter(l=>off(l)&&(l.part||l.ink.length));
   return [gone.length&&[many(gone.length,'skriveni sloj','skrivena sloja','skrivenih slojeva'),c=>{
     const own=c.layers[c.idx],kept=c.layers.filter(l=>!off(l));if(!kept.length)kept.push({...own,part:0,ink:[]});
     c.idx=Math.max(0,kept.indexOf(own));c.layers=kept;}],
    s.layers.some((l,i)=>l.name!=='Sloj '+(i+1))&&['Nazivi slojeva'+named(s.layers.map(l=>l.name)),c=>{c.layers.forEach((l,i)=>{l.name='Sloj '+(i+1);});}],
    // The eraser (tool 2) only paints over: the strokes under it stay in the state.
    s.layers.some(l=>l.visible&&l.alpha>0&&l.alpha<10&&(l.part||l.ink.length))&&['Jedva vidljivi slojevi'],
    s.layers.some(l=>{const first=l.ink.findIndex(a=>a.tool!==2);return first>=0&&l.ink.slice(first).some(a=>a.tool===2);})&&['Potezi ispod gumice, koji ostaju zapisani']];
  },
  // The strip under the frame shows how long every shot lasts, so the other shots stay as empty frames of the same length.
  cinema:s=>{
   const bare=q=>({name:'',sec:q.sec,zoom:100,sky:0,motion:0,blank:true,ink:[]}),rest=s.shots.filter((q,i)=>i!==s.i&&!same(q,bare(q)));
   return [rest.length&&['Još '+many(rest.length,'kadar','kadra','kadrova')+named(rest.map(q=>q.name)),c=>{c.shots=c.shots.map((q,i)=>i===c.i?q:bare(q));}],
    // The title band is drawn over the frame from y 298 down.
    s.shots[s.i].ink.some(g=>g.pts.some(p=>p[1]>298))&&['Rukopis u kadru ispod trake s naslovom']];
  },
  fashion:s=>{
   // The picture numbers the models, so the others stay in their places as blank ones.
   const from=Math.min(Math.max(s.i-1,0),Math.max(0,s.pieces.length-3)),out=i=>i<from||i>from+2,bare={name:'',d:199,sleeve:68,hem:94,waist:47,theme:0,print:0,neck:0};
   const rest=s.pieces.filter((q,i)=>out(i)&&!same(q,bare));
   return [rest.length&&['Još '+many(rest.length,'model','modela','modela')+named(rest.map(q=>q.name)),c=>{c.pieces=c.pieces.map((q,i)=>out(i)?{...bare}:q);}]];
  },
  code:s=>{
   const rest=s.files.filter((_,i)=>i!==s.i),f=s.files[s.i];
   // With saved output the preview keeps five rows of code, and a plot takes the whole sheet.
   const graph=!!s.out?.p?.some(x=>x?.[0]==='s');
   return [rest.length&&['Još '+many(rest.length,'datoteka koja nije otvorena','datoteke koje nisu otvorene','datoteka koje nisu otvorene')+named(rest.map(q=>q.name)),c=>{c.files=[c.files[c.i]];c.i=0;}],
    f.body&&(graph||codeRows(f.body)>(s.out?5:11))&&['Cijeli kod otvorene datoteke, i redci kojih nema na slici'],
    // Marked, because an export that sends only the files does not carry it.
    s.out&&{text:'Cijeli ispis pokretanja, i redci kojih možda nema na slici',out:true}];
  },
  math:s=>{
   const r=s.racun;if(!r)return [];
   const d=plainMath(),idle=structuredClone(s),typed=r.fns.filter(q=>q.s),shown=typed.filter(q=>q.on);idleMath(idle);
   const graphChanged=()=>!same(typed.map(q=>q.s),firstMath)&&typed.length||r.ink.length||r.par.length&&!same(r.par.map(p=>[p.n,p.v,p.lo,p.hi]),firstPar);
   const w=r.steps,written=w?w.lines.filter(q=>q.trim()):[],worked=w&&(w.task.trim()||w.given.trim()||written.length);
   // What the other cards hold, by card; a cut card goes back to its start.
   const cards=[['Graf',graphChanged,c=>{const {mat,...graph}=plainMath();Object.assign(c.racun,graph);}],['Matrice i sustavi',()=>!same({...r.mat,step:0},d.mat),c=>{c.racun.mat=plainMath().mat;}],['Moj postupak',()=>worked,c=>{delete c.racun.steps;}]];
   const [x0,x1,y0,y1]=r.view,outside=!r.tab&&r.ink.some(g=>g.pts.some(([x,y])=>x<x0||x>x1||y<y0||y>y1));
   return [
    // A row can be too long for the picture or impossible to draw; which ones is not checked here.
    !r.tab&&typed.length&&!same(typed.map(q=>q.s),firstMath)&&['Upisani izrazi, uključujući one koji na sliku ne stanu ili nisu nacrtani'],
    ...cards.map(([name,changed,cut],i)=>i!==r.tab&&changed()&&['Upisi na kartici „'+name+'”',cut]),
    // The picture of the working has the task and the rows, as many as fit.
    r.tab===2&&w.given.trim()&&['Uvjeti upisani uz postupak',c=>{c.racun.steps.given='';}],
    r.tab===2&&(written.length>12||[w.task,...written].some(q=>q.length>60))&&['Redci postupka koji na sliku možda ne stanu ili su na njoj sitni'],
    !same(idle,s)&&['Upisi u poljima koja slika ne koristi',idleMath],
    outside&&['Rukopis koji izlazi izvan vidljivog dijela grafa'],
    !r.tab&&(!r.names&&typed.length||shown.length<typed.length||shown.length>5)&&['Izrazi koji nisu ispisani na slici'+named(typed.filter(q=>!r.names||!q.on).map(q=>q.s))]];
  },
  // The record goes whole: a sheet with one part of a large diagram still names everyone, and a year of death or the years of
  // a couple with one partner can be written where nothing draws them.
  diagrams:s=>{
   const dead=s.kind==='gen'&&s.nodes.some(n=>!n.x&&n.d),lone=s.kind==='gen'&&s.links.some(l=>l.k==='par'&&!l.b&&(l.y||l.z));
   return [s.part&&['Cijeli dijagram, i elementi izvan ovog dijela'+named(s.nodes.map(n=>n.t))],
    (dead||lone)&&['Upisane godine koje slika ne pokazuje',c=>{for(const n of c.nodes)if(!n.x)n.d='';for(const l of c.links)if(l.k==='par'&&!l.b)l.y=l.z='';}]];
  },
  // The map shows the code of each entry, its first text and a short mark. Detection reads the state alone, because the
  // export asks before the group is loaded; the cut runs after, in the studio itself.
  forms:s=>{
   if(!s.t)return [];
   const marks=['role','status','met','min','result','phase','state',...(s.t==='lesson'?[]:['kind'])],lists=Object.values(s.rows);
   // The parties of a law case are never drawn, and no date is.
   const parties=(s.t==='law'&&s.rows.parties)||[],drawn=lists.filter(l=>l!==parties);
   const rest=Object.keys(s.head).length||parties.some(r=>Object.keys(r.f).length)||drawn.some(l=>l.some(r=>{
    const own=Object.entries(r.f).filter(([k])=>!marks.includes(k));
    return own.length>1||own.some(([,v])=>/^\d{4}-\d{2}-\d{2}$/.test(v));
   }));
   return [rest&&['Polja obrasca kojih nema na slici (naslov, sud, stranke, datumi, adrese, opisi, obrazloženja i slično)',c=>Studiji.module('forms').trim(c)],
    drawn.some(l=>l.length)&&['Tekst stavki sa slike, i s imenima u njemu, cijeli i kad na sliku ne stane']];
  },
  beams:s=>s.show===6
   ?[s.nodes.length&&['Nosač i opterećenja (na slici je samo presjek)',c=>{c.nodes=[];c.members=[];c.loads=[];}]]
   :[!same(s.section,plainSection())&&['Presjek i njegove sile',c=>{c.section=plainSection();}],
    s.members.length&&['Nazivi i svojstva presjeka štapova'+named([...new Set(s.members.map(m=>m.n))])],
    // Diagrams and the table (views 1 to 5) leave the loads out, but an unstable structure is drawn with them.
    s.show>0&&s.loads.length&&['Upisana opterećenja, koja na ovom prikazu možda nisu nacrtana'],
    s.nodes.some(n=>{const k=600/s.view.w,x=(n.x-s.view.x)*k,y=334-(n.y-s.view.y)*k;return x<0||x>600||y<34||y>334;})&&['Čvorovi i opterećenja izvan vidljivog dijela crteža']],
  economy:()=>['Upisani iznosi za svaki mjesec: količina, cijena i troškovi'],
  // The picture prints at most a short form of the finding.
  stats:s=>[!!(s.closed?s.said?.length:true)&&['Tekst nalaza za rad, koji slika ne mora prikazati cijeli']],
  tech:s=>['Cijeli 3D model, i strane koje se na slici ne vide',s.mask!==7&&['Skriveni dijelovi sklopa'+named(['Osovina','Čahura','Prsten'].filter((_,i)=>!(s.mask&1<<i)))]],
  // Floors keep their place, because the caption and the stairs depend on it; the furniture and finishes of the others go.
  arch:s=>{
   const bare={window:1900,wall:0,finish:0,seats:[]},rest=s.levels.filter((l,i)=>i!==s.level&&!same(l,bare));
   return ['Cijeli 3D model, i strane koje se na slici ne vide',(s.single||s.inside)&&rest.length&&['Još '+many(rest.length,'etaža','etaže','etaža')+' s namještajem',s.inside?undefined:c=>{c.levels=c.levels.map((l,i)=>i===c.level?l:structuredClone(bare));}]];
  }
 };
 // Studios whose dialog is gone: a record of this kind opens converted in Pro10 and keeps an ordinary export.
 const migrated=new Set(Object.keys(converters));
 // Only these three offer the export for an open Pro10 frame in the note menu (as they did before); the other studios have
 // their own export buttons, and an old record of any migrated kind is exported through the same exporter.
 const framed=new Set(['circuit','music','graphic']);
 const runExport=(id,state)=>{
  if(exporters.has(id)){exporters.get(id)(state);return true;}
  if(typeof Ucitavanje==='undefined'||!Ucitavanje.neucitan(id))return false;
  Ucitavanje.studio(id).then(()=>{if(exporters.has(id))exporters.get(id)(state);},()=>{});
  return true;
 };
 const get=id=>byId.get(id);
 // Studios of the Media layer (legacy kinds in the order Media.fields always had them, then those that only ever had Pro10 frames).
 const mediaFields=()=>[...list.filter(s=>s.legacy==='media'),...list.filter(s=>s.legacy==='labs'),...list.filter(s=>!s.legacy&&s.create==='pro10')].map(s=>s.id);
 return {
  list,groups,get,
  ids:()=>list.map(s=>s.id),
  has:id=>byId.has(id),
  // Plain object id -> {title,icon,summary,sample,tools}, the global `fields` used across the app.
  fields:()=>Object.fromEntries(list.map(s=>[s.id,{title:s.title,icon:s.icon,summary:s.summary,sample:s.sample,tools:s.tools}])),
  name:id=>byId.get(id)?.name||id,
  copy:id=>byId.get(id)?.copy,
  fresh:id=>byId.get(id)?.fresh,
  mediaFields,
  labs:()=>list.filter(s=>s.legacy==='labs').map(s=>s.id),
  // How "Nova bilješka" opens a studio: 'pro10' or 'ink' (drawing studios, no dialog).
  create:id=>byId.get(id)?.create,
  // Title and export label of the tool dialog for a record kind.
  desk:kind=>byId.get(kind)||extra[kind],
  // Single implementation behind the card: the Pro10 module registered under the same id.
  module:id=>typeof Pro10!=='undefined'?Pro10.get(id):undefined,
  initial:id=>Studiji.module(id)?.initial(),
  valid:(id,state)=>typeof Pro10!=='undefined'&&Pro10.valid(id,state),
  render:(c,id,state)=>Pro10.paint(c,id,state),
  open:id=>startPro10(id),
  exporter:(id,fn)=>{exporters.set(id,fn);},
  program:(id,fn)=>{programs.set(id,fn);},
  // Text of the studio's program for a legacy record or a Pro10 state; the studio group loads first when needed (a Promise).
  programText:async(id,m)=>{
   if(!programs.has(id)&&typeof Ucitavanje!=='undefined')await Ucitavanje.studio(id);
   return Studiji.programNow(id,m);
  },
  // Synchronous variant for callers that must open a dialog in the same call (ux13 records the opener only then); throws if the group is not loaded yet.
  programNow:(id,m)=>{
   const state=m?.kind==='pro10'?m.state:converters[id]?.(m);
   if(state===undefined||!programs.has(id))throw Error('program');
   return programs.get(id)(state);
  },
  hasProgram:id=>programs.has(id),
  hasExporter:id=>exporters.has(id),
  exportState:(id,state)=>exporters.get(id)(state),
  convert:(kind,m)=>converters[kind]?.(m),
  // [{text,cut}] for a studio state. An old record of code or film is only described: it is never rewritten.
  hidden:(id,state)=>(state?hidden[id]?.(state)||[]:[]).filter(Boolean).map(q=>typeof q==='string'?{text:q}:Array.isArray(q)?{text:q[0],cut:q[1]}:q),
  // Old records are only described. An old economy record has its own four numbers, and a 3D model is sent whole.
  // A record that cannot be checked must not stop an export; the student is told instead.
  hiddenIn:m=>{try{return Studiji.hiddenOf(m);}catch{return [{text:'Sadržaj ovog zapisa nije se mogao provjeriti'}];}},
  hiddenOf:m=>m?.kind==='pro10'?Studiji.hidden(m.mode,m.state):
   ['code','cinema'].includes(m?.kind)?Studiji.hidden(m.kind,converters[m.kind](m)).map(({text})=>({text})):
   m?.kind==='economy'?[{text:'Upisani iznosi: količina, cijena i troškovi'}]:
   m?.kind==='model'?[{text:'Cijeli 3D model, i strane koje se s ovog kuta ne vide'}]:[],
  // Export of a legacy record: converted to the current state, then the single exporter of that studio.
  // The exporter belongs to a studio script that loads on demand (P-017): when it is not registered yet the group loads first, then the export runs (true means exported or started).
  exportLegacy:(kind,m)=>{
   const state=converters[kind]?.(m);
   return state===undefined?false:runExport(kind,state);
  },
  // Migrated studios: a legacy record or a Pro10 frame is exported through the same exporter (label of the button, or undefined).
  migrated:id=>migrated.has(id),
  exportLabel:m=>{
   const id=m?.kind==='pro10'?m.mode:m?.kind;
   return (m?.kind==='pro10'?framed:migrated).has(id)?byId.get(id).out:undefined;
  },
  exportRecord:m=>{
   const id=m?.kind==='pro10'?m.mode:m?.kind;
   if(!(m?.kind==='pro10'?framed:migrated).has(id))return false;
   const state=m.kind==='pro10'?m.state:converters[id](m);
   return runExport(id,state);
  }
 };
})();
if(typeof module!=='undefined')module.exports=Studiji;
