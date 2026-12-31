// Décode une image à plat hors de la page : une version réduite d'abord, puis la version nette.
// toile : rend des images prêtes à dessiner sans la puce 3D ; seul : la plus grande taille uniquement ; trait : le contour des régions, en clair sur fond transparent.
import{decode}from'./decode.js';
onmessage=async({data:{b,n0,etapes=[512,2048],toile,trait,seul}})=>{const L=[];let p=0;for(let n=n0;n>=4&&p+n*n<=b.byteLength;n/=2){L.push([n,p]);p+=n*n}let fait=seul?n0/2:0;
  for(const max of etapes){const R=L.filter(([n])=>n<=max&&(!toile||n>fait&&n>=128)).map(([n,o])=>[n,decode('BC7',new Uint8Array(b,o,n*n),n,n)]);fait=max;if(!R.length)continue;
    if(toile)for(const r of R){const d=r[1];if(trait)for(let i=0;i<d.length;i+=4){d[i]=255;d[i+1]=242;d[i+2]=191;d[i+3]*=.8}try{r[1]=await createImageBitmap(new ImageData(new Uint8ClampedArray(d.buffer),r[0],r[0]))}catch{}}
    postMessage({max,R},R.map(x=>x[1].buffer||x[1]))}close()};
