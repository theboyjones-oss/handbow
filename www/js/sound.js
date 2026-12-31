// Every sound is made on the spot, so there are no audio files to load.
let ac, out, noise, creak = 0; export const sound = { on: true };
export function wake() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
export const state = () => (ac ? ac.state : 'none');
export function sleep() { if (ac && ac.state === 'running') ac.suspend(); }
let air = null;
/** A breath of wind, louder as it freshens. */
export function breeze(v) {
  if (!ac || ac.state !== 'running') return; const want = sound.on && v > 0 ? 0.012 + 0.05 * v : 0;
  if (!air) { if (!want) return; const s = ac.createBufferSource(), a = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; a.type = 'lowpass'; a.Q.value = 0.6; g.gain.value = 0; s.connect(a).connect(g).connect(ac.destination); s.start(); air = { a, g, w: -1 }; }
  if (Math.abs(want - air.w) > 0.002) { air.w = want; air.g.gain.setTargetAtTime(want, ac.currentTime, 0.7); air.a.frequency.setTargetAtTime(260 + 420 * v, ac.currentTime, 0.9); }
}
function hiss(f, q, vol, len, type = 'bandpass', to) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.8); s.stop(t + len);
}
function tone(f, to, vol, len, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
const ok = () => sound.on && ac && ac.state === 'running';
export const sfx = {
  grab() { if (ok()) { hiss(1900, 3, 0.12, 0.05); tone(210, 150, 0.08, 0.07, 'triangle'); } },
  /** Wood and string under strain: little cracks as the draw grows. */
  draw(p) { if (!ok()) return; if (Math.abs(p - creak) > 0.045) { if (p > creak) { hiss(500 + 700 * p + Math.random() * 250, 14, 0.12 + 0.3 * p, 0.045); tone(95 + 50 * p, 80, 0.05 * p + 0.01, 0.06, 'sawtooth'); } creak = p; } },
  loose(p) { creak = 0; if (ok()) { tone(170 + 90 * p, 62, 0.5, 0.22, 'triangle'); tone(520, 180, 0.12, 0.12, 'square'); hiss(2600, 1.2, 0.5 * p + 0.1, 0.32, 'bandpass', 500); } },
  hit() { if (ok()) { tone(150, 48, 0.8, 0.16); hiss(700, 0.8, 0.7, 0.09, 'lowpass'); } },
  miss() { if (ok()) { tone(85, 40, 0.35, 0.18); hiss(350, 0.7, 0.35, 0.16, 'lowpass'); } },
  score(n) { if (ok()) [0, 4, 7].slice(0, n > 8 ? 3 : n > 5 ? 2 : 1).forEach((s, i) => setTimeout(() => ok() && tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.13, 0.4, 'triangle'), 90 * i)); },
  /** People clapping: lots of short, uneven slaps. */
  clap(long = 1.6) { if (ok()) for (let i = 0; i < 70 * long; i++) { const t = Math.random() ** 1.3 * long; setTimeout(() => ok() && hiss(900 + Math.random() * 1400, 1.6, 0.09 * (1 - 0.6 * t / long), 0.03 + Math.random() * 0.03), t * 1000); } },
  clunk() { if (ok()) { tone(140, 85, 0.10, 0.09, 'triangle'); hiss(420, 2, 0.10, 0.06); } },
  tick() { if (ok()) tone(880, 880, 0.08, 0.08, 'triangle'); },
};
