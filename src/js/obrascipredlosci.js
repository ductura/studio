'use strict';
// Studio Stručni obrasci: the four templates (law, nursing, teaching, social work) with their documents and invented examples.
// No statute, diagnosis or official classification is written here: the student enters them, and the hints say so.
const ObrasciPredlosci=(()=>{
const O=Obrasci,{define,head,val,rows,links,code,back,linked,gap,or,date,option,label,count,B}=O;
const line=(k,name,need='',hint='')=>({k,name,kind:'line',need,hint}),text=(k,name,need='',hint='')=>({k,name,kind:'text',need,hint});
const day=(k,name,need='')=>({k,name,kind:'date',need}),num=(k,name,need='')=>({k,name,kind:'num',need}),pick=(k,name,opts,need='')=>({k,name,kind:'pick',opts,need});
const refs=(s,p,list,none='')=>list.map(r=>code(s,p,r.id)).join(', ')||none;
const full=(s,p,r)=>code(s,p,r.id)+'. '+or(val(r,O.part(O.get(s),p).fields[0].k),'upiši tekst');
const NONE='nema';
const filled=(s,...k)=>k.some(q=>head(s,q));
const choice=(s,p,r,k)=>option(O.part(O.get(s),p),k,val(r,k));
// Example from short rows: [fields, links by the position of the target in its list].
function make(t,headOf,lists){
 const s=O.initial(t),ids={};s.demo=true;s.head=headOf;
 for(const [p,list] of Object.entries(lists))ids[p]=list.map(()=>s.next++);
 for(const [p,list] of Object.entries(lists))s.rows[p]=list.map(([f,l={}],i)=>({id:ids[p][i],f,l:Object.fromEntries(Object.entries(l).map(([to,at])=>[to,at.map(n=>ids[to][n-1])]))}));
 return s;
}

// ---------- law ----------
const suing=s=>rows(s,'claims').length>0||filled(s,'place','sdate','annex','cost'),replying=s=>filled(s,'no','stand','formal','rlaw','ask','rcost','rplace','rdate');
const disputed=r=>val(r,'status')==='d';
// Facts behind a conclusion: those of every application of a norm it rests on.
const factsOf=(s,z)=>{const ids=new Set(linked(s,z,'apps').flatMap(a=>links(a,'facts')));return rows(s,'facts').filter(r=>ids.has(r.id));};
const factRefs=(s,list)=>list.map(r=>code(s,'facts',r.id)+(disputed(r)?' (sporna)':'')).join(', ');
const inTime=list=>[...list].sort((a,b)=>(val(a,'date')||'9')<(val(b,'date')||'9')?-1:(val(a,'date')||'9')>(val(b,'date')||'9')?1:0);
const said=r=>(val(r,'date')?'Dana '+date(val(r,'date'))+': ':'')+or(val(r,'text'),'upiši činjenicu');
const side=(s,role,name)=>{
 const list=rows(s,'parties').filter(r=>val(r,'role')===role);
 return [name,list.map(r=>[or(val(r,'name'),'upiši ime'),val(r,'oib')&&'OIB: '+val(r,'oib'),or(val(r,'address'),'upiši adresu'),val(r,'rep')&&'zastupa: '+val(r,'rep')].filter(Boolean).join(', ')).join('\n')||gap('dodaj stranku: '+name.toLowerCase())];
};
const DRAFT='Nacrt za vježbu u nastavi, nije pravni savjet. Obvezni sadržaj i oblik podneska provjeri u važećem propisu i uputi nastavnika.';
const sign=(place,when,who)=>[B.p(or(place,'mjesto')+', '+(date(when)||gap('datum')),''),B.p(who+'\n'+gap('potpis'),'right')];
define({
 id:'law',name:'Studija slučaja',field:'Pravo',icon:'book',invented:true,file:'Studija-slucaja',start:'Studija slučaja',
 about:'Činjenice, norma, primjena i zaključak, pa nacrt tužbe i odgovora na tužbu.',
 advice:'Studio slaže strukturu i pokazuje veze. Propis, članak i pravnu ocjenu upisuješ sam. Ne upisuj podatke o stvarnim strankama.',
 parts:[
  {id:'task',name:'Zadatak',fields:[line('title','Naziv slučaja','Nema naziva slučaja.'),line('course','Kolegij'),day('date','Datum'),text('text','Tekst ili sažetak zadatka')]},
  {id:'parties',name:'Stranke',one:'Stranka',code:'S',add:'Dodaj stranku',none:'Nema nijedne stranke.',
   fields:[line('name','Ime ili naziv','Nema imena.','Izmišljeno ime iz zadatka.'),pick('role','Uloga',[['p','Tužitelj'],['d','Tuženik'],['o','Drugi sudionik']],'Nije odabrana uloga.'),line('address','Adresa','','Izmišljena adresa iz zadatka.'),line('rep','Zastupnik','','Izmišljeno ime.'),line('oib','OIB','','Neobavezno. Samo izmišljen i neispravan, npr. 00000000000.'),text('who','Odnos s drugima')]},
  {id:'facts',name:'Činjenice',one:'Činjenica',code:'Č',add:'Dodaj činjenicu',none:'Nema nijedne činjenice.',
   fields:[text('text','Činjenica','Nema teksta.','Jedna tvrdnja, bez pravne ocjene.'),day('date','Datum događaja'),pick('status','Je li sporna',[['a','Nesporna'],['d','Sporna']],'Nije označeno je li sporna.'),
    line('proof','Dokaz',r=>disputed(r)?'Sporna činjenica nema dokaz.':'','Isprava, svjedok, vještačenje ili drugo.'),text('reply','Očitovanje tuženika',(r,s)=>disputed(r)&&replying(s)?'Nema očitovanja tuženika za odgovor na tužbu.':'','Za nacrt odgovora na tužbu.')]},
  {id:'questions',name:'Pravna pitanja',short:'Pitanja',one:'Pitanje',code:'P',add:'Dodaj pitanje',none:'Nema nijednog pravnog pitanja.',fields:[text('text','Pravno pitanje','Nema teksta.','Pitanje na koje se odgovara s da, ne ili pod kojim uvjetom.')]},
  {id:'norms',name:'Norme',one:'Norma',code:'N',add:'Dodaj normu',none:'Nema nijedne norme.',
   fields:[text('text','Sadržaj norme','Nema sadržaja norme.','Prepiši ili sažmi iz izvora.'),line('source','Propis i članak','Nije upisan propis i članak.','Upisuješ sam, iz službenog izvora.'),day('checked','Izvor provjeren dana')],
   links:[{to:'questions',name:'Pitanje na koje se odnosi',back:'Norme',need:'Nije povezana ni s jednim pitanjem.',backNeed:'Nema norme za ovo pitanje.'}]},
  {id:'apps',name:'Primjena',one:'Primjena',code:'PR',add:'Dodaj primjenu',none:'Nema primjene norme na činjenice.',
   fields:[text('text','Pretpostavka iz norme','Nema pretpostavke iz norme.','Jedan uvjet koji norma traži.'),pick('met','Je li ispunjena',[['y','Ispunjena'],['n','Nije ispunjena'],['o','Ovisi o utvrđenju']],'Nije označeno je li ispunjena.'),text('why','Obrazloženje','Nema obrazloženja.')],
   links:[{to:'norms',name:'Norma',back:'Primjena',max:1,need:'Nije povezana s normom.',backNeed:'Norma nije primijenjena.'},{to:'facts',name:'Činjenice koje je potkrepljuju',back:'Potkrepljuje primjenu',need:'Nema činjenice koja je potkrepljuje.',backNeed:'Ne koristi se ni u jednoj primjeni.'}]},
  {id:'concl',name:'Zaključci',one:'Zaključak',code:'Z',add:'Dodaj zaključak',none:'Nema nijednog zaključka.',fields:[text('text','Zaključak','Nema teksta.')],
   links:[{to:'apps',name:'Oslanja se na primjenu',back:'Vodi do zaključka',need:'Nema uporišta ni u jednoj primjeni.',backNeed:'Ne vodi ni do jednog zaključka.'},{to:'questions',name:'Odgovara na pitanje',back:'Zaključci',need:'Nije povezan ni s jednim pitanjem.',backNeed:'Nema zaključka za ovo pitanje.'}]},
  {id:'court',name:'Sud i spor',when:s=>suing(s)||replying(s)||filled(s,'court','about','value'),fields:[line('court','Sud','Nije upisan sud.'),line('about','Radi','Nije upisano radi čega se vodi spor.','Npr. isplate, naknade štete.'),line('value','Vrijednost predmeta spora','Nije upisana vrijednost predmeta spora.')]},
  {id:'claims',name:'Tužbeni zahtjev',short:'Zahtjevi',one:'Zahtjev',code:'TZ',add:'Dodaj zahtjev',none:s=>suing(s)?'Nema tužbenog zahtjeva.':'',fields:[text('text','Zahtjev','Nema teksta.','Kako bi glasila izreka presude.')],
   links:[{to:'concl',name:'Proizlazi iz zaključka',back:'Zahtjevi',need:'Nije povezan ni s jednim zaključkom.'}]},
  {id:'suit',name:'Završetak tužbe',when:suing,fields:[line('place','Mjesto','Nije upisano mjesto.'),day('sdate','Datum tužbe','Nije upisan datum tužbe.'),line('cost','Troškovi postupka','','Neobavezno.'),text('annex','Prilozi','','Svaki u svoj redak.')]},
  {id:'reply',name:'Odgovor na tužbu',when:replying,fields:[line('no','Broj predmeta','Nije upisan broj predmeta.'),text('stand','Stajalište o tužbenom zahtjevu','Nema stajališta o zahtjevu.'),text('formal','Procesni prigovori'),text('rlaw','Pravni navodi tuženika','Nema pravnih navoda tuženika.'),text('ask','Prijedlog sudu','Nema prijedloga sudu.'),line('rcost','Troškovi postupka','','Neobavezno.'),line('rplace','Mjesto odgovora'),day('rdate','Datum odgovora')]}
 ],
 columns:[['facts','norms'],['apps'],['concl'],['questions','claims']],
 mark:(s,p,r)=>p==='facts'&&disputed(r)?'sporna':'',
 extra(s){
  const out=[];
  for(const z of rows(s,'concl'))if(links(z,'apps').length&&!factsOf(s,z).length)out.push({part:'concl',id:z.id,field:'>apps',text:'Primjene na koje se oslanja nemaju nijednu činjenicu.'});
  if(suing(s)||replying(s))for(const [k,name] of [['p','tužitelja'],['d','tuženika']])if(!rows(s,'parties').some(r=>val(r,'role')===k))out.push({part:'parties',id:null,field:null,text:'Među strankama nema '+name+'.'});
  return out;
 },
 trace(s){
  const used=new Set(rows(s,'concl').flatMap(z=>factsOf(s,z).map(r=>r.id))),idle=rows(s,'facts').filter(r=>!used.has(r.id));
  return {title:'Veza činjenica i zaključaka',part:'concl',head:['Zaključak','Činjenice','Primjena','Norme','Pitanje'],
   rows:rows(s,'concl').map(z=>{const a=linked(s,z,'apps'),n=new Set(a.flatMap(q=>links(q,'norms')));return [code(s,'concl',z.id),factRefs(s,factsOf(s,z))||NONE,refs(s,'apps',a,NONE),refs(s,'norms',rows(s,'norms').filter(q=>n.has(q.id)),NONE),refs(s,'questions',linked(s,z,'questions'),NONE)];}),
   note:idle.length?'Činjenice koje ne vode ni do jednog zaključka: '+refs(s,'facts',idle)+'.':''};
 },
 docs:[
  {id:'case',name:'Studija slučaja',file:'Studija-slucaja',make(s,t){
   const out=[B.h(1,or(head(s,'title'),'naziv slučaja')),B.pairs([['Kolegij',head(s,'course')],['Datum',date(head(s,'date'))]])];
   if(head(s,'text'))out.push(B.h(2,'Zadatak'),B.p(head(s,'text')));
   out.push(B.h(2,'Stranke'),B.table(['Oznaka','Ime ili naziv','Uloga','Odnos'],rows(s,'parties').map(r=>[code(s,'parties',r.id),[or(val(r,'name'),'upiši ime'),val(r,'oib')&&'OIB: '+val(r,'oib'),val(r,'address'),val(r,'rep')&&'zastupa: '+val(r,'rep')].filter(Boolean).join('\n'),choice(s,'parties',r,'role')||gap('uloga'),val(r,'who')]),[1.2,3.4,2,3.4]));
   out.push(B.h(2,'Činjenice'),B.table(['Oznaka','Činjenica','Datum','Sporna','Dokaz'],rows(s,'facts').map(r=>[code(s,'facts',r.id),or(val(r,'text'),'upiši činjenicu'),date(val(r,'date')),disputed(r)?'da':val(r,'status')?'ne':gap('označi'),[val(r,'proof')||(disputed(r)?gap('dokaz'):''),val(r,'reply')&&'Očitovanje tuženika: '+val(r,'reply')].filter(Boolean).join('\n')]),[1.2,4.4,1.6,1.1,2]));
   out.push(B.h(2,'Pravna pitanja'),...rows(s,'questions').map(r=>B.p(full(s,'questions',r))));
   out.push(B.h(2,'Mjerodavne norme'),B.table(['Oznaka','Izvor','Sadržaj','Pitanje'],rows(s,'norms').map(r=>[code(s,'norms',r.id),or(val(r,'source'),'upiši propis i članak')+(val(r,'checked')?'\nprovjereno '+date(val(r,'checked')):''),or(val(r,'text'),'upiši sadržaj norme'),refs(s,'questions',linked(s,r,'questions'),gap('poveži'))]),[1.2,3,4.6,1.2]));
   out.push(B.h(2,'Primjena norme na činjenice'));
   for(const r of rows(s,'apps'))out.push(B.h(3,full(s,'apps',r)),B.pairs([['Norma',refs(s,'norms',linked(s,r,'norms'),gap('poveži s normom'))],['Činjenice',factRefs(s,linked(s,r,'facts'))||gap('poveži s činjenicama')],['Ispunjena',choice(s,'apps',r,'met')||gap('označi')],['Obrazloženje',or(val(r,'why'),'obrazloži')]]));
   out.push(B.h(2,'Zaključci'));
   for(const r of rows(s,'concl'))out.push(B.p(full(s,'concl',r)),B.p('Oslanja se na: '+refs(s,'apps',linked(s,r,'apps'),gap('poveži s primjenom'))+'. Činjenice: '+(factRefs(s,factsOf(s,r))||gap('nema činjenica'))+'.','sub'));
   return [...out,...traced(t.trace(s))];
  }},
  {id:'suit',name:'Nacrt tužbe',file:'Nacrt-tuzbe',ready:s=>suing(s)||!replying(s)&&filled(s,'court','about','value'),make(s){
   const out=[B.p(or(head(s,'court'),'upiši sud'),'strong'),B.pairs([side(s,'p','Tužitelj'),side(s,'d','Tuženik'),['Radi',or(head(s,'about'),'upiši radi čega')],['Vrijednost predmeta spora',or(head(s,'value'),'upiši vrijednost')]]),B.h(1,'Tužba')];
   out.push(B.h(2,'I. Činjenice i dokazi'));
   const facts=inTime(rows(s,'facts'));if(!facts.length)out.push(B.p(gap('dodaj činjenice')));
   facts.forEach((r,i)=>{out.push(B.p(i+1+'. '+said(r)));if(val(r,'proof')||disputed(r))out.push(B.p('Dokaz: '+or(val(r,'proof'),'predloži dokaz'),'sub'));});
   out.push(B.h(2,'II. Pravna osnova'),...grounds(s),B.h(2,'III. Tužbeni zahtjev'),B.p('Tužitelj predlaže da sud nakon provedenog postupka donese presudu:'));
   const claims=rows(s,'claims');if(!claims.length)out.push(B.p(gap('upiši tužbeni zahtjev')));
   claims.forEach((r,i)=>out.push(B.p((claims.length>1?i+1+'. ':'')+or(val(r,'text'),'upiši zahtjev'),'sub')));
   if(head(s,'cost'))out.push(B.p('Troškovi postupka: '+head(s,'cost')));
   out.push(...sign(head(s,'place'),head(s,'sdate'),'Tužitelj'));
   if(head(s,'annex'))out.push(B.h(3,'Prilozi'),...head(s,'annex').split('\n').filter(q=>q.trim()).map(B.li));
   return [...out,B.p(DRAFT,'note')];
  }},
  {id:'reply',name:'Nacrt odgovora na tužbu',file:'Nacrt-odgovora-na-tuzbu',ready:s=>replying(s),make(s){
   const out=[B.p(or(head(s,'court'),'upiši sud'),'strong'),B.pairs([['Broj predmeta',or(head(s,'no'),'upiši broj')],side(s,'p','Tužitelj'),side(s,'d','Tuženik'),['Radi',or(head(s,'about'),'upiši radi čega')],['Vrijednost predmeta spora',head(s,'value')]]),B.h(1,'Odgovor na tužbu')];
   const part=[],add=(name,...b)=>{part.push(name);out.push(B.h(2,['I','II','III','IV','V','VI'][part.length-1]+'. '+name),...b);};
   add('Stajalište o tužbenom zahtjevu',B.p(or(head(s,'stand'),'osporavaš li zahtjev i u kojem dijelu')));
   if(head(s,'formal'))add('Procesni prigovori',B.p(head(s,'formal')));
   const facts=inTime(rows(s,'facts')),agreed=facts.filter(r=>val(r,'status')==='a'),denied=facts.filter(disputed),open=facts.filter(r=>!val(r,'status'));
   if(agreed.length)add('Navodi koje tuženik ne osporava',...agreed.map(r=>B.li(said(r))));
   add('Navodi koje tuženik osporava',...(denied.length?denied.flatMap(r=>[B.li(said(r)),B.p('Očitovanje: '+or(val(r,'reply'),'upiši očitovanje i dokaz'),'sub')]):[B.p(gap('nijedna činjenica nije označena kao sporna'))]));
   if(open.length)out.push(B.p(gap('odredi jesu li sporne: '+refs(s,'facts',open))));
   add('Pravni navodi',B.p(or(head(s,'rlaw'),'upiši pravne navode')));add('Prijedlog',B.p(or(head(s,'ask'),'upiši što predlažeš sudu')));
   if(head(s,'rcost'))out.push(B.p('Troškovi postupka: '+head(s,'rcost')));
   return [...out,...sign(head(s,'rplace'),head(s,'rdate'),'Tuženik'),B.p(DRAFT,'note')];
  }}
 ],
 example:()=>make('law',{title:'Kupnja rabljenog računala',course:'Vježba iz građanskog prava',date:'2026-05-04',text:'Kupac tvrdi da mu je trgovina prodala neispravno rabljeno računalo. Trgovina odgovara da je kvar nastao nakon predaje.',
  court:'Općinski sud u Izmišljenom Gradu',about:'povrata kupovne cijene',value:'420 eura',place:'Izmišljeni Grad',sdate:'2026-05-04',annex:'Račun od 2. 3. 2026.\nPoruka prodavatelju od 12. 3. 2026.',cost:'100 eura (izmišljen iznos)',
  stand:'Tuženik u cijelosti osporava tužbeni zahtjev.',ask:'Tuženik predlaže da sud odbije tužbeni zahtjev.'},{
  parties:[[{name:'Ana Primjer',role:'p',oib:'00000000000 (izmišljen, neispravan)',address:'Ogledna ulica 1, Izmišljeni Grad',who:'Kupila je računalo.'}],[{name:'Trgovina Ogledna d.o.o.',role:'d',oib:'00000000000 (izmišljen, neispravan)',address:'Primjerna ulica 7, Izmišljeni Grad',who:'Prodala je računalo.'}]],
  facts:[[{text:'Ana je u trgovini kupila rabljeno prijenosno računalo za 420 eura.',date:'2026-03-02',status:'a',proof:'Račun od 2. 3. 2026.'}],[{text:'Računalo se prestalo uključivati.',date:'2026-03-10',status:'a'}],
   [{text:'Kvar matične ploče postojao je već pri predaji računala.',status:'d',proof:'Nalaz servisa, vještačenje',reply:'Računalo je pri predaji isprobano i radilo je.'}],[{text:'Ana je pisanom porukom prijavila kvar prodavatelju.',date:'2026-03-12',status:'a',proof:'Poruka od 12. 3. 2026.'}],[{text:'Računalo je nakon kupnje palo na pod.',status:'d',reply:'Tuženik predlaže da se o tome sasluša djelatnik servisa.'}]],
  questions:[[{text:'Odgovara li prodavatelj za kvar koji se pokazao osam dana nakon predaje?'}],[{text:'Može li kupac odmah tražiti povrat cijene?'}]],
  norms:[[{text:'Prodavatelj odgovara za nedostatak koji je stvar imala pri predaji ako ga je kupac na vrijeme prijavio.',source:'Pravilo zadano u tekstu primjera'},{questions:[1]}],[{text:'Kupac može raskinuti ugovor tek nakon što prodavatelju ostavi primjeren rok za popravak.',source:'Pravilo zadano u tekstu primjera'},{questions:[2]}]],
  apps:[[{text:'Nedostatak je postojao pri predaji.',met:'o',why:'O tome stranke tvrde suprotno, pa ishod ovisi o nalazu servisa i vještačenju.'},{norms:[1],facts:[1,3]}],[{text:'Kupac je na vrijeme prijavio nedostatak.',met:'y',why:'Kvar se pokazao 10. ožujka, a prijavljen je dva dana poslije.'},{norms:[1],facts:[2,4]}],[{text:'Kupac je ostavio primjeren rok za popravak.',met:'o',why:'U tekstu zadatka nema podatka o roku za popravak.'},{norms:[2]}]],
  concl:[[{text:'Ako se utvrdi da je kvar postojao pri predaji, prodavatelj za njega odgovara.'},{apps:[1,2],questions:[1]}],[{text:'Povrat cijene moguć je tek ako je istekao primjeren rok za popravak.'},{apps:[3],questions:[2]}]],
  claims:[[{text:'Nalaže se tuženiku da tužitelju isplati 420 eura u roku od 15 dana.'},{concl:[2]}]]
 })
});
// Legal ground of the claim: each norm with its conditions, then the conclusions.
function grounds(s){
 const out=[];
 for(const n of rows(s,'norms')){
  out.push(B.p(or(val(n,'source'),'upiši propis i članak')+': '+or(val(n,'text'),'upiši sadržaj norme')));
  for(const a of back(s,'apps','norms',n.id))out.push(B.li(or(val(a,'text'),'upiši pretpostavku')+' '+or(val(a,'why'),'obrazloži')));
 }
 for(const z of rows(s,'concl'))out.push(B.p(or(val(z,'text'),'upiši zaključak')));
 return out.length?out:[B.p(gap('dodaj norme i zaključke'))];
}
// The table of links as the last section of a document.
function traced(t){return t.rows.length?[B.h(2,t.title),B.table(t.head,t.rows),...(t.note?[B.p(t.note)]:[])]:[];}

// ---------- nursing ----------
define({
 id:'care',name:'Proces zdravstvene njege',field:'Sestrinstvo',icon:'anatomy',invented:true,file:'Plan-zdravstvene-njege',start:'Plan zdravstvene njege',
 about:'Procjena, sestrinske dijagnoze, ciljevi, postupci i vrednovanje, povezani za svaku dijagnozu.',
 advice:'Samo izmišljeni pacijent. Nazive dijagnoza i podjelu područja upisuješ iz izvora koji koristiš na kolegiju. Studio ne daje stručnu ocjenu plana.',
 parts:[
  {id:'who',name:'Pacijent',fields:[line('title','Naslov rada','Nema naslova.'),line('label','Oznaka izmišljenog pacijenta','Nema oznake pacijenta.','Npr. pacijentica A. Ne upisuj podatke stvarne osobe.'),num('age','Dob (godine)','Nije upisana dob.'),line('place','Odjel ili okruženje'),day('date','Datum procjene'),text('reason','Razlog dolaska','Nije upisan razlog dolaska.'),text('history','Anamneza i propisana terapija','','Samo za izmišljenog pacijenta.')]},
  {id:'data',name:'Procjena',one:'Podatak',code:'PP',add:'Dodaj podatak',none:'Nema podataka iz procjene.',fields:[text('text','Podatak','Nema teksta.','Što je pacijent rekao ili što je opaženo i izmjereno.'),line('area','Područje','Nije upisano područje.','Prema podjeli koju koristi tvoj kolegij.'),pick('kind','Vrsta podatka',[['s','Subjektivni'],['o','Objektivni']],'Nije označena vrsta podatka.')]},
  {id:'dx',name:'Sestrinske dijagnoze',short:'Dijagnoze',one:'Dijagnoza',code:'D',add:'Dodaj dijagnozu',none:'Nema nijedne sestrinske dijagnoze.',
   fields:[line('name','Naziv dijagnoze','Nema naziva.','Naziv prepiši iz izvora koji koristiš.'),pick('kind','Vrsta',[['p','Postojeći problem'],['r','Rizik']],'Nije označena vrsta.'),text('cause','Povezano s','Nije upisano s čime je povezana.'),line('source','Izvor naziva','Nije naveden izvor naziva.')],
   links:[{to:'data',name:'Podaci koji je potkrepljuju',back:'Potkrepljuje dijagnozu',need:'Nema podatka iz procjene koji je potkrepljuje.',backNeed:'Nije povezan ni s jednom dijagnozom.'}]},
  {id:'goals',name:'Ciljevi',one:'Cilj',code:'C',add:'Dodaj cilj',none:'Nema nijednog cilja.',fields:[text('text','Cilj','Nema teksta.','Što će pacijent moći ili postići, mjerljivo.'),line('due','Rok','Nije upisan rok.','Npr. za 3 dana.')],
   links:[{to:'dx',name:'Dijagnoza',back:'Ciljevi',max:1,need:'Nije povezan s dijagnozom.',backNeed:'Nema cilja.'}]},
  {id:'acts',name:'Postupci',one:'Postupak',code:'I',add:'Dodaj postupak',none:'Nema nijednog postupka.',fields:[text('text','Postupak','Nema teksta.'),line('when','Kada i koliko često','Nije upisano kada se provodi.'),line('who','Tko provodi'),text('why','Obrazloženje')],
   links:[{to:'dx',name:'Dijagnoze',back:'Postupci',need:'Nije povezan ni s jednom dijagnozom.',backNeed:'Nema postupaka.'},{to:'goals',name:'Cilj kojem služi',back:'Postupci za ovaj cilj'}]},
  {id:'evals',name:'Vrednovanje',one:'Vrednovanje',code:'V',add:'Dodaj vrednovanje',none:'Nema vrednovanja.',fields:[text('text','Što je postignuto','Nema opisa.'),pick('result','Ishod',[['y','Cilj postignut'],['p','Cilj djelomično postignut'],['n','Cilj nije postignut']],'Nije označen ishod.'),day('date','Datum vrednovanja','Nije upisan datum.')],
   links:[{to:'goals',name:'Cilj',back:'Vrednovanje',max:1,need:'Nije povezano s ciljem.',backNeed:'Nije vrednovan.'}]}
 ],
 columns:[['data'],['dx'],['goals','acts'],['evals']],
 mark:(s,p,r)=>p==='dx'&&val(r,'kind')==='r'?'rizik':'',
 trace:s=>({title:'Pregled po dijagnozama',part:'dx',head:['Dijagnoza','Podaci','Ciljevi','Postupci','Vrednovanje'],
  rows:rows(s,'dx').map(d=>{const g=back(s,'goals','dx',d.id),ids=g.map(r=>r.id);return [code(s,'dx',d.id),refs(s,'data',linked(s,d,'data'),NONE),refs(s,'goals',g,NONE),refs(s,'acts',back(s,'acts','dx',d.id),NONE),refs(s,'evals',rows(s,'evals').filter(e=>links(e,'goals').some(i=>ids.includes(i))),NONE)];}),note:''}),
 docs:[{id:'plan',name:'Plan zdravstvene njege',file:'Plan-zdravstvene-njege',make(s,t){
  const out=[B.h(1,or(head(s,'title'),'naslov rada')),B.pairs([['Pacijent',or(head(s,'label'),'oznaka izmišljenog pacijenta')],['Dob',head(s,'age')?count(+head(s,'age'),'godina','godine','godina'):gap('dob')],['Okruženje',head(s,'place')],['Datum procjene',date(head(s,'date'))],['Razlog dolaska',or(head(s,'reason'),'razlog dolaska')],['Anamneza i terapija',head(s,'history')]])];
  const goalRow=g=>[full(s,'goals',g),or(val(g,'due'),'rok'),back(s,'evals','goals',g.id).map(e=>[date(val(e,'date')),(choice(s,'evals',e,'result')||gap('ishod'))+'.',or(val(e,'text'),'opiši')].filter(Boolean).join(' ')).join('\n')||gap('vrednuj cilj')];
  const actRow=a=>[full(s,'acts',a)+(val(a,'why')?'\nObrazloženje: '+val(a,'why'):''),or(val(a,'when'),'kada'),val(a,'who')];
  const goalTable=list=>B.table(['Cilj','Rok','Vrednovanje'],list,[4.4,1.8,4]),actTable=list=>B.table(['Postupak','Kada','Tko'],list,[5.4,2.6,2.2]);
  out.push(B.h(2,'Procjena'),B.table(['Oznaka','Područje','Podatak','Vrsta'],rows(s,'data').map(r=>[code(s,'data',r.id),or(val(r,'area'),'područje'),or(val(r,'text'),'upiši podatak'),choice(s,'data',r,'kind').toLowerCase()||gap('vrsta')]),[1.2,2.4,5,1.8]));
  for(const d of rows(s,'dx')){
   const goals=back(s,'goals','dx',d.id),acts=back(s,'acts','dx',d.id),data=linked(s,d,'data');
   out.push(B.h(2,code(s,'dx',d.id)+'. '+or(val(d,'name'),'naziv dijagnoze')),B.pairs([['Vrsta',choice(s,'dx',d,'kind')],['Povezano s',or(val(d,'cause'),'upiši')],['Potkrepljuju',data.map(r=>full(s,'data',r)).join('\n')||gap('poveži s podacima iz procjene')],['Izvor naziva',or(val(d,'source'),'izvor')]]));
   out.push(goalTable(goals.length?goals.map(goalRow):[[gap('dodaj cilj'),'','']]),actTable(acts.length?acts.map(actRow):[[gap('dodaj postupak'),'','']]));
  }
  // What reaches no diagnosis is printed in the same tables, so that no filled field is lost.
  const goals=rows(s,'goals').filter(r=>!links(r,'dx').length),acts=rows(s,'acts').filter(r=>!links(r,'dx').length),evals=rows(s,'evals').filter(r=>!linked(s,r,'goals').length);
  if(goals.length||acts.length||evals.length)out.push(B.h(2,'Bez veze s dijagnozom'));
  if(goals.length)out.push(goalTable(goals.map(goalRow)));
  if(acts.length)out.push(actTable(acts.map(actRow)));
  if(evals.length)out.push(B.table(['Vrednovanje','Datum','Ishod'],evals.map(e=>[full(s,'evals',e),date(val(e,'date'))||gap('datum'),choice(s,'evals',e,'result')||gap('ishod')]),[5.6,2,2.6]));
  return [...out,...traced(t.trace(s))];
 }}],
 example:()=>make('care',{title:'Zdravstvena njega nakon operacije kuka',label:'Pacijentica A (izmišljena)',age:'78',place:'Odjel ortopedije',date:'2026-04-13',reason:'Drugi dan nakon operacije kuka zbog pada kod kuće.',history:'Terapija protiv bolova prema odredbi liječnika.'},{
  data:[[{text:'Kaže da je pri ustajanju boli desni kuk, 6 od 10.',area:'Bol',kind:'s'}],[{text:'Hoda uz hodalicu i pomoć jedne osobe, do 3 metra.',area:'Kretanje',kind:'o'}],[{text:'Veći dio dana leži na leđima.',area:'Kretanje',kind:'o'}],[{text:'Kaže da se noću budi zbog buke.',area:'Spavanje',kind:'s'}]],
  dx:[[{name:'Bol pri ustajanju (naziv iz primjera)',kind:'p',cause:'operacijskim zahvatom na kuku',source:'Izmišljeno za primjer'},{data:[1]}],[{name:'Otežano samostalno kretanje (naziv iz primjera)',kind:'p',cause:'bolom i oprezom zbog ranijeg pada',source:'Izmišljeno za primjer'},{data:[1,2]}],[{name:'Rizik za oštećenje kože (naziv iz primjera)',kind:'r',cause:'dugim ležanjem u istom položaju',source:'Izmišljeno za primjer'},{data:[2,3]}]],
  goals:[[{text:'Pacijentica će bol pri ustajanju procijeniti s 3 ili manje od 10.',due:'za 2 dana'},{dx:[1]}],[{text:'Pacijentica će uz hodalicu i nadzor prijeći 10 metara.',due:'za 4 dana'},{dx:[2]}]],
  acts:[[{text:'Procijeniti bol ljestvicom od 0 do 10 i zapisati je.',when:'prije i poslije svakog ustajanja',who:'medicinska sestra'},{dx:[1],goals:[1]}],[{text:'Dati propisani lijek prije vježbe hoda i pratiti učinak.',when:'prema odredbi liječnika',who:'medicinska sestra',why:'Manja bol olakšava ustajanje i hod.'},{dx:[1,2],goals:[1,2]}],[{text:'Pratiti pacijenticu pri hodu s hodalicom i zapisati udaljenost.',when:'dva puta na dan',who:'medicinska sestra i fizioterapeut'},{dx:[2],goals:[2]}],[{text:'Pregledati kožu i pomoći pri promjeni položaja.',when:'prema planu odjela',who:'medicinska sestra'},{dx:[3]}]],
  evals:[[{text:'Bol pri ustajanju je 4 od 10.',result:'p',date:'2026-04-15'},{goals:[1]}]]
 })
});

// ---------- teaching ----------
const PHASES=[['a','Uvodni dio'],['b','Središnji dio'],['c','Završni dio']];
// Start and end of every activity in the order of the list, the total and the difference from the planned time (null when not known).
function schedule(s){
 let at=0;const list=rows(s,'acts').map(r=>{const from=at;at+=+val(r,'min')||0;return {r,from,to:at};});
 return {list,total:at,plan:head(s,'minutes')?+head(s,'minutes'):null,left:head(s,'minutes')?+head(s,'minutes')-at:null,phases:PHASES.map(([k,name])=>[name,list.filter(q=>val(q.r,'phase')===k).reduce((n,q)=>n+q.to-q.from,0)])};
}
const minutes=n=>n+' min';
const timing=s=>{const q=schedule(s);return 'Zbroj aktivnosti je '+minutes(q.total)+(q.plan===null?'.':q.left===0?', koliko traje i sat.':', a sat traje '+minutes(q.plan)+': '+(q.left>0?minutes(q.left)+' nije raspoređeno.':minutes(-q.left)+' je previše.'));};
define({
 id:'lesson',name:'Priprema za sat',field:'Nastavnički studiji',icon:'board7',invented:false,file:'Priprema-za-sat',start:'Priprema za sat',
 about:'Ishodi, tijek sata sa zbrojem minuta, metode i vrednovanje, povezani za svaki ishod.',
 advice:'Oznake ishoda i vrste vrednovanja upisuješ iz važećeg kurikuluma i uputa svojeg fakulteta. Ne upisuj podatke o stvarnim učenicima.',
 parts:[
  {id:'lesson',name:'Sat',fields:[line('title','Nastavna jedinica','Nema naziva nastavne jedinice.'),line('subject','Predmet','Nije upisan predmet.'),line('grade','Razred','Nije upisan razred.'),num('minutes','Trajanje sata (min)','Nije upisano trajanje sata.'),day('date','Datum'),line('topic','Nastavna cjelina'),line('type','Vrsta sata'),text('prior','Potrebno predznanje')]},
  {id:'outcomes',name:'Ishodi',one:'Ishod',code:'I',add:'Dodaj ishod',none:'Nema nijednog ishoda.',fields:[text('text','Ishod','Nema teksta.','Što će učenik znati ili moći na kraju sata.'),line('ref','Oznaka iz kurikuluma','','Prepiši iz važećeg kurikuluma.')]},
  {id:'acts',name:'Tijek sata',one:'Aktivnost',code:'A',add:'Dodaj aktivnost',none:'Nema nijedne aktivnosti.',
   fields:[line('name','Naziv aktivnosti','Nema naziva.'),pick('phase','Dio sata',PHASES,'Nije odabran dio sata.'),num('min','Trajanje (min)','Nije upisano trajanje.'),text('teacher','Što radi nastavnik'),text('pupils','Što rade učenici','Nije upisano što rade učenici.'),line('method','Metode','Nisu upisane metode.'),line('form','Oblik rada','','Npr. frontalni, u paru, u skupini.'),line('tools','Sredstva i materijali')],
   links:[{to:'outcomes',name:'Ishodi koje pokriva',back:'Aktivnosti',need:'Nije povezana ni s jednim ishodom.',backNeed:'Nema aktivnosti koja ga pokriva.'}]},
  {id:'checks',name:'Vrednovanje',one:'Vrednovanje',code:'V',add:'Dodaj vrednovanje',none:'Nema vrednovanja.',fields:[text('text','Što i kako provjeravaš','Nema opisa.'),line('kind','Vrsta vrednovanja','Nije upisana vrsta vrednovanja.','Prema propisu ili uputi fakulteta.'),text('rules','Kriteriji','Nema kriterija.')],
   links:[{to:'outcomes',name:'Ishodi koje provjerava',back:'Vrednovanje',need:'Nije povezano ni s jednim ishodom.',backNeed:'Nema vrednovanja koje ga pokriva.'}]},
  {id:'after',name:'Ostatak pripreme',fields:[text('board','Plan ploče ili prikaza'),text('adapt','Prilagodbe i razlikovni pristup','','Bez imena i podataka o stvarnim učenicima.'),text('home','Domaća zadaća'),text('sources','Izvori','Nisu navedeni izvori.'),text('look','Osvrt nakon sata')]}
 ],
 columns:[['acts'],['outcomes'],['checks']],
 mark:(s,p,r)=>p==='acts'&&val(r,'min')?minutes(val(r,'min')):'',
 status:s=>rows(s,'acts').length?timing(s):'',
 extra:s=>rows(s,'acts').length&&schedule(s).left?[{part:'acts',id:null,field:null,text:timing(s)}]:[],
 trace:s=>({title:'Pokrivenost ishoda',part:'outcomes',head:['Ishod','Aktivnosti','Vrijeme','Vrednovanje'],
  rows:rows(s,'outcomes').map(o=>{const a=back(s,'acts','outcomes',o.id);return [code(s,'outcomes',o.id),refs(s,'acts',a,NONE),minutes(a.reduce((n,r)=>n+(+val(r,'min')||0),0)),refs(s,'checks',back(s,'checks','outcomes',o.id),NONE)];}),
  note:rows(s,'acts').some(r=>links(r,'outcomes').length>1)?'Aktivnost koja pokriva više ishoda ubrojena je u vrijeme svakoga od njih.':''}),
 docs:[{id:'plan',name:'Priprema za sat',file:'Priprema-za-sat',make(s,t){
  const q=schedule(s),out=[B.h(1,or(head(s,'title'),'nastavna jedinica')),B.pairs([['Predmet',or(head(s,'subject'),'predmet')],['Razred',or(head(s,'grade'),'razred')],['Nastavna cjelina',head(s,'topic')],['Vrsta sata',head(s,'type')],['Trajanje',head(s,'minutes')?minutes(head(s,'minutes')):gap('trajanje')],['Datum',date(head(s,'date'))],['Potrebno predznanje',head(s,'prior')]])];
  out.push(B.h(2,'Ishodi'),...rows(s,'outcomes').map(r=>B.p(full(s,'outcomes',r)+(val(r,'ref')?' ('+val(r,'ref')+')':''))));
  out.push(B.h(2,'Tijek sata'),B.table(['Minute','Dio sata i aktivnost','Nastavnik','Učenici','Metode, oblik i sredstva','Ishodi'],[...q.list.map(({r,from,to})=>[val(r,'min')?from+' do '+to:gap('min'),[choice(s,'acts',r,'phase')||gap('dio sata'),full(s,'acts',r)].join('\n'),val(r,'teacher'),or(val(r,'pupils'),'što rade učenici'),[or(val(r,'method'),'metode'),val(r,'form'),val(r,'tools')].filter(Boolean).join('\n'),refs(s,'outcomes',linked(s,r,'outcomes'),gap('poveži'))])],[1.3,2.3,2.5,2.5,2.2,1.1]),B.p(timing(s)));
  out.push(B.h(2,'Vrednovanje'),B.table(['Oznaka','Što i kako','Vrsta','Kriteriji','Ishodi'],rows(s,'checks').map(r=>[code(s,'checks',r.id),or(val(r,'text'),'opiši'),or(val(r,'kind'),'vrsta'),or(val(r,'rules'),'kriteriji'),refs(s,'outcomes',linked(s,r,'outcomes'),gap('poveži'))]),[1.2,3.6,2,2.6,1.1]));
  for(const [k,name] of [['board','Plan ploče'],['adapt','Prilagodbe'],['home','Domaća zadaća'],['sources','Izvori'],['look','Osvrt nakon sata']])if(head(s,k))out.push(B.h(2,name),B.p(head(s,k)));
  return [...out,...traced(t.trace(s))];
 }}],
 example:()=>make('lesson',{title:'Opseg i površina pravokutnika',subject:'Matematika',grade:'5. razred',minutes:'45',date:'2026-10-14',topic:'Geometrijski likovi',type:'Obrada i vježba',prior:'Množenje prirodnih brojeva i mjerne jedinice za duljinu.',board:'Lijevo: skica pravokutnika sa stranicama a i b. Desno: o = 2a + 2b, P = a · b i jedan riješen primjer.',adapt:'Listić s većim slovima i pravokutnikom u mreži kvadrata. Dodatni zadatak s likom složenim od dva pravokutnika.',home:'Izmjeri svoj stol i izračunaj mu opseg i površinu.',sources:'Vlastiti listić za primjer.'},{
  outcomes:[[{text:'Učenik će izračunati opseg i površinu pravokutnika zadanih stranica.'}],[{text:'Učenik će objasniti razliku između opsega i površine.'}],[{text:'Učenik će u zadatku iz života odabrati treba li računati opseg ili površinu.'}]],
  acts:[[{name:'Ograda i travnjak',phase:'a',min:'7',teacher:'Pokazuje sliku dvorišta i pita koliko treba ograde, a koliko trave.',pupils:'Predlažu što treba izmjeriti i zapisuju pretpostavke.',method:'razgovor',form:'frontalni',tools:'slika dvorišta'},{outcomes:[2]}],[{name:'Mjerenje i formula',phase:'b',min:'15',teacher:'Vodi mjerenje i na ploči izvodi formule.',pupils:'Mjere klupu i računaju opseg i površinu.',method:'demonstracija, praktičan rad',form:'u skupini',tools:'metar, bilježnica'},{outcomes:[1]}],[{name:'Zadaci u paru',phase:'b',min:'15',teacher:'Obilazi parove i daje povratnu informaciju.',pupils:'Rješavaju listić i uspoređuju postupke.',method:'rad na zadacima',form:'u paru',tools:'listić'},{outcomes:[1]}],[{name:'Izlazna kartica',phase:'c',min:'5',teacher:'Dijeli kartice i na kraju sažima odgovore.',pupils:'Pisano odgovaraju na dva pitanja.',method:'pisani odgovor',form:'individualni',tools:'kartice'},{outcomes:[2]}]],
  checks:[[{text:'Izlazna kartica: razlika opsega i površine na jednom primjeru.',kind:'tijekom učenja, bez ocjene',rules:'Navodi što se mjeri i u kojoj jedinici.'},{outcomes:[2]}],[{text:'Praćenje rada u paru uz popis za provjeru.',kind:'tijekom učenja, bez ocjene',rules:'Točno uvrštava stranice i piše mjernu jedinicu.'},{outcomes:[1]}]]
 })
});

// ---------- social work ----------
define({
 id:'support',name:'Procjena i plan intervencije',field:'Socijalni rad',icon:'layers',invented:true,file:'Plan-intervencije',start:'Plan intervencije',
 about:'Procjena, ciljevi, koraci, zaduženja, rokovi i pokazatelji, povezani za svaki cilj.',
 advice:'Samo izmišljeni korisnik ili obitelj. Područja i pojmove upisuješ prema uputi kolegija. Studio ne ocjenjuje plan.',
 parts:[
  {id:'case',name:'Korisnik i situacija',fields:[line('title','Naslov rada','Nema naslova.'),line('label','Oznaka izmišljenog korisnika','Nema oznake korisnika.','Npr. obitelj B. Ne upisuj podatke stvarnih osoba.'),day('date','Datum procjene'),text('text','Opis situacije','Nema opisa situacije.'),text('voice','Što korisnik želi, njegovim riječima','Nije upisano što korisnik želi.')]},
  {id:'finds',name:'Procjena',one:'Nalaz procjene',code:'P',add:'Dodaj nalaz procjene',none:'Nema nalaza procjene.',fields:[text('text','Nalaz','Nema teksta.'),line('area','Područje','Nije upisano područje.','Npr. stanovanje, prihodi, zdravlje, škola.'),pick('kind','Vrsta',[['s','Snaga ili resurs'],['n','Potreba ili teškoća'],['r','Rizik']],'Nije označena vrsta.'),line('source','Izvor podatka','','Razgovor, posjet, dopis.')]},
  {id:'goals',name:'Ciljevi',one:'Cilj',code:'C',add:'Dodaj cilj',none:'Nema nijednog cilja.',fields:[text('text','Cilj','Nema teksta.','Promjena koju korisnik želi postići.'),day('due','Rok','Nije upisan rok.')],
   links:[{to:'finds',name:'Proizlazi iz procjene',back:'Ciljevi',need:'Nije povezan s procjenom.',backNeed:r=>val(r,'kind')==='s'?'':'Nije povezan ni s jednim ciljem.'}]},
  {id:'steps',name:'Koraci',one:'Korak',code:'K',add:'Dodaj korak',none:'Nema nijednog koraka.',fields:[text('text','Korak','Nema teksta.'),line('who','Tko','Nije upisano tko je zadužen.'),day('due','Rok','Nije upisan rok.'),pick('state','Stanje',[['p','Planirano'],['r','U tijeku'],['d','Provedeno']])],
   links:[{to:'goals',name:'Cilj',back:'Koraci',need:'Nije povezan ni s jednim ciljem.',backNeed:'Nema nijednog koraka.'}]},
  {id:'marks',name:'Pokazatelji',one:'Pokazatelj',code:'M',add:'Dodaj pokazatelj',none:'Nema nijednog pokazatelja.',fields:[line('text','Što se prati','Nije upisano što se prati.'),line('base','Početno stanje','Nije upisano početno stanje.'),line('target','Željeno stanje','Nije upisano željeno stanje.'),line('how','Kako i kada','Nije upisano kako i kada se prati.')],
   links:[{to:'goals',name:'Cilj',back:'Pokazatelji',max:1,need:'Nije povezan s ciljem.',backNeed:'Nema nijednog pokazatelja.'}]},
  {id:'follow',name:'Praćenje',fields:[day('review','Ponovni pregled plana','Nije upisan datum ponovnog pregleda.'),text('deal','Dogovor s korisnikom'),text('end','Kako se plan mijenja ili završava')]}
 ],
 columns:[['finds'],['goals'],['steps','marks']],
 mark:(s,p,r)=>p==='finds'?({s:'snaga',n:'potreba',r:'rizik'})[val(r,'kind')]||'':'',
 extra:s=>rows(s,'steps').flatMap(r=>linked(s,r,'goals').filter(g=>val(r,'due')&&val(g,'due')&&val(r,'due')>val(g,'due')).map(g=>({part:'steps',id:r.id,field:'due',text:'Rok koraka je poslije roka cilja '+code(s,'goals',g.id)+' ('+date(val(g,'due'))+').'}))),
 trace:s=>({title:'Pregled po ciljevima',part:'goals',head:['Cilj','Procjena','Koraci','Pokazatelji','Rok'],
  rows:rows(s,'goals').map(g=>[code(s,'goals',g.id),refs(s,'finds',linked(s,g,'finds'),NONE),refs(s,'steps',back(s,'steps','goals',g.id),NONE),refs(s,'marks',back(s,'marks','goals',g.id),NONE),date(val(g,'due'))||NONE]),note:''}),
 docs:[{id:'plan',name:'Procjena i plan intervencije',file:'Plan-intervencije',make(s,t){
  const out=[B.h(1,or(head(s,'title'),'naslov rada')),B.pairs([['Korisnik',or(head(s,'label'),'oznaka izmišljenog korisnika')],['Datum procjene',date(head(s,'date'))]]),B.h(2,'Opis situacije'),B.p(or(head(s,'text'),'opiši situaciju')),B.h(2,'Što korisnik želi'),B.p(or(head(s,'voice'),'upiši riječima korisnika'))];
  out.push(B.h(2,'Procjena'),B.table(['Oznaka','Područje','Nalaz','Vrsta','Izvor'],rows(s,'finds').map(r=>[code(s,'finds',r.id),or(val(r,'area'),'područje'),or(val(r,'text'),'upiši nalaz'),choice(s,'finds',r,'kind')||gap('vrsta'),val(r,'source')]),[1.2,1.9,4.2,2,1.7]));
  const step=r=>[full(s,'steps',r),or(val(r,'who'),'tko'),date(val(r,'due'))||gap('rok'),choice(s,'steps',r,'state')],sign=r=>[full(s,'marks',r),or(val(r,'base'),'početno'),or(val(r,'target'),'željeno'),or(val(r,'how'),'kako i kada')];
  const STEPS=['Korak','Tko','Rok','Stanje'],MARKS=['Pokazatelj','Početno stanje','Željeno stanje','Kako i kada'];
  for(const g of rows(s,'goals')){
   const steps=back(s,'steps','goals',g.id),marks=back(s,'marks','goals',g.id);
   out.push(B.h(2,full(s,'goals',g)),B.pairs([['Rok',date(val(g,'due'))||gap('rok')],['Proizlazi iz',linked(s,g,'finds').map(r=>full(s,'finds',r)).join('\n')||gap('poveži s procjenom')]]));
   out.push(B.table(STEPS,steps.length?steps.map(step):[[gap('dodaj korak'),'','','']],[4.6,2.2,1.7,1.7]),B.table(MARKS,marks.length?marks.map(sign):[[gap('dodaj pokazatelj'),'','','']],[3.4,2.1,2.1,2.6]));
  }
  const steps=rows(s,'steps').filter(r=>!links(r,'goals').length),marks=rows(s,'marks').filter(r=>!links(r,'goals').length);
  if(steps.length||marks.length)out.push(B.h(2,'Bez veze s ciljem'),...(steps.length?[B.table(STEPS,steps.map(step),[4.6,2.2,1.7,1.7])]:[]),...(marks.length?[B.table(MARKS,marks.map(sign),[3.4,2.1,2.1,2.6])]:[]));
  out.push(B.h(2,'Praćenje'),B.pairs([['Ponovni pregled',date(head(s,'review'))||gap('datum')],['Dogovor s korisnikom',head(s,'deal')],['Promjena ili završetak',head(s,'end')]]));
  return [...out,...traced(t.trace(s))];
 }}],
 example:()=>make('support',{title:'Podrška obitelji nakon gubitka posla',label:'Obitelj B (izmišljena)',date:'2026-05-11',text:'Majka s dvoje djece prije tri mjeseca ostala je bez posla. Žive u unajmljenom stanu.',voice:'„Želim opet raditi i ostati u ovom stanu.”',review:'2026-07-01',deal:'Plan je sastavljen zajedno, a majka je odabrala prvi cilj.'},{
  finds:[[{text:'Kućanstvo nema stalnih prihoda od plaće.',area:'Prihodi',kind:'n',source:'razgovor'}],[{text:'Najamnina kasni dva mjeseca.',area:'Stanovanje',kind:'r',source:'dopis najmodavca'}],[{text:'Baka živi u blizini i poslijepodne čuva djecu.',area:'Obitelj',kind:'s',source:'posjet'}],[{text:'Starije dijete u zadnje vrijeme često izostaje iz škole.',area:'Škola',kind:'n',source:'razgovor'}]],
  goals:[[{text:'Kućanstvo će imati redovite mjesečne prihode.',due:'2026-09-30'},{finds:[1,3]}],[{text:'Obitelj će dogovoriti otplatu duga i ostati u stanu.',due:'2026-06-15'},{finds:[2]}]],
  steps:[[{text:'Napisati životopis i prijaviti se na tri natječaja.',who:'majka',due:'2026-05-29',state:'r'},{goals:[1]}],[{text:'Dogovoriti s bakom čuvanje djece u vrijeme razgovora za posao.',who:'majka i baka',due:'2026-05-22',state:'d'},{goals:[1]}],[{text:'Održati sastanak s najmodavcem o otplati u obrocima.',who:'majka i socijalna radnica',due:'2026-06-20',state:'p'},{goals:[2]}]],
  marks:[[{text:'Mjesečni prihod kućanstva',base:'310 eura',target:'900 eura ili više',how:'razgovor jednom mjesečno'},{goals:[1]}]]
 })
});
return {schedule,timing,factsOf,make,list:()=>[...O.templates.values()],label:(s,p,r,n)=>label(s,p,r,n),count};
})();
if(typeof module!=='undefined')module.exports=ObrasciPredlosci;
