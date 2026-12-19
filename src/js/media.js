'use strict';
const Media=(()=>{
 const fields=['circuit','music','graphic',...(typeof Labs!=='undefined'?Labs.kinds:[])];
 const pitches=[60,62,64,65,67,69,71,72,74,76,77,79,81];
 const notes=['C4','D4','E4','F4','G4','A4','H4','C5','D5','E5','F5','G5','A5'];
 const melody=[0,2,4,7,6,4,5,3,2,1,0,2,4,3,1,0];
 const themes=[['#eee2bf','#bc412b','#142838','#f4ac3a'],['#182342','#e395ae','#f3e7d0','#e8c050'],['#102d2b','#72bfb0','#f0ead4','#ec8a43'],['#19191b','#d4cefa','#f6f0ee','#a384e5']];
 const fonts=['Georgia, serif','Arial, sans-serif','monospace'];
 function defaults(kind){
   if(typeof Labs!=='undefined'&&Labs.kinds.includes(kind))return Labs.initial(kind);
   if(kind==='circuit')return {kind,volts:9,a:220,b:330,parallel:false};
   if(kind==='music')return {kind,bpm:96,seq:melody.map((n,i)=>[n,i%4===3?2:1])};
   if(kind==='graphic')return {kind,heading:'PLIMA',sub:'FESTIVAL GRAFIKE',date:'12 — 16   /   SPLIT',theme:0,font:1,align:0,size:74,shape:1};
   return {kind:'model',shape:'gear',teeth:14,size:50,depth:18,turn:-32,tilt:39,wire:false};
 }
 function validate(m){
   if(!m||typeof m!=='object')throw Error('item');
   const inRange=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
   const ints=(n,a,b)=>Number.isInteger(n)&&inRange(n,a,b);
   const nums=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(x=>inRange(x,-1e8,1e8));
   let ok=typeof Labs!=='undefined'&&Labs.kinds.includes(m.kind)&&Labs.validate(m);
   if(m.kind==='music')ok=ints(m.voice??0,0,2)&&ints(m.chord??0,0,2)&&ints(m.bpm,30,240)&&Array.isArray(m.seq)&&m.seq.length<=256&&m.seq.every(q=>nums(q,2)&&ints(q[0],-1,12)&&[.5,1,2,4].includes(q[1]));
   if(m.kind==='circuit')ok=inRange(m.x1??0,-47,47)&&inRange(m.x2??0,-47,47)&&inRange(m.volts,.01,100)&&inRange(m.a,.01,1e7)&&inRange(m.b,.01,1e7)&&typeof m.parallel==='boolean';
   if(m.kind==='graphic')ok=[m.heading,m.sub,m.date].every(x=>typeof x==='string'&&x.length<=80)&&ints(m.theme,0,3)&&ints(m.font,0,2)&&ints(m.align,0,2)&&ints(m.size,20,110)&&ints(m.shape,0,3)&&inRange(m.bend??170,0,360)&&inRange(m.anchor??430,300,600);
   if(m.kind==='model'){
     ok=typeof m.wire==='boolean'&&inRange(m.turn,-180,180)&&inRange(m.tilt,-90,90);
     if(m.shape==='obj')Mesh.validate(m.mesh);
     else if(!inRange(m.depth,.01,20000))ok=false;
     else if(m.shape==='plate')ok=ok&&m.depth<=150&&inRange(m.bore??30,10,37)&&inRange(m.side??8,3,13);
     else if(m.shape==='walls')ok=ok&&ints(m.floors??1,1,4)&&inRange(m.gap??0,0,1200)&&[undefined,false,true].includes(m.section)&&Array.isArray(m.walls)&&m.walls.length>0&&m.walls.length<=1200&&m.walls.every(p=>nums(p,5));
     else if(m.shape==='parts')ok=ok&&Array.isArray(m.polys)&&m.polys.length>0&&m.polys.length<=100&&m.polys.every(q=>Array.isArray(q)&&q.length>=3&&q.length<=128&&q.every(p=>nums(p,2)));
     else ok=ok&&['gear','vase'].includes(m.shape)&&inRange(m.size,5,200)&&ints(m.teeth,4,48);
   }
   if(m.kind==='image')ok=typeof m.src==='string'&&m.src.length<=16000000&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(m.src);
   if(m.kind==='pro10')ok=typeof Pro10!=='undefined'&&Pro10.valid(m.mode,m.state)&&typeof m.label==='string'&&m.label.length<=96&&['start','change','undo','redo'].includes(m.op);
   if(!ok)throw Error('item');
   return m;
 }
 const safe=s=>s.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[x]);
 function circuit(m){
   const ohm=m.parallel?m.a*m.b/(m.a+m.b):m.a+m.b;
   return {ohm,ma:1000*m.volts/ohm};
 }
 function code(m){
   return ['#include <stdio.h>','', 'int main(void) {','    const double U = '+m.volts+', R1 = '+m.a+', R2 = '+m.b+';', '    const double R = '+(m.parallel?'(R1 * R2) / (R1 + R2)':'R1 + R2')+';', '    printf("R = %.3f ohm, I = %.3f mA\\n", R, 1000 * U / R);','    return 0;','}'].join('\n');
 }
 function poster(m,ctx){
   const [bg,hot,ink,mid]=themes[m.theme],svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="960" viewBox="0 0 600 360">'];
   const add=(x,y,w,h,fill)=>{
     if(ctx){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);}
     else svg.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>');
   };
   const disk=(x,y,r,fill)=>{
     if(ctx){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
     else svg.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>');
   };
   function label(text,x,y,size,weight,align,font,fill,max){
     const n=Math.min(size,max/Math.max(1,text.length*.68));
     if(ctx){ctx.fillStyle=fill;ctx.font=weight+' '+n+'px '+font;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(text,x,y,max);}
     else svg.push('<text x="'+x+'" y="'+y+'" text-anchor="'+({left:'start',center:'middle',right:'end'})[align]+'" fill="'+fill+'" font-family="'+font+'" font-weight="'+weight+'" font-size="'+n+'">'+safe(text)+'</text>');
   }
   if(ctx){ctx.save();ctx.translate(-300,-180);ctx.beginPath();ctx.rect(0,0,600,360);ctx.clip();}
   add(0,0,600,360,bg);
   if(m.shape===3){
     const x=m.anchor??430,y=m.bend??170;
     for(let i=0;i<11;i++){
       const a=320+i*8,b=421+i*11,c=620-i*10,d=i*36;
       const stroke=[hot,ink,mid][i%3];
       if(ctx){ctx.beginPath();ctx.moveTo(a,365);ctx.bezierCurveTo(x,y,b,d-130,c,-5);ctx.strokeStyle=stroke;ctx.lineWidth=7;ctx.stroke();}
       else svg.push('<path d="M '+a+' 365 C '+[x,y,b,d-130,c,-5].join(' ')+'" stroke="'+stroke+'" stroke-width="7" fill="none"/>');
     }
   }else if(m.shape===1){
     disk(480,139,145,hot);disk(480,139,85,mid);
     for(let i=0;i<11;i++){const y=144+i*17;add(322+i*6,y,300,17,bg);add(324+i*6,y,300,i+4,ink);}
   }else if(m.shape===0){
     for(let i=0;i<6;i++)for(let j=0;j<3;j++)disk(368+98*j,26+i*62,29,[mid,ink,hot][(i+j)%3]);
   }else{
     for(let i=0;i<9;i++)disk(470,179,164-i*18,[ink,bg,hot,bg][i%4]);
   }
   const x=[27,171,310][m.align],align=['left','center','right'][m.align];
   add(28,66,280,2,ink);add(28,285,280,2,ink);
   label(m.sub,x,48,15,700,align,fonts[1],ink,280);
   label(m.heading,x,198,m.size,700,align,fonts[m.font],ink,284);
   label(m.date,x,319,16,700,align,fonts[2],ink,280);
   if(ctx)ctx.restore();
   return svg.join('')+'</svg>';
 }
 function chordNotes(m,n){
   const degrees=m.chord===2?[0,2,4]:m.chord===1?[0,2]:[0];
   return degrees.map(d=>n+d);
 }
 function midiNumber(n){return pitches[n]??pitches[n-7]+12;}
 function midi(m){
   const bytes=s=>Array.from(s,c=>c.charCodeAt(0));
   function delay(t){const ar=[t&127];while(t>>=7)ar.unshift(128|(t&127));return ar;}
   const q=Math.round(6e7/m.bpm);
   const seq=[0,255,81,3,q>>16,q>>8&255,q&255,0,192,[0,73,40][m.voice||0]];
   let wait=0;
   for(const [n,b] of m.seq){
     const ticks=Math.round(480*b);
     if(n<0){wait+=ticks;continue;}
     const tones=chordNotes(m,n).map(midiNumber);
     for(const [i,note] of tones.entries())seq.push(...delay(i?0:wait),144,note,82);
     for(const [i,note] of tones.entries())seq.push(...delay(i?0:ticks),128,note,0);
     wait=0;
   }
   seq.push(...delay(wait),255,47,0);
   return new Uint8Array([...bytes('MThd'),0,0,0,6,0,0,0,1,1,224,...bytes('MTrk'),0,0,seq.length>>8,seq.length&255,...seq]);
 }
 const bitmap=new WeakMap();
 async function prepare(m){
   if(m?.kind!=='image'||bitmap.has(m))return;
   validate(m);
   const image=new Image();image.src=m.src;await image.decode();
   if(image.width>2400||image.height>2400)throw Error('image');
   bitmap.set(m,image);
 }
 async function load(d){for(const s of d.strokes)if(s.media)await prepare(s.media);}
 function draw(c,m){
   if(m.kind==='pro10'){c.save();c.translate(-300,-180);Pro10.paint(c,m.mode,m.state);c.restore();return;}
   if(typeof Labs!=='undefined'&&Labs.kinds.includes(m.kind)){Labs.paint(c,m);return;}
   c.save();c.beginPath();c.rect(-300,-180,600,360);c.clip();
   const ivory='#f3efe4',gold='#e4c487',muted='#a3afbf',green='#98dacb',bg='#121314';
   c.fillStyle=bg;c.fillRect(-300,-180,600,360);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
   const label=(txt,x,y,size=17,col=ivory,font='DM, sans-serif')=>{c.font=size+'px '+font;c.fillStyle=col;c.fillText(txt,x,y);};
   function line(p,col=ivory,w=2.5){c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.strokeStyle=col;c.lineWidth=w;c.stroke();}
   function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();}
   if(m.kind==='image'){
     const img=bitmap.get(m);if(img){const k=Math.min(600/img.width,360/img.height);c.drawImage(img,-img.width*k/2,-img.height*k/2,img.width*k,img.height*k);}
   }else if(m.kind==='model')Mesh.render(c,m);
   else if(m.kind==='graphic')poster(m,c);
   else if(m.kind==='circuit'){
     const f=x=>Design.nice(x,3);
     function resistance(x,y,tag,r){
       c.fillStyle=bg;c.fillRect(x-49,y-15,98,30);c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(x-49,y-15,98,30);
       label(tag+'   '+f(r)+' Ω',x,y-38,17,gold);
     }
     line([[-213,-12],[-213,-82],[218,-82],[218,92],[-213,92],[-213,9]]);
     line([[-241,-12],[-185,-12]],green,4);line([[-226,9],[-200,9]],green,4);
     label(f(m.volts)+' V',-253,30,19,green);label('+',-248,-30,19,green);
     if(m.parallel){
       line([[-110,-82],[-110,22],[136,22],[136,-82]]);
       resistance(13+(m.x1||0),-82,'R₁',m.a);resistance(13+(m.x2||0),22,'R₂',m.b);
       disk(-110,-82,5,ivory);disk(136,-82,5,ivory);
     }else{
       resistance(-94+(m.x1||0),-82,'R₁',m.a);resistance(111+(m.x2||0),-82,'R₂',m.b);
       label('I',0,37,22,green);line([[-33,56],[32,56],[22,49]],green);line([[32,56],[22,63]],green);
     }
     const v=circuit(m);
     label('R = '+f(v.ohm)+' Ω      ·      I = '+f(v.ma)+' mA',0,140,21,green);
   }else if(m.kind==='music'){
     const start=Math.max(0,Math.ceil(m.seq.length/16)-1)*16;
     const bars=m.seq.slice(start,start+16);
     for(let row=0;row<2;row++){
       const base=row===0?-38:111;
       for(let j=0;j<5;j++)line([[-267,base-j*14],[270,base-j*14]],'#bfc4d0',1.85);
       line([[-267,base],[-267,base-56]],muted,1.3);
       // Treble clef, curled around the second staff line.
       c.save();c.translate(-240,base-15);c.strokeStyle=ivory;c.lineWidth=3.1;c.beginPath();c.moveTo(5,7);
       c.bezierCurveTo(-17,-8,17,-20,16,0);c.bezierCurveTo(13,22,-24,13,-15,-9);c.bezierCurveTo(-8,-27,21,-40,6,-64);
       c.bezierCurveTo(-12,-47,0,-12,7,21);c.bezierCurveTo(10,38,-9,39,-7,27);c.stroke();disk(-6,29,4,ivory);c.restore();
       line([[270,base],[270,base-56]],muted,2);
       for(let j=0;j<8;j++){
         const q=bars[row*8+j];if(!q)continue;
         const [n,d]=q,x=-188+j*60,y=base-(n-2)*7;
         if(n===-1){
           const cy=base-28;
           if(d>=2){c.fillStyle=ivory;c.fillRect(x-7,cy-(d===4?14:7),14,7);}
           else if(d===.5){disk(x-4,cy-7,4,ivory);line([[x-4,cy-4],[x+5,cy-8],[x-3,cy+12]],ivory,2.4);}
           else line([[x-4,cy-15],[x+4,cy-7],[x-3,cy+1],[x+4,cy+8],[x-4,cy+8],[x,cy+14]],ivory,3);
           continue;
         }
         const col=j%4===0?gold:ivory;
         for(const high of chordNotes(m,n).slice(1)){
           const yp=base-(high-2)*7;
           if(high>=12&&high%2===0)line([[x-13,yp],[x+13,yp]],muted,1);
           c.beginPath();c.ellipse(x,yp,8,5.6,-.35,0,2*Math.PI);c.fillStyle=gold;c.fill();
           if(d>=2){c.beginPath();c.ellipse(x,yp,5,2.5,-.35,0,2*Math.PI);c.fillStyle=bg;c.fill();}
         }
         if(n===0||n===12)line([[x-14,y],[x+14,y]],muted,1.5);
         c.beginPath();c.ellipse(x,y,9,5.9,-.35,0,2*Math.PI);c.fillStyle=col;c.fill();
         if(d>=2){c.beginPath();c.ellipse(x,y,5.2,2.7,-.35,0,2*Math.PI);c.fillStyle=bg;c.fill();}
         const sign=n>=6?-1:1,stem=x+sign*7.9;
         if(d<4)line([[stem,y-sign*2],[stem,y-sign*37]],col,2.1);
         if(d===.5)line([[stem,y-sign*37],[stem+9,y-sign*27],[stem+8,y-sign*20]],col,2.5);
       }
     }
     label('♩ = '+m.bpm,-227,-144,17,gold);
     if(m.seq.length>16)label((start+1)+' – '+m.seq.length,215,-144,14,muted);
   }
   c.restore();
 }
 function stamp(media,at,sheet=1,source='studio'){
   return {sheet,tool:'pen',w:1,c:1,input:source,at,media,p:[[-300,-180,0,1],[300,180,0,1]]};
 }
 return {fields,defaults,validate,draw,circuit,code,poster,midi,prepare,load,stamp,pitches,notes,chordNotes,midiNumber};
})();
if(typeof module!=='undefined')module.exports=Media;
