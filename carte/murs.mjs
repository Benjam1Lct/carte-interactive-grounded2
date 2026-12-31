// Dit si une ligne traverse un obstacle du décor : modèles solides (donnees/murs.bin, fait par essai/murs.mjs) et relief du sol.
// Les modèles ne sont lus qu'au moment où une ligne passe près d'eux, puis oubliés s'il y en a trop.
import fs from'fs';import path from'path';import{fileURLToPath}from'url';
export const DON=process.env.CARTE_DON?fileURLToPath(new URL(process.env.CARTE_DON,new URL('../essai/',import.meta.url))):path.join(path.dirname(fileURLToPath(import.meta.url)),'donnees');
export const CASE=2000,N=19;const lit=f=>{const b=fs.readFileSync(path.join(DON,f));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const cle=(x,y)=>(Math.floor(x/CASE)+500)*1000+Math.floor(y/CASE)+500;
// arbre de boîtes sur les triangles d'un modèle
function arbre(T){const n=T.length/9,o=Uint32Array.from({length:n},(_,i)=>i),c=new Float32Array(3*n);for(let i=0;i<n;i++)for(let k=0;k<3;k++)c[3*i+k]=(T[9*i+k]+T[9*i+3+k]+T[9*i+6+k])/3;const B=[],I=[];
  const fait=(a,b)=>{const id=I.length/2,m=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let i=a;i<b;i++)for(let v=0;v<9;v++){const x=T[9*o[i]+v],k=v%3;if(x<m[k])m[k]=x;if(x>m[3+k])m[3+k]=x}B.push(...m);I.push(0,0);if(b-a<=6){I[2*id]=-a-1;I[2*id+1]=b;return id}let ax=0;for(const k of[1,2])if(m[3+k]-m[k]>m[3+ax]-m[ax])ax=k;o.subarray(a,b).sort((x,y)=>c[3*x+ax]-c[3*y+ax]);const mi=a+b>>1;fait(a,mi);I[2*id]=I.length/2;fait(mi,b);I[2*id+1]=0;return id};
  if(n)fait(0,n);const T2=new Float32Array(T.length);for(let i=0;i<n;i++)T2.set(T.subarray(9*o[i],9*o[i]+9),9*i);return{B:new Float32Array(B),I:new Int32Array(I),T:T2,n}}
const pile=new Int32Array(256);
function touche(A,px,py,pz,dx,dy,dz){if(!A.n)return false;const{B,I,T}=A,ix=1/dx,iy=1/dy,iz=1/dz;let s=0;pile[s++]=0;while(s){const k=pile[--s],q=6*k;let a=0,b=1,u,v;
    u=(B[q]-px)*ix;v=(B[q+3]-px)*ix;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;u=(B[q+1]-py)*iy;v=(B[q+4]-py)*iy;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;u=(B[q+2]-pz)*iz;v=(B[q+5]-pz)*iz;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;if(a>b)continue;
    if(I[2*k]>=0){pile[s++]=k+1;pile[s++]=I[2*k];continue}
    for(let i=-I[2*k]-1;i<I[2*k+1];i++){const o=9*i,ax=T[o],ay=T[o+1],az=T[o+2],e1=T[o+3]-ax,e2=T[o+4]-ay,e3=T[o+5]-az,f1=T[o+6]-ax,f2=T[o+7]-ay,f3=T[o+8]-az,h1=dy*f3-dz*f2,h2=dz*f1-dx*f3,h3=dx*f2-dy*f1,d=e1*h1+e2*h2+e3*h3;if(d>-1e-9&&d<1e-9)continue;const f=1/d,s1=px-ax,s2=py-ay,s3=pz-az,m=f*(s1*h1+s2*h2+s3*h3);if(m<0||m>1)continue;const q1=s2*e3-s3*e2,q2=s3*e1-s1*e3,q3=s1*e2-s2*e1,w=f*(dx*q1+dy*q2+dz*q3);if(w<0||m+w>1)continue;const t=f*(f1*q1+f2*q2+f3*q3);if(t>=0&&t<=1)return true}}return false}
export class Murs{
  constructor(W,E){s_init(this,W||JSON.parse(fs.readFileSync(path.join(DON,'monde.json'))),E||new Float32Array(lit('murs.bin')))}
  modele(m){let A=this.mod.get(m);if(A)return A;const o=this.W.maillages[m],b=Buffer.alloc(o.l);fs.readSync(this.fd,b,0,o.l,o.o);const L=o.s[0],ib=20*o.n,T=[];for(const[d,l]of L)for(let k=d;k<d+l;k++){const v=20*(o.g?b.readUInt32LE(ib+4*k):b.readUInt16LE(ib+2*k));for(let j=0;j<3;j++)T.push(b.readUInt16LE(v+2*j)/65535*o.ext[j]+o.min[j])}A=arbre(new Float32Array(T));this.tri+=A.n;this.mod.set(m,A);if(this.tri>4e6){for(const[k,x]of this.mod){this.mod.delete(k);this.tri-=x.n;if(this.tri<3e6)break}}return A}
  ferme(){fs.closeSync(this.fd)}
  // obstacles dont la boîte touche la ligne ; f(numéro, touché) peut arrêter la recherche en renvoyant true
  ligne(p,q,f){const E=this.E,lo=[0,1,2].map(k=>Math.min(p[k],q[k])),hi=[0,1,2].map(k=>Math.max(p[k],q[k])),vu=this.vu,g=++this.tour;
    for(let x=Math.floor(lo[0]/CASE);x<=Math.floor(hi[0]/CASE);x++)for(let y=Math.floor(lo[1]/CASE);y<=Math.floor(hi[1]/CASE);y++){const c=(x+500)*1000+y+500;for(let k=this.deb[c];k<this.deb[c+1];k++){const i=this.liste[k];if(vu[i]===g)continue;vu[i]=g;if(i>=this.voile1&&this.voile.has(i))continue;const o=N*i;if(E[o+13]>hi[0]||E[o+16]<lo[0]||E[o+14]>hi[1]||E[o+17]<lo[1]||E[o+15]>hi[2]||E[o+18]<lo[2])continue;if(f(i,this.un(i,p,q)))return true}}return false}
  un(i,p,q){const E=this.E,o=N*i+1,a=E[o],b=E[o+1],c=E[o+2],d=E[o+3],e=E[o+4],f=E[o+5],g=E[o+6],h=E[o+7],l=E[o+8];// matrice inverse
    const A=e*l-f*h,B=c*h-b*l,C=b*f-c*e,D=a*A+d*B+g*C;if(Math.abs(D)<1e-12)return false;const r=1/D,I=[A*r,B*r,C*r,(f*g-d*l)*r,(a*l-c*g)*r,(c*d-a*f)*r,(d*h-e*g)*r,(b*g-a*h)*r,(a*e-b*d)*r];
    const x=p[0]-E[o+9],y=p[1]-E[o+10],z=p[2]-E[o+11],u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2];return touche(this.modele(E[N*i]),x*I[0]+y*I[3]+z*I[6],x*I[1]+y*I[4]+z*I[7],x*I[2]+y*I[5]+z*I[8],(u*I[0]+v*I[3]+w*I[6])||1e-9,(u*I[1]+v*I[4]+w*I[7])||1e-9,(u*I[2]+v*I[5]+w*I[8])||1e-9)}
  // hauteur du relief, ou null hors du terrain et dans ses trous
  alt(x,y){let r=null;for(const s of this.pave.get((Math.floor(x/5000)+200)*1000+Math.floor(y/5000)+200)||[]){const u=(x-s.m[9])/100,v=(y-s.m[10])/100;if(u<0||v<0||u>=s.n-1||v>=s.n-1)continue;const U=u|0,V=v|0,S=this.sol,h=(a,b)=>{const k=s.o+2*(b*s.n+a);return S[k]|S[k+1]<<8},fu=u-U,fv=v-V;const z=((h(U,V)*(1-fu)+h(U+1,V)*fu)*(1-fv)+(h(U,V+1)*(1-fu)+h(U+1,V+1)*fu)*fv)*.78125-25600+s.m[11];
      if(s.t>=0){const R=128,X=Math.round(u/(s.n-1)*(R-1)),Y=Math.round(v/(s.n-1)*(R-1));if(S[s.o+2*s.n*s.n+4*(Y*R+X)+(s.t&3)+(s.t>3?4*R*R:0)]>100)continue}if(r===null||z>r)r=z}return r}
  relief(p,q){const l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),n=Math.max(1,Math.ceil(l/60));let s=0;for(let i=0;i<=n;i++){const t=i/n,z=p[2]+(q[2]-p[2])*t,h=this.alt(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);if(h===null)continue;const c=z>h+5?1:z<h-5?-1:0;if(c&&s&&c!==s)return true;if(c)s=c}return false}
  libre(p,q){return!this.relief(p,q)&&!this.ligne(p,q,(i,t)=>t)}
  // passage d'un corps debout, au niveau du ventre et de la tête, après un saut ou avant une chute s'il y a une marche
  franchit(a,b){const h=Math.max(a[2],b[2]);for(const z of[55,150]){const A=[a[0],a[1],a[2]+z],B=[a[0],a[1],h+z],C=[b[0],b[1],h+z],D=[b[0],b[1],b[2]+z];if(h>a[2]+1&&!this.libre(A,B)||!this.libre(B,C)||h>b[2]+1&&!this.libre(C,D))return false}return true}
}
function s_init(s,W,E){s.W=W;s.E=E;s.mod=new Map();s.tri=0;s.fd=fs.openSync(path.join(DON,'maillages.bin'),'r');s.sol=new Uint8Array(lit('sol.bin'));s.tour=0;const n=E.length/N;s.vu=new Uint32Array(n);// les boîtes de brume de l'Abîme (une par salle) se touchent : on les traverse, leur ensemble borne l'eau (essai/nage.mjs)
  s.brume=[];for(let i=0;i<n;i++){const o=N*i+13;if(E[o]>125000&&E[o+3]-E[o]>8000&&E[o+4]-E[o+1]>8000&&E[o+5]-E[o+2]>8000&&/(^|\/)Cube$/.test(W.maillages[E[N*i]].nom)){s.vu[i]=4294967295;s.brume.push([...E.subarray(o,o+6)])}}s.voile=new Set();for(let i=0;i<n;i++)if(s.vu[i]){s.voile.add(i);s.vu[i]=0}s.voile1=Math.min(...s.voile);
  
  s.pave=new Map();for(const h of W.sol){const w=(h.n-1)*100;for(let x=Math.floor(h.m[9]/5000);x<=Math.floor((h.m[9]+w)/5000);x++)for(let y=Math.floor(h.m[10]/5000);y<=Math.floor((h.m[10]+w)/5000);y++){const k=(x+200)*1000+y+200;(s.pave.get(k)||s.pave.set(k,[]).get(k)).push(h)}}
  const d=s.deb=new Uint32Array(1000002),tous=f=>{for(let i=0;i<n;i++){const o=N*i;for(let x=Math.floor(E[o+13]/CASE);x<=Math.floor(E[o+16]/CASE);x++)for(let y=Math.floor(E[o+14]/CASE);y<=Math.floor(E[o+17]/CASE);y++)if(x>-500&&x<499&&y>-500&&y<499)f((x+500)*1000+y+500,i)}};
  tous(c=>d[c+1]++);for(let i=0;i<1000001;i++)d[i+1]+=d[i];s.liste=new Uint32Array(d[1000001]);const w=d.slice();tous((c,i)=>{s.liste[w[c]++]=i})}
