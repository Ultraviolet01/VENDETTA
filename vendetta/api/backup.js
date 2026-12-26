// Backup codes: a copy of one browser's progress, so it can be brought back on another device without an account.
//   POST { code, data }   keep this copy. If the kept one is further on (more XP), nothing is written and it comes back instead
//   POST { code }         read the copy
// The code itself is never stored, only its hash. A copy is dropped a year after it was last saved.
import { createHash } from 'node:crypto';
import { on, redis, body } from './_store.js';
import { clean, tidy } from '../js/savefile.js';
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 40), YEAR = 86400 * 365, WINDOW = 600, MOST = 90, MISSES = 12;

/** Count one more for this visitor in the current ten minutes. */
async function count(kind, who) { const k = `backup${kind}:${hash(who + Math.floor(Date.now() / (WINDOW * 1000)))}`; return (await redis(['INCR', k], ['EXPIRE', k, WINDOW]))[0]; }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!on()) return res.status(200).json({ off: true });
  try {
    let b; try { b = body(req); } catch (e) { return res.status(400).json({ error: 'bad request' }); }
    const code = tidy(b.code); if (!code) return res.status(400).json({ error: 'bad code' });
    const h = req.headers || {}, who = String(h['x-real-ip'] || h['x-forwarded-for'] || '').split(',')[0].trim();
    if (await count('try', who) > MOST) return res.status(429).json({ error: 'slow down' });
    const k = 'backup:' + hash('code:' + code), [raw] = await redis(['GET', k]), kept = raw ? JSON.parse(raw) : null;
    if (b.data === undefined) {
      if (kept) return res.status(200).json({ data: kept });
      return res.status(await count('miss', who) > MISSES ? 429 : 404).json({ error: 'nothing under this code' });   // guessing gets nowhere
    }
    let data; try { data = clean(b.data); } catch (e) { return res.status(400).json({ error: 'not a backup' }); }
    if (kept && kept['vd.profile'].xp > data['vd.profile'].xp) return res.status(200).json({ newer: true, data: kept });
    await redis(['SET', k, JSON.stringify(data), 'EX', YEAR]);
    return res.status(200).json({ saved: true });
  } catch (e) { console.error('[backup]', e.message); return res.status(500).json({ error: 'backup unavailable' }); }
}
