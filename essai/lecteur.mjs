// Lecture seule des archives de Grounded 2 (conteneur IoStore, UE 5.6/5.7).
import fs from 'fs';
import {decompress} from '../outils/ooz-wasm/package/index.js';

export class Conteneur {
  constructor(base){
    const d=this.d=fs.readFileSync(base+'.utoc');this.fd=fs.openSync(base+'.ucas','r');
    const [hs,n,cb,cbs,cm,cml,bs,dis]=[0,1,2,3,4,5,6,7].map(k=>d.readUInt32LE(20+4*k));
    this.n=n;this.bs=bs;const seeds=d.readUInt32LE(84),sans=d.readUInt32LE(96);
    this.ids=hs;this.ol=hs+12*n;this.blocs=this.ol+10*n+4*seeds+4*sans;
    this.meth=this.blocs+12*cb;const dir=this.meth+cm*cml;this.fichiers=new Map();
    if(dis)this.index(dir);
    // Le jeu ne distingue pas majuscules et minuscules dans ses chemins (Greenhouse / GreenHouse) : on fait pareil.
    const F=this.fichiers,min=new Map();for(const f of F.keys())min.set(f.toLowerCase(),f);const get=F.get.bind(F),has=F.has.bind(F);
    this.vrai=f=>has(f)?f:min.get(String(f).toLowerCase());F.get=f=>get(this.vrai(f));F.has=f=>this.vrai(f)!==undefined;
    this.cache=new Map();
  }
  index(p){
    const d=this.d,str=()=>{let l=d.readInt32LE(p);p+=4;let s;if(l<0){s=d.toString('utf16le',p,p-2*l-2);p-=2*l}else{s=d.toString('latin1',p,p+Math.max(0,l-1));p+=l}return s};
    str();const tab=w=>{const c=d.readUInt32LE(p);p+=4;const o=p;p+=c*w*4;return (i,k)=>d.readUInt32LE(o+(i*w+k)*4)};
    const D=tab(4),F=tab(3);const c=d.readUInt32LE(p);p+=4;const N=[];for(let i=0;i<c;i++)N.push(str());
    const X=0xffffffff,pile=[[0,'']];
    while(pile.length){let [k,ch]=pile.pop();while(k!==X){const nm=D(k,0),q=ch+(nm===X?'':N[nm]+'/');for(let f=D(k,3);f!==X;f=F(f,1))this.fichiers.set(q+N[F(f,0)],F(f,2));if(D(k,1)!==X)pile.push([D(k,1),q]);k=D(k,2)}}
  }
  type(i){return this.d[this.ids+12*i+11]}
  lire(i,debut=0,taille=Infinity){
    const d=this.d,o=this.ol+10*i,off=d.readUIntBE(o,5)+debut,len=Math.min(taille,d.readUIntBE(o+5,5)-debut),out=Buffer.allocUnsafe(len);
    let ecrit=0;for(let b=Math.floor(off/this.bs);ecrit<len;b++){
      const e=this.blocs+12*b,co=d.readUIntLE(e,5),cs=d.readUIntLE(e+5,3),us=d.readUIntLE(e+8,3),m=d[e+11];
      const brut=Buffer.allocUnsafe(cs);fs.readSync(this.fd,brut,0,cs,co);
      const u=m?decompress(brut,us):brut,s=ecrit?0:off-b*this.bs,l=Math.min(us-s,len-ecrit);
      out.set(u.subarray(s,s+l),ecrit);ecrit+=l;
    }
    return out;
  }
}
export function lotNoms(b,p){ // lot de noms : nombre, taille, version, empreintes, longueurs, textes
  const n=b.readUInt32LE(p);p+=4;if(!n)return[[],p];p+=4+8+8*n;let h=p;p+=2*n;const r=[];
  for(let i=0;i<n;i++,h+=2){const l=b.readUInt16BE(h);if(l&0x8000){const c=l&0x7fff;p+=p&1;r.push(b.toString('utf16le',p,p+2*c));p+=2*c}else{r.push(b.toString('latin1',p,p+l));p+=l}}
  return[r,p];
}
const nom=(N,i,k)=>k?N[i]+'_'+(k-1):N[i];
export function objetsScript(glob){
  for(let i=0;i<glob.n;i++)if(glob.type(i)===5){const b=glob.lire(i);let [N,p]=lotNoms(b,0);const c=b.readUInt32LE(p);p+=4;const m=new Map();
    for(let k=0;k<c;k++,p+=32)m.set(b.readBigUInt64LE(p+8),nom(N,b.readUInt32LE(p)&0x3fffffff,b.readUInt32LE(p+4)));return m}
  throw Error('objets script introuvables');
}
export class Paquet {
  constructor(b,script){
    this.b=b;this.script=script;const u=k=>b.readUInt32LE(4*k);
    const vers=u(0);this.taille=u(1);const nomI=u(2)&0x3fffffff,nomK=u(3);
    const [hash,imp,exp,bun,,,ipn]=[6,7,8,9,10,11,12].map(u);let p=52;
    if(vers){p+=16;const c=b.readUInt32LE(p);p+=4+20*c}
    const cell=b.readInt32LE(p);p+=8;let r;[r,p]=lotNoms(b,p);this.noms=r;this.nom=nom(r,nomI,nomK);
    const pad=Number(b.readBigUInt64LE(p));p+=8+pad;const bs=Number(b.readBigUInt64LE(p));p+=8;this.masse=[];
    for(let q=p;q<p+bs;q+=32)this.masse.push({off:Number(b.readBigInt64LE(q)),dup:Number(b.readBigInt64LE(q+8)),taille:Number(b.readBigInt64LE(q+16)),flags:b.readUInt32LE(q+24)});
    this.hash=[];for(let q=hash;q+8<=imp;q+=8)this.hash.push(b.readBigUInt64LE(q));
    this.imports=[];for(let q=imp;q+8<=exp;q+=8)this.imports.push(b.readBigUInt64LE(q));
    let [np,q2]=lotNoms(b,ipn);this.paquets=np.map((x,i)=>{const k=b.readInt32LE(q2+4*i);return k?x+'_'+(k-1):x});
    this.exports=[];const fin=cell>exp&&cell<=bun?cell:bun;
    for(let q=exp;q+72<=fin;q+=72)this.exports.push({i:this.exports.length,off:this.taille+Number(b.readBigUInt64LE(q)),taille:Number(b.readBigUInt64LE(q+8)),nom:nom(r,b.readUInt32LE(q+16)&0x3fffffff,b.readUInt32LE(q+20)),ext:b.readBigUInt64LE(q+24),cls:b.readBigUInt64LE(q+32),sup:b.readBigUInt64LE(q+40),modele:b.readBigUInt64LE(q+48),hash:b.readBigUInt64LE(q+56)});
    for(const e of this.exports){e.classe=this.ref(e.cls);const x=this.ref(e.ext);e.parent=x?.exp??-1}
  }
  ref(v){ // index global -> export local, objet natif ou objet d'un autre paquet
    if(v===0xffffffffffffffffn)return null;const t=v>>62n;
    if(t===0n)return{exp:Number(v),nom:this.exports[Number(v)]?.nom};
    if(t===1n)return{natif:true,nom:this.script.get(v)};
    const i=Number((v>>32n)&0x3fffffffn),h=this.hash[Number(v&0xffffffffn)];return{paquet:this.paquets[i],hash:h,nom:this.paquets[i]?.split('/').pop()};
  }
  idx(i){return i===0?null:i>0?{exp:i-1,nom:this.exports[i-1]?.nom}:this.ref(this.imports[-i-1])}
}
