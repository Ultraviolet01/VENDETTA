// What a backup holds, and the check every backup goes through on both ends (js/backup.js, api/backup.js).
// A code can be given to anyone, so nothing in a copy is trusted: only these fields, only of these shapes.
const int = (v, max = 1e7, min = 0) => Math.max(min, Math.min(max, Math.round(+v) || 0)), DAY = /^20\d\d-\d\d-\d\d$/, day = v => DAY.test(v) ? v : '';
/** Keep the entries of a plain object whose name fits, each passed through `f`. */
const map = (o, name, f, most = 60) => { const r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o).filter(k => name.test(k)).slice(-most)) r[k] = f(o[k]); return r; };
const obj = v => v && typeof v === 'object' ? v : {}, FIGHTER = /^[A-Z]{3,12}$/, one = () => 1;
const FIELDS = {
  'vd.profile': p => ({ xp: int(p.xp), wins: int(p.wins), losses: int(p.losses), streak: int(p.streak), best: int(p.best), days: int(p.days), lastDay: day(p.lastDay), trail: int(p.trail, 20),
    rivals: map(p.rivals, FIGHTER, r => ({ w: int(obj(r).w), l: int(obj(r).l) })), flags: map(p.flags, /^(trained|daily:20\d\d-\d\d-\d\d)$/, one, 400), un: map(p.un, /^[A-Z]{3,12}[os]\d$/, v => int(v, 999)),
    look: map(p.look, FIGHTER, l => ({ o: int(obj(l).o, 9), s: int(obj(l).s, 9) })), goals: { day: day(obj(p.goals).day), n: map(obj(p.goals).n, /^[a-z]+\d*$/, v => int(v)), paid: map(obj(p.goals).paid, /^[a-z]+\d*$/, one) } }),
  'vd.best': b => ({ day: day(b.day), daily: int(b.daily), free: int(b.free) }),
  'vd.grudge': g => map(g, /^(ai|friend|online):[A-Z]{3,12}$/, r => ({ w: int(obj(r).w), l: int(obj(r).l), d: int(obj(r).d), streak: int(obj(r).streak, 1e6, -1e6) })),
  'vd.id': m => /^[0-9a-f]{24}$/.test(m.id) ? { id: m.id, name: int(m.name, 1e6) } : null,   // the scoreboard name goes along
  'vd.storyCleared': one, 'vd.introSeen': one, 'vd.played': one,
};
export const KEYS = Object.keys(FIELDS);
/** A clean copy of a backup: { 'vd.profile': {…}, … }. Throws if there is no profile in it. */
export function clean(data) {
  if (!data || typeof data !== 'object' || !data['vd.profile'] || typeof data['vd.profile'] !== 'object') throw new Error('not a backup');
  const out = {}; for (const k of KEYS) if (data[k] !== undefined && data[k] !== null && (FIELDS[k] === one || typeof data[k] === 'object')) { const v = FIELDS[k](data[k]); if (v) out[k] = v; }
  return out;
}

// Codes: 12 characters, 60 bits, with nothing that looks like something else (no I, L, O or U).
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newCode = () => show([...crypto.getRandomValues(new Uint8Array(12))].map(b => ABC[b & 31]).join(''));
export const show = c => c.replace(/(.{4})(?=.)/g, '$1-');
/** A code as typed, tidied ('' if it cannot be one). */
export function tidy(text) { const c = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); return c.length === 12 && [...c].every(x => ABC.includes(x)) ? c : ''; }
