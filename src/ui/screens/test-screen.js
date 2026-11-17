// The typing screen: turns a TimedSession into lines of text for the Screen to draw.
// A pure function of the session state, so it can be tested without a terminal.

import { layoutCentered, visibleLength } from '../renderer.js';
import { theme, paint, bold, hexToRgb } from '../theme.js';

const MAX_WIDTH = 60;
const MIN_WIDTH = 20;
const VISIBLE_LINES = 3;

// Splits words into lines that fit `width`. Each line is a list of word indexes.
// A word longer than the width gets a line of its own (and is clipped when drawn).
export function wrapWords(words, width) {
  const lines = [];
  let line = [];
  let used = 0;
  words.forEach((word, i) => {
    const needed = line.length === 0 ? word.length : used + 1 + word.length;
    if (line.length > 0 && needed > width) {
      lines.push(line);
      line = [i];
      used = word.length;
    } else {
      line.push(i);
      used = needed;
    }
  });
  if (line.length > 0) lines.push(line);
  return lines;
}

// One cell per character of a word, with the role that decides its color:
//   correct / incorrect / extra / untyped / caret
// A wrong character shows the letter you should have typed, in the error color.
// state is 'done' (moved past), 'current' or 'future'.
function wordCells(target, typed, state) {
  if (state === 'future') {
    return [...target].map((ch) => ({ ch, role: 'untyped' }));
  }
  const cells = [];
  const length = Math.max(target.length, typed.length);
  for (let j = 0; j < length; j++) {
    if (j >= target.length) {
      cells.push({ ch: typed[j], role: 'extra' });
    } else if (j >= typed.length) {
      let role = 'untyped';
      if (state === 'done') role = 'incorrect'; // skipped characters
      else if (j === typed.length) role = 'caret';
      cells.push({ ch: target[j], role });
    } else {
      cells.push({ ch: target[j], role: typed[j] === target[j] ? 'correct' : 'incorrect' });
    }
  }
  return cells;
}

function lineCells(words, indices, input) {
  const cells = [];
  indices.forEach((k, pos) => {
    const target = words[k];
    let state = 'future';
    let typed = '';
    if (k < input.wordIndex) {
      state = 'done';
      typed = input.typedWords[k];
    } else if (k === input.wordIndex) {
      state = 'current';
      typed = input.current;
    }
    cells.push(...wordCells(target, typed, state));
    // When the current word is complete, the caret waits on the space after it.
    const caretHere = state === 'current' && typed.length >= target.length;
    if (caretHere) cells.push({ ch: ' ', role: 'caret' });
    else if (pos < indices.length - 1) cells.push({ ch: ' ', role: 'plain' });
  });
  return cells;
}

const ROLE_COLOR = {
  correct: theme.correct,
  incorrect: theme.incorrect,
  extra: theme.extra,
  untyped: theme.untyped,
};

// The caret is an underline in the accent color under a bright character.
function caret(text) {
  const [r, g, b] = hexToRgb(theme.caret);
  return `\x1b[4m\x1b[58;2;${r};${g};${b}m${paint(text, theme.text)}\x1b[59m\x1b[24m`;
}

function paintRun(text, role) {
  if (role === 'plain') return text;
  if (role === 'caret') return caret(text);
  return paint(text, ROLE_COLOR[role]);
}

// Joins neighbouring cells with the same role into one colored run.
function paintCells(cells) {
  let out = '';
  let i = 0;
  while (i < cells.length) {
    const role = cells[i].role;
    let text = '';
    while (i < cells.length && cells[i].role === role) text += cells[i++].ch;
    out += paintRun(text, role);
  }
  return out;
}

function padTo(text, width) {
  return text + ' '.repeat(Math.max(0, width - visibleLength(text)));
}

function header(session, width) {
  const seconds = Math.ceil(
    (session.state === 'idle' ? session.durationMs : session.remainingMs) / 1000,
  );
  const left = bold(paint(String(seconds), theme.accent));
  let right;
  if (session.state === 'idle') {
    right = paint('start typing to begin', theme.label);
  } else {
    const s = session.stats();
    right =
      bold(paint(String(Math.round(s.wpm)), theme.text)) + paint(' wpm', theme.label) +
      '   ' +
      // floor, so 100% only ever means a perfect run
      bold(paint(`${Math.floor(s.accuracy)}%`, theme.text)) + paint(' acc', theme.label);
  }
  const gap = Math.max(1, width - visibleLength(left) - visibleLength(right));
  return left + ' '.repeat(gap) + right;
}

// Returns exactly `rows` lines (see layoutCentered), ready for Screen.draw().
export function renderTestScreen(session, { cols, rows }) {
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, cols - 8));
  const input = session.input;
  const lines = wrapWords(input.words, width);

  let current = lines.findIndex((line) => line.includes(input.wordIndex));
  if (current < 0) current = lines.length - 1;
  const first = Math.max(0, current - 1); // the current line sits on the second row

  const body = [];
  for (let i = 0; i < VISIBLE_LINES; i++) {
    const indices = lines[first + i];
    if (!indices) {
      body.push(' '.repeat(width));
      continue;
    }
    const cells = lineCells(input.words, indices, input).slice(0, width);
    body.push(padTo(paintCells(cells), width));
  }

  const footer = paint('tab restart  ·  esc quit', theme.label);
  return layoutCentered([header(session, width), '', ...body, '', footer], { cols, rows });
}
