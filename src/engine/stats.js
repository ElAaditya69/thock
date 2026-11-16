// Pure stat calculations. No screen code, no timers: everything is passed in.
//
// A "keypress event" is { t, correct }:
//   t       milliseconds since the test started
//   correct true if that keypress matched the expected character
// Backspace is not a keypress event; the input layer decides what counts.

const MS_PER_MINUTE = 60000;

// Words per minute from characters: 5 characters = 1 word.
function perMinute(chars, elapsedMs) {
  if (!(elapsedMs > 0) || !(chars > 0)) return 0;
  return (chars / 5) * (MS_PER_MINUTE / elapsedMs);
}

// wpm counts only characters that are correct in the final text.
export function wpm(correctChars, elapsedMs) {
  return perMinute(correctChars, elapsedMs);
}

// raw wpm counts every character typed, right or wrong.
export function rawWpm(typedChars, elapsedMs) {
  return perMinute(typedChars, elapsedMs);
}

// Accuracy as a percentage of keypresses. No keypresses yet counts as 100.
export function accuracy(correctKeys, totalKeys) {
  if (!(totalKeys > 0)) return 100;
  return (correctKeys / totalKeys) * 100;
}

export function computeStats({ events, correctChars, typedChars, elapsedMs }) {
  if (!Array.isArray(events)) {
    throw new TypeError('computeStats needs an events array');
  }
  const correctKeys = events.filter((e) => e.correct).length;
  const totalKeys = events.length;
  return {
    wpm: wpm(correctChars, elapsedMs),
    raw: rawWpm(typedChars, elapsedMs),
    accuracy: accuracy(correctKeys, totalKeys),
    correctKeys,
    incorrectKeys: totalKeys - correctKeys,
    totalKeys,
    elapsedMs,
  };
}
