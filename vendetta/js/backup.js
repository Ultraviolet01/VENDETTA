// Backup code: progress lives in this browser, and once the player asks for a code a copy is kept online too
// (api/backup.js). The panel opens from the title page. After each fight and on the menu the copy is brought up to date; if the copy is further on,
// because they also played elsewhere, the menu takes it. No account, and nobody's name is asked.
import { KEYS, clean, newCode, show, tidy } from './savefile.js';
const ls = localStorage, CODE = 'vd.code';
const mine = () => { const d = {}; for (const k of KEYS) { const v = ls.getItem(k); if (v !== null) try { d[k] = JSON.parse(v); } catch (e) { d[k] = 1; } } if (!d['vd.profile']) d['vd.profile'] = VDProfile.load(); return clean(d); };
/** Take a copy into this browser. Checked again here: it came from outside. */
const take = data => { const d = clean(data); for (const k of KEYS) if (d[k] !== undefined) ls.setItem(k, JSON.stringify(d[k])); else ls.removeItem(k); };
async function ask(msg) {
  let r, j; try { r = await fetch('/api/backup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg), keepalive: true }); j = await r.json(); } catch (e) { throw new Error('No connection. Your progress is still safe in this browser.'); }
  if (j.off) throw new Error('Backup is not switched on yet.');
  if (r.status === 404) throw new Error('Nothing is saved under that code. Check each letter.');
  if (r.status === 429) throw new Error('Too many tries. Wait ten minutes and try again.');
  if (!r.ok) throw new Error('Backup did not answer. Try again in a moment.');
  return j;
}
/** Send this browser's progress. Returns true if the copy was further on and has been taken instead. */
async function sync(menu) { const code = ls.getItem(CODE); if (!tidy(code)) return false; const j = await ask({ code, data: mine() }); if (j.newer && menu) { take(j.data); return true; } return false; }

const btn = document.getElementById('backup');
if (/Mode_Select/.test(location.pathname)) sync(true).then(took => { if (took) location.reload(); }).catch(() => {});
else if (!btn) addEventListener('load', () => setTimeout(() => sync(false).catch(() => {}), 50));   // a result screen, or The Descent's lobby: once the fight has been counted
else {
  const has = () => !!tidy(ls.getItem(CODE)), label = () => { btn.textContent = has() ? '✓ BACKUP CODE' : VDProfile.load().xp ? 'BACK UP PROGRESS' : 'HAVE A BACKUP CODE?'; };
  label(); sync(true).catch(() => {});
  const css = document.createElement('style');
  css.textContent = `#bkp{position:fixed;inset:0;z-index:60;background:#050404d9;display:flex;align-items:center;justify-content:center;font:600 17px Rajdhani,sans-serif;color:#f3e9dc}#bkp .b{width:min(92vw,560px);max-height:92vh;overflow:auto;background:#14110f;border:2px solid #a8743a;padding:28px 32px;text-align:center}
#bkp h2{margin:0 0 8px;font:900 26px Cinzel,serif;letter-spacing:.1em;color:#f5c84b}#bkp p{margin:8px 0 14px;line-height:1.4;opacity:.88}#bkp .c{font:700 clamp(24px,5vw,36px) Rajdhani,sans-serif;letter-spacing:.12em;color:#fff;background:#0b0908;border:1.5px dashed #a8743a;padding:12px;margin:14px 0;user-select:all}
#bkp button{font:700 15px Rajdhani,sans-serif;letter-spacing:.16em;color:#f3e9dc;background:#0b0908;border:1.5px solid #a8743a;padding:10px 20px;margin:4px;cursor:pointer}#bkp button:hover,#bkp button:focus-visible{border-color:#ff8a2a;color:#ff8a2a;outline:0}#bkp button.m{background:#ff8a2a;color:#14110f;border-color:#ff8a2a}#bkp button.m:hover,#bkp button.m:focus-visible{color:#fff}#bkp button:disabled{opacity:.5;cursor:default}
#bkp input{width:100%;box-sizing:border-box;font:700 24px Rajdhani,sans-serif;letter-spacing:.12em;text-align:center;text-transform:uppercase;background:#0b0908;color:#fff;border:1.5px solid #a8743a;padding:10px;margin-bottom:8px}#bkp input:focus{outline:0;border-color:#ff8a2a}#bkp hr{border:0;border-top:1px solid #a8743a55;margin:20px 0 16px}#bkp .say{min-height:22px;margin:10px 0 0;color:#ffb27a;opacity:1}`;
  document.head.appendChild(css);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const sum = d => { const p = d['vd.profile']; return `${VDProfile.rank(p.xp).name}, ${p.xp} XP, ${p.wins} wins`; };
  function open(ev) {
    const o = el('div'), b = el('div', '', 'b'), say = el('p', '', 'say'); o.id = 'bkp'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Backup code'); say.setAttribute('role', 'status');
    const keys = e => { if (e.key === 'Escape') close(); if (e.key === 'Escape' || !o.contains(e.target)) { e.stopImmediatePropagation(); if (e.key !== 'Tab') e.preventDefault(); } };   // the menu listens for these keys too
    // opened with a mouse, the button lets go of the focus: Enter must mean PLAY again
    const close = () => { removeEventListener('keydown', keys, true); o.remove(); if (!ev.detail) btn.focus(); else btn.blur(); }, button = (t, f, c) => { const x = el('button', t, c); x.onclick = async () => { x.disabled = true; try { await f(x); } catch (e) { say.textContent = e.message; } x.disabled = false; }; return x; };
    o.onclick = e => { if (e.target === o) close(); };
    addEventListener('keydown', keys, true); o.addEventListener('keydown', e => e.stopPropagation());
    const draw = () => {
      const top = [el('h2', has() ? 'YOUR BACKUP CODE' : 'BACK UP YOUR PROGRESS')];
      if (has()) top.push(el('div', ls.getItem(CODE), 'c'), el('p', 'Write it down. Type it on any phone or PC to get your rank, streak and unlocks back. Keep it to yourself: whoever has it has your progress.'),
        button('COPY CODE', async () => { try { await navigator.clipboard.writeText(ls.getItem(CODE)); say.textContent = 'Copied.'; } catch (e) { say.textContent = 'Select the code above and copy it.'; } }, 'm'));
      else top.push(el('p', 'Your progress lives in this browser. Clear it or change device and it is gone. Get a code, and a copy is kept online for you. No account needed.'),
        button('GET MY CODE', async () => { say.textContent = 'Saving…'; const code = newCode(); await ask({ code, data: mine() }); ls.setItem(CODE, code); label(); say.textContent = ''; draw(); b.querySelector('button').focus(); }, 'm'));
      const input = el('input'); input.placeholder = 'XXXX-XXXX-XXXX'; input.maxLength = 20; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'Backup code');
      const bring = button('BRING IT BACK', async () => {
        const code = tidy(input.value); if (!code) throw new Error('A code has 12 letters and numbers, like K7QP-3MXA-92TD.');
        say.textContent = 'Looking…'; const { data } = await ask({ code }), d = clean(data), now = mine(), use = () => { take(d); ls.setItem(CODE, show(code)); location.reload(); };
        if (!now['vd.profile'].xp || show(code) === ls.getItem(CODE)) return use();
        say.textContent = `That code: ${sum(d)}. This browser: ${sum(now)}. Replace what is here?`; const yes = button('YES, REPLACE', async () => use(), 'm'); say.append(el('br'), yes, button('NO', async () => { say.textContent = ''; })); yes.focus();
      });
      input.onkeydown = e => { if (e.key === 'Enter') bring.click(); };
      b.replaceChildren(...top, el('hr'), el('p', 'Already have a code?'), input, bring, button('CLOSE', async () => close()), say);
    };
    draw(); o.append(b); document.body.append(o); b.querySelector('button').focus();
  }
  btn.onclick = open; btn.onkeydown = e => e.stopPropagation();
}
