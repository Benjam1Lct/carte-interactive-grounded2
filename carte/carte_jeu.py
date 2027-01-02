"""Montre notre carte par-dessus celle du jeu quand le joueur l'ouvre (touche M), et la cache quand il la ferme.
Le jeu est seulement LU (quelle fenêtre est ouverte). Aucune touche, aucun clic ne lui est envoyé ; ceux faits sur notre carte sont retenus (demandé le 01/01/2027).
Le clavier reste au jeu, sauf pendant qu'on écrit dans un champ de la carte : les lettres vont alors au champ (classe Clavier).
Lancé par la carte quand « Carte dans le jeu » est activé (Réglages) ; s'arrête avec elle, ou avec le jeu.
La carte est une image posée comme le guide : le jeu en vrai plein écran plante (DLSS) dès qu'une vraie fenêtre l'en fait sortir."""
import base64, collections, ctypes as C, ctypes.wintypes as W, json, math, os, re, socket, struct, subprocess, sys, threading, time, unicodedata, urllib.request, uuid
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import direct as D
U = C.WinDLL('user32', use_last_error=True); G = C.WinDLL('gdi32'); KN = C.WinDLL('kernel32'); P = D.P
U.SetProcessDpiAwarenessContext(C.c_void_p(-4))
SUITE = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
def sig(f, r, *a): f.restype = r; f.argtypes = list(a)
sig(U.GetForegroundWindow, W.HWND); sig(U.GetWindowThreadProcessId, W.DWORD, W.HWND, C.POINTER(W.DWORD)); sig(U.EnumWindows, W.BOOL, SUITE, W.LPARAM)
sig(U.GetClassNameW, C.c_int, W.HWND, W.LPWSTR, C.c_int); sig(U.FindWindowExW, W.HWND, W.HWND, W.HWND, W.LPCWSTR, W.LPCWSTR); sig(U.GetWindowRect, W.BOOL, W.HWND, C.POINTER(W.RECT))
sig(U.GetClientRect, W.BOOL, W.HWND, C.POINTER(W.RECT)); sig(U.ClientToScreen, W.BOOL, W.HWND, C.POINTER(W.POINT)); sig(U.ShowWindow, W.BOOL, W.HWND, C.c_int); sig(U.IsWindow, W.BOOL, W.HWND); sig(U.IsWindowVisible, W.BOOL, W.HWND)
sig(U.SetWindowPos, W.BOOL, W.HWND, C.c_void_p, C.c_int, C.c_int, C.c_int, C.c_int, W.UINT); sig(U.SetWindowRgn, C.c_int, W.HWND, C.c_void_p, W.BOOL); sig(G.CreateRectRgn, C.c_void_p, *[C.c_int] * 4)
sig(U.GetWindowLongPtrW, C.c_ssize_t, W.HWND, C.c_int); sig(U.SetWindowLongPtrW, C.c_ssize_t, W.HWND, C.c_int, C.c_ssize_t)
def dit(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def pid(h): p = W.DWORD(); U.GetWindowThreadProcessId(h, C.byref(p)); return p.value
def rect(h): r = W.RECT(); U.GetWindowRect(h, C.byref(r)); return r

class Menu:  # quelle fenêtre du jeu est ouverte, et sur quel onglet
    def __init__(s): s.j = D.Jeu(); s.pid = KN.GetProcessId(W.HANDLE(s.j.h)); s.cl = {}; s.gi = 0; s.t = 0; s.th = (0, None)
    def props(s, o):  # les champs d'un objet et leur place, d'après la description que le jeu en garde
        j = s.j; k = c = j.ptr(o + D.CLASSE)
        if c in s.cl: return s.cl[c]
        R = {}
        while k:
            f = j.ptr(k + 0x50); n = 0
            while f and n < 1500:
                b = j.lire(f + 0x44, 4)
                if b: R.setdefault(j.nom(f + 0x20), struct.unpack('<i', b)[0])
                f = j.ptr(f + 0x18); n += 1
            k = j.ptr(k + D.SUPER)
        if R: s.cl[c] = R
        return R
    def classe(s, o): return s.j.nom(s.j.ptr(o + D.CLASSE) + 24)
    def lit(s):  # (fenêtres ouvertes, onglet du menu) ; None si le jeu n'est pas prêt
        j = s.j
        if not s.gi or time.time() - s.t > 5: w = j.monde(); s.gi = j.ptr(w + P['World']['OwningGameInstance']) if w else 0; s.t = time.time()
        if not s.gi: return None
        o = s.props(s.gi).get('WidgetManager'); wm = j.ptr(s.gi + o) if o else 0
        if not wm: return None
        R = s.props(wm); a, n = j.tab(wm + R['WindowStack']) if 'WindowStack' in R else (0, 0); L = []
        for i in range(min(n, 20)): x = j.ptr(a + 8 * i); L.append(s.classe(x) if x else '')
        return L, s.onglet(j.ptr(a + 8 * (n - 1))) if L and 'InGameMenu' in L[-1] else ''
    def onglet(s, x):  # l'onglet réellement montré, pas le dernier utilisé
        j = s.j; Q = s.props(x); w = j.ptr(x + Q['Tabs']) if 'Tabs' in Q else 0
        if not w: return ''
        R = s.props(w); b = j.lire(w + R['ActiveWidgetIndex'], 4); a, n = j.tab(w + R['Slots']); i = struct.unpack('<i', b)[0] if b else -1
        if not 0 <= i < min(n, 30): return ''
        o = j.ptr(a + 8 * i); y = j.ptr(o + s.props(o)['Content']) if o else 0; return s.classe(y) if y else ''
    def jauges(s):  # l'heure et les jauges telles que le menu ouvert les montre à cet instant ; None si on ne sait pas les lire
        j = s.j
        try:
            wm = j.ptr(s.gi + s.props(s.gi)['WidgetManager']); a, n = j.tab(wm + s.props(wm)['WindowStack']); x = j.ptr(a + 8 * (n - 1)) if 0 < n < 20 else 0
            if 'InGameMenu' not in s.classe(x): return None
            def va(o, *L):
                for c in L: o = j.ptr(o + s.props(o)[c])
                return o
            def f(o, c, t='<f'): return struct.unpack(t, j.lire(o + s.props(o)[c], struct.calcsize(t)))[0]
            def alerte(o, *L): return any('on' for c in L if c in s.props(o) and f(j.ptr(o + s.props(o)[c]), 'Visibility', '<B') not in (1, 2))  # 1, 2 : le jeu la cache
            i = va(x, 'SCABFrame', 'PlayerInfo'); S = va(i, 'WBP_PlayerSurvivals'); E, F = va(S, 'Inv_WaterFill'), va(S, 'Inv_FoodFill'); H, T = va(i, 'WBP_Health'), va(i, 'WBP_Stamina')
            r = {'eau': f(E, 'CurrentDisplayedThirst'), 'faim': f(F, 'CurrentDisplayedHunger'), 'aEau': alerte(E, 'WarningCircle'), 'aFaim': alerte(F, 'WarningCircle'),
                 'vie': [f(va(H, 'UI_HealthFill_Horizontal'), 'CurrentDisplayedHealth'), f(va(H, 'UI_HealthTickDown_Horizontal'), 'CurrentDisplayedHealth'), f(H, 'MaxHealth', '<d'), alerte(H, 'HealthSuperDanger')],
                 'en': [f(va(T, 'UI_StaminaFill_Horizontal'), 'CurrentDisplayedStamina'), f(va(T, 'UI_EnergyFillTickDown_Horizontal'), 'CurrentDisplayedStamina'), f(T, 'MaxStamina', '<d'), False]}
            g = j.ptr(j.monde() + P['World']['GameState']); c = va(g, 'CalendarComponent'); t = f(c, 'CurrentTime', '<d') / 60 + 60 * f(c, 'StartGameHour', '<i')
            if not 0 <= t < 1e8 or not all(-.1 <= v <= 1.5 for v in (r['eau'], r['faim'], *r['vie'][:2], *r['en'][:2])) or not all(10 <= v[2] <= 2000 for v in (r['vie'], r['en'])): return None
            r['h'] = [int(t // 60 % 24), int(t % 60)]; return json.loads(json.dumps(r), parse_float=lambda v: round(float(v), 4))
        except (KeyError, TypeError, struct.error): return None
    def bit(s, o, c):  # un oui/non rangé avec d'autres dans le même octet
        j = s.j; k = j.ptr(o + D.CLASSE)
        while k:
            f = j.ptr(k + 0x50); n = 0
            while f and n < 1500:
                if j.nom(f + 0x20) == c: return bool(j.lire(o + s.props(o)[c], 1)[0] & j.lire(f + 0x72, 1)[0])
                f = j.ptr(f + 0x18); n += 1
            k = j.ptr(k + D.SUPER)
        raise KeyError(c)
    def scab(s, o):  # les couleurs du S.C.A.B. équipé (o : l'état de ce joueur), lues dans le thème que le jeu applique à ses menus ; None si illisibles
        j = s.j
        try:
            k = j.ptr(o + s.props(o)['CurrentUITheme'])
            if not k or k == s.th[0]: return s.th[1] if k else None
            b = j.lire(k, 0x200); d = next(x for x in struct.unpack('<64Q', b) if x and j.ptr(x + D.CLASSE) == k); c = k; S = 0  # d : les valeurs du thème ; S : la description de sa liste de couleurs
            while c and not S:
                f = j.ptr(c + 0x50); n = 0
                while f and n < 200 and not S: S = j.ptr(f + 0x70) if j.nom(f + 0x20) == 'GlobalColorList' else 0; f = j.ptr(f + 0x18); n += 1
                c = j.ptr(c + D.SUPER)
            a = d + s.props(d)['GlobalColorList']; f = j.ptr(S + 0x50); R = {}; n = 0
            while f and n < 400: R[re.sub(r'_\d+_[0-9A-F]{32}$', '', j.nom(f + 0x20))] = struct.unpack('<i', j.lire(f + 0x44, 4))[0]; f = j.ptr(f + 0x18); n += 1
            def h(q):
                v = struct.unpack('<3f', j.lire(a + R[q], 12))
                if not all(0 <= x <= 1.01 for x in v): raise KeyError(q)
                return '#' + ''.join(f'{min(255, round(255 * (12.92 * x if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055))):02x}' for x in v)
            s.th = k, [h(q) for q in ('SCABosAccentOne', 'HeaderText', 'Selected', 'GlobalBG', 'Augusta_BgPopups', 'Augusta_PanelSelectionBg', 'Augusta_InventoryGearOutlineText', 'Augusta_MapColorBg')]; dit('couleurs du S.C.A.B. :', j.nom(k + 24)); return s.th[1]
        except (KeyError, TypeError, struct.error, StopIteration): return None
    def perso(s):  # ce que la carte du jeu sait de ce joueur : se montre-t-il aux autres, a-t-il posé un point ; None si illisible
        j = s.j
        try:
            a, n = j.tab(s.gi + s.props(s.gi)['LocalPlayers']); o = j.ptr(a) if n > 0 else 0
            for c in ('PlayerController', 'PlayerState'): o = j.ptr(o + s.props(o)[c])
            a, l = j.tab(o + P['PlayerState']['PlayerNamePrivate']); moi = j.lire(a, 2 * l - 2).decode('utf-16le') if 1 < l < 64 else None
            g = j.ptr(j.monde() + P['World']['GameState']); d, n = j.tab(g + P['GameStateBase']['PlayerArray'])
            return {'scab': s.scab(o), 'vu': s.bit(o, 'bShowMyMarkers'), 'pt': next((r['p'] for r in j.reperes(g, d, n) if r['n'] == moi), None)}
        except (KeyError, TypeError, struct.error, IndexError): return None
    def carte(s):
        v = s.lit(); return bool(v and v[1].startswith('UI_Map')), v

sig(KN.CreateToolhelp32Snapshot, C.c_void_p, W.DWORD, W.DWORD); sig(KN.Process32FirstW, W.BOOL, C.c_void_p, C.c_void_p); sig(KN.Process32NextW, W.BOOL, C.c_void_p, C.c_void_p); sig(KN.CloseHandle, W.BOOL, C.c_void_p)
sig(KN.OpenProcess, C.c_void_p, W.DWORD, W.BOOL, W.DWORD); sig(KN.SetPriorityClass, W.BOOL, C.c_void_p, W.DWORD); sig(G.D3DKMTSetProcessSchedulingPriorityClass, C.c_long, C.c_void_p, C.c_int)
class Page:
    """Notre carte dans un Edge SANS fenêtre : rien à activer, rien qui puisse faire sortir le jeu du plein écran.
    La page est assemblée par le processeur (--disable-gpu-compositing, et web/plat.js) : par la carte graphique, prise par le jeu, chaque image attendait son tour derrière les siennes (mesuré : trous de 90 à 600 ms)."""
    def __init__(s, url, w, h, ech=1):
        exe = next(p for p in (os.path.join(os.environ.get(v, ''), r'Microsoft\Edge\Application\msedge.exe') for v in ('ProgramFiles(x86)', 'ProgramFiles')) if os.path.exists(p))
        dos = os.path.join(ICI, 'donnees-navigateur'); port = os.path.join(dos, 'DevToolsActivePort')
        if os.path.exists(port): os.remove(port)
        s.p = subprocess.Popen([exe, '--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dos, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--hide-scrollbars', '--disable-gpu-compositing', f'--force-device-scale-factor={ech}', f'--window-size={math.ceil(w / ech)},{math.ceil(h / ech)}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=0x08000000)
        s.n = 0; s.brut = None; s.neuf = threading.Event(); s.num = 0; s.mort = False; s.ecrit = s.laisse = False; s.rep = {}; s.v = threading.Lock(); s.on = False
        try:
            fin = time.time() + 20; t = None
            while time.time() < fin and not t:
                time.sleep(.1)
                try: pt = int(open(port).readline()); t = next(x for x in json.load(urllib.request.urlopen(f'http://127.0.0.1:{pt}/json', timeout=2)) if x['type'] == 'page')
                except (OSError, ValueError, StopIteration): t = None
            if not t: raise RuntimeError('la page de la carte ne s’est pas ouverte')
            s.k = socket.create_connection(('127.0.0.1', pt), 5); s.k.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); s.k.sendall(f"GET {t['webSocketDebuggerUrl'].split(str(pt), 1)[1]} HTTP/1.1\r\nHost: 127.0.0.1:{pt}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
            s.f = s.k.makefile('rb'); assert b'101' in s.f.readline()
            while s.f.readline() not in (b'\r\n', b''): pass
            s.k.settimeout(None); threading.Thread(target=s.ecoute, daemon=True).start()
            s.dit('Page.enable'); s.dit('Runtime.enable'); s.dit('Runtime.addBinding', name='ecritDansJeu'); s.taille(w, h, ech); s.dit('Emulation.setFocusEmulationEnabled', enabled=True); s.dit('Page.navigate', url=url)
        except BaseException: s.ferme(); raise
    def taille(s, w, h, ech): s.w, s.h, s.ech = w, h, ech; i = s.demande('Browser.getWindowForTarget'); i and s.demande('Browser.setWindowBounds', windowId=i['windowId'], bounds={'width': math.ceil(w / ech), 'height': math.ceil(h / ech)}); s.dit('Emulation.setDeviceMetricsOverride', width=math.ceil(w / ech), height=math.ceil(h / ech), deviceScaleFactor=ech, mobile=False)
    def dit(s, m, **p):
        with s.v:
            s.n += 1; b = json.dumps({'id': s.n, 'method': m, 'params': p}).encode(); n = len(b); q = os.urandom(4)
            t = bytes([0x81, 0x80 | n]) if n < 126 else bytes([0x81, 0xFE]) + struct.pack('>H', n)
            try: s.k.sendall(t + q + bytes(x ^ q[i & 3] for i, x in enumerate(b)))
            except OSError: s.mort = True
            return s.n
    def demande(s, m, **p):
        n = s.dit(m, **p); fin = time.time() + 3
        while n not in s.rep and time.time() < fin and not s.mort: time.sleep(.005)
        return s.rep.pop(n, None)
    def ecoute(s):
        b = b''
        try:
            while True:
                a = s.f.read(2); n = a[1] & 127
                if n == 126: n = struct.unpack('>H', s.f.read(2))[0]
                elif n == 127: n = struct.unpack('>Q', s.f.read(8))[0]
                d = s.f.read(n)
                if a[0] & 15 == 8: break
                if a[0] & 15 > 2: continue
                b = b + d if b else d
                if not a[0] & 128: continue
                if b.startswith(b'{"method":"Page.screencastFrame"'):  # une image : on répond tout de suite, elle sera décodée ailleurs
                    i = b.index(b'"data":"') + 8; k = b.index(b'"', i); s.dit('Page.screencastFrameAck', sessionId=int(re.search(rb'"sessionId":(\d+)', b[k:])[1])); s.brut = b[i:k]; s.num += 1; s.neuf.set(); b = b''; continue
                o = json.loads(b); b = b''
                if o.get('method') == 'Runtime.bindingCalled': s.recu(o['params']['payload'])  # un champ de texte est actif ou non (web/dansjeu.js)
                elif 'id' in o and 'result' in o and o['result']: s.rep[o['id']] = o['result']
        except (OSError, IndexError, struct.error, ValueError): pass
        s.mort = True
    def recu(s, t):
        if t in ('perso', 'point', 'retour'): s.laisse = t != 'retour'  # il veut se servir de la carte du jeu un instant
        else: s.ecrit = t == '1'
    def passe_avant(s):  # le jeu occupe toute la carte graphique : sans ça, notre page n'est dessinée qu'après lui
        class PE(C.Structure): _fields_ = [('n', W.DWORD), ('u', W.DWORD), ('pid', W.DWORD), ('t', C.c_size_t), ('m', W.DWORD), ('th', W.DWORD), ('pere', W.DWORD), ('b', C.c_long), ('f', W.DWORD), ('exe', C.c_wchar * 260)]
        h = KN.CreateToolhelp32Snapshot(2, 0); e = PE(C.sizeof(PE)); L = [s.p.pid]; ok = KN.Process32FirstW(h, C.byref(e))
        while ok:
            if e.pere == s.p.pid and e.exe.lower() == 'msedge.exe': L.append(e.pid)
            ok = KN.Process32NextW(h, C.byref(e))
        KN.CloseHandle(h); r = []
        for i in L:
            p = KN.OpenProcess(0x1200, False, i)
            if p: KN.SetPriorityClass(p, 0x8000); r.append(next((v for v in (4, 3) if G.D3DKMTSetProcessSchedulingPriorityClass(p, v) == 0), 0)); KN.CloseHandle(p)
        return r
    def montre(s): s.on = True; s.dit('Page.setWebLifecycleState', state='active'); s.net = None; s.nettete(True)
    def nettete(s, oui):  # en mouvement, des images plus légères donc plus nombreuses ; à l'arrêt, la pleine qualité
        if oui == s.net: return
        if s.net is not None: s.dit('Page.stopScreencast')
        s.net = oui; s.dit('Page.startScreencast', format='jpeg', quality=90 if oui else 68, maxWidth=s.w + 4, maxHeight=s.h + 4)  # l'échelle de Windows peut donner un ou deux points de trop : ils sont coupés au décodage
    def cache(s): s.on = False; s.ecrit = False; s.dit('Runtime.evaluate', expression='document.activeElement?.blur()'); s.dit('Page.stopScreencast'); s.dit('Page.setWebLifecycleState', state='frozen')  # ne consomme presque plus rien
    def souris(s, t, x, y, b='none', bs=0, **p): s.dit('Input.dispatchMouseEvent', type=t, x=x / s.ech, y=y / s.ech, button=b, buttons=bs, **p)
    def touche(s, t):  # une lettre, ou une touche d'édition
        if isinstance(t, str): return s.dit('Input.insertText', text=t)
        n, vk, ctrl = t; p = {'key': n, 'code': n, 'windowsVirtualKeyCode': vk, 'modifiers': 2 if ctrl else 0}
        s.dit('Input.dispatchKeyEvent', type='rawKeyDown', **p, **({'commands': ['selectAll']} if n == 'a' else {})); s.dit('Input.dispatchKeyEvent', type='keyUp', **p)
    def ferme(s):
        s.mort = True
        if s.p.poll() is None: s.p.terminate()

class SZ(C.Structure): _fields_ = [('x', C.c_long), ('y', C.c_long)]
class BF(C.Structure): _fields_ = [(k, C.c_ubyte) for k in 'abcd']
class BI(C.Structure): _fields_ = [('n', W.DWORD), ('w', C.c_long), ('h', C.c_long), ('p', W.WORD), ('b', W.WORD), ('r', W.DWORD * 6)]
class RID(C.Structure): _fields_ = [('p', W.USHORT), ('u', W.USHORT), ('f', W.DWORD), ('h', W.HWND)]
class CI(C.Structure): _fields_ = [('n', W.DWORD), ('f', W.DWORD), ('c', C.c_void_p), ('p', W.POINT)]
V = C.c_void_p; I = C.c_int; GP = C.WinDLL('gdiplus'); SW = C.WinDLL('shlwapi')
sig(U.CreateWindowExW, W.HWND, W.DWORD, W.LPCWSTR, W.LPCWSTR, W.DWORD, I, I, I, I, W.HWND, V, V, V); sig(U.UpdateLayeredWindow, W.BOOL, W.HWND, V, V, V, V, V, W.DWORD, V, W.DWORD); sig(U.DestroyWindow, W.BOOL, W.HWND)
sig(U.PeekMessageW, W.BOOL, V, W.HWND, W.UINT, W.UINT, W.UINT); sig(U.GetRawInputData, W.UINT, V, W.UINT, V, V, W.UINT); sig(U.RegisterRawInputDevices, W.BOOL, V, W.UINT, W.UINT); sig(U.GetAsyncKeyState, C.c_short, I)
sig(G.CreateCompatibleDC, V, V); sig(G.CreateDIBSection, V, V, V, W.UINT, V, V, W.DWORD); sig(G.SelectObject, V, V, V); sig(G.DeleteObject, W.BOOL, V); sig(SW.SHCreateMemStream, V, C.c_char_p, W.UINT)
sig(GP.GdipCreateBitmapFromStream, I, V, V); sig(GP.GdipCreateFromHDC, I, V, V); sig(GP.GdipDrawImageRectI, I, V, V, I, I, I, I); sig(GP.GdipDisposeImage, I, V); sig(GP.GdipDeleteGraphics, I, V); sig(GP.GdipFlush, I, V, I); sig(GP.GdipSetCompositingMode, I, V, I); sig(GP.GdipSetInterpolationMode, I, V, I)
sig(GP.GdipCreateBitmapFromFile, I, C.c_wchar_p, V); sig(GP.GdipCreateBitmapFromScan0, I, I, I, I, I, V, V); sig(GP.GdipGetImageGraphicsContext, I, V, V); sig(GP.GdipDrawImageRectRectI, I, V, V, *[I] * 9, V, V, V)
sig(GP.GdipCreateSolidFill, I, W.DWORD, V); sig(GP.GdipFillPolygon2I, I, V, V, V, I); sig(GP.GdipDeleteBrush, I, V); sig(GP.GdipSetPixelOffsetMode, I, V, I)
sig(U.GetDC, V, W.HWND); sig(U.ReleaseDC, I, W.HWND, V); sig(G.DeleteDC, W.BOOL, V); sig(G.BitBlt, W.BOOL, V, I, I, I, I, V, I, I, W.DWORD)
GP.GdiplusStartup(C.byref(V()), (C.c_ulong * 6)(1), None)
# ce qui reste au jeu pour la souris, et qu'on laisse voir quand on ne sait pas le redessiner (web/jauges.js) : heure, nom de l'onglet, jauges, bouton Fermer (sur un écran de 1920 x 1200 ; ancrés à un coin)
GARDE = [('hg', [(0, 0), (424, 0), (416, 24), (391, 62), (380, 70), (0, 70)]), ('hd', [(-572, 0), (-560, 24), (-533, 62), (-520, 70), (-230, 70), (-230, 0)]),
         ('bg', [(0, -196), (34, -190), (104, -156), (114, -146), (122, -124), (494, -124), (508, -118), (518, -92), (527, -18), (527, 0), (0, 0)]), ('bd', [(-214, -112), (-208, -118), (-54, -118), (-48, -112), (-48, -60), (-54, -54), (-208, -54), (-214, -60)])]
def surface(w, h, bits): b = V(); g = V(); GP.GdipCreateBitmapFromScan0(w, h, 4 * w, 0xE200B, bits, C.byref(b)); GP.GdipGetImageGraphicsContext(b, C.byref(g)); return b, g
def bandeau(w, h):  # toute la place au jeu, sauf une consigne en haut (web/dansjeu.js, #laisse)
    k = min(w / 1920, h / 1080); a, b, c, d = round(w / 2 - 430 * k), round(w / 2 + 430 * k), round(84 * k), round(196 * k); v = b'\xff' * w
    return v * c + (b'\xff' * a + bytes(b - a) + b'\xff' * (w - b)) * (d - c) + v * (h - d)
def masque(w, h, garde=True):  # 0 = visible, 255 = laissé au jeu (le cadre seul sans « garde ») ; le cadre est l'image même du jeu, étirée comme il le fait
    k = min(w / 1920, h / 1080); m = C.create_string_buffer(4 * w * h); b, g = surface(w, h, m); f = V()
    if GP.GdipCreateBitmapFromFile(os.path.join(ICI, 'web', 'jeu', 'frame.png'), C.byref(f)): raise RuntimeError('image du cadre absente')
    GP.GdipSetPixelOffsetMode(g, 4); X = [0, round(250 * k), w - round(270 * k), w]; Y = [0, round(290 * k), h - round(154 * k), h]; A = [0, 250, 754, 1024]; B = [0, 290, 870, 1024]
    for i in range(3):
        for j in range(3): GP.GdipDrawImageRectRectI(g, f, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j], A[i], B[j], A[i + 1] - A[i], B[j + 1] - B[j], 2, None, None, None)
    c = V(); GP.GdipCreateSolidFill(0xFFFFFFFF, C.byref(c))
    for o, P in GARDE if garde else (): p = (I * (2 * len(P)))(*[round(v * k) + (h if n % 2 and o[0] == 'b' else w if not n % 2 and o[1] == 'd' else 0) for n, v in enumerate(v for q in P for v in q)]); GP.GdipFillPolygon2I(g, c, p, len(P))
    GP.GdipDeleteBrush(c); GP.GdipDisposeImage(f); GP.GdipDeleteGraphics(g); GP.GdipDisposeImage(b)
    return m.raw[3::4].translate(bytes(255 if v > 200 else 0 for v in range(256)))
# décodeur d'images de Windows (WIC) : celui de GDI+ ne traite qu'une image à la fois, même sur plusieurs fils
OLE = C.WinDLL('ole32'); sig(OLE.CoInitializeEx, C.c_long, V, W.DWORD); sig(OLE.CoCreateInstance, C.c_long, V, V, W.DWORD, V, V); LOC = threading.local()
def guid(t): return uuid.UUID(t).bytes_le
def com(o, i, *a): return C.WINFUNCTYPE(C.c_long, V, *[type(v) if isinstance(v, C._SimpleCData) else V for v in a])(C.cast(C.cast(o, C.POINTER(V))[0], C.POINTER(V))[i])(o, *a)
def libere(*L):
    for o in L:
        if o: com(o, 2)
BGRA = guid('6fddc324-4e03-4bfe-b185-3d77768dc910')
def decode_jpg(jpg, w, h, bits):
    if not hasattr(LOC, 'f'): OLE.CoInitializeEx(None, 0); f = V(); OLE.CoCreateInstance(guid('cacaf262-9370-4615-a13b-9f5539da4c0a'), None, 1, guid('ec5ec8a9-c395-4314-9c77-54d7a935ff70'), C.byref(f)); LOC.f = f
    st = V(SW.SHCreateMemStream(jpg, len(jpg))); d = V(); i = V(); c = V(); a, b = W.UINT(), W.UINT()
    try:
        if com(LOC.f, 4, st, None, W.DWORD(0), C.byref(d)) or com(d, 13, W.UINT(0), C.byref(i)) or com(i, 3, C.byref(a), C.byref(b)) or not (w <= a.value <= w + 4 and h <= b.value <= h + 4): return False
        return com(LOC.f, 10, C.byref(c)) == 0 and com(c, 8, i, BGRA, C.c_int(0), None, C.c_double(0), C.c_int(0)) == 0 and com(c, 7, C.byref((C.c_int * 4)(0, 0, w, h)), W.UINT(4 * w), W.UINT(4 * w * h), bits) == 0
    finally: libere(c, i, d, st)
class Calque:  # même sorte de fenêtre que le guide : un calque posé sur l'écran, que ni la souris ni le clavier ne peuvent toucher
    def __init__(s, page):
        s.h = U.CreateWindowExW(0x080800A8, 'Static', 'Carte Grounded', 0x80000000, 0, 0, 10, 10, None, None, None, None); s.t = None; s.vu = False; s.g = page; s.L = []; s.trou = None; s.v = threading.Lock(); s.vt = threading.Lock(); s.pris = s.montre_ = 0; s.fini = False; s.stop = False; s.garde = None
        U.RegisterRawInputDevices(C.byref(RID(1, 2, 0x100, s.h)), 1, C.sizeof(RID))  # la molette, seulement écoutée
        s.F = [threading.Thread(target=s.decode, daemon=True) for _ in range(3)]  # trois images à la fois : la souris n'attend jamais le décodage
        for f in s.F: f.start()
    def taille(s, w, h, garde=False):  # garde = 'bandeau' : la carte du jeu reste visible et utilisable, seule notre consigne est posée dessus
        if s.t == (w, h) and s.garde == garde: return
        with s.v: s.stop = True
        while any(x['e'] == 1 for x in s.L): time.sleep(.002)
        s.vide(); s.m = bandeau(w, h) if garde == 'bandeau' else masque(w, h); s.pris = s.montre_ = -1; s.garde = garde; vus = s.m if garde else masque(w, h, False)
        for _ in range(6):
            b = BI(40, w, -h, 1, 32); p = V(); dc = G.CreateCompatibleDC(None); n = G.CreateDIBSection(dc, C.byref(b), 0, C.byref(p), None, 0); G.SelectObject(dc, n); s.L.append({'dc': dc, 'bmp': n, 'bits': p, 'e': 0, 'n': 0})  # e : 0 libre, 1 en cours, 2 prête
        s.trou = s.L.pop(); n = bytearray(4 * w * h); m = vus.translate(bytes(255 - v for v in range(256)))
        for i in range(4): n[i::4] = m
        C.memmove(s.trou['bits'], bytes(n), len(n))
        s.t = w, h
        with s.v: s.stop = False
    def vide(s):
        for x in s.L + [s.trou] * bool(s.trou): G.DeleteDC(x['dc']); G.DeleteObject(x['bmp'])
        s.L = []; s.trou = None
    def decode(s):
        g = s.g
        while not s.fini:
            g.neuf.wait(.2); x = None
            with s.v:
                g.neuf.clear()
                if g.num != s.pris and not s.stop:
                    x = next((x for x in s.L if x['e'] == 0), None)
                    if x: x['e'] = 1; x['n'] = s.pris = g.num; b = g.brut
            if not x: time.sleep(.002) if g.num != s.pris else None; continue
            try: ok = s.peint(x, base64.b64decode(b))
            except Exception: ok = False
            x['e'] = 2 if ok else 0
    def peint(s, x, jpg):
        w, h = s.t
        if not decode_jpg(jpg, w, h, x['bits']): return False
        with s.vt: ok = G.BitBlt(x['dc'], 0, 0, w, h, s.trou['dc'], 0, 0, 0x8800C6); G.GdiFlush()  # le menu du jeu reste visible autour ; le pochoir ne sert qu'à un fil à la fois, sinon la découpe échoue
        return bool(ok)  # mal découpée, l'image couvrirait le menu du jeu : on ne la montre pas
    def pose(s, x, y, apres=0):  # montre la dernière image prête, s'il y en a une nouvelle
        P = [k for k in s.L if k['e'] == 2]; k = max(P, key=lambda k: k['n'], default=None); neuf = bool(k and k['n'] > max(s.montre_, apres))
        if neuf:
            U.UpdateLayeredWindow(s.h, None, C.byref(W.POINT(x, y)), C.byref(SZ(*s.t)), k['dc'], C.byref(W.POINT(0, 0)), 0, C.byref(BF(0, 0, 255, 1)), 2); s.montre_ = k['n']
            if not s.vu: U.SetWindowPos(s.h, V(-1), 0, 0, 0, 0, 0x53); s.vu = True
        for k in P: k['e'] = 0
        return neuf
    def dedans(s, x, y): return s.t is None or 0 <= x < s.t[0] and 0 <= y < s.t[1] and not s.m[y * s.t[0] + x]
    def cache(s):
        if s.vu: U.SetWindowPos(s.h, None, 0, 0, 0, 0, 0x97); s.vu = False
    def molette(s):  # crans tournés depuis la dernière fois
        m = W.MSG(); r = 0
        while U.PeekMessageW(C.byref(m), None, 0, 0, 1):
            if m.message == 0xFF:
                b = C.create_string_buffer(64); n = W.UINT(64)
                if U.GetRawInputData(V(m.lParam), 0x10000003, b, C.byref(n), 24) not in (0, 0xFFFFFFFF) and struct.unpack_from('<H', b, 28)[0] & 0x400: r += struct.unpack_from('<h', b, 30)[0]
            U.DefWindowProcW(m.hWnd, m.message, W.WPARAM(m.wParam), W.LPARAM(m.lParam))
        return r
    def ferme(s):
        s.fini = True
        for f in s.F: f.join(1)
        s.vide(); U.DestroyWindow(s.h)
class Bords:
    """Le menu reste à l'écran jusqu'à une demi-seconde après que le jeu l'a fermé. On regarde ce que notre carte lui laisse
    (le bas du cadre, et l'icône Carte de la roue d'onglets) : tant que ça n'a pas changé, le menu est encore là. Quelques lignes de points comparées, rien n'est gardé."""
    Z = {'bas': [(300, 900), (-900, -300)], 'haut': [(-222, -172)]}
    def __init__(s, x, y, w, h, quoi):
        s.x, s.w = x, w; k = min(w / 1920, h / 1080); s.y = y + (h - round(8 * k) if quoi == 'bas' else round(85 * k)); s.z = [[round(v * k) + (w if v < 0 else 0) for v in a] for a in s.Z[quoi]]
        b = BI(40, w, -2, 1, 32); s.p = V(); s.dc = G.CreateCompatibleDC(None); s.bmp = G.CreateDIBSection(s.dc, C.byref(b), 0, C.byref(s.p), None, 0); G.SelectObject(s.dc, s.bmp); s.ref = s.prend()
    def prend(s):
        e = U.GetDC(None)
        try: ok = G.BitBlt(s.dc, 0, 0, s.w, 1, e, s.x, s.y, 0xCC0020); G.GdiFlush()
        finally: U.ReleaseDC(None, e)
        return C.string_at(s.p, 4 * s.w) if ok else None
    def change(s):  # part des points changés (0 à 1), dans la zone qui a le plus changé
        n = s.prend()
        if not n or not s.ref: return 0
        return max(sum(abs(n[i] - s.ref[i]) + abs(n[i + 1] - s.ref[i + 1]) + abs(n[i + 2] - s.ref[i + 2]) > 60 for i in range(4 * a, 4 * b, 4)) / (b - a) for a, b in s.z)
    def ferme(s): G.DeleteDC(s.dc); G.DeleteObject(s.bmp)
def retient():  # petit programme à part, pour que la souris ne ralentisse jamais : retient les clics faits sur notre carte, que celle du jeu recevrait dessous. Mouvements et molette passent toujours. Lit « oui x y w h bandeau », écrit « bouton enfoncé x y »
    CC = C.WINFUNCTYPE(C.c_ssize_t, C.c_int, W.WPARAM, W.LPARAM); sig(U.SetWindowsHookExW, V, I, CC, V, W.DWORD); sig(U.UnhookWindowsHookEx, W.BOOL, V); sig(U.CallNextHookEx, C.c_ssize_t, V, I, W.WPARAM, W.LPARAM); sig(KN.GetModuleHandleW, V, W.LPCWSTR)
    e = {'z': None, 'fin': False}; M = {}; bas = set(); B = {0x201: (0, 1), 0x202: (0, 0), 0x204: (1, 1), 0x205: (1, 0), 0x207: (2, 1), 0x208: (2, 0)}
    def lit():
        for l in sys.stdin:
            o, x, y, w, h, b = map(int, l.split())
            if (w, h, b) not in M: M[w, h, b] = bandeau(w, h) if b else masque(w, h)
            e['z'] = (x, y, w, h, M[w, h, b]) if o else None; U.PostThreadMessageW(moi, 0x400, 0, 0)
        e['fin'] = True; U.PostThreadMessageW(moi, 0x400, 0, 0)
    def recoit(n, w, l):
        if n == 0 and w in B:
            i, b = B[w]; p = C.cast(l, C.POINTER(W.POINT)).contents; z = e['z']; pris = False
            if not b: pris = i in bas; bas.discard(i)  # le bouton lâché va où il a été enfoncé
            elif z: x, y = p.x - z[0], p.y - z[1]; pris = 0 <= x < z[2] and 0 <= y < z[3] and not z[4][y * z[2] + x]; pris and bas.add(i)
            if pris: print(i, b, p.x, p.y, flush=True); return 1
        return U.CallNextHookEx(None, n, w, l)
    fn = CC(recoit); moi = KN.GetCurrentThreadId(); m = W.MSG(); U.PeekMessageW(C.byref(m), None, 0, 0, 0); threading.Thread(target=lit, daemon=True).start(); h = None; KN.SetPriorityClass(V(-1), 0x80); KN.SetThreadPriority(V(-2), 15)
    while not e['fin'] and U.GetMessageW(C.byref(m), None, 0, 0) > 0:
        if e['z'] and not h: h = U.SetWindowsHookExW(14, fn, KN.GetModuleHandleW(None), 0); print('pret' if h else 'refus', flush=True)
        elif not e['z'] and h:
            t = time.time() + 2
            while bas and time.time() < t: U.MsgWaitForMultipleObjects(0, None, False, 30, 0xFF); U.PeekMessageW(C.byref(m), None, 0, 0, 1)
            if not e['z']: U.UnhookWindowsHookEx(h); h = None; bas.clear(); print('libre', flush=True)
    if h: U.UnhookWindowsHookEx(h)
class Clics:  # notre côté de « retient » ; s'il manque, les clics sont seulement lus, comme avant
    def __init__(s): s.p = None; s.file = collections.deque(); s.on = False; s.der = None; s.rates = 0
    def regle(s, oui, x=0, y=0, w=0, h=0, b=False):
        v = f'{oui:d} {x} {y} {w} {h} {b:d}\n'
        if v == s.der and (not s.p or s.p.poll() is None): return
        if not w: return
        if not s.p or s.p.poll() is not None:
            s.on = False
            if s.rates > 3: return
            s.rates += 1; s.p = subprocess.Popen([sys.executable, os.path.abspath(__file__), '--clics'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1, creationflags=0x08000000); threading.Thread(target=s.ecoute, args=(s.p,), daemon=True).start()
        s.der = v
        try: s.p.stdin.write(v); s.p.stdin.flush()
        except OSError: s.on = False
    def ecoute(s, p):
        for l in p.stdout:
            t = l.split()
            if t and t[0].isdigit(): s.file.append(tuple(map(int, t)))
            elif t: s.on = t[0] == 'pret'; t[0] == 'refus' and dit('les clics ne peuvent pas être retenus')
        s.on = False
    def ferme(s):
        if s.p:
            try: s.p.stdin.close(); s.p.wait(3)
            except (OSError, subprocess.TimeoutExpired): s.p.kill()
class Souris:  # suit la souris, et la rejoue dans la page
    def __init__(s): s.p = None; s.b = [False] * 3; s.d = [False] * 3; s.t = 0
    def suit(s, g, x, y, w, h, z, dedans, clics=None):
        o = W.POINT(); U.GetCursorPos(C.byref(o)); p = (min(max(o.x - x, 0), w - 1), min(max(o.y - y, 0), h - 1)); inv = U.GetSystemMetrics(23); d = [U.GetAsyncKeyState(v) for v in ((2, 1, 4) if inv else (1, 2, 4))]
        if s.p is None: s.p = p; s.b = [bool(v & 0x8000) for v in d]; return  # un bouton déjà tenu à l'ouverture ne compte pas
        if p != s.p: s.p = p; g.souris('mouseMoved', *p, 'left' if s.d[0] else 'right' if s.d[1] else 'middle' if s.d[2] else 'none', s.d[0] | s.d[1] << 1 | s.d[2] << 2)
        N = ('left', 'right', 'middle')
        while clics and clics.file:  # clics retenus : ils ne sont que pour nous
            i, b, X, Y = clics.file.popleft(); q = (min(max(X - x, 0), w - 1), min(max(Y - y, 0), h - 1)); s.d[i] = bool(b); s.t = time.perf_counter(); g.souris('mousePressed' if b else 'mouseReleased', *q, N[i], b << i, clickCount=1)
        for i, n in enumerate(N):
            v = bool(d[i] & 0x8000); vite = d[i] & 1 and not v and not s.b[i]  # clic plus court qu'une image
            if v != s.b[i] or vite:
                if (v or vite) and dedans(*p) and not (clics and clics.on): s.d[i] = True; g.souris('mousePressed', *p, n, 1 << i, clickCount=1)  # la roue d'onglets et « Fermer » restent au jeu
                if not v and s.d[i]: s.d[i] = False; g.souris('mouseReleased', *p, n, 0, clickCount=1)
                s.b[i] = v
        if s.d[0] or s.d[1] or z: s.t = time.perf_counter()
        if z and dedans(*p): g.souris('mouseWheel', *p, deltaX=0, deltaY=-z)

class TK(C.Structure): _fields_ = [('vk', W.DWORD), ('sc', W.DWORD), ('f', W.DWORD), ('t', W.DWORD), ('x', C.c_size_t)]
CROCHET = C.WINFUNCTYPE(C.c_ssize_t, C.c_int, W.WPARAM, W.LPARAM)
sig(U.SetWindowsHookExW, V, I, CROCHET, V, W.DWORD); sig(U.UnhookWindowsHookEx, W.BOOL, V); sig(U.CallNextHookEx, C.c_ssize_t, V, I, W.WPARAM, W.LPARAM); sig(KN.GetModuleHandleW, V, W.LPCWSTR)
sig(U.GetKeyboardLayout, V, W.DWORD); sig(U.ToUnicodeEx, I, W.UINT, W.UINT, V, V, I, W.UINT, V)
class Clavier:
    """Pendant qu'un champ de la carte est actif, les touches tapées vont au champ et pas au jeu (M fermerait la carte).
    Rien n'est retenu ni écouté le reste du temps : l'écoute n'existe que tant que le champ est actif. Rien n'est noté."""
    EDIT = {0x08: 'Backspace', 0x2E: 'Delete', 0x25: 'ArrowLeft', 0x27: 'ArrowRight', 0x23: 'End', 0x24: 'Home', 0x0D: 'Enter', 0x1B: 'Escape'}
    MORTS = {'^': '\u0302', '¨': '\u0308', '`': '\u0300', '~': '\u0303', '´': '\u0301'}
    def __init__(s): s.actif = False; s.file = collections.deque(); s.bas = set(); s.mort = ''; s.fil = None; s.fn = CROCHET(s.recoit)
    def regle(s, oui):
        if oui and not s.actif: s.file.clear(); s.mort = ''
        s.actif = oui
        if oui and not (s.fil and s.fil.is_alive()): s.fil = threading.Thread(target=s.tourne, daemon=True); s.fil.start()
    def tourne(s):
        h = U.SetWindowsHookExW(13, s.fn, KN.GetModuleHandleW(None), 0); m = W.MSG(); fin = time.time() + 2
        if not h: dit('clavier indisponible', C.get_last_error()); s.actif = False; return
        try:
            while s.actif or s.bas and time.time() < fin:  # une touche gardée l'est jusqu'à ce qu'elle remonte
                if s.actif: fin = time.time() + 2
                while U.PeekMessageW(C.byref(m), None, 0, 0, 1): pass
                U.MsgWaitForMultipleObjects(0, None, False, 30, 0xFF)
        finally: U.UnhookWindowsHookEx(h); s.bas.clear()
    def recoit(s, n, w, l):
        try:
            if n == 0:
                k = C.cast(l, C.POINTER(TK)).contents
                if s.garde(k.vk, k.sc, w in (0x100, 0x104)): return 1
        except Exception: s.actif = False
        return U.CallNextHookEx(None, n, w, l)
    def tenue(s, vk): return bool(U.GetAsyncKeyState(vk) & 0x8000)
    def garde(s, vk, sc, bas):  # vrai si la touche est pour la carte
        if not bas:
            if vk in s.bas: s.bas.discard(vk); return True
            return False
        ctrl, alt, altgr = s.tenue(0x11), s.tenue(0x12), s.tenue(0xA5)
        if not s.actif or alt and not altgr or s.tenue(0x5B) or s.tenue(0x5C): return False  # Alt+Tab, touche Windows : à Windows
        if not (vk in (8, 9, 13, 27, 45, 46) or 0x20 <= vk <= 0x28 or 0x30 <= vk <= 0x5A or 0x60 <= vk <= 0x6F or 0xBA <= vk <= 0xE2): return False  # Maj, F1 à F12, volume…
        s.bas.add(vk)
        if vk == 9: vk = 13
        if vk in s.EDIT:
            s.mort = ''; s.file.append((s.EDIT[vk], vk, False))
            if vk in (13, 27): s.actif = False
        elif ctrl and not altgr:
            if vk == 0x41: s.file.append(('a', vk, True))
        else:
            e = (C.c_ubyte * 256)(); e[0x10] = 0x80 * s.tenue(0x10); e[0x14] = U.GetKeyState(0x14) & 1
            if altgr: e[0x11] = e[0x12] = 0x80
            b = C.create_unicode_buffer(8); r = U.ToUnicodeEx(vk, sc, e, b, 8, 4, U.GetKeyboardLayout(U.GetWindowThreadProcessId(U.GetForegroundWindow(), None))); t = b.value[:abs(r)] if r else ''
            if r < 0: s.mort = t
            elif t and t.isprintable(): s.file.append(unicodedata.normalize('NFC', t + s.MORTS.get(s.mort, '')) if s.mort else t); s.mort = ''
        return True

URL = f"http://localhost:{os.environ.get('PORT') or 4180}/?jeu"
FIN = threading.Event()
ATTENTE = {'bas': 1.5, 'haut': .3}  # au plus, en secondes : menu fermé, ou autre onglet choisi
def boucle(ou, lit=lambda: None, perso=lambda: None):  # lit() -> ce que le menu affiche (Menu.jauges) ; ou() -> (x, y, w, h) de l'écran du jeu quand sa carte est ouverte ; 'bas' ou 'haut' quand il vient de la fermer (bords à surveiller) ; None : rien à montrer ; False pour finir
    ech = U.GetDpiForSystem() / 96; w, h = U.GetSystemMetrics(0), U.GetSystemMetrics(1); g = Page(URL, w, h, ech); q = Calque(g); m = Souris(); c = Clavier(); k = Clics(); num = -1; t0 = 0; T = []; adieu = None; ecran = None; ja = 0; jt = 0; garde = False; pa = pt = 0
    try:
        time.sleep(6); q.taille(w, h); k.regle(False, 0, 0, w, h); g.passe_avant(); KN.SetPriorityClass(V(-1), 0x8000); KN.SetThreadPriority(V(-2), 1); g.cache(); dit('pret')
        while not g.mort and not FIN.is_set():
            r = ou()
            if r is False: break
            if isinstance(r, str):  # le jeu a fermé sa carte mais la montre encore : la nôtre part en même temps qu'elle
                c.regle(False); k.regle(False, *(ecran or (0, 0, w, h))); m.p = None
                if q.vu and not adieu: adieu = Bords(*ecran, r), r, time.perf_counter()
                if adieu:
                    d = adieu[0].change(); t = time.perf_counter() - adieu[2]
                    if d < .25 and t < ATTENTE[adieu[1]]: time.sleep(.002); continue
                    dit('menu effacé' if d >= .25 else 'menu : attente au plus long', 'après', round(1000 * t), 'ms')
                r = None
            if adieu: adieu[0].ferme(); adieu = None
            if not r: c.regle(False); k.regle(False, *(ecran or (0, 0, w, h))); k.file.clear()
            z = q.molette()
            if not r:
                if g.on: g.laisse = False; g.dit('Runtime.evaluate', expression='window.finLaisse?.()'); g.cache(); q.cache(); m.p = None; T.sort(); T and dit('carte cachée ;', len(T), 'images, écart médian', round(T[len(T) // 2]), 'ms, 95 % sous', round(T[int(.95 * len(T))]), 'ms'); T = []
                time.sleep(.03); continue
            x, y, w, h = ecran = r
            if (w, h) != (g.w, g.h): g.taille(w, h, ech)
            if not g.on or time.perf_counter() - jt > .03:  # seulement quand une valeur a bougé
                v = lit(); jt = time.perf_counter()
                if not g.on: ja = 0; garde = v is None  # renvoyé à chaque ouverture ; illisible (mise à jour du jeu) : on laisse voir celles du jeu
                if v != ja and (v or garde): ja = v; g.dit('Runtime.evaluate', expression=f'window.jauges?.({json.dumps(v)})')
            if not g.on or time.perf_counter() - pt > .25:
                v = perso(); pt = time.perf_counter()
                if not g.on or v != pa: pa = v; g.dit('Runtime.evaluate', expression=f'window.persoJeu?.({json.dumps(v)})')
            q.taille(w, h, 'bandeau' if g.laisse else garde)
            if not g.on: num = g.num; t0 = t1 = time.perf_counter(); g.passe_avant(); g.montre()
            q.vu and k.regle(True, x, y, w, h, g.laisse); m.suit(g, x, y, w, h, z, q.dedans, k); g.nettete(time.perf_counter() - m.t > .35)
            while c.file:
                t = c.file.popleft(); g.touche(t)
                if t[0] in ('Enter', 'Escape'): g.ecrit = False
            if g.ecrit != c.actif: c.regle(g.ecrit)
            if q.pose(x, y, num):
                t = time.perf_counter()
                if t0: dit('carte affichée en', round(1000 * (t - t0)), 'ms'); t0 = 0
                else: T.append(1000 * (t - t1))
                t1 = t
            time.sleep(.004)
        return g
    finally: c.regle(False); k.ferme(); q.ferme(); g.ferme(); dit('essai terminé')

def main():
    m = Menu(); vu = [0, None, 0]; libre = []; ov = D.Overlay(m.j.h); dit('jeu trouvé')
    def ou():
        ouverte, v = m.carte()
        if v != vu[1]: vu[1] = v; dit('fenêtres du jeu :', v)
        if v is None:
            c = W.DWORD(); KN.GetExitCodeProcess(W.HANDLE(m.j.h), C.byref(c))
            if c.value != 259: dit('jeu fermé'); return False
        if not ouverte and v is not None and not libre: libre.append(1)  # déjà ouverte au démarrage : on attend qu'elle soit fermée une fois
        ouverte = ouverte and bool(libre); h = U.GetForegroundWindow()
        if vu[2] and (not h or pid(h) != m.pid): dit('le jeu n’est plus au premier plan')
        vu[2] = ouverte and h and pid(h) == m.pid
        if not vu[2]: return ('haut' if v[1] else 'bas') if v and h and pid(h) == m.pid else None
        if ov.ouvert(): return None  # l'overlay Steam est devant : la carte revient quand il se ferme
        r = W.RECT(); o = W.POINT(0, 0); U.GetClientRect(h, C.byref(r)); U.ClientToScreen(h, C.byref(o)); return (o.x, o.y, r.right, r.bottom) if r.right > 300 and r.bottom > 200 else None
    boucle(ou, m.jauges, m.perso)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if '--clics' in sys.argv: retient(); sys.exit()
    if '--lie' in sys.argv: threading.Thread(target=lambda: (sys.stdin.read(), FIN.set()), daemon=True).start()  # la carte s'arrête ou l'interrupteur est coupé
    try: main()
    except RuntimeError as e: dit(e)
