// The title screen's pop-up messages: the same look and calls as vendetta.js, without its bars, embers and brand mark.
if (!window.VD) {
  const st = document.createElement('style'), css = '.vd-toasts{position:fixed;top:14vh;right:3vw;z-index:60;display:flex;flex-direction:column;gap:10px;width:min(380px,90vw)}.vd-toast{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;background:#14110ff2;color:#f3e9dc;font-family:Rajdhani,sans-serif;border-left:4px solid #ff8a2a;box-shadow:0 10px 30px #000a;transition:opacity .3s}.vd-toast.err{border-color:#d33a2c}.vd-toast.ok{border-color:#6fd18b}.vd-toast b{display:block;letter-spacing:.14em;font-size:15px}.vd-toast span{opacity:.75;font-size:15px;line-height:1.35}.vd-toast i{font-style:normal;font-size:20px;line-height:1}';
  st.textContent = css; document.head.append(st);
  const box = document.createElement('div'); box.className = 'vd-toasts'; document.body.append(box);
  const ERR = { failed: ['COULD NOT CONNECT', 'Please try again.'] };
  window.VD = {
    toast(title, msg = '', kind = 'info', ms = 4200) {
      const e = document.createElement('div'), i = document.createElement('i'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
      e.className = 'vd-toast ' + kind; i.textContent = { err: '✕', ok: '✓' }[kind] || '◆'; b.textContent = title; s.textContent = msg; d.append(b, s); e.append(i, d); box.append(e);
      setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 300); }, ms);
    },
    error(k) { const e = ERR[k] || ERR.failed; this.toast(e[0], e[1], 'err', 5200); },
  };
}
