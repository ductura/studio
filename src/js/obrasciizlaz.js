'use strict';
// Studio Stručni obrasci: what leaves the studio. One list of blocks (Obrasci.B) becomes the page on the screen, the print (PDF),
// a Word file with real headings and tables, plain paragraphs for the note and for the .ductura package, and the clipboard.
const ObrasciIzlaz=(()=>{
const {unmark}=Obrasci,SAMPLE='Izmišljeni primjer: osobe, događaji i podaci nisu stvarni.';
const HEAD=t=>/^h[1-3]$/.test(t);
// The document of a state: blocks, with the note about invented people when the student keeps it.
function blocks(s,doc){
 const out=doc.make(s,Obrasci.get(s));
 if(s.demo)out.splice(out.findIndex(b=>b.k==='h'&&b.n===1)+1,0,Obrasci.B.p(SAMPLE,'note'));
 return out.filter(b=>b.k!=='table'||b.rows.length);
}
// Text split at the marks: [text, is a place to fill].
const runs=t=>String(t||'').split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean).map(q=>[unmark(q),q[0]==='\u0001']);
const texts=b=>b.k==='table'?[...(b.head||[]),...b.rows.flat()]:[b.t];
const gaps=list=>list.flatMap(texts).reduce((n,t)=>n+(String(t||'').match(/\u0001/g)||[]).length,0);

// ----- screen and print
function page(list,parent){
 const put=(tag,t,into,cls)=>{const e=el(tag,'',into,cls);if(!cls)e.removeAttribute('class');for(const [q,gap] of runs(t))if(gap)el('mark',q,e).removeAttribute('class');else e.append(q);return e;};
 let ul=null;
 for(const b of list){
  if(b.k!=='li')ul=null;
  if(b.k==='h')put('h'+b.n,b.t,parent);
  else if(b.k==='p')put('p',b.t,parent,b.style&&'obr-'+b.style);
  else if(b.k==='li'){if(!ul){ul=el('ul','',parent);ul.removeAttribute('class');}put('li',b.t,ul);}
  else{
   const table=el('table','',parent,b.head?'':'obr-pairs'),sum=b.w.reduce((a,c)=>a+c,0),cols=el('colgroup','',table);
   for(const w of b.w)el('col','',cols).style.width=(100*w/sum).toFixed(2)+'%';
   if(b.head){const tr=el('tr','',el('thead','',table));for(const h of b.head)put('th',h,tr).scope='col';}
   const body=el('tbody','',table);
   for(const r of b.rows){const tr=el('tr','',body);r.forEach((c,j)=>{const th=!b.head&&!j,e=put(th?'th':'td',c,tr);if(th)e.scope='row';});}
  }
 }
 return parent;
}
// The note is printed by ux13.js on `beforeprint`; this listener runs after it and puts the form in its place.
function print(list){
 const fill=()=>{const host=document.getElementById('print13');if(!host)return;host.replaceChildren();host.classList.add('obrDoc');page(list,host);};
 const done=()=>{removeEventListener('beforeprint',fill);removeEventListener('afterprint',done);document.getElementById('print13')?.classList.remove('obrDoc');};
 addEventListener('beforeprint',fill);addEventListener('afterprint',done);window.print();
}

// ----- plain paragraphs: {style,text} as in blocks of the package (docs/PAKET.md). A table row becomes one item of a list.
function paragraphs(list){
 const out=[],add=(style,t)=>{for(const q of unmark(String(t||'')).split('\n'))if(q.trim())out.push({style,text:q.trim()});},flat=t=>unmark(String(t||'')).split('\n').map(q=>q.trim()).filter(Boolean).join('; ');
 for(const b of list){
  if(b.k==='h')out.push({style:'h'+b.n,text:flat(b.t)});
  else if(b.k==='li')out.push({style:'li',text:flat(b.t)});
  else if(b.k==='p')add('p',b.t);
  else if(!b.head)for(const [a,c] of b.rows)out.push({style:'p',text:a+': '+flat(c)});
  else for(const r of b.rows){
   // The first cell names the row; a bare code is followed by a full stop.
   const cell=flat(r[0]),first=/\p{L}/u.test(cell.replace(/ do /,''))?cell:b.head[0]+' '+cell,rest=b.head.slice(1).map((h,j)=>[h,flat(r[j+1])]).filter(q=>q[1]).map(([h,v])=>h+': '+v);
   out.push({style:'li',text:(first+(/[.!?]$/.test(first)?' ':'. ')+rest.join('. ')).replace(/([.!?])\. /g,'$1 ').trim()});
  }
 }
 return out;
}
const plain=list=>paragraphs(list).map(q=>(q.style==='li'?'• ':HEAD(q.style)?'\n':'')+q.text).join('\n').trim();

// ----- Word
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',P='http://schemas.openxmlformats.org/package/2006/relationships',TYPE='application/vnd.openxmlformats-officedocument.wordprocessingml.';
const DECL='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xml=t=>t.replace(/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/g,' ').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const run=(t,gap,bold)=>'<w:r>'+(gap||bold?'<w:rPr>'+(bold?'<w:b/>':'')+(gap?'<w:highlight w:val="yellow"/>':'')+'</w:rPr>':'')+t.split('\n').map(q=>'<w:t xml:space="preserve">'+xml(q)+'</w:t>').join('<w:br/>')+'</w:r>';
const para=(style,t,{bold=false,extra=''}={})=>'<w:p><w:pPr><w:pStyle w:val="'+style+'"/>'+extra+'</w:pPr>'+runs(t).map(([q,gap])=>run(q,gap,bold)).join('')+'</w:p>';
// A4 with 2.5 cm margins leaves 9070 twentieths of a point for a table.
const WIDE=9070;
function table(b){
 const sum=b.w.reduce((a,c)=>a+c,0),w=b.w.map(c=>Math.round(WIDE*c/sum));w[w.length-1]+=WIDE-w.reduce((a,c)=>a+c,0);
 const cell=(t,j,head,bold)=>'<w:tc><w:tcPr><w:tcW w:w="'+w[j]+'" w:type="dxa"/>'+(head?'<w:shd w:val="clear" w:color="auto" w:fill="EDEDED"/>':'')+'</w:tcPr>'+para('TableText',t,{bold})+'</w:tc>';
 const row=(r,head)=>'<w:tr><w:trPr><w:cantSplit/>'+(head?'<w:tblHeader/>':'')+'</w:trPr>'+r.map((t,j)=>cell(t,j,head||!b.head&&!j,head||!b.head&&!j)).join('')+'</w:tr>';
 return '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="'+WIDE+'" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+w.map(q=>'<w:gridCol w:w="'+q+'"/>').join('')+'</w:tblGrid>'+(b.head?row(b.head,true):'')+b.rows.map(r=>row(r,false)).join('')+'</w:tbl>'+para('TableGap','');
}
function documentXml(list){
 const body=list.map(b=>b.k==='table'?table(b):b.k==='h'?para('Heading'+b.n,b.t):b.k==='li'?para('ListBullet',b.t):para({sub:'BodySub',note:'NoteText',right:'Normal',strong:'Normal'}[b.style]||'Normal',b.t,{bold:b.style==='strong',extra:b.style==='right'?'<w:jc w:val="right"/>':''})).join('');
 return DECL+'<w:document xmlns:w="'+W+'" xmlns:r="'+R+'"><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
function stylesXml(){
 const style=(id,name,ppr,rpr,more='<w:basedOn w:val="Normal"/>')=>'<w:style w:type="paragraph" w:styleId="'+id+'"><w:name w:val="'+name+'"/>'+more+'<w:qFormat/><w:pPr>'+ppr+'</w:pPr><w:rPr>'+rpr+'</w:rPr></w:style>';
 const heading=(n,size,before)=>style('Heading'+n,'heading '+n,'<w:keepNext/><w:keepLines/><w:spacing w:before="'+before+'" w:after="100"/><w:outlineLvl w:val="'+(n-1)+'"/>','<w:b/><w:sz w:val="'+size+'"/>','<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>');
 const line=k=>'<w:'+k+' w:val="single" w:sz="4" w:space="0" w:color="808080"/>';
 return DECL+'<w:styles xmlns:w="'+W+'"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="hr-HR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'+
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'+heading(1,34,240)+heading(2,28,280)+heading(3,24,200)+
  style('ListBullet','List Bullet','<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="60"/>','')+style('BodySub','Uvučeni tekst','<w:ind w:left="567"/>','')+style('NoteText','Napomena','<w:spacing w:before="120"/>','<w:i/><w:sz w:val="20"/>')+
  style('TableText','Tekst tablice','<w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/>','<w:sz w:val="20"/>')+style('TableGap','Razmak iza tablice','<w:spacing w:after="0" w:line="160" w:lineRule="exact"/>','<w:sz w:val="12"/>')+style('Footer','footer','<w:jc w:val="center"/>','<w:sz w:val="20"/>')+
  '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>'+
  '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(line).join('')+'</w:tblBorders></w:tblPr></w:style></w:styles>';
}
function word(list){
 const enc=new TextEncoder(),rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+R+'/'+type+'" Target="'+target+'"/>',override=(n,t)=>'<Override PartName="/word/'+n+'.xml" ContentType="'+TYPE+t+'+xml"/>';
 const files={
  '[Content_Types].xml':DECL+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+override('document','document.main')+override('styles','styles')+override('numbering','numbering')+override('footer1','footer')+'</Types>',
  '_rels/.rels':DECL+'<Relationships xmlns="'+P+'">'+rel('rId1','officeDocument','word/document.xml')+'</Relationships>',
  'word/_rels/document.xml.rels':DECL+'<Relationships xmlns="'+P+'">'+rel('rId1','styles','styles.xml')+rel('rId2','numbering','numbering.xml')+rel('rId3','footer','footer1.xml')+'</Relationships>',
  'word/document.xml':documentXml(list),'word/styles.xml':stylesXml(),
  'word/numbering.xml':DECL+'<w:numbering xmlns:w="'+W+'"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="567" w:hanging="283"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>',
  'word/footer1.xml':DECL+'<w:ftr xmlns:w="'+W+'"><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>'
 };
 return new Blob([DucturaPaket.zip(Object.entries(files).map(([name,t])=>({name,bytes:enc.encode(t)})))],{type:TYPE+'document'});
}
return {SAMPLE,blocks,gaps,page,print,paragraphs,plain,word};
})();
if(typeof module!=='undefined')module.exports=ObrasciIzlaz;
