'use strict';
// Mathematics studio, "Gdje sam pogriješio?": the student's own working, line by line. The verdicts come from koraci14.js,
// are computed on request and never saved, so an exported or shared work shows the working only.
// `mount` gets the parts of matematika14.js; the working is in `r.steps` {kind, task, given, lines}.
const Postupak14=(()=>{
const K=Koraci14,CORES=[['Izraz14',Izraz14Core],['Analiza14',Analiza14Core],['Matrice14',Matrice14Core],['Rjesenja14',Rjesenja14Core],['Koraci14',Koraci14Core]];
const HELP={
 izraz:['(x+3)^2 − 9','Svaki redak mora biti jednak prethodnom.'],
 jednadzba:['x^2 − 5x + 6 = 0','Više rješenja odvoji s „ili”: x = 2 ili x = 3. Kad rješenja nema, napiši „nema rješenja”.'],
 sustav:['x + 2y = 5; 3x − y = 1','Jednadžbe odvoji točkom sa zarezom. Redak može biti i samo jedna nova jednadžba.'],
 derivacija:['x^2 sin x','Upiši funkciju, a u retke njezinu derivaciju. U retku možeš koristiti crticu: (x^2)\' sin x + x^2 (sin x)\'.'],
 neodredeni:['∫ x cos x dx','Zamjenu piši u svoj redak: t = x^2; dt = 2x dx. Na kraju napiši + C.'],
 odredeni:['∫_0^2 (2x + 1) dx','Granice piši kao ∫_0^2, a uvrštavanje kao [x^2 + x]_0^2.'],
 limes:['lim x→2 (x^2 − 4)/(x − 2)','Zadatak piši kao lim x→0 sin(3x)/x ili x→0: sin(3x)/x. Umjesto → može i ->, a slijeva ili zdesna je x→0− ili x→0+.'],
 matrica:['1 2 | 5; 3 4 | 6','Retke matrice odvoji točkom sa zarezom, a brojeve razmakom. Desnu stranu odvoji crtom |.'],
};
// Invented workings with one mistake each
const EXAMPLES=[['Linearna jednadžba','jednadzba','5x − 3 = 2x + 9',['5x + 2x = 9 + 3','7x = 12','x = 12/7']],['Kvadratna jednadžba','jednadzba','x^2 = 6x',['x = 6']],['Kvadrat zbroja','izraz','(x+3)^2 − 9',['x^2 + 9 − 9','x^2']],
 ['Derivacija složene funkcije','derivacija','(3x + 1)^5',['5(3x + 1)^4']],['Određeni integral','odredeni','∫_1^3 (x^2 − 1) dx',['[x^3/3 − x]_1^3','(9 − 3) − 1/3 − 1','14/3']],['Eliminacija','matrica','1 2 | 5; 3 4 | 6',['1 2 | 5; 0 −2 | 9']]];
const KEYS=[['x²','²'],['xⁿ','^'],['√','√('],['a/b','/'],['( )','()'],['|x|','||'],['±','±'],['≤','≤'],['≥','≥'],['≠','≠'],['∈','∈'],['⟨ ⟩','⟨⟩'],['∪',' ∪ '],['ili',' ili '],[';','; '],['π','π'],['∞','∞'],['→','→'],['∫','∫ '],['lim','lim ']];
const MARK={ok:['✓','Slijedi'],bad:['✗','Ne slijedi'],unknown:['?','Ne može se provjeriti']};
function mount(ui){
 const {r,panel,input,labelled,say,select,action,save,formula,keys,report}=ui,w=r.steps;
 let shown=[],out=null,lead=null,given=null,turn=0;
 const kind=()=>K.KINDS[w.kind][0],conditional=()=>!['sustav','matrica'].includes(kind());
 function rebuild(focus){build();if(focus!==undefined)rows()[Math.max(0,Math.min(focus,w.lines.length-1))]?.focus();}
 const rows=()=>[...panel.querySelectorAll('.mat14row input')];
 function stale(from){ // an edit makes the verdicts from that line on old
  turn++;if(!out&&!lead.dataset.wait)return;out=null;delete lead.dataset.wait;shown.forEach((q,i)=>{if(i>=from)q.replaceChildren();});lead.replaceChildren();say(lead,'Postupak je promijenjen. Provjeri ga ponovno.');
 }
 function preview(box,text){box.replaceChildren();const p=text.trim()&&K.reading(kind(),text);if(p&&p.length)formula(box,...p);}
 function build(){
  turn++;panel.querySelector('.mat14work')?.remove();out=null;shown=[];
  const box=el('div','',panel,'mat14work');
  el('h3','Gdje sam pogriješio?',box);
  say(box,'Upiši zadatak i svoj postupak, svaki korak u svoj redak. Studio računom pokazuje prvi redak koji ne slijedi iz prethodnog. Ne ocjenjuje i ništa ne šalje. Upisani reci spremaju se u rad, a rezultat provjere ne.','mat14hint');
  const top=el('div','',box,'mat14kinds');
  select('Vrsta zadatka',K.KINDS.map(q=>q[1]),w.kind,v=>{w.kind=v;save('Vrsta zadatka');rebuild();},top);
  select('Primjer s pogreškom',['Odaberi',...EXAMPLES.map(q=>q[0])],0,v=>{if(!v)return;const [,k,t,l]=EXAMPLES[v-1];w.kind=K.KINDS.findIndex(q=>q[0]===k);w.task=t;w.given='';w.lines=[...l];save('Dodan primjer');rebuild();},top);
  const [hint,help]=HELP[kind()],task=labelled(box,'Zadatak',w.task,v=>{w.task=v;preview(see,v);stale(0);},K.CHARS);task.placeholder='npr. '+hint;
  const see=el('div','',box);preview(see,w.task);
  given=null;if(conditional()){given=labelled(box,'Uvjeti (ako su zadani)',w.given,v=>{w.given=v;stale(0);},120);given.placeholder='npr. x > 0';}
  const list=el('ol','',box,'mat14rows mat14lines');list.setAttribute('aria-label','Postupak');
  w.lines.forEach((s,i)=>{
   const li=el('li','',list),line=el('div','',li,'mat14row');el('span',String(i+1),line,'mat14no').setAttribute('aria-hidden','true');
   const f=input(line,'Redak '+(i+1),s,K.CHARS,v=>{w.lines[i]=v;preview(look,v);stale(i);},'Postupak');f.enterKeyHint='next';
   f.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();if(e.ctrlKey||e.metaKey){check();return;}if(i+1<w.lines.length&&!w.lines[i+1].trim())rows()[i+1].focus();else add(i+1);}
    else if(e.key==='Backspace'&&!f.value&&w.lines.length>1){e.preventDefault();drop(i,i-1);}
    else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&!e.shiftKey){const n=rows()[i+(e.key==='ArrowDown'?1:-1)];if(n){e.preventDefault();n.focus();}}
   };
   f.onpaste=e=>{const t=e.clipboardData?.getData('text')||'',p=t.split(/\r?\n/).map(q=>q.trim()).filter(Boolean);if(p.length<2)return;e.preventDefault();const room=K.LINES-w.lines.length+(f.value.trim()?0:1),take=p.slice(0,Math.max(0,room)).map(q=>q.slice(0,K.CHARS));w.lines.splice(f.value.trim()?i+1:i,f.value.trim()?0:1,...take);if(take.length<p.length)report('Najviše je '+K.LINES+' redaka.');save('Zalijepljen postupak');rebuild(i+take.length);};
   const x=action(line,'×',()=>drop(i,i));x.setAttribute('aria-label','Ukloni redak '+(i+1));x.disabled=w.lines.length<2;
   const look=el('div','',li);preview(look,s);
   shown.push(el('div','',li,'mat14verdict'));
  });
  keys(box,KEYS);
  const bar=el('div','',box,'f10row mat14add');
  const plus=action(bar,'Dodaj redak',()=>add(w.lines.length));plus.disabled=w.lines.length>=K.LINES;
  // the field keeps the focus until the click has arrived: saving on leaving a field must not move the button under the finger
  const go=action(bar,'Provjeri postupak',()=>{go.focus({preventScroll:true});check();});go.classList.add('mat14main');go.onpointerdown=e=>e.preventDefault();
  lead=el('div','',box,'mat14result');lead.setAttribute('role','status');
  say(box,help,'mat14hint');
 }
 function add(at){if(w.lines.length>=K.LINES){report('Najviše je '+K.LINES+' redaka.');return;}w.lines.splice(at,0,'');save('Novi redak');rebuild(at);}
 function drop(i,to){if(w.lines.length<2)return;w.lines.splice(i,1);save('Uklonjen redak');rebuild(to);}
 function check(){
  const mine=++turn;lead.replaceChildren();delete lead.dataset.wait;shown.forEach(q=>q.replaceChildren());
  if(!w.lines.some(q=>q.trim())){say(lead,'Upiši barem jedan redak postupka.');return;}
  say(lead,'Provjeravam…');lead.dataset.wait='1';
  const live=()=>mine===turn&&lead.isConnected&&(delete lead.dataset.wait);
  Radnik14.run(CORES,'Koraci14',[{kind:kind(),task:w.task,lines:[...w.lines],given:conditional()?w.given:''}],K.check).then(q=>{if(live()){out=q;show();}},()=>{if(live()){lead.replaceChildren();say(lead,'Provjera traje predugo. Skrati retke ili podijeli postupak na manje dijelove.','mat14error');}});
 }
 function show(){
  lead.replaceChildren();
  if(out.task){say(lead,'Zadatak ne mogu pročitati. '+out.task.text,'mat14error');return;}
  out.lines.forEach((l,i)=>{if(l.state!=='empty')verdict(shown[i],l,i);});
  const n=out.lines.filter(l=>l.state==='unknown').length,open=n===1?'Jedan redak ne može se provjeriti, pa ga pogledaj posebno.':n?'Broj redaka koji se ne mogu provjeriti: '+n+'. Pogledaj ih posebno.':'';
  say(lead,out.first!==null?'Prvi redak koji ne slijedi je '+(out.first+1)+'. redak.':n?'Nije pronađen redak koji ne slijedi.':out.final||'Svi koraci slijede.','mat14lead');
  if(open)say(lead,open);
  if(out.first!==null)shown[out.first].closest('li').scrollIntoView({block:'nearest'});
 }
 function verdict(box,l,i){
  const [mark,word]=MARK[l.state];box.dataset.state=l.state;
  const p=el('p','',box);const m=el('span',mark,p,'mat14mark');m.setAttribute('aria-hidden','true');el('strong',word,p);
  if(l.later){p.append('. I u ovom retku postoji korak koji ne slijedi. Riješi najprije '+(out.first+1)+'. redak.');return;}
  // the word stands once: "Slijedi iz prethodnog retka.", not "Slijedi. Slijedi iz prethodnog retka."
  const said=l.after?'Slijedi iz prethodnog retka, ali raniji redak ne slijedi.':l.text;
  p.append(said.startsWith(word)?said.slice(word.length):'. '+said);
  if(l.back)say(box,'Ovdje se postupak vraća na ispravan put.');
  if(l.proof)say(box,l.proof,'mat14proof');
  for(const t of l.warn||[])say(box,t,'mat14warn');
  if(l.given&&given){ // the message asks for a condition, so the field stands right here too
   const f=labelled(box,'Uvjeti, uz redak '+(i+1),w.given,v=>{w.given=v;given.value=v;},120);f.placeholder='npr. x > 0';
   f.onchange=()=>{save('Uvjeti');check();};
  }
  if(l.state!=='bad')return;
  if(l.counter&&!l.spoils)say(box,l.counter);
  // one level at a time: where to look, then the rule; a counterexample that gives a solution away only on request
  const more=el('div','',box,'f10row'),level=(t,text)=>{const b=action(more,t,()=>{const q=say(box,text);q.tabIndex=-1;b.remove();q.focus();});b.setAttribute('aria-label',t+', redak '+(i+1));};
  if(l.counter&&l.spoils)level('Protuprimjer (otkriva rješenje)',l.counter);
  if(l.hint)level('Uputa',l.hint);
  if(l.rule)level('Pravilo',l.rule);
 }
 build();
 return ()=>{turn++;Radnik14.stop();};
}
return {mount,EXAMPLES,HELP,KEYS};
})();
if(typeof module!=='undefined')module.exports=Postupak14;
