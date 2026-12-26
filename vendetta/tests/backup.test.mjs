// Run: node --test tests/backup.test.mjs   (from vendetta/)
// Backup codes: what is kept, who can read it, and that a copy cannot carry anything but progress.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, newCode, tidy, show } from '../js/savefile.js';
process.env.KV_REST_API_URL = 'http://store'; process.env.KV_REST_API_TOKEN = 't';
const db = {}; globalThis.fetch = async (u, o) => ({ ok: true, json: async () => JSON.parse(o.body).map(([c, k, v]) => ({ result: c === 'GET' ? db[k] ?? null : c === 'SET' ? (db[k] = v, 'OK') : c === 'INCR' ? (db[k] = (db[k] || 0) + 1) : 1 })) });
const { default: api } = await import('../api/backup.js');
const call = async (b, ip = '1.1.1.1', method = 'POST') => { let out = {}; const res = { setHeader() {}, status(s) { out.s = s; return this; }, json(j) { out = { ...out, ...j }; return this; } }; await api({ method, body: b, headers: { 'x-real-ip': ip } }, res); return out; };
const me = (xp, o = {}) => ({ 'vd.profile': { xp, wins: 3, losses: 1, streak: 2, best: 4, days: 5, lastDay: '2026-12-26', trail: 1, rivals: { HAVOC: { w: 2, l: 1 } }, flags: { trained: 1, 'daily:2026-12-26': 1 }, un: { VIPERo1: 3 }, look: { VIPER: { o: 1, s: 0 } }, goals: { day: '2026-12-26', n: { win2: 1 }, paid: {} }, ...o }, 'vd.grudge': { 'ai:HAVOC': { w: 1, l: 0, d: 0, streak: -3 } }, 'vd.storyCleared': 1 });

test('codes: 12 safe characters, never twice, forgiving when typed', () => {
  const s = new Set(Array.from({ length: 2000 }, newCode)); assert.equal(s.size, 2000);
  for (const c of [...s].slice(0, 50)) { assert.match(c, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/); assert.equal(show(tidy(c)), c); }
  assert.equal(tidy(' k7qp 3mxa-92td '), 'K7QP3MXA92TD'); assert.equal(tidy('OIL0-0000-0000'), '011000000000'); assert.equal(tidy('123456'), ''); assert.equal(tidy('K7QP-3MXA-92T!'), ''); assert.equal(tidy(null), '');
});
test('what is saved comes back the same', async () => {
  const code = newCode(); assert.equal((await call({ code, data: me(500) })).saved, true);
  const r = await call({ code: code.toLowerCase() }); assert.equal(r.s, 200); assert.deepEqual(r.data, clean(me(500))); assert.deepEqual(r.data['vd.profile'], me(500)['vd.profile']); assert.equal(r.data['vd.grudge']['ai:HAVOC'].streak, -3);
  assert.ok(!JSON.stringify(db).includes(tidy(code)), 'the code itself is never stored'); assert.ok(Object.keys(db).every(k => k.startsWith('vendetta:backup')));
});
test('an older browser never overwrites newer progress: it gets it instead', async () => {
  const code = newCode(); await call({ code, data: me(900) }); const r = await call({ code, data: me(300) }); assert.ok(r.newer); assert.equal(r.data['vd.profile'].xp, 900);
  assert.equal((await call({ code })).data['vd.profile'].xp, 900); assert.ok((await call({ code, data: me(901) })).saved);
});
test('nothing but progress gets through', () => {
  const bad = '<img src=x onerror=alert(1)>', c = clean({ ...me(5, { wins: bad, lastDay: bad, rivals: { [bad]: { w: 1 }, SIREN: bad }, look: { VIPER: { o: bad } }, extra: bad, goals: { day: bad, n: { [bad]: 1 } } }), 'vd.peer': { host: 'evil' }, 'vd.grudge': { [bad]: {}, 'ai:HAVOC': { w: bad } }, 'vd.id': { id: bad }, 'vd.best': { day: bad, daily: bad } });
  assert.ok(!JSON.stringify(c).includes('<')); assert.ok(!c['vd.peer'] && !c['vd.id']); assert.equal(c['vd.profile'].wins, 0); assert.equal(clean(me(-50))['vd.profile'].xp, 0);
  for (const x of [null, 5, [], {}, { 'vd.profile': 'x' }]) assert.throws(() => clean(x));
});
test('bad requests are refused, and guessing is stopped', async () => {
  assert.equal((await call({ code: '1234' })).s, 400); assert.equal((await call({ code: newCode(), data: { a: 1 } })).s, 400); assert.equal((await call('{', '3.3.3.3')).s, 400); assert.equal((await call({}, '1.1.1.1', 'GET')).s, 405);
  const s = []; for (let i = 0; i < 14; i++) s.push((await call({ code: newCode() }, '2.2.2.2')).s); assert.equal(s[0], 404); assert.equal(s[13], 429);
  assert.equal((await call({ code: newCode() }, '4.4.4.4')).s, 404, 'other players are not held up');
});
