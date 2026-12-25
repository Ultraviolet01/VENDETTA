// Keyboard controller for this player. Each simulation tick (1/60 s) it is sampled into one input
// byte (js/sim/input.js): which of left / right / block are held, plus at most one key pressed.
// That byte is all the simulation sees, and all that travels in a duel.
// A/D walk, SPACE dash roll. Right hand: J light, K kick, L block (hold), U combo, I thrust/cross, O heavy; N and Z powers; H Last Breath. Q/E still work as aliases.
// S crouch (S+L blocks low, S+K sweep, S+O overhead). G throw (L+J does the same).
import { encode, PRESS } from './sim/input.js';

const ATTACK = { KeyJ: PRESS.light, KeyU: PRESS.combo, KeyI: PRESS.thrust, KeyK: PRESS.kick, KeyO: PRESS.heavy };
const THROW = 99;   // sent as block + light (js/sim/input.js)
const POWER = { KeyN: PRESS.q, KeyZ: PRESS.e, KeyH: PRESS.r, KeyQ: PRESS.q, KeyE: PRESS.e };   // H: Last Breath (once per match, under 30 HP). F is full screen only

export class KeyboardController {
  constructor() {
    this.held = new Set(); this.queue = [];
    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (['Space', 'KeyA', 'KeyD', 'KeyL', 'KeyS', 'KeyG', ...Object.keys(ATTACK), ...Object.keys(POWER)].includes(e.code)) e.preventDefault();
      this.held.add(e.code);
      const code = ATTACK[e.code] || POWER[e.code] || (e.code === 'Space' ? PRESS.dash : e.code === 'KeyG' ? THROW : 0);
      if (code) { this.queue.push(code); if (this.queue.length > 3) this.queue.shift(); }
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }

  /** One tick's input byte. mirror = -1 on a duel guest's screen (their left is the sim's right). */
  sample(mirror = 1) {
    const h = this.held, down = h.has('KeyS'), both = h.has('KeyA') && h.has('KeyD');   // A + D together is standing still, not a crouch
    const l = !both && h.has('KeyA'), r = !both && h.has('KeyD'), k = this.queue.shift() || 0;
    if (k === THROW) return encode(false, false, true, PRESS.light);
    return encode(down || (mirror < 0 ? r : l), down || (mirror < 0 ? l : r), h.has('KeyL'), k);
  }
}
