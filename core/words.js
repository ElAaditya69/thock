// Word lists and word generation. Pure: no file access, so it runs in Node and in the browser.

import english200 from './data/english-200.js';

const DEFAULT_LIST = 'english-200';
const LISTS = { 'english-200': english200 };

// Returns a built-in word list by name.
export function loadWordList(name = DEFAULT_LIST) {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`Invalid word list name: "${name}"`);
  }
  const list = LISTS[name];
  if (!list) {
    throw new Error(`Unknown word list: "${name}"`);
  }
  if (!Array.isArray(list) || list.length < 2) {
    throw new Error(`Word list "${name}" must contain at least 2 words`);
  }
  return list;
}

// Small seedable random generator (mulberry32) so tests can be repeated exactly.
export function createRng(seed = Date.now()) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns `count` random words from `list`, never the same word twice in a row.
export function generateWords(list, count, rng = Math.random) {
  if (!Array.isArray(list) || list.length < 2) {
    throw new Error('generateWords needs a list of at least 2 words');
  }
  const words = [];
  let previous = '';
  while (words.length < count) {
    const word = list[Math.floor(rng() * list.length)];
    if (word === previous) continue;
    words.push(word);
    previous = word;
  }
  return words;
}
