'use strict';
// Statics studio, "Moj postupak": the student's own working for the structure on the board, line by line. The verdicts come from
// koracistatike.js in the worker and are never saved; the lines are in `s.steps`. While the tab is open the scheme hides the
// reactions (`s.blind`), so the picture does not give the answers away.
const NosaciKoraci=(()=>{
const K=KoraciStatike,P=NosaciPostupak,{fmt}=P;
const CORES=[['Izraz14',Izraz14Core],['Nosaci',NosaciCore],['NosaciPostupak',NosaciPostupakCore],['KoraciStatike',KoraciStatikeCore]];
const MARK={ok:['✓','Točno'],bad:['✗','Nije točno'],unknown:['?','Ne može se provjeriti']},AFTER=['↳','Ovisi o ranijoj pogrešci'];
const KEYS=[['Σ','Σ'],['_','_'],['·','·'],['/','/'],['x²','²'],['xⁿ','^'],['√','√('],['°','°'],['( )','()'],['=',' = '],['≤',' ≤ '],['σ','σ'],['cm³',' cm³'],['cm⁴',' cm⁴'],['kNm',' kNm'],['MPa',' MPa'],['mm',' mm']];
// Invented tasks and workings with one mistake each
const bar=(L,i,left,right,loads)=>{const {n,E,A,I}=P.PRESETS[i],node=(x,s)=>({x,y:0,s,g:0,h:false});return {nodes:[node(0,left),node(L,right)],members:[{a:0,b:1,ha:false,hb:false,n,E,A,I}],loads};};
const even=(L,q)=>({k:'q',i:0,d1:0,d2:L,q1:q,q2:q,dir:0});
const EXAMPLES=[
 ['Reakcije proste grede',()=>bar(6,4,2,3,[even(6,10),{k:'F',at:'m',i:0,d:2,v:12,g:-90}]),['ΣF_x = 0: A_x = 0','ΣM_A = 0: 6·B_y − 60·6 − 12·2 = 0','B_y = 384/6 = 64 kN','ΣF_y = 0: A_y + 64 − 60 − 12 = 0','A_y = 8 kN','V(x) = 8 − 10x za 0 ≤ x ≤ 2','M(2) = 8·2 − 10·2·1 = −4 kNm']],
 ['Naprezanje proste grede',()=>bar(6,4,2,3,[even(6,10)]),['A_y = 10·6/2 = 30 kN','M_max = 10·6²/8 = 45 kNm','W = I/h = 8356/30 = 278,5 cm³','σ_max = M/W = 45 kNm/278,5 cm³ = 161,6 MPa']],
 ['Progib konzole',()=>bar(3,2,1,0,[{k:'F',at:'n',i:1,d:0,v:5,g:-90}]),['A_y = 5 kN','M_A = 5·3 = 15 kNm','w_max = FL³/(48EI) = 5000·3000³/(48·210000·1943·10⁴) = 0,69 mm']],
];
// The data a student needs from the member: the same for all members, or a pointer to where it stands
function given(s){
 const m=s.members[0];if(!m)return '';
 if(s.members.some(q=>q.E!==m.E||q.A!==m.A||q.I!==m.I))return 'Štapovi imaju različite presjeke. Podaci su u kartici Elementi, uz svaki štap.';
 const h=P.PRESETS.some(p=>p.n===m.n&&p.A===m.A&&p.I===m.I)&&K.HEIGHTS[m.n];
 return 'Zadano: '+(m.n==='Vlastiti'?'vlastiti presjek':m.n)+', E = '+fmt(m.E)+' GPa, I = '+fmt(m.I)+' cm⁴, A = '+fmt(m.A)+' cm²'+(h?', visina h = '+h+' mm':'')+'.';
}
// The loads in words: the picture shows their size, but not every distance
function loads(s){
 const name=l=>Nosaci.letter(l),DIRS=['','okomito na štap','po tlocrtu','desno'];
 return s.loads.map(l=>{
  const m=(l.k==='q'||l.at==='m')&&s.members[l.i],from=m&&name(m.a),where=m?(s.members.length>1?' na štapu '+name(m.a)+name(m.b):''):' u '+name(l.i);
  if(l.k==='q')return 'q = '+(l.q1===l.q2?fmt(l.q1):'od '+fmt(l.q1)+' do '+fmt(l.q2))+' kN/m'+where+(DIRS[l.dir]?' ('+DIRS[l.dir]+')':'')+(l.d1<1e-6&&Math.abs(l.d2-Nosaci.length(s,m))<1e-6?' po cijeloj duljini':' od '+fmt(l.d1)+' do '+fmt(l.d2)+' m od '+from);
  const at=m?where+' na '+fmt(l.d)+' m od '+from:where;
  if(l.k==='M')return 'M = '+fmt(Math.abs(l.v))+' kNm '+(l.v<0?'↻':'↺')+at;
  const g={'-90':'dolje',90:'gore',0:'desno',180:'lijevo'}[l.g];return 'F = '+fmt(l.v)+' kN '+(g||'pod kutom '+fmt(l.g)+'° od osi x')+at;
 });
}
function mount(ui){
 const {s,panel,button,select,commit,report,load,note}=ui;let field=null,timer=0;
 const save=label=>{clearTimeout(timer);return commit(label);}; // a character from the key row does not fire `change`, so it is saved after a pause
 const lines=()=>s.steps||(s.steps=['']);
 const say=(parent,text,cls='')=>el('p',text,parent,cls),action=(parent,name,fn)=>button(parent,name,fn);
 function input(parent,name,value,max,change,done){
  const f=el('input','',parent);f.type='text';f.value=value;f.maxLength=max;f.autocomplete='off';f.spellcheck=false;f.setAttribute('autocapitalize','off');f.setAttribute('aria-label',name);
  f.oninput=()=>change(f.value,f);f.onchange=()=>save(done);f.onfocus=()=>{field=f;};return f;
 }
 const stop=Retci14.mount({panel,input,say,action,save,report},{
  lines,max:K.LINES,chars:K.CHARS,cores:CORES,name:'KoraciStatike',check:K.check,beside:true,
  args:()=>structuredClone({s:{nodes:s.nodes,members:s.members,loads:s.loads,section:s.section},lines:lines()}),
  problem:out=>out.error&&'Postupak se provjerava tek kad je konstrukcija ispravna. '+out.error,
  preview(box,text){box.replaceChildren();const f=box.closest('li').querySelector('input');if(text&&f.scrollWidth>f.clientWidth+1){const p=el('div','',box,'mat14full');p.setAttribute('aria-hidden','true');ui.rich(text,p);}}, // a line wider than its field, in full
  text:l=>l.text,mark:l=>l.after||l.waits?AFTER:MARK[l.state],
  first:'Prvi redak koji nije točan je ',none:'Nije pronađen redak koji nije točan.',later:n=>'Ni ovaj redak nije točan. Ispravi najprije '+n+'. redak.',
  before(box){
   box.classList.add('mat14');el('h3','Gdje sam pogriješio?',box);
   say(box,'Upiši svoj račun za nosač na slici, svaki korak u svoj redak. Studio računom pokazuje prvi redak koji nije točan. Ne ocjenjuje i ništa ne šalje. Reakcije su na shemi skrivene.','mat14hint');
   const names=K.check({s,lines:[]}).names,data=given(s);
   if(names?.length){
    say(box,'Reakcije piši kao '+names.join(', ')+'.','mat14hint');
    say(box,'Pozitivno je udesno, prema gore i suprotno od kazaljke. Ako pretpostaviš drugi smjer, napiši ga prije računa, na primjer: '+(names.find(n=>n.includes('_y'))||names[0])+(names.some(n=>n.includes('_y'))?' prema dolje.':names[0].startsWith('M')?' ↻.':' prema lijevo.'),'mat14hint');
   }
   if(data)say(box,data,'mat14hint');
   const all=loads(s);if(all.length)say(box,'Opterećenje: '+all.join('; ')+'.','mat14hint');
   select(box,'Primjer s pogreškom',['Odaberi',...EXAMPLES.map(q=>q[0])],0,i=>{if(i)load(EXAMPLES[i-1][0],EXAMPLES[i-1][1](),EXAMPLES[i-1][2]);});
  },
  middle:box=>Retci14.keys(box,KEYS,v=>{const f=field?.isConnected?field:panel.querySelector('.mat14row input');if(f){Retci14.insert(f,v);clearTimeout(timer);timer=setTimeout(()=>{if(f.isConnected)commit('Unos znaka');},700);}}),
  after(box){
   action(el('div','',box,'f10row'),'Postupak u bilježnicu',()=>{const l=lines().map(q=>q.trim()).filter(Boolean);if(!l.length)return report('Upiši barem jedan redak postupka.');note(l);});
   const d=el('details','',box,'mat14set');el('summary','Kako pisati retke',d);
   for(const t of ['Jednadžbe ravnoteže: ΣF_x = 0: …, ΣF_y = 0: …, ΣM_A = 0: … Pozitivno je desno, gore i suprotno od kazaljke. Drugi smjer reakcije najavi retkom, na primjer: B_y prema dolje. Bez toga redak kojem je kriv samo predznak reakcije ne može se provjeriti. Strelica uz rezultat vrijedi kao smjer: B_y = 4 ↑.',
    'Unutarnje sile: V(x) = 30 − 10x za 0 ≤ x ≤ 3, M(2) = 40, M_max = 45. Na štapu BC piši M_BC(x). Udaljenost x mjeri se od lijevog kraja grede. N > 0 je vlak, V = dM/dx, a M > 0 rasteže donju stranu.',
    'Presjek i naprezanje: W = 557 cm³, σ_max = 45 kNm/557 cm³ = 80,8 MPa, σ_dolje, σ_gore, σ(2). Vlak je pozitivan. Napiši jedinicu.',
    'Progib ravne grede: w_max = 9,6 mm, w(3) = 9,6 mm ili w_C = 9,6 mm. Napiši jedinicu.',
    'Kut uz sin i cos piši u stupnjevima, na primjer 20·cos 60°.','Dopušteno je zaokruživanje na zadnjoj napisanoj znamenci, a kod naprezanja i progiba još 0,5 %. Kao pogrešan javlja se tek redak koji od točnog odstupa više od 4 % svog najvećeg člana (kod sila u štapovima rešetke 6 %). Manje razlike koje zaokruživanje ne objašnjava ne mogu se provjeriti.'])say(d,t);
  },
 });
 return ()=>{clearTimeout(timer);stop();};
}
return {mount,EXAMPLES,CORES,given,loads};
})();
if(typeof module!=='undefined')module.exports=NosaciKoraci;
