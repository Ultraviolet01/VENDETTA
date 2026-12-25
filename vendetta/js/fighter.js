// Fighter view: model + animation mixer for one fighter. All fight logic now lives in the
// deterministic simulation (js/sim/core.js, SimFighter); this class only shows it: it follows the
// sim fighter's position, facing and state, and plays the matching animation.
// `mirror` is -1 on a duel guest's screen (both players see themselves on the left).
import * as THREE from 'three';
import { instance, inPlace } from './assets.js';
import { Motion, Trail } from './motion.js';
import { Mouth } from './mouth.js';
import { dress } from './outfit.js';
import { DOWN, GETUP } from './sim/core.js';

const FADE = .12;

let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return blobTex = new THREE.CanvasTexture(c);
}

export class Fighter {
  constructor(def, side) {
    this.def = def; this.side = side;
    this.root = new THREE.Group();
    this.faceDir = side === 1 ? 1 : -1;
    this.hitIdx = 0; this.lastSeq = -1; this.mirror = 1; this.override = 0;
  }

  /** Attach the simulation fighter this view shows. */
  bind(simFighter, mirror = 1) { this.s = simFighter; this.mirror = mirror; this.lastSeq = -1; this.live = !!this.motion; }

  // read-through to the simulation (HUD, sound and effects read these)
  get hp() { return this.s ? this.s.hp : 100; }
  get cd() { return this.s ? this.s.cd : { q: 0, e: 0 }; }
  get state() { return this.s ? this.s.state : 'idle'; }
  get guard() { return this.s ? this.s.guard : 45; }
  get lbUsed() { return this.s ? this.s.lbUsed : false; }
  get stats() { return this.s.stats; }
  get combo() { return this.s ? this.s.combo : 0; }
  get shieldHp() { return this.s ? this.s.shieldHp : 0; }
  get shieldT() { return this.s ? this.s.shieldT : 0; }
  get blindT() { return this.s ? this.s.blindT : 0; }

  async load(scene) {
    const { scene: model, animations } = await instance(this.def.file, this.def.size);
    this.model = model; if (this.outfit) dress(model, this.def.name, this.outfit);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    });
    // soft contact shadow under the feet (also what remains when slow PCs drop the real shadows)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = .03; this.root.add(this.blob);
    this.root.add(model); scene.add(this.root);
    this.mixer = new THREE.AnimationMixer(model);
    this.clips = {}; inPlace(animations).forEach(c => this.clips[c.name] = c);
    this.bones = {};
    model.traverse(o => { const m = o.name.match(/^mixamorig:?(\w+)$/); if (m) this.bones[m[1]] = o; });
    this.play(this.def.clips.idle, { speed: this.def.idleSpeed });
    this.motion = new Motion(this); this.trail = new Trail(this, scene); this.mouth = new Mouth(model, this.def.name);
    if (this.def.name === 'GALLOWS') {   // his coat and his anchor
      const [{ Coat }, { Anchor }, { loadGLB }] = await Promise.all([import('./coat.js'), import('./anchor.js'), import('./assets.js')]);
      model.traverse(o => { if (o.isSkinnedMesh) o.material.color.setScalar(1.45); });   // dark cloth, in dark arenas
      this.coat = new Coat(model); this.anchor = new Anchor(await loadGLB('Gallows_anchor.glb', 730000), model, scene);
      const g = this.anchor.body.geometry; g.computeBoundingBox(); this.trail.wep.RightHand = { o: this.anchor.body, ends: [new THREE.Vector3(0, -.02, 0), new THREE.Vector3(0, g.boundingBox.min.y, 0)] };   // the trail follows the iron
    }
    return this;
  }

  /** Real shadows on/off (no shader recompile, so no hitch mid-fight). */
  castShadow(on) { this.model && this.model.traverse(o => { if (o.isMesh && !/Mouth$/.test(o.name)) o.castShadow = on; }); if (this.blob) this.blob.material.opacity = on ? .5 : .8; }

  get x() { return this.root.position.x; }
  set x(v) { this.root.position.x = v; }
  get facing() { return this.faceDir; }

  play(name, { loop = true, speed = 1, fade = FADE, clamp = false, restart = false, at = 0 } = {}) {
    const clip = this.clips[name]; if (!clip) return null;
    const a = this.mixer.clipAction(clip);
    if (this.action === a && !restart) { a.timeScale = speed; return a; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = clamp || !loop; a.timeScale = speed; a.enabled = true; if (at) a.time = at;
    const old = this.action !== a && this.action;
    if (old && !this.live) a.crossFadeFrom(old, fade, false);
    a.play(); if (old && this.live) old.stop();   // in a fight js/motion.js blends the pose itself
    this.action = a; return a;
  }

  face(opp) { this.faceDir = opp.x >= this.x ? 1 : -1; }
  /** Swap sides with a real turn (eased, about 0.2 s; quicker into an attack so blows still face the foe). */
  turn(dt) {
    const want = this.faceDir * Math.PI / 2, r = this.root.rotation;
    if (this.turnTo !== want) { this.turnTo = want; this.turnFrom = r.y; this.turnT = 0; }
    if (this.turnT >= 1) { r.y = want; return; }
    const st = this.state, dur = st === 'attack' || st === 'cast' ? .1 : st === 'hit' || st === 'block' ? .14 : .22;
    this.turnT = Math.min(1, this.turnT + dt / dur);
    const k = this.turnT; r.y = this.turnFrom + (want - this.turnFrom) * k * k * (3 - 2 * k);
  }
  snap() { this.root.rotation.y = this.turnTo = this.faceDir * Math.PI / 2; this.turnT = 1; }

  /** Per rendered frame: follow the simulation. frozen = hit-stop (animations hold). */
  sync(dt, frozen) {
    const s = this.s, D = this.def;
    // glide to the simulated spot (the sim moves in 1/60 s steps; screens don't), but never lag a real jump
    const want = this.mirror * s.x + (this.slide || 0), gap = want - this.x;
    this.x = Math.abs(gap) > .8 ? want : this.x + gap * (1 - Math.exp(-dt * 60));
    const was = this.faceDir; this.faceDir = this.faceHold || this.mirror * s.faceDir; this.live = true;
    if (s.state === 'throw' && was !== this.faceDir) { this.x = want; this.snap(); }   // Viper's throw ends on the other side: his pose already carried him there
    if (this.acting) { this.acting.t += dt; if (this.acting.t >= this.acting.dur) { this.acting = null; this.lastSeq = -1; } else { this.pose(dt, false); return; } }
    if (this.override > 0) { this.override -= dt; if (this.override <= 0) this.lastSeq = -1; this.pose(dt, false); return; }   // Seal finisher (cosmetic)
    const held = this.slow && this.lastState === 'attack' && s.state !== 'ko';   // final KO in slow motion: let the winning blow follow through before the win pose
    if (s.seq !== this.lastSeq && !held) { this.lastSeq = s.seq; this.lastState = s.state; this.motion.enter(s); this.enter(s); }
    const a = this.action;
    if (a && held) a.timeScale = this.def.moves[this.lastKey].speed;
    else if (a) {
      if (s.state === 'walk' || s.state === 'back') a.timeScale = 1.15 * Math.max(.35, Math.abs(s.vx) / D.walk);
      else if (s.state === 'block' && a.time > a.getClip().duration * .4) a.timeScale = 0;   // hold the guard pose
      else if (s.state === 'crouch') a.timeScale = .7;
      else if (s.state === 'attack') { a.time = Math.min(s.anim.t, a.getClip().duration); a.timeScale = 0; }   // the sim owns the strike timing
    }
    this.pose(dt, frozen);
  }

  pose(dt, frozen) {
    this.turn(dt);
    this.motion.before(); this.mixer.update(frozen ? 0 : dt); this.motion.after(dt, frozen);
    this.mouth.update(dt);
    this.trail.update(dt); if (this.coat) this.coat.update(dt);
  }
  /** Things that hang off a fighter and may reach the other one: once both poses are final. */
  props(dt) { if (this.anchor) this.anchor.update(dt, this); }

  enter(s) {
    const D = this.def, c = D.clips;
    switch (s.state) {
      case 'idle': this.play(c.idle, { speed: D.idleSpeed, fade: .18 }); break;
      case 'walk': this.play(c.walk, { speed: 1.15, fade: .16 }); break;
      case 'back': this.play(c.back, { speed: 1.15, fade: .16 }); break;
      case 'block': this.play(c.block, { loop: false, speed: 1.6 }); break;
      case 'crouch': this.play(c.idle, { speed: .7, fade: .14 }); break;
      case 'throw': this.mouth.gasp(.4); this.play(c.idle, { speed: D.idleSpeed }); break;
      case 'hook': this.mouth.gasp(.5); this.play(c.idle, { speed: D.idleSpeed }); break;
      case 'hooked': this.mouth.gasp(.9); this.play('Hit To Body', { loop: false, speed: .6, restart: true, at: .1 }); break;
      case 'thrown': this.mouth.gasp(.7); this.play('Hit To Body', { loop: false, speed: .7, restart: true, at: .1 }); break;
      // the fall fills the time on the floor, then a real get-up (the sim holds both states)
      case 'down': this.mouth.gasp(.95); if (this.slammed) { this.slammed = false; this.play(c.down, { loop: false, speed: .5 / DOWN, restart: true, at: 1.75 }); break; } this.play(c.down, { loop: false, speed: (2.25 - .55) / DOWN, restart: true, at: .55 }); break;
      case 'getup': this.play(c.getUp, { loop: false, speed: (1.95 - .55) / GETUP, restart: true, at: .55 }); break;
      case 'attack': { const mv = D.moves[s.attack.key]; this.lastKey = s.attack.key; this.mouth.gasp(mv.heavy ? .5 : .22); this.play(mv.clip, { loop: false, speed: mv.speed, restart: true, fade: .08 }); break; }
      case 'dash': this.play(c.dash, { loop: false, speed: this.clips[c.dash].duration / .75, restart: true, fade: .06 }); break;
      case 'cast': this.play(s.castClip, { loop: false, speed: s.castSpeed, restart: true, fade: .06 }); break;
      case 'hit': {
        this.mouth.gasp(s.hitHeavy ? .95 : .6);
        const a = this.play(s.hitHeavy ? c.bigHit : c.hit[this.hitIdx++ % c.hit.length], { loop: false, fade: .05, restart: true });
        if (a) a.timeScale = a.getClip().duration * .55 / s.stunDur;   // show the reaction's first half
        break;
      }
      case 'stun': this.play(c.stunned, { loop: true, speed: 1.2, restart: true, fade: .08 }); break;
      case 'ko': this.play(c.ko, { loop: false, fade: .08, restart: true, speed: c.koSpeed || 1, at: c.koAt || 0 }); break;
      case 'win': this.play(c.win, { loop: c.win === c.idle || /Idle/.test(c.win), fade: .3, restart: true, at: c.winAt || 0 }); break;
    }
  }

  /** Hold an authored pose list for a while (Seals, js/seals.js). */
  act(keys, dur) { this.motion.enter({ state: 'cast' }); this.play(this.def.clips.idle, { speed: this.def.idleSpeed }); this.acting = { keys, dur, t: 0 }; }
  hide() { this.model.visible = false; if (this.anchor) this.anchor.show(false); if (this.blob) this.blob.visible = false; }
  /** Cosmetic cast after the match (the Seal): the view plays it, the sim is already done. */
  cast(clip, speed, dur) { this.override = dur; if (this.live) this.motion.enter({ state: 'cast' }); this.play(clip, { loop: false, speed, restart: true, fade: .06 }); }
}
