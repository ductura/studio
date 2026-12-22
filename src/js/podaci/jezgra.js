import { Papers } from './papers.js';
// `payload` (K2) je tanak omot nad `Papers.pack`.
// Dvije čiste pomoćne funkcije koje je definirao studio.js (P-048, val 2): ne dotiču stanje platna ni dokument.
// `icon` gradi oznaku ikone iz sprite-a (id smije biti samo alfanumeričan, P-003); `digest` je SHA-256 teksta.
// Klasične skripte ih i dalje zovu kao globale (most.js); tijela su ista kao u studio.js.
// Zatvoreni popis id-jeva sprite-a u src/index.html (test/sigurnost.test.mjs provjerava da se podudara).
export const ICON_IDS=new Set('anatomy arch arrow10 art back beams board7 book calc check chem cinema circle circuit close code copy cursor7 diagrams door down economy expand export fashion file forms free gouache graphic graphite grid image ink layers letters line link7 list lock magnet math measure measureSet mic minus7 model more music next open pan7 pause pen pin play plus quote rect redo repeat restore room search shrink split stats studios tech trash undo wall wash wave width'.split(' '));
export function icon(id){if(typeof id!=='string'||!/^[A-Za-z0-9]+$/.test(id)||!ICON_IDS.has(id))throw Error('icon');return '<svg class="ic '+id+'" aria-hidden="true"><use href="#i-'+id+'"/></svg>';}
// Ista ikona kao icon(id), ali kao element (P-003): umeće se s append/prepend/replaceChildren, bez innerHTML.
const SVG_NS='http://www.w3.org/2000/svg';
export function iconEl(id){
 if(typeof id!=='string'||!ICON_IDS.has(id))throw Error('icon');
 const svg=document.createElementNS(SVG_NS,'svg'),use=document.createElementNS(SVG_NS,'use');
 svg.setAttribute('class','ic '+id);svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+id);
 svg.append(use);return svg;
}
export async function digest(str){
 if(!globalThis.crypto?.subtle)return null;
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));
 return Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
}
export function payload(d){return Papers.pack(d);}
