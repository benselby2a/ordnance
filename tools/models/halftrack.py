"""Builds the armoured halftrack (after the Sd.Kfz. 251) in Blender and bakes its paint, wear and shading.

  python tools/models/halftrack.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

True metres (x forward, y up, z to the right, ground at y = 0): 5.8 m long, 2.1 m wide, 1.75 m to the top of the hull. The hit plates in
sim/soft.js follow the same outline. No men are drawn. The running gear's places repeat in range/tank-model.js.
"""
from kit import *
whole_box = box
def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1): whole_box(n, m, w, h, d, x, y, z, rx, ry, rz, b if b > .0045 else 0, seg)
def bolt(n, x, y, z, ax='z', r=0.009, h=0.007, m='steel', *_): lathe(n, m, [(r, 0), (r, h * .8), (r * .8, h), (0, h)], x, y, z, ax, 6, rot=random.random())
PAINT.update(base=(0.36, 0.275, 0.12), camo=(0.12, 0.125, 0.05), fade=(0.46, 0.375, 0.21), scratch=(0.44, 0.37, 0.24), dust=(0.40, 0.295, 0.165), low=.95, scale=2.1, width=0.036, soft=0.03)
ZT = .89; FA, FR = 2.02, .46; WX = [.17 - .46 * i for i in range(6)]; WY, WR = .38, .33; SP = (.74, .50); IDL = (-2.62, .50)
H = Node('hull', (0, 0, 0), 1.0); AXS = lambda s: 'z' if s > 0 else '-z'; IN = (0, 1.1, 0)

# ================================================================== hull: every side is two plates that meet in a ridge at the waist
P_ = dict(cw=(.95, 1.12, .99), rw=(-2.88, 1.12, .99), cl=(.95, .62, .72), rl=(-2.60, .62, .72), ct=(.80, 1.75, .79), rt=(-2.55, 1.72, .79), cb=(.95, 1.48, .865), nw=(2.45, 1.05, .66), nt=(2.35, 1.28, .56), nx=(2.88, .86, .60), nl=(2.60, .60, .55))
def pt(k, s): x, y, z = P_[k]; return (x, y, s * z)
def pl(ks, s, th=.012, b=.002, inside=IN): slab(H, 'paint', [pt(k, s) for k in ks], th, b, inside)
def cross(a, b, th=.012, inside=IN): slab(H, 'paint', [pt(a, -1), pt(b, -1), pt(b, 1), pt(a, 1)], th, .002, inside)
for s in (-1, 1):
    pl(('cw', 'rw', 'rt', 'ct', 'cb'), s); pl(('cw', 'rw', 'rl', 'cl'), s); pl(('cw', 'nw', 'nt', 'cb'), s, inside=(1.6, .9, 0)); pl(('cw', 'nw', 'nl'), s, inside=(1.6, .95, 0)); pl(('cw', 'nl', 'cl'), s, inside=(1.6, .95, 0)); pl(('nt', 'nx', 'nw'), s, inside=(1.6, .9, 0)); pl(('nw', 'nx', 'nl'), s, inside=(1.6, .9, 0))
    for a, b_ in (('cw', 'rw'), ('cw', 'nw'), ('nt', 'cb'), ('nt', 'nx'), ('nw', 'nl')): weld(H, [pt(a, s), pt(b_, s)], .005)
cross('nt', 'nx', inside=(1.6, .9, 0)); cross('nx', 'nl', inside=(1.6, .9, 0)); cross('nt', 'cb', inside=(1.6, .9, 0)); cross('cb', 'ct', .014); cross('rt', 'rw'); cross('rw', 'rl')
slab(H, 'dark', [(2.6, .60, -.55), (.95, .62, -.72), (.95, .62, .72), (2.6, .60, .55)], .008, 0, (1.5, 1.2, 0)); slab(H, 'dark', [(.95, .62, -.72), (-2.6, .62, -.72), (-2.6, .62, .72), (.95, .62, .72)], .008, 0, (0, 1.2, 0))
lid(H, 'paint', [(.80, -.79), (.80, .79), (.02, .79), (.02, -.79)], .012, 1.755); slab(H, 'paint', [(.95, .64, -.72), (.95, 1.47, -.86), (.95, 1.47, .86), (.95, .64, .72)], .01, 0, (3, 1, 0))
for s in (-1, 1): tube(H, 'paint', [(.02, 1.745, s * .785), (-2.55, 1.725, s * .785)], .012, 6)
tube(H, 'paint', [(-2.55, 1.725, -.785), (-2.55, 1.725, .785)], .012, 6)
# bonnet: two hatches with hinges and catches, side cooling flaps, the nose visor, towing hooks
BN = (.20, 1.40, 0)
for s in (-1, 1):
    D = On(H, frame((1.62, 1.388, s * .30), BN, (1, 0, 0))); plate(D, 'paint', [(s * -.265, -.50), (s * .30, -.50), (s * .20, .50), (s * -.265, .50)][::s], .012, xf=T(0, 0, .002), b=.003); [hinge(On(D, T(s * .24, y, .012, 0, 0, pi / 2 - .1 * s)), .10) for y in (-.32, .22)]; tube(D, 'steel', [(s * -.18, -.06, .014), (s * -.18, -.06, .045), (s * -.18, .06, .045), (s * -.18, .06, .014)], .007, 6)
    E1 = On(H, frame((1.68, 1.245, s * .745), (.19, .60, s * .80))); plate(E1, 'paint', rrect(-.32, -.09, .32, .09, .02), .012, b=.003); [box(E1, 'dark', .56, .012, .004, 0, -.05 + i * .033, .013) for i in range(4)]
    tube(H, 'cast', curve([(2.74, .72, s * .40), (2.86, .70, s * .40), (2.93, .74, s * .40), (2.92, .80, s * .40), (2.86, .80, s * .40)]), .017, 8); box(H, 'cast', .05, .14, .10, 2.74, .74, s * .40, 0, 0, -.8, b=.008)
N1 = On(H, frame((2.615, 1.07, 0), (.42, .53, 0))); plate(N1, 'paint', rrect(-.40, -.20, .40, .20, .03), .014, b=.003); [bolt(N1, sx * .35, sy * .155, .014) for sx in (-1, 0, 1) for sy in (-1, 1)]; [stud(N1, -.50 + i * .125, .305, 0, 'z', .010) for i in range(9)]
box(H, 'white', .008, .11, .44, 2.80, .755, 0, 0, 0, .82)
cyl(H, 'steel', .045, .96, 2.86, .66, 0, 'z', 16)                                                                             # the roller across the nose
[box(H, 'dark', .22, .08, .025, 2.76, .68, s * .46, b=.005) for s in (-1, 1)]
# the driver's plate: two visors, one each side; side visors; roof bolts
VS = On(H, frame((.875, 1.615, 0), (.27, .15, 0)))
for s in (-1, 1):
    plate(VS, 'paint', rrect(s * .40 - .20, -.075, s * .40 + .20, .085, .02), .030, b=.007); box(VS, 'black', .20, .014, .004, s * .40, .005, .031); [hinge(On(VS, T(s * .40 + d, .10, .004)), .08) for d in (-.12, .12)]; box(VS, 'steel', .05, .02, .02, s * .40, -.09, .012)
    q = Vector((.45, 1.52, s * (.865 + .0))); q.z = s * (.99 - (1.52 - 1.12) * .3175); SV = On(H, frame(q, (0, .3, s * .95))); plate(SV, 'paint', rrect(-.17, -.075, .17, .075, .02), .028, b=.007); box(SV, 'black', .15, .013, .004, 0, .005, .029); [hinge(On(SV, T(d, .09, .004)), .07) for d in (-.10, .10)]
    for y, z0 in ((1.17, .974), (1.68, .812)): studs(H, (.70, y, s * z0), (-2.50, y, s * z0), 15, AXS(s), .009)
    studs(H, (.74, 1.755, s * .72), (.08, 1.755, s * .72), 5, 'y', .009)
# inside: floor, driver's bulkhead and seats, benches with slatted backs, racks, stowed boxes
box(H, 'dark', 3.5, .02, 1.38, -.83, .70, 0); [box(H, 'steel', 3.3, .006, .012, -.83, .713, -.6 + i * .15) for i in range(9)]
for s in (-1, 1):
    box(H, 'canvas', .42, .09, .42, .32, .98, s * .40, b=.03, seg=2); box(H, 'canvas', .09, .45, .42, .08, 1.22, s * .40, 0, 0, .12, b=.03, seg=2); box(H, 'dark', .36, .24, .36, .32, .82, s * .40, b=.01)
    [box(H, 'wood', 1.95, .024, .085, -1.42, 1.03, s * (.44 + i * .105), b=.005) for i in range(4)]; [box(H, 'wood', 1.95, .09, .022, -1.42, 1.22 + i * .14, s * (.80 - i * .035), s * -.3, 0, 0, b=.005) for i in range(2)]; [box(H, 'dark', .03, .30, .40, x, .86, s * .60) for x in (-.55, -1.42, -2.30)]
    box(H, 'paint', 1.8, .24, .26, -1.42, .84, s * .58, b=.01); [tube(H, 'dark', [(x, 1.50, s * .84), (x, 1.52, s * .72), (x, 1.58, s * .70)], .010, 6) for x in (-.7, -1.1, -1.5, -1.9)]
    box(H, 'paint', .34, .22, .20, -.25, .82, s * .52, b=.01)
box(H, 'soot', .10, .28, 1.4, .86, 1.32, 0, b=.02); ring(H, 'dark', .19, .013, .62, 1.36, -.40, 'x', 26, 7); tube(H, 'dark', [(.62, 1.36, -.40), (.88, 1.15, -.40)], .018, 8); [tube(H, 'dark', [(.62, 1.36, -.40), (.62, 1.36 + .19 * sin(a), -.40 + .19 * cos(a))], .008, 5) for a in (.4, 2.74, 4.71)]
box(H, 'dark', .20, .26, .34, .62, 1.30, .56, b=.01)
# rear: the two doors, hinges, handles, a step, tow hitch, lamps
for a, b_, c in ((P_['rt'], P_['rw'], 1), (P_['rw'], P_['rl'], 0)):
    mid = ((a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2, 0); nn = (-(a[1] - b_[1]), a[0] - b_[0], 0); nn = (-abs(nn[0]), nn[1] if c else -abs(nn[1]), 0); RD = On(H, frame(mid, nn)); hh = hypot(a[0] - b_[0], a[1] - b_[1]) / 2 - .05
    for k in (-1, 1): plate(RD, 'paint', rrect(min(k * .01, k * .48), -hh, max(k * .01, k * .48), hh, .02), .014, b=.003); [hinge(On(RD, T(k * .47, y, .012)), .12) for y in (-hh * .6, hh * .6)]; tube(RD, 'steel', [(k * .07, -.05, .014), (k * .07, -.05, .05), (k * .07, .06, .05), (k * .07, .06, .014)], .008, 6)
    studs(RD, (-.68, hh * .85, 0), (-.68, -hh * .85, 0), 4, 'z', .009); studs(RD, (.68, hh * .85, 0), (.68, -hh * .85, 0), 4, 'z', .009)
box(H, 'cast', .10, .14, .22, -2.62, .56, 0, b=.012); tube(H, 'steel', curve([(-2.66, .56, 0), (-2.80, .56, 0), (-2.84, .51, 0), (-2.79, .46, 0)]), .020, 8); box(H, 'white', .008, .11, .34, -2.79, .93, -.50, 0, 0, .5)
for s in (-1, 1): box(H, 'dark', .05, .08, .12, -2.80, .90, s * .80, b=.008); box(H, 'brass', .006, .045, .07, -2.828, .90, s * .80); box(H, 'dark', .10, .012, .30, -2.72, .60, s * .30)
# front wings, sills and the stowage bins over the tracks
wp = [(2.62, .80), (2.60, .92), (2.50, 1.00), (2.36, 1.035), (1.42, 1.035), (1.26, .98), (1.12, .88)]
for s in (-1, 1):
    for a, b_ in zip(wp, wp[1:]): slab(H, 'paint', [(a[0], a[1], s * .60), (b_[0], b_[1], s * .60), (b_[0], b_[1], s * 1.045), (a[0], a[1], s * 1.045)], .008, .001, (2.0, .4, s * .8))
    tube(H, 'paint', [(x, y - .004, s * 1.045) for x, y in wp], .010, 6); [box(H, 'paint', .012, .012, .40, x, 1.041, s * .84) for x in (1.6, 2.2)]; tube(H, 'steel', [(2.50, 1.0, s * 1.0), (2.50, 1.42, s * 1.02)], .007, 6); lathe(H, 'white', [(0, 0), (.02, .02), (0, .038)], 2.50, 1.41, s * 1.02, 'y', 10)
    lid(H, 'paint', [(1.12, s * .80), (1.12, s * 1.03), (-2.86, s * 1.03), (-2.86, s * .80)], .008, .885); slab(H, 'paint', [(-2.86, .885, s * .74), (-3.0, .66, s * .74), (-3.0, .66, s * 1.03), (-2.86, .885, s * 1.03)], .008, .001, (0, .5, s * .9))
    for i, (x, L) in enumerate(((.34, .92), (-.68, 1.0), (-1.74, 1.0))):
        slab_ = [(-L / 2, -.10), (L / 2, -.10), (L / 2, .10), (-L / 2, .10)]; box(H, 'paint', L, .235, .16, x, 1.005, s * .955, b=.008); slab(H, 'paint', [(x - L / 2, 1.12, s * .875), (x + L / 2, 1.12, s * .875), (x + L / 2, 1.105, s * 1.042), (x - L / 2, 1.105, s * 1.042)], .008, .001, (x, .9, s * .95)); plate(H, 'paint', rrect(x - L / 2 + .03, .905, x + L / 2 - .03, 1.095, .015), .010, xf=T(0, 0, s * 1.040 - .005), b=.002); [box(H, 'steel', .035, .05, .010, x + d, 1.085, s * 1.048) for d in (-.28, .28)]; [hinge(On(H, frame((x + d, .905, s * 1.046), (0, 0, s))), .07) for d in (-.3, .3)]
    # axle mounts and swing arms behind the wheels
    for x in WX: cyl(H, 'cast', .055, .22, x, WY, s * .70, 'z', 14); tube(H, 'cast', [(x + .22, .56, s * .66), (x, WY, s * .66)], .038, 8)
    cyl(H, 'cast', .15, .16, SP[0], SP[1], s * .68, 'z', 22); cyl(H, 'cast', .06, .22, IDL[0], IDL[1], s * .68, 'z', 16)
cyl(H, 'dark', .045, 1.4, FA, FR, 0, 'z', 12); [box(H, 'dark', .9, .05, .06, FA, .56, s * .42) for s in (-1, 1)]; tube(H, 'cast', curve([(1.2, .58, -.4), (.3, .52, -.5), (-.4, .52, -.6)]), .032, 8)

# ================================================================== loose fittings
FITS = []
def fit(name, x, y, z, dens=.9): n = Node(name, (x, y, z), dens); FITS.append(n); return n
def mg(n, x, y, z):
    """The belt-fed machine gun, muzzle forward from (x, y, z)."""
    box(n, 'dark', .46, .075, .055, x, y, z, b=.008); box(n, 'dark', .16, .05, .05, x - .02, y + .045, z, b=.006); cyl(n, 'dark', .026, .50, x + .47, y + .01, z, 'x', 12); [cyl(n, 'black', .007, .054, x + .27 + i * .055, y + .01, z, 'z', 6, 0) for i in range(8)]; cyl(n, 'dark', .012, .12, x + .77, y + .01, z, 'x', 10); lathe(n, 'dark', [(.014, 0), (.026, .05), (.018, .05)], x + .81, y + .01, z, 'x', 12)
    plate(n, 'dark', [(-.23, .03), (-.23, -.035), (-.46, -.09), (-.48, .03)], .035, xf=T(x, y, z - .0175), b=.008); tube(n, 'dark', [(x - .15, y - .03, z), (x - .18, y - .13, z)], .015, 6); box(n, 'dark', .02, .05, .012, x + .20, y + .06, z)
f = fit('gunShield', .42, 1.76, 0); cyl(f, 'steel', .025, .30, 0, .14, 0, 'y', 12); lathe(f, 'cast', [(.09, 0), (.085, .02), (.04, .05), (.03, .06)], 0, 0, 0, 'y', 18); mg(f, .02, .33, 0)
for s in (-1, 1): slab(f, 'paint', [(.22, .06, s * .04), (.08, .08, s * .42), (-.04, .44, s * .36), (.10, .46, s * .04)], .009, .001, (-1, .3, 0)); tube(f, 'dark', [(0, .10, 0), (.10, .20, s * .20)], .012, 6); [bolt(f, x, y, s * z, 'x') for x, y, z in ((.165, .14, .10), (.13, .15, .32))]
box(f, 'dark', .20, .17, .10, -.02, .24, .10, b=.006); tube(f, 'brass', [(-.02, .33, .10), (-.0, .37, .06), (.02, .36, .02)], .014, 6)
f = fit('rearGun', -2.50, 1.73, .30); cyl(f, 'steel', .022, .22, 0, .10, 0, 'y', 12); g_ = On(f, T(0, 0, 0, 0, pi - .25, 0)); mg(g_, .02, .25, 0)
for s, side in ((-1, 'Left'), (1, 'Right')):
    f = fit('headlamp' + side, 2.28, 1.045, s * .80); cyl(f, 'paint', .016, .08, 0, .03, 0, 'y', 10); lathe(f, 'dark' if s < 0 else 'paint', [(0, -.09), (.045, -.075), (.08, -.02), (.086, .045), (.078, .055), (0, .055)], 0, .135, 0, 'x', 22); box(f, 'black', .006, .020, .10, .055, .14, 0)
    f = fit('jerrycan' + side, -2.42, 1.0, s * .955); [(box(f, 'paint', .165, .40, .15, d, .32, 0, b=.03, seg=2), [tube(f, 'paint', [(d - .05, .52, z), (d - .05, .56, z), (d + .05, .56, z), (d + .05, .52, z)], .008, 5) for z in (-.03, .03)]) for d in (-.09, .09)]; box(f, 'dark', .38, .03, .17, 0, .115, 0); box(f, 'canvas', .37, .025, .158, 0, .34, 0)
f = fit('tarpaulin', -1.45, 1.76, .72); lathe(f, 'canvas', [(0, -.72), (.09, -.71), (.10, -.4), (.092, 0), (.10, .4), (.09, .71), (0, .72)], 0, .06, 0, 'x', 16); [ring(f, 'canvas', .101, .008, d, .06, 0, 'x', 16, 5) for d in (-.45, 0, .45)]
f = fit('shovel', 1.90, 1.045, 1.0); tube(f, 'wood', [(-.45, .03, 0), (.18, .03, 0)], .015, 8); plate(f, 'steel', [(.16, -.08), (.34, -.08), (.40, 0), (.34, .08), (.16, .08)], .006, xf=T(0, .035, 0, pi / 2), b=0); [box(f, 'paint', .025, .04, .04, d, .02, 0) for d in (-.3, .1)]
f = fit('pickaxe', 1.90, 1.045, -1.0); tube(f, 'wood', [(-.42, .03, 0), (.36, .03, 0)], .015, 8); tube(f, 'steel', curve([(.24, .035, .22), (.33, .04, 0), (.26, .035, -.05)]), .014, 6)
f = fit('spareLinks', -1.45, 1.76, -.76); [(box(f, 'track', .115, .030, .20, -.42 + i * .14, .02, 0, b=.005), box(f, 'rubber', .07, .02, .16, -.42 + i * .14, .042, 0, b=.004)) for i in range(7)]

# ================================================================== running gear; local +z is the outside
FW = Node('frontWheel', (0, 0, 0), 1.0); w = .20
lathe(FW, 'rubber', [(.26, -.07), (.30, -.092), (.375, -.10), (.425, -.092), (.445, -.068), (.45, 0), (.445, .068), (.425, .092), (.375, .10), (.30, .092), (.26, .07)], 0, 0, 0, 'z', 36)
for i in range(28):
    a = tau * i / 28
    for s in (-1, 1): e = a + s * .056; box(FW, 'rubber', .022, .055, .075, cos(e) * .452, sin(e) * .452, s * .052, s * .35, 0, e)
lathe(FW, 'paint', [(.255, -.05), (.27, .078), (.257, .085), (.24, .05), (.19, .03), (.12, .045), (.10, .05), (.09, .075), (.05, .085), (0, .085)], 0, 0, 0, 'z', 30); [cyl(FW, 'black', .026, .004, cos(tau * (i + .5) / 6) * .185, sin(tau * (i + .5) / 6) * .185, .034, 'z', 12, 0) for i in range(6)]; [bolt(FW, cos(tau * i / 6) * .125, sin(tau * i / 6) * .125, .045, 'z', .013, .013) for i in range(6)]; lathe(FW, 'dark', [(.22, -.08), (.22, -.01), (0, -.01)], 0, 0, 0, 'z', 24)
def disc(n, z, face, near=True):
    """A dished road wheel disc with its rubber tyre."""
    o = On(n, T(0, 0, z, 0, 0 if face > 0 else pi, 0)); sg = 28 if near else 20
    lathe(o, 'rubber', [(.275, -.024), (.32, -.026), (WR, -.018), (WR, .018), (.32, .026), (.275, .024)], 0, 0, 0, 'z', sg); lathe(o, 'paint', [(.277, .026), (.268, .028), (.25, .010), (.19, .004), (.12, -.012), (.10, .008), (.09, .010)], 0, 0, 0, 'z', sg); lathe(o, 'paint', [(.09, -.012), (.25, -.006), (.277, -.026)], 0, 0, 0, 'z', 20)
    if near: [cyl(o, 'black', .020, .004, cos(tau * i / 8) * .21, sin(tau * i / 8) * .21, .007, 'z', 10, 0) for i in range(8)]
def hub(n, z): lathe(n, 'cast', [(.10, z), (.095, z + .025), (.065, z + .032), (.055, z + .06), (0, z + .064)], 0, 0, 0, 'z', 22); [bolt(n, cos(tau * i / 6) * .08, sin(tau * i / 6) * .08, z + .026, 'z', .009, .009) for i in range(6)]
WH = Node('roadWheel', (0, 0, 0), 1.0); disc(WH, .105, 1); disc(WH, -.105, -1, False); hub(WH, .105); lathe(WH, 'cast', [(.06, -.10), (.06, .10)], 0, 0, 0, 'z', 14)
WI = Node('roadWheelInner', (0, 0, 0), .8); disc(WI, .042, 1); disc(WI, -.042, -1, False); hub(WI, .042)
SK = Node('sprocket', (0, 0, 0), .95); lathe(SK, 'cast', [(.26, -.10), (.30, -.10), (.315, -.09), (.315, .09), (.30, .10), (.26, .10)], 0, 0, 0, 'z', 32)
for i in range(12): a = tau * i / 12; cyl(SK, 'steel', .026, .21, cos(a) * .318, sin(a) * .318, 0, 'z', 10); box(SK, 'rubber', .024, .10, .19, cos(a + tau / 24) * .322, sin(a + tau / 24) * .322, 0, 0, 0, a + tau / 24)
lathe(SK, 'paint', [(.27, .085), (.255, .06), (.16, .05), (.13, .075), (.10, .095), (.05, .11), (0, .11)], 0, 0, 0, 'z', 30); [cyl(SK, 'black', .030, .004, cos(tau * i / 8) * .205, sin(tau * i / 8) * .205, .056, 'z', 12, 0) for i in range(8)]; [bolt(SK, cos(tau * i / 8) * .115, sin(tau * i / 8) * .115, .084, 'z', .010, .010) for i in range(8)]; lathe(SK, 'dark', [(.26, -.08), (0, -.08)], 0, 0, 0, 'z', 24)
ID = Node('idler', (0, 0, 0), .95)
for z in (-.07, .07): lathe(ID, 'steel', [(.23, z - .022), (.268, z - .02), (.275, z), (.268, z + .02), (.23, z + .022), (.222, z), (.23, z - .022)], 0, 0, 0, 'z', 30)
lathe(ID, 'paint', [(.23, .08), (.22, .05), (.12, .045), (.08, .07), (.05, .10), (0, .102)], 0, 0, 0, 'z', 28); [cyl(ID, 'black', .032, .004, cos(tau * i / 6) * .165, sin(tau * i / 6) * .165, .050, 'z', 12, 0) for i in range(6)]; lathe(ID, 'dark', [(.23, -.06), (0, -.055)], 0, 0, 0, 'z', 22)
LK = Node('link', (0, 0, 0), 1.1)        # x along the track, z across, +y inward: pitch 0.14, a cast link with a rubber pad outside and a guide horn inside
box(LK, 'track', .105, .022, .28, 0, -.008, 0, b=.005); box(LK, 'track', .05, .034, .22, .058, -.006, 0, b=.006); box(LK, 'rubber', .085, .016, .20, -.004, -.026, 0, b=.005); [box(LK, 'track', .10, .012, .02, 0, -.022, z) for z in (-.12, .12)]; plate(LK, 'track', [(-.03, 0), (.03, 0), (.010, .062), (-.010, .062)], .018, xf=T(0, 0, -.009), b=0)

NODES = [H] + FITS + [FW, WH, WI, SK, ID, LK]
make(NODES)
for k, n in enumerate((FW, WH, WI, SK, ID, LK)): far(n.name, k)
if '--preview' in A:
    def inst(name, x, y, z):
        o = bpy.data.objects.new(name, objs[name].data); o.location = G(x, y, z); o.rotation_euler = (0, 0, 0 if z > 0 else pi); SC.collection.objects.link(o)
    for s in (-1, 1):
        inst('frontWheel', FA, FR, s * .90); inst('sprocket', *SP, s * ZT); inst('idler', *IDL, s * ZT)
        for i, x in enumerate(WX): inst('roadWheelInner' if i % 2 else 'roadWheel', x, WY, s * ZT)
finish(NODES, (('front', (5.0, 2.2, -3.4), (.3, .95, 0), 46), ('side', (.0, 1.4, -7.2), (0, 1.0, 0), 46), ('rear', (-5.0, 2.8, 3.2), (-.4, .95, 0), 46), ('top', (-2.6, 4.0, -2.4), (-.5, 1.1, 0), 46), ('nose', (4.4, 1.7, 1.4), (1.9, 1.05, 0), 42), ('gear', (-.8, .8, -3.4), (-.8, .65, 0), 48)))
