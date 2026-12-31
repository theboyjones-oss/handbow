// A light breeze. It is set for each round, shifts a little between arrows, and never tops 8 mph.
// heading: which way the air is moving. 0 is towards the target, +90 degrees is left to right.
const RAD = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const TOP = 8;

export class Wind {
  constructor(rand = Math.random) { this.rand = rand; this.on = true; this.cap = TOP; this.t = rand() * 100; this.round(); this.speed = this.base; this.heading = this.way; }
  /** A fresh breeze. Usually across the range, because that is the one you have to read. */
  round() {
    const r = this.rand; this.base = 1.5 + 6 * r() ** 1.15;
    this.way = r() < 0.2 ? (r() * 2 - 1) * Math.PI : wrap(((r() < 0.5 ? -90 : 90) + (r() * 2 - 1) * 50) * RAD);
  }
  /** A small shift between arrows, so the last shot is still a good guide to the next. */
  shift() { const r = this.rand; this.base = clamp(this.base + (r() * 2 - 1) * 1.2, 1, 7.5); this.way = wrap(this.way + (r() * 2 - 1) * 16 * RAD); }
  /** steady: hold still while the bow is drawn, so nothing changes under your aim. */
  step(dt, steady) {
    if (!steady) this.t += dt; const g = Math.sin(this.t * 0.7) * 0.6 + Math.sin(this.t * 1.7 + 1) * 0.4, k = 1 - Math.exp(-dt * 1.6);
    if (!this.on) { this.speed = 0; return; } if (steady) return; const v = clamp(this.base * (1 + 0.07 * g), 0, TOP) * this.cap / TOP;
    this.speed += (v - this.speed) * k; this.heading = wrap(this.heading + wrap(this.way + 0.05 * Math.sin(this.t * 0.45) - this.heading) * k);
  }
  get x() { return this.speed * Math.sin(this.heading); }          // mph to the right
  get z() { return -this.speed * Math.cos(this.heading); }         // mph back towards the archer
  /** Where it is coming from, in words. */
  get from() { if (this.speed < 0.75) return 'Calm'; const s = Math.sin(this.heading), c = Math.cos(this.heading); return Math.abs(s) > 0.42 ? (s > 0 ? 'From left' : 'From right') : c > 0 ? 'Behind you' : 'Head-on'; }
}
