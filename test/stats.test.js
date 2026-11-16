import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wpm, rawWpm, accuracy, computeStats } from '../src/engine/stats.js';

const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not close to ${expected}`);

test('wpm: 250 correct characters in 60s is 50 wpm', () => {
  close(wpm(250, 60000), 50);
});

test('wpm: 125 correct characters in 30s is 50 wpm', () => {
  close(wpm(125, 30000), 50);
});

test('wpm is 0 when no time has passed or nothing was typed', () => {
  assert.equal(wpm(100, 0), 0);
  assert.equal(wpm(0, 60000), 0);
  assert.equal(wpm(100, -5), 0);
  assert.equal(wpm(100, NaN), 0);
});

test('raw wpm: 300 typed characters in 60s is 60 raw wpm', () => {
  close(rawWpm(300, 60000), 60);
});

test('accuracy is a percentage of correct keypresses', () => {
  close(accuracy(95, 100), 95);
  close(accuracy(1, 3), 100 / 3);
  close(accuracy(0, 10), 0);
});

test('accuracy is 100 when there have been no keypresses', () => {
  assert.equal(accuracy(0, 0), 100);
});

test('computeStats combines everything', () => {
  const events = [];
  for (let i = 0; i < 10; i++) events.push({ t: i * 1000, correct: i < 8 });
  const s = computeStats({ events, correctChars: 8, typedChars: 10, elapsedMs: 12000 });
  close(s.wpm, 8);
  close(s.raw, 10);
  close(s.accuracy, 80);
  assert.equal(s.correctKeys, 8);
  assert.equal(s.incorrectKeys, 2);
  assert.equal(s.totalKeys, 10);
  assert.equal(s.elapsedMs, 12000);
});

test('computeStats with no events is 0 wpm and 100 accuracy', () => {
  const s = computeStats({ events: [], correctChars: 0, typedChars: 0, elapsedMs: 5000 });
  assert.equal(s.wpm, 0);
  assert.equal(s.raw, 0);
  assert.equal(s.accuracy, 100);
});

test('computeStats rejects a non-array events value', () => {
  assert.throws(() => computeStats({ events: null, correctChars: 0, typedChars: 0, elapsedMs: 1 }), TypeError);
});
