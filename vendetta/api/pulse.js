// Anonymous counters (js/pulse.js). POST { e, d } adds one; GET with the password (header x-stats-key, checked
// against PULSE_KEY) gives every day since the start, newest first, for stats.html. Counts only: no ids, no addresses.
import { on, redis, body, hash, count, whoIs } from './_store.js';
const EVENTS = ['new', 'back', 'back1', 'back7', 'phone', 'player', 'player1', 'finished', 'first_start', 'first_end', 'descent_start', 'descent_clear', 'daily_start', 'daily_end',
  'play_first', 'play_ai', 'play_story', 'play_practice', 'play_descent', 'play_friend', 'play_online'], SINCE = '2026-12-25';
const DAY = /^20\d\d-\d\d-\d\d$/, iso = t => new Date(t).toISOString().slice(0, 10);
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!on()) return res.status(200).json({ off: true });
  try {
    if (req.method === 'POST') {
      const { e, d } = body(req); if (!EVENTS.includes(e)) return res.status(400).json({ error: 'unknown event' });
      const late = e === 'back1' ? 1 : e === 'back7' ? 7 : 0, now = Date.now();
      // a return counts towards the day that player first came, and only if the dates really are that far apart
      if (late && !(DAY.test(d || '') && [0, 1].some(k => iso(now - (late + k) * 864e5) === d))) return res.status(400).json({ error: 'bad day' });
      const k = 'pulse:' + (late ? d : iso(now)); await redis(['HINCRBY', k, e, 1], ['EXPIRE', k, 86400 * 800]);
      return res.status(200).json({ ok: true });
    }
    const pass = process.env.PULSE_KEY, given = String((req.headers || {})['x-stats-key'] || '');
    if (!pass) return res.status(403).json({ error: 'no password set', setup: true });
    if (hash(given) !== hash(encodeURIComponent(pass))) return res.status(await count('pulsemiss', whoIs(req)) > 10 ? 429 : 403).json({ error: 'wrong password' });
    const n = Math.min(400, Math.floor((Date.now() - Date.parse(SINCE)) / 864e5) + 1), days = Array.from({ length: n }, (_, i) => iso(Date.now() - i * 864e5)), rows = await redis(...days.map(d => ['HGETALL', 'pulse:' + d]));
    return res.status(200).json(days.map((day, i) => { const r = { day }, a = rows[i] || []; for (let k = 0; k < a.length; k += 2) r[a[k]] = +a[k + 1]; return r; }));
  } catch (e) { console.error('[pulse]', e.message); return res.status(500).json({ error: 'store unavailable' }); }
}
