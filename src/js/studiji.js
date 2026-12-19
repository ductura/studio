'use strict';
// P-049: the single registry of studios. Every other table of studio names,
// icons, summaries, groups and exports derives from `list` below.
//
// Two storage forms of a studio exist in saved notes and both must keep opening:
//  - "pro10": {kind:'pro10',mode:id,state} written by the studio opened from the card (Pro10 module);
//  - "legacy": {kind:id,...} records written by the older tool dialog (Media.kinds, Labs or desk.js).
// `legacy` below says which implementation reads the second form ('labs' or 'media', null for none).
// `create` says what "Nova bilješka" opens for new work.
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
  {id:'circuit',group:'Tehnički',title:'Elektrotehnika',summary:'Strujni krug, izračun struje i primjer u C-u.',copy:'Slaganje i simulacija DC kruga',sample:'Dva otpornika',task:'Strujni krug',out:'Primjer u C-u',fresh:'Novi strujni krug',legacy:'media',create:'desk'},
  {id:'music',group:'Umjetnički',title:'Glazba',summary:'Note, ritam, slušanje i izvoz u MIDI.',copy:'Klavijatura i snimanje izvedbe',sample:'Mala etida',task:'Notni zapis',out:'MIDI',fresh:'Nova skladba',legacy:'media',create:'desk'},
  {id:'graphic',group:'Umjetnički',title:'Grafički dizajn',summary:'Plakat, tipografija, paleta i vektorski izvoz.',copy:'Vektori, logotipi i prijelom',sample:'Plima',task:'Uredi plakat',out:'SVG',fresh:'Novi plakat',legacy:'media',create:'desk'}
 ];
 for(const s of list){s.icon=s.id;s.tools=s.tools||[];s.name=s.name||s.title;}
 const byId=new Map(list.map(s=>[s.id,s]));
 const groups=['Tehnički','Umjetnički','Ostali'].map(name=>[name,list.filter(s=>s.group===name).map(s=>s.id)]);
 // Dialog item that is not a studio (3D view of drawings) still needs a title and export label.
 const extra={model:{task:'3D model',out:'OBJ'}};
 // Exporters registered by the module that owns a studio's state: fn(state) downloads a file.
 const exporters=new Map();
 // Legacy economy record (three scenarios) as the state of the current economy studio.
 const converters={
  economy:m=>({rows:[.75,1,1.25].map(f=>[Math.round(m.units*f),m.price,m.cost,m.fixed]),start:0,volume:100,chart:0})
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
  // How "Nova bilješka" opens a studio: 'pro10', 'desk' or 'ink' (drawing studios, no dialog).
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
   const state=converters[kind]?.(m);if(state===undefined)return false;
   if(exporters.has(kind)){exporters.get(kind)(state);return true;}
   if(typeof Ucitavanje==='undefined'||!Ucitavanje.neucitan(kind))return false;
   Ucitavanje.studio(kind).then(()=>{if(exporters.has(kind))exporters.get(kind)(state);},()=>{});
   return true;
  }
 };
})();
if(typeof module!=='undefined')module.exports=Studiji;
