// Gallows' anchor: a chain wound round the right forearm, a few links from the fist, and the anchor swinging below.
// View only: nothing here reaches the simulation.
import * as THREE from 'three';
import { HOOK } from './sim/core.js';
const WRAP = [-0.0464,0.0482,-0.0456,0.1065,-0.8313,0.4139,0.3554,-0.0652,0.0523,-0.0163,0.5349,-0.2422,0.7727,0.241,-0.0673,0.0562,0.0185,-0.2978,0.5543,-0.3078,-0.7136,-0.0521,0.06,0.05,0.8446,-0.0974,0.412,0.3279,-0.0236,0.0637,0.07,-0.4088,0.1296,-0.117,-0.8958,0.0112,0.0674,0.0716,0.9333,0.0877,-0.0869,0.3373,0.0423,0.0711,0.0557,-0.4089,-0.3419,0.1016,-0.84,0.0619,0.0751,0.0268,0.7763,0.2426,-0.5249,0.2512,0.0645,0.0791,-0.0079,-0.3063,-0.7165,0.2893,-0.556,0.0484,0.0833,-0.0387,-0.3813,-0.3426,0.8548,-0.0811,0.0179,0.0878,-0.0553,-0.1025,-0.9051,0.407,-0.0676,-0.0168,0.0925,-0.0531,0.1277,-0.3275,0.9286,0.1185,-0.046,0.0973,-0.0342,0.1184,-0.8128,0.4151,0.3912,-0.0606,0.1018,-0.0028,0.6149,-0.2106,0.7099,0.2714,-0.0531,0.1063,0.0311,-0.3362,0.4349,-0.2627,-0.7929,-0.0282,0.1106,0.0553,0.9063,-0.0246,0.2431,0.3449,0.0059,0.115,0.0613,-0.4207,-0.105,-0.0201,-0.9009,0.0362,0.1194,0.0444,0.8691,0.1939,-0.3452,0.2965,0.0517,0.1243,0.0134,-0.358,-0.6112,0.2204,-0.6706,0.0463,0.1294,-0.0207,-0.5069,-0.332,0.7866,-0.1186,0.0214,0.1348,-0.0446,-0.1625,-0.8878,0.3953,-0.1708,-0.0127,0.1402,-0.0496,0.0495,-0.328,0.9385,0.0961,-0.0437,0.1452,-0.0341,0.1047,-0.8229,0.4216,0.3663,-0.0581,0.1499,-0.003,0.6248,-0.2062,0.6999,0.2779,-0.0495,0.1545,0.0305,-0.3404,0.4099,-0.2543,-0.8071,-0.0226,0.1591,0.0523,0.9184,0.0034,0.1826,0.3511,0.0118,0.164,0.0518,-0.4163,-0.2005,0.0137,-0.8867,0.0375,0.1693,0.0288,0.8226,0.2398,-0.4414,0.2665,0.0454,0.1751,-0.0048,-0.3454,-0.6813,0.2578,-0.5916,0.0336,0.1807,-0.0374,-0.4501,-0.3224,0.8284,-0.0858,0.006,0.1855,-0.0584,-0.1148,-0.8959,0.4197,-0.0891,-0.0284,0.19,-0.054,0.1785,-0.3178,0.9222,0.1294,-0.0543,0.1943,-0.0309,0.158,-0.7766,0.3971,0.4628,-0.0636,0.1986,0.0026,0.6539,-0.1984,0.6736,0.2817,-0.0534,0.2028,0.0359,-0.3459,0.4088,-0.2487,-0.8071,-0.0271,0.207,0.0585,0.9149,-0.0128,0.2047,0.3478,0.0074,0.2112,0.0604,-0.4158,-0.1592,0.0047,-0.8954,0.0355,0.2158,0.0402,0.8459,0.2162,-0.3932,0.2883,0.049,0.2211,0.0081,-0.3674,-0.6061,0.2187,-0.6707,0.0468,0.2263,-0.0265,-0.5661,-0.306,0.753,-0.1375,0.0255,0.2309,-0.0534,-0.1659,-0.8793,0.3968,-0.2048,-0.0085,0.2354,-0.0601,0.0326,-0.3358,0.9381,0.0788,-0.0402,0.2398,-0.0458,0.0968,-0.836,0.414,0.3469,-0.0583,0.2443,-0.0162,0.5535,-0.2351,0.7571,0.2552];   // per link: position, rotation in the forearm bone's space (elbow first, wrist last)
const PITCH = .0355, HANG = 3, RING = -.002, REACH = .22, Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const MOST = 230, STEP = 24, PULL = 16, BIG = 1.6, V = () => new THREE.Vector3();
export class Anchor {
  /** `gltf` is Gallows_anchor.glb, `model` the fighter, `scene` where the hanging part lives. */
  constructor(gltf, model, scene) {
    const g = n => { let r = null; model.traverse(o => { if (o.isBone && o.name.replace(/[^A-Za-z0-9]/g, '').endsWith(n)) r = r || o; }); return r; };
    this.hand = g('RightHand'); const arm = g('RightForeArm'), a = gltf.scene.getObjectByName('Anchor'), l = gltf.scene.getObjectByName('Link');
    this.links = WRAP.length / 7;
    const dark = l.material.clone(); dark.color.setRGB(.42, .54, .46);   // old copper, gone green
    this.wrap = new THREE.InstancedMesh(l.geometry, dark, this.links); arm.add(this.wrap);
    for (let i = 0; i < this.links; i++) { const w = WRAP.slice(i * 7, i * 7 + 7); this.wrap.setMatrixAt(i, m4.compose(p.set(w[0], w[1], w[2]), q.set(w[3], w[4], w[5], w[6]), one)); }
    this.chain = new THREE.InstancedMesh(l.geometry, dark, MOST); this.body = a.clone(); this.body.material = a.material.clone(); scene.add(this.chain, this.body);
    this.body.material.color.setRGB(.62, .60, .60); this.body.material.emissive.setRGB(.10, .85, .38); this.glow = .8;   // the tally of debts
    for (const o of [this.wrap, this.chain, this.body]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    this.grip = new THREE.Vector3(0.0181, 0.0799, -0.0); this.at = V(); this.end = null; this.vel = V(); this.d = V().set(0, -1, 0); this.out = 0; this.t = 0; this.k = 1; this.dark = dark;
  }
  show(on) { this.wrap.visible = this.chain.visible = this.body.visible = on; }

  /** Once per frame, after both fighters' poses are final. `f` is the fighter view (js/fighter.js). */
  update(dt, f) {
    this.hand.updateWorldMatrix(true, false); this.hand.localToWorld(this.at.copy(this.grip)); this.t += dt;
    const s = f && f.s, h = s && s.state === 'hook' && s.hook, fd = f ? f.faceDir : 1, hang = HANG * PITCH + REACH, A = this.at, E = this.end || (this.end = A.clone().addScaledVector(Y, -hang)), step = Math.min(dt, .033);
    let path = null, d = null, wrapped = 0; const tie = f && f.tether, ht = tie ? tie.t += dt : h ? h.t : 0;   // tether: a Seal has them by the leg (js/seals.js)
    // while it is out it is drawn heavier and catches more light, so it reads from the fight camera
    this.k += ((h || tie || (s && s.state === 'throw') ? BIG : f && f.motion && f.motion.arm ? 1.35 : this.rest || 1) - this.k) * (1 - Math.exp(-dt * (h ? 14 : 7))); const k_ = this.k, reach = REACH * k_, g = (k_ - 1) / (BIG - 1); this.dark.color.setRGB(.42 + g * .75, .54 + g * .85, .46 + g * .75); this.body.scale.setScalar(k_);
    this.glow += ((tie || (h && h.phase === 'drag') ? 3.2 : .8) - this.glow) * (1 - Math.exp(-dt * (h ? 30 : 2.2))); this.body.material.emissiveIntensity = this.glow;   // another debt collected
    if (h && h.phase === 'wind') {   // round once beside him, then let go low and forward
      const u = Math.min(1, h.t / HOOK.wind), e = u < .3 ? -.7 * Math.sin(u / .3 * Math.PI / 2) : -.7 + (7.4) * Math.pow((u - .3) / .7, 1.35), len = hang + .26 * u;
      d = V().set(Math.sin(e) * fd, -Math.cos(e), 0); E.copy(A).addScaledVector(d, len); if (E.y < .1) E.y = .1; d.copy(E).sub(A).normalize(); this.out = len; this.vel.set(0, 0, 0);
    } else if (h && h.phase === 'fly') {
      const to = V().set(f.x + fd * h.d, .07 + Math.abs(Math.sin(h.d * 5)) * .035, 0), k = Math.min(1, (h.t + .016) / .07); E.lerp(to, k); if (k >= 1) E.copy(to);
      d = V().set(fd, -.10, Math.sin(h.d * 7) * .10).normalize().lerp(this.d, 1 - k).normalize(); path = this.slack(A, E.clone().addScaledVector(d, -reach), .75 * (1 - h.d / 9), .07); this.out = E.distanceTo(A);
    } else if (((h && h.phase === 'drag') || (f && f.tether)) && f.foe && f.foe.bones.LeftFoot) {   // twice round the shin, and pulled tight
      const b = f.foe.bones, lo = b.LeftFoot.getWorldPosition(V()), hi = b.LeftLeg.getWorldPosition(V()), ax = hi.sub(lo), L = ax.length(); ax.normalize();
      const e1 = V().set(-fd, 0, 0).addScaledVector(ax, fd * ax.x).normalize(), e2 = V().crossVectors(ax, e1), R = .082 + .008 * k_, turns = 2.25 * Math.min(1, ht / .09 + .35), n = 40, on = [];
      for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * Math.PI * 2; on.push(lo.clone().addScaledVector(ax, L * (.40 - .28 * u)).addScaledVector(e1, Math.cos(a) * (R + u * .006)).addScaledVector(e2, Math.sin(a) * (R + u * .006))); }
      wrapped = Math.ceil(2 * Math.PI * R * turns / (PITCH * k_)); path = this.slack(A, on[0], .16 * Math.max(0, 1 - ht / .1), 0).concat(on.slice(1));
      d = V().set(fd * .35, -.75, .55).normalize(); E.copy(on[n]).addScaledVector(d, reach); if (E.y < .06) { E.y = .06; d.copy(E).sub(on[n]).normalize(); } this.out = A.distanceTo(on[0]); this.vel.set(0, 0, 0);
    } else if (s && s.state === 'throw' && s.grab && s.grab.hold && f.foe) {   // twice round their chest
      const b = f.foe.bones, lo = b.Spine.getWorldPosition(V()), hi = b.Neck.getWorldPosition(V()), ax = hi.sub(lo), L = ax.length(); ax.normalize();
      const e1 = V().set(-fd, 0, 0).addScaledVector(ax, fd * ax.x).normalize(), e2 = V().crossVectors(ax, e1), turns = 2.2 * Math.min(1, s.t / .24), n = 44, on = [];
      for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * Math.PI * 2; on.push(lo.clone().addScaledVector(ax, L * (.86 - .5 * u)).addScaledVector(e1, Math.cos(a) * .20 + .02).addScaledVector(e2, Math.sin(a) * .25)); }
      wrapped = Math.ceil(1.42 * turns / (PITCH * k_)); path = this.slack(A, on[0], 0, 0).concat(on.slice(1)); d = V().set(0, -1, .15).normalize(); E.copy(on[n]).addScaledVector(d, reach); if (E.y < .06) E.y = .06; this.out = 1; this.vel.set(0, 0, 0);
    } else if (f && f.motion && f.motion.arm) {   // the pose says where it points (js/signature.js)
      const m = f.motion.arm, was = E.clone(); this.armT = (this.armT || 0) + dt; d = m.d.clone().lerp(this.d, Math.max(0, 1 - this.armT / .07)); if (d.lengthSq() < .01) d.copy(m.d); d.normalize();
      const len = Math.max(m.l, .02 + reach); E.copy(A).addScaledVector(d, len); if (E.y < .06) { E.y = .06; d.copy(E).sub(A).normalize(); }
      this.out = Math.max(hang, len); if (dt) this.vel.copy(E).sub(was).divideScalar(Math.max(dt, .008)).clampLength(0, 5); path = [A, E.clone().addScaledVector(d, -reach)];
    } else {   // a heavy weight on a chain, reeled in if it is still out
      this.out = Math.max(hang, Math.min(this.out, 6) - PULL * dt); const len = this.out;
      for (let i = 0; i < 4 && step; i++) {
        const k = step / 4; this.vel.y -= 9.8 * k; this.vel.multiplyScalar(1 - 2.2 * k); p.copy(E); E.addScaledVector(this.vel, k);
        if (E.distanceTo(A) > len) E.sub(A).setLength(len).add(A); if (E.y < .06) E.y = .06; this.vel.copy(E).sub(p).divideScalar(k).clampLength(0, len > hang ? 16 : 6);
      }
      if (E.distanceTo(A) > len + .5) { E.copy(A).addScaledVector(Y, -hang); this.vel.set(0, 0, 0); this.out = hang; }   // a new round: he is somewhere else
      d = E.clone().sub(A); if (d.length() < .05) d.set(0, -1, 0); d.normalize();
      if (len > hang + .02) path = this.slack(A, E.clone().addScaledVector(d, -reach), .12, .03);
    }
    this.d.copy(d); if (!(f && f.motion && f.motion.arm)) this.armT = 0;
    const ring = path ? path[path.length - 1] : E.clone().addScaledVector(d, -reach); if (!path) path = [A, ring];
    this.lay(path, d);
    const far = Math.max(0, A.distanceTo(wrapped ? path[STEP] : path[path.length - 1]) + wrapped * PITCH * .6 - HANG * PITCH); this.wrap.count = Math.round(this.links - Math.min(1, far / 4.4) * (this.links - 8));   // what goes out comes off the arm
    // the anchor's own turn follows the hand, so it doesn't spin freely
    this.hand.getWorldQuaternion(q2); const x = V().copy(X).applyQuaternion(q2); if (Math.abs(x.dot(d)) > .9) x.set(0, 0, 1); x.addScaledVector(d, -x.dot(d)).normalize();
    if (h && h.phase === 'fly') { x.set(0, .25, 1).addScaledVector(d, -d.z - .25 * d.y).normalize(); }   // flat to the floor
    this.body.quaternion.setFromRotationMatrix(m4.makeBasis(x, d.clone().negate(), V().crossVectors(x, d).negate())); this.body.position.copy(ring).addScaledVector(d, RING * k_);
  }

  /** A hanging curve from a to b that never goes under the floor; `rip` ripples along it. */
  slack(a, b, sag, rip) {
    const out = [], mid = a.clone().lerp(b, .38); mid.y = Math.max(.03, mid.y - sag);
    for (let i = 0; i <= STEP; i++) { const u = i / STEP, v = V().copy(a).multiplyScalar((1 - u) * (1 - u)).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(b, u * u); const w = Math.sin(u * Math.PI) * rip; v.z += Math.sin(u * 15 - this.t * 26) * w; v.y = Math.max(.025, v.y + Math.cos(u * 11 - this.t * 30) * w * .5); out.push(v); }
    return out;
  }
  /** Links laid end to end along a path, counted from the anchor's end. */
  lay(path, d) {
    const P_ = PITCH * this.k, big = V().setScalar(this.k);
    const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].distanceTo(path[i - 1]));
    const L = cum[cum.length - 1], n = Math.min(MOST, Math.floor(L / P_) + 1), at = (x, o) => { let i = 1; while (i < cum.length - 1 && cum[i] < x) i++; return o.copy(path[i - 1]).lerp(path[i], (x - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])); };
    const a = V(), b = V(), t = V(), f = V().set(0, 0, 1), s = V();
    for (let i = 0; i < n; i++) {
      const x = L - (i + .25) * P_; at(x + .014 * this.k, a); at(x - .014 * this.k, b); t.copy(a).sub(b).normalize();
      f.addScaledVector(t, -f.dot(t)); if (f.lengthSq() < 1e-4) f.set(1, 0, 0).addScaledVector(t, -t.x); f.normalize(); s.crossVectors(t, f);
      q.setFromRotationMatrix(m4.makeBasis(t, f, s)).multiply(q2.setFromAxisAngle(X, i % 2 ? Math.PI / 2 : 0));
      this.chain.setMatrixAt(i, m4.compose(a.add(b).multiplyScalar(.5), q, big));
    }
    this.chain.count = n; this.chain.instanceMatrix.needsUpdate = true;
  }
}
