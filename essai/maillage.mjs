// Décode un StaticMesh cuit (UE 5.6/5.7) : sommets, normales, UV, faces, sections.
import{Lecteur}from'./proprietes.mjs';
const demi=h=>{const s=h&0x8000?-1:1,e=(h>>10)&31,m=h&1023;return e===0?s*m*2**-24:e===31?0:s*(1+m/1024)*2**(e-15)};
export function donneesMasse(c,p,ch,idx){ // contenu d'un bloc annexe, dans le paquet ou dans le .ubulk
  const m=p.masse[idx];if(!m)throw Error('bloc annexe '+idx);
  if(m.flags&0x100){const k=c.fichiers.get(ch.replace(/\.(uasset|umap)$/,'.ubulk'));if(k===undefined)throw Error('ubulk absent');return c.lire(k,m.off,m.taille)}
  const base=p.finExports??=Math.max(...p.exports.map(e=>e.off+e.taille));return p.b.subarray(base+m.off,base+m.off+m.taille);
}
function tampons(b,p){
  const u=()=>{p+=4;return b.readUInt32LE(p-4)};const strip=b[p+1];p+=2;const G={};
  const st=u(),n=u(),is=u(),ic=u();if(st!==12||is!==12||ic!==n)throw Error('positions '+[st,n,is,ic]);
  G.n=n;G.pos=new Float32Array(3*n);for(let i=0;i<3*n;i++)G.pos[i]=b.readFloatLE(p+4*i);p+=12*n;
  p+=2;const nuv=u(),nv=u(),plein=u(),haut=u();let ts=u(),tc=u();if(nv!==n||tc!==n)throw Error('tangentes');
  G.nor=new Int8Array(3*n);for(let i=0;i<n;i++){const q=p+ts*i+ts/2;for(let k=0;k<3;k++)G.nor[3*i+k]=haut?b.readInt16LE(q+2*k)>>8:b.readInt8(q+k)}p+=ts*tc;
  const us=u(),uc=u(),pas=us*nuv;G.uv=new Float32Array(2*n);G.nuv=nuv;
  for(let i=0;i<n;i++)for(let k=0;k<2;k++)G.uv[2*i+k]=nuv?(plein?b.readFloatLE(p+pas*i+4*k):demi(b.readUInt16LE(p+pas*i+2*k))):0;p+=us*uc;
  p+=2;const cs=u(),cn=u();if(cn){const s=u(),k=u();if(k===n)G.col=Buffer.from(b.subarray(p,p+4*n));p+=s*k}
  const i32=u(),bs=u(),bc=u(),q=p;p+=bs*bc;u();const ni=bs*bc/(i32?4:2);G.idx=new Uint32Array(ni);for(let i=0;i<ni;i++)G.idx[i]=i32?b.readUInt32LE(q+4*i):b.readUInt16LE(q+2*i);
  return G;
}
export function lireMaillage(c,p,ch,schema,e){
  const b=p.b,l=new Lecteur(schema,p,b,e.off),o=l.objet('StaticMesh');let q=l.p;const u=()=>{q+=4;return b.readUInt32LE(q-4)};
  if(u())q+=16;q+=2;const cuit=u();if(!cuit)throw Error('non cuit');q+=8+16;const so=u();q+=4*so;
  const nl=u();if(nl>8)throw Error('LODs '+nl);const lods=[];
  for(let i=0;i<nl;i++){
    q+=2;const ns=u();if(ns>200)throw Error('sections '+ns);const sec=[];
    for(let k=0;k<ns;k++){sec.push({m:u(),i:u(),t:u()});q+=8+24}
    q+=56+4;const absent=u(),dedans=u();if(absent){lods.push(null);continue}q+=4;
    if(dedans){lods.push({sec,...tampons(b,q)});break} // le reste n'est utile que si un LOD suit
    const m=u(),g=tampons(donneesMasse(c,p,ch,m),0);lods.push({sec,...g});q+=8+72+24+12;
  }
  const mat=(o.StaticMaterials||[]).map(m=>{const r=m.MaterialInterface?p.idx(m.MaterialInterface):null;return r&&{paquet:r.paquet??null,exp:r.exp,nom:r.nom}});
  return{lods,mat,nl};
}
