// The app loop: connects the terminal (keys, resize), the typing session and the screens.
// Everything it depends on is passed in, so it can be tested without a real terminal.

import { TimedSession } from './engine/session.js';
import { Terminal } from './ui/terminal.js';
import { Screen } from './ui/renderer.js';
import { renderTestScreen } from './ui/screens/test-screen.js';
import { renderResultsScreen } from './ui/screens/results-screen.js';

const QUIT_KEYS = new Set(['escape', 'ctrl-c']);
const DELETE_WORD_KEYS = new Set(['ctrl-backspace', 'ctrl-w', 'alt-backspace']);

export class App {
  constructor({
    terminal,
    screen,
    createSession,
    setTimer = setInterval,
    clearTimer = clearInterval,
    tickMs = 100,
  }) {
    this.terminal = terminal;
    this.screen = screen;
    this.createSession = createSession;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.tickMs = tickMs;
    this.session = null;
    this.quitted = false;
  }

  // Starts the app. Returns a promise that resolves when the user quits.
  // If anything fails while starting, the terminal is restored before the error is thrown.
  start() {
    const done = new Promise((resolve) => {
      this.resolveDone = resolve;
    });
    this.terminal.enter();
    try {
      this.session = this.createSession();
      this.offKey = this.terminal.onKey((key) => this.#onKey(key));
      this.offResize = this.terminal.onResize(() => this.#onResize());
      this.timer = this.setTimer(() => this.#onTick(), this.tickMs);
      this.#draw();
    } catch (err) {
      this.quit();
      throw err;
    }
    return done;
  }

  quit() {
    if (this.quitted) return;
    this.quitted = true;
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.offKey?.();
    this.offResize?.();
    this.terminal.exit();
    this.resolveDone();
  }

  #onKey(key) {
    if (QUIT_KEYS.has(key.name)) return this.quit();
    if (key.name === 'tab') return this.#restart();

    if (this.session.state === 'finished') {
      if (key.name === 'enter') this.#restart();
      return;
    }

    if (key.name === 'char') this.session.press(key.char);
    else if (key.name === 'backspace') this.session.backspace();
    else if (DELETE_WORD_KEYS.has(key.name)) this.session.deleteWord();
    else return; // arrows, enter, unknown keys: ignored during a test

    this.session.tick(); // a key that arrives after time is up ends the test
    this.#draw();
  }

  #onTick() {
    this.session.tick();
    this.#draw();
  }

  #onResize() {
    this.screen.clear();
    this.#draw();
  }

  #restart() {
    this.session = this.createSession();
    this.#draw();
  }

  #draw() {
    const size = this.terminal.size;
    const lines =
      this.session.state === 'finished'
        ? renderResultsScreen(this.session.result, size)
        : renderTestScreen(this.session, size);
    this.screen.draw(lines);
  }
}

// Runs a real typing test in the current terminal. Resolves when the user quits.
export async function runApp({ durationMs = 30000 } = {}) {
  const app = new App({
    terminal: new Terminal(),
    screen: new Screen(process.stdout),
    createSession: () => new TimedSession({ durationMs }),
  });
  await app.start();
}
