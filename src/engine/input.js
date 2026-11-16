// Typing state for one test: what the user has typed against the target words,
// plus the keypress log that feeds stats.js. Pure logic, no screen code.
//
// Rules (Monkeytype-style):
// - Space moves to the next word. Space at the start of a word is ignored.
//   Pressing space early skips the rest of the word and counts as a mistake.
// - Extra characters past the end of a word are allowed (and are mistakes),
//   up to MAX_EXTRA_CHARS.
// - Backspace removes a character but the mistake stays in the keypress log,
//   so accuracy remembers it.
// - Backspace on an empty word goes back to the previous word, but only if
//   that word was typed wrong.

export const MAX_EXTRA_CHARS = 20;

// One printable UTF-16 unit: not a control character, not a key name like "Enter".
const PRINTABLE = /^[^\u0000-\u001f\u007f]$/;

export class TypingInput {
  constructor(words) {
    if (!Array.isArray(words) || words.length === 0) {
      throw new TypeError('TypingInput needs a non-empty array of words');
    }
    this.words = [...words];
    this.typedWords = []; // words the user has moved past, as typed
    this.current = ''; // what is typed in the current word
    this.events = []; // keypress log: { t, key, correct }
  }

  get wordIndex() {
    return this.typedWords.length;
  }

  get targetWord() {
    return this.words[this.wordIndex];
  }

  get finished() {
    return this.wordIndex >= this.words.length;
  }

  // Time mode keeps adding words so the stream never runs out.
  addWords(more) {
    this.words.push(...more);
  }

  // Handle one key. Returns the logged event, or null if the key was ignored.
  press(key, t) {
    if (!Number.isFinite(t)) {
      throw new TypeError('press needs a numeric time t (ms since start)');
    }
    if (this.finished) return null;
    if (key === ' ') return this.#space(t);
    if (typeof key !== 'string' || !PRINTABLE.test(key)) return null;

    const target = this.targetWord;
    if (this.current.length >= target.length + MAX_EXTRA_CHARS) return null;

    const correct =
      this.current.length < target.length && target[this.current.length] === key;
    this.current += key;
    return this.#log(t, key, correct);
  }

  #space(t) {
    if (this.current === '') return null;
    const correct = this.current === this.targetWord;
    this.typedWords.push(this.current);
    this.current = '';
    return this.#log(t, ' ', correct);
  }

  #log(t, key, correct) {
    const event = { t, key, correct };
    this.events.push(event);
    return event;
  }

  // Returns true if something was removed.
  backspace() {
    if (this.current.length > 0) {
      this.current = this.current.slice(0, -1);
      return true;
    }
    const prev = this.wordIndex - 1;
    if (prev >= 0 && this.typedWords[prev] !== this.words[prev]) {
      this.current = this.typedWords.pop();
      return true;
    }
    return false;
  }

  // Ctrl+Backspace style: clear the whole current word.
  deleteWord() {
    if (this.current === '') return false;
    this.current = '';
    return true;
  }

  // Characters that count toward wpm: fully correct words plus their space,
  // plus the current word so far if it is still a correct prefix.
  get correctChars() {
    let n = 0;
    this.typedWords.forEach((word, i) => {
      if (word === this.words[i]) n += word.length + 1;
    });
    const target = this.targetWord;
    if (target !== undefined && this.current !== '' && target.startsWith(this.current)) {
      n += this.current.length;
    }
    return n;
  }

  // Every character in the typed text (right or wrong), counting spaces.
  get typedChars() {
    let n = this.current.length;
    for (const word of this.typedWords) n += word.length + 1;
    return n;
  }
}
