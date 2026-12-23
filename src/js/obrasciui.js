'use strict';
// Studio Stručni obrasci: the map of links (canvas) and the four screens. Rules in obrasci.js, templates in obrascipredlosci.js, output in obrasciizlaz.js.
const ObrasciUI=(()=>{
const O=Obrasci,I=ObrasciIzlaz,{rows,links,val,code}=O;
const DARK={bg:'#12161b',fg:'#f2f1e9',dim:'#acb4bc',line:'#66727f',box:'#1d242c',edge:'#46525e',gold:'#dec18a',on:'#2b2a22'},LIGHT={bg:'#ffffff',fg:'#1b1e22',dim:'#565e66',line:'#8b949c',box:'#f4f5f6',edge:'#b9c0c6',gold:'#85600f',on:'#f6ecd6'};
const template=id=>O.templates.get(id),size=n=>typeof Pristup13!=='undefined'?Math.max(n,Pristup13.najmanjiTekst()):n;

// ----- map
const joined=(s,p,r)=>Object.keys(r.l).length>0||O.get(s).parts.some(q=>q.links?.some(l=>l.to===p)&&O.back(s,q.id,p,r.id).length);
// Boxes and lines of the map for the smallest readable text. Lines join neighbouring columns; the table under the map names the rest.
function layout(s,font){
 const t=O.get(s),cols=t.columns,W=600,pad=12,gapX=cols.length>3?22:38,w=(W-2*pad-gapX*(cols.length-1))/cols.length,boxes=[],heads=[],at=new Map(),row=font+10;
 cols.forEach((parts,c)=>{
  const x=pad+c*(w+gapX),share=(360-10)/parts.length;
  parts.forEach((p,k)=>{
   const top=8+k*share,list=rows(s,p),room=share-font-14;
   heads.push({x,y:top+font,w,text:O.part(t,p).short||O.part(t,p).name});
   if(!list.length){heads.push({x,y:top+2*font+12,w,text:'prazno',dim:true});return;}
   const per=Math.max(1,Math.floor(room/row)),lanes=Math.min(w/(font*2.7)>=2?2:1,Math.ceil(list.length/per)),fits=per*lanes,shown=list.length>fits?fits-1:list.length;
   const deep=Math.ceil((list.length>fits?fits:list.length)/lanes),h=Math.min(lanes>1?row:62,room/deep),bw=(w-(lanes-1)*6)/lanes;
   list.slice(0,shown).forEach((r,i)=>{const b={p,r,c,x:x+(i%lanes)*(bw+6),y:top+font+10+Math.floor(i/lanes)*h,w:bw,h:h-5,wide:lanes===1,id:r.id};boxes.push(b);at.set(r.id,b);});
   if(shown<list.length)heads.push({x:x+(shown%lanes)*(bw+6),y:top+font+10+Math.floor(shown/lanes)*h+font+1,w:bw,text:'+ '+(list.length-shown),dim:true});
  });
 });
 const lines=[];
 for(const b of boxes)for(const ids of Object.values(b.r.l))for(const id of ids){const q=at.get(id);if(q&&Math.abs(q.c-b.c)===1)lines.push(b.c<q.c?[b,q]:[q,b]);}
 return {boxes,heads,lines};
}
// Everything a chosen entry leads to, to the left and to the right of it.
function chain(s,id){
 const t=O.get(s),place=new Map(),near=new Map(),out=new Set([id]);
 t.columns.forEach((ps,c)=>ps.forEach(p=>rows(s,p).forEach(r=>{place.set(r.id,c);near.set(r.id,[]);})));
 for(const ps of t.columns)for(const p of ps)for(const r of rows(s,p))for(const ids of Object.values(r.l))for(const q of ids)if(place.has(q)&&Math.abs(place.get(q)-place.get(r.id))===1){near.get(r.id).push(q);near.get(q).push(r.id);}
 for(const dir of [-1,1]){const todo=[id];while(todo.length){const a=todo.pop();for(const b of near.get(a)||[])if(place.get(b)-place.get(a)===dir&&!out.has(b)){out.add(b);todo.push(b);}}}
 return out;
}
let live=null,chosen=0;// the open canvas and the entry chosen on it; neither is part of the saved state
function paint(c,s){
 const k=s.light?LIGHT:DARK,font=size(13);c.fillStyle=k.bg;c.fillRect(0,0,600,360);c.textBaseline='alphabetic';
 const say=(t,x,y,w,color,style='')=>{c.font=style+' '+font+'px DM, sans-serif';c.fillStyle=color;let q=t;while(q.length>1&&c.measureText(q).width>w)q=q.slice(0,q.endsWith('…')?-2:-1).trimEnd()+'…';c.fillText(q,x,y);};
 const t=O.get(s);
 if(!t){let y=60;say('Odaberi obrazac',30,y,540,k.fg,'bold');for(const q of O.templates.values()){y+=font+22;say(q.field+': '+q.name.toLowerCase(),30,y,540,k.dim);}return;}
 const m=layout(s,font),on=c.canvas===live&&chosen&&m.boxes.some(b=>b.id===chosen)?chain(s,chosen):null;
 for(const h of m.heads)say(h.text,h.x,h.y,h.w,h.dim?k.dim:k.gold,h.dim?'':'bold');
 for(const [a,b] of [...m.lines].sort((p,q)=>on?(on.has(p[0].id)&&on.has(p[1].id))-(on.has(q[0].id)&&on.has(q[1].id)):0)){
  const hot=on&&on.has(a.id)&&on.has(b.id),x=a.x+a.w,y=a.y+a.h/2,X=b.x,Y=b.y+b.h/2,mid=(x+X)/2;
  c.strokeStyle=hot?k.gold:k.edge;c.lineWidth=hot?2.4:1.3;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(mid,y,mid,Y,X,Y);c.stroke();
 }
 for(const b of m.boxes){
  const hot=on?.has(b.id),free=!joined(s,b.p,b.r),name=code(s,b.p,b.id);
  c.beginPath();c.roundRect(b.x,b.y,b.w,b.h,6);c.fillStyle=hot?k.on:k.box;c.fill();c.setLineDash(free?[5,4]:[]);c.strokeStyle=hot||free?k.gold:k.line;c.lineWidth=b.id===chosen&&hot?2.6:1.2;c.stroke();c.setLineDash([]);
  // The entry in words where the box has room for them, else only its code.
  const inner=b.w-14,mark=t.mark?.(s,b.p,b.r)||'';let y=b.y+Math.min(b.h/2+font*.36,font+4);
  c.font='bold '+font+'px DM, sans-serif';const cw=c.measureText(name).width;
  say(name,b.x+7,y,inner,k.fg,'bold');if(mark&&b.wide&&inner-cw>font*3)say(mark,b.x+14+cw,y,inner-cw-7,k.gold);
  if(!b.wide||inner<font*6)continue;
  const words=O.label(s,b.p,b.r,120).split(' ');c.font=font+'px DM, sans-serif';
  while(words.length&&y+font+4<b.y+b.h-2){y+=font+2;let line=words.shift();while(words.length&&c.measureText(line+' '+words[0]).width<=inner)line+=' '+words.shift();if(words.length&&y+font+4>=b.y+b.h-2)line+=' '+words.join(' ');say(line,b.x+7,y,inner,k.dim);}
 }
}
const hit=(s,x,y)=>{const b=layout(s,size(13)).boxes.find(q=>x>=q.x-5&&x<=q.x+q.w+5&&y>=q.y-3&&y<=q.y+q.h+3);return b?b.id:0;};

// ----- screens
const TABS=[['form','Obrazac'],['map','Veze'],['check','Provjera'],['doc','Dokument']];
const START='Stručni obrazac';
// Forms are about people, so every screen where one writes says what may be written.
const PRIVACY='Upisuj samo izmišljene ili anonimizirane osobe. Sve upisano ide u kopije i izvoze koje napraviš.';
let host=null,tab='form',at='',open=0,docAt=0;// where the student is; undo mounts the studio again and must keep it
function named(){
 const base=doc.name.replace(/ \(\d+\)$/,'');
 return [START,...[...O.templates.values()].map(t=>t.start)].includes(base);
}
function mount(api){
 const {state:s,canvas,panel,tools,point,commit,report,save}=api,view=canvas.parentElement,dialog=view.closest('dialog');
 if(host!==view.parentElement){host=view.parentElement;tab='form';at='';open=docAt=chosen=0;}
 live=canvas;let wait=0,deadline=0,after=()=>{};
 const tabs=document.createElement('div');tabs.className='statTabs obrTabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Dio studija');view.before(tabs);
 const action=(parent,name,fn,cls='')=>btn(name,fn,'f10action '+cls,parent),row=parent=>el('div','',parent,'f10row');
 const group=(title,parent)=>{const b=el('section','',parent,'statBox');el('h3',title,b);return b;};
 const T=()=>O.get(s),part=()=>O.part(T(),at);
 // Typed text is kept in the state at once and saved as a step after a short pause, on leaving the field or before any other press.
 function still(){clearTimeout(wait);clearTimeout(deadline);wait=deadline=0;}
 function settle(){if(!wait)return;still();commit(part()?.name||'Unos');after();}
 // A pause saves the step; typing without one is saved every few seconds anyway.
 function typed(){clearTimeout(wait);wait=setTimeout(settle,800);if(!deadline)deadline=setTimeout(settle,5000);}
 function saved(label){still();commit(label);}
 const press=e=>{if(wait&&e.target!==document.activeElement)settle();},leave=()=>{if(document.hidden&&wait){settle();save();}},shut=()=>{if(wait){settle();save();}};
 document.addEventListener('pointerdown',press,true);document.addEventListener('visibilitychange',leave);dialog?.addEventListener('cancel',shut);

 function build(focus){
  after=()=>{};tabs.replaceChildren();panel.replaceChildren();tools.replaceChildren();view.hidden=tab!=='map'||!s.t;tabs.hidden=!s.t;
  tools.className='proTools10 obrTools';
  if(!s.t)return choose();
  if(!part())at=T().parts[0].id;
  for(const [id,name] of TABS){const b=action(tabs,name,()=>{tab=id;build(id);});b.dataset.tab=id;b.setAttribute('aria-pressed',String(tab===id));if(focus===id)b.focus({preventScroll:true});}
  tally();({form:formTab,map:mapTab,check:checkTab,doc:docTab})[tab]();
 }
 function tally(){const b=tabs.querySelector('[data-tab=check]');if(b)b.textContent='Provjera ('+O.missing(s).length+')';}

 // ----- choice of a template
 function choose(){
  el('p',PRIVACY,tools,'obrPrivacy');
  const grid=el('div','',tools,'obrPick');
  for(const t of O.templates.values()){
   const card=el('section','',grid,'obrCard'),head=el('div','',card,'obrCardHead');head.append(iconEl(t.icon));el('h3',t.name,head);el('small',t.field,card);el('p',t.about,card);
   const act=row(card);
   const start=(from,label)=>{Object.assign(s,from);if(named()&&typeof uniqueTitle==='function'){doc.name=uniqueTitle(t.start);const n=dialog?.querySelector('.proName10 strong');if(n)n.textContent=doc.name;}tab='form';at='';open=0;saved(label+': '+t.name);build('form');
    // The template list may be scrolled down: the form still opens at its top, not under the fixed header.
    if(dialog)dialog.scrollTop=0;};
   action(act,'Prazan obrazac',()=>start(O.initial(t.id),'Prazan obrazac'),'statMain').setAttribute('aria-label','Prazan obrazac: '+t.name);
   action(act,'Primjer',()=>start(t.example(),'Primjer')).setAttribute('aria-label','Primjer: '+t.name);
  }
  const tip=group('Što dobivaš uz obrazac',panel);
  for(const t of ['Stavke povezuješ jednu s drugom, pa vidiš što se na čemu temelji.','Provjera popisuje prazna i nepovezana mjesta. Ne ocjenjuje sadržaj.','Dokument se sam slaže za Word, ispis i Ducturu.','U primjerima su osobe i događaji izmišljeni.'])el('p',t,tip);
 }

 // ----- form
 function go(id,entry=0,field=null){
  tab='form';at=id;open=entry;build();
  const box=field&&tools.querySelector('[data-field="'+CSS.escape(field)+'"]'),to=box?.querySelector('input,textarea,select,button')||tools.querySelector('.obrItem[data-open] .obrHead')||tools.querySelector('.obrPart select');
  if(to){to.focus({preventScroll:true});(box||to).scrollIntoView({block:'center'});}
 }
 function control(f,o,parent,label){
  const l=el('label','',parent,'f10field');l.dataset.field=f.k;el('span',f.name,l);let e;
  if(f.kind==='pick'){
   e=el('select','',l);el('option','Odaberi',e).value='';for(const [v,t] of f.opts)el('option',t,e).value=v;e.value=o[f.k]||'';
   e.onchange=()=>{O.put(o,f,e.value);saved(label);after();};
  }else{
   e=el(f.kind==='text'?'textarea':'input','',l);if(f.kind!=='text')e.type=f.kind==='date'?'date':'text';
   if(f.kind==='text')e.rows=3;if(f.kind==='num')e.inputMode='numeric';
   // No maxlength: the browser would cut a paste without a word.
   e.value=o[f.k]||'';const fit=()=>{if(f.kind!=='text')return;e.style.height='auto';e.style.height=Math.min(420,e.scrollHeight+2)+'px';};
   const err=el('small','',l,'obrErr');err.setAttribute('role','alert');err.hidden=true;
   const complain=t=>{err.textContent=t;err.hidden=!t;};
   // `shown` is the last accepted text of the field, `before` the number or date it had when last entered or saved.
   let shown=e.value,before=shown;e.onfocus=()=>{before=o[f.k]||'';};
   e.oninput=()=>{
    const why=O.refused(f,e.value,o,s);complain(why);
    if(!why){O.put(o,f,e.value,s);shown=e.value;}
    // A number stays as typed until the field is left, so that no character disappears under the fingers.
    else if(f.kind==='num'||f.kind==='date'){if(before)o[f.k]=before;else delete o[f.k];}
    else{const at=Math.max(0,e.selectionStart-(e.value.length-shown.length));e.value=shown;e.setSelectionRange(at,at);}
    fit();typed();title();
   };
   e.onchange=()=>{
    const why=O.refused(f,e.value,o,s);
    if(why)complain(why+(o[f.k]?' Ostaje '+(f.kind==='date'?O.date(o[f.k]):o[f.k]).replace(/\.$/,'')+'.':' Polje je prazno.'));
    const v=why?o[f.k]||'':O.put(o,f,e.value,s);if(e.value!==v)e.value=v;shown=before=v;typed();settle();
   };
   requestAnimationFrame(fit);
  }
  if(f.hint){const h=el('small',f.hint,l);h.id='obrHint-'+f.k;e.setAttribute('aria-describedby',h.id);}
  return e;
 }
 let title=()=>{};
 function formTab(){
  const t=T(),p=part(),i=t.parts.indexOf(p),nav=el('div','',tools,'obrPart');title=()=>{};
  const step=(name,j)=>{const b=action(nav,name,()=>{at=t.parts[j].id;open=0;build();tools.querySelector('.obrPart select').focus({preventScroll:true});});b.disabled=!t.parts[j];return b;};
  step('Prethodni',i-1);
  const l=el('label','',nav,'f10field'),pick=el('select','',l);pick.setAttribute('aria-label','Dio obrasca');
  t.parts.forEach((q,j)=>{el('option',j+1+'. '+q.name+(q.code?' ('+rows(s,q.id).length+')':''),pick).value=q.id;});pick.value=at;pick.onchange=()=>{at=pick.value;open=0;build();tools.querySelector('.obrPart select').focus({preventScroll:true});};
  step('Sljedeći',i+1);
  el('p',PRIVACY,tools,'obrPrivacy');
  if(!p.code){const box=el('div','',tools,'obrFields');for(const f of p.fields)control(f,s.head,box,p.name);}
  else{
   const list=el('div','',tools,'obrList');
   for(const r of rows(s,p.id))item(p,r,list);
   if(!rows(s,p.id).length)el('p',(typeof p.none==='function'?p.none(s):p.none)||'Ovaj dio je prazan.',list);
   const more=action(tools,p.add,()=>{const r=O.add(s,p.id);if(!r){report(O.FULL);return;}open=r.id;saved('Dodano: '+p.one.toLowerCase());build();const e=tools.querySelector('.obrItem[data-open] :is(input,textarea)');e?.focus({preventScroll:true});e?.closest('.obrItem').scrollIntoView({block:'start'});},'statMain statWide');
   more.disabled=rows(s,p.id).length>=O.LIMITS.rows;if(more.disabled)el('small','Najviše '+O.LIMITS.rows+' stavki u jednom dijelu.',tools);
  }
  const side=el('div','',panel,'statStack');
  after=()=>{tally();side.replaceChildren();el('h3','Prazno ili nepovezano ovdje',side,'obrSide');if(t.status?.(s))el('p',t.status(s),side,'obrStatus').setAttribute('role','status');checks(side,O.missing(s).filter(m=>m.part===at),'Nema takvih mjesta koja provjera traži.');};
  after();
  const about=group(t.name,panel);el('p',t.advice,about);
  let sure=false;const swap=action(about,'Zamijeni obrazac',()=>{
   if(!sure&&!O.empty(s)){sure=true;swap.textContent='Potvrdi: isprazni ovaj obrazac';return;}
   const light=s.light;Object.assign(s,O.initial(),{light});saved('Odabir obrasca');build();report('Obrazac je ispražnjen. Vraća ga gumb Poništi promjenu.');
  });
 }
 function item(p,r,parent){
  const on=open===r.id,box=el('section','',parent,'obrItem'),head=btn('',()=>{open=on?0:r.id;build();const h=tools.querySelector('[data-id="'+r.id+'"]');h?.focus({preventScroll:true});h?.scrollIntoView({block:'nearest'});},'obrHead',box);
  head.dataset.id=r.id;head.setAttribute('aria-expanded',String(on));
  const name=()=>{head.replaceChildren(el('strong',code(s,p.id,r.id)),el('span',O.label(s,p.id,r,on?80:140)));const m=T().mark?.(s,p.id,r);if(m)el('small',m,head);};name();
  if(!on)return;
  box.dataset.open='1';title=name;const body=el('div','',box,'obrFields');
  for(const f of p.fields)control(f,r.f,body,p.one);
  body.addEventListener('change',name);
  for(const l of p.links||[])chips(l.name,'>'+l.to,l.to,l.max,q=>links(r,l.to).includes(q),(q,v)=>O.link(s,p.id,r.id,l.to,q,v),body);
  for(const q of T().parts)for(const l of q.links||[])if(l.to===p.id)chips(l.back,'<'+q.id,q.id,0,n=>links(O.find(s,q.id,n),p.id).includes(r.id),(n,v)=>O.link(s,q.id,n,p.id,r.id,v),body);
  const act=row(body),n=rows(s,p.id),i=n.indexOf(r),shift=(name,by)=>{const b=action(act,name,()=>{O.move(s,p.id,r.id,by);saved('Redoslijed');build();const h=tools.querySelector('[data-id="'+r.id+'"]');h?.focus({preventScroll:true});h?.scrollIntoView({block:'nearest'});});b.disabled=!n[i+by];};
  shift('Pomakni gore',-1);shift('Pomakni dolje',1);
  action(act,'Ukloni',()=>{O.remove(s,p.id,r.id);open=0;saved('Uklonjeno: '+p.one.toLowerCase());build();report('Stavka i njezine veze su uklonjene. Vraća ih gumb Poništi promjenu.');tools.querySelector('.obrPart select')?.focus({preventScroll:true});});
 }
 // Links as buttons that stay pressed, one for every entry of the other part.
 function chips(name,field,to,max,has,set,parent){
  const box=el('div','',parent,'statChips');box.dataset.field=field;box.setAttribute('role','group');box.setAttribute('aria-label',name);el('span',name+(max===1?' (jedna)':''),box);
  const list=rows(s,to),all=[];
  if(!list.length){const q=O.part(T(),to);action(box,'Otvori: '+q.name,()=>go(to));return;}
  const show=()=>all.forEach(([b,id])=>b.setAttribute('aria-pressed',String(has(id))));
  for(const q of list)all.push([action(box,code(s,to,q.id)+' '+O.label(s,to,q,44),()=>{if(set(q.id,!has(q.id))===false){report(O.FULL);return;}saved('Veza: '+name.toLowerCase());show();after();}),q.id]);
  show();
 }
 function checks(parent,list,none){
  if(!list.length){el('p',none,parent);return;}
  const ul=el('ul','',parent,'obrChecks');
  for(const m of list){const b=btn('',()=>go(m.part,m.id||0,m.field),'',el('li','',ul));if(m.id)el('strong',code(s,m.part,m.id),b);el('span',m.text,b);}
 }

 // ----- links
 function mapTab(){
  const t=T(),box=group('Odabrana stavka',panel),said=el('div','',box,'statStack');
  function show(){
   said.replaceChildren();api.paint();
   const found=t.columns.flat().map(p=>[p,O.find(s,p,chosen)]).find(q=>q[1]);
   if(!found){el('p','Dodirni stavku na slici ili je odaberi u popisu ispod slike. Istaknut će se sve do čega vodi. Isprekidan rub znači da stavka nema nijednu vezu.',said);return;}
   const on=chain(s,chosen),list=el('ul','',said,'obrChecks');
   for(const p of t.columns.flat())for(const r of rows(s,p))if(on.has(r.id)){const b=btn('',()=>go(p,r.id),'',el('li','',list));el('strong',code(s,p,r.id),b);el('span',O.label(s,p,r,110),b);if(r.id===chosen)b.setAttribute('aria-current','true');}
   if(on.size===1)el('p','Ova stavka nema veza sa susjednim dijelovima.',said);
  }
  canvas.onclick=e=>{const id=hit(s,...point(e));chosen=id===chosen?0:id;pick.value=String(chosen);show();};
  const line=el('div','',tools,'statPick'),l=el('label','',line,'f10field');el('span','Istakni stavku',l);const pick=el('select','',l);pick.setAttribute('aria-label','Istakni stavku');
  el('option','Nijedna',pick).value='0';for(const p of t.columns.flat()){const g=el('optgroup','',pick);g.label=O.part(t,p).name;for(const r of rows(s,p))el('option',code(s,p,r.id)+' '+O.label(s,p,r,50),g).value=String(r.id);if(!g.children.length)g.remove();}
  pick.value=String(chosen);if(pick.selectedIndex<0){pick.value='0';chosen=0;}pick.onchange=()=>{chosen=+pick.value;show();};
  toggle('Svijetla podloga (za ispis)',s.light,v=>{s.light=v;saved('Podloga');},line);
  const tr=t.trace(s),wrap=el('div','',tools,'statTable obrTrace');
  el('h3',tr.title,wrap);
  if(!tr.rows.length)el('p','Dio '+O.part(t,tr.part).name+' još je prazan.',wrap);
  else{const tb=el('table','',wrap),h=el('tr','',el('thead','',tb));for(const q of tr.head)el('th',q,h).scope='col';const b=el('tbody','',tb);for(const q of tr.rows){const e=el('tr','',b);q.forEach((c,j)=>{const d=el(j?'td':'th',c,e);if(!j)d.scope='row';});}}
  if(tr.note)el('p',tr.note,wrap);
  const png=row(tools);action(png,'Izvezi sliku (PNG)',()=>canvas10('forms',s,2400).toBlob(b=>{if(b)download(b,'Veze.png');}));el('small',Pro10.REMINDER,png);
  show();
 }
 function toggle(name,value,fn,parent){const l=el('label','',parent,'statCheck'),e=el('input','',l);e.type='checkbox';e.checked=value;el('span',name,l);e.onchange=()=>fn(e.checked);return e;}

 // ----- check
 function checkTab(){
  const list=O.missing(s);
  if(!list.length)el('p','Nema praznih ni nepovezanih mjesta koja ova provjera traži.',tools);
  for(const p of T().parts){const some=list.filter(m=>m.part===p.id);if(!some.length)continue;const box=el('section','',tools,'statBox');el('h3',p.name+' ('+some.length+')',box);checks(box,some,'');}
  const tip=group('Kako čitati popis',panel);
  for(const t of ['Popis navodi samo ono što je prazno ili nije povezano. Dodir otvara to mjesto.','Ne govori je li sadržaj točan ni koliko je dobar.','Neka mjesta možeš namjerno ostaviti prazna. Tada ih objasni u radu ako je potrebno.'])el('p',t,tip);
 }

 // ----- document
 function docTab(){
  const t=T();docAt=Math.min(docAt,t.docs.length-1);
  const bar=el('div','',tools,'statPick');
  if(t.docs.length>1){const l=el('label','',bar,'f10field');el('span','Dokument',l);const pick=el('select','',l);pick.setAttribute('aria-label','Dokument');t.docs.forEach((d,i)=>{el('option',d.name,pick).value=String(i);});pick.value=String(docAt);pick.onchange=()=>{docAt=+pick.value;build();tools.querySelector('select').focus({preventScroll:true});};}
  toggle('Napiši da su osobe i događaji izmišljeni',s.demo,v=>{s.demo=v;saved('Napomena o primjeru');build();},bar);
  const d=t.docs[docAt],list=I.blocks(s,d),n=I.gaps(list);
  const paper=el('div','',tools,'obrPage obrDoc');paper.tabIndex=0;paper.setAttribute('role','region');paper.setAttribute('aria-label','Pregled: '+d.name);I.page(list,paper);
  const out=group('Izvoz',panel);
  el('p','Prije nego što dokument nekome daš, provjeri da u njemu nema podataka o stvarnim osobama.',out);
  if(n)el('p','U dokumentu '+(n===1?'je 1 mjesto':'su '+n+' mjesta')+' za dopunu. Označena su uglatim zagradama i ostaju u izvozu.',out);
  const act=el('div','',out,'statStack');
  action(act,'Izvezi Word (DOCX)',()=>download(I.word(list),d.file+'.docx'),'statMain');
  action(act,'Ispis ili PDF',()=>I.print(list));
  action(act,'Dodaj u bilješku',()=>insert(list));
  action(act,'Kopiraj tekst',()=>copy(list,out));
  el('small','Word, ispis i PDF imaju tablice. U bilješci i u paketu za Ducturu redak tablice postaje stavka popisa.',out);
  const tip=group('Prije predaje',panel);el('p',t.advice,tip);
 }
 function insert(list){
  if(typeof editor==='undefined'||!commit('Dokument u bilješci'))return;
  if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  let ul=null;for(const q of I.paragraphs(list)){const e=document.createElement(q.style);e.textContent=q.text;if(q.style!=='li'){ul=null;editor.append(e);continue;}if(!ul)ul=editor.appendChild(document.createElement('ul'));ul.append(e);}
  recordText('figure');report('Dokument je na kraju teksta u bilješci.',true);
 }
 async function copy(list,parent){
  const text=I.plain(list),page=document.createElement('div');I.page(list,page);
  for(const c of page.querySelectorAll('th,td'))c.style.cssText='border:1px solid #808080;padding:3px 6px;text-align:left;vertical-align:top';for(const c of page.querySelectorAll('table'))c.style.borderCollapse='collapse';
  // Line breaks inside a cell or a paragraph must survive the paste.
  const html=page.innerHTML.replace(/\n/g,'<br>');
  try{
   if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write)await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})})]);
   else await navigator.clipboard.writeText(text);
   report('Kopirano. Zalijepi u svoj rad.',true);
  }catch{
   parent.querySelector('textarea')?.remove();const box=el('textarea','',parent,'statPaste');box.readOnly=true;box.value=text;box.setAttribute('aria-label','Tekst za kopiranje');box.select();report('Preglednik ne dopušta kopiranje. Kopiraj označeni tekst.');
  }
 }
 build();
 // Closing, Back and another screen all end here: what was typed is saved before the studio goes.
 return ()=>{settle();still();document.removeEventListener('pointerdown',press,true);document.removeEventListener('visibilitychange',leave);dialog?.removeEventListener('cancel',shut);tabs.remove();view.hidden=false;tools.className='proTools10';if(live===canvas)live=null;};
}
// Text documents of a state for the .ductura package: every document the student has started.
function texts(s){const t=O.get(s);return !t||O.empty(s)?[]:t.docs.filter(d=>!d.ready||d.ready(s)).map(d=>({title:d.name,paragraphs:I.paragraphs(I.blocks(s,d))}));}
// The three steps of the example note: the facts, the links, the finished case.
function example(){
 const full=()=>template('law').example(),facts=full(),half=full();
 for(const k of ['questions','norms','apps','concl','claims'])delete facts.rows[k];
 for(const k of ['concl','claims'])delete half.rows[k];
 return [facts,half,full()];
}
function describe(s){
 const t=O.get(s);if(!t)return {title:'Odabir obrasca: '+[...O.templates.values()].map(q=>q.name.toLowerCase()).join(', ')+'.',head:[],rows:[]};
 const tr=t.trace(s);return {title:t.name+'. '+tr.title+(tr.rows.length?'':': još nema stavki')+'.',head:tr.head,rows:tr.rows};
}
registerStudio10('forms',{initial:()=>O.initial(),valid:O.valid,trim:O.trim,mount,paint,example,describe,texts});
return {START,layout,chain,paint,texts,example,describe};
})();
if(typeof module!=='undefined')module.exports=ObrasciUI;
