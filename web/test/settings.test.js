import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, DEFAULTS, AMOUNTS } from '../src/settings.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
};

test('nothing saved: the defaults (switches off, time mode, 30 seconds, 200 words list)', () => {
  assert.deepEqual(loadSettings(memory()), {
    ambience: 'off', streaks: false, sound: false,
    mode: 'time', time: 30, words: 25, punctuation: false, numbers: false, list: 'english-200',
    face: true, stats: true, size: 'm', caret: 'underline', theme: 'espresso',
  });
});

test('saved settings come back', () => {
  const s = memory();
  const mine = {
    ambience: 'snow', streaks: false, sound: true,
    mode: 'words', time: 60, words: 50, punctuation: true, numbers: true, list: 'english-1000',
    face: false, stats: false, size: 'l', caret: 'block', theme: 'paper',
  };
  saveSettings(s, mine);
  assert.deepEqual(loadSettings(s), mine);
});

test('settings saved by an older version still load, new options at their defaults', () => {
  const s = memory({ 'thock-settings': '{"rain":true,"streaks":true,"sound":true,"time":60}' });
  assert.deepEqual(loadSettings(s), { ...DEFAULTS, ambience: 'rain', streaks: true, sound: true, time: 60 });
});

test('garbage in storage falls back to the defaults', () => {
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{nope' })), DEFAULTS);
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{"rain":"yes","time":7}' })), DEFAULTS);
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{"mode":"zen","words":7,"list":"klingon"}' })), DEFAULTS);
});

test('face, live numbers, size and caret: defaults, and bad values fall back', () => {
  const s = memory({ 'thock-settings': '{"face":false,"size":"huge","caret":"spark"}' });
  assert.deepEqual(loadSettings(s), { ...DEFAULTS, face: false });
  assert.equal(loadSettings(memory({ 'thock-settings': '{"stats":false}' })).stats, false);
});

test('ambience and theme: bad values fall back, an explicit ambience beats the old rain switch', () => {
  assert.deepEqual(loadSettings(memory({ 'thock-settings': '{"ambience":"fog","theme":"neon"}' })), DEFAULTS);
  assert.equal(loadSettings(memory({ 'thock-settings': '{"ambience":"stars","rain":true}' })).ambience, 'stars');
  assert.equal(loadSettings(memory({ 'thock-settings': '{"ambience":"embers"}' })).ambience, 'embers');
});

test('every offered amount is accepted', () => {
  for (const time of AMOUNTS.time) assert.equal(loadSettings(memory({ 'thock-settings': JSON.stringify({ time }) })).time, time);
  for (const words of AMOUNTS.words) assert.equal(loadSettings(memory({ 'thock-settings': JSON.stringify({ words }) })).words, words);
});

test('blocked storage never throws', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadSettings(blocked), DEFAULTS);
  assert.doesNotThrow(() => saveSettings(blocked, DEFAULTS));
});
