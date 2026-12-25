// Movement layer on top of the animation clips (view only: the simulation, and so the opponent's screen,
// never sees any of this). It adds what separate clips can't:
//  - every change of move blends from the exact pose the body was in (no snapping);
//  - weight: the torso leans into acceleration, sways when idle, and whips back when struck;
//  - the struck fighter shudders during hit-stop;
//  - a trail follows the blade, spear, fist or foot while it is really moving fast.
import * as THREE from 'three';
import { STRIKES, THROWS, HOOKS, HOOKED, CASTS, sample } from './signature.js';
import { HOOK } from './sim/core.js';

const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const BLEND = { idle: .26, walk: .2, back: .2, block: .12, attack: .09, dash: .1, cast: .12, hit: .05, stun: .16, ko: .08, win: .4, crouch: .16, down: .07, getup: .14, throw: .08, thrown: .1, hook: .1, hooked: .06 };

export class Motion {
  constructor(f) {
    this.f = f; this.bones = [];
    f.model.traverse(o => { if (o.isBone) this.bones.push(o); });
    this.clean = this.bones.map(b => ({ q: b.quaternion.clone(), p: b.position.clone() }));
    this.from = this.bones.map(b => ({ q: b.quaternion.clone(), p: b.position.clone() }));
    this.hips = this.bones.indexOf(f.bones.Hips);
    this.blendT = 9; this.blendD = .1; this.fresh = true;
    this.lean = 0; this.leanV = 0; this.twist = 0; this.twistV = 0; this.vx = 0; this.t = Math.random() * 9; this.guard = null;
    this.spearI = this.bones.findIndex(b => b.name === 'SpearBone'); this.spear = this.bones[this.spearI] || null; this.ease = 0;
    this.duck = 0; this.reach = 0; this.baseY = f.model.position.y;
  }

  /** The state is about to change: remember the pose on screen and blend out of it. */
  enter(s) {
    if (!this.fresh) this.bones.forEach((b, i) => { this.from[i].q.copy(b.quaternion); this.from[i].p.copy(b.position); });
    this.blendT = this.fresh ? 9 : 0; this.blendD = BLEND[s.state] || .12;
    const back = -this.f.faceDir;
    if (s.state === 'hit' || s.state === 'ko') { const k = s.hitHeavy ? 1.5 : 1; this.leanV += back * 5.2 * k; this.twistV += (Math.random() < .5 ? -1 : 1) * 4.5 * k; }
    else if (s.state === 'down') { this.leanV += back * 6; this.twistV += (Math.random() < .5 ? -1 : 1) * 4; }
    else if (s.state === 'dash') this.leanV -= back * 2;
  }

  // The mixer skips bones whose clip value didn't change, so it must find its own last pose.
  before() { if (!this.fresh) this.bones.forEach((b, i) => { b.quaternion.copy(this.clean[i].q); b.position.copy(this.clean[i].p); }); }

  after(dt, frozen) {
    const f = this.f, s = f.s, B = this.bones;
    B.forEach((b, i) => { this.clean[i].q.copy(b.quaternion); this.clean[i].p.copy(b.position); });
    this.fresh = false;
    if (!frozen) this.blendT += dt;
    const u = Math.min(1, this.blendT / this.blendD);
    if (u < 1) {
      const k = 1 - u * u * (3 - 2 * u);
      B.forEach((b, i) => { b.quaternion.slerp(this.from[i].q, k); });
      if (this.hips >= 0) B[this.hips].position.lerp(this.from[this.hips].p, k);
      if (this.spear) this.spear.position.lerp(this.from[this.spearI].p, k);
    }
    if (!s) return;
    this.t += dt;
    // torso spring: target lean follows velocity and its change
    const h = Math.min(dt, .033), vx = f.mirror * (s.vx || 0), ax = (vx - this.vx) / Math.max(h, .008); this.vx = vx;
    let want = 0, sway = 0;
    if (s.state === 'walk' || s.state === 'back') want = THREE.MathUtils.clamp(vx * .035 + ax * .002, -.13, .13);
    else if (s.state === 'attack') want = f.faceDir * .07;
    else if (s.state === 'block') want = -f.faceDir * .05;
    else if (s.state === 'idle') sway = 1;
    if (this.guard !== null && s.guard < this.guard - 1 && s.state === 'block') this.leanV -= f.faceDir * 2.6;   // a blocked blow still pushes
    this.guard = s.guard;
    if (!frozen) for (let i = 0; i < 2; i++) {
      const d = h / 2;
      this.leanV += ((want - this.lean) * 150 - this.leanV * 17) * d; this.lean += this.leanV * d;
      this.twistV += (-this.twist * 150 - this.twistV * 15) * d; this.twist += this.twistV * d;
    }
    this.lean = THREE.MathUtils.clamp(this.lean, -.42, .42); this.twist = THREE.MathUtils.clamp(this.twist, -.4, .4);
    const br = Math.sin(this.t * 2.1) * .014 * sway, L = -this.lean, b = f.bones;
    if (Math.abs(this.lean) + Math.abs(this.twist) + sway > .002) {
      this.turnBone(b.Spine, L * .45, this.twist * .4);
      this.turnBone(b.Spine2 || b.Spine1, L * .55 + br * f.faceDir, this.twist * .6);
      this.turnBone(b.Head, -L * .55, -this.twist * .7);   // eyes stay on the opponent
    }
    f.model.position.set(0, this.baseY, 0); f.model.rotation.set(0, 0, 0);
    this.h = frozen ? 0 : h; this.stance(s);
    if (!this.signature(s)) this.shape(h, s, frozen);
    if (frozen && (s.state === 'hit' || s.state === 'ko' || s.state === 'down')) f.model.position.z = Math.sin(this.t * 190) * .022;   // shudder during hit-stop
  }

  /** A fighter whose hands rest somewhere the borrowed clips don't put them (js/fighters.js `stance`). */
  stance(s) {
    const f = this.f, S = f.def.stance; if (!S || f.acting || f.toss) return;
    const on = ['idle', 'walk', 'back', 'crouch', 'win'].includes(s.state) ? 1 : 0; this.st = (this.st ?? on) + (on - (this.st ?? on)) * (1 - Math.exp(-this.h * 16));
    if (this.st < .02) return;
    f.root.updateWorldMatrix(true, true);
    const b = f.bones, fd = f.faceDir, w = this.st, sw = Math.sin(this.t * 2.1) * .012 - this.duck * .3;
    for (const [n, v] of [['Left', S.lh], ['Right', S.rh]]) {
      const hand = b[n + 'Hand'], to = new THREE.Vector3(f.root.position.x + fd * v[0], v[1] + sw, fd * v[2]), from = hand.getWorldPosition(new THREE.Vector3());
      this.ik(b[n + 'Arm'], b[n + 'ForeArm'], hand, from.lerp(to, w), 0);
    }
  }

  /** A signature strike, a throw, or being thrown: the authored pose (js/signature.js) over the stance. */
  signature(s) {
    const f = this.f, name = f.def.name, b = f.bones; let p = null, k = 1; this.arm = null;
    if (f.toss) {   // a Seal is moving this body: height, turn and tip on top of the pose they fell in
      const q = f.toss; f.model.position.y = this.baseY + (q.up || 0); f.model.rotation.y = THREE.MathUtils.degToRad(q.yaw || 0);
      if (q.tip) { f.root.updateWorldMatrix(true, true); this.spin(b.Hips, q2.setFromAxisAngle(Z, f.faceDir * THREE.MathUtils.degToRad(q.tip))); }
      return true;
    }
    if (f.acting) { const a = f.acting; p = sample(a.keys, a.t); k = Math.min(1, a.t / .1, (a.dur - a.t) / .18); }
    else if (s.state === 'attack' && s.attack && STRIKES[name][s.attack.key]) {
      const t = s.anim.t; p = sample(STRIKES[name][s.attack.key], t); k = Math.min(1, t / .08, (p.end - t) / .12);
    } else if (s.state === 'throw' && s.grab) {
      const T = THROWS[name], held = s.grab.hold || s.grab.done, over = s.grab.done && s.grab.slip;
      if (!held && s.t > .2) return false;   // missed: the reach alone (shape)
      const keys = over ? T.after : T.me; let t = s.t;
      if (T.after && !over && (s.grab.done || !s.grab.slip)) t = Math.min(t, .13);   // no room behind them: hold on from the front
      p = sample(keys, t); k = Math.min(1, s.t / .08, Math.max(0, (.95 - s.t) / .12));
    } else if (s.state === 'cast' && CASTS[name] && CASTS[name][s.castClip]) { p = sample(CASTS[name][s.castClip], s.t); k = Math.min(1, s.t / .06, Math.max(0, (p.end - s.t) / .1));
    } else if (s.state === 'hook' && s.hook && HOOKS[name]) {
      const g = s.hook, H = HOOKS[name]; p = g.phase === 'drag' ? sample(H.drag, g.t) : g.phase === 'back' ? sample(H.back, g.t) : sample(H.cast, (g.phase === 'fly' ? HOOK.wind : 0) + g.t);
      if (this.hs && s.t > .05) { const e = 1 - Math.exp(-this.h * 34), o = this.hs, m = (a, c) => Array.isArray(c) ? c.map((x, i) => a[i] + (x - a[i]) * e) : a + (c - a) * e; for (const q in p) if (o[q] !== undefined) p[q] = m(o[q], p[q]); }   // no jump between phases
      this.hs = p; k = Math.min(1, s.t / .08);
    } else if (s.state === 'hooked') { p = sample(HOOKED, s.t); k = Math.min(1, s.t / .06);
    } else if (s.state === 'thrown' && f.foe) {
      const n = f.foe.def.name, T = THROWS[n], q = sample(T.them, f.foe.s.t); f.slammed = !!T.lie;
      f.model.position.y = this.baseY + q.up; f.model.position.z = q.fwd * -1;   // their own forward is towards the thrower
      f.root.updateWorldMatrix(true, true);
      this.spin(b.Hips, q2.setFromAxisAngle(Z, f.faceDir * THREE.MathUtils.degToRad(q.tip)));
      return true;
    }
    if (!p) return false;
    const e = Math.max(0, k), w = e * e * (3 - 2 * e), D = THREE.MathUtils.degToRad, fd = f.faceDir, th = D(p.yaw), c = Math.cos(th), sn = Math.sin(th), R = f.root.position;
    this.duck = 0;
    f.root.updateWorldMatrix(true, true);
    // body: spin on the spot, then shift, tip and bend
    f.model.rotation.y = -th; f.model.position.y = this.baseY + p.dy * w; f.model.position.z = p.dx * w;
    f.root.updateWorldMatrix(true, true);
    const fwd = v2.set(fd, 0, 0).applyAxisAngle(Y, -th).clone(), side = new THREE.Vector3().crossVectors(fwd, Y);   // side: the fighter's right
    if (p.al && p.ad) this.arm = { d: new THREE.Vector3().addScaledVector(fwd, p.ad[0]).addScaledVector(side, p.ad[2]).setY(p.ad[1]).normalize(), l: p.al };   // js/anchor.js
    const tip = (bone, deg, axis) => { if (bone && deg) { this.spin(bone, q2.setFromAxisAngle(axis, D(deg))); bone.updateWorldMatrix(false, true); } };
    const down = side.clone().negate();   // turning about this tips the body forward
    tip(b.Hips, p.pitch * w, down);
    tip(b.Spine, p.lean * w * .5, down); tip(b.Spine2 || b.Spine1, p.lean * w * .5, down);
    tip(b.Spine, -p.twist * w * .4, Y); tip(b.Spine2 || b.Spine1, -p.twist * w * .6, Y);
    tip(b.Head, -(p.lean + p.pitch) * w * .7, down); tip(b.Head, p.twist * w * .7, Y);
    const at = v => new THREE.Vector3(R.x, 0, R.z).addScaledVector(fwd, v[0] + p.dx).addScaledVector(side, v[2]).setY(v[1]);
    const foot = (n, v) => { const F = b[n + 'Foot'], rot = F.getWorldQuaternion(new THREE.Quaternion()), from = F.getWorldPosition(new THREE.Vector3()); if (!v) return; this.ik(b[n + 'UpLeg'], b[n + 'Leg'], F, from.lerp(at(v), w), fd); if (v[1] < .3) this.setWorld(F, rot); };
    foot('Left', p.lf); foot('Right', p.rf);
    let L = p.lh && at(p.lh), H = p.rh && at(p.rh);
    if (p.sc && this.spear) {   // the spear first, then both hands on the shaft
      const S = this.spear, o = f.trail && f.trail.wep.RightHand; if (!o) return true;
      const ends = () => { S.updateWorldMatrix(true, true); return o.ends.map(q => o.o.localToWorld(q.clone())); };
      if (this.tipEnd === undefined) this.tipEnd = Trail.tip(o.o);
      let E = ends(), dir = E[this.tipEnd].clone().sub(E[1 - this.tipEnd]).normalize();
      const want = new THREE.Vector3().addScaledVector(fwd, p.sd[0]).addScaledVector(side, p.sd[2]).setY(p.sd[1]).normalize();
      this.spin(S, q2.setFromUnitVectors(dir, dir.clone().lerp(want, w).normalize())); E = ends();
      const mid = E[0].clone().add(E[1]).multiplyScalar(.5), to = mid.clone().lerp(at(p.sc), w), P = S.getWorldPosition(new THREE.Vector3()).add(to).sub(mid);
      S.position.copy(S.parent.worldToLocal(P)); E = ends(); dir = E[this.tipEnd].clone().sub(E[1 - this.tipEnd]).normalize();
      const m = E[0].clone().add(E[1]).multiplyScalar(.5); L = m.clone().addScaledVector(dir, .2); H = m.clone().addScaledVector(dir, -.28);
    }
    const hand = (n, v) => { if (!v) return; const h = b[n + 'Hand'], from = h.getWorldPosition(new THREE.Vector3()); this.ik(b[n + 'Arm'], b[n + 'ForeArm'], h, from.lerp(v, w), 0); };
    hand('Left', L); hand('Right', H);
    return true;
  }

  /** Body shapes the clips don't have: a crouch, the low line of a sweep, the hop of an overhead, a grab. */
  shape(h, s, frozen) {
    const f = this.f, b = f.bones, key = s.state === 'attack' && s.attack ? s.attack.key : '', hold = f.slow && f.lastState === 'attack';
    const mv = key && f.def.moves[key], t = key ? s.anim.t : 0, hit = mv ? s.attack.mv.hits[0] : 0;
    let want = s.state === 'crouch' || s.low ? 1 : 0, hop = 0, foot = 0;
    if (key === 'sweep') { want = 1; const d = (t - hit) / mv.speed; foot = Math.max(0, 1 - Math.max(0, Math.abs(d) - .1) / .16); }
    if (key === 'overhead') { const u = (t - hit) / mv.speed + .3; hop = u > 0 && u < .36 ? Math.sin(u / .36 * Math.PI) * .32 : 0; }
    if (!frozen && !hold) this.duck += (want - this.duck) * (1 - Math.exp(-h * (want ? 20 : 13)));
    const g = s.state === 'throw' ? (s.t < .36 || (s.grab && s.grab.hold) ? 1 : 0) : 0;
    if (!frozen) this.reach += (g - this.reach) * (1 - Math.exp(-h * 22));
    const lift = s.state === 'thrown' ? Math.min(1, s.t / .3) * .16 : 0, k = this.duck, d = k * .36;
    f.model.position.y = this.baseY + hop + lift;
    if (k > .01 && b.LeftFoot && b.RightFoot) {
      f.root.updateWorldMatrix(true, true);
      const legs = [['LeftUpLeg', 'LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg', 'RightFoot']].map(l => l.map(n => b[n]));
      const at = legs.map(l => l[2].getWorldPosition(new THREE.Vector3())), rot = legs.map(l => l[2].getWorldQuaternion(new THREE.Quaternion()));
      f.model.position.y -= d;
      this.turnBone(b.Spine, -f.faceDir * k * .3, 0); this.turnBone(b.Head, f.faceDir * k * .22, 0);
      f.model.updateWorldMatrix(false, true);
      legs.forEach((l, i) => {
        if (i === 1 && key === 'sweep' && foot > 0) { at[1].y += (.17 - at[1].y) * foot; at[1].x += f.faceDir * .1 * foot; }
        const side = i ? .06 : -.06; at[i].x += f.faceDir * side * k;
        this.ik(l[0], l[1], l[2], at[i], f.faceDir); this.setWorld(l[2], rot[i]);
      });
    }
    if (this.reach > .02 && f.foe) {   // both hands go to the opponent's chest
      f.root.updateWorldMatrix(true, true);
      const c = f.foe.bones.Spine2 || f.foe.bones.Spine1, o = c.getWorldPosition(new THREE.Vector3());
      for (const [n, z] of [['Left', 1], ['Right', -1]]) {
        const hand = b[n + 'Hand'], from = hand.getWorldPosition(new THREE.Vector3()), side = z * f.faceDir;
        const to = new THREE.Vector3(o.x - f.faceDir * .14, o.y + .04, o.z + side * -.13);
        this.ik(b[n + 'Arm'], b[n + 'ForeArm'], hand, from.lerp(to, this.reach), 0);
      }
    }
  }

  /** Two-bone reach: bend `mid` and swing `up` so `end` lands on `to`. knee: which way a straight leg folds. */
  ik(up, mid, end, to, knee) {
    const A = up.getWorldPosition(new THREE.Vector3()), M = mid.getWorldPosition(new THREE.Vector3()), E = end.getWorldPosition(new THREE.Vector3());
    const la = A.distanceTo(M), lb = M.distanceTo(E), d = THREE.MathUtils.clamp(A.distanceTo(to), Math.abs(la - lb) + .02, la + lb - .004);
    const u = M.clone().sub(A), v = E.clone().sub(M), ax = new THREE.Vector3().crossVectors(u, v);
    if (ax.length() < .02 * la * lb) ax.set(0, 0, knee ? -knee : 1); ax.normalize();
    const now = u.angleTo(v), bend = Math.PI - Math.acos(THREE.MathUtils.clamp((la * la + lb * lb - d * d) / (2 * la * lb), -1, 1));
    this.spin(mid, q2.setFromAxisAngle(ax, bend - now)); up.updateWorldMatrix(false, true);
    end.getWorldPosition(E); this.spin(up, q2.setFromUnitVectors(E.sub(A).normalize(), v1.copy(to).sub(A).normalize())); up.updateWorldMatrix(false, true);
  }
  spin(bone, q) { bone.parent.getWorldQuaternion(q1); bone.quaternion.premultiply(q1).premultiply(q).premultiply(q1.invert()); }
  setWorld(bone, q) { bone.parent.getWorldQuaternion(q1); bone.quaternion.copy(q1.invert().multiply(q)); }

  /** Rotate a bone in world space: lean about the stage's depth axis, twist about vertical. */
  turnBone(bone, lean, twist) {
    if (!bone || !bone.parent) return;
    bone.parent.getWorldQuaternion(q1);
    q2.setFromAxisAngle(Z, lean); if (twist) q2.multiply(new THREE.Quaternion().setFromAxisAngle(Y, twist));
    bone.quaternion.premultiply(q1).premultiply(q2).premultiply(q1.invert());
  }
}

const N = 40;
export class Trail {
  constructor(f, scene) {
    this.f = f; this.pts = []; this.last = null; this.wep = {};
    f.model.updateWorldMatrix(true, true);
    f.model.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && /Blade|Spear/i.test(o.name)) this.wep[/_L/.test(o.name) ? 'LeftHand' : 'RightHand'] = { o, ends: Trail.ends(o) }; });
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 6); this.al = new Float32Array(N * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.al, 2));
    const I = []; for (let i = 1; i < N; i++) { const b = i * 2 - 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } g.setIndex(I);
    const col = new THREE.Color(f.def.color).lerp(new THREE.Color(1, 1, 1), .35);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: col } },
      vertexShader: 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform vec3 c;void main(){float e=v.y*v.y;gl_FragColor=vec4(mix(c,vec3(1.),e*e*.7)*(e*.8+pow(v.y,8.)*.35)*v.x,1.);}',
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** The player's unlocked trail colour (js/profile.js). */
  tint(hex) { if (hex) this.mesh.material.uniforms.c.value.set(hex).lerp(new THREE.Color(1, 1, 1), .2); }
  /** Which of the two ends is the blade: the heavier end of a spear has more vertices. */
  static tip(o) {
    const [p, q] = Trail.ends(o), a = o.geometry.attributes.position, v = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const dp = v.distanceTo(p), dq = v.distanceTo(q), l = p.distanceTo(q) * .2; if (dp < l) n--; else if (dq < l) n++; }
    return n > 0 ? 1 : 0;
  }
  static ends(o) {   // the two ends of the weapon along its long axis, in its own space
    const g = o.geometry; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const ax = s.x > s.y && s.x > s.z ? 'x' : s.y > s.z ? 'y' : 'z', p = c.clone(), q = c.clone(); p[ax] = b.min[ax]; q[ax] = b.max[ax]; return [p, q];
  }
  update(dt) {
    const f = this.f, s = f.s; for (const p of this.pts) p.t += dt; while (this.pts.length && this.pts[0].t > .15) this.pts.shift();
    const mv = s && s.state === 'attack' && f.def.moves[s.attack.key];
    if (mv && dt > 0) {
      const hand = f.bones[mv.bone], up = hand && hand.parent; let tip, base; const w = this.wep[mv.bone];
      if (hand) {
        hand.updateWorldMatrix(true, true);
        if (w) {
          const [a, b] = w.ends.map(e => w.o.localToWorld(e.clone())), h = hand.getWorldPosition(v1);
          const far = /Spear/i.test(w.o.name) ? (a.x - b.x) * f.faceDir > 0 : a.distanceTo(h) > b.distanceTo(h);
          tip = far ? a : b; base = tip.clone().lerp(far ? b : a, /Spear/i.test(w.o.name) ? .3 : .7);
        } else { const h = hand.getWorldPosition(v1), e = up.getWorldPosition(v2), d = h.clone().sub(e).normalize(); tip = h.clone().addScaledVector(d, .1); base = h.clone().addScaledVector(d, -.12); }
        const sp = this.last ? tip.distanceTo(this.last) / dt : 0; this.last = tip.clone();
        const a = THREE.MathUtils.clamp((sp - 3) / 6, 0, 1); if (sp < 60 && (a > 0 || this.pts.length)) this.pts.push({ tip, base, a, t: 0 });
      }
    } else this.last = null;
    const n = this.pts.length; this.mesh.visible = n > 2; if (n < 3) return;
    const cr = new THREE.CatmullRomCurve3(this.pts.map(p => p.tip)), cb = new THREE.CatmullRomCurve3(this.pts.map(p => p.base));
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), k = u * (n - 1), j = Math.min(n - 2, k | 0), m = k - j, A = this.pts[j], B = this.pts[j + 1];
      cr.getPoint(u, v1); cb.getPoint(u, v2); const al = (A.a * (1 - A.t / .15)) * (1 - m) + (B.a * (1 - B.t / .15)) * m;
      this.pos.set([v2.x, v2.y, v2.z, v1.x, v1.y, v1.z], i * 6); this.al.set([al * u, 0, al * u, 1], i * 4);
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.a.needsUpdate = true;
  }
}
