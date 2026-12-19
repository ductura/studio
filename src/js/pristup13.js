'use strict';
// Pristupačnost V13 (P-024 do P-035). Učitava se pred pwa12.js.
const Pristup13=(()=>{
 const broj=n=>Number(Number(n).toFixed(2)).toLocaleString('hr-HR');
 // P-026: tekstualni ekvivalent studija (tablica ili sažetak) uz platno.
 function tablica(opis,naslov,zaglavlje,redovi){
  const t=document.createElement('table'),c=document.createElement('caption');c.textContent=naslov;t.append(c);
  const h=t.createTHead().insertRow();for(const x of zaglavlje){const th=document.createElement('th');th.scope='col';th.textContent=x;h.append(th);}
  const b=t.createTBody();for(const r of redovi){const tr=b.insertRow();r.forEach((x,i)=>{const td=document.createElement(i?'td':'th');if(!i)td.scope='row';td.textContent=x;tr.append(td);});}
  opis.replaceChildren(t);
 }
 function sazetak(s){
  const d=[];
  for(const [k,v] of Object.entries(s||{})){
   if(typeof v==='number')d.push(k+' '+broj(v));
   else if(typeof v==='boolean')d.push(k+' '+(v?'da':'ne'));
   else if(typeof v==='string'&&v.length<=60)d.push(k+' '+v);
   else if(Array.isArray(v))d.push(k+': '+v.length+' stavki');
  }
  return d.slice(0,24).join(', ');
 }
 function opisi(canvas,key,s,naslov){
  if(!canvas||!canvas.isConnected||!s)return;
  let o=canvas.__opis13;
  if(!o||!o.isConnected){o=document.createElement('div');o.className='srOnly13';o.id='opis13_'+Math.random().toString(36).slice(2,8);canvas.after(o);canvas.__opis13=o;canvas.setAttribute('aria-describedby',o.id);}
  canvas.setAttribute('role','img');
  try{
   if(key==='economy'&&Array.isArray(s.rows)){
    let saldo=+s.start||0;
    const redovi=s.rows.map((r,i)=>{
     const q=Math.round(r[0]*(s.volume??100)/100),prihod=q*r[1],rashod=r[3]+r[2]*q,rez=prihod-rashod;saldo+=rez;
     return [(i+1)+'. mjesec',broj(prihod)+' €',broj(rashod)+' €',broj(rez)+' €',broj(saldo)+' €'];
    });
    tablica(o,'Prihodi, rashodi i stanje novca po mjesecima',['Mjesec','Prihodi','Rashodi','Rezultat','Stanje'],redovi);
   }else if(key==='math'&&typeof s.a==='number'){
    const f=x=>[s.a*x*x+s.b*x+s.c,s.a*x+s.b,s.a*Math.sin(s.b*x)+s.c][s.fn];
    if(s.fn===3)o.textContent='Prazna koordinatna mreža.';
    else{
     const ime=['parabola','pravac','sinusoida'][s.fn],red=[];
     for(let x=-10;x<=10;x+=2.5)red.push(['x = '+broj(x),'f(x) = '+broj(f(x))]);
     tablica(o,'Graf funkcije ('+ime+'), odabrani x = '+broj(s.x)+', f(x) = '+broj(f(s.x)),['Točka','Vrijednost'],red);
    }
   }else o.textContent=(naslov||(typeof fields!=='undefined'&&fields[key]?.title)||key)+': '+sazetak(s);
  }catch{o.textContent='';}
 }
 // P-029: tekst na kanvasu studija nikad manji od 12 CSS piksela na zaslonu (kanvas je 600 px širok i skalira se).
 let skala=1;
 function skalaTeksta(canvas,vrati){
  const prije=skala;
  if(canvas===null){skala=vrati||1;return prije;}
  const w=canvas&&canvas.isConnected?canvas.clientWidth:0;
  skala=w>0&&w<600?600/w:1;return prije;
 }
 const najmanjiTekst=()=>Math.min(24,12*skala);
 return {opisi,broj,skalaTeksta,najmanjiTekst};
})();


// Fokus u dijalogu (P-024, P-025).
(function(){
 const dlg=document.getElementById('dialog'),naslov=document.getElementById('modalName');
 if(!dlg||!naslov||typeof modal!=='function')return;
 naslov.tabIndex=-1;naslov.setAttribute('aria-live','polite');
 // Stog pokretača: fokus se nakon zatvaranja vraća na element koji je otvorio dijalog.
 let pokretac=null;
 const izvorni=modal;
 modal=function(title,page){
  const bioOtvoren=dlg.open;
  if(!bioOtvoren){const a=document.activeElement;pokretac=a&&a!==document.body?a:null;}
  const r=izvorni.apply(this,arguments);
  // Sadržaj se gradi nakon povratka iz modal(); fokus ide na naslov čim je gotov.
  const korak=(dlg.__korak=(dlg.__korak||0)+1);
  requestAnimationFrame(()=>{
   if(dlg.__korak!==korak||!dlg.open)return;
   const a=document.activeElement;
   if(!a||a===document.body||!dlg.contains(a)||!a.isConnected||a.id==='close'||bioOtvoren)naslov.focus({preventScroll:true});
  });
  return r;
 };
 dlg.addEventListener('close',()=>{
  const p=pokretac;pokretac=null;
  requestAnimationFrame(()=>{
   const a=document.activeElement;
   if((!a||a===document.body)&&p&&p.isConnected&&!p.disabled&&!p.closest('[hidden]'))p.focus({preventScroll:true});
  });
 });
})();

// P-027: tekstualni ekvivalent reprodukcije. Popis događaja uz klizač, aria-valuetext s vremenom i vrstom događaja.
(function(){
 const seek=document.getElementById('seek');
 if(!seek||typeof timeUI!=='function'||typeof plan!=='function')return;
 const popis=document.createElement('ol');popis.className='srOnly13';popis.id='popisDogadaja13';popis.setAttribute('aria-label','Događaji u reprodukciji');
 seek.parentNode.after(popis);seek.setAttribute('aria-describedby','popisDogadaja13');
 let redovi=[];
 const vrsta=s=>{
  if(s.e||s.tool==='text')return s.e&&s.e.kind==='paste'?'lijepljenje teksta':s.e&&s.e.kind==='undo'?'poništen tekst':s.e&&s.e.kind==='redo'?'ponovljen tekst':'tekst';
  if(s.media)return 'studio '+((s.media.label||'').slice(0,40)||'');
  if(s.tool==='eraser')return 'gumica';
  return 'potez olovkom';
 };
 const opis=r=>{const v=vrsta(r.s).trim();let k='';try{k=Papers.key(r.s);}catch{}return v+(k!==''?', skica '+k:'');};
 function izgradi(){
  const dijelovi=(timeline.ordered||timeline.parts||[]).slice().sort((a,b)=>a.start-b.start);
  redovi=[];
  for(const p of dijelovi){
   const o=opis(p),z=redovi.at(-1);
   if(z&&z.opis===o&&p.start-z.kraj<1500){z.kraj=p.end;z.n++;continue;}
   redovi.push({start:p.start,kraj:p.end,opis:o,n:1});
  }
  while(redovi.length>300){ // spoji najbliže susjedne redove da popis ostane čitljiv
   const m=[];for(let i=0;i<redovi.length;i+=2){const a=redovi[i],b=redovi[i+1];m.push(b?{start:a.start,kraj:b.kraj,opis:a.opis===b.opis?a.opis:a.opis+' i dalje',n:a.n+b.n}:a);}
   redovi=m;
  }
  popis.replaceChildren(...redovi.map(r=>{const li=document.createElement('li');li.textContent=displayTime(r.start)+', '+r.opis+(r.n>1?' ('+r.n+' radnji)':'');return li;}));
  aktiviraj.zadnji=-2;
 }
 function trenutni(t){
  let lo=0,hi=redovi.length-1,i=-1;
  while(lo<=hi){const m=(lo+hi)>>1;if(redovi[m].start<=t){i=m;lo=m+1;}else hi=m-1;}
  return i;
 }
 function aktiviraj(){
  const t=review?position:0,i=trenutni(t);
  seek.setAttribute('aria-valuetext',displayTime(t)+(i>=0?', '+redovi[i].opis:'')+' od '+displayTime(timeline.end));
  if(aktiviraj.zadnji!==i){
   popis.children[aktiviraj.zadnji]?.removeAttribute('aria-current');
   if(i>=0)popis.children[i]?.setAttribute('aria-current','step');
   aktiviraj.zadnji=i;
  }
 }
 aktiviraj.zadnji=-2;
 const izvTime=timeUI,izvPlan=plan;
 timeUI=function(){izvTime.apply(this,arguments);aktiviraj();};
 plan=function(){izvPlan.apply(this,arguments);izgradi();aktiviraj();};
 izgradi();aktiviraj();
})();
