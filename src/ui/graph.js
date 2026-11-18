// A small wpm-over-time graph drawn with block characters.
//   bars  = wpm so far (running wpm), in teal
//   dots  = raw wpm in that second, in lavender (drawn over the bar, or in the empty space above it)
// Pure function: returns lines of text with color codes, no screen code.

import { theme, paint, paintBg, mix } from './theme.js';
import { visibleLength } from './renderer.js';

const LABEL = 4; // width of the left column with the numbers
const BLOCKS = [' ', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const BAR = mix(theme.accent, theme.background, 0.35); // teal, a little dimmed
const DOT = theme.accent2;

// Average of the seconds that fall under one column. With fewer seconds than columns
// several columns share one second; with more seconds, a column averages a few.
function columnValue(values, col, width) {
  const n = values.length;
  const from = Math.floor((col * n) / width);
  const to = Math.max(from + 1, Math.ceil(((col + 1) * n) / width));
  let sum = 0;
  for (let i = from; i < to; i++) sum += values[i];
  return sum / (to - from);
}

// Writes `text` into the array of characters `cells`, starting at `start`.
function place(cells, text, start) {
  const from = Math.max(0, Math.min(start, cells.length - text.length));
  [...text].forEach((ch, i) => { cells[from + i] = ch; });
}

// points: [{ second, raw, wpm }] (the result's perSecond). Returns height + 3 lines:
// the plot, a baseline, the time labels and a legend. Every line has the same visible width.
export function renderGraph(points, { width = 60, height = 6 } = {}) {
  if (points.length === 0) return [];
  const raws = points.map((p) => p.raw);
  const wpms = points.map((p) => p.wpm);
  const top = Math.max(10, Math.ceil(Math.max(...raws, ...wpms) / 10) * 10);
  const unitsPerRow = 8;
  const totalUnits = height * unitsPerRow;

  const cols = Array.from({ length: width }, (_, c) => ({
    bar: Math.round((columnValue(wpms, c, width) / top) * totalUnits),
    raw: columnValue(raws, c, width),
  }));

  const midRow = height >= 5 ? Math.floor((height - 1) / 2) : -1;
  const lines = [];
  for (let r = 0; r < height; r++) {
    const rowBottom = (height - 1 - r) * unitsPerRow;
    let plot = '';
    for (const col of cols) {
      const rawRow = col.raw > 0
        ? height - 1 - Math.min(height - 1, Math.floor((col.raw / top) * height))
        : -1;
      const fill = Math.min(unitsPerRow, Math.max(0, col.bar - rowBottom));
      if (rawRow === r && fill === 0) {
        plot += paint('•', DOT);
      } else if (rawRow === r && fill === unitsPerRow) {
        plot += paintBg(paint('•', DOT), BAR); // the dot sits on top of a full bar cell
      } else {
        plot += fill === 0 ? ' ' : paint(BLOCKS[fill], BAR);
      }
    }
    const label = r === 0 ? String(top) : r === height - 1 ? '0' : r === midRow ? String(top / 2) : '';
    lines.push(paint(label.padStart(LABEL - 1) + ' ', theme.label) + plot);
  }

  lines.push(' '.repeat(LABEL) + paint('─'.repeat(width), '#505050'));

  const n = points.length;
  const axis = new Array(width).fill(' ');
  place(axis, '0s', 0);
  if (n >= 10) place(axis, `${Math.round(n / 2)}s`, Math.floor(width / 2) - 1);
  place(axis, `${n}s`, width - `${n}s`.length);
  lines.push(' '.repeat(LABEL) + paint(axis.join(''), theme.label));

  lines.push(
    ' '.repeat(LABEL) +
      paint('▇', BAR) + paint(' wpm   ', theme.label) +
      paint('•', DOT) + paint(' raw', theme.label),
  );

  // Safety: every line must be the same visible width.
  const w = LABEL + width;
  return lines.map((l) => l + ' '.repeat(Math.max(0, w - visibleLength(l))));
}
