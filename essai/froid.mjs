// Zones froides du jeu (ChillHazardVolume) en volumes convexes : chaque face [a,b,c,d], intérieur où a·x+b·y+c·z <= d -> donnees/froid.json. Usage : node froid.mjs <Paks>
import{c,json,Paquet,S,DON,fs}from'./commun.mjs';import{classeBP,lireObjet}from'./classes.mjs';
const D=Math.PI/180,P=new Map(),F=[];
const monde=b=>{const l=b.RelativeLocation||[0,0,0],r=b.RelativeRotation||[0,0,0],s=b.RelativeScale3D||[1,1,1],[sp,cp,sy,cy,sr,cr]=[0,1,2].flatMap(k=>[Math.sin(r[k]*D),Math.cos(r[k]*D)]),M=[[cp*cy,cp*sy,sp],[sr*sp*cy-cr*sy,sr*sp*sy+cr*cy,-sr*cp],[-(cr*sp*cy+sr*sy),cy*sr-cr*sp*sy,cr*cp]];return v=>[0,1,2].map(k=>l[k]+[0,1,2].reduce((t,j)=>t+v[j]*s[j]*M[j][k],0))};
for(const i of[0,1,2])for(const a of json(`sortie/acteurs${i}.json`)){if(!a.g||a.nat!=='ChillHazardVolume'&&classeBP(a.g)?.natif!=='ChillHazardVolume')continue;
  const f=[...c.fichiers.keys()].find(f=>f.endsWith('/'+a.f+'.umap'));let p=P.get(f);if(!p)P.set(f,p=new Paquet(c.lire(c.fichiers.get(f)),S));
  for(const v of lireObjet(p,p.exports[a.i]).Volumes||[]){const e=p.exports[v-1];if(!e)continue;const q=lireObjet(p,e);if(!(q.BrushComponent>0))continue;const b=lireObjet(p,p.exports[q.BrushComponent-1]);if(!(b.BrushBodySetup>0))continue;const W=monde(b);
    for(const z of lireObjet(p,p.exports[b.BrushBodySetup-1]).AggGeom?.ConvexElems||[]){const V=z.VertexData.map(W),I=z.IndexData,m=[0,1,2].map(k=>V.reduce((t,x)=>t+x[k],0)/V.length),T=new Map();
      for(let t=0;t<I.length;t+=3){const[u,v,w]=[V[I[t]],V[I[t+1]],V[I[t+2]]],g=v.map((x,k)=>x-u[k]),h=w.map((x,k)=>x-u[k]);let n=[g[1]*h[2]-g[2]*h[1],g[2]*h[0]-g[0]*h[2],g[0]*h[1]-g[1]*h[0]];const l=Math.hypot(...n);if(l<1)continue;n=n.map(x=>x/l);let d=n[0]*u[0]+n[1]*u[1]+n[2]*u[2];if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>d){n=n.map(x=>-x);d=-d}const r=[...n.map(x=>+x.toFixed(4)),Math.round(d)];T.set(r.map((x,k)=>k<3?x.toFixed(2):Math.round(x/20)).join(),r)}
      F.push({i:[0,1,2].map(k=>Math.floor(Math.min(...V.map(x=>x[k])))),a:[0,1,2].map(k=>Math.ceil(Math.max(...V.map(x=>x[k])))),f:[...T.values()]})}}}
fs.writeFileSync(new URL('froid.json',DON),JSON.stringify(F));console.log(F.length,'zones froides',JSON.stringify(F.map(x=>[x.i,x.a,x.f.length])));
