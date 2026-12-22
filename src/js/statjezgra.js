'use strict';
// Studio Statistika: the engine. Pure functions, no DOM, no storage, no clock (test/statjezgra.test.mjs).
// Every function takes plain arrays of finite numbers; missing values are removed by the caller (`column`, `complete`).
// When a result does not exist (too few cases, zero variance) the function throws StatError with one of the codes in `CODES`;
// it never returns NaN as a result.
const StatJezgra=(()=>{
 const CODES=['n','konstanta','grupe','kolinearno','par'];
 class StatError extends Error{constructor(code){super(code);this.name='StatError';this.code=code;}}
 const need=(ok,code)=>{if(!ok)throw new StatError(code);};
 const {abs,sqrt,exp,log,min,max,PI}=Math;

 // ---------- distributions ----------
 // Normal distribution: rational approximation by Cody (1969), the coefficients as published in ACM Algorithm 715.
 const ca=[2.2352520354606839287,161.02823106855587881,1067.6894854603709582,18154.981253343561249,.065682337918207449113];
 const cb=[47.20258190468824187,976.09855173777669322,10260.932208618978205,45507.789335026729956];
 const cc=[.39894151208813466764,8.8831497943883759412,93.506656132177855979,597.27027639480026226,2494.5375852903726711,6848.1904505362823326,11602.651437647350124,9842.7148383839780218,1.0765576773720192317e-8];
 const cd=[22.266688044328115691,235.38790178262499861,1519.377599407554805,6485.558298266760755,18615.571640885098091,34900.952721145977266,38912.003286093271411,19685.429676859990727];
 const cp=[.21589853405795699,.1274011611602473639,.022235277870649807,.001421619193227893466,2.9112874951168792e-5,.02307344176494017303];
 const cq=[1.28426009614491121,.468238212480865118,.0659881378689285515,.00378239633202758244,7.29751555083966205e-5];
 const ROOT=1/sqrt(2*PI);
 function normCdf(x){
  const y=abs(x);
  if(y<=.67448975){
   const q=x*x;let a=ca[4]*q,b=q;
   for(let i=0;i<3;i++){a=(a+ca[i])*q;b=(b+cb[i])*q;}
   return .5+x*(a+ca[3])/(b+cb[3]);
  }
  let t;
  if(y<=sqrt(32)){
   let a=cc[8]*y,b=y;
   for(let i=0;i<7;i++){a=(a+cc[i])*y;b=(b+cd[i])*y;}
   t=(a+cc[7])/(b+cd[7]);
  }else{
   const q=1/(x*x);let a=cp[5]*q,b=q;
   for(let i=0;i<4;i++){a=(a+cp[i])*q;b=(b+cq[i])*q;}
   t=(ROOT-q*(a+cp[4])/(b+cq[4]))/y;
  }
  const s=Math.trunc(y*16)/16;
  t*=exp(-s*s*.5)*exp(-(y-s)*(y+s)*.5);
  return x>0?1-t:t;
 }
 const normSf=x=>normCdf(-x);
 // Smallest x with f(x) >= p for an increasing f; the bracket grows until it holds the root.
 function invert(f,p,lo,hi){
  for(let i=0;i<200&&f(lo)>p;i++)lo-=max(1,hi-lo);
  for(let i=0;i<200&&f(hi)<p;i++)hi+=max(1,hi-lo);
  for(let i=0;i<200;i++){
   const m=(lo+hi)/2;if(m===lo||m===hi)break;
   if(f(m)<p)lo=m;else hi=m;
  }
  return (lo+hi)/2;
 }
 const normPpf=p=>p>.5?-normPpf(1-p):invert(normCdf,p,-9,0);
 function lgamma(x){
  if(x<.5)return log(PI/Math.sin(PI*x))-lgamma(1-x);
  const g=[.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  x--;let a=g[0];const t=x+7.5;
  for(let i=1;i<9;i++)a+=g[i]/(x+i);
  return .5*log(2*PI)+(x+.5)*log(t)-t+log(a);
 }
 // Regularised incomplete beta function: continued fraction (modified Lentz).
 function betai(a,b,x){
  if(x<=0)return 0;if(x>=1)return 1;
  if(x>(a+1)/(a+b+2))return 1-betai(b,a,1-x);
  const tiny=1e-300,front=exp(lgamma(a+b)-lgamma(a)-lgamma(b)+a*log(x)+b*Math.log1p(-x))/a;
  let c=1,d=1-(a+b)*x/(a+1);d=1/(abs(d)<tiny?tiny:d);let h=d;
  for(let m=1;m<5000;m++){
   let k=m*(b-m)*x/((a+2*m-1)*(a+2*m));
   d=1+k*d;d=1/(abs(d)<tiny?tiny:d);c=1+k/c;if(abs(c)<tiny)c=tiny;h*=d*c;
   k=-(a+m)*(a+b+m)*x/((a+2*m)*(a+2*m+1));
   d=1+k*d;d=1/(abs(d)<tiny?tiny:d);c=1+k/c;if(abs(c)<tiny)c=tiny;
   const e=d*c;h*=e;if(abs(e-1)<1e-15)break;
  }
  return front*h;
 }
 // Upper tail of the chi-square distribution (regularised incomplete gamma: series or continued fraction).
 function chiSf(x,df){
  if(x<=0)return 1;
  const a=df/2,z=x/2,front=exp(-z+a*log(z)-lgamma(a));
  if(z<a+1){let s=1/a,t=s;for(let n=1;n<10000;n++){t*=z/(a+n);s+=t;if(t<s*1e-16)break;}return max(0,1-s*front);}
  const tiny=1e-300;let b=z+1-a,c=1/tiny,d=1/b,h=d;
  for(let i=1;i<10000;i++){
   const k=-i*(i-a);b+=2;
   d=k*d+b;d=1/(abs(d)<tiny?tiny:d);c=b+k/c;if(abs(c)<tiny)c=tiny;
   const e=d*c;h*=e;if(abs(e-1)<1e-15)break;
  }
  return front*h;
 }
 const fSf=(f,a,b)=>f<=0?1:betai(b/2,a/2,b/(b+a*f));
 const fPpf=(p,a,b)=>invert(x=>x<=0?0:1-fSf(x,a,b),p,0,4);
 const tTwo=(t,df)=>betai(df/2,.5,df/(df+t*t));
 const tCdf=(t,df)=>t<0?tTwo(t,df)/2:1-tTwo(t,df)/2;
 const tPpf=(p,df)=>p<.5?-tPpf(1-p,df):invert(x=>tCdf(x,df),p,0,4);
 // Gauss-Legendre nodes on [-1,1], computed once by Newton's method.
 const gauss=(()=>{
  const n=20,out=[];
  for(let i=1;i<=n;i++){
   let x=Math.cos(PI*(i-.25)/(n+.5)),d=1;
   for(let k=0;k<100;k++){
    let a=1,b=0;for(let j=1;j<=n;j++){const c=b;b=a;a=((2*j-1)*x*b-(j-1)*c)/j;}
    d=n*(x*a-b)/(x*x-1);const step=a/d;x-=step;if(abs(step)<1e-15)break;
   }
   out.push([x,2/((1-x*x)*d*d)]);
  }
  return out;
 })();
 function grid(lo,hi,panels){
  const out=[],h=(hi-lo)/panels/2;
  for(let i=0;i<panels;i++)for(const [x,w] of gauss)out.push([lo+h*(2*i+1+x),w*h]);
  return out;
 }
 // Density of s = sqrt(chi2(df)/df) on a grid; the outer integral of the noncentral t and of the studentized range.
 const scaleGrid=new Map();
 function scales(df){
  let g=scaleGrid.get(df);if(g)return g;
  const sd=1/sqrt(2*df),k=Math.LN2+df/2*log(df/2)-lgamma(df/2);
  g=grid(max(0,1-9*sd),1+max(9*sd,df<4?8/sqrt(df):0),6).map(([s,w])=>[s,w*exp(k+(df-1)*log(s)-df*s*s/2)]);
  if(scaleGrid.size>200)scaleGrid.clear();
  scaleGrid.set(df,g);return g;
 }
 const nctCdf=(t,df,delta)=>scales(df).reduce((sum,[s,w])=>sum+w*normCdf(t*s-delta),0);
 // Confidence limits of the noncentrality parameter for an observed t.
 function nctLimits(t,df,level=.95){
  const a=(1-level)/2,f=p=>-invert(d=>nctCdf(t,df,-d),p,-t-4,-t+4);
  return [f(1-a),f(a)];
 }
 // Studentized range: probability that the range of k normal means divided by an independent s stays below q.
 const zGrid=grid(-8.5,8.5,6).map(([z,w])=>[z,w*ROOT*exp(-z*z/2),normCdf(z)]);
 function rangeCdf(w,k){
  if(w<=0)return 0;
  let sum=0;for(const [z,d,p] of zGrid)sum+=d*(p-normCdf(z-w))**(k-1);
  return min(1,k*sum);
 }
 const tukeySf=(q,k,df)=>q<=0?1:max(0,1-scales(df).reduce((sum,[s,w])=>w<1e-18?sum:sum+w*rangeCdf(q*s,k),0));
 const tukeyMemo=new Map();
 function tukeyPpf(p,k,df){
  const key=p+'|'+k+'|'+df;if(tukeyMemo.has(key))return tukeyMemo.get(key);
  // Regula falsi (Illinois) on a bracket; far fewer evaluations than bisection.
  const f=q=>1-tukeySf(q,k,df)-p;
  let a=0,fa=-p,b=4,fb=f(b);while(fb<0&&b<1e4){a=b;fa=fb;b*=2;fb=f(b);}
  let q=b;
  for(let i=0;i<60;i++){
   q=(a*fb-b*fa)/(fb-fa);const v=f(q);
   if(abs(v)<1e-11||abs(b-a)<1e-10)break;
   if(v*fb<0){a=b;fa=fb;}else fa/=2;
   b=q;fb=v;
  }
  if(tukeyMemo.size>200)tukeyMemo.clear();
  tukeyMemo.set(key,q);return q;
 }

 // ---------- samples ----------
 const sum=x=>x.reduce((a,b)=>a+b,0);
 const mean=x=>{const m=sum(x)/x.length;return m+sum(x.map(v=>v-m))/x.length;};
 const ss=x=>{const m=mean(x);return sum(x.map(v=>(v-m)**2));};
 const sorted=x=>[...x].sort((a,b)=>a-b);
 const flat=x=>{const m=max(...x.map(abs));return ss(x)<=(m*1e-13)**2*x.length;};
 const variance=x=>flat(x)?0:ss(x)/(x.length-1);
 const sd=x=>sqrt(variance(x));
 // Quantile by linear interpolation (type 7 of Hyndman and Fan).
 function quantile(x,p){const s=sorted(x),h=(s.length-1)*p,i=Math.floor(h);return s[i]+(h-i)*((s[i+1]??s[i])-s[i]);}
 const median=x=>quantile(x,.5);
 // Average ranks and the sum of t^3 - t over ties.
 function ranks(x){
  const order=x.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]),r=Array(x.length);let ties=0;
  for(let i=0;i<order.length;){
   let j=i;while(j<order.length&&order[j][0]===order[i][0])j++;
   for(let k=i;k<j;k++)r[order[k][1]]=(i+j+1)/2;
   ties+=(j-i)**3-(j-i);i=j;
  }
  return {r,ties};
 }
 function describe(x,level=.95){
  const n=x.length;need(n>0,'n');
  const s=sorted(x),m=mean(x),q=p=>quantile(x,p),q1=q(.25),q3=q(.75);
  const out={n,mean:m,median:q(.5),q1,q3,min:s[0],max:s[n-1],sd:null,se:null,ci:null,skew:null,skewSe:null,kurt:null,kurtSe:null};
  if(n<2)return out;
  out.sd=sd(x);out.se=out.sd/sqrt(n);
  const h=tPpf((1+level)/2,n-1)*out.se;out.ci=[m-h,m+h];
  if(!out.sd)return out;
  const mom=k=>sum(x.map(v=>(v-m)**k))/n,m2=mom(2);
  // Adjusted Fisher-Pearson skewness and excess kurtosis with their standard errors under normality.
  if(n>2){out.skew=mom(3)/m2**1.5*sqrt(n*(n-1))/(n-2);out.skewSe=sqrt(6*n*(n-1)/((n-2)*(n+1)*(n+3)));}
  if(n>3){out.kurt=(n-1)/((n-2)*(n-3))*((n+1)*(mom(4)/m2**2-3)+6);out.kurtSe=2*out.skewSe*sqrt((n*n-1)/((n-3)*(n+5)));}
  return out;
 }
 function frequencies(x){
  const c=new Map();for(const v of x)c.set(v,(c.get(v)||0)+1);
  let run=0;return [...c].sort((a,b)=>a[0]-b[0]).map(([value,n])=>({value,n,share:n/x.length,cum:(run+=n)/x.length}));
 }
 // Box plot: whiskers reach the last value within 1.5 interquartile ranges, the rest are outliers.
 function box(x){
  const s=sorted(x),q1=quantile(x,.25),q3=quantile(x,.75),r=1.5*(q3-q1),inside=s.filter(v=>v>=q1-r&&v<=q3+r);
  return {q1,q3,median:median(x),lo:inside[0],hi:inside.at(-1),out:s.filter(v=>v<q1-r||v>q3+r)};
 }
 // Shapiro-Wilk W and its p value: Royston (1995), algorithm AS R94, 3 to 5000 cases.
 const poly=(c,x)=>c.reduceRight((a,b)=>a*x+b,0);
 function shapiro(x){
  const n=x.length;need(n>=3&&n<=5000,'n');need(!flat(x),'konstanta');
  const s=sorted(x),h=n>>1,a=Array(h);
  if(n===3)a[0]=sqrt(.5);
  else{
   const m=Array.from({length:h},(_,i)=>normPpf((i+1-.375)/(n+.25))),s2=2*sum(m.map(v=>v*v)),r=sqrt(s2),u=1/sqrt(n);
   const a1=poly([0,.221157,-.147981,-2.07119,4.434685,-2.706056],u)-m[0]/r;
   let from=1,f;a[0]=a1;
   if(n>5){
    const a2=poly([0,.042981,-.293762,-1.752461,5.682633,-3.582633],u)-m[1]/r;
    from=2;a[1]=a2;f=sqrt((s2-2*m[0]**2-2*m[1]**2)/(1-2*a1*a1-2*a2*a2));
   }else f=sqrt((s2-2*m[0]**2)/(1-2*a1*a1));
   for(let i=from;i<h;i++)a[i]=-m[i]/f;
  }
  let b=0;for(let i=0;i<h;i++)b+=a[i]*(s[n-1-i]-s[i]);
  const w=min(1,b*b/ss(x));
  if(n===3)return {w,p:max(0,6/PI*(Math.asin(sqrt(w))-Math.asin(sqrt(.75)))),n};
  let y=log(1-w),m,sg;const l=log(n);
  if(n<=11){
   const g=poly([-2.273,.459],n);if(y>=g)return {w,p:0,n};
   y=-log(g-y);m=poly([.544,-.39978,.025054,-6.714e-4],n);sg=exp(poly([1.3822,-.77857,.062767,-.0020322],n));
  }else{m=poly([-1.5861,-.31082,-.083751,.0038915],l);sg=exp(poly([-.4803,-.082676,.0030302],l));}
  return {w,p:normSf((y-m)/sg),n};
 }

 // ---------- comparing means ----------
 function oneF(groups){
  const n=sum(groups.map(g=>g.length)),k=groups.length,all=mean(groups.flat());
  const between=sum(groups.map(g=>g.length*(mean(g)-all)**2)),within=sum(groups.map(g=>flat(g)?0:ss(g)));
  return {n,k,between,within,df1:k-1,df2:n-k};
 }
 // Homogeneity of variance: Levene's test on deviations from the group median (Brown and Forsythe).
 function levene(groups){
  need(groups.length>1&&groups.every(g=>g.length>1),'n');
  const z=groups.map(g=>{const m=median(g);return g.map(v=>abs(v-m));}),a=oneF(z);
  need(a.df2>0,'n');need(a.within>0,'konstanta');
  const f=a.between/a.df1/(a.within/a.df2);
  return {f,df1:a.df1,df2:a.df2,p:fSf(f,a.df1,a.df2)};
 }
 function tResult(diff,se,df,level){
  const t=diff/se,h=tPpf((1+level)/2,df)*se;
  return {diff,se,df,t,p:tTwo(t,df),ci:[diff-h,diff+h]};
 }
 // One sample against mu. d = (M - mu) / SD; its interval comes from the noncentral t distribution.
 function tOne(x,mu=0,level=.95){
  const n=x.length;need(n>1,'n');const s=sd(x);need(s>0,'konstanta');
  const r=tResult(mean(x)-mu,s/sqrt(n),n-1,level);
  return {...r,n,mean:mean(x),sd:s,d:r.diff/s,dCi:nctLimits(r.t,n-1,level).map(v=>v/sqrt(n))};
 }
 // Paired: the one-sample test of the differences a - b (d is d_z, standardised by the SD of the differences).
 function tPaired(a,b,level=.95){need(a.length===b.length,'par');return tOne(a.map((v,i)=>v-b[i]),0,level);}
 // Two independent groups: Student and Welch. d uses the pooled SD, g is Hedges' exact small-sample correction.
 function tTwoGroups(a,b,level=.95){
  const n=a.length,m=b.length;need(n>1&&m>1,'n');
  const va=variance(a),vb=variance(b);need(va+vb>0,'konstanta');
  const df=n+m-2,sp=sqrt(((n-1)*va+(m-1)*vb)/df),k=sqrt(1/n+1/m),diff=mean(a)-mean(b),q=va/n+vb/m;
  const student=tResult(diff,sp*k,df,level),welch=tResult(diff,sqrt(q),q*q/((va/n)**2/(n-1)+(vb/m)**2/(m-1)),level);
  const d=diff/sp,j=exp(lgamma(df/2)-lgamma((df-1)/2))/sqrt(df/2);
  return {student,welch,d,g:df>1?d*j:null,dCi:nctLimits(student.t,df,level).map(v=>v*k)};
 }
 // One-way analysis of variance with Welch's version for unequal variances (null when a group has zero variance).
 function anova(groups){
  const a=oneF(groups);need(a.k>1,'grupe');need(groups.every(g=>g.length>1),'n');need(a.within>0,'konstanta');
  const ms=a.within/a.df2,f=a.between/a.df1/ms,total=a.between+a.within;
  let welch=null;
  if(groups.every(g=>variance(g)>0)){
   const w=groups.map(g=>g.length/variance(g)),W=sum(w),mm=sum(w.map((v,i)=>v*mean(groups[i])))/W;
   const l=sum(w.map((v,i)=>(1-v/W)**2/(groups[i].length-1))),k=a.k;
   const F=sum(w.map((v,i)=>v*(mean(groups[i])-mm)**2))/(k-1)/(1+2*(k-2)/(k*k-1)*l),df2=(k*k-1)/(3*l);
   welch={f:F,df1:k-1,df2,p:fSf(F,k-1,df2)};
  }
  return {...a,ms1:a.between/a.df1,ms,f,p:fSf(f,a.df1,a.df2),eta2:a.between/total,omega2:max(0,(a.between-a.df1*ms)/(total+ms)),welch};
 }
 const pairs=(n,f)=>{const out=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)out.push(f(i,j));return out;};
 // All pairwise differences: Tukey-Kramer (common variance) or Games-Howell (separate variances).
 function posthoc(groups,equal=true,level=.95){
  const a=anova(groups);if(!equal)need(groups.every(g=>variance(g)>0),'konstanta');
  return pairs(a.k,(i,j)=>{
   const x=groups[i],y=groups[j],u=(equal?a.ms:variance(x))/x.length,v=(equal?a.ms:variance(y))/y.length;
   const diff=mean(x)-mean(y),se=sqrt((u+v)/2),df=equal?a.df2:(u+v)**2/(u*u/(x.length-1)+v*v/(y.length-1)),h=tukeyPpf(level,a.k,df)*se;
   return {i,j,diff,se:se*Math.SQRT2,df,q:abs(diff)/se,p:tukeySf(abs(diff)/se,a.k,df),ci:[diff-h,diff+h]};
  });
 }

 // One-way ANOVA with repeated measures: k columns, one row per person (complete rows). Sphericity: Greenhouse-Geisser and
 // Huynh-Feldt epsilon and Mauchly's test with Box's second-order p. Mauchly's test is null for k = 2 (always met) and when
 // there are too few people for the covariance matrix.
 function rmAnova(cols){
  const k=cols.length,n=cols[0]?.length||0,d=k-1,m=n-1;need(k>1,'grupe');need(n>1,'n');need(cols.every(c=>c.length===n),'par');
  const all=mean(cols.flat()),byCol=cols.map(mean),byRow=cols[0].map((_,i)=>mean(cols.map(c=>c[i])));
  const between=n*sum(byCol.map(v=>(v-all)**2)),people=k*sum(byRow.map(v=>(v-all)**2)),rest=cols.map((c,j)=>c.map((v,i)=>v-byCol[j]-byRow[i]+all)),error=sum(rest.flat().map(v=>v*v));
  need(error>(between+people+error)*1e-24,'konstanta');
  const df1=d,df2=d*m,ms1=between/df1,ms=error/df2,f=ms1/ms,p=e=>fSf(f,df1*e,df2*e);
  // Covariance of the k-1 orthonormal (Helmert) contrasts.
  const h=Array.from({length:d},(_,r)=>cols[0].map((_,i)=>(sum(cols.slice(0,r+1).map(c=>c[i]))-(r+1)*cols[r+1][i])/sqrt((r+1)*(r+2))));
  const M=h.map(a=>h.map(b=>{const x=mean(a),y=mean(b);return sum(a.map((v,i)=>(v-x)*(b[i]-y)))/m;})),trace=sum(M.map((r,i)=>r[i])),square=sum(M.flat().map(v=>v*v));
  const gg=d===1?1:min(1,trace*trace/(d*square)),hf=d===1?1:n-1-d*gg>0?min(1,(n*d*gg-2)/(d*(n-1-d*gg))):1;
  let mauchly=null;
  if(d>1&&m>=d){
   // Determinant by elimination; the matrix is a covariance, so the pivots stay positive.
   const A=M.map(r=>[...r]);let w=1;for(let i=0;i<d;i++){w*=A[i][i]/(trace/d);for(let r=i+1;r<d;r++){const q=A[r][i]/A[i][i];for(let c=i;c<d;c++)A[r][c]-=q*A[i][c];}}
   if(w>1e-12){
    const rho=1-(2*d*d+d+2)/(6*d*m),chi=-m*rho*log(w),df=d*(d+1)/2-1,w2=(d+2)*(d-1)*(d-2)*(2*d**3+6*d*d+3*k+2)/(288*(m*d*rho)**2),q=chiSf(chi,df);
    mauchly={w,chi,df,p:min(1,max(0,q+w2*(chiSf(chi,df+4)-q)))};
   }
  }
  return {n,k,between,people,error,df1,df2,ms1,ms,f,p:p(1),gg,hf,pGG:p(gg),pHF:p(hf),mauchly,eta2p:between/(between+error),eta2g:between/(between+error+people)};
 }
 // Paired t tests for every pair of columns, p adjusted by Holm's method.
 function rmPairs(cols){
  const out=pairs(cols.length,(i,j)=>{const r=tPaired(cols[i],cols[j]);return {i,j,diff:r.diff,t:r.t,df:r.df,d:r.d,raw:r.p};});
  holm(out.map(q=>q.raw)).forEach((p,i)=>{out[i].p=p;});return out;
 }

 // ---------- ranks ----------
 // Number of ways to reach each rank sum by choosing m of the ranks 1..n (m = null: any subset).
 function ways(n,m){
  const top=n*(n+1)/2,rows=m===null?1:m+1,c=Array.from({length:rows},()=>new Float64Array(top+1));c[0][0]=1;
  for(let r=1;r<=n;r++){
   if(m===null){for(let s=top;s>=r;s--)c[0][s]+=c[0][s-r];}
   else for(let j=min(m,r);j>0;j--)for(let s=top;s>=r;s--)c[j][s]+=c[j-1][s-r];
  }
  return c[rows-1];
 }
 function exactTwo(c,s){
  let lo=0,hi=0,all=0;c.forEach((v,i)=>{all+=v;if(i<=s)lo+=v;if(i>=s)hi+=v;});
  return min(1,2*min(lo,hi)/all);
 }
 const EXACT=50;
 // Mann-Whitney U. Exact p without ties up to 50 cases in total, otherwise the normal approximation with corrections for
 // ties and continuity. r is the rank-biserial correlation, positive when the first group tends to have larger values.
 function mannWhitney(a,b){
  const n=a.length,m=b.length,N=n+m;need(n>0&&m>0,'n');
  const {r,ties}=ranks([...a,...b]),R=sum(r.slice(0,n)),u1=R-n*(n+1)/2,u2=n*m-u1,mu=n*m/2;
  need(ties<N**3-N,'konstanta');
  const s=sqrt(n*m/12*(N+1-ties/(N*(N-1)))),z=Math.sign(u1-mu)*max(0,abs(u1-mu)-.5)/s,exact=!ties&&N<=EXACT;
  return {u:min(u1,u2),u1,u2,z,exact,p:exact?exactTwo(ways(N,n),R):min(1,2*normSf(abs(z))),r:(u1-u2)/(n*m),ranks:[R/n,(N*(N+1)/2-R)/m],n:[n,m]};
 }
 // Wilcoxon signed ranks of a - b; zero differences are dropped (and counted).
 function wilcoxon(a,b){
  need(a.length===b.length,'par');
  // Differences of decimals carry rounding noise (0.3 - 0.1 against 0.2): without rounding equal differences would not tie.
  const all=a.map((v,i)=>Number((v-b[i]).toPrecision(12))),noise=max(...a.map(abs),...b.map(abs))*1e-12,d=all.filter(v=>abs(v)>noise),n=d.length;
  need(n>0,'konstanta');
  const {r,ties}=ranks(d.map(abs)),plus=sum(r.filter((_,i)=>d[i]>0)),total=n*(n+1)/2,minus=total-plus,mu=total/2;
  const s=sqrt(n*(n+1)*(2*n+1)/24-ties/48),exact=!ties&&n<=EXACT,z=Math.sign(plus-mu)*max(0,abs(plus-mu)-.5)/s;
  return {w:min(plus,minus),plus,minus,n,zeros:all.length-n,z,exact,p:exact?exactTwo(ways(n,null),plus):min(1,2*normSf(abs(z))),r:(plus-minus)/total,median:median(all)};
 }
 function holm(p){
  const order=p.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]),out=[];let run=0;
  order.forEach(([v,i],k)=>{run=max(run,min(1,v*(p.length-k)));out[i]=run;});
  return out;
 }
 // Kruskal-Wallis H with the tie correction, epsilon squared, and Dunn's pairwise tests with Holm's adjustment.
 function kruskal(groups){
  const k=groups.length,N=sum(groups.map(g=>g.length));need(k>1,'grupe');need(groups.every(g=>g.length>0),'n');
  const {r,ties}=ranks(groups.flat());need(ties<N**3-N,'konstanta');
  let at=0;const R=groups.map(g=>mean(r.slice(at,at+=g.length)));
  const h=(12/(N*(N+1))*sum(R.map((v,i)=>v*v*groups[i].length))-3*(N+1))/(1-ties/(N**3-N)),v=N*(N+1)/12-ties/(12*(N-1));
  const dunn=pairs(k,(i,j)=>{const z=(R[i]-R[j])/sqrt(v*(1/groups[i].length+1/groups[j].length));return {i,j,z,raw:min(1,2*normSf(abs(z)))};});
  holm(dunn.map(q=>q.raw)).forEach((p,i)=>{dunn[i].p=p;});
  return {h,df:k-1,p:chiSf(h,k-1),epsilon2:h/(N-1),ranks:R,n:N,dunn};
 }

 // Friedman's test (ranks within each person, corrected for ties) with Kendall's W, and Wilcoxon tests of every pair with
 // Holm's adjustment. Measurements that never differ get p = 1.
 function friedman(cols){
  const k=cols.length,n=cols[0]?.length||0;need(k>1,'grupe');need(n>1,'n');need(cols.every(c=>c.length===n),'par');
  const rows=cols[0].map((_,i)=>ranks(cols.map(c=>c[i]))),R=cols.map((_,j)=>mean(rows.map(q=>q.r[j]))),ties=sum(rows.map(q=>q.ties)),c=1-ties/(n*(k**3-k));need(c>1e-12,'konstanta');
  const q=(12*n/(k*(k+1))*sum(R.map(v=>v*v))-3*n*(k+1))/c;
  const post=pairs(k,(i,j)=>{try{const r=wilcoxon(cols[i],cols[j]);return {i,j,w:r.w,r:r.r,raw:r.p};}catch{return {i,j,w:0,r:0,raw:1};}});
  holm(post.map(v=>v.raw)).forEach((p,i)=>{post[i].p=p;});
  return {q,df:k-1,p:chiSf(q,k-1),w:q/(n*(k-1)),ranks:R,n,pairs:post};
 }

 // ---------- association ----------
 // McNemar's test of two paired yes/no answers. b and c count the people who changed in each direction; p is exact
 // (binomial), chi has the continuity correction. The odds ratio b/c has a Wald interval (null when nobody changed one way).
 function mcnemar(b,c,level=.95){
  const n=b+c,least=min(b,c);need(n>0,'konstanta');
  let p=0;for(let i=0;i<=least;i++)p+=exp(lgamma(n+1)-lgamma(i+1)-lgamma(n-i+1)-n*Math.LN2);
  const chi=max(0,abs(b-c)-1)**2/n,o=log(b/c),h=normPpf((1+level)/2)*sqrt(1/b+1/c);
  return {b,c,p:min(1,2*p),chi,pChi:chiSf(chi,1),odds:b&&c?{value:b/c,ci:[exp(o-h),exp(o+h)]}:null};
 }
 // Chi-square test of independence on a table of counts. Two by two tables also get Yates' correction, Fisher's exact test
 // and the odds ratio (null when a cell is zero).
 function chiSquare(t,level=.95){
  const rows=t.map(sum),cols=t[0].map((_,j)=>sum(t.map(r=>r[j]))),n=sum(rows);
  need(rows.length>1&&cols.length>1,'grupe');need(rows.every(v=>v>0)&&cols.every(v=>v>0),'grupe');
  const expected=rows.map(r=>cols.map(c=>r*c/n)),cell=f=>sum(t.flatMap((r,i)=>r.map((o,j)=>f(o,expected[i][j]))));
  const chi=cell((o,e)=>(o-e)**2/e),df=(rows.length-1)*(cols.length-1),flatE=expected.flat();
  const out={chi,df,p:chiSf(chi,df),n,expected,rows,cols,v:sqrt(chi/(n*min(rows.length-1,cols.length-1))),low:flatE.filter(e=>e<5).length,cells:flatE.length,least:min(...flatE),
   residuals:t.map((r,i)=>r.map((o,j)=>(o-expected[i][j])/sqrt(expected[i][j]*(1-rows[i]/n)*(1-cols[j]/n))))};
  if(rows.length===2&&cols.length===2){
   const [[a,b],[c,d]]=t,shift=min(.5,abs(a-expected[0][0])),y=cell((o,e)=>(abs(o-e)-shift)**2/e);
   const lc=(x,y)=>lgamma(x+1)-lgamma(y+1)-lgamma(x-y+1),pr=x=>exp(lc(rows[0],x)+lc(rows[1],cols[0]-x)-lc(n,cols[0]));
   const own=pr(a)*(1+1e-7);let p=0;for(let x=max(0,cols[0]-rows[1]);x<=min(rows[0],cols[0]);x++)if(pr(x)<=own)p+=pr(x);
   out.yates={chi:y,p:chiSf(y,1)};out.fisher=min(1,p);
   if(a&&b&&c&&d){const o=log(a*d/(b*c)),h=normPpf((1+level)/2)*sqrt(1/a+1/b+1/c+1/d);out.odds={value:exp(o),ci:[exp(o-h),exp(o+h)]};}else out.odds=null;
  }
  return out;
 }
 // Pearson r with the t test and Fisher's interval (needs four pairs).
 function pearson(x,y,level=.95){
  const n=x.length;need(n===y.length,'par');need(n>2,'n');need(!flat(x)&&!flat(y),'konstanta');
  const a=mean(x),b=mean(y),r=max(-1,min(1,sum(x.map((v,i)=>(v-a)*(y[i]-b)))/sqrt(ss(x)*ss(y)))),df=n-2;
  const one=1-abs(r)<1e-14,t=one?null:r*sqrt(df/(1-r*r));let ci=null;
  if(n>3&&!one){const h=normPpf((1+level)/2)/sqrt(n-3);ci=[Math.tanh(Math.atanh(r)-h),Math.tanh(Math.atanh(r)+h)];}
  return {r,n,df,t,p:one?0:tTwo(t,df),ci};
 }
 // Spearman's rho: Pearson's r of the ranks, p from the t approximation (rough below ten pairs). No interval is given.
 function spearman(x,y){need(x.length===y.length,'par');return {...pearson(ranks(x).r,ranks(y).r),ci:null};}
 // Least squares by Householder QR on centred, scaled columns. xs: predictors as columns; the intercept is always added.
 function regression(y,xs,level=.95){
  const n=y.length,k=xs.length,df=n-k-1;need(k>0,'grupe');need(xs.every(c=>c.length===n),'par');need(df>0,'n');
  need(!flat(y)&&xs.every(c=>!flat(c)),'konstanta');
  const my=mean(y),mx=xs.map(mean),sx=xs.map(c=>sqrt(ss(c))),A=xs.map((c,j)=>c.map(v=>(v-mx[j])/sx[j])),q=y.map(v=>v-my),R=Array.from({length:k},()=>Array(k).fill(0));
  for(let j=0;j<k;j++){
   const v=A[j].slice(j),norm=sqrt(sum(v.map(a=>a*a)));need(norm>1e-7,'kolinearno');
   const alpha=v[0]>0?-norm:norm;v[0]-=alpha;const vv=sum(v.map(a=>a*a));
   const reflect=c=>{const f=2*sum(v.map((a,i)=>a*c[j+i]))/vv;v.forEach((a,i)=>{c[j+i]-=f*a;});};
   for(let l=j;l<k;l++)reflect(A[l]);
   reflect(q);for(let l=j;l<k;l++)R[j][l]=A[l][j];
  }
  const solve=b=>{const x=Array(k).fill(0);for(let i=k-1;i>=0;i--)x[i]=(b[i]-sum(x.map((v,l)=>l>i?R[i][l]*v:0)))/R[i][i];return x;};
  const raw=solve(q),inv=Array.from({length:k},(_,j)=>solve(Array.from({length:k},(_,i)=>i===j?1:0)));
  // inv holds the columns of the inverse of R, so (X'X)^-1 = inv * inv'.
  const cov=(i,j)=>sum(inv.map(c=>c[i]*c[j])),b=raw.map((v,j)=>v/sx[j]),b0=my-sum(b.map((v,j)=>v*mx[j]));
  const fitted=y.map((_,i)=>my+sum(raw.map((v,j)=>v*(xs[j][i]-mx[j])/sx[j]))),residuals=y.map((v,i)=>v-fitted[i]);
  const sse=sum(residuals.map(e=>e*e)),sst=ss(y),ssr=max(0,sst-sse),r2=1-sse/sst;need(sse>sst*1e-24,'konstanta');
  const s2=sse/df,crit=tPpf((1+level)/2,df),coef=(value,se)=>{const t=value/se;return {b:value,se,t,p:tTwo(t,df),ci:[value-crit*se,value+crit*se]};};
  const se0=sqrt(s2*(1/n+sum(mx.flatMap((a,i)=>mx.map((c,j)=>a/sx[i]*c/sx[j]*cov(i,j))))));
  const slopes=b.map((v,j)=>({...coef(v,sqrt(s2*cov(j,j))/sx[j]),beta:v*sx[j]/sqrt(sst),vif:cov(j,j)}));
  const f=ssr/k/s2,dw=sum(residuals.slice(1).map((e,i)=>(e-residuals[i])**2))/sse;
  return {n,k,df,intercept:coef(b0,se0),slopes,r2,adj:1-(1-r2)*(n-1)/df,f,p:fSf(f,k,df),s:sqrt(s2),fitted,residuals,dw,sse,ssr};
 }
 // Breusch-Pagan test of constant residual variance (Koenker's studentized version): n R^2 of e^2 on the predictors.
 function breuschPagan(fit,xs){
  const e=fit.residuals.map(v=>v*v);if(flat(e))return {lm:0,df:xs.length,p:1};
  const lm=fit.n*regression(e,xs).r2;return {lm,df:xs.length,p:chiSf(lm,xs.length)};
 }
 // Cronbach's alpha of k items (columns, complete cases) with Feldt's interval, and the usual item statistics.
 function cronbach(items,level=.95){
  const k=items.length,n=items[0]?.length||0;need(k>1,'grupe');need(n>2,'n');need(items.every(c=>c.length===n),'par');
  const alphaOf=list=>{const tot=list[0].map((_,i)=>sum(list.map(c=>c[i]))),v=variance(tot);return v?list.length/(list.length-1)*(1-sum(list.map(variance))/v):null;};
  const alpha=alphaOf(items);need(alpha!==null,'konstanta');
  const a=(1-level)/2,d1=n-1,d2=(n-1)*(k-1),ci=[1-(1-alpha)*fPpf(1-a,d1,d2),1-(1-alpha)*fPpf(a,d1,d2)];
  const usable=items.every(c=>variance(c)>0),r=usable?mean(pairs(k,(i,j)=>pearson(items[i],items[j]).r)):null;
  const stats=items.map((c,i)=>{
   const rest=items.filter((_,j)=>j!==i),tot=rest[0].map((_,q)=>sum(rest.map(x=>x[q])));
   return {mean:mean(c),sd:sd(c),r:flat(c)||flat(tot)?null:pearson(c,tot).r,without:k>2?alphaOf(rest):null};
  });
  const totals=items[0].map((_,i)=>sum(items.map(c=>c[i])));
  return {alpha,ci,standard:r===null||1+(k-1)*r===0?null:k*r/(1+(k-1)*r),k,n,items:stats,mean:mean(totals),sd:sd(totals)};
 }

 // ---------- data ----------
 // A variable: {name, level (0 nominal, 1 ordinal, 2 scale), labels [[value,text]], miss [values], x [number|null]}.
 const LIMITS={rows:1000,vars:60,cells:10000,labels:40,name:40,label:40,miss:8};
 // Values for analysis: null (empty) and declared missing values become null.
 const column=v=>v.miss.length?v.x.map(a=>v.miss.includes(a)?null:a):v.x;
 // Rows where every variable has a value, as columns.
 function complete(vars){
  const c=vars.map(column),keep=c[0].map((_,i)=>i).filter(i=>c.every(x=>x[i]!==null));
  return {columns:c.map(x=>keep.map(i=>x[i])),rows:keep,dropped:c[0].length-keep.length};
 }
 const NONE=new Set(['','na','n/a','#n/a','#n/d','nan','null','.','-','–']);
 const blank=t=>NONE.has(t.trim().toLowerCase());
 const tidyNumber=t=>t.trim().replace(/^[−–]/,'-').replace(/[\s\u00a0\u202f]/g,'').replace(/%$/,'');
 // "1.234" and "1,234": one sign and exactly three digits after 1 to 999. The sign may be the decimal one or group thousands.
 // The column decides which sign is its decimal one (`evidence`); what the column does not decide is reported on the screen.
 const AMBIGUOUS=/^[+-]?[1-9]\d{0,2}([.,])\d{3}$/;
 const ambiguous=text=>AMBIGUOUS.test(tidyNumber(text));
 // The decimal sign these texts allow. mark: 'point' or 'comma'. strong: the sign is followed by a decimal part ("1.5", "0,125",
 // "1.234,5"), which may also decide for another column; several groups alone ("1.234.567", an ID or an address) may not.
 function evidence(texts){
  const found={point:0,comma:0},strong={point:0,comma:0};
  for(const t of texts){
   const s=tidyNumber(t);if(AMBIGUOUS.test(s))continue;
   let mark=null,part=true;
   if(/^[+-]?[1-9]\d{0,2}(,\d{3})+\.\d+$/.test(s))mark='point';
   else if(/^[+-]?[1-9]\d{0,2}(\.\d{3})+,\d+$/.test(s))mark='comma';
   else if(/^[+-]?[1-9]\d{0,2}(,\d{3}){2,}$/.test(s)){mark='point';part=false;}
   else if(/^[+-]?[1-9]\d{0,2}(\.\d{3}){2,}$/.test(s)){mark='comma';part=false;}
   else{const q=/^[+-]?\d*([.,])\d+(e[+-]?\d+)?$/i.exec(s);if(q)mark=q[1]==='.'?'point':'comma';}
   if(mark){found[mark]++;if(part)strong[mark]++;}
  }
  const one=c=>c.point&&!c.comma?'point':c.comma&&!c.point?'comma':null;
  return {mark:one(found),conflict:!!(found.point&&found.comma),strong};
 }
 // A number written with a decimal point or a decimal comma; thousands may be grouped by the other sign or by spaces.
 // A group never starts with 0. `how` settles "1.234" and "1,234": 'point' or 'comma' (the decimal sign; false means 'point'),
 // 'decimal' or 'thousands' (whatever the sign). Without it the sign as written is the decimal one.
 function number(text,how){
  let s=tidyNumber(text);const q=AMBIGUOUS.exec(s);
  if(q){
   const mark=how===false?'point':how,thousands=mark==='thousands'||mark==='point'&&q[1]===','||mark==='comma'&&q[1]==='.';
   s=thousands?s.replace(q[1],''):s.replace(',','.');
  }else if(/^[+-]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s))s=s.replaceAll('.','').replace(',','.');
  else if(/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s))s=s.replaceAll(',','');
  else s=s.replace(',','.');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s)&&abs(+s)<=1e12?+s:null;
 }
 // One typed or pasted cell. State of its column: choice ('decimal'|'thousands', the student's switch), proven ('point'|
 // 'comma', a decimal sign the column itself showed), hint ('comma' from another column), mixed (both signs were seen).
 // A comma before three digits is a decimal unless the student chose thousands, since that is how the app shows numbers.
 // Proof is only ever added: one value never replaces a proven sign or a choice. A single typed decimal comma (typed) is
 // only a hint. noted {'.'|',': 'decimal'|'thousands'} is how the listed cells of the column stand; a new cell follows them.
 function cellProve(state,texts,typed=false){
  const next={choice:null,proven:null,hint:null,mixed:false,...state},e=evidence(texts),{point,comma}=e.strong;
  if(!point&&!comma)return next;
  if(typed&&!point&&!texts.some(t=>/\.\d{3},\d/.test(t))){if(!next.proven)next.hint='comma';return next;}
  if(!next.proven&&!next.mixed){if(point&&comma)next.mixed=true;else next.proven=point?'point':'comma';}
  // A plain decimal comma in a point column is how the app itself writes it; only "1.234,5" contradicts the point.
  else if(next.proven==='comma'?point:next.proven==='point'&&texts.some(t=>/\.\d{3},\d/.test(t)))next.mixed=true;
  return next;
 }
 function cellRead(text,state){
  const next=cellProve(state,[text],true),conflict=next.mixed&&!state?.mixed,q=AMBIGUOUS.exec(tidyNumber(text));
  if(!q)return {value:number(text),open:false,conflict,state:next};
  const before={choice:null,proven:null,hint:null,mixed:false,...state},point=q[1]==='.';
  const standing=before.noted?.[q[1]];
  const how=before.choice||standing||(point&&(before.proven||before.hint)==='comma'?'thousands':'decimal');
  const quiet=!before.choice&&!standing&&!before.mixed&&(point?!!before.proven:before.proven==='comma');
  return {value:number(text,how),open:!quiet,conflict,state:next};
 }
 // What the app shows: the decimal comma, with one more zero where the column would read it back differently.
 function cellShow(value,state){
  const text=String(value).replace('.',',');
  return cellRead(text,state).value===value?text:text+'0';
 }
 // Measurement level of a column of numbers: two kinds of whole numbers are categories, a few small ones an order.
 function levelOf(good){
  const kinds=new Set(good),whole=good.every(Number.isInteger);
  if(whole&&kinds.size<=2)return 0;
  return whole&&kinds.size<=7&&good.length>=2*kinds.size&&min(...good)>=0&&max(...good)<=10?1:2;
 }
 // Rows of a CSV text; quotes may hold the separator and line breaks. Empty rows are dropped unless `keep` is set.
 function cells(text,sep,keep=false){
  const rows=[];let row=[],cell='',quoted=false;
  const end=()=>{row.push(cell);cell='';};
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(quoted){if(ch!=='"')cell+=ch;else if(text[i+1]==='"'){cell+='"';i++;}else quoted=false;}
   else if(ch==='"'&&cell==='')quoted=true;
   else if(ch===sep)end();
   else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;end();rows.push(row);row=[];}
   else cell+=ch;
  }
  if(cell!==''||row.length){end();rows.push(row);}
  return keep?rows:rows.filter(r=>r.some(c=>c.trim()!==''));
 }
 // Separator: a tab or a semicolon wins when present in the first line. A comma separates only when the first line has one,
 // so a single column of decimal commas under a plain heading stays one column.
 function separator(text){
  const line=(cells(text.slice(0,20000),'\u0000')[0]||[''])[0];
  return line.includes('\t')?'\t':line.includes(';')?';':line.includes(',')?',':/\n[^\n]*\t/.test(text)?'\t':';';
 }
 const unique=(name,used)=>{let n=name,i=2;while(used.has(n)){const tail=' '+i++;n=name.slice(0,LIMITS.name-tail.length)+tail;}used.add(n);return n;};
 // Text of a table -> {vars, notes, header, sep}. Text columns become codes 1..k with labels. A column that looks like a
 // name or a time stamp (nearly every value is different) is left out. A table over the limits throws RangeError.
 // opt.point {source column: 'decimal'|'thousands'} overrides the reading of "1.234" and "1,234". `ambiguous` lists the columns
 // that did not decide it themselves or were overridden, with texts and rows; `reading` says for each numeric variable how it was read and whether it decided that itself.
 function parseTable(text,opt={}){
  text=text.replace(/^\ufeff/,'');
  const sep=opt.sep||separator(text),raw=cells(text,sep),width=raw.reduce((w,r)=>max(w,r.length),0),notes=[];
  if(!raw.length)throw new RangeError('Nema podataka za uvoz.');
  const at=(r,j)=>(r[j]??'').trim();
  const comma=sep!==','&&raw.some(r=>r.some(c=>/^\s*[+\-−–]?[\d.\s\u00a0]*,\d+\s*%?\s*$/.test(c)));
  const num=c=>number(c,sep===','?'point':undefined),isText=c=>!blank(c)&&num(c)===null;
  const cols=Array.from({length:width},(_,j)=>j);
  const guess=cols.every(j=>blank(at(raw[0],j))||isText(at(raw[0],j)))&&cols.some(j=>{const first=at(raw[0],j);return isText(first)&&(raw.slice(1).some(r=>num(at(r,j))!==null)||raw.slice(1).every(r=>at(r,j)!==first));});
  const header=opt.header??guess,body=raw.slice(header?1:0),n=body.length;
  if(!n)throw new RangeError('Ispod naziva varijabli nema redaka s podacima.');
  if(n>LIMITS.rows)throw new RangeError('Tablica ima '+n+' redaka, a granica je '+LIMITS.rows+'.');
  const used=new Set(),vars=[],doubt=[],reading=[],owns=cols.map(j=>evidence(body.map(r=>at(r,j))));
  // What the other columns say, for a column that does not decide itself.
  const others=j=>{const sum={point:0,comma:0};owns.forEach((e,i)=>{if(i!==j){sum.point+=e.strong.point;sum.comma+=e.strong.comma;}});return sum.point&&!sum.comma?'point':sum.comma&&!sum.point?'comma':null;};
  for(const j of cols){
   // Outside a comma separated file a comma stays the decimal sign: a point in another column never turns "3,361" into thousands.
   const c=body.map(r=>at(r,j)),own=owns[j],other=own.mark||own.conflict?null:others(j),how=opt.point?.[j]||own.mark||(other==='point'&&sep!==','?'decimal':other)||(sep===','?'point':'decimal'),num=t=>number(t,how),filled=c.filter(v=>!blank(v)),title=(header?at(raw[0],j):'').slice(0,LIMITS.name).trim();
   if(!filled.length){if(title)notes.push('Stupac „'+title+'” je prazan i nije uvezen.');continue;}
   const name=title||'Varijabla '+(j+1),nums=filled.map(num),good=nums.filter(v=>v!==null);
   let x,labels=[],level=2;
   if(good.length>=.8*filled.length){
    x=c.map(v=>blank(v)?null:num(v));
    reading[vars.length]={choice:opt.point?.[j]||null,proven:own.mark,hint:other==='comma'?'comma':null,mixed:own.conflict};
    const cells=c.flatMap((t,i)=>ambiguous(t)?[[i,t]]:[]);
    if(cells.length&&(!own.mark||opt.point?.[j]))doubt.push({column:j,index:vars.length,name:unique(name,new Set(used)),how,cells});
    if(own.conflict)notes.push('Stupac „'+name+'” ima i decimalne točke i decimalne zareze. Provjeri pročitane vrijednosti.');
    if(good.length<filled.length){const bad=filled.filter(v=>num(v)===null);notes.push('U stupcu „'+name+'” ćelije koje nisu brojevi ('+bad.length+', npr. „'+bad[0].slice(0,30)+'”) ostavljene su praznima.');}
    level=levelOf(good);
   }else{
    const kinds=[...new Set(filled.map(v=>v.slice(0,LIMITS.label)))].sort((a,b)=>a.localeCompare(b,'hr',{numeric:true}));
    if(kinds.length>LIMITS.labels||(kinds.length>12&&kinds.length>filled.length/2)){notes.push('Stupac „'+name+'” nije uvezen jer ima previše različitih tekstova ('+kinds.length+'), pa je vjerojatno ime, oznaka ili vrijeme.');continue;}
    const code=new Map(kinds.map((t,i)=>[t,i+1]));
    x=c.map(v=>blank(v)?null:code.get(v.slice(0,LIMITS.label)));labels=kinds.map((t,i)=>[i+1,t]);level=0;
   }
   vars.push({name:unique(name,used),level,labels,miss:[],x});
  }
  if(!vars.length)throw new RangeError('Nema stupca s podacima koji se mogu analizirati.');
  if(vars.length>LIMITS.vars)throw new RangeError('Tablica ima '+vars.length+' varijabli, a granica je '+LIMITS.vars+'.');
  if(vars.length*n>LIMITS.cells)throw new RangeError('Tablica ima '+vars.length*n+' ćelija, a granica je '+LIMITS.cells+'. Uvezi samo stupce koje trebaš.');
  return {vars,notes,header,sep,comma,ambiguous:doubt,reading};
 }
 // Bytes of a file as text: UTF-8, UTF-16 with a mark, otherwise the Central European code page of older Excel files.
 function decode(bytes){
  const as=(e,fatal=false)=>new TextDecoder(e,{fatal}).decode(bytes);
  if(bytes[0]===255&&bytes[1]===254)return as('utf-16le');
  if(bytes[0]===254&&bytes[1]===255)return as('utf-16be');
  try{return as('utf-8',true);}catch{return as('windows-1250');}
 }
 return {CODES,StatError,LIMITS,normCdf,normPpf,chiSf,fSf,fPpf,tTwo,tCdf,tPpf,lgamma,invert,nctCdf,nctLimits,tukeySf,tukeyPpf,
  mean,sd,variance,median,quantile,ranks,describe,frequencies,box,shapiro,levene,tOne,tPaired,tTwoGroups,anova,posthoc,rmAnova,rmPairs,mannWhitney,wilcoxon,holm,kruskal,friedman,
  chiSquare,mcnemar,pearson,spearman,regression,breuschPagan,cronbach,column,complete,number,cellRead,cellShow,cellProve,ambiguous,evidence,levelOf,cells,separator,parseTable,decode};
})();
if(typeof module!=='undefined')module.exports=StatJezgra;
