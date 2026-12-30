// Lit un SkeletalMesh cuit : squelette, niveaux de détail, poids des os. Sert aux objets animés du décor et aux personnages.
import{Lecteur}from'./proprietes.mjs';
const demi=h=>{const s=h&0x8000?-1:1,e=(h>>10)&31,m=h&1023;return e===0?s*m*2**-24:e===31?0:s*(1+m/1024)*2**(e-15)};
export function lireSquelette(p,schema,e,max=9){
  const b=p.b,fin=e.off+e.taille,l=new Lecteur(schema,p,b,e.off);let o;try{o=l.objet('SkeletalMesh')}catch(x){o=x.o||{}}
  let z=e.off,n;for(;z<fin-200;z++){n=b.readUInt32LE(z);if(n<1||n>2000||b.readInt32LE(z+12)!==-1)continue;const q=z+4+12*n;if(q+8+80*n<fin&&b.readUInt32LE(q)===n&&b.readUInt32LE(q+4+80*n)===n){let ok=true;for(let i=1;i<n&&ok;i++){const x=b.readInt32LE(z+4+12*i+8);ok=x<i&&x>=0}if(ok)break}}
  if(z>=fin-200)throw Error('squelette introuvable');let mats=[];for(const t of[36,40,44,48]){for(let k=40;k>0;k--){const d=z-4-t*k;if(d<e.off||b.readUInt32LE(d)!==k)continue;const L=[];for(let i=0;i<k;i++){const v=b.readInt32LE(d+4+t*i),r=v<0&&-v<=p.imports.length?p.idx(v):null;if(v&&!r?.paquet)break;L.push(r?.paquet||null)}if(L.length===k&&L.some(Boolean)){mats=L;break}}if(mats.length)break}
  let q=z+4;const os=[];for(let i=0;i<n;i++,q+=12){const k=b.readUInt32LE(q+4),s=p.noms[b.readUInt32LE(q)&0x3fffffff];os.push({nom:k?s+'_'+(k-1):s,pere:b.readInt32LE(q+8)})}
  q+=4;const ref=[];for(let i=0;i<n;i++,q+=80)ref.push(Array.from({length:10},(_,j)=>b.readDoubleLE(q+8*j)));q+=4+12*n;
  const u=()=>{q+=4;return b.readUInt32LE(q-4)};u();const nl=u();if(nl>9)throw Error('niveaux '+nl);const lods=[];
  for(let i=0;i<nl&&lods.length<max;i++){
    if(i){const d=q;for(;q<fin-20;q++)if(b[q]<8&&b[q+1]<8&&b.readUInt32LE(q+2)===0&&b.readUInt32LE(q+6)===1){const k=b.readUInt32LE(q+10);if(k<1||k>n||b.readUInt16LE(q+14)!==0)continue;let ok=true;for(let j=1;j<k&&ok;j++)ok=b.readUInt16LE(q+14+2*j)>b.readUInt16LE(q+12+2*j);if(ok&&b.readUInt32LE(q+14+2*k)<100)break}if(q>=fin-20)break}
    q+=2;if(u())continue;if(!u())throw Error('niveau à part');{const k=u();q+=2*k}const G={sec:[]},ns=u();
    for(let k=0;k<ns;k++){const cl=b[q+1];q+=2;const s={m:b.readInt16LE(q)};q+=2;s.i=u();s.t=u();q+=4+1+4+4;s.v0=u();if(u())throw Error('tissu');const bm=u();s.bm=[];for(let j=0;j<bm;j++,q+=2)s.bm.push(b.readUInt16LE(q));s.nv=u();q+=4+2+16+4;if(!(cl&1)){q+=4*b.readUInt32LE(q)+4;q+=8*b.readUInt32LE(q)+4}q+=4;G.sec.push(s)}
    {const k=u();q+=2*k}q+=4;q+=2;const ts=b[q++];const es=u(),ni=u();G.idx=new Uint32Array(ni);for(let j=0;j<ni;j++)G.idx[j]=es===4?b.readUInt32LE(q+4*j):b.readUInt16LE(q+2*j);q+=es*ni;
    const st=u(),nv=u(),is=u(),ic=u();if(st!==12||is!==12||ic!==nv)throw Error('positions '+[ts,st,nv,is,ic]);G.n=nv;G.pos=new Float32Array(3*nv);for(let j=0;j<3*nv;j++)G.pos[j]=b.readFloatLE(q+4*j);q+=12*nv;
    q+=2;const nuv=u();u();const plein=u(),haut=u(),tt=u(),tc=u();G.nor=new Int8Array(3*nv);for(let j=0;j<nv;j++){const y=q+tt*j+tt/2;for(let k=0;k<3;k++)G.nor[3*j+k]=haut?b.readInt16LE(y+2*k)>>8:b.readInt8(y+k)}q+=tt*tc;
    const us=u(),uc=u(),pas=us*nuv;G.uv=new Float32Array(2*nv);for(let j=0;j<nv;j++)for(let k=0;k<2;k++)G.uv[2*j+k]=plein?b.readFloatLE(q+pas*j+4*k):demi(b.readUInt16LE(q+pas*j+2*k));q+=us*uc;
    q+=2;const vari=u(),mi=u();u();const n2=u(),i16=u(),p16=u();if(n2!==nv)throw Error('poids '+n2);const ws=u(),wc=u(),W=q;q+=ws*wc;q+=2;u();const ls=u(),lc=u(),K=q;q+=ls*lc;
    G.bi=new Uint16Array(4*nv);G.bw=new Uint8Array(4*nv);const sv=new Array(nv);for(const s of G.sec)for(let j=s.v0;j<s.v0+s.nv;j++)sv[j]=s.bm;
    for(let j=0,y=W;j<nv;j++){let c=mi;if(vari){const x=b.readUInt32LE(K+4*j);y=W+(x>>>8);c=x&255}const L=[];for(let k=0;k<c;k++){const a=i16?b.readUInt16LE(y+2*k):b[y+k],w=p16?b.readUInt16LE(y+c*(i16?2:1)+2*k)/257:b[y+c*(i16?2:1)+k];if(w>0)L.push([sv[j]?.[a]??0,w])}y+=c*((i16?2:1)+(p16?2:1));L.sort((a,b)=>b[1]-a[1]);L.length=Math.min(4,L.length);const T=L.reduce((a,x)=>a+x[1],0)||1;let r=255;L.forEach((x,k)=>{const w=k===L.length-1?r:Math.round(x[1]/T*255);r-=w;G.bi[4*j+k]=x[0];G.bw[4*j+k]=w})}
    lods.push(G)}
  return{os,ref,lods,mat:mats,o}}
