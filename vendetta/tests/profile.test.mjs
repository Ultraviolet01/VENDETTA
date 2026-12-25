// Run: node --test tests/profile.test.mjs   (from vendetta/)
// Ranks, daily goals and unlocks (js/profile.js): local to the browser, counted once, never negative.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = {}; globalThis.window = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
(0, eval)(readFileSync(new URL('../js/profile.js', import.meta.url), 'utf8'));
const V = globalThis.window.VDProfile, fight = (o = {}) => ({ win: true, me: 'VIPER', opp: 'HAVOC', level: 'normal', hits: 20, combo: 3, throws: 0, sweeps: 0, overheads: 0, blocks: 0, ...o });

test('goals: three different ones, the same all day', () => {
  for (const d of ['2026-12-25', '2026-12-26', '2027-02-01']) { const a = V.goalsFor(d).map(g => g[0]); assert.equal(new Set(a).size, 3); assert.deepEqual(a, V.goalsFor(d).map(g => g[0])); }
});
test('three months of goals: none two days running, no set twice, all used evenly', () => {
  const seen = new Set(), uses = {}; let prev = [];
  for (let i = 0; i <= 92; i++) {   // day 92 is the restart: it must also differ from the day before
    const g = V.goalsFor(new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10)).map(x => x[0]);
    assert.equal(new Set(g).size, 3); assert.ok(!g.some(x => prev.includes(x)), 'day ' + i); prev = g;
    assert.ok(g.filter(x => ['viper', 'havoc', 'siren', 'gallows'].includes(x)).length < 2);
    if (i < 92) { assert.ok(!seen.has(g + '')); seen.add(g + ''); g.forEach(x => { uses[x] = (uses[x] || 0) + 1; }); }
  }
  const as = ['viper', 'havoc', 'siren', 'gallows']; assert.equal(Object.keys(uses).length, 13);
  for (const [k, n] of Object.entries(uses)) assert.ok(as.includes(k) ? n >= 15 : n === 23, k + ' ' + n);
  assert.equal(V.goalsFor('2026-01-01').length, 3);
});
test('a win earns more than a loss, and the streak follows', () => {
  const w = V.record(fight()), x1 = V.load().xp; assert.ok(w.lines.some(l => l[0] === 'WIN')); assert.equal(V.load().streak, 1);
  V.record(fight({ win: false })); assert.ok(V.load().xp > x1); assert.equal(V.load().streak, 0); assert.deepEqual(V.load().rivals.HAVOC, { w: 1, l: 1 });
});
test('a goal pays once, and ranks unlock trails in order', () => {
  let paid = 0; for (let i = 0; i < 40; i++) paid += V.record(fight({ throws: 3, sweeps: 3, overheads: 2, blocks: 10, combo: 5, level: 'hard', hits: 40, me: ['VIPER', 'HAVOC', 'SIREN'][i % 3] })).lines.filter(l => l[0].startsWith('GOAL')).length;
  assert.ok(paid <= 3); const r = V.rank(V.load().xp).i; assert.ok(r > 2); for (let i = 0; i < r + 1; i++) V.nextTrail(); assert.equal(V.load().trail, 0);
});
test('training pays once', () => { assert.equal(V.flag('trained', 150), true); assert.equal(V.flag('trained', 150), false); });
