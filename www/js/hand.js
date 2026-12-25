// Turns 21 hand points into "how closed" and "how far", and then into grab, pull and release.
// No screen or camera code, so it can be tested with made-up hands.

const PALM = [0, 1, 5, 9, 13, 17];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

/** One tracker result to simple numbers. Distance is in rough metres from the camera. */
export function measure(hand, w, h) {
  const W = hand.w, P = hand.p;
  const d = (a, b) => Math.hypot(W[a][0] - W[b][0], W[a][1] - W[b][1], W[a][2] - W[b][2]);
  // Closed, from 0 to 1, in whichever way the hand is closed: fingers hooked or balled up...
  const s = [5, 9, 13].map(k => d(k, k + 3) / (d(k, k + 1) + d(k + 1, k + 2) + d(k + 2, k + 3) + 1e-6)).sort((a, b) => a - b);
  const curl = clamp((0.9 - (s[0] + s[1]) / 2) / 0.35, 0, 1);
  // ...or thumb and fingertip brought together in a pinch.
  const pinch = clamp((0.62 - Math.min(d(4, 8), d(4, 12)) / (d(0, 9) + 1e-6)) / 0.34, 0, 1);
  // Compare the palm on screen with the same palm in 3D, seen from the same side.
  // Because both flatten the same way, turning the wrist hardly changes the answer.
  let a = 0, b = 0;
  for (let i = 0; i < PALM.length; i++) for (let j = i + 1; j < PALM.length; j++) {
    const p = PALM[i], q = PALM[j];
    a += ((P[p][0] - P[q][0]) * w) ** 2 + ((P[p][1] - P[q][1]) * h) ** 2;
    b += (W[p][0] - W[q][0]) ** 2 + (W[p][1] - W[q][1]) ** 2;
  }
  const focal = 0.77 * Math.max(w, h), z = focal * Math.sqrt(b / (a + 1e-6));
  let x = 0, y = 0; for (const k of PALM) { x += P[k][0]; y += P[k][1]; }
  let big = 0; for (const p of P) big = Math.max(big, Math.abs(p[0] - x / 6), Math.abs(p[1] - y / 6));
  return { closed: Math.max(curl, pinch), z, x: x / PALM.length, y: y / PALM.length, big };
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

/** How far the hand must open, as a share of how closed it was, before the string goes. */
export const FEEL = { light: 0.64, normal: 0.48, firm: 0.32 };
/** What we assume before we know the player. Metres. */
export const REACH = { travel: 0.23, far: 0.46 };
/** Tidies saved numbers, including ones from before version 0.5. */
export function reach(c) { if (!c) return { ...REACH }; const travel = clamp(+c.travel || REACH.travel, 0.12, 0.42); return { travel, far: clamp(+c.far || (+c.near || 0.2) + travel, 0.26, 0.9) }; }

/**
 * The string hand. Feed it every camera frame. It calls back with
 * grab(), shoot({power, at}), slack(why) and learn(cal).
 *
 * Grabbing is meant to be hard to get wrong: close the hand any natural way, anywhere in view.
 * What counts is the hand closing compared with how it was a moment ago, not matching a set shape.
 */
export class StringHand {
  constructor(cal, on, feel = 'normal') { this.cal = reach(cal); this.on = on; this.feel = feel; this.state = 'away'; this.power = 0; this.busy = false; this.near = 0; this.zf = new Smooth(); this.seen = -1e9; this.clear(); }
  clear() { this.hist = []; this.count = 0; this.recent = []; this.shut = 0; this.tries = 0; this.top = 0; this.rest = 0.1; this.zg = 0; this.must = false; this.near = 0; }

  drop(open = false) { this.state = 'open'; this.power = 0; this.hist = []; this.count = 0; this.recent = []; this.shut = 0; this.tries = 0; this.near = 0; this.must = open; }

  /** Already holding, straight after the set-up steps. */
  hold(t, zg, top = 0.8, rest = 0.1) { this.clear(); this.state = 'held'; this.zg = zg; this.top = top; this.rest = rest; this.seen = t; this.since = t; }

  feed(m, t) {
    if (!m) {
      // Quick moves blur, so the string stays in your fingers through a gap of up to a second or so.
      if (this.state === 'held' && t - this.seen > 1300) { this.drop(); this.state = 'away'; this.on.slack('lost'); }
      else if (this.state !== 'held' && t - this.seen > 350) { this.state = 'away'; this.count = 0; this.near = 0; this.recent = []; this.shut = 0; }
      return;
    }
    if (t - this.seen > 400) this.zf.reset();
    this.seen = t; const z = this.zf.push(m.z, t); this.z = z;
    this.state === 'held' ? this.holding(m, z, t) : this.reaching(m, z, t);
  }

  reaching(m, z, t) {
    if (this.state === 'away') { this.state = 'open'; this.tries = t; } if (!this.tries) this.tries = t;
    const c = m.closed; this.recent.push({ t, c }); while (t - this.recent[0].t > 1100) this.recent.shift();
    const low = [...this.recent].sort((a, b) => a.c - b.c)[Math.floor(this.recent.length * 0.15)].c;
    if (this.must && (c < Math.max(0.4, this.top * 0.55) || t - this.tries > 2500)) this.must = false;                               // after a shot the hand has to have opened
    // The longer someone has been trying, the less it asks for.
    const help = clamp((t - this.tries - 2500) / 5000, 0, 1), need = Math.max(0.46 - 0.12 * help, Math.min(low, 0.45) + 0.26 - 0.08 * help);
    this.near = this.must || this.busy ? 0 : clamp((c - Math.min(low, 0.3)) / Math.max(0.05, need - Math.min(low, 0.3)), 0, 1);
    if (this.busy || this.must) { this.count = 0; this.shut = 0; return; }
    this.count = c >= need ? this.count + 1 : 0;
    this.shut = c >= 0.55 ? (this.shut || t) : 0;                              // a hand that turns up already closed counts too
    if (this.count >= 2 || (c > 0.85 && low < 0.4) || (this.shut && t - this.shut > 260)) {
      this.state = 'held'; this.zg = z; this.since = t; this.top = c; this.rest = Math.min(low, 0.4, c * 0.6); this.count = 0; this.hist = []; this.power = 0; this.near = 1; this.on.grab();
    }
  }

  /** The pull that counts as full. If the string was taken from further back, there is less left to pull, so it needs less. */
  get span() { return clamp(Math.min(this.cal.travel, this.cal.far - this.zg), 0.11, 0.42); }

  holding(m, z, t) {
    if (z < this.zg) this.zg = z;
    const p = clamp((z - this.zg) / this.span, 0, 1), c = m.closed;
    this.top += (c - this.top) * (c > this.top ? 0.5 : 0.03);                    // follow a tightening grip fast, a tiring one slowly
    const up = clamp((this.top - c) / Math.max(0.15, this.top - this.rest), 0, 1.5);
    this.hist.push({ t, p, up, z }); while (this.hist.length > 2 && t - this.hist[0].t > 900) this.hist.shift();
    const limit = 1 - (FEEL[this.feel] || FEEL.normal), settled = t - this.since > 180;   // ignore a wobble in the instant of grabbing
    this.count = up > limit && settled ? this.count + 1 : 0;
    if (this.count >= 2 || (settled && up > Math.max(0.86, limit + 0.2))) {
      // Go back to just before the fingers began to move: that is the shot the archer meant.
      let i = this.hist.length - 1; while (i > 0 && this.hist[i].up > 0.22) i--;
      const at = this.hist[i].t, w = this.hist.filter(h => h.t <= at && h.t >= at - 220), use = w.length ? w : [this.hist[i]], power = median(use.map(h => h.p));
      this.learn(use, power); this.drop(true); if (power < 0.12) this.on.slack('short'); else this.on.shoot({ power, at });
      return;
    }
    if (up < 0.4) this.power = p;
  }

  /** If someone settles at a comfortable pull that is not quite full, shift "full" towards it. */
  learn(use, power) {
    const z = use.map(h => h.z), got = median(z) - this.zg, still = z.length > 2 && Math.max(...z) - Math.min(...z) < 0.03; if (!still || power < 0.6 || got < 0.1) return;
    const raw = got / this.span, k = raw < 0.94 ? 0.35 : raw > 1.35 ? 0.12 : 0; if (!k) return;
    this.cal = reach({ travel: this.cal.travel + (got * 1.03 - this.cal.travel) * k, far: this.cal.far + (median(z) - this.cal.far) * k }); this.on.learn && this.on.learn(this.cal);
  }
}

/** First time only: take the string, pull back, hold. Learns the length of this person's pull. */
export class SetUp {
  constructor(on) {
    this.on = on; this.step = 'grab'; this.fill = 0; this.why = ''; this.w = [];
    this.s = new StringHand(null, { grab: () => { this.step = 'pull'; this.w = []; this.fill = 0; on('pull'); }, shoot: () => this.again(), slack: () => this.again() }, 'firm');
  }
  again() { this.step = 'grab'; this.w = []; this.fill = 0; this.on('grab'); }
  feed(m, t) {
    this.s.feed(m, t); this.why = m ? '' : 'nohand'; if (!m) return;
    if (this.step === 'grab') { this.fill = this.s.near; return; }
    const z = this.s.z, got = z - this.s.zg; if (got < 0.09) { this.w = []; this.fill = 0; return; }
    const w = this.w; w.push({ t, z }); const v = () => { const q = w.map(o => o.z); return Math.max(...q) - Math.min(...q); }; while (w.length > 1 && v() > z * 0.15) w.shift();
    const full = t - w[0].t; this.fill = clamp(full / 700, 0, 1);
    if (w.length >= 4 && full >= 700) { const far = median(w.map(o => o.z)), cal = reach({ travel: (far - this.s.zg) * 0.95, far }); this.step = 'loose'; this.on('loose', cal, this.s); }
  }
}
