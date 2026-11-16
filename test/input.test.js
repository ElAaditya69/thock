import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TypingInput, MAX_EXTRA_CHARS } from '../src/engine/input.js';
import { computeStats } from '../src/engine/stats.js';

// Types each character of `text` at time t (ms).
function type(input, text, t = 0) {
  for (const ch of text) input.press(ch, t);
}

test('typing a word correctly then space logs correct events', () => {
  const input = new TypingInput(['the', 'cat']);
  type(input, 'the ');
  assert.equal(input.events.length, 4);
  assert.ok(input.events.every((e) => e.correct));
  assert.deepEqual(input.typedWords, ['the']);
  assert.equal(input.wordIndex, 1);
  assert.equal(input.current, '');
});

test('a wrong character is logged as incorrect and still typed', () => {
  const input = new TypingInput(['cat']);
  const event = input.press('x', 5);
  assert.deepEqual(event, { t: 5, key: 'x', correct: false });
  assert.equal(input.current, 'x');
});

test('extra characters past the word end are mistakes', () => {
  const input = new TypingInput(['a', 'b']);
  type(input, 'ab');
  assert.equal(input.events[1].correct, false);
  assert.equal(input.current, 'ab');
  const space = input.press(' ', 1);
  assert.equal(space.correct, false);
  assert.deepEqual(input.typedWords, ['ab']);
});

test('extra characters are capped', () => {
  const input = new TypingInput(['a', 'b']);
  type(input, 'x'.repeat(MAX_EXTRA_CHARS + 10));
  assert.equal(input.current.length, 1 + MAX_EXTRA_CHARS);
});

test('space at the start of a word is ignored', () => {
  const input = new TypingInput(['the']);
  assert.equal(input.press(' ', 0), null);
  assert.equal(input.events.length, 0);
});

test('pressing space early skips the rest of the word as a mistake', () => {
  const input = new TypingInput(['hello', 'world']);
  type(input, 'he');
  const space = input.press(' ', 0);
  assert.equal(space.correct, false);
  assert.equal(input.wordIndex, 1);
  assert.deepEqual(input.typedWords, ['he']);
});

test('backspace removes the character but the mistake stays in the log', () => {
  const input = new TypingInput(['cat']);
  input.press('x', 0);
  assert.equal(input.backspace(), true);
  input.press('c', 1);
  assert.equal(input.current, 'c');
  assert.deepEqual(input.events.map((e) => e.correct), [false, true]);
});

test('backspace on an empty first word does nothing', () => {
  const input = new TypingInput(['cat']);
  assert.equal(input.backspace(), false);
});

test('backspace returns to the previous word only if it was wrong', () => {
  const input = new TypingInput(['ab', 'cd']);
  type(input, 'ax ');
  assert.equal(input.wordIndex, 1);
  assert.equal(input.backspace(), true);
  assert.equal(input.wordIndex, 0);
  assert.equal(input.current, 'ax');
});

test('backspace cannot return to a correct previous word', () => {
  const input = new TypingInput(['ab', 'cd']);
  type(input, 'ab ');
  assert.equal(input.backspace(), false);
  assert.equal(input.wordIndex, 1);
});

test('deleteWord clears the current word', () => {
  const input = new TypingInput(['hello']);
  type(input, 'hel');
  assert.equal(input.deleteWord(), true);
  assert.equal(input.current, '');
  assert.equal(input.deleteWord(), false);
});

test('correctChars and typedChars follow the typed text', () => {
  const input = new TypingInput(['the', 'cat', 'sat']);
  type(input, 'the ');
  assert.equal(input.correctChars, 4);
  assert.equal(input.typedChars, 4);
  type(input, 'cx');
  assert.equal(input.correctChars, 4);
  assert.equal(input.typedChars, 6);
  input.backspace();
  input.press('a', 0);
  assert.equal(input.correctChars, 6);
  assert.equal(input.typedChars, 6);
});

test('a wrong word earns no correct characters', () => {
  const input = new TypingInput(['the', 'cat']);
  type(input, 'thx ');
  assert.equal(input.correctChars, 0);
  assert.equal(input.typedChars, 4);
});

test('the test finishes after the last word and then ignores keys', () => {
  const input = new TypingInput(['a']);
  type(input, 'a ');
  assert.equal(input.finished, true);
  assert.equal(input.press('b', 0), null);
});

test('addWords keeps the stream going', () => {
  const input = new TypingInput(['a']);
  type(input, 'a ');
  input.addWords(['b']);
  assert.equal(input.finished, false);
  assert.equal(input.targetWord, 'b');
});

test('non-printable and multi-character keys are ignored', () => {
  const input = new TypingInput(['the']);
  assert.equal(input.press('Enter', 0), null);
  assert.equal(input.press('\u001b', 0), null);
  assert.equal(input.press('ab', 0), null);
  assert.equal(input.events.length, 0);
});

test('press needs a numeric time', () => {
  const input = new TypingInput(['the']);
  assert.throws(() => input.press('t'), TypeError);
});

test('constructor rejects an empty word list', () => {
  assert.throws(() => new TypingInput([]), TypeError);
});

test('feeds stats: 7 correct characters in 12s is 7 wpm', () => {
  const input = new TypingInput(['the', 'cat']);
  type(input, 'the cat', 1000);
  const s = computeStats({
    events: input.events,
    correctChars: input.correctChars,
    typedChars: input.typedChars,
    elapsedMs: 12000,
  });
  assert.ok(Math.abs(s.wpm - 7) < 1e-9);
  assert.equal(s.accuracy, 100);
});
