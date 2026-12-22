// Pomoćnici dijaloga i obavijesti (P-048, val 2 „Platno”, K2 i K3): funkcije nad DOM-om, izvučene iz studio.js
// (tijela ista). Klasične skripte ih zovu kao globale (podaci/most.js); `Pogreske13` i `Migracije13` ih uvoze.
// Čitaju elemente (`#contents`, `#toast`, `#dialog`, `#modalName`) pri pozivu, ne pri učitavanju.
// `modal` i `preuzmi` (izvorni `download`) nisu izravno globali: izlaže ih registar `Kuke` (kuke.js), jer ih
// druge skripte omataju (pristup13, ux13, bilj13) i svaki poziv mora ići kroz omotanu inačicu.
import { iconEl } from '../podaci/jezgra.js';

export const $=id=>document.getElementById(id);
let toastTimer;
export function toast(msg){
 $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').hidden=true,2900);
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
