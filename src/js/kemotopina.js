'use strict';
// Kemija: solutions, pH and titration curves. Pure, no DOM. Texts are rich text of KemFormula ("_{a}", "^{−5}").
// Assumptions (also written in the UI): 25 °C, pKw = 14.00, activity coefficients are 1 (concentrations instead of activities),
// volumes add up. pH always comes from the exact charge balance; the textbook approximation is shown next to it.
const KemOtopina=(()=>{
const {fmt,fixed,species,molar,molText}=KemFormula;
const PKW=14,KW=1e-14,lg=x=>-Math.log10(x);
// pKa at 25 °C and zero ionic strength: CRC Handbook of Chemistry and Physics, tables "Dissociation Constants" (Perrin; Serjeant and Dempsey).
// For a base the values belong to its conjugate acid.
const ACIDS=[['Octena kiselina, CH₃COOH',[4.756]],['Mravlja kiselina, HCOOH',[3.75]],['Benzojeva kiselina, C₆H₅COOH',[4.204]],['Mliječna kiselina, C₃H₆O₃',[3.86]],['Fluorovodična kiselina, HF',[3.2]],['Dušikasta kiselina, HNO₂',[3.25]],['Hipokloritna kiselina, HClO',[7.4]],['Oksalna kiselina, H₂C₂O₄',[1.25,3.81]],['Ugljična kiselina, H₂CO₃',[6.35,10.33]],['Jabučna kiselina, C₄H₆O₅',[3.4,5.11]],['Vinska kiselina, C₄H₆O₆',[2.98,4.34]],['Fosforna kiselina, H₃PO₄',[2.16,7.21,12.32]],['Limunska kiselina, C₆H₈O₇',[3.13,4.76,6.4]]];
const BASES=[['Amonijak, NH₃',[9.25]],['Metilamin, CH₃NH₂',[10.66]],['Etilamin, C₂H₅NH₂',[10.65]],['Trimetilamin, (CH₃)₃N',[9.8]],['Piridin, C₅H₅N',[5.23]],['Imidazol, C₃H₄N₂',[6.99]],['Anilin, C₆H₅NH₂',[4.87]],['Natrijev karbonat, Na₂CO₃',[6.35,10.33]],['Natrijev fosfat, Na₃PO₄',[2.16,7.21,12.32]]];
// Transition ranges of indicators: CRC Handbook, "Indicators for Acids and Bases".
const INDICATORS=[['Metiloranž',3.2,4.4,'#e2553d','#e8b431'],['Bromkrezol zeleno',3.8,5.4,'#e0b92f','#3d7fd0'],['Metilno crvenilo',4.8,6,'#d9485f','#e3b530'],['Bromtimol plavo',6,7.6,'#e0b92f','#3f78cf'],['Fenol crveno',6.6,8,'#e0b92f','#d9485f'],['Fenolftalein',8.2,10,'#8f98a3','#d054a4'],['Timolftalein',9.4,10.6,'#8f98a3','#4579d6']];

// Mean number of protons lost by a polyprotic acid at [H+] = h.
function lost(pk,h){let beta=1,sum=1,top=0;pk.forEach((p,i)=>{beta*=10**-p/h;sum+=beta;top+=(i+1)*beta;});return top/sum;}
// Shares of the forms H_nA ... A.
function forms(pk,h){let beta=1;const a=[1,...pk.map(p=>beta*=10**-p/h)],s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s);}
// pH from the charge balance: strong = strong cations − strong anions (mol/L), weak = [{c,pk}] counted from the fully protonated neutral form.
// f decreases steadily with pH, so bisection always finds the only root.
function solvePH(strong,weak=[]){
 const f=p=>{const h=10**-p;return h-KW/h+strong-weak.reduce((q,w)=>q+w.c*lost(w.pk,h),0);};
 let a=-3,b=17;for(let i=0;i<90;i++){const m=(a+b)/2;if(f(m)>0)a=m;else b=m;}return (a+b)/2;
}
const conc=x=>fmt(x,3)+' mol/L',ph=x=>fixed(x,2);
const warnStrong=c=>c>1?['Iznad 1 mol/L aktivnosti se jako razlikuju od koncentracija, pa je stvarni pH drukčiji.']:c>.1?['Iznad 0,1 mol/L zanemareni koeficijenti aktivnosti mogu promijeniti pH za nekoliko desetinki.']:[];

// ---- calculators ---- fields: [key,label,default,min,max]; a text field has the kind 't', a select an array of options.
// run(v) returns {out:[[label,value]], steps:[rich], warn:[text]} and throws an Error with a message for the student.
const Mof=v=>{const q=species(v);if(q.coef!==null)throw Error('Upiši formulu bez broja ispred. Broj koji vrijedi za dio prije točke hidrata stavi uz zagradu, npr. (CaSO4)2·H2O.');if(q.charge)throw Error('Upiši formulu tvari bez naboja, npr. NaCl.');return [molar(q.counts),q.rich,[q.guess&&'Pročitano kao '+q.guess+'.',q.note&&'Pročitano kao '+q.note+'.',q.hint].filter(Boolean)];};
const pks=v=>[v.p1,...(v.n>0?[v.p2]:[]),...(v.n>1?[v.p3]:[])];
const ordered=pk=>{for(let i=1;i<pk.length;i++)if(pk[i]<pk[i-1])throw Error('pKa vrijednosti moraju rasti od prvog do zadnjeg stupnja.');return pk;};
const CALCS=[
 {id:'krutina',name:'Otopina iz krutine',fields:[['f','Formula tvari','NaCl','t'],['c','Koncentracija c (mol/L)',.15,1e-9,100],['V','Volumen otopine V (mL)',250,1e-6,1e7],['w','Čistoća tvari (%)',100,.01,100]],
  run(v){const [M,r,hint]=Mof(v.f),n=v.c*v.V/1000,m=n*M,g=m/(v.w/100);
   return {out:[['Odvaži',fmt(g)+' g '+r],['Dopuni otapalom do',fmt(v.V)+' mL']],steps:['M('+r+') = '+molText(M)+' g/mol','n = c · V = '+fmt(v.c)+' mol/L · '+fmt(v.V/1000)+' L = '+fmt(n)+' mol','m = n · M = '+fmt(n)+' mol · '+molText(M)+' g/mol = '+fmt(m)+' g',...(v.w<100?['m_{odvage} = m / w = '+fmt(m)+' g / '+fmt(v.w/100)+' = '+fmt(g)+' g']:[])],warn:[...hint,.../·/.test(r)?[]:['Ako je tvar hidrat, upiši ga cijelog, npr. CuSO4·5H2O.']]};}},
 {id:'razrjedivanje',name:'Razrjeđivanje',fields:[['x','Traži se',0,['Volumen početne otopine V₁','Početna koncentracija c₁','Konačni volumen V₂','Konačna koncentracija c₂']],['c1','Početna koncentracija c₁ (mol/L)',12,1e-12,100,1],['V1','Volumen početne otopine V₁ (mL)',10,1e-9,1e7,0],['c2','Konačna koncentracija c₂ (mol/L)',.1,1e-12,100,3],['V2','Konačni volumen V₂ (mL)',500,1e-9,1e7,2]],
  run(v){const q={...v},k=['V1','c1','V2','c2'][v.x],name={V1:'V_{1}',c1:'c_{1}',V2:'V_{2}',c2:'c_{2}'},u={V1:' mL',V2:' mL',c1:' mol/L',c2:' mol/L'};
   const [a,b,d]={V1:['c2','V2','c1'],c1:['c2','V2','V1'],V2:['c1','V1','c2'],c2:['c1','V1','V2']}[k];q[k]=q[a]*q[b]/q[d];
   if(q.V1>q.V2*(1+1e-9))throw Error('Razrjeđivanjem koncentracija ne može porasti: V₁ bi bio veći od V₂.');
   return {out:[[name[k],fmt(q[k])+u[k]],['Dodaj otapala',fmt(q.V2-q.V1)+' mL (do '+fmt(q.V2)+' mL)'],['Faktor razrjeđenja',fmt(q.V2/q.V1)]],steps:['c_{1} · V_{1} = c_{2} · V_{2}',name[k]+' = '+name[a]+' · '+name[b]+' / '+name[d]+' = '+fmt(q[a])+u[a]+' · '+fmt(q[b])+u[b]+' / ('+fmt(q[d])+u[d]+') = '+fmt(q[k])+u[k]],warn:[]};}},
 {id:'udio',name:'Maseni udio u koncentraciju',fields:[['f','Formula tvari','HCl','t'],['w','Maseni udio w (%)',37,1e-9,100],['d','Gustoća otopine ρ (g/mL)',1.19,.3,25]],
  run(v){const [M,r,hint]=Mof(v.f),g=v.d*1000*v.w/100,c=g/M,s=1000-10*v.w;
   return {out:[['Množinska koncentracija c',fmt(c)+' mol/L'],['Masena koncentracija γ',fmt(g)+' g/L'],['Molalnost b',s>0?fmt(10*v.w/M/(s/1000))+' mol/kg':'nema otapala']],steps:['M('+r+') = '+molText(M)+' g/mol','γ = w · ρ = '+fmt(v.w/100)+' · '+fmt(v.d*1000)+' g/L = '+fmt(g)+' g/L','c = γ / M = '+fmt(g)+' g/L / '+molText(M)+' g/mol = '+fmt(c)+' mol/L',...(s>0?['b = n / m(otapala): u 1 kg otopine je '+fmt(10*v.w)+' g tvari i '+fmt(s)+' g otapala, b = '+fmt(10*v.w/M/(s/1000))+' mol/kg']:[])],warn:[...hint,'Gustoću uzmi iz tablice za taj udio i temperaturu.']};}},
 {id:'jaka',name:'pH jake kiseline ili baze',fields:[['t','Otopina',0,['Jaka kiselina (npr. HCl, HNO₃)','Jaka baza (npr. NaOH, Ca(OH)₂)']],['c','Koncentracija c (mol/L)',.01,1e-12,10],['z','H⁺ ili OH⁻ po jedinki',1,1,3]],
  run(v){const x=v.c*v.z,p=solvePH(v.t?x:-x),ion=v.t?'OH^{−}':'H^{+}',s=['Potpuna disocijacija: ['+ion+'] = '+(v.z>1?fmt(v.z)+' · ':'')+'c = '+conc(x)],simple=v.t?PKW-lg(x):lg(x);
   s.push(v.t?'pOH = −log['+ion+'] = '+ph(lg(x))+',  pH = 14,00 − pOH = '+ph(simple):'pH = −log['+ion+'] = '+ph(simple));
   if(Math.abs(simple-p)>=.005)s.push('Otopina je vrlo razrijeđena, pa se računa i ionizacija vode: ['+ion+'] = (x + √(x² + 4K_{w})) / 2,  pH = '+ph(p));
   return {out:[['pH',ph(p)],['pOH',ph(PKW-p)],['[H^{+}]',conc(10**-p)]],steps:s,warn:[...warnStrong(x),...(!v.t&&v.z>1?['Druga ionizacija H₂SO₄ nije potpuna, pa je stvarni pH nešto viši.']:[])]};}},
 {id:'slaba',name:'pH slabe kiseline ili baze',fields:[['t','Otopina',0,['Slaba kiselina','Slaba baza']],['k','Tvar',0,'preset'],['c','Koncentracija c (mol/L)',.1,1e-10,10],['n','Broj stupnjeva',0,['1','2','3']],['p1','pKa1',4.756,-2,16],['p2','pKa2',7,-2,16,'n1'],['p3','pKa3',12,-2,16,'n2']],
  run(v){const pk=ordered(pks(v)),N=pk.length,p=solvePH(v.t?N*v.c:0,[{c:v.c,pk}]),h=10**-p,s=[],K=10**-(v.t?PKW-pk.at(-1):pk[0]),x=Math.sqrt(K*v.c),q=(-K+Math.sqrt(K*K+4*K*v.c))/2,ion=v.t?'OH^{−}':'H^{+}',k=v.t?'K_{b}':'K_{a}',toPH=y=>v.t?PKW-lg(y):lg(y),a=q/v.c*100;
   s.push(v.t?'K_{b} = K_{w} / K_{a} = 10^{−('+fixed(PKW,2)+' − '+fixed(pk.at(-1),2)+')} = '+fmt(K,3)+(N>1?' (prvi stupanj baze)':''):'K_{a} = 10^{'+fixed(-pk[0],2)+'} = '+fmt(K,3)+(N>1?' (prvi stupanj)':''));
   s.push('Približno: ['+ion+'] ≈ √('+k+' · c) = √('+fmt(K,3)+' · '+fmt(v.c)+') = '+conc(x)+',  pH ≈ '+ph(toPH(x)));
   s.push('Kvadratna jednadžba: x² + '+k+' · x − '+k+' · c = 0,  x = '+conc(q)+',  pH = '+ph(toPH(q))+',  α = '+fmt(a,3)+' %');
   s.push(a<=5?'α ≤ 5 %, pa je približna formula opravdana.':'α > 5 %, pa približna formula nije dovoljno točna.');
   s.push('Točno, iz bilance naboja (i ionizacija vode'+(N>1?' i svi stupnjevi':'')+'): pH = '+ph(p));
   const names=N===1?(v.t?['BH⁺','B']:['HA','A⁻']):null,share=forms(pk,h);
   return {out:[['pH',ph(p)],['[H^{+}]',conc(h)],...share.map((y,i)=>['Udio '+(names?names[i]:i?'nakon '+i+'. ionizacije':'potpuno protoniranog oblika'),fmt(y*100,3)+' %'])],steps:s,warn:v.c>.5?warnStrong(2):[]};}},
 {id:'pufer',name:'pH pufera',fields:[['p','pKa kiseline',4.756,-2,16],['ca','c(HA), slaba kiselina (mol/L)',.1,1e-9,10],['Va','V(HA) (mL)',50,0,1e6],['cb','c(A⁻), konjugirana baza (mol/L)',.1,1e-9,10],['Vb','V(A⁻) (mL)',50,0,1e6],['t','Dodatak',0,['Bez dodatka','Jaka kiselina','Jaka baza']],['m','Dodana množina H⁺ ili OH⁻ (mmol)',1,0,1e6,'t']],
  run(v){const V=(v.Va+v.Vb)/1000;if(!(V>0))throw Error('Barem jedan volumen mora biti veći od nule.');
   const na=v.ca*v.Va/1000,nb=v.cb*v.Vb/1000,d=v.t?v.m/1000*(v.t===1?1:-1):0,used=d>0?Math.min(d,nb):-Math.min(-d,na),over=Math.abs(d)-Math.abs(used),A=na+used,B=nb-used,p=solvePH((nb-d)/V,[{c:(na+nb)/V,pk:[v.p]}]),before=solvePH(nb/V,[{c:(na+nb)/V,pk:[v.p]}]),s=['n(HA) = '+fmt(na*1000)+' mmol,  n(A^{−}) = '+fmt(nb*1000)+' mmol'],w=[];
   if(d)s.push((d>0?'H^{+} + A^{−} → HA':'OH^{−} + HA → A^{−} + H_{2}O')+':  n(HA) = '+fmt(A*1000)+' mmol,  n(A^{−}) = '+fmt(B*1000)+' mmol'+(over>1e-12?',  suvišak '+(d>0?'H^{+}':'OH^{−}')+' = '+fmt(over*1000)+' mmol':''),'Dodana kiselina ili baza računa se kao da nema volumen.');
   if(A>0&&B>0){const hh=v.p+Math.log10(B/A);s.push('pH = pK_{a} + log(n(A^{−}) / n(HA)) = '+ph(v.p)+' + log('+fmt(B*1000)+' / '+fmt(A*1000)+') = '+ph(hh));
    if(Math.abs(hh-p)>=.005)s.push('Točno, iz bilance naboja: pH = '+ph(p)+'. Razlika nastaje jer je dio pufera ioniziran ili je otopina razrijeđena.');
    if(B/A>10||A/B>10)w.push('Omjer je izvan raspona 1 : 10 do 10 : 1, pa je kapacitet pufera slab.');
   }else if(!d){s.push('Prisutan je samo jedan oblik, pa Henderson-Hasselbalchova jednadžba ne vrijedi. Iz bilance naboja: pH = '+ph(p));w.push('Otopina sa samo jednim oblikom nije pufer.');
   }else{s.push('Jedan oblik je potrošen, pa Henderson-Hasselbalchova jednadžba ne vrijedi. Iz bilance naboja: pH = '+ph(p));w.push('Kapacitet pufera je premašen.');}
   return {out:[['pH',ph(p)],...(d?[['Promjena pH',(p>=before?'+':'')+ph(p-before)+' (prije '+ph(before)+')']]:[]),['c(HA) + c(A^{−})',conc((na+nb)/V)]],steps:s,warn:w};}},
 {id:'priprava',name:'Pufer zadanog pH',fields:[['p','pKa kiseline',4.756,-2,16],['h','Željeni pH',5,-1,15],['c','Ukupna koncentracija (mol/L)',.1,1e-6,10],['V','Volumen pufera (mL)',500,1e-3,1e7]],
  run(v){const r=10**(v.h-v.p),n=v.c*v.V/1000,b=n*r/(1+r),a=n-b,p=solvePH(b/(v.V/1000),[{c:v.c,pk:[v.p]}]),w=[];
   if(r>10||r<.1)w.push('Željeni pH je više od 1 jedinice od pKa. Odaberi kiselinu s bližim pKa jer je kapacitet slab.');if(Math.abs(p-v.h)>=.02)w.push('Tako razrijeđen ili kiseo pufer imao bi pH '+ph(p)+', a ne '+ph(v.h)+', jer se dio kiseline ionizira.');
   return {out:[['n(HA)',fmt(a*1000)+' mmol'],['n(A^{−})',fmt(b*1000)+' mmol'],['Točan pH te otopine',ph(p)]],steps:['n(A^{−}) / n(HA) = 10^{pH − pKa} = 10^{'+fixed(v.h-v.p,2)+'} = '+fmt(r),'n(HA) + n(A^{−}) = c · V = '+fmt(n*1000)+' mmol','n(HA) = '+fmt(n*1000)+' / (1 + '+fmt(r)+') = '+fmt(a*1000)+' mmol,  n(A^{−}) = '+fmt(b*1000)+' mmol'],warn:w};}},
 {id:'uzorak',name:'Koncentracija iz titracije',fields:[['ct','Koncentracija titranta (mol/L)',.1,1e-9,100],['Ve','Utrošak do točke ekvivalencije (mL)',18.45,1e-6,1e6],['V','Volumen uzorka (mL)',20,1e-6,1e6],['a','Stehiometrijski broj uzorka',1,1,20],['b','Stehiometrijski broj titranta',1,1,20]],
  run(v){const n=v.ct*v.Ve/1000,x=n*v.a/v.b,c=x/(v.V/1000);return {out:[['c(uzorak)',fmt(c)+' mol/L'],['n(uzorak)',fmt(x*1000)+' mmol']],steps:['n(titrant) = c · V = '+fmt(v.ct)+' mol/L · '+fmt(v.Ve/1000)+' L = '+fmt(n)+' mol','n(uzorak) = n(titrant) · '+fmt(v.a)+' / '+fmt(v.b)+' = '+fmt(x)+' mol','c(uzorak) = n / V = '+fmt(x)+' mol / '+fmt(v.V/1000)+' L = '+fmt(c)+' mol/L'],warn:[]};}},
];

// "pH = 4,76" for a symbol, "Odvaži: 2,1 g" for words.
const pair=(a,b)=>a+(/(^|\s)\p{L}{4,}/u.test(a)?': ':' = ')+b;

// ---- titration ---- t: {t:0 strong acid,1 weak acid,2 strong base,3 weak base, pk, c, V, ct}; acids with a strong base, bases with a strong acid.
const steps=t=>t.t%2?t.pk.length:1;
function pHat(t,v){
 const V=t.V+v,a=t.c*t.V/V,b=t.ct*v/V;
 if(t.t===0)return solvePH(b-a);if(t.t===2)return solvePH(a-b);
 return solvePH(t.t===1?b:t.pk.length*a-b,[{c:a,pk:t.pk}]);
}
// Titrant volume at which the solution has the given pH (exact, from the same charge balance); NaN when it is never reached.
function volumeAt(t,p){
 const h=10**-p,d=h-KW/h,n=t.t%2?lost(t.pk,h):0;
 const v=t.t===0?t.V*(t.c-d)/(t.ct+d):t.t===1?t.V*(t.c*n-d)/(t.ct+d):t.V*(t.c*(t.t===2?1:t.pk.length-n)+d)/(t.ct-d);
 return (t.t<2?t.ct+d:t.ct-d)>0&&v>=-1e-9?Math.max(0,v):NaN;
}
function titrate(t){
 const n=steps(t),Ve=t.c*t.V/t.ct,Vmax=Ve*n*(n>1?1.3:1.6),up=t.t<2,p0=pHat(t,0),p1=pHat(t,Vmax),pts=[];
 for(let i=0;i<=160;i++)pts.push([Vmax*i/160,0]);
 for(let i=1;i<240;i++){const v=volumeAt(t,p0+(p1-p0)*i/240);if(v>0&&v<Vmax)pts.push([v,0]);}
 pts.sort((a,b)=>a[0]-b[0]);for(const q of pts)q[1]=pHat(t,q[0]);
 const points=Array.from({length:n},(_,i)=>{const v=(i+1)*Ve,jump=Math.abs(pHat(t,v+.01*Ve)-pHat(t,v-.01*Ve));return {v,pH:pHat(t,v),jump,clear:jump>=.5,half:t.t%2?{v:v-Ve/2,pH:pHat(t,v-Ve/2),pk:up?t.pk[i]:t.pk[n-1-i]}:null};});
 // An indicator suits a point when the middle of its range is reached within 0.5 % of that volume.
 const indicators=INDICATORS.map(([name,a,b,ca,cb])=>{const v=volumeAt(t,(a+b)/2);let best=null;points.forEach((q,i)=>{if(!q.clear||!Number.isFinite(v))return;const e=(v-q.v)/q.v*100;if(!best||Math.abs(e)<Math.abs(best.e))best={i,e};});return {name,a,b,ca,cb,v,best,fits:!!best&&Math.abs(best.e)<=.5};});
 return {Ve,Vmax,pts,points,indicators,p0,p1};
}
function titrationSteps(t,r){
 const what=['jake kiseline','slabe kiseline','jake baze','slabe baze'][t.t],titrant=t.t<2?'NaOH':'HCl',n=steps(t),s=['Titracija '+what+' otopinom '+titrant+'. V_{e} = c · V / c_{t} = '+fmt(t.c)+' · '+fmt(t.V)+' / '+fmt(t.ct)+' = '+fmt(r.Ve)+' mL'+(n>1?' po stupnju':'')];
 s.push('Početak: pH = '+ph(r.p0));
 r.points.forEach((q,i)=>{if(q.half)s.push('Polovica '+(n>1?(i+1)+'. stupnja':'puta do V_{e}')+' ('+fmt(q.half.v)+' mL): pH = '+ph(q.half.pH)+(Math.abs(q.half.pH-q.half.pk)<.1?', približno pK_{a} = '+ph(q.half.pk):'. Ovdje se pH razlikuje od pK_{a} = '+ph(q.half.pk)+', pa se pK_{a} s te točke ne može očitati.'));s.push((n>1?(i+1)+'. t':'T')+'očka ekvivalencije: V = '+fmt(q.v)+' mL, pH = '+ph(q.pH)+(q.clear?'':'. Skok nije izražen, pa se ta točka ne može dobro očitati.'));});
 return s;
}
const okTitration=t=>!!t&&[0,1,2,3].includes(t.t)&&Array.isArray(t.pk)&&t.pk.length>=1&&t.pk.length<=3&&t.pk.every((p,i)=>Number.isFinite(p)&&p>=-2&&p<=16&&(!i||p>=t.pk[i-1]))&&[[t.c,1e-5,10],[t.V,.01,1e5],[t.ct,1e-5,10]].every(([x,a,b])=>Number.isFinite(x)&&x>=a&&x<=b)&&t.c/t.ct<=1000&&t.ct/t.c<=1000;
return {pair,PKW,ACIDS,BASES,INDICATORS,CALCS,lost,forms,solvePH,pHat,volumeAt,titrate,titrationSteps,okTitration};
})();
if(typeof module!=='undefined')module.exports=KemOtopina;
