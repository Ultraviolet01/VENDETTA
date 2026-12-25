// Signature moves: hand-made poses for the strikes and throws only one fighter has (view only; their
// timing, reach and damage are in js/fighters.js and js/sim/core.js). Each is a list of key poses laid
// over the fighter's own stance, with hands, feet and the spear placed exactly.
// Pose space: x forward, y up, z to the fighter's right, metres, from the ground under them.
//   t  time (attack clock for strikes, seconds since the grab for throws)
//   dx dy  body shift · yaw  whole-body spin (deg, may pass 360) · pitch  whole body tips forward about the hips
//   ad al  Gallows' anchor: which way it points from the fist, and how much chain is out (0: it just hangs)
//   lean twist  spine only · lh rh lf rf  hands and feet · sc sd  spear centre and direction (hands follow it)
// A key keeps the previous value of anything it leaves out.
export const STRIKES = {
  VIPER: {
    // two full turns with both blades out
    sig1: [
      { t: 0, dy: 0, yaw: 0, lean: 0, twist: 0, lh: [.35, 1.05, -.35], rh: [.3, 1.1, .4], lf: [.38, .09, -.12], rf: [-.4, .09, .17] },
      { t: .16, dy: -.2, yaw: -55, lean: 14, twist: -30, lh: [.2, 1.0, -.3], rh: [.15, 1.0, .5], lf: [.3, .09, -.2], rf: [-.3, .09, .25] },
      { t: .36, dy: -.08, yaw: 60, lean: 6, twist: 10, lh: [-.1, 1.15, -.72], rh: [.25, 1.2, .72], lf: [.24, .09, -.14], rf: [-.18, .2, .2] },
      { t: .52, dy: -.02, yaw: 230, lean: 4, twist: 0, lh: [-.05, 1.2, -.75], rh: [.1, 1.2, .75], lf: [.2, .12, -.12], rf: [-.16, .12, .16] },
      { t: .68, dy: -.1, yaw: 440, lean: 8, twist: 10, lh: [.05, 1.1, -.74], rh: [.3, 1.05, .7], lf: [.26, .09, -.16], rf: [-.24, .14, .2] },
      { t: .9, dy: -.2, yaw: 690, lean: 14, twist: 20, lh: [-.2, .9, -.55], rh: [.5, .85, .35], lf: [.42, .09, -.18], rf: [-.42, .09, .22] },
      { t: 1.2, dy: 0, yaw: 720, lean: 0, twist: 0, lh: [.3, .85, -.28], rh: [.3, 1.05, .42], lf: [.4, .09, -.12], rf: [-.44, .09, .18] },
    ],
    // a leap, both blades overhead, driven down
    sig2: [
      { t: 0, dy: 0, dx: 0, pitch: 0, lean: 0, lh: [.35, 1.0, -.3], rh: [.3, 1.1, .35], lf: [.38, .09, -.12], rf: [-.4, .09, .17] },
      { t: .14, dy: -.3, lean: 26, lh: [-.1, .75, -.35], rh: [-.1, .75, .35], lf: [.3, .09, -.13], rf: [-.28, .09, .17] },
      { t: .3, dy: .55, dx: -.05, pitch: -8, lean: -18, lh: [-.05, 2.45, -.2], rh: [-.05, 2.45, .2], lf: [.25, .85, -.13], rf: [-.15, .6, .15] },
      { t: .4, dy: .62, dx: 0, pitch: 4, lean: -12, lh: [.1, 2.5, -.16], rh: [.1, 2.5, .16], lf: [.3, .95, -.13], rf: [-.25, .7, .15] },
      { t: .52, dy: .05, dx: -.12, pitch: 8, lean: 24, lh: [.68, 1.15, -.12], rh: [.68, 1.15, .12], lf: [.4, .12, -.14], rf: [-.35, .2, .17] },
      { t: .64, dy: -.34, dx: -.14, pitch: 6, lean: 44, lh: [.6, .5, -.16], rh: [.6, .5, .16], lf: [.42, .09, -.16], rf: [-.45, .09, .2] },
      { t: .88, dy: -.3, dx: -.1, pitch: 3, lean: 34, lh: [.5, .5, -.2], rh: [.5, .55, .25], lf: [.42, .09, -.16], rf: [-.45, .09, .2] },
      { t: 1.2, dy: 0, dx: 0, pitch: 0, lean: 0, lh: [.28, .85, -.28], rh: [.3, 1.05, .42], lf: [.4, .09, -.12], rf: [-.44, .09, .18] },
    ],
  },
  HAVOC: {
    // head down, shoulder first
    sig1: [
      { t: 0, dy: 0, dx: 0, lean: 0, twist: 0, pitch: 0, lh: [.55, 1.25, -.25], rh: [.05, 1.45, .3], lf: [.27, .17, -.12], rf: [-.33, .15, .08] },
      { t: .14, dy: -.26, dx: -.18, lean: 18, twist: 20, lh: [.3, 1.2, -.1], rh: [-.35, .9, .4], lf: [.2, .17, -.15], rf: [-.45, .15, .15] },
      { t: .27, dy: -.24, dx: 0, lean: 34, twist: 40, pitch: 10, lh: [.32, 1.12, .12], rh: [-.4, .9, .42], lf: [-.3, .35, -.12], rf: [.42, .17, .1] },
      { t: .42, dy: -.22, dx: .16, lean: 36, twist: 52, pitch: 12, lh: [.3, 1.1, .22], rh: [-.35, .95, .4], lf: [.5, .17, -.12], rf: [-.5, .3, .12] },
      { t: .52, dy: -.18, dx: .2, lean: 28, twist: 58, pitch: 8, lh: [.3, 1.2, .25], rh: [-.3, 1.0, .4], lf: [.5, .17, -.14], rf: [-.5, .15, .15] },
      { t: .75, dy: -.12, dx: .08, lean: 14, twist: 24, pitch: 3, lh: [.45, 1.2, 0], rh: [-.1, 1.1, .4], lf: [.4, .17, -.12], rf: [-.42, .15, .12] },
      { t: 1.1, dy: 0, dx: 0, lean: 0, twist: 0, pitch: 0, lh: [.58, 1.27, -.24], rh: [0, 1.5, .3], lf: [.27, .17, -.1], rf: [-.33, .15, .05] },
    ],
    // both fists into the ground
    sig2: [
      { t: 0, dy: 0, lean: 0, pitch: 0, lh: [.5, 1.3, -.22], rh: [.1, 1.45, .28], lf: [.27, .17, -.12], rf: [-.33, .15, .08] },
      { t: .2, dy: .02, lean: -16, pitch: -5, lh: [.0, 2.05, -.12], rh: [.0, 2.05, .12], lf: [.3, .17, -.16], rf: [-.36, .15, .14] },
      { t: .36, dy: .06, lean: -22, pitch: -6, lh: [-.12, 2.15, -.08], rh: [-.12, 2.15, .08], lf: [.34, .24, -.18], rf: [-.36, .15, .16] },
      { t: .5, dy: -.42, lean: 58, pitch: 14, lh: [.72, .16, -.12], rh: [.72, .16, .12], lf: [.42, .17, -.26], rf: [-.45, .15, .24] },
      { t: .75, dy: -.42, lean: 54, pitch: 12, lh: [.7, .18, -.13], rh: [.7, .18, .13], lf: [.42, .17, -.26], rf: [-.45, .15, .24] },
      { t: .98, dy: -.18, lean: 20, pitch: 4, lh: [.6, .85, -.2], rh: [.4, .95, .25], lf: [.35, .17, -.18], rf: [-.38, .15, .15] },
      { t: 1.25, dy: 0, lean: 0, pitch: 0, lh: [.58, 1.27, -.24], rh: [0, 1.5, .3], lf: [.27, .17, -.1], rf: [-.33, .15, .05] },
    ],
  },
  SIREN: {
    // the spear swept round at ankle height
    sig1: [
      { t: 0, dy: 0, yaw: 0, lean: 0, twist: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.36, .09, -.12], rf: [-.4, .09, .17] },
      { t: .18, dy: -.32, yaw: -70, lean: 30, twist: -15, sc: [.3, .62, .12], sd: [.95, -.2, .1], lf: [.32, .09, -.2], rf: [-.36, .09, .26] },
      { t: .42, dy: -.42, yaw: 0, lean: 40, twist: 0, sc: [.52, .42, .05], sd: [.96, -.27, 0], lf: [.34, .09, -.22], rf: [-.34, .09, .28] },
      { t: .6, dy: -.38, yaw: 170, lean: 36, twist: 0, sc: [.5, .45, .05], sd: [.97, -.22, 0], lf: [.3, .09, -.2], rf: [-.3, .09, .24] },
      { t: .82, dy: -.2, yaw: 330, lean: 18, twist: 0, sc: [.4, .7, .08], sd: [.95, -.1, -.2], lf: [.34, .09, -.15], rf: [-.36, .09, .2] },
      { t: 1.15, dy: 0, yaw: 360, lean: 0, twist: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.38, .09, -.1], rf: [-.42, .09, .16] },
    ],
    // the spear planted, both feet through
    sig2: [
      { t: 0, dy: 0, dx: 0, pitch: 0, lean: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.36, .09, -.12], rf: [-.4, .09, .17] },
      { t: .16, dy: -.18, dx: 0, pitch: 6, lean: 16, sc: [.42, .95, .04], sd: [.35, -.93, 0], lf: [.3, .09, -.12], rf: [-.36, .09, .15] },
      { t: .3, dy: .25, dx: -.02, pitch: -18, lean: 4, sc: [.36, .98, .06], sd: [.1, -.99, 0], lf: [.3, .7, -.12], rf: [.05, .5, .12] },
      { t: .42, dy: .52, dx: .02, pitch: -52, lean: 6, sc: [.3, .98, .1], sd: [0, -1, 0], lf: [.45, 1.25, -.1], rf: [.4, 1.1, .1] },
      { t: .52, dy: .5, dx: .12, pitch: -62, lean: 0, sc: [.24, .98, .12], sd: [-.08, -.99, 0], lf: [.98, 1.38, -.09], rf: [.98, 1.22, .09] },
      { t: .64, dy: .42, dx: .12, pitch: -48, lean: 4, sc: [.24, .98, .12], sd: [-.1, -.99, 0], lf: [.8, 1.05, -.1], rf: [.7, .9, .12] },
      { t: .84, dy: -.12, dx: .04, pitch: 2, lean: 18, sc: [.32, .9, .1], sd: [.3, -.93, -.1], lf: [.35, .09, -.13], rf: [-.32, .09, .16] },
      { t: 1.2, dy: 0, dx: 0, pitch: 0, lean: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5], lf: [.38, .09, -.1], rf: [-.42, .09, .16] },
    ],
  },
};

// Throws. `me` = the thrower, `them` = what happens to the held body: up (m), fwd (m, from their spot), tip (deg, backwards).
// The blow lands at t = .63 (js/sim/core.js THROW). Viper ends on the other side (the sim moves him there).
export const THROWS = {
  VIPER: {
    me: [
      { t: 0, dx: 0, dy: 0, yaw: 0, lean: 0, lh: [.35, 1.05, -.3], rh: [.35, 1.1, .3] },
      { t: .13, dx: .1, dy: -.1, yaw: 0, lean: 12, lh: [.62, 1.2, -.16], rh: [.6, 1.25, .16] },
      { t: .28, dx: .75, dy: -.24, yaw: -80, lean: 18, lh: [.3, 1.2, -.3], rh: [.3, 1.1, .3] },
      { t: .42, dx: 1.5, dy: -.05, yaw: -180, lean: 4, lh: [.55, 1.35, -.2], rh: [.35, 1.5, .4] },
      { t: .54, dx: 1.55, dy: 0, yaw: -180, lean: -8, twist: 28, lh: [.6, 1.35, -.18], rh: [.1, 1.75, .5] },
      { t: .625, dx: 1.6, dy: -.08, yaw: -180, lean: 14, twist: -28, lh: [.5, 1.2, -.3], rh: [.7, 1.0, -.1] },
    ],
    after: [{ t: .625, dy: -.08, lean: 14, twist: -28, lh: [.5, 1.2, -.3], rh: [.7, 1.0, -.1] }, { t: .93, dy: 0, lean: 0, twist: 0, lh: [.28, .85, -.28], rh: [.3, 1.05, .42] }],
    them: [{ t: 0, up: 0, fwd: 0, tip: 0 }, { t: .4, up: 0, fwd: 0, tip: -4 }, { t: .55, up: .03, fwd: 0, tip: 10 }, { t: .63, up: .02, fwd: 0, tip: -6 }],
    lie: 0,
  },
  HAVOC: {
    me: [
      { t: 0, dy: 0, lean: 0, lh: [.55, 1.25, -.22], rh: [.3, 1.4, .25] },
      { t: .13, dy: -.16, lean: 18, lh: [.72, 1.05, -.2], rh: [.72, 1.0, .2] },
      { t: .3, dy: -.05, lean: 2, lh: [.52, 1.65, -.22], rh: [.52, 1.6, .22] },
      { t: .46, dy: .04, lean: -14, lh: [.2, 2.12, -.24], rh: [.2, 2.12, .24] },
      { t: .54, dy: -.05, lean: 10, lh: [.55, 1.7, -.22], rh: [.55, 1.7, .22] },
      { t: .625, dy: -.38, lean: 52, lh: [.8, .5, -.2], rh: [.8, .5, .2] },
      { t: .78, dy: -.34, lean: 44, lh: [.75, .5, -.22], rh: [.75, .5, .22] },
      { t: .95, dy: 0, lean: 0, lh: [.58, 1.27, -.24], rh: [0, 1.5, .3] },
    ],
    them: [{ t: 0, up: 0, fwd: 0, tip: 0 }, { t: .13, up: 0, fwd: -.05, tip: 0 }, { t: .3, up: .6, fwd: -.2, tip: 45 }, { t: .46, up: 1.2, fwd: -.55, tip: 88 }, { t: .54, up: .85, fwd: -.2, tip: 90 }, { t: .63, up: -.62, fwd: .05, tip: 90 }],
    lie: 1,
  },
  SIREN: {
    me: [
      { t: 0, dy: 0, yaw: 0, lean: 0, twist: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5] },
      { t: .13, dy: -.22, lean: 22, sc: [.5, .62, .06], sd: [.97, -.2, 0] },
      { t: .3, dy: -.08, lean: 4, sc: [.42, 1.0, .06], sd: [.8, .6, 0] },
      { t: .46, dy: .02, lean: -10, sc: [.3, 1.3, .06], sd: [.45, .9, 0] },
      { t: .55, dy: -.05, lean: 10, sc: [.42, 1.2, .06], sd: [.88, .47, 0] },
      { t: .625, dy: -.26, lean: 34, sc: [.52, .72, .06], sd: [.93, -.36, 0] },
      { t: .78, dy: -.22, lean: 26, sc: [.5, .74, .06], sd: [.94, -.33, 0] },
      { t: .95, dy: 0, lean: 0, sc: [.3, .85, .1], sd: [.8, -.1, -.5] },
    ],
    them: [{ t: 0, up: 0, fwd: 0, tip: 0 }, { t: .13, up: 0, fwd: 0, tip: 0 }, { t: .3, up: .55, fwd: .05, tip: -35 }, { t: .46, up: 1.15, fwd: .15, tip: -100 }, { t: .55, up: .7, fwd: .2, tip: -190 }, { t: .63, up: -.6, fwd: .25, tip: -270 }],
    lie: 1,
  },
};
// Gallows fights with the anchor on a short chain: every blow of his hands is authored here (kick and sweep are clips).
STRIKES.GALLOWS = {
  // a flick from the hip
  light: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .12, twist: 30, lean: 2, lh: [.46, 1.2, -.2], rh: [-.14, 1.12, .5], ad: [-.9, -.2, .3], al: .42 },
    { t: .233, dx: .06, dy: -.06, twist: -26, lean: 12, lh: [.1, 1.15, -.4], rh: [.64, 1.28, .12], lf: [.42, .12, -.14], ad: [1, .04, -.04], al: .62 },
    { t: .33, twist: -22, rh: [.5, 1.2, .1], ad: [.75, -.6, -.2], al: .5 },
    { t: .62, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  // two flat swings, out and back
  combo: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .13, dy: -.08, twist: 46, lh: [.45, 1.2, -.2], rh: [-.18, 1.3, .58], ad: [-.5, .08, .85], al: .55 },
    { t: .263, dy: -.1, twist: -20, lean: 8, lh: [.1, 1.1, -.42], rh: [.62, 1.34, .12], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [.98, .02, -.05], al: .66 },
    { t: .36, twist: -46, lean: 6, rh: [.28, 1.3, -.32], ad: [.05, .05, -1], al: .6 },
    { t: .48, twist: -52, rh: [.18, 1.34, -.38], ad: [-.4, .12, -.9], al: .55 },
    { t: .62, twist: 12, lean: 10, lh: [.2, 1.1, -.3], rh: [.64, 1.32, .16], ad: [.98, -.04, .1], al: .68 },
    { t: .74, twist: 42, lean: 4, rh: [.1, 1.2, .6], ad: [0, -.2, 1], al: .55 },
    { t: 1.05, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  // both fists on the iron, driven straight in
  thrust: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .18, dx: -.06, dy: -.12, twist: 38, lean: 2, lh: [.14, 1.08, .06], rh: [-.2, 1.04, .36], ad: [1, .06, -.18], al: .34 },
    { t: .333, dx: .14, dy: -.16, twist: -16, lean: 24, lh: [.5, 1.16, -.1], rh: [.56, 1.18, .08], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [1, .06, 0], al: .40 },
    { t: .46, dx: .14, dy: -.16, twist: -14, lean: 22, lh: [.48, 1.14, -.1], rh: [.54, 1.16, .08], ad: [1, .02, 0], al: .40 },
    { t: .8, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  // dragged up off the floor in one long swing
  heavy: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .2, dy: -.24, twist: 46, lean: 20, lh: [.42, 1.0, -.25], rh: [-.4, .78, .48], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [-.85, -.4, .2], al: .55 },
    { t: .34, dy: -.22, twist: 14, lean: 18, lh: [.2, 1.0, -.4], rh: [.12, .68, .34], ad: [.15, -1, .05], al: .56 },
    { t: .433, dy: -.04, dx: .08, twist: -30, lean: -2, lh: [-.1, 1.0, -.45], rh: [.6, 1.2, .1], ad: [.86, .42, 0], al: .7 },
    { t: .55, dy: .03, twist: -34, lean: -16, rh: [.34, 1.86, .06], ad: [-.05, 1, .05], al: .66 },
    { t: .75, dy: 0, twist: 8, lean: -6, lh: [.3, 1.2, -.3], rh: [-.05, 1.6, .4], ad: [-.8, -.5, .3], al: .5 },
    { t: 1.1, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  // over the shoulder and down
  overhead: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .2, lean: -10, twist: 20, lh: [.2, 1.6, -.1], rh: [-.2, 1.7, .34], ad: [-.85, -.4, .1], al: .45 },
    { t: .34, dy: .03, lean: -16, twist: 6, lh: [.1, 1.95, -.04], rh: [-.02, 2.02, .16], ad: [-.35, 1, 0], al: .55 },
    { t: .483, dy: -.14, dx: .06, lean: 28, twist: -8, lh: [.56, 1.2, -.08], rh: [.62, 1.22, .08], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [.98, .1, 0], al: .66 },
    { t: .57, dy: -.26, lean: 44, lh: [.54, .8, -.08], rh: [.58, .8, .08], ad: [.62, -.8, 0], al: .66 },
    { t: .76, dy: -.24, lean: 40, lh: [.5, .82, -.1], rh: [.55, .82, .1], ad: [.5, -.86, 0], al: .62 },
    { t: 1.1, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  // WIDE BERTH: more chain, and once right round
  sig1: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .22, dy: -.2, yaw: -70, lean: 8, twist: 10, lh: [.2, 1.1, -.45], rh: [.2, 1.1, .56], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [.3, -.25, .9], al: .75 },
    { t: .423, dy: -.22, yaw: 0, lean: 10, twist: -8, lh: [-.1, 1.1, -.55], rh: [.62, 1.16, .16], ad: [1, .0, .12], al: 1.3 },
    { t: .62, dy: -.18, yaw: 190, lean: 8, rh: [.6, 1.2, .22], lf: [.28, .12, -.18], rf: [-.28, .14, .2], ad: [.96, .05, .28], al: 1.35 },
    { t: .82, dy: -.22, yaw: 360, lean: 12, rh: [.62, 1.12, .16], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [1, -.02, .14], al: 1.35 },
    { t: .98, dy: -.12, yaw: 400, lean: 4, rh: [.4, 1.05, .3], ad: [.5, -.8, -.2], al: .7 },
    { t: 1.35, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34, yaw: 360 },
  ],
  // DROP ANCHOR: thrown up on a long chain, and hauled down on their head
  sig2: [
    { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    { t: .17, dy: -.26, lean: 18, twist: 22, lh: [.3, .9, -.2], rh: [-.28, .84, .46], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [-.75, -.55, .1], al: .5 },
    { t: .32, dy: .04, lean: -14, twist: 0, lh: [.14, 1.9, -.1], rh: [.12, 2.05, .14], ad: [.12, 1, 0], al: 1.15 },
    { t: .43, dy: .05, lean: -16, lh: [.12, 1.92, -.1], rh: [.14, 2.08, .12], ad: [.42, .95, 0], al: 1.5 },
    { t: .543, dy: -.32, dx: .06, lean: 38, lh: [.58, .84, -.1], rh: [.64, .86, .1], ad: [.93, -.37, 0], al: 1.55 },
    { t: .82, dy: -.32, lean: 40, lh: [.54, .78, -.12], rh: [.6, .78, .1], ad: [.92, -.4, 0], al: 1.5 },
    { t: 1.35, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
};
/** Powers with a pose of their own, in seconds since the press. */
export const CASTS = {
  GALLOWS: {
    // DEAD WEIGHT: both hands, straight into the floor at his feet
    'Elbow Punching': [
      { t: 0, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
      { t: .13, dy: .03, lean: -14, lh: [.1, 1.95, -.08], rh: [.1, 2.0, .12], ad: [0, 1, 0], al: .4 },
      { t: .25, dy: -.36, lean: 46, lh: [.5, .62, -.1], rh: [.52, .62, .1], lf: [.50, .12, -.15], rf: [-.46, .12, .17], ad: [.3, -1, 0], al: .5 },
      { t: .42, dy: -.34, lean: 42, lh: [.48, .64, -.1], rh: [.5, .64, .1], ad: [.3, -1, 0], al: .5 },
      { t: .6, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
    ],
  },
};
// up close: the chain goes round their chest, he hoists them off their feet with it, and hauls them down
THROWS.GALLOWS = {
  chain: true,
  me: [
    { t: 0, dy: 0, lean: 0, lh: [.4, 1.28, -.16], rh: [.1, 1.1, .4], lf: [.3, .12, -.13], rf: [-.34, .12, .13] },
    { t: .13, dy: -.12, lean: 14, lh: [.62, 1.2, -.18], rh: [.6, 1.3, .22] },
    { t: .28, dy: -.2, lean: -4, twist: 16, lh: [.3, 1.1, -.1], rh: [.14, 1.1, .3], lf: [.50, .12, -.15], rf: [-.46, .12, .17] },
    { t: .44, dy: .02, lean: -20, twist: 10, lh: [.24, 1.86, -.1], rh: [.12, 1.98, .16] },
    { t: .53, dy: .02, lean: -16, lh: [.26, 1.84, -.1], rh: [.16, 1.96, .14] },
    { t: .625, dy: -.38, lean: 46, lh: [.52, .5, -.14], rh: [.5, .48, .14] },
    { t: .78, dy: -.34, lean: 40, lh: [.5, .54, -.16], rh: [.48, .54, .16] },
    { t: .95, dy: 0, dx: 0, yaw: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13], ad: [0, -1, .02], al: .34 },
  ],
  them: [{ t: 0, up: 0, fwd: 0, tip: 0 }, { t: .13, up: 0, fwd: 0, tip: 0 }, { t: .28, up: .04, fwd: .06, tip: 10 }, { t: .44, up: .72, fwd: .06, tip: -14 }, { t: .53, up: .8, fwd: .04, tip: 6 }, { t: .63, up: -.62, fwd: .05, tip: 90 }],
  lie: 1,
};

/** The chain throw (js/sim/core.js HOOK): cast runs through the wind-up and the flight, then drag or back from that phase's start. */
export const HOOKS = {
  GALLOWS: {
    cast: [
      { t: 0, dy: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13] },
      { t: .15, dy: -.12, lean: 8, twist: 30, lh: [.50, 1.22, -.20], rh: [-.24, 1.02, .52] },
      { t: .30, dy: -.20, lean: 14, twist: 42, lh: [.52, 1.12, -.22], rh: [-.36, .92, .50], lf: [.42, .12, -.15], rf: [-.42, .12, .17] },
      { t: .40, dy: -.27, lean: 30, twist: 6, lh: [.30, 1.0, -.38], rh: [.22, .62, .40], lf: [.54, .12, -.16], rf: [-.46, .12, .18] },
      { t: .50, dy: -.29, lean: 36, twist: -26, lh: [-.02, .98, -.48], rh: [.72, .80, .14] },
      { t: .85, dy: -.27, lean: 33, twist: -24, lh: [0, 1.0, -.46], rh: [.70, .84, .14] },
    ],
    drag: [
      { t: 0, dy: -.27, lean: 30, twist: -24, lh: [.34, .86, -.20], rh: [.70, .84, .14], lf: [.54, .12, -.16], rf: [-.46, .12, .18] },
      { t: .1, dy: -.33, lean: 4, twist: -16, lh: [.60, .86, .02], rh: [.56, .92, .14] },
      { t: .3, dy: -.28, lean: -20, twist: 16, lh: [.40, .98, .06], rh: [.10, 1.04, .36] },
      { t: .52, dy: -.12, lean: -8, twist: 30, lh: [.36, 1.08, -.02], rh: [-.20, 1.06, .46], lf: [.44, .12, -.15], rf: [-.40, .12, .16] },
    ],
    back: [
      { t: 0, dy: -.27, lean: 32, twist: -24, lh: [0, 1.0, -.46], rh: [.70, .84, .14], lf: [.54, .12, -.16], rf: [-.46, .12, .18] },
      { t: .22, dy: -.18, lean: 6, twist: 20, lh: [.34, 1.1, -.24], rh: [-.10, 1.12, .48] },
      { t: .5, dy: 0, lean: 0, twist: 0, lh: [.40, 1.28, -.16], rh: [-.02, .97, .40], lf: [.30, .12, -.13], rf: [-.34, .12, .13] },
    ],
  },
};
/** Caught by the leg: the front foot goes first and the body has to follow. */
export const HOOKED = [
  { t: 0, dy: -.04, lean: 14, pitch: 0, lf: [.30, .12, -.12], rf: [-.32, .12, .13] },
  { t: .1, dy: -.16, lean: 30, pitch: -6, lf: [.52, .16, -.08], rf: [-.30, .12, .14] },
  { t: .3, dy: -.20, lean: -14, pitch: -20, lf: [.70, .24, -.06], rf: [-.12, .12, .14] },
  { t: .55, dy: -.10, lean: 18, pitch: -6, lf: [.44, .14, -.10], rf: [-.28, .12, .14] },
];

const NUM = ['dx', 'dy', 'yaw', 'pitch', 'lean', 'twist', 'up', 'fwd', 'tip', 'al'], VEC = ['lh', 'rh', 'lf', 'rf', 'sc', 'sd', 'ad'];
const full = new WeakMap();   // key lists with the left-out values filled in, once
function fill(keys) {
  if (full.has(keys)) return full.get(keys);
  let prev = {}; for (const n of NUM) prev[n] = 0;
  const out = keys.map(k => (prev = { ...prev, ...k })); full.set(keys, out); return out;
}
/** Smooth value at time t (Hermite through the keys, flat at both ends, no overshoot at a turning point). */
function curve(K, i, u, get) {
  const a = K[i], b = K[i + 1], h = b.t - a.t, A = get(a), B = get(b), d = (B - A) / h;
  const slope = (p, q, r) => { const l = (get(q) - get(p)) / (q.t - p.t), m = (get(r) - get(q)) / (r.t - q.t); return l * m <= 0 ? 0 : 2 * l * m / (l + m); };
  const ma = i > 0 ? slope(K[i - 1], a, b) : 0, mb = i + 2 < K.length ? slope(a, b, K[i + 2]) : 0, u2 = u * u, u3 = u2 * u;
  return d === 0 && !ma && !mb ? A : (2 * u3 - 3 * u2 + 1) * A + (u3 - 2 * u2 + u) * h * ma + (-2 * u3 + 3 * u2) * B + (u3 - u2) * h * mb;
}
export function sample(keys, t) {
  const K = fill(keys), n = K.length; t = Math.max(K[0].t, Math.min(K[n - 1].t, t));
  let i = 0; while (i < n - 2 && t > K[i + 1].t) i++;
  const u = (t - K[i].t) / (K[i + 1].t - K[i].t), out = { start: K[0].t, end: K[n - 1].t };
  for (const k of NUM) out[k] = curve(K, i, u, q => q[k]);
  for (const k of VEC) if (K[i][k] && K[i + 1][k]) out[k] = [0, 1, 2].map(j => curve(K, i, u, q => q[k][j]));
  return out;
}
