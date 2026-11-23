// The one door into the typing engine. Everything here is pure logic with no screen,
// file or timer code, so the web app (and anything else) can import from this file only.
//
//   import { TimedSession } from '../core/engine.js';

export { loadWordList, createRng, generateWords, createDecorator, LIST_NAMES } from './words.js';
export { TypingInput, MAX_EXTRA_CHARS } from './input.js';
export { wpm, rawWpm, accuracy, computeStats } from './stats.js';
export { perSecond, consistency, charBreakdown } from './analysis.js';
export { streaks } from './streaks.js';
export { TimedSession } from './session.js';
