'use strict';
// Zajednički oblikovatelji za studije: CSV za hrvatski Excel (točka-zarez, BOM,
// decimalni zarez) i uredan zapis jednadžbi. Čista logika, bez DOM-a.
const Format13=(()=>{
 const MINUS='\u2212';
 const round=(n,d=2)=>{const r=Number(Number(n).toFixed(d));return Object.is(r,-0)?0:r;};
 // Broj za CSV: decimalni zarez, bez razdvajanja tisućica.
 const csvNumber=(n,d=2)=>String(round(n,d)).replace('.',',');
 const csvCell=v=>{
  if(typeof v==='number')return Number.isFinite(v)?csvNumber(v):'';
  const t=String(v??'');
  // Ćelije koje počinju znakom formule ne smiju se izvršiti u Excelu.
  const safe=/^[=+\-@\t\r]/.test(t)?"'"+t:t;
  return /[";\r\n]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe;
 };
 // Razdjelnik ; i decimalni zarez; BOM da Excel prepozna UTF-8.
 const csv=(header,rows)=>'\ufeff'+[header,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n')+'\r\n';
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
 const sine=(a,b,c)=>{
  const inner=round(b)===1?'x':round(b)===-1?MINUS+'x':coef(b)+'x';
  const sin='sin('+inner+')';
  return round(a)===0||round(b)===0?terms([[c,'']]):terms([[a,sin,' '],[c,'']]);
 };
 // Jednadžba za vrstu grafa 0 parabola, 1 pravac, 2 sinusoida.
 const equation=(fn,a,b,c,lhs='y')=>lhs+' = '+(fn===0?power(a,b,c):fn===1?line(a,b):sine(a,b,c));
 // LaTeX za iste jednadžbe, npr. y = x^{2} - 2.
 const latex=(fn,a,b,c,lhs='y')=>equation(fn,a,b,c,lhs).replaceAll(MINUS,'-').replace(/(\d),(\d)/g,'$1.$2').replace('x²','x^{2}').replace(/sin\(([^)]*)\)/,'\\sin($1)');
 return {latex,csv,csvCell,csvNumber,equation,power,line,sine,round};
})();
if(typeof module!=='undefined')module.exports=Format13;
