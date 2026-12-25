// Seeded random numbers for the fight (sfc32: 32-bit integer maths only, identical everywhere).
// seed: 32 bytes (Uint8Array, a duel's shared seed), a 64-char hex string, or a number.
export function seedBytes(seed) {
  if (seed instanceof Uint8Array) return seed;
  if (typeof seed === 'string' && /^[0-9a-f]{64}$/i.test(seed)) return Uint8Array.from(seed.match(/../g).map(h => parseInt(h, 16)));
  const n = (Number(seed) || 0) >>> 0, b = new Uint8Array(32); b[0] = n; b[1] = n >>> 8; b[2] = n >>> 16; b[3] = n >>> 24; b[4] = 1; return b;
}
export function makeRng(seed) {
  const s = seedBytes(seed), h = [0x9e3779b9, 0x243f6a88, 0xb7e15162, 0x85a308d3];
  for (let i = 0; i < s.length; i++) { const k = i & 3; h[k] = Math.imul(h[k] ^ s[i], 0x01000193); h[k] ^= h[k] >>> 15; }
  let [a, b, c, d] = h;
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b | 0) + d | 0; d = d + 1 | 0;
    a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i++) next();
  // rollback netcode (net.js) saves and restores the generator with the rest of the fight state
  next.getState = () => [a, b, c, d];
  next.setState = s => { [a, b, c, d] = s; };
  return next;
}
