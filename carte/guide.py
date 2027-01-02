"""Dessine l'itinéraire par-dessus Grounded 2, dans une fenêtre transparente qui ne reçoit ni la souris ni le clavier.
Le jeu est seulement LU (position de la caméra). Rien n'est écrit, injecté ni envoyé dans le jeu.
Repères sans chemin, autant qu'on veut : {"poses":[{"b":[x,y,z],"nom":"..."}],"coul":n}. Arrêt du chemin seul : {"stop":1}.
Entrée (une ligne JSON par ordre) : {"pts":[[x,y,z],...],"but":[x,y,z],"nom":"...","betes":[créatures à suivre]}. Fin de l'entrée = arrêt.
Sortie : {"recalcul":[x,y,z]} quand le joueur s'écarte du chemin, {"fini":1} quand il est arrivé puis reparti."""
import base64, collections, ctypes as C, ctypes.wintypes as W, json, math, os, struct, sys, threading, time, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import direct as D
U = C.WinDLL('user32', use_last_error=True); G = C.WinDLL('gdi32'); GP = C.WinDLL('gdiplus'); DW = C.WinDLL('dwmapi'); KN = C.WinDLL('kernel32')
try: U.SetProcessDpiAwarenessContext(C.c_void_p(-4))
except Exception: pass
F, V, I = C.c_float, C.c_void_p, C.c_int
class PF(C.Structure): _fields_ = [('x', F), ('y', F)]
class RF(C.Structure): _fields_ = [('x', F), ('y', F), ('w', F), ('h', F)]
class BF(C.Structure): _fields_ = [('op', C.c_ubyte), ('fl', C.c_ubyte), ('a', C.c_ubyte), ('fmt', C.c_ubyte)]
class SZ(C.Structure): _fields_ = [('w', I), ('h', I)]
class GSI(C.Structure): _fields_ = [('v', C.c_uint32), ('cb', V), ('a', I), ('b', I)]
class CI(C.Structure): _fields_ = [('cb', W.DWORD), ('flags', W.DWORD), ('h', W.HANDLE), ('p', W.POINT)]
class MSG(C.Structure): _fields_ = [('h', W.HWND), ('m', W.UINT), ('w', C.c_size_t), ('l', C.c_ssize_t), ('t', W.DWORD), ('p', W.POINT)]
def sig(f, r, *a): f.restype = r; f.argtypes = list(a); return f
sig(U.CreateWindowExW, W.HWND, W.DWORD, W.LPCWSTR, W.LPCWSTR, W.DWORD, I, I, I, I, W.HWND, V, V, V); sig(U.GetForegroundWindow, W.HWND); sig(U.ShowWindow, W.BOOL, W.HWND, I)
sig(U.SetWindowPos, W.BOOL, W.HWND, V, I, I, I, I, W.UINT); sig(U.GetClientRect, W.BOOL, W.HWND, C.POINTER(W.RECT)); sig(U.ClientToScreen, W.BOOL, W.HWND, C.POINTER(W.POINT))
sig(U.UpdateLayeredWindow, W.BOOL, W.HWND, V, C.POINTER(W.POINT), C.POINTER(SZ), V, C.POINTER(W.POINT), W.DWORD, C.POINTER(BF), W.DWORD)
sig(U.PeekMessageW, W.BOOL, C.POINTER(MSG), V, W.UINT, W.UINT, W.UINT); sig(U.DispatchMessageW, C.c_ssize_t, C.POINTER(MSG)); sig(U.GetDC, V, W.HWND); sig(U.GetWindowThreadProcessId, W.DWORD, W.HWND, C.POINTER(W.DWORD))
sig(G.CreateCompatibleDC, V, V); sig(G.SelectObject, V, V, V); sig(G.CreateDIBSection, V, V, V, W.UINT, C.POINTER(V), V, W.DWORD); sig(G.DeleteObject, W.BOOL, V); sig(G.DeleteDC, W.BOOL, V)
class ULI(C.Structure): _fields_ = [('cb', W.DWORD), ('dc', V), ('pd', V), ('sz', V), ('src', V), ('ps', V), ('cle', W.DWORD), ('bf', V), ('fl', W.DWORD), ('sale', V)]
sig(U.UpdateLayeredWindowIndirect, W.BOOL, W.HWND, C.POINTER(ULI))
P = D.P; PRES = 30.0; PORTEE = 7000.0; PAS = 25.0; LARGE = 27.0  # LARGE : demi-largeur du ruban ; unités du jeu : 100 = 1 m

class Dessin:  # image transparente + tracés lissés ; retient la zone touchée pour n'effacer et n'envoyer qu'elle
    def __init__(s, w, h):
        s.w, s.h = w, h; s.dc = G.CreateCompatibleDC(None); bi = struct.pack('<IiiHHIIiiII', 40, w, -h, 1, 32, 0, 0, 0, 0, 0, 0); s.bits = V()
        s.bm = G.CreateDIBSection(s.dc, bi, 0, C.byref(s.bits), None, 0); s.vieux = G.SelectObject(s.dc, s.bm)
        s.icones = {}; b, g = V(), V(); GP.GdipCreateBitmapFromScan0(w, h, 4 * w, 0xE200B, s.bits, C.byref(b)); GP.GdipGetImageGraphicsContext(b, C.byref(g)); s.b, s.g = b, g; GP.GdipSetSmoothingMode(g, 4)
        s.stylos, s.pinceaux, s.mots = {}, {}, {}; s.z = [w, h, 0, 0]; s.av = [0, 0, w, h]; s.f = [police(n) for n in ('titre.ttf', 'texte.ttf')]
    def touche(s, x0, y0, x1, y1):
        z = s.z; z[0] = min(z[0], x0); z[1] = min(z[1], y0); z[2] = max(z[2], x1); z[3] = max(z[3], y1)
    def vide(s):  # efface ce que l'image d'avant avait dessiné
        s.av = [int(max(0, min(s.w, s.z[0] - 2))), int(max(0, min(s.h, s.z[1] - 2))), int(max(0, min(s.w, s.z[2] + 3))), int(max(0, min(s.h, s.z[3] + 3)))]; s.z = [s.w, s.h, 0, 0]
        x, y, X, Y = s.av
        if Y > y and X > x: GP.GdipSetClipRectI(s.g, x, y, X - x, Y - y, 0); GP.GdipGraphicsClear(s.g, C.c_uint32(0)); GP.GdipResetClip(s.g)
    def sale(s):  # ce qui a changé depuis l'image d'avant
        a, z = s.av, s.z; return W.RECT(max(0, min(a[0], int(z[0]) - 2)), max(0, min(a[1], int(z[1]) - 2)), min(s.w, max(a[2], int(z[2]) + 3)), min(s.h, max(a[3], int(z[3]) + 3)))
    def stylo(s, c, l, b=2):
        k = (c, round(l * 4), b); p = s.stylos.get(k)
        if not p:
            if len(s.stylos) > 900: [GP.GdipDeletePen(x) for x in s.stylos.values()]; s.stylos.clear()
            p = V(); GP.GdipCreatePen1(C.c_uint32(c), F(max(.5, k[1] / 4)), 2, C.byref(p)); GP.GdipSetPenLineCap197819(p, b, b, b); GP.GdipSetPenLineJoin(p, 2); s.stylos[k] = p
        return p
    def pinceau(s, c):
        p = s.pinceaux.get(c)
        if not p: p = V(); GP.GdipCreateSolidFill(C.c_uint32(c), C.byref(p)); s.pinceaux[c] = p
        return p
    def zone(s, L, m=0): X = [q[0] for q in L]; Y = [q[1] for q in L]; s.touche(min(X) - m, min(Y) - m, max(X) + m, max(Y) + m)
    def ligne(s, L, c, l, b=2):
        if len(L) > 1: s.zone(L, l); GP.GdipDrawLines(s.g, s.stylo(c, l, b), (PF * len(L))(*[PF(*q) for q in L]), len(L))
    def plein(s, L, c): s.zone(L); GP.GdipFillPolygon(s.g, s.pinceau(c), (PF * len(L))(*[PF(*q) for q in L]), len(L), 0)
    def bande(s, A, c): GP.GdipFillPolygon(s.g, s.pinceau(c), A, len(A), 0)  # points déjà prêts
    def lisse(s, oui): GP.GdipSetSmoothingMode(s.g, 4 if oui else 3)
    def arc(s, x, y, r, a, n, c, l): s.touche(x - r - l, y - r - l, x + r + l, y + r + l); GP.GdipDrawArc(s.g, s.stylo(c, l), F(x - r), F(y - r), F(2 * r), F(2 * r), F(a), F(n))
    def mot(s, t, h, k=0):  # contour d'un texte, gardé d'une image à l'autre
        c = (t, round(h * 2), k); m = s.mots.get(c)
        if not m:
            if len(s.mots) > 80: [GP.GdipDeletePath(x[0]) for x in s.mots.values()]; s.mots.clear()
            ch, r = V(), RF(); f, st = s.f[k]; GP.GdipCreatePath(0, C.byref(ch)); GP.GdipAddPathString(ch, C.c_wchar_p(t), -1, f, st, F(h), C.byref(RF(0, 0, 0, 0)), None); GP.GdipGetPathWorldBounds(ch, C.byref(r), None, None); m = s.mots[c] = (ch, r.x, r.w)
        return m
    def texte(s, t, x, y, h, c, k=0, ombre=True):  # centré en x
        ch, x0, w = s.mot(t, h, k); GP.GdipTranslateWorldTransform(s.g, F(x - x0 - w / 2), F(y), 0)
        if ombre: GP.GdipDrawPath(s.g, s.stylo((c >> 24) * 235 // 255 << 24 | 0x000000, h * .24), ch)
        GP.GdipFillPath(s.g, s.pinceau(c), ch); GP.GdipResetWorldTransform(s.g); s.touche(x - w / 2 - h * .3, y - h * .2, x + w / 2 + h * .3, y + h * 1.6)
    def icone(s, k, x, y, r, op):  # une icône de 64 points, centrée, r : demi-côté
        m = s.icones.get(k)
        if not m:
            if len(s.icones) > 80: [GP.GdipDisposeImage(i[0]) for i in s.icones.values()]; s.icones.clear()
            z = C.create_string_buffer(k, len(k)); i = V(); GP.GdipCreateBitmapFromScan0(64, 64, 256, 0xE200B, z, C.byref(i)); m = s.icones[k] = (i, z)
        at = None
        if op < .99: at = V(); GP.GdipCreateImageAttributes(C.byref(at)); M = (F * 25)(*[1 if a % 6 == 0 else 0 for a in range(25)]); M[18] = op; GP.GdipSetImageAttributesColorMatrix(at, 0, 1, M, None, 0)
        GP.GdipSetInterpolationMode(s.g, 7); GP.GdipDrawImageRectRect(s.g, m[0], F(x - r), F(y - r), F(2 * r), F(2 * r), F(0), F(0), F(64), F(64), 2, at, None, None); s.touche(x - r, y - r, x + r, y + r)
        if at: GP.GdipDisposeImageAttributes(at)
    def ferme(s):
        for x in s.icones.values(): GP.GdipDisposeImage(x[0])
        for x in s.mots.values(): GP.GdipDeletePath(x[0])
        for x in s.stylos.values(): GP.GdipDeletePen(x)
        for x in s.pinceaux.values(): GP.GdipDeleteBrush(x)
        GP.GdipDeleteGraphics(s.g); GP.GdipDisposeImage(s.b); G.SelectObject(s.dc, s.vieux); G.DeleteObject(s.bm); G.DeleteDC(s.dc)
POL = {}
def police(n):  # les polices du jeu si la carte est installée sur ce PC, sinon une police de Windows
    if n in POL: return POL[n]
    co, f, k = V(), V(), I(); GP.GdipNewPrivateFontCollection(C.byref(co))
    if not GP.GdipPrivateAddFontFile(co, C.c_wchar_p(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web', 'jeu', n))) and not GP.GdipGetFontCollectionFamilyList(co, 1, C.byref(f), C.byref(k)) and k.value:
        for st in (0, 1, 2):
            o = I(); GP.GdipIsStyleAvailable(f, st, C.byref(o))
            if o.value: POL[n] = (f, st); return POL[n]
    for x in ('Segoe UI Semibold', 'Segoe UI', 'Arial'):
        if not GP.GdipCreateFontFamilyFromName(C.c_wchar_p(x), None, C.byref(f)): break
    POL[n] = (f, 0); return POL[n]

class Camera:
    def __init__(s): s.j = D.Jeu(); s.pid = KN.GetProcessId(W.HANDLE(s.j.h)); s.o = s.pc = 0; s.t = 0; s.hist = collections.deque(maxlen=90); s.vif = None; s.actif = False; s.tv = 0; s.h = None; s.dec = collections.deque(maxlen=90); s.cal = None; s.ret = None; s.ov = D.Overlay(s.j.h)
    def cherche(s):
        j = s.j; w = j.monde(); s.o = 0; s.t = time.perf_counter()
        gi = j.ptr(w + P['World']['OwningGameInstance']) if w else 0; a, n = j.tab(gi + P['GameInstance']['LocalPlayers']) if gi else (0, 0)
        lp = j.ptr(a) if n else 0; pc = j.ptr(lp + P['Player']['PlayerController']) if lp else 0; cm = j.ptr(pc + P['PlayerController']['PlayerCameraManager']) if pc else 0
        if cm and j.est(cm, 'PlayerCameraManager'): s.o = cm + P['PlayerCameraManager']['CameraCachePrivate'] + P['CameraCacheEntry']['POV']; s.pc = pc
    def corps(s):  # position du personnage de ce PC
        j = s.j; p = j.ptr(s.pc + P['Controller']['Pawn']); r = j.ptr(p + P['Actor']['RootComponent']) if p else 0; b = j.lire(r + P['SceneComponent']['RelativeLocation'], 24) if r else None
        v = struct.unpack('<3d', b) if b else None; return v if v and all(map(math.isfinite, v)) and any(v) else None
    def lit(s):
        if not s.o or time.perf_counter() - s.t > 2: s.cherche()
        a = P['CameraCacheEntry']['POV']; b = s.j.lire(s.o - a, a + 52) if s.o else None  # devant la caméra, le jeu range l'heure de l'image où il l'a calculée
        if not b: s.o = 0; return None
        s.h = struct.unpack_from('<f', b)[0]; v = struct.unpack_from('<6df', b, a); return v if all(map(math.isfinite, v)) and 5 < v[6] < 170 and any(v[:3]) else None
    def vue(s): v = s.lit(); return v and v[:6] + (reel(v[6]),)
    def note(s, t, h, v):  # l'heure du relevé flotte de quelques millièmes de seconde, et le tracé tremblait d'autant ; celle du jeu est exacte : on ne garde du relevé que l'écart entre les deux horloges
        H = s.hist
        if not (h and math.isfinite(h) and h > 0):  # heure du jeu illisible : celle du relevé
            if not H or H[-1][1] != v: H.append((t, v))
            return
        if s.dec and h == s.hj: return  # même image
        if s.dec and (not 0 < h - s.hj < .5 or abs(t - h - s.cal) > .06): s.dec.clear(); H.clear()  # pause, sommeil, autre monde
        s.hj = h; s.dec.append(t - h); m = sorted(s.dec)[len(s.dec) // 2]; s.cal = m if len(s.dec) < 30 else s.cal + (m - s.cal) * .05; H.append((h + s.cal, v))
    def suit(s):  # garde les dernières positions de la caméra, avec leur heure
        av = False
        while True:
            try: v = s.lit()
            except Exception: v = None
            t = time.perf_counter(); ac = s.actif
            if ac and not av: s.dec.clear()  # au repos, les relevés sont trop espacés pour régler l'horloge
            av = ac
            if v is None: s.hist.clear(); s.dec.clear()
            else: s.note(t, s.h, v)
            s.vif = v; time.sleep(.002 if ac else .05)
    def affichee(s):  # la caméra telle que l'image du jeu la montre au moment où notre dessin arrivera à l'écran
        if s.vif is None: return None
        H = list(s.hist)
        if not H: return None
        L = sorted(b[0] - a[0] for a, b in zip(H, H[1:]) if b[0] - a[0] < .1); pas = L[len(L) // 2] if len(L) > 6 else .017; r = min(.075, max(.02, RETARD * pas)); s.ret = r if s.ret is None or abs(r - s.ret) > .02 else s.ret + (r - s.ret) * .03  # le retard change en douceur : un saut se verrait
        t = s.tv = time.perf_counter() + AVANCE[0] - s.ret; i = len(H) - 1
        while i > 0 and H[i][0] > t: i -= 1
        a = H[i]; b = H[i + 1] if i + 1 < len(H) else a
        if b is a or t <= a[0] or b[0] - a[0] > .15 or math.dist(a[1][:3], b[1][:3]) > 600: v = a[1] if t >= a[0] or i else H[0][1]
        else:
            f = min(1, (t - a[0]) / (b[0] - a[0])); v = tuple(x + ((y - x + 180) % 360 - 180 if 3 <= k < 6 else y - x) * f for k, (x, y) in enumerate(zip(a[1], b[1])))
        return v[:6] + (reel(v[6]),)
# Le champ de vision choisi dans les options n'est pas dans la caméra (qui dit toujours 90) : il est dans les réglages du jeu.
INI = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Augusta', 'Saved', 'Config', 'Windows', 'GameUserSettings.ini'); CHOIX = [90.0, 0, 0]
def reel(fov):
    t = time.time()
    if t - CHOIX[1] > 3:
        CHOIX[1] = t
        try:
            m = os.path.getmtime(INI)
            if m != CHOIX[2]:
                CHOIX[2] = m
                for l in open(INI, encoding='utf-8', errors='replace'):
                    if l.startswith('CustomFieldOfView='): x = float(l.split('=')[1]); CHOIX[0] = x if 50 <= x <= 150 else 90.0
        except Exception: pass
    return min(160, fov * CHOIX[0] / 90)
# Mesuré sur l'image : le jeu montre la caméra environ 3 de ses images (58 ms relevés) après l'avoir calculée (génération d'images) ; notre dessin arrive environ 2 ms après avoir été calculé et envoyé, durée suivie en continu.
RETARD, AVANCE = 3.0, [.012]

def projeter(v, w, h):  # renvoie f(point) -> (x, y, profondeur)
    X, Y, Z, pi, ya, ro, fov = v; p, y, r = (math.radians(a) for a in (pi, ya, ro)); cp, sp, cy, sy, cr, sr = math.cos(p), math.sin(p), math.cos(y), math.sin(y), math.cos(r), math.sin(r)
    f = (cp * cy, cp * sy, sp); d = (sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp); u = (-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp); k = (w / 2 if CONTRAINTE == 'x' else h / 2 * 16 / 9) / math.tan(math.radians(fov) / 2)
    def q(a, b, c):
        a -= X; b -= Y; c -= Z; z = a * f[0] + b * f[1] + c * f[2]; n = z if z > 1 or z < -1 else 1
        return w / 2 + k * (a * d[0] + b * d[1] + c * d[2]) / n, h / 2 - k * (a * u[0] + b * u[1] + c * u[2]) / n, z
    return q
CONTRAINTE = 'y'  # le jeu garde la hauteur de champ (AspectRatio_MaintainYFOV lu dans LocalPlayer)

def adoucir(L):  # arrondit les virages : 25 cm d'écart au plus, moins que la marge laissée le long des murs ; la hauteur bouge de 10 cm au plus
    n = len(L); O = [list(k) for k in zip(*L)] if n else []
    if n < 5: return L
    for c in range(3):
        A = O[c]
        for _ in range(3):
            Q = [0.0]
            for x in A: Q.append(Q[-1] + x)
            A = [(Q[i + r + 1] - Q[i - r]) / (2 * r + 1) for i in range(n) for r in (min(4, i, n - 1 - i),)]
        O[c] = A
    R = []
    for p, x, y, z in zip(L, *O):
        a, b = x - p[0], y - p[1]; d = math.hypot(a, b); k = min(1, 25 / d) if d else 1; R.append((p[0] + a * k, p[1] + b * k, p[2] + max(-10, min(10, z - p[2]))))
    return R
class Chemin:
    def __init__(s, o):
        s.ico = image(o['ico']) if o.get('ico') else None; s.lot = [(q, str(m or '')) for q, m in (o.get('lot') or [])[:150]]; s.id = o.get('id'); s.but = tuple(o['but']); s.ailleurs = o.get('ailleurs'); s.nom = str(o.get('nom', ''))[:60]; s.betes = set(o.get('betes') or []); s.coupe = bool(o.get('coupe')); s.etape = o.get('etape') and tuple(o['etape']); s.coul = o['coul'] & 0xFFFFFF if isinstance(o.get('coul'), int) else BLEU; s.vise = s.but; s.vif = False; B = [tuple(p) for p in o['pts']]; L = []; eau = {i for a, b in (o.get('nages') or [])[:50] for i in range(int(a) + 1, min(int(b), len(B)) + 1)}; s.E = []  # E : à la nage
        for i, b in enumerate(B):  # un point tous les 25 cm
            if i: a = B[i - 1]; l = math.dist(a, b); n = max(1, math.ceil(l / PAS)) if l > .1 else 0; L.extend(tuple(a[c] + (b[c] - a[c]) * k / n for c in range(3)) for k in range(1, n + 1))
            else: L.append(b)
            s.E += [i in eau or i == 0 and 1 in eau] * (len(L) - len(s.E))
        s.L = L = adoucir(L); n = len(L); s.S = [0.0] * n; s.N = []; s.T = []
        for i in range(1, n): s.S[i] = s.S[i - 1] + math.dist(L[i - 1], L[i])
        for i in range(n):
            a, b = L[max(0, i - 3)], L[min(n - 1, i + 3)]; x, y, z = (b[k] - a[k] for k in range(3)); l = math.hypot(x, y); s.N.append((-y / l, x / l) if l > 1 else (s.N[-1] if s.N else (0, 1))); s.T.append((s.N[-1][1], -s.N[-1][0], max(-1.5, min(1.5, z / l)) if l > 1 else 0))
        s.sauts = []; s.J = [False] * n; k = 0; s.mots = {tuple(a): str(m)[:80] for a, m in (o.get('mots') or [])[:60]}; s.vz = 0.0; s.zt = None  # mots : les grandes descentes, avec quoi les faire
        for a, b in (o.get('sauts') or [])[:400] if n else []:  # retrouve chaque saut sur le chemin, dans l'ordre
            i = min(range(k, n), key=lambda x: math.dist(L[x], a)); j = min(range(i, min(n, i + (900 if tuple(a) in s.mots else 60))), key=lambda x: math.dist(L[x], b))
            if math.dist(L[i], a) < 80 and math.dist(L[j], b) < 80:
                s.sauts.append((tuple(a), tuple(b), i)); k = j
                for x in range(i + 1, j): s.J[x] = True
        s.haut = o['haut'] / 100 if isinstance(o.get('haut'), (int, float)) else 0; s.G = []; k = 0
        for a, b in (o.get('grimpes') or [])[:60] if n else []:  # passages à grimper ou à descendre : où ils commencent sur le chemin
            i = min(range(k, n), key=lambda x: math.dist(L[x], a)); dz = (b[2] - a[2]) / 100; k = i
            s.G.append((i, tuple(a), 'Franchis le vide' if abs(dz) < 3 else f'Monte de {dz:.0f} m' if dz > 0 else f'Descends de {-dz:.0f} m'))
        for p, m in (o.get('barr') or [])[:30] if n else []:  # barrières à détruire en route
            s.G.append((min(range(n), key=lambda x: math.dist(L[x], p)), tuple(p), str(m)[:80]))
        s.avis = [(str(m)[:90], int(a)) for m, a in (o.get('avis') or [])[:3]]
        s.dans = [str(x)[:80] for x in (o.get('dans') or [])[:2]]
        s.i = 0; s.s = s.sa = 0.0; s.ecart = 0; s.tol = 0; s.tg = s.ta = 0; s.ne = time.perf_counter(); s.de = tuple(o['de']) if isinstance(o.get('de'), list) and len(o['de']) == 3 else None  # d'où le calcul est parti
    def avance(s, p, t):  # où en est le joueur sur le chemin, au centimètre et sans à-coups
        L = s.L; n = len(L)
        if not n: return
        d2 = lambda i: (L[i][0] - p[0]) ** 2 + (L[i][1] - p[1]) ** 2 + (L[i][2] - p[2]) ** 2
        k = min(range(max(0, s.i - 60), min(n, s.i + 200)), key=d2)
        if d2(k) > 250000 and t - s.tg > .7:  # loin du tracé : il a peut-être été rejoint ailleurs
            s.tg = t; g = min(range(0, n, 6), key=d2)
            if d2(g) < d2(k) * .5: k = min(range(max(0, g - 6), min(n, g + 7)), key=d2)
        s.i = k; s.ecart = math.sqrt(d2(k)); s.s = s.S[k]
        if s.zt and t > s.zt[0]: s.vz += ((p[2] - s.zt[1]) / (t - s.zt[0]) - s.vz) * min(1, (t - s.zt[0]) * 6)
        s.zt = (t, p[2])
        for a in (k - 1, k):
            if 0 <= a < n - 1:
                u = [L[a + 1][c] - L[a][c] for c in range(3)]; l = sum(x * x for x in u); f = sum((p[c] - L[a][c]) * u[c] for c in range(3)) / l if l > 1e-6 else 0
                if 0 < f < 1: s.s = s.S[a] + f * (s.S[a + 1] - s.S[a]); break
        s.sa = s.s if abs(s.s - s.sa) > 400 or not s.ta else s.sa + (s.s - s.sa) * (1 - math.exp(-(t - s.ta) * 14)); s.ta = t
        if not s.tol: s.tol = max(600, (min(math.dist(s.de, x) for x in L[::4]) if s.de else s.ecart) + 400)  # s'il a seulement bougé pendant le calcul, on recalcule ; un départ déjà écarté (pas de sol connu sous le joueur) ne relance pas le calcul sans fin
        elif s.ecart < 200: s.tol = 600
    def reste(s, p):  # ce qu'il reste à marcher ; à vol d'oiseau tout près ou sans chemin complet
        m = math.dist(p, s.but); return m if m < 1200 or not s.L or s.coupe else max(m, s.S[-1] - s.s + math.dist(s.L[-1], s.but))

class Bete:  # retrouve la créature vivante la plus proche et la suit ; son point sur la carte n'est que l'endroit où elle apparaît
    def __init__(s): s.noms = None; s.lieu = None; s.moi = None; s.o = 0; s.k = 0; s.pos = None; s.vide = 0; s.absent = False; s.prise = False; s.H = collections.deque(maxlen=40)
    def ordre(s, c):
        if c.betes != (s.noms or set()): s.noms = c.betes or None; s.o = 0; s.pos = None; s.H.clear()
        if c.but != s.lieu and not s.o: s.lieu = c.but; s.vide = 0; s.absent = False
    def a(s, t):  # sa position à l'instant de l'image montrée : le cadre reste collé à elle quand elle court
        H = list(s.H); p = s.pos
        if not p or not H: return p
        for (t0, a), (t1, b) in zip(reversed(H[:-1]), reversed(H[1:])):
            if t0 <= t:
                if math.dist(a, b) > 400: return b
                f = max(0, min(1, (t - t0) / max(1e-6, t1 - t0))); return tuple(x + (y - x) * f for x, y in zip(a, b))
        return H[0][1]
    def suit(s):
        j = None
        while True:
            N, m = s.noms, s.moi
            if not N or not m: time.sleep(.2); continue
            try:
                j = j or D.Jeu()
                if s.o:
                    p = j.place(s.o) if j.ptr(s.o + D.CLASSE) == s.k else None
                    if p and math.dist(p, m) < 25000: s.pos = p; s.H.append((time.perf_counter(), p)); time.sleep(.008 if math.dist(p, m) < 6000 else .03); continue
                    if s.pos and math.dist(s.pos, m) < 1500: s.prise = True  # disparue à côté du joueur : c'est fait
                    s.o = 0; s.pos = None; s.H.clear()
                L = j.betes(N, lambda: time.sleep(.001))
                if L and s.noms == N: o, _, p = min(L, key=lambda x: math.dist(x[2], m)); s.k = j.ptr(o + D.CLASSE); s.pos = p; s.o = o; s.vide = 0; continue
                s.vide += 1
                if s.vide > 3 and s.lieu and math.dist(s.lieu, m) < 6000: s.absent = True
                time.sleep(1.2)
            except Exception: j = None; s.o = 0; s.pos = None; time.sleep(2)

BLEU, NOIR, FOND = 0x86FEFF, 0x0B0F0B, 0x1E251E  # couleur du joueur si le personnage est inconnu ; contour et fond des repères du jeu
def teinte(a, c): return max(0, min(255, int(a / 6) * 6)) << 24 | c  # par paliers, pour réutiliser les pinceaux
def doux(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def ruban(d, c, q, t, op, vue=None):  # la piste posée au sol : un trait plat cerné de noir, à la couleur du joueur, où avancent des chevrons
    n = len(c.L); S, L, N, T = c.S, c.L, c.N, c.T; s0 = c.sa; e = d.h / 1200
    if n < 2 or op <= 0: return
    rev = (t - c.ne) * 7000 if c.neuf else 1e9; fin = S[-1]
    def force(s): x = s - s0; return op * doux((x - 90) / 200) * (1 - max(0, x) / PORTEE) ** 1.2 * doux((rev - x) / 500)
    def cote(i):  # le côté du ruban : à plat au sol ; à la nage il fait face à la caméra, sinon on le verrait par la tranche
        if not c.E[i] or not vue: return (*N[i], 0)
        a, b, p = L[max(0, i - 3)], L[min(n - 1, i + 3)], L[i]; x, y, z = (b[k] - a[k] for k in range(3)); X, Y, Z = (p[k] - vue[k] for k in range(3))
        w = (y * Z - z * Y, z * X - x * Z, x * Y - y * X); l = math.hypot(*w); m = math.hypot(x, y, z) * math.hypot(X, Y, Z)
        return tuple(k / l for k in w) if m and l > .02 * m else (*N[i], 0)
    P1 = []; i = c.i  # grille fixe le long du chemin : le lointain ne scintille pas quand on marche
    while i < n and S[i] - s0 < PORTEE:
        x = S[i] - s0; g = 1 if x < 1600 else 2 if x < 3600 else 4
        if c.J[i]:  # pendant un saut, seul l'arc se voit
            if P1 and P1[-1]: P1.append(None)
        elif x > 60: a = L[i]; b = cote(i); z = a[2] + 14; l = LARGE * (1 + x / PORTEE); P1.append((S[i], q(a[0] + b[0] * l, a[1] + b[1] * l, z + b[2] * l), q(a[0] - b[0] * l, a[1] - b[1] * l, z - b[2] * l)))
        i += g - i % g
    runs, r = [], []
    for x in P1:
        if x and all(p[2] > PRES and -d.w < p[0] < 2 * d.w and -d.h < p[1] < 2.5 * d.h for p in x[1:]): r.append(x)
        elif r: runs.append(r); r = []
    if r: runs.append(r)
    M = []  # tronçons de même transparence et de même épaisseur : peu de tracés, sans paliers visibles
    for r in runs:
        k = 0; N1 = len(r) - 1; Fo = [force((r[i][0] + r[i + 1][0]) / 2) for i in range(N1)]; Zo = [x[1][2] for x in r]
        while k < N1:
            f = Fo[k]; z = Zo[k]; m = k + 1; tol = .03 if z < 420 else max(.035, f * .12)
            while m < N1 and m - k < 24 and abs(Fo[m] - f) < tol and (z > 1300 or abs(Zo[m] - z) < z * .4): m += 1
            if f >= .03: M.append((f, max(1.2, min(7, 3000 / max(Zo[(k + m) // 2], 60))) * e, r[k:m + 1]))
            k = m
    if M: X = [p[0] for m in M for x in m[2] for p in x[1:]]; Y = [p[1] for m in M for x in m[2] for p in x[1:]]; d.touche(min(X) - 12, min(Y) - 12, max(X) + 12, max(Y) + 12)
    d.lisse(False); M2 = []  # aplats sans lissage : aucun trait aux raccords, les bords lissés passent dessus
    for f, ep, R in M:
        n1 = len(R); G1 = [PF(x[1][0], x[1][1]) for x in R]; D1 = [PF(x[2][0], x[2][1]) for x in R]; M2.append((f, ep, n1, (PF * n1)(*G1), (PF * n1)(*D1))); d.bande((PF * (2 * n1))(*G1, *reversed(D1)), teinte(205 * f, c.coul))
    d.lisse(True)
    for f, ep, n1, G1, D1 in M2: p = d.stylo(teinte(235 * f, NOIR), ep, 0); GP.GdipDrawLines(d.g, p, G1, n1); GP.GdipDrawLines(d.g, p, D1, n1)
    pas = 190; s1 = math.ceil((s0 + 60) / pas) * pas + (t * 150) % pas - pas; k = c.i
    while s1 < min(fin - 20, s0 + 2600):
        while k < n - 1 and S[k] < s1: k += 1
        f = force(s1) * doux((s0 + 2600 - s1) / 900)
        if f > .04 and S[k] >= s1 > s0 and not c.J[k]:
            u = (s1 - S[k - 1]) / max(1, S[k] - S[k - 1]) if k else 0; a = tuple(x + (y - x) * u for x, y in zip(L[k - 1] if k else L[0], L[k])); b, v = cote(k), T[k]
            if c.E[k]: i0, i1 = L[max(0, k - 3)], L[min(n - 1, k + 3)]; l = math.dist(i0, i1) or 1; v = tuple((y - x) / l for x, y in zip(i0, i1))
            g = lambda x, y: q(a[0] + v[0] * x + b[0] * y, a[1] + v[1] * x + b[1] * y, a[2] + 15 + v[2] * x + b[2] * y)
            V1 = [g(32, 0), g(8, 20), g(-20, 20), g(4, 0), g(-20, -20), g(8, -20)]
            if all(x[2] > PRES for x in V1): d.plein([x[:2] for x in V1], teinte(225 * f, NOIR))
        s1 += pas
    for a, b, i in c.sauts:  # un saut : l'arc à suivre, en blanc
        m = S[i] - s0; f = op * doux((2600 - m) / 900) * doux((m + 350) / 150)
        if f < .05: continue
        ht = max(70, b[2] - a[2] + 60) if b[2] > a[2] - 60 else 50; A = [q(*(a[k] + (b[k] - a[k]) * x / 12 + (4 * ht * (x / 12) * (1 - x / 12) + 14 if k == 2 else 0) for k in range(3))) for x in range(13)]
        m2 = c.mots.get(a)
        if m2:  # grande descente : l'arrivée peut être hors de l'image, le mot se lit au bord
            for j in range(0, 12, 2):
                if A[j][2] > PRES and A[j + 1][2] > PRES: d.ligne([x[:2] for x in A[j:j + 2]], teinte(220 * f, NOIR), 11 * e); d.ligne([x[:2] for x in A[j:j + 2]], teinte(255 * f, 0xFFFFFF), 5.5 * e)
            x, y, z = q(a[0], a[1], a[2] + 130)
            if z > PRES: x = max(260 * e, min(d.w - 260 * e, x)); y = max(200 * e, min(d.h - 330 * e, y)); d.texte(m2, x, y, 25 * e, teinte(255 * f, 0xFFFFFF))
        elif all(x[2] > PRES for x in A):
            for j in range(0, 12, 2): d.ligne([x[:2] for x in A[j:j + 2]], teinte(220 * f, NOIR), 11 * e); d.ligne([x[:2] for x in A[j:j + 2]], teinte(255 * f, 0xFFFFFF), 5.5 * e)
            x, y, _ = A[6]; X, Y, _ = q(c.but[0], c.but[1], c.but[2] + 60)
            if abs(X - x) > 190 * e or not -60 * e < Y - y < 190 * e: d.texte('Sprinte et saute loin' if math.hypot(b[0] - a[0], b[1] - a[1]) > 365 else 'Laisse-toi tomber' if a[2] - b[2] > 150 else 'Saute le plus haut possible' if b[2] - a[2] > 232 else 'Saute', x, y - 36 * e, 21 * e, teinte(255 * f, 0xFFFFFF))  # sauf s'il cachait le nom de la destination
    for i, a, m in c.G:
        f = op * doux((3500 - S[i] + s0) / 900) * doux((S[i] - s0 + 500) / 200); x, y, z = q(a[0], a[1], a[2] + 130)
        if f > .05 and z > PRES and 0 < x < d.w and 0 < y < d.h: d.texte(m, x, y, 21 * e, teinte(255 * f, 0xFFFFFF))
def image(s):  # icône reçue avec l'ordre : 64 x 64 points compressés ; rien si elle n'a pas la bonne taille
    try: z = zlib.decompressobj(); b = z.decompress(base64.b64decode(s, validate=True), 16384); return b if len(b) == 16384 and not z.unconsumed_tail else None
    except Exception: return None
def metres(m): m /= 100; return f'{m:.0f} m' if m < 100 else f'{round(m / 5) * 5} m' if m < 1000 else f'{m / 1000:.1f} km'.replace('.', ',')
class Pose:  # un repère posé depuis la carte : la même épingle que celle du guide, sans chemin
    betes = None; vif = coupe = False; L = dans = ()
    def __init__(s, b, nom, coul, ico=None): s.ico = ico; s.but = tuple(float(x) for x in b); s.nom = str(nom or '')[:60]; s.coul = coul; s.rep = Repere()
    def reste(s, p): return math.dist(p, s.but)
def poser(o, avant):  # garde l'animation de ceux qui étaient déjà là
    A = {p.but: p for p in avant}; coul = o['coul'] & 0xFFFFFF if isinstance(o.get('coul'), int) else BLEU; R = []; I = {str(k): image(v) for k, v in list((o.get('icones') or {}).items())[:60]}
    for x in o['poses'][:300]:
        p = Pose(x['b'], x.get('nom'), coul, I.get(str(x.get('i')))); v = A.get(p.but)
        if v: p.rep = v.rep
        R.append(p)
    return R
GOUTTE = [(math.cos(a), math.sin(a)) for a in (math.radians(60 + 240 * k / 28) for k in range(29))]
class Repere:  # l'épingle des repères du jeu : sa pointe touche la destination, ou montre où tourner quand elle est hors de l'image
    def __init__(s): s.a = None; s.x = s.y = 0; s.t = 0
    def dessine(s, d, c, v, corps, q, t, op, seul=True):
        e = d.h / 1200; b = c.but; x, y, z = q(b[0], b[1], b[2] + 60); dt = min(.1, t - s.t); s.t = t; R = (30 if seul else 24) * e; w, h = d.w / 2, d.h / 2; mx, my = d.w * .39, d.h * .36
        X, Y = (x - w, y - h) if z > 1 else (w - x, abs(h - y) + d.h * .2); ici = z > 1 and abs(X) < mx and -my + 2 * R < Y < my; bas = math.pi / 2
        if ici: tx, ty, ta = x, y, bas
        else: k = 1 / max(1e-6, math.hypot(X / mx, Y / my)); tx, ty, ta = w + X * k, h + Y * k, math.atan2(Y, X)
        # dans l'image, l'épingle colle à la cible ; elle ne glisse que pour passer d'un état à l'autre
        if s.a is None: s.a, s.x, s.y, s.g = ta, tx, ty, 0.0
        if ici != getattr(s, 'ici', ici): s.g = 1.0; s.dx, s.dy = s.x - tx, s.y - ty
        s.ici = ici; s.g = max(0, s.g - dt * 5); g = doux(s.g); s.x, s.y = tx + g * getattr(s, 'dx', 0), ty + g * getattr(s, 'dy', 0); s.a += ((ta - s.a + math.pi) % (2 * math.pi) - math.pi) * (1 - math.exp(-dt * 16))
        if not seul:  # repère posé : discret sur les bords, et il s'efface quand on est dessus
            op *= (1 if ici else .55) * (.25 + .75 * doux((c.reste(corps) - 150) / 350))
        ca, sa = math.cos(s.a), math.sin(s.a); cx, cy = s.x - ca * 2 * R, s.y - sa * 2 * R
        P1 = [(cx + R * (ca * i - sa * j), cy + R * (sa * i + ca * j)) for i, j in [(2, 0)] + GOUTTE]; P1 = P1 + P1[:2]
        d.ligne(P1, teinte(150 * op, NOIR), 8 * e); d.plein(P1, teinte(215 * op, FOND)); d.ligne(P1, teinte(255 * op, 0xFFFFFF), 3.4 * e)
        p = R * (.56 + .05 * math.sin(t * 4))
        if c.ico: d.arc(cx, cy, R * .86, 0, 360, teinte(255 * op, c.coul), 3.2 * e); d.icone(c.ico, cx, cy, R * .62, op)  # ce qu'on va chercher, cerclé de la couleur du joueur
        else: d.arc(cx, cy, p / 2, 0, 360, teinte(255 * op, c.coul), p); d.arc(cx, cy, R * .1, 0, 360, teinte(255 * op, FOND), R * .2)
        if not seul and not ici: return
        info = metres(c.reste(corps)) + (' · son coin habituel' if c.betes and not c.vif else '') + (' · tout droit' if c.coupe and not c.L else ''); haut = min(cy - R, s.y) - 34 * e; pied = max(cy + R, s.y) + 7 * e
        lim = lambda m, k: max(k[2] / 2 + 12 * e, min(d.w - k[2] / 2 - 12 * e, m))
        if ici and c.nom: d.texte(c.nom, lim(cx, d.mot(c.nom, 23 * e)), haut, 23 * e, teinte(255 * op, 0xFFFFFF))
        d.texte(info, lim(cx, d.mot(info, 28 * e, 1)), pied, 28 * e, teinte(255 * op, c.coul), 1)
        f = op * doux((6000 - c.reste(corps)) / 1000) if ici else 0  # tout près : dans quoi il est caché, et le code s'il en faut un
        for k, m in enumerate(c.dans if f > .05 else ()): d.texte(m, lim(cx, d.mot(m, 23 * e)), pied + (38 + 30 * k) * e, 23 * e, teinte(255 * f, 0xFFFFFF))
def dessiner(d, c, v, corps, t, rep, vieux=None, op=1):
    q = projeter(v, d.w, d.h); f = 1 if not vieux else doux((t - c.ne) / .35)
    if vieux and f < 1: ruban(d, vieux, q, t, op * (1 - f), v)
    ruban(d, c, q, t, op * f, v); n = len(c.L)
    if c.coupe and n and not c.dans and c.S[-1] - c.s < PORTEE:  # le chemin s'arrête avant le but : on le dit, au lieu de traverser le décor
        x, y, z = q(c.L[-1][0], c.L[-1][1], c.L[-1][2] + 120)
        if z > 60 and 0 < x < d.w and 0 < y < d.h: d.texte(f'Fin du chemin : c’est {abs(c.haut):.0f} m plus {"haut" if c.haut > 0 else "bas"}' if abs(c.haut) > 3 else 'Au plus près', x, y, 19 * d.h / 1200, teinte(255 * op, 0xFFFFFF))
    rep.dessine(d, c, v, corps, q, t, op)

def noeud(j, k):  # un rocher ou une plante entamés deviennent un objet à part ; les morceaux tombés au sol et les souches, eux, ne comptent pas
    N = []
    while k and len(N) < 12: N.append(j.nom(k + 0x18) or ''); k = j.ptr(k + D.SUPER)
    return 'HarvestNode' in N and not any('Stump' in n for n in N)
class Presents:  # quels objets entourés sont encore là ? lu dans le jeu : un rocher cassé ou une plante coupée y garde sa place avec une taille nulle
    def __init__(s): s.guet = None; s.L = []; s.lot = []; s.id = None; s.dits = set()
    def ordre(s, c):  # la cible du guide, et les autres endroits du même objet quand on enchaîne
        if c.id != s.id: s.id = c.id; s.dits = set()
        A = {x.p: x for x in s.lot}; s.lot = [A.get(tuple(q)) or Objet({'p': q, 'm': m, 'v': ()}) for q, m in c.lot]
    def patiente(s, j, t):  # entre deux relevés, on garde l'œil sur le but seul : dès qu'il change, relevé immédiat
        f = time.perf_counter() + t; n = s.id
        while time.perf_counter() < f and s.id == n:
            g = s.guet
            if g:
                if g[0] == 'i': b = j.lire(g[1], 24); ok = b and sum(x * x for x in struct.unpack('<3d', b)) > .0025
                else: a, m = j.tab(g[1]); b = j.lire(a, 8 * m) if 0 < m < 50000 else b''; ok = struct.pack('<Q', g[2]) in (b or b'')
                if not ok: return
            time.sleep(.05)
    def suit(s):
        j = None
        while True:
            L = s.L; lot, num = s.lot, s.id
            if not L and not lot: time.sleep(.3); continue
            try:
                if not j: j = D.Jeu(); cl = {}; A = {}; F = {}; ta = 0; lus = 0
                t = time.perf_counter()
                if t - ta > 20: A.clear(); F.clear(); ta = t  # une place libérée par le jeu peut resservir
                w = j.monde(); j.betes(()); o0 = getattr(j, 'acteurs', 0)
                if not w or not o0: time.sleep(1); continue
                la = []; feu = []; a, n = j.tab(w + P['World']['Levels'])
                for (l,) in struct.iter_unpack('<Q', j.lire(a, 8 * n) or b'') if 0 < n < 5000 else ():
                    b1, m = j.tab(l + o0) if l else (0, 0); b = j.lire(b1, 8 * m) if m else None
                    for (o,) in struct.iter_unpack('<Q', b[:len(b) & ~7] if b else b''):
                        if not o: continue
                        if o not in A:
                            k = j.ptr(o + D.CLASSE)
                            if k not in cl: cl[k] = 2 if j.nom(k + 0x18) == 'InstancedFoliageActor' else 0 if j.est(o, 'Character') else 3 if noeud(j, k) else 1
                            A[o] = (cl[k], j.place(o) if cl[k] & 1 else None); lus += 1
                            if lus % 40 == 0: time.sleep(.001)
                        g, p = A[o]
                        if g == 2: feu.append(o)
                        elif p: la.append((*p, g == 3, l + o0, o))
                L = [*L, *lot]; veut = {x.m for x in L if x.m}; I = {}; sortes = set(); S = P['SceneComponent']['RelativeLocation']
                for o in feu:
                    if o not in F:
                        r = j.ptr(o + P['Actor']['RootComponent']); R = struct.unpack('<3d', j.lire(r + S, 24)) if r else (0, 0, 0); a, n = j.tab(r + j.champs(r)['AttachChildren']) if r else (0, 0); F[o] = K = []
                        for (c,) in struct.iter_unpack('<Q', j.lire(a, 8 * n) or b'') if n else ():
                            Q = j.champs(c)
                            if 'StaticMesh' in Q and 'PerInstanceSMData' in Q: q = struct.unpack('<3d', j.lire(c + S, 24)); K.append((c + Q['PerInstanceSMData'], j.nom(j.ptr(c + Q['StaticMesh']) + 0x18), [x + y for x, y in zip(R, q)]))
                        time.sleep(.001)
                    for c, m, q in F[o]:
                        if m not in veut: continue
                        sortes.add(m); a, n = j.tab(c); b = j.lire(a, 128 * n) if n else b''
                        for i in range(len(b or b'') // 128):
                            x = struct.unpack_from('<16d', b, 128 * i); I.setdefault((m, round((x[12] + q[0]) / 100), round((x[13] + q[1]) / 100)), []).append((x[14] + q[2], x[0] * x[0] + x[1] * x[1] + x[2] * x[2] > .0025, a + 128 * i))
                guet = None; ici_t = time.perf_counter()
                for x in L:
                    X, Y, Z = x.p; u, v = round(X / 100), round(Y / 100); Q = [(e, r) for a in (-1, 0, 1) for b in (-1, 0, 1) for z, e, r in I.get((x.m, u + a, v + b), ()) if abs(z - Z) < 60]; E = [q[0] for q in Q]
                    C1 = next((p for p in la if abs(p[0] - X) < 60 and abs(p[1] - Y) < 60 and abs(p[2] - Z) < 60 and (p[3] or not E)), None); ici = C1 is not None
                    if lot and x is lot[0]: guet = next((('i', r) for e, r in Q if e), None) or C1 and ('a', C1[4], C1[5])
                    ok = any(E) or ici or not E and x.m not in sortes and not x.vu  # inconnu du jeu : on l'entoure, sauf s'il vient de disparaître
                    x.vu = x.vu or any(E) or ici; x.ok = ok; x.ta = ici_t if ok or not x.fin else x.ta; x.fin = 0 if ok or not (E or x.vu) else x.fin + 1  # disparu deux fois de suite, à un tiers de seconde au moins : c'est sûr
                if num == s.id:
                    N = [x.p for x in lot if x.fin > 1 and ici_t - x.ta > .33 and x.p not in s.dits][:25]
                    if N: s.dits.update(N); dire({'pris': N})
                    N = [x.p for x in lot if x.ok and x.vu and (x.p, 1) not in s.dits][:25]
                    if N: s.dits.update((q, 1) for q in N); dire({'debout': N})
                s.guet = guet if lot is s.lot else None
                if lot and lot[0].fin and lot[0].p not in s.dits: time.sleep(.12)
                else: s.patiente(j, .7)
            except Exception as e:
                if '-v' in sys.argv: dire({'souci': 'contours ' + repr(e)[:160]})
                j = None; time.sleep(2)
class Objet:
    def __init__(s, o): s.p = tuple(o['p']); s.m = o.get('m') or ''; v = o['v']; s.v = [tuple(v[i:i + 3]) for i in range(0, len(v) - 2, 3)]; s.ok = None; s.vu = False; s.f = 0.0; s.fin = 0; s.ta = 0
def entourer(o, avant):  # garde ce qu'on sait déjà de ceux qui étaient là
    A = {x.p: x for x in avant}; return [A.get(tuple(x['p'])) or Objet(x) for x in o['xray'][:40]]
def enveloppe(L):  # silhouette : le tour des points vus à l'écran
    L = sorted(set(L))
    if len(L) < 3: return L
    R = []
    for S in (L, L[::-1]):
        H = []
        for p in S:
            while len(H) > 1 and (H[-1][0] - H[-2][0]) * (p[1] - H[-2][1]) <= (H[-1][1] - H[-2][1]) * (p[0] - H[-2][0]): H.pop()
            H.append(p)
        R += H[:-1]
    return R
VUE = 8000.0
def contours(d, L, v, p, t, dt, op, coul):  # le tour des objets cochés sur la carte, visible à travers le décor
    q = projeter(v, d.w, d.h); e = d.h / 1200; bat = .9 + .1 * math.sin(t * 3)
    O = sorted(L, key=lambda x: -math.dist(p, x.p)); n = len(O)
    for i, x in enumerate(O):
        m = math.dist(p, x.p); pres = n - i <= 4; x.f += ((1 if x.ok else 0) - x.f) * (1 - math.exp(-dt * 8)); f = op * x.f * doux((VUE - m) / 1200) * bat
        if f < .04: continue
        a = q(*x.p)
        if a[2] < -600 or a[2] > 900 and not (-300 < a[0] < d.w + 300 and -300 < a[1] < d.h + 300): continue
        H = enveloppe([(round(a[0], 1), round(a[1], 1)) for a in (q(*k) for k in x.v) if a[2] > PRES])
        if len(H) < 3: continue
        X = [k[0] for k in H]; Y = [k[1] for k in H]; x0, x1, y0, y1 = min(X), max(X), min(Y), max(Y)
        if x1 < 0 or y1 < 0 or x0 > d.w or y0 > d.h or x1 - x0 > 3 * d.w: continue
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; g = max(x1 - x0, y1 - y0) / 2; l = e * max(.55, min(1, g / (45 * e)))
        if g < 7 * e: H = [(cx + 7 * e * math.cos(k * math.pi / 4), cy + 7 * e * math.sin(k * math.pi / 4)) for k in range(8)]  # très loin : un petit rond qu'on voit encore
        else: H = [(a + (a - cx) / r * 4 * l, b + (b - cy) / r * 4 * l) for a, b in H for r in (math.hypot(a - cx, b - cy) or 1,)]
        H = H + H[:2]
        if pres:
            if g < 260 * e: d.lisse(False); d.plein(H, teinte(30 * f, coul)); d.lisse(True)
            d.ligne(H, teinte(85 * f, coul), 16 * l)  # le halo, pour les plus proches seulement
        if pres: d.ligne(H, teinte(170 * f, NOIR), 7 * l)
        d.ligne(H, teinte(255 * f, coul), 3.6 * l)
NUM = [None]  # le guide en cours : la carte ignore ce qui concerne le précédent
def dire(o):
    try: print(json.dumps({**o, 'id': NUM[0]}), flush=True)
    except Exception: os._exit(0)
def guide(d, c, v, p, t, B, PR, cam, rep, vieux, fo, sj, tr, arrive, sortie):  # une image du chemin suivi
    B.moi = p; q = B.a(cam.tv) if c.betes else None
    if q: c.but = q; c.vif = True
    elif c.vif: c.vif = False; c.but = c.vise
    c.avance(p, t); m = math.dist(p, c.but)
    if m < 350 and not c.etape and (c.vif or not c.betes): arrive = True
    if B.absent and not arrive: B.absent = False; B.vide = -5; dire({'absent': [round(x) for x in p]})
    if arrive and m > 1800 and len(c.lot) > 1 and any(x.p == tuple(c.lot[0][0]) and x.vu and x.ok for x in PR.lot): arrive = False  # il s'éloigne mais l'objet est toujours là : on continue à l'y guider
    if B.prise or arrive and m > 1800: 
        if not sortie: dire({'fini': 1}); sortie = t
    bouge = c.vif and m > 500 and math.dist(c.but, c.vise) > 300
    hors = c.L and c.ecart > c.tol and not (c.mots and c.vz < -120);  # en plein vol, on attend qu'il ait atterri
    sj = (sj or t) if hors else 0
    if not sortie and t - tr > (2 if c.L else 6) and (bouge or not arrive and (hors and t - sj > .6 or not c.L)): tr = t; dire({'recalcul': [round(x) for x in p], **({'but': [round(x) for x in c.but]} if c.vif else {})})
    if vieux and t - c.ne > .35: vieux = None
    if vieux: vieux.avance(p, t)
    if c.avis != getattr(rep, 'avis', None): rep.avis = c.avis; rep.ta = t  # nouveau message : ce qu'il faut pour passer, en haut de l'écran
    f = fo * doux((rep.ta + 14 - t) / .6) * doux((t - rep.ta) / .3) if c.avis and not sortie else 0
    if f > .02:
        e = d.h / 1200
        for k, (m, a) in enumerate(c.avis): d.texte(m, d.w / 2, (150 + 42 * k) * e, 31 * e, teinte(255 * f, 0xFFFFFF if a == 2 else 0xFFC94D if a else 0xFF7A5C))
    dessiner(d, c, v, p, t, rep, vieux, fo * (1 - doux((t - sortie) / .4) if sortie else 1))
    return vieux, sj, tr, arrive, sortie
def main():
    sys.stdin.reconfigure(encoding='utf-8', errors='replace')  # la carte écrit en UTF-8 ; Windows lirait « MÃ©ga »
    recu = []; fin = [False]
    def ecoute():
        for l in sys.stdin:
            try: o = json.loads(l); recu.append(o if 'poses' in o or 'stop' in o or 'xray' in o else Chemin(o))
            except Exception as e: dire({'souci': repr(e)[:200]})
        fin[0] = True
    threading.Thread(target=ecoute, daemon=True).start()
    j = V(); GP.GdiplusStartup(C.byref(j), C.byref(GSI(1, None, 0, 0)), None)
    C.WinDLL('winmm').timeBeginPeriod(1); cam = Camera(); threading.Thread(target=cam.suit, daemon=True).start(); B = Bete(); threading.Thread(target=B.suit, daemon=True).start(); h = U.CreateWindowExW(0x080800A8, 'Static', 'Guide Grounded', 0x80000000, 0, 0, 10, 10, None, None, None, None)  # calque, transparente aux clics, toujours devant, sans activation, hors barre des tâches
    sys.setswitchinterval(.001); rep = Repere(); vieux = None; t0 = None; sortie = depart = None; sj = 0; poses = []; xs = []; xc = BLEU; tx = 0; PR = Presents(); threading.Thread(target=PR.suit, daemon=True).start()
    d = None; vu = False; c = None; tr = 0; arrive = False; der = 0; msg = MSG(); durees = []; bilan = time.perf_counter(); jeu = None; tj = 0
    while True:
        if fin[0]:  # on s'efface en douceur
            depart = depart or time.perf_counter()
            if not vu or time.perf_counter() - depart > .45: break
        if sortie and (not vu or time.perf_counter() - sortie > .45): c = vieux = sortie = None; PR.lot = []; B.noms = B.pos = None; B.o = 0
        while U.PeekMessageW(C.byref(msg), None, 0, 0, 1): U.DispatchMessageW(C.byref(msg))
        while recu:
            n = recu.pop(0)
            if isinstance(n, dict):
                if 'xray' in n:
                    try: xs = PR.L = entourer(n, xs); xc = n['coul'] & 0xFFFFFF if isinstance(n.get('coul'), int) else BLEU
                    except Exception as e: dire({'souci': repr(e)[:200]})
                elif 'poses' in n:
                    try: poses = poser(n, poses)
                    except Exception as e: dire({'souci': repr(e)[:200]})
                elif c and not sortie: sortie = time.perf_counter()
                continue
            sortie = None; n.ne = time.perf_counter(); vieux = c if c and c.L and n.L else None; n.neuf = not vieux
            if c and c.id != n.id:  # nouveau but : on repart de zéro, sans fermer la fenêtre
                rep = Repere(); arrive = False; sj = tr = 0; B.noms = B.lieu = B.pos = None; B.o = B.vide = 0; B.absent = B.prise = False; B.H.clear()
            elif c and c.nom != n.nom: rep = Repere()
            c = n; NUM[0] = c.id; B.ordre(c); PR.ordre(c)
        t = time.perf_counter(); f = U.GetForegroundWindow(); pid = W.DWORD(); U.GetWindowThreadProcessId(f, C.byref(pid)); k = CI(); k.cb = C.sizeof(k); U.GetCursorInfo(C.byref(k))
        cam.actif = bool((poses or xs or c and not c.ailleurs) and pid.value == cam.pid and not k.flags & 1 and not cam.ov.ouvert()); v = cam.affichee() if cam.actif else None  # caché dans les menus et hors du jeu
        if not v:
            if vu: U.ShowWindow(h, 0); vu = False
            if t - tj > 3:
                tj = t; code = W.DWORD(); KN.GetExitCodeProcess(W.HANDLE(cam.j.h), C.byref(code))
                if code.value != 259: break
            t0 = None; time.sleep(.08); continue
        r = W.RECT(); U.GetClientRect(f, C.byref(r)); o = W.POINT(0, 0); U.ClientToScreen(f, C.byref(o)); w, H = r.right, r.bottom
        if w < 300 or H < 200: time.sleep(.1); continue
        if not d or (d.w, d.h) != (w, H):
            if d: d.ferme()
            d = Dessin(w, H)
        p = cam.corps() or v[:3]; t0 = t0 or t; fo = doux((t - t0) / .25) * (1 - doux((t - depart) / .4) if depart else 1); d.vide()
        if xs: contours(d, xs, v, p, t, min(.1, t - tx), fo, xc)
        tx = t
        if poses:
            Q = projeter(v, w, H)
            for x in sorted(poses, key=lambda x: -math.dist(p, x.but)):  # le plus proche par-dessus
                if (x.but[0] > 125000) == (p[0] > 125000) and not (c and not sortie and math.dist(x.but, c.vise) < 1): x.rep.dessine(d, x, v, p, Q, t, fo, False)
        if c and not c.ailleurs: vieux, sj, tr, arrive, sortie = guide(d, c, v, p, t, B, PR, cam, rep, vieux, fo, sj, tr, arrive, sortie)
        GP.GdipFlush(d.g, 1); G.GdiFlush(); sa = d.sale() if vu else W.RECT(0, 0, w, H); X = [o, SZ(w, H), W.POINT(0, 0), BF(0, 0, 255, 1), sa]
        if sa.right > sa.left and sa.bottom > sa.top: a = [C.cast(C.byref(x), V) for x in X]; U.UpdateLayeredWindowIndirect(h, C.byref(ULI(C.sizeof(ULI), None, a[0], a[1], d.dc, a[2], 0, a[3], 2, a[4])))
        if not vu: U.SetWindowPos(h, V(-1), 0, 0, 0, 0, 0x53); vu = True
        dt = time.perf_counter() - t; durees.append(dt); AVANCE[0] += (max(.004, min(.02, dt + .002)) - AVANCE[0]) * .05
        if t - bilan > 5 and '-v' in sys.argv: durees.sort(); dire({'images': round(len(durees) / (t - bilan)), 'ms': round(1000 * sum(durees) / len(durees), 2), 'pire': round(1000 * durees[-1], 1)})
        if t - bilan > 5: bilan = t; durees = []
        DW.DwmFlush()
        while time.perf_counter() - t < .0105: DW.DwmFlush()
if __name__ == '__main__':
    try: main()
    except RuntimeError as e: dire({'erreur': str(e)})
