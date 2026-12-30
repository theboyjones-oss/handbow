// Plays thousands of championships: checks the draw always makes sense, and how often you'd win at different standards.
import { FOES, ME, SHOOT, draw, finish, mine, versus, winner, rise, guess, add, stray, points, sum } from '../www/js/cup.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'BAD ', n, x); };
{ const wins = {}; let fine = true; for (let i = 0; i < 4000; i++) { const c = draw(); const all = c.rounds.flat().flatMap(m => m.p).filter(Boolean); if (new Set(all).size !== 12) fine = false; finish(c, 0, 60, false); while (!c.champion) finish(c); for (const r of c.rounds) for (const m of r) if (!m.s || !m.p[0] || !m.p[1] || m.p[0] === m.p[1] || winner(m) === ME) fine = false; wins[c.champion] = (wins[c.champion] || 0) + 1; }
  ok('4000 draws: twelve players, every match played, one champion', fine); console.log('     without you:', Object.entries(wins).sort((a, b) => b[1] - a[1]).map(([n, w]) => `${n.split(' ')[0]} ${(w / 40).toFixed(0)}%`).join(', ')); }
const edge = process.argv[2] ? process.argv[2].split(',').map(Number) : undefined, N = 2500; console.log('your usual 25 m score | first cup won | later cups won | out in round one');
for (const sway of [0.0022, 0.003, 0.004, 0.0055, 0.0075, 0.010, 0.014]) {
  let won = [0, 0], one = 0, usual = 0; for (let i = 0; i < 1500; i++) for (let k = 0; k < 6; k++) { const p = stray(sway, 25); usual += points(Math.hypot(p.x, p.y)); }
  for (let n = 0; n < N; n++) { let form = guess(); for (const go of [0, 1]) { const c = draw(); while (mine(c)) { let y = 0, t = 0, d, foe; for (d of SHOOT[c.round]) for (let i = 0; i < 6; i++) { if (!i) foe = rise(versus(c), form, edge); let p = stray(sway, d), r = Math.hypot(p.x, p.y); y += points(r); form = add(form, r, d); p = stray(foe.sway, d); t += points(Math.hypot(p.x, p.y)); }
    let w = y > t; if (y === t) { const a = stray(sway, d), b = stray(foe.sway, d); w = Math.hypot(a.x, a.y) < Math.hypot(b.x, b.y); } if (!w && !c.round) one++; finish(c, y, t, w); } if (c.champion === ME) won[go]++; } }
  console.log((usual / 1500).toFixed(1).padStart(6), (won[0] / N * 100).toFixed(0).padStart(14) + '%', (won[1] / N * 100).toFixed(0).padStart(14) + '%', (one / N / 2 * 100).toFixed(0).padStart(14) + '%'); }
process.exit(bad ? 1 : 0);
