'use strict';
// Formulas in the text of a note (P-088). The note stores what the student typed; Izraz14 reads it (no eval) and this file lays it
// out as MathML for the screen, as Office Math for Word and as one line of text for a screen reader. It adds to the engine what
// a note needs and a graph does not: relations (v = s/t), indices (v_0), units in quotes and signs such as Δ, ° and ∞.
const Formula14=(()=>{
const NS='http://www.w3.org/1998/Math/MathML',MAX=Draft.MAX_MATH;
function math(tag,...kids){const n=document.createElementNS(NS,tag);n.append(...kids);return n;}
const comma=s=>s.replace('.',',');
function ml(v){
 if(typeof v==='string'){
  if(!v.trim())return math('mspace');
  const t=v.trim();if(/^[a-zčćžšđ ]{3,}$/i.test(t))return math('mtext',' '+t+' ');
  return math(/^[A-Za-z]$/.test(t)?'mi':'mo',t);
 }
 if(v.num!==undefined)return math('mn',comma(v.num));
 if(v.sym)return math('mi',v.sym);
 if(v.words)return math('mtext',v.words);
 if(v.low)return math('msub',...v.low.map(ml));
 if(v.row)return math('mrow',...v.row.map(ml));
 if(v.frac)return math('mfrac',...v.frac.map(ml));
 if(v.sup)return math('msup',...v.sup.map(ml));
 if(v.root)return v.n?math('mroot',ml(v.root),ml(v.n)):math('msqrt',ml(v.root));
 if(v.box)return math('mrow',math('mo',v.o),ml(v.box),math('mo',v.c));
 if(v.cases)return fenced('mat14cases',math('mtable',...v.cases.map(([a,b])=>math('mtr',math('mtd',ml(a)),math('mtd',b==='inače'?math('mtext','inače'):math('mrow',math('mtext','za\u00a0'),ml(b)))))));
 const head=math('mi',v.fn),h=v.sub&&v.power?math('msubsup',head,ml(v.sub),ml(v.power)):v.sub?math('msub',head,ml(v.sub)):v.power?math('msup',head,ml(v.power)):head;
 return math('mrow',h,math('mspace'),ml(v.arg));
}
// Brackets of a table are borders: without a mathematical font the browser cannot stretch a bracket.
function fenced(cls,t){t.setAttribute('class',cls);return t;}

// ---------- typed source ----------
// Names the engine does not know stand in it as Greek letters that the source does not use, and return after the layout.
const SPARE=[...'ξζηικνορςτυχψε'];
const NAME=/"([^"]{1,40})"|([A-Za-z]*[čćžšđČĆŽŠĐ][A-Za-zčćžšđČĆŽŠĐ]*)|(Δ?[A-Za-zΑ-Ωα-ω])_(?:\{([^{}"]{1,12})\}|(\d(?:,?\d)*|[A-Za-z]+\d*))|\d{1,3}(?: \d{3})+(?!\d)(?:,\d+)?|Δ[A-Za-zα-ω]|[A-Za-zα-ω]['’′]+(?!['’′(])|[XΑ-Ω∞∂∇ℏ%‰°]/g;
const RELATION=/<=|>=|!=|->|=>|[=<>≤≥≠≈→⇒;]|,(?=\s)/g,SIGN={'<=':'≤','>=':'≥','!=':'≠','->':'→','=>':'⇒'},BEFORE=/(?:^|[-+±∓*/^·(\[{=<>≤≥≠≈→⇒;,])\s*$/;
const FUNCS=Object.fromEntries([...'fghuvwFG'].map(n=>[n,{t:'sym',n:'x'}]));
// The engine drops brackets that change no value, but P(A) and E(X) keep them; it reads -k t as (-k) t, and here the minus stays in front.
function tidy(r){
 if(Array.isArray(r))return r.map(tidy);if(!r||typeof r!=='object')return r;
 for(const k of Object.keys(r))r[k]=tidy(r[k]);
 if(r.t==='mul'&&r.a.t==='sym'&&r.b.t==='par'&&!/^(add|sub|neg|par)$/.test(r.b.a.t))r.b.keep=true;
 return r.t==='mul'&&r.a.t==='neg'?{t:'neg',a:{...r,a:r.a.a}}:r;
}
// Parts of the formula in order: a relation sign or {say, view}. Throws Izraz14.MathError with a sentence for the student.
function read(source){
 const src=String(source).trim(),names=new Map(),free=SPARE.filter(c=>!src.includes(c)),fail=m=>{throw new Izraz14.MathError(m);};
 if(!src)fail('Upiši formulu, na primjer v = v_0 + a t.');
 if(src.length>MAX)fail('Formula je predugačka (najviše '+MAX+' znakova).');
 const stand=(say,view)=>{const c=[...names].find(([,q])=>q.say===say)?.[0]||free.shift();if(!c)fail('Formula ima previše različitih oznaka. Podijeli je na dvije.');names.set(c,{say,view});return ' '+c+' ';};
 const pluses=[],minuses=[];
 const text=src.replace(/\blog_(?:\{([^{}]+)\}|(\w))\s*\(/g,(m,a,b)=>'log('+(a||b)+'; ').replace(NAME,(m,quoted,word,base,long,short)=>{
  const low=long||short;
  if(quoted||word)return stand(quoted?' '+quoted:word,{words:quoted?'\u00a0'+quoted:word});
  if(base)return stand(base+'_'+low,{low:[{sym:base},/^\d+$/.test(low)?{num:low}:{words:low}]});
  return stand(m,/^\d/.test(m)?{num:m}:{sym:m.replace(/['’]/g,'′')});
 }).replace(/->|[+±∓−–⁻-]/g,(c,i,all)=>{ // the engine knows only + and -, so ± and ∓ return by their order
  if(c==='->')return c;
  const both=/[±∓]/.test(c);
  if(!BEFORE.test(all.slice(0,i))&&c!=='⁻'){if(both||c==='+')pluses.push(c);return both?'+':c;}
  if(c==='+')return c;
  minuses.push(both?c:'−');return both?'-':c;
 });
 const back=s=>s.replace(/[α-ω]/g,c=>names.get(c)?.say??c);
 let seen=0,told=0,less=0,said=0;
 const put=v=>v==='−'?minuses[less++]:v===' + '?' '+pluses[seen++]+' ':Array.isArray(v)?v.map(put):!v||typeof v!=='object'?v:names.get(v.sym)?.view||Object.fromEntries(Object.entries(v).map(([k,x])=>[k,put(x)]));
 // A run of letters that is no known name: up to three are a product (mgh), a longer one is a word (NaCl, brzina).
 function parse(side){
  for(;;)try{return tidy(Izraz14.parse(side,{funcs:FUNCS}));}catch(e){
   if(!(e instanceof Izraz14.MathError))throw e;
   const word=/^[A-Za-z]{3,}/.exec(side.slice(e.at))?.[0];if(!word||!/^Ne poznajem naziv/.test(e.message))fail(back(e.message));
   side=side.slice(0,e.at)+(word.length>3?stand(word,{words:word}):[...word].join(' '))+side.slice(e.at+word.length);
  }
 }
 const parts=[];let from=0,depth=0;
 const side=to=>{const tree=parse(text.slice(from,to));parts.push({say:back(Izraz14.plain(tree).replace(/ \+ /g,()=>' '+pluses[told++]+' ').replace(/(?<! )[−⁻]/g,c=>minuses[said]==='−'?(said++,c):minuses[said++])),view:put(Izraz14.layout(tree))});};
 const signs=new Map([...text.matchAll(RELATION)].map(m=>[m.index,m[0]]));
 for(let i=0;i<text.length;i++){
  if('([{'.includes(text[i]))depth++;else if(')]}'.includes(text[i]))depth--;
  const s=signs.get(i);if(!s||depth)continue;
  if(text.slice(from,i).trim()||!/^(?:[=≈→]|->)$/.test(s))side(i);
  parts.push(SIGN[s]||s);from=i+s.length;i=from-1;
 }
 side(text.length);return parts;
}
const say=source=>read(source).map(p=>p.say??(/[;,]/.test(p)?p+' ':' '+p+' ')).join('').replace(/ {2,}/g,' ').trim();
function draw(source){
 const m=math('math');
 for(const p of read(source))m.append(p.view?ml(p.view):math('mo',p));
 return m;
}

// ---------- Word (Office Math) ----------
const xml=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const e=(v,tag='e')=>'<m:'+tag+'>'+om(v)+'</m:'+tag+'>';
const run=(t,upright)=>'<m:r>'+(upright?'<m:rPr><m:sty m:val="p"/></m:rPr>':'')+'<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">'+xml(t)+'</m:t></m:r>';
const round=(v,o,c)=>'<m:d><m:dPr><m:begChr m:val="'+o+'"/><m:endChr m:val="'+c+'"/></m:dPr>'+v+'</m:d>';
function om(v){
 if(typeof v==='string')return run(v);
 if(v.num!==undefined)return run(comma(v.num));
 if(v.sym)return run(v.sym);
 if(v.words)return run(v.words,true);
 if(v.low)return '<m:sSub>'+e(v.low[0])+e(v.low[1],'sub')+'</m:sSub>';
 if(v.row)return v.row.map(om).join('');
 if(v.frac)return '<m:f>'+e(v.frac[0],'num')+e(v.frac[1],'den')+'</m:f>';
 if(v.sup)return '<m:sSup>'+e(v.sup[0])+e(v.sup[1],'sup')+'</m:sSup>';
 if(v.root)return '<m:rad><m:radPr>'+(v.n?'':'<m:degHide m:val="1"/>')+'</m:radPr>'+(v.n?e(v.n,'deg'):'<m:deg/>')+e(v.root)+'</m:rad>';
 if(v.box)return round(e(v.box),v.o,v.c);
 if(v.cases)return round('<m:e><m:eqArr>'+v.cases.map(([a,b])=>'<m:e>'+om(a)+run(b==='inače'?' inače':' za ',true)+(b==='inače'?'':om(b))+'</m:e>').join('')+'</m:eqArr></m:e>','{','');
 let head=run(v.fn,true);
 if(v.sub)head='<m:sSub><m:e>'+head+'</m:e>'+e(v.sub,'sub')+'</m:sSub>';
 if(v.power)head='<m:sSup><m:e>'+head+'</m:e>'+e(v.power,'sup')+'</m:sSup>';
 return head+om(v.arg);
}
// Office Math for a formula, or '' when it cannot be read: the writer then keeps the typed text.
function omml(source){
 try{return '<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">'+read(source).map(p=>p.view?om(p.view):run(' '+p+' ')).join('')+'</m:oMath>';}catch{return '';}
}

// ---------- dialog ----------
const KEYS=[['a/b','/','Razlomak'],['x²','^2','Kvadrat'],['xⁿ','^','Potencija'],['x₀','_','Donji indeks'],['√','√(','Korijen'],['( )','()','Zagrade'],['·','·','Puta'],['=','=','Jednako'],['≈','≈','Približno'],['≤','≤','Manje ili jednako'],['≥','≥','Veće ili jednako'],['→','→','Strelica'],['π','π','Pi'],['Δ','Δ','Delta'],['α','α','Alfa'],['λ','λ','Lambda'],['∞','∞','Beskonačno']];
// save(source) puts the formula into the note, remove (when given) takes it out.
function edit(start,save,remove){
 const box=modal('Formula','formula14'),label=el('label','',box,'formulaLabel14');el('span','Zapis formule',label);
 const input=el('input','',label);input.type='text';input.value=start;input.maxLength=MAX;input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','off');input.placeholder='v = v_0 + a t';
 const view=el('div','',box,'formulaView14'),note=el('small','',box);note.id='formulaNote14';note.setAttribute('role','status');input.setAttribute('aria-describedby',note.id);
 const keys=el('div','',box,'formulaKeys14');keys.setAttribute('role','group');keys.setAttribute('aria-label','Matematički znakovi');
 el('small','Razlomak piši kao a/b, potenciju kao x^2, indeks kao v_0, a jedinice i riječi u navodnicima: 5 "m/s".',box);
 const actions=el('div','',box,'group actions'),go=btn(start&&remove?'Spremi':'Umetni',()=>{close();save(input.value.trim());},'primary',actions);
 if(remove)btn('Ukloni formulu',()=>{close();remove();},'minor',actions);
 btn('Odustani',close,'minor',actions);
 const show=()=>{
  let bad='';
  try{view.replaceChildren(draw(input.value));view.setAttribute('role','math');view.setAttribute('aria-label',say(input.value));}catch(x){bad=x.message;if(!input.value.trim())view.replaceChildren();}
  go.disabled=!!bad;view.classList.toggle('old14',!!bad);note.textContent=bad;input.setAttribute('aria-invalid',String(!!bad&&!!input.value.trim()));
 };
 for(const [t,v,name] of KEYS){
  const b=btn(t,()=>{const at=input.selectionStart,to=input.selectionEnd;input.setRangeText(v,at,to,'end');if(v==='()')input.selectionStart=input.selectionEnd=at+1;input.focus();show();},'',keys);
  b.setAttribute('aria-label',name);b.onmousedown=x=>x.preventDefault();
 }
 input.oninput=show;input.onkeydown=x=>{if(x.key==='Enter'&&!x.isComposing){x.preventDefault();if(!go.disabled)go.click();}};
 show();input.focus();input.select();
}
return {math,ml,fenced,read,say,draw,omml,edit,MAX};
})();
if(typeof module!=='undefined')module.exports=Formula14;
