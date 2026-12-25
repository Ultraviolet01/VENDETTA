// A long coat on four bones (front/back, left/right), hung from the hips. Each follows the thigh it covers,
// never lets the leg through, and swings a little late. View only: nothing here reaches the simulation.
import * as THREE from 'three';
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), CL = THREE.MathUtils.clamp;
export class Coat {
  constructor(model) {
    const g = n => { let r = null; model.traverse(o => { if (o.isBone && o.name.replace(/[^A-Za-z0-9]/g, '').endsWith(n)) r = r || o; }); return r; };
    this.hips = g('Hips'); this.b = [];
    for (const [n, side, front] of [['CoatFL', 'Left', 1], ['CoatFR', 'Right', 1], ['CoatBL', 'Left', 0], ['CoatBR', 'Right', 0]]) {
      const bone = g(n); if (bone) this.b.push({ bone, side: side === 'Left' ? 1 : -1, front, hip: g(side + 'UpLeg'), knee: g(side + 'Leg'), foot: g(side + 'Foot'), a: 0, av: 0, r: 0, rv: 0 });
    }
    this.on = this.b.length === 4; this.last = new THREE.Vector3(); this.fresh = true;
  }
  /** Call after the pose is final. dt in seconds; 0 keeps the swing where it is. */
  update(dt) {
    if (!this.on) return;
    this.hips.updateWorldMatrix(true, true);
    const inv = q.copy(this.hips.getWorldQuaternion(new THREE.Quaternion())).invert().clone(), at = this.hips.getWorldPosition(new THREE.Vector3());
    const mv = this.fresh || !dt ? new THREE.Vector3() : w.copy(at).sub(this.last).divideScalar(Math.max(dt, .008)).applyQuaternion(inv).clone(); this.last.copy(at);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(inv);   // gravity as the hips feel it
    for (const o of this.b) {
      o.hip.getWorldPosition(v); o.knee.getWorldPosition(w); w.sub(v).applyQuaternion(inv).normalize();
      const pitch = Math.atan2(w.z, Math.max(.05, -w.y)), roll = Math.atan2(w.x, Math.max(.35, -w.y));
      const hang = CL(Math.atan2(down.z, Math.max(.3, -down.y)), -.9, .9) * .55;
      // the cloth rests on whichever side of the leg it is on, and hangs free on the other
      let a = o.front ? Math.max(pitch * .98, hang * .6 + pitch * .35) : Math.min(pitch * .98, hang * .6 + pitch * .35);
      let r = o.side > 0 ? Math.max(roll, roll * .4) : Math.min(roll, roll * .4);
      a += CL(-mv.z * .06, -.3, .3) * (o.front ? (mv.z > 0 ? .25 : 1) : (mv.z > 0 ? 1 : .25)); r += CL(-mv.x * .05, -.25, .25);
      const h = Math.min(dt, .033), K = 210, D = 19;
      if (this.fresh) { o.a = a; o.r = r; } else { o.av += ((a - o.a) * K - o.av * D) * h; o.a += o.av * h; o.rv += ((r - o.r) * K - o.rv * D) * h; o.r += o.rv * h; }
      // late is fine, through the leg is not
      const A = o.front ? Math.max(o.a, pitch + .07) : Math.min(o.a, pitch * .97 - .02), Rr = o.side > 0 ? Math.max(o.r, roll - .04) : Math.min(o.r, roll + .04);
      o.bone.quaternion.setFromEuler(e.set(-CL(A, -1.5, 1.6), 0, CL(Rr, -1.1, 1.1), 'XYZ'));
    }
    this.fresh = false;
  }
}
