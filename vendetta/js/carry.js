// Gallows outside a fight (versus screen, menus): his coat, his anchor, and his right hand held out so the anchor
// hangs in the open, clear of his dark coat. In a fight js/fighter.js and js/motion.js do this.
import * as THREE from 'three';
import { Motion } from './motion.js';
import { Coat } from './coat.js';
import { Anchor } from './anchor.js';

export class Carry {
  /** `anchor` is the loaded Gallows_anchor.glb. The model may stand anywhere and face any way. */
  constructor(model, scene, anchor, has = null) {   // has: a fighter (js/fighter.js) that already brought both
    this.model = model; this.coat = has ? has.coat : new Coat(model); this.anchor = has ? has.anchor : new Anchor(anchor, model, scene); this.anchor.rest = this.anchor.k = 1.4; this.w = 1; this.t = 0;
    const g = {}; model.traverse(o => { const m = o.isBone && o.name.match(/^mixamorig:?(\w+)$/); if (m) g[m[1]] = o; if (!has && o.isSkinnedMesh && !/Mouth$/.test(o.name)) o.material.color.setScalar(2); });
    const L = [.20, 1.16, .20], R = [-.20, 1.20, .52];   // where his hands rest: x to his left, y up, z ahead of him
    this.arms = [['Left', L], ['Right', R]].map(([n, v]) => ({ up: g[n + 'Arm'], mid: g[n + 'ForeArm'], end: g[n + 'Hand'], to: new THREE.Vector3(...v) }));
    this.kept = this.arms.flatMap(a => [a.up, a.mid]).map(b => ({ b, q: b.quaternion.clone() })); this.fresh = true;
  }
  show(on) { this.anchor.show(on); }
  /** Before the mixer runs: it skips bones whose clip value didn't change, so it must find its own last pose. */
  before() { if (!this.fresh) for (const k of this.kept) k.b.quaternion.copy(k.q); }
  /** After the mixer. `free` while a clip such as a taunt needs his arms. */
  after(dt, free) {
    for (const k of this.kept) k.q.copy(k.b.quaternion);
    this.fresh = false; this.t += dt; this.w += ((free ? 0 : 1) - this.w) * (1 - Math.exp(-dt * 9)); this.model.updateWorldMatrix(true, true);
    if (this.w > .02) for (const a of this.arms) {
      const to = this.model.localToWorld(a.to.clone()); to.y += Math.sin(this.t * 2.1) * .012;
      Motion.prototype.ik(a.up, a.mid, a.end, a.end.getWorldPosition(new THREE.Vector3()).lerp(to, this.w), 0);
    }
    this.coat.update(dt); this.anchor.update(dt, null);
  }
}
