// Match view: rounds, KO and the result are decided by the simulation (js/sim/core.js). This class
// shows them (HUD, brand stamps, sound hooks) and hands the result to Victory_Screen /
// Defeat_Screen, from this player's point of view (view fighter 0 is always this player).
export class Match {
  constructor(game) {
    this.g = game; this.state = 'intro'; this.t = 0; this.result = null; this.left = false;
    this.onEvent = () => {};   // (type, data) for sound: 'round' | 'fight' | 'ko' | 'time' | 'end'
  }
  get sim() { return this.g.sim; }
  get round() { return this.sim.round; }
  get wins() { const w = this.sim.wins, me = this.g.simOf(0); return [w[me], w[1 - me]]; }   // [this player, opponent]
  get timed() { return this.sim.timed; }

  /** Simulation events → HUD + sound. */
  onSim(type, d) {
    const g = this.g;
    if (type === 'round') {
      this.state = 'intro'; this.t = 0; g.combat.clear();
      g.fighters.forEach(f => { f.lastSeq = -1; });
      requestAnimationFrame(() => g.fighters.forEach(f => f.snap()));
      g.title ? g.title() : HUD.round(d.n); HUD.timer(this.timed && !this.g.drill ? Math.ceil(this.sim.timer) : '∞'); HUD.combo(1, 0); HUD.combo(2, 0);
      VD.brand(this.g.drill ? 'PRACTICE' : g.brand && d.n === 1 ? g.brand : d.last ? 'FINAL ROUND' : 'ROUND ' + d.n, 'FIGHT', 1300);
      this.onEvent('round', { n: d.n });
    } else if (type === 'fight') { this.state = 'fight'; this.onEvent('fight'); }
    else if (type === 'ko' || type === 'time') {
      this.state = 'over';
      const w = d.winner < 0 ? null : g.fighters[g.viewOf(d.winner)];
      if (type === 'ko' && w && this.wins[w.side - 1] >= this.sim.need && g.finalBlow) g.finalBlow();
      if (w) {
        HUD.wins(w.side, this.wins[w.side - 1]);
        const tag = d.untouched ? 'UNTOUCHED' : w.def.name + ' WINS THE ROUND';
        VD.brand(type === 'ko' ? 'KO' : 'TIME', tag, 1800);
      } else VD.brand(type === 'ko' ? 'DOUBLE KO' : 'TIME', 'DRAW — NO POINT', 1800);
      this.onEvent(type, { winner: w });
    } else if (type === 'end') this.finish(d);
  }

  finish(r) {
    const g = this.g, meSim = g.simOf(0), p1Won = !r.draw && r.winnerSide === meSim + 1, w = this.wins;
    this.state = 'done'; this.t = 0;
    const name = () => this.result.sealed || this.result.sealedBy || VD.brand(p1Won ? g.fighters[0].def.name : g.fighters[1].def.name, p1Won ? 'VICTORY' : 'DEFEAT', 1700);
    if (r.draw) VD.brand('DRAW', 'NOBODY TAKES THE MATCH', 2200); else setTimeout(name, 1050);   // after the slow-motion KO
    const me = g.sim.fighters[meSim];
    this.result = {
      winner: r.winner, loser: r.loser, p1Won, winnerSide: r.winnerSide, draw: !!r.draw,
      score: `${Math.max(...w)} – ${Math.min(...w)}`, scoreP1: `${w[0]} – ${w[1]}`,
      perfect: !r.draw && (p1Won ? me.stats.dmgTaken === 0 : g.sim.fighters[1 - meSim].stats.dmgTaken === 0), stats: me.stats, time: r.time,
    };
    this.onEvent('end', this.result);
  }

  /** Per rendered frame, after the simulation ticks: the post-match hold, then leave. */
  step(dt) {
    this.t += dt;
    if (this.state === 'fight' && this.timed && !this.g.drill) HUD.timer(Math.ceil(this.sim.timer));
    // the slow-motion KO and the win pose, longer only if the Seal is played
    if (this.state === 'done' && this.t > (this.hold || (this.result.forced ? 1.6 : 2.9)) && !this.left) { this.left = true; this.g.leave(this.result); }
  }

  /** The match ended without a last blow (someone left): end it in that side's favour. */
  forceEnd(p1Won) {
    if (this.state === 'done') return;
    this.g.halted = true;
    const me = this.g.fighters[0].def.name, opp = this.g.fighters[1].def.name, w = this.wins;   // the rounds really played
    this.state = 'done'; this.t = 0;
    // a forfeit: keep the actual round score (e.g. 1 – 0 when they left), not a made-up 2 – 0
    this.result = { winner: p1Won ? me : opp, loser: p1Won ? opp : me, p1Won, score: `${Math.max(...w)} – ${Math.min(...w)}`, scoreP1: `${w[0]} – ${w[1]}`,
      perfect: false, stats: this.g.fighters[0].stats, time: Math.round(this.sim.fightTime), forced: true, forfeit: true };
    VD.brand(p1Won ? me : opp, p1Won ? 'WINS BY FORFEIT' : 'FORFEIT', 2200);
    this.onEvent('end', this.result);
  }
}
