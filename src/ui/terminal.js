// Terminal lifecycle and keyboard input.
// - Terminal.enter() switches to the alternate screen, hides the cursor and starts
//   reading raw keys. Terminal.exit() puts everything back.
// - The terminal is restored on normal exit, SIGTERM, SIGHUP, SIGINT and crashes,
//   so a bug never leaves your shell in a broken state.
// - parseKeys() turns raw input into named keys.

import { writeSync } from 'node:fs';
import { codes } from './renderer.js';

const CONTROL_KEYS = new Map([
  ['\x7f', 'backspace'],
  ['\x08', 'ctrl-backspace'], // what many terminals send for Ctrl+Backspace
  ['\x17', 'ctrl-w'],
  ['\x03', 'ctrl-c'],
  ['\r', 'enter'],
  ['\n', 'enter'],
  ['\t', 'tab'],
]);

const ARROWS = { A: 'up', B: 'down', C: 'right', D: 'left' };

// Escape sequences that start with ESC [ (CSI), e.g. arrows: ESC [ A
const CSI = /^\x1b\[[0-?]*[ -/]*[@-~]/;

function csiKey(seq) {
  if (seq === '\x1b[3~') return { name: 'delete' };
  const final = seq.at(-1);
  const params = seq.slice(2, -1);
  if (params === '' && ARROWS[final]) return { name: ARROWS[final] };
  return { name: 'unknown', raw: seq };
}

// Turns a chunk of raw terminal input into a list of keys:
//   { name: 'char', char: 'a' }, { name: 'backspace' }, { name: 'ctrl-c' }, ...
// Unknown escape sequences become { name: 'unknown', raw } and are never typed.
export function parseKeys(data) {
  const keys = [];
  let i = 0;
  while (i < data.length) {
    const ch = data[i];

    if (ch === '\x1b') {
      const rest = data.slice(i);
      const csi = rest.match(CSI);
      if (csi) {
        keys.push(csiKey(csi[0]));
        i += csi[0].length;
      } else if (rest.length === 1) {
        keys.push({ name: 'escape' });
        i += 1;
      } else if (rest[1] === '\x7f') {
        keys.push({ name: 'alt-backspace' });
        i += 2;
      } else if (rest[1] === 'O' && rest.length >= 3) {
        const name = ARROWS[rest[2]];
        keys.push(name ? { name } : { name: 'unknown', raw: rest.slice(0, 3) });
        i += 3;
      } else {
        // Alt+key or a sequence we do not know: swallow it so it is never typed.
        keys.push({ name: 'unknown', raw: rest.slice(0, 2) });
        i += 2;
      }
      continue;
    }

    if (CONTROL_KEYS.has(ch)) {
      keys.push({ name: CONTROL_KEYS.get(ch) });
      i += 1;
      continue;
    }

    const char = String.fromCodePoint(data.codePointAt(i));
    i += char.length;
    if (char < ' ' || char === '\x7f') {
      keys.push({ name: 'unknown', raw: char });
    } else {
      keys.push({ name: 'char', char });
    }
  }
  return keys;
}

export class Terminal {
  #onData = (chunk) => {
    for (const key of parseKeys(String(chunk))) {
      for (const handler of this.keyHandlers) handler(key);
    }
  };

  #onResize = () => {
    const size = this.size;
    for (const handler of this.resizeHandlers) handler(size);
  };

  constructor({
    stdin = process.stdin,
    stdout = process.stdout,
    proc = process,
    logError = console.error,
  } = {}) {
    this.stdin = stdin;
    this.stdout = stdout;
    this.proc = proc;
    this.logError = logError;
    this.entered = false;
    this.keyHandlers = new Set();
    this.resizeHandlers = new Set();
    this.installed = [];
  }

  get size() {
    return { cols: this.stdout.columns || 80, rows: this.stdout.rows || 24 };
  }

  // Both return a function that removes the handler again.
  onKey(handler) {
    this.keyHandlers.add(handler);
    return () => this.keyHandlers.delete(handler);
  }

  onResize(handler) {
    this.resizeHandlers.add(handler);
    return () => this.resizeHandlers.delete(handler);
  }

  enter() {
    if (this.entered) return;
    if (!this.stdin.isTTY || !this.stdout.isTTY) {
      throw new Error('thock needs an interactive terminal (stdin and stdout must be a TTY)');
    }
    this.entered = true;
    try {
      this.#write(codes.altScreenOn + codes.hideCursor + codes.clearScreen);
      this.stdin.setRawMode(true);
      this.stdin.setEncoding('utf8');
      this.stdin.resume();
      this.stdin.on('data', this.#onData);
      this.stdout.on('resize', this.#onResize);
      this.#installHandlers();
    } catch (err) {
      this.exit(); // never leave the terminal half-set-up
      throw err;
    }
  }

  // Safe to call more than once.
  exit() {
    if (!this.entered) return;
    this.entered = false;
    this.#removeHandlers();
    this.stdin.removeListener('data', this.#onData);
    this.stdout.removeListener('resize', this.#onResize);
    try {
      this.stdin.setRawMode(false);
    } catch {
      // nothing more to do
    }
    this.stdin.pause();
    this.#write(codes.showCursor + codes.altScreenOff);
  }

  // Written immediately (not queued) so it still works while the process is exiting.
  #write(text) {
    try {
      if (typeof this.stdout.fd === 'number') {
        writeSync(this.stdout.fd, text);
      } else {
        this.stdout.write(text);
      }
    } catch {
      try {
        this.stdout.write(text);
      } catch {
        // the terminal is gone; nothing left to restore
      }
    }
  }

  #installHandlers() {
    const on = (event, fn) => {
      this.proc.on(event, fn);
      this.installed.push([event, fn]);
    };
    on('exit', () => this.exit());
    on('SIGTERM', () => this.proc.exit(143));
    on('SIGHUP', () => this.proc.exit(129));
    on('SIGINT', () => this.proc.exit(130));
    on('uncaughtException', (err) => {
      this.exit(); // restore first, so the error prints on the normal screen
      this.logError(err);
      this.proc.exit(1);
    });
  }

  #removeHandlers() {
    for (const [event, fn] of this.installed) this.proc.removeListener(event, fn);
    this.installed = [];
  }
}
