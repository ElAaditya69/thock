// Past results, kept in the browser: personal bests and the last few tests.
// Pure functions plus two guarded storage calls. A result is
//   { at, seconds, wpm, raw, accuracy, consistency }

const KEY = 'thock-history';
export const MAX_RESULTS = 200;

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const isResult = (r) => r && [r.at, r.seconds, r.wpm, r.raw, r.accuracy, r.consistency].every(isNumber);

export function loadHistory(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter(isResult) : [];
  } catch {
    return [];
  }
}

export function saveHistory(storage, list) {
  try {
    storage.setItem(KEY, JSON.stringify(list));
  } catch {
    // blocked storage: results are just not remembered
  }
}

// The best wpm so far for tests of this length, or null if there is none yet.
export function bestFor(list, seconds) {
  const wpms = list.filter((r) => r.seconds === seconds).map((r) => r.wpm);
  return wpms.length ? Math.max(...wpms) : null;
}

// The newest results first, only for this length.
export function recentFor(list, seconds, count = 5) {
  return list.filter((r) => r.seconds === seconds).slice(-count).reverse();
}

// Adds a result. isBest is true when the shown (rounded) wpm beats the earlier best,
// so a tie never shows as a "new best".
export function recordResult(list, result) {
  const before = bestFor(list, result.seconds);
  const isBest = before === null || Math.round(result.wpm) > Math.round(before);
  return { list: [...list, result].slice(-MAX_RESULTS), isBest, previousBest: before };
}
