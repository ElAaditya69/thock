// Word lists and word generation. Pure: no file access, so it runs in Node and in the browser.

import english200 from './data/english-200.js';
import english1000 from './data/english-1000.js';

const DEFAULT_LIST = 'english-200';
const LISTS = { 'english-200': english200, 'english-1000': english1000 };

// The names of the built-in lists, in the order the page offers them.
export const LIST_NAMES = Object.keys(LISTS);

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

// Optional extras for the words: capital letters and punctuation, and random numbers.
// createDecorator() remembers where a sentence is, so words added later (the test keeps
// topping up the stream) carry on the same sentence. With both options off it changes
// nothing and never touches the random generator, so plain tests stay exactly the same.
export function createDecorator({ punctuation = false, numbers = false } = {}, rng = Math.random) {
  let left = 0; // words left in the current sentence; 0 means the next word starts one
  let first = true;

  const digits = () => {
    const r = rng();
    const length = r < 0.35 ? 1 : r < 0.7 ? 2 : r < 0.9 ? 3 : 4;
    let out = '';
    for (let i = 0; i < length; i++) {
      out += String(Math.floor(rng() * 10));
    }
    return length > 1 && out[0] === '0' ? String(1 + Math.floor(rng() * 9)) + out.slice(1) : out;
  };

  return function decorate(words) {
    return words.map((word) => {
      let w = word;
      if (numbers && rng() < 0.1) w = digits();
      if (!punctuation) return w;

      if (left === 0) {
        left = 4 + Math.floor(rng() * 9); // 4 to 12 words
        first = true;
      }
      if (first) w = w[0].toUpperCase() + w.slice(1);
      first = false;
      left -= 1;

      if (left === 0) {
        const r = rng();
        return w + (r < 0.7 ? '.' : r < 0.85 ? '?' : '!');
      }
      const r = rng();
      if (r < 0.1) return w + ',';
      if (r < 0.13) return `"${w}"`;
      if (r < 0.15) return `(${w})`;
      return w;
    });
  };
}
