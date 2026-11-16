// Drawing helpers for the terminal: escape codes, centering, and a Screen that
// only rewrites the lines that changed (so there is no flicker).
// No colors and no typing logic here. The screen lifecycle (entering and leaving
// the alternate screen, restoring the terminal on exit) lives in terminal.js.

export const codes = {
  altScreenOn: '\x1b[?1049h',
  altScreenOff: '\x1b[?1049l',
  hideCursor: '\x1b[?25l',
  showCursor: '\x1b[?25h',
  clearScreen: '\x1b[2J',
  clearToEol: '\x1b[K',
  home: '\x1b[H',
};

// Move the cursor. Rows and columns start at 1.
export function moveTo(row, col) {
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 1 || col < 1) {
    throw new RangeError(`moveTo needs whole numbers >= 1, got ${row}, ${col}`);
  }
  return `\x1b[${row};${col}H`;
}

// Remove color and cursor escape codes, leaving only the visible text.
export function stripAnsi(text) {
  return text.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
}

// How many columns a string takes on screen. Counts characters, not escape codes.
// Limitation: assumes every character is one column wide (true for letters and
// box-drawing characters, not for emoji or East Asian wide characters).
export function visibleLength(text) {
  return [...stripAnsi(text)].length;
}

// Center a block of lines on a screen of `cols` x `rows`.
// The block is centered as a whole (lines keep their own alignment inside it).
// Returns exactly `rows` strings, one per screen row. Too tall: cropped from the
// bottom. Too wide: left edge at column 1 (no cropping, to keep color codes intact).
export function layoutCentered(lines, { cols, rows }) {
  const height = Math.min(lines.length, rows);
  const width = lines.reduce((max, line) => Math.max(max, visibleLength(line)), 0);
  const top = Math.max(0, Math.floor((rows - height) / 2));
  const left = Math.max(0, Math.floor((cols - width) / 2));
  const pad = ' '.repeat(left);

  const frame = new Array(rows).fill('');
  for (let i = 0; i < height; i++) {
    frame[top + i] = pad + lines[i];
  }
  return frame;
}

// Draws frames (arrays of full-screen lines) and writes only what changed.
export class Screen {
  constructor(stream = process.stdout) {
    this.stream = stream;
    this.previous = [];
  }

  get size() {
    return { cols: this.stream.columns || 80, rows: this.stream.rows || 24 };
  }

  // Returns how many screen rows were rewritten.
  draw(lines) {
    let out = '';
    let changed = 0;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i] !== this.previous[i]) {
        out += moveTo(i + 1, 1) + lines[i] + codes.clearToEol;
        changed++;
      }
    }
    // The new frame is shorter than the old one: blank the leftover rows.
    for (let i = lines.length; i < this.previous.length; i++) {
      out += moveTo(i + 1, 1) + codes.clearToEol;
      changed++;
    }
    if (out) this.stream.write(out);
    this.previous = [...lines];
    return changed;
  }

  // Forget what is on screen, so the next draw rewrites everything (after a resize).
  invalidate() {
    this.previous = [];
  }

  clear() {
    this.stream.write(codes.clearScreen + codes.home);
    this.previous = [];
  }
}
