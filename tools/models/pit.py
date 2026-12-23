"""Builds what stands round the gun, in Blender, and bakes it: three sandbags and two ammunition boxes (one shut, one open on its rounds).

  python tools/models/pit.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

True metres. A bag lies along x with its middle at the origin (range/props.js sets it on the ground); a box stands on y = 0 with its length along x
and its front at +z. The rounds are the size of the ones the game fires and ejects (0.47 m in all), and the box is sized to them. The bags are
the wartime pattern in outline (sewn along one side and one end, tied at the other); the box's fittings and stencils are from general knowledge.
"""
from kit import *
from mathutils import noise as nz3
PAINT.update(base=(0.088, 0.092, 0.040), camo=(0.088, 0.092, 0.040), fade=(0.17, 0.16, 0.085), dust=(0.42, 0.31, 0.175), low=0.16)

# ================================================================== sandbags
def bag(name, L, H, W, seed, bend=0.0, sag=0.0, full=1.0, NU=18, NV=14):
    """A filled bag: a flattened pillow, folds drawn in towards the tied neck at +x, a flat sewn end at -x and a seam along one side."""
    n = Node(name, (0, 0, 0), 1.0); bm = bmesh.new(); rings = []; off = Vector((seed * 7.3, seed * 3.1, 0))
    for i in range(NU + 1):
        t = i / NU; u = -1 + 2 * (0.5 - 0.5 * cos(pi * t)) * 1.0; e = abs(u)                       # closer rings at the ends, where it curves most
        k = (1 - e ** (3.4 if u < 0 else 2.7)) ** 0.5 if e < 1 else 0.0
        hh = max(H / 2 * k, 0.010 if u < 0 else 0.020); ww = max(W / 2 * (1 - e ** (7 if u < 0 else 3.0)) ** 0.5 if e < 1 else 0.0, W * 0.40 if u < 0 else 0.022)
        ring = []
        for j in range(NV):
            a = tau * j / NV; c, s = cos(a), sin(a); p = 2 / 2.5; z = ww * abs(c) ** p * (1 if c >= 0 else -1); y = hh * abs(s) ** p * (1 if s >= 0 else -1)
            x = u * L / 2; q = Vector((x, y, z)) + off
            lump = 1 + full * (0.085 * nz3.noise(q * 7) + 0.045 * nz3.noise(q * 17)); y *= lump; z *= 1 + (lump - 1) * 0.6
            near = max(0.0, (u - 0.35) / 0.65); y += near * (1 - near * 0.6) * 0.010 * sin(a * 7 + seed) ; z += near * (1 - near * 0.6) * 0.008 * cos(a * 7 + seed)   # gathers running into the neck
            if y < 0: y = max(y, -H / 2 * 0.90)                                                         # it lies flat on what is under it
            y -= sag * (e ** 2) * 0.5; z += bend * (u * u - 0.35)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(NV): bm.faces.new((a[j], a[(j + 1) % NV], b[(j + 1) % NV], b[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    n.add(bm, 'sack')
    ye, ze = -sag * 0.5, bend * 0.65; xe = L / 2
    # the tied neck: twine, then the loose mouth of the bag fanned out behind it
    [ring_(n, xe + 0.004 + d, ye, ze, 0.024) for d in (0.002,)]
    R = [(0.022, 0.000), (0.025, 0.012), (0.036, 0.030), (0.050, 0.052)]; bm = bmesh.new(); fan = []
    for i, (r, d) in enumerate(R): fan.append([bm.verts.new((xe + d, ye + r * (0.55 if i > 1 else 0.85) * sin(tau * j / 10) * (1 + 0.22 * (j % 2) * (i > 0)) - 0.10 * d, ze + r * 1.15 * cos(tau * j / 10) * (1 + 0.22 * (j % 2) * (i > 0)))) for j in range(10)])
    for a, b in zip(fan, fan[1:]):
        for j in range(10): bm.faces.new((a[j], a[(j + 1) % 10], b[(j + 1) % 10], b[j]))
    c = bm.verts.new((xe + 0.030, ye, ze))
    for j in range(10): bm.faces.new((fan[-1][j], fan[-1][(j + 1) % 10], c))
    n.add(bm, 'sack')
    # the sewn end: a flat hem standing out from the body, with its stitches
    zc = bend * 0.65; w = W * 0.40
    box(n, 'sack', 0.030, 0.012, 2 * w, -L / 2 - 0.010, ye, zc, 0, 0, 0.10, b=.003); 
    [box(n, 'canvas', .012, .0035, .004, -L / 2 - .009, ye + .0075, zc - w + .018 + (2 * w - .036) * i / 8, 0, .6, 0, b=0) for i in range(9)]
    return n
def ring_(n, x, y, z, r): ring(n, 'canvas', r, .0045, x, y, z, 'x', 10, 4)
BAGS = [bag('bag0', .47, .200, .30, 1, .010, .012), bag('bag1', .50, .170, .33, 2, -.028, .030, 1.35), bag('bag2', .43, .215, .27, 3, .006, .004, .8)]

# ================================================================== ammunition boxes
BL, BW, BH, TH = .60, .42, .285, .020
def sides(n, inside):
    """Four walls of two boards each, the ends cleated, strapped and with rope handles."""
    h = (BH - .003) / 2
    for s in (-1, 1):
        for k in (0, 1):
            y = h / 2 + k * (h + .003)
            box(n, 'crate', BL, h, TH, 0, y, s * (BW - TH) / 2, b=.003); box(n, 'crate', TH, h, BW - 2 * TH, s * (BL - TH) / 2 - s * .001, y, 0, b=.003)
        for z in (-1, 1): box(n, 'crate', .018, BH - .02, .050, s * (BL / 2 + .008), BH / 2, z * (BW / 2 - .035), b=.003)
        box(n, 'crate', .020, .030, BW - .13, s * (BL / 2 + .009), .205, 0, b=.004)                              # the rail the rope runs under
        for z in (-1, 1): cyl(n, 'black', .010, .004, s * (BL / 2 + .0005), .170, z * .075, 'x', 8)
        tube(n, 'canvas', curve([(s * (BL / 2 + .002), .170, -.075), (s * (BL / 2 + .026), .155, -.068), (s * (BL / 2 + .034), .118, -.030), (s * (BL / 2 + .034), .112, .010), (s * (BL / 2 + .030), .130, .055), (s * (BL / 2 + .002), .170, .075)], 4), .0085, 6, rad=lambda i: 1 + .10 * (i % 2))
        for x in (-.20, .20):                                                                                   # steel straps round the body
            box(n, 'dark', .026, BH, .0022, x, BH / 2, s * (BW / 2 + .001), b=0); [stud(n, x, y, s * (BW / 2 + .002), 'z' if s > 0 else '-z', .0055, 'steel') for y in (.03, .125, .16, .255)]
        for x in (-1, 1):                                                                                       # corner angles
            for y in (.035, BH - .035): box(n, 'dark', .045, .040, .0020, x * (BL / 2 - .0225), y, s * (BW / 2 + .001), b=0); stud(n, x * (BL / 2 - .028), y, s * (BW / 2 + .002), 'z' if s > 0 else '-z', .0045, 'steel')
    box(n, 'crate', BL - 2 * TH, .014, BW - 2 * TH, 0, .010, 0, b=0)
    [box(n, 'crate', .045, .016, BW - .02, x, -.006 + .008, 0, b=.003) for x in (-.21, .21)]
    f = BW / 2 + .0008; text(n, '6 PR 7 CWT', .052, 0, .206, f, 0, 0, 0, 'white', .0003); text(n, '10 RDS  A.P. SHOT', .032, 0, .100, f, 0, 0, 0, 'white', .0003); text(n, 'LOT 2417   8-42', .021, .0, .058, f, 0, 0, 0, 'white', .0003)
    text(n, '6 PR 7 CWT', .045, 0, .206, -f, 0, pi, 0, 'white', .0003)
    for x in (-.115, .115): box(n, 'steel', .034, .050, .004, x, BH - .035, BW / 2 + .003, b=.0012); tube(n, 'steel', [(x - .010, BH - .040, BW / 2 + .004), (x - .010, BH - .040, BW / 2 + .016), (x + .010, BH - .040, BW / 2 + .016), (x + .010, BH - .040, BW / 2 + .004)], .003, 5)
def lid_(n, xf, hasp=True):
    """The lid: three boards on two battens, its strap hinges at the back edge (local z = 0) and lying towards +z."""
    o = On(n, xf); w = (BW + .012) / 3
    for i in range(3): box(o, 'crate', BL + .012, .018, w - .003, 0, .009, w * (i + .5), b=.003)
    [box(o, 'crate', .050, .016, BW - .05, x, .026, BW / 2, b=.004) for x in (-.13, .13)]
    for x in (-.20, .20): box(o, 'dark', .026, .0022, .20, x, .0192, .10, b=0); [stud(o, x, .020, z, 'y', .0055, 'steel') for z in (.04, .11, .18)]; cyl(o, 'steel', .006, .05, x, .004, -.004, 'x', 8)
    if hasp: [box(o, 'steel', .026, .0025, .05, x, .0195, BW - .010, b=0) for x in (-.115, .115)]
    text(o, 'EXPLOSIVE', .042, 0, .0183, .155 + .055, -pi / 2, 0, 0, 'white', .0003)
def round_(n, x, y, z, s=1):
    """One round lying along x, nose towards s."""
    ax = 'x' if s > 0 else '-x'; o = x - s * .235
    lathe(n, 'brass', [(0, 0), (.030, 0), (.0335, .0012), (.0335, .0050), (.0295, .0065), (.0305, .010), (.0300, .215), (.0288, .238), (.0282, .300), (0, .300)], o, y, z, ax, 18)
    lathe(n, 'black', [(.0275, .298), (.0275, .372)], o, y, z, ax, 18); lathe(n, 'white', [(.0277, .372), (.0265, .392), (.0245, .408)], o, y, z, ax, 18); lathe(n, 'red', [(.0246, .408), (.0212, .426)], o, y, z, ax, 18); lathe(n, 'white', [(.0211, .426), (.0150, .447), (.0075, .461), (0, .466)], o, y, z, ax, 18)
C = Node('crate', (0, 0, 0), 1.15); sides(C, False); lid_(C, T(0, BH, -BW / 2 - .006))
[box(C, 'steel', .026, .055, .0025, x, BH - .012, BW / 2 + .0075, b=0) for x in (-.115, .115)]
O = Node('crateOpen', (0, 0, 0), 1.15); sides(O, True); lid_(O, T(0, BH - .004, -BW / 2 - .010, -1.95))
for z in (-1, 1): tube(O, 'canvas', curve([(z * .24, BH - .03, -BW / 2 + .02), (z * .245, BH + .05, -BW / 2 + .03), (z * .24, BH + .15, -BW / 2 - .05)], 4), .003, 4)   # the cord that holds the lid
for x in (-.14, .12):   # notched racks between the layers
    for y in (.108, .205): box(O, 'wood', .022, .030, BW - 2 * TH, x, y - .036, 0, b=.002)
for y, gap in ((.118, None), (.215, 3)): [round_(O, (.012 if i % 2 else -.012), y, (i - 2) * .0735, 1 if (i % 2 == 0) else -1) for i in range(5) if i != gap]
box(O, 'canvas', .10, .008, .07, .20, .158, .0735, .1, .5, .05, b=.002)   # packing left where a round has been taken

NODES = BAGS + [C, O]
make(NODES); [far(n.name, k) for k, n in enumerate(NODES)] if '--preview' not in A else None
if '--preview' in A:
    for k, n in enumerate(NODES): objs[n.name].location = G((k - 1) * .62 if k < 3 else (k - 3.5) * 1.05, .10 if k < 3 else 0, .55 if k < 3 else -.35)
finish(NODES, (('all', (.9, 1.15, 2.6), (0, .15, .0), 42), ('open', (.95, .95, .75), (.5, .2, -.35), 42), ('bags', (.15, .62, 1.75), (0, .08, .55), 46)))
