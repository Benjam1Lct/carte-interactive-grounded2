// Étape D : relief (hauteurs 16 bits) et couches de sol.
import{c,ouvre,objet,json,schema,fs,Paquet,S,DON}from'./commun.mjs';import{lireTexture}from'./texture.mjs';
const D=[0,1,2,3].flatMap(p=>json('sortie/monde'+p+'.json').sols),P={},out=[],bouts=[];let pos=0;
const NOMS=['Dirt','Grass','DryDirt','Rocks','Pebbles','Puddles','BedRock','Ash','Ash02','DarkAsh'];
for(const d of D){const p=P[d.f]??=new Paquet(c.lire(c.fichiers.get(d.f)),S),o=objet(p,p.exports[d.i]),a=objet(p,p.exports[d.a]),N=o.ComponentSizeQuads+1;
  const sb=h=>[0,8,16,24].map(i=>Buffer.from(h,'hex').readDoubleLE(i)),lit=v=>lireTexture(c,p,d.f,schema,p.exports[p.idx(v).exp],99999).mips[0];
  const H=lit(o.HeightmapTexture),hs=sb(o.HeightmapScaleBias),ox=Math.round(hs[2]*H.w),oy=Math.round(hs[3]*H.h),h=Buffer.alloc(2*N*N);let mi=65535,ma=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const q=4*((y+oy)*H.w+x+ox),v=H.d[q+2]<<8|H.d[q+1];h.writeUInt16LE(v,2*(y*N+x));mi=Math.min(mi,v);ma=Math.max(ma,v)}
  const wt=(o.WeightmapTextures||[]).map(lit),ws=sb(o.WeightmapScaleBias),couches=[];let trou=-1;const src=[];
  for(const w of o.WeightmapLayerAllocations||[]){const n=(p.idx(w.LayerInfo)?.nom||'').replace('_LayerInfo','');const s=[w.WeightmapTextureIndex|0,[2,1,0,3][w.WeightmapTextureChannel|0]];if(/Visibility/.test(n)){trou=src.length;couches.push(-1);src.push(s)}else{couches.push(Math.max(0,NOMS.indexOf(n)));src.push(s)}}
  const R=128,wb=Buffer.alloc(2*4*R*R);if(src.length>8)throw Error('couches');src.forEach(([ti,ch],k)=>{const T=wt[ti],wx=ws[2]*T.w-(ws[2]?0:0),wy=ws[3]*T.h;for(let y=0;y<R;y++)for(let x=0;x<R;x++){const fx=Math.min(N-1,x/(R-1)*(N-1)),fy=Math.min(N-1,y/(R-1)*(N-1)),X=Math.min(T.w-1,Math.round(fx+Math.floor(wx))),Y=Math.min(T.h-1,Math.round(fy+Math.floor(wy)));wb[4*(y*R+x)+(k&3)+(k>3?4*R*R:0)]=T.d[4*(Y*T.w+X)+ch]}});
  const m=p.idx(o.OverrideMaterial||a.LandscapeMaterial)?.paquet?.split('/').pop();
  bouts.push(h,wb);out.push({n:N,o:pos,m:d.m,z:[mi,ma],c:couches,t:trou,k:/FirePit/.test(m)?1:/Explosion/.test(m)?2:0});pos+=h.length+wb.length}
fs.writeFileSync(new URL('sol.bin',DON),Buffer.concat(bouts));json('sortie/sol.json',out);console.log('sol',out.length,(pos/1e6).toFixed(0)+' Mo','trous',out.filter(x=>x.t>=0).length);
