// Tests for the audit fixes (guard break, chip KO, roll, timer, startup, determinism).
// Run: node --test tests/audit-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, TICK, ROUND_TIME } from '../js/sim/core.js';
import { encode, PRESS } from '../js/sim/input.js';

const seed = n => { const s = new Uint8Array(32); s[0] = n & 255; s[1] = n >> 8; return s; };
// two input-controlled fighters, in the fight state
function duel(p1 = 'VIPER', p2 = 'HAVOC') {
  const sim = new Sim({ p1, p2, seed: seed(1), ai: false });
  while (!sim.fighting) sim.step(0, 0);
  return sim;
}
const run = (sim, ticks, a = 0, b = 0) => { for (let i = 0; i < ticks; i++) sim.step(typeof a === 'function' ? a(i) : a, typeof b === 'function' ? b(i) : b); };
const BLOCK = encode(false, false, true), DASH = encode(false, false, false, PRESS.dash);

test('a new Sim has every field initialised', () => {
  const sim = new Sim({ seed: seed(1) });
  assert.equal(sim.fighting, false); assert.equal(sim.result, null); assert.equal(sim.resultTick, -1);
  assert.deepEqual(sim.listeners, []); assert.equal(sim.begun, false); assert.equal(sim.timed, true); assert.equal(sim.timer, ROUND_TIME);
});

test('blocked hits break the guard and stun', () => {
  const sim = duel(), [a, b] = sim.fighters;
  run(sim, 2, 0, BLOCK); assert.equal(b.state, 'block');
  const results = [];
  for (let i = 0; i < 10 && b.state === 'block'; i++) results.push(sim.applyHit(a, b, 10));
  assert.equal(results.at(-1), 'guardBreak'); assert.ok(results.slice(0, -1).every(r => r === 'blocked'));
  assert.equal(b.state, 'stun');
  assert.ok(b.hp < 100 && b.hp > 0);
});

test('the guard comes back when you stop blocking', () => {
  const sim = duel(), [a, b] = sim.fighters;
  run(sim, 2, 0, BLOCK); sim.applyHit(a, b, 10); sim.applyHit(a, b, 10);
  const low = b.guard; run(sim, 120, 0, 0);
  assert.ok(b.guard > low);
});

test('chip damage can KO a blocker', () => {
  const sim = duel(), [a, b] = sim.fighters;
  run(sim, 2, 0, BLOCK); b.hp = 1;
  assert.equal(sim.applyHit(a, b, 10), 'ko'); assert.equal(b.state, 'ko');
});

test('a guard break sends one guardBreak event and no block event', () => {
  const sim = duel(), [a, b] = sim.fighters, seen = [];
  sim.on(t => seen.push(t));
  run(sim, 2, 0, BLOCK); b.guard = 1; sim.applyHit(a, b, 10);
  assert.ok(seen.includes('guardBreak')); assert.ok(!seen.includes('block'));
});

test('roll: invulnerable for 0.3 s only, then hittable', () => {
  const sim = duel(), [a, b] = sim.fighters;
  sim.step(DASH, 0); assert.equal(a.state, 'dash');
  run(sim, Math.floor(.25 / TICK)); assert.ok(a.invulnerable);
  run(sim, Math.ceil(.1 / TICK)); assert.equal(a.state, 'dash'); assert.ok(!a.invulnerable);
  assert.equal(sim.applyHit(b, a, 5), 'hit');
});

test('roll: 1 s cooldown', () => {
  const sim = duel(), [a] = sim.fighters;
  sim.step(DASH, 0); while (a.state === 'dash') sim.step(0, 0);
  sim.step(DASH, 0); run(sim, 13); assert.notEqual(a.state, 'dash');   // still cooling down (press buffer is 0.2 s)
  run(sim, Math.ceil(.4 / TICK)); sim.step(DASH, 0); assert.equal(a.state, 'dash');
});

test('roll: not while attacking or stunned', () => {
  const sim = duel(), [a] = sim.fighters;
  sim.step(encode(false, false, false, PRESS.heavy), 0); assert.equal(a.state, 'attack');
  sim.step(DASH, 0); assert.equal(a.state, 'attack');
  const s2 = duel(), [c] = s2.fighters; c.stunFor(1); s2.step(DASH, 0); assert.equal(c.state, 'stun');
});

test('roll: stays inside the arena when cornered', () => {
  const sim = duel(), [a] = sim.fighters;
  a.x = -12.4; sim.step(encode(true, false, false, PRESS.dash), 0); while (a.state === 'dash') sim.step(0, 0);
  assert.ok(a.x >= -12.5);
});

test('rounds time out at 90 s and go to the fighter with more HP', () => {
  const sim = duel(), [a, b] = sim.fighters;
  sim.applyHit(a, b, 10); let n = 0, how = null;
  sim.on((t) => { if (t === 'time' || t === 'ko') how = t; });
  while (!how && n < 60 * 100) { sim.step(0, 0); n++; }
  assert.equal(how, 'time'); assert.deepEqual(sim.wins, [1, 0]);
  assert.ok(Math.abs(n * TICK - ROUND_TIME) < .1);
});

test('a double KO gives nobody the round', () => {
  const sim = duel(), [a, b] = sim.fighters;
  a.hp = b.hp = 0; a.setState('ko'); b.setState('ko'); sim.step(0, 0);
  assert.deepEqual(sim.wins, [0, 0]); assert.equal(sim.state, 'over');
});

test('every light attack lands within 12 frames for Viper and Havoc, Siren within 22', () => {
  for (const [name, max] of [['VIPER', 12], ['HAVOC', 12], ['SIREN', 22]]) {
    const sim = duel(name, 'HAVOC'), [a, b] = sim.fighters; a.x = -6; b.x = 6;
    sim.step(encode(false, false, false, PRESS.light), 0);
    let t = 1; while (a.attack && a.attack.next === 0 && t < 120) { sim.step(0, 0); t++; }
    assert.ok(t <= max, `${name} light took ${t} frames`);
  }
});

test('2,000 seeded fights replay identically, tick for tick', () => {
  for (let i = 0; i < 2000; i++) {
    const p = ['VIPER', 'HAVOC', 'SIREN'], p1 = p[i % 3], p2 = p[(i + 1 + (i >> 2) % 2) % 3];
    const inputs = []; let x = i * 2654435761 >>> 0;
    for (let t = 0; t < 900; t++) { x = (x * 1103515245 + 12345) >>> 0; inputs.push((x >> 8) % 3 ? (x >> 4) & 0x7f & ~(((x >> 11) & 15) > 9 ? 0x78 : 0) : 0); }
    const go = () => { const s = new Sim({ p1, p2, seed: seed(i), ai: true }); const d = []; for (const b of inputs) { s.step(b, 0); if (s.tick % 60 === 0) d.push(s.digest()); } return d.join('/'); };
    assert.equal(go(), go(), `fight ${i} diverged`);
  }
});

test('guard breaks on the 5th blocked 10-damage hit, then refills from 0 at 15 per second', () => {
  const sim = duel(), [a, b] = sim.fighters;
  run(sim, 2, 0, BLOCK);
  const r = []; for (let i = 0; i < 5; i++) r.push(sim.applyHit(a, b, 10));
  assert.deepEqual(r, ['blocked', 'blocked', 'blocked', 'blocked', 'guardBreak']);
  assert.equal(b.guard, 0);
  run(sim, 60, 0, 0);
  assert.ok(Math.abs(b.guard - 15) < .5, `guard after 1 s: ${b.guard}`);
});

test('reach comes from the measured strike table', async () => {
  const { CLIPS } = await import('../js/sim/clips.js');
  for (const name of ['VIPER', 'HAVOC', 'SIREN']) {
    const sim = new Sim({ p1: name, p2: 'HAVOC', seed: seed(1) });
    for (const [k, mv] of Object.entries(sim.fighters[0].def.moves)) {
      if (/^sig/.test(k)) { assert.ok(!CLIPS[name][k] && mv.hits.length && mv.reach > 0); continue; }   // hand-made moves carry their own timing
      assert.equal(mv.reach, CLIPS[name][k].reach);
      assert.ok(Math.abs(mv.reach - (Math.max(...CLIPS[name][k].at.map(p => p[0])) + mv.ext)) < 1e-5, `${name} ${k}: table out of date, run tools/calibrate.mjs`);
    }
  }
});

test('both hits of every combo land on a standing target', () => {
  for (const name of ['VIPER', 'HAVOC', 'SIREN']) {
    const sim = duel(name, 'HAVOC'), [a, b] = sim.fighters; a.x = -.7; b.x = .7;   // in range (they spawn 2.6 m apart)
    sim.step(encode(false, false, false, PRESS.combo), 0);
    while (a.state === 'attack') sim.step(0, 0);
    assert.equal(a.stats.hits, a.def.moves.combo.hits.length, `${name} combo landed ${a.stats.hits}`);
  }
});

test('Dust Blind lasts 2 s and about 40% of a blind fighter\'s strikes miss', () => {
  const sim = duel(), [a, b] = sim.fighters;
  sim.step(encode(false, false, false, PRESS.q), 0); run(sim, 30);
  assert.ok(b.blindT > 1.4 && b.blindT <= 2);
  run(sim, 120); assert.equal(b.blindT, 0);
  let miss = 0, n = 4000; sim.on(t => { if (t === 'miss') miss++; });
  const mv = b.def.moves.light;
  for (let i = 0; i < n; i++) { b.blindT = 1; a.hp = 100; a.setState('idle'); sim.strikes(b, a, [{ mv, base: a.x, point: a.x, y: 1 }]); }
  assert.ok(Math.abs(miss / n - .4) < .03, `miss rate ${miss / n}`);
});

test('the AI computes how long until a strike lands', () => {
  const sim = duel('VIPER', 'HAVOC'), [a] = sim.fighters;
  sim.step(encode(false, false, false, PRESS.heavy), 0);
  const ai = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(2) }).controllers[1];
  const w0 = ai.warning(a); assert.ok(w0 > .25 && w0 < .45, `heavy warning ${w0}`);
  while (a.attack && a.attack.next === 0) sim.step(0, 0);
  assert.equal(ai.warning(a), Infinity);
});

test('timeout with equal HP goes to whoever dealt more damage this round, then more hits', () => {
  const sim = duel(), [a, b] = sim.fighters;
  a.hp = b.hp = 80; a.roundDmg = 20; b.roundDmg = 25; sim.endRound('time');
  assert.deepEqual(sim.wins, [0, 1]);
  const s2 = duel(), [c, d] = s2.fighters;
  c.hp = d.hp = 80; c.roundDmg = d.roundDmg = 20; c.roundHits = 3; d.roundHits = 2; s2.endRound('time');
  assert.deepEqual(s2.wins, [1, 0]);
});

test('a fully even timeout scores nothing', () => {
  const sim = duel(); sim.endRound('time'); assert.deepEqual(sim.wins, [0, 0]);
});

test('two players who never fight still finish the match', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'SIREN', seed: seed(4), ai: false });
  let n = 0; while (!sim.result && n < 60 * 60 * 12) { sim.step(0, 0); n++; }
  assert.ok(sim.result, 'match never ended');
  assert.equal(sim.result.draw, true);   // a total standoff is a draw (refunded), not a win for player 2
  assert.equal(sim.result.winnerSide, 0);
  assert.ok(sim.round <= 6, `took ${sim.round} rounds`);
});

test('timeout winner from the replay: one landed hit decides an otherwise idle round', () => {
  const sim = duel(), [a, b] = sim.fighters; a.x = -.5; b.x = .5;
  sim.step(encode(false, false, false, PRESS.kick), 0);
  let how = null; sim.on(t => { if (t === 'time' || t === 'ko') how = how || t; });
  let n = 0; while (!how && n < 60 * 100) { sim.step(0, 0); n++; }
  assert.equal(how, 'time'); assert.deepEqual(sim.wins, [1, 0]);
});
