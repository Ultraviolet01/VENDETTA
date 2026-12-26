// The scoreboard's database may be shared with other projects: every key is ours, and nothing else gets through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { own } from '../api/_store.js';
test('every database key carries our prefix, and other commands are refused', () => {
  assert.deepEqual(own(['HMGET', 'k', 'f']), ['HMGET', 'vendetta:k', 'f']);
  for (const c of ['FLUSHALL', 'FLUSHDB', 'KEYS', 'SCAN', 'MGET', 'EVAL', 'DEL']) assert.throws(() => own([c, 'x']));
  for (const f of ['daily', 'pulse', 'backup']) for (const m of readFileSync(new URL('../api/' + f + '.js', import.meta.url), 'utf8').matchAll(/\['([A-Z]{3,})',/g)) assert.doesNotThrow(() => own([m[1], 'x', 0]), f + ' ' + m[1]);
});
