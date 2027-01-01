# Dessine les bannières du README (docs/images/*.svg). Dessins originaux : aucune image du jeu.
# Usage : python outils/bannieres.py   (Windows, avec fontTools ; le texte devient des tracés, rien à installer pour les voir)
import math, os, random
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ENCRE, CREME, SOLEIL = '#12240f', '#fdf8dc', '#facb00'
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
    b = '<path d="M-8 -34 -19 -52M8 -34 19 -52" stroke-width="7"/>' if bras else '<path d="M-9 -33 -15 -19M9 -33 15 -19" stroke-width="7"/>'
    return f'<g transform="translate({x} {y}) scale({t})" stroke="{ENCRE}" stroke-linecap="round" stroke-linejoin="round">{b}<path d="M-5 -14V-2M5 -14V-2" stroke-width="8"/><rect x="-11" y="-40" width="22" height="28" rx="7" fill="{c}" stroke-width="4"/><circle cy="-52" r="13" fill="#e9b98d" stroke-width="4"/><path d="M-13 -53C-14 -72 14 -72 13 -53C6 -60 -5 -60 -13 -53Z" fill="#4b2f1b" stroke-width="4"/></g>'
def herbe(x, y, h, l, pli, c, nerv=None):
    G, D, N = [], [], []
    for i in range(15): t = i / 14; X = x + pli * t ** 2.1; Y = y - h * (t - .12 * abs(pli) / h * t ** 3); w = l * (1 - t ** 2.4) * (.72 + .5 * t * (1 - t) * 2); G.append((X - w / 2, Y)); D.append((X + w / 2, Y)); N.append((X, Y))
    return forme(G + D[::-1], c) + (trait(N[:13], nerv, max(1.5, l * .07)) if nerv else '')
def tache(x, y, rx, ry, rg, n=11, v=.16): C = [(x + rx * math.cos(a) * k, y + ry * math.sin(a) * k) for a, k in ((6.2832 * i / n, 1 + rg.uniform(-v, v)) for i in range(n))]; return courbe(C[-1:] + C + C[:2], 8)[8:-8]
def pissenlit(x, y, t, tige=46):
    o = [f'<path d="M0 0V-{tige}" stroke="{ENCRE}" stroke-width="5"/>']
    for i in range(13): a = math.radians(-172 + i * 13.7); o.append(f'<path d="M0 -{tige}L{58 * math.cos(a):.1f} {58 * math.sin(a) - tige:.1f}" stroke="{ENCRE}" stroke-width="3"/><circle cx="{60 * math.cos(a):.1f}" cy="{60 * math.sin(a) - tige:.1f}" r="8" fill="{CREME}" stroke="{ENCRE}" stroke-width="3"/>')
    return f'<g transform="translate({x} {y}) scale({t})">{"".join(o)}</g>'

def image(nom, w, h, titre, corps):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{titre}"><title>{titre}</title><style>.v{{animation:a 2.2s linear infinite}}@keyframes a{{0%,60%,100%{{opacity:.45}}20%{{opacity:1}}}}@media (prefers-reduced-motion:reduce){{.v{{animation:none}}}}</style><clipPath id="c"><rect width="{w}" height="{h}" rx="26"/></clipPath><g clip-path="url(#c)">{"".join(corps)}</g></svg>'
    open(os.path.join(ICI, nom + '.svg'), 'w', encoding='utf8', newline='\n').write(s); print(nom, len(s) // 1024, 'Ko')

def guide():
    w, h = 1280, 520; R = random.Random(8); o = [boite(0, 0, w, h, 0, '#bfe6e6'), rond(1130, 70, 120, '#e9f8f5')]
    for i in range(30): x = i * 44 + R.uniform(-12, 12); o.append(herbe(x, 330, R.uniform(120, 250), 24, R.uniform(-60, 60), '#98cfc6'))
    S = [(0, 170), *courbe([(0, 168), (150, 160), (290, 170)]), (318, 200), (322, 330), *courbe([(330, 352), (450, 346), (560, 350), (600, 362), (640, 430), (740, 470), (850, 462), (930, 420), (960, 356), (1020, 340), (1280, 336)])]
    o.append(forme([(590, 366), (972, 366), (972, 500), (590, 500)], '#3fa3ba')); o.append(forme([(590, 420), (972, 420), (972, 500), (590, 500)], '#2b87a3')); o.append(forme([*S, (w, h + 9), (0, h + 9)], '#373b3e', 6)); o.append(trait(S, '#137a7f', 16)); o.append(trait([(x, 366 + 4 * math.sin(x / 13)) for x in range(606, 956, 6)], CREME, 5))
    for x, y, r in ((90, 260, 20), (200, 320, 26), (120, 420, 30), (420, 440, 24), (290, 470, 18), (1100, 430, 28), (1210, 470, 20), (520, 470, 16)): o.append(rond(x, y, r, '#4d5357', 0, r * .7))
    o += [herbe(700, 462, 54, 16, 20, '#4cb06a'), herbe(724, 468, 70, 16, -16, '#38935a'), herbe(890, 444, 60, 16, 18, '#4cb06a')]
    o.append(ruban([(-20, 148), (120, 142), (286, 148)], ROSE, 12, sol=.6)); A = courbe([(296, 140), (370, 140), (440, 210), (478, 318)]); o.append(trait(A, ENCRE, 12, 'stroke-dasharray="20 20"')); o.append(trait(A, '#fff', 6, 'stroke-dasharray="20 20"'))
    o.append(ruban([(484, 332), (560, 334), (626, 378), (700, 420), (792, 436)], ROSE, 12)); o.append(ruban([(826, 430), (900, 392), (968, 330), (1060, 320), (1122, 320)], ROSE, 12))
    for a, b, c in ((786, 452, '#57c46a'), (812, 458, '#3ea654'), (838, 450, '#57c46a')): o.append(rond(a, b, 19, c, 4))
    o.append(epingle(812, 434, ROSE, 1)); o.append(pissenlit(414, 148, .95)); o.append(perso(414, 212, ROSE, 1, 1)); o.append(perso(70, 152, ROSE, 1))
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M1130 -10V190H1230V-10" fill="#e6f7f4" opacity=".85"/><path d="M1114 318V286C1114 274 1122 268 1134 268H1226C1238 268 1246 274 1246 286V334H1114Z" fill="#ff5aa5"/><path d="M1130 268V200H1230V268" fill="#bfeee6"/><rect x="1116" y="184" width="128" height="24" rx="8" fill="#ff5aa5"/></g>')
    o.append(f'<path class="v" d="M1180 150V60M1154 86 1180 58 1206 86" fill="none" stroke="{ENCRE}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>')
    for s, x, y in (('Marcher', 168, 230), ('Planer', 560, 232), ('Nager', 700, 340), ('Se téléporter', 1124, 400)): o.append(texte(s, x, y, 40, CREME, 'm', bord=ENCRE, ep=9))
    image('guide', w, h, 'Coupe du terrain : le chemin marche, plane avec un pissenlit, plonge dans la mare, puis mène à un tube', o)

def miniature(x, y, w, h, c, k, haut=False):  # la carte vue sur un écran ; haut : tenu debout
    if haut: L, H, P, mare, bois = 90, 190, [(22, 30), (58, 50), (34, 92), (50, 140)], (66, 104, 26, 22), (18, 168, 34, 24)
    else: L, H, P, mare, bois = 200, 120, [(40, 30), (80, 36), (112, 70), (140, 84)], (60, 78, 44, 24), (150, 36, 38, 24)
    return f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="0 0 {L} {H}" preserveAspectRatio="xMidYMid slice"><rect width="{L}" height="{H}" fill="#a9cf6b"/>{forme(tache(*mare, random.Random(k)), "#43a7bd", 3)}{forme(tache(*bois, random.Random(k + 1)), "#75a745")}{ruban(P, c, 6, 30)}{epingle(*P[-1], c, .62)}</svg>'
def appareils():
    w, h = 1280, 450; o = [boite(0, 0, w, h, 0, '#bfe6e6'), forme([(0, h), *courbe([(0, 320), (320, 306), (700, 322), (1000, 306), (1280, 320)]), (w, h)], '#137a7f')]
    for P, c in (([(500, 336), (330, 376), (165, 346)], JAUNE), ([(520, 336), (820, 392), (1090, 318)], VERT), ([(520, 330), (700, 364), (870, 312)], ROSE)): C = courbe(P); o.append(trait(C, ENCRE, 16)); o.append(trait(C, c, 8))
    def ecran(x, y, l, t, c, k, pied=True, haut=False): return (f'<path d="M{x + l / 2 - 26} {y + t}L{x + l / 2 - 36} {y + t + 42}H{x + l / 2 + 36}L{x + l / 2 + 26} {y + t}Z" fill="#8d9a93" stroke="{ENCRE}" stroke-width="6"/>' if pied else '') + boite(x, y, l, t, 16, '#2a332c', 6) + miniature(x + 14, y + 14, l - 28, t - 28, c, k, haut)
    o += [ecran(40, 144, 250, 160, JAUNE, 21), ecran(320, 56, 380, 236, BLEU, 5), ecran(745, 124, 250, 190, ROSE, 31, False), ecran(1035, 114, 112, 206, VERT, 41, False, True)]
    o.append(perso(1232, 348, VERT, 1.5)); o.append(perso(1184, 356, ROSE, 1.35, 1))
    for s, x in (('PC d’un ami', 165), ('Ton PC', 510), ('Tablette', 870), ('Téléphone', 1100)): o.append(texte(s, x, 428, 38, CREME, 'm', bord=ENCRE, ep=9))
    image('appareils', w, h, 'La même carte sur ton PC, le PC d’un ami, une tablette et un téléphone', o)

def installer():
    w, h = 1280, 330; o = [boite(0, 0, w, h, 0, '#bfe6e6'), forme([(0, h), *courbe([(0, 222), (400, 208), (860, 226), (1280, 210)]), (w, h)], '#137a7f')]; o.append(ruban([(-20, 232), (210, 226), (640, 232), (1070, 226), (1300, 232)], ROSE, 15, 52, .7))
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M130 76H190L208 96H290V206H130Z" fill="#137a7f"/><path d="M130 116H290V206H130Z" fill="#86cecb"/><path d="M210 128V172M190 156 210 178 230 156" fill="none" stroke-width="11" stroke-linecap="round"/></g>')
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><rect x="540" y="62" width="200" height="144" rx="14" fill="#2a3033"/><path d="M540 94H740" /><path d="M566 122 586 138 566 154" fill="none" stroke="#ff5aa5" stroke-width="9" stroke-linecap="round"/><path d="M602 156H650" stroke="#ff5aa5" stroke-width="9" stroke-linecap="round"/><path d="M700 146V204L716 190 728 216 742 209 730 184H750Z" fill="{CREME}"/></g>')
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M1010 92H1130C1172 92 1184 206 1152 206C1130 206 1122 172 1104 172H1036C1018 172 1010 206 988 206C956 206 968 92 1010 92Z" fill="{CREME}"/><path d="M1022 116V148M1006 132H1038" stroke-width="11" stroke-linecap="round"/><circle cx="1112" cy="122" r="9" fill="{ROSE}" stroke-width="4"/><circle cx="1132" cy="142" r="9" fill="{BLEU}" stroke-width="4"/></g>')
    for i, (s, x) in enumerate((('Télécharge', 210), ('Installe', 640), ('Lance le jeu', 1070))): o.append(rond(x - 112, 60, 29, ENCRE)); o.append(texte(str(i + 1), x - 112, 74, 40, CREME, 'm')); o.append(texte(s, x, 300, 42, CREME, 'm', bord=ENCRE, ep=9))
    image('installer', w, h, 'Trois étapes : télécharge, installe, lance le jeu', o)

os.makedirs(ICI, exist_ok=True)
for f in (guide, appareils, installer): f()
