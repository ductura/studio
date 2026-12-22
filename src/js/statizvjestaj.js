'use strict';
// Studio Statistika: from a saved state to a result. Pure (no DOM): the list of analyses, the check of a state, tables, the
// written result, notes on assumptions and the data of the chart. The numbers come from StatJezgra.
// State: {vars,demo,test,y:[index],g,x:[index],o:{...},view,light,dot}; a variable is described in statjezgra.js.
const StatIzvjestaj=(()=>{
 const J=StatJezgra,L=J.LIMITS;
 // y: how many dependent variables; g: grouping variable ('must', 'may' or none); level: lowest level offered for y;
 // counts: works on categories; same: y are measurements of the same people; two: y has exactly two categories.
 const TESTS=[
  {id:'desc',name:'Opis varijabli',group:'Opis',y:[1,12],yName:'Varijable',g:'may',level:1,charts:['Histogram','Kutijasti dijagram']},
  {id:'freq',name:'Frekvencije',group:'Opis',y:[1,1],yName:'Varijabla',level:0,counts:true},
  {id:'norm',name:'Normalnost (Shapiro-Wilk)',group:'Opis',y:[1,1],yName:'Varijabla',g:'may',level:1,charts:['Q-Q dijagram','Histogram']},
  {id:'t1',name:'t test za jedan uzorak',group:'Prosjeci',y:[1,1],yName:'Varijabla',level:1,charts:['Histogram','Kutijasti dijagram']},
  {id:'t2',name:'t test za nezavisne skupine',group:'Prosjeci',y:[1,1],yName:'Rezultat',g:'must',pair:true,level:1,charts:['Prosjeci i 95 % CI','Kutijasti dijagram']},
  {id:'tp',name:'t test za uparene podatke',group:'Prosjeci',y:[2,2],pairs:true,same:true,yName:'Prvo i drugo mjerenje',level:1,charts:['Prosjeci i 95 % CI','Kutijasti dijagram']},
  {id:'anova',name:'Jednosmjerna ANOVA',group:'Prosjeci',y:[1,1],yName:'Rezultat',g:'must',level:1,charts:['Prosjeci i 95 % CI','Kutijasti dijagram']},
  {id:'rm',name:'ANOVA za ponovljena mjerenja',group:'Prosjeci',y:[3,8],same:true,yName:'Mjerenja istih osoba (redom)',level:1,charts:['Prosjeci i 95 % CI','Kutijasti dijagram']},
  {id:'mw',name:'Mann-Whitneyjev U test',group:'Rangovi',y:[1,1],yName:'Rezultat',g:'must',pair:true,level:1},
  {id:'wx',name:'Wilcoxonov test (upareni podaci)',group:'Rangovi',y:[2,2],pairs:true,same:true,yName:'Prvo i drugo mjerenje',level:1},
  {id:'kw',name:'Kruskal-Wallisov test',group:'Rangovi',y:[1,1],yName:'Rezultat',g:'must',level:1},
  {id:'fr',name:'Friedmanov test',group:'Rangovi',y:[3,8],same:true,yName:'Mjerenja istih osoba (redom)',level:1},
  {id:'chi',name:'Hi-kvadrat test nezavisnosti',group:'Povezanost',y:[1,1],yName:'Varijabla u redcima',g:'must',gName:'Varijabla u stupcima',level:0,counts:true,charts:['Frekvencije','Udjeli u retku']},
  {id:'mn',name:'McNemarov test (upareni podaci)',group:'Povezanost',y:[2,2],pairs:true,same:true,two:true,yName:'Prvo i drugo mjerenje',level:0,counts:true},
  {id:'corr',name:'Korelacija',group:'Povezanost',y:[2,8],yName:'Varijable',level:1},
  {id:'reg',name:'Linearna regresija',group:'Povezanost',y:[1,1],yName:'Zavisna varijabla',x:[1,8],level:1,charts:['Podaci i model','Reziduali']},
  {id:'alpha',name:'Cronbachova alfa',group:'Povezanost',y:[2,40],yName:'Čestice ljestvice',level:1}
 ];
 const test=id=>TESTS.find(t=>t.id===id),GROUPS=12;

 // ---------- state ----------
 const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,num=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12;
 const list=(a,n,f)=>Array.isArray(a)&&a.length<=n&&a.every(f),text=(s,n)=>typeof s==='string'&&s.length<=n;
 function validVar(v,n){
  return !!v&&text(v.name,L.name)&&v.name.trim()!==''&&int(v.level,0,2)&&list(v.miss,L.miss,num)&&Array.isArray(v.x)&&v.x.length===n&&v.x.every(a=>a===null||num(a))&&
   list(v.labels,L.labels,p=>Array.isArray(p)&&p.length===2&&num(p[0])&&text(p[1],L.label))&&new Set(v.labels.map(p=>p[0])).size===v.labels.length;
 }
 function valid(s){
  if(!s||!Array.isArray(s.vars)||s.vars.length<1||s.vars.length>L.vars)return false;
  const n=s.vars[0]?.x?.length,ix=i=>int(i,0,s.vars.length-1),o=s.o;
  return int(n,1,L.rows)&&n*s.vars.length<=L.cells&&s.vars.every(v=>validVar(v,n))&&new Set(s.vars.map(v=>v.name)).size===s.vars.length&&typeof s.demo==='boolean'&&!!test(s.test)&&
   list(s.y,L.vars,ix)&&new Set(s.y).size===s.y.length&&list(s.x,L.vars,ix)&&new Set(s.x).size===s.x.length&&(s.g===-1||ix(s.g))&&
   !!o&&num(o.mu)&&typeof o.equal==='boolean'&&int(o.method,0,1)&&int(o.chart,0,1)&&(o.pair===null||list(o.pair,2,num)&&o.pair.length===2&&o.pair[0]!==o.pair[1])&&
   int(s.view,0,1)&&typeof s.light==='boolean'&&typeof s.dot==='boolean';
 }
 const DEMO=[
  ['Skupina',0,[1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3],['Samostalno','Vježbe','Vježbe i osvrt']],
  ['San (sati)',2,[5.5,6,5.5,7,6,7,7,7,4.5,6.5,null,7,5.5,6.5,6,6.5,8,6.5,7,8,6.5,7,7,7,6,7,8,5.5,8,7,6.5,9,7.5,6,7,7.5]],
  ['Učenje (sati)',2,[7,7,14,8,8,5,11,3,10,6,13,6,6,6,9,7,7,13,7,6,7,3,3,6,8,5,8,7,10,4,7,8,12,8,7,4]],
  ['Početni test',2,[29,56,32,55,40,55,49,34,59,61,47,46,47,39,58,43,48,41,42,37,59,47,57,48,42,45,43,48,45,45,36,41,63,42,39,51]],
  ['Završni test',2,[48,54,58,54,45,70,57,48,65,61,61,61,43,46,77,47,62,65,47,51,73,47,60,63,56,59,66,48,54,65,51,58,81,54,59,69]],
  ['Prolaz',0,[2,2,2,2,2,1,2,2,1,1,1,1,2,2,1,2,1,1,2,2,1,2,1,1,2,2,1,2,2,1,2,2,1,2,2,1],['Da','Ne']],
  ['Motivacija 1',1,[4,3,3,4,3,2,4,4,2,2,4,3,3,2,1,1,1,3,4,3,2,1,3,2,2,3,3,4,3,2,2,3,3,3,2,3]],
  ['Motivacija 2',1,[3,3,4,5,3,4,5,2,3,2,4,1,3,3,3,2,3,4,2,3,1,3,3,3,2,3,3,3,2,2,3,3,3,2,3,4]],
  ['Motivacija 3',1,[3,4,2,3,3,4,4,3,2,2,3,2,2,4,1,2,4,3,2,3,2,1,3,3,2,3,2,3,2,1,3,2,4,3,3,3]],
  ['Motivacija 4',1,[4,4,2,3,3,4,5,3,2,1,4,2,3,4,2,1,3,3,3,4,3,2,1,2,1,2,4,4,2,1,2,2,4,4,3,2]],
  ['Odgođeni test',2,[40,46,58,42,41,58,58,46,67,56,60,57,37,44,69,43,62,62,42,57,70,42,58,58,51,55,71,45,52,65,56,54,76,61,50,65]],
  ['Plan učenja prije',0,[1,2,2,2,2,1,2,1,1,1,1,2,1,2,1,1,2,2,1,2,2,1,2,1,2,2,1,2,2,2,1,1,1,2,1,2],['Da','Ne']],
  ['Plan učenja poslije',0,[2,2,1,1,2,1,1,1,1,1,1,2,1,1,1,2,1,2,1,1,1,1,1,1,2,2,1,1,2,2,1,1,1,2,1,1],['Da','Ne']]
 ];
 const options=()=>({mu:0,equal:true,method:0,chart:0,pair:null});
 const initial=()=>({vars:DEMO.map(([name,level,x,labels=[]])=>({name,level,labels:labels.map((t,i)=>[i+1,t]),miss:[],x:[...x]})),demo:true,test:'anova',y:[4],g:0,x:[],o:options(),view:0,light:false,dot:false});
 const kinds=v=>new Set(J.column(v).filter(a=>a!==null)).size;
 const mid=v=>{const x=J.column(v).filter(a=>a!==null);return x.length?J.mean(x):0;};
 const canY=(v,t)=>v.level>=t.level&&(!t.two||kinds(v)===2),canG=v=>v.level<2||kinds(v)<=GROUPS;
 // Length of the shared start or end of two names: 'Početni test' and 'Završni test' probably measure the same thing.
 const shared=(a,b)=>{const run=(p,q)=>{let i=0;while(i<p.length&&p[i]===q[i])i++;return i;},back=t=>[...t].reverse();return Math.max(run([...a],[...b]),run(back(a),back(b)));};
 const texts=v=>[...new Set(J.column(v).filter(a=>a!==null))].map(a=>label(v,a)).sort().join('\n');
 // Measurements of the same people, when some are still to be chosen. The rest join the first one: two categories must be the
 // same, then come variables with a similar name, then those with the closest mean.
 function measured(s,t,from){
  const v=s.vars,sets=t.two?v.map((q,i)=>from.includes(i)?texts(q):''):null,near=(a,b)=>(!t.two||sets[a]===sets[b]?1000:0)+(n=>n>2?n:0)(shared(v[a].name,v[b].name));
  const partners=a=>from.filter(i=>i!==a).map(i=>[i,near(a,i),Math.abs(mid(v[i])-mid(v[a]))]).sort((p,q)=>q[1]-p[1]||p[2]-q[2]);
  let first=s.y[0];
  // Nothing kept, or a kept category that no other variable repeats: the most alike pair.
  if(first===undefined||t.two&&!(partners(first)[0]?.[1]>1000)){let top=-1;for(const a of from){const q=partners(a)[0]?.[1]??0;if(q>top){top=q;first=a;}}s.y=first===undefined?[]:[first];}
  if(first!==undefined)for(const [i] of partners(first))if(s.y.length<t.y[0]&&!s.y.includes(i))s.y.push(i);
  s.y.sort((a,b)=>a-b);
 }
 // Picks that fit the chosen analysis. After a change of analysis the current ones stay if their level suits it, and the rest
 // is filled by level: categories where counts are analysed, numbers elsewhere. A pick made within an analysis always stays.
 function fit(s,id=s.test){
  const t=test(id),level=i=>s.vars[i].level,all=s.vars.map((_,i)=>i),ok=all.filter(i=>canY(s.vars[i],t)),switched=id!==s.test;
  let suits=t.counts?ok.filter(i=>level(i)<2):ok;if(suits.length<t.y[0])suits=ok;
  if(switched){s.o={...options(),mu:s.o.mu};if(t.g!=='must')s.g=-1;}
  s.test=id;s.y=s.y.filter(i=>(switched?suits:ok).includes(i)).slice(0,t.y[1]);
  // The result of a table of counts is usually the variable with the fewest categories.
  const size=t.counts?new Map(suits.map(i=>[i,kinds(s.vars[i])])):null,best=[...suits].sort((a,b)=>t.counts?level(a)-level(b)||size.get(a)-size.get(b):level(b)-level(a)),items=ok.filter(i=>level(i)===1);
  if(id==='alpha'&&s.y.length<2&&items.length>1)s.y=items.slice(0,t.y[1]);
  if(t.same&&s.y.length<t.y[0])measured(s,t,best);
  for(const i of best)if(s.y.length<t.y[0]&&!s.y.includes(i))s.y.push(i);
  const g=all.filter(i=>!s.y.includes(i)&&canG(s.vars[i])&&kinds(s.vars[i])>1).sort((a,b)=>level(a)-level(b));
  if(!t.g||(s.g!==-1&&!g.includes(s.g))||(switched&&s.g!==-1&&level(s.g)===2&&level(g[0])<2))s.g=-1;
  if(t.g==='must'&&s.g===-1)s.g=(t.counts?g.filter(i=>level(i)===level(g[0])):g).find(i=>t.pair?kinds(s.vars[i])===2:kinds(s.vars[i])>2)??g[0]??-1;
  s.x=t.x?s.x.filter(i=>i<s.vars.length&&!s.y.includes(i)&&canX(s.vars[i])).slice(0,t.x[1]):[];
  if(t.x&&!s.x.length){const i=best.find(q=>!s.y.includes(q));if(i!==undefined)s.x=[i];}
  if(s.o.pair&&(!t.pair||s.g===-1||!s.o.pair.every(v=>J.column(s.vars[s.g]).includes(v))))s.o.pair=null;
  return s;
 }
 const canX=v=>v.level>0||kinds(v)<=8;

 // ---------- writing ----------
 const I=t=>'\u0001'+t+'\u0002',plain=t=>t.replace(/[\u0001\u0002]/g,''),name=v=>'„'+v.name+'”';
 const label=(v,a)=>v.labels.find(p=>p[0]===a)?.[1]||String(a).replace('.',',');
 function writer(dot){
  const fixed=(v,d)=>{const t=Math.abs(v).toFixed(d);return (v<0&&+t?'\u2212':'')+t;};
  // Two decimals, more for small values so that a real result is never shown as 0,00.
  const n=(v,d)=>{
   if(v===null||v===undefined)return '';
   if(d===undefined){d=2;const a=Math.abs(v);if(a>0&&a<.1)d=Math.min(8,1-Math.floor(Math.log10(a)));}
   const t=fixed(v,d);return dot?t:t.replace('.',',');
  };
  // Values that cannot pass 1 (p, r, eta): the APA form with a point drops the leading zero.
  const unit=(v,d=2)=>{const t=n(v,d);return dot?t.replace(/^(\u2212?)0\./,'$1.'):t;};
  const p=v=>v<.001?I('p')+' < '+unit(.001,3):I('p')+' = '+unit(v,3),pCell=v=>v<.001?'< '+unit(.001,3):unit(v,3);
  const df=v=>Number.isInteger(v)?String(v):n(v,2),sep=dot?', ':'; ';
  const ci=(c,f=n)=>'95 % CI ['+f(c[0])+sep+f(c[1])+']';
  // Test statistics and standardised effects always have two decimals.
  const z=v=>n(v,2);
  // Degrees of freedom of F: with a decimal comma a fraction needs the semicolon, F(1,28; 44,70).
  const dfs=(a,b)=>df(a)+([a,b].every(Number.isInteger)?', ':sep)+df(b);
  return {n,z,unit,p,pCell,df,dfs,ci,sep,join:(...a)=>a.filter(Boolean).join(sep)};
 }
 const count=(n,one,few,many)=>n+' '+(n%10===1&&n%100!==11?one:n%10>1&&n%10<5&&(n%100<12||n%100>14)?few:many);
 const cases=n=>count(n,'slučaj','slučaja','slučajeva');
 const ERRORS={n:'Premalo podataka za ovaj izračun. Provjeri nedostajuće vrijednosti i veličinu skupina.',konstanta:'Podaci nemaju raspršenje (sve su vrijednosti jednake ili ih model opisuje bez ostatka), pa se test ne može izračunati.',
  grupe:'Treba više skupina, kategorija ili varijabli s podacima.',kolinearno:'Prediktori se međusobno potpuno preklapaju (jedan se može izračunati iz drugih). Makni jedan od njih.',par:'Varijable nemaju jednak broj vrijednosti.'};

 // Groups of a dependent variable by a grouping variable, in the order of the codes.
 function split(y,g,only=null){
  const c=J.complete([y,g]),values=[...new Set(c.columns[1])].sort((a,b)=>a-b),all=values;
  const use=only?values.filter(v=>only.includes(v)):values;
  return {all,dropped:c.dropped,groups:use.map(v=>({value:v,name:label(g,v),x:c.columns[0].filter((_,i)=>c.columns[1][i]===v)}))};
 }
 class Problem extends Error{}
 const stop=t=>{throw new Problem(t);};

 // One analysis. Returns {title,tables,sentence,brief,notes,chart} or {title,error}.
 function run(s){
  const t=test(s.test),w=writer(s.dot),title=t.name;
  try{
   if(s.y.length<t.y[0])stop(t.two?'Odaberi dvije varijable koje imaju točno dvije kategorije (npr. Da i Ne) za iste osobe.':['','Odaberi varijablu.','Odaberi najmanje dvije varijable.','Odaberi najmanje tri mjerenja istih osoba.'][t.y[0]]);
   if(t.g==='must'&&s.g===-1)stop('Odaberi varijablu koja dijeli podatke u skupine. U Podacima joj postavi razinu Nominalna ili Ordinalna.');
   if(t.x&&!s.x.length)stop('Odaberi barem jedan prediktor.');
   const r={title,notes:[],tables:[],...ANALYSES[s.test](s,w,t)};
   r.brief=r.brief||plain(r.sentence[0]||'');return r;
  }catch(e){
   if(e instanceof Problem)return {title,error:e.message};
   if(e.name==='StatError')return {title,error:ERRORS[e.code]};
   throw e;
  }
 }
 const note=(kind,text,go)=>go?{kind,text,go}:{kind,text};
 const table=(title,head,rows,foot='')=>({title,head,rows,foot});
 // A cell: {v,t}, v is the number for the CSV and t the text on the screen.
 const cell=(v,t)=>({v,t});
 // Asimetrija i spljoštenost nemaju jedinicu, pa je ostatak računa poput 2,9e-15 nula i u izvozu.
 const quiet=v=>Math.abs(v)<1e-10?0:v;
 const missing=(notes,n)=>{if(n)notes.push(note('info',cases(n)+' bez potpunih podataka '+(n%10===1&&n%100!==11?'nije ušao':'nisu ušli')+' u izračun.'));};
 const SIDES=note('info','Svi su p dvostrani, a prag značajnosti je 0,05.');
 const size=(v,[a,b,c])=>{const x=Math.abs(v);return x<a?'zanemariv':x<b?'malen':x<c?'srednji':'velik';};
 const sizeNote=(what,v,cuts)=>note('info','Učinak je po uobičajenim orijentirima '+size(v,cuts)+' ('+what+'). Orijentiri su grubi i ovise o području.');
 const D=[.2,.5,.8],R=[.1,.3,.5],ETA=[.01,.06,.14];
 function statRow(w,label,x){
  const d=J.describe(x),c=(v,k)=>cell(v,w.n(v,k));
  return [label,cell(d.n,String(d.n)),c(d.mean),c(d.sd),c(d.median),cell(d.ci&&d.ci[0],d.ci?w.n(d.ci[0])+' do '+w.n(d.ci[1]):'')];
 }
 const groupTable=(w,groups)=>table('Opis skupina',['Skupina','n','M','SD','Medijan','95 % CI za M'],groups.map(g=>statRow(w,g.name,g.x)));
 const spell=(w,x)=>'('+w.join(I('M')+' = '+w.n(J.mean(x)),I('SD')+' = '+w.n(J.sd(x)),I('n')+' = '+x.length)+')';
 const spellRank=(w,x)=>'('+w.join('medijan = '+w.n(J.median(x)),I('n')+' = '+x.length)+')';
 // Normality of each part, written as one note.
 function normality(w,parts,what,go){
  const bad=[],n=Math.min(...parts.map(p=>p.x.length)),out=[];let checked=0;
  for(const p of parts){
   let q;try{q=J.shapiro(p.x);}catch{continue;}
   checked++;if(q.p<.05)bad.push(p.name+' ('+w.join('W = '+w.unit(q.w),plain(w.p(q.p)))+')');
  }
  if(!checked)out.push(note('warn','Normalnost se ne može provjeriti: premalo je različitih vrijednosti.'));
  else if(bad.length)out.push(note('warn','Pretpostavka normalnosti izgleda narušena '+what+': '+bad.join(', ')+'. '+(n>=30?'S najmanje 30 podataka test je na to dosta otporan, no pogledaj i graf.':'Uz ovako male uzorke razmotri test s rangovima.'),n>=30?undefined:go));
  else out.push(note('ok','Shapiro-Wilkov test ne pokazuje odstupanje od normalnosti '+what+'. To ne potvrđuje da su podaci normalno raspodijeljeni.'));
  if(n<10)out.push(note('warn','Vrlo malo podataka (najmanje '+n+'). Test tada lako propusti stvarnu razliku, a ni provjera pretpostavki nije pouzdana.'));
  return out;
 }
 const ordinal=(vars,go)=>vars.some(v=>v.level===1)?[note('info','Varijabla je ordinalna. Prosjek pretpostavlja jednake razmake među stupnjevima; ako to nije opravdano, koristi test s rangovima.',go)]:[];
 function spread(w,groups){
  try{const l=J.levene(groups.map(g=>g.x));return {bad:l.p<.05,text:'('+w.join('F('+l.df1+', '+l.df2+') = '+w.z(l.f),plain(w.p(l.p)))+')'};}catch{return null;}
 }
 const SAME=note('info','Svaki redak mora biti ista osoba ili isti par.');
 const NOTSIG='Izostanak značajnosti nije dokaz da razlike ili povezanosti nema.';
 function two(s){
  const y=s.vars[s.y[0]],g=s.vars[s.g],all=split(y,g);if(all.groups.length<2)stop('Varijabla '+name(g)+' ima samo jednu skupinu s podacima.');
  const pair=s.o.pair||all.all.slice(0,2),q=split(y,g,pair),notes=[];
  if(all.all.length>2)notes.push(note('warn','Uspoređuju se samo dvije od '+all.all.length+' skupina. Za sve skupine odjednom koristi '+(s.test==='mw'?'Kruskal-Wallisov test.':'ANOVA-u.'),s.test==='mw'?'kw':'anova'));
  missing(notes,all.dropped);return {y,g,a:q.groups[0],b:q.groups[1],groups:q.groups,notes};
 }
 function many(s){
  const y=s.vars[s.y[0]],g=s.vars[s.g],q=split(y,g),notes=[];if(q.groups.length<2)stop('Varijabla '+name(g)+' ima samo jednu skupinu s podacima.');
  if(q.groups.length>GROUPS)stop('Varijabla '+name(g)+' ima '+q.groups.length+' skupina, a granica je '+GROUPS+'.');
  missing(notes,q.dropped);return {y,g,groups:q.groups,notes};
 }
 const groupChart=(s,q,axis,ranks)=>({kind:ranks||s.o.chart===1?'box':'means',groups:q.map(g=>({name:g.name,x:g.x})),axis});
 const paired=s=>{
  const v=s.y.map(i=>s.vars[i]),c=J.complete(v),notes=[];missing(notes,c.dropped);
  if(c.rows.length<2)stop('Premalo redaka u kojima postoje '+(v.length>2?'sve':'obje')+' vrijednosti.');
  return {v,columns:c.columns,a:c.columns[0],b:c.columns[1],notes,groups:v.map((q,i)=>({name:q.name,x:c.columns[i]}))};
 };
 const pairList=(w,rows,q,what='skupina')=>{const hit=rows.filter(r=>r.p<.05);return hit.length?'Naknadne usporedbe upućuju na razliku između '+what+': '+hit.map(r=>'„'+q[r.i].name+'” i „'+q[r.j].name+'” ('+w.p(r.p)+')').join(', ')+'.':'Naknadne usporedbe ne izdvajaju nijedan par '+what+'.';};

 const ANALYSES={
  desc(s,w){
   const y=s.y.map(i=>s.vars[i]),g=s.g===-1?null:s.vars[s.g],rows=[],more=[],parts=[],notes=[];
   for(const v of y)for(const p of g?split(v,g).groups.map(q=>({name:v.name+' · '+q.name,x:q.x})):[{name:v.name,x:J.column(v).filter(a=>a!==null)}]){
    if(!p.x.length)continue;
    const d=J.describe(p.x),c=a=>cell(a,w.n(a));parts.push({...p,v});rows.push(statRow(w,p.name,p.x));
    more.push([p.name,c(d.min),c(d.q1),c(d.q3),c(d.max),cell(quiet(d.skew),w.z(d.skew)),cell(quiet(d.kurt),w.z(d.kurt))]);
   }
   if(!parts.length)stop('Odabrane varijable nemaju nijednu vrijednost.');
   const blank=y.map(v=>[v.name,J.column(v).filter(a=>a===null).length]).filter(q=>q[1]);
   if(blank.length)notes.push(note('info','Nedostajuće vrijednosti: '+blank.map(q=>q[0]+' ('+q[1]+')').join(', ')+'.'));
   const out=parts.map(p=>[p.name,J.box(p.x).out.length]).filter(q=>q[1]);
   if(out.length)notes.push(note('warn','Vrijednosti daleko od ostalih (više od 1,5 interkvartilnog raspona): '+out.map(q=>q[0]+' ('+q[1]+')').join(', ')+'. Provjeri jesu li točno upisane. Ne briši ih samo zato što odskaču.'));
   if(y.some(v=>v.level===1))notes.push(note('info','Za ordinalne varijable navedi medijan i kvartile; prosjek pretpostavlja jednake razmake.'));
   notes.push(note('info','Kvartili su računati linearnom interpolacijom (tip 7), a asimetrija i spljoštenost s korekcijom za uzorak. Drugi programi mogu koristiti druge definicije kvartila.'));
   const f=parts[0];
   return {tables:[table('Opisna statistika',['Varijabla','n','M','SD','Medijan','95 % CI za M'],rows),table('Raspon i oblik',['Varijabla','Min.','Q1','Q3','Maks.','Asimetrija','Spljoštenost'],more)],
    sentence:parts.slice(0,3).map(p=>'Prosjek varijable „'+p.name+'” iznosi '+w.n(J.mean(p.x))+' ('+w.join(I('SD')+' = '+w.n(p.x.length>1?J.sd(p.x):null),I('n')+' = '+p.x.length)+').'),notes,
    chart:s.o.chart===1?{kind:'box',groups:parts.map(p=>({name:p.name,x:p.x})),axis:y.length===1?y[0].name:''}:{kind:'hist',x:f.x,axis:f.name}};
  },
  freq(s,w){
   const v=s.vars[s.y[0]],x=J.column(v).filter(a=>a!==null);if(!x.length)stop('Varijabla nema nijednu vrijednost.');
   const f=J.frequencies(x),pct=a=>cell(a*100,w.n(a*100,1)+' %'),notes=[],top=[...f].sort((a,b)=>b.n-a.n)[0];
   if(f.length>L.labels)stop('Varijabla ima '+f.length+' različitih vrijednosti. Za nju je prikladniji Opis varijabli s histogramom.');
   const sentence=['Najčešća je vrijednost „'+label(v,top.value)+'” ('+w.join(I('n')+' = '+top.n,w.n(top.share*100,1)+' %')+'). Broj slučajeva s podatkom: '+x.length+'.'];
   const lost=v.x.length-x.length;if(lost)notes.push(note('info','Bez podatka: '+lost+'. Postoci su računati od slučajeva s podatkom.'));
   if(f.filter(q=>q.n===top.n).length>1)notes.push(note('info','Više vrijednosti ima istu najveću frekvenciju.'));
   return {tables:[table('Frekvencije · '+v.name,['Vrijednost','n','Postotak','Kumulativno'],f.map(q=>[label(v,q.value),cell(q.n,String(q.n)),pct(q.share),pct(q.cum)]))],sentence,notes,chart:{kind:'bars',bars:f.map(q=>({name:label(v,q.value),v:q.n})),axis:v.name}};
  },
  norm(s,w){
   const v=s.vars[s.y[0]],parts=s.g===-1?[{name:v.name,x:J.column(v).filter(a=>a!==null)}]:split(v,s.vars[s.g]).groups,notes=[],rows=[],sentence=[];
   for(const p of parts){
    if(p.x.length<3){notes.push(note('warn',p.name+': za provjeru trebaju najmanje tri vrijednosti.'));continue;}
    let q;try{q=J.shapiro(p.x);}catch{notes.push(note('warn',p.name+': sve su vrijednosti jednake.'));continue;}
    const d=J.describe(p.x);rows.push([p.name,cell(q.n,String(q.n)),cell(q.w,w.unit(q.w,3)),cell(q.p,w.pCell(q.p)),cell(quiet(d.skew),w.z(d.skew)),cell(quiet(d.kurt),w.z(d.kurt))]);
    sentence.push((parts.length>1?'Skupina „'+p.name+'”: raspodjela':'Raspodjela varijable '+name(v))+(q.p<.05?' statistički značajno odstupa od normalne, ':' ne odstupa statistički značajno od normalne, ')+w.join(I('W')+' = '+w.unit(q.w,3),w.p(q.p))+'.');
   }
   if(!rows.length)stop('Nema skupine s najmanje tri različite vrijednosti.');
   notes.push(note('info','Neznačajan rezultat ne potvrđuje normalnost. S malo podataka test je slab, a s puno podataka značajna postaju i nevažna odstupanja. Uvijek pogledaj Q-Q dijagram.'));
   const f=parts.find(p=>p.x.length>2);
   return {tables:[table('Shapiro-Wilkov test',['','n','W','p','Asimetrija','Spljoštenost'],rows)],sentence,notes,chart:{kind:s.o.chart?'hist':'qq',x:f.x,axis:parts.length>1?v.name+' · '+f.name:v.name}};
  },
  t1(s,w){
   const v=s.vars[s.y[0]],x=J.column(v).filter(a=>a!==null),r=J.tOne(x,s.o.mu),notes=[],lost=v.x.length-x.length;missing(notes,lost);
   const stat=w.join(I('t')+'('+r.df+') = '+w.z(r.t),w.p(r.p),I('d')+' = '+w.z(r.d),w.ci(r.dCi));
   return {tables:[table('Opis',['Varijabla','n','M','SD','Medijan','95 % CI za M'],[statRow(w,v.name,x)]),table('t test za jedan uzorak',['t','df','p','Razlika','95 % CI razlike','d'],[[cell(r.t,w.z(r.t)),cell(r.df,w.df(r.df)),cell(r.p,w.pCell(r.p)),cell(r.diff,w.n(r.diff)),w.n(r.ci[0])+' do '+w.n(r.ci[1]),cell(r.d,w.z(r.d))]],'Usporedna vrijednost: '+w.n(s.o.mu)+'.')],
    sentence:['Prosjek varijable '+name(v)+' '+spell(w,x)+(r.p<.05?' statistički se značajno razlikuje':' ne razlikuje se statistički značajno')+' od vrijednosti '+w.n(s.o.mu)+', '+stat+'.'],brief:plain(stat),
    notes:[...normality(w,[{name:v.name,x}],'u uzorku'),...ordinal([v]),...(r.p<.05?[]:[note('info',NOTSIG)]),sizeNote('d',r.d,D),...notes,SIDES],chart:s.o.chart===1?{kind:'box',groups:[{name:v.name,x}],axis:v.name,line:s.o.mu}:{kind:'hist',x,axis:v.name,line:s.o.mu}};
  },
  t2(s,w){
   const q=two(s),r=J.tTwoGroups(q.a.x,q.b.x),l=spread(w,q.groups),u=s.o.equal?r.student:r.welch;
   const row=(n,k)=>[n,cell(k.t,w.z(k.t)),cell(k.df,w.df(k.df)),cell(k.p,w.pCell(k.p)),cell(k.diff,w.n(k.diff)),w.n(k.ci[0])+' do '+w.n(k.ci[1])];
   const stat=w.join(I('t')+'('+w.df(u.df)+') = '+w.z(u.t),w.p(u.p),I('d')+' = '+w.z(r.d),w.ci(r.dCi)),notes=normality(w,q.groups,'u skupinama','mw');
   if(l)notes.push(l.bad?note('warn','Varijance skupina izgledaju nejednako, Levene '+l.text+'. '+(s.o.equal?'Navedi Welchov test: isključi „Jednake varijance”.':'Welchov test to uzima u obzir.')):note('ok','Leveneov test ne pokazuje razliku varijanci '+l.text+'.'));
   return {tables:[groupTable(w,q.groups),table('t test',['Inačica','t','df','p','Razlika M','95 % CI razlike'],[row('Student',r.student),row('Welch',r.welch)],'Cohenov d = '+w.z(r.d)+' (zajednička SD), '+w.ci(r.dCi)+(r.g===null?'':'; Hedgesov g = '+w.z(r.g))+'.')],
    sentence:['Skupine „'+q.a.name+'” '+spell(w,q.a.x)+' i „'+q.b.name+'” '+spell(w,q.b.x)+(u.p<.05?' statistički se značajno razlikuju':' ne razlikuju se statistički značajno')+' u varijabli '+name(q.y)+', '+stat+(s.o.equal?'':' (Welchov test)')+'.'],brief:plain(stat),
    notes:[...notes,...ordinal([q.y],'mw'),...(u.p<.05?[]:[note('info',NOTSIG)]),sizeNote('d',r.d,D),...q.notes,SIDES],chart:groupChart(s,q.groups,q.y.name)};
  },
  tp(s,w){
   const q=paired(s),r=J.tPaired(q.a,q.b),diff=q.a.map((v,i)=>v-q.b[i]),stat=w.join(I('t')+'('+r.df+') = '+w.z(r.t),w.p(r.p),I('d')+' = '+w.z(r.d),w.ci(r.dCi));
   return {tables:[groupTable(w,q.groups),table('t test za uparene podatke',['t','df','p','Razlika M','95 % CI razlike','d'],[[cell(r.t,w.z(r.t)),cell(r.df,w.df(r.df)),cell(r.p,w.pCell(r.p)),cell(r.diff,w.n(r.diff)),w.n(r.ci[0])+' do '+w.n(r.ci[1]),cell(r.d,w.z(r.d))]],'Razlika je „'+q.v[0].name+'” minus „'+q.v[1].name+'”; d je standardiziran prema SD razlika.')],
    sentence:['Vrijednosti '+name(q.v[0])+' '+spell(w,q.a)+' i '+name(q.v[1])+' '+spell(w,q.b)+(r.p<.05?' statistički se značajno razlikuju, ':' ne razlikuju se statistički značajno, ')+stat+'.'],brief:plain(stat),
    notes:[...normality(w,[{name:'razlike',x:diff}],'u razlikama parova','wx'),...ordinal(q.v,'wx'),...(r.p<.05?[]:[note('info',NOTSIG)]),sizeNote('d',r.d,D),SAME,...q.notes,SIDES],chart:groupChart(s,q.groups,'')};
  },
  anova(s,w){
   const q=many(s),x=q.groups.map(g=>g.x);if(x.some(g=>g.length<2))stop('Svaka skupina treba najmanje dvije vrijednosti.');
   const a=J.anova(x),l=spread(w,q.groups),welch=!s.o.equal&&a.welch,u=welch||{f:a.f,df1:a.df1,df2:a.df2,p:a.p},post=q.groups.length>2?J.posthoc(x,!welch):[],pick=(v,k)=>cell(v,w.n(v,k));
   const stat=w.join(I('F')+'('+w.dfs(u.df1,u.df2)+') = '+w.z(u.f),w.p(u.p),'\u03b7² = '+w.unit(a.eta2)),notes=normality(w,q.groups,'u skupinama','kw');
   if(l)notes.push(l.bad?note('warn','Varijance skupina izgledaju nejednako, Levene '+l.text+'. '+(welch?'Welchova inačica i Games-Howell to uzimaju u obzir.':'Navedi Welchovu inačicu: isključi „Jednake varijance”.')):note('ok','Leveneov test ne pokazuje razliku varijanci '+l.text+'.'));
   if(!s.o.equal&&!a.welch)notes.push(note('warn','Welchova inačica ne postoji jer jedna skupina nema raspršenje. Prikazana je obična ANOVA.'));
   const rows=[['Između skupina',pick(a.between),cell(a.df1,String(a.df1)),pick(a.ms1),cell(a.f,w.z(a.f)),cell(a.p,w.pCell(a.p))],['Unutar skupina',pick(a.within),cell(a.df2,String(a.df2)),pick(a.ms),'','']];
   const tables=[groupTable(w,q.groups),table('ANOVA',['Izvor','SS','df','MS','F','p'],rows,'\u03b7² = '+w.unit(a.eta2)+', \u03c9² = '+w.unit(a.omega2)+(a.welch?'. Welch: '+w.join('F('+w.dfs(a.welch.df1,a.welch.df2)+') = '+w.z(a.welch.f),plain(w.p(a.welch.p))):'')+'.')];
   if(post.length)tables.push(table('Naknadne usporedbe ('+(welch?'Games-Howell':'Tukey-Kramer')+')',['Par','Razlika M','95 % CI razlike','p'],post.map(r=>[q.groups[r.i].name+' / '+q.groups[r.j].name,pick(r.diff),w.n(r.ci[0])+' do '+w.n(r.ci[1]),cell(r.p,w.pCell(r.p))]),'p i intervali prilagođeni su broju usporedbi.'));
   const sentence=['Prosjeci varijable '+name(q.y)+(u.p<.05?' statistički se značajno razlikuju':' ne razlikuju se statistički značajno')+' među skupinama varijable '+name(q.g)+', '+stat+(welch?' (Welchova ANOVA)':'')+'.'];
   if(post.length&&u.p<.05)sentence.push(pairList(w,post,q.groups));
   if(post.length&&u.p>=.05&&post.some(r=>r.p<.05))notes.push(note('info','Ukupni test nije značajan iako jedna usporedba jest. Oslanjaj se na ukupni test.'));
   return {tables,sentence,brief:plain(stat),notes:[...notes,...ordinal([q.y],'kw'),...(u.p<.05?[]:[note('info',NOTSIG)]),sizeNote('η²',a.eta2,ETA),...q.notes,SIDES],chart:groupChart(s,q.groups,q.y.name)};
  },
  rm(s,w){
   const q=paired(s),r=J.rmAnova(q.columns),free=!s.o.equal,m=r.mauchly,ssn=(v,k)=>cell(v,w.n(v,k)),d1=free?r.df1*r.gg:r.df1,d2=free?r.df2*r.gg:r.df2,p=free?r.pGG:r.p;
   // Two measurements that differ by a constant have no t test, so the pairs are left out.
   const post=(()=>{try{return J.rmPairs(q.columns);}catch{return [];}})(),notes=normality(w,q.groups,'u mjerenjima','fr');
   const stat=w.join(I('F')+'('+w.dfs(d1,d2)+') = '+w.z(r.f),w.p(p),'parcijalna \u03b7² = '+w.unit(r.eta2p));
   if(!m)notes.push(note('warn','Sferičnost se ne može provjeriti jer je premalo osoba. '+(free?'Korekcija to ublažava.':'Navedi Greenhouse-Geisserovu korekciju: isključi „Sferičnost”.')));
   else{const t='('+w.join('W = '+w.unit(m.w),plain(w.p(m.p)))+')';notes.push(m.p<.05?note('warn','Sferičnost izgleda narušena, Mauchly '+t+'. '+(free?'Greenhouse-Geisserova korekcija to uzima u obzir.':'Navedi Greenhouse-Geisserovu korekciju: isključi „Sferičnost”.')):note('ok','Mauchlyjev test ne pokazuje narušenu sferičnost '+t+'. S malo osoba taj je test slab.'));}
   const tables=[table('Opis mjerenja',['Mjerenje','n','M','SD','Medijan','95 % CI za M'],q.groups.map(g=>statRow(w,g.name,g.x))),table('ANOVA za ponovljena mjerenja',['Izvor','SS','df','MS','F','p'],[
    ['Mjerenje',ssn(r.between),cell(r.df1,String(r.df1)),ssn(r.ms1),cell(r.f,w.z(r.f)),cell(r.p,w.pCell(r.p))],
    ['Greenhouse-Geisser',ssn(r.between),cell(r.df1*r.gg,w.df(r.df1*r.gg)),ssn(r.ms1/r.gg),cell(r.f,w.z(r.f)),cell(r.pGG,w.pCell(r.pGG))],
    ['Huynh-Feldt',ssn(r.between),cell(r.df1*r.hf,w.df(r.df1*r.hf)),ssn(r.ms1/r.hf),cell(r.f,w.z(r.f)),cell(r.pHF,w.pCell(r.pHF))],
    ['Pogreška',ssn(r.error),cell(r.df2,String(r.df2)),ssn(r.ms),'','']],'Parcijalna \u03b7² = '+w.unit(r.eta2p)+', opća \u03b7² = '+w.unit(r.eta2g)+'. \u03b5: Greenhouse-Geisser '+w.unit(r.gg)+', Huynh-Feldt '+w.unit(r.hf)+'.')];
   if(post.length)tables.push(table('Naknadne usporedbe (upareni t testovi, Holm)',['Par','Razlika M','t','df','p'],post.map(k=>[q.groups[k.i].name+' / '+q.groups[k.j].name,ssn(k.diff),cell(k.t,w.z(k.t)),cell(k.df,String(k.df)),cell(k.p,w.pCell(k.p))]),'p je prilagođen broju usporedbi.'));
   const sentence=['Prosjeci '+q.v.length+' mjerenja ('+q.v.map(name).join(', ')+')'+(p<.05?' statistički se značajno razlikuju, ':' ne razlikuju se statistički značajno, ')+stat+(free?' (Greenhouse-Geisserova korekcija)':'')+'.'];if(post.length&&p<.05)sentence.push(pairList(w,post,q.groups,'mjerenja'));
   return {tables,sentence,brief:plain(stat),notes:[...notes,...ordinal(q.v,'fr'),...(p<.05?[]:[note('info',NOTSIG)]),SAME,...q.notes,SIDES],chart:groupChart(s,q.groups,'')};
  },
  fr(s,w){
   const q=paired(s),r=J.friedman(q.columns),stat=w.join('\u03c7²('+r.df+') = '+w.z(r.q),w.p(r.p),I('W')+' = '+w.unit(r.w));
   const tables=[table('Rangovi',['Mjerenje','n','Medijan','Prosječni rang'],q.groups.map((g,i)=>[g.name,cell(r.n,String(r.n)),cell(J.median(g.x),w.n(J.median(g.x))),cell(r.ranks[i],w.n(r.ranks[i]))])),
    table('Friedmanov test',['\u03c7²','df','p','Kendallov W'],[[cell(r.q,w.z(r.q)),cell(r.df,String(r.df)),cell(r.p,w.pCell(r.p)),cell(r.w,w.unit(r.w))]]),
    table('Naknadne usporedbe (Wilcoxon, Holm)',['Par','W','r','p'],r.pairs.map(k=>[q.groups[k.i].name+' / '+q.groups[k.j].name,cell(k.w,w.n(k.w,1)),cell(k.r,w.unit(k.r)),cell(k.p,w.pCell(k.p))]),'p je prilagođen broju usporedbi.')];
   const sentence=['Rangovi '+q.v.length+' mjerenja ('+q.v.map(name).join(', ')+')'+(r.p<.05?' statistički se značajno razlikuju, ':' ne razlikuju se statistički značajno, ')+stat+' (Friedmanov test).'];if(r.p<.05)sentence.push(pairList(w,r.pairs,q.groups,'mjerenja'));
   return {tables,sentence,brief:plain(stat),notes:[note('info','p je približan (hi-kvadrat razdioba).'),...(r.n<10?[note('warn','Vrlo malo osoba ('+r.n+'), pa je približni p grub.')]:[]),...(r.p<.05?[]:[note('info',NOTSIG)]),sizeNote('W',r.w,R),SAME,...q.notes,SIDES],chart:groupChart(s,q.groups,'',true)};
  },
  mn(s,w){
   const q=paired(s),t=q.columns.map((c,i)=>c.map(v=>label(q.v[i],v))),cats=[...new Set([...new Set(q.a)].sort((a,b)=>a-b).map(v=>label(q.v[0],v)).concat(t[1]))];
   if(cats.length!==2)stop('Obje varijable moraju imati iste dvije kategorije (npr. Da i Ne).');
   const n=cats.map(a=>cats.map(b=>t[0].filter((v,i)=>v===a&&t[1][i]===b).length)),[[a,b],[c,d]]=n,N=a+b+c+d;if(!(b+c))stop('Nitko nije promijenio kategoriju, pa se test ne može izračunati.');
   const r=J.mcnemar(b,c),share=[(a+b)/N,(a+c)/N].map(v=>w.n(v*100,1)+' %'),k=v=>cell(v,String(v)),stat=w.join(I('N')+' = '+N,w.p(r.p),r.odds?'omjer izgleda = '+w.n(r.odds.value):'',r.odds?w.ci(r.odds.ci):'');
   return {tables:[table('Prvo i drugo mjerenje',[q.v[0].name+' / '+q.v[1].name,...cats,'Ukupno'],[...n.map((x,i)=>[cats[i],k(x[0]),k(x[1]),k(x[0]+x[1])]),['Ukupno',k(a+c),k(b+d),k(N)]],'Redci su prvo mjerenje, a stupci drugo.'),
     table('McNemarov test',['','χ²','df','p'],[['Točan test (binomni)','','',cell(r.p,w.pCell(r.p))],['S korekcijom neprekidnosti',cell(r.chi,w.z(r.chi)),cell(1,'1'),cell(r.pChi,w.pCell(r.pChi))]],'Promijenilo se: '+cats[0]+' u '+cats[1]+' '+b+', '+cats[1]+' u '+cats[0]+' '+c+(r.odds?'. Omjer izgleda = '+w.n(r.odds.value)+', '+w.ci(r.odds.ci):'')+'.')],
    sentence:['Udio kategorije „'+cats[0]+'” '+(r.p<.05?'statistički se značajno promijenio':'nije se statistički značajno promijenio')+' između '+name(q.v[0])+' ('+share[0]+') i '+name(q.v[1])+' ('+share[1]+'), McNemarov točan test, '+stat+'.'],brief:plain('McNemar: '+stat),
    notes:[note('info','Test gleda samo osobe koje su promijenile kategoriju ('+(b+c)+' od '+N+').'),...(b+c<6?[note('warn','S manje od šest promjena točan test ne može dati p manji od 0,05.')]:[]),...(r.p<.05?[]:[note('info','Izostanak značajnosti nije dokaz da promjene nema.')]),SAME,...q.notes,SIDES],
    chart:{kind:'cross',rows:q.v.map(v=>v.name),cols:cats,t:[[a+b,c+d],[a+c,b+d]],share:true,scale:'Udio (%)',axis:'',legend:''}};
  },
  mw(s,w){
   const q=two(s),r=J.mannWhitney(q.a.x,q.b.x),stat=w.join(I('U')+' = '+w.n(r.u,1).replace(/[.,]0$/,''),r.exact?'':I('z')+' = '+w.z(r.z),w.p(r.p),I('r')+' = '+w.unit(r.r));
   const rows=q.groups.map((g,i)=>[g.name,cell(g.x.length,String(g.x.length)),cell(J.median(g.x),w.n(J.median(g.x))),cell(r.ranks[i],w.n(r.ranks[i]))]);
   return {tables:[table('Rangovi',['Skupina','n','Medijan','Prosječni rang'],rows),table('Mann-Whitneyjev test',['U','z','p','r'],[[cell(r.u,w.n(r.u,1)),r.exact?'':cell(r.z,w.z(r.z)),cell(r.p,w.pCell(r.p)),cell(r.r,w.unit(r.r))]],(r.exact?'Točan p.':'Približan p (normalna razdioba, korekcija za vezane rangove i neprekidnost).')+' r je rang-biserijalna korelacija.')],
    sentence:['Skupine „'+q.a.name+'” '+spellRank(w,q.a.x)+' i „'+q.b.name+'” '+spellRank(w,q.b.x)+(r.p<.05?' statistički se značajno razlikuju':' ne razlikuju se statistički značajno')+' u varijabli '+name(q.y)+', '+stat+'.'],brief:plain(stat),
    notes:[note('info','Test uspoređuje rangove. Kao razliku medijana smije se čitati samo ako su raspodjele skupina sličnog oblika.'),...small(q.groups),...(r.p<.05?[]:[note('info',NOTSIG)]),sizeNote('r',r.r,R),...q.notes,SIDES],chart:groupChart(s,q.groups,q.y.name,true)};
  },
  wx(s,w){
   const q=paired(s),r=J.wilcoxon(q.a,q.b),stat=w.join(I('W')+' = '+w.n(r.w,1).replace(/[.,]0$/,''),r.exact?'':I('z')+' = '+w.z(r.z),w.p(r.p),I('r')+' = '+w.unit(r.r)),notes=[];
   if(r.zeros)notes.push(note('info','Parovi bez razlike ('+r.zeros+') izostavljeni su iz rangiranja.'));
   if(r.n<6)notes.push(note('warn','S manje od šest parova s razlikom test ne može dati p manji od 0,05.'));
   return {tables:[table('Opis',['Varijabla','n','M','SD','Medijan','95 % CI za M'],q.groups.map(g=>statRow(w,g.name,g.x))),table('Wilcoxonov test',['W+','W−','z','p','r'],[[cell(r.plus,w.n(r.plus,1)),cell(r.minus,w.n(r.minus,1)),r.exact?'':cell(r.z,w.z(r.z)),cell(r.p,w.pCell(r.p)),cell(r.r,w.unit(r.r))]],(r.exact?'Točan p.':'Približan p (korekcija za vezane rangove i neprekidnost).')+' W je manji od dva zbroja; r je rang-biserijalna korelacija uparenih razlika.')],
    sentence:['Vrijednosti '+name(q.v[0])+' '+spellRank(w,q.a)+' i '+name(q.v[1])+' '+spellRank(w,q.b)+(r.p<.05?' statistički se značajno razlikuju, ':' ne razlikuju se statistički značajno, ')+stat+'.'],brief:plain(stat),
    notes:[...notes,note('info','Test pretpostavlja da su razlike parova podjednako raspoređene oko medijana.'),...(r.p<.05?[]:[note('info',NOTSIG)]),sizeNote('r',r.r,R),...q.notes,SIDES],chart:groupChart(s,q.groups,'',true)};
  },
  kw(s,w){
   const q=many(s),r=J.kruskal(q.groups.map(g=>g.x)),stat=w.join(I('H')+'('+r.df+') = '+w.z(r.h),w.p(r.p),'\u03b5² = '+w.unit(r.epsilon2));
   const tables=[table('Rangovi',['Skupina','n','Medijan','Prosječni rang'],q.groups.map((g,i)=>[g.name,cell(g.x.length,String(g.x.length)),cell(J.median(g.x),w.n(J.median(g.x))),cell(r.ranks[i],w.n(r.ranks[i]))])),table('Kruskal-Wallisov test',['H','df','p','\u03b5²'],[[cell(r.h,w.z(r.h)),cell(r.df,String(r.df)),cell(r.p,w.pCell(r.p)),cell(r.epsilon2,w.unit(r.epsilon2))]])];
   if(q.groups.length>2)tables.push(table('Naknadne usporedbe (Dunn, Holm)',['Par','z','p'],r.dunn.map(d=>[q.groups[d.i].name+' / '+q.groups[d.j].name,cell(d.z,w.z(d.z)),cell(d.p,w.pCell(d.p))]),'p je prilagođen broju usporedbi.'));
   const sentence=['Rangovi varijable '+name(q.y)+(r.p<.05?' statistički se značajno razlikuju':' ne razlikuju se statistički značajno')+' među skupinama varijable '+name(q.g)+', '+stat+'.'];
   if(q.groups.length>2&&r.p<.05)sentence.push(pairList(w,r.dunn,q.groups));
   return {tables,sentence,brief:plain(stat),notes:[note('info','p je približan (hi-kvadrat razdioba).'),...small(q.groups),...(r.p<.05?[]:[note('info',NOTSIG)]),...q.notes,SIDES],chart:groupChart(s,q.groups,q.y.name,true)};
  },
  chi(s,w){
   const a=s.vars[s.y[0]],b=s.vars[s.g],c=J.complete([a,b]),[x,y]=c.columns,sort=q=>[...new Set(q)].sort((m,n)=>m-n),rows=sort(x),cols=sort(y),notes=[];
   if(a===b)stop('Odaberi dvije različite varijable.');
   if(rows.length<2||cols.length<2)stop('Obje varijable trebaju barem dvije kategorije s podacima.');
   if(rows.length>GROUPS||cols.length>GROUPS)stop('Tablica može imati najviše '+GROUPS+' redaka i '+GROUPS+' stupaca.');
   const t=rows.map(r=>cols.map(k=>x.filter((v,i)=>v===r&&y[i]===k).length)),r=J.chiSquare(t),small=r.low/r.cells>.2||r.least<1;
   const stat=w.join('\u03c7²('+r.df+', '+I('N')+' = '+r.n+') = '+w.z(r.chi),w.p(r.p),'V = '+w.unit(r.v)),two=!!r.yates,fisher=two&&small;
   const names=cols.map(k=>label(b,k)),body=rows.map((q,i)=>[label(a,q),...t[i].map((o,j)=>cell(o,o+' ('+w.n(r.expected[i][j],1)+')')),cell(r.rows[i],String(r.rows[i]))]);
   body.push(['Ukupno',...r.cols.map(v=>cell(v,String(v))),cell(r.n,String(r.n))]);
   const tables=[table('Opažene (očekivane) frekvencije',[a.name,...names,'Ukupno'],body)];
   tables.push(table('Test',['','χ²','df','p'],[['Pearson',cell(r.chi,w.z(r.chi)),cell(r.df,String(r.df)),cell(r.p,w.pCell(r.p))],...(two?[['Yatesova korekcija',cell(r.yates.chi,w.z(r.yates.chi)),cell(1,'1'),cell(r.yates.p,w.pCell(r.yates.p))],['Fisherov točan test','','',cell(r.fisher,w.pCell(r.fisher))]]:[])],'Cramérov V = '+w.unit(r.v)+(r.odds?'; omjer izgleda = '+w.n(r.odds.value)+', '+w.ci(r.odds.ci):'')+'.'));
   if(!two)tables.push(table('Prilagođeni reziduali',[a.name,...names],rows.map((q,i)=>[label(a,q),...r.residuals[i].map(v=>cell(v,w.n(v)))]),'Vrijednost izvan raspona od −2 do 2 pokazuje ćeliju koja najviše odstupa od nezavisnosti.'));
   notes.push(small?note('warn','Očekivane frekvencije su male: '+r.low+' od '+r.cells+' ćelija ima manje od 5 (najmanja '+w.n(r.least,1)+'). p hi-kvadrat testa nije pouzdan. '+(two?'Navedi Fisherov točan test.':'Spoji srodne kategorije ili prikupi više podataka.')):note('ok','Očekivane frekvencije su dovoljne (najmanja '+w.n(r.least,1)+').'));
   missing(notes,c.dropped);
   const p=fisher?r.fisher:r.p;
   return {tables,sentence:['Povezanost varijabli '+name(a)+' i '+name(b)+(p<.05?' statistički je značajna, ':' nije statistički značajna, ')+(fisher?'Fisherov točan test, '+w.join(I('N')+' = '+r.n,w.p(p),'V = '+w.unit(r.v)):stat)+'.'],brief:fisher?plain('Fisher: '+w.join(w.p(p),'V = '+w.unit(r.v))):plain(stat),
    notes:[...notes,note('info','Svaki slučaj smije biti samo u jednoj ćeliji tablice.'),...(p<.05?[]:[note('info',NOTSIG)]),...(p<.05?[note('info','Povezanost sama ne pokazuje uzrok.')]:[]),SIDES],chart:{kind:'cross',rows:rows.map(q=>label(a,q)),cols:names,t,share:s.o.chart===1,axis:a.name,legend:b.name}};
  },
  corr(s,w){
   const v=s.y.map(i=>s.vars[i]),k=v.length,f=s.o.method?J.spearman:J.pearson,sym=s.o.method?'\u03c1':'r',m=v.map(()=>Array(k).fill(null)),rows=[],notes=[];let first=null;
   for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
    const c=J.complete([v[i],v[j]]);let r;try{r=f(...c.columns);}catch(e){if(k===2)throw e;continue;}
    first??={r,x:c.columns[0],y:c.columns[1],i,j,dropped:c.dropped};m[i][j]=m[j][i]=r.r;
    rows.push([v[i].name+' / '+v[j].name,cell(r.n,String(r.n)),cell(r.r,w.unit(r.r)),...(s.o.method?[]:[r.ci?w.unit(r.ci[0])+' do '+w.unit(r.ci[1]):'']),cell(r.p,w.pCell(r.p))]);
   }
   if(!first)stop('Nijedan par varijabli nema dovoljno podataka.');
   const r=first.r,one=[v[first.i],v[first.j]],stat=w.join(I(sym)+'('+r.df+') = '+w.unit(r.r),w.p(r.p),r.ci?w.ci(r.ci,w.unit):'');
   const line=s=>'Povezanost varijabli '+name(one[0])+' i '+name(one[1])+' '+(r.p<.05?'statistički je značajna i '+(r.r>0?'pozitivna':'negativna'):'nije statistički značajna')+', '+s+'.';
   if(s.o.method)notes.push(note('info','Spearmanov ρ mjeri povezanost rangova (monoton odnos). p je približan'+(r.n<10?', a s manje od deset parova grub.':'.')));
   else{
    notes.push(note('info','Pearsonov r opisuje samo pravocrtnu povezanost. Na dijagramu provjeri zakrivljenost i vrijednosti koje odskaču.'));
    if(v.some(q=>q.level===1))notes.push(note('warn','Među varijablama ima ordinalnih. Za njih je prikladniji Spearmanov ρ.'));
    const bad=v.filter(q=>{try{return J.shapiro(J.column(q).filter(a=>a!==null)).p<.05;}catch{return false;}});
    if(bad.length)notes.push(note('warn','Od normalne raspodjele izgleda odstupa: '+bad.map(q=>q.name).join(', ')+'. p i interval za r tada su manje pouzdani; usporedi sa Spearmanovim ρ.'));
   }
   if(k>2)notes.push(note('warn','Računa se '+count(rows.length,'korelacija','korelacije','korelacija')+', a p nije prilagođen broju usporedbi. Što ih je više, lakše je naići na slučajno značajnu. Svaki par koristi sve slučajeve s obje vrijednosti.'));
   else missing(notes,first.dropped);
   return {tables:[table(s.o.method?'Spearmanova korelacija':'Pearsonova korelacija',['Par','n',sym,...(s.o.method?[]:['95 % CI']),'p'],rows)],sentence:[line(stat)],brief:k>2?'':plain(stat),notes:[...notes,...(k===2?[sizeNote(sym,r.r,R)]:[]),note('info','Povezanost sama ne pokazuje uzrok.'),SIDES],
    chart:k===2?{kind:'scatter',x:first.x,y:first.y,ax:one[0].name,ay:one[1].name,line:!s.o.method}:{kind:'heat',names:v.map(q=>q.name),m}};
  },
  reg(s,w){
   const y=s.vars[s.y[0]],px=s.x.map(i=>s.vars[i]),c=J.complete([y,...px]),cols=[],names=[],notes=[];
   if(c.rows.length<3)stop('Premalo redaka s potpunim podacima.');
   px.forEach((v,i)=>{
    const x=c.columns[i+1];if(v.level>0){cols.push(x);names.push(v.name);return;}
    const values=[...new Set(x)].sort((a,b)=>a-b);if(values.length<2)stop('Prediktor '+name(v)+' ima samo jednu kategoriju s podacima.');
    for(const q of values.slice(1)){cols.push(x.map(a=>a===q?1:0));names.push(v.name+': '+label(v,q));}
    notes.push(note('info','Kategorije prediktora '+name(v)+' uspoređuju se s kategorijom „'+label(v,values[0])+'”.'));
   });
   const m=J.regression(c.columns[0],cols),bp=J.breuschPagan(m,cols),k=cols.length,wide=q=>w.n(q.ci[0])+' do '+w.n(q.ci[1]),n=v=>cell(v,w.n(v));
   const rows=[['Konstanta',n(m.intercept.b),n(m.intercept.se),'',cell(m.intercept.t,w.z(m.intercept.t)),cell(m.intercept.p,w.pCell(m.intercept.p)),wide(m.intercept)],...m.slopes.map((q,i)=>[names[i],n(q.b),n(q.se),cell(q.beta,w.z(q.beta)),cell(q.t,w.z(q.t)),cell(q.p,w.pCell(q.p)),wide(q)])];
   const stat=w.join(I('F')+'('+m.k+', '+m.df+') = '+w.z(m.f),w.p(m.p),I('R')+'² = '+w.unit(m.r2),'prilagođeni '+I('R')+'² = '+w.unit(m.adj)),hit=m.slopes.map((q,i)=>[q,names[i]]).filter(q=>q[0].p<.05);
   const sentence=['Model s '+(k===1?'prediktorom':'prediktorima')+' '+px.map(name).join(', ')+(m.p<.05?' objašnjava':' ne objašnjava')+' statistički značajan dio varijance varijable '+name(y)+', '+stat+'.'];
   if(m.p<.05)sentence.push(hit.length?(k>1?'Uz ostale prediktore u modelu statistički su značajni: ':'Statistički je značajan prediktor ')+hit.map(([q,t])=>t+' ('+w.join(I('b')+' = '+w.n(q.b),'\u03b2 = '+w.z(q.beta),w.p(q.p))+')').join(', ')+'.':'Nijedan prediktor sam za sebe nije statistički značajan.');
   const eq=y.name+' = '+w.n(m.intercept.b)+m.slopes.map((q,i)=>(q.b<0?' \u2212 ':' + ')+w.n(Math.abs(q.b))+' · '+names[i]).join('');
   const sw=(()=>{try{return J.shapiro(m.residuals);}catch{return null;}})();
   if(sw)notes.push(sw.p<.05?note('warn','Reziduali izgledaju kao da odstupaju od normalne raspodjele ('+w.join('W = '+w.unit(sw.w),plain(w.p(sw.p)))+').'):note('ok','Shapiro-Wilkov test ne pokazuje odstupanje reziduala od normalnosti.'));
   notes.push(bp.p<.05?note('warn','Raspršenje reziduala izgleda neujednačeno, Breusch-Pagan ('+w.join('\u03c7²('+bp.df+') = '+w.z(bp.lm),plain(w.p(bp.p)))+'). Standardne pogreške i p tada nisu pouzdani.'):note('ok','Breusch-Paganov test ne pokazuje neujednačeno raspršenje reziduala.'));
   const vif=Math.max(...m.slopes.map(q=>q.vif));if(k>1)notes.push(vif>5?note('warn','Prediktori se jako preklapaju (najveći VIF '+w.n(vif,1)+'). Pojedinačni koeficijenti su nestabilni.'):note('ok','Prediktori se ne preklapaju previše (najveći VIF '+w.n(vif,1)+').'));
   if(m.n<10*k+10)notes.push(note('warn','Malo slučajeva ('+m.n+') za '+count(k,'prediktor','prediktora','prediktora')+'. Procjene mogu biti nestabilne.'));
   if([y,...px].some(v=>v.level===1))notes.push(note('info','Ordinalne varijable računaju se kao brojevi s jednakim razmacima.'));
   missing(notes,c.dropped);notes.push(note('info','Na dijagramu reziduala provjeri ima li zakrivljenosti. Regresija sama ne pokazuje uzrok.'),SIDES);
   return {tables:[table('Koeficijenti',['Prediktor','b','SE','\u03b2','t','p','95 % CI za b'],rows,'Jednadžba: '+eq+'.'),table('Model',['n','R²','Prilagođeni R²','Pogreška procjene','Durbin-Watson'],[[cell(m.n,String(m.n)),cell(m.r2,w.unit(m.r2,3)),cell(m.adj,w.unit(m.adj,3)),n(m.s),n(m.dw)]],'Durbin-Watson ima smisla samo ako su redci poredani u vremenu.')],sentence,brief:plain(stat),notes,
    chart:s.o.chart===1?{kind:'scatter',x:m.fitted,y:m.residuals,ax:'Predviđena vrijednost',ay:'Rezidual',zero:true}:k===1&&px[0].level>0?{kind:'scatter',x:cols[0],y:c.columns[0],ax:names[0],ay:y.name,line:true}:{kind:'scatter',x:m.fitted,y:c.columns[0],ax:'Predviđena vrijednost',ay:y.name,same:true}};
  },
  alpha(s,w){
   const v=s.y.map(i=>s.vars[i]),c=J.complete(v),r=J.cronbach(c.columns),notes=[],bad=v.filter((_,i)=>r.items[i].r!==null&&r.items[i].r<0),weak=v.filter((_,i)=>r.items[i].r!==null&&r.items[i].r>=0&&r.items[i].r<.3);
   if(bad.length)notes.push(note('warn','Negativna veza s ostatkom ljestvice: '+bad.map(q=>q.name).join(', ')+'. Vjerojatno je čestica obrnuto postavljena. U Podacima izradi obrnutu varijablu i uvrsti nju.'));
   if(weak.length)notes.push(note('warn','Slaba veza s ostatkom ljestvice (ispod 0,30): '+weak.map(q=>q.name).join(', ')+'.'));
   if(r.alpha<0)notes.push(note('warn','Alfa je negativna, pa čestice ne čine ljestvicu. Provjeri smjer čestica.'));
   notes.push(note('info','Alfa oko 0,70 i više obično se smatra prihvatljivom za istraživanja, ali raste i samim brojem čestica. Ne pokazuje da ljestvica mjeri samo jednu osobinu.'));
   if(c.rows.length<30)notes.push(note('warn','Malo ispitanika ('+c.rows.length+'), pa je interval za alfu širok.'));missing(notes,c.dropped);
   const stat='\u03b1 = '+w.unit(r.alpha)+w.sep+w.ci(r.ci,w.unit);
   return {tables:[table('Pouzdanost ljestvice',['Čestica','M','SD','r s ostatkom','\u03b1 bez čestice'],v.map((q,i)=>{const a=r.items[i];return [q.name,cell(a.mean,w.n(a.mean)),cell(a.sd,w.n(a.sd)),cell(a.r,a.r===null?'':w.unit(a.r)),cell(a.without,a.without===null?'':w.unit(a.without))];}),'\u03b1 = '+w.unit(r.alpha)+(r.standard===null?'':', standardizirana \u03b1 = '+w.unit(r.standard))+'. Zbroj čestica: M = '+w.n(r.mean)+', SD = '+w.n(r.sd)+'.')],
    sentence:['Unutarnja pouzdanost ljestvice od '+count(r.k,'čestice','čestice','čestica')+' ('+I('n')+' = '+r.n+') iznosi '+stat+'.'],brief:plain(stat),notes,chart:{kind:'hbars',bars:v.map((q,i)=>({name:q.name,v:r.items[i].r??0})),axis:'Korelacija čestice s ostatkom ljestvice',line:.3}};
  }
 };
 const small=groups=>{const n=Math.min(...groups.map(g=>g.x.length));return n<5?[note('warn','Najmanja skupina ima samo '+cases(n)+'. Test tada teško može otkriti razliku.')]:[];};

 // ---------- new variables ----------
 // kind: 'mean' or 'sum' of several items, 'reverse' (lowest + highest - value), 'z' and 'ln' of one variable.
 function derive(s,kind,from,range=null){
  const v=from.map(i=>s.vars[i]),n=v[0].x.length;
  if(s.vars.length>=L.vars||(s.vars.length+1)*n>L.cells)stop('Nema mjesta za novu varijablu. Granica je '+L.vars+' varijabli i '+L.cells+' ćelija.');
  const c=v.map(J.column),round=a=>a===null?null:Number(a.toPrecision(12)),used=new Set(s.vars.map(q=>q.name));let x,title,level=2,labels=[];
  if(kind==='mean'||kind==='sum'){
   if(v.length<2)stop('Odaberi najmanje dvije varijable.');
   x=c[0].map((_,i)=>{const r=c.map(q=>q[i]);if(r.includes(null))return null;const t=r.reduce((a,b)=>a+b,0);return kind==='sum'?t:t/r.length;});
   title=(kind==='sum'?'Zbroj: ':'Prosjek: ')+v[0].name;
  }else{
   const a=c[0],have=a.filter(q=>q!==null);if(!have.length)stop('Varijabla nema nijednu vrijednost.');
   if(kind==='reverse'){
    const [lo,hi]=range||[Math.min(...have),Math.max(...have)];if(!(lo<hi)||have.some(q=>q<lo||q>hi))stop('Raspon ljestvice mora obuhvatiti sve vrijednosti varijable.');
    x=a.map(q=>q===null?null:lo+hi-q);labels=v[0].labels.filter(p=>p[0]>=lo&&p[0]<=hi).map(([q,t])=>[lo+hi-q,t]).sort((p,q)=>p[0]-q[0]);level=v[0].level;title=v[0].name+' (obrnuto)';
   }else if(kind==='z'){const m=J.mean(have),d=have.length>1?J.sd(have):0;if(!d)stop('Varijabla nema raspršenje.');x=a.map(q=>q===null?null:(q-m)/d);title='z: '+v[0].name;}
   else{if(have.some(q=>q<=0))stop('Logaritam postoji samo za pozitivne vrijednosti.');x=a.map(q=>q===null?null:Math.log(q));title='ln: '+v[0].name;}
  }
  let t=title.slice(0,L.name).trim(),i=2;while(used.has(t))t=title.slice(0,L.name-4).trim()+' '+i++;
  return {name:t,level,labels,miss:[],x:x.map(round)};
 }

 // ---------- "Koji test?" ----------
 const R_=(test,why,more={})=>({test,why,...more});
 const GUIDE={q:'Što želiš saznati?',a:[
  ['Kako izgledaju moji podaci',{q:'Kakva je varijabla?',a:[['Broj (dob, bodovi, sati)',R_('desc','Prosjek, raspršenje, medijan i histogram opisuju jednu ili više brojčanih varijabli.')],['Kategorija ili ocjena (spol, smjer, slaganje 1 do 5)',R_('freq','Za kategorije se navode frekvencije i postoci.')],['Zanima me je li raspodjela normalna',R_('norm','Shapiro-Wilkov test uz Q-Q dijagram. Odluku ne donosi samo na temelju p.')]]}],
  ['Razlikuju li se skupine ili mjerenja',{q:'Što uspoređuješ?',a:[
   ['Broj, i podaci su otprilike pravilno raspoređeni',{q:'Koje vrijednosti uspoređuješ?',a:[['Jednu skupinu s poznatom vrijednošću',R_('t1','Uspoređuje prosjek uzorka s vrijednošću koju zadaš, npr. s normom.')],['Dvije skupine različitih ljudi',R_('t2','Uspoređuje prosjeke dviju nezavisnih skupina. Uz nejednake varijance koristi Welchovu inačicu.')],['Iste ljude u dva mjerenja (prije i poslije)',R_('tp','Računa razliku za svaku osobu, pa je osjetljiviji od testa za nezavisne skupine.')],['Tri ili više skupina različitih ljudi',R_('anova','Jedan test za sve skupine, a zatim naknadne usporedbe parova. Niz t testova povećava vjerojatnost lažnog nalaza.')],['Iste ljude u tri ili više mjerenja',R_('rm','Uspoređuje prosjeke istih osoba u svim mjerenjima. Ako je sferičnost narušena, koristi Greenhouse-Geisserovu korekciju.')]]}],
   ['Ocjene, poredak ili broj s vrlo nepravilnom raspodjelom',{q:'Koje vrijednosti uspoređuješ?',a:[['Dvije skupine različitih ljudi',R_('mw','Uspoređuje rangove dviju nezavisnih skupina.')],['Iste ljude u dva mjerenja',R_('wx','Uspoređuje rangove razlika istih osoba.')],['Tri ili više skupina različitih ljudi',R_('kw','Uspoređuje rangove više skupina, a zatim parove Dunnovim testom.')],['Iste ljude u tri ili više mjerenja',R_('fr','Uspoređuje rangove mjerenja unutar svake osobe, a zatim parove Wilcoxonovim testom.')]]}],
   ['Kategoriju (npr. prolaz ili pad)',{q:'Jesu li to različiti ljudi?',a:[['Da, svaka je osoba samo u jednoj skupini',R_('chi','Uspoređuje opažene i očekivane frekvencije. Za tablicu 2 × 2 s malo podataka daje i Fisherov točan test.')],['Ne, iste osobe dvaput (dvije kategorije)',R_('mn','Gleda koliko je osoba promijenilo kategoriju u jednom i u drugom smjeru. Kategorije moraju biti iste u oba mjerenja.')]]}]]}],
  ['Jesu li dvije varijable povezane',{q:'Kakve su varijable?',a:[['Obje su brojevi i odnos je otprilike pravocrtan',R_('corr','Pearsonov r mjeri smjer i jačinu pravocrtne povezanosti.',{method:0})],['Barem jedna je ocjena ili poredak, ili odnos nije pravac',R_('corr','Spearmanov ρ koristi rangove, pa traži samo da veza stalno raste ili stalno pada.',{method:1})],['Obje su kategorije',R_('chi','Provjerava ovise li kategorije jedne varijable o kategorijama druge.')]]}],
  ['Mogu li jednu varijablu procijeniti iz drugih',{q:'Kakva je varijabla koju procjenjuješ?',a:[['Broj',R_('reg','Linearna regresija s jednim ili više prediktora; prediktor može biti i kategorija.')],['Kategorija (npr. prolaz ili pad)',R_(null,'Za to služi logistička regresija. Studio je zasad nema.')]]}],
  ['Je li moja ljestvica (upitnik) pouzdana',R_('alpha','Cronbachova alfa pokazuje koliko su odgovori na čestice međusobno usklađeni. Obrnuto postavljene čestice prvo okreni.')]
 ]};
 const csvRows=r=>r.tables.flatMap(t=>[[t.title],t.head,...t.rows.map(q=>q.map(c=>typeof c==='string'?c:c.v)),...(t.foot?[[t.foot]]:[]),[]]);
 return {TESTS,test,GROUPS,valid,initial,options,fit,canY,canG,canX,kinds,label,run,derive,plain,writer,GUIDE,Problem,csvRows,count};
})();
if(typeof module!=='undefined')module.exports=StatIzvjestaj;
