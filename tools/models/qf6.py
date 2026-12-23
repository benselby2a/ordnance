"""Builds the 6-pounder in Blender and bakes its paint, wear and shading into textures.

  python tools/models/qf6.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Everything is authored in the game's frame (x right, y up, z back; metres), in the local frame of the rig node it hangs from (gun/qf6pdr.js);
G() turns that into Blender's z-up frame. Shapes follow the wartime drawings and museum photographs of the Mk II on the Mk I carriage: a fixed
front plate with one tall wing, a wavy-topped folded shield that traverses with the gun, a jacketed barrel over one recoil cylinder.
"""
import bpy, bmesh, sys, math, random, os
from math import sin, cos, pi, tau, hypot, atan2
from mathutils import Vector, Matrix, Euler

A = sys.argv[1:]; OUT = os.path.abspath(A[0]); os.makedirs(OUT, exist_ok=True)
opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
SIZE, SAMPLES = opt('--size', 2048), opt('--samples', 16)
random.seed(6)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

# the rig (must match gun/qf6pdr.js and data/guns/qf6pdr.js)
H, WR, TRACK, AXZ, BB, RW = 0.9, 0.4, 57.7 * 0.0254, 0.1, 0.45, 0.2
LB = 43 * 0.057; MZ = BB - LB          # barrel length; muzzle z in the recoiling frame
G = lambda x, y, z: Vector((x, -z, y))
MATS = ['paint', 'cast', 'steel', 'dark', 'rubber', 'brass', 'white', 'black']
M = {}

# ------------------------------------------------------------------ mesh helpers: each appends to a node's bmesh
class Node:
    def __init__(s, name, at=(0, 0, 0), dens=1.0): s.name, s.at, s.dens, s.bm = name, at, dens, bmesh.new()
    def add(s, bm2, mat, xf=None):
        """Merge a bmesh (in game coordinates) into this node."""
        if xf is not None: bmesh.ops.transform(bm2, matrix=xf, verts=bm2.verts)
        for f in bm2.faces: f.material_index = MATS.index(mat); f.smooth = True
        me = bpy.data.meshes.new('t'); bm2.to_mesh(me); bm2.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)

def T(x=0, y=0, z=0, rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
AX = {'y': (0, 0, 0), 'x': (0, 0, -pi / 2), 'z': (pi / 2, 0, 0), '-y': (pi, 0, 0), '-x': (0, 0, pi / 2), '-z': (-pi / 2, 0, 0)}   # turns the +y axis onto the named one

def box(n, m, w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=0.004, seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    b = min(b, min(w, h, d) * 0.3)
    if b > 0.0004: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=0.6, affect='EDGES')
    n.add(bm, m, T(x, y, z, rx, ry, rz))

def lathe(n, m, prof, x=0, y=0, z=0, ax='y', seg=32, arc=tau, rot=0):
    """Turn a profile [(radius, height)...] about an axis. Radius 0 closes the end."""
    bm = bmesh.new(); rings = []; full = arc > tau - 1e-6; cnt = seg if full else seg + 1
    for r, h in prof: rings.append([bm.verts.new((0, h, 0))] if r < 1e-6 else [bm.verts.new((r * cos(rot + arc * i / seg), h, r * sin(rot + arc * i / seg))) for i in range(cnt)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % cnt
            q = [a[i % len(a)], b[i % len(b)], b[j % len(b)], a[j % len(a)]]; q = [v for k, v in enumerate(q) if v not in q[:k]]
            if len(q) > 2: bm.faces.new(q)
    n.add(bm, m, T(x, y, z, *AX[ax]))

def cyl(n, m, r, h, x=0, y=0, z=0, ax='y', seg=16, b=0.0025, r2=None):
    """A solid cylinder centred at (x, y, z) with chamfered rims."""
    r2 = r if r2 is None else r2; b = min(b, r * 0.35, r2 * 0.35, h * 0.3)
    lathe(n, m, [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)], x, y, z, ax, seg)

def tube(n, m, pts, r, seg=10, caps=True, rad=None):
    """A round bar along a path of points; rad(i) scales it."""
    P = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []; up = None
    for i, p in enumerate(P):
        t = ((P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])).normalized()
        if up is None: up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized(); s = t.cross(up); k = r * (rad(i) if rad else 1)
        rings.append([bm.verts.new(p + (up * cos(tau * j / seg) + s * sin(tau * j / seg)) * k) for j in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    if caps: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    n.add(bm, m)

def curve(pts, k=6):
    """A smooth path through the points (Catmull-Rom)."""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k): t = j / k; out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]

def ring(n, m, R, r, x=0, y=0, z=0, ax='y', seg=32, rs=8, arc=tau, rot=0):
    lathe(n, m, [(R + r * cos(tau * i / rs), r * sin(tau * i / rs)) for i in range(rs + 1)], x, y, z, ax, seg, arc, rot)

def plate(n, m, outline, th, holes=(), xf=None, cuts=(), bend=None, b=0.0015):
    """A flat plate: 2D outline (x, y) with holes, `cuts` [(px, py, nx, ny)] add bend lines, `bend(x, y)` gives z; th thick (towards +z)."""
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for loop in [outline, *holes]:
        sp = cu.splines.new('POLY'); sp.points.add(len(loop) - 1); sp.use_cyclic_u = True
        for q, (px, py) in zip(sp.points, loop): q.co = (px, py, 0, 1)
    ob = bpy.data.objects.new('p', cu); SC.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for px, py, nx, ny in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(px, py, 0), plane_no=(nx, ny, 0), dist=1e-6)
    for f in bm.faces:
        if f.normal.z > 0: f.normal_flip()
    if bend:
        for v in bm.verts: v.co.z = bend(v.co.x, v.co.y)
    top = bmesh.ops.duplicate(bm, geom=bm.faces[:]); bottom = [e for e in bm.edges if len(e.link_faces) == 1]
    mp = top['vert_map']; f2 = [g for g in top['geom'] if isinstance(g, bmesh.types.BMFace)]
    for g in top['geom']:
        if isinstance(g, bmesh.types.BMVert): g.co.z += th
    for f in f2: f.normal_flip()
    seen = set()
    for e in bottom:
        a, c = e.verts
        if a not in mp or c not in mp: continue
        k = frozenset((a.index, c.index, id(e)));
        try: bm.faces.new((a, c, mp[c], mp[a]))
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if b:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.2]
        bmesh.ops.bevel(bm, geom=ed, offset=min(b, th * 0.35), segments=1, affect='EDGES', clamp_overlap=True)
    n.add(bm, m, xf)

def bolt(n, x, y, z, ax='z', r=0.009, h=0.007, m='steel', washer=True, rot=None):
    a = T(x, y, z, *AX[ax]); bm = bmesh.new(); ro = random.random() * 1.0 if rot is None else rot
    if washer: lathe(n, m, [(r * 1.45, 0), (r * 1.45, 0.0012), (r * 1.0, 0.0018)], x, y, z, ax, 12)
    lo = [bm.verts.new((r * cos(ro + tau * i / 6), 0, r * sin(ro + tau * i / 6))) for i in range(6)]; hi = [bm.verts.new((v.co.x, h * 0.78, v.co.z)) for v in lo]; tp = [bm.verts.new((v.co.x * 0.84, h, v.co.z * 0.84)) for v in lo]
    for p, q in ((lo, hi), (hi, tp)):
        for i in range(6): bm.faces.new((p[i], q[i], q[(i + 1) % 6], p[(i + 1) % 6]))
    bm.faces.new(tp[::-1]); n.add(bm, m, a)

def rivet(n, x, y, z, ax='z', r=0.009, m='paint'):
    lathe(n, m, [(r * cos(t), r * 0.62 * sin(t)) for t in (0, 0.5, 1.0)] + [(0, r * 0.62)], x, y, z, ax, 10)

def weld(n, pts, r=0.004, m='paint'):
    """A weld bead: a rippled bar along a line."""
    P = [Vector(p) for p in pts]; out = []
    for a, b in zip(P, P[1:]):
        k = max(1, int((b - a).length / 0.012)); out += [a.lerp(b, i / k) for i in range(k)]
    out.append(P[-1]); tube(n, m, out, r, 6, True, lambda i: 1.0 + 0.22 * (i % 2) + 0.12 * random.random())

def text(n, s, size, x, y, z, rx, ry, rz, m='steel', d=0.0006):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 2; cu.extrude = d
    ob = bpy.data.objects.new('t', cu); SC.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.objects.remove(ob); n.add(bm, m, T(x, y, z, rx, ry, rz))

def rrect(x0, y0, x1, y1, r, k=4):
    out = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)): out += [(cx + r * cos(math.radians(a + 90 * i / k)), cy + r * sin(math.radians(a + 90 * i / k))) for i in range(k + 1)]
    return out
circle = lambda cx, cy, r, k=24: [(cx + r * cos(tau * i / k), cy + r * sin(tau * i / k)) for i in range(k)]

# ================================================================== wheel (one mesh, used on both sides; +x is the outside)
W = Node('wheel', (TRACK / 2, WR, AXZ), 1.0)
half = [(0.205, 0.062), (0.212, 0.075), (0.235, 0.09), (0.27, 0.1), (0.31, 0.1), (0.345, 0.093), (0.372, 0.078), (0.383, 0.055), (0.386, 0.02)]
lathe(W, 'rubber', half + [(r, -h) for r, h in half[::-1]], ax='x', seg=64)
for side in (-1, 1):          # bar tread: each lug runs from the crown over the shoulder and a little way down the wall
    N = 24
    for i in range(N):
        a0 = (i + (0.5 if side > 0 else 0)) / N * tau; bm = bmesh.new(); sl = []
        for r0, r1, x, w, tw in ((0.38, 0.4, 0.004, 0.030, 0.0), (0.38, 0.4, 0.045, 0.031, 0.05), (0.368, 0.3945, 0.078, 0.034, 0.09), (0.338, 0.358, 0.0985, 0.033, 0.1), (0.312, 0.318, 0.1025, 0.026, 0.1)):
            da = w / 0.4 / 2; sl.append([bm.verts.new((side * (x if r == r0 else x + (0.0045 if x > 0.07 else 0)), r * cos(a0 + tw * side + k * da), r * sin(a0 + tw * side + k * da))) for r, k in ((r0, -1.15), (r1, -0.85), (r1, 0.85), (r0, 1.15))])
        for p, q in zip(sl, sl[1:]):
            for k in range(3): bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
        bm.faces.new(sl[0]); bm.faces.new(sl[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); W.add(bm, 'rubber')
for h in (0.1012, -0.1012): ring(W, 'rubber', 0.283, 0.003, h, 0, 0, 'x', 64, 6)
# the pressed-steel wheel: rim lips, dished disc, two-piece rim bolts, hub
lathe(W, 'paint', [(0.2, -0.086), (0.222, -0.092), (0.224, -0.086), (0.206, -0.078), (0.196, -0.05), (0.19, 0.03), (0.206, 0.078), (0.224, 0.086), (0.222, 0.092), (0.2, 0.086), (0.186, 0.05), (0.178, 0.022), (0.165, 0.012), (0.14, 0.03), (0.118, 0.046), (0.09, 0.05), (0.0, 0.05)], ax='x', seg=48)
lathe(W, 'paint', [(0.19, -0.05), (0.17, -0.02), (0.13, -0.006), (0, -0.006)][::-1], ax='x', seg=48)
for i in range(16): a = tau * i / 16; bolt(W, 0.0125, cos(a) * 0.1655, sin(a) * 0.1655, 'x', 0.0075, 0.009, 'cast')
for i in range(8): a = tau * i / 8 + 0.2; bolt(W, 0.049, cos(a) * 0.098, sin(a) * 0.098, 'x', 0.0125, 0.017, 'steel')
lathe(W, 'cast', [(0.074, 0.048), (0.072, 0.06), (0.062, 0.066), (0.06, 0.1), (0.055, 0.108), (0.03, 0.112), (0, 0.113)], ax='x', seg=32)
for i in range(6): a = tau * i / 6; bolt(W, 0.1105, cos(a) * 0.043, sin(a) * 0.043, 'x', 0.005, 0.005, 'steel', False)
cyl(W, 'brass', 0.006, 0.014, 0.117, 0, 0, 'x', 8)
tube(W, 'brass', [(0.02, 0.183, 0.0), (0.05, 0.188, 0), (0.075, 0.18, 0)], 0.004, 6)
cyl(W, 'cast', 0.125, 0.07, -0.05, 0, 0, 'x', 40, 0.006); ring(W, 'cast', 0.126, 0.005, -0.02, 0, 0, 'x', 40, 6); ring(W, 'cast', 0.12, 0.006, -0.084, 0, 0, 'x', 40, 6)   # brake drum

# ================================================================== lower carriage: axle, body, pivot drum, front plate
L = Node('lower', (0, 0, 0), 0.95)
cyl(L, 'cast', 0.042, TRACK - 0.18, 0, WR, AXZ, 'x', 24)
box(L, 'paint', 0.62, 0.17, 0.3, 0, 0.385, 0.06, b=0.012, seg=2)                                             # the body the trails hinge on
for s in (-1, 1):
    cyl(L, 'cast', 0.066, 0.035, s * 0.33, WR, AXZ, 'x', 24); cyl(L, 'cast', 0.058, 0.03, s * 0.56, WR, AXZ, 'x', 24)
    for i in range(6): a = tau * i / 6; bolt(L, s * 0.3475, WR + cos(a) * 0.052, AXZ + sin(a) * 0.052, 'x' if s > 0 else '-x', 0.007, 0.006)
    # trail hinge lugs and pin
    for dy in (-0.075, 0.075): box(L, 'cast', 0.12, 0.026, 0.14, s * 0.25, 0.4 + dy, 0.24, b=0.008, seg=2)
    cyl(L, 'steel', 0.02, 0.22, s * 0.25, 0.4, 0.265, 'y', 16); cyl(L, 'steel', 0.03, 0.014, s * 0.25, 0.512, 0.265, 'y', 6)
    weld(L, [(s * 0.19, 0.488, 0.212), (s * 0.31, 0.488, 0.212)]); weld(L, [(s * 0.312, 0.31, -0.09), (s * 0.312, 0.46, -0.09)])
    # brake lever on its quadrant
    tube(L, 'steel', curve([(s * 0.6, 0.42, 0.14), (s * 0.6, 0.62, 0.26), (s * 0.594, 0.73, 0.34)]), 0.009, 8); cyl(L, 'dark', 0.014, 0.1, s * 0.594, 0.755, 0.355, 'y', 10)
    box(L, 'steel', 0.008, 0.12, 0.12, s * 0.588, 0.45, 0.16, 0.4, b=0.003)
# the pivot drum: curved front showing through the plate, a race on top
lathe(L, 'cast', [(0, 0.3), (0.325, 0.3), (0.34, 0.31), (0.34, 0.532), (0.352, 0.54), (0.352, 0.556), (0.342, 0.564), (0.2, 0.568), (0, 0.568)], 0, 0, -0.1, 'y', 56)
for i in range(20): a = tau * i / 20; bolt(L, cos(a) * 0.325, 0.565, -0.1 + sin(a) * 0.325, 'y', 0.007, 0.006)
ring(L, 'cast', 0.341, 0.004, 0, 0.42, -0.1, 'y', 56, 6)
box(L, 'cast', 0.07, 0.05, 0.02, 0, 0.44, -0.445, b=0.006); ring(L, 'steel', 0.027, 0.007, 0, 0.425, -0.468, 'x', 20, 8)   # lifting eye on the front
FZ = -0.36
wing = lambda x, y=0: 0.62 * max(0, x - 0.631)          # the tall wing's outer panel is folded back
front = [(0.625, 0.262), (0.631, 0.68), (0.672, 0.742), (0.7, 0.756), (0.832, 0.756), (0.848, 0.772), (0.848, 1.236), (0.832, 1.252), (0.7, 1.27), (0.688, 1.264), (0.484, 0.946), (0.436, 0.62), (0.415, 0.572), (0.363, 0.552)]
front += [(-0.363, 0.552), (-0.41, 0.567), (-0.428, 0.6), (-0.462, 0.885), (-0.476, 0.9), (-0.612, 0.872), (-0.626, 0.86), (-0.626, 0.262)]
plate(L, 'paint', front, 0.006, xf=T(0, 0, FZ), cuts=[(0.631, 0, 1, 0)], bend=wing)
weld(L, [(0.631, 0.69, FZ - 0.001), (0.631, 1.17, FZ - 0.001)], 0.0035)
plate(L, 'paint', rrect(-0.626, 0.063, 0.626, 0.256, 0.012), 0.006, xf=T(0, 0, FZ, 0, 0, 0))                          # the apron flap, hinged along its top
for i in range(9): x = -0.56 + i * 0.14; cyl(L, 'steel', 0.009, 0.075, x, 0.259, FZ - 0.006, 'x', 10); box(L, 'paint', 0.06, 0.032, 0.004, x, 0.238, FZ - 0.003, b=0.0015); [bolt(L, x + d, 0.236, FZ - 0.005, '-z', 0.0055, 0.005) for d in (-0.018, 0.018)]
for x in (-0.28, 0.28): tube(L, 'steel', [(x - 0.045, 0.12, FZ - 0.002), (x - 0.045, 0.12, FZ - 0.022), (x + 0.045, 0.12, FZ - 0.022), (x + 0.045, 0.12, FZ - 0.002)], 0.006, 8)      # apron handles
# angle-iron frame round the drum opening, riveted
for s in (-1, 1):
    box(L, 'paint', 0.03, 0.27, 0.006, s * 0.345, 0.41, FZ - 0.004, b=0.0015); box(L, 'paint', 0.006, 0.27, 0.03, s * 0.332, 0.41, FZ - 0.016, b=0.0015)
    for i in range(6): rivet(L, s * 0.35, 0.3 + i * 0.045, FZ - 0.007, '-z', 0.0075)
    box(L, 'paint', 0.028, 0.34, 0.02, s * 0.605, 0.44, FZ + 0.016, b=0.003); [rivet(L, s * 0.605, 0.3 + i * 0.075, FZ, '-z', 0.008) for i in range(5)]
    box(L, 'cast', 0.045, 0.07, 0.04, s * 0.47, 0.31, FZ - 0.02, b=0.01, seg=2); [bolt(L, s * 0.47 + d, 0.33, FZ - 0.04, '-z', 0.006, 0.006) for d in (-0.012, 0.012)]            # towing brackets
    tube(L, 'steel', [(s * 0.55, 0.5, FZ + 0.008), (s * 0.46, 0.47, -0.05), (s * 0.31, 0.44, 0.02)], 0.011, 10)      # stays back to the body
box(L, 'paint', 0.72, 0.03, 0.006, 0, 0.556, FZ - 0.004, b=0.0015)
for i in range(7): rivet(L, 0.66 + 0.02 * (i % 2), 0.8 + i * 0.068, FZ + wing(0.67) , '-z', 0.0075)
# the gun's travelling clamp stowed across the tall wing
for d in (-0.016, 0.016): tube(L, 'paint', [(0.66 + d, 1.13, FZ - 0.014), (0.42 + d, 0.5, FZ - 0.018)], 0.009, 8)
box(L, 'steel', 0.07, 0.03, 0.03, 0.655, 1.12, FZ - 0.012, rz=0.4); box(L, 'steel', 0.07, 0.03, 0.03, 0.42, 0.49, FZ - 0.014, rz=0.4)

# ================================================================== trail (one mesh, mirrored for the other side); +x side, root frame
R = Node('trail', (0, 0, 0), 0.9)
def beam(n, m, secs):
    """A box beam through cross-sections (centre, half width, half height); the width direction is level."""
    bm = bmesh.new(); rs = []; ch = 0.008
    for i, (c, hw, hh) in enumerate(secs):
        d = (Vector(secs[min(i + 1, len(secs) - 1)][0]) - Vector(secs[max(i - 1, 0)][0])).normalized(); s = Vector((0, 1, 0)).cross(d).normalized(); u = d.cross(s)
        rs.append([bm.verts.new(Vector(c) + s * a + u * b) for a, b in ((hw, -hh + ch), (hw, hh - ch), (hw - ch, hh), (-hw + ch, hh), (-hw, hh - ch), (-hw, -hh + ch), (-hw + ch, -hh), (hw - ch, -hh))])
    for p, q in zip(rs, rs[1:]):
        for k in range(8): bm.faces.new((p[k], p[(k + 1) % 8], q[(k + 1) % 8], q[k]))
    bm.faces.new(rs[0][::-1]); bm.faces.new(rs[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); n.add(bm, m)
P0, P1, P2 = Vector((0.25, 0.4, 0.27)), Vector((0.55, 0.335, 1.19)), Vector((1.1, 0.13, 2.86)); at = lambda t: P0.lerp(P1, t / 0.35) if t < 0.35 else P1.lerp(P2, (t - 0.35) / 0.65)
beam(R, 'paint', [(P0, 0.05, 0.055), (at(0.05), 0.055, 0.07), (at(0.33), 0.055, 0.078), (at(0.37), 0.053, 0.072), (at(0.5), 0.05, 0.06), (P2, 0.042, 0.046)])
d2 = (P2 - P1).normalized(); yaw = atan2(d2.x, d2.z); pit = -math.asin(d2.y); d1 = (P1 - P0).normalized(); pit1 = -math.asin(d1.y); yaw1 = atan2(d1.x, d1.z)
side = Vector((cos(yaw), 0, -sin(yaw)))
cyl(R, 'cast', 0.05, 0.12, P0.x, P0.y, P0.z, 'y', 24)
for t, w in ((0.3, 0.124), (0.42, 0.118)): c = at(t); box(R, 'paint', w, 0.17 if t < 0.35 else 0.15, 0.05, c.x, c.y, c.z, pit, yaw, 0, b=0.004)   # wrapper plates where the leg is spliced
for t in (0.29, 0.31, 0.41, 0.43):
    c = at(t)
    for s in (-1, 1): [bolt(R, *(c + side * s * 0.0615 + Vector((0, dy, 0))), 'x' if s > 0 else '-x', 0.008, 0.007) for dy in (-0.045, 0.045)]
for s in (-1, 1): weld(R, [at(0.44 + 0.08 * i) + side * s * (0.0505 - 0.0012 * i) + Vector((0, 0.045 - 0.0018 * i, 0)) for i in range(8)], 0.0028)
c = at(0.56); box(R, 'steel', 0.03, 0.02, 0.12, c.x, c.y + 0.064, c.z, pit, yaw); cyl(R, 'steel', 0.015, 0.05, c.x, c.y + 0.085, c.z, 'y', 12)
for t in (0.6, 0.86):      # stowed handspike and its clips
    c = at(t) + side * 0.068; box(R, 'steel', 0.05, 0.05, 0.028, c.x, c.y + 0.01, c.z, pit, yaw)
tube(R, 'paint', [at(0.55) + side * 0.074 + Vector((0, 0.012, 0)), at(0.93) + side * 0.07 + Vector((0, 0.012, 0))], 0.017, 14)
for t in (0.72, 0.9): c = at(t); tube(R, 'steel', [c + side * -0.03 + Vector((0, 0.05, 0)), c + side * -0.03 + Vector((0, 0.1, 0.0)), c + side * -0.03 + d2 * 0.12 + Vector((0, 0.1, 0)), c + side * -0.03 + d2 * 0.12 + Vector((0, 0.05, 0))], 0.008, 8)   # lifting handles
# the spade: a wide blade dug in, its flat foot, gussets, and the towing eye
q = P2 + d2 * 0.02
box(R, 'cast', 0.13, 0.11, 0.1, q.x, q.y, q.z, 0, yaw, 0, b=0.01, seg=2)
box(R, 'paint', 0.34, 0.012, 0.19, q.x, q.y - 0.06, q.z + 0.02, 0, yaw, 0); box(R, 'paint', 0.34, 0.22, 0.012, *(q + d2 * 0.1 + Vector((0, -0.13, 0))), 0.18, yaw, 0)
box(R, 'steel', 0.34, 0.02, 0.018, *(q + d2 * 0.08 + Vector((0, -0.235, 0))), 0.18, yaw, 0)
for s in (-0.12, 0.12):
    c = q + side * s; plate(R, 'paint', [(-0.06, 0), (0.1, 0), (0.1, 0.07)], 0.009, xf=Matrix.Translation(c + Vector((0, -0.055, 0))) @ Euler((0, yaw - pi / 2, 0)).to_matrix().to_4x4())
weld(R, [q + side * -0.16 + d2 * 0.09 + Vector((0, -0.05, 0)), q + side * 0.16 + d2 * 0.09 + Vector((0, -0.05, 0))], 0.005)
box(R, 'cast', 0.05, 0.05, 0.1, *(q + d2 * 0.09 + Vector((0, 0.02, 0))), 0, yaw, 0, b=0.01, seg=2); e = q + d2 * 0.185; ring(R, 'steel', 0.04, 0.013, e.x, q.y + 0.02, e.z, 'y', 24, 10)
tube(R, 'steel', [q + side * 0.05 + Vector((0, 0.05, 0)), q + side * 0.05 + Vector((0, 0.13, 0.01)), q + side * -0.03 + Vector((0, 0.15, 0.01))], 0.009, 8); cyl(R, 'steel', 0.02, 0.03, *(q + side * 0.05 + Vector((0, 0.06, 0))), 'y', 12)

# ================================================================== top carriage: saddle and cheeks (traverses)
C = Node('top', (0, 0, 0), 1.1)
lathe(C, 'cast', [(0, 0.57), (0.27, 0.57), (0.275, 0.576), (0.275, 0.592), (0.262, 0.6), (0, 0.6)], 0, 0, -0.02, 'y', 48)
for i in range(12): a = tau * i / 12; bolt(C, cos(a) * 0.245, 0.6, -0.02 + sin(a) * 0.245, 'y', 0.008, 0.007)
cheek = [(-0.2, 0.598), (0.2, 0.598), (0.19, 0.68), (0.085, 0.86)] + [(0.078 * cos(t), H + 0.078 * sin(t)) for t in [(-0.4 + i * (pi + 0.8) / 12) for i in range(13)]] + [(-0.085, 0.86), (-0.19, 0.68)]
for s in (-1, 1):
    plate(C, 'cast', cheek, 0.02, [circle(0, H, 0.03), rrect(-0.055, 0.66, 0.055, 0.76, 0.02)], T(s * 0.215 - (0.01), 0, 0, 0, pi / 2, 0) if True else None, b=0.003)
    lathe(C, 'cast', [(0.03, 0), (0.054, 0), (0.054, 0.02), (0.048, 0.026), (0.03, 0.026)], s * 0.224, H, 0, 'x' if s > 0 else '-x', 28)
    for i in range(6): a = tau * i / 6 + 0.3; bolt(C, s * 0.248, H + cos(a) * 0.041, sin(a) * 0.041, 'x' if s > 0 else '-x', 0.0055, 0.005, 'steel', False)
    for z in (-0.15, -0.05, 0.05, 0.15): box(C, 'cast', 0.03, 0.05, 0.016, s * 0.238, 0.622, z, 0, 0, s * 0.35, b=0.004)
    weld(C, [(s * 0.228, 0.602, -0.19), (s * 0.228, 0.602, 0.19)], 0.005, 'cast')
    tube(C, 'cast', [(s * 0.215, 0.7, -0.1), (s * 0.24, 0.78, -0.2), (s * 0.25, 0.82, -0.21)], 0.013, 10)                              # stays to the shield
# elevating gear on the left, traversing gear on the right
box(C, 'cast', 0.11, 0.14, 0.15, -0.3, 0.7, 0.2, b=0.014, seg=2); box(C, 'cast', 0.11, 0.14, 0.14, 0.3, 0.7, 0.1, b=0.014, seg=2)
for x, z, s in ((-0.3, 0.2, -1), (0.3, 0.1, 1)):
    cyl(C, 'cast', 0.045, 0.03, x + s * 0.068, 0.7, z, 'x', 24); cyl(C, 'steel', 0.013, 0.09, x + s * 0.09, 0.7, z, 'x', 12)
    for dy in (-0.05, 0.05): [bolt(C, x + s * 0.055, 0.7 + dy, z + dz, 'x' if s > 0 else '-x', 0.006, 0.005) for dz in (-0.055, 0.055)]
    box(C, 'cast', 0.06, 0.03, 0.12, x - s * 0.02, 0.62, z, b=0.006)
cyl(C, 'brass', 0.008, 0.012, -0.3, 0.775, 0.2, 'y', 8); cyl(C, 'brass', 0.008, 0.012, 0.3, 0.775, 0.1, 'y', 8)

# ================================================================== the traversing shield
S = Node('shield', (0, 0, 0), 1.0)
SZ = -0.2; crease = lambda y: 0.26 + (y - 0.56) / 0.7 * 0.103
def fold(x, y): a = abs(x); k = crease(y); return SZ + 0.05 * (y - 0.56) + 0.12 * min(a, k) + 0.72 * max(0, a - k)
def topy(x):
    a = abs(x)
    if a < 0.402: return 1.262 - 0.05 * sin(pi * x / 0.268) ** 2
    return 1.212 + 0.046 * (0.5 - 0.5 * cos(pi * min(1, (a - 0.402) / 0.12)))
o = [(-0.765, 0.878), (-0.615, 0.885), (-0.49, 0.905), (-0.47, 0.88), (-0.43, 0.64), (-0.4, 0.6), (-0.26, 0.572), (0.26, 0.572), (0.4, 0.6), (0.43, 0.64), (0.47, 0.88), (0.49, 0.905), (0.585, 0.905), (0.6, 0.92), (0.6, 1.243)]
o += [(x, topy(x)) for x in [0.585 - i * (1.35 / 62) for i in range(63)]]; o += [(-0.78, 1.243), (-0.78, 0.893)]
arch = [(-0.098, 0.66), (0.098, 0.66)] + [(0.098 * cos(pi * i / 12), 0.94 + 0.098 * sin(pi * i / 12)) for i in range(13)]
SX, SY = -0.215, 1.035
cuts = [(0, 0, 1, 0)] + [(s * crease(0.56), 0.56, 0.7, -s * 0.103) for s in (-1, 1)]
plate(S, 'paint', o, 0.006, [arch, rrect(SX - 0.045, SY - 0.06, SX + 0.045, SY + 0.06, 0.008)], None, cuts, fold)
for s in (-1, 1): weld(S, [(s * crease(y), y, fold(crease(y), y) - 0.001) for y in [0.6 + i * 0.05 for i in range(12)]], 0.003)
pin = lambda x, y, r=0.0085: (rivet(S, x, y, fold(x, y) - 0.0005, '-z', r), rivet(S, x, y, fold(x, y) + 0.0065, 'z', r))
for x in (-0.035, 0.035): [pin(x, 1.075 + i * 0.043) for i in range(4)]
for s in (-1, 1): pin(s * 0.135, 1.0); pin(s * 0.135, 0.95); pin(s * 0.13, 0.7); pin(s * 0.13, 0.76)
box(S, 'paint', 0.1, 0.2, 0.006, 0, 1.135, fold(0, 1.13) + 0.012, 0.05)                                                            # joint strap behind the centre
for s in (-1, 1):
    box(S, 'paint', 0.03, 0.26, 0.012, s * 0.118, 0.85, fold(0.118, 0.85) - 0.007, 0.05); 
    for y, xx in ((1.14, 0.3), (1.05, 0.33)):
        if s > 0 or y > 1.1: x = s * (xx - 0.06); z = fold(x, y); lathe(S, 'steel', [(0.02, 0), (0.019, 0.003), (0, 0.004)], x, y, z, '-z', 16); tube(S, 'steel', [(x, y, z), (x, y, z - 0.018), (x + s * 0.01, y + 0.001, z - 0.022), (x + s * 0.075, y + 0.004, z - 0.016)], 0.0045, 8); [bolt(S, x + d, y, z - 0.003, '-z', 0.0045, 0.004, 'steel', False) for d in (-0.0135, 0.0135)]
    # rear stiffeners and shield brackets down to the cheeks
    for y0, y1, x in ((0.64, 1.14, 0.2),): box(S, 'paint', 0.028, y1 - y0, 0.022, s * x, (y0 + y1) / 2, fold(x, (y0 + y1) / 2) + 0.017, 0.05, -s * 0.12, 0); [pin(s * x, y0 + 0.04 + i * 0.105, 0.0075) for i in range(5)]
    for x in (0.5,): box(S, 'paint', 0.2, 0.026, 0.02, s * x, 1.0, fold(x, 1.0) + 0.018, 0, -s * 0.62, 0); [pin(s * (0.44 + i * 0.06), 1.0, 0.0075) for i in range(3)]
# the sight box: riveted flange, a hooded cover with a keyhole for the telescope and a slot for the open sight
z = fold(SX, SY); tl = -0.12
for w, h, x, y in ((0.165, 0.024, 0, 0.083), (0.165, 0.02, 0, -0.082), (0.024, 0.16, 0.0705, 0), (0.024, 0.16, -0.0705, 0)): box(S, 'paint', w, h, 0.005, SX + x, SY + y, z - 0.004 + tl * -x * 0, 0.05, 0.12, 0, b=0.0012)
for i in range(4): bolt(S, SX - 0.066 + i * 0.044, SY + 0.083, z - 0.009, '-z', 0.0055, 0.005); bolt(S, SX + 0.0705, SY + 0.05 - i * 0.036, z - 0.012, '-z', 0.0055, 0.005)
key = [(0.016 * cos(t) + 0.012, 0.012 + 0.016 * sin(t)) for t in [(-0.35 + i * (pi + 0.7) / 12) for i in range(13)]] + [(0.004, -0.04), (0.02, -0.04)]
plate(S, 'paint', rrect(-0.066, -0.066, 0.066, 0.07, 0.008), 0.004, [key, rrect(-0.05, -0.045, -0.036, 0.03, 0.006)], T(SX, SY, z - 0.062))
box(S, 'paint', 0.132, 0.004, 0.056, SX, SY + 0.069, z - 0.032, b=0.001)
for s in (-1, 1): box(S, 'paint', 0.004, 0.13, 0.056, SX + s * 0.064, SY + 0.004, z - 0.032, b=0.001)
for i in range(3): bolt(S, SX - 0.044 + i * 0.044, SY + 0.052, z - 0.063, '-z', 0.0055, 0.005)

# ================================================================== cradle: recoil cylinder, ribbed casting, trunnions, shoulder piece
K = Node('cradle', (0, H, 0), 1.25)
CY = -0.205
lathe(K, 'cast', [(0, -1.02), (0.02, -1.02), (0.024, -1.0), (0.024, -0.985), (0.046, -0.965), (0.05, -0.95), (0.05, -0.94), (0.078, -0.938), (0.08, -0.934), (0.08, -0.916), (0.076, -0.912), (0.058, -0.91), (0.056, -0.88), (0.056, 0.4), (0.064, 0.404), (0.064, 0.425), (0.05, 0.432), (0, 0.434)], 0, CY, 0, 'z', 36)
for i in range(10): a = tau * i / 10; bolt(K, cos(a) * 0.066, CY + sin(a) * 0.066, -0.938, '-z', 0.007, 0.007)
cyl(K, 'brass', 0.012, 0.016, 0, CY, -1.026, 'z', 6)
box(K, 'cast', 0.15, 0.07, 0.86, 0, -0.118, -0.44, b=0.012, seg=2)                      # the guide casting between cylinder and barrel
for s in (-1, 1):
    box(K, 'cast', 0.03, 0.016, 0.9, s * 0.083, -0.088, -0.42, b=0.003); box(K, 'steel', 0.012, 0.022, 0.9, s * 0.09, -0.07, -0.42, b=0.002)
    for i in range(9): z = -0.82 + i * 0.095; box(K, 'cast', 0.014, 0.085, 0.012, s * 0.077, -0.135, z, 0, 0, s * -0.22, b=0.003); bolt(K, s * 0.086, -0.0965, z + 0.047, '-y', 0.006, 0.006)
    # trunnion plates up to the bore line
    plate(K, 'cast', [(-0.13, -0.16), (0.13, -0.16), (0.07, -0.01)] + [(0.052 * cos(t), 0.052 * sin(t)) for t in [0.3 + i * (pi - 0.6) / 8 for i in range(9)]] + [(-0.07, -0.01)], 0.022, xf=T(s * 0.153 - 0.011, 0, 0, 0, pi / 2, 0), b=0.003)
    lathe(K, 'cast', [(0.052, 0), (0.048, 0.02), (0.03, 0.024), (0.029, 0.09), (0.024, 0.095), (0, 0.096)], s * 0.16, 0, 0, 'x' if s > 0 else '-x', 28)
    box(K, 'cast', 0.09, 0.02, 0.2, s * 0.115, -0.15, 0, b=0.004); box(K, 'cast', 0.02, 0.05, 0.62, s * 0.158, -0.185, 0.29, b=0.005)       # rear frame past the breech
for z in (-0.6, -0.16, 0.2): ring(K, 'cast', 0.058, 0.006, 0, CY, z, 'z', 36, 8)
box(K, 'cast', 0.33, 0.045, 0.03, 0, -0.19, 0.59, b=0.006, seg=2)
# elevating arc under the cradle
plate(K, 'steel', [(0.2 * cos(t), 0.2 * sin(t)) for t in [-2.5 + i * 1.4 / 14 for i in range(15)]] + [(0.17 * cos(t), 0.17 * sin(t)) for t in [-1.1 - i * 1.4 / 14 for i in range(15)]], 0.018, xf=T(-0.13, -0.08, 0.05, 0, pi / 2, 0))
# recoil guard and the gunner's shoulder piece on the left
tube(K, 'paint', curve([(-0.17, -0.18, 0.5), (-0.205, -0.12, 0.6), (-0.215, 0.0, 0.7), (-0.215, 0.035, 0.8), (-0.215, 0.0, 0.92), (-0.213, -0.09, 0.96), (-0.205, -0.17, 0.88), (-0.18, -0.19, 0.74), (-0.17, -0.185, 0.58)]), 0.012, 12)
plate(K, 'paint', rrect(-0.12, -0.17, 0.12, 0.012, 0.05), 0.004, xf=T(-0.215, 0, 0.82, 0, pi / 2, 0))
tube(K, 'paint', curve([(-0.21, -0.1, 0.62), (-0.32, -0.11, 0.63), (-0.39, -0.08, 0.66), (-0.412, 0.0, 0.7)]), 0.012, 12)
box(K, 'rubber', 0.15, 0.2, 0.05, -0.415, 0.03, 0.735, 0.12, b=0.02, seg=3); box(K, 'steel', 0.12, 0.17, 0.008, -0.415, 0.03, 0.706, 0.12)
tube(K, 'steel', [(-0.23, -0.14, 0.56), (-0.27, -0.14, 0.56), (-0.27, -0.2, 0.575)], 0.008, 10); box(K, 'rubber', 0.03, 0.11, 0.04, -0.27, -0.25, 0.585, 0.25, b=0.012, seg=2); tube(K, 'steel', [(-0.27, -0.2, 0.55), (-0.27, -0.235, 0.54), (-0.27, -0.25, 0.555)], 0.004, 8)   # pistol grip and trigger
box(K, 'cast', 0.05, 0.1, 0.1, -0.185, -0.02, 0.12, b=0.01, seg=2)                                                                 # the sight bracket's seat
# data plate
box(K, 'brass', 0.004, 0.05, 0.09, 0.17, -0.183, 0.42, b=0.001); [text(K, t, 0.011, 0.1722, -0.17 - i * 0.013, 0.42, 0, pi / 2, 0, 'dark', 0.0003) for i, t in enumerate(('CARR. 6 PR 7 CWT MK I', 'REGD No. L 4127', '1942'))]

# ================================================================== recoiling: jacketed barrel, breech ring and jaws
B = Node('recoiling', (0, H, 0), 1.35)
J = BB - 1.36
prof = [(0.0285, MZ + 0.05), (0.0285, MZ + 0.004), (0.032, MZ), (0.047, MZ), (0.052, MZ + 0.005), (0.054, MZ + 0.05), (0.054, MZ + 0.075), (0.05, MZ + 0.09), (0.0425, MZ + 0.1), (0.0432, MZ + 0.3), (0.046, MZ + 0.6), (0.0495, J - 0.03), (0.0515, J - 0.012), (0.064, J - 0.004), (0.068, J), (0.0685, J + 0.4), (0.071, 0.02), (0.071, 0.05), (0.082, 0.055), (0.085, 0.06), (0.085, 0.13), (0, 0.13)]
lathe(B, 'paint', prof, 0, 0, 0, 'z', 48)
lathe(B, 'black', [(0.0286, MZ + 0.05), (0.0286, MZ + 0.4), (0, MZ + 0.4)][::1], 0, 0, 0, 'z', 24)
for i in range(24): a = tau * i / 24; box(B, 'dark', 0.0035, 0.0016, 0.045, cos(a) * 0.0278, sin(a) * 0.0278, MZ + 0.028, 0, 0, a + pi / 2, b=0)
for z in (J + 0.02, J + 0.05): ring(B, 'paint', 0.0683, 0.003, 0, 0, z, 'z', 48, 6)
box(B, 'cast', 0.05, 0.02, 0.05, 0, 0.074, -0.12, b=0.005); box(B, 'cast', 0.012, 0.022, 0.03, 0, 0.09, -0.12, b=0.003)        # clinometer seat
F, JB = 0.51, 0.62                                              # chamber face; back of the jaws
ringsh = lambda w, y0, y1, c: [(-w + c, y0), (w - c, y0), (w, y0 + c), (w, y1 - c), (w - c, y1), (-w + c, y1), (-w, y1 - c), (-w, y0 + c)]
plate(B, 'cast', ringsh(0.118, -0.138, 0.135, 0.018), 0.385, [circle(0, 0, 0.036, 32)], T(0, 0, F - 0.385), b=0.005)
lathe(B, 'steel', [(0.036, -0.02), (0.0365, 0.0), (0.041, 0.0015), (0.043, 0.001), (0.043, -0.01)], 0, 0, F, 'z', 40)
for s in (-1, 1):
    plate(B, 'cast', ringsh(0.024, -0.165, 0.135, 0.01), JB - F, xf=T(s * 0.094, 0, F - 0.001), b=0.004)                          # the jaws the block slides between
    box(B, 'steel', 0.005, 0.27, 0.03, s * 0.0695, -0.012, 0.572, b=0.001)
    box(B, 'cast', 0.02, 0.05, 0.3, s * 0.126, -0.075, 0.3, b=0.004); [bolt(B, s * 0.136, -0.075, 0.18 + i * 0.08, 'x' if s > 0 else '-x', 0.008, 0.007) for i in range(4)]
    [bolt(B, s * 0.118, 0.1 - i * 0.07, 0.597, 'x' if s > 0 else '-x', 0.008, 0.008) for i in range(3)]
box(B, 'cast', 0.16, 0.022, 0.05, 0, -0.158, 0.595, b=0.004)
# right: the breech operating gear's housing; left: cocking handle, striker case and safety
cyl(B, 'cast', 0.034, 0.24, 0.155, -0.005, 0.46, 'y', 24, 0.006); cyl(B, 'cast', 0.04, 0.03, 0.155, 0.1, 0.46, 'y', 24); cyl(B, 'cast', 0.04, 0.03, 0.155, -0.11, 0.46, 'y', 24); box(B, 'cast', 0.05, 0.16, 0.06, 0.13, -0.005, 0.46, b=0.006)
cyl(B, 'steel', 0.016, 0.05, 0.155, 0.13, 0.46, 'y', 6); [bolt(B, 0.155 + 0.03 * cos(a), 0.115, 0.46 + 0.03 * sin(a), 'y', 0.004, 0.004, 'steel', False) for a in (0.6, 2.2, 3.8, 5.4)]
box(B, 'cast', 0.045, 0.09, 0.09, -0.14, 0.02, 0.55, b=0.01, seg=2); cyl(B, 'steel', 0.018, 0.03, -0.172, 0.03, 0.55, 'x', 16); tube(B, 'steel', [(-0.18, 0.03, 0.55), (-0.18, -0.03, 0.57), (-0.185, -0.075, 0.6)], 0.008, 10); cyl(B, 'dark', 0.013, 0.03, -0.186, -0.085, 0.606, 'y', 12)
box(B, 'steel', 0.012, 0.05, 0.02, -0.168, 0.075, 0.53, 0.5); cyl(B, 'brass', 0.007, 0.01, -0.14, 0.069, 0.55, 'y', 8)
box(B, 'steel', 0.05, 0.004, 0.18, 0, 0.1355, 0.32, b=0.001); [text(B, t, 0.017, x, 0.1362, 0.3, -pi / 2, 0, pi / 2 * 0, 'dark', 0.0004) for t, x in ()]
for i, t in enumerate(('Q.F. 6 PR 7 CWT', 'MK II   No. 8264', '1942')): text(B, t, 0.021, 0, 0.1364, 0.17 + i * 0.03, -pi / 2, 0, 0, 'steel', 0.0005)

# ------------------------------------------------------------------ the sliding block (frame: rig 'block', z = BB + 0.03) and its lever
Q = Node('block', (0, H, BB + 0.03), 1.6)
zb = (F + 0.002 + 0.043) - (BB + 0.03)
u = [(-0.066, -0.125), (0.066, -0.125), (0.066, 0.075), (0.04, 0.075)] + [(0.04 * cos(t), 0.075 + -0.032 * sin(t)) for t in [i * pi / 10 for i in range(1, 10)]] + [(-0.04, 0.075), (-0.066, 0.075)]
plate(Q, 'steel', u, 0.045, xf=T(0, 0, zb - 0.002), b=0.003); plate(Q, 'steel', [(-0.066, -0.125), (0.066, -0.125), (0.066, 0.075), (-0.066, 0.075)], 0.041, xf=T(0, 0, zb - 0.043), b=0.003)
cyl(Q, 'dark', 0.022, 0.012, 0, -0.01, zb + 0.045, 'z', 24); cyl(Q, 'steel', 0.012, 0.012, 0, -0.01, zb + 0.052, 'z', 6); [bolt(Q, x, -0.085, zb + 0.043, 'z', 0.007, 0.006) for x in (-0.04, 0.04)]
box(Q, 'steel', 0.012, 0.03, 0.012, 0.04, -0.03, zb + 0.047, b=0.003)
V = Node('lever', (0.155, H + 0.015, 0.46), 1.4)                # pivots about x beside the ring; stands upright when the breech is shut
cyl(V, 'cast', 0.03, 0.03, 0.05, 0, 0, 'x', 24, 0.005); tube(V, 'steel', [(0.05, 0.0, 0), (0.056, 0.08, 0.004), (0.056, 0.17, 0.01), (0.056, 0.25, 0.012)], 0.0115, 14)
lathe(V, 'dark', [(0, 0.235), (0.012, 0.237), (0.0165, 0.25), (0.017, 0.31), (0.021, 0.335), (0.02, 0.343), (0, 0.346)], 0.056, 0, 0.012, 'y', 20); bolt(V, 0.065, 0, 0, 'x', 0.012, 0.01); box(V, 'steel', 0.012, 0.05, 0.022, 0.062, 0.1, 0.018, b=0.004)

# ================================================================== the telescope (frame: rig 'sight')
Y = Node('sight', (-0.2, H + 0.13, 0.12), 1.8)
lathe(Y, 'dark', [(0, -0.19), (0.021, -0.19), (0.023, -0.194), (0.03, -0.196), (0.031, -0.15), (0.0265, -0.146), (0.026, 0.06), (0.03, 0.064), (0.03, 0.1), (0.026, 0.104), (0.026, 0.17), (0.031, 0.175), (0.031, 0.21), (0.027, 0.214), (0.026, 0.23)], 0, 0, 0, 'z', 32)
for i in range(28): a = tau * i / 28; box(Y, 'dark', 0.0035, 0.003, 0.03, cos(a) * 0.0312, sin(a) * 0.0312, 0.1925, 0, 0, a, b=0)
lathe(Y, 'rubber', [(0.022, 0.225), (0.03, 0.226), (0.031, 0.25), (0.041, 0.278), (0.04, 0.281), (0.026, 0.25), (0.02, 0.236), (0, 0.235)], 0, 0, 0, 'z', 32)
for z in (-0.07, 0.03): ring(Y, 'cast', 0.0285, 0.005, 0, 0, z, 'z', 28, 8); box(Y, 'cast', 0.02, 0.05, 0.026, 0, -0.045, z, b=0.004); bolt(Y, 0.0, 0.032, z, 'y', 0.006, 0.007)
box(Y, 'cast', 0.045, 0.022, 0.17, 0, -0.075, -0.02, b=0.005, seg=2); box(Y, 'cast', 0.05, 0.07, 0.06, 0.012, -0.112, -0.01, b=0.008, seg=2)
cyl(Y, 'dark', 0.036, 0.03, -0.045, -0.045, -0.02, 'x', 32, 0.003); cyl(Y, 'brass', 0.0345, 0.008, -0.062, -0.045, -0.02, 'x', 32, 0.001); cyl(Y, 'dark', 0.014, 0.024, -0.076, -0.045, -0.02, 'x', 16)   # range drum
for i in range(20): a = tau * i / 20; box(Y, 'dark', 0.003, 0.0012, 0.005 if i % 5 else 0.009, -0.0665, -0.045 + 0.029 * cos(a), -0.02 + 0.029 * sin(a), a, 0, 0, b=0)
box(Y, 'steel', 0.008, 0.03, 0.006, -0.028, 0.045, -0.13, b=0.001); box(Y, 'steel', 0.02, 0.022, 0.004, -0.028, 0.05, 0.12, b=0.001); box(Y, 'cast', 0.02, 0.012, 0.27, -0.024, 0.031, 0, b=0.002)   # the open sight

# ================================================================== handwheel (one mesh, both gears): axis x, 260 mm
E = Node('handwheel', (-0.42, H - 0.2, 0.2), 1.4)
ring(E, 'dark', 0.13, 0.0115, 0, 0, 0, 'x', 48, 10); lathe(E, 'cast', [(0, -0.03), (0.024, -0.03), (0.028, -0.026), (0.028, 0.02), (0.022, 0.026), (0, 0.026)], ax='x', seg=20)
for i in range(4): a = tau * i / 4 + 0.4; tube(E, 'cast', [(0, cos(a) * 0.02, sin(a) * 0.02), (0.006, cos(a) * 0.075, sin(a) * 0.075), (0, cos(a) * 0.124, sin(a) * 0.124)], 0.0085, 8, False)
bolt(E, 0.026, 0, 0, 'x', 0.012, 0.01); cyl(E, 'steel', 0.009, 0.03, 0.02, 0.13, 0, 'x', 10); lathe(E, 'rubber', [(0, 0.03), (0.012, 0.03), (0.017, 0.045), (0.0175, 0.075), (0.013, 0.092), (0, 0.095)], 0, 0.13, 0, 'x', 16)

NODES = [W, L, R, C, S, K, B, Q, V, Y, E]

# ------------------------------------------------------------------ to Blender objects
for m in MATS: M[m] = bpy.data.materials.new(m)
objs = {}
flip = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
for n in NODES:
    bmesh.ops.transform(n.bm, matrix=flip, verts=n.bm.verts); bmesh.ops.recalc_face_normals(n.bm, faces=n.bm.faces); bmesh.ops.triangulate(n.bm, faces=n.bm.faces)
    me = bpy.data.meshes.new(n.name); n.bm.to_mesh(me); n.bm.free()
    for m in MATS: me.materials.append(M[m])
    ob = bpy.data.objects.new(n.name, me); SC.collection.objects.link(ob); ob.location = G(*n.at); objs[n.name] = ob
def act(sel, a=None):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sel]; bpy.context.view_layer.objects.active = a or sel[0]
act(list(objs.values())); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
print('TRIS', {k: len(o.data.polygons) for k, o in objs.items()}, sum(len(o.data.polygons) for o in objs.values()))

# ------------------------------------------------------------------ paint, wear and dirt, worked out per texel
def shader(name):
    m = M[name]; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes; LK = nt.links
    def nd(t, **k):
        x = N.new(t); ins = k.pop('i', {})
        for a, v in k.items(): setattr(x, a, v)
        for a, v in ins.items():
            if isinstance(v, bpy.types.NodeSocket): LK.new(v, x.inputs[a])
            else: x.inputs[a].default_value = v
        return x
    mt = lambda op, a, b=0.0, c=None, clamp=False: nd('ShaderNodeMath', operation=op, use_clamp=clamp, i={0: a, 1: b, **({2: c} if c is not None else {})}).outputs[0]
    ss = lambda x, a, b: nd('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i={0: x, 1: a, 2: b, 3: 0.0, 4: 1.0}).outputs[0]
    mix = lambda f, a, b: nd('ShaderNodeMix', data_type='RGBA', i={0: f, 6: a, 7: b}).outputs[2]
    col = lambda r, g, b: (r, g, b, 1)
    geo = nd('ShaderNodeNewGeometry'); pos = geo.outputs['Position']; sep = nd('ShaderNodeSeparateXYZ', i={0: pos}).outputs; nz = nd('ShaderNodeSeparateXYZ', i={0: geo.outputs['Normal']}).outputs[2]
    def noise(sc, det=3, st=(1, 1, 1), off=0.0, rough=0.55): return nd('ShaderNodeTexNoise', i={'Vector': nd('ShaderNodeMapping', i={0: pos, 1: (off, off * 1.7, off * 0.3), 3: st}).outputs[0], 'Scale': sc, 'Detail': det, 'Roughness': rough}).outputs[0]
    ao = nd('ShaderNodeAmbientOcclusion', samples=8, i={'Distance': 0.3}).outputs['AO']; aoS = nd('ShaderNodeAmbientOcclusion', samples=8, i={'Distance': 0.035}).outputs['AO']
    bev = nd('ShaderNodeBevel', samples=6, i={'Radius': 0.0025}).outputs[0]; bevW = nd('ShaderNodeBevel', samples=6, i={'Radius': 0.007}).outputs[0]
    edge = mt('SUBTRACT', 1.0, nd('ShaderNodeVectorMath', operation='DOT_PRODUCT', i={0: bevW, 1: geo.outputs['Normal']}).outputs['Value'])
    big, mid, fine = noise(3.1, 3), noise(18, 4, off=3), noise(140, 3, off=7)
    streak = noise(26, 3, (1, 1, 0.07), 11); scr = noise(60, 2, (1, 0.05, 1), 5); scr2 = noise(70, 2, (0.05, 1, 0.4), 9)
    chipN = mt('ADD', mt('MULTIPLY', mid, 0.6), mt('MULTIPLY', fine, 0.4))
    outside = ss(aoS, 0.45, 0.75)                                                                         # worn edges stand proud; corners inside collect dirt instead
    wear = mt('MULTIPLY', ss(mt('ADD', mt('MULTIPLY', edge, 2.2), mt('MULTIPLY', mt('SUBTRACT', chipN, 0.5), 1.5)), 0.17, 0.25), outside)
    chip = ss(mt('ADD', chipN, mt('MULTIPLY', big, 0.12)), 0.700, 0.715)
    low = mt('SUBTRACT', 1.0, ss(sep[2], 0.02, 0.55)); up = ss(nz, 0.35, 0.95)
    dust = mt('MULTIPLY', mt('ADD', mt('ADD', mt('MULTIPLY', low, 0.55), mt('MULTIPLY', up, 0.3)), mt('MULTIPLY', mt('SUBTRACT', 1.0, aoS), 0.35)), mt('ADD', 0.35, mid), None, True)
    grime = mt('MULTIPLY', mt('SUBTRACT', 1.0, ss(ao, 0.25, 0.85)), 0.75)
    DUST = col(0.47, 0.34, 0.19)
    if name in ('paint', 'cast'):
        # Light Stone with bands of a darker brown, brushed on
        cn = noise(1.55, 2, (1, 1, 1.25), 21, 0.4); band = ss(mt('ABSOLUTE', mt('SUBTRACT', cn, 0.5)), 0.052, 0.040)
        base = mix(band, col(0.43, 0.315, 0.165), col(0.165, 0.115, 0.066)); base = mix(mt('MULTIPLY', ss(big, 0.35, 0.7), 0.3), base, mix(0.5, base, col(0.55, 0.43, 0.26)))
        base = mix(mt('MULTIPLY', ss(streak, 0.5, 0.72), 0.32), base, mix(0.6, base, col(0.1, 0.07, 0.045)))
        base = mix(mt('MULTIPLY', ss(mt('MAXIMUM', scr, scr2), 0.70, 0.74), 0.4), base, col(0.52, 0.42, 0.28))
        primer = mix(ss(fine, 0.4, 0.6), col(0.13, 0.055, 0.03), col(0.09, 0.085, 0.08)); halo = ss(mt('ADD', mt('MULTIPLY', edge, 2.2), mt('MULTIPLY', mt('SUBTRACT', chipN, 0.5), 1.5)), 0.12, 0.2)
        base = mix(mt('MULTIPLY', mt('MULTIPLY', halo, outside), 0.55), base, col(0.24, 0.13, 0.07)); bare = mt('MAXIMUM', wear, chip); base = mix(bare, base, mix(ss(mid, 0.45, 0.6), primer, col(0.2, 0.195, 0.19)))
        base = mix(mt('MULTIPLY', grime, 0.8), base, col(0.075, 0.053, 0.034)); base = mix(mt('MULTIPLY', dust, 0.75), base, DUST)
        rough = mt('SUBTRACT', mt('ADD', 0.72, mt('MULTIPLY', mt('SUBTRACT', mid, 0.5), 0.25)), mt('MULTIPLY', bare, 0.28)); metal = mt('MULTIPLY', bare, mt('MULTIPLY', ss(mid, 0.45, 0.6), 0.85))
        h = mt('SUBTRACT', mt('MULTIPLY', fine, 0.25 if name == 'paint' else 0.8), mt('MULTIPLY', bare, 1.1)); hd = 0.0006
    elif name in ('steel', 'dark'):
        d = name == 'dark'; a, b_ = (col(0.045, 0.047, 0.052), col(0.2, 0.2, 0.205)) if d else (col(0.3, 0.295, 0.285), col(0.52, 0.51, 0.5))
        base = mix(ss(mid, 0.3, 0.7), a, mix(0.35 if not d else 0.1, a, b_)); base = mix(wear, base, b_); base = mix(mt('MULTIPLY', ss(mt('MAXIMUM', scr, scr2), 0.66, 0.72), 0.6), base, b_)
        rust = mt('MULTIPLY', ss(mt('ADD', mid, mt('MULTIPLY', mt('SUBTRACT', 1.0, aoS), 0.35)), 0.58, 0.72), 0.55 if not d else 0.2); base = mix(rust, base, col(0.13, 0.055, 0.025))
        base = mix(mt('MULTIPLY', grime, 0.85), base, col(0.03, 0.024, 0.018)); base = mix(mt('MULTIPLY', dust, 0.35), base, DUST)
        rough = mt('ADD', mt('ADD', 0.34 if not d else 0.42, mt('MULTIPLY', fine, 0.18)), mt('MULTIPLY', mt('MAXIMUM', rust, dust), 0.4)); metal = mt('SUBTRACT', 0.95, mt('MULTIPLY', mt('MAXIMUM', rust, dust), 0.8)); h = mt('MULTIPLY', fine, 0.25); hd = 0.0003
    elif name == 'rubber':
        base = mix(ss(mid, 0.3, 0.7), col(0.022, 0.021, 0.02), col(0.042, 0.039, 0.036)); base = mix(mt('MULTIPLY', wear, 0.5), base, col(0.085, 0.075, 0.062))
        dd = mt('MULTIPLY', mt('ADD', mt('ADD', mt('MULTIPLY', mt('SUBTRACT', 1.0, aoS), 0.9), mt('MULTIPLY', low, 0.5)), 0.12), mt('ADD', 0.3, mid), None, True); base = mix(mt('MULTIPLY', dd, 0.75), base, col(0.3, 0.215, 0.125)); rough, metal, h, hd = 0.93, 0.0, mt('MULTIPLY', fine, 0.6), 0.0006
    elif name == 'brass':
        base = mix(ss(mid, 0.35, 0.65), col(0.42, 0.27, 0.085), col(0.62, 0.43, 0.16)); base = mix(mt('MULTIPLY', grime, 0.8), base, col(0.06, 0.04, 0.02)); rough, metal, h, hd = mt('ADD', 0.3, mt('MULTIPLY', mid, 0.25)), 1.0, fine, 0.0001
    elif name == 'white':
        base = mix(mt('MAXIMUM', chip, mt('MULTIPLY', ss(mid, 0.55, 0.62), 0.8)), col(0.62, 0.59, 0.5), col(0.4, 0.3, 0.17)); rough, metal, h, hd = 0.75, 0.0, fine, 0.0002
    else: base, rough, metal, h, hd = nd('ShaderNodeRGB').outputs[0], 1.0, 0.0, 0.0, 0.0001; N[-1].outputs[0].default_value = col(0.004, 0.004, 0.004)
    base = mix(mt('MULTIPLY', mt('SUBTRACT', 1.0, ao), 0.4), base, col(0.02, 0.015, 0.01))
    orm = nd('ShaderNodeCombineColor', i={0: ao, 1: rough, 2: metal}).outputs[0]
    bump = nd('ShaderNodeBump', i={'Strength': 0.7, 'Distance': hd, 'Height': h, 'Normal': bev}).outputs[0]
    p = nd('ShaderNodeBsdfPrincipled', i={'Base Color': base, 'Roughness': rough, 'Metallic': metal, 'Normal': bump}); eb = nd('ShaderNodeEmission', i={0: base}); eo = nd('ShaderNodeEmission', i={0: orm}); out = nd('ShaderNodeOutputMaterial'); img = nd('ShaderNodeTexImage'); N.active = img
    return dict(nt=nt, out=out, p=p.outputs[0], base=eb.outputs[0], orm=eo.outputs[0], img=img)
SH = {m: shader(m) for m in MATS}
def route(k):
    for s in SH.values(): s['nt'].links.new(s[k], s['out'].inputs[0])
route('p')

# the mirrored and repeated parts stand in the scene while baking, so shading between parts is right
w2 = bpy.data.objects.new('wheel2', objs['wheel'].data); w2.location = G(-TRACK / 2, WR, AXZ); w2.rotation_euler = (0, 0, pi); SC.collection.objects.link(w2)
t2 = bpy.data.objects.new('trail2', objs['trail'].data); t2.scale = (-1, 1, 1); SC.collection.objects.link(t2)
h2 = bpy.data.objects.new('handwheel2', objs['handwheel'].data); h2.location = G(0.42, H - 0.2, 0.1); SC.collection.objects.link(h2)

SC.render.engine = 'CYCLES'; SC.cycles.samples = SAMPLES; SC.cycles.device = 'CPU'; SC.cycles.use_denoising = False
if '--preview' in A:
    SC.cycles.samples = 12; SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = 660, 440; SC.view_settings.view_transform = 'AgX'
    gp = bpy.data.meshes.new('g'); gp.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', gp); SC.collection.objects.link(go); gm = bpy.data.materials.new('g'); gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.35, 0.24, 0.14, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; gp.materials.append(gm)
    su = bpy.data.lights.new('s', 'SUN'); su.energy = 4; su.angle = 0.01; so = bpy.data.objects.new('s', su); so.rotation_euler = (0.8, 0.25, 0.9); SC.collection.objects.link(so); wo = bpy.data.worlds.new('w'); SC.world = wo; wo.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.68, 0.9, 1); wo.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); SC.collection.objects.link(co); SC.camera = co
    for nm, a, b, f in (('rear', (1.5, 1.7, 2.6), (0, .75, 0.1), 45), ('front', (-2.2, 1.3, -3.0), (0, .7, -0.3), 45), ('breech', (.8, 1.4, 1.35), (0, .9, .4), 45), ('left', (-1.3, 1.35, 1.2), (-0.1, .9, .2), 45)):
        co.location = G(*a); co.rotation_euler = (G(*b) - G(*a)).to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(f); SC.render.filepath = f'{OUT}/pre_{nm}.png'; bpy.ops.render.render(write_still=True)
    if '--nobake' in A: sys.exit()

# ------------------------------------------------------------------ unwrap into one atlas, then bake
ALL = [objs[n.name] for n in NODES]; act(ALL); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
import numpy as np
for n in NODES:       # the parts seen close get more of the picture
    uv = objs[n.name].data.uv_layers.active.data; a = np.empty(len(uv) * 2, 'f'); uv.foreach_get('uv', a); uv.foreach_set('uv', a * n.dens)
act(ALL); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=0.0012, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
def used():
    t = 0
    for o in ALL:
        d = o.data; uv = np.empty(len(d.loops) * 2, 'f'); d.uv_layers.active.data.foreach_get('uv', uv); t3 = uv.reshape(-1, 3, 2); t += np.abs(np.cross(t3[:, 1] - t3[:, 0], t3[:, 2] - t3[:, 0])).sum() / 2 if False else (np.abs((t3[:, 1, 0] - t3[:, 0, 0]) * (t3[:, 2, 1] - t3[:, 0, 1]) - (t3[:, 1, 1] - t3[:, 0, 1]) * (t3[:, 2, 0] - t3[:, 0, 0])).sum() / 2)
    return t
print('ATLAS USED', round(float(used()), 3))
for kind in ('base', 'orm', 'normal'):
    im = bpy.data.images.new(kind, SIZE, SIZE, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'base' else 'Non-Color'
    for s in SH.values(): s['img'].image = im
    route('p' if kind == 'normal' else kind); act(ALL)
    bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', margin=5, use_clear=True); im.filepath_raw = f'{OUT}/{kind}.png'; im.file_format = 'PNG'; im.save(); print('BAKED', kind, flush=True)

# ------------------------------------------------------------------ one plain material, local frames, out as GLB (the game supplies the material)
one = bpy.data.materials.new('gun')
for o in ALL: o.data.materials.clear(); o.data.materials.append(one); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o.location = (0, 0, 0)
act(ALL); bpy.ops.export_scene.gltf(filepath=f'{OUT}/raw.glb', export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_animations=False, export_apply=False)
print('GLB', os.path.getsize(f'{OUT}/raw.glb'))
