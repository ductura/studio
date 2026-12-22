// Granica duljine polja (maxlength): preglednik višak tiho odbaci. Ovdje se to kaže, uz broj znakova koji nisu primljeni.
// Jedno pravilo za sva polja s maxlength, i buduća: studio ne mora ništa dodati. Međuspremnik se ne dira.
// `install` je zatvorena funkcija (bez vanjskih imena) jer se prepisuje i u izvezeni HTML obrane (defense.js).
export function install(doc){
 const limited=f=>!!f&&f.maxLength>0&&!f.readOnly&&!f.disabled&&(f.tagName==='TEXTAREA'||f.tagName==='INPUT'&&/^(text|search|password|url|email|tel)$/.test(f.type));
 const room=f=>f.maxLength-f.value.length+((f.selectionEnd||0)-(f.selectionStart||0));
 const many=n=>n.toLocaleString('hr-HR');
 // Preglednik obrane živi u shadow DOM-u: na razini dokumenta target je okvir, a polje je prvo na putu događaja.
 const at=e=>e.composedPath?.()[0]||e.target;
 const clear=f=>{if(f.duljina13){f.duljina13.box.remove();f.duljina13=null;}};
 function tell(f,lost,pasted){
   let said=f.duljina13;
   if(!said||!said.box.isConnected){
     const box=doc.createElement('small');box.className='duljina13';box.setAttribute('role','alert');
     box.style.cssText='display:block;grid-column:1/-1;margin:4px 0;color:#f0c36a;font-size:13px;line-height:1.35';
     (f.closest('label')||f).after(box);said=f.duljina13={box,typed:0};
   }
   if(!pasted)said.typed+=lost;
   const n=pasted?lost:said.typed,plural=n%10===1&&n%100!==11;
   said.box.textContent=(plural?'Nije primljen ':'Nije primljeno ')+many(n)+(plural?' znak':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?' znaka':' znakova')+
     ': polje prima najviše '+many(f.maxLength)+'.'+(pasted?' Zalijepljeni tekst i dalje je u međuspremniku.':'');
   said.box.scrollIntoView?.({block:'nearest'});
 }
 const moved=(e,data)=>{
   const f=at(e);if(!limited(f))return;
   const text=f.tagName==='INPUT'?data.replace(/\r\n?|\n/g,' '):data.replace(/\r\n?/g,'\n'),lost=text.length-room(f);
   if(lost>0)tell(f,lost,true);else clear(f);
 };
 doc.addEventListener('paste',e=>moved(e,e.clipboardData?.getData('text/plain')||''),true);
 doc.addEventListener('drop',e=>moved(e,e.dataTransfer?.getData('text/plain')||''),true);
 doc.addEventListener('beforeinput',e=>{
   const f=at(e);if(!limited(f)||e.isComposing||!/^insert(Text|LineBreak|Paragraph|ReplacementText)$/.test(e.inputType))return;
   const lost=(e.data?.length||1)-room(f);
   if(lost>0)tell(f,lost,false);else clear(f);
 },true);
 // Tipkovnica koja sastavlja slova (mobitel, diktiranje): višak se zna tek kad riječ završi.
 doc.addEventListener('compositionstart',e=>{const f=at(e);if(limited(f))f.sastav13=room(f);},true);
 doc.addEventListener('compositionend',e=>{const f=at(e);if(!limited(f))return;const lost=(e.data?.length||0)-f.sastav13;if(lost>0)tell(f,lost,false);},true);
}
