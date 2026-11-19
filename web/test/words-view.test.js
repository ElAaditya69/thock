import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charStates } from '../src/words-view.js';

const states = (target, typed, finished) => charStates(target, typed, finished).map((c) => c.state);

test('nothing typed: every letter is untyped', () => {
  assert.deepEqual(states('cat', ''), ['untyped', 'untyped', 'untyped']);
});

test('right and wrong letters, the rest untyped', () => {
  assert.deepEqual(states('cats', 'cx'), ['correct', 'incorrect', 'untyped', 'untyped']);
});

test('a wrong letter shows the letter that was expected', () => {
  const out = charStates('cat', 'cx');
  assert.equal(out[1].char, 'a');
});

test('extra letters are shown as typed, after the word', () => {
  const out = charStates('hi', 'hizz');
  assert.deepEqual(out.map((c) => c.state), ['correct', 'correct', 'extra', 'extra']);
  assert.equal(out[2].char, 'z');
});

test('a skipped word shows its missing letters as missed', () => {
  assert.deepEqual(states('cat', 'c', true), ['correct', 'missed', 'missed']);
});

test('a fully typed word has no untyped or missed letters', () => {
  assert.deepEqual(states('cat', 'cat', true), ['correct', 'correct', 'correct']);
});
