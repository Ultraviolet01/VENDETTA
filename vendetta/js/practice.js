// Practice mode (Fight_HUD.html?mode=ai&practice=1): no clock, nobody can be knocked out, powers come back
// fast, and the opponent is a training dummy you control. Eleven short lessons teach every system first.
// It never runs in a duel: only fight.js's practice branch loads it.
import { encode, PRESS } from './sim/input.js';

const D = { stand: 'STANDS STILL', guard: 'BLOCKS HIGH', low: 'BLOCKS LOW', jab: 'THROWS PUNCHES', sweep: 'SWEEPS LOW' };
const K = k => `<kbd>${k}</kbd>`;
// text, how many times, what the dummy does, which sim event counts (me = sim fighter 0)
const LESSONS = [
  ['MOVE', `Walk with ${K('A')} and ${K('D')}.`, 2, 'stand', (e, d, s) => e === 'state' && (d === 'walk' || d === 'back') && s.once(d)],
  ['LIGHT ATTACK', `Step in and press ${K('J')}. It is your fastest attack.`, 2, 'stand', (e, d) => e === 'hit' && d.att === 0],
  ['STRING', `Press ${K('J')}, then ${K('U')}, then ${K('O')} as each one lands. Hits only cancel into something stronger.`, 1, 'stand', (e, d) => e === 'hit' && d.att === 0 && d.heavy && d.combo >= 3],
  ['BLOCK', `Hold ${K('L')} when the punch comes. Blocking too much breaks your guard.`, 3, 'jab', (e, d) => e === 'block' && d.def === 0],
  ['BLOCK LOW', `Sweeps go under a standing guard. Hold ${K('S')} and ${K('L')}.`, 2, 'sweep', (e, d) => e === 'block' && d.def === 0],
  ['SWEEP', `They are blocking high. Hold ${K('S')} and press ${K('K')} to take the legs.`, 1, 'guard', (e, d, s) => e === 'hit' && d.att === 0 && s.key === 'sweep'],
  ['OVERHEAD', `They are blocking low. Hold ${K('S')} and press ${K('O')} to come over the top.`, 1, 'low', (e, d, s) => e === 'hit' && d.att === 0 && s.key === 'overhead'],
  ['THROW', `Get close and press ${K('G')}. No guard stops a throw. Press it at the same time as them to break one.`, 2, 'guard', (e, d) => e === 'grab' && d.att === 0],
  ['SIGNATURE MOVES', me => `Yours alone: ${K('S')} and ${K('U')} is ${me.moves.sig1.name}, ${K('S')} and ${K('I')} is ${me.moves.sig2.name}. Land both.`, 2, 'stand', (e, d, s) => e === 'hit' && d.att === 0 && /^sig/.test(s.key) && s.once(s.key)],
  ['ROLL', `Press ${K('SPACE')} to roll through an attack.`, 2, 'jab', (e, d) => e === 'state' && d === 'dash'],
  ['POWERS', `Press ${K('N')} and ${K('Z')}. They recharge after use.`, 2, 'stand', (e, d, s) => e === 'power' && d.i === 0 && s.once(d.id)],
];

export function practice(game) {
  const st = { n: 0, count: 0, mode: 'stand', key: '', seen: new Set(), idle: 0, state: '', t: 0, free: false, once(k) { if (this.seen.has(k)) return false; this.seen.add(k); return true; } };
  const css = document.createElement('style');
  css.textContent = '.vd-les{position:fixed;left:3vw;bottom:9vh;z-index:60;width:min(420px,40vw);background:#0b0908d9;border:1.5px solid #a8743a;padding:14px 18px;font:600 16px Rajdhani,sans-serif;color:#f3e9dc;line-height:1.45}.vd-les h3{margin:0 0 4px;font:900 20px Cinzel,serif;color:#f5c84b;letter-spacing:.08em}.vd-les kbd{font:700 14px Rajdhani,sans-serif;background:#0b0908;border:1.5px solid #ff8a2a;border-bottom-width:3px;border-radius:4px;padding:1px 7px;color:#ff8a2a}.vd-les small{display:block;margin-top:7px;font-size:13px;letter-spacing:.08em;opacity:.7}.vd-les .n{float:right;font-size:14px;color:#ff8a2a;letter-spacing:.1em}.vd-les.ok{border-color:#6fd18b}.vd-les button{font:700 14px Rajdhani,sans-serif;color:#f3e9dc;background:#14110f;border:1px solid #a8743a;padding:4px 9px;margin:6px 6px 0 0;cursor:pointer}.vd-les button.on,.vd-les button:hover{border-color:#ff8a2a;color:#ff8a2a}';
  const el = document.createElement('div'); el.className = 'vd-les'; document.head.appendChild(css); document.body.appendChild(el);

  const draw = () => {
    if (st.free) {
      el.innerHTML = `<h3>FREE PRACTICE</h3>Your opponent:<br>${Object.keys(D).map((m, i) => `<button data-m="${m}" class="${m === st.mode ? 'on' : ''}">${i + 1} · ${D[m]}</button>`).join('')}<small>1–5 OPPONENT · R RESET POSITIONS · 0 LESSONS AGAIN · ESC LEAVE</small>`;
      return;
    }
    const [name, text, need] = LESSONS[st.n];
    el.innerHTML = `<span class="n">${st.count} / ${need}</span><h3>${st.n + 1}. ${name}</h3>${typeof text === 'function' ? text(game.fighters[0].def) : text}<small>ENTER SKIP · R RESET POSITIONS · ESC LEAVE</small>`;
  };
  const start = n => {
    st.count = 0; st.seen.clear(); st.state = ''; st.n = n; st.free = n >= LESSONS.length; el.classList.remove('ok');
    st.mode = st.free ? 'stand' : LESSONS[n][3]; draw();
  };
  const next = () => {
    if (st.n === LESSONS.length - 1 && !st.skipped && window.VDProfile && VDProfile.flag('trained', 150)) VD.toast('TRAINING COMPLETE', '+150 XP. You know every tool: now use them.', 'ok', 5000);
    start(st.n + 1);
  };
  const event = (e, d) => {
    if (e === 'attack' && d.i === 0) st.key = d.key;
    if (st.free || st.wait || !LESSONS[st.n][4](e, d, st)) return;
    st.count++; draw();
    if (st.count >= LESSONS[st.n][2]) { st.wait = true; el.classList.add('ok'); window.VDAudio && VDAudio.play('combo_tick', { vol: .7 }); setTimeout(() => { st.wait = false; next(); }, 900); }
  };
  const place = () => { const [a, b] = game.sim.fighters; if (a.canAct() && b.canAct()) { a.x = -1.3; b.x = 1.3; } };
  addEventListener('keydown', e => {
    if (game.paused || e.repeat) return;
    if (e.code === 'KeyR') place();
    if (e.code === 'Enter' && !st.free && !st.wait) { st.skipped = true; start(st.n + 1); }
    if (st.free && e.code === 'Digit0') { st.skipped = false; start(0); }
    const m = st.free && /^Digit[1-5]$/.test(e.code) && Object.keys(D)[+e.code.slice(5) - 1]; if (m) { st.mode = m; draw(); }
  });
  el.onclick = e => { const m = e.target.dataset && e.target.dataset.m; if (m) { st.mode = m; e.target.blur(); draw(); } };
  start(0);

  return {
    event,
    /** Before each simulated tick: keep the match open-ended, and return the dummy's input byte. */
    tick() {
      const s = game.sim, [me, dummy] = s.fighters; if (!s.fighting) return 0;
      s.timer = 90; st.t++;
      if (me.state !== st.state) { st.state = me.state; event('state', me.state); }
      st.idle = me.canAct() && dummy.canAct() ? st.idle + 1 : 0;
      for (const f of s.fighters) {
        if (st.idle > 45 || f.hp < 45) f.hp = 100;   // nobody goes down for good here
        for (const k of ['q', 'e']) f.cd[k] = Math.min(f.cd[k], 1.5);
      }
      const dist = Math.abs(dummy.x - me.x), left = me.x < dummy.x, near = me.floored ? 9 : dist;
      if (st.mode === 'guard') return encode(false, false, true);
      if (st.mode === 'low') return encode(true, true, true);
      if (st.mode === 'jab' || st.mode === 'sweep') {
        if (dist > 1.5) return encode(left, !left, false);
        if (st.t % 80 === 0 && near < 2) return st.mode === 'jab' ? encode(false, false, false, PRESS.light) : encode(true, true, false, PRESS.kick);
      }
      return 0;
    },
  };
}
