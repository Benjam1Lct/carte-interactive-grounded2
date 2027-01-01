"""Lit le programme du jeu installé (fichier, lecture seule) et en déduit, pour SA version, comment lire ses données :
  - la description de ses types      -> essai/Grounded2.usmap
  - les adresses utiles en direct    -> carte/reperes.json
Usage : python version.py <programme du jeu>. À refaire à chaque mise à jour du jeu (la carte s'en charge toute seule)."""
import struct,sys,re,collections,json,os
d=open(sys.argv[1],'rb').read()
pe=struct.unpack_from('<I',d,0x3c)[0];ns=struct.unpack_from('<H',d,pe+6)[0];os_=struct.unpack_from('<H',d,pe+20)[0]
base=struct.unpack_from('<Q',d,pe+48)[0];S=[]
for i in range(ns):
    o=pe+24+os_+40*i;vs,va,rs,ro=struct.unpack_from('<4I',d,o+8);S.append((va,rs,ro))
def o2v(o):
    for va,rs,ro in S:
        if ro<=o<ro+rs:return base+va+o-ro
def v2o(v):
    v-=base
    for va,rs,ro in S:
        if va<=v<va+rs:return ro+v-va
def cs(v):
    o=v2o(v) if v else None
    return d[o:d.find(b'\0',o)].decode('latin1') if o else None
def ws(v):
    o=v2o(v) if v else None
    if o is None:return None
    e=o
    while d[e:e+2]!=b'\0\0' and e-o<400:e+=2
    return d[o:e].decode('utf-16le','replace')
Q=lambda o:struct.unpack_from('<Q',d,o)[0]
va,rs,ro=S[0]
pat=re.compile(rb'\x48\x83\xec\x28\x48\x8b\x05(....)\x48\x85\xc0\x75.\x48\x8d\x15(....)\x48\x8d\x0d(....)\xe8(....)',re.S)
F={};T=collections.Counter()
for m in pat.finditer(d,ro,ro+rs):
    a=o2v(m.start());r=lambda g:o2v(m.start())+(m.end(g)-m.start())+struct.unpack('<i',m.group(g))[0]
    t=r(4);F[a]=(r(2),t);T[t]+=1
u32=lambda o:struct.unpack_from('<I',d,o)[0];u16=lambda o:struct.unpack_from('<H',d,o)[0]
sys.stdout.reconfigure(encoding='utf-8',errors='replace')
ICI=os.path.dirname(os.path.abspath(__file__))
def refuse(m):print('Version du jeu non reconnue : '+m);sys.exit(2)
if len(F)<5000:refuse('tables introuvables')
# les quatre fonctions du moteur qui décrivent fonctions, structures, classes et listes : reconnues à la forme de ce qu'elles reçoivent
ID=re.compile(r'[A-Za-z_]\w{2,}$');nomv=lambda v:(lambda s:s if s and ID.match(s) else None)(cs(v) if v2o(v) else None)
par=collections.defaultdict(list)
for a,(p,t) in F.items():par[t].append(p)
def forme(ps):
    k=collections.Counter()
    for p in ps[::max(1,len(ps)//200)]:
        o=v2o(p)
        if not o:continue
        x,y=nomv(Q(o+16)),nomv(Q(o+24));k['enum' if x and x==y else 'struct' if y and not x else '']+=1
    return k
f={t:forme(ps) for t,ps in par.items() if len(ps)>=300}
gagne=lambda n:max((t for t in f if f[t][n]>.8*sum(f[t].values())),key=lambda t:len(par[t]),default=None)
KS,KE=gagne('struct'),gagne('enum');V=collections.Counter()
zone=d[S[1][2]:S[2][2]+S[2][1]];RX=re.compile(rb'(?=(.{4}\x01\x00\x00\x00)(.{4}\x01\x00\x00\x00)(.{4}\x01\x00\x00\x00))',re.S);cand=[]
for m in RX.finditer(zone):
    a=struct.unpack('<Q',m[1])[0]
    if a in F:
        n=ws(struct.unpack('<Q',m[3])[0])
        if n and re.fullmatch(r'[UAI]\w+',n):cand.append((a,n));V[F[a][1]]+=1
KC=V.most_common(1)[0][0] if V else None
if None in(KS,KE,KC) or len({KS,KE,KC})<3:refuse('types introuvables')
cname={}
for a,n in cand:
    if F[a][1]==KC and a not in cname:cname[a]=n[1:]
sname={a:cs(Q(v2o(p)+24)) for a,(p,t) in F.items() if t==KS}
ename={a:cs(Q(v2o(p)+16)) for a,(p,t) in F.items() if t==KE}
G={0:'Byte',1:'Int8',2:'Int16',3:'Int',4:'Int64',5:'UInt16',6:'UInt32',7:'UInt64',0xa:'Float',0xb:'Double',0xc:'Bool',0xd:'SoftObject',0xe:'WeakObject',0xf:'LazyObject',0x10:'SoftObject',0x11:'Object',0x12:'Object',0x13:'Interface',0x14:'Name',0x15:'Str',0x16:'Array',0x17:'Map',0x18:'Set',0x19:'Struct',0x1a:'Delegate',0x1b:'MulticastDelegate',0x1c:'MulticastDelegate',0x1d:'Text',0x1e:'Enum',0x1f:'FieldPath',0x20:'Double',0x21:'Optional',0x23:'Utf8Str',0x24:'AnsiStr'}
PT={n:i for i,n in enumerate('Byte Bool Int Float Object Name Delegate Double Array Struct Str Text Interface MulticastDelegate WeakObject LazyObject AssetObject SoftObject UInt64 UInt32 UInt16 Int64 Int16 Int8 Map Set Enum FieldPath Optional Utf8Str AnsiStr'.split())}
unk=collections.Counter();ex={};miss=collections.Counter();mf=collections.Counter()
def props(arr,n):
    if not n:return []
    o=v2o(arr);P=[v2o(Q(o+8*k)) for k in range(n)];i=n-1;out=[]
    def rd():
        nonlocal i
        p=P[i];i-=1;g=u32(p+24)&0x3f;t=G.get(g)
        if t is None: unk[g]+=1;ex.setdefault(g,[]).append(cs(Q(p)));t='Unknown'
        if t=='Struct':
            s=sname.get(Q(p+0x38));miss['struct']+=s is None;(s is None) and mf.update([(hex(Q(p+0x38)),Q(p+0x38) in F and hex(F[Q(p+0x38)][1]))]);return p,('Struct',s or 'None')
        if t=='Enum': 
            e=ename.get(Q(p+0x38));miss['enum']+=e is None;_,u=rd();return p,('Enum',u,e or 'None')
        if t=='Byte' and Q(p+0x38) in ename: return p,('Enum',('Byte',),ename[Q(p+0x38)])
        if t in('Array','Set','Optional'): _,x=rd();return p,(t,x)
        if t=='Map': _,k=rd();_,v=rd();return p,('Map',k,v)
        return p,(t,)
    while i>=0:
        p,t=rd();out.append((cs(Q(p)),u16(p+0x32),t,u16(p+0x30)))
    return out[::-1]
ST={}
for a,(p,t) in F.items():
    o=v2o(p)
    if t==KS:
        sf=Q(o+8);ST[sname[a]]=(sname.get(sf),props(Q(o+32),u16(o+40)));miss['super']+=bool(sf and sf not in sname)
    elif t==KC and a in cname:
        c=u32(o+0x38);dep=Q(v2o(Q(o+0x18))) if c&15 else 0
        ST[cname[a]]=(cname.get(dep),props(Q(o+0x28),(c>>15)&0x7ff))
EN={}
for a,(p,t) in F.items():
    if t==KE:
        o=v2o(p);e=v2o(Q(o+32));EN[ename[a]]=[(struct.unpack_from('<q',d,e+16*k+8)[0],cs(Q(e+16*k)).split('::')[-1]) for k in range(u16(o+0x2c))]

# ---- adresses utiles à la lecture en direct
G2={}
for m in pat.finditer(d,ro,ro+rs):
    a=o2v(m.start());G2[a]=a+(m.end(1)-m.start())+struct.unpack('<i',m.group(1))[0]-base
want={'World':['PersistentLevel','Levels','GameState','OwningGameInstance'],'GameStateBase':['PlayerArray'],'PlayerState':['PawnPrivate','PlayerNamePrivate'],'Actor':['RootComponent'],'SceneComponent':['AttachParent','RelativeLocation','RelativeRotation','AttachChildren','RelativeScale3D'],'SurvivalGameState':['TrackedCollectibles','UnlockedPTSTravel','BaseManagerComponent','QuestManagerComponent','HUDMarkerManagerComponent'],'InGameGameState':['PartyComponent'],'DataTableRowHandle':['DataTable','RowName'],'PartyComponent':['PartyMembers','ScienceFound','OwnedKeyItems','DiscoveredPointsOfInterest','DiscoveredColorThemes','KnownCraftingRecipes','AllItemKnowledge'],'SurvivalPlayerState':['PersonalKeyItems','DiscoveredPointsOfInterest','PlayerGuid','MountQuickSlots'],'MountQuickSlot':['CurrentMount'],'TamedCreatureData':['PetCharacterData'],'CharacterMovementComponent':['GravityScale'],'StatusEffectComponent':['StatusEffects'],'StatusEffect':['StatusEffectRowHandle'],'CollectibleData':['Type','State','Id','WorldPos'],'Character':['Mesh'],'SkinnedMeshComponent':['SkinnedAsset'],'SurvivalPlayerCharacter':['HeadArmor','ChestArmor','ArmsArmor','LegsArmor','Hair','BodySkin','HeadSkin'],'SurvivalCharacter':['EquipmentComponent','InventoryComponent','MountInventoryComponent','CharMovementComponent','StatusEffectComponent','MinimumFallDamageVelocity','FallDamageRatio','TamedMinimumFallDamageVelocity'],'EquipmentComponent':['MainHand','OffHand','Head','Chest','Arms','Legs','Glider'],'InventoryComponent':['Items'],'Item':['ItemDataRowHandle','StackSize'],'BaseManagerComponent':['Buildings'],'StorageBuilding':['InventoryComponent','CustomName'],'QuestManagerComponent':['PartyQuests'],'Quest':['QuestDataRowHandle','Objectives'],'Objective':['ObjectiveIndex','CurrentProgress'],'HUDMarkerManagerComponent':['RegisteredPlayerWaypointMarkerData','ReplicatedMarkerList'],'HUDMarkerArray':['MarkerArray'],'HUDMarkerData':['RestrictedToPlayer','Location','MarkerType','DisplayName'],'GameInstance':['LocalPlayers'],'Player':['PlayerController'],'Controller':['PlayerState','Pawn'],'PlayerController':['MyHUD','PlayerCameraManager'],'PlayerCameraManager':['DefaultFOV','ViewTarget','CameraCachePrivate'],'CameraCacheEntry':['POV'],'MinimalViewInfo':['Location','Rotation','FOV','DesiredFOV','AspectRatio']}
def pos(c,n):
    for x in ST.get(c,(None,[]))[1]:
        if x[0] in(n,n+'MeshComponent'):return x[1]
P={c:{n:pos(c,n) for n in L} for c,L in want.items()};manque=[c+'.'+n for c in P for n,v in P[c].items() if v is None]
# les drapeaux n'ont pas d'adresse dans la description : ils suivent juste la référence de quête
taille=next((u16(v2o(p)+42) for a,(p,t) in F.items() if t==KS and sname[a]=='DataTableRowHandle_NetCrc32'),0)
omni,tier=next((x[1] for x in ST.get('SurvivalPlayerCharacter',(0,[]))[1] if x[0]=='OmniToolComponent'),None),pos('OmniToolComponent','OmniToolMiningTier')
if manque or not taille or omni is None or tier is None:refuse('il manque '+(', '.join(manque[:6]) or 'des éléments'))
P['Quest']['Started']=P['Quest']['QuestDataRowHandle']+taille;P['Quest']['Completed']=P['Quest']['Started']+1
P['SurvivalPlayerCharacter_Omni']={'OmniToolComponent':omni,'Tiers':tier}
CL={}
for a,n in cname.items():
    if n in want and a in G2:CL.setdefault(n,G2[a])
sans=[c for c in ('World','Quest','QuestManagerComponent') if c not in CL]
if sans:refuse('classes '+', '.join(sans))
# ---- écriture : d'un coup, seulement si tout est bon
dest=os.path.join(ICI,'Grounded2.usmap');tmp=dest+'.neuf'
N={};L=[]
def nm(s):
    if s is None:return struct.pack('<i',-1)
    if s not in N:N[s]=len(L);L.append(s)
    return struct.pack('<i',N[s])
def ty(t):
    k=t[0]
    if k=='Unknown':return b'\xff'
    b=bytes([PT[k]])
    if k=='Enum':return b+ty(t[1])+nm(t[2])
    if k=='Struct':return b+nm(t[1])
    for x in t[1:]:b+=ty(x)
    return b
E_=struct.pack('<I',len(EN))+b''.join(nm(k)+struct.pack('<H',len(v))+b''.join(struct.pack('<q',a)+nm(b) for a,b in v) for k,v in EN.items())
B=[struct.pack('<I',len(ST))]
for k,(s,ps) in ST.items():
    i=0;q=b''
    for n,_,t,dim in ps: q+=struct.pack('<HB',i,dim)+nm(n)+ty(t);i+=dim
    B.append(nm(k)+nm(s)+struct.pack('<HH',i,len(ps))+q)
B=E_+b''.join(B);body=struct.pack('<I',len(L))+b''.join(struct.pack('<H',len(x.encode()))+x.encode() for x in L)+B
open(tmp,'wb').write(struct.pack('<HBi',0x30c4,4,0)+b'\0'+struct.pack('<II',len(body),len(body))+body)
r=os.path.join(ICI,'..','carte','reperes.json');json.dump({'props':P,'classes':CL},open(r+'.neuf','w'))
os.replace(tmp,dest);os.replace(r+'.neuf',r);print('Version du jeu reconnue :',len(ST),'types')
