// Draws and tie-breaks: every match ends, both sides are treated alike, and a level match is a draw.
// Run: node --test tests/draws.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, MAX_ROUNDS } from '../js/sim/core.js';

const seed = n => { const s = new Uint8Array(32); s[0] = n & 255; s[1] = n >> 8; return s; };
function fightState(sim) { while (sim.state !== 'fight') sim.step(0, 0); }
function nextRound(sim) { let n = 0; while (sim.state !== 'intro' && !sim.result && n++ < 60 * 10) sim.step(0, 0); }
const doubleKo = sim => { const [a, b] = sim.fighters; a.hp = b.hp = 0; a.setState('ko'); b.setState('ko'); sim.step(0, 0); };

test('equal HP at the timeout: more damage dealt this round wins it', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(1), ai: false }); fightState(sim);
  const [a, b] = sim.fighters; a.hp = b.hp = 70; a.roundDmg = 20; b.roundDmg = 30;
  sim.endRound('time'); assert.deepEqual(sim.wins, [0, 1]);
});

test('equal HP and equal round damage: more clean hits wins the round', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(1), ai: false }); fightState(sim);
  const [a, b] = sim.fighters; a.hp = b.hp = 70; a.roundDmg = b.roundDmg = 30; a.roundHits = 5; b.roundHits = 4;
  sim.endRound('time'); assert.deepEqual(sim.wins, [1, 0]);
});

test('a fully level round gives nobody the point, in any round (no player-2 rule)', () => {
  for (let r = 1; r <= MAX_ROUNDS; r++) {
    const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(1), ai: false }); fightState(sim);
    sim.round = r; sim.endRound('time'); assert.deepEqual(sim.wins, [0, 0], 'round ' + r);
  }
});

test('repeated double KOs end the match after round 6 as a draw', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(2), ai: false });
  for (let r = 1; r <= MAX_ROUNDS && !sim.result; r++) { fightState(sim); doubleKo(sim); nextRound(sim); }
  let n = 0; while (!sim.result && n++ < 600) sim.step(0, 0);
  assert.ok(sim.result, 'the match ended');
  assert.equal(sim.round, MAX_ROUNDS); assert.equal(sim.result.draw, true); assert.equal(sim.result.winnerSide, 0);
});

test('level on rounds after round 6: more total damage dealt wins the match', () => {
  // six double KOs, but player 1 dealt more damage over the match
  const s2 = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(3), ai: false });
  for (let r = 1; r <= MAX_ROUNDS && !s2.result; r++) { fightState(s2); if (r === 1) s2.fighters[1].stats.dmgTaken = 12; doubleKo(s2); nextRound(s2); }
  let n = 0; while (!s2.result && n++ < 600) s2.step(0, 0);
  assert.equal(s2.result.winnerSide, 1); assert.equal(s2.result.draw, false);
});

test('the tie-break is symmetric: swapping the sides swaps the result', () => {
  for (const [da, db, want] of [[12, 0, 1], [0, 12, 2], [5, 5, 0]]) {
    const sim = new Sim({ p1: 'VIPER', p2: 'VIPER', seed: seed(4), ai: false });
    sim.round = MAX_ROUNDS; sim.fighters[1].stats.dmgTaken = da; sim.fighters[0].stats.dmgTaken = db;
    assert.equal(sim.matchWinner(), want);
  }
});

test('two idle players: a draw, not a win for player 2', () => {
  const sim = new Sim({ p1: 'SIREN', p2: 'VIPER', seed: seed(5), ai: false });
  let n = 0; while (!sim.result && n++ < 60 * 60 * 12) sim.step(0, 0);
  assert.equal(sim.result.draw, true); assert.equal(sim.round, MAX_ROUNDS);
});

test('every AI match still ends with a result (the AI fights, so no endless draws)', () => {
  for (let k = 0; k < 20; k++) {
    const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: seed(100 + k), ai: true, aiP1: 'normal' });
    let n = 0; while (!sim.result && n++ < 60 * 60 * 12) sim.step();
    assert.ok(sim.result, 'match ' + k + ' ended'); assert.ok(sim.round <= MAX_ROUNDS);
  }
});
