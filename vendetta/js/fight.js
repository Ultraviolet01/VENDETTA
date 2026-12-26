// Fight scene entry point: reads URL params, builds renderer + arena + fighters,
// drives the main loop and the HUD.
import * as THREE from 'three';
import { onProgress } from './assets.js';
import { Arena } from './arena.js';
import { FIGHTERS } from './fighters.js';
import { dress } from './outfit.js';
import { playSeal } from './seals.js';
import { Fighter } from './fighter.js';
import { Combat } from './combat.js';
import { KeyboardController } from './input.js';
import { Match } from './match.js';
import { Sim, TICK, GUARD } from './sim/core.js';
import { BOONS } from './sim/boons.js';
import { fightOf, finishFight, foes, FLOORS } from './descent.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const P = new URLSearchParams(location.search);
const mode = P.get('mode') || 'ai';
const free = mode === 'ai';
const ids = [P.get('p1'), P.get('p2')].map((v, i) => (v || ['VIPER', 'HAVOC'][i]).toUpperCase()).map(v => FIGHTERS[v] ? v : 'VIPER');
// The Descent (js/descent.js): the run waiting in this browser says who fights whom, and how.
const run = free && P.get('descent') === '1' ? JSON.parse(localStorage.getItem('vd.run') || 'null') : null;
if (free && P.get('descent') === '1' && (!run || run.state !== 'fight')) location.replace('Descent.html');
const first = free && P.get('first') === '1';   // a new player's first fight: gentle, one round, with hints (js/first.js)
const style = free && !P.get('demo') && !first && !P.get('story') && sessionStorage.getItem('vd.style') === '1' ? 1 : 0;   // second style: never in a duel
// Arena: the opponent's home stage (Viper: Sand Temple, Havoc: Stormforge Cliff, Siren: Tide Temple, Gallows: Black Harbour). ?arena= overrides.
const HOME = { VIPER: 'sandtemple', HAVOC: 'stormforge', SIREN: 'tidetemple', GALLOWS: 'blackharbour' };
const arenaId = (P.get('arena') || HOME[ids[1]] || 'sandtemple').toLowerCase();

// --- HUD wiring to the chosen fighters (text/images only, no restyle) ---
const names = document.querySelectorAll('.nm'), ports = document.querySelectorAll('.port');
ids.forEach((id, i) => {
  names[i].textContent = id;
  ports[i].style.cssText = `background:#14110f url(Face_${id[0] + id.slice(1).toLowerCase()}.png) center/cover` + (i ? ';transform:scaleX(-1)' : '');
});
HUD.loading(0);
const GLYPH = { dustBlind: '◌', bladeDash: '➶', lightning: 'ϟ', stunWave: '◎', heal: '✚', shield: '⬡', hook: '⚓' };
ids.forEach((id, i) => HUD.powers && HUD.powers(i + 1, ['q', 'e'].map(k => [k, FIGHTERS[id].powers[k].name, GLYPH[FIGHTERS[id].powers[k].id] || '✦'])));
HUD.health(1, 100); HUD.health(2, 100); ['q1', 'e1', 'q2', 'e2'].forEach(i => HUD.cooldown(i, 0));
onProgress(f => HUD.loading(Math.min(.99, f)));

// --- renderer / scene ---
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
// Light graphics for slow PCs: chosen automatically when a fight couldn't keep up (remembered for a
// day, see QUALITY), or with ?fx=low.
const LITE_KEY = 'vd.lite', lite = P.get('fx') === 'low' || (!!window.VDTouch && P.get('fx') !== 'high') || (P.get('fx') !== 'high' && Date.now() - (+localStorage.getItem(LITE_KEY) || 0) < 864e5);
renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const arena = new Arena(arenaId);
const fighters = [new Fighter(FIGHTERS[ids[0]], 1), new Fighter(FIGHTERS[ids[1]], 2)];
// outfits and the Seal this player picked (js/profile.js); the vault's boss dresses up, and twins never match
const look = window.VDProfile && !P.get('demo') ? VDProfile.look(ids[0]) : { o: 0, s: 0 };
fighters[0].outfit = look.o;
fighters[1].outfit = run && FLOORS[run.floor].boss ? 3 : ids[0] === ids[1] ? (look.o === 1 ? 2 : 1) : 0;

// Bloom: only HDR-bright things (lightning, sparks, flames) glow; the lit arena stays under threshold.
// ?fx=low turns it off; it also switches itself off if the frame rate stays low.
let composer = null, bloomPass = null;
if (!lite) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, null));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .55, .45, .95);
  composer.addPass(bloomPass); composer.addPass(new OutputPass());
}
let slow = 0;
// Adaptive quality: when frames run slow for a while, first lower the render resolution,
// then turn bloom off, then lower resolution again, so the fight stays fluid. ?fx=high disables this.
const QUALITY = [() => { setRatio(1); fighters.forEach(f => f.castShadow(false)); }, () => { if (composer) { composer.dispose(); composer = null; } try { localStorage.setItem(LITE_KEY, Date.now()); } catch (e) {} },
  () => setRatio(.8)];
let qStep = 0;
function setRatio(r) { renderer.setPixelRatio(r); resize(); }
function draw(dt) {
  if (composer) { composer.passes[0].camera = arena.camera; composer.render(dt); }
  else renderer.render(scene, arena.camera);
  if (P.get('fx') === 'high' || qStep >= QUALITY.length) return;
  slow = dt > 1 / 40 ? slow + dt : Math.max(0, slow - dt * .5);
  if (slow > .8) { QUALITY[qStep++](); slow = 0; console.info('quality step', qStep); }
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (arena.camera) { arena.camera.aspect = innerWidth / innerHeight; arena.camera.updateProjectionMatrix(); }
}
addEventListener('resize', resize);

// ---- the fight itself is the deterministic simulation (js/sim/core.js); this page only shows it.
// View fighter 0 is always this player. In a duel the host (player A) is sim fighter 0, so on the
// guest's screen the sim is mirrored (x -> -x) and view/sim indices are swapped.
const pvpRoom = !free ? JSON.parse(sessionStorage.getItem('vd.room') || 'null') : null;
const guest = !!pvpRoom && pvpRoom.role !== 'host';
export const game = { scene, arena, fighters, mode, ids, renderer, mySim: guest ? 1 : 0, mirror: guest ? -1 : 1, myLog: [], oppLog: [] };
game.viewOf = simIdx => simIdx ^ game.mySim;
game.simOf = viewIdx => viewIdx ^ game.mySim;
Object.defineProperty(game, 'fighting', { get: () => !!game.sim && game.sim.fighting && !game.halted });
const combat = game.combat = new Combat(game);
game.keyboard = new KeyboardController();
const drill = free && P.get('practice') === '1';   // practice mode (js/practice.js)
const tally = { throws: 0, sweeps: 0, overheads: 0, blocks: 0, hooks: 0 }; let myKey = '';   // for the daily goals (js/profile.js)
const diff = P.get('diff') || sessionStorage.getItem('vd.diff') || 'normal';
/** Build the simulation once its seed is known (against the AI: a random one; duels: mixed from both players). */
game.makeSim = seed => {
  if (game.sim) return game.sim;
  const [p1, p2] = guest ? [ids[1], ids[0]] : ids;
  const sim = game.sim = new Sim(run ? fightOf(run) : { p1, p2, seed, ai: !pvpRoom && !drill, level: first ? 'first' : diff, timed: true, aiP1: P.get('demo') ? diff : null,
    ...(first ? { need: 1, sides: [{}, { hp: 70, maxHp: 70 }] } : style ? { sides: [{ style }] } : {}) });
  if (sim.need === 1) document.querySelectorAll('.wins').forEach(e => { e.style.display = 'none'; });
  fighters.forEach((f, i) => f.bind(sim.fighters[game.simOf(i)], game.mirror));
  sim.on((type, d) => {
    if (game.drill) game.drill.event(type, d); if (game.coach) game.coach.event(type, d);
    if (type === 'attack' && d.i === game.mySim) myKey = d.key;
    else if (type === 'fx' && d.fx === 'hookHit' && d.i === game.mySim) tally.hooks++;
    else if (type === 'grab' && d.att === game.mySim) tally.throws++;
    else if (type === 'hit' && d.att === game.mySim) { if (myKey === 'sweep') tally.sweeps++; if (myKey === 'overhead') tally.overheads++; }
    else if (type === 'block' && d.def === game.mySim) tally.blocks++;
    if (type === 'attack') { const f = fighters[game.viewOf(d.i)]; f.onAttack && f.onAttack({ heavy: d.heavy, bone: d.foot ? 'RightFoot' : 'RightHand' }); return; }
    combat.onSim(type, d); match.onSim(type, d);
  });
  return sim;
};
// Default input source (against the AI): this player's keyboard; the AI side needs none.
// Every byte that drives the sim before the result is kept in game.myLog (what gets committed).
game.tickInputs = () => {
  if (game.sim.result) return [0, 0];
  const b = game.keyboard.sample(1); game.myLog.push(b); return [b, game.drill ? game.drill.tick() : 0];
};
if (mode !== 'ai' && !pvpRoom) setTimeout(() => VD.toast('PRACTICE OPPONENT', 'No room joined — this fight is against the AI.', 'info', 6000), 2500);

let shown = [];
// Guard meter: a thin bar under each health bar. It shows while the guard is below full or you are blocking,
// flashes red when it breaks, and fills from the same side as the health bar.
const guardEls = [];
function guardBar(i, frac, blocking) {
  if (!guardEls[i]) {
    if (!document.getElementById('vdGuardCss')) {
      const st = document.createElement('style'); st.id = 'vdGuardCss';
      st.textContent = '.vd-guard{height:7px;margin-top:5px;background:#0d0a08cc;border:1px solid #88ccff66;position:relative;overflow:hidden;opacity:0;transition:opacity .25s}.vd-guard.on{opacity:1}.vd-guard i{position:absolute;top:0;bottom:0;left:0;background:linear-gradient(#cfeaff,#5aa8ff);transition:width .1s}.vd-guard.r i{left:auto;right:0}.vd-guard.low i{background:linear-gradient(#ffb36a,#ff5a3a)}.vd-guard.broken{border-color:#ff5a3a}.vd-guard b{position:absolute;right:6px;top:-15px;font:700 10px Rajdhani,sans-serif;letter-spacing:.2em;color:#88ccff}.vd-guard.r b{right:auto;left:6px}';
      document.head.appendChild(st);
    }
    const bar = document.querySelectorAll('.bar')[i]; if (!bar) return;
    const el = document.createElement('div'); el.className = 'vd-guard' + (i ? ' r' : ''); el.innerHTML = '<i></i>';
    bar.insertAdjacentElement('afterend', el); guardEls[i] = el;
  }
  const el = guardEls[i], f = Math.max(0, Math.min(1, frac));
  el.firstChild.style.width = (f * 100).toFixed(1) + '%';
  el.classList.toggle('on', blocking || f < .999); el.classList.toggle('low', f < .34); el.classList.toggle('broken', f <= .001);
}

function syncHUD() {
  fighters.forEach((f, i) => {
    const hp = f.hp > 0 ? Math.max(1, Math.round(100 * f.hp / f.s.maxHp)) : 0;
    if (shown[i] !== hp) { HUD.health(i + 1, hp); shown[i] = hp; }
    for (const k of ['q', 'e']) HUD.cooldown(k + (i + 1), f.cd[k] / f.def.powers[k].cd);
    guardBar(i, f.guard / GUARD, f.state === 'block');
  });
  // Last Breath: tell the player once per match the moment it unlocks
  const me = fighters[0];
  if (game.fighting && !me.lbUsed && !me.lbTold && me.hp > 0 && me.hp < 30) { me.lbTold = true; game.prompt('H', 'LAST BREATH', 'ONE LUNGING STRIKE · ONCE PER MATCH', 3200); }
}

const match = game.match = new Match(game);
// The round starts once the simulation exists (in a duel: once both players are in).
let gate = null, gateGo, gateFail;
if (!free) gate = new Promise((r, j) => { gateGo = r; gateFail = j; });
const played = () => { if (window.VDPulse && !P.get('demo')) VDPulse.play(!free ? (mode === 'online' ? 'online' : 'friend') : drill ? 'practice' : first ? 'first' : run ? 'descent' : P.get('story') ? 'story' : 'ai', guest); };
game.onReady = () => {
  if (!gate) played();
  if (drill) { import('./practice.js').then(m => { game.drill = m.practice(game); game.makeSim(crypto.getRandomValues(new Uint8Array(32))); game.started = true; HUD.timer('∞'); }); return; }
  if (first && window.VDPulse) VDPulse.send('first_start');
  if (first) import('./first.js').then(m => { game.coach = m.coach(game); });
  if (!gate) { game.makeSim(crypto.getRandomValues(new Uint8Array(32))); game.started = true; return; }
  VD.toast('WAITING FOR YOUR OPPONENT', 'Connecting straight to their browser…', 'info', 5000);
  gate.then(() => { game.started = true; played(); }, e => VD.toast('FIGHT NOT STARTED', (e && e.message) || 'Your opponent could not be reached.', 'err', 10000));
};

// The deciding KO plays in slow motion with the camera pushed in. Only the picture slows: the simulation
// (and so the result, the input log and the opponent's screen) runs on at full speed underneath.
const SLOW = 1.15; let slowT = -1;
game.finalBlow = () => { slowT = 0; arena.focus = 1; };
function slowmo(dt) {
  if (slowT < 0) return 1;
  if (!game.sim.fighters.some(f => f.state === 'ko')) { slowT = -1; arena.focus = 0; return 1; }   // a duel's guess was corrected: no KO after all
  slowT += dt; if (slowT > SLOW + .5) arena.focus = .45;
  return slowT < SLOW ? .3 : slowT < SLOW + .3 ? .3 + .7 * (slowT - SLOW) / .3 : 1;
}

/** Per rendered frame: run the simulation in fixed 1/60 s ticks, then draw the views from it. */
let acc = 0;
game.step = (dt) => {
  if (!game.sim || !game.started) { fighters.forEach(f => { if (f.mixer) { f.mixer.update(dt); f.mouth.update(dt); } }); combat.update(dt); return; }
  // duels keep up to 0.5 s of owed time while waiting for the opponent's inputs, then catch up,
  // so a short network wait is a brief pause instead of the whole fight running in slow motion
  if (game.reconcile) game.reconcile();   // duels: fold in the opponent's real inputs (rollback)
  acc = Math.min(acc + dt, TICK * 30);   // a slow frame (weak GPU) still advances the fight in real time
  while (acc >= TICK && !game.halted) {
    const ins = game.tickInputs();
    if (!ins) break;                       // duel: waiting for the opponent's inputs (lockstep)
    game.sim.step(ins[0], ins[1]);
    acc -= TICK;
  }
  if (!game.sim.tick) return;   // before the first tick both stand at the middle in the simulation: keep the start spots boot() gave them
  const k = slowmo(dt);
  fighters.forEach(f => { f.slow = k < 1; f.sync(dt * k, game.sim.frozen && k === 1); });
  fighters.forEach(f => f.props(dt * k));
  combat.update(dt);
  syncHUD();
  match.step(dt);
};

// ---- The Descent: which floor this is, and the powers each side carries, under their power icons.
if (run) {
  const f = run.floor, foe = foes(run.seed)[f]; game.brand = foe.boss ? 'THE VAULT' : 'FLOOR ' + (f + 1);
  game.title = () => { document.getElementById('rd').textContent = foe.boss ? 'THE VAULT' : `FLOOR ${f + 1} / ${FLOORS.length}`; };
  [[run.p, run.style, run.boons], [foe.p, foe.style, foe.boons]].forEach(([p, st, boons], i) => {
    const e = document.createElement('div'); e.style.cssText = `font:700 13px/1.35 Rajdhani,sans-serif;letter-spacing:.08em;margin-top:7px;text-shadow:0 1px 3px #000,0 0 6px #000;color:${i ? '#bfe0ff' : '#ffd9b0'}`;
    e.innerHTML = [st ? FIGHTERS[p].style2.name : '', ...boons.map(k => `${BOONS[k].glyph} ${BOONS[k].name}`)].filter(Boolean).join('<br>');
    document.getElementById('q' + (i + 1)).parentElement.after(e);
  });
}

// ---- Sound (js/audio.js). Missing files are skipped, so this is safe before the sounds exist.
const SND = window.VDAudio || { play() {}, music() {}, preload() {} };
const WEAPON = { VIPER: 'dagger', HAVOC: 'punch', SIREN: 'spear', GALLOWS: 'spear' };
const POWER_SND = { dustBlind: 'viper_dust', bladeDash: 'viper_bladedash', stunWave: 'havoc_stunwave', heal: 'siren_heal', shield: 'siren_shield_up' };
const HIT_SND = { VIPER: 'hit_blade', HAVOC: 'hit_light', SIREN: 'hit_spear', GALLOWS: 'hit_heavy' };
const VOICE_FALLBACK = { heavy: 'attack' };   // until a fighter has a heavy yell, the attack grunt stands in
const speak = f => f && f.mouth ? (file, clock) => f.mouth.say(file, clock) : undefined;   // the fighter's lips follow the recording
const fighterBy = (name, state) => fighters.find(f => f.def.name === name && f.state === state) || fighters.find(f => f.def.name === name);
const voice = (f, line, chance = 1) => { const n = f.def.name.toLowerCase() + '_'; if (Math.random() < chance) SND.play(n + line, { vol: .9, fallback: VOICE_FALLBACK[line] && n + VOICE_FALLBACK[line], on: speak(f) }); };
fighters.forEach(f => {
  f.onAttack = mv => {
    SND.play(mv.bone === 'RightFoot' ? 'whoosh_kick' : 'whoosh_' + WEAPON[f.def.name], { vol: mv.heavy ? 1 : .75 });
    voice(f, mv.heavy ? 'heavy' : 'attack', mv.heavy ? .9 : .4);
  };
});
// The name of a signature move, under that player's power icons (over the fighters it hid behind the timer).
const sigEls = [];
function signatureName(i, name) {
  let e = sigEls[i]; const r = document.getElementById('q' + (i + 1)).parentElement.getBoundingClientRect();
  if (!e) {
    e = sigEls[i] = document.createElement('div');
    e.style.cssText = 'position:fixed;z-index:20;pointer-events:none;font:900 clamp(18px,2vw,30px) Cinzel,serif;letter-spacing:.06em;color:#f5c84b;text-shadow:0 2px 0 #000,0 0 14px #000,0 0 5px #000;transition:opacity .15s;opacity:0';
    document.body.appendChild(e);
  }
  const c = document.getElementById('c' + (i + 1)); if (c.getBoundingClientRect().top < r.bottom + 56) c.style.top = r.bottom + 56 + 'px';   // the hit counter sits below it, never on top
  e.textContent = name; e.style.top = r.bottom + 10 + 'px'; e.style[i ? 'right' : 'left'] = (i ? innerWidth - r.right : r.left) + 'px'; e.style.opacity = 1;
  clearTimeout(e.t); e.t = setTimeout(() => { e.style.opacity = 0; }, 1100);
}
combat.onEvent = (type, d) => {
  if (type === 'signature') return signatureName(d.i, d.name);
  if (type === 'hit' || type === 'ko') {
    SND.play(d.heavy ? 'hit_heavy' : HIT_SND[d.att.def.name] || 'hit_light', { vol: d.heavy ? 1 : .85, fallback: 'hit_light' });
    if (d.att.combo > 1) SND.play('combo_tick', { vol: .5, rate: 1 + .06 * Math.min(d.att.combo, 8), jitter: 0 });
    // eager taunt ("Come on!") on the 3rd hit of a combo: half the time, at most once per 10 s per fighter
    if (d.att.combo === 3 && type === 'hit' && Math.random() < .5 && (performance.now() - (d.att.tauntAt || -1e9)) > 10000) { d.att.tauntAt = performance.now(); setTimeout(() => voice(d.att, 'taunt'), 250); }
    if (type === 'ko') {
      voice(d.def, 'ko');
      // Viper's blade finish has its own fatal slice + thud; everyone else gets the cinematic slam and a body fall
      if (d.att.def.name === 'VIPER') SND.play('ko_dagger', { fallback: 'ko_slam', jitter: 0 });
      else { SND.play('ko_slam'); setTimeout(() => SND.play('body_fall'), 650); }
    }
    else voice(d.def, 'hurt', d.heavy ? .8 : .35);
  } else if (type === 'block') SND.play(d.def.def.name === 'HAVOC' ? 'block_arm' : 'block_metal', { vol: .8, fallback: 'block_metal' });
  else if (type === 'tech') SND.play('block_arm', { vol: 1, fallback: 'block_metal' });
  else if (type === 'grab') { SND.play('block_arm', { vol: .7, rate: .8 }); voice(d.att, 'heavy', .7); }
  else if (type === 'floor') SND.play('body_fall', { vol: .7 });
  else if (type === 'absorb') { if (d.def.shieldHp > 0) SND.play('siren_shield_hit', { fallback: 'block_metal' }); }
  else if (type === 'shieldBreak') SND.play('siren_shield_break');
  else if (type === 'hook') SND.play('whoosh_spear', { vol: 1, rate: .7 });
  else if (type === 'hookHit') SND.play('block_metal', { vol: 1, rate: .75 });
  else if (type === 'power') { if (POWER_SND[d.id]) SND.play(POWER_SND[d.id]); }
  else if (type === 'bolt') SND.play('havoc_lightning', { vol: 1, jitter: .05 });   // on impact, not on cast
};
match.onEvent = (type) => {
  if (type === 'round') {
    SND.play('round_bell', { jitter: 0 });
    // final round: the player's fighter calls "Give me everything you got!" (instead of "Let's go!")
    const fin = match.wins[0] === 1 && match.wins[1] === 1;
    const caller = fin && fighters[0];   // the player's fighter calls it (every fighter has the line)
    match.finalCall = !!caller;
    if (caller) setTimeout(() => SND.play(caller.def.name.toLowerCase() + '_final', { jitter: 0, on: speak(caller) }), 250);
  }
  else if (type === 'fight') { SND.play('fight_stinger', { jitter: 0, vol: .85 }); if (!match.finalCall) SND.play('fight_call', { jitter: 0 }); }   // "Let's go!"
  else if (type === 'end') {
    SND.music(null); const r = match.result; if (!r || r.draw) return;
    setTimeout(() => SND.play(r.winner.toLowerCase() + '_win', { on: speak(fighterBy(r.winner, 'win')) }), 1300);     // "I win!"
    setTimeout(() => SND.play(r.loser.toLowerCase() + '_lose', { on: speak(fighterBy(r.loser, 'ko')) }), 2500);    // "How did I lose?!" (fighters that have one)
  }
};
game.music = () => { if (sessionStorage.getItem('vd.capture') !== '1') SND.music(arenaId === 'sandtemple' ? 'fight_sandtemple' : 'fight_stormforge'); };
if (!first) game.music();   // a first visit fetches the fighters before the music (boot)
arena.onThunder = () => setTimeout(() => SND.play('havoc_lightning', { vol: .16, rate: .45 }), 700);   // far-off storm: the sound arrives late

// ---- Vendetta Seal: after winning the match, press H in the moment after the KO
// to seal it with your fighter's signature strike (shown on the result screen).
match.onEvent = (prev => (type, d) => {
  prev(type, d);
  if (type === 'end' && d && d.p1Won && !P.get('demo')) setTimeout(() => { if (match.state === 'done' && !match.left) game.prompt('H', 'SEAL THE VENDETTA', 'PRESS NOW', 1800); }, 950);
})(match.onEvent);
addEventListener('keydown', e => {
  if (e.code !== 'KeyH' || match.state !== 'done' || !match.result || !match.result.p1Won || match.result.sealed || match.left) return;
  match.result.sealed = true; seal(fighters[0], fighters[1], look.s);
  if (game.net) game.net.sendSeal(look.s);
});
function seal(w, l, n) {
  document.querySelectorAll('.vd-brandstamp').forEach(e => e.remove());   // the finisher is the show: clear the VICTORY stamp
  match.hold = match.t + playSeal({ combat, arena, sound: id => SND.play(id, { jitter: 0 }), onLand: () => setTimeout(() => VD.brand(window.VDProfile ? VDProfile.SEALS[w.def.name][n] : 'VENDETTA', 'SEALED', 1500), 450) }, w, l, n) + .3;
}
/** Duels: the opponent's outfit and Seal, over the direct link. Only looks: the simulation never sees them. */
game.look = look;
game.onLook = o => {
  if (ids[0] === ids[1] && o === look.o) o = o === 1 ? 2 : 1;   // mirror match: keep the two apart
  const wear = () => { if (game.sim && game.sim.fighting) return setTimeout(wear, 250); const f = fighters[1]; f.model ? dress(f.model, ids[1], o) : f.outfit = o; };   // new shaders: never mid-round
  wear();
};
game.onSeal = (n, tries = 8) => {
  const r = match.result;
  if (match.state !== 'done') { if (tries) setTimeout(() => game.onSeal(n, tries - 1), 250); return; }   // our copy of the KO is a moment behind
  if (r && !r.draw && !r.p1Won && !r.forced && !r.sealedBy && !match.left) { r.sealedBy = true; seal(fighters[1], fighters[0], n); }
};

// ---- Duels: this browser and the opponent's connect to each other (js/duel.js, js/link.js).
if (!free) (async () => {
  try {
    if (!pvpRoom || !pvpRoom.key) throw new Error('This duel is over. Start a new one from the menu.');
    const { startDuel } = await import('./duel.js');
    game.net = startDuel(game, pvpRoom.key, pvpRoom.role);
    game.net.ready.then(gateGo, gateFail);
  } catch (e) { console.warn('[duel]', e); gateFail(e); }
})();

/** Leave for Victory / Defeat with the match result (from P1's point of view). */
game.leave = async (r) => {
  if (window.VDPulse && !guest && !P.get('demo')) VDPulse.send('finished');
  const story = +(P.get('story') || 0);   // Vendetta Trail: win -> next scene, lose -> retry scene
  if (story) {
    if (window.VDProfile) VDProfile.story({ me: ids[0], opp: ids[1], win: r.p1Won, draw: !!r.draw, level: diff, perfect: r.p1Won && r.perfect, seal: r.p1Won && !!r.sealed, lb: r.p1Won && !!fighters[0].lbUsed, hits: r.stats.hits, combo: r.stats.bestCombo, ...tally });
    VD.go(r.p1Won ? (story < 3 ? `Cutscene.html?scene=fight${story + 1}&p1=${ids[0]}` : `Cutscene.html?scene=end&p1=${ids[0]}`) : `Cutscene.html?scene=retry&p1=${ids[0]}&n=${story}`);
    return;
  }
  if (run) {
    sessionStorage.setItem('vd.last', JSON.stringify({ done: 1, level: FLOORS[run.floor].level.replace('first', 'easy'), win: r.p1Won, opp: ids[1], perfect: r.perfect, seal: !!r.sealed, lb: !!fighters[0].lbUsed, hits: r.stats.hits, combo: r.stats.bestCombo, ...tally }));
    localStorage.setItem('vd.run', JSON.stringify(finishFight(run, game.sim, run.day ? btoa(String.fromCharCode(...game.myLog)) : null)));
    return VD.go('Descent.html');
  }
  if (first) { localStorage.setItem('vd.played', '1'); window.VDPulse && VDPulse.send('first_end'); }
  const q = new URLSearchParams({ mode, p1: ids[0], p2: ids[1] });
  try { sessionStorage.setItem('vd.last', JSON.stringify({ done: 1, level: diff, hits: r.stats.hits, combo: r.stats.bestCombo, ...tally })); } catch (e) { /* progress only */ }
  if (pvpRoom) { q.set('room', pvpRoom.key || '1'); sessionStorage.removeItem('vd.room'); }
  q.set('mode', mode);
  if (r.p1Won) {
    q.set('w', r.winner); q.set('vs', r.loser); q.set('score', r.score);
    if (r.perfect) q.set('perfect', '1');
    if (r.sealed) q.set('seal', '1');
    if (fighters[0].lbUsed) q.set('lb', '1');
    q.set('hits', r.stats.hits); q.set('combo', r.stats.bestCombo); q.set('powers', r.stats.powers); q.set('time', r.time);
    VD.go('Victory_Screen.html?' + q);
  } else {
    q.set('me', ids[0]); q.set('w', r.winner || ids[1]); q.set('score', r.scoreP1);
    if (r.draw) q.set('draw', '1');   // a draw shows on the Defeat screen as DRAW
    VD.go('Defeat_Screen.html?' + q);
  }
};
window.__vd = game;   // debug handle

async function boot() {
  try {
    await Promise.all([arena.load(scene, renderer, lite), ...fighters.map(f => f.load(scene))]);
    if (lite) { setRatio(1); fighters.forEach(f => f.castShadow(false)); }
  } catch (e) {
    console.error(e); VD.toast('LOAD FAILED', 'Could not load the arena or fighters. Refresh to retry.', 'err', 8000); return;
  }
  resize();
  fighters[0].x = arena.spawn1.x; fighters[1].x = arena.spawn2.x;
  fighters[0].trail.tint(window.VDProfile && VDProfile.trailColor()); fighters[0].foe = fighters[1]; fighters[1].foe = fighters[0];
  fighters[0].face(fighters[1]); fighters[1].face(fighters[0]); fighters.forEach(f => f.snap());
  // the loading screen stays up through the warm-up below (shader compiles can take seconds on
  // some GPUs) and the first real frames, so the arena never shows half-drawn or blank
  // Warm up: compile every shader and run each effect once, far off-screen, so the first
  // real hit / power never stalls the frame (that was the random "hang" mid-fight).
  try {
    const v = combat.vfx, far = new THREE.Vector3(900, 1, 0), w = 0xffffff;
    v.shockwave(far, w, 2); v.slash(far, 1, w); v.dust(far, 1); v.flare(far, w, 2, .1); v.streaks(far, w, 6, 4, .1, 1);
    v.arc(far, far.clone().add(new THREE.Vector3(2, 0, 0)), w, .1); v.shatter(far, w);
    renderer.compile(scene, arena.camera);
    if (composer) { composer.passes[0].camera = arena.camera; composer.render(.016); } else renderer.render(scene, arena.camera);
  } catch (e) { console.warn('[warmup]', e); }
  // Lift the cover only when a real picture is finished: a few frames drawn, then wait for the GPU itself
  // (reading one pixel back does that). By count of frames alone, slow GPUs showed a white half-drawn arena.
  let drawn = 0;
  const lift = () => {
    if (++drawn !== 4) return;
    try { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } catch (e) {}
    HUD.loading(1);
  };
  if (first) game.music();
  game.onReady && game.onReady();
  let last = performance.now(), t = 0;
  // Capture mode (sessionStorage vd.capture=1): no real-time loop; a recorder calls __frame()
  // once per video frame, so the game advances exactly 1/30 s per frame and nothing skips.
  if (sessionStorage.getItem('vd.capture') === '1') {
    window.__frame = (render = true) => {
      const dt = 1 / 30; t += dt;
      game.step(dt);
      arena.update(dt, t, fighters[0].x, fighters[1].x);
      if (render) { if (composer) { composer.passes[0].camera = arena.camera; composer.render(dt); } else renderer.render(scene, arena.camera); }
    };
    HUD.loading(1); window.__ready = true; return;
  }
  renderer.setAnimationLoop(now => {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;   // the first frame can be stamped before the warm-up: never owe time (the fighters stood frozen that long)
    if (game.paused) { draw(0); lift(); return; }
    t += dt;
    game.step(dt);
    arena.update(dt, t, fighters[0].x, fighters[1].x);
    draw(dt);
    lift();
  });
}
boot();

// ---- Pause (Esc / P / button): fights against the AI only. Never in a duel against a person.
if (mode === 'ai' && !P.get('demo') && sessionStorage.getItem('vd.capture') !== '1') {
  const st = document.createElement('style');
  st.textContent = '.vd-pause{position:fixed;inset:0;z-index:9000;background:#050404d9;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:Rajdhani,sans-serif;color:#f0e6d6}.vd-pause.on{display:flex}.vd-pause h2{font:900 44px Cinzel,serif;letter-spacing:.3em;margin:0 0 14px;padding-left:.3em}.vd-pause button{width:300px;font:700 20px Rajdhani,sans-serif;letter-spacing:.3em;color:#f0e6d6;background:#14110fd9;border:2px solid #a8743a;padding:13px 0;cursor:pointer;transition:.2s}.vd-pause button:hover{background:#ff8a2a;color:#14110f;border-color:#ff8a2a;transform:scale(1.05)}.vd-pause .vol{display:flex;flex-direction:column;gap:10px;margin-top:10px;width:300px}.vd-pause label{display:flex;justify-content:space-between;align-items:center;font:700 13px Rajdhani,sans-serif;letter-spacing:.2em;opacity:.85}.vd-pause input[type=range]{width:160px;accent-color:#ff8a2a;cursor:pointer}.vd-pause small{opacity:.55;letter-spacing:.2em;font-size:13px}.vd-pbtn{position:fixed;bottom:.6vh;left:3vw;z-index:9999;height:28px;padding:0 12px;font:700 13px Rajdhani,sans-serif;letter-spacing:.2em;color:#f0e6d6;background:#14110fcc;border:1px solid #a8743a;cursor:pointer}.vd-pbtn:hover{background:#ff8a2a;color:#14110f}@media(max-width:760px){.vd-pbtn{display:none}}';
  document.head.appendChild(st);
  const ov = document.createElement('div'); ov.className = 'vd-pause';
  ov.innerHTML = '<h2>PAUSED</h2><button data-a="r">RESUME</button><button data-a="q">QUIT FIGHT</button><div class="vol"><label>SOUND FX <input type="range" min="0" max="1" step="0.05" id="vSfx"></label><label>MUSIC <input type="range" min="0" max="1" step="0.05" id="vMus"></label></div><small>ESC / P TO RESUME · M MUTE</small>';
  document.body.appendChild(ov);
  const vs = ov.querySelector('#vSfx'), vm = ov.querySelector('#vMus'), A = window.VDAudio;
  if (A) { vs.value = A.sfx; vm.value = A.musicVol; vs.oninput = () => A.setVolume(+vs.value, null); vm.oninput = () => A.setVolume(null, +vm.value); }
  [vs, vm].forEach(r => r.addEventListener('keydown', e => { if (e.key !== 'Escape' && e.code !== 'KeyP') e.stopPropagation(); }));
  const pb = document.createElement('button'); pb.className = 'vd-pbtn'; pb.textContent = 'II PAUSE'; pb.title = 'Pause (Esc or P)';
  document.body.appendChild(pb);
  const canPause = () => !match.left && match.state !== 'done';
  const setP = on => {
    if (on && !canPause()) return;
    game.paused = on; ov.classList.toggle('on', on); pb.blur();
  };
  game.pause = setP;
  pb.onclick = () => setP(!game.paused);
  ov.onclick = e => { const a = e.target.dataset && e.target.dataset.a; if (a === 'r') setP(false); if (a === 'q') VD.go(run ? 'Descent.html' : 'Mode_Select.html'); };
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); setP(!game.paused); } });
  addEventListener('blur', () => { if (!game.paused && game.fighting) setP(true); });
}


// Big centre key prompt for short timed actions (Last Breath, Seal).
{ const el = document.createElement('div'); el.className = 'vd-prompt'; document.body.appendChild(el); let t = 0;
  game.prompt = (key, title, sub, ms = 2000) => { el.innerHTML = `<kbd>${key}</kbd><div>${title}<small>${sub}</small></div>`; el.classList.add('show'); clearTimeout(t); t = setTimeout(() => el.classList.remove('show'), ms); };
  addEventListener('keydown', e => { if (e.code === 'KeyH') el.classList.remove('show'); }); }
