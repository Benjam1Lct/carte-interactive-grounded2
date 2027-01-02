// Stats de base et compétences des armes spéciales, en français : ce que le jeu range avec l'objet, ses attaques et ses effets
import{table}from'./tables.mjs';import{json,schema,c}from'./commun.mjs';import{defauts}from'./classes.mjs';import{NOMS}from'./bestiaire.mjs';
const FL=schema.enums.ESurvivalDamageTypeFlags,r2=x=>+(+x||0).toFixed(2);
export function armes(IT,cles){const SE=json('sortie/textes.json')['game/statuseffects'],AA=table('/Game/Blueprints/Attacks/AllAttacks'),EF=new Map(),out={};
  const mot=s=>s?.StringID>=0?SE[s.StringID]?.replace(/<[^>]*>/g,'').trim()||'':'';
  for(const f of c.fichiers.keys())if(/\/Table_StatusEffects[^/]*\.uasset$/.test(f)){const t=table('/Game/'+f.slice(16,-7));if(/StatusEffectData/.test(t?.r))for(const[k,v]of t.L)EF.has(k)||EF.set(k,v)}
  for(const k of cles){const v=IT.get(k);if(!v)continue;const q=v.EquippableData||{},eff=[],vus=new Set();let genre=/Staff/.test(k)?'Bâton':'';
    let A=(v.AttackComboData?.Attacks||[]).map(a=>a.RowName);if(!A.length)A=(v.AmmoAttackData||[]).map(a=>a.Attack?.RowName).filter(n=>/Display/.test(n)).slice(0,1);A=A.map(n=>AA.L.get(n)).filter(Boolean);
    const met=e=>{const n=mot(e?.DisplayData?.Name),d=mot(e?.DisplayData?.Description);if(n&&d&&e.bShowInUI&&!vus.has(n)&&!vus.has(d)){vus.add(n);vus.add(d);eff.push([n,d])}};
    for(const x of[...(q.StatusEffects||[]),...(q.HiddenStatusEffects||[])]){const e=EF.get(x.RowName);if(/^Weapon/.test(x.RowName))genre=mot(e?.DisplayData?.Name);else if(/^(Heavy|Light)?Shield/.test(x.RowName))genre='Bouclier';met(e)}
    const a={niv:v.Tier||0,g:genre,...(v.Slot==='MainHand'?{m:v.TwoHanded?2:1}:{}),sol:q.Durability||0,...(v.CritChance?{crit:r2(v.CritChance)}:{}),...(v.bCanBlock?{par:r2(1-(v.BlockDamageMultiplier||0)),pe:v.BlockStaminaCost||0}:{})};
    if(A.length){const D=n=>A.map(x=>x[n]||{}),un=L=>L.every(x=>x===L[0])?[L[0]]:L,col=w=>['DamageData','ChargedDamageData','PerfectChargedDamageData'].map(n=>un(D(n).map(x=>x[w]||0)));
      const f=defauts(AA.p.idx(A[0].DamageData.DamageType)?.paquet).DamageTypeFlags?.v||0;
      Object.assign(a,{deg:col('Damage'),et:col('HitStun'),ch:r2(A[0].ChargeTime),end:[un(A.map(x=>x.StaminaCost||0)),un(A.map(x=>x.ChargedStaminaCost||0))],t:Object.keys(FL).filter(b=>f&2**b&&NOMS[FL[b]]).map(b=>FL[b]),...(A[0].bRangedAttack?{}:{po:r2(A[0].Range/100)})})}
    for(const x of A)for(const s of x.DamageData.StatusEffects||[])met(EF.get(s.RowName));a.e=eff;out[k]=a}
  return out}
