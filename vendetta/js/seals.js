// Vendetta Seals: the finishers a winner can play after the last KO (view only: the match is already decided).
// Seal 0 is every fighter's first one; the other two are unlocked by challenges (js/profile.js holds names and rules).
// Body poses are key lists in the same space as js/signature.js. Nobody bleeds: bodies sink, freeze, fly or float.
import * as THREE from 'three';
import { STRIKES, CASTS } from './signature.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), ease = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k));
const COL = { VIPER: 0xffb347, HAVOC: 0x88bbff, SIREN: 0x3fd6e0, GALLOWS: 0x57e08c };

const LUNGE = [
  { t: 0, dy: -.1, lean: 14, twist: 0, lh: [.5, 1.1, -.35], rh: [-.2, 1.2, .5], lf: [.38, .09, -.14], rf: [-.45, .09, .2] },
  { t: .14, dy: -.24, lean: 30, twist: -28, lh: [-.2, 1.0, -.5], rh: [.75, 1.05, .1], lf: [.5, .09, -.16], rf: [-.55, .12, .2] },
  { t: 3, dy: -.24, lean: 30, twist: -28, lh: [-.25, .95, -.55], rh: [.75, 1.0, .15], lf: [.5, .09, -.16], rf: [-.55, .12, .2] },
];
const SHEATHE = [
  { t: 0, dy: -.3, lean: 30, twist: -28, lh: [-.25, .95, -.55], rh: [.75, 1.0, .15], lf: [.5, .09, -.16], rf: [-.55, .1, .2] },
  { t: .5, dy: -.28, lean: 26, twist: -20, lh: [-.3, .9, -.6], rh: [.6, .95, .3], lf: [.5, .09, -.16], rf: [-.55, .1, .2] },
  { t: .95, dy: -.02, lean: -2, twist: 0, lh: [.12, .85, -.4], rh: [.12, .85, .42], lf: [.16, .09, -.13], rf: [-.16, .09, .14] },
  { t: 2.2, dy: 0, lean: -3, twist: 0, lh: [.1, .85, -.4], rh: [.1, .85, .42], lf: [.16, .09, -.13], rf: [-.16, .09, .14] },
];
const LEAP = [
  { t: 0, dy: 0, lean: 0, pitch: 0, lh: [.5, 1.3, -.22], rh: [.1, 1.45, .28], lf: [.27, .17, -.12], rf: [-.33, .15, .08] },
  { t: .22, dy: -.36, lean: 30, pitch: 4, lh: [-.1, .8, -.4], rh: [-.1, .8, .4], lf: [.3, .17, -.16], rf: [-.36, .15, .14] },
  { t: .5, dy: .62, lean: -18, pitch: -8, lh: [-.1, 2.45, -.12], rh: [-.1, 2.45, .12], lf: [.3, .8, -.18], rf: [-.25, .6, .16] },
  { t: .66, dy: .7, lean: -20, pitch: -4, lh: [-.12, 2.6, -.1], rh: [-.12, 2.6, .1], lf: [.35, .9, -.18], rf: [-.3, .7, .16] },
  { t: .84, dy: -.42, lean: 58, pitch: 14, lh: [.72, .16, -.12], rh: [.72, .16, .12], lf: [.42, .17, -.26], rf: [-.45, .15, .24] },
  { t: 1.5, dy: -.4, lean: 52, pitch: 12, lh: [.7, .18, -.13], rh: [.7, .18, .13], lf: [.42, .17, -.26], rf: [-.45, .15, .24] },
  { t: 2.2, dy: 0, lean: -4, pitch: 0, lh: [.25, .95, -.5], rh: [.25, .95, .5], lf: [.27, .17, -.16], rf: [-.33, .15, .14] },
];
const CALL = [
  { t: 0, dy: 0, lean: 0, lh: [.5, 1.3, -.22], rh: [.1, 1.45, .28], lf: [.27, .17, -.14], rf: [-.33, .15, .12] },
  { t: .3, dy: -.12, lean: 10, lh: [.2, 1.0, -.45], rh: [.2, 1.0, .45], lf: [.27, .17, -.2], rf: [-.33, .15, .2] },
  { t: .6, dy: .02, lean: -14, lh: [.05, 2.15, -.5], rh: [.05, 2.15, .5], lf: [.27, .17, -.2], rf: [-.33, .15, .2] },
  { t: 1.35, dy: .03, lean: -16, lh: [0, 2.2, -.52], rh: [0, 2.2, .52], lf: [.27, .17, -.2], rf: [-.33, .15, .2] },
  { t: 1.5, dy: -.2, lean: 26, lh: [.7, .9, -.3], rh: [.7, .9, .3], lf: [.35, .17, -.2], rf: [-.38, .15, .2] },
  { t: 2.3, dy: 0, lean: 0, lh: [.3, 1.0, -.45], rh: [.3, 1.0, .45], lf: [.27, .17, -.16], rf: [-.33, .15, .14] },
];
const LIFT = [
  { t: 0, dy: 0, lean: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.36, .09, -.12], rf: [-.4, .09, .17] },
  { t: .3, dy: -.2, lean: 22, sc: [.45, .7, .08], sd: [.95, -.3, 0], lf: [.36, .09, -.15], rf: [-.4, .09, .2] },
  { t: .75, dy: .02, lean: -8, sc: [.3, 1.3, .08], sd: [.5, .86, 0], lf: [.3, .09, -.13], rf: [-.36, .09, .17] },
  { t: 1.6, dy: .03, lean: -10, sc: [.28, 1.36, .08], sd: [.35, .93, 0], lf: [.3, .09, -.13], rf: [-.36, .09, .17] },
  { t: 1.85, dy: -.2, lean: 24, sc: [.48, .8, .08], sd: [.95, -.3, 0], lf: [.38, .09, -.15], rf: [-.42, .09, .2] },
  { t: 2.5, dy: 0, lean: 0, sc: [.2, 1.0, .25], sd: [.05, 1, 0], lf: [.16, .09, -.13], rf: [-.18, .09, .14] },
];
const PIERCE = [
  { t: 0, dy: 0, lean: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.36, .09, -.12], rf: [-.4, .09, .17] },
  { t: .3, dy: -.05, lean: 8, sc: [.4, 1.0, .08], sd: [.9, .2, 0], lf: [.36, .09, -.12], rf: [-.4, .09, .17] },
  { t: .85, dy: .04, lean: -14, sc: [.1, 1.55, .1], sd: [.62, -.78, 0], lf: [.3, .09, -.14], rf: [-.38, .09, .18] },
  { t: 1.05, dy: .05, lean: -16, sc: [.06, 1.6, .1], sd: [.6, -.8, 0], lf: [.3, .09, -.14], rf: [-.38, .09, .18] },
  { t: 1.17, dy: -.28, lean: 36, sc: [.6, .75, .06], sd: [.66, -.75, 0], lf: [.48, .09, -.16], rf: [-.46, .09, .2] },
  { t: 1.6, dy: -.26, lean: 32, sc: [.58, .77, .06], sd: [.66, -.75, 0], lf: [.48, .09, -.16], rf: [-.46, .09, .2] },
  { t: 2.3, dy: 0, lean: 0, sc: [.2, 1.0, .25], sd: [.05, 1, 0], lf: [.16, .09, -.13], rf: [-.18, .09, .14] },
];

const FEET = { lf: [.42, .12, -.15], rf: [-.42, .12, .17] };
const KEEL = [   // caught by the leg, over his head to one side, and back over to the other
  { t: 0, dy: 0, lean: 0, twist: 0, lh: [.4, 1.28, -.16], rh: [-.02, .97, .4], ...FEET },
  { t: .22, dy: -.2, lean: 12, twist: 36, lh: [.5, 1.12, -.22], rh: [-.34, .92, .5] },
  { t: .4, dy: -.28, lean: 34, twist: -24, lh: [0, 1, -.46], rh: [.72, .78, .14] },
  { t: .62, dy: -.3, lean: -6, twist: 0, lh: [.5, .9, -.06], rh: [.5, .94, .12] },
  { t: .9, dy: .03, lean: -14, lh: [.12, 1.98, -.1], rh: [.12, 2.04, .12] },
  { t: 1.14, dy: -.36, lean: 46, lh: [.56, .56, -.1], rh: [.56, .58, .12] },
  { t: 1.42, dy: -.33, lean: 38, lh: [.52, .66, -.1], rh: [.52, .68, .12] },
  { t: 1.68, dy: .03, lean: -14, lh: [.12, 1.98, -.1], rh: [.12, 2.04, .12] },
  { t: 1.92, dy: -.38, lean: 48, lh: [.58, .52, -.1], rh: [.58, .54, .12] },
  { t: 2.3, dy: -.34, lean: 40, lh: [.54, .62, -.1], rh: [.54, .64, .12] },
  { t: 2.8, dy: 0, lean: 0, lh: [.4, 1.28, -.16], rh: [-.02, .97, .4] },
];
const SOUND = [   // he swings it over his head like a lead line, lets it down, and something answers
  { t: 0, dy: 0, lean: 0, twist: 0, lh: [.4, 1.28, -.16], rh: [-.02, .97, .4], ...FEET, ad: [0, -1, .02], al: .34 },
  { t: .22, dy: -.04, lean: -6, lh: [.4, 1.2, -.3], rh: [.06, 1.98, .18], ad: [-1, .25, .2], al: .7 },
  { t: .36, dy: -.02, lean: -8, lh: [.4, 1.2, -.3], rh: [.06, 2.02, .18], ad: [.1, .25, -1], al: .8 },
  { t: .5, dy: -.02, lean: -8, lh: [.4, 1.2, -.3], rh: [.06, 2.02, .18], ad: [1, .25, .1], al: .85 },
  { t: .64, dy: -.02, lean: -8, lh: [.4, 1.2, -.3], rh: [.06, 2.02, .18], ad: [.1, .25, 1], al: .85 },
  { t: .78, dy: 0, lean: -12, lh: [.2, 1.7, -.2], rh: [.04, 2.08, .16], ad: [-.5, .9, .1], al: .8 },
  { t: 1.0, dy: -.32, lean: 40, lh: [.52, .7, -.12], rh: [.56, .72, .14], ad: [.7, -.8, 0], al: .8 },
  { t: 1.3, dy: -.3, lean: 34, lh: [.5, .74, -.12], rh: [.54, .78, .14], ad: [.7, -.8, 0], al: .8 },
  { t: 1.55, dy: -.4, lean: 20, lh: [.34, .6, -.12], rh: [.32, .6, .16], ad: [.6, -1, 0], al: .5 },
  { t: 2.2, dy: -.36, lean: 16, lh: [.34, .64, -.12], rh: [.32, .64, .16], ad: [.6, -1, 0], al: .5 },
  { t: 2.7, dy: 0, lean: 0, lh: [.4, 1.28, -.16], rh: [-.02, .97, .4], ad: [0, -1, .02], al: .34 },
];
/** A ship's anchor and its chain, many times his own: his iron, made of green light. */
function ghostAnchor(w) {
  const g = new THREE.Group(), K = 8.5, mat = new THREE.MeshStandardMaterial({ color: 0x2c5a48, emissive: 0x1fae66, emissiveIntensity: .16, roughness: .38, metalness: .55, normalMap: w.anchor.body.material.normalMap, transparent: true, opacity: .93 });
  const a = new THREE.Mesh(w.anchor.body.geometry, mat), n = 22, c = new THREE.InstancedMesh(w.anchor.chain.geometry, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) c.setMatrixAt(i, m.compose(V(0, (.01 + i * .0355) * K), q.setFromEuler(e.set(0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2, 'YXZ')), V(K, K, K)));
  a.scale.setScalar(K); a.frustumCulled = c.frustumCulled = false; g.add(a, c); w.root.parent.add(g);
  a.geometry.computeBoundingBox(); g.tall = -a.geometry.boundingBox.min.y * K; g.mat = mat; g.gone = () => { g.removeFromParent(); mat.dispose(); c.dispose(); };
  return g;
}

/** Turn a body to ice: clear pale material over the whole model. */
function freeze(f) {
  f.model.traverse(o => { if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color: 0x9fdcec, roughness: .12, metalness: .25, emissive: 0x0f5a70, emissiveIntensity: .55, normalMap: o.material.normalMap || null }); });
}

/** Play seal `n` of winner w on loser l. Returns how long the match should wait before the result screen. */
export function playSeal({ combat, arena, sound = () => {}, onLand = () => {} }, w, l, n) {
  const name = w.def.name, col = COL[name], fx = combat.vfx, dir = Math.sign(l.x - w.x) || 1, body = () => { const h = l.bones.Hips && l.bones.Hips.getWorldPosition(V(0, 0)); return h || V(l.x, .3); };
  const x0 = w.x, slide0 = w.slide || 0, at = (t, fn) => combat.later(t, fn), hit = (amp = .18, t = .4) => { arena.flash(); arena.shake(amp, t); sound('ko_slam'); };
  // walk, dash or leap to a spot `gap` short of the body (negative: past it)
  const goto = (t, dur, gap, from = null) => { let a = 0, b = 0, on = false; at(t, () => combat.tween(dur, k => { if (!on) { on = true; a = from === null ? w.slide || 0 : from; b = slide0 + body().x - dir * gap - x0; } w.slide = a + (b - a) * ease(k); })); };
  const pose = (keys, dur) => w.act(keys, dur), toss = (t, dur, fn) => at(t, () => combat.tween(dur, k => { l.toss = fn(k); }));
  w.faceHold = dir;

  if (name === 'VIPER' && n === 1) {            // the floor turns to sand under them
    pose(STRIKES.VIPER.sig1, 1.2); goto(0, .3, 1.5);
    for (let i = 0; i < 11; i++) at(.25 + i * .13, () => { const b = body(), a = i * 1.9, r = 1.1 - i * .07; fx.smoke(V(b.x + Math.cos(a) * r, .1, Math.sin(a) * r * .6), 0xc79a5c, 6, { size: .5, up: .35, spread: 1, life: 1, alpha: .38, flat: true }); });
    at(.35, () => { sound('viper_dust'); fx.dust(V(body().x, .2), dir); arena.shake(.05, 1.3); });
    toss(.55, 1.35, k => ({ up: -1.5 * k * k * (.4 + .6 * k), yaw: 200 * k * k }));
    at(1.85, () => { l.hide(); const b = V(w.x + dir * 1.5, .1); fx.dust(b, dir); fx.dust(b, -dir); fx.shockwave(V(b.x, .02), col, 2.4); hit(.14, .35); onLand(); });
    return 3.6;
  }
  if (name === 'VIPER' && n === 2) {            // there and back, six times, before they fall
    pose(LUNGE, 1.3); const step = .17;
    toss(.05, .3, k => ({ up: .75 * ease(k), yaw: 0 }));
    for (let i = 0; i < 6; i++) {
      const t = .12 + i * step, side = i % 2 ? -1 : 1;
      at(t, () => { w.faceHold = dir * side; fx.speedTrail(w, dir * side, col, step); sound('viper_bladedash'); });
      goto(t, step * .85, -1.5 * side);
      at(t + step * .5, () => { const b = body(); fx.slash(V(b.x, .75 + (i % 3) * .25), dir * side, i % 2 ? 0xffe2b0 : col); fx.streaks(V(b.x, .95), col, 12, 7, .35, 1); arena.shake(.05, .1); l.toss = { up: .75 + (i % 2 ? .1 : 0), yaw: 25 * side }; });
    }
    at(1.2, () => { pose(SHEATHE, 2); goto(0, .16, -1.7); w.faceHold = dir; });
    at(2.05, () => { const b = body(); for (let i = 0; i < 4; i++) at(i * .04, () => fx.slash(V(b.x, .7 + i * .2), i % 2 ? dir : -dir, col)); fx.flare(b, col, 3.4, .3); fx.streaks(b, col, 50, 10, .6, 2); hit(.2, .4); onLand(); });
    toss(2.1, .28, k => ({ up: .75 * (1 - k * k), yaw: 0 }));
    at(2.38, () => { l.toss = null; fx.dust(V(body().x, .1), dir); arena.shake(.08, .2); });
    return 3.8;
  }
  if (name === 'HAVOC' && n === 1) {            // up, and straight down beside them
    pose(LEAP, 2.2); goto(.22, .6, .95); at(.2, () => { fx.smoke(V(w.x, .1), 0x8a8f9c, 8, { size: .5, up: .3, spread: 1.4, life: .8, alpha: .35, flat: true }); sound('havoc_stunwave'); });
    at(.84, () => { const b = body(); fx.shockwave(V(b.x, .02), col, 5); fx.smoke(V(b.x, .12), 0x7d8290, 18, { size: .75, up: .9, spread: 1.8, life: 1.6, alpha: .42, flat: true }); fx.streaks(V(b.x, .15), 0xbfc6d6, 60, 9, .8, 5); fx.flare(V(b.x, .5), col, 3.6, .3); hit(.3, .7); onLand(); });
    toss(.86, .85, k => ({ up: 1.05 * 4 * k * (1 - k), yaw: 160 * k, tip: 60 * Math.sin(k * Math.PI) }));
    at(1.71, () => { l.toss = { up: 0, yaw: 160 }; const b = body(); fx.smoke(V(b.x, .1), 0x7d8290, 10, { size: .5, up: .3, spread: 1.5, life: 1, alpha: .35, flat: true }); arena.shake(.12, .25); });
    return 3.6;
  }
  if (name === 'HAVOC' && n === 2) {            // the storm walks across the arena to them
    pose(CALL, 2.3); at(.2, () => { fx.electrify(w, col, 1.1); sound('havoc_stunwave'); });
    toss(.55, .8, k => ({ up: 1.05 * ease(k), yaw: 40 * k }));
    for (let i = 0; i < 4; i++) at(.5 + i * .19, () => { const b = body(); combat.bolt(b.x + (i % 2 ? 1 : -1) * (2.6 - i * .6)); arena.shake(.07, .15); sound('havoc_lightning'); });
    at(.7, () => fx.electrify(l, col, .9));
    at(1.48, () => { const b = body(); combat.bolt(b.x); fx.flare(V(b.x, 1.1), col, 4.5, .35); fx.shockwave(V(b.x, .02), col, 4); fx.streaks(V(b.x, 1), col, 60, 10, .6, 3); sound('havoc_lightning'); hit(.26, .6); onLand(); });
    toss(1.5, .22, k => ({ up: 1.05 * (1 - k * k), yaw: 40 })); at(1.74, () => { l.toss = { up: 0, yaw: 40 }; fx.electrify(l, col, 1.2); });
    return 3.8;
  }
  if (name === 'SIREN' && n === 1) {            // the tide lifts them, turns them over and lets go
    pose(LIFT, 2.5); goto(0, .3, 1.9);
    at(.35, () => { const b = body(); fx.heal({ x: b.x }, col); sound('siren_heal'); fx.splash(V(b.x, .1), 40, 4); });
    at(.9, () => fx.heal({ x: body().x }, col));
    for (let i = 0; i < 9; i++) at(.5 + i * .14, () => { const b = body(); fx.smoke(V(b.x, .2 + i * .1), 0x8fe6ee, 4, { size: .55, up: .9, spread: .9, life: .9, alpha: .28 }); fx.splash(V(b.x, b.y), 10, 2.4); });
    toss(.5, 1.25, k => ({ up: 1.35 * ease(clamp(k * 1.4)), yaw: 620 * k * k }));
    toss(1.78, .2, k => ({ up: 1.35 * (1 - k * k), yaw: 620 }));
    at(1.98, () => { l.toss = { up: 0, yaw: 620 }; const b = body(); fx.splash(V(b.x, .15), 90, 6.5); fx.shockwave(V(b.x, .02), col, 4); fx.smoke(V(b.x, .15), 0x9feaf0, 14, { size: .7, up: .5, spread: 1.8, life: 1.2, alpha: .3, flat: true }); hit(.22, .5); sound('siren_shield_break'); onLand(); });
    return 3.7;
  }
  if (name === 'SIREN' && n === 2) {            // ice, then the spear
    pose(PIERCE, 2.3); goto(0, .4, 1.25);
    at(.45, () => { freeze(l); const b = body(); fx.flare(b, 0xbff4ff, 3, .4); fx.smoke(V(b.x, .2), 0xd8f6ff, 14, { size: .6, up: .3, spread: 1.6, life: 1.6, alpha: .32, flat: true }); fx.shockwave(V(b.x, .02), 0x9fe8ff, 2.6); sound('siren_shield_up'); });
    at(1.14, () => { const b = body(); l.hide(); for (const [dx, dy] of [[-.45, .1], [0, .3], [.45, .1]]) fx.shatter(V(b.x + dx, b.y + dy), 0xbfeaff); fx.streaks(b, 0xdff8ff, 60, 9, .7, 3); hit(.22, .5); sound('siren_shield_break'); onLand(); });
    return 3.6;
  }

  if (name === 'GALLOWS' && n === 1) {          // round the ankle, over his head, and over again
    pose(KEEL, 2.8); goto(0, .3, 1.7); const s0 = l.slide || 0; let off = 0;
    at(.3, () => { w.tether = { t: 0 }; sound('hit_heavy'); const b = body(); off = b.x - s0; fx.smoke(V(b.x, .1), 0xb08a5a, 6, { size: .4, up: .3, spread: 1.2, life: .8, alpha: .3, flat: true }); });
    const over = (t, side) => {
      let a = 0;
      at(t, () => { a = body().x; sound('whoosh_spear'); at(.13, () => { w.faceHold = dir * side; }); });
      toss(t + .001, .3, k => { const x = a + (w.x + dir * side * 1.55 - a) * k; l.slide = x - off; return { up: 2.15 * Math.sin(Math.PI * Math.min(1, k * k * .55 + k * .45)), yaw: 0}; });
      at(t + .31, () => { const b = body(); l.toss = { up: 0, yaw: 0 }; combat.wave(V(b.x, .02), col, 3.2); fx.smoke(V(b.x, .12), 0x8d8a80, 14, { size: .6, up: .7, spread: 1.6, life: 1.3, alpha: .38, flat: true }); fx.streaks(V(b.x, .2), 0xcfd8cf, 34, 8, .6, 3); fx.flare(V(b.x, .3), col, 2.2, .22); hit(side > 0 ? .3 : .22, side > 0 ? .6 : .35); });
    };
    at(.52, () => { toss(0, .3, k => ({ up: .12 * Math.sin(k * Math.PI), yaw: 0 })); });
    over(.83, -1); over(1.61, 1); at(1.95, onLand);
    at(2.3, () => { w.tether = null; });
    return 3.8;
  }
  if (name === 'GALLOWS' && n === 2) {          // the floor goes deep and dark, and a bigger anchor comes for them
    pose(SOUND, 2.7); goto(0, .35, 1.9); const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x021a12, transparent: true, opacity: .95, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.scale.setScalar(.01); let G = null, X = 0;
    at(.2, () => { X = body().x; pool.position.set(X, .035, 0); w.root.parent.add(pool); sound('siren_shield_up'); });
    at(.21, () => combat.tween(.7, k => pool.scale.setScalar(.01 + 1.5 * ease(k))));
    for (let i = 0; i < 6; i++) at(.35 + i * .16, () => { combat.wave(V(X, .05), col, .7 + i * .16); fx.smoke(V(X, .1), 0x6fd8a4, 4, { size: .6, up: .5, spread: 1.4, life: 1, alpha: .2, flat: true }); });
    toss(.4, .6, k => ({ up: .1 * Math.sin(k * 9) * k, yaw: 14 * k }));
    at(.9, () => { G = ghostAnchor(w); G.position.set(X, 9, 0); G.rotation.y = .5; sound('whoosh_spear'); });
    at(.91, () => combat.tween(.27, k => { G.position.y = 9 + (G.tall - .35 - 9) * k * k; }));
    at(1.2, () => { fx.splash(V(X, .15), 90, 7); combat.wave(V(X, .03), col, 5); fx.flare(V(X, .7), col, 4, .3); fx.streaks(V(X, .3), 0xbff5d6, 60, 9, .7, 4); hit(.3, .7); sound('siren_shield_break'); onLand(); });
    at(1.5, () => { sound('viper_dust'); combat.tween(.95, k => { const e = k * k; G.position.y = G.tall - .35 - (G.tall + 9) * e; l.toss = { up: -2.6 * e * Math.min(1, k * 1.3), yaw: 14 + 50 * k }; }); });
    for (let i = 0; i < 6; i++) at(1.55 + i * .15, () => { fx.splash(V(X, .1), 16, 3); combat.wave(V(X, .05), col, 1.4 - i * .12); });
    at(2.47, () => { l.hide(); G.gone(); combat.tween(.45, k => pool.scale.setScalar(Math.max(.001, 1.51 * (1 - ease(k))))); });
    at(2.95, () => { pool.removeFromParent(); pool.geometry.dispose(); pool.material.dispose(); });
    return 3.9;
  }
  if (name === 'GALLOWS') {                     // DEAD WEIGHT, one last time, right beside them
    pose(CASTS.GALLOWS['Elbow Punching'], .75); goto(0, .2, 1.05);
    at(.24, () => { const b = V(w.x + dir * .7, .03); combat.wave(b, col, 3.2); combat.wave(b, col, 3.4); fx.flare(V(b.x, .35), col, 3, .3); fx.streaks(V(b.x, .2), col, 44, 9, .6, 3); fx.smoke(V(b.x, .1), 0x8d8a80, 12, { size: .6, up: .5, spread: 1.6, life: 1.2, alpha: .35, flat: true }); hit(.24, .5); onLand(); });
    toss(.26, .5, k => ({ up: .7 * 4 * k * (1 - k), yaw: 40 * k })); at(.77, () => { l.toss = { up: 0, yaw: 40 }; arena.shake(.1, .2); fx.smoke(V(body().x, .1), 0x8d8a80, 8, { size: .45, up: .3, spread: 1.4, life: .9, alpha: .3, flat: true }); });
    return 2.8;
  }

  // seal 0: the fighter's own power, one last time
  w.cast(w.def.powers.e.cast, w.def.powers.e.castSpeed, .7); fx.speedTrail(w, dir, col, .2);
  at(.2, () => {
    const p = V(l.x, 1.1);
    if (name === 'HAVOC') combat.bolt(l.x);
    else if (name === 'SIREN') { combat.cloud(p, col, 1.6, 1.4); fx.shockwave(V(l.x, .02), col, 3.5); }
    else { fx.slash(p, dir, col); fx.slash(V(l.x, 1.5), -dir, col); fx.dust(p, dir); }
    fx.flare(p, col, 3, .3); fx.streaks(p, col, 40, 9, .5, 1.6); hit(); onLand();
  });
  return 2.6;
}
