"""DTS Display: our own capitals for big headings on /cinematic. Drawn here from scratch (thick stems, hairlines, wedge ends).
usage: python tools/make-display-font.py <out.woff2>      needs: fonttools, brotli, shapely"""
import sys, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from shapely.geometry import Polygon

H, S, h = 700, 80, 12          # cap height, stem, hairline
R = 94                         # thickest part of a round stroke
K = 0.5523
G = {}                         # letter -> (contours, left bearing, right bearing)

# a contour: [(x,y), ('L',(x,y)), ('C',a,b,(x,y)) …]
def poly(*p): return [p[0]] + [('L', q) for q in p[1:]]
def rect(x0, y0, x1, y1): return poly((x0, y0), (x0, y1), (x1, y1), (x1, y0))
def ell(cx, cy, rx, ry):
    a, b = rx * K, ry * K
    return [(cx - rx, cy), ('C', (cx - rx, cy + b), (cx - a, cy + ry), (cx, cy + ry)), ('C', (cx + a, cy + ry), (cx + rx, cy + b), (cx + rx, cy)),
            ('C', (cx + rx, cy - b), (cx + a, cy - ry), (cx, cy - ry)), ('C', (cx - a, cy - ry), (cx - rx, cy - b), (cx - rx, cy))]
def cut(a, b):                 # straight shapes only: a inside b
    g = Polygon(a).intersection(Polygon(b)); return poly(*list(g.exterior.coords)[:-1])
def flip(c, w):                # mirror left-right
    f = lambda q: (w - q[0], q[1])
    return [f(c[0])] + [(s[0],) + tuple(f(q) for q in s[1:]) for s in c[1:]]
def turn(c, w):                # half a turn
    f = lambda q: (w - q[0], H - q[1])
    return [f(c[0])] + [(s[0],) + tuple(f(q) for q in s[1:]) for s in c[1:]]

def arm(x0, x1, drop, run):    # hairline at the top with a wedge hanging at its right end
    return [(x0, H), ('L', (x1, H)), ('L', (x1, H - drop)), ('C', (x1 - run * .28, H - drop * .5), (x1 - run * .62, H - h), (x1 - run, H - h)), ('L', (x0, H - h))]
def foot(x0, x1, rise, run):
    return [(x0, 0), ('L', (x0, h)), ('L', (x1 - run, h)), ('C', (x1 - run * .62, h), (x1 - run * .28, rise * .5), (x1, rise)), ('L', (x1, 0))]
stem = lambda x=0: rect(x, 0, x + S, H)

G['I'] = ([stem()], 66, 66)
G['H'] = ([stem(), rect(S, 352, 480, 352 + h), stem(480)], 66, 66)
G['E'] = ([stem(), arm(0, 455, 86, 190), foot(0, 478, 124, 200), rect(S, 352, 262, 352 + h)], 66, 4)
G['F'] = ([stem(), arm(0, 455, 86, 190), rect(S, 352, 258, 352 + h)], 66, 0)
G['L'] = ([stem(), foot(0, 440, 124, 200)], 66, 0)
G['T'] = ([rect(240, 0, 240 + S, H), arm(280, 560, 86, 170), flip(arm(280, 560, 86, 170), 560)], 6, 6)
# A, V, W: a hairline and a heavy diagonal, cut clean where they meet
def vee(w, t=90, n=25, top=48):
    a, b = (w + top) / 2 - top * .06, (w - top) / 2 - top * .06     # the point, a little left of the middle
    thick = [(0, H), (t, H), (a, -4), (a - t, -4)]
    keep = [(-50, H), (w, H), (a, -4), (-50, -4)]
    hair = [(w - n, H), (w, H), (a, -4), (a - n, -4)]
    return [cut(thick, keep), poly(*hair)], a
v, _ = vee(596)
G['V'] = (v, 0, 4)
a = [turn(c, 596) for c in v]
G['A'] = (a + [rect(138, 226, 470, 226 + h)], 12, -14)
v1, _ = vee(500, 88)
off = 392
G['W'] = (v1 + [[(c[0][0] + off, c[0][1])] + [(s[0],) + tuple((q[0] + off, q[1]) for q in s[1:]) for s in c[1:]] for c in v1], 0, 4)
flag = lambda x: [(0, H), ('L', (134, H)), ('L', (96, H - 62)), ('C', (70, H - 34), (44, H - 14), (0, H - 9))]
G['N'] = ([rect(64, 0, 64 + h, H - 34), flag(0), poly((60, 660), (102, H), (134, H), (605, 110), (605, 0), (574, 0), (64, 648)), rect(605 - h - 2, 0, 605, H)], 14, 62)
mh = [(704, H), (730, H), (425, -4), (399, -4)]
G['M'] = ([rect(64, 0, 64 + h, H - 34), flag(0), cut([(34, H), (134, H), (425, -4), (325, -4)], [(0, H), (730, H), (425, -4), (0, -4)]), poly(*mh), rect(704, 0, 704 + S, H)], 14, 66)
G['X'] = ([poly((0, H), (102, H), (580, 0), (478, 0)), poly((512, H), (540, H), (44, 0), (16, 0))], 2, 2)
G['Y'] = ([poly((0, H), (94, H), (310, 330), (310, 250), (230, 250), (230, 304)), rect(230, 0, 310, 320), poly((514, H), (540, H), (310, 316), (296, 330))], 0, 0)
G['Z'] = ([flip(arm(0, 500, 110, 190), 520), poly((398, H), (510, H), (122, 0), (10, 0)), foot(10, 530, 124, 200)], 26, 8)
G['K'] = ([stem(), poly((444, H), (472, H), (S, 268), (S, 292)), poly((186, 404), (252, 476), (520, 0), (408, 0))], 66, -6)

def bowl(x0, xr, y1, y0, t, fl=.55):   # a round band from the top (y1) to the bottom (y0) of a stem letter, hairline where it starts and ends
    ym = (y0 + y1) / 2; m = x0 + (xr - x0) * (1 - fl); r = (y1 - y0) / 2
    return [(x0, y1), ('L', (m, y1)), ('C', (m + (xr - m) * .60, y1), (xr, ym + r * .60), (xr, ym)), ('C', (xr, ym - r * .60), (m + (xr - m) * .60, y0), (m, y0)), ('L', (x0, y0)), ('L', (x0, y0 + h)), ('L', (m - 14, y0 + h)),
            ('C', (m - 14 + (xr - t - m + 14) * .64, y0 + h), (xr - t, ym - r * .56), (xr - t, ym)), ('C', (xr - t, ym + r * .56), (m - 14 + (xr - t - m + 14) * .64, y1 - h), (m - 14, y1 - h)), ('L', (x0, y1 - h))]
G['B'] = ([stem(), bowl(0, 474, H, 366, 88), bowl(0, 500, 366 + h, 0, 92)], 66, 26)
G['P'] = ([stem(), bowl(0, 470, H, 318, 92)], 66, 14)
G['D'] = ([stem(), bowl(0, 620, H, 0, R, .66)], 66, 26)
leg = [(196, 336), ('C', (262, 336), (286, 268), (314, 196)), ('C', (338, 132), (356, 62), (400, 0)), ('L', (500, 0)), ('C', (446, 56), (424, 120), (398, 190)), ('C', (366, 276), (336, 330), (250, 348)), ('L', (196, 348))]
G['R'] = ([stem(), bowl(0, 450, H, 336, 90), leg], 66, 0)
G['O'] = ([ell(358, 350, 358, 362), ('hole', ell(358, 350, 358 - R, 350))], 26, 26)
tail = [(330, 120), ('C', (420, 128), (470, 40), (540, -40)), ('C', (590, -98), (650, -116), (716, -96)), ('L', (716, -108)), ('C', (640, -150), (520, -150), (450, -70)), ('C', (410, -22), (380, 60), (330, 108))]
G['Q'] = ([ell(358, 350, 358, 362), ('hole', ell(358, 350, 358 - R, 350)), tail], 26, 10)
G['C'] = ([[(640, 676), ('C', (566, 702), (470, 712), (382, 712)), ('C', (168, 712), (0, 562), (0, 350)), ('C', (0, 138), (168, -12), (382, -12)), ('C', (470, -12), (566, -2), (644, 26)), ('L', (652, 152)), ('C', (584, 52), (490, 0), (392, 0)),
             ('C', (214, 0), (R + 2, 146), (R + 2, 350)), ('C', (R + 2, 554), (214, 700), (392, 700)), ('C', (490, 700), (584, 650), (650, 556))]], 26, 14)
G['G'] = ([[(640, 676), ('C', (566, 702), (470, 712), (382, 712)), ('C', (168, 712), (0, 562), (0, 350)), ('C', (0, 138), (168, -12), (382, -12)), ('C', (470, -12), (560, 0), (626, 26)), ('L', (584, 86)), ('C', (530, 28), (466, 0), (392, 0)),
             ('C', (214, 0), (R + 2, 146), (R + 2, 350)), ('C', (R + 2, 554), (214, 700), (392, 700)), ('C', (490, 700), (584, 650), (650, 556))], rect(584, 0, 664, 330), rect(330, 322, 664, 322 + h)], 26, 62)
G['S'] = ([[(458, 686), ('C', (400, 704), (330, 712), (238, 712)), ('C', (96, 712), (0, 634), (0, 524)), ('C', (0, 408), (92, 362), (222, 306)), ('C', (344, 254), (420, 218), (420, 138)), ('C', (420, 56), (352, 0), (262, 0)), ('C', (152, 0), (66, 70), (14, 184)),
             ('L', (14, 26)), ('C', (92, 0), (168, -12), (252, -12)), ('C', (396, -12), (484, 70), (484, 188)), ('C', (484, 306), (396, 354), (270, 408)), ('C', (134, 466), (64, 498), (64, 576)), ('C', (64, 650), (136, 700), (226, 700)), ('C', (328, 700), (408, 652), (458, 556))]], 30, 28)
G['U'] = ([[(0, H), ('L', (S + 3, H)), ('L', (S + 3, 240)), ('C', (S + 3, 104), (170, 20), (286, 20)), ('C', (402, 20), (486, 116), (486, 256)), ('L', (486, H)), ('L', (486 + h + 4, H)), ('L', (486 + h + 4, 256)), ('C', (486 + h + 4, 88), (400, -12), (254, -12)), ('C', (104, -12), (0, 78), (0, 236))]], 64, 60)
G['J'] = ([[(190, H), ('L', (190 + S, H)), ('L', (190 + S, 196)), ('C', (190 + S, 62), (190, -12), (92, -12)), ('C', (52, -12), (22, -4), (0, 10)), ('L', (0, 122)), ('C', (24, 44), (62, 0), (112, 0)), ('C', (164, 0), (190, 60), (190, 160))]], 6, 66)
G['.'] = ([ell(46, 40, 46, 46)], 40, 40)
G[':'] = ([ell(46, 40, 46, 46), ell(46, 420, 46, 46)], 40, 40)
G[','] = ([ell(46, 40, 46, 46), [(92, 40), ('C', (92, -40), (60, -96), (8, -128)), ('L', (2, -118)), ('C', (40, -84), (56, -40), (50, 0))]], 40, 40)
G['!'] = ([ell(46, 40, 46, 46), poly((0, H), (92, H), (54, 190), (38, 190))], 60, 60)
G["'"] = ([poly((0, H), (78, H), (46, 480), (32, 480))], 40, 40)
G['-'] = ([rect(0, 300, 250, 300 + h + 6)], 50, 50)
G['/'] = ([poly((0, -60), (26, -60), (330, 760), (304, 760))], 20, 20)

def pts(c):
    out = [c[0]]; p = c[0]
    for s in c[1:]:
        if s[0] == 'L': out.append(s[1])
        else: out += [tuple((1 - t)**3 * p[i] + 3 * t * (1 - t)**2 * s[1][i] + 3 * t * t * (1 - t) * s[2][i] + t**3 * s[3][i] for i in (0, 1)) for t in (.25, .5, .75, 1)]
        p = s[-1]
    return out
def rev(c):
    p = [c[0]] + [s[-1] for s in c[1:]]; out = [p[-1]]
    for i in range(len(c) - 1, 0, -1):
        s = c[i]; out.append(('L', p[i - 1]) if s[0] == 'L' else ('C', s[2], s[1], p[i - 1]))
    return out
def draw(cs, dx):
    pen = TTGlyphPen(None); q = Cu2QuPen(pen, 0.5, reverse_direction=False)
    for c in cs:
        hole = c[0] == 'hole'; c = c[1] if hole else c
        P = pts(c); area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))
        if (area > 0) != hole: c = rev(c)
        m = lambda z: (round(z[0] + dx), round(z[1]))
        q.moveTo(m(c[0]))
        for s in c[1:]:
            if s[0] == 'L':
                if m(s[1]) != m(c[0]): q.lineTo(m(s[1]))
            else: q.curveTo(m(s[1]), m(s[2]), m(s[3]))
        q.closePath()
    g = pen.glyph()
    if g.numberOfContours: g.flags[0] |= 0x40        # overlapping shapes
    return g

names = {'.': 'period', ':': 'colon', ',': 'comma', '!': 'exclam', "'": 'quotesingle', '-': 'hyphen', '/': 'slash'}
glyphs, metrics, cmap = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {'.notdef': (400, 0), 'space': (290, 0)}, {32: 'space', 160: 'space'}
for ch, (cs, l, r) in G.items():
    n = names.get(ch, ch); xs = [p[0] for c in cs for p in pts(c[1] if c[0] == 'hole' else c)]
    glyphs[n] = draw(cs, l - min(xs)); metrics[n] = (round(l + max(xs) - min(xs) + r), 0); cmap[ord(ch)] = n
cmap[0x2019] = 'quotesingle'; cmap[0x2013] = 'hyphen'
for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ': cmap[ord(c.lower())] = c
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
gl = fb.font['glyf']; fb.setupHorizontalMetrics({n: (w, getattr(gl[n], 'xMin', 0) or 0) for n, (w, _) in metrics.items()})
fb.setupHorizontalHeader(ascent=900, descent=-220)
fb.setupNameTable({'familyName': 'DTS Display', 'styleName': 'Regular', 'copyright': 'Dream Team Services'})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-220, usWinAscent=900, usWinDescent=220, sCapHeight=H, sxHeight=H); fb.setupPost()
addOpenTypeFeaturesFromString(fb.font, """languagesystem DFLT dflt; languagesystem latn dflt;
feature kern {
 @round=[C G O Q]; @stem=[B D E F H I K L P R U M N];
 pos [A] [V W Y T] -90; pos [V W Y T] [A] -90; pos [A] @round -22; pos @round [A] -18; pos [A] [U] -20; pos [L] [T V W Y] -110; pos [L] @round -40;
 pos [V W Y T] @round -34; pos @round [V W Y T] -30; pos [F P] [A] -80; pos [E F] @round -18; pos [T Y V W] [S] -26; pos [S] [T V W Y] -18; pos [D] [A V W Y] -26; pos [R K] [V W Y T] -30; pos [R K] @round -14;
 pos [K X] @round -26;
} kern;""")
fb.font.flavor = 'woff2'; fb.save(sys.argv[1]); print(sys.argv[1], os.path.getsize(sys.argv[1]), 'bytes', len(glyphs), 'glyphs')
