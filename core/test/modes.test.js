import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimedSession } from '../session.js';
import { createRng, createDecorator, generateWords, loadWordList, LIST_NAMES } from '../words.js';

function makeClock(start = 1000) {
  let t = start;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

function makeSession(opts = {}) {
  const clock = makeClock();
  const session = new TimedSession({ list: ['aaaaa', 'bbbbb'], rng: createRng(1), now: clock.now, ...opts });
  return { clock, session };
}

// ---------- the 1000-word list ----------

test('the 1000-word list has 1000 unique lowercase words of 3 or more letters', () => {
  assert.ok(LIST_NAMES.includes('english-1000'));
  const list = loadWordList('english-1000');
  assert.equal(list.length, 1000);
  assert.equal(new Set(list).size, 1000);
  for (const word of list) assert.match(word, /^[a-z]{3,}$/);
});

// ---------- punctuation and numbers ----------

const make = (options, seed = 3) => {
  const rng = createRng(seed);
  return createDecorator(options, rng)(generateWords(loadWordList(), 200, rng));
};

test('with both options off the words come back untouched', () => {
  const words = ['one', 'two', 'three'];
  assert.deepEqual(createDecorator({}, createRng(1))(words), words);
});

test('options off do not use up any random numbers', () => {
  const a = createRng(5);
  const b = createRng(5);
  createDecorator({}, a)(['x', 'y', 'z']);
  assert.equal(a(), b());
});

test('punctuation: sentences start with a capital letter and end with . ? or !', () => {
  const out = make({ punctuation: true });
  assert.match(out[0], /^[A-Z]/);
  const ends = out.filter((w) => /[.?!]$/.test(w));
  assert.ok(ends.length >= 10, 'sentences end now and then');
  out.forEach((w, i) => {
    if (/[.?!]$/.test(out[i - 1] ?? '')) assert.match(w, /^[A-Z"(]/, `"${w}" starts a sentence`);
  });
});

test('punctuation: sentences are 4 to 12 words long', () => {
  const out = make({ punctuation: true }, 11);
  let length = 0;
  for (const w of out) {
    length += 1;
    if (/[.?!]$/.test(w)) {
      assert.ok(length >= 4 && length <= 12, `sentence of ${length} words`);
      length = 0;
    }
  }
});

test('punctuation: other words only get a comma, quotes or brackets', () => {
  for (const w of make({ punctuation: true })) assert.match(w, /^[("]?[A-Za-z]+["),.?!]*$/);
});

test('numbers: about one word in ten is a number of 1 to 4 digits, never starting with 0', () => {
  const out = make({ numbers: true });
  const nums = out.filter((w) => /^\d+$/.test(w));
  assert.ok(nums.length >= 8 && nums.length <= 40, `${nums.length} numbers in 200 words`);
  for (const n of nums) {
    assert.ok(n.length >= 1 && n.length <= 4);
    if (n.length > 1) assert.notEqual(n[0], '0');
  }
});

test('the same seed gives the same words', () => {
  assert.deepEqual(make({ punctuation: true, numbers: true }, 9), make({ punctuation: true, numbers: true }, 9));
});

test('a sentence carries on across batches of words', () => {
  const rng = createRng(2);
  const decorate = createDecorator({ punctuation: true }, rng);
  const out = [...decorate(['aaa', 'bbb']), ...decorate(['ccc', 'ddd', 'eee'])];
  assert.match(out[0], /^A/);
  assert.match(out[2], /^[a-z"(]/, 'the second batch does not start a new sentence');
});

test('a time test can use punctuation and numbers', () => {
  const { session } = makeSession({ durationMs: 10000, punctuation: true, numbers: true, list: loadWordList() });
  assert.match(session.input.words[0], /^[A-Z0-9"(]/);
  assert.ok(session.input.words.some((w) => /[.?!]$/.test(w)));
});

// ---------- words mode ----------

test('a words test has exactly that many words, no time limit and no top-up', () => {
  const { session } = makeSession({ wordCount: 10 });
  assert.equal(session.mode, 'words');
  assert.equal(session.input.words.length, 10);
  assert.equal(session.remainingMs, null);
  for (let i = 0; i < 9; i++) {
    for (const ch of session.input.targetWord + ' ') session.press(ch);
  }
  assert.equal(session.input.words.length, 10);
  assert.equal(session.state, 'running');
});

test('the clock counts up and does not stop the test, however slow you are', () => {
  const { clock, session } = makeSession({ wordCount: 5 });
  session.press('a');
  clock.advance(10 * 60 * 1000);
  assert.equal(session.tick(), 'running');
  assert.equal(session.elapsedMs, 10 * 60 * 1000);
});

test('typing the last word exactly finishes the test, with no space needed', () => {
  const { clock, session } = makeSession({ wordCount: 3 });
  const start = clock.now();
  for (let i = 0; i < 2; i++) {
    for (const ch of session.input.targetWord + ' ') { session.press(ch); clock.advance(100); }
  }
  assert.equal(session.state, 'running');
  for (const ch of session.input.targetWord) { session.press(ch); clock.advance(100); }
  assert.equal(session.state, 'finished');
  assert.equal(session.result.mode, 'words');
  assert.equal(session.result.wordCount, 3);
  assert.equal(session.result.durationMs, session.elapsedMs);
  assert.ok(session.result.durationMs > 0 && session.result.durationMs <= clock.now() - start);
});

test('moving past the last word with the space bar also finishes it, even if it was wrong', () => {
  const { session } = makeSession({ wordCount: 2 });
  for (const ch of session.input.targetWord + ' ') session.press(ch);
  session.press('x');
  assert.equal(session.state, 'running');
  session.press(' ');
  assert.equal(session.state, 'finished');
  assert.equal(session.result.wpm > 0, true);
});

test('keys after the end are ignored', () => {
  const { session } = makeSession({ wordCount: 1 });
  for (const ch of session.input.targetWord) session.press(ch);
  assert.equal(session.state, 'finished');
  assert.equal(session.press('a'), null);
});

test('a words result has the usual numbers, scaled to the real time taken', () => {
  const { clock, session } = makeSession({ wordCount: 4 });
  for (let i = 0; i < 3; i++) {
    for (const ch of session.input.targetWord + ' ') { session.press(ch); clock.advance(200); }
  }
  for (const ch of session.input.targetWord) { session.press(ch); clock.advance(200); }
  const r = session.result;
  assert.equal(session.state, 'finished');
  assert.ok(r.wpm > 0 && r.raw >= r.wpm);
  assert.equal(r.accuracy, 100);
  assert.ok(r.perSecond.length >= 1);
  assert.ok(Number.isFinite(r.consistency));
});

test('words mode rejects a bad word count', () => {
  assert.throws(() => new TimedSession({ wordCount: 0 }), TypeError);
  assert.throws(() => new TimedSession({ wordCount: 2.5 }), TypeError);
});

test('a time test is unchanged: result has mode time and the full duration', () => {
  const { clock, session } = makeSession({ durationMs: 5000 });
  session.press('a');
  clock.advance(6000);
  session.tick();
  assert.equal(session.result.mode, 'time');
  assert.equal(session.result.durationMs, 5000);
  assert.equal(session.remainingMs, 0);
});
