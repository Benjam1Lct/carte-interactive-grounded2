// D'où l'on peut se laisser tomber ou planer, et où l'on arrive -> donnees/chutes.bin (après murs.mjs). Usage : <Paks> <part> <parts> | joindre
// La carte choisit ensuite selon ce que le joueur encaisse et ce qu'il a pour planer (carte/itineraire.mjs, M = 8).
import fs from'fs';import os from'os';import path from'path';import{pourLiens as L}from'../carte/itineraire.mjs';import{Murs,DON}from'../carte/murs.mjs';
os.setPriority(19);const A=process.argv.slice(2).filter(x=>/^\d+$|^joindre$/.test(x)),F=n=>path.join(DON,`chutes${n}.bin`),K=8,t0=Date.now();
if(A[0]==='joindre'){const T=[];let n=0;for(let i=0;;i++){if(process.env.TRI){if(i)break;const b=fs.readFileSync(F('')),v=new Int32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));n=v[2];T.push(v.subarray(4));break}let b;try{b=fs.readFileSync(F('-'+i))}catch{break}const v=new Int32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));n=v[2];T.push(v.subarray(4));fs.rmSync(F('-'+i))}
  // deux parts peuvent avoir trouvé le même passage : un seul par case de départ et d'arrivée
  const G=new Map();for(const v of T)for(let q=0;q<v.length;q+=K){const x=v.subarray(q,q+K),c=[2,3,4,5,6,7].map(k=>Math.floor(x[k]/800)).join();if(!G.has(c))G.set(c,x)}
  // contrôle sévère, le corps entier : de 8 côtés et à 3 hauteurs, un quart de gêne au plus
  const W=new Murs();for(const[c,v]of[...G].sort((a,b)=>Math.floor(a[1][2]/4000)-Math.floor(b[1][2]/4000)||Math.floor(a[1][3]/4000)-Math.floor(b[1][3]/4000))){const d=Math.hypot(v[5]-v[2],v[6]-v[3]),e=d<=250?1:90/d,px=v[2]+(v[5]-v[2])*e,py=v[3]+(v[6]-v[3])*e;let ko=0;for(let i=0;i<8&&ko<7;i++)for(const h of[25,100,185]){const x=Math.cos(i*Math.PI/4)*30,y=Math.sin(i*Math.PI/4)*30;if(!W.libre([px+x,py+y,v[4]+h],[v[5]+x,v[6]+y,v[7]+h+30]))ko++}if(ko>6)G.delete(c)}
  const o=new Int32Array(4+K*G.size);o.set([-8,1,n,G.size]);let q=4;for(const x of G.values()){o.set(x,q);q+=K}fs.writeFileSync(F(''),Buffer.from(o.buffer));console.log(G.size,'descentes');process.exit()}
const[I,N]=[+A[0]||0,+A[1]||1],R=L.lire(),W=new Murs(),{deb,som,B,d,V,np}=R,LOIN=[500,900,1500,2500,4000,6500],HMAX=15000;
const ds=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y+(p[2]-a[2])*z)/(x*x+y*y+z*z||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y,p[2]-a[2]-t*z)};
// bords : côtés d'un morceau de sol sans voisin, un tous les 3 m au plus
const G=new Map();let bords=0;for(let i=0;i<R.n;i++){if(R.sorte[i]===255||R.raide[i])continue;const a=deb[i],b=deb[i+1];if(som[3*a]>125000)continue;if((Math.abs(Math.floor(som[3*a]/8000))+Math.abs(Math.floor(som[3*a+1]/8000)))%N!==I)continue;
  let x=0,y=0;for(let k=a;k<b;k++){x+=som[3*k]/(b-a);y+=som[3*k+1]/(b-a)}
  for(let k=a;k<b;k++){const m=k+1<b?k+1:a,u=[som[3*k],som[3*k+1],som[3*k+2]],v=[som[3*m],som[3*m+1],som[3*m+2]],l=Math.hypot(v[0]-u[0],v[1]-u[1]);if(l<30)continue;let nx=(v[1]-u[1])/l,ny=-(v[0]-u[0])/l;if((u[0]+v[0])/2*nx+(u[1]+v[1])/2*ny<x*nx+y*ny){nx=-nx;ny=-ny}
    const S=Math.max(1,Math.round(l/300));for(let s=0;s<S;s++){const t=(s+.5)/S,p=u.map((w,q)=>w+(v[q]-w)*t);let vois=false;for(let q=d[i];q<d[i+1]&&!vois;q++){const e=V[q];if(e<np)vois=ds(p,[B[6*e],B[6*e+1],B[6*e+2]],[B[6*e+3],B[6*e+4],B[6*e+5]])<15}if(vois)continue;bords++;
      const c=[Math.floor(p[0]/300),Math.floor(p[1]/300),Math.floor(p[2]/300),Math.round(Math.atan2(ny,nx)/(Math.PI/4))].join();if(!G.has(c))G.set(c,{i,p,nx,ny})}}}
// le sol sous un point, assez plat pour s'y recevoir et rejoint par les chemins ; le corps doit passer autour
const COINS=[[35,0],[-35,0],[0,35],[0,-35]];function arrivee(x,y,z){const r=W.dessous(x,y,z,0,HMAX);if(!r||r[1]<.64||r[0]<-4700)return null;for(const[a,b]of COINS){const q=W.dessous(x+a,y+b,z,0,HMAX);if(!q||q[0]>r[0]+60||q[0]<r[0]-90)return null}const s=L.solVa([x,y,r[0]],150);return s&&Math.hypot(s.p[0]-x,s.p[1]-y)<80&&Math.abs(s.p[2]-r[0])<90&&!R.raide[s.i]?{i:s.i,p:[x,y,r[0]]}:null}
const O=[],pris=new Set(),note=(g,r)=>{const c=[...g.p,...r.p].map(v=>Math.floor(v/800)).join();if(pris.has(c))return;pris.add(c);O.push(g.i,r.i,...g.p.map(Math.round),...r.p.map(Math.round))};let vides=0,plane=0,chute=0;
// dans l'ordre du terrain, pour ne lire chaque modèle qu'une fois
const T=[...G.values()].sort((a,b)=>Math.floor(a.p[0]/4000)-Math.floor(b.p[0]/4000)||Math.floor(a.p[1]/4000)-Math.floor(b.p[1]/4000));
for(const g of T){const[x,y,z]=g.p,q=[x+g.nx*90,y+g.ny*90,z];const b0=W.dessous(q[0],q[1],z+20,0,300);if(b0)continue;// pas de vide de ce côté
  if(!W.libre([x,y,z+120],[q[0],q[1],z+120])||!W.libre([x,y,z+45],[q[0],q[1],z+45]))continue;vides++;
  const r=arrivee(q[0],q[1],z+20);if(r&&z-r.p[2]>=300){note(g,r);chute++}
  for(const a of[0,-.6,.6]){const ux=g.nx*Math.cos(a)-g.ny*Math.sin(a),uy=g.nx*Math.sin(a)+g.ny*Math.cos(a);for(const D of LOIN){const X=q[0]+ux*D,Y=q[1]+uy*D,Z=z-D/1.1;// au pire, on descend presque autant que l'on avance
      const c=[...g.p,X,Y].map(v=>Math.floor(v/800)).join();if(pris.has(c))continue;pris.add(c);const s=arrivee(X,Y,Z);if(!s||z-s.p[2]<900)continue;
      const lx=-uy*45,ly=ux*45;if([[0,0,110],[lx,ly,60],[-lx,-ly,60],[0,0,170]].every(([e,f,h])=>W.libre([q[0]+e,q[1]+f,z+h],[X+e,Y+f,s.p[2]+h]))){note(g,s);plane++}}}}
const o=new Int32Array(4+O.length);o.set([-8,1,R.n,O.length/K]);o.set(O,4);fs.writeFileSync(F('-'+I),Buffer.from(o.buffer));console.log('part',I,'bords',bords,'essayés',T.length,'au-dessus du vide',vides,'chutes',chute,'planés',plane,((Date.now()-t0)/1000).toFixed(0)+' s');
