import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perSecond, consistency, charBreakdown } from '../src/engine/analysis.js';
import { TypingInput } from '../src/engine/input.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not close to ${b}`);

function typed(words, text) {
  const input = new TypingInput(words);
  let t = 0;
  for (const ch of text) input.press(ch, (t += 100));
  return input;
}

test('perSecond: raw is per second, wpm is cumulative and counts only correct keys', () => {
  const events = [
    { t: 0, correct: true },
    { t: 500, correct: false },
    { t: 1200, correct: true },
  ];
  const s = perSecond(events, 3000);
  assert.equal(s.length, 3);
  assert.deepEqual(s.map((x) => x.second), [1, 2, 3]);
  close(s[0].raw, 24);
  close(s[1].raw, 12);
  close(s[2].raw, 0);
  close(s[0].wpm, 12);
  close(s[1].wpm, 12);
  close(s[2].wpm, 8);
});

test('perSecond: a shorter last second is scaled to its real length', () => {
  const s = perSecond([{ t: 1200, correct: true }], 1500);
  assert.equal(s.length, 2);
  close(s[1].raw, 24); // 1 key in 500 ms
  close(s[1].wpm, 8); // 1 correct key over 1500 ms
});

test('perSecond: no events gives zeros, and late or negative times are ignored', () => {
  const empty = perSecond([], 3000);
  assert.equal(empty.length, 3);
  assert.ok(empty.every((x) => x.raw === 0 && x.wpm === 0));
  const odd = perSecond([{ t: 3000, correct: true }, { t: -5, correct: true }], 3000);
  assert.ok(odd.every((x) => x.raw === 0));
});

test('consistency: steady speed is 100, nothing is 0', () => {
  close(consistency([60, 60, 60, 60]), 100);
  assert.equal(consistency([]), 0);
  assert.equal(consistency([0, 0, 0]), 0);
});

test('consistency: a known value and more swing means a lower score', () => {
  // mean 20, spread 10, so cov 0.5: 100 * (1 - tanh(0.5 + 0.125/3 + 0.03125/5))
  close(consistency([10, 30]), 100 * (1 - Math.tanh(0.5 + 0.125 / 3 + 0.03125 / 5)));
  assert.ok(consistency([50, 70]) > consistency([20, 100]));
  assert.ok(consistency([10, 30]) > 0 && consistency([10, 30]) < 100);
});

test('charBreakdown: all correct', () => {
  assert.deepEqual(charBreakdown(typed(['the', 'cat'], 'the ca')), {
    correct: 5, incorrect: 0, extra: 0, missed: 0,
  });
});

test('charBreakdown: wrong and missed letters in a skipped word', () => {
  // "cx " against "cat": c right, x wrong, t missed
  assert.deepEqual(charBreakdown(typed(['the', 'cat', 'sat'], 'the cx ')), {
    correct: 4, incorrect: 1, extra: 0, missed: 1,
  });
});

test('charBreakdown: extra letters past the end of a word', () => {
  assert.deepEqual(charBreakdown(typed(['hi', 'yo'], 'hizz ')), {
    correct: 2, incorrect: 0, extra: 2, missed: 0,
  });
});

test('charBreakdown: the word in progress never has missed letters', () => {
  assert.deepEqual(charBreakdown(typed(['hello'], 'he')), {
    correct: 2, incorrect: 0, extra: 0, missed: 0,
  });
});

test('charBreakdown: nothing typed gives zeros', () => {
  assert.deepEqual(charBreakdown(new TypingInput(['a', 'b'])), {
    correct: 0, incorrect: 0, extra: 0, missed: 0,
  });
});

test('perSecond with samples: wpm follows the correct characters over time, even when they drop', () => {
  const samples = [{ t: 500, correctChars: 5 }, { t: 1500, correctChars: 10 }];
  const s = perSecond([], 3000, samples);
  close(s[0].wpm, 60); // 5 chars in 1 s
  close(s[1].wpm, 60); // 10 chars in 2 s
  close(s[2].wpm, 40); // still 10 chars, over 3 s
  const dropped = perSecond([], 2000, [{ t: 100, correctChars: 8 }, { t: 600, correctChars: 3 }]);
  close(dropped[0].wpm, 36); // the last sample in the second wins: 3 chars in 1 s
});
