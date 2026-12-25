// Outfit colours (view only). One texture per fighter is recoloured in the shader: each outfit names a new
// colour for the cloth and leather, one for the metal, and one for the accents; skin and mouths keep theirs.
// Names, challenges and what is unlocked live in js/profile.js; the first outfit is the model as made.
import * as THREE from 'three';

// cloth, metal, accent (sRGB) · lift: how bright the darkest cloth gets
export const OUTFITS = {
  VIPER: [null, { cloth: '#7d1420', metal: '#77767f', accent: '#d8b36a', lift: 1.5 }, { cloth: '#cdc3ac', metal: '#c98a2c', accent: '#7a4a1c', lift: 1.9 }, { cloth: '#3a2468', metal: '#aab4c8', accent: '#9a5cff', lift: 1.6 }],
  HAVOC: [null, { cloth: '#3a3a3e', metal: '#e8731c', accent: '#e8731c', lift: 1.2 }, { cloth: '#2f6fa8', metal: '#d8ecf8', accent: '#cfe6f5', lift: 1.5 }, { cloth: '#141416', metal: '#e0ac35', accent: '#d09a22', lift: 1.0 }],
  SIREN: [null, { cloth: '#d8543e', metal: '#f2d9b0', accent: '#ffb08a', lift: 1.3 }, { cloth: '#2f7d4a', metal: '#d0ae52', accent: '#a8d070', lift: 1.2 }, { cloth: '#b9bccd', metal: '#7d60d0', accent: '#5a48a8', lift: 1.15 }],
  GALLOWS: [null, { cloth: '#8f4526', metal: '#b9a184', accent: '#3f3a36', lift: 2.4 }, { cloth: '#b5ab90', metal: '#8d9aa0', accent: '#3d4a50', lift: 2.0 }, { cloth: '#30508a', metal: '#d8c078', accent: '#8a6c30', lift: 2.4 }],
};
// which texels are skin, by fighter: hue H (0..1), saturation S and brightness V of the texture itself, M = metal,
// and vAt = the place on the standing body (feet y -1, crown y 1)
const SKIN = {
  VIPER: '(step(.7,vAt.y)+step(.33,abs(vAt.x)))*smoothstep(.34,.42,V)*smoothstep(.22,.3,S)*smoothstep(.68,.6,S)*(1.-M)',
  HAVOC: 'smoothstep(.30,.38,V)*smoothstep(.10,.17,S)*smoothstep(.62,.54,S)*step(H,.12)*(1.-M*.8)+step(.74,vAt.y)*step(abs(vAt.x),.2)',
  SIREN: 'smoothstep(.28,.36,V)*smoothstep(.14,.22,S)*step(H,.14)',
  GALLOWS: '1.-clamp(step(.22,H)*step(H,.56)*smoothstep(.24,.36,S)+smoothstep(.30,.42,S)*step(.04,H)*step(H,.17),0.,1.)',   // only the green cloth and the brown leather are dyed
};
// which texels take the accent: red cloth, or Gallows' brown belts and boots
const TRIM = { GALLOWS: 'smoothstep(.30,.42,S) * step(.05, V) * step(.04, H) * step(H, .17)' };
const FRAG = (skin, trim) => `#include <map_fragment>
  { vec3 b = pow(max(diffuseColor.rgb, 0.), vec3(1. / 2.2)); float V = max(b.r, max(b.g, b.b)), m = min(b.r, min(b.g, b.b)), S = V > .001 ? (V - m) / V : 0., d = max(V - m, .0001);
    float H = V == b.r ? mod((b.g - b.b) / d, 6.) / 6. : V == b.g ? ((b.b - b.r) / d + 2.) / 6. : ((b.r - b.g) / d + 4.) / 6.;
    #ifdef USE_METALNESSMAP
      float M = smoothstep(.35, .7, texture2D(metalnessMap, vMetalnessMapUv).b);
    #else
      float M = 0.;
    #endif
    float keep = clamp(${skin}, 0., 1.);
    float blade = smoothstep(.62, .75, V) * smoothstep(.16, .08, S);
    float L = dot(b, vec3(.3, .59, .11)), red = ${trim || 'smoothstep(.22, .34, S) * step(.08, V) * (H < .032 || H > .9 ? 1. : 0.)'};
    vec3 dye = mix(mix(uCloth, uAccent, red * uRed), uMetal, M);
    float k = clamp(L * uLift * 1.6 + .06, 0., 1.25);
    diffuseColor.rgb = mix(pow(dye * k, vec3(2.2)), diffuseColor.rgb, max(keep, blade)); }`;

/** Dress a loaded model. Each model gets its own materials, so two of the same fighter can differ; 0 undoes it. */
export function dress(model, name, index) {
  const o = (OUTFITS[name] || [])[index | 0];
  const done = new Map();
  model.traverse(x => {
    if (!x.isMesh || /Mouth$/.test(x.name) || !x.material.map) return;
    const base = x.userData.plain || (x.userData.plain = x.material); if (!o) { x.material = base; return; }
    if (!done.has(base)) {
      const m = base.clone(), rgb = h => { const c = new THREE.Color(h).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { uCloth: { value: rgb(o.cloth) }, uMetal: { value: rgb(o.metal) }, uAccent: { value: rgb(o.accent) }, uLift: { value: o.lift }, uRed: { value: name === 'VIPER' ? 0 : 1 } });
        sh.vertexShader = 'varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
        sh.fragmentShader = 'varying vec3 vAt; uniform vec3 uCloth, uMetal, uAccent; uniform float uLift, uRed;\n' + sh.fragmentShader.replace('#include <map_fragment>', FRAG(SKIN[name], TRIM[name]));
      };
      m.customProgramCacheKey = () => 'outfit-' + name;
      done.set(base, m);
    }
    x.material = done.get(base);
  });
}
