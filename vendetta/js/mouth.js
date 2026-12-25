// Talking faces. Each fighter's head has five small bones (jaw, upper and lower lip, two mouth corners).
// While a voice line plays, they follow that line's own recording: sound/lips.json holds, for every
// voice file, how open and how wide the mouth is 30 times a second (made by tools/lips.py).
// View only: the simulation never sees it.
import * as THREE from 'three';

const FPS = 30, B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let table = null;
/** file name -> { open: "…", wide: "…" }; loaded once, and a missing file just means a still mouth. */
export function lips() { return table || (table = fetch(new URL('../sound/lips.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}))); }
const at = (s, t) => { const x = t * FPS, i = Math.floor(x), v = k => k < 0 || k >= s.length ? 0 : B64.indexOf(s[k]) / 63; return v(i) + (v(i + 1) - v(i)) * (x - i); };

const GAIN = { Viper: 2.1, Havoc: 1, Siren: .9 };   // Viper's jaw works under cloth, so it moves a little more

export class Mouth {
  constructor(model, name = '') {
    const b = {}; model.traverse(o => { const m = o.isBone && o.name.match(/^mixamorig:?(Jaw|LipTop|LipLow|MouthL|MouthR)$/); if (m) b[m[1]] = o; });
    // the inside of a mouth is in shade, so it ignores the stage lights (the rim light would shine through the head)
    model.traverse(o => { if (o.isMesh && /Mouth$/.test(o.name)) { o.material = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb4b4b4, side: THREE.DoubleSide }); o.castShadow = o.receiveShadow = false; } });
    this.b = b.Jaw ? b : null; this.rest = {}; for (const k in b) this.rest[k] = b[k].position.clone();
    this.gain = GAIN[name[0] + name.slice(1).toLowerCase()] || 1;
    // lip offsets are given in metres; bones live in the skeleton's own units
    this.open = 0; this.wide = .5; this.effort = 0; this.line = null;
    lips();
  }

  /** Speak a recording. clock() returns seconds into it (null when it has ended or been stopped). */
  async say(file, clock) { const token = this.token = {}, l = (await lips())[file]; if (l && token === this.token) this.line = { l, clock }; }
  stop() { this.token = null; this.line = null; }
  /** A grunt of pain or effort with no recording to follow. */
  gasp(v = .5) { this.effort = Math.max(this.effort, v); }

  update(dt) {
    if (!this.b) return;
    let o = 0, w = .5;
    if (this.line) {
      const t = this.line.clock();
      if (t === null || t > this.line.l.open.length / FPS + .1) this.line = null;
      else { o = at(this.line.l.open, t + .03); w = at(this.line.l.wide, t + .03); }   // lips lead the sound slightly
    }
    this.effort = Math.max(0, this.effort - dt * 2.2); o = Math.max(o, this.effort * .8);
    this.open += (o - this.open) * (1 - Math.exp(-dt * (o > this.open ? 38 : 24))); this.wide += (w - this.wide) * (1 - Math.exp(-dt * 20));
    this.pose(this.open, this.wide);
  }

  /** open 0..1; wide 0 (rounded "oo") .. .5 (relaxed) .. 1 (spread "ee"). */
  pose(open, wide) {
    const b = this.b, r = this.rest, W = (wide - .5) * 2 * Math.min(1, open * 4), round = Math.max(0, -W), ee = Math.max(0, W), o = open * this.gain;
    b.Jaw.rotation.x = o * .235 * (1 - .35 * round - .3 * ee);
    const set = (k, x, y, z) => b[k].position.set(r[k].x + x, r[k].y + y, r[k].z + z);
    set('LipTop', 0, .0022 * o + .0012 * ee, .0035 * round);
    set('LipLow', 0, -.0012 * o - .0015 * ee, .0035 * round);
    const c = .0042 * ee - .0085 * round, dy = -.0045 * o + .0016 * ee, dz = .003 * round - .001 * ee;
    set('MouthL', -c, dy, dz); set('MouthR', c, dy, dz);
  }
}

/** Middle of the face, in the world. */
export const headOf = f => f.bones.Head.localToWorld(new THREE.Vector3(0, .05, .05));

/** Close-up for a talking shot. Guard stances stand side-on, so the speaker is turned three-quarters
 *  toward the lens first (undo it by resetting root.rotation.y). Returns camera position and target. */
export function closeUp(f) {
  f.root.updateMatrixWorld(true);
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(f.bones.Head.getWorldQuaternion(new THREE.Quaternion()));
  let turn = f.faceDir * .55 - Math.atan2(d.x, d.z); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  f.root.rotation.y += turn; f.root.updateMatrixWorld(true);
  const h = headOf(f); return { pos: [h.x + f.faceDir * .34, h.y + .03, h.z + .98], look: [h.x, h.y, h.z] };
}

const A = new THREE.Vector3(), W = new THREE.Vector3(), QA = new THREE.Quaternion(), QP = new THREE.Quaternion(), QI = new THREE.Quaternion();
/** Advance a talking fighter one frame, holding their eyes near the lens: the idle clip keeps its life,
 *  but the neck and head turn back toward `yaw` (0 = straight at the camera), and the body follows slowly. */
export function talkFrame(f, dt, yaw = f.faceDir * .55) {
  const N = f.bones.Neck, H = f.bones.Head;
  if (f.held) { N.quaternion.copy(f.held[0]); H.quaternion.copy(f.held[1]); }   // the mixer must find its own last pose
  f.mixer.update(dt); f.held = [N.quaternion.clone(), H.quaternion.clone()];
  f.root.updateMatrixWorld(true);
  A.set(0, 0, 1).applyQuaternion(H.getWorldQuaternion(QA)); W.set(Math.sin(yaw), -.03, Math.cos(yaw)).normalize();
  let err = yaw - Math.atan2(A.x, A.z); err = Math.atan2(Math.sin(err), Math.cos(err)); f.root.rotation.y += err * (1 - Math.exp(-dt * 1.6));
  QA.setFromUnitVectors(A, W); const ang = 2 * Math.acos(Math.min(1, Math.abs(QA.w))), k = .85 * Math.min(1, 1 / Math.max(ang, .001));
  for (const [b, s] of [[N, .4], [H, .6]]) {   // rotate each bone in world space by its share
    b.parent.getWorldQuaternion(QP); QI.identity().slerp(QA, k * s);
    b.quaternion.premultiply(QP).premultiply(QI).premultiply(QP.invert()); b.updateMatrixWorld(true);
  }
  f.mouth.update(dt);
}
/** Back to the plain animation after a talking shot. */
export function release(f) { if (f.held) { f.bones.Neck.quaternion.copy(f.held[0]); f.bones.Head.quaternion.copy(f.held[1]); f.held = null; } }
