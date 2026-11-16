import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  codes, moveTo, stripAnsi, visibleLength, layoutCentered, Screen,
} from '../src/ui/renderer.js';
import { paint, bold, gradient } from '../src/ui/theme.js';

function fakeStream(columns, rows) {
  return { columns, rows, out: '', write(s) { this.out += s; } };
}

test('moveTo builds a 1-based cursor move', () => {
  assert.equal(moveTo(3, 5), '\x1b[3;5H');
  assert.equal(moveTo(1, 1), '\x1b[1;1H');
});

test('moveTo rejects bad positions', () => {
  for (const [r, c] of [[0, 1], [1, 0], [1.5, 1], ['a', 1], [-1, 2]]) {
    assert.throws(() => moveTo(r, c), RangeError);
  }
});

test('stripAnsi removes color and bold codes', () => {
  assert.equal(stripAnsi(bold(paint('hello', '#ff0000'))), 'hello');
  assert.equal(stripAnsi('a\x1b[2Kb\x1b[?25lc'), 'abc');
});

test('visibleLength ignores escape codes and counts box characters as 1', () => {
  assert.equal(visibleLength(paint('abc', '#ff0000')), 3);
  assert.equal(visibleLength(gradient('╭──╮', '#000000', '#ffffff')), 4);
  assert.equal(visibleLength(''), 0);
});

test('layoutCentered centers the block and returns exactly `rows` lines', () => {
  const frame = layoutCentered(['ab', 'abcd'], { cols: 10, rows: 5 });
  assert.deepEqual(frame, ['', '   ab', '   abcd', '', '']);
});

test('layoutCentered measures width without escape codes', () => {
  const frame = layoutCentered([paint('abcd', '#ff0000')], { cols: 10, rows: 1 });
  assert.equal(stripAnsi(frame[0]), '   abcd');
});

test('layoutCentered crops a block taller than the screen', () => {
  const frame = layoutCentered(['1', '2', '3', '4', '5'], { cols: 10, rows: 3 });
  assert.equal(frame.length, 3);
  assert.deepEqual(frame.map((l) => l.trim()), ['1', '2', '3']);
});

test('layoutCentered puts a too-wide block at the left edge without throwing', () => {
  const frame = layoutCentered(['x'.repeat(20)], { cols: 10, rows: 1 });
  assert.equal(frame[0], 'x'.repeat(20));
});

test('layoutCentered handles no lines', () => {
  assert.deepEqual(layoutCentered([], { cols: 10, rows: 3 }), ['', '', '']);
});

test('Screen.size reads the stream and falls back to 80x24', () => {
  assert.deepEqual(new Screen(fakeStream(120, 40)).size, { cols: 120, rows: 40 });
  assert.deepEqual(new Screen(fakeStream(undefined, undefined)).size, { cols: 80, rows: 24 });
});

test('first draw writes every row in one write', () => {
  const stream = fakeStream(10, 3);
  const screen = new Screen(stream);
  const changed = screen.draw(['a', '', 'c']);
  assert.equal(changed, 3);
  assert.equal(
    stream.out,
    '\x1b[1;1Ha\x1b[K' + '\x1b[2;1H\x1b[K' + '\x1b[3;1Hc\x1b[K',
  );
});

test('drawing the same frame again writes nothing', () => {
  const stream = fakeStream(10, 3);
  const screen = new Screen(stream);
  screen.draw(['a', 'b', 'c']);
  stream.out = '';
  assert.equal(screen.draw(['a', 'b', 'c']), 0);
  assert.equal(stream.out, '');
});

test('only changed rows are rewritten', () => {
  const stream = fakeStream(10, 3);
  const screen = new Screen(stream);
  screen.draw(['a', 'b', 'c']);
  stream.out = '';
  assert.equal(screen.draw(['a', 'X', 'c']), 1);
  assert.equal(stream.out, '\x1b[2;1HX\x1b[K');
});

test('a shorter frame blanks the leftover rows', () => {
  const stream = fakeStream(10, 3);
  const screen = new Screen(stream);
  screen.draw(['a', 'b', 'c']);
  stream.out = '';
  assert.equal(screen.draw(['a']), 2);
  assert.equal(stream.out, '\x1b[2;1H\x1b[K\x1b[3;1H\x1b[K');
});

test('invalidate forces a full redraw', () => {
  const stream = fakeStream(10, 2);
  const screen = new Screen(stream);
  screen.draw(['a', 'b']);
  screen.invalidate();
  stream.out = '';
  assert.equal(screen.draw(['a', 'b']), 2);
});

test('clear wipes the screen and forgets the previous frame', () => {
  const stream = fakeStream(10, 2);
  const screen = new Screen(stream);
  screen.draw(['a', 'b']);
  stream.out = '';
  screen.clear();
  assert.equal(stream.out, codes.clearScreen + codes.home);
  stream.out = '';
  assert.equal(screen.draw(['a', 'b']), 2);
});
