"""Pose le repère du joueur dans Grounded 2 comme il le ferait lui-même : ouvre la carte (M), vise, appuie sur T, referme.
Le jeu est seulement LU (mémoire en lecture seule) ; les touches et la souris passent par Windows, et seulement si le jeu est au premier plan.
Le moindre mouvement de souris du joueur arrête tout. Usage : placer.py X Y"""
import ctypes as C, ctypes.wintypes as W, json, sys, time, struct
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import direct as D
U = C.WinDLL('user32', use_last_error=True); K = C.WinDLL('kernel32')
try: U.SetProcessDpiAwarenessContext(C.c_void_p(-4))
except Exception: pass
class MI(C.Structure): _fields_ = [('dx', W.LONG), ('dy', W.LONG), ('data', W.DWORD), ('flags', W.DWORD), ('time', W.DWORD), ('extra', C.c_size_t)]
class KI(C.Structure): _fields_ = [('vk', W.WORD), ('scan', W.WORD), ('flags', W.DWORD), ('time', W.DWORD), ('extra', C.c_size_t)]
class UN(C.Union): _fields_ = [('m', MI), ('k', KI)]
class IN(C.Structure): _fields_ = [('type', W.DWORD), ('u', UN)]
class CI(C.Structure): _fields_ = [('cb', W.DWORD), ('flags', W.DWORD), ('h', W.HANDLE), ('p', W.POINT)]
U.GetForegroundWindow.restype = W.HWND; U.SetForegroundWindow.argtypes = U.IsIconic.argtypes = [W.HWND]; U.ShowWindow.argtypes = [W.HWND, C.c_int]
U.GetWindowThreadProcessId.argtypes = [W.HWND, C.POINTER(W.DWORD)]; U.GetClientRect.argtypes = [W.HWND, C.POINTER(W.RECT)]; U.ClientToScreen.argtypes = [W.HWND, C.POINTER(W.POINT)]
U.SendInput.argtypes = [W.UINT, C.POINTER(IN), C.c_int]; PROC = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM); U.EnumWindows.argtypes = [PROC, W.LPARAM]
T0 = time.time(); BAVARD = '-v' in sys.argv
def dit(*a):
    if BAVARD: print(round(time.time() - T0, 2), *a, file=sys.stderr, flush=True)
class Stop(Exception): pass

class Main:
    def __init__(s):
        try: s.j = D.Jeu()
        except Exception: raise Stop('Le jeu n’est pas lancé.')
        s.pid = K.GetProcessId(W.HANDLE(s.j.h)); s.pos = s.moi = None; L = []
        def f(h, _):
            p = W.DWORD(); U.GetWindowThreadProcessId(h, C.byref(p))
            if p.value == s.pid and U.IsWindowVisible(h):
                n = C.create_unicode_buffer(64); U.GetClassNameW(h, n, 64)
                if n.value == 'UnrealWindow': L.append(h)
            return True
        U.EnumWindows(PROC(f), 0)
        if not L: raise Stop('Fenêtre du jeu introuvable.')
        s.h = L[0]; P = D.P; w = s.j.monde(); s.gs = s.j.ptr(w + P['World']['GameState']) if w else 0
        if not s.gs or not s.j.est(s.gs, 'SurvivalGameState'): raise Stop('Aucune partie n’est ouverte dans le jeu.')
    def reperes(s):
        P = D.P; d, n = s.j.tab(s.gs + P['GameStateBase']['PlayerArray'])
        return {(r['n'], i if not r['n'] else 0): tuple(r['p']) for i, r in enumerate(s.j.reperes(s.gs, d, n))}
    def devant(s): return U.GetForegroundWindow() == s.h
    def envoie(s, *L):
        if not s.devant(): raise Stop('Le jeu n’est plus au premier plan.')
        a = (IN * len(L))(*L); U.SendInput(len(L), a, C.sizeof(IN))
    def touche(s, c):
        v = ord(c); sc = U.MapVirtualKeyW(v, 0); k = lambda f: IN(1, UN(k=KI(v, sc, f, 0, 0)))
        s.libre(); s.envoie(k(0)); time.sleep(.06); a = (IN * 1)(k(2)); U.SendInput(1, a, C.sizeof(IN))
    def curseur(s):
        c = CI(); c.cb = C.sizeof(c); U.GetCursorInfo(C.byref(c)); return bool(c.flags & 1), (c.p.x, c.p.y)
    def libre(s):  # le joueur a-t-il repris la souris ?
        if s.pos and max(abs(a - b) for a, b in zip(s.curseur()[1], s.pos)) > 6: raise Stop('Arrêté : la souris a bougé.')
    def cadre(s):
        r = W.RECT(); U.GetClientRect(s.h, C.byref(r)); p = W.POINT(0, 0); U.ClientToScreen(s.h, C.byref(p)); return p.x, p.y, r.right, r.bottom
    def souris(s, x, y):
        s.libre(); X, Y, w, h = s.cadre(); x = round(X + x); y = round(Y + y); g = U.GetSystemMetrics; vx, vy, vw, vh = g(76), g(77), g(78), g(79)
        s.pos = None
        for q in (3, 0): s.envoie(IN(0, UN(m=MI(int(((x + q - vx) * 65536 + 32768) // vw), int(((y - vy) * 65536 + 32768) // vh), 0, 0xC001, 0, 0)))); time.sleep(.03)
        s.pos = (x, y)
    def molette(s, n): s.libre(); s.envoie(IN(0, UN(m=MI(0, 0, (120 * n) & 0xffffffff, 0x0800, 0, 0))))
    def attend(s, f, t):
        a = time.time()
        while time.time() - a < t:
            r = f()
            if r: return r
            time.sleep(.03)
        return None
    def premier(s):
        if s.devant(): return False
        a = (IN * 2)(IN(1, UN(k=KI(0x12, 0, 0, 0, 0))), IN(1, UN(k=KI(0x12, 0, 2, 0, 0)))); U.SendInput(2, a, C.sizeof(IN))  # autorise le changement de fenêtre
        if U.IsIconic(s.h): U.ShowWindow(s.h, 9)
        U.SetForegroundWindow(s.h)
        if not s.attend(s.devant, 4): raise Stop('Impossible de passer sur le jeu : reviens dessus puis réessaie.')
        time.sleep(1.2); return True
    def bouton(s, f): s.envoie(IN(0, UN(m=MI(0, 0, 0, f, 0, 0))))
    def tire(s, d):  # fait glisser la carte de d pixels (complexe : x + iy)
        _, _, w, h = s.cadre(); n = max(6, int(abs(d) / 45)); o = complex(w * .6, h * .5) - d / 2; s.souris(o.real, o.imag); time.sleep(.04); s.bouton(2)
        try:
            for i in range(1, n + 1): s.pos = None; q = o + d * i / n; s.souris(q.real, q.imag)
            time.sleep(.06)
        finally: a = (IN * 1)(IN(0, UN(m=MI(0, 0, 0, 4, 0, 0)))); U.SendInput(1, a, C.sizeof(IN))  # ne jamais laisser le bouton enfoncé
        time.sleep(.2); c = s.curseur(); s.pos = c[1]; dit('glisse', d, 'curseur', c)
    def pose(s):  # T pose le repère au centre de la vue ; renvoie où il est tombé
        for _ in range(3):
            time.sleep(.08); av = s.reperes(); s.touche('T')
            def change():
                ap = s.reperes()
                for k, p in ap.items():
                    if s.moi in (None, k) and (not av.get(k) or av[k][:2] != p[:2]): return k, p
                return ('', None) if any(k not in ap for k in av if s.moi in (None, k)) else None
            r = s.attend(change, 4); dit('T ->', r)
            if r and r[1]: s.moi = r[0]; return complex(-r[1][1], r[1][0])
        raise Stop('Le jeu n’a pas pris le repère.')
def placer(m, X, Y):
    m.premier()
    if m.curseur()[0]: raise Stop('Un menu est ouvert dans le jeu : ferme-le puis réessaie.')
    for _ in range(2):
        m.touche('M')
        if m.attend(lambda: m.curseur()[0], 1.8): break
    else: raise Stop('La carte du jeu ne s’est pas ouverte.')
    ouverte = True
    try:
        time.sleep(.55); m.pos = m.curseur()[1]; _, _, w, h = m.cadre(); but = complex(-Y, X)
        m.souris(w * .6, h * .5)
        for _ in range(25): m.molette(-1); time.sleep(.02)
        time.sleep(.5)
        z = m.pose(); e = abs(but - z) / 100; dit('départ', z, e)
        if e > 2:
            u = (but - z) / abs(but - z); d = -200 * u; m.tire(d); z1 = m.pose()
            if z1 == z: raise Stop('La carte du jeu n’a pas bougé.')
            a = -d / (z1 - z); dit('échelle', a, 'hauteur', h); z = z1
            if abs(a.imag) > .25 * abs(a) or a.real <= 0: raise Stop('La carte du jeu n’est pas affichée comme prévu.')
            a = complex(abs(a), 0); proche = 1e9
            for k in range(5):
                d = -a * (but - z); e = abs(but - z) / 100; dit('reste', e, 'm', d)
                if e < 2 or abs(d) < 1.5 or e > proche * .8: break
                proche = e
                while abs(d) >= 1:
                    f = min(1, w * .5 / max(abs(d.real), 1), h * .5 / max(abs(d.imag), 1)); m.tire(d * f); d -= d * f
                z = m.pose()
        time.sleep(.1); e = abs(z - but) / 100
        if e > 25: raise Stop('Cet endroit n’est pas sur la carte ouverte dans le jeu : ton repère est resté à %d m.' % e)
        return round(e, 1)
    except Stop as e:
        if 'souris' in str(e): ouverte = False  # le joueur a repris la main : on ne touche plus à rien
        raise
    finally:
        if ouverte and m.devant() and m.curseur()[0]:
            m.pos = None; m.touche('M')

if __name__ == '__main__':
    try: sys.stdout.reconfigure(encoding='utf-8')
    except Exception: pass
    try: r = {'ecart': placer(Main(), float(sys.argv[1]), float(sys.argv[2]))}
    except Stop as e: r = {'erreur': str(e)}
    except Exception as e: r = {'erreur': 'Le repère n’a pas pu être posé.', 'detail': repr(e)}
    print(json.dumps(r, ensure_ascii=False))
