// Zajednički oblikovatelji za studije: CSV za hrvatski Excel (točka-zarez, BOM,
// decimalni zarez) i uredan zapis jednadžbi. Čista logika, bez DOM-a.
export const Format13=(()=>{
 const MINUS='\u2212';
 const round=(n,d=2)=>{const r=Number(Number(n).toFixed(d));return Object.is(r,-0)?0:r;};
 // Broj za CSV: decimalni zarez, bez razdvajanja tisućica. d: broj decimala; null: puna preciznost (vlastiti podaci);
 // negativan: toliko značajnih znamenaka (rezultati, da mali p i male veličine ne postanu 0).
 const csvNumber=(n,d=2)=>String(d===null?n:d<0?Number(n.toPrecision(-d)):round(n,d)).replace('.',',');
 const csvCell=(v,d=2)=>{
  if(typeof v==='number')return Number.isFinite(v)?csvNumber(v,d):'';
  const t=String(v??'');
  // Ćelije koje počinju znakom formule ne smiju se izvršiti u Excelu.
  const safe=/^[=+\-@\t\r]/.test(t)?"'"+t:t;
  return /[";\r\n]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe;
 };
 // Razdjelnik ; i decimalni zarez; BOM da Excel prepozna UTF-8.
 const csv=(header,rows,d=2)=>'\ufeff'+[header,...rows].map(r=>r.map(v=>csvCell(v,d)).join(';')).join('\r\n')+'\r\n';
 const coef=n=>String(round(n)).replace('.',',');
 // Članovi oblika [koeficijent, ostatak]; vraća "x² − 2" bez 1x, bez 0x i bez "+ -".
 function terms(list){
  let out='';
  for(const [k,t,gap=''] of list){
   const v=round(k);if(v===0)continue;
   const a=Math.abs(v),body=t?(a===1?t:coef(a)+gap+t):coef(a);
   out+=out?(v<0?' '+MINUS+' ':' + ')+body:(v<0?MINUS:'')+body;
  }
  return out||'0';
 }
 const power=(a,b,c)=>terms([[a,'x²'],[b,'x'],[c,'']]);
 const line=(a,b)=>terms([[a,'x'],[b,'']]);
 const arg=b=>round(b)===1?'x':round(b)===-1?MINUS+'x':coef(b)+'x';
 // Sinus i kosinus: a sin(bx) + c; za a=0 ili b=0 (sinus) ostaje samo c.
 const trig=(name,flat)=>(a,b,c)=>flat(a,b)?terms([[c,'']]):terms([[a,name+'('+arg(b)+')',' '],[c,'']]);
 const sine=trig('sin',(a,b)=>round(a)===0||round(b)===0);
 const cosine=(a,b,c)=>round(a)===0?terms([[c,'']]):terms([[a,'cos('+arg(b)+')',' '],[c,'']]);
 // Eksponencijalna a e^(bx) + c; za b=0 je e^0=1 pa ostaje a + c.
 const expo=(a,b,c)=>round(a)===0?terms([[c,'']]):round(b)===0?terms([[a+c,'']]):terms([[a,'e^('+arg(b)+')'],[c,'']]);
 // Logaritam a ln(x + b) + c, definiran za x > -b.
 const logn=(a,b,c)=>{
  const shift=round(b),inner=shift===0?'x':'x '+(shift<0?MINUS:'+')+' '+coef(Math.abs(shift));
  return round(a)===0?terms([[c,'']]):terms([[a,'ln('+inner+')',' '],[c,'']]);
 };
 const FORMS=[power,line,sine,()=>'',expo,logn,cosine];
 // Vrijednost grafa u točki x; NaN gdje funkcija nije definirana (logaritam) ili nije konačna.
 function value(fn,a,b,c,x){
  const v=fn===0?a*x*x+b*x+c:fn===1?a*x+b:fn===2?a*Math.sin(b*x)+c:fn===4?a*Math.exp(b*x)+c:fn===5?(x+b>0?a*Math.log(x+b)+c:NaN):fn===6?a*Math.cos(b*x)+c:NaN;
  return Number.isFinite(v)?v:NaN;
 }
 // Opis područja definicije ("" ako je svuda), npr. "x > 2".
 const domain=(fn,b)=>fn===5?'x > '+coef(-b).replace('-',MINUS):'';
 // Jednadžba za vrstu grafa: 0 parabola, 1 pravac, 2 sinusoida, 4 eksponencijalna, 5 logaritamska, 6 kosinusoida.
 const equation=(fn,a,b,c,lhs='y')=>lhs+' = '+(FORMS[fn]||sine)(a,b,c);
 // LaTeX za iste jednadžbe, npr. y = x^{2} - 2.
 const latex=(fn,a,b,c,lhs='y')=>equation(fn,a,b,c,lhs).replaceAll(MINUS,'-').replace(/(\d),(\d)/g,'$1.$2').replace('x²','x^{2}').replace(/e\^\(([^)]*)\)/g,'e^{$1}').replace(/\b(sin|cos|ln)\(/g,'\\$1(');
 // Miješanje boja. Pigment: model crvena-žuta-plava (RYB), pa plava i žuta daju zelenu,
 // kao u stvarnoj boji; svjetlo: obično RGB miješanje. Ulaz i izlaz su "#rrggbb".
 const unhex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 const tohex=v=>'#'+v.map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
 function rgb2ryb([r,g,b]){
  const w=Math.min(r,g,b);r-=w;g-=w;b-=w;const mg=Math.max(r,g,b);
  let y=Math.min(r,g);r-=y;g-=y;
  if(b&&g){b/=2;g/=2;}
  y+=g;b+=g;
  const my=Math.max(r,y,b);if(my){const n=mg/my;r*=n;y*=n;b*=n;}
  return [r+w,y+w,b+w];
 }
 function ryb2rgb([r,y,b]){
  const w=Math.min(r,y,b);r-=w;y-=w;b-=w;const my=Math.max(r,y,b);
  let g=Math.min(y,b);y-=g;b-=g;
  if(b&&g){b*=2;g*=2;}
  r+=y;g+=y;
  const mg=Math.max(r,g,b);if(mg){const n=my/mg;r*=n;g*=n;b*=n;}
  return [r+w,g+w,b+w];
 }
 const lerp=(p,q,t)=>p.map((v,i)=>v*(1-t)+q[i]*t);
 const mixLight=(a,b,pct)=>tohex(lerp(unhex(a),unhex(b),pct/100));
 const mixPigment=(a,b,pct)=>tohex(ryb2rgb(lerp(rgb2ryb(unhex(a)),rgb2ryb(unhex(b)),pct/100)));
 return {mixLight,mixPigment,latex,csv,csvCell,csvNumber,equation,power,line,sine,cosine,expo,logn,value,domain,round};
})();
