// Extra numbers for the results screen, worked out from the keypress log.
// Pure functions: no screen code, no timers.

const MS = 1000;

// One entry per second of the test:
//   raw: keypresses in that second alone, as wpm (spiky)
//   wpm: wpm so far, over the time so far (smooth)
// `samples` is the session's list of { t, correctChars }, taken after every change to
// the typed text. With it, wpm is counted exactly like the headline wpm (so the last
// point equals the final wpm). Without it, correct keypresses are used instead.
// The last second may be shorter than 1000 ms; it is scaled to its real length.
export function perSecond(events, durationMs, samples = null) {
  const seconds = Math.max(1, Math.ceil(durationMs / MS));
  const keys = new Array(seconds).fill(0);
  const correct = new Array(seconds).fill(0);
  for (const e of events) {
    const i = Math.floor(e.t / MS);
    if (i < 0 || i >= seconds) continue;
    keys[i] += 1;
    if (e.correct) correct[i] += 1;
  }
  let correctSoFar = 0;
  let next = 0; // index into samples
  let chars = 0; // correct characters at the end of the current second
  return keys.map((count, i) => {
    const window = Math.min(MS, durationMs - i * MS);
    const elapsed = Math.min((i + 1) * MS, durationMs);
    let wpm;
    if (samples) {
      while (next < samples.length && samples[next].t < (i + 1) * MS) {
        chars = samples[next].correctChars;
        next += 1;
      }
      wpm = (chars * 12 * MS) / elapsed;
    } else {
      correctSoFar += correct[i];
      wpm = (correctSoFar * 12 * MS) / elapsed;
    }
    return { second: i + 1, raw: (count * 12 * MS) / window, wpm };
  });
}

// 0 to 100: how even the speed was. Steady speed gives 100, big swings give less.
// Uses the spread of the per-second values relative to their average
// (coefficient of variation), squashed with the same curve Monkeytype uses.
export function consistency(values) {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (!(mean > 0)) return 0;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  const cov = Math.sqrt(variance) / mean;
  return 100 * (1 - Math.tanh(cov + cov ** 3 / 3 + cov ** 5 / 5));
}

// Letters in words, sorted into four kinds (spaces are not counted):
//   correct   typed right
//   incorrect typed in the right place but wrong
//   extra     typed past the end of a word
//   missed    left out in a word that was skipped past
// The word being typed right now cannot have missed letters yet.
export function charBreakdown(input) {
  const out = { correct: 0, incorrect: 0, extra: 0, missed: 0 };
  const count = (typed, target, finishedWord) => {
    const shared = Math.min(typed.length, target.length);
    for (let i = 0; i < shared; i++) {
      if (typed[i] === target[i]) out.correct += 1;
      else out.incorrect += 1;
    }
    if (typed.length > target.length) out.extra += typed.length - target.length;
    if (finishedWord && typed.length < target.length) out.missed += target.length - typed.length;
  };
  input.typedWords.forEach((typed, i) => count(typed, input.words[i], true));
  if (input.current !== '') count(input.current, input.targetWord, false);
  return out;
}
