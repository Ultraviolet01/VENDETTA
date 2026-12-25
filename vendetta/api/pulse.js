// Anonymous counters (js/pulse.js). POST { e, d } adds one; GET ?key=PULSE_KEY shows the last 14 days with
// day-1 and day-7 return rates. Counts only: no ids, no addresses.
import { on, redis, body } from './_store.js';
const EVENTS = ['new', 'back', 'back1', 'back7', 'first_start', 'first_end', 'descent_start', 'descent_clear', 'daily_start', 'daily_end'];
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
      const k = 'pulse:' + (late ? d : iso(now)); await redis(['HINCRBY', k, e, 1], ['EXPIRE', k, 86400 * 120]);
      return res.status(200).json({ ok: true });
    }
    if (!process.env.PULSE_KEY || (req.query || {}).key !== process.env.PULSE_KEY) return res.status(403).json({ error: 'key needed' });
    const days = Array.from({ length: 14 }, (_, i) => iso(Date.now() - i * 864e5)), rows = await redis(...days.map(d => ['HGETALL', 'pulse:' + d]));
    return res.status(200).json(days.map((day, i) => {
      const r = {}, a = rows[i] || []; for (let k = 0; k < a.length; k += 2) r[a[k]] = +a[k + 1];
      const pct = (n, d) => d ? Math.round(100 * (n || 0) / d) + '%' : null;
      return { day, ...r, day1: pct(r.back1, r.new), day7: pct(r.back7, r.new), firstFightFinished: pct(r.first_end, r.first_start) };
    }));
  } catch (e) { console.error('[pulse]', e.message); return res.status(500).json({ error: 'store unavailable' }); }
}
