import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderGraph } from '../src/ui/graph.js';
import { stripAnsi } from '../src/ui/renderer.js';

const plain = (points, opts) => renderGraph(points, opts).map(stripAnsi);
const pts = (rows) => rows.map(([raw, wpm], i) => ({ second: i + 1, raw, wpm }));

test('no points gives no lines', () => {
  assert.deepEqual(renderGraph([]), []);
});

test('height + 3 lines, all with the same visible width (4 + width)', () => {
  const lines = plain(pts([[60, 40], [80, 55], [70, 60], [90, 66]]), { width: 20, height: 6 });
  assert.equal(lines.length, 9);
  assert.ok(lines.every((l) => [...l].length === 24), JSON.stringify(lines.map((l) => [...l].length)));
});

test('the top label is the data maximum rounded up to 10, the bottom is 0', () => {
  const lines = plain(pts([[87, 60], [40, 50]]), { width: 10, height: 6 });
  assert.match(lines[0], /^\s*90 /);
  assert.match(lines[5], /^\s*0 /);
  assert.match(lines[2], /^\s*45 /); // the middle label is half
});

test('a full-height bar fills every row of its column', () => {
  const lines = plain(pts([[0, 100]]), { width: 4, height: 6 });
  for (let r = 0; r < 6; r++) assert.equal(lines[r].slice(4), '████', `row ${r}`);
});

test('a half-height bar fills the lower half only', () => {
  const lines = plain(pts([[0, 50], [0, 100]]), { width: 2, height: 4 });
  // 2 columns, 2 seconds: first column is 50 of 100 = 2 of 4 rows
  assert.equal(lines[0].slice(4), ' █');
  assert.equal(lines[1].slice(4), ' █');
  assert.equal(lines[2].slice(4), '██');
  assert.equal(lines[3].slice(4), '██');
});

test('a raw dot sits at its height, and zero raw draws none', () => {
  const lines = plain(pts([[50, 0], [0, 0]]), { width: 2, height: 6 });
  assert.equal(lines[0].slice(4), '• '); // 50 is the top (rounded max 50)
  assert.ok(lines.slice(1, 6).every((l) => !l.includes('•')));
});

test('all zeros: top label 10, no bars, no dots', () => {
  const lines = plain(pts([[0, 0], [0, 0]]), { width: 6, height: 4 });
  assert.match(lines[0], /^\s*10 /);
  assert.ok(lines.slice(0, 4).every((l) => !/[█▁▂▃▄▅▆▇•]/.test(l)));
});

test('time labels: 0s at the start and the total at the end', () => {
  const rows = Array.from({ length: 30 }, () => [60, 50]);
  const lines = plain(pts(rows), { width: 60, height: 6 });
  const axis = lines[7];
  assert.ok(axis.startsWith('    0s'));
  assert.ok(axis.trimEnd().endsWith('30s'));
  assert.ok(axis.includes('15s'));
});

test('more seconds than columns still fits the width', () => {
  const rows = Array.from({ length: 100 }, (_, i) => [50 + (i % 10), 40]);
  const lines = plain(pts(rows), { width: 20, height: 6 });
  assert.ok(lines.every((l) => [...l].length === 24));
});

test('the last line is a legend', () => {
  const lines = plain(pts([[60, 40]]), { width: 20, height: 6 });
  assert.match(lines.at(-1), /wpm\s+•\s+raw/);
});

test('a raw dot on top of a full bar is shown, and does not leave a hole in the bar', () => {
  const lines = plain(pts([[100, 100]]), { width: 2, height: 4 });
  assert.equal(lines[0].slice(4), '••'); // raw at the top, over a full bar
  assert.equal(lines[1].slice(4), '██');
});
