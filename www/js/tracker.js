// The selfie camera and the hand-tracking worker. Pictures never leave the phone.
import { measure, median } from './hand.js';

const get = async (u, blob) => { const r = await fetch(u); if (!r.ok) throw new Error('missing ' + u); return blob ? URL.createObjectURL(await r.blob()) : r.arrayBuffer(); };

export class Tracker {
  constructor(on) { this.on = on; this.video = document.createElement('video'); this.video.playsInline = true; this.video.muted = true; this.idle = false; this.ms = []; this.fps = 0; this.ticks = []; this.mode = 'auto'; this.now = null; this.dark = false; this.bad = 0; }

  async load(mode) {
    this.mode = mode;
    const v = 'vision/';
    const [code, loader, wasm, full, lite] = await Promise.all([get('worker.js', 1), get(v + 'vision_wasm_internal.js', 1), get(v + 'vision_wasm_internal.wasm', 1), get(v + 'hand_full.task'), get(v + 'hand_lite.task')]);
    this.worker = new Worker(code);
    this.worker.onmessage = e => this.reply(e.data);
    this.worker.onerror = e => { if (this.wait) { this.wait.no(new Error(e.message || 'worker')); this.wait = null; } else this.idle = true; };
    await this.ask({ files: { loader, wasm, full, lite }, setup: this.pick() });
  }
  pick() { return { model: this.mode === 'quick' || (this.mode === 'auto' && this.slow) ? 'lite' : 'full', gpu: this.mode === 'chip' }; }
  /** One request at a time: a second waits for the first to be answered. */
  ask(m) {
    const go = () => { this.idle = false; return new Promise((yes, no) => { this.wait = { yes, no }; this.worker.postMessage(m); }); };
    return (this.asked = (this.asked || Promise.resolve()).then(go, go));
  }

  async use(mode) {
    this.mode = mode; this.ms = [];
    if (!this.worker) return;
    try { await this.ask({ setup: this.pick() }); }
    catch { this.mode = 'auto'; await this.ask({ setup: this.pick() }); this.on.fallback(); }
  }

  /** Asking twice while the camera is still opening gives the same camera, never a second one. */
  start() { this.stopped = false; if (this.stream) return Promise.resolve(); return this.opening || (this.opening = this.open().finally(() => { this.opening = null; })); }
  async open() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 60 } } });
    if (this.stopped) { s.getTracks().forEach(t => t.stop()); return; }
    this.stream = s; this.video.srcObject = s;
    s.getVideoTracks()[0].onended = () => { if (this.stream !== s) return; this.stop(); this.on.ended(); };
    try { await this.video.play(); } catch (e) { if (this.stream !== s) return; this.stop(); throw e; }
    if (this.stream !== s) return;
    const id = this.run = (this.run || 0) + 1;
    const step = (now, meta) => {
      if (this.run !== id) return;
      this.video.requestVideoFrameCallback(step);
      this.send(meta && meta.captureTime ? Math.min(now, meta.captureTime) : now);
    };
    this.video.requestVideoFrameCallback(step);
  }
  stop() { this.stopped = true; this.run = (this.run || 0) + 1; if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; } }

  async send(t) {
    if (!this.idle) return;
    this.idle = false;
    try {
      const v = this.video, big = Math.max(v.videoWidth, v.videoHeight), k = big > 720 ? 640 / big : 1;
      const f = k < 1 ? await createImageBitmap(v, { resizeWidth: Math.round(v.videoWidth * k), resizeHeight: Math.round(v.videoHeight * k) }) : await createImageBitmap(v);
      this.worker.postMessage({ frame: f, t }, [f]);
    } catch { this.idle = !this.wait; }
  }

  reply(m) {
    if (m.ready || m.failed) {
      const w = this.wait; this.wait = null; this.idle = true;
      if (w) m.ready ? (this.using = m.ready, w.yes()) : w.no(new Error(m.why));
      return;
    }
    if (this.wait) return;
    this.idle = true;
    const n = performance.now();
    this.ticks.push(n); while (n - this.ticks[0] > 1500) this.ticks.shift();
    this.fps = this.ticks.length > 1 ? (this.ticks.length - 1) * 1000 / (n - this.ticks[0]) : 0;
    if (m.hand) {
      this.ms.push(m.ms); if (this.ms.length > 40) this.ms.shift();
      // A slower phone gets the lighter hand model, once, by itself.
      if (this.mode === 'auto' && !this.slow && this.ms.length === 40 && median(this.ms) > 45) { this.slow = true; this.on.slow(); this.use('auto'); }
    }
    // The graphics chip can give up part-way. Go back to the normal way if it keeps failing.
    this.bad = m.why ? this.bad + 1 : 0; if (this.bad >= 8 && this.mode === 'chip') { this.bad = 0; this.use('auto').then(() => this.on.fallback(), () => {}); }
    if (!this.stream) return;
    this.now = m.hand ? { ...m, m: measure(m.hand, m.w, m.h) } : { ...m, m: null };
    this.on.frame(this.now);
  }
}
