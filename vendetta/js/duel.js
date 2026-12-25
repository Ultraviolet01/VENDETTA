// A duel against a person, with rollback netcode. Both browsers run the same deterministic simulation
// (js/sim/core.js): the host is sim fighter 0, the guest sim fighter 1, and the guest's picture is mirrored so
// both see themselves on the left. Only button presses travel, one byte per tick, over js/link.js.
import { valid } from './sim/input.js';
import { rollback } from './sim/rollback.js';
import { open, hex } from './link.js';

export const QUIET = 15000;   // ms without a new press before the one still playing wins by forfeit
/** The fight's seed: both players' random numbers mixed, so neither picks it alone. */
export const mixSeed = (a, b) => Uint8Array.from({ length: 32 }, (_, i) => parseInt(a.substr(i * 2, 2), 16) ^ parseInt(b.substr(i * 2, 2), 16));
/** Add presses that arrived to the opponent's log. True when it grew; a gap or a bad byte is refused. */
export function take(log, first, bytes) {
  if (first > log.length || !bytes.every(b => Number.isInteger(b) && b >= 0 && valid(b))) return false;
  const had = log.length; for (let k = had - first; k < bytes.length; k++) log.push(bytes[k]);
  return log.length > had;
}

/** @returns {{ready:Promise<void>, sendSeal(n):void, stop():void}} ready: both players are in and share a seed. */
export function startDuel(game, key, role) {
  const me = role === 'host' ? 0 : 1, mine = game.myLog, theirs = game.oppLog, seed = hex(32);
  let ok, no, foeSeed = null, sent = 0, lastAt = performance.now(), told = false, over = false;
  const ready = new Promise((r, j) => { ok = r; no = j; });
  const end = won => { if (over || rb.done() || !game.sim) return; over = true; if (won) link.send({ t: 'over' }); game.match.forceEnd(won); };
  const link = open(key, role, () => ({ seed, have: theirs.length, o: game.look ? game.look.o : 0 }), {
    hello(d) {
      if (!/^[0-9a-f]{64}$/.test(d.seed || '')) return;
      if (foeSeed && foeSeed !== d.seed) return end(true);   // they reloaded the page: their fight is gone
      sent = Math.max(0, Math.min(mine.length, d.have | 0)); lastAt = performance.now();
      if (!foeSeed) { foeSeed = d.seed; game.makeSim(mixSeed(seed, foeSeed)); ok(); }
    },
    input(s, b) { if (take(theirs, s, b)) lastAt = performance.now(); },
    look: o => game.onLook && game.onLook(o), seal: n => game.onSeal && game.onSeal(n), over: () => end(false),
  });
  setTimeout(() => { if (!foeSeed) no(new Error('Your opponent could not be reached. Some networks block direct connections: try another network.')); }, 60000);

  const rb = rollback(game, me, mine, theirs, () => game.keyboard.sample(game.mirror));
  game.reconcile = rb.reconcile;
  game.tickInputs = () => {
    const ins = rb.next();
    if (sent < mine.length && link.send({ t: 'in', s: sent, b: mine.slice(sent, sent + 600) })) sent = Math.min(mine.length, sent + 600);
    if (!rb.done()) {
      const quiet = performance.now() - lastAt;
      if (quiet < 3000) told = false;
      else if (quiet > 6000 && !told) { told = true; VD.toast('OPPONENT CONNECTION', 'Nothing from your opponent for a moment. After 15 seconds they forfeit.', 'err', 7000); }
      // only the side that kept playing may claim it: a hidden or frozen page is behind, and would be the one that left
      if (quiet > QUIET && mine.length > theirs.length && !document.hidden) end(true);
    }
    return ins;
  };
  return { ready, sendSeal: n => link.send({ t: 'seal', n }), stop: () => link.stop() };
}
