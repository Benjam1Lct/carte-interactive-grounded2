// Où l'on tient vraiment debout : le réseau de chemins du jeu est fait pour les insectes, qui grimpent mieux que nous -> donnees/appuis.bin (après murs.mjs).
// Un octet par morceau de sol (1 : on y glisse), puis un par saut (1 : on glisserait à l'arrivée de l'aller, 2 : du retour).
import fs from'fs';import os from'os';import path from'path';import{Murs,DON}from'../carte/murs.mjs';
os.setPriority(19);const lit=f=>{const b=fs.readFileSync(path.join(DON,f));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)},C=lit('chemins.bin'),[n,nv]=new Uint32Array(C,0,2),deb=new Uint32Array(C,16,n+1),som=new Float32Array(C,16+4*(n+1),3*nv),sorte=new Uint8Array(C,C.byteLength-n,n),v=new Int32Array(lit('sauts.bin')),W=new Murs();
const centre=i=>{const r=[0,0,0],m=deb[i+1]-deb[i];for(let k=deb[i];k<deb[i+1];k++)for(let j=0;j<3;j++)r[j]+=som[3*k+j]/m;return r},ns=v.length/5-1,R=new Uint8Array(n+ns);
// dans l'ordre du terrain : chaque modèle n'est lu qu'une fois
const O=Uint32Array.from({length:n},(_,i)=>i),K=new Float64Array(n);for(let i=0;i<n;i++){const k=3*deb[i];K[i]=Math.floor(som[k]/4000)*1e4+Math.floor(som[k+1]/4000)}O.sort((a,b)=>K[a]-K[b]);
let r=0,vide=0;for(const i of O){if(sorte[i]===255)continue;const c=centre(i),d=W.dessous(c[0],c[1],c[2],90,110);if(!d){vide++;continue}if(d[1]<.55&&W.appui(c[0],c[1],d[0])<.5){R[i]=1;r++}}
// à l'arrivée d'un saut : un appui plus franc, à 30 cm du bord
let s=0;const tient=(k,i)=>{const p=[som[3*k],som[3*k+1],som[3*k+2]],c=centre(i),l=Math.hypot(c[0]-p[0],c[1]-p[1])||1,t=Math.min(1,30/l),q=p.map((x,j)=>x+(c[j]-x)*t),d=W.dessous(q[0],q[1],q[2],90,110);return!d||W.appui(q[0],q[1],d[0],.64)>=.6};
for(let k=0;k<ns;k++){const[i,j,a,c]=v.subarray(5*k+5,5*k+9);R[n+k]=(tient(c,j)?0:1)|(tient(a,i)?0:2);if(R[n+k])s++}
fs.writeFileSync(path.join(DON,'appuis.bin'),R);console.log(r,'sols trop raides sur',n,'(',vide,'sans décor connu ),',s,'sauts refusés sur',ns);
