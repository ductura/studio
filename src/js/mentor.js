'use strict';
// Local references keep images in their existing editions. Public slides never
// include the event log, feedback, or the student's private response.
const Mentor9=(()=>{
 const actions=['edition','feedback','note','reply','revision','resolve','reopen','withdraw'];
 const issueKinds=['note','feedback'];
 const key=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
 const lookup=(d,id)=>d.editions?.find(v=>v.id===id);
 const anchor=(d,id)=>d.mentoring?.find(r=>r.id===id&&issueKinds.includes(r.kind));
 function add(d,kind,v,slide,fields={},at=Date.now()){
   const e={id:key(),kind,edition:v.id,slide,at,...fields};(d.mentoring??=[]).push(e);return e;
 }
 function state(d,id){
   const flags=(d.mentoring||[]).filter(r=>r.issue===id&&['withdraw','resolve','reopen'].includes(r.kind));
   return flags.at(-1)?.kind||'open';
 }
 function sync(d,v,mode='legacy',at=null){
   const records=d.mentoring??=[];
   if(!records.some(e=>e.kind==='edition'&&e.edition===v.id))add(d,'edition',v,0,{},mode==='created'?at:null);
   const known=new Map(records.filter(e=>e.edition===v.id&&issueKinds.includes(e.kind)).map(e=>[e.comment,e]));
   for(const c of v.comments||[]){
      let row=known.get(c.id);
      if(!row||state(d,row.id)==='withdraw'){
         row=add(d,mode==='imported'?'feedback':'note',v,c.slide,{comment:c.id,text:c.text,x:c.x,y:c.y},at);
      }
      const resolved=state(d,row.id)==='resolve';
      if(!!c.done!==resolved)add(d,c.done?'resolve':'reopen',v,c.slide,{issue:row.id},at);
      known.delete(c.id);
   }
   for(const row of known.values())if(state(d,row.id)!=='withdraw')add(d,'withdraw',v,row.slide,{issue:row.id},at);
   return records;
 }
 function adopt(d){for(const v of d.editions||[])sync(d,v);return d.mentoring||[];}
 // Rad se mogao osvježiti iz druge kartice dok je obrazac otvoren: isti komentar traži se po izdanju i oznaci, a zapis koji nedostaje izvodi se ponovno.
 function current(d,q){
   if(!lookup(d,q.edition)?.comments?.some(c=>c.id===q.comment))return null;
   const find=()=>d.mentoring?.findLast(r=>issueKinds.includes(r.kind)&&r.edition===q.edition&&r.comment===q.comment&&state(d,r.id)!=='withdraw');
   return find()||(adopt(d),find())||null;
 }
 function active(d,issue){
   const row=anchor(d,issue);
   if(!row||state(d,issue)==='withdraw')throw Error('issue');
   const v=lookup(d,row.edition),comment=v?.comments?.find(c=>c.id===row.comment);
   if(!comment)throw Error('comment');
   return {row,v,comment};
 }
 function reply(d,issue,text,at=Date.now()){
   const {row,v}=active(d,issue);
   if(typeof text!=='string'||!text.trim()||text.length>2200)throw Error('text');
   return add(d,'reply',v,row.slide,{issue,text:text.trim()},at);
 }
 function toggle(d,issue,at=Date.now()){
   const {row,v,comment}=active(d,issue);
   comment.done=!comment.done;
   return add(d,comment.done?'resolve':'reopen',v,row.slide,{issue},at);
 }
 function link(d,issue,v,n,text='',at=Date.now()){
   const {row,v:original}=active(d,issue);
   if(!Number.isInteger(n)||!v?.slides?.[n]||d.editions.indexOf(v)<=d.editions.indexOf(original)||typeof text!=='string'||text.length>2200)throw Error('target');
   if(d.mentoring.some(e=>e.issue===issue&&e.edition===v.id&&e.slide===n&&e.kind==='revision'))throw Error('duplicate');
   if(!d.mentoring.some(e=>e.edition===v.id&&e.kind==='edition'))sync(d,v,'created',at);
   return add(d,'revision',v,n,{issue,text:text.trim()},at);
 }
 function issueFor(d,e){return issueKinds.includes(e?.kind)?e:e?.issue?anchor(d,e.issue):null;}
 function filtered(d,id){
   const log=d.mentoring||[];
   if(!id)return log.flatMap(e=>e.kind!=='edition'?[e]:lookup(d,e.edition).slides.map((_,j)=>({...e,slide:j})));
   const q=anchor(d,id);if(!q)return [];
   return log.filter(e=>e.id===id||e.issue===id||e.kind==='edition'&&e.edition===q.edition).map(e=>e.kind==='edition'?{...e,slide:q.slide}:e);
 }
 function validate(d){
   if(d.mentoring===undefined)return;
   if(!Array.isArray(d.mentoring)||!Array.isArray(d.editions))throw Error('timeline');
   const ids=new Map(),editions=new Map(d.editions.map(v=>[v.id,v]));
   if(editions.size!==d.editions.length)throw Error('duplicate');
   const token=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,90}$/.test(x);
   for(const e of d.mentoring){
     if(!e||!token(e.id)||ids.has(e.id)||!actions.includes(e.kind)||!Number.isInteger(e.slide)||!editions.get(e.edition)?.slides[e.slide])throw Error('event');
     if(e.at!==null&&(!Number.isSafeInteger(e.at)||e.at<0||e.at>8.64e15))throw Error('at');
     if(e.text!==undefined&&(typeof e.text!=='string'||e.text.length>2200))throw Error('message');
     if(issueKinds.includes(e.kind)){
       if(!token(e.comment)||!e.text?.trim()||!(e.x===null&&e.y===null)&&![e.x,e.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('marker');
     }else if(e.kind!=='edition'){
       const q=ids.get(e.issue);
       if(!issueKinds.includes(q?.kind)||e.kind==='reply'&&!e.text?.trim())throw Error('thread');
       if(e.kind==='revision'){
         if(d.editions.indexOf(editions.get(e.edition))<=d.editions.indexOf(editions.get(q.edition)))throw Error('order');
       }else if(e.edition!==q.edition||e.slide!==q.slide)throw Error('anchor');
     }
     ids.set(e.id,e);
   }
 }
 return {actions,issueKinds,lookup,anchor,adopt,current,sync,state,reply,toggle,link,filtered,issueFor,validate};
})();
if(typeof module!=='undefined')module.exports=Mentor9;

let stopMentor9=null;
function mentorIntro9(d=doc){
 const area=modal('Mentorstvo','defense');hubNav(area,'Mentorstvo');
 const list=el('div','',area,'reviewHome8');
 const notes=allNotes7().filter(n=>n.editions?.length);
 if(d!==sample&&d.editions?.length&&!notes.includes(d))notes.unshift(d);
 if(d!==sample&&(d.body||d.strokes.length||d.board?.length)&&!d.editions?.length)opt('plus','Pripremi prvu obranu',d.name,()=>compose8(d),list);
 for(const q of notes){
   const all=q.editions.flatMap(v=>v.comments||[]);
   opt('wave',q.name,'Izdanja · '+q.editions.length+'    /    Otvoreni komentari · '+all.filter(c=>!c.done).length,()=>showMentor9(q),list);
 }
 opt('pen','Primjer dorade','Crtaj ili piši izravno na odabranoj fazi',()=>example10(),list);
 opt('play','Primjer mentorstva','Kuća na obali · od prve obrane do dorade',()=>demoMentor9(),list);
 opt('book','Obrane i komentari','Sastavi prikaz ili otvori primljenu datoteku',()=>defenseMenu8(d),list);
 el('small','Cijeli tijek ostaje u tvojoj privatnoj bilješci. Za razmjenu s mentorom odaberi izdanje i pregledaj sadržaj prije izvoza.');
}
function demoMentor9(){
 const d=study(newDoc(false),'arch');d.name=uniqueTitle('Kuća na obali');
 const first=sketchCanvas(d.strokes,0,1500);
 // Move the desk and its chair as a group. Keep the same view and scale.
 const revised=structuredClone(d.strokes);
 for(const s of revised.slice(-4,-2)){
   for(const pt of s.p){pt[0]+=112;pt[1]+=5;}
   s.c=4;
 }
 for(const s of revised.filter(s=>s.g==='circle')){
    const cx=(s.p[0][0]+s.p[64][0])/2,cy=s.p[0][1];
    if(cy===61&&cx===107)for(const pt of s.p){pt[0]+=17;pt[1]-=28;}
    if(cy===78&&cx===79)for(const pt of s.p){pt[0]+=76;pt[1]-=20;}
 }
 const after=sketchCanvas(revised,0,1500,d.strokes);
 const slide=(label,text,png)=>({label,text,png});
 const one=slide('Prvi raspored','Stol je uz otvor prema terasi. Pogled je dobar, no treba provjeriti ostaje li prolaz slobodan.',first.toDataURL());
 const two=slide('Slobodan prolaz','Radni stol i stolicu pomaknuo sam udesno. Stol je i dalje uz prozor, a prolaz na terasu ostaje slobodan.',after.toDataURL());
 const demoKey=crypto.randomUUID?.()||String(Date.now());
 const v1={id:'obala-prva-'+demoKey,title:'Kuća na obali',slides:[one],comments:[]},v2={id:'obala-druga-'+demoKey,title:'Kuća na obali · dorada',slides:[two],comments:[]};
 const t=Date.UTC(2026,10,9,9,0);
 d.editions=[v1];Mentor9.sync(d,v1,'created',t);
 v1.comments.push({id:'stol-9',slide:0,text:'Kad se stolica izvuče, koliko mjesta ostaje za izlaz na terasu? Pokušaj osloboditi prolaz.',x:.515,y:.718,done:false});
 Mentor9.sync(d,v1,'imported',t+3700000);
 const q=d.mentoring.at(-1);
 Mentor9.reply(d,q.id,'Provjerit ću raspored sa stolicom u uporabi. Stol mogu pomaknuti uz desni rub otvora.',t+4900000);
 d.editions.push(v2);Mentor9.sync(d,v2,'created',t+89000000);
 Mentor9.link(d,q.id,v2,0,'Stol i stolica sada su desno od otvora. Usporedi zeleni obris s izvornim položajem.',t+89060000);
 Mentor9.toggle(d,q.id,t+89100000);
 d.strokes.push({...Media.stamp({kind:'image',src:two.png},Date.now(),2,'studio'),phase:true});
 d.pages=[1,2];d.demo9=true;
 showMentor9(d,{index:4,example:true});
}
function showMentor9(d,options={}){
 d=Kartice13.view(d,Mentor9.adopt);
 let log=d.mentoring||[];
 if(!log.length){mentorIntro9(d);return;}
 const example=!!options.example;
 const area=modal('Tijek mentorstva','mentor9');
 let topic=options.topic||'',events=Mentor9.filtered(d,topic),i=Math.min(options.index??events.length-1,events.length-1);
 if(options.focus)i=events.findIndex(e=>e.edition===options.focus&&e.kind==='edition');
 if(i<0){topic='';events=Mentor9.filtered(d,'');i=events.length-1;}
 let playing=false,rate=1,token=0,elapsed=0,prior=null,split=true,firstRun=!!options.example&&i===4;
 const kind={edition:'Obrana',feedback:'Komentar mentora',note:'Bilješka',reply:'Odgovor studenta',revision:'Dorada',resolve:'Riješeno',reopen:'Ponovno otvoreno',withdraw:'Uklonjeno'};
 const lane=e=>e.kind==='edition'||e.kind==='revision'?0:e.kind==='feedback'||e.kind==='note'?1:2;
 const save=()=>{if(!example)storeDoc(d);};
 const source=e=>Mentor9.lookup(d,e.edition);
 const ver=e=>d.editions.indexOf(source(e))+1;
 const preview=e=>source(e).slides[e.slide];
 const btn9=(parent,label,fn,style='',glyph='')=>{
    const b=btn('',fn,'mAction9 '+style,parent);if(glyph)b.append(iconEl(glyph));
    el('span',label,b);b.setAttribute('aria-label',label);b.title=label;return b;
 };
 const top=el('div','',area,'mTop9');
 const name=el('div','',top,'mName9');el('strong',d.name,name);el('span',example||d.demo9?'Ogledni rad · simulirano vrijeme':'Privatna povijest',name);
 const tools=el('div','',top,'mTools9');
 const filter=el('select','',tools);filter.setAttribute('aria-label','Prati komentar');
 const tabs=()=>{filter.replaceChildren();el('option','Svi događaji',filter).value='';
  for(const [j,q] of log.filter(a=>Mentor9.issueKinds.includes(a.kind)).entries()){
    const n=el('option',(j+1)+'. '+q.text.slice(0,39),filter);n.value=q.id;n.selected=topic===q.id;
  }
 };tabs();
 btn9(tools,'Obrane',()=>{pause();defenseMenu8(d);},'','book');
 if(example)btn9(tools,'Spremi primjer',async()=>{
   pause();await Media.load(d);if(!top.isConnected||!dialog.open)return;
   d.name=uniqueTitle(d.name);storeDoc(d);useDoc(d,'both');showMentor9(d,{index:i,topic});
 },'mGold9','copy');
 else btn9(tools,'Uredi rad',()=>{pause();close();if(doc!==d)useDoc(d);if(d.board?.length&&!d.body&&!d.strokes.length)boardOpen();},'','pen');
 const work=el('div','',area,'mWork9');
 const stage=el('div','',work,'mStage9');
 const side=el('div','',work,'mSide9');
 const player=el('div','',area,'mPlayer9');
 const controls=el('div','',player,'mCtrl9');
 const prev=btn9(controls,'Prethodni događaj',()=>go(i-1),'mIcon9','back');
 const play=btn9(controls,'Pokreni mentorstvo',()=>playing?pause():start(),'mIcon9 mGold9','play');
 const next=btn9(controls,'Sljedeći događaj',()=>go(i+1),'mIcon9','next');
 const progress=el('input','',controls);progress.type='range';progress.min=0;progress.step=1;progress.setAttribute('aria-label','Položaj u mentorstvu');
 const number=el('span','',controls,'mNo9');
 const speed=btn9(controls,'1×',()=>{rate=rate===1?2:rate===2?.5:1;speed.textContent=String(rate).replace('.',',')+'×';},'mRate9');speed.setAttribute('aria-label','Brzina mentorstva');
 const tracks=el('div','',player,'mTracks9');
 const note=el('div','',player,'mInfo9');note.setAttribute('role','status');
 function build(){
   tracks.replaceChildren();progress.max=events.length*1000;
   const block=el('div','',tracks,'mLanes9');block.style.setProperty('--len9',events.length);
   for(const [j,name] of ['Rad','Komentari','Student'].entries()){
     const line=el('div','',block,'mLane9');
     el('span',name,line);
     const cells=el('div','',line,'mCells9');
     cells.style.setProperty('--count9',events.length);
     events.forEach((e,k)=>{
       if(j!==lane(e))return;
       const text=e.kind==='edition'?(source(e).slides.length>1?'Faza '+(e.slide+1):'Izdanje '+ver(e)):({feedback:'Komentar',reply:'Odgovor',revision:'Dorada'})[e.kind]||kind[e.kind];
       const b=btn9(cells,text,()=>go(k),'mEvent9');b.style.gridColumn=String(k+1);
       b.dataset.event=k;b.dataset.step=k+1;b.title=(k+1)+' · '+kind[e.kind];b.setAttribute('aria-label',b.title);
     });
   }
   const head=el('div','',block,'mHead9');head.setAttribute('aria-hidden','true');
 }
 function refresh(){
   const p=Math.min(1,(i+elapsed)/events.length);progress.value=p*events.length*1000;
   tracks.style.setProperty('--fraction9',p);
   number.textContent=(i+1)+' / '+events.length;
   prev.disabled=i<=0;next.disabled=i>=events.length-1;
 }
 function stop(){cancelAnimationFrame(token);token=0;playing=false;prior=null;play.replaceChildren(iconEl('play'));play.setAttribute('aria-label','Pokreni mentorstvo');play.title='Pokreni mentorstvo';}
 function pause(){stop();refresh();}
 function go(k){pause();firstRun=false;elapsed=0;i=Math.max(0,Math.min(events.length-1,k));render();}
 function tick(now){
   if(!dialog.open||!area.isConnected||!top.isConnected||!playing){stop();return;}
   if(prior!==null)elapsed+=Math.max(0,now-prior)*rate/4600;prior=now;
   if(elapsed>=1){if(i===events.length-1){elapsed=1;pause();return;}elapsed=0;i++;render();}
   refresh();token=requestAnimationFrame(tick);
 }
 function start(){
   if(firstRun||elapsed>=1||i===events.length-1&&elapsed===0)go(0);
   firstRun=false;playing=true;prior=null;play.replaceChildren(iconEl('pause'));play.setAttribute('aria-label','Pauziraj mentorstvo');play.title='Pauziraj mentorstvo';token=requestAnimationFrame(tick);
 }
 progress.oninput=()=>{const p=+progress.value/1000;pause();firstRun=false;const k=Math.min(events.length-1,Math.floor(p));elapsed=p-k;if(k!==i){i=k;render();}refresh();};
 filter.onchange=()=>{pause();topic=filter.value;events=Mentor9.filtered(d,topic);build();go(0);};
 let resize=null;
 stopMentor9=()=>{stop();resize?.disconnect();};
 function draw(e,q){
   resize?.disconnect();stage.replaceChildren();
   const change=e.kind==='revision'?e:e.kind==='resolve'&&q?log.slice(0,log.indexOf(e)).reverse().find(p=>p.kind==='revision'&&p.issue===q.id):null;
   const current=preview(change||e),before=change?preview(q):null;
   const layers=el('div','',stage,'mLayers9');
   function layer(s,cls){
     const n=el('div','',layers,'mLayer9 '+cls);
     if(s.png){const img=el('img','',n);img.src=s.png;img.alt=s.label;}
     else el('div',s.text,n,'mArticle9');
     return n;
   }
   const image=layer(current,'mAfter9');
   if(before&&before.png&&current.png){
     const old=layer(before,'mBefore9');
     const handle=el('b','',layers,'mHandle9');handle.replaceChildren(iconEl('split'));
     const wipe=el('input','',layers,'mWipe9');wipe.type='range';wipe.min=0;wipe.max=100;wipe.value=57;wipe.setAttribute('aria-label','Udio prvog izdanja');
     const labels=[el('span','Prije · '+ver(q),layers,'mBadge9 mLeft9'),el('span','Poslije · '+ver(change),layers,'mBadge9 mRight9')];
     function set(){old.style.clipPath='inset(0 '+(100-wipe.value)+'% 0 0)';handle.style.left=wipe.value+'%';}
     wipe.oninput=()=>{pause();set();};set();
     const button=btn9(stage,'Samo dorada',()=>{pause();split=!split;toggle();},'mSwitch9');
     function toggle(){
       [old,handle,wipe,...labels].forEach(n=>n.hidden=!split);
       button.textContent=split?'Samo dorada':'Usporedi izdanja';button.title=button.textContent;button.setAttribute('aria-label',button.textContent);
     }toggle();
   }else if(before){
     layers.classList.add('mPair9');const l=layer(before,'mOld9');layers.prepend(l);
     el('span','Prije',l,'mBadge9 mLeft9');el('span','Poslije',image,'mBadge9 mRight9');
   }else if(q&&q.x!==null&&current.png){
     const pin=el('i','',layers,'mPin9'),img=image.querySelector('img');pin.setAttribute('aria-label','Mjesto komentara');
     function locate(){
       if(!img.naturalWidth)return;const w=layers.clientWidth,h=layers.clientHeight;
       const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
       pin.style.left=w/2+(q.x-.5)*img.naturalWidth*k+'px';pin.style.top=h/2+(q.y-.5)*img.naturalHeight*k+'px';
     }
     img.onload=locate;resize=new ResizeObserver(locate);resize.observe(layers);locate();
   }
   const desc=el('div','',stage,'mLegend9');el('span',current.label,desc);
   if(change)el('span','Izdanje '+ver(q)+'  /  '+ver(change),desc);
   else el('span','Izdanje '+ver(e),desc);
 }
 const say=text=>{toast(text);dialog.append($('toast'));};
 // Prije spremanja: komentar u sadašnjem stanju rada, ili poruka, a upisano ostaje u polju.
 function alive(q){
   if(!example&&Kartice13.refuse(d))return null;
   const now=Mentor9.current(d,q);
   if(!now)say('Komentar je u međuvremenu uklonjen. Kopiraj svoj tekst i ponovno otvori mentorstvo.');
   else if(topic)topic=now.id;
   return now;
 }
 const anchorState=q=>q?Mentor9.state(d,q.id):'';
 function updated(message){
   save();log=d.mentoring;tabs();events=Mentor9.filtered(d,topic);build();go(events.length-1);
   note.textContent=message;
 }
 function render(){
    if(log!==d.mentoring){showMentor9(d,{topic,index:i,example});return;}// rad je u međuvremenu osvježen
    const e=events[i],q=Mentor9.issueFor(d,e),v=source(e),s=preview(e);
    draw(e,q);side.replaceChildren();side.scrollTop=0;
    const time=e.at===null?'Vrijeme nije zabilježeno':new Date(e.at).toLocaleString('hr-HR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    const tag=el('div','',side,'mTag9');el('strong',kind[e.kind],tag);const clock=el('span',time,tag);
    if(e.at!==null)clock.title=new Date(e.at).toLocaleString('hr-HR');
    const headline=({edition:v.slides.length>1?s.label:v.title,feedback:'Komentar na rad',note:'Bilješka uz rad',reply:'Odgovor na komentar',revision:'Prije i poslije',resolve:'Komentar je riješen',reopen:'Ponovna provjera',withdraw:'Uklonjen komentar'})[e.kind];
    el('h3',headline,side);
    if(q){
       const quote=el('div','',side,'mQuote9');
       el('small',q.kind==='note'?'Bilješka uz fazu':'Komentar uz fazu',quote);
       el('p',q.text,quote);
    }
    const body=e.kind==='edition'?s.text:e.text&&e!==q?e.text:e.kind==='revision'?s.text:'';
    if(body)el('p',body,side,'mBody9');
    if(e.kind==='edition'&&v.slides.length>1)el('small','Izdanje '+ver(e)+' · Faza '+(e.slide+1)+' od '+v.slides.length,side);
    const actions=el('div','',side,'mActions9');
    if(q&&anchorState(q)!=='withdraw'){
      const retake=e.kind==='revision'&&Revise10.find(d,q,e.edition);
      if(retake)btn9(actions,'Reproduciraj doradu',()=>{pause();openRetake10(d,q,example,retake);},'mGold9','play');
      btn9(actions,Revise10.find(d,q)?'Nastavi doradu':'Doradi fazu',()=>{pause();openRetake10(d,q,example);},retake?'':'mGold9','pen');
      btn9(actions,'Odgovori',()=>{pause();answer(q);},'');
      btn9(actions,'Poveži doradu',()=>{pause();linkRevision(q);},'');
      btn9(actions,anchorState(q)==='resolve'?'Ponovno otvori':'Označi riješenim',()=>{pause();const now=alive(q);if(!now)return;Mentor9.toggle(d,now.id);updated('Stanje komentara je promijenjeno.');},'mSoft9');
    }
    if(q&&anchorState(q)!=='withdraw')btn9(actions,'Sažetak za mentora',()=>{pause();reviewMentor9(d,q,example);},'mSoft9');
    btn9(actions,'Prikaži izdanje',()=>{pause();present8(v,d,false,example);},'mSoft9');
    if(!q)btn9(actions,'Novo izdanje',()=>{pause();compose8(d,v,example);},'mGold9');
    note.textContent=example?'Primjer s izmišljenim komentarom. Spremi primjer za nastavak rada.':'Vrijeme označava lokalnu radnju ili uvoz komentara. Prikaz mentorstva je privatan.';
    let current;
    for(const n of tracks.querySelectorAll('[data-event]')){
       const yes=Number(n.dataset.event)===i;n.setAttribute('aria-pressed',String(yes));if(yes)current=n;
    }
    if(current){
       const r=current.getBoundingClientRect(),a=tracks.getBoundingClientRect();if(r.right>a.right-4||r.left<a.left+80)tracks.scrollLeft+=r.left-a.left-tracks.clientWidth/2+r.width/2;
    }
    refresh();
 }
 function form(title,q){
   side.replaceChildren();side.scrollTop=0;el('h3',title,side);el('p',q.text,side,'mQuote9');
   const wrap=el('div','',side,'mForm9');
   const buttons=el('div','',side,'mActions9');
   btn9(buttons,'Odustani',render,'mSoft9');
   return [wrap,buttons];
 }
 function answer(q){
   if(Kartice13.refuse(d))return;
   const [wrap,buttons]=form('Odgovor',q);
   const input=el('textarea','',wrap);input.maxLength=2200;input.setAttribute('aria-label','Odgovor na komentar');input.placeholder='Kako ćeš doraditi rad?';
   const submit=btn9(buttons,'Spremi odgovor',()=>{const now=input.value.trim()&&alive(q);if(!now)return;Mentor9.reply(d,now.id,input.value);updated('Odgovor je u privatnoj povijesti.');},'mGold9');
   submit.disabled=true;input.oninput=()=>submit.disabled=!input.value.trim();input.focus();
 }
 function linkRevision(q){
   if(Kartice13.refuse(d))return;
   const [wrap,buttons]=form('Poveži doradu',q);
   const choices=[];
   for(const v of d.editions.slice(ver(q)))for(const [n,s] of v.slides.entries()){
      if(!log.some(e=>e.kind==='revision'&&e.issue===q.id&&e.edition===v.id&&e.slide===n))choices.push({v,n,s});
   }
   btn9(wrap,'Izradi novo izdanje',()=>compose8(d,source(q),example,q),'mSoft9','plus');
   if(!choices.length){el('small','Nema nepovezanih faza u novijim izdanjima. Izradi novo izdanje i odaberi izmijenjenu fazu. Ako želiš prvo izmijeniti skicu, vrati se u rad.',wrap);return;}
   const select=el('select','',wrap);select.setAttribute('aria-label','Dorađena faza');
   for(const c of choices)el('option','Izdanje '+(d.editions.indexOf(c.v)+1)+' · '+c.s.label,select);
   const label=el('textarea','',wrap);label.maxLength=2200;label.setAttribute('aria-label','Opis dorade');label.placeholder='Što si promijenio?';
   const test=()=>{const c=choices[select.selectedIndex];draw({edition:c.v.id,slide:c.n,kind:'revision'},q);};select.onchange=test;test();
   btn9(buttons,'Spremi poveznicu',()=>{
     const c=choices[select.selectedIndex],now=alive(q);if(!now)return;
     try{Mentor9.link(d,now.id,Mentor9.lookup(d,c.v.id),c.n,label.value);}
     catch(e){say(e.message==='duplicate'?'Ta je dorada već povezana s komentarom.':'Odabranog izdanja više nema u radu. Kopiraj svoj tekst i odaberi drugo.');return;}
     updated('Dorada je povezana s komentarom.');
   },'mGold9');
 }
 build();render();
}
function reviewMentor9(d,q,example){
 const area=modal('Sažetak za mentora','defense');
 el('p','Označi što želiš pokazati. Izvoz uključuje samo odabrane prikaze i tekst. Vrijeme radnji i ostali komentari ostaju u privatnoj bilješci.');
 const list=el('div','',area,'mChecklist9'),chosen=[];
 for(const e of Mentor9.filtered(d,q.id)){
   const s=Mentor9.lookup(d,e.edition).slides[e.slide];
   const label=({edition:'Izvorna faza',feedback:'Komentar',note:'Bilješka',reply:'Odgovor',revision:'Dorada'})[e.kind];
   if(!label)continue;
   const frame=['edition','revision'].includes(e.kind);
   const item={label,text:frame?[s.text,e.text].filter(Boolean).join('\n\n').slice(0,20000):e.text,png:frame?s.png:''};
   const row=el('label','',list);const box=el('input','',row);box.type='checkbox';
   const col=el('div','',row);el('strong',label,col);if(item.png){const img=el('img','',col);img.src=item.png;img.alt=label;}
   el('p',item.text,col);chosen.push({box,item});box.onchange=sync;
 }
 const status=el('small','',area);
 const preview=btn('Pregled prije izvoza',()=>{
   const selected=chosen.filter(a=>a.box.checked).map(a=>a.item);
   if(!selected.length||selected.length>80)return;
   const pub=Defense8.clean({id:crypto.randomUUID?.()||'s-'+Date.now(),title:'Sažetak dorade',slides:selected});
   const box=modal('Sažetak dorade','show8'),host=el('div','',box,'screen8');
   stopDefense8=viewDefense(host,pub,{help:'Pregled odabranih faza. Izvezi datoteku ako želiš podijeliti prikaz.',readOnly:true,
      close:()=>reviewMentor9(d,q,example),
      download:()=>download(new Blob([Defense8.html(pub,viewDefense,true)],{type:'text/html;charset=utf-8'}),'Sazetak-dorade.html')});
 });
 function sync(){const n=chosen.filter(a=>a.box.checked).length;preview.disabled=!n||n>80;status.textContent=n>80?'Odaberi do 80 faza.':'Odabrano · '+n;}
 sync();btn('Natrag na mentorstvo',()=>showMentor9(d,{topic:q.id,example}),'minor');
}
