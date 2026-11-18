import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from '../src/app.js';
import { TimedSession } from '../src/engine/session.js';
import { TypingInput } from '../src/engine/input.js';
import { createRng } from '../src/engine/words.js';
import { stripAnsi } from '../src/ui/renderer.js';

function makeApp({ drawThrows = false } = {}) {
  let t = 1000;
  const clock = { now: () => t, advance: (ms) => { t += ms; } };
  const keyHandlers = new Set();
  const resizeHandlers = new Set();
  const terminal = {
    size: { cols: 80, rows: 24 }, entered: 0, exited: 0,
    enter() { this.entered++; },
    exit() { this.exited++; },
    onKey(h) { keyHandlers.add(h); return () => keyHandlers.delete(h); },
    onResize(h) { resizeHandlers.add(h); return () => resizeHandlers.delete(h); },
  };
  const frames = [];
  const screen = {
    cleared: 0,
    draw(lines) { if (drawThrows) throw new Error('draw failed'); frames.push(lines); },
    clear() { this.cleared++; },
  };
  const timer = { fn: null, clearedId: null };
  const sessions = [];
  const app = new App({
    terminal, screen, tickMs: 100,
    createSession: () => {
      const s = new TimedSession({ durationMs: 30000, list: ['a', 'b'], rng: createRng(1), now: clock.now });
      s.input = new TypingInput(['the', 'cat', 'sat', 'on', 'a', 'mat']);
      sessions.push(s);
      return s;
    },
    setTimer: (fn) => { timer.fn = fn; return 7; },
    clearTimer: (id) => { timer.clearedId = id; },
  });
  const press = (name, char) => keyHandlers.forEach((h) => h({ name, char }));
  const type = (text) => { for (const ch of text) press('char', ch); };
  const lastText = () => frames.at(-1).map(stripAnsi).join('\n');
  return { app, terminal, screen, clock, timer, sessions, frames, press, type, lastText, keyHandlers, resizeHandlers };
}

// 'done' if the promise has resolved by the next turn of the event loop, else 'pending'.
const pending = (promise) =>
  Promise.race([
    promise.then(() => 'done'),
    new Promise((resolve) => setImmediate(() => resolve('pending'))),
  ]);

test('start enters the terminal, draws the idle screen and starts the timer', async () => {
  const { app, terminal, timer, lastText } = makeApp();
  const done = app.start();
  assert.equal(terminal.entered, 1);
  assert.match(lastText(), /start typing to begin/);
  assert.equal(typeof timer.fn, 'function');
  assert.equal(await pending(done), 'pending');
});

test('typed characters go to the session and the screen updates', () => {
  const { app, sessions, type, lastText } = makeApp();
  app.start();
  type('th');
  assert.equal(sessions[0].input.current, 'th');
  assert.match(lastText(), /wpm/);
});

test('backspace removes one character', () => {
  const { app, sessions, type, press } = makeApp();
  app.start();
  type('thx');
  press('backspace');
  assert.equal(sessions[0].input.current, 'th');
});

test('ctrl-backspace, ctrl-w and alt-backspace each delete the current word', () => {
  for (const key of ['ctrl-backspace', 'ctrl-w', 'alt-backspace']) {
    const { app, sessions, type, press } = makeApp();
    app.start();
    type('the');
    press(key);
    assert.equal(sessions[0].input.current, '', key);
  }
});

test('arrows, enter and unknown keys are ignored during a test', () => {
  const { app, sessions, type, press } = makeApp();
  app.start();
  type('t');
  for (const name of ['up', 'down', 'enter', 'delete', 'unknown']) press(name);
  assert.equal(sessions[0].input.current, 't');
  assert.equal(sessions[0].input.events.length, 1);
});

test('when time runs out the results screen appears', () => {
  const { app, clock, timer, type, lastText } = makeApp();
  app.start();
  type('the ');
  clock.advance(30000);
  timer.fn();
  assert.match(lastText(), /results/);
  assert.match(lastText(), /accuracy/);
  assert.match(lastText(), /100\.0%/);
});

test('a key that arrives after time is up ends the test instead of typing', () => {
  const { app, clock, sessions, type, press, lastText } = makeApp();
  app.start();
  type('x');
  clock.advance(30000);
  press('char', 'a');
  assert.match(lastText(), /results/);
  assert.equal(sessions[0].input.events.length, 1);
});

test('keys do nothing on the results screen', () => {
  const { app, clock, timer, sessions, type } = makeApp();
  app.start();
  type('x');
  clock.advance(30000);
  timer.fn();
  type('abc');
  assert.equal(sessions[0].input.events.length, 1);
});

test('tab restarts with a fresh session, mid-test and on the results screen', () => {
  const { app, clock, timer, sessions, type, press, lastText } = makeApp();
  app.start();
  type('the');
  press('tab');
  assert.equal(sessions.length, 2);
  assert.match(lastText(), /start typing to begin/);
  type('x');
  clock.advance(30000);
  timer.fn();
  press('tab');
  assert.equal(sessions.length, 3);
  assert.match(lastText(), /start typing to begin/);
});

test('enter restarts from the results screen only', () => {
  const { app, clock, timer, sessions, type, press } = makeApp();
  app.start();
  type('x');
  press('enter');
  assert.equal(sessions.length, 1);
  clock.advance(30000);
  timer.fn();
  press('enter');
  assert.equal(sessions.length, 2);
});

test('escape and ctrl-c quit: terminal restored, timer and key handlers removed', async () => {
  for (const key of ['escape', 'ctrl-c']) {
    const { app, terminal, timer, press, keyHandlers, resizeHandlers } = makeApp();
    const done = app.start();
    press(key);
    assert.equal(await pending(done), 'done', key);
    assert.equal(terminal.exited, 1);
    assert.equal(timer.clearedId, 7);
    assert.equal(keyHandlers.size, 0);
    assert.equal(resizeHandlers.size, 0);
  }
});

test('quitting twice restores the terminal only once', () => {
  const { app, terminal } = makeApp();
  app.start();
  app.quit();
  app.quit();
  assert.equal(terminal.exited, 1);
});

test('resize clears the screen and redraws at the new size', () => {
  const { app, terminal, screen, resizeHandlers, frames } = makeApp();
  app.start();
  terminal.size = { cols: 100, rows: 30 };
  resizeHandlers.forEach((h) => h());
  assert.equal(screen.cleared, 1);
  assert.equal(frames.at(-1).length, 30);
});

test('if drawing fails at startup the terminal is restored and the error is thrown', () => {
  const { app, terminal } = makeApp({ drawThrows: true });
  assert.throws(() => app.start(), /draw failed/);
  assert.equal(terminal.exited, 1);
});
