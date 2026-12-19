'use strict';
// Hand-drawn example. Curves are sampled into the same points as a user's strokes.
function example(){
 let time=0,strokes=[],seed=91572;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function line(d,w=4.5,c=0,speed=.38,gap=65,dash=false){
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',d);const len=path.getTotalLength(),n=Math.ceil(len/1.6);
   let points=[],at=time,phi=rnd()*6.28,dist=0;
   for(let j=0;j<=n;j++){
     let u=j/n;
     let q=path.getPointAtLength(u*len),x=q.x,y=q.y;
     let dx=Math.sin(j*.24+phi)*.32+Math.sin(j*.06+phi)*.55,dy=Math.cos(j*.19+phi)*.28+Math.sin(j*.067)*.53;
     let pen=(.87+.2*Math.sin(phi+j*.1)+.09*rnd())*(.53+.47*Math.min(1,Math.min(u,1-u)*len/10));
     if(!dash||dist%22<11)points.push([+(x-412+dx).toFixed(2),+(y-128+dy).toFixed(2),Math.round(time-at),+pen.toFixed(2)]);
     else if(points.length){strokes.push({tool:'pen',w,c,p:points,at:Math.round(at)});points=[];}
     time+=len/n/speed*(.9+.23*rnd()+.18*Math.cos(j*.07+phi));
     if(!points.length)at=time;
     dist+=len/n;
   }
   if(points.length)strokes.push({tool:'pen',w,c,p:points,at:Math.round(at)});
   time+=gap;
 }
 // Ink lettering, written left to right with a gently rising baseline.
 line('M124 65 C115 94 82 167 78 193 Q76 200 82 193',6.9);
 line('M57 115 C36 90 140 29 174 60 C209 93 114 142 94 138 Q88 137 101 131',5.7);
 line('M121 174 Q148 154 157 128 C167 99 142 152 142 179 C151 153 169 118 188 130',5.5);
 line('M194 124 Q196 144 191 166 C187 190 227 144 237 116 C241 104 226 135 245 132',5.4);
 line('M280 126 C266 98 226 160 239 168 C249 177 277 129 283 116 C268 153 265 183 304 144',5.6);
 line('M359 114 C349 94 315 128 335 135 C378 146 341 172 319 157 Q316 152 331 148',5.6);
 line('M352 152 C399 123 455 12 417 40 C395 57 369 137 363 161',5.2);
 line('M367 144 C394 99 425 97 400 123 Q387 132 378 132 C388 138 390 176 427 133',5.2);
 line('M437 110 Q404 187 461 122',5.5);
 line('M446 85l2 -5',7.4);
 line('M485 110 C482 88 448 122 451 141 Q455 164 501 114',5.4);
 line('M530 108 C518 77 474 149 493 146 C505 146 528 110 533 98 C520 136 513 169 570 111',5.5);
 line('M89 220 Q243 179 516 177 Q548 177 546 180',5,1,.75);
 line('M189 222 Q313 194 466 191',2.4,1,.71);
 line('M56 59 39 40',4,1);line('M78 44 71 18',3.9,1);line('M38 81 15 74',3.6,1);
 // A dotted path and folded paper plane.
 line('M526 209 C573 219 642 198 638 163 C636 130 582 151 598 190 C618 238 708 194 720 125',3,1,.32,75,true);
 line('M633 72 Q714 40 803 15 L753 137 L712 100 L684 119 L687 85 Z',3.7,0,.54);
 line('M687 86 Q748 49 803 15 L710 98 684 119',3.1,0,.6);
 line('M703 107 704 94 792 25',2.4,1,.55);
 for(let i=0;i<17;i++){
   let x=689+i*5.65, y=87-i*3.55, height=(1-i/18)*20;
   line('M'+x+' '+y+'l'+(1+rnd()*3)+' '+height,1.9,1,.27,13);
 }
 line('M686 115 702 96 710 99',2.2,0);
 line('M745 116 753 124 777 70',1.8,0);
 line('M654 102l-32 19',2.7,0);line('M666 110l-15 10',2.5,0);
 line('M574 52 Q586 53 589 35 Q590 53 604 52 Q588 55 588 69 Q587 55 574 52',2.6,1);
 line('M754 170 Q768 171 770 154 Q772 170 783 170 Q770 172 769 184 Q767 171 754 170',2.7,1);
 line('M614 15v14',2.5,0);line('M607 22h14',2.4,0);
 const ratio=12400/time;
 for(const s of strokes){s.at=Math.round(s.at*ratio);for(const p of s.p)p[2]=Math.round(p[2]*ratio);}
 return {id:'sample',name:'Prva skica',strokes};
}

// A second, explicitly labelled example of editing. Never touches an existing note.
function notebookDemo(d,source){
 d.name='Primjer bilješke';
 let time=Date.now()-22500;
 function addText(html,elapsed=48){
   d.edits.push(Draft.delta(d.body,html,time,'example'));d.body=html;time+=elapsed;
 }
 function type(tag,txt){
   let prev=d.body,content='';
   for(const c of txt){
     content+=c;
     addText(prev+'<'+tag+'>'+content+'</'+tag+'>',c===' '?75:48);
   }
   time+=320;
 }
 type('h1','Od ideje do rada');
 type('p','Najprije zapišem pitanje. Zatim nacrtam što mi je na umu.');
 d.strokes=source.strokes.map(s=>({...s,at:s.at+time}));
 time+=12500;
 type('blockquote','Kako se početna ideja mijenja dok pišem?');
 addText(d.body+Draft.fig+'<p><br></p>');
 return d;
}

// A handwritten study plan with two independent drawings. The curves are illustrative.
function flightExample(d){
 d.name='Papirnati avion';
 d.pages=[1,2];d.openSheet=2;
 let time=Date.now()-62000,seed=172,which=1;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function add(html,dt=46){
   d.edits.push(Draft.delta(d.body,html,Math.round(time),'example'));
   d.body=html;time+=dt;
 }
 function type(tag,text){
   let head=d.body,partial='';
   for(const c of text){partial+=c;add(head+'<'+tag+'>'+partial+'</'+tag+'>',36+rng()*20+(c===' '?30:0));}
   time+=220;
 }
 function stroke(path,w=3,c=0,speed=.66,dashed=false){
   const el=document.createElementNS('http://www.w3.org/2000/svg','path');
   el.setAttribute('d',path);
   const length=el.getTotalLength(),count=Math.max(2,Math.ceil(length/1.7)),phase=rng()*6;
   let p=[],start=time;
   const flush=()=>{if(p.length)d.strokes.push({at:Math.round(start),sheet:which,tool:'pen',c,w,p});p=[];};
   for(let j=0;j<=count;j++){
     const l=length*j/count;
     const {x,y}=el.getPointAtLength(l);
     if(!dashed||l%19<10){
       if(!p.length)start=time;
       const pressure=.88+.16*Math.sin(phase+j*.1)+rng()*.09;
       p.push([+(x-300+.44*Math.sin(j*.19+phase)+.75*Math.sin(.046*j)).toFixed(2),+(y-173+.38*Math.cos(j*.17+phase)+.6*Math.cos(.07*j)).toFixed(2),Math.round(time-start),+pressure.toFixed(2)]);
     }else flush();
     time+=length/count/speed*(.92+rng()*.16);
   }
   flush();time+=43;
 }
 function plane(x,y,k,small){
   const piece=(a,w,c)=>stroke('M'+a.map(([a,b])=>(x+k*a)+' '+(y+k*b)).join(' L'),w,c,.84);
   piece([[0,72],[202,0],[145,152],[94,105],[63,132],[67,87],[0,72]],small?2.45:3.75,0);
   piece([[68,87],[202,0],[94,105]],small?2:3.15,0);
   piece([[64,127],[84,98],[188,12]],2.2,1);
   const count=small?5:17;
   for(let k=0;k<count;k++){
     const t=k/count;
     piece([[69+120*t,89-81*t],[70+120*t,108-99*t]],small?1.4:2.1,1);
     time-=24;
   }
   piece([[128,128],[143,143],[176,63]],1.85,0);
 }
 function spark(x,y,r){
   stroke('M'+x+' '+(y-r)+' q1 '+r+' '+r+' '+r+' q-'+r+' 1 -'+r+' '+r+' q-1 -'+r+' -'+r+' -'+r+' q'+r+' -1 '+r+' -'+r,2.4,1);
 }
 type('h1','Let papirnatog aviona');
 type('h2','Oblik krila');
 type('p','Savijam dva aviona od istog papira. Na jednom ostavljam šira krila.');
 stroke('M34 245 C102 327 216 218 151 194 C97 172 83 283 195 284 Q257 285 323 211',3.3,1,.48,true);
 plane(226,37,1.56,false);
 stroke('M213 155 150 178',3,0);
 stroke('M258 175 209 198',2.4,0);
 spark(126,97,18);spark(495,246,14);
 stroke('M191 104 169 89',3.2,1);stroke('M208 93 198 65',3.2,1);stroke('M223 85 228 61',3.2,1);
 add(d.body+Draft.figure(1));time+=280;
 type('h2','Putanja leta');
 type('p','Za svaki pokušaj crtam putanju i označavam mjesto slijetanja.');
 which=2;
 stroke('M54 297 Q46 119 50 38 L39 54',3.6);stroke('M50 39 61 54',3.1);
 stroke('M34 285 Q211 282 560 287 L542 277',3.4);stroke('M560 287 544 297',3);
 for(let i=1;i<7;i++)stroke('M'+(54+i*75)+' 281l-1 11',2.1,0,1.1);
 for(let i=1;i<4;i++)stroke('M46 '+(285-60*i)+'l11 1',2,0,1.1);
 stroke('M57 266 C117 194 182 151 245 161 Q335 165 409 283',3.45,2,.56);
 stroke('M55 265 Q185 -102 359 283',3.1,3,.6);
 stroke('M57 266 Q268 -32 515 284',4.4,1,.53);
 stroke('M283 117 Q286 189 283 282',2,1,.6,true);
 stroke('M52 119 Q158 115 274 118',1.8,1,.58,true);
 stroke('M276 116 c0 -10 14 -11 14 0 c0 9 -15 10 -14 0',3.1,1);
 plane(303,23,.54,true);
 stroke('M304 78l-23 13',2.4,0);stroke('M329 84l-15 9',2,0);
 for(const [x,c] of [[359,3],[409,2],[515,1]]){
   stroke('M'+(x-6)+' 285c0 -10 13 -10 13 0 c1 9 -14 9 -13 0',3.6,c);
 }
 stroke('M89 282 Q92 264 75 250',2.2,1);
 spark(505,114,14);spark(534,86,7);
 add(d.body+Draft.figure(2));time+=240;
 type('blockquote','Kako širina krila utječe na duljinu leta?');
 add(d.body+'<p><br></p>');
 return d;
}
