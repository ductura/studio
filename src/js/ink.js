'use strict';
// Each point stores paper coordinates, elapsed milliseconds and relative width.
const Ink = (() => {
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
 const duration=s=>Math.max(65,s.p.at(-1)[2]);
 function schedule(strokes,shorten=true){
   let end=0;
   const parts=strokes.map((s,i)=>{
     let gap=0;
     if(i) gap=clamp(s.at-strokes[i-1].at-duration(strokes[i-1]),0,shorten?720:86400000);
     if(i&&s.phase)gap=Math.max(gap,1);
     const start=end+gap;
     end=start+duration(s);
     return {s,start,end};
   });
   return {parts,end};
 }
 function fit(strokes,w,h){
   let maxX=0,maxY=0;
   for(const s of strokes)for(const p of s.p){
      maxX=Math.max(maxX,Math.abs(p[0])+s.w/2);maxY=Math.max(maxY,Math.abs(p[1])+s.w/2);
   }
   return Math.min(1,w/Math.max(1,2*maxX),h/Math.max(1,2*maxY));
 }
 function tipAt(s,t){
   let a=s.p,l=0,r=a.length;
   while(l<r){let k=(l+r)>>>1;if(a[k][2]<=t)l=k+1;else r=k;}
   if(l===a.length)return {idx:l,tip:a.at(-1)};
   if(l===0)return {idx:0,tip:a[0]};
   let f=a[l-1],g=a[l],q=(t-f[2])/(g[2]-f[2]||1);
   return {idx:l,tip:[f[0]+(g[0]-f[0])*q,f[1]+(g[1]-f[1])*q,t,f[3]+(g[3]-f[3])*q]};
 }
 // A single filled path avoids overlap bands even with translucent marker strokes.
 function paint(ctx,s,colors,time=Infinity){
    if(s.media){Media.draw(ctx,s.media);return null;}
    const {idx,tip}=tipAt(s,time), n=idx+(idx<s.p.length?1:0);
    const color=s.rgb||colors[s.c];
    ctx.save();ctx.globalCompositeOperation=s.tool==='eraser'?'destination-out':'source-over';
    ctx.fillStyle=ctx.strokeStyle=color;
    ctx.globalAlpha=s.alpha??(s.tool==='marker'?.42:1);
    ctx.lineJoin=ctx.lineCap='round';
    const a=s.p;
    if(n===1){ctx.beginPath();ctx.arc(tip[0],tip[1],s.w*tip[3]/2,0,Math.PI*2);ctx.fill();}
    else if(s.g||s.brush){
      ctx.beginPath();ctx.moveTo(a[0][0],a[0][1]);ctx.lineWidth=s.w;
      if(s.g==='wall'||s.g==='room')ctx.lineCap='square';
      if(s.g==='axis')ctx.setLineDash([11,5,2,5]);
      for(let j=1;j<n-1;j++)ctx.lineTo(a[j][0],a[j][1]);
      ctx.lineTo(tip[0],tip[1]);
      if(s.brush==='graphite'){
        ctx.globalAlpha*=.31;ctx.lineWidth=Math.max(.31,s.w/7);
        for(let k=0;k<8;k++){
          ctx.beginPath();
          for(let j=0;j<n;j++){
            const p=j===n-1?tip:a[j];
            const x=p[0]+s.w*(.38*Math.cos(21*k)+.095*Math.sin(j*24+k)),y=p[1]+s.w*(.43*Math.sin(13*k)+.1*Math.cos(j*11+k));
            if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          }
          ctx.stroke();
        }
      }else if(s.brush==='wash'){
        ctx.globalAlpha*=.155;
        for(const q of [1,.92,.78,.62,.48]){ctx.lineWidth=q*s.w;ctx.stroke();}
      }else if(s.brush==='ink'){
        for(let j=1;j<n;j++){
          const p=a[j-1],q=j===n-1?tip:a[j];
          ctx.lineWidth=s.w*(p[3]+q[3])*.5;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();
        }
      }else ctx.stroke();
      if(s.g&&idx===a.length)Design.annotate(ctx,s);
    }
    else if(s.tool!=='pen'){
      ctx.lineWidth=s.w;ctx.beginPath();ctx.moveTo(a[0][0],a[0][1]);
      for(let j=1;j<n-1;j++){
        const f=a[j],g=j===n-2?tip:a[j+1];
        ctx.quadraticCurveTo(f[0],f[1],(f[0]+g[0])*.5,(f[1]+g[1])*.5);
      }
      ctx.lineTo(tip[0],tip[1]);ctx.stroke();
    }else{
      let x=a[0][0],y=a[0][1];
      for(let j=1;j<=n;j++){
        const u=a[j-1]&&j<n?a[j-1]:tip,v=j>=n-1?tip:a[j];
        const ex=(u[0]+v[0])/2,ey=(u[1]+v[1])/2;
        ctx.lineWidth=s.w*u[3];
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(u[0],u[1],ex,ey);ctx.stroke();x=ex;y=ey;
      }
    }
    ctx.restore();return tip;
 }
 // Paint independent layers so the eraser never removes another layer.
 function compose(target,strokes,colors,layer=-1){
   const item=strokes.filter(s=>s.media).at(-1),pdf=item&&Media.page(item);
   if(pdf){
     colors=palette[1];
     // Umanjeni prikaz crtan prije nego je slika stranice dekodirana crta se ponovno kad je spremna.
     if(!Media.image(item.media)){
       const all=strokes,m=target.getTransform();
       Media.prepare(item.media).then(()=>{target.save();target.setTransform(m);target.globalCompositeOperation='source-over';compose(target,all,colors,layer);target.restore();}).catch(()=>{});
     }
   }
   if(item){paint(target,item,colors);strokes=strokes.filter(s=>!s.media);}
   if(!strokes.some(s=>s.layer!==undefined)){
     if(!pdf||!strokes.some(s=>s.tool==='eraser')){for(const s of strokes)paint(target,s,colors);return;}
     // Gumica briše samo rukopis, ne i stranicu ispod njega.
     const over=document.createElement('canvas');over.width=target.canvas.width;over.height=target.canvas.height;
     const o=over.getContext('2d');o.setTransform(target.getTransform());
     for(const s of strokes)paint(o,s,colors);
     target.save();target.resetTransform();target.drawImage(over,0,0);target.restore();
     over.width=over.height=1;return;
   }
   const plane=document.createElement('canvas');plane.width=target.canvas.width;plane.height=target.canvas.height;
   const c=plane.getContext('2d'),transform=target.getTransform();
   for(const k of [0,1,2]){
     if(layer!==-1&&layer!==k)continue;
     c.resetTransform();c.clearRect(0,0,plane.width,plane.height);c.setTransform(transform);
     for(const s of strokes)if((s.layer??1)===k)paint(c,s,colors);
     target.save();target.resetTransform();target.drawImage(plane,0,0);target.restore();
   }
   plane.width=plane.height=1;
 }
 function validate(doc){
   const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
   if(!doc||typeof doc.name!=='string'||!Array.isArray(doc.strokes)||doc.strokes.length>50000)throw Error('format');
   let count=0;
   for(const s of doc.strokes){
     if(!['pen','eraser','marker'].includes(s.tool)||!Number.isInteger(s.c)||!finite(s.c,0,4)||!finite(s.w,.01,10000)||!finite(s.at,0,9e15)||!Array.isArray(s.p)||!s.p.length)throw Error('stroke');
     if(typeof Design!=='undefined')Design.check(s);
     if(s.media)Media.validate(s.media);
     let t=0;
     for(const p of s.p){
       if(++count>1200000||!Array.isArray(p)||p.length!==4||!finite(p[0],-1e6,1e6)||!finite(p[1],-1e6,1e6)||!finite(p[2],t,86400000)||!finite(p[3],.1,3))throw Error('point');
       t=p[2];
     }
   }
   return true;
 }
 // Pen input shared by every drawing surface. Stored points keep the four field
 // format [x,y,ms,width]; pressure and tilt only change the width, so older
 // records and replays stay valid.
 const HALF_PI=Math.PI/2;
 function altitude(e){
   if(Number.isFinite(e.altitudeAngle))return clamp(e.altitudeAngle,0,HALF_PI);
   const tx=Number.isFinite(e.tiltX)?e.tiltX:0,ty=Number.isFinite(e.tiltY)?e.tiltY:0;
   if(!tx&&!ty)return HALF_PI;
   const r=Math.PI/180,t=Math.atan(Math.hypot(Math.tan(clamp(tx,-89,89)*r),Math.tan(clamp(ty,-89,89)*r)));
   return clamp(HALF_PI-t,0,HALF_PI);
 }
 // Relative width for one sample. Pen: pressure (lo..lo+span), a slight widening
 // when the pen is tilted, light smoothing against the previous width.
 // Mouse and touch: unchanged behaviour, previous width or 1.
 function width(e,prev,lo=.36,span=1.14){
   if(e.pointerType!=='pen'||!(e.pressure>0))return prev||1;
   let w=lo+span*clamp(e.pressure,0,1);
   w*=1+.2*(1-altitude(e)/HALF_PI);
   if(prev)w=prev*.3+w*.7;
   return Math.round(clamp(w,.1,3)*100)/100;
 }
 // Who may draw. mode: 'auto' (finger draws until a pen is seen, then the finger
 // moves the view), 'pen' (only pen and mouse draw) or 'touch' (finger always
 // draws). A finger never draws while the pen is down or was used in the last
 // `palm` ms. Returns 'draw', 'navigate' or 'ignore'.
 // Once a pen is in use, a very large contact (`size`, CSS px) is treated as a palm too.
 function decide({type,mode='auto',penSeen=false,penDown=0,lastPen=-Infinity,now=0,palm=500,size=0}){
   if(type!=='touch')return 'draw';
   if(penDown>0||now-lastPen<palm)return 'ignore';
   if((penSeen||mode==='pen')&&size>=70)return 'ignore';
   if(mode==='touch')return 'draw';
   if(mode==='pen'||penSeen)return 'navigate';
   return 'draw';
 }
 const input={mode:'auto',penSeen:false,lastPen:-Infinity,down:new Set(),held:null,told:false,
   note(e){
     if(input.held?.id===e.pointerId&&/up|cancel|lost/.test(e.type))input.held=null;
     if(e.pointerType!=='pen'||e.type==='lostpointercapture')return;
     if(e.type==='pointerdown')input.drop(e);
     input.penSeen=true;input.lastPen=e.timeStamp;
     if(e.type==='pointerdown')input.down.add(e.pointerId);
     else if(e.type==='pointerup'||e.type==='pointercancel')input.down.delete(e.pointerId);
   },
   role(e){return decide({type:e.pointerType,mode:input.mode,penSeen:input.penSeen,penDown:e.timeStamp-input.lastPen<5000?input.down.size:0,lastPen:input.lastPen,now:e.timeStamp,size:Math.max(e.width||0,e.height||0)});},
   // A touch gesture on a studio surface may be a resting palm, so it is held only until a pen goes down anywhere or
   // something else commits. `cancel(e)` ends the gesture. With the pen event `e` it first takes back what the gesture
   // itself moved (nothing has been committed since); without it, it takes back nothing. It runs before the pen's own
   // target sees the event, so it must not rebuild a panel the pen may be pressing.
   hold(e,cancel){if(e.pointerType==='touch')input.held={id:e.pointerId,cancel};},
   drop(e){const h=input.held;input.held=null;h?.cancel(e);},
   // Surfaces where a finger draws only until a pen is seen. A finger that is refused is told why, a palm is not.
   accept(e,report){
     const r=input.role(e),ok=r==='draw';
     if(r==='navigate'){input.told=true;report?.('Ovdje sada radi olovka, a ne prst. Za rad prstom u postavkama "Papir i unos" odaberi "Prst uvijek crta".');}
     else if(ok&&input.told){input.told=false;report?.('');}
     return ok;
   }
 };
 if(typeof window!=='undefined')for(const t of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])window.addEventListener(t,input.note,{capture:true,passive:true});
 // Coalesced samples of a move (all of them, ending with the event itself) and
 // predicted samples for display only.
 function samples(e){const a=e.getCoalescedEvents?.();return a?.length?a:[e];}
 function predicted(e){try{return e.getPredictedEvents?.()||[];}catch{return [];}}
 // Incremental preview of a plain pen stroke: segments that can no longer change
 // go to `ctx` once; the tail (with predicted points) is drawn separately.
 function penRun(ctx,s,colors,pts,st,final){
   ctx.save();ctx.strokeStyle=ctx.fillStyle=s.rgb||colors[s.c];ctx.globalAlpha=s.alpha??1;ctx.lineJoin=ctx.lineCap='round';
   let {j,x,y}=st;
   if(final&&pts.length===1){const p=pts[0];ctx.beginPath();ctx.arc(p[0],p[1],s.w*p[3]/2,0,Math.PI*2);ctx.fill();ctx.restore();return st;}
   for(;j<pts.length;j++){
     const u=pts[j-1],v=pts[j],ex=(u[0]+v[0])/2,ey=(u[1]+v[1])/2;
     ctx.lineWidth=s.w*u[3];ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(u[0],u[1],ex,ey);ctx.stroke();x=ex;y=ey;
   }
   if(final&&pts.length>1){const u=pts.at(-1);ctx.lineWidth=s.w*u[3];ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(u[0],u[1],u[0],u[1]);ctx.stroke();}
   ctx.restore();return {j,x,y};
 }
 const plainPen=s=>s.tool==='pen'&&!s.g&&!s.brush&&!s.media;
 // Old and new point lists are checked by the same rule as validate().
 const validPoint=(p,t=0)=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&Math.abs(p[0])<=1e6&&Math.abs(p[1])<=1e6&&p[2]>=t&&p[2]<=86400000&&p[3]>=.1&&p[3]<=3;
 function clock(ms){const t=Math.floor(ms/1000);return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
 return {schedule,fit,tipAt,paint,compose,validate,clock,clamp,duration,altitude,width,decide,input,samples,predicted,penRun,plainPen,validPoint};
})();
if(typeof module!=='undefined')module.exports=Ink;
