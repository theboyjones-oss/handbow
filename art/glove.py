# Dresses the WebXR generic hand as an archer's glove with a cuff and sleeve, one file per hand.
import bpy, sys, math, numpy as np
for side in ('left', 'right'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'/tmp/a/package/dist/profiles/generic-hand/{side}.glb')
    for o in list(bpy.data.objects):
        if o.type not in ('MESH', 'ARMATURE') or o.name.startswith('Icos'): bpy.data.objects.remove(o)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); h = next(o for o in bpy.data.objects if o.type == 'MESH'); print(side, [tuple(round(v, 3) for v in c) for c in (h.bound_box[0], h.bound_box[6])], h.matrix_world.translation[:], arm.matrix_world.to_euler()[:])
    bpy.context.view_layer.objects.active = h; h.select_set(True); sub = h.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; h.modifiers.move(len(h.modifiers) - 1, 0); bpy.ops.object.modifier_apply(modifier='sub'); me = h.data
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.array([v.normal[:] for v in me.vertices]); co += no * .0011; me.vertices.foreach_set('co', co.ravel()); me.update()
    W = arm.data.bones['wrist'].head_local; M = np.array(h.matrix_world); print('verts', len(co), 'z', co[:, 2].min(), co[:, 2].max(), co[co[:, 2] > .05].min(0), co[co[:, 2] > .05].max(0))
    end = co[co[:, 2] > co[:, 2].max() - .012]; c0 = (end.min(0) + end.max(0)) / 2; r0 = (end.max(0) - end.min(0)) / 2; z0 = float(co[:, 2].max()); print('wrist end', c0, r0)
    N = 40; th = np.linspace(0, 2 * math.pi, N, endpoint=False)
    def shell(rings, name, mat, col, uvk):
        V, F, U, C = [], [], [], []
        for i, (z, g, cc) in enumerate(rings):
            for j, t in enumerate(th): wob = 1 + .02 * math.sin(3 * t + i) ; V.append((c0[0] + (r0[0] + g) * math.cos(t) * wob, c0[1] + (r0[1] + g) * math.sin(t) * wob, z0 + z)); U.append((j / N * uvk[0], i * uvk[1])); C.append((*[q * cc for q in col], 1))
        for i in range(len(rings) - 1):
            for j in range(N): F.append((i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j))
        m = bpy.data.meshes.new(name); m.from_pydata(V, [], F); m.update(); uv = m.uv_layers.new(name='UVMap'); [setattr(uv.data[l.index], 'uv', U[l.vertex_index]) for l in m.loops]; ca = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.array(C, np.float32).ravel()); m.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.materials.append(mat); g = o.vertex_groups.new(name='wrist'); g.add(range(len(V)), 1, 'REPLACE'); return o
    lea = me.materials[0]; lea.name = 'leather'; wool = bpy.data.materials.new('wool'); thr = bpy.data.materials.new('thread')
    # colour: the three drawing fingers have darker, thicker tips
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); k = np.zeros(len(co)); names = {g.index: g.name for g in h.vertex_groups}
    for v in me.vertices:
        for g in v.groups:
            n = names[g.group]
            if n.split('-')[0] in ('index', 'middle', 'ring') and ('tip' in n or 'distal' in n): k[v.index] += g.weight
    k = np.clip((k - .35) * 6, 0, 1)[:, None]; C = np.ones((len(co), 4), np.float32); C[:, :3] = (1 - k) * np.array([1, 1, 1]) + k * np.array([.36, .30, .27]); ca.data.foreach_set('color', C.ravel())
    cuff = shell([(-.030, .0005, .8), (-.0285, .0028, .75), (-.022, .0038, .95), (-.010, .0032, 1), (.006, .0045, 1), (.022, .0085, 1), (.038, .0135, 1), (.048, .0165, .95), (.050, .0195, .55), (.054, .0208, .55), (.058, .0195, .55), (.0585, .0165, .5), (.050, .0140, .3), (.030, .0080, .2)], 'cuff', lea, (.80, .70, .62), (2, .12))
    slv = shell([(.020, .001, .3), (.045, .0085, .55), (.075, .0125, .9), (.11, .0135, 1), (.15, .0165, 1), (.21, .019, 1), (.28, .022, 1), (.36, .025, 1), (.46, .028, 1)], 'sleeve', wool, (.075, .10, .07), (3, .3))
    V, F = [], []
    for g, z in ((.0172, .044), (.0050, -.0265 + .012)):
        for j in range(30):
            t = (j + .5) / 30 * 2 * math.pi; e = .06; p = [np.array([c0[0] + (r0[0] + g) * math.cos(t + q) * 1.0, c0[1] + (r0[1] + g) * math.sin(t + q) * 1.0, z0 + z]) for q in (-e, e)]; n = np.array([math.cos(t), math.sin(t), 0]); zz = np.array([0, 0, .0011]); b = len(V); V += [p[0] - zz, p[1] - zz, p[1] + zz, p[0] + zz, p[0] - zz + n * .0014, p[1] - zz + n * .0014, p[1] + zz + n * .0014, p[0] + zz + n * .0014]; F += [(b + 4, b + 5, b + 6, b + 7), (b, b + 1, b + 5, b + 4), (b + 2, b + 3, b + 7, b + 6), (b + 1, b + 2, b + 6, b + 5), (b + 3, b, b + 4, b + 7)]
    m = bpy.data.meshes.new('st'); m.from_pydata([tuple(v) for v in V], [], F); m.uv_layers.new(name='UVMap'); c = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.tile([.80, .70, .50, 1], len(V)).astype(np.float32)); st = bpy.data.objects.new('st', m); bpy.context.scene.collection.objects.link(st); m.materials.append(thr); st.vertex_groups.new(name='wrist').add(range(len(V)), 1, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in (cuff, slv, st, h)]
    for o in (cuff, slv, st): o.matrix_world = h.matrix_world
    bpy.context.view_layer.objects.active = h; bpy.ops.object.join(); me = h.data
    # soft shading in the creases, baked in
    ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ao; S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 48; w = bpy.data.worlds.new('w'); S.world = w; w.light_settings.distance = .03
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); n = len(me.vertices); A = np.empty(n * 4, np.float32); me.color_attributes['AO'].data.foreach_get('color', A); C = np.empty(n * 4, np.float32); me.color_attributes['Col'].data.foreach_get('color', C); A, C = A.reshape(-1, 4), C.reshape(-1, 4); print('ao', A[:, 0].min(), A[:, 0].mean()); C[:, :3] *= (.22 + .78 * np.clip(A[:, :3], 0, 1) ** 1.2); me.color_attributes['Col'].data.foreach_set('color', C.ravel()); me.color_attributes.remove(me.color_attributes['AO']); me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = 0
    p = f'/home/claude/handbow/www/art/glove_{side}.glb'; bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_yup=True, export_tangents=False)
