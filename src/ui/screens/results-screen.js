// The results screen shown when time is up: the main numbers, the wpm graph,
// and a breakdown of keys and letters. Small terminals get a shorter layout:
// a lower graph, no graph, or (when very narrow) a compact list.

import { layoutCentered, visibleLength } from '../renderer.js';
import { theme, paint, bold } from '../theme.js';
import { renderGraph } from '../graph.js';

const WIDTH = 64; // full layout: 4 columns of labels + a 60 column graph
const GRAPH_WIDTH = 60;
const COMPACT_WIDTH = 34;
const FOOTER = 'tab restart  ·  esc quit';

const pad = (text, width) => text + ' '.repeat(Math.max(0, width - visibleLength(text)));
const strip = (cells) => cells.map(([text, width]) => pad(text, width)).join('');
const label = (text) => paint(text, theme.label);
const value = (text, color = theme.text) => bold(paint(text, color));
const slash = paint(' / ', theme.label);
const join = (parts) => parts.join(slash);

// Cut (not rounded) to one decimal, so 99.96% never shows as 100.0%.
const cutOneDecimal = (n) => (Math.floor(n * 10 + 1e-9) / 10).toFixed(1);

function fullLines(result, graphHeight) {
  const chars = result.chars ?? { correct: 0, incorrect: 0, extra: 0, missed: 0 };
  const lines = [
    bold(paint('results', theme.accent)),
    '',
    strip([
      [label('wpm'), 16], [label('accuracy'), 16], [label('raw wpm'), 16], [label('consistency'), 16],
    ]),
    strip([
      [value(String(Math.round(result.wpm)), theme.correct), 16],
      [value(`${cutOneDecimal(result.accuracy)}%`), 16],
      [value(String(Math.round(result.raw))), 16],
      [value(`${Math.round(result.consistency ?? 0)}%`), 16],
    ]),
    '',
  ];

  if (graphHeight > 0) {
    const graph = renderGraph(result.perSecond ?? [], { width: GRAPH_WIDTH, height: graphHeight });
    if (graph.length > 0) lines.push(...graph, '');
  }

  lines.push(
    strip([
      [label('time'), 10],
      [label('keys ') + join([paint('right', theme.correct), paint('wrong', theme.incorrect)]), 24],
      [
        join([
          paint('right', theme.correct),
          paint('wrong', theme.incorrect),
          paint('extra', theme.extra),
          paint('missed', theme.warning),
        ]),
        30,
      ],
    ]),
    strip([
      [value(`${Math.round(result.durationMs / 1000)}s`), 10],
      [join([value(String(result.correctKeys), theme.correct), value(String(result.incorrectKeys), theme.incorrect)]), 24],
      [
        join([
          value(String(chars.correct), theme.correct),
          value(String(chars.incorrect), theme.incorrect),
          value(String(chars.extra), theme.extra),
          value(String(chars.missed), theme.warning),
        ]),
        30,
      ],
    ]),
    '',
    paint(FOOTER, theme.label),
  );
  return lines;
}

// A short list for terminals that are too small for the full layout.
function compactLines(result) {
  const row = (name, text, color = theme.text) => {
    const left = label(name);
    const right = value(text, color);
    return left + ' '.repeat(Math.max(1, COMPACT_WIDTH - visibleLength(left) - visibleLength(right))) + right;
  };
  return [
    bold(paint('results', theme.accent)),
    '',
    row('wpm', String(Math.round(result.wpm)), theme.correct),
    row('raw wpm', String(Math.round(result.raw))),
    row('accuracy', `${cutOneDecimal(result.accuracy)}%`),
    row('time', `${Math.round(result.durationMs / 1000)}s`),
    row('correct / wrong keys', `${result.correctKeys} / ${result.incorrectKeys}`),
    '',
    paint(FOOTER, theme.label),
  ];
}

// `result` is TimedSession.result. Returns exactly `rows` lines, ready for Screen.draw().
export function renderResultsScreen(result, { cols, rows }) {
  if (cols < WIDTH || rows < 9) return layoutCentered(compactLines(result), { cols, rows });
  const graphHeight = rows >= 19 ? 6 : rows >= 17 ? 4 : 0;
  return layoutCentered(fullLines(result, graphHeight), { cols, rows });
}
