// One timed test (time mode): ties the word stream, the typing state and the
// stats together. Pure logic: the clock is injected, there are no timers and no
// screen code, so it runs the same in Node and in the browser.
// The UI calls press()/backspace() on keys and tick() on a timer.
//
// States: idle (nothing typed yet) -> running (first accepted key) -> finished.

import { TypingInput } from './input.js';
import { computeStats } from './stats.js';
import { perSecond, consistency, charBreakdown } from './analysis.js';
import { streaks } from './streaks.js';
import { loadWordList, generateWords } from './words.js';

const INITIAL_WORDS = 50;
const TOP_UP_BELOW = 25; // add more words when fewer than this many are left ahead
const TOP_UP_COUNT = 50;

export class TimedSession {
  constructor({
    durationMs = 30000,
    list = loadWordList(),
    rng,
    now = () => performance.now(),
  } = {}) {
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      throw new TypeError('durationMs must be a positive number');
    }
    this.durationMs = durationMs;
    this.list = list;
    this.rng = rng;
    this.now = now;
    this.input = new TypingInput(generateWords(list, INITIAL_WORDS, rng));
    this.state = 'idle';
    this.startedAt = null;
    this.result = null; // set when the test finishes
    this.samples = []; // { t, correctChars } after every change to the typed text
  }

  // Time used so far, never more than the duration.
  get elapsedMs() {
    if (this.state === 'idle') return 0;
    if (this.state === 'finished') return this.durationMs;
    return Math.min(this.now() - this.startedAt, this.durationMs);
  }

  get remainingMs() {
    return this.durationMs - this.elapsedMs;
  }

  // Handle one key. Returns the logged event, or null if it was ignored.
  // The first accepted key starts the clock. Keys after time is up are dropped.
  press(key) {
    if (this.state === 'finished') return null;

    const wasIdle = this.state === 'idle';
    const now = this.now();
    const startedAt = wasIdle ? now : this.startedAt;
    const t = now - startedAt;

    if (!wasIdle && t >= this.durationMs) {
      this.#finish();
      return null;
    }

    const event = this.input.press(key, t);
    if (event === null) return null;

    if (wasIdle) {
      this.state = 'running';
      this.startedAt = startedAt;
    }
    this.#topUp();
    this.samples.push({ t: event.t, correctChars: this.input.correctChars });
    return event;
  }

  backspace() {
    if (this.state === 'finished') return false;
    return this.#sampled(this.input.backspace());
  }

  deleteWord() {
    if (this.state === 'finished') return false;
    return this.#sampled(this.input.deleteWord());
  }

  // Records the correct-character count after a deletion (only while running).
  #sampled(changed) {
    if (changed && this.state === 'running') {
      this.samples.push({ t: this.now() - this.startedAt, correctChars: this.input.correctChars });
    }
    return changed;
  }

  // Call regularly from the UI so the test ends even if no key is pressed.
  // Returns the current state.
  tick() {
    if (this.state === 'running' && this.now() - this.startedAt >= this.durationMs) {
      this.#finish();
    }
    return this.state;
  }

  // Live stats while typing; the final stats once finished.
  stats() {
    return computeStats({
      events: this.input.events,
      correctChars: this.input.correctChars,
      typedChars: this.input.typedChars,
      elapsedMs: this.elapsedMs,
    });
  }

  // Current streak of correct keypresses in a row, and the best one so far.
  get streak() {
    return streaks(this.input.events);
  }

  // Everything a live display needs while typing: the stats plus consistency and streak.
  // Too early to mean anything: wpm and raw read 0 for the first second (a few keys over a
  // fraction of a second look like absurd speeds), and consistency is null until two whole
  // seconds have passed.
  liveStats() {
    const completed = Math.floor(this.elapsedMs / 1000);
    const series = completed >= 2 ? perSecond(this.input.events, completed * 1000, this.samples) : [];
    const stats = this.stats();
    const warm = this.elapsedMs >= 1000;
    return {
      ...stats,
      wpm: warm ? stats.wpm : 0,
      raw: warm ? stats.raw : 0,
      consistency: series.length >= 2 ? consistency(series.map((p) => p.raw)) : null,
      streak: this.streak,
    };
  }

  #finish() {
    this.state = 'finished';
    const series = perSecond(this.input.events, this.durationMs, this.samples);
    this.result = {
      mode: 'time',
      durationMs: this.durationMs,
      ...this.stats(),
      perSecond: series,
      consistency: consistency(series.map((p) => p.raw)),
      chars: charBreakdown(this.input),
      streak: this.streak,
    };
  }

  #topUp() {
    if (this.input.words.length - this.input.wordIndex >= TOP_UP_BELOW) return;
    const last = this.input.words.at(-1);
    const more = generateWords(this.list, TOP_UP_COUNT, this.rng);
    if (more[0] === last) more.shift(); // no repeat across the boundary
    this.input.addWords(more);
  }
}
