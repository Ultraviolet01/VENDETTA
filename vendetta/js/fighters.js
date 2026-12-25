// Fighter definitions: files, clips, move tables, powers.
// Move fields:
//   clip   animation name in the GLB
//   bone   strike bone ('RightHand' | 'LeftHand' | 'RightFoot' | 'LeftFoot'); its world
//          position at the strike frame is found automatically (see Fighter.calibrate)
//   ext    weapon length beyond the bone, along the facing direction (m)
//   dmg    damage on clean hit (HP out of 100); stun = hit-stun seconds
//   speed  base playback rate; end = fraction of the clip where the move ends (cuts the settle)
//   lunge  max forward slide during startup to connect (m)
//   heavy  true → knocks the target down + camera shake
//   low    must be blocked crouching (S + L); high must be blocked standing (L)
//   gap    clip speed-up between the hits of a multi-hit move, so the string is a true combo
//   hitAt  fixed strike time(s) in clip seconds, when the strike isn't the clip's longest reach
//   su     startup in seconds, when it differs from the shared table in js/sim/core.js
//   finish the last hit of the string knocks down
//   air    [from, to] on the attack clock: off the ground, so sweeps and throws pass underneath
// sig1 (S + U) and sig2 (S + I) are signature moves only that fighter has. Their poses are in js/signature.js,
// so their timing is written here (dur, hits, at, reach) instead of being measured from a clip.
// style2 is the fighter's second style, for fights against the AI and The Descent (duels always use the first):
//   dmg   every strike's damage is multiplied by this     walk  walking speed multiplier
//   cd    power cooldown multipliers                      boons built-in powers from js/sim/boons.js
// Every fighter also has a throw (G, or L + J): js/sim/core.js THROW; each one's own way of doing it is in js/signature.js.
export const FIGHTERS = {
  VIPER: {
    name: 'VIPER', slips: true, file: 'Viper_animated.glb', size: 3081208, color: 0xc9a15a,
    walk: 2.6, height: 1.8, tough: .98,   // damage taken multiplier
    idleSpeed: 1.25,
    clips: {
      idle: 'Sword And Shield Idle', walk: 'Sword And Shield Walk', back: 'Walking Backwards',
      block: 'Sword And Shield Block', dash: 'Running Dive Roll',
      hit: ['Head Hit', 'Hit To Body', 'Head Hit 2'], bigHit: 'Hit To Head', stunned: 'Stunned',
      down: 'Knocked Down', ko: 'Dying', koSpeed: 1.6, koAt: .75, win: 'Golf Putt Victory', winAt: 3, getUp: 'Getting Up',
    },
    moves: {
      light: { clip: 'Sword And Shield Slash 2', bone: 'RightHand', ext: .3, dmg: 7, stun: .35, speed: 1.5, end: .7, lunge: .7 },
      combo: { clip: 'Two Hand Sword Combo', bone: 'RightHand', ext: .3, dmg: 5, stun: .7, speed: 1.6, end: .52, lunge: .9, multi: 2, gap: 1.4 },
      thrust: { clip: 'Stabbing', bone: 'RightHand', ext: .35, dmg: 8, stun: .4, speed: 1.6, end: .65, lunge: 1.0 },
      kick: { clip: 'Mma Kick 2', bone: 'RightFoot', ext: .05, hitAt: [.69], dmg: 6, stun: .4, speed: 1.5, end: .7, lunge: .6 },
      heavy: { clip: 'Mma Kick 3', bone: 'RightFoot', ext: .05, dmg: 11, stun: .6, speed: 1.3, end: .75, lunge: .8, heavy: true },
      sweep: { clip: 'Mma Kick', bone: 'RightFoot', ext: .05, dmg: 6, stun: .4, speed: 1.4, end: .92, lunge: .5, low: true, trip: true, y: .25 },
      overhead: { clip: 'Sword And Shield Slash', bone: 'RightHand', ext: .6, dmg: 9, stun: .55, speed: 1.3, end: .9, lunge: .9, high: true, hitAt: [2.62], y: 1.2 },
      sig1: { clip: 'Sword And Shield Idle', name: 'SAND CYCLONE', bone: 'RightHand', ext: .3, dmg: 7, stun: .5, speed: 1, su: .3, end: 1, lunge: .8, finish: true, dur: 1.2, hits: [.36, .68], reach: 1.0, at: [[.7, 1.2], [.7, 1.1]] },
      sig2: { clip: 'Sword And Shield Idle', name: 'DUNE DROP', bone: 'RightHand', ext: .3, dmg: 11, stun: .6, speed: 1, su: .46, end: 1, lunge: 1.1, heavy: true, high: true, air: [.2, .5], dur: 1.2, hits: [.52], reach: 1.0, at: [[.7, 1.15]] },
    },
    style1: { name: 'DUELIST', text: 'Clean, fast blades. Every cut counts.' },
    style2: { name: 'PLAGUE', text: 'Softer cuts, but every one poisons.', dmg: .67, walk: 1.05, cd: { q: 1.25, e: 1.25 }, boons: ['venom'] },
    powers: {
      q: { id: 'dustBlind', name: 'DUST BLIND', cd: 8, cast: 'Withdrawing Sword', castSpeed: 2 },
      e: { id: 'bladeDash', name: 'BLADE DASH', cd: 7, cast: 'Stabbing', castSpeed: 2.2, dmg: 12 },
    },
  },
  HAVOC: {
    name: 'HAVOC', file: 'Havoc_animated.glb', size: 2740448, color: 0x88bbff,
    walk: 2.3, height: 1.95, tough: .97,
    idleSpeed: 0.78,
    clips: {
      idle: 'Fighting Idle', walk: 'Walking', back: 'Walking Backwards',
      block: 'Center Block', dash: 'Sprinting Forward Roll',
      hit: ['Head Hit', 'Hit To Body', 'Head Hit 2'], bigHit: 'Hit To Head', stunned: 'Stunned',
      down: 'Knocked Down', ko: 'Knocked Down', koAt: .5, win: 'Victory', getUp: 'Getting Up',
    },
    moves: {
      light: { clip: 'Punching', bone: 'RightHand', ext: .4, dmg: 6, stun: .35, speed: 1.5, end: .75, lunge: 1.0 },
      combo: { clip: 'Punch Combo', bone: 'RightHand', ext: .15, dmg: 4, stun: .7, speed: 1.4, end: .75, lunge: .8, multi: 2, gap: 1.2 },
      thrust: { clip: 'Cross Punch', bone: 'RightHand', ext: .15, dmg: 7, stun: .45, speed: 1.5, end: .65, lunge: .8 },
      kick: { clip: 'Mma Kick 4', bone: 'RightFoot', ext: .05, dmg: 6, stun: .45, speed: 1.4, end: .7, lunge: .6 },
      heavy: { clip: 'Elbow Punching', bone: 'RightHand', ext: .45, dmg: 13, stun: .7, speed: 1.2, end: .8, lunge: 1.1, heavy: true },
      sweep: { clip: 'Mma Kick', bone: 'RightFoot', ext: .05, dmg: 7, stun: .4, speed: 1.3, end: .92, lunge: .5, low: true, trip: true, y: .25 },
      overhead: { clip: 'Victory', bone: 'RightHand', ext: .45, dmg: 11, stun: .6, speed: 1.3, end: .9, lunge: .8, high: true, hitAt: [3.42] },
      sig1: { clip: 'Fighting Idle', name: 'STORM CHARGE', bone: 'LeftArm', ext: .1, dmg: 13, stun: .6, speed: 1, su: .36, end: 1, lunge: 1.9, heavy: true, dur: 1.15, hits: [.42], reach: .75, at: [[.65, 1.15]] },
      sig2: { clip: 'Fighting Idle', name: 'EARTHBREAKER', bone: 'RightHand', ext: .9, dmg: 11, stun: .5, speed: 1, su: .44, end: 1, lunge: .2, low: true, trip: true, dur: 1.25, hits: [.5], reach: 1.65, at: [[.75, .3]] },
    },
    style1: { name: 'BRAWLER', text: 'Heavy hands. Knock them down and keep them down.' },
    style2: { name: 'STORMCALLER', text: 'Weaker fists. Rolls call lightning and powers return twice as fast.', dmg: .92, walk: 1, cd: {}, boons: ['thunder', 'surge'] },
    powers: {
      q: { id: 'lightning', name: 'LIGHTNING STRIKE', cd: 9, cast: 'Cross Punch', castSpeed: 2, dmg: 11 },
      e: { id: 'stunWave', name: 'STUN WAVE', cd: 9.5, cast: 'Elbow Punching', castSpeed: 2, dmg: 5, radius: 2.6, stun: 1.3 },
    },
  },
  SIREN: {
    name: 'SIREN', file: 'Siren_animated.glb', size: 3611712, color: 0x3fd6e0, startupScale: 1.6, tough: .96,
    walk: 2.4, height: 1.75, idleSpeed: 1, range: 2.4,   // zoner: fights at spear length
    clips: {
      idle: 'Staff Idle', walk: 'Walk', back: 'Walking Backwards',
      block: 'Center Block', dash: 'Sprinting Forward Roll',
      hit: ['Head Hit', 'Hit To Body', 'Head Hit 2'], bigHit: 'Hit To Head', stunned: 'Stunned',
      down: 'Knocked Down', ko: 'Dying 2', koSpeed: 2, koAt: 1.9, win: 'Fighting Idle', getUp: 'Getting Up',
    },
    moves: {
      light: { clip: 'Spear Thrust', bone: 'RightHand', ext: 1.1, dmg: 7, stun: .35, speed: 1.6, end: .6, lunge: .4, push: .85 },
      combo: { clip: 'Spear Thrust Slash', bone: 'RightHand', ext: 1.0, dmg: 5, stun: .7, speed: 1.6, end: .93, lunge: .4, multi: 2, gap: 2.4, push: .45 },
      thrust: { clip: 'Spear Thrust', bone: 'RightHand', ext: 1.2, dmg: 10, stun: .4, speed: 1.3, end: .65, lunge: .5, push: .95 },
      kick: { clip: 'Mma Kick', bone: 'RightFoot', ext: .05, dmg: 8, stun: .4, speed: 1.5, end: .7, lunge: .5 },
      heavy: { clip: 'Spear Rising Thrust', bone: 'RightHand', ext: 1.0, dmg: 14, stun: .6, speed: 1.3, end: .7, lunge: .5, heavy: true, push: 1.05 },
      sweep: { clip: 'Mma Kick', bone: 'RightFoot', ext: .05, dmg: 6, stun: .4, speed: 1.4, end: .92, lunge: .4, low: true, trip: true, y: .25 },
      overhead: { clip: 'Spear Thrust Slash', bone: 'RightHand', ext: 1.0, dmg: 10, stun: .55, speed: 1.3, end: .88, lunge: .4, high: true, push: .6, hitAt: [2.224] },
      sig1: { clip: 'Staff Idle', name: 'WHIRLPOOL', bone: 'RightHand', ext: 1.1, dmg: 6, stun: .5, speed: 1, su: .36, end: 1, lunge: .3, low: true, trip: true, dur: 1.15, hits: [.42], reach: 1.6, at: [[.5, .3]], push: .6 },
      sig2: { clip: 'Staff Idle', name: 'TIDE VAULT', bone: 'RightFoot', ext: .1, dmg: 10, stun: .6, speed: 1, su: .46, end: 1, lunge: 1.2, heavy: true, air: [.22, .7], dur: 1.2, hits: [.52], reach: 1.1, at: [[1.0, 1.3]] },
    },
    style1: { name: 'SPEARGUARD', text: 'Long reach. Keep them at the tip of the spear.' },
    style2: { name: 'TIDECALLER', text: 'Lighter spear. Heavy attacks send a wave and throws heal you.', dmg: .88, walk: 1.1, cd: { q: 2, e: 1.2 }, boons: ['wave', 'leech'] },
    powers: {
      q: { id: 'heal', name: 'HEALING WAVE', cd: 12, cast: 'Staff Idle', castSpeed: 3, heal: 11 },
      e: { id: 'shield', name: 'WATER SHIELD', cd: 10, cast: 'Center Block', castSpeed: 1.5, absorb: 14, time: 3.5 },
    },
  },
  GALLOWS: {
    name: 'GALLOWS', file: 'Gallows_animated.glb', size: 2412044, color: 0x5fae7c,
    walk: 2.2, height: 1.9, tough: .97, idleSpeed: .7,
    clips: {
      idle: 'Fighting Idle', walk: 'Walking', back: 'Walking Backwards',
      block: 'Center Block', dash: 'Sprinting Forward Roll',
      hit: ['Head Hit', 'Hit To Body', 'Head Hit 2'], bigHit: 'Hit To Head', stunned: 'Stunned',
      down: 'Knocked Down', ko: 'Knocked Down', koAt: .5, win: 'Fighting Idle', getUp: 'Getting Up',
    },
    // where his hands rest between moves: the anchor hangs low at his side, away from his face
    stance: { rh: [-.02, .97, .40], lh: [.40, 1.28, -.16] },
    moves: {
      light: { clip: 'Fighting Idle', bone: 'RightHand', ext: .5, dmg: 6, stun: .35, speed: 1, su: .16, end: .76, lunge: .7, dur: .62, hits: [.233], reach: 1.3, at: [[.6, 1.3]] },
      combo: { clip: 'Fighting Idle', bone: 'RightHand', ext: .5, dmg: 4.5, stun: .7, speed: 1, su: .2, end: .9, lunge: .6, multi: 2, dur: 1.05, hits: [.263, .62], reach: 1.35, at: [[.65, 1.35], [.65, 1.3]] },
      thrust: { clip: 'Fighting Idle', bone: 'RightHand', ext: .35, dmg: 8, stun: .45, speed: 1, su: .27, end: .9, lunge: .9, dur: .8, hits: [.333], reach: 1.18, at: [[.7, 1.25]] },
      kick: { clip: 'Mma Kick 4', bone: 'RightFoot', ext: .05, dmg: 6, stun: .45, speed: 1.4, end: .7, lunge: .6 },
      heavy: { clip: 'Fighting Idle', bone: 'RightHand', ext: .55, dmg: 12, stun: .7, speed: 1, su: .37, end: .9, lunge: .8, heavy: true, dur: 1.1, hits: [.433], reach: 1.4, at: [[.65, 1.4]] },
      sweep: { clip: 'Mma Kick', bone: 'RightFoot', ext: .05, dmg: 7, stun: .4, speed: 1.3, end: .92, lunge: .5, low: true, trip: true, y: .25 },
      overhead: { clip: 'Fighting Idle', bone: 'RightHand', ext: .55, dmg: 10, stun: .6, speed: 1, su: .42, end: .9, lunge: .7, high: true, dur: 1.1, hits: [.483], reach: 1.4, at: [[.65, 1.3]] },
      sig1: { clip: 'Fighting Idle', bone: 'RightHand', name: 'WIDE BERTH', ext: 1.15, dmg: 6, stun: .6, speed: 1, su: .36, end: 1, lunge: .3, finish: true, dur: 1.35, hits: [.423, .82], reach: 1.75, at: [[.6, 1.15], [.6, 1.1]] },
      sig2: { clip: 'Fighting Idle', bone: 'RightHand', name: 'DROP ANCHOR', ext: 1.25, dmg: 12, stun: .6, speed: 1, su: .48, end: 1, lunge: .3, heavy: true, high: true, dur: 1.35, hits: [.543], reach: 1.9, at: [[.65, .8]] },
    },
    style1: { name: 'DEBT COLLECTOR', text: 'Drags them in from across the arena.' },
    style2: { name: 'TURNKEY', text: 'Slow and shut tight. His guard never breaks, and a throw under 30 health ends it.', dmg: .76, walk: .92, cd: { q: 1.15 }, boons: ['stone', 'execute'] },
    powers: {
      q: { id: 'hook', name: 'DREDGE', cd: 8, dmg: 5, cast: 'Cross Punch', castSpeed: 2 },
      e: { id: 'stunWave', name: 'DEAD WEIGHT', cd: 10, cast: 'Elbow Punching', castSpeed: 2, dmg: 5, radius: 2.3, stun: 1.1 },
    },
  },
};
