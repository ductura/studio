'use strict';
// The list of the student's own lines with a verdict under each, shared by "Moj postupak" in Matematika and Statika nosača.
// Entry by keyboard (Enter adds a line, Ctrl+Enter checks, Backspace on an empty line removes it, arrows move) and by touch,
// a pasted text is split into lines. The check runs in the worker; a verdict is never saved.
// ui: {el parts} panel, input, say, action, save, report; it: {lines, max, chars, place, cores, name, check, args(), problem(out),
// preview(box,text), more(box,line,i), before(box), after(box), summary(out), mark(line), button(text)}.
const Retci14=(()=>{
const MARK={ok:['✓','Slijedi'],bad:['✗','Ne slijedi'],unknown:['?','Ne može se provjeriti']};
function mount(ui,it){
 const {panel,input,say,action,save,report}=ui,lines=()=>it.lines();
 let shown=[],out=null,lead=null,turn=0;
 const rows=()=>[...panel.querySelectorAll('.mat14row input')];
 function rebuild(focus){build();if(focus!==undefined)rows()[Math.max(0,Math.min(focus,lines().length-1))]?.focus();}
 function stale(from){ // an edit makes the verdicts from that line on old
  turn++;if(!out&&!lead.dataset.wait)return;out=null;delete lead.dataset.wait;shown.forEach((q,i)=>{if(i>=from)q.replaceChildren();});lead.replaceChildren();say(lead,'Postupak je promijenjen. Provjeri ga ponovno.');
 }
 function build(){
  turn++;panel.querySelector('.mat14work')?.remove();out=null;shown=[];
  const box=el('div','',panel,'mat14work'+(it.beside?' mat14beside':''));it.before(box,api);
  const list=el('ol','',box,'mat14rows mat14lines');list.setAttribute('aria-label','Postupak');
  lines().forEach((s,i)=>{
   const li=el('li','',list),line=el('div','',li,'mat14row');el('span',String(i+1),line,'mat14no').setAttribute('aria-hidden','true');
   const f=input(line,'Redak '+(i+1),s,it.chars,v=>{lines()[i]=v;it.preview?.(look,v);stale(i);},'Postupak');f.enterKeyHint='next';
   f.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();if(e.ctrlKey||e.metaKey){check();return;}if(i+1<lines().length&&!lines()[i+1].trim())rows()[i+1].focus();else add(i+1);}
    else if(e.key==='Backspace'&&!f.value&&lines().length>1){e.preventDefault();drop(i,i-1);}
    else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&!e.shiftKey){const n=rows()[i+(e.key==='ArrowDown'?1:-1)];if(n){e.preventDefault();n.focus();}}
   };
   f.onpaste=e=>{const t=e.clipboardData?.getData('text')||'',p=t.split(/\r?\n/).map(q=>q.trim()).filter(Boolean);if(p.length<2)return;e.preventDefault();const l=lines(),room=it.max-l.length+(f.value.trim()?0:1),take=p.slice(0,Math.max(0,room)).map(q=>q.slice(0,it.chars));l.splice(f.value.trim()?i+1:i,f.value.trim()?0:1,...take);if(take.length<p.length)report('Najviše je '+it.max+' redaka.');save('Zalijepljen postupak');rebuild(i+take.length);};
   const x=action(line,'×',()=>drop(i,i));x.setAttribute('aria-label','Ukloni redak '+(i+1));x.disabled=lines().length<2;
   const look=el('div','',li);it.preview?.(look,s);
   shown.push(el('div','',li,'mat14verdict'));
  });
  it.middle?.(box);
  const bar=el('div','',box,'f10row mat14add'),plus=action(bar,'Dodaj redak',()=>add(lines().length));plus.disabled=lines().length>=it.max;
  // the field keeps the focus until the click has arrived: saving on leaving a field must not move the button under the finger
  const go=action(bar,'Provjeri postupak',()=>{go.focus({preventScroll:true});check();});go.classList.add('mat14main');go.onpointerdown=e=>e.preventDefault();
  lead=el('div','',box,'mat14result');lead.setAttribute('role','status');
  it.after(box);
 }
 function add(at){if(lines().length>=it.max){report('Najviše je '+it.max+' redaka.');return;}lines().splice(at,0,'');save('Novi redak');rebuild(at);}
 function drop(i,to){if(lines().length<2)return;lines().splice(i,1);save('Uklonjen redak');rebuild(to);}
 function check(){
  const mine=++turn;lead.replaceChildren();delete lead.dataset.wait;shown.forEach(q=>q.replaceChildren());
  if(!lines().some(q=>q.trim())){say(lead,'Upiši barem jedan redak postupka.');return;}
  say(lead,'Provjeravam…');lead.dataset.wait='1';
  const live=()=>mine===turn&&lead.isConnected&&(delete lead.dataset.wait);
  Radnik14.run(it.cores,it.name,[it.args()],it.check).then(q=>{if(live()){out=q;show();}},()=>{if(live()){lead.replaceChildren();say(lead,'Provjera traje predugo. Skrati retke ili podijeli postupak na manje dijelove.','mat14error');}});
 }
 function show(){
  lead.replaceChildren();
  const wrong=it.problem(out);if(wrong){say(lead,wrong,'mat14error');return;}
  out.lines.forEach((l,i)=>{if(l.state!=='empty')verdict(shown[i],l,i);});
  const n=out.lines.filter(l=>l.state==='unknown').length,open=n===1?'Jedan redak ne može se provjeriti, pa ga pogledaj posebno.':n?'Broj redaka koji se ne mogu provjeriti: '+n+'. Pogledaj ih posebno.':'';
  say(lead,out.first!==null?(it.first||'Prvi redak koji ne slijedi je ')+(out.first+1)+'. redak.':n?(it.none||'Nije pronađen redak koji ne slijedi.'):out.final||'Svi koraci slijede.','mat14lead');
  if(open)say(lead,open);
  if(out.first!==null)shown[out.first].closest('li').scrollIntoView({block:'nearest'});
 }
 function verdict(box,l,i){
  const [mark,word]=it.mark?.(l)||MARK[l.state];box.dataset.state=l.state;if(l.after||l.waits)box.dataset.after='1';else delete box.dataset.after;
  const p=el('p','',box),m=el('span',mark,p,'mat14mark');m.setAttribute('aria-hidden','true');el('strong',word,p);
  if(l.later){p.append('. '+(it.later?.(out.first+1)||'I u ovom retku postoji korak koji ne slijedi. Riješi najprije '+(out.first+1)+'. redak.'));return;}
  // the word stands once: "Slijedi iz prethodnog retka.", not "Slijedi. Slijedi iz prethodnog retka."
  const said=it.text(l);p.append(said.startsWith(word)?said.slice(word.length):'. '+said);
  if(l.back)say(box,'Ovdje se postupak vraća na ispravan put.');
  if(l.proof)say(box,l.proof,'mat14proof');
  for(const t of l.warn||[])say(box,t,'mat14warn');
  it.more?.(box,l,i,check);
  if(l.state!=='bad')return;
  if(l.counter&&!l.spoils)say(box,l.counter);
  // one level at a time: where to look, then the rule; a counterexample that gives a solution away only on request
  const more=el('div','',box,'f10row'),level=(t,text)=>{const b=action(more,t,()=>{const q=say(box,text);q.tabIndex=-1;b.remove();q.focus();});b.setAttribute('aria-label',t+', redak '+(i+1));};
  if(l.counter&&l.spoils)level('Protuprimjer (otkriva rješenje)',l.counter);
  if(l.hint)level('Uputa',l.hint);
  if(l.rule)level('Pravilo',l.rule);
 }
 const api={rebuild,stale,check};
 build();
 return ()=>{turn++;Radnik14.stop();};
}
// a row of keys for characters a phone keyboard hides; a pair of brackets takes the selection inside
function keys(parent,list,insert){
 const box=el('div','',parent,'mat14keys');box.setAttribute('role','group');box.setAttribute('aria-label','Matematički znakovi');
 for(const [t,v] of list){const b=btn(t,()=>insert(v),'',box);b.onpointerdown=e=>e.preventDefault();}
}
function insert(f,v){
 const a=f.selectionStart??f.value.length,b=f.selectionEnd??a,part=f.value.slice(a,b),pair=v==='()'||v==='||'||v==='⟨⟩',t=pair?v[0]+part+v[1]:v;
 f.focus();f.value=f.value.slice(0,a)+t+f.value.slice(b);const p=pair?a+1+part.length:a+t.length;f.setSelectionRange(p,p);f.oninput();
}
return {mount,keys,insert};
})();
if(typeof module!=='undefined')module.exports=Retci14;
