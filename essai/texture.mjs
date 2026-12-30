// Lit une Texture2D cuite : renvoie les niveaux dans leur format compressé d'origine (BC1/3/4/5/7).
import{Lecteur}from'./proprietes.mjs';import{donneesMasse}from'./maillage.mjs';
export function lireTexture(c,p,ch,schema,e,max=512){
  const b=p.b,l=new Lecteur(schema,p,b,e.off),o=l.objet('Texture2D');let q=l.p;const u=()=>{q+=4;return b.readUInt32LE(q-4)};
  if(u())q+=16;q+=2;q+=2;if(!u())throw Error('non cuite');
  u();l.p=q;l.fname();q=l.p+8;if(b[q])throw Error('données dérivées');q+=16;
  const w=u(),h=u(),pk=u();l.p=q;const fmt=l.str();q=l.p;if(pk&(1<<30))q+=8;if(pk&(1<<29))throw Error('copie CPU');
  u();const nm=u();if(nm>20)throw Error('mips '+nm);const mips=[];
  for(let i=0;i<nm;i++){const m=u(),x=p.masse[m];let d=null;if(!x)throw Error('bloc annexe');if(!(x.flags&0x100)){d=b.subarray(q,q+x.taille);q+=x.taille}const W=u(),H=u();u();mips.push({m,d,w:W,h:H})}
  const base={srgb:o.SRGB!==false,o};
  if(u())return{...base,...virtuelle(c,p,ch,b,q,max)};
  const g=mips.filter(m=>Math.max(m.w,m.h)<=max);const choix=g.length?g:mips.slice(-1);
  return{...base,fmt,w,h,mips:choix.map(m=>({w:m.w,h:m.h,d:m.d||donneesMasse(c,p,ch,m.m)}))};
}
const morton=v=>{let r=0;for(let i=0;i<12;i++)r|=(v>>(2*i)&1)<<i;return r};
function virtuelle(c,p,ch,b,q,max){ // textures en tuiles : on recolle les blocs compressés, sans perte
  const u=()=>{q+=4;return b.readUInt32LE(q-4)},tab=()=>{const n=u(),r=[];for(let i=0;i<n;i++)r.push(u());return r};
  u();const nl=u();u();u();const T=u(),B=u(),parCouche=tab(),nm=u(),W=u(),H=u(),chunkMip=tab(),baseMip=tab(),off=[];
  for(let n=u();n--;)off.push({w:u(),h:u(),max:u(),a:tab(),o:tab()});tab();tab();if(tab().length)throw Error('tuiles anciennes');
  const fm=[];for(let i=0;i<nl;i++){const l=u();fm.push(b.toString('latin1',q,q+l-1));q+=l}q+=16*nl;
  const chunks=[];for(let n=u();n--;){q+=20;u();u();const t=[];for(let i=0;i<nl;i++){t.push(b[q]);q+=5}chunks.push({t,m:u()})}
  const fmt=fm[0],bl=/DXT1|BC4/.test(fmt)?8:/DXT5|BC5|BC7|DXT3/.test(fmt)?16:0;if(!bl)throw Error('tuiles '+fmt);
  const mips=[],lus={},P=(T+2*B)/4,N=T/4,D=B/4,pas=parCouche.at(-1);
  for(let m=0;m<nm;m++){const w=Math.max(1,W>>m),h=Math.max(1,H>>m);if(Math.max(w,h)>max&&m<nm-1)continue;
    const o=off[m],k=chunkMip[m],cd=chunks[k];if(cd.t[0]!==4&&cd.t[0]>3)throw Error('codec '+cd.t[0]);
    const bw=Math.ceil(w/4),bh=Math.ceil(h/4),d=Buffer.alloc(bw*bh*bl);
    if(cd.t[0]===4){const src=lus[k]??=donneesMasse(c,p,ch,cd.m);
      for(let a=0;a<o.max;a++){const x=morton(a),y=morton(a>>1);if(x>=o.w||y>=o.h)continue;
        let i=o.a.length-1;while(i>0&&o.a[i]>a)i--;if(o.o[i]===0xffffffff)continue;const t=baseMip[m]+(o.o[i]+a-o.a[i])*pas;
        for(let r=0;r<N&&y*N+r<bh;r++){const n=Math.min(N,bw-x*N);if(n>0)src.copy(d,((y*N+r)*bw+x*N)*bl,t+((r+D)*P+D)*bl,t+((r+D)*P+D+n)*bl)}}}
    mips.push({w,h,d});}
  return{fmt,w:W,h:H,mips};
}
