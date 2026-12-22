// Pomoćnici dijaloga i obavijesti (P-048, val 2 „Platno”, K2 i K3): funkcije nad DOM-om, izvučene iz studio.js
// (tijela ista). Klasične skripte ih zovu kao globale (podaci/most.js); `Pogreske13` i `Migracije13` ih uvoze.
// Čitaju elemente (`#contents`, `#toast`, `#dialog`, `#modalName`) pri pozivu, ne pri učitavanju.
// `modal` i `preuzmi` (izvorni `download`) nisu izravno globali: izlaže ih registar `Kuke` (kuke.js), jer ih
// druge skripte omataju (pristup13, ux13, bilj13) i svaki poziv mora ići kroz omotanu inačicu.
import { iconEl } from '../podaci/jezgra.js';

export const $=id=>document.getElementById(id);
let toastTimer;
export function toast(msg){
 // Modalni dijalog prekriva sve izvan sebe (i čitaču zaslona), pa dok je otvoren obavijest ide u njega.
 const dialog=$('dialog');
 if(dialog?.open&&$('toastD')){$('toast').hidden=true;if(!dialog.dataset.toast){dialog.dataset.toast='1';dialog.addEventListener('close',prenesi);}poruka($('toastD'),msg);return;}
 $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').hidden=true,2900);
}
// Dijalog zatvoren dok je obavijest još na zaslonu: ona ostaje vidljiva na stranici.
function prenesi(){
 const n=$('toastD');if(!n.textContent||n.classList.contains('prosla')||$('dialog').open)return;
 const t=n.textContent;poruka(n,'');toast(t);
}
// Poruka unutar otvorenog dijaloga (studio ili obavijest): stoji u vidljivom dijelu zaslona, gdje god je sadržaj pomaknut,
// iznad tipkovnice na zaslonu, na mjestu na kojem najmanje smeta polju, crtežu i gumbima. Dodir prolazi kroz nju.
// Element ostaje u stablu pristupačnosti (živo područje); nakon nekog vremena samo se prestane vidjeti.
const vrijeme=new WeakMap(),vidljive=new Set();let prati=false;
export function poruka(node,text){
 clearTimeout(vrijeme.get(node));node.classList.remove('prosla');node.textContent=String(text||'');
 if(!node.textContent){vidljive.delete(node);return;}
 vidljive.add(node);smjesti(node);
 // Studio nakon poruke često presloži ploču ili premjesti fokus: mjesto se provjeri još jednom.
 setTimeout(()=>{if(node.isConnected&&vidljive.has(node))smjesti(node);},60);
 vrijeme.set(node,setTimeout(()=>{node.classList.add('prosla');vidljive.delete(node);},Math.max(7000,node.textContent.length*90)));
 if(!prati&&window.visualViewport){prati=true;for(const e of ['resize','scroll'])window.visualViewport.addEventListener(e,()=>{for(const n of vidljive)if(n.isConnected)smjesti(n);});}
}
function smjesti(node){
 const dialog=$('dialog'),vv=window.visualViewport,top=vv?vv.offsetTop:0,left=vv?vv.offsetLeft:0,W=vv?vv.width:window.innerWidth,H=vv?vv.height:window.innerHeight;
 const d=dialog.getBoundingClientRect(),lo=Math.max(left,d.left)+8,hi=Math.min(left+W,d.right)-8,first=Math.max(top,d.top)+8,end=Math.min(top+H,d.bottom)-8;
 node.style.maxWidth=Math.min(520,hi-lo)+'px';node.style.left='0px';node.style.top='0px';
 const size=node.getBoundingClientRect(),w=Math.ceil(size.width),h=Math.ceil(size.height),last=Math.max(first,end-h);
 const active=document.activeElement,typing=active&&dialog.contains(active)&&active.matches('input,textarea,select,[contenteditable="true"]')?active:null;
 const taken=[];
 for(const e of dialog.querySelectorAll('.proUnsaved14,button,input,select,textarea,summary,canvas,svg[tabindex],[role="application"],.dialogHead h2')){
  const r=e.getBoundingClientRect();if(r.width&&r.height)taken.push([r,e===typing?1000:e.matches('canvas,[role="application"]')?3:10]);
 }
 // Obavijest ne prekriva drugu poruku.
 for(const n of vidljive)if(n!==node&&n.isConnected)taken.push([n.getBoundingClientRect(),50]);
 const columns=[...new Set([(lo+hi-w)/2,lo,hi-w].map(x=>Math.round(Math.max(lo,x))))];
 let best=null;
 for(let y=last;;y=Math.max(first,y-12)){
  for(const x of columns){
   let cost=0;for(const [r,k] of taken){const a=Math.min(x+w,r.right)-Math.max(x,r.left),b=Math.min(y+h,r.bottom)-Math.max(y,r.top);if(a>0&&b>0)cost+=a*b*k;}
   if(!best||cost<best.cost)best={cost,x,y};
   if(!cost)break;
  }
  if(!best.cost||y<=first)break;
 }
 node.style.left=Math.round(best.x)+'px';node.style.top=Math.round(best.y)+'px';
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
