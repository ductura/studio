'use strict';
// Studio Tablica: what a cell shows and how typed text is read. Number formats are the codes of .xlsx (#,##0.00, d.m.yyyy., 0%),
// written out the Croatian way: decimal comma, thousands separated by a point, Croatian day and month names.
const TablFormat=(()=>{
 const J=TablJezgra,{isErr}=J;
 const MONTHS=['siječanj','veljača','ožujak','travanj','svibanj','lipanj','srpanj','kolovoz','rujan','listopad','studeni','prosinac'];
 const OF_MONTH=['siječnja','veljače','ožujka','travnja','svibnja','lipnja','srpnja','kolovoza','rujna','listopada','studenoga','prosinca'];
 const DAYS=['nedjelja','ponedjeljak','utorak','srijeda','četvrtak','petak','subota'],DAYS3=['ned','pon','uto','sri','čet','pet','sub'];
 const COLORS={red:'#d9534f',blue:'#3f7fd0',green:'#2f9e60',black:'',white:'',yellow:'#b8902a',magenta:'#b455a8',cyan:'#2a94a0'};
 // Formats offered on the screen; the first is the general one.
 const PRESETS=[['','Općenito'],['0','Broj bez decimala'],['0.00','Broj, 2 decimale'],['#,##0.00','Broj s tisućicama'],['#,##0.00\\ "€"','Iznos u eurima'],['0%','Postotak'],['0.00%','Postotak, 2 decimale'],
  ['d.m.yyyy.','Datum'],['dd.mm.yyyy.','Datum s nulama'],['d. mmmm yyyy.','Datum riječima'],['h:mm','Vrijeme'],['0.00E+00','Znanstveni zapis'],['@','Tekst']];

 // ---------- compiling a code ----------
 const compiled=new Map();
 // Splits at semicolons that are not quoted or escaped.
 function sections(code){
  const out=[''];for(let i=0;i<code.length;i++){
   const ch=code[i];if(ch==='"'){const j=code.indexOf('"',i+1),e=j<0?code.length-1:j;out[out.length-1]+=code.slice(i,e+1);i=e;}
   else if(ch==='\\'||ch==='_'||ch==='*'){out[out.length-1]+=code.slice(i,i+2);i++;}
   else if(ch===';')out.push('');else out[out.length-1]+=ch;
  }
  return out;
 }
 function section(code){
  const parts=[];let color='',date=false,general=false,i=0;
  const lit=v=>{if(parts.at(-1)?.t==='lit')parts.at(-1).v+=v;else parts.push({t:'lit',v});};
  while(i<code.length){
   const s=code.slice(i);let m;
   if(m=/^"([^"]*)"?/.exec(s))lit(m[1]);
   else if(m=/^\\(.)/.exec(s))lit(m[1]);
   else if(m=/^[_*]./.exec(s)){/* space of a given width or a filler: nothing to show */}
   else if(m=/^\[(h+|m+|s+)\]/i.exec(s)){parts.push({t:'sum',v:m[1].toLowerCase()});date=true;}
   else if(m=/^\[\$([^\]-]*)(-[^\]]*)?\]/.exec(s)){if(m[1])lit(m[1]);}
   else if(m=/^\[([^\]]*)\]/.exec(s)){const c=COLORS[m[1].toLowerCase()];if(c!==undefined)color=c;}
   else if(m=/^general/i.exec(s)){general=true;parts.push({t:'gen'});}
   else if(m=/^(am\/pm|a\/p)/i.exec(s)){parts.push({t:'ampm'});date=true;}
   else if(m=/^(y+|g{2,4}|m+|d+|h+|s+)/i.exec(s)){parts.push({t:'d',v:m[0].toLowerCase().replace(/^g/,'y').replace(/g/g,'y')});date=true;}
   else if(m=/^E[+-]0+/i.exec(s))parts.push({t:'exp',v:m[0].length-2,plus:m[0][1]==='+'});
   else if(m=/^[0#?]/.exec(s))parts.push({t:'num',v:m[0]});
   else if(m=/^[.,%@/]/.exec(s))parts.push({t:m[0],v:m[0]});
   else{m=[s[0]];lit(s[0]);}
   i+=m[0].length;
  }
  if(date){
   // After hours or before seconds an m means minutes. A point before zeros after seconds is a fraction, other signs are plain text.
   const only=parts.filter(q=>q.t==='d'||q.t==='sum');
   only.forEach((q,k)=>{if(q.t==='d'&&q.v[0]==='m'&&q.v.length<3&&(only[k-1]?.v[0]==='h'||only[k+1]?.v[0]==='s'))q.v=q.v.replace(/m/g,'i');});
   for(const q of parts)if(['.',',','/','num'].includes(q.t)){q.t='lit';}
  }
  return {parts,color,date,general,text:parts.some(q=>q.t==='@')};
 }
 function compile(code){
  let f=compiled.get(code);if(!f){f=sections(code).map(section);if(compiled.size>500)compiled.clear();compiled.set(code,f);}return f;
 }
 const isDate=code=>!!code&&compile(code)[0].date;

 // ---------- writing ----------
 const group=s=>s.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
 // General: at most 11 characters, as in a cell of ordinary width.
 function general(v){
  if(v===0)return '0';const a=Math.abs(v);
  if(a>=1e11||a<1e-4&&J.general(v,9).includes('E'))return J.general(v,6).includes('E')?J.general(v,6):exponent(v,5);
  const whole=a<1?1:Math.floor(Math.log10(a))+1,s=J.round(v,Math.max(0,10-whole));
  return String(s).replace('.',',');
 }
 function exponent(v,d){const [m,e]=v.toExponential(d).split('e');return m.replace(/\.?0+$/,'').replace('.',',')+'E'+e[0]+e.slice(1).padStart(2,'0');}
 function writeNumber(v,f){
  const p=f.parts,at=t=>p.findIndex(q=>q.t===t),point=at('.'),exp=p.find(q=>q.t==='exp'),first=at('num'),end=p.findLastIndex(q=>q.t==='num');
  if(first<0)return p.map(q=>q.t==='gen'?general(v):q.t==='lit'?q.v:q.t==='%'?'%':'').join('');
  if(p.some(q=>q.t==='/'))return fraction(v,p);
  const holes=p.map((q,i)=>({...q,i})).filter(q=>q.t==='num'),dot=point<0?Infinity:point,before=holes.filter(q=>q.i<dot),after=holes.filter(q=>q.i>dot&&(!exp||q.i<p.indexOf(exp)));
  for(const q of p)if(q.t==='%')v*=100;
  const last=before.at(-1)?.i??-1,commas=p.map((q,i)=>q.t===','?i:-1).filter(i=>i>=0),grouped=commas.some(i=>i>first&&i<last);
  for(const i of commas)if(i>last&&i<dot||i>end)v/=1000;
  const least=before.filter(q=>q.v==='0').length,dec=after.length;let tail='';
  if(exp){
   const step=Math.max(1,before.length);let e=v===0?0:Math.floor(Math.log10(v));if(step>1)e=Math.floor(e/step)*step;let m=J.round(v/10**e,dec);
   if(m>=10**step){e+=step;m=J.round(v/10**e,dec);}v=m;tail='E'+(e<0?'-':exp.plus?'+':'')+String(Math.abs(e)).padStart(exp.v,'0');
  }
  v=J.round(v,dec);let [a,b='']=v>=1e21?[BigInt(Math.round(v)).toString()]:v.toFixed(Math.min(dec,30)).split('.');
  for(let i=after.length-1;i>=0&&after[i].v!=='0'&&b[i]==='0';i--)b=b.slice(0,i);
  if(a==='0'&&!least)a='';a=a.padStart(least,'0');if(grouped)a=group(a);
  // Plain signs before the first and after the last digit; signs between digits are put back in their place counted from the right.
  const lit=(from,to)=>p.slice(from,to).map(q=>q.t==='lit'?q.v:q.t==='%'?'%':'').join('');
  if(before.length>1&&!grouped)for(let i=last-1,seen=1;i>first;i--){if(p[i].t==='num')seen++;else if(p[i].t==='lit'){const cut=a.length-seen;if(cut>0){a=a.slice(0,cut)+p[i].v+a.slice(cut);seen+=p[i].v.length;}}}
  return lit(0,first)+a+(b||point>=0&&after.some(q=>q.v==='0')?','+b:'')+tail+lit(end+1);
 }
 // # ?/? and # ??/??: the nearest fraction with a denominator of that many digits; a fixed denominator is kept.
 function fraction(v,p){
  const slash=p.findIndex(q=>q.t==='/'),bottom=p.slice(slash+1),n=bottom.filter(q=>q.t==='num').length,fixed=+bottom.map(q=>q.t==='lit'?q.v:'').join('').trim(),mixed=p.slice(0,slash).some((q,i)=>q.t==='lit'&&/\s/.test(q.v)&&p.slice(0,i).some(r=>r.t==='num'));
  const whole=mixed?Math.floor(v):0,rest=v-whole;let best=[0,1,Infinity];
  for(let d=fixed||1;d<=(fixed||10**Math.min(n,3)-1);d++){const t=Math.round(rest*d),e=Math.abs(rest-t/d);if(e<best[2]-1e-12)best=[t,d,e];}
  if(best[0]===best[1]&&mixed)return String(whole+1);
  return best[0]?(whole?whole+' ':'')+best[0]+'/'+best[1]:String(whole);
 }
 function writeDate(v,f){
  if(v<0||v>=2958466)return null;
  const smallest=f.parts.some(q=>q.t==='d'&&q.v[0]==='s'||q.t==='sum'&&q.v[0]==='s')?86400:f.parts.some(q=>q.v&&'hi'.includes(q.v[0])||q.t==='sum')?1440:1;
  // Rounded to the smallest unit shown, so 8:30 is not 8:29.
  const x=smallest===1?Math.floor(v):Math.floor(v*smallest+1e-6)/smallest+1e-9,[y,m,d]=J.toYmd(x),sec=Math.floor((x-Math.floor(x))*86400+1e-3),h=Math.floor(sec/3600),i=Math.floor(sec/60)%60,s=sec%60,two=n=>String(n).padStart(2,'0');
  const half=f.parts.some(q=>q.t==='ampm'),withDay=f.parts.some(q=>q.t==='d'&&q.v[0]==='d'&&q.v.length<3),k=J.weekday(x);
  return f.parts.map(q=>{
   if(q.t==='lit')return q.v;if(q.t==='ampm')return h<12?'AM':'PM';
   if(q.t==='sum'){const n=Math.floor(x*{h:24,m:1440,s:86400}[q.v[0]]+1e-6);return String(n).padStart(q.v.length,'0');}
   if(q.t!=='d')return '';const n=q.v.length;
   switch(q.v[0]){
    case 'y':return n<3?two(y%100):String(y);
    case 'm':return n===1?m:n===2?two(m):n===3?MONTHS[m-1].slice(0,3):n===5?MONTHS[m-1][0]:(withDay?OF_MONTH:MONTHS)[m-1];
    case 'd':return n===1?d:n===2?two(d):n===3?DAYS3[k]:DAYS[k];
    case 'h':{const g=half?h%12||12:h;return n>1?two(g):g;}
    case 'i':return n>1?two(i):i;
    default:return n>1?two(s):s;
   }
  }).join('');
 }
 // Value and format code -> {text, color}. A number the format cannot show (a negative date) is written as signs that say so.
 function show(v,code=''){
  if(v===null||v===undefined)return {text:''};
  if(isErr(v))return {text:v.code,error:v};
  if(typeof v==='boolean')return {text:v?'TRUE':'FALSE'};
  const f=code&&code!=='General'?compile(code):null;
  if(typeof v==='string'){const t=f&&(f[3]||f.find(q=>q.text));return {text:t?t.parts.map(q=>q.t==='@'?v:q.t==='lit'?q.v:'').join(''):v,color:f?.[3]?.color};}
  if(!f)return {text:general(v)};
  // Sections: positive; negative; zero. With one section a negative number gets a minus. A value that rounds to zero loses it.
  const k=v<0&&f.length>1?1:v===0&&f.length>2?2:0,g=f[k];
  if(g.date){const t=writeDate(v,g);return {text:t??'########',color:g.color};}
  if(g.text&&f.length===1)return {text:general(v)};
  const a=Math.abs(v),t=g.general&&g.parts.length===1?general(a):writeNumber(a,g);
  return {text:(k===0&&v<0&&/[1-9]/.test(t)?'-':'')+t,color:g.color};
 }
 // TEXT(value; code): in Croatian the code has a decimal comma and a point for thousands; the English way is understood as well.
 function textCode(code){
  const bare=code.replace(/"[^"]*"|\\./g,'');if(/[dmyhsg]/i.test(bare.replace(/general/i,'')))return code;
  const c=bare.lastIndexOf(','),p=bare.lastIndexOf('.'),thousands=i=>/^[#0]{3}(?![#0])/.test(bare.slice(i+1))&&/#[#0]*$/.test(bare.slice(0,i));
  const local=c>=0&&p>=0?c>p:c>=0?!thousands(c):p>=0&&thousands(p);
  return local?code.replace(/"[^"]*"|\\.|[.,]/g,m=>m===','?'.':m==='.'?',':m):code;
 }

 // ---------- reading what was typed ----------
 // Text from a cell or the formula line -> {raw, n: suggested format}. Throws FormulaError when a formula cannot be read.
 function read(text){
  const t=text.trim();
  if(t==='')return {raw:null};
  if(t[0]==='='&&t.length>1)return {raw:J.toFile(t)};
  if(text[0]==="'")return {raw:/^['=]/.test(text.slice(1))?text:asText(text.slice(1))};
  if(t.length>80)return {raw:asText(text)};
  if(/^(true|false)$/i.test(t))return {raw:/^t/i.test(t)};
  if(J.CODES.has(t.toUpperCase())&&t.toUpperCase()!=='#CIKLUS!')return {raw:'='+t.toUpperCase()};
  const euro=/^€\s*|\s*(€|eur)$/i.test(t),pct=/%$/.test(t),core=t.replace(/^€\s*|\s*(€|eur|%)$/gi,''),n=J.toNumber(core),decimals=/,\d/.test(core);
  // A code such as 0036512345 or a number longer than 15 digits stays text, otherwise digits would be lost.
  if(n!==null&&(/^[+-]?0\d/.test(core)||core.replace(/\D/g,'').length>15&&!/[e,]/i.test(core)))return {raw:asText(t)};
  if(n!==null){
   if(pct)return {raw:J.round(n/100,14),n:decimals?'0.00%':'0%'};
   if(euro)return {raw:n,n:'#,##0.00\\ "€"'};
   return {raw:n,n:/^[+-]?[1-9]\d{0,2}([.\s\u00a0]\d{3})+(,\d*)?$/.test(core)?decimals?'#,##0.00':'#,##0':undefined};
  }
  const d=J.readDate(t);if(d)return {raw:d.v,n:d.n};
  return {raw:asText(text)};
 }
 const asText=t=>/^['=]/.test(t)?"'"+t:t;
 // The text that brings the same content back when it is entered again.
 function edit(raw,code=''){
  if(raw===null||raw===undefined)return '';if(typeof raw==='boolean')return raw?'TRUE':'FALSE';
  if(typeof raw==='string'){if(raw[0]==='=')return J.toUi(raw);if(raw[0]==="'")return raw;const back=quiet(raw);return back===raw?raw:"'"+raw;}
  if(isDate(code)){const time=raw%1,day=Math.floor(raw)>0;if(raw>=0){const t=show(raw,(day?'d.m.yyyy.':'')+(day&&time?' ':'')+(time||!day?'h:mm:ss':'')).text;const b=J.readDate(t);if(b&&Math.abs(b.v-raw)<1e-6)return t;}}
  if(code&&/%/.test(code)){const p=J.round(raw*100,12);if(J.round(p/100,14)===raw)return J.general(p)+'%';}
  return J.general(raw);
 }
 const quiet=t=>{try{return read(t).raw;}catch{return null;}};
 return {PRESETS,MONTHS,isDate,show,textCode,read,edit,general};
})();
if(typeof module!=='undefined')module.exports=TablFormat;
