// The range, the bow and the player's own hand, drawn with three.js.
import * as T from 'three';

export const DIST = 18, FACE = 0.61, TY = 1.35, EYE = 1.6;
const V = (x, y, z) => new T.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20], [0, 5], [0, 17], [5, 9], [9, 13], [13, 17], [1, 5]];

const flat = (c, o) => new T.MeshLambertMaterial({ color: c, flatShading: true, ...o });

function faceTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 1024, 1024);
  const col = ['#fbfbf8', '#fbfbf8', '#23262b', '#23262b', '#2f9bd8', '#2f9bd8', '#e23a3f', '#e23a3f', '#ffd12e', '#ffd12e'];
  for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(512, 512, 504 * (1 - i / 10), 0, 7); g.fillStyle = col[i]; g.fill(); g.lineWidth = 2.5; g.strokeStyle = i === 3 ? '#fbfbf8' : '#1c1f24'; g.stroke(); }
  g.beginPath(); g.arc(512, 512, 25, 0, 7); g.lineWidth = 2; g.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

function strawTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'), r = rnd(7);
  g.fillStyle = '#c9a65a'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 1500; i++) { g.strokeStyle = ['#e2c67e', '#a98643', '#d5b468', '#8f6f35'][i & 3]; g.globalAlpha = 0.55; const x = r() * 512, y = r() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + r() * 26, y + r() * 5 - 2.5); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

export function makeArrow(scale = 1) {
  const g = new T.Group(), L = 0.74;
  const rod = (r, l, z, m) => { const q = new T.Mesh(new T.CylinderGeometry(r, r, l, 8), m); q.rotation.x = Math.PI / 2; q.position.z = z; g.add(q); return q; };
  rod(0.0034 * scale, L, -L / 2, flat(0xe9d9b0)); rod(0.0042 * scale, 0.012, -0.004, flat(0xffd12e)); rod(0.0039 * scale, 0.05, -0.15, flat(0x1d3557));
  const tip = new T.Mesh(new T.ConeGeometry(0.0055 * scale, 0.03, 8), flat(0x8b949e)); tip.rotation.x = -Math.PI / 2; tip.position.z = -L - 0.013; g.add(tip);
  for (let i = 0; i < 3; i++) {
    const s = new T.BufferGeometry(); const h = 0.021 * scale;
    s.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.022, 0, h, -0.03, 0, 0, -0.115, 0, h, -0.03, 0, h * 0.75, -0.075, 0, 0, -0.115], 3)); s.computeVertexNormals();
    const f = new T.Mesh(s, new T.MeshLambertMaterial({ color: i ? 0xe23a3f : 0xffd12e, side: T.DoubleSide })); const p = new T.Group(); p.add(f); p.rotation.z = i * Math.PI * 2 / 3; g.add(p);
  }
  return g;
}

/** A limb whose corners are moved every frame, so it really bends. */
class Limb {
  constructor(sign, mat) {
    this.n = 16; this.sign = sign; const n = this.n, idx = [];
    this.pos = new Float32Array((n + 1) * 4 * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; if (sign > 0) idx.push(a, b, a + 4, b, b + 4, a + 4); else idx.push(a, a + 4, b, b, a + 4, b + 4); }
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.g.setIndex(idx);
    this.mesh = new T.Mesh(this.g, mat); this.mesh.frustumCulled = false; this.tip = V(0, 0, 0);
  }
  bend(p) {
    // Root on the riser, belly curve, then the recurve flick at the tip.
    const A = [0.09, -0.004], B = [lerp(0.235, 0.215, p), lerp(-0.075, -0.045, p)], C = [lerp(0.355, 0.32, p), lerp(0.055, 0.12, p)], D = [lerp(0.43, 0.385, p), lerp(0.03, 0.135, p)];
    const at = t => { const u = 1 - t; return [0, 1].map(k => u * u * u * A[k] + 3 * u * u * t * B[k] + 3 * u * t * t * C[k] + t * t * t * D[k]); };
    for (let i = 0; i <= this.n; i++) {
      const t = i / this.n, q = at(t), r = at(Math.min(1, t + 0.02)), s = at(Math.max(0, t - 0.02));
      let ty = r[0] - s[0], tz = r[1] - s[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
      const w = lerp(0.0165, 0.0065, t * t), h = lerp(0.0065, 0.0034, t), c = [[-w, -h], [w, -h], [w, h], [-w, h]];
      for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3; this.pos[o] = c[k][0] + 0.03 * (1 - t) ** 2; this.pos[o + 1] = this.sign * (q[0] - tz * c[k][1]); this.pos[o + 2] = q[1] + ty * c[k][1]; }
    }
    this.tip.set(0, this.sign * (at(0.97)[0]), at(0.97)[1] + 0.004);
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}

class Glove {
  constructor() {
    this.g = new T.Group(); const soft = c => new T.MeshLambertMaterial({ color: c, transparent: true }); this.leather = soft(0xb98350); this.tabs = soft(0x6e4426); this.cuffs = soft(0xc92f36);
    this.bones = BONES.map((b, i) => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 14), this.leather); this.g.add(m); return m; });
    this.balls = Array.from({ length: 21 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(1, 16, 12), i % 4 === 0 && i ? this.tabs : this.leather); this.g.add(m); return m; });
    // The palm is one padded slab, so it looks like a glove and not a bundle of sticks.
    const I = []; for (let i = 1; i < 5; i++) I.push(0, i, i + 1, 6, 6 + i + 1, 6 + i); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; I.push(i, 6 + i, j, j, 6 + i, 6 + j); }
    this.slab = new T.BufferGeometry(); this.slab.setAttribute('position', new T.BufferAttribute(new Float32Array(36), 3)); this.slab.setIndex(I); this.leather.side = T.DoubleSide; const pm = new T.Mesh(this.slab, this.leather); pm.frustumCulled = false; this.g.add(pm);
    this.cuff = new T.Mesh(new T.CylinderGeometry(0.026, 0.0235, 0.05, 18), this.cuffs); this.g.add(this.cuff);
    this.q = Array.from({ length: 21 }, () => V(0, 0, 0)); this.fresh = true; this.fade = 0;
  }
  /** w: 3D hand points as the camera sees them. Turned round so you see your own hand from behind. */
  set(w, k) {
    if (!w) return;
    for (let i = 0; i < 21; i++) { const n = V(-w[i][0], -w[i][1], w[i][2]); this.fresh ? this.q[i].copy(n) : this.q[i].lerp(n, k); }
    this.fresh = false; const up = V(0, 1, 0);
    this.balls.forEach((b, i) => { b.position.copy(this.q[i]); b.scale.setScalar(i === 0 ? 0.021 : i % 4 === 0 ? 0.0088 : i % 4 === 1 ? 0.0128 : 0.0094); });
    this.bones.forEach((b, i) => {
      const [p, q] = BONES[i], A = this.q[p], B = this.q[q], d = B.clone().sub(A), l = d.length() || 1e-4;
      b.position.copy(A).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(up, d.divideScalar(l)); const r = i > 15 ? 0.0128 : 0.0091; b.scale.set(r, l, r);
    });
    const Q = this.q, nn = Q[5].clone().sub(Q[0]).cross(Q[17].clone().sub(Q[0])).normalize().multiplyScalar(0.0122), P = this.slab.attributes.position;
    [0, 1, 5, 9, 13, 17].forEach((j, i) => { P.setXYZ(i, Q[j].x + nn.x, Q[j].y + nn.y, Q[j].z + nn.z); P.setXYZ(i + 6, Q[j].x - nn.x, Q[j].y - nn.y, Q[j].z - nn.z); }); P.needsUpdate = true; this.slab.computeVertexNormals();
    const dn = Q[0].clone().sub(Q[9]).normalize(); this.cuff.position.copy(Q[0]).addScaledVector(dn, 0.024); this.cuff.quaternion.setFromUnitVectors(up, dn.negate());
  }
  /** Where the string sits: inside the bent first three fingers. */
  hook(out) { out.set(0, 0, 0); for (const i of [7, 11, 15, 6, 10, 14]) out.add(this.q[i]); return out.multiplyScalar(1 / 6); }
}

export class Scene {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.autoClear = false;
    this.pr = Math.min(window.devicePixelRatio || 1, 1.75); r.setPixelRatio(this.pr);
    this.world = new T.Scene(); this.cam = new T.PerspectiveCamera(36, 1, 0.1, 400); this.cam.rotation.order = 'YXZ'; this.cam.position.set(0, EYE, 0);
    this.near = new T.Scene(); this.eye = new T.PerspectiveCamera(56, 1, 0.02, 5);
    this.arrows = []; this.draw = 0; this.kick = 0; this.sway = V(0, 0, 0); this.held = 0; this.grip = V(0, 0, 0); this.free = V(0, -0.3, -0.4);
    this.buildWorld(); this.buildBow(); this.size();
  }

  buildWorld() {
    const w = this.world, r = rnd(42);
    w.fog = new T.Fog(0xd9e4ea, 26, 190);
    // Sky: a cold clear morning, pink low down where the sun is coming up.
    const sky = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.955,.86,.85),vec3(.80,.885,.93),smoothstep(0.,.10,h));c=mix(c,vec3(.44,.66,.83),smoothstep(.08,.6,h));float s=max(dot(n,normalize(vec3(.34,.13,-1.))),0.);c+=vec3(1.,.78,.55)*(pow(s,220.)*.9+pow(s,14.)*.22);gl_FragColor=vec4(c,1.);}' }));
    w.add(sky);
    w.add(new T.HemisphereLight(0xdcebf5, 0x6f8068, 2.1)); const sun = new T.DirectionalLight(0xffe2c4, 2.2); sun.position.set(-3, 6, 7); w.add(sun);

    // Frosted grass, mown into lanes.
    const gc = document.createElement('canvas'); gc.width = gc.height = 512; const g = gc.getContext('2d');
    g.fillStyle = '#7f9f78'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#90ad86'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 9000; i++) { g.fillStyle = ['#dfe9e2', '#6d8e68', '#a9c0a0', '#5f8060'][i & 3]; g.globalAlpha = 0.34; g.fillRect(r() * 512, r() * 512, 1.6, 3 + r() * 7); }
    const gt = new T.CanvasTexture(gc); gt.colorSpace = T.SRGBColorSpace; gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(60, 90); gt.anisotropy = 8;
    const ground = new T.Mesh(new T.PlaneGeometry(240, 360), new T.MeshLambertMaterial({ map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.z = -120; w.add(ground);

    // Hills fading into the haze.
    [[60, 7, 0x8fa99b, 3], [95, 15, 0xa6bcb8, 8], [150, 30, 0xbccdd3, 21]].forEach(([z, h, c, s]) => {
      const pts = [], n = 60, W = z * 2.4, q = rnd(s * 977); const a = q() * 6, b = q() * 6;
      for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * W, y = h * (0.5 + 0.28 * Math.sin(i * 0.23 + a) + 0.16 * Math.sin(i * 0.61 + b)); pts.push(new T.Vector2(x, y)); }
      const sh = new T.Shape([new T.Vector2(-W / 2, -2), ...pts, new T.Vector2(W / 2, -2)]);
      const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: c, fog: false })); m.position.z = -z; w.add(m);
    });

    // Bare-topped firs either side of the range.
    const cone = new T.ConeGeometry(1, 1, 7), N = 46, leaf = new T.InstancedMesh(cone, flat(0xffffff), N * 3), M = new T.Matrix4(), C = new T.Color(); let k = 0;
    for (let i = 0; i < N; i++) {
      const far = i > 15, side = i & 1 ? 1 : -1, z = far ? -34 - r() * 20 : -7 - (i >> 1) * 3.4 - r(), x = far ? (r() - 0.5) * 60 : side * (5.2 + r() * 3.5), h = 3.6 + r() * 3.4, tone = r();
      for (let j = 0; j < 3; j++) { const s = h * (0.27 - j * 0.066); M.compose(V(x, h * (0.28 + j * 0.25), z), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6), V(s, h * 0.42, s)); leaf.setMatrixAt(k, M); leaf.setColorAt(k++, C.setHSL(0.42 + tone * 0.03, 0.2, 0.3 + j * 0.055 + tone * 0.04)); }
    }
    w.add(leaf);

    // Rope and pennants along the shooting line's edges.
    const pen = new T.BufferGeometry(); pen.setAttribute('position', new T.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.32, 0], 3)); pen.computeVertexNormals();
    this.flags = []; const cols = [0xe23a3f, 0xffd12e, 0x2f9bd8, 0xfbfbf8].map(c => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide }));
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const f = new T.Mesh(pen, cols[i % 4]), u = i / 15; f.position.set(s * 2.7, 1.55 - 0.18 * Math.sin((u * 3 % 1) * Math.PI), -4 - u * 15); f.rotation.y = Math.PI / 2 + s * 0.75; w.add(f); this.flags.push(f); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(0.028, 0.035, 1.7, 7), flat(0xf3efe6)); p.position.set(s * 2.7, 0.85, -4 - i * 5); w.add(p); }

    // The target: a straw boss on an easel.
    const t = this.target = new T.Group(), st = strawTexture(); st.repeat.set(6, 1);
    const boss = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.2, 40), [new T.MeshLambertMaterial({ map: st }), new T.MeshLambertMaterial({ map: st }), flat(0xb08d4a)]); boss.rotation.x = Math.PI / 2; boss.position.z = -0.1; t.add(boss);
    const face = new T.Mesh(new T.CircleGeometry(FACE, 64), new T.MeshLambertMaterial({ map: faceTexture() })); face.position.z = 0.004; t.add(face);
    const wood = flat(0x7a5233), leg = (x, z, rx, rz) => { const m = new T.Mesh(new T.BoxGeometry(0.07, 2.35, 0.05), wood); m.position.set(x, -0.3, z); m.rotation.set(rx, 0, rz); t.add(m); };
    leg(-0.42, -0.24, 0.06, -0.2); leg(0.42, -0.24, 0.06, 0.2); leg(0, -0.6, -0.3, 0); const bar = new T.Mesh(new T.BoxGeometry(1.35, 0.07, 0.07), wood); bar.position.set(0, -0.73, -0.12); t.add(bar);
    t.position.set(0, TY, -DIST); w.add(t);
    const sh = document.createElement('canvas'); sh.width = sh.height = 128; const sg = sh.getContext('2d'), gr = sg.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(28,46,40,.62)'); gr.addColorStop(1, 'rgba(28,46,40,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
    const blob = new T.Mesh(new T.PlaneGeometry(2.4, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.set(0.1, 0.012, -DIST - 0.35); w.add(blob);
  }

  buildBow() {
    const n = this.near; n.add(new T.HemisphereLight(0xe6f0f7, 0x77836f, 2.2)); const s = new T.DirectionalLight(0xffe6cc, 2.4); s.position.set(-1, 1.6, 1.2); n.add(s);
    const b = this.bow = new T.Group(); n.add(b);
    const wood = flat(0x7b4a2b), blue = flat(0x1d3557), gold = flat(0xffd12e), red = flat(0xc92f36);
    const X = 0.03, box = (w, h, d, y, z, m, x = X) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); b.add(q); return q; };
    box(0.03, 0.2, 0.026, 0, -0.006, wood); const grip = new T.Mesh(new T.CylinderGeometry(0.0195, 0.021, 0.092, 10), red); grip.position.set(X, -0.052, 0.001); b.add(grip);
    for (let i = 0; i < 5; i++) { const q = new T.Mesh(new T.TorusGeometry(0.0205, 0.0013, 5, 14), wood); q.rotation.x = Math.PI / 2; q.position.set(X, -0.09 + i * 0.019, 0.001); b.add(q); }
    box(0.034, 0.006, 0.03, 0.09, -0.005, gold); box(0.034, 0.006, 0.03, -0.1, -0.005, gold);
    this.up = new Limb(1, blue); this.dn = new Limb(-1, blue); b.add(this.up.mesh, this.dn.mesh);
    this.cords = [0, 1].map(() => { const m = new T.Mesh(new T.CylinderGeometry(0.0013, 0.0013, 1, 6), new T.MeshBasicMaterial({ color: 0xf6f1e4 })); b.add(m); return m; });
    this.arrow = makeArrow(1); this.arrow.position.y = 0.012; b.add(this.arrow); this.arrow.visible = false;
    this.glove = new Glove(); n.add(this.glove.g);
    b.rotation.z = -0.36; b.position.set(0, -0.075, -0.86);
  }

  size() {
    const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false);
    this.cam.aspect = this.eye.aspect = w / h; this.wide = w > h; this.eye.updateProjectionMatrix();
  }
  cheaper() { if (this.pr > 1) { this.pr = Math.max(1, this.pr * 0.75); this.r.setPixelRatio(this.pr); this.size(); } }

  /** One picture. s: { yaw, pitch, draw, held, nocked, hand, near(0..1), zoom, dt, t } */
  frame(s) {
    const { dt } = s, k = c => 1 - Math.exp(-c * dt);
    this.draw += (s.draw - this.draw) * k(s.held ? 26 : 60); this.held += ((s.held ? 1 : 0) - this.held) * k(18);
    this.kick *= Math.exp(-9 * dt); const buzz = this.kick * Math.sin(s.t * 0.09) * 0.02;
    const d = this.draw, b = this.bow;
    this.up.bend(d + buzz * 4); this.dn.bend(d + buzz * 4);
    const rest = 0.165, nock = V(0, 0.012, rest + d * 0.4 + buzz);
    [this.up, this.dn].forEach((l, i) => { const m = this.cords[i], e = l.tip, v = nock.clone().sub(e), len = v.length(); m.position.copy(e).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), v.divideScalar(len)); m.scale.y = len; });
    this.arrow.visible = s.nocked; this.arrow.position.set(-0.004, 0.012, nock.z);
    b.position.set(this.sway.x, -0.075 + this.sway.y - this.kick * 0.012, -0.86 - this.kick * 0.03); b.rotation.z = -0.36 - this.kick * 0.05;
    b.updateMatrixWorld();

    // Your own hand: loose in the air, or closed on the string.
    const gl = this.glove, G = gl.g; gl.fade += ((s.hand ? 1 : 0) - gl.fade) * k(10); G.visible = gl.fade > 0.03; gl.leather.opacity = gl.tabs.opacity = gl.cuffs.opacity = gl.fade;
    if (s.hand) {
      gl.set(s.hand.w, k(30)); G.scale.setScalar(0.54);
      const hook = gl.hook(V(0, 0, 0)).multiplyScalar(0.54), n = b.localToWorld(nock.clone()).sub(hook);
      const hw = 0.2; this.free.lerp(V((0.5 - s.hand.x) * hw * 1.5, -0.1 + (0.5 - s.hand.y) * 0.2, lerp(-0.62, -0.36, s.hand.far)), k(20));
      G.position.lerpVectors(this.free, n, this.held);
    } else gl.fresh = gl.fade < 0.05;

    const c = this.cam; c.rotation.set(s.pitch, s.yaw, 0); const fov = lerp(lerp(34, 25, d), 34, s.zoom), Z = s.zoom;
    c.position.set(1.15 * Z, lerp(EYE, 1.95, Z), -(DIST - 3.5) * Z);
    if (Z > 0) { c.rotation.x = lerp(s.pitch, -0.1, Z); c.rotation.y = lerp(s.yaw, 0.318, Z); }
    c.fov = this.wide ? fov * 0.6 : fov; c.updateProjectionMatrix();
    this.flags.forEach((f, i) => { f.rotation.x = Math.sin(s.t * 0.002 + i * 0.8) * 0.22; });
    this.stepArrows(dt);
    this.r.clear(); this.r.render(this.world, c);
    if (s.zoom < 0.5 && !s.bare) { this.r.clearDepth(); this.r.render(this.near, this.eye); }
  }

  /** Lets an arrow go along the sight line. A full draw lands on the ring; anything less drops short. */
  shoot(power, yaw, pitch, done) {
    this.kick = power; const v = 20 + 38 * power, flight = DIST / 58, lift = 0.5 * 9.81 * flight * flight / DIST;
    const a = makeArrow(1.7), p = pitch + lift; a.position.set(0, EYE - 0.0, 0);
    const vel = V(-Math.sin(yaw) * Math.cos(p), Math.sin(p), -Math.cos(yaw) * Math.cos(p)).multiplyScalar(v);
    a.position.addScaledVector(vel, 0.9 / v); this.world.add(a); this.arrows.push({ a, vel, done, live: true, wob: power }); return a;
  }
  stepArrows(dt) {
    for (const o of this.arrows) {
      if (!o.live) { if (o.shake > 0.01) { o.shake *= Math.exp(-7 * dt); o.a.rotation.x = o.rx + Math.sin(performance.now() * 0.12) * o.shake * 0.05; } continue; }
      const left = Math.min(dt, 0.05), n = 4;
      for (let i = 0; i < n && o.live; i++) {
        const h = left / n, p = o.a.position, z0 = p.z, y0 = p.y, x0 = p.x; o.vel.y -= 9.81 * h; p.addScaledVector(o.vel, h);
        const tip = 0.74; // the arrow's own origin is its nock, and the head leads by this much
        const dir = o.vel.clone().normalize(), hz = p.z + dir.z * tip, hz0 = z0 + dir.z * tip;
        if (hz <= -DIST && hz0 > -DIST) {
          const u = (hz0 + DIST) / (hz0 - hz), x = lerp(x0, p.x, u) + dir.x * tip, y = lerp(y0, p.y, u) + dir.y * tip, r = Math.hypot(x, y - TY);
          if (r < 0.7) { const deep = 0.1; p.set(x, y, -DIST).addScaledVector(dir, deep - tip); this.stick(o, dir); o.done({ hit: true, x, y: y - TY, r, score: r <= FACE ? Math.max(1, 10 - Math.floor(r / FACE * 10)) : 0 }); break; }
        }
        if (p.y + dir.y * tip < 0.02) { p.y = 0.02 - dir.y * (tip - 0.12); this.stick(o, dir); o.done({ hit: false, z: p.z, score: 0 }); }
        else if (p.z < -90) { o.live = false; o.a.visible = false; o.done({ hit: false, z: p.z, score: 0 }); }
      }
      if (o.live) this.aimAlong(o.a, o.vel);
    }
  }
  stick(o, dir) { o.live = false; o.shake = 1; this.aimAlong(o.a, dir); o.rx = o.a.rotation.x; }
  aimAlong(a, v) { a.rotation.order = 'YXZ'; const n = v.clone().normalize(); a.rotation.set(Math.asin(n.y), Math.atan2(-n.x, -n.z), 0); }
  collect() { for (const o of this.arrows) this.world.remove(o.a); this.arrows = []; }
}
