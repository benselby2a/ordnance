"""Shared by the model scripts: mesh shapes, weathered paint worked out per texel, and baking to one set of pictures.

Shapes are authored in the game's frame (y up; metres); G() turns that into Blender's z-up frame. Command line, after the script's name:
OUTDIR [--size 2048] [--samples 16] [--nobake] [--preview [--views a,b] [--ps 6]] [--half: normal and orm at half the size]
"""
import bpy, bmesh, sys, math, random, os
from math import sin, cos, pi, tau, hypot, atan2
from mathutils import Vector, Matrix, Euler

A = sys.argv[1:]; OUT = os.path.abspath(A[0]); os.makedirs(OUT, exist_ok=True)
opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
SIZE, SAMPLES = opt('--size', 2048), opt('--samples', 16)
OWN = '--half' in A   # tanks: each part shades only itself, so a turret that turns, a fitting that flies off or a plate this version lacks leaves no dark patch
random.seed(6)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

G = lambda x, y, z: Vector((x, -z, y))
MATS = ['paint', 'cast', 'steel', 'dark', 'rubber', 'brass', 'white', 'black', 'track', 'canvas', 'wood', 'soot', 'glass', 'sack', 'crate', 'red']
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

# ------------------------------------------------------------------ to Blender objects
for m in MATS: M[m] = bpy.data.materials.new(m)
objs = {}
flip = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def act(sel, a=None):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sel]; bpy.context.view_layer.objects.active = a or sel[0]
def outward(bm):
    """Turn round any closed piece that recalc_face_normals left inside out (it guesses from one face, and now and then guesses wrong)."""
    seen = set()
    for f0 in bm.faces:
        if f0 in seen: continue
        piece, todo, gaps = [], [f0], 0; seen.add(f0)
        while todo:
            f = todo.pop(); piece.append(f)
            for e in f.edges:
                gaps += len(e.link_faces) != 2
                for g in e.link_faces:
                    if g not in seen: seen.add(g); todo.append(g)
        o = piece[0].verts[0].co
        if gaps <= 0.1 * len(piece) and sum((f.verts[0].co - o).dot((f.verts[i].co - o).cross(f.verts[i + 1].co - o)) for f in piece for i in range(1, len(f.verts) - 1)) < -1e-9:
            for f in piece: f.normal_flip()

def make(NODES, scale=1.0):
    """Turn the nodes into objects, standing where each belongs."""
    for n in NODES:
        bmesh.ops.transform(n.bm, matrix=flip @ Matrix.Scale(scale, 4), verts=n.bm.verts); bmesh.ops.recalc_face_normals(n.bm, faces=n.bm.faces); outward(n.bm); bmesh.ops.triangulate(n.bm, faces=n.bm.faces)
        me = bpy.data.meshes.new(n.name); n.bm.to_mesh(me); n.bm.free()
        for m in MATS: me.materials.append(M[m])
        ob = bpy.data.objects.new(n.name, me); SC.collection.objects.link(ob); ob.location = G(*n.at) * scale; ob['at'] = [float(v) * scale for v in n.at]; objs[n.name] = ob
    act(list(objs.values())); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    print('TRIS', {k: len(o.data.polygons) for k, o in objs.items()}, sum(len(o.data.polygons) for o in objs.values()))

# ------------------------------------------------------------------ paint, wear and dirt, worked out per texel
PAINT = dict(base=(0.43, 0.315, 0.165), camo=(0.165, 0.115, 0.066), fade=(0.55, 0.43, 0.26), scratch=(0.52, 0.42, 0.28), dust=(0.47, 0.34, 0.19), low=0.55, scale=1.55, width=0.046, soft=0.012)   # the colours of a model's paint (linear light) and how high the road dust climbs; a script may change them before finish()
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
    ao = nd('ShaderNodeAmbientOcclusion', samples=8, only_local=OWN, i={'Distance': 0.3}).outputs['AO']; aoS = nd('ShaderNodeAmbientOcclusion', samples=8, only_local=OWN, i={'Distance': 0.035}).outputs['AO']
    bev = nd('ShaderNodeBevel', samples=6, i={'Radius': 0.0025}).outputs[0]; bevW = nd('ShaderNodeBevel', samples=6, i={'Radius': 0.007}).outputs[0]
    edge = mt('SUBTRACT', 1.0, nd('ShaderNodeVectorMath', operation='DOT_PRODUCT', i={0: bevW, 1: geo.outputs['Normal']}).outputs['Value'])
    big, mid, fine = noise(3.1, 3), noise(18, 4, off=3), noise(140, 3, off=7)
    streak = noise(26, 3, (1, 1, 0.07), 11); scr = noise(60, 2, (1, 0.05, 1), 5); scr2 = noise(70, 2, (0.05, 1, 0.4), 9)
    chipN = mt('ADD', mt('MULTIPLY', mid, 0.6), mt('MULTIPLY', fine, 0.4))
    outside = ss(aoS, 0.45, 0.75)                                                                         # worn edges stand proud; corners inside collect dirt instead
    wear = mt('MULTIPLY', ss(mt('ADD', mt('MULTIPLY', edge, 2.2), mt('MULTIPLY', mt('SUBTRACT', chipN, 0.5), 1.5)), 0.17, 0.25), outside)
    chip = ss(mt('ADD', chipN, mt('MULTIPLY', big, 0.12)), 0.700, 0.715)
    low = mt('SUBTRACT', 1.0, ss(sep[2], 0.02, PAINT['low'])); up = ss(nz, 0.35, 0.95)
    dust = mt('MULTIPLY', mt('ADD', mt('ADD', mt('MULTIPLY', low, 0.55), mt('MULTIPLY', up, 0.3)), mt('MULTIPLY', mt('SUBTRACT', 1.0, aoS), 0.35)), mt('ADD', 0.35, mid), None, True)
    grime = mt('MULTIPLY', mt('SUBTRACT', 1.0, ss(ao, 0.25, 0.85)), 0.75)
    DUST = col(*PAINT['dust'])
    if name in ('paint', 'cast'):
        # Light Stone with bands of a darker brown, brushed on
        cn = noise(PAINT['scale'], 2, (1, 1, 1.25), 21, 0.4); band = ss(mt('ABSOLUTE', mt('SUBTRACT', cn, 0.5)), PAINT['width'] + PAINT['soft'] / 2, PAINT['width'] - PAINT['soft'] / 2)
        base = mix(band, col(*PAINT['base']), col(*PAINT['camo'])); base = mix(mt('MULTIPLY', ss(big, 0.35, 0.7), 0.3), base, mix(0.5, base, col(*PAINT['fade'])))
        base = mix(mt('MULTIPLY', ss(streak, 0.5, 0.72), 0.32), base, mix(0.6, base, col(0.1, 0.07, 0.045)))
        base = mix(mt('MULTIPLY', ss(mt('MAXIMUM', scr, scr2), 0.70, 0.74), 0.4), base, col(*PAINT['scratch']))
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
    elif name == 'track':
        base = mix(ss(mid, 0.3, 0.7), col(0.05, 0.043, 0.037), col(0.1, 0.085, 0.07)); base = mix(mt('MULTIPLY', ss(big, 0.4, 0.6), 0.5), base, col(0.11, 0.06, 0.035)); base = mix(wear, base, col(0.4, 0.39, 0.37))
        dd = mt('MULTIPLY', mt('ADD', mt('MULTIPLY', mt('SUBTRACT', 1.0, aoS), 1.1), 0.18), mt('ADD', 0.3, mid), None, True); base = mix(mt('MULTIPLY', dd, 0.7), base, DUST); rough, metal, h, hd = mt('SUBTRACT', 0.75, mt('MULTIPLY', wear, 0.4)), mt('MULTIPLY', mt('SUBTRACT', 0.9, dd), 0.85), fine, 0.0006
    elif name in ('canvas', 'wood'):
        a, b_ = (col(0.17, 0.13, 0.075), col(0.27, 0.21, 0.13)) if name == 'canvas' else (col(0.12, 0.07, 0.035), col(0.25, 0.155, 0.08))
        base = mix(ss(mid if name == 'canvas' else scr, 0.3, 0.7), a, b_); base = mix(mt('MULTIPLY', grime, 0.7), base, col(0.05, 0.035, 0.02)); base = mix(mt('MULTIPLY', dust, 0.6), base, DUST); rough, metal, h, hd = 0.92, 0.0, mt('ADD', fine, mid), 0.0012
    elif name == 'sack':     # coarse jute: a plain weave of thick and thin threads, sun-bleached on top, dark with damp and dirt below
        wob = noise(9, 2, off=4); thr = lambda c, o: nd('ShaderNodeMath', operation='SINE', i={0: mt('ADD', mt('MULTIPLY', sep[c], SACK), mt('MULTIPLY', noise(14, 2, off=o), 9.0))}).outputs[0]
        up3 = nd('ShaderNodeSeparateXYZ', i={0: geo.outputs['Normal']}).outputs; flat = ss(mt('ABSOLUTE', up3[2]), 0.45, 0.75)
        other = mt('ADD', mt('MULTIPLY', thr(1, 13), flat), mt('MULTIPLY', thr(2, 17), mt('SUBTRACT', 1.0, flat))); weave = mt('MULTIPLY', mt('ADD', mt('ABSOLUTE', thr(0, 15)), mt('ABSOLUTE', other)), 0.5)
        base = mix(ss(weave, 0.15, 0.75), col(0.13, 0.09, 0.05), col(0.42, 0.32, 0.19)); base = mix(mt('MULTIPLY', ss(big, 0.4, 0.65), 0.45), base, col(0.27, 0.185, 0.1)); base = mix(mt('MULTIPLY', ss(mid, 0.55, 0.7), 0.4), base, col(0.5, 0.41, 0.27))
        base = mix(mt('MULTIPLY', ss(wob, 0.6, 0.7), 0.35), base, col(0.1, 0.07, 0.04)); base = mix(mt('MULTIPLY', grime, 0.75), base, col(0.07, 0.048, 0.028)); base = mix(mt('MULTIPLY', dust, 0.45), base, DUST)
        rough, metal, h, hd = 0.97, 0.0, mt('ADD', mt('MULTIPLY', weave, 0.8), mt('MULTIPLY', mid, 1.2)), 0.0022
    elif name == 'crate':    # deal boards under thin service paint, rubbed back to the wood on the corners and along the grain
        grain = noise(42, 4, (0.06, 1, 1), 5); knot = ss(noise(7, 1, (0.35, 1, 1), 31), 0.70, 0.76); wd = mix(ss(grain, 0.35, 0.65), col(0.17, 0.1, 0.05), col(0.36, 0.24, 0.13)); wd = mix(knot, wd, col(0.09, 0.045, 0.02))
        green = mix(mt('MULTIPLY', ss(big, 0.35, 0.7), 0.5), col(*PAINT['base']), col(*PAINT['fade'])); green = mix(mt('MULTIPLY', ss(grain, 0.5, 0.66), 0.3), green, col(0.04, 0.042, 0.02))
        bare = mt('MAXIMUM', wear, mt('MULTIPLY', ss(mt('ADD', grain, mt('MULTIPLY', mt('SUBTRACT', big, 0.5), 0.6)), 0.62, 0.68), 0.75)); base = mix(bare, green, wd)
        base = mix(mt('MULTIPLY', grime, 0.85), base, col(0.045, 0.034, 0.022)); base = mix(mt('MULTIPLY', dust, 0.6), base, DUST); rough, metal, h, hd = mt('ADD', 0.74, mt('MULTIPLY', bare, 0.16)), 0.0, mt('ADD', grain, mt('MULTIPLY', fine, 0.2)), 0.0012
    elif name == 'red':
        base = mix(chip, col(0.42, 0.045, 0.02), col(0.3, 0.2, 0.12)); rough, metal, h, hd = 0.55, 0.0, fine, 0.0002
    elif name == 'soot':
        base = mix(ss(mid, 0.35, 0.7), col(0.012, 0.011, 0.01), col(0.05, 0.043, 0.036)); rough, metal, h, hd = 0.95, 0.0, fine, 0.0008
    elif name == 'glass':
        base = mix(ss(mid, 0.35, 0.7), col(0.012, 0.016, 0.018), col(0.03, 0.036, 0.038)); base = mix(mt('MULTIPLY', dust, 0.45), base, DUST); rough, metal, h, hd = mt('ADD', 0.08, mt('MULTIPLY', dust, 0.6)), 0.0, 0.0, 0.0001
    elif name == 'white':
        base = mix(mt('MAXIMUM', chip, mt('MULTIPLY', ss(mid, 0.55, 0.62), 0.8)), col(0.62, 0.59, 0.5), col(0.4, 0.3, 0.17)); rough, metal, h, hd = 0.75, 0.0, fine, 0.0002
    else: base, rough, metal, h, hd = nd('ShaderNodeRGB').outputs[0], 1.0, 0.0, 0.0, 0.0001; N[-1].outputs[0].default_value = col(0.004, 0.004, 0.004)
    base = mix(mt('MULTIPLY', mt('SUBTRACT', 1.0, ao), 0.4), base, col(0.02, 0.015, 0.01))
    orm = nd('ShaderNodeCombineColor', i={0: ao, 1: rough, 2: metal}).outputs[0]
    bump = nd('ShaderNodeBump', i={'Strength': 0.7, 'Distance': hd, 'Height': h, 'Normal': bev}).outputs[0]
    p = nd('ShaderNodeBsdfPrincipled', i={'Base Color': base, 'Roughness': rough, 'Metallic': metal, 'Normal': bump}); eb = nd('ShaderNodeEmission', i={0: base}); eo = nd('ShaderNodeEmission', i={0: orm}); out = nd('ShaderNodeOutputMaterial'); img = nd('ShaderNodeTexImage'); N.active = img
    return dict(nt=nt, out=out, p=p.outputs[0], base=eb.outputs[0], orm=eo.outputs[0], img=img)
SH = {}
SACK = 1150.0   # threads: radians per metre, about one each 2.7 mm
def route(k):
    for s in SH.values(): s['nt'].links.new(s[k], s['out'].inputs[0])

def finish(NODES, views):
    """Preview pictures if asked for, then one atlas, the bakes and the GLB. views: (name, eye, target, field of view)."""
    SH.update({m: shader(m) for m in MATS}); route('p')
    SC.render.engine = 'CYCLES'; SC.cycles.samples = SAMPLES; SC.cycles.device = 'CPU'; SC.cycles.use_denoising = False
    if '--preview' in A:
        SC.cycles.samples = opt('--ps', 6); SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = 660, 440; SC.view_settings.view_transform = 'AgX'
        gp = bpy.data.meshes.new('g'); gp.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', gp); SC.collection.objects.link(go); gm = bpy.data.materials.new('g'); gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.35, 0.24, 0.14, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; gp.materials.append(gm)
        su = bpy.data.lights.new('s', 'SUN'); su.energy = 4; su.angle = 0.01; so = bpy.data.objects.new('s', su); so.rotation_euler = (0.8, 0.25, 0.9); SC.collection.objects.link(so); wo = bpy.data.worlds.new('w'); SC.world = wo; wo.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.68, 0.9, 1); wo.node_tree.nodes['Background'].inputs[1].default_value = 0.7
        cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); SC.collection.objects.link(co); SC.camera = co
        for nm, a, b, f in [v for v in views if v[0] in opt('--views', v[0]).split(',')]:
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
            d = o.data; uv = np.empty(len(d.loops) * 2, 'f'); d.uv_layers.active.data.foreach_get('uv', uv); t3 = uv.reshape(-1, 3, 2); t += (np.abs((t3[:, 1, 0] - t3[:, 0, 0]) * (t3[:, 2, 1] - t3[:, 0, 1]) - (t3[:, 1, 1] - t3[:, 0, 1]) * (t3[:, 2, 0] - t3[:, 0, 0])).sum() / 2)
        return t
    print('ATLAS USED', round(float(used()), 3))
    for kind in ('base', 'orm', 'normal'):
        px = SIZE // 2 if '--half' in A and kind != 'base' else SIZE; im = bpy.data.images.new(kind, px, px, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'base' else 'Non-Color'
        for s in SH.values(): s['img'].image = im
        route('p' if kind == 'normal' else kind); act(ALL)
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', margin=5, use_clear=True); im.filepath_raw = f'{OUT}/{kind}.png'; im.file_format = 'PNG'; im.save(); print('BAKED', kind, flush=True)

    # ------------------------------------------------------------------ one plain material, local frames, out as GLB (the game supplies the material)
    one = bpy.data.materials.new('one')
    for o in ALL: o.data.materials.clear(); o.data.materials.append(one); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o.location = (0, 0, 0)
    act(ALL); bpy.ops.export_scene.gltf(filepath=f'{OUT}/raw.glb', export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_animations=False, export_extras=True, export_apply=False)
    print('GLB', os.path.getsize(f'{OUT}/raw.glb'))

# ------------------------------------------------------------------ shapes for armour: used by the tank scripts
def slab(n, m, pts, th, b=0.004, out=None):
    """A flat plate through a convex loop of 3D points, th thick, its given face outward (away from `out`, a point inside; default the origin's side)."""
    P = [Vector(p) for p in pts]; nrm = (P[1] - P[0]).cross(P[2] - P[0]).normalized(); mid = sum(P, Vector()) / len(P)
    if nrm.dot(mid - Vector(out if out else (0, 0.9, 0))) < 0: P.reverse(); nrm = -nrm
    bm = bmesh.new(); A1 = [bm.verts.new(p) for p in P]; B1 = [bm.verts.new(p - nrm * th) for p in P]; k = len(P)
    bm.faces.new(A1); bm.faces.new(B1[::-1])
    for i in range(k): bm.faces.new((A1[(i + 1) % k], A1[i], B1[i], B1[(i + 1) % k]))
    if b: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, th * 0.3), segments=1, affect='EDGES')
    n.add(bm, m)

def lid(n, m, outline, th, top, holes=(), b=0.003):
    """A level plate: outline (x, z), its upper face at `top`."""
    plate(n, m, outline, th, holes, T(0, top, 0, pi / 2), b=b)

def wall(n, m, outline, th, z, holes=(), b=0.003):
    """An upright plate along the hull: outline (x, y), its outer face at z (th goes inward)."""
    plate(n, m, outline, th, holes, T(0, 0, z - th if z > 0 else z), b=b)

def frame(p, normal, up=(0, 1, 0)):
    """A matrix that puts local +z along `normal` at point p, with local +y as near `up` as it goes."""
    z = Vector(normal).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x)
    return Matrix.Translation(p) @ Matrix((x, y, z)).transposed().to_4x4()

class On:
    """Draws onto a face: shapes given in the face's own frame (x right, y up, z out)."""
    def __init__(s, node, xf): s.node, s.xf, s.name = node, xf, node.name
    def add(s, bm2, mat, xf=None): s.node.add(bm2, mat, s.xf @ xf if xf is not None else s.xf)

def stud(n, x, y, z, ax='z', r=0.012, m='paint', h=0.6):
    """A domed bolt or rivet head, light enough to use by the hundred."""
    lathe(n, m, [(r, 0), (r * 0.8, r * h * 0.75), (0, r * h)], x, y, z, ax, 7)

def studs(n, a, b, k, ax='z', r=0.012, m='paint', h=0.6):
    A1, B1 = Vector(a), Vector(b)
    for i in range(k): p = A1.lerp(B1, i / max(1, k - 1)); stud(n, p.x, p.y, p.z, ax, r, m, h)

def hinge(n, w, x=0, y=0, z=0, m='paint'):
    """A strap hinge on a face frame: two leaves and a barrel, bolted."""
    box(n, m, w, 0.075, 0.012, x, y, z + 0.006, b=0.003); cyl(n, m, 0.013, w * 0.96, x, y, z + 0.016, 'x', 10)
    for sx in (-1, 1):
        for sy in (-1, 1): stud(n, x + sx * w * 0.32, y + sy * 0.026, z + 0.012, 'z', 0.007, 'steel')

def far(name, k, dx=0.0):
    """Stand a repeated part well away from the rest while baking, so nothing shades it."""
    objs[name].location = (30 + 4 * k + dx, 0, 1)

def loft(n, m, rings, caps=True):
    """A skin over closed cross-sections: rings of 3D points, the same number in each, joined in order."""
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; k = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(k): j = (i + 1) % k; bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    n.add(bm, m)
