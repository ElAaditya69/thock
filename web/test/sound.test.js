import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundParams } from '../src/sound.js';

const mid = () => 0.5;

test('every kind has a falling pitch and a sensible length and loudness', () => {
  for (const kind of ['key', 'space', 'error', 'back']) {
    const p = soundParams(kind, mid);
    assert.ok(p.from > p.to, `${kind}: pitch falls`);
    assert.ok(p.length > 0 && p.length < 0.2, `${kind}: short`);
    assert.ok(p.gain > 0 && p.gain <= 0.3, `${kind}: not too loud`);
  }
});

test('an unknown kind sounds like a normal key', () => {
  assert.deepEqual(soundParams('nope', mid), soundParams('key', mid));
});

test('the random wobble stays within 4 percent', () => {
  const low = soundParams('key', () => 0);
  const high = soundParams('key', () => 1);
  const base = soundParams('key', mid);
  assert.ok(low.from >= base.from * 0.96 - 1e-9 && high.from <= base.from * 1.04 + 1e-9);
});

test('the space bar is lower than a normal key; a mistake is a duller tick without a click', () => {
  assert.ok(soundParams('space', mid).from < soundParams('key', mid).from);
  assert.equal(soundParams('error', mid).click, 0);
});
