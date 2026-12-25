// VENDETTA deterministic fight simulation.
// The whole fight (movement, attacks, hit detection, powers, AI, rounds) lives here, with no
// three.js, DOM, clock or Math.random. Same inputs + same seed => the same fight, tick for tick,
// in any browser and in Node. The browser renders it (js/fight.js); in a duel both
// browsers run it from the same presses (js/duel.js), and api/daily.js replays it to check a score.
//
// Rules for anything added here: only + - * / Math.min/max/abs/sign/floor/round/sqrt, the seeded
// rng(), and the fixed TICK. No Math.exp/sin/pow (engines may round them differently), no Date,
// no performance.now, no reading the URL.
import { FIGHTERS } from '../fighters.js';
import { CLIPS } from './clips.js';
import { makeRng, seedBytes } from './rng.js';
import { decode, PRESS } from './input.js';

export const HZ = 60, TICK = 1 / 60;
export const ROUND_TIME = 90, WINS_NEEDED = 2, MAX_ROUNDS = 6;   // after round 6 the match ends however the rounds went (no endless draws or double KOs)   // every mode is timed (audit fix 3: no endless rounds)
const EASE_WALK = 0.3516556589984903;   // 1 - exp(-TICK * 26), fixed so every engine agrees
const EASE_SLIDE = 0.28346868942621073;  // 1 - exp(-TICK * 20)
const MIN_GAP = .75, BODY = .22, STRIKE = 2.1, RECOVER = 1.6;
const HURT_R = .34, COMBO_WINDOW = .7, DMG_SCALE = 1.0, LB_HP = 30, LB_DMG = 20;
const BUFFER = .2;
// Audit fixes (Dec 21). Startup = seconds from the press to the first strike. The clip starts part-way
// through its wind-up so the strike lands this fast (fix 2). GUARD = blocked damage before the guard
// breaks (fix 3). DASH_* = roll invulnerability and cooldown (fix 3). REACT_FLOOR = the shortest
// warning the AI needs before it can block a strike it sees coming (fix 2).
const STARTUP = { light: .15, kick: .2, combo: .2, thrust: .27, heavy: .37, sweep: .27, overhead: .42 };
export const GUARD = 45; const GUARD_REGEN = 15, GUARD_STUN = .9, DASH_INVULN = .3, DASH_CD = 1, REACT_FLOOR = .15;
// Knockdown: heavy blows, sweeps, throws and big powers put the target on the floor, untouchable until
// back on their feet. BLOCKSTUN = how long a blocked blow holds the guard up.
export const DOWN = .75, GETUP = .55; const BLOCKSTUN = .09, BLOCKSTUN_HEAVY = .04;   // jabs are safe on block, heavies and sweeps are not
// Throw: beats every block (and Siren's shield), loses to any strike. Both throwing at once cancel out.
export const THROW = { startup: .13, range: 1.15, grab: .5, miss: .6, dmg: 11, tech: .22 };
// Gallows' anchor on its chain: thrown low along the floor. A guard only stops it crouching; a roll goes through
// it. Caught, they are dragged in and stay open for `open` seconds; missed or blocked, he is the one left open.
export const HOOK = { wind: .4, speed: 13, range: 5.2, tug: .1, drag: .42, to: 1, open: .5, back: .5 };
// A strike that connects can be cancelled into a stronger one only, so every string ends (and can be answered).
const RANK = { light: 1, kick: 2, thrust: 2, combo: 3, sweep: 4, overhead: 4, heavy: 4, sig1: 4, sig2: 4 };
const NO_GRAB = .45;   // just back on their feet: can't be thrown straight away again
const BLIND_TIME = 2, BLIND_MISS = .4;   // fix 4 (was 3.5 s and 75%)
const BOUND_L = -13, BOUND_R = 13, SPAWN = 1.3;
const clampX = (x, m = .5) => Math.min(BOUND_R - m, Math.max(BOUND_L + m, x));
const ATTACKS = ['light', 'combo', 'thrust', 'kick', 'heavy'];

/** Fighter definitions merged with the measured strike table (js/sim/clips.js). */
function defOf(name, style = 0) {
  const d = FIGHTERS[name], c = CLIPS[name], moves = {}, st = style ? d.style2 : null;
  for (const [k, mv] of Object.entries(d.moves)) {
    const m = mv.hits ? mv : c[k], h0 = m.hits[0];
    // skip the slow part of the wind-up: before the strike window the clip runs at mv.speed, inside it at STRIKE
    const skip = Math.max(0, h0 - .12 - mv.speed * (mv.su || STARTUP[k] * (mv.ext >= 1 && d.startupScale || 1)) + .12 / STRIKE);   // reach costs speed: Siren's spear moves are slower
    moves[k] = { ...mv, ...(st ? { dmg: mv.dmg * st.dmg } : {}), key: k, hits: m.hits, reach: m.reach, at: mv.y ? m.at.map(p => [p[0], mv.y]) : m.at, dur: m.dur, skip };   // reach as measured by tools/calibrate.mjs
  }
  if (!st) return { ...d, moves };
  const powers = {}; for (const k of ['q', 'e']) powers[k] = { ...d.powers[k], cd: d.powers[k].cd * (st.cd[k] || 1) };
  return { ...d, moves, powers, walk: d.walk * st.walk };
}

export class SimFighter {
  constructor(name, side, sim, { style = 0, boons = [], hp = 100, maxHp = 100 } = {}) {
    this.def = defOf(name, style); this.side = side; this.sim = sim;
    this.has = {}; for (const k of [...(style ? this.def.style2.boons : []), ...boons]) this.has[k] = true;   // free fights only (js/sim/boons.js)
    this.maxHp = maxHp; this.startHp = hp; this.venomT = 0; this.risen = false; this.tide = false;
    this.hp = hp; this.state = 'idle'; this.t = 0; this.seq = 0;
    this.ctrl = {}; this.cd = { q: 0, e: 0 };
    this.blindT = 0; this.shieldHp = 0; this.shieldT = 0; this.invulnT = 0;
    this.combo = 0; this.stats = { hits: 0, bestCombo: 0, powers: 0, dmgTaken: 0, presses: 0 };
    this.vx = 0; this.slide = 0; this.x = 0;
    this.faceDir = side === 1 ? 1 : -1;
    this.anim = { t: 0, scale: 1 };   // attack clip time, advanced exactly like the mixer did
    this.freeT = 0; this.lbUsed = false; this.consumed = false; this.guard = GUARD; this.dashCd = 0;
    this.low = false; this.blockT = 0; this.grab = null; this.noGrabT = 0;
  }
  get facing() { return this.faceDir; }
  face(o) { this.faceDir = o.x >= this.x ? 1 : -1; }
  canAct() { return this.state === 'idle' || this.state === 'walk' || this.state === 'back' || this.state === 'crouch' || (this.state === 'block' && this.blockT <= 0); }
  setState(s) { this.state = s; this.t = 0; this.seq++; }
  get blocking() { return this.state === 'block'; }
  get invulnerable() { return this.invulnT > 0 || this.state === 'ko' || this.floored || this.state === 'thrown'; }
  /** Off the ground in a leaping move: lows and throws pass underneath. */
  get airborne() { const a = this.attack, w = a && a.mv.air; return !!w && this.anim.t >= w[0] && this.anim.t <= w[1]; }
  get floored() { return this.state === 'down' || this.state === 'getup'; }

  reset(x) {
    this.vx = 0; this.slide = 0; this.faceDir = this.side === 1 ? 1 : -1;
    this.hp = this.startHp; this.venomT = 0; this.risen = false; this.tide = false; this.x = x; this.cd.q = this.cd.e = 0; this.blindT = this.shieldT = this.shieldHp = this.invulnT = 0;
    this.combo = 0; this.attack = null; this.ctrl = {}; this.guard = GUARD; this.dashCd = 0; this.roundDmg = 0; this.roundHits = 0; this.low = false; this.blockT = 0; this.grab = null; this.noGrabT = 0; this.setState('idle');
  }

  startAttack(key) {
    if (key === 'throw') {
      this.grab = { hold: false, tried: false }; this.setState('throw');
      this.sim.emit('attack', { i: this.side - 1, key, heavy: false, foot: false }); return true;
    }
    const mv = this.def.moves[key]; if (!mv) return false;
    this.attack = { key, mv, next: 0, lunge: mv.lunge + .35, back: mv.ext > .5 ? .45 : .2, connected: false };
    this.setState('attack'); this.anim.t = mv.skip; this.anim.scale = mv.speed;
    this.sim.emit('attack', { i: this.side - 1, key, heavy: !!mv.heavy, foot: mv.bone === 'RightFoot' });
    return true;
  }

  startDash(dir) {
    this.dash = { dir, x0: this.x, t: 0, dur: .75 }; this.dashCd = this.has.ghost ? .1 : DASH_CD;
    this.faceDir = dir > 0 ? 1 : -1; this.invulnT = this.has.ghost ? .75 : DASH_INVULN; this.setState('dash');
    if (this.has.thunder) this.sim.thunderStep(this);
  }

  /** The chain throw: wind -> fly -> drag (caught) or back (missed, blocked). `d` is how far out the anchor is. */
  startHook(dir) { this.attack = null; this.hook = { phase: 'wind', t: 0, d: 0, past: false, x0: 0 }; this.faceDir = dir; this.setState('hook'); }
  hookTo(phase) { this.hook.phase = phase; this.hook.t = 0; }

  cast(clip, speed, dur) { this.setState('cast'); this.castDur = dur; this.castClip = clip; this.castSpeed = speed; }
  toIdle() { this.attack = null; this.grab = null; this.setState('idle'); }

  update(dt, opp, frozen) {
    const D = this.def, C = this.ctrl, events = [];
    this.t += dt;
    for (const k of ['q', 'e']) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.blindT = Math.max(0, this.blindT - dt); this.invulnT = Math.max(0, this.invulnT - dt); this.dashCd = Math.max(0, this.dashCd - dt); this.noGrabT = Math.max(0, this.noGrabT - dt);
    if (this.state !== 'block') this.guard = Math.min(GUARD, this.guard + GUARD_REGEN * dt);   // also refills during a guard-break stun, from 0
    if (this.shieldT > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shieldHp = 0; }
    if (frozen) return events;

    const toOpp = Math.sign(opp.x - this.x) || (this.side === 1 ? 1 : -1);
    if (!['attack', 'dash', 'cast', 'throw', 'thrown', 'down', 'getup', 'hook', 'hooked'].includes(this.state)) this.face(opp);
    this.low = !!C.down && (this.state === 'block' || this.canAct());

    switch (this.state) {
      case 'idle': case 'walk': case 'back': case 'crouch': case 'block': {
        if (this.blockT > 0) { this.blockT -= dt; break; }   // still absorbing a blocked blow
        if (C.attack === 'throw' && this.startAttack('throw')) { this.consumed = true; break; }
        if (C.block) { if (this.state !== 'block') this.setState('block'); break; }
        if (C.dash && this.dashCd <= 0) { this.consumed = true; this.startDash(C.right ? 1 : C.left ? -1 : toOpp); break; }
        if (C.attack && this.startAttack(C.attack)) { this.consumed = true; break; }
        if (C.down) { if (this.state !== 'crouch') this.setState('crouch'); break; }
        const dir = (C.right ? 1 : 0) - (C.left ? 1 : 0), fwd = dir === toOpp;
        const target = dir * D.walk * (fwd || D.range ? 1 : .8);
        this.vx += (target - this.vx) * EASE_WALK;
        this.x += this.vx * dt;
        if (dir) { const s = fwd ? 'walk' : 'back'; if (this.state !== s) this.setState(s); }
        else if (this.state !== 'idle') this.setState('idle');
        break;
      }
      case 'attack': {
        const a = this.attack, mv = a.mv, tt = this.anim.t;
        const last = mv.hits[mv.hits.length - 1];
        const inStrike = mv.hits.some(h => tt > h - .12 && tt < h + .05);
        this.anim.scale = mv.speed * (inStrike ? STRIKE : tt > last ? RECOVER : a.next > 0 ? mv.gap || 1 : 1);
        if (a.next < mv.hits.length && tt < mv.hits[a.next] && !opp.invulnerable) {
          const ideal = mv.reach - BODY, gap = Math.abs(opp.x - this.x) - ideal;
          if (gap > .05 && a.lunge > 0) { const s = Math.min(gap, a.lunge, 10 * dt); this.x += toOpp * s; a.lunge -= s; }
          else if (gap < -.25 && a.back > 0) { const s = Math.min(-gap - .15, a.back, 9 * dt); this.x = clampX(this.x - toOpp * s); a.back -= s; }
        }
        while (a.next < mv.hits.length && tt >= mv.hits[a.next]) {
          const [fx, fy] = mv.at[a.next]; a.next++;
          a.lunge = Math.max(a.lunge, .45); a.back = Math.max(a.back, mv.ext > .5 ? .25 : 0);
          const bx = this.x + this.facing * fx;
          events.push({ mv, more: a.next < mv.hits.length ? this.gapTime(mv, a.next) : 0, base: bx, point: bx + this.facing * mv.ext, y: fy });
        }
        if (a.connected && a.next >= mv.hits.length && tt > last + .1) {
          if (C.dash && this.dashCd <= 0 && RANK[a.key] < 4) { this.consumed = true; this.startDash(C.right ? 1 : C.left ? -1 : toOpp); break; }
          if (C.attack && RANK[C.attack] > RANK[a.key] && this.startAttack(C.attack)) { this.consumed = true; break; }
        }
        if (tt >= mv.dur * mv.end) this.toIdle();
        break;
      }
      case 'dash': {
        const d = this.dash; d.t += dt;
        const k = Math.min(1, d.t / d.dur);
        this.x = d.x0 + d.dir * 2.6 * (1 - (1 - k) * (1 - k));
        if (k >= 1) this.toIdle();
        break;
      }
      case 'cast': if (this.t >= this.castDur) this.toIdle(); break;
      case 'hit': case 'stun': if (this.t >= this.stunDur) this.toIdle(); break;
      case 'down': if (this.t >= DOWN) this.setState('getup'); break;
      case 'getup': if (this.t >= GETUP) { this.toIdle(); this.invulnT = .05; this.noGrabT = NO_GRAB; } break;
      case 'throw': {
        const g = this.grab, gap = Math.abs(opp.x - this.x);
        if (!g.hold && this.t < THROW.startup && gap > .8) this.x += toOpp * Math.min(gap - .8, 2.2 * dt);   // a short step in
        if (!g.tried && this.t >= THROW.startup) {
          g.tried = true;
          const free = !opp.invulnerable && !opp.airborne && opp.state !== 'hit' && opp.state !== 'dash' && opp.blockT <= 0 && opp.noGrabT <= 0;
          if (gap <= THROW.range && free) {
            if (opp.state === 'throw' && opp.t <= THROW.startup + THROW.tech && !opp.grab.hold) {   // both reached: they break apart
              for (const f of [this, opp]) { f.grab = null; f.setState('hit'); f.stunDur = .3; f.hitHeavy = false; }
              this.slide -= toOpp * .7; opp.slide += toOpp * .7;
              this.sim.emit('tech', { x: (this.x + opp.x) / 2, y: 1.3 }); break;
            }
            g.hold = true; g.slip = !!D.slips && Math.abs(this.x + this.faceDir * 1.6) < BOUND_R - .5; opp.attack = null; opp.setState('thrown'); this.sim.emit('grab', { att: this.side - 1, def: opp.side - 1 });
          }
        }
        if (g.hold && opp.state === 'thrown') {
          const want = this.x + this.faceDir * .8; opp.x += (want - opp.x) * EASE_SLIDE; opp.faceDir = -this.faceDir;
          if (this.t >= THROW.startup + THROW.grab) { g.hold = false; g.done = true;
            if (g.slip) { opp.x = this.x + this.faceDir * .8; this.x += this.faceDir * 1.6; this.faceDir = -this.faceDir; }   // Viper lets go from behind
            this.sim.throwLands(this, opp);
          }
        }
        if (this.t >= (g.done ? THROW.startup + THROW.grab + .3 : g.hold ? 9 : THROW.startup + THROW.miss)) this.toIdle();
        break;
      }
      case 'thrown': if (opp.state !== 'throw' || this.t > 1) this.toIdle(); break;
      case 'hook': {
        const h = this.hook, dir = this.faceDir; h.t += dt;
        if (h.phase === 'wind') { if (h.t >= HOOK.wind) { this.hookTo('fly'); h.d = .5; this.sim.emit('fx', { fx: 'hookOut', i: this.side - 1, x: this.x, dir }); } }
        else if (h.phase === 'fly') {
          h.d += HOOK.speed * dt; const gap = (opp.x - this.x) * dir;
          if (!h.past && gap > 0 && h.d >= gap - .25) {
            if (opp.invulnerable || opp.airborne || opp.state === 'dash') h.past = true;
            else if (this.sim.applyHit(this, opp, D.powers.q.dmg * (this.has.tow ? 3 : 1), { low: true, stun: .5, push: 0, at: [opp.x, .25] }) === 'hit') {
              this.hookTo('drag'); if (this.has.tow) this.cd.q *= .5; h.x0 = opp.x; opp.setState('hooked'); opp.slide = 0; opp.faceDir = -dir;
              this.sim.emit('fx', { fx: 'hookHit', i: this.side - 1, x: opp.x, dir });
            } else this.hookTo('back');
          }
          if (h.phase === 'fly' && h.d >= HOOK.range) { this.hookTo('back'); this.sim.emit('whiff', { att: this.side - 1, key: 'hook' }); }
        } else if (h.phase === 'drag') {
          if (opp.state !== 'hooked') { this.toIdle(); break; }
          const k = Math.min(1, Math.max(0, (h.t - HOOK.tug) / HOOK.drag)), to = this.x + dir * HOOK.to;
          if ((h.x0 - to) * dir > 0) opp.x = h.x0 + (to - h.x0) * k * k * (3 - 2 * k);
          h.d = Math.abs(opp.x - this.x);
          if (k >= 1) { opp.stunFor(HOOK.open); opp.snag = opp.seq; this.toIdle(); }
        } else { h.d = Math.max(0, h.d - 16 * dt); if (h.t >= HOOK.back) this.toIdle(); }
        break;
      }
      case 'hooked': if (opp.state !== 'hook' || this.t > 1.5) this.toIdle(); break;
    }

    if (this.state !== 'idle' && this.state !== 'walk' && this.state !== 'back') this.vx = 0;
    if (this.slide) { const s = this.slide * EASE_SLIDE; this.x += s; this.slide -= s; if (Math.abs(this.slide) < .002) this.slide = 0; }
    if (this.state !== 'dash' && opp.state !== 'dash' && Math.abs(opp.x - this.x) < MIN_GAP) {
      const push = (MIN_GAP - Math.abs(opp.x - this.x)) / 2, s = Math.sign(this.x - opp.x) || -toOpp;
      this.x += s * push; opp.x -= s * push;
    }
    this.x = clampX(this.x);
    if (this.state === 'attack') this.anim.t += dt * this.anim.scale;   // the mixer advanced after logic
    return events;
  }

  /** Seconds between strike i-1 and strike i of a string, as the attack clock will play them. */
  gapTime(mv, i) { const d = mv.hits[i] - mv.hits[i - 1]; return .17 / (mv.speed * STRIKE) + Math.max(0, d - .17) / (mv.speed * (mv.gap || 1)); }

  /** Is this blow stopped by the guard? Lows need a crouching guard, overheads a standing one. */
  guards(low, high) { return this.blocking && !(low && !this.low) && !(high && this.low); }

  takeHit(dmg, { heavy = false, trip = false, low = false, high = false, grab = false, stun = .35, unblockable = false, push = .35, dir = 1 } = {}) {
    if (this.state === 'ko') return 'none';
    if (this.guards(low, high) && !unblockable) {
      // chip can finish a round, and enough blocked damage breaks the guard (fix 3)
      const before = this.hp;
      this.hp = Math.max(0, this.hp - dmg * .15); this.stats.dmgTaken += before - this.hp;   // chip damage counts as damage taken (tie-break, UNTOUCHED)
      this.slide += dir * push * .6; this.guard -= dmg;
      if (this.hp <= 0 && !this.rises()) { this.attack = null; this.setState('ko'); return 'ko'; }
      if (this.guard <= 0) { this.guard = 0; this.attack = null; this.setState('stun'); this.stunDur = GUARD_STUN; return 'guardBreak'; }
      this.blockT = heavy || trip ? BLOCKSTUN_HEAVY : BLOCKSTUN;
      return 'blocked';
    }
    if (this.shieldHp > 0 && !grab) {
      const a = Math.min(this.shieldHp, dmg); this.shieldHp -= a; dmg -= a;
      if (this.shieldHp <= 0) this.shieldT = 0;
      if (dmg <= 0) return 'absorbed';
    }
    const before = this.hp; this.hp = Math.max(0, this.hp - dmg); this.stats.dmgTaken += before - this.hp; this.slide += dir * push;
    this.attack = null; this.grab = null; this.blockT = 0;
    if (this.hp <= 0) { if (this.rises()) { this.setState('down'); this.hitHeavy = true; return 'hit'; } this.setState('ko'); return 'ko'; }
    if (heavy || trip) { this.setState('down'); this.hitHeavy = true; return 'hit'; }
    this.setState('hit'); this.stunDur = stun + (heavy ? .25 : 0); this.hitHeavy = heavy;
    return 'hit';
  }

  /** SECOND DEBT: the first fall of a fight isn't the last. */
  rises() {
    if (!this.has.second || this.risen) return false;
    this.risen = true; this.hp = 25; this.sim.emit('fx', { fx: 'risen', i: this.side - 1 }); return true;
  }

  stunFor(sec) { if (this.state === 'ko' || this.floored) return; this.attack = null; this.setState('stun'); this.stunDur = sec; }
  win() { this.setState('win'); }
}

/** Player inputs for one fighter: the same 0.2 s press buffer the keyboard controller had. */
class InputController {
  constructor(f) { this.f = f; this.held = 0; this.buf = null; this.bufT = 0; this.dash = false; }
  press(byte) {   // every tick, fighting or not (keydown worked the same way)
    const { left, right, down, block, code } = decode(byte); this.held = { left, right, down, block };
    if (!code) return;
    this.f.stats.presses++;
    if (code === PRESS.dash) { this.dash = true; this.bufT = BUFFER; return; }
    const key = ATTACKS[code - 1];
    this.buf = code <= 5 ? { attack: block && key === 'light' ? 'throw' : down && key === 'kick' ? 'sweep' : down && key === 'heavy' ? 'overhead' : down && key === 'combo' ? 'sig1' : down && key === 'thrust' ? 'sig2' : key } : { power: code === PRESS.q ? 'q' : code === PRESS.e ? 'e' : 'r' };
    this.bufT = BUFFER;
  }
  update(dt) {
    const c = this.f.ctrl, h = this.held || {};
    c.left = !!h.left; c.right = !!h.right; c.block = !!h.block; c.down = !!h.down;
    this.bufT -= dt;
    if (this.bufT <= 0) { this.buf = null; this.dash = false; }
    c.attack = this.buf && this.buf.attack; c.power = this.buf && this.buf.power; c.dash = this.dash;
  }
  consumed() { this.buf = null; this.dash = false; }
}

// AI levels. `house` is the toughest, which the balance tests play against;
// easy / normal / hard are the free-fight choices.
//   react   seconds between decisions        see    shortest warning it can answer (s)
//   block   chance to guard a strike it sees  read   chance to pick the right guard height
//   habit   how much it learns from what you repeat
//   punish  chance to answer a blocked or whiffed attack   chain  chance to carry a hit into a combo
export const LEVELS = {
  first:  { react: .8,  see: .25, block: .1,  read: .3,  habit: 0,   dodge: .1,  aggr: .25, punish: 0,   chain: 0,   mix: .05, power: .08 },   // a new player's very first fight
  easy:   { react: .5,  see: .22, block: .2,  read: .3,  habit: 0,   dodge: .2,  aggr: .35, punish: .1,  chain: .15, mix: .1,  power: .15 },
  normal: { react: .3,  see: .15, block: .5,  read: .5,  habit: .45, dodge: .55, aggr: .55, punish: .45, chain: .4,  mix: .25, power: .35 },
  hard:   { react: .13, see: .1,  block: .85, read: .8,  habit: .8,  dodge: .6,  aggr: .75, punish: .85, chain: .8,  mix: .4,  power: .6 },
  house:  { react: .14, see: .08, block: .95, read: .8,  habit: 1.1, dodge: .5,  aggr: .7,  punish: 1,    chain: .75, mix: .4,  power: .6 },
};

/** The AI. Every random choice comes from the match seed, so a replay makes the same ones.
 *  It remembers how you attack: repeat one approach and it starts guarding for it and answering. */
class AIController {
  constructor(me, opp, sim, level = 'normal') {
    this.me = me; this.opp = opp; this.sim = sim; this.R = sim.rng; this.L = LEVELS[level] || LEVELS.normal;
    this.wait = .6; this.plan = {}; this.holdT = 0; this.prevSeq = -1; this.prevOpp = 'idle'; this.prevMe = 'idle';
    this.rush = 0; this.lows = 0; this.highs = 0; this.grabs = 0; this.guardy = 0;   // habits, 0..1, fading
    this.seen = -1; this.follow = false; this.counter = false; this.strT = 0; this.chained = -1; this.wasStun = false;
  }
  press() {}
  consumed() { this.plan.attack = this.plan.power = null; this.plan.dash = false; this.follow = false; }

  /** Seconds until the opponent's next strike lands (Infinity if none is coming). */
  warning(opp) {
    const a = opp.attack; if (!a || a.next >= a.mv.hits.length) return Infinity;
    const left = a.mv.hits[a.next] - opp.anim.t, inWin = Math.min(left, .12);
    return Math.max(0, (left - inWin) / a.mv.speed + inWin / (a.mv.speed * STRIKE));
  }
  hold(p, t) { this.plan.left = this.plan.right = this.plan.block = this.plan.down = false; Object.assign(this.plan, p); this.holdT = t; }
  guard(t, low) { this.hold({ block: true, down: low }, t); }
  /** Which moves reach from here, quickest first. */
  options(dist, pad = .15) { const m = this.me.def.moves; return Object.keys(m).filter(k => m[k].reach + m[k].lunge * .8 + pad >= dist); }
  pick(list) { return list[Math.floor(this.R() * list.length)]; }

  update(dt) {
    const me = this.me, opp = this.opp, L = this.L, c = me.ctrl, R = this.R, dist = Math.abs(opp.x - me.x);
    this.wait -= dt; this.holdT -= dt; this.strT -= dt;
    // ---- learn from what the opponent does
    if (opp.seq !== this.prevSeq) {
      this.prevSeq = opp.seq;
      if (opp.state === 'attack') {
        const k = opp.attack.key; this.rush += (1 - this.rush) * .22;
        const mv = opp.attack.mv; this.lows += ((mv.low ? 1 : 0) - this.lows) * .3; this.highs += ((mv.high ? 1 : 0) - this.highs) * .3; this.grabs *= .8;
      } else if (opp.state === 'throw') { this.grabs += (1 - this.grabs) * .45; this.rush += (1 - this.rush) * .1; }
      else if (opp.state === 'block' || opp.state === 'crouch') this.guardy += (1 - this.guardy) * .28;
    }
    this.rush *= .9985; this.guardy *= .9985;
    // ---- a strike is on its way: guard it if seen in time (one decision per attack)
    const w = this.warning(opp), id = opp.seq * 8 + (opp.attack ? opp.attack.next : 0);
    if (w < .5 && this.seen !== id && w <= .3 && w >= L.see && dist < opp.attack.mv.reach + 1.1 && me.canAct()) {
      this.seen = id;
      const inString = me.state === 'block' && this.strT > 0;   // already guarding this string: keep it up
      if (inString || R() < L.block) { this.strT = .5; const mv = opp.attack.mv, right = R() < L.read; this.guard(w + .16, right ? !!mv.low : R() < .5); this.plan.attack = this.plan.power = null; this.plan.dash = false; }
    }
    // ---- an anchor on its way along the floor: crouch and guard, or roll through it
    if (opp.state === 'hook' && opp.hook.phase !== 'drag' && opp.hook.phase !== 'back' && this.seen !== opp.seq * 8 + 7 && opp.t >= L.see && dist < HOOK.range + .5 && me.canAct()) {
      this.seen = opp.seq * 8 + 7;
      if (R() < L.block * .75) { this.plan.attack = this.plan.power = null; this.plan.dash = false; if (me.dashCd <= 0 && opp.hook.phase === 'wind' && R() < .3) { this.plan.dash = true; this.hold({ [opp.x > me.x ? 'right' : 'left']: true }, .3); this.wait = .3; } else { this.guard(.85, R() < L.read); this.wait = .5; } }
    }
    // ---- turn a hit into a combo, and answer a blocked or missed attack
    const a = me.attack;
    if (a && a.connected && a.next >= a.mv.hits.length && !this.follow && this.chained !== me.seq) {
      this.chained = me.seq;
      if ((opp.state === 'hit' || opp.state === 'stun') && R() < L.chain) {
        const next = a.key === 'heavy' ? null : a.key === 'combo' ? this.pick(['heavy', 'sig1', 'sig2']) : a.key === 'light' || a.key === 'kick' ? (R() < .75 ? 'combo' : 'heavy') : a.key === 'thrust' ? 'combo' : null;
        if (next) { this.plan.attack = next; this.follow = true; }
      }
    }
    if (this.prevMe === 'block' && me.blockT <= 0 && this.wasStun && opp.state === 'attack' && opp.attack.next >= opp.attack.mv.hits.length && R() < L.punish) this.counter = true;
    if (this.prevOpp === 'attack' && opp.state !== 'attack' && dist < 2.4 && R() < L.punish) this.counter = true;
    if (opp.state === 'throw' && opp.grab && opp.grab.tried && !opp.grab.hold && R() < L.punish) this.counter = true;
    if (me.floored || me.state === 'hit' || me.state === 'stun' || me.state === 'thrown' || me.state === 'hooked') this.counter = false;   // too late to answer that one
    // getting up: guard first (low or high by habit) instead of swinging into a waiting attack
    if (this.prevMe === 'getup' && me.state === 'idle' && this.grabs > .3 && R() < L.habit) {   // a grabber: strike while a throw can't take hold
      const m = me.def.moves, near = this.options(dist, 0).filter(k => RANK[k] < 4).sort((p, q) => this.start(m[p]) - this.start(m[q]));
      if (near.length) { this.hold({}, 0); this.plan.attack = near[0]; this.wait = L.react; } else this.wait = 0;
    } else if (this.prevMe === 'getup' && me.state === 'idle' && R() < L.habit) { this.plan.attack = null; if (dist < 2.4) { this.guard(.18 + R() * .15, R() < Math.max(.35, this.lows)); this.strT = .4; this.wait = Math.max(this.wait, .15); } }
    this.prevOpp = opp.state; this.prevMe = me.state; this.wasStun = me.blockT > 0;
    if (this.counter && me.canAct()) {
      this.counter = false; const near = this.options(dist, 0).filter(k => RANK[k] < 4 || k === 'heavy');
      // between two blocked blows a grab is the quickest answer (and slow weapons have no other)
      const quick = Math.min(...near.map(k => this.start(me.def.moves[k])));
      if (dist < THROW.range + .2 && opp.state !== 'dash' && opp.noGrabT <= 0 && R() < (quick > .2 ? .75 : .3) * L.habit) { this.hold({}, 0); this.plan.attack = 'throw'; this.wait = L.react; }
      else if (near.length) {
        const m = me.def.moves, fast = near.sort((p, q) => this.start(m[p]) - this.start(m[q]))[0];
        this.hold({}, 0); this.plan.attack = opp.state === 'throw' && near.includes('heavy') ? 'heavy' : fast; this.wait = L.react;
      }
    }
    if (this.wait <= 0 && me.canAct() && !this.plan.attack && !(this.plan.block && this.holdT > 0)) { this.wait = L.react * (.7 + R() * .6); this.decide(dist); }
    if (this.holdT <= 0) this.plan.block = this.plan.left = this.plan.right = this.plan.down = false;
    c.left = !!this.plan.left; c.right = !!this.plan.right; c.block = !!this.plan.block; c.down = !!this.plan.down;
    c.attack = this.plan.attack || null; c.power = this.plan.power || null; c.dash = !!this.plan.dash;
  }
  start(mv) { return (mv.hits[0] - mv.skip) / mv.speed; }

  decide(dist) {
    const me = this.me, opp = this.opp, L = this.L, P = me.def.powers, R = this.R, m = me.def.moves;
    const dx = opp.x - me.x, fwd = dx > 0 ? 'right' : 'left', back = dx > 0 ? 'left' : 'right';
    this.plan.attack = this.plan.power = null; this.plan.dash = false;
    const bolt = this.sim.threats.find(t => t.target === me && Math.abs(t.x - me.x) < 1.1);
    if (bolt && R() < L.dodge) { if (me.dashCd <= 0 && R() < .6) { this.plan.dash = true; this.hold({ [R() < .5 ? fwd : back]: true }, .3); } else this.hold({ [back]: true }, .5); return; }
    if (opp.floored) {   // they are down: heal, shield or close in and be ready to mix up
      if (P.q.id === 'heal' && me.cd.q <= 0 && me.hp < 75) { this.plan.power = 'q'; return; }
      if (P.e.id === 'shield' && me.cd.e <= 0 && me.shieldHp <= 0 && R() < L.power) { this.plan.power = 'e'; return; }
      const near = (me.def.range || 0) > 0 ? 1.7 : 1.05;
      if (dist > near + .15) this.hold({ [fwd]: true }, .12); else if (dist < near - .4) this.hold({ [back]: true }, .1);
      return;
    }
    // a raised water shield soaks strikes but not throws: grab through it, or wait it out
    if (opp.shieldHp > 0 && R() < L.habit * .9) { if (dist < THROW.range + .1 && opp.noGrabT <= 0) this.plan.attack = 'throw'; else if (R() < .4) this.guard(.2, R() < this.lows); else if (dist < 1.7 && opp.noGrabT <= 0) this.hold({ [fwd]: true }, .12); if (this.plan.attack || this.holdT > 0) return; }
    // expecting a throw: hit them on the way in, or throw at the same moment to break it
    if (this.grabs > .3 && dist < 2.1 && !opp.blocking && R() < L.habit * .9) { this.plan.attack = dist < 1.25 && R() < .3 ? 'throw' : m.light.reach + m.light.lunge * .8 >= dist && (m.light.ext < 1 || dist > 1.3) ? 'light' : 'kick'; this.wait = .05; return; }
    // expecting another rush: guard first, answer after
    if (dist < 2 && !opp.blocking && R() < this.rush * L.habit * .75) {
      this.guard(.2 + R() * .18, R() < this.lows); return;
    }
    if ((me.hp < LB_HP || me.has.wound) && !me.lbUsed && dist < 4.5 && !opp.blocking && !opp.invulnerable && R() < .5) { this.plan.power = 'r'; return; }
    for (const k of ['q', 'e']) {
      if (me.cd[k] > 0 || R() > L.power) continue;
      const id = P[k].id;
      if ((id === 'dustBlind' && dist < 3.8) || (id === 'bladeDash' && dist > 1.6 && dist < 5 && !opp.blocking) ||
          (id === 'lightning' && opp.state !== 'dash' && dist > 1.3) || (id === 'stunWave' && dist < 2.1 && !opp.blocking) ||
          (id === 'hook' && dist > 1.8 && dist < HOOK.range - .4 && opp.state !== 'dash' && !opp.low) || (id === 'heal' && me.hp < 70 && dist > 2) || (id === 'shield' && dist < 2.5 && me.shieldHp <= 0)) { this.plan.power = k; return; }
    }
    // a guard to open: throw it, or go where it isn't
    if ((opp.blocking || opp.state === 'crouch' || this.guardy > .5) && dist < 1.9 && R() < L.mix + this.guardy * L.habit * .5) {
      if (dist < THROW.range + .15 && R() < .5) { this.plan.attack = 'throw'; return; }
      const open = this.options(dist, 0).filter(k => opp.low ? m[k].high : m[k].low); if (open.length) { this.plan.attack = this.pick(open); return; }
    }
    const want = me.def.range || 0;
    if (want && dist < want - .8 && Math.abs(me.x) < 11.5 && R() < .45) { this.hold({ [back]: true }, .2 + R() * .2); return; }
    const near = this.options(dist);
    if (near.length && R() < L.aggr) {
      let list = near.filter(k => RANK[k] < 4);
      if (opp.state === 'stun' || opp.blindT > 0 || R() < .2) list = near;
      if (R() < L.mix * .5) list = near.filter(k => RANK[k] === 4 && k !== 'heavy');
      if (R() < L.mix * .35 && dist < THROW.range + .1) { this.plan.attack = 'throw'; return; }
      if (list.length) { this.plan.attack = this.pick(list); return; }
    }
    if (dist > (want || 1.9)) {
      if (dist > 5 && R() < .2) { this.plan.dash = true; this.hold({ [fwd]: true }, .2); }
      else this.hold({ [fwd]: true }, .15 + R() * .2);
    } else if (R() < .35) this.hold({ [back]: true }, .2);
    else if (R() < .5) this.guard(.25, R() < .3);
  }
}

// snapshot/restore: object links and fixed data that are shared, not copied
const SHARED = new Set(['sim', 'def', 'mv', 'f', 'me', 'opp', 'a', 'b', 'target', 'listeners', 'emit', 'fighters', 'controllers', 'rng', 'seed', 'pending', 'threats', 'has']);
const copy = v => {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copy);
  const r = {}; for (const k of Object.keys(v)) r[k] = SHARED.has(k) ? v[k] : copy(v[k]); return r;
};

/**
 * One match. new Sim({ p1, p2, seed, ai, level, timed }); call step(inA, inB) once per tick with
 * each side's input byte (the AI side's byte is ignored). Visual/audio code listens on sim.on(fn).
 */
export class Sim {
  constructor({ p1 = 'VIPER', p2 = 'HAVOC', seed, ai = true, level = 'normal', timed = false, aiP1 = null, need = WINS_NEEDED, sides = [] } = {}) {
    this.seed = seedBytes(seed); this.rng = makeRng(this.seed);
    this.fighters = [new SimFighter(p1, 1, this, sides[0]), new SimFighter(p2, 2, this, sides[1])];
    this.need = need;   // rounds to win; sides = [{ style, boons, hp, maxHp }, …]: free fights only (js/descent.js)
    const [a, b] = this.fighters;
    this.controllers = [aiP1 ? new AIController(a, b, this, aiP1) : new InputController(a), ai ? new AIController(b, a, this, level) : new InputController(b)];
    this.pending = []; this.threats = []; this.hitStop = 0; this.frozen = false;
    this.tick = 0; this.round = 0; this.wins = [0, 0]; this.state = 'intro'; this.t = 0; this.fightTime = 0;
    // `timed` is ignored: every mode has the round timer now
    this.timed = true; this.timer = ROUND_TIME; this.fighting = false; this.result = null; this.resultTick = -1;
    this.listeners = []; this.begun = false;
  }
  on(fn) { this.listeners.push(fn); }
  emit(type, d = {}) { for (const fn of this.listeners) fn(type, d); }

  start() { this.begun = true; this.nextRound(); }

  /** Advance one tick (1/60 s). inA / inB: input bytes (js/sim/input.js) for P1 / P2. */
  step(inA = 0, inB = 0) {
    const dt = TICK;
    if (!this.begun) this.start();
    this.tick++;
    this.controllers[0].press(inA); this.controllers[1].press(inB);
    this.t += dt;
    if (this.state === 'intro' && this.t > 1.5) { this.state = 'fight'; this.t = 0; this.fighting = true; this.emit('fight'); }
    this.simulate(dt);
    const [a, b] = this.fighters;
    if (this.state === 'fight') {
      this.fightTime += dt;
      if (this.timed) this.timer = Math.max(0, this.timer - dt);
      if (a.state === 'ko' || b.state === 'ko') this.endRound('ko');
      else if (this.timed && this.timer <= 0) this.endRound('time');
    } else if (this.state === 'over' && this.t > (this.matchOver() ? .2 : 3)) {   // the match result is final the moment the deciding KO lands
      if (this.matchOver()) this.finish(); else this.nextRound();
    }
  }

  simulate(dt) {
    const [a, b] = this.fighters, F = this.fighters;
    if (this.fighting) this.controllers.forEach(c => c.update(dt));
    else F.forEach(f => { f.ctrl = {}; });
    F.forEach((f, i) => { if (f.ctrl.power && this.cast(f, F[1 - i], f.ctrl.power)) this.controllers[i].consumed(); });
    const frozen = this.frozen = this.updateCombat(dt);
    const ea = a.update(dt, b, frozen), eb = b.update(dt, a, frozen);
    F.forEach((f, i) => { if (f.consumed) { f.consumed = false; this.controllers[i].consumed(); } });
    this.strikes(a, b, ea); this.strikes(b, a, eb);
    if (this.fighting) for (const f of F) if (f.venomT > 0) { f.venomT -= dt; if (f.hp > 1) { const n = Math.min(f.hp - 1, 1.5 * dt); f.hp -= n; f.stats.dmgTaken += n; } }   // poison wears down, but never lands the last blow
  }

  nextRound() {
    const [a, b] = this.fighters;
    this.round++; this.timer = ROUND_TIME; this.state = 'intro'; this.t = 0;
    this.threats.length = 0; this.pending.length = 0; this.hitStop = 0; this.fighting = false;
    a.reset(-SPAWN); b.reset(SPAWN); a.face(b); b.face(a);
    this.emit('round', { n: this.round, last: this.need > 1 && this.wins[0] === 1 && this.wins[1] === 1 });
  }

  endRound(how) {
    const [a, b] = this.fighters;
    this.state = 'over'; this.t = 0; this.fighting = false;
    let w = null;
    if (how === 'ko') w = a.state === 'ko' ? (b.state === 'ko' ? null : b) : a;
    else w = this.timeoutWinner(a, b);
    if (w) { this.wins[w.side - 1]++; if (w.state !== 'ko') w.ctrl = {}; }
    this.emit(how, { winner: w ? w.side - 1 : -1, untouched: !!w && w.hp >= w.startHp && !w.risen, wins: [...this.wins] });
  }

  /**
   * Time out: more HP wins the round. If HP is equal, more damage dealt this round wins, then more clean hits.
   * A round where even that is equal gives nobody the point, the same as a double KO. Both sides are
   * treated alike: nothing here favours player 1 or player 2.
   */
  timeoutWinner(a, b) {
    const pick = (x, y) => x === y ? null : (x > y ? a : b), r1 = v => Math.round(v * 1000);
    return pick(r1(a.hp), r1(b.hp)) || pick(r1(a.roundDmg || 0), r1(b.roundDmg || 0)) || pick(a.roundHits || 0, b.roundHits || 0);
  }

  /** The match ends when a side has 2 rounds, or after MAX_ROUNDS rounds whatever happened in them. */
  matchOver() { return Math.max(...this.wins) >= this.need || this.round >= MAX_ROUNDS; }

  /** Who won the match: more rounds, then (only when rounds are level after MAX_ROUNDS) more total
   *  damage dealt. Fully level is a draw (0). */
  matchWinner() {
    const [a, b] = this.fighters, r1 = v => Math.round(v * 1000);
    if (this.wins[0] !== this.wins[1]) return this.wins[0] > this.wins[1] ? 1 : 2;
    const da = r1(b.stats.dmgTaken), db = r1(a.stats.dmgTaken);   // damage dealt by a, by b
    return da === db ? 0 : da > db ? 1 : 2;
  }

  finish() {
    const F = this.fighters, side = this.matchWinner(), draw = side === 0, wi = draw ? 0 : side - 1, w = F[wi], l = F[1 - wi];
    this.state = 'done'; this.t = 0; if (!draw) w.win();
    this.result = {
      winnerSide: side, draw, winner: draw ? null : w.def.name, loser: draw ? null : l.def.name, p1Won: side === 1, wins: [...this.wins],
      score: `${this.wins[wi]} – ${this.wins[1 - wi]}`, scoreP1: `${this.wins[0]} – ${this.wins[1]}`,
      perfect: !draw && w.stats.dmgTaken === 0, stats: F[0].stats, time: Math.round(this.fightTime), ticks: this.tick,
      dmg: [Math.round(F[1].stats.dmgTaken), Math.round(F[0].stats.dmgTaken)], presses: [F[0].stats.presses, F[1].stats.presses],
    };
    this.resultTick = this.tick;
    this.emit('end', this.result);
  }

  // ---------------- combat ----------------
  strikes(att, def, events) {
    for (const { mv, more, point, base, y } of events) {
      const lo = Math.min(base, point) - HURT_R, hi = Math.max(base, point) + HURT_R;
      if (att.has.wave && mv.key === 'heavy') this.shadowWave(att, def);
      const inside = def.x >= lo && def.x <= hi && y > .1 && y < def.def.height + .25;
      if (!inside || def.invulnerable || (mv.low && def.airborne)) { this.emit('whiff', { att: att.side - 1, key: mv.key }); continue; }
      if (att.blindT > 0 && this.rng() < BLIND_MISS) { this.emit('miss', { att: att.side - 1, x: point, y }); continue; }
      this.applyHit(att, def, mv.dmg, { heavy: mv.heavy || (mv.finish && !more), stun: mv.stun, hold: more, low: mv.low, high: mv.high, trip: mv.trip, push: mv.push ?? (mv.heavy ? .6 : .3), at: [point, y] });
    }
  }

  applyHit(att, def, dmg, o = {}) {
    const dir = Math.sign(def.x - att.x) || 1, n = att.combo;
    if (n > 0 && o.stun) { o = { ...o, stun: o.stun * Math.max(.3, 1 - .12 * n), push: (o.push || .3) + .12 * n }; dmg *= att.has.avalanche ? Math.min(2, 1 + .14 * n) : Math.max(.6, 1 - .08 * n); }
    if (att.has.glass) dmg *= 1.5; if (def.has.glass) dmg *= 1.25;
    if (def.has.stone) def.guard = GUARD + dmg;
    if (o.hold) o = { ...o, stun: Math.max(o.stun, o.hold + .06), push: Math.min(o.push, .2) };   // the next strike of the same string always connects
    dmg *= DMG_SCALE * (def.def.tough || 1);
    const hadShield = def.shieldHp > 0, hpBefore = def.hp;
    const r = def.takeHit(dmg, { ...o, dir });
    if (!o.echo) this.boonHit(att, def, dmg, r, o, hadShield);
    att.roundDmg = (att.roundDmg || 0) + (hpBefore - def.hp);   // damage really dealt this round, chip included (timeout tie-break)
    if (r === 'hit' || r === 'ko') att.roundHits = (att.roundHits || 0) + 1;
    if (hadShield && def.shieldHp <= 0) this.emit('shieldBreak', { att: att.side - 1, def: def.side - 1 });
    if (att.attack && (r === 'hit' || r === 'blocked' || r === 'absorbed' || r === 'guardBreak')) att.attack.connected = true;
    const at = o.at || [def.x, def.def.height * .7];
    if (r === 'blocked') this.hitStop = Math.max(this.hitStop, .05);
    else if (r === 'guardBreak') this.hitStop = Math.max(this.hitStop, .11);
    else if (r === 'hit' || r === 'ko') {
      this.hitStop = Math.max(this.hitStop, r === 'ko' ? .25 : o.heavy ? .11 : .06);
      att.combo++; att.stats.hits++; att.stats.bestCombo = Math.max(att.stats.bestCombo, att.combo);
    }
    if (r !== 'none') this.emit(r === 'blocked' ? 'block' : r === 'guardBreak' ? 'guardBreak' : r === 'absorbed' ? 'absorb' : r, { att: att.side - 1, def: def.side - 1, heavy: !!o.heavy, x: at[0], y: at[1], combo: att.combo });
    return r;
  }

  // ---- The Descent's powers (js/sim/boons.js). Every one is skipped unless a fighter carries it.
  boonHit(att, def, dmg, r, o, hadShield) {
    const A = att.has, D = def.has, near = Math.abs(def.x - att.x) < 2.6, hurt = (f, n) => { const k = Math.min(n, Math.max(0, f.hp - 1)); f.hp -= k; f.stats.dmgTaken += k; };
    if (A.venom && r === 'hit') def.venomT = 3;
    if (D.stone && r === 'blocked') { def.guard = GUARD; if (near) { hurt(att, dmg * .5); this.emit('fx', { fx: 'shock', i: def.side - 1 }); } }
    if (D.storm && r === 'hit' && near && !o.spell) { hurt(att, 3); this.emit('fx', { fx: 'shock', i: def.side - 1 }); }
    if (D.undertow && hadShield && def.shieldHp <= 0) this.burstTide(def, att);
    if (A.echo && r === 'hit' && att.attack && (att.attack.mv.heavy || /^sig/.test(att.attack.key))) {
      const n = att.seq; this.later(.28, () => {
        if (def.state === 'ko' || Math.abs(def.x - att.x) > 3.5 || this.state !== 'fight') return;
        this.emit('fx', { fx: 'echo', i: att.side - 1, x: def.x, dir: Math.sign(def.x - att.x) || 1, n });
        this.applyHit(att, def, dmg * .6, { ...o, echo: true });
      });
    }
  }
  thunderStep(f) {
    const x = f.x, o = this.fighters[2 - f.side], i = f.side - 1;
    this.emit('fx', { fx: 'ring', i, x });
    this.later(.4, () => {
      const hit = this.state === 'fight' && Math.abs(o.x - x) < 1 && !o.invulnerable;
      this.emit('fx', { fx: 'bolt', i, x, hit, quiet: true });
      if (hit) this.applyHit(f, o, 8, { heavy: true, stun: .5, push: .2, spell: true });
    });
  }
  shadowWave(att, def) {
    const dir = att.facing, x = att.x; this.emit('fx', { fx: 'wave', i: att.side - 1, x, dir });
    this.later(.22, () => {
      const d = (def.x - x) * dir;
      if (this.state === 'fight' && d > .9 && d < 6 && !def.invulnerable && !def.airborne) this.applyHit(att, def, 7, { stun: .4, push: .5, low: true, spell: true, at: [def.x, .3] });
    });
  }
  burstTide(f, o) {
    if (!f.tide) return; f.tide = false;
    this.emit('fx', { fx: 'tideburst', i: f.side - 1, x: f.x, r: 2.4 });
    this.later(.05, () => { if (this.state === 'fight' && Math.abs(o.x - f.x) < 2.4 && !o.invulnerable) this.applyHit(f, o, 12, { heavy: true, stun: .5, push: .9, spell: true }); });
  }

  /** The held fighter hits the floor. */
  throwLands(att, def) {
    const end = att.has.execute && def.hp < 30;
    def.setState('idle'); this.applyHit(att, def, end ? 200 : THROW.dmg, { heavy: true, unblockable: true, grab: true, push: 1.1, at: [def.x, .4] });
    if (att.has.leech && att.hp > 0) { att.hp = Math.min(att.maxHp, att.hp + 15); this.emit('fx', { fx: 'heal', i: att.side - 1, amount: 15 }); }
  }

  later(t, fn) { this.pending.push({ t, dur: t, fn }); }
  tween(t, tick, fn) { this.pending.push({ t, dur: t, tick, fn }); }

  cast(f, opp, slot) {
    if (slot === 'r') return this.lastBreath(f, opp);
    const p = f.def.powers[slot];
    if (!p || f.cd[slot] > 0 || !f.canAct()) return false;
    if (f.has.blood) { if (f.hp <= 6) return false; f.hp -= 6; f.stats.dmgTaken += 6; }
    f.cd[slot] = f.has.blood ? .6 : f.has.surge ? p.cd * .5 : p.cd; f.stats.powers++;
    const dir = Math.sign(opp.x - f.x) || 1, i = f.side - 1;
    this.emit('power', { i, id: p.id });
    switch (p.id) {
      case 'dustBlind':
        f.cast(p.cast, p.castSpeed, .5);
        this.later(.25, () => {
          const hit = Math.abs(opp.x - f.x) < 4.2 && !opp.invulnerable;
          if (hit) opp.blindT = BLIND_TIME;
          this.emit('fx', { fx: 'dust', i, x: f.x + dir * 1.6, dir, target: opp.x, hit });
        });
        break;
      case 'bladeDash': {
        f.cast(p.cast, p.castSpeed, .55); f.invulnT = .4;
        const x0 = f.x, target = opp.x - dir * .8, dist = Math.max(0, (target - x0) * dir);
        this.emit('fx', { fx: 'bladeDash', i, x: x0, dir });
        this.tween(.22, k => { f.x = clampX(x0 + dir * Math.min(dist, 5) * k); }, () => {
          this.emit('fx', { fx: 'bladeSlash', i, x: f.x + dir * .6, dir });
          if (Math.abs(opp.x - f.x) < 1.25 && !opp.invulnerable) { const r = this.applyHit(f, opp, p.dmg, { heavy: true, stun: .5, push: .5 }); if (f.has.reblade && r === 'hit') f.cd.e = 0; }
        });
        break;
      }
      case 'lightning': {
        f.cast(p.cast, p.castSpeed, .6);
        if (f.has.skyfall) for (const off of [-1.7, 1.7]) {
          const sx = clampX(opp.x + off); this.emit('fx', { fx: 'ring', i, x: sx });
          this.later(.95, () => { const hit = Math.abs(opp.x - sx) < .9 && !opp.invulnerable; this.emit('fx', { fx: 'bolt', i, x: sx, hit, quiet: true }); if (hit) this.applyHit(f, opp, p.dmg, { heavy: true, stun: .6, push: .2, spell: true }); });
        }
        const x = opp.x, threat = { target: opp, x }; this.threats.push(threat);
        this.emit('fx', { fx: 'ring', i, x });
        this.later(.75, () => {
          this.threats = this.threats.filter(t => t !== threat);
          const hit = Math.abs(opp.x - x) < .9 && !opp.invulnerable;
          this.emit('fx', { fx: 'bolt', i, x, hit });
          if (hit) this.applyHit(f, opp, p.dmg, { heavy: true, stun: .6, push: .2 });
        });
        break;
      }
      case 'hook': f.startHook(dir); break;
      case 'stunWave':
        f.cast(p.cast, p.castSpeed, .6);
        this.later(.25, () => {
          this.emit('fx', { fx: 'stunWave', i, x: f.x, r: p.radius });
          if (Math.abs(opp.x - f.x) <= p.radius && !opp.invulnerable) {
            const r = this.applyHit(f, opp, p.dmg, { stun: .3, push: .4 });
            if (r === 'hit') opp.stunFor(p.stun);
          }
        });
        break;
      case 'heal':
        f.cast(p.cast, p.castSpeed, .7);
        { const n = f.seq; this.later(.4, () => {   // lands near the end of the cast: hit her first and it is lost
          if (f.seq !== n || f.state !== 'cast') return;
          f.hp = Math.min(f.maxHp, f.hp + p.heal); this.emit('fx', { fx: 'heal', i, amount: p.heal });
        }); }
        break;
      case 'shield':
        f.cast(p.cast, p.castSpeed, .45);
        f.shieldHp = p.absorb; f.shieldT = p.time;
        if (f.has.undertow) { f.tide = true; const n = this.tick; f.tideN = n; this.later(p.time, () => { if (f.tideN === n && f.hp > 0) this.burstTide(f, opp); }); }
        this.emit('fx', { fx: 'shield', i });
        break;
    }
    return true;
  }

  lastBreath(f, opp) {
    if (f.lbUsed || (f.hp >= LB_HP && !f.has.wound) || f.hp <= 0 || !f.canAct()) return false;
    f.lbUsed = true;
    const p = f.def.powers.q, dir = Math.sign(opp.x - f.x) || 1, i = f.side - 1;
    f.cast(p.cast, p.castSpeed, .6); f.invulnT = .45;
    this.emit('power', { i, id: 'lastBreath' });
    this.emit('fx', { fx: 'lastBreath', i, x: f.x, dir });
    const x0 = f.x, target = opp.x - dir * .8, dist = Math.max(0, (target - x0) * dir);
    this.tween(.25, k => { f.x = clampX(x0 + dir * Math.min(dist, 6) * k); }, () => {
      const hit = Math.abs(opp.x - f.x) < 1.4 && !opp.invulnerable;
      this.emit('fx', { fx: 'lastBreathEnd', i, x: f.x + dir * .6, dir, hit, target: opp.x });
      if (hit) this.applyHit(f, opp, LB_DMG, { heavy: true, stun: .8, push: .7, at: [f.x + dir * .6, 1.2] });
      else f.lbUsed = false;
    });
    return true;
  }

  updateCombat(dt) {
    const F = this.fighters;
    for (const f of F) {
      const o = F[0] === f ? F[1] : F[0];
      if (f.floored && f.state === 'getup' && o.combo) { o.combo = 0; this.emit('combo', { i: o.side - 1, n: 0 }); }   // back on their feet: a new exchange
      if (o.combo && (f.canAct() || f.state === 'cast')) { f.freeT += dt; if (f.freeT > COMBO_WINDOW) { o.combo = 0; this.emit('combo', { i: o.side - 1, n: 0 }); } }
      else f.freeT = 0;
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]; p.t -= dt;
      if (p.tick) p.tick(Math.min(1, 1 - p.t / p.dur));
      if (p.t <= 0) { this.pending.splice(i, 1); p.fn && p.fn(); }
    }
    if (this.hitStop > 0) { this.hitStop -= dt; return true; }
    return false;
  }

  /** Rollback netcode (net.js): the whole fight state as plain data. Pending effects keep their
   *  closures: they only capture this sim, its two fighters and constants, and restore() writes
   *  back into those same objects, so the closures stay valid. */
  snapshot() {
    const own = o => { const r = {}; for (const k of Object.keys(o)) if (!SHARED.has(k)) r[k] = copy(o[k]); return r; };
    return {
      sim: own(this), rng: this.rng.getState(),
      fighters: this.fighters.map(own), controllers: this.controllers.map(own),
      pending: this.pending.map(p => ({ ...p })), threats: [...this.threats],
    };
  }
  restore(s) {
    const put = (o, d) => {
      for (const k of Object.keys(o)) if (!SHARED.has(k) && !(k in d)) delete o[k];
      for (const k of Object.keys(d)) o[k] = copy(d[k]);
    };
    put(this, s.sim); this.rng.setState(s.rng);
    this.fighters.forEach((f, i) => put(f, s.fighters[i])); this.controllers.forEach((c, i) => put(c, s.controllers[i]));
    this.pending = s.pending.map(p => ({ ...p })); this.threats = [...s.threats];
  }

  /** A compact fingerprint of the whole fight state, for tests and desync checks. */
  digest() {
    const r = v => Math.round(v * 1e4);
    return this.fighters.map(f => [r(f.x), r(f.hp), f.state, f.seq, r(f.cd.q), r(f.cd.e)].join(':')).join('|') + `|${this.tick}|${this.wins}|${this.state}`;
  }
}

/** Run a whole match from input logs (Uint8Array, one byte per tick). Stops at the result. */
export function replay({ p1, p2, seed, ai, level = 'normal', timed = false, need, sides, a, b = new Uint8Array(0), maxTicks = a.length }) {
  const sim = new Sim({ p1, p2, seed, ai, level, timed, need, sides });
  for (let t = 0; t < maxTicks && !sim.result; t++) sim.step(a[t] || 0, b[t] || 0);
  return sim;
}
