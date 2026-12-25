// Run: node --test tests/moves.test.mjs   (from vendetta/)
// The guard game: crouch, sweep, overhead, throw, knockdown, strings that end, and the toughest AI
// that one-button play does not beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, THROW, DOWN, GETUP } from '../js/sim/core.js';
import { encode, decode, valid, PRESS } from '../js/sim/input.js';
import { makeRng } from '../js/sim/rng.js';

const seed = n => Uint8Array.from({ length: 32 }, (_, i) => (i * 31 + n * 97 + 5) & 255);
const NAMES = ['VIPER', 'HAVOC', 'SIREN'];
const DOWNKEY = [true, true], GUARD = encode(false, false, true), LOWGUARD = encode(...DOWNKEY, true);
const THROWB = encode(false, false, true, PRESS.light), SWEEP = encode(...DOWNKEY, false, PRESS.kick), OVER = encode(...DOWNKEY, false, PRESS.heavy), SIG1 = encode(...DOWNKEY, false, PRESS.combo), SIG2 = encode(...DOWNKEY, false, PRESS.thrust);
function duel(p1, p2 = 'HAVOC', gap = 1) {
  const s = new Sim({ p1, p2, seed: seed(1), ai: false }); while (!s.fighting) s.step(0, 0);
  s.fighters[0].x = -gap / 2; s.fighters[1].x = gap / 2; s.log = []; s.on((e, d) => s.log.push([e, d])); return s;
}
const run = (s, first, b, n = 120, hold = 0) => { for (let i = 0; i < n; i++) s.step(i === 3 ? first : hold, b); return s; };
const saw = (s, e) => s.log.some(x => x[0] === e);

test('the new moves fit the input codes a duel accepts (b < 128, code <= 9)', () => {
  for (const b of [THROWB, SWEEP, OVER, LOWGUARD, SIG1, SIG2]) { assert.ok(valid(b)); assert.ok(b < 128 && (b >> 3) <= 9); }
  assert.deepEqual(decode(LOWGUARD), { left: false, right: false, down: true, block: true, code: 0 });
});
test('a sweep goes under a standing guard, is stopped by a crouching one, and knocks down', () => {
  for (const n of NAMES) {
    const a = run(duel(n), SWEEP, GUARD, 40); assert.ok(saw(a, 'hit'), n); assert.ok(a.fighters[1].floored, n);
    const b = run(duel(n), SWEEP, LOWGUARD, 40); assert.ok(saw(b, 'block') && !saw(b, 'hit'), n);
  }
});
test('an overhead goes over a crouching guard and is stopped by a standing one', () => {
  for (const n of NAMES) {
    assert.ok(saw(run(duel(n), OVER, LOWGUARD, 70), 'hit'), n);
    const b = run(duel(n), OVER, GUARD, 70); assert.ok(saw(b, 'block') && !saw(b, 'hit'), n);
  }
});
test('a throw beats both guards and the water shield, and does its damage once', () => {
  for (const n of NAMES) for (const g of [GUARD, LOWGUARD]) {
    const s = duel(n, 'SIREN'); s.fighters[1].shieldHp = 14; s.fighters[1].shieldT = 9; run(s, THROWB, g, 60);
    assert.ok(saw(s, 'grab'), n); assert.equal(s.log.filter(x => x[0] === 'hit').length, 1);
    assert.ok(Math.abs(100 - s.fighters[1].hp - THROW.dmg * s.fighters[1].def.tough) < 1e-6);
  }
});
test('a throw out of range misses, a strike beats it, and two throws break apart', () => {
  assert.ok(!saw(run(duel('VIPER', 'HAVOC', 2.2), THROWB, 0), 'grab'));
  const s = duel('VIPER'); for (let i = 0; i < 60; i++) s.step(i === 8 ? THROWB : 0, i === 3 ? encode(0, 0, 0, PRESS.light) : 0);
  assert.ok(!saw(s, 'grab')); assert.ok(saw(s, 'hit'));
  const t = duel('VIPER'); for (let i = 0; i < 60; i++) t.step(i === 3 ? THROWB : 0, i === 5 ? THROWB : 0);
  assert.ok(saw(t, 'tech') && !saw(t, 'grab')); assert.deepEqual(t.fighters.map(f => f.hp), [100, 100]);
});
test('a heavy knocks down: untouchable on the floor, then back up', () => {
  const s = duel('HAVOC', 'VIPER'); run(s, encode(0, 0, 0, PRESS.heavy), 0, 30);
  const v = s.fighters[1], hp = v.hp; assert.equal(v.state, 'down');
  let t = 0; while (v.floored && t++ < 200) s.step(t % 4 ? 0 : encode(0, 0, 0, PRESS.light), 0);
  assert.equal(v.hp, hp, 'no damage while down'); assert.ok(Math.abs(t / 60 - (DOWN + GETUP)) < .35);
});
test('no opening is worth more than 40% health, whatever is pressed', () => {
  const keys = ['light', 'combo', 'thrust', 'kick', 'heavy', 'q', 'e'].map(k => encode(0, 0, 0, PRESS[k])).concat(SWEEP, SIG1, SIG2);
  const R = makeRng(5);
  for (const n of NAMES) for (let k = 0; k < 2500; k++) {
    const s = duel(n, 'VIPER', 1.1), v = s.fighters[1]; let hit = false, t = 0;
    while (t++ < 500) { s.step(R() < .3 ? keys[Math.floor(R() * keys.length)] : 0, 0); if (v.hp < 100) hit = true; if (hit && v.canAct()) break; }
    assert.ok(v.hp > 60, `${n} took ${100 - v.hp} from one opening`);
  }
});
test('rollback: a fight full of throws, crouches and knockdowns restores exactly', () => {
  const R = makeRng(11), byte = () => R() < .25 ? [THROWB, SWEEP, OVER, SIG1, SIG2][Math.floor(R() * 5)] : R() < .5 ? encode(R() < .5, R() < .5, R() < .4) : encode(R() < .5, false, false, Math.floor(R() * 10));
  const s = new Sim({ p1: 'SIREN', p2: 'VIPER', seed: seed(3), ai: false }), seen = new Set();
  for (let k = 0; k < 400 && !s.result; k++) {
    const snap = s.snapshot(), ins = Array.from({ length: 12 }, () => [byte(), byte()]);
    for (const [a, b] of ins) s.step(a, b); const d = s.digest(); s.restore(snap); for (const [a, b] of ins) { s.step(a, b); s.fighters.forEach(f => seen.add(f.state)); }
    assert.equal(s.digest(), d);
  }
  for (const st of ['crouch', 'throw', 'thrown', 'down', 'getup', 'block']) assert.ok(seen.has(st), st);
});
test('toughest AI: repeating one move, throw spam and the fixed string all lose more than half', () => {
  const plans = { light: PRESS.light, kick: PRESS.kick, heavy: PRESS.heavy, combo: PRESS.combo, sweep: 's', sig1: '1', sig2: '2', throw: 't', string: 'x' };
  for (const n of NAMES) for (const foe of NAMES) for (const [name, code] of Object.entries(plans)) {   // every pairing: a player may pick the weakest one
    let w = 0; const G = 8;
    for (let g = 0; g < G; g++) {
      const s = new Sim({ p1: n, p2: foe, seed: seed(g + 40), ai: true, level: 'house' }), [me, o] = s.fighters;
      while (!s.result) {
        const d = Math.abs(o.x - me.x), right = o.x > me.x, k = me.attack && me.attack.key;
        const press = code === 's' ? SWEEP : code === '1' ? SIG1 : code === '2' ? SIG2 : code === 't' ? THROWB : encode(0, 0, 0, code === 'x' ? (k === 'light' ? PRESS.combo : k === 'combo' ? PRESS.heavy : PRESS.light) : code);
        s.step(d < (code === 't' ? 1.2 : 1.35) ? (s.tick % 3 ? 0 : press) : encode(!right, right, false), 0);
      }
      if (s.result.winnerSide === 1) w++;
    }
    assert.ok(w <= G / 2, `${n} beats the toughest ${foe} ${w}/${G} with only: ${name}`);
  }
});

test('signature moves: every one lands, knocks down, and is stopped by the right guard', () => {
  for (const n of NAMES) for (const [k, b] of [['sig1', SIG1], ['sig2', SIG2]]) {
    const open = run(duel(n), b, 0, 60), mv = open.fighters[0].def.moves[k];
    assert.ok(saw(open, 'hit') && open.fighters[1].floored, `${n} ${k}`);
    const right = run(duel(n), b, mv.low ? LOWGUARD : GUARD, 60), wrong = run(duel(n), b, mv.low ? GUARD : LOWGUARD, 60);
    assert.ok(!saw(right, 'hit'), `${n} ${k} guarded`); assert.equal(saw(wrong, 'hit'), !!(mv.low || mv.high), `${n} ${k} wrong guard`);
  }
});
test('leaping moves go over a sweep and a throw', () => {
  for (const [n, d] of [['VIPER', 'DUNE DROP'], ['SIREN', 'TIDE VAULT']]) for (const b of [SWEEP, THROWB]) {
    const s = duel(n); assert.equal(s.fighters[0].def.moves.sig2.name, d);
    let air = false, hurt = false; s.on((e, x) => { if ((e === 'hit' && x.def === 0) || (e === 'grab' && x.def === 0)) hurt = true; });
    for (let i = 0; i < 80; i++) { s.step(i === 3 ? SIG2 : 0, i === (b === SWEEP ? 12 : 20) ? b : 0); air ||= s.fighters[0].airborne; }
    assert.ok(air && !hurt, `${n} over ${b === SWEEP ? 'a sweep' : 'a throw'}`);
  }
});
test("Viper's throw ends behind them, and never outside the arena", () => {
  const s = run(duel('VIPER'), THROWB, 0, 60); assert.ok(s.fighters[0].x > s.fighters[1].x);
  const w = duel('VIPER'); w.fighters[0].x = 11.7; w.fighters[1].x = 12.5; run(w, THROWB, 0, 60);
  assert.ok(saw(w, 'grab')); for (const f of w.fighters) assert.ok(Math.abs(f.x) <= 12.51);
});
test('the picture and the rules agree: each signature pose has a key at every strike', async () => {
  const { STRIKES } = await import('../js/signature.js'), { FIGHTERS } = await import('../js/fighters.js');
  for (const n of NAMES) for (const k of ['sig1', 'sig2']) for (const h of FIGHTERS[n].moves[k].hits) assert.ok(STRIKES[n][k].some(p => Math.abs(p.t - h) < 1e-9), `${n} ${k} ${h}`);
});
