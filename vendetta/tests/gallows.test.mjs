// Gallows' chain throw (js/sim/core.js HOOK): who it catches, how it is stopped, and that it stays deterministic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, HOOK } from '../js/sim/core.js';
import { encode, PRESS } from '../js/sim/input.js';
import { FIGHTERS } from '../js/fighters.js';
const NAMES = ['VIPER', 'HAVOC', 'SIREN'];
import fs from 'node:fs';
import { foes, offers, newRun, FREE, ARENAS } from '../js/descent.js';
import { trail, scene, LINES, HOME } from '../js/story.js';

const fight = (gap, foe = 'VIPER') => { const s = new Sim({ p1: 'GALLOWS', p2: foe, seed: 5, ai: false }); while (!s.fighting) s.step(); s.fighters[0].x = -gap / 2; s.fighters[1].x = gap / 2; return s; };
/** Throw at once; the other side presses `b(tick, sim)`. Runs `n` ticks and notes the states seen. */
const run = (s, b = () => 0, n = 120) => { const seen = [new Set(), new Set()]; for (let i = 0; i < n; i++) { s.step(i ? 0 : encode(0, 0, 0, PRESS.q), b(i, s)); s.fighters.forEach((f, k) => seen[k].add(f.state)); } return seen; };
const LOW = encode(1, 1, 1), HIGH = encode(0, 0, 1);

test('it catches a standing fighter, drags them in and leaves them open', () => {
  for (const foe of ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS']) {
    const s = fight(4, foe); let open = 0, near = 0; const seen = run(s, () => { if (s.fighters[1].state === 'stun') { open++; near = Math.abs(s.fighters[1].x - s.fighters[0].x); assert.ok(s.fighters[0].canAct()); } return 0; });
    assert.ok(seen[1].has('hooked'), foe); assert.ok(open / 60 > HOOK.open - .05 && open / 60 < HOOK.open + .05); assert.ok(near > .8 && near < 1.15);
    const lost = 100 - s.fighters[1].hp; assert.ok(lost > 0 && lost <= FIGHTERS.GALLOWS.powers.q.dmg);
  }
});
test('a standing guard does not stop it, a crouching one does', () => {
  let s = fight(3.5); assert.ok(run(s, () => HIGH)[1].has('hooked'));
  s = fight(3.5); const x = s.fighters[1].x, seen = run(s, () => LOW); assert.ok(!seen[1].has('hooked')); assert.ok(Math.abs(s.fighters[1].x - x) < .1);
});
test('a roll goes through it', () => {
  const s = fight(3); let rolled = 0; const seen = run(s, () => { const h = s.fighters[0].hook; if (!rolled && h && h.phase === 'fly') { rolled = 1; return encode(1, 0, 0, PRESS.dash); } return 0; }, 60);
  assert.ok(rolled && seen[1].has('dash') && !seen[1].has('hooked')); assert.equal(s.fighters[1].hp, 100);
});
test('out of reach it misses, and he is open while he reels it in', () => {
  const s = fight(6.5); let busy = 0; const seen = run(s, () => { if (s.fighters[0].state === 'hook') busy++; return 0; }, 160);
  assert.ok(!seen[1].has('hooked')); const fly = (HOOK.range - .5) / HOOK.speed; assert.ok(Math.abs(busy / 60 - (HOOK.wind + fly + HOOK.back)) < .08);
});
test('hitting him during the wind-up stops it', () => {
  const s = fight(1.1, 'HAVOC'); const seen = run(s, i => i === 2 ? encode(0, 0, 0, PRESS.light) : 0); assert.ok(seen[0].has('hit') && !seen[1].has('hooked')); assert.equal(s.fighters[1].hp, 100);
});
test('rewinding to any moment of the throw gives the same fight', () => {
  const s = fight(4), log = []; const step = i => s.step(i ? 0 : encode(0, 0, 0, PRESS.q), i % 9 === 0 ? encode(1, 0, 0) : 0);
  const snaps = []; for (let i = 0; i < 120; i++) { snaps.push(s.snapshot()); step(i); log.push(s.digest()); }
  for (let from = 0; from < 120; from += 7) { s.restore(snaps[from]); for (let i = from; i < 120; i++) { step(i); assert.equal(s.digest(), log[i]); } }
});
test('whole AI fights with him finish, both ways round', () => {
  for (let k = 1; k <= 6; k++) for (const [a, b] of [['GALLOWS', NAMES[k % 3]], [NAMES[k % 3], 'GALLOWS']]) { const s = new Sim({ p1: a, p2: b, seed: k, ai: true, aiP1: 'hard', level: 'hard' }); for (let i = 0; i < 40000 && !s.result; i++) s.step(); assert.ok(s.result, a + b); }
});
test('he can be picked in every mode, duels included', () => {
  const link = fs.readFileSync(new URL('../js/link.js', import.meta.url), 'utf8'); assert.match(link, /FIGHTERS = \[[^\]]*'GALLOWS'/);
});

test('The Descent: he waits below from 26 December on; earlier days and runs already begun keep their foes', () => {
  const met = s => foes(s).some(f => f.p === 'GALLOWS'), many = [...Array(60)].map((_, i) => i);
  assert.ok(!met('daily-2026-12-25')); assert.ok(many.every(i => !met('a1b2c3' + i))); assert.ok(many.some(i => met(FREE + i)));
  assert.ok(many.some(i => met('daily-' + new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10))));
  assert.ok(offers(newRun({ p: 'GALLOWS', seed: FREE + '1' }), 2).includes('tow'));
});

test('his own stage: Black Harbour, at home in fights, story and The Descent', () => {
  const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), size = f => fs.statSync(new URL('../' + f, import.meta.url)).size;
  assert.equal(HOME.GALLOWS, 'blackharbour'); assert.match(read('js/fight.js'), /GALLOWS: 'blackharbour'/); assert.ok(ARENAS.includes('blackharbour'));
  const [, glb, n, bg] = read('js/arena.js').match(/blackharbour: \{\s*glb: '([^']+)', size: (\d+), bg: '([^']+)'/);
  assert.equal(size(glb), +n); assert.ok(size(bg) > 50000);
});

test('LOADED CHAIN: his chain throw hits three times as hard and is ready sooner', () => {
  const go = boons => { const s = new Sim({ p1: 'GALLOWS', p2: 'VIPER', seed: 5, ai: false, sides: [{ boons }, {}] }); while (!s.fighting) s.step(); s.fighters[0].x = -1.5; s.fighters[1].x = 1.5; run(s); return s.fighters; };
  const [a, x] = go([]), [b, y] = go(['tow']); assert.ok(Math.abs((100 - y.hp) - 3 * (100 - x.hp)) < .01); assert.ok(b.cd.q < a.cd.q - 2);
});

test('his story: two rivals and his shadow, and every line has its recording and lips', () => {
  const lips = JSON.parse(fs.readFileSync(new URL('../sound/lips.json', import.meta.url)));
  assert.deepEqual(trail('GALLOWS').map(t => t.opp), ['HAVOC', 'SIREN', 'GALLOWS']);
  for (const p of ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS']) for (const n of ['fight1', 'fight2', 'fight3', 'retry', 'end']) for (const { line } of scene(n, p).shots) if (line) {
    assert.ok(LINES[line], line); assert.ok(fs.existsSync(new URL(`../sound/story/${line}.mp3`, import.meta.url)), line); assert.ok(lips[`story/${line}.mp3`], line);
  }
});

test('the picture and the rules agree: each of his poses has a key at every strike', async () => {
  const { STRIKES } = await import('../js/signature.js'), M = FIGHTERS.GALLOWS.moves;
  for (const k in STRIKES.GALLOWS) for (const h of M[k].hits) assert.ok(STRIKES.GALLOWS[k].some(p => Math.abs(p.t - h) < 1e-9), k + h);
});
const move = (gap, byte, b = () => 0, n = 90) => { const s = fight(gap), got = []; s.on((e, d) => { if (d.att === 0) got.push(e); }); for (let i = 0; i < n; i++) s.step(i ? 0 : byte, b(i)); return { s, got }; };
const DOWN = encode(1, 1, 0), SIG1 = DOWN | (PRESS.combo << 3), SIG2 = DOWN | (PRESS.thrust << 3), GRAB = encode(0, 0, 1, PRESS.light);
test('every one of his attacks lands from where it should', () => {
  for (const [k, gap] of [['light', 1.6], ['combo', 1.6], ['thrust', 1.7], ['kick', 1.2], ['heavy', 1.8]]) assert.ok(move(gap, PRESS[k] << 3).got.includes('hit'), k);
  assert.equal(move(1.6, PRESS.combo << 3).got.filter(e => e === 'hit').length, 2);
});
test('WIDE BERTH hits twice at long range and knocks down; DROP ANCHOR beats a crouching guard only', () => {
  const a = move(2.1, SIG1); assert.equal(a.got.filter(e => e === 'hit').length, 2); assert.ok(['down', 'getup'].includes(a.s.fighters[1].state));
  assert.ok(move(2.2, SIG2, () => LOW).got.includes('hit')); assert.ok(move(2.2, SIG2, () => HIGH).got.includes('block'));
  assert.ok(move(3.4, SIG2).got.includes('whiff'));
});
test('his throw goes through any guard', () => { for (const g of [LOW, HIGH]) { const r = move(1, GRAB, () => g); assert.ok(r.got.includes('grab')); assert.ok(r.s.fighters[1].hp < 91); } });

test('his finishers, outfits and end screens are all there, to be earned like the rest', async () => {
  const { readFileSync, existsSync } = await import('node:fs'), at = f => new URL('../' + f, import.meta.url), read = f => readFileSync(at(f), 'utf8');
  const w = globalThis.window, ls = globalThis.localStorage; globalThis.window = {}; globalThis.localStorage = { getItem: () => null, setItem() {} };
  (0, eval)(read('js/profile.js')); const V = globalThis.window.VDProfile; globalThis.window = w; globalThis.localStorage = ls;
  assert.equal(new Set(V.SEALS.GALLOWS).size, 3); assert.equal(V.OUTFITS.GALLOWS.length, 4); assert.equal(V.UNLOCKS.filter(u => u[2] === 'GALLOWS').length, 5);
  assert.equal(read('js/outfit.js').match(/GALLOWS: \[null.*/)[0].match(/cloth:/g).length, 3);
  for (const n of [1, 2]) assert.ok(read('js/seals.js').includes(`name === 'GALLOWS' && n === ${n}`));
  for (const f of ['Portrait', 'Victory', 'Hero', 'Face']) assert.ok(existsSync(at(f + '_Gallows.png')), f);
  for (const f of ['Versus_Screen.html', 'Defeat_Screen.html']) assert.match(read(f), /GALLOWS:/);
});

test('he has every voice line the others have, listed and lip-synced', () => {
  const R = new URL('../', import.meta.url), list = JSON.parse(fs.readFileSync(new URL('sound/manifest.json', R))), lips = JSON.parse(fs.readFileSync(new URL('sound/lips.json', R)));
  for (const f of list.filter(f => /^viper_(attack|heavy|hurt_1|hurt_2|ko|win|lose|final|taunt|versus)\.mp3$/.test(f))) {
    const g = f.replace('viper', 'gallows');
    assert.ok(list.includes(g) && fs.existsSync(new URL('sound/' + g, R)), g); assert.ok(lips[g] && lips[g].open.length > 3, 'lips ' + g);
  }
});

test('his model has a mouth, and its listed size is right', () => {
  const b = fs.readFileSync(new URL('../Gallows_animated.glb', import.meta.url)), names = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).nodes.map(n => n.name);
  for (const n of ['Jaw', 'LipTop', 'LipLow', 'MouthL', 'MouthR']) assert.ok(names.includes('mixamorig:' + n), n);
  assert.ok(names.includes('GallowsMouth')); assert.equal(b.length, FIGHTERS.GALLOWS.size);
});

test('TURNKEY: a blocked blow cannot break his guard, and a throw under 30 health ends it', () => {
  const st = FIGHTERS.GALLOWS.style2; assert.notEqual(st.name, FIGHTERS.GALLOWS.style1.name);
  const sim = new Sim({ p1: 'GALLOWS', p2: 'VIPER', seed: 3, sides: [{ style: 1 }, {}] }), [g] = sim.fighters;
  assert.ok(g.has.stone && g.has.execute);
  const plain = new Sim({ p1: 'GALLOWS', p2: 'VIPER', seed: 3 }).fighters[0]; assert.ok(!plain.has.stone && !plain.has.execute, 'the first style, the only one for duels, has neither');
});

