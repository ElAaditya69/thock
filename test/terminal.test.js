import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { parseKeys, Terminal } from '../src/ui/terminal.js';
import { codes } from '../src/ui/renderer.js';

const names = (data) => parseKeys(data).map((k) => k.name);

// ---- parseKeys ----

test('plain characters, including space, become char keys', () => {
  assert.deepEqual(parseKeys('a c'), [
    { name: 'char', char: 'a' },
    { name: 'char', char: ' ' },
    { name: 'char', char: 'c' },
  ]);
});

test('control keys get names', () => {
  assert.deepEqual(names('\x7f'), ['backspace']);
  assert.deepEqual(names('\x08'), ['ctrl-backspace']);
  assert.deepEqual(names('\x17'), ['ctrl-w']);
  assert.deepEqual(names('\x1b\x7f'), ['alt-backspace']);
  assert.deepEqual(names('\r'), ['enter']);
  assert.deepEqual(names('\n'), ['enter']);
  assert.deepEqual(names('\t'), ['tab']);
  assert.deepEqual(names('\x03'), ['ctrl-c']);
});

test('a lone escape is the Escape key', () => {
  assert.deepEqual(names('\x1b'), ['escape']);
});

test('arrow keys and delete, in both normal and application mode', () => {
  assert.deepEqual(names('\x1b[A\x1b[B\x1b[C\x1b[D'), ['up', 'down', 'right', 'left']);
  assert.deepEqual(names('\x1bOA\x1bOD'), ['up', 'left']);
  assert.deepEqual(names('\x1b[3~'), ['delete']);
});

test('unknown escape sequences are swallowed, never typed', () => {
  assert.deepEqual(parseKeys('\x1b[1;5Cx'), [
    { name: 'unknown', raw: '\x1b[1;5C' },
    { name: 'char', char: 'x' },
  ]);
  assert.deepEqual(names('\x1b[<0;10;5M'), ['unknown']);
});

test('Alt plus a key is swallowed, not typed', () => {
  assert.deepEqual(parseKeys('\x1bx'), [{ name: 'unknown', raw: '\x1bx' }]);
});

test('other control characters are unknown', () => {
  assert.deepEqual(parseKeys('\x01'), [{ name: 'unknown', raw: '\x01' }]);
});

test('a pasted chunk is split into keys in order', () => {
  assert.deepEqual(names('hi\x7fo'), ['char', 'char', 'backspace', 'char']);
});

test('an emoji is one key', () => {
  const keys = parseKeys('😀');
  assert.equal(keys.length, 1);
  assert.equal(keys[0].char, '😀');
});

test('empty input gives no keys', () => {
  assert.deepEqual(parseKeys(''), []);
});

// ---- Terminal ----

function makeTerminal({ stdinTTY = true, stdoutTTY = true } = {}) {
  const stdin = new EventEmitter();
  const calls = [];
  Object.assign(stdin, {
    isTTY: stdinTTY,
    setRawMode(v) { calls.push(`raw:${v}`); },
    setEncoding() {},
    resume() { calls.push('resume'); },
    pause() { calls.push('pause'); },
  });
  const stdout = new EventEmitter();
  Object.assign(stdout, {
    isTTY: stdoutTTY, columns: 100, rows: 30, written: '',
    write(s) { this.written += s; },
  });
  const proc = new EventEmitter();
  const exits = [];
  proc.exit = (code) => exits.push(code);
  const errors = [];
  const restore = codes.showCursor + codes.altScreenOff;
  const terminal = new Terminal({
    stdin, stdout, proc,
    logError: (err) => errors.push({ err, restoredFirst: stdout.written.endsWith(restore) }),
  });
  return { terminal, stdin, stdout, proc, calls, exits, errors, restore };
}

test('enter switches to the alternate screen and starts raw input', () => {
  const { terminal, stdout, calls } = makeTerminal();
  terminal.enter();
  assert.equal(stdout.written, codes.altScreenOn + codes.hideCursor + codes.clearScreen);
  assert.deepEqual(calls, ['raw:true', 'resume']);
});

test('exit restores the screen and cursor and stops raw input', () => {
  const { terminal, stdout, calls, restore } = makeTerminal();
  terminal.enter();
  terminal.exit();
  assert.ok(stdout.written.endsWith(restore));
  assert.deepEqual(calls, ['raw:true', 'resume', 'raw:false', 'pause']);
});

test('exit twice only restores once', () => {
  const { terminal, stdout } = makeTerminal();
  terminal.enter();
  terminal.exit();
  const after = stdout.written;
  terminal.exit();
  assert.equal(stdout.written, after);
});

test('enter twice does not install listeners twice', () => {
  const { terminal, stdin, proc } = makeTerminal();
  terminal.enter();
  terminal.enter();
  assert.equal(stdin.listenerCount('data'), 1);
  assert.equal(proc.listenerCount('exit'), 1);
});

test('enter refuses a non-interactive terminal and writes nothing', () => {
  const { terminal, stdout } = makeTerminal({ stdinTTY: false });
  assert.throws(() => terminal.enter(), /interactive terminal/);
  assert.equal(stdout.written, '');
});

test('if setup fails halfway, the terminal is restored and the error is thrown', () => {
  const { terminal, stdin, stdout, restore } = makeTerminal();
  stdin.setRawMode = (v) => { if (v) throw new Error('boom'); };
  assert.throws(() => terminal.enter(), /boom/);
  assert.ok(stdout.written.endsWith(restore));
  assert.equal(terminal.entered, false);
});

test('key presses reach handlers as parsed keys, until removed', () => {
  const { terminal, stdin } = makeTerminal();
  const seen = [];
  terminal.enter();
  const off = terminal.onKey((k) => seen.push(k.name === 'char' ? k.char : k.name));
  stdin.emit('data', 'a\x7f');
  off();
  stdin.emit('data', 'b');
  assert.deepEqual(seen, ['a', 'backspace']);
});

test('resize reaches handlers with the new size', () => {
  const { terminal, stdout } = makeTerminal();
  const sizes = [];
  terminal.enter();
  terminal.onResize((s) => sizes.push(s));
  stdout.columns = 120;
  stdout.rows = 40;
  stdout.emit('resize');
  assert.deepEqual(sizes, [{ cols: 120, rows: 40 }]);
});

test('size falls back to 80x24', () => {
  const { terminal, stdout } = makeTerminal();
  stdout.columns = undefined;
  stdout.rows = undefined;
  assert.deepEqual(terminal.size, { cols: 80, rows: 24 });
});

test('the terminal is restored when the process exits', () => {
  const { terminal, stdout, proc, restore } = makeTerminal();
  terminal.enter();
  proc.emit('exit');
  assert.ok(stdout.written.endsWith(restore));
});

test('SIGTERM, SIGHUP and SIGINT exit with the usual codes', () => {
  const { terminal, proc, exits } = makeTerminal();
  terminal.enter();
  proc.emit('SIGTERM');
  proc.emit('SIGHUP');
  proc.emit('SIGINT');
  assert.deepEqual(exits, [143, 129, 130]);
});

test('a crash restores the terminal first, then logs the error and exits 1', () => {
  const { terminal, proc, exits, errors } = makeTerminal();
  terminal.enter();
  const err = new Error('bug');
  proc.emit('uncaughtException', err);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].err, err);
  assert.equal(errors[0].restoredFirst, true);
  assert.deepEqual(exits, [1]);
});

test('exit removes every listener it added', () => {
  const { terminal, stdin, stdout, proc } = makeTerminal();
  terminal.enter();
  terminal.exit();
  assert.equal(stdin.listenerCount('data'), 0);
  assert.equal(stdout.listenerCount('resize'), 0);
  for (const event of ['exit', 'SIGTERM', 'SIGHUP', 'SIGINT', 'uncaughtException']) {
    assert.equal(proc.listenerCount(event), 0, event);
  }
});
