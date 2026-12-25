// Run: node --test tests/unlocks.test.mjs   (from vendetta/)
// Outfits and Seals (js/profile.js): earned per fighter, never lost, never wearable while locked, looks only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let mem = {}; globalThis.window = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
(0, eval)(read('js/profile.js'));
const V = globalThis.window.VDProfile, NAMES = ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS'];
const fight = (o = {}) => ({ win: true, me: 'VIPER', opp: 'HAVOC', level: 'normal', hits: 20, combo: 3, throws: 0, sweeps: 0, overheads: 0, blocks: 0, ...o });
const open = (n, k, i) => V.unlocks(n).find(u => u.kind === k && u.i === i).open;

test('five things to earn per fighter, each with its own name and one clear challenge', () => {
  assert.equal(V.UNLOCKS.length, 20); assert.equal(new Set(V.UNLOCKS.map(u => u[3])).size, 20);
  for (const n of NAMES) { assert.equal(V.unlocks(n).length, 5); assert.ok(V.unlocks(n).every(u => !u.open && u.need > 0 && u.text.includes(n))); assert.equal(V.SEALS[n].length, 3); assert.equal(V.OUTFITS[n].length, 4); }
});
test('three wins open the first outfit, for that fighter only, and it is announced once', () => {
  mem = {}; const got = []; for (let i = 0; i < 5; i++) got.push(...V.record(fight()).unlocked);
  assert.deepEqual(got, ['OUTFIT · BLOOD DEBT']); assert.ok(open('VIPER', 'o', 1)); assert.ok(!open('HAVOC', 'o', 1)); assert.equal(V.opened(), 1);
});
test('each challenge counts what it says', () => {
  mem = {}; V.record(fight({ win: false, sweeps: 8 })); assert.ok(open('VIPER', 'o', 2)); assert.ok(!open('VIPER', 'o', 1));
  V.record(fight({ me: 'HAVOC', throws: 8 })); assert.ok(open('HAVOC', 'o', 2));
  V.record(fight({ me: 'SIREN', blocks: 29 })); assert.ok(!open('SIREN', 'o', 2)); V.record(fight({ me: 'SIREN', blocks: 1 })); assert.ok(open('SIREN', 'o', 2));
  V.record(fight({ me: 'SIREN', clear: true })); assert.ok(open('SIREN', 'o', 3));
  for (let i = 0; i < 3; i++) V.record(fight({ me: 'HAVOC', seal: true, level: 'easy' })); assert.ok(open('HAVOC', 's', 1)); assert.ok(!open('HAVOC', 's', 2));
  for (let i = 0; i < 3; i++) V.record(fight({ me: 'HAVOC', level: 'hard' })); assert.ok(open('HAVOC', 's', 2));
});
test('locked looks cannot be worn, opened ones can', () => {
  mem = {}; assert.equal(V.setLook('VIPER', 'o', 1), false); assert.deepEqual(V.look('VIPER'), { o: 0, s: 0 });
  for (let i = 0; i < 3; i++) V.record(fight()); assert.equal(V.setLook('VIPER', 'o', 1), true); assert.deepEqual(V.look('VIPER'), { o: 1, s: 0 }); assert.deepEqual(V.look('SIREN'), { o: 0, s: 0 });
});
test('a profile saved before this version still loads', () => { mem = { 'vd.profile': JSON.stringify({ xp: 500, wins: 4 }) }; assert.deepEqual(V.look('HAVOC'), { o: 0, s: 0 }); V.record(fight()); assert.equal(V.load().wins, 5); });
test('every outfit has colours, every Seal sound exists, and the rules of the fight know nothing about looks', () => {
  const o = read('js/outfit.js'), s = read('js/seals.js');
  for (const n of NAMES) assert.equal((o.match(new RegExp(`${n}: \\[null.*`))[0].match(/cloth:/g) || []).length, 3);
  for (const [, id] of s.matchAll(/sound\('(\w+)'\)/g)) assert.ok(existsSync(new URL(`../sound/${id}.mp3`, import.meta.url)), id);
  for (const f of ['js/sim/core.js', 'js/sim/rollback.js']) assert.doesNotMatch(read(f), /outfit|seals\.js|profile\.js/);
});
