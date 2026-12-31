// Eau libre où l'on peut nager -> donnees/nage0.bin (la mare) et nage1.bin (l'Abîme), après murs.mjs.
// Une grille de 6 m : pour chaque case, vers quelles voisines un corps passe sans toucher le décor. Usage : node nage.mjs <paks> 0|1
import fs from'fs';import path from'path';import{Murs,DON}from'../carte/murs.mjs';
const Q=+process.argv[3]||0,pas=600,M=new Murs();let o,haut,xm;
if(!Q){o=[-68400,34900,-9100];haut=-4850;xm=[-3e5,125000]}else{const z=JSON.parse(fs.readFileSync(path.join(DON,'points.json'))).zones.find(z=>z.k==='Abyss_Touchdown');o=[0,1,2].map(k=>(z.i[k]+z.a[k])/2);haut=36000;xm=[125000,3e5]}// la descente comprise, jusqu'au bassin du poste de plongée
const dedans=Q&&M.brume.length?p=>M.brume.some(b=>b.every((v,k)=>k<3?p[k]>v:p[k-3]<v)):()=>true;
while(!M.libre(o,[o[0]+300,o[1],o[2]])&&o[2]<haut-300)o[2]+=300;
const C=[[0,0,0],[0,0,70],[0,0,-50]],passe=(p,q)=>C.every(c=>M.libre(p.map((v,k)=>v+c[k]),q.map((v,k)=>v+c[k])));
const K=(x,y,z)=>((x+4096)*8192+y+4096)*8192+z+4096,num=new Map([[K(0,0,0),0]]),L=[[0,0,0]],B=[0],lo=[0,0,0],hi=[0,0,0],V=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
for(let q=0;q<L.length&&q<4e6;q++){const c=L[q],p=o.map((v,k)=>v+c[k]*pas);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],c[k]);hi[k]=Math.max(hi[k],c[k])}
  for(let v=0;v<6;v++){const d=[c[0]+V[v][0],c[1]+V[v][1],c[2]+V[v][2]],k=K(...d),n=num.get(k);if(n!==undefined&&n<q)continue;const r=[o[0]+d[0]*pas,o[1]+d[1]*pas,o[2]+d[2]*pas];if(r[2]>haut||r[2]<-45000||r[0]<xm[0]||r[0]>xm[1]||!dedans(r)||!passe(p,r))continue;let m=n;if(m===undefined){m=L.length;num.set(k,m);L.push(d);B.push(0)}if(v<3)B[q]|=1<<v;else B[m]|=1<<v-3}}
const n=hi.map((v,k)=>v-lo[k]+1),G=new Uint8Array(n[0]*n[1]*n[2]);L.forEach((c,i)=>G[((c[0]-lo[0])*n[1]+c[1]-lo[1])*n[2]+c[2]-lo[2]]=8|B[i]);
fs.writeFileSync(path.join(DON,`nage${Q}.bin`),Buffer.concat([Buffer.from(new Float64Array([...o.map((v,k)=>v+lo[k]*pas),pas,...n]).buffer),G]));console.log(Q?'Abîme':'Mare','cases de 6 m',L.length,'grille',n.join('x'));
