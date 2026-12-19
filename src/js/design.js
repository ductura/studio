'use strict';
// Coordinates are in the drawing's model space. One drawing unit is 0.25 mm
// in the technical studio and 1/80 m in a floor plan. Viewport zoom never
// participates in calculating the model measurements.
const Design=(()=>{
 const modes=['tech','arch','art'];
 const kinds=['line','rect','circle','measure','wall','room','door','axis'];
 const brushes=['ink','wash','graphite','gouache'];
 const round=n=>Math.round(n*10000)/10000;
 const nice=(v,k=2)=>Number(v.toFixed(k)).toLocaleString('hr-HR',{maximumFractionDigits:k});
 const unit=mode=>mode==='arch'?80:4;
 const length=(s)=>{const a=s.p[0],b=s.p.at(-1);return Math.hypot(b[0]-a[0],b[1]-a[1]);};
 function polar(a,b,snap){
   const dx=b[0]-a[0],dy=b[1]-a[1],r=Math.hypot(dx,dy);
   const phi=Math.round(Math.atan2(dy,dx)/snap)*snap;
   return [a[0]+Math.cos(phi)*r,a[1]+Math.sin(phi)*r];
 }
 function snap(x,y,step){return [Math.round(x/step)*step,Math.round(y/step)*step];}
 function geometry(kind,a,b,duration){
   const [x,y]=a,[u,v]=b,dx=u-x,dy=v-y,r=Math.hypot(dx,dy);
   let points=[[x,y],[u,v]];
   if(kind==='rect'||kind==='room')points=[[x,y],[u,y],[u,v],[x,v],[x,y]];
   if(kind==='circle'||kind==='door'){
     const angle=Math.atan2(dy,dx),n=kind==='circle'?128:32;
     points=kind==='door'?[[x,y]]:[];
     for(let i=0;i<=n;i++)points.push([x+r*Math.cos(angle+Math.PI*i/64),y+r*Math.sin(angle+Math.PI*i/64)]);
   }
   const dist=[0];
   for(let j=1;j<points.length;j++)dist.push(dist.at(-1)+Math.hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]));
   return points.map(([a,b],j)=>[round(a),round(b),Math.round(duration*dist[j]/(dist.at(-1)||1)),1]);
 }
 function details(s){
   const a=s.p[0],b=s.p.at(-1),den=unit(s.units),suffix=den===80?' m':' mm';
   const dx=b[0]-a[0],dy=b[1]-a[1];
   if(s.g==='room'||s.g==='rect'){
     const w=Math.abs(s.p[1][0]-a[0])/den,h=Math.abs((s.p[2]||a)[1]-a[1])/den;
     return nice(w)+' × '+nice(h)+suffix+(s.g==='room'?'  ·  '+nice(w*h)+' m²':'');
   }
   if(s.g==='circle')return 'Ø '+nice(Math.hypot(s.p[64][0]-a[0],s.p[64][1]-a[1])/den)+suffix;
   if(s.g==='door')return nice(Math.hypot(s.p[1][0]-a[0],s.p[1][1]-a[1])/den)+suffix;
   const angle=(Math.atan2(-dy,dx)*180/Math.PI+360)%360;
   return nice(length(s)/den)+suffix+(s.g==='measure'?'':'  ·  '+nice(angle,1)+'°');
 }
 function description(s){
   const a=s.p[0],b=s.p.at(-1);
   if(s.g==='room'&&s.p.length===5&&s.p[2]){
     const w=s.p[2][0]-a[0],h=s.p[2][1]-a[1];
     if(Math.min(Math.abs(w),Math.abs(h))<48)return;
     return {x:a[0]+w/2,y:a[1]+h/2,angle:0,label:nice(Math.abs(w*h)/6400)+' m²',size:Math.min(14,Math.abs(w)/6)};
   }
   if(s.g!=='measure'||length(s)<2)return;
   let angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   if(angle>Math.PI/2)angle-=Math.PI;else if(angle<=-Math.PI/2)angle+=Math.PI;
   return {x:(b[0]+a[0])/2,y:(b[1]+a[1])/2,angle,label:details(s),size:14,half:length(s)/2};
 }
 function annotate(ctx,s){
   const t=description(s);if(!t)return;
   ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle);
   ctx.font='bold '+t.size+'px DM, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   if(t.half){
     ctx.lineWidth=1.35;ctx.beginPath();
     for(const k of [-t.half,t.half]){ctx.moveTo(k,-8);ctx.lineTo(k,8);ctx.moveTo(k-4,4);ctx.lineTo(k+4,-4);}
     ctx.stroke();
   }
   ctx.fillText(t.label,0,t.half?-12:0);ctx.restore();
 }
 function check(s){
   if(s.g!==undefined&&!kinds.includes(s.g))throw Error('geometry');
   if(s.units!==undefined&&!['tech','arch'].includes(s.units))throw Error('units');
   if(s.layer!==undefined&&![0,1,2].includes(s.layer))throw Error('layer');
   if(s.brush!==undefined&&!brushes.includes(s.brush))throw Error('brush');
   if(s.rgb!==undefined&&(typeof s.rgb!=='string'||!/^#[0-9a-f]{6}$/i.test(s.rgb)))throw Error('colour');
   if(s.alpha!==undefined&&(!Number.isFinite(s.alpha)||s.alpha<0||s.alpha>1))throw Error('opacity');
 }
 function dimensions(strokes){
   let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity;
   for(const s of strokes){
     if(s.tool==='eraser')continue;
     for(const p of s.p){
       const w=s.w/2;
       x=Math.min(x,p[0]-w);u=Math.max(u,p[0]+w);y=Math.min(y,p[1]-w);v=Math.max(v,p[1]+w);
     }
     const t=description(s);
     if(t&&t.half){x=Math.min(x,t.x-40);u=Math.max(u,t.x+40);y=Math.min(y,t.y-23);v=Math.max(v,t.y+23);}
   }
   if(!Number.isFinite(x))return [0,0,320,160];
   return [x-12,y-12,u-x+24,v-y+24];
 }
 function svg(strokes,mode,ratio,colors){
   const box=dimensions(strokes);
   const factor=mode==='arch'?1000/(80*ratio):1/4;
   const w=round(box[2]*factor),h=round(box[3]*factor);
   let result='';
   // White coordinates are preserved at the same scale on a white page.
   for(const s of strokes){
     const key=s.rgb||colors[s.c];
     const pts=s.p.map(p=>round(p[0])+','+round(p[1])).join(' ');
     const path='<polyline points="'+pts+'" fill="none" stroke-width="'+s.w+'" stroke-linejoin="round" stroke-linecap="'+(s.g==='wall'||s.g==='room'?'square':'round')+'"'+(s.g==='axis'?' stroke-dasharray="11 5 2 5"':'');
     if(s.tool==='eraser')throw Error('Use a flattened PNG after erasing');
     if(s.p.length===1)result+='<circle cx="'+s.p[0][0]+'" cy="'+s.p[0][1]+'" r="'+s.w/2+'" fill="'+key+'"/>';
     else result+=path+' stroke="'+key+'" opacity="'+(s.alpha??(s.tool==='marker'?.42:1))+'"/>';
     const t=description(s);
     if(t){
       result+='<g transform="translate('+t.x+' '+t.y+') rotate('+round(t.angle*180/Math.PI)+')" fill="'+key+'">';
       if(t.half)for(const k of [-t.half,t.half])result+='<path d="M'+k+' -8v16M'+(k-4)+' 4l8 -8" stroke="'+key+'" stroke-width="1.35"/>';
       result+='<text font-size="'+t.size+'" font-family="sans-serif" font-weight="bold" text-anchor="middle" dominant-baseline="central" y="'+(t.half?-12:0)+'">'+t.label+'</text></g>';
     }
   }
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="'+box.join(' ')+'"><rect x="'+box[0]+'" y="'+box[1]+'" width="'+box[2]+'" height="'+box[3]+'" fill="white"/>'+result+'</svg>';
 }
 return {modes,kinds,brushes,snap,geometry,details,polar,annotate,unit,nice,check,dimensions,svg};
})();
if(typeof module!=='undefined')module.exports=Design;
