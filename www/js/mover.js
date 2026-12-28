// Where the rolling target is. It crosses left to right at a steady speed, slows at the end of the track, and comes back.
// speed: metres a second. span: metres either side of centre. push: how gently it turns round.
/** t in seconds. x: metres right of centre. v: metres a second to the right. */
export function where(t, { speed, span, push = 1.6 }) {
  const turn = speed / push, leg = 2 * span / speed + turn, n = Math.floor(t / leg), s = t - n * leg, d = n % 2 === 0 ? 1 : -1; let x, v;
  if (s < turn) { x = -span + 0.5 * push * s * s; v = push * s; } else if (s < leg - turn) { x = -span + 0.5 * speed * turn + speed * (s - turn); v = speed; } else { const q = leg - s; x = span - 0.5 * push * q * q; v = push * q; }
  return { x: x * d, v: v * d, leg: n };
}
