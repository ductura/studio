'use strict';
// Analiza teksta (studio `coding`): the picture and the screen. Texts, codes, counts and agreement come from KodJezgra.
(()=>{
const K=KodJezgra,L=K.L,CLOSED='Prijepisi nisu uključeni';
// White numbers on SWATCH and the lines of LINE on the dark page both pass the contrast check. A code is always known by its number too.
const SWATCH=['#2b7a66','#96601c','#3566b8','#b0442f','#7a4fb0','#5c6f1a','#9c3d74','#4a6472'],LINE=['#4fc3a4','#e0a24a','#7fa8ee','#f08a72','#b794ea','#b4c85a','#e58abc','#9fb8c8'];
const HUES=['Zelena','Smeđa','Plava','Crvena','Ljubičasta','Maslinasta','Ružičasta','Siva'];
// Line patterns: full, dashes, dots, long dashes. Neighbouring codes differ in both colour and pattern.
const DASH=[[1,0],[7,5],[2,4],[14,4]];
const stripe=c=>{const [on,off]=DASH[c.id%4],v=LINE[c.col];return off?'repeating-linear-gradient(90deg,'+v+' 0 '+on+'px,transparent '+on+'px '+(on+off)+'px)':'linear-gradient('+v+','+v+')';};
const num=(v,d)=>v===null?'nije određeno':v.toFixed(d).replace('.',',').replace('-','\u2212');

// ---------- picture ----------
const DARK={bg:'#12161b',fg:'#f2f1e9',dim:'#acb4bc',grid:'#303740',lo:[28,36,46],hi:[47,108,192]},LIGHT={bg:'#ffffff',fg:'#1b1e22',dim:'#565e66',grid:'#c9ced4',lo:[240,243,248],hi:[150,186,236]};
function paint(c,s){
 const m=K.model(s),t=m.light?LIGHT:DARK,least=typeof Pristup13!=='undefined'?Pristup13.najmanjiTekst():0,size=n=>Math.max(n,least);
 const text=(v,x,y,n,col=t.fg,align='left',max=560,bold=false)=>{
  c.font=(bold?'600 ':'')+size(n)+'px DM, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;let q=String(v);
  if(c.measureText(q).width>max){while(q.length>1&&c.measureText(q+'…').width>max)q=q.slice(0,-1);q=q.trimEnd()+'…';}
  c.fillText(q,x,y);
 };
 c.fillStyle=t.bg;c.fillRect(0,0,600,360);
 text(m.title,20,20,16,t.fg,'left',m.demo?390:560,true);if(m.demo)text('Izmišljeni primjer',580,20,12,t.dim,'right',170);
 if(!m.rows.length){text(m.said[0],300,180,16,t.dim,'center');return;}
 const f=size(12),x0=20,wide=least>14?230:200,top=40+f+6,foot=s.closed||m.more?f+12:6,h=Math.min(30,(354-foot-top)/m.rows.length),w=Math.min(70,(580-x0-wide)/m.cols.length),x=j=>x0+wide+j*w;
 const heat=m.pic?m.cells.flatMap((r,i)=>r.filter((_,j)=>i!==j)):m.cells.flatMap(r=>r.slice(0,-1)),most=Math.max(1,...heat);
 m.cols.forEach((v,j)=>text(v,x(j)+w/2,40+f/2,12,t.dim,'center',w-2));
 m.rows.forEach((r,i)=>{
  const y=top+i*h;text(r,x0,y+h/2,13,t.fg,'left',wide-10);
  m.cells[i].forEach((v,j)=>{
   const apart=m.pic?i===j:j===m.cols.length-1,k=v/most;
   c.fillStyle=apart?t.bg:'rgb('+t.lo.map((a,q)=>Math.round(a+(t.hi[q]-a)*(v?.25+.75*k:0))).join(',')+')';c.fillRect(x(j)+1,y+1,w-2,h-2);
   if(apart){c.strokeStyle=t.grid;c.lineWidth=1;c.setLineDash([]);c.strokeRect(x(j)+1.5,y+1.5,w-3,h-3);}
   text(v,x(j)+w/2,y+h/2+.5,13,v?t.fg:t.dim,'center',w-4,apart);
  });
 });
 if(foot>6)text([s.closed?CLOSED:'',m.more?'Prikazani su najčešći kodovi; još '+K.pl(m.more,'je','ih je','ih je')+' u tablici':''].filter(Boolean).join('. '),20,358-f/2,12,t.dim);
}

// ---------- example ----------
// Three invented conversations. Nobody said these words.
const TALKS=[['Intervju 1',`Ispitivačica: Kako je počeo tvoj posao uz studij?
Lana: Krenula sam na drugoj godini, u knjižari. Stanarina je poskupjela i roditelji više nisu mogli pokriti sve.
Ispitivačica: Što ti posao danas znači?
Lana: Prvo novac, naravno. Ali naučila sam i razgovarati s ljudima, to me na fakultetu nitko nije učio.
Lana: Najteže je u ožujku, kad se smjene i kolokviji poklope. Tada spavam pet sati i sve radim napola.
Ispitivačica: Tko ti u tome pomaže?
Lana: Kolegica mi šalje bilješke s predavanja. Bez nje bih sigurno pala barem jedan ispit.
Lana: Šefica zna da studiram pa mi da slobodan tjedan prije roka.`],
['Intervju 2',`Ispitivačica: Zašto radiš uz studij?
Marin: Iskreno, zbog iskustva. Kad diplomiram, ne želim da mi životopis bude prazan.
Marin: Plaća je mala, ali pokrije hranu i prijevoz.
Ispitivačica: Kako usklađuješ obaveze?
Marin: Loše. Propustio sam pola vježbi iz metodologije i morao sam ponavljati kolegij.
Marin: Profesori kažu da je studij posao s punim radnim vremenom, a nitko ne pita od čega živimo.
Ispitivačica: Što bi ti olakšalo?
Marin: Vježbe u večernjem terminu. I da netko na fakultetu uopće zna koliko nas radi.`],
['Intervju 3',`Ispitivačica: Kako izgleda tvoj radni tjedan?
Dora: Radim vikendom u kafiću, a tjedan mi ostane za predavanja. Naporno je, ali znam zašto to radim.
Ispitivačica: Zašto?
Dora: Ne želim tražiti novac od mame. Kad sama platim stanarinu, osjećam se odraslo.
Dora: Umor dođe nedjeljom navečer, pa ponedjeljak na faksu preživim na kavi.
Ispitivačica: Imaš li podršku?
Dora: Cimerica kuha kad ja radim. Na fakultetu nisam nikome ni rekla da radim.`]];
const CODES=[['Razlozi za posao',0,'Zašto osoba radi uz studij.','Kad sama navodi razlog.','Kad opisuje samo posljedice posla.'],['Novac i troškovi',1,'Stanarina, hrana, prijevoz i samostalno plaćanje.','',''],['Iskustvo i vještine',1,'Posao kao priprema za zanimanje ili učenje.','',''],['Posljedice za studij',0,'Kako posao utječe na nastavu, ispite i odmor.','','Kad se govori o studiju bez veze s poslom.'],['Umor i vrijeme',4,'Manjak sna i sudar obaveza.','',''],['Podrška',0,'Tko pomaže ili ne pomaže: ljudi, posao i fakultet.','Uključuje i odsutnost podrške.',''],['Samostalnost',0,'Osjećaj odraslosti i neovisnosti.','','']];
const MARKS=[[1,2,'Stanarina je poskupjela i roditelji više nisu mogli pokriti sve',0],[1,2,'Prvo novac, naravno',0],[1,3,'naučila sam i razgovarati s ljudima, to me na fakultetu nitko nije učio',0],[1,5,'Najteže je u ožujku, kad se smjene i kolokviji poklope. Tada spavam pet sati i sve radim napola',0,'Povezati s rasporedom kolokvija.'],[1,4,'sve radim napola',0],[1,6,'Kolegica mi šalje bilješke s predavanja',0],[1,4,'Bez nje bih sigurno pala barem jedan ispit',0],[1,6,'Šefica zna da studiram pa mi da slobodan tjedan prije roka',0],
 [2,3,'zbog iskustva. Kad diplomiram, ne želim da mi životopis bude prazan',0],[2,2,'Plaća je mala, ali pokrije hranu i prijevoz',0],[2,4,'Propustio sam pola vježbi iz metodologije i morao sam ponavljati kolegij',0],[2,6,'nitko ne pita od čega živimo',0],[2,2,'od čega živimo',0],[2,6,'da netko na fakultetu uopće zna koliko nas radi',0],
 [3,7,'Ne želim tražiti novac od mame. Kad sama platim stanarinu, osjećam se odraslo',0],[3,2,'Ne želim tražiti novac od mame. Kad sama platim stanarinu',0],[3,5,'Umor dođe nedjeljom navečer',0],[3,4,'ponedjeljak na faksu preživim na kavi',0],[3,5,'Naporno je',0],[3,6,'Cimerica kuha kad ja radim. Na fakultetu nisam nikome ni rekla da radim',0],
 [1,2,'roditelji više nisu mogli pokriti sve',1],[1,2,'Prvo novac, naravno',1],[1,3,'naučila sam i razgovarati s ljudima',1],[1,5,'Tada spavam pet sati i sve radim napola',1],[1,6,'Kolegica mi šalje bilješke s predavanja. Bez nje bih sigurno pala barem jedan ispit',1],[1,6,'mi da slobodan tjedan prije roka',1],
 [2,3,'zbog iskustva',1],[2,2,'Plaća je mala, ali pokrije hranu i prijevoz',1],[2,4,'Propustio sam pola vježbi iz metodologije',1],[2,5,'Loše. Propustio sam pola vježbi',1],[2,6,'nitko ne pita od čega živimo',1]];
function initial(){
 const s=K.blank();s.demo=true;
 const docs=TALKS.map(([n,t])=>{const who=K.speakers(t);return K.addDoc(s,n,t,who,who.filter(K.asks));}),codes=[];
 for(const [n,up,def,yes,no] of CODES)codes.push(Object.assign(K.addCode(s,n,up?codes[up-1].id:0),{def,yes,no}));
 for(const [d,c,t,by,memo] of MARKS){const a=docs[d-1].text.indexOf(t);s.by=by;K.addMark(s,docs[d-1].id,codes[c-1].id,a,a+t.length);if(memo)s.marks.find(m=>m.d===docs[d-1].id&&m.a===a&&m.by===by).memo=memo;}
 s.by=0;return s;
}
const example=()=>[0,1,2].map(i=>{const s=initial();if(!i)s.marks=s.marks.filter(m=>m.d===s.docs[0].id&&!m.by);s.pic=i===1?1:0;s.roll=i===2;return s;});

// ---------- files ----------
// Words of respondents leave only with `open`. Without it transcripts are I1, I2 and so on, a passage is a place, and quotations that
// the student wrote into a definition or a note are left out.
const place=(q,open,h=t=>t)=>(q.from===q.to?'odlomak '+q.from:'odlomci '+q.from+' do '+q.to)+(open&&q.who.length?', '+q.who.map(h).join(', '):'');
function sheets(s,open,memos,old=[]){
 const h=open?K.gone(old,[s]):K.hider(s,old),name=c=>h(open?c.name:K.label(c)),docs=s.docs.map((d,i)=>open?h(d.name):'I'+(i+1)),m=K.matrix(s),t=K.together(s),list=K.tree(s),at=new Map(list.map(q=>[q.c.id,q])),here=s.docs.every(d=>d.text!==undefined);
 const passages=here?K.passages(s,new Set(s.codes.map(c=>c.id))):[];
 const book={head:['Broj','Kod','Definicija','Kad se koristi','Kad se ne koristi','Ulomaka',...(memos?['Bilješka']:[])],rows:list.map((q,i)=>[q.no,name(q.c),h(q.c.def),h(q.c.yes),h(q.c.no),t.n[i][i],...(memos?[h(q.c.memo)]:[])])};
 const matrix={head:['Kod',...docs,'Ukupno'],rows:[...m.rows.map(r=>[r.no+' '+name(r.c),...r.n,r.sum]),['Svi ulomci',...m.totals,m.sum]]};
 const pairs={head:['Kod',...t.rows.map(r=>r.no)],rows:t.rows.map((r,i)=>[r.no+' '+name(r.c),...t.n[i]])};
 const cited={head:['Kod','Prijepis','Mjesto','Riječi',...(open?['Ulomak']:[]),...(memos?['Bilješka']:[])],rows:list.flatMap(q=>passages.filter(p=>p.m.c===q.c.id)).map(p=>[at.get(p.m.c).no+' '+name(at.get(p.m.c).c),docs[s.docs.indexOf(p.d)],place(p,open,h),K.words(p.text),...(open?[p.text]:[]),...(memos?[h(p.m.memo||'')]:[])])};
 const g=K.agree(s),agree={head:['Kod','Oba','Samo prvi','Samo drugi','Nijedan','Slaganje (%)','Kapa'],rows:g.rows.map(r=>[r.no+' '+name(r.c),r.both,r.one,r.two,r.none,num(100*r.po,1),num(r.k,3)])};
 return {book,matrix,pairs,cited,agree,g,docs,said:K.said(s,m,t),name,h,passages,list};
}
const UNIT=['odlomak','znak'];
function agreed(g,docs,s){
 if(!g.docs.length)return ['Za slaganje oba kodera moraju kodirati barem jedan isti prijepis.'];
 if(!g.rows.length)return ['U prijepisima koje su kodirala oba kodera nema odlomaka za usporedbu jer su svi od osobe koja postavlja pitanja.'];
 return ['Jedinica usporedbe je '+UNIT[g.unit]+(g.unit?' (bez oznake kraja odlomka)':': kod je prisutan ako je kodiran bilo koji dio odlomka')+'. Uspoređeno je '+K.pl(g.units,'jedinica','jedinice','jedinica')+' u '+K.pl(g.docs.length,'prijepisu','prijepisa','prijepisa')+' ('+g.docs.map(d=>docs[s.docs.indexOf(d)]).join(', ')+')'+(g.skip?', bez odlomaka osobe koja postavlja pitanja':'')+'.',
  'Prosječno slaganje je '+num(100*g.po,1)+' %, a zajednička Cohenova kapa '+num(g.k,3)+'. Zajednička kapa računa se iz prosjeka opaženog i prosjeka očekivanog slaganja po kodovima (de Vries i sur., 2008). Kodovi koje nijedan koder nije koristio u tim prijepisima ne ulaze u račun.'];
}
function word(s,open,memos,old){
 const x=sheets(s,open,memos,old),out=[],p=(t,style='p')=>out.push({style,runs:[{text:t}]}),table=(q,wide)=>out.push({style:'table',...q,wide}),even=q=>[3,...Array(q.head.length-1).fill(1)];
 p('Analiza teksta','h1');if(s.demo)p('Primjer s izmišljenim razgovorima.');for(const t of x.said)p(t);if(!open)p('Prijepisi i ulomci nisu uključeni. Prijepisi su označeni s I1, I2 i tako dalje.');
 if(memos&&s.memo)p(x.h(s.memo));
 p('Knjiga kodova','h2');table(x.book,[.8,1.8,2.3,1.6,1.6,1.15,...(memos?[1.7]:[])]);
 p('Kodovi po prijepisima','h2');if(s.roll)p('Kod broji i ulomke svojih podkodova.');table(x.matrix,even(x.matrix));
 if(x.list.length>1&&x.list.length<=16){p('Preklapanje kodova','h2');p('Broj parova ulomaka koji dijele barem jedan znak; na dijagonali je broj ulomaka koda.');table(x.pairs,even(x.pairs));}
 if(x.g.rows.length){p('Slaganje dvaju kodera','h2');for(const t of agreed(x.g,x.docs,s))p(t);table(x.agree,[2.6,.8,1,1.1,1,1.2,1.3]);}
 p('Ulomci po kodovima','h2');
 for(const q of x.list){const own=x.passages.filter(v=>v.m.c===q.c.id);if(!own.length)continue;p(q.no+' '+x.name(q.c),'h3');
  for(const v of own){if(open)p(v.text,'blockquote');p(x.docs[s.docs.indexOf(v.d)]+', '+place(v,open,x.h)+' ('+K.pl(K.words(v.text),'riječ','riječi','riječi')+')');if(memos&&v.m.memo)p('Bilješka: '+x.h(v.m.memo));}}
 if(memos)for(const [i,d] of s.docs.entries())if(d.memo)p('Bilješka uz '+x.docs[i]+': '+x.h(d.memo));
 return WordFile.create(out);
}
const csv=(q,name)=>download(new Blob([Format13.csv(q.head,q.rows,3)],{type:'text/csv;charset=utf-8'}),name+'.csv');

// ---------- screen ----------
const sizes=new WeakMap();// the size of each saved step, counted once
 let tab='text',docId=0,page=0,mode='',sel=null,codeId=0,readId=0,sub=true,picked=new Set(),limit=40,draft=null,find=null,filter='';
// Texts being edited, one for each transcript. They stay, as the pasted text does, when the studio is closed.
const drafts=new Map();
 // The text being edited outlives the screen (undo builds it again); it is dropped when saved or given up.
const PAGE=60;
function table(parent,name,q){
 const box=el('div','',parent,'statTable kodTable');box.tabIndex=0;box.setAttribute('role','region');box.setAttribute('aria-label',name);
 const t=el('table','',box),h=el('tr','',el('thead','',t)),b=el('tbody','',t);for(const v of q.head)el('th',v,h).scope='col';
 for(const r of q.rows){const tr=el('tr','',b);r.forEach((v,i)=>{const c=el(i?'td':'th',String(v),tr);if(!i)c.scope='row';});}
 return box;
}
function mountClosed(s,panel){
 const box=el('section','',panel,'statBox');el('h3',CLOSED,box);el('p','Ovdje su samo slika i nalaz. Prijepisi su ostali u izvornom radu, pa se kodiranje ovdje ne može mijenjati.',box);
 const say=el('section','',panel,'statBox');el('h3',s.title,say);for(const t of s.said)el('p',t,el('div','',say,'statSaid'));
 table(say,s.title,{head:['Kod',...s.cols],rows:s.rows.map((r,i)=>[r,...s.cells[i]])});
}
function mount(api){
 const {state:s,canvas,panel,tools,commit,report}=api,view=canvas.parentElement;if(s.closed)return mountClosed(s,panel);
 const root=view.closest('#contents')||view.parentElement;root.classList.add('kod');
 const tabs=document.createElement('div');tabs.className='statTabs kodTabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Dio studija');view.before(tabs);
 const row=(parent,cls='')=>el('div','',parent,'f10row '+cls),group=(title,parent)=>{const b=el('section','',parent,'statBox');el('h3',title,b);return b;};
 const act=(parent,name,fn,cls='')=>btn(name,()=>attempt(fn),'f10action '+cls,parent);
 const field=(name,parent)=>el('label',name,parent,'f10field');
 // What is typed in a field that saves on `change` is saved also when the studio closes before that.
 const pending=new Set(),keep=(e,fn)=>{e.addEventListener('input',()=>pending.add(e));e.onchange=()=>{pending.delete(e);attempt(fn);};};
 function select(name,options,value,fn,parent){const l=field(name,parent),e=el('select','',l);e.setAttribute('aria-label',name);for(const [v,t] of options)el('option',t,e).value=String(v);e.value=String(value);e.onchange=()=>attempt(()=>fn(+e.value));return e;}
 function check(name,value,fn,parent){const l=el('label','',parent,'statCheck kodCheck'),e=el('input','',l);e.type='checkbox';e.checked=value;el('span',name,l);e.onchange=()=>attempt(()=>fn(e.checked));return e;}
 function input(name,value,parent,max,fn){const l=field(name,parent),e=el('input','',l);e.type='text';e.value=value;e.maxLength=max;e.autocomplete='off';e.setAttribute('aria-label',name);if(fn)keep(e,()=>fn(e));return e;}
 function area(name,value,parent,max,fn){const l=field(name,parent),e=el('textarea','',l,'kodArea');e.value=value;e.maxLength=max;e.setAttribute('aria-label',name);if(fn)keep(e,()=>fn(e.value.trim()));return e;}
 // The first press asks, the second does it.
 function twice(parent,name,sure,fn){const b=act(parent,name,()=>{if(b.dataset.sure){fn();return;}b.dataset.sure='1';b.textContent=sure;});b.onblur=()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=name;}};return b;}
 const say=t=>{view.parentElement.querySelector('.kodAlert')?.remove();report(t);el('p',t,tools,'kodAlert').setAttribute('role','alert');};
  const attempt=fn=>{try{report('');view.parentElement.querySelector('.kodAlert')?.remove();fn();return true;}catch(e){if(!(e instanceof K.Problem))throw e;if(e.message)say(e.message);return false;}};
  // How full the history of this sheet is, said long before a step is refused.
  const space=()=>{const h=api.history(),size=q=>{let n=sizes.get(q);if(n===undefined)sizes.set(q,n=new Blob([JSON.stringify(q)]).size+200);return n;};return h.length?K.space(api.size(),size(h.at(-1))):'';};
  const note=t=>{const e=el('p',t,tools,'kodSpace');e.setAttribute('role','status');tools.prepend(e);};
  // A step that could not be saved is taken back, and nothing after it runs: the screen shows the last saved state, what was
  // typed stays in its fields, and the reason stands where the student is working.
  const save=label=>{
   K.flag(s,api.history());if(commit(label)){const n=document.querySelector('#dialog .kodSpace'),t=space();if(n)n.textContent=t;else if(t)note(t);return;}
   const root2=view.parentElement,why=root2.closest('#dialog')?.querySelector('.proAlert10')?.textContent||'Ova izmjena nije spremljena.';
   const fields=()=>[...tools.querySelectorAll('input[type=text],textarea'),...panel.querySelectorAll('input[type=text],textarea')];
   const typed=fields().map(e=>[e.getAttribute('aria-label'),e.value]),scroller=document.getElementById('dialog'),y=scroller.scrollTop,h=api.history();
   Object.assign(s,structuredClone(K.whole(h.at(-1),h)));build();
   const now=fields();for(const [name,value] of typed){const e=now.find(q=>q.getAttribute('aria-label')===name&&!q.dataset.kept);if(e){e.value=value;e.dataset.kept='1';if(e.classList.contains('kodTall'))e.dispatchEvent(new Event('input'));}}
   const a=el('p',why,tools,'kodAlert');a.setAttribute('role','alert');scroller.scrollTop=y;
   throw new K.Problem('');
  };
 const D=()=>K.doc(s,docId),missing=()=>s.docs.some(d=>d.text===undefined);
 const here=()=>doc.id+'/'+paperID,slot=d=>here()+'/'+d.id,unsaved=d=>{const q=d&&drafts.get(slot(d));return q&&q.value!==q.base?q:null;};
 const codes=()=>K.tree(s),options=list=>list.map(q=>[q.c.id,'\u2003'.repeat(q.depth)+q.no+' '+q.c.name]);
 const badge=(q,parent)=>{const b=el('span',q.no,parent,'kodNo');b.style.background=SWATCH[q.c.col];return b;};
 const at=new Map();const where=d=>{if(!at.has(d.key))at.set(d.key,K.starts(d.text));return at.get(d.key);};
 let list=null,waiting=0;

 function build(focus){
  if(!D()){docId=s.docs[0]?.id||0;page=0;sel=null;}if(!K.code(s,codeId))codeId=0;if(!K.code(s,readId))readId=0;
  tabs.replaceChildren();panel.replaceChildren();tools.replaceChildren();list=null;view.hidden=tab!=='count';root.classList.toggle('kodWide',tab!=='count');
  for(const [id,name] of [['text','Tekst'],['codes','Kodovi'],['read','Ulomci'],['count','Matrica'],['agree','Slaganje'],['out','Izvoz']]){const b=act(tabs,name,()=>{if(id==='read'&&codeId)readId=codeId;tab=id;mode='';sel=null;picked.clear();limit=40;build(id);});b.setAttribute('aria-pressed',String(tab===id));if(focus===id)b.focus({preventScroll:true});}
  ({text:textTab,codes:codesTab,read:readTab,count:countTab,agree:agreeTab,out:outTab})[tab]();
  const full=space();if(full)note(full);
  // The size of the letters depends on the shown width, which a hidden picture does not have.
  if(tab==='count')requestAnimationFrame(()=>{if(canvas.isConnected)api.paint();});
 }
 const go=(t,m='')=>{tab=t;mode=m;build();};
 function demo(parent){
  if(!s.demo)return;const b=el('div','',parent,'kodDemo');el('p','Ovo je primjer s izmišljenim razgovorima. Isprobaj ga ili počni sa svojim prijepisima.',b);
  act(b,'Počni sa svojim tekstom',()=>go('text','add'),'statMain');
 }

 // ----- text
 function textTab(){
  if(mode==='add'||!s.docs.length)return addForm();
  if(D().text===undefined){el('p','Prijepis ovog koraka nije u datoteci. Vide se samo kodovi i brojevi.',tools);docBox();return;}
  if(mode==='edit'||unsaved(D()))return editForm();if(mode==='names')return namesForm();
  demo(tools);
  const top=row(tools,'statWide kodTop');select('Prijepis',s.docs.map(d=>[d.id,d.name]),docId,v=>{docId=v;page=0;sel=null;build();},top);
  act(top,'Dodaj prijepis',()=>go('text','add'));act(top,'Uredi tekst',()=>go('text','edit'));act(top,'Zamijeni imena',()=>go('text','names'));
  if(s.by||s.marks.some(m=>m.by))el('p','Kodira: '+s.coders[s.by]+'. Oznake drugog kodera ovdje se ne vide.',tools,'kodHint');
  el('p','Označi riječi prstom ili mišem, ili dodirni prvu pa zadnju riječ. Broj uz odlomak odabire cijeli odlomak, a na njemu strelice biraju riječ po riječ (sa Shift šire odabir).',tools,'kodHint');
  list=el('div','',tools,'kodText');draw();docBox();
 }
 const paras=()=>{const d=D(),a=where(d);return a.map((v,i)=>[v,(a[i+1]??d.text.length+1)-1,d.who[i]]);};
 // Rebuilds the paragraphs on the page and keeps the place and the focus.
 function draw(focus=document.activeElement?.dataset?.k){
  if(!list)return;
  const d=D(),all=paras(),last=Math.max(0,Math.ceil(all.length/PAGE)-1);page=Math.min(page,last);
  const scroller=document.getElementById('dialog'),y=scroller?.scrollTop,own=K.mine(s).filter(m=>m.d===d.id),no=new Map(codes().map(q=>[q.c.id,q])),part=document.createDocumentFragment();
  const turn=()=>{if(!last)return;const r=row(part,'kodTurn');act(r,'Prethodni odlomci',()=>{page--;sel=null;draw();}).disabled=!page;el('span',(page*PAGE+1)+' do '+Math.min(all.length,(page+1)*PAGE)+' od '+all.length,r);act(r,'Sljedeći odlomci',()=>{page++;sel=null;draw();list.scrollIntoView({block:'start'});}).disabled=page===last;};
  turn();
  for(let i=page*PAGE;i<Math.min(all.length,(page+1)*PAGE);i++){
   const [a,b,w]=all[i],box=el('div','',part,'kodPara'),n=act(box,String(i+1),()=>{sel={a,b};draw('n'+i);placeBox(true);},'kodN');n.dataset.k='n'+i;n.setAttribute('aria-label','Odlomak '+(i+1)+', odaberi cijeli');
   // By keyboard a few words of a long paragraph are chosen from its number, a word at a time.
   n.onkeydown=e=>{const step={ArrowRight:1,ArrowLeft:-1}[e.key];if(!step||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();sel=K.pick(d.text,a,b,sel,step,e.shiftKey);draw('n'+i);};
   const body=el('div','',box,'kodBody');if(w>=0&&(i===page*PAGE||all[i-1][2]!==w))el('strong',d.speakers[w].n,body,d.speakers[w].q?'kodWho kodAsks':'kodWho');
   const p=el('p','',body,'kodP');p.dataset.a=a;p.dataset.b=b;p.onclick=tap;
   const inside=own.filter(m=>m.a<b&&m.b>a),cuts=[...new Set([a,b,...inside.flatMap(m=>[m.a,m.b]),...(sel?[sel.a,sel.b]:[])])].filter(v=>v>=a&&v<=b).sort((x,z)=>x-z);
   for(let j=0;j+1<cuts.length;j++){
    const [x,z]=[cuts[j],cuts[j+1]],here=inside.filter(m=>m.a<=x&&m.b>=z);
    // Numbers of the codes that begin here; drawn by CSS, so they are never a part of the text.
    const first=here.filter(m=>m.a===x);if(first.length)el('span','',p,'kodTag').dataset.n=first.map(m=>no.get(m.c).no).join(' ');
    const g=el('span',d.text.slice(x,z),p,here.length?'kodSeg':'');if(sel&&x>=sel.a&&z<=sel.b)g.classList.add('kodOn');
    if(here.length){const three=here.slice(0,3).map(m=>K.code(s,m.c));g.style.backgroundImage=three.map(stripe).join(',');g.style.backgroundPosition=three.map((_,k)=>'0 calc(100% - '+k*5+'px)').join(',');g.title=here.map(m=>K.code(s,m.c).name).join(', ');}
   }
   const chips=inside.filter(m=>m.a>=a);
   if(chips.length){const c=el('div','',body,'kodChips');for(const m of chips){const q=no.get(m.c),e=btn('',()=>{sel={a:m.a,b:m.b,mark:m.c};draw('m'+m.c+'/'+m.a);placeBox(true);},'kodChip',c);badge(q,e);el('span',q.c.name+(m.memo?' (s bilješkom)':''),e);e.dataset.k='m'+m.c+'/'+m.a;e.setAttribute('aria-label','Kod '+q.no+' '+q.c.name+', otvori ulomak');e.setAttribute('aria-pressed',String(!!sel&&sel.mark===m.c&&sel.a===m.a&&sel.b===m.b));}}
  }
  turn();list.replaceChildren(part);placeBox();if(scroller)scroller.scrollTop=y;
  if(focus)list.querySelector('[data-k="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
 }
 const letter=c=>/[\p{L}\p{N}\p{M}]/u.test(c||'');
 function tap(e){
  if(!getSelection().isCollapsed)return;
  const p=e.currentTarget,q=document.caretPositionFromPoint?.(e.clientX,e.clientY),r=q?null:document.caretRangeFromPoint?.(e.clientX,e.clientY),node=q?q.offsetNode:r?.startContainer,off=q?q.offset:r?.startOffset;
  if(!node||!p.contains(node))return;const w=K.word(D().text,offset(p,node,off));if(!w)return;
  sel=sel?.first?{a:Math.min(sel.a,w[0]),b:Math.max(sel.b,w[1])}:{a:w[0],b:w[1],first:true};draw();
 }
 function offset(p,node,off){const r=document.createRange();r.selectNodeContents(p);r.setEnd(node,off);return +p.dataset.a+r.toString().length;}
 // The system selection (handles on a phone, drag with a mouse). The paragraphs are not rebuilt, so the handles stay.
 function selected(){
  clearTimeout(waiting);waiting=setTimeout(()=>{
   const g=getSelection();if(!list?.isConnected||!g.rangeCount||g.isCollapsed)return;
   const r=g.getRangeAt(0),ps=[...list.querySelectorAll('.kodP')].filter(p=>r.intersectsNode(p));if(!ps.length||!list.contains(r.startContainer)&&!list.contains(r.endContainer))return;
   const first=ps[0],last=ps.at(-1),t=D().text;let a=first.contains(r.startContainer)?offset(first,r.startContainer,r.startOffset):+first.dataset.a,b=last.contains(r.endContainer)?offset(last,r.endContainer,r.endOffset):+last.dataset.b;
   // Whole words: a handle in the middle of a word takes all of it.
   [a,b]=K.trim(t,a,b);if(a>=b)return;while(a>0&&letter(t[a-1])&&letter(t[a]))a--;while(b<t.length&&letter(t[b-1])&&letter(t[b]))b++;
   if(sel&&sel.a===a&&sel.b===b)return;sel={a,b};for(const e of list.querySelectorAll('.kodOn'))e.classList.remove('kodOn');placeBox();
  },180);
 }
 document.addEventListener('selectionchange',selected);
 // Everything that can be done with the chosen words, right below them.
 function placeBox(show=false){
  const keep=document.activeElement?.dataset?.k,old=list.querySelector('.kodBox'),typed=old?.querySelector('[data-k=new]')?.value||'';old?.remove();if(!sel)return;
  const d=D(),end=[...list.querySelectorAll('.kodP')].findLast(p=>+p.dataset.a<sel.b)||list.querySelector('.kodP'),box=el('section','',end.closest('.kodPara'),'kodBox');box.setAttribute('aria-label','Odabrani ulomak');
  const t=d.text.slice(sel.a,sel.b).replace(/\n/g,' '),n=K.words(t),q=t.length>110?t.slice(0,60).trimEnd()+' … '+t.slice(-40).trimStart():t;
  el('p','„'+q+'” ('+K.pl(n,'riječ','riječi','riječi')+')',box,'kodQuote');if(sel.first)el('p','Dodirni i zadnju riječ ili odaberi kod.',box,'kodHint');
  const own=K.mine(s).filter(m=>m.d===d.id),mark=sel.mark&&own.find(m=>m.c===sel.mark&&m.a===(sel.from?.a??sel.a)&&m.b===(sel.from?.b??sel.b)),moved=mark&&(mark.a!==sel.a||mark.b!==sel.b);
  const edges=row(box,'kodEdges');for(const [name,isEnd,step] of [['Početak ranije',0,-1],['Početak kasnije',0,1],['Kraj ranije',1,-1],['Kraj kasnije',1,1]]){const b=act(edges,name,()=>{const [a,z]=K.nudge(d.text,[sel.a,sel.b],isEnd,step);sel={...sel,first:false,a,b:z,...(mark?{from:{a:mark.a,b:mark.b}}:{})};draw(name);});b.dataset.k=name;}
  if(moved)act(box,'Spremi nove granice koda „'+K.code(s,mark.c).name+'”',()=>attempt(()=>{K.resize(s,mark,sel.a,sel.b);const m=K.mine(s).find(v=>v.d===d.id&&v.c===sel.mark&&v.a<=sel.a&&v.b>=sel.b);sel={a:m.a,b:m.b,mark:m.c};save('Granice ulomka');draw();}),'statMain');
  const all=codes(),chips=el('div','',box,'kodPick');chips.setAttribute('role','group');chips.setAttribute('aria-label','Kodovi za ulomak');
  const fill=()=>{chips.replaceChildren();const f=filter.toLowerCase();for(const c of all){if(f&&!(c.no+' '+c.c.name).toLowerCase().includes(f))continue;
   const has=own.find(m=>m.c===c.c.id&&m.a<=sel.a&&m.b>=sel.b),b=btn('',()=>attempt(()=>{
    if(has){s.marks=s.marks.filter(m=>m!==has);if(sel.mark===c.c.id)sel={a:sel.a,b:sel.b};save('Uklonjen kod');report('Kod je uklonjen s ulomka. Možeš poništiti.');}
    else{K.addMark(s,d.id,c.c.id,sel.a,sel.b);sel={a:sel.a,b:sel.b};save('Kodiran ulomak');}
    getSelection().removeAllRanges();draw('c'+c.c.id);}),'kodChip',chips);
   badge(c,b);el('span',c.c.name,b);b.dataset.k='c'+c.c.id;b.setAttribute('aria-pressed',String(!!has));}};
  if(all.length>12){const e=input('Traži kod',filter,box,40);e.dataset.k='find';e.oninput=()=>{filter=e.value.trim();fill();};}else filter='';fill();
  const make=row(box,'kodNew'),e=input('Novi kod',typed,make,L.name);e.dataset.k='new';const add=()=>attempt(()=>{const c=K.addCode(s,e.value);K.addMark(s,d.id,c.id,sel.a,sel.b);save('Novi kod na ulomku');sel={a:sel.a,b:sel.b};getSelection().removeAllRanges();list.querySelector('[data-k=new]').value='';draw('new');});
  e.onkeydown=v=>{if(v.key==='Enter'&&!v.isComposing){v.preventDefault();add();}};act(make,'Dodaj i kodiraj',add,'statMain');
  if(mark&&!moved)area('Bilješka uz ulomak ('+K.code(s,mark.c).name+')',mark.memo||'',box,L.memo,v=>{if(v)mark.memo=v;else delete mark.memo;save('Bilješka uz ulomak');draw();});
  act(row(box),'Zatvori odabir',()=>{sel=null;getSelection().removeAllRanges();draw();});
  if(keep)box.querySelector('[data-k="'+CSS.escape(keep)+'"]')?.focus({preventScroll:true});
  if(show)box.scrollIntoView({block:'nearest'});
 }
 function docBox(){
  const d=D(),b=group('Ovaj prijepis',panel);
  input('Naziv',d.name,b,L.title,e=>{const t=e.value.trim();if(!t){e.value=d.name;return report('Prijepis mora imati naziv.');}d.name=t;save('Naziv prijepisa');build();});
  if(d.speakers.length){el('p','Govornici',b,'kodHint');d.speakers.forEach((p,i)=>{const r=row(b,'kodSpeaker');input('Govornik '+(i+1),p.n,r,L.speaker,e=>{if(attempt(()=>K.renameSpeaker(d,i,e.value)))save('Naziv govornika');build();});check('postavlja pitanja',p.q,v=>{p.q=v;save('Uloga govornika');draw();},r);});}
  area('Bilješka uz prijepis',d.memo,b,L.memo,v=>{d.memo=v;save('Bilješka uz prijepis');});
  twice(row(b),'Ukloni prijepis','Ukloni ga i sve njegove oznake',()=>{K.dropDoc(s,d.id);sel=null;save('Uklonjen prijepis');build();});
  const m=group('Bilješka o istraživanju',panel);area('Zapažanja, odluke i pitanja',s.memo,m,L.memo,v=>{s.memo=v;save('Bilješka o istraživanju');});
  el('small','Prijepisi, bilješke i kodovi ostaju na uređaju. U datoteke za druge riječi ispitanika ulaze samo ako to sam označiš.',panel);
 }
 // Text of a chosen file; a Word document is read by the reader of the connection group.
 async function read(f){
  if(/\.docx$/i.test(f.name)){
   await Ucitavanje.treba('veza');let body;try{body=(await wordSnapshot7(f)).body;}catch{throw new K.Problem('Ovaj .docx se ne može pročitati. U Wordu ga spremi kao .txt ili zalijepi tekst.');}
   return new DOMParser().parseFromString(body.replaceAll('<br>','\n').replaceAll('</p>','</p>\n'),'text/html').body.textContent;
  }
  if(f.size>4e6)throw new K.Problem('Datoteka je veća od 4 MB.');const b=new Uint8Array(await f.arrayBuffer());
  if(b[0]===80&&b[1]===75||b[0]===0xd0&&b[1]===0xcf||b[0]===37&&b[1]===80)throw new K.Problem('Podržani su .txt i .docx. Tekst iz drugog oblika kopiraj i zalijepi.');
  return StatJezgra.decode(b);
 }
 function addForm(){
  if(draft?.at!==here())draft={at:here(),text:'',name:'',off:new Set(),asks:null};
  const guess=()=>{const sure=K.speakers(draft.text);draft.off=new Set(K.speakers(draft.text,true).filter(n=>!sure.includes(n)));draft.asks=null;};
  const b=group('Novi prijepis',tools);el('p','Svaki redak je odlomak. Ime i dvotočka na početku retka označavaju govornika, npr. „Ispitanica: ...”.',b);
  const t=area('Zalijepi prijepis',draft.text,b,2e6);t.classList.add('kodPaste');
  const file=el('input','',b);file.type='file';file.accept='.txt,.docx,text/plain';file.hidden=true;const r=row(b);act(r,'Otvori datoteku (.txt, .docx)',()=>file.click());
  const name=input('Naziv prijepisa',draft.name,b,L.title);name.placeholder='Intervju '+((s.demo?0:s.docs.length)+1);name.oninput=()=>{draft.name=name.value;};el('small','Ne upisuj ime ispitanika. Naziv datoteke se ne preuzima jer često sadrži ime.',b);
  const say=el('div','',b,'statPreview');say.setAttribute('role','status');const end=row(b);
  const use=act(end,'Dodaj prijepis',()=>attempt(()=>{
   const names=K.speakers(draft.text,true).filter(n=>!draft.off.has(n)),old=s.demo?structuredClone(s):null;
   if(old)Object.assign(s,K.blank());
   try{const d=K.addDoc(s,draft.name,draft.text,names,names.filter(n=>draft.asks.has(n)));docId=d.id;}catch(e){if(old)Object.assign(s,old);throw e;}
   save('Novi prijepis');draft=null;page=0;sel=null;mode='';build();report('Prijepis je dodan. Označi prvi ulomak.');
  }),'statMain');
  if(s.docs.length)act(end,'Odustani',()=>{draft=null;go('text');});let delay=0;
  function look(){
   say.replaceChildren();use.disabled=true;if(!draft.text.trim())return;
   const names=K.speakers(draft.text,true);draft.asks??=new Set(names.filter(K.asks));let got;
   try{got=K.parse(draft.text,names.filter(n=>!draft.off.has(n)));}catch(e){if(!(e instanceof K.Problem))throw e;el('p',e.message,say);return;}
   use.disabled=false;el('strong',K.pl(got.who.length,'odlomak','odlomka','odlomaka')+', '+K.pl(K.words(got.text),'riječ','riječi','riječi'),say);
   if(names.length)el('p','Mogući govornici. Označi samo one koji to jesu.',say);
   for(const n of names){const l=row(say,'kodSpeaker');check(n,!draft.off.has(n),v=>{if(v)draft.off.delete(n);else draft.off.add(n);look();},l);if(!draft.off.has(n))check('postavlja pitanja',draft.asks.has(n),v=>{if(v)draft.asks.add(n);else draft.asks.delete(n);},l);}
   if(!names.length)el('p','Govornici nisu prepoznati. Prijepis će imati samo brojeve odlomaka.',say);
   if(s.demo)el('p','Primjer s izmišljenim razgovorima zamijenit će se tvojim prijepisom. To možeš poništiti.',say);
  }
  t.oninput=()=>{draft.text=t.value;guess();clearTimeout(delay);delay=setTimeout(()=>{if(say.isConnected)look();},250);};
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;report('');try{const q=await read(f);if(!t.isConnected)return;draft.text=t.value=q;guess();look();}catch(e){if(!(e instanceof K.Problem))throw e;report(e.message);}};
  look();
  const tips=group('Prije nego što dodaš',panel);for(const q of ['Za istraživanje s ljudima treba pristanak ispitanika. Pravila daje tvoj fakultet.','Prijepis ostaje na uređaju. Imena možeš zamijeniti pseudonimima nakon dodavanja.','Granice: '+L.docs+' prijepisa, po '+L.text/1000+' tisuća znakova, ukupno '+String(L.total/1e6).replace('.',',')+' milijuna.'])el('p',q,tips);
 }
 function editForm(){
  const d=D(),b=group('Uredi tekst: '+d.name,tools);el('p','Kodovi ostaju na svojim riječima. Govornika promijeni na početku retka. Novi govornik prepoznaje se kad se njegovo ime ponovi.',b);
  // What is typed stays while the student looks at another tab.
  const kept=unsaved(d)||{base:K.written(d),value:K.written(d),off:new Set()};drafts.set(slot(d),kept);
  const t=area('Tekst prijepisa',kept.value,b,2e6);t.classList.add('kodPaste','kodTall');
  // An ordinary sentence with a colon can look like a label, so new speakers are shown before saving and can be unticked.
  const off=kept.off,found=el('div','',b,'statPreview');found.setAttribute('role','status');let delay=0;
  t.oninput=()=>{kept.value=t.value;clearTimeout(delay);delay=setTimeout(()=>{
   if(!found.isConnected)return;found.replaceChildren();const names=K.newSpeakers(d,t.value);
   if(names.length)el('p','Novi govornici. Makni oznaku ako je to običan tekst s dvotočkom.',found);
   for(const n of names)check(n,!off.has(n),v=>{if(v)off.delete(n);else off.add(n);},row(found,'kodSpeaker'));
  },250);};
  const r=row(b);
  act(r,'Spremi tekst',()=>attempt(()=>{
   const x=K.edit(s,d,t.value,off);save('Uređen tekst');drafts.delete(slot(d));mode='';sel=null;build();
   (x.lost||x.check?say:report)('Tekst je spremljen.'+(x.added.length?' Dodani govornici: '+x.added.join(', ')+'.':'')+(x.lost?' Uklonjeno je '+K.pl(x.lost,'mjesto','mjesta','mjesta')+' kodiranja jer se njihove riječi više ne mogu sa sigurnošću pronaći: '+x.gone.map(([n,k])=>'„'+n+'” ('+k+')').join(', ')+'.':'')+(x.check?' Riječi su se promijenile unutar '+K.pl(x.check,'ulomka','ulomka','ulomaka')+': provjeri njihove granice.':''));
  }),'statMain');act(r,'Odustani',()=>{drafts.delete(slot(d));go('text');});
  if(kept.value!==K.written(d)){t.oninput();if(kept.base!==K.written(d))el('p','Prijepis se promijenio otkad si počeo uređivati. Spremanjem vraćaš upisani tekst, a Odustani ga odbacuje.',b,'kodHint');}
 }
 function namesForm(){
  find??={from:'',to:'',rows:null};const b=group('Zamijeni imena pseudonimima',tools);
  el('p','Zamjena vrijedi u svim prijepisima, bilješkama i kodovima. Ime se u hrvatskom mijenja po padežima, pa provjeri svaki oblik.',b);
  const r=row(b,'kodNew'),from=input('Ime, mjesto ili ustanova',find.from,r,60),to=input('Pseudonim',find.to,r,60);
  act(r,'Pronađi oblike',()=>{find={from:from.value.trim(),to:to.value.trim(),rows:null};find.rows=K.forms(s,find.from).map(([f,n])=>({f,n,on:true,to:find.to}));build();});
  if(find.rows){
   const list2=el('div','',b,'statStack');if(!find.rows.length)el('p',find.from?'„'+find.from+'” se ne pojavljuje.':'Upiši što treba zamijeniti.',list2);
   for(const q of find.rows){const l=row(list2,'kodForm');check(q.f+' ('+q.n+')',q.on,v=>{q.on=v;},l);const e=input('Zamjena za „'+q.f+'”',q.to,l,60);e.oninput=()=>{q.to=e.value;};}
   if(find.rows.length)act(list2,'Zamijeni označeno',()=>attempt(()=>{
    // A draft written before the replacement would bring the real names back.
    const open=s.docs.find(unsaved);if(open)throw new K.Problem('Najprije spremi ili odbaci uređeni tekst prijepisa „'+open.name+'”, pa ponovi zamjenu.');
    const n=K.replace(s,find.rows.filter(q=>q.on).map(q=>[q.f,q.to]));save('Zamijenjena imena');for(const d of s.docs)drafts.delete(slot(d));find=null;sel=null;build();report('Zamijenjeno: '+n+'. Potraži i nadimke, mjesta i ustanove.');}),'statMain');
  }
  act(row(b),'Natrag na tekst',()=>{find=null;go('text');});
  const p=group('Što ostaje na uređaju',panel);el('p','Raniji koraci na uređaju i dalje sadrže stara imena, pa zamjenu možeš poništiti. Sadrže ih i kopije koje čuvaš za sebe.',p);el('p','U datoteke za druge stara imena ne ulaze, ni kad uključiš podatke.',p);
 }

 // ----- code book
 function codesTab(){
  demo(tools);const top=row(tools,'statWide kodNew'),name=input('Novi kod',draft?.code||'',top,L.name),up=select('Nadređeni kod',[[0,'Bez nadređenog'],...options(K.parents(s,0))],0,()=>{},top);
  const add=()=>attempt(()=>{const c=K.addCode(s,name.value,+up.value);save('Novi kod');codeId=c.id;build();});name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add();}};act(top,'Dodaj kod',add,'statMain');
  const all=codes(),n=new Map();for(const m of K.mine(s))n.set(m.c,(n.get(m.c)||0)+1);
  if(!all.length)el('p','Knjiga kodova je prazna. Dodaj kod ovdje ili ga napravi dok označavaš tekst.',tools);
  const box=el('div','',tools,'kodTree');
  for(const q of all){
   const b=btn('',()=>{codeId=codeId===q.c.id?0:q.c.id;build();box2(q.c.id)?.focus({preventScroll:true});},'kodRow',box);b.style.marginLeft=q.depth*18+'px';b.dataset.c=q.c.id;b.setAttribute('aria-expanded',String(codeId===q.c.id));
   badge(q,b);const t=el('span','',b);el('strong',q.c.name,t);if(q.c.def)el('small',q.c.def,t);el('span',String(n.get(q.c.id)||0),b,'kodCount').setAttribute('aria-label',K.pl(n.get(q.c.id)||0,'ulomak','ulomka','ulomaka'));
   if(codeId===q.c.id)codeForm(q,box);
  }
  function box2(id){return tools.querySelector('[data-c="'+id+'"]');}
  const tip=group('Dobra knjiga kodova',panel);for(const t of ['Definicija kaže što kod obuhvaća, a „Kad se ne koristi” gdje prestaje.','Drugi koder treba moći kodirati samo prema ovim uputama.','Naziv ne mora biti citat. Citat od četiri ili više riječi izostavlja se iz slika i datoteka bez podataka.'])el('p',t,tip);
 }
 function codeForm(q,parent){
  const c=q.c,b=el('section','',parent,'statBox kodForm2');b.setAttribute('aria-label','Kod '+c.name);
  const change=(k,label)=>v=>{c[k]=v;save(label);build();};
  input('Naziv koda',c.name,b,L.name,e=>{if(attempt(()=>K.rename(s,c.id,e.value)))save('Preimenovan kod');build();});
  select('Nadređeni kod',[[0,'Bez nadređenog'],...options(K.parents(s,c.id))],c.up,v=>{c.up=v;save('Mjesto koda');build();},b);
  const hues=el('div','',b,'kodHues');hues.setAttribute('role','group');hues.setAttribute('aria-label','Boja koda');SWATCH.forEach((v,i)=>{const h=btn(q.no,()=>attempt(()=>{c.col=i;save('Boja koda');build();}),'kodHue',hues);h.style.background=v;h.setAttribute('aria-label',HUES[i]);h.setAttribute('aria-pressed',String(c.col===i));});
  area('Definicija',c.def,b,L.def,change('def','Definicija koda'));area('Kad se koristi',c.yes,b,L.def,change('yes','Uputa za kod'));area('Kad se ne koristi',c.no,b,L.def,change('no','Uputa za kod'));area('Bilješka uz kod',c.memo,b,L.memo,change('memo','Bilješka uz kod'));
  act(row(b),'Pregledaj i razdvoji ulomke',()=>{readId=c.id;go('read');});
  const rest=codes().filter(v=>v.c.id!==c.id);
  if(rest.length){const r=row(b,'kodNew'),into=select('Spoji u kod',options(rest),rest[0].c.id,()=>{},r);act(r,'Spoji',()=>attempt(()=>{K.merge(s,c.id,+into.value);save('Spojeni kodovi');codeId=+into.value;build();report('Kodovi su spojeni. Možeš poništiti.');}));}
  twice(row(b),'Ukloni kod','Ukloni kod i njegove oznake',()=>{K.dropCode(s,c.id);codeId=0;save('Uklonjen kod');build();});
 }

 // ----- passages of a code
 function readTab(){
  if(!s.codes.length){el('p','Još nema kodova. Označi ulomak u tekstu i dodaj prvi kod.',tools);return;}
  if(missing()){el('p','Prijepisi ovog koraka nisu u datoteci, pa se ulomci ne mogu prikazati.',tools);return;}
  readId=readId||s.codes[0].id;const top=row(tools,'statWide kodNew');select('Ulomci koda',options(codes()),readId,v=>{readId=v;picked.clear();limit=40;build();},top);
  const kids=K.below(s,readId);if(kids.size>1)check('Uključi podkodove',sub,v=>{sub=v;picked.clear();build();},top);
  const no=new Map(codes().map(q=>[q.c.id,q])),all=K.passages(s,sub?kids:new Set([readId])),docs=new Set(all.map(p=>p.d.id)).size;
  el('p',all.length?K.pl(all.length,'ulomak','ulomka','ulomaka')+' u '+K.pl(docs,'prijepisu','prijepisa','prijepisa')+'. Označene ulomke premjesti u odjeljku „Razdvoji kod”.':'Ovaj kod još nema ulomaka.',tools,'kodHint');
  const box=el('div','',tools,'kodRead');let d=null;
  for(const p of all.slice(0,limit)){
   if(p.d!==d){d=p.d;el('h3',d.name,box);}
   const c=el('article','',box,'kodCite'),l=check('Odlom'+(p.from===p.to?'ak '+p.from:'ci '+p.from+' do '+p.to)+(p.who.length?', '+p.who.join(', '):''),picked.has(p.i),v=>{if(v)picked.add(p.i);else picked.delete(p.i);act2();},c);l.setAttribute('aria-label','Odaberi ulomak, odlomak '+p.from);
   if(p.m.c!==readId){const k=el('span','',c,'kodFrom');badge(no.get(p.m.c),k);el('span',no.get(p.m.c).c.name,k);}
   el('blockquote',p.text,c);if(p.m.memo)el('p','Bilješka: '+p.m.memo,c,'kodHint');
   act(row(c),'Otvori u tekstu',()=>{docId=p.d.id;page=Math.floor((p.from-1)/PAGE);sel={a:p.m.a,b:p.m.b,mark:p.m.c};tab='text';mode='';build();if(list)placeBox(true);else say('Najprije spremi ili odbaci uređeni tekst ovog prijepisa, pa otvori ulomak.');});
  }
  if(all.length>limit)act(row(tools),'Prikaži još ulomaka',()=>{limit+=40;build();});
  const b=group('Razdvoji kod',panel);el('p','Označi ulomke pa ih premjesti u novi ili postojeći kod.',b);const count=el('strong','',b);count.setAttribute('role','status');const act2=()=>{count.textContent='Označeno: '+picked.size;};act2();
  const one=()=>[...picked],done=t=>{save(t);picked.clear();build();report('Ulomci su premješteni. Možeš poništiti.');};
  const r=row(b,'kodNew'),name=input('Novi kod',"",r,L.name);act(r,'Izdvoji u novi kod',()=>attempt(()=>{if(!picked.size)throw new K.Problem('Označi barem jedan ulomak.');const own=K.code(s,readId),c=K.addCode(s,name.value,own.up);K.move(s,one(),c.id);done('Razdvojen kod');}),'statMain');
  const rest=codes().filter(q=>q.c.id!==readId);if(rest.length){const r2=row(b,'kodNew'),into=select('Postojeći kod',options(rest),rest[0].c.id,()=>{},r2);act(r2,'Premjesti',()=>attempt(()=>{K.move(s,one(),+into.value);done('Premješteni ulomci');}));}
 }

 // ----- counts
 function countTab(){
  const top=el('div','',tools,'statPick');select('Slika',[[0,'Kodovi po prijepisima'],[1,'Preklapanje kodova']],s.pic,v=>{s.pic=v;save('Slika');build();},top);
  const more=el('div','',tools,'statMore');if(!s.pic)check('Zbroji podkodove u nadređeni kod',s.roll,v=>{s.roll=v;save('Zbroj podkodova');build();},more);check('Svijetla podloga (za ispis)',s.light,v=>{s.light=v;save('Podloga');},more);
  const x=sheets(s,true,false),b=group(s.pic?'Preklapanje kodova':'Kodovi po prijepisima',panel),say=el('div','',b,'statSaid');for(const t of x.said)el('p',t,say);
  if(s.codes.length)table(b,s.pic?'Preklapanje kodova':'Kodovi po prijepisima',s.pic?x.pairs:x.matrix);
  el('p',s.pic?'Broj je broj parova ulomaka koji dijele barem jedan znak. Na dijagonali je broj ulomaka koda.':'Broj je broj odvojenih ulomaka'+(s.roll?'; isto mjesto kodirano s dva podkoda broji se jednom':'')+'. Na slici su prijepisi I1, I2 i tako dalje, redom iz tablice.',b,'kodHint');
  el('p','Računaju se oznake kodera: '+s.coders[s.by]+'. Broj ulomaka ovisi o duljini razgovora i sam ne govori koliko je tema važna.',b,'kodHint');
  act(row(b),'Izvezi PNG',()=>canvas10('coding',s,2400).toBlob(v=>{if(v)download(v,'Kodovi.png');}));
 }

 // ----- two coders
 function agreeTab(){
  const top=el('div','',tools,'statPick');s.coders.forEach((n,i)=>input(i?'Drugi koder':'Prvi koder',n,top,L.speaker,e=>{const t=e.value.trim();if(!t){e.value=n;return;}s.coders[i]=t;save('Naziv kodera');build();}));
  select('Sada kodira',s.coders.map((n,i)=>[i,n]),s.by,v=>{s.by=v;sel=null;save('Koder');build();},top);select('Jedinica usporedbe',[[0,'Odlomak'],[1,'Znak']],s.unit,v=>{s.unit=v;save('Jedinica usporedbe');build();},top);
  if(s.docs.some(d=>d.speakers.some(p=>p.q)))check('Izostavi odlomke osobe koja postavlja pitanja',s.skip,v=>{s.skip=v;save('Odlomci u usporedbi');build();},el('div','',tools,'statMore'));
  const x=sheets(s,true,false),b=group('Slaganje dvaju kodera',tools),say=el('div','',b,'statSaid');for(const t of agreed(x.g,x.docs,s))el('p',t,say);
  if(x.g.rows.length){table(b,'Slaganje po kodovima',x.agree);el('p','Kapa nije određena kad bi slaganje slučajem bilo potpuno, npr. kad su oba kodera kod stavila na sve jedinice.',b,'kodHint');}
  const p=group('Kako usporediti',panel);for(const t of ['Dogovorite knjigu kodova. Prvi koder kodira prijepis, zatim ovdje odaberi drugog kodera i isti prijepis kodirajte ponovno.','Dok kodiraš, oznake drugog kodera se ne vide, pa ne utječu na tebe.','U radu uz kapu navedi jedinicu usporedbe, broj jedinica i broj kodera. Koja je vrijednost dovoljna, provjeri u literaturi kolegija.'])el('p',t,p);
 }

 // ----- files
 function outTab(){
  if(missing()){el('p','Prijepisi ovog koraka nisu u datoteci, pa izvoz nije moguć.',tools);return;}
  const b=group('Izvoz',tools);demo(b);el('p','Datoteke sadrže kodove, brojeve i mjesta ulomaka. Bez izbora ispod u njima nema riječi ispitanika, a prijepisi su I1, I2 i tako dalje.',b);
  const open=Pro10.choose(b,'statCheck kodCheck'),memos=check('Uključi moje bilješke',false,()=>{},b),x=()=>sheets(s,open.checked,memos.checked,api.history());
  const w=group('Word i bilješka',tools),r=row(w);act(r,'Izvezi Word (.docx)',()=>download(word(s,open.checked,memos.checked,api.history()),'Analiza teksta.docx'),'statMain');act(r,'Dodaj u bilješku',()=>insert(x(),open.checked));
  el('p','U bilješku idu nalaz, knjiga kodova i slika. S uključenim podacima idu i ulomci, a tekst bilješke ulazi u svaki njezin izvoz i povijest.',w,'kodHint');
  const c=group('Tablice (CSV)',tools),q=row(c);act(q,'Knjiga kodova',()=>csv(x().book,'Knjiga kodova'));act(q,'Ulomci',()=>csv(x().cited,'Ulomci'));act(q,'Matrica',()=>csv(x().matrix,'Matrica kodova'));act(q,'Preklapanje',()=>csv(x().pairs,'Preklapanje kodova'));act(q,'Slaganje',()=>{const v=x();if(!v.g.rows.length)return report(agreed(v.g,v.docs,s)[0]);csv(v.agree,'Slaganje kodera');});
  const p=group('Prije slanja',panel);for(const t of ['Izvozi se rad kodera koji je odabran u Slaganju: '+s.coders[s.by]+'.','Nazivi kodova uvijek su vidljivi. Provjeri da ne otkrivaju osobu.','Citat od četiri ili više riječi u definiciji ili bilješci izostavlja se kad podaci nisu uključeni. Citat koji stoji samo u uklonjenom ili prepravljenom prijepisu izostavlja se i kad ih uključiš. Citati kraći od četiri riječi iz uklonjenih prijepisa ne prepoznaju se: provjeri nazive i bilješke. Kraće citate i imena provjeri sam.'])el('p',t,p);
 }
 // At the end of the note, as ordinary text with the picture.
 function insert(x,open){
  if(typeof editor==='undefined')return;save('Nalaz u bilješci');
  const n=paperID,has=!!editor.querySelector('[data-fig="'+n+'"]');if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  const add=(tag,t,to=editor)=>{const e=document.createElement(tag);e.textContent=t;to.appendChild(e);return e;};
  add('h2','Analiza teksta');for(const t of x.said)add('p',t);if(!has){const f=el('span','\u200b',editor);f.dataset.fig=n;f.contentEditable='false';}
  add('h3','Knjiga kodova');const ul=document.createElement('ul');editor.appendChild(ul);for(const q of x.book.rows)add('li',q[0]+' '+q[1]+(q[2]?': '+q[2]:'')+' ('+K.pl(q[5],'ulomak','ulomka','ulomaka')+')',ul);
  if(x.g.rows.length)for(const t of agreed(x.g,x.docs,s))add('p',t);
  if(open)for(const q of x.list){const own=x.passages.filter(v=>v.m.c===q.c.id);if(!own.length)continue;add('h3',q.no+' '+x.name(q.c));for(const v of own){add('blockquote',v.text);add('p',x.docs[s.docs.indexOf(v.d)]+', '+place(v,true,x.h));}}
  add('p','').appendChild(document.createElement('br'));recordText('figure');refreshArt(n);report('Dodano na kraj teksta u bilježnici.');
 }
 build();
 if(api.refused)el('p',api.refused,tools,'kodAlert').setAttribute('role','alert');
 const cleanup=()=>{clearTimeout(waiting);document.removeEventListener('selectionchange',selected);tabs.remove();view.hidden=false;root.classList.remove('kod','kodWide');sel=null;find=null;mode='';picked.clear();};
 cleanup.closing=()=>{for(const e of [...pending])if(e.isConnected)e.onchange();};
 return cleanup;
}
Studiji.exporter('coding',s=>{if(s.closed)return toast(CLOSED+' u ovaj prikaz.');csv(sheets(s,false,false).matrix,'Matrica kodova');});
registerStudio10('coding',{refused:true,initial,valid:s=>s?.closed!==undefined?K.validClosed(s):K.valid(s),mount,paint,closed:K.closed,share:K.share,renew:K.flag,lean:K.lean,whole:K.whole,settle:K.settle,example,describe:s=>{const m=K.model(s);return {title:m.title+'. '+m.said.join(' ')+(s.closed?' '+CLOSED+'.':''),head:['Kod',...m.cols],rows:m.rows.map((r,i)=>[r,...m.cells[i].map(String)])};}});
if(typeof module!=='undefined')module.exports={initial,example,sheets,agreed,word,SWATCH,LINE};
})();
