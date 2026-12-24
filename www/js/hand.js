// Turns 21 hand points into "how open", "how far", and then into grab, pull and release.
// No screen or camera code, so it can be tested with made-up hands.

const PALM = [0, 1, 5, 9, 13, 17];
const FINGERS = [5, 9, 13];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

/** One tracker result to simple numbers. Distance is in rough metres from the camera. */
export function measure(hand, w, h) {
  const W = hand.w, P = hand.p;
  const d = (a, b) => Math.hypot(W[a][0] - W[b][0], W[a][1] - W[b][1], W[a][2] - W[b][2]);
  // 1 is a dead straight finger, about 0.35 is a closed fist.
  let open = 0;
  for (const k of FINGERS) open += d(k, k + 3) / (d(k, k + 1) + d(k + 1, k + 2) + d(k + 2, k + 3) + 1e-6);
  open /= FINGERS.length;
  // Compare the palm on screen with the same palm in 3D, seen from the same side.
  // Because both flatten the same way, turning the wrist hardly changes the answer.
  let a = 0, b = 0;
  for (let i = 0; i < PALM.length; i++) for (let j = i + 1; j < PALM.length; j++) {
    const p = PALM[i], q = PALM[j];
    a += ((P[p][0] - P[q][0]) * w) ** 2 + ((P[p][1] - P[q][1]) * h) ** 2;
    b += (W[p][0] - W[q][0]) ** 2 + (W[p][1] - W[q][1]) ** 2;
  }
  const focal = 0.77 * Math.max(w, h);
  const z = focal * Math.sqrt(b / (a + 1e-6));
  let x = 0, y = 0;
  for (const k of PALM) { x += P[k][0]; y += P[k][1]; }
  return { open, z, x: x / PALM.length, y: y / PALM.length };
}

/** Steady when the hand is still, quick when it moves (a "one euro" filter). */
export class Smooth {
  constructor(min = 1.6, beta = 14) { this.min = min; this.beta = beta; this.v = null; this.d = 0; this.t = 0; }
  reset() { this.v = null; this.d = 0; }
  push(x, t) {
    if (this.v === null) { this.v = x; this.t = t; return x; }
    const dt = clamp((t - this.t) / 1000, 0.004, 0.2); this.t = t;
    const k = c => 1 - Math.exp(-2 * Math.PI * c * dt);
    this.d += ((x - this.v) / dt - this.d) * k(1.5);
    this.v += (x - this.v) * k(this.min + this.beta * Math.abs(this.d));
    return this.v;
  }
}

export const FEEL = { light: 0.36, normal: 0.5, firm: 0.64 };

/**
 * The string hand. Feed it every camera frame; it calls back with
 * grab(), shoot({power, at}), slack() and far().
 * cal: { open, grip, near, travel }
 */
export class StringHand {
  constructor(cal, on, feel = 'normal') {
    this.cal = cal; this.on = on; this.feel = feel;
    this.state = 'away'; this.power = 0; this.busy = false;
    this.zf = new Smooth(); this.clear();
  }
  clear() { this.hist = []; this.count = 0; this.seen = 0; this.armed = false; this.base = this.cal ? this.cal.grip : 0.4; this.zg = 0; }

  /** Start already holding the string, straight after the set-up steps. */
  hold(t) { this.clear(); this.state = 'held'; this.zg = this.cal.near; this.seen = t; }

  drop() { this.state = 'open'; this.power = 0; this.hist = []; this.count = 0; this.armed = false; }

  feed(m, t) {
    if (!m) {
      // A fast release blurs for a frame or two, so a short gap is forgiven.
      if (this.state === 'held' && t - this.seen > 550) { this.drop(); this.state = 'away'; this.on.slack('lost'); }
      else if (this.state !== 'held' && t - this.seen > 250) { this.state = 'away'; this.count = 0; }
      return;
    }
    if (t - this.seen > 400) this.zf.reset();
    this.seen = t;
    const c = this.cal, z = this.zf.push(m.z, t), span = Math.max(0.12, c.open - c.grip);

    if (this.state !== 'held') {
      if (this.state === 'away') this.state = 'open';
      if (m.open > c.grip + span * 0.55) this.armed = true;       // must open before grabbing again
      const curled = m.open < c.grip + span * 0.36;
      this.count = curled && this.armed && !this.busy ? this.count + 1 : 0;
      if (this.count >= 2) {
        if (z > c.near + c.travel * 0.5) { this.on.far(); this.count = 0; return; }
        this.state = 'held'; this.zg = Math.min(z, c.near + c.travel * 0.25); this.base = Math.min(m.open, c.grip + span * 0.3);
        this.count = 0; this.hist = []; this.power = 0; this.on.grab();
      }
      return;
    }

    if (z < this.zg) this.zg = Math.max(z, c.near * 0.7);
    const p = clamp((z - this.zg) / c.travel, 0, 1);
    const up = (m.open - this.base) / Math.max(0.12, c.open - this.base);
    this.hist.push({ t, p, up });
    while (this.hist.length > 2 && t - this.hist[0].t > 700) this.hist.shift();
    if (up < 0.2) this.base += (m.open - this.base) * 0.08;         // the grip relaxes a little over a long hold

    const limit = FEEL[this.feel] || 0.5;
    this.count = up > limit ? this.count + 1 : 0;
    if (this.count >= 2 || up > Math.max(0.82, limit + 0.2)) {
      // Go back to just before the fingers began to move: that is the shot the archer meant.
      let i = this.hist.length - 1;
      while (i > 0 && this.hist[i].up > 0.2) i--;
      const at = this.hist[i].t, w = this.hist.filter(h => h.t <= at && h.t >= at - 200);
      const power = median((w.length ? w : [this.hist[i]]).map(h => h.p));
      this.drop();
      if (power < 0.12) this.on.slack('short'); else this.on.shoot({ power, at });
      return;
    }
    if (up < 0.35) this.power = p;
  }
}

/** The guided set-up: open hand, grip, pull back. Works out this person's own numbers. */
export class SetUp {
  constructor(on) { this.on = on; this.step = 'open'; this.w = []; this.cal = {}; this.fill = 0; this.why = ''; }
  steady(ms, tol, get) {
    const w = this.w, spread = () => { const v = w.map(get); return Math.max(...v) - Math.min(...v); };
    while (w.length > 1 && spread() > tol) w.shift();
    const full = w[w.length - 1].t - w[0].t;
    this.fill = clamp(full / ms, 0, 1);
    return w.length >= 5 && full >= ms;
  }
  next(s) { this.step = s; this.w = []; this.fill = 0; this.why = ''; this.on(s, this.cal); }
  feed(m, t) {
    if (!m) { if (this.w.length && t - this.w[this.w.length - 1].t > 300) { this.w = []; this.fill = 0; } this.why = 'nohand'; return; }
    this.why = '';
    const w = this.w, c = this.cal, v = k => median(w.map(q => q[k]));
    if (this.step === 'open') {
      if (m.open < 0.74) { this.w = []; this.fill = 0; this.why = 'spread'; return; }
      w.push({ ...m, t }); if (this.steady(500, 0.16, q => q.open)) { c.open = v('open'); this.next('grip'); }
    } else if (this.step === 'grip') {
      if (m.open > c.open - 0.2) { this.w = []; this.fill = 0; return; }
      if (m.z > 0.42) { this.w = []; this.fill = 0; this.why = 'closer'; return; }
      w.push({ ...m, t }); if (this.steady(600, 0.14, q => q.open)) { c.grip = v('open'); c.near = v('z'); this.next('pull'); }
    } else if (this.step === 'pull') {
      if (m.open > c.grip + (c.open - c.grip) * 0.6) { this.w = []; this.fill = 0; this.why = 'grip'; return; }
      if (m.z < c.near + Math.max(0.1, c.near * 0.4)) { this.w = []; this.fill = 0; return; }
      w.push({ ...m, t });
      if (this.steady(900, m.z * 0.16, q => q.z)) { c.travel = (v('z') - c.near) * 0.94; this.next('loose'); }
    }
  }
}
