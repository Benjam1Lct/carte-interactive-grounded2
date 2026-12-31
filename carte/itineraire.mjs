// Itinéraire à pied entre deux points, galeries comprises, sur le réseau de chemins du jeu (donnees/chemins.bin). Chargé au premier trajet, oublié après 10 minutes.
import fs from'fs';import path from'path';import{Murs,DON}from'./murs.mjs';
const F=path.join(DON,'chemins.bin');let R=null,W=null;const gene=new Set(); // passages où le tracé frôle un obstacle : évités ensuite s'il existe un autre chemin

const D3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function lire(){if(R)return R;const t=fs.readFileSync(F),b=t.buffer.slice(t.byteOffset,t.byteOffset+t.length),[n,nv,np,nl]=new Uint32Array(b,0,4);let q=16;const deb=new Uint32Array(b,q,n+1);q+=4*(n+1);const som=new Float32Array(b,q,3*nv);q+=12*nv;const pa=new Uint32Array(b,q,2*np);q+=8*np;const pb=new Float32Array(b,q,6*np);q+=24*np;const li=new Float32Array(b,q,6*nl);q+=24*nl;const sorte=new Uint8Array(b,q,n);
  // îlots
  const pere=Int32Array.from({length:n},(_,i)=>i),rac=i=>{while(pere[i]!==i)i=pere[i]=pere[pere[i]];return i};for(let i=0;i<np;i++)pere[rac(pa[2*i])]=rac(pa[2*i+1]);const ilot=new Int32Array(n),nb=new Map();for(let i=0;i<n;i++){const r=ilot[i]=rac(i);nb.set(r,(nb.get(r)||0)+1)}
  // cases de 8 m pour retrouver le sol le plus proche
  const large=new Map(),cases=new Map(),C=800,cle=(x,y)=>Math.floor(x/C)*8192+Math.floor(y/C);for(let i=0;i<n;i++){if(sorte[i]===255)continue;let a=1e9,c=1e9,d=-1e9,e=-1e9;for(let k=deb[i];k<deb[i+1];k++){a=Math.min(a,som[3*k]);d=Math.max(d,som[3*k]);c=Math.min(c,som[3*k+1]);e=Math.max(e,som[3*k+1])}for(let x=Math.floor(a/C);x<=d/C;x++)for(let y=Math.floor(c/C);y<=e/C;y++){const k=x*8192+y,l=cases.get(k);l?l.push(i):cases.set(k,[i])}
    // mêmes cases élargies de 1,5 m : deux bords séparés par une limite de case se retrouvent
    for(let x=Math.floor((a-150)/C);x<=(d+150)/C;x++)for(let y=Math.floor((c-150)/C);y<=(e+150)/C;y++){const k=x*8192+y,l=large.get(k);l?l.push(i):large.set(k,[i])}}
  R={n,deb,som,ilot,nb,cases,C,cle,sorte,passages:[]};try{W=new Murs()}catch{W=null}
  // petits sauts entre îlots, déjà vérifiés contre le décor par essai/murs.mjs : [sol, sol, sommet, sommet, sens permis (1 : aller, 2 : retour)]
  let S=[];try{const x=fs.readFileSync(path.join(path.dirname(F),'sauts.bin')),v=new Int32Array(x.buffer.slice(x.byteOffset,x.byteOffset+x.length));if(fs.existsSync(path.join(path.dirname(F),'murs.bin'))&&v[0]===-24&&v[1]===1)S=Array.from({length:v.length/5-1},(_,k)=>++k&&({i:v[5*k],j:v[5*k+1],a:v[5*k+2],c:v[5*k+3],s:v[5*k+4]}))}catch{}
  const L=[];for(let i=0;i<nl;i++){const p=[...li.subarray(6*i,6*i+3)],r=[...li.subarray(6*i+3,6*i+6)],a=sol(p,300),c=sol(r,300);if(a&&c&&W?.franchit(p,r))L.push([a.i,c.i,p,r,2,(r[2]-p[2]<=230?1:0)|(p[2]-r[2]<=230?2:0)])}
  // échelles et téléporteurs du jeu (5 : verrouillé au départ, pris seulement en dernier recours et signalé)
  let PS=[];try{PS=JSON.parse(fs.readFileSync(path.join(path.dirname(F),'passages.json')))}catch{}for(const x of PS){const b2=x.b||[x.a[0],x.a[1],x.a[2]+300*x.n],pied=p=>{const t=x.b&&sol(p,400);if(t&&Math.abs(t.p[2]-p[2])<150)return t;const s=solVu(p,500);return s&&!s.mur?s:null},a=pied(x.a),c=pied(b2);if(a&&c&&a.i!==c.i)L.push([a.i,c.i,a.p,c.p,x.ferme?5:x.b?4:3,3])}
  const N=np+S.length+L.length,A=new Uint32Array(2*N),B=new Float32Array(6*N),M=new Uint8Array(N),SE=new Uint8Array(N).fill(3);A.set(pa);B.set(pb);S.forEach((s,k)=>{const e=np+k;A.set([s.i,s.j],2*e);B.set([...som.subarray(3*s.a,3*s.a+3),...som.subarray(3*s.c,3*s.c+3)],6*e);M[e]=1;SE[e]=s.s});L.forEach(([i,j,p,r,s,se],k)=>{const e=np+S.length+k;A.set([i,j],2*e);B.set([...p,...r],6*e);M[e]=s;SE[e]=se});
  const d=new Uint32Array(n+1);for(let i=0;i<2*N;i++)d[A[i]+1]++;for(let i=0;i<n;i++)d[i+1]+=d[i];const w=d.slice(),V=new Uint32Array(2*N);for(let e=0;e<N;e++){V[w[A[2*e]]++]=e;V[w[A[2*e+1]]++]=e}
  // zones reliées entre elles, sauts et échelles compris
  const pz=Int32Array.from({length:n},(_,i)=>i),rz=i=>{while(pz[i]!==i)i=pz[i]=pz[pz[i]];return i};for(let e=0;e<N;e++)if(SE[e]===3)pz[rz(A[2*e])]=rz(A[2*e+1]);const zone=new Int32Array(n),nz=new Map();for(let i=0;i<n;i++){zone[i]=rz(i);nz.set(zone[i],(nz.get(zone[i])||0)+1)}
  Object.assign(R,{zone,parc:[...nz].sort((a,b)=>b[1]-a[1])[0][0],A,B,M,SE,d,V,sauts:S.length,grand:[...nb].sort((a,b)=>b[1]-a[1])[0][0]});return R}
// point du sol le plus proche (dans le polygone, en 3D)
function proche(i,p){const{deb,som}=R,a=deb[i],b=deb[i+1];let dedans=true,m=null,md=1e18;const S=k=>[som[3*k],som[3*k+1],som[3*k+2]];let signe=0;for(let k=a;k<b;k++){const u=S(k),v=S(k+1<b?k+1:a),c=(v[0]-u[0])*(p[1]-u[1])-(v[1]-u[1])*(p[0]-u[0]);if(c){if(signe&&Math.sign(c)!==signe)dedans=false;signe||=Math.sign(c)}const dx=v[0]-u[0],dy=v[1]-u[1],t=Math.max(0,Math.min(1,((p[0]-u[0])*dx+(p[1]-u[1])*dy)/(dx*dx+dy*dy||1))),q=[u[0]+t*dx,u[1]+t*dy,u[2]+t*(v[2]-u[2])],d=D3(p,q);if(d<md){md=d;m=q}}
  if(dedans){const u=S(a);for(let k=a+1;k+1<b;k++){const v=S(k),w=S(k+1),n=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);if(!n)continue;const s=((p[0]-u[0])*(w[1]-u[1])-(p[1]-u[1])*(w[0]-u[0]))/n,t=((v[0]-u[0])*(p[1]-u[1])-(v[1]-u[1])*(p[0]-u[0]))/n;if(s<-1e-6||t<-1e-6||s+t>1.00001)continue;const q=[p[0],p[1],u[2]+s*(v[2]-u[2])+t*(w[2]-u[2])],d=Math.abs(q[2]-p[2]);if(d<md){md=d;m=q}}}return[m,md]}
function sol(p,max=1200,ok){const{cases,C,cle}=R;let b=null;const r=Math.ceil(max/C);const vu=new Set();for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(const i of cases.get(cle(p[0]+x*C,p[1]+y*C))||[]){if(vu.has(i)||ok&&!ok(i))continue;vu.add(i);const[q,d]=proche(i,p),c=d+(R.nb.get(R.ilot[i])<8?250:0);if(d<=max&&(!b||c<b.c))b={i,p:q,d,c}}return b}
// même chose, mais sans mur ni plancher entre le point et le sol choisi ; à défaut le plus proche, marqué « mur »
function solVu(p,max=1200,ok,haut=40){if(!W)return sol(p,max,ok);const{cases,C,cle}=R,L=[],r=Math.ceil(max/C),vu=new Set();for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(const i of cases.get(cle(p[0]+x*C,p[1]+y*C))||[]){if(vu.has(i)||ok&&!ok(i))continue;vu.add(i);const[q,d]=proche(i,p);if(d<=max)L.push({i,p:q,d,c:d+(R.nb.get(R.ilot[i])<8?250:0)})}L.sort((a,b)=>a.c-b.c);const O=[p[0],p[1],p[2]+haut];
  for(const x of L.slice(0,60)){if(x.d<60)return x;const a=[x.p[0],x.p[1],x.p[2]+110],l=D3(a,O),t=haut>40?1:Math.max(.2,(l-70)/l);if(l<70||W.libre(a,a.map((v,k)=>v+(O[k]-v)*t)))return x}return L[0]?{...L[0],mur:true}:null}
// recherche du plus court chemin, de l'arrivée vers le départ
function chercher(dep,arr){const{A,B,M,SE,d,V,n}=R,N=M.length,g=new Float32Array(N).fill(Infinity),de=new Int32Array(N).fill(-1),cote=new Uint32Array(N),tas=[],T=[];const push=(f,e)=>{let i=tas.length;tas.push(e);T.push(f);while(i){const p=(i-1)>>1;if(T[p]<=f)break;T[i]=T[p];tas[i]=tas[p];i=p}T[i]=f;tas[i]=e};const pop=()=>{const r=tas[0],f=T.pop(),e=tas.pop(),L=tas.length;if(L){let i=0;for(;;){let c=2*i+1;if(c>=L)break;if(c+1<L&&T[c+1]<T[c])c++;if(T[c]>=f)break;T[i]=T[c];tas[i]=tas[c];i=c}T[i]=f;tas[i]=e}return r};
  const mil=e=>[(B[6*e]+B[6*e+3])/2,(B[6*e+1]+B[6*e+4])/2,(B[6*e+2]+B[6*e+5])/2];const pos=(e,p)=>{const ax=B[6*e],ay=B[6*e+1],az=B[6*e+2],x=B[6*e+3]-ax,y=B[6*e+4]-ay,z=B[6*e+5]-az,t=Math.max(.1,Math.min(.9,((p[0]-ax)*x+(p[1]-ay)*y+(p[2]-az)*z)/(x*x+y*y+z*z||1)));return[ax+t*x,ay+t*y,az+t*z]};
  const X=new Float32Array(3*N);const ouvre=(i,p,c,par)=>{for(let k=d[i];k<d[i+1];k++){const e=V[k];if(e===par||!(SE[e]&(A[2*e]===i?1:2)))continue;const q=M[e]?mil(e):pos(e,p),co=c+D3(p,q)*(q[2]>p[2]+30&&M[e]?1.5:1)+(M[e]===1?1500:M[e]===5?60000:M[e]>2?3000:0)+(!M[e]&&q[2]-p[2]>100&&q[2]-p[2]>1.73*Math.hypot(q[0]-p[0],q[1]-p[1])?4000:0)+(gene.has(e)?3000:0);if(co<g[e]-1){g[e]=co;de[e]=par;cote[e]=A[2*e]===i?A[2*e+1]:A[2*e];X.set(q,3*e);push(co+D3(q,arr.p),e)}}};
  if(dep.i===arr.i)return{L:[dep.p,arr.p],E:[]};ouvre(dep.i,dep.p,0,-1);const clos=new Uint8Array(N);let but=-1,prox=null;while(tas.length){const e=pop();if(clos[e])continue;clos[e]=1;const p=[X[3*e],X[3*e+1],X[3*e+2]],h=D3(p,arr.p);if(!prox||h<prox.h)prox={h,e};if(cote[e]===arr.i){but=e;break}ouvre(cote[e],p,g[e],e)}
  const ent=but>=0;if(!ent){if(!prox)return null;but=prox.e}const E=[];for(let e=but;e>=0;e=de[e])E.unshift(e);return{E,ent,reste:ent?0:prox.h,cote,X}}
// tend la ligne à travers les passages (méthode de l'entonnoir) pour un tracé naturel
function tendre(P,portes){const L=[P[0]];let a=P[0],g=a,d=a,ig=0,id=0;const aire=(a,b,c)=>(c[0]-a[0])*(b[1]-a[1])-(b[0]-a[0])*(c[1]-a[1]),eg=(a,b)=>Math.abs(a[0]-b[0])<1&&Math.abs(a[1]-b[1])<1;const Q=[...portes,[P[1],P[1]]];for(let i=0;i<Q.length;i++){const[G,D]=Q[i];if(aire(a,d,D)<=0){if(eg(a,d)||aire(a,g,D)>0){d=D;id=i}else{L.push(g);a=g;i=ig;g=d=a;id=ig;if(L.length>5000)break;continue}}if(aire(a,g,G)>=0){if(eg(a,g)||aire(a,d,G)<0){g=G;ig=i}else{L.push(d);a=d;i=id;g=d=a;ig=id;if(L.length>5000)break;continue}}}L.push(P[1]);return L}
// le tracé tendu suit le relief : un point à chaque passage traversé, puis on retire ceux qui n'apportent rien
function suivreSol(L,ps,es,mauvais){const O=[L[0]];let n=0;let s=0;for(const[g,d]of ps){const e=es[n++];for(let k=s;k<L.length-1;k++){const a=L[k],b=L[k+1],x=b[0]-a[0],y=b[1]-a[1],u=d[0]-g[0],v=d[1]-g[1],D=x*v-y*u;if(Math.abs(D)<1e-6)continue;const t=((g[0]-a[0])*v-(g[1]-a[1])*u)/D,w=((g[0]-a[0])*y-(g[1]-a[1])*x)/D;if(t<-1e-3||t>1.001||w<-.02||w>1.02)continue;while(s<k)O.push(L[++s]);O.push([a[0]+t*x,a[1]+t*y,g[2]+w*(d[2]-g[2])]);O.at(-1).e=e;break}}while(s<L.length-1)O.push(L[++s]);
  if(W)for(let i=1;i<O.length;i++){const p=O[i-1],q=O[i],e=q.e??p.e;if(e>=0&&D3(p,q)>5&&!W.libre([p[0],p[1],p[2]+110],[q[0],q[1],q[2]+110]))mauvais.add(e)}
  const G=new Uint8Array(O.length);G[0]=G[O.length-1]=1;const P=[[0,O.length-1]];while(P.length){const[a,b]=P.pop();let m=12,k=-1;const u=O[a],v=O[b],x=v[0]-u[0],y=v[1]-u[1],z=v[2]-u[2],l=x*x+y*y+z*z||1;for(let i=a+1;i<b;i++){const p=O[i],t=Math.max(0,Math.min(1,((p[0]-u[0])*x+(p[1]-u[1])*y+(p[2]-u[2])*z)/l)),d=Math.hypot(p[0]-u[0]-t*x,p[1]-u[1]-t*y,p[2]-u[2]-t*z);if(d>m){m=d;k=i}}if(k>=0){G[k]=1;P.push([a,k],[k,b])}}return O.filter((_,i)=>G[i])}
// à la nage : dans l'eau libre repérée par essai/nage.mjs, puis raccourci au plus droit sans toucher le décor
const ab=p=>p[0]>125000,eaux=[null,null];function eau(p){const q=ab(p)?1:0;if(!eaux[q]){try{const b=fs.readFileSync(path.join(path.dirname(F),`nage${q}.bin`)),h=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+56));eaux[q]={o:[h[0],h[1],h[2]],pas:h[3],n:[h[4],h[5],h[6]],G:b.subarray(56)}}catch{return null}}return eaux[q]}
const O3=[[0,0,0],[0,0,70],[0,0,-50]],va=(p,q)=>O3.every(o=>W.libre(p.map((v,k)=>v+o[k]),q.map((v,k)=>v+o[k]))),court=(p,q,m=90)=>{const d=D3(p,q),t=Math.max(0,(d-m)/d);return d<1||W.libre(p,p.map((v,k)=>v+(q[k]-v)*t))};
const centre=(E,i)=>{const[,y,z]=E.n;return[E.o[0]+(i/(y*z)|0)*E.pas,E.o[1]+((i/z|0)%y)*E.pas,E.o[2]+i%z*E.pas]};
// la case d'eau d'où l'on touche ce point sans mur entre les deux
function caseEau(E,p,large){const c=p.map((v,k)=>Math.round((v-E.o[k])/E.pas)),L=[];const r=large?2:1;for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z++){const a=c[0]+x,b=c[1]+y,d=c[2]+z;if(a<0||b<0||d<0||a>=E.n[0]||b>=E.n[1]||d>=E.n[2])continue;const i=(a*E.n[1]+b)*E.n[2]+d;if(E.G[i]){const q=centre(E,i);L.push([D3(q,p),i,q])}}L.sort((a,b)=>a[0]-b[0]);const f=L.find(x=>court(x[2],p,large));if(f||large)return f?.[1]??-1;return-1}
// l'objet peut être posé dans un coin, sous une pierre ou enterré : on accepte alors que les 4 derniers mètres soient masqués
const caseBut=(E,p)=>{const i=caseEau(E,p);return i<0?caseEau(E,p,400):i};
// remplit l'eau de proche en proche depuis une case ; fini(case) arrête. Renvoie [case trouvée, d'où l'on vient]
function nappe(E,i0,fini){const{G,n:[,y,z]}=E,X=y*z,de=new Int32Array(G.length).fill(-1),Q=new Int32Array(G.length);let a=0,b=1;Q[0]=i0;de[i0]=i0;while(a<b){const i=Q[a++];if(fini(i))return[i,de];const g=G[i];const v=(j,ok)=>{if(ok&&de[j]<0){de[j]=i;Q[b++]=j}};v(i+X,g&1);v(i+z,g&2);v(i+1,g&4);if(i>=X)v(i-X,G[i-X]&1);if(i>=z)v(i-z,G[i-z]&2);if(i)v(i-1,G[i-1]&4)}return[-1,de]}
const remonte=(E,de,i)=>{const L=[centre(E,i)];while(de[i]!==i){i=de[i];L.push(centre(E,i))}return L};
function droit(L){const R2=[L[0]];let i=0;while(i<L.length-1){let j=i+1,s=1;while(s){const k=j+s;if(k<L.length&&va(L[i],L[k])){j=k;s*=2}else s>>=1}R2.push(L[j]);i=j}return R2}
// un but enterré se rejoint à la surface du fond
const vise=b=>{const h=W.alt(b[0],b[1]);return[b[0],b[1],h!==null&&h>b[2]&&h-b[2]<1500?h+90:b[2]+60]};
function nager(a,b){const E=W&&eau(b);if(!E||ab(a)!==ab(b))return null;const A=[a[0],a[1],a[2]+120],Z=vise(b);if(D3(A,Z)<200||va(A,Z))return[a,b];const i=caseEau(E,A);if(i<0)return null;const j=caseBut(E,Z);
  let proche2=i,m=1e18;const[t,de]=nappe(E,i,k=>{if(j>=0)return k===j;const d=D3(centre(E,k),Z);if(d<m){m=d;proche2=k}return false}),f=t<0?proche2:t,L=remonte(E,de,f).reverse();const P=droit([A,...L]);P[0]=a;if(t>=0){while(P.length>2&&va(P.at(-3),P.at(-1))&&court(P.at(-3),Z))P.splice(-2,2,P.at(-1));P.push(Z);if(!court(P.at(-2),Z))return Object.assign(P.slice(0,-1).map(p=>p.map(Math.round)),{reste:Math.round(D3(P.at(-2),Z))})}const R2=P.map(p=>p.map(Math.round));return t>=0?R2:Object.assign(R2,{reste:Math.round(m)})}
// la rive la plus proche à la nage : [sol, case]
// la case d'eau la plus proche d'un but qu'on ne peut pas toucher (dans un bâtiment, une grotte…)
function caseProche(E,p,R=6){let m=(600*R)**2,r=-1;const c=p.map((v,k)=>Math.round((v-E.o[k])/E.pas));for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(let z=-R;z<=R;z++){const a=c[0]+x,b=c[1]+y,d=c[2]+z;if(a<0||b<0||d<0||a>=E.n[0]||b>=E.n[1]||d>=E.n[2])continue;const i=(a*E.n[1]+b)*E.n[2]+d;if(!E.G[i])continue;const q=D3(centre(E,i),p)**2;if(q<m){m=q;r=i}}return r}
function rive(p){const E=W&&eau(p);let i=E?caseBut(E,vise(p)):-1;if(E&&i<0)i=caseProche(E,p);if(i<0)return null;const bord=k=>centre(E,k)[2]>-5500;let r=null,n=0;const[t]=nappe(E,i,k=>{if(!bord(k)||n>400)return n>400;const c=centre(E,k),s=sol(c,900,i=>R.zone[i]===R.parc&&R.som[3*R.deb[i]+2]>-5000);if(!s)return false;n++;const q=[s.p[0],s.p[1],s.p[2]+120];if(!court(c,q))return false;r=s.p.map(Math.round);return true});return t<0?null:r}
const nage=(de,a)=>{const pts=nager(de,a);return pts?{nage:{de:de.map(Math.round),a:a.map(Math.round),pts},...(pts.reste?{reste:pts.reste,coupe:pts.reste>800}:{})}:{nageKo:1}};
// ---- là où les créatures ne marchent pas (hauteurs, meubles, toits) : on cherche un passage dans l'air libre, de proche en proche, sans traverser de mur.
// On part du but et on remonte vers une zone voulue ; tomber coûte peu, longer une paroi en montant davantage, flotter loin de tout beaucoup.
const COUT=2e5;let parZone=null;const memoire=new Map();
const centreP=i=>{const{deb,som}=R,m=deb[i+1]-deb[i],c=[0,0,0];for(let k=deb[i];k<deb[i+1];k++)for(let q=0;q<3;q++)c[q]+=som[3*k+q]/m;return c},haut=p=>[Math.round(p[0]),Math.round(p[1]),Math.round(p[2])+110];// valeurs entières partout : ce qui est vérifié est exactement ce qui est tracé
// large d'abord, puis plus fin si on est enfermé dans un petit espace. sortie : on part de p0 au lieu d'y arriver
let LIENS=null;const signe=()=>R.n+'-'+R.sauts+'-'+R.M.length;
function relie(p0,i0,buts,sortie,t=1){if(!sortie&&i0>=0&&buts.has(R.parc)){// passages déjà trouvés par essai/liens.mjs
    if(!LIENS){try{const j=JSON.parse(fs.readFileSync(path.join(path.dirname(F),'liens.json')));LIENS=j.signe===signe()?j.zones:{}}catch{LIENS={}}}const l=t===1&&LIENS[R.zone[i0]];if(l!==undefined&&l!==false&&!buts.has(R.zone[i0]))return l?l.map(([poly,...p])=>({poly,p})):null}
  let r=relie1(p0,i0,buts,sortie,160,6000*t);if(r)return r;if(fermeP)r=relie1(p0,i0,buts,sortie,70,1500);if(r||sortie)return r;
  // enfermé (dans une pierre, une croûte, un mur à casser) : on s'arrête juste devant, au plus près
  return relie1(p0,i0,buts,sortie,160,3000,true)}
let fermeP=false;// la recherche a tout rempli sans trouver de sortie
function relie1(p0,i0,buts,sortie,PAS,duree,perce,vers){// vers : { G : cap, ok(p) : arrivé } au lieu d'une zone de sol
fermeP=false;if(!W)return null;const kc=i0>=0&&!vers?R.zone[i0]+'|'+[...buts].sort()+'|'+!!sortie+PAS+!!perce:null,m0=kc&&memoire.get(kc);if(m0!==undefined&&m0!==null){fermeP=!m0;return m0||null}
  // cap : le grand sol le plus proche, pour ne pas remplir tout le ciel
  const G=vers?vers.G:cap(p0),h=p=>G?2*Math.hypot(p[0]-G[0],p[1]-G[1])+4*Math.abs(p[2]-G[2]):0;
  if(!parZone){parZone=new Map();for(let i=0;i<R.n;i++){const z=R.zone[i];if(z===R.parc||R.sorte[i]===255)continue;const l=parZone.get(z);l?l.push(i):parZone.set(z,[i])}}
  const N=[],cles=new Map(),tas=[],vuZ=new Set(),clos=[];const push=(c,n)=>{let i=tas.length;tas.push([c,n]);while(i){const p=(i-1)>>1;if(tas[p][0]<=c)break;tas[i]=tas[p];i=p}tas[i]=[c,n]},pop=()=>{const r=tas[0],e=tas.pop();if(tas.length){let i=0;for(;;){let c=2*i+1;if(c>=tas.length)break;if(c+1<tas.length&&tas[c+1][0]<tas[c][0])c++;if(tas[c][0]>=e[0])break;tas[i]=tas[c];i=c}tas[i]=e}return r[1]};
  const met=(k,p,c,de,poly)=>{let n=cles.get(k);if(n===undefined){n=N.length;N.push({p,c:1e18,de:-1,poly,k});cles.set(k,n)}if(!clos[n]&&c<N[n].c-1){N[n].c=c;N[n].de=de;N[n].p=p;push(c+h(p),n)}};
  const O=haut(p0),cell=(x,y,z,c,de)=>met((x+4096)*67108864+(y+4096)*8192+z+4096,[O[0]+x*PAS,O[1]+y*PAS,O[2]+z*PAS],c,de,-1),sol0=(i,p,c,de)=>met(-1-i,p,c,de,i);
  if(perce){for(let x=-5;x<6;x++)for(let y=-5;y<6;y++)for(let z=-5;z<6;z++){const l=Math.hypot(x,y,z);if(l>.5&&l<5.5)cell(x,y,z,l*l*1500,-1)}}else if(i0>=0)sol0(i0,p0,0,-1);else cell(0,0,0,0,-1);const lim=Date.now()+duree;let n=0,fin=-1,lent=false;
  while(tas.length){const a=pop();if(clos[a])continue;clos[a]=1;const A=N[a];if(A.c>COUT||(++n&255)===0&&Date.now()>lim){lent=true;break}
    if(A.poly>=0){const z=R.zone[A.poly];if(buts.has(z)){fin=a;break}
      if(!vuZ.has(z)){vuZ.add(z);for(const j of parZone.get(z)||[]){const q=centreP(j);sol0(j,q,A.c+D3(q,A.p),a)}}
      for(let k=R.d[A.poly];k<R.d[A.poly+1];k++){const e=R.V[k],s=R.A[2*e]===A.poly,j=s?R.A[2*e+1]:R.A[2*e];if(R.zone[j]!==z&&R.SE[e]&(s===!!sortie?1:2))sol0(j,centreP(j),A.c+600+D3(centreP(j),A.p),a)}
      const H=haut(A.p),[x,y,w]=H.map((v,q)=>Math.round((v-O[q])/PAS));for(const dz of[0,1]){const q=[O[0]+x*PAS,O[1]+y*PAS,O[2]+(w+dz)*PAS];if(W.libre(H,q))cell(x,y,w+dz,A.c+150,a)}continue}
    if(vers?.ok(A.p)){fin=a;break}
    const k=A.k,z=k%8192-4096,y=Math.floor(k/8192)%8192-4096,x=Math.floor(k/67108864)-4096,L=[];let paroi=0;for(const[dx,dy,dz]of V6){const q=[A.p[0]+dx*PAS,A.p[1]+dy*PAS,A.p[2]+dz*PAS];if(W.libre(A.p,q))L.push([dx,dy,dz]);else paroi++}
    for(const[dx,dy,dz]of L){const monte=sortie?dz:-dz;cell(x+dx,y+dy,z+dz,A.c+PAS*(monte<0?1:monte>0?paroi?4:12:paroi?1.8:3),a)}
    const g=!L.some(v=>v[2]<0)&&sol(A.p,260);if(g&&W.libre(A.p,[Math.round(g.p[0]),Math.round(g.p[1]),Math.round(g.p[2])+60]))sol0(g.i,g.p,A.c+D3(g.p,A.p),a)}
  fermeP=fin<0&&!lent;let r=null;if(fin>=0){const S=[];for(let a=fin;a>=0;a=N[a].de)S.push(N[a]);r=S}if(kc){if(memoire.size>400)memoire.clear();memoire.set(kc,r||false)}return r}
// le grand sol le plus proche, par cercles de plus en plus larges ; à défaut le relief en dessous
function cap(p){const ok=i=>R.zone[i]===R.parc;for(const r of[1500,4000,9000]){const s=sol(p,r,ok);if(s)return s.p}const h=W.alt(p[0],p[1]);return h===null?null:[p[0],p[1],h]}
const V6=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
// raccourcit un passage en l'air sans toucher le décor
function tend2(P){const L=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+40);while(j>i+1&&!W.libre(P[i],P[j]))j--;L.push(P[j]);i=j}return L}
// suite de tronçons entre deux points : marche dans une zone, puis passage en l'air, etc.
function enchaine(S,fin0){const L=[],pose=(s,v)=>{const h=haut(s);return W.libre(h,v)?h:[h[0],h[1],h[2]-50]};// sous un plafond bas, on passe au ras du sol
  for(let i=0;i<S.length;){if(S[i].poly>=0){let j=i;while(j+1<S.length&&S[j+1].poly>=0)j++;L.push({sol:[S[i],S[j]]});i=j+1}else{let j=i;while(j+1<S.length&&S[j+1].poly<0)j++;const P=S.slice(i,j+1).map(s=>s.p);if(i)P.unshift(pose(S[i-1].p,P[0]));if(j+1<S.length)P.push(pose(S[j+1].p,P.at(-1)));else if(fin0)P.push(haut(fin0));L.push({air:P});i=j+1}}return L}
export function lienDe(i,p,t){const S=relie(p,i,new Set([R.parc]),false,t);if(!S)return null;return coupeZ(S,R.zone[i]).map(s=>[s.poly,...s.p.map(Math.round)])}
// ne garde que la partie hors de la zone d'où l'on vient : le reste s'y fait à pied
const coupeZ=(S,z)=>{const k=S.findIndex(s=>s.poly>=0&&R.zone[s.poly]===z);return k<0?S:S.slice(0,k+1)};
export const pourLiens={lire,signe,lienDe,zone:i=>R.zone[i],parc:()=>R.parc,but:p=>{const s=solVu(p,1600,i=>R.zone[i]===R.parc);if(s&&!s.mur)return null;const x=solVu(p,1600);return x&&!x.mur?x:null}};
export function complet(a,b){lire();const{dep,arr}=bouts(a,b);if(!dep)return null;const zd=R.zone[dep.i],za=arr&&!arr.mur?R.zone[arr.i]:-1;if(za===zd)return null;
  const T=[];let ici={i:dep.i,p:dep.p};const ajoute=S=>{for(const t of enchaine(S,null)){if(t.air){const P=tend2(t.air).map(p=>[p[0],p[1],p[2]-(p[2]>-1e8?70:0)]);T.push({pts:P.map(p=>p.map(Math.round)),sauts:[],reste:0,air:1,monte:Math.round(P.at(-1)[2]-P[0][2])});ici=null;continue}const[u,v]=t.sol;const de=ici||{i:u.poly,p:u.p};if(de.i!==v.poly||D3(de.p,v.p)>150){const r=itineraire(de.p,v.p,0,{i:de.i,p:de.p,d:0},{i:v.poly,p:v.p,d:0});if(!r.pts||r.coupe)return false;T.push(r)}ici={i:v.poly,p:v.p}}return true};
  // du but vers le grand sol (ou celui du joueur)
  let S=relie(arr&&!arr.mur?arr.p:b,arr&&!arr.mur?arr.i:-1,new Set(ab(b)?[zd]:[zd,R.parc]),false);if(!S)return null;if(za>=0)S=coupeZ(S,za);let s0=null;
  if(R.zone[S[0].poly]!==zd){s0=relie(dep.p,dep.i,new Set([R.parc]),true);if(!s0)return null;s0=coupeZ(s0,zd);if(!ajoute([...s0].reverse()))return null}
  const p1=S[0],r1=itineraire(ici.p,p1.p,0,{i:ici.i,p:ici.p,d:0},{i:p1.poly,p:p1.p,d:0});if(!r1.pts||r1.coupe)return null;T.push(r1);ici={i:p1.poly,p:p1.p};if(!ajoute(S))return null;
  if(arr&&!arr.mur&&ici&&D3(ici.p,arr.p)>100){const r=itineraire(ici.p,arr.p,0,{i:ici.i,p:ici.p,d:0},{i:arr.i,p:arr.p,d:0});if(r.pts&&!r.coupe)T.push(r)}
  const f=T.at(-1);f.reste=Math.round(D3(f.pts.at(-1),b));if(f.reste>150&&!W.libre(haut(f.pts.at(-1)),haut(b)))f.mur=1;return T}
// du sol ferme jusqu'à l'eau (bassin du poste de plongée, bord d'un avant-poste)
function versEau(a){const E=W&&eau(a),dep=E&&solVu(a,2500,null,60),c=dep?caseProche(E,a,15):-1;if(c<0)return null;const S=relie1(dep.p,dep.i,new Set(),true,160,4000,false,{G:centre(E,c),ok:p=>caseEau(E,p)>=0});if(!S)return null;const T=[];let ici={i:dep.i,p:dep.p};
  for(const t of enchaine([...S].reverse(),null)){if(t.air){const P=tend2(t.air);T.push({pts:P.map(p=>[p[0],p[1],p[2]-70].map(Math.round)),sauts:[],reste:0,air:1,monte:Math.round(P.at(-1)[2]-P[0][2])});ici=null;continue}const[u,v]=t.sol,de=ici||{i:u.poly,p:u.p};if(de.i!==v.poly||D3(de.p,v.p)>150){const r=itineraire(de.p,v.p,0,{i:de.i,p:de.p,d:0},{i:v.poly,p:v.p,d:0});if(r.pts&&!r.coupe)T.push(r)}ici={i:v.poly,p:v.p}}return T.length?T:null}
function bouts(a,b){const grandI=i=>R.nb.get(R.ilot[i])>30;const bon=x=>x&&!x.mur,Z=z=>i=>R.zone[i]===z;let dep=solVu(a,2500,grandI,60);if(!bon(dep))dep=[solVu(a,2500,null,60),dep].find(bon)||dep||sol(a,2500);if(dep&&R.zone[dep.i]!==R.parc){const g=solVu(a,1200,Z(R.parc),60);if(bon(g))dep=g}
  // l'arrivée : de préférence un sol relié au départ et sans mur jusqu'à l'objet
  let arr=null;if(dep){const g=solVu(b,1600,Z(R.zone[dep.i]));arr=bon(g)?g:null}arr||=solVu(b,1600);return{dep,arr}}
export function itineraire(a,b,essai=0,dep,arr){lire();if(!dep)({dep,arr}=bouts(a,b));
  if(!dep||!arr)return{raison:dep?'arrivee':'depart'};
  let r=chercher(dep,arr),grimpe=0;// départ sur un bout de sol isolé : on repart du grand réseau le plus proche
  if((!r||r.ent===false)&&R.zone[dep.i]!==R.parc){const surGrand=i=>R.zone[i]===R.parc,d2=solVu(a,6000,surGrand,60)||solVu(a,15000,surGrand,60),r2=d2&&chercher(d2,arr);if(r2&&(r2.ent!==false||!r||r2.reste<r.reste*.5)){r=r2;dep=d2;grimpe=Math.round(d2.d)}}
  if(!r)return{raison:'bloque'};const{deb,som,B,M,cote}=R;const fin=r.ent===false?[r.X[3*r.E.at(-1)],r.X[3*r.E.at(-1)+1],r.X[3*r.E.at(-1)+2]]:arr.p;
  if(!r.E.length)return{pts:[dep.p,arr.p],sauts:[],reste:Math.round(arr.d),...(arr.mur?{mur:1}:{}),...(dep.mur?{depMur:1}:{})};
  // tronçons entre sauts, chacun tendu à part ; la hauteur vient des bords traversés
  const pts=[],sauts=[],mauvais=new Set();let ici=dep.p,ps=[],ms=[],es=[];const clore=f=>{pts.push(...suivreSol(tendre([ici,f],ps),ps,es,mauvais));es=[];ps=[];ms=[]};
  let poly=dep.i;for(const e of r.E){const u=[...B.subarray(6*e,6*e+3)],v=[...B.subarray(6*e+3,6*e+6)];if(M[e]){const s=R.A[2*e]===poly;clore(s?u:v);sauts.push({de:(s?u:v).map(Math.round),a:(s?v:u).map(Math.round),lien:M[e]===2,...(M[e]>2?{t:M[e]===3?'echelle':'tube',...(M[e]===5?{ferme:1}:{})}:{})});ici=s?v:u}else{let x=0,y=0,m=deb[poly+1]-deb[poly];for(let k=deb[poly];k<deb[poly+1];k++){x+=som[3*k]/m;y+=som[3*k+1]/m}const g=(u[0]-x)*(v[1]-y)-(u[1]-y)*(v[0]-x)<0;ps.push(g?[u,v]:[v,u]);es.push(e);ms.push(r.X.slice(3*e,3*e+3))}poly=r.cote[e]}clore(fin);
  if(essai<3){let neuf=0;for(const e of mauvais)if(!gene.has(e)){gene.add(e);neuf++}if(neuf)return itineraire(a,b,essai+1,dep,arr)}
  const L=pts.filter((p,i)=>!i||D3(p,pts[i-1])>1).map(p=>p.map(Math.round));return{pts:L,sauts,grimpe,reste:Math.round(D3(fin,b)),coupe:r.ent===false,...(arr.mur?{mur:1}:{}),...(dep.mur?{depMur:1}:{}),long:Math.round(L.reduce((s,p,i)=>i?s+D3(p,L[i-1]):0,0))}}
// trajet complet, plongée vers l'Abîme comprise : une liste de tronçons
const PLONGEE=[-47117,976,-25162],BASSIN=[236000,144100,36200];
export function trajet(a,b){lire();if(ab(a)&&!ab(b))return{mot:'Remonte d’abord au parc : cet endroit n’est pas dans l’Abîme.'};
  // un passage à grimper ou à descendre plutôt qu'un tracé qui s'arrête ; à défaut le bout de chemin connu, sinon la direction
  const net=r=>r.pts&&!r.coupe&&!(r.grimpe>300)&&!(r.mur&&r.reste>500),mieux=(r,a,b)=>{if(net(r))return[r];const T=W&&complet(a,b);if(T&&(!r.pts||r.coupe||r.grimpe>300||T.at(-1).reste<r.reste))return T;return[r.pts?r:{pts:[a.map(Math.round)],reste:Math.round(D3(a,b)),sauts:[],coupe:true}]};
  const abysse=(a,b)=>{const r=itineraire(a,b);if(r.pts&&!r.coupe)return[r];let n=nage(a,b);if(n.nageKo)for(const d of a[2]>3e4?[a,BASSIN]:[a]){const T=versEau(d);if(T){const n2=nage(T.at(-1).pts.at(-1),b);if(n2.nage)return[...T,{pts:[n2.nage.de],reste:0,sauts:[],...n2}]}}if(!n.nage||n.coupe){const T=complet(a,b);if(T)return T}return[n.nage?{pts:[a.map(Math.round)],reste:0,sauts:[],...n}:r.pts?r:{pts:[a.map(Math.round)],reste:Math.round(D3(a,b)),sauts:[],nageKo:1}]};
  if(!ab(a)&&!ab(b)){const r=itineraire(a,b);if(net(r)||!W)return{L:[r]};const de=p=>p[2]<-4800&&!!eau(p)&&caseEau(eau(p),[p[0],p[1],p[2]+120])>=0;
    if(de(a)){const n=de(b)&&nage(a,b);if(n?.nage&&!n.coupe)return{L:[{pts:[a.map(Math.round)],reste:0,sauts:[],...n}]};const s=rive(a);if(s){const n1=nage(a,s),r2=itineraire(s,b);if(n1.nage&&!n1.coupe&&r2.pts&&(!r2.coupe||!r.pts||r2.reste<r.reste))return{L:[{pts:[a.map(Math.round)],reste:0,sauts:[],...n1},r2]}}}
    if(b[2]<-4500){const s=rive(b);if(s){const r1=itineraire(a,s);if(r1.pts&&!r1.coupe){const n=nage(s,b);if(n.nage&&(!n.coupe||!r.pts||n.reste<r.reste))return{L:[{...r1,reste:0,...n}]}}}}const m=mieux(r,a,b),f=m.at(-1);// dans le poste de plongée, tout au fond de la mare : au moins jusqu'à son entrée
    if(f.coupe&&b[2]<-15000&&D3(b,PLONGEE)>300&&D3(b,PLONGEE)<Math.min(15000,f.reste)){const T=trajet(a,PLONGEE).L;if(!T.at(-1).coupe){Object.assign(T.at(-1),{reste:Math.round(D3(PLONGEE,b)),coupe:true});return{L:T}}}return{L:m}}
  if(ab(a))return{L:abysse(a,b)};const z=JSON.parse(fs.readFileSync(path.join(path.dirname(F),'points.json'))).zones.find(z=>z.k==='Abyss_Touchdown'),q=[0,1,2].map(k=>(z.i[k]+z.a[k])/2);return{L:[...trajet(a,PLONGEE).L,...abysse(q,b).map(r=>({...r,abime:1}))],plongee:1}}
export const libre=(a,b)=>W?.libre(a,b);
