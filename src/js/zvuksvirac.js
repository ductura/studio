'use strict';
// Zvuk uz bilješke (P-089): reprodukcija snimke od više dijelova kao jedne cjeline. Položaj je zbroj trajanja ranijih dijelova i
// mjesta u tekućem. Svaki se dio pri učitavanju dovršava (ZvukKontejner), pa ima trajanje i skok radi bez obzira na snimač.
const ZvukSvirac=(()=>{
 // 8 ms tišine: iOS dopušta play() samo iz dodira, a zvuk se prvo čita iz baze. Element pokrenut u dodiru smije svirati i poslije.
 const SILENCE='data:audio/wav;base64,UklGRmQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
 const once=(node,names,ms)=>new Promise(resolve=>{
   const done=e=>{clearTimeout(t);for(const n of names)node.removeEventListener(n,done);resolve(e?.type||'');};
   const t=setTimeout(done,ms);for(const n of names)node.addEventListener(n,done);
 });
 // Trajanje bez zaglavlja (oblik koji Kontejner ne poznaje): skok daleko iza kraja prisili preglednik da pročita cijelu datoteku.
 async function measure(audio){
   if(Number.isFinite(audio.duration))return true;
   audio.currentTime=1e7;await once(audio,['durationchange','ended','error'],5000);
   return Number.isFinite(audio.duration);
 }
 function create(rec,onchange){
   const parts=rec.parts.filter(p=>p.bytes),len=parts.map(p=>p.end-p.start),known=parts.map(()=>false);
   const audio=new Audio(),urls=new Map();
   let at=0,pos=0,want=false,turn=0,rate=1,error='',alive=true,unlocked=false;
   audio.preload='auto';
   const offset=i=>len.slice(0,i).reduce((a,b)=>a+b,0),total=()=>offset(len.length);
   const emit=()=>{if(alive)onchange?.();};
   const position=()=>offset(at)+pos;
   function place(ms){
     let i=0,t=Math.max(0,Math.min(ms,total()));
     while(i<len.length-1&&t>=len[i])t-=len[i++];
     return [i,t];
   }
   async function url(i){
     if(!urls.has(i))urls.set(i,(async()=>{
       const f=ZvukKontejner.dovrsi(await ZvukSpremnik.bytes(rec.id,parts[i].n));
       if(!f.bytes.length)throw Error('empty');
       if(f.ms!==null){len[i]=f.ms;known[i]=true;}
       return URL.createObjectURL(new Blob([f.bytes],{type:f.mime||parts[i].mime.split(';')[0]}));
     })().catch(e=>{urls.delete(i);throw e;}));
     return urls.get(i);
   }
   async function go(i,t){
     const my=++turn;at=i;pos=t;error='';emit();
     try{
       const src=await url(i);
       if(my!==turn||!alive)return;
       if(audio.src!==src){
         audio.src=src;audio.load();
         const got=await once(audio,['loadedmetadata','error'],15000);
         if(my!==turn||!alive)return;
         if(got!=='loadedmetadata')throw Error('decode');
         if(!known[i]&&await measure(audio)){len[i]=audio.duration*1000;known[i]=true;}
         if(my!==turn||!alive)return;
       }
       pos=Math.min(t,len[i]);
       if(Math.abs(audio.currentTime-pos/1000)>.05){
         audio.currentTime=pos/1000;await once(audio,['seeked','error'],8000);
         if(my!==turn||!alive)return;
         // Skok koji nije stigao gdje treba ne smije svirati: bilješka bi pokazala na krivi trenutak.
         if(Math.abs(audio.currentTime-pos/1000)>.6)throw Error('seek');
       }
       audio.playbackRate=audio.defaultPlaybackRate=rate;
       if(want)await audio.play();
     }catch(e){
       if(my!==turn||!alive||e.name==='AbortError')return;
       want=false;error=e.name==='NotAllowedError'?'gesture':e.message==='seek'?'seek':'decode';
     }
     emit();
   }
   audio.ontimeupdate=()=>{if(audio.src.startsWith('blob:')&&!audio.seeking&&audio.readyState>1&&want){pos=audio.currentTime*1000;if(len[at]-pos<15000&&at<len.length-1)url(at+1).catch(()=>{});emit();}};
   audio.onended=()=>{
     if(!want||!audio.src.startsWith('blob:'))return;
     if(at<len.length-1)go(at+1,0);else{want=false;pos=len[at];emit();}
   };
   audio.onpause=()=>{if(want&&!audio.ended&&audio.src.startsWith('blob:')&&!audio.seeking&&audio.readyState>2){want=false;emit();}};// npr. dolazni poziv
   function unlock(){
     want=true;
     if(!unlocked){unlocked=true;audio.src=SILENCE;audio.play().catch(()=>{});}
   }
   function play(){unlock();const p=position();const [i,t]=place(p>=total()-200?0:p);go(i,t);}
   function pause(){want=false;turn++;audio.pause();emit();}
   return {
     play,pause,parts,
     seek(ms){const [i,t]=place(ms);return go(i,t);},
     // Mjesto u određenom dijelu (veza s bilješkom), nezavisno od procjene trajanja ostalih dijelova.
     // Zove se iz dodira, pa odmah i svira.
     playPart(i,t){unlock();return go(i,Math.max(0,t));},
     prepare(i){return url(i).then(()=>({ms:len[i],known:known[i]}));},
     rate(v){rate=v;audio.playbackRate=audio.defaultPlaybackRate=v;emit();},
     offset,
     get state(){return {playing:want,position:position(),total:total(),part:at,time:pos,rate,error};},
     destroy(){alive=false;turn++;want=false;audio.pause();audio.removeAttribute('src');audio.load();for(const u of urls.values())u.then(x=>URL.revokeObjectURL(x),()=>{});urls.clear();}
   };
 }
 return {create};
})();
