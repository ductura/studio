'use strict';
// Zvuk uz bilješke (P-089): veza bilješke i zvuka. Čiste funkcije, bez DOM-a.
// Načelo: trenutak je poznat samo ako slijedi iz zapisa. Kad nije jednoznačan, rezultat je null i sučelje kaže da veze nema.
const ZvukKarta=(()=>{
 const NONE=NaN,TAIL=1500;
 // Trenutak po satu → mjesto u zvuku {rec, part, t}. Snimke: [{id, parts:[{start, sure, end, bytes, ms?}]}]; ms je stvarno trajanje zvuka.
 // Iza `sure` komadi su kasnili, pa sat vrijedi samo ako je zvuka doista onoliko koliko je prošlo vremena.
 // Dva dijela koja pokrivaju isti trenutak (sat vraćen unatrag) ne daju odgovor.
 const reach=p=>Number.isFinite(p.ms)&&Math.abs(p.ms-(p.end-p.start))<=TAIL?p.end:p.sure;
 function moment(recs,at){
   if(!Number.isFinite(at))return null;
   let hit=null;
   for(const rec of recs)for(const [part,p] of rec.parts.entries()){
     if(!p.bytes||at<p.start||at>reach(p))continue;
     if(hit)return null;
     hit={rec:rec.id,part,t:Number.isFinite(p.ms)?Math.min(at-p.start,p.ms):at-p.start};
   }
   return hit;
 }
 // Mjesto u zvuku → trenutak po satu, ili null iza sigurnog dijela.
 function wall(p,t){const at=p.start+t;return t>=0&&at<=reach(p)?at:null;}

 // Vrijeme nastanka svakog znaka teksta. Izmjene su razlike HTML-a, pa bi oblikovanje, novi odlomak ili „Poništi” naizgled
 // napisali tekst iznova. Ovdje se vrijeme prenosi kad vidljivi tekst ostaje isti, a „Poništi” i „Ponovi” vraćaju ranije stanje.
 const LT=60,GT=62;
 // Brisanje retka ili stupca ostavlja ćelije koje su već zapisane, a razlika HTML-a ih prikaže kao nov tekst. Zato se tablica čita po
 // ćelijama: from i to su rubovi tablice u starom tekstu, add je nova tablica, a map daje [mjesto u add, duljina, moguća stara mjesta].
 const cells=html=>html.split('<tr>').slice(1).reduce((o,row)=>{
   const list=[];let at=o.at;
   for(const m of row.matchAll(/<t[hd]>(.*?)<\/t[hd]>/gs))list.push({at:at+m.index+4,text:m[1]});
   o.rows.push(list);o.at+=row.length+4;return o;
 },{rows:[],at:html.indexOf('<tr>')+4}).rows;
 // Jedina tablica koja se promijenila, kad je sve izvan nje isto.
 function changed(old,now){
   const find=h=>[...h.matchAll(/<table>.*?<\/table>/gs)],a=find(old),b=find(now);
   if(!a.length||a.length!==b.length)return null;
   const i=a.findIndex((m,k)=>m[0]!==b[k][0]);
   if(i<0||a[i].index!==b[i].index||old.slice(0,a[i].index)!==now.slice(0,b[i].index)||old.slice(a[i].index+a[i][0].length)!==now.slice(b[i].index+b[i][0].length))return null;
   return [a[i],b[i],cells(a[i][0]),cells(b[i][0])];
 }
 // Lijepljenje u više ćelija: ćelije ostaju na svom mjestu, a tablica može samo narasti dolje i desno. map: [mjesto u add, duljina,
 // staro mjesto, stara duljina]. Bez ovoga bi razlika HTML-a i netaknute ćelije između zalijepljenih prikazala kao nov tekst.
 function tableFill(old,now){
   const c=changed(old,now);if(!c)return null;const [a,b,was,is]=c;
   if(is.length<was.length||was.some((l,y)=>is[y].length<l.length))return null;
   return {from:a.index,to:a.index+a[0].length,add:b[0],map:is.flatMap((l,y)=>l.map((q,x)=>{const o=was[y]?.[x];return [q.at,q.text.length,a.index+(o?.at??0),o?.text.length??0];}))};
 }
 function tableCut(old,now){
   const c=changed(old,now);if(!c)return null;const [a,b,was,is]=c;
   const row=was.length===is.length+1,n=row?was.length:was[0]?.length||0,ways=[];
   if(!row&&was.length!==is.length)return null;
   for(let k=0;k<n;k++){
     const left=row?was.filter((_,y)=>y!==k):was.map(l=>l.filter((_,x)=>x!==k));
     if(left.every((l,y)=>l.length===is[y].length&&l.every((c,x)=>c.text===is[y][x].text)))ways.push(left);
   }
   if(!ways.length)return null;
   return {from:a.index,to:a.index+a[0].length,add:b[0],map:is.flatMap((l,y)=>l.map((c,x)=>[c.at,c.text.length,ways.map(w=>a.index+w[y][x].at)]))};
 }
 function trace(){
   let cap=4096,len=0,chars=new Uint16Array(cap),times=new Float64Array(cap);
   const log=[];// za vraćanje: {pos, add, chars, times} (što je izmjena uklonila)
   function room(n){
     if(n<=cap)return;
     while(cap<n)cap*=2;
     const c=new Uint16Array(cap),t=new Float64Array(cap);c.set(chars.subarray(0,len));t.set(times.subarray(0,len));chars=c;times=t;
   }
   function splice(pos,del,c,t){
     room(len-del+c.length);
     chars.copyWithin(pos+c.length,pos+del,len);times.copyWithin(pos+c.length,pos+del,len);
     chars.set(c,pos);times.set(t,pos);len+=c.length-del;
   }
   // Je li mjesto pos usred oznake: vraća početak oznake, inače pos.
   function tagStart(pos){for(let i=pos-1;i>=0&&i>pos-90;i--){if(chars[i]===GT)return pos;if(chars[i]===LT)return i;}return pos;}
   function visible(c){const out=[];let tag=false;for(let i=0;i<c.length;i++){if(c[i]===LT)tag=true;else if(c[i]===GT)tag=false;else if(!tag)out.push(i);}return out;}
   const equal=(a,ai,b,bi)=>a[ai]===b[bi];
   // Vidljivi znakovi kojima se početak i kraj ne mijenjaju: keep su parovi [novo mjesto, staro mjesto], fresh su nova mjesta između.
   function carry(oldC,newC){
     const a=visible(oldC),b=visible(newC),m=Math.min(a.length,b.length),keep=[];let p=0,q=0;
     while(p<m&&equal(oldC,a[p],newC,b[p])){keep.push([b[p],a[p]]);p++;}
     while(q<m-p&&equal(oldC,a[a.length-1-q],newC,b[b.length-1-q])){q++;keep.push([b[b.length-q],a[a.length-q]]);}
     return {keep,fresh:b.slice(p,b.length-q)};
   }
   const state=()=>({c:chars.slice(0,len),t:times.slice(0,len)});
   // Zapis za vraćanje kad se s izmjenom na mjestu pos (dodano n znakova) promijenilo i vrijeme znakova oko nje.
   function remember(kind,was,pos,n){
     let lo=0,tail=0;const all=was.c.length;
     while(lo<pos&&Object.is(was.t[lo],times[lo]))lo++;
     while(tail<len-pos-n&&Object.is(was.t[all-1-tail],times[len-1-tail]))tail++;
     log.push({kind,pos:lo,add:len-tail-lo,chars:was.c.slice(lo,all-tail),times:was.t.slice(lo,all-tail)});
   }
   // Stanje od ranije koje je jednako tekstu nakon izmjene (Poništi/Ponovi): unatrag kroz zapis, na kopiji.
   function restore(target){
     const back={c:chars.slice(0,len),t:times.slice(0,len)};
     for(let i=log.length-1,steps=0;i>=0&&steps<600;i--,steps++){
       const l=log[i],n=back.c.length-l.add+l.chars.length,c=new Uint16Array(n),t=new Float64Array(n);
       c.set(back.c.subarray(0,l.pos));c.set(l.chars,l.pos);c.set(back.c.subarray(l.pos+l.add),l.pos+l.chars.length);
       t.set(back.t.subarray(0,l.pos));t.set(l.times,l.pos);t.set(back.t.subarray(l.pos+l.add),l.pos+l.chars.length);
       back.c=c;back.t=t;
       if(n===target.length&&c.every((x,k)=>x===target[k]))return t;
     }
     return null;
   }
   // Tekst izrezan pa zalijepljen drugdje zadržava vrijeme kad je napisan.
   function moved(all,c){
     const text=all.slice();
     while(text.length&&c[text[0]]===32)text.shift();while(text.length&&c[text.at(-1)]===32)text.pop();
     if(!text.length)return null;
     for(let i=log.length-1,steps=0;i>=0&&steps<60;i--,steps++){
       const l=log[i];if(l.kind!=='deleteByCut')continue;
       const v=visible(l.chars);
       for(let from=0;from+text.length<=v.length;from++){
         let k=0;while(k<text.length&&equal(l.chars,v[from+k],c,text[k]))k++;
         if(k===text.length)return new Map(text.map((x,j)=>[x,l.times[v[from+j]]]));
       }
     }
     return null;
   }
   const text=()=>{let s='';for(let i=0;i<len;i+=8192)s+=String.fromCharCode(...chars.subarray(i,Math.min(len,i+8192)));return s;};
   function push(e){
     if(e.kind==='format'&&e.del>e.add.length){
       const old=text(),cut=old.includes('<table>')&&tableCut(old,old.slice(0,e.pos)+e.add+old.slice(e.pos+e.del));
       if(cut){
         const c=Uint16Array.from(cut.add,x=>x.charCodeAt(0)),t=new Float64Array(c.length).fill(NONE);
         // Ako su dva retka ili stupca ista, ne zna se koji je obrisan: vrijeme ostaje samo gdje bi oba dala isto.
         for(const [at,n,from] of cut.map)for(let i=0;i<n;i++){const v=times[from[0]+i];if(from.every(f=>Object.is(times[f+i],v)))t[at+i]=v;}
         log.push({kind:e.kind,pos:cut.from,add:c.length,chars:chars.slice(cut.from,cut.to),times:times.slice(cut.from,cut.to)});
         splice(cut.from,cut.to-cut.from,c,t);return;
       }
     }
     if(!['format','undo','redo'].includes(e.kind)&&/<\/?t[hdr]>/.test(e.add)){
       const old=text(),put=old.includes('<table>')&&tableFill(old,old.slice(0,e.pos)+e.add+old.slice(e.pos+e.del));
       if(put){
         const c=Uint16Array.from(put.add,x=>x.charCodeAt(0)),t=new Float64Array(c.length).fill(NONE),own=['example','import'].includes(e.kind)?NONE:e.at;
         for(const [at,n,from,m] of put.map){
           const now=c.slice(at,at+n),{keep,fresh}=carry(chars.subarray(from,from+m),now);
           for(const [i,j] of keep)t[at+i]=times[from+j];
           // Izrezane pa zalijepljene ćelije nisu tada napisane, a koja je koja ne zna se uvijek: vremena nema.
           const cut=e.kind==='paste'&&moved(fresh,now),v=cut?NONE:own;for(const i of fresh)t[at+i]=v;
           if(e.kind==='paste'&&!cut&&fresh.length)for(const [i] of keep)t[at+i]=own;// zalijepljena je cijela ćelija, i znakovi koje dijeli sa starom
         }
         log.push({kind:e.kind,pos:put.from,add:c.length,chars:chars.slice(put.from,put.to),times:times.slice(put.from,put.to)});
         splice(put.from,put.to-put.from,c,t);return;
       }
     }
     const add=new Uint16Array(e.add.length);for(let i=0;i<add.length;i++)add[i]=e.add.charCodeAt(i);
     const t=new Float64Array(add.length).fill(NONE);
     const own=['example','import'].includes(e.kind)?NONE:e.at;let whole=null;
     const removed={kind:e.kind,pos:e.pos,add:add.length,chars:chars.slice(e.pos,e.pos+e.del),times:times.slice(e.pos,e.pos+e.del)};
     if(e.kind==='undo'||e.kind==='redo'){// i kad je „Poništi” samo obrisalo znak: vremena izvan izmjene mogu biti druga
       const target=new Uint16Array(len-e.del+add.length);
       target.set(chars.subarray(0,e.pos));target.set(add,e.pos);target.set(chars.subarray(e.pos+e.del,len),e.pos+add.length);
       const old=restore(target);
       if(old){const before=state();splice(e.pos,e.del,add,t);times.set(old,0);remember(e.kind,before,e.pos,add.length);return;}
     }
     if(add.length){
       // Razlika smije početi ili završiti usred oznake (<p> → <h1>), pa se obje strane šire do ruba oznake.
       const from=tagStart(e.pos),lead=chars.slice(from,e.pos);
       let to=e.pos+e.del,inside=false;
       {const s=tagStart(to);inside=s<to&&s>=0&&chars[s]===LT;}
       const stop=to;if(inside)while(to<len&&chars[to-1]!==GT)to++;
       const tail=chars.slice(stop,to),oldC=chars.slice(from,to),oldT=times.slice(from,to);
       const newC=new Uint16Array(lead.length+add.length+tail.length);newC.set(lead);newC.set(add,lead.length);newC.set(tail,lead.length+add.length);
       const {keep,fresh}=carry(oldC,newC),put=(i,v)=>{const k=i-lead.length;if(k>=0&&k<t.length)t[k]=v;};
       for(const [i,j] of keep)put(i,oldT[j]);
       const undo=['undo','redo','format'].includes(e.kind);// oblikovanje ne piše nov tekst
       const was=fresh.length&&e.kind==='paste'?moved(fresh,newC):null;
       for(const i of fresh)put(i,was?.has(i)?was.get(i):undo?NONE:own);
       // Razlika 1200 → 1250 je jedan znak, a zalijepljena je cijela vrijednost: vrijeme lijepljenja ima cijela riječ.
       if(e.kind==='paste'&&!was&&fresh.length)whole=[from+fresh[0],from+fresh.at(-1)];
     }
     const before=whole&&state();
     splice(e.pos,e.del,add,t);
     if(whole){
       const solid=i=>i>=0&&i<len&&chars[i]!==LT&&chars[i]!==GT&&chars[i]>32&&chars[i]!==160,letter=i=>/[\p{L}\p{N}]/u.test(String.fromCharCode(chars[i]));
       let [a,b]=whole;if(letter(a))while(solid(a-1))a--;if(letter(b))while(solid(b+1))b++;
       times.fill(own,a,whole[0]);times.fill(own,whole[1]+1,b+1);
       remember(e.kind,before,e.pos,add.length);return;
     }
     log.push(removed);
   }
   // Vidljivi tekst i vrijeme po znaku; &amp; je jedan znak, a znak širine nula se ne broji (isto kao Versions.origin).
   function read(){
     let text='';const at=[];
     for(let i=0;i<len;){
       if(chars[i]===LT){while(i<len&&chars[i]!==GT)i++;i++;continue;}
       if(chars[i]===0x200b){i++;continue;}
       if(chars[i]===38){
         let j=i;while(j<len&&chars[j]!==59&&j-i<8)j++;
         const s=String.fromCharCode(...chars.subarray(i,j+1)),v={'&amp;':'&','&lt;':'<','&gt;':'>'}[s];
         if(s==='&#8203;'){i=j+1;continue;}
         if(v){text+=v;at.push(times[i]);i=j+1;continue;}
       }
       text+=String.fromCharCode(chars[i]);at.push(times[i]);i++;
     }
     return {text,at};
   }
   return {push,read,get html(){return text();}};
 }
 // Riječi s vremenom: početak pisanja većine znakova. Znakovi s razmakom do TOGETHER pisani su zajedno; jedno zajedničko slovo ne daje
 // novoj riječi vrijeme one preko koje je napisana, a ispravak slova ne seli riječ. Kad nijedna skupina nema polovicu riječi ili ih
 // dvije imaju jednako, vremena nema. Granice odlomaka daje `breaks` (indeksi u tekstu).
 const TOGETHER=5000;
 function origin(known,length){
   const l=known.sort((a,b)=>a-b),groups=[];
   for(const [i,v] of l.entries())if(i&&v-l[i-1]<=TOGETHER)groups.at(-1).n++;else groups.push({at:v,n:1});
   const [a,b]=groups.sort((x,y)=>y.n-x.n);return a&&a.n*2>=length&&a.n!==b?.n?a.at:null;
 }
 function words(text,at,breaks=new Set()){
   const out=[];let from=-1;
   const end=to=>{
     if(from<0)return;
     out.push({from,to,at:origin(at.slice(from,to).filter(Number.isFinite),to-from)});from=-1;
   };
   for(let i=0;i<=text.length;i++){
     if(breaks.has(i))end(i);
     if(i===text.length||/\s/.test(text[i]))end(i);else if(from<0)from=i;
   }
   return out;
 }
 // Potez pod dodirom: najbliži, a od podjednakih onaj na vrhu. Točku koju je kasnije prekrila gumica ne nudi.
 // Vrijeme je vrijeme te točke poteza, ne početka.
 function stroke(strokes,x,y,tolerance){
   let best=null;
   for(let i=strokes.length-1;i>=0;i--){
     const s=strokes[i];if(s.tool==='eraser'||s.media||!s.p?.length)continue;
     let d=Infinity,at=0,px=0,py=0;
     for(let j=0;j<s.p.length;j++){
       const a=s.p[Math.max(0,j-1)],b=s.p[j],dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy;
       const k=n?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/n)):0,qx=a[0]+k*dx,qy=a[1]+k*dy,h=Math.hypot(x-qx,y-qy);
       if(h<d){d=h;at=s.at+(a[2]||0)+k*((b[2]||0)-(a[2]||0));px=qx;py=qy;}
     }
     d=Math.max(0,d-(s.w||1)/2);
     if(d>tolerance||best&&d>=best.d-.5)continue;
     const gone=strokes.some((e,j)=>j>i&&e.tool==='eraser'&&(e.layer??1)===(s.layer??1)&&e.p.some((b,k)=>{
       const a=e.p[Math.max(0,k-1)],dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy,u=n?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/n)):0;
       return Math.hypot(px-a[0]-u*dx,py-a[1]-u*dy)<=(e.w||1)/2;
     }));
     if(!gone)best={d,s,at:Math.round(at)};
   }
   return best;
 }
 // Bilješke redom nastanka: riječi i potezi s razmakom do GAP spajaju se u jednu. Za skok na prethodnu i sljedeću te oznake na traci.
 const GAP=4000;
 function notes(list,strokes,recs){
   const rows=[...list.filter(w=>w.at!==null).map(w=>({kind:'text',at:w.at,end:w.at,from:w.from,to:w.to})),
     ...strokes.filter(s=>s.tool!=='eraser'&&!s.media).map(s=>({kind:'ink',at:s.at,end:s.at+(s.p.at(-1)?.[2]||0),sheet:s.sheet||1}))].sort((a,b)=>a.at-b.at);
   const out=[];
   for(const r of rows){
     const m=moment(recs,r.at);if(!m)continue;
     const l=out.at(-1);
     if(l&&l.kind===r.kind&&l.rec===m.rec&&l.part===m.part&&l.sheet===r.sheet&&r.at-l.end<=GAP&&(r.kind==='ink'||r.from>=l.to&&r.from-l.to<=2)){l.end=Math.max(l.end,r.end);if(r.kind==='text')l.to=r.to;}
     else out.push({...r,...m});
   }
   return out;
 }
 return {moment,wall,trace,words,stroke,notes};
})();
if(typeof module!=='undefined')module.exports=ZvukKarta;
