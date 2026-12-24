import { StringHand, SetUp } from '../www/js/hand.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'BAD ', n, x); };
let seed = 5; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, N = s => s * (R() + R() + R() + R() - 2);
const cal = { open: 0.92, grip: 0.45, near: 0.2, travel: 0.26 };
function run(script, { fps = 25, no = 0.02, nz = 0.012, feel = 'normal', lose = 0 } = {}) {
  const log = [], h = new StringHand({ ...cal }, { grab: () => log.push(['grab', T]), shoot: a => log.push(['shoot', T, a.power, a.at]), slack: w => log.push(['slack', T, w]), far: () => log.push(['far', T]) }, feel); let T = 0;
  for (const [ms, o0, o1, z0, z1] of script) { const n = Math.round(ms / 1000 * fps); for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1); T += 1000 / fps; h.feed(o0 === null || R() < lose ? null : { open: o0 + (o1 - o0) * u + N(no), z: (z0 + (z1 - z0) * u) * (1 + N(nz)), x: .5, y: .5 }, T); } }
  return log;
}
const names = l => l.map(q => q[0]).join(' ');
const open = [500, .92, .92, .2, .2], grab = [150, .92, .45, .2, .2], pull = [700, .45, .45, .2, .47], hold = ms => [ms, .45, .45, .47, .47];
for (const fps of [12, 18, 30, 50]) {
  let good = 0, pw = 0; for (let i = 0; i < 200; i++) { const l = run([open, grab, pull, hold(1500), [130, .45, .92, .47, .44], [400, .92, .92, .44, .4]], { fps }); if (names(l) === 'grab shoot') { good++; pw += l[1][2]; } }
  ok(`${fps} looks a second: one grab, one shot`, good >= 198, `${good}/200, mean power ${(pw / good).toFixed(2)}`);
}
{ let f = 0; for (let i = 0; i < 100; i++) if (names(run([open, grab, pull, hold(12000)], { no: 0.07, nz: 0.04 })) !== 'grab') f++; ok('shaky 12 second hold never fires by itself', f === 0, f + '/100'); }
{ let f = 0; for (let i = 0; i < 100; i++) if (names(run([open, grab, pull, hold(12000)], { no: 0.07, nz: 0.04, feel: 'light' })) !== 'grab') f++; console.log('info  same on Easy release', f + '/100'); }
{ let g = 0; for (let i = 0; i < 100; i++) if (names(run([open, grab, pull, hold(1000), [280, null], [400, .92, .92, .45, .45]])) === 'grab shoot') g++; ok('release lost to motion blur still shoots', g >= 98, g + '/100'); }
{ let g = 0; for (let i = 0; i < 100; i++) if (names(run([open, grab, pull, hold(3000), [130, .45, .92, .47, .45], [400, .92, .92, .45, .45]], { lose: .2 })) === 'grab shoot') g++; ok('one look in five missing', g >= 95, g + '/100'); }
{ const l = run([open, grab, pull, hold(500), [900, null]]); ok('hand gone: string eased down, no shot', names(l) === 'grab slack' && l[1][2] === 'lost', names(l)); }
{ const l = run([open, grab, [400, .45, .45, .2, .21], [130, .45, .92, .21, .21], [300, .92, .92, .21, .21]]); ok('letting go without pulling does not shoot', names(l) === 'grab slack', names(l)); }
{ const l = run([open, grab, [500, .45, .45, .2, .33], hold(0), [600, .45, .45, .33, .33], [130, .45, .92, .33, .33], [300, .92, .92, .33, .33]]); ok('half pull gives about half power', l[1] && Math.abs(l[1][2] - .5) < .1, l[1] && l[1][2].toFixed(2)); }
{ const l = run([[500, .92, .92, .46, .46], [150, .92, .45, .46, .46], [500, .45, .45, .46, .46]]); ok('grabbing too far back is refused', !names(l).includes('grab') && names(l).includes('far')); }
{ const l = run([[1500, .45, .45, .2, .2]]); ok('a fist alone does not grab until it has opened', l.length === 0); }
{ const l = run([open, grab, pull, hold(800), [700, .45, .92, .47, .47], [300, .92, .92, .47, .47]]); ok('a slow release still shoots at full power', l[1] && l[1][2] > .9, l[1] && l[1][2].toFixed(2)); }
{ const l = run([open, grab, pull, hold(800), [600, .45, .45, .47, .2], [300, .45, .45, .2, .2], [130, .45, .92, .2, .2], [300, .92, .92, .2, .2]]); ok('easing back down cancels the shot', names(l) === 'grab slack', names(l)); }
{ let g = 0, c; for (let i = 0; i < 100; i++) { const s = []; const S = new SetUp((n, k) => { s.push(n); c = { ...k }; }); let t = 0; for (const [ms, o0, o1, z0, z1] of [[400, null], [900, .9, .9, .2, .2], [200, .9, .42, .2, .2], [1100, .42, .42, .2, .2], [800, .42, .42, .2, .46], [1500, .42, .42, .46, .46]]) for (let k = 0; k < ms / 40; k++) { const u = k / (ms / 40); t += 40; S.feed(o0 === null ? null : { open: o0 + (o1 - o0) * u + N(.02), z: (z0 + (z1 - z0) * u) * (1 + N(.012)), x: .5, y: .5 }, t); } if (s.join() === 'grip,pull,loose') g++; } ok('set-up finishes', g >= 98, `${g}/100 ${JSON.stringify(c)}`); }
process.exit(bad ? 1 : 0);
