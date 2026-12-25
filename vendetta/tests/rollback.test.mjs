// Rollback netcode: two players with a slow link must see the same confirmed result, and it must
// match a replay of the two players' presses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, replay } from '../js/sim/core.js';
import { rollback, MAX_ROLL, LOCAL_DELAY } from '../js/sim/rollback.js';
import { mixSeed } from '../js/duel.js';
import { encode, PRESS, pack, unpack } from '../js/sim/input.js';

function duel(lat, jit, seed = 3) {
  let x = seed * 7919 + lat;
  const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x; };
  const mk = me => {
    const g = { mine: [], theirs: [], ends: [], sent: 0 };
    g.sim = new Sim({ ai: false, seed, p1: 'VIPER', p2: 'SIREN' });
    g.sim.on((t, d) => { if (t === 'end') g.ends.push(JSON.stringify(d)); });
    let hold = 0, hT = 0;
    g.rb = rollback(g, me, g.mine, g.theirs, () => {
      if (--hT <= 0) { hold = [0, 1, 2, 4, 0, 1, 2][rnd() % 7]; hT = rnd() % 40; }
      return hold | ((rnd() % 9 === 0 ? 1 + rnd() % 7 : 0) << 3);
    });
    return g;
  };
  const A = mk(0), B = mk(1), wire = [];
  let stalls = 0;
  for (let frame = 0; frame < 40000 && !(A.rb.done() && B.rb.done()); frame++) {
    for (const g of [A, B]) { g.rb.reconcile(); const ins = g.rb.next(); if (ins) g.sim.step(ins[0], ins[1]); else if (!g.rb.done() && !g.sim.result) stalls++; }
    for (const [s, d] of [[A, B], [B, A]]) while (s.sent < s.mine.length) { wire.push({ at: frame + lat + (jit ? rnd() % jit : 0), d, t: s.sent, b: s.mine[s.sent] }); s.sent++; }
    for (let i = wire.length - 1; i >= 0; i--) {
      const m = wire[i]; if (m.at > frame) continue;
      if (m.d.theirs.length === m.t) { m.d.theirs.push(m.b); wire.splice(i, 1); }
    }
  }
  const a = Uint8Array.from(A.mine), b = Uint8Array.from(B.mine);
  return { A, B, a, b, stalls, ref: replay({ p1: 'VIPER', p2: 'SIREN', seed, ai: false, a, b, maxTicks: Math.min(a.length, b.length) }) };
}

test('rollback: both players confirm the result a replay gives, with no stalls on a 1.3 s link', () => {
  for (const [lat, jit] of [[6, 0], [30, 10], [60, 20], [80, 10]]) {
    const { A, B, a, b, stalls, ref } = duel(lat, jit);
    assert.equal(stalls, 0, `stalled at latency ${lat}`);
    assert.equal(A.ends.length, 1); assert.equal(B.ends.length, 1);
    assert.equal(A.ends[0], B.ends[0]);
    assert.equal(JSON.parse(A.ends[0]).winnerSide, ref.result.winnerSide);
    for (const log of [a, b]) assert.ok(log.length <= ref.resultTick + LOCAL_DELAY + MAX_ROLL + 1, 'log runs too far past the result');
  }
});

test('snapshot / restore replays identically', () => {
  let x = 5; const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x; };
  const N = 3000, A = [], B = []; for (let i = 0; i < N; i++) { A.push(rnd() % 80); B.push(rnd() % 80); }
  const ref = new Sim({ ai: false, seed: 9, p1: 'HAVOC', p2: 'SIREN' }), D = [];
  for (let i = 0; i < N; i++) { ref.step(A[i], B[i]); D.push(ref.digest()); }
  const s = new Sim({ ai: false, seed: 9, p1: 'HAVOC', p2: 'SIREN' });
  for (let i = 0; i < N; i++) {
    if (i % 7 === 0) { const sn = s.snapshot(); for (let k = 0; k < rnd() % 40; k++) s.step(rnd() % 80, rnd() % 80); s.restore(sn); }
    s.step(A[i], B[i]); assert.equal(s.digest(), D[i], 'diverged at tick ' + i);
  }
});

test('the shared seed needs both players, whichever side mixes it', () => {
  const a = 'ab'.repeat(32), b = '0f'.repeat(32); assert.deepEqual(mixSeed(a, b), mixSeed(b, a)); assert.notDeepEqual(mixSeed(a, b), mixSeed(a, a)); assert.equal(mixSeed(a, b).length, 32);
});

test('a player who goes silent: the other stops guessing after MAX_ROLL ticks', () => {
  const g = { sim: new Sim({ ai: false, seed: 4, p1: 'VIPER', p2: 'GALLOWS' }) }, mine = [], rb = rollback(g, 0, mine, [], () => 0); let n = 0;
  for (let i = 0; i < 1000; i++) { rb.reconcile(); const x = rb.next(); if (!x) break; g.sim.step(...x); n++; }
  assert.equal(n, MAX_ROLL); assert.equal(mine.length, MAX_ROLL + LOCAL_DELAY); assert.equal(rb.done(), false);
});

test('the same presses and seed give the same AI fight; another seed gives another; packing loses nothing', () => {
  const seed = Uint8Array.from({ length: 32 }, (_, i) => (i * 37 + 11) & 255), live = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed, ai: true, level: 'house' }), log = [];
  for (let t = 0; t < 60 * 60 * 6 && !live.result; t++) { const b = t % 23 ? (t >> 5) % 3 === 0 ? 2 : 0 : encode(0, 0, 0, [PRESS.light, PRESS.kick, PRESS.heavy][t % 3]); log.push(b); live.step(b, 0); }
  assert.ok(live.result); const a = Uint8Array.from(log), go = s => replay({ p1: 'VIPER', p2: 'HAVOC', seed: s, ai: true, level: 'house', a });
  assert.equal(go(seed).digest(), live.digest()); assert.notEqual(go(seed.map(x => x ^ 1)).digest(), live.digest()); assert.deepEqual(unpack(pack(a)), a);
});
