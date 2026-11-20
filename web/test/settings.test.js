import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings } from '../src/settings.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, data };
};

test('nothing saved: both switches are off', () => {
  assert.deepEqual(loadSettings(memory()), { rain: false, streaks: false });
});

test('saved settings come back', () => {
  const s = memory();
  saveSettings(s, { rain: true, streaks: false });
  assert.deepEqual(loadSettings(s), { rain: true, streaks: false });
});

test('garbage in storage falls back to off', () => {
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{nope' })), { rain: false, streaks: false });
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{"rain":"yes"}' })), { rain: false, streaks: false });
});

test('blocked storage never throws', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadSettings(blocked), { rain: false, streaks: false });
  assert.doesNotThrow(() => saveSettings(blocked, { rain: true, streaks: true }));
});
