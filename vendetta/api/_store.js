// Upstash Redis over its REST API (Vercel: Storage → Upstash for Redis sets these variables). Without
// it the scoreboard and the counters are simply off, and the game plays the same.
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const on = () => !!(url && token);
// The database may be shared with other projects: every key gets this prefix here, so nothing of theirs is ever touched.
const PRE = 'vendetta:', KEY1 = ['EXPIRE', 'GET', 'SET', 'INCR', 'HSET', 'HMGET', 'HGETALL', 'HINCRBY', 'ZADD', 'ZRANGE', 'ZCARD', 'ZREVRANK', 'ZSCORE'];
export function own([c, ...a]) {
  if (!KEY1.includes(c)) throw new Error('command not allowed: ' + c);
  return [c, PRE + a[0], ...a.slice(1)];
}
/** Run several Redis commands in one trip; returns their results in order. */
export async function redis(...cmds) {
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds.map(own)) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
export const body = req => typeof req.body === 'string' ? JSON.parse(req.body || '{}') : Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString() || '{}') : req.body || {};
