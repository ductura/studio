// Pomoćnici dijaloga i obavijesti (P-048, val 2 „Platno”, K2 i K3): funkcije nad DOM-om, izvučene iz studio.js
// (tijela ista). Klasične skripte ih zovu kao globale (podaci/most.js); `Pogreske13` i `Migracije13` ih uvoze.
// Čitaju elemente (`#contents`, `#toast`, `#dialog`, `#modalName`) pri pozivu, ne pri učitavanju.
// `modal` i `preuzmi` (izvorni `download`) nisu izravno globali: izlaže ih registar `Kuke` (kuke.js), jer ih
// druge skripte omataju (pristup13, ux13, bilj13) i svaki poziv mora ići kroz omotanu inačicu.
import { iconEl } from '../podaci/jezgra.js';

export const $=id=>document.getElementById(id);
let toastTimer;
export function toast(msg,potvrda=false){
 // Modalni dijalog prekriva sve izvan sebe (i čitaču zaslona), pa dok je otvoren obavijest ide u njegovu traku.
 if($('dialog')?.open&&$('trakaPoruka')){$('toast').hidden=true;poruka(msg,potvrda);return;}
 $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').hidden=true,2900);
}
// Traka poruka na donjem rubu dijaloga (iznad tipkovnice na zaslonu). Ne leži preko sadržaja: dijalogu se oduzima
// njezina visina, pa sadržaj samo dobije niži prozor. Dva živa područja i trajno stanje studija (#trakaStalno):
// #trakaPoruka drži odbijanje dok ga korisnik ne zatvori ili se nešto ne spremi, #trakaPotvrda potvrdu koja odlazi
// sama. Potvrda tako nikad ne zamijeni nepročitano odbijanje. Vrstu kaže poziv; sve neoznačeno je odbijanje.
let porukaTimer,porukaU=0,crta=false,ceka=false,spremno=false,prije=null,prijeRadnje=0;
export function poruka(text,potvrda=false){
 const n=$(potvrda?'trakaPotvrda':'trakaPoruka');if(!n)return;pripremi();n.textContent=String(text||'');if(n.textContent)porukaU=Date.now();
 if(potvrda){clearTimeout(porukaTimer);if(n.textContent)porukaTimer=setTimeout(()=>poruka('',true),Math.max(7000,n.textContent.length*90));}
 slozi();
}
function pripremi(){
 if(spremno)return;spremno=true;const dialog=$('dialog');
 $('trakaZatvori').onclick=()=>{poruka('');poruka('',true);};
 // Koja je poruka bila na zaslonu kad je radnja počela: ona koja stigne usred poteza ostaje.
 for(const t of ['pointerdown','keydown'])window.addEventListener(t,()=>{prijeRadnje=porukaU;},true);
 // Potvrda odlazi i sa sljedećom radnjom, da ne zauzima mjesto na niskom zaslonu. Nakon klika, da se gumb ne
 // pomakne pod prstom; potvrda koju je sam klik izrekao ostaje.
 dialog.addEventListener('click',e=>{const kad=porukaU;if(prijeRadnje!==kad||!$('trakaPotvrda').textContent||$('traka14').contains(e.target))return;setTimeout(()=>{if(porukaU===kad)poruka('',true);},0);},true);
 // Dok olovka crta, traka čeka: platno se ne smije pomaknuti pod njom.
 window.addEventListener('pointerdown',e=>{if(e.target.closest?.('canvas,[role="application"],.dgmBoard'))crta=true;},true);
 for(const t of ['pointerup','pointercancel'])window.addEventListener(t,()=>{if(crta){crta=false;if(ceka)setTimeout(slozi,0);}},true);
 for(const e of ['resize','scroll'])window.visualViewport?.addEventListener(e,slozi);
 window.addEventListener('resize',slozi);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(slozi).observe($('trakaStalno'));
 new MutationObserver(slozi).observe($('trakaStalno'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-on']});
 // Zatvaranje dijaloga: poruka izrečena u istom trenutku prelazi na stranicu; ona koja je već pročitana ne ponavlja se.
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;const nova=Date.now()-porukaU<300,t=$('trakaPoruka').textContent||$('trakaPotvrda').textContent;poruka('');poruka('',true);if(t&&nova)toast(t);
 });
 new MutationObserver(slozi).observe(dialog,{attributes:true,attributeFilter:['open','data-page']});
}
function slozi(){
 const dialog=$('dialog'),traka=$('traka14');if(!traka)return;
 const rijec=!!($('trakaPoruka').textContent||$('trakaPotvrda').textContent),ima=dialog.open&&(rijec||[...$('trakaStalno').children].some(c=>c.hasAttribute('data-on')));
 if(ima&&crta){ceka=true;return;}ceka=false;
 // Vraća se samo ono što je traka sama postavila: visinu uz tipkovnicu postavljaju i druge skripte.
 if(prije){[dialog.style.bottom,dialog.style.maxHeight]=prije;prije=null;}
 traka.classList.toggle('prazna',!ima);$('trakaZatvori').hidden=!rijec;
 if(!ima){dialog.classList.remove('niska14');return;}
 const vv=window.visualViewport,top=vv?vv.offsetTop:0,H=vv?vv.height:window.innerHeight,natural=dialog.getBoundingClientRect();
 traka.style.width=Math.round(natural.width)+'px';traka.style.left=Math.round(natural.left)+'px';traka.style.maxHeight=Math.floor(H/3)+'px';
 const h=Math.ceil(traka.getBoundingClientRect().height);
 // Dijalog preko cijelog zaslona skraćuje se za traku; manji dijalog pomiče se iznad nje.
 const full=natural.height>=H-1;
 // Uz tipkovnicu na zaslonu prilijepljena slika studija prekrila bi gumbe iznad trake, pa se tada pomiče sa sadržajem.
 dialog.classList.toggle('niska14',window.innerHeight-H>150&&window.innerWidth<window.innerHeight);
 prije=[dialog.style.bottom,dialog.style.maxHeight];
 dialog.style.maxHeight=Math.floor(H-h-(full?0:16))+'px';dialog.style.bottom=Math.max(0,Math.round(window.innerHeight-top-H)+h)+'px';
 traka.style.top=Math.round(Math.min(top+H-h,dialog.getBoundingClientRect().bottom))+'px';
 const a=document.activeElement;
 if(a&&$('contents').contains(a)){const r=a.getBoundingClientRect(),d=dialog.getBoundingClientRect();if(r.bottom>d.bottom||r.top<d.top)a.scrollIntoView({block:'nearest'});}
}
export function el(tag,text,parent=$('contents'),className=''){
 let n=document.createElement(tag);if(text)n.textContent=text;n.className=className;parent.appendChild(n);return n;
}
export function btn(label,fn,cls='primary',parent=$('contents')){
 const b=el('button',label,parent,cls);b.onclick=fn;return b;
}
export function opt(ic,name,sub,fn,parent=$('contents'),chosen=false){
 const b=btn('',fn,'option'+(chosen?' picked':''),parent);b.replaceChildren(iconEl(ic));
 let span=el('span',name,b);if(sub)el('small',sub,span);
 return b;
}
export function toggle(label,value,fn){
 const l=el('label');const input=el('input','',l);input.type='checkbox';input.checked=value;
 l.append(document.createTextNode(label));input.onchange=()=>fn(input.checked);
}

// Kuke koje registrira platno (studio.js). `modal` ih zove na istom mjestu na kojem je prije bio `if(playing)pause()`:
// nakon `classList.remove('finding')`, prije postavljanja naslova.
const prijeOtvaranja=[];
export const Dijalog={prijeOtvaranja(fn){prijeOtvaranja.push(fn);}};
// `stopPro10`, `stopRevise10`, `stopMentor9`, `stopDefense8`, `stopReplay11`, `cleanupHome11` su klasična globalna imena
// (čitaju se i pišu pri pozivu, kao u studio.js; lijene skupine ih postavlja Ucitavanje).
export function endShow8(){if(typeof stopReplay11==='function')stopReplay11();if(typeof cleanupHome11==='function')cleanupHome11();if(stopPro10){const fn=stopPro10;stopPro10=null;fn();}if(stopRevise10){stopRevise10();stopRevise10=null;}if(stopMentor9){stopMentor9();stopMentor9=null;}if(stopDefense8){stopDefense8();stopDefense8=null;}}
// Pozivi `close()` iz klasičnih skripti idu na `window.close` koji je zamijenjen ovom funkcijom (most.js), kao i
// prije kad je bila deklaracija `function close` u klasičnoj skripti.
export function close(){endShow8();$('dialog').close();}
export function modal(title,page=''){
 const dialog=$('dialog');
 endShow8();dialog.dataset.page=page;dialog.classList.remove('finding');
 for(const fn of prijeOtvaranja)fn();
 $('modalName').textContent=title;
 $('contents').replaceChildren();if(!dialog.open)dialog.showModal();
 // Tek nakon otvaranja: Safari zatvorenom dijalogu pamti stari pomak i vraća ga kad se ponovno prikaže.
 dialog.scrollTop=0;
 return $('contents');
}
export function preuzmi(blob,name){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
