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
   const item=strokes.filter(s=>s.media).at(-1);
   if(item){paint(target,item,colors);strokes=strokes.filter(s=>!s.media);}
   if(!strokes.some(s=>s.layer!==undefined)){
     for(const s of strokes)paint(target,s,colors);return;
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
 function clock(ms){const t=Math.floor(ms/1000);return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
 return {schedule,fit,tipAt,paint,compose,validate,clock,clamp,duration};
})();
if(typeof module!=='undefined')module.exports=Ink;
