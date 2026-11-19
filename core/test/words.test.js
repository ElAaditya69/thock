import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadWordList, createRng, generateWords } from '../words.js';

test('default word list has 200 unique lowercase words', () => {
  const list = loadWordList();
  assert.equal(list.length, 200);
  assert.equal(new Set(list).size, 200);
  for (const word of list) assert.match(word, /^[a-z]+$/);
});

test('loadWordList rejects unsafe names', () => {
  assert.throws(() => loadWordList('../secret'), /Invalid word list name/);
});

test('generateWords returns the requested count from the list', () => {
  const list = loadWordList();
  const words = generateWords(list, 50, createRng(1));
  assert.equal(words.length, 50);
  for (const word of words) assert.ok(list.includes(word));
});

test('generateWords never repeats a word back to back', () => {
  const words = generateWords(['a', 'b'], 100, createRng(7));
  for (let i = 1; i < words.length; i++) assert.notEqual(words[i], words[i - 1]);
});

test('same seed gives the same words, different seed differs', () => {
  const list = loadWordList();
  assert.deepEqual(generateWords(list, 30, createRng(42)), generateWords(list, 30, createRng(42)));
  assert.notDeepEqual(generateWords(list, 30, createRng(1)), generateWords(list, 30, createRng(2)));
});

test('generateWords rejects a list that is too small', () => {
  assert.throws(() => generateWords(['only'], 5), /at least 2 words/);
});

test('an unknown word list name is refused', () => {
  assert.throws(() => loadWordList('klingon'), /Unknown word list/);
});
