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
  // Vrste koje se otvaraju u postojećem studiju: AI daje elemente i spojeve, a provjerava ih proračun tog studija.
  'elektricna-shema':{name:'Električna shema',studio:'circuit',list:'elementi',min:2,max:10,hint:'npr. izvor 12 V, u seriji otpornik 100 Ω i paralela otpornika 220 Ω i 330 Ω',
   shape:'"elementi": [{"id": "V1", "vrsta": "izvor", "iznos": …, "od": "A", "do": "B"}, {"id": "R1", "vrsta": "otpornik", "iznos": …, "od": "A", "do": "B"}, …]',
   rules:['„vrsta” je jedno od: izvor, strujni-izvor, otpornik, zaruljica, kondenzator, zavojnica, sklopka','„od” i „do” su nazivi čvorova, npr. „A”, „B”, „C”; priključci s istim nazivom čvora međusobno su spojeni','kod izvora je „od” plus, a „do” minus; struja strujnog izvora izlazi u čvor „od”','„iznos” je broj bez jedinice, u osnovnoj jedinici: V, A, Ω, F ili H; decimale se pišu s točkom','sklopka nema „iznos”, nego „stanje”: „zatvorena” ili „otvorena”','krug je zatvoren, ima barem jedan izvor i nema kratkog spoja; vodiče ne navodi kao elemente','studio računa: izvor od 0.1 do 48 V, strujni izvor od 0.000001 do 10 A, otpornik i žarulju od 1 do 1000000 Ω, kondenzator od 0.000000001 do 1 F, zavojnicu od 0.000000001 do 1000 H','ne mijenjaj vrijednosti iz opisa: ako je neka izvan tih raspona ili element nije na popisu, upiši ga kako piše u opisu']},
  'shema-nosaca':{name:'Shema nosača',studio:'beams',list:'cvorovi',min:2,max:20,members:30,loads:30,hint:'npr. prosta greda raspona 6 m s kontinuiranim opterećenjem 10 kN/m i silom 12 kN na 2 m od lijevog ležaja',
   shape:'"cvorovi": [{"id": "A", "x": 0, "y": 0, "oslonac": "nepomicni"}, …],\n  "stapovi": [{"od": "A", "do": "B"}, …],\n  "opterecenja": [{"vrsta": "sila", "cvor": "B", "iznos": …, "smjer": "dolje"}, {"vrsta": "kontinuirano", "od": "A", "do": "B", "iznos": …}, …]',
   rules:['mjere su u m, sile u kN, kontinuirano opterećenje u kN/m, moment u kNm; „x” raste udesno, a „y” prema gore','brojevi su bez jedinice, a decimale se pišu s točkom','„oslonac” je jedno od: uklijesteno, nepomicni, pomicni; pomicni se pomiče vodoravno; čvor bez oslonca nema to polje','unutarnji zglob ima „zglob”: true','na mjesto svake sile, momenta, oslonca i granice opterećenja stavi čvor, a štap neka spaja samo susjedne čvorove','ako se štapovi u opisu križaju bez spoja, ne dodaj čvor','„sila” ima „cvor”, „iznos” i „smjer” (dolje, gore, lijevo ili desno)','„moment” ima „cvor” i „iznos”, pozitivan suprotno od kazaljke na satu','„kontinuirano” djeluje prema dolje na cijeli štap između „od” i „do”; ako se linearno mijenja, dodaj „iznosKraj”','na kosom štapu „kontinuirano” mora imati „po”: „duljini” (po metru duljine štapa, npr. vlastita težina) ili „tlocrtu” (po metru tlocrta, npr. snijeg), onako kako je zadano u opisu','ako opis navodi presjek, štap ima „presjek”, npr. „IPE 300”; inače to polje izostavi','studio prima koordinate od -100 do 100 m i opterećenja do 100000','ne mijenjaj vrijednosti iz opisa i ne dodaj oslonce, zglobove, spojeve ni čvorove koji mijenjaju konstrukciju iz opisa']},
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
    [...k.rules,'najviše '+k.max+' '+({dogadaji:'događaja',cvorovi:'čvorova'}[k.list]||'elemenata')+'; koristi samo onoliko koliko treba',
     k.studio?'naslov je kratak, na hrvatskom, bez HTML-a i poveznica':'tekst je kratak natpis na hrvatskom, do 60 znakova, bez HTML-a, poveznica i oznaka oblikovanja',
     k.studio==='beams'?'koristi samo navedena polja; ne dodaj rezultate, njih računa program':k.studio?'koristi samo navedena polja; ne dodaj položaje ni rezultate, njih računa program':'koristi samo navedena polja; ne dodaj položaje, boje ni veličine, raspored radi program'].map(r=>'- '+r+'.').join('\n')+
    '\n\nOpis:\n'+String(description||'').trim().slice(0,MAX.desc);
 }
 function correction(kind,errors){
   const k=KINDS[kind];
   return 'Tvoj zadnji odgovor ne odgovara dogovorenom zapisu. Ispravi ovo:\n'+errors.map(e=>'- '+e).join('\n')+
    '\n\nVrati cijeli ispravljeni zapis, samo JSON u bloku koda. Mora imati polja "ductura": "'+FORMAT+'", "vrsta": "'+kind+'", "naslov" i "'+k.list+'"'+(kind==='dijagram-toka'?' te "veze"':kind==='shema-nosaca'?' te "stapovi" i "opterecenja"':'')+'. Ostalo ne mijenjaj.'+(k.studio?' Ne mijenjaj vrijednosti iz opisa. Oslonce, zglobove i spojeve mijenjaj samo ako se razlikuju od opisa. Ako je u opisu upravo tako, vrati isti zapis.':'');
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
   let first=null,tries=0,spent=0;
   // Uz broj pokušaja ograničen je i ukupno pročitani tekst, pa niz nezatvorenih navodnika ne usporava čitanje.
   for(let i=s.indexOf('{');i>=0&&tries<300&&spent<4*s.length;tries++){
     let end=i+1;
     try{const r=reader(s,i);spent+=r.end-i;if('ductura' in r.value){found.push(r.value);end=r.end;}else if(Object.keys(r.value).length)first??=fail('Zapisu nedostaje polje "ductura": "'+FORMAT+'".');}
     catch(e){if(!e.userMessage)throw e;spent+=e.at-i;if(e.single&&!first?.single)first=e;else first??=e;}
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
 // Naziv iz zapisa uspoređuje se bez kvačica, razmaka, crtica i velikih slova („žaruljica”, „strujni izvor”, „IPE300”).
 // Razmak i crtica ispuštaju se samo između slova ili brojki, pa „-gore” ostaje nepoznato.
 const plain=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim().replace(/(?<=[\p{L}\p{N}])[\s_-]+(?=[\p{L}\p{N}])/gu,'');
 // Drugi nazivi s istim, nedvosmislenim značenjem.
 const ALIAS={naponskiizvor:'izvor',zarulja:'zaruljica',otpor:'otpornik',premadolje:'dolje',premagore:'gore',premalijevo:'lijevo',premadesno:'desno'};
 const match=(v,keys)=>{if(typeof v!=='string')return;const p=plain(v),want=Object.hasOwn(ALIAS,p)?ALIAS[p]:p;return keys.find(key=>plain(key)===want);};
 // Oblik smije biti napisan velikim slovom i s kvačicama („Početak”).
 const shape=v=>{const t=typeof v==='string'?v.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase():'';return SHAPES.includes(t)?t:v;};
 // Granica studija nije pogreška u zapisu: uz nju se ne nudi ispravak, da alat ne bi mijenjao zadatak.
 // why: {row} za vrijednost izvan raspona, 'studio' kad se ista shema ipak može nacrtati u studiju.
 const beyond=(errors,message,why)=>{
   (errors.limits??=new Set()).add(message);
   if(why?.row)(errors.value??=new Set()).add(why.row);
   if(why==='studio')(errors.drawable??=new Set()).add(message);
   errors.push(message);
 };
 // Ispravak se nudi samo za pogreške zapisa (fix); limit znači da drugih nema.
 function report(errors){
   const limits=errors.limits||new Set(),short=list=>list.length>MAX.errors?[...list.slice(0,MAX.errors),'I još '+(list.length-MAX.errors)+' sličnih mjesta.']:list;
   const list=[...new Set(errors)],fix=list.filter(m=>!limits.has(m));
   return {errors:short(list),fix:short(fix),...(fix.length?{}:{limit:true}),...(limits.size?{outside:true}:{}),...(errors.value?{value:[...errors.value]}:{}),...(errors.unknown?{unknown:true}:{}),
     ...(limits.size&&[...limits].every(m=>errors.drawable?.has(m))?{studio:true}:{})};
 }
 const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 function only(o,keys,where,errors){for(const k of Object.keys(o))if(!keys.includes(k))errors.push(where+' ima polje '+show(k)+' koje nije dio zapisa. Dopušteno: '+keys.join(', ')+'.');}
 // Upućivanje na element mora biti sam „id”. Alati znaju upisati cijeli element, pa poruka to izričito kaže.
 const wrong=(where,key,v)=>where+': "'+key+'" mora biti "id" elementa (tekst ili broj), a ne '+sort(v)+'.';
 const ident=v=>typeof v==='number'&&Number.isSafeInteger(v)?String(v):typeof v==='string'&&/^[\p{L}\p{N}_.-]{1,40}$/u.test(v.trim())?v.trim().normalize('NFC'):null;

 // Broj iz odgovora. Tekst „10” je broj, a „10 kN” ili „2,5” nije: jedinicu i zarez Studio ne pogađa.
 function num(v,where,key,min,max,errors){
   const n=typeof v==='string'&&/^\s*-?\d+(?:\.\d+)?\s*$/.test(v)?Number(v):v;
   if(v===undefined)errors.push(where+' nema polje "'+key+'".');
   else if(typeof n!=='number'||!Number.isFinite(n))errors.push(where+': "'+key+'" mora biti broj bez jedinice, s decimalnom točkom, a piše '+show(v)+'.');
   else if(n<min||n>max){const message=where+': "'+key+'" je '+show(v)+', a dopušteno je od '+min+' do '+max+'.';if(n>0||min<0)beyond(errors,message,{row:where});else errors.push(message);}
   else return n;
   return 0;
 }
 function pick(v,where,key,list,errors){const found=match(v,Object.keys(list));if(found!==undefined)return list[found];if(v!==undefined)errors.unknown=true;errors.push(where+(v===undefined?' nema polje "'+key+'".':': "'+key+'" je '+show(v)+'.')+' Dopušteno: '+Object.keys(list).join(', ')+'.');return null;}
 // Granice su iste kao u studiju Elektrotehnika; test ih uspoređuje s njegovom provjerom.
 const PARTS={izvor:['V',.1,48],'strujni-izvor':['A',1e-6,10],otpornik:['R',1,1e6],zaruljica:['L',1,1e6],kondenzator:['C',1e-9,1],zavojnica:['H',1e-9,1e3],sklopka:['S',0,1]};
 function circuit(rows,errors){
   const parts=[],used=new Set();
   rows.forEach((r,i)=>{
     const at='Element '+(i+1);
     if(!isObj(r)){errors.push(at+' nije zapisan kao objekt u vitičastim zagradama.');return;}
     const kind=match(r.vrsta,Object.keys(PARTS)),known=kind===undefined?null:PARTS[kind],id=ident(r.id);
     only(r,['id','vrsta',known?.[0]==='S'?'stanje':'iznos','od','do'],at,errors);
     if(!known)pick(r.vrsta,at,'vrsta',PARTS,errors);
     if(id===null)errors.push(at+' nema ispravan "id" (slova i brojke, do 40 znakova).');
     else if(used.has(id))errors.push('Oznaka "id": '+show(id)+' pojavljuje se više puta. Svaki element treba svoju.');
     used.add(id);
     const ends=['od','do'].map(key=>{const n=ident(r[key]);if(n===null)errors.push(at+': "'+key+'" mora biti naziv čvora, npr. "A", a piše '+show(r[key])+'.');return n;});
     if(ends[0]!==null&&ends[0]===ends[1])errors.push(at+' ima oba priključka u čvoru '+show(ends[0])+', pa je kratko spojen.');
     const n=!known?0:known[0]==='S'?pick(r.stanje,at,'stanje',{zatvorena:1,otvorena:0},errors):num(r.iznos,at,'iznos',known[1],known[2],errors);
     // Negativan izvor isto je što i izvor okrenutih priključaka: „od” je plus, a struja izlazi u „od”.
     const minus=typeof r.iznos==='number'?Number.isFinite(r.iznos)&&r.iznos<0:typeof r.iznos==='string'&&/^\s*-\d+(?:\.\d+)?\s*$/.test(r.iznos)&&Number(r.iznos)<0;
     if(['V','A'].includes(known?.[0])&&minus)errors[errors.length-1]+=' Zamijeni „od” i „do” i upiši pozitivan iznos.';
     parts.push({id,type:known?.[0],n,from:ends[0],to:ends[1]});
   });
   const spelled=new Map();
   for(const n of parts.flatMap(p=>[p.from,p.to])){
     if(n===null)continue;const key=n.toLocaleLowerCase('hr'),seen=spelled.get(key);
     if(seen===undefined)spelled.set(key,n);else if(seen!==n){errors.push('Čvorovi '+show(seen)+' i '+show(n)+' razlikuju se samo velikim slovom. Ako je to isti čvor, piši ga jednako, a ako nije, daj mu drugi naziv.');break;}
   }
   if(!errors.length&&!parts.some(p=>p.type==='V'))beyond(errors,'Krug nema naponski izvor. Studio Elektrotehnika traži barem jedan element vrste "izvor".');
   return {parts};
 }
 const SUPPORT={uklijesteno:1,nepomicni:2,pomicni:3},SIDE={dolje:-90,gore:90,lijevo:180,desno:0};
 function beam(v,spec,errors){
   const nodes=[],members=[],loads=[],index=new Map(),pairs=new Map(),C=100,F=1e5;
   const list=(key,min,max)=>{
     const a=v[key];if(a===undefined&&!min)return [];
     if(!Array.isArray(a)){errors.push(a===undefined?'Zapisu nedostaje popis "'+key+'".':'Polje "'+key+'" mora biti popis u uglatim zagradama, a ne '+sort(a)+'.');return [];}
     if(a.length<min||a.length>max){const message='Popis "'+key+'" ima '+a.length+' stavki, a treba ih biti od '+min+' do '+max+'.';if(a.length>max)beyond(errors,message);else errors.push(message);return [];}
     return a;
   };
   const each=(rows,name,fn)=>rows.forEach((r,i)=>{const at=name+' '+(i+1);if(isObj(r))fn(r,at);else errors.push(at+' nije zapisan kao objekt u vitičastim zagradama.');});
   const node=(r,at,key)=>{
     const id=ident(r[key]);if(id!==null&&index.has(id))return index.get(id);
     errors.push(r[key]===undefined?at+' nema polje "'+key+'".':!['string','number'].includes(typeof r[key])?wrong(at,key,r[key]).replace('elementa','čvora'):at+': u polju "'+key+'" piše '+show(r[key])+', a takvog čvora nema na popisu.');return -1;
   };
   each(v.cvorovi,'Čvor',(r,at)=>{
     only(r,['id','x','y','oslonac','zglob'],at,errors);
     const id=ident(r.id),free=[undefined,null,'','bez'].includes(r.oslonac);
     if(id===null)errors.push(at+' nema ispravan "id" (slova i brojke, do 40 znakova).');
     else if(index.has(id))errors.push('Oznaka "id": '+show(id)+' pojavljuje se više puta. Svaki čvor treba svoju.');
     else index.set(id,nodes.length);
     if(![undefined,null,true,false].includes(r.zglob))errors.push(at+': "zglob" mora biti true ili false, a piše '+show(r.zglob)+'.');
     nodes.push({id,x:num(r.x,at,'x',-C,C,errors),y:num(r.y,at,'y',-C,C,errors),support:free?0:pick(r.oslonac,at,'oslonac',SUPPORT,errors),hinge:r.zglob===true});
   });
   each(list('stapovi',1,spec.members),'Štap',(r,at)=>{
     only(r,['od','do','presjek'],at,errors);
     const a=node(r,at,'od'),b=node(r,at,'do'),key=Math.min(a,b)+'-'+Math.max(a,b);
     if(a>=0&&a===b)errors.push(at+' počinje i završava u istom čvoru.');
     else if(a>=0&&b>=0&&pairs.has(key))errors.push('Između čvorova '+show(nodes[a].id)+' i '+show(nodes[b].id)+' ima više štapova. Ostavi jedan.');
     pairs.set(key,members.length);members.push({a,b,section:clean(r.presjek,at+' (presjek)',40,errors,true)});
   });
   each(list('opterecenja',0,spec.loads),'Opterećenje',(r,at)=>{
     const kind=pick(r.vrsta,at,'vrsta',{sila:'F',moment:'M',kontinuirano:'q'},errors);if(!kind)return;
     only(r,['vrsta',...{F:['cvor','iznos','smjer'],M:['cvor','iznos'],q:['od','do','iznos','iznosKraj','po']}[kind]],at,errors);
     const n=num(r.iznos,at,'iznos',kind==='F'?0:-F,F,errors);
     if(kind!=='q'){loads.push({kind,node:node(r,at,'cvor'),n,...(kind==='F'?{angle:pick(r.smjer,at,'smjer',SIDE,errors)}:{})});return;}
     const a=node(r,at,'od'),b=node(r,at,'do'),end=r.iznosKraj===undefined?n:num(r.iznosKraj,at,'iznosKraj',-F,F,errors),member=pairs.get(Math.min(a,b)+'-'+Math.max(a,b));
     if(a>=0&&b>=0&&member===undefined)errors.push(at+': između čvorova '+show(nodes[a].id)+' i '+show(nodes[b].id)+' nema štapa. Opterećenje preko više štapova navedi za svaki posebno.');
     // Na kosom štapu „po metru duljine” i „po metru tlocrta” nisu isto, pa Studio ne pogađa.
     const per=r.po===undefined||r.po===null||r.po===''?null:pick(r.po,at,'po',{duljini:'duljini',tlocrtu:'tlocrtu'},errors);
     if(member!==undefined&&a>=0&&b>=0){
       const dx=Math.abs(nodes[b].x-nodes[a].x),dy=Math.abs(nodes[b].y-nodes[a].y),name=show(nodes[a].id)+' i '+show(nodes[b].id);
       if(dx>=1e-3&&dy>=1e-3&&(r.po===undefined||r.po===null||r.po===''))errors.push(at+': štap između '+name+' je kos, a nedostaje polje "po". Upiši "duljini" (po metru duljine štapa) ili "tlocrtu" (po metru tlocrta), onako kako je zadano u opisu.');
       if(dx<1e-3&&per==='tlocrtu')errors.push(at+': štap između '+name+' je okomit, pa opterećenje po metru tlocrta na njega ne djeluje.');
     }
     loads.push({kind,member,from:a,n,end,per});
   });
   return {nodes,members,loads};
 }

 // Vraća {ok, drawing} ili {ok:false, errors}. Crtež ima samo provjerena polja: {kind,title,nodes:[{id,text,shape?,parent?,time?}],edges:[{from,to,text}]},
 // a za studije {kind,title,parts:[{id,type,n,from,to}]} ili {kind,title,nodes,members,loads}.
 function read(raw,kind){
   let v;
   try{v=find(raw);}catch(e){if(!e.userMessage)throw e;return {ok:false,errors:[e.userMessage]};}
   const spec=KINDS[kind],errors=[];
   if(v.ductura!==FORMAT)return {ok:false,errors:['Polje "ductura" mora biti tekst "'+FORMAT+'", a piše '+show(v.ductura)+'.']};
   if(v.vrsta!==kind)return {ok:false,errors:['Odabrana je vrsta „'+spec.name+'”, a u odgovoru piše '+show(typeof v.vrsta==='string'&&Object.hasOwn(KINDS,v.vrsta)?KINDS[v.vrsta].name:v.vrsta)+'. Polje "vrsta" mora biti tekst "'+kind+'".']};
   const flow=kind==='dijagram-toka',time=kind==='vremenska-crta';
   only(v,['ductura','vrsta','naslov',spec.list,...(flow?['veze']:kind==='shema-nosaca'?['stapovi','opterecenja']:[])],'Zapis',errors);
   const title=clean(v.naslov,'Naslov',MAX.title,errors,true),rows=v[spec.list],nodes=[],edges=[],byId=new Map();
   const noun=time?'događaja':kind==='shema-nosaca'?'čvorova':'elemenata';
   const done=drawing=>errors.length?{ok:false,...report(errors)}:{ok:true,drawing:{kind,title,...drawing}};
   if(!Array.isArray(rows))return {ok:false,errors:[rows===undefined?'Zapisu nedostaje popis "'+spec.list+'".':'Polje "'+spec.list+'" mora biti popis u uglatim zagradama, a ne '+sort(rows)+'.']};
   if(rows.length<spec.min||rows.length>spec.max){
     const message='Popis "'+spec.list+'" ima '+rows.length+' '+noun+', a treba ih biti od '+spec.min+' do '+spec.max+'.';
     if(spec.studio&&rows.length>spec.max)beyond(errors,message);else errors.push(message);
     return {ok:false,...report(errors)};
   }
   if(spec.studio)return done(spec.studio==='circuit'?circuit(rows,errors):beam(v,spec,errors));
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
   return done({nodes,edges});
 }
 const tool=t=>Board.toolName(t);
 return {FORMAT,MAX,KINDS,SHAPES,PARTS,match,report,prompt,correction,read,tool};
})();
if(typeof module!=='undefined')module.exports=CrtezZapis;
