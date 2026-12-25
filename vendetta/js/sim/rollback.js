// Rollback netcode for duels (used by js/duel.js; pure, so tests can run two players in Node).
// The screen never waits for the opponent: a tick whose opponent byte hasn't arrived runs on a
// guess (they keep holding what they last held, no new key press). When their real bytes land,
// the fight rewinds to the last tick both players' inputs were known, replays those ticks with
// the real inputs, then re-runs the guessed ticks up to now. Visual / sound events fire only for
// new ticks, and the match result only once both players' real inputs confirm it.
export const LOCAL_DELAY = 3, MAX_ROLL = 180;

/** game.sim: the Sim on screen. me: 0 (host, sim fighter 0) or 1. mine / theirs: logs by tick. */
export function rollback(game, me, mine, theirs, sample) {
  let C = 0, snapC = null, done = false, phase = 'new', pendingEnd = null, emitReal = null;
  const init = () => {
    const sim = game.sim; if (snapC) return;
    C = sim.tick; snapC = sim.snapshot();
    const emit = emitReal = sim.emit.bind(sim);
    sim.emit = (type, d) => {
      if (phase === 'replay') return;
      if (phase === 'confirm') { if (type === 'end') pendingEnd = d; return; }
      if (type === 'end') return;
      emit(type, d);
    };
  };
  const inputs = t => {
    const k = theirs[t], o = k !== undefined ? k : theirs.length ? theirs[theirs.length - 1] & 7 : 0, m = mine[t];
    return me === 0 ? [m, o] : [o, m];
  };
  const stepAt = t => { const [a, b] = inputs(t); game.sim.step(a, b); };
  return {
    done: () => done,
    confirmed: () => C,
    /** Once per frame: fold in the opponent's real inputs that arrived since the last call. */
    reconcile() {
      const sim = game.sim; if (!sim || done) return;
      init();
      const top = sim.tick, n = Math.min(top, theirs.length, mine.length);
      if (n <= C) return;
      sim.restore(snapC);
      phase = 'confirm';
      while (sim.tick < n && !sim.result) stepAt(sim.tick);
      C = sim.tick; snapC = sim.snapshot();
      if (sim.result) { phase = 'new'; done = true; emitReal('end', pendingEnd); return; }   // confirmed: the fight stops here
      phase = 'replay';
      while (sim.tick < top) stepAt(sim.tick);
      phase = 'new';
    },
    /** Inputs for the next new tick, or null to wait (result reached, or too far ahead). */
    next() {
      if (done) return null;
      init();
      const t = game.sim.tick;
      if (t - C >= MAX_ROLL) return null;
      while (mine.length <= t + LOCAL_DELAY) mine.push(sample());
      return inputs(t);
    },
  };
}
