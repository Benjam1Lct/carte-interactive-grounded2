// Décode les propriétés « non versionnées » d'Unreal à partir du schéma usmap.
const D3=(b,p)=>[b.readDoubleLE(p),b.readDoubleLE(p+8),b.readDoubleLE(p+16)];
const FIXES={DeprecateSlateVector2D:[8],Spline:[1,(b,p)=>{if(b[p])throw Error('courbe version '+b[p]);return 0}],Vector:[24,D3],Rotator:[24,D3],Vector_NetQuantize:[24,D3],Vector_NetQuantizeNormal:[24,D3],Vector_NetQuantize10:[24,D3],Vector_NetQuantize100:[24,D3],Quat:[32,(b,p)=>[...D3(b,p),b.readDoubleLE(p+24)]],Vector4:[32],Plane:[32],Matrix:[128],Vector2D:[16],Vector3f:[12],Vector2f:[8],Vector4f:[16],Box:[49],Box2D:[33],Color:[4,(b,p)=>[...b.subarray(p,p+4)]],LinearColor:[16],Guid:[16,(b,p)=>b.toString('hex',p,p+16)],IntPoint:[8],IntVector:[12],DateTime:[8],Timespan:[8],FrameNumber:[4],RichCurveKey:[27],SimpleCurveKey:[8],NavAgentSelector:[4],PerPlatformInt:[8],PerPlatformFloat:[8],PerPlatformBool:[8]};
const TAILLES={Bool:1,Byte:1,Int8:1,Int16:2,UInt16:2,Int:4,UInt32:4,Float:4,Object:4,Interface:4,WeakObject:4,Int64:8,UInt64:8,Double:8,LazyObject:16,Name:8};
export class Lecteur{
  constructor(schema,paquet,b,p){this.S=schema.S;this.E=schema.enums;this.paq=paquet;this.b=b;this.p=p}
  i32(){this.p+=4;return this.b.readInt32LE(this.p-4)}
  n(){const c=this.i32();if(c<0||c>(this.fin??this.b.length)-this.p)throw Error('nombre incohérent '+c);return c}
  fname(){const i=this.b.readUInt32LE(this.p),k=this.b.readUInt32LE(this.p+4);this.p+=8;const s=this.paq.noms[i];if(s===undefined)throw Error('nom invalide');return k?s+'_'+(k-1):s}
  str(){const l=this.i32();if(!l)return'';const b=this.b,p=this.p;if(Math.abs(l)>1e6)throw Error('texte incohérent');if(l<0){this.p-=2*l;return b.toString('utf16le',p,this.p-2)}this.p+=l;return b.toString('utf8',p,this.p-1)}
  texte(){this.p+=4;const h=this.b.readInt8(this.p++);if(h===-1){return this.i32()?this.str():''}if(h===0){const ns=this.str(),cle=this.str();return{ns,cle,s:this.str()}}if(h===11){return{table:this.fname(),cle:this.str()}}throw Error('texte type '+h)}
  // propres : propriétés ajoutées par les classes Blueprint, de la plus dérivée à la plus ancienne
  objet(classe,propres=[]){
    const b=this.b,fr=[];let z=0,f;do{f=b.readUInt16LE(this.p);this.p+=2;const x={s:f&127,z:f&128,n:f>>9};fr.push(x);if(x.z)z+=x.n}while(!(f&256));
    let m=this.p;if(z)this.p+=z<=8?1:z<=16?2:4*Math.ceil(z/32);
    const prop=i=>{if(i<propres.length)return propres[i];i-=propres.length;for(let c=classe;c;c=this.S[c].sup){const s=this.S[c];if(!s)throw Error('classe inconnue '+c);if(i<s.nb)return s.props[i];i-=s.nb}throw Error('indice hors schéma ('+classe+')')};
    const o={};let i=0,k=0;try{for(const x of fr){i+=x.s;for(let j=0;j<x.n;j++,i++){const nul=x.z&&(b[m+(k>>3)]>>(k&7)&1);if(x.z)k++;const q=prop(i);if(!q)throw Error('propriété manquante '+i);o[q.nom]=nul?0:this.val(q)}}}catch(e){if(!e.o||this.partiel)e.o=o;throw e}
    return o;
  }
  val(t){
    const b=this.b,p=this.p;
    switch(t.t){
      case'Bool':this.p++;return b[p]!==0;case'Byte':this.p++;return b[p];case'Int8':this.p++;return b.readInt8(p);
      case'Int':case'Object':case'Interface':case'WeakObject':return this.i32();
      case'UInt32':this.p+=4;return b.readUInt32LE(p);case'Float':this.p+=4;return b.readFloatLE(p);case'Double':this.p+=8;return b.readDoubleLE(p);
      case'Name':return this.fname();case'Str':case'Utf8Str':case'AnsiStr':return this.str();case'Text':return this.texte();
      case'Enum':{const v=this.val(t.i);return this.E[t.e]?.[v]??v}
      case'SoftObject':{const r=[this.fname(),this.fname(),this.str()];return r[0]+'.'+r[1]}
      case'Delegate':return[this.i32(),this.fname()];case'MulticastDelegate':{const r=[];for(let n=this.n();n--;)r.push([this.i32(),this.fname()]);return r}
      case'Array':{const n=this.n();if(t.i.t==='Byte'){this.p+=n;return b.subarray(p+4,p+4+n)}const r=[];for(let i=0;i<n;i++)r.push(this.val(t.i));return r}
      case'Set':{for(let n=this.n();n--;)this.val(t.i);const r=[];for(let n=this.n();n--;)r.push(this.val(t.i));return r}
      case'Map':{for(let n=this.n();n--;)this.val(t.k);const r=[];for(let n=this.n();n--;)r.push([this.val(t.k),this.val(t.v)]);return r}
      case'Optional':return b[this.p++]?this.val(t.i):null;
      case'FieldPath':{const r=[];for(let n=this.n();n--;)r.push(this.fname());this.i32();return r}
      case'Struct':{if(t.s==='SkeletalMeshSamplingLODBuiltData'||t.s==='SkeletalMeshSamplingRegionBuiltData'){const ech=()=>{for(let k=0;k<2;k++){const n=this.n();this.p+=4*n}this.p+=4};if(/Region/.test(t.s))for(let k=0;k<2;k++){const n=this.n();this.p+=4*n}ech();if(/Region/.test(t.s)){const n=this.n();this.p+=4*n}return{}}const f=FIXES[t.s];if(f){this.p+=f[0];return f[1]?f[1](b,p):b.toString('hex',p,p+f[0])}
        if(t.s==='GameplayTagContainer'){const r=[];for(let n=this.n();n--;)r.push(this.fname());return r}
        if(t.s==='SoftObjectPath'||t.s==='SoftClassPath')return this.val({t:'SoftObject'});
        if(!this.S[t.s]&&t.sp&&this.structBP){const q=this.structBP(t.sp);if(q)return this.objet(null,q)}
        return this.objet(t.s)}
    }
    const s=TAILLES[t.t];if(!s)throw Error('type non géré '+t.t);this.p+=s;return s===8?b.readBigInt64LE(p):b.readIntLE(p,Math.min(s,6));
  }
}
