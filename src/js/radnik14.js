'use strict';
// Runs a line check in a Web Worker, so a slow line never blocks typing (blob URL, as in podaci/radnik13.js: works offline, in
// the single HTML file and under the same CSP). The worker gets the text of the same functions the page runs.
// run(cores, name, args): cores are [name, function] in order of use; resolves with what cores[name].check(...args) returns.
// One check at a time: a new one stops the one before it, whose promise stays open. Without a worker the check runs here.
const Radnik14=(()=>{
const LIMIT=12000; // over the limit inside the checks; only a line that defeats those gets here
const source=(cores,name)=>"'use strict';"+cores.map(([n,f])=>'const '+n+'=('+f+')();').join('\n')+'\nonmessage=e=>postMessage('+name+'.check(...e.data));';
let worker=null,key='',busy=false,timer=0;
function stop(){clearTimeout(timer);worker?.terminate();worker=null;key='';busy=false;}
function start(cores,name){
 if(busy||key!==name)stop();if(worker)return;
 const url=URL.createObjectURL(new Blob([source(cores,name)],{type:'text/javascript'}));
 try{worker=new Worker(url);key=name;}finally{setTimeout(()=>URL.revokeObjectURL(url),10000);}
}
function run(cores,name,args,here){
 return new Promise((resolve,reject)=>{
  const inline=()=>{stop();try{resolve(here(...args));}catch(e){reject(e);}};
  try{start(cores,name);}catch{inline();return;}
  const own=worker;busy=true;
  own.onmessage=e=>{clearTimeout(timer);busy=false;resolve(e.data);};
  own.onerror=e=>{e.preventDefault?.();if(own===worker)inline();};
  timer=setTimeout(()=>{stop();reject(new Error('late'));},LIMIT);
  own.postMessage(args);
 });
}
return {run,stop,source,LIMIT};
})();
if(typeof module!=='undefined')module.exports=Radnik14;
