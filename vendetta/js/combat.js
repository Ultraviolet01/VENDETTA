// Combat view: visual effects for the fight. The rules (hit detection, damage, blocks, combos,
// powers, hit-stop) now live in the deterministic simulation (js/sim/core.js); this class turns
// the simulation's events into sparks, flashes, floating text and camera shake.
import * as THREE from 'three';
import { VFX, glowTex, puffTex } from './vfx.js';
import { jag, strike, boltMesh, flashCurve } from './bolt.js';

const C = { hit: 0xffaa33, block: 0x88ccff, sand: 0xc9a15a, bolt: 0x88bbff, water: 0x3fd6e0 };

export class Combat {
  constructor(game) {
    this.g = game; this.scene = game.scene; this.arena = game.arena;
    this.fx = []; this.pending = [];
    this.vfx = new VFX(this);
    // one lamp kept for lightning: adding lights mid-fight would recompile every shader (a visible hitch)
    this.lamp = new THREE.PointLight(0xb8c8ff, 0, 18); this.lamp.position.set(0, 3, 1.4); this.scene.add(this.lamp);
    this.last = ['', ''];
    this.onEvent = () => {};   // hook for sound / stats: (type, data) with view fighters
  }

  /** One simulation event (js/sim/core.js emit) → effects. i/att/def are sim indices. */
  onSim(type, d) {
    const g = this.g, F = g.fighters, view = i => F[g.viewOf(i)], M = g.mirror, P = (x, y, z = 0) => new THREE.Vector3(M * x, y, z);
    switch (type) {
      case 'miss': this.float(P(d.x, d.y), 'MISS'); this.onEvent('whiff', { att: view(d.att) }); break;
      case 'whiff': this.onEvent('whiff', { att: view(d.att) }); break;
      case 'block': { const at = P(d.x, d.y); this.vfx.streaks(at, C.block, 12, 4, .25, .5); this.vfx.flare(at, C.block, .9, .12); this.onEvent('block', { att: view(d.att), def: view(d.def) }); break; }
      case 'absorb': this.vfx.streaks(P(d.x, d.y), C.water, 14, 4, .3, .5); this.onEvent('absorb', { att: view(d.att), def: view(d.def) }); break;
      case 'guardBreak': { const at = P(d.x, d.y); this.vfx.streaks(at, C.block, 20, 6, .3, .8); this.vfx.flare(at, C.block, 1.6, .16); this.float(P(d.x, d.y + .6), 'GUARD BREAK'); this.arena.shake(.1, .2); this.onEvent('block', { att: view(d.att), def: view(d.def) }); break; }
      case 'shieldBreak': this.onEvent('shieldBreak', { att: view(d.att), def: view(d.def) }); break;
      case 'hit': case 'ko': {
        if (type === 'ko' && d.att === undefined) break;   // the end of the round (js/match.js shows it), not a blow
        const at = P(d.x, d.y);
        this.vfx.streaks(at, C.hit, d.heavy ? 34 : 16, d.heavy ? 9 : 6, .4, 1.5); this.vfx.flare(at, C.hit, d.heavy ? 1.7 : 1, d.heavy ? .16 : .1);
        if (d.heavy || type === 'ko') this.arena.shake(d.heavy ? .12 : .08, .22);
        HUD.combo(g.viewOf(d.att) + 1, d.combo);
        this.onEvent(type, { att: view(d.att), def: view(d.def), heavy: d.heavy });
        break;
      }
      case 'tech': { const at = P(d.x, d.y); this.vfx.streaks(at, C.block, 18, 5, .3, .7); this.vfx.flare(at, 0xffffff, 1.2, .12); this.float(P(d.x, d.y + .7), 'BREAK'); this.arena.shake(.06, .15); this.onEvent('tech', {}); break; }
      case 'grab': this.onEvent('grab', { att: view(d.att), def: view(d.def) }); break;
      case 'combo': HUD.combo(g.viewOf(d.i) + 1, d.n); break;
      case 'power': { const f = view(d.i); if (d.id === 'lightning' || (d.id === 'stunWave' && f.def.name !== 'GALLOWS')) this.vfx.electrify(f, C.bolt, .45, ['RightHand', 'RightForeArm', 'RightArm', 'LeftHand', 'LeftForeArm', 'Spine2'], 2); this.onEvent('power', { f, id: d.id }); break; }
      case 'fx': this.effect(d, view(d.i), view(1 - d.i), M); break;
    }
  }

  effect(d, f, opp, M) {
    const dir = M * d.dir, X = x => M * x;
    switch (d.fx) {
      case 'dust':
        this.vfx.dust(new THREE.Vector3(X(d.x), 1.2, 0), dir);
        if (d.hit) { const ox = X(d.target); this.float(new THREE.Vector3(ox, 2.2, 0), 'BLINDED'); this.vfx.dust(new THREE.Vector3(ox, 1.6, 0), dir * .25); this.cloud(new THREE.Vector3(ox, 1.5, 0), C.sand, 3.5, .5); }
        break;
      case 'bladeDash': this.vfx.speedTrail(f, dir, 0xffd28a, .22); this.vfx.dust(new THREE.Vector3(X(d.x), .25, 0), -dir * .5); break;
      case 'bladeSlash': this.vfx.slash(new THREE.Vector3(X(d.x), 1.2, .2), dir, 0xffb347); break;
      case 'ring': this.ring(new THREE.Vector3(X(d.x), .03, 0), C.bolt, .9, .75); break;
      case 'bolt':
        this.bolt(X(d.x)); if (d.hit) this.later(.05, () => this.vfx.electrify(opp, C.bolt, .7)); this.arena.flash(); this.arena.shake(.1, .2); this.onEvent('bolt', { f });
        if (!d.hit && !d.quiet) this.float(new THREE.Vector3(X(d.x), 1.5, 0), 'DODGED');
        break;
      case 'stunWave': if (f.def.name === 'GALLOWS') { const at = new THREE.Vector3(X(d.x) + f.faceDir * .7, .06, .1); this.wave(at.clone().setY(.03), 0x57e08c, d.r); this.vfx.flare(at.clone().setY(.2), 0x57e08c, 1.6, .18); this.vfx.streaks(at, C.hit, 26, 6, .4, 3); this.vfx.smoke(at, 0xb08a5a, 12, { size: .45, up: .4, spread: 1.5, life: 1, alpha: .35, flat: true }); this.arena.shake(.13, .24); this.onEvent('hookHit', { f }); break; }
        this.vfx.shockwave(new THREE.Vector3(X(d.x), .02, 0), C.bolt, d.r); this.arena.shake(.06, .15); break;
      case 'heal': this.vfx.heal(f, C.water); this.float(new THREE.Vector3(f.x, 2.2, 0), '+' + d.amount); break;
      case 'shield': this.vfx.shield(f, C.water); break;
      case 'hookOut':   // iron over stone: sparks under the anchor as it skims
        this.onEvent('hook', { f }); this.vfx.smoke(new THREE.Vector3(f.x + dir * .4, .08, 0), 0xb08a5a, 5, { size: .3, up: .3, life: .6, alpha: .3, flat: true });
        for (let k = 0; k < 10; k++) this.later(k * .036, () => { const h = f.s.hook; if (f.s.state === 'hook' && h.phase === 'fly') this.vfx.streaks(new THREE.Vector3(f.x + dir * h.d, .06, 0), C.hit, 5, 3.2, .22, 1.4); });
        break;
      case 'hookHit': {
        const at = new THREE.Vector3(opp.x - dir * .3, .24, .1); this.vfx.streaks(at, 0x7dffb4, 22, 5, .35, 1.2); this.vfx.flare(at, 0x57e08c, 1.3, .16); this.arena.shake(.07, .16); this.onEvent('hookHit', { f });
        for (let k = 1; k < 7; k++) this.later(.08 + k * .06, () => { if (opp.s.state === 'hooked') this.vfx.smoke(new THREE.Vector3(opp.x, .08, 0), 0xb08a5a, 3, { size: .32, up: .3, life: .7, alpha: .3, flat: true }); });
        break;
      }
      // The Descent's powers (js/sim/boons.js)
      case 'shock': this.vfx.arc(new THREE.Vector3(f.x, 1.2, .1), new THREE.Vector3(opp.x, 1.2, .1), C.bolt, .12); this.vfx.electrify(opp, C.bolt, .3, undefined, 1); break;
      case 'risen': this.float(new THREE.Vector3(f.x, 2.3, 0), 'NOT YET'); this.vfx.flare(new THREE.Vector3(f.x, 1, 0), 0xf5c84b, 2.6, .3); this.vfx.shockwave(new THREE.Vector3(f.x, .02, 0), 0xf5c84b, 2.4); this.arena.flash(); break;
      case 'echo': this.vfx.slash(new THREE.Vector3(X(d.x), 1.2, .2), -dir, 0xc79bff); this.vfx.flare(new THREE.Vector3(X(d.x), 1.2, 0), 0xa86bff, 1.4, .14); break;
      case 'wave': for (let k = 1; k <= 6; k++) this.later(k * .035, () => { const at = new THREE.Vector3(X(d.x) + dir * k, .02, 0); this.vfx.shockwave(at, 0x8a7bff, .8); this.vfx.streaks(at.clone().setY(.15), 0xb9a8ff, 6, 3, .25, .8); }); break;
      case 'tideburst': this.vfx.shockwave(new THREE.Vector3(X(d.x), .02, 0), C.water, d.r); this.vfx.splash(new THREE.Vector3(X(d.x), .4, 0), 40, 4.5); this.arena.shake(.1, .2); break;
      case 'lastBreath':
        this.float(new THREE.Vector3(X(d.x), 2.3, 0), 'LAST BREATH');
        this.vfx.flare(new THREE.Vector3(X(d.x), 1.2, 0), 0xff3b2a, 2.4, .25); this.arena.flash();
        this.vfx.speedTrail(f, dir, 0xff4a2a, .25);
        break;
      case 'lastBreathEnd': {
        const at = new THREE.Vector3(X(d.x), 1.2, .2); this.vfx.slash(at, dir, 0xff3b2a);
        if (d.hit) { this.vfx.shockwave(new THREE.Vector3(X(d.target), .02, 0), 0xff3b2a, 2.2); this.arena.shake(.16, .3); }
        else this.float(new THREE.Vector3(f.x, 2.3, 0), 'MISSED · REFUNDED');
        break;
      }
    }
  }

  /** Small touches when a fighter changes state: dust from a dash, a body landing, current while stunned. */
  steps() {
    this.g.fighters.forEach((f, i) => {
      const s = f.s; if (!s || !f.bones) return;
      const key = s.state + s.seq; if (this.last[i] === key) return;
      this.last[i] = key; const at = new THREE.Vector3(f.x, .08, 0), wet = this.arena.def.rain || this.arena.def.water, puff = (n, o) => wet ? this.vfx.splash(at, n * 2, 2.2) : this.vfx.smoke(at, 0xb08a5a, n, o);
      if (s.state === 'dash') puff(6, { size: .3, up: .3, life: .7, alpha: .3, flat: true });
      else if (s.state === 'ko') this.later(.65, () => { at.x = f.x; puff(12, { size: .45, up: .35, spread: 1.4, life: 1.1, alpha: .35, flat: true }); });
      else if (s.state === 'down') this.later(f.slammed ? .02 : .3, () => { at.x = f.x; puff(12, { size: .42, up: .35, spread: 1.3, life: 1, alpha: .35, flat: true }); this.arena.shake(.07, .16); this.onEvent('floor', { f }); });
      else if (s.state === 'stun' && s.snag !== s.seq) this.vfx.electrify(f, C.bolt, .6, undefined, 1);
      else if (s.state === 'attack' && s.attack && /^sig/.test(s.attack.key)) this.signature(f, s, i, key, puff, at);
    });
  }

  /** A signature move: its name, and what it does to the ground at the moment it lands. */
  signature(f, s, i, key, puff, at) {
    const mv = s.attack.mv, on = fn => () => { if (this.last[i] === key && f.s.state === 'attack') { at.x = f.x + f.faceDir * mv.at[0][0]; fn(); } }, hit = mv.hits[0] - s.anim.t;
    this.onEvent('signature', { i, name: mv.name });
    const n = mv.name;
    if (n === 'EARTHBREAKER') this.later(hit, on(() => { this.vfx.shockwave(at.clone().setY(.02), C.bolt, 2.2); puff(14, { size: .45, up: .5, spread: 1.6, life: 1, alpha: .4, flat: true }); this.arena.shake(.13, .25); }));
    else if (n === 'DROP ANCHOR') this.later(hit + .04, on(() => { at.x = f.x + f.faceDir * 1.95; this.vfx.flare(at.clone().setY(.15), 0x57e08c, 1.1, .16); this.vfx.streaks(at.clone().setY(.1), C.hit, 24, 6, .4, 3); puff(12, { size: .42, up: .4, spread: 1.4, life: .9, alpha: .4, flat: true }); this.arena.shake(.12, .22); this.onEvent('hookHit', { f }); }));
    else if (n === 'WIDE BERTH') for (const h of mv.hits) this.later(Math.max(0, h - s.anim.t - .1), on(() => { at.x = f.x; puff(5, { size: .35, up: .4, spread: 1.3, life: .7, alpha: .28 }); }));
    else if (n === 'WHIRLPOOL') this.later(Math.max(0, hit - .08), on(() => { this.vfx.splash(at, 26, 3); this.vfx.shockwave(at.clone().setX(f.x).setY(.02), 0x2fd6c3, 1.9); }));
    else if (n === 'STORM CHARGE') { puff(8, { size: .35, up: .3, life: .7, alpha: .35, flat: true }); this.vfx.electrify(f, C.bolt, .4, undefined, 1); }
    else if (n === 'DUNE DROP') this.later(hit + .06, on(() => { puff(12, { size: .4, up: .35, spread: 1.4, life: .9, alpha: .4, flat: true }); this.arena.shake(.06, .15); }));
    else if (n === 'SAND CYCLONE') for (const h of mv.hits) this.later(h - s.anim.t, on(() => { at.x = f.x; puff(7, { size: .4, up: .7, spread: 1.2, life: .8, alpha: .35 }); }));
  }

  /** Per rendered frame: visual timers and effects only. */
  update(dt) {
    this.steps();
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]; p.t -= dt;
      if (p.tick) p.tick(Math.min(1, 1 - p.t / p.dur));
      if (p.t <= 0) { this.pending.splice(i, 1); p.fn && p.fn(); }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i]; e.t += dt;
      if (e.update(e.t, dt) === false || e.t >= e.life) { this.scene.remove(e.obj); e.obj.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); this.fx.splice(i, 1); }
    }
  }

  clear() { this.lamp.intensity = 0; this.pending.length = 0; for (const e of this.fx) this.scene.remove(e.obj); this.fx.length = 0; }

  // ---------- scheduling (visual only) ----------
  later(t, fn) { this.pending.push({ t, dur: t, fn }); }
  tween(t, tick, fn) { this.pending.push({ t, dur: t, tick, fn }); }
  add(obj, life, update = () => {}) { this.scene.add(obj); this.fx.push({ obj, life, t: 0, update }); }

  // ---------- effects ----------
  sparks(at, color, n) {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([at.x, at.y, at.z], i * 3); vel.push(new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 4, (Math.random() - .5) * 3)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: glowTex(), color, size: .12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.add(new THREE.Points(geo, m), .4, (t, dt) => {
      const a = geo.attributes.position;
      for (let i = 0; i < n; i++) { vel[i].y -= 9 * dt; a.setXYZ(i, a.getX(i) + vel[i].x * dt, a.getY(i) + vel[i].y * dt, a.getZ(i) + vel[i].z * dt); }
      a.needsUpdate = true; m.opacity = 1 - t / .4;
    });
  }

  cloud(at, color, life, spread = 1) {
    const n = 60, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([at.x + (Math.random() - .5) * .3, at.y + (Math.random() - .5) * .3, at.z], i * 3); vel.push(new THREE.Vector3((Math.random() - .5) * 2 * spread, (Math.random() - .3) * spread, (Math.random() - .5))); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: puffTex(), color, size: .7, transparent: true, opacity: .4, depthWrite: false });
    this.add(new THREE.Points(geo, m), life, (t, dt) => {
      const a = geo.attributes.position;
      for (let i = 0; i < n; i++) { vel[i].multiplyScalar(1 - dt * 1.5); a.setXYZ(i, a.getX(i) + vel[i].x * dt, a.getY(i) + vel[i].y * dt, a.getZ(i) + vel[i].z * dt); }
      a.needsUpdate = true; m.opacity = .4 * (1 - t / life);
    });
  }

  ring(at, color, r, life) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(r * .8, r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at);
    this.add(mesh, life, t => { mesh.material.opacity = .4 + .6 * Math.abs(Math.sin(t * 18)); });
    return mesh;
  }

  wave(at, color, r) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at);
    this.add(mesh, .35, t => { const k = t / .35; mesh.scale.setScalar(.2 + k * r); mesh.material.opacity = 1 - k; });
  }

  /** Lightning, in the order it really happens: a faint leader feels its way down (0.05 s), the
   *  channel ignites, dims and re-strikes, and what is left is glowing cracks, sparks and smoke. */
  bolt(x) {
    const R = Math.random, V = (a, b, c) => new THREE.Vector3(a, b, c), LEAD = .05, curve = flashCurve();
    const main = boltMesh(strike(V(x + (R() - .5) * 4, 12, -2), V(x, 0, 0)), { width: .5, color: C.bolt });
    const glow = (w, h, y, flat) => {
      const m = new THREE.MeshBasicMaterial({ map: glowTex(), color: new THREE.Color(0x9fb8ff).multiplyScalar(1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); if (flat) o.rotation.x = -Math.PI / 2; o.position.set(x, y, flat ? 0 : .1); return o;
    };
    const pool = glow(7, 4.5, .035, true), burst = glow(2.6, 2, .35), g = new THREE.Group(); g.add(main, pool, burst);
    const lamp = this.lamp; lamp.position.set(x, 2.6, 1.6);
    this.add(g, .9, t => {
      const e = t < LEAD ? .14 : curve(t - LEAD) * (.9 + R() * .2);
      main.userData.set(e, t < LEAD ? t / LEAD : 9);
      const k = t < LEAD ? 0 : e; pool.material.opacity = Math.min(1, k * .7); burst.material.opacity = Math.min(1, k);
      lamp.intensity = t > .85 ? 0 : 130 * k;
    });
    // the ground: soft scorch, cracks that cool from white to nothing
    const sg = new THREE.Group();
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7), new THREE.MeshBasicMaterial({ map: puffTex(), color: 0x050404, transparent: true, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2; scorch.position.set(x, .032, 0); sg.add(scorch);
    const ch = [], n = 7 + (R() * 3 | 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (R() - .5) * .6, l = .6 + R() * 1.1; ch.push({ pts: jag(V(x, .05, 0), V(x + Math.cos(a) * l, .05, Math.sin(a) * l * .65), .5, 4).map(p => (p.y = .05, p)), w: .7, delay: 0 }); }
    const cracks = boltMesh(ch, { width: .10, color: C.bolt }); sg.add(cracks);
    this.add(sg, 3, t => { scorch.material.opacity = .75 * Math.min(1, t / .1) * (1 - t / 3); cracks.userData.set(t < LEAD ? 0 : Math.exp(-(t - LEAD) * 2.6) * (.85 + R() * .15)); });
    this.later(LEAD, () => {
      this.vfx.streaks(V(x, .1, 0), 0xdce6ff, 34, 8, .6, 4); this.arena.flash();
      this.vfx.smoke(V(x, .15, 0), this.arena.def.rain ? 0x9aa6ba : 0x6d6660, 8, { size: .55, up: 1, spread: 1, life: 1.9, alpha: .3 });
      if (this.arena.def.rain || this.arena.def.water) this.vfx.splash(V(x, .08, 0), 40, 4.5);
      for (let i = 0; i < 6; i++) this.later(R() * .35, () => { const a = R() * 6.28, r = .5 + R() * 1.2; this.vfx.arc(V(x + Math.cos(a) * .2, .06, 0), V(x + Math.cos(a) * r, .06 + R() * .35, Math.sin(a) * r * .5), C.bolt, .09); });
    });
  }

  bubble(f) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 20), new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.add(mesh, f.shieldT + .1, t => { mesh.position.set(f.x, f.def.height * .55, 0); mesh.scale.setScalar(1 + Math.sin(t * 6) * .03); if (f.shieldHp <= 0) return false; });
  }

  trail(f, color) {
    for (let i = 0; i < 5; i++) this.later(i * .045, () => this.cloud(new THREE.Vector3(f.x, .9, 0), color, .5, .4));
  }

  float(at, text) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const g = c.getContext('2d'); g.font = '900 40px Cinzel, serif'; g.textAlign = 'center'; g.fillStyle = '#f5c84b'; g.strokeStyle = '#000'; g.lineWidth = 6;
    g.strokeText(text, 256, 46); g.fillText(text, 256, 46);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    s.scale.set(2.4, .3, 1); s.position.copy(at);
    this.add(s, .9, (t, dt) => { s.position.y += dt * .8; s.material.opacity = 1 - t / .9; });
  }
}
