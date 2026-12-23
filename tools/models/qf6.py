"""Builds the 6-pounder in Blender and bakes its paint, wear and shading into textures.

  python tools/models/qf6.py OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview]

Everything is authored in the game's frame (x right, y up, z back; metres), in the local frame of the rig node it hangs from (gun/qf6pdr.js);
G() turns that into Blender's z-up frame. Shapes follow the wartime drawings and museum photographs of the Mk II on the Mk I carriage: a fixed
front plate with one tall wing, a wavy-topped folded shield that traverses with the gun, a jacketed barrel over one recoil cylinder.
"""
from kit import *

# the rig (must match gun/qf6pdr.js and data/guns/qf6pdr.js)
H, WR, TRACK, AXZ, BB, RW = 0.9, 0.4, 57.7 * 0.0254, 0.1, 0.45, 0.2
LB = 43 * 0.057; MZ = BB - LB          # barrel length; muzzle z in the recoiling frame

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
make(NODES)

# the mirrored and repeated parts stand in the scene while baking, so shading between parts is right
w2 = bpy.data.objects.new('wheel2', objs['wheel'].data); w2.location = G(-TRACK / 2, WR, AXZ); w2.rotation_euler = (0, 0, pi); SC.collection.objects.link(w2)
t2 = bpy.data.objects.new('trail2', objs['trail'].data); t2.scale = (-1, 1, 1); SC.collection.objects.link(t2)
h2 = bpy.data.objects.new('handwheel2', objs['handwheel'].data); h2.location = G(0.42, H - 0.2, 0.1); SC.collection.objects.link(h2)
finish(NODES, (('rear', (1.5, 1.7, 2.6), (0, .75, 0.1), 45), ('front', (-2.2, 1.3, -3.0), (0, .7, -0.3), 45), ('breech', (.8, 1.4, 1.35), (0, .9, .4), 45), ('left', (-1.3, 1.35, 1.2), (-0.1, .9, .2), 45)))
