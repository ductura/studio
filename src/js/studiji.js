'use strict';
// P-049: the single registry of studios. Every other table of studio names,
// icons, summaries, groups and exports derives from `list` below.
//
// Two storage forms of a studio exist in saved notes and both must keep opening:
//  - "pro10": {kind:'pro10',mode:id,state} written by the studio opened from the card (Pro10 module);
//  - "legacy": {kind:id,...} records written by the older tool dialog (Media.kinds, Labs or desk.js).
// `legacy` below says which implementation reads the second form ('labs' or 'media', null for none).
// `create` says what "Nova bilješka" opens for new work ('pro10' or 'ink' for drawing studios).
// Circuit, music and graphic have no dialog any more (P-049): their legacy records are converted to the Pro10 state
// by the pure functions in `converters` (the saved record stays untouched, the converted state is a new frame).
const Studiji=(()=>{
 const tools={tech:['free','line','rect','circle','measure'],arch:['free','wall','room','door','measure'],art:['ink','graphite','wash','gouache']};
 const list=[
  {id:'math',group:'Tehnički',title:'Matematika',summary:'Grafovi funkcija i geometrijske konstrukcije.',copy:'Rukopis, grafovi i konstrukcije',sample:'Obitelj parabola',task:'Graf i geometrija',out:'PNG',fresh:'Matematika',legacy:'labs',create:'pro10',texts:['Prvo pratim graf osnovne funkcije.','Kako se oblik mijenja kada promijenim koeficijente?','Uspoređujem položaj krivulje i presjeke s osima.']},
  {id:'code',group:'Tehnički',title:'Programiranje',summary:'Uređivanje datoteka i prijenos koda u rad.',copy:'Datoteke i povijest koda',sample:'Prosjek mjerenja',task:'Uredi kod',out:'IPYNB',fresh:'Programiranje',legacy:'labs',create:'pro10',texts:['Odvajam ulazne podatke od izračuna.','Pomoćnu funkciju držim u posebnoj datoteci.','Dodajem provjeru praznog niza.']},
  {id:'cinema',group:'Umjetnički',title:'Film i animacija',summary:'Knjiga snimanja, kadrovi i pregled sekvence.',copy:'Kadrovi, trajanje i montaža',sample:'Preko otoka',task:'Knjiga snimanja',out:'PNG',fresh:'Film i animacija',legacy:'labs',create:'pro10',texts:['Opći plan uvodi otok u ranu zoru.','Kamera prati brod prema svjetioniku.','Završni kadar ostavljam dulje u slici.']},
  {id:'fashion',group:'Umjetnički',title:'Modni dizajn',summary:'Krojevi, uzorci tkanina i varijante kolekcije.',copy:'Krojevi, tkanine i kolekcije',sample:'Kolekcija Lan',task:'Oblikuj kroj',out:'PNG',fresh:'Modni dizajn',legacy:'labs',create:'pro10',texts:['Isprobavam nekoliko duljina rukava.','Podešavam širinu donjeg ruba.','Povezujem boju i uzorak tkanine.']},
  {id:'anatomy',group:'Ostali',title:'Anatomija',name:'Medicina',summary:'Označavanje struktura na shemi tijela.',copy:'Ilustracije i oznake struktura',sample:'Anatomske regije',task:'Označi strukture',out:'PNG',fresh:'Anatomija',legacy:'labs',create:'pro10',texts:['Na shemi određujem položaj glave.','Uspoređujem lijevu i desnu stranu slike.','Dodajem oznake za ponavljanje gradiva.']},
  {id:'economy',group:'Ostali',title:'Ekonomija',summary:'Tablični izračuni, scenariji i grafikoni.',copy:'Troškovi, prihodi i scenariji',sample:'Plan radionice',task:'Tablica i graf',out:'CSV',fresh:'Ekonomija',legacy:'labs',create:'pro10',texts:['Procjenjujem broj sudionika radionice.','Mijenjam cijenu i trošak po sudioniku.','Uspoređujem tri scenarija prihoda i rashoda.']},
  {id:'tech',group:'Tehnički',title:'Tehničko crtanje',name:'Strojarstvo',summary:'Pravci, kutovi, kružnice i kote u milimetrima.',copy:'Sklop, presjeci i tolerancije',sample:'Spojna ploča',fresh:'Tehnički nacrt',legacy:null,create:'ink',tools:tools.tech},
  {id:'arch',group:'Tehnički',title:'Arhitektura',summary:'Zidovi, prostorije, vrata i površine u m².',copy:'Etaže, oprema i obilazak prostora',sample:'Stan uz more',fresh:'Novi tlocrt',legacy:null,create:'ink',tools:tools.arch},
  {id:'art',group:'Umjetnički',title:'Likovni atelje',name:'Likovna umjetnost',summary:'Četiri kista, paleta boja i tri sloja slike.',copy:'Pigmenti, teksture i slojevi',sample:'Zadnje svjetlo',fresh:'Nova slika',legacy:null,create:'ink',tools:tools.art},
  {id:'circuit',group:'Tehnički',title:'Elektrotehnika',summary:'Strujni krug, izračun struje i primjer u C-u.',copy:'Slaganje i simulacija DC kruga',sample:'Dva otpornika',out:'Primjer u C-u',fresh:'Novi strujni krug',legacy:'media',create:'pro10'},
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
 const converters={
  // Legacy economy record (three scenarios) as the state of the current economy studio.
  economy:m=>({rows:[.75,1,1.25].map(f=>[Math.round(m.units*f),m.price,m.cost,m.fixed]),start:0,volume:100,chart:0}),
  circuit,music,graphic
 };
 // Studios whose dialog is gone: a record of this kind opens converted in Pro10, and these three keep an ordinary export.
 const migrated=new Set(['circuit','music','graphic']);
 const runExport=(id,state)=>{
  if(exporters.has(id)){exporters.get(id)(state);return true;}
  if(typeof Ucitavanje==='undefined'||!Ucitavanje.neucitan(id))return false;
  Ucitavanje.studio(id).then(()=>{if(exporters.has(id))exporters.get(id)(state);},()=>{});
  return true;
 };
 const get=id=>byId.get(id);
 // Legacy kinds readable through the Media layer, in the order Media.fields always had them.
 const mediaFields=()=>[...list.filter(s=>s.legacy==='media'),...list.filter(s=>s.legacy==='labs')].map(s=>s.id);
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
  hasExporter:id=>exporters.has(id),
  exportState:(id,state)=>exporters.get(id)(state),
  convert:(kind,m)=>converters[kind]?.(m),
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
   return migrated.has(id)?byId.get(id).out:undefined;
  },
  exportRecord:m=>{
   const id=m?.kind==='pro10'?m.mode:m?.kind;
   if(!migrated.has(id))return false;
   const state=m.kind==='pro10'?m.state:converters[id](m);
   return runExport(id,state);
  }
 };
})();
if(typeof module!=='undefined')module.exports=Studiji;
