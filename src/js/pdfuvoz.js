'use strict';
/* global PdfJs17 */
// P-081: uvoz PDF-a kao listova za pisanje i izvoz listova s rukopisom u PDF. Datoteka se čita samo na uređaju (js/pdfjs.js).
// U rad ulaze slike stranica, ne izvorni PDF: rad se otvara, kopira i izvozi bez biblioteke za čitanje PDF-a.
const Pdf17=(()=>{
 // Zbroj slika (znakova data URL-a) po bilješci: toliko stane u kopiju bilježnice (40 MB po radu) i u šifriranu kopiju (48 MB).
 const GRANICE={datoteka:50e6,stranica:100,slike:28e6,dulja:2200,duljaJedinica:842};
 const broj=n=>n+' '+(n%10===1&&n%100!==11?'stranica':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'stranice':'stranica');
 const PORUKE={
   datoteka:'PDF je veći od 50 MB. Podijeli ga na manje dijelove pa uvezi svaki posebno.',
   vrsta:'Ovo nije PDF. Odaberi datoteku .pdf.',
   ostecen:'PDF je oštećen ili nepotpun i ne može se otvoriti. Dohvati ga ponovno iz izvora pa pokušaj opet.',
   lozinka:'PDF je zaključan lozinkom i nije otvoren.',
   stranice:'Nijedna odabrana stranica ne može se prikazati: oštećene su ili prevelike.',
   prostor:'Na uređaju nema dovoljno mjesta za ove stranice. Oslobodi prostor ili odaberi manje stranica.',
   modul:'Čitač PDF-a nije se učitao. Ako si izvan mreže, spoji se jednom pa pokušaj ponovno.',
 };

 // ----- slika stranice -----
 const TABLICA=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
 function crc(bytes){let c=0xffffffff;for(const b of bytes)c=TABLICA[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
 // Tekst i crteži imaju malo boja: 16 razina po kanalu, a boja u paleti je prosjek stvarnih boja te skupine (podloga ostaje točna).
 // Vraća null kad stranica ima previše boja ili prijelaze koji bi se vidjeli kao pruge (fotografije, gradijenti).
 function paleta({data,width,height}){
   const mjesto=new Int16Array(4096).fill(-1),r=[],g=[],b=[],n=[],kv=[],polje=new Uint8Array(width*height);
   for(let i=0,j=0;i<data.length;i+=4,j++){
     const R=data[i],G=data[i+1],B=data[i+2],k=((R+8)/17|0)<<8|((G+8)/17|0)<<4|((B+8)/17|0);
     let m=mjesto[k];
     if(m<0){if(n.length===256)return null;m=mjesto[k]=n.length;r.push(0);g.push(0);b.push(0);n.push(0);kv.push(0);}
     r[m]+=R;g[m]+=G;b[m]+=B;n[m]++;kv[m]+=R*R+G*G+B*B;polje[j]=m;
   }
   let greska=0;
   for(let m=0;m<n.length;m++)greska+=kv[m]-(r[m]*r[m]+g[m]*g[m]+b[m]*b[m])/n[m];
   if(greska/polje.length>8)return null;
   return {polje,boje:Uint8Array.from(n.flatMap((c,m)=>[r[m]/c,g[m]/c,b[m]/c].map(Math.round))),width,height};
 }
 async function indeksiraniPng({polje,boje,width,height}){
   const pola=boje.length<=48,red=pola?Math.ceil(width/2):width,sirovo=new Uint8Array((red+1)*height);
   for(let y=0;y<height;y++){
     const od=y*width,na=y*(red+1)+1;
     if(!pola)sirovo.set(polje.subarray(od,od+width),na);
     else for(let x=0;x<width;x++)sirovo[na+(x>>1)]|=polje[od+x]<<(x&1?0:4);
   }
   const zlib=new Uint8Array(await new Response(new Blob([sirovo]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
   const dijelovi=[Uint8Array.of(137,80,78,71,13,10,26,10)];
   const dio=(ime,sadrzaj)=>{
     const x=new Uint8Array(sadrzaj.length+12),v=new DataView(x.buffer);
     v.setUint32(0,sadrzaj.length);for(let i=0;i<4;i++)x[4+i]=ime.charCodeAt(i);
     x.set(sadrzaj,8);v.setUint32(sadrzaj.length+8,crc(x.subarray(4,sadrzaj.length+8)));dijelovi.push(x);
   };
   const glava=new Uint8Array(13),v=new DataView(glava.buffer);
   v.setUint32(0,width);v.setUint32(4,height);glava[8]=pola?4:8;glava[9]=3;
   dio('IHDR',glava);dio('PLTE',boje);dio('IDAT',zlib);dio('IEND',new Uint8Array(0));
   return new Blob(dijelovi,{type:'image/png'});
 }
 const uBlob=(canvas,vrsta,kvaliteta)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('slika')),vrsta,kvaliteta));
 const uUrl=blob=>new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>reject(f.error);f.readAsDataURL(blob);});
 async function slika(canvas){
   const p=typeof CompressionStream!=='undefined'&&paleta(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height));
   if(p)return uUrl(await indeksiraniPng(p));
   const png=await uBlob(canvas,'image/png');
   if(png.size<250000)return uUrl(png);
   const jpg=await uBlob(canvas,'image/jpeg',.85);
   return uUrl(jpg.type==='image/jpeg'&&jpg.size<png.size?jpg:png);
 }
 async function medij(pdf,n){
   const {canvas,w,h}=await pdf.stranica(n,GRANICE.dulja);
   try{
     const u=Math.max(w,h)/GRANICE.duljaJedinica,m={kind:'image',src:await slika(canvas),page:n,w:Math.max(1,w/u),h:Math.max(1,h/u),u};
     return Media.validate(m);
   }finally{canvas.width=canvas.height=1;}
 }

 // ----- uvoz -----
 function lozinka(box,still,ponovno){
   return new Promise((resolve,reject)=>{
     const form=el('form','',box,'pdfLozinka'),label=el('label','Lozinka PDF-a',form),input=el('input','',label);
     input.type='password';input.autocomplete='off';
     const note=el('small',ponovno?'Lozinka nije točna. Pokušaj ponovno.':'PDF je zaključan. Lozinka se koristi samo za otvaranje i ne sprema se.',form);
     note.setAttribute('role','status');
     const go=el('button','Otključaj',form,'primary');go.type='submit';
     const sat=setInterval(()=>{if(!still())kraj(reject);},400);
     function kraj(f,v){clearInterval(sat);form.remove();f(v);}
     form.onsubmit=e=>{e.preventDefault();if(input.value)kraj(resolve,input.value);};
     input.focus();
   });
 }
 async function uvoz(f){
   const box=modal('Uvezi PDF','external');
   el('strong',f.name,box,'externalTitle');
   const state=el('small','Čitam PDF na uređaju…',box);state.setAttribute('role','status');
   const still=()=>dialog.open&&state.isConnected;
   let pdf=null;
   const kraj=()=>{pdf?.zatvori();pdf=null;};
   const pogreska=e=>{kraj();if(!still())return;state.textContent=PORUKE[e.message]||PORUKE.ostecen;btn('Odaberi drugi PDF',()=>pickFile('pdf'));btn('Odustani',close,'minor');};
   dialog.addEventListener('close',kraj,{once:true});
   try{
     if(f.size>GRANICE.datoteka)throw Error('datoteka');
     const data=new Uint8Array(await f.arrayBuffer());
     if(!String.fromCharCode(...data.subarray(0,1024)).includes('%PDF-'))throw Error('vrsta');
     const hash=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join(''):null;
     await Ucitavanje.treba('pdfjs').catch(()=>{throw Error('modul');});
     pdf=await PdfJs17.otvori(data,{lozinka:p=>lozinka(box,still,p)});
     if(!still())return kraj();
     odabir(f,pdf,hash,{box,state,still,pogreska,kraj});
   }catch(e){pogreska(e);}
 }
 function odabir(f,pdf,hash,{box,state,still,pogreska,kraj}){
   const ukupno=pdf.broj;
   state.textContent='PDF ima '+broj(ukupno)+'. Svaka postaje list po kojem možeš pisati.';
   const redak=el('div','',box,'pdfRaspon'),polje=(ime,v)=>{
     const l=el('label',ime,redak),i=el('input','',l);i.type='number';i.inputMode='numeric';i.min=1;i.max=ukupno;i.value=v;i.oninput=provjeri;return i;
   };
   const od=polje('Od stranice',1),doStr=polje('Do stranice',Math.min(ukupno,GRANICE.stranica));
   redak.hidden=ukupno===1;
   const note=el('small','',box);note.setAttribute('role','status');
   const preview=el('div','',box,'importView');
   const go=btn('Uvezi',kreni,'primary'),stop=btn('Odustani',close,'minor');
   const raspon=()=>{
     const a=Number(od.value),b=Number(doStr.value);
     return Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&b>=a&&b<=ukupno?[a,b]:null;
   };
   function provjeri(){
     const r=raspon(),n=r?r[1]-r[0]+1:0;
     go.disabled=!r||n>GRANICE.stranica;
     go.textContent=go.disabled?'Uvezi':'Uvezi '+broj(n);
     note.textContent=!r?'Upiši raspon od 1 do '+ukupno+'.':n>GRANICE.stranica?'Odjednom najviše '+GRANICE.stranica+' stranica. Ostatak uvezi kao drugu bilješku.':
       ukupno>GRANICE.stranica?'U jednu bilješku stane '+GRANICE.stranica+' stranica. Ostatak uvezi kao drugu bilješku.':
       'U bilješku ulazi slika svake stranice. Poveznice, skripte i privici iz PDF-a se ne uvoze.';
   }
   provjeri();
   const prva=medij(pdf,1);prva.catch(()=>{});
   prva.then(async m=>{await Media.prepare(m);if(still()&&preview.isConnected)preview.append(sketchCanvas([Media.stampPage(m,0,1)],1,660));}).catch(()=>{});
   async function kreni(){
     const [a,b]=raspon(),gotove=[],lose=[];let zbroj=0,puna=0;
     redak.remove();preview.remove();note.remove();go.disabled=true;go.hidden=true;
     const bar=el('progress','',box,'pdfTijek');bar.max=b-a+1;bar.value=0;bar.setAttribute('aria-label','Uvoz stranica');
     for(let n=a;n<=b;n++){
       if(!still())return kraj();
       state.textContent='Pripremam stranicu '+n+' od '+b+'…';
       try{
         const m=await (n===1?prva:medij(pdf,n));
         if(zbroj+m.src.length>GRANICE.slike){puna=n;break;}
         zbroj+=m.src.length;gotove.push(m);
       }catch{
         lose.push(n);
         if(lose.length>=3&&lose.at(-3)===n-2){for(let k=n+1;k<=b;k++)lose.push(k);break;}
       }
       bar.value=n-a+1;
     }
     kraj();if(!still())return;
     bar.remove();stop.remove();go.remove();
     if(!gotove.length)return pogreska(Error('stranice'));
     const {quota,usage}=await navigator.storage?.estimate?.().catch(()=>({}))??{};
     if(!still())return;
     if(quota&&quota-usage<zbroj*2.2)return pogreska(Error('prostor'));
     if(!lose.length&&!puna)return otvori(f,gotove,hash);
     state.textContent=[lose.length?'Ne mogu se prikazati i neće biti u bilješci: '+(lose.length>12?broj(lose.length):'stranice '+lose.join(', '))+'.':'',
       puna?'U jednu bilješku stalo je do stranice '+(puna-1)+'. Uvezi od stranice '+puna+' kao drugu bilješku.':''].filter(Boolean).join(' ');
     btn('Otvori '+broj(gotove.length),()=>otvori(f,gotove,hash),'primary');btn('Odustani',close,'minor');
   }
 }
 function otvori(f,mediji,hash){
   const d=newDoc(false),at=Date.now()-mediji.length;
   d.name=uniqueTitle(f.name.replace(/\.[^.]+$/,'').trim().slice(0,60)||'PDF predavanja');
   d.strokes=mediji.map((m,i)=>({...Media.stampPage(m,at+i,i+1),sourceHash:hash}));
   d.openSheet=1;
   close();useDoc(d,'ink');storeDoc();
   toast('Uvezeno · '+broj(mediji.length)+'. Piši po njima, a stranice listaj strelicama na papiru.',true);
 }

 // ----- izvoz -----
 // Najmanji PDF: jedna slika (JPEG) po stranici. stranice: [{jpeg:Uint8Array, px:[š,v], pt:[š,v]}].
 function datoteka(stranice){
   const enc=new TextEncoder(),dijelovi=[],mjesta=[];let duljina=0;
   const pisi=x=>{const b=typeof x==='string'?enc.encode(x):x;dijelovi.push(b);duljina+=b.length;};
   const objekt=(n,...sadrzaj)=>{mjesta[n]=duljina;pisi(n+' 0 obj\n');for(const x of sadrzaj)pisi(x);pisi('\nendobj\n');};
   const r=v=>String(Math.round(v*100)/100);
   pisi('%PDF-1.4\n');pisi(Uint8Array.of(37,226,227,207,211,10));
   objekt(1,'<< /Type /Catalog /Pages 2 0 R >>');
   objekt(2,'<< /Type /Pages /Count '+stranice.length+' /Kids ['+stranice.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
   stranice.forEach(({jpeg,px,pt},i)=>{
     const n=3+i*3,crtanje='q '+r(pt[0])+' 0 0 '+r(pt[1])+' 0 0 cm /S Do Q';
     objekt(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+r(pt[0])+' '+r(pt[1])+'] /Resources << /XObject << /S '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>');
     objekt(n+1,'<< /Length '+crtanje.length+' >>\nstream\n',crtanje,'\nendstream');
     objekt(n+2,'<< /Type /XObject /Subtype /Image /Width '+px[0]+' /Height '+px[1]+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream');
   });
   const xref=duljina,n=mjesta.length;
   pisi('xref\n0 '+n+'\n0000000000 65535 f \n');
   for(let i=1;i<n;i++)pisi(String(mjesta[i]).padStart(10,'0')+' 00000 n \n');
   pisi('trailer\n<< /Size '+n+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
   return new Blob(dijelovi,{type:'application/pdf'});
 }
 // Okvir je stranica, proširena ako rukopis prelazi rub; list bez stranice dobiva okvir oko rukopisa.
 function okvir(strokes,m){
   let [x0,y0,x1,y1]=m?[-m.w/2,-m.h/2,m.w/2,m.h/2]:[Infinity,Infinity,-Infinity,-Infinity];
   const rub=m?0:20;
   for(const s of strokes)if(s.tool!=='eraser'&&s.media!==m)for(const [x,y] of s.p){
     x0=Math.min(x0,x-s.w/2-rub);x1=Math.max(x1,x+s.w/2+rub);y0=Math.min(y0,y-s.w/2-rub);y1=Math.max(y1,y+s.w/2+rub);
   }
   return [x0,y0,x1-x0,y1-y0];
 }
 async function stranicaPdfa(strokes){
   const m=strokes.find(s=>Media.page(s))?.media;
   await Media.load({strokes});
   const [x,y,w,h]=okvir(strokes,m),u=m?.u??1,img=m&&Media.image(m);
   const k=Math.min(m?Math.max(img.naturalWidth/m.w,2):2.6,3200/Math.max(w,h));
   const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
   const g=c.getContext('2d');g.setTransform(k,0,0,k,-x*k,-y*k);
   Ink.compose(g,strokes,palette[1]);
   g.resetTransform();g.globalCompositeOperation='destination-over';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
   const jpeg=new Uint8Array(await (await uBlob(c,'image/jpeg',.92)).arrayBuffer()),px=[c.width,c.height];
   c.width=c.height=1;
   return {jpeg,px,pt:[w*u,h*u]};
 }
 async function izvoz(d){
   const listovi=Papers.ids(d).map(n=>Papers.strokes(d,n)).filter(s=>s.length);
   const box=modal('PDF s bilješkama','external'),state=el('small','Slažem PDF na uređaju…',box);state.setAttribute('role','status');
   const bar=el('progress','',box,'pdfTijek');bar.max=listovi.length;bar.value=0;bar.setAttribute('aria-label','Izvoz stranica');
   btn('Odustani',close,'minor');
   const still=()=>dialog.open&&state.isConnected;
   try{
     const out=[];
     for(const strokes of listovi){out.push(await stranicaPdfa(strokes));if(!still())return;bar.value=out.length;}
     close();Kuke.download(datoteka(out),(d.name.replace(/[\\/:*?"<>|]+/g,' ').trim()||'Bilješka')+' s bilješkama.pdf');
   }catch{if(still()){bar.remove();state.textContent='PDF nije izvezen. Izvezi pojedine listove kao PNG u prikazu Skice u bilješci.';}}
 }
 return {GRANICE,broj,paleta,indeksiraniPng,slika,okvir,datoteka,uvoz,izvoz};
})();
if(typeof module!=='undefined')module.exports=Pdf17;
function pdfUvoz(f){return Pdf17.uvoz(f);}
function pdfIzvoz(d){return Pdf17.izvoz(d);}
