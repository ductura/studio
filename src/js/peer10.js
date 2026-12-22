'use strict';
// Manual, device-to-device signalling. No discovery, relay, or background sync.
const Peer10=(()=>{
 const limit=48000000,chunk=12288,label='ductura-copy-10';
 const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
 function signal(raw,type){
   if(typeof raw!=='string'||raw.length>64000)throw Error('pair');
   const p=JSON.parse(raw);
   if(p?.app!==label||p.type!==type||typeof p.sdp!=='string')throw Error('pair');
   const rows=p.sdp.split(/\r?\n/),media=rows.filter(s=>s.startsWith('m='));
   if(media.length!==1||!media[0].startsWith('m=application ')||!rows.some(r=>r.startsWith('a=candidate:'))||
      rows.some(r=>r.startsWith('a=candidate:')&&!/ typ host( |$)/.test(r)))throw Error('pair');
   return {type,sdp:p.sdp};
 }
 function pack(s){const txt=JSON.stringify({app:label,type:s.type,sdp:s.sdp});signal(txt,s.type);return txt;}
 async function code(a,b){
   const parts=[a,b].map(x=>{
     const lines=x.sdp.split(/\r?\n/).filter(r=>r.startsWith('a=fingerprint:sha-256 '));
     if(lines.length!==1||!/^a=fingerprint:sha-256 ([0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(lines[0]))throw Error('fingerprint');
     return lines[0].toLowerCase();
   }).sort();
   const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(parts.join('|')));
   return String(new DataView(raw).getUint32(0)%100000000).padStart(8,'0').replace(/^(....)/,'$1 ');
 }
 function receive(size,hash){
   if(!Number.isInteger(size)||size<=0||size>limit||!hex(hash))throw Error('size');
   let bytes=null,n=0;
   return {
     size,hash,
     accept(){if(bytes)throw Error('duplicate');bytes=new Uint8Array(size);},
     add(data){
       if(!bytes||!(data instanceof ArrayBuffer)||data.byteLength!==Math.min(chunk,size-n)||!data.byteLength)throw Error('chunk');
       bytes.set(new Uint8Array(data),n);n+=data.byteLength;return n;
     },
     async finish(){
       if(!bytes||n!==size)throw Error('size');
       const file=new Blob([bytes],{type:'application/json'});bytes=null;
       if(await fingerprint7(file)!==hash)throw Error('hash');
       const item=JSON.parse(await file.text());
       if(item?.format!=='ductura-note-3'||!item.data||!hex(item.sha256)||!item.proof)throw Error('format');
       return file;
     }
   };
 }
 // Use bounded buffering. A closed channel must never finish a pending send.
 async function send(ch,file,active,progress){
   if(!file.size||file.size>limit)throw Error('size');
   const open=()=>active()&&ch.readyState==='open';
   for(let i=0;i<file.size;i+=chunk){
     while(open()&&ch.bufferedAmount>262144)await new Promise(r=>setTimeout(r,24));
     if(!open())throw Error('closed');
     const data=await file.slice(i,i+chunk).arrayBuffer();
     if(!open())throw Error('closed');
     ch.send(data);progress(i+data.byteLength);
   }
 }
 return {signal,pack,code,receive,send,chunk,limit,label};
})();
if(typeof module!=='undefined')module.exports=Peer10;

let directSession10=null;
function peer10(){
 if(directSession10){directSession10.show();return;}
 const d=chooseWork7();
 let root,pc,ch,role='',stage='choose',timer,iceTimer,offer='',answer='',key='',ended=false;
 let own=false,other=false,detached=false,observer,blob=null,incoming=null,progress=null;
 let copied=0,selection='',pairText='',last='',canRepeat=true;
 const fallback='Za prijenos datotekom otvori Moji uređaji. Izradi šifriranu kopiju i prenesi je uz zaseban kod.';
 const supported=!!(globalThis.isSecureContext&&globalThis.crypto?.subtle&&globalThis.RTCPeerConnection);
 const visible=()=>root?.isConnected&&dialog.open;
 const control=(op,args={})=>{if(!ch||ch.readyState!=='open')throw Error('closed');ch.send(JSON.stringify({op,...args}));};
 const later=(ms=300000)=>{clearTimeout(timer);timer=setTimeout(()=>fail('Veza je istekla. Za novi prijenos ponovno poveži uređaje.'),ms);};
 function end(){
   if(ended)return;
   ended=true;directSession10=null;clearTimeout(timer);clearTimeout(iceTimer);
   observer?.disconnect();window.removeEventListener('pagehide',end);
   try{ch?.close();pc?.close();}catch{}
   blob=null;incoming=null;offer=answer=pairText=key='';
 }
 function fail(message){
   if(ended)return;
   const file=stage==='ready'?blob:null;
   end();if(!visible())return;
   root.replaceChildren();
   el('strong',file?'Kopija je primljena. Veza je zatvorena.':message,root);
   if(file)btn('Pregledaj prije uvoza',()=>inspectCopy8(file),'primary',root);
   el('p',fallback,root);btn('Moji uređaji',deviceMenu,'minor',root);
   if(supported)btn('Pokušaj ponovno',peer10,'minor',root);
 }
 function error(e){
   if(stage==='making')fail(e?.message==='pair'?'Ponuda ne sadrži podržanu lokalnu vezu.':'U ovom pregledniku nije uspjela priprema izravne veze.');
   else fail('Povezivanje ili prijenos nije uspio. Provjeri mrežu i kodove obaju uređaja.');
 }
 // Only an explicit keep-alive choice lets this session outlive its panel.
 function show(){
   if(ended)return;
   observer?.disconnect();detached=false;
   root=el('div','',modal('Izravna veza','peer10'),'peerBox10');
   observer=new MutationObserver(()=>{if(!visible()&&!detached)end();});
   observer.observe(dialog,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});
   render();
 }
 function leave(keep,go){if(!keep)end();else{observer.disconnect();detached=true;later();}go();}
 function label(text){return el('small',text,root);}
 function output(text,title){
   el('strong',title,root);
   const area=el('textarea','',root);area.setAttribute('aria-label',title);area.readOnly=true;area.value=text;
   area.onclick=()=>area.select();
   const b=btn('Kopiraj kod',async()=>{
     try{await navigator.clipboard.writeText(text);b.textContent='Kopirano';}
     catch{area.focus();area.select();b.textContent='Kopiraj označeni tekst ručno';}
   },'minor',root);
 }
 function input(title,go){
   const area=el('textarea','',root);area.placeholder=title;area.setAttribute('aria-label',title);area.maxLength=64000;area.spellcheck=false;area.autocapitalize='off';area.value=pairText;
   const info=label('');
   const next=btn(role==='send'?'Poveži uređaje':'Izradi odgovor',()=>{
     let p;
     try{p=Peer10.signal(area.value.trim(),role==='send'?'answer':'offer');}
     catch{info.textContent='Zalijepi cijeli kod s drugog uređaja. Provjeri redoslijed ponude i odgovora.';return;}
     pairText='';next.disabled=true;go(p).catch(error);
   },'primary',root);
   next.disabled=!area.value.trim();area.oninput=()=>{pairText=area.value;next.disabled=!pairText.trim();};
 }
 function render(){
   if(ended||detached||!visible())return;
   root.replaceChildren();progress=null;
   if(stage==='choose'){
     if(!supported){fail('Preglednik ne podržava izravni prijenos. Pokušaj u sigurnom kontekstu na privatnoj stranici Studija.');return;}
     el('p','Otvori Studio na oba svoja uređaja na istoj privatnoj mreži. Odaberi slanje na jednom i primanje na drugom.',root);
     el('strong','Otvoren rad · '+d.name,root);Pro10.tell(d,root);Board.tell(d,root);
     const start=btn('Pošalji s ovog uređaja',()=>startPair('send').catch(error),'primary',root);
     start.disabled=!(d.body||d.strokes?.length||d.board?.length||d.editions?.length||d.links?.length||d.edits?.length);
     if(start.disabled)label('Za slanje prvo otvori svoj rad.');
     btn('Primi na ovom uređaju',()=>startPair('receive').catch(error),'minor',root);
     label('WebRTC bez posredničkog poslužitelja. Kodovi sadrže podatke o mrežnoj vezi. Razmijeni ih privatno samo između svojih uređaja.');
     label('Prenosi se cijela privatna kopija, uključujući obrisani tekst, skice i komentare. Za nastavnika koristi Obranu.');
     label(fallback);
   }else if(stage==='offer'){
     label('Na drugom uređaju odaberi Primi i zalijepi ponudu. Ovdje zatim unesi odgovor s tog uređaja.');
     output(offer,'1. Ponuda');input('2. Zalijepi odgovor',async p=>{
       stage='waiting';render();await pc.setRemoteDescription(p);later(42000);
     });
   }else if(stage==='paste'){
     input('Zalijepi ponudu s prvog uređaja',async p=>{
       stage='making';render();await pc.setRemoteDescription(p);await gather(await pc.createAnswer());
     });
   }else if(stage==='answer'){
     label('Vrati ovaj odgovor u polje na prvom uređaju. Ostavi oba prozora otvorena.');
     output(answer,'2. Odgovor');
   }else if(stage==='confirm'){
     el('strong','Usporedi broj na oba uređaja',root);
     el('output',key,root,'peerCode10');
     label('Potvrdi samo ako vidiš isti broj na drugom uređaju. Ako se brojevi razlikuju, prekini vezu.');
     if(!own)btn('Brojevi se podudaraju',()=>{try{control('yes');own=true;paired();}catch{error();}},'primary',root);
     else label('Čekam tvoju potvrdu na drugom uređaju.');
   }else if(stage==='idle'){
     el('strong',copied?'Povezano · potvrđena kopija '+copied:'Povezano · '+key,root);
     if(role==='send'){
       if(copied)label('Drugi uređaj je primio kopiju. Uvoz se potvrđuje zasebno.');
       el('p','Šalješ cijelu privatnu povijest rada „'+d.name+'”, uključujući uklonjene dijelove.',root);Pro10.tell(d,root);Board.tell(d,root);
       const b=btn(copied?'Ponudi sljedeću verziju':'Ponudi trenutnu verziju',()=>propose().catch(error),'primary',root);
       if(doc!==d||d.trashed){b.disabled=true;label('Otvoren je drugi rad. Prekini vezu i ponovno poveži željeni rad.');}
       if(!canRepeat){b.disabled=true;label('Za novo slanje na drugom uređaju označi zadržavanje veze i otvori pregled.');}
       if(copied)btn('Nastavi rad uz vezu',()=>leave(true,close),'minor',root);
     }else label('Čekam da na prvom uređaju ponudiš verziju.');
     if(copied)label('Za sljedeću verziju ponovno otvori Izravnu vezu na oba uređaja. Veza se zatvara nakon pet minuta neaktivnosti. Slanje je uvijek ručno.');
   }else if(stage==='request'){
     el('strong','Ponuđena je privatna kopija · '+Math.ceil(incoming.size/1000)+' kB',root);
     label('Primit ćeš i obrisane dijelove, radne verzije i privatne komentare. Nakon prijenosa odlučuješ o uvozu.');
     btn('Prihvati prijenos',()=>{try{incoming.accept();stage='receiving';render();later();control('accept');}catch{error();}},'primary',root);
   }else if(stage==='ready'){
     el('strong','Kopija je stigla · '+Math.ceil(blob.size/1000)+' kB',root);
     label('Otisak prijenosa se podudara. U pregledu provjeri sadržaj i lokalne varijante. Postojeći rad ostaje sačuvan.');
     const l=el('label','',root),keep=el('input','',l);keep.type='checkbox';
     l.append(document.createTextNode('Zadrži vezu još 5 min za sljedeću verziju'));
     btn('Pregledaj prije uvoza',()=>{
       const file=blob;blob=null;stage='idle';
       if(keep.checked)try{control('ready');}catch{keep.checked=false;}
       leave(keep.checked,()=>inspectCopy8(file));
     },'primary',root);
     label('Ako zadržiš vezu, za novi prijenos ponovno otvori Izravnu vezu. Svaka kopija traži zasebnu potvrdu.');
   }else{
     const status=el('strong',({making:'Pripremam vezu…',waiting:'Čekam izravnu vezu…',sealing:'Pripremam kopiju…',offered:'Čekam prihvat na drugom uređaju…',sending:'Šaljem kopiju…',receiving:'Primam kopiju…',checking:'Provjeravam otisak…',ack:'Čekam potvrdu primitka…'})[stage],root);
     status.setAttribute('role','status');
     if(stage==='sending'||stage==='receiving'){progress=el('progress','',root);progress.value=0;progress.max=blob?.size||incoming.size;}
   }
   btn(stage==='choose'?'Natrag na uređaje':'Prekini i zatvori vezu',()=>leave(false,deviceMenu),'minor',root);
 }
 function paired(){if(own&&other)stage='idle';render();}
 async function propose(){
   if(stage!=='idle'||!canRepeat||role!=='send'||doc!==d||d.trashed)return;
   stage='sealing';render();later();
   const file=await sealedNote(d);
   if(ended)return;
   if(file.size>Peer10.limit){fail('Kopija je veća od 48 MB. Smanji rad prije prijenosa.');return;}
   const hash=await fingerprint7(file);if(ended)return;
   if(hash===last){stage='idle';render();label('Ova je verzija već prenesena.');return;}
   blob=file;selection=hash;stage='offered';render();control('offer',{size:file.size,hash});
 }
 async function message(data){
   if(ended)return;
   if(stage==='receiving'&&data instanceof ArrayBuffer){
     const n=incoming.add(data);if(progress)progress.value=n;return;
   }
   if(typeof data!=='string'||data.length>500)throw Error('header');
   const m=JSON.parse(data);
   if(m.op==='yes'&&['waiting','confirm','answer','making','offer'].includes(stage)&&!other){other=true;paired();return;}
   if(!own||!other)throw Error('consent');
   later();
   if(role==='send'){
     if(stage==='idle'&&m.op==='ready'&&!canRepeat){canRepeat=true;render();return;}
     if(stage==='offered'&&m.op==='accept'){
       stage='sending';render();
       await Peer10.send(ch,blob,()=>!ended&&visible()&&stage==='sending',n=>{if(progress)progress.value=n;});
       if(ended)return;
       blob=null;stage='ack';render();control('end');return;
     }
     if(stage==='ack'&&m.op==='receipt'&&m.hash===selection){
       copied++;last=selection;canRepeat=false;stage='idle';render();return;
     }
   }else{
     if(stage==='idle'&&m.op==='offer'){
       incoming=Peer10.receive(m.size,m.hash);stage='request';render();return;
     }
     if(stage==='receiving'&&m.op==='end'){
       stage='checking';render();const file=await incoming.finish();if(ended)return;
       blob=file;stage='ready';copied++;control('receipt',{hash:incoming.hash});incoming=null;render();return;
     }
   }
   throw Error('sequence');
 }
 function connect(channel){
   if(ch||channel.label!==Peer10.label||!channel.ordered){channel.close();error();return;}
   ch=channel;ch.binaryType='arraybuffer';
   ch.onclose=()=>fail('Drugi je uređaj zatvorio vezu.');ch.onerror=error;
   ch.onmessage=e=>message(e.data).catch(error);
   let init=false;
   const opened=async()=>{
     if(init||ended)return;init=true;later();
     key=await Peer10.code(pc.localDescription,pc.remoteDescription);
     if(ended)return;
     stage='confirm';render();
   };
   ch.onopen=()=>opened().catch(error);
   if(ch.readyState==='open')ch.onopen();
 }
 async function gather(description){
   await pc.setLocalDescription(description);if(ended)return;
   if(pc.iceGatheringState!=='complete'){
     await new Promise(resolve=>{
       const done=()=>{clearTimeout(iceTimer);pc.onicegatheringstatechange=null;resolve();};
       pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done();};
       iceTimer=setTimeout(done,6000);
     });
   }
   if(ended||stage!=='making')return;
   if(!pc.localDescription?.sdp?.split(/\r?\n/).some(r=>r.startsWith('a=candidate:'))){
     fail('Preglednik nije ponudio lokalnu vezu na ovoj mreži. Otvori prijenos datotekom za nastavak.');return;
   }
   const text=Peer10.pack(pc.localDescription);
   if(role==='send'){offer=text;stage='offer';}else{answer=text;stage='answer';}
   render();
 }
 async function startPair(value){
   role=value;stage=value==='send'?'making':'paste';later();render();
   pc=new RTCPeerConnection({iceServers:[]});
   pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')error();};
   if(role==='send'){connect(pc.createDataChannel(Peer10.label,{ordered:true}));await gather(await pc.createOffer());}
   else pc.ondatachannel=e=>connect(e.channel);
 }
 directSession10={show};window.addEventListener('pagehide',end);show();
}
