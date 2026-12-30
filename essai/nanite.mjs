// Lit la géométrie détaillée (Nanite, UE 5.7) d'un StaticMesh et en tire des versions à la finesse voulue.
const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer),demi=h=>{const s=h&0x8000?-1:1,e=(h>>10)&31,m=h&1023;return e===0?s*m*2**-24:e===31?s*1e9:s*(1+m/1024)*2**(e-15)};
const pop=x=>{x-=x>>>1&0x55555555;x=(x&0x33333333)+(x>>>2&0x33333333);return Math.imul((x+(x>>>4))&0x0f0f0f0f,0x01010101)>>>24};
const bits=(v,n,o)=>n===0?0:(v>>>o)&(n>=32?0xffffffff:(1<<n)-1),zz=v=>(v>>>1)^-(v&1);
export function lireNanite(c,p,ch,e,donnees){
  const b=p.b;let r=-1; // les pages racines commencent par « NF », précédées de leur taille
  for(let z=e.off;z<e.off+e.taille-64;z++)if(b[z]===0x4e&&b[z+1]===0x46){const n=b.readUInt32LE(z-4);if(n>64&&z+n<e.off+e.taille&&b.readUInt32LE(z-8)<(p.masse?.length||0)&&b.readUInt32LE(z-12)<64&&b.readUInt32LE(z+n)>0&&b.readUInt32LE(z+n)<5000){r=z;break}}
  if(r<0)return null;let q=r-4;const u=()=>{q+=4;return b.readUInt32LE(q-4)};const im=b.readUInt32LE(r-8),nr=u(),rac=b.subarray(q,q+nr);q+=nr;
  const np=u(),P=[];for(let i=0;i<np;i++){P.push({o:b.readUInt32LE(q),t:b.readUInt32LE(q+4),dep:b.readUInt32LE(q+12),nd:b.readUInt16LE(q+16)});q+=20}
  const nh=u(),hq=q;q+=224*nh;const ro=u();q+=4*ro;const nd=u(),dep=[];for(let i=0;i<nd;i++){dep.push(b.readUInt16LE(q));q+=2}const na=u();q+=48*na;const nb1=u();q+=4*nb1;const nb2=u();q+=4*nb2;q+=28;const ni=u();q+=2*ni;const nrac=u();q+=8;const triE=u(),somE=u(),nc=u();
  if(!nc||nrac>np||nc>1e6)throw Error('nanite entête');const flux=np>nrac?donnees(im):null;
  const noeud=(n,k)=>({par:demi(b.readUInt16LE(hq+224*n+56*k+28))*1.002}); // erreur du niveau suivant
  const pages=[],lots=[];
  const page=i=>{if(pages[i])return pages[i];const s=(i<nrac?rac:flux).subarray(P[i].o,P[i].o+P[i].t);if(s.readUInt16LE(0)!==0x464e)throw Error('page nanite');
    const ng=s.readUInt16LE(2),npa=s.readUInt16LE(4),nrc=s.readUInt16LE(8),npp=s.readUInt32LE(12),nl=s.readUInt32LE(16),nci=s.readUInt32LE(20),fix=[],zl=24+16*ng+12*npa+10*npp;for(let k=0;k<npa;k++){const y=24+16*ng+12*k,pi=s.readUInt16LE(y),sc=s[y+2],fl=s.readUInt32LE(y+4),nn=s.readUInt32LE(y+8);for(let j=0;j<Math.min(1,nn);j++)fix.push([pi,s.readUInt32LE(zl+4*(fl+j)),sc])}let z=zl+4*nl+2*nrc+nci;const nca=s.readUInt16LE(6);for(let k=0;k<20&&!(s.readUInt32LE(z)===nca&&s.readUInt32LE(z+12)<P[i].t&&s.readUInt32LE(z+16)>s.readUInt32LE(z+12)&&s.readUInt32LE(z+16)<P[i].t);k++)z++;
    const D=z,n=s.readUInt32LE(D),nref=s.readUInt32LE(D+8),sb=s.readUInt32LE(D+12),vb=s.readUInt32LE(D+16);if(n!==s.readUInt16LE(6)||n>256)throw Error('grappes '+n);
    const H=[];z=D+20;for(let k=0;k<n;k++,z+=40)H.push([1,2,3,4,5,6,7,8,9].map(j=>s.readUInt32LE(z+4*j)));const G=z,O=G+16,C=[],pg=pages[i]={C,i};
    for(let k=0;k<n;k++){const w=(l,j)=>s.readUInt32LE(O+16*(n*l+k)+4*j),x={};C.push(x);const a=w(0,0),t=w(0,1),pr=w(1,3),d=w(5,1),me=w(5,3);
      x.nv=a&16383;x.nt=t&255;x.cm=w(0,2);x.cb=w(0,3)&65535;x.ps=[0,1,2].map(j=>s.readInt32LE(O+16*(n+k)+4*j));x.sc=2**-(bits(pr,6,3)-20);x.pb=[bits(pr,5,9),bits(pr,5,14),bits(pr,5,19)];x.np=bits(pr,4,24);x.tp=bits(pr,4,28);
      x.err=demi(w(3,3)&65535);x.fl=w(4,3)&15;x.tan=bits(d,1,22);x.nuv=bits(d,3,24);x.col=bits(d,1,27);x.par=1e9;
      if((me>>>0)<0xfe000000){const l0=bits(me,7,18)+1,l1=bits(me,7,25);x.mat=[[0,l0,bits(me,6,0)],[l0,l1,bits(me,6,6)],[l0+l1,x.nt-l0-l1,bits(me,6,12)]]}else{x.mat=[];for(let j=0;j<=bits(me,6,19);j++){const v=s.readUInt32LE(G+4*(me&0x7ffff)+4*j);x.mat.push([v&255,bits(v,8,8),bits(v,6,16)])}}
      if(!x.nt){x.idx=[];continue}
      // faces : bandes de triangles compressées
      const h=H[k],lire5=o=>{const bo=o*5,y=D+h[0]+Math.floor(bo/8),v=(s[y]|s[y+1]<<8|s[y+2]<<16)>>>(bo&7);return v&1023};x.idx=new Uint8Array(3*x.nt);
      for(let f=0;f<x.nt;f++){const dw=f>>5,bi=f&31,m=D+sb+(k*4+dw)*12,S=s.readUInt32LE(m),L=s.readUInt32LE(m+4),W=s.readUInt32LE(m+8),SL=S&L,HR=(SL|~S)&W,pm=(2**bi-1)>>>0,r0=dw?bits(h[7],10,dw*10-10):0,n0=dw?bits(h[8],10,dw*10-10):0;
        const cr=(pop(SL&pm)<<1)+pop(W&pm),cn=(pop(S&pm)<<1)+bi-cr,R=r0+cr,N=n0+cn,st=S>>>bi&1,le=L>>>bi&1,re=W>>>bi&1,B=N-1;let X,Y,Z;
        if(st){let v=lire5(R)|lire5(R+2)<<10,nx=N;const mr=2*le+re;if(mr>=1){X=B-(v&31);v>>>=5}else X=nx++;if(mr>=2){Y=B-(v&31);v>>>=5}else Y=nx++;if(mr>=3)Z=B-(v&31);else Z=nx++}
        else{const v=lire5(R-1),pb=bi-1,ps=S>>>pb&1,ph=HR>>>pb&1,pn=ps?3-(((L>>>pb&1)<<1)|(W>>>pb&1)):0;Y=B+(ph?pn-(v&31):0);Z=N+(re?-1-(v>>>5&31):0);
          const sm=(S|(L^(le?-1:0)))&pm,fb=31-Math.clz32(sm),fs=S>>>fb&1,fm=(2**fb-1)>>>0,fr=(pop(SL&fm)<<1)+pop(W&fm),fn=(pop(S&fm)<<1)+fb-fr,FN=n0+fn,FR=r0+fr,nref=((L>>>fb&1)<<1)+(W>>>fb&1),bf=fb>0?HR>>>(fb-1)&1:0,ro=fs?-le:1,fi=FN-1-(lire5(FR-ro)&31);
          const cond=fs?nref>=1+le:bf;X=cond?fi:FN+(fs?(le&(nref===0?1:0)?1:0):-1);if(le)[Y,Z]=[Z,Y]}
        x.idx[3*f]=X;x.idx[3*f+1]=Y;x.idx[3*f+2]=Z}
      // sommets
      const nr2=h[6],nn=x.nv-nr2,ref=[],non=[];for(let v=0;v<x.nv;v++)(s.readUInt32LE(D+vb+32*k+4*(v>>5))>>>(v&31)&1?ref:non).push(v);x.ref=ref;if(ref.length!==nr2)throw Error('références '+ref.length+' '+nr2);
      x.pos=new Float64Array(3*x.nv);x.nor=new Float32Array(3*x.nv);x.uv=new Float32Array(2*x.nv);x.rgba=new Uint8Array(4*x.nv);const of=[D+h[3],D+h[4],D+h[5]];
      const flot=(by,co,prev,masq)=>{const o=[...of];for(let j=0;j<3;j++)if(by>j)of[j]+=co*nn;const v=[...prev];return y=>{const r=[];for(let j=0;j<co;j++){const g=y*co+j;let a=by>0?s[o[0]+g]:0;if(by>1)a|=s[o[1]+g]<<8;if(by>2)a|=s[o[2]+g]<<16;v[j]=(v[j]+zz(a))|0;r.push(v[j]&masq[j])}return r}},m1=n=>2**n-1;
      const lp=flot(Math.max(...x.pb)+7>>3,3,x.pb.map(n=>n?1<<(n-1):0),x.pb.map(m1)),ln=flot(x.np+7>>3,2,[0,0],[m1(x.np),m1(x.np)]);if(x.tan)flot(x.tp+8>>3,1,[0],[0]);
      const cb=[0,4,8,12].map(o=>bits(x.cb,4,o)),lc=x.col?flot(1,4,[0,0,0,0],cb.map(m1)):null,cm=[0,8,16,24].map(o=>x.cm>>>o&255);let lu=null,uvd=null;
      if(x.nuv){const y=G+(d&0x3fffff),U=[s.readUInt32LE(y),s.readUInt32LE(y+4)];uvd=U.map(v=>v>>>5);const nb=U.map(v=>v&31);lu=flot(Math.max(...nb)+7>>3,2,[0,0],nb.map(m1))}
      const duv=v=>{const M=(1<<19)-1,ng=v<=M,a=(ng?~v:v)&M;u32[0]=0x3f000000+a*512;const R=f32[0],z=Math.min(R*2-1,R);return ng?-z:z};
      for(let y=0;y<nn;y++){const v=non[y],P3=lp(y);for(let j=0;j<3;j++)x.pos[3*v+j]=P3[j]+x.ps[j];const N2=ln(y),k2=2/m1(x.np);let f0=N2[0]*k2-1,f1=N2[1]*k2-1,f2=1-Math.abs(f0)-Math.abs(f1);const t2=Math.min(1,Math.max(0,-f2));f0+=f0>=0?-t2:t2;f1+=f1>=0?-t2:t2;const l=Math.hypot(f0,f1,f2)||1;x.nor[3*v]=f0/l;x.nor[3*v+1]=f1/l;x.nor[3*v+2]=f2/l;
        const c4=lc?lc(y):[0,0,0,0];for(let j=0;j<4;j++)x.rgba[4*v+j]=c4[j]+cm[j];if(lu){const w2=lu(y);x.uv[2*v]=duv(w2[0]+uvd[0]);x.uv[2*v+1]=duv(w2[1]+uvd[1])}}
    }
    for(let k=0;k<n;k++){const x=C[k],h=H[k];if(!x.nt)continue;let pv=0;x.ref.forEach((v,j)=>{const a=s[D+h[2]+j],pc=s.readUInt32LE(D+h[1]+4*a),pp=pc>>>8,lc=pc&255;pv=(pv+zz(s[D+h[2]+j+nref]))|0;const src=(pp?page(dep[P[i].dep+pp-1]):pg).C[lc],y=pv&255;
      for(let g=0;g<3;g++){x.pos[3*v+g]=src.pos[3*y+g];x.nor[3*v+g]=src.nor[3*y+g]}x.uv[2*v]=src.uv[2*y];x.uv[2*v+1]=src.uv[2*y+1];for(let g=0;g<4;g++)x.rgba[4*v+g]=src.rgba[4*y+g]})}
    for(const x of fix)lots.push(x);
    return pg};
  for(let i=0;i<np;i++)page(i);const deb=pages.map(()=>new Set());for(const[pi,,g0]of lots)deb[pi]?.add(g0);for(const[pi,hn,g0]of lots){const g=pages[pi];if(!g||(hn>>>2)>=nh)continue;const par=noeud(hn>>>2,hn&3).par;for(let j=g0;j<g.C.length&&(j===g0||!deb[pi].has(j));j++)g.C[j].par=par}const T=pages.flatMap(g=>g.C).filter(x=>x.nt);
  return{triE,somE,nc,T,sc:T[0].sc,coul:T.some(x=>x.col||x.cm!==-1),
    // e = écart accepté, en unités du jeu ; 0 = finesse maximale
    faces:e=>T.reduce((a,x)=>a+(garde(x,e)?x.nt:0),0),coupe:e=>assemble(T.filter(x=>garde(x,e))),
    paliers:()=>[...new Set(T.map(x=>x.par))].filter(x=>x>0&&x<1e8).sort((a,b)=>a-b)}}
const garde=(x,e)=>e?(x.fl&4||x.err<=e)&&x.par>e:!!(x.fl&4);
function assemble(T){ // réunit les grappes, un sommet par point distinct
  let nv=0,nf=0;for(const x of T){nv+=x.nv;nf+=x.nt}const cap=2**Math.ceil(Math.log2(nv*1.6+16)),H=new Int32Array(cap).fill(-1),K=new Int32Array(6*nv),pos=new Float32Array(3*nv),nor=new Int8Array(3*nv),uv=new Float32Array(2*nv),col=Buffer.alloc(4*nv),S=new Map();let n=0;
  for(const x of T){const r=new Uint32Array(x.nv);for(let v=0;v<x.nv;v++){const a=x.pos[3*v]|0,b=x.pos[3*v+1]|0,c=x.pos[3*v+2]|0,d=Math.round(x.uv[2*v]*8192)|0,e=Math.round(x.uv[2*v+1]*8192)|0,N=[0,1,2].map(j=>Math.round(x.nor[3*v+j]*127)),f=(N[0]+4>>3&255)|(N[1]+4>>3&255)<<8|(N[2]+4>>3&255)<<16;
      let h=Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791)^Math.imul(d,39916801)^Math.imul(e,27644437)^Math.imul(f,15485863);h=(h^h>>>15)&cap-1;let i;for(;(i=H[h])>=0;h=h+1&cap-1)if(K[6*i]===a&&K[6*i+1]===b&&K[6*i+2]===c&&K[6*i+3]===d&&K[6*i+4]===e&&K[6*i+5]===f)break;
      if(i<0){i=H[h]=n++;K.set([a,b,c,d,e,f],6*i);for(let j=0;j<3;j++){pos[3*i+j]=x.pos[3*v+j]*x.sc;nor[3*i+j]=N[j]}uv[2*i]=x.uv[2*v];uv[2*i+1]=x.uv[2*v+1];const q=4*v;col[4*i]=x.rgba[q+2];col[4*i+1]=x.rgba[q+1];col[4*i+2]=x.rgba[q];col[4*i+3]=x.rgba[q+3]}r[v]=i}
    for(const[a,m,mt]of x.mat){if(m<=0)continue;(S.get(mt)||S.set(mt,[]).get(mt)).push([x,r,3*a,3*(a+m)])}}
  const idx=new Uint32Array(3*nf),sec=[];let p=0;for(const[mt,L]of[...S].sort((a,b)=>a[0]-b[0])){const d=p;for(const[x,r,a,b]of L)for(let f=a;f<b;f++)idx[p++]=r[x.idx[f]];sec.push({m:mt,i:d,t:(p-d)/3})}
  return{n,pos:pos.slice(0,3*n),nor:nor.slice(0,3*n),uv:uv.slice(0,2*n),col:col.subarray(0,4*n),idx:idx.subarray(0,p),sec}}
