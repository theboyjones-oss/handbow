import { Wind, TOP } from '../www/js/wind.js';
let top = 0, sum = 0, n = 0, cross = 0, jump = 0, turn = 0, d = {}; const N = 4000;
for (let i = 0; i < N; i++) { const w = new Wind(); w.round(); for (let q = 0; q < 200; q++) w.step(0.03, false); const a = w.speed, h = w.heading; if (Math.abs(Math.sin(h)) > .42) cross++; d[w.from] = (d[w.from] || 0) + 1; for (let k = 0; k < 6; k++) { top = Math.max(top, w.speed); sum += w.speed; n++; const b = w.speed; w.shift(); for (let q = 0; q < 200; q++) w.step(0.03, false); jump = Math.max(jump, Math.abs(w.speed - b)); } }
const w = new Wind(); const s = w.speed; for (let i = 0; i < 100; i++) w.step(0.03, true); const still = w.speed === s; w.on = false; for (let i = 0; i < 300; i++) w.step(0.03, false);
console.log({ top: top.toFixed(2), mean: (sum / n).toFixed(2), crosswind: (cross / N).toFixed(2), biggestChangeBetweenArrows: jump.toFixed(2), d, heldSteady: still, off: w.speed.toFixed(3) });
if (top > TOP || !still || w.speed > .05) { console.log('BAD'); process.exit(1); }
