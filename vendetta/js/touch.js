// On-screen controls for phones and tablets (Fight_HUD.html). They press the same keys the keyboard does,
// so the fight, practice, the first-fight hints and the Vendetta Seal all work unchanged.
(() => {
  if (!window.VDTouch || new URLSearchParams(location.search).get('demo')) return;
  const css = document.createElement('style');
  css.textContent = `.vt{position:fixed;z-index:70;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:Rajdhani,sans-serif;color:#f3e9dc}
.vt.pad{left:26px;bottom:22px;width:206px;height:206px;border-radius:50%;background:radial-gradient(circle,#14110f66,#14110fb0);border:2px solid #a8743a}
.vt.pad i{position:absolute;font:900 30px/1 Rajdhani;font-style:normal;opacity:.75;transform:translate(-50%,-50%)}.vt.pad .n{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px;border-radius:50%;background:#ff8a2a55;border:2px solid #ff8a2a;pointer-events:none}
.vt.b{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:50%;background:#14110fb8;border:2px solid #a8743a;font-weight:700;font-size:14px;line-height:1.05;letter-spacing:.04em}.vt.b b{font:900 25px/1 Rajdhani;color:#f5c84b}
.vt.b.on{background:#ff8a2a;color:#14110f;border-color:#fff}.vt.b.on b{color:#14110f}.vt.b.vp{border-color:#4aa8ff}.vt.b.lb{border-color:#d33a2c;visibility:hidden}.vt.b.lb.up{visibility:visible;box-shadow:0 0 24px #d33a2c}
.vd-pbtn{left:50%!important;right:auto!important;top:112px!important;bottom:auto!important;transform:translateX(-50%)}
.vd-les{left:50%!important;bottom:14px!important;transform:translateX(-50%);width:360px!important;font-size:15px!important;padding:9px 14px!important}.vd-coach{bottom:30px!important;font-size:19px!important}`;
  document.head.appendChild(css);
  const NAMES = { KeyA: 'a', KeyD: 'd', KeyS: 's', Space: ' ' }, held = new Map();   // code -> fingers holding it
  const key = (code, on) => {
    const n = (held.get(code) || 0) + (on ? 1 : -1); if (n < 0) return; held.set(code, n);
    if ((on && n === 1) || (!on && n === 0)) window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: NAMES[code] || code.slice(3).toLowerCase(), bubbles: true, cancelable: true }));
  };
  // left thumb: slide anywhere on the pad to walk or crouch
  const pad = document.createElement('div'); pad.className = 'vt pad';
  pad.innerHTML = '<i style="left:17%;top:50%">◀</i><i style="left:83%;top:50%">▶</i><i style="left:50%;top:84%">▼</i><div class="n"></div>'; document.body.appendChild(pad);
  const nub = pad.querySelector('.n'); let pid = null, now = [];
  const steer = e => {
    const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.max(1, Math.hypot(x, y) / .6);
    nub.style.transform = `translate(${x / d * 90}px,${y / d * 90}px)`;
    const want = y > .4 && y > Math.abs(x) * .75 ? ['KeyS'] : x < -.2 ? ['KeyA'] : x > .2 ? ['KeyD'] : [];
    now.filter(k => !want.includes(k)).forEach(k => key(k, false)); want.filter(k => !now.includes(k)).forEach(k => key(k, true)); now = want;
  };
  const drop = e => { if (e.pointerId !== pid) return; pid = null; now.forEach(k => key(k, false)); now = []; nub.style.transform = ''; };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); if (pid !== null) return; pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (x) { /* synthetic */ } steer(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === pid) steer(e); }); pad.addEventListener('pointerup', drop); pad.addEventListener('pointercancel', drop);
  // right thumb: [code, label, letter, right px, bottom px, size, class]
  const B = [['KeyJ', 'LIGHT', 'J', 118, 22, 96], ['KeyK', 'KICK', 'K', 16, 34, 92], ['KeyO', 'HEAVY', 'O', 20, 138, 92], ['KeyU', 'COMBO', 'U', 122, 128, 88], ['KeyI', 'THRUST', 'I', 222, 122, 82],
    ['KeyL', 'BLOCK', 'L', 224, 18, 92], ['KeyG', 'THROW', 'G', 326, 16, 78], ['Space', 'ROLL', '⟳', 0, 0, 82, '', 'left:240px;bottom:20px'],
    ['KeyN', '', 'N', 24, 244, 72, 'vp'], ['KeyZ', '', 'Z', 106, 232, 72, 'vp'], ['KeyH', 'LAST', 'H', 190, 218, 62, 'lb']];
  const els = {};
  for (const [code, label, letter, right, bottom, size, cls = '', at] of B) {
    const e = document.createElement('div'); e.className = 'vt b ' + cls; e.innerHTML = `<b>${letter}</b>${label}`;
    e.style.cssText = `${at || `right:${right}px;bottom:${bottom}px`};width:${size}px;height:${size}px`; els[code] = e;
    let id = null; const up = v => { if (v.pointerId !== id) return; id = null; e.classList.remove('on'); key(code, false); };
    e.addEventListener('pointerdown', v => { v.preventDefault(); if (id !== null) return; id = v.pointerId; try { e.setPointerCapture(id); } catch (x) { /* synthetic */ } e.classList.add('on'); key(code, true); if (navigator.vibrate) navigator.vibrate(8); });
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); document.body.appendChild(e);
  }
  addEventListener('contextmenu', e => e.preventDefault());
  setInterval(() => {   // light up Last Breath / Seal when it can be used; name the two powers
    const g = window.__vd; if (!g || !g.sim) return; const f = g.fighters[0], s = f.s, m = g.match;
    els.KeyH.classList.toggle('up', !!s && ((!s.lbUsed && s.hp > 0 && (s.hp < 30 || s.has.wound)) || (m.state === 'done' && m.result && m.result.p1Won)));
    if (!els.KeyN.dataset.n) { els.KeyN.dataset.n = 1; for (const [c, k] of [['KeyN', 'q'], ['KeyZ', 'e']]) els[c].innerHTML = `<b>${k === 'q' ? 'N' : 'Z'}</b>${f.def.powers[k].name.split(' ')[0]}`; }
  }, 200);
})();
