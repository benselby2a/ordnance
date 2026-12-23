"""Builds the Panzer IV in Blender and bakes its paint, wear and shading.

  python tools/models/pz4.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Drawn in true metres (x forward, y up, z to the tank's right), then shrunk by 1/1.07: the game draws this tank on the Panzer III's armour plates
at 1.07 scale (data/panzer3.js). Main sizes: hull 5.6 to 5.9 m long, 2.88 m wide (3.33 over the skirts), 2.68 m high; eight 0.47 m wheels a
side in pairs. It is the late type: long gun with the double brake, bolted front plates, side and turret skirts. Fittings are from general knowledge of the type: no scale drawing was to hand. The running gear's places
repeat in range/tank-model.js.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0045 else 0, seg)
def bolt(n, x, y, z, ax='z', r=0.010, h=0.008, m='steel', *_): lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.355, 0.27, 0.115), camo=(0.085, 0.10, 0.038), fade=(0.46, 0.38, 0.21), scratch=(0.44, 0.37, 0.24), dust=(0.33, 0.24, 0.135), low=1.0, scale=1.75, width=0.046, soft=0.026)
K = 1 / 1.07; TC = .107; ZL = .92; ZU = 1.07; ZT = 1.23; YF = 1.20; YR = 1.70; RR = .80; IN = (0, 1.0, 0)
WX = [1.62 - .50 * i for i in range(8)]; WY = .27; ROL = [1.36, .36, -.64, -1.64]; RY = .99; SP = (2.22, .66); IDL = (-2.40, .64)
AXS = lambda s: 'z' if s > 0 else '-z'
H = Node('hull', (0, 0, 0), .95)

# ================================================================== hull: the tub, and the box over it that overhangs the tracks
def across(a, b, hw, th=.03, m='paint'): slab(H, m, [(a[0], a[1], -hw), (b[0], b[1], -hw), (b[0], b[1], hw), (a[0], a[1], hw)], th, .004, IN)
tub = [(-2.42, .40), (1.92, .40), (2.42, .80), (2.58, 1.02), (2.40, 1.14), (1.72, 1.27), (-2.50, 1.27), (-2.62, 1.0)]
for s in (-1, 1): wall(H, 'paint', tub, .03, s * ZL)
across((-2.42, .40), (1.92, .40), ZL, .02); across((1.92, .40), (2.42, .80), ZL); across((2.42, .80), (2.58, 1.02), ZL, .05); across((2.58, 1.02), (2.40, 1.14), ZL); across((2.40, 1.14), (1.72, 1.27), ZL, .02); across((-2.42, .40), (-2.62, 1.0), ZL); across((-2.62, 1.0), (-2.62, 1.18), 1.0)
sup = [(1.72, YF), (1.66, YR), (-.88, YR), (-2.10, 1.64), (-2.52, 1.47), (-2.56, YF)]
for s in (-1, 1): wall(H, 'paint', sup, .03, s * ZU); lid(H, 'paint', [(1.71, s * ZL), (1.71, s * ZU), (-2.55, s * ZU), (-2.55, s * ZL)], .015, YF)
across((1.72, YF), (1.66, YR), ZU, .05); across((-.88, YR), (-2.10, 1.64), ZU, .02); across((-2.10, 1.64), (-2.52, 1.47), ZU, .02); across((-2.52, 1.47), (-2.62, 1.38), ZU, .02); across((-2.62, 1.38), (-2.62, 1.18), ZU, .012)
lid(H, 'paint', [(1.66, -ZU), (1.66, ZU), (-.88, ZU), (-.88, -ZU)], .02, YR, [circle(TC, 0, RR, 50)])
lathe(H, 'steel', [(RR + .035, YR), (RR + .035, YR + .010), (RR - .05, YR + .010), (RR - .05, YR - .06), (RR, YR - .06)], TC, 0, 0, 'y', 54); lathe(H, 'soot', [(RR + .10, YR - .03), (RR + .10, .62), (0, .62)], TC, 0, 0, 'y', 30); box(H, 'soot', 1.6, .22, .3, TC, .74, 0, b=.02)
for s in (-1, 1): box(H, 'soot', .32, .06, .3, TC + .4, 1.0, s * .38, b=.02); [cyl(H, 'brass', .045, .5, TC - .5 + i * .11, 1.0, s * .58, 'y', 8) for i in range(5)]
for i in range(34): a = tau * i / 34; stud(H, TC + cos(a) * (RR + .012), YR + .010, sin(a) * (RR + .012), 'y', .009, 'steel')
weld(H, [(2.583, 1.02, -.9), (2.583, 1.02, .9)], .008); weld(H, [(1.725, 1.275, -.9), (1.725, 1.275, .9)], .007); weld(H, [(1.665, YR + .002, -1.05), (1.665, YR + .002, 1.05)], .006)

# driver's plate: on it +x is the tank's left. The two-part visor, two pistol-port plugs, the ball machine gun
F = On(H, frame((1.688, 1.46, 0), (.50, .06, 0))); vis, mg = .55, -.52
for i in range(11): stud(F, -1.0 + i * .2, .215, 0, 'z', .011)
plate(F, 'paint', [(vis - .24, .012), (vis + .24, .012), (vis + .22, .11), (vis - .22, .11)], .055, b=.008); plate(F, 'paint', [(vis - .22, -.11), (vis + .22, -.11), (vis + .24, -.012), (vis - .24, -.012)], .055, b=.008); box(F, 'black', .27, .022, .03, vis, 0, .02, b=0); box(F, 'paint', .52, .03, .05, vis, .135, .02, b=.006)
plate(F, 'paint', rrect(mg - .19, -.16, mg + .19, .16, .05), .022, b=.005); [bolt(F, mg + sx * .155, sy * .125, .022, 'z', .013, .010) for sx in (-1, 1) for sy in (-1, 1)]
lathe(F, 'cast', [(.13, .02), (.127, .055), (.105, .085), (.08, .097), (.075, .08)], mg, 0, 0, 'z', 30); lathe(F, 'cast', [(.076, .06), (.066, .098), (.04, .12), (.03, .122)], mg, 0, 0, 'z', 22); cyl(F, 'dark', .022, .18, mg, 0, .20, 'z', 14); cyl(F, 'dark', .013, .10, mg, 0, .34, 'z', 10); cyl(F, 'dark', .018, .03, mg, 0, .395, 'z', 10); [ring(F, 'dark', .0225, .003, mg, 0, .15 + i * .03, 'z', 14, 5) for i in range(5)]
BO = H                                                     # the extra 30 mm: one plate on the nose, one before the driver
fb = On(BO, frame((1.690, 1.46, 0), (.50, .06, 0))); plate(fb, 'paint', [(-1.03, -.20), (1.03, -.20), (1.03, .20), (-1.03, .20)], .03, [circle(mg, 0, .20, 28), rrect(vis - .27, -.13, vis + .27, .155, .02, 2)], b=.005); [bolt(fb, x, y, .03, 'z', .017, .015) for x in (-.96, -.24, .16, .94) for y in (-.14, .14)]
nb = On(BO, frame((2.503, .91, 0), (.22, -.16, 0))); plate(nb, 'paint', [(-.88, -.115), (.88, -.115), (.88, .125), (-.88, .125)], .03, b=.005); [bolt(nb, x, y, .03, 'z', .017, .015) for x in (-.80, -.27, .27, .80) for y in (-.07, .08)]
# glacis: brake hatches either side of the drive cover, towing eyes, a spare-link bar
GN_ = (.13, .68, 0)
for z in (-.58, .58, 0):
    D = On(H, frame((2.05, 1.207, z), GN_, (1, 0, 0))); w = .22 if z else .19
    plate(D, 'paint', rrect(-w, -.22, w, .22, .05), .018, b=.005); plate(D, 'paint', rrect(-w + .04, -.18, w - .04, .18, .035), .03, b=.005)
    [hinge(On(D, T(d, -.215 if z else .215, .012)), .09) for d in (-.12, .12)]; tube(D, 'steel', [(-.06, .10, .03), (-.06, .10, .06), (.06, .10, .06), (.06, .10, .03)], .007, 6); [bolt(D, sx * (w - .07), sy * .14, .03) for sx in (-1, 1) for sy in (-1, 1)]
for s in (-1, 1):
    B1 = On(H, frame((2.50, .905, s * .60), (.22, -.16, 0))); box(B1, 'cast', .20, .20, .03, 0, 0, .015, b=.008); [bolt(B1, sx * .07, sy * .07, .03, 'z', .014, .012) for sx in (-1, 1) for sy in (-1, 1)]
    for d in (-.04, .04): plate(H, 'cast', [(2.50, .84), (2.58, .82), (2.66, .86), (2.67, .93), (2.62, .98), (2.52, .98)], .018, [circle(2.615, .90, .024, 12)], T(0, 0, s * .60 + d - .009))
    cyl(H, 'steel', .02, .14, 2.615, .90, s * .60, 'z', 12)
    # roof hatches for driver and radio operator, each with its small flare port
    D = On(H, frame((1.27, YR, s * .60), (0, 1, 0), (1, 0, 0))); plate(D, 'paint', rrect(-.28, -.20, .28, .20, .04), .016, b=.004); plate(D, 'paint', rrect(-.25, -.17, .25, .17, .03), .03, b=.005); [hinge(On(D, T(d, .195 * -1, .014)), .10) for d in (-.16, .16)]; lathe(D, 'paint', [(.07, .03), (.068, .042), (0, .046)], -.08 * s, .02, 0, 'z', 20); tube(D, 'steel', [(.12, -.05, .03), (.12, -.05, .06), (.12, .05, .06), (.12, .05, .03)], .007, 6)
    studs(H, (1.60, YR, s * 1.035), (-.82, YR, s * 1.035), 13, 'y', .010)
    # side visor by the driver, air louvres beside the engine, joint studs
    P = On(H, frame((1.36, 1.50, s * ZU), (0, 0, s))); plate(P, 'paint', rrect(-.15, -.10, .15, .10, .02), .016); slab(P, 'paint', [(-.115, -.07, .048), (.115, -.07, .048), (.115, .07, .048), (-.115, .07, .048)], .034, .012, (0, 0, -1)); box(P, 'black', .12, .013, .004, 0, .005, .049, b=0); [bolt(P, sx * .06, sy * .12, 0, 'z', .009, .012) for sx in (-1, 1) for sy in (-1, 1)]
    studs(H, (1.60, 1.66, s * ZU), (-.80, 1.66, s * ZU), 12, AXS(s), .010); studs(H, (1.60, 1.24, s * ZU), (-2.45, 1.24, s * ZU), 18, AXS(s), .010); box(H, 'paint', .02, .45, .015, -.86, 1.46, s * (ZU + .004), b=.002)
    box(H, 'paint', .98, .25, .06, -1.52, 1.44, s * (ZU + .025), b=.010); [box(H, 'dark', .90, .012, .014, -1.52, 1.345 + i * .032, s * (ZU + .057), .5 * s, 0, 0, b=.001) for i in range(7)]
# engine deck: two long slatted hatches, the smaller cooling-fan side, caps, lifting eyes
def dk(x): return YR - (-.88 - x) * .0492 if x > -2.10 else 1.64 - (-2.10 - x) * .405
def deck(x, z, w, l, slats):
    D = On(H, frame((x, dk(x), z), (-.0492, 1, 0), (1, 0, 0)))
    plate(D, 'paint', rrect(-w / 2, -l / 2, w / 2, l / 2, .03), .018, b=.005)
    if slats: box(D, 'soot', w - .12, l - .12, .006, 0, 0, .020, b=0); [box(D, 'paint', .035, l - .10, .008, -w / 2 + .09 + i * (w - .18) / 6, 0, .034, 0, .6, 0, b=.001) for i in range(7)]; [box(D, 'paint', w, .035, .03, 0, d, .025, b=.005) for d in (-l / 2 + .03, l / 2 - .03)]
    else: plate(D, 'paint', rrect(-w / 2 + .04, -l / 2 + .04, w / 2 - .04, l / 2 - .04, .025), .032, b=.005); tube(D, 'steel', [(-.05, 0, .032), (-.05, 0, .062), (.05, 0, .062), (.05, 0, .032)], .007, 6)
    for sy in (-.3, .3): hinge(On(D, T((w / 2 - .01) * (1 if z >= 0 else -1), l * sy, .016, 0, 0, pi / 2)), .10)
deck(-1.48, .55, .72, .94, True); deck(-1.48, -.55, .72, .94, True); deck(-1.06, 0, .22, .26, False); deck(-1.60, 0, .24, .60, False)
D = On(H, frame((-2.31, dk(-2.31), 0), (-.405, 1, 0), (1, 0, 0))); [plate(D, 'paint', rrect(z - .28, -.15, z + .28, .15, .03), .018, b=.005) for z in (-.55, .55)]; [lathe(D, 'cast', [(.07, 0), (.07, .02), (.05, .034), (0, .036)], z, 0, 0, 'z', 22) for z in (-.08, .12)]
for s in (-1, 1): [tube(H, 'cast', [(x - .04, dk(x), s * .99), (x, dk(x) + .055, s * .99), (x + .04, dk(x), s * .99)], .011, 8) for x in (-1.0, -2.05)]
# tail: towing bracket, idler adjusters, convoy light
R1 = On(H, frame((-2.53, .70, 0), (-1, -.33, 0))); plate(R1, 'cast', [(0, -.15), (.14, .06), (.11, .12), (-.11, .12), (-.14, .06)], .03, b=.006); lathe(R1, 'cast', [(.055, .03), (.055, .11), (.033, .12), (.033, .06), (0, .06)], 0, .03, 0, 'z', 20); [bolt(R1, x, y, .03, 'z', .014, .012) for x, y in ((0, -.10), (.10, .07), (-.10, .07))]
for s in (-1, 1): box(R1, 'cast', .15, .16, .035, s * .62, -.02, .015, b=.008); ring(R1, 'cast', .05, .016, s * .62, -.02, .07, 'x', 20, 8); [bolt(R1, s * .62 + d, e, .032, 'z', .012, .010) for d in (-.05, .05) for e in (-.075, .035)]
cyl(H, 'dark', .045, .10, -2.67, 1.24, -.82, 'x', 16); studs(H, (-2.62, 1.35, -.95), (-2.62, 1.35, .95), 12, '-x', .010)
# running gear mounts: bogie brackets with their leaf springs, roller brackets, final drives, idler mounts
for s in (-1, 1):
    ax = AXS(s)
    for j in range(4):
        xm = (WX[2 * j] + WX[2 * j + 1]) / 2
        box(H, 'cast', .20, .22, .08, xm, .52, s * (ZL + .035), b=.016); cyl(H, 'cast', .075, .16, xm, .50, s * (ZL + .08), 'z', 20); [bolt(H, xm + dx, .52 + dy, s * (ZL + .075), ax, .013, .011) for dx in (-.075, .075) for dy in (-.085, .085)]
        for q in (-1, 1): plate(H, 'cast', [(xm, .55), (xm + q * .10, .56), (xm + q * .29, .33), (xm + q * .29, .21), (xm + q * .20, .22), (xm, .44)][::q], .06, xf=T(0, 0, s * (ZL + .11) - .03), b=.010); cyl(H, 'cast', .045, .14, xm + q * .25, WY, s * (ZL + .12), 'z', 14)
        for i in range(4): box(H, 'dark', .44 - i * .08, .013, .06, xm - .02, .395 - i * .014, s * (ZL + .07), b=.001)
        box(H, 'cast', .10, .07, .07, xm + .34, .66, s * (ZL + .03), b=.012); box(H, 'rubber', .07, .035, .06, xm + .34, .615, s * (ZL + .035), b=.006)
    for x in ROL: box(H, 'cast', .09, .16, .06, x, RY - .02, s * (ZL + .03), b=.014); cyl(H, 'cast', .034, .12, x, RY, s * (ZL + .08), 'z', 14)
    lathe(H, 'cast', [(.26, 0), (.26, .06), (.21, .09), (.13, .10), (0, .10)], SP[0], SP[1], s * ZL, ax, 32); [bolt(H, SP[0] + cos(tau * i / 14) * .23, SP[1] + sin(tau * i / 14) * .23, s * (ZL + .072), ax, .012, .010) for i in range(14)]
    lathe(H, 'cast', [(.15, 0), (.15, .04), (.09, .07), (.08, .16), (0, .16)], IDL[0], IDL[1], s * ZL, ax, 24); [bolt(H, IDL[0] + cos(tau * i / 8) * .125, IDL[1] + sin(tau * i / 8) * .125, s * (ZL + .035), ax, .011, .009) for i in range(8)]
    [stud(H, 1.0 - i * .37, .86, s * ZL, ax, .012) for i in range(8)]
    # fenders: tread plate, rolled edge, stays, hinged flaps
    zi, zo = s * ZL, s * 1.44; ft = [(-2.66, YF), (1.95, YF), (2.42, 1.10)]
    for a, b in zip(ft, ft[1:]): slab(H, 'paint', [(a[0], a[1], zi), (b[0], b[1], zi), (b[0], b[1], zo), (a[0], a[1], zo)], .008, .001, (0, 0, 0)); box(H, 'paint', hypot(b[0] - a[0], b[1] - a[1]), .05, .008, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .022, zo, 0, 0, atan2(b[1] - a[1], b[0] - a[0]), b=.002)
    slab(H, 'paint', [(2.42, 1.10, zi), (2.68, .84, zi), (2.68, .84, zo), (2.42, 1.10, zo)], .008, .001, (0, 0, 0)); cyl(H, 'paint', .013, .50, 2.42, 1.108, s * 1.18, 'z', 10); tube(H, 'paint', [(2.68, .84, zi), (2.68, .84, zo)], .009, 8); slab(H, 'paint', [(-2.66, YF, zi), (-2.82, .92, zi), (-2.82, .92, zo), (-2.66, YF, zo)], .008, .001, (0, 0, 0)); cyl(H, 'paint', .013, .50, -2.66, YF + .006, s * 1.18, 'z', 10)
    for x in (1.95, 1.05, .1, -.85, -1.8): box(H, 'paint', .045, .012, .36, x, YF + .007, s * 1.26, b=.001); box(H, 'paint', .012, .04, .5, x, YF - .022, s * 1.18, b=.001); slab(H, 'paint', [(x, YF - .02, zi), (x, YF - .02, s * 1.36), (x, .98, zi)], .008, .001, (x - 1, 1.0, zi)); [bolt(H, x + d, YF + .013, s * z, 'y', .008, .007) for d in (-.03, .03) for z in (1.12, 1.40)]
    for i in range(26):
        x = -2.55 + i * .172
        if min(abs(x - q) for q in (1.95, 1.05, .1, -.85, -1.8)) > .05: box(H, 'paint', .012, .004, .30, x, YF + .001, s * 1.26, b=0)

# ================================================================== loose fittings
FITS = []
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
def roadwheel(n, x, y, z, ax='z'):
    """The twin-tyred 0.47 m wheel with its big greasing cap; +ax is its outside."""
    W = On(n, T(x, y, z, *AX[ax]))
    for h in (-.058, .058): lathe(W, 'rubber', [(.175, h - .038), (.222, h - .040), (.235, h - .028), (.235, h + .028), (.222, h + .040), (.175, h + .038)], seg=26)
    lathe(W, 'paint', [(.176, .094), (.184, .098), (.175, .10), (.165, .072), (.10, .060), (.085, .078), (.075, .10), (.055, .106), (.05, .118), (0, .122)], seg=26); lathe(W, 'paint', [(0, -.07), (.14, -.055), (.176, -.094)], seg=20)
    for i in range(6): a = tau * i / 6; stud(W, cos(a) * .115, .064, sin(a) * .115, 'y', .010, 'steel', 1.0)
f = fit('spareWheels', -.35, YF + .01, -1.27); box(f, 'paint', .60, .20, .010, 0, .13, -.135); box(f, 'paint', .60, .20, .010, 0, .13, .10); [box(f, 'paint', .010, .20, .24, d, .13, -.018) for d in (-.30, .30)]; roadwheel(f, 0, .245, -.03, '-z')
f = fit('jack', 1.0, YF + .01, 1.30); box(f, 'steel', .62, .05, .07, 0, .06, 0, b=.008); [box(f, 'dark', .035, .065, .085, -.27 + i * .09, .06, 0) for i in range(7)]; cyl(f, 'cast', .052, .13, .30, .08, 0, 'x', 14); [box(f, 'paint', .03, .12, .10, d, .05, 0) for d in (-.2, .2)]
f = fit('jackBlock', .42, YF + .01, 1.28); box(f, 'wood', .24, .15, .20, 0, .08, 0, b=.008); [box(f, 'steel', .02, .16, .21, d, .08, 0) for d in (-.07, .07)]
f = fit('extinguisher', -1.05, YF + .01, 1.28); cyl(f, 'dark', .055, .32, 0, .08, 0, 'x', 18, .012); cyl(f, 'steel', .018, .08, .19, .08, 0, 'x', 10); [ring(f, 'steel', .057, .005, d, .08, 0, 'x', 18, 5) for d in (-.09, .09)]; box(f, 'paint', .24, .02, .09, 0, .012, 0)
f = fit('toolBox', .72, YF + .01, -1.26); box(f, 'paint', .62, .19, .28, 0, .10, 0, b=.007); box(f, 'paint', .635, .02, .295, 0, .20, 0, b=.005); [box(f, 'steel', .03, .06, .008, d, .17, -.146) for d in (-.2, .2)]; [hinge(On(f, T(d, .21, .12, -pi / 2)), .07) for d in (-.2, .2)]
f = fit('shovel', -1.55, YF + .01, 1.36); tube(f, 'wood', [(-.62, .04, 0), (.36, .04, 0)], .017, 8); box(f, 'steel', .28, .008, .15, .50, .04, 0); [box(f, 'paint', .03, .05, .05, d, .024, 0) for d in (-.5, .2)]
f = fit('crowbar', -1.55, YF + .01, -1.38); tube(f, 'steel', [(-.55, .03, 0), (.50, .03, 0), (.58, .05, 0)], .015, 8); [box(f, 'paint', .025, .05, .05, d, .022, 0) for d in (-.35, .3)]
f = fit('towRope', -1.55, YF + .01, -1.24); tube(f, 'steel', curve([(-.80, .02, .04), (-.35, .025, -.03), (.1, .02, .03), (.5, .025, -.03), (.75, .02, .03)], 7), .015, 6); [ring(f, 'cast', .042, .012, x, .02, .04, 'y', 14, 6) for x in (-.85, .80)]
for s, name in ((-1, 'headlampLeft'), (1, 'headlampRight')):
    f = fit(name, 2.12, 1.165, s * 1.22); cyl(f, 'paint', .02, .12, 0, .06, 0, 'y', 10); box(f, 'paint', .10, .012, .10, 0, .012, 0)
    if s < 0: lathe(f, 'dark', [(0, -.09), (.05, -.07), (.085, -.01), (.09, .06), (.08, .085), (0, .085)], 0, .17, 0, 'x', 22); box(f, 'black', .01, .022, .1, .082, .155, 0, b=0)
    else: lathe(f, 'paint', [(0, -.085), (.04, -.065), (.072, -.01), (.078, .045), (.07, .052)], 0, .17, 0, 'x', 22); lathe(f, 'black', [(.07, .047), (0, .05)], 0, .17, 0, 'x', 20)
f = fit('muffler', -2.80, .93, .02); cyl(f, 'cast', .155, 1.18, 0, 0, .12, 'z', 30, .02); [ring(f, 'cast', .157, .008, 0, 0, z, 'z', 30, 6) for z in (-.30, .12, .54)]; tube(f, 'cast', curve([(-.02, .10, .55), (-.03, .22, .60), (-.08, .27, .62), (-.16, .26, .62)]), .040, 12); [box(f, 'steel', .20, .035, .03, .08, .06, z, b=.004) for z in (-.28, .50)]; cyl(f, 'cast', .085, .44, .03, .02, -.75, 'z', 22, .012); tube(f, 'cast', curve([(0, .06, -.75), (-.05, .16, -.75), (-.12, .17, -.75)]), .026, 8)
def link(n, m='track'):
    """One link on a face frame: x across (0.40 m), y along the track, z outward."""
    box(n, m, .40, .062, .016, 0, .012, .008); [box(n, m, .040, .05, .022, x, -.036, .010) for x in (-.17, -.085, 0, .085, .17)]; [box(n, m, .040, .035, .022, x, .05, .010) for x in (-.128, -.043, .043, .128)]; box(n, m, .40, .010, .016, 0, .03, .024); [box(n, m, .010, .06, .014, x, .008, .022) for x in (-.13, .13)]
f = fit('spareTrack', 2.30, .70, 0); fx = frame((0, 0, 0), (.40, -.50, 0)); fo = On(f, fx)
for i in range(11): link(On(f, fx @ T(-.62 + i * .124, 0, .016, 0, 0, pi / 2)))
for y in (-.21, .21): box(fo, 'steel', 1.45, .03, .02, 0, y, .024); [bolt(fo, x, y, .034, 'z', .012, .01) for x in (-.7, 0, .7)]
for s, side in ((-1, 'Left'), (1, 'Right')):                                                    # the 5 mm side skirts on their rail
    for i in range(5):
        x = 1.62 - i * .93; f = fit(f'skirt{side}{i}', x, 1.16, s * 1.655, .75); bx = .455; pts = [(-bx, -.46), (bx, -.46), (bx, .44), (-bx, .44)]
        if i == 0: pts = [(-bx, -.46), (.18, -.46), (bx, -.12), (bx, .44), (-bx, .44)]
        if i == 4: pts = [(-.22, -.46), (bx, -.46), (bx, .44), (-bx, .44), (-bx, -.10)]
        plate(f, 'paint', pts, .006, xf=T(0, 0, -.003), b=0); tube(f, 'paint', [(-bx, .41, -s * .02), (bx, .41, -s * .02)], .013, 8)
        for d in (-.27, .27): box(f, 'paint', .05, .10, .012, d, .39, s * .008); [bolt(f, d, y, s * .014, AXS(s), .010, .008) for y in (.36, .42)]; tube(f, 'paint', [(d, .40, -s * .02), (d, .36, -s * .32), (d, .33, -s * .57)], .011, 6)

# ================================================================== turret: flat plates, two-leaf doors in the sides, the drum cupola, a bin behind
U = Node('turret', (TC, 0, 0), 1.1)
class Shift:
    def __init__(s, n, p): s.node, s.name, s.xf = n, n.name, T(-p[0], -p[1], -p[2])
    def add(s, bm2, mat, xf=None): s.node.add(bm2, mat, s.xf @ xf if xf is not None else s.xf)
t = Shift(U, (TC, 0, 0)); Y0, Y1 = 1.725, 2.25; TI = (0, 1.95, 0)
lo = [(.98, .80), (.62, .965), (-.28, .965), (-.78, .74), (-.96, .50)]; hi = [(.86, .665), (.56, .73), (-.22, .73), (-.66, .57), (-.80, .42)]; hy = [2.165, 2.205, 2.25, 2.25, 2.25]
for s in (-1, 1):
    for i in range(4): slab(t, 'paint', [(lo[i][0], Y0, s * lo[i][1]), (lo[i + 1][0], Y0, s * lo[i + 1][1]), (hi[i + 1][0], hy[i + 1], s * hi[i + 1][1]), (hi[i][0], hy[i], s * hi[i][1])], .03, .004, TI)
    for i in range(1, 5): weld(t, [(lo[i][0], Y0, s * lo[i][1]), (hi[i][0], hy[i], s * hi[i][1])], .007)
slab(t, 'paint', [(-.96, Y0, -.50), (-.80, 2.25, -.42), (-.80, 2.25, .42), (-.96, Y0, .50)], .03, .004, TI); slab(t, 'paint', [(.98, Y0, -.80), (.86, 2.165, -.665), (.86, 2.165, .665), (.98, Y0, .80)], .05, .004, TI)
for i in range(2): slab(t, 'paint', [(hi[i][0], hy[i], -hi[i][1]), (hi[i + 1][0], hy[i + 1], -hi[i + 1][1]), (hi[i + 1][0], hy[i + 1], hi[i + 1][1]), (hi[i][0], hy[i], hi[i][1])], .015, .003, (0, 1.6, 0))
lid(t, 'paint', hi[2:] + [(x, -z) for x, z in hi[2:][::-1]], .015, Y1); lid(t, 'soot', lo + [(x, -z) for x, z in lo[::-1]], .02, Y0 + .02); lathe(t, 'steel', [(RR + .02, YR + .008), (RR + .02, Y0 + .008)], TC, 0, 0, 'y', 50); weld(t, [(.56, 2.207, -.72), (.56, 2.207, .72)], .005); weld(t, [(-.22, 2.252, -.72), (-.22, 2.252, .72)], .005)
GY = 1.965; FR = On(t, frame((.92, 1.945, 0), (.44, .12, 0)))                                    # front plate: +x the tank's left
for s in (-1, 1):
    plate(FR, 'paint', rrect(s * .60 - .10, -.075, s * .60 + .10, .095, .02), .03, b=.008); box(FR, 'black', .09, .014, .005, s * .60, .01, .031, b=0); [bolt(FR, s * .60 + d, .125, 0, 'z', .010, .010) for d in (-.05, .05)]
prof = [(.92, 2.13), (1.00, 2.145), (1.08, 2.10), (1.125, 2.02), (1.135, 1.94), (1.12, 1.86), (1.07, 1.79), (.98, 1.755), (.95, 1.76)]
plate(t, 'cast', prof, .86, xf=T(0, 0, -.43), b=.014); MF = On(t, frame((1.135, GY - .02, 0), (1, 0, 0))); box(t, 'paint', .05, .40, .04, 1.0, 1.95, -.46, b=.006); box(t, 'paint', .05, .40, .04, 1.0, 1.95, .46, b=.006)
lathe(MF, 'cast', [(.055, -.01), (.05, .016), (.028, .02)], -.30, .01, 0, 'z', 20); cyl(MF, 'dark', .02, .12, -.30, .01, .05, 'z', 12); cyl(MF, 'black', .022, .012, .30, .06, .0, 'z', 14, 0); ring(MF, 'cast', .03, .007, .30, .06, .002, 'z', 16, 6)
def face(i, s, u, h):      # a point on side plate i, u along it (0 front), h up it, with its outward normal
    a, b_, c, d = Vector((lo[i][0], Y0, s * lo[i][1])), Vector((lo[i + 1][0], Y0, s * lo[i + 1][1])), Vector((hi[i + 1][0], hy[i + 1], s * hi[i + 1][1])), Vector((hi[i][0], hy[i], s * hi[i][1])); nn = (b_ - a).cross(d - a).normalized(); nn = nn if nn.z * s > 0 else -nn; return a.lerp(b_, u).lerp(d.lerp(c, u), h), nn
for s in (-1, 1):
    e = s                                                                                                              # e: towards the front on this face
    c, nn = face(1, s, .56, .50); D = On(t, frame(c, nn)); plate(D, 'paint', rrect(-.33, -.24, .33, .24, .04), .012, b=.004)
    for k in (-1, 1):
        plate(D, 'paint', rrect(min(k * .008, k * .305), -.215, max(k * .008, k * .305), .215, .03), .028, b=.005)
        for y in (-.14, .14): box(D, 'paint', .10, .05, .014, k * .27, y, .03); cyl(D, 'paint', .016, .08, k * .33, y, .032, 'y', 12); [stud(D, k * .25, y + q, .037, 'z', .007, 'steel') for q in (-.012, .012)]
    slab(D, 'paint', [(e * .06, -.02, .062), (e * .22, -.02, .062), (e * .22, .10, .062), (e * .06, .10, .062)], .034, .014, (0, 0, -1)); box(D, 'black', .09, .012, .004, e * .14, .045, .063, b=0); lathe(D, 'cast', [(.055, .028), (.05, .044), (0, .048)], -e * .15, .03, 0, 'z', 18); tube(D, 'steel', [(0, -.14, .028), (e * .02, -.14, .052), (e * .10, -.12, .052)], .009, 8)
    c, nn = face(1, s, .10, .55); P = On(t, frame(c, nn)); plate(P, 'paint', rrect(-.085, -.075, .085, .075, .015), .034, b=.008); box(P, 'black', .09, .012, .004, 0, .01, .035, b=0)
    c, nn = face(2, s, .55, .45); P = On(t, frame(c, nn)); lathe(P, 'cast', [(.075, 0), (.072, .022), (.05, .032), (0, .034)], 0, 0, 0, 'z', 22); cyl(P, 'black', .012, .004, 0, 0, .035, 'z', 8)
    for i, u, h in ((0, .3, .80), (2, .1, .82)): c, nn = face(i, s, u, h); o = On(t, frame(c, nn)); tube(o, 'cast', curve([(0, -.03, -.01), (0, -.02, .04), (0, .03, .06), (0, .055, .04)]), .013, 8)
    box(t, 'paint', .70, .012, .035, .02, 2.225, s * .755, 0, 0, 0)                                                                        # rain gutter over the doors
lathe(t, 'paint', [(.14, 0), (.14, .035), (.125, .048), (0, .052)], .22, 2.225, -.38, 'y', 28); [stud(t, .22 + cos(tau * i / 6) * .115, 2.272, -.38 + sin(tau * i / 6) * .115, 'y', .008, 'steel') for i in range(6)]
lathe(t, 'paint', [(.085, 0), (.085, .018), (.065, .026), (0, .028)], .30, 2.225, .38, 'y', 22); [ring(t, 'cast', .026, .008, x, y, s * z, 'x', 14, 6) for x, y, z in ((.60, 2.215, .56), (-.62, 2.265, .42)) for s in (-1, 1)]
CX = -.46                                                                                         # cupola: drum, five blocks, a one-piece hatch and the sight ring
lathe(t, 'paint', [(.42, 2.245), (.42, 2.29), (.41, 2.30), (.375, 2.303), (.365, 2.35)], CX, 0, 0, 'y', 48); [stud(t, CX + cos(tau * i / 20) * .395, 2.30, sin(tau * i / 20) * .395, 'y', .009, 'steel') for i in range(20)]
lathe(t, 'paint', [(.365, 2.32), (.365, 2.37), (.35, 2.385), (.315, 2.39), (.315, 2.485), (.335, 2.49), (.335, 2.545), (.325, 2.557), (.29, 2.557), (.28, 2.54)], CX, 0, 0, 'y', 48)
for i in range(5):
    a = tau * i / 5; K1 = On(t, T(CX, 0, 0, 0, -a, 0) @ frame((.343, 2.435, 0), (1, 0, 0))); plate(K1, 'paint', [(-.12, .004), (.12, .004), (.11, .06), (-.11, .06)], .035, b=.008); plate(K1, 'paint', [(-.12, -.06), (.12, -.06), (.12, -.016), (-.12, -.016)], .035, b=.008); box(K1, 'black', .18, .014, .02, 0, -.006, .010, b=0)
lathe(t, 'paint', [(.285, 2.55), (.285, 2.575), (.26, 2.588), (.05, 2.60), (0, 2.60)], CX, 0, 0, 'y', 40); hinge(On(t, T(CX - .29, 2.575, 0, -pi / 2, pi / 2, 0)), .16); tube(t, 'steel', [(CX + .08, 2.595, -.06), (CX + .08, 2.63, -.06), (CX + .08, 2.63, .06), (CX + .08, 2.595, .06)], .008, 6)
box(t, 'paint', .50, .34, .98, -1.14, 1.99, 0, b=.02, seg=2); box(t, 'paint', .52, .02, 1.00, -1.14, 2.17, 0, b=.006); [box(t, 'paint', .010, .26, .30, -1.393, 1.98, z, b=.002) for z in (-.24, .24)]; [box(t, 'steel', .012, .10, .035, -1.402, 2.13, z) for z in (-.24, .24)]; [hinge(On(t, T(-.92, 2.18, z, -pi / 2)), .08) for z in (-.3, .3)]
ts = t                          # the 8 mm skirt round the turret, with doors standing opposite the hatches
pl = [(.62, 1.10), (-.62, 1.10), (-1.10, .92), (-1.50, .62), (-1.62, .30), (-1.62, 0)]
for s in (-1, 1):
    slab(ts, 'paint', [(.92, 1.76, s * 1.00), (.62, 1.76, s * 1.10), (.62, 2.27, s * 1.04), (.90, 2.22, s * .95)], .008, 0, (0, 2.0, 0))
    for (xa, za), (xb, zb) in zip(pl, pl[1:]): slab(ts, 'paint', [(xa, 1.76, s * za), (xb, 1.76, s * zb), (xb * .985, 2.27, s * zb * .945), (xa * .985, 2.27, s * za * .945)], .008, 0, (0, 2.0, 0))
    for x in (.36, -.38): box(ts, 'paint', .030, .46, .012, x, 2.01, s * 1.082, s * -.115, 0, 0, b=.001); [cyl(ts, 'paint', .016, .09, x, y, s * (1.088 - (y - 2.01) * .11), 'y', 10) for y in (1.86, 2.16)]
    box(ts, 'dark', .010, .47, .010, -.01, 2.01, s * 1.076, s * -.115, 0, 0, b=0)
    for x, z in ((.50, .75), (-.52, .66), (-1.2, .72)): tube(ts, 'paint', [(x, 2.23, s * z), (x, 2.24, s * (z + .15)), (x, 2.20, s * (1.05 if x > -1 else .80))], .012, 6)

# ================================================================== guns: pivot GP
GP = (1.02, GY)
tip = 2.76; n = Node('gun', (GP[0], GP[1], 0), 1.1); GN = n
lathe(n, 'cast', [(.185, .09), (.185, .14), (.17, .16), (.165, .30), (.15, .33), (.125, .335)], 0, 0, 0, 'x', 36); [bolt(n, .145, cos(tau * i / 8) * .172, sin(tau * i / 8) * .172, 'x', .012, .010) for i in range(8)]
lathe(n, 'paint', [(.125, .33), (.122, .62), (.11, .65), (.082, .67), (.078, .69), (.066, 1.30), (.058, tip - .36), (.058, tip - .34)], 0, 0, 0, 'x', 30)
lathe(n, 'paint', [(.058, tip - .35), (.082, tip - .34), (.084, tip - .29), (.050, tip - .28)], 0, 0, 0, 'x', 28); lathe(n, 'soot', [(.046, tip - .30), (.046, tip - .02)], 0, 0, 0, 'x', 20)
for x in (tip - .185, tip - .045): lathe(n, 'paint', [(.044, x - .025), (.105, x - .022), (.112, x - .005), (.108, x + .03), (.09, x + .044), (.044, x + .045)], 0, 0, 0, 'x', 28)
for s in (-1, 1): [box(n, 'paint', .10, .014, .09, x, s * .054, 0) for x in (tip - .245, tip - .105)]
lathe(n, 'black', [(.038, tip - .008), (.038, tip - .20), (0, tip - .20)], 0, 0, 0, 'x', 18)

# ================================================================== running gear; local +z is the outside
WH = Node('roadWheel', (0, 0, 0), 1.1); roadwheel(WH, 0, 0, 0)
RO = Node('returnRoller', (0, 0, 0), .8); r = On(RO, T(0, 0, 0, pi / 2)); lathe(r, 'steel', [(.085, -.075), (.118, -.073), (.125, -.06), (.125, .06), (.118, .073), (.085, .075)], seg=24); lathe(r, 'paint', [(.086, .074), (.078, .055), (.045, .055), (.042, .08), (0, .085)], seg=22); lathe(r, 'paint', [(0, -.06), (.085, -.074)], seg=16); [stud(r, cos(tau * i / 6) * .062, .055, sin(tau * i / 6) * .062, 'y', .008, 'steel') for i in range(6)]
SK = Node('sprocket', (0, 0, 0), .95); teeth = []
for i in range(20): a = tau * i / 20; teeth += [(cos(a + o) * R_, sin(a + o) * R_) for o, R_ in ((-.085, .345), (-.045, .388), (.045, .388), (.085, .345))]
for z in (.10, -.122): plate(SK, 'steel', teeth, .022, [circle(0, 0, .28, 36)], T(0, 0, z), b=0)
plate(SK, 'paint', circle(0, 0, .32, 44), .018, [circle(cos(tau * i / 7) * .215, sin(tau * i / 7) * .215, .058, 16) for i in range(7)], T(0, 0, .12), b=0); lathe(SK, 'cast', [(.29, -.11), (.29, .11)], 0, 0, 0, 'z', 36); lathe(SK, 'soot', [(.28, .03), (0, .03)], 0, 0, 0, 'z', 24); lathe(SK, 'paint', [(.29, -.12), (0, -.115)], 0, 0, 0, 'z', 28)
lathe(SK, 'cast', [(.145, .138), (.14, .165), (.10, .175), (.09, .205), (.04, .215), (0, .215)], 0, 0, 0, 'z', 30); [bolt(SK, cos(tau * i / 10) * .12, sin(tau * i / 10) * .12, .168, 'z', .011, .010) for i in range(10)]; [stud(SK, cos(tau * i / 20) * .302, sin(tau * i / 20) * .302, .138, 'z', .009, 'steel') for i in range(20)]
ID = Node('idler', (0, 0, 0), .95)                                                                  # the welded tubular idler
for z in (-.075, .075): ring(ID, 'steel', .285, .026, 0, 0, z, 'z', 36, 8)
for i in range(7): a = tau * i / 7; tube(ID, 'paint', [(cos(a) * .07, sin(a) * .07, .06), (cos(a) * .275, sin(a) * .275, .07)], .024, 8); tube(ID, 'paint', [(cos(a) * .07, sin(a) * .07, -.06), (cos(a) * .275, sin(a) * .275, -.07)], .024, 6)
lathe(ID, 'cast', [(.095, -.09), (.095, .10), (.08, .12), (.05, .125), (.045, .15), (0, .155)], 0, 0, 0, 'z', 26); [bolt(ID, cos(tau * i / 6) * .068, sin(tau * i / 6) * .068, .118, 'z', .010, .009) for i in range(6)]
LK = Node('link', (0, 0, 0), 1.1)        # x along the track, z across, +y inward: pitch 0.12
link(On(LK, Matrix(((0, 1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1))).to_4x4() @ Matrix.Scale(-1, 4, (1, 0, 0)))); plate(LK, 'track', [(-.028, 0), (.028, 0), (.010, .072), (-.010, .072)], .020, xf=T(0, 0, -.010), b=0)

NODES = [H, U, GN] + FITS + [WH, RO, SK, ID, LK]
make(NODES, K)
for k, n in enumerate((WH, RO, SK, ID, LK)): far(n.name, k)
if '--preview' in A:
    def inst(name, x, y, s):
        o = bpy.data.objects.new(name, objs[name].data); o.location = G(x, y, s * ZT) * K; o.rotation_euler = (0, 0, 0 if s > 0 else pi); SC.collection.objects.link(o)
    for s in (-1, 1):
        for x in WX: inst('roadWheel', x, WY, s)
        for x in ROL: inst('returnRoller', x, RY, s)
        inst('sprocket', *SP, s); inst('idler', *IDL, s)
finish(NODES, (('front', (4.8, 2.4, -3.8), (0.4, 1.05, 0), 44), ('side', (.3, 1.6, -7.4), (0.3, 1.1, 0), 42), ('rear', (-4.4, 2.9, 3.4), (-0.3, 1.05, 0), 42), ('top', (1.8, 3.8, -2.3), (0.0, 1.6, 0), 45), ('nose', (4.2, 1.7, 1.2), (1.7, 1.2, 0), 42), ('gear', (0.6, .9, -4.2), (0.7, .75, 0), 40)))
