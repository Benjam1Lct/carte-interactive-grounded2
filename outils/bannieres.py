# Dessine les bannières du README (docs/images/*.svg). Dessins originaux : aucune image du jeu.
# Usage : python outils/bannieres.py   (Windows, avec fontTools ; le texte devient des tracés, rien à installer pour les voir)
import math, os, random
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ENCRE, CREME = '#06121d', '#e9f4ff'  # l'encre et le texte clair du site
NUIT, TURQ, TURQ2, CYAN, MAGENTA = '#0a2136', '#14464f', '#147a7f', '#56e0e6', '#ff5aa5'
BLEU, ROSE, JAUNE, VERT = '#86feff', '#fb86f9', '#fbec85', '#88fac7'  # les couleurs des quatre personnages
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'images')
POL = {}

def police(g, l):
    if (g, l) not in POL: f = instantiateVariableFont(TTFont('C:/Windows/Fonts/bahnschrift.ttf'), {'wght': g, 'wdth': l}); POL[g, l] = f, f.getGlyphSet(), f.getBestCmap(), f['hmtx']
    return POL[g, l]
def texte(s, x, y, t, c=ENCRE, a='g', g=700, l=100, bord=None, ep=0):
    f, G, M, H = police(g, l); k = t / f['head'].unitsPerEm; L = sum(H[M[ord(q)]][0] for q in s) * k; x -= {'g': 0, 'm': L / 2, 'd': L}[a]; p = SVGPathPen(G, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    for q in s: n = M[ord(q)]; G[n].draw(TransformPen(p, (k, 0, 0, -k, x, y))); x += H[n][0] * k
    return f'<path d="{p.getCommands()}" fill="{c}"' + (f' stroke="{bord}" stroke-width="{ep}" stroke-linejoin="round" paint-order="stroke"' if bord else '') + '/>'
def courbe(P, n=14):  # Catmull-Rom
    R = []; Q = [P[0], *P, P[-1]]
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; R.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(len(b))))
    return R + [tuple(P[-1])]
def d(P, ferme=False): return 'M' + 'L'.join(f'{p[0]:.1f} {p[1]:.1f}' for p in P) + ('Z' if ferme else '')
def forme(P, c, e=0, plus=''): return f'<path d="{d(P, True)}" fill="{c}"' + (f' stroke="{ENCRE}" stroke-width="{e}" stroke-linejoin="round"' if e else '') + f' {plus}/>'
def rond(x, y, r, c, e=0, ry=None, plus=''): return f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r:.1f}" ry="{ry or r:.1f}" fill="{c}"' + (f' stroke="{ENCRE}" stroke-width="{e}"' if e else '') + f' {plus}/>'
def boite(x, y, w, h, r, c, e=0, plus=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}"' + (f' stroke="{ENCRE}" stroke-width="{e}"' if e else '') + f' {plus}/>'
def trait(P, c, e, plus=''): return f'<path d="{d(P)}" fill="none" stroke="{c}" stroke-width="{e}" stroke-linecap="round" stroke-linejoin="round" {plus}/>'

def ruban(P, c, l=13, pas=46, sol=1.0, n=14):  # la piste du guide ; P : (x, y) ou (x, y, demi-largeur) ; sol < 1 : couchée par terre
    C = courbe([(*p, l) if len(p) == 2 else p for p in P], n); A, B, T = [], [], []
    for i, p in enumerate(C):
        a, b = C[max(0, i - 1)], C[min(len(C) - 1, i + 1)]; x, y = b[0] - a[0], (b[1] - a[1]) / sol; m = math.hypot(x, y) or 1; x /= m; y /= m; T.append((x, y)); A.append((p[0] - y * p[2], p[1] + x * p[2] * sol)); B.append((p[0] + y * p[2], p[1] - x * p[2] * sol))
    o = [forme(A + B[::-1], c, 5)]; s = 0; suiv = pas * .6; k = 0
    for i in range(1, len(C)):
        p = C[i]; e = p[2] / l; s += math.hypot(p[0] - C[i - 1][0], (p[1] - C[i - 1][1]) / sol) / max(e, .05)
        if s >= suiv and i < len(C) - 2:
            u, v = T[i]; w = p[2]; g = lambda a, b: (p[0] + (u * a - v * b) * w, p[1] + (v * a + u * b) * w * sol)
            o.append(forme([g(.75, 0), g(0, .62), g(-.6, .62), g(.12, 0), g(-.6, -.62), g(0, -.62)], ENCRE, 0, f'class="v" style="animation-delay:{k * .11:.2f}s"')); suiv += pas; k += 1
    return ''.join(o)
def epingle(x, y, c=BLEU, t=1.0):  # la pointe est en (x, y)
    return f'<g transform="translate({x} {y}) scale({t})"><path d="M0 0C-9 -22 -27 -32 -27 -56A27 27 0 1 1 27 -56C27 -32 9 -22 0 0Z" fill="{ENCRE}" stroke="{CREME}" stroke-width="5"/><circle cy="-56" r="15" fill="{c}"/><circle cy="-56" r="5" fill="{ENCRE}"/></g>'
def perso(x, y, c, t=1.0, bras=0):  # les pieds sont en (x, y)
    m = '<path d="M-8 -34 -19 -52M8 -34 19 -52M-5 -14V-3M5 -14V-3"/>' if bras else '<path d="M-9 -33 -15 -19M9 -33 15 -19M-5 -14V-3M5 -14V-3"/>'
    return f'<g transform="translate({x} {y}) scale({t})" stroke-linecap="round" stroke-linejoin="round"><g stroke="{ENCRE}" stroke-width="12">{m}</g><g stroke="{c}" stroke-width="6">{m}</g><g stroke="{ENCRE}" stroke-width="3.5"><rect x="-11" y="-40" width="22" height="28" rx="7" fill="{c}"/><circle cy="-52" r="13" fill="#f0c49c"/><path d="M-13 -53C-14 -72 14 -72 13 -53C6 -60 -5 -60 -13 -53Z" fill="#5b3a24"/></g></g>'
def herbe(x, y, h, l, pli, c, nerv=None):
    G, D, N = [], [], []
    for i in range(15): t = i / 14; X = x + pli * t ** 2.1; Y = y - h * (t - .12 * abs(pli) / h * t ** 3); w = l * (1 - t ** 2.4) * (.72 + .5 * t * (1 - t) * 2); G.append((X - w / 2, Y)); D.append((X + w / 2, Y)); N.append((X, Y))
    return forme(G + D[::-1], c) + (trait(N[:13], nerv, max(1.5, l * .07)) if nerv else '')
def tache(x, y, rx, ry, rg, n=11, v=.16): C = [(x + rx * math.cos(a) * k, y + ry * math.sin(a) * k) for a, k in ((6.2832 * i / n, 1 + rg.uniform(-v, v)) for i in range(n))]; return courbe(C[-1:] + C + C[:2], 8)[8:-8]
def pissenlit(x, y, t, tige=46):
    o = [f'<path d="M0 0V-{tige}" stroke="{CREME}" stroke-width="4"/>']
    for i in range(13): a = math.radians(-172 + i * 13.7); X, Y = 58 * math.cos(a), 58 * math.sin(a) - tige; o.append(f'<path d="M0 -{tige}L{X:.1f} {Y:.1f}" stroke="{CREME}" stroke-opacity=".7" stroke-width="2.5"/><circle cx="{X:.1f}" cy="{Y:.1f}" r="7" fill="{CREME}" stroke="{ENCRE}" stroke-width="2.5"/>')
    return f'<g transform="translate({x} {y}) scale({t})">{"".join(o)}</g>'

# ---- les pièces de l'interface : plaque de métal à rivets, écran bleu nuit quadrillé, étiquette
def plaque(x, y, w, h, r=18, b=12, vis=True):  # métal autour, écran dedans ; b : épaisseur du métal
    o = boite(x, y + 5, w, h, r, '#000', 0, 'opacity=".45"') + f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#metal)" stroke="{ENCRE}" stroke-width="3"/><rect x="{x + 3}" y="{y + 3}" width="{w - 6}" height="{h - 6}" rx="{r - 3}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>'
    o += f'<rect x="{x + b}" y="{y + b}" width="{w - 2 * b}" height="{h - 2 * b}" rx="{max(4, r - b + 4)}" fill="url(#ecran)" stroke="{ENCRE}" stroke-width="4"/>'
    return o + (''.join(rivet(X, Y) for X in (x + b * .62, x + w - b * .62) for Y in (y + h / 2,)) if vis else '')
def rivet(x, y, r=3.4): return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#55585a" stroke="#eef0ef" stroke-opacity=".7" stroke-width="1.2"/>'
def etiquette(s, x, y, t=30, c=CREME, fond=TURQ):  # centrée en (x, y)
    f, G, M, H = police(700, 100); L = sum(H[M[ord(q)]][0] for q in s) * t / f['head'].unitsPerEm; w, h = round(L + t * 1.5), round(t * 1.62); X, Y = round(x - w / 2), round(y - h / 2)
    return f'<rect x="{X - 11}" y="{Y - 6}" width="{w + 22}" height="{h + 12}" rx="13" fill="url(#metal)" stroke="{ENCRE}" stroke-width="3"/>' + rivet(X - 5.5, y, 2.6) + rivet(X + w + 5.5, y, 2.6) + f'<rect x="{X}" y="{Y}" width="{w}" height="{h}" rx="9" fill="{fond}" stroke="{ENCRE}" stroke-width="3"/>' + texte(s, x, y + t * .355, t, c, 'm')
def quadrille(x, y, w, h, pas=32):
    return f'<path d="{"".join(f"M{x + i} {y}V{y + h}" for i in range(pas, w, pas))}{"".join(f"M{x} {y + i}H{x + w}" for i in range(pas, h, pas))}" stroke="#2f7fae" stroke-opacity=".28" stroke-width="1.5"/>'
def lueur(P, c, e): return trait(P, c, e * 3.2, 'opacity=".16"') + trait(P, c, e * 1.9, 'opacity=".28"') + trait(P, c, e)
def cadre(w, h):  # le grand cadre de métal et son écran, angle coupé en haut à gauche comme dans le menu
    E = f'M150 16H{w - 40}Q{w - 16} 16 {w - 16} 40V{h - 40}Q{w - 16} {h - 16} {w - 40} {h - 16}H40Q16 {h - 16} 16 {h - 40}V62Q16 48 30 48H104Q116 48 122 38L130 26Q136 16 150 16Z'
    return [f'<rect width="{w}" height="{h}" fill="url(#metal)"/><rect x="3" y="3" width="{w - 6}" height="{h - 6}" rx="24" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>', f'<clipPath id="e"><path d="{E}"/></clipPath><g clip-path="url(#e)"><rect width="{w}" height="{h}" fill="url(#ecran)"/>{quadrille(0, 0, w, h, 40)}'], [f'</g><path d="{E}" fill="none" stroke="{ENCRE}" stroke-width="6"/>', *(f'<rect x="{x}" y="22" width="26" height="12" rx="4" fill="{TURQ2 if x != 34 else MAGENTA}" stroke="{ENCRE}" stroke-width="3"/>' for x in (34, 68))]
DEFS = f'<defs><linearGradient id="metal" x2="1" y2="1"><stop stop-color="#dfe1e0"/><stop offset=".45" stop-color="#b3b6b5"/><stop offset="1" stop-color="#838887"/></linearGradient><radialGradient id="ecran" cx=".45" cy=".3" r=".9"><stop stop-color="#123a59"/><stop offset="1" stop-color="#07182a"/></radialGradient><linearGradient id="sol" x2="0" y2="1"><stop stop-color="#15545f"/><stop offset=".5" stop-color="#0d3244"/><stop offset="1" stop-color="#08202f"/></linearGradient><linearGradient id="eau" x2="0" y2="1"><stop stop-color="#2fa9c9"/><stop offset="1" stop-color="#12577f"/></linearGradient></defs>'

def image(nom, w, h, titre, corps):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{titre}"><title>{titre}</title><style>.v{{animation:a 2.2s linear infinite}}@keyframes a{{0%,60%,100%{{opacity:.45}}20%{{opacity:1}}}}@media (prefers-reduced-motion:reduce){{.v{{animation:none}}}}</style>{DEFS}<clipPath id="c"><rect width="{w}" height="{h}" rx="26"/></clipPath><g clip-path="url(#c)">{"".join(corps)}</g></svg>'
    open(os.path.join(ICI, nom + '.svg'), 'w', encoding='utf8', newline='\n').write(s); print(nom, len(s) // 1024, 'Ko')

def guide():
    w, h = 1280, 540; R = random.Random(8); o, fin = cadre(w, h)
    for i in range(30): x = i * 44 + R.uniform(-12, 12); o.append(herbe(x, 350, R.uniform(110, 230), 24, R.uniform(-60, 60), '#14496a' if i % 3 else '#185a78'))
    S = [(0, 190), *courbe([(0, 188), (150, 180), (290, 190)]), (318, 220), (322, 340), *courbe([(330, 362), (450, 356), (560, 360), (600, 372), (640, 430), (740, 462), (850, 456), (930, 424), (960, 366), (1020, 350), (1280, 346)])]
    o.append(forme([(590, 378), (972, 378), (972, 500), (590, 500)], 'url(#eau)', 0, 'opacity=".9"')); o.append(forme([*S, (w, h + 9), (0, h + 9)], 'url(#sol)')); o.append(lueur(S, CYAN, 5)); o.append(trait([(x, 378 + 4 * math.sin(x / 13)) for x in range(606, 956, 6)], CREME, 4))
    for x, y, r in ((90, 290, 20), (200, 350, 26), (120, 440, 30), (420, 450, 24), (290, 480, 18), (1100, 460, 28), (1210, 490, 20), (520, 480, 16)): o.append(rond(x, y, r, '#1b6070', 0, r * .7, 'opacity=".55"'))
    o.append(ruban([(-20, 166), (120, 160), (286, 166)], MAGENTA, 12, sol=.6)); A = courbe([(296, 158), (370, 156), (440, 224), (478, 326)]); o.append(trait(A, MAGENTA, 16, 'opacity=".25"')); o.append(trait(A, CREME, 6, 'stroke-dasharray="18 18"'))
    o.append(ruban([(484, 342), (560, 344), (626, 388), (700, 426), (792, 434)], MAGENTA, 12)); o.append(ruban([(812, 432), (900, 398), (968, 340), (1060, 330), (1122, 330)], MAGENTA, 12))
    o.append(pissenlit(414, 164, .95)); o.append(perso(414, 228, ROSE, 1.05, 1)); o.append(perso(76, 166, ROSE, 1.15)); o.append(perso(800, 446, ROSE, 1.05, 1))
    o.append(f'<g stroke="{ENCRE}" stroke-width="5" stroke-linejoin="round"><path d="M1130 -10V190H1230V-10" fill="{CYAN}" fill-opacity=".22" stroke="{CYAN}" stroke-width="4"/><path d="M1130 290V200H1230V290" fill="{CYAN}" fill-opacity=".35"/><path d="M1112 346V300C1112 286 1120 280 1134 280H1226C1240 280 1248 286 1248 300V346Z" fill="url(#metal)"/><rect x="1136" y="298" width="88" height="30" rx="7" fill="{MAGENTA}"/><rect x="1114" y="184" width="132" height="26" rx="9" fill="url(#metal)"/></g>{rivet(1126, 197)}{rivet(1234, 197)}{rivet(1124, 313)}{rivet(1236, 313)}')
    o.append(f'<path d="M1180 152V66M1154 92 1180 64 1206 92" fill="none" stroke="{CREME}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')
    for i, (s, x, y) in enumerate((('Marcher', 168, 262), ('Planer', 566, 250), ('Nager', 776, 330), ('Se téléporter', 1116, 420))): o.append(etiquette(s, x, y, 32))
    image('guide', w, h, 'Coupe du terrain : le chemin marche, plane avec un pissenlit, plonge dans la mare, puis mène à un tube', o + fin)

def repere(x, y, c, t=1.0, rondel=False):  # un point de la carte
    return f'<g transform="translate({x} {y}) scale({t})">' + (f'<circle r="8" fill="{ENCRE}" stroke="{c}" stroke-width="3"/><circle r="2.6" fill="{c}"/>' if rondel else f'<rect x="-8" y="-8" width="16" height="16" rx="4" fill="{c}" stroke="{ENCRE}" stroke-width="2"/><path d="M-3.500 0 -1 3 4 -3" fill="none" stroke="#fff" stroke-width="2.4"/>') + '</g>'
def miniature(x, y, w, h, c, k, haut=False, menu=False):  # la carte vue sur un écran ; haut : tenu debout
    R = random.Random(k); L, H = (96, 190) if haut else (240, 150)
    if haut: T = [(10, 12), (84, 8), (88, 96), (82, 176), (40, 182), (12, 140)]; P = [(30, 40), (58, 62), (36, 100), (54, 146)]; mare, bois = (64, 112, 17, 20), (30, 158, 15, 15); M = [(66, 30, 0), (24, 76, 1), (70, 150, 0)]
    else: m = 62 if menu else 0; T = [(18 + m, 12), (226, 8), (230, 92), (196, 138), (120 + m / 3, 134), (22 + m, 106)]; P = [(46 + m, 38), (88 + m * .8, 46), (122 + m * .5, 84), (176 + m * .2, 100)]; mare, bois = (150 + m * .2, 108, 30, 16), (196, 36, 24, 17); M = [(112 + m * .6, 28, 0), (52 + m, 90, 1), (212, 74, 0), (160 + m * .1, 58, 1)]
    o = f'<rect width="{L}" height="{H}" fill="url(#ecran)"/>{quadrille(0, 0, L, H, 12)}<path d="{d(T, True)}" fill="#6f7d3a" stroke="{CREME}" stroke-width="1.6" stroke-dasharray="5 4"/>{forme(tache(*mare, R), "#2f95b4", 2)}{forme(tache(*bois, R), "#3f7a3c")}'
    o += ''.join(repere(a, b, '#8d4dff' if not q else CYAN, .8, q) for a, b, q in M) + ruban(P, c, 4.5, 24).replace('stroke-width="5"', 'stroke-width="2.5"') + epingle(*P[-1], c, .42)
    if menu: o += f'<rect x="5" y="5" width="56" height="{H - 10}" rx="5" fill="#12212b" stroke="{ENCRE}" stroke-width="2"/><rect x="9" y="9" width="11" height="9" rx="2" fill="{TURQ2}"/><path d="M9 20H20" stroke="{MAGENTA}" stroke-width="2"/><path d="M26 13H56" stroke="#5f7c86" stroke-width="6" stroke-dasharray="6 4"/>' + ''.join(f'<rect x="9" y="{27 + i * 15}" width="48" height="11" rx="3" fill="#1d3540"/><path d="M13 {32.5 + i * 15}H{30 + i * 5 % 9}" stroke="{CREME}" stroke-opacity=".75" stroke-width="2.5"/><rect x="43" y="{29 + i * 15}" width="11" height="7" rx="3.5" fill="{MAGENTA if i == 4 else TURQ2}"/><circle cx="{46.5 if i == 4 else 50.5}" cy="{32.5 + i * 15}" r="2.3" fill="#fff"/>' for i in range(7))
    return f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="0 0 {L} {H}" preserveAspectRatio="xMidYMid slice">{o}</svg>'
def appareils():
    w, h = 1280, 480; o, fin = cadre(w, h)
    for P, c in (([(520, 330), (420, 388), (200, 372), (185, 310)], JAUNE), ([(560, 330), (760, 380), (1070, 372), (1112, 310)], VERT), ([(540, 330), (680, 350), (850, 342), (890, 300)], MAGENTA)): o.append(lueur(courbe(P), c, 5))
    def ecran(x, y, l, t, c, k, pied=True, haut=False, menu=False, b=12): return (f'<path d="M{x + l / 2 - 24} {y + t - 4}L{x + l / 2 - 34} {y + t + 30}H{x + l / 2 + 34}L{x + l / 2 + 24} {y + t - 4}Z" fill="#8d9291" stroke="{ENCRE}" stroke-width="4"/><rect x="{x + l / 2 - 62}" y="{y + t + 26}" width="124" height="13" rx="6" fill="url(#metal)" stroke="{ENCRE}" stroke-width="3"/>' if pied else '') + plaque(x, y, l, t, 18, b) + miniature(x + b + 2, y + b + 2, l - 2 * b - 4, t - 2 * b - 4, c, k, haut, menu)
    o += [ecran(56, 136, 262, 174, JAUNE, 21), ecran(350, 52, 400, 262, BLEU, 5, menu=True), ecran(782, 118, 246, 196, ROSE, 31, False), ecran(1062, 102, 124, 222, VERT, 41, False, True, b=11)]
    for s, x in (('PC d’un ami', 187), ('Ton PC', 550), ('Tablette', 890), ('Téléphone', 1112)): o.append(etiquette(s, x, 424, 30, fond=TURQ2 if s == 'Ton PC' else TURQ))
    image('appareils', w, h, 'La même carte sur ton PC, le PC d’un ami, une tablette et un téléphone', o + fin)

def installer():
    w, h = 1280, 380; o, fin = cadre(w, h); X = (230, 640, 1050)
    for a, b in zip(X, X[1:]): o.append(ruban([(a + 128, 160), (b - 128, 160)], MAGENTA, 13, 38))
    for x in X: o.append(plaque(x - 136, 60, 272, 204, 22, 15)); o.append(f'<svg x="{x - 119}" y="77" width="238" height="170">{quadrille(0, 0, 238, 170, 24)}</svg>')
    halo = lambda x: rond(x, 164, 62, CYAN, 0, None, 'opacity=".1"') + rond(x, 164, 44, CYAN, 0, None, 'opacity=".1"')
    L = lambda c, e=8: f'fill="none" stroke="{c}" stroke-width="{e}" stroke-linecap="round" stroke-linejoin="round"'
    o.append(halo(230) + f'<path d="M166 212V124Q166 114 176 114H210L224 130H284Q294 130 294 140V212Q294 222 284 222H176Q166 222 166 212Z" fill="{TURQ}" stroke="{CYAN}" stroke-width="6" stroke-linejoin="round"/><path d="M230 148V196M210 178 230 198 250 178" {L(MAGENTA, 10)}/>')
    o.append(halo(640) + f'<rect x="564" y="106" width="152" height="114" rx="12" fill="{TURQ}" stroke="{CYAN}" stroke-width="6"/><path d="M564 132H716" {L(CYAN, 5)}/><circle cx="580" cy="119" r="4" fill="{MAGENTA}"/><circle cx="594" cy="119" r="4" fill="{CREME}"/><path d="M586 154 604 170 586 186" {L(CREME)}/><path d="M616 188H652" {L(MAGENTA)}/><path d="M684 168V224L698 211 709 234 721 228 710 206H729Z" fill="{CREME}" stroke="{ENCRE}" stroke-width="5" stroke-linejoin="round"/>')
    o.append(halo(1050) + f'<path d="M1002 116H1098C1136 116 1148 222 1118 222C1098 222 1092 190 1076 190H1024C1008 190 1002 222 982 222C952 222 964 116 1002 116Z" fill="{TURQ}" stroke="{CYAN}" stroke-width="6" stroke-linejoin="round"/><path d="M1010 136V164M996 150H1024" {L(CREME)}/><circle cx="1082" cy="142" r="8" fill="{MAGENTA}"/><circle cx="1100" cy="160" r="8" fill="{CREME}"/>')
    for i, (s, x) in enumerate(zip(('Télécharge', 'Installe', 'Lance le jeu'), X)): o.append(f'<circle cx="{x - 116}" cy="82" r="29" fill="url(#metal)" stroke="{ENCRE}" stroke-width="3"/><circle cx="{x - 116}" cy="82" r="21" fill="{MAGENTA}" stroke="{ENCRE}" stroke-width="3"/>' + texte(str(i + 1), x - 116, 94, 33, ENCRE, 'm')); o.append(etiquette(s, x, 314, 36))
    image('installer', w, h, 'Trois étapes : télécharge, installe, lance le jeu', o + fin)

os.makedirs(ICI, exist_ok=True)
for f in (guide, appareils, installer): f()
