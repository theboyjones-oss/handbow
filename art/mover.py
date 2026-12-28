# The rolling target for the moving round, as cut-outs with clear backgrounds, lit like the range.
# python mover.py <cart|rail|wheel|shadow> <width> <samples> <file> <10|25|50>
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boxes import SPAN, box as frame
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'range.py')).read()
cut = lambda a, b: src[src.index(a):src.index(b)]
exec(compile(src[:src.index("grid('hills'")], 'range', 'exec'))
timb = cut("oak = lambda t", "for s in (-1, 1):\n    pts ="); hays = cut("strawc = lambda t", "for (x, y, r, a) in [(-3.6"); exec(timb + hays)
for o in list(S.collection.objects): o.visible_camera = False
floor = [o for o in S.collection.objects]
tgt = cut("if DIST:\n", "    gz = 0; log(")
if WHAT in ('cart', 'shadow'):
    exec(tgt)
    cl = lambda a, b, r: log(tuple(p + (q - p) * max(0, (.33 - a[2]) / (b[2] - a[2])) for p, q in zip(a, b)), b, r)      # the easel stands on the deck
    cl((-.84, DIST + .16, -.15), (-.17, DIST + .30, 2.52), .044); cl((.84, DIST + .16, -.15), (.17, DIST + .30, 2.52), .044); cl((.02, DIST + 1.35, -.15), (0, DIST + .33, 2.5), .042); log((-.86, DIST + .12, .615), (.86, DIST + .12, .60), .046); log((-.62, DIST + .245, 1.42), (.62, DIST + .245, 1.44), .034)
plank = surface('plank', lambda t: ramp(t, noise(t, 6, 9, stretch=(.12, 1, 1)), [(.25, (.075, .05, .032)), (.5, (.21, .145, .092)), (.78, (.36, .275, .185))]), .85, lambda t: noise(t, 13, 9, stretch=(.1, 1, 1)), .012, .2)
iron2 = surface('iron2', lambda t: ramp(t, noise(t, 30, 5), [(.3, (.03, .028, .026)), (.7, (.13, .085, .055))]), .5, spec=.5)
def box(x0, x1, y0, y1, z0, z1, m=plank, n=1):
    j = lambda: (R() - .5) * .006; V = [(x + j(), y + j(), z + j()) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; o = mesh('box', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m); b = o.modifiers.new('b', 'BEVEL'); b.width = .006; b.segments = 2; return o
Y0, Y1 = DIST + .06, DIST + 1.32
if WHAT in ('cart', 'shadow'):
    for i in range(6): y = Y0 + (Y1 - Y0) * i / 6; box(-1.02 + (R() - .5) * .03, 1.02 + (R() - .5) * .03, y + .006, y + (Y1 - Y0) / 6 - .006, .315, .35)
    box(-1.05, 1.05, Y0 - .035, Y0 + .02, .205, .335); box(-1.05, 1.05, Y1 - .02, Y1 + .035, .205, .335)
    for x in (-.86, .86): box(x - .045, x + .045, Y0, Y1, .22, .315)
    for x in (-.97, -.35, .35, .97):
        v, f, u = tube([(x, Y0 - .034, .27), (x, Y0 - .044, .27), (x, Y0 - .047, .27)], [.013, .012, .004], 10); mesh('bolt', v, f, iron2, sm=True)
def wheel(cx, cy, cz, r=.155):
    th = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    def ring(r0, r1, w, m): V = [(cx + q * math.cos(t), cy + s * w, cz + q * math.sin(t)) for q, s in ((r0, -1), (r1, -1), (r1, 1), (r0, 1)) for t in th]; mesh('w', V, [(a * 48 + j, a * 48 + (j + 1) % 48, ((a + 1) % 4) * 48 + (j + 1) % 48, ((a + 1) % 4) * 48 + j) for a in range(4) for j in range(48)], m)
    ring(r - .012, r, .026, iron2); ring(r - .040, r - .012, .023, plank); ring(.001, .034, .032, plank); ring(.001, .014, .040, iron2)
    for k in range(8): a = k * math.pi / 4 + .2; log((cx + .03 * math.cos(a), cy, cz + .03 * math.sin(a)), (cx + (r - .03) * math.cos(a), cy, cz + (r - .03) * math.sin(a)), .0095, n=4, wob=.0005)
if WHAT == 'wheel': wheel(0, Y0 - .06, .27)
if WHAT == 'shadow': [wheel(x, Y0 - .06, .27) for x in (-.70, .70)]
if WHAT == 'cart': [wheel(x, Y1 - .05, .27) for x in (-.70, .70)]          # the far pair; the near pair turn in the game
if WHAT == 'rail':
    H = SPAN[int(DIST)] + 1.45; Q = (2 * H + .005) / 3
    for y in (Y0 - .06, Y1 - .05):
        for a in range(3): box(-H + a * Q, -H + (a + 1) * Q - .008, y - .045, y + .045, .035, .112)
        for x in np.arange(-H + .05, H - .04, .55): v, f, u = tube([(x, y, .11), (x, y, .118), (x, y, .121)], [.011, .010, .003], 8); mesh('nail', v, f, iron2, sm=True)
    for x in np.linspace(-H + .15, H - .15, round(H * 2.6)): box(x - .07, x + .07, Y0 - .28, Y1 + .18, -.03, .045)
    for x in (-H + .03, H - .03): box(x - .06, x + .06, Y0 - .13, Y0 + .02, 0, .36); box(x - .06, x + .06, Y1 - .12, Y1 + .02, 0, .36); log((x, Y0 - .12, .30), (x, Y1 + .05, .30), .05)
exec(cut("w = bpy.data.worlds.new('w')", "if WHAT == 'base'"))
if WHAT == 'wheel': cam.location = (0, DIST - 3, .27); cd.sensor_fit = 'VERTICAL'; cd.type = 'ORTHO'; cd.ortho_scale = .34; r.resolution_x = r.resolution_y = WIDTH
else: b = frame(WHAT, int(DIST)); pano(*b, WIDTH, round(WIDTH * (b[3] - b[2]) / (b[1] - b[0])))
if WHAT in ('shadow', 'rail'):
    for o in floor: o.hide_render = True
    c0 = mesh('catch', [(-30, 10, .03), (40, 10, .03), (40, 60, .03), (-30, 60, .03)], [(0, 1, 2, 3)], surface('g', (.10, .12, .04), 1)); c0.is_shadow_catcher = True
if WHAT == 'shadow':
    for o in S.collection.objects:
        if o is not c0 and o.type == 'MESH': o.visible_camera = False
r.film_transparent = True; r.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; S.view_settings.view_transform = 'AgX'
for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: S.view_settings.look = lk; break
    except TypeError: pass
S.view_settings.exposure = -.15; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = OUT; bpy.ops.render.render(write_still=True); print('done', WHAT)
