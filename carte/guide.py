"""Dessine l'itinéraire par-dessus Grounded 2, dans une fenêtre transparente qui ne reçoit ni la souris ni le clavier.
Le jeu est seulement LU (position de la caméra). Rien n'est écrit, injecté ni envoyé dans le jeu.
Entrée (une ligne JSON par ordre) : {"pts":[[x,y,z],...],"but":[x,y,z],"nom":"..."}. Fin de l'entrée = arrêt.
Sortie : {"recalcul":[x,y,z]} quand le joueur s'écarte du chemin, {"fini":1} quand il est arrivé puis reparti."""
import collections, ctypes as C, ctypes.wintypes as W, json, math, os, struct, sys, threading, time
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
P = D.P; PRES = 30.0; PORTEE = 9000.0  # unités du jeu : 100 = 1 m

class Dessin:  # image transparente + tracés lissés
    def __init__(s, w, h):
        s.w, s.h = w, h; s.dc = G.CreateCompatibleDC(None); bi = struct.pack('<IiiHHIIiiII', 40, w, -h, 1, 32, 0, 0, 0, 0, 0, 0); s.bits = V()
        s.bm = G.CreateDIBSection(s.dc, bi, 0, C.byref(s.bits), None, 0); s.vieux = G.SelectObject(s.dc, s.bm)
        b, g = V(), V(); GP.GdipCreateBitmapFromScan0(w, h, 4 * w, 0xE200B, s.bits, C.byref(b)); GP.GdipGetImageGraphicsContext(b, C.byref(g)); s.b, s.g = b, g; GP.GdipSetSmoothingMode(g, 4)
        s.stylos, s.pinceaux, s.mots = {}, {}, {}; f = V()
        for n in ('Segoe UI Semibold', 'Segoe UI', 'Arial'):
            if not GP.GdipCreateFontFamilyFromName(C.c_wchar_p(n), None, C.byref(f)): break
        s.f = f
    def vide(s): C.memset(s.bits, 0, 4 * s.w * s.h)
    def stylo(s, c, l):
        k = (c, round(l * 2)); p = s.stylos.get(k)
        if not p: p = V(); GP.GdipCreatePen1(C.c_uint32(c), F(max(.5, k[1] / 2)), 2, C.byref(p)); GP.GdipSetPenLineCap197819(p, 2, 2, 2); GP.GdipSetPenLineJoin(p, 2); s.stylos[k] = p
        return p
    def pinceau(s, c):
        p = s.pinceaux.get(c)
        if not p: p = V(); GP.GdipCreateSolidFill(C.c_uint32(c), C.byref(p)); s.pinceaux[c] = p
        return p
    def ligne(s, L, c, l):
        if len(L) > 1: GP.GdipDrawLines(s.g, s.stylo(c, l), (PF * len(L))(*[PF(*q) for q in L]), len(L))
    def plein(s, L, c): GP.GdipFillPolygon(s.g, s.pinceau(c), (PF * len(L))(*[PF(*q) for q in L]), len(L), 0)
    def rond(s, x, y, r, c, l): GP.GdipDrawEllipse(s.g, s.stylo(c, l), F(x - r), F(y - r), F(2 * r), F(2 * r))
    def texte(s, t, x, y, h, c):  # centré en x
        ch, r = V(), RF(); GP.GdipCreatePath(0, C.byref(ch)); GP.GdipAddPathString(ch, C.c_wchar_p(t), -1, s.f, 0, F(h), C.byref(RF(0, 0, 0, 0)), None); GP.GdipGetPathWorldBounds(ch, C.byref(r), None, None)
        m = V(); GP.GdipCreateMatrix2(F(1), F(0), F(0), F(1), F(x - r.x - r.w / 2), F(y), C.byref(m)); GP.GdipTransformPath(ch, m); GP.GdipDeleteMatrix(m)
        GP.GdipDrawPath(s.g, s.stylo(0xD0001018, h * .24), ch); GP.GdipFillPath(s.g, s.pinceau(c), ch); GP.GdipDeletePath(ch)
    def ferme(s): GP.GdipDeleteGraphics(s.g); GP.GdipDisposeImage(s.b); G.SelectObject(s.dc, s.vieux); G.DeleteObject(s.bm); G.DeleteDC(s.dc)

class Camera:
    def __init__(s): s.j = D.Jeu(); s.pid = KN.GetProcessId(W.HANDLE(s.j.h)); s.o = s.pc = 0; s.t = 0; s.hist = collections.deque(maxlen=90); s.vif = None; s.actif = False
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
        b = s.j.lire(s.o, 52) if s.o else None
        if not b: s.o = 0; return None
        v = struct.unpack('<6df', b); return v if all(map(math.isfinite, v)) and 5 < v[6] < 170 and any(v[:3]) else None
    def vue(s): v = s.lit(); return v and v[:6] + (reel(v[6]),)
    def suit(s):  # garde les dernières positions de la caméra, avec leur heure
        while True:
            try: v = s.lit()
            except Exception: v = None
            t = time.perf_counter(); H = s.hist
            if v is None: H.clear()
            elif not H or H[-1][1] != v: H.append((t, v))
            s.vif = v; time.sleep(.002 if s.actif else .05)
    def affichee(s):  # la caméra telle que l'image du jeu la montre au moment où notre dessin arrivera à l'écran
        if s.vif is None: return None
        H = list(s.hist)
        if not H: return None
        L = sorted(b[0] - a[0] for a, b in zip(H, H[1:]) if b[0] - a[0] < .1); pas = L[len(L) // 2] if len(L) > 6 else .017
        t = time.perf_counter() + AVANCE - min(.075, max(.02, RETARD * pas)); i = len(H) - 1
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
# Mesuré sur l'image : le jeu montre la caméra environ 3 de ses images (58 ms relevés) après l'avoir calculée (génération d'images) ; notre dessin met 14 ms à arriver.
RETARD, AVANCE = 3.0, .014

def projeter(v, w, h):  # renvoie f(point) -> (x, y, profondeur)
    X, Y, Z, pi, ya, ro, fov = v; p, y, r = (math.radians(a) for a in (pi, ya, ro)); cp, sp, cy, sy, cr, sr = math.cos(p), math.sin(p), math.cos(y), math.sin(y), math.cos(r), math.sin(r)
    f = (cp * cy, cp * sy, sp); d = (sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp); u = (-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp); k = (w / 2 if CONTRAINTE == 'x' else h / 2 * 16 / 9) / math.tan(math.radians(fov) / 2)
    def q(a, b, c):
        a -= X; b -= Y; c -= Z; z = a * f[0] + b * f[1] + c * f[2]; n = z if z > 1 or z < -1 else 1
        return w / 2 + k * (a * d[0] + b * d[1] + c * d[2]) / n, h / 2 - k * (a * u[0] + b * u[1] + c * u[2]) / n, z
    return q
CONTRAINTE = 'y'  # le jeu garde la hauteur de champ (AspectRatio_MaintainYFOV lu dans LocalPlayer)

class Chemin:
    def __init__(s, o):
        s.but = tuple(o['but']); s.ailleurs = o.get('ailleurs'); s.nom = str(o.get('nom', ''))[:60]; B = [tuple(p) for p in o['pts']]; s.L = []; s.S = []; t = 0
        for i, b in enumerate(B):  # un point tous les 60 cm
            if i:
                a = B[i - 1]; l = math.dist(a, b); n = max(1, math.ceil(l / 60))
                for k in range(1, n + 1): s.L.append(tuple(a[c] + (b[c] - a[c]) * k / n for c in range(3))); t += l / n; s.S.append(t)
            else: s.L.append(b); s.S.append(0)
        n = len(s.L); s.N = []
        for i in range(n):
            a, b = s.L[max(0, i - 2)], s.L[min(n - 1, i + 2)]; x, y = b[0] - a[0], b[1] - a[1]; l = math.hypot(x, y); s.N.append((-y / l, x / l) if l > 1 else (s.N[-1] if s.N else (0, 1)))
        s.i = 0; s.ecart = 0
    def avance(s, p):  # où en est le joueur sur le chemin
        if not s.L: return
        m = 1e18; k = s.i
        for i in range(max(0, s.i - 40), min(len(s.L), s.i + 260)):
            q = s.L[i]; d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2
            if d < m: m = d; k = i
        s.i = k; s.ecart = math.sqrt(m)

BLEU = 0x3FB8FF
def dessiner(d, c, v, corps, t):
    q = projeter(v, d.w, d.h); e = d.h / 1200; n = len(c.L)
    C1 = []; i = c.i
    while i < n - 3 and c.S[i] - c.S[c.i] < 130: i += 1  # rien sous les pieds : la barre d'objets reste lisible
    while i < n and c.S[i] - c.S[c.i] < PORTEE:
        a, b = c.L[i], c.N[i]; l = 38; z = a[2] + 12; C1.append((i, q(a[0] + b[0] * l, a[1] + b[1] * l, z), q(a[0] - b[0] * l, a[1] - b[1] * l, z)))
        i += 1 if len(C1) < 40 else 3 if len(C1) < 90 else 6
    runs = []; r = []
    for x in C1:
        ok = x[1][2] > PRES and x[2][2] > PRES and -d.w < x[1][0] < 2 * d.w and -2 * d.h < x[1][1] < 3 * d.h and -d.w < x[2][0] < 2 * d.w and -2 * d.h < x[2][1] < 3 * d.h
        if ok: r.append(x)
        elif r: runs.append(r); r = []
    if r: runs.append(r)
    for passe in (0, 1):  # d'abord les fonds et les bords sombres, puis le bleu : pas de traits aux raccords
        for r in runs:
            for k in range(0, len(r) - 1, 8):  # par tronçons, de plus en plus pâles au loin
                T = r[k:k + 9]; f = max(0, 1 - (c.S[T[0][0]] - c.S[c.i]) / PORTEE); A = [x[1][:2] for x in T]; B = [x[2][:2] for x in T]; ep = max(2.2, min(7, 4200 / max(T[0][1][2], 60))) * e
                if not passe: d.plein(A + B[::-1], int(35 + 85 * f) << 24 | BLEU)
                for L in (A, B): d.ligne(L, int(110 + 145 * f) << 24 | BLEU if passe else int(60 + 130 * f) << 24 | 0x00203A, ep if passe else ep * 2.2)
    ph = (t * 260) % 420; s0 = c.S[c.i] if n else 0; k = c.i; s1 = math.ceil((s0 + 150 - ph) / 420) * 420 + ph  # flèches qui avancent
    while n and s1 < min(c.S[-1], s0 + 5000):
        while k < n - 1 and c.S[k] < s1: k += 1
        a, b = c.L[k], c.N[k]; av = (b[1], -b[0]); z = a[2] + 14; g = lambda x, y: q(a[0] + av[0] * x + b[0] * y, a[1] + av[1] * x + b[1] * y, z)
        T = [g(30, 0), g(-18, 27), g(-5, 0), g(-18, -27)]
        if all(x[2] > PRES for x in T): d.plein([x[:2] for x in T], int(235 * max(.15, 1 - (s1 - s0) / 5000)) << 24 | 0xE8F7FF)
        s1 += 420
    b = c.but; m = math.dist(corps or v[:3], b) / 100; x, y, z = q(b[0], b[1], b[2] + 30); mx, my = 70 * e, 90 * e; dedans = z > 0 and mx < x < d.w - mx and my < y < d.h - my
    lib = f'{m:.0f} m'
    if dedans:
        R = max(16, min(90, 62 * (d.w / 2) / max(z, 60) / math.tan(math.radians(v[6]) / 2))) * e; pu = 1 + .05 * math.sin(t * 4)
        d.rond(x, y, R * pu, 0x503FB8FF, 13 * e); d.rond(x, y, R * pu, 0xC0002038, 7 * e); d.rond(x, y, R * pu, 0xFF000000 | BLEU, 4 * e); ty = y - R - 52 * e if y - R > 150 * e else y + R + 10 * e
        d.texte(c.nom, x, ty, 21 * e, 0xFFFFFFFF); d.texte(lib, x, ty + 24 * e, 19 * e, 0xFF8AD6FF)
    else:  # hors de l'écran : une flèche au bord montre où tourner la tête
        a = math.atan2(-(y - d.h / 2) if z < 0 else y - d.h / 2, -(x - d.w / 2) if z < 0 else x - d.w / 2); ca, sa = math.cos(a), math.sin(a); x, y = d.w / 2 + ca * d.w * .3, d.h / 2 + sa * d.h * .3  # autour du centre, loin des quêtes et de la barre d'objets
        T = [(x + ca * o * e - sa * p * e, y + sa * o * e + ca * p * e) for o, p in ((26, 0), (-14, 20), (-5, 0), (-14, -20))]; d.ligne(T + T[:2], 0xD0002038, 8 * e); d.plein(T, 0xFF000000 | BLEU); d.texte(lib, x - ca * 58 * e, y - sa * 46 * e - 10 * e, 19 * e, 0xFFFFFFFF)

def dire(o):
    try: print(json.dumps(o), flush=True)
    except Exception: os._exit(0)
def main():
    recu = []; fin = [False]
    def ecoute():
        for l in sys.stdin:
            try: recu.append(Chemin(json.loads(l)))
            except Exception as e: dire({'souci': repr(e)[:200]})
        fin[0] = True
    threading.Thread(target=ecoute, daemon=True).start()
    j = V(); GP.GdiplusStartup(C.byref(j), C.byref(GSI(1, None, 0, 0)), None)
    C.WinDLL('winmm').timeBeginPeriod(1); cam = Camera(); threading.Thread(target=cam.suit, daemon=True).start(); h = U.CreateWindowExW(0x080800A8, 'Static', 'Guide Grounded', 0x80000000, 0, 0, 10, 10, None, None, None, None)  # calque, transparente aux clics, toujours devant, sans activation, hors barre des tâches
    d = None; vu = False; c = None; tr = 0; arrive = False; der = 0; msg = MSG(); durees = []; bilan = time.perf_counter(); jeu = None; tj = 0
    while not fin[0]:
        while U.PeekMessageW(C.byref(msg), None, 0, 0, 1): U.DispatchMessageW(C.byref(msg))
        if recu: c = recu.pop(); recu.clear()
        t = time.perf_counter(); f = U.GetForegroundWindow(); pid = W.DWORD(); U.GetWindowThreadProcessId(f, C.byref(pid)); k = CI(); k.cb = C.sizeof(k); U.GetCursorInfo(C.byref(k))
        cam.actif = bool(c and not c.ailleurs and pid.value == cam.pid and not k.flags & 1); v = cam.affichee() if cam.actif else None  # caché dans les menus et hors du jeu
        if not v:
            if vu: U.ShowWindow(h, 0); vu = False
            if t - tj > 3:
                tj = t; code = W.DWORD(); KN.GetExitCodeProcess(W.HANDLE(cam.j.h), C.byref(code))
                if code.value != 259: break
            time.sleep(.08); continue
        r = W.RECT(); U.GetClientRect(f, C.byref(r)); o = W.POINT(0, 0); U.ClientToScreen(f, C.byref(o)); w, H = r.right, r.bottom
        if w < 300 or H < 200: time.sleep(.1); continue
        if not d or (d.w, d.h) != (w, H):
            if d: d.ferme()
            d = Dessin(w, H)
        p = cam.corps() or v[:3]; c.avance(p); m = math.dist(p, c.but)
        if m < 350: arrive = True
        if arrive and m > 1800: dire({'fini': 1}); break
        if t - tr > (3 if c.L else 6) and not arrive and (c.ecart > 1200 or not c.L): tr = t; dire({'recalcul': [round(x) for x in p]})
        d.vide(); dessiner(d, c, v, p, t); G.GdiFlush()
        U.UpdateLayeredWindow(h, None, C.byref(o), C.byref(SZ(w, H)), d.dc, C.byref(W.POINT(0, 0)), 0, C.byref(BF(0, 0, 255, 1)), 2)
        if not vu: U.SetWindowPos(h, V(-1), 0, 0, 0, 0, 0x53); vu = True
        durees.append(time.perf_counter() - t)
        if t - bilan > 5 and '-v' in sys.argv: durees.sort(); dire({'images': round(len(durees) / (t - bilan)), 'ms': round(1000 * sum(durees) / len(durees), 2), 'pire': round(1000 * durees[-1], 1)})
        if t - bilan > 5: bilan = t; durees = []
        DW.DwmFlush()
        while time.perf_counter() - t < .0125: DW.DwmFlush()
if __name__ == '__main__':
    try: main()
    except RuntimeError as e: dire({'erreur': str(e)})
