// In-engine cutscene player: arena + fighter models, scripted camera, voiced and subtitled lines.
// Usage: Cutscene.html?scene=fight1|fight2|fight3|retry|end&p1=VIPER[&n=2][&next=Page.html]
// (the storyline intro is IntroVideo.html now)
import * as THREE from 'three';
import { Arena } from './arena.js';
import { FIGHTERS } from './fighters.js';
import { Fighter } from './fighter.js';
import { Carry } from './carry.js';
import { headOf, closeUp, talkFrame, release } from './mouth.js';
import { LINES, WHO, COLOR, SHOT, scene as buildScene, fightURL } from './story.js';

const P = new URLSearchParams(location.search);
const name = P.get('scene') || 'fight1';
if (name === 'intro') location.replace('IntroVideo.html?next=' + encodeURIComponent(P.get('next') || 'Character_Select_3D.html?mode=story'));
const p1 = (P.get('p1') || 'VIPER').toUpperCase();
const n = +(P.get('n') || 1);
const $ = id => document.getElementById(id);
const sc = name === 'intro' ? { arena: 'stormforge', actors: [], shots: [] } : buildScene(name, p1);

const here = location.pathname.replace(/[^/]*$/, '');
const quiet = () => { try { window.parent.__vdMusic && window.parent.__vdMusic.vol(.1); } catch (e) {} };
quiet();

const nextURL = () => {
  if (/^fight\d$/.test(name)) return fightURL(p1, +name.slice(5));
  if (name === 'retry') return fightURL(p1, n);
  return 'Mode_Select.html';
};
let leaving = false;
const leave = () => {
  if (leaving) return; leaving = true;
  if (name === 'end') localStorage.setItem('vd.storyCleared', '1');
  cur && cur.pause();
  $('fade').style.opacity = 1; setTimeout(() => { location.href = nextURL(); }, 700);
};
$('skip').onclick = leave;
// centred 'press Esc to skip' hint, shown for the first 6 seconds of every cutscene
setTimeout(() => $('hint').classList.add('on'), 300); setTimeout(() => $('hint').classList.remove('on'), 6300);
addEventListener('keydown', e => { if (e.key === 'Escape') leave(); });

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
const scene3 = new THREE.Scene();
const arena = new Arena(sc.arena);
let actors = [], cur = null;

const clipFor = (f, c) => c === 'win' ? f.def.clips.win : c === 'ko' ? f.def.clips.ko : f.def.clips.idle;
async function setup() {
  await arena.load(scene3, renderer);
  for (const [id, x, face, clip, shadow] of sc.actors) {
    const f = new Fighter(FIGHTERS[id], 1); if (id === new URLSearchParams(location.search).get('p1') && !shadow && window.VDProfile) f.outfit = VDProfile.look(id).o;
    await f.load(scene3);
    f.root.position.set(x, 0, 0); f.faceDir = face; f.root.rotation.y = face * Math.PI / 2;
    if (shadow) f.model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(.55); if (o.material.emissive) { o.material.emissive.setRGB(.25, .02, .4); o.material.emissiveIntensity = o.material.emissiveMap ? .35 : .06; } } });
    f.play(clipFor(f, clip), { speed: clip === 'idle' ? f.def.idleSpeed : 1, loop: clip === 'idle', clamp: clip !== 'idle' });
    actors.push({ f, x, id, shadow: !!shadow, clip, carry: f.anchor ? new Carry(f.model, scene3, null, f) : null });
  }
  arena.camera.aspect = innerWidth / innerHeight; arena.camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); arena.camera.aspect = innerWidth / innerHeight; arena.camera.updateProjectionMatrix(); });

// audio length per line (loaded lazily when the shot starts)
const lineAudio = id => { const a = new Audio(here + 'sound/story/' + id + '.mp3'); a.volume = localStorage.getItem('vd.mute') === '1' ? 0 : .95; return a; };
const dur = a => new Promise(r => { if (a.readyState > 0 && isFinite(a.duration)) return r(a.duration); a.onloadedmetadata = () => r(a.duration); a.onerror = () => r(3); setTimeout(() => r(3.5), 2500); });

let face = null;
let shot = null, t = 0, idx = -1, shotEnd = 0, camFrom, camTo, lookFrom, lookTo;
const V = (a) => new THREE.Vector3(...a);
async function startShot(i) {
  const s = sc.shots[i]; idx = i;
  const ax = actors[s.actor ?? 0]?.x ?? 0, bx = (actors[1] ? actors[1].x : actors[0].x + 1.3);
  const geo = SHOT[s.cam]({ ax, bx });
  let a = null, d = 0;
  if (s.line) { a = lineAudio(s.line); d = await dur(a); }
  const total = d + (s.hold || .5);
  // a fighter speaks: their lips follow the recording and the camera moves in on the face
  actors.forEach(o => { o.f.mouth.stop(); release(o.f); o.f.root.rotation.y = o.f.faceDir * Math.PI / 2; }); face = null;
  if (s.line) {
    const [v, , fx] = LINES[s.line], who = actors.filter(o => o.id[0] === v), sp = who.find(o => o.shadow === (fx === 'shadow')) || who[0];
    if (sp) {
      sp.f.mouth.say('story/' + s.line + '.mp3', () => a.ended ? null : a.currentTime);
      face = sp.f; const c = closeUp(face); geo.pos = c.pos; geo.look = c.look;
    }
  }
  camFrom = V(geo.pos); lookTo = V(geo.look); lookFrom = lookTo.clone();
  camTo = camFrom.clone().lerp(lookTo, s.push || 0);
  shot = { start: t, total, s };
  if (s.line) {
    const [v, text] = LINES[s.line]; $('who').textContent = WHO[v]; $('who').style.color = COLOR[v]; $('txt').textContent = text; $('sub').classList.add('on');
    setTimeout(() => { if (idx === i && !leaving) { cur = a; a.play().catch(() => {}); } }, 180);
  } else $('sub').classList.remove('on');
}

async function boot() {
  if (name === 'intro') return;
  await setup();
  $('ld').style.opacity = 0; setTimeout(() => $('ld').remove(), 650);
  await startShot(0);
  let last = performance.now(), busy = false;
  renderer.setAnimationLoop(now => {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; t += dt;
    actors.forEach(({ f, carry, clip }) => { if (carry) carry.before(); if (f === face) talkFrame(f, dt); else { f.mixer.update(dt); f.mouth.update(dt); } if (carry) carry.after(dt, clip !== 'idle'); });
    if (face) { const h = headOf(face); lookTo.lerp(h, 1 - Math.exp(-dt * 4)); }
    arena.update(dt, t, 0, 0);
    if (shot) {
      const k = Math.min(1, (t - shot.start) / shot.total), e = k * k * (3 - 2 * k) * .5 + k * .5;
      arena.camera.position.copy(camFrom).lerp(camTo, e);
      // slow handheld drift
      arena.camera.position.x += Math.sin(t * .6) * .02; arena.camera.position.y += Math.sin(t * .8) * .012;
      arena.camera.lookAt(lookTo);
      if (k >= 1 && !busy && !leaving) {
        busy = true; $('sub').classList.remove('on');
        if (idx + 1 < sc.shots.length) startShot(idx + 1).then(() => { busy = false; });
        else {
          shot = null;
          if (sc.title) { $('ttl').innerHTML = sc.title + ''; $('ttl').classList.add('on'); setTimeout(leave, 3000); }
          else setTimeout(leave, 400);
        }
      }
    }
    renderer.render(scene3, arena.camera);
  });
}
boot().catch(e => { console.error(e); leave(); });
