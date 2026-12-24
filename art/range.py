# Builds the archery range in Blender and renders the pictures the game uses.
# python range.py <what> <width> <samples> [file] [metres]   what: base inset patch close env test
# base and inset have no target in them. A patch is the target alone at 10, 25 or 50 m, laid over the inset.
import bpy, sys, math, numpy as np
from mathutils import Vector
WHAT, WIDTH, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
OUT = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] != '-' else f'/tmp/r/{WHAT}.' + ('hdr' if WHAT == 'env' else 'png')
rng = np.random.default_rng(11); R = rng.random
DIST, TY, EYE = float(sys.argv[5]) if len(sys.argv) > 5 else 0., 1.35, 1.6
SUN_AZ, SUN_EL = math.radians(112), math.radians(17)          # to the left and a little behind the archer
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_perm = np.random.default_rng(3).random((256, 256))
def vnoise(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    p = lambda a, b: _perm[a & 255, b & 255]
    return (p(xi, yi) * (1 - fx) + p(xi + 1, yi) * fx) * (1 - fy) + (p(xi, yi + 1) * (1 - fx) + p(xi + 1, yi + 1) * fx) * fy
def fbm(x, y, o=5, g=.5, ridge=False):
    s = 0; a = 1; t = 0
    for i in range(o):
        n = vnoise(x + i * 17.3, y + i * 9.1); n = 1 - abs(2 * n - 1) if ridge else n; s = s + a * n; t += a; a *= g; x, y = x * 2.03, y * 2.03
    return s / t

# ---------------------------------------------------------------- materials
def nt(m): m.use_nodes = True; return m.node_tree
def fogged(t, shader):
    """Air between you and the thing: blue-grey far away, warmer toward the sun, with low mist in the meadow."""
    N, L = t.nodes, t.links; out = next((n for n in N if n.type == 'OUTPUT_MATERIAL'), None) or N.new('ShaderNodeOutputMaterial')
    def M(op, a, b=None, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    d = N.new('ShaderNodeCameraData').outputs['View Distance']; geo = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sp.inputs[0])
    far = M('MULTIPLY', M('SUBTRACT', 1, M('EXPONENT', M('MULTIPLY', d, -1 / 1300))), .58)
    low = M('MULTIPLY', M('EXPONENT', M('MULTIPLY', M('MAXIMUM', sp.outputs['Z'], 0), -1 / 3.2)), M('SUBTRACT', 1, M('EXPONENT', M('MULTIPLY', M('MAXIMUM', M('SUBTRACT', d, 41), 0), -1 / 50))))
    f = M('MAXIMUM', far, M('MULTIPLY', low, .62)); lp = N.new('ShaderNodeLightPath'); f = M('MULTIPLY', f, lp.outputs['Is Camera Ray'])
    inc = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Incoming'], inc.inputs[0]); w = M('ADD', M('MULTIPLY', inc.outputs['X'], .75), .5, True)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(w, mix.inputs['Factor']); mix.inputs[6].default_value = (.50, .64, .88, 1); mix.inputs[7].default_value = (1.45, 1.10, .74, 1)
    e = N.new('ShaderNodeEmission'); L.new(mix.outputs[2], e.inputs['Color']); e.inputs['Strength'].default_value = 1.2
    ms = N.new('ShaderNodeMixShader'); L.new(f, ms.inputs[0]); L.new(shader, ms.inputs[1]); L.new(e.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], out.inputs['Surface'])

def ramp(t, fac, stops):
    r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    if fac is not None: t.links.new(fac, r.inputs[0])
    return r.outputs[0]
def noise(t, scale, detail=6, vec=None, rough=.55, stretch=None):
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    if vec is None: vec = t.nodes.new('ShaderNodeTexCoord').outputs['Object']
    if stretch: m = t.nodes.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = stretch; t.links.new(vec, m.inputs[0]); vec = m.outputs[0]
    t.links.new(vec, n.inputs['Vector']); return n.outputs[0]
def surface(name, colour, rough=.7, bump=None, bumpd=.02, spec=.3, fog=True):
    m = bpy.data.materials.new(name); t = nt(m); t.nodes.clear(); b = t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    c = colour(t) if callable(colour) else None
    if c is not None: t.links.new(c, b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*colour, 1)
    if bump: u = t.nodes.new('ShaderNodeBump'); u.inputs['Distance'].default_value = bumpd; t.links.new(bump(t), u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    fogged(t, b.outputs[0]); return m
def leafy(name, stops, trans=.45, rough=.55, along=None):
    """Thin things that glow when the sun is behind them; every copy gets its own shade."""
    m = bpy.data.materials.new(name); t = nt(m); t.nodes.clear(); N, L = t.nodes, t.links
    oi = N.new('ShaderNodeObjectInfo').outputs['Random']; a = N.new('ShaderNodeMath'); a.operation = 'ADD'; L.new(oi, a.inputs[0]); n = noise(t, 9, 2); sc = N.new('ShaderNodeMath'); sc.operation = 'MULTIPLY_ADD'; L.new(n, sc.inputs[0]); sc.inputs[1].default_value = .9; sc.inputs[2].default_value = -.45; L.new(sc.outputs[0], a.inputs[1])
    col = ramp(t, a.outputs[0], stops)
    if along:
        at = N.new('ShaderNodeAttribute'); at.attribute_name = 'tip'; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(at.outputs['Fac'], mx.inputs['Factor']); mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1; L.new(col, mul.inputs[6]); mul.inputs[7].default_value = (*along[0], 1)
        mu2 = N.new('ShaderNodeMix'); mu2.data_type = 'RGBA'; mu2.blend_type = 'MULTIPLY'; mu2.inputs['Factor'].default_value = 1; L.new(col, mu2.inputs[6]); mu2.inputs[7].default_value = (*along[1], 1); mu2.clamp_result = False
        L.new(mul.outputs[2], mx.inputs[6]); L.new(mu2.outputs[2], mx.inputs[7]); col = mx.outputs[2]
    b = N.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25; L.new(col, b.inputs['Base Color'])
    tr = N.new('ShaderNodeBsdfTranslucent'); L.new(col, tr.inputs['Color']); ms = N.new('ShaderNodeMixShader'); ms.inputs[0].default_value = trans; L.new(b.outputs[0], ms.inputs[1]); L.new(tr.outputs[0], ms.inputs[2]); fogged(t, ms.outputs[0]); return m

# ---------------------------------------------------------------- mesh helpers
kit = bpy.data.collections.new('kit')              # parts that are only ever copied
def mesh(name, v, f, mat=None, col=None, tip=None, sm=False, uv=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); k = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32))
    if sm: me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    if tip is not None: a = me.attributes.new('tip', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(tip, np.float32))
    if uv is not None: l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, np.float32)[f.ravel()].ravel())
    me.update(calc_edges=True); o = bpy.data.objects.new(name, me); (col or S.collection).objects.link(o)
    for m in (mat if isinstance(mat, list) else [mat] if mat else []): me.materials.append(m)
    return o
def tube(pts, rad, n=8, twist=0):
    pts = np.asarray(pts, float); rad = np.broadcast_to(rad, len(pts)); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; V = []; U = []; ref = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    for i, (p, t, r) in enumerate(zip(pts, T, rad)):
        a = np.cross(t, ref); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a); ref = np.cross(a, t); th = np.arange(n) * 2 * math.pi / n; V.append(p + r * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b)); U.append(np.c_[th / 2 / math.pi, np.full(n, ln[i])])
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(pts) - 1) for j in range(n)]; return np.concatenate(V), np.array(F), np.concatenate(U)
def merge(parts):
    V, F, U, k = [], [], [], 0
    for v, f, u in parts: V.append(v); F.append(f + k); U.append(u); k += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(U)

_g = None
def scatter(name, coll, pos, rot, scl, idx=None, col=None):
    """Copies of the things in a collection, one per point."""
    global _g
    if _g is None:
        g = _g = bpy.data.node_groups.new('scatter', 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Coll', in_out='INPUT', socket_type='NodeSocketCollection'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        N, L = g.nodes, g.links; i = N.new('NodeGroupInput'); o = N.new('NodeGroupOutput'); p = N.new('GeometryNodeMeshToPoints'); q = N.new('GeometryNodeInstanceOnPoints'); c = N.new('GeometryNodeCollectionInfo'); c.inputs['Separate Children'].default_value = True; c.inputs['Reset Children'].default_value = True; q.inputs['Pick Instance'].default_value = True
        at = {}
        for n, ty in (('rot', 'FLOAT_VECTOR'), ('scl', 'FLOAT_VECTOR'), ('idx', 'INT')): a = N.new('GeometryNodeInputNamedAttribute'); a.data_type = ty; a.inputs['Name'].default_value = n; at[n] = next(s for s in a.outputs if s.enabled)
        L.new(i.outputs[0], p.inputs[0]); L.new(i.outputs[1], c.inputs[0]); L.new(p.outputs[0], q.inputs['Points']); L.new(c.outputs[0], q.inputs['Instance']); L.new(at['rot'], q.inputs['Rotation']); L.new(at['scl'], q.inputs['Scale']); L.new(at['idx'], q.inputs['Instance Index']); L.new(q.outputs[0], o.inputs[0])
    n = len(pos); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', np.asarray(pos, np.float32).ravel())
    scl = np.asarray(scl, float); scl = np.repeat(scl[:, None], 3, 1) if scl.ndim == 1 else scl
    for k, ty, v in (('rot', 'FLOAT_VECTOR', rot), ('scl', 'FLOAT_VECTOR', scl)): me.attributes.new(k, ty, 'POINT').data.foreach_set('vector', np.asarray(v, np.float32).ravel())
    me.attributes.new('idx', 'INT', 'POINT').data.foreach_set('value', np.asarray(idx if idx is not None else rng.integers(0, max(1, len(coll.objects)), n), np.int32))
    o = bpy.data.objects.new(name, me); (col or S.collection).objects.link(o); md = o.modifiers.new('s', 'NODES'); md.node_group = _g
    key = [s.identifier for s in _g.interface.items_tree if s.name == 'Coll'][0]
    try: md[key] = coll
    except Exception: getattr(md.properties.inputs, key).value = coll
    return o
def group(name): return bpy.data.collections.new(name)
def eul(r):
    cx, cy, cz = np.cos(r).T; sx, sy, sz = np.sin(r).T
    return np.stack([np.stack([cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx], -1), np.stack([sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx], -1), np.stack([-sy, cy * sx, cy * cx], -1)], 1)
def realise(name, kinds, P, Q, C, mat, col):
    """Many copies of a few parts, joined into one mesh so a whole tree costs one object."""
    M = eul(np.asarray(Q, float)) * np.asarray(C, float)[:, None, None]; P = np.asarray(P, float); V, F, T, k = [], [], [], 0; pick = rng.integers(0, len(kinds), len(P))
    for i, (v, f, t) in enumerate(kinds):
        q = pick == i; n = int(q.sum()); W = np.einsum('nij,vj->nvi', M[q], v) + P[q][:, None]; V.append(W.reshape(-1, 3)); F.append((f[None] + (np.arange(n) * len(v))[:, None, None] + k).reshape(-1, f.shape[1])); T.append(np.tile(t, n)); k += n * len(v)
    return mesh(name, np.concatenate(V), np.concatenate(F), mat, col, np.concatenate(T))

# ---------------------------------------------------------------- the lie of the land
def ground(x, y):
    side = smooth(3.4, 11, np.abs(x)); far = np.maximum(smooth(57, 84, y), smooth(26, 60, y) * smooth(3, 10, np.abs(x)))
    h = side * (fbm(x * .11 + 5, y * .11, 4) * 1.5 - .45) + side * .012 * np.maximum(np.abs(x) - 8, 0) ** 1.25 + far * (fbm(x * .05, y * .05 + 9, 4) * 3 - 1.7) + (fbm(x * 1.3, y * 1.3, 3) - .5) * .05
    return h
def hill(x, y):
    d = np.hypot(x, y); return ground(x, y) * smooth(170, 90, d) + smooth(80, 700, d) * (fbm(x * .0042 + 3, y * .0042 + 1, 6) - .28) * 260 * smooth(60, 900, d) - 8 * smooth(80, 200, d)

grassy = surface('soil', lambda t: ramp(t, noise(t, 1.7, 8), [(.3, (.035, .045, .014)), (.55, (.085, .09, .03)), (.75, (.16, .125, .055))]), .95, lambda t: noise(t, 24, 6), .05, .1)
def grid(name, x0, x1, y0, y1, nx, ny, fn, mat, curve=1):
    u, v = np.linspace(-1, 1, nx), np.linspace(0, 1, ny) ** curve; X, Y = np.meshgrid((x0 + x1) / 2 + np.sign(u) * np.abs(u) ** curve * (x1 - x0) / 2, y0 + v * (y1 - y0)); Z = fn(X, Y); i = np.arange(nx * ny).reshape(ny, nx); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), f, mat, sm=True)
grid('near', -70, 70, -12, 110, 420, 380, ground, grassy, 1.6)
forest = surface('forest', lambda t: ramp(t, noise(t, .035, 8), [(.35, (.012, .024, .012)), (.6, (.03, .045, .018)), (.75, (.13, .08, .02))]), .95, lambda t: noise(t, .3, 8), 6, .1)
grid('hills', -1500, 1500, 95, 2100, 300, 260, lambda x, y: hill(x, y) - 1.2, forest, 1.3)

def peaks(x, y):
    e = smooth(3200, 5400, y); r = fbm(x * .00052 + 2.2, y * .00052 + 4.4, 9, .5, True); b = fbm(x * .00022 + 8, y * .00022, 3)
    return e * (r ** 1.7 * 1650 + b * 780 - 330) - 60
def rock(t):
    N, L = t.nodes, t.links; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], s.inputs[0]); p = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], p.inputs[0]); n = noise(t, .004, 10, rough=.65)
    def M(op, a, b, c=False):
        q = N.new('ShaderNodeMath'); q.operation = op; q.use_clamp = c
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L.new(v, q.inputs[i])
        return q.outputs[0]
    snow = M('MULTIPLY', M('ADD', M('MULTIPLY', M('SUBTRACT', s.outputs['Z'], .60), 6), M('MULTIPLY', M('SUBTRACT', n, .5), 5), True), M('MULTIPLY', M('SUBTRACT', p.outputs['Z'], 560), 1 / 300, True), True)
    rk = ramp(t, n, [(.3, (.05, .05, .055)), (.6, (.16, .14, .13)), (.8, (.26, .23, .2))]); m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; L.new(snow, m.inputs['Factor']); L.new(rk, m.inputs[6]); m.inputs[7].default_value = (.86, .88, .93, 1); return m.outputs[2]
grid('peaks', -6500, 6500, 3000, 8500, 620, 360, peaks, surface('rock', rock, .9, lambda t: noise(t, .012, 10, rough=.7), 40, .1))

# ---------------------------------------------------------------- grass
def blades(n, size, hlo, hhi, wid, lean, seeds=0):
    V, F, T = [], [], []; k = 0; seg = 4
    for i in range(n):
        x, y = (R(2) - .5) * size; h = hlo + (hhi - hlo) * R() ** 1.4; a = R() * 6.283; d = np.array([math.cos(a), math.sin(a)]); s = np.array([-d[1], d[0]]); L = lean * (.3 + R()) * h; w = wid * (.7 + .6 * R())
        for j in range(seg + 1):
            u = j / seg; c = np.array([x, y]) + d * L * u ** 2; z = h * (u - .22 * u ** 3); q = w * (1 - u ** 1.6) + .0002; V += [(*(c - s * q), z), (*(c + s * q), z)]; T += [u, u]
            if j < seg: F.append((k + 2 * j, k + 2 * j + 1, k + 2 * j + 3, k + 2 * j + 2))
        k += 2 * seg + 2
        if i < seeds:
            c = np.array([x, y]) + d * L
            for q in range(9):
                b = R() * 6.283; zz = h * .78 - q * .014 + .03; e = np.array([math.cos(b), math.sin(b)]) * .011; g = c * .94 + np.array([x, y]) * .06; V += [(*g, zz), (*(g + e), zz + .012), (*(g + e * .7), zz + .03), (*g, zz + .018)]; T += [1.6] * 4; F.append((k, k + 1, k + 2, k + 3)); k += 4
    return V, F, T
green = [(0, (.10, .16, .028)), (.4, (.17, .22, .04)), (.7, (.28, .27, .07)), (1, (.42, .33, .12))]
turf = leafy('turf', [(0, (.075, .14, .022)), (.5, (.13, .20, .035)), (1, (.22, .25, .06))], .35, .5, ((.35, .4, .4), (1.45, 1.4, 1.2))); wild = leafy('wild', green, .45, .5, ((.3, .34, .32), (1.6, 1.45, 1.25)))
lawn, meadow, blooms = group('lawn'), group('meadow'), group('blooms')
for i in range(4): V, F, T = blades(900, .62, .035, .085, .0022, .8); mesh(f'l{i}', V, F, turf, lawn, T)
for i in range(5): V, F, T = blades(420, .75, .16, .52, .0028, .75, 30); mesh(f'm{i}', V, F, wild, meadow, T)
stem = leafy('stem', green, .3)
for i, c in enumerate([(.9, .88, .82), (.85, .5, .04), (.32, .14, .55), (.9, .88, .82)]):
    pm = leafy(f'petal{i}', [(0, c), (1, tuple(min(1, q * 1.2) for q in c))], .4); V, F, M = [], [], []; k = 0
    for q in range(9):
        x, y = (R(2) - .5) * .5; h = .2 + R() * .28; r = .013 + R() * .008; tx, ty = (R(2) - .5) * .8
        for a in (0, 1.57): V += [(x - .0015 * math.cos(a), y - .0015 * math.sin(a), 0), (x + .0015 * math.cos(a), y + .0015 * math.sin(a), 0), (x + .001, y, h), (x - .001, y, h)]; F.append((k, k + 1, k + 2, k + 3)); M.append(0); k += 4
        for j in range(8): a = j * math.pi / 4; b = a + .34; e = a - .34; V += [(x, y, h)] + [(x + r * s * math.cos(g), y + r * s * math.sin(g), h + r * s * (tx * math.cos(g) + ty * math.sin(g)) + .003) for g, s in ((e, .8), (a, 1.15), (b, .8))]; F.append((k, k + 1, k + 2, k + 3)); M.append(1); k += 4
    o = mesh(f'b{i}', V, F, [stem, pm], blooms); o.data.polygons.foreach_set('material_index', M)
def strew(name, coll, x0, x1, y0, y1, step, keep, scale, jitter=.5):
    X, Y = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step)); X, Y = X.ravel(), Y.ravel(); X = X + (R(len(X)) - .5) * step * jitter * 2; Y = Y + (R(len(Y)) - .5) * step * jitter * 2; k = R(len(X)) < keep(X, Y); X, Y = X[k], Y[k]; Z = ground(X, Y); n = len(X)
    print(name, n); scatter(name, coll, np.c_[X, Y, Z - .008], np.c_[(R((n, 2)) - .5) * .16, R(n) * 6.283], scale(X, Y) * (.75 + .5 * R(n)))
edge = lambda x, y: 2.05 + (fbm(y * .5, x * 0 + 2, 3) - .5) * 1.6
strew('turf', lawn, -4.5, 4.5, .8, 55, .34, lambda x, y: (np.abs(x) < edge(x, y) + .9) * 1., lambda x, y: np.where(np.abs(x) < edge(x, y), 1, 1.35))
strew('wild', meadow, -30, 30, .8, 46, .42, lambda x, y: smooth(edge(x, y) - .1, edge(x, y) + .7, np.abs(x)) + (y > 53.5) * (np.abs(x) <= edge(x, y)) * .9, lambda x, y: .55 + .55 * smooth(2.2, 5, np.abs(x)) + .25 * (y > 54))
strew('wild2', meadow, -60, 60, 46, 100, .8, lambda x, y: .8 * ((np.abs(x) > edge(x, y) + .3) | (y > 54.5)), lambda x, y: x * 0 + 1.5)
strew('blooms', blooms, -16, 16, 2.5, 50, .7, lambda x, y: smooth(2.3, 3.4, np.abs(x)) * smooth(.46, .62, fbm(x * .35, y * .35, 3)) * .9 + (y > 54) * .1, lambda x, y: x * 0 + 1.05)

# ---------------------------------------------------------------- trees
bark = surface('bark', lambda t: ramp(t, noise(t, 6, 8, stretch=(1, 1, .25)), [(.3, (.035, .025, .018)), (.7, (.14, .10, .075))]), .95, lambda t: noise(t, 9, 8, stretch=(1, 1, .2)), .06, .1)
birchb = surface('birch', lambda t: ramp(t, noise(t, 5, 6, stretch=(.6, .6, 3.5)), [(.36, (.03, .025, .022)), (.43, (.42, .38, .33)), (.7, (.72, .68, .60))]), .8, lambda t: noise(t, 14, 5), .01)
needle = leafy('needle', [(0, (.012, .034, .014)), (.5, (.022, .052, .018)), (1, (.045, .075, .022))], .3, .5, ((.55, .6, .6), (1.9, 1.75, 1.3)))
def spray(den, wid, nl, sub):
    V, F, T = [], [], []
    def twig(p, q, n, l):
        p, q = np.array(p), np.array(q); d = (q - p) / np.linalg.norm(q - p)
        for i in range(max(1, int(n * den))):
            u = (i + R()) / max(1, int(n * den)); b = p + (q - p) * u; w = rng.normal(size=3); w -= d * (w @ d); w /= np.linalg.norm(w); w[2] *= .7; dr = d * .75 + w; dr /= np.linalg.norm(dr); s = np.cross(dr, w + .01); s /= np.linalg.norm(s) + 1e-9; k = len(V); V.extend([b - s * wid, b + s * wid, b + dr * l * nl * (.7 + .5 * R())]); T.extend([u * .4, u * .4, .35 + .65 * u]); F.append((k, k + 1, k + 2))
    sag = lambda x: -.17 * x + .13 * x ** 3
    for i in range(13): x = i / 13; twig((x, 0, sag(x)), (x + .1, 0, sag(x + .1)), 34, .05)
    for i in range(25):
        x = .06 + .9 * i / 25; s = (-1) ** i; l = (.42 * (1 - x) ** .7 + .07) * (.75 + .5 * R()); a = .85 + .3 * R(); A = np.array([x, 0, sag(x)]); B = A + np.array([math.cos(a) * l, s * math.sin(a) * l, -.13 * l]); twig(A, B, int(30 + 130 * l), .05)
        for j in range(int(l * 14) if sub else 0): u = (j + 1) / (l * 14 + 1); s2 = (-1) ** j; c = A + (B - A) * u; m = l * .4 * (1 - u) + .035; b = a + s2 * .75; twig(c, c + np.array([math.cos(b) * m, s * math.sin(b) * m, -.1 * m]), int(12 + 90 * m), .043)
    return np.array(V), np.array(F), np.array(T)
fine = [spray(.45, .0064, 1.15, True) for _ in range(3)]; rough = [spray(.05, .026, 2.4, False) for _ in range(3)]; print('spray tris', len(fine[0][1]), len(rough[0][1])); firs, firsL = group('firs'), group('firsL')
def fir(name, H, W, kinds, col, thin=1):
    P, Q, C = [], [], []; z = .06 * H
    while z < H * .985:
        u = z / H; n = max(3, int((8 - 3 * u) * thin)); a0 = R() * 6.28; ln = W * ((1 - u) ** .82) * (.35 + .65 * smooth(0, .12, u)) + .12
        for j in range(n): P.append((0, 0, z + (R() - .5) * .16)); C.append(ln * (.72 + .5 * R())); Q.append(((R() - .5) * .5, .28 - .75 * u + (R() - .5) * .22, a0 + j * 6.283 / n + (R() - .5) * .5))
        z += (.032 - .012 * u) * H * .72 / thin
    realise(name, kinds, P, Q, C, needle, col); return tube([(0, 0, -.6), (0, 0, H * .5), (0, 0, H)], [.022 * H * .7, .011 * H * .7, .01], 8)
# a tree is one object that carries its own branches; trunks go in as a matching set
trunks = group('trunks')
for i, (h, w) in enumerate([(13, 2.5), (16, 2.8), (10, 2.3), (18, 2.9)]): v, f, u = fir(f'f{i}', h, w, fine, firs); mesh(f'f{i}t', v, f, bark, trunks, sm=True); fir(f'g{i}', h, w * 1.1, rough, firsL, .62)
leafm = leafy('leaf', [(0, (.62, .17, .012)), (.35, (.80, .34, .02)), (.7, (.80, .50, .04)), (1, (.42, .38, .04))], .55, .45); clumps, clumpsL = [], []
for v in range(3):
    V, F, k = [], [], 0
    for i in range(110):
        c = rng.normal(size=3) * .17; c[2] -= .1 * R(); n = rng.normal(size=3); n /= np.linalg.norm(n); a = np.cross(n, [0, .3, 1]); a /= np.linalg.norm(a); b = np.cross(n, a); s = .034 * (.7 + .6 * R()); V += [c - a * s, c + b * s * .7, c + a * s * 1.2, c - b * s * .7]; F.append((k, k + 1, k + 2, k + 3)); k += 4
    V = np.array(V); F = np.array(F); clumps.append((V, F, np.zeros(len(V)))); f = F[::11]; clumpsL.append(((V[f] - V[f].mean(1, keepdims=True)).reshape(-1, 3) * 3.2 + np.repeat(V[f].mean(1), 4, 0), np.arange(f.size).reshape(-1, 4), np.zeros(f.size)))
birches, bstems, birchL = group('birches'), group('bstems'), group('birchL')
for v in range(3):
    parts, ends = [], []
    def grow(p, d, l, r, lev):
        pts = [np.array(p)]; q = np.array(d, float); n = 7 if lev == 0 else 4
        for i in range(n): q = q + rng.normal(size=3) * (.05 if lev == 0 else .16) + np.array([0, 0, .05 if lev < 2 else -.05]); q /= np.linalg.norm(q); pts.append(pts[-1] + q * l / n)
        rr = np.linspace(r, r * (.35 if lev == 0 else .3), n + 1); parts.append(tube(pts, rr, 9 if lev == 0 else 5))
        if lev >= 2: ends.extend(pts[1:])
        if lev < 3:
            for i in range(15 if lev == 0 else 6 if lev == 1 else 3):
                u = (.28 + .72 * R()) if lev == 0 else (.25 + .75 * R()); b = pts[min(n, int(u * n))]; a = R() * 6.283; e = q * .55 + np.array([math.cos(a), math.sin(a), .25]) * .8; grow(b, e / np.linalg.norm(e), l * (.36 if lev == 0 else .5) * (1.15 - .5 * u) * (.8 + .4 * R()), r * (.3 if lev == 0 else .45), lev + 1)
    grow((0, 0, -.3), (.03, .02, 1), 9 + 2 * v, .13, 0); vv, f, u = merge(parts); mesh(f'bt{v}', vv, f, birchb, bstems, sm=True); E_ = np.array(ends); n = len(E_); q = (E_ + rng.normal(size=E_.shape) * .08, R((n, 3)) * 6.28, .8 + .7 * R(n)); realise(f'bl{v}', clumps, *q, leafm, birches); realise(f'bL{v}', clumpsL, *[z[::3] for z in q[:2]], q[2][::3] * 1.5, leafm, birchL)

P, K = [], []
def plant(x, y, kind, s=1): P.append((x, y, s)); K.append(kind)
def clear(x, y):          # keep sunlight on the target and the shooting lane
    if y < 60 and abs(x) < 6.2: return False
    for ty in (50, 41, 33, 25, 17, 10, 4):
        dx, dy = x, y - ty; sx, sy = -math.sin(SUN_AZ), math.cos(SUN_AZ); al = dx * sx + dy * sy; off = abs(dx * sy - dy * sx)
        if al > 0 and off < {50: 3.2, 41: 1.2, 33: 1.0, 25: 3.0, 17: 1.3, 10: 2.7, 4: 1.2}[ty] and al < (75 if ty in (10, 25, 50) else 45): return False
    return True
n = 0
while n < 620:
    y = 3 + 100 * R() ** .8; x = (R() - .5) * 2 * (16 + y * .95)
    if not clear(x, y) or (abs(x) < 7.5 and y < 36) or any((x - a) ** 2 + (y - b) ** 2 < 2.4 + .02 * y for a, b, _ in P): continue
    if y > 34 and abs(x + 1.0) < 6 and y < 92: continue               # a gap that lets the mountains through
    b = (R() < (.42 if abs(x) < 20 and y < 45 else .16)); plant(x, y, 4 + int(R() * 3) if b else int(R() * 4), (.62 + .5 * R()) * (.8 if y < 30 else 1)); n += 1
for x, y, k, s in [(-7.7, 28.4, 5, .95), (8.2, 25, 4, 1.0), (7.1, 13.5, 6, .72), (-10, 30, 1, 1), (10.5, 20, 0, .95), (-7.0, 36, 6, .9), (7.4, 41, 5, .95), (-7.6, 55, 4, 1.0), (7.9, 57, 6, 1.0), (12, 32, 3, 1)]: plant(x, y, k, s)
P = np.array(P); K = np.array(K)
def woods(x, y, s, k, tag, z, sets):
    n = len(x); rot = np.c_[(R((n, 2)) - .5) * .05, R(n) * 6.283]; pos = np.c_[x, y, z - .12]
    for lo, cs in zip((0, 4), sets):
        q = (k >= 4) == (lo == 4)
        for c in cs: scatter(tag + c.name, c, pos[q], rot[q], s[q], k[q] - lo)
woods(P[:, 0], P[:, 1], P[:, 2], K, 'near', ground(P[:, 0], P[:, 1]), ((firs, trunks), (birches, bstems)))
a = (R(9000) - .5) * 1.75; d = 105 + 1250 * R(9000) ** 1.5; x, y = np.sin(a) * d, np.cos(a) * d; k = np.where(R(9000) < .1 + .3 * (vnoise(x * .012, y * .012) > .62), 4 + rng.integers(0, 3, 9000), rng.integers(0, 4, 9000)); woods(x, y, .85 + .6 * R(9000), k, 'far', hill(x, y) - .8, ((firsL,), (birchL,)))

# ---------------------------------------------------------------- timber, fence, bales
oak = lambda t: ramp(t, noise(t, 7, 9, stretch=(1, 1, .12)), [(.25, (.055, .04, .028)), (.5, (.17, .125, .085)), (.78, (.33, .27, .20))])
timber = surface('timber', oak, .85, lambda t: noise(t, 12, 9, stretch=(1, 1, .1)), .02, .2)
def log(a, b, r, col=None, n=12, mat=timber, wob=.012):
    """A rough pole. Its grain runs along its own length."""
    a, b = Vector(a), Vector(b); L = (b - a).length; z = np.linspace(0, L, n); p = np.c_[(R(n) - .5) * wob * 2, (R(n) - .5) * wob * 2, z]; v, f, u = tube(p, r * (1 + (R(n) - .5) * .12), 14); k = len(v); th = np.arange(14); f = f.tolist(); v = np.r_[v, [p[0], p[-1]]]
    f += [(k, int(i), int((i + 1) % 14), int((i + 1) % 14)) for i in th] and [(k, int((i + 1) % 14), int(i), k) for i in []]
    o = mesh('log', v, np.array(f), mat, sm=True); caps = [(k, (i + 1) % 14, i) for i in range(14)] + [(k + 1, k - 14 + i, k - 14 + (i + 1) % 14) for i in range(14)]; mesh('cap', v, caps, mat).parent = o; o.location = a; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y'); return o
for s in (-1, 1):
    pts = [(s * (4.7 + .25 * math.sin(i * 1.7)), 4.2 + i * 2.7) for i in range(19)]
    for x, y in pts: log((x, y, float(ground(np.array(x), np.array(y))) - .2), (x + (R() - .5) * .08, y, float(ground(np.array(x), np.array(y))) + 1.12), .062)
    for (x, y), (X, Y) in zip(pts, pts[1:]):
        for h in (.45, .88): log((x, y - .14, float(ground(np.array(x), np.array(y))) + h + (R() - .5) * .08), (X, Y + .14, float(ground(np.array(X), np.array(Y))) + h + (R() - .5) * .08), .043, wob=.018)
strawc = lambda t: ramp(t, noise(t, 60, 6, rough=.7), [(.25, (.20, .125, .04)), (.5, (.50, .35, .13)), (.75, (.78, .60, .28))])
hay = surface('hay', strawc, .9, lambda t: noise(t, 55, 8, stretch=(1, 1, .25), rough=.75), .035, .2)
def wisps(name, n, place, l, w, mat):
    V, F = [], []
    for i in range(n): p, nr, al = place(); d = al * 1. + nr * (.15 + .75 * R()) + rng.normal(size=3) * .35; d /= np.linalg.norm(d); s = np.cross(d, nr + .01); s /= np.linalg.norm(s); q = l * (.4 + R()); k = len(V); m = p + d * q * .5 + nr * .004; V += [p - s * w, p + s * w, m + s * w, m - s * w, p + d * q - np.array([0, 0, q * .15])]; F += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4, k + 4)]
    F = np.array(F); mesh(name, V, F[::2], mat); mesh(name + 't', V, F[1::2][:, :3], mat)
strand = leafy('strand', [(0, (.45, .30, .10)), (.5, (.68, .50, .20)), (1, (.85, .70, .38))], .3)
for (x, y, r, a) in [(-3.6, 28.2, .68, .5), (3.7, 29.4, .74, -.35), (4.4, 27.6, .6, 1.1), (-3.1, 54.2, .72, .15), (2.9, 54.6, .7, -.2), (1.45, 55.2, .7, .1)]:
    th = np.linspace(0, 6.283, 72, endpoint=False); ax = np.array([math.cos(a), math.sin(a), 0]); si = np.array([-math.sin(a), math.cos(a), 0]); z0 = float(ground(np.array(x), np.array(y))) + r * .96; prof = [(-.62, .02), (-.62, .5), (-.6, .93), (-.54, 1)] + [(q, 1 + .014 * math.sin(q * 40)) for q in np.linspace(-.5, .5, 30)] + [(.54, 1), (.6, .93), (.62, .5), (.62, .02)]
    V = np.array([np.array([x, y, z0]) + ax * p + r * q * (np.cos(t) * si + np.sin(t) * np.array([0, 0, 1])) for p, q in prof for t in th]); m = 72; F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(prof) - 1) for j in range(m)]; mesh('bale', V, F, hay, sm=True)
    def pl():
        t = R() * 6.283
        if R() < .6: nr = np.cos(t) * si + np.sin(t) * np.array([0, 0, 1]); return np.array([x, y, z0]) + ax * (R() - .5) * 1.2 + nr * r, nr, np.cross(nr, ax)
        e = 1 if R() < .5 else -1; q = math.sqrt(R()) * r; rad = np.cos(t) * si + np.sin(t) * np.array([0, 0, 1]); return np.array([x, y, z0]) + ax * .62 * e + rad * q, ax * e, np.cross(ax, rad)
    wisps('bw', 5200, pl, .09, .0016, strand)

for s in (-1, 1): log((s * 2.75, 11.5, -.2), (s * 2.75 + .03 * s, 11.5, 3.55), .036); log((s * 2.75 - s * .1, 11.5, 3.36), (s * 2.75 - s * .78, 11.5, 3.36), .017)
sh = bpy.data.materials.new('sh')
for s in (-1, 1): o = mesh('cloth', [(s * 2.05, 11.5, 3.33), (s * 2.6, 11.5, 3.33), (s * 2.6, 11.5, 1.7), (s * 2.05, 11.5, 1.7)], [(0, 1, 2, 3)], sh); o.visible_camera = False

# painted distance boards beside the lane
board = surface('board', lambda t: ramp(t, noise(t, 9, 8, stretch=(.15, 1, 1)), [(.3, (.10, .065, .04)), (.7, (.24, .165, .105))]), .8, lambda t: noise(t, 14, 8, stretch=(.12, 1, 1)), .01); white = surface('white', (.80, .77, .68), .7)
for d, x, k in ((10, -1.72, 1.0), (25, -2.35, 1.3), (50, -2.55, 1.9)):
    log((x, d + .05, -.2), (x, d + .05, .98 * k), .03 * k); q = .21 * k; z = .80 * k; y = d - .01 * k; V = [(x + a * q * (1 + .02 * e), y + c * .016 * k, z + e * .125 * k) for c in (0, 1) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; mesh('board', V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], board)
    c = bpy.data.curves.new(f'n{d}', 'FONT'); c.body = str(d); c.size = .27 * k; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.offset = .004 * k; c.extrude = .001; o = bpy.data.objects.new(f'n{d}', c); S.collection.objects.link(o); o.location = (x, y - .004, z); o.rotation_euler = (math.pi / 2, 0, 0); c.materials.append(white)

# ---------------------------------------------------------------- the target
if DIST:
    C = np.array([0, DIST, TY]); coil = []
    for lay in range(3):
        n = 1500; t = np.linspace(0, 1, n); r = .035 + .655 * t; pitch = .058; ang = 2 * math.pi * r / pitch; y = .034 + lay * .055; wob = .0035 * np.sin(ang * 3.7) ; coil.append(tube(np.c_[r * np.cos(ang), np.full(n, y) + wob, r * np.sin(ang)] + C, .0315, 9))
    v, f, u = merge(coil[:1])
    def rope(t):
        uv = t.nodes.new('ShaderNodeTexCoord').outputs['UV']; return ramp(t, noise(t, 1, 5, uv, .7, (26, 9, 1)), [(.22, (.17, .105, .032)), (.5, (.47, .32, .115)), (.78, (.76, .575, .26))])
    def ropeb(t): uv = t.nodes.new('ShaderNodeTexCoord').outputs['UV']; return noise(t, 1, 6, uv, .75, (30, 14, 1))
    ropem = surface('rope', rope, .85, ropeb, .012, .2)
    for v, f, u in coil: mesh('coil', v, f, ropem, sm=True, uv=u)
    # stitches that bind the coils
    tw = []
    for i in range(230): r = .635 + .03 * R(); a = R() * 6.283; e = np.array([math.cos(a), 0, math.sin(a)]); q = np.array([-e[2], 0, e[0]]); tw.append(tube([C + e * (r - .03) + [0, .004, 0], C + e * r + q * .006 + [0, -.002, 0], C + e * (r + .03) + [0, .004, 0]], .0028, 5))
    v, f, u = merge(tw); mesh('stitch', v, f, surface('jute', (.36, .25, .12), .9))
    def rim():
        a = R() * 6.283; e = np.array([math.cos(a), 0, math.sin(a)]); q = R()
        if q < .7: return C + e * (.69 + .02 * R()) + [0, .02 + .14 * R(), 0], e, np.array([-e[2], 0, e[0]]) * (1 if R() < .5 else -1)
        return C + e * (.615 + .07 * R()) + [0, .004, 0], np.array([0, -1., 0]), np.array([-e[2], 0, e[0]])
    wisps('tw', 5200, rim, .07, .0011, strand)
    # paper face: proper colours, a little weather, corners lifting
    import cv2
    Z = 2048; yy, xx = np.mgrid[0:Z, 0:Z]; rr = np.hypot(xx - Z / 2 + .5, yy - Z / 2 + .5) / (Z / 2) / .985; im = np.zeros((Z, Z, 3), np.float32); cols = [(.93, .91, .86)] * 2 + [(.035, .035, .04)] * 2 + [(.02, .30, .62)] * 2 + [(.72, .035, .035)] * 2 + [(.95, .66, .03)] * 2
    for i, c in enumerate(cols): im[rr <= 1 - i / 10] = c
    for i in range(10): e = 1 - i / 10; im[np.abs(rr - e) < .0019] = (.55, .55, .55) if i in (3,) else (.03, .03, .03)
    im[np.abs(rr - .05) < .0014] = (.05, .04, .02); cr = np.minimum(np.abs(xx - Z / 2), np.abs(yy - Z / 2)); im[(cr < 2) & (rr < .014)] = .05
    n1 = fbm(xx / 190., yy / 190., 6); n2 = fbm(xx / 13., yy / 13., 4); fade = np.clip(.80 + .34 * n1 + .10 * (n2 - .5), 0, 1.06); im = im * fade[..., None] + (1 - np.clip(fade, 0, 1))[..., None] * np.array([.42, .34, .22]) * .35
    for i in range(46):       # old arrow holes
        a = R() * 6.283; q = abs(rng.normal()) * .33; px, py = int(Z / 2 + math.cos(a) * q * Z / 2), int(Z / 2 + math.sin(a) * q * Z / 2)
        if q < .95: cv2.circle(im, (px, py), 9, (.60, .53, .42), -1, cv2.LINE_AA); cv2.circle(im, (px, py), 5, (.035, .026, .016), -1, cv2.LINE_AA); [cv2.line(im, (px, py), (int(px + 15 * math.cos(b)), int(py + 15 * math.sin(b))), (.5, .44, .34), 2, cv2.LINE_AA) for b in R(3) * 6.283]
    def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
    cv2.imwrite('/tmp/r/face.png', (srgb(im)[:, :, ::-1] * 255).astype(np.uint8)); img = bpy.data.images.load('/tmp/r/face.png')
    m = bpy.data.materials.new('paper'); t = nt(m); t.nodes.clear(); tx = t.nodes.new('ShaderNodeTexImage'); tx.image = img; b = t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = .62; b.inputs['Specular IOR Level'].default_value = .28; t.links.new(tx.outputs[0], b.inputs['Base Color']); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value = .006; bu.inputs['Strength'].default_value = .5; uvn = t.nodes.new('ShaderNodeTexCoord').outputs['UV']; t.links.new(noise(t, 7, 6, uvn), bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal']); fogged(t, b.outputs[0])
    nr, na = 46, 180; V, U = [], []
    for i in range(nr + 1):
        for j in range(na): q = i / nr; a = j * 6.283185 / na; r = .61 / .985 * q; lift = .010 * smooth(.9, 1, np.array(q)) * max(0, math.sin(a * 5 + 1)) + .0022 * math.sin(q * 34 + 2 * math.sin(a * 3)); V.append((r * math.cos(a), DIST - .004 - lift, TY + r * math.sin(a))); U.append((.5 + .5 * q * math.cos(a), .5 + .5 * q * math.sin(a)))
    F = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(nr) for j in range(na)]; mesh('face', V, F, m, sm=True, uv=U)
    iron = surface('iron', (.12, .11, .10), .4)
    for i in range(8): a = i * math.pi / 4 + .2; p = C + np.array([math.cos(a) * .588, -.012, math.sin(a) * .588]); v, f, u = tube([p + [0, .012, 0], p, p + [0, -.0015, 0]], [.006, .0075, .002], 10); mesh('pin', v, f, iron, sm=True)
    gz = 0; log((-.84, DIST + .16, gz - .15), (-.17, DIST + .30, 2.52), .044); log((.84, DIST + .16, gz - .15), (.17, DIST + .30, 2.52), .044); log((.02, DIST + 1.35, gz - .15), (0, DIST + .33, 2.5), .042)
    log((-.86, DIST + .12, .615), (.86, DIST + .12, .60), .046); log((-.62, DIST + .245, 1.42), (.62, DIST + .245, 1.44), .034)

# ---------------------------------------------------------------- light, air, camera
w = bpy.data.worlds.new('w'); S.world = w; t = nt(w); N, L = t.nodes, t.links; N.clear(); sky = N.new('ShaderNodeTexSky'); print([i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items])
for ty in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
    try: sky.sky_type = ty; break
    except TypeError: pass
sky.sun_disc = False; sky.sun_elevation = SUN_EL; sky.sun_rotation = -SUN_AZ
geo = N.new('ShaderNodeTexCoord').outputs['Generated']; sp = N.new('ShaderNodeSeparateXYZ'); L.new(geo, sp.inputs[0])
dv = N.new('ShaderNodeVectorMath'); dv.operation = 'DIVIDE'; L.new(geo, dv.inputs[0]); mz = N.new('ShaderNodeMath'); mz.operation = 'MAXIMUM'; L.new(sp.outputs[2], mz.inputs[0]); mz.inputs[1].default_value = .06; cb = N.new('ShaderNodeCombineXYZ'); [L.new(mz.outputs[0], cb.inputs[i]) for i in range(3)]; L.new(cb.outputs[0], dv.inputs[1])
cl = noise(t, .55, 11, dv.outputs[0], .62, (.55, 1.5, 1)); den = ramp(t, cl, [(.44, (0, 0, 0)), (.55, (.38, .38, .38)), (.70, (.95, .95, .95))]); hz = ramp(t, sp.outputs[2], [(.03, (0, 0, 0)), (.16, (1, 1, 1))]); mu = N.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = 1; L.new(den, mu.inputs[6]); L.new(hz, mu.inputs[7])
bg = N.new('ShaderNodeBackground'); L.new(sky.outputs[0], bg.inputs[0]); SKY = .30; bg.inputs[1].default_value = SKY
cb2 = N.new('ShaderNodeBackground'); cb2.inputs[0].default_value = (1.0, .80, .64, 1); cb2.inputs[1].default_value = 1.5; ms = N.new('ShaderNodeMixShader'); L.new(mu.outputs[2], ms.inputs[0]); L.new(bg.outputs[0], ms.inputs[1]); L.new(cb2.outputs[0], ms.inputs[2]); o = N.new('ShaderNodeOutputWorld'); L.new(ms.outputs[0], o.inputs[0])
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 9.5; sd.color = (1, .70, .42); sd.angle = math.radians(.9); so = bpy.data.objects.new('sun', sd); S.collection.objects.link(so); so.rotation_euler = Vector((-math.sin(SUN_AZ) * math.cos(SUN_EL), math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL))).to_track_quat('Z', 'Y').to_euler()

cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, 0, EYE); cam.rotation_euler = (math.pi / 2, 0, 0); cd.clip_end = 20000; cd.clip_start = .05; r = S.render
PATCH = {10: (-7, 16, -11, 7.2), 25: (-3.2, 10, -4.6, 3), 50: (-1.8, 6, -2.4, 1.6)}
def pano(l0, l1, a0, a1, W, H):
    cd.type = 'PANO'
    for o in (cd, getattr(cd, 'cycles', cd)):
        try: o.panorama_type = 'EQUIRECTANGULAR'; o.longitude_min, o.longitude_max, o.latitude_min, o.latitude_max = map(math.radians, (l0, l1, a0, a1)); print('pano on', o)
        except AttributeError: pass
    r.resolution_x, r.resolution_y = W, H
if WHAT == 'base': pano(-39, 39, -37, 41, WIDTH, WIDTH)
elif WHAT == 'inset': pano(-16, 16, -21, 19, WIDTH, WIDTH * 5 // 4)
elif WHAT == 'patch': b = PATCH[int(DIST)]; pano(*b, WIDTH, round(WIDTH * (b[3] - b[2]) / (b[1] - b[0])))
elif WHAT == 'env': pano(-180, 180, -90, 90, WIDTH, WIDTH // 2)
elif WHAT == 'close': cam.location = (1.15, DIST - 3.5, 1.95); cam.rotation_euler = (math.pi / 2 - .1, 0, .318); cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(34); r.resolution_x, r.resolution_y = WIDTH, int(WIDTH / .62)
else: cam.rotation_euler = (math.pi / 2 - .02, 0, 0); cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(40); r.resolution_x, r.resolution_y = WIDTH, int(WIDTH / .7)
r.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; r.use_persistent_data = False; c.use_auto_tile = True; c.tile_size = 1024
S.view_settings.view_transform = 'AgX'
for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: S.view_settings.look = lk; break
    except TypeError: pass
S.view_settings.exposure = -.15
r.image_settings.file_format = 'HDR' if WHAT == 'env' else 'PNG'
r.filepath = OUT; import time; t0 = time.time(); bpy.ops.render.render(write_still=True); print('done', WHAT, round(time.time() - t0), 's')
