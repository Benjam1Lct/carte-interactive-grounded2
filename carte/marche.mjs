// Où un personnage peut vraiment se tenir et passer : le décor et le relief sont découpés en colonnes de 40 cm, avec pour chacune ses sols et la place libre au-dessus.
// D'une case à l'autre, seulement ce que le personnage sait faire : marcher, sauter (2,3 m de haut au plus), glisser ou se laisser tomber de quelques mètres.
export const PAS=40,TC=64,DEBOUT=150,MARCHE=70,SAUT=230,LOIN=9,CHUTE=1000;
// grands sauts, seulement quand les petits ne suffisent pas : saut maintenu 2,83 m de haut (vitesse 800 tenue 0,15 s, gravité 1960) et sprint à 6 m/s, lus dans le jeu ; 15 % de marge sur la longueur
const HAUT2=262,LOIN2=Array.from({length:17},(_,d)=>{const l=d*40/.85/600-.558;return l<=0?HAUT2:Math.min(HAUT2,Math.floor(283-980*l*l))});
const COTE=PAS*TC,RAIDE=.5,FERME=.64,CASE2=PAS*PAS;// au-delà de 60° le personnage glisse (réglage du jeu) ; pour se recevoir d'un saut, 50° au plus
// découpe d'un polygone par une droite x=c ou y=c ; rend la part d'un côté
const P1=new Float64Array(64),P2=new Float64Array(64),P3=new Float64Array(64);
function coupe(A,n,B,axe,c,s){let m=0;for(let i=0;i<n;i++){const a=3*i,b=3*((i+1)%n),da=s*(A[a+axe]-c),db=s*(A[b+axe]-c);if(da>=0){B[m++]=A[a];B[m++]=A[a+1];B[m++]=A[a+2]}if(da>=0!==db>=0){const t=da/(da-db);B[m++]=A[a]+(A[b]-A[a])*t;B[m++]=A[a+1]+(A[b+1]-A[a+1])*t;B[m++]=A[a+2]+(A[b+2]-A[a+2])*t}}return m/3}
export class Marche{
  constructor(M,opt={}){this.M=M;this.tuiles=new Map();this.liste=[];this.opt=opt;this.zm=opt.zm??-1e9;this.zM=opt.zM??1e9;this.n=0;this.sc=new Int32Array(1<<18);this.s0=new Float32Array(1<<18);this.s1=new Float32Array(1<<18);this.sw=new Uint8Array(1<<18);this.sa=new Float32Array(1<<18)}
  plus(c,a,b,w,f){if(this.n===this.sc.length)for(const k of['sc','s0','s1','sw','sa']){const o=this[k],x=new o.constructor(o.length*2);x.set(o);this[k]=x}const i=this.n++;this.sc[i]=c;this.s0[i]=a;this.s1[i]=b;this.sw[i]=w;this.sa[i]=f}
  tri(X,Y,ax,ay,az,bx,by,bz,cx,cy,cz){if(az>this.zM&&bz>this.zM&&cz>this.zM||az<this.zm&&bz<this.zm&&cz<this.zm)return;const u=Math.min(ax,bx,cx),v=Math.max(ax,bx,cx),r=Math.min(ay,by,cy),s=Math.max(ay,by,cy);if(v<X||u>=X+COTE||s<Y||r>=Y+COTE)return;
    const e1=bx-ax,e2=by-ay,e3=bz-az,f1=cx-ax,f2=cy-ay,f3=cz-az,nx=e2*f3-e3*f2,ny=e3*f1-e1*f3,nz=e1*f2-e2*f1,l=Math.hypot(nx,ny,nz);if(l<1e-6)return;const pt=Math.abs(nz)/l,w=pt>=FERME?2:pt>=RAIDE?1:0;
    const x0=Math.max(0,Math.floor((u-X)/PAS)),x1=Math.min(TC-1,Math.floor((v-X)/PAS)),y0=Math.max(0,Math.floor((r-Y)/PAS)),y1=Math.min(TC-1,Math.floor((s-Y)/PAS));
    if(x0===x1&&y0===y1&&u>=X&&v<X+COTE&&r>=Y&&s<Y+COTE)return this.plus(x0*TC+y0,Math.min(az,bz,cz),Math.max(az,bz,cz),w,Math.abs(nz)/2);
    P1[0]=ax;P1[1]=ay;P1[2]=az;P1[3]=bx;P1[4]=by;P1[5]=bz;P1[6]=cx;P1[7]=cy;P1[8]=cz;
    for(let x=x0;x<=x1;x++){let n=coupe(P1,3,P2,0,X+x*PAS,1);if(n<3)continue;n=coupe(P2,n,P3,0,X+(x+1)*PAS,-1);if(n<3)continue;const A=P3.slice(0,3*n);
      for(let y=y0;y<=y1;y++){let m=coupe(A,n,P2,1,Y+y*PAS,1);if(m<3)continue;m=coupe(P2,m,P3,1,Y+(y+1)*PAS,-1);if(m<3)continue;let a=1e9,b=-1e9;for(let i=0;i<m;i++){const z=P3[3*i+2];if(z<a)a=z;if(z>b)b=z}let f=0;if(w)for(let i=0;i<m;i++){const j=(i+1)%m;f+=(P3[3*i]-X)*(P3[3*j+1]-Y)-(P3[3*j]-X)*(P3[3*i+1]-Y)}this.plus(x*TC+y,a,b,w,Math.abs(f)/2)}}}
  tuile(tx,ty){const k=(tx+5000)*10000+ty+5000;let t=this.tuiles.get(k);if(t)return t;const M=this.M,X=tx*COTE,Y=ty*COTE,E=M.E,N=19;this.n=0;
    // modèles : ceux dont la boîte touche la tuile
    const vu=new Set();for(let x=Math.floor(X/2000);x<=Math.floor((X+COTE)/2000);x++)for(let y=Math.floor(Y/2000);y<=Math.floor((Y+COTE)/2000);y++){const c=(x+500)*1000+y+500;for(let q=M.deb[c];q<M.deb[c+1];q++)vu.add(M.liste[q])}
    for(const i of vu){if(i>=M.voile1&&M.voile.has(i)||M.perce&&M.mous.has(i))continue;const o=N*i;if(E[o+13]>X+COTE||E[o+16]<X||E[o+14]>Y+COTE||E[o+17]<Y)continue;if(E[o+15]>this.zM||E[o+18]<this.zm)continue;this.modele(M.modele(E[o]),E.subarray(o+1,o+13),X,Y)}
    // constructions des joueurs
    for(const k of M.batiSur([X,Y,this.zm],[X+COTE,Y+COTE,this.zM]))this.modele(M.bx[k].A,M.bx[k].m,X,Y);
    // relief
    const h=new Float64Array((TC+1)*(TC+1));for(let x=0;x<=TC;x++)for(let y=0;y<=TC;y++){const z=M.alt(X+x*PAS,Y+y*PAS);h[x*(TC+1)+y]=z===null?NaN:z}
    for(let x=0;x<TC;x++)for(let y=0;y<TC;y++){const a=h[x*(TC+1)+y],b=h[(x+1)*(TC+1)+y],c=h[x*(TC+1)+y+1],d=h[(x+1)*(TC+1)+y+1];if(a!==a||b!==b||c!==c||d!==d)continue;const gx=(b+d-a-c)/2/PAS,gy=(c+d-a-b)/2/PAS;this.plus(x*TC+y,Math.min(a,b,c,d)-20,(a+b+c+d)/4,(pt=>pt>=FERME?2:pt>=RAIDE?1:0)(1/Math.sqrt(1+gx*gx+gy*gy)),CASE2)}
    t=this.colonnes(X,Y);t.k=this.liste.length;t.tx=tx;t.ty=ty;this.liste.push(t);this.tuiles.set(k,t);this.opt.marque?.(t,this);return t}
  // descend l'arbre de boîtes du modèle : seuls les triangles proches de la tuile sont découpés
  modele(A,m,X,Y){if(!A.n)return;const{B,I,T}=A,p=[0];while(p.length){const k=p.pop(),q=6*k;const cx=(B[q]+B[q+3])/2,cy=(B[q+1]+B[q+4])/2,cz=(B[q+2]+B[q+5])/2,hx=(B[q+3]-B[q])/2,hy=(B[q+4]-B[q+1])/2,hz=(B[q+5]-B[q+2])/2;
      const x=cx*m[0]+cy*m[3]+cz*m[6]+m[9],rx=hx*Math.abs(m[0])+hy*Math.abs(m[3])+hz*Math.abs(m[6]);if(x+rx<X||x-rx>=X+COTE)continue;const y=cx*m[1]+cy*m[4]+cz*m[7]+m[10],ry=hx*Math.abs(m[1])+hy*Math.abs(m[4])+hz*Math.abs(m[7]);if(y+ry<Y||y-ry>=Y+COTE)continue;const z=cx*m[2]+cy*m[5]+cz*m[8]+m[11],rz=hx*Math.abs(m[2])+hy*Math.abs(m[5])+hz*Math.abs(m[8]);if(z+rz<this.zm||z-rz>this.zM)continue;
      if(I[2*k]>=0){p.push(k+1,I[2*k]);continue}
      for(let i=-I[2*k]-1;i<I[2*k+1];i++){const o=9*i,f=j=>T[o+j]*m[0]+T[o+j+1]*m[3]+T[o+j+2]*m[6]+m[9],g=j=>T[o+j]*m[1]+T[o+j+1]*m[4]+T[o+j+2]*m[7]+m[10],h=j=>T[o+j]*m[2]+T[o+j+1]*m[5]+T[o+j+2]*m[8]+m[11];this.tri(X,Y,f(0),g(0),h(0),f(3),g(3),h(3),f(6),g(6),h(6))}}}
  // un sol ne compte (1) que si la moitié de la case, près de son sommet, n'est pas trop raide ; on s'y reçoit d'un saut (2) si les trois quarts sont assez plats
  // réunit les morceaux d'une même colonne et ne garde que les espaces où l'on tient debout
  colonnes(X,Y){const{sc,s0,s1,sw,sa,n}=this,nb=new Uint32Array(TC*TC+1);for(let i=0;i<n;i++)nb[sc[i]+1]++;for(let i=0;i<TC*TC;i++)nb[i+1]+=nb[i];const w=nb.slice(),o=new Uint32Array(n);for(let i=0;i<n;i++)o[w[sc[i]]++]=i;
    const deb=new Uint32Array(TC*TC+1),S=[],H=[],D=[];for(let c=0;c<TC*TC;c++){deb[c]=S.length;const L=o.subarray(nb[c],nb[c+1]).sort((a,b)=>s0[a]-s0[b]);let haut=-1e9,deja=false,r0=0,r=0;const pose=z=>{if(deja&&z-haut>=DEBOUT){let f1=0,f2=0;for(let k=r0;k<r;k++){const i=L[k];if(s1[i]>haut-45){if(sw[i])f1+=sa[i];if(sw[i]===2)f2+=sa[i]}}S.push(haut);H.push(z);D.push(f1<CASE2*.5?0:f2<CASE2*.75?1:2)}r0=r};
      for(;r<L.length;r++){const i=L[r],a=s0[i],b=s1[i];if(!deja||a>haut+6){pose(a);if(b>haut||!deja)haut=b;deja=true}else if(b>haut)haut=b}pose(1e8)}
    deb[TC*TC]=S.length;return{X,Y,deb,sol:Float32Array.from(S),plaf:Float32Array.from(H),dur:Uint8Array.from(D)}}
  // l'espace libre de cette colonne qui contient z..z+debout, ou -1
  espace(t,c,z){for(let i=t.deb[c];i<t.deb[c+1];i++)if(t.sol[i]<=z+1&&t.plaf[i]>=z+DEBOUT)return i;return-1}
  // du but vers le sol connu : chaque pas est vérifié dans le sens où le joueur le fera.
  // arrivee(t, i) dit si une case appartient au grand réseau ; rend la suite de points du réseau au but, ou null
  cherche(but,vu,arrivee,vers,opt={}){const G=opt.noeuds||1.5e6,T0=Date.now(),lim=opt.ms||30000,tas=[],K=[];let n=0;const push=(f,id)=>{let i=K.length;K.push(id);tas.push(f);while(i){const p=(i-1)>>1;if(tas[p]<=f)break;tas[i]=tas[p];K[i]=K[p];i=p}tas[i]=f;K[i]=id},pop=()=>{const r=K[0],f=tas.pop(),e=K.pop();if(K.length){let i=0;for(;;){let c=2*i+1;if(c>=K.length)break;if(c+1<K.length&&tas[c+1]<tas[c])c++;if(tas[c]>=f)break;tas[i]=tas[c];K[i]=K[c];i=c}tas[i]=f;K[i]=e}return r};
    const fort=!!this.opt.fort,SA=fort?HAUT2:SAUT,LO=fort?14:LOIN;const S=[],etat=t=>S[t.k]??={g:new Float32Array(t.sol.length).fill(1e18),de:new Float64Array(t.sol.length).fill(-1),m:new Uint8Array(t.sol.length),x:new Uint8Array(t.sol.length)},H=(x,y,z)=>vers?1.3*Math.hypot((x+.5)*PAS-vers[0],(y+.5)*PAS-vers[1],z-vers[2]):0;
    const cel=new Int32Array(2),met=(t,i,x,y,g,de,m)=>{const e=etat(t);if(e.x[i]||g>=e.g[i]-.5)return;e.g[i]=g;e.de[i]=de;e.m[i]=m;push(g+H(x,y,t.sol[i]),t.k*262144+i)};
    const colo=(x,y)=>{const t=this.tuile(Math.floor(x/TC),Math.floor(y/TC));cel[0]=((x%TC+TC)%TC)*TC+(y%TC+TC)%TC;return t};
    // départ : là où l'on tient debout à portée de main de l'objet, sans mur entre les deux
    if(opt.departs)for(const p of opt.departs){const x=Math.floor(p[0]/PAS),y=Math.floor(p[1]/PAS),t=colo(x,y),c=cel[0];for(let i=t.deb[c];i<t.deb[c+1];i++)if(t.dur[i]&&Math.abs(t.sol[i]-p[2])<60)met(t,i,x,y,0,-1,0)}
    else{const X=Math.floor(but[0]/PAS),Y=Math.floor(but[1]/PAS);for(let x=-5;x<=5;x++)for(let y=-5;y<=5;y++){const d=Math.hypot(x,y)*PAS;if(d>200)continue;const t=colo(X+x,Y+y),c=cel[0];for(let i=t.deb[c];i<t.deb[c+1];i++){const z=t.sol[i];if(!t.dur[i]||z<but[2]-260||z>but[2]+110)continue;const p=[(X+x+.5)*PAS,(Y+y+.5)*PAS,z+110];if(vu(p,but))met(t,i,X+x,Y+y,d*2+Math.max(0,but[2]-z-60),-1,0)}}}
    let fin=null,prox=null;while(K.length){const id=pop(),t=this.liste[Math.floor(id/262144)],i=id%262144,e=S[t.k];if(e.x[i])continue;e.x[i]=1;if(++n>G||(n&1023)===0&&Date.now()-T0>lim)break;
      // colonne de la case, par dichotomie
      let a=0,b=TC*TC;while(b-a>1){const m=(a+b)>>1;if(t.deb[m]<=i)a=m;else b=m}const x=t.tx*TC+(a/TC|0),y=t.ty*TC+a%TC,z=t.sol[i],pl=t.plaf[i],g=e.g[i];
      if(arrivee(t,i)){fin=id;break}const ferme=t.dur[i]===2,h=H(x,y,z);if(!prox||h<prox.h)prox={h,id};
      for(let q=0;q<8;q++){const dx=D8[2*q],dy=D8[2*q+1],l=q<4?1:1.414;let bord=true;
        {const u=colo(x+dx,y+dy),c=cel[0];for(let j=u.deb[c];j<u.deb[c+1];j++){if(!u.dur[j])continue;const w=u.sol[j],dz=z-w,ht=Math.max(z,w);if(dz>SA||dz<-CHUTE||pl<ht+DEBOUT||u.plaf[j]<ht+DEBOUT)continue;// on vient de w, on arrive en z
            if(q>3&&!this.coin(x,y,dx,dy,ht,colo,cel))continue;
            if(Math.abs(dz)<=MARCHE){bord=false;met(u,j,x+dx,y+dy,g+PAS*l*(1+Math.abs(dz)/80),id,0)}else if(!ferme)continue;else if(dz>0)met(u,j,x+dx,y+dy,g+PAS*l+350+dz*2,id,1);else met(u,j,x+dx,y+dy,g+PAS*l+150-dz*1.2+Math.max(0,-dz-400)*4,id,2)}}
        if(!bord||!ferme)continue;// le sol s'arrête de ce côté : peut-on y arriver d'un saut ?
        let bas=true;for(let k=2;k*l<=LO;k++){const u=colo(x+dx*k,y+dy*k),c=cel[0],D=k*l,monte=fort?LOIN2[Math.ceil(D)]:D<=3?SAUT:D<=5?170:D<=7?110:50;
          // chaque colonne survolée doit laisser passer le corps, un peu au-dessus de l'arrivée ; parti de plus haut, au-dessus du départ (on enjambe un rebord et on tombe derrière)
          if(bas){const v=colo(x+dx*(k-1),y+dy*(k-1)),cv=cel[0];bas=this.espace(v,cv,z+40)>=0}if(!bas&&pl<z+DEBOUT+80)break;
          for(let j=u.deb[c];j<u.deb[c+1];j++){if(!u.dur[j])continue;const w=u.sol[j],dz=z-w;if(dz>monte||dz<-CHUTE||!bas&&w<=z+1)continue;const m=Math.max(z,w)+40;if(pl<m+DEBOUT||u.plaf[j]<m+DEBOUT)continue;
            let ok=true;if(w>z+1)for(let r=1;r<k&&ok;r++){const v=colo(x+dx*r,y+dy*r);ok=this.espace(v,cel[0],w+40)>=0}if(!ok)continue;met(u,j,x+dx*k,y+dy*k,g+PAS*D*1.5+500+Math.max(0,dz)*2+Math.max(0,-dz-400)*4,id,dz<-MARCHE?2:1)}}}}
    for(const t of this.liste)t.att=S[t.k]?.x;this.stat={n,ms:Date.now()-T0,tuiles:this.liste.length,plein:!K.length};const lit=id=>{const P=[];while(id>=0){const t=this.liste[Math.floor(id/262144)],i=id%262144;let a=0,b=TC*TC;while(b-a>1){const m=(a+b)>>1;if(t.deb[m]<=i)a=m;else b=m}P.push({p:[(t.tx*TC+(a/TC|0)+.5)*PAS,(t.ty*TC+a%TC+.5)*PAS,t.sol[i]],m:S[t.k].m[i],t,i});id=S[t.k].de[i]}return P};
    if(fin===null){this.loin=prox&&lit(prox.id);return null}return lit(fin)}
  // marche en ligne droite de p à q : la suite des points au sol, ou null si un mur ou un vide coupe
  droit(p,q){const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy),n=Math.max(1,Math.ceil(l/20)),ux=-dy/(l||1)*28,uy=dx/(l||1)*28,L=[p];let z=p[2];const lieu=(x,y)=>{const a=Math.floor(x/PAS),b=Math.floor(y/PAS),t=this.tuile(Math.floor(a/TC),Math.floor(b/TC));return[t,((a%TC+TC)%TC)*TC+(b%TC+TC)%TC]};
    for(let k=1;k<=n;k++){const x=p[0]+dx*k/n,y=p[1]+dy*k/n,[t,c]=lieu(x,y);let m=null;for(let i=t.deb[c];i<t.deb[c+1];i++){const d=Math.abs(t.sol[i]-z);if(t.dur[i]&&d<=MARCHE&&t.plaf[i]>=z+DEBOUT&&(m===null||d<Math.abs(m-z)))m=t.sol[i]}if(m===null)return null;for(const s of[-1,1]){const[u,v]=lieu(x+s*ux,y+s*uy);if(this.espace(u,v,Math.max(z,m)+45)<0)return null}z=m;L.push([x,y,z])}return Math.abs(z-q[2])<=MARCHE?L:null}
  // le résultat de cherche() en tracé : lignes droites au sol entre les sauts. Renvoie { pts, sauts }
  trace(S){const P=[S[0].p],J=[];let i=0;while(i<S.length-1){if(S[i].m){J.push({de:S[i].p.map(Math.round),a:S[i+1].p.map(Math.round)});P.push(S[++i].p);continue}let f=i;while(f<S.length-1&&!S[f].m)f++;let b=i+1,L=null;for(let s=Math.min(f-i,64);s>1;s>>=1){const x=this.droit(S[i].p,S[i+s].p);if(x){b=i+s;L=x;break}}if(L)for(let k=8;k<L.length-4;k+=8)P.push(L[k]);P.push(S[b].p);i=b}return{pts:P.map(p=>p.map(Math.round)),sauts:J}}
  // en diagonale, le corps ne coupe pas l'angle d'un mur
  coin(x,y,dx,dy,z,colo,cel){const a=colo(x+dx,y);if(this.espace(a,cel[0],z)<0)return false;const b=colo(x,y+dy);return this.espace(b,cel[0],z)>=0}
}
const D8=[1,0,-1,0,0,1,0,-1,1,1,1,-1,-1,1,-1,-1];
