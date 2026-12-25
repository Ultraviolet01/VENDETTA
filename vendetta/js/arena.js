// Arena: loads the stage GLB + painted backdrop, builds the game camera from the
// GLB's GameCamera, adds lights/fog, ambient effects, and exposes bounds/spawns.
import * as THREE from 'three';
import { loadGLB, loadTexture } from './assets.js';
import { strike, boltMesh, flashCurve } from './bolt.js';
import { glowTex } from './vfx.js';

export const ARENAS = {
  sandtemple: {
    glb: 'Arena_SandTemple.glb', size: 1939604, bg: 'BG_Desert.jpg',
    key: [0xffd2a0, 1.5], fill: [0x9a9cff, 0.45], hemi: [0xffe2c4, 0x4a2c1c, 0.4], front: [0xffe6cc, 1.0], rim: [0xffb27a, 4.2],
    fog: [0xc98a5a, 14, 34], dust: 0xe0bd80, env: [.75, .4], fire: [3, 7],
  },
  stormforge: {
    glb: 'Arena_Stormforge.glb', size: 2123396, bg: 'BG_Storm.jpg',
    key: [0xb8c8ff, 2.6], fill: [0x7088b8, 0.9], hemi: [0xaabbee, 0x223044, .8], front: [0xfff0e0, 1.6], rim: [0x9fd0ff, 3.4],
    fog: [0x141a2e, 13, 32], dust: 0xff9a4a, env: [1.0, .55], fire: [18, 11], rain: 260, storm: true,
  },
  tidetemple: {
    glb: 'Arena_TideTemple.glb', size: 2006812, bg: 'BG_Tide.jpg',
    key: [0xcfe4ff, 1.7], fill: [0x5fa0c0, .6], hemi: [0x9fd0e0, 0x12303a, .5], front: [0xfff2e4, 1.5], rim: [0xa8f0ff, 3.6],
    fog: [0x0d3a44, 13, 36], dust: 0x9ff5ee, env: [1.0, .6], fire: [7, 9], tint: .42, glow: .30,
    water: { deep: [.006, .045, .06], lit: [.03, .16, .19], glint: [.62, .9, .95], foam: .6 },
  },
  blackharbour: {
    glb: 'Arena_BlackHarbour.glb', size: 2681708, bg: 'BG_Harbour.jpg',
    key: [0xffd9a0, 1.35], fill: [0x6fae8a, .7], hemi: [0xb9c49a, 0x16211a, .65], front: [0xfff0dc, 1.5], rim: [0xffc070, 3.6],
    fog: [0x3a3a22, 13, 38], dust: 0xb6d8a8, env: [1.0, .34], fire: [7, 9], tint: .78, glow: 1, rain: 90, mist: 0x8f9a72,
    water: { deep: [.010, .020, .014], lit: [.07, .075, .04], glint: [1, .72, .34], foam: 0 },
  },
};

const MIN_CAM_Z = 3; // closer than this shows the backdrop edge

export class Arena {
  constructor(id = 'sandtemple') { this.def = ARENAS[id] || ARENAS.sandtemple; }

  /** renderer (optional): enables reflections of the painted sky on metal and wet stone.
   *  lite: the cheap version for slow PCs (no reflections, relief, shadows or rain). */
  async load(scene, renderer = null, lite = false) {
    const d = this.def; this.lite = lite;
    const [g, bg] = await Promise.all([loadGLB(d.glb, d.size), loadTexture(d.bg)]);
    this.scene = scene;
    scene.add(g.scene);
    scene.background = bg;
    if (renderer && d.env && !lite) {
      const pm = new THREE.PMREMGenerator(renderer);
      bg.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = pm.fromEquirectangular(bg).texture;
      bg.mapping = THREE.UVMapping; bg.needsUpdate = true; pm.dispose();
    }
    // Dry stone is matte, so it uses the cheap Lambert shader; only metal and the wet storm floor
    // keep full PBR with reflections. This is most of the stage's draw cost on weak GPUs.
    const matte = new Map(), tinted = new Set();
    g.scene.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return;
      if (d.tint && !tinted.has(o.material) && !/Backdrop/.test(o.name)) { tinted.add(o.material); o.material.color.multiplyScalar(d.tint); o.material.emissiveIntensity *= d.glow; }
      const m = o.material, ground = /^(Ledge|Floor)$/.test(o.name);
      if (/^(Ledge|LedgeBase|Floor|FloorBase)$/.test(o.name)) o.receiveShadow = true;
      if (ground && m.map) m.map.anisotropy = 2;
      m.envMapIntensity = d.env ? d.env[1] : 1;
      if (m.metalness > .3 || !m.normalMap || (ground && d.rain && !lite)) return;
      const k = m.uuid + m.vertexColors;
      if (!matte.has(k)) matte.set(k, new THREE.MeshLambertMaterial({ name: m.name, color: m.color, map: m.map, normalMap: lite ? null : m.normalMap, normalScale: m.normalScale, vertexColors: m.vertexColors, side: m.side }));
      o.material = matte.get(k);
    });
    scene.fog = new THREE.Fog(...d.fog);
    g.scene.updateMatrixWorld(true);

    const wp = name => { const o = g.scene.getObjectByName(name); return o ? o.getWorldPosition(new THREE.Vector3()) : null; };
    this.boundL = (wp('Bound_L') || { x: -13 }).x;
    this.boundR = (wp('Bound_R') || { x: 13 }).x;
    this.spawn1 = wp('SpawnP1') || new THREE.Vector3(-1.3, 0, 0);
    this.spawn2 = wp('SpawnP2') || new THREE.Vector3(1.3, 0, 0);

    // Camera from the GLB's GameCamera node (position, rotation, vertical FOV).
    let camNode = null;
    g.scene.traverse(o => { if (o.isCamera && !camNode) camNode = o; });
    const cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
    if (camNode) {
      camNode.getWorldPosition(cam.position);
      camNode.getWorldQuaternion(cam.quaternion);
      if (camNode.fov) cam.fov = camNode.fov;
    } else cam.position.set(0, 1.3, 7.2);
    cam.position.z = Math.max(MIN_CAM_Z, cam.position.z);
    cam.updateProjectionMatrix();
    this.camera = cam;
    this.camBase = cam.position.clone();
    this.camX = 0; this.camZoom = 0; this.focus = 0; this.push = 0; this.shakeT = 0; this.shakeAmp = 0;

    // Suggested lighting on top of the GLB's punctual lights.
    const key = new THREE.DirectionalLight(...d.key); key.position.set(6, 9, 6);
    const fill = new THREE.DirectionalLight(...d.fill); fill.position.set(-6, 4, 5);
    const rim = new THREE.DirectionalLight(...d.rim); rim.position.set(0, 5, -8);
    [key, fill, rim].forEach(l => l.userData.vd = 1);
    // Only the fighters cast: one small map that follows them along the stage.
    rim.position.set(1.6, 6.5, -5.5); // from behind: shadows fall toward the camera
    const cast = rim; cast.castShadow = !lite; cast.shadow.mapSize.set(1024, 1024); cast.shadow.bias = -.0006; cast.shadow.normalBias = .025; cast.shadow.radius = 3;
    Object.assign(cast.shadow.camera, { left: -5.5, right: 5.5, top: 4.5, bottom: -4.5, near: 1, far: 26 }); cast.shadow.camera.updateProjectionMatrix();
    scene.add(cast.target); this.cast = cast;
    if (d.front) { // face light from the camera side so fighters read against a dark stage
      const front = new THREE.DirectionalLight(...d.front); front.position.set(0, 3, 10); front.userData.vd = 1; scene.add(front);
    }
    const hemi = new THREE.HemisphereLight(...(d.hemi || [0xffffff, 0x332211, 0.35]));
    if (lite || !renderer) hemi.intensity *= 2.2;   // stands in for the sky reflections
    scene.add(key, fill, rim, hemi);
    this.blueLights = [];

    // Flicker targets: flame meshes and point lights near them.
    // The GLB's punctual lights were exported in Blender watts (thousands) and blow out
    // three.js' physical lights: drop its suns (replaced by the lights above) and
    // rescale its point lights to a sane candela value.
    this.flames = []; this.fireLights = [];
    g.scene.traverse(o => {
      if (o.isDirectionalLight && !o.userData.vd) o.intensity = 0;
      if (o.isPointLight) { o.intensity = 7; o.distance = 12; o.decay = 2; }
      if (/^Flames/i.test(o.name)) {
        this.flames.push({ o, s: o.scale.clone() });
        // brazier fire: visible flame, dimmed so it doesn't wash the scene (user request)
        o.traverse(m => { if (m.material) { m.material = m.material.clone(); if (m.material.emissive) m.material.emissiveIntensity *= .045; } });
      }
      if (o.isPointLight) {
        const blue = new THREE.Color(o.color).b > new THREE.Color(o.color).r;
        if (blue) this.blueLights.push({ o, i: o.intensity }); else { [o.intensity, o.distance] = d.fire; this.fireLights.push({ o, i: o.intensity }); }
      }
    });

    this.chains = g.scene.getObjectByName('Iron');
    this.swings = []; g.scene.traverse(o => { if (/^Swing_\d$/.test(o.name)) this.swings.push(o); });   // hanging cages
    this._dust(scene, d.dust);
    if (d.rain && !lite) this._rain(scene, d.rain);
    if (d.mist && !lite) this._mist(scene, d.mist);
    if (d.water) {
      this._water(g.scene, d.water);
      const c = g.scene.getObjectByName('Crystals'); if (c) c.material = new THREE.MeshPhongMaterial({ color: 0x3cc4c8, emissive: 0x0b5f66, specular: 0xd8ffff, shininess: 60, flatShading: true, vertexColors: c.material.vertexColors });
    }
    if (d.storm) { this.stormT = 3; this.sky = g.scene.getObjectByName('Backdrop'); if (this.sky && this.sky.material) { this.sky.material = this.sky.material.clone(); this.skyE = this.sky.material.emissiveIntensity; } }
    return this;
  }

  _dust(scene, color) {
    const N = 220, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - .5) * 26; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - .5) * 8 - 1;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex(), color, size: .07, transparent: true, opacity: .55, depthWrite: false }));
    scene.add(this.dust);
  }

  _rain(scene, n) {
    const pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - .5) * 30, y = Math.random() * 9, z = Math.random() * 9 - 6;
      pos.set([x, y, z, x + .05, y + .42, z], i * 6);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8bce0, transparent: true, opacity: .2, depthWrite: false }));
    this.rain.frustumCulled = false; scene.add(this.rain);
  }

  /** Black Harbour: low fog drifting over the quay, behind the fighters and a little in front. */
  _mist(scene, color) {
    this.mist = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0, depthWrite: false, fog: false })), near = i > 9;
      s.position.set(-14 + i * 2.6 % 28, near ? .1 : .35 + (i % 3) * .3, near ? 2.2 : -2.6 - (i % 4) * 1.3); s.scale.set(9 + (i % 3) * 2, 2.6 + (i % 2), 1);
      scene.add(s); this.mist.push({ s, v: .16 + (i % 5) * .05, o: near ? .10 : .26 });
    }
  }

  /** The pool ripples and glints (moonlight at Siren's temple, the low sun at the harbour), and the waterfalls run. */
  _water(root, look) {
    this.waterT = { value: 0 };
    const v3 = c => `vec3(${c.map(x => x.toFixed(3)).join(',')})`;
    const mk = (name, frag, blend) => {
      const o = root.getObjectByName(name); if (!o) return;
      o.material = new THREE.ShaderMaterial({ uniforms: { uT: this.waterT }, transparent: blend, depthWrite: !blend, side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vW;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec3 vW;varying vec2 vU;uniform float uT;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
          ${frag}
          #include <colorspace_fragment>
          }` });
    };
    mk('Pool', `void main(){vec2 p=vW.xz;float a=n(p*vec2(1.6,5.)+vec2(uT*.25,uT*.5)),b=n(p*vec2(3.3,9.)-vec2(uT*.35,uT*.2));
      float w=a*.6+b*.4;float path=exp(-pow(p.x/(1.3+w*1.6),2.));               // the moon's road on the water
      float gl=smoothstep(.60,.80,w)*(.10+path*1.1);
      float f=smoothstep(1.1,.0,abs(abs(p.x)-6.75))*smoothstep(1.4,.0,abs(p.y+6.6))*(.35+.65*n(p*7.+uT*3.));   // foam under the falls
      gl_FragColor=vec4(mix(${v3(look.deep)},${v3(look.lit)},w)+${v3(look.glint)}*gl+vec3(.45,.7,.75)*f*${look.foam.toFixed(2)},1.);`, false);
    mk('Falls', `void main(){float s=n(vec2(vU.x*16.,vU.y*2.2+uT*2.4)),q=n(vec2(vU.x*38.,vU.y*5.+uT*3.6));float w=s*.6+q*.4;
      float e=smoothstep(0.,.16,vU.x+w*.08-.04)*smoothstep(1.,.84,vU.x-w*.08+.04);
      float foam=smoothstep(.16,.0,vU.y);
      gl_FragColor=vec4(mix(vec3(.07,.26,.31),vec3(.62,.85,.9),smoothstep(.38,.78,w)+foam*.5),e*(.35+.6*smoothstep(.25,.65,w)+foam*.3));`, true);
  }

  /** Stormforge: every few seconds lightning jumps between the clouds behind the cliff. */
  _storm(dt) {
    this.stormT -= dt;
    if (this.stormT <= 0) {
      this.stormT = 5 + Math.random() * 8;
      const x = this.camX + (Math.random() - .5) * 22, top = new THREE.Vector3(x, 11, -10.5), end = new THREE.Vector3(x + (Math.random() - .5) * 5, 2.2, -10.5);
      const m = boltMesh(strike(top, end, { forks: 4, depth: 6 }), { width: .32, color: 0x8ea4ff });
      this.scene.add(m); this.far = { m, t: 0, e: flashCurve() }; if (this.onThunder) this.onThunder();
    }
    const f = this.far; if (!f) return;
    f.t += dt; const e = f.t > 1 ? 0 : f.e(f.t);
    f.m.userData.set(e * .75);
    if (this.sky && this.skyE !== undefined) this.sky.material.emissiveIntensity = this.skyE * (1 + e * .9);
    if (f.t > 1) { this.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); this.far = null; }
  }

  /** Keep an x inside the arena bounds (with a body-width margin). */
  clampX(x, margin = 0.5) { return Math.min(this.boundR - margin, Math.max(this.boundL + margin, x)); }

  shake(amp = .08, t = .18) { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = Math.max(this.shakeT, t); this.shakeDur = this.shakeT; }

  /** Lightning flash for Stormforge's blue lights (3x for ~120 ms). */
  flash() { this.flashT = .12; }

  /** Camera tracks the fighters' midpoint and pulls back when they separate. */
  update(dt, t, xA, xB) {
    const mid = (xA + xB) / 2, gap = Math.abs(xA - xB);
    this.camX += (mid - this.camX) * Math.min(1, dt * 4);
    const zoom = Math.max(0, gap - 3.5) * .45;
    this.camZoom += (Math.min(zoom, 4) - this.camZoom) * Math.min(1, dt * 3);
    const c = this.camera, b = this.camBase;
    c.position.set(b.x + this.camX, b.y + this.camZoom * .08, Math.max(MIN_CAM_Z, b.z + this.camZoom));
    this.push += ((this.focus || 0) - this.push) * (1 - Math.exp(-dt * (this.focus ? 9 : 5)));   // final KO: move in
    if (this.push > .002) { c.position.z += (4.3 - c.position.z) * this.push; c.position.y += (1.25 - c.position.y) * this.push; c.position.x += (mid - c.position.x) * this.push; }
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      // smooth, decaying shake (layered sines) instead of a random jump every frame
      const k = Math.max(0, this.shakeT / (this.shakeDur || .2)), A = this.shakeAmp * k * k * .6;
      c.position.x += Math.sin(t * 73) * A + Math.sin(t * 41) * A * .5; c.position.y += Math.sin(t * 59 + 1) * A;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }

    for (const f of this.flames) { const k = .8 + Math.random() * .4; f.o.scale.set(f.s.x * (0.9 + k * .1), f.s.y * k, f.s.z * (0.9 + k * .1)); }
    this.cast.position.x = 1.6 + mid; this.cast.target.position.x = mid;
    for (const l of this.fireLights) l.o.intensity = l.i * (.86 + .1 * Math.sin(t * 9.1 + l.i) + .08 * Math.sin(t * 23.7));
    if (this.rain) {
      const a = this.rain.geometry.attributes.position, v = a.array;
      for (let i = 1; i < v.length; i += 6) { v[i] -= dt * 15; if (v[i] < 0) v[i] += 9; v[i + 3] = v[i] + .42; }
      a.needsUpdate = true;
    }
    if (this.waterT) this.waterT.value = t % 600;
    if (this.def.storm) this._storm(dt);
    if (this.flashT > 0) this.flashT -= dt;
    for (const l of this.blueLights) l.o.intensity = l.i * (this.flashT > 0 ? 3 : 1);
    if (this.chains) this.chains.rotation.z = Math.sin(t * .7) * .04;
    this.swings.forEach((o, i) => { o.rotation.z = Math.sin(t * .62 + i * 1.9) * .045; o.rotation.y = Math.sin(t * .23 + i * 2.3) * .35; });
    if (this.mist) for (const m of this.mist) { const p = m.s.position; p.x += dt * m.v; if (p.x > 15) p.x = -15; m.s.material.opacity = m.o * Math.min(1, (15 - Math.abs(p.x)) / 4); }

    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) + dt * .25, y = p.getY(i) + Math.sin(t + i) * dt * .05;
      if (x > 13) x = -13; p.setXY(i, x, y);
    }
    p.needsUpdate = true;
  }
}
