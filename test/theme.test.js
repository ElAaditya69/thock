import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  palette, theme, hexToRgb, rgbToHex, mix, fg, bg, paint, paintBg, bold,
  gradient, RESET_FG, RESET_BG,
} from '../src/ui/theme.js';

const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

test('hexToRgb parses colors, any letter case', () => {
  assert.deepEqual(hexToRgb('#ff8000'), [255, 128, 0]);
  assert.deepEqual(hexToRgb('#FF8000'), [255, 128, 0]);
});

test('hexToRgb rejects bad input', () => {
  for (const bad of ['red', '#fff', '#gggggg', '', 12, null]) {
    assert.throws(() => hexToRgb(bad), TypeError);
  }
});

test('rgbToHex pads and round-trips', () => {
  assert.equal(rgbToHex([0, 0, 0]), '#000000');
  assert.equal(rgbToHex([255, 128, 0]), '#ff8000');
  assert.equal(rgbToHex(hexToRgb(palette.teal)), palette.teal);
});

test('mix blends between two colors and clamps', () => {
  assert.equal(mix('#000000', '#ffffff', 0), '#000000');
  assert.equal(mix('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#000000', '#ffffff', -1), '#000000');
  assert.equal(mix('#000000', '#ffffff', 2), '#ffffff');
});

test('fg and bg produce true-color escape codes', () => {
  assert.equal(fg('#ff0000'), '\x1b[38;2;255;0;0m');
  assert.equal(bg('#00ff00'), '\x1b[48;2;0;255;0m');
});

test('paint and paintBg wrap text and reset only what they set', () => {
  assert.equal(paint('hi', '#ff0000'), '\x1b[38;2;255;0;0mhi' + RESET_FG);
  assert.equal(paintBg('hi', '#00ff00'), '\x1b[48;2;0;255;0mhi' + RESET_BG);
  assert.equal(bold('hi'), '\x1b[1mhi\x1b[22m');
});

test('gradient keeps the text, starts and ends on the given colors', () => {
  const out = gradient('abc', '#000000', '#ffffff');
  assert.equal(stripAnsi(out), 'abc');
  assert.ok(out.startsWith(fg('#000000') + 'a'));
  assert.ok(out.includes(fg('#808080') + 'b'));
  assert.ok(out.endsWith(fg('#ffffff') + 'c' + RESET_FG));
});

test('gradient handles empty and one-character text', () => {
  assert.equal(gradient('', '#000000', '#ffffff'), '');
  assert.equal(gradient('x', '#123456', '#ffffff'), paint('x', '#123456'));
});

test('every palette color is a valid hex color', () => {
  for (const [name, hex] of Object.entries(palette)) {
    assert.doesNotThrow(() => hexToRgb(hex), name);
  }
});

test('every theme role is a valid color, and border is a start/end pair', () => {
  for (const [role, value] of Object.entries(theme)) {
    if (role === 'name') continue;
    for (const hex of [].concat(value)) assert.doesNotThrow(() => hexToRgb(hex), role);
  }
  assert.equal(theme.border.length, 2);
});
