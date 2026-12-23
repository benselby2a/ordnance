"""Builds the Panzer III (Ausf. G to L) in Blender and bakes its paint, wear and shading.

  python tools/models/pz3.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Frame: x forward, y up, z to the tank's right, origin on the ground under the hull (the frame of sim/tank.js). Shapes are measured off a
three-view drawing (hull, plan, front and rear, 241 px to the metre) and a photograph of an Ausf. L. The running gear's places and the
turret ring are repeated in range/tank-model.js: change both together. The guns and the extra front plates are separate parts by mark.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0035 else 0, seg)     # small pieces keep square edges: the baked normals round them
def bolt(n, x, y, z, ax='z', r=0.009, h=0.007, m='steel', *_):
    """A plain hexagon head: far lighter than the gun's, for the hundreds a tank has."""
    lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.40, 0.29, 0.125), camo=(0.105, 0.125, 0.045), fade=(0.52, 0.41, 0.23), scratch=(0.5, 0.41, 0.27), dust=(0.50, 0.365, 0.20), low=1.15, scale=1.9, width=0.036, soft=0.022)
TC = 0.1; GUNP = (1.12, 1.85); HW = 0.955; ZT = 1.235
H = Node('hull', (0, 0, 0), 0.95)

# ================================================================== hull: plates round a hollow, so a hole shows the inside
side = [(-2.40, .40), (2.05, .40), (2.42, 1.00), (2.15, 1.20), (1.47, 1.26), (1.40, 1.564), (-.795, 1.564), (-1.93, 1.50), (-2.50, 1.38), (-2.55, .95)]
for s in (-1, 1): wall(H, 'paint', side, 0.035, s * HW)
def across(m, a, b, th=0.035, hw=HW - 0.034): slab(H, m, [(a[0], a[1], -hw), (b[0], b[1], -hw), (b[0], b[1], hw), (a[0], a[1], hw)], th)
across('paint', (2.05, .40), (2.42, 1.00)); across('paint', (2.42, 1.00), (2.15, 1.20)); across('paint', (2.15, 1.20), (1.47, 1.26)); across('paint', (1.47, 1.26), (1.40, 1.564)); across('paint', (-2.40, .40), (2.05, .40), 0.02)
across('paint', (-2.40, .40), (-2.55, .95)); across('paint', (-2.55, .95), (-2.50, 1.38)); across('paint', (-.795, 1.564), (-1.93, 1.50), 0.02); across('paint', (-1.93, 1.50), (-2.50, 1.38), 0.02)
RR = 0.70
lid(H, 'paint', [(1.40, -HW + .034), (1.40, HW - .034), (-.795, HW - .034), (-.795, -HW + .034)], 0.02, 1.564, [circle(TC, 0, RR, 48)])
# inside, seen when the turret is off: a sooty tub with the ring, racks, seats and the drive tunnel
lathe(H, 'steel', [(RR + 0.03, 1.57), (RR + 0.03, 1.578), (RR - 0.05, 1.578), (RR - 0.05, 1.50), (RR, 1.50), (RR, 1.57)], TC, 0, 0, 'y', 56)
lathe(H, 'soot', [(RR + 0.12, 1.53), (RR + 0.12, 0.62), (0, 0.62)], TC, 0, 0, 'y', 32)
box(H, 'soot', 1.5, 0.22, 0.3, TC, 0.73, 0, b=0.02)
for s in (-1, 1):
    box(H, 'soot', 0.5, 0.3, 0.24, TC - 0.25, 0.78, s * 0.45, b=0.01); box(H, 'soot', 0.3, 0.05, 0.3, TC + 0.4, 0.95, s * 0.36, b=0.02)
    for i in range(4): cyl(H, 'brass', 0.034, 0.3, TC - 0.42 + i * 0.09, 1.02, s * 0.5, 'y', 8)
for i in range(36): a = tau * i / 36; stud(H, TC + cos(a) * (RR + 0.012), 1.578, sin(a) * (RR + 0.012), 'y', 0.009, 'steel')

# nose: bolted joints, the two brake hatches, air cowls, tow brackets
for s in (-1, 1):
    N1 = On(H, frame((2.235, .70, 0), (.60, -.37, 0)))
    studs(N1, (s * .90, -.31, 0), (s * .90, .31, 0), 9, 'z', .013)
    D = On(H, frame((1.815, 1.2295, s * .465), (.06, .68, 0), (1, 0, 0)))                                     # x runs across the tank, y forward
    for k in (-1, 1): plate(D, 'paint', rrect(-.255, k * .118 - .112, .255, k * .118 + .112, .035), .018, b=.003)
    for sx in (-1, 1):
        for k in (-1, 1): box(D, 'paint', .10, .085, .016, sx * .17, k * .215, .02, b=.003); cyl(D, 'paint', .014, .1, sx * .17, k * .238, .028, 'x', 10); [stud(D, sx * .17 + d, k * .2, .027, 'z', .009, 'steel') for d in (-.03, .03)]
    tube(D, 'steel', [(-.05, .03, .018), (-.05, .03, .036), (.05, .03, .036), (.05, .03, .018)], .006, 6)
    C1 = On(H, frame((2.285, 1.10, s * .58), (.595, .80, 0)))                                                    # the armoured cowl over the brake air intake
    plate(C1, 'paint', rrect(-.095, -.10, .095, .11, .03), .014); [bolt(C1, sx * .073, sy * .083, .014, 'z', .011, .009) for sx in (-1, 1) for sy in (-1, 1)]
    lathe(C1, 'paint', [(.066, .014), (.064, .05), (.05, .072), (.025, .084), (0, .086)], 0, .01, 0, 'z', 20)
    B1 = On(H, frame((2.418, .985, s * .775), (.85, -.5, 0)))
    box(B1, 'cast', .15, .16, .035, 0, -.02, .018, b=.008); [bolt(B1, sx * .052, sy * .055 - .02, .035, 'z', .012, .01) for sx in (-1, 1) for sy in (-1, 1)]
    for d in (-.03, .03): plate(H, 'cast', [(2.36, .92), (2.44, .90), (2.50, .94), (2.505, .99), (2.47, 1.03), (2.40, 1.03)], .016, [circle(2.465, .965, .02, 12)], T(0, 0, s * .775 + d - .008))
    cyl(H, 'steel', .017, .11, 2.465, .965, s * .775, 'z', 10)
weld(H, [(2.42, 1.0, -.9), (2.42, 1.0, .9)], .007); weld(H, [(2.15, 1.202, -.92), (2.15, 1.202, .92)], .005); weld(H, [(1.475, 1.262, -.94), (1.475, 1.262, .94)], .007)

# driver's front plate: the two-part visor and the ball-mounted machine gun
F = On(H, frame((1.435, 1.412, 0), (.304, .07, 0)))        # on this face +x is the tank's left
for i in range(9): stud(F, -.88 + i * .22, .125, 0, 'z', .011)
vis = .475
box(F, 'paint', .56, .028, .05, vis, .128, .02, b=.006)
plate(F, 'paint', [(vis - .27, .012), (vis + .27, .012), (vis + .25, .105), (vis - .25, .105)], .05, b=.008); plate(F, 'paint', [(vis - .25, -.10), (vis + .25, -.10), (vis + .27, -.012), (vis - .27, -.012)], .05, b=.008)
box(F, 'black', .30, .022, .03, vis, 0, .018, b=0); [bolt(F, vis + d, .06, .05, 'z', .011, .008) for d in (-.2, .2)]; [cyl(F, 'black', .012, .006, vis + d, .127, .046, 'z', 10) for d in (-.03, .03)]
mg = -.62
plate(F, 'paint', rrect(mg - .165, -.125, mg + .165, .115, .035), .02, b=.004); [bolt(F, mg + sx * .135, sy * .092 - .005, .02, 'z', .013, .01) for sx in (-1, 1) for sy in (-1, 1)]
lathe(F, 'cast', [(.115, .02), (.112, .05), (.095, .078), (.07, .09), (.066, .078), (.06, .06)], mg, 0, 0, 'z', 28); lathe(F, 'cast', [(.066, .06), (.058, .092), (.036, .112), (.03, .114)], mg, 0, 0, 'z', 20)
cyl(F, 'dark', .021, .16, mg, 0, .19, 'z', 14); cyl(F, 'dark', .012, .12, mg, 0, .32, 'z', 10); cyl(F, 'dark', .017, .03, mg, 0, .375, 'z', 10)
for i in range(5): ring(F, 'dark', .0215, .0025, mg, 0, .135 + i * .03, 'z', 14, 5)
for s in (-1, 1):       # side vision ports, joint bolts, engine-side air louvres
    P = On(H, frame((1.115, 1.42, s * HW), (0, 0, s)))
    plate(P, 'paint', rrect(-.155, -.10, .155, .10, .02), .016); slab(P, 'paint', [(-.12, -.07, .045), (.12, -.07, .045), (.12, .07, .045), (-.12, .07, .045)], .032, .012, (0, 0, -1)); box(P, 'black', .12, .012, .004, 0, .005, .046, b=0)
    [bolt(P, sx * .06, sy * .115, .0, 'z', .009, .012) for sx in (-1, 1) for sy in (-1, 1)]; box(P, 'paint', .02, .16, .025, .17, 0, .012, b=.004)
    studs(H, (.85, 1.535, s * HW), (-.75, 1.535, s * HW), 12, 'z' if s > 0 else '-z', .01)
    box(H, 'paint', .015, .24, .02, -.80, 1.43, s * (HW + .006), b=.003)
    box(H, 'paint', .62, .20, .05, -1.36, 1.40, s * (HW + .02), b=.008); [box(H, 'dark', .56, .012, .012, -1.36, 1.325 + i * .026, s * (HW + .048), .5 * s, 0, 0, b=.002) for i in range(7)]
    E1 = On(H, frame((.42, .815, s * HW), (0, 0, s)))                                                              # the escape hatch low in the side
    q = 1 if s < 0 else -1; out = [(q * x, y) for x, y in ((-.18, -.13), (.17, -.13), (.27, -.05), (.27, .10), (.23, .14), (-.18, .14))]; plate(E1, 'paint', out, .022, b=.005); box(E1, 'paint', .15, .24, .014, q * -.235, .01, .02, b=.003); cyl(E1, 'paint', .016, .2, q * -.19, .01, .034, 'y', 10)
    [stud(E1, q * -.26 + dx, dy, .027, 'z', .011, 'steel') for dx in (-.03, .025) for dy in (-.07, 0, .07)]
    # suspension: shock absorbers, bump stops, the ends of the torsion-bar housings, axle arms
    for x in (1.466, -1.385):
        cyl(H, 'steel', .034, .34, x, .66, s * 1.02, 'y', 16); cyl(H, 'paint', .055, .26, x, .92, s * 1.02, 'y', 18); lathe(H, 'paint', [(.055 + (.008 if i % 2 else 0), .80 + i * .018) for i in range(13)], x, 0, s * 1.02, 'y', 16)
        box(H, 'cast', .16, .10, .10, x, 1.07, s * 1.0, b=.012); cyl(H, 'cast', .035, .12, x, 1.06, s * 1.02, 'z', 14); cyl(H, 'cast', .035, .1, x, .50, s * 1.02, 'z', 14)
    for i in range(6):
        x = 1.2835 - .5726 * i
        cyl(H, 'cast', .085, .07, x + .24, .46, s * (HW + .03), 'z', 20); [bolt(H, x + .24 + cos(a) * .062, .46 + sin(a) * .062, s * (HW + .065), 'z' if s > 0 else '-z', .009, .008) for a in (.3, 1.87, 3.44, 5.0)]
        tube(H, 'cast', [(x + .24, .46, s * 1.02), (x + .10, .37, s * 1.03), (x, .305, s * 1.03)], .042, 10); cyl(H, 'cast', .05, .1, x, .305, s * 1.03, 'z', 14)
        box(H, 'cast', .07, .10, .07, x - .06, .62, s * (HW + .03), b=.012); box(H, 'rubber', .05, .04, .06, x - .06, .56, s * (HW + .035), b=.01)
    for x, y in ((1.155, .938), (-.1107, .975), (-1.16, .979)): cyl(H, 'cast', .06, .09, x, y, s * (HW + .04), 'z', 16); [bolt(H, x + cos(a) * .045, y + sin(a) * .045, s * (HW + .085), 'z' if s > 0 else '-z', .008, .007) for a in (.8, 2.37, 3.94, 5.5)]
    lathe(H, 'cast', [(.24, .0), (.24, .06), (.19, .085), (.12, .09), (0, .09)], 2.043, .664, s * HW, 'z' if s > 0 else '-z', 32); [bolt(H, 2.043 + cos(tau * i / 14) * .21, .664 + sin(tau * i / 14) * .21, s * (HW + .07), 'z' if s > 0 else '-z', .010, .01) for i in range(14)]
    box(H, 'cast', .34, .12, .09, -2.12, .76, s * (HW + .035), 0, 0, -.12, b=.02); cyl(H, 'cast', .07, .13, -2.239, .734, s * (HW + .05), 'z', 18)

# fenders: a ribbed tread plate with a rolled edge, stays across it, and hinged flaps front and rear
for s in (-1, 1):
    zi, zo = s * HW, s * 1.45; ft = [(-2.58, 1.285), (1.39, 1.285), (2.29, 1.205)]
    for a, b in zip(ft, ft[1:]): slab(H, 'paint', [(a[0], a[1], zi), (b[0], b[1], zi), (b[0], b[1], zo), (a[0], a[1], zo)], .008, .001, (0, 0, 0)); box(H, 'paint', hypot(b[0] - a[0], b[1] - a[1]), .05, .008, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .022, zo, 0, 0, atan2(b[1] - a[1], b[0] - a[0]), b=.002)
    slab(H, 'paint', [(2.30, 1.20, zi), (2.555, .93, zi), (2.555, .93, zo), (2.30, 1.20, zo)], .008, .001, (0, 0, 0)); cyl(H, 'paint', .012, .47, 2.295, 1.212, s * 1.2, 'z', 10); tube(H, 'paint', [(2.555, .93, zi), (2.555, .93, zo)], .008, 8)
    slab(H, 'paint', [(-2.585, 1.285, zi), (-2.79, .98, zi), (-2.79, .98, zo), (-2.585, 1.285, zo)], .008, .001, (0, 0, 0)); cyl(H, 'paint', .012, .47, -2.585, 1.29, s * 1.2, 'z', 10)
    plate(H, 'paint', [(2.29, 1.205), (2.29, 1.05), (2.52, .94)], .005, xf=T(0, 0, zo - .005 if s > 0 else zo), b=0)
    for x in (2.25, -2.545): [stud(H, x, 1.29 if x < 0 else 1.215, s * (1.0 + i * .08), 'y', .008) for i in range(6)]
    for x in (1.39, .51, -.74, -1.95):
        box(H, 'paint', .045, .012, .5, x, 1.292, s * 1.2, b=.003); box(H, 'paint', .012, .04, .5, x, 1.262, s * 1.2, b=.003); slab(H, 'paint', [(x, 1.26, zi), (x, 1.26, s * 1.38), (x, 1.05, zi)], .008, .001, (x - 1, 1.1, zi)); [bolt(H, x + d, 1.298, s * z, 'y', .008, .007) for d in (-.03, .03) for z in (1.0, 1.4)]
    for i in range(22):     # pressed ribs along the tread plate
        x = -2.45 + i * .172
        if min(abs(x - q) for q in (1.39, .51, -.74, -1.95)) > .05: box(H, 'paint', .012, .004, .36, x, 1.2865, s * 1.2, b=.0015)

# engine deck: two big hatches in front, two behind, with raised rims and hinges; filler and lifting eyes
def deck(x, w, d, s):
    y = 1.564 - (-.795 - x) * .0564 if x > -1.93 else 1.50 - (-1.93 - x) * .2105; tilt = atan2(.064, 1.135) if x > -1.93 else atan2(.12, .57); D = On(H, frame((x, y, s * .52), (-sin(tilt), cos(tilt), 0), (1, 0, 0)))
    plate(D, 'paint', rrect(-d / 2, -w / 2, d / 2, w / 2, .05), .022, b=.006); plate(D, 'paint', rrect(-d / 2 + .05, -w / 2 + .05, d / 2 - .05, w / 2 - .05, .03), .036, b=.006)
    for sx in (-1, 1):
        for sy in (-1, 1): box(D, 'paint', .10, .07, .02, sx * (d / 2 - .02), sy * w * .28, .03, b=.004); cyl(D, 'paint', .014, .08, sx * (d / 2 - .005), sy * w * .28, .042, 'y', 10); [stud(D, sx * (d / 2 - .045), sy * w * .28 + e, .04, 'z', .008, 'steel') for e in (-.022, .022)]
    tube(D, 'steel', [(-.05, -w * .3, .036), (-.05, -w * .3, .06), (.05, -w * .3, .06), (.05, -w * .3, .036)], .006, 6)
for s in (-1, 1):
    deck(-1.10, .36, .62, s); deck(-1.55, .36, .62, s); deck(-2.22, .30, .56, s)
    for x in (-.72, -.9, -2.44): cyl(H, 'cast', .035, .02, x, 1.562 if x > -.8 else 1.565 if x > -1 else 1.402, s * .86, 'y', 16); tube(H, 'cast', [(x - .03, 1.56 if x > -2 else 1.4, s * .86), (x, 1.61 if x > -2 else 1.45, s * .86), (x + .03, 1.56 if x > -2 else 1.4, s * .86)], .009, 8)
for z in (-.08, .08, .3): box(H, 'steel', .05, .012, .03, -1.98, 1.505, z, b=.003)
# rear: the overhanging tail with its louvre, tow pintle, track adjuster tubes
slab(H, 'paint', [(-2.50, 1.385, -HW), (-2.66, 1.28, -HW), (-2.66, 1.28, HW), (-2.50, 1.385, HW)], .012, .002); slab(H, 'paint', [(-2.66, 1.28, -HW), (-2.70, 1.02, -HW), (-2.70, 1.02, HW), (-2.66, 1.28, HW)], .012, .002)
for i in range(16): stud(H, -2.665, 1.245, -.88 + i * .117, '-x', .009)
for i in range(5): box(H, 'dark', .05, .006, 1.7, -2.63, 1.06 + i * .03, 0, 0, 0, .5, b=.001)
R1 = On(H, frame((-2.475, .62, 0), (-1, -.27, 0)))
plate(R1, 'cast', [(0, -.12), (.115, .06), (.09, .105), (-.09, .105), (-.115, .06)], .03, b=.006); lathe(R1, 'cast', [(.05, .03), (.05, .10), (.03, .11), (.03, .06), (0, .06)], 0, .03, 0, 'z', 20); [bolt(R1, x, y, .03, 'z', .014, .012) for x, y in ((0, -.085), (.08, .06), (-.08, .06))]
for s in (-1, 1):
    tube(H, 'cast', curve([(-2.52, .85, s * .62), (-2.60, .83, s * .70), (-2.61, .74, s * .78), (-2.54, .70, s * .84)]), .035, 10); cyl(H, 'cast', .05, .06, -2.52, .70, s * .85, 'x', 14)
    box(H, 'cast', .04, .15, .14, -2.53, .74, s * .87, b=.01)
box(H, 'paint', .17, .22, .50, -2.755, 1.13, .39, b=.006); [cyl(H, 'dark', .045, .012, -2.845, 1.13, .21 + i * .09, 'x', 12) for i in range(5)]      # the smoke-candle rack
cyl(H, 'dark', .05, .10, -2.74, 1.10, -.62, 'x', 16); cyl(H, 'steel', .038, .01, -2.795, 1.10, -.62, 'x', 14)                                      # convoy light

# ================================================================== loose fittings: each its own part, so a hit can fling it
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
FITS = []
def roadwheel(n, x, y, z, ax='z', simple=False):
    """The dished, dual-tyred road wheel, 0.54 m across; +ax is its outside. simple: one half of it, as the spares are carried."""
    L2 = On(n, T(x, y, z, *AX[ax]))                           # +y is outside
    for h in ((0,) if simple else (-.054, .054)): lathe(L2, 'rubber', [(.205, h - .038), (.257, h - .040), (.27, h - .028), (.27, h + .028), (.257, h + .040), (.205, h + .038)], seg=26)
    if simple: L2 = On(n, T(x, y - .045, z, *AX[ax]))
    lathe(L2, 'paint', [(.206, .092), (.214, .096), (.205, .098), (.192, .07), (.176, .062), (.13, .066), (.118, .082), (.108, .086), (.05, .088), (.046, .105), (.03, .112), (0, .113)], seg=26)
    for i in range(8): a = tau * (i + .5) / 8; lathe(L2, 'black', [(.024, .068), (0, .068)], cos(a) * .152, 0, sin(a) * .152, 'y', 8); lathe(L2, 'paint', [(.030, .062), (.027, .070), (.023, .064)], cos(a) * .152, 0, sin(a) * .152, 'y', 8)
    for i in range(8): a = tau * i / 8; stud(L2, cos(a) * .085, .087, sin(a) * .085, 'y', .010, 'steel', 1.0)
    lathe(L2, 'paint', [(0, -.07), (.1, -.07), (.13, -.05), (.18, -.05), (.206, -.092)] if not simple else [(0, .02), (.1, .02), (.13, .035), (.18, .03), (.206, .01), (.206, .092)], seg=24)
for name, x in (('spareWheelFront', .284), ('spareWheelRear', -2.24)):
    f = fit(name, x, 1.29, -1.205); box(f, 'paint', .44, .03, .10, 0, .02, 0, b=.004); cyl(f, 'steel', .02, .28, 0, .15, 0, 'y', 12)
    for y in (.085, .235): roadwheel(f, 0, y, 0, 'y', True)
    box(f, 'paint', .36, .012, .07, 0, .305, 0, b=.003); cyl(f, 'steel', .028, .03, 0, .325, 0, 'y', 6)
f = fit('toolBox', -.12, 1.29, -1.2); box(f, 'paint', .50, .15, .34, 0, .08, 0, b=.006); box(f, 'paint', .515, .02, .355, 0, .162, 0, b=.005); [box(f, 'steel', .03, .05, .008, d, .135, -.176, b=.002) for d in (-.16, .16)]; [hinge(On(f, T(d, .172, .15, -pi / 2)), .06) for d in (-.17, .17)]
f = fit('jack', -1.30, 1.29, -1.30); box(f, 'steel', .62, .05, .06, 0, .07, 0, b=.006); [box(f, 'dark', .035, .065, .075, -.27 + i * .09, .07, 0, b=.004) for i in range(7)]; cyl(f, 'cast', .05, .12, .29, .085, 0, 'x', 14); [box(f, 'paint', .03, .12, .09, d, .05, 0, b=.004) for d in (-.2, .2)]; box(f, 'steel', .1, .03, .09, -.33, .05, 0, b=.004)
f = fit('extinguisher', -1.62, 1.29, -1.10); cyl(f, 'dark', .052, .30, 0, .075, 0, 'x', 18, .012); cyl(f, 'steel', .018, .08, .18, .075, 0, 'x', 10); [ring(f, 'steel', .055, .005, d, .075, 0, 'x', 18, 5) for d in (-.08, .08)]; box(f, 'paint', .22, .02, .08, 0, .012, 0, b=.003)
f = fit('towBar', 1.02, 1.29, -1.2); [tube(f, 'steel', [(-.26, .045, z * .5), (.24, .045, z)], .015, 8) for z in (-.10, .10)]; ring(f, 'steel', .045, .014, -.30, .045, 0, 'y', 18, 8); box(f, 'steel', .06, .035, .10, -.25, .045, 0, b=.006); [box(f, 'paint', .03, .05, .26, d, .02, 0, b=.003) for d in (-.12, .16)]
f = fit('aerialTrough', -1.28, 1.29, 1.17, .7); [box(f, 'wood', 1.94, .06, .012, 0, .05, z, b=.002) for z in (-.036, .036)]; box(f, 'wood', 1.94, .012, .084, 0, .022, 0, b=.002); [box(f, 'steel', .025, .068, .092, -.8 + i * .53, .05, 0, b=.002) for i in range(4)]
f = fit('crowbar', .62, 1.29, 1.36); tube(f, 'steel', [(-.42, .035, 0), (.36, .035, 0), (.43, .055, 0)], .014, 8); [box(f, 'paint', .025, .05, .05, d, .022, 0, b=.003) for d in (-.3, .25)]
f = fit('shovel', -1.25, 1.29, 1.36); tube(f, 'wood', [(-.62, .05, 0), (.36, .05, 0)], .017, 8); box(f, 'steel', .28, .008, .20, .50, .05, 0, b=.003); lathe(f, 'steel', [(.03, 0), (.02, .16), (0, .16)], .36, .05, 0, '-x', 8); [box(f, 'paint', .03, .06, .05, d, .028, 0, b=.003) for d in (-.5, .2)]
f = fit('axe', .42, 1.29, 1.1); tube(f, 'wood', [(-.40, .04, 0), (.38, .04, 0)], .016, 8); plate(f, 'steel', [(.30, -.03), (.42, -.03), (.45, .13), (.27, .13)], .022, xf=T(0, .051, 0, pi / 2), b=.006)
for s, name in ((-1, 'headlampLeft'), (1, 'headlampRight')):
    f = fit(name, 1.86, 1.245, s * 1.24); cyl(f, 'paint', .02, .10, 0, .05, 0, 'y', 10); box(f, 'paint', .09, .012, .09, 0, .012, 0, b=.003)
    if s < 0: lathe(f, 'dark', [(0, -.09), (.05, -.07), (.085, -.01), (.09, .06), (.08, .085), (0, .085)], 0, .15, 0, 'x', 22); box(f, 'black', .01, .022, .1, .082, .135, 0, b=0)       # the hooded driving light
    else: lathe(f, 'paint', [(0, -.075), (.035, -.06), (.06, -.02), (.068, .035), (.071, .05), (.064, .055)], 0, .15, 0, 'x', 22); lathe(f, 'black', [(.064, .052), (0, .054)], 0, .15, 0, 'x', 20)
for s, name in ((-1, 'mufflerLeft'), (1, 'mufflerRight')):
    f = fit(name, -2.66, .80, s * .42); slab_pts = [(-.13, -.10), (.11, -.10), (.11, .10), (-.05, .10), (-.13, .04)]
    plate(f, 'cast', slab_pts, .52, xf=T(0, 0, -.26), b=.012); [bolt(f, -.13, -.02, d, '-x', .012, .01) for d in (-.2, 0, .2)]; tube(f, 'cast', curve([(.0, -.02, s * .24), (-.02, -.04, s * .34), (.05, -.06, s * .42)]), .036, 10); [box(f, 'steel', .245, .21, .02, 0, 0, d, b=.003) for d in (-.16, .16)]
f = fit('spareTrack', 2.265, .70, 0); f_xf = On(f, frame((0, 0, 0), (.60, -.37, 0)))
def link(n, m='track'):
    """One track link on the face frame: x across, y along the track, z outward."""
    box(n, m, .36, .062, .016, 0, .012, .008, b=0); [box(n, m, .036, .05, .022, x, -.036, .010, b=0) for x in (-.155, -.075, 0, .075, .155)]; [box(n, m, .036, .035, .022, x, .05, .010, b=0) for x in (-.115, -.038, .038, .115)]
    box(n, m, .36, .010, .016, 0, .03, .024, b=0); [box(n, m, .010, .06, .014, x, .008, .022, b=0) for x in (-.12, .12)]
for i in range(11): link(On(f, frame((0, 0, 0), (.60, -.37, 0)) @ T(-.62 + i * .124, .02, .012, 0, 0, pi / 2)))
for y in (-.20, .23): box(f_xf, 'steel', 1.45, .035, .02, 0, y, .02, b=.004); [bolt(f_xf, x, y, .03, 'z', .012, .01) for x in (-.7, 0, .7)]

# ================================================================== turret (authored in the tank frame, hung on the ring at x = TC)
U = Node('turret', (TC, 0, 0), 1.1)
class Shift:
    """A node drawn in tank coordinates but stored about its own pivot."""
    def __init__(s, n, p): s.node, s.name, s.xf = n, n.name, T(-p[0], -p[1], -p[2])
    def add(s, bm2, mat, xf=None): s.node.add(bm2, mat, s.xf @ xf if xf is not None else s.xf)
t = Shift(U, (TC, 0, 0)); IN = (0, 1.8, 0)
Y0, Y1 = 1.60, 2.06
lo = [(.945, .745), (.55, .902), (-.03, .902), (-.72, .735), (-.93, .45)]; hi = [(.82, .645), (.52, .672), (.02, .672), (-.47, .53), (-.60, .40)]; hy = [2.06, 2.105, 2.145, 2.145, 2.145]
for s in (-1, 1):
    for i in range(4): slab(t, 'paint', [(lo[i][0], Y0, s * lo[i][1]), (lo[i + 1][0], Y0, s * lo[i + 1][1]), (hi[i + 1][0], hy[i + 1], s * hi[i + 1][1]), (hi[i][0], hy[i], s * hi[i][1])], .03, .004, IN)
    for i in range(1, 5): weld(t, [(lo[i][0], Y0, s * lo[i][1]), (hi[i][0], hy[i], s * hi[i][1])], .006)
slab(t, 'paint', [(-.93, Y0, -.45), (-.60, 2.145, -.40), (-.60, 2.145, .40), (-.93, Y0, .45)], .03, .004, IN)
slab(t, 'paint', [(.945, Y0, -.745), (.82, 2.06, -.645), (.82, 2.06, .645), (.945, Y0, .745)], .03, .004, IN)
slab(t, 'paint', [(.82, 2.06, -.645), (.52, 2.105, -.672), (.52, 2.105, .672), (.82, 2.06, .645)], .012, .003, (0, 1.6, 0)); slab(t, 'paint', [(.52, 2.105, -.672), (.02, 2.145, -.672), (.02, 2.145, .672), (.52, 2.105, .672)], .012, .003, (0, 1.6, 0))
slab(t, 'paint', [(.02, 2.145, -.672), (-.47, 2.145, -.53), (-.60, 2.145, -.40), (-.60, 2.145, .40), (-.47, 2.145, .53), (.02, 2.145, .672)], .012, .003, (0, 1.6, 0))
low = [(x, z) for x, z in lo] + [(x, -z) for x, z in lo[::-1]]; lid(t, 'soot', low, .02, 1.615); lathe(t, 'steel', [(RR - .02, 1.58), (RR - .02, 1.605)], TC, 0, 0, 'y', 48)
weld(t, [(.52, 2.107, -.66), (.52, 2.107, .66)], .004); weld(t, [(.02, 2.147, -.66), (.02, 2.147, .66)], .004)
# front: the curved external mantlet on its trunnions, visors behind, sight and coaxial gun
prof = [(.80, 2.055), (.93, 2.075), (1.02, 2.04), (1.085, 1.96), (1.105, 1.85), (1.085, 1.74), (1.03, 1.665), (.96, 1.63)]; pr = [(a, b) for a, b in prof]; inn = [(a - .045, b) for a, b in prof][::-1]
plate(t, 'paint', pr + inn, 1.26, xf=T(0, 0, -.63), b=.006)
for s in (-1, 1): plate(t, 'paint', pr + [(.86, 1.70), (.80, 1.9)], .025, xf=T(0, 0, s * .642 - .0125), b=.005); cyl(t, 'cast', .05, .03, .93, 1.88, s * .665, 'z', 18); [stud(t, 1.02 + .03 * (i % 2), 1.70 + i * .09, s * .655, 'z' if s > 0 else '-z', .009, 'steel') for i in range(4)]
M1 = On(t, frame((1.10, 1.85, 0), (1, 0, 0)))                         # +x here is the tank's left
for s in (-1, 1):
    plate(M1, 'paint', rrect(s * .47 - .075, -.06, s * .47 + .075, .11, .015), .03, b=.012); box(M1, 'black', .07, .014, .005, s * .47, .03, .031, b=0)
lathe(M1, 'cast', [(.06, 0), (.058, .022), (.04, .03), (.03, .03)], -.30, .03, 0, 'z', 20); cyl(M1, 'dark', .02, .10, -.30, .03, .07, 'z', 12); cyl(M1, 'black', .016, .02, .30, .06, .012, 'z', 12); ring(M1, 'cast', .024, .006, .30, .06, .012, 'z', 16, 6)
for i in range(8): [stud(t, 1.02, y, -.56 + i * .16, 'x', .010, 'steel') for y in (2.035,)]
# sides: vision ports, the two-leaf doors with their three hinges a side, pistol ports, lifting hooks
for s in (-1, 1):
    a, b_, c, d = Vector((lo[1][0], Y0, s * lo[1][1])), Vector((lo[2][0], Y0, s * lo[2][1])), Vector((hi[2][0], hy[2], s * hi[2][1])), Vector((hi[1][0], hy[1], s * hi[1][1])); nn = (b_ - a).cross(d - a).normalized(); nn = nn if nn.z * s > 0 else -nn
    f1 = (a * .30 + b_ * .22 + c * .22 + d * .26); f1 = Vector((.36, 1.87, 0)); f1.z = s * (.902 - (1.87 - Y0) * (.23 / .525)); P = On(t, frame(f1, nn))
    plate(P, 'paint', rrect(-.165, -.11, .165, .11, .02), .014); slab(P, 'paint', [(-.13, -.075, .042), (.13, -.075, .042), (.13, .08, .042), (-.13, .08, .042)], .03, .012, (0, 0, -1)); box(P, 'black', .12, .012, .004, 0, .01, .043, b=0); box(P, 'paint', .022, .17, .024, .185 * -s, 0, .012, b=.004); [bolt(P, sx * .06, sy * .125, 0, 'z', .009, .012) for sx in (-1, 1) for sy in (-1, 1)]
    a, b_, c = Vector((lo[2][0], Y0, s * lo[2][1])), Vector((lo[3][0], Y0, s * lo[3][1])), Vector((hi[3][0], hy[3], s * hi[3][1])); d = Vector((hi[2][0], hy[2], s * hi[2][1])); nn = (b_ - a).cross(d - a).normalized(); nn = nn if nn.z * s > 0 else -nn; mid = (a + b_ + c + d) / 4; D = On(t, frame(mid, nn)); e = -s   # e: towards the front on this face
    plate(D, 'paint', rrect(-.30, -.235, .30, .235, .04), .012, b=.004)
    for k in (-1, 1):
        plate(D, 'paint', rrect(min(k * .008, k * .275), -.21, max(k * .008, k * .275), .21, .03), .026, b=.005)
        for y in (-.14, 0, .14): box(D, 'paint', .10, .045, .014, k * .245, y, .03, b=.004); cyl(D, 'paint', .015, .07, k * .30, y, .03, 'y', 12); [stud(D, k * .225, y + q, .037, 'z', .006, 'steel') for q in (-.012, .012)]
    slab(D, 'paint', [(e * .06, -.05, .06), (e * .21, -.05, .06), (e * .21, .075, .06), (e * .06, .075, .06)], .034, .014, (0, 0, -1)); box(D, 'black', .08, .011, .004, e * .135, .02, .061, b=0); plate(D, 'paint', rrect(-e * .13 - .045, -.05, -e * .13 + .045, .06, .015), .046, b=.006); tube(D, 'steel', [(0, -.15, .026), (e * .02, -.15, .05), (e * .09, -.13, .05)], .008, 8)
    box(t, 'paint', .60, .012, .035, -.24, 2.13, s * .665, 0, s * -.27, 0, b=.003)                                         # the rain gutter over the door
    pp = Vector((-.80, 1.84, s * .565)); PP = On(t, frame(pp, (-.62, .33, s * .62))); lathe(PP, 'cast', [(.075, 0), (.072, .022), (.05, .032), (0, .034)], 0, 0, 0, 'z', 22); cyl(PP, 'black', .012, .004, 0, 0, .035, 'z', 8)
    for x, z in ((.77, .70), (-.05, .84)):                                                                                                                              # lifting hooks
        y = 2.0 if x > .5 else 1.70; z = z if x > .5 else .885; tube(t, 'cast', curve([(x, y, s * (z - .02)), (x, y + .01, s * (z + .035)), (x + .01, y + .05, s * (z + .05)), (x + .015, y + .07, s * (z + .02))]), .012, 8); cyl(t, 'steel', .02, .02, x, y, s * (z + .0), 'z', 6)
    weld(t, [(lo[0][0], Y0 + .01, s * lo[0][1]), (lo[1][0], Y0 + .01, s * lo[1][1])], .004)
# roof: fan cover, two signal ports
lathe(t, 'paint', [(.125, 0), (.125, .035), (.115, .045), (0, .048)], .27, 2.12, -.25, 'y', 28); [stud(t, .27 + cos(tau * i / 6) * .1, 2.168, -.25 + sin(tau * i / 6) * .1, 'y', .007, 'steel') for i in range(6)]
for s in (-1, 1): lathe(t, 'paint', [(.12, 0), (.118, .016), (.095, .022), (.09, .032), (0, .034)], .0, 2.145, s * .42, 'y', 26); cyl(t, 'steel', .012, .02, 0, 2.185, s * .42, 'y', 8); box(t, 'paint', .07, .02, .05, -.12, 2.155, s * .42, b=.004)
# cupola: base ring, the drum with its five armoured blocks and slits, the split hatch
CX = -.44
lathe(t, 'paint', [(.395, 2.14), (.395, 2.19), (.385, 2.20), (.35, 2.203), (.345, 2.25)], CX, 0, 0, 'y', 48); [stud(t, CX + cos(tau * i / 20) * .37, 2.20, sin(tau * i / 20) * .37, 'y', .008, 'steel') for i in range(20)]
lathe(t, 'paint', [(.345, 2.21), (.345, 2.25), (.335, 2.262), (.30, 2.27), (.30, 2.335), (.315, 2.34), (.315, 2.385), (.305, 2.395), (.28, 2.395), (.275, 2.385), (.26, 2.385)], CX, 0, 0, 'y', 48)
for i in range(5):
    a = tau * i / 5; K1 = On(t, T(CX, 0, 0, 0, -a, 0) @ frame((.325, 2.30, 0), (1, .0, 0)))
    plate(K1, 'paint', [(-.115, .004), (.115, .004), (.105, .05), (-.105, .05)], .035, b=.008); plate(K1, 'paint', [(-.115, -.055), (.115, -.055), (.115, -.016), (-.115, -.016)], .035, b=.008); box(K1, 'black', .17, .014, .02, 0, -.006, .008, b=0)
for s in (-1, 1):
    lid(t, 'paint', [(CX + .265 * cos(a), s * .008 + .265 * sin(a)) for a in [s * pi * i / 18 for i in range(19)]], .016, 2.402, b=.004)
    hinge(On(t, T(CX, 2.402, s * .25, -pi / 2, 0, 0)), .14); tube(t, 'steel', [(CX + .10, 2.402, s * .06), (CX + .10, 2.425, s * .06), (CX + .10, 2.425, s * .14), (CX + .10, 2.402, s * .14)], .007, 6)
# the stowage bin on the back
BN = [(-.62, 2.09), (-.90, 2.115), (-1.44, 2.03), (-1.455, 1.68), (-.98, 1.69)]
for s in (-1, 1): plate(t, 'paint', BN, .006, xf=T(0, 0, s * .47 - .003), b=.002)
arc_ = [(-1.44 - .07 * cos(a) + .02, .47 * sin(a) / sin(1.15)) for a in [-1.15 + 2.3 * i / 10 for i in range(11)]]
back = [(x, z) for x, z in arc_]
for (xa, za), (xb, zb) in zip(back, back[1:]): slab(t, 'paint', [(xa, 1.68, za), (xb, 1.68, zb), (xb, 2.035, zb), (xa, 2.035, za)], .006, .0, (-1, 1.85, 0))
lid(t, 'paint', [(-.98, -.47)] + back + [(-.98, .47)], .008, 1.69); slab(t, 'paint', [(-.66, 2.105, -.485), (-.90, 2.125, -.485), (-.90, 2.125, .485), (-.66, 2.105, .485)], .008, .002, (-1, 1.8, 0)); slab(t, 'paint', [(-.90, 2.125, -.485)] + [(x - .012, 2.047, z * 1.03) for x, z in back] + [(-.90, 2.125, .485)], .008, .002, (-1, 1.8, 0))
[hinge(On(t, T(-.90, 2.128, z, -pi / 2, pi / 2, 0)), .07) for z in (-.33, 0, .33)]; [box(t, 'steel', .008, .09, .03, -1.525, 1.99, z, b=.002) for z in (-.2, .2)]; [rivet(t, -.98 - .11 * i, 1.72, s * .474, 'z' if s > 0 else '-z', .007) for i in range(5) for s in (-1, 1)]

# ================================================================== guns: pivot GUNP; the short 5 cm (to early Ausf. J) and the long one, both with the recoil housing
def gun(name, tip):
    n = Node(name, (GUNP[0], GUNP[1], 0), 1.1)
    plate(n, 'paint', rrect(-.20, -.15, .20, .15, .045, 6), .05, xf=frame((-.03, 0, 0), (1, 0, 0)), b=.01); [bolt(On(n, frame((.02, 0, 0), (1, 0, 0))), sx * .16, sy * .11, 0, 'z', .013, .011) for sx in (-1, 1) for sy in (-1, 1)]
    lathe(n, 'paint', [(.135, .0), (.135, .03), (.125, .05), (.125, .20), (.112, .21), (.112, .235), (.092, .24), (.092, .50), (.086, .515), (.07, .52)], 0, 0, 0, 'x', 36); [bolt(n, .225, cos(tau * i / 8) * .102, sin(tau * i / 8) * .102, 'x', .008, .007) for i in range(8)]
    lathe(n, 'paint', [(.078, .515), (.072, .54), (.056, .66), (.0465, .72), (.0445, tip - .02), (.043, tip), (.030, tip), (.026, tip - .01), (.026, tip - .10), (0, tip - .10)], 0, 0, 0, 'x', 28); lathe(n, 'black', [(.0262, tip - .006), (.0262, tip - .099), (0, tip - .099)], 0, 0, 0, 'x', 20)
    return n
GS, GL = gun('gunShort', 1.33), gun('gunLong', 2.23)
# Ausf. L: spaced plates ahead of the mantlet and the driver's plate; Ausf. H and early J carry a plate bolted on
SP = Node('spacedMantlet', (TC, 0, 0), .9); sp = Shift(SP, (TC, 0, 0))
pf = [(1.10, 2.06), (1.17, 2.0), (1.20, 1.87), (1.185, 1.75), (1.13, 1.655)]; q0 = pf + [(a - .02, b) for a, b in pf][::-1]
for z0, z1 in ((-.60, -.215), (.215, .60)): plate(sp, 'paint', q0, z1 - z0, xf=T(0, 0, z0), b=.004)
for z in (-.5, -.3, .3, .5): cyl(sp, 'steel', .016, .12, 1.12, 1.99, z, 'x', 8); cyl(sp, 'steel', .016, .12, 1.13, 1.71, z, 'x', 8)
slab(sp, 'paint', [(1.10, 2.06, -.215), (1.17, 2.0, -.215), (1.17, 2.0, .215), (1.10, 2.06, .215)], .018, .003, (0, 1.8, 0))
for z in (-.42, .42): box(sp, 'black', .006, .06, .13, 1.2, 1.88, z, b=0)
SF = Node('spacedFront', (0, 0, 0), .9)
fr = On(SF, frame((1.535, 1.405, 0), (.304, .07, 0))); plate(fr, 'paint', [(-.88, -.115), (.88, -.115), (.86, .125), (-.86, .125)], .02, [circle(mg, 0, .13, 20), rrect(vis - .28, -.09, vis + .28, .115, .01, 2)], b=.004)
for x in (-.84, -.38, 0, .16, .82): [bolt(fr, x, y, .02, 'z', .011, .01) for y in (-.09, .095)]; box(SF, 'paint', .13, .03, .02, 1.48, 1.51, -x, b=.003)
BO = Node('boltedFront', (0, 0, 0), .9)
fb = On(BO, frame((1.462, 1.405, 0), (.304, .07, 0))); plate(fb, 'paint', [(-.90, -.125), (.90, -.125), (.89, .10), (-.89, .10)], .03, [circle(mg, 0, .15, 20), rrect(vis - .29, -.11, vis + .29, .095, .01, 2)], b=.005); [bolt(fb, x, y, .03, 'z', .014, .013) for x in (-.86, -.40, -.1, .12, .84) for y in (-.09, .07)]

# ================================================================== running gear: one of each, drawn many times by the game; local +z is the outside
WH = Node('roadWheel', (0, 0, 0), 1.15); roadwheel(WH, 0, 0, 0)
RO = Node('returnRoller', (0, 0, 0), .8); r = On(RO, T(0, 0, 0, pi / 2)); lathe(r, 'rubber', [(.10, -.07), (.142, -.068), (.15, -.055), (.15, .055), (.142, .068), (.10, .07)], seg=26); lathe(r, 'paint', [(.10, .068), (.092, .055), (.05, .055), (.048, .075), (0, .08)], seg=24); lathe(r, 'paint', [(0, -.06), (.10, -.068)], seg=20); [stud(r, cos(tau * i / 6) * .07, .055, sin(tau * i / 6) * .07, 'y', .009, 'steel') for i in range(6)]
SK = Node('sprocket', (0, 0, 0), .95)
teeth = []
for i in range(21): a = tau * i / 21; teeth += [(cos(a + o) * R_, sin(a + o) * R_) for o, R_ in ((-.085, .362), (-.045, .405), (.045, .405), (.085, .362))]
plate(SK, 'steel', teeth, .022, [circle(0, 0, .30, 40)], T(0, 0, .115), b=0); plate(SK, 'steel', teeth, .022, [circle(0, 0, .30, 40)], T(0, 0, -.137), b=0)
holes = [circle(cos(tau * i / 8) * .235, sin(tau * i / 8) * .235, .045, 14) for i in range(8)]
plate(SK, 'paint', circle(0, 0, .335, 48), .02, holes, T(0, 0, .13), b=0); lathe(SK, 'paint', [(.34, .118), (.345, .15), (.33, .155), (.325, .148)], 0, 0, 0, 'z', 48); [lathe(SK, 'paint', [(.055, .148), (.050, .156), (.044, .148)], cos(tau * i / 8) * .235, sin(tau * i / 8) * .235, 0, 'z', 12) for i in range(8)]
lathe(SK, 'cast', [(.31, -.12), (.31, .12)], 0, 0, 0, 'z', 40); lathe(SK, 'soot', [(.30, .02), (0, .02)], 0, 0, 0, 'z', 24); lathe(SK, 'paint', [(.31, -.13), (.18, -.125), (0, -.125)], 0, 0, 0, 'z', 32)
lathe(SK, 'paint', [(.155, .148), (.15, .165), (.09, .17), (.085, .185), (.04, .19), (.02, .185), (0, .185)], 0, 0, 0, 'z', 32); [bolt(SK, cos(tau * i / 12) * .125, sin(tau * i / 12) * .125, .167, 'z', .010, .010) for i in range(12)]; [stud(SK, cos(tau * i / 24) * .318, sin(tau * i / 24) * .318, .15, 'z', .008, 'steel') for i in range(24)]
ID = Node('idler', (0, 0, 0), .95)
for z in (-.10, .10): lathe(ID, 'steel', [(.325, z - .035), (.366, z - .032), (.372, z - .01), (.372, z + .01), (.366, z + .032), (.325, z + .035), (.318, z), (.325, z - .035)], 0, 0, 0, 'z', 48)
oval = lambda a: [(cos(a) * r0 - sin(a) * o, sin(a) * r0 + cos(a) * o) for r0, o in [(.262 + .04 * cos(q), .036 * sin(q)) for q in [tau * k / 12 for k in range(12)]]]
plate(ID, 'paint', circle(0, 0, .33, 48), .02, [oval(tau * (i + .5) / 8) for i in range(8)], T(0, 0, .105), b=0)
for i in range(8): a = tau * i / 8; bar = On(ID, T(cos(a) * .23, sin(a) * .23, .125, 0, 0, a)); box(bar, 'paint', .19, .03, .014, 0, 0, .004, b=.005); [stud(bar, dx, dy, 0, 'z', .008, 'steel') for dx, dy in ((.075, .035), (.075, -.035))]
lathe(ID, 'paint', [(.165, .12), (.16, .14), (.13, .15), (.09, .152), (.08, .17), (0, .175)], 0, 0, 0, 'z', 32); [bolt(ID, cos(tau * i / 6) * .115, sin(tau * i / 6) * .115, .15, 'z', .011, .01) for i in range(6)]; lathe(ID, 'soot', [(.31, .0), (0, .0)], 0, 0, 0, 'z', 24); lathe(ID, 'paint', [(.32, -.11), (0, -.11)], 0, 0, 0, 'z', 28)
LK = Node('link', (0, 0, 0), 1.1)      # x along the track, z across, +y inward to the wheels: pitch 0.12
ln = On(LK, T(0, 0, 0, pi / 2, pi / 2, 0)); lk = On(LK, Matrix(((0, 1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1))).to_4x4() @ Matrix.Scale(-1, 4, (1, 0, 0)))
link(lk); plate(LK, 'track', [(-.028, .0), (.028, .0), (.010, .072), (-.010, .072)], .018, xf=T(0, 0, -.009), b=0)

NODES = [H, U, GS, GL, SP, SF, BO] + FITS + [WH, RO, SK, ID, LK]
make(NODES)
for k, n in enumerate((WH, RO, SK, ID, LK)): far(n.name, k)
for k, n in enumerate((GL, SP, SF)): objs[n.name].hide_render = '--preview' in A and '--nobake' in A and '--late' not in A
if '--late' in A: objs['gunShort'].hide_render = objs['boltedFront'].hide_render = True
if '--preview' in A:     # stand the running gear in place for the pictures
    def inst(name, x, y, s, k=0):
        o = bpy.data.objects.new(name + str(x) + str(s), objs[name].data); o.location = G(x, y, s * ZT); o.rotation_euler = (0, 0, 0 if s > 0 else pi); SC.collection.objects.link(o); TMP.append(o)
    TMP = []
    for s in (-1, 1):
        for i in range(6): inst('roadWheel', 1.2835 - .5726 * i, .305, s)
        for x, y in ((1.155, .938), (-.1107, .975), (-1.16, .979)): inst('returnRoller', x, y, s)
        inst('sprocket', 2.043, .664, s); inst('idler', -2.239, .734, s)
finish(NODES, (('front', (4.6, 2.3, -3.6), (0.2, 1.1, 0), 42), ('side', (0, 1.6, -7.2), (0.1, 1.15, 0), 40), ('rear', (-4.4, 2.9, 3.4), (-0.2, 1.1, 0), 42), ('top', (1.7, 3.6, -2.2), (0.0, 1.6, 0), 45), ('nose', (4.0, 1.5, 1.0), (1.8, 1.2, 0), 42), ('gear', (0.6, .9, -4.2), (0.9, .75, 0), 40)))
