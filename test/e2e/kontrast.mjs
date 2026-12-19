// Izračun kontrasta teksta (WCAG) na glavnim zaslonima. Dijeli ga test/e2e/pristup.mjs.
export const KONTRAST = `(()=>{
 const parse=c=>{const m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const [r,g,b,a=1]=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return {r,g,b,a};};
 const lum=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
 const mix=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 function pozadina(e){const sloj=[];for(let n=e;n;n=n.parentElement){const cs=getComputedStyle(n);if(cs.backgroundImage!=='none')return null;const c=parse(cs.backgroundColor);if(c&&c.a>0){sloj.push(c);if(c.a>=1)break;}}
  let b={r:16,g:17,b:18,a:1};for(const c of sloj.reverse())b=mix(c,b);return b;}
 const o={};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||e.closest('script,style,.srOnly13,[aria-hidden=true],canvas'))continue;
  const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity===0)continue;
  if(e.closest('button:disabled,[disabled]'))continue;
  const bg=pozadina(e);if(!bg)continue;const fg0=parse(cs.color);if(!fg0)continue;const fg=mix({...fg0,a:fg0.a*(+cs.opacity)},bg);
  const l1=lum(fg),l2=lum(bg),k=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
  const px=parseFloat(cs.fontSize),velik=px>=24||(px>=18.66&&+cs.fontWeight>=700);
  if(k<(velik?3:4.5))o[(e.className||e.tagName)+' '+k.toFixed(2)+' '+n.textContent.trim().slice(0,18)]=1;}
 return Object.keys(o);})()`;
