'use strict';
// Zvuk uz bilješke (P-089): dovršavanje snimljene datoteke. MediaRecorder piše u komadima pa u zaglavlju nema trajanja: preglednik
// tada javlja duration = Infinity, a skok u snimci na dijelu preglednika ne radi. Trajanje se zato čita iz samih zapisa zvuka:
//   MP4 (Safari): fragmenti (moof) slažu se u običan MP4 s tablicom uzoraka (moov ispred podataka). Zvuk se ne prekodira.
//   WebM (Chrome, Firefox): u Info se upisuje Duration, a na početak dolazi kazalo (Cues) za brz skok.
// Ulaz smije biti prekinut na bilo kojem bajtu (pad preglednika): nepotpuni zadnji zapis se izostavlja.
// dovrsi(bytes) -> {bytes, ms, mime}; ms je null ako se trajanje ne može pouzdano pročitati (bytes je tada izvornik).
const ZvukKontejner=(()=>{
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 const join=parts=>{let n=0;for(const p of parts)n+=p.length;const out=new Uint8Array(n);n=0;for(const p of parts){out.set(p,n);n+=p.length;}return out;};
 const ascii=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
 const u32=(...v)=>{const b=new Uint8Array(v.length*4),d=view(b);v.forEach((x,i)=>d.setUint32(i*4,x));return b;};

 // ----- MP4 -----
 const box=(type,...body)=>{const b=join(body);return join([u32(b.length+8),ascii(type),b]);};
 const full=(type,...body)=>box(type,u32(0),...body);
 function boxes(b,from,to){
   const d=view(b),out=[];let p=from;
   while(p+8<=to){
     let size=d.getUint32(p),head=8;
     const type=String.fromCharCode(b[p+4],b[p+5],b[p+6],b[p+7]);
     if(size===1){if(p+16>to)break;size=d.getUint32(p+8)*2**32+d.getUint32(p+12);head=16;}
     else if(size===0)size=to-p;
     if(size<head)break;
     out.push({type,start:p,body:p+head,end:p+size,whole:p+size<=to});p+=size;
   }
   return out;
 }
 const find=(b,parent,...path)=>path.reduce((x,t)=>x&&boxes(b,x.body,x.end).find(y=>y.type===t),parent);
 const timescale=(b,x)=>view(b).getUint32(x.body+(b[x.body]?20:12));
 // Zaglavlje s novim trajanjem, uvijek u 32-bitnom obliku (Chrome piše 64-bitni). between: bajtova između vremena izmjene i trajanja.
 function patched(b,x,between,value){
   if(!b[x.body]){const c=b.slice(x.start,x.end);view(c).setUint32(x.body-x.start+12+between,value);return c;}
   return box(x.type,b.subarray(x.body,x.body+4).map((v,i)=>i?v:0),b.subarray(x.body+8,x.body+12),b.subarray(x.body+16,x.body+20),b.subarray(x.body+20,x.body+20+between),u32(value),b.subarray(x.body+28+between,x.end));
 }
 function mp4(b){
   const d=view(b),top=boxes(b,0,b.length),moov=top.find(x=>x.type==='moov'&&x.whole);
   const trak=find(b,moov,'trak'),mdhd=find(b,trak,'mdia','mdhd'),stbl=find(b,trak,'mdia','minf','stbl'),stsd=find(b,stbl,'stsd');
   if(!stsd||boxes(b,moov.body,moov.end).filter(x=>x.type==='trak').length!==1)return null;
   const scale=timescale(b,mdhd),moofs=top.filter(x=>x.type==='moof'&&x.whole);
   if(!scale)return null;
   if(!moofs.length){
     const n=find(b,stbl,'stsz');
     return n&&d.getUint32(n.body+8)&&!b[mdhd.body]?{bytes:b,ms:d.getUint32(mdhd.body+16)/scale*1000}:null;
   }
   const trex=find(b,moov,'mvex','trex'),samples=[];
   let time=0;// ukupno trajanje dosadašnjih uzoraka, u jedinicama zapisa
   scan:for(const moof of moofs)for(const traf of boxes(b,moof.body,moof.end)){
     if(traf.type!=='traf')continue;
     const parts=boxes(b,traf.body,traf.end),tfhd=parts.find(x=>x.type==='tfhd'),tfdt=parts.find(x=>x.type==='tfdt');
     const f=d.getUint32(tfhd.body)&0xffffff;let p=tfhd.body+8,base=moof.start;
     let dur=trex?d.getUint32(trex.body+12):0,size=trex?d.getUint32(trex.body+16):0;
     if(f&1){base=d.getUint32(p)*2**32+d.getUint32(p+4);p+=8;}
     if(f&2)p+=4;
     if(f&8){dur=d.getUint32(p);p+=4;}
     if(f&16)size=d.getUint32(p);
     if(tfdt){
       // Praznina između fragmenata produljuje prethodni uzorak, pa trenuci iza nje ostaju na svom mjestu.
       const at=b[tfdt.body]?d.getUint32(tfdt.body+4)*2**32+d.getUint32(tfdt.body+8):d.getUint32(tfdt.body+4);
       if(at>time&&samples.length){samples.at(-1).dur+=at-time;time=at;}
     }
     let data=base;
     for(const run of parts){
       if(run.type!=='trun')continue;
       const g=d.getUint32(run.body)&0xffffff,n=d.getUint32(run.body+4);let q=run.body+8;
       if(g&1){data=base+d.getInt32(q);q+=4;}
       if(g&4)q+=4;
       for(let i=0;i<n;i++){
         let sd=dur,sz=size;
         if(g&0x100){sd=d.getUint32(q);q+=4;}
         if(g&0x200){sz=d.getUint32(q);q+=4;}
         if(g&0x400)q+=4;
         if(g&0x800)q+=4;
         if(data+sz>b.length)break scan;
         samples.push({dur:sd,size:sz,at:data});data+=sz;time+=sd;
       }
     }
   }
   if(!samples.length||!time)return null;
   const rows=[];
   for(const s of samples){if(rows.at(-1)?.[1]===s.dur)rows.at(-1)[0]++;else rows.push([1,s.dur]);}
   const mvhd=find(b,moov,'mvhd'),tkhd=find(b,trak,'tkhd'),mdia=find(b,trak,'mdia'),minf=find(b,mdia,'minf');
   if(time>=2**32)return null;
   const movie=Math.round(time/scale*timescale(b,mvhd));
   const rest=(x,skip)=>boxes(b,x.body,x.end).filter(y=>!skip.includes(y.type)).map(y=>b.subarray(y.start,y.end));
   const head=offset=>join([box('ftyp',ascii('M4A '),u32(0),ascii('M4A isommp42')),box('moov',patched(b,mvhd,4,movie),box('trak',patched(b,tkhd,8,movie),
     box('mdia',patched(b,mdhd,4,time),...rest(mdia,['mdhd','minf']),box('minf',...rest(minf,['stbl']),box('stbl',b.subarray(stsd.start,stsd.end),
       full('stts',u32(rows.length),u32(...rows.flat())),full('stsc',u32(1,1,samples.length,1)),
       full('stsz',u32(0,samples.length),u32(...samples.map(s=>s.size))),full('stco',u32(1,offset)))))))]);
   const h=head(0),sound=samples.reduce((n,s)=>n+s.size,0);
   return {bytes:join([head(h.length+8),u32(sound+8),ascii('mdat'),...samples.map(s=>b.subarray(s.at,s.at+s.size))]),ms:time/scale*1000};
 }

 // ----- WebM -----
 const SEGMENT=0x18538067,INFO=0x1549a966,SCALE=0x2ad7b1,DURATION=0x4489,CLUSTER=0x1f43b675,TIME=0xe7,SIMPLE=0xa3,GROUP=0xa0,BLOCK=0xa1,CUES=0x1c53bb6b,SEEKHEAD=0x114d9b74,TRACKS=0x1654ae6b;
 const vint=(b,p,keep)=>{// {n: duljina, v: vrijednost, open: nepoznata veličina}
   const first=b[p];let n=1;while(n<=8&&!(first&(256>>n)))n++;
   if(n>8||p+n>b.length)return null;
   let v=keep?first:first&((256>>n)-1),open=v===(256>>n)-1;
   for(let i=1;i<n;i++){v=v*256+b[p+i];if(b[p+i]!==255)open=false;}
   return {n,v,open};
 };
 const uint=(b,p,n)=>{let v=0;for(let i=0;i<n;i++)v=v*256+b[p+i];return v;};
 const idBytes=id=>{const o=[];for(let v=id;v;v=Math.floor(v/256))o.unshift(v%256);return Uint8Array.from(o);};
 const element=(id,...body)=>{const b=join(body),size=u32(b.length);size[0]|=0x10;return join([idBytes(id),size,b]);};
 const f64=v=>{const b=new Uint8Array(8);view(b).setFloat64(0,v);return b;};
 function webm(b){
   let p=0,segment=0,info=null,tracks=null,scale=1e6,cluster=0,end=b.length,last=0,step=0,sound=false,oldCues=false;const clusters=[];
   while(p<b.length){
     const id=vint(b,p,true),size=id&&vint(b,p+id.n);
     if(!size){end=Math.min(end,p);break;}
     const body=p+id.n+size.n,next=body+size.v;
     if(id.v===SEGMENT){segment=body;p=body;continue;}
     if(id.v===CLUSTER){clusters.push({at:p,time:0,body});cluster=0;p=body;continue;}
     if(id.v===GROUP){if(next>b.length){end=p;break;}p=body;continue;}
     if(size.open||next>b.length){end=p;break;}
     if(id.v===INFO){info={at:p,body,end:next};for(let q=body;q<next;){const i=vint(b,q,true),z=vint(b,q+i.n),c=q+i.n+z.n;if(i.v===SCALE)scale=uint(b,c,z.v);q=c+z.v;}}
     else if(id.v===TRACKS)tracks={at:p,end:next};
     else if(id.v===CUES)oldCues=true;
     else if(id.v===TIME){cluster=uint(b,body,size.v);if(clusters.length)clusters.at(-1).time=cluster;}
     else if(id.v===SIMPLE||id.v===BLOCK){
       const t=vint(b,body),at=cluster+view(b).getInt16(body+t.n);
       if(at>last){step=at-last;last=at;}
       sound=true;
     }
     p=next;
   }
   if(!segment||!info||!tracks||!sound)return null;
   // Zadnji blok nema zapisano trajanje; računa se kao razmak prethodna dva, najviše 120 ms (najdulji Opus blok).
   const ms=(last*scale+Math.min(step*scale,120e6))/1e6;
   if(oldCues)return {bytes:b,ms};
   // Skupine s nepoznatom veličinom dobivaju stvarnu (sljedeća skupina ili kraj), pa kazalo i duljina vrijede u svakom čitaču.
   const chunks=clusters.map((c,i)=>element(CLUSTER,b.subarray(c.body,clusters[i+1]?.at??end)));
   const inside=[];
   for(let q=info.body;q<info.end;){const i=vint(b,q,true),z=vint(b,q+i.n),n=q+i.n+z.n+z.v;if(i.v!==DURATION)inside.push(b.subarray(q,n));q=n;}
   const parts=[element(INFO,...inside,element(DURATION,f64(ms*1e6/scale))),b.subarray(tracks.at,tracks.end)];
   const number=Number(uint(b,trackNumber(b,tracks),1))||1;
   // Kazalo (Cues) stoji ispred skupina, a njegova veličina ne ovisi o vrijednostima, pa se položaji računaju u drugom prolazu.
   const cues=offsets=>element(CUES,...clusters.map((c,i)=>element(0xbb,element(0xb3,u32(c.time)),element(0xb7,element(0xf7,Uint8Array.of(number)),element(0xf1,u32(offsets[i]))))));
   const seek=at=>element(SEEKHEAD,element(0x4dbb,element(0x53ab,idBytes(CUES)),element(0x53ac,u32(at))));
   const lead=seek(0).length+parts[0].length+parts[1].length,first=lead+cues(clusters.map(()=>0)).length;
   let at=first;const offsets=chunks.map(c=>{const x=at;at+=c.length;return x;});
   const content=join([seek(lead),...parts,cues(offsets),...chunks]),size=new Uint8Array(8);
   view(size).setUint32(4,content.length);size[0]=1;
   return {bytes:join([b.subarray(0,segmentStart(b)),idBytes(SEGMENT),size,content]),ms};
 }
 const segmentStart=b=>{const id=vint(b,0,true),size=vint(b,id.n);return id.n+size.n+size.v;};// odmah iza EBML zaglavlja
 function trackNumber(b,tracks){// mjesto vrijednosti TrackNumber (0xD7) prvog zapisa
   const outer=vint(b,tracks.at+4),entry=tracks.at+4+outer.n,z=vint(b,entry+1);
   for(let q=entry+1+z.n;q<tracks.end;){const i=vint(b,q,true),s=vint(b,q+i.n);if(i.v===0xd7)return q+i.n+s.n;q+=i.n+s.n+s.v;}
   return -1;
 }

 function dovrsi(b){
   let out=null,mime='';
   try{
     if(b.length>4&&view(b).getUint32(0)===0x1a45dfa3){mime='audio/webm';out=webm(b);}
     else if(b.length>8&&String.fromCharCode(...b.subarray(4,8))==='ftyp'){mime='audio/mp4';out=mp4(b);}
   }catch{out=null;}
   return out&&Number.isFinite(out.ms)&&out.ms>0?{...out,mime}:{bytes:b,ms:null,mime};
 }
 return {dovrsi};
})();
if(typeof module!=='undefined')module.exports=ZvukKontejner;
