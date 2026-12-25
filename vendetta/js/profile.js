// The player's own progress, kept in this browser (localStorage 'vd.profile'): rank, daily goals,
// day streak, record per rival, and the weapon-trail colours each rank unlocks. It never touches
// the simulation. Used by Mode_Select (strip), Victory / Defeat (what the fight earned), Fight_HUD (trail).
(() => {
  const RANKS = [[0, 'DRIFTER'], [300, 'DEBTOR'], [800, 'BLADEHAND'], [1600, 'COLLECTOR'], [3000, 'RECKONER'], [5000, 'STORMBOUND'], [8000, 'OATHBREAKER'], [12000, 'THE UNPAID']];
  // one trail per rank; the first is each fighter's own colour
  const TRAILS = [['NATIVE', null], ['EMBER', '#ff6a2a'], ['JADE', '#3fe08a'], ['VIOLET', '#a86bff'], ['CRIMSON', '#ff2f4a'], ['FROST', '#a8e8ff'], ['GOLD', '#ffd24a'], ['BONE', '#ffffff']];
  const GOALS = [   // [id, text, how many, what one fight adds]
    ['win2', 'WIN 2 FIGHTS', 2, r => r.win ? 1 : 0], ['fight3', 'FINISH 3 FIGHTS', 3, () => 1],
    ['throw3', 'LAND 3 THROWS', 3, r => r.throws], ['sweep3', 'LAND 3 SWEEPS', 3, r => r.sweeps], ['over2', 'LAND 2 OVERHEADS', 2, r => r.overheads],
    ['combo4', 'LAND A 4-HIT COMBO', 1, r => r.combo >= 4 ? 1 : 0], ['hits40', 'LAND 40 HITS', 40, r => r.hits], ['block10', 'BLOCK 10 ATTACKS', 10, r => r.blocks],
    ['viper', 'WIN AS VIPER', 1, r => r.win && r.me === 'VIPER' ? 1 : 0], ['havoc', 'WIN AS HAVOC', 1, r => r.win && r.me === 'HAVOC' ? 1 : 0], ['siren', 'WIN AS SIREN', 1, r => r.win && r.me === 'SIREN' ? 1 : 0],
    ['hard', 'BEAT THE HARD AI OR A PLAYER', 1, r => r.win && (r.human || r.level === 'hard') ? 1 : 0],
    ['gallows', 'WIN AS GALLOWS', 1, r => r.win && r.me === 'GALLOWS' ? 1 : 0],
  ];
  // Finishers and outfits to earn, per fighter. SEALS[n][0] and OUTFITS[n][0] are free. Looks only: js/seals.js, js/outfit.js.
  const NAMES = ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS'];
  const SEALS = { VIPER: ['CROSSCUT', 'SINKHOLE', 'SIX CUTS'], HAVOC: ['HAMMERBOLT', 'CRATER', 'STORM TOLL'], SIREN: ['BREAKER', 'UNDERTOW', 'GLASS TIDE'], GALLOWS: ['DEAD STOP', 'KEELHAUL', 'SIX FATHOMS'] };
  const OUTFITS = { VIPER: [['DUNE', '#8a6236'], ['BLOOD DEBT', '#a01c2c'], ['BLEACHED BONE', '#e6dcc4'], ['NIGHT SILK', '#5a3aa8']], HAVOC: [['STORMWORN', '#5c3a38'], ['EMBER IRON', '#e8731c'], ['DEEP FROST', '#4f9ad8'], ['GILDED STORM', '#e0ac35']], SIREN: [['TIDE', '#1f7f86'], ['CORAL COURT', '#e0604a'], ['KELP CROWN', '#3f9a5a'], ['MOON PEARL', '#b9a6f0']], GALLOWS: [['HARBOUR GREEN', '#2f6b48'], ['RUST TIDE', '#a34a24'], ['OLD SAIL', '#d8cdb0'], ['ADMIRAL', '#2f55a0']] };
  const SKILL = { VIPER: ['sweeps', 8, 'LAND 8 SWEEPS'], HAVOC: ['throws', 8, 'LAND 8 THROWS'], SIREN: ['blocks', 30, 'BLOCK 30 ATTACKS'], GALLOWS: ['hooks', 8, 'LAND 8 CHAIN THROWS'] };
  const tough = r => r.win && (r.human || r.level === 'hard') ? 1 : 0;
  // [kind, index, fighter, name, challenge, how many, what one fight adds]
  const UNLOCKS = NAMES.flatMap(n => { const [k, c, t] = SKILL[n]; return [
    ['o', 1, n, OUTFITS[n][1][0], `WIN 3 FIGHTS AS ${n}`, 3, r => r.win ? 1 : 0],
    ['o', 2, n, OUTFITS[n][2][0], `${t} AS ${n}`, c, r => r[k] || 0],
    ['o', 3, n, OUTFITS[n][3][0], `CLEAR THE DESCENT AS ${n}`, 1, r => r.clear ? 1 : 0],
    ['s', 1, n, SEALS[n][1], `SEAL 3 WINS AS ${n}`, 3, r => r.win && r.seal ? 1 : 0],
    ['s', 2, n, SEALS[n][2], `BEAT THE HARD AI OR A PLAYER 3 TIMES AS ${n}`, 3, tough]]; });
  const uid = u => u[2] + u[0] + u[1];
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const read = () => { try { return JSON.parse(localStorage.getItem('vd.profile')) || {}; } catch (e) { return {}; } };
  const save = p => { try { localStorage.setItem('vd.profile', JSON.stringify(p)); } catch (e) { /* private mode: progress just isn't kept */ } };

  // Three months of goals, checked by tests/profile.test.mjs: each day is three positions in GOALS (base 13). No goal comes two
  // days running, no set of three comes twice, and each goal is used once every four days (the four "win as" goals take turns). After 92 days the plan starts again.
  const PLAN = '478 3bc 156 029 17a 45c 026 39b 267 459 03c 18b 35a 02c 79b 146 28b 136 07c 45a 7bc 034 129 56a 23c 07a 14b 568 13c 057 29b 468 27a 6bc 145 038 12a 47b 06c 359 678 23b 049 15c 048 23a 17c 56b 479 05a 12c 36b 248 06a 357 1bc 02a 67b 159 34c 169 237 4bc 058 126 47a 38b 05c 17b 069 35c 24a 158 2bc 467 039 14a 68b 37c 025 369 04c 25b 178 259 6ab 037 14c 035 27c 48b 16a'.split(' '), DAY0 = Date.UTC(2026, 11, 25) / 864e5;
  /** Three different goals for the day ('YYYY-MM-DD'), the same three all day and for everyone. */
  function goalsFor(d) {
    const n = Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5) - DAY0, k = PLAN.length;
    return [...PLAN[((n % k) + k) % k]].map(c => GOALS[parseInt(c, 13)]);
  }
  function load() {
    const p = Object.assign({ xp: 0, wins: 0, losses: 0, streak: 0, best: 0, days: 0, lastDay: '', trail: 0, rivals: {}, flags: {}, un: {}, look: {} }, read()), t = day();
    if (!p.goals || p.goals.day !== t) p.goals = { day: t, n: {}, paid: {} };
    const y = new Date(); y.setDate(y.getDate() - 1); if (p.lastDay && p.lastDay !== t && p.lastDay !== day(y)) p.days = 0;
    return p;
  }
  const rank = xp => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const a = RANKS[i][0], b = RANKS[i + 1] ? RANKS[i + 1][0] : null; return { i, name: RANKS[i][1], next: b, frac: b ? (xp - a) / (b - a) : 1 }; };
  const goals = p => goalsFor(p.goals.day).map(([id, text, n]) => ({ id, text, n, have: Math.min(n, p.goals.n[id] || 0) }));

  /** Add one finished fight. Returns what it earned: lines [text, xp], and the new rank if it changed. */
  function record(r) {
    const p = load(), before = rank(p.xp).i, lines = [], add = (t, x) => { lines.push([t, x]); p.xp += x; };
    const v = p.rivals[r.opp] = p.rivals[r.opp] || { w: 0, l: 0 };
    if (r.draw) add('DRAW', 40);
    else if (r.win) { p.wins++; v.w++; p.streak++; p.best = Math.max(p.best, p.streak); add('WIN', r.human ? 220 : r.level === 'hard' ? 180 : r.level === 'easy' ? 50 : 110); if (p.streak > 1) add(p.streak + ' WINS IN A ROW', Math.min(100, p.streak * 10)); }
    else { p.losses++; v.l++; p.streak = 0; add('FOUGHT TO THE END', 35); }
    if (r.perfect) add('UNTOUCHED', 60); if (r.seal) add('SEALED', 20); if (r.lb) add('LAST BREATH', 20);
    const t = day(); if (p.lastDay !== t) { p.days++; p.lastDay = t; add(p.days > 1 ? 'DAY ' + p.days + ' IN A ROW' : 'FIRST FIGHT TODAY', 30 + Math.min(70, p.days * 10)); }
    for (const [id, text, n, f] of goalsFor(t)) { p.goals.n[id] = (p.goals.n[id] || 0) + (f(r) || 0); if (p.goals.n[id] >= n && !p.goals.paid[id]) { p.goals.paid[id] = 1; add('GOAL · ' + text, 100); } }
    const unlocked = [];
    for (const u of UNLOCKS) if (u[2] === r.me) { const id = uid(u), had = p.un[id] || 0; if (had >= u[5]) continue; p.un[id] = Math.min(u[5], had + (r.draw ? 0 : u[6](r) || 0)); if (p.un[id] >= u[5]) unlocked.push((u[0] === 's' ? 'SEAL · ' : 'OUTFIT · ') + u[3]); }
    save(p); const now = rank(p.xp); return { lines, unlocked, up: now.i > before ? now : null, p };
  }
  function flag(name, xp) { const p = load(); if (p.flags[name]) return false; p.flags[name] = 1; p.xp += xp; save(p); return true; }
  function bonus(xp) { const p = load(); p.xp += xp; save(p); }
  /** One fighter's extras: [{kind 'o'|'s', i, name, need, have, open}]. */
  const unlocks = (n, p = load()) => UNLOCKS.filter(u => u[2] === n).map(u => ({ kind: u[0], i: u[1], name: u[3], text: u[4], need: u[5], have: p.un[uid(u)] || 0, open: (p.un[uid(u)] || 0) >= u[5] }));
  const opened = (p = load()) => UNLOCKS.filter(u => (p.un[uid(u)] || 0) >= u[5]).length;
  /** What this fighter wears and finishes with: o outfit, s Seal. Anything still locked falls back to 0. */
  function look(n) { const p = load(), w = p.look[n] || {}, ok = (k, i) => i && unlocks(n, p).some(u => u.kind === k && u.i === i && u.open) ? i : 0; return { o: ok('o', w.o), s: ok('s', w.s) }; }
  function setLook(n, kind, i) { const p = load(); p.look[n] = { ...p.look[n], [kind]: i }; save(p); return look(n)[kind] === i; }
  const trailColor = () => { const p = load(); return (TRAILS[Math.min(p.trail, rank(p.xp).i)] || TRAILS[0])[1]; };
  function nextTrail() { const p = load(); p.trail = (p.trail + 1) % (rank(p.xp).i + 1); save(p); return TRAILS[p.trail]; }

  window.VDProfile = { load, record, rank, goals, goalsFor, PLAN, flag, bonus, trailColor, nextTrail, TRAILS, RANKS, unlocks, opened, look, setLook, UNLOCKS, SEALS, OUTFITS };
  if (typeof document === 'undefined') return;

  const css = `.vdp{font-family:Rajdhani,sans-serif;color:#f3e9dc;letter-spacing:.12em;font-weight:600}.vdp b{font-family:Cinzel,serif;font-weight:900;color:#f5c84b;letter-spacing:.08em}
.vdp .xp{height:5px;background:#000a;border:1px solid #a8743a88;margin:5px 0}.vdp .xp i{display:block;height:100%;background:linear-gradient(90deg,#a8743a,#ff8a2a);transition:width 1s .5s}
.vdp .g{display:flex;justify-content:space-between;gap:14px;font-size:13px;line-height:1.5;opacity:.85}.vdp .g.ok{color:#6fd18b;opacity:1}.vdp button{font:700 13px Rajdhani,sans-serif;letter-spacing:.14em;color:#f3e9dc;background:#14110fcc;border:1px solid #a8743a;padding:3px 10px;cursor:pointer}.vdp button:hover,.vdp button:focus-visible{border-color:#ff8a2a;color:#ff8a2a;outline:0}`;
  const style = () => { if (document.getElementById('vdpCss')) return; const s = document.createElement('style'); s.id = 'vdpCss'; s.textContent = css; document.head.appendChild(s); };
  const goalRows = p => goals(p).map(g => `<div class="g${g.have >= g.n ? ' ok' : ''}"><span>${g.text}</span><span>${g.have >= g.n ? '✓' : g.have + '/' + g.n}</span></div>`).join('');

  /** Mode select: rank on the left, today's goals on the right. */
  window.VDProfile.strip = (left, right) => {
    style(); const p = load(), r = rank(p.xp);
    left.classList.add('vdp'); right.classList.add('vdp');
    left.innerHTML = `<b>${r.name}</b> &nbsp;<span style="font-size:13px;opacity:.75">${p.wins}W ${p.losses}L · ${opened(p)}/${UNLOCKS.length} LOOKS UNLOCKED</span><div class="xp"><i style="width:${(r.frac * 100).toFixed(0)}%"></i></div>
<div class="g"><span>${r.next ? (r.next - p.xp) + ' XP TO ' + RANKS[r.i + 1][1] : 'HIGHEST RANK'}</span><span>${p.best > 1 ? 'BEST RUN ' + p.best : ''}</span></div>`;
    if (r.i > 0) {
      const b = document.createElement('button'), show = () => { const t = TRAILS[Math.min(load().trail, r.i)]; b.innerHTML = `WEAPON TRAIL · <span style="color:${t[1] || '#f5c84b'}">${t[0]}</span>`; };
      b.onclick = e => { e.stopPropagation(); nextTrail(); show(); b.blur(); }; b.onkeydown = e => e.stopPropagation(); show(); b.style.cssText = 'margin-top:3px;font-size:12px;padding:2px 9px'; left.appendChild(b);
    } else left.insertAdjacentHTML('beforeend', '<div class="g"><span>DEBTOR UNLOCKS A NEW WEAPON TRAIL</span></div>');
    right.innerHTML = `<b style="font-size:15px">TODAY'S GOALS</b><span style="font-size:12px;opacity:.65"> &nbsp;+100 XP EACH</span>${goalRows(p)}`;
  };

  /** Story Mode has no result screen: its fights count here, and the next scene shows what they earned. */
  window.VDProfile.story = r => { const o = record(r); try { sessionStorage.setItem('vd.storyXp', JSON.stringify({ lines: o.lines, unlocked: o.unlocked, up: o.up })); } catch (e) { /* counted, just not shown */ } };
  if (/Cutscene/.test(location.pathname)) addEventListener('DOMContentLoaded', () => {
    let o = null; try { o = JSON.parse(sessionStorage.getItem('vd.storyXp')); sessionStorage.removeItem('vd.storyXp'); } catch (e) { /* none */ }
    if (!o) return; style();
    const el = document.createElement('div'); el.className = 'vdp'; el.id = 'vdStoryXp'; el.style.cssText = 'position:fixed;left:3vw;top:calc(11vh + 14px);z-index:6;max-width:34vw;font-size:14px;text-shadow:0 2px 8px #000,0 0 4px #000;pointer-events:none;transition:opacity .8s';
    el.innerHTML = `${o.unlocked.map(u => `<div style="font-size:18px">UNLOCKED · <b>${u}</b></div>`).join('')}${o.up ? `<div style="font-size:18px">RANK UP · <b>${o.up.name}</b></div>` : ''}<span style="color:#ff8a2a">+${o.lines.reduce((a, l) => a + l[1], 0)} XP</span> <span style="opacity:.8;font-size:13px">${o.lines.map(l => l[0]).join(' · ')}</span>`;
    document.body.appendChild(el);
    const seen = setInterval(() => { if (document.getElementById('ld')) return; clearInterval(seen); setTimeout(() => { el.style.opacity = 0; }, 8000); }, 250);   // from when the scene is on screen
  });

  /** Result screens: count the fight once and show what it earned. */
  const P = new URLSearchParams(location.search), win = /Victory_Screen/.test(location.pathname), lose = /Defeat_Screen/.test(location.pathname);
  if ((win || lose) && P.get('p1')) addEventListener('DOMContentLoaded', () => {
    let last = {}; try { last = JSON.parse(sessionStorage.getItem('vd.last')) || {}; } catch (e) { /* none */ }
    const key = 'vd.xp:' + location.search; let out;
    if (sessionStorage.getItem(key)) out = JSON.parse(sessionStorage.getItem(key));
    else {
      if (!last.done) return;   // only a fight that was really played here counts
      out = record({ win, draw: P.get('draw') === '1', me: P.get('p1'), opp: P.get('p2'), human: P.get('mode') !== 'ai' && !!P.get('room'), level: last.level, perfect: win && P.get('perfect') === '1', seal: win && P.get('seal') === '1', lb: win && P.get('lb') === '1',
        hits: last.hits || 0, combo: last.combo || 0, throws: last.throws || 0, sweeps: last.sweeps || 0, overheads: last.overheads || 0, blocks: last.blocks || 0, hooks: last.hooks || 0 });
      sessionStorage.setItem(key, JSON.stringify({ lines: out.lines, up: out.up, unlocked: out.unlocked })); sessionStorage.removeItem('vd.last');
    }
    style(); const p = load(), r = rank(p.xp), el = document.createElement('div'); el.className = 'vdp'; el.id = 'vdEarned';
    el.style.cssText = 'max-width:520px;margin-top:16px;font-size:14px';
    el.innerHTML = `${(out.unlocked || []).map(u => `<div style="font-size:20px;margin-bottom:4px">UNLOCKED · <b>${u}</b></div>`).join('')}${out.up ? `<div style="font-size:20px;margin-bottom:4px">RANK UP · <b>${out.up.name}</b> · ${TRAILS[out.up.i][0]} TRAIL UNLOCKED</div>` : `<b>${r.name}</b> &nbsp;`}<span style="color:#ff8a2a">+${out.lines.reduce((a, l) => a + l[1], 0)} XP</span> <span style="opacity:.7;font-size:13px">${out.lines.map(l => l[0]).join(' · ')}</span><div class="xp"><i style="width:${(r.frac * 100).toFixed(0)}%"></i></div>`;
    const btns = document.querySelector('.btns'); if (btns) btns.before(el);
  });
})();
