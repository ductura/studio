'use strict';
// P-049: the six Labs studios have no dialog any more. What remains is the data of their old records: the default record,
// its validation (Media.validate) and the IPYNB writer used by the code studio and the Ductura handoff. Old records are
// converted to the Pro10 state by Studiji.convert.
const Labs=(()=>{
 const kinds=Studiji.labs();
 function initial(kind){
  switch(kind){
   case 'math':return {kind,fn:0,a:1,b:0,c:-2};
   case 'code':return {kind,idx:0,files:[{name:'main.py',body:'from mjerenja import prosjek\n\nuzorak = [8, 12, 16, 20]\nrezultat = prosjek(uzorak)\nprint(rezultat)'},{name:'mjerenja.py',body:'def prosjek(niz):\n    if not niz:\n        return None\n    return sum(niz) / len(niz)'}]};
   case 'cinema':return {kind,idx:0,shots:[{name:'Dolazak',zoom:100,time:3,sky:0},{name:'Prolaz',zoom:140,time:2,sky:1},{name:'Otok',zoom:185,time:4,sky:2}]};
   case 'anatomy':return {kind,labels:[['Glava',300,48],['Prsni koš',310,117],['Podlaktica',226,172],['Koljeno',325,252]],idx:1};
   case 'fashion':return {kind,sleeve:75,hem:108,long:247,pattern:1,theme:1};
   case 'economy':return {kind,units:42,price:35,cost:12,fixed:630};
  }
 }
 function validate(m){
   const num=(x,min=-999999,max=999999)=>Number.isFinite(x)&&x>=min&&x<=max;
   const ix=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
   const txt=(x,n)=>typeof x==='string'&&x.length<=n;
   if(m.kind==='math')return ix(m.fn,4)&&[m.a,m.b,m.c].every(x=>num(x,-10,10));
   if(m.kind==='fashion')return num(m.sleeve,10,140)&&num(m.hem,54,143)&&num(m.long,142,276)&&ix(m.theme,4)&&ix(m.pattern,4);
   if(m.kind==='economy')return [m.units,m.price,m.cost,m.fixed].every(x=>num(x,0));
   if(m.kind==='anatomy')return Array.isArray(m.labels)&&m.labels.length<=16&&ix(m.idx,m.labels.length)&&m.labels.every(p=>Array.isArray(p)&&txt(p[0],42)&&num(p[1],0,600)&&num(p[2],0,360));
   if(m.kind==='cinema')return Array.isArray(m.shots)&&m.shots.length<=16&&ix(m.idx,m.shots.length)&&m.shots.every(p=>txt(p.name,60)&&num(p.zoom,100,230)&&num(p.time,1,20)&&ix(p.sky,3));
   if(m.kind==='code')return Array.isArray(m.files)&&m.files.length<=12&&ix(m.idx,m.files.length)&&m.files.every(p=>txt(p.name,55)&&txt(p.body,50000));
   return false;
 }
 function ipynb(files,paragraphs=[]){
   const cells=paragraphs.map(source=>({cell_type:'markdown',metadata:{},source}));
   for(const f of files){
   const kod=source=>({cell_type:'code',metadata:{},execution_count:null,outputs:[],source});
   cells.push({cell_type:'markdown',metadata:{},source:'## '+f.name});
   // Ćelije označene s "# %%" (uvezena bilježnica) ostaju zasebne ćelije.
   if(!/\.py$/i.test(f.name)||!/^# %%/m.test(f.body)){cells.push(kod(f.body));continue;}
   for(const d of f.body.split(/^(?=# %%)/m)){
    const [prvi,...r]=d.split('\n'),t=(/^# %%/.test(prvi)?r:[prvi,...r]).join('\n').trim();
    if(!t)continue;
    cells.push(/^# %% \[markdown\]/.test(prvi)?{cell_type:'markdown',metadata:{},source:t.replace(/^# ?/gm,'')}:kod(t));
   }
  }
   const lang=files.length&&files.every(f=>f.name.endsWith('.py'))?'python':files.length&&files.every(f=>f.name.endsWith('.c'))?'c':'text';
   return JSON.stringify({nbformat:4,nbformat_minor:4,metadata:{kernelspec:{name:lang,display_name:lang,language:lang}},cells});
 }
 return {kinds,initial,validate,ipynb};
})();
if(typeof module!=='undefined')module.exports=Labs;
