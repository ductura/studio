'use strict';
// Mathematics studio, controls: the graph (functions, sliders, tools for calculus) and matrices. The model and the picture
// are in racun14.js. `mount` gets the helpers of fields10.js and the whole saved state; the calculator is in `s.racun`.
const Matematika14=(()=>{
const I=Izraz14,A=Analiza14,M=Matrice14,R=Racun14,N=A.number;
const EXAMPLES=[['Kvadratna funkcija s klizačima','a x^2 + b x + c'],['Racionalna s asimptotama','(x^2 - 1)/(x - 2)'],['Prigušeno titranje','e^(-x/4) sin(3x)'],['Po dijelovima zadana','ako(x<0; x+2; x<=3; (x-1)^2; 4)'],
 ['Kružnica (jednadžba)','x^2 + y^2 = 16'],['Ponuda i potražnja (izmišljene brojke)','6 - 0,5x'],['Normalna razdioba','e^(-(x-m)^2/(2s^2))/(s √(2π))'],['Cikloida (parametarska)','t - sin t',1,'1 - cos t','0','4π'],['Ruža (polarna)','4 cos(3t)',2,'','0','2π']];
const KEYS=[['x²','²'],['xⁿ','^'],['√','√('],['a/b','/'],['( )','()'],['|x|','||'],['π','π'],['e','e'],['sin','sin('],['cos','cos('],['tg','tg('],['ln','ln('],['log','log('],['t','t']];
// ---------- formulas ----------
const NS='http://www.w3.org/1998/Math/MathML';
function math(tag,...kids){const n=document.createElementNS(NS,tag);n.append(...kids);return n;}
const minus=s=>s.replace('.',',');
function ml(v){
 if(typeof v==='string'){
  if(!v.trim())return math('mspace');
  const t=v.trim();if(/^[a-zčćžšđ ]{3,}$/i.test(t))return math('mtext',' '+t+' ');
  return math(/^[A-Za-z]$/.test(t)?'mi':'mo',t);
 }
 if(v.num!==undefined)return math('mn',minus(v.num));
 if(v.sym)return math('mi',v.sym);
 if(v.row)return math('mrow',...v.row.map(ml));
 if(v.frac)return math('mfrac',...v.frac.map(ml));
 if(v.sup)return math('msup',...v.sup.map(ml));
 if(v.root)return v.n?math('mroot',ml(v.root),ml(v.n)):math('msqrt',ml(v.root));
 if(v.box)return math('mrow',math('mo',v.o),ml(v.box),math('mo',v.c));
 if(v.cases)return fenced('mat14cases',math('mtable',...v.cases.map(([a,b])=>math('mtr',math('mtd',ml(a)),math('mtd',b==='inače'?math('mtext','inače'):math('mrow',math('mtext','za\u00a0'),ml(b)))))));
 const head=math('mi',v.fn),h=v.sub&&v.power?math('msubsup',head,ml(v.sub),ml(v.power)):v.sub?math('msub',head,ml(v.sub)):v.power?math('msup',head,ml(v.power)):head;
 return math('mrow',h,math('mspace'),ml(v.arg));
}
// Brackets of a table are borders: without a mathematical font the browser cannot stretch a bracket.
function fenced(cls,t){t.setAttribute('class',cls);return t;}
const grid=(m,bar=0)=>fenced('mat14grid',math('mtable',...m.map(r=>math('mtr',...r.map((c,j)=>{const d=math('mtd',math('mn',M.text(c)));if(bar&&j===bar)d.setAttribute('class','mat14bar');return d;})))));
// Parts: a string is plain text of the formula ("f(x) = "), a tree from the engine is laid out.
function formula(parent,...parts){
 const box=el('div','',parent,'mat14formula'),m=math('math');box.tabIndex=0;box.setAttribute('role','group');
 for(const p of parts)if(/^ (?:ili|i) $/.test(p))m.append(math('mtext','\u00a0'+p.trim()+'\u00a0'));// a word between equations; MathML drops plain spaces
  else if(typeof p==='string')for(const t of p.match(/[A-Za-zčćžšđ]{2,}|\d+(?:,\d+)?|[^\s]/g)||[])m.append(math(/^\d/.test(t)?'mn':/^[A-Za-zčćžšđ]+$/.test(t)?'mi':'mo',t));
  else m.append(Array.isArray(p)?grid(p):p.nodeType?p:ml(I.layout(p)));
 box.setAttribute('aria-label',parts.map(p=>typeof p==='string'?p:Array.isArray(p)?p.map(r=>r.map(M.text).join('; ')).join(' | '):p.nodeType?p.textContent:I.plain(p)).join(''));
 box.append(m);return box;
}
const exactly=v=>{const c=A.closed(v);return c?c+' ≈ '+N(v):N(v);},short=v=>A.closed(v)||N(v),slope=k=>k===1?'':short(k).includes('/')?'('+short(k)+')':short(k),at=(x,rough)=>rough?'≈ '+N(x):exactly(x),range=(l,r)=>'('+N(l,5)+'; '+N(r,5)+')';
const limitText=l=>l.v!==undefined?exactly(l.v):l.inf?l.inf>0?'+∞':'−∞':l.none?'ne postoji (funkcija ondje nije definirana)':'ne mogu pouzdano odrediti';

function mount(ui){
 const {s,panel,tools,canvas,action,row,select,commit,refresh,report,point}=ui,r=s.racun,m=r.mat;
 let mode=0,ink=1,field=null,result=null,sliders=null,timer=0,frame=0,spin=0,alive=true;
 const paint=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(alive){refresh();}});};
 const later=label=>{clearTimeout(timer);timer=setTimeout(()=>{if(!alive)return;const {held}=Ink.input;Ink.input.held=null;commit(label);Ink.input.held=held;},700);}; // a late save of the last move does not end the next one
 const save=label=>{clearTimeout(timer);commit(label);};
 // ---------- small parts ----------
 function input(parent,name,value,max,change,done=name){
  const f=el('input','',parent);f.type='text';f.value=value;f.maxLength=max;f.autocomplete='off';f.spellcheck=false;f.setAttribute('autocapitalize','off');f.setAttribute('aria-label',name);
  f.oninput=()=>change(f.value,f);f.onchange=()=>save(done);f.onfocus=()=>{field=f;};
  f.onkeydown=e=>{if(e.key==='Enter')f.blur();};return f;
 }
 function labelled(parent,name,value,change,max=60){const l=el('label','',parent,'f10field');el('span',name,l);return input(l,name,value,max,change);}
 const say=(parent,text,cls='')=>el('p',text,parent,cls);
 function reading(text){try{return I.compile(I.parse(text))(R.values(r));}catch(e){if(e instanceof I.MathError)return NaN;throw e;}}
 // ---------- graph ----------
 function changed(){ // after any edit of the functions or sliders
  if(R.syncParameters(r))buildSliders();
  states.forEach(f=>f());show();paint();
 }
 let states=[];
 function buildGraph(){
  states=[];
  const box=el('div','',panel,'mat14rows'),all=()=>R.rows(r);
  r.fns.forEach((q,i)=>{
   const line=el('div','',box,'mat14row'),name=R.NAMES[i],pick=btn(name,()=>{r.sel=i;save('Odabir funkcije');build();},'mat14name',line);
   pick.style.setProperty('--mat14',R.COLORS[i]);pick.setAttribute('aria-pressed',String(r.sel===i));pick.setAttribute('aria-label','Odaberi '+name);
   const f=input(line,q.k===1?'x(t) krivulje '+name:q.k===2?'r(t) krivulje '+name:'Izraz '+name,q.s,400,v=>{q.s=v;changed();},'Izraz '+name);
   f.placeholder=q.k===1?'x(t)':q.k===2?'r(t)':'npr. x^2 − 2x';
   const eye=el('input','',el('label','',line,'mat14eye'));eye.type='checkbox';eye.checked=q.on;eye.setAttribute('aria-label','Prikaži '+name+' na grafu');eye.onchange=()=>{q.on=eye.checked;save(q.on?'Prikazano':'Skriveno');show();};
   const more=el('div','',box,'mat14more'),shown=el('div','',more),error=el('p','',more,'mat14error');error.setAttribute('role','status');
   if(r.sel===i){
    const opt=el('div','',more,'f10row');
    select('Zapis',['y = f(x) ili jednadžba','Parametarski x(t), y(t)','Polarno r(t)'],q.k,v=>{q.k=v;save('Vrsta zapisa');build();},opt);
    if(r.fns.length>1)action(opt,'Ukloni',()=>{r.fns.splice(i,1);r.sel=Math.max(0,Math.min(r.sel,r.fns.length-1));r.with=-1;R.syncParameters(r);save('Uklonjena funkcija');build();}).setAttribute('aria-label','Ukloni '+name);
    if(q.k){const g=el('div','',more,'mat14fields');if(q.k===1)labelled(g,'y(t)',q.y,v=>{q.y=v;changed();},400);labelled(g,'t od',q.t0,v=>{q.t0=v;changed();});labelled(g,'t do',q.t1,v=>{q.t1=v;changed();});}
   }
   const state=()=>{
    const o=all()[i];shown.replaceChildren();error.textContent='';f.setAttribute('aria-invalid',String(o.kind==='bad'));
    if(o.kind==='bad'){error.textContent=o.error+(q.k?'':' (znak '+(Math.min(o.at,q.s.length-1)+1)+')');return;}
    if(o.kind==='empty')return;
    if(o.kind==='fn')formula(shown,name+'(x) = ',o.raw);else if(o.kind==='imp')formula(shown,o.sides[0],' = ',o.sides[1]);else if(o.kind==='par')formula(shown,'x = ',o.X,', y = ',o.Y);else formula(shown,'r = ',o.X);
   };
   states.push(state);state();
  });
  const add=row();add.className='f10row mat14add';
  action(add,'Dodaj funkciju',()=>{r.fns.push(R.row(''));r.sel=r.fns.length-1;save('Nova funkcija');build();panel.querySelectorAll('.mat14row input')[r.sel]?.focus();}).disabled=r.fns.length>=6;
  const ex=select('Primjer',['Odaberi',...EXAMPLES.map(q=>q[0])],0,v=>{
   if(!v)return;const [,t,k=0,y='',t0='0',t1='2π']=EXAMPLES[v-1],q={...R.row(t,k),y,t0,t1};
   if(r.fns.some(o=>!o.s.trim()))r.fns[r.fns.findIndex(o=>!o.s.trim())]=q;else if(r.fns.length<6)r.fns.push(q);else{report('Najviše je 6 funkcija. Ukloni neku pa dodaj primjer.');ex.value=0;return;}
   r.sel=r.fns.indexOf(q);R.syncParameters(r);save('Dodan primjer');build();
  },add);
  keyRow(panel,KEYS);
  sliders=el('div','',panel,'mat14sliders');buildSliders();
  const l=select('Račun za '+R.NAMES[r.sel],R.TOOLS,r.tool,v=>{r.tool=v;save(R.TOOLS[v]);build();});l.id='mat14tool';
  const form=el('div','',panel,'mat14fields');buildTool(form);
  result=el('div','',panel,'mat14result');show();
  const more=el('details','',panel,'mat14set');el('summary','Osi i prikaz',more);
  const g=el('div','',more,'mat14fields');['x od','x do','y od','y do'].forEach((t,i)=>{const f=input(el('label',t,g,'f10field'),t,N(r.view[i]).replace('−','-'),30,v=>{const n=reading(v),w=[...r.view];w[i]=n;if(Number.isFinite(n)&&R.validView(w)){r.view=w;show();paint();}},'Raspon osi');f.inputMode='text';});
  const c=el('div','',more,'mat14check');
  for(const [k,t] of [['pi','Os x u jedinicama π'],['names','Nazivi na grafu']]){const q=el('label','',c),b=el('input','',q);b.type='checkbox';b.checked=r[k];q.append(document.createTextNode(t));b.onchange=()=>{r[k]=b.checked;save(t);};}
  say(more,'Prepoznaje: + − · / ^ √ | |, sin, cos, tg, ctg, arcsin, arccos, arctg, sh, ch, th, ln, log, log(2; x), exp, sgn, floor, ceil, min, max, π, e. Decimalni zarez ili točka. Slova a, b, c… postaju klizači. U drugom retku možeš pisati f(x), f(x−1) ili f\'(x). Po dijelovima: ako(x<0; −x; x).');
 }
 function keyRow(parent,list){
  const keys=el('div','',parent,'mat14keys');keys.setAttribute('role','group');keys.setAttribute('aria-label','Matematički znakovi');
  for(const [t,v] of list){const b=btn(t,()=>insert(v),'',keys);b.onpointerdown=e=>e.preventDefault();}
 }
 function insert(v){
  const f=field&&field.isConnected?field:panel.querySelectorAll('.mat14row input')[r.tab?0:r.sel];if(!f)return;
  const a=f.selectionStart??f.value.length,b=f.selectionEnd??a,part=f.value.slice(a,b),pair=v==='()'||v==='||'||v==='⟨⟩',t=pair?v[0]+part+v[1]:v;
  f.focus();f.value=f.value.slice(0,a)+t+f.value.slice(b);const p=pair?a+1+part.length:a+t.length;f.setSelectionRange(p,p);f.oninput();later('Unos znaka');
 }
 function buildSliders(){
  cancelAnimationFrame(spin);spin=0;sliders.replaceChildren();
  for(const p of r.par){
   const line=el('div','',sliders,'mat14slider'),f=input(line,'Vrijednost '+p.n,N(p.v).replace('−','-'),30,v=>{const n=reading(v);if(!Number.isFinite(n)||Math.abs(n)>1e6)return;p.v=n;p.lo=Math.min(p.lo,Math.floor(n));p.hi=Math.max(p.hi,Math.ceil(n));sync();changed();},'Vrijednost '+p.n);
   el('span',p.n+' =',line);line.append(f);
   const g=el('input','',line);g.type='range';g.setAttribute('aria-label','Klizač '+p.n);
   const sync=()=>{g.min=p.lo;g.max=p.hi;g.step=(p.hi-p.lo)/200;g.value=p.v;};sync();
   const set=v=>{p.v=+v.toPrecision(6);f.value=N(p.v).replace('−','-');show();paint();};
   g.oninput=()=>set(+g.value);g.onchange=()=>save('Vrijednost '+p.n);
   const run=btn('',()=>{
    if(spin){cancelAnimationFrame(spin);const mine=run.getAttribute('aria-pressed')==='true';spin=0;sliders.querySelectorAll('[aria-pressed]').forEach(b=>{b.setAttribute('aria-pressed','false');b.replaceChildren(iconEl('play'));});save('Vrijednost '+p.n);if(mine)return;}
    run.setAttribute('aria-pressed','true');run.replaceChildren(iconEl('pause'));let last=0,dir=1;
    const step=t=>{if(!alive||!run.isConnected)return;const dt=last?Math.min(.05,(t-last)/1000):0;last=t;let v=p.v+dir*dt*(p.hi-p.lo)/6;if(v>=p.hi){v=p.hi;dir=-1;}if(v<=p.lo){v=p.lo;dir=1;}g.value=v;set(v);spin=requestAnimationFrame(step);};
    spin=requestAnimationFrame(step);
   },'mat14play',line);run.replaceChildren(iconEl('play'));run.setAttribute('aria-pressed','false');run.setAttribute('aria-label','Pokreni klizač '+p.n);
  }
 }
 let xField=null;
 function buildTool(form){
  const text=(name,k)=>labelled(form,name,r[k],v=>{r[k]=v;show();paint();});xField=null;
  const other=first=>{const list=R.rows(r).filter(q=>q.kind==='fn'&&q.i!==r.sel);select('Druga funkcija',[first,...list.map(q=>q.name+'(x)')],Math.max(0,list.findIndex(q=>q.i===r.with)+1),v=>{r.with=v?list[v-1].i:-1;save('Druga funkcija');show();},form);};
  if(r.tool===0){
   xField=labelled(form,'x',N(r.x).replace('−','-'),v=>{const n=reading(v);if(Number.isFinite(n)&&Math.abs(n)<=1e8){r.x=n;show();paint();}});
   // a value that cannot be read must not be ignored silently
   xField.addEventListener('change',()=>{const t=xField.value;try{I.parse(t);}catch(e){if(!(e instanceof I.MathError))throw e;report('x = '+t+' nije pročitan. '+e.message);}});
   const near=(name,list)=>{const b=action(form,name,()=>{const o=R.tour(r);if(o.error)return report(o.error);const p=list(o).sort((a,b)=>a-b);if(!p.length)return report([o.warnings.length?'U ovom prikazu to nije nađeno.':'U ovom prikazu toga nema.',...o.warnings].join(' '));r.x=p.find(x=>x>r.x+1e-9*(1+Math.abs(x)))??p[0];xField.value=N(r.x,12).replace('−','-');save(name);show();});return b;};
   near('Nultočka',o=>[...o.zeros]);near('Ekstrem',o=>o.extrema.map(p=>p.x));near('Infleksija',o=>o.inflections.map(p=>p.x));
  }
  if(r.tool===2){text('od','a');text('do','b');other('os x');}
  if(r.tool===3){text('Oko x₀','x0');select('Stupanj',Array.from({length:13},(_,i)=>String(i)),r.n,v=>{r.n=v;save('Stupanj polinoma');show();},form);}
  if(r.tool===4){text('x teži u','lim');for(const v of ['+∞','−∞'])action(form,v,()=>{r.lim=v;save('Limes');build();});}
  if(r.tool===5)other('Automatski');
  if(r.tool===6){text('od','from');text('do','to');text('korak','by');action(form,'Spremi CSV',csv);}
 }
 function csv(){
  const t=R.table(r);if(t.error)return report(t.error);
  const n=v=>Number.isFinite(v)?String(+v.toPrecision(12)).replace('.',','):'';
  download(new Blob(['\ufeff'+[['x',...t.list.map(q=>q.name+'(x)')],...t.rows.map(q=>q.map(n))].map(q=>q.join(';')).join('\r\n')+'\r\n'],{type:'text/csv'}),'Tablica-vrijednosti.csv');
 }
 const SHOW=[showPoint,showStudy,showIntegral,showTaylor,showLimit,showCross,showTable];
 let busy=0;
 function show(){ // the study of a function takes longer, so it waits until the hand rests
  if(!result||!result.isConnected)return;clearTimeout(busy);
  const run=()=>{if(!alive||!result.isConnected)return;result.replaceChildren();SHOW[r.tool]();};
  if(r.tool===1&&result.childElementCount)busy=setTimeout(run,160);else run();
 }
 const problem=o=>{say(result,o.error,'mat14error');};
 function facts(list){const d=el('dl','',result,'mat14facts');for(const [k,v] of list){el('dt',k,d);const n=el('dd','',d);for(const t of [v].flat())if(typeof t==='string')el('div',t,n);else n.append(t);}return d;}
 const tree=(...p)=>{const d=document.createElement('div');formula(d,...p);return d.firstChild;};
 function showPoint(){
  const o=R.point(r);if(o.error)return problem(o);const f=o.q.name,list=[];
  if(xField&&document.activeElement!==xField)xField.value=N(r.x,8).replace('−','-');
  list.push([f+'('+N(o.x)+')',Number.isNaN(o.y)?'nije definirano':o.exact&&/[^\d,−]/.test(I.plain(o.exact))?[tree(o.exact),'≈ '+N(o.y)]:N(o.y)]);
  if(o.d)list.push([f+"'(x)",tree(o.d)]);
  if(o.k!==undefined)list.push([f+"'("+N(o.x)+')',N(o.k)]);
  if(o.tangent)list.push(['Tangenta',tree('y = ',o.tangent)]);if(o.vertical)list.push(['Tangenta','x = '+N(o.x)+' (okomita)']);
  if(o.normal)list.push(['Normala',tree('y = ',o.normal)]);if(o.normalX)list.push(['Normala','x = '+N(o.x)+' (okomita)']);
  if(o.d)try{list.push([f+"''(x)",tree(I.derivative(o.q.raw,'x',2).raw)]);}catch(e){if(!(e instanceof I.MathError))throw e;}
  facts(list);if(o.note)say(result,o.note);
  say(result,'Dodirni graf ili povuci točku da promijeniš x. '+(o.rounded?'Koeficijenti tangente ili normale zaokruženi su na 6 znamenaka.':''));
 }
 function showStudy(){
  const o=R.tour(r);if(o.error)return problem(o);const f=o.q.name,pt=p=>'('+at(p.x,o.rough.has(p.x))+'; '+at(p.y,o.rough.has(p.x))+')',or=(l,t)=>l.length?l:t,spans=(l,s)=>l.filter(q=>q.s===s).map(q=>range(q.l,q.r)).join(', ');
  const breaks=o.breaks.filter(q=>q.kind!=='smooth'&&q.kind!=='wild').map(q=>'x = '+exactly(q.x)+': '+({pole:'okomita asimptota',hole:'rupa, limes je '+N(q.y),jump:'skok'+(q.left.v!==undefined&&q.right.v!==undefined?' s '+N(q.left.v)+' na '+N(q.right.v):''),edge:'rub područja definicije',point:'izdvojena točka'})[q.kind]+(q.defined?'':' (nije u domeni)'));
  // exact numbers of a rational function come with their text; l = 0 and k = 1 are not written
  const coef=t=>t.text==='1'?'':/[\/·]/.test(t.text)?'('+t.text+')':t.text,level=t=>(t.neg?'−':'')+t.text+(t.text.includes('/')?' ≈ '+N(t.v):'');
  const line=l=>{if(!l.kt)return '= '+(l.k?(l.k<0?'−':'')+slope(Math.abs(l.k))+'x'+(l.l?(l.l<0?' − ':' + ')+short(Math.abs(l.l)):''):exactly(l.l));
   const right=l.k?(l.kt.neg?'−':'')+coef(l.kt)+'x'+(l.lt.text==='0'?'':(l.lt.neg?' − ':' + ')+l.lt.text):level(l.lt);
   return (l.lt.approx||l.k&&l.kt.approx?'≈ ':'= ')+right;};
  const lines=o.lines.map(l=>l.x!==undefined?'x = '+exactly(l.x):'y '+line(l)+(l.side>0?' (desno)':' (lijevo)'));
  const rise=spans(o.monotone,1),fall=spans(o.monotone,-1),up=spans(o.bend,1),down=spans(o.bend,-1);
  for(const w of o.warnings)say(result,w,'mat14error');
  facts([['Prekidi i rubovi domene',or(breaks,'nema')],['Parnost',o.parity||'ni parna ni neparna'],['Nultočke',or([...o.zeros.map(x=>at(x,o.rough.has(x))),...o.zeroSpans.map(q=>'cijeli interval '+range(...q))],'nema')],
   ['Ekstremi',or(o.extrema.map(p=>(p.kind==='max'?'lokalni maksimum ':'lokalni minimum ')+pt(p)+(p.corner?', šiljak':'')),'nema')],['Raste',rise||'nigdje'],['Pada',fall||'nigdje'],
   ['Infleksije',or(o.inflections.map(pt),'nema')],['Konveksna (∪)',up||'nigdje'],['Konkavna (∩)',down||'nigdje'],['Asimptote',or(lines,'nije nađena')],[f+"'(x)",o.d1?tree(o.d1.raw||I.derivative(o.q.raw).raw):'preduga za prikaz']]);
  say(result,'Pretražen je samo prikazani dio osi x, od '+N(o.a,4)+' do '+N(o.b,4)+'. Pomakni ili uvećaj graf za drugi interval. Vrijednosti su izračunate brojčano, a razlomci, korijeni i π prepoznati iz njih.');
 }
 const tiny=e=>e<1e-12?'manja od 10⁻¹²':'najviše '+N(e,2);
 function showIntegral(){
  const o=R.integral(r);if(o.error)return problem(o);const f=o.q.name,list=[[o.g?'∫ ('+f+' − '+o.g.name+') dx':'∫ '+f+'(x) dx',[...(o.exact?[tree(o.exact)]:[]),'≈ '+N(o.v,9)]],['Procjena pogreške',tiny(o.err)],[o.g?'Površina između krivulja':'Površina do osi x',N(o.area,9)]];
  const w=Math.abs(o.b.v-o.a.v);if(w&&!o.g)list.push(['Srednja vrijednost',N(o.v/(o.b.v-o.a.v),9)]);
  list.push([o.g?'Primitivna funkcija razlike':'Primitivna funkcija F(x)',o.F?tree(o.F,' + C'):'pravila ovog studija ne daju elementarni oblik']);
  facts(list);say(result,'Zeleno je dio s pozitivnim, crveno s negativnim doprinosom. Vrijednost je izračunata numerički (Gauss-Kronrod)'+(o.exact?', a točni oblik iz primitivne funkcije slaže se s njom.':'.'));
 }
 function showTaylor(){
  const o=R.taylor(r);if(o.error)return problem(o);const x=r.x,p=A.bind(o.raw).f,f=A.bind(o.q.raw,R.values(r)).value,at=o.x0.v+1;
  formula(result,'T(x) = ',o.raw);facts([['Koeficijenti',o.exact?'točni':'zaokruženi na 6 znamenaka'],['Odstupanje u x = '+N(at),Number.isNaN(f(at))?'funkcija ondje nije definirana':N(Math.abs(f(at)-p(at)),3)],['Odstupanje u x = '+N(x),Number.isNaN(f(x))?'funkcija ondje nije definirana':N(Math.abs(f(x)-p(x)),3)]]);
  say(result,'Crtkana krivulja je polinom. Odstupanje je |'+o.q.name+'(x) − T(x)| u jednoj točki, ne ocjena ostatka na intervalu.');
 }
 function showLimit(){
  const o=R.limits(r);if(o.error)return problem(o);const n=o.q.name;
  if(o.one)facts([['lim '+n+'(x), x → '+(o.at>0?'+∞':'−∞'),limitText(o.one)]]);
  else facts([['Slijeva',limitText(o.left)],['Zdesna',limitText(o.right)],['Limes',o.both?limitText(o.both):o.left.unknown||o.right.unknown?'ne mogu pouzdano odrediti':'ne postoji'],[n+'('+N(o.at)+')',Number.isNaN(o.y)?'nije definirano':N(o.y)]]);
  say(result,'Brojčana procjena iz vrijednosti sve bližih točki, nije dokaz. Kad se vrijednosti ne smiruju, studio to napiše umjesto broja.');
 }
 function showCross(){
  const o=R.crossings(r);if(o.error)return problem(o);
  const found=[...o.points.map(p=>'('+at(p.x,p.rough)+'; '+at(p.y,p.rough)+')'),...o.spans.map(q=>'poklapaju se na '+range(...q))];
  for(const w of o.warnings)say(result,w,'mat14error');
  facts([[o.q.name+'(x) = '+o.g.name+'(x)',found.length?found:'nema sjecišta u prikazu']]);
  say(result,'Traži se samo u prikazanom dijelu osi x, od '+N(r.view[0],4)+' do '+N(r.view[1],4)+'.');
 }
 function showTable(){
  const o=R.table(r);if(o.error)return problem(o);
  const box=el('div','',result,'mat14scroll');box.tabIndex=0;box.setAttribute('role','group');box.setAttribute('aria-label','Tablica vrijednosti');
  const t=el('table','',box),h=el('tr','',el('thead','',t));for(const c of ['x',...o.list.map(q=>q.name+'(x)')])el('th',c,h).scope='col';
  const b=el('tbody','',t);for(const q of o.rows){const l=el('tr','',b);q.forEach((v,i)=>{const c=el(i?'td':'th',Number.isNaN(v)?'nije def.':N(v),l);if(!i)c.scope='row';});}
 }
 // ---------- matrices ----------
 function resize(k,rows,cols){m[k]=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>m[k][i]?.[j]??'0'));if(k==='A')m.b=Array.from({length:rows},(_,i)=>m.b[i]??'0');m.step=0;}
 function cells(name,k,extra=false){
  const g=el('div','',panel,'mat14matrix'),head=el('div','',g,'mat14head'),sizes=['1','2','3','4','5'];el('strong',name,head);
  select('Redaka',sizes,m[k].length-1,v=>{resize(k,v+1,m[k][0].length);save('Veličina matrice');build();},head).setAttribute('aria-label','Broj redaka matrice '+name);
  select('Stupaca',sizes,m[k][0].length-1,v=>{resize(k,m[k].length,v+1);save('Veličina matrice');build();},head).setAttribute('aria-label','Broj stupaca matrice '+name);
  const t=el('div','',g,'mat14cells');t.style.setProperty('--cols',m[k][0].length+(extra?1:0));
  const set=()=>{m.step=0;steps();paint();};
  m[k].forEach((q,i)=>{q.forEach((v,j)=>input(t,name+', redak '+(i+1)+', stupac '+(j+1),v,30,x=>{q[j]=x;set();},'Matrica '+name));if(extra)input(t,'b, redak '+(i+1),m.b[i],30,x=>{m.b[i]=x;set();},'Vektor b').className='mat14b';});
 }
 let list=null;
 function steps(){
  if(!list||!list.isConnected)return;list.replaceChildren();
  const o=R.compute(m);if(o.error){say(list,o.error,'mat14error');return;}
  if(o.eq){formula(list,...o.eq.map(q=>typeof q==='string'?q+' ':q));}
  for(const t of o.lines||[])say(list,t,'mat14lead');
  const out=o.eq?o.eq.at(-1):o.result;if(o.result)formula(list,ml({sup:[{sym:'A'},{num:'−1'}]}),' = ',o.result);
  const bar=el('div','',list,'f10row');
  if(out&&out.length<=5&&out[0].length<=5&&out.flat().every(q=>M.text(q).length<=26))action(bar,'Rezultat u A',()=>{m.A=out.map(q=>q.map(c=>M.text(c).replace('−','-')));m.b=m.A.map((_,i)=>m.b[i]??'0');m.step=0;save('Rezultat u matrici A');build();});
  if(!o.steps)return;
  const last=o.steps.length-1;m.step=Math.min(m.step,last);
  if(!last){say(list,'Matrica je već u traženom obliku, pa koraka nema.');return;}
  const go=v=>{m.step=v;save('Korak '+v);steps();};
  action(bar,'Prethodni korak',()=>go(m.step-1)).disabled=!m.step;action(bar,'Sljedeći korak',()=>go(m.step+1)).disabled=m.step===last;
  const ol=el('div','',list,'mat14steps');ol.setAttribute('role','group');ol.setAttribute('aria-label','Koraci eliminacije');
  o.steps.forEach((q,i)=>{const b=btn(i+'. '+q.text,()=>go(i),'',ol);b.setAttribute('aria-pressed',String(i===m.step));});
 }
 function buildMatrices(){
  select('Račun',R.OPS,m.op,v=>{m.op=v;m.step=0;save(R.OPS[v]);build();});
  cells('A','A',m.op===10);if(m.op<3)cells('B','B');
  const g=el('div','',panel,'mat14fields');
  if(m.op===3)labelled(g,'k',m.k,v=>{m.k=v;steps();paint();},30);
  if(m.op===5)select('n',Array.from({length:10},(_,i)=>String(i)),m.n,v=>{m.n=v;save('Potencija');build();},g);
  if(m.op<3)action(g,'Zamijeni A i B',()=>{[m.A,m.B]=[m.B,m.A];m.b=m.A.map((_,i)=>m.b[i]??'0');m.step=0;save('Zamjena matrica');build();});
  list=el('div','',panel,'mat14result');steps();
  say(panel,(m.op===10?'Zadnji stupac je vektor b. ':'')+'Upiši cijeli broj, razlomak (3/4) ili decimalni broj (0,75). Računa se točnim razlomcima, bez zaokruživanja.','mat14hint');
 }
 // ---------- frame ----------
 function build(){
  cancelAnimationFrame(spin);spin=0;R.syncParameters(r);panel.replaceChildren();panel.classList.add('mat14');field=result=list=null;
  const tabs=el('div','',panel,'mat14tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Dio studija');
  ['Graf','Matrice i sustavi','Moj postupak'].forEach((t,i)=>btn(t,()=>{if(r.tab===i)return;if(i===2)r.steps??=R.working();r.tab=i;save(t);bar();build();},'',tabs).setAttribute('aria-pressed',String(r.tab===i)));
  stopSteps?.();stopSteps=null;
  if(r.tab===2)buildSteps();else if(r.tab)buildMatrices();else buildGraph();
  refresh();
 }
 // the student's own working, checked line by line (group `koraci`)
 let stopSteps=null;
 function buildSteps(){
  const wait=say(panel,'Učitavam…');
  Ucitavanje.treba('koraci').then(()=>{if(!alive||r.tab!==2||!wait.isConnected)return;wait.remove();stopSteps=Postupak14.mount({r,panel,input,labelled,say,select,action,save:l=>{if(r.steps.task.trim()||r.steps.lines.some(q=>q.trim()))ui.rename?.('Moj postupak');save(l);},formula,keys:keyRow,report});},()=>{wait.textContent='Provjera postupka nije učitana. Otvori ovaj dio ponovno.';});
 }
 function zoom(k,x=300,y=180){
  const [a,b,c,d]=r.view,u=a+(b-a)*x/600,v=d-(d-c)*y/360,w=[u-(u-a)*k,u+(b-u)*k,v-(v-c)*k,v+(d-v)*k];
  if(!R.validView(w)||w[1]-w[0]>1e7||w[1]-w[0]<1e-5)return;r.view=w;
 }
 function exportPng(){canvas10('math',s,2400).toBlob(b=>{if(b)download(b,['Graf','Matrica','Postupak'][r.tab]+'.png');});}
 const tex=()=>R.latex(r);
 function bar(){
  tools.replaceChildren();canvas.style.cursor=r.tab?'':mode?'crosshair':'grab';canvas.style.touchAction=r.tab?'':'none';
  if(!r.tab){
   select('Prst i miš',['Pomiču graf','Pišu po grafu'],mode,v=>{mode=v;bar();},tools);
   if(mode){select('Tinta',['Bijela','Zlatna','Zelena','Koraljna'],ink,v=>ink=v,tools);action(tools,'Ukloni potez',()=>{if(r.ink.pop())save('Uklonjen potez');});}
   const z=(t,k,name)=>{const b=action(tools,t,()=>{zoom(k);settle();save(name);});b.setAttribute('aria-label',name);};
   z('+',.7,'Uvećaj');z('−',1/.7,'Umanji');
   action(tools,'Vrati prikaz',()=>{r.view=[...R.HOME];save('Vraćen prikaz');build();});
  }
  action(tools,'Izvezi PNG',exportPng);
  if(r.tab===2)return;
  action(tools,'Kopiraj LaTeX',()=>{const t=tex().join('\n');if(!t)return report('Nema ispravnog izraza za kopiranje.');navigator.clipboard?.writeText(t).then(()=>report('LaTeX kopiran.',true),()=>report(t));if(!navigator.clipboard)report(t);});
  action(tools,'Spremi .tex',()=>{const t=tex();if(!t.length)return report('Nema ispravnog izraza za spremanje.');download(new Blob([t.map(q=>'\\[\n  '+q+'\n\\]\n').join('')],{type:'application/x-tex'}),r.tab?'Matrica.tex':'Graf.tex');});
 }
 function settle(){R.setMoving(false);show();paint();}
 // ---------- hands on the graph: one finger moves the graph or the point, two fingers zoom, the pen or the writing mode writes ----------
 const down=new Map();let act=null,start=null,mark=null,moved=false,from=null;
 const unmark=()=>{const i=r.ink.indexOf(mark);if(i>=0)r.ink.splice(i,1);mark=null;};
 const world=([x,y])=>[r.view[0]+(r.view[1]-r.view[0])*x/600,r.view[3]-(r.view[3]-r.view[2])*y/360];
 const setX=x=>{const w=(r.view[1]-r.view[0])/600,step=10**Math.floor(Math.log10(w*4));r.x=+(Math.round(x/step)*step).toPrecision(12);};
 const nearPoint=p=>{if(r.tool)return false;const o=R.point(r);if(o.error||Number.isNaN(o.y))return false;const [a,b,c,d]=r.view,x=(o.x-a)/(b-a)*600,y=360-(o.y-c)/(d-c)*360,k=600/Math.max(1,canvas.clientWidth);return Math.hypot(p[0]-x,p[1]-y)<24*k;};
 function pinch(){const [p,q]=[...down.values()];return {d:Math.max(8,Math.hypot(p[0]-q[0],p[1]-q[1])),c:[(p[0]+q[0])/2,(p[1]+q[1])/2],view:[...r.view]};}
 canvas.onpointerdown=e=>{
  if(r.tab||e.button!==0)return;
  const role=Ink.input.role(e);if(role==='ignore'||down.size>1)return;
  // The last finger of a finished zoom does not start another one with the pen.
  if(e.pointerType==='pen'&&act==='pinch'){act=null;down.clear();settle();later('Pomak prikaza');}
  e.preventDefault();const p=point(e);down.set(e.pointerId,p);try{canvas.setPointerCapture(e.pointerId);}catch{/* the pointer is already gone */}
  const first=down.size===1;if(first)from={view:[...r.view],x:r.x};
  const give=pen=>{
   if(pen&&act==='pinch'&&moved){Ink.input.hold(e,give);return;} // two fingers that really moved are a zoom, not a palm
   const was=act;act=null;down.clear();if(was)R.setMoving(false);
   if(pen){unmark();if(was)r.view=from.view;if(was==='point'){r.x=from.x;show();}paint();}
   mark=null;canvas.style.cursor=mode?'crosshair':'grab';
  };
  Ink.input.hold(e,give);
  if(!first){unmark();moved=false;act='pinch';start=pinch();R.setMoving(true);return;}
  moved=false;start={p,view:[...r.view]};
  if(mode&&role==='navigate')report('Uz olovku prst pomiče graf, a ne piše.',true);
  if(e.pointerType==='pen'||mode&&role==='draw'){
   if(r.ink.length>=300){report('Na grafu je 300 poteza. Ukloni neki za nastavak.');act=null;return;}
   act='ink';r.ink.push(mark={color:ink,pts:[world(p)]});paint();
  }else{act=nearPoint(p)?'point':'pan';if(act==='pan')canvas.style.cursor='grabbing';}
 };
 canvas.onpointermove=e=>{
  if(!down.has(e.pointerId))return;const p=point(e);down.set(e.pointerId,p);
  if(act==='pinch'){
   if(down.size<2)return;const n=pinch();if(Math.max(Math.abs(n.d-start.d),Math.hypot(n.c[0]-start.c[0],n.c[1]-start.c[1]))>12)moved=true;r.view=[...start.view];const k=start.d/n.d;zoom(k,...start.c);const v=[...r.view],dx=(n.c[0]-start.c[0])/600*(v[1]-v[0]),dy=(n.c[1]-start.c[1])/360*(v[3]-v[2]),w=[v[0]-dx,v[1]-dx,v[2]+dy,v[3]+dy];
   if(R.validView(w))r.view=w;paint();return;
  }
  if(Math.hypot(p[0]-start.p[0],p[1]-start.p[1])>4)moved=true;
  if(act==='ink'){const q=mark.pts,a=world(p),l=q.at(-1),u=(r.view[1]-r.view[0])/600;if(q.length<4000&&Math.hypot(a[0]-l[0],(a[1]-l[1]))>u*.7)q.push(a.map(v=>+v.toPrecision(8)));paint();}
  if(act==='point'){setX(world(p)[0]);show();paint();}
  if(act==='pan'&&moved){const v=start.view,dx=(p[0]-start.p[0])/600*(v[1]-v[0]),dy=(p[1]-start.p[1])/360*(v[3]-v[2]),w=[v[0]-dx,v[1]-dx,v[2]+dy,v[3]+dy];if(R.validView(w)){r.view=w;R.setMoving(true);paint();}}
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(!down.delete(e.pointerId))return;
  if(act==='pinch'){if(down.size)return;act=null;settle();later('Pomak prikaza');return;}
  const was=act;act=null;canvas.style.cursor=mode?'crosshair':'grab';
  if(was==='ink'){mark=null;save('Rukopis');}
  if(was==='point')save('Odabran x');
  if(was==='pan'){if(moved){settle();later('Pomak prikaza');}else if(r.tool===0&&e.type==='pointerup'){setX(world(start.p)[0]);show();save('Odabran x');}}
 };
 let still=0;
 const wheel=e=>{if(r.tab)return;e.preventDefault();R.setMoving(true);zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.004),...point(e));paint();clearTimeout(still);still=setTimeout(()=>{if(alive){settle();later('Pomak prikaza');}},180);};
 canvas.addEventListener('wheel',wheel,{passive:false});
 bar();build();
 return ()=>{alive=false;stopSteps?.();R.setMoving(false);clearTimeout(timer);clearTimeout(busy);clearTimeout(still);cancelAnimationFrame(frame);cancelAnimationFrame(spin);canvas.removeEventListener('wheel',wheel);panel.classList.remove('mat14');};
}
return {mount,ml,EXAMPLES};
})();
if(typeof module!=='undefined')module.exports=Matematika14;
