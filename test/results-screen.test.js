import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderResultsScreen } from '../src/ui/screens/results-screen.js';
import { stripAnsi } from '../src/ui/renderer.js';

const RESULT = {
  mode: 'time', durationMs: 30000, wpm: 71.6, raw: 75.2, accuracy: 96.43,
  correctKeys: 180, incorrectKeys: 7, totalKeys: 187, elapsedMs: 30000,
};

const text = (result, size = { cols: 80, rows: 20 }) =>
  renderTestLines(result, size).filter((l) => l.trim() !== '');
const renderTestLines = (result, size) => renderResultsScreen(result, size).map(stripAnsi);

test('shows the main numbers', () => {
  const lines = text(RESULT);
  assert.equal(lines[0].trim(), 'results');
  assert.match(lines[1], /wpm\s+72$/);
  assert.match(lines[2], /raw wpm\s+75$/);
  assert.match(lines[3], /accuracy\s+96\.4%$/);
  assert.match(lines[4], /time\s+30s$/);
  assert.match(lines[5], /correct \/ wrong keys\s+180 \/ 7$/);
  assert.match(lines[6], /tab restart/);
});

test('accuracy is cut, not rounded, to one decimal', () => {
  assert.match(text({ ...RESULT, accuracy: 99.96 })[3], /99\.9%$/);
  assert.match(text({ ...RESULT, accuracy: 100 })[3], /100\.0%$/);
  assert.match(text({ ...RESULT, accuracy: 57.1 })[3], /57\.1%$/);
});

test('returns exactly `rows` lines and is centered', () => {
  const frame = renderTestLines(RESULT, { cols: 80, rows: 20 });
  assert.equal(frame.length, 20);
  const width = 34;
  const left = Math.floor((80 - width) / 2);
  for (const line of frame.filter((l) => l.trim() !== '')) {
    assert.ok(line.startsWith(' '.repeat(left)));
  }
});

test('a screen that is too small does not throw', () => {
  assert.equal(renderResultsScreen(RESULT, { cols: 10, rows: 3 }).length, 3);
});
