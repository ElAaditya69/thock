import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streaks } from '../streaks.js';
import { TypingInput } from '../input.js';

const ev = (...flags) => flags.map((correct, i) => ({ t: i * 100, key: 'x', correct }));

test('no keypresses means no streak', () => {
  assert.deepEqual(streaks([]), { current: 0, best: 0 });
});

test('all correct: current and best are the same', () => {
  assert.deepEqual(streaks(ev(true, true, true, true, true)), { current: 5, best: 5 });
});

test('a mistake resets the current streak but keeps the best', () => {
  assert.deepEqual(streaks(ev(true, true, true, false, true)), { current: 1, best: 3 });
});

test('a mistake as the last key leaves a current streak of 0', () => {
  assert.deepEqual(streaks(ev(true, true, false)), { current: 0, best: 2 });
});

test('a deleted mistake still counts: the streak does not come back', () => {
  const input = new TypingInput(['the']);
  input.press('t', 0);
  input.press('h', 100);
  input.press('x', 200); // wrong
  input.backspace();
  input.press('e', 300);
  assert.deepEqual(streaks(input.events), { current: 1, best: 2 });
});
