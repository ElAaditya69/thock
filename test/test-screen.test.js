import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimedSession } from '../src/engine/session.js';
import { TypingInput } from '../src/engine/input.js';
import { createRng } from '../src/engine/words.js';
import { wrapWords, renderTestScreen } from '../src/ui/screens/test-screen.js';
import { stripAnsi, visibleLength } from '../src/ui/renderer.js';
import { theme, paint } from '../src/ui/theme.js';

const FILLER = ['aaa', 'bbb', 'ccc', 'ddd', 'eee', 'fff', 'ggg', 'hhh', 'iii', 'jjj', 'kkk', 'lll'];

function makeSession(words = FILLER, durationMs = 30000) {
  let t = 1000;
  const clock = { now: () => t, advance: (ms) => { t += ms; } };
  const session = new TimedSession({
    durationMs, list: ['a', 'b'], rng: createRng(1), now: clock.now,
  });
  session.input = new TypingInput(words); // exact words, so tests can be exact
  return { session, clock };
}

function typeText(session, text) {
  for (const ch of text) session.press(ch);
}

const plain = (lines) => lines.map(stripAnsi);
const nonEmpty = (lines) => plain(lines).filter((l) => l.trim() !== '');

// ---- wrapWords ----

test('wrapWords fits as many words as possible per line', () => {
  assert.deepEqual(wrapWords(['aa', 'bb', 'cc', 'dd'], 5), [[0, 1], [2, 3]]);
  assert.deepEqual(wrapWords(['aa', 'bb', 'cc', 'dd'], 4), [[0], [1], [2], [3]]);
});

test('wrapWords gives a too-long word its own line', () => {
  assert.deepEqual(wrapWords(['abcdefgh', 'x'], 4), [[0], [1]]);
});

test('wrapWords handles no words', () => {
  assert.deepEqual(wrapWords([], 10), []);
});

// ---- layout ----

test('the screen has exactly `rows` lines and never throws on tiny screens', () => {
  const { session } = makeSession();
  assert.equal(renderTestScreen(session, { cols: 80, rows: 24 }).length, 24);
  assert.equal(renderTestScreen(session, { cols: 10, rows: 3 }).length, 3);
});

test('idle screen shows the full time, a hint, three word lines and a footer', () => {
  const { session } = makeSession();
  const lines = nonEmpty(renderTestScreen(session, { cols: 28, rows: 12 }));
  assert.equal(lines.length, 5);
  assert.match(lines[0], /^\s*30\s+start typing to begin$/);
  assert.equal(lines[1].trim(), 'aaa bbb ccc ddd eee');
  assert.equal(lines[2].trim(), 'fff ggg hhh iii jjj');
  assert.equal(lines[3].trim(), 'kkk lll');
  assert.match(lines[4], /tab restart/);
});

test('the block is centered and lines are no wider than the text width', () => {
  const { session } = makeSession();
  const cols = 80;
  const frame = renderTestScreen(session, { cols, rows: 12 });
  const width = 60;
  const left = Math.floor((cols - width) / 2);
  for (const line of frame.filter((l) => stripAnsi(l).trim() !== '')) {
    assert.ok(stripAnsi(line).startsWith(' '.repeat(left)));
    assert.ok(visibleLength(line) <= left + width);
  }
});

// ---- colors and caret ----

test('the first character carries the caret before typing starts', () => {
  const { session } = makeSession();
  const frame = renderTestScreen(session, { cols: 28, rows: 12 });
  const first = frame.find((l) => stripAnsi(l).includes('aaa bbb'));
  assert.ok(first.includes('\x1b[4m'), 'underline caret expected');
});

test('correct characters are painted with the correct color', () => {
  const { session } = makeSession(['the', 'cat']);
  typeText(session, 'th');
  const frame = renderTestScreen(session, { cols: 40, rows: 8 });
  assert.ok(frame.some((l) => l.includes(paint('th', theme.correct))));
});

test('a wrong character shows the expected letter in the error color', () => {
  const { session } = makeSession(['the', 'cat']);
  typeText(session, 'thx');
  const frame = renderTestScreen(session, { cols: 40, rows: 8 });
  assert.ok(frame.some((l) => l.includes(paint('th', theme.correct) + paint('e', theme.incorrect))));
  assert.ok(nonEmpty(frame).some((l) => l.includes('the cat')));
});

test('extra characters are shown in the extra color', () => {
  const { session } = makeSession(['the', 'cat']);
  typeText(session, 'theyy');
  const frame = renderTestScreen(session, { cols: 40, rows: 8 });
  assert.ok(frame.some((l) => l.includes(paint('yy', theme.extra))));
  assert.ok(nonEmpty(frame).some((l) => l.includes('theyy cat')));
});

test('characters skipped by an early space are shown as errors', () => {
  const { session } = makeSession(['cat', 'dog', 'owl']);
  typeText(session, 'ca ');
  const frame = renderTestScreen(session, { cols: 40, rows: 8 });
  assert.ok(frame.some((l) => l.includes(paint('ca', theme.correct) + paint('t', theme.incorrect))));
});

test('upcoming words are dim', () => {
  const { session } = makeSession(['the', 'cat']);
  const frame = renderTestScreen(session, { cols: 40, rows: 8 });
  assert.ok(frame.some((l) => l.includes(paint('cat', theme.untyped))));
});

test('extra characters never push a line past the text width', () => {
  const { session } = makeSession(['the', 'cat']);
  typeText(session, 'the' + 'y'.repeat(20));
  const cols = 40;
  const width = 32;
  const left = Math.floor((cols - width) / 2);
  for (const line of renderTestScreen(session, { cols, rows: 8 })) {
    assert.ok(visibleLength(line) <= left + width);
  }
});

// ---- scrolling ----

test('the current line moves to the second row once you pass the first line', () => {
  const { session } = makeSession();
  for (let i = 0; i < 4; i++) typeText(session, session.input.targetWord + ' ');
  let lines = nonEmpty(renderTestScreen(session, { cols: 28, rows: 12 }));
  assert.equal(lines[1].trim(), 'aaa bbb ccc ddd eee'); // still on the first line
  typeText(session, session.input.targetWord + ' '); // fifth word done, now on line two
  lines = nonEmpty(renderTestScreen(session, { cols: 28, rows: 12 }));
  assert.equal(lines[1].trim(), 'aaa bbb ccc ddd eee');
  assert.equal(lines[2].trim(), 'fff ggg hhh iii jjj');
  for (let i = 0; i < 5; i++) typeText(session, session.input.targetWord + ' '); // line three
  lines = nonEmpty(renderTestScreen(session, { cols: 28, rows: 12 }));
  assert.equal(lines[1].trim(), 'fff ggg hhh iii jjj');
  // the session keeps adding words, so the third line continues past 'lll'
  assert.ok(lines[2].trim().startsWith('kkk lll'));
});

// ---- header ----

test('the timer counts down in whole seconds, rounding up', () => {
  const { session, clock } = makeSession();
  session.press('a');
  clock.advance(500);
  assert.match(nonEmpty(renderTestScreen(session, { cols: 40, rows: 8 }))[0], /^\s*30\s/);
  clock.advance(1000);
  assert.match(nonEmpty(renderTestScreen(session, { cols: 40, rows: 8 }))[0], /^\s*29\s/);
});

test('the header shows live wpm and accuracy rounded down', () => {
  const { session, clock } = makeSession(['the', 'cat', 'sat'], 60000);
  session.press('x'); // one mistake
  session.backspace();
  typeText(session, 'the'); // three correct: 3 of 4 keys = 75%
  clock.advance(6000);
  const header = nonEmpty(renderTestScreen(session, { cols: 40, rows: 8 }))[0];
  assert.match(header, /6 wpm\s+75% acc$/);
});

test('accuracy rounds down: 10 of 11 correct keys shows 90%, not 91%', () => {
  const { session, clock } = makeSession(['the', 'cat', 'sat'], 60000);
  typeText(session, 'the cat sa'); // 10 correct keys
  session.press('x'); // 1 mistake out of 11
  session.backspace();
  clock.advance(1000);
  const header = nonEmpty(renderTestScreen(session, { cols: 40, rows: 8 }))[0];
  assert.match(header, /90% acc$/);
});

test('when time is up the timer shows 0', () => {
  const { session, clock } = makeSession();
  session.press('a');
  clock.advance(30000);
  session.tick();
  assert.match(nonEmpty(renderTestScreen(session, { cols: 40, rows: 8 }))[0], /^\s*0\s/);
});
