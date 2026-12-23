"""Builds the Italian M13/40 in Blender and bakes its paint, wear and shading.

  python tools/models/m13.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Drawn in true metres (x forward, y up, z to the tank's right), then enlarged by 1/0.9: the game draws this tank with the Panzer III's armour
plates at 0.9 scale (data/panzer3.js). To sit on those plates its hull and turret are about a sixth lower than the real tank's; length, width
and running gear are true. Shapes are from general knowledge of the type (bolted plates, curved bow, twin hull guns, horseshoe turret, eight small
wheels a side on two leaf-sprung bogies): no scale drawing was to hand. The running gear's places repeat in range/tank-model.js.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0035 else 0, seg)     # small pieces keep square edges: the baked normals round them
def bolt(n, x, y, z, ax='z', r=0.009, h=0.007, m='steel', *_):
    """A plain hexagon head: far lighter than the gun's, for the hundreds a tank has."""
    lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.375, 0.29, 0.15), camo=(0.135, 0.14, 0.075), fade=(0.5, 0.41, 0.26), scratch=(0.48, 0.41, 0.29), dust=(0.50, 0.365, 0.20), low=1.05, scale=2.7, width=0.040, soft=0.02)
K = 1 / 0.9; TC = 0.09; HB = .80; HS = .93; ZT = .965
H = Node('hull', (0, 0, 0), .95); IN = (0, .9, 0)

# ================================================================== hull: the tub between the tracks, and the wider fighting compartment over it
bow = [(1.75, .36), (2.02, .43), (2.22, .58), (2.32, .77), (2.31, .95), (2.20, 1.05)]
tub = [(-2.15, .40)] + bow + [(1.30, 1.10), (-2.10, 1.10), (-2.30, 1.0), (-2.30, .60)]
for s in (-1, 1): wall(H, 'paint', tub, .025, s * HB)
def across(m, a, b, hw, th=.025, inside=IN): slab(H, m, [(a[0], a[1], -hw), (b[0], b[1], -hw), (b[0], b[1], hw), (a[0], a[1], hw)], th, .003, inside)
for a, b in zip(bow, bow[1:]): across('paint', a, b, HB - .002, .022, (0, .9, 0))
across('paint', (2.20, 1.05), (1.26, 1.13), HB); across('paint', (-2.15, .40), (1.75, .36), HB, .014); across('paint', (-2.30, .60), (-2.15, .40), HB); across('paint', (-2.30, .60), (-2.30, 1.0), HB); across('paint', (-2.30, 1.0), (-2.10, 1.10), HB)
YR = 1.455
sup = [(-.82, 1.10), (1.26, 1.10), (1.21, YR), (-.78, YR)]
def zs(y): return HS - .045 * (y - 1.10) / .355                       # the sides lean in a little
for s in (-1, 1): slab(H, 'paint', [(x, y, s * zs(y)) for x, y in sup], .025, .004, IN)
slab(H, 'paint', [(1.26, 1.10, -HS), (1.21, YR, -zs(YR)), (1.21, YR, zs(YR)), (1.26, 1.10, HS)], .03, .004, IN); slab(H, 'paint', [(-.82, 1.10, -HS), (-.78, YR, -zs(YR)), (-.78, YR, zs(YR)), (-.82, 1.10, HS)], .025, .004, IN)
RR = .60
lid(H, 'paint', [(1.215, -.88), (1.215, .88), (-.785, .88), (-.785, -.88)], .014, YR + .002, [circle(TC, 0, RR, 44)])
lathe(H, 'steel', [(RR + .03, YR), (RR + .03, YR + .012), (RR - .04, YR + .012), (RR - .04, YR - .05), (RR, YR - .05)], TC, 0, 0, 'y', 48); lathe(H, 'soot', [(RR + .1, YR - .02), (RR + .1, .55), (0, .55)], TC, 0, 0, 'y', 28); box(H, 'soot', 1.3, .2, .28, TC, .66, 0, b=.02)
for s in (-1, 1): box(H, 'soot', .3, .05, .28, TC + .3, .85, s * .32, b=.02); [cyl(H, 'brass', .032, .26, TC - .4 + i * .085, .85, s * .42, 'y', 8) for i in range(5)]
for i in range(32): a = tau * i / 32; stud(H, TC + cos(a) * RR, YR + .012, sin(a) * RR, 'y', .008, 'steel')

# bolts: the whole tank is held together with them
R1, R2 = .0135, .012
for s in (-1, 1):
    ax = 'z' if s > 0 else '-z'
    for y, m_ in ((1.135, 15), (YR - .03, 15)): studs(H, (1.21, y, s * zs(y)), (-.77, y, s * zs(y)), m_, ax, R1)
    for x in (1.21, .33, -.77): studs(H, (x - .01, 1.19, s * zs(1.19)), (x - .01, 1.38, s * zs(1.38)), 3, ax, R1)
    studs(H, (-.9, 1.07, s * HB), (-2.05, 1.07, s * HB), 8, ax, R2); studs(H, (-2.27, .66, s * HB), (-2.27, .98, s * HB), 4, ax, R2)
    studs(H, (1.15, YR + .002, s * .845), (-.72, YR + .002, s * .845), 13, 'y', R2)
    for a, b in zip(bow, bow[1:]): stud(H, (a[0] + b[0]) / 2 - .035, (a[1] + b[1]) / 2 + (.02 if a[1] < .7 else -.005), s * HB, ax, R1)
FF = On(H, frame((1.235, 1.2775, 0), (.355, .05, 0)))                    # the front plate; on it +x is the tank's left
for y in (-.145, .148): [stud(FF, -.84 + i * .14, y, 0, 'z', R1) for i in range(13)]
[stud(FF, sx * .86, y, 0, 'z', R1) for sx in (-1, 1) for y in (-.07, 0, .07)]
# twin 8 mm guns in the hull front, on the tank's right, in a ball; the driver's flap on the left
mg = -.36
plate(FF, 'paint', circle(mg, 0, .165, 32), .02, b=.004); [stud(FF, mg + cos(tau * i / 10) * .145, sin(tau * i / 10) * .145, .02, 'z', .010, 'steel') for i in range(10)]; lathe(FF, 'cast', [(.12, .02), (.115, .055), (.09, .09), (.05, .108), (0, .112)], mg, 0, 0, 'z', 28)
for d in (-.042, .042): cyl(FF, 'dark', .019, .22, mg + d, 0, .19, 'z', 12); cyl(FF, 'dark', .011, .12, mg + d, 0, .34, 'z', 10); [ring(FF, 'dark', .0195, .003, mg + d, 0, .16 + i * .03, 'z', 12, 5) for i in range(5)]
dv = .42; plate(FF, 'paint', rrect(dv - .19, -.095, dv + .19, .115, .02), .022, b=.005); plate(FF, 'paint', rrect(dv - .16, -.07, dv + .16, .085, .015), .042, b=.006); box(FF, 'black', .16, .013, .004, dv, .012, .043, b=0); [hinge(On(FF, T(dv + d, .115, .012)), .08) for d in (-.11, .11)]; [stud(FF, dv + d, -.055, .042, 'z', .009, 'steel') for d in (-.13, .13)]
# glacis: two big hatches over the brakes with bar handles; towing eyes; bow bolts
GN = (.08, .94, 0)
for s in (-1, 1):
    D = On(H, frame((1.74, 1.0915, s * .37), GN, (1, 0, 0)))
    plate(D, 'paint', rrect(-.24, -.26, .24, .26, .05), .016, b=.004); plate(D, 'paint', rrect(-.20, -.22, .20, .22, .04), .03, b=.005); [hinge(On(D, T(d, -.255, .012)), .09) for d in (-.13, .13)]; tube(D, 'steel', [(-.07, .12, .03), (-.07, .12, .062), (.07, .12, .062), (.07, .12, .03)], .008, 6); [stud(D, sx * .22, y, .016, 'z', .009, 'steel') for sx in (-1, 1) for y in (-.12, .02, .16)]
    B1 = On(H, frame((2.27, .675, s * .52), (.19, -.10, 0))); box(B1, 'cast', .15, .15, .03, 0, 0, .015, b=.008); [bolt(B1, sx * .052, sy * .052, .03, 'z', .012, .01) for sx in (-1, 1) for sy in (-1, 1)]; ring(B1, 'cast', .042, .014, 0, 0, .062, 'x', 20, 8)
for x, y, nx, ny, k in ((2.29, .69, .88, -.47, 9), (2.325, .86, 1, .05, 9), (2.245, 1.012, .67, .74, 11), (2.12, .505, .6, -.8, 9)): [stud(On(H, frame((x, y, -.74 + 1.48 * i / (k - 1)), (nx, ny, 0))), 0, 0, 0, 'z', R1) for i in range(k)]
[stud(H, 1.31 + .001 * i, 1.128, -.72 + i * .12, 'y', R2) for i in range(13)]
# the big access door in the left side, a pistol port in the right
D = On(H, frame((.68, 1.275, -zs(1.275)), (0, .12, -1)))
plate(D, 'paint', rrect(-.33, -.145, .33, .155, .075, 6), .014, b=.004); plate(D, 'paint', rrect(-.295, -.115, .295, .125, .06, 6), .028, b=.005); [hinge(On(D, T(d, -.145, .01)), .09) for d in (-.17, .17)]; cyl(D, 'steel', .02, .02, 0, .06, .036, 'z', 12); tube(D, 'steel', [(0, .06, .045), (.10, .06, .045)], .009, 6); lathe(D, 'cast', [(.05, .028), (.045, .042), (0, .046)], -.17, .02, 0, 'z', 18)
D = On(H, frame((.72, 1.28, zs(1.28)), (0, .12, 1))); lathe(D, 'cast', [(.07, 0), (.068, .02), (.045, .03), (0, .034)], 0, 0, 0, 'z', 22); [stud(D, cos(tau * i / 6) * .09, sin(tau * i / 6) * .09, 0, 'z', .008, 'steel') for i in range(6)]
# fenders, from the bow to the tail, with a rolled edge and stays
for s in (-1, 1):
    zi, zo = s * (HB - .01), s * 1.13
    for a, b in (((-2.30, 1.115), (1.72, 1.115)), ((1.72, 1.115), (2.22, 1.02)), ((2.22, 1.02), (2.38, .86)), ((-2.42, 1.0), (-2.30, 1.115))): slab(H, 'paint', [(a[0], a[1], zi), (b[0], b[1], zi), (b[0], b[1], zo), (a[0], a[1], zo)], .006, .001, (0, 0, 0)); tube(H, 'paint', [(a[0], a[1] - .004, zo), (b[0], b[1] - .004, zo)], .009, 6)
    for x in (1.55, .9, .1, -.7, -1.5, -2.1): slab(H, 'paint', [(x, 1.108, s * HB), (x, 1.108, s * 1.10), (x, .98, s * HB)], .006, .001, (x - 1, 1.0, s * HB)); [stud(H, x + .012, 1.117, s * z, 'y', .008) for z in (.97, 1.08) if abs(x) > .85 or z > .95]
# engine deck: a raised centre with two long louvred covers, filler caps, the spare wheels' plate
box(H, 'paint', 1.18, .10, 1.36, -1.42, 1.14, 0, b=.012)
slab(H, 'paint', [(-2.0, 1.19, -.68), (-2.28, 1.02, -.68), (-2.28, 1.02, .68), (-2.0, 1.19, .68)], .02, .003, (-1, .8, 0))
for s in (-1, 1):
    D = On(H, frame((-1.36, 1.19, s * .37), (0, 1, 0), (1, 0, 0))); plate(D, 'paint', rrect(-.27, -.44, .27, .44, .03), .016, b=.004); [box(D, 'paint', .44, .035, .008, 0, -.34 + i * .062, .028, .55, 0, 0, b=.002) for i in range(12)]; plate(D, 'black', rrect(-.225, -.37, .225, .37, .01, 1), .018, b=0); [hinge(On(D, T(-.27 * -s, y, .008, 0, 0, pi / 2)), .10) for y in (-.28, .28)]; [stud(D, .25 * -s, y, .016, 'z', .009, 'steel') for y in (-.38, -.13, .13, .38)]
    lathe(H, 'cast', [(.06, 1.19), (.058, 1.212), (.045, 1.22), (0, 1.222)], -.90, 0, s * .22, 'y', 20)
    [stud(H, -.86 - i * .13, 1.19, s * .655, 'y', R2) for i in range(9)]
studs(H, (-2.302, .66, -.7), (-2.302, .66, .7), 11, '-x', R1); studs(H, (-2.302, .96, -.7), (-2.302, .96, .7), 11, '-x', R1)
plate(On(H, frame((-2.30, .80, 0), (-1, 0, 0))), 'paint', circle(0, 0, .17, 28), .016, b=.004); [stud(H, -2.317, .80 + cos(tau * i / 8) * .145, sin(tau * i / 8) * .145, '-x', .011, 'steel') for i in range(8)]
for s in (-1, 1): box(H, 'cast', .04, .14, .10, -2.31, .60, s * .55, b=.01); ring(H, 'cast', .04, .014, -2.355, .60, s * .55, 'y', 18, 8)
cyl(H, 'cast', .045, .12, -2.35, .50, 0, 'x', 16); ring(H, 'cast', .045, .014, -2.42, .50, 0, 'z', 18, 8)
# suspension: on each side two frames, each a big leaf spring over two pairs of wheels
WX = [1.355, .975, .545, .165, -.235, -.615, -1.045, -1.425]; WY = .235
for s in (-1, 1):
    ax = 'z' if s > 0 else '-z'
    for c in (0, 4):
        pairs = [(WX[c] + WX[c + 1]) / 2, (WX[c + 2] + WX[c + 3]) / 2]; mx = sum(pairs) / 2
        box(H, 'cast', .20, .24, .10, mx, .70, s * (HB + .05), b=.02, seg=2); [bolt(H, mx + dx, .70 + dy, s * (HB + .10), ax, .011, .01) for dx in (-.07, .07) for dy in (-.085, .085)]
        cyl(H, 'cast', .05, .20, mx, .70, s * (HB + .12), 'z', 18); lathe(H, 'cast', [(.062, 0), (.06, .02), (.04, .03), (0, .032)], mx, .70, s * (HB + .22), ax, 18)
        for j in range(7):      # the leaves, longest on top
            L_ = .405 - j * .048; pts = [(mx + L_ * q / 6, .655 - j * .013 - .11 * (L_ * abs(q / 6) / .405) ** 2 + .06, s * (HB + .15)) for q in range(-6, 7)]
            for a, b in zip(pts, pts[1:]): box(H, 'steel', hypot(b[0] - a[0], b[1] - a[1]) + .002, .0115, .075, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2], 0, 0, atan2(b[1] - a[1], b[0] - a[0]), b=.002)
        box(H, 'cast', .07, .13, .095, mx, .67, s * (HB + .15), b=.01)
        for p in pairs:
            tube(H, 'cast', [(mx, .44, s * (HB + .06)), ((mx + p) / 2, .40, s * (HB + .06)), (p, .37, s * (HB + .07))], .035, 10)
            box(H, 'cast', .07, .22, .05, p, .47, s * (HB + .12), b=.012); cyl(H, 'steel', .026, .12, p, .585, s * (HB + .15), 'z', 12); cyl(H, 'cast', .042, .14, p, .37, s * (HB + .13), 'z', 16)
            for e in (-1, 1): tube(H, 'cast', [(p, .37, s * (HB + .165)), (p + e * .10, .31, s * (HB + .165)), (p + e * .19, WY, s * (HB + .165))], .028, 8)
        box(H, 'cast', .10, .16, .08, mx, .46, s * (HB + .04), b=.015)
    for x in (.95, -.05, -1.05): box(H, 'cast', .08, .10, .06, x, .93, s * (HB + .03), b=.012); cyl(H, 'cast', .03, .10, x, .93, s * (HB + .06), 'z', 12)
    lathe(H, 'cast', [(.20, 0), (.20, .05), (.15, .075), (0, .08)], 1.93, .63, s * HB, ax, 28); [bolt(H, 1.93 + cos(tau * i / 12) * .175, .63 + sin(tau * i / 12) * .175, s * (HB + .055), ax, .010, .009) for i in range(12)]
    box(H, 'cast', .42, .09, .07, -1.92, .58, s * (HB + .03), b=.015); cyl(H, 'cast', .06, .1, -2.02, .56, s * (HB + .05), 'z', 16); tube(H, 'steel', [(-1.68, .60, s * (HB + .05)), (-1.95, .575, s * (HB + .05))], .018, 8)

# ================================================================== loose fittings
FITS = []
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
def roadwheel(n, x, y, z, ax='z'):
    """The small twin-tyred wheel, 0.42 m across; +ax is its outside."""
    W = On(n, T(x, y, z, *AX[ax]))
    for h in (-.050, .050): lathe(W, 'rubber', [(.155, h - .034), (.198, h - .036), (.209, h - .026), (.21, h), (.209, h + .026), (.198, h + .036), (.155, h + .034)], seg=26)
    lathe(W, 'paint', [(.156, .084), (.163, .088), (.155, .09), (.145, .062), (.10, .055), (.075, .068), (.055, .072), (.05, .098), (.03, .106), (0, .107)], seg=26); lathe(W, 'paint', [(0, -.06), (.12, -.05), (.156, -.084)], seg=20)
    for i in range(6): a = tau * i / 6; stud(W, cos(a) * .066, .070, sin(a) * .066, 'y', .009, 'steel', 1.0); cyl(W, 'black', .015, .003, cos(a + .5) * .115, .058, sin(a + .5) * .115, 'y', 8, 0)
for s, name in ((-1, 'spareWheelLeft'), (1, 'spareWheelRight')):
    f = fit(name, -2.14, 1.105, s * .36); up = On(f, frame((0, 0, 0), (-.17, .28, 0), (1, 0, 0))); roadwheel(up, 0, 0, .10); cyl(up, 'steel', .018, .24, 0, 0, .12, 'z', 10); cyl(up, 'steel', .035, .02, 0, 0, .225, 'z', 6)
for s, name in ((-1, 'mufflerLeft'), (1, 'mufflerRight')):
    f = fit(name, -1.55, 1.117, s * .975); cyl(f, 'cast', .085, .74, 0, .10, 0, 'x', 24, .012); tube(f, 'cast', curve([(.36, .10, 0), (.46, .10, 0), (.50, .08, -s * .06), (.50, .05, -s * .16)]), .028, 10); tube(f, 'cast', curve([(-.36, .10, 0), (-.46, .11, 0), (-.56, .06, s * .02)]), .026, 10)
    lathe(f, 'cast', [(.105, -.30), (.108, -.30), (.108, .30), (.105, .30)], 0, .10, 0, 'x', 20, pi * 1.1, -.05 * pi); [cyl(f, 'black', .010, .004, -.25 + i * .10, .10 + sin(a) * .108, cos(a) * .108 * s, 'y' if a > 1.2 else 'z', 7, 0) for i in range(6) for a in (.25, 1.45)]
    [box(f, 'paint', .035, .10, .17, d, .045, 0, b=.004) for d in (-.32, .32)]
f = fit('jack', .05, 1.117, -1.03); box(f, 'steel', .46, .06, .07, 0, .055, 0, b=.008); cyl(f, 'cast', .042, .30, -.02, .115, 0, 'x', 16); cyl(f, 'steel', .022, .16, .20, .115, 0, 'x', 12); [box(f, 'paint', .03, .16, .10, d, .07, 0, b=.004) for d in (-.14, .10)]
f = fit('toolBox', -.42, 1.117, 1.03); box(f, 'paint', .52, .16, .17, 0, .08, 0, b=.006); box(f, 'paint', .535, .016, .185, 0, .165, 0, b=.004); [box(f, 'steel', .03, .05, .008, d, .14, .09, b=.002) for d in (-.17, .17)]
f = fit('shovel', .70, 1.117, 1.05); tube(f, 'wood', [(-.52, .04, 0), (.28, .04, 0)], .016, 8); plate(f, 'steel', [(.26, -.09), (.46, -.09), (.54, 0), (.46, .09), (.26, .09)], .007, xf=T(0, .045, 0, pi / 2), b=.002); [box(f, 'paint', .025, .05, .045, d, .025, 0, b=.003) for d in (-.4, .15)]
f = fit('pickaxe', -.45, 1.117, -1.03); tube(f, 'wood', [(-.36, .035, 0), (.34, .035, 0)], .016, 8); tube(f, 'steel', curve([(.24, .045, -.05), (.32, .05, 0), (.30, .045, .06)]), .014, 6)
f = fit('jerrycan', 1.45, 1.117, -.98); box(f, 'paint', .15, .24, .20, 0, .12, 0, b=.02, seg=2); tube(f, 'steel', [(0, .24, -.05), (0, .275, -.05), (0, .275, .05), (0, .24, .05)], .008, 6); cyl(f, 'steel', .02, .02, .03, .25, .075, 'y', 10); [box(f, 'dark', .155, .012, .205, 0, y, 0, b=.003) for y in (.07, .17)]
for s, name in ((-1, 'headlampLeft'), (1, 'headlampRight')):
    f = fit(name, 1.30, 1.30, s * .985, 1.0); tube(f, 'paint', [(-.05, -.04, -s * .08), (0, -.03, -s * .02), (0, .0, 0)], .013, 8); lathe(f, 'paint', [(0, -.07), (.04, -.055), (.068, -.01), (.075, .045), (.08, .055), (.07, .06)], 0, .06, 0, 'x', 22); lathe(f, 'black', [(.07, .055), (0, .06)], 0, .06, 0, 'x', 20); box(f, 'steel', .006, .13, .008, .062, .06, 0, b=.002)
f = fit('towRope', -1.42, 1.215, 0, .8); tube(f, 'steel', curve([(-.35, .02, -.05), (-.1, .02, .04), (.2, .02, -.05), (.40, .02, .03)], 8), .013, 6); [ring(f, 'steel', .035, .010, x, .02, z, 'y', 14, 6) for x, z in ((-.40, -.06), (.45, .04))]

# ================================================================== turret: bolted, flat in front, horseshoe behind
U = Node('turret', (TC, 0, 0), 1.1)
class Shift:
    def __init__(s, n, p): s.node, s.name, s.xf = n, n.name, T(-p[0], -p[1], -p[2])
    def add(s, bm2, mat, xf=None): s.node.add(bm2, mat, s.xf @ xf if xf is not None else s.xf)
t = Shift(U, (TC, 0, 0)); Y0, Y1 = 1.478, 1.99; TI = (0, 1.7, 0)
def round_(pts, k=4): return [(p.x, p.y) for p in curve([(x, z, 0) for x, z in pts], k)]
lo = [(.70, .47)] + round_([(.60, .565), (.30, .645), (-.02, .655), (-.34, .59), (-.58, .43), (-.71, .22), (-.75, 0)], 2); hi = [(.615, .43)] + round_([(.53, .50), (.27, .565), (-.02, .572), (-.30, .515), (-.51, .375), (-.62, .19), (-.655, 0)], 2)
yt = lambda x: Y1 - .055 * max(0, (x - .15) / .47)          # the roof slopes down to the front
LO = lo + [(x, -z) for x, z in lo[-2::-1]]; HI = hi + [(x, -z) for x, z in hi[-2::-1]]
bm = bmesh.new(); a = [bm.verts.new((x, Y0, z)) for x, z in LO]; b = [bm.verts.new((x, yt(x), z)) for x, z in HI]; a2 = [bm.verts.new((x * .96, Y0, z * .95)) for x, z in LO]; b2 = [bm.verts.new((x * .95, yt(x) - .02, z * .94)) for x, z in HI]; m_ = len(a)
for i in range(m_):
    j = (i + 1) % m_
    for p, q in ((a, b), (b, b2), (a2, a)): bm.faces.new((p[i], p[j], q[j], q[i]))
    bm.faces.new((b2[i], b2[j], a2[j], a2[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); t.add(bm, 'paint')
fr_, bk = [p for p in HI if p[0] >= .149], [p for p in HI if p[0] < .149]
z15 = .572; slab(t, 'paint', [(.15, Y1 + .008, -z15)] + [(x + .008, yt(x) + .008, z * 1.01) for x, z in sorted([p for p in fr_ if p[1] < 0], key=lambda p: p[0])] + [(x + .008, yt(x) + .008, z * 1.01) for x, z in sorted([p for p in fr_ if p[1] >= 0], key=lambda p: -p[0])] + [(.15, Y1 + .008, z15)], .016, .003, (0, 1.6, 0))
i0 = [k for k, p in enumerate(HI) if p[0] < .149]; lid(t, 'paint', [(.15, z15)] + [(HI[k][0] * 1.01, HI[k][1] * 1.01) for k in i0] + [(.15, -z15)], .016, Y1 + .008)
lid(t, 'soot', LO, .02, Y0 + .02)
def on_side(k, h):      # a point h up the side at outline point k, and its outward normal
    p, q = Vector((LO[k][0], Y0, LO[k][1])), Vector((HI[k][0], yt(HI[k][0]), HI[k][1])); e = Vector((LO[(k + 1) % m_][0] - LO[k - 1][0], 0, LO[(k + 1) % m_][1] - LO[k - 1][1])); nn = (q - p).cross(e).normalized(); c = p.lerp(q, h)
    return c, nn if nn.dot(c - Vector(TI)) > 0 else -nn
for k in range(1, m_ - 1):
    for h in (.06, .93): c, nn = on_side(k, h); stud(On(t, frame(c, nn)), 0, 0, 0, 'z', .0125)
    if k in (1, 5, m_ - 6, m_ - 2): [stud(On(t, frame(*on_side(k, h))), 0, 0, 0, 'z', .0125) for h in (.25, .42, .6, .77)]
for k, p in enumerate(HI):
    stud(t, p[0] * .93, yt(p[0]) + .009, p[1] * .92, 'y', .010)
ring(t, 'paint', RR + .02, .012, TC, Y0 + .005, 0, 'y', 48, 6)
# front plate and the rounded mantlet with the 47 mm gun and one 8 mm gun beside it
FT = On(t, frame((.6575, 1.72, 0), (.457, .085, 0))); [stud(FT, sx * .425, y, 0, 'z', .0125) for sx in (-1, 1) for y in (-.18, -.09, 0, .09, .17)]
pf = [(.66, 1.90), (.74, 1.905), (.80, 1.86), (.83, 1.77), (.83, 1.68), (.80, 1.60), (.745, 1.555), (.68, 1.56)]; inn = [(a_ - .03, b_) for a_, b_ in pf][::-1]
plate(t, 'paint', pf + inn, .74, xf=T(0, 0, -.37), b=.006)
for s in (-1, 1): plate(t, 'paint', pf + [(.64, 1.60), (.63, 1.85)], .03, xf=T(0, 0, s * .37 - .015), b=.006); box(t, 'paint', .10, .37, .03, .70, 1.725, s * .40, b=.006); [stud(t, .70 + .03 * (i % 2), 1.60 + i * .085, s * .416, 'z' if s > 0 else '-z', .010) for i in range(4)]
MF = On(t, frame((.83, 1.725, 0), (1, 0, 0))); box(MF, 'black', .10, .035, .012, .24, .045, .002, b=0); [stud(MF, x, y, .0 if abs(y) < .06 else -.012, 'z', .010) for x in (-.32, -.17, .17, .32) for y in (-.05, .05)]
# sides: ports, and the round hatch in the back
for s in (-1, 1):
    k = 5 if s > 0 else m_ - 6; c, nn = on_side(k, .55); P = On(t, frame(c, nn)); lathe(P, 'cast', [(.062, 0), (.06, .02), (.04, .03), (0, .033)], 0, 0, 0, 'z', 20); cyl(P, 'steel', .012, .02, 0, 0, .04, 'z', 8)
    k = 2 if s > 0 else m_ - 3; c, nn = on_side(k, .62); P = On(t, frame(c, nn)); plate(P, 'paint', rrect(-.09, -.045, .09, .045, .012), .02, b=.005); box(P, 'black', .10, .012, .004, 0, 0, .021, b=0)
c, nn = on_side(m_ // 2, .5); P = On(t, frame(c + nn * .004, nn)); plate(P, 'paint', circle(0, 0, .165, 32), .02, b=.004); lathe(P, 'paint', [(.135, .02), (.13, .035), (.05, .05), (0, .052)], 0, 0, 0, 'z', 28); [hinge(On(P, T(.155, y, .012, 0, 0, pi / 2)), .07) for y in (-.06, .06)]; tube(P, 'steel', [(-.10, 0, .04), (-.10, 0, .065), (-.03, 0, .065), (-.03, 0, .05)], .007, 6)
# roof: the wide two-leaf hatch, two periscope heads, an air scoop, lifting eyes
for s in (-1, 1):
    D = On(t, frame((-.21, Y1 + .008, s * .175), (0, 1, 0), (1, 0, 0))); plate(D, 'paint', rrect(-.17, -.24, .17, .24, .03), .02, b=.005); [hinge(On(D, T(-.17 * -s * -1, y, .012, 0, 0, pi / 2)), .09) for y in (-.14, .14)]; tube(D, 'steel', [(.10 * s, -.05, .02), (.10 * s, -.05, .045), (.10 * s, .05, .045), (.10 * s, .05, .02)], .007, 6)
    lathe(t, 'cast', [(.055, 0), (.055, .03), (.045, .045), (.04, .085), (.03, .095), (0, .097)], .33, 1.965, s * .27, 'y', 20); box(t, 'black', .01, .022, .04, .37, 2.03, s * .27, b=0)
    ring(t, 'cast', .025, .008, .02, 2.012, s * .48, 'x', 14, 6)
lathe(t, 'paint', [(.085, 0), (.085, .025), (.105, .03), (.10, .05), (0, .058)], .13, Y1 + .006, 0, 'y', 24)

G1 = Node('gunShort', (.80, 1.725, 0), 1.1)
lathe(G1, 'paint', [(.115, .0), (.115, .045), (.10, .06), (.085, .07), (.085, .20), (.078, .22), (.06, .225)], 0, 0, 0, 'x', 32); [stud(G1, .055, cos(tau * i / 8) * .1, sin(tau * i / 8) * .1, 'x', .009, 'steel', 1) for i in range(8)]
lathe(G1, 'paint', [(.062, .20), (.056, .34), (.044, .42), (.040, .60), (.037, .985), (.037, 1.0), (.030, 1.005), (.024, 1.0), (.024, .90), (0, .90)], 0, 0, 0, 'x', 26); lathe(G1, 'black', [(.0242, .995), (.0242, .901), (0, .901)], 0, 0, 0, 'x', 16)
lathe(G1, 'cast', [(.05, 0), (.048, .03), (.03, .04), (.02, .04)], .02, .005, .19, 'x', 18); cyl(G1, 'dark', .018, .26, .16, .005, .19, 'x', 12); cyl(G1, 'dark', .010, .10, .33, .005, .19, 'x', 10); [ring(G1, 'dark', .0185, .003, .10 + i * .035, .005, .19, 'x', 12, 5) for i in range(5)]

# ================================================================== running gear; local +z is the outside
WH = Node('roadWheel', (0, 0, 0), 1.1); roadwheel(WH, 0, 0, 0)
RO = Node('returnRoller', (0, 0, 0), .8); r = On(RO, T(0, 0, 0, pi / 2)); lathe(r, 'rubber', [(.075, -.05), (.103, -.048), (.11, -.038), (.11, .038), (.103, .048), (.075, .05)], seg=22); lathe(r, 'paint', [(.076, .05), (.07, .038), (.035, .04), (.032, .06), (0, .063)], seg=20); lathe(r, 'paint', [(0, -.04), (.075, -.05)], seg=16)
SK = Node('sprocket', (0, 0, 0), .95); teeth = []
for i in range(20): a = tau * i / 20; teeth += [(cos(a + o) * R_, sin(a + o) * R_) for o, R_ in ((-.085, .275), (-.045, .315), (.045, .315), (.085, .275))]
for z in (.055, -.075): plate(SK, 'steel', teeth, .02, [circle(0, 0, .21, 32)], T(0, 0, z), b=0)
plate(SK, 'paint', circle(0, 0, .245, 40), .016, [circle(cos(tau * i / 6) * .155, sin(tau * i / 6) * .155, .036, 14) for i in range(6)], T(0, 0, .072), b=0); lathe(SK, 'cast', [(.22, -.06), (.22, .06)], 0, 0, 0, 'z', 32); lathe(SK, 'soot', [(.21, .01), (0, .01)], 0, 0, 0, 'z', 20); lathe(SK, 'paint', [(.22, -.07), (0, -.07)], 0, 0, 0, 'z', 24)
lathe(SK, 'cast', [(.105, .088), (.10, .11), (.07, .125), (.04, .15), (0, .155)], 0, 0, 0, 'z', 26); [bolt(SK, cos(tau * i / 10) * .087, sin(tau * i / 10) * .087, .115, 'z', .009, .009) for i in range(10)]; [stud(SK, cos(tau * i / 20) * .228, sin(tau * i / 20) * .228, .088, 'z', .008, 'steel') for i in range(20)]
ID = Node('idler', (0, 0, 0), .95)
for z in (-.055, .055): lathe(ID, 'steel', [(.23, z - .025), (.262, z - .024), (.268, z), (.262, z + .024), (.23, z + .025), (.222, z), (.23, z - .025)], 0, 0, 0, 'z', 40)
for i in range(6): a = tau * i / 6; box(On(ID, T(cos(a) * .15, sin(a) * .15, .035, 0, 0, a)), 'paint', .18, .055, .05, b=.014, seg=2)
lathe(ID, 'paint', [(.09, -.03), (.09, .07), (.075, .085), (.05, .09), (.045, .12), (0, .125)], 0, 0, 0, 'z', 26); lathe(ID, 'paint', [(.225, -.06), (0, -.055)], 0, 0, 0, 'z', 24); [bolt(ID, cos(tau * i / 6 + .5) * .068, sin(tau * i / 6 + .5) * .068, .083, 'z', .009, .008) for i in range(6)]
LK = Node('link', (0, 0, 0), 1.1)        # x along the track, z across, +y inward: pitch 0.104, 0.26 m wide, one tall guide in the middle
lk = On(LK, Matrix(((0, 1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1))).to_4x4() @ Matrix.Scale(-1, 4, (1, 0, 0)))
box(lk, 'track', .26, .06, .014, 0, .010, .007, b=0); [box(lk, 'track', .034, .045, .02, x, -.032, .009, b=0) for x in (-.112, -.037, .037, .112)]; [box(lk, 'track', .034, .032, .02, x, .044, .009, b=0) for x in (-.075, 0, .075)]
box(lk, 'track', .26, .012, .018, 0, .010, .021, b=0); [box(lk, 'track', .012, .05, .010, x, .010, .018, b=0) for x in (-.09, .09)]
plate(LK, 'track', [(-.026, 0), (.026, 0), (.010, .062), (-.010, .062)], .022, xf=T(0, 0, -.011), b=0)

NODES = [H, U, G1] + FITS + [WH, RO, SK, ID, LK]
make(NODES, K)
for k, n in enumerate((WH, RO, SK, ID, LK)): far(n.name, k)
if '--preview' in A:
    def inst(name, x, y, s):
        o = bpy.data.objects.new(name + str(x) + str(s), objs[name].data); o.location = G(x, y, s * ZT) * K; o.rotation_euler = (0, 0, 0 if s > 0 else pi); SC.collection.objects.link(o); TMP.append(o)
    TMP = []
    for s in (-1, 1):
        for x in WX: inst('roadWheel', x, WY, s)
        for x in (.95, -.05, -1.05): inst('returnRoller', x, .93, s)
        inst('sprocket', 1.93, .63, s); inst('idler', -2.02, .56, s)
finish(NODES, (('front', (4.6, 2.3, -3.6), (0.2, 1.0, 0), 42), ('side', (0, 1.6, -7.2), (0.1, 1.05, 0), 40), ('rear', (-4.4, 2.9, 3.4), (-0.2, 1.0, 0), 42), ('top', (1.7, 3.6, -2.2), (0.0, 1.5, 0), 45), ('nose', (4.0, 1.7, 1.0), (1.6, 1.2, 0), 42), ('gear', (0.6, .9, -4.2), (0.7, .75, 0), 40)))
