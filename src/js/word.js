'use strict';
// Small offline OOXML writer. Includes only selected text and an optional flat PNG.
const WordFile=(()=>{
 const encoder=new TextEncoder(),mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 const table=Array.from({length:256},(_,c)=>{for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 function crc(b){let x=-1;for(const byte of b)x=table[(x^byte)&255]^(x>>>8);return (x^-1)>>>0;}
 function zip(entries){
   const local=[],central=[];let off=0,sz=0;
   const two=n=>[n&255,(n>>>8)&255],four=n=>[...two(n),...two(n>>>16)];
   for(const [name,value] of Object.entries(entries)){
     const n=encoder.encode(name),data=typeof value==='string'?encoder.encode(value):value;
     const info=[...two(20),...two(0x800),0,0,0,0,33,0,...four(crc(data)),...four(data.length),...four(data.length),...two(n.length),0,0];
     const a=Uint8Array.from([80,75,3,4,...info,...n]);
     const b=Uint8Array.from([80,75,1,2,20,0,...info,0,0,0,0,0,0,0,0,0,0,...four(off),...n]);
     local.push(a,data);central.push(b);off+=a.length+data.length;sz+=b.length;
   }
   const len=central.length;
   return new Blob([...local,...central,Uint8Array.from([80,75,5,6,0,0,0,0,...two(len),...two(len),...four(sz),...four(off),0,0])],{type:mime});
 }
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const wp='http://schemas.openxmlformats.org/wordprocessingml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',rels='http://schemas.openxmlformats.org/package/2006/relationships';
 const xml=t=>t.replace(/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const style={h1:'Heading1',h2:'Heading2',h3:'Heading3',blockquote:'Quote',li:'ListBullet',p:'Normal'};
 // Colours and boxes (P-088): shading and a full border on each paragraph; Word joins neighbours with the same border.
 const shade=fill=>'<w:shd w:val="clear" w:color="auto" w:fill="'+fill+'"/>';
 function framed(b){
   if(!b.box)return '';
   const [,fill,edge]=Draft.BOXES[b.box];
   const side=k=>'<w:'+k+' w:val="single" w:sz="8" w:space="6" w:color="'+edge+'"/>';
   return '<w:pBdr>'+['top','left','bottom','right'].map(side).join('')+'</w:pBdr>'+shade(fill)+(b.style==='p'?'<w:ind w:left="180" w:right="180"/>':'');
 }
 const boxTitle=box=>paragraph({style:'p',box,runs:[{text:Draft.BOXES[box][0],b:true}]});
 // A formula becomes a Word equation; when formula14.js is not loaded or cannot read it, the typed text stays.
 const run=r=>r.math&&typeof Formula14!=='undefined'&&Formula14.omml(r.text)||plainRun(r);
 const plainRun=r=>'<w:r><w:rPr>'+(r.b?'<w:b/>':'')+(r.i?'<w:i/>':'')+(r.c?'<w:color w:val="'+Draft.INKS[r.c][1]+'"/>':'')+(r.u?'<w:u w:val="single"/>':'')+(r.h?shade(Draft.MARKERS[r.h][1]):'')+'</w:rPr>'+r.text.split('\n').map(t=>'<w:t xml:space="preserve">'+xml(t)+'</w:t>').join('<w:br/>')+'</w:r>';
 // Full-width table with equal columns and a repeated header row. Word needs a paragraph between two tables and after the last one.
 function grid(b){
   const cols=b.rows[0].length,w=Math.floor(9000/cols),edge=['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:space="0" w:color="8C8C8C"/>').join('');
   return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+edge+'</w:tblBorders></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+w+'"/>').repeat(cols)+'</w:tblGrid>'+
     b.rows.map(r=>'<w:tr>'+(r[0].head?'<w:trPr><w:tblHeader/></w:trPr>':'')+r.map(c=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(c.head?shade('EFEDE6'):'')+'</w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>'+c.runs.map(x=>run({...x,b:x.b||c.head})).join('')+'</w:p></w:tc>').join('')+'</w:tr>').join('')+
     '</w:tbl><w:p><w:pPr><w:spacing w:after="0"/></w:pPr></w:p>';
 }
 function paragraph(b){
    if(b.rows)return grid(b);
    const id=style[b.style]||'Normal';
    const pr='<w:pStyle w:val="'+id+'"/>'+(b.style==='li'&&!b.check?'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>':'')+framed(b)+(b.check&&!b.box?'<w:ind w:left="720" w:hanging="360"/>':'')+(/^h[1-3]$/.test(b.style)?'<w:outlineLvl w:val="'+(Number(b.style[1])-1)+'"/>':'');
    return '<w:p><w:pPr>'+pr+'</w:pPr>'+b.runs.map(run).join('')+'</w:p>';
 }
 function picture({width,height},n){
   const ratio=Math.min(5100000/width,7000000/height,19050);
   const size=' cx="'+Math.round(width*ratio)+'" cy="'+Math.round(height*ratio)+'"';
   const ns='http://schemas.openxmlformats.org/drawingml/2006/';
   return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>'+
     '<wp:inline xmlns:wp="'+ns+'wordprocessingDrawing" xmlns:a="'+ns+'main" xmlns:pic="'+ns+'picture" xmlns:r="'+rel+'">'+
     '<wp:extent'+size+'/><wp:docPr id="'+n+'" name="Skica '+n+'" descr="Skica iz bilježnice" />'+
     '<a:graphic><a:graphicData uri="'+ns+'picture"><pic:pic>'+
     '<pic:nvPicPr><pic:cNvPr id="'+n+'" name="skica'+n+'.png" /><pic:cNvPicPr/></pic:nvPicPr>'+
     '<pic:blipFill><a:blip r:embed="rId'+(n+2)+'" /><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
     '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext'+size+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'+
     '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 }
 function create(blocks,art){
   const items=blocks.filter(b=>b.style!=='art');
   // The box title goes into the same entry as its first paragraph, so positions of drawings stay valid.
   const paragraphs=items.map((b,i)=>(b.box&&(b.boxStart||items[i-1]?.box!==b.box)?boxTitle(b.box):'')+paragraph(b));
   const drawings=(Array.isArray(art)?art.slice():art?[art]:[]).sort((a,b)=>(a.index??items.length)-(b.index??items.length));
   drawings.forEach((v,i)=>paragraphs.splice((v.index??items.length)+i,0,picture(v,i+1)));
   const entries={
    '[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+['document','styles','numbering'].map(k=>'<Override PartName="/word/'+k+'.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+(k==='document'?'document.main':k)+'+xml"/>').join('')+'</Types>',
    '_rels/.rels':decl+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/_rels/document.xml.rels':decl+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'/styles" Target="styles.xml"/><Relationship Id="rId2" Type="'+rel+'/numbering" Target="numbering.xml"/></Relationships>',
    'word/document.xml':decl+'<w:document xmlns:w="'+wp+'"><w:body>'+paragraphs.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>',
    'word/styles.xml':decl+'<w:styles xmlns:w="'+wp+'">'+['Normal','Heading1','Heading2','Heading3','Quote','ListBullet'].map(id=>{
      const head=id.startsWith('Heading');
      return '<w:style w:type="paragraph" w:styleId="'+id+'"'+(id==='Normal'?' w:default="1"':'')+'><w:name w:val="'+id+'"/><w:pPr><w:spacing w:after="165" w:line="330" w:lineRule="auto"/>'+(id==='Quote'?'<w:ind w:left="640"/>':'')+'</w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'+(head?'<w:b/>':'')+(id==='Quote'?'<w:i/>':'')+'<w:sz w:val="'+(head?42-Number(id.at(-1))*4:24)+'"/></w:rPr></w:style>';
    }).join('')+'</w:styles>',
    'word/numbering.xml':decl+'<w:numbering xmlns:w="'+wp+'"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'
   };
   if(drawings.length){
      const ct='[Content_Types].xml',links='word/_rels/document.xml.rels';
      entries[ct]=entries[ct].replace('<Override ','<Default Extension="png" ContentType="image/png"/><Override ');
      drawings.forEach((v,i)=>{
        const file='media/skica'+(i+1)+'.png';
        entries['word/'+file]=v.png;
        entries[links]=entries[links].replace('</Relationships>','<Relationship Id="rId'+(i+3)+'" Type="'+rel+'/image" Target="'+file+'"/></Relationships>');
      });
   }
   return zip(entries);
 }
 return {create};
})();
if(typeof module!=='undefined')module.exports=WordFile;
