import { Scene, RANGES, level, metres } from './scene.js';
import { where } from './mover.js';
import { Tracker } from './tracker.js';
import { StringHand, SetUp, reach } from './hand.js';
import { Wind } from './wind.js';
import { sfx, sound, wake, sleep, breeze } from './sound.js';

const $ = s => document.querySelector(s), body = document.body, N = window.Native || null, ARROWS = 6;
const store = {
  get(k, d) { try { const v = N ? N.load(k) : localStorage.getItem('hb_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { const s = JSON.stringify(v); N ? N.save(k, s) : localStorage.setItem('hb_' + k, s); } catch { /* private mode */ } },
};
const G = { mode: 'home', touch: false, scores: [], best: store.get('bests', {}), dist: RANGES[store.get('dist', 10)] ? store.get('dist', 10) : 10, cal: store.get('cal', null), opt: { track: 'auto', feel: 'normal', sound: true, wind: true, ...store.get('opt', {}) }, yaw: 0, pitch: 0, zero: null, aims: [], shown: 0, close: false, flying: false, hand: null, sees: 0, tip: 0, drawn: 0, grabs: 0, roll: 0, shots: store.get('shots', 0), at: null };
sound.on = G.opt.sound; const wind = new Wind(); wind.on = G.opt.wind;
const buzz = k => { if (N) N.haptic(k); else if (navigator.vibrate) navigator.vibrate(k === 2 ? 35 : 12); };
const flat = () => level(G.dist), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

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
    if (n !== G.scores.length) return; G.scores.push(r.score); G.last = { ...r, power }; card();
    r.hit ? sfx.hit() : sfx.miss(); if (r.score) { buzz(1); setTimeout(() => sfx.score(r.score), 160); }
    if (r.hit) setTimeout(() => { if (n === G.scores.length - 1 && G.flying) G.close = true; }, 90);
    const lead = RANGES[G.dist].m && Math.abs(r.tv) > 0.3 ? (r.hit ? r.x : r.off ?? 0) * Math.sign(r.tv) : 0, late = Math.abs(lead) < 0.09 ? '' : lead < 0 ? (r.score ? 'A touch behind it' : 'Behind it. Aim further ahead.') : r.score ? 'A touch ahead of it' : 'Too far ahead of it';
    call(r.score || 'Miss', r.score === 10 ? 'Dead centre' : late && power >= 0.9 ? late : r.score ? (Math.abs(r.blown) >= 0.035 ? `Wind took it ${Math.round(Math.abs(r.blown) * 100)} cm ${r.blown > 0 ? 'right' : 'left'}` : '') : r.hit ? 'Just off the edge' : power < 0.9 ? 'Too low. Pull right back.' : 'Wide of the target');
    setTimeout(() => { G.close = false; }, 1850);
    setTimeout(() => { G.flying = false; string.busy = false; wind.shift(); if (G.scores.length >= ARROWS) finish(); }, 2000);
  });
}
function call(big, small) { const c = $('#call'); c.classList.remove('go'); c.classList.toggle('top', big >= 9); c.textContent = big; c.style.fontSize = typeof big === 'number' ? '' : '92px'; if (small) { const s = document.createElement('small'); s.textContent = small; c.append(s); } void c.offsetWidth; c.classList.add('go'); }
function card() { $('#far').textContent = RANGES[G.dist].m ? `Moving target, ${metres(G.dist)} metres` : G.dist + ' metres'; const o = $('#card'); o.innerHTML = ''; for (let i = 0; i < ARROWS; i++) { const l = document.createElement('li'); if (i < G.scores.length) { l.className = 'c' + G.scores[i]; l.textContent = G.scores[i] || '–'; } else if (i === G.scores.length) l.className = 'now'; o.append(l); } }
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

async function camera(then) {
  G.touch = false; body.classList.remove('touch'); wake();
  if (tracker && tracker.stream) return then();
  page('load', '<h2>Getting ready</h2><p>Loading the hand tracker. If your phone asks, allow the camera.</p><div class="meter"><b id="ld"></b></div>'); const bar = $('#ld'); bar.style.transition = 'transform 4s cubic-bezier(.1,.7,.3,1)'; requestAnimationFrame(() => { bar.style.transform = 'scaleX(.9)'; });
  let at = 'tracker';
  try {
    if (!tracker || !tracker.worker) {
      tracker = new Tracker({ frame: onFrame, slow() {}, fallback() { G.opt.track = 'auto'; store.set('opt', G.opt); if (G.mode === 'page') options(); }, ended() { if (G.mode === 'play' || G.mode === 'setup') trouble('ended'); } });
      tracker.slow = store.get('slow', false); tracker.on.slow = () => store.set('slow', true);
      try { await tracker.load(G.opt.track); } catch (e) { if (G.opt.track !== 'chip') throw e; G.opt.track = 'auto'; await tracker.use('auto'); }
    }
    at = 'camera'; if (G.mode !== 'load') return; await tracker.start(); if (!tracker.stream && !G.asleep) await tracker.start(); if (G.mode !== 'load') { tracker.stop(); return; }
    $('#cam').classList.add('on'); then();
  } catch (e) { console.warn(e); if (at === 'tracker') { if (tracker && tracker.worker) tracker.worker.terminate(); tracker = null; } if (G.mode === 'load') trouble(at === 'tracker' ? 'tracker' : e.name === 'NotAllowedError' ? 'denied' : 'camera', e); }
}
function trouble(kind, e) {
  const t = { denied: ['The camera is blocked', 'Handbow needs the selfie camera to see your hand. Turn on Camera for Handbow in your phone’s settings, then try again.'], camera: ['The camera didn’t start', 'Another app may be using it. Close other camera apps and try again.'], ended: ['The camera stopped', 'Another app may have taken it. Try again to carry on.'], tracker: ['The hand tracker didn’t start', 'Updating “Android System WebView” in the Play Store usually fixes this. You can still play by touch.'] }[kind];
  page('page', `<h2>${t[0]}</h2><p>${t[1]}</p><p class="note" id="err"></p><button class="go" id="again">Try again</button>${kind === 'denied' && N ? '<button class="alt" id="set">Open phone settings</button>' : ''}<button class="alt" id="tch">Play by touch</button>`);
  if (e && kind !== 'denied') $('#err').textContent = 'Details: ' + String(e.message || e).slice(0, 160);
  $('#again').onclick = begin; $('#tch').onclick = byTouch; if ($('#set')) $('#set').onclick = () => N.settings();
}

/* ---------- screens ---------- */
function page(mode, html) { G.mode = mode; body.className = mode + (G.touch ? ' touch' : ''); $('#sheet').innerHTML = html; $('#sheet').scrollTop = 0; if (N) N.keepOn(mode === 'play' || mode === 'setup'); }
const choice = (d, t) => `<button data-d="${d}" aria-pressed="${d === String(G.dist)}"><b>${t}</b><small>${G.best[d] ? 'Best ' + G.best[d] : 'No score'}</small></button>`, row = (name, keys) => `<div class="dist" role="group" aria-label="${name} target"><span>${name}</span>${keys.map(k => choice(k, metres(k) + ' m')).join('')}</div>`;
const picker = () => row('Still', ['10', '25', '50']) + row('Moving', ['move10', 'move', 'move50']);
function pickers(then) { document.querySelectorAll('.dist button').forEach(b => { b.onclick = () => { const d = RANGES[b.dataset.d].m ? b.dataset.d : +b.dataset.d; if (d === G.dist) return; G.dist = d; G.roll = 0; store.set('dist', d); scene.setRange(d); sfx.tick(); document.querySelectorAll('.dist button').forEach(q => q.setAttribute('aria-pressed', String(q === b))); then(); }; }); }
function home() {
  if (tracker) tracker.stop(); $('#cam').classList.remove('on', 'seen', 'held'); G.hand = null; scene.collect(); G.scores = []; centre();
  page('home', `<h1>Handbow</h1><p class="lead">Your phone is the bow. Your hand draws the string.</p>${picker()}<button class="go" id="go">Pick up the bow</button><button class="alt" id="tch">Play by touch</button><p class="note">The camera picture never leaves your phone.</p>`);
  pickers(centre); $('#go').onclick = begin; $('#tch').onclick = byTouch;
}
const begin = () => camera(() => play());
function byTouch() { wake(); if (tracker) tracker.stop(); $('#cam').classList.remove('on'); G.touch = true; G.hand = null; play(); }

const STEP = {
  grab: ['Grab the string', 'Hold the phone out like a bow. Raise your other hand to the camera at the top, then close it as if taking hold of a string. A fist, a hook or a pinch all work.'],
  pull: ['Pull right back', 'Keep your hand closed. Bring it back towards your cheek and hold it there for a second.'],
};
function steps() {
  scene.collect(); G.scores = []; setUp = new SetUp((n, cal, h) => { sfx.tick(); buzz(1); if (n === 'loose') { G.cal = cal; store.set('cal', cal); string.cal = cal; play(h); } else drawStep(); });
  G.mode = 'setup'; drawStep();
}
function drawStep() {
  const n = ['grab', 'pull'].indexOf(setUp.step), s = STEP[setUp.step];
  page('setup', `<h2>${s[0]}</h2><p>${s[1]}</p><p class="why" id="why"></p><div class="meter"><b id="fill"></b></div><button class="alt" id="quit">Step ${n + 1} of 2. Cancel</button>`); $('#quit').onclick = home;
}
function showStep() { if (G.mode !== 'setup' || !$('#fill')) return; $('#fill').style.transform = `scaleX(${setUp.fill})`; const w = setUp.why ? (tracker.dark ? 'It’s too dark to see your hand.' : 'I can’t see your hand yet.') : ''; if ($('#why').textContent !== w) $('#why').textContent = w; }

function play(holding) {
  wind.round(); wind.cap = RANGES[G.dist].breeze || 8; scene.collect(); G.scores = []; G.flying = false; G.close = false; G.drawn = 0; G.tip = 0; string.cal = reach(G.cal); G.began = performance.now(); G.demo0 = 0; string.feel = G.opt.feel; string.busy = false; string.drop(); string.state = 'away'; centre(); card();
  page('play', ''); if (RANGES[G.dist].m && (G.touch || G.shots > 2)) say(`Follow the target, and aim ${{ 10: 'just', 25: 'a little', 50: 'well' }[metres(G.dist)]} ahead of it.`, 3600); if (holding && holding.zg) string.hold(performance.now(), holding.zg, holding.top, holding.rest); else if (wind.on && (G.touch || G.shots > 2) && G.dist !== 10 && !RANGES[G.dist].m && Math.abs(Math.sin(wind.way)) > 0.42 && wind.base > 2) { const w = Math.sin(wind.way) > 0 ? 'left' : 'right'; say(`Wind from the ${w}. Aim a little ${w}.`, 3200); } 
}
function finish() {
  const s = G.scores.reduce((a, b) => a + b, 0), was = G.best[G.dist] || 0, top = s > was; if (top) { G.best[G.dist] = s; store.set('bests', G.best); }
  page('end', `<div class="score"><b>${s}</b><h2>out of 60<br>${RANGES[G.dist].m ? `moving, ${metres(G.dist)} m` : `at ${G.dist} metres`}</h2></div><p>${top ? 'Your best yet in this round.' : 'Your best here is ' + was + '.'}</p><div class="rings">${G.scores.map(n => `<span class="c${n}">${n || '–'}</span>`).join('')}</div>${picker()}<button class="go" id="re">Shoot six more</button><div class="row"><button class="alt" id="op">Options</button><button class="alt" id="hm">Home</button></div>`);
  pickers(() => {}); $('#re').onclick = () => { wake(); play(); }; $('#op').onclick = () => options(finish); $('#hm').onclick = home;
}
let backTo = null;
function options(from) {
  if (from) backTo = from; const o = G.opt, pick = (k, name, list, note = '') => `<fieldset class="pick"><legend>${name}</legend><div>${list.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(o[k]) === v}">${t}</button>`).join('')}</div>${note}</fieldset>`;
  page('page', `<h2>Options</h2>${pick('feel', 'Letting go', [['light', 'Easy'], ['normal', 'Normal'], ['firm', 'Firm']], '<small>Choose Firm if arrows go off by themselves, or Easy if they’re slow to leave.</small>')}${pick('track', 'Hand tracking', [['auto', 'Auto'], ['full', 'Precise'], ['quick', 'Quick'], ['chip', 'Graphics']], '<small id="stats"></small>')}${pick('wind', 'Wind', [['true', 'Light breeze'], ['false', 'None']])}${pick('sound', 'Sound', [['true', 'On'], ['false', 'Off']])}<button class="go" id="ok">Done</button><div class="row">${G.touch ? '' : '<button class="alt" id="cal">Measure my pull</button>'}<button class="alt" id="hm">Home</button></div><p style="font-size:17px">Test version ${N ? N.version() : 'in a browser'}</p>`);
  $('#stats').textContent = stats();
  document.querySelectorAll('.pick button').forEach(b => { b.onclick = async () => { const k = b.dataset.k, v = k === 'sound' || k === 'wind' ? b.dataset.v === 'true' : b.dataset.v; if (o[k] === v) return; o[k] = v; store.set('opt', o); sound.on = o.sound; wind.on = o.wind; string.feel = o.feel; const y = $('#sheet').scrollTop; options(); $('#sheet').scrollTop = y; if (k === 'track' && tracker) await tracker.use(v); }; });
  $('#ok').onclick = () => { wake(); const f = backTo || home; f(); }; $('#hm').onclick = home; if ($('#cal')) $('#cal').onclick = () => camera(steps);
}
function resume() { if (!G.touch && (!tracker || !tracker.stream)) return camera(back2play); back2play(); }
function back2play() { page('play', ''); string.drop(); string.state = 'away'; G.drawn = 0; card(); if (G.scores.length >= ARROWS && !G.flying) finish(); }
$('#menu').onclick = () => { if (G.mode === 'play') options(resume); };
$('#centre').onclick = () => { centre(); say('Aim centred on the target', 1500); };

/* ---------- touch play ---------- */
const view = $('#view');
view.addEventListener('pointerdown', e => { wake(); if (G.mode !== 'play' || !G.touch || G.flying) return; drag.on = true; drag.id = e.pointerId; drag.sx = e.clientX; drag.sy = e.clientY; drag.ax = drag.x; try { view.setPointerCapture(e.pointerId); } catch { /* fine without */ } sfx.grab(); });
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
  wind.step(dt, held || G.flying); dials(live); breeze(live && !G.asleep ? wind.speed / 8 : 0);
  const dm = live && !G.touch ? demo(now) : { show: false, pull: 0 };
  scene.frame({ roll: G.roll, demo: dm, near: live && !G.touch && !G.flying ? string.near : 0, ready: live && !G.flying && !held && !G.touch && G.scores.length < ARROWS, wind, yaw: G.yaw, pitch: G.pitch, draw: held ? G.shown : dm.show ? dm.pull : 0, held, nocked: (live && !G.flying && !dm.gone && G.scores.length < ARROWS) || G.mode === 'home', hand: live && !G.touch ? G.hand : null, close: G.close && live, hero: G.mode === 'home', bare: !live && G.mode !== 'home' && G.mode !== 'load', dt, t: now });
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
  G, string, wind, get tracker() { return tracker; }, scene,
  insets(t, b) { document.documentElement.style.setProperty('--top', t + 'px'); document.documentElement.style.setProperty('--bot', b + 'px'); },
  onPause() { G.asleep = true; sleep(); G.woke = !!(tracker && tracker.stream) || G.mode === 'load'; if (tracker) tracker.stop(); string.drop(); drag.on = false; G.drawn = 0; },
  onResume() { if (!G.asleep) return; G.asleep = false; if (!G.touch && G.woke && (G.mode === 'play' || G.mode === 'setup')) { tracker.start().catch(e => trouble('camera', e)); } },
  back() { if (G.mode === 'home' || G.mode === 'boot') return false; if (G.mode === 'play') { options(resume); return true; } if (G.mode === 'page' && $('#ok')) { $('#ok').click(); return true; } home(); return true; },
};
if (!scene) page('page', '<h2>This phone can’t draw the range</h2><p>Updating “Android System WebView” in the Play Store usually fixes this.</p>');
else {
  page('boot', '<h1>Handbow</h1><div class="meter"><b id="ld"></b></div>'); const b = $('#ld'); b.style.transition = 'transform 2.5s cubic-bezier(.1,.7,.3,1)'; requestAnimationFrame(() => { b.style.transform = 'scaleX(.9)'; });
  scene.K = G.dist; scene.ready.then(() => { last = performance.now(); requestAnimationFrame(tick); home(); }, e => { console.warn(e); page('page', '<h2>The range didn’t load</h2><p>Close Handbow and open it again. If that doesn’t help, install the latest version again.</p>'); $('#sheet').insertAdjacentHTML('beforeend', `<p>Details: ${String(e.message || e).slice(0, 120)}</p>`); });
}
document.addEventListener('visibilitychange', () => { if (!N) document.hidden ? HB.onPause() : HB.onResume(); });
if (N) N.ready();
