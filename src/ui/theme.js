// Colors and tiny helpers for true-color (24-bit) terminal output.
// The palette is sampled from the author's own kitty setup (screenshot, 2026-11-16).
// No drawing logic here: just colors and functions that wrap text in color codes.

export const palette = {
  background: '#202020',
  text: '#f0f0f8',
  dim: '#787880',
  faint: '#505050',
  teal: '#70d8d8',
  cyan: '#68d1e5',
  blue: '#629bf8',
  lavender: '#b090f0',
  mint: '#88e8a0',
  green: '#71d98c',
  yellow: '#edc75b',
  coral: '#e87060',
  red: '#d64737',
  borderStart: '#76d9df',
  borderEnd: '#b198f3',
};

// Which color plays which role in the typing test.
export const theme = {
  name: 'kitty-charcoal',
  background: palette.background,
  text: palette.text,
  untyped: palette.dim,
  correct: palette.mint,
  incorrect: palette.coral,
  extra: palette.red,
  caret: palette.teal,
  accent: palette.teal,
  accent2: palette.lavender,
  warning: palette.yellow,
  label: palette.dim,
  border: [palette.borderStart, palette.borderEnd],
};

const HEX = /^#[0-9a-f]{6}$/i;

export function hexToRgb(hex) {
  if (typeof hex !== 'string' || !HEX.test(hex)) {
    throw new TypeError(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function rgbToHex([r, g, b]) {
  const part = (n) => Math.round(n).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

// Blend two colors. amount 0 = fromHex, 1 = toHex (clamped to 0..1).
export function mix(fromHex, toHex, amount) {
  const k = Math.min(1, Math.max(0, amount));
  const a = hexToRgb(fromHex);
  const b = hexToRgb(toHex);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * k));
}

export const RESET = '\x1b[0m';
export const RESET_FG = '\x1b[39m';
export const RESET_BG = '\x1b[49m';

export function fg(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `\x1b[38;2;${r};${g};${b}m`;
}

export function bg(hex) {
  const [r, g, b] = hexToRgb(hex);
  return `\x1b[48;2;${r};${g};${b}m`;
}

// Text color / background color that only reset what they set, so they can be nested.
export const paint = (text, hex) => fg(hex) + text + RESET_FG;
export const paintBg = (text, hex) => bg(hex) + text + RESET_BG;
export const bold = (text) => `\x1b[1m${text}\x1b[22m`;

// Color a string character by character from one color to another.
export function gradient(text, fromHex, toHex) {
  const chars = [...text];
  if (chars.length === 0) return '';
  if (chars.length === 1) return paint(chars[0], fromHex);
  return chars
    .map((ch, i) => paint(ch, mix(fromHex, toHex, i / (chars.length - 1))))
    .join('');
}
