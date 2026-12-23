"""Builds the Panther Ausf. G in Blender and bakes its paint, wear and shading.

  python tools/models/panther.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Drawn in true metres (x forward, y up, z to the tank's right), then shrunk by 1/1.25: the game draws this tank on the Panzer III's armour plates
at 1.25 scale (data/panzer3.js). Main sizes: hull 6.87 m long and 3.27 m wide over the skirts, 2.99 m high, gun 8.86 m from the tail; plate slopes
55 (glacis and lower nose), 29 (upper side), 30 (rear), 12 and 25 degrees (turret). Fittings are from general knowledge of the type: no
scale drawing was to hand. The running gear's places repeat in range/tank-model.js.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0045 else 0, seg)
def bolt(n, x, y, z, ax='z', r=0.012, h=0.010, m='steel', *_): lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.33, 0.265, 0.115), camo=(0.062, 0.085, 0.032), fade=(0.43, 0.36, 0.20), scratch=(0.42, 0.36, 0.23), dust=(0.21, 0.155, 0.095), low=.95, scale=1.45, width=0.060, soft=0.022)
K = 1 / 1.25; TC = .125; ZT = 1.305; ZL = .93; ZS, ZR = 1.52, 1.17; YS, YR = 1.27, 1.90; RR = .825
WX = [1.83 - .56 * i for i in range(8)]; WY = .485; SP = (2.62, .90); IDL = (-2.78, .74)
IN = (0, 1.2, 0)
H = Node('hull', (0, 0, 0), .95)
AXS = lambda s: 'z' if s > 0 else '-z'

# ================================================================== hull: the tub between the tracks, and the sloped box over them
def rx(y): return -2.72 - (y - .56) * .577                                # the undercut tail plate
def gx(y): return 3.28 - (y - 1.07) * 1.428                               # the glacis
def zs(y): return ZS - (y - YS) / (YR - YS) * (ZS - ZR)                   # the upper sides lean in
for s in (-1, 1): wall(H, 'paint', [(rx(.56), .56), (2.55, .56), (3.28, 1.07), (gx(YS), YS), (rx(YS), YS)], .04, s * ZL)
slab(H, 'paint', [(rx(.56), .56, -ZL), (2.55, .56, -ZL), (2.55, .56, ZL), (rx(.56), .56, ZL)], .02, .003, IN)
slab(H, 'paint', [(2.55, .56, -ZL), (3.28, 1.07, -ZL), (3.28, 1.07, ZL), (2.55, .56, ZL)], .05, .005, IN)
GL_ = frame((3.28, 1.07, 0), (.574, .819, 0)); GU = lambda y: (y - 1.07) / .5735                       # on the glacis: +x the tank's left, y up the slope
G1 = On(H, GL_)
plate(G1, 'paint', [(-ZL, 0), (ZL, 0), (ZL, GU(YS)), (ZS, GU(YS)), (ZR, GU(YR)), (-ZR, GU(YR)), (-ZS, GU(YS)), (-ZL, GU(YS))], .08, xf=T(0, 0, -.08), b=.006)
for s in (-1, 1):
    slab(H, 'paint', [(gx(YS), YS, s * ZS), (gx(YR), YR, s * ZR), (rx(YR), YR, s * ZR), (rx(YS), YS, s * ZS)], .05, .005, IN)
    lid(H, 'paint', [(gx(YS), s * ZL), (gx(YS), s * ZS), (rx(YS), s * ZS), (rx(YS), s * ZL)], .02, YS)
    weld(H, [(gx(YS), YS, s * (ZS + .002)), (gx(YR), YR, s * (ZR + .002))], .008); weld(H, [(rx(YS), YS, s * ZS), (rx(YR), YR, s * ZR)], .008)
    # the interlocked joint of glacis and side: the notches show in the corner
    for i in range(3): y = 1.42 + i * .17; box(H, 'paint', .10, .055, .02, gx(y) - .055, y, s * (zs(y) + .003), s * -.507, 0, 0, b=.002)
R0 = frame((rx(1.23), 1.23, 0), (-1, -.577, 0)); BK = On(H, R0)                                                          # tail plate: +x the tank's right, y up the slope
LU = lambda y: (y - 1.23) / cos(math.radians(30))
plate(BK, 'paint', [(-ZL, LU(.56)), (ZL, LU(.56)), (ZL, LU(YS)), (ZS, LU(YS)), (ZR, LU(YR)), (-ZR, LU(YR)), (-ZS, LU(YS)), (-ZL, LU(YS))], .04, xf=T(0, 0, -.04), b=.006)
weld(H, [(3.283, 1.07, -.91), (3.283, 1.07, .91)], .010); weld(H, [(gx(YR) + .004, YR + .002, -1.15), (gx(YR) + .004, YR + .002, 1.15)], .008)
FANS = [(-2.16, s * .74) for s in (-1, 1)]
lid(H, 'paint', [(gx(YR) - .01, -ZR), (gx(YR) - .01, ZR), (rx(YR), ZR), (rx(YR), -ZR)], .02, YR, [circle(TC, 0, RR, 52), *[circle(x, z, .25, 28) for x, z in FANS]])
lathe(H, 'steel', [(RR + .035, YR), (RR + .035, YR + .016), (RR - .05, YR + .016), (RR - .05, YR - .07), (RR, YR - .07)], TC, 0, 0, 'y', 56); lathe(H, 'soot', [(RR + .12, YR - .03), (RR + .12, .75), (0, .75)], TC, 0, 0, 'y', 32)
box(H, 'soot', 1.7, .24, .32, TC, .87, 0, b=.02)
for s in (-1, 1): box(H, 'soot', .35, .06, .32, TC + .4, 1.2, s * .4, b=.02); [cyl(H, 'brass', .045, .6, TC - .55 + i * .11, 1.2, s * .6, 'y', 8) for i in range(5)]
for i in range(36): a = tau * i / 36; stud(H, TC + cos(a) * (RR + .012), YR + .016, sin(a) * (RR + .012), 'y', .010, 'steel')

# glacis: the ball-mounted machine gun on the tank's right, travel lock, towing eyes; one hooded lamp on the left mudguard
m_ = On(H, GL_ @ T(-.52, GU(1.58), 0))
lathe(m_, 'cast', [(.215, 0), (.212, .03), (.185, .075), (.15, .105), (.115, .118), (.105, .10), (.10, .09)], seg=36, ax='z'); B_ = On(H, frame((gx(1.58) + .03, 1.62, .52), (1, .08, 0)))
lathe(B_, 'cast', [(.118, 0), (.108, .055), (.078, .095), (.035, .112), (.03, .115)], 0, 0, 0, 'z', 28); cyl(B_, 'dark', .024, .20, 0, 0, .20, 'z', 14); cyl(B_, 'dark', .014, .10, 0, 0, .35, 'z', 10); cyl(B_, 'dark', .02, .03, 0, 0, .41, 'z', 10); [ring(B_, 'dark', .0245, .003, 0, 0, .13 + i * .035, 'z', 14, 5) for i in range(5)]
for d in (-.055, .055): box(H, 'cast', .03, .42, .025, gx(1.72) + .11, 1.93, d, 0, 0, -.35, b=.006)
ring(H, 'cast', .085, .018, gx(1.72) + .20, 2.13, 0, 'x', 24, 8, pi * 1.15, -.08 * pi); cyl(H, 'cast', .025, .22, gx(1.72) + .04, 1.755, 0, 'z', 12); box(G1, 'cast', .26, .10, .035, 0, GU(1.71), .015, b=.008)
for s in (-1, 1):
    plate(H, 'cast', [(3.02, .93), (3.27, 1.12), (3.40, 1.10), (3.45, 1.02), (3.40, .93), (3.20, .86)], .05, [circle(3.375, 1.02, .042, 16)], T(0, 0, s * .80 - .025), b=.008); cyl(H, 'steel', .03, .17, 3.375, 1.02, s * .80, 'z', 14); ring(H, 'steel', .07, .02, 3.42, .95, s * .80, 'z', 18, 8)
    # front mudguards, rising off the glacis corner and curling down before the sprocket; the narrow ledge along the side that carries the skirts
    pr = [(gx(YS) - .02, YS + .012), (3.16, YS + .005), (3.30, 1.20), (3.38, 1.08), (3.40, .98)]
    for a, b in zip(pr, pr[1:]): slab(H, 'paint', [(a[0], a[1], s * (ZL + .01)), (b[0], b[1], s * (ZL + .01)), (b[0], b[1], s * 1.635), (a[0], a[1], s * 1.635)], .008, .001, (2.6, .6, 0))
    plate(H, 'paint', pr + [(3.20, 1.10), (gx(YS) - .02, 1.12)], .006, xf=T(0, 0, s * 1.632 - .003), b=0); tube(H, 'paint', [(3.40, .98, s * (ZL + .01)), (3.40, .98, s * 1.635)], .010, 8); [box(H, 'paint', .30, .012, .02, 3.14, YS + .012, s * z, b=.002) for z in (1.12, 1.45)]
    lid(H, 'paint', [(gx(YS), s * ZS), (gx(YS), s * 1.632), (-3.02, s * 1.632), (-3.02, s * ZS)], .008, YS - .002); box(H, 'paint', 6.0, .035, .008, .0, YS - .015, s * 1.630, b=.002)
    for i in range(10): x = 2.6 - i * .6; box(H, 'paint', .035, .010, .12, x, YS + .004, s * 1.575, b=.001); bolt(H, x, YS + .009, s * 1.60, 'y')

# roof ahead of the turret: two pivoting hatches, the driver's periscope, a ventilator between
for s in (-1, 1):
    D = On(H, frame((1.56, YR, s * .63), (0, 1, 0), (1, 0, 0)))
    plate(D, 'paint', rrect(-.27, -.20, .27, .22, .09), .024, b=.006); plate(D, 'paint', rrect(-.225, -.155, .225, .175, .07), .036, b=.006); [box(D, 'cast', .07, .13, .03, d, -.215, .025, b=.006) for d in (-.14, .14)]; cyl(D, 'cast', .02, .36, 0, -.235, .035, 'x', 12); tube(D, 'steel', [(-.06, .06, .036), (-.06, .06, .07), (.06, .06, .07), (.06, .06, .036)], .008, 6); [bolt(D, sx * .19, sy * .13 + .01, .036) for sx in (-1, 1) for sy in (-1, 1)]
lathe(H, 'cast', [(.12, 0), (.115, .03), (.09, .045), (.085, .09), (.07, .105), (0, .11)], 1.86, YR, -.62, 'y', 26); box(H, 'black', .01, .035, .10, 1.945, YR + .07, -.62, b=0); box(H, 'cast', .13, .03, .16, 1.88, YR + .115, -.62, b=.008)
lathe(H, 'paint', [(.15, 0), (.15, .03), (.135, .045), (0, .052)], 1.56, YR, 0, 'y', 30); [bolt(H, 1.56 + cos(tau * i / 8) * .12, YR + .045, sin(tau * i / 8) * .12, 'y') for i in range(8)]
for x in (1.98, -1.10, -3.28): [tube(H, 'cast', [(x - .05, YR, s * 1.05), (x, YR + .065, s * 1.05), (x + .05, YR, s * 1.05)], .014, 8) for s in (-1, 1)]

# engine deck: the round fan openings with their guards, four intake grilles, the engine hatch, caps
for x, z in FANS:
    lathe(H, 'cast', [(.25, -.05), (.25, .0), (.30, .0), (.295, .035), (.27, .045), (.255, .04), (.25, 0)], x, YR, z, 'y', 40); lathe(H, 'soot', [(.25, -.12), (0, -.12)], x, YR, z, 'y', 24); lathe(H, 'cast', [(.07, -.06), (.07, .02), (.05, .035), (0, .04)], x, YR, z, 'y', 20)
    for i in range(10): a = tau * i / 10; box(H, 'cast', .20, .035, .014, x + cos(a) * .16, YR + .008, z + sin(a) * .16, 0, -a, 0, b=.002); bolt(H, x + cos(a) * .285, YR + .033, z + sin(a) * .285, 'y')
    for i in range(4): ring(H, 'steel', .10 + i * .042, .004, x, YR + .030, z, 'y', 28, 5)
    for gx_, gl in ((-1.40, .56), (-2.91, .60)):
        box(H, 'soot', gl, .012, .52, gx_, YR + .004, z, b=.002); [box(H, 'paint', gl + .06, .035, .03, gx_, YR + .015, z + d, b=.005) for d in (-.275, .275)]; [box(H, 'paint', .03, .035, .52, gx_ + d, YR + .015, z, b=.005) for d in (-gl / 2 - .015, gl / 2 + .015)]
        for i in range(9): box(H, 'paint', gl, .006, .045, gx_, YR + .020, z - .22 + i * .055, .7, 0, 0, b=.001)
        for i in range(3): box(H, 'steel', .008, .008, .54, gx_ - gl / 2 + (i + .5) * gl / 3, YR + .036, z, b=.001)
D = On(H, frame((-1.98, YR, 0), (0, 1, 0), (1, 0, 0)))
plate(D, 'paint', rrect(-.40, -.62, .40, .62, .05), .022, b=.006)
for y in (-.30, .28): lathe(D, 'cast', [(.10, .022), (.10, .05), (.125, .055), (.12, .08), (.05, .10), (0, .102)], 0, y, 0, 'z', 26)
for sx in (-1, 1): [hinge(On(D, T(sx * .36, y, .022, 0, 0, pi / 2)), .14) for y in (-.42, 0, .42)]; tube(D, 'steel', [(sx * .22, -.06, .022), (sx * .22, -.06, .06), (sx * .22, .06, .06), (sx * .22, .06, .022)], .009, 6)
for x, z, r in ((-2.88, 0, .13), (-3.14, .22, .075), (-3.14, -.22, .075), (-1.18, 0, .09)): lathe(H, 'cast', [(r, 0), (r, .022), (r * .85, .034), (r * .4, .036), (r * .36, .055), (0, .057)], x, YR, z, 'y', 24); [bolt(H, x + cos(tau * i / 5) * r * .8, YR + .03, z + sin(tau * i / 5) * r * .8, 'y', .009, .008) for i in range(5)]
cyl(H, 'cast', .055, .10, -3.30, YR + .05, .86, 'y', 18)
# tail plate: the round engine access cover, idler adjusting covers, towing eyes, convoy light
lathe(BK, 'cast', [(.27, 0), (.268, .03), (.24, .045), (.10, .05), (.09, .065), (0, .068)], 0, .0, 0, 'z', 36); [bolt(BK, cos(tau * i / 12) * .235, sin(tau * i / 12) * .235, .045, 'z', .014, .012) for i in range(12)]
plate(BK, 'cast', [(-.13, -.62), (.13, -.62), (.10, -.42), (-.10, -.42)], .03, b=.006); cyl(BK, 'cast', .045, .12, 0, -.53, .08, 'z', 16); ring(BK, 'steel', .05, .016, 0, -.53, .14, 'x', 18, 8)
for s in (-1, 1):
    lathe(BK, 'cast', [(.085, 0), (.08, .02), (.05, .03), (0, .032)], s * .70, -.12, 0, 'z', 22); lathe(BK, 'cast', [(.055, 0), (.05, .02), (0, .025)], s * .36, .28, 0, 'z', 18)
    for d in (-.035, .035): box(BK, 'cast', .022, .20, .14, s * .72 + d, -.52, .06, b=.008)
    cyl(BK, 'steel', .026, .12, s * .72, -.52, .09, 'x', 12)
cyl(BK, 'dark', .035, .09, -.98, .42, .06, 'z', 14); studs(BK, (-1.05, LU(YR) - .05, 0), (1.05, LU(YR) - .05, 0), 14, 'z', .010)
# upper sides: stowage racks, clamps
for s in (-1, 1):
    SD = On(H, frame((0, 1.585, s * zs(1.585)), (0, .5, s * .87))); e = 1 if s > 0 else -1                                            # e: towards the front on this face
    for x in (1.35, .35, -.65, -1.65): box(SD, 'paint', .03, .50, .012, e * x, 0, .006, b=.002); [bolt(SD, e * x, y, .012) for y in (-.2, .2)]
    box(SD, 'paint', 3.1, .035, .012, e * -.15, -.20, .008, b=.002); box(SD, 'paint', 3.1, .035, .012, e * -.15, .20, .008, b=.002)
    # running gear mounts: swing arms with their bump stops, final drive housing, idler arm
    for i, x in enumerate(WX):
        cyl(H, 'cast', .10, .08, x + .30, .66, s * (ZL + .03), 'z', 20); tube(H, 'cast', [(x + .30, .66, s * 1.0), (x + .12, .55, s * 1.01), (x, WY, s * 1.01)], .055, 10); cyl(H, 'cast', .055, .34, x, WY, s * 1.14, 'z', 14); [bolt(H, x + .30 + cos(a) * .075, .66 + sin(a) * .075, s * (ZL + .07), AXS(s)) for a in (.3, 1.87, 3.44, 5.0)]
        if i in (0, 1, 6, 7): box(H, 'cast', .10, .10, .09, x + .06, .98, s * (ZL + .04), b=.012); box(H, 'rubber', .07, .05, .08, x + .06, .91, s * (ZL + .045), b=.008)
    lathe(H, 'cast', [(.33, 0), (.33, .08), (.27, .12), (.17, .13), (0, .13)], SP[0], SP[1], s * ZL, AXS(s), 36); [bolt(H, SP[0] + cos(tau * i / 16) * .295, SP[1] + sin(tau * i / 16) * .295, s * (ZL + .10), AXS(s), .014, .012) for i in range(16)]
    box(H, 'cast', .42, .16, .10, IDL[0] + .14, IDL[1] + .02, s * (ZL + .04), 0, 0, .12, b=.02); cyl(H, 'cast', .08, .22, IDL[0], IDL[1], s * (ZL + .10), 'z', 18); cyl(H, 'cast', .075, .12, -2.42, .84, s * (ZL + .05), 'z', 18)
    cyl(H, 'cast', .07, .10, 2.12, .86, s * (ZL + .04), 'z', 18); cyl(H, 'rubber', .09, .09, 2.12, .86, s * (ZL + .13), 'z', 20)                       # the small skid roller behind the sprocket

# ================================================================== loose fittings
FITS = []
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
def link(n, m='track'):
    """One link on a face frame: x across (0.66 m), y along the track, z outward. Pitch 0.15."""
    box(n, m, .66, .085, .018, 0, .014, .009); [box(n, m, .058, .06, .026, x, -.046, .013) for x in (-.30, -.15, 0, .15, .30)]; [box(n, m, .058, .045, .026, x, .062, .013) for x in (-.225, -.075, .075, .225)]
    box(n, m, .66, .014, .022, 0, .034, .028); [box(n, m, .014, .075, .018, x, .008, .026) for x in (-.29, -.145, 0, .145, .29)]; [box(n, m, .06, .012, .018, x, -.012, .026, 0, 0, a) for x, a in ((-.218, .6), (-.072, -.6), (.072, .6), (.218, -.6))]
def leaning(name, x, s, y=1.585, off=.02):
    f = fit(name, x, y, s * (zs(y) + off)); return f, On(f, frame((0, 0, 0), (0, .5, s * .87))), (1 if s > 0 else -1)
for s, side in ((-1, 'Left'), (1, 'Right')):
    for i in range(5):                                                                                                       # the thin plates over the top run of the track
        x = 2.32 - i * 1.17; f = fit(f'skirt{side}{i}', x, 1.10, s * 1.640, .7); bx = .575; pts = [(-bx, -.17), (bx, -.17), (bx, .17), (-bx, .17)]
        if i == 0: pts = [(-bx, -.17), (.40, -.17), (.62, -.02), (.62, .17), (-bx, .17)]
        plate(f, 'paint', pts, .006, xf=T(0, 0, -.003), b=0); [bolt(f, d, .125, s * .003, AXS(s), .013, .010) for d in (-.45, 0, .45)]; box(f, 'paint', 1.12, .012, .010, 0, -.155, s * .006)
    f, o, e = leaning('spareTrack' + side, -2.55, s, 1.585, .03)
    for i in range(4): link(On(o, T(-.24 + i * .155, 0, .035, 0, 0, pi / 2) @ T(0, 0, 0)))
    box(o, 'steel', .70, .03, .02, 0, .27, .03); box(o, 'steel', .70, .03, .02, 0, -.27, .03)
f, o, e = leaning('cleaningTube', .10, -1, 1.70, .10); cyl(o, 'paint', .085, 2.05, 0, 0, 0, 'x', 24, .01); [ring(o, 'paint', .086, .007, d, 0, 0, 'x', 24, 6) for d in (-.75, 0, .75)]; [cyl(o, 'paint', .092, .03, d, 0, 0, 'x', 24) for d in (-1.03, 1.03)]; [box(o, 'steel', .04, .10, .012, d, -.05, .083) for d in (-.75, .75)]
f, o, e = leaning('toolsLeft', .45, -1, 1.45, .03); tube(o, 'wood', [(-.65, .02, .02), (.40, .02, .02)], .019, 8); plate(o, 'steel', [(.38, -.09), (.64, -.09), (.70, 0), (.64, .12), (.38, .12)], .008, b=.002); tube(o, 'steel', [(-.60, -.07, .02), (.75, -.07, .02), (.84, -.05, .03)], .016, 8); [box(o, 'paint', .03, .16, .03, d, -.02, .02) for d in (-.45, .15)]
f, o, e = leaning('toolsRight', .55, 1, 1.60, .03); tube(o, 'wood', [(-.40, .10, .02), (.42, .10, .02)], .019, 8); plate(o, 'steel', [(.32, .06), (.48, .06), (.52, .24), (.28, .24)], .03, b=.006); tube(o, 'steel', [(-.70, -.08, .02), (.62, -.08, .02)], .016, 8); box(o, 'wood', .42, .16, .05, -.75, .10, .03, b=.006); [box(o, 'paint', .03, .24, .03, d, .02, .02) for d in (-.30, .25)]
f, o, e = leaning('towRope', -.85, 1, 1.52, .035); tube(o, 'steel', curve([(-.95, -.06, .0), (-.45, .04, .01), (0, .06, .01), (.55, .02, .01), (.95, .12, 0)], 8), .016, 7); [ring(o, 'cast', .05, .014, x, y, .01, 'z', 16, 6) for x, y in ((-1.02, -.08), (1.02, .14))]
f, o, e = leaning('extinguisher', -1.35, -1, 1.60, .09); cyl(o, 'dark', .068, .40, 0, 0, 0, 'x', 20, .015); cyl(o, 'steel', .02, .08, .24, 0, 0, 'x', 10); [ring(o, 'steel', .070, .006, d, 0, 0, 'x', 20, 5) for d in (-.11, .11)]
for s, side in ((-1, 'Left'), (1, 'Right')):                                                                                         # tail: two sheet-steel bins, and the upright exhausts in their cast guards
    f = fit('bin' + side, rx(1.52) - .16, 1.52, s * .90); o = On(f, frame((0, 0, 0), (-1, -.577, 0))); q = 1 if s > 0 else -1
    box(o, 'paint', .52, .58, .26, 0, 0, .02, b=.012); [box(o, 'paint', .42, .025, .012, 0, y, .152, b=.003) for y in (-.16, 0, .16)]; box(o, 'paint', .54, .03, .28, 0, .30, .025, b=.006); [box(o, 'steel', .035, .09, .012, d, .25, .156) for d in (-.16, .16)]; [hinge(On(o, T(d, .315, -.05, -pi / 2)), .09) for d in (-.16, .16)]
    f = fit('muffler' + side, rx(1.52) - .06, 1.42, s * .30); o = On(f, frame((0, 0, 0), (-1, -.577, 0)))
    lathe(o, 'cast', [(.13, 0), (.13, .02), (.10, .04), (.095, .12)], 0, -.12, 0, 'z', 24); [bolt(o, cos(tau * i / 6) * .115, -.12 + sin(tau * i / 6) * .115, .02) for i in range(6)]
    tube(f, 'cast', curve([(-.02, -.10, 0), (-.13, -.02, 0), (-.17, .12, 0), (-.17, .52, 0), (-.20, .66, 0), (-.27, .73, 0)], 5), .062, 16, False); lathe(f, 'paint', [(.095, .10), (.10, .10), (.10, .48), (.095, .48), (.095, .10)], -.17, 0, 0, 'y', 24); [ring(f, 'steel', .102, .006, -.17, y, 0, 'y', 24, 5) for y in (.16, .42)]; lathe(f, 'soot', [(.056, -.02), (0, -.02)], -.262, .72, 0, 'y', 12)
f = fit('jack', rx(1.02) - .10, 1.02, 0); o = On(f, frame((0, 0, 0), (-1, -.577, 0))); box(o, 'cast', .78, .10, .08, 0, -.02, .05, b=.01); [cyl(o, 'cast', .055, .10, d, -.02, .06, 'x', 14) for d in (-.36, .36)]; [box(o, 'dark', .03, .12, .10, -.22 + i * .075, -.02, .05, b=.003) for i in range(7)]; [box(o, 'paint', .04, .17, .03, d, -.02, .10) for d in (-.28, .28)]
f = fit('headlampLeft', 2.92, 1.36, -1.20); f_ = On(f, T()); box(f, 'paint', .10, .10, .05, 0, -.03, 0, b=.006); lathe(f, 'dark', [(0, -.10), (.05, -.08), (.09, -.01), (.095, .06), (.085, .09), (0, .09)], 0, .10, 0, 'x', 24); box(f, 'black', .01, .024, .11, .088, .085, 0, b=0); box(f, 'dark', .10, .012, .15, .08, .16, 0, b=.003)

# ================================================================== turret: leaning, gently curved sides, a flat tail with a round hatch, the cylinder mantlet
U = Node('turret', (TC, 0, 0), 1.1)
class Shift:
    def __init__(s, n, p): s.node, s.name, s.xf = n, n.name, T(-p[0], -p[1], -p[2])
    def add(s, bm2, mat, xf=None): s.node.add(bm2, mat, s.xf @ xf if xf is not None else s.xf)
t = Shift(U, (TC, 0, 0)); Y0, Y1 = 1.945, 2.70; TI = (0, 2.3, 0)
lo = [(1.13, .955), (.80, 1.055), (.45, 1.110), (.10, 1.130), (-.25, 1.125), (-.60, 1.080), (-.95, .975), (-1.36, .80)]
hi = [(.98, .650), (.72, .715), (.42, .755), (.10, .775), (-.22, .770), (-.52, .735), (-.80, .650), (-1.03, .52)]
yt = lambda x: Y1 - .11 * max(0, (x - .10) / .88)                  # the roof slopes down to the front
LO = lo + [(x, -z) for x, z in lo[::-1]]; HI = hi + [(x, -z) for x, z in hi[::-1]]; N_ = len(LO)
bm = bmesh.new(); a = [bm.verts.new((x, Y0, z)) for x, z in LO]; b = [bm.verts.new((x, yt(x), z)) for x, z in HI]; a2 = [bm.verts.new((x * .95, Y0, z * .94)) for x, z in LO]; b2 = [bm.verts.new((x * .94, yt(x) - .03, z * .92)) for x, z in HI]
for i in range(N_):
    j = (i + 1) % N_
    for p, q in ((a, b), (b, b2), (a2, a)): bm.faces.new((p[i], p[j], q[j], q[i]))
    bm.faces.new((b2[i], b2[j], a2[j], a2[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); t.add(bm, 'paint')
i1 = 3; fw = hi[:i1 + 1]; [slab(t, 'paint', [(p[0], yt(p[0]) + .004, p[1]), (q[0], yt(q[0]) + .004, q[1]), (q[0], yt(q[0]) + .004, -q[1]), (p[0], yt(p[0]) + .004, -p[1])], .02, 0, (0, 2.2, 0)) for p, q in zip(fw, fw[1:])]
lid(t, 'paint', hi[i1:] + [(x, -z) for x, z in hi[i1:][::-1]], .02, Y1 + .004); weld(t, [(.10, Y1 + .006, -.75), (.10, Y1 + .006, .75)], .006)
lid(t, 'soot', LO, .02, Y0 + .02); lathe(t, 'steel', [(RR + .02, YR + .012), (RR + .02, Y0 + .01)], TC, 0, 0, 'y', 56)
def on_side(x, h, s):      # a point at length x, h up the side, and its outward normal
    k = next(i for i in range(len(lo) - 1) if lo[i + 1][0] <= x); f = (lo[k][0] - x) / (lo[k][0] - lo[k + 1][0]); l3 = lambda P, i: Vector((P[i][0], Y0 if P is lo else yt(P[i][0]), s * P[i][1]))
    A1, B1 = l3(lo, k).lerp(l3(lo, k + 1), f), l3(hi, k).lerp(l3(hi, k + 1), f); nn = (B1 - A1).cross(l3(lo, k + 1) - l3(lo, k)).normalized(); c = A1.lerp(B1, h); return c, nn if nn.z * s > 0 else -nn
for s in (-1, 1):
    weld(t, [(lo[0][0], Y0, s * lo[0][1]), (hi[0][0], yt(hi[0][0]), s * hi[0][1])], .010); weld(t, [(lo[-1][0], Y0, s * lo[-1][1]), (hi[-1][0], Y1, s * hi[-1][1])], .010)
    for h in (.30, .62): c, nn = on_side(.97, h, s); box(On(t, frame(c, nn)), 'paint', .16, .09, .012, 0, 0, .0, b=.003)                  # interlocked front joint
    for x, h in ((.72, .86), (-.86, .86)):                                                                                       # lifting hooks
        c, nn = on_side(x, h, s); o = On(t, frame(c, nn)); tube(o, 'cast', curve([(0, -.03, -.01), (0, -.02, .05), (0, .04, .075), (0, .07, .05)]), .017, 8)
    for i in range(5):                                                                                                          # brackets for spare links along the side
        c, nn = on_side(.45 - i * .24, .80, s); o = On(t, frame(c, nn)); box(o, 'steel', .025, .05, .03, 0, 0, .012); tube(o, 'steel', [(0, .02, .03), (0, .05, .04)], .008, 6)
RB = On(t, frame((-1.195, 2.3225, 0), (-.755, .33, 0)))
lathe(RB, 'cast', [(.27, 0), (.265, .02), (.255, .025)], 0, .02, 0, 'z', 36); lathe(RB, 'paint', [(.245, 0), (.245, .045), (.23, .055), (0, .06)], 0, .02, 0, 'z', 36); [box(RB, 'cast', .10, .05, .05, d, .285, .03, b=.008) for d in (-.10, .10)]; cyl(RB, 'cast', .022, .34, 0, .30, .055, 'x', 12); tube(RB, 'steel', [(-.07, -.12, .055), (-.07, -.12, .10), (.07, -.12, .10), (.07, -.12, .055)], .010, 7)
for s in (-1, 1): stud(RB, s * .55, -.28, 0, 'z', .035, 'cast'); ring(RB, 'cast', .035, .010, s * .40, .33, .02, 'x', 14, 6)
# mantlet, with the gunner's sight on the left and the machine gun on the right
MX, MY, MR, MW = 1.17, 2.275, .305, .80
arc_ = [(MX + MR * cos(q), MY + MR * sin(q)) for q in [math.radians(-100 + 200 * i / 18) for i in range(19)]]; plate(t, 'cast', arc_ + [(MX - .05, MY + MR * .75), (MX - .05, MY - MR * .75)], MW * 2, xf=T(0, 0, -MW), b=.012)
for s in (-1, 1): lathe(t, 'cast', [(.28, 0), (.24, .02), (0, .024)], MX, MY, s * MW, AXS(s), 32); [bolt(t, MX + cos(a) * .2, MY + sin(a) * .2, s * (MW + .018), AXS(s), .014, .012) for a in (.8, -.8)]; box(t, 'paint', .06, .55, .06, 1.10, 2.27, s * .87, 0, 0, .2, b=.008)
box(t, 'paint', .16, .02, 1.45, 1.06, 2.592, 0, 0, 0, -.12, b=.004); [bolt(t, 1.05, 2.60, z, 'y') for z in (-.6, -.3, 0, .3, .6)]
MF = On(t, frame((MX + MR, MY, 0), (1, 0, 0)))
lathe(MF, 'cast', [(.055, -.01), (.05, .012), (.03, .014), (.028, -.01)], .40, .03, 0, 'z', 20); cyl(MF, 'black', .027, .004, .40, .03, .004, 'z', 14, 0); lathe(MF, 'cast', [(.05, -.01), (.046, .012), (.026, .014)], -.38, .0, 0, 'z', 20); cyl(MF, 'dark', .02, .10, -.38, 0, .04, 'z', 12)
# roof: the cast cupola with seven hooded periscopes and the ring for the anti-aircraft gun, the loader's hatch and periscope, fan cover, close-defence port
CX, CZ = -.46, -.36
lathe(t, 'cast', [(.40, 2.69), (.39, 2.74), (.355, 2.765), (.345, 2.84), (.355, 2.87), (.33, 2.905), (.27, 2.915), (.265, 2.90)], CX, 0, CZ, 'y', 48); ring(t, 'steel', .385, .014, CX, 2.80, CZ, 'y', 48, 6)
for i in range(7):
    a = tau * i / 7; o = On(t, T(CX, 0, CZ, 0, -a, 0) @ frame((.335, 2.875, 0), (1, .28, 0))); plate(o, 'cast', [(-.10, -.055), (.10, -.055), (.085, .075), (-.085, .075)], .055, b=.012); box(o, 'black', .13, .038, .006, 0, -.005, .056, b=0); box(o, 'cast', .17, .018, .05, 0, .045, .062, b=.005)
lathe(t, 'paint', [(.255, 2.895), (.255, 2.925), (.24, 2.938), (.06, 2.955), (0, 2.956)], CX, 0, CZ, 'y', 40); cyl(t, 'cast', .035, .09, CX + .02, 2.93, CZ - .30, 'y', 14); tube(t, 'steel', [(CX - .08, 2.945, CZ + .10), (CX - .08, 2.985, CZ + .10), (CX + .08, 2.985, CZ + .10), (CX + .08, 2.945, CZ + .10)], .009, 7)
cyl(t, 'steel', .022, .16, CX + .385, 2.86, CZ, 'y', 12); box(t, 'dark', .05, .08, .05, CX + .385, 2.95, CZ, b=.008)
lathe(t, 'paint', [(.27, 2.70), (.27, 2.728), (.25, 2.74), (0, 2.745)], -.25, 0, .42, 'y', 40); [box(t, 'cast', .07, .035, .05, -.53, 2.73, .42 + d, b=.008) for d in (-.08, .08)]; cyl(t, 'cast', .018, .24, -.55, 2.745, .42, 'z', 10); tube(t, 'steel', [(-.20, 2.742, .36), (-.20, 2.775, .36), (-.20, 2.775, .48), (-.20, 2.742, .48)], .009, 7)
o = On(t, T(.32, yt(.32), .36)); lathe(o, 'cast', [(.085, 0), (.08, .02), (.06, .03), (.055, .075), (0, .08)], seg=22); box(o, 'cast', .14, .02, .15, .02, .085, 0, b=.006); box(o, 'black', .008, .03, .08, .056, .055, 0, b=0)
lathe(t, 'paint', [(.16, 0), (.16, .03), (.145, .042), (0, .05)], .48, yt(.48) + .002, -.06, 'y', 30); [bolt(t, .48 + cos(tau * i / 6) * .13, yt(.48) + .036, -.06 + sin(tau * i / 6) * .13, 'y') for i in range(6)]
lathe(t, 'cast', [(.10, 2.70), (.10, 2.73), (.06, 2.745), (.045, 2.74), (.045, 2.70)], -.80, 0, .30, 'y', 24); [ring(t, 'cast', .032, .010, x, yt(x) + .025, s * z, 'x', 14, 6) for x, z in ((.62, .58), (-.85, .48)) for s in (-1, 1)]

GN = Node('gun', (MX, MY, 0), 1.1)                                                  # 7.5 cm KwK 42 L/70: collar, stepped tube, double-baffle muzzle brake; 5.40 m ahead of the hull's middle
lathe(GN, 'cast', [(.20, .27), (.198, .33), (.18, .36), (.165, .37), (.150, .52), (.142, .54), (.118, .55)], 0, 0, 0, 'x', 40); [bolt(GN, .345, cos(tau * i / 8) * .172, sin(tau * i / 8) * .172, 'x') for i in range(8)]
lathe(GN, 'paint', [(.112, .54), (.108, 1.25), (.104, 1.27), (.096, 1.29), (.086, 2.6), (.074, 3.70), (.074, 3.72)], 0, 0, 0, 'x', 32)
lathe(GN, 'paint', [(.074, 3.70), (.092, 3.71), (.094, 3.80), (.090, 3.82), (.068, 3.83)], 0, 0, 0, 'x', 32); [ring(GN, 'steel', .094, .004, 3.735, 0, 0, 'x', 28, 5)]
for x0 in (3.93, 4.14): lathe(GN, 'paint', [(.052, x0 - .03), (.108, x0 - .025), (.118, x0 - .01), (.118, x0 + .035), (.105, x0 + .06), (.052, x0 + .065)], 0, 0, 0, 'x', 32)
lathe(GN, 'paint', [(.052, 4.17), (.092, 4.175), (.088, 4.228), (.045, 4.23), (.038, 4.22), (.038, 3.83)], 0, 0, 0, 'x', 28); lathe(GN, 'soot', [(.054, 3.82), (.054, 4.18)], 0, 0, 0, 'x', 24)
for s in (-1, 1): [box(GN, 'paint', .17, .016, .10, x, s * .062, 0, b=.002) for x in (3.86, 4.03)]
lathe(GN, 'black', [(.0382, 4.215), (.0382, 4.0), (0, 4.0)], 0, 0, 0, 'x', 18)

# ================================================================== running gear; local +z is the outside. Eight axles a side whose big discs overlap: every other pair rides outside its neighbours
def disc(n, z, face, near=True):
    """One dished 0.86 m disc with its tyre and rim bolts; face: which way the dish looks; the far side one is plainer."""
    o = On(n, T(0, 0, z, 0, 0 if face > 0 else pi, 0)); sg = 32 if near else 24
    lathe(o, 'rubber', [(.372, -.045), (.418, -.047), (.43, -.036), (.43, .036), (.418, .047), (.372, .045)], 0, 0, 0, 'z', sg)
    lathe(o, 'paint', [(.374, .046), (.376, .050), (.350, .030), (.30, .030), (.24, -.004), (.17, -.014), (.13, .004)], 0, 0, 0, 'z', sg); lathe(o, 'paint', [(.13, -.03), (.30, -.004), (.374, -.046)], 0, 0, 0, 'z', 24)
    if near: [stud(o, cos(tau * i / 16) * .328, sin(tau * i / 16) * .328, .027, 'z', .013, 'steel') for i in range(16)]
def hub(n, z):
    lathe(n, 'cast', [(.145, z - .01), (.14, z + .03), (.115, z + .045), (.085, z + .05), (.08, z + .085), (.06, z + .10), (0, z + .102)], 0, 0, 0, 'z', 28); [bolt(n, cos(tau * i / 8) * .112, sin(tau * i / 8) * .112, z + .044, 'z', .012, .011) for i in range(8)]
WH = Node('roadWheel', (0, 0, 0), 1.1); disc(WH, .215, 1); disc(WH, -.215, -1, False); hub(WH, .215); lathe(WH, 'cast', [(.10, -.21), (.10, .21)], 0, 0, 0, 'z', 18)
WI = Node('roadWheelInner', (0, 0, 0), .8); disc(WI, .072, 1); disc(WI, -.072, -1, False); hub(WI, .072)
SK = Node('sprocket', (0, 0, 0), .95); teeth = []; NT = 17
for i in range(NT): a = tau * i / NT; teeth += [(cos(a + o) * R_, sin(a + o) * R_) for o, R_ in ((-.10, .375), (-.05, .435), (.05, .435), (.10, .375))]
for z in (.20, -.225): plate(SK, 'steel', teeth, .026, [circle(0, 0, .29, 40)], T(0, 0, z), b=0)
plate(SK, 'paint', circle(0, 0, .35, 48), .022, [circle(cos(tau * i / 8) * .235, sin(tau * i / 8) * .235, .04, 16) for i in range(8)], T(0, 0, .225), b=.003); lathe(SK, 'cast', [(.30, -.21), (.30, .21)], 0, 0, 0, 'z', 40); lathe(SK, 'soot', [(.29, .10), (0, .10)], 0, 0, 0, 'z', 24); lathe(SK, 'paint', [(.30, -.22), (0, -.22)], 0, 0, 0, 'z', 28)
lathe(SK, 'cast', [(.165, .247), (.16, .275), (.125, .30), (.10, .305), (.085, .34), (0, .345)], 0, 0, 0, 'z', 32); [bolt(SK, cos(tau * i / 10) * .14, sin(tau * i / 10) * .14, .286, 'z', .013, .012) for i in range(10)]; [bolt(SK, cos(tau * i / NT) * .325, sin(tau * i / NT) * .325, .247, 'z', .013, .012) for i in range(NT)]
ID = Node('idler', (0, 0, 0), .95)
for z in (-.17, .17): lathe(ID, 'steel', [(.27, z - .05), (.318, z - .048), (.33, z), (.318, z + .048), (.27, z + .05), (.262, z), (.27, z - .05)], 0, 0, 0, 'z', 40)
for i in range(7): a = tau * i / 7; box(On(ID, T(cos(a) * .185, sin(a) * .185, .17, 0, 0, a)), 'paint', .19, .06, .055, b=.014, seg=2)
lathe(ID, 'cast', [(.115, .0), (.115, .20), (.10, .225), (.07, .23), (.06, .26), (0, .265)], 0, 0, 0, 'z', 28); [bolt(ID, cos(tau * i / 6) * .088, sin(tau * i / 6) * .088, .222, 'z', .012, .010) for i in range(6)]; lathe(ID, 'paint', [(.27, -.16), (0, -.15)], 0, 0, 0, 'z', 24)
LK = Node('link', (0, 0, 0), 1.1)        # x along the track, z across, +y inward: pitch 0.15, two guide horns
link(On(LK, Matrix(((0, 1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1))).to_4x4() @ Matrix.Scale(-1, 4, (1, 0, 0))))
for z in (-.143, .143): plate(LK, 'track', [(-.035, 0), (.035, 0), (.012, .085), (-.012, .085)], .022, xf=T(0, 0, z - .011), b=0)

NODES = [H, U, GN] + FITS + [WH, WI, SK, ID, LK]
make(NODES, K)
for k, n in enumerate((WH, WI, SK, ID, LK)): far(n.name, k)
if '--preview' in A:
    def inst(name, x, y, s, a=0):
        o = bpy.data.objects.new(name, objs[name].data); o.location = G(x, y, s * ZT) * K; o.rotation_euler = (0, -a, 0 if s > 0 else pi); SC.collection.objects.link(o)
    for s in (-1, 1):
        for i, x in enumerate(WX): inst('roadWheelInner' if i % 2 else 'roadWheel', x, WY, s)
        inst('sprocket', *SP, s); inst('idler', *IDL, s)
        for i in range(27): inst('link', 1.95 - i * .15, WY - .43 - .012, 1 * s)
finish(NODES, (('front', (4.9, 2.5, -4.0), (0.5, 1.1, 0), 46), ('side', (.6, 1.6, -8.2), (0.6, 1.1, 0), 40), ('rear', (-4.8, 3.2, 3.6), (-0.4, 1.1, 0), 42), ('top', (1.9, 4.2, -2.4), (0.0, 1.6, 0), 48), ('nose', (4.4, 2.0, 1.6), (1.8, 1.2, 0), 42), ('gear', (0.8, .9, -4.4), (0.7, .7, 0), 42)))
