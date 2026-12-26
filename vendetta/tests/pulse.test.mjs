// Run: node --test tests/pulse.test.mjs   (from vendetta/)
// The private numbers: only known events count, and only the password opens them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.KV_REST_API_URL = 'http://store'; process.env.KV_REST_API_TOKEN = 't';
const db = {}; globalThis.fetch = async (u, o) => ({ ok: true, json: async () => JSON.parse(o.body).map(([c, k, f, n]) => ({ result: c === 'HINCRBY' ? ((db[k] ||= {})[f] = (db[k][f] || 0) + n) : c === 'HGETALL' ? Object.entries(db[k] || {}).flat().map(String) : c === 'INCR' ? (db[k] = (db[k] || 0) + 1) : 1 })) });
const { default: api } = await import('../api/pulse.js');
const call = async (method, body, key, ip = '1.1.1.1') => { const out = {}; const res = { setHeader() {}, status(s) { out.s = s; return this; }, json(j) { out.j = j; return this; } }; await api({ method, body, headers: { 'x-real-ip': ip, ...(key === undefined ? {} : { 'x-stats-key': encodeURIComponent(key) }) } }, res); return out; };

test('counts go in, and come out only with the password', async () => {
  delete process.env.PULSE_KEY; assert.equal((await call('GET', null, '')).j.setup, true, 'no password set: closed, not open');
  process.env.PULSE_KEY = 'pässword 1';
  for (const e of ['new', 'player', 'player1', 'play_ai', 'play_ai']) assert.equal((await call('POST', { e })).s, 200);
  assert.equal((await call('POST', { e: 'hack' })).s, 400);
  assert.equal((await call('GET')).s, 403); assert.equal((await call('GET', null, 'nope')).s, 403);
  const r = await call('GET', null, 'pässword 1'); assert.equal(r.s, 200); assert.deepEqual(r.j[0], { day: new Date().toISOString().slice(0, 10), new: 1, player: 1, player1: 1, play_ai: 2 }); assert.equal(r.j.at(-1).day >= '2026-12-25', true);
});
test('guessing the password is stopped', async () => {
  let s; for (let i = 0; i < 12; i++) s = (await call('GET', null, 'x' + i, '9.9.9.9')).s; assert.equal(s, 429);
});
test('every event the game sends is one the server knows', () => {
  const api = readFileSync(new URL('../api/pulse.js', import.meta.url), 'utf8'), src = ['js/pulse.js', 'js/fight.js', 'Descent.html'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  for (const m of src.matchAll(/(?:send|pulse)\('([a-z_]+\d?)'\)/g)) assert.ok(api.includes(`'${m[1]}'`), m[1]);
  for (const k of ['first', 'ai', 'story', 'practice', 'descent', 'friend', 'online']) assert.ok(api.includes(`'play_${k}'`), k);
});
