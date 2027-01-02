"""Lit en direct les positions des joueurs dans Grounded 2, en LECTURE SEULE.
N'ouvre que le processus du jeu, avec le seul droit de lire. N'écrit et n'injecte rien."""
import ctypes as C, ctypes.wintypes as W, json, math, os, re, struct, sys, threading, time
EXE = 'Grounded2Steam-Win64-Shipping.exe'
K = C.WinDLL('kernel32', use_last_error=True); PS = C.WinDLL('psapi', use_last_error=True)
K.OpenProcess.restype = W.HANDLE; K.OpenProcess.argtypes = [W.DWORD, W.BOOL, W.DWORD]
K.ReadProcessMemory.argtypes = [W.HANDLE, C.c_void_p, C.c_void_p, C.c_size_t, C.POINTER(C.c_size_t)]
PS.EnumProcessModulesEx.argtypes = [W.HANDLE, C.c_void_p, W.DWORD, C.POINTER(W.DWORD), W.DWORD]
PS.GetModuleBaseNameW.argtypes = [W.HANDLE, C.c_void_p, W.LPWSTR, W.DWORD]
K.CreateToolhelp32Snapshot.restype = W.HANDLE; K.CreateToolhelp32Snapshot.argtypes = [W.DWORD, W.DWORD]
class Processus(C.Structure):
    _fields_ = [('dwSize', W.DWORD), ('cntUsage', W.DWORD), ('th32ProcessID', W.DWORD), ('th32DefaultHeapID', C.c_size_t), ('th32ModuleID', W.DWORD), ('cntThreads', W.DWORD), ('th32ParentProcessID', W.DWORD), ('pcPriClassBase', C.c_long), ('dwFlags', W.DWORD), ('szExeFile', C.c_wchar * 260)]
K.Process32FirstW.argtypes = K.Process32NextW.argtypes = [W.HANDLE, C.POINTER(Processus)]
O = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reperes.json')))
P, CL = O['props'], O['classes']
PERSO = {'': 'max', '_Male02': 'pete', '_Female': 'willow', '_Female02': 'hoops', '_MrBones': 'ossandra'}
AMORTI = {'FallDamageSmall': .5, 'MealTier1FallDamage': .5, 'MealTier2FallDamage': .5, 'MealTier3FallDamage': .1, 'FallDamageReduction_VeryLarge': .05, 'FallDamageImmunity': 0}
CLASSE, SUPER = 0x10, 0x40  # UObject::ClassPrivate, UStruct::SuperStruct

class Overlay:  # l'overlay Steam est-il ouvert ? Steam le dessine dans l'image du jeu : nos fenêtres, posées devant, le couvriraient. Seulement lu, dans le module que Steam charge avec le jeu
    def __init__(s, h): s.h = h; s.a = None; s.t = 0; s.n = 0
    def lire(s, a, n): b = C.create_string_buffer(n); r = C.c_size_t(); return b.raw if K.ReadProcessMemory(s.h, C.c_void_p(a), b, n, C.byref(r)) and r.value == n else b''
    def cherche(s):  # SteamOverlayIsUsingMouse dit où est l'indicateur ; code différent de celui attendu (mise à jour de Steam) : on ne sait pas
        M = (C.c_void_p * 1024)(); n = W.DWORD(); PS.EnumProcessModulesEx(s.h, M, C.sizeof(M), C.byref(n), 3); m = C.create_unicode_buffer(260); i32 = lambda b, o=0: struct.unpack_from('<i', b, o)[0]
        for b in M[:min(1024, n.value // 8)]:
            PS.GetModuleBaseNameW(s.h, C.c_void_p(b), m, 260)
            if m.value.lower() != 'gameoverlayrenderer64.dll': continue
            e = b + i32(s.lire(b + i32(s.lire(b + 60, 4)) + 24 + 112, 4)); _, k, f, t, o = struct.unpack('<5I', s.lire(e + 20, 20)); N = struct.unpack(f'<{k}I', s.lire(b + t, 4 * k))
            i = next(i for i, x in enumerate(N) if s.lire(b + x, 25) == b'SteamOverlayIsUsingMouse\0'); a = b + i32(s.lire(b + f + 4 * struct.unpack('<H', s.lire(b + o + 2 * i, 2))[0], 4)); c = s.lire(a, 16)
            if c[:7] != b'\x48\x83\xec\x28\x48\x8d\x0d' or c[11] != 0xe8: return None
            q = re.search(rb'\x80\x7b(.)\x00\x74.\x80\x7b(.)\x00\x75', s.lire(a + 16 + i32(c, 12), 80), re.S); return q and (a + 11 + i32(c, 7) + q[1][0], a + 11 + i32(c, 7) + q[2][0])
    def ouvert(s):
        if not s.a:
            if s.n > 20 or time.time() - s.t < 3: return False
            s.t = time.time(); s.n += 1
            try: s.a = s.cherche()
            except Exception: s.a = None
            if not s.a: return False
        return s.lire(s.a[0], 1) not in (b'', b'\0') and s.lire(s.a[1], 1) == b'\0'

# la variable que le jeu passe à 1 quand la défense d'un MIX.R est réussie, et le lieu qui va avec (mêmes valeurs dans sauvegarde.mjs)
MIXR = {'e9c0de21464fd5fe7b5c798c85c3ed59': 'POI_Augusta_MIXR_A', '3d22910cd44e9c8599c8ff8baf2177f7': 'POI_Augusta_MIXR_Resting', '060af075e54013d729b79d9bc0dbe115': 'POI_Augusta_MIXR_Garden'}

class Jeu:
    def __init__(s):
        s.h = None; n = W.DWORD(); e = Processus(); e.dwSize = C.sizeof(e)
        l = K.CreateToolhelp32Snapshot(2, 0); ok = K.Process32FirstW(l, C.byref(e)); pid = 0  # liste des noms de programmes : aucun autre programme n'est ouvert
        while ok and not pid:
            if e.szExeFile == EXE: pid = e.th32ProcessID
            ok = K.Process32NextW(l, C.byref(e))
        K.CloseHandle(W.HANDLE(l))
        if pid: s.h = K.OpenProcess(0x0410, False, pid)
        if not s.h: raise RuntimeError('jeu fermé')
        m = (C.c_void_p * 1)(); PS.EnumProcessModulesEx(s.h, m, 8, C.byref(n), 3); s.base = m[0]
        if not s.base: raise RuntimeError('module introuvable')
        s.gworld = None; s.blocs = 0; s.mots = {}; s.prog = {}; s.tp = 0; s.rang = {}; s.sacs = {}; s.chutes = {}
    def lire(s, a, n):
        b = C.create_string_buffer(n); r = C.c_size_t()
        if not a or a > 0x7fffffffffff or not K.ReadProcessMemory(s.h, a, b, n, C.byref(r)): return None
        return b.raw[:r.value]
    def ptr(s, a):
        b = s.lire(a, 8); return struct.unpack('<Q', b)[0] if b and len(b) == 8 else 0
    def tab(s, a):
        b = s.lire(a, 16); d, n, m = struct.unpack('<Qii', b) if b else (0, 0, 0)
        return (d, n) if 0 <= n <= m < 100000 else (0, 0)
    def est(s, o, c):  # l'objet hérite-t-il de cette classe ?
        k, cible = s.ptr(o + CLASSE), s.ptr(s.base + CL[c])
        for _ in range(40):
            if not k: return False
            if k == cible: return True
            k = s.ptr(k + SUPER)
        return False
    def noms(s):  # table des noms du jeu : le premier bloc commence par « None »
        d0 = struct.unpack_from('<I', s.lire(s.base + 0x3c, 4))[0]; pe = s.lire(s.base + d0, 0x600)
        for i in range(struct.unpack_from('<H', pe, 6)[0]):
            o = 24 + struct.unpack_from('<H', pe, 20)[0] + 40 * i
            if pe[o:o+5] != b'.data': continue
            vs, va = struct.unpack_from('<II', pe, o + 8)
            for k in range(0, vs, 65536):
                b = s.lire(s.base + va + k, min(65536, vs - k)) or b''
                for j, (q,) in enumerate(struct.iter_unpack('<Q', b[:len(b) & ~7])):
                    if 0x7ff000000000 > q > 0x100000 and not q & 0xffff:
                        e = s.lire(q, 20)
                        if e and e[2:6] == b'None' and b'Byte' in e: return s.base + va + k + 8 * j
        return -1
    def nom(s, a):  # texte d'un FName situé à l'adresse a
        b = s.lire(a, 8)
        if not b: return ''
        i, n = struct.unpack('<II', b)
        if i not in s.mots:
            s.blocs = s.blocs or s.noms()
            if s.blocs < 0: return ''
            e = s.ptr(s.blocs + 8 * (i >> 16)) + 2 * (i & 0xffff); h = s.lire(e, 2); l = struct.unpack('<H', h)[0] >> 6 if h else 0
            s.mots[i] = (s.lire(e + 2, l) or b'').decode('latin1')
        return s.mots[i] + (f'_{n-1}' if n else '')
    def betes(s, noms, pause=lambda: 0):  # créatures présentes autour du joueur : [(adresse, classe, position)], pour les classes demandées
        w = s.monde(); Q = P['World']
        if not w: return []
        if getattr(s, 'classesB', None) is None or s.videB < time.time(): s.classesB = {}; s.vuB = {}; s.videB = time.time() + 30; s.acteurs = getattr(s, 'acteurs', 0)
        if not s.acteurs:  # la liste des acteurs d'un niveau n'est pas décrite par le jeu : on la reconnaît à son contenu
            lv = s.ptr(w + Q['PersistentLevel'])
            for o in range(0x40, 0x200, 8):
                t, n = s.tab(lv + o); b = s.lire(t, 8 * min(n, 40)) if n > 20 else None
                if b and sum(1 for (x,) in struct.iter_unpack('<Q', b) if x and s.est(x, 'Actor')) > .6 * len(b) / 8: s.acteurs = o; break
            else: return []
        t, n = s.tab(w + Q['Levels']); out = []; V = s.vuB
        for (l,) in struct.iter_unpack('<Q', s.lire(t, 8 * n) or b'') if 0 < n < 5000 else ():
            a, m = s.tab(l + s.acteurs) if l else (0, 0); b = s.lire(a, 8 * m) if m else None
            for (o,) in struct.iter_unpack('<Q', b[:len(b) & ~7] if b else b''):
                if not o: continue
                if o not in V:
                    k = s.ptr(o + CLASSE)
                    if k not in s.classesB: s.classesB[k] = re.sub(r'_C$', '', s.nom(k + 0x18)) if s.est(o, 'Character') else ''
                    V[o] = s.classesB[k]
                    if len(V) % 150 == 0: pause()
                if V[o] in noms:
                    p = s.place(o)
                    if p: out.append((o, V[o], p))
            pause()
        return out
    def place(s, o):  # position d'un acteur, ou None s'il a disparu
        r = s.ptr(o + P['Actor']['RootComponent']); b = s.lire(r + P['SceneComponent']['RelativeLocation'], 24) if r else None
        p = struct.unpack('<3d', b) if b and len(b) == 24 else None
        return p if p and all(math.isfinite(v) and abs(v) < 1e6 for v in p) and any(p) else None
    def progres(s, gs, d, n):  # lieux découverts et objets clés obtenus par le groupe
        if time.time() - s.tp < 1: return s.prog
        s.tp = time.time(); pc = s.ptr(gs + P['InGameGameState']['PartyComponent']); Q = P['PartyComponent']; lieux, cles = set(), set()
        src = [pc + Q['DiscoveredPointsOfInterest']] + [s.ptr(d + 8 * i) + P['SurvivalPlayerState']['DiscoveredPointsOfInterest'] for i in range(min(n, 16))]
        for a in src:
            t, m = s.tab(a); lieux.update(filter(None, (s.nom(s.ptr(t + 8 * i) + 0x18) for i in range(min(m, 1000)))))
        t, m = s.tab(pc + Q['OwnedKeyItems']); cles.update(filter(None, (s.nom(t + 40 * i + P['DataTableRowHandle']['RowName']) for i in range(min(m, 5000)))))
        t, m = s.tab(pc + Q['AllItemKnowledge']); b = s.lire(t, 16 * m) if 0 < m < 5000 else b''  # objets déjà obtenus au moins une fois
        if b: cles.update(filter(None, (s.nom(t + 16 * i) for i in range(len(b) // 16))))
        t, m = s.tab(pc + Q['KnownCraftingRecipes']); rec = {s.nom(t + 20 * i) for i in range(m if m < 5000 else 0)} - {''}
        s.prog = {'lieux': sorted(lieux), 'cles': sorted(cles), 'recettes': sorted(rec)}
        if 'UnlockedPTSTravel' in P['SurvivalGameState']:  # tubes S.T.P. débloqués par le groupe
            t, m = s.tab(gs + P['SurvivalGameState']['UnlockedPTSTravel']); s.prog['tubes'] = sorted({n for n in (s.nom(s.ptr(t + 8 * i) + 0x18) for i in range(m if m < 100 else 0)) if n.startswith('POI_')})
        try: s.prog['quetes'] = s.quetes(gs)
        except Exception as x: s.prog['alerteq'] = str(x)
        try: s.prog['coffres'] = s.coffres(gs)
        except Exception as x: s.prog['alerte'] = str(x)
        return s.prog
    def quetes(s, gs):  # quêtes du groupe : {quête: [commencée, finie, [[étape, visible, finie, compteur]…]]}
        q = s.ptr(gs + P['SurvivalGameState']['QuestManagerComponent']); out = {}; Q, B = P['Quest'], P['Objective']
        if not q or not s.est(q, 'QuestManagerComponent'): return None
        t, m = s.tab(q + P['QuestManagerComponent']['PartyQuests'])
        for i in range(m if m < 500 else 0):
            o = s.ptr(t + 8 * i)
            if not o or not s.est(o, 'Quest'): continue
            n = s.nom(o + Q['QuestDataRowHandle'] + P['DataTableRowHandle']['RowName']); f = s.lire(o + Q['Started'], 2)
            if not n or not f: continue
            L = []; a, k = s.tab(o + Q['Objectives'])
            for j in range(k if k < 60 else 0):
                b = s.lire(s.ptr(a + 8 * j) + B['ObjectiveIndex'], 12)
                if b and len(b) == 12: x, y, z, c = struct.unpack('<iBBxxi', b); L.append([x, y & 1, y >> 1 & 1, c])  # deux drapeaux dans le même octet
            out[n] = [f[0] & 1, f[1] & 1, L]
        return out or None
    def reperes(s, gs, d, n):  # repères que les joueurs ont posés sur la carte du jeu (type 20 = PlayerWaypoint)
        c = s.ptr(gs + P['SurvivalGameState']['HUDMarkerManagerComponent']); Q = P['HUDMarkerData']; L = []
        if not c or not s.est(c, 'HUDMarkerManagerComponent'): return []
        qui = {}
        for i in range(min(n, 16)):
            ps = s.ptr(d + 8 * i); g = s.lire(ps + P['SurvivalPlayerState']['PlayerGuid'], 16); a, l = s.tab(ps + P['PlayerState']['PlayerNamePrivate'])
            if g and any(g) and 1 < l < 64: qui[g] = (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace')
        t, m = s.tab(c + P['HUDMarkerManagerComponent']['RegisteredPlayerWaypointMarkerData'] + P['HUDMarkerArray']['MarkerArray'])
        for i in range(m if m < 64 else 0):
            o = s.ptr(t + 8 * i); b = s.lire(o, 280) if o else None
            if not b or b[Q['MarkerType']] != 20 or not s.est(o, 'HUDMarkerData'): continue
            p = struct.unpack_from('<3d', b, Q['Location'])
            if not all(math.isfinite(v) and abs(v) < 1e6 for v in p) or not any(p): continue
            a, l = s.tab(o + Q['DisplayName']); x = (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace') if 1 < l < 64 else ''
            L.append({'p': [round(v) for v in p], 'n': qui.get(b[Q['RestrictedToPlayer']:Q['RestrictedToPlayer'] + 16]) or (x if x in qui.values() else '')})
        return L
    def objets(s, inv):  # contenu d'un inventaire : {objet: quantité}
        out = {}; I = P['Item']; t, m = s.tab(inv + P['InventoryComponent']['Items'])
        for i in range(m if m < 500 else 0): s.compte(out, s.ptr(t + 8 * i))
        return out
    def compte(s, out, o):
        I = P['Item']; n = s.nom(o + I['ItemDataRowHandle'] + P['DataTableRowHandle']['RowName']) if o else ''; b = s.lire(o + I['StackSize'], 4) if n and n != 'None' else None
        if b: q = struct.unpack('<i', b)[0]; out[n] = out.get(n, 0) + (q if 0 < q < 10000 else 1)
    def absolu(s, r):  # vraie place d'un composant : ce qui est posé sur une base n'a qu'une place par rapport à elle
        S = P['SceneComponent']; p = None
        for _ in range(12):
            b = s.lire(r + S['RelativeLocation'], 24) if r else None
            if not b: return None
            l = struct.unpack('<3d', b)
            if p is None: p = l
            else:
                a, y, q = [math.radians(v) for v in struct.unpack('<3d', s.lire(r + S['RelativeRotation'], 24) or bytes(24))]; e = struct.unpack('<3d', s.lire(r + S['RelativeScale3D'], 24) or struct.pack('<3d', 1, 1, 1))
                x, u, z = (v * k for v, k in zip(p, e)); ca, sa, cy, sy, cq, sq = math.cos(a), math.sin(a), math.cos(y), math.sin(y), math.cos(q), math.sin(q)
                p = (x * ca * cy + u * (sq * sa * cy - cq * sy) - z * (cq * sa * cy + sq * sy) + l[0], x * ca * sy + u * (sq * sa * sy + cq * cy) + z * (cy * sq - cq * sa * sy) + l[1], x * sa - u * sq * ca + z * cq * ca + l[2])
            r = s.ptr(r + S['AttachParent'])
            if not r: break
        return p if all(math.isfinite(v) and abs(v) < 1e6 for v in p) else None
    def coffres(s, gs):  # tous les rangements construits que le jeu connaît, avec leur nom et leur place
        t, m = s.tab(s.ptr(gs + P['SurvivalGameState']['BaseManagerComponent']) + P['BaseManagerComponent']['Buildings']); L = []; b = s.lire(t, 8 * m) if m else b''; sb = P['StorageBuilding']
        for (o,) in struct.iter_unpack('<Q', b or b''):
            k = s.ptr(o + CLASSE) if o else 0
            if not k: continue
            if k not in s.rang: s.rang[k] = s.est(o, 'StorageBuilding')
            if not s.rang[k]: continue
            inv = s.ptr(o + sb['InventoryComponent']); c = s.objets(inv) if inv else {}; v = s.absolu(s.ptr(o + P['Actor']['RootComponent']))
            a, l = s.tab(o + sb['CustomName']); n = (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace') if 1 < l < 64 else ''
            L.append({'c': re.sub(r'_C$', '', s.nom(k + 0x18)), 'n': n, 'p': [round(x) for x in v] if v else None, 'o': c})
        return L
    def champs(s, o):  # les champs d'un objet et leur place, d'après la description que le jeu en garde
        k = c = s.ptr(o + CLASSE); M = s.__dict__.setdefault('descr', {})
        if c in M: return M[c]
        R = {}
        while k:
            f = s.ptr(k + 0x50); n = 0
            while f and n < 1500:
                b = s.lire(f + 0x44, 4)
                if b: R.setdefault(s.nom(f + 0x20), struct.unpack('<i', b)[0])
                f = s.ptr(f + 0x18); n += 1
            k = s.ptr(k + SUPER)
        if R: M[c] = R
        return R
    def tombes(s, w, d, n):  # sacs à dos laissés par les joueurs morts, parmi ce que le jeu montre à ce PC (autour de lui, ou partout s'il héberge la partie)
        if time.time() - s.__dict__.get('tombeA', 0) < 2: return s.tombe
        s.betes(()); qui = {}; L = []; C = s.__dict__.setdefault('sacsC', {}); MC = s.__dict__.setdefault('mixrC', {})
        if time.time() > s.__dict__.get('sacsV', 0): s.sacsV = time.time() + 20; s.sacsO = {}; s.mixr = set()  # une place libérée par le jeu peut resservir : on revérifie de temps en temps
        O = s.sacsO
        if not getattr(s, 'acteurs', 0): return None
        for i in range(min(n, 16)):
            ps = s.ptr(d + 8 * i); g = s.lire(ps + P['SurvivalPlayerState']['PlayerGuid'], 16); a, l = s.tab(ps + P['PlayerState']['PlayerNamePrivate'])
            if g and any(g) and 1 < l < 64: qui[g] = (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace')
        t, k = s.tab(w + P['World']['Levels']); vus = set()
        for (v,) in struct.iter_unpack('<Q', s.lire(t, 8 * k) or b'') if 0 < k < 5000 else ():
            a, m = s.tab(v + s.acteurs) if v else (0, 0); b = s.lire(a, 8 * m) if m else None
            for (o,) in struct.iter_unpack('<Q', b[:len(b) & ~7] if b else b''):
                if not o or o in vus: continue
                if o not in O:
                    c = s.ptr(o + CLASSE)
                    if c not in C: q = s.nom(c + 0x18); C[c] = q.startswith('BP_Backpack'); MC[c] = q.startswith('BP_DefensePoint_MixR')
                    O[o] = C[c]
                    if MC.get(c): s.mixr.add(o)
                if not O[o] or not C.get(s.ptr(o + CLASSE)): continue
                vus.add(o); Q = s.champs(o); p = s.absolu(s.ptr(o + P['Actor']['RootComponent']))
                if not p or not any(p): continue
                g = s.lire(o + Q['OwnerPlayerGuid'], 16) if 'OwnerPlayerGuid' in Q else None; nom = qui.get(g, '')
                if not nom and 'OwnerName' in Q: a2, l = s.tab(o + Q['OwnerName']); nom = (s.lire(a2, 2 * l - 2) or b'').decode('utf-16le', 'replace') if 1 < l < 64 else ''
                inv = s.ptr(o + Q['InventoryComponent']) if 'InventoryComponent' in Q else 0
                L.append({'p': [round(x) for x in p], 'n': nom, 'o': s.objets(inv) if inv else {}})
        s.tombeA = time.time(); s.tombe = L; return L
    def sac(s, pw):  # sac et équipement d'un joueur
        S = P['SurvivalCharacter']; inv = s.ptr(pw + S['InventoryComponent'])
        if not inv or not s.est(inv, 'InventoryComponent'): return None
        out = s.objets(inv); e = s.ptr(pw + S['EquipmentComponent'])
        if e and s.est(e, 'EquipmentComponent'):
            for v in P['EquipmentComponent'].values(): s.compte(out, s.ptr(e + v))
        return out
    def chute(s, pw, ps):  # de quelle hauteur il tombe sans dégâts, sa monture, et s'il a une araignée à appeler
        S = P['SurvivalCharacter']; c = s.nom(s.ptr(pw + CLASSE) + 0x18); m = re.fullmatch(r'BP_(\w+?)_Buggy\w*_C', c); f = lambda a: struct.unpack('<f', s.lire(a, 4))[0]
        v = f(pw + S['TamedMinimumFallDamageVelocity' if m else 'MinimumFallDamageVelocity']); g = f(s.ptr(pw + S['CharMovementComponent']) + P['CharacterMovementComponent']['GravityScale']); r = {}
        if not m:  # effets qui réduisent les dégâts de chute (repas, breloque) : on accepte alors de perdre 5 points de vie au plus
            k = 1; t, n = s.tab(s.ptr(pw + S['StatusEffectComponent']) + P['StatusEffectComponent']['StatusEffects'])
            for i in range(n if n < 200 else 0): k *= AMORTI.get(s.nom(s.ptr(t + 8 * i) + P['StatusEffect']['StatusEffectRowHandle'] + P['DataTableRowHandle']['RowName']), 1)
            if k < 1: v += 5 / max(1e-3, f(pw + S['FallDamageRatio']) * k)
        else: r['monte'] = m[1]
        t, n = s.tab(ps + P['SurvivalPlayerState']['MountQuickSlots'])
        if any('OrbWeaver' in s.nom(o + P['TamedCreatureData']['PetCharacterData'] + P['DataTableRowHandle']['RowName']) for o in (s.ptr(s.ptr(t + 8 * i) + P['MountQuickSlot']['CurrentMount']) for i in range(n if n < 20 else 0)) if o): r['araignee'] = True
        if 500 < v < 1e6 and .2 < g < 5: r['chute'] = round(min(v * v / 1960 / g, 30000))
        return r
    def monde(s):
        cible = s.ptr(s.base + CL['World'])
        if s.gworld:
            w = s.ptr(s.gworld)
            if w and s.ptr(w + CLASSE) == cible: return w
        d0 = struct.unpack_from('<I', s.lire(s.base + 0x3c, 4))[0]; pe = s.lire(s.base + d0, 0x600)
        for i in range(struct.unpack_from('<H', pe, 6)[0]):
            o = 24 + struct.unpack_from('<H', pe, 20)[0] + 40 * i
            if pe[o:o+5] != b'.data': continue
            vs, va = struct.unpack_from('<II', pe, o + 8); buf = b''.join(s.lire(s.base + va + k, min(65536, vs - k)) or bytes(min(65536, vs - k)) for k in range(0, vs, 65536)); vu = {}
            for k in range(0, len(buf) - 7, 8):
                q = struct.unpack_from('<Q', buf, k)[0]
                if not (0x10000000000 > q > 0x100000 or 0x7ff000000000 > q > 0x10000000000) or q & 15: continue
                if q not in vu: vu[q] = s.ptr(q + CLASSE) == cible
                if vu[q] and s.est(s.ptr(q + P['World']['GameState']), 'GameStateBase'): s.gworld = s.base + va + k; return q
        return 0
    def repere(s, c, tourne=False):  # position, angles et taille d'un composant, en matrice 4x3
        b = s.lire(c + P['SceneComponent']['RelativeLocation'], 72)
        if not b or len(b) < 72: return None
        x, y, z, p, l, r, a, e, f = struct.unpack('<9d', b)
        if not all(math.isfinite(v) for v in (x, y, z, p, l, r, a, e, f)): return None
        sp, cp, sy, cy, sr, cr = (g(math.radians(v)) for v in (p, l, r) for g in (math.sin, math.cos))
        return [cp*cy*a, cp*sy*a, sp*a, (sr*sp*cy-cr*sy)*e, (sr*sp*sy+cr*cy)*e, -sr*cp*e, -(cr*sp*cy+sr*sy)*f, (cy*sr-cr*sp*sy)*f, cr*cp*f] + ([0, 0, 0] if tourne else [x, y, z])
    def corps(s, pw, racine):  # modèles portés par le joueur et pose de leurs os
        Q = P['SceneComponent']; m0 = s.ptr(pw + P['Character']['Mesh']); L = [m0] + [s.ptr(pw + o) for o in P['SurvivalPlayerCharacter'].values()]
        t, n = s.tab(m0 + Q['AttachChildren']); L += [s.ptr(t + 8 * i) for i in range(min(n, 40))]; vus, out = set(), []
        for c in L:
            a = s.ptr(c + P['SkinnedMeshComponent']['SkinnedAsset']) if c else 0
            if not a or s.nom(s.ptr(a + CLASSE) + 0x18) != 'SkeletalMesh': continue
            nom = s.nom(a + 0x18)
            if nom in vus or 'WebEntanglement' in nom: continue
            vus.add(nom); m, k = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], c
            for _ in range(8):
                g = s.repere(k, k == racine)
                if not g: break
                m = [sum(m[3*i+q] * g[3*q+j] for q in range(3)) + (g[9+j] if i == 3 else 0) for i in range(4) for j in range(3)]
                if k == racine: break
                k = s.ptr(k + Q['AttachParent'])
                if not k: break
            if k != racine: continue
            e = {'n': nom, 'm': [round(v, 4) for v in m]}
            for o in (1536, 1552):
                t, n = s.tab(c + o)
                b = s.lire(t, 96 * n) if 1 < n < 256 else None
                if b and len(b) == 96 * n:
                    os_ = [struct.unpack_from('<7d', b, 96 * i) for i in range(n)]
                    if all(abs(sum(v * v for v in q[:4]) - 1) < .01 and max(map(abs, q[4:])) < 1e4 for q in os_): e['os'] = [round(v, 4 if i < 4 else 2) for q in os_ for i, v in enumerate(q)]; break
            out.append(e)
        return out if out and 'os' in out[0] else []
    def bati(s, gs):  # constructions posées et finies : [classe, modèle, matrice 4x3, boîte du modèle] par morceau solide. Rendu seulement quand ça change (et chaque minute), sinon None
        if time.time() - s.__dict__.get('batiA', 0) < 5: return None
        s.batiA = time.time(); C = s.__dict__.setdefault('batiC', {}); M = s.__dict__.setdefault('batiM', {}); S = P['SceneComponent']
        t, m = s.tab(s.ptr(gs + P['SurvivalGameState']['BaseManagerComponent']) + P['BaseManagerComponent']['Buildings']); b = s.lire(t, 8 * m) if m else b''
        if not b or len(b) != 8 * m: return None  # lecture ratée : on garde ce qui est connu
        L = []; vus = set(); n0 = n1 = 0  # lectures complètes par petits paquets : le suivi des joueurs n'attend pas
        for (o,) in struct.iter_unpack('<Q', b):
            k = s.ptr(o + CLASSE) if o else 0
            if not k: continue
            F = s.champs(o); e = s.lire(o + F['BuildingState'], 1) if 'BuildingState' in F else None
            if not e or e[0] != 1: continue  # 1 : construit (ni plan, ni en cours, ni détruit)
            vus.add(o); x = C.get(o)
            if (not x or x[0] != k) and n1 >= 200: n1 += 1; continue
            if not x or x[0] != k or time.time() - x[2] > 60 and n0 < 60:  # relu de temps en temps : un morceau peut être déplacé
                n0 += x is not None; n1 += x is None or x[0] != k
                n = re.sub(r'_C$', '', s.nom(k + 0x18)); r = []; Q = [s.ptr(o + P['Actor']['RootComponent'])]; vc = set()
                while Q and len(vc) < 40:
                    c = Q.pop()
                    if not c or c in vc: continue
                    vc.add(c); G = s.champs(c); a, l = s.tab(c + S['AttachChildren']); Q += [s.ptr(a + 8 * i) for i in range(min(l, 30))]
                    me = s.ptr(c + G['StaticMesh']) if 'StaticMesh' in G else 0
                    if not me: continue
                    nm = s.nom(me + 0x18)
                    if nm not in M:
                        H = s.champs(me); v = s.lire(me + H['ExtendedBounds'], 48) if 'ExtendedBounds' in H else None; M[nm] = [round(q, 1) for q in struct.unpack('<6d', v)] if v and len(v) == 48 else None
                    g = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; q = c; ok = False
                    for _ in range(12):
                        h = s.repere(q)
                        if not h: break
                        g = [sum(g[3*i+z] * h[3*z+j] for z in range(3)) + (h[9+j] if i == 3 else 0) for i in range(4) for j in range(3)]; q = s.ptr(q + S['AttachParent'])
                        if not q: ok = True; break
                    if ok and all(abs(v) < 1e6 for v in g[9:]): r.append([n, nm, [round(v, 4) for v in g[:9]] + [round(v, 1) for v in g[9:]], M[nm]])
                x = C[o] = (k, r, time.time())
            L += x[1]
        for o in list(C):
            if o not in vus: del C[o]
        if n1 > 200: s.batiA = 0; return None  # pas encore tout lu : la suite au prochain tour
        h = hash(json.dumps(L))
        if h == s.__dict__.get('batiH') and time.time() - s.__dict__.get('batiE', 0) < 60: return None
        s.batiH = h; s.batiE = time.time(); return L
    def moi(s):  # nom du joueur de ce PC
        w = s.monde(); gi = s.ptr(w + P['World']['OwningGameInstance']) if w else 0; a, n = s.tab(gi + P['GameInstance']['LocalPlayers']) if gi else (0, 0)
        pc = s.ptr(s.ptr(a) + P['Player']['PlayerController']) if n else 0; ps = s.ptr(pc + P['Controller']['PlayerState']) if pc else 0
        if not ps or not s.ptr(ps + P['PlayerState']['PawnPrivate']): return ''
        a, l = s.tab(ps + P['PlayerState']['PlayerNamePrivate']); return (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace') if 1 < l < 64 else ''
    def defenses(s):  # MIX.R dont la défense a déjà été réussie : [lieu + '_FAIT'] (trouvés par tombes)
        L = []; MC = s.__dict__.get('mixrC', {})
        for o in s.__dict__.get('mixr', ()):
            if not MC.get(s.ptr(o + CLASSE)): continue
            x = s.ptr(o + s.champs(o)['DefensePointComponent']); Q = s.champs(x); g = s.lire(x + Q['CompletionGlobalVariable'], 16); n = s.lire(x + Q['NumberOfSuccessess'], 4); e = s.lire(x + Q['CurrentState'], 1)
            if g and n and e and g.hex() in MIXR and (0 < struct.unpack('<i', n)[0] < 10000 or e[0] in (2, 3)): L.append(MIXR[g.hex()] + '_FAIT')  # 2, 3 : réussi, puis au repos
        return L
    def etat(s):
        w = s.monde(); gs = s.ptr(w + P['World']['GameState']) if w else 0
        if not gs: return {'joueurs': [], 'info': 'pas en partie'}
        d, n = s.tab(gs + P['GameStateBase']['PlayerArray']); js = []
        for i in range(min(n, 16)):
            ps = s.ptr(d + 8 * i); pw = s.ptr(ps + P['PlayerState']['PawnPrivate'])
            a, l = s.tab(ps + P['PlayerState']['PlayerNamePrivate']); nom = (s.lire(a, 2 * l - 2) or b'').decode('utf-16le', 'replace') if 1 < l < 64 else ''
            j = {'nom': nom, 'p': None}; r = s.ptr(pw + P['Actor']['RootComponent']) if pw else 0
            if r:
                b = s.lire(r + P['SceneComponent']['RelativeLocation'], 48)
                if b: v = struct.unpack('<6d', b); j.update(p=v[:3], cap=v[4], attache=bool(s.ptr(r + P['SceneComponent']['AttachParent'])))
                if j['p']:
                    try:
                        if time.time() - s.sacs.get(pw, (0,))[0] > 1: s.sacs[pw] = (time.time(), s.sac(pw))
                        if s.sacs[pw][1]: j['sac'] = s.sacs[pw][1]
                    except Exception: pass
                    try:
                        if time.time() - s.chutes.get(ps, (0,))[0] > 1: s.chutes[ps] = (time.time(), s.chute(pw, ps))
                        j.update(s.chutes[ps][1])
                    except Exception: pass
                    try:  # niveau des cinq omni-outils
                        Z = P['SurvivalPlayerCharacter_Omni']; b = s.lire(s.ptr(pw + Z['OmniToolComponent']) + Z['Tiers'], 20); v = struct.unpack('<5i', b)
                        if all(0 <= x <= 9 for x in v): j['omni'] = v
                    except Exception: pass
                    try: j['corps'] = s.corps(pw, r)
                    except Exception: pass
                k = re.fullmatch(r'BP_SurvivalPlayerCharacter(\w*?)_C', s.nom(s.ptr(pw + CLASSE) + 0x18))
                if k and k[1] in PERSO: j['perso'] = PERSO[k[1]]
            js.append(j)
        e = {'joueurs': js, 'collectibles': [], 'moi': s.moi()}
        if s.est(gs, 'SurvivalGameState'):
            try:  # heures passées dans la partie, pour savoir quand les rochers repoussent
                c = s.ptr(gs + s.champs(gs)['CalendarComponent']); F = s.champs(c); h = struct.unpack('<d', s.lire(c + F['CurrentTime'], 8))[0] / 3600
                if 0 < h < 1e7: e['h'] = round(h, 2)
            except Exception: pass
            try: e.update(s.progres(gs, d, n))
            except Exception as x: e['alerte'] = str(x)
            try: e['reperes'] = s.reperes(gs, d, n)
            except Exception as x: e['alerter'] = str(x)
            try: e['tombes'] = s.tombes(w, d, n)
            except Exception as x: e['alertet'] = str(x)
            try: e['lieux'] = e['lieux'] + s.defenses()
            except Exception as x: e['alerted'] = str(x)
            try:
                b = s.bati(gs)
                if b is not None: e['bati'] = b
            except Exception as x: e['alerteb'] = str(x)
            d, n = s.tab(gs + P['SurvivalGameState']['TrackedCollectibles']); b = s.lire(d, 48 * n) if 0 < n < 5000 else None
            if b: e['collectibles'] = [{'t': b[48*i], 's': b[48*i+1], 'p': struct.unpack_from('<3d', b, 48*i + 24)} for i in range(n)]
        return e

if __name__ == '__main__':
    # Une ligne JSON par seconde environ, tant que le serveur de la carte écoute.
    sys.stdout.reconfigure(encoding='utf-8'); j = None
    moi = ['--moi' in sys.argv]; reveil = threading.Event()  # --moi : seulement le nom, pour le petit client ; « tout » ou « nom » sur l'entrée change d'avis en route
    def ordres():
        for l in sys.stdin: moi[0] = l.strip() != 'tout'; reveil.set()
    if moi[0]: threading.Thread(target=ordres, daemon=True).start()
    while True:
        try:
            j = j or Jeu(); e = {'joueurs': [], 'moi': j.moi()} if moi[0] else j.etat()
            if not e['joueurs'] and not e.get('moi') and not j.monde(): raise RuntimeError('monde introuvable')
        except Exception as x:
            if j and j.h: K.CloseHandle(W.HANDLE(j.h))
            j = None; e = {'joueurs': [], 'info': str(x)}
        try: print(json.dumps(e), flush=True)
        except OSError: break
        reveil.wait(0.25 if e['joueurs'] else 5); reveil.clear()
