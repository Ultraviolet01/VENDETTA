// The Daily Descent's scoreboard. A score is never taken on trust: the player sends the keys they pressed,
// and the whole run is fought again here (js/descent.js verifyRun). Only what the replay gives is stored.
//   GET  ?day=YYYY-MM-DD&id=…   top ten, and this browser's place
//   POST { day, id, name, p, style, picks, logs: [base64] }
import { on, redis, body } from './_store.js';
import { verifyRun, dayOf } from '../js/descent.js';
import { nameOf } from '../js/names.js';
const DAY = /^20\d\d-\d\d-\d\d$/, ID = /^[0-9a-f]{24}$/;

async function board(day, id) {
  const [top, count, place, mine] = await redis(['ZRANGE', 'daily:' + day, 0, 9, 'REV', 'WITHSCORES'], ['ZCARD', 'daily:' + day], ['ZREVRANK', 'daily:' + day, id || '-'], ['ZSCORE', 'daily:' + day, id || '-']);
  const ids = top.filter((_, i) => !(i % 2)), info = ids.length ? (await redis(['HMGET', 'dailyinfo:' + day, ...ids]))[0] : [];
  return { day, count, place: place === null ? null : place + 1, best: mine === null ? null : +mine,
    top: ids.map((k, i) => { const [n = '0', p = 'VIPER', floor = '0', st = '0'] = (info[i] || '').split('|'); return { name: nameOf(+n), p, floor: +floor, style: +st, score: +top[i * 2 + 1], me: k === id }; }) };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!on()) return res.status(200).json({ off: true });
  try {
    if (req.method !== 'POST') { const q = req.query || {}; return DAY.test(q.day || '') ? res.status(200).json(await board(q.day, ID.test(q.id || '') ? q.id : null)) : res.status(400).json({ error: 'day?' }); }
    const b = body(req), now = Date.now();
    if (![dayOf(new Date(now)), dayOf(new Date(now - 36e5))].includes(b.day)) return res.status(400).json({ error: 'that day is over' });   // an hour's grace past midnight
    if (!ID.test(b.id || '') || !Array.isArray(b.logs)) return res.status(400).json({ error: 'bad request' });
    let run; try { run = verifyRun({ ...b, style: b.style ? 1 : 0, logs: b.logs.map(l => new Uint8Array(Buffer.from(String(l), 'base64'))) }); } catch (e) { return res.status(400).json({ error: 'the replay does not match: ' + e.message }); }
    const k = 'daily:' + b.day, ttl = 86400 * 8;
    const [changed] = await redis(['ZADD', k, 'GT', 'CH', run.score, b.id], ['EXPIRE', k, ttl]);   // keeps the best of any number of tries
    if (changed) await redis(['HSET', 'dailyinfo:' + b.day, b.id, [Math.abs(b.name | 0), run.p, run.state === 'cleared' ? 5 : run.floor, run.style].join('|')], ['EXPIRE', 'dailyinfo:' + b.day, ttl]);
    return res.status(200).json({ score: run.score, ...(await board(b.day, b.id)) });
  } catch (e) { console.error('[daily]', e.message); return res.status(500).json({ error: 'scoreboard unavailable' }); }
}
