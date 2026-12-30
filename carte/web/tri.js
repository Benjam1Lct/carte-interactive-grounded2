// Travail en arrière-plan : choisit les éléments visibles, leur niveau de détail, et respecte un budget de triangles.
let T,M,B,res,prets=null;
const CEL=9000;
async function charger(base,sol0){
  const w=await(await fetch(base+'monde.json')).json();T=w.table;M=w.maillages;B=new Float32Array(await(await fetch(base+'exemplaires.bin')).arrayBuffer());
  const H=w.sol,sol=sol0||new Uint8Array(await(await fetch(base+'sol.bin')).arrayBuffer());for(const s of H)s.w=(s.n-1)*100;
  const pave=new Map();H.forEach((s,i)=>{for(let x=Math.floor(s.m[9]/5000);x<=Math.floor((s.m[9]+s.w)/5000);x++)for(let y=Math.floor(s.m[10]/5000);y<=Math.floor((s.m[10]+s.w)/5000);y++){const k=(x+200)*1000+y+200;(pave.get(k)||pave.set(k,[]).get(k)).push(s)}});
  const alt=(x,y)=>{let r=-1e9;for(const s of pave.get((Math.floor(x/5000)+200)*1000+Math.floor(y/5000)+200)||[]){const u=(x-s.m[9])/100,v=(y-s.m[10])/100;if(u<0||v<0||u>=s.n-1||v>=s.n-1)continue;const k=s.o+2*((v|0)*s.n+(u|0)),z=(sol[k]|sol[k+1]<<8)*.78125-25600+s.m[11];if(z>r)r=z}return r};let ng=0;const G=[];
  const ded=new Map(),CD=2500,MA=260;for(const z of await(await fetch(base+'dedans.json')).json())for(let x=Math.floor((z[0]-MA)/CD);x<=(z[3]+MA)/CD;x++)for(let y=Math.floor((z[1]-MA)/CD);y<=(z[4]+MA)/CD;y++){const k=(x+400)*1000+y+400;(ded.get(k)||ded.set(k,[]).get(k)).push(z)}
  const dedans=(x,y,z)=>{for(const o of ded.get((Math.floor(x/CD)+400)*1000+Math.floor(y/CD)+400)||[])if(x>o[0]-MA&&y>o[1]-MA&&z>o[2]-MA&&x<o[3]+MA&&y<o[4]+MA&&z<o[5]+MA)return true;return false};
  T.forEach((g,gi)=>{const m=M[g.m];if(!m||/SkySphere|Skybox|SM_Sky_|GlowMesh|GlowPlane|GodRay|FX_Cylinder/i.test(m.nom))return;
    // formes de travail laissées sans matière par les développeurs : invisibles en jeu
    if(/(^|\/)(Cone|Cube|Sphere|Cylinder|Plane)$/.test(m.nom)&&g.ms.length&&g.ms.every(i=>{const t=w.mats[i];return t&&t.d<0&&t.mo===0&&!t.e&&t.c.every(v=>v===.9)}))return;const P=g.sp<0?12:33,n=g.n/P,c0=m.min.map((v,i)=>v+m.ext[i]/2),r0=Math.hypot(...m.ext)/2,S=new Float32Array(4*n),cle=new Int32Array(n),ordre=new Uint32Array(n);
    for(let i=0;i<n;i++){const q=g.o+i*P;let x,y,z,r;
      if(g.sp<0){x=c0[0]*B[q]+c0[1]*B[q+3]+c0[2]*B[q+6]+B[q+9];y=c0[0]*B[q+1]+c0[1]*B[q+4]+c0[2]*B[q+7]+B[q+10];z=c0[0]*B[q+2]+c0[1]*B[q+5]+c0[2]*B[q+8]+B[q+11];r=r0*Math.max(Math.hypot(B[q],B[q+1],B[q+2]),Math.hypot(B[q+3],B[q+4],B[q+5]),Math.hypot(B[q+6],B[q+7],B[q+8]))}
      else{const a=[(B[q+12]+B[q+18])/2,(B[q+13]+B[q+19])/2,(B[q+14]+B[q+20])/2];x=a[0]*B[q]+a[1]*B[q+3]+a[2]*B[q+6]+B[q+9];y=a[0]*B[q+1]+a[1]*B[q+4]+a[2]*B[q+7]+B[q+10];z=a[0]*B[q+2]+a[1]*B[q+5]+a[2]*B[q+8]+B[q+11];const s=Math.hypot(B[q],B[q+1],B[q+2]);const e=Math.max(...m.ext.filter((_,k)=>k!==g.sp))*Math.max(Math.abs(B[q+24]),Math.abs(B[q+25]),Math.abs(B[q+26]),1);r=s*(Math.hypot(B[q+18]-B[q+12],B[q+19]-B[q+13],B[q+20]-B[q+14])*.65+e)}
      S.set([x,y,z,r],4*i);cle[i]=(Math.floor(x/CEL)+100)*1000+Math.floor(y/CEL)+100;ordre[i]=i}
    ordre.sort((a,b)=>cle[a]-cle[b]);const S2=new Float32Array(4*n),D=new Float32Array(g.n);const cel=[];let cur=null;
    for(let i=0;i<n;i++){const o=ordre[i];S2.set(S.subarray(4*o,4*o+4),4*i);D.set(B.subarray(g.o+o*P,g.o+(o+1)*P),i*P);if(!cur||cur.k!==cle[o])cel.push(cur={k:cle[o],a:i,b:i,lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9],r:0});cur.b=i+1;for(let k=0;k<3;k++){const v=S2[4*i+k];cur.lo[k]=Math.min(cur.lo[k],v);cur.hi[k]=Math.max(cur.hi[k],v)}cur.r=Math.max(cur.r,S2[4*i+3])}
    for(const x of cel){x.c=x.lo.map((v,k)=>(v+x.hi[k])/2);x.R=Math.hypot(...x.hi.map((v,k)=>v-x.lo[k]))/2+x.r}
    B.set(D,g.o);const U=new Uint8Array(n);for(const x of cel){x.u=x.v=0;for(let i=x.a;i<x.b;i++){const h=alt(S2[4*i],S2[4*i+1]);if(h>-1e8&&S2[4*i+2]<h-120&&S2[4*i+2]+S2[4*i+3]*.35<h){U[i]=1;x.u++;x.v++}else if(S2[4*i+3]<2500&&dedans(S2[4*i],S2[4*i+1],S2[4*i+2])){U[i]=2;x.v++}}}const f=m.s.map(l=>l?l.reduce((a,s)=>a+s[1]/3,0):0);G.push({er:m.h?[(m.e||0)/r0,...m.h.map(h=>h.e/r0)]:null,toit:/^(TS_|SMT?_Lab|Sm_AntHills|SM_ArenaLab|SM_StatueLab|SM_LDI_Pumpkin).*(Ceil|Roof|_Cap_|_Top_)/i.test(m.nom),U,gi,P,o:g.o,S:S2,cel,f,sp:g.sp>=0,k:m.f});ng+=n});
  prets=G;postMessage({t:'pret',n:ng});
}
let cap=1<<18,cg=new Uint32Array(cap),ci=new Uint32Array(cap),cp=new Float32Array(cap);
// niveau de détail selon la taille à l'écran ; si un niveau n'existe pas, on prend le plus fin juste au-dessus
// de près, on passe à la géométrie d'origine du jeu dès que l'écart se verrait (er : écart de chaque version, tol : écart toléré en points d'écran)
const nivDe=(px,f,er,tol)=>{if(er&&px>45&&er[0]*px>tol){let j=1;while(j<er.length-1&&er[j]*px>tol)j++;return 4+j}let l=px>160?0:px>45?1:px>18?2:px>8?3:4;while(l&&!f[l])l--;return l};
function trier(q){
  const vue=q.vue,{oeil:[ex,ey,ez],plans:pl,ech,budget,coupe,bas,mini,max}=q,TOL=[1,2,4,8,16,1e9].map(v=>v*q.tol),HH=TOL.map(()=>new Float64Array(64)),loge=x=>Math.min(63,Math.max(0,Math.log2(x)*6|0));let n=0,np=pl.length/4,test=0;
  for(let gi=0;gi<prets.length;gi++){const g=prets[gi],S=g.S,U=g.U;if(vue===1&&g.toit)continue;
    for(const c of g.cel){const dx=c.c[0]-ex,dy=c.c[1]-ey,dz=c.c[2]-ez,d=Math.sqrt(dx*dx+dy*dy+dz*dz)-c.R;if(d>0&&c.r*ech/d<mini)continue;if(vue===1&&!c.v||vue===2&&c.u===c.b-c.a&&d>12000)continue;if(c.lo[2]-c.r>coupe||c.hi[2]+c.r<bas)continue;
      let ok=true,dedans=true;for(let p=0;p<np;p++){const v=pl[4*p]*c.c[0]+pl[4*p+1]*c.c[1]+pl[4*p+2]*c.c[2]+pl[4*p+3];if(v<-c.R){ok=false;break}if(v<c.R)dedans=false}if(!ok)continue;
      for(let i=c.a;i<c.b;i++){const x=S[4*i],y=S[4*i+1],z=S[4*i+2],r=S[4*i+3];if(z-r>coupe||z+r<bas)continue;const D=Math.sqrt((x-ex)**2+(y-ey)**2+(z-ez)**2),px=D>r?r*ech/D:9999;if(px<mini)continue;if(vue===1?!U[i]:vue===2&&U[i]===1&&D>12000)continue;
        if(!dedans){let o=true;for(let p=0;p<np;p++)if(pl[4*p]*x+pl[4*p+1]*y+pl[4*p+2]*z+pl[4*p+3]<-r){o=false;break}if(!o)continue}
        if(n===cap){cap*=2;const a=new Uint32Array(cap);a.set(cg);cg=a;const b=new Uint32Array(cap);b.set(ci);ci=b;const e=new Float32Array(cap);e.set(cp);cp=e}
        cg[n]=gi;ci[n]=i;cp[n]=px;const b=loge(px);if(g.er&&px>45)for(let t=0;t<6;t++)HH[t][b]+=g.f[nivDe(px,g.f,g.er,TOL[t])];else{const v=g.f[nivDe(px,g.f,null,0)];for(let t=0;t<6;t++)HH[t][b]+=v}n++}}}
  let it=0;while(it<5&&HH[it].reduce((a,b)=>a+b,0)>budget)it++;const H=HH[it],tol=TOL[it];let s=63,tot=0;while(s>=0&&tot+H[s]<=budget)tot+=H[s--];const seuil=s<0?0:2**((s+1)/6);
  // regroupe par (groupe, niveau de détail)
  const cnt=new Map();let N=0,Ns=0;const niv=new Uint8Array(n);
  for(let k=0;k<n;k++){if(cp[k]<seuil){niv[k]=9;continue}const p=prets[cg[k]],l=nivDe(cp[k],p.f,p.er,tol);niv[k]=l;const c=cg[k]*8+l;let e=cnt.get(c);if(!e)cnt.set(c,e={n:0,px:0});e.n++;if(cp[k]>e.px)e.px=cp[k]}
  const L=[];for(const[c,e]of cnt){const g=prets[c>>3];e.d=g.sp?Ns:N;e.i=e.d;if(g.sp)Ns+=e.n;else N+=e.n;L.push(g.gi,c&7,e.d,e.n,Math.min(9999,e.px))}
  const A=new Float32Array(12*N),As=new Float32Array(36*Ns);
  for(let k=0;k<n;k++){if(niv[k]===9)continue;const g=prets[cg[k]],e=cnt.get(cg[k]*8+niv[k]),o=g.o+ci[k]*g.P;if(g.sp){As.set(B.subarray(o,o+33),36*e.i)}else{const d=12*e.i;for(let j=0;j<12;j++)A[d+j]=B[o+j]}e.i++}
  postMessage({t:'liste',id:q.id,L,A,As,n:N+Ns,tri:tot,seuil,tol:it,cand:n},[A.buffer,As.buffer]);
}
onmessage=e=>{if(e.data.t==='init')charger(e.data.base,e.data.sol);else if(prets)trier(e.data)};
