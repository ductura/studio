
// Pristupačnost V13: fokus u dijalogu (P-024, P-025).
(function(){
 const dlg=document.getElementById('dialog'),naslov=document.getElementById('modalName');
 if(!dlg||!naslov||typeof modal!=='function')return;
 naslov.tabIndex=-1;naslov.setAttribute('aria-live','polite');
 // Stog pokretača: fokus se nakon zatvaranja vraća na element koji je otvorio dijalog.
 let pokretac=null;
 const izvorni=modal;
 modal=function(title,page){
  const bioOtvoren=dlg.open;
  if(!bioOtvoren){const a=document.activeElement;pokretac=a&&a!==document.body?a:null;}
  const r=izvorni.apply(this,arguments);
  // Sadržaj se gradi nakon povratka iz modal(); fokus ide na naslov čim je gotov.
  const korak=(dlg.__korak=(dlg.__korak||0)+1);
  requestAnimationFrame(()=>{
   if(dlg.__korak!==korak||!dlg.open)return;
   const a=document.activeElement;
   if(!a||a===document.body||!dlg.contains(a)||!a.isConnected||a.id==='close'||bioOtvoren)naslov.focus({preventScroll:true});
  });
  return r;
 };
 dlg.addEventListener('close',()=>{
  const p=pokretac;pokretac=null;
  requestAnimationFrame(()=>{
   const a=document.activeElement;
   if((!a||a===document.body)&&p&&p.isConnected&&!p.disabled&&!p.closest('[hidden]'))p.focus({preventScroll:true});
  });
 });
})();
