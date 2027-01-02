// Les gros rochers du jeu sont creux : sans ce tri, leur intérieur passerait pour des salles et l'on « grimperait » dedans jusqu'au toit.
import{N,CASE}from'../carte/murs.mjs';
const pile=new Int32Array(256);
// premier triangle touché : [t, endroit (1) ou envers (-1)]
function premier(A,px,py,pz,dx,dy,dz){if(!A.n)return 0;const{B,I,T}=A,ix=1/dx,iy=1/dy,iz=1/dz;let s=0,mt=1,r=0;pile[s++]=0;while(s){const k=pile[--s],q=6*k;let a=0,b=mt,u,v;
 u=(B[q]-px)*ix;v=(B[q+3]-px)*ix;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;u=(B[q+1]-py)*iy;v=(B[q+4]-py)*iy;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;u=(B[q+2]-pz)*iz;v=(B[q+5]-pz)*iz;if(u>v){const t=u;u=v;v=t}if(u>a)a=u;if(v<b)b=v;if(a>b)continue;
 if(I[2*k]>=0){pile[s++]=k+1;pile[s++]=I[2*k];continue}
 for(let i=-I[2*k]-1;i<I[2*k+1];i++){const o=9*i,ax=T[o],ay=T[o+1],az=T[o+2],e1=T[o+3]-ax,e2=T[o+4]-ay,e3=T[o+5]-az,f1=T[o+6]-ax,f2=T[o+7]-ay,f3=T[o+8]-az,h1=dy*f3-dz*f2,h2=dz*f1-dx*f3,h3=dx*f2-dy*f1,d=e1*h1+e2*h2+e3*h3;if(d>-1e-9&&d<1e-9)continue;const f=1/d,s1=px-ax,s2=py-ay,s3=pz-az,m=f*(s1*h1+s2*h2+s3*h3);if(m<0||m>1)continue;const q1=s2*e3-s3*e2,q2=s3*e1-s1*e3,q3=s1*e2-s2*e1,w=f*(dx*q1+dy*q2+dz*q3);if(w<0||m+w>1)continue;const t=f*(f1*q1+f2*q2+f3*q3);if(t>=0&&t<mt){mt=t;r=d>0?-1:1}}}return r}
const DIR=[[0,0,1],[1,.13,.07],[-1,.11,.09],[.12,1,.05],[.07,-1,.1],[.08,.05,-1]];
// modèles qui contiennent ce point : [instance, rayons à l'envers, rayons à l'endroit]
export function dedans(W,x,y,z){const E=W.E,c=(Math.floor(x/CASE)+500)*1000+Math.floor(y/CASE)+500,R=[];for(let k=W.deb[c];k<W.deb[c+1];k++){const i=W.liste[k],o=N*i;if(E[o+13]>x||E[o+16]<x||E[o+14]>y||E[o+17]<y||E[o+15]>z||E[o+18]<z||i>=W.voile1&&W.voile.has(i))continue;
 const L=Math.hypot(E[o+16]-E[o+13],E[o+17]-E[o+14],E[o+18]-E[o+15])+10,q=o+1,a=E[q],b=E[q+1],cc=E[q+2],d=E[q+3],e=E[q+4],f=E[q+5],g=E[q+6],h=E[q+7],l=E[q+8],A=e*l-f*h,B=cc*h-b*l,C=b*f-cc*e,D=a*A+d*B+g*C;if(Math.abs(D)<1e-12)continue;const r=1/D,I=[A*r,B*r,C*r,(f*g-d*l)*r,(a*l-cc*g)*r,(cc*d-a*f)*r,(d*h-e*g)*r,(b*g-a*h)*r,(a*e-b*d)*r],X=x-E[q+9],Y=y-E[q+10],Z=z-E[q+11],M=W.modele(E[o]),lx=X*I[0]+Y*I[3]+Z*I[6],ly=X*I[1]+Y*I[4]+Z*I[7],lz=X*I[2]+Y*I[5]+Z*I[8];let n=0,p=0;
 for(const[u0,v0,w0]of DIR){const u=u0*L,v=v0*L,w=w0*L,s=premier(M,lx,ly,lz,(u*I[0]+v*I[3]+w*I[6])||1e-9,(u*I[1]+v*I[4]+w*I[7])||1e-9,(u*I[2]+v*I[5]+w*I[8])||1e-9);if(s<0)n++;else if(s>0)p++}if(n||p)R.push([i,n,p])}return R}
// 4 directions sur 6 au moins montrent l'envers d'un même modèle, et aucune son endroit : on est dedans
export const creux=(W,x,y,z)=>dedans(W,x,y,z).some(r=>r[1]>=4&&!r[2]);
