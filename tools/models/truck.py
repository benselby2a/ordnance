"""Builds the 3-ton truck (after the Opel Blitz) in Blender and bakes its paint, wear and shading.

  python tools/models/truck.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

True metres (x forward, y up, z to the right, ground at y = 0): 6.1 m long, 2.3 m wide, wheelbase 3.60 m, 0.94 m tyres. The hit plates in
sim/soft.js follow the same outline. No driver is drawn. The wheels' places repeat in range/tank-model.js.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0045 else 0, seg)
def bolt(n, x, y, z, ax='z', r=0.010, h=0.008, m='steel', *_): lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.37, 0.285, 0.135), camo=(0.315, 0.245, 0.115), fade=(0.47, 0.385, 0.22), scratch=(0.45, 0.38, 0.25), dust=(0.42, 0.31, 0.175), low=1.0, scale=1.2, width=0.05, soft=0.08)
FA, RA, WR, CW = 2.22, -1.38, .47, .95
H = Node('hull', (0, 0, 0), 1.0)
AXS = lambda s: 'z' if s > 0 else '-z'

# ================================================================== chassis, axles, springs, exhaust
for s in (-1, 1):
    box(H, 'dark', 6.0, .17, .06, .02, .70, s * .42, b=.008); [box(H, 'dark', 6.0, .012, .10, .02, .70 + d, s * .40) for d in (-.08, .08)]
    for xa, L in ((FA, 1.15), (RA, 1.40)):
        for i in range(6): [slab(H, 'dark', [(xa + a * L * (.5 - i * .065), .60 - .10 * (1 - a * a) - i * .014, s * .48), (xa + b_ * L * (.5 - i * .065), .60 - .10 * (1 - b_ * b_) - i * .014, s * .48), (xa + b_ * L * (.5 - i * .065), .60 - .10 * (1 - b_ * b_) - i * .014, s * .56), (xa + a * L * (.5 - i * .065), .60 - .10 * (1 - a * a) - i * .014, s * .56)], .010, 0, (xa, -5, 0)) for a, b_ in ((-1, -.5), (-.5, 0), (0, .5), (.5, 1))]
        for d in (-.5, .5): box(H, 'cast', .07, .12, .10, xa + d * L, .63, s * .52, b=.012); cyl(H, 'steel', .018, .13, xa + d * L, .60, s * .52, 'z', 10)
        box(H, 'cast', .12, .03, .11, xa, .52, s * .52, b=.006); [cyl(H, 'steel', .009, .16, xa + dx, .47, s * .52 + dz, 'y', 6) for dx in (-.045, .045) for dz in (-.05, .05)]
for x in (2.75, 1.65, .55, -.65, -2.05, -2.90): box(H, 'dark', .08, .13, .84, x, .69, 0, b=.008)
cyl(H, 'dark', .045, 1.5, FA, .42, 0, 'z', 12); lathe(H, 'cast', [(.05, -.75), (.065, -.35), (.10, -.24), (.19, -.12), (.21, 0), (.19, .12), (.10, .24), (.065, .35), (.05, .75)], RA, WR, 0, 'z', 24); lathe(H, 'cast', [(.12, .10), (.12, .20), (.05, .32)], RA, WR, 0, 'x', 18); tube(H, 'steel', [(RA + .30, .48, 0), (1.45, .62, 0)], .035, 10)
box(H, 'dark', .95, .34, .40, 2.25, .78, 0, b=.03); cyl(H, 'dark', .19, .45, 1.60, .74, 0, 'x', 18)
tube(H, 'cast', curve([(2.0, .66, .30), (1.7, .50, .30), (.4, .48, .30)]), .028, 8); cyl(H, 'cast', .085, .70, -.05, .48, .30, 'x', 18, .012); tube(H, 'cast', curve([(-.40, .48, .30), (-.62, .50, .32), (-.72, .56, .62), (-.74, .55, 1.02)]), .026, 8)

# ================================================================== bonnet, radiator, bumper
def arch(x, w, y0, y1, r, k=5):      # a cross-section: flat sides, rounded shoulders, a little crown
    pts = [(x, y0, -w)] + [(x, y1 - r + r * sin(a), -w + r - r * cos(a)) for a in [pi / 2 * i / k for i in range(k + 1)]] + [(x, y1 + .02, 0)]
    return pts + [(p[0], p[1], -p[2]) for p in pts[-2::-1]]
loft(H, 'paint', [arch(x, w, .98, y, r) for x, w, y, r in ((1.86, .64, 1.60, .20), (2.1, .60, 1.585, .20), (2.5, .52, 1.545, .19), (2.85, .43, 1.49, .18), (2.96, .40, 1.455, .17))])
loft(H, 'paint', [arch(x, w, .95, y, r) for x, w, y, r in ((1.72, .95, 1.54, .12), (1.80, .93, 1.555, .16), (1.87, .76, 1.58, .20), (1.89, .66, 1.605, .20))])                      # the scuttle, swelling out to the cab
box(H, 'dark', 1.10, .014, .03, 2.40, 1.572, 0, 0, 0, -.115)
tube(H, 'paint', [(1.90, .99, -.655), (1.90, 1.42, -.655)], .008, 6); tube(H, 'paint', [(1.90, .99, .655), (1.90, 1.42, .655)], .008, 6)
for s in (-1, 1):
    ln = On(H, frame((2.40, 1.22, s * .543), (.19, 0, s)));
    for i in range(13): box(ln, 'paint', .016, .24, .022, -.36 + i * .058, 0, .004, 0, .5 * s, 0)
    box(ln, 'paint', .82, .015, .012, -.01, .14, .002); [box(ln, 'steel', .05, .03, .03, d, -.18, .012) for d in (-.32, .30)]; tube(ln, 'steel', [(-.05, .19, .0), (-.05, .19, .035), (.05, .19, .035), (.05, .19, .0)], .007, 6)
GR = [(-.30, .60), (.30, .60), (.375, .80), (.385, 1.28), (.33, 1.42), (.18, 1.485), (0, 1.50), (-.18, 1.485), (-.33, 1.42), (-.385, 1.28), (-.375, .80)]; gin = [(x * .84, .66 + (y - .60) * .875) for x, y in GR]
fr = T(2.965, 0, 0, 0, pi / 2); plate(H, 'paint', GR, .075, [gin], fr, b=.012); plate(H, 'soot', gin, .01, xf=fr)
for i in range(15): z = -.28 + i * .04; box(H, 'steel', .016, 1.40 - .66 - .20 * (z / .3) ** 2 * 1.2 if abs(z) > .15 else .75, .010, 3.02 + .018 * (1 - abs(z) / .3), 1.04, z)
box(H, 'steel', .02, .74, .022, 3.045, 1.04, 0); lathe(H, 'steel', [(.035, 0), (.03, .03), (0, .045)], 3.0, 1.515, 0, 'y', 14)
bmp = [(3.02, .50), (3.10, .50), (3.10, .64), (3.02, .64)]; loft(H, 'dark', [[(x - .10 * (abs(z) / 1.0) ** 3, y, z) for x, y in bmp] for z in (-1.0, -.85, -.6, -.3, 0, .3, .6, .85, 1.0)])
for s in (-1, 1): box(H, 'dark', .22, .10, .03, 2.98, .60, s * .42, b=.006); tube(H, 'steel', curve([(3.10, .60, s * .42), (3.19, .60, s * .42), (3.22, .56, s * .42), (3.19, .51, s * .42), (3.14, .52, s * .42)]), .015, 8); tube(H, 'steel', [(3.0, .64, s * .92), (3.0, 1.12, s * .97)], .007, 6); lathe(H, 'white', [(0, 0), (.022, .02), (0, .04)], 3.0, 1.11, s * .97, 'y', 10)
box(H, 'white', .008, .11, .46, 3.105, .57, 0); cyl(H, 'steel', .012, .22, 3.06, .72, 0, 'x', 8)

# ================================================================== cab
side = [(.38, .94), (1.80, .94), (1.84, 1.55), (1.60, 2.15), (1.50, 2.21), (.44, 2.21), (.36, 2.12)]; win = [(.64, 1.60), (1.66, 1.60), (1.49, 2.06), (1.45, 2.09), (.67, 2.09), (.64, 2.06)]
for s in (-1, 1):
    wall(H, 'paint', side, .030, s * CW, [win]); plate(H, 'glass', win, .006, xf=T(0, 0, s * (CW - .02) - .003), b=0)
    ring_ = [(.64, 1.60), (1.66, 1.60), (1.49, 2.06), (1.45, 2.09), (.67, 2.09), (.64, 2.06), (.64, 1.60)]; tube(H, 'paint', [(x, y, s * (CW + .002)) for x, y in ring_], .010, 6)
    door = [(.58, .98), (1.72, .98), (1.75, 1.54), (1.53, 2.12), (.58, 2.12), (.58, .98)]; tube(H, 'dark', [(x, y, s * (CW + .001)) for x, y in door], .005, 5)
    [box(H, 'paint', .10, .045, .02, 1.70, y, s * (CW + .008), b=.005) for y in (1.10, 1.45)]; cyl(H, 'steel', .012, .05, .70, 1.46, s * (CW + .025), 'z', 8); tube(H, 'steel', [(.70, 1.46, s * (CW + .05)), (.82, 1.46, s * (CW + .055))], .010, 8)
    box(H, 'paint', 1.10, .012, .012, 1.15, 1.555, s * (CW + .004)); box(H, 'paint', 1.12, .015, .035, 1.0, 2.215, s * (CW + .012))
    tube(H, 'steel', [(1.80, 1.62, s * CW), (1.90, 1.66, s * 1.10), (1.90, 1.78, s * 1.13)], .008, 6); box(H, 'dark', .02, .17, .11, 1.90, 1.86, s * 1.14, b=.006); box(H, 'glass', .004, .15, .09, 1.888, 1.86, s * 1.14)
slab(H, 'paint', [(.38, .94, -CW), (.38, .94, CW), (.36, 2.12, CW), (.36, 2.12, -CW)], .02, .002, (1, 1.5, 0)); box(H, 'glass', .01, .28, .80, .355, 1.86, 0); [box(H, 'paint', .02, .02, .86, .352, y, 0) for y in (1.71, 2.01)]
def roof(x, y): zz = [(-.965 + 1.93 * i / 10) for i in range(11)]; return [(x, y + .085 * (1 - (z / .965) ** 2) - (.02 if abs(z) > .96 else 0), z) for z in zz] + [(x, y - .035 + .06 * (1 - (z / .965) ** 2), z) for z in zz[::-1]]
loft(H, 'paint', [roof(x, y) for x, y in ((.33, 2.14), (.38, 2.20), (.55, 2.23), (1.0, 2.24), (1.40, 2.22), (1.55, 2.18), (1.64, 2.12))])
WS = On(H, frame((1.72, 1.85, 0), (.60, .24, 0))); g1, g2 = rrect(-.86, -.26, -.03, .235, .06), rrect(.03, -.26, .86, .235, .06)
plate(WS, 'paint', [(-CW, -.325), (CW, -.325), (CW, .315), (-CW, .315)], .03, [g1, g2], T(0, 0, -.022), b=.004)
for g in (g1, g2): plate(WS, 'glass', g, .006, xf=T(0, 0, -.012), b=0); tube(WS, 'rubber', [(x, y, .006) for x, y in g] + [(g[0][0], g[0][1], .006)], .008, 5)
for x in (-.45, .38): cyl(WS, 'steel', .018, .03, x, .27, .015, 'z', 10); tube(WS, 'steel', [(x, .27, .02), (x + .10, .0, .02)], .005, 5); box(WS, 'rubber', .014, .30, .012, x + .11, -.03, .012, 0, 0, .05)
box(H, 'soot', .5, .10, 1.7, .72, 1.28, 0, b=.02); box(H, 'canvas', .12, .50, 1.7, .48, 1.55, 0, b=.04, seg=2); box(H, 'canvas', .50, .12, 1.7, .74, 1.36, 0, b=.04, seg=2); box(H, 'soot', 1.40, .02, 1.8, 1.1, .96, 0); box(H, 'dark', .10, .22, 1.7, 1.70, 1.48, 0)
ring(H, 'dark', .20, .014, 1.36, 1.62, -.42, 'x', 28, 7); tube(H, 'dark', [(1.36, 1.62, -.42), (1.62, 1.35, -.42)], .02, 8); [tube(H, 'dark', [(1.36, 1.62, -.42), (1.36, 1.62 + .2 * sin(a), -.42 + .2 * cos(a))], .009, 5) for a in (.4, 2.74, 4.71)]
# front wings and running boards: one sweep over the wheel and down to the step
wp = [(2.99, .74), (3.0, .88), (2.95, 1.00), (2.84, 1.09), (2.66, 1.145), (2.42, 1.165), (2.16, 1.15), (1.94, 1.08), (1.76, .96), (1.62, .80), (1.50, .67), (1.36, .605), (1.0, .60), (.36, .60)]
for s in (-1, 1):
    R_ = []
    for i, (x, y) in enumerate(wp):
        a, b_ = wp[max(0, i - 1)], wp[min(len(wp) - 1, i + 1)]; L = hypot(b_[0] - a[0], b_[1] - a[1]); nx, ny = -(b_[1] - a[1]) / L, (b_[0] - a[0]) / L; nx, ny = (-nx, -ny) if ny < 0 or (abs(ny) < .1 and nx < 0) else (nx, ny)
        zi, zo = .44 if x > 1.9 else .70, 1.115; sec = [(zi, 0), (.80, .018), (zo - .06, .012), (zo - .015, -.012), (zo, -.065), (zo - .012, -.066), (zo - .04, -.022), (.80, .004), (zi, -.014)]; R_.append([(x + nx * h, y + ny * h, s * z) for z, h in sec])
    loft(H, 'paint', R_); [box(H, 'rubber', .85, .008, .012, .84, .616, s * (.80 + i * .05)) for i in range(6)]
    slab(H, 'paint', [(2.92, .72, s * .45), (2.92, 1.05, s * .45), (2.60, 1.14, s * .45), (1.90, 1.08, s * .45), (1.90, .72, s * .45)], .008, 0, (2.4, .9, 0))                        # inner valance
    [box(H, 'dark', .05, .10, .50, x, .56, s * .66) for x in (.55, 1.25)]

# ================================================================== the wooden body: floor on bearers, planked sides with iron straps, a front board; the tailboard is a part of its own
box(H, 'wood', 3.27, .05, 2.16, -1.415, 1.02, 0, b=.005); [box(H, 'wood', .09, .10, 2.14, x, .94, 0, b=.006) for x in (.10, -.55, -1.95, -2.55, -2.95)]; [box(H, 'wood', 3.2, .10, .07, -1.415, .84, s * .42, b=.006) for s in (-1, 1)]
[box(H, 'dark', 3.1, .004, .008, -1.415, 1.047, -.9 + i * .2) for i in range(10)]
for s in (-1, 1):
    for i in range(4): box(H, 'paint', 3.27, .205, .028, -1.415, 1.155 + i * .215, s * 1.085, b=.006)
    box(H, 'paint', 3.30, .035, .06, -1.415, 1.92, s * 1.085, b=.006)
    for x in (.19, -.62, -1.42, -2.22, -3.02): box(H, 'dark', .055, .93, .012, x, 1.46, s * 1.105); [bolt(H, x, 1.10 + i * .2, s * 1.110, AXS(s)) for i in range(5)]; box(H, 'dark', .05, .10, .035, x, .99, s * 1.10, b=.005)
    for x in (-.22, -1.02, -1.82, -2.62): cyl(H, 'steel', .012, .05, x, 1.30, s * 1.115, 'z', 8); tube(H, 'steel', [(x - .03, 1.30, s * 1.13), (x + .03, 1.30, s * 1.13)], .008, 6)
    wg = [(RA + .66, .84), (RA + .66, 1.0), (RA - .66, 1.0), (RA - .72, .80), (RA - .73, .66)]; [slab(H, 'paint', [(a[0], a[1] - .02, s * .66), (b_[0], b_[1] - .02, s * .66), (b_[0], b_[1] - .02, s * 1.14), (a[0], a[1] - .02, s * 1.14)], .008, .001, (RA, .3, s * .9)) for a, b_ in zip(wg, wg[1:])]
    box(H, 'rubber', .012, .30, .44, RA - .735, .50, s * .90)
for i in range(4): box(H, 'paint', .028, .205, 2.14, .205, 1.155 + i * .215, 0, b=.006)
[box(H, 'dark', .012, .90, .055, .225, 1.46, z) for z in (-.7, 0, .7)]; box(H, 'wood', 2.9, .035, .30, -1.45, 1.45, -.90, b=.006); box(H, 'wood', 2.9, .035, .30, -1.45, 1.45, .90, b=.006); [box(H, 'dark', .03, .38, .03, x, 1.24, s * .78) for x in (-.3, -1.45, -2.6) for s in (-1, 1)]
box(H, 'white', .008, .11, .40, -3.02, .86, -.45); [box(H, 'dark', .06, .09, .13, -3.03, .86, s * .80, b=.008) for s in (-1, 1)]; [box(H, 'brass', .006, .05, .08, -3.063, .86, s * .80) for s in (-1, 1)]; tube(H, 'steel', curve([(-2.98, .70, 0), (-3.12, .70, 0), (-3.15, .65, 0), (-3.10, .60, 0)]), .018, 8); box(H, 'cast', .06, .16, .20, -2.99, .70, 0, b=.01)

# ================================================================== loose parts, each its own mesh so a blast can fling it
FITS = []
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
f = fit('tailboard', -3.04, 1.48, 0); [box(f, 'paint', .028, .205, 2.12, 0, -.325 + i * .215, 0, b=.006) for i in range(4)]; [(box(f, 'dark', .012, .90, .055, -.018, -.01, z), [bolt(f, -.024, -.34 + i * .2, z, '-x') for i in range(4)]) for z in (-.80, 0, .80)]; [tube(f, 'steel', [(-.02, .36, s * 1.0), (.02, .36, s * 1.10)], .012, 6) for s in (-1, 1)]
f = fit('tilt', -1.415, 1.92, 0, 1.0)                                                                                       # the canvas on its bows: it sags between them and hangs over the side boards
def canvas(x, sag, w=1.12, y1=.97, r=.36, y0=-.20, k=6):
    o = [(-w - .01, y0)] + [(-w + r - r * cos(a) + sag * .5 * sin(a), y1 - r + r * sin(a) - sag * sin(a)) for a in [pi / 2 * i / k for i in range(k + 1)]] + [(0, y1 + .03 - sag * 1.4)]; o += [(-z, y) for z, y in o[-2::-1]]; i_ = [(z * .985, y - .012 if y > .1 else y) for z, y in o]; return [(x, y, z) for z, y in o] + [(x, y, z) for z, y in i_[::-1]]
xs = [-1.66 + 3.32 * i / 16 for i in range(17)]; loft(f, 'canvas', [canvas(x, 0 if i % 4 == 0 else (.022 if i % 4 == 2 else .015)) for i, x in enumerate(xs)])
fo = canvas(0, 0)[:17]; plate(f, 'canvas', [(z, y) for _, y, z in fo], .010, xf=T(1.655, 0, 0, 0, pi / 2), b=0)
for i in range(5):
    x = -1.62 + i * .81; bow = [p for p in canvas(x, 0)[:17]]; tube(f, 'wood', [(p[0], p[1] * .985 - .012, p[2] * .965) for p in bow], .016, 6, False)
    for s in (-1, 1): tube(f, 'canvas', [(x, .55, s * 1.128), (x, -.16, s * 1.145)], .010, 5)
for s in (-1, 1): tube(f, 'wood', [(-1.68 + i * .14, -.18 - (.025 if i % 2 else 0), s * 1.142) for i in range(25)], .007, 5); [ring(f, 'steel', .014, .004, -1.60 + i * .28, -.165, s * 1.14, 'z', 10, 5) for i in range(12)]
lathe(f, 'canvas', [(.075, -.95), (.082, -.5), (.072, 0), (.082, .5), (.075, .95)], -1.67, .80, 0, 'z', 14); [tube(f, 'wood', curve([(-1.66, .92, z), (-1.76, .82, z), (-1.70, .71, z), (-1.60, .74, z)]), .008, 5) for z in (-.55, .55)]                       # the back flap, rolled up and tied
for s, side_ in ((-1, 'Left'), (1, 'Right')):
    f = fit('headlamp' + side_, 2.74, 1.15, s * .72); cyl(f, 'paint', .022, .12, 0, .04, 0, 'y', 10); lathe(f, 'paint', [(0, -.13), (.05, -.115), (.095, -.06), (.115, .02), (.122, .05), (.112, .058)], 0, .19, 0, 'x', 26); lathe(f, 'glass' if s > 0 else 'dark', [(.112, .050), (.06, .066), (0, .07)], 0, .19, 0, 'x', 24); ring(f, 'steel', .116, .007, .052, .19, 0, 'x', 26, 6)
    if s < 0: box(f, 'black', .006, .025, .12, .070, .19, 0)
def tyre(n, z, w=.20):
    lathe(n, 'rubber', [(.265, z - w * .36), (.30, z - w * .47), (.38, z - w * .5), (.435, z - w * .46), (.455, z - w * .34), (.458, z - .012), (.445, z), (.458, z + .012), (.455, z + w * .34), (.435, z + w * .46), (.38, z + w * .5), (.30, z + w * .47), (.265, z + w * .36)], 0, 0, 0, 'z', 36)
    for i in range(30):
        a = tau * i / 30
        for s in (-1, 1): e = a + (s * .05); box(n, 'rubber', .020, .055, w * .36, cos(e) * .462, sin(e) * .462, z + s * w * .25, 0, 0, e)
def disc(n, z, s=1):
    lathe(n, 'paint', [(.262, z - .06 * s), (.275, z + .07 * s), (.262, z + .078 * s), (.245, z + .05 * s), (.235, z + .01 * s), (.17, z + .03 * s), (.125, z + .035 * s), (0, z + .035 * s)], 0, 0, 0, 'z', 30); [cyl(n, 'black', .026, .004, cos(tau * (i + .5) / 6) * .203, sin(tau * (i + .5) / 6) * .203, z + .024 * s, 'z', 12, 0) for i in range(6)]; [bolt(n, cos(tau * i / 6) * .105, sin(tau * i / 6) * .105, z + .035 * s, AXS(s), .014, .014) for i in range(6)]
f = fit('spareWheel', -.36, .66, .86); g_ = On(f, T(0, 0, 0, 0, 0, 0)); tyre(g_, 0, .19); disc(g_, 0); box(f, 'dark', .06, .06, .40, 0, 0, -.22)
f = fit('fuelTank', -.10, .72, -.84); box(f, 'paint', .86, .32, .40, 0, 0, 0, b=.045, seg=3); [box(f, 'dark', .04, .34, .42, d, 0, 0, b=.006) for d in (-.28, .28)]; cyl(f, 'steel', .035, .04, .15, .17, -.10, 'y', 14)
f = fit('toolBox', -2.50, .72, -.90); box(f, 'paint', .50, .24, .30, 0, 0, 0, b=.010); box(f, 'paint', .515, .02, .315, 0, .115, 0, b=.004); [box(f, 'steel', .03, .06, .008, d, .08, -.154) for d in (-.15, .15)]
f = fit('jerrycan', .30, .74, -1.0); box(f, 'paint', .17, .34, .34, 0, .02, 0, b=.035, seg=2); [tube(f, 'paint', [(d, .18, -.08), (d, .225, -.08), (d, .225, .08), (d, .18, .08)], .009, 6) for d in (-.045, 0, .045)]; box(f, 'paint', .176, .20, .02, 0, 0, 0)

# ================================================================== wheels; local +z is the outside
WF = Node('frontWheel', (0, 0, 0), 1.0); tyre(WF, 0); disc(WF, 0); lathe(WF, 'cast', [(.08, .03), (.075, .07), (.05, .095), (0, .10)], 0, 0, 0, 'z', 18); lathe(WF, 'dark', [(.20, -.10), (.20, -.02), (0, -.02)], 0, 0, 0, 'z', 24)
WB = Node('rearWheel', (0, 0, 0), 1.0); tyre(WB, .115); tyre(WB, -.115); disc(WB, .06, -1); lathe(WB, 'cast', [(.115, .02), (.11, .13), (.085, .17), (.05, .18), (0, .18)], 0, 0, 0, 'z', 22); [bolt(WB, cos(tau * i / 8) * .075, sin(tau * i / 8) * .075, .172, 'z', .010, .010) for i in range(8)]; [bolt(WB, cos(tau * i / 6) * .105, sin(tau * i / 6) * .105, .03, 'z', .014, .014) for i in range(6)]; lathe(WB, 'paint', [(.262, .19), (.25, .19), (.24, .05), (0, .05)], 0, 0, 0, 'z', 28); lathe(WB, 'dark', [(.22, -.20), (.22, -.05), (0, -.05)], 0, 0, 0, 'z', 24)

NODES = [H] + FITS + [WF, WB]
make(NODES)
for k, n in enumerate((WF, WB)): far(n.name, k)
if '--preview' in A:
    def inst(name, x, y, z):
        o = bpy.data.objects.new(name, objs[name].data); o.location = G(x, y, z); o.rotation_euler = (0, 0, 0 if z > 0 else pi); SC.collection.objects.link(o)
    for s in (-1, 1): inst('frontWheel', FA, WR, s * .86); inst('rearWheel', RA, WR, s * .86)
finish(NODES, (('front', (5.4, 2.0, -3.4), (.4, 1.2, 0), 46), ('side', (.1, 1.5, -7.6), (.1, 1.35, 0), 46), ('rear', (-5.4, 2.6, 3.4), (-.4, 1.2, 0), 46), ('top', (3.4, 3.6, 2.6), (1.0, 1.3, 0), 46), ('nose', (4.8, 1.5, 1.2), (2.3, 1.15, 0), 42), ('gear', (-1.4, .8, -3.4), (-1.0, .75, 0), 46)))
