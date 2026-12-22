'use strict';
// Statika nosača: studio "beams" (state, examples, pointer tools, panels, exports). Everything a pointer can do is also
// available through fields in the panel, so the studio works with a keyboard alone.
(()=>{
const {letter,solve,length,at}=Nosaci,{fmt,PRESETS}=NosaciPostupak,{SHOWS,solved,rows,toCanvas,toWorld,place,memberName,scaleOf}=NosaciPlatno;
const fin=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),r6=x=>Math.round(x*1e6)/1e6;
const GRIDS=[.1,.25,.5,1,2],SUPPORTS=['Bez oslonca','Uklještenje','Nepomični ležaj','Pomični ležaj'];
const ipe=PRESETS[2],secOf=p=>({n:p.n,E:p.E,A:p.A,I:p.I});
const N=(x,y,s=0,more={})=>({x,y,s,g:0,h:false,...more}),B=(a,b,p=ipe,more={})=>({a,b,ha:false,hb:false,...secOf(p),...more});
const Q=(i,d2,q1,q2=q1,dir=0)=>({k:'q',i,d1:0,d2,q1,q2,dir}),F=(at,i,v,g=-90,d=0)=>({k:'F',at,i,d,v,g});
const sectionOf=(parts,M=20)=>({parts,M,N:0,i:0});
const R=(x,y,b,h,neg=false)=>({t:0,x,y,b,h,neg}),C=(x,y,b,neg=false)=>({t:1,x,y,b,h:b,neg});
const SHAPES={
 'Pravokutnik':()=>[R(0,0,120,200)],'Sandučasti':()=>[R(0,0,120,200),R(10,10,100,180,true)],'Krug':()=>[C(0,0,100)],'Cijev':()=>[C(0,0,114),C(0,0,102,true)],
 'I presjek':()=>[R(0,0,100,10),R(47,10,6,180),R(0,190,100,10)],'T presjek':()=>[R(60,0,30,160),R(0,160,150,30)],'L presjek':()=>[R(0,0,10,100),R(10,0,50,10)],'U presjek':()=>[R(0,0,8,160),R(8,0,57,10),R(8,150,57,10)],
 'Trokut':()=>[{t:2,x:0,y:0,b:120,h:150,e:60,neg:false}],'Greda s otvorom':()=>[R(0,0,200,400),C(100,200,120,true)],
};
const beam=PRESETS.find(p=>p.n==='IPE 300'),hinge={h:true};
const EXAMPLES=[
 ['Greda s prepustom',()=>({nodes:[N(0,0,2),N(6,0,3),N(8,0)],members:[B(0,1,beam),B(1,2,beam)],loads:[Q(0,6,12),F('n',2,15)]})],
 ['Prosta greda',()=>({nodes:[N(0,0,2),N(6,0,3)],members:[B(0,1,beam)],loads:[Q(0,6,10),F('m',0,12,-90,2)]})],
 ['Konzola s trokutnim opterećenjem',()=>({nodes:[N(0,0,1),N(3,0)],members:[B(0,1)],loads:[Q(0,3,9,0)]})],
 ['Gerberov nosač',()=>({nodes:[N(0,0,2),N(5,0,3),N(6.5,0,0,hinge),N(10.5,0,3)],members:[B(0,1,beam),B(1,2,beam),B(2,3,beam)],loads:[Q(0,5,10),Q(1,1.5,10),F('m',2,24,-90,2)]})],
 ['Kontinuirani nosač, dva polja',()=>({nodes:[N(0,0,2),N(5,0,3),N(10,0,3)],members:[B(0,1,beam),B(1,2,beam)],loads:[Q(0,5,15),Q(1,5,15)]})],
 ['Upeti okvir s vjetrom',()=>({nodes:[N(0,0,1),N(0,4),N(6,4),N(6,0,1)],members:[B(0,1,PRESETS[7]),B(1,2,beam),B(3,2,PRESETS[7])],loads:[Q(0,4,4,4,3),Q(1,6,18)]})],
 ['Trozglobni okvir',()=>({nodes:[N(0,0,2),N(0,4),N(4,5,0,hinge),N(8,4),N(8,0,2)],members:[B(0,1,beam),B(1,2,beam),B(2,3,beam),B(4,3,beam)],loads:[{...Q(1,Math.sqrt(17),10,10,2)},F('n',1,12,0)]})],
 ['Krovna rešetka',()=>({nodes:[N(0,0,2,hinge),N(3,0,0,hinge),N(6,0,0,hinge),N(9,0,3,hinge),N(3,2,0,hinge),N(6,2,0,hinge)],members:[[0,1],[1,2],[2,3],[0,4],[4,5],[5,3],[1,4],[2,5],[1,5]].map(([a,b])=>B(a,b,PRESETS[0])),loads:[F('n',4,20),F('n',5,20),F('n',4,6,0)]})],
];
function build(model,show=0){const s={...model,view:{x:0,y:0,w:12},grid:.5,show,section:sectionOf(SHAPES['T presjek']())};NosaciPlatno.fit(s);return s;}
const initial=()=>build(EXAMPLES[0][1](),3);
function valid(s){
 const q=s?.section,v=s?.view;
 return (s?.blind===undefined||typeof s.blind==='boolean')&&(s?.steps===undefined||Array.isArray(s.steps)&&s.steps.length>0&&s.steps.length<=40&&s.steps.every(t=>typeof t==='string'&&t.length<=400))&&Nosaci.valid(s)&&!!v&&fin(v.x,-1e4,1e4)&&fin(v.y,-1e4,1e4)&&fin(v.w,.5,4000)&&GRIDS.includes(s.grid)&&Number.isInteger(s.show)&&s.show>=0&&s.show<SHOWS.length&&!!q&&NosaciPostupak.validSection(q.parts)&&Number.isInteger(q.i)&&q.i>=0&&q.i<q.parts.length&&fin(q.M,-1e6,1e6)&&fin(q.N,-1e6,1e6);
}
function example(){
 const simple={nodes:[N(0,0,2),N(6,0,3)],members:[B(0,1,beam)],loads:[Q(0,6,12)]};
 return [build(simple,0),build(structuredClone(simple),3),build(EXAMPLES[0][1](),3)];
}
function describe(s){
 if(s.show===6){const q=NosaciPostupak.section(s.section.parts);return q?'Presjek: ploština '+fmt(q.A/100)+' cm², I y '+fmt(q.Iy/1e4)+' cm⁴, I z '+fmt(q.Iz/1e4)+' cm⁴.':'Presjek nema pozitivnu ploštinu.';}
 const res=solved(s);if(!res.ok)return 'Statika nosača. '+res.message;
 if(s.blind&&!s.show)return 'Statika nosača, '+NosaciPlatno.status(res)+'. Shema bez reakcija.';
 const t=rows(s,res);return 'Statika nosača, '+NosaciPlatno.status(res)+'. Reakcije: '+t.reactions.map(r=>r.join(' ').replace('_','')).join(', ')+'. '+t.members.map(r=>r.map((v,i)=>i?(t.head[i]+' '+v).trim():'štap '+v).join(', ')).join('; ')+'.';
}
// Moves of loads with their member: positions keep their share of the length.
function rescale(s,before){
 s.loads.forEach(l=>{
  if(l.k!=='q'&&l.at==='n')return;const L0=before[l.i],L=length(s,s.members[l.i]);if(!L0||Math.abs(L-L0)<1e-9)return;
  const f=v=>clamp(r6(v*L/L0),0,L);if(l.k==='q'){const full=Math.abs(l.d2-L0)<1e-6;l.d1=f(l.d1);l.d2=full?L:f(l.d2);}else l.d=f(l.d);
 });
}
const lengths=s=>s.members.map(m=>length(s,m));
function dropMember(s,i){s.members.splice(i,1);s.loads=s.loads.filter(l=>l.k!=='q'&&l.at==='n'||l.i!==i);for(const l of s.loads)if((l.k==='q'||l.at==='m')&&l.i>i)l.i--;}
function dropNode(s,i){
 for(let k=s.members.length-1;k>=0;k--)if(s.members[k].a===i||s.members[k].b===i)dropMember(s,k);
 s.loads=s.loads.filter(l=>l.k==='q'||l.at!=='n'||l.i!==i);s.nodes.splice(i,1);
 for(const m of s.members){if(m.a>i)m.a--;if(m.b>i)m.b--;}
 for(const l of s.loads)if(l.k!=='q'&&l.at==='n'&&l.i>i)l.i--;
}
function assign(s,next){s.nodes=next.nodes;s.members=next.members;s.loads=next.loads;}
const joined=(s,a,b)=>s.members.some(m=>m.a===a&&m.b===b||m.a===b&&m.b===a);
// A node that lies on a member it does not belong to is connected to it.
function weld(s){
 for(let guard=0;guard<80;guard++){
  let hit=null;
  s.members.some((m,k)=>s.nodes.some((n,i)=>{
   if(i===m.a||i===m.b||joined(s,i,m.a)||joined(s,i,m.b))return false;
   const A=s.nodes[m.a],D=s.nodes[m.b],L=length(s,m),d=((n.x-A.x)*(D.x-A.x)+(n.y-A.y)*(D.y-A.y))/L,off=Math.abs((n.x-A.x)*(D.y-A.y)-(n.y-A.y)*(D.x-A.x))/L;
   if(off<1e-6&&d>1e-6&&d<L-1e-6){hit={k,i,d};return true;}return false;
  }));
  if(!hit||s.members.length>=Nosaci.LIMIT.members)return;
  const next=Nosaci.split(s,hit.k,hit.d),extra=next.nodes.length-1;
  next.members.forEach(m=>{if(m.a===extra)m.a=hit.i;if(m.b===extra)m.b=hit.i;});next.nodes.pop();assign(s,next);
 }
}
const loadName=(s,i)=>{const l=s.loads[i],no=s.loads.slice(0,i+1).filter(x=>x.k===l.k).length;return {F:'Sila F',M:'Moment M',q:'Opterećenje q'}[l.k]+no+(l.k!=='q'&&l.at==='n'?' u '+letter(l.i):' na '+memberName(s,l.i));};
function csv(s){
 const res=solve(s);if(!res.ok)return null;const t=rows(s,res),plain=v=>typeof v==='string'?v.replace(/\u2212/g,'-').replace(/^-(?=\d)/,'\u2212').replace('_',''):v;
 return '\ufeff'+[['Reakcija','Iznos','Jedinica'],...t.reactions,[],t.head,...t.members].map(r=>r.map(v=>String(plain(v)).replace(/\u2212/g,'-')).join(';')).join('\r\n')+'\r\n';
}
// The name an example or an empty board gives to the work. A name the student typed is recognised as not ours and kept.
const EMPTY='Novi nosač',plainName=name=>name.replace(/ \(\d+\)$/,''),ours=name=>[EMPTY,...EXAMPLES.map(e=>e[0])].includes(plainName(name));
const views=new WeakMap();let openTab=0;
function mount({state:s,canvas,panel,tools,point,commit,paint,report}){
 canvas.style.touchAction='none';
 const own4=s.blind&&!s.show;if(openTab===4&&!own4)openTab=0;if(openTab===0&&own4&&s.steps)openTab=4; // a saved working opens where the student left it
 let stopSteps=null,mounted='';
 const v={tool:s.nodes.length?0:1,sel:null,start:null,ghost:null,probe:null};views.set(s,v);
 const TOOLS=['Odaberi','Štap','Oslonac','Zglob','Sila','Moment','Opterećenje','Obriši'];
 const HINTS=['Dodirni čvor, štap ili opterećenje. Povuci čvor da ga pomakneš, praznu ploču da pomakneš prikaz.','Povuci od točke do točke, ili dodiruj točke redom. Isti čvor dvaput završava niz.','Dodirni čvor ili štap. Ponovni dodir mijenja vrstu oslonca.','Dodirni čvor ili štap za unutarnji zglob.','Dodirni čvor ili mjesto na štapu, zatim upiši iznos.','Dodirni čvor ili mjesto na štapu, zatim upiši iznos.','Dodirni štap za jednoliko opterećenje, zatim promijeni iznose.','Dodirni ono što želiš ukloniti.'];
 // As on the main canvas, a finger only moves the view of the scheme once a pen is in use. Diagrams are only read.
 const fingerPans=()=>Ink.decide({type:'touch',mode:Ink.input.mode,penSeen:Ink.input.penSeen})==='navigate';let penHint=false;
 const button=(parent,name,fn,on)=>{const b=btn(name,fn,'sigBtn10',parent);if(on!==undefined)b.setAttribute('aria-pressed',String(on));return b;};
 const line=(parent,cls='sigRow10')=>el('div','',parent,cls);
 const save=label=>{v.ghost=null;const ok=commit(label);refresh();return ok;};
 function rename(name){if(doc===sample||!ours(doc.name)||plainName(doc.name)===name)return;doc.name=uniqueTitle(name);const t=document.querySelector('.proName10 strong');if(t)t.textContent=doc.name;}
 // A change of the model on a copy: it is taken over only when the result is valid.
 function change(label,fn){
  const next=structuredClone({nodes:s.nodes,members:s.members,loads:s.loads});
  if(fn(next)===false)return false;
  weld(next);
  if(!Nosaci.valid(next)){report('Ta promjena nije moguća: provjeri položaj i vrijednost.');refresh();return false;}
  assign(s,next);report('');clean();save(label);return true;
 }
 function clean(){if(v.sel&&!({node:s.nodes,member:s.members,load:s.loads}[v.sel[0]][v.sel[1]]))v.sel=null;if(v.probe&&!s.members[v.probe.k])v.probe=null;}
 function number(parent,title,val,min,max,fn){
  const l=el('label',title,parent,'sigValue10'),f=el('input','',l);f.setAttribute('aria-label',title);
  return Broj13.field(f,{value:r6(val),min,max,change:fn});
 }
 function select(parent,title,options,value,fn){
  const l=el('label',title,parent,'f10field'),q=el('select','',l);options.forEach((t,i)=>{const o=el('option',t,q);o.value=i;});q.value=value;q.setAttribute('aria-label',title);q.onchange=()=>fn(+q.value);return q;
 }
 function show(i){v.start=null;s.show=i;if(i)v.tool=0;if(i<6)v.probe=i&&i<5?v.probe:null;save(i===6?'Presjek':'Prikaz: '+SHOWS[i]);}
 // ---- tools under the canvas ----
 function drawTools(){
  tools.replaceChildren();
  const a=line(tools,'stkRow');SHOWS.slice(0,6).forEach((n,i)=>button(a,n,()=>show(i),s.show===i));
  if(s.show===6){const b=line(tools,'stkRow');for(const [n,q] of [['+ Pravokutnik',()=>R(0,0,60,60)],['+ Krug',()=>C(30,30,60)],['+ Trokut',()=>({t:2,x:0,y:0,b:60,h:60,e:30,neg:false})]])button(b,n,()=>{if(s.section.parts.length>=16)return report('Presjek može imati najviše 16 dijelova.');s.section.parts.push(q());s.section.i=s.section.parts.length-1;openTab=3;save('Dodan dio presjeka');});return;}
  const b=line(tools,'stkRow stkTools');TOOLS.forEach((n,i)=>button(b,n,()=>{v.tool=i;v.start=null;v.ghost=null;if(i&&s.show){s.show=0;save('Prikaz: Shema');}else{refresh();paint();}},v.tool===i));
  const z=line(tools,'stkRow');
  const zoom=f=>{const c=toWorld(s,300,184),w=clamp(s.view.w*f,.5,2000);s.view.w=w;s.view.x=c[0]-w/2;s.view.y=c[1]-150*w/600;paint();};
  const small=(t,label,fn)=>button(z,t,fn).setAttribute('aria-label',label);
  small('−','Umanji prikaz',()=>zoom(1.25));small('+','Uvećaj prikaz',()=>zoom(.8));small('Uklopi','Uklopi cijelu konstrukciju',()=>{NosaciPlatno.fit(s);paint();});
  if(!s.show)button(z,'Reakcije',()=>{s.blind=!s.blind;save(s.blind?'Shema bez reakcija':'Shema s reakcijama');},!s.blind);
  button(z,'Očisti ploču',()=>{v.sel=null;v.tool=1;s.show=0;rename(EMPTY);change('Prazna ploča',n=>{n.nodes=[];n.members=[];n.loads=[];});});
  penHint=fingerPans();
  el('small',s.show===5?'':s.show?'Dodirni štap da očitaš vrijednost na tom mjestu. Povuci praznu ploču da pomakneš prikaz.':HINTS[v.tool]+(penHint?' Uz olovku prst samo pomiče prikaz.':''),tools,'stkHint');
 }
 // ---- panel ----
 function drawPanel(){
  // The same field gets the focus back after its panel is rebuilt, so Tab goes on from there.
  const model=openTab===4&&s.show!==6&&JSON.stringify([s.nodes,s.members,s.loads,s.section]);if(model&&model===mounted&&panel.querySelector('.mat14work'))return; // the lines and their verdicts stay
  stopSteps?.();stopSteps=null;mounted='';
  const active=document.activeElement,label=panel.contains(active)?active.getAttribute('aria-label')||active.textContent:'',kind=active?.tagName;
  panel.replaceChildren();
  if(s.show===6)openTab=3;else if(openTab===3)openTab=0;
  const tabs=line(panel,'stkRow stkTabs');['Elementi','Rezultati','Postupak','Presjek','Moj postupak'].forEach((n,i)=>button(tabs,n,()=>{openTab=i;if(i===4&&(s.show||!s.blind)){s.show=0;s.blind=true;v.probe=null;save('Moj postupak');}else if(i===3&&s.show!==6)show(6);else if(i!==3&&s.show===6)show(0);else refresh();},openTab===i));
  if(openTab===4)own(model);else [elements,results,working,section][openTab]();
  if(label)[...panel.querySelectorAll(kind)].find(x=>(x.getAttribute('aria-label')||x.textContent)===label)?.focus({preventScroll:true});
 }
 // The student's own working (group `koracistatike`, loaded on first use)
 function own(model){
  const wait=el('p','Učitavam…',panel);
  Ucitavanje.treba('koracistatike').then(()=>{
   if(!wait.isConnected||openTab!==4)return;wait.remove();mounted=model;
   stopSteps=NosaciKoraci.mount({s,panel,button,rich,select,commit,report,note:noteSteps,load(name,model,lines){assign(s,model);NosaciPlatno.fit(s);s.steps=[...lines];s.show=0;s.blind=true;v.sel=v.probe=v.start=null;v.tool=0;mounted='';rename(name);save('Primjer: '+name);}});
  },()=>{wait.textContent='Provjera postupka nije učitana. Otvori ovaj dio ponovno.';});
 }
 function noteSteps(lines){
  if(typeof editor==='undefined'||doc===sample)return;
  if(!commit('Moj postupak'))return;
  if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  el('h3','Statika nosača: moj postupak',editor);const ol=el('ol','',editor);for(const t of lines)el('li',t,ol);el('p','',editor).append(document.createElement('br'));
  for(const x of editor.querySelectorAll('h3,ol,li,p'))if(!x.className)x.removeAttribute('class');
  recordText('figure');report('Postupak je na kraju teksta u bilježnici.',true);
 }
 function elements(){
  const all=[...s.nodes.map((n,i)=>['node',i,'Čvor '+letter(i)]),...s.members.map((m,i)=>['member',i,'Štap '+memberName(s,i)]),...s.loads.map((l,i)=>['load',i,loadName(s,i)])];
  select(panel,'Primjer',['Odaberi zadatak',...EXAMPLES.map(e=>e[0])],0,i=>{if(!i)return;const next=build(EXAMPLES[i-1][1](),0);assign(s,next);s.view=next.view;s.show=0;v.sel=null;v.probe=null;v.tool=0;rename(EXAMPLES[i-1][0]);save('Primjer: '+EXAMPLES[i-1][0]);});
  select(panel,'Element',['Ništa nije odabrano',...all.map(a=>a[2])],v.sel?all.findIndex(a=>a[0]===v.sel[0]&&a[1]===v.sel[1])+1:0,i=>{v.sel=i?all[i-1].slice(0,2):null;refresh();paint();});
  const box=line(panel,'sigEdit10');
  if(v.sel)({node:nodeForm,member:memberForm,load:loadForm})[v.sel[0]](box,v.sel[1]);
  const more=el('details','',panel,'stkMore');el('summary','Unos brojevima i mreža',more);const form=line(more,'sigEdit10');
  let nx=0,ny=0,a=0,b=Math.min(1,s.nodes.length-1);
  const fx=number(form,'x novog čvora (m)',0,-500,500,x=>{nx=x;}),fy=number(form,'y novog čvora (m)',0,-500,500,x=>{ny=x;});
  fx.dataset.brojLocal=fy.dataset.brojLocal='';// guarded by the button below, not part of the work
  button(form,'Dodaj čvor',()=>{if([fx,fy].some(f=>f.hasAttribute('aria-invalid')))return report('Ispravi koordinate novog čvora.');if(s.nodes.some(n=>Math.hypot(n.x-nx,n.y-ny)<1e-6))return report('Na tom mjestu već je čvor.');v.sel=['node',s.nodes.length];if(change('Dodan čvor',n=>{n.nodes.push(N(nx,ny));}))NosaciPlatno.fit(s);paint();});
  if(s.nodes.length>1){
   const names=s.nodes.map((_,i)=>letter(i));select(form,'Štap od čvora',names,a,i=>{a=i;});select(form,'Štap do čvora',names,b,i=>{b=i;});
   button(form,'Dodaj štap',()=>{if(a===b||joined(s,a,b))return report('Odaberi dva različita čvora koji još nisu spojeni.');v.sel=null;addMember(a,b);});
  }
  select(form,'Razmak mreže',GRIDS.map(g=>fmt(g)+' m'),GRIDS.indexOf(s.grid),i=>{s.grid=GRIDS[i];save('Razmak mreže');});
  if(!v.sel)el('small','Odaberi element na ploči ili u popisu. Jedinice: m, kN, kNm, kN/m.',box);
 }
 const direct=(a,b,A,D)=>D.x<A.x-1e-9||Math.abs(D.x-A.x)<1e-9&&D.y<A.y?[b,a]:[a,b];// start is the left or lower node
 function addMember(a,b){return change('Dodan štap',n=>{const [p,q]=direct(a,b,n.nodes[a],n.nodes[b]);n.members.push({a:p,b:q,ha:false,hb:false,...lastSection()});});}
 const lastSection=()=>{const m=s.members.at(-1);return m?{n:m.n,E:m.E,A:m.A,I:m.I}:secOf(ipe);};
 const addLoad=(label,load)=>{v.sel=['load',s.loads.length];v.tool=0;openTab=0;return change(label,n=>{n.loads.push(load);});};
 function nodeForm(box,i){
  const n=s.nodes[i],set=(label,key,x)=>change(label,q=>{const L=lengths(q);if((key==='x'||key==='y')&&q.nodes.some((o,j)=>j!==i&&Math.hypot(o.x-(key==='x'?x:n.x),o.y-(key==='y'?x:n.y))<1e-6)){report('Na tom mjestu već je čvor.');return false;}q.nodes[i][key]=x;rescale(q,L);});
  number(box,'x (m)',n.x,-500,500,x=>set('Pomaknut čvor','x',x));number(box,'y (m)',n.y,-500,500,x=>set('Pomaknut čvor','y',x));
  select(box,'Oslonac',SUPPORTS,n.s,x=>set('Oslonac: '+SUPPORTS[x],'s',x));
  if(n.s===3)number(box,'Kut ravnine ležaja (°)',n.g||0,-180,180,x=>set('Kut ležaja','g',x));
  const r=line(box);button(r,'Zglob u čvoru',()=>set(n.h?'Uklonjen zglob':'Dodan zglob','h',!n.h),!!n.h);
  button(r,'+ Sila',()=>addLoad('Dodana sila',F('n',i,10)));button(r,'+ Moment',()=>addLoad('Dodan moment',{k:'M',at:'n',i,d:0,v:10}));
  button(r,'Ukloni čvor',()=>{v.sel=null;change('Uklonjen čvor',q=>{dropNode(q,i);});});
 }
 function memberForm(box,i){
  const m=s.members[i],set=(label,fn)=>change(label,q=>{fn(q.members[i],q);}),L=length(s,m),known=PRESETS.findIndex(p=>p.n===m.n&&p.E===m.E&&p.A===m.A&&p.I===m.I);
  el('small','Duljina '+fmt(L)+' m. x se mjeri od čvora '+letter(m.a)+', donja strana je iscrtkana.',box);
  const r=line(box);
  button(r,'+ Sila',()=>addLoad('Dodana sila',F('m',i,10,-90,r6(L/2))));button(r,'+ Moment',()=>addLoad('Dodan moment',{k:'M',at:'m',i,d:r6(L/2),v:10}));button(r,'+ Opterećenje q',()=>addLoad('Dodano opterećenje',Q(i,L,5)));
  select(box,'Presjek štapa',[...PRESETS.map(p=>p.n),'Vlastiti'],known<0?PRESETS.length:known,x=>{if(x<PRESETS.length)set('Presjek '+PRESETS[x].n,q=>Object.assign(q,secOf(PRESETS[x])));});
  number(box,'E (GPa)',m.E,.001,10000,x=>set('Modul elastičnosti',q=>{q.E=x;q.n='Vlastiti';}));number(box,'A (cm²)',m.A,.001,1e7,x=>set('Ploština',q=>{q.A=x;q.n='Vlastiti';}));number(box,'I (cm⁴)',m.I,.0001,1e11,x=>set('Moment tromosti',q=>{q.I=x;q.n='Vlastiti';}));
  const w=line(box);button(w,'Presjek na sve štapove',()=>change('Presjek na svim štapovima',q=>{for(const o of q.members)Object.assign(o,{n:m.n,E:m.E,A:m.A,I:m.I});}));
  button(w,'Zglob na početku',()=>set('Zglob na štapu',q=>{q.ha=!q.ha;}),!!m.ha);button(w,'Zglob na kraju',()=>set('Zglob na štapu',q=>{q.hb=!q.hb;}),!!m.hb);
  button(w,'Zamijeni početak i kraj',()=>change('Zamijenjen smjer štapa',q=>{const o=q.members[i];[o.a,o.b,o.ha,o.hb]=[o.b,o.a,o.hb,o.ha];for(const l of q.loads)if(l.i===i&&(l.k==='q'||l.at==='m')){if(l.k==='q'){[l.d1,l.d2,l.q1,l.q2]=[Math.max(0,r6(L-l.d2)),l.d1?r6(L-l.d1):L,l.q2,l.q1];if(l.dir===1){l.q1*=-1;l.q2*=-1;}}else l.d=clamp(r6(L-l.d),0,L);}}));
  button(w,'Ukloni štap',()=>{v.sel=null;change('Uklonjen štap',q=>{dropMember(q,i);});});
 }
 function loadForm(box,i){
  const l=s.loads[i],set=(label,fn)=>change(label,q=>{fn(q.loads[i]);}),L=l.k==='q'||l.at==='m'?length(s,s.members[l.i]):0,from=L?letter(s.members[l.i].a):'';
  if(l.k==='q'){
   number(box,'q na početku (kN/m)',l.q1,-1e6,1e6,x=>set('Iznos opterećenja',q=>{q.q1=x;}));number(box,'q na kraju (kN/m)',l.q2,-1e6,1e6,x=>set('Iznos opterećenja',q=>{q.q2=x;}));
   const top=Math.abs(l.q1)>Math.abs(l.q2)?l.q1:l.q2||5,r=line(box);
   button(r,'Jednoliko',()=>set('Jednoliko opterećenje',q=>{q.q1=q.q2=top;}),l.q1===l.q2);button(r,'Trokut prema kraju',()=>set('Trokutno opterećenje',q=>{q.q1=0;q.q2=top;}),!l.q1&&!!l.q2);button(r,'Trokut prema početku',()=>set('Trokutno opterećenje',q=>{q.q1=top;q.q2=0;}),!!l.q1&&!l.q2);
   number(box,'Od, mjereno od '+from+' (m)',l.d1,0,L,x=>set('Početak opterećenja',q=>{q.d1=x;}));number(box,'Do, mjereno od '+from+' (m)',l.d2,0,L,x=>set('Kraj opterećenja',q=>{q.d2=Math.abs(x-L)<1e-5?L:x;}));
   select(box,'Smjer',['Dolje, po duljini štapa','Okomito na štap','Dolje, po tlocrtu (snijeg)','Desno, po duljini štapa'],l.dir,x=>set('Smjer opterećenja',q=>{q.dir=x;}));
  }else{
   number(box,l.k==='F'?'Iznos (kN)':'Iznos (kNm), + suprotno od kazaljke',l.v,-1e6,1e6,x=>set('Iznos',q=>{q.v=x;}));
   if(l.k==='F'){const G=[-90,90,0,180],g=G.indexOf(l.g);select(box,'Smjer',['Dolje','Gore','Desno','Lijevo','Pod kutom'],g<0?4:g,x=>set('Smjer sile',q=>{q.g=x<4?G[x]:-45;}));if(g<0)number(box,'Kut od osi x (°)',l.g,-360,360,x=>set('Kut sile',q=>{q.g=x;}));}
   if(L)number(box,'Udaljenost od '+from+' (m)',l.d,0,L,x=>set('Položaj',q=>{q.d=x;}));
  }
  button(line(box),'Ukloni opterećenje',()=>{v.sel=null;change('Uklonjeno opterećenje',q=>{q.loads.splice(i,1);});});
 }
 function table(parent,title,head,body){
  const w=line(parent,'stkTable');w.tabIndex=0;w.setAttribute('role','region');w.setAttribute('aria-label',title);const t=el('table','',w);el('caption',title,t);const h=el('tr','',el('thead','',t));
  for(const x of head){const c=el('th','',h);rich(x,c);c.scope='col';}
  const b=el('tbody','',t);for(const r of body){const tr=el('tr','',b);r.forEach((x,i)=>{const c=el(i?'td':'th','',tr);if(!i)c.scope='row';rich(String(x),c);});}
  if(w.scrollWidth>w.clientWidth+1){w.classList.add('stkWide');el('small','Povuci tablicu ulijevo za ostale stupce.',parent,'stkMoreCols');}
 }
 // "A_x" becomes A with a subscript.
 function rich(t,parent){t.split(/_([A-Za-z0-9]+)/).forEach((x,i)=>{if(x)i%2?el('sub',x,parent):parent.append(x);});}
 function trouble(res){const b=line(panel,'stkBad');el('strong',NosaciPlatno.status(res),b);el('p',res.message,b);if(res.degree<0)el('small','n = '+res.count.unknowns+' nepoznanica − '+res.count.equations+' jednadžbi, stupnjeva slobode mehanizma: '+(-res.degree)+'. Iscrtkano je prikazano kako se konstrukcija može pomaknuti.',b);}
 function results(){
  const res=solved(s);if(!res.ok)return trouble(res);
  const t=rows(s,res);el('strong',NosaciPlatno.status(res),panel);
  table(panel,'Reakcije',['Reakcija','Iznos','Jedinica'],t.reactions);table(panel,res.truss?'Sile u štapovima':'Najveće i najmanje vrijednosti',t.head.map(h=>h||'Vrsta'),t.members);
  const box=line(panel,'sigEdit10'),k=v.probe?.k??(v.sel?.[0]==='member'?v.sel[1]:0),L=res.members[k].L;
  select(box,'Očitaj presjek na štapu',s.members.map((_,i)=>memberName(s,i)),k,i=>{v.probe={k:i,x:res.members[i].L/2};refresh();paint();});
  const lab=el('label','',box,'f10field'),txt=el('span','',lab),q=el('input','',lab);q.type='range';q.min=0;q.max=200;q.step=1;q.value=Math.round((v.probe?.k===k?v.probe.x:L/2)/L*200);q.setAttribute('aria-label','Položaj presjeka na štapu');
  const read=el('output','',box,'sigRead10'),sync=()=>{const x=L*q.value/200,m=res.members[k],z=1e-7*res.scale,f=key=>{const a=at(m,key,x,true),b=at(m,key,x),n=y=>fmt(Math.abs(y)<z?0:y);return Math.abs(a-b)>1e-6*res.scale?n(a)+' | '+n(b):n(b);};
   txt.textContent='x = '+fmt(x)+' m od čvora '+letter(m.a);read.textContent='N = '+f('N')+' kN\nV = '+f('V')+' kN\nM = '+f('M')+' kNm\nprogib = '+fmt(at(m,'w',x)*1000,3)+' mm';};
  q.oninput=()=>{v.probe={k,x:L*q.value/200};sync();paint();};sync();
  const r=line(box);button(r,'Izvezi PNG',()=>{if(!Broj13.refused(panel,report))canvas10('beams',s,2400).toBlob(b=>{if(b)download(b,'Statika.png');});});button(r,'Izvezi CSV',()=>{if(!Broj13.refused(panel,report))Studiji.exportState('beams',s);});button(r,'Tablica u bilježnicu',()=>{if(!Broj13.refused(panel,report))insert(t,res);});
  el('small','Predznaci: N > 0 je vlak. V > 0 zakreće odrezani dio u smjeru kazaljke na satu. M > 0 rasteže donju (iscrtkanu) stranu, a dijagram M crta se na vlačnoj strani. Reakcije: desno, gore i suprotno od kazaljke su pozitivne. U tablici je w progib okomito na štap, negativan prema dolje.',panel);note();
 }
 function note(){el('small','Rezultati služe za učenje i nisu dokaz nosivosti. Vrijede teorija malih pomaka i linearno elastičan materijal, bez utjecaja posmika, izvijanja i vlastite težine.',panel,'stkNote');}
 // Result lines go to the end of the note, with the table picture of this sheet if the text does not show it yet.
 function insert(t,res){
  if(typeof editor==='undefined'||doc===sample)return;
  s.show=5;if(!commit('Tablica rezultata'))return;
  const n=paperID,has=!!editor.querySelector('[data-fig="'+n+'"]');if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  el('h3','Statika nosača: rezultati',editor);const ul=el('ul','',editor);
  el('li','Reakcije: '+t.reactions.map(r=>r[0].replace('_','')+' = '+r[1]+' '+r[2]).join('; '),ul);
  for(const r of t.members)el('li','Štap '+r[0]+': '+(res.truss?'S = '+r[1]+' kN'+(r[2]?' ('+r[2]+')':''):'N = '+r[1]+' kN; V od '+r[3]+' do '+r[2]+' kN; M od '+r[5]+' do '+r[4]+' kNm; progib '+r[6]+' mm'),ul);
  if(!has){const f=document.createElement('template');f.innerHTML=Draft.figure(n)+'<p><br></p>';editor.append(f.content);}
  for(const x of editor.querySelectorAll('h3,ul,li'))if(!x.className)x.removeAttribute('class');
  recordText('figure');refreshArt(n);refresh();paint();report('Rezultati'+(has?'':' i slika tablice')+' su na kraju teksta u bilježnici.',true);
 }
 function working(){
  const res=solved(s);if(!res.ok)return trouble(res);
  for(const q of NosaciPostupak.working(s,res)){
   const b=el('section','',panel,'stkWork');el('h3',q.title,b);if(q.note)el('small',q.note,b);
   for(const t of q.steps){const d=line(b,'stkStep');if(t.title)el('strong',t.title,d);for(const e of t.eq)rich(e,el('p','',d));if(t.result)rich(t.result,el('p','',d,'stkResult'));}
  }
  note();
 }
 function section(){
  const q=s.section,part=q.parts[q.i],sec=NosaciPostupak.section(q.parts),names=['Pravokutnik','Krug','Trokut'],keep=structuredClone(q);
  // An invalid cross-section is refused and the last valid one stays.
  const set=(label,fn)=>{fn(q);if(!NosaciPostupak.section(q.parts)){Object.assign(q,keep);report('Ploština presjeka mora ostati veća od nule.');refresh();return false;}report('');save(label);return true;};
  select(panel,'Gotov oblik',['Odaberi oblik',...Object.keys(SHAPES)],0,i=>{if(i)set('Presjek: '+Object.keys(SHAPES)[i-1],x=>{x.parts=Object.values(SHAPES)[i-1]();x.i=0;});});
  select(panel,'Dio presjeka',q.parts.map((x,i)=>(i+1)+'. '+names[x.t]+(x.neg?' (otvor)':'')),q.i,i=>{q.i=i;refresh();paint();});
  const box=line(panel,'sigEdit10'),f=(t,key,min=-10000)=>number(box,t,part[key],min,10000,x=>set('Mjere presjeka',()=>{part[key]=x;if(part.t===1&&key==='b')part.h=x;}));
  if(part.t===1){f('Promjer (mm)','b',.1);f('Središte y (mm)','x');f('Središte z (mm)','y');}
  else{f('Širina b (mm)','b',.1);f('Visina h (mm)','h',.1);f('Lijevi rub y (mm)','x');f('Donji rub z (mm)','y');if(part.t===2){part.e??=part.b/2;f('Vrh od lijevog kraja (mm)','e');}}
  const r=line(box);button(r,'Otvor (oduzmi)',()=>set(part.neg?'Puni dio':'Otvor',()=>{part.neg=!part.neg;}),!!part.neg);
  if(q.parts.length>1)button(r,'Ukloni dio',()=>set('Uklonjen dio presjeka',x=>{x.parts.splice(x.i,1);x.i=0;}));
  number(box,'Moment M (kNm)',q.M,-1e6,1e6,x=>set('Moment za naprezanje',()=>{q.M=x;}));number(box,'Uzdužna sila N (kN)',q.N,-1e6,1e6,x=>set('Sila za naprezanje',()=>{q.N=x;}));
  const res=solved(s),w=line(box);
  if(res.ok)button(w,'Uzmi najveći M s nosača',()=>{let best=0;for(const m of res.members){const e=Nosaci.extremes(m,'M');for(const x of [e.max.v,e.min.v])if(Math.abs(x)>Math.abs(best))best=x;}set('Moment s nosača',()=>{q.M=Math.abs(best)<1e-7*res.scale?0:r6(best);});});
  if(sec&&s.members.length)button(w,'Presjek na sve štapove',()=>change('Vlastiti presjek na štapovima',x=>{for(const m of x.members)Object.assign(m,{n:'Vlastiti',A:sec.A/100,I:sec.Iy/1e4});}));
  if(sec)button(w,'Izvezi PNG',()=>{if(!Broj13.refused(panel,report))canvas10('beams',s,2400).toBlob(b=>{if(b)download(b,'Presjek.png');});});
  if(!sec)return;
  table(panel,'Težište i Steinerov poučak',['Dio','A (cm²)','z_i (mm)','I_0 (cm⁴)','A·d² (cm⁴)'],sec.rows.map((x,i)=>[i+1,fmt(x.A/100),fmt(x.z),fmt(x.Iy/1e4),fmt(x.A*x.dz*x.dz/1e4)]));
  const st=NosaciPostupak.stress(sec,q.M,q.N),b=el('section','',panel,'stkWork'),p=t=>rich(t,el('p','',b));el('h3','Postupak',b);
  p('z_T = Σ(A·z_i) / ΣA = '+fmt(sec.z)+' mm od ishodišta');p('I_y = Σ(I_0 + A·d²) = '+fmt(sec.Iy/1e4)+' cm⁴');p('W_dolje = I_y / '+fmt(sec.bottom)+' mm = '+fmt(sec.Wb/1e3)+' cm³,  W_gore = I_y / '+fmt(sec.top)+' mm = '+fmt(sec.Wt/1e3)+' cm³');
  if(sec.Iyz)p('Osi y i z nisu glavne: I_yz = '+fmt(sec.Iyz/1e4)+' cm⁴, I_1 = '+fmt(sec.I1/1e4)+' cm⁴, I_2 = '+fmt(sec.I2/1e4)+' cm⁴, kut glavne osi '+fmt(sec.angle)+'°. Zato σ = M/W ne vrijedi, nego se računa σ(y, z) s I_y, I_z i I_yz.');
  else if(q.M)p('σ_dolje = '+(q.N?'N/A + ':'')+'M / W_dolje = '+fmt(st.at(sec.y,sec.z-sec.bottom))+' MPa,  σ_gore = '+(q.N?'N/A − ':'−')+'M / W_gore = '+fmt(st.at(sec.y,sec.z+sec.top))+' MPa');
  el('small','M > 0 rasteže donji rub. Vlak je pozitivan. E štapova ostaje isti kad presjek preneseš na nosač. Dijelovi se ne smiju preklapati, osim otvora u punom dijelu.',panel);note();
 }
 function refresh(){drawTools();drawPanel();}
 // ---- pointer ----
 let drag=null;
 const reach=()=>clamp(11*600/Math.max(1,canvas.clientWidth||600),14,26);
 const snap=(x,y)=>[r6(Math.round(x/s.grid)*s.grid),r6(Math.round(y/s.grid)*s.grid)];
 function nodeAt(px,py,skip=-1){let best=null,d=reach();s.nodes.forEach((n,i)=>{const [a,b]=toCanvas(s,n.x,n.y),q=Math.hypot(a-px,b-py);if(i!==skip&&q<d){d=q;best=i;}});return best;}
 function memberAt(px,py){
  let best=null,d=reach();
  s.members.forEach((m,i)=>{const a=toCanvas(s,s.nodes[m.a].x,s.nodes[m.a].y),b=toCanvas(s,s.nodes[m.b].x,s.nodes[m.b].y),L2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=clamp(((px-a[0])*(b[0]-a[0])+(py-a[1])*(b[1]-a[1]))/L2,0,1),q=Math.hypot(a[0]+t*(b[0]-a[0])-px,a[1]+t*(b[1]-a[1])-py);if(q<d){d=q;const L=length(s,m),g=Math.round(t*L/s.grid)*s.grid;best={i,d:clamp(r6(g>L?L:g),0,L),L};}});
  return best;
 }
 function loadAt(px,py){
  let best=null,d=reach()+4;
  if(!s.show)s.loads.forEach((l,i)=>{let [a,b]=toCanvas(s,...place(s,l));if(l.k==='F'){const [cx,cy]=Nosaci.cis(l.g),q=l.v<0?-1:1;a-=cx*q*32;b+=cy*q*32;}else if(l.k==='q'){if(l.dir===3)a-=(l.q1+l.q2<0?-1:1)*22;else b-=(l.q1+l.q2<0?-1:1)*22;}else b-=17;const q=Math.hypot(a-px,b-py);if(q<d){d=q;best=i;}});
  return best;
 }
 // A node for a tool: an existing one, or a new one that splits the member under the pointer.
 function nodeFor(q,px,py,free){
  const i=nodeAt(px,py);if(i!==null)return i;const m=memberAt(px,py);
  if(m&&m.d>1e-6&&m.d<m.L-1e-6){Object.assign(q,Nosaci.split(q,m.i,m.d));return q.nodes.length-1;}
  if(m)return m.d<1e-6?s.members[m.i].a:s.members[m.i].b;
  if(!free)return null;const [x,y]=snap(...toWorld(s,px,py)),old=q.nodes.findIndex(n=>Math.hypot(n.x-x,n.y-y)<1e-6);if(old>=0)return old;
  q.nodes.push(N(x,y));return q.nodes.length-1;
 }
 const spot=(px,py)=>{const i=nodeAt(px,py);if(i!==null)return [s.nodes[i].x,s.nodes[i].y];const m=memberAt(px,py);if(m)return place(s,{k:'F',at:'m',i:m.i,d:m.d});return snap(...toWorld(s,px,py));};
 const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
 function link(from,to){
  return change('Dodan štap',q=>{
   const find=p=>{let i=q.nodes.findIndex(n=>Math.hypot(n.x-p[0],n.y-p[1])<1e-6);if(i<0){q.nodes.push(N(...p));i=q.nodes.length-1;}return i;},a=find(from),b=find(to);
   if(joined(q,a,b)){report('Ti su čvorovi već spojeni.');return false;}
   const [m,n]=direct(a,b,q.nodes[a],q.nodes[b]);q.members.push({a:m,b:n,ha:false,hb:false,...lastSection()});
  });
 }
 const noMember=()=>report('Ovdje nema štapa ni čvora. Dodirni bliže.');
 function use(px,py){// one tap with the tools Oslonac, Zglob, Sila, Moment, Opterećenje and Obriši
  if(v.tool===2||v.tool===3){
   let label='',i=null;const ok=change2(q=>{i=nodeFor(q,px,py,false);if(i===null)return false;const n=q.nodes[i];if(v.tool===3){n.h=!n.h;label=n.h?'Dodan zglob':'Uklonjen zglob';}else{n.s={0:2,2:3,3:1,1:0}[n.s];label='Oslonac: '+SUPPORTS[n.s];}},()=>label);
   if(!ok)return noMember();v.sel=['node',i];openTab=0;refresh();paint();return;
  }
  const m=memberAt(px,py);
  if(v.tool===6)return m?addLoad('Dodano opterećenje',Q(m.i,m.L,5)):noMember();
  if(v.tool===7){const l=loadAt(px,py),n=nodeAt(px,py);v.sel=null;if(n!==null)return change('Uklonjen čvor',q=>{dropNode(q,n);});if(l!==null)return change('Uklonjeno opterećenje',q=>{q.loads.splice(l,1);});return m?change('Uklonjen štap',q=>{dropMember(q,m.i);}):noMember();}
  const n=nodeAt(px,py),end=n!==null?n:m&&m.d<1e-6?s.members[m.i].a:m&&m.d>m.L-1e-6?s.members[m.i].b:null;
  if(end===null&&!m)return noMember();
  const where=end!==null?{at:'n',i:end,d:0}:{at:'m',i:m.i,d:m.d};
  return v.tool===4?addLoad('Dodana sila',{k:'F',...where,v:10,g:-90}):addLoad('Dodan moment',{k:'M',...where,v:10});
 }
 // change() with a label that is known only after the edit.
 function change2(fn,label){const q=structuredClone({nodes:s.nodes,members:s.members,loads:s.loads});if(fn(q)===false)return false;return change(label(),n=>{assign(n,q);});}
 canvas.onpointerdown=e=>{
  const role=Ink.input.role(e);if(drag||e.button!==0||s.show===6||role==='ignore')return;const [x,y]=point(e);report('');
  if(penHint!==fingerPans())drawTools();
  Ink.input.hold(e,pen=>{
   const d=drag;drag=null;if(!pen||!d)return;
   if(d.on&&d.kind==='pan')Object.assign(s.view,{x:d.view.x,y:d.view.y});else if(d.on&&d.before)assign(s,d.before);
   v.ghost=v.start&&{from:v.start,to:v.start};paint();
  });
  if(role==='navigate'&&!s.show){canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x,y,kind:'pan',view:{...s.view}};return;}
  if(v.tool>1&&!s.show){
   e.preventDefault();if(e.pointerType!=='touch')return use(x,y);
   // A touch acts when it lifts: until then it may be a palm, which a pen takes over.
   canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x,y,kind:'tap'};return;
  }
  canvas.setPointerCapture(e.pointerId);
  if(v.tool===1&&!s.show){const from=spot(x,y);drag={id:e.pointerId,kind:'link',from,moved:false};v.ghost={from:v.start||from,to:from};paint();return;}
  const n=nodeAt(x,y),l=n===null?loadAt(x,y):null,m=n===null&&l===null?memberAt(x,y):null;
  v.sel=n!==null?['node',n]:l!==null?['load',l]:m?['member',m.i]:null;
  if(m&&s.show)v.probe={k:m.i,x:m.d};
  if(openTab!==4)if(v.sel&&!s.show)openTab=0;else if(m&&openTab!==2)openTab=1;
  drag={id:e.pointerId,x,y,kind:n!==null&&!s.show?'node':l!==null&&s.loads[l].k!=='q'&&s.loads[l].at==='m'?'load':v.sel?'none':'pan',i:n??l,view:{...s.view},before:structuredClone({nodes:s.nodes,members:s.members,loads:s.loads})};
  refresh();paint();
 };
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;const [x,y]=point(e),d=drag;
  if(d.kind==='link'){const to=spot(x,y);if(!same(to,d.from))d.moved=true;v.ghost={from:d.moved?d.from:v.start||d.from,to};paint();return;}
  if(!d.on&&Math.hypot(x-d.x,y-d.y)<6)return;d.on=true;const k=scaleOf(s);
  if(d.kind==='pan'){s.view.x=clamp(d.view.x-(x-d.x)/k,-5000,5000);s.view.y=clamp(d.view.y+(y-d.y)/k,-5000,5000);}
  else if(d.kind==='node'){
   const o=d.before.nodes[d.i],[a,b]=toCanvas(s,o.x,o.y),[nx,ny]=snap(...toWorld(s,a+x-d.x,b+y-d.y));
   if(s.nodes.some((n,j)=>j!==d.i&&Math.hypot(n.x-nx,n.y-ny)<1e-6)||Math.abs(nx)>500||Math.abs(ny)>500)return;
   assign(s,structuredClone(d.before));const L=lengths(s);s.nodes[d.i].x=nx;s.nodes[d.i].y=ny;rescale(s,L);
  }else if(d.kind==='load'){const l=s.loads[d.i],m=s.members[l.i],A=s.nodes[m.a],D=s.nodes[m.b],L=length(s,m),t=((x-d.x)/k*(D.x-A.x)-(y-d.y)/k*(D.y-A.y))/L;l.d=clamp(r6(Math.round((d.before.loads[d.i].d+t)/s.grid)*s.grid),0,L);}
  paint();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;const d=drag,done=e.type==='pointerup';drag=null;
  if(d.kind==='tap'){if(done)use(d.x,d.y);return;}
  if(d.kind==='link'){
   const [x,y]=done?point(e):[0,0],to=done?spot(x,y):d.from;v.ghost=null;
   if(!done){v.start=null;paint();return;}
   if(d.moved){v.start=null;if(!same(d.from,to))link(d.from,to);else paint();return;}
   if(!v.start){v.start=d.from;v.ghost={from:d.from,to:d.from};paint();report('Početak je postavljen. Dodirni sljedeću točku, ili istu za kraj.',true);return;}
   const from=v.start;if(same(from,to)){v.start=null;report('');paint();return;}
   if(link(from,to)){v.start=to;v.ghost={from:to,to};paint();report('Dodirni sljedeću točku, ili istu za kraj.',true);}return;
  }
  if(!d.on)return;
  if(d.kind==='node'||d.kind==='load'){
   const next=structuredClone({nodes:s.nodes,members:s.members,loads:s.loads});assign(s,d.before);
   if(!done){refresh();paint();return;}change(d.kind==='node'?'Pomaknut čvor':'Pomaknuto opterećenje',q=>{assign(q,next);});
  }
 };
 refresh();paint();
 return ()=>{stopSteps?.();canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;views.delete(s);};
}
registerStudio10('beams',{initial,valid,mount,example,describe,build,paint(c,s){NosaciPlatno.paint(c,s,views.get(s)||{});}});
Studiji.exporter('beams',s=>{const t=csv(s),mark=Pro10.remark(s);if(!t){alert(solve(s).message);return;}download(new Blob([t+(mark?'\r\n'+mark+'\r\n':'')],{type:'text/csv;charset=utf-8'}),'Statika.csv');});
if(typeof module!=='undefined')module.exports={EXAMPLES,SHAPES,build,initial,valid,example,describe,rescale,weld,ours,dropNode,dropMember,csv};
})();
