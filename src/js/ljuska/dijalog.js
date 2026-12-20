// Pomoćnici dijaloga i obavijesti (P-048, val 2 „Platno”, K2): čiste funkcije nad DOM-om, izvučene iz studio.js
// (tijela ista). Klasične skripte ih zovu kao globale (podaci/most.js); `Pogreske13` i `Migracije13` ih uvoze.
// Čitaju elemente `#contents` i `#toast` pri pozivu, ne pri učitavanju.
import { icon } from '../podaci/jezgra.js';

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
 const b=btn('',fn,'option'+(chosen?' picked':''),parent);b.innerHTML=icon(ic);
 let span=el('span',name,b);if(sub)el('small',sub,span);
 return b;
}
export function toggle(label,value,fn){
 const l=el('label');const input=el('input','',l);input.type='checkbox';input.checked=value;
 l.append(document.createTextNode(label));input.onchange=()=>fn(input.checked);
}
