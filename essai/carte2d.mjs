// Cartes officielles du jeu. plan.bin : le parc en 2048, vu de loin en 3D. plat/ : le parc et l'abysse en 4096 (image d'origine du jeu) et le tracé des régions, pour la vue à plat. Usage : <Paks> <parc|abysse>
import{c,ouvre,schema,fs,DON}from'./commun.mjs';import{lireTexture}from'./texture.mjs';import{rgba,reduit}from'./image.mjs';
const quoi=process.argv[3]||'parc',[gi,gr]=quoi==='parc'?['/Game/_Augusta/UI/Images/Map/T_UI_AugustaMainMap','/Game/_Augusta/UI/Images/Map/T_AugustaMainMapRegion']:['/Game/Releases/Release_0_5_0/UI/Images/T_UI_AugustaAbyss','/Game/Releases/Release_0_5_0/UI/Images/T_AugustaAbyssMapRegion'];
const image=g=>{const o=ouvre(g),e=o.p.exports.find(e=>/^Texture2D/.test(e.classe?.nom));return lireTexture(c,o.p,o.f,schema,e,4096)};
const W=[0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64];
function bloc(px,o,at){ // px : 16 couleurs RGBA
  const m=[0,0,0,0];for(let i=0;i<64;i++)m[i&3]+=px[i]/16;let v=[1,1,1,.01];const C=Array.from({length:4},()=>[0,0,0,0]);for(let i=0;i<16;i++)for(let a=0;a<4;a++)for(let b=0;b<4;b++)C[a][b]+=(px[4*i+a]-m[a])*(px[4*i+b]-m[b]);
  for(let k=0;k<6;k++){const n=C.map(r=>r.reduce((s,x,i)=>s+x*v[i],0)),l=Math.hypot(...n);if(l<1e-6)break;v=n.map(x=>x/l)}
  let lo=1e9,hi=-1e9;for(let i=0;i<16;i++){let d=0;for(let a=0;a<4;a++)d+=(px[4*i+a]-m[a])*v[a];lo=Math.min(lo,d);hi=Math.max(hi,d)}
  const q=d=>{const c=m.map((x,a)=>Math.max(0,Math.min(255,x+v[a]*d)));let best=null,be=1e9;for(const P of[0,1]){const e=c.map(x=>Math.max(0,Math.min(127,Math.round((x-P)/2)))),er=e.reduce((s,x,a)=>s+(2*x+P-c[a])**2,0);if(er<be){be=er;best=[e,P]}}return best};
  let A=q(lo),B=q(hi);const calc=()=>{const a=A[0].map(x=>2*x+A[1]),b=B[0].map(x=>2*x+B[1]),pal=W.map(w=>a.map((x,k)=>(x*(64-w)+b[k]*w+32)>>6)),I=[];for(let i=0;i<16;i++){let bi=0,bd=1e9;for(let k=0;k<16;k++){let d=0;for(let j=0;j<4;j++)d+=(px[4*i+j]-pal[k][j])**2;if(d<bd){bd=d;bi=k}}I.push(bi)}return I};
  let I=calc();if(I[0]>7){[A,B]=[B,A];I=I.map(x=>15-x)}
  let pos=0;const ec=(x,n)=>{for(let k=0;k<n;k++,pos++)if(x>>k&1)o[at+(pos>>3)]|=1<<(pos&7)};ec(64,7);for(let a=0;a<4;a++){ec(A[0][a],7);ec(B[0][a],7)}ec(A[1],1);ec(B[1],1);I.forEach((x,i)=>ec(x,i?4:3));
}
const niveaux=t=>{const src=rgba(t),L=[];for(let n=2048;n>=4;n/=2){const r=reduit(src,n),o=Buffer.alloc(n*n),px=new Uint8Array(64);let at=0;for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4,at+=16){for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)px[16*j+4*i+k]=r.d[4*((y+j)*n+x+i)+k];if(px.every((v,i)=>v===px[i&3])&&!px[3]){o[at]=64;continue}bloc(px,o,at)}L.push(o)}return Buffer.concat(L)};
const t=image(gi);if(t.fmt!=='PF_BC7'||t.mips[0].w!==4096)throw Error('carte '+t.fmt+' '+t.mips[0].w);const bas=niveaux(t);fs.mkdirSync(new URL('plat/',DON),{recursive:true});if(quoi==='parc')fs.writeFileSync(new URL('plan.bin',DON),bas);
fs.writeFileSync(new URL('plat/'+quoi+'.bin',DON),Buffer.concat([t.mips[0].d,bas]));fs.writeFileSync(new URL('plat/'+quoi+'_regions.bin',DON),niveaux(image(gr)));console.log(quoi,bas.length);
