'use strict';
// Number fields of the studios. `type=number` follows the language of the browser: with an English interface it drops a
// decimal comma without a word ("0,5" becomes 5). These are text fields that read a comma and a point alike, show a comma,
// and never store what they cannot read: the text stays, a short message says why.
const Broj13=(()=>{
 const show=x=>String(x).replace('.',',');
 function read(text){
  const t=String(text).trim().replace(/\u2212/g,'-');
  if(!t)return {error:'empty'};
  // "1.234" is one and a bit, or a thousand and more, as Croatian writes thousands. It is not guessed.
  if(/^[+-]?[1-9]\d{0,2}(\.\d{3})+$/.test(t))return {error:'ambiguous'};
  if(!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/.test(t))return {error:'format'};
  const value=Number(t.replace(',','.'));
  return Number.isFinite(value)?{value}:{error:'format'};
 }
 const places=step=>(String(step).split('.')[1]||'').length;
 // The value, or the message for the student. `step` is the smallest part that counts, as of `type=number` with min 0.
 function check(text,{min=-Infinity,max=Infinity,step}={}){
  const r=read(text),shown=x=>show(x).replace('-','\u2212');
  if(r.error==='ambiguous'){const t=String(text).trim();return {message:'Nejasan zapis. Upiši '+t.replace(/\./g,'')+(t.indexOf('.')===t.lastIndexOf('.')?' ili '+t.replace('.',','):'')+'.'};}
  if(r.error)return {message:step===1?'Upiši cijeli broj.':'Upiši broj, na primjer 2,5.'};
  const v=r.value;
  if(v<min||v>max)return {message:'Dopušteno je od '+shown(min)+' do '+shown(max)+'.'};
  if(step&&Math.abs(v/step-Math.round(v/step))>1e-6)return {message:step===1?'Upiši cijeli broj.':'Dopuštene su najviše '+places(step)+' decimale.'};
  return {value:v};
 }
 let ids=0;
 // Turns `f`, an input without a type, into a number field. `change` gets a readable value once per edit and may refuse it
 // with `false`; `input` follows the typing (the value, or null when unreadable). The message goes after `after()`.
 function field(f,{value,min,max,step,change,input,after=()=>f}){
  const rule={min,max,step};let stored=value,note=null;
  // The decimal and numeric keypads of iOS have no minus, so a field that takes negative values gets the full keyboard.
  f.inputMode=min<0?'text':step===1?'numeric':'decimal';f.autocomplete='off';f.spellcheck=false;f.dataset.broj='';f.value=show(value);
  function clear(){note?.remove();note=null;f.removeAttribute('aria-invalid');f.removeAttribute('aria-describedby');}
  f.oninput=()=>{clear();if(input){const r=check(f.value,rule);input('value' in r?r.value:null,stored);}};
  f.onchange=()=>{
   clear();const r=check(f.value,rule);
   if(r.message){
    input?.(null,stored);
    note=document.createElement('small');note.className='brojGreska';note.id='broj13-'+ ++ids;note.setAttribute('role','alert');note.textContent=r.message;
    after().after(note);f.setAttribute('aria-invalid','true');f.setAttribute('aria-describedby',note.id);return;
   }
   if(change(r.value)===false){f.value=show(stored);return;}
   stored=r.value;f.value=show(stored);
  };
  // Arrows step like they did with a number field (by 1 where any value is allowed); each press is one edit.
  f.onkeydown=e=>{
   const d={ArrowUp:1,ArrowDown:-1}[e.key],r=read(f.value);if(!d||e.altKey||e.ctrlKey||e.metaKey||r.error)return;
   e.preventDefault();
   // A value between two steps goes to the nearer one in that direction.
   const q=step?r.value/step:0,off=step&&Math.abs(q-Math.round(q))>1e-6;
   const to=off?(d>0?Math.ceil(q):Math.floor(q))*step:r.value+d*(step||1);
   const next=Math.min(max,Math.max(min,Number(to.toPrecision(12))));
   if(next===r.value)return;
   f.value=show(next);f.oninput();f.onchange();
  };
  return f;
 }
 return {show,read,check,field};
})();
if(typeof module!=='undefined')module.exports=Broj13;
