// Where the rolling target is. It crosses left to right at a steady walk, slows at the end of the track, and comes back.
export const SPEED = 0.9, SPAN = 1.9, PUSH = 1.6;            // metres a second, metres either side of centre, how gently it turns round
const TURN = SPEED / PUSH, LEG = 2 * SPAN / SPEED + TURN;
/** t in seconds. x: metres right of centre. v: metres a second to the right. */
export function where(t) {
  const n = Math.floor(t / LEG), s = t - n * LEG, d = n % 2 === 0 ? 1 : -1; let x, v;
  if (s < TURN) { x = -SPAN + 0.5 * PUSH * s * s; v = PUSH * s; } else if (s < LEG - TURN) { x = -SPAN + 0.5 * SPEED * TURN + SPEED * (s - TURN); v = SPEED; } else { const q = LEG - s; x = SPAN - 0.5 * PUSH * q * q; v = PUSH * q; }
  return { x: x * d, v: v * d, leg: n };
}
