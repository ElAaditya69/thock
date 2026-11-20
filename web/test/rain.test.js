import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDrops, stepDrops } from '../src/rain.js';

const fixed = (v) => () => v;

test('makeDrops makes the asked number of drops inside the screen', () => {
  const drops = makeDrops(20, 800, 600);
  assert.equal(drops.length, 20);
  for (const d of drops) {
    assert.ok(d.x >= 0 && d.x <= 800);
    assert.ok(d.y >= 0 && d.y <= 600);
  }
});

test('a drop falls by speed times time', () => {
  const [d] = stepDrops([{ x: 10, y: 100, len: 20, speed: 300, alpha: 0.1 }], 0.5, 800, 600);
  assert.equal(d.y, 250);
  assert.equal(d.x, 10);
});

test('a drop past the bottom comes back above the top at a new x', () => {
  const [d] = stepDrops([{ x: 10, y: 640, len: 20, speed: 300, alpha: 0.1 }], 0.1, 800, 600, fixed(0.5));
  assert.equal(d.y, -20);
  assert.equal(d.x, 400);
});

test('stepDrops does not change the drops it was given', () => {
  const before = [{ x: 1, y: 2, len: 10, speed: 100, alpha: 0.1 }];
  stepDrops(before, 1, 800, 600);
  assert.equal(before[0].y, 2);
});
