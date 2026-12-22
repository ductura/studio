'use strict';
// Studio Tablica: the screen (grid, formula line, sheets, files) and the picture for the note. Changes are made by TablUredi, results come from TablRacun.
(()=>{
const J=TablJezgra,F=TablFormat,U=TablUredi,G=TablGraf,L=J.LIMITS,GRID=['#1b1e22','#e1e4e8','#ffffff'];
const TEXTS=[['','Zadana'],['#1b1e22','Crna'],['#c0392b','Crvena'],['#1f7a4d','Zelena'],['#2458a6','Plava'],['#8a5a00','Smeđa'],['#6b7280','Siva']],FILLS=[['','Bez ispune'],['#fdf1c7','Žuta'],['#dff2e1','Zelena'],['#dcebfb','Plava'],['#fbdfd8','Crvena'],['#ebe4f7','Ljubičasta'],['#eceef1','Siva']];
// Short help for the functions that coursework needs most; the others are offered by name only.
const HELP={SUM:'(raspon) zbraja brojeve',AVERAGE:'(raspon) računa prosjek',MIN:'(raspon) najmanja vrijednost',MAX:'(raspon) najveća vrijednost',COUNT:'(raspon) broji ćelije s brojem',COUNTA:'(raspon) broji popunjene ćelije',COUNTIF:'(raspon; uvjet) broji ćelije koje zadovoljavaju uvjet, npr. ">5"',COUNTIFS:'(raspon1; uvjet1; raspon2; uvjet2) broji uz više uvjeta',SUMIF:'(raspon; uvjet; što zbrojiti) zbraja uz uvjet',SUMIFS:'(što zbrojiti; raspon1; uvjet1; …) zbraja uz više uvjeta',AVERAGEIF:'(raspon; uvjet; čega je prosjek) prosjek uz uvjet',SUMPRODUCT:'(raspon1; raspon2) zbroj umnožaka',IF:'(uvjet; ako da; ako ne)',IFS:'(uvjet1; vrijednost1; uvjet2; vrijednost2; …)',IFERROR:'(izraz; zamjena ako je pogreška)',AND:'(uvjet1; uvjet2) istina ako vrijede svi',OR:'(uvjet1; uvjet2) istina ako vrijedi barem jedan',ROUND:'(broj; decimale) zaokružuje',ROUNDUP:'(broj; decimale) zaokružuje od nule',ROUNDDOWN:'(broj; decimale) zaokružuje prema nuli',ABS:'(broj) apsolutna vrijednost',SQRT:'(broj) drugi korijen',VLOOKUP:'(što; tablica; stupac; FALSE) traži u prvom stupcu',HLOOKUP:'(što; tablica; redak; FALSE) traži u prvom retku',XLOOKUP:'(što; gdje tražiti; što vratiti; ako nema)',INDEX:'(raspon; redak; stupac) vraća ćeliju',MATCH:'(što; raspon; 0) redni broj pronađenoga',MEDIAN:'(raspon) medijan',MODE:'(raspon) najčešća vrijednost',LARGE:'(raspon; k) k-ta najveća',SMALL:'(raspon; k) k-ta najmanja',RANK:'(broj; raspon) mjesto u poretku','STDEV.S':'(raspon) standardna devijacija uzorka','STDEV.P':'(raspon) standardna devijacija populacije','VAR.S':'(raspon) varijanca uzorka',CORREL:'(raspon x; raspon y) korelacija',SLOPE:'(y; x) nagib pravca',INTERCEPT:'(y; x) odsječak pravca',PMT:'(kamata po razdoblju; broj razdoblja; iznos) rata, predznak je suprotan iznosu',PV:'(kamata; broj razdoblja; uplata) sadašnja vrijednost',FV:'(kamata; broj razdoblja; uplata; početni iznos) buduća vrijednost',NPV:'(stopa; tokovi) sadašnja vrijednost, prvi tok je na kraju prvog razdoblja',IRR:'(tokovi) interna stopa povrata',RATE:'(broj razdoblja; uplata; iznos) kamata po razdoblju',NPER:'(kamata; uplata; iznos) broj razdoblja',TODAY:'() današnji datum',DATE:'(godina; mjesec; dan) datum',YEAR:'(datum) godina',MONTH:'(datum) mjesec',DAY:'(datum) dan',CONCAT:'(tekst1; tekst2) spaja tekst',TEXTJOIN:'(razdjelnik; TRUE; raspon) spaja tekst s razdjelnikom',LEFT:'(tekst; broj znakova) početak teksta',RIGHT:'(tekst; broj znakova) kraj teksta',MID:'(tekst; početak; broj znakova) dio teksta',LEN:'(tekst) broj znakova',TRIM:'(tekst) briše suvišne razmake',UPPER:'(tekst) velika slova',LOWER:'(tekst) mala slova'};
// The time in a zip file has no time zone, so the local time is written.
const clock=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString();};
const FORMULA_START=/[=(;+\-*/^&<>:,]\s*$/;
// Kept while the studio rebuilds its screen after undo; `owner` is the note they belong to.
// headed: sheet name -> what the student said about the first row of its tables; without an entry it is recognised.
let owner=null,sel={r:0,c:0,r2:0,c2:0},pos=[0,0],focusGrid=false,openChart=-1,clip=null,lost=null,headed=new Map(),shown=null,engine=null,engineTimer=0;
const area=q=>[Math.min(q.r,q.r2),Math.min(q.c,q.c2),Math.max(q.r,q.r2),Math.max(q.c,q.c2)],name=([r1,c1,r2,c2])=>J.addr(r1,c1)+(r1===r2&&c1===c2?'':':'+J.addr(r2,c2));
// A step keeps a picture of its results only when they cannot simply be calculated again.
const many=s=>{let n=0;for(const q of s.sheets)for(const a in q.cells)if(a&&++n>1500)return true;return false;};
const heavy=s=>many(s)||s.sheets.some(q=>Object.values(q.cells).some(e=>{const f=J.rawOf(e);return U.isFormula(f)&&/\b(TODAY|NOW|RAND|RANDBETWEEN)\(/.test(f);}));

// ---------- picture ----------
const drawn=new WeakMap();
function pictureOf(s){
 if(s.closed)return s.late?{...s.pic,late:true}:s.pic;if(s.pic)return s.pic;let p=drawn.get(s);if(p)return p;
 if(heavy(s)){p=U.picture(s,s.active,(r,c)=>{const v=U.raw(s,s.active,r,c);return U.isFormula(v)?'…':typeof v==='string'&&v[0]==="'"?v.slice(1):v;},800,420,(i,r,c)=>{const v=U.raw(s,i,r,c);return U.isFormula(v)?undefined:typeof v==='string'&&v[0]==="'"?v.slice(1):v;});p.late=true;}
 else{const m=new J.Model(s);p=U.picture(s,s.active,(r,c)=>m.get(s.active,r,c),800,420,(...a)=>m.get(...a));}
 if(Object.isFrozen(s))drawn.set(s,p);return p;
}
// `seen` collects the texts exactly as they fit into the picture.
function paint(c,s,seen){
 if(s===shown&&!seen)return;// the open state is on the grid, its canvas is hidden
 const p=pictureOf(s),size=n=>typeof Pristup13!=='undefined'?Math.max(n,Pristup13.najmanjiTekst()):n;
 if(p.g){const q=G.draw(c,p.g,600,360,{size,corner:s.demo?'Izmišljeni podaci':'',note:[p.late&&!s.closed?'rezultati se vide kad otvoriš tablicu':'',s.closed?'Podaci nisu uključeni':''].filter(Boolean).join(', ')});if(seen)seen.g=q.seen;return;}
 c.fillStyle='#f6f7f8';c.fillRect(0,0,600,360);c.textBaseline='middle';
 const text=(t,x,y,w,align,font,col)=>{c.font=font;c.fillStyle=col;c.textAlign=align;let q=t;if(c.measureText(q).width>w){while(q.length>1&&c.measureText(q+'…').width>w)q=q.slice(0,-1);q+='…';}c.fillText(q,x,y);return q;};
 const top=text(p.t,20,21,s.demo?380:560,'left','600 '+size(15)+'px DM, sans-serif',GRID[0]);if(s.demo)text('Izmišljeni podaci',580,21,170,'right',size(12)+'px DM, sans-serif','#565e66');
 const wide=p.w.reduce((a,b)=>a+b,0),tall=p.h.reduce((a,b)=>a+b,0);
 if(seen)seen.t=top;
 if(!wide||!tall){text('Prazna tablica',300,180,500,'center',size(16)+'px DM, sans-serif','#565e66');return;}
 // A small table is enlarged so that it can be read in the note.
 const k=Math.min(2,560/wide,290/tall),X=[20],Y=[42];for(const w of p.w)X.push(X.at(-1)+w*k);for(const h of p.h)Y.push(Y.at(-1)+h*k);
 c.fillStyle='#ffffff';c.fillRect(20,42,wide*k,tall*k);
 for(const [r,q,,,z] of p.c){const f=s.styles[z]?.f;if(f){c.fillStyle=f;c.fillRect(X[q],Y[r],X[q+1]-X[q],Y[r+1]-Y[r]);}}
 c.strokeStyle=GRID[1];c.lineWidth=.8;c.beginPath();for(const x of X){c.moveTo(x,42);c.lineTo(x,42+tall*k);}for(const y of Y){c.moveTo(20,y);c.lineTo(20+wide*k,y);}c.stroke();
 const full=new Set(p.c.filter(q=>q[2]).map(q=>q[0]+'/'+q[1]));
 for(const [r,q,t,a,z] of p.c){
  const x=s.styles[z]||{},y=(Y[r]+Y[r+1])/2;let end=q+1;if(a==='l')while(end<p.w.length&&!full.has(r+'/'+end))end++;
  const font=(x.i?'italic ':'')+(x.b?'600 ':'')+Math.min(size(12.5*k),(Y[r+1]-Y[r])*.8)+'px DM, sans-serif',col=x.c||GRID[0];
  const drawnText=t&&text(t.split('\n')[0],a==='r'?X[q+1]-4*k:a==='c'||a==='x'?(X[q]+X[q+1])/2:X[q]+4*k,y,(a==='l'?X[end]:X[q+1])-X[q]-6*k,{l:'left',r:'right'}[a]||'center',font,col);seen?.c.push(drawnText);
  if(x.e){c.strokeStyle=GRID[0];c.lineWidth=1;c.beginPath();const [x1,x2,y1,y2]=[X[q],X[q+1],Y[r],Y[r+1]];for(const [side,...l] of [['t',x1,y1,x2,y1],['b',x1,y2,x2,y2],['l',x1,y1,x1,y2],['r',x2,y1,x2,y2]])if(x.e.includes(side)){c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);}c.stroke();}
 }
 const note=[p.m?'Još redaka u tablici: '+p.m:'',p.late?(s.closed?'neki rezultati nisu bili izračunati':'rezultati se vide kad otvoriš tablicu'):'',s.closed?'Podaci nisu uključeni':''].filter(Boolean).join(', ');if(note)text(note,20,350,560,'left',size(12)+'px DM, sans-serif','#565e66');
}
// The state for someone else: what the picture shows and nothing more (no formulas, other sheets, hidden rows, exact values or cut text).
function closed(s){
 if(s.closed)return s;
 const p=pictureOf(s),seen={c:[]},styles=[{}],at=new Map();paint(document.createElement('canvas').getContext('2d'),s,seen);
 if(p.g){const out={closed:1,demo:s.demo,late:!!p.late,pic:{t:'',w:[],h:[],c:[],m:0,g:G.closed(p.g,seen.g)},styles};if(!U.validClosed(out))throw Error('closed');return out;}
 const c=p.c.map(([r,q,,a,z],i)=>{const x=Object.fromEntries(['b','i','c','f','e'].filter(k=>s.styles[z]?.[k]).map(k=>[k,s.styles[z][k]])),k=JSON.stringify(x);if(k!=='{}'&&!at.has(k)){at.set(k,styles.length);styles.push(x);}return [r,q,seen.c[i],a,at.get(k)||0];});
 const out={closed:1,demo:s.demo,late:!!p.late,pic:{t:seen.t,w:[...p.w],h:[...p.h],c,m:p.m},styles};if(!U.validClosed(out))throw Error('closed');return out;
}
// Rows that are hidden in the program but stay readable in the exported file; '' when there are none.
function hiddenRows(s,only=-1){
 return s.sheets.map((q,i)=>{
  if(!q.hide||only>=0&&i!==only)return '';const full=new Set(Object.entries(q.cells).filter(e=>J.rawOf(e[1])!==null).map(e=>J.parseAddr(e[0])[0])),list=q.hide.filter(r=>full.has(r)).map(r=>r+1),runs=[];
  for(const r of list)if(runs.at(-1)?.[1]===r-1)runs.at(-1)[1]=r;else runs.push([r,r]);
  return list.length?'„'+q.name+'”: '+runs.slice(0,8).map(([a,b])=>a===b?a:a+' do '+b).join(', ')+(runs.length>8?' i drugi':''):'';
 }).filter(Boolean).join('; ');
}
// Filtered rows of a sheet without a filter (an imported one that was not carried over) are written to .xlsx as hidden by hand.
const hiddenNote=(s,list,csv,only=-1)=>'U tablici ima skrivenih redaka s podacima ('+list+'). '+(csv?'U datoteci CSV bit će vidljivi.':'U datoteci .xlsx ostaju skriveni, ali ih primatelj može prikazati i pročitati.'+
 (s.sheets.some((q,i)=>(only<0||i===only)&&!q.flt&&q.fh?.length)?' Filtar iz uvezene datoteke nije prenesen, pa će filtrirani redci ondje biti skriveni kao rukom i SUBTOTAL 1 do 11 brojit će ih.':''));
function describe(s){
 if(s.closed&&s.pic.g)return G.describe(s.pic.g)+' Podaci nisu uključeni.';
 if(s.closed)return 'Tablica, list '+s.pic.t+'. Podaci nisu uključeni. '+s.pic.c.map(q=>q[2]).filter(Boolean).slice(0,60).join('; ');
 if(s===shown)return 'Tablica je otvorena za uređivanje.';// its canvas is hidden, the grid itself can be read
 if(U.face(s))return G.describe(pictureOf(s).g);
 const q=s.sheets[s.active],[r,c]=U.used(q);if(r<0)return 'Prazna tablica.';
 const head=[];for(let j=0;j<=Math.min(c,7);j++){const v=U.raw(s,s.active,0,j);if(typeof v==='string'&&!U.isFormula(v))head.push(v);}
 return 'Tablica, list '+q.name+', raspon A1:'+J.addr(r,c)+'.'+(head.length?' Prvi redak: '+head.join(', ')+'.':'');
}

// ---------- example ----------
// All names and numbers are invented.
function sample(step=2){
 const s=U.blank();s.demo=true;s.sheets[0].name='Prodaja';const put=(a,v,x)=>{const [r,c]=J.parseAddr(a);U.put(s,0,r,c,v,x?U.styleIndex(s,x):undefined);},head={b:1,f:'#dcebfb',w:1,a:'c'},eur={n:'#,##0.00\\ "€"'};
 put('A1','Štand sa sladoledom (izmišljeni podaci za vježbu)',{b:1});put('A3','Cijena kuglice');put('C3',1.8,{...eur,f:'#fdf1c7'});put('A4','Trošak kuglice');put('C4',.65,{...eur,f:'#fdf1c7'});
 ['Mjesec','Kuglice','Prihod','Trošak','Dobit','Udio u dobiti'].forEach((t,i)=>put(J.addr(5,i),t,head));
 [['svibanj',2140],['lipanj',3890],['srpanj',6420],['kolovoz',7015],['rujan',2760]].forEach(([m,n],i)=>{
  const r=i+7;put('A'+r,m);put('B'+r,n,{n:'#,##0'});if(!step)return;
  put('C'+r,'=B'+r+'*$C$3',eur);put('D'+r,'=B'+r+'*$C$4',eur);put('E'+r,'=C'+r+'-D'+r,eur);if(step>1)put('F'+r,'=E'+r+'/$E$12',{n:'0.0%'});
 });
 if(step){put('A12','Ukupno',{b:1,e:'t'});for(const q of ['B','C','D','E'])put(q+'12','=SUM('+q+'7:'+q+'11)',{b:1,e:'t',...(q==='B'?{n:'#,##0'}:eur)});}
 if(step>1){put('F12','=SUM(F7:F11)',{b:1,e:'t',n:'0.0%'});put('A14','Najbolji mjesec');put('C14','=INDEX(A7:A11,MATCH(MAX(E7:E11),E7:E11,0))',{b:1});}
 s.sheets[0].w={0:96,2:96,3:96,4:96,5:104};return U.tidy(s);
}

// ---------- screen ----------
function mountClosed(s,panel){
 const q=el('section','',panel,'tablLost');el('strong','Podaci nisu uključeni',q);el('p','Ovdje je samo slika tablice ili grafikona. Formule, ostali listovi i skriveni redci ostali su u izvornom radu, pa se tablica ovdje ne može mijenjati.',q);
 btn('Izvezi PNG',()=>canvas10('calc',s,2400).toBlob(b=>{if(b)download(b,'Tablica.png');}),'f10action',el('div','',panel,'f10row'));
}
function mount(api){
 const {state:s,canvas,panel,tools,commit,report:tell}=api,view=canvas.parentElement;if(s.closed)return mountClosed(s,panel);view.hidden=true;shown=s;
 const mine=typeof doc==='undefined'?null:doc.id;if(owner!==mine){owner=mine;sel={r:0,c:0,r2:0,c2:0};pos=[0,0];lost=null;openChart=-1;headed.clear();}
 clearTimeout(engineTimer);engine||=new TablRacun.Racun();const calc=engine;calc.onchange=()=>{version++;draw();state();ink();};
 const action=(parent,label,fn,cls='')=>btn(label,fn,'f10action '+cls,parent),row=(parent,cls='')=>el('div','',parent,'tablRow '+cls),undoers=[],on=(e,t,f,o)=>{e.addEventListener(t,f,o);undoers.push(()=>e.removeEventListener(t,f,o));};
 const coarse=matchMedia('(pointer:coarse)').matches,headW=44,headH=coarse?34:26,Z=coarse?32:22;
 let version=1,dead=false,ed=null,span=null,frame=0,drag=null,kind=coarse?'touch':'mouse',X,Y,FR,saveTimer=0;
 const sheet=()=>s.sheets[s.active],now=()=>U.look(s,s.active,sel.r,sel.c),every=()=>area(sel);
 // Hidden rows are left out of copying, sums and changes of an area.
 const hiddenSet=()=>new Set(sheet().hide||[]),skips=b=>(sheet().hide||[]).some(r=>r>=b[0]&&r<=b[2]),seenRows=([r1,,r2])=>{const off=hiddenSet(),out=[];for(let r=r1;r<=r2;r++)if(!off.has(r))out.push(r);return out;};

 // ----- elements
 const root=el('div','',tools,'tabl'),bar=row(root,'tablBar'),line=row(root,'tablLine'),where=el('input','',line,'tablName'),fx=el('textarea','',line,'tablFx'),hint=el('div','',root,'tablHint');
 where.type='text';where.setAttribute('aria-label','Ćelija ili raspon');where.autocomplete='off';where.spellcheck=false;fx.rows=1;fx.setAttribute('aria-label','Sadržaj ćelije');
 const grid=el('div','',root,'tablGrid'),space=el('div','',grid,'tablSpace'),pane=el('div','',space,'tablPane');grid.tabIndex=0;grid.setAttribute('role','grid');grid.setAttribute('aria-label','Tablica. Strelice biraju ćeliju, tipkanje je popunjava, Tab izlazi iz tablice.');grid.setAttribute('aria-rowcount',L.rows+1);grid.setAttribute('aria-colcount',L.cols+1);grid.setAttribute('aria-multiselectable','true');space.setAttribute('role','presentation');pane.setAttribute('role','presentation');
 const heads=el('div','',pane,'tablHeads');heads.setAttribute('role','row');heads.setAttribute('aria-rowindex','1');const corner=el('div','',heads,'tablCorner');corner.setAttribute('role','columnheader');corner.setAttribute('aria-label','Cijeli list');
 const mark=cls=>{const m=el('div','',pane,cls);m.setAttribute('aria-hidden','true');m.hidden=true;return m;},box=mark('tablSel'),here=mark('tablHere'),goal=mark('tablGoal'),guide=mark('tablGuide'),knob=mark('tablKnob'),grab=mark('tablGrab');
 const cell=el('textarea','',pane,'tablEdit');cell.rows=1;cell.hidden=true;cell.setAttribute('aria-label','Upis u ćeliju');for(const q of [cell,fx]){q.spellcheck=false;q.autocomplete='off';q.setAttribute('autocapitalize','off');q.maxLength=L.text;}
 const tabs=row(root,'tablTabs'),foot=row(root,'tablFoot'),info=el('span','',foot,'tablInfo'),busy=el('span','',foot,'tablBusy'),halt=action(foot,'Zaustavi',()=>calc.stop()),again=action(foot,'Izračunaj',()=>calc.again(s));halt.hidden=again.hidden=true;busy.setAttribute('role','status');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Listovi');
 const charts=el('div','',root,'tablCharts');

 // ----- geometry
 function measure(){
  const q=sheet(),hide=new Set(q.hide||[]);X=new Float64Array(L.cols+1);Y=new Float64Array(L.rows+1);
  for(let c=0;c<L.cols;c++)X[c+1]=X[c]+(q.w?.[c]??80);for(let r=0;r<L.rows;r++)Y[r+1]=Y[r]+(hide.has(r)?0:Math.max(q.h?.[r]??22,Z));
  space.style.width=headW+X[L.cols]+'px';space.style.height=headH+Y[L.rows]+'px';
  // Frozen rows and columns that would take most of a small screen scroll like the others.
  const [a,b]=q.fr||[0,0];FR=[Y[a]<(grid.clientHeight-headH)*.6?a:0,X[b]<(grid.clientWidth-headW)*.6?b:0];
 }
 const find=(T,v)=>{let lo=0,hi=T.length-2;while(lo<hi){const m=lo+hi+1>>1;if(T[m]<=v)lo=m;else hi=m-1;}return lo;};
 const px=c=>headW+X[c]-(c<FR[1]?0:grid.scrollLeft),py=r=>headH+Y[r]-(r<FR[0]?0:grid.scrollTop);
 function lines(T,fr,from,room){const out=[];for(let i=0;i<fr;i++)if(T[i+1]>T[i])out.push(i);for(let i=Math.max(fr,find(T,from+T[fr]));i<T.length-1&&T[i]-from<room;i++)if(T[i+1]>T[i])out.push(i);return out;}
 // What lies under a point of the screen.
 function hit(e){
  const b=pane.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,xx=Math.max(0,x-headW),yy=Math.max(0,y-headH);
  return {r:yy<Y[FR[0]]?find(Y,yy):find(Y,yy+grid.scrollTop),c:xx<X[FR[1]]?find(X,xx):find(X,xx+grid.scrollLeft),x,y,left:x<headW,top:y<headH};
 }
 const spans=()=>(sheet().merge||[]).map(U.boxOf),spanAt=(r,c)=>spans().find(m=>r>=m[0]&&r<=m[2]&&c>=m[1]&&c<=m[3]);
 function reveal(r,c){
  const g=grid,w=g.clientWidth-headW,h=g.clientHeight-headH;
  if(c>=FR[1]){if(X[c]-g.scrollLeft<X[FR[1]])g.scrollLeft=X[c]-X[FR[1]];else if(X[c+1]-g.scrollLeft>w)g.scrollLeft=Math.min(X[c]-X[FR[1]],X[c+1]-w);}
  if(r>=FR[0]){if(Y[r]-g.scrollTop<Y[FR[0]])g.scrollTop=Y[r]-Y[FR[0]];else if(Y[r+1]-g.scrollTop>h)g.scrollTop=Math.min(Y[r]-Y[FR[0]],Y[r+1]-h);}
 }

 // ----- drawing
 const rows=new Map(),caps=new Map(),pen=document.createElement('canvas').getContext('2d');let pass=0;
 const wide=(t,x)=>{pen.font=(x.i?'italic ':'')+(x.b?'600 ':'')+'13px DM, sans-serif';return pen.measureText(t).width;};
 function fill(d,r,c,m){
  const q=sheet(),x=s.styles[U.styleOf(q.cells[J.addr(r,c)])],v=calc.get(s.active,r,c),late=v===undefined,t=late?{text:'…'}:F.show(v,x.n),al=late?'c':U.align(v,x);let w=X[c+1]-X[c],h=Y[r+1]-Y[r],text=t.text,z=c<FR[1]?2:0,over=false;
  if(m){w=X[m[3]+1]-X[m[1]];h=Y[m[2]+1]-Y[m[0]];z++;}
  else if(typeof v==='number'){if(text.length*6>w-8&&wide(text,x)>w-9){if(!x.n&&Math.abs(v)<1e11)for(let k=8;k>=0;k--){const q=F.show(J.round(v,k),'').text;if(wide(q,x)<=w-9){text=q;break;}}if(wide(text,x)>w-9)text='#'.repeat(Math.max(1,Math.floor((w-6)/8)));}}
  else if(text&&!x.w&&al==='l'&&text.length*5>w-8){let k=c+1;const need=Math.min(1400,wide(text,x)+8);while(k<L.cols&&w<need&&(c<FR[1])===(k<FR[1])&&J.rawOf(q.cells[J.addr(r,k)])===null&&!spanAt(r,k)){w+=X[k+1]-X[k];k++;}over=k>c+1;}
  d.className='tablCell '+al+(x.w?' wrap':'')+(J.isErr(v)?' bad':'');
  const e=x.e||'',edge=[e.includes('t')&&'inset 0 1px #1b1e22',e.includes('b')&&'inset 0 -1px #1b1e22',e.includes('l')&&'inset 1px 0 #1b1e22',e.includes('r')&&'inset -1px 0 #1b1e22'].filter(Boolean).join(),col=x.c||(/^#[\da-f]{6}$/i.test(t.color)?t.color:'');
  d.style.cssText='left:'+(headW+X[c])+'px;width:'+w+'px;height:'+h+'px;z-index:'+(over?z+1:z)+';'+(x.b?'font-weight:600;':'')+(x.i?'font-style:italic;':'')+(x.u?'text-decoration:underline;':'')+(x.f?'background:'+x.f+';':'')+(col?'color:'+col+';':'')+(edge?'box-shadow:'+edge+';':'');
  d.textContent=text;d.title=J.isErr(v)?v.why:text!==t.text?'Stupac je preuzak: '+t.text:'';d.version=version;
 }
 function render(){
  frame=0;if(dead||!grid.clientWidth)return;pass++;const w=grid.clientWidth,h=grid.clientHeight,sx=grid.scrollLeft,sy=grid.scrollTop;pane.style.width=w+'px';pane.style.height=h+'px';pos=[sx,sy];
  const R=lines(Y,FR[0],sy,h-headH),C=lines(X,FR[1],sx,w-headW),[r1,c1,r2,c2]=every(),joined=spans().filter(m=>m[2]>=R[0]&&m[0]<=R.at(-1)&&m[3]>=C[0]&&m[1]<=C.at(-1));heads.style.height=headH+'px';corner.style.width=headW+'px';
  for(const c of C){
   let d=caps.get(c);if(!d){d=el('div',J.colName(c),heads,'tablCap');d.setAttribute('role','columnheader');d.setAttribute('aria-colindex',c+2);caps.set(c,d);}
   d.pass=pass;d.style.cssText='left:'+px(c)+'px;width:'+(X[c+1]-X[c])+'px;'+(c<FR[1]?'z-index:2;':'');d.classList.toggle('in',c>=c1&&c<=c2);
  }
  for(const r of R){
   let o=rows.get(r);if(!o){const d=el('div','',pane,'tablLineRow');d.setAttribute('role','row');d.setAttribute('aria-rowindex',r+2);const cap=el('div',String(r+1),d,'tablNo');cap.setAttribute('role','rowheader');cap.style.width=headW+'px';rows.set(r,o={d,cap,cells:new Map()});}
   o.pass=pass;o.d.style.cssText='top:'+py(r)+'px;height:'+(Y[r+1]-Y[r])+'px;z-index:'+(r<FR[0]?2:1);o.cap.classList.toggle('in',r>=r1&&r<=r2);
   for(const c of C){
    let d=o.cells.get(c);const m=joined.length?joined.find(q=>r>=q[0]&&r<=q[2]&&c>=q[1]&&c<=q[3]):null;
    if(!d){d=el('div','',o.d);d.id='tabl-'+r+'-'+c;d.setAttribute('role','gridcell');d.setAttribute('aria-colindex',c+2);o.cells.set(c,d);}
    d.pass=pass;
    if(m){// a joined cell is drawn once, from the first of its rows and columns that is on the screen
     if(r===R.find(q=>q>=m[0])&&c===C.find(q=>q>=m[1])){fill(d,m[0],m[1],m);d.style.top=Y[m[0]]-Y[r]+'px';o.d.style.zIndex=r<FR[0]?4:3;}else{d.className='tablCell';d.textContent='';d.style.cssText='display:none';}d.version=0;
    }else if(d.version!==version)fill(d,r,c,null);
    d.style.transform=c<FR[1]?'':'translateX('+-sx+'px)';
    const pick=r>=r1&&r<=r2&&c>=c1&&c<=c2;if(d.pick!==pick){d.pick=pick;d.setAttribute('aria-selected',String(pick));}
   }
   for(const [c,d] of o.cells)if(d.pass!==pass){d.remove();o.cells.delete(c);}
  }
  for(const [r,o] of rows)if(o.pass!==pass){o.d.remove();rows.delete(r);}for(const [c,d] of caps)if(d.pass!==pass){d.remove();caps.delete(c);}
  if(rows.get(sel.r)?.cells.has(sel.c))grid.setAttribute('aria-activedescendant','tabl-'+sel.r+'-'+sel.c);else grid.removeAttribute('aria-activedescendant');
  place(box,[r1,c1,r2,c2]);place(here,spanAt(sel.r,sel.c)||[sel.r,sel.c,sel.r,sel.c]);if(r1===r2&&c1===c2)box.hidden=true;
  const end=corners([r1,c1,r2,c2]),free=!ed&&end&&end.sure;knob.hidden=!free||kind==='touch';grab.hidden=!free||kind!=='touch';if(end)for(const k of [knob,grab]){k.style.left=Math.min(end.x2,w-7)+'px';k.style.top=Math.min(end.y2,h-7)+'px';}
  if(clip?.cut&&!ed&&drag?.type!=='fill'){if(clip.cut.sheet===sheet().name)place(goal,clip.cut.box);else goal.hidden=true;}
  if(ed)seat();
 }
 // Edges of an area on the screen, cut at the frozen part and at the headers.
 function corners([r1,c1,r2,c2]){
  const fx0=headW+X[FR[1]],fy0=headH+Y[FR[0]],cut=(v,frozen,edge)=>frozen?v:Math.max(edge,v),x1=cut(px(c1),c1<FR[1],fx0),x2=cut(headW+X[c2+1]-(c2<FR[1]?0:grid.scrollLeft),c2<FR[1],fx0),y1=cut(py(r1),r1<FR[0],fy0),y2=cut(headH+Y[r2+1]-(r2<FR[0]?0:grid.scrollTop),r2<FR[0],fy0);
  return x2>x1&&y2>y1&&x1<grid.clientWidth&&y1<grid.clientHeight?{x1,y1,x2,y2,sure:(c2<FR[1]||x2>fx0)&&(r2<FR[0]||y2>fy0)}:null;
 }
 function place(d,b){const q=corners(b);d.hidden=!q;if(q)d.style.cssText='left:'+(q.x1-1)+'px;top:'+(q.y1-1)+'px;width:'+(q.x2-q.x1+1)+'px;height:'+(q.y2-q.y1+1)+'px';}
 const draw=()=>{if(!frame&&!dead)frame=requestAnimationFrame(render);};

 // ----- state line
 const widgets=[];let waitTimer=0;
 function state(){
  if(dead)return;busy.textContent=calc.stopped?'Izračun je zaustavljen, rezultati nisu osvježeni.':'';halt.hidden=true;again.hidden=!calc.stopped;
  clearTimeout(waitTimer);const late=()=>{if(!dead&&calc.waiting.size){busy.textContent=calc.busy?'Računam…':'Čitam datoteku…';halt.hidden=false;}};if(calc.since&&calc.waiting.size){const left=180-(performance.now()-calc.since);if(left<=0)late();else waitTimer=setTimeout(late,left);}
  const [r1,c1,r2,c2]=every(),{n,k,sum,bad,hidden,nested}=r1!==r2||c1!==c2?U.selected(s,s.active,every(),(...p)=>calc.get(...p)):{n:0,k:0};
  const num=v=>F.show(J.round(v,10),now().n).text,one=calc.get(s.active,sel.r,sel.c);const total=n>1&&!bad?'Zbroj: '+num(sum)+'   Prosjek: '+num(sum/n)+'   Broj: '+n:k>1?'Popunjeno ćelija: '+k:'';info.textContent=total?total+(hidden?'   Samo vidljivi redci'+(nested?', bez ćelija sa SUBTOTAL':'')+'.':''):J.isErr(one)?one.code+' '+one.why:'';
 }
 const editText=()=>F.edit(U.raw(s,s.active,sel.r,sel.c),now().n);
 function follow(){if(!ed){where.value=name(every());fx.value=editText();}for(const f of widgets)f();state();draw();}
 function select(r,c,extend=false,show=true){
  r=Math.max(0,Math.min(L.rows-1,r));c=Math.max(0,Math.min(L.cols-1,c));
  if(extend){sel.r2=r;sel.c2=c;}else{const m=spanAt(r,c);sel=m?{r:m[0],c:m[1],r2:m[2],c2:m[3]}:{r,c,r2:r,c2:c};}
  if(show)reveal(r,c);follow();
 }

 // ----- changes
 let waiting=null;// the step of a large table that is not saved yet
 function save(label){
  clearTimeout(saveTimer);waiting=null;s.pic=null;if(!heavy(s)){commit(label);return;}
  // The step of a large table waits a little for the results, so that its picture shows them; it is saved in any case.
  const shot=()=>{if(!calc.stopped&&!calc.busy)s.pic=U.picture(s,s.active,(r,c)=>calc.get(s.active,r,c)??null,800,420,(...a)=>calc.get(...a));},keep=waiting=()=>{if(waiting!==keep||dead)return;waiting=null;clearTimeout(saveTimer);commit(label);};
  saveTimer=setTimeout(keep,400);// Taking over the results and saving are two tasks, so that neither blocks the page for long.
  calc.done().then(()=>setTimeout(()=>{if(waiting!==keep||dead)return;shot();keep();}));
 }
 // Returns the refusal, or null when the change was made. TablUredi checks before it writes, so a refused change leaves the book as it was.
 // `one` is [sheet, row, column] when nothing but that cell was written: a large table is then not read through again.
 function change(label,fn,one){
  const known=!!one&&Object.hasOwn(s.sheets[one[0]].cells,J.addr(one[1],one[2]));
  const before=U.clone(s);tell('');try{fn();}catch(e){if(e instanceof J.FormulaError||e instanceof U.TableLimit||e?.name==='TableFileError'){tell(e.message);return e;}throw e;}
  if(!known)U.tidy(s);if(s.styles.length>L.styles*.8)U.cleanStyles(s);
  // A book that could not be saved must not stay on the screen as if it were.
  if(!U.valid(s)){Object.assign(s,before);s.active=Math.min(s.active,s.sheets.length-1);version++;measure();sheets();follow();const bad=Error('Promjena nije provedena jer se tablica nakon nje ne bi mogla spremiti.');tell(bad.message);return bad;}
  calc.sync(s,one);version++;measure();sheets();save(label);follow();return null;
 }
 // A change of an area that passes over hidden rows says so.
 function around(label,b,fn){const off=skips(b),bad=change(label,fn);if(!bad&&off)tell('Skriveni redci nisu mijenjani.',true);return bad;}
 const style=(label,patch)=>around(label+' '+name(every()),every(),()=>U.restyle(s,s.active,every(),patch));

 // ----- typing
 const target=()=>document.activeElement===fx?fx:cell,twin=(t,v)=>{t.value=v;(t===fx?cell:fx).value=v;};
 function seat(){// the input over the cell; hidden while another sheet is shown for picking references
  const away=ed.si!==s.active;cell.classList.toggle('away',away);if(away)return;const w=X[ed.c+1]-X[ed.c],room=grid.clientWidth-px(ed.c)-4,h=Y[ed.r+1]-Y[ed.r],rowsOf=cell.value.split('\n');
  cell.style.left=px(ed.c)+'px';cell.style.top=py(ed.r)+'px';cell.style.width=Math.max(Math.min(room,Math.max(w,wide(rowsOf.reduce((a,b)=>b.length>a.length?b:a,''),{})*1.24+22)),60)+'px';cell.style.height=Math.max(h,rowsOf.length*20+6)+'px';
 }
 function begin(text,mode,input=cell){
  reveal(sel.r,sel.c);ed={si:s.active,r:sel.r,c:sel.c,mode};span=null;cell.value=text;if(input===cell)fx.value=text;cell.hidden=false;seat();if(input===cell){cell.focus({preventScroll:true});cell.setSelectionRange(text.length,text.length);}suggest();draw();
 }
 function leave(back=true){ed=null;span=null;cell.hidden=true;goal.hidden=true;hint.replaceChildren();if(back)grid.focus({preventScroll:true});}
 function home(){if(ed.si!==s.active){s.active=ed.si;measure();sheets();}sel={r:ed.r,c:ed.c,r2:ed.r,c2:ed.c};version++;}
 function cancel(){if(!ed)return;home();leave();tell('');follow();}
 // Returns false when the text was refused; the student then stays in the cell.
 function finish(back=true){
  if(!ed)return true;const {si,r,c}=ed,t=target(),text=t.value;home();
  if(text===F.edit(U.raw(s,si,r,c),U.look(s,si,r,c).n)){leave(back);follow();return true;}
  const old=ed;ed=null;const bad=change((text.trim()===''?'Brisanje ':'Unos u ')+J.addr(r,c),()=>U.type(s,si,r,c,text),[si,r,c]);
  if(bad){ed=old;twin(t,text);t.focus({preventScroll:true});if(bad.at!==undefined)t.setSelectionRange(bad.at,bad.at);draw();return false;}
  leave(back);follow();return true;
 }
 // What is still being typed when the studio is closed or left. A formula that is not finished is kept as text; while only the
 // tab is hidden it stays in its field.
 function keep(final){
  if(!ed)return;const t=target(),text=t.value,at=J.addr(ed.r,ed.c);
  try{F.read(text);}catch{if(!final)return;}
  if(finish(false)||!final)return;twin(t,"'"+text);if(finish(false))toast('Formula nije potpuna pa je u ćeliju '+at+' spremljena kao tekst.');
 }
 const typed=e=>{const t=e.target;if(!ed){const p=t.selectionStart;begin(t.value,'edit',fx);fx.setSelectionRange(p,p);}twin(t,t.value);span=null;seat();suggest();};
 // A click or an arrow writes a reference when the formula expects one.
 const pointing=()=>{if(!ed)return false;const t=target(),v=t.value;return v[0]==='='&&(!!span||FORMULA_START.test(v.slice(0,t.selectionStart)));};
 function point(b){
  const t=target(),at=span?span.at:t.selectionStart,to=span?span.at+span.n:t.selectionEnd,ref=(ed.si===s.active?'':J.quoteSheet(sheet().name)+'!')+name(b);
  twin(t,t.value.slice(0,at)+ref+t.value.slice(to));t.setSelectionRange(at+ref.length,at+ref.length);span={at,n:ref.length,b};place(goal,b);seat();
 }
 function suggest(){
  goal.hidden=true;hint.replaceChildren();hint.first=null;if(!ed)return;const t=target(),v=t.value.slice(0,t.selectionStart);if(v[0]!=='='||(v.match(/"/g)||[]).length%2)return;
  const m=/(?:^|[=(;+\-*/^&<>,\s])([a-z][a-z\d.]*)$/i.exec(v);
  if(m&&!/^[a-z]{1,3}\d+$/i.test(m[1])){
   const up=m[1].toUpperCase(),all=TablFunkcije.names().filter(n=>n.startsWith(up)).sort((a,b)=>(b in HELP)-(a in HELP)||a.length-b.length).slice(0,6);
   for(const n of all){const b=action(hint,n,()=>take(n));b.tabIndex=-1;b.onpointerdown=e=>e.preventDefault();if(HELP[n])b.title=n+HELP[n];}
   if(all.length){hint.first=all[0];el('small',HELP[all[0]]?all[0]+HELP[all[0]]:'Tab upisuje prvu funkciju.',hint);return;}
  }
  // The function whose arguments are being written.
  const stack=[];for(const q of v.replace(/"[^"]*"/g,'').matchAll(/([a-z][a-z\d.]*)?\(|\)/gi))if(q[0]===')')stack.pop();else stack.push((q[1]||'').toUpperCase());const f=stack.at(-1);if(f&&HELP[f])el('small',f+HELP[f],hint);
 }
 function take(n){const t=target(),p=t.selectionStart,from=p-/[a-z\d.]*$/i.exec(t.value.slice(0,p))[0].length;twin(t,t.value.slice(0,from)+n+'('+t.value.slice(p));t.focus();t.setSelectionRange(from+n.length+1,from+n.length+1);seat();suggest();}
 let column=null;// column where a line of entries with Tab began; Enter returns to it
 function step(dr,dc,extend=false){
  const m=spanAt(sel.r,sel.c);let r=extend?sel.r2:sel.r,c=extend?sel.c2:sel.c;if(m&&!extend){if(dr>0)r=m[2];if(dc>0)c=m[3];}
  do{r+=dr;c+=dc;}while(dr&&r>=0&&r<L.rows&&Y[r+1]===Y[r]);if(r>=0&&r<L.rows&&c>=0&&c<L.cols)select(r,c,extend);
 }
 // Ctrl and an arrow: the edge of a filled block, or the next filled cell.
 function jump(dr,dc,extend){
  const full=(r,c)=>r>=0&&c>=0&&r<L.rows&&c<L.cols&&U.raw(s,s.active,r,c)!==null,[R,C]=U.used(sheet());let r=extend?sel.r2:sel.r,c=extend?sel.c2:sel.c;
  if(full(r,c)&&full(r+dr,c+dc))while(full(r+dr,c+dc)){r+=dr;c+=dc;}
  else{do{r+=dr;c+=dc;}while(r>=0&&c>=0&&r<=R&&c<=C&&!full(r,c));if(!full(r,c)){r=dr>0?L.rows-1:dr<0?0:r;c=dc>0?L.cols-1:dc<0?0:c;}}
  select(r,c,extend);
 }
 const ARROWS={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
 function writing(e){
  if(e.isComposing)return;const t=e.target,a=ARROWS[e.key];
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}
  else if(e.key==='Enter'){
   e.preventDefault();if(e.altKey){t.setRangeText('\n',t.selectionStart,t.selectionEnd,'end');typed(e);return;}
   if(finish()){if(column!==null)select(sel.r+1,column);else step(e.shiftKey?-1:1,0);column=null;}
  }else if(e.key==='Tab'){
   e.preventDefault();if(hint.first){take(hint.first);return;}const from=column??ed?.c??sel.c;if(finish()){step(0,e.shiftKey?-1:1);column=from;}
  }else if(e.key==='F4'){
   e.preventDefault();const v=t.value,p=t.selectionStart,m=v[0]==='='&&[...v.matchAll(/(\$?)([A-Z]{1,3})(\$?)(\d+)/gi)].find(q=>q.index<=p&&q.index+q[0].length>=p);if(!m)return;
   const next=!m[1]&&!m[3]?'$'+m[2]+'$'+m[4]:m[1]&&m[3]?m[2]+'$'+m[4]:m[3]?'$'+m[2]+m[4]:m[2]+m[4];t.setRangeText(next,m.index,m.index+m[0].length,'end');typed(e);
  }else if(a&&ed?.mode==='enter'&&t===cell){
   e.preventDefault();if(pointing()){const b=span?.b||[sel.r,sel.c,sel.r,sel.c],q=e.shiftKey&&span?[b[0],b[1],Math.max(b[0],b[2]+a[0]),Math.max(b[1],b[3]+a[1])]:[b[0]+a[0],b[1]+a[1],b[0]+a[0],b[1]+a[1]];if(q[0]>=0&&q[1]>=0&&q[2]<L.rows&&q[3]<L.cols){reveal(q[2],q[3]);point(q);draw();}}
   else if(finish()){column=null;step(...a);}
  }else if(e.key==='F2'){e.preventDefault();if(ed)ed.mode=ed.mode==='enter'?'edit':'enter';}
 }
 function moving(e){
  if(e.target!==grid||e.isComposing)return;const a=ARROWS[e.key],mod=(e.ctrlKey||e.metaKey)&&!e.altKey,k=e.key.toLowerCase(),page=Math.max(1,Math.floor((grid.clientHeight-headH)/Z)-2);let used=true;
  if(a)mod?jump(...a,e.shiftKey):step(...a,e.shiftKey);
  else if(e.key==='Enter')step(e.shiftKey?-1:1,0);
  else if(e.key==='PageDown'||e.key==='PageUp')select((e.shiftKey?sel.r2:sel.r)+(e.key==='PageDown'?page:-page),e.shiftKey?sel.c2:sel.c,e.shiftKey);
  else if(e.key==='Home')select(mod?0:e.shiftKey?sel.r2:sel.r,0,e.shiftKey);
  else if(e.key==='End'){const [R,C]=U.used(sheet());select(mod?Math.max(0,R):e.shiftKey?sel.r2:sel.r,Math.max(0,C),e.shiftKey);}
  else if(e.key==='Delete'||e.key==='Backspace')wipe();
  else if(e.key==='F2')begin(editText(),'edit');
  else if(mod&&k==='a'){const [R,C]=U.used(sheet());sel={r:0,c:0,r2:Math.max(0,R),c2:Math.max(0,C)};follow();}
  else if(mod&&k==='b')toggle('b','Podebljano');else if(mod&&k==='i')toggle('i','Kurziv');else if(mod&&k==='u')toggle('u','Podcrtano');
  else if(mod&&k==='d')copyDown(true);else if(mod&&k==='r')copyDown(false);
  else if(mod&&(k==='z'||k==='y')){focusGrid=true;document.querySelector('.proButtons10 [aria-label="'+(k==='y'||e.shiftKey?'Ponovi promjenu':'Poništi promjenu')+'"]')?.click();focusGrid=false;}
  // The character itself goes into the input that has just received the focus.
  else if(!mod&&([...e.key].length===1||e.key==='Dead'||e.key==='Process')&&(!e.altKey||e.getModifierState('AltGraph')||[...e.key].length===1&&!/\w/.test(e.key))){begin('','enter');return;}
  else if(e.key==='Escape'&&clip?.cut){clip.cut=null;goal.hidden=true;}
  else used=false;
  if(a||e.key==='Enter')column=null;if(used){e.preventDefault();e.stopPropagation();}
 }
 on(grid,'keydown',moving);for(const t of [cell,fx]){on(t,'keydown',writing);on(t,'input',typed);on(t,'click',()=>{span=null;suggest();});}
 on(fx,'focus',()=>{if(!ed)begin(fx.value,'edit',fx);});
 // A refused formula keeps the focus in its cell; selecting the address would take it back and start the refusal again.
 on(where,'focus',()=>{if(!ed||finish(false))where.select();});
 on(where,'keydown',e=>{
  if(e.key!=='Enter')return;e.preventDefault();e.stopPropagation();const q=J.readRef(where.value.trim());
  if(!q){tell('Upiši ćeliju ili raspon, na primjer B4 ili A1:C10.');return;}const b=J.box(q);if(b[0]>=L.rows||b[1]>=L.cols)return tell('List ima '+L.rows+' redaka i '+L.cols+' stupaca.');
  tell('');sel={r:b[0],c:b[1],r2:Math.min(b[2],L.rows-1),c2:Math.min(b[3],L.cols-1)};reveal(b[0],b[1]);grid.focus({preventScroll:true});follow();
 });
 // Leaving the grid for another part of the studio stores what was typed.
 on(document,'pointerdown',e=>{if(ed&&!root.contains(e.target))finish(false);},true);

 // ----- pointer
 // The edge of a column or row under the pointer, for changing its size.
 const near=h=>{const T=h.top?X:Y,q=h.top?h.c:h.r,v=h.top?h.x:h.y,p=h.top?px:py;if(h.top===h.left)return -1;if(p(q)+T[q+1]-T[q]-v<6)return q;if(q&&v-p(q)<5){let k=q-1;while(k>0&&T[k+1]===T[k])k--;return k;}return -1;};
 function press(e){
  kind=e.pointerType||'mouse';if(e.button||e.target===cell)return;
  if(e.target===knob||e.target===grab){e.preventDefault();drag={type:e.target===knob?'fill':'grow',from:every(),to:null};pane.setPointerCapture(e.pointerId);return;}
  if(kind==='touch')return;// a finger scrolls; a tap comes as a click
  e.preventDefault();const h=hit(e);if(ed&&pointing()&&!h.left&&!h.top){drag={type:'point',from:[h.r,h.c]};point([h.r,h.c,h.r,h.c]);pane.setPointerCapture(e.pointerId);return;}
  if(!finish())return;grid.focus({preventScroll:true});column=null;const at=near(h);
  if(at>=0){drag={type:'size',axis:h.top?1:0,line:at,start:h.top?h.x:h.y,to:0};guide.hidden=false;track(e);}else{choose(h,e.shiftKey);drag={type:'pick',h};}
  pane.setPointerCapture(e.pointerId);
 }
 function choose(h,extend){
  if(h.left&&h.top)sel={r:0,c:0,r2:L.rows-1,c2:L.cols-1};
  else if(h.top)sel={r:0,c:extend?sel.c:h.c,r2:L.rows-1,c2:h.c};
  else if(h.left)sel={r:extend?sel.r:h.r,c:0,r2:h.r,c2:L.cols-1};
  else return select(h.r,h.c,extend);
  follow();
 }
 let last=null,timer=0;
 function track(e){
  if(!drag){if(e.pointerType==='mouse'){const h=hit(e),i=near(h);pane.style.cursor=i<0?'':h.top?'col-resize':'row-resize';}return;}
  last=e;const h=hit(e),b=pane.getBoundingClientRect();
  if(drag.type==='size'){const v=drag.axis?h.x:h.y;drag.to=v-drag.start;guide.style.cssText=drag.axis?'left:'+v+'px;top:0;width:2px;height:100%':'top:'+v+'px;left:0;height:2px;width:100%';return;}
  if(drag.type==='point'){const [r,c]=drag.from;point([Math.min(r,h.r),Math.min(c,h.c),Math.max(r,h.r),Math.max(c,h.c)]);}
  else if(drag.type==='pick'){if(drag.h.top||drag.h.left)choose({...h,top:drag.h.top,left:drag.h.left},true);else if(h.r!==sel.r2||h.c!==sel.c2)select(h.r,h.c,true,false);}
  else if(drag.type==='grow'){sel={r:drag.from[0],c:drag.from[1],r2:Math.max(drag.from[0],h.r),c2:Math.max(drag.from[1],h.c)};follow();}
  else{// fill: along the direction in which the pointer is further from the source
   const [r1,c1,r2,c2]=drag.from,dr=h.r>r2?h.r-r2:h.r<r1?h.r-r1:0,dc=h.c>c2?h.c-c2:h.c<c1?h.c-c1:0;drag.to=!dr&&!dc?null:Math.abs(dr)*Z>=Math.abs(dc)*80?[Math.min(r1,h.r),c1,Math.max(r2,h.r),c2]:[r1,Math.min(c1,h.c),r2,Math.max(c2,h.c)];if(drag.to)place(goal,drag.to);else goal.hidden=true;
  }
  const dx=drag.h?.left?0:e.clientX>b.right-8?18:e.clientX<b.left+headW?-18:0,dy=drag.h?.top?0:e.clientY>b.bottom-8?18:e.clientY<b.top+headH?-18:0;clearInterval(timer);if(dx||dy)timer=setInterval(()=>{if(!drag)return clearInterval(timer);grid.scrollBy(dx,dy);track(last);},45);
 }
 function release(e){
  clearInterval(timer);if(!drag)return;const d=drag;drag=null;guide.hidden=true;if(d.type!=='point')goal.hidden=true;
  if(e.type==='pointercancel')return draw();
  if(d.type==='size'&&Math.abs(d.to)>2){
   const q=every(),T=d.axis?X:Y,all=d.axis?q[0]===0&&q[2]===L.rows-1:q[1]===0&&q[3]===L.cols-1,[a,b]=[q[d.axis],q[d.axis+2]],many=all&&d.line>=a&&d.line<=b,from=many?a:d.line,to=many?b:d.line;
   change(d.axis?'Širina stupca':'Visina retka',()=>U.size(s,s.active,d.axis,Array.from({length:to-from+1},(_,i)=>from+i),T[d.line+1]-T[d.line]+d.to));
  }
  if(d.type==='fill'&&d.to){const to=d.to;if(!around('Ispunjeno '+name(to),to,()=>U.fill(s,s.active,d.from,to,e.ctrlKey||e.metaKey))){sel={r:to[0],c:to[1],r2:to[2],c2:to[3]};follow();}}
  draw();
 }
 on(pane,'pointerdown',press);on(pane,'pointermove',track);on(pane,'pointerup',release);on(pane,'pointercancel',release);
 // A pen selects like a mouse, so it must not scroll.
 on(pane,'touchstart',e=>{if(kind==='pen'||e.touches[0]?.touchType==='stylus'||e.target===knob||e.target===grab)e.preventDefault();},{passive:false});
 on(pane,'click',e=>{
  if(kind!=='touch'||e.target===cell||e.target===grab||e.target===knob)return;const h=hit(e);if(ed&&pointing()&&!h.left&&!h.top){span=null;point([h.r,h.c,h.r,h.c]);target().focus({preventScroll:true});return;}
  const same=!ed&&!h.left&&!h.top&&h.r===sel.r&&h.c===sel.c&&document.activeElement===grid;if(!finish())return;grid.focus({preventScroll:true});if(same)begin(editText(),'edit');else choose(h,false);
 });
 on(pane,'dblclick',e=>{if(kind==='touch'||e.target===cell)return;const h=hit(e),i=near(h);if(i>=0){if(h.top)fit(i,i);}else if(!h.left&&!h.top&&!ed)begin(editText(),'edit');});
 on(grid,'scroll',draw,{passive:true});
 // Width by content; long text does not widen a column beyond a readable size.
 function fit(a,b){change('Širina stupca po sadržaju',()=>{const need=new Map();for(const [k,e] of Object.entries(sheet().cells)){const p=J.parseAddr(k);if(p[1]<a||p[1]>b||spanAt(...p))continue;const x=s.styles[U.styleOf(e)];need.set(p[1],Math.max(need.get(p[1])||0,wide(F.show(calc.get(s.active,...p)??null,x.n).text.split('\n')[0],x)+12));}for(const [c,w] of need)U.size(s,s.active,1,[c],w>12?Math.min(340,Math.max(40,w)):0);});}

 // ----- commands
 const wipe=()=>around('Brisanje '+name(every()),every(),()=>U.clear(s,s.active,every()));
 const toggle=(k,label)=>{const v=now()[k];style(v?label+' isključeno':label,{[k]:v?0:1});};
 function copyDown(down){const b=every();if(down?b[0]===b[2]:b[1]===b[3])return tell(down?'Odaberi ćeliju i ćelije ispod nje.':'Odaberi ćeliju i ćelije desno od nje.');const top=seenRows(b)[0]??b[0];around('Ispunjeno '+name(b),b,()=>U.fill(s,s.active,down?[top,b[1],top,b[3]]:[b[0],b[1],b[2],b[1]],b,true));}
 // Continues the filled beginning of the selection over the empty rest of it.
 function series(){
  const b=every(),rows=seenRows(b),H=rows.length,W=b[3]-b[1]+1;if(H*W<2)return tell('Odaberi početak niza i ćelije koje treba ispuniti.');if(H*W>L.cells)return tell('Odabir je prevelik.');
  const full=(r,c)=>U.raw(s,s.active,rows[r],b[1]+c)!==null,any=(n,f)=>Array.from({length:n},(_,i)=>f(i)).some(Boolean),down=H>1&&(W===1||!any(W,i=>full(H-1,i))),most=down?H:W;let n=0;while(n<most&&any(down?W:H,i=>down?full(n,i):full(i,n)))n++;
  if(!n||n===most)return tell('Upiši početak niza (npr. 1 i 2, ili siječanj), a ostatak odabira ostavi praznim.');around('Ispunjen niz '+name(b),b,()=>U.fill(s,s.active,down?[rows[0],b[1],rows[n-1],b[3]]:[b[0],b[1],b[2],b[1]+n-1],b));
 }
 // Sum of the numbers above (or to the left), or under the selected numbers.
 function sum(){
  const only=()=>tell('Zbroj računa samo vidljive retke (SUBTOTAL), kao i traka stanja.',true);
  if(!finish())return;const b=every(),num=(r,c)=>r>=0&&c>=0&&typeof calc.get(s.active,r,c)==='number';
  if(b[0]!==b[2]||b[1]!==b[3]){
   const [R,C]=U.used(sheet()),end=Math.min(b[2],Math.max(R,b[0])),right=Math.min(b[3],Math.max(C,b[1])),empty=end>b[0]&&!Array.from({length:right-b[1]+1},(_,i)=>U.raw(s,s.active,end,b[1]+i)).some(v=>v!==null),off=hiddenSet();let line=empty?end:end+1;const last=line-1;while(off.has(line))line++;if(line>=L.rows)return tell('Ispod odabira nema mjesta za zbroj.');
   if(!change('Zbroj',()=>{if(Array.from({length:right-b[1]+1},(_,i)=>U.raw(s,s.active,line,b[1]+i)).some(v=>v!==null))throw new U.TableLimit('Ćelije ispod odabira nisu prazne.');for(let c=b[1];c<=right;c++)U.type(s,s.active,line,c,U.sumFormula(s,s.active,[b[0],c,last,c]));})){select(line,b[1]);if(skips([b[0],0,last]))only();}return;
  }
  let r=sel.r-1,c=sel.c-1;while(num(r,sel.c))r--;while(num(sel.r,c))c--;const from=r<sel.r-1?[r+1,sel.c,sel.r-1,sel.c]:c<sel.c-1?[sel.r,c+1,sel.r,sel.c-1]:null,f=from?U.sumFormula(s,s.active,from):'=SUM()';begin(f,'edit');if(!from)cell.setSelectionRange(5,5);suggest();if(f.startsWith('=SUBTOTAL'))only();
 }

 // ----- clipboard
 const quote=t=>/[\t\n\r"]/.test(t)?'"'+t.replaceAll('"','""')+'"':t,safe=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),flat=t=>t.replace(/\r/g,'').replace(/\n+$/,'');let asked=false;
 function carry(e,cut){
  if(ed||document.activeElement!==grid&&!asked)return;e.preventDefault();const b=every(),block=U.copy(s,s.active,b);if(!block.h)return tell('Odabrani redci su skriveni.');
  if(cut&&block.skipped)return tell('Odabir ima skrivene retke, pa se ne može izrezati. Kopiraj vidljive ćelije ili prikaži sve retke.');if(block.h*block.w>200000)return tell('Odabir je prevelik za kopiranje.');
  const T=Array.from({length:block.h},()=>Array(block.w).fill('')),H=T.map(r=>r.map(()=>'<td></td>'));
  for(const q of block.cells){
   const v=calc.get(s.active,block.rows[q[0]],block.box[1]+q[1])??null,x=q[3]||{};q[4]=J.isErr(v)?v.code:typeof v==='string'&&/^['=]/.test(v)?"'"+v:v;T[q[0]][q[1]]=quote(U.clipText(v,x));
   H[q[0]][q[1]]='<td style="'+(x.b?'font-weight:bold;':'')+(x.i?'font-style:italic;':'')+(x.f?'background:'+x.f+';':'')+(x.c?'color:'+x.c+';':'')+(U.align(v,x)==='r'?'text-align:right;':'')+'">'+safe(typeof v==='string'?U.clipText(v,x):F.show(v,x.n).text)+'</td>';
  }
  const text=T.map(r=>r.join('\t')).join('\n');e.clipboardData.setData('text/plain',text+(block.h>1?'\n':''));e.clipboardData.setData('text/html','<table>'+H.map(r=>'<tr>'+r.join('')+'</tr>').join('')+'</table>');
  clip={text:flat(text),block,cut:cut?{sheet:sheet().name,box:block.box}:null};goal.hidden=true;draw();tell((cut?'Izrezano ':'Kopirano ')+name(b)+(block.skipped?', samo vidljivi redci':'')+'.',true);
 }
 // Some programs also put the exact numbers of shortened values into the HTML version.
 function exact(html,list){
  if(!html||html.length>4e6)return list;const tr=[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('table tr')];if(tr.length!==list.length||tr.some((q,i)=>q.cells.length!==list[i].length))return list;
  tr.forEach((q,i)=>[...q.cells].forEach((d,j)=>{const t=d.getAttribute('x:num')||d.getAttribute('sdval'),v=+t;if(t&&/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(t)&&typeof list[i][j].raw==='number'&&Number.isFinite(v))list[i][j].raw=v;}));return list;
 }
 function paste(text,html,what='all'){
  const b=every(),own=clip&&(text===null||flat(text)===clip.text);let made=null;
  const bad=change((what==='values'?'Zalijepljene vrijednosti u ':what==='look'?'Zalijepljen izgled u ':'Zalijepljeno u ')+J.addr(b[0],b[1]),()=>{
   if(own&&clip.cut&&what==='all'){const from=s.sheets.findIndex(q=>q.name===clip.cut.sheet),q=clip.cut.box;if(from>=0){U.move(s,from,q,s.active,b[0],b[1]);clip=null;made=[b[0],b[1],b[0]+q[2]-q[0],b[1]+q[3]-q[1]];return;}}
   if(own){made=U.paste(s,s.active,b,clip.block,what).box;return;}
   let list=exact(html,TablXlsx.readText(text));if(!list.length)return;if(list.length===1&&list[0].length===1&&(b[2]-b[0]+1)*(b[3]-b[1]+1)<=4000)list=Array.from({length:b[2]-b[0]+1},()=>Array(b[3]-b[1]+1).fill(list[0][0]));made=U.pasteText(s,s.active,b[0],b[1],list).box;
  });
  goal.hidden=true;if(!bad&&made){sel={r:made[0],c:made[1],r2:made[2],c2:made[3]};follow();if(skips([b[0],0,made[2]]))tell('Skriveni redci nisu mijenjani.',true);}
 }
 on(document,'copy',e=>carry(e,false));on(document,'cut',e=>carry(e,true));
 on(document,'paste',e=>{if(ed||document.activeElement!==grid)return;e.preventDefault();paste(e.clipboardData.getData('text/plain'),e.clipboardData.getData('text/html'));});
 const lift=cut=>{if(!finish())return;grid.focus({preventScroll:true});asked=true;const ok=document.execCommand(cut?'cut':'copy');asked=false;if(!ok)tell('Preglednik ne dopušta kopiranje. Koristi tipke Ctrl i C.');};
 let pasteBox=null;
 async function pasteButton(){
  if(!finish())return;let text=null;try{text=await navigator.clipboard.readText();}catch{/* not allowed */}
  if(dead)return;if(text)return paste(text,'');if(clip)return paste(null,'');
  pasteBox?.remove();pasteBox=el('div','',root,'tablPaste');bar.after(pasteBox);const shut=()=>{pasteBox?.remove();pasteBox=null;},t=el('textarea','',el('label','Zalijepi podatke ovdje',pasteBox));action(pasteBox,'Upiši u tablicu',()=>{const v=t.value;shut();if(v)paste(v,'');},'tablMain');action(pasteBox,'Odustani',shut);t.focus();
 }

 // ----- sheets
 function show(i){if(ed&&!pointing()&&!finish())return;s.active=i;if(!ed)sel={r:0,c:0,r2:0,c2:0};version++;measure();grid.scrollTo(0,0);if(!ed)openChart=-1;sheets();follow();if(ed)target().focus({preventScroll:true});}
 function sheets(){
  const at=tabs.scrollLeft;tabs.replaceChildren();s.sheets.forEach((q,i)=>{const b=action(tabs,q.name,()=>show(i));b.setAttribute('aria-pressed',String(i===s.active));b.onpointerdown=e=>{if(ed)e.preventDefault();};});
  const add=action(tabs,'+',()=>{if(finish())change('Novi list',()=>{s.active=U.addSheet(s);headed.delete(sheet().name);sel={r:0,c:0,r2:0,c2:0};});});add.setAttribute('aria-label','Novi list');add.title='Novi list';tabs.scrollLeft=at;graphs();
 }

 // ----- results
 // Sorting, filtering and pictures wait for the calculation; after „Zaustavi” they are refused. False when nothing may be done.
 async function fresh(){
  const si=s.active;while(!dead&&!calc.stopped&&calc.busy)await calc.done();if(dead||si!==s.active)return false;
  if(calc.stopped){tell('Izračun je zaustavljen. Pokreni ga gumbom „Izračunaj” pa pokušaj ponovno.');return false;}return true;
 }

 // ----- charts
 let drawnCharts='',cards=[],inkFrame=0;const value=(...p)=>calc.get(...p);
 const ink=()=>{if(!inkFrame&&!dead&&cards.length)inkFrame=requestAnimationFrame(()=>{inkFrame=0;if(!dead)for(const q of cards)q.paint();});};
 // Cards of the charts on this sheet; built again only when something other than the values has changed.
 function graphs(){
  const list=sheet().charts||[],now=JSON.stringify([s.active,openChart,list]);if(now===drawnCharts)return ink();drawnCharts=now;
  const key=charts.contains(document.activeElement)?document.activeElement.dataset.k:'';charts.replaceChildren();cards=list.map((g,k)=>chartCard(g,k));ink();if(key)charts.querySelector('[data-k="'+key+'"]')?.focus({preventScroll:true});
 }
 const chartChange=(label,fn)=>finish()&&!change(label,fn);
 function newChart(){
  if(!finish())return;const g=G.make(s,s.active,every(),value);if(!g)return tell('Za grafikon odaberi ćelije s brojevima, najbolje zajedno s nazivima.');let k=0;const was=openChart;
  if(change('Novi grafikon',()=>{k=U.addChart(s,s.active,g);openChart=k;})){openChart=was;return;}
  charts.children[k]?.scrollIntoView({block:'start'});charts.children[k]?.querySelector('select')?.focus({preventScroll:true});
 }
 function chartCard(g,k){
  const id='g'+k+'-',card=el('section','',charts,'tablChart'),cv=el('canvas','',card),read=el('p','',card,'tablRead'),r=row(card);card.setAttribute('aria-label','Grafikon '+(k+1));cv.setAttribute('role','img');read.setAttribute('role','status');let got=null,hits=[],at='';
  const act=(parent,label,fn,name,cls)=>{const b=action(parent,label,fn,cls);b.dataset.k=id+name;return b;},drawChart=(c,w,h,scale)=>{c.width=Math.round(w*scale);c.height=Math.round(h*scale);const x=c.getContext('2d');x.scale(scale,scale);return G.draw(x,got.p,w,h,{size:n=>typeof Pristup13!=='undefined'?Math.max(n,Pristup13.najmanjiTekst()):n,corner:s.demo?'Izmišljeni podaci':''});};
  const card1={paint(){
   const w=Math.round(cv.clientWidth);if(!w)return;got=G.data(s,s.active,g,value);const h=Math.round(Math.max(230,Math.min(440,w*.6)));cv.style.height=h+'px';hits=drawChart(cv,w,h,Math.min(3,devicePixelRatio||1)).hits;cv.setAttribute('aria-label',G.describe(got.p));
   read.textContent=at||[got.bad?'Ćelije bez broja (tekst ili pogreška) nisu nacrtane: '+got.bad+'.':'',got.cut?'Nacrtano je prvih '+G.LIMIT.points+' redaka.':''].filter(Boolean).join(' ')||(got.p.e?'':'Dodirni grafikon za točne vrijednosti.');
  }};
  const look=e=>{const b=cv.getBoundingClientRect(),q=G.under(hits,e.clientX-b.left,e.clientY-b.top);if(!q||!got)return;const [i,j]=q,name=got.label(i)||String(i+1);
   at=got.p.m&&i===got.p.l.length-1?got.p.l[i]+': '+got.p.d[i]:name+': '+(j!==undefined?got.p.s[j].n+' '+got.show(j,i):got.p.s.map((v,n)=>(got.p.s.length>1?v.n+' ':'')+(got.show(n,i)||'prazno')).join('; ')+(g.k==='pie'?' ('+got.p.d[i]+')':''));read.textContent=at;};
  cv.onpointermove=e=>{if(e.pointerType==='mouse')look(e);};cv.onclick=look;
  const open=openChart===k,shown=!!g.f,edit=act(r,open?'Zatvori uređivanje':'Uredi',()=>{openChart=open?-1:k;graphs();},'uredi',open?'':'tablMain');edit.setAttribute('aria-expanded',String(open));
  act(r,'Dodaj u tekst',()=>insert(k),'tekst');const f=act(r,'Slika u bilježnici',()=>chartChange(shown?'Tablica kao slika u bilježnici':'Grafikon kao slika u bilježnici',()=>shown?U.setFace(s):U.setFace(s,s.active,k)),'slika');f.setAttribute('aria-pressed',String(shown));f.title='Umjesto tablice u bilježnici se vidi ovaj grafikon';
  act(r,'PNG',async()=>{if(!finish()||!await fresh()||sheet().charts?.[k]!==g)return;got=G.data(s,s.active,g,value);const c=document.createElement('canvas');drawChart(c,600,360,4);c.toBlob(b=>{if(b)download(b,(got.p.t||'Grafikon').replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,60)+'.png');});},'png');
  act(r,'Ukloni',()=>{if(chartChange('Uklonjen grafikon',()=>U.dropChart(s,s.active,k))){openChart=-1;graphs();grid.focus({preventScroll:true});}},'ukloni');
  if(open)chartForm(card,g,k,id,act);return card1;
 }
 function chartForm(card,g,k,id,act){
  const form=el('div','',card,'tablForm'),field=(parent,label,v,name,save)=>{const i=el('input','',el('label',label,parent,'f10field'));i.type='text';i.value=v;i.maxLength=G.LIMIT.text;i.autocomplete='off';i.dataset.k=id+name;i.onchange=()=>{const old=v;if(save(i.value.trim())===false)i.value=old;};return i;};
  const put=(label,o)=>chartChange(label,()=>{Object.assign(s.sheets[s.active].charts[k],o);}),range=(t,cell)=>{const q=G.range(t,sheet().name,cell);if(!q)tell(cell?'Upiši jednu ćeliju s nazivom, na primjer B1.':'Upiši raspon u jednom stupcu ili retku, na primjer B2:B10.');return q;};
  const two=row(form,'tablTwo'),kinds=el('select','',el('label','Vrsta',two,'f10field'));kinds.dataset.k=id+'vrsta';kinds.setAttribute('aria-label','Vrsta grafikona');for(const [v,t] of G.KINDS)el('option',t,kinds).value=v;kinds.value=g.k;kinds.onchange=()=>put('Vrsta grafikona',{k:kinds.value});
  field(two,'Naslov',g.t,'naslov',t=>put('Naslov grafikona',{t}));if(g.k!=='pie'){field(two,g.k==='bar'?'Naziv okomite osi':'Naziv vodoravne osi',g.x,'x',t=>put('Naziv osi',{x:t}));field(two,g.k==='bar'?'Naziv vodoravne osi':'Naziv okomite osi',g.y,'y',t=>put('Naziv osi',{y:t}));}
  field(two,g.k==='dot'?'Vrijednosti x (raspon)':'Oznake (raspon)',g.l,'oznake',t=>{const q=t?range(t):'';return q===null?false:put('Oznake grafikona',{l:q});});
  if(g.k==='pie'&&g.s.length>1)el('small','Kružni grafikon prikazuje samo prvi niz.',form);
  g.s.forEach((q,j)=>{
   const line=row(form,'tablSeries'),color=el('i','',line);color.style.background=G.SERIES[j];color.setAttribute('aria-hidden','true');const part=(o)=>g.s.map((v,i)=>i===j?{...v,...o}:v);
   field(line,'Niz '+(j+1)+', vrijednosti',q.v,'v'+j,t=>{const v=range(t);return v?put('Niz grafikona',{s:part({v})}):false;});field(line,'Ćelija s nazivom',q.n,'n'+j,t=>{const n=t?range(t,true):'';return n===null?false:put('Naziv niza',{s:part({n})});});
   if(g.s.length>1)act(line,'Ukloni niz',()=>put('Uklonjen niz',{s:g.s.filter((_,i)=>i!==j)}),'bez'+j).setAttribute('aria-label','Ukloni niz '+(j+1));
  });
  const r=row(form);act(r,'Dodaj niz iz odabranih ćelija',()=>{const q=G.make(s,s.active,every(),value,g.k),room=G.LIMIT.series-g.s.length,b=every();if(b[0]===b[2]&&b[1]===b[3]||!q)return tell('Najprije u tablici odaberi ćelije novog niza, zajedno s nazivom iznad njih.');const more=q.s.filter(v=>!g.s.some(w=>w.v===v.v));if(!more.length)return tell('Taj je niz već u grafikonu.');if(more.length>room)return tell('Grafikon može imati najviše '+G.LIMIT.series+' nizova.');put('Dodan niz',{s:[...g.s,...more]});},'dodaj');
  if(g.k==='dot'){const b=act(r,'Pravac kroz točke',()=>chartChange('Pravac kroz točke',()=>{const o=s.sheets[s.active].charts[k];if(o.r)delete o.r;else o.r=1;}),'pravac');b.setAttribute('aria-pressed',String(!!g.r));b.title='Pravac najmanjih kvadrata za prvi niz, s jednadžbom i R²';}
 }
 // The picture of the note becomes this chart and stands at the end of the text.
 async function insert(k){
  const g=sheet().charts?.[k];if(!finish()||typeof editor==='undefined'||!await fresh()||sheet().charts?.[k]!==g)return;U.setFace(s,s.active,k);s.pic=null;clearTimeout(saveTimer);waiting=null;if(heavy(s))s.pic=U.picture(s,s.active,(r,c)=>calc.get(s.active,r,c)??null,800,420,value);if(!commit('Grafikon u tekstu'))return;
  const n=paperID,has=!!editor.querySelector('[data-fig="'+n+'"]');if(!editor.textContent.trim()&&!editor.querySelector('[data-fig]'))editor.replaceChildren();
  if(!has){const fig=el('span','\u200b',editor.appendChild(document.createElement('p')));fig.dataset.fig=n;fig.contentEditable='false';el('br','',el('p','',editor));recordText('figure');}
  refreshArt(n);graphs();tell(has?'Slika u tekstu sada prikazuje ovaj grafikon.':'Grafikon je na kraju teksta u bilježnici.',true);
 }

 // ----- sort and filter
 const names={'=':'jednako','<>':'nije jednako','>':'veće od','>=':'veće ili jednako','<':'manje od','<=':'manje ili jednako','*':'sadrži'};
 async function order(down){
  const c=sel.c,picked=every(),said=headed.get(sheet().name)??null;if(!await fresh())return;let far=0,t=null;if(change('Sortirano po stupcu '+J.colName(c),()=>{t=U.table(s,s.active,picked,value,said);far=U.sort(s,s.active,t,c,down,value);}))return;
  sel={r:t.box[0],c,r2:t.box[0],c2:c};follow();tell('Sortirano '+name(t.box)+' po stupcu '+J.colName(c)+(t.head?', prvi redak su nazivi':'')+(t.foot?', redci sa zbrojevima na dnu ostali su na mjestu':'')+'.'+(far?' Provjeri formule koje čitaju druge retke: '+far+'.':''),!far);
 }
 async function sieve(op,text){
  const at={r:sel.r,c:sel.c},picked=every();if(!await fresh())return;const said=headed.get(sheet().name)??null;let left=0,t=null;const b=U.filterArea(s,s.active),area=b&&at.r>=b[0]&&at.r<=b[2]&&at.c>=b[1]&&at.c<=b[3]?b:picked;
  if(change('Filtar',()=>{t=U.table(s,s.active,area,value,said);if(area===b){t.box=b;t.head=said??true;}left=U.filter(s,s.active,t,at.c,op,text,value);}))return;
  sel={r:t.box[0],c:at.c,r2:t.box[0],c2:at.c};reveal(sel.r,sel.c);follow();tell('Vidi se '+left+' od '+(t.box[2]-t.box[0])+' redaka.',true);
 }

 // ----- files
 const file=el('input','',root);file.type='file';file.accept='.xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';file.hidden=true;file.setAttribute('aria-label','Tablica iz datoteke');
 const replace=(label,q)=>{const bad=change(label,()=>{Object.assign(s,{demo:q.demo,active:0,sheets:q.sheets,styles:q.styles,names:q.names});sel={r:0,c:0,r2:0,c2:0};clip=null;headed.clear();});grid.scrollTo(0,0);return bad;};
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f||!finish())return;if(f.size>TablXlsx.MAX.file)return tell('Datoteka je veća od '+TablXlsx.MAX.file/1e6+' MB.');tell('');
  try{
   const got=await calc.read(new Uint8Array(await f.arrayBuffer()));if(dead)return;const next=U.fromBook(got.book);if(!U.valid(next))return tell('Ova datoteka sadrži nešto što se ovdje ne može prikazati.');
   lost={name:f.name,list:got.lost};replace('Uvoz datoteke',next);build();tell('Uvezeno: '+f.name+'.'+(got.lost.length?' Popis onoga što nije preneseno je pod „Datoteka”.':''),!got.lost.length);
  }catch(e){if(dead)return;if(e instanceof TablRacun.FileError)tell(e.message);else throw e;}
 };
 const title=()=>(typeof doc==='undefined'?'':doc.name).replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').trim().slice(0,60)||'Tablica';
 let warning=null;
 async function send(csv,sure=false){
  if(!finish())return;warning?.remove();const list=sure?'':hiddenRows(s,csv?s.active:-1);
  if(list){const q=warning=el('div','',root,'tablLost');q.setAttribute('role','alert');bar.after(q);el('span',hiddenNote(s,list,csv,csv?s.active:-1),q);const r=row(q);action(r,'Izvezi svejedno',()=>send(csv,true),'tablMain').focus();action(r,'Odustani',()=>{q.remove();grid.focus();});return;}
  await calc.done();if(dead)return;if(calc.stopped)return tell('Izračun je zaustavljen. Pokreni ga gumbom „Izračunaj” pa izvezi.');
  if(csv)download(new Blob([TablXlsx.writeCsv(s,s.active,calc)],{type:'text/csv;charset=utf-8'}),title()+(s.sheets.length>1?' - '+sheet().name.replace(/[<>"|]/g,' '):'')+'.csv');else download(new Blob([TablXlsx.writeXlsx(s,{at:clock(),active:s.active,model:calc})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),title()+'.xlsx');
 }

 // ----- tool rows and panel
 const guard=fn=>()=>{if(finish())fn();},key=(parent,label,sign,fn,k)=>{const b=action(parent,sign,guard(fn));b.setAttribute('aria-label',label);b.title=label;if(k)widgets.push(()=>b.setAttribute('aria-pressed',String(!!k())));return b;};
 function choice(parent,label,options,value,fn){const e=el('select','',el('label',label,parent,'f10field'));e.setAttribute('aria-label',label);for(const [v,t] of options)el('option',t,e).value=v;const other=el('option','Drugi zapis',e);other.value='\u0001';other.hidden=true;widgets.push(()=>{const v=value();e.value=options.some(o=>o[0]===v)?v:'\u0001';});e.onchange=()=>{if(finish())fn(e.value);};return e;}
 const opened=mount.opened||=new Set(['Datoteka']);
 function part(label){const d=el('details','',panel,'tablFold');el('summary',label,d);d.open=opened.has(label);d.ontoggle=()=>d.open?opened.add(label):opened.delete(label);return el('div','',d,'tablBox');}
 function build(){
  widgets.length=0;bar.replaceChildren();panel.replaceChildren();if(innerWidth>1050)opened.add('Izgled');
  key(bar,'Podebljano','B',()=>toggle('b','Podebljano'),()=>now().b).classList.add('tablB');key(bar,'Kurziv','I',()=>toggle('i','Kurziv'),()=>now().i).classList.add('tablI');
  choice(bar,'Zapis broja',F.PRESETS,()=>now().n||'',v=>style('Zapis broja',{n:v})).parentElement.classList.add('tablPick');
  key(bar,'Zbroji','Σ Zbroj',sum);action(bar,'Ispuni niz',guard(series));action(bar,'Kopiraj',()=>lift(false));action(bar,'Izreži',()=>lift(true));action(bar,'Zalijepi',pasteButton);action(bar,'Grafikon',newChart);
  const f=part('Datoteka');let r=row(f);action(r,'Uvezi .xlsx ili .csv',()=>file.click(),'tablMain');action(r,'Izvezi .xlsx',()=>send(false),'tablMain');action(r,'Izvezi list kao CSV',()=>send(true));
  if(lost?.list.length){const q=el('div','',f,'tablLost');el('strong','Nije preneseno iz datoteke „'+lost.name+'”',q);const ul=el('ul','',q);for(const t of lost.list)el('li',t,ul);el('small','Izvorna datoteka na uređaju nije promijenjena.',q);action(q,'Sakrij popis',()=>{lost=null;build();});}
  r=row(f);action(r,'Primjer',guard(()=>replace('Primjer s izmišljenim podacima',sample())));action(r,'Prazna tablica',guard(()=>replace('Prazna tablica',U.blank())));
  const o=part('Sortiraj i filtriraj');el('small','Vrijedi za tablicu oko odabrane ćelije, po njezinu stupcu.',o);r=row(o);const first=el('select','',el('label','Prvi redak tablice',r,'f10field'));first.setAttribute('aria-label','Prvi redak tablice');for(const [v,t] of [['','Studio prepoznaje'],['da','Nazivi stupaca'],['ne','Podaci']])el('option',t,first).value=v;first.onchange=()=>{if(first.value)headed.set(sheet().name,first.value==='da');else headed.delete(sheet().name);};widgets.push(()=>{const v=headed.get(sheet().name);first.value=v===undefined?'':v?'da':'ne';});r=row(o);action(r,'Od manjeg prema većem (A do Ž)',guard(()=>order(false)));action(r,'Od većeg prema manjem (Ž do A)',guard(()=>order(true)));
  r=row(o,'tablTwo');const op=el('select','',el('label','Prikaži retke gdje je',r,'f10field'));for(const [v,t] of Object.entries(names))el('option',t,op).value=v;const than=el('input','',el('label','Vrijednost',r,'f10field'));than.type='text';than.maxLength=200;than.autocomplete='off';
  r=row(o);const go=guard(()=>sieve(op.value,than.value));action(r,'Filtriraj',go,'tablMain');than.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go();}};const off=action(r,'Ukloni filtar',guard(()=>change('Uklonjen filtar',()=>U.unfilter(s,s.active)))),note=el('small','',o);
  widgets.push(()=>{const f=sheet().flt,b=f&&U.boxOf(f.a);off.hidden=!f;note.textContent=f?'Filtar: „'+(U.raw(s,s.active,b[0],b[1]+f.c)??J.colName(b[1]+f.c))+'” '+names[f.o]+' '+(typeof f.v==='number'?F.edit(f.v,U.look(s,s.active,b[0]+1,b[1]+f.c).n):f.v)+'. Kad promijeniš podatke, filtriraj ponovno.':'';note.hidden=!f;});
  const g=part('Izgled');r=row(g);key(r,'Manje decimala','−,0',()=>decimals(-1));key(r,'Više decimala','+,0',()=>decimals(1));key(r,'Podcrtano','U',()=>toggle('u','Podcrtano'),()=>now().u).classList.add('tablU');
  for(const [k,t] of [['l','Lijevo'],['c','Sredina'],['r','Desno']])key(r,'Poravnanje: '+t.toLowerCase(),t,()=>style('Poravnanje',{a:now().a===k?'':k}),()=>now().a===k);
  r=row(g,'tablTwo');choice(r,'Boja teksta',TEXTS,()=>now().c||'',v=>style('Boja teksta',{c:v}));choice(r,'Ispuna',FILLS,()=>now().f||'',v=>style('Ispuna',{f:v}));
  const e=choice(r,'Rubovi',[['','Odaberi'],['all','Sve crte'],['out','Vanjski rub'],['top','Gornja crta'],['bottom','Donja crta'],['none','Bez crta']],()=>'',v=>{if(v)around('Rubovi '+name(every()),every(),()=>U.borders(s,s.active,every(),v));e.value='';});
  r=row(g);key(r,'Prelomi tekst','Prelomi tekst',()=>toggle('w','Prelamanje teksta'),()=>now().w);key(r,'Spoji ćelije','Spoji ćelije',()=>{const b=every(),yes=!spanAt(sel.r,sel.c);change(yes?'Spojene ćelije':'Razdvojene ćelije',()=>U.merge(s,s.active,b,yes));},()=>spanAt(sel.r,sel.c));action(r,'Ukloni izgled',guard(()=>style('Uklonjen izgled',Object.fromEntries([...'nbiuacfwe'].map(k=>[k,0])))));
  const c=part('Redci i stupci');r=row(c);
  action(r,'Umetni redak iznad',guard(()=>{const q=every();change('Umetnut redak '+(q[0]+1),()=>U.lines(s,s.active,0,q[0],1));}));action(r,'Umetni stupac lijevo',guard(()=>{const q=every();change('Umetnut stupac '+J.colName(q[1]),()=>U.lines(s,s.active,1,q[1],1));}));
  action(r,'Ukloni retke',guard(()=>{const q=every();if(q[2]-q[0]===L.rows-1)return tell('Odaberi retke koje treba ukloniti.');let got;if(change('Uklonjeni redci',()=>{got=U.removeRows(s,s.active,q[0],q[2]);}))return;select(q[0],sel.c);if(got.kept)tell('Uklonjeno redaka: '+got.gone+'. Skriveni redci ostali su u tablici: '+got.kept+'.',true);}));action(r,'Ukloni stupce',guard(()=>{const q=every();if(q[3]-q[1]===L.cols-1)return tell('Odaberi stupce koje treba ukloniti.');if(!change('Uklonjeni stupci',()=>U.lines(s,s.active,1,q[1],q[1]-q[3]-1)))select(sel.r,q[1]);}));
  r=row(c);action(r,'Sakrij retke',guard(()=>{const q=every();if(q[2]-q[0]===L.rows-1)return tell('Odaberi retke koje treba sakriti.');change('Skriveni redci',()=>U.hideRows(s,s.active,q[0],q[2]));}));action(r,'Prikaži sve retke',guard(()=>change('Prikazani svi redci',()=>U.showRows(s,s.active))));
  key(r,'Zamrzni retke iznad i stupce lijevo od ćelije','Zamrzni do ćelije',()=>{const q=sheet(),was=!!q.fr;change(was?'Uklonjeno zamrzavanje':'Zamrznuto',()=>{if(was)delete q.fr;else if(!sel.r&&!sel.c)throw new U.TableLimit('Odaberi ćeliju ispod i desno od dijela koji treba ostati vidljiv, na primjer A2.');else q.fr=[Math.min(20,sel.r),Math.min(8,sel.c)];});},()=>sheet().fr);action(r,'Širina po sadržaju',guard(()=>{const q=every();fit(q[1],q[3]);}));
  r=row(c,'tablTwo');for(const [axis,t] of [[1,'Širina stupca (px)'],[0,'Visina retka (px)']]){
   const i=el('input','',el('label',t,r,'f10field'));i.type='number';i.inputMode='numeric';i.min=axis?24:16;i.max=axis?600:400;i.setAttribute('aria-label',t);widgets.push(()=>{i.value=axis?sheet().w?.[sel.c]??80:sheet().h?.[sel.r]??22;});
   i.onchange=()=>{const q=every(),v=+i.value;if(!(v>0)||!finish())return follow();change(t,()=>U.size(s,s.active,axis,Array.from({length:q[axis+2]-q[axis]+1},(_,k)=>q[axis]+k),v));};
  }
  const h=part('List'),i=el('input','',el('label','Naziv lista',h,'f10field'));i.type='text';i.maxLength=L.name;i.setAttribute('aria-label','Naziv lista');widgets.push(()=>{if(document.activeElement!==i)i.value=sheet().name;});i.onchange=()=>{if(!finish())return;const old=sheet().name;if(change('Naziv lista',()=>U.rename(s,s.active,i.value))){i.value=old;return;}if(headed.has(old)){const v=headed.get(old);headed.delete(old);headed.set(sheet().name,v);follow();}};
  r=row(h);action(r,'Kopija lista',guard(()=>change('Kopija lista',()=>{const v=headed.get(sheet().name);s.active=U.addSheet(s,s.active);if(v===undefined)headed.delete(sheet().name);else headed.set(sheet().name,v);})));action(r,'Pomakni lijevo',guard(()=>change('Poredak listova',()=>U.moveSheet(s,s.active,s.active-1))));action(r,'Pomakni desno',guard(()=>change('Poredak listova',()=>U.moveSheet(s,s.active,s.active+1))));action(r,'Ukloni list',guard(()=>change('Uklonjen list',()=>{const old=sheet().name;U.removeSheet(s,s.active);headed.delete(old);})));
  const z=part('Zalijepi posebno');r=row(z);for(const [k,t] of [['values','Samo vrijednosti'],['look','Samo izgled']])action(r,t,guard(()=>clip?paste(null,'',k):tell('Najprije kopiraj ćelije.')));el('small','Vrijedi za ono što je zadnje kopirano u ovoj tablici.',z);
  const dl=el('dl','',part('Tipkovnica'));for(const [k,t] of [['Strelice, Enter','kretanje po ćelijama'],['Shift i strelice','širi odabir'],['Ctrl i strelice','na kraj popunjenog dijela'],['F2','uređivanje ćelije'],['F4','$ u formuli (stalna adresa)'],['Alt i Enter','novi redak u ćeliji'],['Ctrl i C, X, V','kopiraj, izreži, zalijepi'],['Ctrl i D, R','ispuni dolje, desno'],['Ctrl i B, I, U','podebljano, kurziv, podcrtano'],['Ctrl i Z, Y','poništi, ponovi'],['Tab','izlaz iz tablice; tijekom upisa ćelija desno']]){el('dt',k,dl);el('dd',t,dl);}
  sheets();follow();
 }
 function decimals(d){
  const n=now().n||'',v=calc.get(s.active,sel.r,sel.c);if(F.isDate(n)||n==='@')return tell('Decimale se mijenjaju samo brojevima.');
  const own=n||'0'+(typeof v==='number'&&!Number.isInteger(v)?'.'+'0'.repeat(Math.min(6,(J.general(v).split(',')[1]||'00').length)):''),k=Math.max(0,Math.min(10,(/0\.(0+)/.exec(own)?.[1].length||0)+d));
  style('Broj decimala',{n:own.replace(/0(\.0+)?(?=[^0.#]|$)/g,'0'+(k?'.'+'0'.repeat(k):''))});
 }

 // ----- start
 const watch=new ResizeObserver(()=>{if(dead)return;measure();draw();ink();});watch.observe(grid);
 calc.sync(s);measure();build();grid.scrollTo(...pos);if(focusGrid)grid.focus({preventScroll:true});
 return Object.assign(()=>{
  dead=true;shown=null;clearTimeout(saveTimer);clearTimeout(waitTimer);clearInterval(timer);cancelAnimationFrame(frame);cancelAnimationFrame(inkFrame);watch.disconnect();for(const f of undoers)f();view.hidden=false;
  // After undo the same calculation goes on, otherwise it ends.
  calc.onchange=()=>{};engineTimer=setTimeout(()=>{calc.close();if(engine===calc)engine=null;},1200);
 },{settle:final=>{keep(final);waiting?.();}});
}
Studiji.exporter('calc',s=>{
 if(s.closed)return toast('Podaci nisu uključeni u ovaj prikaz.');
 const go=()=>download(new Blob([TablXlsx.writeXlsx(s,{at:clock(),active:s.active})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'Tablica.xlsx'),list=hiddenRows(s);if(!list)return go();
 const b=modal('Skriveni redci');el('p',hiddenNote(s,list,false),b);btn('Izvezi svejedno',()=>{close();go();},'primary',b);btn('Odustani',close,'minor',b);
});
registerStudio10('calc',{initial:U.blank,valid:s=>s?.closed!==undefined?U.validClosed(s):U.valid(s),mount,paint:(c,s)=>paint(c,s),closed,copy:s=>s.closed?structuredClone(s):U.clone(s),example:()=>[0,1,2].map(sample),describe});
if(typeof module!=='undefined')module.exports={closed,hiddenRows,hiddenNote,sample,describe,pictureOf,heavy};
})();
