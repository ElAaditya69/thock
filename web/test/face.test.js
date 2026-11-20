import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faceMood, STREAK_FOR, OUCH_MS } from '../src/face.js';

const keys = (flags, gap = 100) => flags.map((correct, i) => ({ t: i * gap, correct }));
const right = (n) => Array(n).fill(true);

test('nothing typed: calm', () => {
  assert.equal(faceMood([], 0), 'calm');
});

test('a short run of correct keys stays calm', () => {
  assert.equal(faceMood(keys(right(STREAK_FOR - 1)), 1000), 'calm');
});

test('a streak of STREAK_FOR correct keys is happy', () => {
  assert.equal(faceMood(keys(right(STREAK_FOR)), 1500), 'happy');
});

test('a fresh mistake is ouch, even in the middle of a streak', () => {
  const events = keys([...right(STREAK_FOR + 5), false]);
  const lastT = events.at(-1).t;
  assert.equal(faceMood(events, lastT + 50), 'ouch');
});

test('ouch fades after OUCH_MS and the streak starts over', () => {
  const events = keys([...right(STREAK_FOR + 5), false]);
  const lastT = events.at(-1).t;
  assert.equal(faceMood(events, lastT + OUCH_MS), 'calm');
});

test('the streak has to be rebuilt after a mistake', () => {
  const events = keys([false, ...right(STREAK_FOR)]);
  assert.equal(faceMood(events, 5000), 'happy');
  assert.equal(faceMood(keys([false, ...right(STREAK_FOR - 1)]), 5000), 'calm');
});
