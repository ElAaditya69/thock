import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../engine.js';

test('the engine door exports everything the apps need', () => {
  for (const name of [
    'loadWordList', 'createRng', 'generateWords', 'TypingInput', 'wpm', 'rawWpm', 'accuracy',
    'computeStats', 'perSecond', 'consistency', 'charBreakdown', 'streaks', 'TimedSession',
  ]) {
    assert.equal(typeof engine[name], 'function', name);
  }
  assert.equal(engine.MAX_EXTRA_CHARS, 20);
});

test('a whole test through the door: type, finish, read the result', () => {
  let now = 0;
  const session = new engine.TimedSession({
    durationMs: 5000,
    list: ['aaa', 'bbb'],
    rng: engine.createRng(3),
    now: () => now,
  });
  for (let i = 0; i < 6; i++) {
    for (const ch of session.input.targetWord + ' ') {
      session.press(ch);
      now += 100;
    }
  }
  now = 5000;
  session.tick();
  assert.equal(session.state, 'finished');
  const r = session.result;
  assert.equal(r.perSecond.length, 5);
  assert.equal(r.accuracy, 100);
  assert.equal(r.streak.best, 24);
  assert.deepEqual(r.chars, { correct: 18, incorrect: 0, extra: 0, missed: 0 });
});
