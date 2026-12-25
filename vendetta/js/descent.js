// The Descent: five one-round fights down into the Ledger's vault. Health carries over, and after each win
// you take one of three powers (js/sim/boons.js). The Daily Descent is the same run for everyone that day.
// Rules only, no page code: Descent.html and js/fight.js play a run, and api/daily.js replays one from its
// input logs to check a score, so nothing here may use Math.random or the clock.
import { FIGHTERS } from './fighters.js';
import { BOONS, boonsFor } from './sim/boons.js';
import { makeRng } from './sim/rng.js';
import { Sim } from './sim/core.js';

export const NAMES = ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS'], ARENAS = ['sandtemple', 'stormforge', 'tidetemple', 'blackharbour'];
export const REST = 30, CLEAR_BONUS = 2000;
export const FLOORS = [
  { name: 'THE GATE', level: 'first', boons: 0, hp: 80 },
  { name: 'THE STAIR', level: 'easy', boons: 0, hp: 85 },
  { name: 'THE HALL OF NAMES', level: 'easy', boons: 1, hp: 100 },
  { name: 'THE BLACK LEDGER', level: 'normal', boons: 1, hp: 95 },
  { name: 'THE VAULT', level: 'hard', boons: 1, hp: 115, boss: true },
];

/** A number from any text, for seeding (FNV-1a). */
export function seedOf(text) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h; }
const rng = (...parts) => makeRng(seedOf(parts.join(':')));
const draw = (R, list) => list.splice(Math.floor(R() * list.length), 1)[0];
/** Days are UTC, so the daily changes at the same moment for everyone. */
export const dayOf = date => date.toISOString().slice(0, 10);
export const dailySeed = day => 'daily-' + day;

/** Who can be met. GALLOWS came down on 26 December 2026; runs begun before that keep the foes they had. */
export const FREE = '4-';   // free runs since then have seeds that start with this
const roster = seed => seed.startsWith(FREE) || (seed.startsWith('daily-') && seed >= 'daily-2026-12-26') ? NAMES : NAMES.slice(0, 3);

/** Who waits on each floor: never the same fighter or the same place twice in a row. */
export function foes(seed) {
  const R = rng(seed, 'foes'); let lastP = '', lastA = '';
  return FLOORS.map(f => {
    const p = draw(R, roster(seed).filter(n => n !== lastP)), arena = draw(R, ARENAS.filter(a => a !== lastA)); lastP = p; lastA = arena;
    const pool = boonsFor(p).filter(k => BOONS[k].foe), boons = []; for (let i = 0; i < f.boons; i++) boons.push(draw(R, pool));
    return { ...f, p, arena, boons, style: R() < .4 ? 1 : 0 };
  });
}

/** Three powers to choose from after clearing floor n. One made for this fighter always turns up after the second fight. */
export function offers(run, n = run.floor) {
  const R = rng(run.seed, 'offer', n, run.p), built = run.style ? FIGHTERS[run.p].style2.boons : [];
  const pool = boonsFor(run.p).filter(k => !run.boons.includes(k) && !built.includes(k)), own = pool.find(k => BOONS[k].only), out = [];
  if (n === 2 && own) { out.push(own); pool.splice(pool.indexOf(own), 1); }
  while (out.length < 3) out.push(draw(R, pool));
  return out;
}

export function newRun({ p, style = 0, seed, day = null }) {
  return { v: 1, p, style: style ? 1 : 0, day, seed: day ? dailySeed(day) : seed, floor: 0, hp: 100, boons: [], picks: [], logs: [], score: 0, time: 0, hits: 0, state: 'fight', last: null };
}

/** The fight on the run's current floor, as Sim options. */
export function fightOf(run) {
  const foe = foes(run.seed)[run.floor];
  return { p1: run.p, p2: foe.p, seed: seedOf(run.seed + ':fight:' + run.floor), ai: true, level: foe.level, timed: true, need: 1,
    sides: [{ style: run.style, boons: run.boons, hp: run.hp, maxHp: 100 }, { style: foe.style, boons: foe.boons, hp: foe.hp, maxHp: foe.hp }] };
}

/** Fold a finished fight into the run. sim = the finished simulation, log = this player's input bytes. */
export function finishFight(run, sim, log = null) {
  const r = sim.result, me = sim.fighters[0], foe = foes(run.seed)[run.floor], won = r.p1Won;
  const pts = won ? { win: 500 * (run.floor + 1), health: Math.round(me.hp) * 10, speed: Math.max(0, 90 - r.time) * 10, clear: foe.boss ? CLEAR_BONUS : 0 }
    : { win: 0, health: 0, speed: 0, clear: 0, fought: Math.round(Math.min(foe.hp, r.dmg[0]) * 2) };
  const sum = Object.values(pts).reduce((a, b) => a + b, 0), hp = won ? Math.min(100, me.hp + REST) : 0;
  const out = { ...run, score: run.score + sum, time: run.time + r.time, hits: run.hits + r.stats.hits, hp, floor: won ? run.floor + 1 : run.floor,
    logs: log ? [...run.logs, log] : run.logs, last: { won, pts, sum, rest: won ? Math.round(hp - me.hp) : 0, foe: foe.p } };
  out.state = !won ? 'lost' : foe.boss ? 'cleared' : 'choose';
  return out;
}

export function choose(run, id) {
  if (run.state !== 'choose' || !offers(run).includes(id)) throw new Error('not on offer');
  return { ...run, boons: [...run.boons, id], picks: [...run.picks, id], state: 'fight' };
}

/** Replay a whole daily run from what the player sent. Throws if it could not have happened. */
export function verifyRun({ day, p, style, picks, logs }) {
  if (!NAMES.includes(p) || !Array.isArray(picks) || !Array.isArray(logs) || !logs.length || logs.length > FLOORS.length) throw new Error('bad run');
  let run = newRun({ p, style, day });
  logs.forEach((log, i) => {
    if (run.state === 'choose') run = choose(run, picks[i - 1]);
    if (run.state !== 'fight') throw new Error('fights after the end');
    if (log.length > 60 * 60 * 10) throw new Error('fight too long');
    const sim = new Sim(fightOf(run)); let t = 0;
    while (t < log.length && !sim.result) { if (log[t] >= 128 || (log[t] >> 3) > 9) throw new Error('bad input'); sim.step(log[t++], 0); }
    if (!sim.result || t !== log.length) throw new Error('unfinished fight');
    run = finishFight(run, sim);
  });
  return run;
}
