// How good the eleven opponents are, matches, and the World Championship.
import { PEOPLE } from './archers.js';

/* off: how far each one's darts stray in Gareth's darts game, in metres, thrown from 2.37 m. The same unsteadiness of hand
   gives the same angle of error with a bow, so an arrow strays by that much for every 2.37 m it flies. Easiest first. */
const OCHE = 2.37;
export const FOES = [['Colin Peabody', 0.0127], ['Kev Doyle', 0.0119], ['Barry Holt', 0.0111], ['Stan Wilkes', 0.0104], ['Priya Nair', 0.0096], ['Agnes McLeod', 0.006], ['Omar Haddad', 0.0057], ['Gary Stubbs', 0.0053], ['Yuki Tanaka', 0.0051], ['Margaret Bell', 0.0047], ['Joost Bakker', 0.0043]]
  .map(([name, off], i) => ({ ...PEOPLE.find(o => o.name === name), sway: off / OCHE, level: i + 1, first: name.split(' ')[0] }));

const RING = 0.061, FACE = 0.61;
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** Where an arrow lands, in metres from the middle. Very wild ones are left out, as they are in the darts game. */
export function stray(sway, d) { let x, y; do { x = bell(); y = bell(); } while (x * x + y * y > 7.8); return { x: x * sway * d, y: y * sway * d }; }
export const points = r => (r <= FACE ? Math.max(1, 10 - Math.floor(r / RING)) : 0);
const arrow = (sway, d) => { const p = stray(sway, d); return Math.hypot(p.x, p.y); };
export const six = (sway, d) => { let t = 0; for (let i = 0; i < 6; i++) t += points(arrow(sway, d)); return t; };

/* ---------- how well you have been shooting ---------- */
/** miss: how far from the middle you usually land, for every metre of distance. A gentle guess until we know. */
export function guess(best = {}) { const b = best[25] ? [best[25], 25] : best[10] ? [best[10], 10] : best[50] ? [best[50], 50] : null; return { miss: b ? Math.max(0.0022, (10.9 - b[0] / 6) * RING * 1.25 / b[1]) : 0.011, n: b ? 12 : 0 }; }
/** Adds one arrow. The first few count for a lot, so it soon gets the measure of you. */
export const add = (form, r, d) => { const n = form.n || 0, k = Math.max(0.05, 1 / (n + 4)); return { miss: form.miss * (1 - k) + Math.min(r, 1.1) / d * k, n: Math.min(99, n + 1) }; };
/** A championship opponent, as they play you: a shade below your own standard, less so the better they are, but never above their own.
    The darts game does the same. In a friendly match they always play to their own standard. */
export function rise(o, form, edge = EDGE) {
  const you = form.miss / 1.2533, w = Math.min(1, Math.max(0, (you - 0.003) / 0.009)), k = (o.level - 1) / 10, a = edge[0] + (edge[2] - edge[0]) * w, b = edge[1] + (edge[3] - edge[1]) * w;
  return { ...o, sway: Math.max(o.sway, you * (a + (b - a) * k)) };
}
/* How much less steady than you: the easiest and the hardest opponent, if you are a good shot, and then if you are a beginner */
export const EDGE = [1.36, 1.17, 1.65, 1.42];

/* ---------- the championship ---------- */
export const ROUNDS = ['Round one', 'Quarter-final', 'Semi-final', 'Final'], SHOOT = [[25], [25], [10, 25], [10, 25, 50]], ME = 'You';
export const who = n => FOES.find(o => o.name === n) || null;
export const sum = l => l.reduce((a, b) => a + b, 0);
const mixUp = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const pair = (a, b) => ({ p: [a, b], s: null });   // two players, and their scores once it has been shot. off: 0 or 1 if a shoot-off settled it
/** A new draw. The best four go straight to the quarter-finals, and the best two can only meet in the final. */
export function draw() {
  const best = [...FOES].sort((a, b) => b.level - a.level).map(o => o.name), rest = mixUp([ME, ...best.slice(4)]), top = [best[0], best[3], best[2], best[1]];
  return { round: 0, rounds: [[0, 1, 2, 3].map(i => pair(rest[i * 2], rest[i * 2 + 1])), top.map(n => pair(n, null)), [pair(null, null), pair(null, null)], [pair(null, null)]], out: -1, champion: null, match: null };
}
/** A match between two opponents, arrow by arrow. */
export function playOff(a, b, ds) { const A = who(a).sway, B = who(b).sway, s = [0, 0]; for (const d of ds) { s[0] += six(A, d); s[1] += six(B, d); } const d = ds[ds.length - 1]; return { s, off: s[0] === s[1] ? (arrow(A, d) < arrow(B, d) ? 0 : 1) : undefined }; }
export const winner = m => m.p[m.off ?? (m.s[0] > m.s[1] ? 0 : 1)];
/** Your next match, or null if you are out or it is all over. */
export const mine = c => c.champion || c.out >= 0 ? null : c.rounds[c.round].find(m => m.p.includes(ME));
export const versus = c => { const m = mine(c); return m && who(m.p.find(n => n !== ME)); };
/** Finishes the round: your score, theirs and whether you won, if you were in it, and everybody else's matches. Winners go through. */
export function finish(c, you, them, won) {
  const now = c.rounds[c.round], next = c.rounds[c.round + 1], my = mine(c), ds = SHOOT[c.round];
  now.forEach((m, i) => {
    if (m === my) { const at = m.p.indexOf(ME); m.s = at ? [them, you] : [you, them]; if (you === them) m.off = won ? at : 1 - at; if (!won) c.out = c.round; } else Object.assign(m, playOff(...m.p, ds));
    const w = winner(m); if (!next) c.champion = w; else if (c.round === 0) next[i].p[1] = w; else next[i >> 1].p[i % 2] = w;
  });
  c.match = null; if (next) c.round++; return c;
}
