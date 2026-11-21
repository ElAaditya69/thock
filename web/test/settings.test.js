import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, DEFAULTS } from '../src/settings.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, data };
};

test('nothing saved: the defaults (switches off, 30 seconds)', () => {
  assert.deepEqual(loadSettings(memory()), { rain: false, streaks: false, sound: false, time: 30 });
});

test('saved settings come back', () => {
  const s = memory();
  saveSettings(s, { rain: true, streaks: false, sound: true, time: 60 });
  assert.deepEqual(loadSettings(s), { rain: true, streaks: false, sound: true, time: 60 });
});

test('settings saved by an older version (no sound, no time) still load', () => {
  const s = memory({ 'thock-settings': '{"rain":true,"streaks":true}' });
  assert.deepEqual(loadSettings(s), { rain: true, streaks: true, sound: false, time: 30 });
});

test('garbage in storage falls back to the defaults', () => {
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{nope' })), DEFAULTS);
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{"rain":"yes","time":7}' })), DEFAULTS);
});

test('blocked storage never throws', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadSettings(blocked), DEFAULTS);
  assert.doesNotThrow(() => saveSettings(blocked, { rain: true, streaks: true, sound: true, time: 15 }));
});
