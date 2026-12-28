# Turns the finished renders into the game's pictures: a light grade, plus a map of which bits are leaves that can stir.
import cv2, numpy as np, shutil, os, sys
O = '/home/claude/handbow/www/art/'
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def grade(i):
    f = i.astype(np.float32) / 255; l = f.mean(-1, keepdims=True); f = l + (f - l) * 1.16; f = f * np.array([.955, 1.0, 1.05], np.float32) + np.array([.012, .006, 0], np.float32); f = np.clip(f, 0, 1); f = f + .10 * f * (1 - f) * (2 * f - 1) * 2 + .035 * f * (1 - f); return np.clip(f, 0, 1)
def ink(f, k): l = f.mean(-1, keepdims=True); return np.clip(f + (f - l) * .38 * k - .03 * k * (1 - l), 0, 1)      # fresher colour on the target paper
def write(n, f, q): cv2.imwrite(O + n + '.webp', (f * 255 + np.random.default_rng(1).random(f.shape)).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/r/'
if os.path.exists(SRC + 'close.png'): write('close', ink(grade(cv2.imread(SRC + 'close.png')), 1), 86)
for d, (l0, l1, a0, a1) in {10: (-7, 16, -11, 7.2), 25: (-3.2, 10, -4.6, 3), 50: (-1.8, 6, -2.4, 1.6)}.items():
    p = f'{SRC}p{d}.png'
    if not os.path.exists(p): continue
    f = grade(cv2.imread(p)); h, w = f.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; r = np.hypot(l0 + xx / w * (l1 - l0), a1 - yy / h * (a1 - a0) - np.degrees(np.arctan2(-.25, d))) / np.degrees(.61 / d); write(f'target_{d}', ink(f, ss(1.04, .98, r)[..., None]), 88)
for src, out, a0, a1 in (('base', 'range', -37, 41), ('inset', 'range_near', -21, 19)):
    if not os.path.exists(SRC + src + '.png'): print('no', src); continue
    f = grade(cv2.imread(SRC + src + '.png')); write(out, f, 86 if src == 'inset' else 80)
    h, w = f.shape[:2]; lat = np.linspace(a1, a0, h)[:, None]; b, g, r = f[..., 0], f[..., 1], f[..., 2]; warm = np.maximum(r, g) - b; leaf = ss(.12, .26, warm) * ss(1.2, 3.5, lat); grass = ss(.03, .14, g - b) * ss(-3.5, -8, lat) * .55
    m = np.clip(leaf + grass, 0, 1); m = cv2.resize(m, (256, 256 * h // w), interpolation=cv2.INTER_AREA); m = cv2.GaussianBlur(m, (0, 0), 2.2); cv2.imwrite(O + out + '_m.webp', (m * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
if os.path.exists('/tmp/r/env.hdr'): shutil.copy('/tmp/r/env.hdr', O + 'sky.hdr')
# The rolling target: cut-outs, saved with their edges already blended so no dark fringe shows.
M = sys.argv[2] if len(sys.argv) > 2 else '/tmp/m/'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from boxes import box
for name, n, d in [('wheel', 'wheel', 25)] + [(f'{n}{d}', n, d) for n in ('cart', 'rail', 'shadow') for d in (10, 25, 50)]:
    if not os.path.exists(M + name + '.png'): continue
    i = cv2.imread(M + name + '.png', cv2.IMREAD_UNCHANGED); i = i.astype(np.float32) / (65535 if i.dtype == np.uint16 else 255); a = i[..., 3:]; f = grade((i[..., :3] * 255).astype(np.uint8)); h, w = a.shape[:2]
    if n == 'cart': l0, l1, a0, a1 = box(n, d); yy, xx = np.mgrid[0:h, 0:w]; r = np.hypot(l0 + xx / w * (l1 - l0), a1 - yy / h * (a1 - a0) - np.degrees(np.arctan2(-.25, d))) / np.degrees(.61 / d); f = ink(f, ss(1.04, .98, r)[..., None])
    if n in ('rail', 'wheel'): f = f * .86
    if n == 'shadow': x = np.linspace(0, 1, w)[None, :, None]; a = a * ss(0, .04, x) * ss(1, .93, x); f = f * 0 + np.array([.05, .07, .05], np.float32)
    cv2.imwrite(O + 'mover_' + name + '.webp', (np.concatenate([f * a, a], -1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90 if n != 'shadow' else 80])
