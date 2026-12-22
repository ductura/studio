'use strict';
// Crtež uz AI alat, zapis (P-091, skupina 'crtezi'). Studio složi upit, student ga pokrene u svom alatu i zalijepi odgovor.
// Odgovor je nepouzdan unos: čita ga vlastiti čitač zatvorenog zapisa, prihvaća samo popisana polja i vrijednosti, a tekst ostaje tekst.
// AI daje strukturu (elemente i veze); raspored računa crtezraspored.js. Ovdje nema DOM-a ni mreže.
const CrtezZapis=(()=>{
 const FORMAT='crtez-1';
 const MAX={input:40000,depth:6,text:90,label:30,time:24,title:100,desc:1500,tool:60,errors:6};
 const SHAPES=['pocetak','korak','odluka','podatak','kraj'];
 const KINDS={
  'dijagram-toka':{name:'Dijagram toka',list:'elementi',min:2,max:40,edges:70,hint:'npr. postupak prijave ispita, od provjere uvjeta do potvrde',
   shape:'"elementi": [{"id": "e1", "tekst": …, "oblik": …}, …],\n  "veze": [{"od": "e1", "do": "e2", "tekst": …}, …]',
   rules:['„oblik” je jedno od: pocetak, korak, odluka, podatak, kraj','svaki element ima svoj „id”, a „od” i „do” u vezama su ti „id”','„tekst” u vezi piši samo kad treba, npr. „da” i „ne” iz odluke','veza ne smije voditi iz elementa u isti element, a dva elementa spaja najviše jedna veza u istom smjeru']},
  organigram:{name:'Organigram',list:'elementi',min:2,max:40,hint:'npr. ustroj manje proizvodne tvrtke s četiri odjela',
   shape:'"elementi": [{"id": "e1", "tekst": …, "nadredeni": null}, {"id": "e2", "tekst": …, "nadredeni": "e1"}, …]',
   rules:['svaki element ima svoj „id”','„nadredeni” je „id” elementa iznad, a za vrh je null','bez kružnih odnosa']},
  'mentalna-mapa':{name:'Mentalna mapa',list:'elementi',min:2,max:50,hint:'npr. uzroci i posljedice industrijske revolucije',
   shape:'"elementi": [{"id": "e1", "tekst": …, "nadredeni": null}, {"id": "e2", "tekst": …, "nadredeni": "e1"}, …]',
   rules:['točno jedan element je središnji pojam i ima „nadredeni”: null','ostali imaju „nadredeni”: „id” pojma na koji se nastavljaju','bez kružnih odnosa']},
  'vremenska-crta':{name:'Vremenska crta',list:'dogadaji',min:2,max:24,hint:'npr. glavni događaji u razvoju računala od 1940. do 1980.',
   shape:'"dogadaji": [{"vrijeme": …, "tekst": …}, …]',
   rules:['događaji idu od najranijeg prema najkasnijem','„vrijeme” je kratko, npr. „1914.” ili „ožujak 2020.”']},
 };
 const fail=message=>Object.assign(Error('zapis'),{userMessage:message});
 // Vrijednost iz odgovora u poruci. Objekti iz čitača nemaju prototip, pa ih String() ne smije dobiti.
 const sort=v=>v===null?'null':Array.isArray(v)?'popis':typeof v==='object'?'objekt':typeof v==='string'?'tekst':typeof v==='number'?'broj':typeof v==='boolean'?'logička vrijednost':'ništa';
 const show=(v,n=40)=>{if(v===undefined||v!==null&&typeof v==='object')return sort(v);const s=String(v).replace(/\s+/g,' ').trim();return '„'+(s.length>n?s.slice(0,n-1)+'…':s)+'”';};

 // Upit koji student kopira. Primjer zapisa namjerno nije ispravan zapis („…”), pa se u zalijepljenom razgovoru ne zamijeni za odgovor.
 function prompt(kind,description){
   const k=KINDS[kind];if(!k)throw Error('kind');
   return 'Složi crtež vrste „'+k.name.toLowerCase()+'” prema opisu na kraju.\n\n'+
    'Odgovori samo jednim JSON zapisom u bloku koda, bez objašnjenja. Zapis izgleda ovako:\n\n'+
    '{\n  "ductura": "'+FORMAT+'",\n  "vrsta": "'+kind+'",\n  "naslov": …,\n  '+k.shape+'\n}\n\nPravila:\n'+
    [...k.rules,'najviše '+k.max+' '+(k.list==='dogadaji'?'događaja':'elemenata')+'; koristi samo onoliko koliko treba',
     'tekst je kratak natpis na hrvatskom, do 60 znakova, bez HTML-a, poveznica i oznaka oblikovanja',
     'koristi samo navedena polja; ne dodaji položaje, boje ni veličine, raspored radi program'].map(r=>'- '+r+'.').join('\n')+
    '\n\nOpis:\n'+String(description||'').trim().slice(0,MAX.desc);
 }
 function correction(kind,errors){
   const k=KINDS[kind];
   return 'Tvoj zadnji odgovor ne odgovara dogovorenom zapisu. Ispravi ovo:\n'+errors.map(e=>'- '+e).join('\n')+
    '\n\nVrati cijeli ispravljeni zapis, samo JSON u bloku koda. Mora imati polja "ductura": "'+FORMAT+'", "vrsta": "'+kind+'", "naslov" i "'+k.list+'"'+(kind==='dijagram-toka'?' te "veze"':'')+'. Ostalo ne mijenjaj.';
 }

 // Čitač JSON-a koji podnosi ono što alati za razgovor stvarno dodaju: tipografske navodnike oko polja, zarez viška i prijelom retka
 // unutar teksta. Sve ostalo je pogreška. Objekti nemaju prototip, ponovljeno polje se odbija.
 const QUOTES='"“”„‟″';
 function reader(s,start){
   let i=start;
   const bad=what=>Object.assign(fail(what),{at:i});
   // Razmaci i komentari izvan teksta. Nezatvoren komentar ide do kraja, pa se odgovor javlja kao prekinut.
   const space=()=>{
     for(;;){
       while(i<s.length&&/\s/.test(s[i]))i++;
       const end=s.startsWith('//',i)?'\n':s.startsWith('/*',i)?'*/':'';if(!end)return;
       const n=s.indexOf(end,i+2);i=n<0?s.length:n+end.length;
     }
   };
   const single=()=>{if("'‘’‚`".includes(s[i]))throw Object.assign(bad('Zapis je u jednostrukim navodnicima, a JSON traži dvostruke ("). Zatraži od alata isti zapis s dvostrukim navodnicima.'),{single:true});};
   const cut='Odgovor je prekinut prije kraja. Zatraži cijeli zapis.';
   function string(){
     const open=s[i++];let out='';
     for(;;){
       if(i>=s.length)throw bad(cut);
       const c=s[i++];
       if(c==='\\'){
         const e=s[i++],map={n:' ',r:' ',t:' ',b:'',f:' ','"':'"','/':'/','\\':'\\'};
         if(e==='u'){const h=s.slice(i,i+4);if(!/^[0-9a-f]{4}$/i.test(h))throw bad('Neispravan znak iza \\u u tekstu '+show(out)+'.');out+=String.fromCharCode(parseInt(h,16));i+=4;}
         else if(e in map)out+=map[e];else throw bad('Neispravna oznaka \\'+(e||'')+' u tekstu '+show(out)+'.');
         continue;
       }
       // Tipografski navodnik zatvara tekst samo ako ga je tipografski i otvorio i ako iza njega slijedi kraj polja.
       if(c==='"'&&open==='"')return out;
       if(open!=='"'&&QUOTES.includes(c)&&/^\s*(?:[,:}\]]|\/[/*]|$)/.test(s.slice(i,i+20)))return out;
       out+=/[\n\r\t]/.test(c)?' ':c;
     }
   }
   function value(depth){
     if(depth>MAX.depth)throw bad('Zapis ima previše ugniježđenih razina.');
     space();
     if(i>=s.length)throw bad(cut);
     const c=s[i];
     if(QUOTES.includes(c))return string();
     single();
     if(c==='{'||c==='['){
       const list=c==='['?[]:null,obj=list?null:Object.create(null),end=list?']':'}';i++;
       for(;;){
         space();if(i>=s.length)throw bad(cut);
         if(s[i]===end){i++;return list||obj;}
         if(list)list.push(value(depth+1));
         else{
           single();
           if(!QUOTES.includes(s[i]))throw bad('Naziv polja mora biti u navodnicima, a ovdje piše '+show(s.slice(i,i+20))+'.');
           const key=string();space();
           if(s[i]!==':')throw bad(i>=s.length?cut:'Iza polja '+show(key)+' nedostaje dvotočka.');
           i++;
           if(key in obj)throw bad('Polje '+show(key)+' ponavlja se u istom elementu.');
           obj[key]=value(depth+1);
         }
         space();if(i>=s.length)throw bad(cut);
         if(s[i]===',')i++;else if(s[i]!==end)throw bad('Nedostaje zarez ili zagrada prije '+show(s.slice(i,i+20))+'.');
       }
     }
     const word=/^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)(?![\w.])/.exec(s.slice(i,i+40));
     if(!word)throw bad('Neočekivan sadržaj '+show(s.slice(i,i+20))+'. Tekst mora biti u navodnicima.');
     i+=word[0].length;return JSON.parse(word[0]);
   }
   return {value:value(0),end:i};
 }
 // Traži zapis u zalijepljenom tekstu. Rečenice i ograda bloka koda oko njega se preskaču.
 function find(raw){
   if(typeof raw!=='string'||!raw.trim())throw fail('Zalijepi odgovor AI alata.');
   if(raw.length>MAX.input)throw fail('Odgovor je predug (granica je '+MAX.input.toLocaleString('hr-HR')+' znakova). Zalijepi samo zapis, ne cijeli razgovor.');
   const s=raw.replace(/[\u200b-\u200d\u2060\ufeff]/g,'').replace(/\u00a0/g,' '),found=[];
   let first=null,tries=0;
   for(let i=s.indexOf('{');i>=0&&tries<300;tries++){
     let end=i+1;
     try{const r=reader(s,i);if('ductura' in r.value){found.push(r.value);end=r.end;}else if(Object.keys(r.value).length)first??=fail('Zapisu nedostaje polje "ductura": "'+FORMAT+'".');}
     catch(e){if(!e.userMessage)throw e;if(e.single&&!first?.single)first=e;else first??=e;}
     i=s.indexOf('{',end);
   }
   if(found.length>1)throw fail('U odgovoru su dva zapisa ili više njih. Zalijepi samo jedan.');
   if(!found.length)throw first||fail(/<svg|<html|<!doctype|<div|```(?:mermaid|html|svg|python)/i.test(s)?
     'Odgovor je program ili stranica (npr. HTML, SVG, Mermaid ili Python), a Studio čita samo dogovoreni JSON zapis.':
     'U odgovoru nema zapisa crteža. Kopiraj cijeli odgovor alata, zajedno s vitičastim zagradama.');
   return found[0];
 }
 // Natpis: samo tekst. Oznake podebljanja i <br> uklanjaju se jer ih alati dodaju u natpise; druge HTML oznake i poveznice se odbijaju.
 function clean(v,where,max,errors,optional=false){
   if(v===undefined||v===null||v===''){if(!optional)errors.push(where+' nema tekst.');return '';}
   if(typeof v==='number')v=String(v);
   if(typeof v!=='string'){errors.push(where+' mora biti tekst.');return '';}
   const t=v.normalize('NFC').replace(/<br\s*\/?>/gi,' ').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/[\p{Cc}\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/g,' ').trim();
   if(/<[/!]?[a-z][\w-]*(?:[\s/]+[\w:-]+\s*=|\s*\/?>)/i.test(t)||/<!-{2}/.test(t))errors.push(where+' sadrži HTML oznaku. Dopušten je samo običan tekst.');
   else if(/\b(?:https?|ftp|file|javascript|data|vbscript):\S|\bwww\.\S/i.test(t))errors.push(where+' sadrži poveznicu. Dopušten je samo običan tekst.');
   else if(!t&&!optional)errors.push(where+' nema tekst.');
   else if([...t].length>max)errors.push(where+' predug je ('+[...t].length+' znakova, najviše '+max+'): '+show(t)+'.');
   return t;
 }
 // Oblik smije biti napisan velikim slovom i s kvačicama („Početak”).
 const shape=v=>{const t=typeof v==='string'?v.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase():'';return SHAPES.includes(t)?t:v;};
 const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 function only(o,keys,where,errors){for(const k of Object.keys(o))if(!keys.includes(k))errors.push(where+' ima polje '+show(k)+' koje nije dio zapisa. Dopušteno: '+keys.join(', ')+'.');}
 // Upućivanje na element mora biti sam „id”. Alati znaju upisati cijeli element, pa poruka to izričito kaže.
 const wrong=(where,key,v)=>where+': "'+key+'" mora biti "id" elementa (tekst ili broj), a ne '+sort(v)+'.';
 const ident=v=>typeof v==='number'&&Number.isSafeInteger(v)?String(v):typeof v==='string'&&/^[\p{L}\p{N}_.-]{1,40}$/u.test(v.trim())?v.trim():null;

 // Vraća {ok, drawing} ili {ok:false, errors}. Crtež ima samo provjerena polja: {kind,title,nodes:[{id,text,shape?,parent?,time?}],edges:[{from,to,text}]}.
 function read(raw,kind){
   let v;
   try{v=find(raw);}catch(e){if(!e.userMessage)throw e;return {ok:false,errors:[e.userMessage]};}
   const spec=KINDS[kind],errors=[];
   if(v.ductura!==FORMAT)return {ok:false,errors:['Polje "ductura" mora biti tekst "'+FORMAT+'", a piše '+show(v.ductura)+'.']};
   if(v.vrsta!==kind)return {ok:false,errors:['Odabrana je vrsta „'+spec.name+'”, a u odgovoru piše '+show(typeof v.vrsta==='string'&&Object.hasOwn(KINDS,v.vrsta)?KINDS[v.vrsta].name:v.vrsta)+'. Polje "vrsta" mora biti tekst "'+kind+'".']};
   const flow=kind==='dijagram-toka',time=kind==='vremenska-crta';
   only(v,['ductura','vrsta','naslov',spec.list,...(flow?['veze']:[])],'Zapis',errors);
   const title=clean(v.naslov,'Naslov',MAX.title,errors,true),rows=v[spec.list],nodes=[],edges=[],byId=new Map();
   const noun=time?'događaja':'elemenata';
   if(!Array.isArray(rows))return {ok:false,errors:[rows===undefined?'Zapisu nedostaje popis "'+spec.list+'".':'Polje "'+spec.list+'" mora biti popis u uglatim zagradama, a ne '+sort(rows)+'.']};
   if(rows.length<spec.min||rows.length>spec.max)return {ok:false,errors:['Popis "'+spec.list+'" ima '+rows.length+' '+noun+', a treba ih biti od '+spec.min+' do '+spec.max+'.']};
   rows.forEach((r,i)=>{
     const at=(time?'Događaj ':'Element ')+(i+1);
     if(!isObj(r)){errors.push(at+' nije zapisan kao objekt u vitičastim zagradama.');return;}
     const text=clean(r.tekst,at,MAX.text,errors);
     if(time){only(r,['vrijeme','tekst'],at,errors);nodes.push({id:'d'+i,text,time:clean(r.vrijeme,at+' (vrijeme)',MAX.time,errors)});return;}
     only(r,['id','tekst',flow?'oblik':'nadredeni'],at,errors);
     const id=ident(r.id);
     if(id===null){errors.push(r.id===undefined||typeof r.id==='string'||typeof r.id==='number'?at+' nema ispravan "id" (slova i brojke, do 40 znakova).':at+': "id" mora biti tekst ili broj, a ne '+sort(r.id)+'.');return;}
     if(byId.has(id)){errors.push('Oznaka "id": '+show(id)+' pojavljuje se više puta. Svaki element treba svoju.');return;}
     const node={id,text};byId.set(id,node);nodes.push(node);
     if(flow){node.shape=r.oblik===undefined?'korak':shape(r.oblik);if(!SHAPES.includes(node.shape))errors.push((typeof node.shape==='string'?at+' ima oblik '+show(node.shape):at+': "oblik" mora biti tekst, a ne '+sort(node.shape))+'. Dopušteno: '+SHAPES.join(', ')+'.');}
     else if(r.nadredeni&&!['string','number'].includes(typeof r.nadredeni)||r.nadredeni===false)errors.push(wrong(at,'nadredeni',r.nadredeni).replace('(tekst ili broj)','iznad ili null za vrh'));
     else node.parent=r.nadredeni===null||r.nadredeni===undefined||r.nadredeni===''?null:ident(r.nadredeni)??show(r.nadredeni);
   });
   if(flow){
     const list=v.veze;
     if(!Array.isArray(list)||!list.length)errors.push(list===undefined||Array.isArray(list)?'Zapisu nedostaje popis "veze".':'Polje "veze" mora biti popis u uglatim zagradama, a ne '+sort(list)+'.');
     else if(list.length>spec.edges)errors.push('Popis "veze" ima '+list.length+' veza, a dopušteno je najviše '+spec.edges+'.');
     else{
       const seen=new Set();
       list.forEach((r,i)=>{
         const at='Veza '+(i+1);
         if(!isObj(r)){errors.push(at+' nije zapisana kao objekt u vitičastim zagradama.');return;}
         only(r,['od','do','tekst'],at,errors);
         const from=ident(r.od),to=ident(r.do),text=clean(r.tekst,at,MAX.label,errors,true);
         for(const [key,id] of [['od',from],['do',to]]){
           if(r[key]===undefined)errors.push(at+' nema polje "'+key+'".');
           else if(!['string','number'].includes(typeof r[key]))errors.push(wrong(at,key,r[key]));
           else if(id===null||!byId.has(id))errors.push(at+': u polju "'+key+'" piše '+show(r[key])+', a takvog elementa nema na popisu.');
         }
         if(from!==null&&from===to)errors.push(at+' vodi iz elementa '+show(from)+' u isti element.');
         const key=JSON.stringify([from,to]);
         if(seen.has(key))errors.push('Između '+show(from)+' i '+show(to)+' ima više veza u istom smjeru. Ostavi jednu.');
         seen.add(key);edges.push({from,to,text});
       });
     }
   }else if(!time&&!errors.length){
     for(const n of nodes)if(n.parent!==null&&!byId.has(n.parent))errors.push('Element '+show(n.text)+' ima "nadredeni": '+show(n.parent)+', a takvog elementa nema na popisu.');
     if(!errors.length){
       for(const n of nodes){let p=n,steps=0;while(p.parent!==null&&steps++<=nodes.length)p=byId.get(p.parent);if(p.parent!==null){errors.push('Element '+show(n.text)+' je u kružnom odnosu: preko polja "nadredeni" vraća se na sebe.');break;}}
       const roots=nodes.filter(n=>n.parent===null).length;
       if(!errors.length&&kind==='mentalna-mapa'&&roots!==1)errors.push('Mentalna mapa mora imati točno jedan središnji pojam ("nadredeni": null), a ima ih '+roots+'.');
     }
   }
   if(errors.length)return {ok:false,errors:errors.length>MAX.errors?[...errors.slice(0,MAX.errors),'I još '+(errors.length-MAX.errors)+' sličnih mjesta.']:errors};
   return {ok:true,drawing:{kind,title,nodes,edges}};
 }
 const tool=t=>Board.toolName(t);
 return {FORMAT,MAX,KINDS,SHAPES,prompt,correction,read,tool};
})();
if(typeof module!=='undefined')module.exports=CrtezZapis;
