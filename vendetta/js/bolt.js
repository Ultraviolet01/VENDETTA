// Lightning drawn as one mesh: branching, camera-facing ribbons with a white-hot core and a soft
// coloured glow. One draw call per strike (it used to be hundreds of little cylinders).
import * as THREE from 'three';
const R = Math.random;

/** Jagged line from a to b by midpoint displacement (what real discharge paths look like). */
export function jag(a, b, rough = .5, depth = 6, flat = .3) {
  let pts = [a, b];
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], m = p.clone().lerp(q, .38 + R() * .24), len = p.distanceTo(q);
      m.x += (R() - .5) * len * rough; m.y += (R() - .5) * len * rough * .3; m.z += (R() - .5) * len * rough * flat;
      out.push(m, q);
    }
    pts = out;
  }
  return pts;
}

/** A full strike from the sky: main channel plus forks that die out in mid-air. */
export function strike(top, ground, { forks = 7, rough = .34, depth = 7 } = {}) {
  const main = jag(top, ground, rough, depth), ch = [{ pts: main, w: 1, delay: 0 }];
  const span = top.distanceTo(ground);
  for (let i = 0; i < forks; i++) {
    const k = 4 + (R() * main.length * .75 | 0), from = main[k], side = R() < .5 ? -1 : 1, len = span * (.12 + R() * .22);
    const fork = jag(from, from.clone().add(new THREE.Vector3(side * len * (.4 + R() * .5), -len * (.5 + R() * .5), (R() - .5) * len * .3)), .55, 5);
    const at = k / main.length; ch.push({ pts: fork, w: .5, delay: at });
    if (R() < .7) { const m = fork[fork.length * (.3 + R() * .4) | 0], l2 = len * .5; ch.push({ pts: jag(m, m.clone().add(new THREE.Vector3(-side * l2 * R(), -l2, 0)), .55, 4), w: .28, delay: at + .12 }); }
  }
  return ch;
}

const VERT = `attribute vec3 dir;attribute vec3 k;varying vec2 vS;varying float vD;uniform float uW;
  void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 t=normalize((modelViewMatrix*vec4(dir,0.)).xyz);
    vec3 s=cross(t,normalize(v.xyz));s/=max(length(s),.001);
    v.xyz+=s*k.x*uW*k.y;vS=vec2(k.x,k.y);vD=k.z;gl_Position=projectionMatrix*v;}`;
const FRAG = `varying vec2 vS;varying float vD;uniform float uE,uHead;uniform vec3 uCol;
  void main(){if(vD>uHead)discard;float x=abs(vS.x);
    float core=exp(-x*x*260.),glow=(exp(-x*7.)-.0009)*.42+exp(-x*x*26.)*.35;
    float tip=1.+1.5*smoothstep(.10,.0,uHead-vD)*step(uHead,1.4);
    vec3 c=vec3(1.,1.,1.)*core*3.2+uCol*glow*1.7;
    gl_FragColor=vec4(c*uE*tip*(.35+.65*vS.y),1.);}`;

/** channels: [{pts, w (0..1 thickness), delay}] -> Mesh. userData.set(energy, head): head 0..1+ grows it. */
export function boltMesh(channels, { width = .5, color = 0x7f9dff } = {}) {
  const P = [], D = [], K = [], I = [];
  for (const c of channels) {
    const n = c.pts.length, d = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const p = c.pts[i], u = i / (n - 1);
      d.subVectors(c.pts[Math.min(n - 1, i + 2)], c.pts[Math.max(0, i - 2)]).normalize();   // averaged, so sharp joints don't fold the ribbon
      const w = c.w * (c.w < 1 ? 1 - u * .85 : 1), dl = c.delay + u * (c.w < 1 ? .3 : 1);
      for (const s of [-1, 1]) { P.push(p.x, p.y, p.z); D.push(d.x, d.y, d.z); K.push(s, w, dl); }
      if (i) { const b = P.length / 3 - 4; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('dir', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uW: { value: width }, uE: { value: 1 }, uHead: { value: 9 }, uCol: { value: new THREE.Color(color) } },
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false;
  o.userData.set = (e, head = 9) => { m.uniforms.uE.value = e; m.uniforms.uHead.value = head; o.visible = e > .002; };
  return o;
}

/** Brightness over time of a real flash: first stroke, short dark gaps, one or two re-strikes, afterglow. */
export function flashCurve() {
  const re = [.13 + R() * .05, .30 + R() * .08].slice(0, R() < .6 ? 2 : 1), a = [1, ...re.map(() => .55 + R() * .4)], at = [0, ...re];
  return t => { let e = 0; at.forEach((s, i) => { if (t >= s) e = Math.max(e, a[i] * Math.exp(-(t - s) * 16)); if (t >= s) e = Math.max(e, a[i] * .22 * Math.exp(-(t - s) * 4.5)); }); return e; };
}
