import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, saveHistory, bestFor, recentFor, recordResult, makeKind, describeKind, MAX_RESULTS } from '../src/history.js';

const r = (wpm, kind = 'time:30', at = 1) => ({ at, kind, wpm, raw: wpm + 5, accuracy: 95, consistency: 80 });
const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
};

test('no results yet: no best', () => {
  assert.equal(bestFor([], 'time:30'), null);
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

test('bests are kept per kind of test', () => {
  const list = [r(100, 'time:60'), r(80, 'time:30')];
  assert.equal(bestFor(list, 'time:30'), 80);
  assert.equal(bestFor(list, 'time:60'), 100);
  assert.equal(recordResult(list, r(90, 'time:15')).isBest, true);
});

test('recent: newest first, only that length, at most the count', () => {
  const list = [r(10, 'time:30', 1), r(20, 'time:60', 2), r(30, 'time:30', 3), r(40, 'time:30', 4)];
  assert.deepEqual(recentFor(list, 'time:30', 2).map((x) => x.wpm), [40, 30]);
});

test('the list is capped at MAX_RESULTS, dropping the oldest', () => {
  const full = Array.from({ length: MAX_RESULTS }, (_, i) => r(i, 'time:30', i));
  const out = recordResult(full, r(999, 'time:30', 999));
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

test('kinds: time and words tests, punctuation, numbers and the word list each make a different kind', () => {
  assert.equal(makeKind({ mode: 'time', amount: 30 }), 'time:30');
  assert.equal(makeKind({ mode: 'words', amount: 25, punctuation: true, numbers: true, list: 'english-1000' }), 'words:25+p+n@english-1000');
  assert.notEqual(makeKind({ mode: 'time', amount: 30 }), makeKind({ mode: 'time', amount: 30, punctuation: true }));
  assert.notEqual(makeKind({ mode: 'time', amount: 30 }), makeKind({ mode: 'words', amount: 30 }));
});

test('describeKind writes a kind out in words', () => {
  assert.equal(describeKind('time:30'), 'time 30s');
  assert.equal(describeKind('words:25+p+n@english-1000'), 'words 25 \u00b7 punctuation \u00b7 numbers \u00b7 english-1000');
  assert.equal(describeKind('mystery'), 'mystery');
});

test('results saved by the first version (with seconds) become time kinds', () => {
  const old = { at: 1, seconds: 60, wpm: 70, raw: 75, accuracy: 95, consistency: 80 };
  const loaded = loadHistory(memory({ 'thock-history': JSON.stringify([old]) }));
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].kind, 'time:60');
  assert.equal(bestFor(loaded, 'time:60'), 70);
});
