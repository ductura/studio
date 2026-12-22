'use strict';
// All renderers use a stable 600 × 360 coordinate space. Records contain
// plain data only, including handwritten marks attached to individual shots.
(()=>{
const fg='#f2f1e9',dim='#acb4bc',mint='#84d9be',gold='#eac78d',blue='#94bcf2',red='#f29b89',dark='#12161b',rule='#303740';
const inRange=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,integer=(x,a,b)=>Number.isInteger(x)&&inRange(x,a,b);
const txt=(x,n)=>typeof x==='string'&&x.length<=n,arr=(x,n,f)=>Array.isArray(x)&&x.length<=n&&x.every(f);
const list=(s,k,n,f)=>arr(s[k],n,f)&&integer(s.i,0,s[k].length-1);
const cap=(x,a,b)=>Math.max(a,Math.min(x,b)),num=n=>Number(n.toFixed(2)).toLocaleString('hr-HR');
function draw(c,bg=dark){
 c.lineCap=c.lineJoin='round';
 function rect(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}
 function dot(x,y,r,fill,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fillStyle=fill;c.fill();}
 function label(text,x,y,size=14,color=fg,align='left',max=555,font='DM, sans-serif'){
  if(typeof Pristup13!=='undefined')size=Math.max(size,Pristup13.najmanjiTekst());
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.font=size+'px '+font;c.fillText(String(text),x,y,max);
 }
 function path(points,col,w=2,fill=false){
  c.beginPath();for(const p of points)c.lineTo(...p);
  if(fill){c.fillStyle=col;c.fill();}else{c.lineWidth=w;c.strokeStyle=col;c.stroke();}
 }
 rect(0,0,600,360,bg);
 return {rect,dot,label,path};
}
function register(key,initial,valid,paint,mount,describe){
 registerStudio10(key,{initial,describe,valid:s=>{try{return !!valid(s);}catch{return false;}},paint(c,s){c.save();try{paint(c,s);}finally{c.restore();}},
 mount(api){
  const {panel,tools,canvas,state:s,commit,paint:refresh,report}=api;
  let alive=true,active=null;
  const action=(parent,name,fn)=>btn(name,fn,'f10action',parent);
  const row=parent=>el('div','',parent||panel,'f10row');
  function select(name,options,value,fn,parent=panel){
   const l=el('label',name,parent,'f10field'),sel=el('select','',l);
   options.forEach((v,i)=>{const o=el('option',v||'—',sel);o.value=i;});
   sel.value=value;sel.setAttribute('aria-label',name);sel.onchange=()=>fn(+sel.value);return sel;
  }
  function range(name,obj,k,min,max,step=1,fn=null){
   const l=el('label','',panel,'f10field'),t=el('span','',l),r=el('input','',l);
   r.type='range';r.min=min;r.max=max;r.step=step;r.value=obj[k];r.setAttribute('aria-label',name);
   const update=()=>{t.textContent=name+' · '+num(obj[k]);};
   r.oninput=()=>{obj[k]=+r.value;update();refresh();fn?.();};
   r.onchange=()=>commit(name);update();return r;
  }
  function title(name,obj,k,max,fn){
   const l=el('label',name,panel,'f10field'),f=el('input','',l);f.type='text';f.value=obj[k];f.maxLength=max;f.setAttribute('aria-label',name);
   f.oninput=()=>{obj[k]=f.value;refresh();fn?.();};
   f.onchange=()=>commit(name);return f;
  }
  // `touch`: a finger works here after a pen too, because it does not draw and there is no view to move instead.
  function gestures(start,move=()=>{},end=()=>{},cancel=()=>{},touch=false){
   canvas.style.touchAction='none';canvas.style.cursor='crosshair';
   const xy=e=>api.point(e).map((v,i)=>cap(Math.round(v*10)/10,0,i?360:600));
   canvas.onpointerdown=e=>{
    if(active!==null||e.button!==0||!(touch?Ink.input.role(e)!=='ignore':Ink.input.accept(e,report)))return;
    e.preventDefault();active=e.pointerId;canvas.setPointerCapture(active);start(xy(e));
    Ink.input.hold(e,pen=>{active=null;if(pen)cancel();});
   };
   canvas.onpointermove=e=>{if(active===e.pointerId)move(xy(e));};
   canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(active!==e.pointerId)return;active=null;if(e.type==='pointerup')move(xy(e));end();
   };
  }
  const ops={s,action,row,select,range,title,gestures,panel,tools,canvas,commit,refresh,report,save:api.save,rename:api.rename,point:api.point,alive:()=>alive};
  const dispose=mount(ops);
  return ()=>{alive=false;dispose?.();canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;canvas.style.cursor='';canvas.style.touchAction='';};
 }});
}
const validPoint=p=>Array.isArray(p)&&p.length===2&&inRange(p[0],0,600)&&inRange(p[1],0,360);
const validInk=a=>arr(a,300,g=>integer(g.mode,0,3)&&integer(g.color,0,3)&&arr(g.pts,4000,validPoint)&&g.pts.length>0);
const pens=[fg,gold,mint,red];
function renderInk(c,g,items){
 for(const {mode,color,pts} of items){
  const clr=pens[color],[x,y]=pts[0],[u,v]=pts.at(-1),r=Math.hypot(u-x,v-y);
  if(pts.length<2){g.dot(x,y,1.8,clr);continue;}
  if(mode===0)g.path(pts,clr,2.6);
  if(mode===1)g.path([[x,y],[u,v]],clr);
  if(mode===2){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.lineWidth=2;c.strokeStyle=clr;c.stroke();}
  if(mode===3)g.path([[x,y],[u,y],[u,v],[x,y]],clr);
  if(mode){g.dot(x,y,3.8,clr);g.dot(u,v,3.8,clr);}
 }
}
function writer(ui,target,mode=()=>0,before=()=>true){
 const {tools,select,action,report,gestures,commit,refresh}=ui;
 let color=1,mark,into;
 select('Tinta',['Bijela','Zlatna','Zelena','Koraljna'],color,i=>color=i,tools);
 gestures(p=>{
  mark=null;if(!before())return;
  const a=into=target();if(a.length>=300){report('Na ovoj skici ima 300 poteza. Ukloni neki za nastavak.');return;}
  a.push(mark={mode:mode(),color,pts:[p]});refresh();
 },p=>{
  if(!mark)return;
  const a=mark.pts,q=a.at(-1);if(Math.hypot(p[0]-q[0],p[1]-q[1])<.7)return;
  if(mark.mode)a[1]=p;else if(a.length<4000)a.push(p);
  refresh();
 },()=>{if(mark){const m=mark;mark=null;commit(['Rukopis','Dužina','Kružnica','Trokut'][m.mode]);}},
 ()=>{const i=into?.indexOf(mark)??-1;mark=null;if(i>=0){into.splice(i,1);refresh();}});
 action(tools,'Ukloni potez',()=>{if(before()&&target().pop())commit('Uklonjen potez');});
}
const curve=(s,x)=>Format13.value(s.fn,s.a,s.b,s.c,x);
// Nultočke iz koeficijenata, uključujući one izvan vidljivog dijela grafa.
function rootLabel({fn,a,b,c}){
 if(fn===1)[a,b,c]=[0,a,b];
 const fmt=x=>(x===0?0:x).toLocaleString('hr-HR',{maximumSignificantDigits:6}).replace('-','−');
 const none='Nema realnih nultočaka.';
 if(a===0)return b!==0?'Nultočka · '+fmt(-c/b):c===0?'Svaki realan broj je nultočka.':none;
 const d=b*b-4*a*c;
 // Za decimalne koeficijente dvostruka nultočka može dati malen ostatak.
 if(Math.abs(d)<=4*Number.EPSILON*(b*b+Math.abs(4*a*c)))return 'Dvostruka nultočka · '+fmt(-b/(2*a));
 if(d<0)return none;
 const q=-(b+(b<0?-1:1)*Math.sqrt(d))/2;
 return 'Nultočke · '+[q/a,c/q].sort((x,y)=>x-y).map(fmt).join(' i ');
}
// The curve as separate runs of points: a gap where it is undefined (logarithm) or far off the sheet (new function types only).
function curveRuns(s){
 const runs=[];let run=[];
 for(let i=0;i<=600;i++){
  const v=curve(s,(i-300)/30),y=180-30*v;
  if(Number.isNaN(v)||(s.fn>=4&&Math.abs(v)>60)){if(run.length)runs.push(run);run=[];}else run.push([i,y]);
 }
 if(run.length)runs.push(run);
 return runs;
}
// Writes text in the first corner ([right, bottom]) where its box covers none of the `busy` lines, and marks that box as busy.
// When every corner is crossed, the text gets only a dark outline instead of a box, so the curve stays visible around it.
function corner(c,g,busy,text,size,color,max,font,corners){
 if(typeof Pristup13!=='undefined')size=Math.max(size,Pristup13.najmanjiTekst());
 c.font=size+'px '+font;
 const w=Math.min(max,c.measureText(text).width)+22,h=36,at=([right,bottom])=>[right?585-w:12,bottom?310:12];
 const crossed=([x,y])=>busy.some(run=>run.some((p,i)=>{
  const q=run[i+1]||p;
  return Math.max(p[0],q[0])>x-3&&Math.min(p[0],q[0])<x+w+3&&Math.max(p[1],q[1])>y-3&&Math.min(p[1],q[1])<y+h+3;
 }));
 const spots=corners.map(at),free=spots.find(p=>!crossed(p)),[x,y]=free||spots[0];
 if(free)g.rect(x,y,w,h,dark);
 else{c.textAlign='left';c.textBaseline='middle';c.lineWidth=6;c.strokeStyle=dark;c.strokeText(text,x+11,y+18,max);}
 g.label(text,x+11,y+18,size,color,'left',max,font);
 busy.push([[x,y],[x+w,y+h]]);
}
// A state with `racun` is the calculator (racun14.js, matematika14.js); a, b, c, fn, x and ink alone are the first version
// of the studio, which still opens and looks the same.
const calculator=s=>typeof Racun14!=='undefined'&&s.racun!==undefined;
register('math',()=>({a:.5,b:-1,c:-2,fn:0,ink:[],x:2,...(typeof Racun14==='undefined'?{}:{racun:Racun14.initial()})}),s=>(!calculator(s)||Racun14.valid(s.racun))&&[s.a,s.b,s.c,s.x].every(v=>inRange(v,-10,10))&&integer(s.fn,0,6)&&validInk(s.ink),
(c,s)=>{
 if(calculator(s)){Racun14.paint(c,s.racun);return;}
 const g=draw(c),{rect,label,path,dot}=g;
 for(let i=0;i<600;i+=30){rect(i,0,1,360,rule);if(i&&i%60===0&&i!==300)label((i-300)/30,i,194,12,dim,'center');}
 for(let i=0;i<360;i+=30){rect(0,i,600,1,rule);if(i&&i%60===0&&i!==180)label((180-i)/30,289,i,12,dim,'right');}
 path([[0,180],[600,180]],dim,1.2);path([[300,0],[300,360]],dim,1.2);
 if(s.fn!==3){
  const f=curve(s,s.x),x=300+30*s.x,y=180-30*f,defined=!Number.isNaN(f);
  const runs=s.fn<4?[Array.from({length:601},(_,i)=>[i,180-30*curve(s,(i-300)/30)])]:curveRuns(s);
  for(const run of runs)path(run,mint,3);
  if(defined){c.setLineDash([4,5]);path([[x,180],[x,y],[300,y]],gold,1.5);c.setLineDash([]);dot(x,y,7,dark);dot(x,y,4.5,gold);}
  const form=Format13.equation(s.fn,s.a,s.b,s.c,'f(x)');
  const busy=[...runs];if(defined)busy.push([[x,180],[x,y]],[[x,y],[300,y]]);
  corner(c,g,busy,form,18,fg,238,'Georgia',[[0,0],[1,0],[0,1],[1,1]]);
  corner(c,g,busy,'f('+num(s.x)+') = '+(defined?num(f):'nije definirano'),16,gold,164,'DM, sans-serif',[[1,1],[0,1],[1,0],[0,0]]);
 }
 renderInk(c,g,s.ink);
},ui=>{
 if(calculator(ui.s))return Matematika14.mount(ui);
 const {s,select,panel,range,commit,tools,action,report,canvas}=ui;let mode=0,later;
 function build(){
  panel.replaceChildren();
  select('Graf',['Parabola','Pravac','Sinusoida','Samo mreža','Eksponencijalna','Logaritamska','Kosinusoida'],s.fn,v=>{s.fn=v;commit('Vrsta funkcije');build();});
  if(s.fn!==3){
   let info;
   const update=()=>{if(info)info.textContent=s.fn===5?'Definirano za '+Format13.domain(5,s.b)+'.':rootLabel(s);};
   for(const k of s.fn===1?['a','b']:['a','b','c'])range('Koeficijent '+k,s,k,-10,10,.1,update);
   range('Vrijednost x',s,'x',-10,10,.1);
   if(s.fn<2||s.fn===5){info=el('small','',panel);info.setAttribute('aria-live','polite');update();}
  }
  el('small','Piši jednadžbe rukom po mreži ili povuci od središta do ruba za kružnicu. Rukopis ostaje skica. Graf se računa iz koeficijenata.',panel);
 }build();
 if(typeof Racun14!=='undefined')action(tools,'Otvori u novom računu',()=>{s.racun=Racun14.convert(s);commit('Novi račun');canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;panel.replaceChildren();later=Matematika14.mount(ui);});
 action(tools,'Kopiraj LaTeX',()=>{const t=Format13.latex(s.fn,s.a,s.b,s.c,'f(x)');navigator.clipboard?.writeText(t).then(()=>report('LaTeX kopiran: '+t,true),()=>report(t));});
 action(tools,'Spremi .tex',()=>{if(s.fn===3){report('Samo mreža nema jednadžbe.');return;}download(new Blob(['\\begin{equation}\n  '+Format13.latex(s.fn,s.a,s.b,s.c,'f(x)')+'\n\\end{equation}\n'],{type:'application/x-tex'}),'Jednadzba.tex');});
 select('Alat',['Rukopis','Dužina','Kružnica','Trokut'],0,i=>mode=i,tools);
 writer(ui,()=>s.ink,()=>mode);
 return ()=>later?.();
},s=>calculator(s)?Racun14.describe(s.racun):null);
// Gdje se Python ne nudi (Safari, iPhone, iPad), novi projekt počinje JavaScript primjerom; postojeći ostaje kakav je.
const codeStarter=()=>typeof PyDodaci!=='undefined'&&!PyDodaci.pythonOvdje()?{i:0,files:[{name:PySucelje.PRIMJERI[0].f,body:PySucelje.PRIMJERI[0].b,line:0}]}:({i:0,files:[
 {name:'radionica.py',body:'from troskovi import rezultat\n\nprijave = [24, 35, 42, 56]\ncijena = 35\n\nfor broj in prijave:\n    saldo = rezultat(broj, cijena)\n    print(broj, saldo)',line:6},
 {name:'troskovi.py',body:'def rezultat(broj, cijena):\n    prihod = broj * cijena\n    rashod = 630 + broj * 12\n    return prihod - rashod',line:3}
]});
// Pregled prelama dugačke retke na 56 znakova (nastavak je označen), pa se ništa ne reže.
const codeRows=body=>body.split('\n').flatMap((raw,i)=>{
 const line=raw.replaceAll('\t','    ');
 const rows=[{i,text:line.slice(0,56),cont:false}];
 for(let k=56;k<line.length;k+=56)rows.push({i,text:line.slice(k,k+56),cont:true});
 return rows;
});
const validFile=f=>txt(f.name,55)&&txt(f.body,50000)&&integer(f.line,0,50000);
register('code',codeStarter,s=>list(s,'files',12,validFile)&&PySucelje.valjan(s.out),
(c,s)=>{
 const {rect,label,dot}=draw(c,'#13181f'),f=s.files[s.i],a=f.body.split('\n'),mono='ui-monospace, Menlo, monospace',rows=codeRows(f.body);
 // Uz spremljen ispis (s.out) donji dio okvira pokazuje ispis, pa kod dobiva pet redaka umjesto jedanaest.
 const out=s.out?PySucelje.redci(s.out):null,vidi=out?5:11;
 const first=Math.max(0,rows.findIndex(r=>r.i>=f.line)),start=cap(first-(out?3:6),0,Math.max(0,rows.length-vidi));
 rect(0,0,600,41,'#202732');dot(24,21,5,mint);
 label(f.name||'Bez naziva',41,21,15,fg,'left',340,mono);
 label((s.i+1)+' / '+s.files.length+'   ·   '+a.length+' red.',582,21,13,dim,'right',165);
 for(let j=0;j<vidi&&j+start<rows.length;j++){
  const {i,text,cont}=rows[j+start],y=61+j*27;
  if(i===f.line){rect(0,y-13,600,26,'#242f39');if(!cont)rect(0,y-13,3,26,gold);}
  label(cont?'↳':i+1,48,y,13,i===f.line?gold:'#778392','right',40,mono);
  let x=66;
  const chunks=text.split(/(#[^\n]*|\/\/.*|"(?:[^"]*)"|'(?:[^']*)'|\b(?:import|def|from|return|for|in|while|if|else|function|const|let|print|var|class|public|int|void)\b|\b\d+\b)/);
  for(const token of chunks){
   label(token,x,y,15,/^(#|\/\/)/.test(token)?dim:/^['"]/.test(token)?mint:/^\d/.test(token)?gold:/^[a-z]+$/.test(token)?blue:fg,'left',555,mono);
   x+=c.measureText(token).width;
  }
 }
 if(!out)return;
 // Grafikon treba mjesta, pa zauzima cijeli list ispod zaglavlja; kod ostaje u ranijim koracima.
 const slike=PySucelje.slike(s.out),grafikon=backdrop(slike.at(-1));
 if(slike.length){
  rect(0,41,600,319,'#ffffff');
  if(grafikon){const k=Math.min(588/grafikon.width,311/grafikon.height);c.drawImage(grafikon,(600-grafikon.width*k)/2,45+(311-grafikon.height*k)/2,grafikon.width*k,grafikon.height*k);}
  else label('Grafikon se učitava',300,200,15,'#4a5058','center');
  return;
 }
 // Pogreška je na kraju ispisa, zato se tada pokazuje kraj.
 const od=s.out.ok?0:Math.max(0,out.length-5),ostalo=out.length-5;
 rect(0,194,600,166,'#0e1217');rect(0,194,600,1,'#3a444f');
 label('Ispis · '+s.out.f,18,211,13,mint,'left',360,mono);
 if(ostalo>0)label((od?'zadnjih':'prvih')+' 5 od '+out.length+' redaka',582,211,13,dim,'right',190);
 out.slice(od,od+5).forEach(([v,t],j)=>label(t.replaceAll('\t','    ').slice(0,64)+(t.length>64?'…':''),18,237+j*26,15,v==='e'?red:v==='h'?gold:v==='u'?blue:fg,'left',564,mono));
},ui=>{
 const {panel,tools,s,action,select,title,commit,report,row,alive,refresh}=ui;let ploca=null;
 // Nove datoteke nasljeđuju nastavak otvorene datoteke; svaka promjena datoteka poništava spremljeni ispis.
 const add=file=>{if(s.files.length>=12){report('Projekt već ima 12 datoteka.');return;}delete s.out;s.files.push(file);s.i=s.files.length-1;commit('Dodana datoteka');build();};
 const slobodno=ime=>{const m=/^(.*?)(\.\w+)?$/.exec(ime);let n=ime;for(let i=2;s.files.some(f=>f.name===n);i++)n=m[1]+i+(m[2]||'');return n;};
 function build(){
  ploca?.ugasi();panel.replaceChildren();tools.replaceChildren();
  const tabs=select('Datoteka',s.files.map(f=>f.name),s.i,i=>{s.i=i;commit('Odabir datoteke');build();},tools);
  action(tools,'Nova datoteka',()=>add({name:slobodno('kod'+(s.files.length+1)+(/\.\w{1,8}$/.exec(s.files[s.i].name)?.[0]||'.py')),body:'',line:0})).disabled=s.files.length>=12;
  select('Primjer',['Odaberi…',...PySucelje.PRIMJERI.map(p=>p.n)],0,i=>{if(!i)return;const p=PySucelje.PRIMJERI[i-1],uz=(p.d||[]).filter(([n])=>!s.files.some(f=>f.name===n));
   if(s.files.length+uz.length>=12){report('Za ovaj primjer treba '+(uz.length+1)+' slobodna mjesta od 12.');build();return;}
   for(const [name,body] of uz)s.files.push({name,body,line:0});
   add({name:slobodno(p.f),body:p.b,line:0});},tools).disabled=s.files.length>=12;
  const f=s.files[s.i];title('Naziv datoteke',f,'name',55,()=>{tabs.options[s.i].textContent=f.name||'—';ploca?.promjena();ploca?.osvjezi();});
  const area=el('textarea','',panel,'f10code');
  area.value=f.body;area.maxLength=50000;area.wrap='off';area.autocorrect='off';area.autocapitalize='off';area.autocomplete='off';area.spellcheck=false;area.setAttribute('aria-label','Izvorni kod');
  const sync=e=>{
   if(f.body===area.value)return;
   ploca?.promjena();f.body=area.value;f.line=f.body.slice(0,area.selectionStart).split('\n').length-1;
   commit((e?.inputType==='insertFromPaste'?'Lijepljenje':'Izmjena')+' · '+f.name+' · redak '+(f.line+1));
  };
  ploca=PySucelje.ploca(ui,()=>f,area);
  const scroll=el('label','',panel,'f10field'),scrollText=el('span','',scroll),r=el('input','',scroll);
  r.type='range';r.step=1;r.setAttribute('aria-label','Pomak pregleda');
  const syncScroll=()=>{const n=f.body.split('\n').length;r.min=1;r.max=Math.max(1,n);r.value=f.line+1;r.disabled=n<=11;scrollText.textContent='Pomak pregleda · redak '+(f.line+1)+' od '+n;};
  r.oninput=()=>{f.line=+r.value-1;syncScroll();refresh();};
  r.onchange=()=>commit('Pregled · redak '+r.value);
  syncScroll();
  area.oninput=e=>{sync(e);syncScroll();};
  area.onkeydown=e=>{
   ploca.tipka(e);
   if(e.key==='Tab'&&!e.shiftKey){
    e.preventDefault();if(area.value.length+4-(area.selectionEnd-area.selectionStart)>50000)return;
    area.setRangeText('    ',area.selectionStart,area.selectionEnd,'end');sync();syncScroll();
   }
  };
  const entry=el('input','',panel);entry.type='file';entry.hidden=true;entry.accept='.py,.ipynb,.js,.mjs,.csv,.ts,.c,.h,.cpp,.java,.css,.html,.json,.txt,.md,.sql,.rs,.go,.r';
  entry.onchange=async()=>{
   try{const file=entry.files[0];if(!file)return;const biljeznica=/\.ipynb$/i.test(file.name);if(file.size>(biljeznica?2e7:200000))throw Error();
    if(biljeznica){
     let b;try{b=PyPython.izBiljeznice(await file.text(),file.name);}catch(e){report(e.message);return;}
     if(b.body.length>50000){report('Kod bilježnice ima više od 50 000 znakova.');return;}
     if(alive()&&entry.isConnected){report('');add({name:slobodno(b.name),body:b.body,line:0});}return;
    }
    const body=(await file.text()).replace(/\r\n?/g,'\n');
    if(body.includes('\0')||body.length>50000)throw Error();
    if(alive()&&entry.isConnected){report('');add({name:file.name.slice(0,55),body,line:0});}
   }catch{report('Odaberi tekstualnu datoteku do 50 000 znakova.');}
  };
  const controls=row();action(controls,'Uvezi kod ili IPYNB',()=>entry.click()).disabled=s.files.length>=12;
  action(controls,'Ukloni datoteku',()=>{delete s.out;s.files.splice(s.i,1);s.i=Math.min(s.i,s.files.length-1);commit('Uklonjena datoteka');build();}).disabled=s.files.length===1;
  action(tools,'Izvezi kod',()=>download(new Blob([f.body],{type:'text/plain'}),f.name.replace(/[^\w.-]/g,'_')||'kod.txt'));
  action(tools,'IPYNB',()=>Studiji.exportState('code',s));
  el('small','Kod se pokreće samo na Pokreni (Ctrl+Enter), na ovom uređaju i odvojeno od tvojih radova. Uvezena datoteka nikad se ne pokreće sama. Reprodukcija prati izmjene u ovom editoru.',panel);
 }build();
 const onRepaint=()=>refresh();window.addEventListener('studio13-repaint',onRepaint);// grafikon se učitava kasnije
 return ()=>{ploca?.ugasi();window.removeEventListener('studio13-repaint',onRepaint);};
});
const filmTime=s=>s.shots.reduce((t,q)=>t+q.sec,0);
// Izvoz animatika u WebM: kadrovi se crtaju u stvarnom vremenu na skriveno platno, a MediaRecorder
// snima tok platna (i neobaveznu zvučnu podlogu). Traje koliko i film.
function filmWebm(s,sound,progress){
 return new Promise((resolve,reject)=>{
  const mime=typeof MediaRecorder!=='undefined'&&HTMLCanvasElement.prototype.captureStream&&['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  if(!mime)return reject(Error('support'));
  const cv=document.createElement('canvas');cv.width=1200;cv.height=720;
  const c=cv.getContext('2d'),total=filmTime(s),stream=cv.captureStream(30),parts=[];
  let ctx=null,src=null;
  try{
   if(sound){
    ctx=new (window.AudioContext||window.webkitAudioContext)();const dest=ctx.createMediaStreamDestination();
    src=ctx.createBufferSource();src.buffer=sound;src.connect(dest);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
   }
  }catch{ctx=src=null;}
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4e6});
  rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  rec.onstop=()=>{ctx?.close().catch(()=>{});resolve(new Blob(parts,{type:'video/webm'}));};
  rec.onerror=()=>reject(Error('rec'));
  const frame=sec=>{
   let i=0,t=sec;while(i+1<s.shots.length&&t>=s.shots[i].sec)t-=s.shots[i++].sec;
   c.setTransform(2,0,0,2,0,0);filmFrame(c,s,i,Math.min(1,t/s.shots[i].sec));
  };
  frame(0);rec.start(250);
  if(src){src.start();try{src.stop(ctx.currentTime+total);}catch{}}
  const t0=performance.now();
  (function loop(now){
   const sec=Math.min(total,(now-t0)/1000);frame(sec);progress?.(sec,total);
   if(sec>=total)setTimeout(()=>rec.stop(),300);else requestAnimationFrame(loop);
  })(t0);
 });
}
function filmFrame(c,s,i,t){
 const {rect,label,path,dot}=draw(c,'#101418'),q=s.shots[i];
 const [top,bottom,water,cliff,sun]=[['#526488','#ffd2ac','#56828a','#273c50','#fff1ce'],['#5395ba','#d2e6df','#368190','#173e51','#fff9ec'],['#33334d','#eb8a75','#384c6a','#1c2338','#ffc392']][q.sky];
 c.save();c.beginPath();c.rect(0,22,600,276);c.clip();
 const gradient=(y0,y1,a,b)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
 const k=q.zoom/100*(q.motion===1?1+t*.18:1);
 c.translate(300-(q.motion===2?(t-.5)*68:0),163);c.scale(k,k);c.translate(-300,-163);
 rect(-80,-40,760,229,gradient(0,188,top,bottom));dot(420,122,37,sun);
 for(let j=0;j<9;j++)rect(33+(j*73)%488+t*8,59+(j*21)%58,55+j*4,2,'#fff2');
 for(const [x,y] of [[307,73],[326,65],[338,78]])path([[x-6+t*12,y],[x+t*12,y+3],[x+5+t*12,y-1]],cliff,1.3);
 path([[-80,158],[56,120],[161,173],[270,187],[312,168],[341,172],[397,160],[527,179],[659,127],[687,219],[-80,222]],cliff+'7f',1,true);
 rect(-80,188,760,160,gradient(188,310,water,cliff));
 for(let j=0;j<65;j++){const y=192+(j*29)%117;rect(((j*109+22*t)%730)-70,y,11+(j*4)%59,1.5,'#fff2');if(j<24)rect(420-26+Math.sin(j*23+t*2)*16,192+j*4,12+Math.sin(j*8)*11+28,2,sun+'66');}
 path([[-80,124],[55,114],[96,154],[171,148],[224,186],[260,206],[-80,206]],cliff,1,true);
 path([[150,163],[157,90],[172,90],[178,164]],fg,1,true);
 rect(152,97,23,11,'#cc5356');rect(162,122,6,9,cliff);rect(162,144,6,13,cliff);
 rect(153,81,22,11,cliff);rect(158,82,12,8,sun);path([[149,80],[164,69],[179,80]],cliff,2,true);
 const x=245+t*134,y=225+Math.sin(t*7)*2;
 path([[x-48,y],[x+51,y],[x+26,y+16],[x-31,y+16]],cliff,1,true);
 path([[x,y-6],[x,y-93],[x+44,y-6]],fg,1,true);path([[x-5,y-6],[x-5,y-73],[x-37,y-6]],sun,1,true);
 path([[x-98,y+12],[x-40,y+12],[x-6,y+17]],'#ffe6c8a8',2);c.restore();
 if(q.blank)rect(0,22,600,276,'#222930');
 renderInk(c,{path,dot},q.ink);
 rect(0,298,600,62,'#101418');
 const total=filmTime(s);let p=12;
 s.shots.forEach((v,j)=>{const w=576*v.sec/total;rect(p,307,w-1,5,j===i?gold:rule);if(j===i)rect(p,307,w*t,5,mint);p+=w;});
 label(String(i+1).padStart(2,'0'),15,335,15,gold);label(q.name,50,335,17,fg,'left',390);label(q.sec+' s  /  '+total+' s',584,335,14,dim,'right');
}
register('cinema',()=>({i:0,shots:['Svjetionik','Prelazak','Zadnji brod'].map((name,i)=>({name,sec:i+2,zoom:100+20*i,sky:i,motion:i,blank:false,ink:[]}))}),
s=>list(s,'shots',16,q=>txt(q.name,55)&&integer(q.zoom,100,190)&&integer(q.sec,1,20)&&integer(q.motion,0,2)&&integer(q.sky,0,2)&&typeof q.blank==='boolean'&&validInk(q.ink)),
(c,s)=>filmFrame(c,s,s.i,.5),ui=>{
 const {canvas,panel,tools,action,range,select,title,s,commit,row,refresh,report}=ui;
 let raf=0,play,startTime,offset=0,sound=null,soundName='';
 const stop=()=>{cancelAnimationFrame(raf);raf=0;play.textContent='Pokreni film';offset=0;refresh();};
 function show(seconds){
  let i=0,t=seconds;
  while(i+1<s.shots.length&&t>=s.shots[i].sec)t-=s.shots[i++].sec;
  const c=canvas.getContext('2d');c.save();c.setTransform(canvas.width/600,0,0,canvas.height/360,0,0);filmFrame(c,s,i,t/s.shots[i].sec);c.restore();
  return i;
 }
 function build(){
  panel.replaceChildren();tools.replaceChildren();
  const bar=el('div','',tools,'f10film'),total=filmTime(s),q=s.shots[s.i];
  const change=l=>{stop();commit(l);build();};
  play=action(bar,'Pokreni film',()=>{
   if(raf){cancelAnimationFrame(raf);raf=0;offset=+slider.value;play.textContent='Nastavi';return;}
   startTime=performance.now()-(offset>=total?0:offset)*1000;play.textContent='Pauziraj';
   function loop(now){
    const sec=Math.min(total,(now-startTime)/1000);slider.value=sec;show(sec);
    if(sec>=total){raf=0;offset=0;play.textContent='Pokreni film';return;}
    raf=requestAnimationFrame(loop);
   }raf=requestAnimationFrame(loop);
  });
  const exp=action(tools,'Izvezi WebM',async()=>{
   stop();exp.disabled=true;
   try{
    const blob=await filmWebm(s,sound,(a,b)=>{exp.textContent='Snimam '+a.toFixed(1).replace('.',',')+' / '+b+' s';});
    download(blob,'Film.webm');report('WebM izvezen: '+total+' s.',true);
   }catch{report('Ovaj preglednik ne podržava snimanje videa (MediaRecorder).');}
   exp.textContent='Izvezi WebM';exp.disabled=false;
  });
  const audio=el('input','',panel);audio.type='file';audio.accept='audio/*';audio.hidden=true;
  const soundBtn=action(tools,sound?'Ukloni zvuk':'Zvučna podloga',()=>{if(sound){sound=null;soundName='';build();}else audio.click();});
  if(soundName)el('small','Zvučna podloga za izvoz: '+soundName+' (ne sprema se u rad).',panel);
  audio.onchange=async()=>{
   const f=audio.files[0];audio.value='';if(!f)return;
   try{
    if(f.size>15e6)throw Error();
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    try{sound=await ctx.decodeAudioData(await f.arrayBuffer());}finally{ctx.close().catch(()=>{});}
    soundName=f.name.slice(0,60);build();
   }catch{report('Odaberi zvučnu datoteku do 15 MB (MP3, WAV, OGG).');}
  };
  const slider=el('input','',bar);slider.type='range';slider.min=0;slider.max=total;slider.step=.01;slider.value=0;slider.setAttribute('aria-label','Vrijeme filma');
  slider.oninput=()=>{cancelAnimationFrame(raf);raf=0;offset=+slider.value;play.textContent='Nastavi';show(offset);};
  el('span',total+' s',bar);
  const frames=el('div','',tools,'f10frames');
  s.shots.forEach((v,i)=>{
   const b=action(frames,'',()=>{s.i=i;change('Odabir kadra');});
   b.setAttribute('aria-pressed',String(i===s.i));
   const cv=el('canvas','',b);cv.width=300;cv.height=180;const c=cv.getContext('2d');c.scale(.5,.5);filmFrame(c,s,i,.5);
   el('span',(i+1)+' · '+v.name,b);
  });
  const update=()=>{const b=frames.children[s.i];const c=b.firstChild.getContext('2d');filmFrame(c,s,s.i,.5);b.lastChild.textContent=(s.i+1)+' · '+q.name;};
  title('Naziv kadra',q,'name',55,update);
  select('Scena',['Zora','Dan','Sumrak','Prazni kadar'],q.blank?3:q.sky,v=>{q.blank=v===3;if(!q.blank)q.sky=v;change('Promjena scene');});
  if(!q.blank)select('Kamera',['Miruje','Približavanje','Panorama'],q.motion,v=>{q.motion=v;change('Pokret kamere');});
  const time=range('Trajanje (s)',q,'sec',1,20);
  time.onchange=()=>change('Trajanje kadra');
  if(!q.blank)range('Povećanje (%)',q,'zoom',100,190,1,update);
  const buttons=row();
  for(const [name,step] of [['Ranije',-1],['Kasnije',1]]){
   const j=s.i+step;
   action(buttons,name,()=>{[s.shots[j],s.shots[s.i]]=[q,s.shots[j]];s.i=j;change('Redoslijed kadrova');}).disabled=!s.shots[j];
  }
  action(buttons,'Dupliciraj',()=>{s.shots.splice(++s.i,0,structuredClone(q));change('Novi kadar');}).disabled=s.shots.length>=16;
  action(buttons,'Ukloni',()=>{s.shots.splice(s.i,1);s.i=Math.min(s.i,s.shots.length-1);change('Uklonjen kadar');}).disabled=s.shots.length===1;
  el('small','Odaberi kadar u nizu i skiciraj po slici. Izbor praznog kadra uklanja pozadinu. Izvoz WebM traje koliko i film.',panel);
  writer({...ui,commit:l=>{commit(l);update();}},()=>q.ink,()=>0,()=>{stop();slider.value=0;return true;});
  panel.oninput=()=>{if(raf||offset){stop();slider.value=0;}};
 }build();return ()=>cancelAnimationFrame(raf);
});
const textiles=['#B8664C','#4D817D','#6177A1','#A17C99','#BB935A','#393E4E'];
// Obris modela u jedinicama skice. Za krojni arak vrijedi 1 jedinica = 4 mm.
// Najveća širina ruba uz koju bočni šav ostaje barem HEM_GAP od donjeg ruba rukava.
const HEM_GAP=4;
function hemLimit({d:h,waist:v,sleeve:n}){
 const cuffY=n+25,cuffX=70+n*.1;
 if(cuffY<=104)return Infinity;
 if(h<=cuffY)return Math.floor(58+(cuffX-58)*(h-52)/(cuffY-52)-HEM_GAP);
 return Math.floor(v+(cuffX-HEM_GAP-v)*(h-104)/(cuffY-104));
}
const hemWidth=p=>Math.min(p.hem,hemLimit(p));
const hemNote=p=>hemWidth(p)<p.hem?'Širina ruba ovdje je ograničena na '+hemWidth(p)+' da bočni šav ne siječe rukav. Za širi rub produlji model ili skrati rukav.':'';
function garmentOutline(p){
 const {d:h,waist:v,sleeve:n}=p,w=hemWidth(p);
 const outline=[[-32,0],[-78,16],[-100-n*.11,n+16],[-70-n*.1,n+25],[-58,52],[-v,104],[-w,h],[w,h],[v,104],[58,52],[70+n*.1,n+25],[100+n*.11,n+16],[78,16],[32,0]];
 if(p.neck===0)for(let k=0;k<=24;k++)outline.push([32*Math.cos(k*Math.PI/24),22*Math.sin(k*Math.PI/24)]);
 if(p.neck===1)outline.push([0,44]);
 if(p.neck===2)outline.push([29,26],[-29,26]);
 outline.push(outline[0]);
 return outline;
}
const MM=4,SHEET_BAND=115;
// Krojni arak u stvarnom mjerilu: točke u milimetrima, pomaknute da je najmanji x i y 15 mm.
function pattern(p){
 const raw=garmentOutline(p).map(([x,y])=>[x*MM,y*MM]);
 const minX=Math.min(...raw.map(q=>q[0])),maxX=Math.max(...raw.map(q=>q[0])),minY=Math.min(...raw.map(q=>q[1])),maxY=Math.max(...raw.map(q=>q[1]));
 const pts=raw.map(([x,y])=>[+(x-minX+15).toFixed(1),+(y-minY+15).toFixed(1)]);
 const W=Math.ceil(maxX-minX+30),H=Math.ceil(maxY-minY+30)+SHEET_BAND;
 return {pts,W,H,body:H-SHEET_BAND};
}
const esc=t=>String(t).replace(/[<>&"]/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[x]);
function patternContent(p,name){
 const d='M'+p.pts.map(q=>q.join(' ')).join(' L')+' Z',y=p.body+10;
 return '<path d="'+d+'" fill="none" stroke="#000" stroke-width="0.5"/>'
  +'<rect x="15" y="'+y+'" width="100" height="100" fill="none" stroke="#000" stroke-width="0.5"/>'
  +'<text x="65" y="'+(y+52)+'" font-family="Arial, sans-serif" font-size="9" text-anchor="middle">kontrola 10 × 10 cm</text>'
  +'<text x="125" y="'+(y+14)+'" font-family="Arial, sans-serif" font-size="9">'+esc(name)+' · krojni dio u mjerilu 1:1</text>'
  +'<text x="125" y="'+(y+28)+'" font-family="Arial, sans-serif" font-size="7">Linija je rub gotovog dijela, šavni dodatak dodaj sam.</text>'
  +'<text x="125" y="'+(y+40)+'" font-family="Arial, sans-serif" font-size="7">Ispis bez prilagodbe veličine (100 %). Kvadrat mora mjeriti 10 cm.</text>';
}
// Cijeli arak: jedna SVG datoteka čije su jedinice milimetri.
const patternSvg=(p,name)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+p.W+'mm" height="'+p.H+'mm" viewBox="0 0 '+p.W+' '+p.H+'">'+patternContent(p,name)+'</svg>';
// Ispis na A4 list po list: svaka stranica pokriva 190 × 277 mm uz oznake kutova i broj stranice.
function patternPages(p,name){
 const cols=Math.ceil(p.W/190),rows=Math.ceil(p.H/277),pages=[];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const x=c*190,y=r*277,mark=(mx,my)=>'<path d="M'+(mx-6)+' '+my+'H'+(mx+6)+'M'+mx+' '+(my-6)+'V'+(my+6)+'" stroke="#000" stroke-width="0.3"/>';
  pages.push({col:c,row:r,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="'+(x-10)+' '+(y-10)+' 210 297"><rect x="'+(x-10)+'" y="'+(y-10)+'" width="210" height="297" fill="#fff"/>'
   +patternContent(p,name)+mark(x,y)+mark(x+190,y)+mark(x,y+277)+mark(x+190,y+277)
   +'<text x="'+(x+4)+'" y="'+(y+8)+'" font-family="Arial, sans-serif" font-size="6">List '+(r*cols+c+1)+' / '+cols*rows+' · red '+(r+1)+', stupac '+(c+1)+'</text></svg>'});
 }
 return {cols,rows,pages};
}
const garment=i=>({name:['Lan','Val','Sol'][i],d:[199,255,225][i],sleeve:[68,110,38][i],hem:[94,70,102][i],waist:47,theme:[1,0,4][i],print:i+1,neck:i});
register('fashion',()=>({i:1,pieces:[0,1,2].map(garment)}),
s=>list(s,'pieces',12,p=>txt(p.name,28)&&integer(p.d,146,265)&&integer(p.hem,54,104)&&integer(p.sleeve,10,135)&&integer(p.waist,36,55)&&integer(p.theme,0,5)&&integer(p.print,0,4)&&integer(p.neck,0,2)),
(c,s)=>{
 const {path,dot,rect,label}=draw(c,'#19191d'),start=cap(s.i-1,0,Math.max(0,s.pieces.length-3));
 for(let i=0;i<3;i++){
  const p=s.pieces[start+i],x=100+i*200;if(!p)break;
  const {d:h,waist:v,sleeve:n}=p,w=hemWidth(p);
  if(start+i===s.i){rect(x-94,4,188,352,'#ffffff08');rect(x-80,352,160,2,gold);}
  c.save();c.translate(x,42);c.scale(.75,.95);
  const outline=garmentOutline(p);path(outline,textiles[p.theme],1,true);c.save();c.clip();
  if(p.print===1||p.print===2)for(let j=-9;j<=9;j++)rect(j*14,0,2,280,'#fff5');
  if(p.print===2)for(let y=0;y<280;y+=14)rect(-130,y,260,3,'#2225');
  if(p.print===3)for(let j=-5;j<=5;j++)for(let y=0;y<14;y++)dot(j*23+(y%2?10:0),y*20,3,'#fff9');
  if(p.print===4)for(let j=-12;j<=12;j++)path([[-130,j*16],[130,260+j*16]],'#fff6',3);
  const shade=c.createLinearGradient(-110,0,110,0);
  [0,.16,.28,.36,.48,.68,.78,.9,1].forEach((a,i)=>shade.addColorStop(a,i%2?'#ffffff10':'#1115'));
  rect(-130,0,260,280,shade);
  rect(-v-4,100,v*2+8,8,'#1117');rect(-110,h-8,220,1,'#fffa');
  for(const sign of [-1,1])path([[sign*32,7],[sign*23,101],[sign*w*.62,h]],'#fff6',1.2);
  if(p.neck!==2){path([[0,p.neck===0?22:44],[0,101]],'#fffd',1);for(let j=0;j<3;j++)dot(5,58+15*j,2.1,fg);}
  c.restore();path(outline,'#e5e2d9',1.45);c.restore();
  label(String(start+i+1).padStart(2,'0'),x,21,13,dim,'center');
  label(p.name,x,327,18,start+i===s.i?gold:fg,'center',174,'Georgia');
 }
},ui=>{
 const {s,panel,tools,action,select,title,range,commit,row,gestures,report}=ui;
 function choose(i){s.i=i;commit('Odabir modela');build();}
 function build(){
  panel.replaceChildren();tools.replaceChildren();
  const p=s.pieces[s.i],sel=select('Kolekcija',s.pieces.map(q=>q.name),s.i,choose,tools);
  action(tools,'Nova varijanta',()=>{s.pieces.push({...p,name:'Model '+(s.pieces.length+1)});choose(s.pieces.length-1);}).disabled=s.pieces.length>=12;
  action(tools,'Ukloni model',()=>{s.pieces.splice(s.i,1);choose(Math.min(s.i,s.pieces.length-1));}).disabled=s.pieces.length===1;
  title('Naziv modela',p,'name',28,()=>sel.options[s.i].textContent=p.name||'—');
  const swatches=row();textiles.forEach((col,i)=>{
   const b=action(swatches,'',()=>{p.theme=i;commit('Boja tkanine');build();});
   b.classList.add('f10swatch');b.style.backgroundColor=col;b.setAttribute('aria-pressed',String(p.theme===i));
   b.setAttribute('aria-label',['Terakota','Petrolej','Indigo','Sljez','Pijesak','Grafit'][i]);
  });
  for(const [key,name,labels] of [['print','Tkanina',['Jednobojna','Pruge','Karirana','Točkice','Kose linije']],['neck','Ovratnik',['Okrugli','V izrez','Četvrtasti']]])
   select(name,labels,p[key],v=>{p[key]=v;commit(name);});
  let limited;
  const tell=()=>{limited.textContent=hemNote(p);};
  for(const [k,name,min,max] of [['sleeve','Rukav',10,135],['waist','Struk',36,55],['hem','Širina ruba',54,104],['d','Duljina',146,265]])range(name,p,k,min,max,1,tell);
  limited=el('small','',panel);limited.setAttribute('role','status');tell();
  action(tools,'Krojni arak (SVG, mm)',()=>download(new Blob([patternSvg(pattern(p),p.name)],{type:'image/svg+xml'}),'Kroj-'+(p.name.replace(/[^\wčćžšđČĆŽŠĐ-]+/g,'_')||'model')+'.svg'));
  action(tools,'Ispis na A4 listove',()=>{
   const sheets=patternPages(pattern(p),p.name);
   const html='<!doctype html><html lang="hr"><head><meta charset="utf-8"><title>Krojni arak</title><style>@page{size:210mm 297mm;margin:0}body{margin:0;background:#888}svg{display:block;width:210mm;height:297mm;margin:0 auto 6px;background:#fff;page-break-after:always}@media print{body{background:none}svg{margin:0}}</style></head><body>'+sheets.pages.map(q=>q.svg).join('')+'</body></html>';
   download(new Blob([html],{type:'text/html;charset=utf-8'}),'Kroj-A4.html');report('Ispis: '+sheets.pages.length+' listova A4 ('+sheets.cols+' × '+sheets.rows+'), 100 % mjerilo.',true);
  });
  el('small','Dodirni model za odabir. Krojni arak je u stvarnom mjerilu: 1 jedinica skice = 4 mm, a na arku je kontrolni kvadrat 10 × 10 cm. Šavni dodatak dodaj sam.',panel);
 }
 gestures(([x])=>{const i=Math.floor(x/200)+cap(s.i-1,0,Math.max(0,s.pieces.length-3));if(s.pieces[i])choose(i);},undefined,undefined,undefined,true);build();
});
if(typeof Pro10!=='undefined')Pro10.get('fashion').hemWidth=hemWidth;// opis za čitač zaslona (pristup13.js) čita nacrtani rub
// Provjera znanja: usporedba bez razlike u velikim slovima, kvačicama i razmacima.
const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim().replace(/\s*\.+$/,'');
const quizScore=(points,answers)=>points.reduce((n,p,i)=>n+(fold(answers[i])!==''&&fold(answers[i])===fold(p.name)?1:0),0);
const bgPictures=new Map();
function backdrop(src){
 if(!src)return null;
 let e=bgPictures.get(src);
 if(!e){
  if(bgPictures.size>=60)bgPictures.delete(bgPictures.keys().next().value);
  const img=new Image();e={img,ok:false};bgPictures.set(src,e);
  e.done=new Promise((resolve,reject)=>{
   img.onload=()=>{e.ok=true;resolve();if(typeof window!=='undefined')window.dispatchEvent(new Event('studio13-repaint'));};
   img.onerror=()=>reject(Error('slika'));
  });e.done.catch(()=>{});img.src=src;
 }
 return e.ok?e.img:null;
}
// Resolves when every picture is loaded, so that a copy of a drawing never shows the "loading" text.
function pictures(srcs){
 return Promise.all(srcs.map(src=>{
  backdrop(src);let timer;
  return Promise.race([bgPictures.get(src).done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('slika')),8000);})]).finally(()=>clearTimeout(timer));
 }));
}
const validBg=b=>b===undefined||typeof b==='string'&&b.length<=70000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b);
const atlas=()=>({i:0,layer:0,hide:false,points:[
 {name:'Lubanja',x:300,y:41},{name:'Rebra',x:277,y:106},{name:'Kralježnica',x:300,y:143},{name:'Zdjelica',x:320,y:170},{name:'Bedrena kost',x:276,y:216},{name:'Podlaktica',x:371,y:171}
]});
register('anatomy',atlas,s=>list(s,'points',18,p=>txt(p.name,38)&&inRange(p.x,0,600)&&inRange(p.y,0,360))&&integer(s.layer,0,2)&&typeof s.hide==='boolean'&&validBg(s.bg),
(c,s)=>{
 const {path,dot,rect,label}=draw(c,'#12191f'),skin='#365263',bone='#ebd9b7';
 const photo=s.layer===2?backdrop(s.bg):null;
 if(s.layer!==2)for(let i=0;i<34;i++)rect(294,i*10+12,12,1,rule);
 label('01   /   '+(['Kostur','Obris','Vlastita slika'][s.layer]),18,20,13,dim);
 label(s.layer===2?'Vlastita podloga':'Prednja strana',582,20,13,dim,'right');
 if(s.layer===2){
  if(photo){const k=Math.min(600/photo.width,360/photo.height);c.drawImage(photo,(600-photo.width*k)/2,(360-photo.height*k)/2,photo.width*k,photo.height*k);}
  else label(s.bg?'Slika se učitava':'Odaberi sliku za označavanje',300,180,15,dim,'center');
 }
 else{dot(300,39,23,skin,27);path([[300,58],[300,84]],skin,24);
 const silhouette=[[300,74],[341,78],[343,102],[329,140],[336,176],[320,193],[280,193],[264,176],[271,140],[257,102],[259,78]];
 path(silhouette,skin,1,true);
 for(const dir of [-1,1]){
  const arm=[[300+dir*37,91],[300+dir*59,145],[300+dir*80,193]],leg=[[300+dir*19,178],[300+dir*26,251],[300+dir*23,320]];
  path(arm,skin,23);path(leg,skin,30);dot(300+dir*84,202,9,skin,15);path([leg[2],[300+dir*39,334]],skin,15);
  if(s.layer)continue;
  const [a,b,d]=arm,[hip,knee,ankle]=leg;
  path([a,b],bone,5);dot(...a,5,bone);dot(...b,4,bone);
  for(const off of [-3,3])path([[b[0]+off,b[1]+3],[d[0]+off,d[1]-3]],bone,2.4);
  for(let n=0;n<5;n++)path([[d[0],d[1]],[d[0]+dir*4+(n-2)*3,209-Math.abs(2-n)*2]],bone,1.4);
  path([hip,knee],bone,7);dot(...knee,7,bone);dot(...hip,6,bone);
  path([knee,ankle],bone,5);path([[knee[0]+dir*7,knee[1]+4],[ankle[0]+dir*6,ankle[1]]],bone,2.4);
  path([ankle,[300+dir*39,334]],bone,4);
  path([[300,87],[300+dir*21,81],a],bone,3);
  for(let i=0;i<7;i++){
   c.beginPath();c.moveTo(300,94+5*i);c.bezierCurveTo(300+dir*36,82+i*6,300+dir*(47-2*i),103+i*6,300+dir*(2+3*i),105+i*6);
   c.strokeStyle=bone;c.lineWidth=2.3;c.stroke();
  }
  path([[300,165],[300+dir*21,151],[300+dir*32,156],[300+dir*23,177],[300,188]],bone,1,true);
  dot(300+dir*10,175,5,skin,6);
 }
 if(!s.layer){
  for(let y=62;y<168;y+=5)rect(296,y,8,4,bone);
  dot(300,35,17,bone,18);dot(300,50,12,bone,11);
  for(const x of [293,307])dot(x,42,4,skin,3);
  dot(300,49,2,skin,3);rect(293,54,14,1,skin);
 }
 }
 // Distribute connected callouts independently on both sides.
 for(const right of [false,true]){
  const group=s.points.map((p,j)=>({...p,j})).filter(p=>(p.x>=300)===right).sort((a,b)=>a.y-b.y);
  let y=25;
  group.forEach((p,j)=>{
   const step=Math.min(21,309/group.length);
   y=Math.min(334-(group.length-j-1)*step,Math.max(p.y,y+step));
   const col=s.i===p.j?gold:mint,end=right?439:161;
   path([[p.x,p.y],[right?422:178,y],[end,y]],col,1.3);
   dot(p.x,p.y,5,dark);dot(p.x,p.y,3.8,col);
   if(p.j===s.i){c.beginPath();c.arc(p.x,p.y,8,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=1.5;c.stroke();}
   label((p.j+1)+(s.hide?'':'  '+p.name),end+(right?7:-7),y,15,col,right?'left':'right',144);
  });
 }
},ui=>{
 const {s,panel,tools,select,title,action,commit,refresh,gestures,report}=ui;
 let answers=[],checked=false;
 const onRepaint=()=>refresh();window.addEventListener('studio13-repaint',onRepaint);
 async function pickPhoto(file){
  if(!file||file.size>12e6)return report('Odaberi sliku do 12 MB.');
  try{
   const bitmap=await createImageBitmap(file);
   for(const [max,q] of [[600,.72],[480,.6],[360,.5],[280,.45]]){
    const k=Math.min(1,max/bitmap.width,max*.6/bitmap.height),cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(bitmap.width*k));cv.height=Math.max(1,Math.round(bitmap.height*k));
    const g=cv.getContext('2d');g.fillStyle='#12191f';g.fillRect(0,0,cv.width,cv.height);g.drawImage(bitmap,0,0,cv.width,cv.height);
    const url=cv.toDataURL('image/jpeg',q);
    if(url.length<=70000){s.bg=url;s.layer=2;commit('Vlastita slika');build();return;}
   }
   report('Slika je prevelika za spremanje u radu. Smanji je ili izreži.');
  }catch{report('Slika se ne može otvoriti.');}
 }
 function build(){
  panel.replaceChildren();tools.replaceChildren();
  select('Prikaz',['Kostur','Obris','Vlastita slika'],s.layer,i=>{s.layer=i;commit('Prikaz tijela');build();},tools);
  if(s.layer===2){
   const file=el('input','',panel);file.type='file';file.accept='image/*';file.hidden=true;file.onchange=()=>{const f=file.files[0];file.value='';pickPhoto(f);};
   action(tools,s.bg?'Zamijeni sliku':'Odaberi sliku',()=>file.click());
   if(s.bg)action(tools,'Ukloni sliku',()=>{delete s.bg;commit('Uklonjena slika');build();});
  }
  action(tools,s.hide?'Otkrij nazive':'Sakrij nazive',()=>{s.hide=!s.hide;commit('Oznake za vježbu');build();});
  const p=s.points[s.i];
  const options=select('Struktura',s.points.map((q,i)=>s.hide?'Oznaka '+(i+1):(i+1)+'. '+q.name),s.i,i=>{s.i=i;commit('Aktivna struktura');build();});
  if(!s.hide){
   title('Naziv strukture',p,'name',38,()=>options.options[s.i].textContent=(s.i+1)+'. '+p.name);
   action(panel,'Dodaj oznaku',()=>{s.points.push({name:'Nova oznaka',x:300,y:115});s.i=s.points.length-1;commit('Nova oznaka');build();}).disabled=s.points.length>=18;
   action(panel,'Ukloni oznaku',()=>{s.points.splice(s.i,1);s.i=Math.min(s.i,s.points.length-1);commit('Uklonjena oznaka');build();}).disabled=s.points.length===1;
  }
 if(s.hide){
   const box=el('div','',panel,'f10quiz');
   s.points.forEach((q,i)=>{
    const l=el('label','Oznaka '+(i+1),box,'f10field'),f=el('input','',l);f.type='text';f.maxLength=38;f.value=answers[i]||'';f.autocomplete='off';
    f.setAttribute('aria-label','Naziv za oznaku '+(i+1));
    if(checked)f.setAttribute('aria-invalid',String(fold(f.value)!==fold(q.name)));
    f.oninput=()=>{answers[i]=f.value;checked=false;result.textContent='';};
   });
   var result=el('strong','',panel);
   if(checked)result.textContent='Točno '+quizScore(s.points,answers)+' od '+s.points.length;
   const row=el('div','',panel,'f10row');
   action(row,'Provjeri odgovore',()=>{checked=true;build();});
   action(row,'Počni ispočetka',()=>{answers=[];checked=false;build();});
  }
  el('small',s.hide?'Upiši naziv uz svaku oznaku i provjeri. Razlika u velikim slovima i kvačicama se ne računa. Odgovori se ne spremaju.':'Dodirni točku da je odabereš. Povuci je ili dodirni novo mjesto na shemi. Obrazovna shema za vježbu, nije za kliničku uporabu.',panel);
 }build();
 let dirty=false,back=null;
 function move([x,y]){if(!s.hide){Object.assign(s.points[s.i],{x,y});dirty=true;refresh();}}
 gestures(p=>{
  const i=s.points.findIndex(q=>Math.hypot(q.x-p[0],q.y-p[1])<=11),was=s.i,moved=s.points[i>=0?i:s.i],at={x:moved.x,y:moved.y};
  dirty=false;back=()=>{Object.assign(moved,at);s.i=was;dirty=false;refresh();};
  if(i>=0){s.i=i;dirty=true;refresh();}else move(p);
 },move,()=>{if(dirty){dirty=false;commit('Položaj oznake');build();}},()=>back(),true);
 return ()=>window.removeEventListener('studio13-repaint',onRepaint);
});
const finance=s=>{
 let cash=s.start,net=0,rev=0,expenses=0;
 const calc=s.rows.map(([qty,price,cost,fixed])=>{
  const q=Math.round(qty*s.volume/100),income=q*price,expense=fixed+cost*q,profit=income-expense;
  rev+=income;expenses+=expense;net+=profit;cash+=profit;
  return {q,income,expense,profit,cash};
 });
 return {calc,net,cash,rev,expenses};
};
const money=v=>num(v)+' €';
// The only economics CSV export: the open studio and legacy scenario records (Studiji.exportRecord) both end here.
Studiji.exporter('economy',s=>{
 const lines=finance(s).calc.map((v,i)=>[i+1,...s.rows[i],v.q,v.income,v.expense,v.profit,v.cash]);
 download(new Blob([Format13.csv(['Mjesec','Količina','Cijena','Trošak po jedinici','Stalni troškovi','Prilagođena količina','Prihodi','Rashodi','Rezultat','Stanje'],lines)],{type:'text/csv;charset=utf-8'}),'Plan-radionice.csv');
});
// Exports of the other studios: IPYNB of all files (code), and one picture (PNG) of the studio view for the four that
// were exported that way as old records. An old record is converted first (Studiji.exportRecord), so nothing is lost.
Studiji.exporter('code',s=>{
 const b=new Blob([Labs.ipynb(s.files)],{type:'application/x-ipynb+json'});
 if(b.size>1e6){alert('Izvoz prelazi 1 MB. Smanji broj datoteka.');return;}
 download(b,'Ductura.ipynb');
});
for(const id of ['math','cinema','fashion','anatomy'])Studiji.exporter(id,s=>{
 const cv=document.createElement('canvas');cv.width=1200;cv.height=720;
 const g=cv.getContext('2d');g.scale(2,2);Studiji.render(g,id,s);
 cv.toBlob(b=>{if(b)download(b,'Studio.png');});
});
register('economy',()=>({rows:[[18,35,11,600],[28,35,12,630],[42,35,12,630],[55,38,12,700],[56,38,13,700],[64,39,14,700]],start:1000,volume:100,chart:0}),
s=>arr(s.rows,36,r=>arr(r,4,n=>inRange(n,0,999999))&&r.length===4&&Number.isInteger(r[0]))&&s.rows.length>0&&inRange(s.start,0,999999)&&integer(s.volume,0,200)&&integer(s.chart,0,1),
(c,s)=>{
 const {rect,label,dot,path}=draw(c),{calc,net,cash,rev,expenses}=finance(s);
 const values=s.chart?calc.map(q=>q.cash):calc.flatMap(q=>[q.income,q.expense]);
 const max=Math.max(1,...values),min=Math.min(0,...values),y=v=>283-178*(v-min)/(max-min),w=500/calc.length,x=i=>80+(i+.5)*w;
 [['Prihodi',rev,mint],['Rashodi',expenses,gold],['Rezultat',net,net>=0?fg:red]].forEach(([name,n,col],i)=>{
  dot(26+194*i,25,4,col);label(name,37+194*i,25,14,dim);label(money(n),22+194*i,56,22,col,'left',175);
 });
 for(let i=0;i<=4;i++){
  const n=min+(max-min)*i/4;
  rect(80,y(n),500,1,rule);label(num(n),73,y(n),12,dim,'right',67);
 }
 rect(80,y(0),500,1,dim);
 if(s.chart)path(calc.map((v,i)=>[x(i),y(v.cash)]),blue,2.5);
 calc.forEach((v,i)=>{
  if(s.chart)dot(x(i),y(v.cash),4.5,v.cash<0?red:blue);
  else{const bw=Math.min(28,w*.33);rect(x(i)-bw-1,y(v.income),bw,y(0)-y(v.income),mint);rect(x(i)+1,y(v.expense),bw,y(0)-y(v.expense),gold);}
  if(calc.length<=12||i%3===0)label(i+1,x(i),302,13,dim,'center');
 });
 label(s.chart?'Stanje na kraju mjeseca':'Prihodi i rashodi po mjesecima',22,335,15,s.chart?blue:fg);
 label('Završno stanje  '+money(cash),578,335,15,cash<0?red:blue,'right',280);
},ui=>{
 const {s,panel,tools,select,row,action,range,commit,refresh,report}=ui;
 function build(){
  panel.replaceChildren();tools.replaceChildren();
  select('Grafikon',['Prihodi i rashodi','Stanje novca'],s.chart,i=>{s.chart=i;commit('Grafikon');},tools);
  action(tools,'Izvezi CSV',()=>{if(!Broj13.refused(panel,report))Studiji.exportState('economy',s);});
  const result=el('strong','',panel),sync=()=>{result.textContent='Rezultat razdoblja   '+money(finance(s).net);};sync();
  range('Obujam prodaje (%)',s,'volume',0,200,1,sync);
  function input(parent,obj,key,title,step,after){
   const f=el('input','',parent);f.setAttribute('aria-label',title);
   const set=v=>{obj[key]=v;sync();refresh();};
   // While the text cannot be read, the value before this edit stands.
   return Broj13.field(f,{value:obj[key],min:0,max:999999,step,after,input:(v,before)=>set(v??before),change:v=>{set(v);commit(title);}});
  }
  const header=['Mj.','Kom.','Cijena','Trošak','Stalni'];
  const grid=el('div','',panel,'f10grid');
  header.forEach(name=>el('span',name,grid));
  s.rows.forEach((r,i)=>{
   el('span',String(i+1),grid);
   // A message goes under the whole row, so the columns stay in place.
   let last;r.forEach((_,k)=>{last=input(grid,r,k,(i+1)+'. mjesec · '+header[k+1],k===0?1:.01,()=>last);});
  });
  const buttons=row();
  action(buttons,'Dodaj mjesec',()=>{s.rows.push([...s.rows.at(-1)]);commit('Dodan mjesec');build();}).disabled=s.rows.length===36;
  action(buttons,'Ukloni zadnji',()=>{s.rows.pop();commit('Uklonjen mjesec');build();}).disabled=s.rows.length===1;
  input(el('label','Početno stanje (€)',panel,'f10field'),s,'start','Početno stanje',.01);
  el('small','Cijena i trošak odnose se na komad, stalni troškovi na mjesec. Količina u scenariju zaokružuje se na cijele komade. Stanje je početni iznos uvećan za mjesečne rezultate.',panel);
 }build();
});
// Only the plot of the last run and the student's own picture load late.
if(typeof Pro10!=='undefined'){
 const late={code:s=>s.out?PySucelje.slike(s.out).slice(-1):[],anatomy:s=>s.layer===2&&s.bg?[s.bg]:[]};
 for(const [id,srcs] of Object.entries(late))Object.assign(Pro10.get(id),{ready:s=>pictures(srcs(s)),loaded:s=>srcs(s).map(backdrop).every(Boolean)});
}
if(typeof module!=='undefined')module.exports={quizScore,validBg,codeRows,filmWebm,garmentOutline,hemNote,pattern,patternSvg,patternPages};
})();
