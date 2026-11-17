// The results screen shown when time is up. Simple version: the main numbers.
// (Consistency, character breakdown and the wpm graph come in a later step.)

import { layoutCentered, visibleLength } from '../renderer.js';
import { theme, paint, bold } from '../theme.js';

const WIDTH = 34;

function row(label, value, valueColor = theme.text) {
  const left = paint(label, theme.label);
  const right = bold(paint(value, valueColor));
  const gap = Math.max(1, WIDTH - visibleLength(left) - visibleLength(right));
  return left + ' '.repeat(gap) + right;
}

// `result` is TimedSession.result. Returns exactly `rows` lines, ready for Screen.draw().
export function renderResultsScreen(result, { cols, rows }) {
  // Cut (not rounded) to one decimal, so 99.96% never shows as 100.0%.
  const accuracy = (Math.floor(result.accuracy * 10 + 1e-9) / 10).toFixed(1);
  const lines = [
    bold(paint('results', theme.accent)),
    '',
    row('wpm', String(Math.round(result.wpm)), theme.correct),
    row('raw wpm', String(Math.round(result.raw))),
    row('accuracy', `${accuracy}%`),
    row('time', `${Math.round(result.durationMs / 1000)}s`),
    row('correct / wrong keys', `${result.correctKeys} / ${result.incorrectKeys}`),
    '',
    paint('tab restart  ·  esc quit', theme.label),
  ];
  return layoutCentered(lines, { cols, rows });
}
