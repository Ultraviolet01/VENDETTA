// One byte per player per tick (1/60 s):
//   bit 0 left held · bit 1 right held · bit 2 block held · bits 3-6 key pressed this tick (0 = none)
// Moves that share the codes 0-9:
//   left + right together = crouch (S) · block + light = throw (G, or L + J)
//   crouch + combo / thrust = the fighter's two signature moves
//   crouch + kick = low sweep · crouch + heavy = overhead. Crouch + block guards low.
// This byte stream is all a fight needs: played again it gives the same fight, tick for tick.
export const PRESS = { light: 1, combo: 2, thrust: 3, kick: 4, heavy: 5, q: 6, e: 7, dash: 8, r: 9 };
export const encode = (left, right, block, code = 0) => (left ? 1 : 0) | (right ? 2 : 0) | (block ? 4 : 0) | ((code & 15) << 3);
export const decode = b => ({ left: (b & 3) === 1, right: (b & 3) === 2, down: (b & 3) === 3, block: !!(b & 4), code: (b >> 3) & 15 });
export const valid = b => b < 128 && ((b >> 3) & 15) <= 9;

/** Run-length pack a log: [byte, count] pairs, count 1..255. */
export function pack(log) {
  const out = [];
  for (let i = 0; i < log.length;) { let n = 1; while (n < 255 && i + n < log.length && log[i + n] === log[i]) n++; out.push(log[i], n); i += n; }
  return Uint8Array.from(out);
}
/** Longest log to expand: 20 minutes of ticks, far past any fight's length. */
export const MAX_TICKS = 60 * 60 * 20;
/** Unpack [byte, count] pairs. Throws on a malformed log or one that would expand past `max` ticks,
 *  before allocating it (the total is summed first). */
export function unpack(p, max = MAX_TICKS) {
  if (p.length % 2) throw new Error('malformed log');
  let n = 0; for (let i = 1; i < p.length; i += 2) { if (!p[i]) throw new Error('malformed log'); n += p[i]; }
  if (n > max) throw new Error('log too long');
  const out = new Uint8Array(n); let o = 0;
  for (let i = 0; i + 1 < p.length; i += 2) { out.fill(p[i], o, o + p[i + 1]); o += p[i + 1]; }
  return out;
}
