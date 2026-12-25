// The first fight of a new player (Fight_HUD.html?first=1): one key at a time, shown when it is useful,
// and gone once used. The opponent is gentle and it is a single round. Full lessons are in js/practice.js.
const K = k => `<kbd>${k}</kbd>`;
export function coach(game) {
  const touch = !!window.VDTouch;
  const STEPS = [   // text, seconds before moving on by itself, what counts as done
    [touch ? 'WALK CLOSER' : `${K('A')} ${K('D')} WALK CLOSER`, 12, () => false, s => Math.abs(s.fighters[0].x - s.fighters[1].x) < 1.7],
    [`${K('J')} STRIKE`, 14, (e, d) => e === 'hit' && d.att === 0, null, 3],
    [`${K('L')} HOLD TO BLOCK`, 9, (e, d) => e === 'block' && d.def === 0],
    [`${K('N')} YOUR POWER`, 10, (e, d) => e === 'power' && d.i === 0],
    [`${K('S')} + ${K('U')} SIGNATURE MOVE`, 12, (e, d) => e === 'attack' && d.i === 0 && /^sig/.test(d.key)],
    [`${K('O')} HEAVY · FINISH IT`, 9, (e, d) => e === 'attack' && d.i === 0 && d.key === 'heavy'],
  ];
  const el = document.createElement('div'), css = document.createElement('style');
  css.textContent = '.vd-coach{position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:45;padding:13px 26px;background:#0b0908e0;border:2px solid #ff8a2a;font:900 24px Cinzel,serif;letter-spacing:.1em;color:#f3e9dc;white-space:nowrap;transition:opacity .25s,border-color .2s;pointer-events:none}.vd-coach.ok{border-color:#6fd18b}.vd-coach.off{opacity:0}.vd-coach kbd{font:900 24px Rajdhani,sans-serif;display:inline-block;min-width:40px;text-align:center;background:#ff8a2a;color:#14110f;border-radius:6px;padding:2px 9px;margin-right:6px}';
  el.className = 'vd-coach off'; document.head.appendChild(css); document.body.appendChild(el);
  let n = -1, count = 0, t0 = 0, busy = true;
  const show = () => { n++; count = 0; busy = false; t0 = performance.now(); el.classList.remove('ok'); if (n >= STEPS.length) { el.classList.add('off'); clearInterval(iv); return; } el.innerHTML = STEPS[n][0]; el.classList.remove('off'); };
  const done = ok => { busy = true; if (ok) { el.classList.add('ok'); window.VDAudio && VDAudio.play('combo_tick', { vol: .6 }); } setTimeout(show, ok ? 550 : 0); };
  const iv = setInterval(() => {
    const s = game.sim; if (!s) return;
    if (n < 0) { if (s.fighting) show(); return; }
    if (s.result || s.state === 'over') { el.classList.add('off'); clearInterval(iv); n = 99; return; }
    if (busy || game.paused) return; const st = STEPS[n];
    if (st[3] && st[3](s)) done(true); else if (performance.now() - t0 > st[1] * 1000) done(false);
  }, 100);
  return { event(e, d) { if (busy || n < 0 || n >= STEPS.length || !STEPS[n][2](e, d)) return; if (++count >= (STEPS[n][4] || 1)) done(true); } };
}
