import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimedSession } from '../session.js';
import { createRng } from '../words.js';

function makeClock(start = 1000) {
  let t = start;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

function makeSession(opts = {}) {
  const clock = makeClock();
  const session = new TimedSession({
    durationMs: 10000,
    list: ['aaaaa', 'bbbbb'],
    rng: createRng(1),
    now: clock.now,
    ...opts,
  });
  return { clock, session };
}

// Types the current target word and a space.
function typeWord(session) {
  for (const ch of session.input.targetWord + ' ') session.press(ch);
}

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not close to ${b}`);

test('a new session is idle with full time and neutral stats', () => {
  const { session } = makeSession();
  assert.equal(session.state, 'idle');
  assert.equal(session.elapsedMs, 0);
  assert.equal(session.remainingMs, 10000);
  const s = session.stats();
  assert.equal(s.wpm, 0);
  assert.equal(s.accuracy, 100);
});

test('the first accepted key starts the clock, not the creation time', () => {
  const { clock, session } = makeSession();
  clock.advance(5000);
  session.press(session.input.targetWord[0]);
  assert.equal(session.state, 'running');
  assert.equal(session.elapsedMs, 0);
  clock.advance(2000);
  assert.equal(session.elapsedMs, 2000);
  assert.equal(session.remainingMs, 8000);
});

test('an ignored first key does not start the clock', () => {
  const { session } = makeSession();
  assert.equal(session.press(' '), null);
  assert.equal(session.state, 'idle');
});

test('tick finishes the test when time is up and not before', () => {
  const { clock, session } = makeSession();
  session.press(session.input.targetWord[0]);
  clock.advance(9999);
  assert.equal(session.tick(), 'running');
  clock.advance(1);
  assert.equal(session.tick(), 'finished');
  assert.equal(session.elapsedMs, 10000);
  assert.equal(session.remainingMs, 0);
  assert.equal(session.result.mode, 'time');
  assert.equal(session.result.durationMs, 10000);
});

test('keys after time is up are dropped and finish the test', () => {
  const { clock, session } = makeSession();
  session.press(session.input.targetWord[0]);
  clock.advance(10000);
  assert.equal(session.press('x'), null);
  assert.equal(session.state, 'finished');
  assert.equal(session.input.events.length, 1);
});

test('nothing works after the test is finished', () => {
  const { clock, session } = makeSession();
  session.press(session.input.targetWord[0]);
  clock.advance(10000);
  session.tick();
  assert.equal(session.press('a'), null);
  assert.equal(session.backspace(), false);
  assert.equal(session.deleteWord(), false);
});

test('final stats: 10 correct 5-letter words in 12s is 60 wpm', () => {
  const { clock, session } = makeSession({ durationMs: 12000 });
  for (let i = 0; i < 10; i++) {
    typeWord(session);
    clock.advance(500);
  }
  clock.advance(12000);
  session.tick();
  assert.equal(session.state, 'finished');
  close(session.result.wpm, 60);
  close(session.result.raw, 60);
  assert.equal(session.result.accuracy, 100);
  assert.equal(session.result.totalKeys, 60);
});

test('mistakes lower accuracy but are kept after backspace', () => {
  const { session } = makeSession();
  session.press('z');
  session.backspace();
  for (const ch of session.input.targetWord) session.press(ch);
  const s = session.stats();
  assert.equal(s.incorrectKeys, 1);
  assert.equal(s.correctKeys, 5);
  close(s.accuracy, (5 / 6) * 100);
});

test('the word stream never runs out', () => {
  const { session } = makeSession({ durationMs: 1e9 });
  for (let i = 0; i < 200; i++) typeWord(session);
  assert.equal(session.input.finished, false);
  assert.equal(session.input.wordIndex, 200);
});

test('no word repeats back to back across a top-up boundary', () => {
  const { session } = makeSession({ durationMs: 1e9 });
  for (let i = 0; i < 200; i++) typeWord(session);
  const w = session.input.words;
  for (let i = 1; i < w.length; i++) assert.notEqual(w[i], w[i - 1]);
});

test('the same seed gives the same starting words', () => {
  const a = makeSession().session.input.words;
  const b = makeSession().session.input.words;
  assert.deepEqual(a, b);
});

test('the default word list works', () => {
  const session = new TimedSession({ rng: createRng(3) });
  assert.equal(session.input.words.length, 50);
  assert.equal(session.durationMs, 30000);
});

test('rejects a bad duration', () => {
  for (const bad of [0, -1, NaN, 'x']) {
    assert.throws(() => new TimedSession({ durationMs: bad, list: ['a', 'b'] }), TypeError);
  }
});

test('the final result also carries per-second numbers, consistency and a character breakdown', () => {
  const { clock, session } = makeSession();
  typeWord(session);
  typeWord(session);
  clock.advance(10000);
  session.tick();
  const r = session.result;
  assert.equal(r.perSecond.length, 10);
  assert.equal(r.perSecond[0].second, 1);
  assert.equal(typeof r.consistency, 'number');
  assert.deepEqual(r.chars, { correct: 10, incorrect: 0, extra: 0, missed: 0 });
});

test('the last point of the graph numbers equals the final wpm, even with a wrong word', () => {
  const { clock, session } = makeSession();
  typeWord(session);
  for (const ch of 'bbbxb ') session.press(ch); // a wrong word earns nothing
  typeWord(session);
  clock.advance(10000);
  session.tick();
  const last = session.result.perSecond.at(-1);
  assert.ok(Math.abs(last.wpm - session.result.wpm) < 1e-9, `${last.wpm} vs ${session.result.wpm}`);
});

// Types `n` correct keys (letters, then a space at the end of each word), 100 ms apart.
function typeKeys({ session, clock }, n) {
  for (let i = 0; i < n; i++) {
    const word = session.input.targetWord;
    const at = session.input.current.length;
    session.press(at < word.length ? word[at] : ' ');
    clock.advance(100);
  }
}

test('liveStats: no consistency before two whole seconds, and the streak counts correct keys', () => {
  const t = makeSession();
  typeKeys(t, 5);
  const live = t.session.liveStats();
  assert.equal(live.consistency, null);
  assert.equal(live.streak.current, 5);
});

test('liveStats: steady typing for three seconds is 100% consistent', () => {
  const t = makeSession();
  typeKeys(t, 30);
  const live = t.session.liveStats();
  assert.ok(Math.abs(live.consistency - 100) < 1e-9, `consistency ${live.consistency}`);
  assert.equal(live.streak.current, 30);
});

test('the final result carries the best streak', () => {
  const { clock, session } = makeSession();
  typeWord(session); // 6 correct keys
  session.press('#'); // a mistake
  typeWord(session);
  clock.advance(10000);
  session.tick();
  assert.equal(session.result.streak.best, 6);
});

test('liveStats: wpm and raw read 0 for the first second, then show real numbers', () => {
  const early = makeSession();
  typeKeys(early, 5); // 500 ms
  assert.equal(early.session.liveStats().wpm, 0);
  assert.equal(early.session.liveStats().raw, 0);

  const later = makeSession();
  typeKeys(later, 15); // 1500 ms
  assert.ok(later.session.liveStats().wpm > 0);
  assert.ok(later.session.liveStats().raw > 0);
});
