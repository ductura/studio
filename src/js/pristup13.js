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
 return {opisi,broj};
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
