import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderResultsScreen } from '../src/ui/screens/results-screen.js';
import { stripAnsi } from '../src/ui/renderer.js';

const RESULT = {
  mode: 'time', durationMs: 30000, wpm: 71.6, raw: 75.2, accuracy: 96.43, consistency: 83.4,
  correctKeys: 180, incorrectKeys: 7, totalKeys: 187, elapsedMs: 30000,
  chars: { correct: 170, incorrect: 4, extra: 2, missed: 1 },
  perSecond: Array.from({ length: 30 }, (_, i) => ({ second: i + 1, raw: 70 + (i % 5) * 5, wpm: 60 })),
};

const frame = (result, size) => renderResultsScreen(result, size).map(stripAnsi);
const text = (result, size = { cols: 80, rows: 24 }) => frame(result, size).filter((l) => l.trim() !== '');

test('full layout: the four main numbers sit under their labels', () => {
  const lines = text(RESULT);
  assert.equal(lines[0].trim(), 'results');
  assert.match(lines[1], /wpm\s+accuracy\s+raw wpm\s+consistency/);
  assert.match(lines[2], /^\s*72\s+96\.4%\s+75\s+83%/);
});

test('full layout: time, keys and letters', () => {
  const lines = text(RESULT);
  assert.match(lines.at(-3), /time\s+keys right \/ wrong\s+right \/ wrong \/ extra \/ missed/);
  assert.match(lines.at(-2), /30s\s+180 \/ 7\s+170 \/ 4 \/ 2 \/ 1/);
  assert.match(lines.at(-1), /tab restart/);
});

test('full layout: the graph is shown with time labels and a legend', () => {
  const lines = text(RESULT);
  assert.ok(lines.some((l) => /^\s*0s\s+15s\s+30s/.test(l)));
  assert.ok(lines.some((l) => /wpm\s+•\s+raw/.test(l)));
});

test('accuracy is cut, not rounded, to one decimal', () => {
  assert.match(text({ ...RESULT, accuracy: 99.96 })[2], /99\.9%/);
  assert.match(text({ ...RESULT, accuracy: 100 })[2], /100\.0%/);
  assert.match(text({ ...RESULT, accuracy: 57.1 })[2], /57\.1%/);
});

test('returns exactly `rows` lines and is centered', () => {
  const lines = frame(RESULT, { cols: 80, rows: 24 });
  assert.equal(lines.length, 24);
  const left = Math.floor((80 - 64) / 2);
  for (const line of lines.filter((l) => l.trim() !== '')) {
    assert.ok(line.startsWith(' '.repeat(left)), JSON.stringify(line));
  }
});

test('a shorter terminal gets a lower graph, then no graph', () => {
  // counts are non-blank lines (the blank spacer lines are filtered out)
  assert.equal(text(RESULT, { cols: 80, rows: 24 }).length, 15); // graph height 6
  assert.equal(text(RESULT, { cols: 80, rows: 18 }).length, 13); // graph height 4
  const small = text(RESULT, { cols: 80, rows: 12 });
  assert.equal(small.length, 6); // no graph
  assert.ok(!small.some((l) => l.includes('•')));
});

test('a narrow terminal gets the compact list', () => {
  const lines = text(RESULT, { cols: 40, rows: 20 });
  assert.equal(lines[0].trim(), 'results');
  assert.match(lines[1], /wpm\s+72$/);
  assert.match(lines[2], /raw wpm\s+75$/);
  assert.match(lines[3], /accuracy\s+96\.4%$/);
  assert.match(lines[4], /time\s+30s$/);
  assert.match(lines[5], /correct \/ wrong keys\s+180 \/ 7$/);
});

test('a screen that is too small does not throw', () => {
  assert.equal(renderResultsScreen(RESULT, { cols: 10, rows: 3 }).length, 3);
});

test('a result without the extra numbers still draws', () => {
  const bare = { ...RESULT, chars: undefined, perSecond: undefined, consistency: undefined };
  const lines = text(bare);
  assert.match(lines[2], /83%|0%/);
  assert.ok(lines.length >= 6);
});
