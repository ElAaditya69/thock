import { test } from 'node:test';
import assert from 'node:assert/strict';
import { niceScale, errorsPerSecond, graphModel } from '../src/graph.js';

test('niceScale gives round steps and a top above the biggest value', () => {
  assert.deepEqual(niceScale(140), { top: 150, ticks: [0, 50, 100, 150] });
  assert.deepEqual(niceScale(37), { top: 40, ticks: [0, 10, 20, 30, 40] });
  assert.deepEqual(niceScale(0), { top: 10, ticks: [0, 10] });
  assert.equal(niceScale(95).top, 100);
});

test('errorsPerSecond counts wrong keys in each second, ignoring right ones', () => {
  const events = [
    { t: 100, correct: false },
    { t: 900, correct: true },
    { t: 1500, correct: false },
    { t: 1999, correct: false },
    { t: 2500, correct: true },
  ];
  assert.deepEqual(errorsPerSecond(events, 3), [1, 2, 0]);
});

test('errorsPerSecond ignores events outside the test', () => {
  assert.deepEqual(errorsPerSecond([{ t: 5000, correct: false }, { t: -5, correct: false }], 2), [0, 0]);
});

const series = [
  { second: 1, wpm: 50, raw: 60 },
  { second: 2, wpm: 100, raw: 120 },
  { second: 3, wpm: 75, raw: 40 },
];

test('graphModel puts the first point on the left edge and the last on the right edge', () => {
  const m = graphModel(series, [0, 0, 0], { width: 640, height: 190 });
  assert.match(m.wpm, /^M40\.0 /);
  assert.match(m.wpm, /L628\.0 [\d.]+$/);
});

test('a higher value is drawn higher up (smaller y)', () => {
  const m = graphModel(series, [0, 0, 0]);
  const ys = m.wpm.split(/[ML]/).filter(Boolean).map((p) => Number(p.split(' ')[1]));
  assert.ok(ys[1] < ys[2] && ys[2] < ys[0]);
});

test('error marks only appear on seconds that had mistakes, on the raw line', () => {
  const m = graphModel(series, [0, 2, 0]);
  assert.equal(m.errors.length, 1);
  assert.equal(m.errors[0].count, 2);
});

test('axis labels: y ticks are the round steps, x ticks are seconds', () => {
  const m = graphModel(series, [0, 0, 0]);
  assert.deepEqual(m.yTicks.map((t) => t.label), ['0', '25', '50', '75', '100', '125']);
  assert.deepEqual(m.xTicks.map((t) => t.label), ['1', '2', '3']);
});

test('a one-second test is drawn in the middle and does not divide by zero', () => {
  const m = graphModel([{ second: 1, wpm: 40, raw: 40 }], [0]);
  assert.ok(!m.wpm.includes('NaN') && !m.raw.includes('NaN'));
});

test('a long test shows at most 8 or 9 second labels', () => {
  const long = Array.from({ length: 120 }, (_, i) => ({ second: i + 1, wpm: 50, raw: 50 }));
  assert.ok(graphModel(long, new Array(120).fill(0)).xTicks.length <= 9);
});
