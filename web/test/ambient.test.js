import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, countFor, makeParticles, stepParticles, alphaOf } from '../src/ambient.js';

const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };

test('five kinds, off first', () => {
  assert.deepEqual(KINDS, ['off', 'rain', 'snow', 'embers', 'stars']);
});

test('the count follows the screen width, and off has none', () => {
  assert.equal(countFor('off', 1400), 0);
  assert.equal(countFor('rain', 1400), 100);
  assert.equal(countFor('snow', 900), 100);
  assert.equal(countFor('stars', 1200), 100);
  assert.equal(countFor('embers', 600), 20);
  assert.equal(countFor('snow', 1), 1);
});

test('particles start inside the screen with sensible sizes', () => {
  for (const kind of ['rain', 'snow', 'embers', 'stars']) {
    const list = makeParticles(kind, 50, 800, 600);
    assert.equal(list.length, 50);
    for (const p of list) {
      assert.ok(p.x >= 0 && p.x <= 800 && p.y >= 0 && p.y <= 600, kind);
      assert.ok(p.alpha > 0 && p.alpha < 1, kind);
    }
  }
});

test('snow falls and sways; below the bottom it comes back above the top', () => {
  const flake = { x: 100, y: 10, r: 2, vy: 50, sway: 20, rate: 1, alpha: 0.4, phase: 0 };
  const [moved] = stepParticles('snow', [flake], 1, 800, 600);
  assert.equal(moved.y, 60);
  assert.ok(moved.x > 100, 'swayed right (sin 1 > 0)');
  const [wrapped] = stepParticles('snow', [{ ...flake, y: 650 }], 0.1, 800, 600, seq(0.5));
  assert.equal(wrapped.y, -2);
  assert.equal(wrapped.x, 400);
});

test('embers rise; above the top they come back below the bottom', () => {
  const ember = { x: 100, y: 300, r: 1.5, vy: 40, sway: 10, rate: 1, alpha: 0.4, phase: 0 };
  const [moved] = stepParticles('embers', [ember], 1, 800, 600);
  assert.equal(moved.y, 260);
  const [wrapped] = stepParticles('embers', [{ ...ember, y: -5 }], 0.1, 800, 600, seq(0.25));
  assert.equal(wrapped.y, 601.5);
  assert.equal(wrapped.x, 200);
});

test('stars stay where they are and twinkle', () => {
  const star = { x: 50, y: 60, r: 1, vy: 0, sway: 0, rate: 2, alpha: 0.5, phase: 0 };
  const [moved] = stepParticles('stars', [star], 0.5, 800, 600);
  assert.equal(moved.x, 50);
  assert.equal(moved.y, 60);
  assert.equal(moved.phase, 1);
  const bright = alphaOf('stars', { ...star, phase: Math.PI / 2 });
  const dim = alphaOf('stars', { ...star, phase: (3 * Math.PI) / 2 });
  assert.ok(Math.abs(bright - 0.5) < 1e-9);
  assert.ok(Math.abs(dim - 0.05) < 1e-9);
  assert.equal(alphaOf('snow', star), 0.5);
});

test('rain still works through the same functions', () => {
  const drops = makeParticles('rain', 5, 800, 600);
  const next = stepParticles('rain', drops, 0.05, 800, 600);
  assert.equal(next.length, 5);
});
