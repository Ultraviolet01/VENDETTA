import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/core.js';
import { BOONS, boonsFor } from '../js/sim/boons.js';
import { encode, PRESS } from '../js/sim/input.js';
import { foes, offers, newRun, fightOf, finishFight, choose, verifyRun, FLOORS, NAMES, REST } from '../js/descent.js';

const make = (o = {}) => { const s = new Sim({ p1: 'VIPER', p2: 'HAVOC', seed: 5, ai: false, ...o }); for (let i = 0; i < 120; i++) s.step(0, 0); return s; };
const near = (s, d = 1) => { s.fighters[0].x = 0; s.fighters[1].x = d; };
const run = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s.step(i ? (a & 7) : a, i ? (b & 7) : b); };
const J = encode(false, false, false, PRESS.light), O = encode(false, false, false, PRESS.heavy), G = encode(false, false, true, PRESS.light), Z = encode(false, false, false, PRESS.e), N = encode(false, false, false, PRESS.q), H = encode(false, false, false, PRESS.r), ROLL = encode(true, false, false, PRESS.dash);
const boon = (id, o = {}) => make({ sides: [{ boons: [id], ...o.me }, o.foe], ...o.sim });

test('without powers or styles nothing changes', () => {
  const a = make({ ai: true, level: 'house' }), b = make({ ai: true, level: 'house', sides: [{}, {}] });
  for (let i = 0; i < 3000; i++) { a.step(i % 40 ? 0 : J, 0); b.step(i % 40 ? 0 : J, 0); } assert.equal(a.digest(), b.digest());
});
test('VENOM EDGE keeps hurting but never lands the last blow', () => {
  const s = boon('venom'); near(s); run(s, 30, J); const after = s.fighters[1].hp; assert.ok(after < 100); run(s, 60); assert.ok(s.fighters[1].hp < after - 1);
  s.fighters[1].hp = 1.5; s.fighters[1].venomT = 3; run(s, 200); assert.equal(s.fighters[1].hp, 1); assert.notEqual(s.fighters[1].state, 'ko');
});
test('LEECH GRIP heals on a throw, up to full health', () => { const s = boon('leech', { me: { hp: 50 } }); near(s, .9); run(s, 90, G); assert.equal(Math.round(s.fighters[0].hp), 65); });
test('ECHO STRIKE lands heavies twice', () => { const a = make(), b = boon('echo'); for (const s of [a, b]) { near(s); run(s, 80, O); } assert.ok(b.fighters[1].hp < a.fighters[1].hp - 4); });
test('THUNDER STEP strikes where you left', () => { const s = boon('thunder'); near(s, .8); run(s, 60, ROLL); assert.ok(s.fighters[1].hp < 100); });
test('GLASS HEART cuts both ways', () => { const a = make(), b = boon('glass'); for (const s of [a, b]) { near(s); run(s, 30, J); } assert.ok(100 - b.fighters[1].hp > (100 - a.fighters[1].hp) * 1.4); });
test('STONE GUARD never breaks and hurts the attacker', () => {
  const s = boon('stone'); near(s); for (let i = 0; i < 900; i++) s.step(encode(false, false, true), i % 60 ? 0 : J); assert.notEqual(s.fighters[0].state, 'stun'); assert.ok(s.fighters[1].hp < 100); assert.ok(s.fighters[0].guard > 30);
});
test('SECOND DEBT gets you up once per fight', () => {
  const s = boon('second'), f = s.fighters[0]; near(s); f.hp = 1; run(s, 40, 0, J); assert.equal(Math.round(f.hp), 25); assert.notEqual(s.state, 'over');
  run(s, 120); near(s); f.hp = 1; run(s, 40, 0, J); assert.equal(f.state, 'ko');
});
test('OVERFLOW and BLOOD PRICE change what powers cost', () => {
  const s = boon('surge'); near(s, 3); run(s, 2, N); assert.ok(s.fighters[0].cd.q < 4.1);
  const b = boon('blood'); near(b, 3); run(b, 2, N); assert.equal(Math.round(b.fighters[0].hp), 94); assert.ok(b.fighters[0].cd.q < 1);
});
test('LONG SHADOW reaches across the arena', () => { const s = boon('wave'); near(s, 4.5); run(s, 60, O); assert.ok(s.fighters[1].hp < 100); });
test('FINAL NOTICE ends a weak opponent with a throw', () => { const s = boon('execute'); near(s, .9); s.fighters[1].hp = 29; run(s, 90, G); assert.equal(s.fighters[1].hp, 0); });
test('FIRST BREATH works at full health, once', () => { const s = boon('wound'); near(s, 3); run(s, 60, H); assert.ok(s.fighters[1].hp <= 81); assert.ok(s.fighters[0].lbUsed); });
test('STORMSKIN shocks whoever hits you', () => { const s = boon('storm'); near(s); run(s, 30, 0, J); assert.equal(s.fighters[1].hp, 97); });
test('GHOST ROLL has almost no wait', () => { const s = boon('ghost'); run(s, 50, ROLL); assert.equal(s.fighters[0].dashCd, 0); });
test("each fighter's own power works", () => {
  let s = boon('reblade'); near(s, 2.5); run(s, 30, Z); assert.equal(s.fighters[0].cd.e, 0);
  s = boon('skyfall', { sim: { p1: 'HAVOC' } }); const bolts = []; s.on((t, d) => t === 'fx' && d.fx === 'bolt' && bolts.push(d)); near(s, 3); run(s, 80, N); assert.equal(bolts.length, 3);
  s = boon('undertow', { sim: { p1: 'SIREN' } }); near(s, 1.4); run(s, 260, Z); assert.ok(s.fighters[1].hp < 100);
  for (const [k, b] of Object.entries(BOONS)) if (b.only) for (const p of NAMES) assert.equal(boonsFor(p).includes(k), p === b.only);
});
test('second styles change the fighter, and carry their own powers', () => {
  for (const p of NAMES) { const s = new Sim({ p1: p, p2: p, seed: 1, ai: false, sides: [{ style: 1 }] }), [a, b] = s.fighters; assert.ok(a.def.moves.light.dmg < b.def.moves.light.dmg); assert.ok(Object.keys(a.has).length && !Object.keys(b.has).length); }
});
test('a day is the same run for everyone, and days differ', () => {
  assert.deepEqual(foes('daily-2026-12-25'), foes('daily-2026-12-25')); assert.notDeepEqual(foes('daily-2026-12-25'), foes('daily-2026-12-26'));
  for (let d = 0; d < 200; d++) { const F = foes('x' + d); F.forEach((f, i) => { assert.equal(f.boons.length, FLOORS[i].boons); if (i) { assert.notEqual(f.p, F[i - 1].p); assert.notEqual(f.arena, F[i - 1].arena); } }); }
});
test('offers are three different powers you lack, with your own after the second fight', () => {
  for (const p of NAMES) for (let d = 0; d < 50; d++) for (const style of [0, 1]) {
    let r = newRun({ p, style, seed: 's' + d });
    for (let n = 1; n < 5; n++) { r = { ...r, floor: n, state: 'choose' }; const o = offers(r); assert.equal(new Set(o).size, 3); for (const k of o) { assert.ok(!r.boons.includes(k)); assert.ok(boonsFor(p).includes(k)); } if (n === 2) assert.ok(BOONS[o[0]].only === p || r.boons.some(k => BOONS[k].only)); r = choose(r, o[0]); }
  }
});
/** Play a run with simple scripted keys, the way the page does. */
function play(p, day, style = 0) {
  let r = newRun({ p, style, day }), x = 99;
  while (r.state === 'fight' || r.state === 'choose') {
    if (r.state === 'choose') { r = choose(r, offers(r)[0]); continue; }
    const sim = new Sim(fightOf(r)), log = [];
    while (!sim.result) { x = (x * 1103515245 + 12345) >>> 0; const [a, b] = sim.fighters, d = Math.abs(a.x - b.x); const k = x >>> 16, byte = d > 1.6 ? encode(b.x < a.x, b.x > a.x, false) : k % 9 === 0 ? [J, O, G, Z, N][k % 5] : 0; log.push(byte); sim.step(byte, 0); }
    r = finishFight(r, sim, Uint8Array.from(log));
  }
  return r;
}
test('health carries over with a short rest, and the server replays the exact same score', () => {
  let deep = 0;
  for (let i = 0; i < 9; i++) {
    const day = '2027-01-0' + (i + 1), r = play(NAMES[i % 3], day, i % 2), v = verifyRun({ day, p: r.p, style: r.style, picks: r.picks, logs: r.logs });
    assert.equal(v.score, r.score); assert.equal(v.floor, r.floor); assert.equal(v.state, r.state); deep = Math.max(deep, r.floor);
    if (r.last.won) assert.ok(r.last.rest <= REST);
  }
  assert.ok(deep >= 1);
});
test('a run that did not happen is refused', () => {
  const day = '2027-01-01', r = play('VIPER', day), ok = { day, p: r.p, style: 0, picks: r.picks, logs: r.logs };
  assert.throws(() => verifyRun({ ...ok, logs: [r.logs[0].slice(0, -20)] })); assert.throws(() => verifyRun({ ...ok, logs: [Uint8Array.from([...r.logs[0], 0])] }));
  assert.throws(() => verifyRun({ ...ok, logs: [Uint8Array.from(r.logs[0], () => 200)] })); assert.throws(() => verifyRun({ ...ok, p: 'NOBODY' }));
  if (r.logs.length > 1) assert.throws(() => verifyRun({ ...ok, picks: ['nothing'] }));
});
