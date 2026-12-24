# Paints the close-up materials: bow wood, leather, feather, cloth. Colour, bumps and shine for each.
import numpy as np, cv2, math
O = '/home/claude/handbow/www/art/'; rng = np.random.default_rng(5)
def tnoise(h, w, fy, fx, o=5, g=.55, seed=0):
    """Cloudy noise that repeats without a seam."""
    r = np.random.default_rng(seed); s = np.zeros((h, w), np.float32); a = 1; t = 0
    for i in range(o):
        ny, nx = max(2, int(fy * 2 ** i)), max(2, int(fx * 2 ** i))
        if ny > h or nx > w: break
        n = r.random((ny, nx)).astype(np.float32); n = np.pad(n, 2, mode='wrap'); sy, sx = h / ny, w / nx; b = cv2.resize(n, (round((nx + 4) * sx), round((ny + 4) * sy)), interpolation=cv2.INTER_CUBIC); y, x = round(2 * sy), round(2 * sx); s += a * b[y:y + h, x:x + w]; t += a; a *= g
    return s / t
def mixc(a, b, t): t = np.clip(t, 0, 1)[..., None]; return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * .5 + .5
def save(n, im, q=88): im = (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8); cv2.imwrite(O + n + '.webp', im[..., [2, 1, 0, 3][:im.shape[-1]]] if im.ndim == 3 else im, [cv2.IMWRITE_WEBP_QUALITY, q])

# ---- bow: u goes round the limb (a quarter turn is the side you see), v from tip to tip
H, W = 2048, 512; v, u = np.mgrid[0:H, 0:W].astype(np.float32); u /= W; s = (v / H) * 2 - 1; a = np.abs(s); L = .47; y = s * L
belly = np.clip(np.sin(u * 2 * np.pi), -1, 1); across = np.cos(u * 2 * np.pi); warp = tnoise(H, W, 5, 3, 4, .5, 1) - .5; fib = tnoise(H, W, 9, 90, 3, .7, 2); fine = tnoise(H, W, 40, 200, 2, .7, 3)
ring = .5 + .5 * np.sin((across * 6 + warp * 13 + s * 5) * 2 * math.pi * .8); ring = ring ** 2.2
yew = mixc((.93, .62, .29), (.60, .27, .085), ring * .62 + (fib - .5) * 1.1 + .16); yew = yew * (1 + (fine - .5) * .5)[..., None]
wal = mixc((.36, .18, .085), (.135, .058, .028), ring * .55 + (fib - .5) * 1.4 + .3) * (1 + (fine - .5) * .6)[..., None]
horn = mixc((.09, .075, .07), (.24, .19, .16), tnoise(H, W, 8, 14, 5, .6, 4) * 1.6 - .5)
lam = np.abs(belly); im = np.where((belly > -.12)[..., None], yew, horn); side = (lam < .5); band = (belly * 7).astype(int); im = np.where((side & (band % 2 == 0))[..., None], wal * 1.1, im); im = np.where((side & (np.abs(belly - .02) < .055))[..., None], np.array([.86, .75, .55]), im)
ris = ss(.27, .22, a); im = mixc(im, wal, ris); tip = ss(.905, .915, a); bone = mixc((.88, .82, .68), (.60, .48, .32), tnoise(H, W, 14, 20, 5, .6, 6) * 1.7 - .55); im = im * (1 - tip[..., None]) + bone * tip[..., None]
rough = np.full((H, W), .34, np.float32) + (fib - .5) * .22; hgt = (fib - .5) * .35 + ring * .04; metal = np.zeros((H, W), np.float32)
def thread(c, w, col, met=0):
    global im, rough, hgt, metal
    k = np.abs(a - c) < w; p = .5 + .5 * np.cos((a - c) * L * 2 * np.pi / .00125 + u * 2 * np.pi); im = np.where(k[..., None], np.array(col) * (.45 + .75 * p)[..., None], im); rough = np.where(k, .42, rough); hgt = np.where(k, .8 + p * .7, hgt); metal = np.where(k, met, metal)
for c, w in ((.235, .012), (.29, .005), (.9, .010), (.872, .003)): thread(c, w, (.78, .52, .16), .75)
thread(.262, .010, (.42, .05, .045))
wear = ss(.62, .78, tnoise(H, W, 10, 6, 5, .6, 9)); im = im * (1 + wear * .16)[..., None]; rough = np.clip(rough + wear * .16, .12, 1)
save('bow', im ** (1 / 1.0)); save('bow_n', normal(cv2.GaussianBlur(hgt, (3, 3), 0), 1.5), 90); save('bow_r', np.stack([np.zeros_like(rough), rough, metal], -1))

# ---- leather: pebbles, creases, wear
Z = 512; P = rng.random((900, 2)) * Z; yy, xx = np.mgrid[0:Z, 0:Z].astype(np.float32); d1 = np.full((Z, Z), 1e9, np.float32); d2 = d1.copy()
for px, py in P:
    dx = np.abs(xx - px); dx = np.minimum(dx, Z - dx); dy = np.abs(yy - py); dy = np.minimum(dy, Z - dy); d = dx * dx + dy * dy; d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
cell = np.clip((np.sqrt(d2) - np.sqrt(d1)) / 6, 0, 1); cr = np.abs(tnoise(Z, Z, 4, 5, 5, .55, 12) - .5); crease = ss(.035, 0, cr); mot = tnoise(Z, Z, 3, 3, 5, .6, 13); hl = cell ** .6 - crease * .6 + (mot - .5) * .4
lea = mixc((.52, .27, .115), (.74, .44, .215), mot * 1.8 - .4) * (.84 + .17 * cell ** .5 - .16 * crease)[..., None]; save('leather', lea); save('leather_n', normal(cv2.GaussianBlur(hl, (3, 3), 0), 1.35), 90); save('leather_r', np.stack([np.zeros((Z, Z)), np.clip(.56 + .2 * (1 - cell) + .22 * (mot - .5) + crease * .15, 0, 1), np.zeros((Z, Z))], -1))

# ---- feather: quill along the bottom, barbs swept back, a few splits. White, tinted in the game
h, w = 256, 768; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); t = xx / w; up = 1 - yy / h; prof = np.where(t < .72, .97 * np.sin(np.clip(t / .72, 0, 1) * np.pi / 2) ** .75, .97 * (1 - ss(.72, 1.0, t) ** 1.6)); prof = prof + (tnoise(h, w, 2, 60, 2, .5, 20) - .5) * .05
q = xx - up * 150; barb = .5 + .5 * np.sin(q * .85 + 1.5 * tnoise(h, w, 4, 20, 3, .5, 21) * 6); col = .70 + .22 * barb + .16 * (tnoise(h, w, 3, 40, 3, .5, 22) - .5); al = ss(prof + .012, prof - .012, up)
for c in (190, 400, 545): k = np.exp(-((q - c + up * 14) / (1 + up * 5)) ** 2) * ss(.35, .6, up); al = al * (1 - k); col = col * (1 - .4 * k)
bars = ss(.35, .7, .5 + .5 * np.sin((t * 5.2 + up * .5) * 2 * np.pi)); col = col * (1 - .34 * bars); rib = ss(.075, .045, up); col = col * (1 - rib) + rib * .92; save('feather', np.dstack([col, col, col, al]), 90)

# ---- pennant cloth
h, w = 768, 256; im = np.zeros((h, w, 3), np.float32) + np.array([.42, .035, .04]); g = np.array([.86, .60, .20]); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); cv2.rectangle(im, (12, 12), (w - 13, h * 2), g.tolist(), 5, cv2.LINE_AA)
c = (w // 2, 270); [cv2.circle(im, c, r, g.tolist(), 7, cv2.LINE_AA) for r in (76, 48)]; cv2.circle(im, c, 19, g.tolist(), -1, cv2.LINE_AA)
for sx in (-1, 1): p = (c[0] - sx * 84, c[1] + 200); q = (c[0] + sx * 84, c[1] - 200 + 60); cv2.line(im, p, q, g.tolist(), 6, cv2.LINE_AA); d = np.array(q) - p; d = d / np.linalg.norm(d); n = np.array([-d[1], d[0]]); cv2.fillPoly(im, [np.int32([q + d * 26, q + n * 11, q - n * 11])], g.tolist(), cv2.LINE_AA); [cv2.line(im, tuple(np.int32(p + d * k)), tuple(np.int32(p + d * (k - 14) + n * 15 * e)), g.tolist(), 4, cv2.LINE_AA) for k in (12, 24, 36) for e in (-1, 1)]
wv = .88 + .12 * np.sin(xx * 1.6) * np.sin(yy * 1.6); im = im * (wv * (.8 + .4 * tnoise(h, w, 6, 3, 5, .6, 30)))[..., None]; edge = h - 130 + np.abs(xx - w / 2) * .95 * 1 - 0; edge = h - 8 - (1 - np.abs(xx - w / 2) / (w / 2)) * 118 + (rng.random((1, w)) - .5) * 9; al = (yy < edge).astype(np.float32); save('banner', np.dstack([im, al]))
