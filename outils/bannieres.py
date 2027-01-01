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
def champi(x, y, t, c): return f'<g transform="translate({x} {y}) scale({t})" stroke="{ENCRE}" stroke-width="5" stroke-linejoin="round"><path d="M-17 0C-10 -30 -12 -50 -12 -72H12C12 -50 10 -30 17 0Z" fill="#f3e6c2"/><path d="M-66 -66C-62 -128 62 -128 66 -66C40 -54 -40 -54 -66 -66Z" fill="{c}"/><g fill="{CREME}" stroke="none"><ellipse cx="-30" cy="-86" rx="10" ry="8"/><ellipse cx="6" cy="-98" rx="13" ry="8"/><ellipse cx="38" cy="-80" rx="9" ry="7"/></g></g>'
def coccinelle(x, y, t): return f'<g transform="translate({x} {y}) scale({t})" stroke="{ENCRE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M-44 -14 -58 0M-8 -10 -12 2M32 -14 40 0" fill="none" stroke-width="8"/><path d="M52 -40C60 -62 74 -66 82 -62M58 -34C74 -50 86 -48 92 -42" fill="none"/><path d="M34 -12C38 -52 70 -56 76 -30C78 -18 68 -10 56 -10Z" fill="{ENCRE}"/><circle cx="64" cy="-32" r="6" fill="{CREME}" stroke="none"/><path d="M-72 -12C-72 -98 40 -104 48 -12C20 -4 -46 -4 -72 -12Z" fill="#e8412c"/><path d="M-14 -78C-8 -56 -8 -30 -12 -8" fill="none"/><g fill="{ENCRE}" stroke="none"><circle cx="-42" cy="-46" r="10"/><circle cx="-30" cy="-22" r="7"/><circle cx="12" cy="-52" r="10"/><circle cx="22" cy="-24" r="7"/></g></g>'
def pissenlit(x, y, t, tige=46):
    o = [f'<path d="M0 0V-{tige}" stroke="{ENCRE}" stroke-width="5"/>']
    for i in range(13): a = math.radians(-172 + i * 13.7); o.append(f'<path d="M0 -{tige}L{58 * math.cos(a):.1f} {58 * math.sin(a) - tige:.1f}" stroke="{ENCRE}" stroke-width="3"/><circle cx="{60 * math.cos(a):.1f}" cy="{60 * math.sin(a) - tige:.1f}" r="8" fill="{CREME}" stroke="{ENCRE}" stroke-width="3"/>')
    return f'<g transform="translate({x} {y}) scale({t})">{"".join(o)}</g>'
def coche(x, y, t=1): return f'<g transform="translate({x} {y}) scale({t})"><circle r="19" fill="#4cb62b" stroke="{ENCRE}" stroke-width="5"/><path d="M-8 0 -2 7 9 -7" fill="none" stroke="{CREME}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>'

def image(nom, w, h, titre, corps):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{titre}"><title>{titre}</title><style>.v{{animation:a 2.2s linear infinite}}@keyframes a{{0%,60%,100%{{opacity:.45}}20%{{opacity:1}}}}@media (prefers-reduced-motion:reduce){{.v{{animation:none}}}}</style><clipPath id="c"><rect width="{w}" height="{h}" rx="26"/></clipPath><g clip-path="url(#c)">{"".join(corps)}</g></svg>'
    open(os.path.join(ICI, nom + '.svg'), 'w', encoding='utf8', newline='\n').write(s); print(nom, len(s) // 1024, 'Ko')

def entete():
    R = random.Random(4); w, h = 1280, 560; o = [f'<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".75" stop-color="#cfe88f"/></linearGradient>', boite(0, 0, w, h, 0, 'url(#g)'), rond(1010, 90, 250, '#fffbe0', plus='opacity=".55"'), rond(1010, 90, 150, '#fffdf0', plus='opacity=".8"')]
    for n, y, c, hh, l in ((34, 400, '#b9dc7c', 330, 30), (26, 420, '#8cc65a', 300, 36)):
        for i in range(n):
            x = i * w / n + R.uniform(-18, 18); k = .42 if x < 930 else 1; o.append(herbe(x, y, hh * k * R.uniform(.7, 1.15), l * (.7 if x < 930 else 1), R.uniform(-90, 90) * k, c))
    o.append(forme([(0, h), (0, 392), *courbe([(0, 392), (260, 376), (560, 392), (860, 370), (1280, 388)]), (w, h)], '#5f9e3a')); o.append(forme([(0, h), *courbe([(0, 470), (300, 440), (700, 468), (1000, 446), (1280, 474)]), (w, h)], '#4a8a2f'))
    o += [champi(1130, 410, 1.55, '#e07a2f'), champi(1040, 404, .8, '#f0a23a')]
    o.append(ruban([(330, 590, 62), (470, 505, 44), (690, 476, 30), (850, 452, 21), (800, 424, 13), (880, 404, 8), (960, 396, 5)], BLEU, 30, 46, .36)); o.append(epingle(962, 396, BLEU, 1.15))
    o += [coccinelle(1020, 500, 1.15)]
    for x, y, c in ((560, 462, JAUNE), (612, 448, ROSE), (738, 440, VERT)): o.append(perso(x, y, c, .95))
    o.append(perso(512, 498, BLEU, 1.15, 1))
    for x, hh, l, p in ((-6, 330, 60, 60), (40, 230, 46, -50), (1268, 480, 70, -120), (1206, 250, 46, 50), (110, 150, 36, 46), (1150, 130, 32, -40), (190, 90, 26, -30)): o.append(herbe(x, 575, hh, l, p, '#1f4d1b', '#37732b'))
    o.append(texte('Carte Grounded 2', 72, 150, 104)); o.append(texte('Trouve tout dans le parc, et laisse-toi guider', 76, 212, 35, g=600)); o.append(texte('jusque dans le jeu.', 76, 256, 35, g=600)); image('banniere', w, h, 'Carte Grounded 2 : quatre joueurs minuscules suivent un chemin bleu dans l’herbe, vers un repère', o)

def carte():
    R = random.Random(11); w, h = 1280, 440; o = [boite(0, 0, w, h, 0, '#a9cf6b')]
    for x, y, rx, ry in ((210, 130, 250, 150), (1090, 300, 280, 180), (640, 40, 210, 90)):
        for k, c in ((1, '#98c35c'), (.72, '#87b650'), (.45, '#75a745')): R2 = random.Random(int(x)); o.append(forme(tache(x, y, rx * k, ry * k, R2), c))
    o += [forme(tache(600, 300, 222, 122, random.Random(5)), '#e9dca0'), forme(tache(600, 300, 196, 102, random.Random(5)), '#43a7bd', 5), forme(tache(600, 302, 120, 56, random.Random(5)), '#2b87a3')]
    T = courbe([(900, 96), (980, 130), (1040, 90), (1130, 120), (1180, 200)]); o += [trait(T, '#6b4526', 34), trait(T, '#8d6238', 20)]
    for x, y, r in ((900, 96, 30), (1040, 90, 26), (1180, 200, 34)): o.append(rond(x, y, r, '#8d6238', 6))
    for _ in range(46):
        x, y = R.uniform(20, 1260), R.uniform(16, 424)
        if ((x - 600) / 250) ** 2 + ((y - 300) / 150) ** 2 > 1 and not (860 < x < 1230 and y < 250): o.append(f'<path d="M{x:.0f} {y:.0f}l-7 -15M{x:.0f} {y:.0f}v-19M{x:.0f} {y:.0f}l7 -15" stroke="#4a7d2c" stroke-width="4" stroke-linecap="round"/>')
    o.append(ruban([(-20, 330), (120, 350), (250, 290), (330, 180), (480, 142), (700, 130), (840, 190), (900, 290), (1060, 350), (1180, 200)], ROSE, 13)); o.append(epingle(1180, 200, ROSE, 1.25))
    for x, y, c, a in ((150, 348, ROSE, 60), (430, 300, BLEU, 20), (768, 330, JAUNE, -70), (350, 60, VERT, 120)): o.append(f'<g transform="translate({x} {y})"><path transform="rotate({a})" d="M0 -46 17 -20H-17Z" fill="{ENCRE}"/><circle r="25" fill="{c}" stroke="{ENCRE}" stroke-width="6"/><circle cy="-4" r="7" fill="{ENCRE}"/><path d="M-12 14C-9 2 9 2 12 14Z" fill="{ENCRE}"/></g>')
    for x, y, c in ((70, 130, SOLEIL), (590, 276, '#4cf0c0'), (1010, 250, '#ff9d3c'), (520, 92, '#b06cff'), (900, 400, '#ff7a9a'), (1235, 380, SOLEIL)): o.append(epingle(x, y, c, .8))
    for s, x, y in (('Mare', 600, 345), ('Tunnels', 1010, 48), ('Hautes herbes', 168, 190)): o.append(texte(s, x, y, 34, CREME, 'm', bord=ENCRE, ep=8))
    image('carte', w, h, 'Vue du dessus : une mare, des tunnels, des repères de couleur et quatre joueurs', o)

def guide():
    w, h = 1280, 520; R = random.Random(8); o = [boite(0, 0, w, h, 0, '#d9eea0'), rond(1130, 70, 120, '#fff6c4')]
    for i in range(30): x = i * 44 + R.uniform(-12, 12); o.append(herbe(x, 330, R.uniform(120, 250), 24, R.uniform(-60, 60), '#bfe07f'))
    S = [(0, 170), *courbe([(0, 168), (150, 160), (290, 170)]), (318, 200), (322, 330), *courbe([(330, 352), (450, 346), (560, 350), (600, 362), (640, 430), (740, 470), (850, 462), (930, 420), (960, 356), (1020, 340), (1280, 336)])]
    o.append(forme([(590, 366), (972, 366), (972, 500), (590, 500)], '#3fa3ba')); o.append(forme([(590, 420), (972, 420), (972, 500), (590, 500)], '#2b87a3')); o.append(forme([*S, (w, h + 9), (0, h + 9)], '#7a4f2b', 6)); o.append(trait(S, '#57992f', 16)); o.append(trait([(x, 366 + 4 * math.sin(x / 13)) for x in range(606, 956, 6)], CREME, 5))
    for x, y, r in ((90, 260, 20), (200, 320, 26), (120, 420, 30), (420, 440, 24), (290, 470, 18), (1100, 430, 28), (1210, 470, 20), (520, 470, 16)): o.append(rond(x, y, r, '#936539', 0, r * .7))
    o += [herbe(700, 462, 54, 16, 20, '#4cb06a'), herbe(724, 468, 70, 16, -16, '#38935a'), herbe(890, 444, 60, 16, 18, '#4cb06a')]
    o.append(ruban([(-20, 148), (120, 142), (286, 148)], JAUNE, 12, sol=.6)); A = courbe([(296, 140), (370, 140), (440, 210), (478, 318)]); o.append(trait(A, ENCRE, 12, 'stroke-dasharray="20 20"')); o.append(trait(A, '#fff', 6, 'stroke-dasharray="20 20"'))
    o.append(ruban([(484, 332), (560, 334), (626, 378), (700, 420), (792, 436)], JAUNE, 12)); o.append(ruban([(826, 430), (900, 392), (968, 330), (1060, 320), (1122, 320)], JAUNE, 12))
    for a, b, c in ((786, 452, '#57c46a'), (812, 458, '#3ea654'), (838, 450, '#57c46a')): o.append(rond(a, b, 19, c, 4))
    o.append(epingle(812, 434, JAUNE, 1)); o.append(pissenlit(414, 148, .95)); o.append(perso(414, 212, JAUNE, 1, 1)); o.append(perso(70, 152, JAUNE, 1))
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M1130 -10V190H1230V-10" fill="#e6f7f4" opacity=".85"/><path d="M1114 318V286C1114 274 1122 268 1134 268H1226C1238 268 1246 274 1246 286V334H1114Z" fill="#f0a23a"/><path d="M1130 268V200H1230V268" fill="#bfeee6"/><rect x="1116" y="184" width="128" height="24" rx="8" fill="#f0a23a"/></g>')
    o.append(f'<path class="v" d="M1180 150V60M1154 86 1180 58 1206 86" fill="none" stroke="{ENCRE}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>')
    for s, x, y in (('Marcher', 168, 230), ('Planer', 560, 232), ('Nager', 700, 340), ('Se téléporter', 1124, 400)): o.append(texte(s, x, y, 40, CREME, 'm', bord=ENCRE, ep=9))
    image('guide', w, h, 'Coupe du terrain : le chemin marche, plane avec un pissenlit, plonge dans la mare, puis mène à un tube', o)

def etabli():
    w, h = 1280, 400; o = [boite(0, 0, w, h, 0, '#c98a4b')]; R = random.Random(2)
    for y in (0, 100, 200, 300): o.append(boite(0, y, w, 96, 0, '#d49857' if y % 200 else '#cf9150')); o.append(trait([(x, y + 50 + 9 * math.sin(x / 90 + y)) for x in range(-10, 1300, 20)], '#b97b3e', 4)); o.append(trait([(x, y + 74 + 5 * math.sin(x / 60 + y)) for x in range(-10, 1300, 20)], '#b97b3e', 3))
    o.append(boite(50, 70, 230, 230, 26, '#30502b', 7)); o.append(f'<g transform="translate(165 185) rotate(38)" stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><rect x="-9" y="-62" width="18" height="150" rx="8" fill="#b97b3e"/><path d="M-12 -74C20 -96 62 -84 78 -48C50 -52 30 -42 12 -22H-12Z" fill="#b9c4cf"/><path d="M-16 -52H16M-16 -38H16" stroke="{CREME}" stroke-width="8"/></g>')
    o.append(texte('Hache', 165, 350, 40, CREME, 'm', bord=ENCRE, ep=9)); o.append(texte('=', 332, 205, 80, ENCRE, 'm'))
    X = (385, 585, 785); o += [boite(x, 95, 170, 170, 22, '#30502b' if x < 785 else '#5a2a1c', 7) for x in X]
    o.append(f'<g transform="translate(470 180)" stroke="{ENCRE}" stroke-width="5" stroke-linejoin="round"><path d="M-50 22 34 -46 46 -32 -38 36Z" fill="#8fc94f"/><path d="M-34 42 50 -22 58 -8 -24 54Z" fill="#6fae3c"/></g>'); o.append(f'<g transform="translate(670 180)" fill="none" stroke-linecap="round"><path d="M-44 14C-30 -46 40 -46 44 2C46 42 -24 48 -26 10C-26 -16 20 -20 22 6C22 20 -2 22 -4 10" stroke="{ENCRE}" stroke-width="20"/><path d="M-44 14C-30 -46 40 -46 44 2C46 42 -24 48 -26 10C-26 -16 20 -20 22 6C22 20 -2 22 -4 10" stroke="#e8dcb0" stroke-width="10"/></g>')
    K = '<path d="M-46 30 -38 -18 -6 -44 34 -30 48 12 22 42Z" fill="{}"/><path d="M-38 -18 2 -4 34 -30M2 -4 22 42M2 -4 -46 30" fill="none"/>'; o.append(f'<g transform="translate(870 180)" stroke="{ENCRE}" stroke-width="5" stroke-linejoin="round" opacity=".4">{K.format("#cfd6dc")}</g>')
    o += [coche(545, 105, 1.25), coche(745, 105, 1.25)]; o.append(f'<circle cx="945" cy="105" r="24" fill="#ff503a" stroke="{ENCRE}" stroke-width="6"/><path d="M945 92V107M945 117V118" stroke="{CREME}" stroke-width="7" stroke-linecap="round"/>')
    for s, x in (('3 / 3', 470), ('2 / 2', 670), ('0 / 2', 870)): o.append(texte(s, x, 318, 38, CREME, 'm', bord=ENCRE, ep=9))
    o.append(forme(tache(1150, 250, 118, 84, random.Random(3)), '#87b650', 6)); o.append(ruban([(968, 190), (1020, 170), (1060, 220), (1100, 262), (1160, 262)], VERT, 12, 40)); o.append(f'<g transform="translate(1184 268) scale(.72)" stroke="{ENCRE}" stroke-width="7" stroke-linejoin="round">{K.format("#cfd6dc")}</g>'); o.append(epingle(1184, 236, VERT, 1.2)); image('etabli', w, h, 'Une recette de hache : deux ingrédients déjà en stock, le troisième manque et un chemin mène où le trouver', o)

def miniature(x, y, w, h, c, k, haut=False):  # la carte vue sur un écran ; haut : tenu debout
    if haut: L, H, P, mare, bois = 90, 190, [(22, 30), (58, 50), (34, 92), (50, 140)], (66, 104, 26, 22), (18, 168, 34, 24)
    else: L, H, P, mare, bois = 200, 120, [(40, 30), (80, 36), (112, 70), (140, 84)], (60, 78, 44, 24), (150, 36, 38, 24)
    return f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="0 0 {L} {H}" preserveAspectRatio="xMidYMid slice"><rect width="{L}" height="{H}" fill="#a9cf6b"/>{forme(tache(*mare, random.Random(k)), "#43a7bd", 3)}{forme(tache(*bois, random.Random(k + 1)), "#75a745")}{ruban(P, c, 6, 30)}{epingle(*P[-1], c, .62)}</svg>'
def appareils():
    w, h = 1280, 450; o = [boite(0, 0, w, h, 0, '#8fd3cf'), forme([(0, h), *courbe([(0, 320), (320, 306), (700, 322), (1000, 306), (1280, 320)]), (w, h)], '#5f9e3a')]
    for P, c in (([(500, 336), (330, 376), (165, 346)], JAUNE), ([(520, 336), (820, 392), (1090, 318)], VERT), ([(520, 330), (700, 364), (870, 312)], ROSE)): C = courbe(P); o.append(trait(C, ENCRE, 16)); o.append(trait(C, c, 8))
    def ecran(x, y, l, t, c, k, pied=True, haut=False): return (f'<path d="M{x + l / 2 - 26} {y + t}L{x + l / 2 - 36} {y + t + 42}H{x + l / 2 + 36}L{x + l / 2 + 26} {y + t}Z" fill="#8d9a93" stroke="{ENCRE}" stroke-width="6"/>' if pied else '') + boite(x, y, l, t, 16, '#2a332c', 6) + miniature(x + 14, y + 14, l - 28, t - 28, c, k, haut)
    o += [ecran(40, 144, 250, 160, JAUNE, 21), ecran(320, 56, 380, 236, BLEU, 5), ecran(745, 124, 250, 190, ROSE, 31, False), ecran(1035, 114, 112, 206, VERT, 41, False, True)]
    o.append(perso(1232, 348, VERT, 1.5)); o.append(perso(1184, 356, ROSE, 1.35, 1))
    for s, x in (('PC d’un ami', 165), ('Ton PC', 510), ('Tablette', 870), ('Téléphone', 1100)): o.append(texte(s, x, 428, 38, CREME, 'm', bord=ENCRE, ep=9))
    image('appareils', w, h, 'La même carte sur ton PC, le PC d’un ami, une tablette et un téléphone', o)

def installer():
    w, h = 1280, 330; o = [boite(0, 0, w, h, 0, '#f6df8a'), forme([(0, h), *courbe([(0, 222), (400, 208), (860, 226), (1280, 210)]), (w, h)], '#87b650')]; o.append(ruban([(-20, 232), (210, 226), (640, 232), (1070, 226), (1300, 232)], BLEU, 15, 52, .7))
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M130 76H190L208 96H290V206H130Z" fill="#f0a23a"/><path d="M130 116H290V206H130Z" fill="#facb00"/><path d="M210 128V172M190 156 210 178 230 156" fill="none" stroke-width="11" stroke-linecap="round"/></g>')
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><rect x="540" y="62" width="200" height="144" rx="14" fill="#30502b"/><path d="M540 94H740" /><path d="M566 122 586 138 566 154" fill="none" stroke="#7dff5c" stroke-width="9" stroke-linecap="round"/><path d="M602 156H650" stroke="#7dff5c" stroke-width="9" stroke-linecap="round"/><path d="M700 146V204L716 190 728 216 742 209 730 184H750Z" fill="{CREME}"/></g>')
    o.append(f'<g stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"><path d="M1010 92H1130C1172 92 1184 206 1152 206C1130 206 1122 172 1104 172H1036C1018 172 1010 206 988 206C956 206 968 92 1010 92Z" fill="{CREME}"/><path d="M1022 116V148M1006 132H1038" stroke-width="11" stroke-linecap="round"/><circle cx="1112" cy="122" r="9" fill="{ROSE}" stroke-width="4"/><circle cx="1132" cy="142" r="9" fill="{BLEU}" stroke-width="4"/></g>')
    for i, (s, x) in enumerate((('Télécharge', 210), ('Installe', 640), ('Lance le jeu', 1070))): o.append(rond(x - 112, 60, 29, ENCRE)); o.append(texte(str(i + 1), x - 112, 74, 40, CREME, 'm')); o.append(texte(s, x, 300, 42, CREME, 'm', bord=ENCRE, ep=9))
    image('installer', w, h, 'Trois étapes : télécharge, installe, lance le jeu', o)

os.makedirs(ICI, exist_ok=True)
for f in (entete, carte, guide, etabli, appareils, installer): f()
