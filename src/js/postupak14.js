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
const KEYS=[['x²','²'],['xⁿ','^'],['√','√('],['a/b','/'],['( )','()'],['|x|','||'],['±','±'],['≤','≤'],['≥','≥'],['≠','≠'],['∈','∈'],['ili',' ili '],[';','; '],['π','π'],['∞','∞'],['→','→'],['∫','∫ '],['lim','lim ']];
function mount(ui){
 const {r,panel,labelled,say,select,save,formula,keys}=ui,w=r.steps;let given=null;
 const kind=()=>K.KINDS[w.kind][0],conditional=()=>!['sustav','matrica'].includes(kind());
 function preview(box,text){box.replaceChildren();const p=text.trim()&&K.reading(kind(),text);if(p&&p.length)formula(box,...p);}
 return Retci14.mount(ui,{
  lines:()=>w.lines,max:K.LINES,chars:K.CHARS,cores:CORES,name:'Koraci14',check:K.check,preview,
  args:()=>({kind:kind(),task:w.task,lines:[...w.lines],given:conditional()?w.given:''}),
  problem:out=>out.task&&'Zadatak ne mogu pročitati. '+out.task.text,
  text:l=>l.after?'Korak slijedi iz prethodnog retka, ali raniji redak ne slijedi.':l.text.replace(/^Slijedi(?:: (.)|, (.)|\. ?)/,(_,a,b)=>(a||b||'').toUpperCase()),
  before(box,{rebuild,stale}){
   say(box,'Upiši zadatak i svoj postupak, svaki korak u svoj redak. Studio računom pokazuje prvi redak koji ne slijedi iz prethodnog. Ne ocjenjuje i ništa ne šalje. Upisani reci spremaju se u rad, a rezultat provjere ne.','mat14hint');
   const top=el('div','',box,'f10row mat14add');
   select('Vrsta zadatka',K.KINDS.map(q=>q[1]),w.kind,v=>{w.kind=v;save('Vrsta zadatka');rebuild();},top);
   select('Primjer s pogreškom',['Odaberi',...EXAMPLES.map(q=>q[0])],0,v=>{if(!v)return;const [,k,t,l]=EXAMPLES[v-1];w.kind=K.KINDS.findIndex(q=>q[0]===k);w.task=t;w.given='';w.lines=[...l];save('Dodan primjer');rebuild();},top);
   const task=labelled(box,'Zadatak',w.task,v=>{w.task=v;preview(see,v);stale(0);},K.CHARS);task.placeholder='npr. '+HELP[kind()][0];
   const see=el('div','',box);preview(see,w.task);
   given=null;if(conditional()){given=labelled(box,'Uvjeti (ako su zadani)',w.given,v=>{w.given=v;stale(0);},120);given.placeholder='npr. x > 0';}
  },
  middle:box=>keys(box,KEYS),
  after:box=>say(box,HELP[kind()][1],'mat14hint'),
  more(box,l,i,check){
   if(!l.given||!given)return; // the message asks for a condition, so the field stands right here too
   const f=labelled(box,'Uvjeti, uz redak '+(i+1),w.given,v=>{w.given=v;given.value=v;},120);f.placeholder='npr. x > 0';
   f.onchange=()=>{save('Uvjeti');check();};
  },
 });
}
return {mount,EXAMPLES,HELP,KEYS};
})();
if(typeof module!=='undefined')module.exports=Postupak14;
