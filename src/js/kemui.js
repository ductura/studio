'use strict';
// Kemija: studio "chem" (state, examples, pointer tools, panels, exports). Everything a pointer can do is also available through the panel,
// so the studio works with a keyboard alone. This studio draws and computes textbook quantities; it gives no procedures.
(()=>{
const F=KemFormula,S=KemStruktura,O=KemOtopina,P=KemPlatno,{fmt,fixed,plain}=F;
const fin=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),str=(x,n)=>typeof x==='string'&&x.length<=n;
const SHOWS=['Struktura','Jednadžba','Otopine','Titracija'],LABELS=['Samo kostur','Krajnje skupine (CH₃)','Svi atomi'];
// Molecules as "element[+−] x y,…|a b [order] [1 wedge, 2 dashed],…"; coordinates come from RDKit and the clean-up of kemstruktura.js.
const MOLECULES=[
 ['Acetilsalicilna kiselina',' -2.66 -.31, -1.8 .19,O -1.8 1.19,O -.93 -.31, -.07 .19, -.07 1.19, .8 1.69, 1.67 1.19, 1.67 .19, .8 -.31, .8 -1.31,O -.07 -1.81,O 1.67 -1.81|0 1,1 2 2,1 3,3 4,4 5 2,5 6,6 7 2,7 8,8 9 2,9 10,10 11 2,10 12,9 4'],
 ['Etanol',' .87 .17, 0 -.33,O -.87 .17|0 1,1 2'],
 ['Octena kiselina',' -.87 .5, 0 0,O 0 -1,O .87 .5|0 1,1 2 2,1 3'],
 ['Paracetamol',' -2.68 .91, -1.81 .41,O -1.81 -.59,N -.94 .91, -.08 .41, .79 .91, 1.65 .41, 1.65 -.59,O 2.52 -1.09, .79 -1.09, -.08 -.59|0 1,1 2 2,1 3,3 4,4 5,5 6 2,6 7,7 8,7 9 2,9 10,10 4 2'],
 ['Kofein',' -1.8 1.62,N -1.49 .67, -2.07 -.14,N -1.48 -.94, -.53 -.63, -.53 .37, .33 .88,O .32 1.88,N 1.2 .38, 1.21 -.62,O 2.07 -1.11,N .34 -1.12, .35 -2.12, 2.06 .89|0 1,1 2,2 3 2,3 4,4 5 2,5 6,6 7 2,6 8,8 9,9 10 2,9 11,11 12,8 13,5 1,11 4'],
 ['L-alanin',' -.43 -1.25, -.43 -.25,N -1.3 .25, .43 .25,O 1.3 -.25,O .43 1.25|1 0 1 1,1 2,1 3,3 4 2,3 5'],
 ['Glicin, zwitterion',' -.52 .5,N+ -1.39 0, .35 0,O .35 -1,O- 1.21 .5|0 1,0 2,2 3 2,2 4'],
 ['Limunska kiselina','O -.18 -2.29, .31 -1.43,O 1.31 -1.42, -.19 -.56, .31 .3,O 1.18 -.2, -.55 .8, -1.42 .31,O -1.42 -.69,O -2.29 .81, .81 1.17,O .31 2.04,O 1.81 1.17|0 1,1 2 2,1 3,3 4,4 5,4 6,6 7,7 8 2,7 9,4 10,10 11 2,10 12'],
 ['L-askorbinska kiselina','O -2.84 .51, -1.97 .02, -1.11 .54,O -1.12 1.54, -.23 .05,O -.12 -.95, .86 -1.14,O 1.28 -2.05, 1.35 -.27,O 2.35 -.15, .67 .46,O .87 1.45|0 1,1 2,2 3 1 1,2 4,4 5 1 1,5 6,6 7 2,6 8,8 9,8 10 2,10 11,10 4'],
 ['β-D-glukopiranoza','O -2.53 .38, -1.66 .88, -.79 .38,O -.79 -.62, .07 -1.12,O .07 -2.12, .94 -.62,O 1.8 -1.12, .94 .38,O 1.8 .88, .07 .88,O .07 1.88|0 1,2 1 1 1,2 3,3 4,4 5 1 1,4 6,6 7 1 2,6 8,8 9 1 1,8 10,10 11 1 2,10 2'],
 ['trans-but-2-en',' 1.3 -.25, .43 .25, -.43 -.25, -1.3 .25|0 1,1 2 2,2 3'],
 ['Kolesterol',' 1.94 1.28, 2.12 .3, 3.06 -.04, 3.83 .61, 4.77 .27, 5.53 .92, 6.47 .58, 5.35 1.9, 1.36 -.35, 1.43 -1.34, .51 -1.72, -.14 -.96, .39 -.11, -.09 .77, -1.09 .8, -1.61 -.05, -1.14 -.93, -1.66 -1.78, -2.66 -1.75, -3.14 -.87, -2.61 -.02, -3.09 .86, -4.09 .89, -4.61 .03, -4.14 -.85,O -5.61 .06, -2.09 .83, 1 .68|1 0 1 1,1 2,2 3,3 4,4 5,5 6,5 7,1 8,8 9 1 2,9 10,11 10 1 2,11 12,12 13,13 14,15 14 1 2,15 16,16 17 1 1,17 18,18 19 2,19 20,20 21,21 22,22 23,23 24,23 25 1 2,20 26 1 2,12 27 1 2,12 8,16 11,20 15,24 19'],
];
function unpack(t){
 const [a,b]=t.split('|');
 return {atoms:a.split(',').map(q=>{const [e,x,y]=q.split(' ');return S.atom(+x,+y,e.replace(/[+-]/,'')||'C',/\+/.test(e)?1:/-/.test(e)?-1:0);}),bonds:b.split(',').map(q=>{const [i,j,o=1,s=0]=q.split(' ').map(Number);return S.bond(i,j,o,s);})};
}
const given=(u=0,v=1,c=.1)=>({u,v,c}),EQUATIONS=[
 ['Taloženje barijeva sulfata',{text:'BaCl2 + Na2SO4 -> BaSO4 + NaCl',given:[given(1,2.5),given(1,2)],p:0,m:2.6}],
 ['Izgaranje propana',{text:'C3H8 + O2 -> CO2 + H2O',given:[given(1,10)]}],
 ['Permanganat i željezo(II)',{text:'MnO4^- + Fe^2+ + H^+ -> Mn^2+ + Fe^3+ + H2O'}],
 ['Dikromat i jodid',{text:'Cr2O7^2- + I^- + H^+ -> Cr^3+ + I2 + H2O'}],
 ['Permanganat i vodikov peroksid (polureakcije)',{mode:1,a:'MnO4^- -> Mn^2+',b:'H2O2 -> O2'}],
 ['Permanganat i sulfit u lužnatom (polureakcije)',{mode:1,a:'MnO4^- -> MnO2',b:'SO3^2- -> SO4^2-',base:true}],
 ['Fotosinteza',{text:'CO2 + H2O -> C6H12O6 + O2'}],
];
const equation=(o={})=>({mode:0,text:'',a:'',b:'',base:false,given:[],p:0,m:0,...structuredClone(o)});
const TITRATIONS=['Jaka kiselina s jakom bazom','Slaba kiselina s jakom bazom','Jaka baza s jakom kiselinom','Slaba baza s jakom kiselinom'];
function build(o={}){const mol=o.mol||unpack(MOLECULES[0][1]);return {show:0,light:false,labels:1,view:P.fit(mol),mol,eq:equation(EQUATIONS[0][1]),lab:{k:0,vals:{},ind:6,t:{t:1,pk:[4.756],c:.1,V:25,ct:.1}},...o};}
// The first step carries its name like every later one.
const initial=()=>build({title:MOLECULES[0][0]});
const calcOf=id=>O.CALCS.find(c=>c.id===id);
const defaults=c=>Object.fromEntries(c.fields.map(f=>[f[0],f[3]==='preset'?1:f[2]]));
const okVal=(f,x)=>f[3]==='t'?str(x,120):Array.isArray(f[3])?int(x,0,f[3].length-1):f[3]==='preset'?int(x,0,30):fin(x,f[3],f[4]);
function valid(s){
 const v=s?.view,e=s?.eq,l=s?.lab;
 return (s.title===undefined||str(s.title,80))&&!!v&&fin(v.x,-2e3,2e3)&&fin(v.y,-2e3,2e3)&&fin(v.k,4,200)&&int(s.show,0,3)&&typeof s.light==='boolean'&&int(s.labels,0,2)&&S.valid(s.mol)&&
  !!e&&int(e.mode,0,1)&&str(e.text,600)&&str(e.a,300)&&str(e.b,300)&&typeof e.base==='boolean'&&int(e.p,0,15)&&fin(e.m,0,1e9)&&Array.isArray(e.given)&&e.given.length<=16&&e.given.every(g=>g&&int(g.u,0,5)&&fin(g.v,0,1e9)&&fin(g.c,0,1e3))&&
  !!l&&int(l.k,0,O.CALCS.length-1)&&int(l.ind,0,O.INDICATORS.length)&&O.okTitration(l.t)&&!!l.vals&&typeof l.vals==='object'&&!Array.isArray(l.vals)&&Object.entries(l.vals).every(([id,q])=>{const c=calcOf(id);return !!c&&!!q&&typeof q==='object'&&Object.keys(q).length===c.fields.length&&c.fields.every(f=>okVal(f,q[f[0]]));});
}
// ---- results ---- kept for the last inputs only, because the canvas asks for them on every repaint
const memory=new Map();
function once(kind,input,fn){const key=JSON.stringify(input),old=memory.get(kind);if(old?.key===key)return old.v;const v=fn();memory.set(kind,{key,v});return v;}
const solved=s=>once('eq',[s.eq.mode,s.eq.text,s.eq.a,s.eq.b,s.eq.base],()=>s.eq.mode?F.redox(s.eq.a,s.eq.b,s.eq.base):F.balance(s.eq.text));
function amounts(s){const eq=solved(s);if(!eq.ok||!s.eq.given.some(g=>g.u))return null;return once('am',[eq.rich,s.eq.given,s.eq.p,s.eq.m],()=>F.amounts(eq,s.eq.given,s.eq.m>0?{p:Math.min(s.eq.p,eq.right.length-1),m:s.eq.m}:null));}
function lab(s){const c=O.CALCS[s.lab.k],v={...defaults(c),...s.lab.vals[c.id]};return once('lab',[c.id,v],()=>{try{return {c,v,r:c.run(v)};}catch(e){return {c,v,error:e.message};}});}
const curve=s=>once('t',s.lab.t,()=>O.titrate(s.lab.t));
const views=new WeakMap();
function paint(c,s){
 const q=P.theme(s),v=views.get(s)||{};c.fillStyle=q.bg;c.fillRect(0,0,600,360);
 if(s.show===0)P.paintStructure(c,s,v,q);else if(s.show===1)P.paintReaction(c,s,q,solved(s),amounts(s));
 else if(s.show===2){const l=lab(s);P.paintLab(c,s,q,l.c,l.r,l.error);}else P.paintTitration(c,s,q,s.lab.t,curve(s),v);
}
// Text of the picture for a screen reader and for the notebook: {title, head, rows}
function describe(s){
 if(s.show===0){
  if(!s.mol.atoms.length)return {title:'Strukturna formula: prazna ploča.',head:[],rows:[]};
  return {title:'Strukturna formula '+plain(S.formula(s.mol))+', '+massText(s.mol),head:['Atom','Vodikovi atomi','Vezan s'],rows:s.mol.atoms.map((_,i)=>[atomName(s.mol,i),String(S.state(s.mol,i).h),S.around(s.mol,i).map(({j,b})=>atomName(s.mol,j)+['','',' (dvostruka)',' (trostruka)'][b.o]).join(', ')||'ničim'])};
 }
 if(s.show===1){const e=solved(s);if(!e.ok)return {title:'Jednadžba nije izjednačena. '+e.error,head:[],rows:[]};return {title:'Izjednačena jednadžba: '+plain(e.rich),head:['','lijevo','desno'],rows:e.check.map(r=>r.map(String))};}
 if(s.show===2){const l=lab(s);return {title:l.c.name+(l.error?': '+l.error:''),head:['Veličina','Vrijednost'],rows:l.error?[]:l.r.out.map(r=>r.map(plain))};}
 const r=curve(s);return {title:TITRATIONS[s.lab.t.t]+', krivulja titracije',head:['Točka','V / mL','pH'],rows:[['početak','0',fixed(r.p0)],...r.points.map((p,i)=>[(i+1)+'. točka ekvivalencije',plain(fmt(p.v)),fixed(p.pH)])]};
}
const atomName=(m,i)=>m.atoms[i].e+(i+1),massText=m=>{try{return 'M = '+fixed(F.molar(S.total(m).counts))+' g/mol';}catch(e){return e.message;}};
function example(){const m=MOLECULES[1],a=unpack(MOLECULES[0][1]);return [build({mol:unpack(m[1])}),build({mol:a}),build({show:3})];}
const csvLine=r=>r.map(x=>{const t=plain(x).replace(/−/g,'-');return /[;"\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;}).join(';');
function csv(s){
 let rows;
 if(s.show===3){const r=curve(s),t=s.lab.t,n=60;rows=[['V / mL','pH'],...Array.from({length:n+1},(_,i)=>{const v=r.Vmax*i/n;return [v.toFixed(3).replace('.',','),O.pHat(t,v).toFixed(3).replace('.',',')];}),[],...r.points.map((p,i)=>[(i+1)+'. točka ekvivalencije: V = '+fmt(p.v)+' mL',fixed(p.pH)])];}
 else if(s.show===1){const e=solved(s),a=amounts(s);if(!e.ok)return null;rows=[[e.rich],[],...(a?.ok?[['Tvar','n0 / mol','promjena / mol','n / mol','m / g'],...a.rows.map(r=>[r.q.rich,r.start===null?'suvišak':fmt(r.start),fmt(r.change),r.end===null?'suvišak':fmt(r.end),r.end===null||r.M===null?'':fmt(r.end*r.M)])]:[['','lijevo','desno'],...e.check.map(r=>r.map(String))])];}
 else if(s.show===2){const l=lab(s);if(l.error)return null;rows=[[l.c.name],...l.r.out];}
 else return null;
 return '\ufeff'+rows.map(csvLine).join('\r\n')+'\r\n';
}
// Names that come from the studio; a name the student typed is kept.
const EMPTY='Nova molekula',plainName=n=>n.replace(/ \(\d+\)$/,''),ours=n=>[EMPTY,Studiji.get('chem').start,Studiji.get('chem').sample,...MOLECULES.map(m=>m[0]),...EQUATIONS.map(m=>m[0])].includes(plainName(n));
const TOOLS=['Atom','Veza','Prsten','Skupina','Naboj +','Naboj −','Odaberi','Obriši'],ELEMENTS=['C','N','O','S','P','F','Cl','Br','I','H'],BONDS=[['Jednostruka',1,0],['Dvostruka',2,0],['Trostruka',3,0],['Klin naprijed',1,1],['Klin natrag',1,2]];
const HINTS=['Dodirni praznu ploču ili atom. Povuci iz atoma za novu vezu s tim elementom.','Povuci iz atoma ili ga dodirni za novu vezu. Dodir na vezu mijenja njezin red.','Dodirni praznu ploču, atom ili vezu. Na vezi se prsteni spajaju.','Dodirni atom na koji ide skupina.','Dodirni atom za pozitivniji naboj.','Dodirni atom za negativniji naboj.','Dodirni atom ili vezu. Povuci atom da ga pomakneš, praznu ploču da pomakneš prikaz.','Dodirni atom ili vezu koju želiš ukloniti.'];
// The chosen tool outlives an undo, which mounts the studio again.
// `given` is the name the studio last gave the note `id`: only that name is ever replaced, so a typed one stays.
const memo={tool:1,el:'C',bond:0,ring:0,group:0,snap:true,id:null,given:'',panel:null};
// The name that belongs to a step: the one saved with it, otherwise the one that follows from the molecule alone.
const nameOf=s=>{if(s.title)return s.title;if(!s.mol.atoms.length)return EMPTY;const j=JSON.stringify(s.mol);return MOLECULES.find(m=>JSON.stringify(unpack(m[1]))===j)?.[0]||EMPTY;};
function mount({state:s,canvas,panel,tools,point,commit,paint:repaint,report}){
 const v={sel:null,ghost:null,refused:new Map()};views.set(s,v);let current=true;
 // A field that is being edited is saved before the button acts; Safari leaves the focus in it. `keep` is for keys that write into the field.
 const settle=()=>{const f=document.activeElement;if(f?.matches?.('input:not([type=file],[type=checkbox],[type=range])')&&panel.contains(f))f.blur();};
 const button=(parent,name,fn,on,keep)=>{const b=btn(name,()=>{if(!keep)settle();fn();},'sigBtn10',parent);if(on!==undefined)b.setAttribute('aria-pressed',String(on));return b;};
 const line=(parent,cls='sigRow10')=>el('div','',parent,cls),rich=(t,parent)=>{for(const r of F.runs(t))r.k?el(r.k<0?'sub':'sup',r.t,parent):parent.append(r.t);return parent;};
 const say=(t,parent,tag='p',cls='')=>rich(t,el(tag,'',parent,cls));
 // The name the studio gave goes into the step with the molecule, so undo and redo bring both back. A typed name is left alone.
 const save=label=>{v.ghost=null;s.title=given()?memo.given:'';const ok=commit(label);refresh();return ok;};
 const given=()=>doc!==sample&&memo.id===doc.id&&plainName(doc.name)===memo.given;
 function rename(name){if(!given())return;memo.given=name;if(plainName(doc.name)===name)return;doc.name=uniqueTitle(name);const t=document.querySelector('.proName10 strong');if(t)t.textContent=doc.name;}
 // A new visit starts from the step on screen; a remount after undo or redo gives the name of the restored step.
 if(memo.panel!==panel){memo.panel=panel;memo.id=doc.id;const n=plainName(doc.name);
  // An empty saved name means the student typed one. An old record has none at all, so a studio name on it is the studio's.
  memo.given=s.title??(ours(doc.name)?n:'');}
 else rename(nameOf(s));
 // The molecule is changed on a copy and taken over only when the result is valid.
 // `name` is given to the note before the step is saved, and only when the change is accepted.
 function change(label,fn,name){
  const m=structuredClone(s.mol);if(fn(m)===false)return false;
  if(!S.valid(m)){report('Ta promjena nije moguća (najviše '+S.LIMIT.atoms+' atoma).');refresh();repaint();return false;}
  if(name)rename(name);s.mol=m;if(v.sel&&!m[v.sel[0]==='atom'?'atoms':'bonds'][v.sel[1]])v.sel=null;
  if(m.atoms.some(a=>{const [x,y]=P.toCanvas(s.view,a.x,a.y);return x<12||x>588||y<12||y>P.FLOOR-10;}))s.view=P.fit(m);
  const bad=S.problems(m)[0];report(bad?.text||'');return save(label);
 }
 function number(parent,title,val,min,max,fn){
  // A text field: a number field drops the decimal comma in a browser with an English interface and reads "0,5" as 5.
  const l=el('label',title,parent,'sigValue10'),f=el('input','',l),shown=()=>String(val).replace('.',',');f.type='text';f.inputMode=min<0?'text':'decimal';f.autocomplete='off';f.value=shown();f.setAttribute('aria-label',title);f.dataset.broj='';
  // The text that was last taken or refused.
  let done=f.value;const read=()=>{const t=f.value.trim().replace(/−/g,'-').replace(',','.');return /^-?(\d+(\.\d*)?|\.\d+)(e-?\d+)?$/i.test(t)?Number(t):NaN;};
  f.onkeydown=e=>{if(e.key==='Enter')f.blur();};
  // A refused number stays in its field with the reason under it until that field gets a good one.
  const key=s.show+':'+s.lab.k+':'+title;let note=null;
  const mark=why=>{note?.remove();f.setAttribute('aria-invalid','true');note=document.createElement('div');note.className='stkBad';note.setAttribute('role','alert');el('p',why,note);l.after(note);};
  const refuse=why=>{v.refused.set(key,{text:f.value,why,val});mark(why);note.scrollIntoView({block:'nearest'});};
  const kept=v.refused.get(key);if(kept?.val===val){f.value=kept.text;mark(kept.why);}else v.refused.delete(key);
  f.onchange=()=>{done=f.value;const x=read();
   // "1.000" is a thousand for some and one for others (the studio itself prints ten thousand as "10.000").
   if(/^-?[1-9]\d{0,2}\.\d{3}$/.test(f.value.trim())){const typed=f.value.trim();refuse('„'+typed+'” nije jasan broj. Upiši '+typed.replace('.',',')+' ili '+typed.replace('.','')+'.');return;}
   if(!fin(x,min,max)){refuse((Number.isNaN(x)?'„'+f.value+'” nije broj. Upiši npr. 0,5. ':'')+'Dopušteno je od '+plain(fmt(min))+' do '+plain(fmt(max))+'.');return;}v.refused.delete(key);note?.remove();f.removeAttribute('aria-invalid');report('');fn(x);};
  // While the screen stays (a hidden tab), a half-typed number is left in its field.
  f.settle=final=>{if(f.value===done)return;if(!final&&(!fin(read(),min,max)||/[.,eE-]$/.test(f.value.trim())))return;f.onchange();};
  return f;
 }
 function select(parent,title,options,value,fn){const l=el('label',title,parent,'f10field'),q=el('select','',l);options.forEach((t,i)=>{const o=el('option',t,q);o.value=i;});q.value=value;q.setAttribute('aria-label',title);q.onchange=()=>fn(+q.value);return q;}
 let caret=null;
 function field(parent,title,val,fn){
  const l=el('label',title,parent,'f10field'),f=el('input','',l);f.type='text';f.value=val;f.maxLength=600;f.autocapitalize='off';f.autocomplete='off';f.spellcheck=false;f.setAttribute('autocorrect','off');f.setAttribute('aria-label',title);
  f.onfocus=()=>{caret=f;};f.onchange=f.onblur=()=>{if(f.value===val)return;val=f.value;fn(val);};f.onkeydown=e=>{if(e.key==='Enter')f.blur();};f.settle=()=>f.onchange();return f;
 }
 function check(parent,title,val,fn){const l=el('label','',parent,'kemCheck'),f=el('input','',l);f.type='checkbox';f.checked=val;f.setAttribute('aria-label',title);el('span',title,l);f.onchange=()=>fn(f.checked);}
 const more=(title,open=false)=>{const d=el('details','',panel,'stkMore');el('summary',title,d);d.open=open||opened.has(title);d.ontoggle=()=>{d.open?opened.add(title):opened.delete(title);};return d;};
 function table(parent,title,head,body){
  const w=line(parent,'stkTable');w.tabIndex=0;w.setAttribute('role','region');w.setAttribute('aria-label',title);const t=el('table','',w);el('caption',title,t);const h=el('tr','',el('thead','',t));
  for(const x of head)say(x,h,'th').scope='col';const b=el('tbody','',t);for(const r of body){const tr=el('tr','',b);r.forEach((x,i)=>{const c=say(String(x),tr,i?'td':'th');if(!i)c.scope='row';});}
  if(w.scrollWidth>w.clientWidth+1){w.classList.add('stkWide');el('small','Povuci tablicu ulijevo za ostale stupce.',parent,'stkMoreCols');}
 }
 const work=(title,lines)=>{const b=el('section','',panel,'stkWork');el('h3',title,b);for(const t of lines)say(t,b);return b;};
 const trouble=(title,t)=>{const b=line(panel,'stkBad');el('strong',title,b);el('p',t,b);};
 const big=t=>say(t,panel,'p','kemResult');

 // ---- tools under the canvas ----
 function show(i){s.show=i;v.sel=null;v.probe=undefined;report('');save('Prikaz: '+SHOWS[i]);}
 function drawTools(){
  const active=document.activeElement,label=tools.contains(active)?active.getAttribute('aria-label')||active.textContent:'',again=()=>{if(label)[...tools.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent)===label)?.focus({preventScroll:true});};
  tools.replaceChildren();canvas.style.touchAction=s.show===0||s.show===3?'none':'auto';canvas.style.cursor=s.show%3?'default':'';
  const a=line(tools,'stkRow stkTabs kemModes');SHOWS.forEach((n,i)=>button(a,n,()=>show(i),s.show===i));
  if(s.show)return again();
  const b=line(tools,'stkRow kemTools');TOOLS.forEach((n,i)=>button(b,n,()=>{memo.tool=i;refresh();repaint();},memo.tool===i));
  const c=line(tools,'stkRow'),pick=(list,key,name=x=>x)=>list.forEach((x,i)=>button(c,name(x),()=>{memo[key]=i;refresh();},memo[key]===i));
  if(memo.tool===0){for(const e of ELEMENTS)button(c,e,()=>{memo.el=e;refresh();},memo.el===e).setAttribute('aria-label','Element '+e);elementPick(c,memo.el,e=>{memo.el=e;refresh();});}
  if(memo.tool===1)pick(BONDS,'bond',x=>x[0]);if(memo.tool===2)pick(S.RINGS,'ring',x=>x[0]);if(memo.tool===3)pick(S.GROUPS,'group',x=>x[0]);
  const z=line(tools,'stkRow'),small=(t,label,fn)=>button(z,t,fn).setAttribute('aria-label',label),zoom=f=>{s.view.k=clamp(s.view.k*f,8,160);repaint();};
  small('−','Umanji prikaz',()=>zoom(.8));small('+','Uvećaj prikaz',()=>zoom(1.25));small('Uklopi','Uklopi cijelu molekulu',()=>{s.view=P.fit(s.mol);repaint();});
  button(z,'Uredi crtež',tidyUp);button(z,'Očisti ploču',()=>{v.sel=null;s.view=P.fit({atoms:[]});change('Prazna ploča',m=>{m.atoms=[];m.bonds=[];},EMPTY);});
  el('small',HINTS[memo.tool],tools,'stkHint');again();
 }
 function elementPick(parent,value,fn){const all=[...F.SYMBOLS].sort(),i=all.indexOf(value);return select(parent,'Element',all,i,k=>fn(all[k]));}
 function tidyUp(){const r=S.clean(s.mol);if(!r.ok)return report(r.text);change('Uređen crtež',m=>{Object.assign(m,r.mol);s.view=P.fit(r.mol);});}

 // ---- panel ----
 function drawPanel(){
  // The same field gets the focus back after its panel is rebuilt, so Tab goes on from there.
  const active=document.activeElement,label=panel.contains(active)?active.getAttribute('aria-label')||active.textContent:'',kind=active?.tagName;
  panel.replaceChildren();caret=null;[structure,reaction,solutions,titration][s.show]();
  if(label)[...panel.querySelectorAll(kind)].find(x=>(x.getAttribute('aria-label')||x.textContent)===label)?.focus({preventScroll:true});
 }
 function structure(){
  const m=s.mol,n=m.atoms.length;
  select(panel,'Primjer',['Odaberi molekulu',...MOLECULES.map(q=>q[0])],0,i=>{if(!i)return;s.mol=unpack(MOLECULES[i-1][1]);s.view=P.fit(s.mol);v.sel=null;report('');rename(MOLECULES[i-1][0]);save('Primjer: '+MOLECULES[i-1][0]);});
  if(n){big(S.formula(m));el('p',massText(m),panel,'kemMass');
   const bad=S.problems(m);if(bad.length)trouble('Provjeri valencije',bad.slice(0,5).map(q=>atomName(m,q.i)+': '+q.text).join(' '));
   const all=S.parts(m);if(all.length>1)say('Odvojeni dijelovi: '+all.map(q=>S.formula(m,q)).join(',  ')+'. Masa je zbroj svih.',panel,'small');}
  const box=line(panel,'sigEdit10');
  if(n)select(box,'Odabrani atom ili veza',['Ništa nije odabrano',...m.atoms.map((_,i)=>'Atom '+atomName(m,i)),...m.bonds.map(b=>'Veza '+atomName(m,b.a)+' i '+atomName(m,b.b))],!v.sel?0:v.sel[0]==='atom'?v.sel[1]+1:n+1+v.sel[1],i=>{v.sel=!i?null:i<=n?['atom',i-1]:['bond',i-1-n];refresh();repaint();});
  if(v.sel)(v.sel[0]==='atom'?atomForm:bondForm)(box,v.sel[1]);
  else{const r=line(box);button(r,'Dodaj atom '+memo.el,()=>{const x=n?Math.max(...m.atoms.map(a=>a.x))+1.5:0;v.sel=['atom',n];change('Dodan atom '+memo.el,q=>{q.atoms.push(S.atom(x,n?m.atoms.at(-1).y:0,memo.el));});});button(r,'Dodaj prsten',()=>change('Dodan prsten',q=>{S.addRing(q,S.RINGS[memo.ring],{x:n?Math.max(...m.atoms.map(a=>a.x))+2.5:0,y:0});}));}
  const e=line(panel);button(e,'Izvezi SVG',()=>saveSvg(s));button(e,'Izvezi PNG',()=>{const cv=P.png(s.mol,s.labels);if(!cv)return report(NOTHING);cv.toBlob(b=>{if(b)download(b,fileName(s,'png'));});});button(e,'Izvezi MOL',()=>{if(!n)return report(NOTHING);download(new Blob([S.writeMol(s.mol)],{type:'chemical/x-mdl-molfile'}),fileName(s,'mol'));});
  const file=el('input','',e);file.type='file';file.accept='.mol,.sdf,.mdl';file.hidden=true;file.setAttribute('aria-label','MOL datoteka');button(e,'Uvezi MOL',()=>file.click());
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{if(f.size>1e6)throw Error('Datoteka je prevelika.');const r=S.readMol(await f.text());
   // While the file was read the studio may have been closed, or mounted again by undo, redo or the slider of the steps.
   if(!panel.isConnected)return;if(!current)return report('Uvoz je prekinut jer se crtež u međuvremenu promijenio. Odaberi datoteku ponovno.');if(change('Uvezena MOL datoteka',m=>{Object.assign(m,r.mol);v.sel=null;s.view=P.fit(r.mol);},EMPTY)){report('Molekula je uvezena.',true);const extra=[...r.notes,S.problems(s.mol)[0]?.text||''].filter(Boolean).join(' ');if(extra)report(extra);}}catch(x){report(x.message);}};
  button(e,'Formula u bilježnicu',()=>insert());
  const d=more('Prikaz i sastav');select(d,'Natpisi na ugljiku',LABELS,s.labels,i=>{s.labels=i;save('Natpisi: '+LABELS[i]);});
  check(d,'Kutovi od 120° pri crtanju',memo.snap,x=>{memo.snap=x;});light(d);
  if(n)try{table(d,'Maseni udjeli',['Element','N','A_{r}','w / %'],F.shares(S.total(m).counts).map(q=>[q.e,q.n,String(F.MASS[q.e]).replace('.',','),fixed(q.w)]));}catch{/* the reason is already shown above */}
  el('small','Atomske mase: '+F.VERSION+'. Vodikovi atomi dodaju se prema uobičajenoj valenciji; metali dobivaju samo ono što nacrtaš.',d,'stkNote');
 }
 const light=parent=>check(parent,'Svijetla podloga (za ispis)',s.light,x=>{s.light=x;save('Podloga');});
 function atomForm(box,i){
  const a=s.mol.atoms[i],st=S.state(s.mol,i),set=(label,fn)=>change(label,m=>{fn(m.atoms[i],m);});
  elementPick(box,a.e,e=>set('Element '+e,q=>{q.e=e;q.h=-1;}));
  const r=line(box);button(r,'Naboj −1',()=>set('Naboj',q=>{q.q=clamp(q.q-1,-8,8);}));button(r,'Naboj +1',()=>set('Naboj',q=>{q.q=clamp(q.q+1,-8,8);}));button(r,'Nespareni elektron',()=>set('Radikal',q=>{q.r=q.r?0:2;}),!!a.r);
  select(box,'Vodikovi atomi',['Automatski ('+(a.h<0?st.h:S.state({...s.mol,atoms:s.mol.atoms.map((q,j)=>j===i?{...q,h:-1}:q)},i).h)+')','0','1','2','3','4'],Math.min(5,a.h+1),h=>set('Broj vodikovih atoma',q=>{q.h=h-1;}));
  const w=line(box),type=BONDS[memo.bond];button(w,type[0]+(type[2]?'':' veza')+' s '+memo.el,()=>change('Dodana veza',m=>{v.sel=['atom',S.extend(m,i,memo.el,type[1],type[2])];}));
  button(w,'Prsten: '+S.RINGS[memo.ring][0],()=>change('Dodan prsten',m=>{S.addRing(m,S.RINGS[memo.ring],{atom:i});}));button(w,'Skupina: '+S.GROUPS[memo.group][0],()=>change('Dodana skupina',m=>{S.addGroup(m,memo.group,i);}));
  const others=s.mol.atoms.map((_,j)=>j).filter(j=>j!==i);if(others.length)select(box,'Spoji s atomom',['Odaberi atom',...others.map(j=>atomName(s.mol,j))],0,k=>{if(k)change('Spojeni atomi',m=>{S.connect(m,i,others[k-1],type[1],type[2]);});});
  button(line(box),'Ukloni atom',()=>{v.sel=null;change('Uklonjen atom',m=>{S.drop(m,i);});});
 }
 function bondForm(box,i){
  const b=s.mol.bonds[i],now=BONDS.findIndex(q=>q[1]===b.o&&q[2]===b.s);
  select(box,'Vrsta veze',BONDS.map(q=>q[0]),now,k=>change('Veza: '+BONDS[k][0],m=>{Object.assign(m.bonds[i],{o:BONDS[k][1],s:BONDS[k][2]});}));
  const r=line(box);if(b.s)button(r,'Okreni klin',()=>change('Okrenut klin',m=>{m.bonds[i]=S.bond(b.b,b.a,1,b.s);}));
  button(r,'Prsten: '+S.RINGS[memo.ring][0],()=>change('Dodan prsten',m=>{S.addRing(m,S.RINGS[memo.ring],{bond:i});}));button(r,'Ukloni vezu',()=>{v.sel=null;change('Uklonjena veza',m=>{m.bonds.splice(i,1);});});
 }
 function reaction(){
  const q=s.eq;
  select(panel,'Primjer',['Odaberi zadatak',...EQUATIONS.map(e=>e[0])],0,i=>{if(!i)return;s.eq=equation(EQUATIONS[i-1][1]);rename(EQUATIONS[i-1][0]);save('Primjer: '+EQUATIONS[i-1][0]);});
  const t=line(panel);['Cijela jednadžba','Dvije polureakcije'].forEach((n,i)=>button(t,n,()=>{q.mode=i;if(i&&!q.a&&!q.b){q.a=EQUATIONS[4][1].a;q.b=EQUATIONS[4][1].b;}if(!i&&!q.text)q.text=EQUATIONS[0][1].text;q.given=[];q.p=0;q.m=0;save(n);},q.mode===i));
  const set=(key,x)=>{if(q[key]===x)return;q[key]=x;q.given=[];q.p=0;q.m=0;save('Jednadžba');};
  if(q.mode){field(panel,'Prva polureakcija',q.a,x=>set('a',x.slice(0,300)));field(panel,'Druga polureakcija',q.b,x=>set('b',x.slice(0,300)));select(panel,'Sredina',['Kisela (H⁺)','Lužnata (OH⁻)'],+q.base,i=>set('base',!!i));}
  else field(panel,'Jednadžba',q.text,x=>set('text',x));
  const keys=line(panel,'kemKeys');for(const [n,ins,label] of [['→',' -> ','Umetni strelicu'],['+',' + ','Umetni plus između tvari'],['^+','^+','Umetni pozitivan naboj'],['^−','^-','Umetni negativan naboj'],['^2+','^2+','Umetni naboj 2+'],['^2−','^2-','Umetni naboj 2−'],['·','·','Umetni točku hidrata']]){
   const b=button(keys,'',()=>{clearTimeout(later);later=0;const f=caret?.isConnected?caret:panel.querySelector('input[type=text]');f.focus();f.setRangeText(ins,f.selectionStart,f.selectionEnd,'end');},undefined,true);b.textContent=plain(n.startsWith('^')?'X^{'+n.slice(1)+'}':n);b.setAttribute('aria-label',label);b.onpointerdown=e=>e.preventDefault();}
  button(line(panel),'Izjednači',()=>{document.activeElement?.blur?.();refresh();repaint();});
  el('small',q.mode?'Upiši samo tvari kojima se mijenja oksidacijski broj. H₂O, H⁺ ili OH⁻ i elektrone dodaje Studio.':'Naboj piši iza znaka ^, npr. SO4^2-. Agregacijsko stanje, npr. (aq), nije obvezno.',panel);
  const e=solved(s),read=()=>{if(e.notes?.length)el('small','Pročitano kao '+[...new Set(e.notes)].join(', ')+'. Za drukčije čitanje naboj odvoji znakom ^.',panel);for(const g of new Set(e.guesses))el('small','Pročitano kao '+g+'.',panel);for(const h of new Set([...e.left||[],...e.right||[]].map(x=>x.hint).filter(Boolean)))el('small',h,panel);};
  if(!e.ok){trouble('Jednadžba nije izjednačena',e.error);read();if(e.many)button(line(panel),'Prijeđi na polureakcije',()=>{q.mode=1;q.a=q.a||EQUATIONS[4][1].a;q.b=q.b||EQUATIONS[4][1].b;q.given=[];save('Dvije polureakcije');});return;}
  big(e.rich);
  read();
  if(e.typed)el('p',{ok:'Tvoji koeficijenti su točni.',multiple:'Omjer tvojih koeficijenata je točan, ali to nisu najmanji cijeli brojevi.',wrong:'Tvoji koeficijenti nisu točni; gore je izjednačena jednadžba.'}[e.typed],panel,e.typed==='wrong'?'kemWrong':'kemRight');
  el('h3','Količine',panel);const box=line(panel,'sigEdit10');
  e.left.forEach((x,i)=>{
   const g=q.given[i]||given(),name=plain(x.rich),put=o=>{while(q.given.length<=i)q.given.push(given());Object.assign(q.given[i],o);save('Količina: '+name);};
   select(box,name,F.UNITS,g.u,u=>put({u}));if(g.u)number(box,name+' ('+(g.u===5?'mL':F.UNITS[g.u])+')',g.v,0,1e9,v2=>put({v:v2}));if(g.u===5)number(box,'c('+name+') (mol/L)',g.c,0,1e3,c=>put({c}));
  });
  const a=amounts(s);
  if(a?.ok){
   select(box,'Izvagani produkt',e.right.map(x=>plain(x.rich)),Math.min(q.p,e.right.length-1),i=>{q.p=i;save('Produkt');});number(box,'Izvagana masa (g), 0 ako nije',q.m,0,1e9,x=>{q.m=x;save('Iskorištenje');});
   work('Mjerodavni reaktant i iskorištenje',a.lines);
   table(panel,'Prije i poslije reakcije',['Tvar','n_{0} / mol','n / mol','m / g'],a.rows.map(r=>[r.q.rich,r.start===null?'suvišak':fmt(r.start),r.end===null?'suvišak':fmt(r.end),r.end===null||r.M===null?'':fmt(r.end*r.M)]));
   for(const w of a.warn)el('p',w,panel,'kemWrong');
   el('small','Pretpostavka: reakcija ide do kraja, bez sporednih reakcija.',panel,'stkNote');
  }else el('small','Odaberi jedinicu uz barem jedan reaktant za mjerodavni reaktant i masu produkata.',panel);
  if(e.halves)work('Polureakcije',e.halves.map(h=>h.name+': '+h.rich));
  const d=more('Postupak izjednačavanja');const w=el('section','',d,'stkWork');for(const x of e.steps)say(x,w);table(d,'Provjera',['','lijevo','desno'],e.check.map(r=>[r[0]==='naboj'?'Naboj':r[0],r[1],r[2]]));
  outputs(true);
 }
 function outputs(table2){
  // What leaves the studio must not pass over a refused number in silence.
  const r=line(panel),out=(name,fn)=>button(r,name,()=>{if(!Broj13.refused(panel,report))fn();});
  out('Postupak u bilježnicu',insert);out('Izvezi PNG',()=>canvas10('chem',s,2400).toBlob(b=>{if(b)download(b,fileName(s,'png'));}));if(table2)out('Izvezi CSV',()=>saveCsv(s));
  light(panel);
 }
 const assume=t=>el('small',t,panel,'stkNote');
 // Preset acids and bases: index 0 keeps the typed values.
 const presets=base=>base?O.BASES:O.ACIDS;
 function solutions(){
  const {c,v:val,r,error}=lab(s),put=(key,x)=>{const next={...val,[key]:x};if(c.id==='slaba'){if(key==='t')next.k=1;if((key==='k'||key==='t')&&next.k){const pk=presets(next.t)[next.k-1][1];next.n=pk.length-1;pk.forEach((p,i)=>{next['p'+(i+1)]=p;});}if(/^(p\d|n)$/.test(key))next.k=0;}s.lab.vals={...s.lab.vals,[c.id]:next};save(c.name);};
  select(panel,'Račun',O.CALCS.map(q=>q.name),s.lab.k,i=>{s.lab.k=i;save('Račun: '+O.CALCS[i].name);});
  const box=line(panel,'sigEdit10');
  for(const f of c.fields){
   const [key,label,,min,max,when]=f;
   if(typeof when==='number'&&val.x===when||when==='n1'&&val.n<1||when==='n2'&&val.n<2||when==='t'&&!val.t)continue;
   if(min==='t')field(box,label,val[key],x=>put(key,x.slice(0,120)));
   else if(min==='preset')select(box,label,['Vlastite pKa vrijednosti',...presets(val.t).map(q=>q[0])],Math.min(val[key],presets(val.t).length),x=>put(key,x));
   else if(Array.isArray(min))select(box,label,min,val[key],x=>put(key,x));
   else number(box,label.replace(/pKa(\d)/,(_,n)=>val.n?'pKa '+n+'. stupnja':'pKa')+(c.id==='slaba'&&val.t&&/^p\d/.test(key)?' (konjugirana kiselina)':''),val[key],min,max,x=>put(key,x));
  }
  if(error){trouble('Račun nije moguć',error);return;}
  for(const [i,[a,b]] of r.out.entries())i?say(O.pair(a,b),panel,'p','kemLine'):big(O.pair(a,b));
  work('Postupak',r.steps);for(const w of r.warn)el('p',w,panel,'kemWrong');outputs(true);
  assume(['krutina','razrjedivanje','udio','uzorak'].includes(c.id)?'Pretpostavka: volumeni se zbrajaju, a volumen se odnosi na istu temperaturu. Atomske mase: '+F.VERSION+'.':ASSUME);
 }
 const ASSUME='Pretpostavke: 25 °C, pK_w = 14,00, koncentracije umjesto aktivnosti (koeficijenti aktivnosti su 1), volumeni se zbrajaju. Ponuđene pKa vrijednosti su iz CRC Handbook of Chemistry and Physics; za zadaću uzmi one iz tablice svog kolegija.'.replace('_w','w');
 function titration(){
  const t=s.lab.t,r=curve(s),set=(label,o)=>{const next={...t,...o};if(!O.okTitration(next)){report('Provjeri vrijednosti: pKa moraju rasti, a koncentracije se smiju razlikovati najviše 1000 puta.');refresh();return;}s.lab.t=next;v.probe=undefined;save(label);};
  select(panel,'Vrsta titracije',TITRATIONS,t.t,i=>{const list=i%2?presets(i===3):null;set('Vrsta titracije',{t:i,pk:list?[...list[0][1]]:t.pk.slice(0,1)});});
  const box=line(panel,'sigEdit10');
  if(t.t%2){
   const list=presets(t.t===3),k=list.findIndex(q=>q[1].join()===t.pk.join())+1;
   select(box,'Uzorak',['Vlastite pKa vrijednosti',...list.map(q=>q[0])],k,i=>{if(i)set('Uzorak',{pk:[...list[i-1][1]]});});
   select(box,'Broj stupnjeva',['1','2','3'],t.pk.length-1,i=>{const pk=t.pk.slice(0,i+1);while(pk.length<=i)pk.push(Math.min(16,pk.at(-1)+3));set('Broj stupnjeva',{pk});});
   t.pk.forEach((p,i)=>number(box,(t.pk.length>1?'pKa '+(i+1)+'. stupnja':'pKa')+(t.t===3?' (konjugirana kiselina)':''),p,-2,16,x=>set('pKa',{pk:t.pk.map((q,j)=>j===i?x:q)})));
  }
  number(box,'Koncentracija uzorka (mol/L)',t.c,1e-5,10,x=>set('Koncentracija uzorka',{c:x}));number(box,'Volumen uzorka (mL)',t.V,.01,1e5,x=>set('Volumen uzorka',{V:x}));number(box,'Koncentracija titranta (mol/L)',t.ct,1e-5,10,x=>set('Koncentracija titranta',{ct:x}));
  select(box,'Indikator na grafu',['Bez indikatora',...r.indicators.map(q=>q.name+' ('+fmt(q.a)+' do '+fmt(q.b)+')')],s.lab.ind,i=>{s.lab.ind=i;save('Indikator');});
  const lab2=el('label','',box,'f10field'),txt=el('span','',lab2),g=el('input','',lab2);g.type='range';g.min=0;g.max=500;g.step=1;g.setAttribute('aria-label','Dodani volumen titranta');
  const sync=()=>{const a=v.probe??r.points[0].v;g.value=Math.round(a/r.Vmax*500);txt.textContent='V = '+plain(fmt(a))+' mL, pH = '+fixed(O.pHat(t,a));};
  g.oninput=()=>{v.probe=r.Vmax*g.value/500;sync();repaint();};sync();v.sync=sync;
  for(const [i,p] of r.points.entries())big((r.points.length>1?(i+1)+'. ':'')+'V_{e} = '+fmt(p.v)+' mL,  pH = '+fixed(p.pH));
  work('Postupak',O.titrationSteps(t,r));
  const good=r.indicators.filter(q=>q.fits);
  el('p',!r.points.some(p=>p.clear)?'Nijedan skok nije dovoljno izražen za indikator.':good.length?'Prikladni indikatori: '+good.map(q=>q.name+(r.points.length>1?' ('+(q.best.i+1)+'. točka)':'')).join(', ')+'.':'Nijedan ponuđeni indikator nije prikladan.',panel);
  const d=more('Pogreška pojedinog indikatora');table(d,'Volumen pri sredini prijelaza boje',['Indikator','pH','Pogreška V / %'],r.indicators.map(q=>[q.name,fmt(q.a)+' do '+fmt(q.b),q.best?(q.best.e>0?'+':'')+fixed(q.best.e):'nema']));el('small','Prikladan je onaj kojem se sredina prijelaza razlikuje od točke ekvivalencije najviše 0,5 %.',d);
  outputs(true);assume(ASSUME+' Titrant je '+(t.t<2?'jaka baza (NaOH)':'jaka kiselina (HCl)')+'.');
 }
 // Lines of the result go to the end of the note, with the picture of this sheet if the text does not show it yet.
 function insert(){
  if(typeof editor==='undefined'||doc===sample)return;let title,lines;
  if(s.show===0){if(!s.mol.atoms.length)return report(NOTHING);title='Strukturna formula';lines=['Molekulska formula: '+S.formula(s.mol),massText(s.mol)];}
  else if(s.show===1){const e=solved(s),a=amounts(s);if(!e.ok)return report(e.error);title='Kemijska jednadžba';lines=[e.rich,...(e.halves||[]).map(h=>h.name+': '+h.rich),...(a?.ok?a.lines:[])];}
  else if(s.show===2){const l=lab(s);if(l.error)return report(l.error);title=l.c.name;lines=[...l.r.steps,...l.r.out.map(q=>O.pair(...q))];}
  else{title='Krivulja titracije';lines=O.titrationSteps(s.lab.t,curve(s));}
  if(s.show>1&&!(s.show===2&&s.lab.k<3))lines.push('Pretpostavke: 25 °C, pKw = 14,00, bez koeficijenata aktivnosti.');
  if(!commit(title))return;const n=paperID,has=!!editor.querySelector('[data-fig="'+n+'"]');if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  const h=document.createElement('h3');h.textContent=title;const ul=document.createElement('ul');for(const t of lines){const li=document.createElement('li');li.textContent=plain(t);ul.append(li);}editor.append(h,ul);
  if(!has){const f=document.createElement('span'),q=document.createElement('p');f.dataset.fig=n;f.setAttribute('contenteditable','false');f.textContent='\u200b';q.append(document.createElement('br'));editor.append(f,q);}
  recordText('figure');refreshArt(n);refresh();repaint();report('Zapis'+(has?'':' i slika')+' su na kraju teksta u bilježnici.',true);
 }
 // A press that takes the focus from a field changes the state between its start and its click. The controls are rebuilt only after
 // that click, so the press reaches the button it was aimed at and never one that has moved under the finger.
 let pressed=false,later=0;
 const area=panel.closest('#contents')||panel.parentElement;
 const rebuild=()=>{clearTimeout(later);later=0;pressed=false;drawTools();drawPanel();};
 function refresh(){if(pressed&&!inClick){clearTimeout(later);later=setTimeout(rebuild,400);}else rebuild();}
 let inClick=false;
 const press=()=>{pressed=true;inClick=false;},release=()=>{inClick=true;setTimeout(()=>{inClick=pressed=false;if(later)rebuild();});},abort=()=>{pressed=false;if(later)rebuild();};
 area.addEventListener('pointerdown',press,true);area.addEventListener('click',release,true);area.addEventListener('pointercancel',abort,true);

 // ---- pointer ----
 const down=new Map();let drag=null,pinch=null;
 const reach=()=>clamp(20*600/Math.max(1,canvas.clientWidth||600),16,46);
 // What lies under the pointer: an atom, a bond in its middle part, or nothing.
 function hit(px,py){
  const m=s.mol,k=s.view.k,R=reach();let atom=-1,da=Infinity,bond=-1,db=Infinity;
  m.atoms.forEach((a,i)=>{const [x,y]=P.toCanvas(s.view,a.x,a.y),d=Math.hypot(x-px,y-py);if(d<da){da=d;atom=i;}});
  m.bonds.forEach((b,i)=>{const [x1,y1]=P.toCanvas(s.view,m.atoms[b.a].x,m.atoms[b.a].y),[x2,y2]=P.toCanvas(s.view,m.atoms[b.b].x,m.atoms[b.b].y),l=(x2-x1)**2+(y2-y1)**2||1,t=((px-x1)*(x2-x1)+(py-y1)*(y2-y1))/l;if(t<.22||t>.78)return;const d=Math.hypot(x1+t*(x2-x1)-px,y1+t*(y2-y1)-py);if(d<db){db=d;bond=i;}});
  if(atom>=0&&da<=Math.min(R,.34*k))return {atom};if(bond>=0&&db<=Math.min(R,.45*k))return {bond};if(atom>=0&&da<=Math.max(12,Math.min(R,.6*k)))return {atom};return {};
 }
 function tap(px,py){
  const h=hit(px,py),[x,y]=P.toModel(s.view,px,py),t=memo.tool,type=BONDS[memo.bond],none=()=>report('Ovdje nema atoma ni veze. Dodirni bliže.');
  if(t===6){v.sel=h.atom!==undefined?['atom',h.atom]:h.bond!==undefined?['bond',h.bond]:null;refresh();repaint();return;}
  if(t===7){v.sel=null;return h.atom!==undefined?change('Uklonjen atom',m=>{S.drop(m,h.atom);}):h.bond!==undefined?change('Uklonjena veza',m=>{m.bonds.splice(h.bond,1);}):none();}
  if(t===4||t===5){const d=t===4?1:-1;return h.atom===undefined?none():change('Naboj',m=>{m.atoms[h.atom].q=clamp(m.atoms[h.atom].q+d,-8,8);});}
  if(t===3)return h.atom===undefined?report('Skupina ide na atom. Dodirni atom, ili prvo nacrtaj vezu.'):change('Skupina '+S.GROUPS[memo.group][0],m=>{S.addGroup(m,memo.group,h.atom);});
  if(t===2)return change('Prsten: '+S.RINGS[memo.ring][0],m=>{S.addRing(m,S.RINGS[memo.ring],h.atom!==undefined||h.bond!==undefined?h:{x,y});});
  if(t===0){
   if(h.atom===undefined)return change('Atom '+memo.el,m=>{m.atoms.push(S.atom(x,y,memo.el));});
   if(s.mol.atoms[h.atom].e===memo.el)return report('Taj atom je već '+memo.el+'. Za novu vezu povuci iz njega.');
   return change('Atom '+memo.el,m=>{Object.assign(m.atoms[h.atom],{e:memo.el,h:-1});});
  }
  if(h.atom!==undefined)return change('Veza',m=>{S.extend(m,h.atom,'C',type[1],type[2]);});if(h.bond!==undefined)return change('Vrsta veze',m=>{S.cycle(m,h.bond,type[1],type[2]);});
  return change('Veza',m=>{m.atoms.push(S.atom(x,y));S.extend(m,m.atoms.length-1,'C',type[1],type[2]);});
 }
 // End of a drawn bond: an atom under the pointer, otherwise one bond length in the nearest usual direction.
 function target(d,px,py){
  const [x,y]=P.toModel(s.view,px,py),h=hit(px,py);if(h.atom!==undefined&&h.atom!==d.i)return {i:h.atom,x:s.mol.atoms[h.atom].x,y:s.mol.atoms[h.atom].y};
  const t=Math.atan2(y-d.y0,x-d.x0);if(!memo.snap)return {i:-1,x,y};const a=S.snapAngle(s.mol,d.i,t),X=d.x0+Math.cos(a),Y=d.y0+Math.sin(a),i=S.at(s.mol,X,Y,.3,d.i);return i>=0?{i,x:s.mol.atoms[i].x,y:s.mol.atoms[i].y}:{i:-1,x:X,y:Y};
 }
 function probe(px){const r=curve(s),{x0,x1}=P.PLOT;v.probe=clamp((px-x0)/(x1-x0),0,1)*r.Vmax;v.sync?.();repaint();}
 function cancel(){if(drag?.before)s.mol=drag.before;drag=null;v.ghost=null;}
 canvas.onpointerdown=e=>{
  if(e.button!==0||s.show===1||s.show===2)return;const p=point(e);
  // The same palm rule as the main canvas (Ink.input): a hand never interrupts or joins a pen stroke, and after a pen a finger only moves the view.
  const role=Ink.input.role(e),pen=e.pointerType==='pen';
  if(role==='ignore'||e.pointerType==='touch'&&drag?.pen){e.preventDefault();return;}
  // A hand that came down before the pen gives way to it; its later moves and lift belong to no gesture.
  if(pen&&(drag||pinch)){cancel();pinch=null;down.clear();}
  try{canvas.setPointerCapture(e.pointerId);}catch{/* the pointer is already gone */}
  if(s.show===3){drag={id:e.pointerId,pen};probe(p[0]);return;}
  down.set(e.pointerId,p);report('');
  if(down.size===2){cancel();const [a,b]=[...down.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,k:s.view.k,at:P.toModel(s.view,(a[0]+b[0])/2,(a[1]+b[1])/2)};repaint();return;}
  if(drag||pinch)return;
  const h=hit(...p),t=memo.tool,i=h.atom??-1,free=P.toModel(s.view,...p);
  const nav=role==='navigate';
  drag={id:e.pointerId,pen,nav,x:p[0],y:p[1],i,x0:i<0?free[0]:s.mol.atoms[i].x,y0:i<0?free[1]:s.mol.atoms[i].y,view:{...s.view},kind:nav?'pan':t<2?'draw':t===6&&i>=0?'move':'pan'};
 };
 canvas.onpointermove=e=>{
  const p=point(e);if(s.show===3){if(drag?.id===e.pointerId)probe(p[0]);return;}
  if(down.has(e.pointerId))down.set(e.pointerId,p);
  if(pinch&&down.size>=2){const [a,b]=[...down.values()],k=clamp(pinch.k*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d,8,160);s.view.k=k;s.view.x=pinch.at[0]-((a[0]+b[0])/2-300)/k;s.view.y=pinch.at[1]-((a[1]+b[1])/2-P.FLOOR/2)/k;repaint();return;}
  const d=drag;if(d?.id!==e.pointerId)return;if(!d.on&&Math.hypot(p[0]-d.x,p[1]-d.y)<Math.min(18,reach()*.5))return;d.on=true;
  if(d.kind==='draw'){const q=target(d,...p);v.ghost=[[d.x0,d.y0],[q.x,q.y]];}
  else if(d.kind==='pan'){s.view.x=clamp(d.view.x-(p[0]-d.x)/s.view.k,-1000,1000);s.view.y=clamp(d.view.y-(p[1]-d.y)/s.view.k,-1000,1000);}
  else{if(!d.before){d.before=s.mol;s.mol=structuredClone(s.mol);}const a=s.mol.atoms[d.i],q=S.atom(clamp(d.x0+(p[0]-d.x)/s.view.k,-900,900),clamp(d.y0+(p[1]-d.y)/s.view.k,-900,900));a.x=q.x;a.y=q.y;}
  repaint();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  down.delete(e.pointerId);if(pinch){if(!down.size)pinch=null;return;}
  const d=drag;if(d?.id!==e.pointerId)return;if(s.show===3){drag=null;return;}
  const p=point(e);if(e.type!=='pointerup'){cancel();repaint();return;}
  if(!d.on){drag=null;if(!d.nav)tap(...p);return;}pressed=false; // no click follows a drag
  if(d.kind==='pan'){drag=null;return;}
  if(d.kind==='move'){const next=s.mol;s.mol=d.before;drag=null;v.sel=['atom',d.i];change('Pomaknut atom',m=>{Object.assign(m,next);});return;}
  const q=target(d,...p),type=memo.tool?BONDS[memo.bond]:BONDS[0],e2=memo.tool?'C':memo.el;cancel();
  // With free angles a drag back to its start would leave two atoms on top of each other: it cancels the bond instead.
  const [sx,sy]=P.toCanvas(s.view,d.x0,d.y0);if(q.i<0&&!memo.snap&&Math.hypot(p[0]-sx,p[1]-sy)<=Math.max(12,Math.min(reach(),.6*s.view.k))){repaint();return;}
  change('Veza',m=>{let a=d.i;if(a<0){m.atoms.push(S.atom(d.x0,d.y0,e2));a=m.atoms.length-1;}let b=q.i;if(b<0){m.atoms.push(S.atom(q.x,q.y,e2));b=m.atoms.length-1;}S.connect(m,a,b,type[1],type[2]);});
 };
 refresh();repaint();
 const stop=()=>{current=false;clearTimeout(later);area.removeEventListener('pointerdown',press,true);area.removeEventListener('click',release,true);area.removeEventListener('pointercancel',abort,true);canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;views.delete(s);};
 // Typed text that no `change` has delivered yet is saved before the screen changes hands (Esc, X, another studio, leaving the page).
 stop.settle=final=>{for(const f of panel.querySelectorAll('input'))f.settle?.(final);};
 return stop;
}
const opened=new Set(),NOTHING='Ploča je prazna. Prvo nacrtaj molekulu.';
const fileName=(s,ext)=>(['Struktura','Jednadzba','Otopina','Titracija'][s.show])+'.'+ext;
function saveSvg(s){const t=P.svg(s.mol,s.labels);if(!t){toast(NOTHING);return;}download(new Blob([t],{type:'image/svg+xml'}),fileName(s,'svg'));}
function saveCsv(s){const t=csv(s);if(!t){toast('Nema rezultata za izvoz.');return;}download(new Blob([t],{type:'text/csv;charset=utf-8'}),fileName(s,'csv'));}
registerStudio10('chem',{initial,valid,mount,example,describe,paint});
Studiji.exporter('chem',s=>{s.show?saveCsv(s):saveSvg(s);});
if(typeof module!=='undefined')module.exports={MOLECULES,EQUATIONS,TITRATIONS,unpack,build,initial,valid,example,describe,ours,csv};
})();
