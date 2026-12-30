// Étape C : textures dans leur format compressé d'origine, petites tailles d'abord. Usage : <Paks> <part> <nb>
import{c,ouvre,json,schema,fs}from'./commun.mjs';import{lireTexture}from'./texture.mjs';
const part=+process.argv[3],nb=+process.argv[4],plan=json('sortie/plan.json'),bouts=[],idx={},err={},st={};let pos=0;
const c5=x=>[(x>>11)*255/31|0,(x>>5&63)*255/63|0,(x&31)*255/31|0];
// glisse un masque lumineux dans le canal alpha d'une image DXT1 (qui devient DXT5, sans toucher à ses couleurs)
const pal=(a,b)=>a>b?[a,b,...[6,5,4,3,2,1].map(k=>(k*a+(7-k)*b)/7)]:[a,b,...[4,3,2,1].map(k=>(k*a+(5-k)*b)/5),0,255];
function lireMasque(m,mode,fmt){const{w,h,d}=m,A=new Uint8Array(w*h),bw=Math.ceil(w/4);for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){const n=(y>>2)*bw+(x>>2);let v;
  if(mode==='A'){const q=n*16,p=pal(d[q],d[q+1]),b=d.readUIntLE(q+2,6);v=j=>p[Math.floor(b/2**(3*j))%8]}
  else{const q=fmt==='DXT5'?n*16+8:n*8,l=c=>{const[r,g,b]=c5(c);return Math.max(r,g,b)},a=d.readUInt16LE(q),b=d.readUInt16LE(q+2),la=l(a),lb=l(b),p=a>b||fmt==='DXT5'?[la,lb,(2*la+lb)/3,(la+2*lb)/3]:[la,lb,(la+lb)/2,0],k=d.readUInt32LE(q+4);v=j=>p[k>>>2*j&3]}
  for(let j=0;j<16;j++){const X=x+(j&3),Y=y+(j>>2);if(X<w&&Y<h)A[Y*w+X]=v(j)}}return{w,h,A}}
function fondre(m,M){let k=M[0];for(const q of M)if(q.w>=m.w&&q.w<k.w)k=q;const bw=Math.ceil(m.w/4),bh=Math.ceil(m.h/4),o=Buffer.alloc(16*bw*bh),v=new Array(16);for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){let lo=255,hi=0;for(let j=0;j<16;j++){const X=Math.min(k.w-1,(bx*4+(j&3)+.5)*k.w/m.w|0),Y=Math.min(k.h-1,(by*4+(j>>2)+.5)*k.h/m.h|0),z=k.A[Y*k.w+X];v[j]=z;if(z<lo)lo=z;if(z>hi)hi=z}
  const s=(by*bw+bx)*8,q=2*s;o[q]=hi;o[q+1]=lo;if(hi>lo){let b=0;for(let j=15;j>=0;j--){const t=Math.round((v[j]-lo)*7/(hi-lo));b=b*8+(t===7?0:t===0?1:8-t)}o.writeUIntLE(b,q+2,6)}
  const a=m.d.readUInt16LE(s),b=m.d.readUInt16LE(s+2);let x=m.d.readUInt32LE(s+4);if(a<b){o.writeUInt16LE(b,q+8);o.writeUInt16LE(a,q+10);let y=0;for(let j=0;j<16;j++){const t=x>>>2*j&3;y|=(t<2?1-t:t)<<2*j}x=y>>>0}else{o.writeUInt16LE(a,q+8);o.writeUInt16LE(b,q+10)}o.writeUInt32LE(x,q+12)}return{w:m.w,h:m.h,d:o}}
const image=(g,max)=>{let nom=g,ex;if(g[0]==='#')[,nom,ex]=g.split('#');const o=ouvre(nom);if(!o)throw Error('absente');const e=ex!==undefined?o.p.exports[+ex]:o.p.exports.find(e=>e.classe?.nom==='Texture2D');if(!e||e.classe.nom!=='Texture2D')throw Error('classe '+(e?.classe?.nom||o.p.exports[0]?.classe?.nom));return lireTexture(c,o.p,o.f,schema,e,max)};
for(let i=part;i<plan.texs.length;i+=nb){const[g0,k]=plan.texs[i],[g,mq]=g0.split('>');let lum=0;try{
  const t=image(g,k==='d'?1024:512);let fmt=t.fmt.replace('PF_','');if(mq&&fmt==='DXT1')try{const u=image(mq.slice(1),1024),f=u.fmt.replace('PF_','');if(mq[0]==='A'?f==='DXT5':/^DXT[15]$/.test(f)){const M=u.mips.map(m=>lireMasque(m,mq[0],f));t.mips=t.mips.map(m=>fondre(m,M));fmt='DXT5';lum=1}else err['masque '+f]=(err['masque '+f]||0)+1}catch(x){err['masque '+x.message.slice(0,30)]=1}if(!/^(DXT1|DXT5|BC4|BC5|BC7|G8|B8G8R8A8)$/.test(fmt))throw Error('format '+fmt);
  const mips=t.mips.filter(m=>m.w>=1&&m.h>=1).reverse(),L=[];const deb=pos;for(const m of mips){bouts.push(Buffer.from(m.d));L.push([m.w,m.h,pos,m.d.length]);pos+=m.d.length}
  let moy=null;if(k==='d'){const m=mips.find(m=>Math.max(m.w,m.h)>=4)||mips.at(-1),s=[0,0,0],bl=fmt==='DXT1'?8:16,of=fmt==='DXT5'?8:0;let n=0;if(/DXT/.test(fmt)){for(let q=of;q+4<=m.d.length;q+=bl){for(const x of [m.d.readUInt16LE(q),m.d.readUInt16LE(q+2)]){c5(x).forEach((v,j)=>s[j]+=v);n++}}moy=s.map(v=>v/n|0)}}
  idx[i]={f:fmt,s:t.srgb?1:0,m:L,...(moy?{c:moy}:{}),...(lum?{e:1}:{})};st[fmt]=(st[fmt]||0)+1}catch(x){const m=x.message.slice(0,50);err[m]=(err[m]||0)+1}}
fs.writeFileSync(new URL('sortie/tex'+part+'.bin',import.meta.url),Buffer.concat(bouts));json('sortie/tex'+part+'.json',idx);console.log('textures',part,Object.keys(idx).length,(pos/1e6).toFixed(0)+' Mo',st,err);
