// Dvije čiste pomoćne funkcije koje je definirao studio.js (P-048, val 2): ne dotiču stanje platna ni dokument.
// `icon` gradi oznaku ikone iz sprite-a (id smije biti samo alfanumeričan, P-003); `digest` je SHA-256 teksta.
// Klasične skripte ih i dalje zovu kao globale (most.js); tijela su ista kao u studio.js.
export function icon(id){if(typeof id!=='string'||!/^[A-Za-z0-9]+$/.test(id))throw Error('icon');return '<svg class="ic '+id+'" aria-hidden="true"><use href="#i-'+id+'"/></svg>';}
export async function digest(str){
 if(!globalThis.crypto?.subtle)return null;
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));
 return Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
}
