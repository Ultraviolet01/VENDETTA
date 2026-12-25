// Full audit (21 Dec): chip damage, the opponent-silence feed and the forfeit score.
// Run: node --test tests/audit2.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/core.js';
import { take } from '../js/duel.js';
import { Match } from '../js/match.js';

const seed = Uint8Array.from({ length: 32 }, (_, i) => i * 7 + 3);
const blockedHit = (f, dmg) => { f.setState('block'); return f.takeHit(dmg, {}); };

test('blocked chip damage counts as damage taken', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed, ai: false });
  const f = sim.fighters[1], before = f.hp;
  assert.equal(blockedHit(f, 20), 'blocked');
  assert.ok(f.hp < before);
  assert.equal(f.stats.dmgTaken, before - f.hp, 'the HP lost to chip is recorded');
});

test('a winner who only lost HP to chip is not UNTOUCHED', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed, ai: false });
  blockedHit(sim.fighters[0], 30);
  assert.ok(sim.fighters[0].stats.dmgTaken > 0, 'so finish() reports perfect: false for this fighter');
});

test('the six-round tie-break counts chip damage', () => {
  const sim = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed, ai: false });
  sim.wins = [1, 1];
  blockedHit(sim.fighters[0], 40);                       // only chip, on fighter A
  assert.equal(sim.matchWinner(), 2, 'B dealt more damage (all of it chip), so B takes the level match');
});

test('presses from the opponent: only new ones count, gaps and bad bytes are refused', () => {
  const log = [];
  assert.equal(take(log, 0, [1, 2, 3]), true); assert.equal(take(log, 0, [1, 2, 3]), false, 'the same presses again are not activity');
  assert.equal(take(log, 1, [2, 3, 4]), true); assert.deepEqual(log, [1, 2, 3, 4]);
  assert.equal(take(log, 9, [1]), false, 'a gap'); for (const b of [255, 128, -1, 1.5, '1', null]) assert.equal(take(log, 4, [0, b]), false); assert.equal(log.length, 4);
});

test('a match ended by the opponent leaving keeps the real round score', () => {
  globalThis.VD = { brand() {} };
  const fighters = [{ def: { name: 'VIPER' }, stats: { hits: 3 } }, { def: { name: 'HAVOC' }, stats: {} }];
  const g = { fighters, simOf: i => i, sim: { wins: [1, 0], fightTime: 61.4 } };
  const m = new Match(g); let ended = null; m.onEvent = (t, r) => { if (t === 'end') ended = r; };
  m.forceEnd(true);
  assert.equal(ended.scoreP1, '1 – 0', 'not a made-up 2 – 0');
  assert.equal(ended.forfeit, true);
  const g2 = { fighters, simOf: i => 1 - i, sim: { wins: [1, 1], fightTime: 90 } };   // guest view, 1 – 1 when the host left
  const m2 = new Match(g2); let r2 = null; m2.onEvent = (t, r) => { if (t === 'end') r2 = r; };
  m2.forceEnd(true);
  assert.equal(r2.scoreP1, '1 – 1');
});
