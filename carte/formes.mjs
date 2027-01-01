// Forme de chaque objet à ramasser, pour dessiner son contour dans le jeu : associe chaque point de la carte au modèle 3D posé au même endroit.
// -> donnees/formes.bin (par objet : place ×3, modèle, matrice ×9) et donnees/formes.json (modèles : nom et points extrêmes). Fait tout seul quand les données de la carte changent.
import fs from'fs';import path from'path';import{fileURLToPath}from'url';import{spawn}from'child_process';
const DON=fileURLToPath(new URL('donnees/',import.meta.url)),f=n=>path.join(DON,n),json=n=>JSON.parse(fs.readFileSync(f(n))),moi=fileURLToPath(import.meta.url);
export const GENRES=new Set(['collection','armes','butin','documents','science','minerais','plantes','nourriture','objets']);// ce qui bouge (créatures) et les lieux n'ont pas de contour
const PAS=13,AUTRE=/(^|\/)(Cone|Cube|Sphere|Cylinder|Plane)$|SkySphere|Skybox|SM_Sky_|GlowMesh|GlowPlane|GodRay|FX_|Water|Light_?Beam|Fog|Cloud|Decal/i;
const points=t=>{let p=t.p||[];if(t.f){const b=fs.readFileSync(f('pts/'+path.basename(t.f)));p=new Int32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}return p};
// directions régulières autour d'une boule : le point le plus loin dans chacune suffit à retrouver la silhouette
const DIR=Array.from({length:30},(_,i)=>{const z=1-(2*i+1)/30,r=Math.sqrt(1-z*z),a=i*2.399963;return[r*Math.cos(a),r*Math.sin(a),z]});
function fabrique(){
  const W=json('monde.json'),T=json('points.json').types,b=fs.readFileSync(f('exemplaires.bin')),B=new Float32Array(b.buffer,b.byteOffset,b.length/4),C=200,I=new Map(),K=(x,y)=>(x+2000)*10000+y+2000;
  const V=T.filter(t=>GENRES.has(t.cat)).map(t=>({t,p:points(t)}));for(const{p}of V)for(let i=0;i+2<p.length;i+=3){const k=K(Math.floor(p[i]/C),Math.floor(p[i+1]/C));if(!I.has(k))I.set(k,[])}
  for(const g of W.table){const m=W.maillages[g.m];if(!m||g.sp>=0||AUTRE.test(m.nom)||Math.max(...m.ext)>1500)continue;for(let q=g.o;q<g.o+g.n;q+=12){const x=Math.floor(B[q+9]/C),y=Math.floor(B[q+10]/C);for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)I.get(K(x+u,y+v))?.push(g.m,q)}}
  const S=[],M=new Map(),bilan={};
  for(const{t,p}of V){// le modèle le plus fréquent du genre l'emporte quand plusieurs objets se touchent
    const pr=[];for(let i=0;i+2<p.length;i+=3){const L=[],c=I.get(K(Math.floor(p[i]/C),Math.floor(p[i+1]/C)))||[];for(let k=0;k<c.length;k+=2){const q=c[k+1],d=Math.hypot(B[q+9]-p[i],B[q+10]-p[i+1],B[q+11]-p[i+2]);if(d<4)L.push([c[k],q,d])}pr.push(L)}
    const n=new Map();for(const L of pr)for(const m of new Set(L.map(x=>x[0])))n.set(m,(n.get(m)||0)+1);let k=0;
    pr.forEach((L,i)=>{if(!L.length)return;k++;const[m,q]=L.sort((a,b)=>n.get(b[0])-n.get(a[0])||a[2]-b[2])[0];if(!M.has(m))M.set(m,M.size);S.push(p[3*i],p[3*i+1],p[3*i+2],M.get(m),...B.subarray(q,q+9))});bilan[t.nom]=[k,pr.length]}
  const fd=fs.openSync(f('maillages.bin'),'r'),modeles=[...M.keys()].map(i=>{const m=W.maillages[i],d=Buffer.alloc(m.n*20);fs.readSync(fd,d,0,d.length,m.o);const P=[];for(let j=0;j<m.n;j++)P.push([0,1,2].map(k=>m.min[k]+m.ext[k]*d.readUInt16LE(20*j+2*k)/65535));
    const v=new Set(DIR.map(a=>{let z=-1e9,r=0;P.forEach((p,j)=>{const s=p[0]*a[0]+p[1]*a[1]+p[2]*a[2];if(s>z){z=s;r=j}});return r}));return{n:m.nom.split('/').pop(),v:[...v].map(j=>P[j].map(x=>Math.round(x*10)/10))}});fs.closeSync(fd);
  fs.writeFileSync(f('formes.bin.tmp'),Buffer.from(new Float32Array(S).buffer));fs.writeFileSync(f('formes.json.tmp'),JSON.stringify({v:1,modeles}));for(const n of['formes.bin','formes.json'])fs.renameSync(f(n+'.tmp'),f(n));return bilan}
// ---- lecture
let F=null,enCours=false,essaye=0;const age=n=>{try{return fs.statSync(f(n)).mtimeMs}catch{return 0}};
export function formes(){const t=age('formes.json');if(t<Math.max(age('points.json'),age('monde.json'))&&!enCours&&Date.now()-essaye>6e5){enCours=true;essaye=Date.now();const p=spawn(process.execPath,[moi],{stdio:'ignore',windowsHide:true});for(const e of['exit','error'])p.on(e,()=>{enCours=false})}
  if(!t||enCours)return F;if(F?.t!==t){const J=json('formes.json'),b=fs.readFileSync(f('formes.bin')),A=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),k=new Map();for(let i=0;i<A.length;i+=PAS)k.set(A[i]+','+A[i+1]+','+A[i+2],i);F={t,J,A,k}}return F}
// le contour d'un objet : nom du modèle et points extrêmes à leur place dans le monde ; une petite boule quand son modèle est inconnu
export function forme(p){const F=formes(),i=F?.k.get(p.join());if(i===undefined)return{m:'',v:DIR.filter((_,i)=>i%2).flatMap(a=>a.map((x,k)=>Math.round(p[k]+x*38+(k===2?15:0))))};const A=F.A,m=F.J.modeles[A[i+3]];return{m:m.n,v:m.v.flatMap(q=>[0,1,2].map(k=>Math.round(q[0]*A[i+4+k]+q[1]*A[i+7+k]+q[2]*A[i+10+k]+p[k])))}}
if(process.argv[1]&&path.resolve(process.argv[1])===moi){const t=Date.now(),b=fabrique();console.log(Object.entries(b).map(([n,[a,c]])=>`${n} ${a}/${c}`).join(' | '),Date.now()-t,'ms')}
