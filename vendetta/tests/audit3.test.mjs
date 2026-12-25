// Lethal overkill, shield then lethal, and the limits on a packed log.
// Run: node --test tests/audit3.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/core.js';
import { pack, unpack, MAX_TICKS } from '../js/sim/input.js';

const seed = Uint8Array.from({ length: 32 }, (_, i) => i * 7 + 3);
const fresh = () => new Sim({ p1: 'VIPER', p2: 'HAVOC', seed, ai: false });

test('a lethal hit records only the HP that was left', () => {
  const f = fresh().fighters[1]; f.hp = 8;
  f.takeHit(35, {});
  assert.equal(f.hp, 0);
  assert.equal(f.stats.dmgTaken, 8);
});

test('shield absorbs first, then a lethal remainder counts only the HP left', () => {
  const f = fresh().fighters[1]; f.hp = 5; f.shieldHp = 10; f.shieldT = 3;
  f.takeHit(40, {});                       // 10 absorbed, 30 against 5 HP
  assert.equal(f.hp, 0);
  assert.equal(f.stats.dmgTaken, 5);
});

test('six-round tie-break uses real damage, not overkill', () => {
  const sim = fresh(); sim.wins = [1, 1];
  const [a, b] = sim.fighters;
  a.hp = 10; a.takeHit(90, {});            // A really lost 10
  b.takeHit(20, {});                       // B really lost 20
  assert.equal(a.stats.dmgTaken, 10);
  assert.equal(sim.matchWinner(), 1, 'A took less real damage, so A takes the level match');
});

test('unpack round-trips and refuses oversized or malformed logs', () => {
  const log = Uint8Array.from({ length: 1000 }, (_, i) => (i >> 4) & 7);
  assert.deepEqual(unpack(pack(log)), log);
  assert.throws(() => unpack(pack(log), 999), /too long/);
  const bomb = new Uint8Array(2 * 2000).fill(255);          // 4 KB that would expand to 510,000 ticks
  assert.throws(() => unpack(bomb), /too long/);
  assert.ok(510000 > MAX_TICKS);
  assert.throws(() => unpack(Uint8Array.from([1, 2, 3])), /malformed/);
  assert.throws(() => unpack(Uint8Array.from([1, 0])), /malformed/);
});
