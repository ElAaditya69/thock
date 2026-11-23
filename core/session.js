// One test: ties the word stream, the typing state and the stats together.
// Pure logic: the clock is injected, there are no timers and no screen code, so it
// runs the same in Node and in the browser.
// The UI calls press()/backspace() on keys and tick() on a timer.
//
// Two modes:
//   time  (durationMs)  ends when the time is up; the word stream keeps growing
//   words (wordCount)   ends when the last word is typed; the clock counts up
// Either can add punctuation and numbers to the words.
//
// States: idle (nothing typed yet) -> running (first accepted key) -> finished.

import { TypingInput } from './input.js';
import { computeStats } from './stats.js';
import { perSecond, consistency, charBreakdown } from './analysis.js';
import { streaks } from './streaks.js';
import { loadWordList, generateWords, createDecorator } from './words.js';

const INITIAL_WORDS = 50;
const TOP_UP_BELOW = 25; // add more words when fewer than this many are left ahead
const TOP_UP_COUNT = 50;

export class TimedSession {
  constructor({
    durationMs = 30000,
    wordCount = null,
    punctuation = false,
    numbers = false,
    list = loadWordList(),
    rng,
    now = () => performance.now(),
  } = {}) {
    this.mode = wordCount === null ? 'time' : 'words';
    if (this.mode === 'time') {
      if (!Number.isFinite(durationMs) || durationMs <= 0) {
        throw new TypeError('durationMs must be a positive number');
      }
    } else if (!Number.isInteger(wordCount) || wordCount < 1) {
      throw new TypeError('wordCount must be a whole number of at least 1');
    }
    this.durationMs = this.mode === 'time' ? durationMs : null; // words mode: known only at the end
    this.wordCount = wordCount;
    this.finishedMs = null;
    this.list = list;
    this.rng = rng;
    this.now = now;
    this.decorate = createDecorator({ punctuation, numbers }, rng);
    this.lastRaw = ''; // the last plain word made, to avoid repeating it across batches
    this.input = new TypingInput(this.#more(this.mode === 'words' ? wordCount : INITIAL_WORDS));
    this.state = 'idle';
    this.startedAt = null;
    this.result = null; // set when the test finishes
    this.samples = []; // { t, correctChars } after every change to the typed text
  }

  // Time used so far. In time mode never more than the duration.
  get elapsedMs() {
    if (this.state === 'idle') return 0;
    if (this.state === 'finished') return this.finishedMs;
    const used = this.now() - this.startedAt;
    return this.mode === 'time' ? Math.min(used, this.durationMs) : used;
  }

  // Time left in time mode; null in words mode (there is no time limit).
  get remainingMs() {
    return this.mode === 'time' ? this.durationMs - this.elapsedMs : null;
  }

  // Handle one key. Returns the logged event, or null if it was ignored.
  // The first accepted key starts the clock. Keys after time is up are dropped.
  press(key) {
    if (this.state === 'finished') return null;

    const wasIdle = this.state === 'idle';
    const now = this.now();
    const startedAt = wasIdle ? now : this.startedAt;
    const t = now - startedAt;

    if (this.mode === 'time' && !wasIdle && t >= this.durationMs) {
      this.#finish(this.durationMs);
      return null;
    }

    const event = this.input.press(key, t);
    if (event === null) return null;

    if (wasIdle) {
      this.state = 'running';
      this.startedAt = startedAt;
    }
    if (this.mode === 'time') this.#topUp();
    this.samples.push({ t: event.t, correctChars: this.input.correctChars });
    if (this.mode === 'words' && this.#lastWordDone()) this.#finish(Math.max(event.t, 1));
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
    if (this.mode === 'time' && this.state === 'running' && this.now() - this.startedAt >= this.durationMs) {
      this.#finish(this.durationMs);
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

  // Words mode is done when the last word is typed exactly, or left with the space bar.
  #lastWordDone() {
    const input = this.input;
    return input.finished || (input.wordIndex === input.words.length - 1 && input.current === input.targetWord);
  }

  #finish(totalMs) {
    this.state = 'finished';
    this.finishedMs = totalMs;
    const series = perSecond(this.input.events, totalMs, this.samples);
    this.result = {
      mode: this.mode,
      wordCount: this.wordCount,
      durationMs: totalMs,
      ...this.stats(),
      perSecond: series,
      consistency: consistency(series.map((p) => p.raw)),
      chars: charBreakdown(this.input),
      streak: this.streak,
    };
  }

  // `count` new words, with the extras applied; never starts with the word the last batch ended on.
  #more(count) {
    const raw = generateWords(this.list, count, this.rng);
    if (raw[0] === this.lastRaw) raw.shift();
    this.lastRaw = raw.at(-1);
    return this.decorate(raw);
  }

  #topUp() {
    if (this.input.words.length - this.input.wordIndex >= TOP_UP_BELOW) return;
    this.input.addWords(this.#more(TOP_UP_COUNT));
  }
}
