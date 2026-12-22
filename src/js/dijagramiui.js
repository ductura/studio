'use strict';
// Dijagrami (P-093): the studio. A live surface (pan, pinch, tap, drag, keyboard), quick actions for the selected element,
// text entry, view and exports. The model is in dijagrami.js, the layout in dijagramiraspored.js.
const DijagramiUi=(()=>{
const D=Dijagrami,P=DijagramiPlatno,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const HELP={
 gen:'Jedan par u retku, djeca uvučena ispod njega redom rođenja. Znak = ispred imena označava osobu koja je već upisana.\nAna (ž, 1950-2012) + Ivo (m, 1948): brak 1972 razvod 1990\n  Petra (ž, 1974)\n  Luka (m, 1977, posvojen)\nU zagradi: m, ž ili ?, godine, umro, indeks, blizanac, jednojajčani, posvojen, udomljen. Za par: brak, veza, razdvojeni, razvod i godina; kraj veze piše se iza „do”. Godina koja nije četiri znamenke piše se iza „r.” (rođenje) ili „†” (smrt), a kod para iza „od” i „do”.',
 eko:'Prvi redak je središte, a svaki sljedeći jedan sustav.\nObitelj K.\nŠkola: napeta, u oba smjera\nBaka: jaka, prema središtu\nVeza je jaka, slaba ili napeta, a „bez veze” znači da sustav nema crtu prema središtu. Smjer je prema središtu, od središta ili u oba smjera.',
 arg:'Prvi redak je tvrdnja. Ispod nje uvuci: + razlog, & zajedno s prethodnim, - prigovor, ! odgovor na prigovor.\nGrad treba više stabala.\n  + Stabla hlade ulice.\n  - Stabla su skupa.\n    ! Sadnice daje rasadnik.',
 syn:'Označene zagrade: [S [NP Ana] [VP čita [NP knjigu]]]. Više riječi pod istom oznakom dobiva trokut. Znak ^ iza oznake crta trokut i nad jednom riječi: [NP^ Ana]. Indeks se piše s _, npr. NP_i. Razmak unutar oznake piše se s \\ ispred njega: Imenska\\ skupina.'
};
const KEYS={gen:['=','+','(',')',',',':'],eko:[':',','],arg:['+','&','-','!'],syn:['[',']','^','_']};
const SOURCE={
 gen:['McGoldrick, M., Gerson, R. i Petry, S. (2020). Genograms: Assessment and Treatment (4. izd.). W. W. Norton.',
  'Priručnici se razlikuju: smrt je ovdje X preko cijelog znaka, a u medicinskom rodoslovlju (Bennett i sur., 1995; 2008) jedna kosa crta. Posvojenje je ovdje isprekidana crta, ondje uglate zagrade. Romb ovdje znači da spol nije poznat ili naveden; neki ga izvori rabe i za druge oznake. Crtanje prekinutog odnosa i crte para (između znakova ili ispod njih) također se razlikuje. Boje su dodatak: značenje nosi oblik crte.'],
 eko:['Hartman, A. (1978). Diagrammatic Assessment of Family Relationships. Social Casework, 59(8), 465-476.',
  'Puna debela crta je jaka veza, točkasta slaba, a crta s kosim oznakama napeta. Strelica pokazuje kamo ide pomoć, energija ili zanimanje. Neki obrasci napetu vezu crtaju cik-cak ili isprekidano, zato uz crtež ostavi legendu.'],
 arg:['Podjela na razloge koji djeluju zajedno i zasebno: Beardsley, M. C. (1950), Practical Logic; Thomas, S. N. (1973), Practical Reasoning in Natural Language.',
  'Zajednička crta spaja pretpostavke koje podupiru samo zajedno. Zaseban razlog ima svoju strelicu. Boje za razlog, prigovor i odgovor nisu ujednačene među programima; ulogu zato piše i u okviru.'],
 syn:['Označene zagrade i trokut za skupinu koja nije raščlanjena uobičajeni su u uvodima u generativnu sintaksu, npr. Carnie, A. (2021), Syntax: A Generative Introduction (4. izd.).',
  'Popis oznaka (NP ili DP, S ili IP i TP) ovisi o teoriji i kolegiju. Dijagram crta ono što upišeš i ne provjerava je li raščlamba točna.']
};
const TABS=['Uredi','Upiši tekst','Prikaz','Izvoz'];
const plainName=n=>n.replace(/ \(\d+\)$/,''),ours=n=>Object.values(D.KINDS).includes(plainName(n));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pristine=s=>['gen','eko','arg','syn'].some(k=>same({...s,light:true,legend:true,dir:0},D.EXAMPLES[k]()))||same({...s,light:true},{...D.EMPTY[s.kind](),light:true});
const short=(t,n=34)=>t.length>n?t.slice(0,n-1)+'…':t;
const nameOf=(s,id)=>{const n=D.byId(s).get(id);return n?short(n.t||'Osoba bez imena'):'';};
function title(s,l){
 if(l.k==='par')return (l.b?nameOf(s,l.a)+' i '+nameOf(s,l.b):nameOf(s,l.a)+' (roditelj)')+': '+(l.b?D.COUPLE[l.t].toLowerCase():'djeca');
 return nameOf(s,l.a)+' i '+nameOf(s,l.b)+': '+(l.k==='odnos'?D.RELATION:D.TIE)[l.t].toLowerCase();
}
// ---- files ----
const fileName=(s,end)=>D.KINDS[s.kind].normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ /g,'-')+end;
const blobOf=(cv,type,q)=>new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(Error('slika')),type,q));
// How a large diagram is divided so that letters on a page or in the note keep a readable size.
function divide(w,h,pw,ph,k){return [clamp(Math.ceil(w*k/pw-.12),1,12),clamp(Math.ceil(h*k/ph-.12),1,12)];}
async function pdf(s){
 await Ucitavanje.treba('pdf');
 const l=P.sheet({...s,part:null}),w=l.box[2]-l.box[0],h=l.box[3]-l.box[1],M=34,pages=[];let wide=w>h,A=wide?[842,595]:[595,842];
 const fit=b=>Math.min((A[0]-2*M)/(b[2]-b[0]),(A[1]-2*M)/(b[3]-b[1]),1.05);
 async function page(b){
  const q=2.6,cv=document.createElement('canvas');cv.width=Math.round(A[0]*q);cv.height=Math.round(A[1]*q);const c=cv.getContext('2d'),k=fit(b);
  c.fillStyle=l.theme.bg;c.fillRect(0,0,cv.width,cv.height);c.scale(q,q);c.translate(A[0]/2-k*(b[0]+b[2])/2,A[1]/2-k*(b[1]+b[3])/2);c.scale(k,k);c.beginPath();c.rect(b[0],b[1],b[2]-b[0],b[3]-b[1]);c.clip();P.draw(c,l.ops,l.theme.bg);
  pages.push({jpeg:new Uint8Array(await (await blobOf(cv,'image/jpeg',.93)).arrayBuffer()),px:[cv.width,cv.height],pt:A});cv.width=cv.height=1;return k;
 }
 const k=await page(l.box);
 // Letters under 7 points: the whole comes first, then its parts at a readable size.
 if(k*14<7){A=[842,595];const [n,m]=divide(w,h,A[0]-2*M-60,A[1]-2*M-60,.62);for(let j=0;j<m;j++)for(let i=0;i<n;i++)await page(P.piece({part:[i,j,n,m]},l));}
 return {blob:Pdf17.datoteka(pages),pages:pages.length};
}
// Scale and offset of the drawing on a surface w by h; the strip at the bottom belongs to the zoom buttons. When opening,
// a drawing too large to read with its legend is fitted without it; one still too large starts at its top left corner.
const BUTTONS=56;
function framing(l,w,h,opening,M){
 const [x0,y0,x1,y1]=l.box,room=Math.max(h-BUTTONS,40);
 const whole=(bottom)=>{const k=Math.min(w/(x1-x0),room/(bottom-y0),1.6);return {k,x:w/2-k*(x0+x1)/2,y:room/2-k*(y0+bottom)/2};};
 const all=whole(y1);if(!opening||all.k>=.8)return all;
 const bare=whole(l.inner[3]+10);if(bare.k>=.72)return bare;
 const k=.86,first=l.hits.filter(q=>!q.pts).sort((a,b)=>a.y-b.y||a.x-b.x)[0];
 const starts=l.ops.filter(o=>o.k==='t'&&o.s===16&&o.b&&o.y<l.inner[1]).map(o=>o.x-M(o.t,16,true)/2),title=starts.length?Math.min(...starts):x0;
 // The beginning of the title and an element of the first row are on the screen.
 let left=(title-x0)*k<w*.4?x0:title-16;
 if(first&&(first.x<left||(first.x+first.w-left)*k>w))left=Math.min(title,first.x)-16;
 return {k,x:-k*left,y:-k*y0};
}
const svg=s=>P.svg(s,P.sheet({...s,part:null}),P.measure);

const kept={id:null};
function mount({state:s,canvas,panel,tools,commit,paint,report}){
 const v=kept.id===doc.id&&kept.kind===s.kind?kept:Object.assign(kept,{id:doc.id,kind:s.kind,sel:0,tab:0,x:0,y:0,k:0,text:null});
 v.join=0;const has=id=>s.nodes.some(n=>n.id===id)||s.links.some(l=>l.id===id);if(!has(v.sel))v.sel=0;
 const board=el('div','',canvas.parentNode,'dgmBoard'),root=P.make('svg',{'aria-hidden':'true'}),stage=P.make('g'),over=P.make('g');root.append(stage,over);board.append(root);
 board.tabIndex=0;board.setAttribute('role','application');board.setAttribute('aria-label','Dijagram. Strelicama biraj element, Enter otvara njegov naziv, Delete ga briše.');
 const corner=el('div','',board,'dgmZoom');
 for(const [t,label,fn] of [['−','Smanji',()=>zoom(1/1.35)],['+','Povećaj',()=>zoom(1.35)]]){const b=btn(t,fn,'',corner);b.setAttribute('aria-label',label);}
 btn('Uklopi',()=>{fit();view();},'',corner);
 let L=null,cost=0,timer=0,typing=null,frame=0,ghost=null;
 const size=()=>[board.clientWidth||600,board.clientHeight||360];
 const hit=id=>L.hits.find(h=>h.id===id);
 function fit(opening=false){const [w,h]=size();Object.assign(v,framing(L,w,h,opening,P.measure));}
 function bound(){// the drawing cannot be lost outside the surface
  const [w,h]=size(),b=L.box,m=70;v.x=clamp(v.x,m-b[2]*v.k,w-m-b[0]*v.k);v.y=clamp(v.y,m-b[3]*v.k,h-m-b[1]*v.k);
 }
 function zoom(f,cx=size()[0]/2,cy=size()[1]/2){const k=clamp(v.k*f,.06,4),q=k/v.k;v.x=cx-(cx-v.x)*q;v.y=cy-(cy-v.y)*q;v.k=k;bound();view();}
 function view(){
  const t='translate('+v.x+' '+v.y+') scale('+v.k+')';stage.setAttribute('transform',t);over.setAttribute('transform',t);over.replaceChildren();
  const gold=L.theme.gold,mark=(id,dash)=>{const h=hit(id);if(!h)return;const m=5/v.k;over.append(h.pts?P.make('polyline',{points:h.pts.map(q=>q.join()).join(' '),fill:'none',stroke:gold,'stroke-opacity':.4,'stroke-width':12/v.k,'stroke-linecap':'round'}):P.make('rect',{x:h.x-m,y:h.y-m,width:h.w+2*m,height:h.h+2*m,rx:8/v.k,fill:'none',stroke:gold,'stroke-width':3/v.k,...(dash?{'stroke-dasharray':[6/v.k,4/v.k].join(' ')}:{})}));};
  if(v.sel)mark(v.sel);if(v.join)mark(v.join,true);
  if(ghost){const h=hit(ghost.id);over.append(P.make('rect',{x:h.x+ghost.dx,y:h.y+ghost.dy,width:h.w,height:h.h,rx:8/v.k,fill:gold,'fill-opacity':.18,stroke:gold,'stroke-width':2/v.k}));}
 }
 function draw(anchor=0){
  const before=anchor&&L&&hit(anchor),t=performance.now();L=P.sheet(s);cost=performance.now()-t;
  stage.replaceChildren(P.live(L));board.style.background=L.theme.bg;board.classList.toggle('light',s.light);
  const now=before&&hit(anchor);if(now&&!now.pts&&!before.pts){v.x+=v.k*(before.x+before.w/2-now.x-now.w/2);v.y+=v.k*(before.y-now.y);}
  if(!v.k)fit(true);view();
 }
 function show(id){// brings an element into view
  const h=hit(id);if(!h)return;const [w,H]=size(),m=16,b=h.pts?[Math.min(...h.pts.map(q=>q[0])),Math.min(...h.pts.map(q=>q[1])),Math.max(...h.pts.map(q=>q[0])),Math.max(...h.pts.map(q=>q[1]))]:[h.x,h.y,h.x+h.w,h.y+h.h];
  const move=(lo,hi,o,room)=>{const a=lo*v.k+o,z=hi*v.k+o;return z-a>room-2*m?o+(room/2-(a+z)/2):a<m?o+m-a:z>room-m?o+room-m-z:o;};
  v.x=move(b[0],b[2],v.x,w);v.y=move(b[1],b[3],v.y,H-46);view();
 }
 function select(id){v.sel=id;v.join=0;report('');refresh();view();}
 const assign=q=>{P.sheet(q);return Object.assign(s,q);};// a diagram that cannot be drawn is never saved
 function save(label,anchor=v.sel){const ok=commit(label);draw(anchor);refresh();return ok;}
 function run(label,name,...args){
  const r=D.edit(s,name,...args),from=v.sel;if(r.error){typing?.();report(r.error);refresh();return false;}
  clearTimeout(timer);typing=null;
  assign(r.state);report('');v.join=0;v.sel=r.id||0;if(v.sel&&v.tab>1)v.tab=0;commit(label);draw(from);refresh();if(v.sel)show(v.sel);return true;
 }
 function swap(q,label){clearTimeout(timer);typing=null;assign(q);report('');v.sel=0;v.join=0;v.text=null;v.k=0;v.kind=s.kind;rename();commit(label);draw();refresh();}
 function rename(){if(doc===sample||!ours(doc.name)||plainName(doc.name)===D.KINDS[s.kind])return;doc.name=uniqueTitle(D.KINDS[s.kind]);const t=document.querySelector('.proName10 strong');if(t)t.textContent=doc.name;}
 // ---- controls ----
 const button=(parent,name,fn,on)=>{const b=btn(name,fn,'sigBtn10',parent);if(on!==undefined)b.setAttribute('aria-pressed',String(on));return b;};
 const row=(parent,cls='sigRow10')=>el('div','',parent,cls);
 function choose(parent,label,options,value,fn){
  const l=el('label',label,parent,'f10field'),q=el('select','',l);for(const [k,t] of options){const o=el('option',t,q);o.value=k;}q.value=String(value);q.setAttribute('aria-label',label);q.onchange=()=>fn(q.value);return q;
 }
 function check(parent,label,on,fn){const l=el('label','',parent,'dgmCheck'),c=el('input','',l);c.type='checkbox';c.checked=on;el('span',label,l);c.onchange=()=>fn(c.checked);return c;}
 // A text field draws while the student types and saves after a pause. The panel is not rebuilt, so a tap on a button that follows is not lost.
 function field(parent,label,value,max,set,{long=false,empty=false}={}){
  const l=el('label',label,parent,'f10field'),f=el(long?'textarea':'input','',l);if(long)f.rows=3;else f.type='text';f.maxLength=max;f.value=value;f.autocomplete='off';f.setAttribute('aria-label',label);
  let last=value;const store=()=>{clearTimeout(timer);typing=null;if(D.clean(f.value)===last)return;last=D.clean(f.value);commit('Promijenjen tekst');};
  f.oninput=()=>{
   const t=D.clean(f.value);
   // An emptied field goes back to the saved text, not to what was half typed on the way.
   if(!t&&!empty){clearTimeout(timer);typing=null;const back=structuredClone(s);set(back,last);if(D.valid(back)){assign(back);draw(v.sel);}return report('Tekst ne može biti prazan.');}const q=structuredClone(s);set(q,t);q.part=null;if(!D.valid(q))return report('Taj unos nije moguć.');
   report('');assign(q);draw(v.sel);clearTimeout(timer);typing=store;timer=setTimeout(store,400);
  };
  f.onchange=()=>{const t=D.clean(f.value);if(!t&&!empty){f.value=last;report('');return;}f.value=t;store();const o=panel.querySelector('.dgmPick option[value="'+v.sel+'"]');if(o)o.textContent=pickName(v.sel);};
  return f;
 }
 const pickName=id=>{const n=D.byId(s).get(id);if(!n)return title(s,s.links.find(l=>l.id===id));return s.kind==='arg'?D.ROLE[n.r]+': '+short(n.t,40):s.kind==='syn'?(n.w?'riječ ':'')+short(n.t):nameOf(s,id);};
 const refocus=fn=>{const a=document.activeElement,where=panel.contains(a)?panel:tools.contains(a)?tools:null,label=where&&(a.getAttribute('aria-label')||a.textContent);fn();if(label)[...where.querySelectorAll('button,select,input,textarea')].find(q=>(q.getAttribute('aria-label')||q.textContent)===label&&!q.disabled)?.focus({preventScroll:true});};
 const refresh=()=>refocus(()=>{drawTools();drawPanel();});
 function start(){v.join=v.sel;v.sel=0;view();refresh();board.focus({preventScroll:true});report(s.kind==='gen'?'Dodirni drugu osobu. Vrstu odnosa zatim odaberi ispod dijagrama.':'Dodirni drugi sustav.');}
 function drawTools(){
  tools.replaceChildren();
  if(pristine(s)){const a=row(tools,'stkRow dgmKinds');for(const [k,t] of Object.entries(D.KINDS))button(a,t,()=>{if(k!==s.kind)swap({...D.EXAMPLES[k](),light:s.light},'Primjer: '+t);},k===s.kind);}
  const b=row(tools,'stkRow dgmQuick'),n=D.byId(s).get(v.sel),l=s.links.find(q=>q.id===v.sel);
  if(v.join){button(b,'Odustani od povezivanja',()=>{v.sel=v.join;v.join=0;report('');view();refresh();});return;}
  const add=(t,label,...args)=>button(b,t,()=>run(label,...args));
  if(s.kind==='gen'){
   if(n){add('+ Partner','Dodan partner','partner',n.id);add('+ Dijete','Dodano dijete','child',n.id);if(D.parentsOf(s,n.id))add('+ Brat ili sestra','Dodan brat ili sestra','sibling',n.id);else add('+ Roditelji','Dodani roditelji','parents',n.id);button(b,'+ Odnos',start);}
   else if(l?.k==='par')add('+ Dijete','Dodano dijete','child',l.a,l.id);else if(!l)add('+ Osoba','Dodana osoba','person');
  }else if(s.kind==='eko'){if(!l)add(s.nodes.length?'+ Sustav':'+ Središte','Dodan sustav','system');if(n)button(b,'+ Veza',start);}
  else if(s.kind==='arg'){
   if(!s.nodes.length)add('+ Tvrdnja','Dodana tvrdnja','argument',0,'c');
   else if(n){add('+ Razlog','Dodan razlog','argument',n.id,'z');add('+ Prigovor','Dodan prigovor','argument',n.id,'p');if(n.r==='p')add('+ Odgovor','Dodan odgovor','argument',n.id,'o');if(n.p)add('+ Djeluje zajedno','Dodana pretpostavka','argument',n.id,n.r,true);}
  }else if(!s.nodes.length)add('+ Korijen','Dodan korijen','branch',0);
  else if(n){
   if(!n.w){add('+ Oznaka','Dodana oznaka','branch',n.id);add('+ Riječ','Dodana riječ','branch',n.id,true);}add('+ Oznaka iznad','Dodana oznaka','above',n.id);
   const t=n.w?D.byId(s).get(n.p):n,k=D.kids(s,t.id);if(k.length===1&&k[0].w){if(/\s/.test(k[0].t))add('Raščlani','Raščlanjena skupina','split',n.id);else add(t.y?'Makni trokut':'Trokut','Promijenjen trokut','triangle',n.id);}
  }
  if(v.sel)add('Obriši','Obrisan element','remove',v.sel);
  else if(s.nodes.length)el('small',s.kind==='gen'?'Dodirni osobu ili crtu na dijagramu.':'Dodirni element na dijagramu.',b,'dgmHint');
 }
 function drawPanel(){
  panel.replaceChildren();const t=row(panel,'stkTabs');TABS.forEach((n,i)=>button(t,n,()=>{v.tab=i;refresh();panel.querySelector('.stkTabs')?.scrollIntoView({block:'nearest'});},v.tab===i));
  const box=el('div','',panel,'sigEdit10 dgmForm');[edit,write,look,out][v.tab](box);
 }
 const order=(box,n,words)=>{const r=row(box);button(r,words[0],()=>run('Promijenjen redoslijed',s.kind==='gen'?'order':'move',n.id,-1));button(r,words[1],()=>run('Promijenjen redoslijed',s.kind==='gen'?'order':'move',n.id,1));};
 function edit(box){
  if(!s.nodes.length){el('p','Dijagram je prazan. Dodaj prvi element ili ga upiši tekstom.',box);return;}
  const all=[['0','Ništa nije odabrano'],...s.nodes.map(n=>[n.id,pickName(n.id)]),...s.links.map(l=>[l.id,pickName(l.id)])];
  const pick=choose(box,'Element',all,v.sel,id=>{select(+id);if(v.sel)show(v.sel);});pick.classList.add('dgmPick');
  const n=D.byId(s).get(v.sel),l=s.links.find(q=>q.id===v.sel),set=(label,more)=>run(label,'set',v.sel,more);
  if(l?.k==='par'){
   if(l.b){choose(box,'Vrsta zajednice',Object.entries(D.COUPLE),l.t,t=>set('Vrsta zajednice',{t}));const r=row(box,'dgmTwo');
    field(r,'Godina početka',l.y,12,(q,t)=>{q.links.find(x=>x.id===l.id).y=t;},{empty:true}).inputMode='numeric';field(r,l.t==='razvedeni'?'Godina razvoda':'Godina završetka',l.z,12,(q,t)=>{q.links.find(x=>x.id===l.id).z=t;},{empty:true}).inputMode='numeric';}
   return;
  }
  if(l){
   choose(box,l.k==='odnos'?'Vrsta odnosa':'Vrsta veze',Object.entries(l.k==='odnos'?D.RELATION:D.TIE),l.t,t=>set('Vrsta veze',{t}));
   if(l.k==='veza')choose(box,'Smjer',[[0,'Bez strelice'],[1,'Prema: '+nameOf(s,l.b)],[2,'Prema: '+nameOf(s,l.a)],[3,'U oba smjera']],l.f,f=>set('Smjer veze',{f:+f}));return;
  }
  if(!n)return;
  const node=(q)=>q.nodes.find(x=>x.id===n.id);
  if(s.kind==='gen'){
   field(box,'Ime ili oznaka',n.t,D.LIMIT.text.gen,(q,t)=>{node(q).t=t;},{empty:true});
   choose(box,'Spol',Object.entries(D.SEX),n.s,x=>set('Spol',{s:x}));
   const r=row(box,'dgmTwo');field(r,'Godina rođenja',n.b,12,(q,t)=>{node(q).b=t;},{empty:true}).inputMode='numeric';
   const died=field(r,'Godina smrti',n.d,12,(q,t)=>{node(q).d=t;if(t)node(q).x=true;},{empty:true});died.inputMode='numeric';
   const dead=check(box,'Umrla osoba',n.x,x=>set('Umrla osoba',x?{x}:{x,d:''}));died.addEventListener('input',()=>{dead.checked=D.byId(s).get(n.id).x;});
   check(box,'Indeksna osoba (o njoj je genogram)',n.i,i=>{clearTimeout(timer);typing=null;const q=structuredClone(s);for(const x of q.nodes)x.i=i&&x.id===n.id;assign(q);save('Indeksna osoba');});
   const up=D.parentsOf(s,n.id),list=D.couples(s).filter(u=>u.a!==n.id&&u.b!==n.id);
   if(list.length)choose(box,'Roditelji',[[0,'Nisu upisani'],...list.map(u=>[u.id,u.b?nameOf(s,u.a)+' i '+nameOf(s,u.b):nameOf(s,u.a)])],up?.id||0,id=>change('Roditelji',q=>{
    const old=D.parentsOf(q,n.id);if(old){old.kids=old.kids.filter(k=>k[0]!==n.id);old.tw=old.tw.filter(w=>w[0]!==n.id&&w[1]!==n.id);if(!old.b&&!old.kids.length)q.links.splice(q.links.indexOf(old),1);}
    if(+id)q.links.find(u=>u.id===+id).kids.push([n.id,'b']);}));
   if(up){
    choose(box,'Dijete je',[['b','Rođeno u obitelji'],['p','Posvojeno'],['u','Udomljeno']],up.kids.find(k=>k[0]===n.id)[1],x=>change('Vrsta djeteta',q=>{D.parentsOf(q,n.id).kids.find(k=>k[0]===n.id)[1]=x;}));
    if(up.kids[0][0]!==n.id){const tw=up.tw.find(w=>w[1]===n.id);choose(box,'Blizanac s prethodnim djetetom',[[0,'Ne'],[1,'Da'],[2,'Da, jednojajčani']],tw?tw[2]?2:1:0,x=>run('Blizanci','twin',n.id,+x));}
    if(up.kids.length>1)order(box,n,['Pomakni prema starijima','Pomakni prema mlađima']);
   }
   const g=s.groups.findIndex(q=>q.includes(n.id));choose(box,'Kućanstvo',[[-1,'Nije označeno'],...s.groups.map((q,i)=>[i,'Kućanstvo '+(i+1)+': '+short(q.map(id=>nameOf(s,id)).join(', '),40)]),...(s.groups.length<D.LIMIT.groups?[[s.groups.length,'Novo kućanstvo']]:[])],g,x=>run('Kućanstvo','house',n.id,+x));
   connect(box,n,[...Object.entries(D.RELATION),['par','Par']],(id,t)=>t==='par'?run('Dodan par','pair',n.id,id):run('Dodan odnos','relation',n.id,id,t));
  }else if(s.kind==='eko'){
   field(box,'Naziv',n.t,D.LIMIT.text.eko,(q,t)=>{node(q).t=t;});
   const c=s.nodes.find(q=>q.c),tie=!n.c&&s.links.find(q=>q.a===n.id&&q.b===c.id||q.b===n.id&&q.a===c.id);
   if(tie){const put=(label,more)=>change(label,q=>{Object.assign(q.links.find(x=>x.id===tie.id),more);}),out=tie.a===n.id;choose(box,'Veza sa središtem',Object.entries(D.TIE),tie.t,t=>put('Vrsta veze',{t}));choose(box,'Smjer',[[0,'Bez strelice'],[1,'Prema središtu'],[2,'Od središta'],[3,'U oba smjera']],out||!(tie.f%3)?tie.f:3-tie.f,f=>put('Smjer veze',{f:out||!(+f%3)?+f:3-f}));}
   if(!n.c&&s.nodes.length>2)order(box,n,['Pomakni ulijevo po krugu','Pomakni udesno po krugu']);
   connect(box,n,Object.entries(D.TIE),(id,t)=>change('Dodana veza',q=>{q.links.push({id:Math.max(...q.nodes.map(x=>x.id),...q.links.map(x=>x.id))+1,k:'veza',a:n.id,b:id,t,f:0});}),id=>!s.links.some(q=>q.a===n.id&&q.b===id||q.b===n.id&&q.a===id));
  }else if(s.kind==='arg'){
   field(box,'Rečenica',n.t,D.LIMIT.text.arg,(q,t)=>{node(q).t=t;},{long:true});
   if(n.p){choose(box,'Uloga',Object.entries(D.ROLE).filter(([k])=>k!=='c'&&(k!=='o'||D.byId(s).get(n.p).r==='p')),n.r,r=>run('Uloga','role',n.id,r));if(n.g)button(box,'Odvoji od zajedničke skupine',()=>run('Odvojena pretpostavka','alone',n.id));}
   if(n.p&&D.kids(s,n.p).length>1)order(box,n,['Pomakni prema početku','Pomakni prema kraju']);
  }else{
   field(box,n.w?'Riječ ili skupina riječi':'Oznaka',n.t,D.LIMIT.text.syn,(q,t)=>{node(q).t=t;const p=n.w&&q.nodes.find(x=>x.id===n.p);if(p&&/\s/.test(t)&&D.kids(q,p.id).length===1)p.y=true;});
   if(n.p&&D.kids(s,n.p).length>1)order(box,n,['Pomakni ulijevo','Pomakni udesno']);
  }
 }
 function change(label,fn){const q=structuredClone(s);fn(q);q.part=null;if(!D.valid(q)){typing?.();report('Ta promjena nije moguća.');refresh();return false;}clearTimeout(timer);typing=null;assign(q);report('');save(label);return true;}
 function connect(box,n,types,fn,free=()=>true){
  const list=s.nodes.filter(q=>q.id!==n.id&&free(q.id));if(!list.length)return;const d=el('details','',box,'dgmMore');el('summary','Poveži s drugim elementom',d);
  const a=choose(d,s.kind==='gen'?'S kim':'S čime',list.map(q=>[q.id,nameOf(s,q.id)]),list[0].id,()=>{}),b=choose(d,'Vrsta',types,types[0][0],()=>{});button(d,'Poveži',()=>fn(+a.value,b.value));
 }
 function write(box){
  const l=el('label','Zapis dijagrama',box,'f10field'),f=el('textarea','',l);f.className='dgmText';f.rows=9;f.spellcheck=false;f.autocapitalize='off';f.setAttribute('aria-label','Zapis dijagrama');f.value=v.text??D.toText(s);
  const note=el('small','',box,'dgmError');note.setAttribute('role','alert');
  // A draft that was started before the diagram changed by touch would undo those changes.
  const stale=()=>v.text!==null&&v.base!==D.toText(s),CHANGED='Dijagram se promijenio otkako si počeo pisati. ';
  if(stale())note.textContent=CHANGED+'Nacrtaj bi te izmjene zamijenio.';
  const keep=()=>{if(v.text===null)v.base=D.toText(s);v.text=f.value;};
  const put=t=>{f.focus();f.setRangeText(t,f.selectionStart,f.selectionEnd,'end');keep();};
  const lines=by=>{const a=f.value.lastIndexOf('\n',f.selectionStart-1)+1;f.focus();if(by>0)f.setRangeText('  ',a,a,'end');else{const m=f.value.slice(a).match(/^ {1,2}/);if(m)f.setRangeText('',a,a+m[0].length,'end');}const z=f.value.indexOf('\n',a);f.setSelectionRange(z<0?f.value.length:z,z<0?f.value.length:z);keep();};
  const r=row(box,'stkRow dgmKeys');if(s.kind==='gen'||s.kind==='arg'){button(r,'Uvuci',()=>lines(1));button(r,'Izvuci',()=>lines(-1));}for(const k of KEYS[s.kind]){const b=button(r,k,()=>put(k));b.setAttribute('aria-label','Upiši znak '+k);}
  for(const b of r.children)b.onpointerdown=e=>e.preventDefault();// the phone keyboard stays open
  f.oninput=e=>{
   // A new line keeps the indent of the line above.
   if(e.inputType==='insertLineBreak'&&s.kind!=='syn'){const a=f.selectionStart,up=f.value.slice(0,a-1),t=up.slice(up.lastIndexOf('\n')+1).match(/^\s*/)[0];if(t)f.setRangeText(t,a,a,'end');}
   keep();note.textContent='';
  };
  button(box,'Nacrtaj',()=>{
   if(stale()){v.base=D.toText(s);note.textContent=CHANGED+'Pritisni Nacrtaj još jednom da ih zamijeniš ovim tekstom.';return;}
   const q=D.fromText({...s,part:null},f.value);
   if(q.error){const at=q.at>=0?q.at:q.line?f.value.split('\n').slice(0,q.line-1).join('\n').length+(q.line>1?1:0):-1;note.textContent=(q.line?'Redak '+q.line+': ':q.at>=0?'Znak '+(q.at+1)+': ':'')+q.error;if(at>=0){f.focus();f.setSelectionRange(at,q.at>=0?at+1:Math.max(at,(f.value+'\n').indexOf('\n',at)));}return;}
   clearTimeout(timer);typing=null;const lost=D.byId(s).size>q.state.nodes.length;assign(q.state);v.text=null;v.sel=0;v.join=0;v.k=0;commit('Upisan tekst');draw();refresh();report(lost?'Elementi kojih nema u tekstu maknuti su. Poništi ih vraća.':'');
  }).classList.add('go10');
  if(v.text!==null&&v.text!==D.toText(s))button(box,'Vrati zapis s dijagrama',()=>{v.text=null;refresh();});
  const h=el('details','',box,'dgmMore');el('summary','Kako se piše',h);el('p',HELP[s.kind],h,'dgmHelp');
 }
 function look(box){
  field(box,'Naslov na dijagramu',s.title,D.LIMIT.title,(q,t)=>{q.title=t;},{empty:true});
  check(box,'Legenda korištenih znakova',s.legend,x=>change('Legenda',q=>{q.legend=x;}));
  check(box,'Svijetla podloga (za ispis)',s.light,x=>change('Podloga',q=>{q.light=x;}));
  if(s.kind==='arg')choose(box,'Smjer čitanja',[[0,'Odozgo prema dolje'],[1,'Slijeva nadesno']],s.dir,x=>{v.k=0;change('Smjer čitanja',q=>{q.dir=+x;});});
  if(Object.keys(s.off).length)button(box,'Složi ponovno',()=>{v.k=0;change('Složeno ponovno',q=>{q.off={};});});
  el('strong','Novi dijagram',box);let kind=s.kind;choose(box,'Vrsta',Object.entries(D.KINDS),kind,k=>{kind=k;});
  const r=row(box);button(r,'Prazan',()=>{swap({...D.EMPTY[kind](),light:s.light},'Novi dijagram');v.tab=0;v.sel=s.nodes[0].id;refresh();view();});button(r,'Primjer',()=>swap({...D.EXAMPLES[kind](),light:s.light},'Primjer: '+D.KINDS[kind]));
  el('small','Novi dijagram zamjenjuje ovaj. Naredba Poništi vraća prethodni.',box);
 }
 async function busy(fn){try{await fn();}catch{report('Izvoz nije uspio. Pokušaj ponovno.');}}
 function out(box){
  const r=row(box),whole={...s,part:null};
  button(r,'Izvezi SVG',()=>Studiji.exportState('diagrams',whole));
  button(r,'Izvezi PNG',()=>busy(async()=>{const q=P.picture(whole),b=await blobOf(q.canvas,'image/png');download(b,fileName(s,'.png'));}));
  button(r,'Izvezi PDF',()=>busy(async()=>{const q=await pdf(whole);download(q.blob,fileName(s,'.pdf'));report(q.pages>1?'PDF ima '+q.pages+' stranica: cijeli dijagram, pa njegovi uvećani dijelovi.':'');}));
  button(r,'Izvezi za Ducturu',()=>{if(commit('Izvoz'))izvoz12(doc);});
  const l=P.sheet(whole),w=l.box[2]-l.box[0],h=l.box[3]-l.box[1],k=Math.min(600/w,360/h),[n,m]=divide(w,h,600,360,.66);
  if(doc!==sample){
   const q=row(box);button(q,'Slika u bilježnicu',()=>insert(1,1));
   if(k*14*.67<5.5&&n*m>1){button(q,'U bilježnicu u '+n*m+' '+(n*m<5?'dijela':'dijelova'),()=>insert(n,m));el('small','Cijeli dijagram ima u tekstu i u Wordu slova visoka oko '+Math.max(1,Math.round(k*14*.67))+' pt. U dijelovima ostaju čitljiva.',box);}
  }
  el('strong','Znakovi i izvor',box);for(const t of SOURCE[s.kind])el('p',t,box,'dgmSource');
  if(s.kind==='gen'||s.kind==='eko')el('p','Ne upisuj prava imena korisnika ni podatke po kojima ih se može prepoznati. Dijagram prikazuje ono što upišeš i nije stručna procjena. Paket za Ducturu uz sliku nosi cijeli zapis dijagrama, i kad odabereš samo jedan njegov dio.',box,'dgmSource');
 }
 // The picture goes to the end of the note. Parts of a large diagram are separate sketches of the same note.
 function insert(n,m){
  if(typeof editor==='undefined'||doc===sample||!commit('U bilježnicu'))return;
  if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  const list=[];if(n*m===1){if(editor.querySelector('[data-fig="'+paperID+'"]'))return report('Slika je već u bilježnici i prati promjene.');list.push(paperID);}
  else for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const at=Papers.ids(doc).at(-1)+1;if(!Papers.valid(at)){report('Nema slobodne skice u ovom radu.');break;}
   doc.strokes.push(Pro10.record('diagrams',{...structuredClone(s),part:[i,j,n,m]},'Dio '+(j*n+i+1)+' od '+n*m,at,'start'));list.push(at);
  }
  const f=document.createElement('template');f.innerHTML=list.map(x=>Draft.figure(x)).join('')+'<p><br></p>';editor.append(f.content);
  recordText('figure');for(const x of list)refreshArt(x);storeDoc(doc);report(list.length>1?'Dijelovi ('+list.length+') su na kraju teksta u bilježnici.':'Slika je na kraju teksta u bilježnici.',true);
 }
 // ---- pointer ----
 const touch=new Map();let drag=null,pinch=null;
 const local=e=>{const r=root.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 function at(x,y){
  const X=(x-v.x)/v.k,Y=(y-v.y)/v.k,m=Math.max(0,20/v.k);let best=null,d=Infinity;
  for(const h of L.hits)if(!h.pts){const dx=Math.max(h.x-X,0,X-h.x-h.w),dy=Math.max(h.y-Y,0,Y-h.y-h.h),q=Math.hypot(dx,dy);if(q<d){d=q;best=h;}}
  if(d===0)return best.id;let line=null,e=16/v.k;
  for(const h of L.hits)if(h.pts)for(let i=1;i<h.pts.length;i++){const [a,b]=h.pts[i-1],[c,g]=h.pts[i],l2=(c-a)**2+(g-b)**2||1,t=clamp(((X-a)*(c-a)+(Y-b)*(g-b))/l2,0,1),q=Math.hypot(a+t*(c-a)-X,b+t*(g-b)-Y);if(q<e){e=q;line=h;}}
  return line&&e<d?line.id:d<m?best.id:0;
 }
 function tap(id){
  if(v.join){const from=v.join;if(!id||id===from||!D.byId(s).has(id)){v.sel=from;v.join=0;report('');refresh();view();return;}
   if(s.kind==='gen')run('Dodan odnos','relation',from,id,'blizak');else run('Dodana veza','tie',from,id);v.tab=0;refresh();return;}
  if(id===v.sel&&!id)return;v.sel=id;if(v.tab!==1&&v.tab!==0&&id)v.tab=0;report('');refresh();view();
 }
 // The palm rule of every studio surface (Ink.input). A pen that goes down takes back what a resting palm moved; a zoom made
 // with two fingers stays.
 const letGo=pen=>{
  if(!touch.size)return;const back=pen&&!pinch?drag:null;touch.clear();drag=null;pinch=null;ghost=null;cancelAnimationFrame(frame);
  if(back){v.x=back.x;v.y=back.y;}view();
 };
 root.onpointerdown=e=>{
  if(e.button!==0||Ink.input.role(e)==='ignore')return;if(e.pointerType==='pen')letGo(e);Ink.input.hold(e,letGo);const p=local(e);touch.set(e.pointerId,p);root.setPointerCapture(e.pointerId);
  if(touch.size===2){drag=null;ghost=null;const [a,b]=[...touch.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,c:[(a[0]+b[0])/2,(a[1]+b[1])/2]};view();return;}
  if(touch.size>2)return;const id=at(...p),n=D.byId(s).has(id);
  // With a finger only the selected element moves, so that a full screen can still be panned.
  drag={id,p,x:v.x,y:v.y,node:n&&!v.join&&(e.pointerType==='mouse'||id===v.sel),on:false};
 };
 root.onpointermove=e=>{
  if(!touch.has(e.pointerId))return;const p=local(e);touch.set(e.pointerId,p);
  if(pinch&&touch.size===2){const [a,b]=[...touch.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,c=[(a[0]+b[0])/2,(a[1]+b[1])/2];v.x+=c[0]-pinch.c[0];v.y+=c[1]-pinch.c[1];zoom(d/pinch.d,...c);pinch={d,c};return;}
  if(!drag)return;const dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];if(!drag.on&&Math.hypot(dx,dy)<8)return;drag.on=true;
  if(drag.node){ghost={id:drag.id,dx:dx/v.k,dy:s.kind==='gen'?0:dy/v.k};cancelAnimationFrame(frame);frame=requestAnimationFrame(view);}
  else{v.x=drag.x+dx;v.y=drag.y+dy;bound();view();}
 };
 root.onpointerup=root.onpointercancel=root.onlostpointercapture=e=>{
  if(!touch.delete(e.pointerId))return;if(pinch){if(!touch.size)pinch=null;drag=null;return;}
  const d=drag,g=ghost;drag=null;ghost=null;cancelAnimationFrame(frame);if(!d||e.type!=='pointerup'){view();return;}
  if(!d.on)return tap(d.id);if(!g)return;
  const old=s.off[g.id]||[0,0];v.sel=g.id;const q=structuredClone(s);q.off[g.id]=[Math.round(old[0]+g.dx),Math.round(old[1]+g.dy)];q.part=null;if(!D.valid(q)){view();return;}
  assign(q);report('');commit('Pomaknut element');draw(s.kind==='eko'?s.nodes.find(n=>n.c&&n.id!==g.id)?.id:s.kind==='gen'?0:s.nodes.find(n=>!n.p)?.id);refresh();
 };
 root.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(Math.exp(-e.deltaY/220),...local(e));},{passive:false});
 board.onkeydown=e=>{
  if(e.target!==board)return;const way={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(way){
   e.preventDefault();const h=hit(v.sel),list=L.hits.filter(q=>!q.pts&&q.id!==v.sel&&q.id!==v.join);
   // While a connection is being made, arrows only move the target.
   if(!h||h.pts){const first=list[0]||!v.join&&L.hits[0];if(first){if(v.join){v.sel=first.id;view();}else select(first.id);show(first.id);}return;}
   const c=q=>[q.x+q.w/2,q.y+Math.min(q.h/2,22)],[x,y]=c(h);let best=null,d=Infinity;for(const q of list){const [a,b]=c(q),f=(a-x)*way[0]+(b-y)*way[1],g=Math.abs((a-x)*way[1])+Math.abs((b-y)*way[0]);if(f>4&&g<=f*3&&f+2*g<d){d=f+2*g;best=q;}}
   if(best){if(v.join){v.sel=best.id;view();}else select(best.id);show(best.id);const n=D.byId(s).get(best.id);if(n&&!v.join)report(pickName(n.id));}
  }else if(e.key==='Enter'){e.preventDefault();if(v.join&&v.sel){const id=v.sel;tap(id);return;}v.tab=0;refresh();panel.querySelector('.dgmForm :is(input[type=text],textarea)')?.focus();}
  else if((e.key==='Delete'||e.key==='Backspace')&&v.sel){e.preventDefault();run('Obrisan element','remove',v.sel);}
  else if(e.key==='+'||e.key==='-'){e.preventDefault();zoom(e.key==='+'?1.35:1/1.35);}
  else if(e.key==='Escape'&&(v.join||v.sel)){e.preventDefault();e.stopPropagation();if(v.join){v.sel=v.join;v.join=0;}else v.sel=0;report('');refresh();view();}
 };
 let was=size();
 const watch=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>{const now=size();if(was[0]===now[0]&&was[1]===now[1])return;v.x+=(now[0]-was[0])/2;v.y+=(now[1]-was[1])/2;was=now;if(L){bound();view();}});watch?.observe(board);
 const fonts=()=>{if(board.isConnected)draw();};document.fonts?.ready.then(fonts);
 draw();refresh();if(s.part)report('Ova skica je jedan dio velikog dijagrama. Prva izmjena pretvara je u cijeli dijagram.');
 return ()=>{typing?.();clearTimeout(timer);watch?.disconnect();cancelAnimationFrame(frame);board.remove();};
}
function example(){const full=D.EXAMPLES.gen(),plain=structuredClone(full);plain.links=plain.links.filter(l=>l.k==='par');plain.groups=[];const first=D.fromText({...D.EMPTY.gen(),title:full.title},'Josip (m, 1938-2009) + Ruža (ž, 1942): brak 1962\n  Branko (m, 1964)\n  Marija (ž, 1967)').state;return [first,plain,full];}
return {mount,example,framing,svg,pdf,fileName,HELP,SOURCE,divide,pristine};
})();
registerStudio10('diagrams',{initial:Dijagrami.initial,valid:Dijagrami.valid,mount:DijagramiUi.mount,example:DijagramiUi.example,describe:Dijagrami.describe,paint:(c,s)=>DijagramiPlatno.paint(c,s)});
Studiji.exporter('diagrams',s=>download(new Blob([DijagramiUi.svg(s)],{type:'image/svg+xml;charset=utf-8'}),DijagramiUi.fileName(s,'.svg')));
if(typeof module!=='undefined')module.exports=DijagramiUi;
