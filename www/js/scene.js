// The range is a set of path-traced pictures wrapped around the archer. The bow, arrows, glove,
// pennants, leaves and dust are live 3D, lit by the same sky so they sit in the picture.
import * as T from 'three';
import { where } from './mover.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export const FACE = 0.61, TY = 1.35, EYE = 1.6;
/** The three ranges. gain: how far the view turns with the phone. full: the zoom at full draw. drift: metres an 8 mph crosswind moves a fully drawn arrow. pic: where the target picture sits, in degrees. */
export const RANGES = { 10: { gain: 0.6, full: 32, drift: 0.045, pic: [-7, 16, -11, 7.2] }, 25: { gain: 0.45, full: 21, drift: 0.13, pic: [-3.2, 10, -4.6, 3] }, 50: { gain: 0.32, full: 13, drift: 0.25, pic: [-1.8, 6, -2.4, 1.6] },
  // Rolling targets. The further off, the slower, so the lead always stays on the target face.
  move10: { m: 10, gain: 0.6, full: 36, drift: 0.045, breeze: 4, speed: 1.2, span: 1.6 },
  move: { m: 25, gain: 0.45, full: 26, drift: 0.13, breeze: 4, speed: 0.9, span: 1.9 },
  move50: { m: 50, gain: 0.32, full: 16, drift: 0.25, breeze: 4, speed: 0.6, span: 2.0 } };
/** How far away each round's target stands. */
export const metres = k => RANGES[k].m || +k;
/** Straight at the gold from eye height. */
export const level = k => Math.atan2(TY - EYE, metres(k));
/** Where the trolley's pictures sit in the view, in degrees. art/boxes.py holds the same sums. */
function boxes({ m: d, span }) { const a = (m, r) => Math.atan2(m, r) / RAD, h = span + 1.45; return { cart: [a(-1.2, d), a(1.2, d), a(-1.6, d - 0.3), a(1.28, d)], rail: [a(-h - 0.35, d), a(h + 1.3, d), a(-1.68, d - 0.4), a(-1, d + 1.2)], cast: [a(-1.5, d), a(7.2, d + 2.5), a(-1.66, d - 0.5), a(-1.6, d + 5)] }; }
const V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SUN = V(-0.887, 0.292, 0.358), RAD = Math.PI / 180, ART = 'art/';
const Std = o => new T.MeshStandardMaterial(o);

/* ---------- loading ---------- */
const tl = new T.TextureLoader(), get = (l, f) => new Promise((ok, no) => l.load(ART + f, ok, undefined, () => no(new Error('missing ' + f))));
async function tex(f, { col = false, rep = 0, raw = false } = {}) { const t = await get(tl, f + '.webp'); if (col && !raw) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } t.anisotropy = 4; return t; }

/* ---------- the arrow ---------- */
const L = 0.74; let arrowKit = null;
function arrowParts(feather) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 1024; const g = c.getContext('2d'); // v runs from the point to the nock
  g.fillStyle = '#c99a5c'; g.fillRect(0, 0, 32, 1024); for (let i = 0; i < 260; i++) { g.fillStyle = i & 1 ? 'rgba(96,58,24,.16)' : 'rgba(255,224,170,.16)'; g.fillRect(Math.random() * 32, Math.random() * 1024, 1 + Math.random() * 2, 60 + Math.random() * 260); }
  const band = (y, h, s) => { g.fillStyle = s; g.fillRect(0, y, 32, h); }; band(0, 26, '#1c1512'); band(205, 74, '#7d1016'); band(200, 5, '#d9a63f'); band(279, 5, '#d9a63f'); band(292, 9, '#15181c'); band(306, 4, '#d9a63f');
  const wood = new T.CanvasTexture(c); wood.colorSpace = T.SRGBColorSpace;
  const vane = new T.PlaneGeometry(0.118, 0.0235, 10, 3), p = vane.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.01175, x = p.getX(i); p.setXYZ(i, x, y, 0.35 * y * y / 0.0235 * (0.4 + x * 3)); } vane.computeVertexNormals(); vane.rotateY(-Math.PI / 2);
  const pt = [[0, 0.046], [0.0012, 0.04], [0.0034, 0.022], [0.0046, 0.013], [0.0046, 0.002], [0.0036, 0]].map(([x, y]) => new T.Vector2(x, y)), vm = c => Std({ map: feather, color: c, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.85, envMapIntensity: 1.1 });
  return { shaft: new T.CylinderGeometry(0.0034, 0.0034, L, 12, 1), wood: Std({ map: wood, color: 0xc9a27c, roughness: 0.38 }), vane, hens: vm(0x9c0a12), cock: vm(0xf0c66a), blue: vm(0x1747c9), pale: vm(0xe8eef8), tip: new T.LatheGeometry(pt, 16), steel: Std({ color: 0xb9bcc0, metalness: 1, roughness: 0.24 }), nock: new T.CapsuleGeometry(0.0037, 0.009, 4, 10), bone: Std({ color: 0x2a1d16, roughness: 0.3 }) };
}
/** Points down -z with its nock at the origin. The inner body turns about the point, for the shudder on impact. */
export function makeArrow(blue) {
  const k = arrowKit, g = new T.Group(), b = new T.Group(), m = new T.Group(); b.position.z = -L; m.position.z = L; g.add(b); b.add(m); g.userData = { body: b, fat: m };
  const add = (geo, mat, z, rx = 0) => { const q = new T.Mesh(geo, mat); q.position.z = z; q.rotation.x = rx; q.castShadow = true; m.add(q); return q; };
  add(k.shaft, k.wood, -L / 2, Math.PI / 2); add(k.tip, k.steel, -L, -Math.PI / 2); add(k.nock, k.bone, 0.002, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const p = new T.Group(), f = new T.Mesh(k.vane, i ? (blue ? k.blue : k.hens) : blue ? k.pale : k.cock); f.position.set(0, 0.0032, -0.09); f.castShadow = true; p.add(f); p.rotation.z = i * Math.PI * 2 / 3; m.add(p); }
  return g;
}

/* ---------- the bow: one long shape, blended between resting and fully drawn ---------- */
function limbAt(a, p) {
  if (a < 0.2) return [a / 0.2 * 0.09, -0.010 + 0.006 * ease(0.08, 0.2, a)];
  const t = (a - 0.2) / 0.8, u = 1 - t, A = [0.09, -0.004], B = [lerp(0.235, 0.215, p), lerp(-0.075, -0.045, p)], C = [lerp(0.355, 0.32, p), lerp(0.055, 0.12, p)], D = [lerp(0.43, 0.385, p), lerp(0.03, 0.135, p)];
  return [0, 1].map(k => u * u * u * A[k] + 3 * u * u * t * B[k] + 3 * u * t * t * C[k] + t * t * t * D[k]);
}
function loft(s0, s1, rows, cols, size, p) {
  const P = [], UV = [], I = [], pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= rows; i++) {
    const s = lerp(s0, s1, i / rows), a = Math.abs(s), g = Math.sign(s) || 1, e = 0.004, [y, z] = limbAt(a, p), q = limbAt(Math.min(1, a + e), p), r = limbAt(Math.max(0, a - e), p); let ty = q[0] - r[0], tz = q[1] - r[1]; const n = Math.hypot(ty, tz) || 1; ty /= n; tz /= n;
    const { w, h, x, k } = size(s, a);
    for (let j = 0; j <= cols; j++) { const th = j / cols * Math.PI * 2, f = 1 + (k ? k(s, j / cols) : 0), cx = pw(Math.cos(th), 0.72) * w * f, cz = pw(Math.sin(th), 0.72) * h * f; P.push(x + cx, g * (y - tz * cz), z + ty * cz); UV.push(j / cols, 1 - (s + 1) / 2); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); G.setIndex(I); G.computeVertexNormals();
  const N = G.attributes.normal; for (let i = 0; i <= rows; i++) { const a = i * (cols + 1), b = a + cols; for (const f of ['X', 'Y', 'Z']) { const m = (N['get' + f](a) + N['get' + f](b)) / 2; N['set' + f](a, m); N['set' + f](b, m); } } return G;
}
const bowSize = (s, a) => {
  const l = ease(0.17, 0.33, a), t = Math.max(0, (a - 0.33) / 0.67), shelf = ease(-0.035, 0.03, s) * (1 - ease(0.13, 0.215, s)), nock = ease(0.945, 0.96, a) * (1 - ease(0.975, 0.985, a));
  return { w: lerp(0.0135 - 0.0022 * shelf + 0.002 * ease(0.2, 0.05, a), lerp(0.0185, 0.0066, t ** 1.5), l) * (1 - 0.25 * nock) * (1 - 0.5 * ease(0.985, 1, a)), h: lerp(0.0205 - 0.004 * shelf, lerp(0.0072, 0.0046, t), l) * (1 - 0.3 * nock) * (1 - 0.5 * ease(0.985, 1, a)), x: 0.0185 * shelf + 0.004 * (1 - ease(0.1, 0.4, a)) };
};
const gripSize = (s, a) => { const b = bowSize(s, a), e = Math.min(ease(-0.185, -0.17, s), 1 - ease(-0.045, -0.03, s)); return { ...b, w: b.w + 0.0004 + 0.0021 * e, h: b.h + 0.0004 + 0.0021 * e, k: (q, u) => { const f = ((q * 62 + u) % 1 + 1) % 1; return 0.055 * e * (Math.min(1, f * 7) * (1 - f * 0.35) - 0.5); } }; };

/** Coarse wool twill for the sleeve. */
function cloth() {
  const c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = c.height = n.width = n.height = 64; const g = c.getContext('2d'), h = n.getContext('2d'), a = g.createImageData(64, 64), b = h.createImageData(64, 64);
  const f = (x, y) => { const k = ((x + y) & 63) % 16 / 16, j = ((x - y) & 63) % 8 / 8; return Math.sin(k * Math.PI) * (0.65 + 0.35 * Math.sin(j * Math.PI)); };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, v = f(x, y), q = 150 + 105 * v - Math.random() * 38; a.data.set([q, q, q, 255], i); b.data.set([128 + (f(x - 1, y) - f(x + 1, y)) * 120, 128 + (f(x, y + 1) - f(x, y - 1)) * 120, 235, 255], i); } g.putImageData(a, 0, 0); h.putImageData(b, 0, 0);
  const t = [c, n].map(q => { const r = new T.CanvasTexture(q); r.wrapS = r.wrapT = T.RepeatWrapping; r.repeat.set(7, 7); r.anisotropy = 4; return r; }); t[0].colorSpace = T.SRGBColorSpace; return { map: t[0], normalMap: t[1], roughness: 1, envMapIntensity: 0.7 };
}

/* ---------- your hand in a glove ---------- */
const FING = [['thumb', 1, ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']], ...['index', 'middle', 'ring', 'pinky'].map((n, i) => [n + '-finger', 5 + i * 4, ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']])];
class Glove {
  constructor(gltf) {
    this.g = new T.Group(); this.skins = []; const sc = gltf.scene; sc.updateMatrixWorld(true); this.bones = {}; this.bind = {};
    sc.traverse(o => { if (o.isBone) this.bones[o.name.replace(/_/g, '-')] = o; if (o.isSkinnedMesh) this.skins.push(o); });
    for (const [n, b] of Object.entries(this.bones)) this.bind[n] = { p: b.getWorldPosition(V()), q: b.getWorldQuaternion(new T.Quaternion()) };
    for (const b of Object.values(this.bones)) { this.g.add(b); }
    for (const s of this.skins) { s.frustumCulled = false; s.castShadow = s.receiveShadow = true; this.g.add(s); }
    this.q = Array.from({ length: 21 }, () => V()); this.fresh = true; this.B = this.basis(this.bind.wrist.p, this.bind['middle-finger-phalanx-proximal'].p, this.bind['index-finger-phalanx-proximal'].p, this.bind['pinky-finger-phalanx-proximal'].p); this.pos = {}; this.hookAt = V();
  }
  /** Made-up hand points for the ghost that shows the move: 0 is open, 1 is closed. Same shape as the tracker's. */
  demo(c) {
    const B = this.bind, w0 = B.wrist.p, inv = this.B.clone().transpose(), out = Array.from({ length: 21 }, () => V());   // now x is along the knuckles, y up the hand, z out of the back or palm
    const loc = n => B[n].p.clone().sub(w0).applyMatrix4(inv), palm = Math.sign(loc('thumb-tip').z - loc('thumb-metacarpal').z) || 1, X = V(1, 0, 0);
    for (const [f, at, names] of FING) { const P = names.map(n => loc(`${f}-${n}`)); out[at].copy(P[0]); let r = 0; const thumb = f === 'thumb'; for (let j = 0; j < 3; j++) { r += (thumb ? [0.15, 0.5, 0.6] : [0.75, 1.5, 0.95])[j] * c; const d = P[j + 1].clone().sub(P[j]); if (thumb) d.applyAxisAngle(V(0, 1, 0), -Math.sign(P[0].x || 1) * palm * r * 0.8); else d.applyAxisAngle(X, palm * r); out[at + j + 1].copy(out[at + j]).add(d); } }
    // Fingers up, palm to the phone, seen from behind, leaning a little.
    const side = -palm, tilt = 0.34 * side, k = V(0, 0, 1); return out.map(q => { const v = V(q.x * -side * -1, q.y, q.z * -palm); v.applyAxisAngle(k, tilt); return [-v.x, -v.y, v.z]; });
  }
  basis(w, m, i, p) { const u = m.clone().sub(w).normalize(), l = i.clone().sub(p); l.addScaledVector(u, -l.dot(u)).normalize(); return new T.Matrix4().makeBasis(l, u, l.clone().cross(u)); }
  /** w: hand points as the selfie camera sees them, turned round so you see your own hand from behind. */
  set(w, k) {
    for (let i = 0; i < 21; i++) { const n = V(-w[i][0], -w[i][1], w[i][2]); this.fresh ? this.q[i].copy(n) : this.q[i].lerp(n, k); } this.fresh = false;
    const Q = this.q, B = this.bind, palm = new T.Quaternion().setFromRotationMatrix(this.basis(Q[0], Q[9], Q[5], Q[17]).multiply(this.B.clone().transpose())), w0 = B.wrist.p, put = (n, p, q) => { const b = this.bones[n]; b.position.copy(p); b.quaternion.copy(q).multiply(B[n].q); this.pos[n] = p; };
    const rigid = n => B[n].p.clone().sub(w0).applyQuaternion(palm); put('wrist', V(), palm); for (const f of ['index', 'middle', 'ring', 'pinky']) put(f + '-finger-metacarpal', rigid(f + '-finger-metacarpal'), palm);
    // Each finger bone turns only as far as it must to point the way yours does. Lengths never stretch.
    for (const [f, at, names] of FING) {
      let r = palm.clone(), p = rigid(`${f}-${names[0]}`);
      for (let j = 0; j < 4; j++) {
        const n = `${f}-${names[j]}`;
        if (j < 3) { const d = B[`${f}-${names[j + 1]}`].p.clone().sub(B[n].p), len = d.length(), was = d.divideScalar(len).applyQuaternion(r), now = Q[at + j + 1].clone().sub(Q[at + j]).normalize(); r = new T.Quaternion().setFromUnitVectors(was, now).multiply(r); put(n, p, r); p = p.clone().addScaledVector(now, len); } else put(n, p, r);
      }
    }
    // The string lies in the crook of the first two fingers.
    const h = this.hookAt.set(0, 0, 0); for (const f of ['index', 'middle']) { const a = this.pos[f + '-finger-phalanx-intermediate'], b = this.pos[f + '-finger-phalanx-distal'], c = this.pos[f + '-finger-phalanx-proximal']; const m = a.clone().lerp(b, 0.55); h.add(m.addScaledVector(c.clone().multiplyScalar(0.7).sub(m).normalize(), 0.0125)); } h.multiplyScalar(0.5);
  }
}

/* ---------- pictures wrapped round the archer ---------- */
const WRAP = { uniforms: () => ({ map: { value: null }, mask: { value: null }, t: { value: 0 }, soft: { value: 0 }, blow: { value: 0 }, carry: { value: 0 } }),
  vertexShader: 'varying vec2 u;varying vec3 d;void main(){u=uv;d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp float;uniform sampler2D map,mask;uniform float t,soft,blow,carry;varying vec2 u;varying vec3 d;
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*4375.85);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){vec3 k=normalize(d);vec2 a=vec2(atan(k.x,-k.z),asin(k.y))*57.3;if(soft<.5&&abs(a.x)<13.2&&a.y>-17.&&a.y<15.)discard;float m=texture2D(mask,u).r;
float g=n(a*.22-vec2(carry*.9,0.));vec2 w=vec2(sin(t*1.9+a.x*2.3+a.y*1.7)+.6*sin(t*3.1+a.y*4.1),.5*cos(t*2.3+a.x*3.1))*m*(.3+g)*.00042*(.45+1.35*blow);
vec3 c=texture2D(map,u+w*SC).rgb;float hz=exp(-pow((a.y-.4)/2.1,2.))*(1.-smoothstep(.0,1.,abs(a.x)/60.));float f=n(vec2(a.x*.16-carry*.2,a.y*.75+t*.02))*.65+n(vec2(a.x*.45-carry*.36,a.y*1.6+4.-t*.03))*.35;c+=vec3(.95,.86,.74)*hz*(f-.42)*.13;
float e=soft>0.?smoothstep(0.,.09,min(min(u.x,1.-u.x)*1.2,min(u.y,1.-u.y))):1.;gl_FragColor=vec4(c,e);}` };
function wrap(map, mask, l0, l1, a0, a1, R, soft) {
  const nx = 40, ny = 40, P = [], U = [], I = []; for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) { const l = lerp(l0, l1, j / nx) * RAD, a = lerp(a0, a1, i / ny) * RAD; P.push(Math.sin(l) * Math.cos(a) * R, Math.sin(a) * R, -Math.cos(l) * Math.cos(a) * R); U.push(j / nx, i / ny); if (i < ny && j < nx) { const q = i * (nx + 1) + j; I.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const u = WRAP.uniforms(); u.map.value = map; u.mask.value = mask; u.soft.value = soft ? 1 : 0; const sc = (39 * 2 / (l1 - l0)).toFixed(3);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: WRAP.vertexShader, fragmentShader: WRAP.fragmentShader.replace('*SC', `*vec2(${sc})`), side: T.DoubleSide, depthWrite: false, depthTest: false, ...(soft ? { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor } : {}) })); m.frustumCulled = false; m.position.y = EYE; m.renderOrder = soft ? -9 : -10; return m;
}

/** A picture with clear parts, held at its place on the range. */
function cutout(map, box, order) {
  const m = wrap(map, null, ...box, 170, false); m.material = new T.ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){gl_FragColor=texture2D(map,u);}', side: T.DoubleSide, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }); m.renderOrder = order; m.visible = false; return m;
}

export class Scene {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.autoClear = false; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.82; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0x1a2119, 1);
    this.pr = Math.min(window.devicePixelRatio || 1, 1.75); r.setPixelRatio(this.pr);
    this.world = new T.Scene(); this.cam = new T.PerspectiveCamera(44, 1, 0.1, 400); this.cam.rotation.order = 'YXZ'; this.cam.position.set(0, EYE, 0);
    this.near = new T.Scene(); this.eye = new T.PerspectiveCamera(56, 1, 0.02, 5);
    this.shut = new T.PerspectiveCamera(33, 1, 0.1, 200); this.shut.rotation.order = 'YXZ'; this.shut.position.set(1.15, 1.95, -14.5); this.shut.rotation.set(-0.1, 0.318, 0);
    this.arrows = []; this.draw = 0; this.kick = 0; this.sway = V(); this.held = 0; this.free = V(0, -0.3, -0.4); this.fade = 0; this.jolt = 0; this.push = 0; this.ok = false; this.K = 25; this.tx = this.was = this.tv = 0; this.carry = 0; this.wind = { x: 0, z: 0, speed: 0 }; this.D = 25; this.size();
    this.ready = this.build(canvas);
  }

  /** Lights everything from the sky picture. */
  relight() { const pm = new T.PMREMGenerator(this.r); this.world.environment = this.near.environment = pm.fromEquirectangular(this.sky).texture; pm.dispose(); this.sky.dispose(); }

  async build(canvas) {
    const [mw, ...cuts] = await Promise.all([tex('mover_wheel'), ...[10, 25, 50].flatMap(d => ['cart', 'rail', 'shadow'].map(n => tex(`mover_${n}${d}`)))]);
    const [p10, p25, p50, base, inset, bm, im, close, env, lt, rt, bow, bowN, bowR, lea, leaN, leaR, fea, ban] = await Promise.all([tex('target_10'), tex('target_25'), tex('target_50'), tex('range'), tex('range_near'), tex('range_m'), tex('range_near_m'), tex('close'), get(new HDRLoader(), 'sky.hdr'), get(new GLTFLoader(), 'glove_left.glb'), get(new GLTFLoader(), 'glove_right.glb'), tex('bow', { col: true }), tex('bow_n'), tex('bow_r'), tex('leather', { col: true, rep: 6 }), tex('leather_n', { rep: 6 }), tex('leather_r', { rep: 6 }), tex('feather', { col: true }), tex('banner', { col: true })]);
    env.mapping = T.EquirectangularReflectionMapping; this.sky = env; this.relight(); canvas.addEventListener('webglcontextrestored', () => this.relight()); this.near.environmentIntensity = 1.05; this.world.environmentIntensity = 1.7;
    arrowKit = arrowParts(fea); this.buildWorld(base, inset, bm, im, close, ban, { 10: p10, 25: p25, 50: p50 }, mw, cuts); this.buildBow(bow, bowN, bowR, lea, leaN, leaR);
    const leather = Std({ map: lea, normalMap: leaN, roughnessMap: leaR, normalScale: new T.Vector2(0.75, 0.75), vertexColors: true, roughness: 1 }), wool = Std({ vertexColors: true, ...cloth() }), thread = Std({ vertexColors: true, roughness: 0.7 });
    this.gloves = [lt, rt].map(g => { const q = new Glove(g); q.skins.forEach(s => { s.material = { leather, wool, thread }[s.material.name.replace(/\..*/, '')] || leather; }); this.near.add(q.g); q.g.visible = false; return q; });
    this.gloves.forEach(g => { g.g.visible = true; }); for (const m of [mw, ...cuts, p10, p25, p50, base, inset, bm, im, close]) this.r.initTexture(m); this.r.compile(this.world, this.cam); this.r.compile(this.near, this.eye); this.gloves.forEach(g => { g.g.visible = false; }); this.ok = true; this.setRange(this.K);
  }

  buildWorld(base, inset, bm, im, close, ban, pics, mw, cuts) {
    const w = this.world; this.wraps = [wrap(base, bm, -39, 39, -37, 41, 200, false), wrap(inset, im, -16, 16, -21, 19, 190, true)]; const still = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); still.needsUpdate = true; this.pics = {};
    for (const [d, r] of Object.entries(RANGES)) { if (!r.pic) continue; const m = wrap(pics[d], still, ...r.pic, 180, true); m.renderOrder = -8; m.visible = false; this.pics[d] = m; this.wraps.push(m); } this.wraps.forEach(m => w.add(m));
    this.rigs = {}; ['move10', 'move', 'move50'].forEach((k, i) => { const b = boxes(RANGES[k]), q = this.rigs[k] = { rail: cutout(cuts[i * 3 + 1], b.rail, -7), cast: cutout(cuts[i * 3 + 2], b.cast, -6.5), cart: cutout(cuts[i * 3], b.cart, -6) }; w.add(q.rail, q.cast, q.cart); });
    const wg = new T.PlaneGeometry(0.34, 0.34); this.wheels = [-0.70, 0.70].map(x => { const q = new T.Mesh(wg, this.rigs.move.cart.material.clone()); q.material.uniforms.map.value = mw; q.renderOrder = -5.5; q.visible = false; q.userData.x = x; w.add(q); return q; });
    this.mount = new T.Group(); w.add(this.mount); // arrows that hit ride along with the target
    const sun = new T.DirectionalLight(0xffc489, 5.2); sun.position.copy(SUN); w.add(sun);
    const D = 60, h = 2 * D * Math.tan(17 * RAD); this.plate = new T.Mesh(new T.PlaneGeometry(h * 0.62, h), new T.ShaderMaterial({ uniforms: { map: { value: close } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(map,u).rgb,1.);}', depthWrite: false, depthTest: false }));
    this.plate.quaternion.copy(this.shut.quaternion); this.plate.renderOrder = -10; this.plate.visible = false; w.add(this.plate);
    // An unseen disc swallows the part of each arrow that is inside the straw.
    const plug = this.plug = new T.Mesh(new T.CircleGeometry(0.7, 48), new T.MeshBasicMaterial({ colorWrite: false })); plug.renderOrder = -5; w.add(plug);
    this.shade = new T.MeshBasicMaterial({ color: 0x1b1420, transparent: true, opacity: 0.5, depthWrite: false });
    // Pennants on the two poles.
    this.flags = [-1, 1].map(s => { const g = new T.PlaneGeometry(0.55, 1.63, 7, 14), m = new T.Mesh(g, Std({ map: ban, side: T.DoubleSide, alphaTest: 0.5, roughness: 0.9 })); m.position.set(s * 2.325, 2.52, -11.5); m.userData = { rest: Float32Array.from(g.attributes.position.array), s }; w.add(m); return m; });
    // Falling leaves.
    const lf = new T.BufferGeometry(); lf.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 0.62, 0, 0.18, 0, 1.25, 0, -0.62, 0, 0.18], 3)); lf.setIndex([0, 1, 2, 0, 2, 3]); lf.computeVertexNormals();
    this.nl = 30; this.leaves = new T.InstancedMesh(lf, Std({ side: T.DoubleSide, roughness: 0.6 }), this.nl); this.leaves.frustumCulled = false; this.lp = []; const C = new T.Color(); for (let i = 0; i < this.nl; i++) { this.lp.push({ x: (Math.random() - 0.5) * 7, y: Math.random() * 5 - 0.5, z: -3 - Math.random() * 11, a: Math.random() * 6, b: Math.random() * 6, v: 0.35 + Math.random() * 0.4, s: 0.014 + Math.random() * 0.014 }); this.leaves.setColorAt(i, C.setHSL(0.07 + Math.random() * 0.07, 0.95, 0.42)); } w.add(this.leaves);
    // Dust in the light.
    const dc = document.createElement('canvas'); dc.width = dc.height = 32; const g = dc.getContext('2d'), rg = g.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,240,210,.5)'); rg.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
    const n = 70, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = (Math.random() - 0.5) * 5; P[i * 3 + 1] = Math.random() * 3; P[i * 3 + 2] = -2 - Math.random() * 9; } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(P, 3));
    this.dust = new T.Points(dg, new T.PointsMaterial({ map: new T.CanvasTexture(dc), color: 0xffd9a0, size: 0.03, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); this.dust.frustumCulled = false; w.add(this.dust);
    // Straw thrown out by a hit, turf by a miss.
    this.nb = 44; this.bits = new T.InstancedMesh(new T.BoxGeometry(0.0022, 0.0022, 1), Std({ color: 0xffffff, roughness: 0.8 }), this.nb); this.bits.frustumCulled = false; this.bits.visible = false; this.bp = Array.from({ length: this.nb }, () => ({ p: V(), v: V(), r: V(), l: 0 })); this.bits.setColorAt(0, C); w.add(this.bits); this.bt = 9;
  }
  /** Puts the target at 10, 25 or 50 metres. */
  setRange(k) {
    this.K = k; this.D = metres(k); this.moving = !!RANGES[k].m; this.rig = this.rigs && this.rigs[k]; this.tx = this.was = 0; this.tv = 0; this.collect(); if (!this.plug) return; for (const f of this.flags) f.renderOrder = this.moving && this.D < 11 ? -8 : 0; this.place(); // at 10 metres the trolley passes in front of the pennants
  }
  /** Moves everything that belongs to the target to where it is now. */
  place() {
    const d = this.D, x = this.tx; this.plug.position.set(x, TY, -d); this.mount.position.x = x; this.shut.position.set(1.15 + x, 1.95, 3.5 - d); this.shut.rotation.set(-0.1, 0.318, 0); this.shut.updateMatrixWorld(); this.plate.position.set(0, 0, -60).applyMatrix4(this.shut.matrixWorld);
    if (this.moving) { const a = -Math.atan2(x, d); this.rig.cart.rotation.y = this.rig.cast.rotation.y = a; for (const w of this.wheels) { w.position.set(x + w.userData.x, 0.27, -d); w.rotation.z = -(x + w.userData.x) / 0.155; } }
  }
  burst(at, dir, straw) { const C = new T.Color(); this.bits.visible = true; this.bt = 0; this.bp.forEach((b, i) => { b.p.copy(at); b.v.set((Math.random() - 0.5) * 2.6, Math.random() * 2.2 - 0.4, 0.8 + Math.random() * 2.4); if (!straw) b.v.y = 1 + Math.random() * 2.4; b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); b.l = straw ? 0.018 + Math.random() * 0.055 : 0.01 + Math.random() * 0.03; this.bits.setColorAt(i, straw ? C.setHSL(0.11, 0.6, 0.45 + Math.random() * 0.25) : C.setHSL(0.2 + Math.random() * 0.08, 0.5, 0.16 + Math.random() * 0.12)); }); this.bits.instanceColor.needsUpdate = true; }

  buildBow(bow, bowN, bowR, lea, leaN, leaR) {
    const n = this.near, s = this.key = new T.DirectionalLight(0xffc78f, 4.6); s.position.copy(SUN).multiplyScalar(1.6).add(V(0.1, 0.5, 0.35)).add(V(0, -0.08, -0.62)); s.target.position.set(0, -0.08, -0.62); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.4, far: 3 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.0025; s.shadow.radius = 3; n.add(s, s.target);
    const rim = new T.DirectionalLight(0xbcd8ff, 1.3); rim.position.set(0.8, 0.7, -0.6); n.add(rim);
    const b = this.bow = new T.Group(); n.add(b); const morph = (s0, s1, r, c, z) => { const g = loft(s0, s1, r, c, z, 0), h = loft(s0, s1, r, c, z, 1); g.morphAttributes.position = [h.attributes.position]; g.morphAttributes.normal = [h.attributes.normal]; return g; };
    const mat = Std({ map: bow, normalMap: bowN, roughnessMap: bowR, metalnessMap: bowR, metalness: 1, roughness: 1, normalScale: new T.Vector2(0.55, 0.55) }); this.wood = new T.Mesh(morph(-1, 1, 190, 26, bowSize), mat); this.wood.frustumCulled = false; this.wood.castShadow = this.wood.receiveShadow = true; b.add(this.wood);
    const gl = [lea, leaN, leaR].map(t => { const q = t.clone(); q.repeat.set(1, 6); return q; }), grip = new T.Mesh(loft(-0.187, -0.028, 90, 30, gripSize, 0), Std({ map: gl[0], normalMap: gl[1], roughnessMap: gl[2], color: 0xa05a3c, roughness: 0.9 })); grip.castShadow = grip.receiveShadow = true; b.add(grip);
    const cc = document.createElement('canvas'); cc.width = cc.height = 32; const g = cc.getContext('2d'); g.fillStyle = '#efe4c8'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#8a7a58'; g.lineWidth = 7; for (const o of [-32, 0, 32]) { g.beginPath(); g.moveTo(o - 4, 36); g.lineTo(o + 36, -4); g.stroke(); } const cord = new T.CanvasTexture(cc); cord.colorSpace = T.SRGBColorSpace; cord.wrapS = cord.wrapT = T.RepeatWrapping; cord.repeat.set(1, 70);
    const cm = this.cordMat = Std({ map: cord, roughness: 0.6, emissive: 0xffb52e, emissiveIntensity: 0 }); this.cords = [0, 1].map(() => { const m = new T.Mesh(new T.CylinderGeometry(0.0014, 0.0014, 1, 8), cm); m.castShadow = true; m.frustumCulled = false; b.add(m); return m; });
    const sv = Std({ color: 0x6d1218, roughness: 0.55 }), brass = Std({ color: 0xd8a64a, metalness: 1, roughness: 0.28 }); this.serve = [0, 1].map(() => { const m = new T.Mesh(new T.CylinderGeometry(0.0021, 0.0021, 0.05, 8), sv); b.add(m); return m; }); this.bead = new T.Mesh(new T.TorusGeometry(0.0024, 0.0012, 6, 12), brass); this.bead.rotation.x = Math.PI / 2; b.add(this.bead);
    // The string lights up as your hand closes on it.
    const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hg = hc.getContext('2d'), gr = hg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,180,1)'); gr.addColorStop(0.22, 'rgba(255,190,70,.62)'); gr.addColorStop(1, 'rgba(255,160,30,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, 128, 128);
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(hc), blending: T.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.halo.renderOrder = 5; b.add(this.halo); this.snap = 0; this.nearness = 0;
    this.arrow = makeArrow(); b.add(this.arrow); this.arrow.visible = false; b.rotation.z = -0.36; b.position.set(0, -0.075, -0.86);
  }

  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); for (const c of [this.cam, this.eye, this.shut]) c.aspect = w / h; this.wide = w / h > 0.6; this.eye.updateProjectionMatrix(); }
  cheaper() { if (this.pr > 1.25) { this.pr = Math.max(1.2, this.pr * 0.78); this.r.setPixelRatio(this.pr); this.size(); } else if (this.key && this.key.castShadow) this.key.castShadow = false; else if (this.pr > 1) { this.pr = 1; this.r.setPixelRatio(1); this.size(); } }

  /** One picture. s: { yaw, pitch, draw, held, nocked, hand, close, bare, hero, dt, t } */
  frame(s) {
    if (!this.ok) { this.r.clear(); return; } const { dt } = s, W = (this.wind = s.wind), k = c => 1 - Math.exp(-c * dt), T1 = s.t / 1000;
    this.draw += (s.draw - this.draw) * k(s.held ? 26 : 60); this.held += ((s.held ? 1 : 0) - this.held) * k(18); this.kick *= Math.exp(-9 * dt); this.jolt *= Math.exp(-7 * dt); const buzz = this.kick * Math.sin(s.t * 0.09) * 0.02, d = this.draw, b = this.bow;
    this.carry += dt * (0.12 + W.x * 0.16); for (const m of this.wraps) { const u = m.material.uniforms; u.t.value = T1; u.blow.value = W.speed / 8; u.carry.value = this.carry; m.visible = !s.close; } this.plate.visible = s.close; for (const o of [...this.flags, this.leaves, this.dust]) o.visible = !s.close;
    this.roll = s.roll || 0; if (this.moving) { const q = where(s.roll || 0, RANGES[this.K]); this.was = this.tx; this.tx = q.x; this.tv = q.v; this.place(); } else this.was = this.tx;
    for (const d in this.pics) this.pics[d].visible = !s.close && d === String(this.K); for (const k in this.rigs) for (const o of Object.values(this.rigs[k])) o.visible = k === this.K && !s.close; for (const o of this.wheels) o.visible = this.moving && !s.close; if (s.close) { this.push += dt; const c = this.shut; c.fov = (this.wide ? 21 : 33.5) - 2.4 * (1 - Math.exp(-this.push * 1.5)); c.rotation.set(-0.1 + this.jolt * Math.sin(s.t * 0.07) * 0.004, 0.318 + this.jolt * Math.sin(s.t * 0.083) * 0.004, 0); c.updateProjectionMatrix(); } else this.push = 0;
    this.live(dt, T1); this.stepArrows(dt); for (const o of this.arrows) { const f = s.close ? 1.45 : (o.live ? 1.7 : 2) * Math.max(1, this.D / 18); o.a.userData.fat.scale.set(f, f, 1); if (o.dark) o.dark.visible = s.close; }
    const c = this.cam; c.rotation.set(s.pitch + this.kick * Math.sin(s.t * 0.05) * 0.0035, s.yaw + this.kick * Math.sin(s.t * 0.061) * 0.0035, 0); this.look = (this.look || 0) + ((s.watch ? 1 : 0) - (this.look || 0)) * k(4); const fov = lerp(lerp(46, 40, this.look), RANGES[this.K].full, ease(0, 1, d)) + (s.hero ? 4 : 0); c.fov = this.wide ? fov * 0.62 : fov; c.updateProjectionMatrix();
    this.r.clear(); this.r.render(this.world, s.close ? this.shut : c); if (s.close || s.bare) return;

    // The bow.
    this.wood.morphTargetInfluences[0] = clamp(d + buzz * 4, -0.2, 1.1); const rest = 0.165, tip = [0, 1].map(i => limbAt(0.965, d + buzz * 4)), nock = V(0, 0.012, rest + d * 0.4 + buzz); b.position.set(this.sway.x, -0.075 + this.sway.y - this.kick * 0.012 + Math.sin(T1 * 1.3) * 0.0012, -0.86 - this.kick * 0.03); b.rotation.set(0, s.hero ? 0.34 + Math.sin(T1 * 0.4) * 0.1 : 0.05 * (1 - d), -0.36 - this.kick * 0.05); b.updateMatrixWorld();
    this.cords.forEach((m, i) => { const e = V(0, (i ? -1 : 1) * tip[i][0], tip[i][1] + 0.005), v = nock.clone().sub(e), len = v.length(), u = v.clone().divideScalar(len), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), u); m.position.copy(e).addScaledVector(v, 0.5); m.quaternion.copy(q); m.scale.y = len; const z = this.serve[i]; z.position.copy(nock).addScaledVector(u, -0.025); z.quaternion.copy(q); }); this.bead.position.copy(nock).add(V(0, 0.0065, 0));
    this.arrow.visible = s.nocked; this.arrow.position.set(-0.001, 0.012, nock.z);

    // The string answers your hand: a soft pulse when it is waiting, brighter as you close, a flash when you have it.
    this.nearness += ((s.held ? 0 : s.near || 0) - this.nearness) * k(14); if (s.held && !this.gripped) this.snap = 1; this.gripped = s.held; this.snap *= Math.exp(-5 * dt); const N1 = this.nearness, wait = s.ready ? 0.16 + 0.08 * Math.sin(T1 * 4) : 0, lit = Math.max(wait, N1);
    this.halo.position.copy(nock); this.halo.material.opacity = clamp(lit * 0.85 + this.snap, 0, 1); this.halo.scale.setScalar(0.10 + 0.12 * N1 + 0.34 * (this.snap > 0.01 ? 1 - this.snap : 0)); this.halo.visible = this.halo.material.opacity > 0.01; this.cordMat.emissiveIntensity = lit * 0.9 + this.snap * 1.4 + (s.held ? 0.12 : 0);

    // Your hand, or a ghost showing the move while yours is out of sight.
    const ghost = !s.hand && s.demo && s.demo.show; this.haunt = (this.haunt || 0) + ((ghost ? 1 : 0) - (this.haunt || 0)) * k(9); this.fade += ((s.hand || ghost ? 1 : 0) - this.fade) * k(12);
    if (s.hand || ghost) { const gl = this.gloves[s.hand ? (s.hand.left ? 0 : 1) : 1]; if (this.last !== gl) { if (this.last) this.last.g.visible = false; gl.fresh = true; this.last = gl; } gl.set(s.hand ? s.hand.w : gl.demo(s.demo.closed), k(ghost ? 60 : 30)); }
    const gl = this.last;
    if (gl) {
      const G = gl.g, sc = 0.47, see = s.hand ? 0 : this.haunt; for (const q of gl.skins) { const m = q.material; const o = see > 0.02 ? 0.62 : 1; if (m.transparent !== o < 1) { m.transparent = o < 1; m.needsUpdate = true; } m.opacity = o * (o < 1 ? Math.min(1, this.fade * 1.1) : 1); m.emissive.setHex(0xcfe6ff); m.emissiveIntensity = o < 1 ? 0.22 : 0; }
      G.visible = this.fade > 0.04; G.scale.setScalar(sc * (0.86 + 0.14 * this.fade)); if (!s.hand && !ghost && this.fade < 0.05) gl.fresh = true;
      const n = b.localToWorld(nock.clone()).sub(gl.hookAt.clone().multiplyScalar(sc));
      // Wherever your hand is in view, the glove hovers by the string, and is drawn in as it closes.
      if (s.hand) { this.off = (this.off || V()).lerp(V((0.5 - s.hand.x) * 0.24, (0.5 - s.hand.y) * 0.15 - 0.012, 0.05 + 0.10 * s.hand.far).multiplyScalar(1 - 0.8 * N1), k(18)); G.position.copy(n).addScaledVector(this.off, 1 - this.held); }
      else if (ghost) { G.position.copy(n).add(V(0.02, -0.03, 0.09).multiplyScalar(1 - s.demo.closed)); } else G.position.y -= dt * 0.35;
    }
    this.r.clearDepth(); this.r.render(this.near, this.eye);
  }

  /** Cloth, leaves, dust and flying straw. */
  live(dt, t) {
    // Pennants hang in a calm and swing out along the wind as it picks up.
    const W = this.wind, sp = W.speed / 8, ux = W.speed > 0.05 ? W.x / W.speed : 0, uz = W.speed > 0.05 ? W.z / W.speed : 0, lean = 0.95 * sp, fl = 0.25 + 0.95 * sp;
    for (const f of this.flags) {
      if (!f.visible) break; const p = f.geometry.attributes.position, R = f.userData.rest; this.ft = (this.ft || 0) + dt * (0.6 + 1.5 * sp); const q = this.ft * 1.5 + f.userData.s * 1.3;
      for (let i = 0; i < p.count; i++) { const x = R[i * 3], d = (0.815 - R[i * 3 + 1]) / 1.63, l = d * 1.63, th = lean * (0.55 + 0.45 * d) + 0.05 * fl * Math.sin(q * 1.3 - d * 3) * d, out = l * Math.sin(th); p.setXYZ(i, x + out * ux + d * d * 0.03 * Math.sin(q * 0.6), 0.815 - l * Math.cos(th), out * uz + fl * d * (0.09 * Math.sin(q * 1.4 - d * 4.5 + x * 3) + 0.045 * Math.sin(q * 2.7 - d * 9 + x * 7))); }
      p.needsUpdate = true; f.geometry.computeVertexNormals();
    }
    const M = this._m || (this._m = new T.Object3D());
    if (this.leaves.visible) { this.lp.forEach((l, i) => { l.y -= l.v * dt; l.x += (W.x * 0.21 + 0.3 * Math.sin(t * 0.9 + l.a)) * dt; l.z = clamp(l.z + W.z * 0.1 * dt, -14, -2.6); l.a += dt * (1.3 + l.v * 2); l.b += dt * 1.7; if (l.y < -0.2) { l.y = 4.6 + Math.random(); l.x = (Math.random() - 0.5) * 7 - W.x * 0.3; l.z = -3 - Math.random() * 11; } if (l.x > 4.4) l.x -= 8.6; else if (l.x < -4.4) l.x += 8.6; M.position.set(l.x, l.y, l.z); M.rotation.set(l.a, l.b, Math.sin(l.a) * 0.8); M.scale.setScalar(l.s); M.updateMatrix(); this.leaves.setMatrixAt(i, M.matrix); }); this.leaves.instanceMatrix.needsUpdate = true; const p = this.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) + dt * (W.x * 0.05 + 0.04 * Math.sin(t * 0.5 + i)), y = p.getY(i) + dt * 0.03 * Math.sin(t * 0.7 + i * 2.1); if (x > 2.6) x = -2.6; else if (x < -2.6) x = 2.6; p.setXY(i, x, y); } p.needsUpdate = true; }
    this.bt += dt; if (this.bits.visible) { const slow = 0.55; this.bp.forEach((b, i) => { b.v.y -= 5.5 * dt * slow; b.v.multiplyScalar(1 - 1.4 * dt); b.p.addScaledVector(b.v, dt * slow); b.r.x += dt * 5; b.r.y += dt * 4; M.position.copy(b.p); M.rotation.set(b.r.x, b.r.y, b.r.z); M.scale.set(1, 1, b.l * clamp(2.6 - this.bt * 1.6, 0.001, 1)); M.updateMatrix(); this.bits.setMatrixAt(i, M.matrix); }); this.bits.instanceMatrix.needsUpdate = true; if (this.bt > 1.7) this.bits.visible = false; }
  }

  /** Lets an arrow go along the sight line. A full draw lands on the ring; anything less drops short. */
  shoot(power, yaw, pitch, done) {
    const D = this.D, v = 20 + 38 * Math.min(1, power / 0.93), want = EYE + D * Math.tan(pitch); this.kick = power;
    // How much to loft the arrow so that a full draw comes down exactly on the ring at this distance.
    let p = pitch; for (let i = 0; i < 7; i++) { const t = (D / Math.cos(p) - 0.9 - L) / 58, y = EYE + D * Math.tan(p) - 0.5 * 9.81 * t * t - L * Math.sin(Math.atan(9.81 * t / 58)); p += Math.atan2(want - y, D); }
    const a = makeArrow(); a.position.set(0, EYE, 0); const vel = V(-Math.sin(yaw) * Math.cos(p), Math.sin(p), -Math.cos(yaw) * Math.cos(p)).multiplyScalar(v);
    a.position.addScaledVector(vel, 0.9 / v); this.world.add(a);
    const T0 = (D - 0.9 - L) / 58, k = 2 * RANGES[this.K].drift / (T0 * T0) / 8; // the breeze is a steady gentle push for the whole flight
    this.arrows.push({ a, vel, done, live: true, shake: 0, ax: this.wind.x * k, az: this.wind.z * k, air: 0 }); return a;
  }
  /** An opponent's arrow, from where they stand on the screen to a spot on the target face, x and y metres from the middle. */
  shootFrom(at, x, y, done) {
    const D = this.D, c = this.cam; c.updateMatrixWorld(); const d = V(at.x, at.y, 0.5).unproject(c).sub(c.position).normalize(), P = c.position.clone().addScaledVector(d, 2.6 / -d.z), t = (D + P.z - L) / 58, u = t + L / 58;
    const X = (this.moving ? where((this.roll || 0) + t, RANGES[this.K]).x : 0) + x, vel = V((X - P.x) / u, (TY + y - P.y + 0.5 * 9.81 * t * t + L * 9.81 * t / 58) / u, -58), a = makeArrow(true); a.position.copy(P); this.aimAlong(a, vel); this.world.add(a);
    this.arrows.push({ a, vel, done, live: true, shake: 0, ax: 0, az: 0, air: 0 });
  }
  stepArrows(dt) {
    const DIST = this.D;
    for (const o of this.arrows) {
      const B = o.a.userData.body; if (!o.live) { if (o.shake > 0.004) { o.shake *= Math.exp(-3.6 * dt); o.age += dt; B.rotation.x = Math.sin(o.age * 95) * o.shake * 0.055; B.rotation.y = Math.sin(o.age * 81 + 1) * o.shake * 0.03; } continue; }
      const left = dt, n = 8;
      for (let i = 0; i < n && o.live; i++) {
        const h = left / n, p = o.a.position, z0 = p.z, y0 = p.y, x0 = p.x; p.addScaledVector(o.vel, h); p.y -= 0.5 * 9.81 * h * h; p.x += 0.5 * o.ax * h * h; p.z += 0.5 * o.az * h * h; o.vel.y -= 9.81 * h; o.vel.x += o.ax * h; o.vel.z += o.az * h; o.air += h;
        const dir = o.vel.clone().normalize(), hz = p.z + dir.z * L, hz0 = z0 + dir.z * L;
        if (hz <= -DIST && hz0 > -DIST) {
          const u = (hz0 + DIST) / (hz0 - hz), x = lerp(x0, p.x, u) + dir.x * L, y = lerp(y0, p.y, u) + dir.y * L, tx = lerp(this.was, this.tx, (i + u) / n), hx = x - tx, r = Math.hypot(hx, y - TY);
          o.off = hx; if (r < 0.7) { p.set(hx, y, -DIST).addScaledVector(dir, 0.1 - L); this.mount.add(o.a); this.stick(o, dir); this.shadow(o, hx, y); this.jolt = 1; this.burst(V(x, y, -DIST + 0.02), dir, true); o.done({ hit: true, x: hx, y: y - TY, r, tv: this.tv, blown: 0.5 * o.ax * o.air * o.air, score: r <= FACE ? Math.max(1, 10 - Math.floor(r / FACE * 10)) : 0 }); break; }
        }
        if (p.y + dir.y * L < 0.02) { p.y = 0.02 - dir.y * (L - 0.12); this.stick(o, dir); this.burst(p.clone().addScaledVector(dir, L - 0.1), dir, false); o.done({ hit: false, z: p.z, off: o.off, tv: this.tv, score: 0 }); } else if (p.z < -DIST - 28) { o.live = false; o.a.visible = false; o.done({ hit: false, z: p.z, off: o.off, tv: this.tv, score: 0 }); }
      }
      if (o.live) this.aimAlong(o.a, o.vel);
    }
  }
  /** The low sun throws each arrow's shadow a long way across the paper. */
  shadow(o, x, y) {
    const dx = -SUN.x / SUN.z, dy = -SUN.y / SUN.z, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n, py = y - TY, b = x * ux + py * uy, q = b * b - (x * x + py * py - 0.605 * 0.605), len = Math.min(0.64 * n, q > 0 ? -b + Math.sqrt(q) : 0); if (len < 0.02) return;
    const m = new T.Mesh(new T.PlaneGeometry(len, 0.0085), this.shade); m.position.set(x + ux * len / 2, y + uy * len / 2, -this.D + 0.012); m.rotation.z = Math.atan2(uy, ux); this.mount.add(m); o.dark = m;
  }
  stick(o, dir) { o.live = false; o.shake = 1; o.age = 0; this.aimAlong(o.a, dir); }
  aimAlong(a, v) { a.rotation.order = 'YXZ'; const n = v.clone().normalize(); a.rotation.set(Math.asin(n.y), Math.atan2(-n.x, -n.z), 0); }
  collect() { for (const o of this.arrows) { o.a.removeFromParent(); if (o.dark) { o.dark.removeFromParent(); o.dark.geometry.dispose(); } } this.arrows = []; }
}
