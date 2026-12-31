import { Scene, RANGES, level, metres } from './scene.js';
import { where } from './mover.js';
import { Tracker } from './tracker.js';
import { StringHand, SetUp, reach } from './hand.js';
import { Wind } from './wind.js';
import { Archer, portrait } from './archers.js';
import { FOES, ROUNDS, SHOOT, ME, who, sum, draw, finish as advance, mine, versus, winner, rise, guess, add, stray, six } from './cup.js';
import { sfx, sound, state, wake, sleep, breeze } from './sound.js';

const $ = s => document.querySelector(s), body = document.body, N = window.Native || null, ARROWS = 6;
const store = {
  get(k, d) { try { const v = N ? N.load(k) : localStorage.getItem('hb_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { const s = JSON.stringify(v); N ? N.save(k, s) : localStorage.setItem('hb_' + k, s); } catch { /* private mode */ } },
};
const G = { mode: 'home', touch: false, scores: [], best: store.get('bests', {}), dist: RANGES[store.get('dist', 10)] ? store.get('dist', 10) : 10, cal: store.get('cal', null), opt: { track: 'auto', feel: 'normal', sound: true, wind: true, ...store.get('opt', {}) }, yaw: 0, pitch: 0, zero: null, aims: [], shown: 0, close: false, flying: false, hand: null, sees: 0, tip: 0, drawn: 0, grabs: 0, roll: 0, shots: store.get('shots', 0), at: null, beat: store.get('beat', {}), run: 0, match: null, turn: '', pending: false, hurry: false, forms: store.get('forms', {}) };
sound.on = G.opt.sound; const wind = new Wind(); wind.on = G.opt.wind;
const buzz = k => { if (N) N.haptic(k); else if (navigator.vibrate) navigator.vibrate(k === 2 ? 35 : 12); };
const flat = () => level(G.dist), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const foe = new Archer($('#foe'));
let scene; try { scene = new Scene($('#view')); } catch { /* told below */ }

/* ---------- aiming: the phone is the bow ---------- */
const drag = { x: 0, y: 0 };
function direction() {
  const s = N ? N.aim() : window.AIM; if (!s) return null; const v = s.split(',').map(Number);
  if (v.length === 4) { // which way the back of the phone faces, from the turning sensor
    const [x, y, z, w] = v, dx = -2 * (x * z + w * y), dy = -2 * (y * z - w * x), dz = -(1 - 2 * (x * x + y * y));
    return { yaw: Math.atan2(-dx, dy), pitch: Math.asin(clamp(dz, -1, 1)) };
  }
  const n = Math.hypot(v[0], v[1], v[2]) || 1; // no turning sensor: lean left and right instead
  return { yaw: Math.asin(clamp(v[0] / n, -1, 1)), pitch: Math.asin(clamp(-v[2] / n, -1, 1)) };
}
function centre() { const d = direction(); G.zero = d; G.yaw = 0; G.pitch = flat(); drag.x = drag.y = 0; G.aims = []; }
function aim(dt, now) {
  const d = direction(); let y = drag.x, p = drag.y;
  if (d) { if (!G.zero) G.zero = d; y = wrap(d.yaw - G.zero.yaw) * RANGES[G.dist].gain; p = (d.pitch - G.zero.pitch) * RANGES[G.dist].gain; }
  y = clamp(y, -0.5, 0.5); p = clamp(p, -0.2, 0.3) + flat(); const k = 1 - Math.exp(-dt * 22);
  G.yaw += (y - G.yaw) * k; G.pitch += (p - G.pitch) * k;
  G.aims.push({ t: now, y: G.yaw, p: G.pitch, m: bearing() }); while (now - G.aims[0].t > 1200) G.aims.shift();
}
/** Where the bow pointed just before the fingers opened, so the jolt of letting go is not counted. */
function aimAt(t) {
  const w = G.aims.filter(a => a.t <= t - 20 && a.t >= t - 150), use = w.length ? w : G.aims.filter(a => a.t <= t).slice(-1); if (!use.length) return { y: G.yaw, p: G.pitch, m: bearing() };
  const mean = k => use.reduce((s, a) => s + a[k], 0) / use.length; return { y: mean('y'), p: mean('p'), m: mean('m') };
}
/** The direction of a rolling target as last drawn. Always 0 for one that stands still. */
const bearing = () => (RANGES[G.dist].m && scene ? -Math.atan2(scene.tx, scene.D) : 0);

/** Does something shortly, unless that round has been left or started again by then. */
const later = (ms, f) => { const r = G.run; setTimeout(() => { if (r === G.run) f(); }, ms); };

/* ---------- one shot ---------- */
const string = new StringHand(G.cal, {
  grab() { sfx.grab(); buzz(2); G.grabs++; if (Math.abs(G.yaw) > 0.15 || Math.abs(G.pitch - flat()) > 0.15) { centre(); say('Aim centred on the target', 1500); } },
  shoot({ power, at }) {
    // The aim is read from just before the fingers opened, and a rolling target has moved on since. Carry the aim along with it.
    const a = aimAt(at); loose(power, a.y + bearing() - a.m, a.p);
  },
  slack(why) { G.drawn = 0; say(why === 'lost' ? 'Lost sight of your hand. Raise it to the camera again.' : 'Pull back further, then open your hand.', 2200); },
  learn(cal) { G.cal = cal; store.set('cal', cal); },
}, G.opt.feel);

function loose(power, yaw, pitch) {
  if (G.mode !== 'play' || G.flying) return;
  G.flying = true; string.busy = true; if (!G.touch) store.set('shots', ++G.shots); G.drawn = 0; $('#hint').textContent = ''; sfx.loose(power); buzz(2);
  const n = G.scores.length;
  scene.shoot(power, yaw, pitch, r => {
    if (n !== G.scores.length) return; G.scores.push(r.score); G.last = { ...r, power }; learnForm(r); if (G.match && G.match.so) G.match.so.r = r.hit ? r.r : 9; keep(); card();
    r.hit ? sfx.hit() : sfx.miss(); if (r.score) { buzz(1); setTimeout(() => sfx.score(r.score), 160); }
    if (r.hit) later(90, () => { if (n === G.scores.length - 1 && G.flying) G.close = true; });
    const lead = RANGES[G.dist].m && Math.abs(r.tv) > 0.3 ? (r.hit ? r.x : r.off ?? 0) * Math.sign(r.tv) : 0, late = Math.abs(lead) < 0.09 ? '' : lead < 0 ? (r.score ? 'A touch behind it' : 'Behind it. Aim further ahead.') : r.score ? 'A touch ahead of it' : 'Too far ahead of it';
    call(r.score || 'Miss', r.score === 10 ? 'Dead centre' : late && power >= 0.9 ? late : r.score ? (Math.abs(r.blown) >= 0.035 ? `Wind took it ${Math.round(Math.abs(r.blown) * 100)} cm ${r.blown > 0 ? 'right' : 'left'}` : '') : r.hit ? 'Just off the edge' : power < 0.9 ? 'Too low. Pull right back.' : 'Wide of the target');
    later(1850, () => { G.close = false; }); later(2000, () => { wind.shift(); proceed(); });
  });
}
/** What happens after your arrow, or as soon as you are back from the menu. */
function proceed() {
  if (G.mode !== 'play') { G.pending = true; return; } G.pending = false; const M = G.match;
  if (M && cur(M).them.length < cur(M).you.length) return theirs();
  G.flying = false; string.busy = false; if (G.scores.length >= quota()) M ? legOver() : finish(); else card();
}

function call(big, small) { const c = $('#call'); c.classList.remove('go'); c.classList.toggle('top', big >= 9); c.textContent = big; c.classList.toggle('words', typeof big !== 'number'); if (small) { const s = document.createElement('small'); s.textContent = small; c.append(s); } void c.offsetWidth; c.classList.add('go'); }
const disc = (l, i, on) => i < l.length ? `<li class="c${l[i]}">${l[i] || '–'}</li>` : `<li${i === l.length && on ? ' class="now"' : ''}></li>`, discs = (l, on) => Array.from({ length: quota() }, (_, i) => disc(l, i, on)).join('');
function card() {
  const M = G.match, m = metres(G.dist), mv = RANGES[G.dist].m; body.classList.toggle('versus', !!M);
  $('#far').textContent = M ? [M.so ? 'Shoot-off' : M.cup ? ROUNDS[M.round] : '', mv ? 'moving target' : '', m + ' metres'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) : mv ? `Moving target, ${m} metres` : m + ' metres';
  $('#card').innerHTML = M ? '' : discs(G.scores, true); if (!M) { $('#duel').innerHTML = ''; return; }
  const n = cur(M), side = (name, l, k, on) => `<div class="side${on ? ' on' : ''}"><b>${name}</b><ol>${discs(l, on)}</ol><strong>${total(M, k)}</strong></div>`; $('#duel').innerHTML = side('You', n.you, 'you', n.you.length === n.them.length) + side(M.foe.first, n.them, 'them', G.turn === 'them' && n.them.length < n.you.length);
}
function say(t, ms = 1800) { $('#hint').textContent = t; G.tip = performance.now() + ms; }
/** The ghost hand's little loop: reach, close, pull, open. Shown while no hand is in view. */
function demo(now) {
  const idle = now - Math.max(G.sees, G.began || 0), show = G.mode === 'play' && !G.touch && !G.flying && string.state === 'away' && idle > (G.shots < 3 ? 900 : 3500); if (!show) { G.demo0 = 0; return { show: false, closed: 0, pull: 0, step: 0 }; }
  if (!G.demo0) G.demo0 = now; const t = ((now - G.demo0) / 1000) % 5.4, e = (a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  return { show: t < 4.7, closed: 0.92 * e(1.3, 1.75) * (1 - e(3.85, 3.98)), pull: e(1.95, 3.0) * (1 - e(3.86, 3.95)), step: t < 1.1 ? 0 : t < 1.95 ? 1 : t < 3.6 ? 2 : 3, gone: t > 3.9 };
}
function guide(now) {
  if (now < G.tip || G.flying || G.mode !== 'play') return; let t = '';
  if (G.touch) t = drag.on ? (G.drawn > 0.93 ? 'Lift your finger to shoot' : 'Keep pulling down') : 'Drag down to draw the bow';
  else if (string.state === 'held') t = G.drawn > 0.93 ? 'Open your hand to shoot' : G.drawn > 0.55 ? 'A bit further back' : 'Pull back towards you';
  else if (string.state === 'away') {
    const d = demo(now); t = tracker && tracker.dark ? 'It’s too dark to see your hand' : d.show && d.step ? ['', 'Close your hand to grab', 'Pull back', 'Open to shoot'][d.step] : 'Raise your hand to the camera at the top';
  } else {
    const m = G.at; t = !m ? '' : m.big > 0.46 || m.z < 0.09 ? 'A little further from the phone' : m.y > 0.86 ? 'Raise your hand a little' : m.y < 0.1 ? 'Lower your hand a little' : m.x < 0.1 || m.x > 0.9 ? 'Move your hand to the middle' : string.must ? 'Open your hand' : string.near > 0.55 ? 'Nearly. Close it a bit more' : 'Close your hand to grab the string';
  }
  if ($('#hint').textContent !== t) $('#hint').textContent = t;
}

/* ---------- playing against someone ---------- */
const cur = M => M.so || M.legs[M.leg], quota = () => (G.match && G.match.so ? 1 : ARROWS), total = (M, k) => sum(M.legs.flatMap(l => l[k]));
const mode = () => (G.touch ? 'touch' : 'hand'), form = () => G.forms[mode()] || guess(G.best);
function learnForm(r) { if (RANGES[G.dist].m) return; G.forms[mode()] = add(form(), r.hit ? r.r : 0.9, metres(G.dist)); store.set('forms', G.forms); }
/** A match over one or more distances, six arrows each. Carries on from saved if there is one. */
const versusMatch = (o, ds, cup, round, saved) => ({ foe: o, ds, cup, round, leg: 0, legs: ds.map(() => ({ you: [], them: [] })), so: null, ...saved });
/** Championship matches are saved after every arrow. */
function keep() { const M = G.match; if (!M || !M.cup) return; const c = store.get('cup', null); if (!c) return; c.match = { leg: M.leg, legs: M.legs, so: M.so }; store.set('cup', c); }
function leg() {
  const M = G.match; G.dist = M.ds[M.leg]; G.roll = 0; scene.setRange(G.dist); wind.round(); wind.cap = RANGES[G.dist].breeze || 8; G.scores = cur(M).you; M.sway = (M.cup ? rise(M.foe, form()) : M.foe).sway; G.turn = ''; G.close = false; centre(); card(); keep();
}
function playMatch() {
  const M = G.match; ready(); leg(); page('play', ''); card(); foe.set(M.foe); foe.rest(); G.flying = true; string.busy = true; $('#hint').textContent = '';
  const fresh = !cur(M).you.length; if (fresh) call(M.so ? 'Shoot-off' : M.cup ? ROUNDS[M.round] : `${metres(G.dist)} metres`, `You v ${M.foe.name}`); later(fresh ? 1900 : 300, proceed);
}
/** The opponent's arrow. Tap the screen to hurry them along. */
function theirs() {
  const M = G.match, n = cur(M), d = metres(G.dist), wait = (ms, f) => later(G.hurry ? ms * 0.3 : ms, f);
  G.turn = 'them'; G.hurry = false; foe.rate = 1; foe.rest(); foe.set(M.foe); card(); $('#hint').textContent = `${M.foe.first} to shoot`;
  wait(300, () => foe.shoot(() => {
    const p = stray(M.sway * (RANGES[G.dist].m ? 1.2 : 1), d); sfx.loose(0.8);
    scene.shootFrom(foe.from, p.x, p.y, r => {
      if (M !== G.match) return; $('#hint').textContent = ''; n.them.push(r.score); if (M.so) M.so.t = r.hit ? r.r : 9; keep(); card(); r.hit ? sfx.hit() : sfx.miss();
      if (r.hit && !G.hurry) later(90, () => { if (G.turn === 'them') G.close = true; }); call(r.score || 'Miss', M.foe.first); foe.feel(r.score >= 9 ? 'happy' : r.score <= 5 ? 'sad' : 'normal');
      wait(1250, () => { G.close = false; wait(r.score >= 9 || r.score <= 5 ? 750 : 350, () => { G.turn = ''; if (n.them.length >= quota()) return legOver(); G.flying = false; string.busy = false; card(); G.began = performance.now(); say('Your arrow', 900); }); });
    });
  }));
}
/** Both have shot their six: on to the next distance, a shoot-off, or the result. */
function legOver() {
  const M = G.match; if (cur(M).them.length < cur(M).you.length) return theirs(); const go = () => later(2300, () => { scene.collect(); leg(); proceed(); }); G.flying = true; string.busy = true;
  if (M.so) { if (M.so.r !== M.so.t) return result(M.so.r < M.so.t); M.so = { you: [], them: [] }; call('Again', 'Nothing between you'); return go(); }
  const s = sum(cur(M).you), a = total(M, 'you'), b = total(M, 'them'); if (s > (G.best[G.dist] || 0)) { G.best[G.dist] = s; store.set('bests', G.best); }
  if (M.leg < M.ds.length - 1) { M.leg++; call(`${metres(M.ds[M.leg])} metres`, a === b ? `All square at ${a}` : `You ${a}, ${M.foe.first} ${b}`); return go(); }
  if (a === b) { M.so = { you: [], them: [] }; call('Shoot-off', 'One arrow each. Nearest the middle wins.'); return go(); }
  result(a > b);
}
function result(won) {
  const M = G.match, a = total(M, 'you'), b = total(M, 'them'), so = !!M.so; G.match = null; G.turn = ''; G.flying = false; string.busy = false; G.close = false; if (won) { G.beat[M.foe.name] = (G.beat[M.foe.name] || 0) + 1; store.set('beat', G.beat); }
  let c = null; if (M.cup && (c = store.get('cup', null))) { advance(c, a, b, won); store.set('cup', c); if (c.champion === ME) { store.set('titles', store.get('titles', 0) + 1); sfx.clap(3.4); return cup(); } }
  if (won) sfx.clap(2.4);
  const lines = M.ds.length > 1 ? M.ds.map((d, i) => `<tr><th>${metres(d)} metres</th><td>${sum(M.legs[i].you)}</td><td>${sum(M.legs[i].them)}</td></tr>`).join('') : '';
  page('end', `<div class="won"><div class="face">${portrait(M.foe, 'end')}</div><div><h2>${won ? 'You win' : M.foe.first + ' wins'}</h2><p>${M.cup ? ROUNDS[M.round] + (won ? '. You’re through.' : '. You’re out.') : `${metres(M.ds[0])} metres${RANGES[M.ds[0]].m ? ', moving target' : ''}.`}${so ? ' Settled by a shoot-off.' : ''}</p></div></div><table class="tally"><tr><td></td><th>You</th><th>${M.foe.first}</th></tr>${lines}<tr class="sum"><th>${lines ? 'Total' : 'Score'}</th><td>${a}</td><td>${b}</td></tr></table>${M.cup ? '<button class="go" id="draw">See the draw</button>' : `<button class="go" id="re">Play ${M.foe.first} again</button><button class="alt" id="oth">Choose someone else</button>`}<button class="alt" id="hm">Home</button>`);
  $('#hm').onclick = home; if ($('#draw')) $('#draw').onclick = cup; if ($('#re')) { $('#re').onclick = () => { wake(); G.match = versusMatch(M.foe, M.ds); G.touch ? byTouch() : begin(); }; $('#oth').onclick = foes; }
}

/* ---------- camera ---------- */
let tracker = null, setUp = null; const pip = $('#pip'), px = pip.getContext('2d', { willReadFrequently: true });
const LINES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];
function drawPip(f) {
  const v = tracker.video, W = pip.width, H = pip.height, vw = v.videoWidth || 3, vh = v.videoHeight || 4, k = Math.max(W / vw, H / vh), w = vw * k, h = vh * k, x = (W - w) / 2, y = (H - h) / 2;
  px.save(); px.translate(W, 0); px.scale(-1, 1); px.drawImage(v, x, y, w, h);
  if (f.t - (G.lightAt || 0) > 1200) { G.lightAt = f.t; const d = px.getImageData(0, 0, W, H).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 404) { s += d[i] + d[i + 1] + d[i + 2]; n += 3; } tracker.dark = s / n < 38; }
  if (f.hand) {
    const p = f.hand.p; px.lineWidth = 5; px.lineCap = px.lineJoin = 'round'; px.strokeStyle = string.state === 'held' && G.mode === 'play' ? '#ffd12e' : '#fff';
    for (const l of LINES) { px.beginPath(); l.forEach((i, n) => px[n ? 'lineTo' : 'moveTo'](x + p[i][0] * w, y + p[i][1] * h)); px.stroke(); }
  }
  px.restore();
}
function onFrame(f) {
  const cam = $('#cam'); if (f.hand) G.lefty = clamp((G.lefty ?? 0) + (f.hand.side === 'Left' ? 1 : -1), -6, 6); G.hand = f.hand ? { w: f.hand.w, left: G.lefty > 0, x: f.m.x, y: f.m.y, far: clamp((f.m.z - 0.18) / 0.3, 0, 1) } : null; if (f.hand) { G.sees = f.t; G.at = f.m; }
  if (G.mode === 'setup' && setUp) { setUp.feed(f.m, f.t); showStep(); }
  else if (G.mode === 'play' && !G.touch) { string.feed(f.m, f.t); if (string.state === 'held') G.drawn = string.power; else if (!G.flying) G.drawn = 0; }
  cam.style.setProperty('--n', G.mode === 'play' && string.state === 'open' ? string.near.toFixed(2) : 0); cam.classList.toggle('seen', !!f.hand); cam.classList.toggle('held', G.mode === 'play' && string.state === 'held'); drawPip(f);
  const i = $('#stats'); if (i) i.textContent = stats();
}
const stats = () => !tracker || !tracker.stream ? 'The camera is off.' : `Checking your hand ${Math.round(tracker.fps)} times a second, ${Math.round(tracker.now ? tracker.now.ms : 0)} ms each, ${tracker.using.gpu ? 'graphics chip' : tracker.using.model === 'lite' ? 'quick model' : 'precise model'}.`;

let tries = 0;
async function camera(then) {
  const id = ++tries, left = () => id !== tries || G.mode !== 'load'; G.touch = false; G.then = then; body.classList.remove('touch'); wake();
  if (tracker && tracker.stream) return then();
  page('load', '<h2>Getting ready</h2><p>Loading the hand tracker. If your phone asks, allow the camera.</p><div class="meter"><b id="ld"></b></div>'); const bar = $('#ld'); bar.style.transition = 'transform 4s cubic-bezier(.1,.7,.3,1)'; requestAnimationFrame(() => { bar.style.transform = 'scaleX(.9)'; });
  let at = 'tracker', t = tracker;
  try {
    if (!t) {
      t = tracker = new Tracker({ frame: onFrame, slow() { store.set('slow', true); }, fallback() { G.opt.track = 'auto'; store.set('opt', G.opt); if ($('#stats')) options(); }, ended() { if (G.mode === 'play' || G.mode === 'setup') trouble('ended'); } });
      t.slow = store.get('slow', false);
      t.loaded = t.load(G.opt.track).catch(async e => { if (G.opt.track !== 'chip' || !t.worker) throw e; G.opt.track = 'auto'; store.set('opt', G.opt); await t.use('auto'); });
    }
    await t.loaded; if (left()) return;
    at = 'camera'; await t.start(); if (!t.stream && !G.asleep && !left()) await t.start(); if (id !== tries) return; if (G.mode !== 'load') { t.stop(); return; }
    $('#cam').classList.add('on'); then();
  } catch (e) { console.warn(e); if (at === 'tracker') { if (t.worker) t.worker.terminate(); if (tracker === t) tracker = null; } if (!left()) trouble(at === 'tracker' ? 'tracker' : e.name === 'NotAllowedError' ? 'denied' : 'camera', e); }
}
function trouble(kind, e) {
  if (G.mode === 'play') G.then = G.match ? playMatch : back2play; else if (G.mode === 'setup') G.then = steps; const back = G.then === back2play;
  const t = { denied: ['The camera is blocked', 'Handbow needs the selfie camera to see your hand. Turn on Camera for Handbow in your phone’s settings, then try again.'], camera: ['The camera didn’t start', 'Another app may be using it. Close other camera apps and try again.'], ended: ['The camera stopped', 'Another app may have taken it. Try again to carry on.'], tracker: ['The hand tracker didn’t start', 'Updating “Android System WebView” in the Play Store usually fixes this. You can still play by touch.'] }[kind];
  page('page', `<h2>${t[0]}</h2><p>${t[1]}</p><p class="note" id="err"></p><button class="go" id="again">Try again</button>${kind === 'denied' && N ? '<button class="alt" id="set">Open phone settings</button>' : ''}<div class="row"><button class="alt" id="tch">Play by touch</button><button class="alt" id="hm">Home</button></div>`);
  if (e && kind !== 'denied') $('#err').textContent = 'Details: ' + String(e.message || e).slice(0, 160);
  $('#hm').onclick = home; $('#again').onclick = () => camera(G.then); $('#tch').onclick = back ? () => { byTouch(true); } : () => byTouch(); if ($('#set')) $('#set').onclick = () => N.settings();
}

/* ---------- screens ---------- */
function page(mode, html) { G.mode = mode; body.className = mode + (G.touch ? ' touch' : ''); $('#sheet').innerHTML = html; $('#sheet').scrollTop = 0; if (N) N.keepOn(mode === 'play' || mode === 'setup'); }
const choice = (d, t) => `<button data-d="${d}" aria-pressed="${d === String(G.dist)}"><b>${t}</b><small>${G.best[d] ? 'Best ' + G.best[d] : 'No score'}</small></button>`, row = (name, keys) => `<div class="dist" role="group" aria-label="${name} target"><span>${name}</span>${keys.map(k => choice(k, metres(k) + ' m')).join('')}</div>`;
const picker = () => row('Still', ['10', '25', '50']) + row('Moving', ['move10', 'move', 'move50']);
function pickers(then) { document.querySelectorAll('.dist button').forEach(b => { b.onclick = () => { const d = RANGES[b.dataset.d].m ? b.dataset.d : +b.dataset.d; if (d === G.dist) return; G.dist = d; G.roll = 0; store.set('dist', d); scene.setRange(d); sfx.tick(); document.querySelectorAll('.dist button').forEach(q => q.setAttribute('aria-pressed', String(q === b))); then(); }; }); }
/** Puts away any match, the camera and stray arrows, and goes back to the round you chose. */
function tidy() { G.run++; G.match = null; G.turn = ''; G.pending = false; G.flying = false; G.close = false; if (tracker) tracker.stop(); $('#cam').classList.remove('on', 'seen', 'held'); G.hand = null; const d = store.get('dist', 10); G.dist = RANGES[d] ? d : 10; scene.setRange(G.dist); G.scores = []; centre(); }
function home() {
  tidy(); const c = store.get('cup', null), on = c && mine(c);
  page('home', `<h1>Handbow</h1>${picker()}<button class="go" id="go">Pick up the bow</button><button class="alt" id="tch">Play by touch</button><div class="row"><button class="alt" id="vs">Play an opponent</button><button class="alt cupgo" id="wc">${CUP}<span>World Championship${on ? `<small>${ROUNDS[c.round]}</small>` : ''}</span></button></div><p class="note">The camera picture never leaves your phone.</p>`);
  pickers(centre); $('#go').onclick = begin; $('#tch').onclick = byTouch; $('#vs').onclick = foes; $('#wc').onclick = cup;
}
const begin = () => camera(() => (G.match ? playMatch() : play()));
/** carry: go on with the round you were in the middle of. */
function byTouch(carry) { wake(); if (tracker) tracker.stop(); $('#cam').classList.remove('on'); G.touch = true; G.hand = null; G.match ? playMatch() : carry === true ? back2play() : play(); }

/** Choose who to shoot against, easiest first. */
const typical = {}; function usual(o, k) { const d = metres(k), i = o.name + k; if (!typical[i]) { let t = 0; for (let n = 0; n < 400; n++) t += six(o.sway * (RANGES[k].m ? 1.2 : 1), d); typical[i] = Math.round(t / 400); } return typical[i]; }
function foes() {
  tidy(); let o = who(store.get('foe', '')) || FOES[0];
  page('page', `<h2>Play an opponent</h2><p class="lead">Take turns, six arrows each. Easiest first.</p><div id="foes">${FOES.map(f => `<button data-n="${f.name}" aria-pressed="${f === o}" aria-label="${f.name}, level ${f.level}"><span class="face">${portrait(f, 'f' + f.level)}</span><b>${f.first}</b></button>`).join('')}</div><p id="who"></p>${picker()}<button class="go" id="go">Pick up the bow</button><div class="row"><button class="alt" id="tch">Play by touch</button><button class="alt" id="hm">Home</button></div>`);
  const tell = () => { $('#who').innerHTML = `<b>${o.name}</b>, level ${o.level}. Usually scores about ${usual(o, G.dist)} in this round.${G.beat[o.name] ? ` You’ve beaten ${o.first} ${G.beat[o.name] === 1 ? 'once' : G.beat[o.name] + ' times'}.` : ''}`; }, go = f => () => { G.match = versusMatch(o, [G.dist]); f(); }; tell(); pickers(tell);
  document.querySelectorAll('#foes button').forEach(b => { b.onclick = () => { o = who(b.dataset.n); store.set('foe', o.name); sfx.tick(); document.querySelectorAll('#foes button').forEach(q => q.setAttribute('aria-pressed', String(q === b))); tell(); }; });
  $('#go').onclick = go(begin); $('#tch').onclick = go(byTouch); $('#hm').onclick = home;
}

/* ---------- the World Championship ---------- */
const CUP = '<svg class="cup" viewBox="0 0 120 130" aria-hidden="true"><g stroke="#1E1B4B" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M32 26H14Q10 58 40 62M88 26H106Q110 58 80 62" fill="none" stroke-width="15"/><path d="M32 26H14Q10 58 40 62M88 26H106Q110 58 80 62" fill="none" stroke="#FACC15" stroke-width="6"/><path d="M28 12H92Q94 70 60 82Q26 70 28 12Z" fill="#FACC15"/><path d="M53 80H67V98H53Z" fill="#EAB308"/><path d="M36 98H84L90 120H30Z" fill="#9F1239"/><circle cx="60" cy="42" r="17" fill="#2F9BD8"/><circle cx="60" cy="42" r="9.500" fill="#DC2626" stroke-width="3"/></g><circle cx="60" cy="42" r="4" fill="#FACC15"/><path d="M38 22Q37 44 44 58" fill="none" stroke="#FEF9C3" stroke-width="5" stroke-linecap="round"/></svg>';
const YOU = '<svg viewBox="0 0 150 150" aria-hidden="true"><g stroke="#1E1B4B" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M52 22Q128 75 52 128" fill="none" stroke-width="17"/><path d="M52 22Q128 75 52 128" fill="none" stroke="#D08A3C" stroke-width="7"/><path d="M52 22 34 75 52 128" fill="none" stroke-width="3.500"/><path d="M34 75H118" fill="none" stroke-width="7"/><path d="M116 64 136 75 116 86Z" fill="#CBD5E1"/><path d="M34 75 22 63H44L56 75 44 87H22Z" fill="#DC2626"/></g></svg>', WHO = '<svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="50" fill="none" stroke="#6b7568" stroke-width="7" stroke-dasharray="15 14"/></svg>';
let faces = 0; const face = n => `<span class="face">${n === ME ? YOU : n ? portrait(who(n), 'c' + faces++) : WHO}</span>`, first = n => (n ? (n === ME ? ME : who(n).first) : 'To come');
const PLAN = ['six arrows at 25 metres', 'six arrows at 25 metres', '10 and 25 metres', '10, 25 and 50 metres'];
function cup() {
  tidy(); const c = store.get('cup', null), save = v => { store.set('cup', v); cup(); }, bye = () => { $('#hm').onclick = home; };
  if (!c) {
    const t = store.get('titles', 0); page('page', `<div id="cup" class="star">${CUP}</div><h2>World Championship</h2><p>You and all 11 opponents in a knockout. The higher score goes through, and four wins make you World Champion.</p><table class="plan">${ROUNDS.map((r, i) => `<tr><th>${r}</th><td>${PLAN[i].replace(/^./, x => x.toUpperCase())}</td></tr>`).join('')}</table>${t ? `<p>You’ve won it ${t === 1 ? 'once' : t + ' times'}.</p>` : ''}<button class="go" id="make">Make the draw</button><button class="alt" id="hm">Home</button>`); $('#make').onclick = () => save(draw()); bye(); return;
  }
  const o = versus(c), tie = m => `<div class="tie${m.p.includes(ME) ? ' me' : ''}">${[0, 1].map(i => `<span class="${m.s ? (winner(m) === m.p[i] ? 'win' : 'lost') : ''}">${face(m.p[i])}<b>${first(m.p[i])}</b><i>${m.s ? m.s[i] : ''}</i></span>`).join('')}${m.off !== undefined && m.s ? '<small>Shoot-off</small>' : ''}</div>`;
  const list = `<div class="draw">${c.rounds.map((r, i) => `<section${i === c.round && !c.champion ? ' class="now"' : ''}><h3>${ROUNDS[i]}</h3><div>${r.map(tie).join('')}</div></section>`).join('')}</div>`;
  if (c.champion) { const me = c.champion === ME; page('page', `<div id="cup" class="star">${CUP}${face(c.champion)}</div><h2>${me ? 'You’re World Champion!' : `${who(c.champion).name} is World Champion`}</h2><p>${me ? `You beat ${c.rounds.map(r => first(r.find(m => m.p.includes(ME)).p.find(n => n !== ME))).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : `You went out in ${c.out ? 'the ' : ''}${ROUNDS[c.out].toLowerCase()}.`}</p><button class="go" id="new">New championship</button>${list}<button class="alt" id="hm">Home</button>`); $('#new').onclick = () => save(null); bye(); return; }
  if (!o) { page('page', `<div id="cup"></div><h2>You’re out</h2><p>You went out in ${c.out ? 'the ' : ''}${ROUNDS[c.out].toLowerCase()}. Watch who goes on to win it, or start again.</p><button class="go" id="next">Play the ${ROUNDS[c.round].toLowerCase()}${c.round < 3 ? 's' : ''}</button><button class="alt" id="new">New championship</button>${list}<button class="alt" id="hm">Home</button>`); $('#next').onclick = () => save(advance(c)); $('#new').onclick = () => save(null); bye(); return; }
  const m = c.match, begun = m && (m.leg || m.legs[0].you.length), go = f => () => { G.match = versusMatch(o, SHOOT[c.round], true, c.round, c.match); f(); };
  page('page', `<div id="cup" class="next">${face(o.name)}<div><h2>${ROUNDS[c.round]}</h2><p>You v <b>${o.name}</b><br>${PLAN[c.round].replace(/^./, x => x.toUpperCase())}${begun ? `. So far: you ${sum(m.legs.flatMap(l => l.you))}, ${o.first} ${sum(m.legs.flatMap(l => l.them))}` : ''}</p></div></div><button class="go" id="go">${begun ? 'Carry on' : 'Pick up the bow'}</button><div class="row"><button class="alt" id="tch">Play by touch</button><button class="alt" id="hm">Home</button></div>${list}<button class="alt" id="new">Start a new championship</button>`);
  $('#go').onclick = go(begin); $('#tch').onclick = go(byTouch); bye(); $('#new').onclick = e => { if (e.target.dataset.sure) return save(null); e.target.dataset.sure = 1; e.target.textContent = 'Tap again to scrap this one'; };
}

const STEP = {
  grab: ['Grab the string', 'Hold the phone out like a bow. Raise your other hand to the camera at the top, then close it as if taking hold of a string. A fist, a hook or a pinch all work.'],
  pull: ['Pull right back', 'Keep your hand closed. Bring it back towards your cheek and hold it there for a second.'],
};
function steps() {
  setUp = new SetUp((n, cal, h) => { sfx.tick(); buzz(1); if (n === 'loose') { G.cal = cal; store.set('cal', cal); string.cal = cal; G.match ? playMatch() : midway() ? back2play() : play(h); } else drawStep(); });
  G.mode = 'setup'; drawStep();
}
function drawStep() {
  const n = ['grab', 'pull'].indexOf(setUp.step), s = STEP[setUp.step];
  page('setup', `<h2>${s[0]}</h2><p>${s[1]}</p><p class="why" id="why"></p><div class="meter"><b id="fill"></b></div><button class="alt" id="quit">Step ${n + 1} of 2. Cancel</button>`); $('#quit').onclick = () => options();
}
function showStep() { if (G.mode !== 'setup' || !$('#fill')) return; $('#fill').style.transform = `scaleX(${setUp.fill})`; const w = setUp.why ? (tracker.dark ? 'It’s too dark to see your hand.' : 'I can’t see your hand yet.') : ''; if ($('#why').textContent !== w) $('#why').textContent = w; }

/** Everything set back to the start, ready to shoot. */
function ready() { G.run++; scene.collect(); G.flying = false; G.close = false; G.pending = false; G.turn = ''; G.drawn = 0; G.tip = 0; string.cal = reach(G.cal); G.began = performance.now(); G.demo0 = 0; string.feel = G.opt.feel; string.busy = false; string.drop(); string.state = 'away'; centre(); }
function play(holding) {
  G.match = null; ready(); wind.round(); wind.cap = RANGES[G.dist].breeze || 8; G.scores = []; card();
  page('play', ''); if (RANGES[G.dist].m && (G.touch || G.shots > 2)) say(`Follow the target, and aim ${{ 10: 'just', 25: 'a little', 50: 'well' }[metres(G.dist)]} ahead of it.`, 3600); if (holding && holding.zg) string.hold(performance.now(), holding.zg, holding.top, holding.rest); else if (wind.on && (G.touch || G.shots > 2) && G.dist !== 10 && !RANGES[G.dist].m && Math.abs(Math.sin(wind.way)) > 0.42 && wind.base > 2) { const w = Math.sin(wind.way) > 0 ? 'left' : 'right'; say(`Wind from the ${w}. Aim a little ${w}.`, 3200); } 
}
function finish() {
  const s = G.scores.reduce((a, b) => a + b, 0), was = G.best[G.dist] || 0, top = s > was; if (top) { G.best[G.dist] = s; store.set('bests', G.best); }
  scorePage({ s, was, top, k: G.dist, l: G.scores });
}
/** The result of a round. Coming back to it from Options never counts it again. */
function scorePage(R) {
  const { s, was, top, k, l } = R; page('end', `<div class="score"><b>${s}</b><h2>out of 60<br>${RANGES[k].m ? `moving, ${metres(k)} m` : `at ${k} metres`}</h2></div><p>${top ? 'Your best yet in this round.' : 'Your best here is ' + was + '.'}</p><div class="rings">${l.map(n => `<span class="c${n}">${n || '–'}</span>`).join('')}</div>${picker()}<button class="go" id="re">Shoot six more</button><div class="row"><button class="alt" id="op">Options</button><button class="alt" id="hm">Home</button></div>`);
  pickers(() => {}); $('#re').onclick = G.touch ? byTouch : begin; $('#op').onclick = () => options(() => scorePage(R)); $('#hm').onclick = home;
}
let backTo = null;
function options(from) {
  if (from) backTo = from; const o = G.opt, pick = (k, name, list, note = '') => `<fieldset class="pick"><legend>${name}</legend><div>${list.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(o[k]) === v}">${t}</button>`).join('')}</div>${note}</fieldset>`;
  page('page', `<h2>Options</h2>${pick('feel', 'Letting go', [['light', 'Easy'], ['normal', 'Normal'], ['firm', 'Firm']], '<small>Choose Firm if arrows go off by themselves, or Easy if they’re slow to leave.</small>')}${pick('track', 'Hand tracking', [['auto', 'Auto'], ['full', 'Precise'], ['quick', 'Quick'], ['chip', 'Graphics']], '<small id="stats"></small>')}${pick('wind', 'Wind', [['true', 'Light breeze'], ['false', 'None']])}${pick('sound', 'Sound', [['true', 'On'], ['false', 'Off']])}<button class="go" id="ok">Done</button><div class="row">${G.touch ? '' : '<button class="alt" id="cal">Measure my pull</button>'}<button class="alt" id="hm">Home</button></div><p style="font-size:17px">Test version ${N ? N.version() : 'in a browser'}</p>`);
  $('#stats').textContent = stats();
  document.querySelectorAll('.pick button').forEach(b => { b.onclick = async () => { const k = b.dataset.k, v = k === 'sound' || k === 'wind' ? b.dataset.v === 'true' : b.dataset.v; if (o[k] === v) return; o[k] = v; store.set('opt', o); sound.on = o.sound; wind.on = o.wind; string.feel = o.feel; const y = $('#sheet').scrollTop; options(); $('#sheet').scrollTop = y; if (k === 'track' && tracker) await tracker.use(v); }; });
  $('#ok').onclick = () => { wake(); const f = backTo || home; f(); }; $('#hm').onclick = home; if ($('#cal')) $('#cal').onclick = () => camera(steps);
}
/** In the middle of a round on your own. */
const midway = () => !G.match && G.scores.length > 0 && G.scores.length < ARROWS;
function resume() { if (!G.touch && (!tracker || !tracker.stream)) return camera(back2play); back2play(); }
function back2play() { page('play', ''); string.drop(); string.state = 'away'; G.drawn = 0; card(); if (G.pending) proceed(); else if (!G.match && G.scores.length >= ARROWS && !G.flying) finish(); }
$('#menu').onclick = () => { if (G.mode === 'play' && !(G.match && G.flying)) options(resume); };
$('#centre').onclick = () => { centre(); say('Aim centred on the target', 1500); };

/* ---------- touch play ---------- */
const view = $('#view');
view.addEventListener('pointerdown', e => { wake(); if (G.turn === 'them') { G.hurry = true; foe.rate = 4; return; } if (G.mode !== 'play' || !G.touch || G.flying) return; drag.on = true; drag.id = e.pointerId; drag.sx = e.clientX; drag.sy = e.clientY; drag.ax = drag.x; try { view.setPointerCapture(e.pointerId); } catch { /* fine without */ } sfx.grab(); });
view.addEventListener('pointermove', e => { if (!drag.on || e.pointerId !== drag.id) return; G.drawn = clamp((e.clientY - drag.sy) / (innerHeight * 0.32), 0, 1); drag.x = drag.ax + (e.clientX - drag.sx) * 0.0015 * RANGES[G.dist].gain; });
const lift = e => { if (!drag.on || e.pointerId !== drag.id) return; drag.on = false; const p = G.drawn; G.drawn = 0; if (e.type === 'pointercancel' || G.mode !== 'play') return; p < 0.12 ? say('Pull further down before you let go.', 1800) : loose(p, G.yaw, G.pitch); };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);

/* ---------- the loop ---------- */
let last = 0, slowN = 0, step25 = 0;
function tick(now) {
  requestAnimationFrame(tick); const raw = now - last, dt = clamp(raw / 1000, 0.001, 0.1); last = now; if (document.hidden || G.asleep) return;
  aim(dt, now); scene.sway.set(G.mode === 'home' ? 0.045 : 0, 0, 0); if (G.mode === 'home') { G.yaw = Math.sin(now * 0.00025) * 0.035; G.pitch = flat() + 0.02; }
  G.shown += (G.drawn - G.shown) * (1 - Math.exp(-dt * (G.drawn < G.shown ? 40 : 22)));
  const live = G.mode === 'play', held = live && (G.touch ? !!drag.on : string.state === 'held');
  if (held) sfx.draw(G.shown); const q = held ? Math.floor(G.shown * 4 + 0.08) : 0; if (q > step25) buzz(q === 4 ? 1 : 0); step25 = q;
  if (!G.close && RANGES[G.dist].m) { const R = RANGES[G.dist], a = where(G.roll, R).leg; G.roll += dt; if (live && where(G.roll, R).leg !== a) sfx.clunk(); }
  wind.step(dt, held || (G.flying && G.turn !== 'them')); dials(live); breeze(live && !G.asleep ? wind.speed / 8 : 0);
  const dm = live && !G.touch ? demo(now) : { show: false, pull: 0 };
  const them = live && G.turn === 'them'; body.classList.toggle('theirs', them); if (live && G.match) foe.frame(now, dt);
  scene.frame({ watch: them, roll: G.roll, demo: dm, near: live && !G.touch && !G.flying ? string.near : 0, ready: live && !G.flying && !held && !G.touch && G.scores.length < quota(), wind, yaw: G.yaw, pitch: G.pitch, draw: held ? G.shown : dm.show ? dm.pull : 0, held, nocked: (live && !G.flying && !dm.gone && G.scores.length < quota()) || G.mode === 'home', hand: live && !G.touch ? G.hand : null, close: G.close && live, hero: G.mode === 'home', bare: them || (!live && G.mode !== 'home' && G.mode !== 'load'), dt, t: now });
  if (live) {
    $('#bar b').style.transform = `scaleY(${G.shown})`; $('#bar').classList.toggle('full', G.shown > 0.93);
    const s = $('#sight'), o = G.flying ? 0 : held ? 0.35 + 0.65 * G.shown : 0.35; s.style.opacity = G.close ? 0 : o; s.firstElementChild.style.transform = `scale(${1.7 - G.shown * 0.95})`; guide(now);
  }
  body.classList.toggle('closeup', G.close && live); if (raw < 200 && live && !G.close) { slowN = raw > 27 ? slowN + 1 : Math.max(0, slowN - 0.5); if (slowN > 70) { slowN = 0; scene.cheaper(); } }
}
let shownWind = '';
function dials(live) {
  if (!live) return; const box = $('#wind'); box.classList.toggle('off', !wind.on); if (!wind.on) return;
  const a = -120 + wind.speed * 24, b = wind.heading * 180 / Math.PI; $('#needle').setAttribute('transform', `rotate(${a.toFixed(1)} 40 40)`); $('#vane').setAttribute('transform', `rotate(${b.toFixed(1)} 40 40)`);
  const mph = Math.round(wind.speed), t = mph + '|' + wind.from; if (t !== shownWind) { shownWind = t; $('#mph').textContent = mph + ' mph'; $('#from').textContent = wind.from; }
}
addEventListener('resize', () => scene && scene.size());

window.HB = {
  G, string, wind, foe, get tracker() { return tracker; }, scene, sound: state,
  insets(t, b) { document.documentElement.style.setProperty('--top', t + 'px'); document.documentElement.style.setProperty('--bot', b + 'px'); },
  onPause() { G.asleep = true; sleep(); G.woke = !!(tracker && tracker.stream) || G.mode === 'load'; if (tracker) tracker.stop(); string.drop(); drag.on = false; G.drawn = 0; },
  onResume() { if (!G.asleep) return; G.asleep = false; wake(); if (!G.touch && G.woke && tracker && (G.mode === 'play' || G.mode === 'setup')) { tracker.start().catch(e => { if (G.mode === 'play' || G.mode === 'setup') trouble(e.name === 'NotAllowedError' ? 'denied' : 'camera', e); }); } },
  back() { if (G.mode === 'home' || G.mode === 'boot' || G.dead) return false; if (G.mode === 'setup') { options(); return true; } if (G.mode === 'play') { if (G.turn !== 'them' && !(G.match && G.flying)) options(resume); return true; } if (G.mode === 'page' && $('#ok')) { $('#ok').click(); return true; } home(); return true; },
};
if (!scene) { G.dead = true; page('page', '<h2>This phone can’t draw the range</h2><p>Updating “Android System WebView” in the Play Store usually fixes this.</p>'); }
else {
  page('boot', '<h1>Handbow</h1><div class="meter"><b id="ld"></b></div>'); const b = $('#ld'); b.style.transition = 'transform 2.5s cubic-bezier(.1,.7,.3,1)'; requestAnimationFrame(() => { b.style.transform = 'scaleX(.9)'; });
  scene.K = G.dist; scene.ready.then(() => { last = performance.now(); requestAnimationFrame(tick); home(); }, e => { console.warn(e); G.dead = true; page('page', '<h2>The range didn’t load</h2><p>Close Handbow and open it again. If that doesn’t help, install the latest version again.</p>'); $('#sheet').insertAdjacentHTML('beforeend', `<p>Details: ${String(e.message || e).slice(0, 120)}</p>`); });
}
document.addEventListener('visibilitychange', () => { if (!N) document.hidden ? window.HB.onPause() : window.HB.onResume(); });
if (N) N.ready();
