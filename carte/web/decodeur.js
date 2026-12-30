// Décode une image à plat hors de la page : une version réduite d'abord, puis la version nette.
import{decode}from'./decode.js';
onmessage=({data:{b,n0}})=>{const L=[];let p=0;for(let n=n0;n>=4&&p+n*n<=b.byteLength;n/=2){L.push([n,p]);p+=n*n}
  for(const max of[512,2048]){const R=L.filter(([n])=>n<=max).map(([n,o])=>[n,decode('BC7',new Uint8Array(b,o,n*n),n,n)]);postMessage({max,R},R.map(x=>x[1].buffer))}close()};
