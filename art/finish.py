# Turns the finished renders into the game's pictures: a light grade, plus a map of which bits are leaves that can stir.
import cv2, numpy as np, shutil, os, sys
O = '/home/claude/handbow/www/art/'
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def grade(i):
    f = i.astype(np.float32) / 255; l = f.mean(-1, keepdims=True); f = l + (f - l) * 1.16; f = f * np.array([.955, 1.0, 1.05], np.float32) + np.array([.012, .006, 0], np.float32); f = np.clip(f, 0, 1); f = f + .10 * f * (1 - f) * (2 * f - 1) * 2 + .035 * f * (1 - f); return np.clip(f, 0, 1)
for src, out, a0, a1 in (('base', 'range', -37, 41), ('inset', 'range_near', -21, 19), ('close', 'close', 0, 0)):
    p = f'/tmp/r/{src}.png'
    if not os.path.exists(p): print('no', src); continue
    f = grade(cv2.imread(p))
    if src != 'base':      # fresher ink on the target paper
        h, w = f.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; k = ss(2.35, 2.1, np.hypot((xx / w - .5) * 32, 19 - yy / h * 40 + .8))[..., None] if src == 'inset' else 1; l = f.mean(-1, keepdims=True); f = np.clip(f + (f - l) * .38 * k - .03 * k * (1 - l), 0, 1)
    u = (f * 255 + np.random.default_rng(1).random(f.shape) - .0).astype(np.uint8); cv2.imwrite(O + out + '.webp', u, [cv2.IMWRITE_WEBP_QUALITY, 86 if src != 'base' else 80])
    if src == 'close': continue
    h, w = f.shape[:2]; lat = np.linspace(a1, a0, h)[:, None]; b, g, r = f[..., 0], f[..., 1], f[..., 2]; sat = f.max(-1) - f.min(-1); warm = np.maximum(r, g) - b; leaf = ss(.12, .26, warm) * ss(-.5, 2.5, lat); grass = ss(.03, .14, g - b) * ss(-2.5, -6, lat) * .55
    m = np.clip(leaf + grass, 0, 1); m = cv2.resize(m, (256, 256 * h // w), interpolation=cv2.INTER_AREA); m = cv2.GaussianBlur(m, (0, 0), 2.2)
    if src == 'inset': x = np.linspace(-16, 16, 256)[None]; y = np.linspace(a1, a0, m.shape[0])[:, None]; m *= 1 - ss(5.4, 3.6, np.maximum(np.abs(x) * 1.15, np.abs(y + .8)))      # the target stays put
    cv2.imwrite(O + out + '_m.webp', (m * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
if os.path.exists('/tmp/r/env.hdr'): shutil.copy('/tmp/r/env.hdr', O + 'sky.hdr')
