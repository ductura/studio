'use strict';
// Dijagrami: draws the operations of dijagramiraspored.js on a canvas, as live SVG elements and as an SVG file.
const DijagramiPlatno=(()=>{
const R=DijagramiRaspored,NS='http://www.w3.org/2000/svg';
let ruler=null;const cache=new Map();
const font=(size,bold,italic)=>(italic?'italic ':'')+(bold?'600 ':'500 ')+size+'px DM, sans-serif';
function measure(t,size,bold){ruler??=document.createElement('canvas').getContext('2d');ruler.font=font(size,bold);return ruler.measureText(t).width;}
// The layout of a state is kept while the state and the font stay the same.
function sheet(s){
 const key=JSON.stringify([s,document.fonts?.check?.('500 14px DM')??true]);let l=cache.get(key);
 if(!l){l=R.layout(s,measure);cache.set(key,l);if(cache.size>12)cache.delete(cache.keys().next().value);}return l;
}
// One part of a large diagram: [x0,y0,x1,y1] of the piece, with a small overlap.
function piece(s,l){
 const [x0,y0,x1,y1]=l.box;if(!s.part)return l.box;const [i,j,n,m]=s.part,w=(x1-x0)/n,h=(y1-y0)/m,o=45;
 return [x0+i*w-(i?o:0),y0+j*h-(j?o:0),x0+(i+1)*w+(i<n-1?o:0),y0+(j+1)*h+(j<m-1?o:0)];
}
function draw(c,ops,bg){
 c.lineJoin=c.lineCap='round';c.textBaseline='middle';
 const fill=f=>{if(f&&f!=='none'){c.fillStyle=f;c.fill();}},stroke=(q,w,d)=>{c.strokeStyle=q;c.lineWidth=w;c.setLineDash(d||[]);c.stroke();c.setLineDash([]);};
 for(const o of ops){
  if(o.k==='t'){c.font=font(o.s,o.b,o.i);c.textAlign=o.a==='l'?'left':'center';if(o.o){c.strokeStyle=bg;c.lineWidth=4;c.strokeText(o.t,o.x,o.y);}c.fillStyle=o.c;c.fillText(o.t,o.x,o.y);continue;}
  c.beginPath();
  if(o.k==='p'){o.pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(o.z)c.closePath();}
  else if(o.k==='c')c.arc(o.x,o.y,o.r,0,7);else c.roundRect(o.x,o.y,o.w,o.h,o.q);
  fill(o.f);stroke(o.c,o.k==='b'?o.b:o.w,o.d);
 }
}
// A frame of the studio is always 600 x 360; the whole diagram is fitted into it.
function paint(c,s){
 const l=sheet(s),[x0,y0,x1,y1]=piece(s,l),k=Math.min(600/(x1-x0),360/(y1-y0),1.7);
 c.save();c.fillStyle=l.theme.bg;c.fillRect(0,0,600,360);c.translate(300-k*(x0+x1)/2,180-k*(y0+y1)/2);c.scale(k,k);
 c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip();
 draw(c,l.ops,l.theme.bg);c.restore();
}
// The whole sheet in its own proportions, for PNG and PDF. Browsers limit a canvas to about 16 million points on phones.
function picture(s,scale=3){
 const l=sheet(s),[x0,y0,x1,y1]=l.box,w=x1-x0,h=y1-y0,k=Math.min(scale,Math.sqrt(15e6/(w*h)),8000/Math.max(w,h)),cv=document.createElement('canvas');
 cv.width=Math.round(w*k);cv.height=Math.round(h*k);const c=cv.getContext('2d');c.fillStyle=l.theme.bg;c.fillRect(0,0,cv.width,cv.height);c.scale(k,k);c.translate(-x0,-y0);draw(c,l.ops,l.theme.bg);return {canvas:cv,w,h,k};
}
const n=v=>String(Math.round(v*100)/100);
// Colour with transparency is written as two attributes, which every SVG program reads.
const tone=(name,v)=>/^#[\da-f]{8}$/i.test(v)?{[name]:v.slice(0,7),[name+'-opacity']:n(parseInt(v.slice(7),16)/255)}:{[name]:v};
function element(o,bg){
 if(o.k==='t')return ['text',{x:n(o.x),y:n(o.y+o.s*.35),'font-size':n(o.s),'font-weight':o.b?600:500,...(o.i?{'font-style':'italic'}:{}),...(o.a==='l'?{}:{'text-anchor':'middle'}),fill:o.c,...(o.o?{stroke:bg,'stroke-width':4,'paint-order':'stroke'}:{})},o.t];
 const line={...tone('stroke',o.c),'stroke-width':n(o.k==='b'?o.b:o.w),...tone('fill',o.f||'none'),...(o.d?{'stroke-dasharray':o.d.join(' ')}:{})};
 if(o.k==='p')return [o.z?'polygon':'polyline',{points:o.pts.map(q=>n(q[0])+','+n(q[1])).join(' '),...line}];
 if(o.k==='c')return ['circle',{cx:n(o.x),cy:n(o.y),r:n(o.r),...line}];
 return ['rect',{x:n(o.x),y:n(o.y),width:n(o.w),height:n(o.h),rx:n(o.q),...line}];
}
const xml=t=>String(t).replace(/[&<>"]/g,q=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[q]));
// The file carries the width of every text, so letters of another font cannot run out of their box.
function svg(s,l,M){
 const [x0,y0,x1,y1]=l.box,d=Dijagrami.describe(s),row=(name,a,t)=>'<'+name+Object.entries(a).map(([k,v])=>' '+k+'="'+xml(v)+'"').join('')+(t===undefined?'/>':'>'+xml(t)+'</'+name+'>');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="'+NS+'" width="'+n(x1-x0)+'" height="'+n(y1-y0)+'" viewBox="'+[x0,y0,x1-x0,y1-y0].map(n).join(' ')+'" role="img" font-family="\'DM Sans\', Arial, Helvetica, sans-serif" stroke-linejoin="round" stroke-linecap="round">\n'+
  '<title>'+xml(d.title)+'</title>\n<desc>'+xml(d.rows.map(r=>r.join(': ')).join('\n'))+'</desc>\n'+row('rect',{x:n(x0),y:n(y0),width:n(x1-x0),height:n(y1-y0),fill:l.theme.bg})+'\n'+
  l.ops.map(o=>{const [name,a,t]=element(o,l.theme.bg);if(o.k==='t')Object.assign(a,{textLength:n(M(o.t,o.s,o.b)),lengthAdjust:'spacingAndGlyphs'});return row(name,a,t);}).join('\n')+'\n</svg>\n';
}
const make=(name,a={})=>{const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);return e;};
function live(l){const g=make('g');for(const o of l.ops){const [name,a,t]=element(o,l.theme.bg),e=make(name,a);if(t!==undefined)e.textContent=t;g.append(e);}return g;}
return {measure,sheet,piece,draw,paint,picture,svg,make,live};
})();
if(typeof module!=='undefined')module.exports=DijagramiPlatno;
