// Lit Grounded2.usmap (version 4, non compressé).
import fs from 'fs';
const T='Byte Bool Int Float Object Name Delegate Double Array Struct Str Text Interface MulticastDelegate WeakObject LazyObject AssetObject SoftObject UInt64 UInt32 UInt16 Int64 Int16 Int8 Map Set Enum FieldPath Optional Utf8Str AnsiStr'.split(' ');
export function lireUsmap(f){
  const b=fs.readFileSync(f);let p=2+1+4+1+8;const u8=()=>b[p++],u16=()=>(p+=2,b.readUInt16LE(p-2)),u32=()=>(p+=4,b.readUInt32LE(p-4)),i32=()=>(p+=4,b.readInt32LE(p-4));
  const N=[];for(let n=u32();n--;){const l=u16();N.push(b.toString('utf8',p,p+l));p+=l}
  const nm=()=>{const i=i32();return i<0?null:N[i]};
  const enums={};for(let n=u32();n--;){const k=nm(),v={};for(let m=u16();m--;){const a=Number(b.readBigInt64LE(p));p+=8;v[a]=nm()}enums[k]=v}
  const ty=()=>{const t=T[u8()];if(t==='Enum'){const i=ty();return{t,i,e:nm()}}if(t==='Struct')return{t,s:nm()};if(t==='Array'||t==='Set'||t==='Optional')return{t,i:ty()};if(t==='Map'){const k=ty();return{t,k,v:ty()}}return{t}};
  const S={};for(let n=u32();n--;){const nom=nm(),sup=nm(),nb=u16(),props=[];for(let m=u16();m--;){const i=u16(),d=u8(),x=nm(),t=ty();for(let j=0;j<d;j++)props[i+j]={nom:j?x+'#'+j:x,...t}}S[nom]={sup,nb,props}}
  return{S,enums};
}
