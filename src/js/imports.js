'use strict';
// An external file is one imported event. No history is inferred from metadata.
function importedOrigin(d){
 return d.strokes.find(s=>s.input==='import')||(d.edits||[]).find(e=>e.kind==='import');
}
function fileMenu(){
 const area=modal('Uvoz s uređaja','external');
 el('p','Uvezena datoteka otvara se kao nova bilješka. Ductura bilježi vrijeme uvoza i tvoje daljnje izmjene.',area);
 opt('image','Slika iz drugog programa','PNG, JPEG ili WebP · primjerice iz Photoshopa ili AutoCAD-a',()=>pickFile('image'));
 opt('book','PDF predavanja','Piši po stranicama olovkom ili prstom · najviše 100 stranica',()=>pickFile('pdf'));
 opt('model','3D model','OBJ ili STL · primjerice iz Blendera ili programa za 3D ispis',()=>pickFile('obj'));
 opt('measureSet','Nacrt iz CAD programa','Tekstualni DXF · crte, lukovi, kružnice, kote i natpisi za daljnje crtanje',()=>pickFile('dxf'));
 opt('file','Tekst ili izvorni kod','TXT, MD, C, Python ili JavaScript · bez pokretanja',()=>pickFile('text'));
 opt('book','Uvezi kopiju','Nešifrirana kopija (.json) s izvornom Ducturinom poviješću',()=>{close();$('upload').click();});
 el('small','Slike se prilagođavaju na najviše 2.000 px po duljoj strani. Podaci ostaju u pregledniku.');
}
function pickFile(kind){
 const input=$('externalFile');
 input.accept={obj:'.obj,.stl',dxf:'.dxf',pdf:'.pdf,application/pdf',text:'.txt,.c,.h,.cpp,.md,.py,.js',image:'image/png,image/jpeg,image/webp'}[kind];
 input.value='';
 input.onchange=async()=>{
   const f=input.files[0];if(!f)return;
   if(kind==='pdf')return pdfUvoz(f);
   const box=modal('Provjeri uvoz','external');
   el('strong',f.name,box,'externalTitle');
   const state=el('small','Čitam datoteku na uređaju…',box);
   const still=()=>dialog.open&&state.isConnected;
   const stl=kind==='obj'&&/\.stl$/i.test(f.name);let warn='';
   try{
     if(!stl&&kind!=='dxf'&&(!f.size||f.size>(kind==='text'?800000:kind==='obj'?8000000:20000000)))throw Error('size');
     const solid=stl?await readStl(f):null,drawing=kind==='dxf'?await readDxf(f):null;
     const buf=await f.arrayBuffer();
     let hash=null;
     if(globalThis.crypto?.subtle){
       const digest=await crypto.subtle.digest('SHA-256',buf);
       hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
     }
     let m=null,body='',desc='',mode=drawing?.mode;
     if(kind==='image'){
       const bytes=new Uint8Array(buf);
       const signature=n=>String.fromCharCode(...bytes.slice(n,n+4));
       const type=bytes[0]===137&&signature(0).slice(1)==='PNG'?'image/png':bytes[0]===255&&bytes[1]===216?'image/jpeg':signature(0)==='RIFF'&&signature(8)==='WEBP'?'image/webp':null;
       if(!type)throw Error('type');
       const img=new Image(),url=URL.createObjectURL(new Blob([buf],{type}));
       try{img.src=url;await img.decode();}finally{URL.revokeObjectURL(url);}
       const ratio=Math.min(1,2000/Math.max(img.naturalWidth,img.naturalHeight));
       const bitmap=document.createElement('canvas');
       bitmap.width=Math.max(1,Math.round(img.naturalWidth*ratio));bitmap.height=Math.max(1,Math.round(img.naturalHeight*ratio));
       bitmap.getContext('2d').drawImage(img,0,0,bitmap.width,bitmap.height);
       m={kind:'image',src:bitmap.toDataURL('image/png')};
       await Media.prepare(m);desc=bitmap.width+' × '+bitmap.height+' px · podloga za bilješke';
     }else if(drawing){
       desc=drawing.text;warn=drawing.notes.join(' ');
     }else if(solid){
       m={kind:'model',shape:'obj',mesh:solid.mesh,turn:-24,tilt:24,wire:false};
       desc=solid.text;warn=solid.warning;
     }else{
       const txt=new TextDecoder('utf-8',{fatal:true}).decode(buf);
       if(txt.includes('\0'))throw Error('type');
       if(kind==='obj'){
         const mesh=Mesh.read(txt);
         m={kind:'model',shape:'obj',mesh,turn:-24,tilt:24,wire:false};
         desc=mesh.vertices.length+' vrhova · '+mesh.faces.length+' ploha · bez materijala';
       }else{
         body=txt.replace(/\r\n?/g,'\n').split('\n').map(s=>'<p>'+(Draft.esc(s)||'<br>')+'</p>').join('');
         Draft.safe(body);desc=Draft.words(txt)+' riječi · običan tekst';
       }
     }
     if(!still())return;
     if(m){
       Media.validate(m);
       const preview=el('div','',box,'importView');
       preview.appendChild(sketchCanvas([Media.stamp(m,0)],0,660));
     }else if(drawing){
       const preview=el('div','',box,'importView'),show=()=>preview.replaceChildren(sketchCanvas(drawing.strokes(mode),0,660));show();
       const label=el('label','Otvori kao',box,'deskLabel'),choice=el('select','',label);
       for(const k of drawing.modes){const o=el('option',fields[k].title,choice);o.value=k;o.selected=k===mode;}
       choice.onchange=()=>{mode=drawing.modes[choice.selectedIndex];show();};
     }else el('pre',Versions.bodyText(body).slice(0,480),box,'textPreview');
     state.textContent=desc;
     if(warn)el('p',warn,box,'stlWarn');
     el('small','Prijašnje izmjene izvan Ducture nisu poznate. Otisak izvorne datoteke možeš provjeriti pod „Privatno”.',box);
     btn('Uvezi u novu bilješku',()=>{
       const d=newDoc(false),at=Date.now();
       d.name=uniqueTitle(f.name.replace(/\.[^.]+$/,'').trim()||'Uvezeni rad');
       if(body){d.body=body;d.edits=[{...Draft.delta('',body,at,'import'),sourceHash:hash}];}
       else if(drawing){
          d.studio=mode;if(mode==='arch')d.ratio=50;
          d.strokes=drawing.strokes(mode);d.strokes[0].sourceHash=hash;
       }else{
          const step={...Media.stamp(m,at,1,'import'),sourceHash:hash};
          if(kind==='obj')d.studio='tech';
          d.strokes=[step];
       }
       close();useDoc(d,body?'text':'ink');storeDoc();toast('Uvezeno · povijest počinje ovdje.',true);
     });
     btn('Odustani',close,'minor');
   }catch(error){
     if(!still())return;
     state.textContent=error.userMessage||(kind==='obj'?'Provjeri OBJ. Potrebni su vrhovi i plohe, najviše 40.000 vrhova, 32.000 ploha i 8 MB.':kind==='image'?'Odaberi čitljiv PNG, JPEG ili WebP do 20 MB.':'Odaberi običan UTF-8 tekst do 800 kB.');
     btn('Pokušaj ponovno',fileMenu);
   }
 };
 input.click();
}
