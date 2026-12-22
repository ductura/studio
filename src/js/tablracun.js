'use strict';
// Studio Tablica: calculation and reading of files outside the page, in a Worker, so a large workbook never blocks typing and can be stopped.
// The page keeps the results of formulas; everything else it reads from the book. `sync` compares the book with the one sent before and sends
// only the differences, so undo, paste and a typed number all take the same path. Without a Worker the same code runs in the page.
const TablRacun=(()=>{
 const FILES=['tabljezgra','tablformat','statjezgra','tablfunkcije','tablgraf','tablxlsx','tablracun'];
 const K=16384;

 // ---------- the side that calculates ----------
 // Values cross over as numbers, text and booleans; an error as {e: code}.
 const pack=v=>TablJezgra.isErr(v)?{e:v===TablJezgra.ERR.SPILL?'SPILL':v.code}:v;
 function host(post){
  let model=null;
  const results=list=>list.map(n=>[n.si,n.k,pack(n.v),(n.arr?1:0)+(n.bad?2:0)]);
  return async({id,op,data})=>{
   try{
    if(op==='open'){model=new TablJezgra.Model(data.book,data.options);const bad=[];for(const s of model.sheets)for(const n of s.cells.values())if(n.bad)bad.push(n);post({id,values:results([...(model.touched||[]),...bad])});}
    else if(op==='set'){model.touched=[];model.set(data);const bad=data.map(q=>model.node(q[0],q[1],q[2])).filter(n=>n?.bad);post({id,values:results([...model.touched,...bad])});}
    else post({id,file:await TablXlsx.read(data)});
   }catch(e){post({id,error:String(e.message||e),known:e.name==='TableFileError'});}
  };
 }
 // CRC-32 of the package module, which is not loaded in the Worker.
 const table=[];function crc32(b){if(!table.length)for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?c>>>1^0xedb88320:c>>>1;table.push(c>>>0);}let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^c>>>8;return (c^0xffffffff)>>>0;}

 // ---------- the page ----------
 let source=null;
 // The Worker is made from the same scripts that the page has loaded: from their text in the single-file version, otherwise from the application's own files.
 const part=name=>{
  const path='js/'+name+'.js';for(const s of document.querySelectorAll('script[data-skripta]'))if(s.dataset.skripta===path)return s.textContent;
  const s=[...document.scripts].find(q=>q.src.replace(/[?#].*$/,'').endsWith('/'+path));if(!s)throw Error(path);return 'importScripts('+JSON.stringify(s.src)+');';
 };
 const address=()=>source??=URL.createObjectURL(new Blob([FILES.map(part).join('\n'),'\nglobalThis.DucturaPaket={crc32:TablRacun.crc32};onmessage=(run=>e=>run(e.data))(TablRacun.host(m=>postMessage(m)));'],{type:'text/javascript'}));
 function make(onmessage,onfail){
  if(typeof Worker==='undefined'||typeof document==='undefined')throw Error('nema');
  const w=new Worker(address());w.onmessage=e=>onmessage(e.data);w.onerror=e=>{e.preventDefault?.();onfail();};return w;
 }
 const local=onmessage=>{const run=host(m=>onmessage(m));return {postMessage:m=>setTimeout(()=>run(m),0),terminate(){}};};
 class FileError extends Error{}

 // One workbook that is being shown. onchange is called after every change of `busy`, `stopped` or of the results.
 class Racun{
  constructor(onchange=()=>{},{worker=true}={}){this.onchange=onchange;this.worker=worker;this.values=[];this.prev=null;this.waiting=new Map();this.id=0;this.stopped=false;this.port=null;this.since=0;}
  get busy(){return this.calculating>0;}
  get calculating(){let n=0;for(const q of this.waiting.values())if(q.op!=='file')n++;return n;}
  start(){
   if(this.port)return this.port;
   const box={dead:false,w:null},got=m=>{if(!box.dead)this.receive(m);};
   // A Worker that cannot start or that breaks is replaced by the same code in the page; whatever was waiting is sent again.
   const fallback=()=>{if(box.dead)return;box.w?.terminate();box.w=local(got);this.whole=true;for(const [id,q] of this.waiting){if(q.op==='set')Object.assign(q,{op:'open',data:this.load()});box.w.postMessage({id,op:q.op,data:q.data});}};
   box.post=m=>box.w.postMessage(m);box.end=()=>{box.dead=true;box.w?.terminate();};
   if(this.worker)try{box.w=make(got,fallback);}catch{box.w=local(got);}else box.w=local(got);
   return this.port=box;
  }
  ask(op,data){
   const id=++this.id;if(!this.waiting.size)this.since=performance.now();return new Promise((resolve,reject)=>{this.waiting.set(id,{op,data,resolve,reject});this.start().post({id,op,data});this.onchange();});
  }
  receive(m){
   const q=this.waiting.get(m.id);if(!q)return;this.waiting.delete(m.id);
   if(m.error)q.reject(new FileError(m.known?m.error:'Datoteka se ne može pročitati.'));
   else if(m.file)q.resolve(m.file);
   else{if(q.op==='open')this.values=this.prev.map(()=>new Map());for(const [si,k,v,f] of m.values)this.values[si]?.set(k,[unpack(v),f]);q.resolve();}
   this.onchange();
  }
  // Sends what changed since the last call and resolves when the results are here.
  // `one` is [sheet, row, column] when the caller knows that no other cell differs.
  sync(book,one){
   const J=TablJezgra,now=serial(new Date()),names=JSON.stringify(book.names||{}),prev=this.prev,old=this.names,look=book.sheets.map(s=>({name:s.name,hide:(s.hide||[]).join()+'/'+J.filteredRows(s).join()}));this.book=book;this.names=names;
   // The copy of the last contents is updated in place: only the cells that differ are written.
   if(prev&&this.port&&!this.stopped&&!this.whole&&old===names&&prev.length===look.length&&prev.every((p,i)=>p.name===look[i].name&&p.hide===look[i].hide)&&this.day===Math.floor(now)){
    const out=[];if(one){const [si,r,c]=one,a=J.addr(r,c),q=book.sheets[si].cells,p=prev[si].cells,has=Object.hasOwn(q,a),v=has?J.rawOf(q[a]):null;if(has?p.get(a)!==v:p.has(a)){out.push([si,r,c,v]);if(has)p.set(a,v);else p.delete(a);}}
    else book.sheets.forEach((q,si)=>{const p=prev[si].cells;let n=0;for(const a in q.cells){const v=J.rawOf(q.cells[a]);n++;if(p.get(a)!==v){out.push([si,...J.parseAddr(a),v]);p.set(a,v);}}if(n<p.size)for(const a of p.keys())if(!Object.hasOwn(q.cells,a)){out.push([si,...J.parseAddr(a),null]);p.delete(a);}});
    if(!out.length)return this.done();
    if(out.length<3000){for(const [si,r,c,v] of out)if(typeof v!=='string'||v[0]!=='=')this.values[si]?.delete(r*K+c);return this.ask('set',out).catch(()=>{});}
   }
   const next=this.prev=book.sheets.map((s,i)=>{const cells=new Map();for(const a in s.cells)cells.set(a,J.rawOf(s.cells[a]));return {...look[i],cells};});if(this.stopped)return Promise.resolve();
   this.whole=false;this.day=Math.floor(now);this.values=next.map((_,i)=>prev?.length===next.length?this.values[i]||new Map():new Map());
   return this.ask('open',this.load()).catch(()=>{});
  }
  load(){const b=this.book;return {book:{sheets:b.sheets.map(s=>({name:s.name,cells:s.cells,hide:s.hide,fh:TablJezgra.filteredRows(s)})),names:b.names},options:{now:serial(new Date()),seed:(Math.random()*2**31|0)+1}};}
  // Resolves when nothing is being calculated.
  done(){const q=[...this.waiting.values()].filter(w=>w.op!=='file').at(-1);return q?new Promise(r=>{const f=q.resolve;q.resolve=()=>{f();r();};}):Promise.resolve();}
  read(bytes){return this.ask('file',bytes);}
  stop(){this.port?.end();this.port=null;const list=[...this.waiting.values()];this.waiting.clear();if(list.some(q=>q.op!=='file'))this.stopped=true;for(const q of list)if(q.op==='file')q.reject(new FileError('Uvoz je zaustavljen.'));else q.resolve();this.onchange();}
  again(book){this.stopped=false;this.prev=null;return this.sync(book);}
  close(){this.onchange=()=>{};this.port?.end();this.port=null;for(const q of this.waiting.values())q.op==='file'?q.reject(new FileError('Uvoz je zaustavljen.')):q.resolve();this.waiting.clear();this.prev=null;}
  // The same questions as TablJezgra.Model, so files are written from here.
  node(si,r,c){
   const raw=this.prev?.[si]?.cells.get(TablJezgra.addr(r,c))??null;if(raw===null)return null;
   if(typeof raw!=='string')return {v:raw,arr:false,bad:false};if(raw[0]==="'")return {v:raw.slice(1),arr:false,bad:false};if(raw[0]!=='=')return {v:raw,arr:false,bad:false};
   const q=this.values[si]?.get(r*K+c);return q?{v:q[0],arr:!!(q[1]&1),bad:!!(q[1]&2)}:{v:undefined,arr:false,bad:false};
  }
  get(si,r,c){const n=this.node(si,r,c);return n?n.v:null;}
 }
 const unpack=v=>v&&typeof v==='object'?v.e==='SPILL'?TablJezgra.ERR.SPILL:TablJezgra.CODES.get(v.e)||TablJezgra.ERR.BUSY:v;
 const serial=d=>(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds())-Date.UTC(1899,11,30))/864e5;
 return {Racun,FileError,host,crc32,serial};
})();
if(typeof module!=='undefined')module.exports=TablRacun;
