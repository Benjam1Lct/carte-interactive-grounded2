// Petit QR code (texte de 78 octets au plus, correction L), pour ouvrir la carte sur un téléphone sans taper l'adresse.
const DON=[19,34,55,80],COR=[7,10,15,20],EX=[],LG=[];for(let i=0,x=1;i<255;i++){EX[i]=x;LG[x]=i;x=x<<1^(x>>7)*285}
const mul=(a,b)=>a&&b?EX[(LG[a]+LG[b])%255]:0;
export function qr(txt){const t=[...new TextEncoder().encode(txt)],v=DON.findIndex(n=>n>=t.length+2);if(v<0)throw Error('trop long');
  const bits=[],met=(x,n)=>{while(n--)bits.push(x>>n&1)};met(4,4);met(t.length,8);t.forEach(b=>met(b,8));met(0,4);
  const D=[];for(let i=0;i<bits.length;i+=8)D.push(parseInt(bits.slice(i,i+8).join('').padEnd(8,0),2));for(let k=0;D.length<DON[v];k++)D.push(k%2?17:236);
  let g=[1];for(let i=0;i<COR[v];i++){const h=[...g,0];g.forEach((c,k)=>h[k+1]^=mul(c,EX[i]));g=h}
  const R=[...D,...Array(COR[v]).fill(0)];for(let i=0;i<D.length;i++){const c=R[i];g.forEach((x,k)=>R[i+k]^=mul(x,c))}
  const F=[...D,...R.slice(D.length)].flatMap(b=>[7,6,5,4,3,2,1,0].map(k=>b>>k&1)),n=21+4*v,M=Array.from({length:n},()=>Array(n).fill(null));
  const oeil=(y,x)=>{for(let i=-1;i<8;i++)for(let j=-1;j<8;j++)if(M[y+i]?.[x+j]!==undefined)M[y+i][x+j]=+(i>=0&&i<7&&j>=0&&j<7&&(i%6===0||j%6===0||i>1&&i<5&&j>1&&j<5))};oeil(0,0);oeil(0,n-7);oeil(n-7,0);
  if(v)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)M[n-7+i][n-7+j]=+(Math.max(Math.abs(i),Math.abs(j))!==1);for(let i=8;i<n-8;i++)M[6][i]=M[i][6]=+(i%2===0);
  let f=8;let r=f<<10;for(let i=14;i>9;i--)if(r>>i&1)r^=0x537<<i-10;f=(f<<10|r)^0x5412;// correction L, masque 0
  for(let i=0;i<15;i++){const b=f>>i&1;M[i<6?i:i<8?i+1:n-15+i][8]=b;M[8][i<8?n-1-i:i<9?7:14-i]=b}M[n-8][8]=1;
  let k=0,haut=true;for(let x=n-1;x>0;x-=2){if(x===6)x--;for(let i=0;i<n;i++){const y=haut?n-1-i:i;for(const c of[x,x-1])if(M[y][c]===null)M[y][c]=(F[k++]||0)^+((y+c)%2===0)}haut=!haut}return M}
export const dessin=txt=>{const M=qr(txt),n=M.length+8;return`<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code de ${txt}"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${M.map((l,y)=>l.map((b,x)=>b?`M${x+4} ${y+4}h1v1h-1z`:'').join('')).join('')}"/></svg>`};
