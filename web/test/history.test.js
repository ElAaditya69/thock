import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, saveHistory, bestFor, recentFor, recordResult, MAX_RESULTS } from '../src/history.js';

const r = (wpm, seconds = 30, at = 1) => ({ at, seconds, wpm, raw: wpm + 5, accuracy: 95, consistency: 80 });
const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
};

test('no results yet: no best', () => {
  assert.equal(bestFor([], 30), null);
});

test('the first result for a length is a best', () => {
  const out = recordResult([], r(80));
  assert.equal(out.isBest, true);
  assert.equal(out.previousBest, null);
  assert.equal(out.list.length, 1);
});

test('a faster result is a new best, a slower one is not', () => {
  const list = [r(80)];
  assert.equal(recordResult(list, r(95)).isBest, true);
  assert.equal(recordResult(list, r(70)).isBest, false);
});

test('a tie at the shown number is not a new best', () => {
  assert.equal(recordResult([r(80.2)], r(80.4)).isBest, false);
});

test('bests are kept per test length', () => {
  const list = [r(100, 60), r(80, 30)];
  assert.equal(bestFor(list, 30), 80);
  assert.equal(bestFor(list, 60), 100);
  assert.equal(recordResult(list, r(90, 15)).isBest, true);
});

test('recent: newest first, only that length, at most the count', () => {
  const list = [r(10, 30, 1), r(20, 60, 2), r(30, 30, 3), r(40, 30, 4)];
  assert.deepEqual(recentFor(list, 30, 2).map((x) => x.wpm), [40, 30]);
});

test('the list is capped at MAX_RESULTS, dropping the oldest', () => {
  const full = Array.from({ length: MAX_RESULTS }, (_, i) => r(i, 30, i));
  const out = recordResult(full, r(999, 30, 999));
  assert.equal(out.list.length, MAX_RESULTS);
  assert.equal(out.list.at(-1).wpm, 999);
  assert.equal(out.list[0].wpm, 1);
});

test('saving and loading round-trips; garbage and bad entries are dropped', () => {
  const s = memory();
  saveHistory(s, [r(50)]);
  assert.deepEqual(loadHistory(s), [r(50)]);
  assert.deepEqual(loadHistory(memory({ 'thock-history': '{nope' })), []);
  assert.deepEqual(loadHistory(memory({ 'thock-history': JSON.stringify([r(1), { wpm: 'fast' }, null]) })), [r(1)]);
});

test('blocked storage never throws', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadHistory(blocked), []);
  assert.doesNotThrow(() => saveHistory(blocked, [r(1)]));
});
